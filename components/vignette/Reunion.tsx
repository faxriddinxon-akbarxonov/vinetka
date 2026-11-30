"use client";

import { CalendarPlus, MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { play } from "@/lib/sound";
import type { Vignette } from "@/lib/types";
import { SectionLabel } from "./shared";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
}

/** Uchrashuv — a split-flap board counting down to the class reunion. */
export function Reunion({ v }: { v: Vignette }) {
  const r = v.reunion;
  const target = r ? Date.parse(r.date) : NaN;
  const [now, setNow] = useState<number | null>(null);
  const [spin, setSpin] = useState<string | null>(null);
  const seen = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // the board "searches" through random digits before settling, like at a station
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || seen.current) return;
        seen.current = true;
        let k = 0;
        const iv = window.setInterval(() => {
          k += 1;
          setSpin(Array.from({ length: 10 }, () => String(Math.floor(Math.random() * 10))).join(""));
          play("flap", 0.6);
          if (k > 16) {
            window.clearInterval(iv);
            setSpin(null);
          }
        }, 70);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (!r || Number.isNaN(target)) return null;
  const past = now !== null && now >= target;
  const p = parts(now === null ? 0 : target - now);
  const digits = spin ?? `${String(Math.min(9999, p.d)).padStart(4, "0")}${String(p.h).padStart(2, "0")}${String(p.m).padStart(2, "0")}${String(p.s).padStart(2, "0")}`;
  const groups: [string, string][] = [
    [digits.slice(0, 4), "kun"],
    [digits.slice(4, 6), "soat"],
    [digits.slice(6, 8), "daqiqa"],
    [digits.slice(8, 10), "soniya"],
  ];

  const date = new Date(target);
  const dateLabel = `${date.getDate()}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()} · ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

  const addToCalendar = () => {
    const pad = (n: number) => String(n).padStart(2, "0");
    const fmt = (d: Date) =>
      `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    const end = new Date(target + 3 * 3600 * 1000);
    const esc = (t: string) => t.replace(/[,;\\]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Vinetka//Uchrashuv//UZ",
      "BEGIN:VEVENT",
      `UID:${v.slug}-reunion@vinetka`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(date)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${esc(r.title || `${v.className} uchrashuvi`)}`,
      r.place ? `LOCATION:${esc(r.place)}` : "",
      `DESCRIPTION:${esc(`${v.overline || v.school} · ${v.className} · ${v.graduationYear}`)}`,
      "BEGIN:VALARM",
      "TRIGGER:-P7D",
      "ACTION:DISPLAY",
      "DESCRIPTION:Bir haftadan keyin sinf uchrashuvi!",
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .filter(Boolean)
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${v.slug}-uchrashuv.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    play("click", 0.6);
  };

  return (
    <section id="uchrashuv" data-chapter="Uchrashuv" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-5xl px-5 text-center sm:px-8">
        <Reveal>
          <div className="mx-auto max-w-md">
            <SectionLabel>Uchrashuv</SectionLabel>
          </div>
          <h2 className="mx-auto mt-6 max-w-2xl font-serif text-[clamp(2rem,4.6vw,3.4rem)] font-light leading-[1.05]">
            Yillar o‘tib, yana shu yerda
            <span className="block italic" style={{ color: "var(--v-accent)" }}>
              uchrashamiz.
            </span>
          </h2>
          {r.title && (
            <p className="mt-4 text-[12px] uppercase tracking-[0.3em]" style={{ color: "var(--v-muted)" }}>
              {r.title}
            </p>
          )}
        </Reveal>

        <div
          ref={box}
          className="flap-board mx-auto mt-10 inline-flex flex-wrap items-start justify-center gap-x-2.5 gap-y-6 rounded-[14px] px-3 py-5 sm:gap-x-7 sm:px-8 sm:py-8"
          aria-live="off"
          aria-label={past ? "Uchrashuv vaqti keldi" : `${p.d} kun ${p.h} soat ${p.m} daqiqa qoldi`}
        >
          {groups.map(([g, label]) => (
            <div key={label} className="flex flex-col items-center gap-2">
              <div className="flex gap-[3px] sm:gap-1.5">
                {g.split("").map((ch, i) => (
                  <Flap key={i} value={ch} />
                ))}
              </div>
              <span className="text-[10px] uppercase tracking-[0.28em] text-[#f4e6c8]/55">{label}</span>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-col items-center gap-4">
          <p className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-serif text-lg" style={{ color: "var(--v-ink)" }}>
            <span>{dateLabel}</span>
            {r.place && (
              <>
                <span className="opacity-40">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4" style={{ color: "var(--v-accent)" }} /> {r.place}
                </span>
              </>
            )}
          </p>
          {past ? (
            <p className="font-hand text-3xl" style={{ color: "var(--v-accent)" }}>
              Vaqt keldi — hammani kutyapmiz!
            </p>
          ) : (
            <button
              type="button"
              onClick={addToCalendar}
              className="v-btn inline-flex items-center gap-2.5 rounded-full px-6 py-3 text-[13px] font-semibold transition-opacity hover:opacity-90"
            >
              <CalendarPlus className="size-4" /> Kalendarga qo‘shish
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

/** one split-flap character */
function Flap({ value }: { value: string }) {
  const [state, setState] = useState({ cur: value, prev: value, n: 0 });
  useEffect(() => {
    setState((s) => (s.cur === value ? s : { cur: value, prev: s.cur, n: s.n + 1 }));
  }, [value]);
  const { cur, prev, n } = state;
  return (
    <span className="flap" aria-hidden>
      <span className="flap-half flap-top">
        <span>{cur}</span>
      </span>
      <span className="flap-half flap-bottom">
        <span>{prev}</span>
      </span>
      {n > 0 && (
        <>
          <span key={`t${n}`} className="flap-half flap-top flap-fold-top">
            <span>{prev}</span>
          </span>
          <span key={`b${n}`} className="flap-half flap-bottom flap-fold-bottom">
            <span>{cur}</span>
          </span>
        </>
      )}
    </span>
  );
}
