import type { AvatarLook, Person } from "./types";

/**
 * Illustrated "school photo day" portrait, generated as SVG.
 * Used whenever a graduate or teacher has no photo yet: white shirt,
 * dark uniform and the red graduation sash, on a mottled studio backdrop.
 * Pure string output so it works in the DOM, in <canvas> and on the server.
 */

const SKINS: [string, string][] = [
  ["#f3d4bb", "#dfb193"],
  ["#e9c29f", "#d2a17b"],
  ["#dcaa82", "#bf8a61"],
  ["#c99067", "#a9714b"],
  ["#a8714c", "#875837"],
];
const HAIRS = ["#1b1410", "#33241a", "#4f3423", "#7a4b2a"];
const JACKETS = ["#1f2a44", "#25262b", "#2c3a30", "#3a2430"];
const SCARVES = ["#c9d6e8", "#e8d8c3", "#e7c4c8", "#cfe0d2"];
const BACKDROPS: [string, string][] = [
  ["#a9bdd0", "#566c84"],
  ["#d0bfaa", "#85715d"],
  ["#b2c0a7", "#647260"],
  ["#c9adad", "#856565"],
  ["#bab4d6", "#6c6693"],
];

export const HAIR_STYLES = [
  "Qisqa",
  "Yon tarash",
  "Uzun",
  "Oq bantik",
  "Jingalak",
  "Tugun",
  "Ro‘mol",
] as const;

function hash(seed: string, salt: number) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967295;
}

export function resolveLook(seed: string, look: AvatarLook = {}) {
  const pick = <T,>(arr: readonly T[], salt: number) =>
    arr[Math.floor(hash(seed, salt) * arr.length) % arr.length];
  return {
    hair: look.hair ?? pick([0, 1, 4], 3),
    skin: look.skin ?? Math.floor(hash(seed, 1) * SKINS.length) % SKINS.length,
    hairColor: look.hairColor ?? Math.floor(hash(seed, 2) * 3),
    outfit: look.outfit ?? (hash(seed, 4) > 0.5 ? 1 : 0),
    glasses: look.glasses ?? (Object.keys(look).length ? false : hash(seed, 7) > 0.84),
    jacket: pick(JACKETS, 5),
    backdrop: pick(BACKDROPS, 6),
    scarf: pick(SCARVES, 8),
    smile: hash(seed, 9) > 0.45,
  };
}

