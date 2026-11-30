import {
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarClock,
  Film,
  Frame,
  GraduationCap,
  Hand,
  Heart,
  Lightbulb,
  Mail,
  PenLine,
  Send,
} from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/ui/Reveal";

const DEMO = "/v/11-a-2026";

const CHAPTERS = [
  { icon: Bell, name: "Qo‘ng‘iroq", hash: "", text: "Sahifa so‘nggi qo‘ng‘iroq bilan ochiladi. Uni silkiting — haqiqiy tovush bilan jaranglaydi." },
  { icon: PenLine, name: "Doska", hash: "doska", text: "Sinf nomi doskaga bo‘r bilan harfma-harf yoziladi. Mehmonlar ham doskaga imzo qoldiradi." },
  { icon: BookOpen, name: "3D albom", hash: "albom", text: "Burchagidan tortib varaqlanadigan haqiqiy kitob. Har bir bitiruvchiga alohida sahifa." },
  { icon: Mail, name: "Muhrlangan xat", hash: "xat", text: "Ustozning maktubi surg‘uch muhr bilan yopilgan. Muhrni sindiring — xat ochiladi." },
  { icon: Hand, name: "Sinf stoli", hash: "stol", text: "Polaroidlar stol ustida. Ularni qo‘lga oling, oting, orqasini o‘girib o‘qing." },
  { icon: Heart, name: "Ustozlar", hash: "ustozlar", text: "Oltin oval ramkalar — klassik vinetka ruhida. Har bir ustozga “rahmat”." },
  { icon: Lightbulb, name: "Qorong‘i xona", hash: "xotiralar", text: "Ipga osilgan suratlar shamolda tebranadi. Qizil chiroqni o‘chirib, yorug‘ini yoqing." },
  { icon: Film, name: "Kino lentasi", hash: "yillar", text: "1-sinfdan bitiruvgacha — proyektor yorug‘ida aylanadigan yillar lentasi." },
  { icon: Frame, name: "Klassik vinetka", hash: "vinetka", text: "Hamma bir varaqda. A4, 300 dpi — fotosalonda chop etishga tayyor." },
  { icon: Send, name: "Tilaklar devori", hash: "tilaklar", text: "Tilak qog‘oz samolyotga aylanib, probka taxtaga uchib boradi." },
  { icon: CalendarClock, name: "Uchrashuv", hash: "uchrashuv", text: "10 yillik uchrashuvgacha sanab turadigan vokzal tablosi va kalendar eslatmasi." },
  { icon: GraduationCap, name: "Final", hash: "final", text: "Bitirdik! Qalpoqlarni osmonga oting — ular haqiqiy fizika bilan tushadi." },
];

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

export function Experience() {
  return (
    <section id="tajriba" className="relative py-24 sm:py-32">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-24 h-[420px] w-[80%] -translate-x-1/2 rounded-full bg-gold/10 blur-[120px]"
      />
      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <div className="flex items-center gap-3">
              <span className="eyebrow text-gold">Tajriba</span>
              <span className="h-px w-12 bg-gold/40" />
              <span className="text-[10px] uppercase tracking-[0.24em] text-ivory-dim/40">12 bob</span>
            </div>
            <h2 className="mt-6 max-w-3xl font-serif text-[clamp(2.2rem,4.8vw,3.9rem)] font-light leading-[1.02] text-ivory">
              Bu oddiy sayt emas.
              <span className="block italic text-gold">Bu — varaqlanadigan xotira.</span>
            </h2>
          </div>
          <p className="max-w-md text-[14.5px] leading-relaxed text-ivory-dim/70">
            Har bir vinetka 12 bobdan iborat sahna. Hamma narsani qo‘l bilan ushlab ko‘rish mumkin —
            ovoz, fizika va animatsiyalar telefonda ham ishlaydi.
          </p>
        </Reveal>

        <div className="mt-14 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {CHAPTERS.map((c, i) => {
            const Icon = c.icon;
            return (
              <Reveal key={c.name} delay={(i % 3) * 0.06} y={18}>
                <Link
                  href={c.hash ? `${DEMO}#${c.hash}` : DEMO}
                  className="group relative flex h-full gap-4 overflow-hidden rounded-sm border border-white/10 bg-white/[0.02] p-5 transition-all duration-500 hover:-translate-y-1 hover:border-gold/40 hover:bg-gold/[0.05] sm:p-6"
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-full border border-gold/30 text-gold transition-transform duration-500 group-hover:rotate-[-12deg] group-hover:scale-110">
                    <Icon className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-2">
                      <span className="font-serif text-sm italic text-ivory-dim/40">{ROMAN[i]}.</span>
                      <span className="font-serif text-[1.45rem] leading-tight text-ivory">{c.name}</span>
                    </span>
                    <span className="mt-1.5 block text-[13px] leading-relaxed text-ivory-dim/65">{c.text}</span>
                  </span>
                  <ArrowUpRight className="absolute right-4 top-4 size-4 text-ivory-dim/30 transition-all duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-gold" />
                </Link>
              </Reveal>
            );
          })}
        </div>

        <Reveal className="mt-12 flex justify-center">
          <Link
            href={DEMO}
            className="group inline-flex items-center gap-3 rounded-full bg-gold px-8 py-4 text-[13px] font-semibold tracking-wide text-ink transition-all duration-500 hover:bg-[#ecd39c] hover:shadow-[0_10px_40px_-8px_rgba(217,185,123,0.55)]"
          >
            <Bell className="size-4 transition-transform duration-500 group-hover:rotate-[18deg]" />
            Qo‘ng‘iroqni chalib ko‘ring — namunani ochish
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
