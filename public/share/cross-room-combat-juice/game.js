/**
 * Cross-room combat juice — LittleJS arena + pixelfx slash/hit/coin overlay.
 * Neutral practice remake.
 */
'use strict';

import * as LJS from 'littlejs';
import { createFxOverlay } from './fx-overlay.js';

const { vec2, hsl, rgb, PI } = LJS;

const params = new URLSearchParams(location.search);
const STILL = params.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEMO = params.has('demo') || !params.has('play');

const TILE = 1;
const ROOM = {
  // cross / plus footprint in world units (tile centers)
  arms: [
    { x0: -6, x1: 6, y0: -3, y1: 3 }, // horizontal
    { x0: -3, x1: 3, y0: -6, y1: 6 }, // vertical
  ],
};

const PAL = {
  void: rgb(12 / 255, 4 / 255, 22 / 255),
  wall: rgb(42 / 255, 28 / 255, 72 / 255),
  wallHi: rgb(62 / 255, 44 / 255, 98 / 255),
  floor: rgb(28 / 255, 16 / 255, 48 / 255),
  floorHi: rgb(36 / 255, 22 / 255, 62 / 255),
  teal: rgb(0.35, 0.95, 0.9),
  tealDark: rgb(0.12, 0.45, 0.5),
  pink: rgb(1, 0.45, 0.7),
  ghost: rgb(0.25, 0.55, 0.65),
  gold: rgb(1, 0.75, 0.25),
  hp: rgb(0.45, 0.95, 0.95),
  white: rgb(1, 1, 1),
  black: rgb(0, 0, 0),
};

let player, enemies, coins, hp, hpMax, coinCount, greedy, hitstop, shakeLeft;
let overlay, demoClock, demoPhase;
let floorTiles = [];

function inRoom(x, y) {
  for (const a of ROOM.arms) {
    if (x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1) return true;
  }
  return false;
}

function clampToRoom(pos, rad = 0.45) {
  // soft clamp: if outside, pull toward nearest in-room point on axes
  if (inRoom(pos.x, pos.y)) return pos;
  let best = null;
  let bestD = 1e9;
  for (const a of ROOM.arms) {
    const cx = Math.min(a.x1 - rad, Math.max(a.x0 + rad, pos.x));
    const cy = Math.min(a.y1 - rad, Math.max(a.y0 + rad, pos.y));
    if (!inRoom(cx, cy)) continue;
    const d = (cx - pos.x) ** 2 + (cy - pos.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = vec2(cx, cy);
    }
  }
  return best || vec2(0, 0);
}

function worldToFx(pos) {
  // map world (-8..8) into overlay 320x180
  const sx = ((pos.x + 8) / 16) * overlay.width;
  const sy = ((8 - pos.y) / 16) * overlay.height;
  return { x: sx, y: sy };
}

function spawnEnemy(kind, pos) {
  enemies.push({
    kind,
    pos: pos.copy(),
    hp: kind === 'ghost' ? 28 : kind === 'bird' ? 18 : 22,
    flash: 0,
    t: Math.random() * 10,
    aim: 0,
  });
}

function resetArena() {
  LJS.engineObjectsDestroy();
  enemies = [];
  coins = [];
  hpMax = 80;
  hp = 80;
  coinCount = 0;
  greedy = 0.35;
  hitstop = 0;
  shakeLeft = 0;
  demoClock = 0;
  demoPhase = 0;

  player = {
    pos: vec2(0, -1),
    vel: vec2(),
    facing: 1,
    dashT: 0,
    slashT: 0,
    iFrames: 0,
    trail: [],
  };

  spawnEnemy('ghost', vec2(-2.5, 1.5));
  spawnEnemy('ghost', vec2(2.2, 2.0));
  spawnEnemy('pot', vec2(-3.5, -2.2));
  spawnEnemy('bird', vec2(1.5, -2.8));
}

