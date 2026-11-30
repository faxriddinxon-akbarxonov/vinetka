/**
 * Tiny synthesized sound engine — every effect is generated with WebAudio,
 * so there are no audio files to license, download or cache.
 *
 * Sound stays silent until the visitor interacts (browsers require a gesture)
 * and respects a persisted on/off preference.
 */

type Listener = () => void;

const PREF_KEY = "vinetka:sound";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let wet: GainNode | null = null;
let noise: AudioBuffer | null = null;
let enabled = false;
const listeners = new Set<Listener>();

function readPref(): "on" | "off" | null {
  try {
    const v = window.localStorage.getItem(PREF_KEY);
    return v === "on" || v === "off" ? v : null;
  } catch {
    return null;
  }
}

export const sound = {
  isEnabled: () => enabled,
  subscribe(l: Listener) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  /** user toggled the speaker button */
  setEnabled(on: boolean) {
    enabled = on;
    try {
      window.localStorage.setItem(PREF_KEY, on ? "on" : "off");
    } catch {
      /* private mode */
    }
    if (on) unlock();
    listeners.forEach((l) => l());
  },
  /**
   * Called on a meaningful gesture (ringing the bell). Turns sound on unless
   * the visitor explicitly muted it before.
   */
  enableFromGesture() {
    unlock();
    if (readPref() === "off") return;
    if (!enabled) {
      enabled = true;
      listeners.forEach((l) => l());
    }
  },
};

function unlock() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);

    // cheap "room" reverb — decaying stereo noise impulse
    const conv = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.4);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
    }
    conv.buffer = ir;
    wet = ctx.createGain();
    wet.gain.value = 0.32;
    wet.connect(conv);
    conv.connect(master);

    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
}

function ready() {
  return enabled && ctx && master && wet && noise && ctx.state === "running";
}

/** route a node to the dry bus and (optionally) the reverb */
function out(node: AudioNode, send = 0.4, pan = 0) {
  if (!ctx || !master || !wet) return;
  let last: AudioNode = node;
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(p);
    last = p;
  }
  last.connect(master);
  if (send > 0) {
    const s = ctx.createGain();
    s.gain.value = send;
    last.connect(s);
    s.connect(wet);
  }
}

function noiseSource(duration: number) {
  const src = ctx!.createBufferSource();
  src.buffer = noise!;
  src.loop = true;
  src.loopStart = Math.random();
  const t = ctx!.currentTime;
  src.start(t, Math.random() * 1.5);
  src.stop(t + duration + 0.05);
  return src;
}

function env(g: GainNode, t: number, attack: number, peak: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

/* ------------------------------------------------------------------ */
/* effects                                                             */
/* ------------------------------------------------------------------ */

/** Hand bell: inharmonic partials with individual decays + strike noise. */
function bell(intensity = 1, pitch = 1, pan = 0) {
  const c = ctx!;
  const t = c.currentTime;
  const f0 = 880 * pitch;
  const partials: [number, number, number][] = [
    // ratio, amplitude, decay (s)
    [0.5, 0.22, 3.6],
    [1, 1, 3.0],
    [1.19, 0.5, 2.4],
    [1.5, 0.33, 2.0],
    [2.0, 0.42, 1.7],
    [2.51, 0.2, 1.1],
    [2.66, 0.16, 0.95],
    [3.01, 0.12, 0.8],
    [4.17, 0.07, 0.45],
    [5.43, 0.05, 0.3],
  ];
  const bus = c.createGain();
  bus.gain.value = 0.16 * Math.min(1.4, 0.35 + intensity);
  out(bus, 0.55, pan);
  for (const [ratio, amp, decay] of partials) {
    for (const detune of [0, 0.6 + Math.random() * 0.6]) {
      const o = c.createOscillator();
      o.type = "sine";
      o.frequency.value = f0 * ratio + detune;
      const g = c.createGain();
      env(g, t, 0.003, amp * (detune ? 0.35 : 1), decay * (0.7 + intensity * 0.4));
      o.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + decay * 1.6 + 0.1);
    }
  }
  // metallic strike
  const n = noiseSource(0.05);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 3800;
  bp.Q.value = 1.4;
  const ng = c.createGain();
  env(ng, t, 0.001, 0.25 * intensity, 0.04);
  n.connect(bp);
  bp.connect(ng);
  out(ng, 0.2, pan);
}

/** Paper page turn: swept band-passed noise + soft flap. */
function page(intensity = 1) {
  const c = ctx!;
  const t = c.currentTime;
  const n = noiseSource(0.45);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 0.9;
  bp.frequency.setValueAtTime(900, t);
  bp.frequency.exponentialRampToValueAtTime(3800, t + 0.16);
  bp.frequency.exponentialRampToValueAtTime(1500, t + 0.38);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.32 * intensity, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.12 * intensity, t + 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
  n.connect(bp);
  bp.connect(g);
  out(g, 0.15);

  const o = c.createOscillator();
  o.frequency.setValueAtTime(140, t + 0.3);
  o.frequency.exponentialRampToValueAtTime(60, t + 0.42);
  const og = c.createGain();
  env(og, t + 0.3, 0.01, 0.12 * intensity, 0.12);
  o.connect(og);
  out(og, 0.05);
  o.start(t + 0.3);
  o.stop(t + 0.5);
}

