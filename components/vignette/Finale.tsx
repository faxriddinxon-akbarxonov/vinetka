"use client";

import { useReducedMotion } from "framer-motion";
import { ArrowUpRight, PartyPopper } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import { ShareButton } from "@/components/ui/ShareButton";
import { buzz, play } from "@/lib/sound";
import type { Vignette } from "@/lib/types";

/**
 * Finale — "Qalpoqlarni osmonga!"
 * Mortarboards are rigid discs for collisions, spin in 3D for the eye, carry a
 * verlet-rope tassel, bounce on the floor and pile up. Confetti follows them.
 */

type Cap = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  f: number;
  vf: number;
  s: number;
  r: number;
  tx: number;
  ty: number;
  tpx: number;
  tpy: number;
  tassel: string;
  age: number;
  fade: number;
  grounded: boolean;
};
type Bit = { x: number; y: number; vx: number; vy: number; a: number; va: number; c: string; life: number; w: number };

const G = 1700;
const TASSELS = ["#e9c46a", "#f4d58d", "#ffffff", "#d62839", "#9ec5fe"];

export function Finale({ v }: { v: Vignette }) {
  const reduce = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const caps = useRef<Cap[]>([]);
  const bits = useRef<Bit[]>([]);
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  const running = useRef(false);
  const visible = useRef(false);
  const auto = useRef(false);
  const grab = useRef<{ i: number; x: number; y: number; px: number; py: number; t: number } | null>(null);
  const accent = useRef("#d9b97b");
  const raf = useRef(0);

  const spawn = useCallback((x: number, count: number, power = 1) => {
    const { w, h } = size.current;
    if (!w) return;
    const s = Math.max(22, Math.min(38, w / 34));
    for (let k = 0; k < count; k++) {
      const vy = -(1050 + Math.random() * 650) * power * Math.min(1.25, h / 700);
      caps.current.push({
        x: x + (Math.random() - 0.5) * 80,
        y: h - 20,
        vx: (Math.random() - 0.5) * 520 + (w / 2 - x) * 0.25,
        vy,
        a: (Math.random() - 0.5) * 0.6,
        va: (Math.random() - 0.5) * 9,
        f: Math.random() * Math.PI,
        vf: (6 + Math.random() * 10) * (Math.random() < 0.5 ? -1 : 1),
        s,
        r: s * 0.95,
        tx: x,
        ty: h,
        tpx: x,
        tpy: h,
        tassel: TASSELS[Math.floor(Math.random() * TASSELS.length)],
        age: 0,
        fade: 1,
        grounded: false,
      });
    }
    const colors = [accent.current, "#ffffff", "#f6c5c5", "#c8dcff", "#ffe08a"];
    for (let k = 0; k < count * 10; k++) {
      bits.current.push({
        x: x + (Math.random() - 0.5) * 60,
        y: h - 30,
        vx: (Math.random() - 0.5) * 900,
        vy: -(500 + Math.random() * 1100) * power,
        a: Math.random() * 6,
        va: (Math.random() - 0.5) * 20,
        c: colors[k % colors.length],
        life: 1,
        w: 4 + Math.random() * 5,
      });
    }
    // keep the pile bounded
    const max = w < 640 ? 45 : 90;
    if (caps.current.length > max) {
      caps.current.slice(0, caps.current.length - max).forEach((c) => (c.fade = Math.min(c.fade, 0.99)));
    }
    if (bits.current.length > 700) bits.current.splice(0, bits.current.length - 700);
    play("pop", 0.9, 0.9 + Math.random() * 0.3);
    window.setTimeout(() => play("pop", 0.6, 1.1), 70);
    buzz(18);
  }, []);

  const step = useCallback((dt: number) => {
    const { w, h } = size.current;
    const floor = h - 6;
    const list = caps.current;
    for (const c of list) {
      c.age += dt;
      if (grab.current && list[grab.current.i] === c) {
        const g = grab.current;
        c.vx += (220 * (g.x - c.x) - 22 * c.vx) * dt;
        c.vy += (220 * (g.y - c.y) - 22 * c.vy) * dt;
      } else {
        c.vy += G * dt;
      }
      c.vx *= Math.exp(-0.25 * dt);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.a += c.va * dt;
      c.f += c.vf * dt;
      // walls
      if (c.x < c.r) {
        c.x = c.r;
        c.vx = Math.abs(c.vx) * 0.5;
      } else if (c.x > w - c.r) {
        c.x = w - c.r;
        c.vx = -Math.abs(c.vx) * 0.5;
      }
      // floor
      c.grounded = false;
      if (c.y + c.r * 0.45 > floor) {
        c.y = floor - c.r * 0.45;
        if (c.vy > 0) {
          if (c.vy > 420) play("thud", Math.min(0.6, c.vy / 3000));
          c.vy = -c.vy * 0.28;
        }
        c.vx *= Math.exp(-6 * dt);
        c.va *= Math.exp(-6 * dt);
        c.grounded = true;
      }
      // settle the spin so a resting cap lies flat (top up or upside down)
      if (c.grounded && Math.abs(c.vy) < 260) {
        const nearest = Math.round(c.f / Math.PI) * Math.PI;
        c.vf += (nearest - c.f) * 90 * dt - c.vf * 10 * dt;
        c.a += (0 - c.a) * Math.min(1, dt * 5);
        c.va *= Math.exp(-8 * dt);
      }
      if (c.fade < 1) c.fade -= dt * 1.5;
      // tassel: a verlet point hanging from the button
      const ca = Math.cos(c.a);
      const sa = Math.sin(c.a);
      const by = -0.38 * c.s * Math.cos(c.f) * 0.9;
      const ax = c.x - by * sa;
      const ay = c.y + by * ca;
      const nx = c.tx + (c.tx - c.tpx) * 0.96;
      const ny = c.ty + (c.ty - c.tpy) * 0.96 + G * 0.6 * dt * dt;
      c.tpx = c.tx;
      c.tpy = c.ty;
      const dx = nx - ax;
      const dy = ny - ay;
      const d = Math.hypot(dx, dy) || 1;
      const L = c.s * 0.95;
      c.tx = ax + (dx / d) * L;
      c.ty = Math.min(floor, ay + (dy / d) * L);
    }
    // cap ↔ cap collisions → they pile up
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const q = list[j];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const min = p.r + q.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const over = (min - d) * 0.5;
        p.x -= nx * over;
        p.y -= ny * over;
        q.x += nx * over;
        q.y += ny * over;
        const rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
        if (rel < 0) {
          const J = -(1 + 0.25) * rel * 0.5;
          p.vx -= J * nx;
          p.vy -= J * ny;
          q.vx += J * nx;
          q.vy += J * ny;
          const tv = (q.vx - p.vx) * -ny + (q.vy - p.vy) * nx;
          p.va += tv * 0.004;
          q.va -= tv * 0.004;
        }
      }
    }
    caps.current = list.filter((c) => c.fade > 0);
    // confetti
    const B = bits.current;
    for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i];
      b.vy += G * 0.55 * dt;
      b.vx *= Math.exp(-1.6 * dt);
      b.vy *= Math.exp(-1.2 * dt);
      b.x += b.vx * dt + Math.sin(b.a * 3) * 0.6;
      b.y += b.vy * dt;
      b.a += b.va * dt;
      if (b.y > floor) {
        b.y = floor;
        b.vy = 0;
        b.vx *= 0.8;
        b.life -= dt * 0.35;
      }
      if (b.life <= 0) B.splice(i, 1);
    }
  }, []);

  const draw = useCallback(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const { w, h, dpr } = size.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const b of bits.current) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, b.life));
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      ctx.scale(1, Math.cos(b.a * 2));
      ctx.fillStyle = b.c;
      ctx.fillRect(-b.w / 2, -b.w / 4, b.w, b.w / 2);
      ctx.restore();
    }
    for (const cap of caps.current) drawCap(ctx, cap);
  }, []);

  const frame = useCallback(
    function loop(now: number) {
      const self = loop as unknown as { last?: number };
      const dt = Math.min(0.033, (now - (self.last ?? now)) / 1000);
      self.last = now;
      const sub = 3;
      for (let i = 0; i < sub; i++) step(dt / sub);
      draw();
      const busy =
        bits.current.length > 0 ||
        caps.current.some((c) => Math.abs(c.vx) + Math.abs(c.vy) + Math.abs(c.vf) > 8 || c.fade < 1) ||
        !!grab.current;
      if (visible.current && busy) raf.current = requestAnimationFrame(loop);
      else {
        running.current = false;
        self.last = undefined;
      }
    },
    [draw, step],
  );

  const kick = useCallback(() => {
    if (running.current) return;
    running.current = true;
    raf.current = requestAnimationFrame(frame);
  }, [frame]);

  useEffect(() => {
    const el = wrap.current;
    const c = canvas.current;
    if (!el || !c) return;
    accent.current = getComputedStyle(el).getPropertyValue("--v-accent").trim() || accent.current;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      size.current = { w: r.width, h: r.height, dpr };
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      draw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    const io = new IntersectionObserver(
      ([e]) => {
        visible.current = e.isIntersecting;
        if (e.isIntersecting && !reduce) {
          if (!auto.current && e.intersectionRatio > 0.5) {
            auto.current = true;
            const { w } = size.current;
            spawn(w * 0.3, 5);
            window.setTimeout(() => spawn(w * 0.7, 5), 350);
            window.setTimeout(() => spawn(w * 0.5, 6, 1.1), 700);
          }
          kick();
        }
      },
      { threshold: [0, 0.5] },
    );
    io.observe(el);
    return () => {
      cancelAnimationFrame(raf.current);
      ro.disconnect();
      io.disconnect();
    };
  }, [draw, kick, reduce, spawn]);

  const local = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onDown = (e: React.PointerEvent) => {
    if (reduce) return;
    const p = local(e);
    if (e.pointerType === "mouse") {
      // grab the nearest cap under the cursor
      let best = -1;
      let bd = Infinity;
      caps.current.forEach((c, i) => {
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d < c.r * 1.3 && d < bd) {
          bd = d;
          best = i;
        }
      });
      if (best >= 0) {
        grab.current = { i: best, x: p.x, y: p.y, px: p.x, py: p.y, t: performance.now() };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        kick();
        return;
      }
    }
    spawn(p.x, e.pointerType === "mouse" ? 5 : 4);
    kick();
  };
  const onMove = (e: React.PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    const p = local(e);
    g.px = g.x;
    g.py = g.y;
    g.x = p.x;
    g.y = p.y;
  };
  const onUp = () => {
    const g = grab.current;
    if (!g) return;
    const c = caps.current[g.i];
    if (c) {
      c.vf += (Math.random() - 0.5) * 20;
      c.va += (Math.random() - 0.5) * 10;
      play("whoosh", 0.3, 0.4);
    }
    grab.current = null;
    kick();
  };

  return (
    <section id="final" data-chapter="Final" className="relative overflow-hidden">
      <div
        ref={wrap}
        className="relative h-[100svh] min-h-[560px] w-full cursor-pointer touch-pan-y select-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 80% 70% at 50% 100%, color-mix(in srgb, var(--v-accent) 22%, transparent), transparent 70%)",
          }}
        />
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
        <div className="pointer-events-none relative z-10 flex h-full flex-col items-center justify-center px-5 text-center">
          <p className="font-hand text-[clamp(3.6rem,13vw,9rem)] leading-none" style={{ color: "var(--v-accent)" }}>
            Bitirdik!
          </p>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed" style={{ color: "var(--v-muted)" }}>
            Qalpoqlarni osmonga oting — ekranning istalgan joyini bosing.
          </p>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              const { w } = size.current;
              spawn(w * (0.25 + Math.random() * 0.5), 8, 1.15);
              kick();
            }}
            className="v-btn pointer-events-auto mt-7 inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-[13px] font-semibold shadow-lg transition-transform hover:-translate-y-0.5"
          >
            <PartyPopper className="size-4" /> Qalpoqlarni otish
          </button>
        </div>
      </div>

      <div className="relative mx-auto max-w-3xl px-5 pb-20 pt-10 text-center sm:px-8 sm:pb-28">
        <span className="font-serif text-4xl leading-none" style={{ color: "var(--v-accent)" }}>
          ❦
        </span>
        <h2 className="mt-5 font-serif text-[clamp(2.2rem,5.4vw,4rem)] font-light leading-[1.02]">
          {v.closing?.title || "Bu sahifa tugamaydi."}
        </h2>
        <p className="mx-auto mt-5 max-w-xl font-serif text-[17px] font-light leading-relaxed sm:text-lg" style={{ color: "var(--v-ink)", opacity: 0.7 }}>
          {v.closing?.text ||
            "Rasmlar qo‘shiladi, yangi xotiralar yoziladi. Sinfingizning hikoyasi shu yerda davom etadi."}
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <ShareButton
            title={`${v.className} · ${v.graduationYear}`}
            text={v.motto}
            label="Vinetkani ulashish"
            className="v-btn border-transparent font-semibold hover:opacity-90"
          />
          <Link
            href="/yaratish"
            className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[11px] transition-colors duration-300 hover:opacity-80"
            style={{ borderColor: "var(--v-line)", color: "var(--v-ink)" }}
          >
            O‘z sinfingiz uchun yaratish
            <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        <div className="v-line mt-16 flex flex-col items-center gap-4 border-t pt-8 sm:flex-row sm:justify-between">
          <p className="text-[10px] uppercase tracking-[0.22em]" style={{ color: "var(--v-muted)" }}>
            {v.overline || v.school} · {v.graduationYear}
          </p>
          <Link
            href="/"
            className="group inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.22em]"
            style={{ color: "var(--v-muted)" }}
          >
            <span className="grid size-5 place-items-center rounded-full border border-current text-[9px]">V</span>
            Vinetka bilan yaratilgan
            <ArrowUpRight className="size-3 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function drawCap(ctx: CanvasRenderingContext2D, c: Cap) {
  const s = c.s;
  const f = Math.cos(c.f); // 3D tumble: +1 top up, -1 upside down
  const sy = Math.max(0.16, Math.abs(f));
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, c.fade));
  // tassel cord (world space)
  ctx.strokeStyle = c.tassel;
  ctx.lineWidth = Math.max(1.2, s * 0.07);
  const ca = Math.cos(c.a);
  const sa = Math.sin(c.a);
  const by = -0.38 * s * f * 0.9;
  const ax = c.x - by * sa;
  const ay = c.y + by * ca;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo((ax + c.tx) / 2 + 3, (ay + c.ty) / 2, c.tx, c.ty);
  ctx.stroke();

  ctx.translate(c.x, c.y);
  ctx.rotate(c.a);
  const skull = () => {
    ctx.fillStyle = f >= 0 ? "#22222a" : "#2e2e38";
    ctx.beginPath();
    const dir = f >= 0 ? 1 : -1;
    const top = 0;
    const bottom = 0.55 * s * dir * Math.max(0.35, sy);
    ctx.moveTo(-0.55 * s, top);
    ctx.lineTo(0.55 * s, top);
    ctx.quadraticCurveTo(0.6 * s, bottom, 0, bottom * 1.08);
    ctx.quadraticCurveTo(-0.6 * s, bottom, -0.55 * s, top);
    ctx.fill();
  };
  const board = () => {
    // thickness
    ctx.fillStyle = "#0c0c10";
    ctx.beginPath();
    ctx.moveTo(-s, 0.06 * s);
    ctx.lineTo(0, 0.38 * s * sy + 0.06 * s);
    ctx.lineTo(s, 0.06 * s);
    ctx.lineTo(0, -0.38 * s * sy + 0.06 * s);
    ctx.closePath();
    ctx.fill();
    const g = ctx.createLinearGradient(-s, -0.4 * s, s, 0.4 * s);
    if (f >= 0) {
      g.addColorStop(0, "#3b3b48");
      g.addColorStop(0.5, "#1d1d25");
      g.addColorStop(1, "#2c2c36");
    } else {
      g.addColorStop(0, "#15151b");
      g.addColorStop(1, "#22222b");
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.lineTo(0, 0.38 * s * sy);
    ctx.lineTo(s, 0);
    ctx.lineTo(0, -0.38 * s * sy);
    ctx.closePath();
    ctx.fill();
    if (f >= 0) {
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.lineTo(0, -0.38 * s * sy);
      ctx.lineTo(s, 0);
      ctx.stroke();
      ctx.fillStyle = c.tassel;
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.09 * s, 0.09 * s * sy, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  if (f >= 0) {
    skull();
    board();
  } else {
    board();
    skull();
  }
  ctx.restore();
  // tassel tuft
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, c.fade));
  ctx.fillStyle = c.tassel;
  ctx.beginPath();
  ctx.ellipse(c.tx, c.ty + s * 0.12, s * 0.09, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
