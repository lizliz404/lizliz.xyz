import { createEffect } from 'solid-js';
import * as stylex from '@stylexjs/stylex';
import { KOI_FRAME_COUNT, KOI_FRAMES, KOI_SOURCE_PALETTE } from './generated/koiFrames';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const GLYPHS = ".'`:;!otS%X8#@".split('');
const CELL_W = 11;
const CELL_H = 16;
const VIEW_COL = 7;
const VIEW_ROW = 1;
const VIEW_COLS = 42;
const VIEW_ROWS = 17;
const GRID_PIXEL_W = VIEW_COLS * CELL_W;
const GRID_PIXEL_H = VIEW_ROWS * CELL_H;
const FRAME_MS = 100;

type KoiCell = { c: number; r: number; lum: number; tone: number };
function decodeFrame(frame: string): KoiCell[] {
  const cells: KoiCell[] = [];
  for (let index = 0; index + 2 < frame.length; index += 3) {
    const bits = (B64.indexOf(frame[index] ?? '') << 12) | (B64.indexOf(frame[index + 1] ?? '') << 6) | B64.indexOf(frame[index + 2] ?? '');
    cells.push({ c: (bits >> 12) & 63, r: (bits >> 7) & 31, lum: (bits >> 2) & 31, tone: bits & 3 });
  }
  return cells;
}
const frames = KOI_FRAMES.map(decodeFrame);
const playbackIndices = [
  ...Array.from({ length: KOI_FRAME_COUNT / 2 }, (_, index) => index),
  ...Array.from({ length: KOI_FRAME_COUNT / 2 }, (_, index) => KOI_FRAME_COUNT - 1 - index),
];

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16)) as [number, number, number];
}
const toneColors = KOI_SOURCE_PALETTE.map(rgb);
toneColors[3] = rgb('#e8ded6');
const toneShades = toneColors.map(([red, green, blue]) => Array.from({ length: 32 }, (_, lum) => {
  const amount = 0.45 + 0.55 * (lum / 31);
  return `rgb(${Math.min(255, red * amount) | 0},${Math.min(255, green * amount) | 0},${Math.min(255, blue * amount) | 0})`;
}));

function roundedRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function drawFrame(context: CanvasRenderingContext2D, frame: KoiCell[], width: number, height: number, pondColor: string) {
  context.clearRect(0, 0, width, height);
  context.fillStyle = pondColor;
  context.fillRect(0, 0, width, height);
  const scale = Math.max(width / GRID_PIXEL_W, height / GRID_PIXEL_H);
  const cellW = CELL_W * scale;
  const cellH = CELL_H * scale;
  const drawnW = GRID_PIXEL_W * scale;
  const drawnH = GRID_PIXEL_H * scale;
  const offsetX = (width - drawnW) / 2;
  const offsetY = (height - drawnH) / 2;

  context.strokeStyle = 'rgba(232, 228, 221, 0.045)';
  context.lineWidth = 1;
  for (let col = 0; col <= VIEW_COLS; col++) {
    const x = Math.round(offsetX + col * cellW) + 0.5;
    context.beginPath(); context.moveTo(x, 0); context.lineTo(x, height); context.stroke();
  }
  for (let row = 0; row <= VIEW_ROWS; row++) {
    const y = Math.round(offsetY + row * cellH) + 0.5;
    context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke();
  }

  const gap = Math.max(1.2, cellW * 0.18);
  const radius = Math.max(1.4, cellW * 0.24);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `${Math.max(6, cellW * 0.78)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  for (const cell of frame) {
    const x = offsetX + (cell.c - VIEW_COL) * cellW + gap / 2;
    const y = offsetY + (cell.r - VIEW_ROW) * cellH + gap / 2;
    const w = cellW - gap;
    const h = cellH - gap;
    if (x > width || y > height || x + w < 0 || y + h < 0) continue;
    context.fillStyle = toneShades[cell.tone]?.[cell.lum] ?? toneShades[0]?.[cell.lum] ?? '#4d2b2a';
    roundedRect(context, x, y, w, h, radius);
    context.fill();
    const glyphIndex = Math.min(GLYPHS.length - 1, ((cell.lum / 31) * GLYPHS.length) | 0);
    const brightPearl = cell.tone === 3 && cell.lum / 31 > 0.55;
    context.fillStyle = brightPearl ? 'rgba(40, 25, 20, 0.86)' : 'rgba(255, 240, 220, 0.52)';
    context.fillText(GLYPHS[glyphIndex] ?? '', x + w / 2, y + h / 2 + cellH * 0.02);
  }
}

const styles = stylex.create({
  pond: {
    width: 'min(800px, calc(100vw - 2rem))',
    marginLeft: '50%',
    transform: 'translateX(-50%)',
    aspectRatio: '1.7',
    overflow: 'hidden',
    backgroundColor: 'var(--pond)',
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: 'var(--border)',
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: 'var(--border)',
  },
  canvas: { display: 'block', width: '100%', height: '100%', backgroundColor: 'var(--pond)' },
});

export function KeycapKoi() {
  let canvas: HTMLCanvasElement | undefined;

  createEffect(() => true, () => {
    if (!canvas) return;
    const maybeContext = canvas.getContext('2d');
    if (!maybeContext) return;
    const context: CanvasRenderingContext2D = maybeContext;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const resizeObserver = new ResizeObserver(resize);
    let frameIndex = 0;
    let raf = 0;
    let last = 0;
    let visible = false;
    let width = 0;
    let height = 0;
    let pondColor = '#151210';

    function render() {
      if (width > 0 && height > 0) drawFrame(context, frames[playbackIndices[frameIndex] ?? 0] ?? [], width, height, pondColor);
    }
    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      pondColor = getComputedStyle(canvas).backgroundColor || '#151210';
      render();
    }
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }
    function tick(now: number) {
      raf = 0;
      if (!visible || motionQuery.matches || document.hidden) return;
      if (last === 0) last = now;
      if (now - last >= FRAME_MS) {
        render();
        frameIndex = (frameIndex + 1) % playbackIndices.length;
        last = now;
      }
      raf = requestAnimationFrame(tick);
    }
    function start() {
      if (!raf && visible && !motionQuery.matches && !document.hidden) raf = requestAnimationFrame(tick);
    }
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) { render(); start(); } else stop();
    }, { threshold: 0 });
    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    const onMotionChange = () => {
      if (motionQuery.matches) {
        stop();
        frameIndex = 0;
        render();
      } else start();
    };

    resizeObserver.observe(canvas);
    intersectionObserver.observe(canvas);
    document.addEventListener('visibilitychange', onVisibility);
    motionQuery.addEventListener('change', onMotionChange);
    resize();

    return () => {
      stop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  });

  return <div {...stylex.attrs(styles.pond)} data-keycap-koi aria-hidden="true"><canvas ref={canvas} {...stylex.attrs(styles.canvas)} /></div>;
}
