# Vinetka

> Maktab bitiruvchilari uchun interaktiv onlayn vinetka.
> Oddiy sayt emas — **so‘nggi qo‘ng‘iroq bilan ochiladigan, varaqlanadigan xotira.**

Har bir vinetka 12 bobdan iborat sahna. Sahifa qo‘ng‘iroq chalinishi bilan
ochiladi, sinf nomi doskaga bo‘r bilan yoziladi, 3D albom burchagidan tortib
varaqlanadi, ustozning xati surg‘uch muhr bilan yopilgan, suratlar stol ustida —
ularni qo‘l bilan otish mumkin. Oxirida qalpoqlar osmonga otiladi.
Hammasi telefon, planshet va kompyuterda ishlaydi.

Konsepsiya va har bir bobning tafsiloti: [`docs/CONCEPT.md`](docs/CONCEPT.md).

**Shu repozitoriy — biz sotadigan asosiy shablon.** Har bir mijoz uchun faqat
kontent (`JSON`) va uslub o‘zgaradi; tajriba va mantiq bir xil. Yangi vinetka
tayyorlash 15–30 daqiqa ish.

---

## Tez boshlash

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm start          # production server

npm run lint       # ESLint
npm run typecheck  # TypeScript
```

Node.js 20.9+ (22 tavsiya etiladi).

Dev server ishlab turganda production build’ni alohida papkaga chiqarish mumkin:
`NEXT_DIST_DIR=.next-build npx next build` (`.next` ga tegmaydi).

## Sahifalar

| Manzil | Tavsif |
| --- | --- |
| `/` | Landing: hero, 12 bobli tajriba, namunalar, dizaynlar, narxlar, FAQ |
| `/v/11-a-2026` | To‘liq namuna vinetka (**Oltin kun** uslubi) |
| `/v/9-b-2025` | Ikkinchi namuna (**Yulduzlar** uslubi) |
| `/v/[slug]` | Har qanday mijoz vinetkasi — `content/vignettes/<slug>.json` dan |
| `/v/[slug]#stol` | To‘g‘ridan-to‘g‘ri bobga o‘tish (qo‘ng‘iroqdan keyin) |
| `/v/[slug]?b=<id>` | Bitiruvchining **shaxsiy havolasi** — uning kartochkasi ochiladi |
| `/yaratish` | Konstruktor: 4 qadam, jonli ko‘rinish, avtosaqlash, JSON eksport |
| `/v/preview` | Konstruktordagi qoralamani to‘liq ko‘rish (`noindex`) |

## 12 bob

| # | Bob | Komponent | Nima bo‘ladi |
| --- | --- | --- | --- |
| I | Qo‘ng‘iroq | `BellGate` | Qo‘ng‘iroq mayatnik fizikasi bilan tebranadi, til devorga urilganda zarba kuchiga qarab sintez qilingan ovoz jaranglaydi. Telefonni silkitib ham chalinadi (Android). |
| II | Doska | `Chalkboard` | Sinf nomi bo‘r bilan harfma-harf yoziladi, uchidan bo‘r changi to‘kiladi. Mehmon doskaga rangli bo‘rlar bilan yozadi, latta bilan o‘chiradi. |
| III | 3D albom | `Album` + `book/*` | three.js kitob: sahifa burchagidan tortilsa diagonal egiladi, prujina va impuls bilan varaqlanadi, o‘rta chiziq soyasi, ochilganda qattiq muqova. Telefonda bitta sahifali rejim. |
| IV | Muhrlangan xat | `SealedLetter` | Surg‘uch muhr 6 bo‘lakka sinib, gravitatsiya bilan tushadi; qopqoq ochiladi, xat chiqib, ochiladi; so‘zlar scroll bilan siyohdek paydo bo‘ladi. |
| V | Sinf stoli | `ClassDesk` | Har bir polaroid — qattiq jism: ushlagan nuqtangizdan prujina bilan tortiladi (aylanadi), otilsa ishqalanish bilan to‘xtaydi, tez kartochka boshqalarini urib yuboradi. Bosilsa ag‘dariladi — orqasida yozuv. |
| VI | Ustozlar | `Teachers` | Oltin oval ramkalar o‘zini chizadi, portret “chiqib keladi”, “Rahmat” yuraklari. |
| VII | Qorong‘i xona | `Darkroom` | Ipga qisqich bilan osilgan suratlar — mayatniklar: scroll tezligi shamol, kursor ularni turtadi. Qizil laboratoriya chirog‘i, ipli kalit bilan lampa miltillab yonadi. |
| VIII | Yillar lentasi | `Timeline` | Bo‘lim qotadi, kino plyonkasi suriladi; proyektor yorug‘idagi kadr yorqin, yil hisoblagichi g‘ildirakdek aylanadi. |
| IX | Klassik vinetka | `VinetkaSheet` + `sheet/drawSheet` | Barcha bitiruvchi oltin ovallarda bir varaqda yig‘iladi; **A4, 300 dpi JPG** yuklab olish. |
| X | Tilaklar devori | `Guestbook` | Tilak qog‘oz samolyotga aylanib probka taxtaga uchadi va mixlanadi. |
| XI | Uchrashuv | `Reunion` | Vokzal tablosi (split-flap) uchrashuvgacha sanaydi; **.ics** kalendar fayli (1 hafta oldin eslatma). |
| XII | Final | `Finale` | Qalpoqlar osmonga otiladi: 3D aylanish, verlet-arqon popuk, pol va bir-biri bilan to‘qnashuv, konfetti. |