function trySlash() {
  if (player.slashT > 0 || hitstop > 0) return;
  player.slashT = 0.35;
  const flip = player.facing < 0;
  const tip = player.pos.add(vec2(player.facing * 1.1, 0.2));
  const fx = worldToFx(tip);
  overlay.slash(fx.x, fx.y, flip);
  LJS.cameraShake(0.35);

  // hit enemies in arc
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    const to = e.pos.subtract(player.pos);
    const along = to.x * player.facing;
    const dist = to.length();
    if (along > 0.1 && dist < 2.4 && Math.abs(to.y) < 1.4) {
      e.hp -= 14;
      e.flash = 0.18;
      e.pos = clampToRoom(e.pos.add(vec2(player.facing * 0.55, 0)));
      const h = worldToFx(e.pos);
      overlay.hit(h.x, h.y);
      hitstop = 0.08;
      greedy = Math.min(1, greedy + 0.08);
      if (e.hp <= 0) {
        const c = worldToFx(e.pos);
        overlay.coins(c.x, c.y);
        coinCount += 1 + ((Math.random() * 2) | 0);
        for (let i = 0; i < 5; i++) {
          coins.push({
            pos: e.pos.add(vec2((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8)),
            life: 0.7 + Math.random() * 0.4,
            age: 0,
          });
        }
      }
    }
  }
}

function tryDash() {
  if (player.dashT > 0) return;
  player.dashT = 0.22;
  player.iFrames = 0.2;
  const dir = player.vel.length() > 0.05 ? player.vel.normalize() : vec2(player.facing, 0);
  player.vel = dir.scale(14);
  for (let i = 0; i < 6; i++) {
    player.trail.push({ pos: player.pos.copy(), life: 0.18 - i * 0.02 });
  }
}

function hurtPlayer(amount, from) {
  if (player.iFrames > 0 || STILL) return;
  hp = Math.max(0, hp - amount);
  player.iFrames = 0.45;
  hitstop = 0.06;
  LJS.cameraShake(0.5);
  const push = player.pos.subtract(from).normalize().scale(3);
  player.vel = player.vel.add(push);
  if (hp / hpMax < 0.25) greedy = Math.min(1, greedy + 0.05);
}

function buildFloor() {
  floorTiles = [];
  for (let x = -7; x <= 7; x++) {
    for (let y = -7; y <= 7; y++) {
      if (!inRoom(x, y)) continue;
      floorTiles.push({ x, y, odd: ((x + y) & 1) === 0 });
    }
  }
}

function drawRoom() {
  // void
  LJS.drawRect(vec2(0, 0), vec2(40, 40), PAL.void);
  // soft star dust
  for (let i = 0; i < 40; i++) {
    const sx = ((i * 73) % 37) - 18;
    const sy = ((i * 91) % 29) - 14;
    if (inRoom(sx, sy)) continue;
    LJS.drawRect(vec2(sx, sy), vec2(0.08, 0.08), rgb(1, 1, 1, 0.15 + (i % 5) * 0.05));
  }
  // floor
  for (const t of floorTiles) {
    LJS.drawRect(vec2(t.x, t.y), vec2(TILE * 0.98, TILE * 0.98), t.odd ? PAL.floor : PAL.floorHi);
  }
  // wall rim — tiles just outside room
  for (let x = -8; x <= 8; x++) {
    for (let y = -8; y <= 8; y++) {
      if (inRoom(x, y)) continue;
      let neighbor = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (inRoom(x + dx, y + dy)) {
          neighbor = true;
          break;
        }
      }
      if (!neighbor) continue;
      LJS.drawRect(vec2(x, y), vec2(1.02, 1.02), PAL.wall);
      LJS.drawRect(vec2(x, y + 0.15), vec2(0.7, 0.25), PAL.wallHi);
    }
  }
}

function drawSlashArc() {
  if (player.slashT <= 0) return;
  const u = 1 - player.slashT / 0.35;
  const facing = player.facing;
  const r = 1.6;
  for (let i = 0; i < 10; i++) {
    const a = (-0.9 + i * 0.2) * facing;
    const p = player.pos.add(vec2(Math.cos(a) * r * facing, Math.sin(a) * r * 0.55));
    const fade = Math.max(0, 1 - Math.abs(i / 10 - u) * 3);
    if (fade <= 0) continue;
    LJS.drawRect(p, vec2(0.35, 0.18), rgb(1, 1, 1, 0.35 + fade * 0.5), a * 0.5);
  }
}

