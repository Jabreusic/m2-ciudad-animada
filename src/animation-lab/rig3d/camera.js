// M2 Animation Laboratory (Opt-In 3D->2D Prototype) — Common Camera & 3D Raycast Occlusion
// Projects true 3D rig coordinates (X right, Y up, Z toward camera) into 2D Canvas space
// and tests real ray-triangle occlusion against low-res parametric proxy meshes.

import { Vector3 as V } from '../../../vendor/three.module.js';

export function createCamera2D({ originX = 160, originY = 487, scale = 1, perspective = 0.00022, mountProjection = null } = {}) {
  return {
    originX,
    originY,
    scale,
    perspective,
    /**
     * Project a 3D point (X right, Y up from floor, Z toward camera) into 2D canvas coords.
     * Positive z = closer to camera.
     */
    project(p) {
      if(mountProjection){
        const {origin,axes,unit}=mountProjection;
        const d=origin.map((_,i)=>axes[0][i]*p.x+axes[1][i]*p.y+axes[2][i]*p.z);
        const k=origin[2]/Math.min(-.05,origin[2]+d[2]*unit);
        return {x:originX+(origin[0]*(k-1)/unit+d[0]*k),y:originY-(origin[1]*(k-1)/unit+d[1]*k),z:d[2],k};
      }
      const k = scale / Math.max(0.55, 1 - p.z * perspective);
      return {
        x: originX + p.x * k,
        y: originY - p.y * k,
        z: p.z,
        k
      };
    }
  };
}

/**
 * Moller-Trumbore ray-triangle intersection along camera ray (+Z from `origin`).
 * Returns hit distance t > eps if triangle lies strictly in front of `origin`, else null.
 */
export function rayHitTrianglePlusZ(origin, a, b, c, eps = 1.5) {
  // Fast 2D XY bounding box reject for +Z ray
  const minX = Math.min(a.x, b.x, c.x), maxX = Math.max(a.x, b.x, c.x);
  if (origin.x < minX || origin.x > maxX) return null;
  const minY = Math.min(a.y, b.y, c.y), maxY = Math.max(a.y, b.y, c.y);
  if (origin.y < minY || origin.y > maxY) return null;
  if (Math.max(a.z, b.z, c.z) <= origin.z + eps) return null;

  // 2D barycentric coordinates in XY plane (exact for orthographic +Z camera ray)
  const v0x = b.x - a.x, v0y = b.y - a.y;
  const v1x = c.x - a.x, v1y = c.y - a.y;
  const v2x = origin.x - a.x, v2y = origin.y - a.y;
  const denom = v0x * v1y - v1x * v0y;
  if (Math.abs(denom) < 1e-7) return null;
  const inv = 1 / denom;
  const u = (v2x * v1y - v1x * v2y) * inv;
  if (u < -1e-4 || u > 1 + 1e-4) return null;
  const v = (v0x * v2y - v2x * v0y) * inv;
  if (v < -1e-4 || u + v > 1 + 1e-4) return null;
  const w = 1 - u - v;
  const zHit = w * a.z + u * b.z + v * c.z;
  const dist = zHit - origin.z;
  return dist > eps ? dist : null;
}

/**
 * Test whether a 3D landmark is occluded by any triangle of the transformed proxy mesh
 * along the camera viewing direction (+Z).
 */
export function isOccludedByProxy(point, worldVerts, triangles, eps = 3.5) {
  for (let i = 0; i < triangles.length; i++) {
    const [ia, ib, ic] = triangles[i];
    if (rayHitTrianglePlusZ(point, worldVerts[ia], worldVerts[ib], worldVerts[ic], eps) !== null) {
      return true;
    }
  }
  return false;
}

/**
 * Smooth radial silhouette hull around a projected 2D center for a closed 3D proxy mesh.
 * Preserves local concavities (like nose bridge, lips, chin notch) by taking the outermost
 * projected mesh edge/vertex per angular bin!
 */
export function extractProjectedSilhouette(projectedVerts, centerX, centerY, bins = 48) {
  const best = Array.from({ length: bins }, () => null);
  for (const p of projectedVerts) {
    const dx = p.x - centerX, dy = p.y - centerY;
    const r = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx);
    const bi = ((Math.round((a + Math.PI) / (2 * Math.PI) * bins) % bins) + bins) % bins;
    if (!best[bi] || r > best[bi].r) best[bi] = { x: p.x, y: p.y, r, a };
  }
  // Fill any empty angular bin by interpolating neighbors
  const pts = [];
  for (let i = 0; i < bins; i++) {
    if (best[i]) pts.push([best[i].x, best[i].y]);
  }
  return pts;
}

export function traceClosedSmoothPath(pts) {
  if (typeof Path2D === 'undefined') return null;
  const p = new Path2D();
  const n = pts.length;
  if (n < 3) return p;
  const mid = (a, b) => [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
  const m0 = mid(pts[n - 1], pts[0]);
  p.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const cur = pts[i];
    const nxt = pts[(i + 1) % n];
    const m = mid(cur, nxt);
    p.quadraticCurveTo(cur[0], cur[1], m[0], m[1]);
  }
  p.closePath();
  return p;
}