export function avatarSvg(seed: string, look: AvatarLook = {}) {
  const L = resolveLook(seed, look);
  const [skin, skinShade] = SKINS[L.skin] ?? SKINS[1];
  const hair = HAIRS[L.hairColor] ?? HAIRS[0];
  const [bgLight, bgDark] = L.backdrop;
  const id = `a${Math.floor(hash(seed, 11) * 1e6)}`;

  const mottles = Array.from({ length: 6 }, (_, i) => {
    const x = Math.round(hash(seed, 20 + i) * 200);
    const y = Math.round(hash(seed, 30 + i) * 160);
    const r = Math.round(30 + hash(seed, 40 + i) * 50);
    const light = i % 2 === 0;
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${light ? "#fff" : "#000"}" opacity="${light ? 0.09 : 0.07}"/>`;
  }).join("");

  const scarf = L.hair === 6;

  // ---- hair: back layer (drawn behind the head) ----
  let hairBack = "";
  if (L.hair === 2 || L.hair === 3) {
    hairBack = `<path d="M58 102 C54 62 78 50 100 50 C122 50 146 62 142 102 L148 ${L.hair === 3 ? 176 : 198} C138 ${L.hair === 3 ? 186 : 208} 124 ${L.hair === 3 ? 182 : 204} 120 ${L.hair === 3 ? 170 : 192} L120 140 L80 140 L80 ${L.hair === 3 ? 170 : 192} C76 ${L.hair === 3 ? 182 : 204} 62 ${L.hair === 3 ? 186 : 208} 52 ${L.hair === 3 ? 176 : 198} Z" fill="${hair}"/>`;
  } else if (L.hair === 5) {
    hairBack = `<circle cx="100" cy="50" r="17" fill="${hair}"/><path d="M90 58 Q100 50 110 58" stroke="#000" stroke-opacity=".25" fill="none" stroke-width="2"/>`;
  } else if (scarf) {
    hairBack = `<path d="M50 112 C48 56 76 38 100 38 C124 38 152 56 150 112 C150 154 138 180 122 196 L78 196 C62 180 50 154 50 112 Z" fill="${L.scarf}"/>
      <path d="M70 176 C84 186 116 186 130 176" stroke="#000" stroke-opacity=".12" stroke-width="3" fill="none"/>`;
  }

  // ---- outfit ----
  let neckwear = "";
  if (L.outfit === 0) {
    neckwear = `<path d="M96 192 L104 192 L102.6 200 L97.4 200 Z" fill="#6e1c26"/><path d="M97.4 200 L102.6 200 L106 234 L100 242 L94 234 Z" fill="#7d2230"/><path d="M98 204 L102 204" stroke="#fff" stroke-opacity=".25"/>`;
  } else if (L.outfit === 1) {
    neckwear = `<path d="M100 195 L87 188 L87 202 Z" fill="#1c1d22"/><path d="M100 195 L113 188 L113 202 Z" fill="#1c1d22"/><circle cx="100" cy="195" r="3" fill="#2c2e35"/>`;
  } else {
    const scallops = [80, 86, 92, 108, 114, 120]
      .map((x) => `<circle cx="${x}" cy="${x < 100 ? 200 - (x - 80) * 0.3 : 194 + (x - 108) * 0.3}" r="3.2" fill="#fff"/>`)
      .join("");
    neckwear = `<path d="M100 186 C90 186 80 187 76 197 C84 205 96 203 100 194 Z" fill="#fff"/><path d="M100 186 C110 186 120 187 124 197 C116 205 104 203 100 194 Z" fill="#fff"/>${scallops}<path d="M100 192 L93 188 L93 197 Z M100 192 L107 188 L107 197 Z" fill="#1c1d22"/>`;
  }

  // ---- hair: front layer ----
  let hairFront = "";
  switch (L.hair) {
    case 0:
      hairFront = `<path d="M60 104 C58 70 76 54 100 54 C126 54 144 70 140 104 C136 90 132 82 124 78 C112 84 90 84 76 78 C68 84 62 92 60 104 Z" fill="${hair}"/>`;
      break;
    case 1:
      hairFront = `<path d="M60 106 C56 68 78 52 102 53 C128 54 145 72 140 106 C138 92 134 84 128 80 C112 74 96 72 84 80 C74 86 64 94 60 106 Z" fill="${hair}"/><path d="M84 80 C96 66 118 64 130 74" stroke="#fff" stroke-opacity=".12" stroke-width="2" fill="none"/>`;
      break;
    case 2:
    case 3:
      hairFront = `<path d="M60 100 C60 66 80 56 100 56 C120 56 140 66 140 100 C130 84 116 76 100 76 C90 80 80 84 72 90 C66 94 62 98 60 100 Z" fill="${hair}"/>`;
      break;
    case 4: {
      const curls: string[] = [];
      for (let a = 196; a <= 344; a += 12) {
        const r = (a * Math.PI) / 180;
        curls.push(
          `<circle cx="${(100 + 44 * Math.cos(r)).toFixed(1)}" cy="${(104 + 50 * Math.sin(r)).toFixed(1)}" r="${10 + (a % 24 === 0 ? 2 : 0)}" fill="${hair}"/>`,
        );
      }
      hairFront = `<path d="M60 102 C58 68 78 56 100 56 C122 56 142 68 140 102 C134 86 120 80 100 80 C82 80 66 86 60 102 Z" fill="${hair}"/>${curls.join("")}`;
      break;
    }
    case 5:
      hairFront = `<path d="M61 102 C60 70 78 58 100 58 C122 58 140 70 139 102 C132 84 118 76 100 76 C84 76 68 84 61 102 Z" fill="${hair}"/>`;
      break;
    case 6:
      hairFront = `<path d="M60 108 C60 66 80 52 100 52 C120 52 140 66 140 108 C134 84 118 72 100 72 C82 72 66 84 60 108 Z" fill="${L.scarf}"/><path d="M64 96 C76 78 124 78 136 96" stroke="#000" stroke-opacity=".1" stroke-width="3" fill="none"/>`;
      break;
  }

  const bows =
    L.hair === 3
      ? [62, 138]
          .map(
            (x) => `<g transform="translate(${x} 66) rotate(${x < 100 ? -18 : 18})">
        <ellipse cx="-12" cy="0" rx="15" ry="10" fill="#fbfcfe" stroke="#d8dde6" stroke-width="1.2"/>
        <ellipse cx="12" cy="0" rx="15" ry="10" fill="#fbfcfe" stroke="#d8dde6" stroke-width="1.2"/>
        <ellipse cx="-8" cy="-4" rx="12" ry="9" fill="#fff" stroke="#e3e7ee" stroke-width="1"/>
        <ellipse cx="8" cy="-4" rx="12" ry="9" fill="#fff" stroke="#e3e7ee" stroke-width="1"/>
        <path d="M-5 4 L-12 20 M5 4 L12 20" stroke="#eef1f6" stroke-width="5" stroke-linecap="round"/>
        <circle r="5.2" fill="#f4f6fa" stroke="#d3d9e3" stroke-width="1.2"/>
      </g>`,
          )
          .join("")
      : "";

  const glasses = L.glasses
    ? `<g fill="#fff" fill-opacity=".14" stroke="#1d1d22" stroke-width="2.4"><rect x="74" y="101" width="21" height="17" rx="7"/><rect x="105" y="101" width="21" height="17" rx="7"/></g><path d="M95 108 Q100 104 105 108" stroke="#1d1d22" stroke-width="2.2" fill="none"/>`
    : "";

  const mouth = L.smile
    ? `<path d="M90 135 Q100 146 110 135 Q100 140 90 135 Z" fill="#8e3434" stroke="#8e3434" stroke-width="2" stroke-linejoin="round"/><path d="M93 136.5 Q100 139 107 136.5" stroke="#fff" stroke-width="2" fill="none" opacity=".85"/>`
    : `<path d="M91 137 Q100 143 109 137" stroke="#9c3d3d" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 250" width="400" height="500">
  <defs>
    <radialGradient id="${id}b" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${bgLight}"/><stop offset="1" stop-color="${bgDark}"/></radialGradient>
    <radialGradient id="${id}v" cx="50%" cy="45%" r="70%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></radialGradient>
    <linearGradient id="${id}j" x1="0" x2="1"><stop offset="0" stop-color="${L.jacket}"/><stop offset=".5" stop-color="${L.jacket}" stop-opacity=".88"/><stop offset="1" stop-color="${L.jacket}"/></linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d81f36"/><stop offset="1" stop-color="#9e1024"/></linearGradient>
  </defs>
  <rect width="200" height="250" fill="url(#${id}b)"/>
  ${mottles}
  ${hairBack}
  <path d="M-5 250 L-5 228 C0 205 30 192 66 186 L86 180 C92 192 108 192 114 180 L134 186 C170 192 200 205 205 228 L205 250 Z" fill="url(#${id}j)"/>
  <path d="M86 180 C92 192 108 192 114 180 L119 186 L106 250 L94 250 L81 186 Z" fill="#f3f5f8"/>
  <path d="M81 186 L94 250 M119 186 L106 250" stroke="#000" stroke-opacity=".35" stroke-width="2"/>
  <path d="M87 179 L81 194 L99 192 Z M113 179 L119 194 L101 192 Z" fill="#fff" stroke="#d5dae1" stroke-width="1"/>
  ${neckwear}
  <path d="M134 184 L153 190 L66 250 L36 250 Z" fill="url(#${id}s)"/>
  <path d="M138 187 L45 250 M149 190 L58 250" stroke="#f2cf7a" stroke-width="1.6" opacity=".9"/>
  ${scarf ? "" : `<path d="M88 140 L88 184 C94 192 106 192 112 184 L112 140 Z" fill="${skinShade}"/>`}
  ${scarf ? "" : `<ellipse cx="61" cy="112" rx="7" ry="11" fill="${skin}"/><ellipse cx="139" cy="112" rx="7" ry="11" fill="${skin}"/><ellipse cx="61" cy="112" rx="3" ry="6" fill="${skinShade}"/><ellipse cx="139" cy="112" rx="3" ry="6" fill="${skinShade}"/>`}
  <ellipse cx="100" cy="106" rx="40" ry="48" fill="${skin}"/>
  <ellipse cx="100" cy="146" rx="22" ry="8" fill="${skinShade}" opacity=".35"/>
  <path d="M78 99 Q85 94.5 92 98 M108 98 Q115 94.5 122 99" stroke="${scarf ? "#3a2a20" : hair}" stroke-width="2.8" stroke-linecap="round" fill="none"/>
  <ellipse cx="85" cy="110" rx="3.5" ry="4.3" fill="#2a1d17"/><ellipse cx="115" cy="110" rx="3.5" ry="4.3" fill="#2a1d17"/>
  <circle cx="86.2" cy="108.6" r="1.2" fill="#fff"/><circle cx="116.2" cy="108.6" r="1.2" fill="#fff"/>
  <path d="M100 113 Q97 124 100 126 Q102 127 104 125" stroke="${skinShade}" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  <circle cx="79" cy="127" r="7" fill="#f08a7a" opacity=".22"/><circle cx="121" cy="127" r="7" fill="#f08a7a" opacity=".22"/>
  ${mouth}
  ${hairFront}
  ${bows}
  ${glasses}
  <rect width="200" height="250" fill="url(#${id}v)"/>
</svg>`;
}

export function avatarDataUrl(seed: string, look?: AvatarLook) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(avatarSvg(seed, look))}`;
}

/** The image to show for a person: their photo, or the illustrated portrait. */
export function personImage(p: Pick<Person, "id" | "name" | "photo" | "look">) {
  return p.photo || avatarDataUrl(p.id || p.name, p.look);
}