function drawPlayer() {
  // dash trails
  for (const tr of player.trail) {
    const a = Math.max(0, tr.life / 0.18);
    LJS.drawRect(tr.pos, vec2(0.7, 0.45), rgb(0.5, 1, 0.95, a * 0.35));
  }
  const p = player.pos;
  const squash = player.dashT > 0 ? 1.25 : player.slashT > 0.2 ? 1.15 : 1;
  // body
  LJS.drawRect(p, vec2(0.7 * squash, 0.55 / squash), PAL.teal);
  LJS.drawRect(p.add(vec2(0, -0.28)), vec2(0.65, 0.22), PAL.tealDark);
  // horn / face
  LJS.drawRect(p.add(vec2(player.facing * 0.05, 0.28)), vec2(0.35, 0.25), PAL.white);
  LJS.drawRect(p.add(vec2(player.facing * 0.22, 0.42)), vec2(0.12, 0.22), PAL.white);
  // slash pose stub sword
  if (player.slashT > 0) {
    const ang = player.facing * (0.8 - player.slashT);
    LJS.drawRect(p.add(vec2(player.facing * 0.55, 0.1)), vec2(0.55, 0.12), PAL.white, ang);
  }
}

function drawEnemy(e) {
  if (e.hp <= 0) return;
  const flash = e.flash > 0;
  const c = flash ? PAL.white : e.kind === 'ghost' ? PAL.ghost : e.kind === 'bird' ? PAL.teal : PAL.pink;
  if (e.kind === 'ghost') {
    LJS.drawRect(e.pos, vec2(0.55, 1.1), c);
    LJS.drawRect(e.pos.add(vec2(0, 0.45)), vec2(0.45, 0.35), rgb(0.15, 0.2, 0.3));
    LJS.drawRect(e.pos.add(vec2(-0.12, 0.48)), vec2(0.12, 0.12), rgb(1, 0.2, 0.25));
    LJS.drawRect(e.pos.add(vec2(0.12, 0.48)), vec2(0.12, 0.12), rgb(1, 0.2, 0.25));
    LJS.drawRect(e.pos.add(vec2(0.25, 0.05)), vec2(0.35, 0.08), PAL.white, 0.4);
  } else if (e.kind === 'bird') {
    LJS.drawRect(e.pos, vec2(0.7, 0.45), c);
    LJS.drawRect(e.pos.add(vec2(0, 0.28)), vec2(0.35, 0.25), PAL.pink);
    LJS.drawRect(e.pos.add(vec2(-0.4, 0)), vec2(0.25, 0.12), c, -0.4);
  } else {
    // pot / skull
    LJS.drawRect(e.pos, vec2(0.7, 0.7), c);
    LJS.drawRect(e.pos.add(vec2(0, 0.1)), vec2(0.35, 0.28), PAL.white);
    LJS.drawRect(e.pos.add(vec2(0, 0.45)), vec2(0.12, 0.35), PAL.white, 0.5);
  }
}

function drawCoins() {
  for (const c of coins) {
    const bob = Math.sin(c.age * 14) * 0.08;
    LJS.drawRect(c.pos.add(vec2(0, bob)), vec2(0.28, 0.28), PAL.gold);
    LJS.drawRect(c.pos.add(vec2(0, bob)), vec2(0.12, 0.18), PAL.white);
  }
}

