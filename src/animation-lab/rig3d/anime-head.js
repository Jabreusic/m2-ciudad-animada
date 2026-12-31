import {resolveJaw} from './neck-join.js';
// Dedicated 3D Anime Visual Head & Sculpted Hair Profile (separate from Cartoon9 cast).
// Preserves Cartoon9 identity 100% untouched; activates only via explicit opt-in
// (spec.visualProfile === 'anime' or config.animeV1.visualProfile === 'anime').
// Single shared 3D Z-buffer for skull, ears, skull-anchored cranial hair cap, and sculpted
// tapered 3D locks (bangs, temples/sideburns, swept crown layers, nape) with strict per-orbit
// eye occlusion (zero duplicated/ghost eyes) and clean mouth + oral cavity interior.
import { eyeMotion, mouthMotion } from '../../face-motion.js';
import { shadeRaster } from './scene-lighting.js';

const INK = '#1c182c';
const CREAM = '#fff9ee';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smoothstep = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };

function parseRgb(col) {
  if (!col) return [32, 28, 46];
  if (col[0] === '#') return [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16));
  const m = col.match(/\d+/g);
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [32, 28, 46];
}
function mixRgb(a, b, f) {
  return [
    Math.round(lerp(a[0], b[0], f)),
    Math.round(lerp(a[1], b[1], f)),
    Math.round(lerp(a[2], b[2], f))
  ];
}
function mixHex(a, b, f) {
  const ca = parseRgb(a), cb = parseRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], f))},${Math.round(lerp(ca[1], cb[1], f))},${Math.round(lerp(ca[2], cb[2], f))})`;
}
function vSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function vCross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function vNorm(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

export const ANIME_VISUAL_PROFILE = 'anime';

export function wantsAnimeVisualHead(spec, opts = null) {
  if (!spec || typeof spec !== 'object') return false;
  if (spec.visualProfile === ANIME_VISUAL_PROFILE) return true;
  if (opts?.animeVisualProfile === ANIME_VISUAL_PROFILE) return true;
  return false;
}

// Smooth anime cranial + refined V-line mandible profile curves in head-local coordinates.
function animeHeadProfiles(spec) {
  const f = spec.face || {};
  const female = spec.gender === 'female';
  const slim = spec.build === 'slim' || female;
  const fMin = -74;
  const fMax = female ? 63 : 66;
  const wScale = (slim ? 0.94 : 1.0) * (f.jawShape === 'sharp' ? 0.98 : 1.0);
  const dScale = slim ? 0.96 : 1.0;

  function rxAt(t) {
    const u = clamp(t, 0, 1);
    let r;
    if (u < 0.36) {
      const k = u / 0.36;
      r = 53.0 * Math.pow(Math.sin(k * Math.PI * 0.5), 0.72);
    } else if (u < 0.64) {
      const k = (u - 0.36) / 0.28;
      r = lerp(53.0, 47.5, smoothstep(k));
    } else if (u < 0.80) {
      const k = (u - 0.64) / 0.16;
      r = lerp(47.5, 34.5, smoothstep(k));
    } else {
      const k = (u - 0.80) / 0.20;
      r = 34.5 * Math.pow(Math.max(0, 1 - k), 0.62);
    }
    return Math.max(0.25, r * wScale);
  }

  function profileAt(t) {
    const u = clamp(t, 0, 1);
    let back;
    if (u < 0.42) {
      back = -53.0 * Math.pow(Math.sin((u / 0.42) * Math.PI * 0.5), 0.72);
    } else if (u < 0.76) {
      const k = (u - 0.42) / 0.34;
      back = lerp(-53.0, -23.0, smoothstep(k));
    } else {
      const k = (u - 0.76) / 0.24;
      back = lerp(-23.0, 29.0, Math.pow(k, 0.82));
    }

    let fore;
    if (u < 0.38) {
      fore = 47.0 * Math.pow(Math.sin((u / 0.38) * Math.PI * 0.5), 0.72);
    } else if (u < 0.56) {
      const k = (u - 0.38) / 0.18;
      fore = lerp(47.0, 44.8, smoothstep(k)) + 1.1 * Math.exp(-Math.pow((u - 0.47) / 0.05, 2));
    } else if (u < 0.79) {
      const k = (u - 0.56) / 0.23;
      fore = lerp(44.8, 45.6, smoothstep(k));
    } else {
      const k = (u - 0.79) / 0.21;
      fore = lerp(45.6, 37.5, Math.pow(k, 1.25));
    }
    return [back * dScale, fore * dScale];
  }

  function surfacePoint(y, th) {
    const t = clamp((y - fMin) / (fMax - fMin), 0, 1);
    const rx = rxAt(t);
    const [back, fore] = profileAt(t);
    const zc = (back + fore) * 0.5;
    const rz = Math.max(0.25, (fore - back) * 0.5);
    const co = Math.cos(th);
    const si = Math.sin(th);
    const x = rx * si;

    let nose = 0;
    if (co > 0.2) {
      const noseProfile = y < 22
        ? Math.exp(-Math.pow((y - 22) / 11.2, 2))
        : Math.exp(-Math.pow((y - 22) / 4.0, 2));
      const noseMeridian = Math.pow(clamp(co, 0, 1), 16);
      nose = 12.0 * noseProfile * noseMeridian;
    }

    const lipUpper = co > 0.3 ? 2.3 * Math.exp(-Math.pow((y - 38) / 3.4, 2)) * Math.pow(co, 6) : 0;
    const lipLower = co > 0.3 ? 2.0 * Math.exp(-Math.pow((y - 47) / 3.8, 2)) * Math.pow(co, 6) : 0;
    const chinPoint = co > 0.25 ? 2.8 * Math.exp(-Math.pow((y - (fMax - 6)) / 6.5, 2)) * Math.pow(co, 4) : 0;

    const esp = f.eyeSpacing || 1;
    const socket = co > 0.12
      ? 3.8 * Math.exp(-Math.pow((Math.abs(x) - 22.5 * esp) / 13.5, 2) - Math.pow((y - 9.5) / 14.0, 2)) * smoothstep((co - 0.12) / 0.34)
      : 0;

    const zBase = co >= 0 ? rz * Math.pow(co, 0.90) : rz * co;
    const z = zc + zBase + nose + lipUpper + lipLower + chinPoint - socket;
    return { x, y, z, co, t, rx, zc, rz };
  }

  function surfaceZ(x, y) {
    const t = clamp((y - fMin) / (fMax - fMin), 0, 1);
    const rx = rxAt(t);
    const s = clamp(x / Math.max(0.25, rx), -0.999, 0.999);
    const th = Math.asin(s);
    return surfacePoint(y, th).z;
  }

  return { fMin, fMax, rxAt, profileAt, surfacePoint, surfaceZ };
}

const animeMeshCache = new WeakMap();

function buildAnimeHeadMesh(proxy) {
  let cached = animeMeshCache.get(proxy);
  if (cached) return cached;

  const spec = proxy.spec;
  const f = proxy.face || {};
  const prof = animeHeadProfiles(spec);
  const { fMin, fMax, surfacePoint } = prof;

  const vertices = [];
  const triangles = [];

  // 1. Watertight 3D Anime Skull (38 x 34 = 1,292 verts — crisp 2x SSAA profile, lean raster)
  const N = 38, VN = 34;
  for (let i = 0; i <= VN; i++) {
    const t = (1 - Math.cos(i * Math.PI / VN)) * 0.5;
    const y = lerp(fMin, fMax, t);
    for (let j = 0; j < N; j++) {
      const th = (j * Math.PI * 2) / N;
      const p = surfacePoint(y, th);
      vertices.push({
        x: p.x, y: p.y, z: p.z,
        nx: 0, ny: 0, nz: 0,
        co: p.co, mat: 1, lockId: 0,
        uvx: p.x, uvy: p.y, uvz: p.z
      });
    }
  }
  for (let i = 0; i < VN; i++) {
    for (let j = 0; j < N; j++) {
      const a = i * N + j, b = i * N + (j + 1) % N;
      triangles.push([a, b, b + N], [a, b + N, a + N]);
    }
  }

  // 2. Sculpted Anime Ears
  const earSize = f.earSize || 1;
  for (const side of [-1, 1]) {
    const start = vertices.length;
    const lat = 8, lon = 14;
    const cx = side * (prof.rxAt(0.62) + 1.2);
    const cy = 15;
    const cz = -9;
    const ex = 8.8 * earSize, ey = 16.0 * earSize, ez = 10.0 * earSize;
    for (let i = 0; i <= lat; i++) {
      const ph = (i / lat - 0.5) * Math.PI;
      for (let j = 0; j < lon; j++) {
        const th = (j / lon) * Math.PI * 2;
        const X = Math.sin(th) * Math.cos(ph);
        const Y = Math.sin(ph);
        const Z = Math.cos(th) * Math.cos(ph);
        const flare = -Math.max(0, X * side) * 2.2;
        vertices.push({
          x: cx + X * ex, y: cy + Y * ey, z: cz + Z * ez + flare,
          nx: 0, ny: 0, nz: 0,
          co: 0, mat: side < 0 ? 2 : 3, lockId: 0,
          uvx: X, uvy: Y, uvz: Z
        });
      }
    }
    for (let i = 0; i < lat; i++) {
      for (let j = 0; j < lon; j++) {
        const a = start + i * lon + j, b = start + i * lon + (j + 1) % lon;
        triangles.push([a, b, b + lon], [a, b + lon, a + lon]);
      }
    }
  }

  // 3. Skull-Anchored Cranial Hair Shell (mat = 4, lockId = 1)
  const capStart = vertices.length;
  const cN = 32, cVN = 16;
  for (let i = 0; i <= cVN; i++) {
    const u = i / cVN;
    for (let j = 0; j < cN; j++) {
      const th = (j * Math.PI * 2) / cN;
      const co = Math.cos(th);
      const rear = smoothstep((-co + 0.25) / 1.25);
      const earArch = Math.exp(-Math.pow((Math.abs(Math.abs(th) - Math.PI * 0.56)) / 0.16, 2));
      const templeDip = Math.exp(-Math.pow((Math.abs(Math.abs(th) - Math.PI * 0.36)) / 0.20, 2));
      const edgeY = lerp(-28, 42, rear) + templeDip * 14.0 - earArch * 6.0;
      const y = lerp(fMin - 0.5, edgeY, Math.pow(u, 0.92));
      const p = surfacePoint(clamp(y, fMin, fMax - 2), th);
      const edgeTaper = u > 0.88 ? lerp(1, -0.18, (u - 0.88) / 0.12) : 1;
      const lift = lerp(8.4, 5.8, u) * lerp(0.90, 1.18, rear) * edgeTaper;
      const outDir = vNorm([p.x, (y - (fMin + 56)) * 0.72, p.z + 5]);
      const hx = p.x + outDir[0] * lift;
      const hy = p.y + outDir[1] * lift - (1 - u) * 5.2;
      const hz = p.z + outDir[2] * lift;
      vertices.push({
        x: hx, y: hy, z: hz,
        nx: 0, ny: 0, nz: 0,
        co: p.co, mat: 4, lockId: 1,
        uvx: hx, uvy: hy, uvz: hz
      });
    }
  }
  for (let i = 0; i < cVN; i++) {
    for (let j = 0; j < cN; j++) {
      const a = capStart + i * cN + j, b = capStart + i * cN + (j + 1) % cN;
      triangles.push([a, b, b + cN], [a, b + cN, a + cN]);
    }
  }

  // 4. Sculpted 3D Anime Hair Locks (mechones): faceted 3D ribbons firmly anchored inside the cranial shell
  let nextLockId = 2;
  let hairLockCount = 0;

  function addSculptedLock(spinePts, widths, thicks) {
    const lid = nextLockId++;
    hairLockCount++;
    const segs = spinePts.length - 1;
    const ringProfile = [
      [0, 1.0],
      [0.64, 0.44],
      [1.0, -0.06],
      [0, -0.56],
      [-1.0, -0.06],
      [-0.64, 0.44]
    ];
    const R = ringProfile.length;
    const start = vertices.length;

    for (let i = 0; i <= segs; i++) {
      const p = spinePts[i];
      const prev = spinePts[Math.max(0, i - 1)];
      const next = spinePts[Math.min(segs, i + 1)];
      const tan = vNorm(vSub(next, prev));
      const radial = vNorm([p[0], p[1] + 8, p[2] + 4]);
      let side = vCross(tan, radial);
      if (Math.hypot(side[0], side[1], side[2]) < 1e-4) side = vCross(tan, [0, 1, 0]);
      side = vNorm(side);
      const out = vNorm(vCross(side, tan));
      const w = widths[i];
      const tk = thicks[i];

      for (let j = 0; j < R; j++) {
        const [sx, oy] = ringProfile[j];
        const vx = p[0] + side[0] * sx * w + out[0] * oy * tk;
        const vy = p[1] + side[1] * sx * w + out[1] * oy * tk;
        const vz = p[2] + side[2] * sx * w + out[2] * oy * tk;
        vertices.push({
          x: vx, y: vy, z: vz,
          nx: 0, ny: 0, nz: 0,
          co: 0, mat: 4, lockId: lid,
          uvx: vx, uvy: vy, uvz: vz
        });
      }
    }

    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < R; j++) {
        const a = start + i * R + j;
        const b = start + i * R + (j + 1) % R;
        triangles.push([a, b, b + R], [a, b + R, a + R]);
      }
    }
    const tipCenter = vertices.length;
    const tip = spinePts[segs];
    vertices.push({
      x: tip[0], y: tip[1], z: tip[2],
      nx: 0, ny: 0, nz: 0,
      co: 0, mat: 4, lockId: lid,
      uvx: tip[0], uvy: tip[1], uvz: tip[2]
    });
    const lastRing = start + segs * R;
    for (let j = 0; j < R; j++) {
      triangles.push([lastRing + j, lastRing + (j + 1) % R, tipCenter]);
    }
  }

  function skullAnchor(y, th, offset) {
    const p = surfacePoint(clamp(y, fMin, fMax - 2), th);
    const out = vNorm([p.x, (y - (fMin + 56)) * 0.72, p.z + 5]);
    return [p.x + out[0] * offset, p.y + out[1] * offset, p.z + out[2] * offset];
  }

  // --- Group A: Sculpted Sweeping Anime Bangs (flequillo, 7 locks) ---
  const bangsCfg = [
    [-0.07, 0.01, -1, 10.4, 10.5, 4.8, 6.6],
    [0.14, 0.28, -11, 10.2, 10.2, 4.6, 6.4],
    [-0.24, -0.38, -10, 10.2, 10.2, 4.6, 6.4],
    [0.36, 0.56, -8, 9.8, 9.8, 4.5, 6.2],
    [-0.44, -0.64, -7, 9.8, 9.8, 4.5, 6.2],
    [0.58, 0.80, 1, 9.2, 9.4, 4.4, 6.0],
    [-0.64, -0.84, 2, 9.2, 9.4, 4.4, 6.0]
  ];
  for (const [rTh, tTh, tipY, arch, wMax, tkMax, tOff] of bangsCfg) {
    const p0 = skullAnchor(fMin + 8, rTh, 2.5);
    const p1 = skullAnchor(-46, lerp(rTh, tTh, 0.36), arch);
    const p2 = skullAnchor(lerp(-32, tipY, 0.56), lerp(rTh, tTh, 0.78), lerp(arch * 0.88, tOff, 0.65));
    const p3 = skullAnchor(tipY, tTh, tOff);
    addSculptedLock(
      [p0, p1, p2, p3],
      [wMax * 0.65, wMax, wMax * 0.60, 0.45],
      [tkMax * 0.68, tkMax, tkMax * 0.58, 0.42]
    );
  }

  // --- Group B: Seamless Temple, Sideburn & Behind-Ear Locks (unión sienes/nuca, 3 per side = 6 locks) ---
  for (const side of [-1, 1]) {
    addSculptedLock(
      [
        skullAnchor(-38, side * 0.98, 3.0),
        skullAnchor(-10, side * 1.14, 8.0),
        skullAnchor(20, side * 1.16, 6.8),
        skullAnchor(41, side * 1.04, 4.2)
      ],
      [8.0, 10.2, 6.4, 0.45],
      [4.2, 4.8, 3.4, 0.40]
    );
    addSculptedLock(
      [
        skullAnchor(-42, side * 1.32, 3.2),
        skullAnchor(-12, side * 1.46, 8.2),
        skullAnchor(12, side * 1.46, 6.6),
        skullAnchor(28, side * 1.38, 3.8)
      ],
      [8.6, 10.8, 6.8, 0.50],
      [4.4, 5.0, 3.6, 0.42]
    );
    addSculptedLock(
      [
        skullAnchor(-28, side * 1.72, 3.2),
        skullAnchor(2, side * 1.82, 8.8),
        skullAnchor(28, side * 1.88, 7.4),
        skullAnchor(47, side * 1.84, 4.4)
      ],
      [8.8, 11.2, 7.2, 0.50],
      [4.6, 5.4, 3.8, 0.44]
    );
  }

  // --- Group C: Cohesive Swept Crown & Layered Silhouette Locks (tightly skull-anchored, zero sky gaps!) ---
  const sweptCrownCfg = [
    // [rootY, rootTh, midY, midTh, midOff, tipY, tipTh, tipOff, wMax, tkMax]
    [-73, -0.20, -60, -0.60, 12.6, -42, -0.98, 13.8, 13.5, 6.2],
    [-73, 0.18, -61, 0.58, 13.0, -43, 0.96, 14.2, 13.5, 6.2],
    [-72, -0.06, -68, 0.24, 13.2, -56, 0.58, 14.6, 11.8, 5.6],
    [-62, -0.78, -46, -1.10, 12.2, -24, -1.34, 13.4, 13.0, 6.0],
    [-62, 0.78, -46, 1.10, 12.2, -24, 1.34, 13.4, 13.0, 6.0],
    [-48, -1.24, -26, -1.46, 11.4, -2, -1.62, 12.2, 12.4, 5.8],
    [-48, 1.24, -26, 1.46, 11.4, -2, 1.62, 12.2, 12.4, 5.8],
    [-64, -1.90, -50, -2.26, 12.8, -28, -2.50, 14.4, 14.2, 6.2],
    [-64, 1.90, -50, 2.26, 12.8, -28, 2.50, 14.4, 14.2, 6.2],
    [-68, Math.PI, -54, Math.PI, 13.4, -32, Math.PI, 15.2, 15.2, 6.6],
    [-44, -2.18, -20, -2.36, 12.2, 6, -2.48, 13.2, 13.4, 5.8],
    [-44, 2.18, -20, 2.36, 12.2, 6, 2.48, 13.2, 13.4, 5.8]
  ];
  for (const [rY, rTh, mY, mTh, mOff, tY, tTh, tOff, wMax, tkMax] of sweptCrownCfg) {
    const p0 = skullAnchor(rY, rTh, 2.5);
    const p1 = skullAnchor(mY, mTh, mOff);
    const p2 = skullAnchor(lerp(mY, tY, 0.56), lerp(mTh, tTh, 0.56), lerp(mOff, tOff, 0.65));
    const p3 = skullAnchor(tY, tTh, tOff);
    addSculptedLock(
      [p0, p1, p2, p3],
      [wMax * 0.84, wMax, wMax * 0.58, 0.50],
      [tkMax * 0.82, tkMax, tkMax * 0.56, 0.44]
    );
  }

  // --- Group D: Layered Rear Occiput & Nape Locks (nuca, 9 interlocking locks) ---
  const napeAngles = [-2.02, -2.30, -2.60, -2.88, Math.PI, 2.88, 2.60, 2.30, 2.02];
  for (let k = 0; k < napeAngles.length; k++) {
    const th = napeAngles[k];
    const centerBias = 1 - Math.abs(Math.abs(th) - Math.PI) / 1.2;
    const endY = 46 + centerBias * 10 + (k % 2 === 0 ? 3.5 : -2.5);
    const flare = 8.4 + (k % 2 === 0 ? 3.0 : 1.4);
    const p0 = skullAnchor(-20 + (k % 2) * 8, th, 3.5);
    const p1 = skullAnchor(10, th, 9.8);
    const p2 = skullAnchor(lerp(18, endY, 0.56), th, flare);
    const p3 = [
      p2[0] + Math.sin(th) * 3.6,
      endY,
      p2[2] + Math.cos(th) * 4.2
    ];
    addSculptedLock(
      [p0, p1, p2, p3],
      [10.2, 11.6, 6.8, 0.55],
      [5.0, 5.6, 3.6, 0.46]
    );
  }

  // 5. Compute smooth per-vertex 3D normals
  for (const [i0, i1, i2] of triangles) {
    const a = vertices[i0], b = vertices[i1], d = vertices[i2];
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
    const vx = d.x - a.x, vy = d.y - a.y, vz = d.z - a.z;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const mx = (a.x + b.x + d.x) / 3, my = (a.y + b.y + d.y) / 3, mz = (a.z + b.z + d.z) / 3;
    const sign = (nx * mx + ny * my + nz * mz) >= 0 ? 1 : -1;
    for (const idx of [i0, i1, i2]) {
      vertices[idx].nx += nx * sign;
      vertices[idx].ny += ny * sign;
      vertices[idx].nz += nz * sign;
    }
  }
  for (const v of vertices) {
    const l = Math.hypot(v.nx, v.ny, v.nz) || 1;
    v.nx /= l; v.ny /= l; v.nz /= l;
  }

  cached = {
    vertices,
    triangles,
    fMin,
    fMax,
    prof,
    hairLockCount,
    resources: new Map()
  };
  animeMeshCache.set(proxy, cached);
  return cached;
}

export function animeContactPoint(ev, kind) {
  if (!ev?.proxy) return null;
  const prof = animeHeadProfiles(ev.proxy.spec);
  const p = ev.params, scale = ev.scale;
  const y = kind === 'mouth' ? 43 : kind === 'nose' ? 22 : 26;
  const th = kind === 'cheekL' ? -0.82 : kind === 'cheekR' ? 0.82 : 0;
  const pt = prof.surfacePoint(y, th);
  const cy = Math.cos(p.yaw || 0), sy = Math.sin(p.yaw || 0);
  const cp = Math.cos(p.pitch || 0), sp = Math.sin(p.pitch || 0);
  const Y = pt.y * cp + pt.z * sp, Z = -pt.y * sp + pt.z * cp;
  const X = pt.x * cy + Z * sy, dep = -pt.x * sy + Z * cy;
  const cr = Math.cos(p.roll || 0), sr = Math.sin(p.roll || 0);
  return ev.headWorldPos.clone().set(
    ev.headWorldPos.x + (X * cr - Y * sr) * scale,
    ev.headWorldPos.y - (X * sr + Y * cr) * scale,
    ev.headWorldPos.z + dep * scale
  );
}

// Draw crisp anime eyes + animated upper/lower eyelids + expressive eyebrows into compact UV canvas.
function drawAnimeEyesTexture(tc, spec, face, skin, params, tr, blink) {
  const eS = clamp(face.eyeSize || 1.05, 0.88, 1.22);
  const esp = face.eyeSpacing || 1.0;
  const irisCol = face.eyeColor || '#2c7be5';
  const irisDark = mixHex(irisCol, '#0c1428', 0.56);
  const irisBright = mixHex(irisCol, '#c6f0ff', 0.52);
  const mood = params.expression || 'neutral';
  const lidExtra = mood === 'angry' ? 0.16 : mood === 'sarcastic' ? 0.24 : mood === 'sad' ? 0.12 : 0;

  for (const side of [-1, 1]) {
    const e = eyeMotion(tr.from, tr.to, tr.u, false, side, face);
    const x = side * 22.8 * esp;
    const y = 9.8;
    const rx = 12.6 * eS;
    const baseRy = clamp(e.height * 0.94, 7.6, 13.8) * eS;
    const closeAmt = clamp(Math.max(blink, e.closed || 0), 0, 1);
    const lidAmt = clamp(Math.max(closeAmt, (e.lid || 0) * 0.72 + (params.squint || 0) * 0.65 + (side > 0 && mood === 'sarcastic' ? 0.34 : lidExtra)), 0, 1);
    const gx = clamp((params.gazeX || 0) * 0.85, -4.6, 4.6);
    const gy = clamp(((e.gaze || 0) + (params.gazeY || 0)) * 0.85, -4.2, 4.2);

    tc.save();
    tc.translate(x, y);
    const tilt = (mood === 'sad' ? -0.10 : mood === 'angry' ? 0.08 : 0.04) + (face.eyeTilt || 0);
    tc.rotate(-side * tilt);

    if (closeAmt > 0.86) {
      tc.beginPath();
      tc.moveTo(-rx * 0.92, 1.8);
      tc.quadraticCurveTo(0, 5.8, rx * 0.92, 1.0);
      tc.strokeStyle = INK;
      tc.lineWidth = 3.4;
      tc.stroke();

      tc.beginPath();
      tc.moveTo(-rx * 0.62, -3.2);
      tc.quadraticCurveTo(0, -1.2, rx * 0.62, -3.5);
      tc.strokeStyle = mixHex(skin, INK, 0.36);
      tc.lineWidth = 1.3;
      tc.stroke();
    } else {
      const topY = lerp(-baseRy, baseRy * 0.56, lidAmt);
      const botY = baseRy * 0.74;

      const eyePath = new Path2D();
      eyePath.moveTo(-rx, lerp(-0.5, botY * 0.38, lidAmt));
      eyePath.bezierCurveTo(-rx * 0.55, topY - 1.5, rx * 0.55, topY - 1.5, rx, lerp(-1.2, botY * 0.28, lidAmt));
      eyePath.bezierCurveTo(rx * 0.65, botY + 0.8, -rx * 0.65, botY + 0.8, -rx, lerp(-0.5, botY * 0.38, lidAmt));
      eyePath.closePath();

      tc.fillStyle = '#fcfdff';
      tc.fill(eyePath);
      tc.save();
      tc.clip(eyePath);
      tc.fillStyle = 'rgba(136, 152, 192, 0.30)';
      tc.fillRect(-rx - 2, topY - 3, rx * 2 + 4, (botY - topY) * 0.32 + 2.5);

      const irx = clamp(e.pupil * 1.15 * eS, 5.4, 7.6);
      const iry = clamp(e.iris * 0.96 * eS, 6.8, 9.8);
      const ix = gx, iy = gy + 0.6;
      const grad = tc.createLinearGradient(ix, iy - iry, ix, iy + iry);
      grad.addColorStop(0.0, irisDark);
      grad.addColorStop(0.48, irisCol);
      grad.addColorStop(1.0, irisBright);
      tc.beginPath();
      tc.ellipse(ix, iy, irx, iry, 0, 0, Math.PI * 2);
      tc.fillStyle = grad;
      tc.fill();
      tc.strokeStyle = INK;
      tc.lineWidth = 1.4;
      tc.stroke();

      tc.beginPath();
      tc.ellipse(ix, iy + iry * 0.36, irx * 0.64, iry * 0.32, 0, 0, Math.PI * 2);
      tc.fillStyle = 'rgba(255,255,255,0.34)';
      tc.fill();

      tc.beginPath();
      tc.ellipse(ix, iy - 0.3, irx * 0.44, iry * 0.48, 0, 0, Math.PI * 2);
      tc.fillStyle = '#121222';
      tc.fill();

      tc.beginPath();
      tc.ellipse(ix - irx * 0.42, iy - iry * 0.34, 2.35, 2.55, -0.25, 0, Math.PI * 2);
      tc.fillStyle = '#ffffff';
      tc.fill();
      tc.beginPath();
      tc.arc(ix + irx * 0.36, iy + iry * 0.32, 1.15, 0, Math.PI * 2);
      tc.fillStyle = 'rgba(255,255,255,0.88)';
      tc.fill();
      tc.restore();

      tc.beginPath();
      tc.moveTo(-rx - 0.8, lerp(0.0, botY * 0.38, lidAmt));
      tc.bezierCurveTo(-rx * 0.52, topY - 2.2, rx * 0.58, topY - 2.4, rx + 1.2, lerp(-1.2, botY * 0.28, lidAmt));
      tc.strokeStyle = INK;
      tc.lineWidth = 3.5;
      tc.stroke();

      tc.beginPath();
      tc.moveTo(side * (rx - 1.0), lerp(-1.2, botY * 0.25, lidAmt));
      tc.lineTo(side * (rx + 2.6), lerp(-2.6, botY * 0.16, lidAmt));
      tc.strokeStyle = INK;
      tc.lineWidth = 2.0;
      tc.stroke();

      tc.beginPath();
      tc.moveTo(-rx * 0.64, botY + 0.2);
      tc.quadraticCurveTo(0, botY + 1.2, rx * 0.64, botY + 0.1);
      tc.strokeStyle = INK;
      tc.lineWidth = 1.45;
      tc.stroke();

      const creaseY = topY - lerp(3.6, 2.0, lidAmt);
      tc.beginPath();
      tc.moveTo(-rx * 0.68, creaseY + 1.4);
      tc.quadraticCurveTo(0, creaseY - 0.8, rx * 0.68, creaseY + 1.2);
      tc.strokeStyle = mixHex(skin, INK, 0.36);
      tc.lineWidth = 1.35;
      tc.stroke();
    }

    const br = (side > 0 ? params.browRaiseR : params.browRaiseL) || 0;
    tc.save();
    tc.scale(side, 1);
    const inY = (mood === 'angry' ? -11.8 : mood === 'sad' ? -17.5 : mood === 'shock' ? -19.5 : -15.2) - br * 4.5;
    const midY = (mood === 'angry' ? -14.8 : mood === 'sad' ? -16.4 : mood === 'shock' ? -21.5 : -17.4) - br * 6.0;
    const outY = (mood === 'angry' ? -18.2 : mood === 'sad' ? -13.2 : mood === 'shock' ? -18.5 : -15.0) - br * 3.8;
    const browPath = new Path2D();
    browPath.moveTo(-11.2, inY);
    browPath.quadraticCurveTo(0, midY - 1.4, 11.8, outY);
    browPath.quadraticCurveTo(0, midY + 1.2, -11.2, inY + 1.9);
    browPath.closePath();
    tc.fillStyle = INK;
    tc.fill(browPath);
    tc.restore();

    tc.restore();
  }
}

// Draw crisp anime nose accent & frontal mouth + oral interior (teeth & tongue cleanly clipped).
function drawAnimeFaceCenterTexture(tc, skin, params, mood, open, cavityY, cavityW, rawYaw, projectedMouth) {
  const az = Math.abs(Math.atan2(Math.sin(rawYaw), Math.cos(rawYaw)));
  const noseAlpha = clamp(1 - smoothstep((az - 0.28) / 0.52), 0, 1);
  if (noseAlpha > 0.02) {
    tc.save();
    tc.globalAlpha = noseAlpha;
    tc.fillStyle = mixHex(skin, '#7b4d3e', 0.28);
    tc.beginPath();
    tc.moveTo(0.4, 14.5);
    tc.lineTo(3.6, 22.8);
    tc.lineTo(0.2, 24.4);
    tc.closePath();
    tc.fill();
    tc.strokeStyle = INK;
    tc.lineWidth = 1.65;
    tc.beginPath();
    tc.moveTo(-0.9, 22.4);
    tc.quadraticCurveTo(0.2, 24.2, 1.8, 23.0);
    tc.stroke();
    tc.restore();
  }

  if (projectedMouth) return;

  const v = params.viseme || 'A';
  const mouthY = cavityY;
  tc.save();
  tc.lineCap = 'round';
  tc.lineJoin = 'round';

  if (open <= 1.8) {
    const w = clamp(cavityW * 0.92, 7.5, 14.5);
    const curve = mood === 'happy' ? 4.4 : mood === 'sad' ? -3.4 : mood === 'angry' ? -2.2 : mood === 'sarcastic' ? 2.6 : 0.6;
    const asym = mood === 'sarcastic' ? -2.4 : 0;
    tc.strokeStyle = INK;
    tc.lineWidth = 2.2;
    tc.beginPath();
    tc.moveTo(-w, mouthY - curve * 0.35 + asym);
    tc.quadraticCurveTo(0, mouthY + curve, w, mouthY - curve * 0.35 - asym);
    tc.stroke();
    tc.strokeStyle = mixHex(skin, '#8a4f4a', 0.34);
    tc.lineWidth = 1.5;
    tc.beginPath();
    tc.moveTo(-w * 0.32, mouthY + 4.4);
    tc.quadraticCurveTo(0, mouthY + 5.3, w * 0.32, mouthY + 4.4);
    tc.stroke();
  } else {
    const angry = mood === 'angry';
    const happy = mood === 'happy';
    const mw = clamp(cavityW * (v === 'O' ? 0.68 : v === 'E' ? 1.14 : 0.98), 7.0, 16.5);
    const mh = clamp(open * (v === 'O' ? 1.08 : (angry && v === 'E') ? 0.92 : v === 'E' ? 0.78 : 0.95), 5.2, 13.8);
    const shape = new Path2D();
    if (v === 'O' || mood === 'shock') {
      shape.ellipse(0, mouthY + 1.0, mw * 0.85, mh * 0.82, 0, 0, Math.PI * 2);
    } else if (angry) {
      shape.moveTo(-mw, mouthY + 0.8);
      shape.quadraticCurveTo(0, mouthY - mh * 0.58, mw, mouthY + 0.8);
      shape.quadraticCurveTo(mw * 0.76, mouthY + mh * 0.92, 0, mouthY + mh * 0.74);
      shape.quadraticCurveTo(-mw * 0.76, mouthY + mh * 0.92, -mw, mouthY + 0.8);
      shape.closePath();
    } else {
      const topBow = happy ? -mh * 0.18 : -mh * 0.42;
      shape.moveTo(-mw, mouthY - mh * 0.16);
      shape.quadraticCurveTo(0, mouthY + topBow, mw, mouthY - mh * 0.16);
      shape.bezierCurveTo(mw * 0.84, mouthY + mh * 0.94, -mw * 0.84, mouthY + mh * 0.94, -mw, mouthY - mh * 0.16);
      shape.closePath();
    }

    tc.fillStyle = '#4a1b2a';
    tc.fill(shape);

    tc.save();
    tc.clip(shape);
    if (v !== 'O' || open > 6.5) {
      const teethH = angry ? mh * 0.48 : v === 'E' ? mh * 0.44 : mh * 0.30;
      tc.fillStyle = CREAM;
      tc.beginPath();
      tc.rect(-mw - 1, mouthY - mh * 0.70, mw * 2 + 2, teethH + mh * 0.38);
      tc.fill();
      tc.strokeStyle = 'rgba(32, 24, 46, 0.35)';
      tc.lineWidth = 1.0;
      tc.beginPath();
      tc.moveTo(-mw, mouthY - mh * 0.32 + teethH);
      tc.lineTo(mw, mouthY - mh * 0.32 + teethH);
      tc.stroke();
    }
    if (open > 3.5 && v !== 'FV') {
      tc.fillStyle = '#e56f7c';
      tc.beginPath();
      tc.ellipse(0, mouthY + mh * 0.66, mw * 0.68, mh * 0.46, 0, 0, Math.PI * 2);
      tc.fill();
    }
    tc.restore();

    tc.strokeStyle = INK;
    tc.lineWidth = 2.0;
    tc.stroke(shape);
  }
  tc.restore();
}

export function renderAnimeHead(c, ev) {
  const { proxy, params, centerProj, scale } = ev;
  const { spec, face } = proxy;
  const mesh = buildAnimeHeadMesh(proxy);
  const rawYaw = params.yaw || 0;
  const pitch = clamp(params.pitch || 0, -0.65, 0.75);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cy = Math.cos(rawYaw), sy = Math.sin(rawYaw);
  const sc = scale * (centerProj.k ?? (ev.camera?.scale ?? 1));

  const skin = spec.skin || '#e8bf9c';
  const hair = spec.hair || '#1b2438';
  const sk = parseRgb(skin);
  const skShadow = mixRgb(sk, [118, 72, 66], 0.24);
  const ha = parseRgb(hair);
  const haShadow = mixRgb(ha, [10, 12, 24], 0.40);
  const haSpec = mixRgb(ha, [152, 184, 232], 0.34);
  const ink = parseRgb(INK);

  const S = ev.cartoon9Quality === 'preview' ? 1 : 2;
  const x0 = -102, y0 = -108, W = 204, H = 188;
  const w = W * S, h = H * S, len = w * h;

  // Compact dedicated UV canvases for eyes & mouth (cuts getImageData pixel readback by >85%!)
  const ex0 = -50, ey0 = -26, eW = 100, eH = 56, ew = eW * S, eh = eH * S;
  const mx0 = -28, my0 = 10, mW = 56, mH = 54, mwPx = mW * S, mhPx = mH * S;

  let buf = mesh.resources.get(S);
  if (!buf) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const oc = cv.getContext('2d');
    const eyeCv = document.createElement('canvas'); eyeCv.width = ew; eyeCv.height = eh;
    const eyeCtx = eyeCv.getContext('2d', { willReadFrequently: true });
    const mouthCv = document.createElement('canvas'); mouthCv.width = mwPx; mouthCv.height = mhPx;
    const mouthCtx = mouthCv.getContext('2d', { willReadFrequently: true });
    const profCv = document.createElement('canvas'); profCv.width = w; profCv.height = h;
    const profCtx = profCv.getContext('2d', { willReadFrequently: true });
    buf = {
      cv, oc, eyeCtx, mouthCtx, profCtx,
      im: oc.createImageData(w, h),
      zbuf: new Float32Array(len),
      id: new Int8Array(len),
      lockBuf: new Uint8Array(len),
      ux: new Float32Array(len),
      uy: new Float32Array(len),
      uz: new Float32Array(len),
      nx: new Float32Array(len),
      ny: new Float32Array(len),
      nz: new Float32Array(len),
      co: new Float32Array(len),
      eyeDepth: new Float32Array(len),
      eyeOwner: new Int8Array(len),
      pts: mesh.vertices.map((p) => ({
        x: p.x, y: p.y, z: p.z,
        nx: p.nx, ny: p.ny, nz: p.nz,
        uvx: p.uvx, uvy: p.uvy, uvz: p.uvz,
        co: p.co, mat: p.mat, lockId: p.lockId
      }))
    };
    mesh.resources.set(S, buf);
  }

  const { cv, oc, eyeCtx, mouthCtx, profCtx, im, zbuf, id, lockBuf, ux, uy, uz, nx, ny, nz, co, eyeDepth, eyeOwner, pts } = buf;
  im.data.fill(0);
  zbuf.fill(-Infinity);
  id.fill(0);
  lockBuf.fill(0);
  eyeDepth.fill(-Infinity);
  eyeOwner.fill(0);

  const mood = params.expression || 'neutral';
  const speaking = !!params.speaking;
  const tr = params.track ?? { from: { mood, action: 'idle', speaking }, to: { mood, action: 'idle', speaking }, u: 1 };
  const blink = clamp(params.blink || 0, 0, 1);

  const az = Math.abs(Math.atan2(Math.sin(rawYaw), Math.cos(rawYaw)));
  const frontVisible = az < 2.10;

  // 1. Paint anime eyes ONLY when front/profile can see at least one orbit
  let eyeTexture = null;
  if (frontVisible) {
    eyeCtx.resetTransform();
    eyeCtx.clearRect(0, 0, ew, eh);
    eyeCtx.scale(S, S);
    eyeCtx.translate(-ex0, -ey0);
    eyeCtx.lineJoin = 'round';
    eyeCtx.lineCap = 'round';
    drawAnimeEyesTexture(eyeCtx, spec, face, skin, params, tr, blink);
    eyeTexture = eyeCtx.getImageData(0, 0, ew, eh).data;
  }

  // 2. Compute mouth parameters & paint compact front nose+mouth UV canvas when needed
  const realMouth = speaking || params.jawOpen > 0.04 ? clamp(params.jawOpen || 0, 0, 1) : null;
  const mouthVals = mouthMotion(tr.from, tr.to, tr.u, speaking ? (params.jawOpen || 0) : 0, face);
  const v = params.viseme || 'A';
  const mw = face.mouthWidth ?? 0.94;
  const baseOpen = 1.2 + (realMouth ?? 0) * 11.5;
  const baseWidth = (9.5 + (realMouth ?? 0) * 7.5) * mw;
  const open = realMouth !== null
    ? (realMouth < 0.08 || v === 'closed' || v === 'FV' ? 0 : v === 'O' ? Math.max(7.5, baseOpen * 1.05) : v === 'E' ? Math.max(5.8, baseOpen * 0.78) : baseOpen)
    : Math.max(0, mouthVals[3]);
  const cavityY = 43.0;
  const cavityW = realMouth !== null
    ? (v === 'O' ? Math.max(7.2, baseWidth * 0.60) : v === 'E' ? baseWidth * 1.15 : baseWidth)
    : clamp(mouthVals[0] * 0.92, 7.0, 15.0);

  const profileOpen = v === 'FV' && realMouth !== null && realMouth >= 0.08 ? 2.6 : open;
  const projectedMouth = az > 0.72 && profileOpen > 1.8;
  const profileMorph = smoothstep((az - 0.72) / 0.62);
  const profileMouth = projectedMouth ? 1 - smoothstep((az - 1.72) / 0.34) : 0;

  let mouthTexture = null;
  if (frontVisible && (!projectedMouth || az < 0.85)) {
    mouthCtx.resetTransform();
    mouthCtx.clearRect(0, 0, mwPx, mhPx);
    mouthCtx.scale(S, S);
    mouthCtx.translate(-mx0, -my0);
    mouthCtx.lineJoin = 'round';
    mouthCtx.lineCap = 'round';
    drawAnimeFaceCenterTexture(mouthCtx, skin, params, mood, open, cavityY, cavityW, rawYaw, projectedMouth);
    mouthTexture = mouthCtx.getImageData(0, 0, mwPx, mhPx).data;
  }

  // 3. Transform vertices & normals + articulate anime lower jaw cleanly
  const jawAmount = smoothstep((open - 1.2) / 11.5);
  const jawAngle = 0.11 * jawAmount;
  const hairSway = clamp(params.hairSway || 0, -4, 4);

  for (let i = 0; i < mesh.vertices.length; i++) {
    const p = mesh.vertices[i], q = pts[i];
    let x = p.x, y = p.y, z = p.z;
    if (jawAmount > 0 && p.mat === 1) {
      const radial = Math.hypot(p.uvx / (cavityW * 1.08 + 1), (p.uvy - cavityY) / Math.max(3, open * 0.85));
      const groove = smoothstep((1 - radial) * 2.5) * smoothstep((p.co - 0.3) / 0.5);
      z -= 5.8 * jawAmount * groove;
      const hingeY = 20, hingeZ = -14;
      const weight = smoothstep((p.uvy - (cavityY - 2)) / 18) * smoothstep((p.co + 0.25) / 0.85);
      const a = jawAngle * weight;
      const dy = y - hingeY, dz = z - hingeZ;
      y = hingeY + dy * Math.cos(a) + dz * Math.sin(a);
      z = hingeZ - dy * Math.sin(a) + dz * Math.cos(a);
    }
    if (p.mat === 4 && p.lockId > 1 && hairSway !== 0) {
      const tipW = smoothstep((Math.hypot(p.x, p.y + 12, p.z) - 52) / 26);
      x += hairSway * 0.85 * tipW;
    }
    const P = y * cp + z * sp;
    const Z = -y * sp + z * cp;
    q.x = x * cy + Z * sy;
    q.y = P;
    q.z = -x * sy + Z * cy;

    const nP = p.ny * cp + p.nz * sp;
    const nZ = -p.ny * sp + p.nz * cp;
    q.nx = p.nx * cy + nZ * sy;
    q.ny = nP;
    q.nz = -p.nx * sy + nZ * cy;
  }

  // 4. Fast Z-buffered triangle rasterizer with backface culling & tight screen-space bbox
  let bbMinX = w - 1, bbMaxX = 0, bbMinY = h - 1, bbMaxY = 0;
  for (const tri of mesh.triangles) {
    const a = pts[tri[0]], b = pts[tri[1]], d = pts[tri[2]];
    // Backface cull closed skull/ear meshes and rear-facing hair facets
    const avgNz = a.nz + b.nz + d.nz;
    if (a.mat !== 4 ? avgNz < -0.48 : avgNz < -0.95) continue;
    const ax = (a.x - x0) * S, ay = (a.y - y0) * S;
    const bx = (b.x - x0) * S, by = (b.y - y0) * S;
    const dx = (d.x - x0) * S, dy = (d.y - y0) * S;
    const den = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
    if (Math.abs(den) < 1e-6) continue;
    const minX = Math.max(0, Math.floor(Math.min(ax, bx, dx)));
    const maxX = Math.min(w - 1, Math.ceil(Math.max(ax, bx, dx)));
    const minY = Math.max(0, Math.floor(Math.min(ay, by, dy)));
    const maxY = Math.min(h - 1, Math.ceil(Math.max(ay, by, dy)));
    if (minX > maxX || minY > maxY) continue;
    if (minX < bbMinX) bbMinX = minX;
    if (maxX > bbMaxX) bbMaxX = maxX;
    if (minY < bbMinY) bbMinY = minY;
    if (maxY > bbMaxY) bbMaxY = maxY;
    const invDen = 1 / den;
    const d1y = dy - ay, d1x = dx - ax, b1x = bx - ax, b1y = by - ay;
    const mat = a.mat, lid = a.lockId;
    for (let Y = minY; Y <= maxY; Y++) {
      const py = Y + 0.5 - ay;
      const row = Y * w;
      for (let X = minX; X <= maxX; X++) {
        const px = X + 0.5 - ax;
        const u = (px * d1y - py * d1x) * invDen;
        if (u < -0.0001) continue;
        const vv = (b1x * py - b1y * px) * invDen;
        if (vv < -0.0001 || u + vv > 1.0001) continue;
        const A = 1 - u - vv;
        const z = a.z * A + b.z * u + d.z * vv;
        const k = row + X;
        if (z <= zbuf[k]) continue;
        zbuf[k] = z;
        id[k] = mat;
        lockBuf[k] = lid;
        ux[k] = a.uvx * A + b.uvx * u + d.uvx * vv;
        uy[k] = a.uvy * A + b.uvy * u + d.uvy * vv;
        uz[k] = a.uvz * A + b.uvz * u + d.uvz * vv;
        nx[k] = a.nx * A + b.nx * u + d.nx * vv;
        ny[k] = a.ny * A + b.ny * u + d.ny * vv;
        nz[k] = a.nz * A + b.nz * u + d.nz * vv;
        co[k] = a.co * A + b.co * u + d.co * vv;
      }
    }
  }

  // 5. Anime Cel-Shading + Crisp Silhouette / Material / Lock-Overlap Ink Pass (bounded to tight bbox!)
  const radius = 1.45 * S;
  const R = Math.ceil(radius);
  const r2Lim = radius * radius;
  const innerR2 = Math.max(1, 2.2 * (S / 2) * (S / 2));
  const data = im.data;
  const inkR = ink[0], inkG = ink[1], inkB = ink[2];
  let visibleFaceTex = 0, visibleEar = 0, hairPixels = 0;

  const lx = -0.34, ly = -0.52, lz = 0.78;
  const yStart = Math.max(0, bbMinY - R - 1);
  const yEnd = Math.min(h - 1, bbMaxY + R + 1);
  const xStart = Math.max(0, bbMinX - R - 1);
  const xEnd = Math.min(w - 1, bbMaxX + R + 1);

  for (let Y = yStart; Y <= yEnd; Y++) {
    const row = Y * w;
    for (let X = xStart; X <= xEnd; X++) {
      const j = row + X;
      const mat = id[j];
      const lid = lockBuf[j];

      // Fast local neighbor check before full R-disk scan
      const nL = X > 0 ? id[j - 1] : 0;
      const nR = X < w - 1 ? id[j + 1] : 0;
      const nU = Y > 0 ? id[j - w] : 0;
      const nD = Y < h - 1 ? id[j + w] : 0;
      let outer = false, inner = false, lockInk = false;

      if (mat === 0) {
        // Only check outer halo if within R pixels of a filled pixel (check cardinal R-probes first)
        const nearFill = nL || nR || nU || nD ||
          (X >= R && id[j - R]) || (X + R < w && id[j + R]) ||
          (Y >= R && id[j - R * w]) || (Y + R < h && id[j + R * w]);
        if (nearFill) {
          for (let dy = -R; dy <= R && !outer; dy++) {
            const yy = Y + dy;
            if (yy < 0 || yy >= h) continue;
            const r2y = dy * dy, rRow = yy * w;
            for (let dx = -R; dx <= R; dx++) {
              if (dx * dx + r2y > r2Lim) continue;
              const xx = X + dx;
              if (xx >= 0 && xx < w && id[rRow + xx]) { outer = true; break; }
            }
          }
        }
        if (!outer) continue;
      } else {
        // Inside filled silhouette: only scan disk if immediate 4-neighbors differ OR at outer rim
        if (nL !== mat || nR !== mat || nU !== mat || nD !== mat) {
          for (let dy = -R; dy <= R && !outer; dy++) {
            const yy = Y + dy;
            if (yy < 0 || yy >= h) continue;
            const r2y = dy * dy, rRow = yy * w;
            for (let dx = -R; dx <= R; dx++) {
              const r2 = dx * dx + r2y;
              if (r2 > r2Lim) continue;
              const xx = X + dx;
              if (xx < 0 || xx >= w) continue;
              const k = rRow + xx;
              const o = id[k];
              if (o === 0) { outer = true; break; }
              if (o !== mat && r2 <= innerR2) {
                if (mat === 4 || o === 4 || Math.abs(zbuf[k] - zbuf[j]) > 1.4) inner = true;
              }
            }
          }
        }
        if (!outer && !inner && mat === 4 && lid > 0) {
          const zj = zbuf[j];
          if ((X > 0 && id[j - 1] === 4 && lockBuf[j - 1] !== lid && (zj - zbuf[j - 1]) > 2.2) ||
              (X < w - 1 && id[j + 1] === 4 && lockBuf[j + 1] !== lid && (zj - zbuf[j + 1]) > 2.2) ||
              (Y > 0 && id[j - w] === 4 && lockBuf[j - w] !== lid && (zj - zbuf[j - w]) > 2.2) ||
              (Y < h - 1 && id[j + w] === 4 && lockBuf[j + w] !== lid && (zj - zbuf[j + w]) > 2.2)) {
            lockInk = true;
          }
        }
      }

      const o = j * 4;
      if (outer || inner) {
        data[o] = inkR; data[o + 1] = inkG; data[o + 2] = inkB; data[o + 3] = 255;
        continue;
      }

      const ndotl = nx[j] * lx + ny[j] * ly + nz[j] * lz;
      let r, g, b;

      if (mat === 1) {
        const celShadow = smoothstep((0.22 - ndotl) / 0.14);
        r = lerp(sk[0], skShadow[0], celShadow * 0.70);
        g = lerp(sk[1], skShadow[1], celShadow * 0.70);
        b = lerp(sk[2], skShadow[2], celShadow * 0.70);

        if (uy[j] < -6 && co[j] > 0.25) {
          const fSh = smoothstep((-6 - uy[j]) / 14) * 0.22;
          r = lerp(r, skShadow[0], fSh);
          g = lerp(g, skShadow[1], fSh);
          b = lerp(b, skShadow[2], fSh);
        }
        if (co[j] > 0.25 && uy[j] > 14 && uy[j] < 32 && Math.abs(ux[j]) > 14 && Math.abs(ux[j]) < 36) {
          const blush = Math.exp(-Math.pow((Math.abs(ux[j]) - 24) / 8.5, 2) - Math.pow((uy[j] - 23) / 6.0, 2)) * 0.09;
          r = lerp(r, 238, blush);
          g = lerp(g, 134, blush);
          b = lerp(b, 132, blush);
        }
        if (mouthTexture && co[j] > 0.06 && ux[j] >= mx0 && ux[j] < mx0 + mW && uy[j] >= my0 && uy[j] < my0 + mH) {
          const tx = Math.floor((ux[j] - mx0) * S);
          const ty = Math.floor((uy[j] - my0) * S);
          const tk = (ty * mwPx + tx) * 4;
          const alpha = mouthTexture[tk + 3] / 255;
          if (alpha > 0.01) {
            r = lerp(r, mouthTexture[tk], alpha);
            g = lerp(g, mouthTexture[tk + 1], alpha);
            b = lerp(b, mouthTexture[tk + 2], alpha);
            visibleFaceTex++;
          }
        }
      } else if (mat === 4) {
        hairPixels++;
        const shadowBand = smoothstep((0.16 - ndotl) / 0.10);
        const napeDark = smoothstep((uy[j] - 20) / 26) * 0.42;
        const shAmt = clamp(Math.max(shadowBand * 0.84, napeDark), 0, 0.90);
        r = lerp(ha[0], haShadow[0], shAmt);
        g = lerp(ha[1], haShadow[1], shAmt);
        b = lerp(ha[2], haShadow[2], shAmt);

        const ribY = uy[j] + 40 + Math.sin(ux[j] * 0.14) * 3.5;
        const haloRibbon = smoothstep((5.5 - Math.abs(ribY)) / 2.2);
        const specStep = smoothstep((ndotl - 0.44) / 0.08) * haloRibbon;
        if (specStep > 0.05) {
          r = lerp(r, haSpec[0], specStep * 0.72);
          g = lerp(g, haSpec[1], specStep * 0.72);
          b = lerp(b, haSpec[2], specStep * 0.72);
        }
        if (lockInk) {
          r = lerp(r, inkR, 0.76);
          g = lerp(g, inkG, 0.76);
          b = lerp(b, inkB, 0.76);
        }
      } else {
        visibleEar++;
        const ex = ux[j], ey = uy[j], ez = uz[j];
        const depress = Math.exp(-((ez + 0.10) ** 2 * 8 + (ey - 0.08) ** 2 * 5.5));
        const celSh = smoothstep((0.22 - ndotl) / 0.18) * 0.55;
        r = lerp(sk[0], skShadow[0], clamp(celSh + depress * 0.42, 0, 0.85));
        g = lerp(sk[1], skShadow[1], clamp(celSh + depress * 0.42, 0, 0.85));
        b = lerp(sk[2], skShadow[2], clamp(celSh + depress * 0.42, 0, 0.85));
        const fold = Math.abs(Math.sqrt((ez + 0.06) ** 2 * 1.35 + (ey - 0.04) ** 2) - 0.46);
        if (fold < 0.05 && Math.abs(ex) > 0.30 && !(ez > 0.08 && ey > 0.06)) {
          r = lerp(r, inkR, 0.42);
          g = lerp(g, inkG, 0.42);
          b = lerp(b, inkB, 0.42);
        }
      }

      data[o] = Math.round(clamp(r, 0, 255));
      data[o + 1] = Math.round(clamp(g, 0, 255));
      data[o + 2] = Math.round(clamp(b, 0, 255));
      data[o + 3] = 255;
    }
  }

  // 6. Projected 3/4 -> Profile Oral Cavity (teeth + tongue cleanly clipped inside face silhouette)
  const project = (x, y, z) => {
    const Y = y * cp + z * sp;
    const Z = -y * sp + z * cp;
    return { x: (x * cy + Z * sy - x0) * S, y: (Y - y0) * S, z: -x * sy + Z * cy };
  };
  let mouthPixels = 0, teethPixels = 0, tonguePixels = 0;

  if (profileMouth > 0.001) {
    const dir = Math.sin(rawYaw) >= 0 ? 1 : -1;
    const upperY = cavityY - profileOpen * 0.42;
    const lowerY = cavityY + profileOpen * 0.50;
    const jawProject = (x, y) => {
      let z = mesh.prof.surfaceZ(x, y);
      const t = clamp((y - mesh.fMin) / (mesh.fMax - mesh.fMin), 0, 1);
      const rx = mesh.prof.rxAt(t);
      const u = clamp(x / Math.max(0.25, rx), -0.999, 0.999);
      const co0 = Math.sqrt(1 - u * u);
      const radial = Math.hypot(x / (cavityW * 1.08 + 1), (y - cavityY) / Math.max(3, open * 0.85));
      z -= 5.8 * jawAmount * smoothstep((1 - radial) * 2.5) * smoothstep((co0 - 0.3) / 0.5);
      const a = jawAngle * smoothstep((y - (cavityY - 2)) / 18) * smoothstep((co0 + 0.25) / 0.85);
      const dy = y - 20, dz = z + 14;
      return project(x, 20 + dy * Math.cos(a) + dz * Math.sin(a), -14 - dy * Math.sin(a) + dz * Math.cos(a));
    };

    const topA = jawProject(0, upperY);
    const botA = jawProject(0, lowerY);
    const tY = clamp(topA.y, 2, h - 3);
    const bY = clamp(botA.y, tY + 2, h - 3);
    const mid = (tY + bY) * 0.5;
    const rim = (y) => {
      const yy = clamp(Math.floor(y), 1, h - 2);
      for (let x = dir > 0 ? w - 1 : 0; x >= 0 && x < w; x -= dir) {
        if (id[yy * w + x] === 1) return x;
      }
      return NaN;
    };
    const ux0 = rim(tY), lx0 = rim(bY), midX = rim(mid);
    if (Number.isFinite(ux0) && Number.isFinite(lx0) && Number.isFinite(midX)) {
      const width = clamp(cavityW * 0.72, 7.2, 16.5) * S;
      const nearTarget = { x: midX - dir * width, y: mid };
      const farTarget = { x: midX - dir * 0.9 * S, y: mid };
      const topTarget = { x: ux0 - dir * 1.6 * S, y: tY };
      const bottomTarget = { x: lx0 - dir * 1.6 * S, y: bY };
      const srcNear = jawProject(-dir * cavityW, cavityY);
      const srcFar = jawProject(dir * cavityW, cavityY);
      const srcTop = jawProject(0, cavityY - profileOpen * 0.80);
      const srcBottom = jawProject(0, cavityY + profileOpen * 0.80);
      const morph = (a, b) => ({ x: lerp(a.x, b.x, profileMorph), y: lerp(a.y, b.y, profileMorph) });
      const near = morph(srcNear, nearTarget), far = morph(srcFar, farTarget);
      const top = morph(srcTop, topTarget), bottom = morph(srcBottom, bottomTarget);

      const minY = Math.max(0, Math.floor(Math.min(top.y, bottom.y, near.y, far.y) - 6 * S));
      const maxY = Math.min(h, Math.ceil(Math.max(top.y, bottom.y, near.y, far.y) + 6 * S));
      const minX = Math.max(0, Math.floor(Math.min(near.x, far.x, top.x, bottom.x) - 6 * S));
      const maxX = Math.min(w, Math.ceil(Math.max(near.x, far.x, top.x, bottom.x) + 6 * S));
      const cw = maxX - minX, ch = maxY - minY;
      if (cw > 0 && ch > 0) {
        profCtx.resetTransform();
        profCtx.clearRect(minX, minY, cw, ch);
        profCtx.lineJoin = 'round'; profCtx.lineCap = 'round';
        const shape = new Path2D();
        const tx = (far.x - near.x) * 0.24, ty = (far.y - near.y) * 0.24;
        const vx = (bottom.x - top.x) * 0.24, vy = (bottom.y - top.y) * 0.24;
        shape.moveTo(near.x, near.y);
        shape.bezierCurveTo(near.x - vx, near.y - vy, top.x - tx, top.y - ty, top.x, top.y);
        shape.bezierCurveTo(top.x + tx, top.y + ty, far.x - vx, far.y - vy, far.x, far.y);
        shape.bezierCurveTo(far.x + vx, far.y + vy, bottom.x + tx, bottom.y + ty, bottom.x, bottom.y);
        shape.bezierCurveTo(bottom.x - tx, bottom.y - ty, near.x + vx, near.y + vy, near.x, near.y);
        shape.closePath();

        profCtx.fillStyle = '#4a1b2a';
        profCtx.fill(shape);
        profCtx.save();
        profCtx.clip(shape);
        const sideW = Math.max(2 * S, Math.abs(far.x - near.x));
        const mouthH = Math.max(2 * S, Math.abs(bottom.y - top.y));
        const center = (near.x + far.x) * 0.5;
        if (v !== 'O' || open > 6.5) {
          profCtx.fillStyle = CREAM;
          profCtx.beginPath();
          profCtx.ellipse(lerp(center, top.x, 0.25 * profileMorph), top.y + mouthH * 0.14, sideW * 0.44, Math.max(S, mouthH * 0.24), 0, 0, Math.PI * 2);
          profCtx.fill();
        }
        if (open > 3.5 && v !== 'FV') {
          profCtx.fillStyle = '#e56f7c';
          profCtx.beginPath();
          profCtx.ellipse(lerp(center, bottom.x, 0.36 * profileMorph), bottom.y - mouthH * 0.18, sideW * 0.30, Math.max(S, mouthH * 0.20), 0, 0, Math.PI * 2);
          profCtx.fill();
        }
        profCtx.restore();
        profCtx.strokeStyle = INK;
        profCtx.lineWidth = Math.max(1.4, S * 1.0);
        profCtx.stroke(shape);

        const oral = profCtx.getImageData(minX, minY, cw, ch).data;
        for (let Y = minY; Y < maxY; Y++) {
          for (let X = minX; X < maxX; X++) {
            const j = Y * w + X, o = j * 4, t = ((Y - minY) * cw + X - minX) * 4;
            const a = (oral[t + 3] / 255) * profileMouth;
            if (a < 0.01 || id[j] !== 1 || co[j] < 0.05) continue;
            for (let q = 0; q < 3; q++) data[o + q] = Math.round(lerp(data[o + q], oral[t + q], a));
            data[o + 3] = 255;
            mouthPixels++;
            if (oral[t] > 225 && oral[t + 1] > 205 && oral[t + 2] > 170) teethPixels++;
            if (oral[t] > 200 && oral[t + 1] < 150 && oral[t + 2] < 160) tonguePixels++;
          }
        }
      }
    }
  }

  // 7. Curved Surface-Conforming Anime Eyes with STRICT Per-Orbit Occlusion (ZERO duplicated eyes!)
  let eyePixels = 0;
  let eyePixelsL = 0, eyePixelsR = 0;
  let duplicatedEyePixels = 0;
  const esp = face.eyeSpacing || 1.0;

  if (eyeTexture) {
    for (const side of [-1, 1]) {
      const cx = side * 22.8 * esp;
      const cy0 = 9.8;
      const orbitYaw = side * 0.45;
      const normalZ = Math.cos(rawYaw + orbitYaw) * cp;
      if (normalZ <= 0.12) continue;

      const G = 4;
      const patchVerts = [];
      const uSpan = 16.5, vTop = -24.0, vBot = 16.5;
      for (let gy = 0; gy <= G; gy++) {
        const fy = gy / G;
        const ly = cy0 + lerp(vTop, vBot, fy);
        for (let gx = 0; gx <= G; gx++) {
          const fx = gx / G;
          const lx = cx + lerp(-uSpan, uSpan, fx);
          const safeX = side < 0 ? Math.min(-2.6, lx) : Math.max(2.6, lx);
          const lz = mesh.prof.surfaceZ(safeX, ly) + 0.60;
          patchVerts.push({ ...project(safeX, ly, lz), u: lx, v: ly });
        }
      }

      for (let gy = 0; gy < G; gy++) {
        for (let gx = 0; gx < G; gx++) {
          const i0 = gy * (G + 1) + gx;
          const i1 = i0 + 1;
          const i2 = i0 + (G + 1);
          const i3 = i2 + 1;
          for (const tri of [[i0, i1, i3], [i0, i3, i2]]) {
            const a = patchVerts[tri[0]], b = patchVerts[tri[1]], d = patchVerts[tri[2]];
            const den = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
            if (Math.abs(den) < 1e-6) continue;
            const invDen = 1 / den;
            const minX = Math.max(0, Math.floor(Math.min(a.x, b.x, d.x)));
            const maxX = Math.min(w - 1, Math.ceil(Math.max(a.x, b.x, d.x)));
            const minY = Math.max(0, Math.floor(Math.min(a.y, b.y, d.y)));
            const maxY = Math.min(h - 1, Math.ceil(Math.max(a.y, b.y, d.y)));
            for (let Y = minY; Y <= maxY; Y++) {
              const row = Y * w;
              for (let X = minX; X <= maxX; X++) {
                const px = X + 0.5 - a.x, py = Y + 0.5 - a.y;
                const u = (px * (d.y - a.y) - py * (d.x - a.x)) * invDen;
                if (u < 0) continue;
                const vv = ((b.x - a.x) * py - (b.y - a.y) * px) * invDen;
                if (vv < 0 || u + vv > 1) continue;
                const A = 1 - u - vv;
                const k = row + X;
                if (id[k] !== 1) continue;
                const z = a.z * A + b.z * u + d.z * vv;
                if (z < zbuf[k] - 2.8 || z < eyeDepth[k]) continue;
                if (ux[k] * side <= 2.0 || Math.abs(ux[k] - cx) > 22.5 || Math.abs(uy[k] - cy0) > 26.5 || co[k] < 0.10) continue;

                const U = a.u * A + b.u * u + d.u * vv;
                const V = a.v * A + b.v * u + d.v * vv;
                const ix = clamp(Math.floor((U - ex0) * S), 0, ew - 1);
                const iy = clamp(Math.floor((V - ey0) * S), 0, eh - 1);
                const ti = (iy * ew + ix) * 4;
                const alpha = eyeTexture[ti + 3] / 255;
                if (alpha < 0.03) continue;

                if (eyeOwner[k] !== 0 && eyeOwner[k] !== side) duplicatedEyePixels++;
                eyeOwner[k] = side;
                eyeDepth[k] = z;
                const o = k * 4;
                for (let q = 0; q < 3; q++) data[o + q] = Math.round(lerp(data[o + q], eyeTexture[ti + q], alpha));
                data[o + 3] = 255;
                eyePixels++;
                if (side < 0) eyePixelsL++; else eyePixelsR++;
              }
            }
          }
        }
      }
    }
  }

  const litPixels = ev.sceneLighting
    ? shadeRaster(data, zbuf, id, w, h, S, ev.sceneLighting, ink, (_id, r, g, b) => Math.max(r, g, b) < 65 ? 0.04 : 0.10, params.roll || 0)
    : 0;
  if (ev.captureDepth) {
    ev.depthSurface = { x0, y0, S, w, h, zbuf, id, centerX: centerProj.x, centerY: centerProj.y, centerZ: centerProj.z, scale: sc, worldScale: scale, roll: params.roll || 0 };
  }

  if(ev.neckSurface)resolveJaw(ev.neckSurface,data,id,zbuf,{w,h,S,x0,y0,sc,scale,centerProj,skin:sk,roll:params.roll||0});
  oc.putImageData(im, 0, 0);
  c.save();
  c.translate(centerProj.x, centerProj.y);
  c.rotate(params.roll || 0);
  c.scale(sc, sc);
  c.drawImage(cv, x0, y0, W, H);
  c.restore();

  const farEyeOccluded = az > 1.25
    ? (Math.sin(rawYaw) >= 0 ? eyePixelsR === 0 : eyePixelsL === 0)
    : (az > 2.15 ? (eyePixelsL === 0 && eyePixelsR === 0) : true);

  return {
    artVersion: 'anime-v1',
    visualProfile: ANIME_VISUAL_PROFILE,
    skullAnchoredHair: true,
    hairLockCount: mesh.hairLockCount,
    hairPixels,
    litPixels,
    jawAmount,
    oralCavity: open > 1.8,
    mouthMode: projectedMouth ? 'projected' : 'uv',
    mouthPixels,
    teethPixels,
    tonguePixels,
    eyePixels,
    eyePixelsL,
    eyePixelsR,
    duplicatedEyePixels,
    farEyeOccluded,
    earSamples: visibleEar,
    textureSamples: visibleFaceTex,
    vertices: mesh.vertices.length,
    triangles: mesh.triangles.length,
    yaw: rawYaw,
    backend: 'cpu-anime3d',
    id: spec.id,
    topologyStable: true
  };
}
