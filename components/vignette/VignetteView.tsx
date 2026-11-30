"use client";

import { useEffect } from "react";
import { scrollToEl, useGateOpen } from "@/lib/experience";
import { THEMES, themeStyle } from "@/lib/themes";
import type { Vignette } from "@/lib/types";
import { Album } from "./Album";
import { Atmosphere } from "./Atmosphere";
import { BellGate } from "./BellGate";
import { ChapterNav } from "./ChapterNav";
import { Chalkboard } from "./Chalkboard";
import { ClassDesk } from "./ClassDesk";
import { Darkroom } from "./Darkroom";
import { Finale } from "./Finale";
import { Guestbook } from "./Guestbook";
import { Reunion } from "./Reunion";
import { SealedLetter } from "./SealedLetter";
import { SmoothScroll } from "./SmoothScroll";
import { Teachers } from "./Teachers";
import { Timeline } from "./Timeline";
import { VignetteBar } from "./VignetteBar";
import { VinetkaSheet } from "./VinetkaSheet";

/**
 * The vignette is told in chapters, like the album it imitates:
 *  Qo‘ng‘iroq → Doska → Albom → Xat → Sinf stoli → Ustozlar →
 *  Qorong‘i xona → Yillar → Vinetka → Tilaklar → Uchrashuv → Final
 */
export function VignetteView({ v }: { v: Vignette }) {
  const style = themeStyle(v.theme);
  const theme = THEMES[v.theme] ?? THEMES.oltin;
  const gateOpen = useGateOpen();

  // /v/slug#stol → jump to that chapter once the bell gate has opened
  useEffect(() => {
    if (!gateOpen) return;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const t = window.setTimeout(() => scrollToEl(document.getElementById(id), -30), 450);
    return () => window.clearTimeout(t);
  }, [gateOpen]);

  useEffect(() => {
    const bg = (style as Record<string, string>)["--v-bg"];
    const prev = document.body.style.backgroundColor;
    if (bg) document.body.style.backgroundColor = bg;
    return () => {
      document.body.style.backgroundColor = prev;
    };
  }, [style]);

  return (
    <div className="vignette min-h-screen overflow-x-clip" style={style}>
      <SmoothScroll />
      <BellGate v={v} />
      <Atmosphere kind={theme.atmosphere} />
      <VignetteBar v={v} />
      <ChapterNav />
      <div aria-hidden className="film-grain" />
      <main className="relative z-10">
        <Chalkboard v={v} />
        <Album v={v} />
        <SealedLetter v={v} />
        <ClassDesk v={v} />
        <Teachers v={v} />
        <Darkroom v={v} />
        <Timeline v={v} />
        <VinetkaSheet v={v} />
        <Guestbook v={v} />
        <Reunion v={v} />
        <Finale v={v} />
      </main>
    </div>
  );
}