function drawHud() {
  // screen-space HUD via drawRect(..., screenSpace=true) — check API
  // LittleJS: drawRect(pos, size, color, angle, useWebGL, screenSpace)
  const barW = 180;
  const barH = 18;
  const x = 24;
  const y = 24;
  LJS.drawRect(vec2(x + barW / 2, y), vec2(barW + 6, barH + 6), PAL.white, 0, undefined, true);
  LJS.drawRect(vec2(x + barW / 2, y), vec2(barW, barH), rgb(0.15, 0.1, 0.22), 0, undefined, true);
  const fill = Math.max(0, (hp / hpMax) * barW);
  LJS.drawRect(vec2(x + fill / 2, y), vec2(fill, barH - 2), PAL.hp, 0, undefined, true);

  // hp text as blocks (no font atlas) — skip; HTML hud shows controls
  // coin chip
  LJS.drawRect(vec2(x + 12, y + 32), vec2(16, 16), PAL.gold, 0, undefined, true);
  // greedy meter vertical
  const gx = 22;
  const gy = 200;
  const gh = 140;
  LJS.drawRect(vec2(gx, gy + gh / 2), vec2(16, gh + 6), rgb(0.9, 0.9, 1), 0, undefined, true);
  LJS.drawRect(vec2(gx, gy + gh / 2), vec2(12, gh), rgb(0.18, 0.1, 0.28), 0, undefined, true);
  const gf = Math.max(2, greedy * gh);
  LJS.drawRect(vec2(gx, gy + gh - gf / 2), vec2(12, gf), rgb(1, 0.55, 0.25), 0, undefined, true);
  LJS.drawRect(vec2(gx, gy + gh - gf / 2), vec2(12, Math.min(gf, gh * 0.25)), rgb(0.7, 0.35, 0.85), 0, undefined, true);

  // item slots
  for (let i = 0; i < 4; i++) {
    LJS.drawRect(vec2(36 + i * 36, LJS.mainCanvasSize.y - 36), vec2(28, 28), rgb(0.25, 0.15, 0.4), 0, undefined, true);
  }
}

function drawHpNumbers() {
  // tiny 7-seg style via rects for "NN/80"
  const label = `${Math.max(0, hp | 0)}/${hpMax}`;
  // also show coin count near gold chip using overlay canvas text once in renderPost
  const el = document.getElementById('stats');
  if (el) el.textContent = `${label}   coins x${coinCount}`;
}

function gameInit() {
  LJS.setCanvasFixedSize(vec2(1280, 720));
  LJS.setCameraScale(64);
  LJS.setCameraPos(vec2(0, 0));
  LJS.setShowSplashScreen(false);

  overlay = createFxOverlay();
  buildFloor();
  resetArena();

  // stats line under controls
  const stats = document.createElement('div');
  stats.id = 'stats';
  document.getElementById('hud').appendChild(stats);
}

function demoBrain(dt) {
  demoClock += dt;
  // scripted balance-torture loop inspired by the source post's readability beats
  if (demoPhase === 0 && demoClock > 0.15) {
    player.facing = 1;
    trySlash();
    demoPhase = 1;
  } else if (demoPhase === 1 && demoClock > 0.55) {
    tryDash();
    demoPhase = 2;
  } else if (demoPhase === 2 && demoClock > 1.6) {
    player.facing = -1;
    player.pos = clampToRoom(player.pos.add(vec2(-0.4, 0.2)));
    trySlash();
    demoPhase = 3;
  } else if (demoPhase === 3 && demoClock > 2.4) {
    // take a hit for the low-HP beat
    if (hp > 20) hurtPlayer(18, enemies[0]?.pos || vec2(2, 2));
    demoPhase = 4;
  } else if (demoPhase === 4 && demoClock > 3.2) {
    trySlash();
    demoPhase = 5;
  } else if (demoPhase === 5 && demoClock > 4.5) {
    demoClock = 0;
    demoPhase = 0;
    if (enemies.every((e) => e.hp <= 0) || hp <= 0) resetArena();
  }
  // wander
  player.vel = player.vel.add(vec2(Math.sin(demoClock * 1.7) * 0.4, Math.cos(demoClock * 1.3) * 0.3));
}

