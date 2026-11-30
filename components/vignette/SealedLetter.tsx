"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { personImage } from "@/lib/avatar";
import { buzz, play, sound } from "@/lib/sound";
import type { Vignette } from "@/lib/types";
import { ScrollWords } from "./ScrollWords";
import { initials, SectionLabel } from "./shared";

type Phase = "sealed" | "opening" | "open";

const SHARDS: string[] = [
  "50% 50%, 50% 0%, 100% 0%, 100% 30%",
  "50% 50%, 100% 30%, 100% 85%",
  "50% 50%, 100% 85%, 100% 100%, 40% 100%",
  "50% 50%, 40% 100%, 0% 100%, 0% 70%",
  "50% 50%, 0% 70%, 0% 10%",
  "50% 50%, 0% 10%, 0% 0%, 50% 0%",
];

/**
 * Ustozning maktubi — a sealed envelope. Breaking the wax seal (or simply
 * waiting) opens the flap, the letter slides out and unfolds; the words then
 * ink in as you scroll.
 */
export function SealedLetter({ v }: { v: Vignette }) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("sealed");
  const [cracked, setCracked] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const shardEls = useRef<(HTMLDivElement | null)[]>([]);
  const letter = v.letter;

  const teacherName = letter?.signature || v.teachers[0]?.name || "Sinf rahbari";
  const teacher = v.teachers.find((t) => t.name === teacherName);
  const portrait = letter?.photo || personImage(teacher ?? { id: teacherName, name: teacherName });
  const mono = initials(teacherName) || "V";

  const open = useCallback(() => {
    if (phase !== "sealed") return;
    sound.enableFromGesture();
    setCracked(true);
    setPhase("opening");
    play("crack", 1);
    buzz(30);
    // the shards fall with gravity
    const shards = SHARDS.map((_, i) => {
      const a = (i / SHARDS.length) * Math.PI * 2 + Math.random() * 0.5;
      return {
        x: 0,
        y: 0,
        r: 0,
        vx: Math.cos(a) * (140 + Math.random() * 160),
        vy: Math.sin(a) * 120 - 260 - Math.random() * 120,
        vr: (Math.random() - 0.5) * 900,
      };
    });
    let last = performance.now();
    const start = last;
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const age = (now - start) / 1000;
      shards.forEach((s, i) => {
        s.vy += 1500 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.r += s.vr * dt;
        const el = shardEls.current[i];
        if (el) {
          el.style.transform = `translate(${s.x}px, ${s.y}px) rotate(${s.r}deg)`;
          el.style.opacity = String(Math.max(0, 1 - Math.max(0, age - 0.6) * 1.6));
        }
      });
      if (age < 1.4) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    window.setTimeout(() => play("page", 0.7), 420);
    window.setTimeout(() => play("whoosh", 0.35, 0.6), 1100);
    window.setTimeout(() => setPhase("open"), 2300);
  }, [phase]);

  // nobody clicked? open it anyway once it has been in view for a while
  useEffect(() => {
    if (phase !== "sealed" || reduce) return;
    const el = stage.current;
    if (!el) return;
    let timer = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        window.clearTimeout(timer);
        if (e.intersectionRatio > 0.75) timer = window.setTimeout(open, 3200);
      },
      { threshold: [0, 0.75, 1] },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, [phase, open, reduce]);

  if (!letter?.text) return null;
  const paragraphs = letter.text.split(/\n{2,}/).filter(Boolean);
  const showLetter = reduce || phase === "open";

  return (
    <section id="xat" data-chapter="Xat" className="relative overflow-hidden py-20 sm:py-28">
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 opacity-[0.08] blur-3xl"
        style={{ background: "var(--v-accent)" }}
      />
      <div className="relative mx-auto max-w-3xl px-5 sm:px-8">
        <SectionLabel count="muhrlangan">Ustozning maktubi</SectionLabel>

        <AnimatePresence mode="wait" initial={false}>
          {!showLetter ? (
            <motion.div
              key="envelope"
              ref={stage}
              exit={{ opacity: 0, y: 60, scale: 0.92, transition: { duration: 0.6 } }}
              className="relative mx-auto mt-10 w-full max-w-[600px] [perspective:1400px]"
            >
              <Envelope
                v={v}
                phase={phase}
                cracked={cracked}
                mono={mono}
                onOpen={open}
                shardEls={shardEls}
                preview={paragraphs[0] ?? ""}
                title={letter.title}
              />
              <p className="mt-6 text-center font-hand text-2xl" style={{ color: "var(--v-muted)" }}>
                {phase === "sealed" ? "Muhrni bosib sindiring" : "Ochilmoqda…"}
              </p>
            </motion.div>
          ) : (
            <motion.article
              key="letter"
              initial={reduce ? false : { opacity: 0, rotateX: 55, scaleY: 0.4, y: -40 }}
              animate={{ opacity: 1, rotateX: 0, scaleY: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 70, damping: 16 }}
              style={{ transformOrigin: "50% 0%", transformPerspective: 1400 }}
              className="letter-paper relative mx-auto mt-10 max-w-2xl px-6 pb-12 pt-10 shadow-[0_30px_60px_-25px_rgba(0,0,0,0.55)] sm:px-14 sm:pb-16 sm:pt-14"
            >
              {/* fold creases */}
              <span aria-hidden className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-gradient-to-r from-transparent via-black/10 to-transparent" />
              <span aria-hidden className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-gradient-to-r from-transparent via-black/10 to-transparent" />

              <div className="flex items-start justify-between gap-4 text-[#6d5c49]">
                <p className="text-[11px] uppercase tracking-[0.22em]">{v.overline || v.school}</p>
                <p className="font-hand text-xl">
                  {v.lastBellDate}, {v.graduationYear}
                </p>
              </div>
              {letter.title && (
                <h2 className="mt-8 font-hand text-[clamp(2.2rem,5vw,3.2rem)] leading-tight text-[#2d241b]">
                  {letter.title}
                </h2>
              )}
              <div className="mt-5 space-y-5 font-hand text-[1.55rem] leading-[1.45] text-[#2d241b] sm:text-[1.7rem]">
                {paragraphs.map((p, i) => (
                  <ScrollWords key={i} text={p} />
                ))}
              </div>
              <div className="mt-10 flex items-center justify-end gap-4">
                <div className="text-right">
                  <p className="-rotate-3 font-hand text-[2.4rem] leading-none" style={{ color: "#1f3f8f" }}>
                    {teacherName}
                  </p>
                  {letter.role && (
                    <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-[#7a6a58]">{letter.role}</p>
                  )}
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={portrait}
                  alt={teacherName}
                  className="size-16 rounded-full border-2 object-cover sm:size-20"
                  style={{ borderColor: "var(--v-accent)", filter: "var(--v-photo)" }}
                />
              </div>
            </motion.article>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

function Envelope({
  v,
  phase,
  cracked,
  mono,
  onOpen,
  shardEls,
  preview,
  title,
}: {
  v: Vignette;
  phase: Phase;
  cracked: boolean;
  mono: string;
  onOpen: () => void;
  shardEls: React.RefObject<(HTMLDivElement | null)[]>;
  preview: string;
  title?: string;
}) {
  const opening = phase !== "sealed";
  return (
    <div className="relative aspect-[1.55] w-full select-none">
      {/* back of the envelope (inside) */}
      <div className="envelope-inside absolute inset-0 rounded-[6px]" />

      {/* the letter, folded, inside */}
      <motion.div
        initial={false}
        animate={opening ? { y: "-58%" } : { y: "0%" }}
        transition={{ delay: opening ? 0.95 : 0, duration: 1.1, ease: [0.25, 1, 0.3, 1] }}
        className="letter-paper absolute inset-x-[6%] top-[6%] h-[88%] overflow-hidden px-[6%] pt-[5%]"
        style={{ zIndex: 2 }}
      >
        {title && <p className="font-hand text-[clamp(1.2rem,3.4vw,2rem)] text-[#2d241b]">{title}</p>}
        <p className="mt-2 font-hand text-[clamp(0.95rem,2.4vw,1.3rem)] leading-snug text-[#2d241b]/80">{preview}</p>
      </motion.div>

      {/* front pocket */}
      <svg
        viewBox="0 0 155 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_18px_24px_rgba(0,0,0,0.35)]"
        style={{ zIndex: 3 }}
        aria-hidden
      >
        <defs>
          <linearGradient id="env-l" x1="0" x2="1">
            <stop offset="0" stopColor="var(--v-paper)" />
            <stop offset="1" stopColor="color-mix(in srgb, var(--v-paper) 88%, #7a5a33)" />
          </linearGradient>
          <linearGradient id="env-b" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="var(--v-paper)" />
            <stop offset="1" stopColor="color-mix(in srgb, var(--v-paper) 90%, #7a5a33)" />
          </linearGradient>
        </defs>
        <path d="M0 0 L77.5 55 L0 100 Z" fill="url(#env-l)" />
        <path d="M155 0 L77.5 55 L155 100 Z" fill="url(#env-l)" />
        <path d="M0 100 L77.5 48 L155 100 Z" fill="url(#env-b)" />
        <path d="M0 100 L77.5 48 L155 100" fill="none" stroke="#000" strokeOpacity="0.08" strokeWidth="0.4" />
      </svg>

      {/* address + stamp */}
      <div className="pointer-events-none absolute bottom-[10%] left-[8%] text-left" style={{ zIndex: 4 }}>
        <p className="font-hand text-[clamp(1rem,2.6vw,1.6rem)] leading-tight text-[#3b2c20]">Kimga: {v.className}</p>
        <p className="font-hand text-[clamp(0.9rem,2.2vw,1.35rem)] leading-tight text-[#3b2c20]/75">
          bitiruvchilariga · {v.graduationYear}
        </p>
      </div>
      <div className="stamp pointer-events-none absolute right-[5%] top-[52%] w-[17%]" style={{ zIndex: 4 }} aria-hidden>
        <div className="aspect-[4/5] w-full p-[8%]">
          <div className="flex h-full flex-col items-center justify-between rounded-[2px] bg-[#c84a3a] p-[6%] text-[#fde9c8]">
            <svg viewBox="0 0 40 40" className="w-[70%]">
              <path d="M20 6 C14 6 12 12 12 18 C12 26 8 28 6 30 L34 30 C32 28 28 26 28 18 C28 12 26 6 20 6 Z" fill="#fde9c8" />
              <circle cx="20" cy="33" r="3" fill="#fde9c8" />
            </svg>
            <span className="text-[clamp(6px,1.2vw,9px)] font-semibold tracking-wider">{v.graduationYear}</span>
          </div>
        </div>
      </div>

      {/* flap: folds up to a line, then the opened flap unfolds above the envelope */}
      <motion.div
        initial={false}
        animate={opening ? { scaleY: 0 } : { scaleY: 1 }}
        transition={{ delay: opening ? 0.3 : 0, duration: 0.36, ease: [0.55, 0, 1, 0.45] }}
        className="absolute inset-x-0 top-0 h-[58%] origin-top"
        style={{ zIndex: 5 }}
      >
        <svg viewBox="0 0 155 58" preserveAspectRatio="none" className="absolute inset-0 h-full w-full drop-shadow-[0_3px_3px_rgba(0,0,0,0.18)]" aria-hidden>
          <path d="M0 0 L155 0 L82 54 Q77.5 58 73 54 Z" fill="color-mix(in srgb, var(--v-paper) 94%, #7a5a33)" />
          <path d="M0 0 L73 54 Q77.5 58 82 54 L155 0" fill="none" stroke="#000" strokeOpacity="0.12" strokeWidth="0.5" />
        </svg>
      </motion.div>
      <motion.div
        initial={false}
        animate={opening ? { scaleY: 1 } : { scaleY: 0 }}
        transition={{ delay: opening ? 0.66 : 0, duration: 0.42, ease: [0, 0.55, 0.45, 1] }}
        className="pointer-events-none absolute inset-x-0 bottom-full h-[58%] origin-bottom"
        style={{ zIndex: 1 }}
      >
        <svg viewBox="0 0 155 58" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
          <path d="M0 58 L155 58 L82 4 Q77.5 0 73 4 Z" fill="color-mix(in srgb, var(--v-paper) 78%, #6b4a2a)" />
          <path d="M0 58 L73 4 Q77.5 0 82 4 L155 58" fill="none" stroke="#000" strokeOpacity="0.15" strokeWidth="0.5" />
        </svg>
      </motion.div>

      {/* wax seal */}
      <button
        type="button"
        onClick={onOpen}
        disabled={opening}
        aria-label="Muhrni sindirib xatni ochish"
        className="group absolute left-1/2 top-[56%] aspect-square w-[clamp(64px,15%,92px)] -translate-x-1/2 -translate-y-1/2 cursor-pointer disabled:cursor-default"
        style={{ zIndex: 6 }}
      >
        {!cracked && (
          <span className="absolute inset-0 animate-[seal-pulse_2.4s_ease-in-out_infinite] rounded-full" />
        )}
        {cracked ? (
          SHARDS.map((poly, i) => (
            <div
              key={i}
              ref={(el) => {
                shardEls.current[i] = el;
              }}
              className="absolute inset-0"
              style={{ clipPath: `polygon(${poly})` }}
            >
              <WaxSeal mono={mono} />
            </div>
          ))
        ) : (
          <div className="absolute inset-0 transition-transform duration-300 group-hover:scale-[1.06]">
            <WaxSeal mono={mono} />
          </div>
        )}
      </button>
    </div>
  );
}

function WaxSeal({ mono }: { mono: string }) {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)]" aria-hidden>
      <defs>
        <radialGradient id="wax" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#d6333f" />
          <stop offset="0.55" stopColor="#9d1220" />
          <stop offset="1" stopColor="#5e0811" />
        </radialGradient>
      </defs>
      <path
        d="M50 3 C58 4 62 9 70 8 C78 9 80 17 87 21 C94 27 92 34 96 42 C99 50 94 56 96 64 C95 73 87 76 83 84 C77 92 69 90 61 95 C53 99 47 94 39 96 C30 96 26 89 18 85 C10 79 12 71 7 64 C2 56 6 49 4 41 C5 32 12 28 15 20 C21 12 29 13 36 8 C41 4 45 3 50 3 Z"
        fill="url(#wax)"
      />
      <circle cx="50" cy="50" r="31" fill="none" stroke="#5e0811" strokeWidth="2.5" opacity="0.7" />
      <circle cx="50" cy="50" r="31" fill="none" stroke="#f08a92" strokeWidth="1" opacity="0.35" transform="translate(-0.8 -0.8)" />
      <text
        x="50"
        y="60"
        textAnchor="middle"
        fontFamily="Cormorant Garamond, Georgia, serif"
        fontStyle="italic"
        fontSize="30"
        fill="#5e0811"
        opacity="0.85"
      >
        {mono}
      </text>
      <text
        x="49.2"
        y="59.2"
        textAnchor="middle"
        fontFamily="Cormorant Garamond, Georgia, serif"
        fontStyle="italic"
        fontSize="30"
        fill="#f6a0a8"
        opacity="0.35"
      >
        {mono}
      </text>
      <ellipse cx="36" cy="30" rx="12" ry="6" fill="#fff" opacity="0.18" transform="rotate(-30 36 30)" />
    </svg>
  );
}