function whoosh(intensity = 1, duration = 0.7) {
  const c = ctx!;
  const t = c.currentTime;
  const n = noiseSource(duration);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1.1;
  bp.frequency.setValueAtTime(350, t);
  bp.frequency.exponentialRampToValueAtTime(2200, t + duration * 0.45);
  bp.frequency.exponentialRampToValueAtTime(600, t + duration);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.28 * intensity, t + duration * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  n.connect(bp);
  bp.connect(g);
  out(g, 0.3);
}

/** Wax seal cracking. */
function crack(intensity = 1) {
  const c = ctx!;
  const t = c.currentTime;
  for (let i = 0; i < 3; i++) {
    const at = t + i * 0.018 + Math.random() * 0.01;
    const n = noiseSource(0.06);
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1800 + i * 500;
    const g = c.createGain();
    env(g, at, 0.001, 0.4 * intensity, 0.035);
    n.connect(hp);
    hp.connect(g);
    out(g, 0.2);
  }
  const o = c.createOscillator();
  o.frequency.setValueAtTime(180, t);
  o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
  const og = c.createGain();
  env(og, t, 0.002, 0.35 * intensity, 0.14);
  o.connect(og);
  out(og, 0.1);
  o.start(t);
  o.stop(t + 0.2);
}

/** Soft "fwip" — something launched into the air. */
function pop(intensity = 1, pitch = 1) {
  const c = ctx!;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = "triangle";
  o.frequency.setValueAtTime(520 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(1300 * pitch, t + 0.09);
  const g = c.createGain();
  env(g, t, 0.004, 0.12 * intensity, 0.12);
  o.connect(g);
  out(g, 0.25, (Math.random() - 0.5) * 0.6);
  o.start(t);
  o.stop(t + 0.2);
}

/** Something light landing on a surface. */
function thud(intensity = 1) {
  const c = ctx!;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(70, t + 0.08);
  const g = c.createGain();
  env(g, t, 0.002, 0.22 * intensity, 0.1);
  o.connect(g);
  out(g, 0.05);
  o.start(t);
  o.stop(t + 0.15);
  const n = noiseSource(0.05);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 900;
  const ng = c.createGain();
  env(ng, t, 0.001, 0.18 * intensity, 0.04);
  n.connect(lp);
  lp.connect(ng);
  out(ng, 0.05);
}

/** Camera shutter / light switch click. */
function click(intensity = 1) {
  const c = ctx!;
  const t = c.currentTime;
  for (const off of [0, 0.055]) {
    const n = noiseSource(0.03);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = off ? 2600 : 4200;
    bp.Q.value = 2;
    const g = c.createGain();
    env(g, t + off, 0.001, 0.3 * intensity, 0.025);
    n.connect(bp);
    bp.connect(g);
    out(g, 0.12);
  }
}

/** Split-flap clack. */
function flap(intensity = 1) {
  const c = ctx!;
  const t = c.currentTime;
  const n = noiseSource(0.03);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1700 + Math.random() * 600;
  bp.Q.value = 3;
  const g = c.createGain();
  env(g, t, 0.001, 0.16 * intensity, 0.022);
  n.connect(bp);
  bp.connect(g);
  out(g, 0.08, (Math.random() - 0.5) * 0.8);
}

/** Chalk on a board: a burst of scratchy grains. */
function chalk(duration = 0.25, intensity = 1) {
  const c = ctx!;
  const t = c.currentTime;
  const n = noiseSource(duration);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 2400 + Math.random() * 900;
  bp.Q.value = 2.5;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  // jittery amplitude = the "scratch"
  const steps = Math.max(3, Math.floor(duration / 0.025));
  for (let i = 0; i < steps; i++) {
    g.gain.linearRampToValueAtTime(
      (0.03 + Math.random() * 0.09) * intensity,
      t + (i / steps) * duration,
    );
  }
  g.gain.linearRampToValueAtTime(0.0001, t + duration);
  n.connect(bp);
  bp.connect(g);
  out(g, 0.1);
}

const EFFECTS = { bell, page, whoosh, crack, pop, thud, click, flap, chalk } as const;
export type SoundName = keyof typeof EFFECTS;

const lastPlayed = new Map<string, number>();

/**
 * Play a synthesized effect. Silently ignored while sound is off.
 * `minGap` (ms) rate-limits noisy effects such as many caps landing at once.
 */
export function play<K extends SoundName>(
  name: K,
  ...args: Parameters<(typeof EFFECTS)[K]> | []
) {
  if (!ready()) return;
  const now = performance.now();
  const gap = name === "thud" || name === "flap" || name === "pop" ? 45 : 0;
  if (gap && now - (lastPlayed.get(name) ?? 0) < gap) return;
  lastPlayed.set(name, now);
  try {
    (EFFECTS[name] as (...a: unknown[]) => void)(...args);
  } catch {
    /* never let audio break the page */
  }
}

/** Light haptic tick on phones that support it. */
export function buzz(ms = 12) {
  try {
    if (enabled) navigator.vibrate?.(ms);
  } catch {
    /* ignore */
  }
}