Umumiy qatlamlar: `Atmosphere` (har uslubning zarrachalari), `SmoothScroll`
(Lenis), `ChapterNav` (Mundarija + yon rels), `VignetteBar` (ovoz, mundarija,
ulashish), `lib/sound.ts` (WebAudio sintez — fayl yo‘q), `lib/avatar.ts`
(rasm yo‘q odamlar uchun chizilgan portret).

`prefers-reduced-motion` yoqilgan bo‘lsa qo‘ng‘iroq o‘tkazib yuboriladi,
albom oddiy sahifalar, stol tartibli to‘r, lenta gorizontal ro‘yxat bo‘ladi —
kontent to‘liq, faqat harakat yo‘q. WebGL ishlamasa albom 2D ko‘rinishga o‘tadi.

## Vinetka JSON tuzilishi

`content/vignettes/<slug>.json` — bitta vinetka:

| Maydon | Izoh |
| --- | --- |
| `slug` | Havola nomi: faqat `a-z`, `0-9`, `-` |
| `theme` | `oltin` \| `tong` \| `yulduz` \| `shaftoli` \| `albom` |
| `school`, `overline`, `className`, `graduationYear`, `motto` | Asosiy matnlar |
| `lastBellDate` | Doskaga yoziladigan sana, masalan `"25-may"` |
| `coverImage`, `coverPosition` | Sinf rasmi (doskadagi polaroid, albom titul sahifasi) |
| `letter` | Sinf rahbari xati: `title`, `text`, `signature`, `role`, `photo?` |
| `graduates[]` | `{ id, name, role, quote, photo?, look? }` |
| `teachers[]` | `{ id, name, role, quote, photo?, look? }` |
| `memories[]` | `{ type: "photo" \| "video", src, poster?, title?, caption?, date?, ratio? }` |
| `timeline[]` | `{ id, year, title, text?, photo? }` |
| `wishes[]` | Boshlang‘ich tilaklar |
| `reunion` | `{ date: "2036-05-25T18:00", title?, place? }` — bo‘lmasa bob chiqmaydi |
| `closing`, `contact`, `audioUrl` | Yakun matni, aloqa, fon musiqasi |

`look` — rasm hali yo‘q odam uchun chizilgan portret:
`{ hair: 0–6, skin: 0–4, hairColor: 0–3, outfit: 0–2, glasses }`
(soch: qisqa, yon tarash, uzun, oq bantik, jingalak, tugun, ro‘mol).
Konstruktorda bu tanlov tugmalar bilan qilinadi.

To‘ldirilmagan maydonlar xavfsiz — `lib/normalize.ts` bo‘sh ro‘yxatlarni
tashlab yuboradi, sahifa buzilmaydi.

## Dizayn uslublari

Ranglar va atmosfera `lib/themes.ts` da:

