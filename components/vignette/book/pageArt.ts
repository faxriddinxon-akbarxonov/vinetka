/**
 * Page artwork for the 3D album, drawn on <canvas> so it can become a WebGL
 * texture. Every page is generated from the vignette data — no design files.
 */

export type BookTheme = {
  paper: string;
  ink: string;
  accent: string;
  accentDeep: string;
  photoFilter: string;
};

export type PageSpec =
  | { kind: "cover"; overline: string; className: string; year: string }
  | { kind: "dedication"; className: string; motto?: string }
  | { kind: "title"; overline: string; className: string; year: string; photo: string; position?: string; date: string }
  | { kind: "teacher"; name: string; role?: string; text: string; image: string }
  | { kind: "student"; index: number; total: number; name: string; role?: string; quote?: string; image: string }
  | { kind: "memories"; items: { src: string; title?: string }[] }
  | { kind: "signatures"; names: string[] }
  | { kind: "notes" }
  | { kind: "endpaper" }
  | { kind: "back"; className: string; year: string };

const imgCache = new Map<string, Promise<HTMLImageElement | null>>();

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  let p = imgCache.get(src);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      if (/^https?:/i.test(src) && !src.startsWith(window.location.origin)) {
        img.crossOrigin = "anonymous";
      }
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    imgCache.set(src, p);
  }
  return p;
}

let fontsReady: Promise<unknown> | null = null;
export function ensureFonts() {
  if (!fontsReady) {
    fontsReady = Promise.all([
      document.fonts.load('700 60px "Caveat"'),
      document.fonts.load('500 60px "Caveat"'),
      document.fonts.load('300 60px "Cormorant Garamond"'),
      document.fonts.load('italic 400 60px "Cormorant Garamond"'),
      document.fonts.load('600 30px "Manrope"'),
    ]).catch(() => null);
  }
  return fontsReady;
}

