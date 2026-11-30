"use client";

import { motion, useScroll } from "framer-motion";
import { BookOpen, Music2, Pause, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ShareButton } from "@/components/ui/ShareButton";
import { useSoundEnabled } from "@/lib/experience";
import { play, sound } from "@/lib/sound";
import type { Vignette } from "@/lib/types";
import { cn } from "@/lib/utils";

export function VignetteBar({ v }: { v: Vignette }) {
  const [scrolled, setScrolled] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const soundOn = useSoundEnabled();
  const { scrollYProgress } = useScroll();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const toggleAudio = async () => {
    const el = audioRef.current;
    if (!el) return;
    try {
      if (el.paused) {
        el.volume = 0.6;
        await el.play();
        setPlaying(true);
      } else {
        el.pause();
        setPlaying(false);
      }
    } catch {
      setPlaying(false);
    }
  };

  const toggleSound = () => {
    sound.setEnabled(!soundOn);
    if (!soundOn) window.setTimeout(() => play("click", 0.6), 30);
  };

  const iconBtn =
    "grid size-9 place-items-center rounded-full border transition-colors hover:bg-[var(--v-accent)] hover:text-[var(--v-bg)]";

  return (
    <header
      className={cn("fixed inset-x-0 top-0 z-40 transition-all duration-500", scrolled ? "backdrop-blur-xl" : "bg-transparent")}
      style={
        scrolled
          ? {
              backgroundColor: "color-mix(in srgb, var(--v-bg) 82%, transparent)",
              borderBottom: "1px solid var(--v-line)",
            }
          : undefined
      }
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            aria-label="Vinetka bosh sahifasi"
            className="grid size-9 shrink-0 place-items-center rounded-full border text-[13px] transition-opacity hover:opacity-70"
            style={{ borderColor: "var(--v-line)", color: "var(--v-accent)" }}
          >
            <span className="font-serif">V</span>
          </Link>
          <span
            className={cn(
              "truncate font-serif text-[14px] tracking-wide transition-all duration-500",
              scrolled ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0",
            )}
            style={{ color: "var(--v-ink)" }}
          >
            {v.className} · {v.graduationYear}
          </span>
        </div>

        <div className="flex items-center gap-2" style={{ color: "var(--v-ink)" }}>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("vinetka:toc"))}
            aria-label="Mundarija"
            title="Mundarija"
            className={iconBtn}
            style={{ borderColor: "var(--v-line)" }}
          >
            <BookOpen className="size-4" />
          </button>
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundOn}
            aria-label={soundOn ? "Ovozni o‘chirish" : "Ovozni yoqish"}
            title={soundOn ? "Ovozni o‘chirish" : "Ovozni yoqish"}
            className={iconBtn}
            style={{ borderColor: "var(--v-line)" }}
          >
            {soundOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </button>
          {v.audioUrl && (
            <>
              <audio ref={audioRef} src={v.audioUrl} loop preload="none" />
              <button
                onClick={toggleAudio}
                aria-label={playing ? "Musiqani to‘xtatish" : "Musiqani yoqish"}
                className={iconBtn}
                style={{ borderColor: "var(--v-line)", color: "var(--v-accent)" }}
              >
                {playing ? <Pause className="size-3.5" /> : <Music2 className="size-3.5" />}
              </button>
            </>
          )}
          <ShareButton
            title={`${v.className} · ${v.graduationYear}`}
            text={v.motto}
            className="hidden px-3 py-2 sm:inline-flex"
            style={{ borderColor: "var(--v-line)", color: "var(--v-ink)" }}
            label="Ulashish"
          />
        </div>
      </div>

      <motion.span
        style={{ scaleX: scrollYProgress, backgroundColor: "var(--v-accent)" }}
        className="pointer-events-none absolute bottom-0 left-0 h-px w-full origin-left opacity-60"
      />
    </header>
  );
}
