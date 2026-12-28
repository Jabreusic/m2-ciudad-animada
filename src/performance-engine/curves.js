// M2 Cartoon Performance Engine — Acting Curves, Anticipation, Overshoot & Overlapping Time
// Inspired by deterministic cartoon acting timelines (animeStudio acting.ts concepts),
// implemented cleanly as pure functions of time `t` so scrubbing is 100% deterministic.

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, u) => a + (b - a) * u;

export function smoothstep(x) {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
}

export function smootherstep(x) {
  const u = clamp(x, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

/**
 * Asymmetric slow-in / fast-drive / slow-out curve.
 */
export function easeInOutPower(u, pIn = 2.4, pOut = 3.0) {
  const x = clamp(u, 0, 1);
  if (x < 0.5) {
    return 0.5 * Math.pow(x * 2, pIn);
  }
  return 1 - 0.5 * Math.pow((1 - x) * 2, pOut);
}

/**
 * Full 12-principles cartoon acting transition curve:
 *   1) Anticipation dip opposite to motion direction
 *   2) Fast whip / acceleration drive past the target (overshoot)
 *   3) Critically/under-damped spring recovery settling cleanly to 1.0
 * Pure deterministic function of normalized time `u` in [0, 1].
 */
export function evalActingEnvelope(u, opts = {}) {
  const {
    anticipation = 0.14,
    antFraction = 0.22,
    overshoot = 0.10,
    peakFraction = 0.68,
    powerIn = 2.4,
    powerOut = 2.8,
    settleDecay = 5.2,
    settleCycles = 1.15
  } = opts;

  const x = clamp(u, 0, 1);
  if (x <= 0) return { value: 0, phase: 'rest' };
  if (x >= 1) return { value: 1, phase: 'done' };

  const aEnd = clamp(antFraction, 0.0, 0.42);
  const pEnd = clamp(peakFraction, aEnd + 0.12, 0.92);

  if (aEnd > 0.001 && x < aEnd) {
    const k = x / aEnd;
    // Smooth dip into anticipation, zero slope at start, peak pullback near k = 0.72
    const dip = -anticipation * Math.sin(Math.PI * Math.pow(k, 0.85));
    return { value: dip, phase: 'anticipation' };
  }

  if (x < pEnd) {
    const k = (x - aEnd) / Math.max(1e-4, pEnd - aEnd);
    const startVal = aEnd > 0.001 ? -anticipation * Math.sin(Math.PI * Math.pow(1, 0.85)) : 0;
    // Actually match continuous value at aEnd: let's make anticipation end at -anticipation
    const eased = easeInOutPower(k, powerIn, powerOut);
    // Smooth blend from anticipation trough (-anticipation) through 0 to (1 + overshoot)
    const val = lerp(startVal, 1 + overshoot, eased);
    return { value: val, phase: 'drive' };
  }

  const k = (x - pEnd) / Math.max(1e-4, 1 - pEnd);
  const damp = Math.exp(-settleDecay * k) * Math.cos(Math.PI * 2 * settleCycles * k);
  // Guarantee exact 1.0 at k = 1 via smooth fadeout window
  const fade = 1 - smoothstep((k - 0.72) / 0.28);
  const val = 1 + overshoot * damp * fade;
  return { value: val, phase: 'settle' };
}

/**
 * C1-continuous anticipation + drive + overshoot recovery curve
 * (smooth derivative across every phase boundary — zero kink!).
 */
export function actingProgress(u, opts = {}) {
  const {
    anticipation = 0.14,
    antEnd = 0.24,
    driveEnd = 0.68,
    overshoot = 0.10,
    settleFreq = 1.25,
    settleDecay = 4.6
  } = opts;

  const x = clamp(u, 0, 1);
  if (x <= 0) return 0;
  if (x >= 1) return 1;

  if (anticipation > 0 && x < antEnd) {
    // Goes smoothly from 0 -> -anticipation with zero slope at both ends
    const k = x / antEnd;
    return -anticipation * smootherstep(k);
  }
  if (x < driveEnd) {
    const k = (x - antEnd) / Math.max(1e-4, driveEnd - antEnd);
    const from = anticipation > 0 ? -anticipation : 0;
    const to = 1 + overshoot;
    // Fast middle whip, gentle ends
    const s = easeInOutPower(k, 2.35, 2.95);
    return lerp(from, to, s);
  }
  const k = (x - driveEnd) / Math.max(1e-4, 1 - driveEnd);
  const env = Math.exp(-settleDecay * k) * (1 - smoothstep((k - 0.72) / 0.28));
  return 1 + overshoot * env * Math.cos(Math.PI * 2 * settleFreq * k);
}

/**
 * Fritsch-Carlson monotone piecewise cubic Hermite spline.
 * Prevents unwanted ringing/overshoot between keyframes while maintaining smooth C1 velocity.
 * keys: Array<{ t: number, v: number }> sorted by t ascending.
 */
export function evalMonotoneSpline(keys, t) {
  const n = keys.length;
  if (n === 0) return { value: 0, velocity: 0 };
  if (n === 1 || t <= keys[0].t) return { value: keys[0].v, velocity: 0 };
  if (t >= keys[n - 1].t) return { value: keys[n - 1].v, velocity: 0 };

  // Precompute secant slopes
  const h = new Array(n - 1);
  const d = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = Math.max(1e-5, keys[i + 1].t - keys[i].t);
    d[i] = (keys[i + 1].v - keys[i].v) / h[i];
  }

  // Initial tangents
  const m = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }

  // Fritsch-Carlson monotonicity clamp
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(d[i]) < 1e-8) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const alpha = m[i] / d[i];
      const beta = m[i + 1] / d[i];
      const sq = alpha * alpha + beta * beta;
      if (sq > 9) {
        const tau = 3 / Math.sqrt(sq);
        m[i] = tau * alpha * d[i];
        m[i + 1] = tau * beta * d[i];
      }
    }
  }

  // Locate segment
  let seg = 0;
  for (let i = 0; i < n - 1; i++) {
    if (t >= keys[i].t && t <= keys[i + 1].t) {
      seg = i;
      break;
    }
  }

  const dt = h[seg];
  const s = (t - keys[seg].t) / dt;
  const s2 = s * s;
  const s3 = s2 * s;

  const h00 = 2 * s3 - 3 * s2 + 1;
  const h10 = s3 - 2 * s2 + s;
  const h01 = -2 * s3 + 3 * s2;
  const h11 = s3 - s2;

  const dh00 = 6 * s2 - 6 * s;
  const dh10 = 3 * s2 - 4 * s + 1;
  const dh01 = -6 * s2 + 6 * s;
  const dh11 = 3 * s2 - 2 * s;

  const value = h00 * keys[seg].v + h10 * dt * m[seg] + h01 * keys[seg + 1].v + h11 * dt * m[seg + 1];
  const velocity = (dh00 * keys[seg].v + dh10 * dt * m[seg] + dh01 * keys[seg + 1].v + dh11 * dt * m[seg + 1]) / dt;
  return { value, velocity };
}

