import { createEffect, createSignal } from 'solid-js';
import * as stylex from '@stylexjs/stylex';

const SEGMENTS = 24;
const MAX_DPR = 2;
const INTERACTIVE_SELECTOR = 'a, button, input, textarea, select, label, summary, [role="button"], [data-stream-tile], .projects-marquee-popup';

type Pt = { x: number; y: number };
type Patch = { t: number; rx: number; ry: number; side: number; color: string };
type Fish = {
  pts: Pt[];
  waved: Pt[];
  segLen: number;
  maxRadius: number;
  angle: number;
  speed: number;
  baseSpeed: number;
  tx: number;
  ty: number;
  phase: number;
  baseColor: string;
  finColor: string;
  dorsalColor: string;
  patches: Patch[];
  rippleClock: number;
};
type Ripple = { x: number; y: number; r: number; maxR: number; alpha: number };

const styles = stylex.create({
  pond: {
    position: 'fixed',
    inset: 0,
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: 0,
    overflow: 'hidden',
  },
  canvas: {
    display: 'block',
    width: '100%',
    height: '100%',
  },
});

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function bodyRadius(t: number, maxR: number): number {
  if (t < 0.08) return maxR * (0.28 + 0.52 * Math.sin((t / 0.08) * (Math.PI / 2)));
  if (t < 0.3) return maxR * (0.8 + 0.2 * Math.sin(((t - 0.08) / 0.22) * (Math.PI / 2)));
  const u = (t - 0.3) / 0.7;
  return maxR * Math.max(0.11, Math.pow(1 - u * 0.88, 1.35));
}

function makeFish(x: number, y: number, angle: number, length: number, maxRadius: number, baseSpeed: number, variant: 'kohaku' | 'amber'): Fish {
  const segLen = length / (SEGMENTS - 1);
  const pts: Pt[] = [];
  const waved: Pt[] = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const px = x - Math.cos(angle) * segLen * i;
    const py = y - Math.sin(angle) * segLen * i;
    pts.push({ x: px, y: py });
    waved.push({ x: px, y: py });
  }
  const patches: Patch[] = variant === 'kohaku'
    ? [
        { t: 0.16, rx: length * 0.13, ry: maxRadius * 0.95, side: 0.12, color: '#cf5a32' },
        { t: 0.44, rx: length * 0.15, ry: maxRadius * 0.88, side: -0.22, color: '#d9693d' },
        { t: 0.71, rx: length * 0.1, ry: maxRadius * 0.62, side: 0.18, color: '#cf5a32' },
      ]
    : [
        { t: 0.22, rx: length * 0.15, ry: maxRadius * 0.9, side: -0.15, color: '#d97a45' },
        { t: 0.56, rx: length * 0.14, ry: maxRadius * 0.76, side: 0.2, color: '#e8ded2' },
      ];
  return {
    pts,
    waved,
    segLen,
    maxRadius,
    angle,
    speed: baseSpeed,
    baseSpeed,
    tx: x + Math.cos(angle) * 260,
    ty: y + Math.sin(angle) * 260,
    phase: variant === 'kohaku' ? 0 : 2.1,
    baseColor: variant === 'kohaku' ? '#ebe4da' : '#efa478',
    finColor: variant === 'kohaku' ? 'rgba(235, 228, 218, 0.34)' : 'rgba(239, 164, 120, 0.34)',
    dorsalColor: variant === 'kohaku' ? 'rgba(239, 164, 120, 0.42)' : 'rgba(235, 228, 218, 0.38)',
    patches,
    rippleClock: 0,
  };
}

