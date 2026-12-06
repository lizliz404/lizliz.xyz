import * as THREE from 'three';
import { fxMaterial, shared, toon } from '../engine/materials.js';

// World-edge pour: a solid translucent water VOLUME falling at the corner,
// plus a crest foam lip. Not spaced ribbons/sheets.

const GLSL_NOISE = /* glsl */`
float aHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float aNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x), mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

/**
 * Solid L-shaped water volume at the +x/+z corner of the diorama.
 * Reads as one continuous pour of the lagoon into the void.
 */
export function volumePour({ half, level, base, span = 5.2, thickness = 0.7 } = {}) {
  const g = new THREE.Group();
  const drop = level - (base + 0.05);
  // ONE continuous mesh: polar sweep around the outer corner (no L-box seam)
  const cols = 36, rows = 18;
  const P = [], C = [], I = [];
  const topC = new THREE.Color('#c8fff6');
  const botC = new THREE.Color('#1a6284');
  const tmp = new THREE.Color();
  for (let c = 0; c <= cols; c++) {
    const t = c / cols;
    // angle 0 = along +x face (z decreasing), angle 1 = along +z face (x decreasing)
    const ang = t * (Math.PI * 0.5); // 0..90°
    // outer radius hugs the corner then runs along each arm
    const along = span * (1 - Math.min(t, 1 - t) * 0); // keep span on arms
    // position on outer corner arc for the "elbow", linear on arms
    let x, z;
    if (t < 0.08) {
      // +x arm approaching corner
      const u = t / 0.08;
      x = half + thickness * 0.45;
      z = half - span + u * (span - thickness * 0.2);
    } else if (t > 0.92) {
      const u = (t - 0.92) / 0.08;
      x = half - thickness * 0.2 - u * (span - thickness * 0.2);
      z = half + thickness * 0.45;
    } else {
      // rounded elbow (continuous)
      const u = (t - 0.08) / 0.84;
      const a = u * (Math.PI * 0.5);
      const r = thickness * 0.55;
      x = half + r * Math.cos(a);
      z = half + r * Math.sin(a);
    }
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      const y = level - v * drop;
      // thicken outward as it falls (pour flare)
      const flare = 1 + v * 0.35;
      const ox = half + (x - half) * flare;
      const oz = half + (z - half) * flare;
      // also push a second ring inward for volume (we'll duplicate as inner wall via thickness)
      P.push(ox, y, oz);
      tmp.copy(topC).lerp(botC, v * 0.9);
      C.push(tmp.r, tmp.g, tmp.b);
    }
  }
  // Build a thickened ribbon: duplicate as inner ring
  const outerCount = (cols + 1) * (rows + 1);
  for (let c = 0; c <= cols; c++) {
    const t = c / cols;
    let x, z;
    if (t < 0.08) {
      const u = t / 0.08;
      x = half + thickness * 0.05;
      z = half - span + u * (span - thickness * 0.2);
    } else if (t > 0.92) {
      const u = (t - 0.92) / 0.08;
      x = half - thickness * 0.2 - u * (span - thickness * 0.2);
      z = half + thickness * 0.05;
    } else {
      const u = (t - 0.08) / 0.84;
      const a = u * (Math.PI * 0.5);
      const r = thickness * 0.08;
      x = half + r * Math.cos(a);
      z = half + r * Math.sin(a);
    }
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      const y = level - v * drop;
      P.push(x, y, z);
      tmp.copy(topC).lerp(botC, v * 0.9);
      C.push(tmp.r, tmp.g, tmp.b);
    }
  }
  const stride = rows + 1;
  // Outer surface
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const a = c * stride + r;
      I.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
    }
  }
  // Inner surface (reversed winding)
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const a = outerCount + c * stride + r;
      I.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
    }
  }
  // Cap top & bottom between inner/outer
  for (let c = 0; c < cols; c++) {
    const o0 = c * stride, o1 = (c + 1) * stride;
    const i0 = outerCount + c * stride, i1 = outerCount + (c + 1) * stride;
    // top (r=0)
    I.push(o0, i0, o1, o1, i0, i1);
    // bottom (r=rows)
    const ob0 = o0 + rows, ob1 = o1 + rows, ib0 = i0 + rows, ib1 = i1 + rows;
    I.push(ob0, ob1, ib0, ob1, ib1, ib0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  geo.setIndex(I);
  geo.computeVertexNormals();
  const mat = toon('#ffffff', {
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    noise: 0.03,
    snow: 0,
    wet: 0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;
  g.add(mesh);

  // Fill the sharp outer corner gap so the pour reads as ONE continuous body
  const wedge = new THREE.BoxGeometry(thickness * 1.4, drop, thickness * 1.4);
  wedge.translate(half + thickness * 0.55, level - drop * 0.5, half + thickness * 0.55);
  const wpos = wedge.attributes.position;
  const wcols = new Float32Array(wpos.count * 3);
  const topC2 = new THREE.Color('#e8fffb');
  const botC2 = new THREE.Color('#2a7a9a');
  const tmp2 = new THREE.Color();
  for (let i = 0; i < wpos.count; i++) {
    const yy = wpos.getY(i);
    const tv = THREE.MathUtils.clamp((level - yy) / drop, 0, 1);
    tmp2.copy(topC2).lerp(botC2, tv * 0.85);
    wcols[i * 3] = tmp2.r; wcols[i * 3 + 1] = tmp2.g; wcols[i * 3 + 2] = tmp2.b;
  }
  wedge.setAttribute('color', new THREE.Float32BufferAttribute(wcols, 3));
  const wm = new THREE.Mesh(wedge, mat);
  wm.castShadow = false;
  wm.receiveShadow = false;
  wm.renderOrder = 2;
  g.add(wm);

  // No lace sheets — the solid volume IS the pour; foamLip handles the crest.
  return { group: g, uniforms: {}, falls: [] };
}

/** Vertical foam lace drifting down the pour face — density reads as continuous water, not separate sheets. */
function foamStreaks({ half, level, base, span, thickness }) {
  const cols = 48, rows = 20;
  const drop = level - (base + 0.1);
  const P = [], UV = [], I = [];
  for (let c = 0; c <= cols; c++) {
    const t = c / cols;
    let x, z;
    if (t < 0.5) {
      const u = t / 0.5;
      x = half + thickness * 0.55;
      z = half - span + u * span;
    } else {
      const u = (t - 0.5) / 0.5;
      x = half - u * span;
      z = half + thickness * 0.55;
    }
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      P.push(x + (t < 0.5 ? 0.02 : 0), level - v * drop, z + (t >= 0.5 ? 0.02 : 0));
      UV.push(t, v);
    }
  }
  const stride = rows + 1;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const a = c * stride + r;
      I.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  geo.setIndex(I);
  const mat = fxMaterial({
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: GLSL_NOISE + /* glsl */`
      uniform float uTime;
      uniform float uFlow;
      varying vec2 vUv;
      void main() {
        float fall = vUv.y * 8.0 - uTime * 2.8 * uFlow;
        float a = aNoise(vec2(vUv.x * 22.0, fall));
        float lace = smoothstep(0.55, 0.85, a);
        // Keep continuous: almost never discard whole columns; only sparse holes
        if (lace < 0.08 && vUv.y > 0.12 && vUv.y < 0.88) discard;
        vec3 teal = vec3(0.55, 0.9, 0.92);
        vec3 foam = vec3(0.95, 1.0, 1.0);
        vec3 c = mix(teal, foam, lace * (1.0 - vUv.y * 0.5));
        float alpha = 0.15 + 0.55 * lace * (1.0 - smoothstep(0.0, 0.2, vUv.y));
        gl_FragColor = vec4(c, alpha);
        gNormal = vec4(0.0);
      }`,
    uniforms: { uTime: shared.uTime, uFlow: { value: 1 } },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 4;
  return { mesh: m, uniforms: mat.uniforms };
}

/** Bright crest foam where the surface meets the pour. */
export function foamLip({ half, level, span = 5.0, segs = 64, thickness = 0.55 } = {}) {
  const P = [], UV = [], I = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    let x, z;
    if (t < 0.5) {
      const u = t / 0.5;
      x = half + thickness * 0.2;
      z = half - span + u * span;
    } else {
      const u = (t - 0.5) / 0.5;
      x = half - u * span;
      z = half + thickness * 0.2;
    }
    P.push(x, level + 0.06, z, x - 0.12, level - 0.04, z - 0.12);
    UV.push(t, 0, t, 1);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setIndex(I);
  const mat = fxMaterial({
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: GLSL_NOISE + /* glsl */`
      uniform float uTime;
      uniform float uFlow;
      varying vec2 vUv;
      void main() {
        float n = aNoise(vec2(vUv.x * 40.0, uTime * 1.6 * uFlow + vUv.y * 3.0));
        float a = smoothstep(0.2, 0.7, n) * (1.0 - vUv.y);
        if (a < 0.06) discard;
        vec3 foam = mix(vec3(0.7, 0.95, 0.98), vec3(1.0), n);
        gl_FragColor = vec4(foam, a * 0.95);
        gNormal = vec4(0.0);
      }`,
    uniforms: { uTime: shared.uTime, uFlow: { value: 1 } },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 5;
  return { mesh: m, uniforms: mat.uniforms };
}

export function spray(origin, { count = 140, spread = 1.2, rise = 0.9 } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const mat = fxMaterial({
    vertexShader: /* glsl */`
      attribute vec4 aSeed;
      uniform float uTime;
      uniform vec3 uOrigin;
      uniform float uSpread;
      uniform float uRise;
      uniform float uFlow;
      varying float vA;
      void main() {
        float t = fract(aSeed.x + uTime * (0.3 + aSeed.y * 0.4) * max(uFlow, 0.2));
        vec3 p = uOrigin;
        p.x += (aSeed.y - 0.5) * uSpread * (0.35 + t);
        p.z += (aSeed.z - 0.5) * uSpread * (0.35 + t);
        p.y += t * uRise * (0.55 + aSeed.w);
        vA = (1.0 - t) * (0.35 + aSeed.w * 0.4) * (0.4 + 0.6 * uFlow);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (4.5 + aSeed.w * 6.0) * (180.0 / -mv.z);
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float d = dot(q, q);
        if (d > 1.0) discard;
        gl_FragColor = vec4(0.9, 0.98, 1.0, vA * (1.0 - d));
        gNormal = vec4(0.0);
      }`,
    uniforms: {
      uTime: shared.uTime,
      uOrigin: { value: origin.clone() },
      uSpread: { value: spread },
      uRise: { value: rise },
      uFlow: { value: 1 },
    },
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  return { mesh: pts, uniforms: mat.uniforms };
}
