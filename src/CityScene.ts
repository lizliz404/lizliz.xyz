// Quiet warm twilight city skyline for dark mode. Zero river — grounded rooftops,
// an arched stone viaduct, a slow evening commuter train, and warm horizon glow.
type Rgb = [number, number, number];

const BAYER4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
].map(v => (v + 0.5) / 16);

// Seamless top stop matches dark --paper: oklch(0.28 0.009 70) -> rgb(44, 40, 36).
const CITY_SKY: Rgb[] = [
  [44, 40, 36],
  [48, 43, 51],
  [58, 49, 66],
  [79, 57, 73],
  [112, 72, 76],
  [148, 94, 79],
  [184, 128, 90],
];

const HILL_FAR: Rgb = [63, 49, 62];
const HILL_CREST: Rgb = [104, 74, 78];

const FAR_WALL: Rgb = [64, 52, 70];
const FAR_SHADE: Rgb = [50, 42, 58];
const FAR_RIM: Rgb = [112, 82, 89];
const FAR_WIN: Rgb = [212, 162, 122];

const MID_WALL: Rgb = [37, 34, 52];
const MID_SHADE: Rgb = [28, 26, 42];
const MID_RIM: Rgb = [90, 68, 84];
const MID_ROOF: Rgb = [56, 49, 68];

const FRONT_DARK: Rgb = [20, 19, 28];
const FRONT_MID: Rgb = [27, 25, 36];
const FRONT_RIM: Rgb = [58, 48, 60];
const TREE_DARK: Rgb = [20, 23, 29];
const TREE_RIM: Rgb = [48, 50, 56];

const VIADUCT_BODY: Rgb = [32, 29, 43];
const VIADUCT_TRIM: Rgb = [86, 68, 79];
const VIADUCT_ARCH_BG: Rgb = [58, 45, 53];
const VIADUCT_ARCH_GLOW: Rgb = [132, 88, 68];

const TOWER_STEEL: Rgb = [26, 24, 38];
const TOWER_BRACE: Rgb = [62, 50, 68];
const TOWER_CORAL: Rgb = [224, 102, 80];
const TOWER_CREAM: Rgb = [255, 228, 178];

const WIN_WARM: Rgb[] = [
  [255, 232, 178],
  [255, 196, 120],
  [244, 166, 102],
  [234, 134, 102],
];
const WIN_TEAL: Rgb = [126, 184, 176];
const STAR_IVORY: Rgb = [246, 238, 218];
const STAR_LILAC: Rgb = [174, 156, 182];
const MOON_CORE: Rgb = [252, 245, 222];
const MOON_HALO: Rgb = [106, 89, 102];

const WORD_INK: Rgb = [248, 240, 222];
const WORD_SHADE: Rgb = [36, 31, 45];

const TRAIN_ROOF: Rgb = [62, 56, 74];
const TRAIN_BODY: Rgb = [30, 27, 40];
const TRAIN_STRIPE: Rgb = [212, 96, 70];
const TRAIN_WIN: Rgb = [255, 232, 172];
const TRAIN_WIN_SOFT: Rgb = [255, 196, 122];

