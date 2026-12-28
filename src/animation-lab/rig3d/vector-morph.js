// M2 Animation Laboratory — Homologated SVG/Path2D Vector Contour Parser & Landmark Morpher
// Parses approved V3 path strings (M, L, H, V, Q, C, Z) from character-face.js, locates
// canonical anatomical silhouette landmarks, resamples each inter-landmark span into equal
// counts, and smoothly interpolates between contiguous V3 views with identical topology.

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;

/**
 * Parse a simple absolute SVG path string (M, L, H, V, Q, C, Z) into a dense polyline.
 */
export function parseSvgPathToPolyline(d, samplesPerCurve = 12) {
  const tokens = d.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g);
  if (!tokens) return [];
  const pts = [];
  let i = 0, cmd = '', cx = 0, cy = 0, sx = 0, sy = 0;
  const num = () => parseFloat(tokens[i++]);
  const push = (x, y) => {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(x - last[0], y - last[1]) > 1e-4) pts.push([x, y]);
  };

  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === 'M') {
      cx = num(); cy = num(); sx = cx; sy = cy;
      push(cx, cy);
      cmd = 'L';
    } else if (cmd === 'L') {
      cx = num(); cy = num(); push(cx, cy);
    } else if (cmd === 'H') {
      cx = num(); push(cx, cy);
    } else if (cmd === 'V') {
      cy = num(); push(cx, cy);
    } else if (cmd === 'Q') {
      const x1 = num(), y1 = num(), x2 = num(), y2 = num();
      const x0 = cx, y0 = cy;
      for (let k = 1; k <= samplesPerCurve; k++) {
        const t = k / samplesPerCurve, it = 1 - t;
        push(it * it * x0 + 2 * it * t * x1 + t * t * x2, it * it * y0 + 2 * it * t * y1 + t * t * y2);
      }
      cx = x2; cy = y2;
    } else if (cmd === 'C') {
      const x1 = num(), y1 = num(), x2 = num(), y2 = num(), x3 = num(), y3 = num();
      const x0 = cx, y0 = cy;
      for (let k = 1; k <= samplesPerCurve; k++) {
        const t = k / samplesPerCurve, it = 1 - t;
        push(
          it * it * it * x0 + 3 * it * it * t * x1 + 3 * it * t * t * x2 + t * t * t * x3,
          it * it * it * y0 + 3 * it * it * t * y1 + 3 * it * t * t * y2 + t * t * t * y3
        );
      }
      cx = x3; cy = y3;
    } else if (cmd === 'Z' || cmd === 'z') {
      if (Math.hypot(sx - cx, sy - cy) > 1e-3) push(sx, sy);
      cx = sx; cy = sy;
      break;
    } else {
      break;
    }
  }
  // Remove duplicate closing point if identical to start
  if (pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-3) {
    pts.pop();
  }
  return pts;
}

/**
 * Ensure closed polygon runs clockwise in screen space (positive signed area in canvas +Y down).
 */
function ensureClockwise(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    area += (b[0] - a[0]) * (b[1] + a[1]);
  }
  // In canvas (+Y down), clockwise yields negative shoelace sum (b.x-a.x)*(b.y+a.y)
  return area > 0 ? [...pts].reverse() : pts;
}

/**
 * Resample a closed polyline clockwise between 4 canonical anatomical contour landmarks:
 *   0: Top crown center (min Y)
 *   1: Front face apex (max X — front cheek in 3/4, nose tip in profile!)
 *   2: Chin bottom center (max Y)
 *   3: Back of head/jaw apex (min X)
 * Produces an exact `4 * spanSamples` homologated closed contour with guaranteed anatomical
 * correspondence between V3 front/3/4, profile, back-3/4, and back paths!
 */
export function homologateClosedContour(d, spanSamples = 16) {
  const raw = ensureClockwise(parseSvgPathToPolyline(d, 14));
  const n = raw.length;
  if (n < 8) return raw;

  // Locate the 4 cardinal anatomical landmarks in clockwise order
  let iTop = 0;
  for (let i = 1; i < n; i++) if (raw[i][1] < raw[iTop][1]) iTop = i;
  // Rotate array so index 0 is Top Crown
  const ring = [...raw.slice(iTop), ...raw.slice(0, iTop)];

  let iFront = Math.floor(n * 0.25), maxX = -Infinity;
  for (let i = 1; i < Math.floor(n * 0.6); i++) {
    if (ring[i][0] > maxX) { maxX = ring[i][0]; iFront = i; }
  }
  let iChin = Math.floor(n * 0.5), maxY = -Infinity;
  for (let i = iFront + 1; i < Math.floor(n * 0.85); i++) {
    if (ring[i][1] > maxY) { maxY = ring[i][1]; iChin = i; }
  }
  let iBack = Math.floor(n * 0.75), minX = Infinity;
  for (let i = iChin + 1; i < n; i++) {
    if (ring[i][0] < minX) { minX = ring[i][0]; iBack = i; }
  }

  const anchors = [0, iFront, iChin, iBack, n];
  const out = [];

  for (let s = 0; s < 4; s++) {
    const startIdx = anchors[s], endIdx = anchors[s + 1];
    const seg = [];
    for (let k = startIdx; k <= endIdx; k++) seg.push(ring[k % n]);
    // Compute cumulative arc length along this anatomical span
    const cum = [0];
    for (let k = 1; k < seg.length; k++) {
      cum.push(cum[k - 1] + Math.hypot(seg[k][0] - seg[k - 1][0], seg[k][1] - seg[k - 1][1]));
    }
    const total = cum[cum.length - 1] || 1;
    for (let j = 0; j < spanSamples; j++) {
      const target = (j / spanSamples) * total;
      let idx = 0;
      while (idx < cum.length - 2 && cum[idx + 1] < target) idx++;
      const spanLen = cum[idx + 1] - cum[idx] || 1;
      const f = clamp((target - cum[idx]) / spanLen, 0, 1);
      out.push([
        lerp(seg[idx][0], seg[idx + 1][0], f),
        lerp(seg[idx][1], seg[idx + 1][1], f)
      ]);
    }
  }
  return out;
}

/**
 * Interpolate two homologated contours of identical length by weight u in [0, 1].
 */
export function morphContours(a, b, u) {
  const w = clamp(u, 0, 1);
  if (w <= 1e-4) return a;
  if (w >= 1 - 1e-4) return b;
  const n = Math.min(a.length, b.length);
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = [lerp(a[i][0], b[i][0], w), lerp(a[i][1], b[i][1], w)];
  }
  return out;
}

/**
 * Convert a homologated contour to a crisp closed Path2D (preserving sharp nose/lip corners cleanly).
 */
export function contourToPath2D(pts) {
  if (typeof Path2D === 'undefined') return null;
  const p = new Path2D();
  if (!pts.length) return p;
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  p.closePath();
  return p;
}
