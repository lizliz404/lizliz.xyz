/**
 * Bridges combat events to vendored MIT pixelfx effects (sword-slash, hit-flash, coin-drop).
 * Composites into an ImageData overlay that LittleJS blits in screen space.
 */
import { createFrame, clearFrame, createFx, composite } from './vendor/pixelfx/core/index.js';
import * as swordSlash from './vendor/pixelfx/fx/melee/sword-slash.js';
import * as hitFlash from './vendor/pixelfx/fx/impacts/hit-flash.js';
import * as coinDrop from './vendor/pixelfx/fx/spawn/coin-drop.js';

const W = 320;
const H = 180;

export function createFxOverlay() {
  const frame = createFrame(W, H);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.createImageData(W, H);
  /** @type {ReturnType<typeof createFx>[]} */
  const live = [];

  function spawn(mod, opts) {
    live.push(createFx(mod, opts));
  }

  return {
    width: W,
    height: H,
    canvas,
    slash(x, y, flip = false) {
      // origin is feet of the act; shift so crescent lands near combat center
      spawn(swordSlash, {
        x: x + (flip ? -8 : 8),
        y: y + 18,
        flip,
        seed: (Math.random() * 1e9) | 0,
        palette: ['#212f6b', '#2c58aa', '#3a8bd8', '#62c8f4', '#b8c9e8', '#e8f1ff', '#ffffff'],
        sparks: ['#fff3a6', '#ffe26b', '#ff8a2a', '#f2561d'],
        radius: 48,
        light: 1.15,
      });
    },
    hit(x, y) {
      spawn(hitFlash, {
        x,
        y,
        seed: (Math.random() * 1e9) | 0,
        light: 1.2,
      });
    },
    coins(x, y) {
      spawn(coinDrop, {
        x,
        y,
        seed: (Math.random() * 1e9) | 0,
        light: 1.1,
      });
    },
    update(dt) {
      for (const fx of live) fx.update(dt);
      for (let i = live.length - 1; i >= 0; i--) if (live[i].done()) live.splice(i, 1);
    },
    draw() {
      clearFrame(frame);
      for (const fx of live) {
        fx.draw(frame, 'back');
        fx.draw(frame, 'front');
      }
      composite(frame, img.data, null, 1);
      ctx.putImageData(img, 0, 0);
      return canvas;
    },
    busy() {
      return live.length > 0;
    },
  };
}