const SERIF = '"Cormorant Garamond", Georgia, serif';
const HAND = '"Caveat", "Segoe Print", cursive';
const SANS = '"Manrope", system-ui, sans-serif';

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let noiseTile: HTMLCanvasElement | null = null;
function noise() {
  if (noiseTile) return noiseTile;
  const c = document.createElement("canvas");
  c.width = c.height = 200;
  const g = c.getContext("2d")!;
  const d = g.createImageData(200, 200);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  noiseTile = c;
  return c;
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = ctx.createPattern(noise(), "repeat")!;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function paper(ctx: CanvasRenderingContext2D, w: number, h: number, color: string, seed: number) {
  const r = rng(seed);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  // age stains
  for (let i = 0; i < 3; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = (0.15 + r() * 0.25) * w;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, "rgba(150,110,50,0.06)");
    g.addColorStop(1, "rgba(150,110,50,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  const v = ctx.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.85);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(80,55,20,0.16)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  grain(ctx, w, h, 0.07);
}

function leather(ctx: CanvasRenderingContext2D, w: number, h: number, base: string, seed: number) {
  const r = rng(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.06)";
    ctx.beginPath();
    ctx.ellipse(r() * w, r() * h, 2 + r() * 5, 1.5 + r() * 4, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const light = ctx.createRadialGradient(w * 0.35, h * 0.25, 0, w * 0.35, h * 0.25, w);
  light.addColorStop(0, "rgba(255,230,190,0.16)");
  light.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
  grain(ctx, w, h, 0.18);
}

function gold(ctx: CanvasRenderingContext2D, y0: number, y1: number) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, "#fff1c7");
  g.addColorStop(0.45, "#e2bf70");
  g.addColorStop(0.7, "#a77b33");
  g.addColorStop(1, "#f0d38f");
  return g;
}

function embossText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  size: number,
  spacing = 0,
) {
  ctx.font = font;
  setSpacing(ctx, spacing);
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillText(text, x + size * 0.02, y + size * 0.03);
  ctx.fillStyle = gold(ctx, y - size, y);
  ctx.fillText(text, x, y);
  setSpacing(ctx, 0);
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ("letterSpacing" in c) c.letterSpacing = `${px}px`;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, family: string, weight: string, size: number, max: number) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > max && s > 12) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  position = "center 50%",
  filter = "none",
) {
  const [px, py] = parsePos(position);
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  const sx = (img.naturalWidth - sw) * px;
  const sy = (img.naturalHeight - sh) * py;
  ctx.save();
  if (filter && filter !== "none") ctx.filter = filter;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

function parsePos(pos: string): [number, number] {
  const parts = pos.split(/\s+/);
  const conv = (p: string | undefined, fallback: number) => {
    if (!p) return fallback;
    if (p === "center") return 0.5;
    if (p === "left" || p === "top") return 0;
    if (p === "right" || p === "bottom") return 1;
    const n = parseFloat(p);
    return Number.isFinite(n) ? n / 100 : fallback;
  };
  return [conv(parts[0], 0.5), conv(parts[1], 0.5)];
}

function tape(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = "rgba(245,236,205,0.78)";
  ctx.shadowColor = "rgba(0,0,0,0.15)";
  ctx.shadowBlur = 4;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -w * 0.13);
  ctx.lineTo(w / 2, -w * 0.11);
  ctx.lineTo(w / 2 - 3, w * 0.13);
  ctx.lineTo(-w / 2 + 2, w * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function photoCorners(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: number) {
  const c = 46 * s;
  ctx.fillStyle = "#1d1a17";
  const tri = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fill();
  };
  const o = 8 * s;
  tri(x - o, y - o, x + c, y - o, x - o, y + c);
  tri(x + w + o, y - o, x + w - c, y - o, x + w + o, y + c);
  tri(x - o, y + h + o, x + c, y + h + o, x - o, y + h - c);
  tri(x + w + o, y + h + o, x + w - c, y + h + o, x + w + o, y + h - c);
}

function doodle(ctx: CanvasRenderingContext2D, kind: number, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.06);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  const s = size;
  switch (kind % 4) {
    case 0: // star
      for (let i = 0; i <= 5; i++) {
        const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
        const px = Math.cos(a) * s * 0.5;
        const py = Math.sin(a) * s * 0.5;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      break;
    case 1: // heart
      ctx.moveTo(0, s * 0.35);
      ctx.bezierCurveTo(-s * 0.6, -s * 0.05, -s * 0.35, -s * 0.5, 0, -s * 0.18);
      ctx.bezierCurveTo(s * 0.35, -s * 0.5, s * 0.6, -s * 0.05, 0, s * 0.35);
      break;
    case 2: // graduation cap
      ctx.moveTo(-s * 0.5, 0);
      ctx.lineTo(0, -s * 0.25);
      ctx.lineTo(s * 0.5, 0);
      ctx.lineTo(0, s * 0.25);
      ctx.closePath();
      ctx.moveTo(-s * 0.28, s * 0.12);
      ctx.lineTo(-s * 0.28, s * 0.38);
      ctx.quadraticCurveTo(0, s * 0.52, s * 0.28, s * 0.38);
      ctx.lineTo(s * 0.28, s * 0.12);
      ctx.moveTo(0, 0);
      ctx.lineTo(s * 0.42, s * 0.1);
      ctx.lineTo(s * 0.44, s * 0.38);
      break;
    default: // paper plane
      ctx.moveTo(-s * 0.5, 0);
      ctx.lineTo(s * 0.5, -s * 0.3);
      ctx.lineTo(-s * 0.1, s * 0.12);
      ctx.closePath();
      ctx.moveTo(-s * 0.1, s * 0.12);
      ctx.lineTo(0, s * 0.35);
      ctx.lineTo(s * 0.5, -s * 0.3);
  }
  ctx.stroke();
  ctx.restore();
}

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* ------------------------------------------------------------------ */

export async function renderPage(spec: PageSpec, theme: BookTheme, W: number, H: number) {
  await ensureFonts();
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const s = W / 900;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  const cx = W / 2;
  const seed = hash(JSON.stringify(spec).slice(0, 200));

  switch (spec.kind) {
    case "cover":
    case "back": {
      leather(ctx, W, H, theme.accentDeep, seed);
      // spine band (front cover: left edge, back cover: right edge)
      const spineX = spec.kind === "cover" ? 0 : W - 70 * s;
      const sg = ctx.createLinearGradient(spineX, 0, spineX + 70 * s, 0);
      sg.addColorStop(0, "rgba(0,0,0,0.35)");
      sg.addColorStop(0.5, "rgba(255,255,255,0.06)");
      sg.addColorStop(1, "rgba(0,0,0,0.25)");
      ctx.fillStyle = sg;
      ctx.fillRect(spineX, 0, 70 * s, H);
      ctx.strokeStyle = gold(ctx, 0, H);
      ctx.lineWidth = 4 * s;
      ctx.strokeRect(70 * s, 60 * s, W - 140 * s, H - 120 * s);
      ctx.lineWidth = 1.5 * s;
      ctx.strokeRect(86 * s, 76 * s, W - 172 * s, H - 152 * s);
      // corner ornaments
      for (const [x, y, sx, sy] of [
        [86, 76, 1, 1],
        [W / s - 86, 76, -1, 1],
        [86, H / s - 76, 1, -1],
        [W / s - 86, H / s - 76, -1, -1],
      ]) {
        ctx.save();
        ctx.translate(x * s, y * s);
        ctx.scale(sx, sy);
        ctx.strokeStyle = gold(ctx, 0, 80 * s);
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(0, 60 * s);
        ctx.quadraticCurveTo(0, 0, 60 * s, 0);
        ctx.moveTo(14 * s, 44 * s);
        ctx.quadraticCurveTo(14 * s, 14 * s, 44 * s, 14 * s);
        ctx.stroke();
        ctx.fillStyle = gold(ctx, 0, 30 * s);
        ctx.beginPath();
        ctx.arc(26 * s, 26 * s, 5 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (spec.kind === "cover") {
        embossText(ctx, spec.overline.toUpperCase(), cx, 250 * s, `600 ${22 * s}px ${SANS}`, 22 * s, 6 * s);
        embossText(ctx, "❦", cx, 400 * s, `400 ${80 * s}px ${SERIF}`, 80 * s);
        const size = fitFont(ctx, spec.className, SERIF, "300", 150 * s, W - 220 * s);
        embossText(ctx, spec.className, cx, 610 * s, `300 ${size}px ${SERIF}`, size);
        embossText(ctx, spec.year, cx, 730 * s, `italic 400 ${84 * s}px ${SERIF}`, 84 * s);
        embossText(ctx, "BITIRUVCHILAR ALBOMI", cx, 960 * s, `600 ${20 * s}px ${SANS}`, 20 * s, 8 * s);
      } else {
        embossText(ctx, "V", cx, 600 * s, `300 ${120 * s}px ${SERIF}`, 120 * s);
        embossText(ctx, `${spec.className} · ${spec.year}`, cx, 700 * s, `italic 400 ${40 * s}px ${SERIF}`, 40 * s);
      }
      break;
    }

    case "dedication":
    case "endpaper": {
      // marbled endpaper
      const r = rng(seed);
      ctx.fillStyle = theme.paper;
      ctx.fillRect(0, 0, W, H);
      const cols = [theme.accent, theme.accentDeep, "#6b7f8f", "#9b6b4a"];
      for (let i = 0; i < 150; i++) {
        ctx.strokeStyle = cols[i % cols.length];
        ctx.globalAlpha = 0.05 + r() * 0.09;
        ctx.lineWidth = (6 + r() * 22) * s;
        const y0 = r() * H;
        const amp = (20 + r() * 80) * s;
        const freq = 0.004 + r() * 0.01;
        const ph = r() * 6;
        ctx.beginPath();
        for (let x = -20; x <= W + 20; x += 18) {
          const y = y0 + Math.sin(x * freq / s + ph) * amp + Math.sin(x * freq * 2.7 / s) * amp * 0.3;
          if (x === -20) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      grain(ctx, W, H, 0.08);
      if (spec.kind === "dedication") {
        const bw = 600 * s;
        const bh = 560 * s;
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.25)";
        ctx.shadowBlur = 24 * s;
        ctx.shadowOffsetY = 8 * s;
        ctx.fillStyle = theme.paper;
        ctx.fillRect(cx - bw / 2, (H - bh) / 2, bw, bh);
        ctx.restore();
        ctx.strokeStyle = theme.accentDeep;
        ctx.lineWidth = 1.5 * s;
        ctx.strokeRect(cx - bw / 2 + 18 * s, (H - bh) / 2 + 18 * s, bw - 36 * s, bh - 36 * s);
        ctx.fillStyle = "#3b2c20";
        ctx.font = `500 ${54 * s}px ${HAND}`;
        const lines = ["Ushbu albom", spec.className, "bitiruvchilariga", "bag‘ishlanadi"];
        lines.forEach((l, i) => ctx.fillText(l, cx, (H - bh) / 2 + (150 + i * 70) * s));
        if (spec.motto) {
          ctx.fillStyle = "#6b5a48";
          ctx.font = `italic 400 ${30 * s}px ${SERIF}`;
          wrap(ctx, `“${spec.motto}”`, bw - 120 * s)
            .slice(0, 3)
            .forEach((l, i) => ctx.fillText(l, cx, (H - bh) / 2 + (470 + i * 38) * s));
        }
      }
      break;
    }

    case "title": {
      paper(ctx, W, H, theme.paper, seed);
      ctx.fillStyle = theme.accentDeep;
      ctx.font = `600 ${20 * s}px ${SANS}`;
      setSpacing(ctx, 6 * s);
      ctx.fillText(spec.overline.toUpperCase(), cx, 130 * s);
      setSpacing(ctx, 0);
      ctx.fillStyle = "#2b2219";
      fitFont(ctx, spec.className, SERIF, "300", 120 * s, W - 160 * s);
      ctx.fillText(spec.className, cx, 262 * s);
      ctx.font = `italic 400 ${44 * s}px ${SERIF}`;
      ctx.fillStyle = theme.accentDeep;
      ctx.fillText(`Bitiruvchilar · ${spec.year}`, cx, 335 * s);
      const img = await loadImage(spec.photo);
      const pw = 640 * s;
      const ph = 480 * s;
      ctx.save();
      ctx.translate(cx, 690 * s);
      ctx.rotate(-0.03);
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = 26 * s;
      ctx.shadowOffsetY = 12 * s;
      ctx.fillStyle = "#fbf8f1";
      ctx.fillRect(-pw / 2 - 22 * s, -ph / 2 - 22 * s, pw + 44 * s, ph + 110 * s);
      ctx.restore();
      ctx.save();
      ctx.translate(cx, 690 * s);
      ctx.rotate(-0.03);
      if (img) drawCover(ctx, img, -pw / 2, -ph / 2, pw, ph, spec.position, theme.photoFilter);
      ctx.fillStyle = "#3c3127";
      ctx.font = `500 ${46 * s}px ${HAND}`;
      ctx.fillText("Bizning sinf", 0, ph / 2 + 66 * s);
      ctx.restore();
      tape(ctx, cx, 690 * s - ph / 2 - 24 * s, 160 * s, 0.05);
      ctx.fillStyle = "#7a6a58";
      ctx.font = `italic 400 ${30 * s}px ${SERIF}`;
      ctx.fillText(`So‘nggi qo‘ng‘iroq · ${spec.date}`, cx, 1110 * s);
      break;
    }

    case "teacher": {
      paper(ctx, W, H, theme.paper, seed);
      ctx.fillStyle = theme.accentDeep;
      ctx.font = `600 ${20 * s}px ${SANS}`;
      setSpacing(ctx, 6 * s);
      ctx.fillText("SINF RAHBARI", cx, 120 * s);
      setSpacing(ctx, 0);
      const img = await loadImage(spec.image);
      const ow = 300 * s;
      const oh = 380 * s;
      const oy = 330 * s;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, oy, ow / 2, oh / 2, 0, 0, Math.PI * 2);
      ctx.clip();
      if (img) drawCover(ctx, img, cx - ow / 2, oy - oh / 2, ow, oh, "center 35%", theme.photoFilter);
      ctx.restore();
      ctx.strokeStyle = gold(ctx, oy - oh / 2, oy + oh / 2);
      ctx.lineWidth = 12 * s;
      ctx.beginPath();
      ctx.ellipse(cx, oy, ow / 2 + 6 * s, oh / 2 + 6 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#2b2219";
      fitFont(ctx, spec.name, SERIF, "400", 58 * s, W - 140 * s);
      ctx.fillText(spec.name, cx, 600 * s);
      if (spec.role) {
        ctx.fillStyle = "#7a6a58";
        ctx.font = `600 ${18 * s}px ${SANS}`;
        setSpacing(ctx, 3 * s);
        ctx.fillText(spec.role.toUpperCase(), cx, 640 * s);
        setSpacing(ctx, 0);
      }
      ctx.fillStyle = "#33281f";
      ctx.font = `500 ${36 * s}px ${HAND}`;
      const excerpt = spec.text.length > 300 ? `${spec.text.slice(0, 300).replace(/\s+\S*$/, "")}…` : spec.text;
      wrap(ctx, excerpt, W - 200 * s)
        .slice(0, 8)
        .forEach((l, i) => ctx.fillText(l, cx, (720 + i * 46) * s));
      break;
    }

    case "student": {
      paper(ctx, W, H, theme.paper, seed);
      const r = rng(seed);
      ctx.fillStyle = "#8a7a66";
      ctx.font = `italic 400 ${30 * s}px ${SERIF}`;
      ctx.fillText(`— ${String(spec.index).padStart(2, "0")} —`, cx, 90 * s);
      const img = await loadImage(spec.image);
      const pw = 520 * s;
      const ph = 650 * s;
      const rot = (r() - 0.5) * 0.05;
      ctx.save();
      ctx.translate(cx, 470 * s);
      ctx.rotate(rot);
      ctx.shadowColor = "rgba(0,0,0,0.3)";
      ctx.shadowBlur = 18 * s;
      ctx.shadowOffsetY = 8 * s;
      ctx.fillStyle = "#fff";
      ctx.fillRect(-pw / 2 - 14 * s, -ph / 2 - 14 * s, pw + 28 * s, ph + 28 * s);
      ctx.shadowColor = "transparent";
      if (img) drawCover(ctx, img, -pw / 2, -ph / 2, pw, ph, "center 30%", theme.photoFilter);
      else {
        ctx.fillStyle = "#d8d2c6";
        ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
      }
      photoCorners(ctx, -pw / 2 - 14 * s, -ph / 2 - 14 * s, pw + 28 * s, ph + 28 * s, s);
      ctx.restore();

      ctx.fillStyle = "#2b2219";
      const ns = fitFont(ctx, spec.name, HAND, "700", 84 * s, W - 120 * s);
      ctx.fillText(spec.name, cx, 880 * s + (84 * s - ns) * 0.3);
      if (spec.role) {
        ctx.fillStyle = theme.accentDeep;
        ctx.font = `600 ${19 * s}px ${SANS}`;
        setSpacing(ctx, 3.5 * s);
        ctx.fillText(spec.role.toUpperCase(), cx, 925 * s);
        setSpacing(ctx, 0);
      }
      if (spec.quote) {
        ctx.fillStyle = "#4a3d31";
        ctx.font = `italic 400 ${34 * s}px ${SERIF}`;
        wrap(ctx, `“${spec.quote}”`, W - 180 * s)
          .slice(0, 3)
          .forEach((l, i) => ctx.fillText(l, cx, (995 + i * 42) * s));
      }
      // the graduate "signs" their page in blue ink
      ctx.save();
      ctx.translate(W - 200 * s, 1140 * s);
      ctx.rotate(-0.12);
      ctx.fillStyle = "rgba(34,62,140,0.78)";
      ctx.font = `500 ${40 * s}px ${HAND}`;
      ctx.fillText(spec.name.split(" ")[0], 0, 0);
      ctx.restore();
      doodle(ctx, spec.index % 4, 120 * s, 1120 * s, 70 * s, "rgba(60,45,30,0.45)");
      break;
    }

    case "memories": {
      paper(ctx, W, H, theme.paper, seed);
      ctx.fillStyle = "#2b2219";
      ctx.font = `700 ${70 * s}px ${HAND}`;
      ctx.fillText("Esdaliklar", cx, 120 * s);
      const spots = [
        { x: 280, y: 360, w: 420, h: 300, rot: -0.06 },
        { x: 630, y: 640, w: 400, h: 300, rot: 0.05 },
        { x: 300, y: 940, w: 420, h: 280, rot: -0.02 },
      ];
      for (let i = 0; i < Math.min(3, spec.items.length); i++) {
        const it = spec.items[i];
        const sp = spots[i];
        const img = await loadImage(it.src);
        ctx.save();
        ctx.translate(sp.x * s, sp.y * s);
        ctx.rotate(sp.rot);
        const w = sp.w * s;
        const h = sp.h * s;
        ctx.shadowColor = "rgba(0,0,0,0.3)";
        ctx.shadowBlur = 16 * s;
        ctx.shadowOffsetY = 8 * s;
        ctx.fillStyle = "#fff";
        ctx.fillRect(-w / 2 - 14 * s, -h / 2 - 14 * s, w + 28 * s, h + 76 * s);
        ctx.shadowColor = "transparent";
        if (img) drawCover(ctx, img, -w / 2, -h / 2, w, h, "center 50%", theme.photoFilter);
        if (it.title) {
          ctx.fillStyle = "#3c3127";
          ctx.font = `500 ${34 * s}px ${HAND}`;
          ctx.fillText(it.title.slice(0, 28), 0, h / 2 + 46 * s);
        }
        ctx.restore();
        tape(ctx, sp.x * s, (sp.y - sp.h / 2 - 16) * s, 120 * s, sp.rot * 2);
      }
      break;
    }

    case "signatures": {
      // checkered school notebook paper ("katak daftar")
      ctx.fillStyle = "#fbfaf4";
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(90,140,200,0.32)";
      ctx.lineWidth = 1.2 * s;
      const cell = 30 * s;
      for (let x = cell; x < W; x += cell) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = cell; y < H; y += cell) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(210,60,60,0.55)";
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(W - 70 * s, 0);
      ctx.lineTo(W - 70 * s, H);
      ctx.stroke();
      grain(ctx, W, H, 0.05);
      ctx.fillStyle = "#1f2f6e";
      ctx.font = `700 ${70 * s}px ${HAND}`;
      ctx.fillText("Imzolar", cx, 120 * s);
      const inks = ["#1f3f9b", "#222222", "#5b2a8a", "#9b1d2f", "#1f6b4a"];
      const r = rng(seed);
      const names = spec.names;
      const cols = names.length > 18 ? 3 : 2;
      const rows = Math.ceil(names.length / cols);
      const cw = (W - 160 * s) / cols;
      const rh = (H - 300 * s) / Math.max(1, rows);
      names.forEach((n, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = 80 * s + cw * (col + 0.5) + (r() - 0.5) * cw * 0.25;
        const y = 220 * s + rh * (row + 0.6) + (r() - 0.5) * rh * 0.3;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((r() - 0.5) * 0.4);
        ctx.fillStyle = inks[Math.floor(r() * inks.length)];
        const size = Math.min(rh * 0.8, (38 + r() * 16) * s);
        ctx.font = `${r() > 0.5 ? 700 : 500} ${size}px ${HAND}`;
        ctx.fillText(n, 0, 0);
        ctx.restore();
      });
      doodle(ctx, 1, W - 160 * s, 1110 * s, 60 * s, "rgba(155,29,47,0.6)");
      doodle(ctx, 0, 150 * s, 1120 * s, 56 * s, "rgba(31,63,155,0.55)");
      ctx.fillStyle = "#9b1d2f";
      ctx.font = `500 ${40 * s}px ${HAND}`;
      ctx.fillText("Hech qachon unutmaymiz!", cx, 1150 * s);
      break;
    }

    case "notes": {
      ctx.fillStyle = "#fbfaf4";
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(90,140,200,0.4)";
      ctx.lineWidth = 1.4 * s;
      for (let y = 200 * s; y < H - 40 * s; y += 48 * s) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(210,60,60,0.55)";
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(110 * s, 0);
      ctx.lineTo(110 * s, H);
      ctx.stroke();
      grain(ctx, W, H, 0.05);
      ctx.fillStyle = "#1f2f6e";
      ctx.font = `700 ${60 * s}px ${HAND}`;
      ctx.fillText("Xotiralar uchun", cx, 140 * s);
      ctx.fillStyle = "rgba(31,47,110,0.55)";
      ctx.font = `500 ${36 * s}px ${HAND}`;
      ctx.fillText("…bu sahifani yillar o‘tib siz to‘ldirasiz", cx, 344 * s);
      break;
    }
  }
  return c;
}
