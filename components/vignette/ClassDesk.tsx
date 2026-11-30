"use client";

import { useReducedMotion } from "framer-motion";
import { FlipHorizontal2, LayoutGrid, Shuffle } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { scrollToEl, seeded, useFinePointer, useGateOpen } from "@/lib/experience";
import { buzz, play } from "@/lib/sound";
import type { Person, Vignette } from "@/lib/types";
import { PersonModal, PersonPhoto } from "./PersonCard";
import { SectionLabel } from "./shared";

/**
 * Sinf stoli — every graduate is a polaroid lying on a school desk.
 *
 * Each card is a small rigid body: you pick it up by a point and it swings
 * around that point (spring + torque), you throw it and table friction slows
 * it down, fast cards knock others away. Tap a card to turn it over and read
 * what is written on the back.
 */

type Body = {
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  va: number;
  lift: number;
  liftT: number;
  flip: number;
  flipV: number;
  flipT: number;
  z: number;
  drag: boolean;
  gx: number;
  gy: number;
  scripted: boolean;
  awake: boolean;
  landed: boolean;
};

const FRICTION = 3.2;
const ANG_FRICTION = 4.2;
const RATIO = 1.3;

export function ClassDesk({ v }: { v: Vignette }) {
  const people = v.graduates;
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const gateOpen = useGateOpen();
  const desk = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const inners = useRef<(HTMLDivElement | null)[]>([]);
  const bodies = useRef<Body[]>([]);
  const ptr = useRef({ x: 0, y: 0 });
  const zTop = useRef(10);
  const raf = useRef(0);
  const running = useRef(false);
  const inView = useRef(false);
  const dealt = useRef(false);
  const [layout, setLayout] = useState({ w: 0, h: 560, card: 170 });
  const [modal, setModal] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const touch = useRef<{
    id: number;
    i: number;
    sx: number;
    sy: number;
    t: number;
    timer: number;
    active: boolean;
    moved: boolean;
  } | null>(null);
  const mouse = useRef<{ i: number; sx: number; sy: number; t: number; moved: boolean } | null>(null);

  /* ---------------- layout ---------------- */

  const computeLayout = useCallback(() => {
    const el = desk.current;
    if (!el) return null;
    const w = el.clientWidth;
    const card = w < 640 ? Math.max(104, Math.min(150, w * 0.34)) : Math.max(150, Math.min(196, w * 0.16));
    const cols = Math.max(2, Math.floor(w / (card * 1.22)));
    const rows = Math.ceil(people.length / cols);
    const h = Math.max(w < 640 ? 520 : 620, rows * card * RATIO * 0.94 + card * 0.9);
    return { w, h, card, cols, rows };
  }, [people.length]);

  const gridTargets = useCallback(
    (scatter: boolean) => {
      const L = computeLayout();
      if (!L) return [];
      const { w, h, card, cols } = L;
      const cellW = w / cols;
      const rows = Math.ceil(people.length / cols);
      const cellH = (h - card * 0.5) / rows;
      return people.map((p, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const jx = scatter ? (Math.random() - 0.5) * cellW * 0.42 : 0;
        const jy = scatter ? (Math.random() - 0.5) * cellH * 0.32 : 0;
        const rowShift = scatter ? 0 : r % 2 ? cellW * 0.0 : 0;
        return {
          x: cellW * (c + 0.5) + jx + rowShift,
          y: card * 0.25 + cellH * (r + 0.5) + jy,
          a: scatter ? (Math.random() - 0.5) * 0.5 : (seeded(p.id, 3) - 0.5) * 0.08,
        };
      });
    },
    [computeLayout, people],
  );

  useLayoutEffect(() => {
    const L = computeLayout();
    if (L) setLayout({ w: L.w, h: L.h, card: L.card });
    const ro = new ResizeObserver(() => {
      const n = computeLayout();
      if (!n) return;
      setLayout((prev) => {
        if (Math.abs(prev.w - n.w) < 2) return prev;
        // keep cards inside a resized desk
        const sx = prev.w ? n.w / prev.w : 1;
        bodies.current.forEach((b) => {
          b.x *= sx;
          b.y = Math.min(b.y, n.h - n.card * 0.5);
          b.awake = true;
        });
        wake();
        return { w: n.w, h: n.h, card: n.card };
      });
    });
    if (desk.current) ro.observe(desk.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computeLayout]);

  /* ---------------- physics ---------------- */

  const render = useCallback(
    (i: number) => {
      const b = bodies.current[i];
      const el = cards.current[i];
      if (!b || !el) return;
      const w = layout.card;
      const h = w * RATIO;
      el.style.transform = `translate3d(${b.x - w / 2}px, ${b.y - h / 2}px, 0) rotate(${b.a}rad) scale(${1 + 0.07 * b.lift})`;
      el.style.setProperty("--lift", b.lift.toFixed(3));
      el.style.zIndex = String(b.z);
      const inner = inners.current[i];
      if (inner) inner.style.transform = `rotateY(${b.flip * 180}deg)`;
    },
    [layout.card],
  );

  const step = useCallback(
    (dt: number) => {
      const list = bodies.current;
      const W = layout.w;
      const H = layout.h;
      const w = layout.card;
      const h = w * RATIO;
      const I = (w * w + h * h) / 12;
      const r = w * 0.48;
      let any = false;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (!b.awake && !b.drag) continue;
        if (b.drag) {
          const ca = Math.cos(b.a);
          const sa = Math.sin(b.a);
          const rx = b.gx * ca - b.gy * sa;
          const ry = b.gx * sa + b.gy * ca;
          const px = b.x + rx;
          const py = b.y + ry;
          const vpx = b.vx - b.va * ry;
          const vpy = b.vy + b.va * rx;
          const K = 520;
          const C = 42;
          const fx = K * (ptr.current.x - px) - C * vpx;
          const fy = K * (ptr.current.y - py) - C * vpy;
          b.vx += fx * dt;
          b.vy += fy * dt;
          b.va += ((rx * fy - ry * fx) / I) * dt;
          b.va *= Math.exp(-2.2 * dt);
        } else {
          b.vx *= Math.exp(-FRICTION * dt);
          b.vy *= Math.exp(-FRICTION * dt);
          b.va *= Math.exp(-ANG_FRICTION * dt);
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.a += b.va * dt;

        // desk edges
        const mx = w * 0.56;
        const my = h * 0.5;
        if (b.x < mx) {
          b.x = mx;
          if (b.vx < 0) b.vx = -b.vx * 0.45;
        } else if (b.x > W - mx) {
          b.x = W - mx;
          if (b.vx > 0) b.vx = -b.vx * 0.45;
        }
        if (b.y < my) {
          b.y = my;
          if (b.vy < 0) b.vy = -b.vy * 0.45;
        } else if (b.y > H - my) {
          b.y = H - my;
          if (b.vy > 0) b.vy = -b.vy * 0.45;
        }

        // a fast card knocks the others
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > 300 && !b.scripted) {
          for (let j = 0; j < list.length; j++) {
            if (j === i) continue;
            const o = list[j];
            if (o.drag) continue;
            const dx = o.x - b.x;
            const dy = o.y - b.y;
            const d = Math.hypot(dx, dy);
            if (d > 0 && d < r * 2) {
              const nx = dx / d;
              const ny = dy / d;
              const rel = (b.vx - o.vx) * nx + (b.vy - o.vy) * ny;
              if (rel > 0) {
                const J = (1.35 * rel) / 2;
                b.vx -= J * nx;
                b.vy -= J * ny;
                o.vx += J * nx;
                o.vy += J * ny;
                const tang = (b.vx - o.vx) * -ny + (b.vy - o.vy) * nx;
                o.va += (tang / r) * 0.18;
                const push = (r * 2 - d) * 0.5;
                o.x += nx * push;
                o.y += ny * push;
                o.awake = true;
                o.scripted = false;
                if (rel > 380) play("thud", Math.min(1, rel / 1400));
              }
            }
          }
        }

        // lift & flip springs
        b.lift += (b.liftT - b.lift) * Math.min(1, dt * 14);
        const fa = 140 * (b.flipT - b.flip) - 17 * b.flipV;
        b.flipV += fa * dt;
        const before = b.flip;
        b.flip += b.flipV * dt;
        if ((before - 0.5) * (b.flip - 0.5) < 0) play("page", 0.35);

        const still =
          !b.drag &&
          Math.hypot(b.vx, b.vy) < 3 &&
          Math.abs(b.va) < 0.02 &&
          Math.abs(b.lift - b.liftT) < 0.002 &&
          Math.abs(b.flip - b.flipT) < 0.002 &&
          Math.abs(b.flipV) < 0.01;
        if (still) {
          if (!b.landed) {
            b.landed = true;
            play("thud", 0.18);
          }
          b.vx = b.vy = b.va = 0;
          b.lift = b.liftT;
          b.flip = b.flipT;
          b.flipV = 0;
          b.awake = false;
          b.scripted = false;
        } else {
          any = true;
          if (speed > 40) b.landed = false;
        }
      }
      return any;
    },
    [layout],
  );

  const loop = useCallback(
    function frame(now: number) {
      const last = (frame as unknown as { last?: number }).last ?? now;
      (frame as unknown as { last?: number }).last = now;
      const dt = Math.min(0.033, (now - last) / 1000);
      let any = false;
      const sub = 4;
      for (let s = 0; s < sub; s++) any = step(dt / sub) || any;
      for (let i = 0; i < bodies.current.length; i++) render(i);
      if (any && inView.current) {
        raf.current = requestAnimationFrame(frame);
      } else {
        running.current = false;
        (frame as unknown as { last?: number }).last = undefined;
      }
    },
    [render, step],
  );

  const wake = useCallback(() => {
    if (running.current) return;
    running.current = true;
    raf.current = requestAnimationFrame(loop);
  }, [loop]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  /** throw a card so that table friction stops it exactly at (x, y, a) */
  const throwTo = useCallback(
    (i: number, x: number, y: number, a: number) => {
      const b = bodies.current[i];
      if (!b) return;
      b.vx = FRICTION * (x - b.x);
      b.vy = FRICTION * (y - b.y);
      b.va = ANG_FRICTION * (a - b.a);
      b.scripted = true;
      b.awake = true;
      b.landed = false;
      wake();
    },
    [wake],
  );

  /* ---------------- dealing the cards ---------------- */

  const deal = useCallback(() => {
    if (dealt.current) return;
    const L = computeLayout();
    if (!L) return;
    dealt.current = true;
    const targets = gridTargets(true);
    const deckX = L.w / 2;
    const deckY = L.h + L.card * 0.4;
    bodies.current = people.map((p, i) => ({
      x: deckX + (Math.random() - 0.5) * 10,
      y: deckY,
      a: (Math.random() - 0.5) * 0.3,
      vx: 0,
      vy: 0,
      va: 0,
      lift: 1,
      liftT: 1,
      flip: 0,
      flipV: 0,
      flipT: 0,
      z: 10 + i,
      drag: false,
      gx: 0,
      gy: 0,
      scripted: true,
      awake: true,
      landed: true,
    }));
    zTop.current = 10 + people.length;
    for (let i = 0; i < people.length; i++) render(i);
    setReady(true);
    targets.forEach((t, i) => {
      window.setTimeout(() => {
        const b = bodies.current[i];
        if (!b) return;
        b.z = ++zTop.current;
        throwTo(i, t.x, t.y, t.a + (Math.random() - 0.5) * 0.4);
        b.va += (Math.random() - 0.5) * 3;
        window.setTimeout(() => {
          b.liftT = 0;
          b.awake = true;
          wake();
        }, 260);
        if (i % 2 === 0) play("whoosh", 0.25, 0.35);
      }, 140 + i * 85);
    });
  }, [computeLayout, gridTargets, people, render, throwTo, wake]);

  // static layout for reduced motion; otherwise deal when the desk is seen
  useEffect(() => {
    const el = desk.current;
    if (!el) return;
    if (reduce) {
      const targets = gridTargets(false);
      bodies.current = targets.map((t, i) => ({
        ...t,
        vx: 0,
        vy: 0,
        va: 0,
        lift: 0,
        liftT: 0,
        flip: 0,
        flipV: 0,
        flipT: 0,
        z: 10 + i,
        drag: false,
        gx: 0,
        gy: 0,
        scripted: false,
        awake: false,
        landed: true,
      }));
      bodies.current.forEach((_, i) => render(i));
      setReady(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        inView.current = e.isIntersecting;
        if (e.isIntersecting && gateOpen) {
          if (!dealt.current && e.intersectionRatio > 0.15) deal();
          wake();
        }
      },
      { threshold: [0, 0.15, 0.4] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [deal, gateOpen, gridTargets, reduce, render, wake]);

  // ?b=<id> — open a graduate's personal card
  useEffect(() => {
    if (!gateOpen) return;
    const id = new URLSearchParams(window.location.search).get("b");
    if (!id) return;
    const i = people.findIndex((p) => p.id === id);
    if (i < 0) return;
    const t = window.setTimeout(() => {
      scrollToEl(desk.current, -80);
      window.setTimeout(() => setModal(i), 1400);
    }, 600);
    return () => window.clearTimeout(t);
  }, [gateOpen, people]);

  /* ---------------- input ---------------- */

  const toDesk = (cx: number, cy: number) => {
    const r = desk.current!.getBoundingClientRect();
    return { x: cx - r.left, y: cy - r.top };
  };

  const grab = (i: number, cx: number, cy: number) => {
    const b = bodies.current[i];
    if (!b) return;
    const p = toDesk(cx, cy);
    ptr.current = p;
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    const ca = Math.cos(-b.a);
    const sa = Math.sin(-b.a);
    b.gx = dx * ca - dy * sa;
    b.gy = dx * sa + dy * ca;
    b.drag = true;
    b.scripted = false;
    b.liftT = 1;
    b.awake = true;
    b.z = ++zTop.current;
    wake();
  };

  const release = (i: number) => {
    const b = bodies.current[i];
    if (!b || !b.drag) return;
    b.drag = false;
    b.liftT = 0;
    b.awake = true;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 500) play("whoosh", Math.min(0.6, sp / 3000), 0.4);
    wake();
  };

  const flip = (i: number) => {
    const b = bodies.current[i];
    if (!b) return;
    b.flipT = b.flipT > 0.5 ? 0 : 1;
    b.flipV += b.flipT ? 1.5 : -1.5;
    b.z = ++zTop.current;
    b.awake = true;
    buzz(10);
    wake();
  };

  const onPointerDown = (e: React.PointerEvent, i: number) => {
    if (reduce) return;
    if (e.pointerType === "mouse") {
      if (e.button !== 0) return;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      mouse.current = { i, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false };
      grab(i, e.clientX, e.clientY);
      return;
    }
    // touch / pen: lift after a short hold, or immediately on a sideways flick
    const id = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const timer = window.setTimeout(() => {
      const t = touch.current;
      if (!t || t.id !== id || t.moved) return;
      t.active = true;
      buzz(15);
      grab(i, startX, startY);
    }, 190);
    touch.current = { id, i, sx: startX, sy: startY, t: performance.now(), timer, active: false, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = toDesk(e.clientX, e.clientY);
    if (mouse.current) {
      if (Math.hypot(e.clientX - mouse.current.sx, e.clientY - mouse.current.sy) > 5) mouse.current.moved = true;
      ptr.current = p;
      return;
    }
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    const dx = e.clientX - t.sx;
    const dy = e.clientY - t.sy;
    if (!t.active) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        window.clearTimeout(t.timer);
        t.active = true;
        t.moved = true;
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        grab(t.i, t.sx, t.sy);
      } else if (Math.hypot(dx, dy) > 8) {
        t.moved = true;
        window.clearTimeout(t.timer);
      }
    } else {
      t.moved = t.moved || Math.hypot(dx, dy) > 8;
      ptr.current = p;
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (mouse.current) {
      const m = mouse.current;
      mouse.current = null;
      release(m.i);
      if (!m.moved && performance.now() - m.t < 320) flip(m.i);
      return;
    }
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    window.clearTimeout(t.timer);
    touch.current = null;
    if (t.active) release(t.i);
    if (!t.moved && performance.now() - t.t < 320) flip(t.i);
  };

  // while a finger is dragging a card, the page must not scroll
  useEffect(() => {
    const el = desk.current;
    if (!el) return;
    const block = (e: TouchEvent) => {
      if (touch.current?.active) e.preventDefault();
    };
    el.addEventListener("touchmove", block, { passive: false });
    return () => el.removeEventListener("touchmove", block);
  }, []);

  /* ---------------- buttons ---------------- */

  const arrange = () => {
    const targets = gridTargets(false);
    targets.forEach((t, i) =>
      window.setTimeout(() => {
        const b = bodies.current[i];
        if (!b) return;
        b.flipT = 0;
        throwTo(i, t.x, t.y, t.a);
      }, i * 35),
    );
    play("whoosh", 0.4, 0.8);
  };
  const scatter = () => {
    const targets = gridTargets(true);
    targets.forEach((t, i) =>
      window.setTimeout(() => {
        const b = bodies.current[i];
        if (!b) return;
        b.z = ++zTop.current;
        throwTo(i, t.x, t.y, t.a + (Math.random() - 0.5));
      }, i * 25),
    );
    play("whoosh", 0.6, 0.9);
  };
  const flipAll = () => {
    const anyFront = bodies.current.some((b) => b.flipT < 0.5);
    bodies.current.forEach((b, i) =>
      window.setTimeout(() => {
        b.flipT = anyFront ? 1 : 0;
        b.awake = true;
        wake();
      }, i * 45),
    );
  };

  if (!people.length) return null;
  const w = layout.card;

  return (
    <section id="stol" data-chapter="Sinf stoli" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <Reveal>
          <SectionLabel count={`${people.length} bitiruvchi`}>Sinf stoli</SectionLabel>
          <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <h2 className="max-w-xl font-serif text-[clamp(2rem,4.4vw,3.2rem)] font-light leading-[1.04]">
              Suratlarni qo‘lingizga
              <span className="italic" style={{ color: "var(--v-accent)" }}>
                {" "}
                oling.
              </span>
            </h2>
            <p className="max-w-xs text-[13px] leading-relaxed" style={{ color: "var(--v-muted)" }}>
              {fine
                ? "Suratni ushlab otib yuboring, bir marta bosing — orqasida yozilgan so‘zni o‘qing. Ikki marta bosing — kattaroq."
                : "Bosib turing va suring yoki yonga silkiting. Bir marta bosing — orqasini o‘qing."}
            </p>
          </div>
        </Reveal>
      </div>

      <div className="mx-auto mt-8 max-w-7xl px-2 sm:px-6">
        <div
          ref={desk}
          className="desk relative w-full touch-pan-y overflow-hidden rounded-[10px]"
          style={{ height: layout.h }}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <DeskProps />
          {people.map((p, i) => (
            <div
              key={p.id}
              ref={(el) => {
                cards.current[i] = el;
              }}
              className="desk-card absolute left-0 top-0 [perspective:900px]"
              style={{
                width: w,
                height: w * RATIO,
                opacity: ready ? 1 : 0,
                touchAction: "pan-y",
              }}
              onPointerDown={(e) => onPointerDown(e, i)}
              onDoubleClick={() => setModal(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  flip(i);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`${p.name} — suratni ag‘darish`}
            >
              <div
                ref={(el) => {
                  inners.current[i] = el;
                }}
                className="relative size-full [transform-style:preserve-3d]"
              >
                <CardFront person={p} />
                <CardBack person={p} index={i} onOpen={() => setModal(i)} />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <DeskBtn onClick={arrange}>
            <LayoutGrid className="size-3.5" /> Tartiblash
          </DeskBtn>
          <DeskBtn onClick={scatter}>
            <Shuffle className="size-3.5" /> Sochib yuborish
          </DeskBtn>
          <DeskBtn onClick={flipAll}>
            <FlipHorizontal2 className="size-3.5" /> Hammasini ag‘darish
          </DeskBtn>
        </div>
      </div>

      <PersonModal people={people} index={modal} onClose={() => setModal(null)} onIndex={setModal} />
    </section>
  );
}

function CardFront({ person }: { person: Person }) {
  return (
    <div
      className="absolute inset-0 flex flex-col p-[6%] pb-0 [backface-visibility:hidden]"
      style={{ background: "#fbf8f0" }}
    >
      <PersonPhoto person={person} className="aspect-[4/5]" />
      <p className="mt-[5%] truncate text-center font-hand text-[clamp(0.95rem,1.6vw,1.45rem)] leading-none text-neutral-800">
        {person.name}
      </p>
      {person.role && (
        <p className="mt-[3%] truncate text-center text-[clamp(7px,0.7vw,9.5px)] uppercase tracking-[0.14em] text-neutral-500">
          {person.role}
        </p>
      )}
    </div>
  );
}

function CardBack({ person, index, onOpen }: { person: Person; index: number; onOpen: () => void }) {
  const first = person.name.split(" ")[0];
  return (
    <div
      className="card-back absolute inset-0 flex flex-col overflow-hidden p-[8%] [backface-visibility:hidden] [transform:rotateY(180deg)]"
    >
      <span className="text-[clamp(8px,0.75vw,10px)] uppercase tracking-[0.2em] text-[#7a6a58]">
        № {String(index + 1).padStart(2, "0")}
      </span>
      <p className="mt-[6%] line-clamp-6 font-hand text-[clamp(0.85rem,1.35vw,1.25rem)] leading-[1.2] text-[#1f3f8f]">
        {person.quote ? `“${person.quote}”` : "Bu yerga yozishga ulgurmadim…"}
      </p>
      {person.role && (
        <p className="mt-auto font-hand text-[clamp(0.8rem,1.2vw,1.1rem)] leading-tight text-[#2d241b]">
          Orzum: {person.role.replace(/^Kelajakda\s+/i, "")}
        </p>
      )}
      <div className="mt-[4%] flex items-end justify-between">
        <span className="-rotate-6 font-hand text-[clamp(1rem,1.6vw,1.5rem)] leading-none text-[#1f3f8f]">— {first}</span>
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
          className="rounded-full border border-[#7a6a58]/40 px-2 py-0.5 text-[clamp(8px,0.75vw,10px)] text-[#5a4a3a] hover:bg-[#2d241b] hover:text-white"
        >
          kattaroq
        </button>
      </div>
    </div>
  );
}

function DeskBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[12px] transition-colors hover:bg-[var(--v-accent)] hover:text-[var(--v-bg)]"
      style={{ borderColor: "var(--v-line)", color: "var(--v-ink)" }}
    >
      {children}
    </button>
  );
}

/** pencil, eraser and an old ink stain lying on the desk */
function DeskProps() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <svg viewBox="0 0 260 30" className="absolute bottom-[6%] right-[4%] w-[clamp(120px,18%,240px)] rotate-[-18deg] drop-shadow-[0_6px_4px_rgba(0,0,0,0.35)]">
        <rect x="30" y="7" width="190" height="16" fill="#f2b632" />
        <rect x="30" y="7" width="190" height="5" fill="#f7cd5d" />
        <rect x="30" y="18" width="190" height="5" fill="#d99a1c" />
        <path d="M30 7 L6 15 L30 23 Z" fill="#f1d2a4" />
        <path d="M12 13 L6 15 L12 17 Z" fill="#333" />
        <rect x="220" y="6" width="16" height="18" fill="#b9b9b9" />
        <rect x="236" y="6" width="18" height="18" rx="3" fill="#f08a9c" />
      </svg>
      <div className="absolute left-[5%] top-[8%] h-[34px] w-[60px] rotate-[14deg] rounded-[4px] bg-gradient-to-b from-[#f3f0ea] to-[#d8d2c6] shadow-[0_5px_6px_rgba(0,0,0,0.35)]">
        <div className="absolute inset-x-0 bottom-0 h-1/2 rounded-b-[4px] bg-[#4a86c5]" />
      </div>
      <div className="absolute bottom-[12%] left-[8%] size-[90px] rounded-full opacity-25 [background:radial-gradient(circle,transparent_52%,#1d2e5c_54%,transparent_62%)]" />
    </div>
  );
}
