import * as THREE from 'three';
import * as K from './kit.js';
import { volumePour, foamLip, spray } from './spill.js';
import { toon } from '../engine/materials.js';

// Tropical island pixel diorama. Procedural only.

const SIZE = 16, CELLS = 48, WATER = 0, BASE = -3.6, STEP = 0.24;
const S2 = Math.SQRT1_2;
const toUV = (x, z) => [(x - z) * S2, (x + z) * S2];
const toXZ = (u, v) => [(u + v) * S2, (v - u) * S2];

const HEAD = toXZ(5.15, 1.3);
const HOME = toXZ(1.5, -0.7);
const GARDEN = toXZ(-4.5, -3.35);
// Pier toward camera with open lagoon corridor
const pierUV = { u0: -1.4, u1: 2.2, v: 2.9 };
const PIER_A = toXZ(pierUV.u0, pierUV.v);
const PIER_B = toXZ(pierUV.u1, pierUV.v);
const PIER_Z = (PIER_A[1] + PIER_B[1]) / 2;
const PIER_X0 = Math.min(PIER_A[0], PIER_B[0]);
const PIER_X1 = Math.max(PIER_A[0], PIER_B[0]);
const PIER_MID = [(PIER_X0 + PIER_X1) / 2, PIER_Z];

const PATH = [
  toXZ(-4.0, -3.0), toXZ(-2.2, -1.8), toXZ(-0.2, -0.85),
  toXZ(1.15, -0.3), toXZ(2.55, 0.4), [HEAD[0] - 0.55, HEAD[1] - 0.85],
];
const PATH2 = [toXZ(-3.4, -1.2), toXZ(-2.0, 0.35), toXZ(-0.4, 1.5), toXZ(1.4, 1.9)];