function pickTarget(w: number, h: number, current: Pt): Pt {
  const padX = Math.min(110, w * 0.14);
  const padY = Math.min(90, h * 0.14);
  const spanX = Math.max(80, w - padX * 2);
  const spanY = Math.max(80, h - padY * 2);
  for (let attempt = 0; attempt < 6; attempt++) {
    const tx = padX + Math.random() * spanX;
    const ty = padY + Math.random() * spanY;
    if (Math.hypot(tx - current.x, ty - current.y) > Math.min(w, h) * 0.32) return { x: tx, y: ty };
  }
  return { x: padX + Math.random() * spanX, y: padY + Math.random() * spanY };
}

function stepFish(fish: Fish, other: Fish, dt: number, w: number, h: number, ripples: Ripple[], emitRipples: boolean) {
  const head = fish.pts[0];
  const distToTarget = Math.hypot(fish.tx - head.x, fish.ty - head.y);
  if (distToTarget < 75 || fish.tx < 0 || fish.ty < 0 || fish.tx > w || fish.ty > h) {
    const next = pickTarget(w, h, head);
    fish.tx = next.x;
    fish.ty = next.y;
  }

  let desiredAngle = Math.atan2(fish.ty - head.y, fish.tx - head.x);
  const margin = 80;
  let avoidX = 0;
  let avoidY = 0;
  if (head.x < margin) avoidX += (margin - head.x) / margin;
  if (head.x > w - margin) avoidX -= (head.x - (w - margin)) / margin;
  if (head.y < margin) avoidY += (margin - head.y) / margin;
  if (head.y > h - margin) avoidY -= (head.y - (h - margin)) / margin;

  const sepDx = head.x - other.pts[0].x;
  const sepDy = head.y - other.pts[0].y;
  const sepDist = Math.hypot(sepDx, sepDy);
  if (sepDist > 1 && sepDist < 120) {
    const push = ((120 - sepDist) / 120) * 1.1;
    avoidX += (sepDx / sepDist) * push;
    avoidY += (sepDy / sepDist) * push;
  }

  if (avoidX !== 0 || avoidY !== 0) {
    const goalX = Math.cos(desiredAngle) + avoidX * 2.2;
    const goalY = Math.sin(desiredAngle) + avoidY * 2.2;
    desiredAngle = Math.atan2(goalY, goalX);
  }

  const diff = wrapAngle(desiredAngle - fish.angle);
  const turnStep = Math.max(-1.45 * dt, Math.min(1.45 * dt, diff * 1.9 * dt));
  fish.angle = wrapAngle(fish.angle + turnStep);

  const turnLoad = Math.min(1, Math.abs(diff));
  const targetSpeed = fish.baseSpeed * (0.86 + 0.24 * (1 - turnLoad * 0.5));
  fish.speed += (targetSpeed - fish.speed) * Math.min(1, dt * 2.5);
  fish.phase += dt * (2.5 + fish.speed * 0.042);

  head.x += Math.cos(fish.angle) * fish.speed * dt;
  head.y += Math.sin(fish.angle) * fish.speed * dt;

  for (let i = 1; i < SEGMENTS; i++) {
    const prev = fish.pts[i - 1];
    const curr = fish.pts[i];
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const d = Math.hypot(dx, dy) || 0.0001;
    curr.x = prev.x + (dx / d) * fish.segLen;
    curr.y = prev.y + (dy / d) * fish.segLen;
  }

  fish.rippleClock += dt;
  if (emitRipples && fish.rippleClock > 1.75) {
    fish.rippleClock = 0;
    const tail = fish.pts[SEGMENTS - 1];
    ripples.push({ x: tail.x, y: tail.y, r: 4, maxR: 38, alpha: 0.14 });
  }
}

function updateWavedSpine(fish: Fish) {
  for (let i = 0; i < SEGMENTS; i++) {
    const t = i / (SEGMENTS - 1);
    const p = fish.pts[i];
    const next = fish.pts[Math.min(SEGMENTS - 1, i + 1)];
    const prev = fish.pts[Math.max(0, i - 1)];
    const tx = i === SEGMENTS - 1 ? prev.x - p.x : p.x - next.x;
    const ty = i === SEGMENTS - 1 ? prev.y - p.y : p.y - next.y;
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    const sway = Math.sin(fish.phase - t * 5.2) * (fish.maxRadius * 0.72) * Math.pow(t, 1.55);
    fish.waved[i].x = p.x + nx * sway;
    fish.waved[i].y = p.y + ny * sway;
  }
}

