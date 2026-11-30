# Konsepsiya: “So‘nggi qo‘ng‘iroq”

## G‘oya

Bitiruvchi o‘z vinetkasini ochganda **sayt emas, o‘sha kunni** qayta yashashi
kerak. Shuning uchun vinetka — maktabning so‘nggi kuni kabi tuzilgan hikoya:
qo‘ng‘iroq chalinadi, doskaga sana yoziladi, albom varaqlanadi, ustoz xat
qoldiradi, suratlar qo‘ldan-qo‘lga o‘tadi, oxirida qalpoqlar osmonga otiladi.

Uch tamoyil:

1. **Hamma narsa qo‘lda ushlanadi.** Har bir bobda bitta jismoniy harakat bor:
   silkitish, yozish, varaqlash, sindirish, otish, tortish. Odam tomosha
   qilmaydi — qatnashadi. Shu “o‘ynab ko‘rish” odamni saytda ushlab qoladi va
   havolani boshqalarga yuborishga undaydi.
2. **Haqiqiy fizika, soxta emas.** Animatsiyalar oldindan yozilgan
   “timeline” emas — mayatnik, prujina, ishqalanish, to‘qnashuv tenglamalari.
   Shuning uchun har safar boshqacha, har safar “tirik”.
3. **Nostalgiya detallarda.** Katak daftar, bo‘r changi, qizil lenta,
   oq bantiklar, surg‘uch muhr, kino plyonka teshiklari, vokzal tablosi,
   fotolaboratoriyaning qizil chirog‘i — har biri o‘sha davr hissini qaytaradi.

## Boblar va ular nimani sotadi

| Bob | Hissiyot | Sotuvdagi dalil |
| --- | --- | --- |
| Qo‘ng‘iroq | “Boshlandi!” — tantanali kirish | Birinchi 5 soniyada “vau”. Ovoz bilan. |
| Doska | Sinf xonasiga qaytish | Mehmonlar ham yozadi — interaktiv |
| 3D albom | Qo‘lda ushlagan kitob | Har bir bitiruvchiga o‘z sahifasi |
| Muhrlangan xat | Shaxsiy, maxfiy, qadrli | Ustozlarni ham jalb qiladi |
| Sinf stoli | O‘yin, kulgi | Eng ko‘p vaqt o‘tkaziladigan bob |
| Ustozlar | Minnatdorchilik | Ota-onalar uchun muhim |
| Qorong‘i xona | Eski suratlar sehri | Cheksiz galereya, video |
| Yillar lentasi | 11 yillik yo‘l | Hikoya qilish |
| Klassik vinetka | An’ana | **Chop etiladigan bonus** — qo‘shimcha savdo |
| Tilaklar devori | Do‘stlik | Har bir mehmon iz qoldiradi |
| Uchrashuv | Kelajak | 10 yil davomida qaytib keladigan sabab |
| Final | Bayram | Esda qoladigan yakun, ulashish tugmasi |

## Virallik mexanikasi

- **Shaxsiy havola** (`?b=<id>`): har bir bitiruvchi faqat o‘z kartochkasini
  ulashadi — Instagram/Telegram’da 25–30 marta tarqaladi.
- **Kalendar eslatmasi**: uchrashuvdan bir hafta oldin hamma telefoniga
  xabar keladi — vinetka 10 yil o‘tib yana ochiladi.
- **Klassik vinetka PNG/JPG**: devorga osiladi, “bu qayerdan?” degan savol tug‘diradi.

## Uslublar — kelajakdagi to‘plamlar

Har bir uslub = ranglar + rasm filtri + doska/stol materiali + atmosfera.
Keyingi g‘oyalar (shu tizimga 1 obyekt bilan qo‘shiladi):

- **Ko‘klam** — o‘rik gullari, yashil doska, yorug‘ ertalab
- **Bahor bayrami / Navro‘z** — sumalak rangi, atlas naqshlari
- **Kosmos** — yulduz turkumlari bitiruvchilar ismlaridan yasaladi
- **Retro 90-lar** — VHS shovqini, kassetali magnitofon musiqa tugmasi
- **Maktab brendi** — maktab logosi, rangi va gerbi bilan (Maktab tarifi)

## Texnik tamoyillar

- Har bir og‘ir bob faqat ko‘rinishga yaqinlashganda ishga tushadi va
  ko‘rinmaganda to‘xtaydi (IntersectionObserver).
- three.js alohida chunk — sahifa birinchi yuklanishida yo‘q.
- 4× sekinlashtirilgan protsessorda ham barcha boblar ~60 fps (o‘lchangan).
- Ovoz faqat foydalanuvchi qo‘ng‘iroqni chalgandan keyin yoqiladi; har doim
  o‘chirib qo‘yish mumkin, tanlov eslab qolinadi.
- `prefers-reduced-motion` uchun to‘liq statik variant bor.
