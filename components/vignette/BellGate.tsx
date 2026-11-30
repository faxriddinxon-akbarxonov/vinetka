"use client";

import { Hand, Volume2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { experience, lockScroll, unlockScroll } from "@/lib/experience";
import { buzz, play, sound } from "@/lib/sound";
import type { Vignette } from "@/lib/types";

/**
 * "So‘nggi qo‘ng‘iroq" — the vignette opens with the last school bell.
 *
 * Physics: the bell is held by an (invisible) hand and follows the visitor's
 * drag through a damped spring. Inside hangs the clapper — a real pendulum
 * driven by the acceleration of its hinge. When it hits the bell wall the
 * impact speed decides how loud the synthesized bell rings.
 */

const PIVOT = { x: 120, y: 44 };
const HINGE = 95; // pivot → clapper hinge
const ROD = 127; // clapper length
const LIMIT = 0.36; // rad, clapper ↔ wall
const G = 2600;

type Phase = "shown" | "opening" | "done";

export function BellGate({ v }: { v: Vignette }) {
  const [phase, setPhase] = useState<Phase>("shown");
  const [rung, setRung] = useState(0);
  const [touched, setTouched] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<SVGGElement>(null);
  const clapperRef = useRef<SVGGElement>(null);
  const glowRef = useRef<SVGCircleElement>(null);
  const wavesRef = useRef<(SVGCircleElement | null)[]>([]);
  const svgRef = useRef<SVGSVGElement>(null);
  const holdsLock = useRef(false);
  const key = `vinetka:gate:${v.slug}`;

  const release = useCallback(() => {
    if (holdsLock.current) {
      holdsLock.current = false;
      unlockScroll();
    }
  }, []);

  const sim = useRef({
    phi: 0,
    phiV: 0,
    target: 0,
    psi: 0,
    psiV: 0,
    dragging: false,
    startX: 0,
    startT: 0,
    moved: 0,
    tapDir: 1,
    impacts: 0,
    firstImpact: 0,
    glow: 0,
    waves: [] as { r: number; a: number }[],
  });

  const finish = useCallback(() => {
    setPhase("done");
    experience.set({ gateOpen: true });
    try {
      window.sessionStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
  }, [key]);

  const open = useCallback(() => {
    setPhase((p) => (p === "shown" ? "opening" : p));
  }, []);

  // decide whether the gate is needed at all
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(key) === "1";
    } catch {
      /* ignore */
    }
    if (reduce || seen) {
      setPhase("done");
      experience.set({ gateOpen: true });
      return;
    }
    lockScroll();
    holdsLock.current = true;
    return release;
  }, [key, release]);

  // physics loop
  useEffect(() => {
    if (phase === "done") return;
    const s = sim.current;
    let raf = 0;
    let last = performance.now();
    const idleStart = last;

    const strike = (speed: number) => {
      s.impacts += 1;
      if (!s.firstImpact) s.firstImpact = performance.now();
      const intensity = Math.min(1.25, Math.max(0.18, speed / 7));
      play("bell", intensity, 0.99 + Math.random() * 0.02, Math.sin(s.phi) * 0.6);
      buzz(intensity > 0.6 ? 25 : 12);
      s.glow = Math.min(1, s.glow + intensity * 0.9);
      s.waves.push({ r: 70, a: Math.min(0.85, 0.3 + intensity * 0.5) });
      if (s.waves.length > 5) s.waves.shift();
      setRung(s.impacts);
    };

    const step = (dt: number, now: number) => {
      // idle "breathing" before the first touch
      if (!s.dragging && !s.impacts && s.moved === 0) {
        s.target = Math.sin((now - idleStart) / 650) * 0.06;
      } else if (!s.dragging) {
        s.target = 0;
      }
      const k = s.dragging ? 140 : 95;
      const c = s.dragging ? 11 : 3.2;
      const phiA = k * (s.target - s.phi) - c * s.phiV;
      s.phiV += phiA * dt;
      s.phi += s.phiV * dt;

      // hinge acceleration (analytic, from the bell's rotation)
      const sp = Math.sin(s.phi);
      const cp = Math.cos(s.phi);
      const hax = HINGE * (phiA * -cp + s.phiV * s.phiV * sp);
      const hay = HINGE * (phiA * -sp - s.phiV * s.phiV * cp);

      const spsi = Math.sin(s.psi);
      const cpsi = Math.cos(s.psi);
      const psiA = (-G * spsi + hax * cpsi + hay * spsi) / ROD - 0.7 * s.psiV;
      s.psiV += psiA * dt;
      s.psi += s.psiV * dt;

      const rel = s.psi - s.phi;
      if (Math.abs(rel) > LIMIT) {
        const sign = Math.sign(rel);
        const relV = s.psiV - s.phiV;
        s.psi = s.phi + sign * LIMIT;
        if (relV * sign > 0) {
          s.psiV = s.phiV - relV * 0.5;
          if (Math.abs(relV) > 0.9) strike(Math.abs(relV));
        }
      }
    };

    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const sub = 6;
      for (let i = 0; i < sub; i++) step(dt / sub, now);

      bellRef.current?.setAttribute(
        "transform",
        `rotate(${(s.phi * 180) / Math.PI} ${PIVOT.x} ${PIVOT.y})`,
      );
      clapperRef.current?.setAttribute(
        "transform",
        `rotate(${((s.psi - s.phi) * 180) / Math.PI} ${PIVOT.x} ${PIVOT.y + HINGE})`,
      );
      s.glow *= Math.pow(0.12, dt);
      glowRef.current?.setAttribute("opacity", String(0.12 + s.glow * 0.75));
      s.waves.forEach((w) => {
        w.r += 260 * dt;
        w.a *= Math.pow(0.18, dt);
      });
      wavesRef.current.forEach((el, i) => {
        const w = s.waves[i];
        if (!el) return;
        el.setAttribute("r", w ? String(w.r) : "0");
        el.setAttribute("opacity", w ? String(w.a) : "0");
      });

      // the bell has been rung enough → open
      if (
        phase === "shown" &&
        s.firstImpact &&
        (s.impacts >= 4 || now - s.firstImpact > 2600)
      ) {
        open();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // phone shake rings it too (Android; iOS needs a permission prompt)
    const DM = (window as unknown as { DeviceMotionEvent?: { requestPermission?: unknown } })
      .DeviceMotionEvent;
    const onMotion = (e: DeviceMotionEvent) => {
      const ax = e.acceleration?.x ?? 0;
      if (Math.abs(ax) > 2.5) s.phiV += -ax * 0.06;
    };
    const motion = DM && !DM.requestPermission;
    if (motion) window.addEventListener("devicemotion", onMotion);
    return () => {
      cancelAnimationFrame(raf);
      if (motion) window.removeEventListener("devicemotion", onMotion);
    };
  }, [phase, open]);

  // opening transition: a circle of light grows out of the bell
  useEffect(() => {
    if (phase !== "opening") return;
    const root = rootRef.current;
    const svg = svgRef.current;
    if (!root) return;
    const r = svg?.getBoundingClientRect();
    const cx = r ? r.left + r.width / 2 : window.innerWidth / 2;
    const cy = r ? r.top + r.height * 0.72 : window.innerHeight / 2;
    const maxR = Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy)) + 80;
    play("whoosh", 0.6, 1.2);
    const start = performance.now();
    const dur = 1500;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const R = e * maxR;
      const mask = `radial-gradient(circle at ${cx}px ${cy}px, transparent ${R}px, #000 ${R + 60}px)`;
      root.style.maskImage = mask;
      root.style.webkitMaskImage = mask;
      if (t < 1) raf = requestAnimationFrame(tick);
      else {
        release();
        finish();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, finish, release]);

  if (phase === "done") return null;

  const s = sim.current;
  const onDown = (e: React.PointerEvent) => {
    if (phase !== "shown") return;
    sound.enableFromGesture();
    setTouched(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    s.dragging = true;
    s.startX = e.clientX;
    s.startT = performance.now();
    s.moved = 0.0001;
  };
  const onMove = (e: React.PointerEvent) => {
    if (!s.dragging) return;
    const dx = e.clientX - s.startX;
    s.moved = Math.max(s.moved, Math.abs(dx));
    const span = Math.min(window.innerWidth * 0.32, 260);
    s.target = Math.max(-1, Math.min(1, dx / span)) * 0.95;
  };
  const onUp = () => {
    if (!s.dragging) return;
    s.dragging = false;
    if (s.moved < 8 && performance.now() - s.startT < 400) {
      s.phiV += 7.5 * s.tapDir;
      s.tapDir *= -1;
    }
  };

  return (
    <div
      ref={rootRef}
      className="bell-gate fixed inset-0 z-[90] flex touch-none select-none flex-col items-center justify-between overflow-hidden px-5 pb-8 pt-[9svh] text-center"
      style={{
        background:
          "radial-gradient(ellipse 70% 60% at 50% 38%, #2a1d10 0%, #120c07 55%, #070504 100%)",
        color: "#f6ead2",
      }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <noscript>
        <style>{`.bell-gate{display:none!important}`}</style>
      </noscript>

      <div className="pointer-events-none relative z-10">
        <p className="text-[11px] uppercase tracking-[0.34em] text-[#e9cf98]/70">
          {v.overline || v.school}
        </p>
        <h1 className="mt-4 font-serif text-[clamp(2.6rem,9vw,5.6rem)] font-light italic leading-[0.95] text-[#f3dfae]">
          So‘nggi qo‘ng‘iroq
        </h1>
        <p className="mt-3 font-serif text-lg text-[#f6ead2]/75 sm:text-xl">
          {v.className} · {v.graduationYear}
        </p>
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 240 360"
        className="relative z-10 h-[min(50svh,420px)] w-auto cursor-grab overflow-visible active:cursor-grabbing"
        role="button"
        tabIndex={0}
        aria-label="Qo‘ng‘iroqni chalish"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            sound.enableFromGesture();
            setTouched(true);
            s.phiV += 7.5 * s.tapDir;
            s.tapDir *= -1;
          }
        }}
      >
        <defs>
          <radialGradient id="bg-glow">
            <stop offset="0" stopColor="#ffd98a" stopOpacity="0.9" />
            <stop offset="0.4" stopColor="#ffb347" stopOpacity="0.25" />
            <stop offset="1" stopColor="#ff9a2e" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bg-brass" x1="0" x2="1">
            <stop offset="0" stopColor="#5a3c0c" />
            <stop offset="0.22" stopColor="#b88424" />
            <stop offset="0.38" stopColor="#ffe7a6" />
            <stop offset="0.55" stopColor="#d6a33e" />
            <stop offset="0.82" stopColor="#8a5c16" />
            <stop offset="1" stopColor="#4a300a" />
          </linearGradient>
          <linearGradient id="bg-wood" x1="0" x2="1">
            <stop offset="0" stopColor="#4a2a12" />
            <stop offset="0.35" stopColor="#b0763f" />
            <stop offset="0.6" stopColor="#7a4a22" />
            <stop offset="1" stopColor="#3b200d" />
          </linearGradient>
          <linearGradient id="bg-ribbon" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ec3343" />
            <stop offset="1" stopColor="#8d0c19" />
          </linearGradient>
          <clipPath id="bg-mouth">
            <rect x="30" y="263" width="180" height="60" />
          </clipPath>
        </defs>

        <circle ref={glowRef} cx="120" cy="215" r="170" fill="url(#bg-glow)" opacity="0.12" />
        {[0, 1, 2, 3, 4].map((i) => (
          <circle
            key={i}
            ref={(el) => {
              wavesRef.current[i] = el;
            }}
            cx="120"
            cy="250"
            r="0"
            fill="none"
            stroke="#f3cf85"
            strokeWidth="1.5"
            opacity="0"
          />
        ))}

        <g ref={bellRef}>
          {/* clapper (behind the body, peeking out of the mouth) */}
          <g clipPath="url(#bg-mouth)">
            <g ref={clapperRef}>
              <line x1="120" y1={PIVOT.y + HINGE} x2="120" y2={PIVOT.y + HINGE + ROD} stroke="#2b2b2b" strokeWidth="3" />
              <circle cx="120" cy={PIVOT.y + HINGE + ROD} r="10" fill="#3a3530" />
              <circle cx="117" cy={PIVOT.y + HINGE + ROD - 3} r="3" fill="#8b8378" />
            </g>
          </g>
          <ellipse cx="120" cy="265" rx="73" ry="9" fill="#1c1205" />

          {/* bell body */}
          <path
            d="M106 124 C98 124 94 132 93 146 C91 170 86 200 74 226 C66 244 56 256 46 262 C44 266 48 270 56 270 L184 270 C192 270 196 266 194 262 C184 256 174 244 166 226 C154 200 149 170 147 146 C146 132 142 124 134 124 Z"
            fill="url(#bg-brass)"
          />
          <path
            d="M109 134 C104 162 99 198 86 232 C84 238 89 240 92 235 C104 205 110 170 113 136 Z"
            fill="#fff8dc"
            opacity="0.5"
          />
          <path d="M95 158 Q120 166 145 158" stroke="#7a5212" strokeWidth="1.6" fill="none" opacity="0.8" />
          <path d="M66 242 Q120 256 174 242" stroke="#7a5212" strokeWidth="1.8" fill="none" opacity="0.8" />
          <path d="M48 266 Q120 278 192 266" stroke="#ffe2a0" strokeWidth="2" fill="none" opacity="0.9" />

          {/* collar + wooden handle */}
          <rect x="101" y="114" width="38" height="10" rx="3" fill="url(#bg-brass)" />
          <path
            d="M110 52 C106 70 108 86 104 100 C102 108 104 113 108 116 L132 116 C136 113 138 108 136 100 C132 86 134 70 130 52 Z"
            fill="url(#bg-wood)"
          />
          <path d="M114 58 C112 76 113 90 110 104" stroke="#fff" strokeOpacity="0.18" strokeWidth="2" fill="none" />

          {/* the red "last bell" ribbon */}
          <path d="M118 48 L98 98 L107 95 L111 106 L124 52 Z" fill="url(#bg-ribbon)" />
          <path d="M122 48 L144 96 L135 94 L131 104 L116 52 Z" fill="url(#bg-ribbon)" />
          <path d="M120 44 C96 16 66 20 72 42 C76 60 104 56 120 44 Z" fill="url(#bg-ribbon)" />
          <path d="M120 44 C144 16 174 20 168 42 C164 60 136 56 120 44 Z" fill="url(#bg-ribbon)" />
          <path d="M84 34 C92 28 104 32 112 40" stroke="#ffb3ba" strokeOpacity="0.55" strokeWidth="2" fill="none" />
          <ellipse cx="120" cy="45" rx="9" ry="8" fill="#b3121f" />
        </g>
      </svg>

      <div className="relative z-10 flex flex-col items-center gap-3">
        <p
          className="pointer-events-none flex items-center gap-2 font-hand text-2xl text-[#f3dfae] transition-opacity duration-700 sm:text-3xl"
          style={{ opacity: phase === "opening" ? 0 : 1 }}
        >
          {rung > 0 ? (
            "Jaranglayapti… yana bir bor!"
          ) : (
            <>
              <Hand className={`size-6 ${touched ? "" : "animate-[wiggle_1.6s_ease-in-out_infinite]"}`} />
              Qo‘ng‘iroqni silkiting yoki bosing
            </>
          )}
        </p>
        <div className="flex items-center gap-4 text-[11px] uppercase tracking-[0.22em] text-[#f6ead2]/45">
          <span className="pointer-events-none inline-flex items-center gap-1.5">
            <Volume2 className="size-3.5" /> ovoz bilan
          </span>
          <span className="h-3 w-px bg-white/20" />
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={open}
            className="underline-offset-4 transition-colors hover:text-[#f3dfae] hover:underline"
          >
            O‘tkazib yuborish →
          </button>
        </div>
      </div>
    </div>
  );
}
