/**
 * The classic printed vinetka: one landscape sheet with every graduate in an
 * oval frame, teachers on top, ornate gilded border. Drawn on canvas so the
 * exact same code renders the on-screen animation and the 300 dpi print file.
 */

import { ensureFonts, loadImage } from "../book/pageArt";

export type SheetPerson = { name: string; image: string };

export type SheetData = {
  overline: string;
  className: string;
  year: string;
  motto?: string;
  date: string;
  teachers: SheetPerson[];
  graduates: SheetPerson[];
};

export type SheetTheme = {
  dark: boolean;
  bg: string;
  paper: string;
  accent: string;
  accentDeep: string;
  ink: string;
  photoFilter: string;
};

export type SheetAssets = Map<string, HTMLImageElement | null>;

/** Pre-rendered layers so the on-screen assembly animation stays at 60 fps. */
export type SheetCache = { key: string; bg?: HTMLCanvasElement; sprites: Map<number, HTMLCanvasElement> };

export function createSheetCache(): SheetCache {
  return { key: "", sprites: new Map() };
}

export async function loadSheetAssets(data: SheetData): Promise<SheetAssets> {
  await ensureFonts();
  const all = [...data.teachers, ...data.graduates];
  const map: SheetAssets = new Map();
  await Promise.all(
    all.map(async (p) => {
      map.set(p.image, await loadImage(p.image));
    }),
  );
  return map;
}

const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = '"Manrope", system-ui, sans-serif';

type Slot = { x: number; y: number; w: number; h: number; name: string; image: string; teacher: boolean };

export function sheetLayout(data: SheetData, W: number, H: number) {
  const m = W * 0.045;
  const top = H * 0.2;
  const bottom = H * 0.9;
  const slots: Slot[] = [];

  // teachers: a centred row of larger ovals
  const tN = Math.min(4, data.teachers.length);
  const tw = W * 0.078;
  const th = tw * 1.26;
  const tGap = tw * 0.5;
  const tTotal = tN * tw + (tN - 1) * tGap;
  data.teachers.slice(0, tN).forEach((t, i) => {
    slots.push({
      x: W / 2 - tTotal / 2 + i * (tw + tGap) + tw / 2,
      y: top + th / 2,
      w: tw,
      h: th,
      name: t.name,
      image: t.image,
      teacher: true,
    });
  });
  const gTop = top + (tN ? th + tw * 0.75 : 0);

  // graduates: the largest grid that fits
  const n = data.graduates.length;
  const areaW = W - 2 * m - W * 0.04;
  const areaH = bottom - gTop;
  let best = { cols: 1, ow: 0 };
  for (let cols = 3; cols <= 14; cols++) {
    const rows = Math.ceil(n / cols);
    const cellW = areaW / cols;
    const owByW = cellW * 0.74;
    const owByH = areaH / rows / (1.26 + 0.42);
    const ow = Math.min(owByW, owByH, tw * 0.92);
    if (ow > best.ow) best = { cols, ow };
  }
  const { cols, ow } = best;
  const oh = ow * 1.26;
  const rows = Math.ceil(n / cols);
  const cellW = areaW / cols;
  const cellH = Math.min(areaH / Math.max(1, rows), oh + ow * 0.5);
  const gridH = rows * cellH;
  const gY0 = gTop + (areaH - gridH) / 2;
  data.graduates.forEach((g, i) => {
    const r = Math.floor(i / cols);
    const inRow = Math.min(cols, n - r * cols);
    const c = i % cols;
    const rowW = inRow * cellW;
    slots.push({
      x: W / 2 - rowW / 2 + cellW * (c + 0.5),
      y: gY0 + cellH * r + oh / 2,
      w: ow,
      h: oh,
      name: g.name,
      image: g.image,
      teacher: false,
    });
  });
  return { slots, m };
}

function goldGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, "#fff2c4");
  g.addColorStop(0.3, "#d9b25e");
  g.addColorStop(0.55, "#8f6522");
  g.addColorStop(0.8, "#e8c77a");
  g.addColorStop(1, "#a47a32");
  return g;
}

function drawImageCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * 0.3, sw, sh, x, y, w, h);
}

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/**
 * Draw the sheet. `progress` (0..1) animates the assembly: frame lines draw,
 * portraits fly in from scattered positions and settle into their ovals.
 */
