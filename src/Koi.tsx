import { createEffect, createSignal } from 'solid-js';
import * as stylex from '@stylexjs/stylex';

const NODES = 22;
const TAU = Math.PI * 2;
const MAX_DPR = 2;
const GLYPHS = ".'`:;!otS%X8#@";
const SUBSAMPLES = [0.25, 0.25, 0.75, 0.25, 0.25, 0.75, 0.75, 0.75];
const INTERACTIVE = 'a, button, input, textarea, select, label, summary, [role="button"], [data-stream-tile], .projects-marquee-popup';
const DESKTOP_GUTTER_MIN_W = 1020;

type Rgb = [number, number, number];
type Box = { left: number; top: number; right: number; bottom: number };
type Patch = { s: number; v: number; rs: number; rv: number; tone: 'crimson' | 'amber' | 'pearl' };
type Ripple = { x: number; y: number; born: number; strength: number };
type KoiState = {
  id: number;
  length: number;
  nodes: Float32Array;
  heading: number;
  speed: number;
  phase: number;
  turn: number;
  wander: number;
  curiosity: number;
  depth: number;
  depthTarget: number;
  depthMax: number;
  nextDive: number;
  beat: number;
  burstUntil: number;
  nextBurst: number;
  finPhase: number;
  startle: number;
  fleeX: number;
  fleeY: number;
};

// Bright daylight palette (#f7faf9 sea-air paper, vivid coral-vermilion koi) + cool ocean-slate night variant.
const DAY_PALETTE = {
  bg: [247, 250, 249] as Rgb,
  haloFill: [34, 121, 181] as Rgb,
  haloStroke: 'rgb(34,121,181)',
  haloAlpha: 0.08,
  pearl: [255, 249, 244] as Rgb,
  glowText: [255, 252, 248] as Rgb,
  darkInk: [92, 34, 20] as Rgb,
  crimson: [
    [223, 91, 54],
    [232, 108, 66],
    [240, 128, 86],
    [246, 152, 112],
  ] as Rgb[],
  amber: [
    [232, 134, 72],
    [240, 158, 96],
    [246, 184, 128],
    [252, 212, 174],
  ] as Rgb[],
};
const NIGHT_PALETTE = {
  bg: [14, 22, 33] as Rgb,
  haloFill: [10, 18, 28] as Rgb,
  haloStroke: 'rgb(200,224,244)',
  haloAlpha: 0.42,
  pearl: [226, 238, 248] as Rgb,
  glowText: [255, 242, 228] as Rgb,
  darkInk: [30, 22, 20] as Rgb,
  crimson: [
    [138, 42, 40],
    [186, 56, 46],
    [222, 82, 58],
    [248, 122, 84],
  ] as Rgb[],
  amber: [
    [176, 86, 48],
    [216, 126, 72],
    [244, 162, 108],
    [252, 198, 152],
  ] as Rgb[],
};
const activePalette = () => (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? NIGHT_PALETTE : DAY_PALETTE);

