"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Download, Loader2, Maximize2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { personImage } from "@/lib/avatar";
import { lockScroll, unlockScroll } from "@/lib/experience";
import { play } from "@/lib/sound";
import { THEMES } from "@/lib/themes";
import type { Vignette } from "@/lib/types";
import type { SheetAssets, SheetCache, SheetData, SheetTheme } from "./sheet/drawSheet";
import { SectionLabel } from "./shared";

const RATIO = 297 / 210; // A4 landscape

/** Vinetka — the traditional printed class sheet, assembled live and printable. */
export function VinetkaSheet({ v }: { v: Vignette }) {
  const reduce = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const assets = useRef<SheetAssets | null>(null);
  const cache = useRef<SheetCache | null>(null);
  const progress = useRef(0);
  const started = useRef(false);
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState<string | null>(null);

  const data: SheetData = useMemo(
    () => ({
      overline: v.overline || v.school,
      className: v.className,
      year: String(v.graduationYear),
      motto: v.motto,
      date: `${v.lastBellDate || "25-may"} ${v.graduationYear}`,
      teachers: v.teachers.map((t) => ({ name: t.name, image: personImage(t) })),
      graduates: v.graduates.map((g) => ({ name: g.name, image: personImage(g) })),
    }),
    [v],
  );

  const theme = useCallback((): SheetTheme => {
    const css = getComputedStyle(section.current ?? document.body);
    const get = (k: string, f: string) => css.getPropertyValue(k).trim() || f;
    return {
      dark: !(THEMES[v.theme]?.light ?? false),
      bg: get("--v-bg", "#0b0b0d"),
      paper: get("--v-paper", "#f4ecdd"),
      accent: get("--v-accent", "#d9b97b"),
      accentDeep: get("--v-accent-deep", "#8a5a2a"),
      ink: get("--v-ink", "#222"),
      photoFilter: get("--v-photo", "none"),
    };
  }, [v.theme]);

  const draw = useCallback(async () => {
    const c = canvas.current;
    const h = holder.current;
    if (!c || !h || !assets.current) return;
    const { drawSheet, createSheetCache } = await import("./sheet/drawSheet");
    cache.current ??= createSheetCache();
    const w = h.clientWidth;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(w * dpr);
    const H = Math.round((w / RATIO) * dpr);
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    const ctx = c.getContext("2d");
    if (!ctx) return;
    drawSheet(ctx, W, H, data, theme(), assets.current, progress.current, cache.current);
  }, [data, theme]);

  // load portraits, then assemble the sheet when it scrolls into view
  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    let cancelled = false;
    const io = new IntersectionObserver(
      async ([e]) => {
        if (!e.isIntersecting || started.current) return;
        started.current = true;
        const { loadSheetAssets } = await import("./sheet/drawSheet");
        assets.current = await loadSheetAssets(data);
        if (cancelled) return;
        if (reduce) {
          progress.current = 1;
          void draw();
          return;
        }
        const t0 = performance.now();
        const dur = 3600;
        let lastSound = 0;
        const tick = (now: number) => {
          if (cancelled) return;
          progress.current = Math.min(1, (now - t0) / dur);
          void draw();
          if (now - lastSound > 230 && progress.current > 0.15 && progress.current < 0.85) {
            play("thud", 0.15);
            lastSound = now;
          }
          if (progress.current < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { rootMargin: "0px 0px -20% 0px" },
    );
    io.observe(el);
    const ro = new ResizeObserver(() => {
      if (progress.current >= 1) void draw();
    });
    ro.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      ro.disconnect();
    };
  }, [data, draw, reduce]);

  const renderHiRes = async (width: number) => {
    const mod = await import("./sheet/drawSheet");
    const a = assets.current ?? (await mod.loadSheetAssets(data));
    const W = width;
    const H = Math.round(width / RATIO);
    const off = document.createElement("canvas");
    off.width = W;
    off.height = H;
    const ctx = off.getContext("2d")!;
    mod.drawSheet(ctx, W, H, data, theme(), a, 1);
    return off;
  };

  const download = async () => {
    if (busy) return;
    setBusy(true);
    play("click", 0.6);
    try {
      const off = await renderHiRes(3508);
      const blob: Blob | null = await new Promise((r) => off.toBlob(r, "image/jpeg", 0.93));
      if (!blob) throw new Error("no blob");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${v.slug}-vinetka-A4.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch {
      /* e.g. a cross-origin photo blocked export */
      alert("Rasmni tayyorlab bo‘lmadi: ba’zi suratlar boshqa saytdan yuklangan. Ularni loyihaga yuklab qo‘ying.");
    } finally {
      setBusy(false);
    }
  };

  const openFull = async () => {
    try {
      const off = await renderHiRes(2400);
      setFull(off.toDataURL("image/jpeg", 0.9));
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (!full) return;
    lockScroll();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(null);
    document.addEventListener("keydown", onKey);
    return () => {
      unlockScroll();
      document.removeEventListener("keydown", onKey);
    };
  }, [full]);

  if (!v.graduates.length) return null;

  return (
    <section ref={section} id="vinetka" data-chapter="Vinetka" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <SectionLabel count="chop etish uchun">Vinetka</SectionLabel>
          <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <h2 className="max-w-xl font-serif text-[clamp(2rem,4.4vw,3.2rem)] font-light leading-[1.04]">
              Klassik vinetka —
              <span className="italic" style={{ color: "var(--v-accent)" }}>
                {" "}
                devorga osish uchun.
              </span>
            </h2>
            <p className="max-w-xs text-[13px] leading-relaxed" style={{ color: "var(--v-muted)" }}>
              Hamma bir varaqda, oltin ramkalarda. A4 formatda, 300 dpi sifatda yuklab oling va chop eting.
            </p>
          </div>
        </Reveal>

        <div
          ref={holder}
          className="relative mt-10 w-full overflow-hidden rounded-[4px] shadow-[0_40px_80px_-35px_rgba(0,0,0,0.7)]"
          style={{ aspectRatio: `${RATIO}` }}
        >
          <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-label={`${v.className} vinetkasi`} role="img" />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={download}
            disabled={busy}
            className="v-btn inline-flex items-center gap-2.5 rounded-full px-6 py-3 text-[13px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            {busy ? "Tayyorlanmoqda…" : "Yuklab olish (A4, 300 dpi)"}
          </button>
          <button
            type="button"
            onClick={openFull}
            className="inline-flex items-center gap-2 rounded-full border px-5 py-3 text-[13px] transition-colors hover:bg-[var(--v-accent)] hover:text-[var(--v-bg)]"
            style={{ borderColor: "var(--v-line)", color: "var(--v-ink)" }}
          >
            <Maximize2 className="size-4" /> To‘liq ko‘rish
          </button>
        </div>
      </div>

      <AnimatePresence>
        {full && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            data-lenis-prevent
            className="fixed inset-0 z-[96] overflow-auto bg-black/90"
            onClick={() => setFull(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Vinetka to‘liq ko‘rinishda"
          >
            <button
              onClick={() => setFull(null)}
              aria-label="Yopish"
              className="fixed right-4 top-4 z-10 grid size-10 place-items-center rounded-full bg-white/10 text-white backdrop-blur"
            >
              <X className="size-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={full}
              alt={`${v.className} vinetkasi`}
              onClick={(e) => e.stopPropagation()}
              className="mx-auto my-8 w-[min(2400px,max(100%,1400px))] max-w-none touch-pinch-zoom"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