export function drawSheet(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  data: SheetData,
  theme: SheetTheme,
  assets: SheetAssets,
  progress = 1,
  cache?: SheetCache,
) {
  const s = W / 1400;
  if (cache && cache.key !== `${W}x${H}`) {
    cache.key = `${W}x${H}`;
    cache.bg = undefined;
    cache.sprites.clear();
  }
  const { slots, m } = sheetLayout(data, W, H);
  const ink = theme.dark ? "#f5ead2" : "#2c241b";
  const sub = theme.dark ? "rgba(245,234,210,0.7)" : "rgba(44,36,27,0.65)";

  // background (painted once into the cache when animating)
  if (cache) {
    if (!cache.bg) {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      paintBackground(c.getContext("2d")!, W, H, theme, s);
      cache.bg = c;
    }
    ctx.drawImage(cache.bg, 0, 0);
  } else {
    paintBackground(ctx, W, H, theme, s);
  }

  // ornate border, drawn progressively
  const bp = ease(progress * 1.6);
  const gold = goldGradient(ctx, 0, 0, W, H);
  ctx.save();
  ctx.strokeStyle = gold;
  ctx.lineCap = "round";
  const rect = (inset: number, width: number) => {
    const x = m * inset;
    const y = m * inset;
    const w = W - 2 * x;
    const h = H - 2 * y;
    const per = 2 * (w + h);
    ctx.lineWidth = width * s;
    ctx.setLineDash([per * bp, per]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.stroke();
  };
  rect(0.55, 7);
  rect(0.8, 1.6);
  ctx.setLineDash([]);
  // corner flourishes
  ctx.globalAlpha = bp;
  ctx.lineWidth = 2.2 * s;
  for (const [cx, cy, sx, sy] of [
    [m * 0.8, m * 0.8, 1, 1],
    [W - m * 0.8, m * 0.8, -1, 1],
    [m * 0.8, H - m * 0.8, 1, -1],
    [W - m * 0.8, H - m * 0.8, -1, -1],
  ]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.beginPath();
    ctx.moveTo(0, 90 * s);
    ctx.bezierCurveTo(20 * s, 40 * s, 40 * s, 20 * s, 90 * s, 0);
    ctx.moveTo(16 * s, 16 * s);
    ctx.bezierCurveTo(40 * s, 22 * s, 52 * s, 42 * s, 36 * s, 58 * s);
    ctx.bezierCurveTo(24 * s, 46 * s, 22 * s, 30 * s, 16 * s, 16 * s);
    ctx.stroke();
    ctx.fillStyle = gold;
    ctx.beginPath();
    ctx.arc(14 * s, 14 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // titles
  const tp = ease(progress * 2 - 0.15);
  ctx.save();
  ctx.globalAlpha = tp;
  ctx.textAlign = "center";
  ctx.fillStyle = theme.dark ? "#e9cf98" : theme.accentDeep;
  ctx.font = `600 ${15 * s}px ${SANS}`;
  setSpacing(ctx, 5 * s);
  ctx.fillText(data.overline.toUpperCase(), W / 2, H * 0.075);
  setSpacing(ctx, 0);
  ctx.fillStyle = ink;
  ctx.font = `300 ${64 * s}px ${SERIF}`;
  ctx.fillText(data.className, W / 2, H * 0.075 + 64 * s);
  ctx.fillStyle = gold;
  ctx.font = `italic 400 ${30 * s}px ${SERIF}`;
  ctx.fillText(`Bitiruvchilar · ${data.year}`, W / 2, H * 0.075 + 104 * s);
  ctx.restore();

  // portraits
  const n = slots.length;
  slots.forEach((slot, i) => {
    const local = ease(progress * 1.35 * (n + 8) / n - (i / n) * 1.0 - 0.15);
    if (local <= 0) return;
    const sx0 = W / 2 + Math.sin(i * 12.9898) * W * 0.6;
    const sy0 = H * 1.2 + Math.cos(i * 4.1414) * H * 0.2;
    const x = sx0 + (slot.x - sx0) * local;
    const y = sy0 + (slot.y - sy0) * local;
    const rot = (1 - local) * (Math.sin(i * 7.7) * 0.8);
    const sc = 0.6 + 0.4 * local;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    const w = slot.w;
    const h = slot.h;
    const img = assets.get(slot.image) ?? null;
    if (cache) {
      let sprite = cache.sprites.get(i);
      if (!sprite) {
        sprite = document.createElement("canvas");
        sprite.width = Math.ceil(w * 1.5);
        sprite.height = Math.ceil(h * 1.45);
        const sc2 = sprite.getContext("2d")!;
        sc2.translate(sprite.width / 2, sprite.height / 2);
        paintPortrait(sc2, w, h, s, slot.teacher, theme, img);
        cache.sprites.set(i, sprite);
      }
      ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
    } else {
      paintPortrait(ctx, w, h, s, slot.teacher, theme, img);
    }
    ctx.restore();

    // name (fades in after landing)
    const np = ease((local - 0.8) * 5);
    if (np > 0) {
      ctx.save();
      ctx.globalAlpha = np;
      ctx.textAlign = "center";
      ctx.fillStyle = ink;
      const fs = Math.max(9 * s, w * (slot.teacher ? 0.15 : 0.16));
      ctx.font = `${slot.teacher ? "500" : "400"} ${fs}px ${SERIF}`;
      const words = slot.name.split(" ");
      const ny = slot.y + h / 2 + w * 0.2 + fs * 0.7;
      if (words.length > 1 && ctx.measureText(slot.name).width > w * 1.5) {
        ctx.fillText(words[0], slot.x, ny);
        ctx.fillText(words.slice(1).join(" "), slot.x, ny + fs * 1.05);
      } else {
        ctx.fillText(slot.name, slot.x, ny);
      }
      if (slot.teacher) {
        ctx.fillStyle = sub;
        ctx.font = `600 ${fs * 0.45}px ${SANS}`;
        setSpacing(ctx, fs * 0.08);
        ctx.fillText("USTOZ", slot.x, ny + fs * 0.95);
        setSpacing(ctx, 0);
      }
      ctx.restore();
    }
  });

  // motto + footer
  const fp = ease(progress * 1.4 - 0.4);
  ctx.save();
  ctx.globalAlpha = fp;
  ctx.textAlign = "center";
  if (data.motto) {
    ctx.fillStyle = sub;
    ctx.font = `italic 400 ${22 * s}px ${SERIF}`;
    ctx.fillText(`“${data.motto}”`, W / 2, H - m * 1.55);
  }
  ctx.fillStyle = sub;
  ctx.font = `600 ${10 * s}px ${SANS}`;
  setSpacing(ctx, 3 * s);
  ctx.fillText(`SO‘NGGI QO‘NG‘IROQ · ${data.date.toUpperCase()}`, W / 2, H - m * 1.0);
  setSpacing(ctx, 0);
  ctx.restore();
}

function setSpacing(ctx: CanvasRenderingContext2D, px: number) {
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ("letterSpacing" in c) c.letterSpacing = `${px}px`;
}

function mix(a: string, b: string, t: number) {
  const pa = parseHex(a);
  const pb = parseHex(b);
  if (!pa || !pb) return a;
  const r = Math.round(pa[0] + (pb[0] - pa[0]) * t);
  const g = Math.round(pa[1] + (pb[1] - pa[1]) * t);
  const bl = Math.round(pa[2] + (pb[2] - pa[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

function parseHex(c: string): [number, number, number] | null {
  const m = c.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return null;
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function paintBackground(ctx: CanvasRenderingContext2D, W: number, H: number, theme: SheetTheme, s: number) {
  if (theme.dark) {
    const g = ctx.createRadialGradient(W / 2, H * 0.4, W * 0.1, W / 2, H * 0.5, W * 0.75);
    g.addColorStop(0, mix(theme.bg, "#ffffff", 0.08));
    g.addColorStop(1, mix(theme.bg, "#000000", 0.2));
    ctx.fillStyle = g;
  } else {
    const g = ctx.createRadialGradient(W / 2, H * 0.4, W * 0.1, W / 2, H * 0.5, W * 0.75);
    g.addColorStop(0, theme.paper);
    g.addColorStop(1, mix(theme.paper, "#8a6a3a", 0.18));
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, W, H);
  // damask-like faint pattern
  ctx.save();
  ctx.globalAlpha = theme.dark ? 0.05 : 0.06;
  ctx.strokeStyle = theme.dark ? "#f3d9a0" : "#7a5a33";
  ctx.lineWidth = 1 * s;
  const step = 70 * s;
  for (let y = step / 2; y < H; y += step) {
    for (let x = (Math.round(y / step) % 2 ? step / 2 : 0); x < W; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - 12 * s);
      ctx.quadraticCurveTo(x + 10 * s, y, x, y + 12 * s);
      ctx.quadraticCurveTo(x - 10 * s, y, x, y - 12 * s);
      ctx.stroke();
    }
  }
  ctx.restore();

}

function paintPortrait(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: number,
  teacher: boolean,
  theme: SheetTheme,
  img: HTMLImageElement | null,
) {
    // drop shadow
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 14 * s;
    ctx.shadowOffsetY = 6 * s;
    ctx.fillStyle = theme.dark ? "#111" : "#d8cfbf";
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // photo
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.clip();
    if (img) {
      if (theme.photoFilter && theme.photoFilter !== "none") ctx.filter = theme.photoFilter;
      drawImageCover(ctx, img, -w / 2, -h / 2, w, h);
      ctx.filter = "none";
    } else {
      ctx.fillStyle = "#bfb5a5";
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    const vg = ctx.createRadialGradient(0, 0, w * 0.3, 0, 0, w * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(40,25,10,0.35)");
    ctx.fillStyle = vg;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
    // gilded frame
    const fg = goldGradient(ctx, -w / 2, -h / 2, w / 2, h / 2);
    ctx.strokeStyle = fg;
    ctx.lineWidth = Math.max(2, w * (teacher ? 0.07 : 0.06));
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2 + ctx.lineWidth * 0.35, h / 2 + ctx.lineWidth * 0.35, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = fg;
    const beads = teacher ? 30 : 22;
    for (let k = 0; k < beads; k++) {
      const a = (k / beads) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (w / 2 + w * 0.085), Math.sin(a) * (h / 2 + w * 0.085), Math.max(1, w * 0.018), 0, Math.PI * 2);
      ctx.fill();
    }
}
