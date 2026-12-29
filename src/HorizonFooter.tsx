import { createEffect, createSignal } from 'solid-js';
import { drawCity } from './CityScene';
import { CopyButton } from './Delights';

type Rgb = [number, number, number];

// 4x4 Bayer ordered dithering matrix normalized to (0, 1)
const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map(v => (v + 0.5) / 16);

// Sunlit coastal breeze palette — completely distinct from wl.do's pine valley.
const DAY_SKY: Rgb[] = [
  [249, 244, 233], [255, 235, 197], [255, 201, 143], [247, 155, 115], [221, 119, 92],
];
const DAY_CLOUD: Rgb[] = [[255, 242, 205], [255, 218, 164], [236, 154, 117]];
const DAY_SEA: Rgb[] = [
  [108, 170, 157], [63, 132, 129], [32, 87, 96], [19, 58, 70],
];
const DAY_LAND: Rgb[] = [[91, 121, 84], [50, 86, 73], [30, 62, 61]];
const DAY_CORAL: Rgb = [223, 91, 54];
const DAY_WHITE: Rgb = [252, 253, 252];
const DAY_WORD: Rgb = [255, 250, 229];
const DAY_WORD_SHADE: Rgb = [182, 107, 75];
const DAY_BIRD: Rgb = [68, 108, 142];

// Moonlit coast stays warm (charcoal -> mauve sky, deep teal sea) instead of cold blue.
const NIGHT_SKY: Rgb[] = [
  [44, 40, 36], // dissolves into dark --paper
  [48, 46, 50],
  [60, 60, 70],
  [82, 78, 88],
  [112, 96, 94],
];
const NIGHT_CLOUD: Rgb[] = [[122, 108, 104], [86, 82, 88], [60, 60, 70]];
const NIGHT_SEA: Rgb[] = [
  [92, 128, 120],
  [62, 96, 94],
  [42, 70, 74],
  [28, 50, 58],
  [20, 38, 48],
];
const NIGHT_LAND: Rgb[] = [[30, 48, 46], [20, 33, 35], [62, 80, 72]];
const NIGHT_BEAM: Rgb = [255, 220, 158];
const NIGHT_WORD: Rgb = [246, 236, 214];
const NIGHT_WORD_SHADE: Rgb = [34, 32, 40];
const NIGHT_BIRD: Rgb = [168, 176, 186];

function hash2(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function noise2(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x: number, y: number) {
  return noise2(x, y) * 0.56 + noise2(x * 2.04 + 13.7, y * 2.04 + 7.1) * 0.28 + noise2(x * 4.1 + 3.2, y * 4.1 + 21.3) * 0.16;
}
const pick = (stops: Rgb[], t: number, bayer: number): Rgb => {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  const s = c * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(s));
  return s - i > bayer ? stops[i + 1] : stops[i];
};

