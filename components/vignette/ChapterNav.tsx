"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { lockScroll, scrollToEl, unlockScroll } from "@/lib/experience";
import { play } from "@/lib/sound";

type Chapter = { id: string; name: string };

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV"];

/** Mundarija — a book-style table of contents and a chapter rail on desktop. */
export function ChapterNav() {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter]"));
    setChapters(els.map((el) => ({ id: el.id, name: el.dataset.chapter || el.id })));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const i = els.indexOf(e.target as HTMLElement);
            if (i >= 0) setActive(i);
          }
        });
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    const onToc = () => setOpen(true);
    window.addEventListener("vinetka:toc", onToc);
    return () => {
      io.disconnect();
      window.removeEventListener("vinetka:toc", onToc);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    lockScroll();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      unlockScroll();
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const go = (c: Chapter) => {
    play("page", 0.6);
    setOpen(false);
    window.setTimeout(() => scrollToEl(document.getElementById(c.id), c.id === "doska" ? 0 : -40), 60);
  };

  return (
    <>
      <nav
        aria-label="Boblar"
        className="fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end gap-2.5 lg:flex"
      >
        {chapters.map((c, i) => (
          <button
            key={c.id}
            type="button"
            onClick={() => go(c)}
            className="group relative flex h-3 items-center justify-end"
            aria-label={c.name}
            aria-current={i === active ? "true" : undefined}
          >
            <span
              className="pointer-events-none absolute right-6 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] opacity-0 shadow transition-opacity group-hover:opacity-100"
              style={{ background: "var(--v-surface)", color: "var(--v-ink)" }}
            >
              {c.name}
            </span>
            <span
              className="block h-[3px] rounded-full transition-all duration-500"
              style={{
                width: i === active ? 22 : 9,
                background: i === active ? "var(--v-accent)" : "var(--v-muted)",
                opacity: i === active ? 1 : 0.45,
              }}
            />
          </button>
        ))}
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[97] grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Mundarija"
            data-lenis-prevent
          >
            <motion.div
              initial={{ rotateY: -70, opacity: 0, x: -40 }}
              animate={{ rotateY: 0, opacity: 1, x: 0 }}
              exit={{ rotateY: 50, opacity: 0 }}
              transition={{ type: "spring", stiffness: 120, damping: 18 }}
              style={{ transformPerspective: 1400, transformOrigin: "0% 50%" }}
              onClick={(e) => e.stopPropagation()}
              className="letter-paper relative max-h-[86svh] w-full max-w-md overflow-y-auto px-7 py-9 shadow-2xl sm:px-10"
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Yopish"
                className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-[#2d241b] hover:bg-black/5"
              >
                <X className="size-4" />
              </button>
              <p className="text-center text-[11px] uppercase tracking-[0.3em] text-[#7a6a58]">Albom</p>
              <h2 className="mt-2 text-center font-serif text-4xl font-light text-[#2d241b]">Mundarija</h2>
              <ol className="mt-8 space-y-1">
                {chapters.map((c, i) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => go(c)}
                      className="group flex w-full items-baseline gap-3 rounded px-2 py-2 text-left transition-colors hover:bg-black/[0.04]"
                    >
                      <span className="w-8 shrink-0 font-serif text-sm italic text-[#7a6a58]">{ROMAN[i] ?? i + 1}.</span>
                      <span
                        className="font-serif text-xl text-[#2d241b] group-hover:italic"
                        style={i === active ? { color: "var(--v-accent-deep)" } : undefined}
                      >
                        {c.name}
                      </span>
                      <span className="mx-1 mb-1 flex-1 border-b border-dotted border-[#2d241b]/30" />
                      <span className="font-serif text-sm tabular-nums text-[#7a6a58]">{String(i + 1).padStart(2, "0")}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
