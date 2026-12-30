import { createEffect, createSignal, For } from 'solid-js';
import { Icon } from './Icon';
import heatmapData from './generated/github-heatmap.json';

interface ContributionDay {
  date: string;
  count: number;
  level: number;
  weekday: number;
}
interface ContributionWeek {
  contributionDays: ContributionDay[];
}
interface HeatmapDataset {
  username: string;
  total: number;
  weeks: ContributionWeek[];
}

const DATA = heatmapData as HeatmapDataset;
const COLS = DATA.weeks.length;
const MAX_SEGMENTS = 32;
const CELL_STEP = 11;
const cellX = (col: number) => col * CELL_STEP + 4;
const cellY = (row: number) => row * CELL_STEP + 18;
const DIRS: [number, number][] = [[1, 0], [0, 1], [0, -1], [-1, 0]];
const DIR_VEC: Record<string, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

const keyOf = (c: number, r: number) => c * 7 + r;
const samePt = (a: [number, number], b: [number, number]) => a[0] === b[0] && a[1] === b[1];
const adjacent = (a: [number, number], b: [number, number]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;

export function HeatmapSnake(props: { isZh: boolean }) {
  let rootRef: HTMLDivElement | undefined;
  let boardRef: HTMLDivElement | undefined;
  const [action, setAction] = createSignal<'pause' | 'resume' | 'back' | 'reduced'>('resume');
  const pauseLabel = () => ({
    pause: props.isZh ? '暂停' : 'Pause snake',
    resume: props.isZh ? '继续' : 'Resume snake',
    back: props.isZh ? '回到自动' : 'Back to animation',
    reduced: props.isZh ? '已减弱动态' : 'Motion reduced',
  })[action()];
  const playLabel = () => action() === 'back'
    ? (props.isZh ? '重开' : 'Restart round')
    : (props.isZh ? '玩一局' : 'Play a round');

  createEffect(() => props.isZh, zh => {
    const root = rootRef;
    const board = boardRef;
    if (!root || !board) return;

    const segs = Array.from(root.querySelectorAll<SVGLineElement>('[data-snake-segment]'));
    const bodyGroup = root.querySelector<SVGGElement>('[data-snake-body]');
    const headGroup = root.querySelector<SVGGElement>('[data-snake-head]');
    const foodEl = root.querySelector<SVGCircleElement>('[data-snake-food]');
    const controlsEl = root.querySelector<HTMLDivElement>('[data-snake-controls]');
    const statusEl = root.querySelector<HTMLSpanElement>('[data-snake-status]');
    if (!bodyGroup || !headGroup || !foodEl || !controlsEl || !statusEl) return;

    const t = {
      hint: zh ? '四边穿墙，吃到果子会变长。' : 'Edges wrap around. Eat dots to grow.',
      score: (p: number, len: number) => zh ? `吃到 ${p} 颗 · 长度 ${len}` : `${p} collected · length ${len}`,
      over: (p: number) => zh ? `结束 · 共吃到 ${p} 颗，再来一局？` : `Round over · ${p} collected. Play another?`,
    };

    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const maxLen = Math.max(3, segs.length - 1);
    const cellEls = new Map<number, SVGRectElement>();
    for (const el of Array.from(root.querySelectorAll<SVGRectElement>('[data-contribution]'))) {
      cellEls.set(keyOf(Number(el.dataset.col), Number(el.dataset.row)), el);
    }

    let autoSnake: [number, number][] = [];
    let gameSnake: [number, number][] = [];
    let prevPts: [number, number][] = [];
    let curPts: [number, number][] = [];
    let paintedSegs = 0;
    let headingDeg = 0;
    let grew = false;
    let mode: 'auto' | 'game' = 'auto';
    let paused = true; // default: static heatmap, user opts in
    let visible = false;
    let destroyed = false;
    let raf = 0;
    let lastTs = 0;
    let accMs = 0;
    let dir: [number, number] = [1, 0];
    let nextDir: [number, number] = [1, 0];
    let food: [number, number] = [12, 3];
    let score = 0;

    const setLine = (el: SVGLineElement, x1: number, y1: number, x2: number, y2: number, w: number) => {
      el.setAttribute('x1', x1.toFixed(2));
      el.setAttribute('y1', y1.toFixed(2));
      el.setAttribute('x2', x2.toFixed(2));
      el.setAttribute('y2', y2.toFixed(2));
      el.setAttribute('stroke-width', w.toFixed(2));
      el.setAttribute('opacity', '1');
    };

    const computeAngle = (pts: [number, number][]) => {
      if (pts.length < 2) return 0;
      let dx = pts[0][0] - pts[1][0];
      let dy = pts[0][1] - pts[1][1];
      if (Math.abs(dx) > 1) dx = -Math.sign(dx);
      if (Math.abs(dy) > 1) dy = -Math.sign(dy);
      return (180 / Math.PI) * Math.atan2(dy, dx);
    };

    const syncBody = (pts: [number, number][]) => {
      const len = pts.length;
      bodyGroup.setAttribute('opacity', len ? (mode === 'game' ? (0.58 + 0.42 * Math.min(1, (len - 3) / 14)).toFixed(3) : '1') : '0');
      if (!len) {
        for (let i = 0; i < paintedSegs; i++) segs[i].setAttribute('opacity', '0');
        paintedSegs = 0;
        return;
      }
      const denom = Math.max(1, len - 1);
      const count = len > 1 && prevPts.length > 0 && !grew && adjacent(prevPts[prevPts.length - 1], pts[len - 1]) ? len : Math.max(0, len - 1);
      for (let i = 1; i < len - 1; i++) {
        if (!adjacent(pts[i], pts[i + 1])) { segs[i].setAttribute('opacity', '0'); continue; }
        setLine(segs[i], cellX(pts[i][0]), cellY(pts[i][1]), cellX(pts[i + 1][0]), cellY(pts[i + 1][1]), 7.6 - (4.6 * i) / denom);
      }
      const used = Math.min(segs.length, count);
      for (let i = used; i < paintedSegs; i++) segs[i].setAttribute('opacity', '0');
      paintedSegs = used;
      foodEl.setAttribute('opacity', mode === 'game' ? '1' : '0');
      foodEl.setAttribute('cx', String(cellX(food[0])));
      foodEl.setAttribute('cy', String(cellY(food[1])));
    };

    const syncFrame = (alpha: number, dtMs: number) => {
      const len = curPts.length;
      if (!len) return;
      const head = curPts[0];
      const hasPrev = prevPts.length > 0;
      const prevHead = hasPrev ? prevPts[0] : head;
      const smooth = hasPrev && adjacent(prevHead, head);
      const hx = smooth ? cellX(prevHead[0] + (head[0] - prevHead[0]) * alpha) : cellX(head[0]);
      const hy = smooth ? cellY(prevHead[1] + (head[1] - prevHead[1]) * alpha) : cellY(head[1]);
      if (len > 1) {
        const neck = curPts[1];
        if (adjacent(head, neck)) setLine(segs[0], hx, hy, cellX(neck[0]), cellY(neck[1]), 7.6);
        else if (smooth) setLine(segs[0], hx, hy, cellX(prevHead[0]), cellY(prevHead[1]), 7.6);
        else segs[0].setAttribute('opacity', '0');
      }
      const tailIdx = len - 1;
      if (tailIdx > 0 && tailIdx < segs.length && !grew && hasPrev) {
        const prevTail = prevPts[prevPts.length - 1];
        const curTail = curPts[tailIdx];
        if (adjacent(prevTail, curTail)) {
          const tx = cellX(prevTail[0] + (curTail[0] - prevTail[0]) * alpha);
          const ty = cellY(prevTail[1] + (curTail[1] - prevTail[1]) * alpha);
          setLine(segs[tailIdx], cellX(curTail[0]), cellY(curTail[1]), tx, ty, 7.6 - (4.6 * tailIdx) / Math.max(1, len - 1));
        }
      }
      const targetDeg = computeAngle(curPts);
      if (dtMs > 0) {
        let diff = ((targetDeg - headingDeg + 540) % 360) - 180;
        if (diff < -180) diff += 360;
        headingDeg += diff * (1 - Math.exp(-0.022 * dtMs));
      } else headingDeg = targetDeg;
      headGroup.setAttribute('transform', `translate(${hx.toFixed(2)},${hy.toFixed(2)}) rotate(${headingDeg.toFixed(1)})`);
    };

    const setSnake = (pts: [number, number][], didGrow = false, snap = false) => {
      prevPts = snap ? pts.map(p => [p[0], p[1]]) : curPts.map(p => [p[0], p[1]]);
      curPts = pts;
      grew = didGrow;
      if (snap) headingDeg = computeAngle(curPts);
      syncBody(curPts);
      syncFrame(snap ? 1 : 0, 0);
    };

    const isEdible = (c: number, r: number) => {
      const el = cellEls.get(keyOf(c, r));
      return Boolean(el && el.dataset.level !== '0' && el.dataset.eaten === undefined);
    };
    const restoreCells = () => {
      cellEls.forEach(el => {
        if (el.dataset.eaten !== undefined) {
          delete el.dataset.eaten;
          el.setAttribute('fill', `var(--green-${el.dataset.level})`);
        }
      });
    };
    const resetAuto = () => {
      restoreCells();
      autoSnake = [[2, 3], [1, 3], [0, 3]];
      setSnake(autoSnake, false, true);
    };
    const placeFood = () => {
      const open: [number, number][] = [];
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < 7; r++) {
          if (!gameSnake.some(p => samePt(p, [c, r]))) open.push([c, r]);
        }
      }
      if (!open.length) { endGame(); return; }
      food = open[(37 * score + 51) % open.length];
    };
    const endGame = () => {
      paused = true;
      statusEl.textContent = t.over(score);
    };

    const stepAuto = () => {
      if (!autoSnake.length) { resetAuto(); return; }
      const head = autoSnake[0];
      const blocked = new Set<number>();
      for (let i = 0; i < autoSnake.length - 1; i++) blocked.add(keyOf(autoSnake[i][0], autoSnake[i][1]));
      const parent = new Int32Array(COLS * 7).fill(-2);
      const start = keyOf(head[0], head[1]);
      parent[start] = -1;
      const queue = [start];
      let target = -1;
      for (let qi = 0; qi < queue.length && target === -1; qi++) {
        const cur = queue[qi];
        const cc = (cur / 7) | 0;
        const cr = cur - cc * 7;
        for (const [dc, dr] of DIRS) {
          const nc = cc + dc;
          const nr = cr + dr;
          if (nc < 0 || nc >= COLS || nr < 0 || nr >= 7) continue;
          const nk = keyOf(nc, nr);
          if (blocked.has(nk) || parent[nk] !== -2) continue;
          parent[nk] = cur;
          if (isEdible(nc, nr)) { target = nk; break; }
          queue.push(nk);
        }
      }
      let step: [number, number] | null = null;
      if (target !== -1) {
        let cur = target;
        while (parent[cur] !== start && parent[cur] !== -1) cur = parent[cur];
        const sc = (cur / 7) | 0;
        step = [sc, cur - sc * 7];
      } else {
        for (const [dc, dr] of DIRS) {
          const nc = head[0] + dc;
          const nr = head[1] + dr;
          if (nc >= 0 && nc < COLS && nr >= 0 && nr < 7 && !blocked.has(keyOf(nc, nr))) { step = [nc, nr]; break; }
        }
      }
      if (!step) { resetAuto(); return; }
      const prev = autoSnake.map(p => [p[0], p[1]] as [number, number]);
      autoSnake.unshift(step);
      let didGrow = false;
      if (isEdible(step[0], step[1])) {
        const el = cellEls.get(keyOf(step[0], step[1]))!;
        el.dataset.eaten = '';
        el.setAttribute('fill', 'var(--green-0)');
        if (autoSnake.length > maxLen) autoSnake.pop();
        else didGrow = true;
      } else {
        autoSnake.pop();
      }
      if (target === -1) {
        let anyLeft = false;
        cellEls.forEach(el => { if (!anyLeft && el.dataset.level !== '0' && el.dataset.eaten === undefined) anyLeft = true; });
        if (!anyLeft) { resetAuto(); return; }
      }
      prevPts = prev;
      curPts = autoSnake;
      grew = didGrow;
      syncBody(curPts);
    };

    const tickSim = () => {
      if (mode === 'auto') { stepAuto(); return; }
      dir = nextDir;
      const head: [number, number] = [(gameSnake[0][0] + dir[0] + COLS) % COLS, (gameSnake[0][1] + dir[1] + 7) % 7];
      const ate = samePt(head, food);
      const checkBody = ate ? gameSnake : gameSnake.slice(0, -1);
      if (checkBody.some(p => samePt(p, head))) { endGame(); return; }
      const prev = gameSnake.map(p => [p[0], p[1]] as [number, number]);
      gameSnake.unshift(head);
      let didGrow = false;
      if (ate) {
        score++;
        if (gameSnake.length > maxLen) gameSnake.pop();
        else didGrow = true;
        placeFood();
        statusEl.textContent = t.score(score, gameSnake.length);
      } else gameSnake.pop();
      prevPts = prev;
      curPts = gameSnake;
      grew = didGrow;
      syncBody(curPts);
    };

    const loop = (ts: number) => {
      if (destroyed || paused || !visible || document.hidden || motionMq.matches) { raf = 0; return; }
      const dt = lastTs ? Math.min(ts - lastTs, 50) : 16;
      lastTs = ts;
      accMs += dt;
      while (accMs >= 140) {
        accMs -= 140;
        tickSim();
        if (paused) return;
      }
      if (curPts.length) syncFrame(Math.min(1, accMs / 140), dt);
      raf = requestAnimationFrame(loop);
    };

    const refreshLoop = () => {
      setAction(mode === 'game' ? 'back' : motionMq.matches ? 'reduced' : paused ? 'resume' : 'pause');
      cancelAnimationFrame(raf);
      raf = 0;
      lastTs = 0;
      if (motionMq.matches && mode === 'auto') {
        prevPts = [];
        curPts = [];
        syncBody([]);
        restoreCells();
        return;
      }
      if (paused || !visible || document.hidden || motionMq.matches) return;
      if (mode === 'auto' && !autoSnake.length) resetAuto();
      raf = requestAnimationFrame(loop);
    };

    const turn = (name: string) => {
      if (mode !== 'game' || paused) return;
      const v = DIR_VEC[name];
      if (v && !(v[0] === -dir[0] && v[1] === -dir[1])) nextDir = v;
      if (motionMq.matches) { tickSim(); syncFrame(1, 0); }
    };

    const onClick = (ev: MouseEvent) => {
      const target = ev.target instanceof Element ? ev.target : null;
      if (!target) return;
      if (target.closest('[data-snake-play]')) {
        mode = 'game';
        restoreCells();
        autoSnake = [];
        paused = false;
        accMs = 0;
        score = 0;
        dir = [1, 0];
        nextDir = [1, 0];
        gameSnake = [[3, 3], [2, 3], [1, 3]];
        placeFood();
        controlsEl.hidden = false;
        statusEl.textContent = t.hint;
        setSnake(gameSnake, false, true);
        board.focus({ preventScroll: true });
        refreshLoop();
      } else if (target.closest('[data-snake-pause]')) {
        if (mode === 'game') {
          mode = 'auto';
          paused = false;
          accMs = 0;
          controlsEl.hidden = true;
          resetAuto();
        } else {
          paused = !paused;
        }
        refreshLoop();
      } else {
        const dirBtn = target.closest<HTMLElement>('[data-snake-direction]');
        if (dirBtn?.dataset.snakeDirection) turn(dirBtn.dataset.snakeDirection);
      }
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      const map: Record<string, string> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
      const mapped = map[ev.key];
      if (mapped && mode === 'game') { ev.preventDefault(); turn(mapped); }
      if (ev.key === 'Escape' && mode === 'game') {
        mode = 'auto';
        paused = false;
        accMs = 0;
        controlsEl.hidden = true;
        resetAuto();
        refreshLoop();
      }
    };

    statusEl.textContent = t.hint;

    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? false; refreshLoop(); })
      : null;
    if (io) io.observe(board);
    else visible = true;

    root.addEventListener('click', onClick);
    board.addEventListener('keydown', onKeyDown);
    motionMq.addEventListener('change', refreshLoop);
    document.addEventListener('visibilitychange', refreshLoop);
    refreshLoop();

    return () => {
      destroyed = true;
      cancelAnimationFrame(raf);
      io?.disconnect();
      root.removeEventListener('click', onClick);
      board.removeEventListener('keydown', onKeyDown);
      motionMq.removeEventListener('change', refreshLoop);
      document.removeEventListener('visibilitychange', refreshLoop);
    };
  });

  const viewW = COLS * CELL_STEP + 4;
  return (
    <div ref={rootRef} class="heatmap-wrap">
      <div
        ref={boardRef}
        class="heatmap-board"
        tabindex={0}
        role="group"
        aria-label={props.isZh ? 'GitHub 贡献热力图与贪吃蛇' : 'GitHub contributions and snake game'}
      >
        <svg viewBox={`-2 0 ${viewW} 102`} class="heatmap-svg" role="img" aria-label={props.isZh ? `过去一年共 ${DATA.total} 次 GitHub 贡献` : `${DATA.total} GitHub contributions in the past year`}>
          <g>
            <For each={DATA.weeks}>{(week, colIdx) => (
              <For each={week.contributionDays}>{day => (
                <rect
                  data-contribution="true"
                  data-col={colIdx()}
                  data-row={day.weekday}
                  data-level={day.level}
                  x={colIdx() * CELL_STEP}
                  y={day.weekday * CELL_STEP + 14}
                  width="8"
                  height="8"
                  rx="2"
                  fill={`var(--green-${day.level})`}
                >
                  <title>{`${day.count} contributions · ${day.date}`}</title>
                </rect>
              )}</For>
            )}</For>
          </g>
          <g data-snake-body="true" class="snake-body" opacity="0">
            <For each={Array.from({ length: MAX_SEGMENTS })}>{() => (
              <line data-snake-segment="true" opacity="0" />
            )}</For>
            <g data-snake-head="true" class="snake-head">
              <path class="snake-tongue" d="M4.5 0h3.6M8.1 0l1.7-1.5M8.1 0l1.7 1.5" />
              <ellipse rx="5" ry="4.2" />
              <circle class="snake-eye" cx="1.6" cy="-1.9" r="1.0" />
              <circle class="snake-eye" cx="1.6" cy="1.9" r="1.0" />
            </g>
          </g>
          <circle data-snake-food="true" class="snake-food" r="3.1" opacity="0" />
        </svg>
      </div>
      <div class="heatmap-meta">
        <span class="heatmap-count">
          <strong>{DATA.total.toLocaleString()}</strong>{' '}
          {props.isZh ? '次贡献' : 'contributions'}
        </span>
        <div class="heatmap-actions">
          <button type="button" class="heatmap-btn" data-snake-pause="true" disabled={action() === 'reduced'} aria-label={pauseLabel()} title={pauseLabel()}>
            <Icon name={action() === 'back' ? 'Undo' : action() === 'resume' ? 'Play' : 'Pause'} size="md"/>
          </button>
          <button type="button" class="heatmap-btn heatmap-btn-accent" data-snake-play="true" aria-label={playLabel()} title={playLabel()}>
            <Icon name={action() === 'back' ? 'Restart' : 'Gamepad'} size="md"/>
          </button>
        </div>
      </div>
      <div class="heatmap-dpad-row" data-snake-controls="true" hidden>
        <div class="heatmap-status-group">
          <span class="heatmap-status-line">
            <span class="heatmap-status-dot" aria-hidden="true"/>
            <span class="heatmap-status" data-snake-status="true" role="status"></span>
          </span>
          <span class="heatmap-keys-hint" aria-hidden="true">
            <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd>
            <span class="heatmap-keys-sep">·</span>
            <kbd>Esc</kbd>
            <span>{props.isZh ? '退出' : 'exit'}</span>
          </span>
        </div>
        <div class="heatmap-dpad" role="group" aria-label={props.isZh ? '方向控制' : 'Directional pad'}>
          <button type="button" class="dpad-arm dpad-up" data-snake-direction="up" aria-label={props.isZh ? '向上' : 'Move up'}>
            <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 2.2 8.4 7.6H1.6Z" fill="currentColor"/></svg>
          </button>
          <button type="button" class="dpad-arm dpad-left" data-snake-direction="left" aria-label={props.isZh ? '向左' : 'Move left'}>
            <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2.2 5 7.6 1.6v6.8Z" fill="currentColor"/></svg>
          </button>
          <span class="dpad-center" aria-hidden="true"/>
          <button type="button" class="dpad-arm dpad-right" data-snake-direction="right" aria-label={props.isZh ? '向右' : 'Move right'}>
            <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M7.8 5 2.4 1.6v6.8Z" fill="currentColor"/></svg>
          </button>
          <button type="button" class="dpad-arm dpad-down" data-snake-direction="down" aria-label={props.isZh ? '向下' : 'Move down'}>
            <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 7.8 8.4 2.4H1.6Z" fill="currentColor"/></svg>
          </button>
        </div>
      </div>
    </div>
  );
}
