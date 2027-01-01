import { createEffect } from 'solid-js';
import { CopyButton } from './Delights';
import { createCity } from './CityScene';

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

// Night sky palette is handled inside CityScene.ts (warm twilight city, zero river).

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
  // Caveat 700 handwritten wordmark, rasterized onto the 3-4px logical cell grid so it stays crisp pixel art.
  // Kept compact and above the horizon so the horizon/ridge never clip it.
  const fontSize = Math.min(h * 0.56, w * 0.235);
  c.font = `700 ${fontSize * scale}px "Caveat", cursive, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#fff';
  c.fillText(text, w * scale * 0.5, h * scale * 0.54);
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

  createEffect(() => props.theme, targetTheme => {
    const host = hostRef;
    const canvas = canvasRef;
    if (!host || !canvas) return;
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
    let city: ReturnType<typeof createCity> | undefined;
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
      city = createCity(cw, ch, wordMask);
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
      const lighthouseBase = horizonY - ch * 0.06;
      const showCity = Boolean(city) && (nowNight || (wave.start >= 0 && waveElapsed < 1.15 && wave.fromNight));
      if (showCity && city) {
        city.prepare(t, { x: ripple.x, y: ripple.y, elapsed: nowNight ? rippleElapsed : 2 });
      }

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
          if (isNight && city) {
            rgb = city.pixel(x, y);
          } else if (!inSea) {
            const skyT = Math.min(1, Math.max(0, (ny - 0.01) / 0.51));
            rgb = pick(DAY_SKY, skyT, bayer);

            // Airy cumulus clouds drifting gently along the lower sky band.
            if (ny > 0.27 && ny < 0.53 && (nx < 0.27 || nx > 0.73)) {
              const cVal = fbm(nx * 6.2 + t * 0.018, ny * 14) - Math.abs(ny - 0.51) * 1.15;
              if (cVal > 0.46) {
                const shade = Math.min(1, (cVal - 0.46) * 4.0);
                rgb = pick(DAY_CLOUD, 1 - shade, bayer);
              }
            }

            // Low sun.
            const radius = Math.hypot((nx - 0.14) * aspect, ny - 0.36);
            if (radius < 0.074 || (radius < 0.14 && bayer < (0.14 - radius) * 3)) rgb = [255, 247, 190];

            // Solid crisp lettering with a one-cell drop shadow, clear of the horizon.
            const wm = wordMask[y * cw + x];
            const shX = Math.max(0, x - 1);
            const shY = Math.max(0, y - 1);
            const ws = wordMask[shY * cw + shX];
            if (ny > 0.08) {
              if (wm > 96) rgb = DAY_WORD;
              else if (ws > 96) rgb = DAY_WORD_SHADE;
            }
          } else {
            const seaT = Math.min(1, (y - horizonY) / (ch - horizonY));
            const rippleWave = Math.sin(seaT * 24 - t * 1.45 + noise2(nx * 10 + t * 0.14, ny * 6) * 2.4);
            rgb = pick(DAY_SEA, seaT * 0.9 + rippleWave * 0.09, bayer);
            const sunX = 0.14;
            const glint = Math.abs(nx - sunX) / (0.025 + seaT * 0.12);
            if (glint < 1 && rippleWave + hash2(x, y) * 0.5 > glint + 0.24) rgb = [255, 215, 147];
            if (ripple.start >= 0 && rippleElapsed < 1) {
              const rd = Math.hypot((nx - ripple.x) * aspect, ny - ripple.y);
              if (Math.abs(rd - rippleElapsed * 0.52) < 0.026 && bayer < (1 - rippleElapsed) * 0.85) rgb = DAY_WHITE;
            }
            // Smooth headland
            const landStart = 0.72;
            if (nx > landStart) {
              const u = Math.min(1, (nx - landStart) / (1 - landStart));
              const hillH = ch * (Math.sin(u * 1.6) ** 0.65 * 0.19 + noise2(u * 18, 4) * 0.028);
              const hillTop = horizonY + ch * 0.08 - hillH;
              const shoreBottom = horizonY + ch * (0.09 + u * 0.29 + Math.sin(u * 11) * 0.016);
              if (y >= hillTop && y < shoreBottom) {
                if (y >= shoreBottom - 1.3 && bayer < 0.72) {
                  rgb = [234, 248, 248];
                } else {
                  const lt = Math.min(1, Math.max(0, (y - hillTop) / (ch * 0.16)));
                  rgb = pick(DAY_LAND, lt * 0.65 + (noise2(nx * 14, ny * 14) - 0.5) * 0.35, bayer);
                }
              }
            }
          }

          buf[idx] = rgb[0];
          buf[idx + 1] = rgb[1];
          buf[idx + 2] = rgb[2];
          buf[idx + 3] = rowAlpha;
        }
      }

      if (!nowNight) {
        const lx = Math.round(cw * .84);
        const lBase = Math.round(lighthouseBase);
        for (let dy = 0; dy < 14; dy++) {
          const half = dy > 10 ? 1 : 2;
          const stripe = (dy >= 3 && dy <= 5) || (dy >= 9 && dy <= 11);
          const col: Rgb = stripe ? DAY_CORAL : DAY_WHITE;
          for (let dx = -half; dx <= half; dx++) put(buf, lx + dx, lBase - dy, col);
        }
        put(buf, lx, lBase - 15, DAY_CORAL);
        put(buf, lx - 1, lBase - 14, DAY_CORAL);
        put(buf, lx + 1, lBase - 14, DAY_CORAL);
      }

      // Three delicate daylight gulls.
      if (!nowNight) {
        const birdCol = DAY_BIRD;
      for (let i = 0; i < 3; i++) {
        const fx = ((0.14 + i * 0.25 + t * (0.011 + i * 0.002)) % 1.0) * cw;
        const fy = horizonY * (0.26 + (i % 2) * 0.14) + Math.sin(t * 1.7 + i * 2.2) * 1.8;
        const lift = Math.sin(t * 4.2 + i * 1.8) > 0 ? -1 : 0;
        const ix = Math.round(fx), iy = Math.round(fy);
        put(buf, ix, iy, birdCol);
        put(buf, ix - 1, iy + lift, birdCol);
        put(buf, ix + 1, iy + lift, birdCol);
        }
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
    if (document.fonts) void Promise.all([document.fonts.load('700 48px "Caveat"'), document.fonts.ready]).then(() => { if (!destroyed) resize(); });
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
        </div>
        <nav class="horizon-links" aria-label={props.isZh ? '联系与链接' : 'Links'}>
          <CopyButton
            value="https://lizliz.xyz"
            label={props.isZh ? '复制站点链接' : 'Copy site link'}
            copiedLabel={props.isZh ? '已复制' : 'Copied'}
            text={props.isZh ? '复制链接' : 'Share'}
          />
          <CopyButton
            value="0x674d2672FC5408EeDD1c91Ec5681AA86E4a3c58e"
            label={props.isZh ? '复制 EVM 收款地址（ETH / BSC / ARB / POL）' : 'Copy EVM address (ETH / BSC / ARB / POL)'}
            copiedLabel={props.isZh ? '地址已复制' : 'Address copied'}
            text={props.isZh ? '赞赏' : 'Support'}
          />
          <a href="https://x.com/lizliz404" target="_blank" rel="noopener noreferrer">X</a>
          <a href="https://okjk.co/znTaA1" target="_blank" rel="noopener noreferrer">{props.isZh ? '即刻' : 'Jike'}</a>
          <a href="/rss.xml">RSS</a>
        </nav>
      </div>
      <div class="horizon-stage" data-scene={props.theme === 'dark' ? 'city' : 'coast'} aria-hidden="true">
        <canvas ref={canvasRef} class="horizon-canvas" />
      </div>
    </footer>
  );
}