const bump = (x, z, [cx, cz], r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
function segDist(px, pz, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
const pathDist = (x, z) => {
  let d = Infinity;
  for (const line of [PATH, PATH2]) for (let i = 0; i < line.length - 1; i++) d = Math.min(d, segDist(x, z, line[i], line[i + 1]));
  return d;
};
const nearPier = (x, z) => Math.hypot(x - PIER_MID[0], z - PIER_MID[1]) < 4.0
  || (Math.abs(z - PIER_Z) < 2.6 && x > PIER_X0 - 1.8 && x < PIER_X1 + 3.0);

function palmGeometry(rand, { h = 3.5 } = {}) {
  const trunk = '#8a5a32', frond = '#3f9a4e', frond2 = '#2f7a3c';
  const parts = [];
  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.16, h * 0.82, 6);
  trunkGeo.translate(0, h * 0.41, 0);
  K.paint(trunkGeo, trunk);
  trunkGeo.rotateZ((rand() - 0.5) * 0.22);
  trunkGeo.rotateX((rand() - 0.5) * 0.14);
  parts.push(trunkGeo);
  const tipY = h * 0.86;
  for (let i = 0; i < 10; i++) {
    const len = 1.4 + rand() * 0.55;
    const fr = new THREE.BoxGeometry(0.14, 0.06, len);
    fr.translate(0, 0, len * 0.42);
    fr.rotateX(-0.4 - rand() * 0.35);
    fr.rotateY((i / 10) * Math.PI * 2 + rand() * 0.12);
    fr.translate(0, tipY, 0);
    K.paint(fr, i % 2 ? frond : frond2);
    parts.push(fr);
  }
  const crown = new THREE.SphereGeometry(0.2, 5, 4);
  crown.translate(0, tipY + 0.02, 0);
  K.paint(crown, '#2a6b34');
  parts.push(crown);
  return K.merge(parts);
}

/** Soft mound coral: stacked spheres/ellipsoids for volume, not flat plates. */
function coralMound(rand, { s = 1, color = '#c44f9a' } = {}) {
  const parts = [];
  const core = new THREE.SphereGeometry(0.55 * s, 7, 6);
  core.scale(1.2, 1.15, 1.15);
  K.paint(core, color);
  parts.push(core);
  const n = 5 + Math.floor(rand() * 5);
  for (let i = 0; i < n; i++) {
    const blob = new THREE.SphereGeometry((0.22 + rand() * 0.35) * s, 6, 5);
    const sx = 0.9 + rand() * 0.45, sy = 0.95 + rand() * 0.7, sz = 0.9 + rand() * 0.45;
    blob.scale(sx, sy, sz);
    blob.translate(
      (rand() - 0.5) * 0.85 * s,
      (0.25 + rand() * 0.7) * s,
      (rand() - 0.5) * 0.85 * s,
    );
    K.paint(blob, color);
    parts.push(blob);
  }
  // A couple of finger branches for silhouette
  for (let i = 0; i < 3; i++) {
    const finger = new THREE.CylinderGeometry(0.045 * s, 0.07 * s, 0.4 * s, 6);
    finger.translate((rand() - 0.5) * 0.4 * s, 0.35 * s, (rand() - 0.5) * 0.4 * s);
    finger.rotateZ((rand() - 0.5) * 0.7);
    finger.rotateX((rand() - 0.5) * 0.5);
    K.paint(finger, color);
    parts.push(finger);
  }
  return K.merge(parts);
}

/**
 * Massing: brown wood cabin fused with stone mill tower under shared red roofing.
 */
function millCottage() {
  const g = new THREE.Group();
  const wood = toon('#8a6a48', { noise: 0.16, noiseScale: 4 });
  const woodLite = toon('#a87850', { noise: 0.12 });
  const stone = toon('#9aa3ae', { noise: 0.2, noiseScale: 5 });
  const roof = toon('#c8433a', { noise: 0.14, noiseScale: 3 });
  const trim = toon('#5e3f2b', { noise: 0.1 });

  // Cabin body (brown wood)
  const base = K.mesh(new THREE.BoxGeometry(2.35, 0.18, 1.85), stone);
  base.position.y = 0.09;
  const body = K.mesh(new THREE.BoxGeometry(2.45, 1.25, 1.9), wood);
  body.position.y = 0.8;
  g.add(base, body);
  // side lean-to so cabin mass reads beside mill
  const lean = K.mesh(new THREE.BoxGeometry(0.7, 0.95, 1.4), wood);
  lean.position.set(-1.35, 0.65, 0.1);
  g.add(lean);

  // Cabin roof (red)
  const roofL = K.mesh(new THREE.BoxGeometry(2.55, 0.1, 1.15), roof);
  roofL.rotation.x = 0.55;
  roofL.position.set(0, 1.55, -0.45);
  const roofR = K.mesh(new THREE.BoxGeometry(2.55, 0.1, 1.15), roof);
  roofR.rotation.x = -0.55;
  roofR.position.set(0, 1.55, 0.45);
  g.add(roofL, roofR);

  // Door + windows
  const door = K.mesh(new THREE.BoxGeometry(0.08, 0.7, 0.38), trim);
  door.position.set(1.15, 0.5, 0.25);
  g.add(door);
  const win = K.mesh(new THREE.BoxGeometry(0.08, 0.32, 0.32), toon('#2a3247'));
  win.position.set(1.15, 0.85, -0.35);
  g.add(win);

  // Chimney
  const chim = K.mesh(new THREE.BoxGeometry(0.28, 0.75, 0.28), stone);
  chim.position.set(-0.65, 1.85, -0.35);
  g.add(chim);
  const smoke = new THREE.Vector3(-0.65, 2.35, -0.35);

  // Mill tower — chunky stone cylinder attached to +x side
  const tower = K.mesh(new THREE.CylinderGeometry(0.55, 0.62, 2.35, 12), toon('#f2efe8', { noise: 0.12, noiseScale: 4 }));
  tower.position.set(1.55, 1.25, 0.15);
  g.add(tower);
  // Mill cap roof (red cone/cylinder stack)
  const cap = K.mesh(new THREE.CylinderGeometry(0.2, 0.68, 0.45, 12), roof);
  cap.position.set(1.55, 2.55, 0.15);
  g.add(cap);
  const capBall = K.mesh(new THREE.SphereGeometry(0.12, 6, 5), roof);
  capBall.position.set(1.55, 2.82, 0.15);
  g.add(capBall);

  // Axle + hub toward camera
  const axle = K.mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 8), woodLite);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(1.55, 2.15, 0.75);
  g.add(axle);
  const hub = K.mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.2, 8), toon('#efe6d6'));
  hub.rotation.z = Math.PI / 2;
  hub.position.set(1.55, 2.15, 1.05);
  g.add(hub);

  const blades = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const sail = K.mesh(new THREE.BoxGeometry(0.42, 2.05, 0.08), toon(i % 2 ? '#f2ebe0' : '#c4b49a'));
    sail.position.y = 1.05;
    sail.rotation.x = 0.1;
    const arm = new THREE.Group();
    arm.add(sail);
    // crossbar
    const bar = K.mesh(new THREE.BoxGeometry(0.12, 1.1, 0.1), wood);
    bar.position.y = 0.55;
    arm.add(bar);
    arm.rotation.z = (i * Math.PI) / 2 + 0.15;
    blades.add(arm);
  }
  blades.position.copy(hub.position);
  g.add(blades);

  const lights = [
    new THREE.Vector3(1.4, 0.85, -0.35),
    new THREE.Vector3(0.2, 0.7, 1.0),
  ];
  g.userBlades = blades;
  return { group: g, smoke, lights, blades };
}

