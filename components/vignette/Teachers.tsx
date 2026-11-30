"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { personImage } from "@/lib/avatar";
import { buzz, play } from "@/lib/sound";
import type { Person, Vignette } from "@/lib/types";
import { SectionLabel } from "./shared";

/** Ustozlar — classic vinetka ovals in gilded frames, and a way to say thank you. */
export function Teachers({ v }: { v: Vignette }) {
  if (!v.teachers.length) return null;
  return (
    <section id="ustozlar" data-chapter="Ustozlar" className="relative overflow-hidden py-20 sm:py-28">
      <div
        className="pointer-events-none absolute right-0 top-1/3 size-[420px] rounded-full opacity-[0.07] blur-3xl"
        style={{ background: "var(--v-accent)" }}
      />
      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <SectionLabel count="minnatdorchilik">Ustozlar</SectionLabel>
          <h2 className="mt-6 max-w-xl font-serif text-[clamp(2rem,4.4vw,3.2rem)] font-light leading-[1.04]">
            Bizni biz qilgan
            <span className="italic" style={{ color: "var(--v-accent)" }}>
              {" "}
              insonlar.
            </span>
          </h2>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
          {v.teachers.map((t, i) => (
            <TeacherOval key={t.id} t={t} i={i} slug={v.slug} />
          ))}
        </div>
      </div>
    </section>
  );
}

function TeacherOval({ t, i, slug }: { t: Person; i: number; slug: string }) {
  const reduce = useReducedMotion();
  const [thanked, setThanked] = useState(false);
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number; r: number; s: number }[]>([]);
  const key = `vinetka:rahmat:${slug}:${t.id}`;
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      setThanked(window.localStorage.getItem(key) === "1");
    } catch {
      /* ignore */
    }
  }, [key]);

  const thank = () => {
    play("pop", 0.8, 1.2);
    buzz(20);
    setThanked(true);
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
    if (reduce) return;
    const burst = Array.from({ length: 14 }, (_, k) => ({
      id: Date.now() + k,
      x: (Math.random() - 0.5) * 160,
      y: -140 - Math.random() * 80,
      r: (Math.random() - 0.5) * 60,
      s: 0.6 + Math.random() * 0.9,
    }));
    setHearts((h) => [...h, ...burst]);
    window.setTimeout(() => setHearts((h) => h.filter((x) => !burst.includes(x))), 2200);
  };

  return (
    <motion.figure
      initial={reduce ? false : { opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.9, delay: (i % 4) * 0.12, ease: [0.16, 1, 0.3, 1] }}
      className="group flex flex-col items-center text-center"
    >
      <div className="relative w-[min(70vw,230px)]">
        <motion.div
          initial={reduce ? false : { filter: "blur(10px) brightness(1.8)", opacity: 0.2 }}
          whileInView={{ filter: "blur(0px) brightness(1)", opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.8, delay: 0.5 + (i % 4) * 0.12 }}
          className="relative mx-auto aspect-[4/5] w-[84%] overflow-hidden rounded-[50%]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={personImage(t)}
            alt={t.name}
            className="absolute inset-0 size-full object-cover"
            style={{ filter: "var(--v-photo)" }}
          />
        </motion.div>
        <svg viewBox="0 0 200 250" className="pointer-events-none absolute inset-[-8%] h-[116%] w-[116%] overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={`gold-${t.id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff2c4" />
              <stop offset="0.3" stopColor="#d9b25e" />
              <stop offset="0.55" stopColor="#8f6522" />
              <stop offset="0.8" stopColor="#e8c77a" />
              <stop offset="1" stopColor="#a47a32" />
            </linearGradient>
          </defs>
          <motion.ellipse
            cx="100"
            cy="125"
            rx="86"
            ry="110"
            fill="none"
            stroke={`url(#gold-${t.id})`}
            strokeWidth="9"
            initial={reduce ? false : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.6, delay: 0.2 + (i % 4) * 0.12, ease: "easeInOut" }}
          />
          <ellipse cx="100" cy="125" rx="92" ry="116" fill="none" stroke={`url(#gold-${t.id})`} strokeWidth="1.4" opacity="0.8" />
          {Array.from({ length: 28 }, (_, k) => {
            const a = (k / 28) * Math.PI * 2;
            // rounded: Node and browsers disagree on the last digits of cos/sin
            const cx = Math.round((100 + 92 * Math.cos(a)) * 100) / 100;
            const cy = Math.round((125 + 116 * Math.sin(a)) * 100) / 100;
            return <circle key={k} cx={cx} cy={cy} r="2.3" fill={`url(#gold-${t.id})`} />;
          })}
          <path d="M84 10 Q100 -4 116 10 Q108 8 100 16 Q92 8 84 10 Z" fill={`url(#gold-${t.id})`} />
          <path d="M84 240 Q100 254 116 240 Q108 242 100 234 Q92 242 84 240 Z" fill={`url(#gold-${t.id})`} />
        </svg>
        <span aria-hidden className="frame-shine pointer-events-none absolute inset-[-8%] rounded-[50%]" />
      </div>

      <figcaption className="mt-7">
        <p className="font-serif text-[1.45rem] leading-tight" style={{ color: "var(--v-ink)" }}>
          {t.name}
        </p>
        {t.role && (
          <p className="mt-1 text-[11px] uppercase tracking-[0.16em]" style={{ color: "var(--v-muted)" }}>
            {t.role}
          </p>
        )}
        {t.quote && (
          <p className="mx-auto mt-3 max-w-[26ch] font-serif text-[1.05rem] italic leading-relaxed" style={{ color: "var(--v-ink)", opacity: 0.75 }}>
            “{t.quote}”
          </p>
        )}
        <div className="relative mt-4 inline-block">
          <button
            ref={btn}
            type="button"
            onClick={thank}
            className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[12px] transition-colors hover:bg-[var(--v-accent)] hover:text-[var(--v-bg)]"
            style={{ borderColor: "var(--v-line)", color: "var(--v-ink)" }}
          >
            <Heart className={`size-3.5 ${thanked ? "fill-current text-[#e0475b]" : ""}`} />
            {thanked ? "Rahmat aytildi" : "Rahmat aytish"}
          </button>
          {hearts.map((h) => (
            <motion.span
              key={h.id}
              aria-hidden
              initial={{ x: 0, y: 0, opacity: 1, scale: 0.3, rotate: 0 }}
              animate={{ x: h.x, y: h.y, opacity: 0, scale: h.s, rotate: h.r }}
              transition={{ duration: 1.8, ease: [0.2, 0.7, 0.3, 1] }}
              className="pointer-events-none absolute left-1/2 top-0 text-[#e0475b]"
            >
              <Heart className="size-4 fill-current" />
            </motion.span>
          ))}
        </div>
      </figcaption>
    </motion.figure>
  );
}