function renderWordMask(w: number, h: number, text: string): Uint8Array<ArrayBuffer> {
  // Supersample 3x and average coverage so the pixel wordmark has clean solid strokes.
  const scale = 3;
  const off = document.createElement('canvas');
  off.width = w * scale;
  off.height = h * scale;
  const c = off.getContext('2d');
  if (!c) return new Uint8Array(w * h);
  // Bold geometric sans (Poppins) holds thick solid strokes at 3-4px cell scale.
  // Kept compact and above the horizon so the horizon/ridge never clip it.
  const fontSize = Math.min(h * 0.44, w * 0.185);
  c.font = `600 ${fontSize * scale}px "Poppins", system-ui, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff';
  c.fillText(text, w * scale * 0.5, h * scale * 0.53);
  const data = c.getImageData(0, 0, off.width, off.height).data;
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const i = ((y * scale + dy) * off.width + (x * scale + dx)) * 4;
          sum += data[i + 3];
        }
      }
      mask[y * w + x] = Math.round(sum / (scale * scale));
    }
  }
  return mask;
}

/**
 * Pareto-optimal scenic footer: plain Canvas 2D on a crisp 3-4px logical cell grid.
 * Zero external image assets, zero WebGL2 context, 0% CPU when scrolled off-screen.
 */
export function HorizonFooter(props: { isZh: boolean; theme: 'light' | 'dark' }) {
  let hostRef: HTMLElement | undefined;
  let canvasRef: HTMLCanvasElement | undefined;

  const [alternate, setAlternate] = createSignal(false);
  const city = () => (props.theme === 'dark') !== alternate();
  createEffect(() => ({ targetTheme: props.theme, urban: city() }), ({ targetTheme, urban }) => {
    const host = hostRef;
    const canvas = canvasRef;
    if (!host || !canvas) return;
    if (urban) {
      let disposed = false;
      const paint = () => { if (!disposed) drawCity(canvas, targetTheme === 'dark'); };
      const observer = new ResizeObserver(paint);
      observer.observe(canvas);
      paint();
      // Poppins may arrive after first paint; repaint once so the wordmark uses it.
      if (document.fonts) void document.fonts.ready.then(paint);
      return () => { disposed = true; observer.disconnect(); };
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cell = 4;
    let cw = 1;
    let ch = 1;
    let img: ImageData | null = null;
    let off: HTMLCanvasElement | null = null;
    let offCtx: CanvasRenderingContext2D | null = null;
    let wordMask: Uint8Array<ArrayBuffer> = new Uint8Array(1);
    let active = false;
    let destroyed = false;
    let raf = 0;
    let lastDraw = 0;
    const startTime = performance.now();

    let wave = { x: 0.5, y: 0.08, start: -1, fromNight: targetTheme === 'dark', toNight: targetTheme === 'dark' };
    let ripple = { x: -1, y: -1, start: -1 };
    const prevKey = '__lizHorizonNight';
    const win = window as unknown as Record<string, boolean | undefined>;
    const prevNight = win[prevKey];
    const nowNight = targetTheme === 'dark';
    if (prevNight !== undefined && prevNight !== nowNight && !motionMq.matches) {
      wave = { x: 0.5, y: 0.08, start: performance.now(), fromNight: prevNight, toNight: nowNight };
    }
    win[prevKey] = nowNight;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      cell = rect.width < 640 ? 3 : 4;
      cw = Math.max(120, Math.round(rect.width / cell));
      ch = Math.max(64, Math.round(rect.height / cell));
      canvas.width = Math.round(rect.width);
      canvas.height = Math.round(rect.height);
      off = document.createElement('canvas');
      off.width = cw;
      off.height = ch;
      offCtx = off.getContext('2d');
      if (!offCtx) return;
      img = offCtx.createImageData(cw, ch);
      wordMask = renderWordMask(cw, ch, 'LizLiz');
      drawFrame(performance.now());
    };

    const put = (buf: Uint8ClampedArray, x: number, y: number, rgb: Rgb, alpha = 255) => {
      if (x < 0 || x >= cw || y < 0 || y >= ch) return;
      const i = (y * cw + x) * 4;
      buf[i] = rgb[0];
      buf[i + 1] = rgb[1];
      buf[i + 2] = rgb[2];
      buf[i + 3] = alpha;
    };

    const drawFrame = (now: number) => {
      if (!img || !off || !offCtx) return;
      const buf = img.data;
      const t = (now - startTime) * 0.001;
      const horizonY = ch * 0.65;
      const aspect = cw / ch;
      const waveElapsed = wave.start >= 0 ? (now - wave.start) / 950 : 2;
      const waveRadius = waveElapsed * Math.hypot(aspect / 2, 1);
      const rippleElapsed = ripple.start >= 0 ? (now - ripple.start) / 1400 : 2;
      const lighthouseX = 0.84;
      const lighthouseBase = horizonY - ch * 0.06;
      const beaconY = (lighthouseBase - 14) / ch;

      for (let y = 0; y < ch; y++) {
        const ny = y / ch;
        const inSea = y >= horizonY;
        const fadeT = Math.min(1, Math.max(0, (ny - 0.005) / 0.14));
        const rowAlpha = inSea ? 255 : Math.round(fadeT * fadeT * (3 - 2 * fadeT) * 255);

        for (let x = 0; x < cw; x++) {
          const nx = x / cw;
          const bayer = BAYER4[(y & 3) * 4 + (x & 3)];
          const idx = (y * cw + x) * 4;

          let isNight = nowNight;
          if (wave.start >= 0 && waveElapsed < 1.15) {
            const d = Math.hypot((nx - wave.x) * aspect, ny - wave.y);
            isNight = d > waveRadius + (bayer - 0.5) * 0.14 ? wave.fromNight : wave.toNight;
          }

          let rgb: Rgb;
          if (!inSea) {
            const skyT = Math.min(1, Math.max(0, (ny - 0.01) / 0.51));
            rgb = pick(isNight ? NIGHT_SKY : DAY_SKY, skyT, bayer);

            // Soft crisp stars in clear upper night sky
            if (isNight && ny > 0.14 && ny < 0.56) {
              const s = hash2(x, y);
              if (s > 0.9925 && Math.sin(t * (1.2 + (s - 0.9925) * 320) + s * 999) > -0.25) {
                rgb = [244, 238, 220];
              }
            }

            // Clean crescent moon (kept free of clouds)
            const mx = (nx - 0.17) * aspect;
            const my = ny - 0.28;
            const md = Math.hypot(mx, my);
            if (isNight) {
              const cd = Math.hypot(mx - 0.036, my + 0.018);
              if (md < 0.085 && cd > 0.072) rgb = [250, 246, 224];
              else if (md < 0.2 && bayer < (1 - md / 0.2) * 0.18) rgb = [142, 132, 140];
            }

            // Airy cumulus clouds drifting gently along the lower sky band (below moon)
            if (ny > 0.27 && ny < 0.53 && (nx < 0.27 || nx > 0.73)) {
              const cVal = fbm(nx * 6.2 + t * 0.018, ny * 14) - Math.abs(ny - 0.51) * 1.15;
              if (cVal > 0.46) {
                const shade = Math.min(1, (cVal - 0.46) * 4.0);
                rgb = pick(isNight ? NIGHT_CLOUD : DAY_CLOUD, isNight ? 1 - shade * 0.65 : 1 - shade, bayer);
              }
            }

            // Low sun and a narrow trail of light at the same longitude.
            if (!isNight) {
              const radius = Math.hypot((nx - 0.14) * aspect, ny - 0.36);
              if (radius < 0.074 || (radius < 0.14 && bayer < (0.14 - radius) * 3)) rgb = [255, 247, 190];
            }

            // Solid crisp lettering with a one-cell drop shadow, clear of the horizon.
            const wm = wordMask[y * cw + x];
            const shX = Math.max(0, x - 1);
            const shY = Math.max(0, y - 1);
            const ws = wordMask[shY * cw + shX];
            const ink = wm > 140 || (wm > 60 && bayer < ((wm - 60) / 80) * 0.8);
            if (ny > 0.08) {
              if (ws > 140 && !ink) rgb = isNight ? NIGHT_WORD_SHADE : DAY_WORD_SHADE;
              if (ink) rgb = isNight ? NIGHT_WORD : DAY_WORD;
            }

            // Two receding coastal ridges frame the open water.
            if (ny > 0.36) {
              const edge = Math.abs(nx - 0.49) * 2;
              const ridge = 0.66 - edge * (0.08 + noise2(nx * 13, 2) * 0.19) + noise2(nx * 61, 5) * 0.018;
              if (ny > ridge) rgb = isNight ? [82, 72, 78] : [181, 121, 109];
              if (ny > 0.69 - edge * (0.06 + noise2(nx * 11, 7) * 0.15)) {
                rgb = isNight ? [54, 52, 58] : [98, 109, 113];
              }
            }

            // Smooth diagonal lighthouse beacon cone at night (no horizontal dotted line)
            if (isNight) {
              const dx = (nx - lighthouseX) * aspect;
              const dy = ny - beaconY;
              if (dx < -0.02 && dx > -0.62) {
                const slope = -0.14 + Math.sin(t * 0.7) * 0.05;
                const centerDy = dx * slope;
                const spread = Math.abs(dx) * 0.13;
                const dist = Math.abs(dy - centerDy);
                if (dist < spread && bayer < (1 - dist / spread) * (1 + dx / 0.62) * 0.42) {
                  rgb = NIGHT_BEAM;
                }
              }
            }
          } else {
            const seaT = Math.min(1, (y - horizonY) / (ch - horizonY));
            const rippleWave = Math.sin(seaT * 24 - t * 1.45 + noise2(nx * 10 + t * 0.14, ny * 6) * 2.4);
            const sVal = seaT * 0.9 + rippleWave * 0.09;
            rgb = pick(isNight ? NIGHT_SEA : DAY_SEA, sVal, bayer);
            const sunX = isNight ? 0.17 : 0.14;
            const glint = Math.abs(nx - sunX) / (0.025 + seaT * 0.12);
            if (glint < 1 && rippleWave + hash2(x, y) * 0.5 > glint + 0.24) {
              rgb = isNight ? [190, 210, 196] : [255, 215, 147];
            }

            // Interactive click shimmer ripple
            if (ripple.start >= 0 && rippleElapsed < 1) {
              const rd = Math.hypot((nx - ripple.x) * aspect, ny - ripple.y);
              if (Math.abs(rd - rippleElapsed * 0.52) < 0.026 && bayer < (1 - rippleElapsed) * 0.85) rgb = DAY_WHITE;
            }
          }

          // Smooth headland curving into sea with delicate seafoam shoreline
          const landStart = 0.72;
          if (nx > landStart) {
            const u = Math.min(1, (nx - landStart) / (1 - landStart));
            const hillH = ch * (Math.sin(u * 1.6) ** 0.65 * 0.19 + noise2(u * 18, 4) * 0.028);
            const hillTop = horizonY + ch * 0.08 - hillH;
            const shoreBottom = horizonY + ch * (0.09 + u * 0.29 + Math.sin(u * 11) * 0.016);
            if (y >= hillTop && y < shoreBottom) {
              if (y >= shoreBottom - 1.3 && bayer < 0.72) {
                rgb = isNight ? [96, 138, 164] : [234, 248, 248];
              } else {
                const lt = Math.min(1, Math.max(0, (y - hillTop) / (ch * 0.16)));
                rgb = pick(isNight ? NIGHT_LAND : DAY_LAND, lt * 0.65 + (noise2(nx * 14, ny * 14) - 0.5) * 0.35, bayer);
              }
            }
          }

          buf[idx] = rgb[0];
          buf[idx + 1] = rgb[1];
          buf[idx + 2] = rgb[2];
          buf[idx + 3] = rowAlpha;
        }
      }

      // Coastal coral-striped lighthouse on right headland
      const lx = Math.round(cw * lighthouseX);
      const lBase = Math.round(lighthouseBase);
      for (let dy = 0; dy < 14; dy++) {
        const half = dy > 10 ? 1 : 2;
        const stripe = (dy >= 3 && dy <= 5) || (dy >= 9 && dy <= 11);
        const col: Rgb = nowNight ? (stripe ? [152, 68, 60] : [210, 204, 192]) : (stripe ? DAY_CORAL : DAY_WHITE);
        for (let dx = -half; dx <= half; dx++) put(buf, lx + dx, lBase - dy, col);
      }
      put(buf, lx, lBase - 15, nowNight ? NIGHT_BEAM : DAY_CORAL);
      put(buf, lx - 1, lBase - 14, nowNight ? NIGHT_BEAM : DAY_CORAL);
      put(buf, lx + 1, lBase - 14, nowNight ? NIGHT_BEAM : DAY_CORAL);
      if (nowNight) {
        put(buf, lx - 1, lBase - 15, NIGHT_BEAM, 190);
        put(buf, lx + 1, lBase - 15, NIGHT_BEAM, 190);
        put(buf, lx, lBase - 16, NIGHT_BEAM, 180);
      }

      // Tiny bobbing sailboat on horizon
      const bx = Math.round(cw * (0.34 + Math.sin(t * 0.08) * 0.014));
      const by = Math.round(horizonY + ch * 0.14 + Math.sin(t * 1.4) * 0.5);
      for (let dx = -4; dx <= 4; dx++) put(buf, bx + dx, by, nowNight ? [178, 166, 154] : DAY_WHITE);
      for (let dx = -3; dx <= 3; dx++) put(buf, bx + dx, by + 1, nowNight ? [104, 84, 78] : DAY_CORAL);
      for (let dy = 1; dy <= 7; dy++) {
        const w = Math.max(0, Math.round((1 - dy / 8) * 3));
        for (let dx = 0; dx <= w; dx++) put(buf, bx + dx, by - dy, nowNight ? [226, 218, 200] : DAY_WHITE);
      }

      // 3 delicate soaring V-gulls (thin 1px wing strokes)
      const birdCol = nowNight ? NIGHT_BIRD : DAY_BIRD;
      for (let i = 0; i < 3; i++) {
        const fx = ((0.14 + i * 0.25 + t * (0.011 + i * 0.002)) % 1.0) * cw;
        const fy = horizonY * (0.26 + (i % 2) * 0.14) + Math.sin(t * 1.7 + i * 2.2) * 1.8;
        const lift = Math.sin(t * 4.2 + i * 1.8) > 0 ? -1 : 0;
        const ix = Math.round(fx), iy = Math.round(fy);
        put(buf, ix, iy, birdCol);
        put(buf, ix - 1, iy + lift, birdCol);
        put(buf, ix + 1, iy + lift, birdCol);
      }

      offCtx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
    };

    const loop = (now: number) => {
      if (destroyed || !active || document.hidden || motionMq.matches) { raf = 0; return; }
      const minGap = wave.start >= 0 && now - wave.start < 1100 ? 16 : 95;
      if (now - lastDraw >= minGap) {
        lastDraw = now;
        drawFrame(now);
      }
      raf = requestAnimationFrame(loop);
    };

    const refresh = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (motionMq.matches) { drawFrame(performance.now()); return; }
      if (active && !document.hidden) raf = requestAnimationFrame(loop);
    };

    const onClick = (ev: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      ripple = {
        x: (ev.clientX - rect.left) / Math.max(1, rect.width),
        y: (ev.clientY - rect.top) / Math.max(1, rect.height),
        start: performance.now(),
      };
      if (!active || motionMq.matches) drawFrame(performance.now());
      else refresh();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    if (document.fonts) void document.fonts.ready.then(() => { if (!destroyed) resize(); });
    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(entries => { active = entries[0]?.isIntersecting ?? false; refresh(); })
      : null;
    if (io) io.observe(host);
    else active = true;

    canvas.addEventListener('click', onClick);
    motionMq.addEventListener('change', refresh);
    document.addEventListener('visibilitychange', refresh);
    resize();
    refresh();

    return () => {
      destroyed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io?.disconnect();
      canvas.removeEventListener('click', onClick);
      motionMq.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  });

  return (
    <footer ref={hostRef} class="horizon-footer" data-koi-block aria-label={props.isZh ? '页脚' : 'Footer'}>
      <div class="horizon-bar">
        <div class="horizon-brand">
          <span>© 2026 lizliz.xyz</span>
          <button type="button" onClick={() => setAlternate(!alternate())}>
            {city() ? (props.isZh ? '看海岸' : 'Show coast') : (props.isZh ? '看城市' : 'Show city')}
          </button>
        </div>
        <nav class="horizon-links" aria-label={props.isZh ? '联系与链接' : 'Links'}>
          <CopyButton
            value="https://lizliz.xyz"
            label={props.isZh ? '复制站点链接' : 'Copy site link'}
            copiedLabel={props.isZh ? '已复制' : 'Copied'}
            text={props.isZh ? '复制链接' : 'Share'}
          />
          <a href="https://github.com/lizliz404" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href="https://x.com/lizliz404" target="_blank" rel="noopener noreferrer">X</a>
          <a href="https://okjk.co/znTaA1" target="_blank" rel="noopener noreferrer">{props.isZh ? '即刻' : 'Jike'}</a>
          <a href="/rss.xml">RSS</a>
        </nav>
      </div>
      <div class="horizon-stage" data-scene={city() ? 'city' : 'coast'} aria-hidden="true">
        <canvas ref={canvasRef} class="horizon-canvas" />
      </div>
    </footer>
  );
}
