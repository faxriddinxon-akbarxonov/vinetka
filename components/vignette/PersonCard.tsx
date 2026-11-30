"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Link2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { personImage } from "@/lib/avatar";
import { lockScroll, unlockScroll } from "@/lib/experience";
import type { Person } from "@/lib/types";
import { Tape } from "./shared";

/** Photo of a person, or their illustrated portrait when there is no photo. */
export function PersonPhoto({
  person,
  className = "aspect-[4/5]",
  rounded = "",
}: {
  person: Person;
  className?: string;
  rounded?: string;
}) {
  return (
    <div className={`relative w-full overflow-hidden bg-neutral-300 ${className} ${rounded}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={personImage(person)}
        alt={person.name}
        draggable={false}
        loading="lazy"
        className="absolute inset-0 size-full select-none object-cover"
        style={{ filter: "var(--v-photo)" }}
      />
      <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_40px_rgba(60,40,20,0.3)]" />
    </div>
  );
}

/** Large card with a person's photo, words and a personal share link. */
export function PersonModal({
  people,
  index,
  onClose,
  onIndex,
}: {
  people: Person[];
  index: number | null;
  onClose: () => void;
  onIndex: (i: number) => void;
}) {
  const person = index === null ? null : people[index];
  const [copied, setCopied] = useState(false);

  const go = useCallback(
    (dir: number) => {
      if (index === null) return;
      onIndex((index + dir + people.length) % people.length);
    },
    [index, onIndex, people.length],
  );

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    lockScroll();
    return () => {
      document.removeEventListener("keydown", onKey);
      unlockScroll();
    };
  }, [index, onClose, go]);

  const copyLink = async () => {
    if (!person) return;
    const url = `${window.location.origin}${window.location.pathname}?b=${encodeURIComponent(person.id)}`;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: person.name, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* cancelled */
    }
  };

  return (
    <AnimatePresence>
      {person && index !== null && (
        <motion.div
          key="backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={person.name}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          data-lenis-prevent
          className="fixed inset-0 z-[95] grid place-items-center overflow-y-auto bg-black/75 p-5 backdrop-blur-md"
        >
          <motion.div
            key={person.id}
            initial={{ opacity: 0, y: 40, rotate: -6, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, rotate: -1.5, scale: 1 }}
            exit={{ opacity: 0, y: 20, rotate: 4, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 140, damping: 18 }}
            onClick={(e) => e.stopPropagation()}
            className="relative grid w-full max-w-[min(92vw,780px)] gap-5 p-4 pb-6 shadow-2xl sm:grid-cols-[1fr_1.1fr] sm:gap-7 sm:p-5"
            style={{ background: "var(--v-paper)" }}
          >
            <Tape className="-top-2.5 left-1/2 -translate-x-1/2 rotate-2" />
            <PersonPhoto person={person} className="aspect-[4/5] max-sm:aspect-square" />
            <div className="flex flex-col justify-center text-neutral-800">
              <span className="text-[11px] uppercase tracking-[0.24em] text-neutral-500">
                {String(index + 1).padStart(2, "0")} / {String(people.length).padStart(2, "0")}
              </span>
              <h3 className="mt-2 font-hand text-[2.6rem] leading-none sm:text-5xl">{person.name}</h3>
              {person.role && (
                <p className="mt-2 text-[12px] uppercase tracking-[0.16em]" style={{ color: "var(--v-accent-deep)" }}>
                  {person.role}
                </p>
              )}
              {person.quote && (
                <p
                  className="mt-5 border-l-2 pl-4 font-serif text-xl italic leading-relaxed text-neutral-700"
                  style={{ borderColor: "var(--v-accent)" }}
                >
                  “{person.quote}”
                </p>
              )}
              <div className="mt-7 flex flex-wrap items-center gap-2">
                <ModalBtn label="Oldingi" onClick={() => go(-1)}>
                  <ChevronLeft className="size-4" />
                </ModalBtn>
                <ModalBtn label="Keyingi" onClick={() => go(1)}>
                  <ChevronRight className="size-4" />
                </ModalBtn>
                <button
                  type="button"
                  onClick={copyLink}
                  className="ml-1 inline-flex items-center gap-2 rounded-full border border-neutral-400/60 px-4 py-2 text-[12px] text-neutral-700 transition-colors hover:bg-neutral-900 hover:text-white"
                >
                  {copied ? <Check className="size-3.5" /> : <Link2 className="size-3.5" />}
                  {copied ? "Nusxalandi" : "Shaxsiy havola"}
                </button>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Yopish"
              className="absolute -right-3 -top-3 grid size-9 place-items-center rounded-full bg-neutral-900 text-white shadow-lg transition-transform hover:scale-110"
            >
              <X className="size-4" />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ModalBtn({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="grid size-10 place-items-center rounded-full border border-neutral-400/60 text-neutral-700 transition-colors hover:bg-neutral-900 hover:text-white"
    >
      {children}
    </button>
  );
}
