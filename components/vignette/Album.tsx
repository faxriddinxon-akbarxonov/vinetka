"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Hand } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { personImage } from "@/lib/avatar";
import { useInViewport } from "@/lib/experience";
import { play } from "@/lib/sound";
import type { Vignette } from "@/lib/types";
import type { BookEngine, BookState } from "./book/BookEngine";
import type { BookTheme, PageSpec } from "./book/pageArt";
import { SectionLabel } from "./shared";

function buildPages(v: Vignette): PageSpec[] {
  const pages: PageSpec[] = [
    { kind: "cover", overline: v.overline || v.school, className: v.className, year: String(v.graduationYear) },
    { kind: "dedication", className: v.className, motto: v.motto },
  ];
  const middle: PageSpec[] = [
    {
      kind: "title",
      overline: v.overline || v.school,
      className: v.className,
      year: String(v.graduationYear),
      photo: v.coverImage,
      position: v.coverPosition,
      date: `${v.lastBellDate || "25-may"}, ${v.graduationYear}`,
    },
  ];
  if (v.letter?.text) {
    const name = v.letter.signature || v.teachers[0]?.name || "Sinf rahbari";
    const t = v.teachers.find((p) => p.name === name);
    middle.push({
      kind: "teacher",
      name,
      role: v.letter.role || t?.role,
      text: v.letter.text.replace(/\n+/g, " "),
      image: v.letter.photo || personImage(t ?? { id: name, name }),
    });
  }
  v.graduates.forEach((g, i) =>
    middle.push({
      kind: "student",
      index: i + 1,
      total: v.graduates.length,
      name: g.name,
      role: g.role,
      quote: g.quote,
      image: personImage(g),
    }),
  );
  const photos = v.memories.filter((m) => m.type === "photo");
  for (let i = 0; i < Math.min(6, photos.length); i += 3) {
    middle.push({ kind: "memories", items: photos.slice(i, i + 3).map((m) => ({ src: m.src, title: m.title })) });
  }
  if (v.graduates.length) middle.push({ kind: "signatures", names: v.graduates.map((g) => g.name) });
  if (middle.length % 2) middle.push({ kind: "notes" });
  pages.push(...middle, { kind: "endpaper" }, { kind: "back", className: v.className, year: String(v.graduationYear) });
  return pages;
}

function readTheme(el: HTMLElement): BookTheme {
  const css = getComputedStyle(el);
  const get = (k: string, f: string) => css.getPropertyValue(k).trim() || f;
  return {
    paper: get("--v-paper", "#f4ecdd"),
    ink: get("--v-ink", "#222"),
    accent: get("--v-accent", "#d9b97b"),
    accentDeep: get("--v-accent-deep", "#8a5a2a"),
    photoFilter: get("--v-photo", "none"),
  };
}