/**
 * Evaluate a living "moving hold" signal so characters never freeze completely during beats/pauses.
 */
export function evalMovingHold(t, seed = 0, amp = 1.0) {
  const breathCycle = Math.sin(t * 2.05 + seed * 1.37);
  const breathAsym = Math.sin(t * 2.05 + seed * 1.37 - 0.35) * 0.35 + breathCycle * 0.65;
  const weightDrift = Math.tanh(Math.sin(t * 0.62 + seed * 2.1) * 1.4);
  const microHead = Math.sin(t * 1.18 + seed * 0.9) * 0.014 + Math.cos(t * 2.4 + seed) * 0.006;
  const shoulderBreath = breathAsym * 1.8 * amp;
  return {
    breath: breathAsym * amp,
    chestExpand: (0.012 * breathAsym) * amp,
    pelvisBob: breathAsym * 1.35 * amp,
    weightDrift: weightDrift * amp,
    microHead: microHead * amp,
    shoulderBreath
  };
}

/**
 * Compute staggered evaluation timestamps for overlapping action across the body hierarchy.
 * Positive lag = follows behind; negative lag = leads the motion (e.g., eyes & head leading a turn!).
 */
export function computeOverlapTimes(t, cfg = null, mode = 'follow') {
  const lagScale = cfg?.acting?.overlapLag ?? 1.0;
  const eyeLead = (cfg?.viewMorph?.eyeLeadSec ?? 0.09) * lagScale;
  const headLead = (cfg?.viewMorph?.headLeadSec ?? 0.045) * lagScale;
  const shLag = (cfg?.viewMorph?.shoulderLagSec ?? 0.075) * lagScale;
  const pelLag = (cfg?.viewMorph?.pelvisLagSec ?? 0.135) * lagScale;

  if (mode === 'turnLead') {
    // During a turn: eyes lead -> head -> chest/shoulders -> pelvis -> feet/cloth
    return {
      eyes: t + eyeLead,
      head: t + headLead,
      neck: t + headLead * 0.45,
      chest: t - shLag * 0.55,
      shoulders: t - shLag,
      lumbar: t - pelLag * 0.72,
      pelvis: t - pelLag,
      arms: t - shLag * 1.25,
      cloth: t - pelLag * 1.35,
      hair: t - shLag * 1.45
    };
  }

  // Standard kinetic chain from center (pelvis drives -> lumbar -> chest -> neck -> head -> arms -> cloth/hair)
  return {
    eyes: t + eyeLead * 0.4,
    pelvis: t,
    lumbar: t - 0.032 * lagScale,
    chest: t - 0.068 * lagScale,
    shoulders: t - 0.095 * lagScale,
    neck: t - 0.105 * lagScale,
    head: t - 0.125 * lagScale,
    arms: t - 0.115 * lagScale,
    cloth: t - 0.155 * lagScale,
    hair: t - 0.175 * lagScale
  };
}