function buildSilhouette(pts: Pt[], maxR: number, ox = 0, oy = 0): { left: Pt[]; right: Pt[] } {
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const t = i / (SEGMENTS - 1);
    const r = bodyRadius(t, maxR);
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(SEGMENTS - 1, i + 1)];
    const tx = i === 0 ? p.x - next.x : i === SEGMENTS - 1 ? prev.x - p.x : prev.x - next.x;
    const ty = i === 0 ? p.y - next.y : i === SEGMENTS - 1 ? prev.y - p.y : prev.y - next.y;
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    left.push({ x: p.x + ox + nx * r, y: p.y + oy + ny * r });
    right.push({ x: p.x + ox - nx * r, y: p.y + oy - ny * r });
  }
  return { left, right };
}

function traceBodyPath(ctx: CanvasRenderingContext2D, left: Pt[], right: Pt[]) {
  const ring = [...left, ...right.reverse()];
  const count = ring.length;
  const last = ring[count - 1];
  const first = ring[0];
  ctx.beginPath();
  ctx.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
  for (let i = 0; i < count; i++) {
    const curr = ring[i];
    const next = ring[(i + 1) % count];
    ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) / 2, (curr.y + next.y) / 2);
  }
  ctx.closePath();
}

function drawPairedFin(ctx: CanvasRenderingContext2D, anchor: Pt, dirAngle: number, side: 1 | -1, len: number, width: number, sweep: number, color: string) {
  ctx.save();
  ctx.translate(anchor.x, anchor.y);
  ctx.rotate(dirAngle + side * (0.95 + sweep));
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.45, side * -width * 0.4, len * 0.95, side * -width * 0.15, len, side * width * 0.35);
  ctx.bezierCurveTo(len * 0.65, side * width * 0.72, len * 0.2, side * width * 0.45, 0, 0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawTailFin(ctx: CanvasRenderingContext2D, fish: Fish, color: string) {
  const base = fish.waved[SEGMENTS - 1];
  const prev = fish.waved[SEGMENTS - 3];
  const backAngle = Math.atan2(base.y - prev.y, base.x - prev.x);
  const fanLen = fish.maxRadius * 2.35;
  const fanSpread = fish.maxRadius * 1.15;
  const flutter = Math.sin(fish.phase - 5.4) * 0.18;

  ctx.save();
  ctx.translate(base.x, base.y);
  ctx.rotate(backAngle + flutter);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(fanLen * 0.45, -fanSpread * 0.85, fanLen, -fanSpread);
  ctx.quadraticCurveTo(fanLen * 0.68, 0, fanLen, fanSpread);
  ctx.quadraticCurveTo(fanLen * 0.45, fanSpread * 0.85, 0, 0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawFish(ctx: CanvasRenderingContext2D, fish: Fish, alpha: number) {
  if (alpha <= 0.005) return;
  updateWavedSpine(fish);

  ctx.save();
  ctx.globalAlpha = alpha * 0.5;

  const shadow = buildSilhouette(fish.waved, fish.maxRadius * 0.96, 10, 14);
  traceBodyPath(ctx, shadow.left, shadow.right);
  ctx.fillStyle = 'rgba(8, 6, 4, 0.35)';
  ctx.fill();

  const pecIdx = Math.round(0.25 * (SEGMENTS - 1));
  const pecDir = Math.atan2(fish.waved[pecIdx - 1].y - fish.waved[pecIdx + 1].y, fish.waved[pecIdx - 1].x - fish.waved[pecIdx + 1].x);
  const pecSweep = Math.sin(fish.phase - 0.9) * 0.18;
  const pecR = bodyRadius(0.25, fish.maxRadius) * 0.7;
  drawPairedFin(ctx, { x: fish.waved[pecIdx].x - Math.sin(pecDir) * pecR, y: fish.waved[pecIdx].y + Math.cos(pecDir) * pecR }, pecDir, 1, fish.maxRadius * 1.75, fish.maxRadius * 0.82, pecSweep, fish.finColor);
  drawPairedFin(ctx, { x: fish.waved[pecIdx].x + Math.sin(pecDir) * pecR, y: fish.waved[pecIdx].y - Math.cos(pecDir) * pecR }, pecDir, -1, fish.maxRadius * 1.75, fish.maxRadius * 0.82, pecSweep, fish.finColor);

  const pelIdx = Math.round(0.52 * (SEGMENTS - 1));
  const pelDir = Math.atan2(fish.waved[pelIdx - 1].y - fish.waved[pelIdx + 1].y, fish.waved[pelIdx - 1].x - fish.waved[pelIdx + 1].x);
  const pelSweep = Math.sin(fish.phase - 2.1) * 0.14;
  drawPairedFin(ctx, fish.waved[pelIdx], pelDir, 1, fish.maxRadius * 1.05, fish.maxRadius * 0.52, pelSweep, fish.finColor);
  drawPairedFin(ctx, fish.waved[pelIdx], pelDir, -1, fish.maxRadius * 1.05, fish.maxRadius * 0.52, pelSweep, fish.finColor);

  drawTailFin(ctx, fish, fish.finColor);

  const body = buildSilhouette(fish.waved, fish.maxRadius);
  traceBodyPath(ctx, body.left, body.right);
  ctx.fillStyle = fish.baseColor;
  ctx.fill();

  ctx.save();
  traceBodyPath(ctx, body.left, body.right);
  ctx.clip();
  for (const patch of fish.patches) {
    const idx = Math.min(SEGMENTS - 2, Math.max(1, Math.round(patch.t * (SEGMENTS - 1))));
    const p = fish.waved[idx];
    const prev = fish.waved[idx - 1];
    const next = fish.waved[idx + 1];
    const ang = Math.atan2(prev.y - next.y, prev.x - next.x);
    ctx.save();
    ctx.translate(p.x - Math.sin(ang) * fish.maxRadius * patch.side, p.y + Math.cos(ang) * fish.maxRadius * patch.side);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, 0, patch.rx, patch.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = patch.color;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  ctx.beginPath();
  const dStart = Math.round(0.32 * (SEGMENTS - 1));
  const dEnd = Math.round(0.68 * (SEGMENTS - 1));
  ctx.moveTo(fish.waved[dStart].x, fish.waved[dStart].y);
  for (let i = dStart + 1; i <= dEnd; i++) ctx.lineTo(fish.waved[i].x, fish.waved[i].y);
  ctx.strokeStyle = fish.dorsalColor;
  ctx.lineWidth = Math.max(1.5, fish.maxRadius * 0.22);
  ctx.lineCap = 'round';
  ctx.stroke();

  const eyeIdx = 2;
  const ep = fish.waved[eyeIdx];
  const eDir = Math.atan2(fish.waved[0].y - fish.waved[3].y, fish.waved[0].x - fish.waved[3].x);
  const eyeOffset = bodyRadius(eyeIdx / (SEGMENTS - 1), fish.maxRadius) * 0.65;
  ctx.fillStyle = 'rgba(22, 18, 15, 0.72)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(ep.x - Math.sin(eDir) * eyeOffset * side, ep.y + Math.cos(eDir) * eyeOffset * side, Math.max(1.4, fish.maxRadius * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function Koi() {
  let canvas: HTMLCanvasElement | undefined;
  const [visible, setVisible] = createSignal(true);
  let onToggleRender: ((next: boolean, x: number, y: number) => void) | undefined;

  createEffect(() => true, () => {
    let hasDown = false;
    let downX = 0;
    let downY = 0;
    const onPointerDown = (event: PointerEvent) => {
      hasDown = true;
      downX = event.clientX;
      downY = event.clientY;
    };
    const onClick = (event: MouseEvent) => {
      const moved = hasDown && Math.hypot(event.clientX - downX, event.clientY - downY) > 6;
      hasDown = false;
      if (moved) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(INTERACTIVE_SELECTOR)) return;
      if (window.getSelection()?.toString().trim()) return;
      let next = true;
      setVisible(current => {
        next = !current;
        return next;
      });
      onToggleRender?.(next, event.clientX, event.clientY);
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
    let raf = 0;
    let last = 0;
    let opacity = 1;
    let targetOpacity = 1;

    const fishes: [Fish, Fish] = [
      makeFish(width * 0.68, height * 0.34, 2.55, 118, 15, 48, 'kohaku'),
      makeFish(width * 0.26, height * 0.66, -0.45, 92, 11.5, 40, 'amber'),
    ];
    const ripples: Ripple[] = [];

    function renderFrame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      for (const ripple of ripples) {
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, ripple.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(232, 228, 221, ${ripple.alpha.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (opacity > 0.005) {
        drawFish(ctx, fishes[1], opacity * 0.85);
        drawFish(ctx, fishes[0], opacity);
      }
    }

    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }

    function tick(now: number) {
      raf = 0;
      if (document.hidden) return;
      const dt = last === 0 ? 0.016 : Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      const fadeRate = targetOpacity > opacity ? 2.4 : 3.2;
      opacity += (targetOpacity - opacity) * Math.min(1, dt * fadeRate);
      if (Math.abs(targetOpacity - opacity) < 0.004) opacity = targetOpacity;

      if (!motionQuery.matches && opacity > 0.005) {
        stepFish(fishes[0], fishes[1], dt, width, height, ripples, targetOpacity > 0.5);
        stepFish(fishes[1], fishes[0], dt, width, height, ripples, false);
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const ripple = ripples[i];
        ripple.r += dt * 48;
        ripple.alpha -= dt * 0.24;
        if (ripple.alpha <= 0.005 || ripple.r >= ripple.maxR) ripples.splice(i, 1);
      }

      renderFrame();
      if (targetOpacity > 0 || opacity > 0.005 || ripples.length > 0) raf = requestAnimationFrame(tick);
    }

    function start() {
      if (document.hidden) return;
      if (motionQuery.matches) {
        opacity = targetOpacity;
        renderFrame();
        return;
      }
      if (!raf && (targetOpacity > 0 || opacity > 0.005 || ripples.length > 0)) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    }

    function resize() {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      width = rect.width || window.innerWidth;
      height = rect.height || window.innerHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderFrame();
    }

    onToggleRender = (next, x, y) => {
      targetOpacity = next ? 1 : 0;
      ripples.push({ x, y, r: 5, maxR: 54, alpha: 0.24 });
      if (motionQuery.matches) {
        opacity = targetOpacity;
        ripples.length = 0;
        renderFrame();
      } else {
        start();
      }
    };

    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    const onMotionChange = () => {
      if (motionQuery.matches) {
        stop();
        opacity = targetOpacity;
        ripples.length = 0;
        renderFrame();
      } else {
        start();
      }
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    document.addEventListener('visibilitychange', onVisibility);
    motionQuery.addEventListener('change', onMotionChange);
    resize();
    start();

    return () => {
      onToggleRender = undefined;
      stop();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      motionQuery.removeEventListener('change', onMotionChange);
    };
  });

  return <div {...stylex.attrs(styles.pond)} data-koi-pond data-koi-visible={visible() ? '1' : '0'} aria-hidden="true"><canvas ref={canvas} {...stylex.attrs(styles.canvas)} /></div>;
}