function gameUpdate() {
  const dt = STILL ? 0 : LJS.timeDelta;
  if (hitstop > 0) {
    hitstop -= LJS.timeDelta;
    overlay.update(0); // freeze juice too during hitstop? keep a trickle
    if (!STILL) overlay.update(LJS.timeDelta * 0.25);
    return;
  }

  if (!STILL) overlay.update(LJS.timeDelta);

  // input
  let move = vec2();
  if (!DEMO) {
    if (LJS.keyIsDown('ArrowLeft') || LJS.keyIsDown('KeyA')) move.x -= 1;
    if (LJS.keyIsDown('ArrowRight') || LJS.keyIsDown('KeyD')) move.x += 1;
    if (LJS.keyIsDown('ArrowUp') || LJS.keyIsDown('KeyW')) move.y += 1;
    if (LJS.keyIsDown('ArrowDown') || LJS.keyIsDown('KeyS')) move.y -= 1;
    if (move.length() > 0) {
      move = move.normalize();
      player.facing = move.x === 0 ? player.facing : Math.sign(move.x);
    }
    player.vel = vec2(player.vel.x * 0.82, player.vel.y * 0.82).add(move.scale(0.95));
    if (LJS.keyWasPressed('Space') || LJS.mouseWasPressed(0)) trySlash();
    if (LJS.keyWasPressed('ShiftLeft') || LJS.keyWasPressed('ShiftRight')) tryDash();
  } else if (!STILL) {
    demoBrain(LJS.timeDelta);
    player.vel = vec2(player.vel.x * 0.86, player.vel.y * 0.86);
  }

  if (LJS.keyWasPressed('KeyR')) resetArena();

  // timers
  player.slashT = Math.max(0, player.slashT - LJS.timeDelta);
  player.dashT = Math.max(0, player.dashT - LJS.timeDelta);
  player.iFrames = Math.max(0, player.iFrames - LJS.timeDelta);
  for (const tr of player.trail) tr.life -= LJS.timeDelta;
  player.trail = player.trail.filter((t) => t.life > 0);

  // integrate
  if (!STILL) {
    player.pos = clampToRoom(player.pos.add(player.vel.scale(LJS.timeDelta)));
    if (player.dashT <= 0) player.vel = vec2(player.vel.x * 0.9, player.vel.y * 0.9);
  }

  // enemies
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    e.flash = Math.max(0, e.flash - LJS.timeDelta);
    if (STILL) continue;
    e.t += LJS.timeDelta;
    const toP = player.pos.subtract(e.pos);
    const dist = toP.length();
    if (e.kind === 'ghost') {
      e.pos = clampToRoom(e.pos.add(toP.normalize().scale(1.1 * LJS.timeDelta)));
      if (dist < 0.85) hurtPlayer(8, e.pos);
    } else if (e.kind === 'bird') {
      e.pos = clampToRoom(
        e.pos.add(vec2(Math.cos(e.t * 2.2) * 1.6, Math.sin(e.t * 1.7) * 1.2).scale(LJS.timeDelta)),
      );
      if (dist < 0.7) hurtPlayer(6, e.pos);
    } else {
      // pot idle bob
      e.pos.y += Math.sin(e.t * 3) * 0.002;
      if (dist < 0.65) hurtPlayer(5, e.pos);
    }
  }

  for (const c of coins) {
    c.age += LJS.timeDelta;
    c.life -= LJS.timeDelta;
    if (c.pos.distance(player.pos) < 0.7) {
      c.life = 0;
      coinCount += 1;
      greedy = Math.min(1, greedy + 0.03);
    }
  }
  coins = coins.filter((c) => c.life > 0);

  drawHpNumbers();
}

function gameUpdatePost() {}

function gameRender() {
  drawRoom();
  for (const e of enemies) drawEnemy(e);
  drawCoins();
  drawSlashArc();
  drawPlayer();
}

function gameRenderPost() {
  drawHud();
  // blit pixelfx overlay (additive glow over dark arena)
  const cvs = overlay.draw();
  const ctx = LJS.mainContext;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cvs, 0, 0, LJS.mainCanvasSize.x, LJS.mainCanvasSize.y);
  ctx.restore();

  // coin / hp readout
  ctx.save();
  ctx.font = '16px monospace';
  ctx.fillStyle = '#e8e0ff';
  ctx.fillText(`${Math.max(0, hp | 0)} / ${hpMax}`, 28, 58);
  ctx.fillStyle = '#ffd27a';
  ctx.fillText(`x${coinCount}`, 48, 86);
  ctx.fillStyle = '#e8e0ff';
  ctx.save();
  ctx.translate(10, 160);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('GREEDY', 0, 0);
  ctx.restore();
  ctx.restore();
}

LJS.engineInit(gameInit, gameUpdate, gameUpdatePost, gameRender, gameRenderPost, []);
