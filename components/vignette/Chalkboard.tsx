"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { Eraser, PenLine } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFinePointer, useGateOpen } from "@/lib/experience";
import { play } from "@/lib/sound";
import type { Vignette } from "@/lib/types";
import { isInlineImage } from "@/lib/utils";

const CHALKS = [
  { name: "Oq", color: "#f5f2ea" },
  { name: "Sariq", color: "#f6df86" },
  { name: "Pushti", color: "#f5b3c6" },
  { name: "Ko‘k", color: "#a9d2f2" },
];

type Dust = { x: number; y: number; vx: number; vy: number; life: number; r: number };

/**
 * Doska — the hero. The class name is written in chalk letter by letter,
 * chalk dust falls from the tip, and visitors can write on the board too.
 */
export function Chalkboard({ v }: { v: Vignette }) {
  const reduce = useReducedMotion();
  const gateOpen = useGateOpen();
  const fine = useFinePointer();
  const section = useRef<HTMLElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const dustCanvas = useRef<HTMLCanvasElement>(null);
  const drawCanvas = useRef<HTMLCanvasElement>(null);
  const lines = useRef<(HTMLElement | null)[]>([]);
  const [progress, setProgress] = useState<number[]>([]);
  const [written, setWritten] = useState(false);
  const [photoIn, setPhotoIn] = useState(false);
  const [drawMode, setDrawMode] = useState(false);
  const [chalk, setChalk] = useState(CHALKS[0].color);
  const [hasDrawing, setHasDrawing] = useState(false);
  const dust = useRef<Dust[]>([]);
  const tip = useRef<{ x: number; y: number; on: boolean }>({ x: 0, y: 0, on: false });

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.9]);
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "12%"]);
  const fade = useTransform(scrollYProgress, [0.5, 1], [1, 0.35]);

  const texts = [
    v.lastBellDate || "25-may",
    "So‘nggi qo‘ng‘iroq",
    v.className,
    `Bitiruvchilar · ${v.graduationYear}`,
    v.motto ? `“${v.motto}”` : "",
  ];

  // ---- writing sequence ----
  useEffect(() => {
    if (reduce) {
      setProgress(texts.map(() => 1));
      setWritten(true);
      setPhotoIn(true);
      return;
    }
    if (!gateOpen) return;
    let cancelled = false;
    let raf = 0;
    const order = [0, 1, 2, 3, 4].filter((i) => texts[i]);
    const durations = order.map((i) =>
      Math.min(1.8, Math.max(0.45, texts[i].length * (i === 2 ? 0.1 : i === 4 ? 0.028 : 0.04))),
    );
    const prog = texts.map(() => 0);
    let idx = 0;
    let start = performance.now() + 350;
    let lastChalk = 0;

    const tick = (now: number) => {
      if (cancelled) return;
      const li = order[idx];
      const t = Math.max(0, (now - start) / 1000 / durations[idx]);
      // slight ease with "hesitations" like a real hand
      const p = Math.min(1, t + Math.sin(t * 18) * 0.008);
      prog[li] = Math.max(0, p);
      setProgress([...prog]);

      const el = lines.current[li];
      const b = board.current?.getBoundingClientRect();
      if (el && b && p > 0 && p < 1) {
        const r = el.getBoundingClientRect();
        tip.current = {
          x: r.left - b.left + r.width * p,
          y: r.top - b.top + r.height * (0.42 + 0.3 * Math.sin(now / 38)),
          on: true,
        };
        if (now - lastChalk > 140) {
          play("chalk", 0.16, li === 2 ? 0.9 : 0.6);
          lastChalk = now;
        }
      } else tip.current.on = false;

      if (t >= 1) {
        prog[li] = 1;
        if (li === 3) setPhotoIn(true);
        idx += 1;
        start = now + 200;
        if (idx >= order.length) {
          tip.current.on = false;
          setProgress([...prog]);
          setWritten(true);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gateOpen, reduce]);

  // ---- chalk dust ----
  useEffect(() => {
    if (reduce) return;
    const c = dustCanvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    let raf = 0;
    let last = performance.now();
    const fit = () => {
      const r = c.getBoundingClientRect();
      c.width = r.width;
      c.height = r.height;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (tip.current.on) {
        for (let i = 0; i < 3; i++) {
          dust.current.push({
            x: tip.current.x + (Math.random() - 0.5) * 6,
            y: tip.current.y + (Math.random() - 0.5) * 6,
            vx: (Math.random() - 0.5) * 30,
            vy: Math.random() * 30,
            life: 1,
            r: 0.6 + Math.random() * 1.6,
          });
        }
      }
      ctx.clearRect(0, 0, c.width, c.height);
      const arr = dust.current;
      for (let i = arr.length - 1; i >= 0; i--) {
        const d = arr[i];
        d.vy += 260 * dt;
        d.vx *= 0.98;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.life -= dt * 0.7;
        if (d.life <= 0 || d.y > c.height) {
          arr.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(245,242,234,${d.life * 0.7})`;
        ctx.fillRect(d.x, d.y, d.r, d.r);
      }
      if (arr.length > 600) arr.splice(0, arr.length - 600);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [reduce]);

  // ---- visitor drawing ----
  const drawState = useRef<{ down: boolean; x: number; y: number; lastSound: number }>({
    down: false,
    x: 0,
    y: 0,
    lastSound: 0,
  });

  useEffect(() => {
    const c = drawCanvas.current;
    if (!c) return;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      // keep what was drawn when the board resizes
      const prev = c.width ? ctx.getImageData(0, 0, c.width, c.height) : null;
      c.width = r.width;
      c.height = r.height;
      if (prev) ctx.putImageData(prev, 0, 0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => ro.disconnect();
  }, []);

  const chalkLine = useCallback(
    (x0: number, y0: number, x1: number, y1: number) => {
      const ctx = drawCanvas.current?.getContext("2d");
      if (!ctx) return;
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(dist / 1.5));
      ctx.fillStyle = chalk;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t;
        for (let k = 0; k < 4; k++) {
          ctx.globalAlpha = 0.25 + Math.random() * 0.55;
          const s = 0.8 + Math.random() * 1.8;
          ctx.fillRect(x + (Math.random() - 0.5) * 5, y + (Math.random() - 0.5) * 5, s, s);
        }
      }
      ctx.globalAlpha = 1;
    },
    [chalk],
  );

  const canDraw = written && (fine || drawMode);

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw) return;
    const r = e.currentTarget.getBoundingClientRect();
    drawState.current = { ...drawState.current, down: true, x: e.clientX - r.left, y: e.clientY - r.top };
    e.currentTarget.setPointerCapture(e.pointerId);
    chalkLine(drawState.current.x, drawState.current.y, drawState.current.x + 0.5, drawState.current.y + 0.5);
    setHasDrawing(true);
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = drawState.current;
    if (!s.down) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    chalkLine(s.x, s.y, x, y);
    const now = performance.now();
    if (now - s.lastSound > 110 && Math.hypot(x - s.x, y - s.y) > 2) {
      play("chalk", 0.12, 0.5);
      s.lastSound = now;
    }
    s.x = x;
    s.y = y;
  };
  const onUp = () => {
    drawState.current.down = false;
  };

  const erase = () => {
    const c = drawCanvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    play("chalk", 0.7, 0.8);
    const start = performance.now();
    const dur = 800;
    const sweep = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      ctx.globalCompositeOperation = "destination-out";
      const rows = 5;
      const row = Math.min(rows - 1, Math.floor(t * rows));
      const local = t * rows - row;
      const x = row % 2 === 0 ? local * c.width : (1 - local) * c.width;
      const yy = ((row + 0.5) / rows) * c.height;
      ctx.beginPath();
      ctx.ellipse(x, yy, 70, c.height / rows / 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      if (t < 1) requestAnimationFrame(sweep);
      else {
        ctx.clearRect(0, 0, c.width, c.height);
        setHasDrawing(false);
      }
    };
    requestAnimationFrame(sweep);
  };

  const line = (i: number, className: string, color?: string) => {
    const p = progress[i] ?? 0;
    return (
      <span
        ref={(el) => {
          lines.current[i] = el;
        }}
        className={`chalk-text inline-block pr-[0.15em] ${className}`}
        style={{
          clipPath: `inset(-20% ${(1 - p) * 100}% -30% -5%)`,
          color: color ?? "#f5f2ea",
        }}
      >
        {texts[i]}
      </span>
    );
  };

  return (
    <section
      ref={section}
      id="doska"
      data-chapter="Doska"
      className="relative flex min-h-[100svh] items-center justify-center overflow-hidden px-3 pb-8 pt-20 sm:px-8 sm:pt-24"
    >
      <motion.div style={reduce ? undefined : { scale, y, opacity: fade }} className="relative w-full max-w-6xl">
        {/* wooden frame */}
        <div className="wood-frame relative rounded-[6px] p-[9px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.7)] sm:p-[14px]">
          <div
            ref={board}
            className="chalkboard relative aspect-[3/4] w-full overflow-hidden rounded-[3px] sm:aspect-[16/10]"
          >
            <div className="relative z-10 flex h-full flex-col px-[6%] pb-[5%] pt-[5%]">
              <div className="flex items-start justify-between gap-4 font-hand text-[clamp(1.2rem,2.6vw,2rem)] leading-none">
                {line(0, "")}
                {line(1, "text-right")}
              </div>

              <div className="mt-[4%] flex flex-1 flex-col gap-[6%] sm:flex-row sm:items-center sm:gap-[4%]">
                <div className="flex flex-col items-center text-center sm:w-[62%] sm:items-start sm:text-left">
                  <h2 className="relative font-hand font-bold leading-[0.9]">
                    {line(2, "text-[clamp(3.4rem,11vw,9.5rem)]")}
                    <svg
                      viewBox="0 0 400 30"
                      preserveAspectRatio="none"
                      className="chalk-stroke absolute -bottom-[0.16em] left-[2%] h-[0.22em] w-[92%] overflow-visible"
                      aria-hidden
                    >
                      <path
                        d="M5 18 C80 6 160 26 240 14 S360 8 395 16"
                        fill="none"
                        stroke="#f6df86"
                        strokeWidth="6"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                        pathLength={1}
                        style={{
                          strokeDasharray: "1 1",
                          strokeDashoffset: 1 - Math.min(1, (progress[3] ?? 0) * 1.6),
                        }}
                      />
                    </svg>
                  </h2>
                  <p className="mt-[0.5em] font-hand text-[clamp(1.5rem,3.6vw,2.9rem)] leading-tight">
                    {line(3, "", "#f6df86")}
                  </p>
                  {texts[4] && (
                    <p className="mt-[0.6em] max-w-[34ch] -rotate-1 font-hand text-[clamp(1.15rem,2.2vw,1.9rem)] leading-snug">
                      {line(4, "")}
                    </p>
                  )}
                </div>

                {/* the class photo stuck to the board with a magnet */}
                <motion.div
                  initial={false}
                  animate={
                    photoIn
                      ? { opacity: 1, scale: 1, rotate: 4, y: 0 }
                      : { opacity: 0, scale: 1.35, rotate: -8, y: -30 }
                  }
                  transition={{ type: "spring", stiffness: 260, damping: 18 }}
                  onAnimationComplete={() => {
                    if (photoIn) play("thud", 0.6);
                  }}
                  className="relative mx-auto w-[min(58%,320px)] bg-[#fbf8f0] p-[3.5%] pb-[14%] shadow-[0_18px_30px_-12px_rgba(0,0,0,0.7)] sm:w-[34%]"
                >
                  <span
                    aria-hidden
                    className="absolute -top-3 left-1/2 z-10 size-7 -translate-x-1/2 rounded-full shadow-[0_4px_6px_rgba(0,0,0,0.45)]"
                    style={{ background: "radial-gradient(circle at 35% 30%, #ff8a8a, #c51f2e 60%, #7d0f19)" }}
                  />
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-300">
                    <Image
                      src={v.coverImage}
                      alt={`${v.className} sinf rasmi`}
                      fill
                      priority
                      unoptimized={isInlineImage(v.coverImage)}
                      sizes="(max-width: 640px) 60vw, 360px"
                      className="object-cover"
                      style={{ objectPosition: v.coverPosition, filter: "var(--v-photo)" }}
                    />
                  </div>
                  <p className="absolute inset-x-0 bottom-[3%] text-center font-hand text-[clamp(1rem,2vw,1.6rem)] text-neutral-700">
                    Bizning sinf
                  </p>
                </motion.div>
              </div>
            </div>

            {/* visitor's chalk + falling dust */}
            <canvas
              ref={drawCanvas}
              aria-label="Doskaga yozish maydoni"
              className="absolute inset-0 z-20 h-full w-full"
              style={{
                touchAction: canDraw && !fine ? "none" : "auto",
                cursor: canDraw ? "crosshair" : "default",
                pointerEvents: canDraw ? "auto" : "none",
              }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            />
            <canvas ref={dustCanvas} aria-hidden className="pointer-events-none absolute inset-0 z-30 h-full w-full" />
          </div>

          {/* chalk tray */}
          <div className="relative mt-[6px] flex h-9 items-center justify-between gap-3 rounded-[3px] px-3 shadow-[inset_0_2px_3px_rgba(0,0,0,0.4)] sm:h-11 sm:px-5 wood-tray">
            <div className="flex items-center gap-2 sm:gap-3">
              {CHALKS.map((c) => (
                <button
                  key={c.color}
                  type="button"
                  onClick={() => {
                    setChalk(c.color);
                    if (!fine) setDrawMode(true);
                    play("click", 0.4);
                  }}
                  aria-label={`${c.name} bo‘r`}
                  aria-pressed={chalk === c.color}
                  className="h-2.5 rounded-full shadow-[0_2px_2px_rgba(0,0,0,0.4)] transition-transform hover:-translate-y-0.5 sm:h-3"
                  style={{
                    width: chalk === c.color ? 34 : 26,
                    background: `linear-gradient(${c.color}, ${c.color} 60%, rgba(0,0,0,0.15))`,
                    transform: chalk === c.color ? "translateY(-3px) rotate(-6deg)" : undefined,
                  }}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              {!fine && written && (
                <button
                  type="button"
                  onClick={() => setDrawMode((d) => !d)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-[11px] text-white/85"
                >
                  <PenLine className="size-3.5" />
                  {drawMode ? "Tayyor" : "Yozish"}
                </button>
              )}
              <button
                type="button"
                onClick={erase}
                disabled={!hasDrawing}
                aria-label="Doskani tozalash"
                className="group relative h-6 w-14 rounded-[3px] bg-gradient-to-b from-[#3d3d44] to-[#1e1e22] shadow-[0_3px_4px_rgba(0,0,0,0.45)] transition-transform enabled:hover:-translate-y-0.5 disabled:opacity-60 sm:h-7 sm:w-16"
              >
                <span className="absolute inset-x-0 bottom-0 h-2 rounded-b-[3px] bg-[#d9d6cf]" />
                <Eraser className="relative mx-auto size-3.5 text-white/70" />
              </button>
            </div>
          </div>
        </div>

        {written && (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="mt-4 text-center font-hand text-xl sm:text-2xl"
            style={{ color: "var(--v-muted)" }}
          >
            {fine ? "Doskaga o‘zingiz ham yozib ko‘ring ✎" : "“Yozish”ni bosing va doskaga imzo qoldiring ✎"}
          </motion.p>
        )}
      </motion.div>
    </section>
  );
}