/** Albom — the 3D yearbook you flip with your hands. */
export function Album({ v }: { v: Vignette }) {
  const reduce = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const engine = useRef<BookEngine | null>(null);
  const opened = useRef(false);
  const [state, setState] = useState<BookState | null>(null);
  const [flat, setFlat] = useState(false);
  const [touched, setTouched] = useState(false);
  const pages = useMemo(() => buildPages(v), [v]);
  const near = useInViewport(section, "400px");
  const visible = useInViewport(stage, "0px");

  // create the WebGL book the first time it comes near the viewport
  useEffect(() => {
    if (!near || engine.current || flat) return;
    if (reduce) {
      setFlat(true);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [{ BookEngine }, { renderPage }] = await Promise.all([
          import("./book/BookEngine"),
          import("./book/pageArt"),
        ]);
        if (cancelled || !stage.current || !section.current) return;
        const theme = readTheme(section.current);
        const W = window.innerWidth < 700 ? 660 : 860;
        const H = Math.round((W * 4) / 3);
        engine.current = new BookEngine(stage.current, {
          leaves: pages.length / 2,
          ratio: 4 / 3,
          paper: theme.paper,
          renderFace: (i, face) => renderPage(pages[i * 2 + (face === "front" ? 0 : 1)], theme, W, H),
          onState: setState,
          onTurn: (_i, cover) => {
            setTouched(true);
            play(cover ? "whoosh" : "page", cover ? 0.5 : 0.9);
          },
          onLand: (cover) => play("thud", cover ? 0.8 : 0.25),
        });
        engine.current.setActive(true);
        if (process.env.NODE_ENV !== "production") {
          (window as unknown as { __book?: BookEngine }).__book = engine.current;
        }
      } catch {
        setFlat(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [near, flat, reduce, pages]);

  useEffect(() => {
    engine.current?.setActive(visible || near);
  }, [visible, near]);

  useEffect(
    () => () => {
      engine.current?.dispose();
      engine.current = null;
    },
    [],
  );

  // open the cover by itself the first time the book is well in view
  useEffect(() => {
    if (!state || opened.current || !stage.current) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRatio > 0.55 && !opened.current) {
          opened.current = true;
          window.setTimeout(() => {
            if (engine.current && engine.current.turned === 0) engine.current.next();
          }, 450);
        }
      },
      { threshold: [0.55] },
    );
    io.observe(stage.current);
    return () => io.disconnect();
  }, [state]);

  const next = useCallback(() => {
    setTouched(true);
    engine.current?.next();
  }, []);
  const prev = useCallback(() => {
    setTouched(true);
    engine.current?.prev();
  }, []);

  const label = (() => {
    if (!state) return "Albom yuklanmoqda…";
    const { turned, total } = state;
    if (turned === 0) return "Muqova";
    if (turned === total) return "Orqa muqova";
    const left = turned * 2;
    const right = turned * 2 + 1;
    const pagesTotal = total * 2;
    if (state.single) return `${state.focus === "left" ? left : right}-sahifa / ${pagesTotal}`;
    return `${left}–${right} / ${pagesTotal}`;
  })();

  return (
    <section
      ref={section}
      id="albom"
      data-chapter="Albom"
      className="relative overflow-hidden py-20 sm:py-28"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[55%] h-[70%] w-[120%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] opacity-[0.16] blur-[80px]"
        style={{ background: "var(--v-accent)" }}
      />
      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <SectionLabel count={`${pages.length} sahifa`}>Albom</SectionLabel>
          <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <h2 className="max-w-xl font-serif text-[clamp(2rem,4.4vw,3.2rem)] font-light leading-[1.04]">
              Varaqlang —
              <span className="italic" style={{ color: "var(--v-accent)" }}>
                {" "}
                har bir yuz bir sahifa.
              </span>
            </h2>
            <p className="max-w-xs text-[13px] leading-relaxed" style={{ color: "var(--v-muted)" }}>
              Sahifani burchagidan ushlab torting, bosing yoki ← → tugmalaridan foydalaning.
            </p>
          </div>
        </Reveal>
      </div>

      <div className="relative mx-auto mt-6 max-w-7xl px-2 sm:px-6">
        {flat ? (
          <FlatAlbum pages={pages} sectionRef={section} />
        ) : (
          <div
            ref={stage}
            tabIndex={0}
            role="region"
            aria-roledescription="varaqlanadigan albom"
            aria-label={`${v.className} albomi — ${label}`}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") {
                e.preventDefault();
                next();
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                prev();
              }
            }}
            className="relative h-[min(74svh,760px)] w-full outline-none max-sm:h-[68svh]"
          >
            <AnimatePresence>
              {state && !touched && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: 2.2 }}
                  className="pointer-events-none absolute bottom-[12%] right-[10%] z-10 flex items-center gap-2 rounded-full bg-black/55 px-4 py-2 text-[12px] text-white backdrop-blur"
                >
                  <motion.span
                    animate={{ x: [0, -26, 0], rotate: [0, -12, 0] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                  >
                    <Hand className="size-4" />
                  </motion.span>
                  burchagidan torting
                </motion.div>
              )}
            </AnimatePresence>
            {!state && (
              <div className="absolute inset-0 grid place-items-center">
                <span className="text-[11px] uppercase tracking-[0.3em]" style={{ color: "var(--v-muted)" }}>
                  albom ochilmoqda…
                </span>
              </div>
            )}
          </div>
        )}

        {!flat && (
          <div className="mt-4 flex items-center justify-center gap-2 sm:gap-3">
            <CtrlBtn label="Boshiga" onClick={() => engine.current?.goTo(0)}>
              <ChevronsLeft className="size-4" />
            </CtrlBtn>
            <CtrlBtn label="Oldingi sahifa" onClick={prev}>
              <ChevronLeft className="size-5" />
            </CtrlBtn>
            <span
              className="min-w-[9.5rem] text-center font-serif text-lg tabular-nums"
              style={{ color: "var(--v-ink)" }}
              aria-live="polite"
            >
              {label}
            </span>
            <CtrlBtn label="Keyingi sahifa" onClick={next}>
              <ChevronRight className="size-5" />
            </CtrlBtn>
            <CtrlBtn label="Oxiriga" onClick={() => engine.current?.goTo(state?.total ?? 0)}>
              <ChevronsRight className="size-4" />
            </CtrlBtn>
          </div>
        )}
      </div>
    </section>
  );
}

function CtrlBtn({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid size-10 place-items-center rounded-full border transition-colors hover:bg-[var(--v-accent)] hover:text-[var(--v-bg)] sm:size-11"
      style={{ borderColor: "var(--v-line)", color: "var(--v-ink)" }}
    >
      {children}
    </button>
  );
}

/** Reduced-motion / no-WebGL album: the same pages, shown as a simple spread. */
function FlatAlbum({ pages, sectionRef }: { pages: PageSpec[]; sectionRef: React.RefObject<HTMLElement | null> }) {
  const [spread, setSpread] = useState(0);
  const [urls, setUrls] = useState<Record<number, string>>({});
  const total = Math.ceil(pages.length / 2) + 1;
  const idx = [spread * 2 - 1, spread * 2].filter((i) => i >= 0 && i < pages.length);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { renderPage } = await import("./book/pageArt");
      if (!sectionRef.current) return;
      const theme = readTheme(sectionRef.current);
      for (const i of idx) {
        if (urls[i]) continue;
        const c = await renderPage(pages[i], theme, 600, 800);
        if (cancelled) return;
        const url = c.toDataURL("image/jpeg", 0.86);
        setUrls((u) => ({ ...u, [i]: url }));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spread]);

  return (
    <div>
      <div className="mx-auto flex max-w-4xl justify-center gap-1 shadow-2xl">
        {idx.map((i) => (
          <div key={i} className="aspect-[3/4] w-1/2 max-w-[420px] bg-[var(--v-paper)]">
            {urls[i] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={urls[i]} alt={`${i + 1}-sahifa`} className="size-full object-cover" />
            )}
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-center gap-3">
        <CtrlBtn label="Oldingi" onClick={() => setSpread((s) => Math.max(0, s - 1))}>
          <ChevronLeft className="size-5" />
        </CtrlBtn>
        <span className="font-serif text-lg" style={{ color: "var(--v-ink)" }}>
          {spread + 1} / {total}
        </span>
        <CtrlBtn label="Keyingi" onClick={() => setSpread((s) => Math.min(total - 1, s + 1))}>
          <ChevronRight className="size-5" />
        </CtrlBtn>
      </div>
    </div>
  );
}
