"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type Lenis from "lenis";
import { sound } from "./sound";

/* ------------------------------------------------------------------ */
/* shared experience state (bell gate, smooth scroll)                  */
/* ------------------------------------------------------------------ */

type State = {
  /** the opening bell overlay has finished (or was skipped) */
  gateOpen: boolean;
};

let state: State = { gateOpen: false };
const listeners = new Set<() => void>();

export const experience = {
  get: () => state,
  set(patch: Partial<State>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useGateOpen() {
  return useSyncExternalStore(
    experience.subscribe,
    () => state.gateOpen,
    () => false,
  );
}

export function useSoundEnabled() {
  return useSyncExternalStore(
    sound.subscribe,
    () => sound.isEnabled(),
    () => false,
  );
}

/* ------------------------------------------------------------------ */
/* smooth scroll + scroll locking                                      */
/* ------------------------------------------------------------------ */

let lenis: Lenis | null = null;
let locks = 0;

export function registerLenis(l: Lenis | null) {
  lenis = l;
  if (l && locks > 0) l.stop();
}

export function getLenis() {
  return lenis;
}

/** Freeze page scrolling (modals, the bell gate). Calls are reference-counted. */
export function lockScroll() {
  locks += 1;
  if (locks === 1) {
    document.documentElement.classList.add("no-scroll");
    document.body.classList.add("no-scroll");
    lenis?.stop();
  }
}

export function unlockScroll() {
  locks = Math.max(0, locks - 1);
  if (locks === 0) {
    document.documentElement.classList.remove("no-scroll");
    document.body.classList.remove("no-scroll");
    lenis?.start();
  }
}

export function scrollToEl(el: Element | null, offset = 0) {
  if (!el) return;
  if (lenis) {
    lenis.scrollTo(el as HTMLElement, { offset, duration: 1.6 });
  } else {
    const y = el.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top: y, behavior: "smooth" });
  }
}

/* ------------------------------------------------------------------ */
/* small hooks                                                         */
/* ------------------------------------------------------------------ */

/** true on devices with a mouse/trackpad (hover + fine pointer) */
export function useFinePointer() {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setFine(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return fine;
}

/** element visibility, for pausing animation loops when off-screen */
export function useInViewport<T extends Element>(
  ref: React.RefObject<T | null>,
  rootMargin = "200px",
) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // the last entry is the freshest when several changes are batched together
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        setInView(e.isIntersecting);
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return inView;
}

/** deterministic 0..1 random from a string seed + salt (same on server and client) */
export function seeded(seed: string, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return ((h >>> 0) % 100000) / 100000;
}
