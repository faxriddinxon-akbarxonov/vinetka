"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { seeded } from "@/lib/experience";
import { play } from "@/lib/sound";
import type { Vignette, Wish } from "@/lib/types";
import { uid } from "@/lib/utils";
import { SectionLabel } from "./shared";

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

/** Deterministic date (no locale/ICU differences between server and browser). */
function formatDate(iso?: string) {
  if (!iso) return "";
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${Number(m[3])} ${month}, ${m[1]}` : "";
}

const NOTE_COLORS = ["#fde68a", "#fbcfe8", "#bfdbfe", "#fbfaf4", "#bbf7d0", "#fed7aa"];
const PIN_COLORS = ["#d62839", "#1f6feb", "#2da44e", "#e3b341", "#8250df"];

type Plane = { id: string; x: number; y: number; dx: number; dy: number };

/** Tilaklar — wishes pinned to a corkboard; sending one folds it into a paper plane. */
export function Guestbook({ v }: { v: Vignette }) {
  const reduce = useReducedMotion();
  const [wishes, setWishes] = useState<Wish[]>(v.wishes);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [plane, setPlane] = useState<Plane | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const sendBtn = useRef<HTMLButtonElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const key = `vinetka:wishes:${v.slug}`;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const stored = JSON.parse(raw) as Wish[];
        if (Array.isArray(stored)) setWishes([...stored, ...v.wishes]);
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Ismingizni yozing.");
      return;
    }
    if (text.trim().length < 4) {
      setError("Tilagingizni bir oz uzunroq yozing.");
      return;
    }
    const wish: Wish = { id: uid("w"), name: name.trim(), text: text.trim(), createdAt: new Date().toISOString() };
    setError("");
    setName("");
    setText("");

    const add = () => {
      setWishes((prev) => {
        const next = [wish, ...prev];
        try {
          window.localStorage.setItem(key, JSON.stringify(next.filter((w) => w.id.startsWith("w-"))));
        } catch {
          /* storage may be full — still visible on this visit */
        }
        return next;
      });
      setFresh(wish.id);
      play("thud", 0.5);
    };

    const b = sendBtn.current?.getBoundingClientRect();
    const t = board.current?.getBoundingClientRect();
    if (reduce || !b || !t) {
      add();
      return;
    }
    play("whoosh", 0.8, 1.1);
    setPlane({
      id: wish.id,
      x: b.left + b.width / 2,
      y: b.top + b.height / 2,
      dx: t.left + Math.min(t.width * 0.3, 180) - (b.left + b.width / 2),
      dy: t.top + 60 - (b.top + b.height / 2),
    });
    window.setTimeout(() => {
      setPlane(null);
      add();
    }, 1250);
  };

  return (
    <section id="tilaklar" data-chapter="Tilaklar" className="relative py-20 sm:py-28">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        <Reveal>
          <div className="lg:sticky lg:top-28">
            <SectionLabel count={`${wishes.length} tilak`}>Tilaklar devori</SectionLabel>
            <h2 className="mt-6 max-w-sm font-serif text-[clamp(2rem,4.2vw,3rem)] font-light leading-[1.05]">
              Bir og‘iz so‘z
              <span className="italic" style={{ color: "var(--v-accent)" }}>
                {" "}
                qoldiring.
              </span>
            </h2>

            <form onSubmit={submit} className="letter-paper relative mt-8 rotate-[-1deg] p-6 shadow-[0_20px_40px_-20px_rgba(0,0,0,0.6)] sm:p-7">
              <span aria-hidden className="absolute -top-3 left-1/2 size-5 -translate-x-1/2 rounded-full bg-[#d62839] shadow-[0_3px_4px_rgba(0,0,0,0.4)]" />
              <label htmlFor="wish-name" className="text-[10px] uppercase tracking-[0.22em] text-[#7a6a58]">
                Ismingiz
              </label>
              <input
                id="wish-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Masalan: Dilnoza"
                maxLength={40}
                className="mt-1 w-full border-b border-[#2d241b]/25 bg-transparent pb-1.5 font-hand text-2xl text-[#2d241b] outline-none placeholder:text-[#2d241b]/30"
              />
              <label htmlFor="wish-text" className="mt-5 block text-[10px] uppercase tracking-[0.22em] text-[#7a6a58]">
                Tilagingiz
              </label>
              <textarea
                id="wish-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
                maxLength={280}
                placeholder="Sinfdoshlaringizga, ustozlarga…"
                className="wish-lines mt-1 w-full resize-none bg-transparent font-hand text-2xl leading-[1.6] text-[#1f3f8f] outline-none placeholder:text-[#2d241b]/30"
              />
              {error && <p className="mt-2 font-hand text-xl text-[#b3261e]">{error}</p>}
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-[10px] leading-snug text-[#7a6a58]">
                  Namuna rejimi: tilaklar shu brauzerda saqlanadi.
                </span>
                <button
                  ref={sendBtn}
                  type="submit"
                  className="group inline-flex shrink-0 items-center gap-2 rounded-full bg-[#2d241b] px-5 py-2.5 text-[12px] font-semibold text-[#fbf6ea] transition-transform hover:-translate-y-0.5"
                >
                  Uchirish
                  <Send className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </button>
              </div>
            </form>
          </div>
        </Reveal>

        <div ref={board} className="cork relative min-h-[340px] rounded-[8px] p-4 sm:p-6">
          <div className="columns-1 gap-4 sm:columns-2 xl:columns-3">
            <AnimatePresence initial={false}>
              {wishes.map((w) => {
                const rot = (seeded(w.id, 1) - 0.5) * 7;
                const color = NOTE_COLORS[Math.floor(seeded(w.id, 2) * NOTE_COLORS.length)];
                const pin = PIN_COLORS[Math.floor(seeded(w.id, 3) * PIN_COLORS.length)];
                const isFresh = fresh === w.id;
                return (
                  <motion.article
                    key={w.id}
                    layout
                    initial={isFresh ? { opacity: 0, scale: 1.4, rotate: rot - 18, y: -40 } : { opacity: 0, y: 20 }}
                    animate={{ opacity: 1, scale: 1, rotate: rot, y: 0 }}
                    transition={isFresh ? { type: "spring", stiffness: 220, damping: 16 } : { duration: 0.5 }}
                    whileHover={reduce ? undefined : { rotate: 0, scale: 1.04, zIndex: 5 }}
                    className="note relative mb-5 inline-block w-full break-inside-avoid p-4 pt-5 align-top"
                    style={{ backgroundColor: color }}
                  >
                    <span
                      aria-hidden
                      className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rounded-full shadow-[0_3px_3px_rgba(0,0,0,0.45)]"
                      style={{ background: `radial-gradient(circle at 35% 30%, #fff8, ${pin} 55%)` }}
                    />
                    <p className="font-hand text-[1.45rem] leading-[1.25] text-[#2b2520]">{w.text}</p>
                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <span className="font-hand text-xl text-[#1f3f8f]">— {w.name}</span>
                      <span className="text-[9px] uppercase tracking-[0.14em] text-[#2b2520]/50">{formatDate(w.createdAt)}</span>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
          {!wishes.length && (
            <p className="py-16 text-center font-hand text-2xl text-[#2b2520]/70">Hali tilak yo‘q. Birinchi bo‘ling!</p>
          )}
        </div>
      </div>

      <AnimatePresence>
        {plane && (
          <motion.svg
            key={plane.id}
            viewBox="0 0 48 32"
            className="pointer-events-none fixed z-[80] h-10 w-14 drop-shadow-[0_8px_8px_rgba(0,0,0,0.35)]"
            style={{ left: plane.x - 28, top: plane.y - 20 }}
            initial={{ x: 0, y: 0, rotate: -20, scale: 0.4, opacity: 0 }}
            animate={{
              x: [0, plane.dx * 0.25, plane.dx * 0.7, plane.dx],
              y: [0, -160, plane.dy - 120, plane.dy],
              rotate: [-20, -35, 15, 30],
              scale: [0.4, 1.3, 1.1, 0.5],
              opacity: [0, 1, 1, 0],
            }}
            transition={{ duration: 1.2, ease: "easeInOut", times: [0, 0.3, 0.75, 1] }}
            aria-hidden
          >
            <path d="M2 16 L46 2 L20 20 Z" fill="#fbfaf4" stroke="#b9b2a3" strokeWidth="0.8" />
            <path d="M20 20 L46 2 L28 30 Z" fill="#e9e4d8" stroke="#b9b2a3" strokeWidth="0.8" />
            <path d="M20 20 L24 26 L28 30" fill="none" stroke="#b9b2a3" strokeWidth="0.8" />
          </motion.svg>
        )}
      </AnimatePresence>
    </section>
  );
}