function gardenPlots(rand, ground) {
  const g = new THREE.Group();
  const ox = GARDEN[0], oz = GARDEN[1];
  const soil = toon('#7a5a38', { noise: 0.25, noiseScale: 6 });
  const cropColors = ['#5f9f4b', '#78bb5b', '#c44f9a', '#ffd85c', '#e07050'];
  for (let i = 0; i < 4; i++) {
    const x = ox + (i % 2) * 1.45;
    const z = oz + Math.floor(i / 2) * 1.35;
    const y = ground(x, z);
    const bed = K.mesh(new THREE.BoxGeometry(1.2, 0.12, 1.05), soil, { cast: false });
    bed.position.set(x, y + 0.06, z);
    g.add(bed);
    g.add(K.fence(
      [[x - 0.6, z - 0.52], [x + 0.6, z - 0.52], [x + 0.6, z + 0.52], [x - 0.6, z + 0.52], [x - 0.6, z - 0.52]],
      () => y, { color: '#8a6a4a', spacing: 0.36 },
    ));
    for (let c = 0; c < 12; c++) {
      const crop = K.mesh(new THREE.ConeGeometry(0.09, 0.32, 4), toon(cropColors[(i + c) % cropColors.length]));
      crop.position.set(x + (rand() - 0.5) * 0.8, y + 0.22, z + (rand() - 0.5) * 0.65);
      g.add(crop);
    }
  }
  const table = K.mesh(new THREE.BoxGeometry(0.8, 0.08, 0.5), toon('#a8794c'));
  table.position.set(ox + 2.6, ground(ox + 2.6, oz + 0.35) + 0.36, oz + 0.35);
  g.add(table);
  for (const sx of [-0.3, 0.3]) {
    const leg = K.mesh(new THREE.BoxGeometry(0.06, 0.34, 0.06), toon('#8a6a4a'));
    leg.position.set(table.position.x + sx, table.position.y - 0.2, table.position.z);
    g.add(leg);
  }
  const shed = K.mesh(new THREE.BoxGeometry(0.95, 0.75, 0.75), toon('#c4a078'));
  shed.position.set(ox - 0.5, ground(ox - 0.5, oz - 1.55) + 0.38, oz - 1.55);
  g.add(shed);
  const shedRoof = K.mesh(new THREE.BoxGeometry(1.1, 0.08, 0.9), toon('#8a4030'));
  shedRoof.position.set(shed.position.x, shed.position.y + 0.42, shed.position.z);
  g.add(shedRoof);
  return g;
}

function worldEdgeSpill(size, level, base) {
  const g = new THREE.Group();
  const half = size / 2;
  const falls = [];
  // Continuous corner pour volume (rounded), not separate face ribbons
  const pour = volumePour({ half, level, base, span: 5.6, thickness: 0.85 });
  g.add(pour.group);
  falls.push(...pour.falls);
  const lip = foamLip({ half, level, span: 5.6, thickness: 0.85, segs: 72 });
  g.add(lip.mesh);
  falls.push(lip);
  const mist = spray(new THREE.Vector3(half + 0.4, base + 0.55, half + 0.4), { count: 220, spread: 1.5, rise: 1.15 });
  g.add(mist.mesh);
  return { group: g, falls, mist };
}