function hash2(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function noise1(x: number) {
  const ix = Math.floor(x);
  const fx = x - ix;
  const u = fx * fx * (3 - 2 * fx);
  return hash2(ix, 3.7) * (1 - u) + hash2(ix + 1, 3.7) * u;
}
function pick(stops: Rgb[], t: number, bayer: number): Rgb {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  const s = c * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(s));
  return s - i > bayer ? stops[i + 1] : stops[i];
}
function blend(a: Rgb, b: Rgb, t: number): Rgb {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

interface TwinkleDot { x: number; y: number; color: Rgb; base: Rgb; phase: number; speed: number }
interface BeaconDot { x: number; y: number; color: Rgb; phase: number; speed: number }

export interface CityRenderer {
  prepare(t: number, ripple: { x: number; y: number; elapsed: number }): void;
  pixel(x: number, y: number): Rgb;
}

export function createCity(w: number, h: number, wordMask: Uint8Array<ArrayBuffer>): CityRenderer {
  const staticBuf = new Uint8Array(w * h * 3);
  const frameBuf = new Uint8Array(w * h * 3);
  const aspect = w / h;
  const narrow = aspect < 2.2;

  let seed = 109;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const setStatic = (x: number, y: number, rgb: Rgb) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const i = (y * w + x) * 3;
    staticBuf[i] = rgb[0];
    staticBuf[i + 1] = rgb[1];
    staticBuf[i + 2] = rgb[2];
  };
  const getStatic = (x: number, y: number): Rgb => {
    const cx = Math.max(0, Math.min(w - 1, x));
    const cy = Math.max(0, Math.min(h - 1, y));
    const i = (cy * w + cx) * 3;
    return [staticBuf[i], staticBuf[i + 1], staticBuf[i + 2]];
  };
  const mixStatic = (x: number, y: number, rgb: Rgb, amount: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    setStatic(x, y, blend(getStatic(x, y), rgb, amount));
  };
  const box = (x: number, y: number, bw: number, bh: number, rgb: Rgb) => {
    const y0 = Math.max(0, Math.round(y));
    const y1 = Math.min(h, Math.round(y + bh));
    const x0 = Math.max(0, Math.round(x));
    const x1 = Math.min(w, Math.round(x + bw));
    for (let j = y0; j < y1; j++) {
      for (let i = x0; i < x1; i++) setStatic(i, j, rgb);
    }
  };

  // Layout anchors shared across desktop (1440) and narrow mobile (390).
  const railY = Math.round(h * (narrow ? 0.815 : 0.835));
  const viaductH = Math.max(6, Math.round(h * (narrow ? 0.088 : 0.08)));
  const groundY = railY + viaductH;
  const horizonGlowY = 0.67;

  // Crescent moon positioned safely clear of LizLiz on both desktop and mobile.
  const moonNx = narrow ? 0.115 : 0.135;
  const moonNy = narrow ? 0.23 : 0.255;

  // 1. Atmospheric twilight sky + warm horizon city glow + clean crescent moon.
  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const bayer = BAYER4[(y & 3) * 4 + (x & 3)];
      const skyT = Math.min(1, Math.max(0, (ny - 0.02) / (horizonGlowY - 0.02)));
      // Gentle warm amber dome glow radiating behind the skyline center-left & center-right.
      const glowCenter = Math.exp(-((nx - 0.5) ** 2) / 0.18) * Math.exp(-((ny - horizonGlowY) ** 2) / 0.032);
      let rgb = pick(CITY_SKY, Math.min(1, skyT + glowCenter * 0.16), bayer);

      // Subtle drifting dusk strata wisps near the outer horizon edges (no heavy muddy clouds).
      if (ny > 0.36 && ny < 0.59 && (nx < 0.29 || nx > 0.71)) {
        const band = Math.exp(-((ny - 0.48) ** 2) / 0.0022) + 0.7 * Math.exp(-((ny - 0.54) ** 2) / 0.0014);
        const wisp = noise1(nx * 14 + ny * 32) * band;
        if (wisp > 0.76 && bayer < (wisp - 0.76) * 2.2) {
          rgb = blend(rgb, [142, 92, 86], 0.52);
        }
      }

      // Clean crescent moon with subtle smooth pearly glow (zero polka-dot square box).
      const mx = (nx - moonNx) * aspect;
      const my = ny - moonNy;
      const md = Math.hypot(mx, my);
      if (md < 0.145) {
        const cd = Math.hypot(mx - 0.028, my + 0.013);
        const rOuter = narrow ? 0.068 : 0.072;
        const rCut = narrow ? 0.060 : 0.063;
        if (md < rOuter && cd > rCut) {
          rgb = MOON_CORE;
        } else {
          const halo = (1 - md / 0.145) ** 2;
          if (bayer < halo * 0.26) rgb = blend(rgb, MOON_HALO, 0.55);
        }
      }
      setStatic(x, y, rgb);
    }
  }

  // Stars collected for gentle twinkling while keeping clear of the moon & wordmark.
  const stars: TwinkleDot[] = [];
  for (let y = Math.floor(h * 0.1); y < Math.floor(h * 0.55); y++) {
    for (let x = 2; x < w - 2; x++) {
      const nx = x / w;
      const ny = y / h;
      const md = Math.hypot((nx - moonNx) * aspect, ny - moonNy);
      if (md < 0.15) continue;
      if (wordMask[y * w + x] > 18) continue;
      const s = hash2(x * 1.13, y * 1.37);
      if (s > 0.9942 && ny < 0.44 + 0.1 * Math.sin(nx * Math.PI * 2 + 1)) {
        const color: Rgb = s > 0.998 ? STAR_IVORY : STAR_LILAC;
        stars.push({ x, y, color, base: getStatic(x, y), phase: s * 400, speed: 1.0 + (s - 0.994) * 260 });
        setStatic(x, y, color);
      }
    }
  }

  // 2. Distant rolling hills behind the city for atmospheric horizon depth.
  for (let x = 0; x < w; x++) {
    const nx = x / w;
    const hillBase = h * (0.645 + 0.032 * Math.sin(nx * Math.PI) + (noise1(nx * 5.2 + 2.1) - 0.5) * 0.075);
    const yTop = Math.round(hillBase);
    setStatic(x, yTop, HILL_CREST);
    for (let y = yTop + 1; y < groundY; y++) setStatic(x, y, HILL_FAR);
  }

  // Keep central corridor low so LizLiz rests cleanly over open twilight sky on all viewports.
  const valleyCap = (nx: number) => {
    const dist = Math.abs(nx - 0.5);
    const clear = narrow ? 0.23 : 0.21;
    if (dist < clear) return 0;
    return Math.min(1, (dist - clear) / (0.5 - clear)) ** 1.15;
  };

  // Helper: architectural window grids (never random TV static).
  const litWindows: TwinkleDot[] = [];
  const beacons: BeaconDot[] = [];

  const addWindows = (
    bx: number,
    by: number,
    bw: number,
    bh: number,
    style: 'ribbon' | 'office' | 'cozy' | 'studio',
    isFar: boolean,
  ) => {
    if (bw < 4 || bh < 6) return;
    const yMax = Math.min(railY - 1, by + bh - 2);
    const pickWinColor = (): Rgb => {
      if (isFar) return FAR_WIN;
      const r = rand();
      if (r < 0.05) return WIN_TEAL;
      if (r < 0.35) return WIN_WARM[0];
      if (r < 0.68) return WIN_WARM[1];
      if (r < 0.88) return WIN_WARM[2];
      return WIN_WARM[3];
    };
    const record = (wx: number, wy: number, color: Rgb) => {
      if (wx <= bx || wx >= bx + bw - 1 || wy <= by || wy >= yMax) return;
      const base = getStatic(wx, wy);
      setStatic(wx, wy, color);
      if (!isFar && rand() > 0.94 && litWindows.length < 32) {
        litWindows.push({ x: wx, y: wy, color, base, phase: rand() * Math.PI * 2, speed: 0.45 + rand() * 0.7 });
      }
    };

    if (style === 'ribbon') {
      for (let wy = by + 3; wy < yMax; wy += 3) {
        const floorLit = rand();
        if (floorLit < (isFar ? 0.62 : 0.42)) continue;
        const color = pickWinColor();
        const segStart = bx + 1 + Math.floor(rand() * Math.max(1, bw - 3));
        const segLen = 2 + Math.floor(rand() * Math.max(2, bw - 3));
        for (let wx = segStart; wx < Math.min(bx + bw - 1, segStart + segLen); wx++) {
          if (wx % 4 !== 0 || rand() > 0.35) record(wx, wy, color);
        }
      }
    } else if (style === 'office') {
      const colStep = bw >= 10 ? 3 : 2;
      for (let wy = by + 2; wy < yMax; wy += 3) {
        const floorOn = rand() > (isFar ? 0.48 : 0.32);
        if (!floorOn) continue;
        for (let wx = bx + 2; wx < bx + bw - 2; wx += colStep) {
          if (rand() > (isFar ? 0.56 : 0.44)) {
            const c = pickWinColor();
            record(wx, wy, c);
            if (colStep === 3 && wx + 1 < bx + bw - 2 && rand() > 0.35) record(wx + 1, wy, c);
          }
        }
      }
    } else if (style === 'studio') {
      for (let wx = bx + 2; wx < bx + bw - 2; wx += 3) {
        if (rand() > 0.48) continue;
        const c = pickWinColor();
        for (let wy = by + 3; wy < yMax; wy += 4) {
          if (rand() > 0.35) {
            record(wx, wy, c);
            record(wx, wy + 1, c);
          }
        }
      }
    } else {
      for (let wy = by + 2; wy < yMax; wy += 3) {
        for (let wx = bx + 2; wx < bx + bw - 2; wx += 3) {
          if (rand() > (isFar ? 0.65 : 0.56)) {
            const c = pickWinColor();
            record(wx, wy, c);
          }
        }
      }
    }
  };

  // 3. Far hazy skyline (Plane 1) — low-contrast silhouettes giving wide city depth.
  for (let x = -2; x < w;) {
    const bw = 6 + Math.floor(rand() * 9);
    const nx = (x + bw * 0.5) / w;
    const cap = valleyCap(nx);
    const rise = cap * (0.14 + rand() * 0.16) + 0.04 + rand() * 0.045;
    const top = Math.max(Math.round(h * 0.38), railY - Math.round(h * rise));
    const bh = railY - top;
    box(x, top, bw, bh, FAR_WALL);
    box(x, top, bw, 1, FAR_RIM);
    box(x + bw - 1, top + 1, 1, bh - 1, FAR_SHADE);
    if (rand() > 0.55 && bw >= 8) {
      // Stepped crown.
      box(x + 2, top - 2, bw - 4, 2, FAR_WALL);
      box(x + 2, top - 2, bw - 4, 1, FAR_RIM);
    }
    addWindows(x, top, bw, bh, rand() > 0.5 ? 'ribbon' : 'cozy', true);
    x += bw + Math.floor(rand() * 3) - 1;
  }

  // Soft warm dusk haze band separating far and mid planes.
  for (let y = Math.round(h * 0.62); y < railY; y++) {
    const haze = Math.max(0, (y - h * 0.62) / (railY - h * 0.62));
    for (let x = 0; x < w; x++) {
      const bayer = BAYER4[(y & 3) * 4 + (x & 3)];
      if (bayer < haze * 0.22) mixStatic(x, y, [134, 88, 80], 0.35);
    }
  }

  // 4. Midground hero architectural skyline (Plane 2).
  const towerNx = narrow ? 0.88 : 0.86;
  const towerX = Math.round(w * towerNx);

  for (let x = -3; x < w;) {
    const bw = 7 + Math.floor(rand() * (narrow ? 8 : 11));
    const centerNx = (x + bw * 0.5) / w;
    // Leave breathing pocket right behind the iconic broadcast tower on the right.
    const nearTower = Math.abs(x + bw * 0.5 - towerX) < (narrow ? 9 : 13);
    const cap = valleyCap(centerNx);
    const baseRise = nearTower ? 0.08 + rand() * 0.06 : 0.055 + rand() * 0.045;
    const wingRise = nearTower ? 0 : cap * (0.14 + rand() * 0.19);
    const top = Math.max(Math.round(h * 0.34), railY - Math.round(h * (baseRise + wingRise)));
    const bh = railY - top;
    const shape = Math.floor(rand() * 5);

    box(x, top, bw, bh, MID_WALL);
    // Warm left rim light & deeper right side face for crisp pixel volume.
    box(x, top, 1, bh, MID_RIM);
    box(x + bw - 1, top, 1, bh, MID_SHADE);
    box(x, top, bw, 1, MID_ROOF);

    if (shape === 0 && bw >= 9 && cap > 0.35) {
      // Art-Deco stepped setback crown + spire.
      box(x + 2, top - 3, bw - 4, 3, MID_WALL);
      box(x + 2, top - 3, bw - 4, 1, MID_RIM);
      box(x + 4, top - 6, Math.max(2, bw - 8), 3, MID_WALL);
      const sx = x + Math.floor(bw / 2);
      box(sx, top - 11, 1, 5, MID_RIM);
      if (rand() > 0.45) {
        beacons.push({ x: sx, y: top - 12, color: TOWER_CORAL, phase: rand() * 6.28, speed: 1.8 });
      }
    } else if (shape === 1 && bw >= 9 && cap > 0.25) {
      // Slanted contemporary roofline.
      const slopeH = Math.min(5, Math.floor(bw / 2));
      for (let k = 0; k < slopeH; k++) {
        box(x + k, top - (slopeH - k), bw - k, 1, k === 0 ? MID_RIM : MID_WALL);
      }
    } else if (shape === 2 && bw >= 8) {
      // Rooftop penthouse + twin-leg water tower silhouette.
      box(x + 2, top - 2, 3, 2, MID_SHADE);
      if (rand() > 0.45 && bw >= 9) {
        const wx = x + bw - 4;
        setStatic(wx, top - 1, MID_SHADE);
        setStatic(wx + 2, top - 1, MID_SHADE);
        box(wx, top - 4, 3, 3, MID_ROOF);
        setStatic(wx + 1, top - 5, MID_RIM);
      }
    } else if (shape === 3 && bw >= 8) {
      // Sloped gable roof with tiny antenna.
      const half = Math.floor(bw / 2);
      for (let k = 1; k <= Math.min(3, half); k++) {
        box(x + k, top - k, bw - 2 * k, 1, k === 1 ? MID_ROOF : MID_WALL);
      }
      if (rand() > 0.6) box(x + half, top - 6, 1, 3, MID_RIM);
    }

    const styles: ('ribbon' | 'office' | 'cozy' | 'studio')[] = ['office', 'ribbon', 'cozy', 'studio'];
    addWindows(x, top, bw, bh, styles[Math.floor(rand() * styles.length)], false);
    x += bw + Math.floor(rand() * 2);
  }

  // Soft warm street-level glow tucked behind the viaduct arches.
  for (let y = Math.round(railY - h * 0.08); y < railY; y++) {
    const t = (y - (railY - h * 0.08)) / Math.max(1, h * 0.08);
    for (let x = 0; x < w; x++) {
      const bayer = BAYER4[(y & 3) * 4 + (x & 3)];
      if (bayer < t * 0.34) mixStatic(x, y, [120, 82, 74], 0.35);
    }
  }

  // 5. Iconic steel broadcast tower (right wing) framing balance against the crescent moon.
  const towerH = Math.round(h * (narrow ? 0.54 : 0.64));
  const towerBase = railY;
  for (let k = 0; k < towerH; k++) {
    const u = k / towerH;
    const leg = Math.round(towerH * 0.175 * (1 - u) ** 2.65);
    const y = towerBase - k;
    const lit = u > 0.58 ? (k % 5 < 3 ? TOWER_CORAL : TOWER_CREAM) : (k % 4 === 0 ? TOWER_BRACE : TOWER_STEEL);
    setStatic(towerX - leg, y, lit);
    setStatic(towerX + leg, y, lit);
    if (leg > 0 && k % 4 === 0) {
      box(towerX - leg, y, leg * 2 + 1, 1, u > 0.58 ? TOWER_BRACE : TOWER_STEEL);
    }
    if (leg > 1) {
      setStatic(towerX + Math.round(leg * Math.sin(k * 0.72)), y, u > 0.45 ? TOWER_CORAL : TOWER_BRACE);
    }
    if (leg === 0) setStatic(towerX, y, u > 0.85 ? TOWER_CREAM : TOWER_CORAL);
  }
  for (const deck of [{ f: 0.42, r: 4 }, { f: 0.67, r: 2 }]) {
    const y = towerBase - Math.round(towerH * deck.f);
    box(towerX - deck.r, y - 1, deck.r * 2 + 1, 3, TOWER_STEEL);
    box(towerX - deck.r, y, deck.r * 2 + 1, 1, WIN_WARM[1]);
    box(towerX - deck.r + 1, y + 1, deck.r * 2 - 1, 1, TOWER_CORAL);
  }
  beacons.push({ x: towerX, y: towerBase - towerH - 1, color: TOWER_CORAL, phase: 0, speed: 2.3 });

  // 6. Grounded stone arched viaduct (NO river behind it — warm neighborhood light peeks through!).
  box(0, railY, w, 1, VIADUCT_TRIM);
  box(0, railY + 1, w, viaductH - 1, VIADUCT_BODY);

  const archSpan = narrow ? 14 : 18;
  const archW = narrow ? 8 : 11;
  for (let ax = 4; ax < w; ax += archSpan) {
    const cx = ax + archW / 2 - 0.5;
    const archTop = railY + 2;
    const archBottom = groundY;
    for (let y = archTop; y < archBottom; y++) {
      const dy = (y - archTop) / Math.max(1, archBottom - archTop);
      for (let x = ax; x < Math.min(w, ax + archW); x++) {
        const dx = (x - cx) / (archW / 2);
        const inside = dy >= 0.42 || dx * dx + ((0.42 - dy) / 0.42) ** 2 < 1;
        if (inside) {
          const glow = Math.max(0, 1 - Math.abs(dx) * 0.9) * dy;
          const bayer = BAYER4[(y & 3) * 4 + (x & 3)];
          const bg = bayer < glow * 0.45 ? VIADUCT_ARCH_GLOW : VIADUCT_ARCH_BG;
          setStatic(x, y, bg);
        }
      }
    }
    // Warm recessed streetlamp glow deep inside alternating arches.
    if (hash2(ax, 19) > 0.38 && groundY - 2 > archTop + 1) {
      setStatic(Math.round(cx), groundY - 2, WIN_WARM[1]);
    }
  }

  // Rhythmic warm parapet lamps along the top rail deck.
  for (let lx = 6; lx < w; lx += narrow ? 18 : 22) {
    setStatic(lx, railY - 1, [92, 74, 82]);
    setStatic(lx, railY - 2, WIN_WARM[0]);
    mixStatic(lx - 1, railY - 2, WIN_WARM[2], 0.32);
    mixStatic(lx + 1, railY - 2, WIN_WARM[2], 0.32);
  }

  // 7. Grounded foreground rooftops, avenue lights, and subtle dark tree canopies.
  for (let x = 0; x < w; x++) {
    const wave = noise1(x * 0.08 + 7.2);
    const yEdge = groundY + (wave > 0.62 ? -1 : 0);
    setStatic(x, yEdge, FRONT_RIM);
    for (let y = yEdge + 1; y < h; y++) setStatic(x, y, y < groundY + 3 ? FRONT_MID : FRONT_DARK);
  }

  // Low stepped dark houses hugging the base to anchor the entire canvas visually.
  for (let x = -2; x < w;) {
    const hw = 7 + Math.floor(rand() * 10);
    const hh = 3 + Math.floor(rand() * Math.max(3, h - groundY - 2));
    const hy = h - hh;
    box(x, hy, hw, hh, FRONT_DARK);
    box(x, hy, hw, 1, FRONT_RIM);
    if (rand() > 0.42 && hw >= 8 && hh >= 4) {
      const wx = x + 2 + Math.floor(rand() * (hw - 4));
      setStatic(wx, hy + 2, rand() > 0.35 ? WIN_WARM[1] : WIN_WARM[3]);
      if (rand() > 0.55 && wx + 2 < x + hw - 1) setStatic(wx + 2, hy + 2, WIN_WARM[0]);
    }
    x += hw + 2 + Math.floor(rand() * 6);
  }

  // Soft rounded park trees framing the outer left & right foreground.
  const treeSpots: number[] = [];
  for (let i = 0; i < (narrow ? 4 : 8); i++) {
    treeSpots.push(i % 2 === 0 ? 4 + i * 5 + Math.floor(rand() * 4) : w - 6 - i * 5 - Math.floor(rand() * 4));
  }
  for (const tx of treeSpots) {
    const r = 3 + Math.floor(rand() * 3);
    const ty = groundY + 1;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy * 1.2 <= r * r) {
          setStatic(tx + dx, ty + dy, dy <= -r + 1 ? TREE_RIM : TREE_DARK);
        }
      }
    }
  }

  // Calm warm amber avenue lamp trail along the grounded street edge.
  for (let lx = 9; lx < w; lx += narrow ? 16 : 20) {
    const ly = groundY + 1;
    setStatic(lx, ly, WIN_WARM[1]);
    mixStatic(lx - 1, ly, WIN_WARM[2], 0.4);
    mixStatic(lx + 1, ly, WIN_WARM[2], 0.4);
    mixStatic(lx, ly + 1, WIN_WARM[2], 0.28);
  }

  // 8. Crisp wordmark 'LizLiz' composited cleanly in open twilight sky (solid threshold avoids sawtooth shadow).
  const wordPixels: { x: number; y: number; rgb: Rgb }[] = [];
  for (let y = 0; y < h; y++) {
    const ny = y / h;
    if (ny <= 0.08) continue;
    for (let x = 0; x < w; x++) {
      const wm = wordMask[y * w + x];
      const ws = wordMask[Math.max(0, y - 1) * w + Math.max(0, x - 1)];
      if (wm > 120) wordPixels.push({ x, y, rgb: WORD_INK });
      else if (ws > 120) wordPixels.push({ x, y, rgb: WORD_SHADE });
    }
  }

  const carW = Math.max(12, Math.min(20, Math.round(w * (narrow ? 0.115 : 0.068))));
  const cars = narrow ? 4 : 5;
  const trainLen = carW * cars;
  const trainH = Math.max(4, Math.min(6, Math.round(h * 0.056)));

  const putFrame = (x: number, y: number, rgb: Rgb) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const i = (y * w + x) * 3;
    frameBuf[i] = rgb[0];
    frameBuf[i + 1] = rgb[1];
    frameBuf[i + 2] = rgb[2];
  };
  const mixFrame = (x: number, y: number, rgb: Rgb, a: number) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const i = (y * w + x) * 3;
    const k = a < 0 ? 0 : a > 1 ? 1 : a;
    frameBuf[i] = Math.round(frameBuf[i] + (rgb[0] - frameBuf[i]) * k);
    frameBuf[i + 1] = Math.round(frameBuf[i + 1] + (rgb[1] - frameBuf[i + 1]) * k);
    frameBuf[i + 2] = Math.round(frameBuf[i + 2] + (rgb[2] - frameBuf[i + 2]) * k);
  };

  return {
    prepare(t: number, ripple: { x: number; y: number; elapsed: number }) {
      frameBuf.set(staticBuf);

      // Gentle twinkling stars.
      for (const s of stars) {
        const pulse = Math.sin(t * s.speed + s.phase);
        if (pulse < -0.35) putFrame(s.x, s.y, blend(s.base, s.color, 0.35));
      }

      // Rare quiet shooting star across the upper twilight sky (~18s cycle).
      const cycle = t % 18;
      if (cycle > 4.2 && cycle < 5.3) {
        const p = (cycle - 4.2) / 1.1;
        const sx = Math.round(w * (0.56 + p * 0.24));
        const sy = Math.round(h * (0.12 + p * 0.14));
        const fade = Math.sin(p * Math.PI);
        for (let k = 0; k < 7; k++) {
          mixFrame(sx - k, sy - Math.floor(k * 0.45), STAR_IVORY, fade * (1 - k / 7) * 0.85);
        }
      }

      // Subtle living warmth in a handful of apartment windows.
      for (const win of litWindows) {
        const wave = Math.sin(t * win.speed + win.phase);
        if (wave < -0.78) putFrame(win.x, win.y, blend(win.base, win.color, 0.38));
      }

      // Pulsing warm coral aviation beacons on tower and tall spires.
      for (const b of beacons) {
        if (Math.sin(t * b.speed + b.phase) > -0.15) {
          putFrame(b.x, b.y, b.color);
          mixFrame(b.x - 1, b.y, b.color, 0.28);
          mixFrame(b.x + 1, b.y, b.color, 0.28);
          mixFrame(b.x, b.y - 1, b.color, 0.24);
        }
      }

      // Soft warm lantern shimmer on user click (replacing stark white water ripple).
      if (ripple.elapsed >= 0 && ripple.elapsed < 1) {
        const rx = ripple.x * w;
        const ry = ripple.y * h;
        const rad = ripple.elapsed * Math.min(w, h) * 0.48;
        const alpha = (1 - ripple.elapsed) * 0.42;
        const r0 = Math.max(0, Math.floor(rx - rad - 3));
        const r1 = Math.min(w - 1, Math.ceil(rx + rad + 3));
        const c0 = Math.max(0, Math.floor(ry - rad - 3));
        const c1 = Math.min(h - 1, Math.ceil(ry + rad + 3));
        for (let y = c0; y <= c1; y++) {
          for (let x = r0; x <= r1; x++) {
            const d = Math.hypot(x - rx, y - ry);
            if (Math.abs(d - rad) < 1.35) {
              const bayer = BAYER4[(y & 3) * 4 + (x & 3)];
              if (bayer < alpha * 1.4) mixFrame(x, y, WIN_WARM[0], alpha);
            }
          }
        }
      }

      // Crisp LizLiz wordmark floating cleanly in the upper twilight sky.
      for (const p of wordPixels) putFrame(p.x, p.y, p.rgb);

      // Slow evening commuter train gliding across the grounded stone viaduct.
      const span = w * 1.38 + trainLen;
      const startX = Math.floor(((w * 0.28 + trainLen + t * 6.8) % span) - trainLen);
      const railTop = railY - 1;
      for (let off = 0; off < trainLen; off++) {
        const x = startX + off;
        if (x < 0 || x >= w) continue;
        const u = off % carW;
        if (u === carW - 1) continue; // subtle dark coupler gap between carriages
        for (let row = 0; row < trainH; row++) {
          const y = railTop - row;
          if (row === trainH - 1) {
            putFrame(x, y, TRAIN_ROOF);
          } else if (row === 0) {
            putFrame(x, y, TRAIN_BODY);
          } else if (row === 1) {
            putFrame(x, y, u > 0 && u < carW - 2 ? TRAIN_STRIPE : TRAIN_BODY);
          } else if (row === trainH - 2 && u > 0 && u < carW - 2 && u % 3 !== 0) {
            putFrame(x, y, u % 6 < 3 ? TRAIN_WIN : TRAIN_WIN_SOFT);
          } else {
            putFrame(x, y, TRAIN_BODY);
          }
        }
        // Subtle warm glow leaking downward onto the viaduct parapet.
        if (u > 1 && u < carW - 2 && u % 3 !== 0) {
          mixFrame(x, railY, TRAIN_WIN_SOFT, 0.28);
        }
      }
      // Headlight & warm forward cone on the leading car.
      const noseX = startX + trainLen - 2;
      putFrame(noseX, railTop - 1, WIN_WARM[0]);
      for (let k = 1; k <= 6; k++) {
        mixFrame(noseX + k, railTop - 1, WIN_WARM[0], (1 - k / 7) * 0.42);
        mixFrame(noseX + k, railY, WIN_WARM[1], (1 - k / 7) * 0.26);
      }
    },
    pixel(x: number, y: number): Rgb {
      const i = (y * w + x) * 3;
      return [frameBuf[i], frameBuf[i + 1], frameBuf[i + 2]];
    },
  };
}
