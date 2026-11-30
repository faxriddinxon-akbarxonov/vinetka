"use client";

import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { play } from "@/lib/sound";
import type { TimelineItem, Vignette } from "@/lib/types";
import { isInlineImage } from "@/lib/utils";
import { SectionLabel } from "./shared";

/**
 * Yillar lentasi — the section pins and an old film strip winds sideways as
 * you scroll. The frame in the projector's light is bright, the year counter
 * rolls like a mechanical odometer.
 */
export function Timeline({ v }: { v: Vignette }) {
  const ref = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [distance, setDistance] = useState(0);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const reduce = useReducedMotion();
  const n = v.timeline.length;

  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => setDistance(Math.max(0, el.scrollWidth - window.innerWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  const x = useTransform(smooth, [0, 1], [0, -distance]);
  const bar = useTransform(smooth, [0, 1], [0, 1]);

  useMotionValueEvent(smooth, "change", (p) => {
    const i = Math.max(0, Math.min(n - 1, Math.round(p * (n - 0.6) - 0.2)));
    if (i !== activeRef.current) {
      activeRef.current = i;
      setActive(i);
      play("click", 0.25);
    }
  });

  if (!n) return null;

  const heading = (
    <Reveal>
      <SectionLabel count={`${n} lahza`}>Yillar lentasi</SectionLabel>
      <div className="mt-6 flex items-end justify-between gap-6">
        <h2 className="max-w-xl font-serif text-[clamp(2rem,4.4vw,3.2rem)] font-light leading-[1.04]">
          Boshidan
          <span className="italic" style={{ color: "var(--v-accent)" }}>
            {" "}
            bugungacha.
          </span>
        </h2>
        {!reduce && <Odometer value={v.timeline[active]?.year ?? ""} />}
      </div>
    </Reveal>
  );

  if (reduce) {
    return (
      <section ref={ref} id="yillar" data-chapter="Yillar" className="relative py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">{heading}</div>
        <div className="mt-10 flex gap-5 overflow-x-auto px-5 pb-6 sm:px-8">
          {v.timeline.map((item, i) => (
            <Frame key={item.id} item={item} index={i} lit />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={ref}
      id="yillar"
      data-chapter="Yillar"
      className="relative"
      style={{ height: `calc(100svh + ${distance * 1.15}px)` }}
    >
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden pb-10 pt-20">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">{heading}</div>

        <div className="relative mt-8 sm:mt-10">
          {/* projector beam */}
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 left-1/2 h-[140%] w-[70%] -translate-x-1/2 opacity-30 blur-2xl"
            style={{ background: "radial-gradient(ellipse at 50% 40%, rgba(255,236,200,0.5), transparent 65%)" }}
          />
          <motion.div
            ref={track}
            style={{ x }}
            className="relative flex w-max gap-4 bg-[#0d0c0b] px-[max(1.25rem,calc((100vw-72rem)/2+2rem))] py-9 sm:gap-6"
          >
            <span aria-hidden className="sprockets absolute inset-x-0 top-0 h-7" />
            <span aria-hidden className="sprockets absolute inset-x-0 bottom-0 h-7" />
            {v.timeline.map((item, i) => (
              <Frame key={item.id} item={item} index={i} lit={i === active} />
            ))}
            <div className="flex w-[40vw] shrink-0 items-center justify-center sm:w-[24rem]">
              <p className="font-hand text-3xl text-white/70 sm:text-4xl">davomi bor…</p>
            </div>
          </motion.div>
        </div>

        <div className="mx-auto mt-8 w-full max-w-6xl px-5 sm:px-8">
          <div className="h-px w-full" style={{ backgroundColor: "var(--v-line)" }}>
            <motion.div style={{ scaleX: bar, backgroundColor: "var(--v-accent)" }} className="h-px origin-left" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Frame({ item, index, lit }: { item: TimelineItem; index: number; lit: boolean }) {
  return (
    <article
      className="relative flex w-[78vw] shrink-0 flex-col overflow-hidden rounded-[3px] bg-neutral-900 transition-[opacity,filter,transform] duration-500 sm:w-[26rem]"
      style={{
        opacity: lit ? 1 : 0.5,
        filter: lit ? "none" : "grayscale(0.6) brightness(0.7)",
        transform: lit ? "scale(1)" : "scale(0.97)",
      }}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden">
        {item.photo ? (
          <Image
            src={item.photo}
            alt={item.title}
            fill
            unoptimized={isInlineImage(item.photo)}
            sizes="(max-width: 640px) 78vw, 26rem"
            className="object-cover"
            style={{ filter: "var(--v-photo)" }}
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{ background: "linear-gradient(135deg, color-mix(in srgb, var(--v-accent) 40%, #111), #0b0b0b)" }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
        {lit && <div aria-hidden className="projector-flicker absolute inset-0" />}
        <span className="absolute left-4 top-3 font-serif text-[clamp(2.6rem,7vw,4.2rem)] font-light leading-none text-white/90 drop-shadow">
          {item.year}
        </span>
        <span className="absolute right-3 top-3 font-mono text-[10px] tracking-widest text-[#ffb36b]/80">
          {String(index + 1).padStart(2, "0")}A ▸
        </span>
      </div>
      <div className="flex-1 p-4 sm:p-5">
        <h3 className="font-serif text-xl leading-snug text-white sm:text-2xl">{item.title}</h3>
        {item.text && <p className="mt-2 text-[13px] leading-relaxed text-white/60">{item.text}</p>}
      </div>
    </article>
  );
}

/** mechanical year counter: every digit is a rolling wheel */
function Odometer({ value }: { value: string }) {
  return (
    <div
      aria-label={value}
      className="flex shrink-0 overflow-hidden rounded-md border px-2 py-1 font-serif text-[clamp(2rem,5vw,3.4rem)] leading-none tabular-nums"
      style={{ borderColor: "var(--v-line)", color: "var(--v-accent)" }}
    >
      {value.split("").map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="relative inline-block h-[1em] w-[0.62em] overflow-hidden" aria-hidden>
            <span
              className="absolute left-0 top-0 flex flex-col transition-transform duration-700 ease-[cubic-bezier(0.2,0.9,0.25,1.15)]"
              style={{ transform: `translateY(-${Number(ch)}em)` }}
            >
              {"0123456789".split("").map((d) => (
                <span key={d} className="block h-[1em] text-center">
                  {d}
                </span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} aria-hidden>
            {ch}
          </span>
        ),
      )}
    </div>
  );
}
