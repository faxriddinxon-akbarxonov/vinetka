import * as THREE from "three";

/**
 * WebGL album with physically-flavoured page turning.
 *
 * Each leaf is a finely segmented plane. Its shape is rebuilt every frame by
 * integrating a bending angle along the page width (edge leads when you pull
 * it, trails when it falls), with a per-row bias so pulling a corner makes a
 * diagonal curl. Turning is a damped spring with momentum from your swipe.
 *
 * Wide screens show a two-page spread; narrow screens show one page at a time
 * and pan across the spread like a real phone flip-book.
 */

export type Face = "front" | "back";

export type BookState = {
  /** leaves turned to the left side */
  turned: number;
  total: number;
  single: boolean;
  focus: "left" | "right";
};

type Opts = {
  leaves: number;
  /** page height / width */
  ratio: number;
  paper: string;
  renderFace: (leaf: number, face: Face) => Promise<HTMLCanvasElement>;
  onState?: (s: BookState) => void;
  onTurn?: (leaf: number, cover: boolean) => void;
  onLand?: (cover: boolean) => void;
};

type Leaf = {
  i: number;
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  w: number;
  h: number;
  stiff: number;
  t: number;
  v: number;
  target: 0 | 1;
  curl: number;
  bias: number;
  peel: number;
  peelTarget: number;
  dragging: boolean;
  dirty: boolean;
  tex: { front?: THREE.Texture; back?: THREE.Texture; loading?: boolean; gen: number };
};

const SEG_X = 30;
const SEG_Y = 16;
const PAGE_W = 1;
const EPS = 0.0028;
const TILT = 0.4;
const FOV = 30;

const VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform sampler2D front;
uniform sampler2D back;
uniform vec3 light;
uniform float shade;
uniform float gutter;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  bool f = gl_FrontFacing;
  vec2 uv = f ? vUv : vec2(1.0 - vUv.x, vUv.y);
  vec3 col = f ? texture2D(front, uv).rgb : texture2D(back, uv).rgb;
  vec3 n = normalize(f ? vNormal : -vNormal);
  vec3 L = normalize(light);
  float diff = max(dot(n, L), 0.0);
  float lit = 0.5 + 0.6 * diff;
  // shadow in the gutter, near the spine
  float g = smoothstep(0.0, 0.16, vUv.x);
  lit *= mix(1.0 - 0.42 * gutter, 1.0, g);
  vec3 h = normalize(L + normalize(vView));
  float spec = pow(max(dot(n, h), 0.0), 60.0) * 0.06;
  gl_FragColor = vec4(col * lit * shade + spec, 1.0);
}`;

export class BookEngine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 50);
  private group = new THREE.Group();
  private shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private leaves: Leaf[] = [];
  private placeholder: THREE.Texture;
  private raycaster = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private ro: ResizeObserver;
  private raf = 0;
  private active = false;
  private last = 0;
  private dirty = true;
  private single = false;
  private focus: "left" | "right" = "right";
  private groupX = -PAGE_W / 2;
  private groupV = 0;
  private panOffset = 0;
  private maxAniso = 1;
  private lastState = "";
  private drag: null | {
    pointer: number;
    leaf: Leaf | null;
    mode: "undecided" | "turn" | "pan";
    side: "left" | "right";
    x0: number;
    sx0: number;
    t0: number;
    time: number;
    moved: number;
    samples: { t: number; at: number }[];
  } = null;
  private disposed = false;

  constructor(
    private container: HTMLElement,
    private opts: Opts,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const canvas = this.renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.touchAction = "pan-y";
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);

    this.placeholder = this.makePlaceholder(opts.paper);
    this.scene.add(this.group);

    // soft contact shadow under the book
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: this.makeShadowTexture(),
        transparent: true,
        depthWrite: false,
      }),
    );
    this.shadow.position.z = -0.03;
    this.group.add(this.shadow);

    const H = PAGE_W * opts.ratio;
    for (let i = 0; i < opts.leaves; i++) {
      const cover = i === 0 || i === opts.leaves - 1;
      const w = cover ? PAGE_W * 1.035 : PAGE_W;
      const h = cover ? H * 1.035 : H;
      const geo = new THREE.PlaneGeometry(w, h, SEG_X, SEG_Y);
      geo.translate(w / 2, 0, 0);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          front: { value: this.placeholder },
          back: { value: this.placeholder },
          light: { value: new THREE.Vector3(-0.35, 0.55, 0.8) },
          shade: { value: 1 },
          gutter: { value: cover ? 0.25 : 1 },
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.leaves.push({
        i,
        mesh,
        w,
        h,
        stiff: cover ? 0.12 : 1,
        t: 0,
        v: 0,
        target: 0,
        curl: 0,
        bias: 0,
        peel: 0,
        peelTarget: 0,
        dragging: false,
        dirty: true,
        tex: { gen: 0 },
      });
    }

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(container);
    this.fit();
    this.bind();
    this.ensureTextures();
    this.layoutAll();
    this.emit();
  }

  /* ---------------------------------------------------------------- */
  /* public API                                                        */
  /* ---------------------------------------------------------------- */

  setActive(on: boolean) {
    if (on === this.active || this.disposed) return;
    this.active = on;
    if (on) {
      this.last = performance.now();
      this.dirty = true;
      this.raf = requestAnimationFrame(this.tick);
    } else cancelAnimationFrame(this.raf);
  }

  get turned() {
    return this.leaves.filter((l) => l.target === 1).length;
  }

  next() {
    const n = this.leaves.length;
    const turned = this.turned;
    if (this.single && this.focus === "left" && turned < n && turned > 0) {
      this.focus = "right";
      this.dirty = true;
      this.emit();
      return;
    }
    const leaf = this.leaves.find((l) => l.target === 0);
    if (!leaf) return;
    this.turn(leaf, 1);
  }

  prev() {
    const turned = this.turned;
    if (this.single && this.focus === "right" && turned > 0 && turned < this.leaves.length) {
      this.focus = "left";
      this.dirty = true;
      this.emit();
      return;
    }
    const leaf = [...this.leaves].reverse().find((l) => l.target === 1);
    if (!leaf) return;
    this.turn(leaf, 0);
  }

  /** riffle through pages to a given number of turned leaves */
  goTo(turnedTarget: number) {
    const cur = this.turned;
    const delay = 75;
    if (turnedTarget > cur) {
      for (let k = 0; k < turnedTarget - cur; k++) {
        window.setTimeout(() => {
          const leaf = this.leaves.find((l) => l.target === 0);
          if (leaf) this.turn(leaf, 1, k > 0);
        }, k * delay);
      }
    } else {
      for (let k = 0; k < cur - turnedTarget; k++) {
        window.setTimeout(() => {
          const leaf = [...this.leaves].reverse().find((l) => l.target === 1);
          if (leaf) this.turn(leaf, 0, k > 0);
        }, k * delay);
      }
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.unbind();
    for (const l of this.leaves) {
      l.mesh.geometry.dispose();
      l.mesh.material.dispose();
      l.tex.front?.dispose();
      l.tex.back?.dispose();
    }
    this.shadow.geometry.dispose();
    this.shadow.material.map?.dispose();
    this.shadow.material.dispose();
    this.placeholder.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /* ---------------------------------------------------------------- */
  /* turning                                                           */
  /* ---------------------------------------------------------------- */

  private turn(leaf: Leaf, target: 0 | 1, quiet = false) {
    if (leaf.target === target) return;
    leaf.target = target;
    leaf.v += target === 1 ? 0.6 : -0.6;
    if (this.single) this.focus = target === 1 ? "left" : "right";
    const cover = leaf.i === 0 || leaf.i === this.leaves.length - 1;
    if (!quiet) this.opts.onTurn?.(leaf.i, cover);
    this.ensureTextures();
    this.emit();
    this.dirty = true;
  }

  private topRight() {
    return this.leaves.find((l) => l.target === 0 && !l.dragging) ?? null;
  }

  private topLeft() {
    for (let i = this.leaves.length - 1; i >= 0; i--) {
      const l = this.leaves[i];
      if (l.target === 1 && !l.dragging) return l;
    }
    return null;
  }

  private step(dt: number) {
    let moving = false;
    for (const l of this.leaves) {
      const prevT = l.t;
      if (!l.dragging) {
        const k = 42;
        const c = 11.5;
        const a = k * (l.target - l.t) - c * l.v;
        l.v += a * dt;
        l.t += l.v * dt;
        if (l.t < 0) {
          l.t = 0;
          if (l.v < -0.4) this.opts.onLand?.(l.i === 0 || l.i === this.leaves.length - 1);
          l.v = -l.v * 0.15;
        } else if (l.t > 1) {
          l.t = 1;
          if (l.v > 0.4) this.opts.onLand?.(l.i === 0 || l.i === this.leaves.length - 1);
          l.v = -l.v * 0.15;
        }
        const free = Math.abs(l.v) > 0.02 ? -0.34 * Math.sign(l.v) : 0;
        l.curl += (free - l.curl) * Math.min(1, dt * 7);
        if (Math.abs(l.t - l.target) < 0.0006 && Math.abs(l.v) < 0.01) {
          if (l.t !== l.target || l.curl !== 0) l.dirty = true;
          l.t = l.target;
          l.v = 0;
          if (Math.abs(l.curl) < 0.002) l.curl = 0;
        }
      }
      const pd = l.peelTarget - l.peel;
      if (Math.abs(pd) > 0.001) {
        l.peel += pd * Math.min(1, dt * 9);
        l.dirty = true;
      } else if (l.peel !== l.peelTarget) {
        l.peel = l.peelTarget;
        l.dirty = true;
      }
      if (l.t !== prevT || l.dragging || l.curl !== 0) l.dirty = true;
      if (l.dirty) moving = true;
    }

    // keep the visible part of the book centred
    const n = this.leaves.length;
    const t0 = this.leaves[0].t;
    const tl = this.leaves[n - 1].t;
    const xmin = -PAGE_W * t0;
    const xmax = PAGE_W * (1 - tl);
    let target = -(xmin + xmax) / 2;
    if (this.single) {
      const turned = this.turned;
      if (turned > 0 && turned < n) target = this.focus === "right" ? -PAGE_W / 2 : PAGE_W / 2;
      target += this.panOffset;
    }
    const ga = 60 * (target - this.groupX) - 15 * this.groupV;
    this.groupV += ga * dt;
    this.groupX += this.groupV * dt;
    if (Math.abs(target - this.groupX) > 0.0005 || Math.abs(this.groupV) > 0.001) moving = true;
    this.group.position.x = this.groupX;
    const sw = xmax - xmin;
    this.shadow.scale.set(sw + 0.32, this.leaves[1]?.h * 1.24 || 1.6, 1);
    this.shadow.position.x = (xmin + xmax) / 2;

    return moving;
  }

  /** rebuild a leaf's bent geometry */
  private deform(l: Leaf) {
    const pos = l.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const n = this.leaves.length;
    const peelDir = l.target === 0 ? 1 : -1;
    const t = Math.min(1, Math.max(0, l.t + 0.05 * l.peel * peelDir));
    const curl = l.curl + 1.5 * l.peel * peelDir;
    const sinT = Math.sin(Math.PI * t);
    const ds = l.w / SEG_X;
    const st = smooth(t);
    const zBase = (n - l.i) * EPS * (1 - st) + l.i * EPS * st + 0.012 * sinT;
    for (let iy = 0; iy <= SEG_Y; iy++) {
      const vNorm = 1 - (2 * iy) / SEG_Y;
      const rowCurl = curl * l.stiff * (1 + l.bias * vNorm * 0.85);
      let x = 0;
      let z = 0;
      const row = iy * (SEG_X + 1);
      const y = (vNorm * l.h) / 2;
      arr[row * 3] = 0;
      arr[row * 3 + 1] = y;
      arr[row * 3 + 2] = zBase;
      for (let ix = 1; ix <= SEG_X; ix++) {
        const um = (ix - 0.5) / SEG_X;
        const tt = Math.min(1, Math.max(0, t + rowCurl * sinT * (um - 0.42)));
        const ang = Math.PI * tt;
        x += Math.cos(ang) * ds;
        z += Math.sin(ang) * ds;
        const k = (row + ix) * 3;
        arr[k] = x;
        arr[k + 1] = y;
        arr[k + 2] = z + zBase;
      }
    }
    pos.needsUpdate = true;
    l.mesh.geometry.computeVertexNormals();
    l.dirty = false;
  }

  private layoutAll() {
    for (const l of this.leaves) this.deform(l);
    this.updateVisibility();
  }

  private updateVisibility() {
    const n = this.leaves.length;
    let firstRight = -1;
    let lastLeft = -1;
    for (const l of this.leaves) {
      if (l.t === 0 && firstRight === -1) firstRight = l.i;
      if (l.t === 1) lastLeft = l.i;
    }
    for (const l of this.leaves) {
      const cover = l.i === 0 || l.i === n - 1;
      let visible = true;
      if (!cover) {
        if (l.t === 0 && firstRight !== -1 && l.i > firstRight + 1) visible = false;
        if (l.t === 1 && lastLeft !== -1 && l.i < lastLeft - 1) visible = false;
      }
      l.mesh.visible = visible;
      // the page under a turning leaf darkens a little
      l.mesh.material.uniforms.shade.value = 1;
    }
    for (const l of this.leaves) {
      if (l.t > 0 && l.t < 1) {
        const s = 1 - 0.28 * Math.sin(Math.PI * l.t);
        const under = l.target === 1 ? this.leaves[l.i + 1] : this.leaves[l.i - 1];
        if (under) under.mesh.material.uniforms.shade.value = Math.min(under.mesh.material.uniforms.shade.value, s);
      }
    }
  }

  private tick = (now: number) => {
    if (!this.active || this.disposed) return;
    const dt = Math.min(0.033, (now - this.last) / 1000);
    this.last = now;
    const sub = 2;
    let moving = false;
    for (let i = 0; i < sub; i++) moving = this.step(dt / sub) || moving;
    if (moving || this.dirty) {
      for (const l of this.leaves) if (l.dirty) this.deform(l);
      this.updateVisibility();
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
      this.emit();
    }
    this.raf = requestAnimationFrame(this.tick);
  };

  /* ---------------------------------------------------------------- */
  /* textures                                                          */
  /* ---------------------------------------------------------------- */

  private ensureTextures() {
    const n = this.leaves.length;
    const turned = this.turned;
    const keep = (i: number) => i === 0 || i === n - 1 || Math.abs(i - turned) <= 4;
    const want = (i: number) => i === 0 || i === n - 1 || (i >= turned - 2 && i <= turned + 2);
    for (const l of this.leaves) {
      if (want(l.i) && !l.tex.front && !l.tex.loading) void this.loadLeaf(l);
      if (!keep(l.i) && l.tex.front) {
        l.tex.gen += 1;
        l.tex.front.dispose();
        l.tex.back?.dispose();
        l.tex.front = undefined;
        l.tex.back = undefined;
        l.mesh.material.uniforms.front.value = this.placeholder;
        l.mesh.material.uniforms.back.value = this.placeholder;
      }
    }
  }

  private async loadLeaf(l: Leaf) {
    l.tex.loading = true;
    const gen = l.tex.gen;
    try {
      const [f, b] = await Promise.all([
        this.opts.renderFace(l.i, "front"),
        this.opts.renderFace(l.i, "back"),
      ]);
      if (this.disposed || gen !== l.tex.gen) return;
      l.tex.front = this.toTexture(f);
      l.tex.back = this.toTexture(b);
      l.mesh.material.uniforms.front.value = l.tex.front;
      l.mesh.material.uniforms.back.value = l.tex.back;
      this.dirty = true;
    } catch {
      /* keep the placeholder */
    } finally {
      l.tex.loading = false;
    }
  }

  private toTexture(c: HTMLCanvasElement) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = Math.min(8, this.maxAniso);
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.needsUpdate = true;
    return t;
  }

  private makePlaceholder(color: string) {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 86;
    const g = c.getContext("2d")!;
    g.fillStyle = color;
    g.fillRect(0, 0, 64, 86);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    return t;
  }

  private makeShadowTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    grad.addColorStop(0, "rgba(0,0,0,0.55)");
    grad.addColorStop(0.55, "rgba(0,0,0,0.3)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    return t;
  }

  /* ---------------------------------------------------------------- */
  /* layout                                                            */
  /* ---------------------------------------------------------------- */

  private fit() {
    const r = this.container.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const wasSingle = this.single;
    const H = PAGE_W * this.opts.ratio;
    // one page at a time only when a two-page spread would make pages much smaller
    const spreadPage = Math.min(w / 2.24, h / 1.2 / this.opts.ratio);
    const singlePage = Math.min(w / 1.14, h / 1.2 / this.opts.ratio);
    this.single = spreadPage < singlePage * 0.72;
    if (this.single !== wasSingle) this.focus = this.turned > 0 ? "left" : "right";
    const needW = (this.single ? 1.14 : 2.24) * PAGE_W;
    const needH = H * 1.2;
    const tanHalf = Math.tan(((FOV / 2) * Math.PI) / 180);
    const dist = Math.max(needW / (2 * tanHalf * this.camera.aspect), needH / (2 * tanHalf));
    this.camera.position.set(0, -dist * Math.sin(TILT), dist * Math.cos(TILT));
    this.camera.lookAt(0, -0.02, 0);
    this.camera.updateProjectionMatrix();
    this.dirty = true;
    if (!this.active) this.renderer.render(this.scene, this.camera);
    this.emit();
  }

  private emit() {
    const s: BookState = {
      turned: this.turned,
      total: this.leaves.length,
      single: this.single,
      focus: this.focus,
    };
    const key = JSON.stringify(s);
    if (key === this.lastState) return;
    this.lastState = key;
    this.opts.onState?.(s);
  }

  /* ---------------------------------------------------------------- */
  /* input                                                             */
  /* ---------------------------------------------------------------- */

  private toBook(clientX: number, clientY: number) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - r.left) / r.width) * 2 - 1,
      -(((clientY - r.top) / r.height) * 2 - 1),
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.plane, p)) return null;
    return { x: p.x - this.group.position.x, y: p.y };
  }

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const p = this.toBook(e.clientX, e.clientY);
    if (!p) return;
    const H = PAGE_W * this.opts.ratio;
    if (Math.abs(p.y) > H * 0.56 || Math.abs(p.x) > PAGE_W * 1.08) return;
    const side: "left" | "right" = p.x >= 0 ? "right" : "left";
    this.drag = {
      pointer: e.pointerId,
      leaf: null,
      mode: "undecided",
      side,
      x0: p.x,
      sx0: e.clientX,
      t0: 0,
      time: performance.now(),
      moved: 0,
      samples: [],
    };
    this.renderer.domElement.setPointerCapture(e.pointerId);
    this.clearPeel();
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.pointer !== e.pointerId) {
      if (e.pointerType === "mouse") this.hover(e);
      return;
    }
    const p = this.toBook(e.clientX, e.clientY);
    if (!p) return;
    const dx = p.x - d.x0;
    d.moved = Math.max(d.moved, Math.abs(e.clientX - d.sx0));
    if (d.mode === "undecided") {
      if (d.moved < 6) return;
      // decide what this gesture does
      const forward = dx < 0;
      let leaf: Leaf | null = null;
      if (this.single) {
        const turned = this.turned;
        const n = this.leaves.length;
        const midBook = turned > 0 && turned < n;
        if (forward && (this.focus === "right" || !midBook)) leaf = this.topRight();
        else if (!forward && (this.focus === "left" || !midBook)) leaf = this.topLeft();
        if (!leaf && midBook) d.mode = "pan";
      } else {
        leaf = d.side === "right" ? this.topRight() : this.topLeft();
      }
      if (leaf) {
        d.mode = "turn";
        d.leaf = leaf;
        d.t0 = leaf.t;
        leaf.dragging = true;
        this.opts.onTurn?.(leaf.i, leaf.i === 0 || leaf.i === this.leaves.length - 1);
      } else if (d.mode !== "pan") {
        d.mode = "pan";
      }
    }
    if (d.mode === "turn" && d.leaf) {
      const l = d.leaf;
      const t = Math.min(1, Math.max(0, d.t0 - (dx / (2 * PAGE_W)) * 1.2));
      l.v = 0;
      l.t = t;
      const H = PAGE_W * this.opts.ratio;
      l.bias = Math.max(-1, Math.min(1, p.y / (H / 2)));
      const dir = dx < 0 ? 1 : -1;
      l.curl += (0.6 * dir - l.curl) * 0.25;
      l.dirty = true;
      d.samples.push({ t, at: performance.now() });
      if (d.samples.length > 6) d.samples.shift();
      this.dirty = true;
    } else if (d.mode === "pan" && this.single) {
      this.panOffset = Math.max(-PAGE_W * 0.6, Math.min(PAGE_W * 0.6, dx * 0.9));
      this.dirty = true;
    }
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.pointer !== e.pointerId) return;
    this.drag = null;
    const quick = performance.now() - d.time < 380;
    if (d.mode === "undecided") {
      if (d.moved < 6 && quick) {
        if (this.single) {
          const r = this.renderer.domElement.getBoundingClientRect();
          if (e.clientX - r.left > r.width / 2) this.next();
          else this.prev();
        } else if (d.side === "right") this.next();
        else this.prev();
      }
      return;
    }
    if (d.mode === "pan") {
      const dx = this.panOffset;
      this.panOffset = 0;
      if (dx < -PAGE_W * 0.18) this.next();
      else if (dx > PAGE_W * 0.18) this.prev();
      this.dirty = true;
      return;
    }
    const l = d.leaf;
    if (!l) return;
    l.dragging = false;
    let vel = 0;
    if (d.samples.length >= 2) {
      const a = d.samples[0];
      const b = d.samples[d.samples.length - 1];
      const span = (b.at - a.at) / 1000;
      if (span > 0) vel = (b.t - a.t) / span;
    }
    l.v = Math.max(-4, Math.min(4, vel));
    let target: 0 | 1;
    if (l.target === 0) target = (l.t > 0.38 || vel > 0.9) && vel > -0.9 ? 1 : 0;
    else target = (l.t < 0.62 || vel < -0.9) && vel < 0.9 ? 0 : 1;
    if (target !== l.target) {
      l.target = target;
      if (this.single) this.focus = target === 1 ? "left" : "right";
      this.ensureTextures();
    }
    this.emit();
    this.dirty = true;
  };

  private hover(e: PointerEvent) {
    const p = this.toBook(e.clientX, e.clientY);
    const canvas = this.renderer.domElement;
    if (!p) return;
    const H = PAGE_W * this.opts.ratio;
    const onBook = Math.abs(p.y) < H / 2 && Math.abs(p.x) < PAGE_W;
    canvas.style.cursor = onBook ? "grab" : "default";
    const right = this.topRight();
    const left = this.topLeft();
    const nearRight = onBook && p.x > PAGE_W * 0.78;
    const nearLeft = onBook && p.x < -PAGE_W * 0.78;
    for (const l of this.leaves) l.peelTarget = 0;
    if (nearRight && right) {
      right.peelTarget = 1;
      right.bias = Math.max(-1, Math.min(1, p.y / (H / 2)));
    }
    if (nearLeft && left) {
      left.peelTarget = 1;
      left.bias = Math.max(-1, Math.min(1, p.y / (H / 2)));
    }
    this.dirty = true;
  }

  private clearPeel = () => {
    for (const l of this.leaves) l.peelTarget = 0;
    this.renderer.domElement.style.cursor = "default";
    this.dirty = true;
  };

  private bind() {
    const c = this.renderer.domElement;
    c.addEventListener("pointerdown", this.onDown);
    c.addEventListener("pointermove", this.onMove);
    c.addEventListener("pointerup", this.onUp);
    c.addEventListener("pointercancel", this.onUp);
    c.addEventListener("pointerleave", this.clearPeel);
  }

  private unbind() {
    const c = this.renderer.domElement;
    c.removeEventListener("pointerdown", this.onDown);
    c.removeEventListener("pointermove", this.onMove);
    c.removeEventListener("pointerup", this.onUp);
    c.removeEventListener("pointercancel", this.onUp);
    c.removeEventListener("pointerleave", this.clearPeel);
  }
}

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}
