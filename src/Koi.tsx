import { createEffect } from 'solid-js';
import * as stylex from '@stylexjs/stylex';
import { s } from './styles';
import { KOI_COLS, KOI_ROWS } from './koiSprite';

/**
 * Hero koi. The sprite is baked as a dot grid (src/koiSprite.ts), so runtime
 * work is one small canvas: 30fps while the fish visits, nothing while it is
 * away. Colours come from the site tokens, not from a private palette.
 */
type Dot = { col: number; row: number; tone: number; alpha: number };

const TONES = 3;
const DOTS: Dot[][] = [[], [], []];
const COLS = KOI_COLS;
const ROWS = KOI_ROWS.length;

KOI_ROWS.forEach((line, row) => {
  for (let col = 0; col < line.length; col += 1) {
    const glyph = line[col];
    if (glyph === '.') continue;
    const tone = glyph === 'w' ? 2 : glyph === 'd' ? 1 : 0;
    const alpha = glyph === 'd' ? 0.8 : glyph === 'w' ? 0.95 : 1;
    DOTS[tone].push({ col, row, tone, alpha });
  }
});

const VISIBLE_MS = 26000;
const FADE_MS = 2800;
const REST_MS = 22000;

function channels(value: string): [number, number, number] {
  const text = value.trim();
  if (text.startsWith('#')) {
    const n = Number.parseInt(text.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const parts = text.match(/\d+(?:\.\d+)?/g);
  return parts && parts.length >= 3 ? [Number(parts[0]), Number(parts[1]), Number(parts[2])] : [255, 255, 255];
}

function palette(root: HTMLElement) {
  const style = getComputedStyle(root);
  const accent = channels(style.getPropertyValue('--accent'));
  const ink = channels(style.getPropertyValue('--ink'));
  const paper = channels(style.getPropertyValue('--paper'));
  // Warm the accent toward koi orange and keep shadows in the same hue family.
  const body = [accent[0], Math.round(accent[1] * 0.6), Math.round(accent[2] * 0.4)];
  const deep = body.map((value, index) => Math.round(value + (paper[index] - value) * 0.45));
  const fin = ink.map((value, index) => Math.round(value + (accent[index] - value) * 0.4));
  return [
    `rgb(${body.join(',')})`,
    `rgb(${deep.join(',')})`,
    `rgb(${fin.join(',')})`,
  ];
}

export function Koi() {
  let canvas: HTMLCanvasElement | undefined;

  createEffect(() => true, () => {
    if (!canvas) return;
    const surface = canvas;
    const ctx = surface.getContext('2d');
    if (!ctx) return;
    const colors = palette(surface);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const view = { width: 0, height: 0 };
    let frame = 0;
    let timer = 0;
    let start = 0;
    let onScreen = true;

    const draw = (alpha: number, clock: number) => {
      const { width, height } = view;
      if (!width || !height) return;
      const cell = Math.min((width * 0.86) / COLS, (height * 0.8) / ROWS);
      const phase = clock * 1.15;
      const bend = (col: number) => {
        const t = col / COLS;
        return Math.sin(phase - col * 0.24) * 1.1 * t * t;
      };
      ctx.clearRect(0, 0, width, height);
      if (alpha <= 0) return;
      ctx.save();
      ctx.translate(
        width * 0.5 + Math.sin(clock * 0.11) * width * 0.035,
        height * 0.52 + Math.sin(clock * 0.083 + 1.2) * height * 0.035,
      );
      ctx.rotate(Math.sin(clock * 0.09) * 0.018);
      for (let tone = 0; tone < TONES; tone += 1) {
        ctx.fillStyle = colors[tone];
        for (const dot of DOTS[tone]) {
          ctx.globalAlpha = alpha * dot.alpha;
          ctx.fillRect((dot.col - COLS / 2) * cell, (dot.row - ROWS / 2 + bend(dot.col)) * cell, cell * 0.82, cell * 0.82);
        }
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    };

    const resize = () => {
      const box = surface.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      view.width = box.width;
      view.height = box.height;
      surface.width = Math.round(box.width * dpr);
      surface.height = Math.round(box.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(reduced ? 1 : 0, 0);
    };

    const tick = (now: number) => {
      if (!start) start = now;
      const elapsed = now - start;
      const fadeIn = Math.min(1, elapsed / FADE_MS);
      const fadeOut = Math.min(1, Math.max(0, (VISIBLE_MS - elapsed) / FADE_MS));
      draw(Math.min(fadeIn, fadeOut), elapsed / 1000);
      if (elapsed < VISIBLE_MS && onScreen && !document.hidden) {
        frame = requestAnimationFrame(tick);
        return;
      }
      frame = 0;
      if (elapsed >= VISIBLE_MS) {
        ctx.clearRect(0, 0, view.width, view.height);
        timer = window.setTimeout(launch, REST_MS);
      }
    };

    const launch = () => {
      if (reduced || !onScreen || document.hidden) return;
      // The first rAF timestamp seeds the clock so both stay on one time base.
      start = 0;
      frame = requestAnimationFrame(tick);
    };

    const halt = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      window.clearTimeout(timer);
      timer = 0;
    };

    const sync = () => {
      if (!onScreen || document.hidden) halt();
      else if (!frame && !timer) launch();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    let visibility: IntersectionObserver | undefined;
    if ('IntersectionObserver' in window) {
      visibility = new IntersectionObserver(entries => {
        onScreen = entries.some(entry => entry.isIntersecting);
        sync();
      });
      visibility.observe(surface);
    }
    document.addEventListener('visibilitychange', sync);
    resize();
    if (reduced) draw(1, 0);
    else launch();

    return () => {
      halt();
      observer.disconnect();
      visibility?.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  });

  return <div {...stylex.attrs(s.pond)} aria-hidden="true"><canvas ref={canvas} {...stylex.attrs(s.pondCanvas)}/></div>;
}
