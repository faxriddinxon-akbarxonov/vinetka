"use client";

import { useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";
import type { Atmosphere as Kind } from "@/lib/themes";

/**
 * Theme atmosphere: a full-screen canvas of drifting particles that reacts to
 * scrolling (parallax + "wind" from scroll speed).
 *   dust   – golden dust motes in evening light (Oltin kun)
 *   motes  – soft morning light specks + sun rays (Tong)
 *   stars  – twinkling starfield with shooting stars (Yulduzlar)
 *   petals – peach blossom petals tumbling down (Shaftoli)
 *   sepia  – old projector: specks, scratches, hairs, flicker (Eski albom)
 */
export function Atmosphere({ kind }: { kind: Kind }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const sim = createSim(kind, w, h, w < 640);
    let lastY = window.scrollY;
    let wind = 0;
    let last = performance.now();
    let raf = 0;
    let running = true;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      wind = wind * 0.9 + dy * 0.1;
      ctx.clearRect(0, 0, w, h);
      sim(ctx, { dt, t: now / 1000, dy, wind, w, h });
      if (running) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onVis = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(raf);
      } else if (!running) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [kind, reduce]);

  if (reduce) return null;
  // stars live behind the content; everything else floats in front of it
  const front = kind !== "stars";
  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`pointer-events-none fixed inset-0 h-full w-full ${front ? "z-30" : "z-0"}`}
      style={kind === "sepia" ? { mixBlendMode: "multiply" } : undefined}
    />
  );
}

type Frame = { dt: number; t: number; dy: number; wind: number; w: number; h: number };
type Sim = (ctx: CanvasRenderingContext2D, f: Frame) => void;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function glowSprite(color: string, size = 64) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, color);
  grad.addColorStop(0.35, color.replace(/[\d.]+\)$/, "0.35)"));
  grad.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function wrap(v: number, max: number, pad = 20) {
  if (v < -pad) return max + pad;
  if (v > max + pad) return -pad;
  return v;
}

function createSim(kind: Kind, w0: number, h0: number, mobile: boolean): Sim {
  switch (kind) {
    case "stars":
      return starSim(w0, h0, mobile);
    case "petals":
      return petalSim(w0, h0, mobile);
    case "sepia":
      return sepiaSim(w0, h0, mobile);
    case "motes":
      return dustSim(w0, h0, mobile, "rgba(255,236,196,0.9)", true);
    default:
      return dustSim(w0, h0, mobile, "rgba(242,205,140,0.95)", false);
  }
}

