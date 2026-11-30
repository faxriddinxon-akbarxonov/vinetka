"use client";

import { useReducedMotion } from "framer-motion";
import { Play } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { seeded } from "@/lib/experience";
import { play } from "@/lib/sound";
import type { Memory, Vignette } from "@/lib/types";
import { Lightbox } from "./Lightbox";
import { SectionLabel } from "./shared";

/**
 * Qorong‘i xona — memories hang on lines in a photo darkroom.
 * Every print is a damped pendulum on its clothes-peg: scrolling blows wind
 * through the room and the cursor pushes the prints as it passes.
 * Pull the cord and the lights flicker on.
 */

const RATIO: Record<NonNullable<Memory["ratio"]>, number> = { portrait: 1.25, square: 1, wide: 0.66 };

type Swing = { th: number; om: number; L: number; phase: number; gust: number };

export function Darkroom({ v }: { v: Vignette }) {
  const reduce = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const prints = useRef<(HTMLButtonElement | null)[]>([]);
  const swings = useRef<Swing[]>([]);
  const [width, setWidth] = useState(0);
  const [lights, setLights] = useState(false);
  const [flicker, setFlicker] = useState(false);
  const [developed, setDeveloped] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  const pointer = useRef({ x: -9999, y: -9999, vx: 0, t: 0 });
  const memories = v.memories;

  useLayoutEffect(() => {
    const el = room.current;
    if (!el) return;
    const fit = () => setWidth(el.clientWidth);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const perLine = width < 640 ? 2 : width < 1000 ? 3 : 4;
  const printW = Math.min(width < 640 ? 150 : 210, (width / perLine) * 0.74);
  const lines = Math.ceil(memories.length / perLine);
  const lineGap = printW * 1.62;
  const height = Math.max(420, lines * lineGap + 90);
  const sag = Math.min(46, width * 0.04);

  const layout = memories.map((m, i) => {
    const line = Math.floor(i / perLine);
    const k = i % perLine;
    const count = Math.min(perLine, memories.length - line * perLine);
    const t = (k + 0.5) / count;
    const x = width * (0.06 + 0.88 * t);
    const y0 = 60 + line * lineGap;
    // exact height of the sagging line (quadratic Bézier) at this x
    const tb = (x + 20) / (width + 40);
    const y = y0 - 6 + 2 * tb * (1 - tb) * (sag * 2 + 6) + seeded(m.id, 2) * 3;
    const h = printW * RATIO[m.ratio ?? "square"];
    return { x, y, h, line, y0 };
  });

  // pendulum physics
  useEffect(() => {
    if (reduce || !width) return;
    swings.current = memories.map((m, i) => ({
      th: (seeded(m.id, 5) - 0.5) * 0.12,
      om: 0,
      L: Math.max(90, layout[i]?.h ?? 150) * 0.62,
      phase: seeded(m.id, 9) * 6.28,
      gust: 0.6 + seeded(m.id, 7) * 0.8,
    }));
    let raf = 0;
    let last = performance.now();
    let lastY = window.scrollY;
    let wind = 0;
    let visible = false;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) {
        last = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      }
    });
    if (section.current) io.observe(section.current);

    function frame(now: number) {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const y = window.scrollY;
      const sv = (y - lastY) / Math.max(dt, 0.001);
      lastY = y;
      wind += (Math.max(-2500, Math.min(2500, sv)) - wind) * Math.min(1, dt * 6);
      const rect = room.current?.getBoundingClientRect();
      const p = pointer.current;
      const pVx = now - p.t < 80 ? p.vx : 0;
      const sub = 3;
      for (let s = 0; s < sub; s++) {
        const h = dt / sub;
        swings.current.forEach((sw, i) => {
          const g = 1900 / sw.L;
          let tau = -g * Math.sin(sw.th) - 1.1 * sw.om;
          tau += wind * 0.0016 * sw.gust; // breeze from scrolling
          tau += Math.sin(now / 1300 + sw.phase) * 0.18; // the room is never perfectly still
          if (rect) {
            const lx = layout[i];
            const cx = rect.left + (lx?.x ?? 0);
            const cy = rect.top + (lx?.y ?? 0) + (lx?.h ?? 0) * 0.5;
            const d = Math.hypot(p.x - cx, p.y - cy);
            if (d < 170) tau += pVx * 0.028 * (1 - d / 170);
          }
          sw.om += tau * h;
          sw.th += sw.om * h;
          sw.th = Math.max(-0.9, Math.min(0.9, sw.th));
        });
      }
      swings.current.forEach((sw, i) => {
        const el = prints.current[i];
        if (el) el.style.transform = `rotate(${sw.th}rad)`;
      });
      if (visible) raf = requestAnimationFrame(frame);
    }
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, width, memories.length]);

  // prints develop the first time the room is seen
  useEffect(() => {
    const el = room.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRatio > 0.25) {
          setDeveloped(true);
          io.disconnect();
        }
      },
      { threshold: [0.25] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onMove = useCallback((e: React.PointerEvent) => {
    const p = pointer.current;
    const now = performance.now();
    const dt = Math.max(8, now - p.t);
    p.vx = ((e.clientX - p.x) / dt) * 1000;
    if (Math.abs(p.vx) > 6000) p.vx = 0;
    p.x = e.clientX;
    p.y = e.clientY;
    p.t = now;
  }, []);

  const toggleLights = () => {
    play("click", 0.9);
    if (lights) {
      setLights(false);
      return;
    }
    setFlicker(true);
    window.setTimeout(() => {
      setFlicker(false);
      setLights(true);
    }, 900);
  };

  if (!memories.length) return null;
  const lit = lights || flicker;

  return (
    <section
      ref={section}
      id="xotiralar"
      data-chapter="Qorong‘i xona"
      className={`darkroom relative overflow-hidden py-20 transition-colors duration-700 sm:py-28 ${lights ? "is-lit" : ""} ${flicker ? "is-flicker" : ""}`}
      onPointerMove={onMove}
    >
      {/* safelight lamp + pull cord */}
      <div aria-hidden className="safelight pointer-events-none absolute left-1/2 top-0 h-[70%] w-[130%] -translate-x-1/2" />
      <button
        type="button"
        onClick={toggleLights}
        aria-pressed={lights}
        aria-label={lights ? "Chiroqni o‘chirish" : "Chiroqni yoqish"}
        className="group absolute right-3 top-0 z-20 flex flex-col items-center sm:right-[6%]"
      >
        <span className="h-12 w-px bg-white/40 transition-[height] duration-300 group-active:h-16 sm:h-32 sm:group-active:h-36" />
        <span className="grid size-7 place-items-center rounded-full border border-white/40 bg-white/10 text-[9px] text-white/80 backdrop-blur transition-transform group-hover:scale-110">
          ⏻
        </span>
        <span className="mt-2 hidden whitespace-nowrap font-hand text-lg text-white/70 sm:block">
          {lights ? "o‘chirish" : "chiroqni yoqish"}
        </span>
      </button>

      <div className="relative z-10 mx-auto max-w-6xl py-0 pl-5 pr-14 sm:px-8">
        <Reveal>
          <SectionLabel count={`${memories.length} surat`}>Qorong‘i xona</SectionLabel>
          <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <h2 className="max-w-xl font-serif text-[clamp(2rem,4.4vw,3.2rem)] font-light leading-[1.04] text-[#f6e9e4]">
              Suratlar hali
              <span className="italic text-[#ff8a7a]"> quriyapti.</span>
            </h2>
            <p className="max-w-xs text-[13px] leading-relaxed text-[#f6e9e4]/65 sm:mr-24">
              Sichqonchani suratlar ustidan yurgizing yoki tezroq aylantiring — ular tebranadi. Bosing — katta ochiladi.
            </p>
          </div>
        </Reveal>
      </div>

      <div ref={room} className="relative z-10 mx-auto mt-6 max-w-6xl px-2 sm:px-8" style={{ height: width ? height : 480 }}>
        {width > 0 && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
            {Array.from({ length: lines }, (_, l) => {
              const y0 = 60 + l * lineGap;
              return (
                <path
                  key={l}
                  d={`M -20 ${y0 - 6} Q ${width / 2} ${y0 + sag * 2} ${width + 20} ${y0 - 6}`}
                  fill="none"
                  stroke="rgba(240,220,200,0.55)"
                  strokeWidth="1.5"
                />
              );
            })}
          </svg>
        )}
        {width > 0 &&
          memories.map((m, i) => {
            const L = layout[i];
            const poster = m.type === "video" ? m.poster || v.coverImage : m.src;
            return (
              <button
                key={m.id}
                ref={(el) => {
                  prints.current[i] = el;
                }}
                type="button"
                onClick={() => {
                  const sw = swings.current[i];
                  if (sw) sw.om += 3;
                  play("click", 0.3);
                  setIndex(i);
                }}
                aria-label={`${m.title || "Xotira"} — katta ochish`}
                className="print group absolute origin-top"
                style={{ left: L.x - printW / 2, top: L.y - 8, width: printW }}
              >
                <Peg />
                <span className="block bg-[#f7f2ea] p-[5%] pb-[16%] shadow-[0_18px_28px_-14px_rgba(0,0,0,0.75)]">
                  <span className="relative block w-full overflow-hidden bg-[#e9e2d6]" style={{ aspectRatio: `1 / ${RATIO[m.ratio ?? "square"]}` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={poster}
                      alt={m.title || "Xotira"}
                      loading="lazy"
                      draggable={false}
                      className="print-img absolute inset-0 size-full object-cover"
                      style={{
                        opacity: developed || reduce ? 1 : 0,
                        transitionDelay: `${(i % 6) * 0.35}s`,
                      }}
                    />
                    {m.type === "video" && (
                      <span className="absolute inset-0 grid place-items-center">
                        <span className="grid size-11 place-items-center rounded-full border border-white/50 bg-black/35 text-white backdrop-blur-sm">
                          <Play className="ml-0.5 size-4 fill-current" />
                        </span>
                      </span>
                    )}
                  </span>
                  <span className="mt-[6%] block truncate px-1 text-center font-hand text-[clamp(0.9rem,1.5vw,1.25rem)] leading-tight text-[#3c3127]">
                    {m.title || m.date || "Xotira"}
                  </span>
                </span>
              </button>
            );
          })}
      </div>

      {lit && <span className="sr-only">Chiroq yoqildi</span>}
      <Lightbox memories={memories} index={index} onClose={() => setIndex(null)} onIndex={setIndex} />
    </section>
  );
}

function Peg() {
  return (
    <svg viewBox="0 0 20 44" className="absolute -top-[18px] left-1/2 z-10 h-[38px] w-[17px] -translate-x-1/2 drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]" aria-hidden>
      <rect x="2" y="0" width="7.5" height="44" rx="2" fill="#c8a06c" />
      <rect x="10.5" y="0" width="7.5" height="44" rx="2" fill="#b88c58" />
      <rect x="1" y="17" width="18" height="6" rx="1" fill="#8d8d8d" />
      <path d="M3 3 L3 40" stroke="#fff" strokeOpacity="0.25" />
    </svg>
  );
}