export default {
  name: 'Tropical',
  view: { target: [0.1, 0.0, 1.6], size: 11.6, azimuth: 35, elevation: 38 },
  look: { pixelSize: 3, quantize: 'levels', levels: 12, dither: 0.52, outline: 0.5, highlight: 0.34, saturation: 1.24, vignette: 0.12 },
  env: { hour: 11.5, weather: 'clear' },
  audio: { water: 0.75, birds: 1, crickets: 0.3 },
  mirror: { y: 0 },
  sky: { moon: 0.12, milky: 0 },

  create() {
    const root = new THREE.Group();
    const rand = K.rng(131);
    const n = K.noise2(31);

    const raw = (x, z) => {
      const [u, v] = toUV(x, z);
      const shore = -1.4 + 0.48 * u + 0.22 * Math.sin(u * 0.9 + 0.2) + (n(x * 0.4, z * 0.4) - 0.5) * 0.45;
      const d = shore - v;
      let h = d < 0 ? Math.max(-0.06 + d * 0.48, -1.05) : 0.06 + Math.min(d, 1.3) * 0.26 + Math.max(d - 2.4, 0) * 0.1;
      h += bump(x, z, HEAD, 1.6) * 1.05;
      h += bump(x, z, GARDEN, 2.5) * 0.55;
      h += bump(x, z, toXZ(-5.2, -4.8), 2.2) * 0.45;
      h += (n(x * 0.55 + 20, z * 0.55) - 0.5) * 0.22 * K.smoothstep(0, 1, d);
      return h;
    };
    const padHome = raw(...HOME), padHead = raw(...HEAD), padGarden = raw(...GARDEN);
    const height = (x, z) => {
      let h = raw(x, z);
      h += (padHome - h) * (1 - K.smoothstep(1.35, 2.0, Math.hypot(x - HOME[0], z - HOME[1])));
      h += (padHead - h) * (1 - K.smoothstep(0.6, 1.15, Math.hypot(x - HEAD[0], z - HEAD[1])));
      h += (padGarden - h) * (1 - K.smoothstep(1.6, 2.4, Math.hypot(x - GARDEN[0], z - GARDEN[1])));
      return h;
    };

    const T = K.terrain({
      size: SIZE, cells: CELLS, step: STEP, base: BASE, height,
      top(x, z, h, c) {
        if (h < WATER - 0.05) return c.set(h < -0.75 ? '#d0b888' : '#e8d4a0');
        if (h < 0.28) return c.set('#f0e2bc');
        if (pathDist(x, z) < 0.36) return c.set('#d4ba92');
        if (h > 1.4 && n(x * 1.2, z * 1.2) > 0.62) return c.set('#9aa0a8');
        const t = n(x * 0.85 + 2, z * 0.85);
        return c.set(t > 0.64 ? '#7fd860' : t < 0.34 ? '#4f9a3e' : '#63c050');
      },
      side(x, z, y, h, outer, c) {
        if (h - y < 0.11 && h >= 0.28) return c.set('#4f9a3e');
        if (h < 0.28 && h - y < 0.45) return c.set('#d4b985');
        if (y > -1.0) return c.set(Math.floor(y / 0.55) % 2 ? '#8e6444' : '#7a5236');
        return c.set(Math.floor(y / 0.55) % 2 ? '#5c6578' : '#4a5160');
      },
    });
    root.add(T.mesh);
    const ground = T.heightAt;
    const isLand = (x, z) => ground(x, z) > WATER + 0.18;

    root.add(K.water({
      size: SIZE, level: WATER, heightAt: ground, base: BASE, edgeCells: CELLS,
      shallow: '#7af8e8', deep: '#2a8aa8', foam: '#f7fffc', deepAt: 0.5,
      wall: ['#e8fffb', '#3a8aaa'], reflect: 0.08,
    }));

    const spill = worldEdgeSpill(SIZE, WATER, BASE);
    root.add(spill.group);

    // Unified cottage + mill
    const home = millCottage();
    home.group.position.set(HOME[0], ground(...HOME), HOME[1]);
    home.group.rotation.y = -0.35;
    home.group.scale.setScalar(1.2);
    root.add(home.group);
    const lights = [];
    for (const p of home.lights) lights.push(K.lampLight(root, p.clone().add(home.group.position)));
    root.add(K.smoke(home.smoke.clone().add(home.group.position)));

    const lh = K.lighthouse({ h: 3.55, r: 0.48 });
    lh.group.position.set(HEAD[0], ground(...HEAD), HEAD[1]);
    root.add(lh.group);
    lights.push(K.lampLight(root, lh.lamp.clone().add(lh.group.position), { color: '#ffe08a', power: 4.2, distance: 6.5 }));

    const rockMat = toon('#ffffff', { vertexColors: true, noise: 0.22, noiseScale: 5 });
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 1.5 + 0.35;
      const rr = 0.8 + (i % 3) * 0.2;
      const x = HEAD[0] + Math.cos(ang) * rr;
      const z = HEAD[1] + Math.sin(ang) * rr;
      const m = K.mesh(K.rockGeometry(rand, 0.28 + rand() * 0.24), rockMat);
      m.position.set(x, Math.max(ground(x, z), WATER - 0.04), z);
      m.rotation.y = rand() * Math.PI;
      root.add(m);
    }

    root.add(K.pier({ x0: PIER_X0, x1: PIER_X1, z: PIER_Z, deck: 0.4, width: 1.08 }));
    const pierMidX = PIER_MID[0];
    const pierRoof = K.mesh(new THREE.BoxGeometry(1.6, 0.08, 1.25), toon('#2a2e38'));
    pierRoof.position.set(pierMidX + 0.35, 1.25, PIER_Z);
    root.add(pierRoof);
    for (const [dx, dz] of [[-0.55, -0.48], [0.55, -0.48], [-0.55, 0.48], [0.55, 0.48]]) {
      const post = K.mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), toon('#6a4630'));
      post.position.set(pierMidX + 0.35 + dx, 0.85, PIER_Z + dz);
      root.add(post);
    }
    const boat = K.boat({ hull: '#a86a40' });
    boat.position.set(pierMidX + 1.4, WATER + 0.02, PIER_Z + 1.4);
    boat.rotation.y = -0.5;
    boat.scale.setScalar(1.35);
    root.add(boat);
    for (const [x, z] of [[pierMidX - 1.5, PIER_Z + 0.55], [PIER_X1 - 0.25, PIER_Z - 0.55]]) {
      const lp = K.lampPost({});
      lp.group.position.set(x, Math.max(ground(x, z), 0.4), z);
      root.add(lp.group);
      lights.push(K.lampLight(root, lp.light.clone().add(lp.group.position), { power: 2.2, distance: 3.8 }));
    }

    root.add(gardenPlots(rand, ground));

    // Soft mound reef — keep a clear corridor around pier/boat
    const coralColors = ['#c44f9a', '#e07050', '#9b4fc4', '#f0a050', '#5ec4b8', '#d45f8a', '#ff6fa8', '#7ad0c8', '#e88a40', '#b45fd0'];
    const coralGeos = coralColors.map((col, i) => coralMound(rand, { s: 0.85 + (i % 4) * 0.2, color: col }));
    const coralMat = toon('#ffffff', { vertexColors: true, noise: 0.08, noiseScale: 2.5 });
    let corals = 0;
    for (let tries = 0; tries < 1400 && corals < 32; tries++) {
      const u = -2.2 + rand() * 5.8;
      const v = 0.6 + rand() * 5.0;
      const [x, z] = toXZ(u, v);
      if (Math.abs(x) > SIZE / 2 - 0.9 || Math.abs(z) > SIZE / 2 - 0.9) continue;
      if (Math.hypot(x - HEAD[0], z - HEAD[1]) < 1.6) continue;
      if (nearPier(x, z)) continue;
      const h = ground(x, z);
      if (h > 0.02 || h < -1.05) continue;
      const m = K.mesh(coralGeos[corals % coralGeos.length], coralMat);
      m.position.set(x, Math.min(Math.max(h + 0.15, -0.12), -0.02), z);
      m.rotation.y = rand() * Math.PI;
      m.scale.setScalar(0.85 + rand() * 0.55);
      root.add(m);
      corals++;
    }
    // Hero mounds in open lagoon (away from pier)
    for (const [u, v, s, col] of [
      [-1.8, 3.8, 2.1, '#c44f9a'], [-0.4, 4.4, 1.95, '#e07050'], [-1.1, 4.8, 1.85, '#9b4fc4'],
      [0.6, 4.9, 1.75, '#f0a050'], [-2.4, 4.0, 1.9, '#d45f8a'], [1.1, 5.1, 1.6, '#5ec4b8'],
      [-0.9, 3.6, 1.7, '#ff6fa8'], [-1.9, 4.6, 1.65, '#e88a40'], [0.2, 5.2, 1.55, '#b45fd0'],
    ]) {
      const [x, z] = toXZ(u, v);
      if (nearPier(x, z)) continue;
      const m = K.mesh(coralMound(rand, { s, color: col }), coralMat);
      m.position.set(x, -0.04 - rand() * 0.03, z);
      m.rotation.y = rand() * Math.PI;
      root.add(m);
    }

    const fish = [];
    const fishMat = toon('#f2e6a0', { noise: 0.05 });
    for (let i = 0; i < 20; i++) {
      const f = K.mesh(new THREE.SphereGeometry(0.07, 5, 4), fishMat, { cast: false, receive: false });
      f.scale.set(1.7, 0.7, 0.9);
      const u = 0.1 + rand() * 4.5, v = 1.0 + rand() * 3.5;
      const [x, z] = toXZ(u, v);
      f.position.set(x, -0.28 - rand() * 0.35, z);
      f.userData = { u0: u, v0: v, phase: rand() * Math.PI * 2, amp: 0.5 + rand() * 0.55 };
      root.add(f);
      fish.push(f);
    }
    const ray = K.mesh(new THREE.SphereGeometry(0.26, 6, 4), toon('#2a3540'), { cast: false, receive: false });
    ray.scale.set(2.5, 0.32, 1.55);
    { const [x, z] = toXZ(1.7, 3.0); ray.position.set(x, -0.55, z); }
    root.add(ray);

    for (const [u, v, s] of [[3.6, 2.5, 0.42], [4.5, 3.1, 0.36], [2.1, 3.5, 0.32], [-0.4, 3.9, 0.4], [5.6, 0.5, 0.4]]) {
      const [x, z] = toXZ(u, v);
      const m = K.mesh(K.rockGeometry(rand, s), rockMat);
      m.position.set(x, Math.max(ground(x, z), WATER - s * 0.28), z);
      m.rotation.y = rand() * Math.PI;
      root.add(m);
    }

    const palmGeos = [0, 1, 2, 3, 4].map((i) => palmGeometry(rand, { h: 3.0 + i * 0.35 }));
    const palmMat = toon('#ffffff', { vertexColors: true, noise: 0.12, noiseScale: 3 });
    const clear = (x, z) =>
      pathDist(x, z) > 0.6 &&
      Math.hypot(x - HOME[0], z - HOME[1]) > 2.8 &&
      Math.hypot(x - HEAD[0], z - HEAD[1]) > 1.3 &&
      Math.hypot(x - GARDEN[0], z - GARDEN[1]) > 1.9 &&
      Math.abs(x) < SIZE / 2 - 0.5 && Math.abs(z) < SIZE / 2 - 0.5;

    const plantPalm = (x, z, s = 1) => {
      const h = ground(x, z);
      if (h < 0.2 || h > 1.65 || !clear(x, z)) return false;
      const t = K.mesh(palmGeos[Math.floor(rand() * palmGeos.length)], palmMat);
      t.position.set(x, h, z);
      t.rotation.y = rand() * Math.PI;
      t.scale.setScalar(s * (0.92 + rand() * 0.22));
      root.add(t);
      return true;
    };
    for (const [u, v, s] of [
      [3.1, 0.35, 1.08], [3.9, -0.25, 0.98], [2.3, -0.75, 1.12], [0.5, -1.5, 1.0],
      [-1.1, -2.1, 0.95], [4.9, 0.15, 0.9], [-2.7, -2.7, 1.02], [1.7, 0.55, 0.95],
    ]) {
      const [x, z] = toXZ(u, v);
      plantPalm(x, z, s);
    }
    for (let tries = 0, p = 0; tries < 400 && p < 6; tries++) {
      if (plantPalm((rand() - 0.5) * SIZE * 0.8, (rand() - 0.5) * SIZE * 0.8)) p++;
    }

    const bushGeos = [0, 1, 2].map(() => K.bushGeometry(rand, { r: 0.45 + rand() * 0.22, blobs: 3, leaf: '#4d9f45' }));
    for (let tries = 0, b = 0; tries < 350 && b < 14; tries++) {
      const x = (rand() - 0.5) * SIZE, z = (rand() - 0.5) * SIZE;
      const h = ground(x, z);
      if (h < 0.38 || !clear(x, z)) continue;
      const m = K.mesh(bushGeos[b % 3], palmMat);
      m.position.set(x, h, z);
      root.add(m);
      b++;
    }

    root.add(K.grass(rand, 2400, (r) => {
      const x = (r() - 0.5) * SIZE * 0.98, z = (r() - 0.5) * SIZE * 0.98;
      const h = ground(x, z);
      if (h < 0.28 || pathDist(x, z) < 0.38) return null;
      if (Math.hypot(x - HOME[0], z - HOME[1]) < 1.6 || Math.hypot(x - HEAD[0], z - HEAD[1]) < 0.7) return null;
      return [x, h, z];
    }, ['#78cb5b', '#68b94f', '#8bd865', '#5caa47']));
    root.add(K.flowers(rand, 160, (r) => {
      const x = (r() - 0.5) * SIZE * 0.88, z = (r() - 0.5) * SIZE * 0.88;
      const h = ground(x, z);
      if (h < 0.4 || pathDist(x, z) < 0.45) return null;
      return [x, h, z];
    }));

    const fencePts = [];
    for (let a = -0.5; a <= 2.4; a += 0.38) fencePts.push([HEAD[0] + Math.cos(a + 0.2) * 1.15, HEAD[1] + Math.sin(a + 0.2) * 1.15]);
    root.add(K.fence(fencePts, ground));

    const info = { size: SIZE, top: T.max, bottom: BASE, surfaceAt: (x, z) => Math.max(ground(x, z), WATER), isLand };

    let beamForced = false;
    let beam = 0;
    return {
      root,
      info,
      spill,
      update(t, dt, env, { reduce = false } = {}) {
        K.updateLamps(lights, env);
        beam += ((beamForced ? 1 : env.lamps) - beam) * (1 - Math.exp(-dt * 3));
        if (lh.beam?.material?.uniforms?.uOn) {
          lh.beam.rotation.y = t * (0.8 + beam * 0.4);
          lh.beam.material.uniforms.uOn.value = beam;
        }
        if (home.blades && dt > 0 && !reduce) home.blades.rotation.z = t * 0.85;
        const flow = reduce ? 0 : 1;
        for (const f of spill.falls) if (f.uniforms?.uFlow) f.uniforms.uFlow.value = flow;
        spill.mist.uniforms.uFlow.value = flow;
        if (!reduce) {
          for (const f of fish) {
            const { u0, v0, phase, amp } = f.userData;
            const u = u0 + Math.sin(t * 0.7 + phase) * amp;
            const v = v0 + Math.cos(t * 0.55 + phase * 1.3) * amp * 0.45;
            const [x, z] = toXZ(u, v);
            f.position.x = x;
            f.position.z = z;
            f.position.y = -0.28 - 0.08 * Math.sin(t * 2 + phase);
            f.rotation.y = Math.atan2(Math.cos(t * 0.7 + phase) * amp, 0.05);
          }
          ray.position.x += Math.sin(t * 0.25) * 0.002;
          ray.position.z += Math.cos(t * 0.22) * 0.002;
        }
      },
    };
  },
};