/* -------------------------------- dust / motes ------------------------------- */
function dustSim(w0: number, h0: number, mobile: boolean, color: string, rays: boolean): Sim {
  const sprite = glowSprite(color);
  const n = mobile ? 26 : 52;
  const ps = Array.from({ length: n }, (_, i) => {
    const bokeh = i % 9 === 0;
    return {
      x: rand(0, w0),
      y: rand(0, h0),
      z: bokeh ? rand(0.15, 0.35) : rand(0.35, 1),
      r: bokeh ? rand(16, 30) : rand(1.6, 4.2),
      ph: rand(0, Math.PI * 2),
      sp: rand(0.2, 0.7),
      bokeh,
    };
  });
  return (ctx, { dt, t, dy, wind, w, h }) => {
    if (rays) {
      const g = ctx.createLinearGradient(0, 0, w * 0.7, h);
      g.addColorStop(0, "rgba(255,240,205,0.10)");
      g.addColorStop(0.5, "rgba(255,240,205,0.03)");
      g.addColorStop(1, "rgba(255,240,205,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.42, 0);
      ctx.lineTo(w * 0.95, h);
      ctx.lineTo(w * 0.55, h);
      ctx.closePath();
      ctx.fill();
    }
    for (const p of ps) {
      p.y += (-8 - 12 * p.z) * dt * p.sp - dy * p.z * 0.35;
      p.x += Math.sin(t * 0.4 + p.ph) * 9 * dt * p.z + wind * p.z * 0.25;
      p.x = wrap(p.x, w, 40);
      p.y = wrap(p.y, h, 40);
      const tw = 0.55 + 0.45 * Math.sin(t * (1.2 + p.sp) + p.ph);
      ctx.globalAlpha = p.bokeh ? 0.08 * tw : (0.25 + 0.5 * tw) * p.z;
      const s = p.r * 4;
      ctx.drawImage(sprite, p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  };
}

/* ----------------------------------- stars ---------------------------------- */
function starSim(w0: number, h0: number, mobile: boolean): Sim {
  const n = mobile ? 90 : 170;
  const field = h0 * 2.2;
  const stars = Array.from({ length: n }, () => ({
    x: rand(0, w0),
    y: rand(0, field),
    z: rand(0.15, 1),
    r: Math.random() < 0.08 ? rand(1.4, 2.2) : rand(0.4, 1.2),
    ph: rand(0, 6.28),
    sp: rand(0.6, 2.4),
    hue: Math.random() < 0.2 ? "205,220,255" : Math.random() < 0.1 ? "255,228,196" : "255,255,255",
  }));
  let scroll = 0;
  let shooting: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
  let nextShot = 3;
  return (ctx, { dt, t, dy, w, h }) => {
    scroll += dy;
    for (const s of stars) {
      let y = (s.y - scroll * s.z * 0.12) % field;
      if (y < 0) y += field;
      if (y > h) continue;
      const tw = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
      ctx.fillStyle = `rgba(${s.hue},${(0.25 + 0.75 * tw) * (0.4 + s.z * 0.6)})`;
      ctx.beginPath();
      ctx.arc(s.x % w, y, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s.r > 1.3) {
        ctx.strokeStyle = `rgba(${s.hue},${0.18 * tw})`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(s.x - 5 * tw, y);
        ctx.lineTo(s.x + 5 * tw, y);
        ctx.moveTo(s.x, y - 5 * tw);
        ctx.lineTo(s.x, y + 5 * tw);
        ctx.stroke();
      }
    }
    nextShot -= dt;
    if (!shooting && nextShot <= 0) {
      shooting = { x: rand(w * 0.3, w * 1.1), y: rand(-20, h * 0.35), vx: -rand(520, 760), vy: rand(200, 320), life: 1 };
      nextShot = rand(5, 11);
    }
    if (shooting) {
      const s = shooting;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt * 0.9;
      const g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 0.22, s.y - s.vy * 0.22);
      g.addColorStop(0, `rgba(255,255,255,${0.9 * s.life})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.22, s.y - s.vy * 0.22);
      ctx.stroke();
      if (s.life <= 0) shooting = null;
    }
  };
}

/* ---------------------------------- petals ---------------------------------- */
function petalSim(w0: number, h0: number, mobile: boolean): Sim {
  const n = mobile ? 12 : 22;
  const mk = (top = false) => ({
    x: rand(-40, w0 + 40),
    y: top ? rand(-120, -20) : rand(0, h0),
    z: rand(0.45, 1),
    rot: rand(0, 6.28),
    vr: rand(-1.4, 1.4),
    flip: rand(0, 6.28),
    vf: rand(1.2, 3.2),
    size: rand(7, 13),
    sway: rand(0, 6.28),
    tint: Math.random(),
  });
  const ps = Array.from({ length: n }, () => mk());
  return (ctx, { dt, t, dy, wind, w, h }) => {
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.y += (26 + 34 * p.z) * dt - dy * p.z * 0.3;
      p.x += (Math.sin(t * 0.8 + p.sway) * 26 * p.z + 12) * dt + wind * p.z * 0.5;
      p.rot += p.vr * dt + wind * 0.004;
      p.flip += p.vf * dt;
      if (p.y > h + 30 || p.x > w + 60) ps[i] = mk(true);
      if (p.y < -160) p.y = h + 20;
      const sx = Math.cos(p.flip);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(Math.max(0.12, Math.abs(sx)), 1);
      const s = p.size * p.z;
      const g = ctx.createLinearGradient(0, -s, 0, s);
      const a = 0.55 + 0.35 * p.z;
      g.addColorStop(0, p.tint > 0.5 ? `rgba(250,206,196,${a})` : `rgba(247,190,170,${a})`);
      g.addColorStop(1, sx > 0 ? `rgba(236,150,130,${a})` : `rgba(214,128,112,${a})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.9, -s * 0.6, s * 0.7, s * 0.7, 0, s);
      ctx.bezierCurveTo(-s * 0.7, s * 0.7, -s * 0.9, -s * 0.6, -s * 0.15, -s * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  };
}

/* ----------------------------------- sepia ---------------------------------- */
function sepiaSim(w0: number, h0: number, mobile: boolean): Sim {
  const specks = Array.from({ length: mobile ? 18 : 34 }, () => ({
    x: rand(0, w0),
    y: rand(0, h0),
    r: rand(0.6, 2),
    life: rand(0, 1),
  }));
  let scratch: { x: number; life: number; wobble: number } | null = null;
  let hair: { x: number; y: number; rot: number; life: number; len: number } | null = null;
  return (ctx, { dt, t, w, h }) => {
    // projector flicker
    const flick = 0.025 + 0.02 * Math.sin(t * 23) * Math.sin(t * 7.3);
    ctx.fillStyle = `rgba(120,86,50,${Math.max(0, flick)})`;
    ctx.fillRect(0, 0, w, h);
    for (const s of specks) {
      s.life -= dt * rand(0.8, 2.6);
      if (s.life <= 0) {
        s.x = rand(0, w);
        s.y = rand(0, h);
        s.r = rand(0.5, 2.2);
        s.life = 1;
      }
      ctx.fillStyle = `rgba(60,40,22,${0.55 * s.life})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!scratch && Math.random() < dt * 0.9) scratch = { x: rand(0, w), life: rand(0.15, 0.5), wobble: rand(0, 6) };
    if (scratch) {
      scratch.life -= dt;
      ctx.strokeStyle = "rgba(70,48,28,0.28)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let y = 0; y <= h; y += 40) {
        const x = scratch.x + Math.sin(y * 0.01 + scratch.wobble) * 3;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (scratch.life <= 0) scratch = null;
    }
    if (!hair && Math.random() < dt * 0.12) hair = { x: rand(0, w), y: rand(0, h), rot: rand(0, 6.28), life: rand(0.3, 0.8), len: rand(30, 70) };
    if (hair) {
      hair.life -= dt;
      ctx.save();
      ctx.translate(hair.x, hair.y);
      ctx.rotate(hair.rot);
      ctx.strokeStyle = "rgba(40,26,14,0.5)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(hair.len * 0.3, -18, hair.len * 0.7, 20, hair.len, -4);
      ctx.stroke();
      ctx.restore();
      if (hair.life <= 0) hair = null;
    }
  };
}