| ID | Nomi | Atmosfera | Kayfiyat |
| --- | --- | --- | --- |
| `oltin` | Oltin kun | oltin chang zarralari | Kechki iliq yorug‘lik — asosiy |
| `tong` | Tong | yorug‘lik nurlari | Yorug‘, bosma albom |
| `yulduz` | Yulduzlar | yulduzli osmon, uchar yulduzlar | Tungi, kinematik |
| `shaftoli` | Shaftoli | to‘kilayotgan gul barglari | Issiq, samimiy |
| `albom` | Eski albom | eski kino: dog‘, tirnalish, miltillash | Sepiya, nostalgik |

Yangi uslub: `lib/themes.ts` ga bitta obyekt (12 ta CSS o‘zgaruvchisi:
`--v-bg`, `--v-ink`, `--v-accent`, `--v-photo` (rasm filtri), `--v-paper`,
`--v-board` (doska rangi), `--v-desk` (stol yog‘ochi)…) va `atmosphere` turi,
hamda `lib/types.ts` dagi `ThemeId` ga qiymat. Konstruktor va landing
avtomatik yangilanadi.

## Texnologiyalar

- **Next.js 15** (App Router, Turbopack, SSG) + **React 19** + **TypeScript**
- **three.js** — 3D albom (faqat kerak bo‘lganda yuklanadi, alohida chunk)
- **Framer Motion** — scroll animatsiyalar, sahna o‘tishlari
- **Lenis** — silliq g‘ildirak scroll (sensorli ekranda tabiiy scroll)
- **WebAudio** — barcha tovushlar kodda sintez qilinadi (qo‘ng‘iroq, varaq,
  bo‘r, muhr, qalpoq…), audio fayl va litsenziya kerak emas
- **Canvas 2D** — albom sahifalari, klassik vinetka, qalpoqlar fizikasi, atmosfera
- **Tailwind CSS v4**, fontlar `@fontsource` orqali (Cormorant, Manrope, Caveat)

## Papka tuzilishi

```
app/                       # sahifalar, globals.css (barcha teksturalar)
components/
  site/                    # landing (Experience — 12 bob ko‘rgazmasi)
  vignette/                # vinetka boblari
    book/                  # BookEngine (three.js) + pageArt (sahifa rasmlari)
    sheet/                 # drawSheet (klassik vinetka, chop etish)
  editor/                  # konstruktor
  ui/                      # umumiy UI
content/vignettes/*.json   # mijoz vinetkalari (yagona manba)
lib/
  types.ts, normalize.ts   # ma’lumot modeli
  themes.ts                # 5 uslub + atmosfera
  sound.ts                 # WebAudio sintez
  avatar.ts                # chizilgan portret generatori
  experience.ts            # darvoza holati, scroll qulfi, Lenis, hooklar
docs/                      # konsepsiya, arxitektura, biznes, topshirish
```

## Yangi mijoz vinetkasini qo‘shish

1. `/yaratish` da kontentni to‘ldiring → **JSON yuklab olish**.
2. Faylni `content/vignettes/<slug>.json` sifatida saqlang.
3. `npm run build` (yoki deploy) → vinetka `https://…/v/<slug>` da tayyor.

Batafsil: [`docs/HANDOFF.md`](docs/HANDOFF.md).

## Hozirgi cheklovlar (halol ro‘yxat)

- Konstruktor ma’lumotlari **brauzer xotirasida** (localStorage). Mijozga JSON
  eksport qilinadi. Rasmlar brauzerda siqiladi; katta arxiv uchun URL ishlating.
- Tilaklar, “Rahmat” va doskadagi yozuvlar faqat o‘z brauzerida saqlanadi —
  hamma ko‘rishi uchun server API kerak (`docs/ARCHITECTURE.md`).
- Klassik vinetkani yuklab olish uchun suratlar shu saytda yoki CORS ruxsati bor
  manzilda bo‘lishi kerak (aks holda brauzer canvas’ni eksport qilmaydi).
- Narxlar, telefon va Telegram — `lib/site.ts` dagi **placeholder** qiymatlar.
- To‘lov, autentifikatsiya, admin panel hali yo‘q.

## Deploy

Eng oson yo‘l — **Vercel** (GitHub repozitoriyni ulash kifoya). `npm run build`
statik sahifalarni generatsiya qiladi; `content/` o‘zgarganda qayta deploy kerak.

## Litsenziya / egalik

Shablon va brend — Vinetka jamoasi ichki mahsuloti. Mijozga tayyor vinetka va
kontent topshiriladi; manba kod uchinchi shaxslarga sotilmaydi.