const styles = stylex.create({
  pond: { position: 'fixed', inset: 0, width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 0, overflow: 'hidden' },
  canvas: { display: 'block', width: '100%', height: '100%' },
});

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const angleDiff = (a: number, b: number) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
function hash3(x: number, y: number, z: number) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function valueNoise(x: number, y: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = smoothstep(0, 1, x - xi);
  const v = smoothstep(0, 1, y - yi);
  const a = hash3(xi, yi, seed);
  const b = hash3(xi + 1, yi, seed);
  const c = hash3(xi, yi + 1, seed);
  const d = hash3(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [
  (a[0] + (b[0] - a[0]) * k) | 0,
  (a[1] + (b[1] - a[1]) * k) | 0,
  (a[2] + (b[2] - a[2]) * k) | 0,
];
const packRgb = (c: Rgb) => (c[0] << 16) | (c[1] << 8) | c[2];
function ramp(stops: Rgb[], t: number): Rgb {
  const x = clamp(t, 0, 1) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
}

// Sleek, sinuous koi silhouette modeled after 023's slender top-down koi.
function bodyHalfWidth(s: number) {
  if (s < 0.1) return 0.092 * Math.pow(Math.sin(((s / 0.1) * Math.PI) / 2), 0.6);
  if (s < 0.28) return 0.092 + 0.01 * smoothstep(0.1, 0.28, s);
  return 0.026 + 0.076 * (1 - smoothstep(0.28, 0.78, s));
}
function inFin(s: number, a: number, rootS: number, angle: number, reach: number, width: number) {
  const rootA = bodyHalfWidth(rootS) * 0.85;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const du = s - rootS;
  const da = a - rootA;
  const along = du * ca + da * sa - reach;
  const perp = -du * sa + da * ca;
  return (along / reach) ** 2 + (perp / width) ** 2 <= 1;
}
function classifyPoint(s: number, a: number, past: number, flare: number): { flag: number; across: number } {
  if (s <= 0.78) {
    const w = bodyHalfWidth(s);
    if (a <= w) return { flag: 1, across: a / w };
  }
  if (s > 0.72 && past <= 0) {
    const tw = (0.022 + 0.115 * Math.pow(smoothstep(0.74, 1, s), 0.85)) * flare;
    if (a <= tw && s <= 0.88 + 0.12 * (a / tw)) return { flag: 2, across: 1 };
  }
  if (inFin(s, a, 0.22, 0.92 + 0.45 * (flare - 1), 0.058 * flare, 0.032)) return { flag: 2, across: 1 };
  return { flag: 0, across: 1 };
}

function makePatches(id: number): Patch[] {
  const r = (j: number) => hash3(id, j, 73);
  return [
    { s: 0.11, v: (r(1) - 0.5) * 0.02, rs: 0.095, rv: 0.075, tone: 'crimson' },
    { s: 0.3, v: 0.02, rs: 0.1, rv: 0.068, tone: 'pearl' },
    { s: 0.48, v: (r(2) - 0.5) * 0.03, rs: 0.12, rv: 0.07, tone: 'amber' },
    { s: 0.66, v: (r(3) - 0.5) * 0.025, rs: 0.1, rv: 0.055, tone: 'crimson' },
  ];
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function lineGlyph(dx: number, dy: number) {
  const d = Math.hypot(dx, dy) || 1;
  if (Math.abs(dy) < 0.38 * d) return '-';
  if (Math.abs(dx) < 0.38 * d) return '|';
  return dx * dy > 0 ? '\\' : '/';
}

function measureRects(selector: string): Box[] {
  return Array.from(document.querySelectorAll(selector), el => el.getBoundingClientRect())
    .filter(b => b.width > 0 && b.height > 0)
    .map(b => ({ left: b.left, top: b.top, right: b.right, bottom: b.bottom }));
}

export function Koi() {
  let canvas: HTMLCanvasElement | undefined;
  const [visible, setVisible] = createSignal(true);
  let onToggle: ((next: boolean, x: number, y: number) => void) | undefined;

  createEffect(() => true, () => {
    let hasDown = false;
    let downX = 0;
    let downY = 0;
    const onPointerDown = (event: PointerEvent) => { hasDown = true; downX = event.clientX; downY = event.clientY; };
    const onClick = (event: MouseEvent) => {
      const moved = hasDown && Math.hypot(event.clientX - downX, event.clientY - downY) > 6;
      hasDown = false;
      if (moved) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(INTERACTIVE)) return;
      if (window.getSelection()?.toString().trim()) return;
      let next = true;
      setVisible(current => { next = !current; return next; });
      onToggle?.(next, event.clientX, event.clientY);
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('click', onClick);
    };
  });

  createEffect(() => true, () => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = window.innerWidth || 1200;
    let height = window.innerHeight || 800;
    let dpr = 1;
    let cw = 10;
    let ch = 13;
    let cols = 0;
    let rows = 0;
    let raf = 0;
    let last = 0;
    let acc = 0;
    let time = 0;
    let frames = 0;
    let opacity = 1;
    let targetOpacity = 1;
    let lastPointerTime = 0;

    let cellDim = new Float32Array(0);
    const touched: number[] = [];
    let cellGlyph = new Uint16Array(0);
    let cellColor = new Uint32Array(0);
    let cellAlpha = new Float32Array(0);
    let cellTile = new Uint32Array(0);
    let cellRim = new Uint32Array(0);
    let cellTileAlpha = new Float32Array(0);
    let cellBloom = new Uint8Array(0);
    let cellHalo = new Float32Array(0);
    const spine = new Float32Array(NODES * 2);
    const arc = new Float32Array(NODES);
    let arcTotal = 1;
    const styleCache = new Map<number, string>();
    const patchCache = new Map<number, Patch[]>();
    const pointer = { x: 0, y: 0, speed: 0, active: false };
    let blockBoxes: Box[] = [];
    let riverBoxes: Box[] = [];
    let boundsDirty = true;
    const ripples: Ripple[] = [];
    let kois: KoiState[] = [];

    const rgbStyle = (rgb: number) => {
      let val = styleCache.get(rgb);
      if (!val) { val = `rgb(${rgb >>> 16},${(rgb >>> 8) & 255},${rgb & 255})`; styleCache.set(rgb, val); }
      return val;
    };

    function seedKoi() {
      const minSide = Math.min(width, height);
      const baseLen = clamp(minSide * 0.44, 195, 330);
      const wide = width >= DESKTOP_GUTTER_MIN_W;
      const count = wide ? 2 : 1;
      const spawns: [number, number, number][] = wide
        ? [[0.11, 0.44, -0.35], [0.89, 0.58, 2.75]]
        : [[0.5, 0.24, 0.2]];
      kois = Array.from({ length: count }, (_, i) => {
        const length = baseLen * (i === 1 ? 0.88 : 1.0);
        const [sx, sy, sh] = spawns[i % spawns.length];
        const heading = sh + rand(-0.22, 0.22);
        const x = width * sx;
        const y = height * sy;
        const nodes = new Float32Array(NODES * 2);
        const seg = length / (NODES - 1);
        for (let n = 0; n < NODES; n++) {
          nodes[n * 2] = x - Math.cos(heading) * seg * n;
          nodes[n * 2 + 1] = y - Math.sin(heading) * seg * n;
        }
        return {
          id: i + 1,
          length,
          nodes,
          heading,
          speed: 22,
          phase: rand(0, TAU),
          turn: 0,
          wander: 0,
          curiosity: rand(0.35, 0.85),
          depth: i === 1 ? 0.74 : 0.92,
          depthTarget: rand(0.7, 1),
          depthMax: i === 1 ? 0.84 : 1,
          nextDive: rand(6, 16),
          beat: 0.5,
          burstUntil: 0,
          nextBurst: rand(0, 2.5),
          finPhase: rand(0, TAU),
          startle: 0,
          fleeX: 0,
          fleeY: 0,
        };
      });
    }

    function measureContent() {
      boundsDirty = false;
      blockBoxes = measureRects('[data-koi-block]');
      riverBoxes = measureRects('[data-koi-river]');
      cellDim.fill(1);
      const wide = width >= DESKTOP_GUTTER_MIN_W;
      // On narrow screens (no side gutters), zero out the ENTIRE viewport band starting at the first non-river block (#writing onward)
      // so koi never squeeze into the narrow 20px outer padding beside reading text.
      if (!wide) {
        const writingEl = document.getElementById('writing');
        const writingTop = writingEl ? writingEl.getBoundingClientRect().top : height;
        const cutRow = Math.max(0, Math.floor((writingTop - ch * 1.5) / ch));
        for (let r = cutRow; r < rows; r++) {
          for (let c = 0; c < cols; c++) cellDim[r * cols + c] = 0;
        }
        for (const b of blockBoxes) {
          const r0 = Math.max(0, Math.floor((b.top - ch) / ch));
          const r1 = Math.min(rows - 1, Math.floor((b.bottom + ch) / ch));
          for (let r = r0; r <= r1; r++) {
            for (let c = 0; c < cols; c++) cellDim[r * cols + c] = 0;
          }
        }
      } else {
        // On desktop, strictly mask all content blocks to 0 with generous breathing padding so koi stay in sunlit side gutters.
        const blockPad = cw * 3.0;
        for (const b of blockBoxes) {
          const c0 = Math.max(0, Math.floor((b.left - blockPad) / cw));
          const c1 = Math.min(cols - 1, Math.floor((b.right + blockPad) / cw));
          const r0 = Math.max(0, Math.floor((b.top - blockPad) / ch));
          const r1 = Math.min(rows - 1, Math.floor((b.bottom + blockPad) / ch));
          for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
              const x = c * cw + cw / 2;
              const y = r * ch + ch / 2;
              const d = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom));
              const idx = r * cols + c;
              cellDim[idx] = Math.min(cellDim[idx], smoothstep(0, blockPad, d));
            }
          }
        }
      }
      const riverFloor = 0.58;
      const riverPad = cw * 2.5;
      for (const b of riverBoxes) {
        const c0 = Math.max(0, Math.floor((b.left - riverPad) / cw));
        const c1 = Math.min(cols - 1, Math.floor((b.right + riverPad) / cw));
        const r0 = Math.max(0, Math.floor((b.top - riverPad) / ch));
        const r1 = Math.min(rows - 1, Math.floor((b.bottom + riverPad) / ch));
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const x = c * cw + cw / 2;
            const y = r * ch + ch / 2;
            const d = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom));
            const idx = r * cols + c;
            cellDim[idx] = Math.min(cellDim[idx], riverFloor + (1 - riverFloor) * smoothstep(0, riverPad, d));
          }
        }
      }
    }

    function stepKoi(k: KoiState, dt: number) {
      const L = k.length;
      const nodes = k.nodes;
      const hx = nodes[0];
      const hy = nodes[1];
      const wide = width >= DESKTOP_GUTTER_MIN_W;
      let dx = Math.cos(k.heading);
      let dy = Math.sin(k.heading);

      k.wander = clamp(k.wander + (Math.random() - 0.5) * dt * 2.2, -0.85, 0.85);
      dx += Math.cos(k.heading + k.wander) * 0.55;
      dy += Math.sin(k.heading + k.wander) * 0.55;

      const pDist = Math.hypot(pointer.x - hx, pointer.y - hy);
      if (pointer.active && pointer.speed > 1100 && pDist < L * 0.85) {
        k.startle = 1;
        k.fleeX = pointer.x;
        k.fleeY = pointer.y;
      }
      k.startle = Math.max(0, k.startle - dt * 0.6);
      const fleeing = k.startle > 0.3;

      if (fleeing) {
        const ox = hx - k.fleeX;
        const oy = hy - k.fleeY;
        const d = Math.hypot(ox, oy) || 1;
        dx += (ox / d) * 4 * k.startle;
        dy += (oy / d) * 4 * k.startle;
      } else if (pointer.active && pDist < 260) {
        const tx = pointer.x - hx;
        const ty = pointer.y - hy;
        const d = pDist || 1;
        const w = k.curiosity * (1 - d / 260) * 1.4;
        const near = clamp(d / (L * 0.65), 0, 1);
        dx += ((tx / d) * near - (ty / d) * (1 - near)) * w;
        dy += ((ty / d) * near + (tx / d) * (1 - near)) * w;
      }

      for (const other of kois) {
        if (other === k) continue;
        const oxh = other.nodes[0];
        const oyh = other.nodes[1];
        if (Math.abs(oxh - hx) > L * 2 || Math.abs(oyh - hy) > L * 2) continue;
        for (let n = 0; n < NODES; n += 3) {
          const ox = hx - other.nodes[n * 2];
          const oy = hy - other.nodes[n * 2 + 1];
          const d = Math.hypot(ox, oy);
          const range = (L + other.length) * 0.25;
          if (d < range && d > 1e-3) {
            const w = (1 - d / range) * 2.1;
            dx += (ox / d) * w;
            dy += (oy / d) * w;
          }
        }
      }

      // Hard exclusion steering around all content blocks on EVERY width.
      const avoidMargin = wide ? L * 0.48 : L * 0.36;
      const avoidStrength = wide ? 4.2 : 3.8;
      for (const b of blockBoxes) {
        let ox = hx - clamp(hx, b.left, b.right);
        let oy = hy - clamp(hy, b.top, b.bottom);
        let d = Math.hypot(ox, oy);
        if (d > avoidMargin) continue;
        if (d < 1e-3) {
          const edges = [b.left - hx, hx - b.right, b.top - hy, hy - b.bottom];
          const nearest = edges.indexOf(Math.max(...edges));
          ox = nearest === 0 ? -1 : nearest === 1 ? 1 : 0;
          oy = nearest === 2 ? -1 : nearest === 3 ? 1 : 0;
          d = 0;
        }
        const len = Math.hypot(ox, oy) || 1;
        const w = (1 - d / avoidMargin) * avoidStrength;
        dx += (ox / len) * w;
        dy += (oy / len) * w;
      }

      // Gently turn inward near screen edges WITHOUT steering across center content blocks.
      const edgePad = Math.max(24, cw * 3);
      if (hx < edgePad) dx += ((edgePad - hx) / edgePad) * 3.2;
      else if (hx > width - edgePad) dx -= ((hx - (width - edgePad)) / edgePad) * 3.2;
      if (hy < edgePad) dy += ((edgePad - hy) / edgePad) * 3.2;
      else if (hy > height - edgePad) dy -= ((hy - (height - edgePad)) / edgePad) * 3.2;

      const desired = Math.atan2(dy, dx);
      const agility = Math.min(fleeing ? 2.8 : 0.9, (k.speed / L) * 3.8);
      const maxTurn = agility * dt;
      const turned = clamp(angleDiff(k.heading, desired), -maxTurn, maxTurn);
      k.heading += turned;
      k.turn += (turned / dt - k.turn) * Math.min(1, dt * 3);

      if (time > k.nextBurst && time > k.burstUntil) {
        k.burstUntil = time + rand(0.7, 1.5);
        k.nextBurst = k.burstUntil + rand(1.4, 3.8);
      }
      const bursting = fleeing || time < k.burstUntil;
      k.beat += ((bursting ? 1 : 0) - k.beat) * Math.min(1, dt * 3);

      const cruise = 13 + L * 0.05;
      const targetSpeed = fleeing ? cruise * 2.5 : bursting ? cruise * 1.3 : cruise * 0.48;
      k.speed += (targetSpeed - k.speed) * Math.min(1, dt * (bursting ? 1.6 : 0.35));
      k.phase += dt * (0.65 + k.beat * (2.2 + k.speed / 11));
      k.finPhase += dt * 2.3;

      if (time > k.nextDive) { k.depthTarget = rand(0.62, k.depthMax); k.nextDive = time + rand(8, 18); }
      k.depth += (k.depthTarget - k.depth) * Math.min(1, dt * 0.18);

      let nextHx = nodes[0] + Math.cos(k.heading) * k.speed * dt;
      let nextHy = nodes[1] + Math.sin(k.heading) * k.speed * dt;
      // Hard positional clamp: never let the koi head penetrate writing/activity/footer blocks even when startled.
      const hardPad = cw * 3.2;
      for (const b of blockBoxes) {
        const l = b.left - hardPad;
        const r = b.right + hardPad;
        const t = b.top - hardPad;
        const bt = b.bottom + hardPad;
        if (nextHx > l && nextHx < r && nextHy > t && nextHy < bt) {
          const dl = nextHx - l;
          const dr = r - nextHx;
          const dtEdge = nextHy - t;
          const db = bt - nextHy;
          const m = Math.min(dl, dr, dtEdge, db);
          if (m === dl) { nextHx = l; k.heading = Math.atan2(Math.sin(k.heading), -Math.abs(Math.cos(k.heading))); }
          else if (m === dr) { nextHx = r; k.heading = Math.atan2(Math.sin(k.heading), Math.abs(Math.cos(k.heading))); }
          else if (m === dtEdge) { nextHy = t; k.heading = Math.atan2(-Math.abs(Math.sin(k.heading)), Math.cos(k.heading)); }
          else { nextHy = bt; k.heading = Math.atan2(Math.abs(Math.sin(k.heading)), Math.cos(k.heading)); }
        }
      }
      nodes[0] = clamp(nextHx, 8, Math.max(8, width - 8));
      nodes[1] = clamp(nextHy, 8, Math.max(8, height - 8));
      const seg = L / (NODES - 1);
      let prevAngle = k.heading + Math.PI;
      for (let n = 1; n < NODES; n++) {
        const px = nodes[(n - 1) * 2];
        const py = nodes[(n - 1) * 2 + 1];
        let angle = Math.atan2(nodes[n * 2 + 1] - py, nodes[n * 2] - px);
        angle = prevAngle + clamp(angleDiff(prevAngle, angle), -0.15, 0.15);
        nodes[n * 2] = px + Math.cos(angle) * seg;
        nodes[n * 2 + 1] = py + Math.sin(angle) * seg;
        prevAngle = angle;
      }
    }

    function stepWorld(dt: number) {
      time += dt;
      pointer.speed *= Math.exp(-dt * 8);
      for (const k of kois) stepKoi(k, dt);
      for (let i = ripples.length - 1; i >= 0; i--) {
        if (time - ripples[i].born >= 1.3 + ripples[i].strength * 1.0) ripples.splice(i, 1);
      }
    }

    function sampleSpine(px: number, py: number, L: number, flareL: number, flareR: number, from = 0, to = NODES - 2) {
      let best = Infinity;
      let bestS = 0;
      let bestSign = 1;
      let past = 0;
      let hitTx = 1;
      let hitTy = 0;
      let hitSeg = 0;
      for (let n = from; n <= to; n++) {
        const ax = spine[n * 2];
        const ay = spine[n * 2 + 1];
        const sx = spine[(n + 1) * 2] - ax;
        const sy = spine[(n + 1) * 2 + 1] - ay;
        const len2 = sx * sx + sy * sy || 1;
        const raw = ((px - ax) * sx + (py - ay) * sy) / len2;
        const u = clamp(raw, 0, 1);
        const d2 = (px - ax - sx * u) ** 2 + (py - ay - sy * u) ** 2;
        if (d2 < best) {
          const len = Math.sqrt(len2);
          best = d2;
          bestS = (arc[n] + u * len) / arcTotal;
          bestSign = sx * (py - ay) - sy * (px - ax) >= 0 ? 1 : -1;
          past = n === NODES - 2 ? Math.max(0, raw - 1) * len : 0;
          hitTx = sx / len;
          hitTy = sy / len;
          hitSeg = n;
        }
      }
      const dist = Math.sqrt(best);
      const hit = classifyPoint(bestS, dist / L, past / L, bestSign > 0 ? flareL : flareR);
      return { ...hit, s: bestS, v: dist * bestSign, dist, tx: hitTx, ty: hitTy, seg: hitSeg };
    }

    function markCell(idx: number) {
      if (cellGlyph[idx] === 0 && cellTileAlpha[idx] === 0 && cellHalo[idx] === 0) touched.push(idx);
    }

    function rasterizeKoi(k: KoiState, pal: typeof DAY_PALETTE) {
      const L = k.length;
      const nodes = k.nodes;
      const swim = 0.25 + 1.0 * k.beat;
      for (let n = 0; n < NODES; n++) {
        const s = n / (NODES - 1);
        const a = Math.max(0, n - 1);
        const b = Math.min(NODES - 1, n + 1);
        let tx = nodes[a * 2] - nodes[b * 2];
        let ty = nodes[a * 2 + 1] - nodes[b * 2 + 1];
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        const amp = L * 0.042 * (0.04 + 0.96 * Math.pow(s, 2.1)) * swim;
        const off = amp * Math.sin(k.phase - s * 4.6);
        spine[n * 2] = nodes[n * 2] - ty * off;
        spine[n * 2 + 1] = nodes[n * 2 + 1] + tx * off;
      }
      arc[0] = 0;
      for (let n = 1; n < NODES; n++) {
        arc[n] = arc[n - 1] + Math.hypot(spine[n * 2] - spine[(n - 1) * 2], spine[n * 2 + 1] - spine[(n - 1) * 2 + 1]);
      }
      arcTotal = arc[NODES - 1] || 1;
      const spread = 1 - 0.22 * k.beat;
      const scull = 0.16 * (1 - k.beat) * Math.sin(k.finPhase);
      const bank = clamp(k.turn * 0.55, -0.32, 0.32);
      const flareL = spread + scull - bank;
      const flareR = spread - scull + bank;

      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let n = 0; n < NODES; n++) {
        minX = Math.min(minX, spine[n * 2]); maxX = Math.max(maxX, spine[n * 2]);
        minY = Math.min(minY, spine[n * 2 + 1]); maxY = Math.max(maxY, spine[n * 2 + 1]);
      }
      const haloPad = cw * 4.2;
      const reach = L * 0.2 + haloPad;
      const c0 = Math.max(0, Math.floor((minX - reach) / cw));
      const c1 = Math.min(cols - 1, Math.floor((maxX + reach) / cw));
      const r0 = Math.max(0, Math.floor((minY - reach) / ch));
      const r1 = Math.min(rows - 1, Math.floor((maxY + reach) / ch));
      if (c0 > c1 || r0 > r1) return;

      let patches = patchCache.get(k.id);
      if (!patches) { patches = makePatches(k.id); patchCache.set(k.id, patches); }
      const diag = Math.hypot(cw, ch);
      // Hazy atmospheric translucency (0.76 peak) so koi feel soft and misty rather than loud.
      const dim = 0.76 * (0.52 + 0.48 * k.depth) * opacity;

      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const x = c * cw;
          const y = r * ch;
          const center = sampleSpine(x + cw / 2, y + ch / 2, L, flareL, flareR);
          const idx = r * cols + c;

          // Darker outer keycap-grid halo tightly surrounding the koi silhouette.
          const edgeDist = Math.max(0, center.dist - L * (center.flag ? 0 : 0.1));
          if (edgeDist < haloPad) {
            const haloVal = (1 - smoothstep(0, haloPad, edgeDist)) * opacity;
            if (haloVal > 0.02) {
              markCell(idx);
              cellHalo[idx] = Math.max(cellHalo[idx], haloVal);
            }
          }

          if (!center.flag && center.dist > L * 0.18 + diag) {
            if (edgeDist > haloPad) c += Math.max(0, Math.floor((center.dist - L * 0.2 - haloPad - diag) / cw));
            continue;
          }

          const from = Math.max(0, center.seg - 2);
          const to = Math.min(NODES - 2, center.seg + 2);
          let { flag, across, s, v, tx, ty } = center;
          let hits = flag ? 1 : 0;
          const deep = flag === 1 && s > 0.04 && s < 0.74 && bodyHalfWidth(s) * L - center.dist > diag * 0.35;
          if (deep) hits = 5;
          for (let q = 0; !deep && q < SUBSAMPLES.length; q += 2) {
            const sub = sampleSpine(x + SUBSAMPLES[q] * cw, y + SUBSAMPLES[q + 1] * ch, L, flareL, flareR, from, to);
            if (!sub.flag) continue;
            if (hits === 0) ({ flag, across, s, v, tx, ty } = sub);
            hits++;
          }
          if (hits === 0) {
            // Sparse glowing scatter glyphs inside the immediate outer halo.
            const sk = hash3(c, r, Math.floor(time * 2.0) + k.id * 17);
            if (edgeDist < haloPad * 0.72 && sk < 0.14) {
              markCell(idx);
              cellGlyph[idx] = (sk < 0.04 ? ':' : sk < 0.09 ? ';' : '.').charCodeAt(0);
              cellColor[idx] = packRgb(pal.crimson[1]);
              cellAlpha[idx] = dim * 0.48 * (1 - edgeDist / (haloPad * 0.72));
            }
            continue;
          }

          const coverage = hits / 5;
          const side = v >= 0 ? 1 : -1;
          const key = (hash3(Math.round(s * 95), Math.round(v / (cw * 0.8)), k.id) * 4294967295) >>> 0;
          const vn = v / L;

          if (hits <= 2 && flag !== 2) {
            markCell(idx);
            cellTileAlpha[idx] = 0;
            cellGlyph[idx] = GLYPHS[1 + (key % 5)].charCodeAt(0);
            cellColor[idx] = packRgb(pal.crimson[2]);
            cellAlpha[idx] = dim * 0.56 * coverage;
            continue;
          }

          let tile: Rgb;
          let rim: Rgb;
          let glyphRgb: Rgb;
          let tileAlpha = dim;
          let glyphAlpha = dim;
          let lum = 0.5;

          if (flag === 2) {
            lum = 0.78 - 0.18 * (s > 0.72 ? (s - 0.72) / 0.28 : 0.4);
            tile = mix(pal.bg, pal.pearl, 0.52 + 0.34 * lum);
            rim = mix(tile, pal.glowText, 0.35);
            tileAlpha = dim * (0.44 + 0.28 * coverage);
            glyphRgb = lum > 0.7 ? pal.darkInk : mix(tile, pal.glowText, 0.55);
            glyphAlpha = dim * 0.62;
          } else {
            const wobble = (valueNoise(s * 12 + k.id, vn * 28, k.id + 5) - 0.5) * 0.45;
            const facing = side * (0.55 * ty - 0.8 * tx) * across;
            const ridge = Math.sqrt(Math.max(0, 1 - across * across));
            const sheen = Math.max(0, Math.sin(s * 10 - time * 1.6 + k.id) - 0.68) / 0.32;
            lum = clamp(0.26 + 0.52 * ridge + 0.18 * facing + sheen * 0.2, 0, 1);

            let tone: 'crimson' | 'amber' | 'pearl' = s < 0.26 || s > 0.6 ? 'crimson' : 'amber';
            for (const p of patches) {
              if (((s - p.s) / p.rs) ** 2 + ((vn - p.v) / p.rv) ** 2 < 1 + wobble) {
                tone = p.tone;
                break;
              }
            }

            if (tone === 'pearl' && lum > 0.55) {
              tile = mix(pal.amber[3], pal.pearl, clamp((lum - 0.45) * 1.4, 0.35, 0.95));
              rim = mix(tile, pal.glowText, 0.45);
              glyphRgb = pal.darkInk;
              glyphAlpha = dim * 0.72;
            } else {
              const baseStops = tone === 'crimson' ? pal.crimson : pal.amber;
              tile = ramp(baseStops, lum);
              rim = mix(tile, pal.glowText, 0.28);
              glyphRgb = mix(tile, pal.glowText, 0.56 + 0.16 * lum);
              glyphAlpha = dim * 0.78;
            }
            tileAlpha = dim * (0.72 + 0.22 * coverage);
          }

          const gIdx = clamp(Math.floor(lum * (GLYPHS.length - 1)) + ((key >>> 3) % 3) - 1, 2, GLYPHS.length - 1);
          markCell(idx);
          cellTile[idx] = packRgb(tile);
          cellRim[idx] = packRgb(rim);
          cellTileAlpha[idx] = tileAlpha;
          cellBloom[idx] = flag === 1 && lum > 0.6 ? 1 : 0;
          cellGlyph[idx] = GLYPHS.charCodeAt(gIdx);
          cellColor[idx] = packRgb(glyphRgb);
          cellAlpha[idx] = glyphAlpha;
        }
      }
    }

    function renderFrame() {
      if (!ctx || cols === 0) return;
      for (const idx of touched) {
        cellGlyph[idx] = 0;
        cellTileAlpha[idx] = 0;
        cellBloom[idx] = 0;
        cellHalo[idx] = 0;
      }
      touched.length = 0;

      const pal = activePalette();
      if (opacity > 0.005) {
        for (const k of [...kois].sort((a, b) => a.depth - b.depth)) rasterizeKoi(k, pal);
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `600 ${Math.round(cw * 0.72)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const gap = Math.max(1.4, cw * 0.16);
      const radius = Math.max(1.8, cw * 0.24);
      const haloFillStyle = rgbStyle(packRgb(pal.haloFill));

      // Pass 1: subtle translucent keycap-grid cells immediately wrapping the fish.
      ctx.lineWidth = 0.75;
      for (const idx of touched) {
        const hVal = cellHalo[idx];
        const dimVal = cellDim[idx];
        if (hVal <= 0.02 || dimVal <= 0.01) continue;
        const gx = (idx % cols) * cw;
        const gy = ((idx / cols) | 0) * ch;
        ctx.globalAlpha = hVal * pal.haloAlpha * dimVal;
        ctx.fillStyle = haloFillStyle;
        ctx.fillRect(gx, gy, cw, ch);
        ctx.globalAlpha = hVal * 0.07 * dimVal;
        ctx.strokeStyle = pal.haloStroke;
        ctx.strokeRect(gx + 0.5, gy + 0.5, cw - 1, ch - 1);
      }

      // Pass 2: koi backlit keycap tiles & etched glyphs.
      for (const idx of touched) {
        const dimVal = cellDim[idx];
        if (dimVal <= 0.01) continue;
        const x = (idx % cols) * cw + gap / 2;
        const y = ((idx / cols) | 0) * ch + gap / 2;
        const w = cw - gap;
        const h = ch - gap;
        const tAlpha = cellTileAlpha[idx];
        if (tAlpha > 0) {
          ctx.globalAlpha = tAlpha * dimVal;
          ctx.fillStyle = rgbStyle(cellTile[idx]);
          if (cellBloom[idx]) {
            ctx.shadowColor = rgbStyle(cellTile[idx]);
            ctx.shadowBlur = cw * 0.85;
          }
          roundRect(ctx, x, y, w, h, radius);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.lineWidth = 0.85;
          ctx.strokeStyle = rgbStyle(cellRim[idx]);
          ctx.stroke();
        }
        const code = cellGlyph[idx];
        if (code && code !== 32) {
          ctx.globalAlpha = cellAlpha[idx] * dimVal;
          ctx.fillStyle = rgbStyle(cellColor[idx]);
          ctx.fillText(String.fromCharCode(code), x + w / 2, y + h / 2 + 0.5);
        }
      }

      // Localized subtle click ripples only.
      const rippleRgb = packRgb(pal === DAY_PALETTE ? pal.haloFill : pal.pearl);
      for (const rp of ripples) {
        const age = time - rp.born;
        const life = 1.3 + rp.strength * 1.0;
        const fade = Math.pow(Math.max(0, 1 - age / life), 1.5) * rp.strength;
        const radiusPx = age * 46 * (0.7 + 0.4 * rp.strength);
        if (radiusPx < 2 || radiusPx > 66) continue;
        const c0 = Math.max(0, Math.floor((rp.x - radiusPx - cw) / cw));
        const c1 = Math.min(cols - 1, Math.floor((rp.x + radiusPx + cw) / cw));
        const r0 = Math.max(0, Math.floor((rp.y - radiusPx - ch) / ch));
        const r1 = Math.min(rows - 1, Math.floor((rp.y + radiusPx + ch) / ch));
        const a = fade * 0.42;
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const idx = r * cols + c;
            if (cellGlyph[idx] || cellDim[idx] <= 0.01) continue;
            const dx = c * cw + cw / 2 - rp.x;
            const dy = r * ch + ch / 2 - rp.y;
            if (Math.abs(Math.hypot(dx, dy) - radiusPx) > cw * 0.55) continue;
            ctx.globalAlpha = a * cellDim[idx];
            ctx.fillStyle = rgbStyle(rippleRgb);
            ctx.fillText(lineGlyph(-dy, dx), c * cw + cw / 2, r * ch + ch / 2);
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }

    function tick(now: number) {
      raf = 0;
      if (document.hidden) return;
      const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
      last = now;
      opacity += (targetOpacity - opacity) * Math.min(1, dt * (targetOpacity > opacity ? 2.8 : 3.6));
      if (Math.abs(targetOpacity - opacity) < 0.004) opacity = targetOpacity;

      if (!motionQuery.matches) {
        acc += dt;
        let steps = 0;
        const step = 1 / 60;
        while (acc >= step && steps < 4) { stepWorld(step); acc -= step; steps++; }
        if (steps === 4) acc = 0;
      }
      if (boundsDirty || ++frames % 15 === 0) measureContent();
      renderFrame();
      if (targetOpacity > 0 || opacity > 0.005 || ripples.length > 0) raf = requestAnimationFrame(tick);
    }

    function start() {
      if (document.hidden) return;
      if (motionQuery.matches) {
        if (time < 3) for (let i = 0; i < 180; i++) stepWorld(1 / 60);
        opacity = targetOpacity;
        measureContent();
        renderFrame();
        return;
      }
      if (!raf && (targetOpacity > 0 || opacity > 0.005 || ripples.length > 0)) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    }

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      width = rect.width;
      height = rect.height;
      cw = clamp(Math.round(width / 132), 8, 11);
      ch = Math.round(cw * 1.32);
      cols = Math.ceil(width / cw);
      rows = Math.ceil(height / ch);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const n = cols * rows;
      touched.length = 0;
      cellGlyph = new Uint16Array(n);
      cellColor = new Uint32Array(n);
      cellAlpha = new Float32Array(n);
      cellTile = new Uint32Array(n);
      cellRim = new Uint32Array(n);
      cellTileAlpha = new Float32Array(n);
      cellBloom = new Uint8Array(n);
      cellHalo = new Float32Array(n);
      cellDim = new Float32Array(n).fill(1);
      if (kois.length === 0) seedKoi();
      measureContent();
      if (motionQuery.matches) start(); else renderFrame();
    }

    const onPointerMove = (e: PointerEvent) => {
      const elapsed = Math.max(1, e.timeStamp - lastPointerTime) / 1000;
      const spd = Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) / elapsed;
      pointer.speed += (Math.min(spd, 5000) - pointer.speed) * 0.5;
      lastPointerTime = e.timeStamp;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = e.pointerType !== 'touch';
    };
    const onPointerLeave = () => { pointer.active = false; pointer.speed = 0; };
    onToggle = (next, x, y) => {
      targetOpacity = next ? 1 : 0;
      ripples.push({ x, y, born: time, strength: 0.48 });
      if (motionQuery.matches) { opacity = targetOpacity; ripples.length = 0; renderFrame(); }
      else start();
    };
    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    const onMotionChange = () => { if (motionQuery.matches) { stop(); start(); } else start(); };

    const onScroll = () => { boundsDirty = true; };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('blur', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);
    motionQuery.addEventListener('change', onMotionChange);
    resize();
    start();

    return () => {
      onToggle = undefined;
      stop();
      resizeObserver.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  });

  return <div {...stylex.attrs(styles.pond)} data-koi-pond data-koi-visible={visible() ? '1' : '0'} aria-hidden="true"><canvas ref={canvas} {...stylex.attrs(styles.canvas)} /></div>;
}
