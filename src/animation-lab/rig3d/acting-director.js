// M2 Animation Laboratory — Reusable JSON-Driven Acting Direction Engine
// Decouples sitcom performance direction (intent, target, focus, emotion, energy, gesture,
// anticipation, pause/weightShift, gaze/blink, keyPoses, propConstraint) from any specific episode,
// driven by per-character acting profiles and smooth deterministic curves with stable-pose fallback.

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const between = (t, a, b) => ease((t - a) / Math.max(1e-5, b - a));

export function sampleCurve(t, keys) {
  if (!keys || !keys.length) return 0;
  let v = keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    v += (keys[i][1] - keys[i - 1][1]) * between(t, keys[i - 1][0], keys[i][0]);
  }
  return v;
}

/**
 * Signed acting impulse with anticipation dip, peak accent, secondary recoil, and long settle.
 */
export function actingBeatImpulse(t, center, width = 1, anticipation = 0.25) {
  const dip = -clamp(anticipation, 0.05, 0.45);
  return sampleCurve((t - center) / Math.max(0.15, width), [
    [-0.42, 0],
    [-0.20, dip],
    [0.00, 1.0],
    [0.27, 0.53],
    [0.51, 0.63],
    [0.94, 0]
  ]);
}

// Reusable sitcom intent presets (body energy, gesture openness, head pitch/gaze bias, stance weight)
export const ACTING_INTENTS = {
  protestar: { energy: 0.92, open: 0.88, lean: -0.05, gazeFocus: 0.85, down: 0.06, gesture: 'open',   anticipation: 0.28 },
  disimular: { energy: 0.58, open: 0.34, lean:  0.02, gazeFocus: 0.35, down: 0.25, gesture: 'shrug',  anticipation: 0.22 },
  escuchar:  { energy: 0.42, open: 0.24, lean:  0.01, gazeFocus: 0.72, down: 0.08, gesture: 'neutral',anticipation: 0.18 },
  calmar:    { energy: 0.68, open: 0.58, lean: -0.02, gazeFocus: 0.80, down: 0.04, gesture: 'calm',   anticipation: 0.22 },
  persuadir: { energy: 0.82, open: 0.78, lean: -0.04, gazeFocus: 0.90, down: 0.02, gesture: 'open',   anticipation: 0.26 },
  ofrecer:   { energy: 0.72, open: 0.52, lean: -0.03, gazeFocus: 0.85, down: 0.12, gesture: 'glass',  anticipation: 0.24 },
  aceptar:   { energy: 0.66, open: 0.48, lean: -0.02, gazeFocus: 0.82, down: 0.10, gesture: 'glass',  anticipation: 0.20 },
  rechazar:  { energy: 0.78, open: 0.64, lean:  0.05, gazeFocus: 0.65, down: -0.05,gesture: 'calm',   anticipation: 0.28 },
  observar:  { energy: 0.46, open: 0.18, lean:  0.01, gazeFocus: 0.92, down: 0.18, gesture: 'neutral',anticipation: 0.16 },
  presumir:  { energy: 0.84, open: 0.72, lean:  0.04, gazeFocus: 0.75, down: -0.10,gesture: 'point',  anticipation: 0.25 },
  servir:    { energy: 0.60, open: 0.45, lean: -0.01, gazeFocus: 0.70, down: 0.14, gesture: 'plate',  anticipation: 0.20 },
  revisar:   { energy: 0.62, open: 0.22, lean: -0.02, gazeFocus: 0.40, down: 0.92, gesture: 'phone',  anticipation: 0.22 },
  neutro:    { energy: 0.28, open: 0.08, lean:  0.00, gazeFocus: 0.50, down: 0.05, gesture: 'neutral',anticipation: 0.15 }
};

// Per-character acting personality profiles (all 7 cast actors + safe fallback for unknown IDs)
export const CHARACTER_PROFILES = {
  joan:    { energyMul: 1.08, gestureScale: 1.05, weightScale: 8.0, breathPhase: 0.0, breathRate: 1.91, blinkInterval: 2.45, headLead: 0.07, headLag: 0.105, stanceDrop: 4.2, dominantSide: -1 },
  ciwa:    { energyMul: 0.96, gestureScale: 0.86, weightScale: 6.2, breathPhase: 1.4, breathRate: 2.02, blinkInterval: 2.38, headLead: 0.07, headLag: 0.105, stanceDrop: 4.5, dominantSide:  1 },
  alex:    { energyMul: 0.88, gestureScale: 0.92, weightScale: 7.4, breathPhase: 2.7, breathRate: 1.78, blinkInterval: 2.55, headLead: 0.07, headLag: 0.105, stanceDrop: 4.0, dominantSide:  1 },
  japosai: { energyMul: 1.04, gestureScale: 1.00, weightScale: 8.6, breathPhase: 0.8, breathRate: 1.72, blinkInterval: 2.65, headLead: 0.08, headLag: 0.12,  stanceDrop: 4.6, dominantSide: -1 },
  chris:   { energyMul: 0.94, gestureScale: 0.94, weightScale: 7.2, breathPhase: 2.1, breathRate: 1.86, blinkInterval: 2.50, headLead: 0.07, headLag: 0.10,  stanceDrop: 3.8, dominantSide:  1 },
  lia:     { energyMul: 0.92, gestureScale: 0.90, weightScale: 6.4, breathPhase: 3.3, breathRate: 1.98, blinkInterval: 2.30, headLead: 0.06, headLag: 0.095, stanceDrop: 3.6, dominantSide:  1 },
  yeya:    { energyMul: 0.90, gestureScale: 0.95, weightScale: 6.8, breathPhase: 4.2, breathRate: 1.68, blinkInterval: 2.70, headLead: 0.08, headLag: 0.115, stanceDrop: 4.4, dominantSide: -1 }
};

export function resolveActorProfile(idOrSpec) {
  const id = typeof idOrSpec === 'string' ? idOrSpec : (idOrSpec?.id || 'default');
  if (CHARACTER_PROFILES[id]) return CHARACTER_PROFILES[id];
  // Deterministic per-character personality for custom cast IDs so characters never animate as clones
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  const f = (shift) => (((h >>> shift) & 255) / 255);
  return {
    energyMul: 0.84 + f(0) * 0.24,
    gestureScale: 0.84 + f(5) * 0.22,
    weightScale: 6.2 + f(10) * 2.2,
    breathPhase: f(15) * Math.PI * 2,
    breathRate: 1.66 + f(20) * 0.42,
    blinkInterval: 2.35 + f(3) * 0.55,
    headLead: 0.065 + f(8) * 0.02,
    headLag: 0.095 + f(13) * 0.025,
    stanceDrop: 3.6 + f(18) * 1.0,
    dominantSide: (h & 1) ? 1 : -1
  };
}

/**
 * Validate a declarative acting script JSON object. Throws descriptive errors on invalid structure.
 */
export function validateActingScript(script) {
  if (!script || typeof script !== 'object') throw new Error('Guion de actuación inválido');
  if (!script.scene || typeof script.scene !== 'string') throw new Error('Falta identificador "scene"');
  if (!Array.isArray(script.actors) || !script.actors.length) throw new Error('El guion requiere al menos un actor');
  if (!Array.isArray(script.beats)) throw new Error('El guion requiere un arreglo "beats"');
  const actorSet = new Set(script.actors);
  const seen = new Set();
  for (const b of script.beats) {
    if (!b.id || seen.has(b.id)) throw new Error('Beat sin id único: ' + b?.id);
    seen.add(b.id);
    if (!actorSet.has(b.actor)) throw new Error(`Actor "${b.actor}" en beat "${b.id}" no está en actors`);
    if (b.target && b.target === b.actor) throw new Error(`Auto-objetivo inválido en beat "${b.id}"`);
    if (!(b.end > b.start)) throw new Error(`Intervalo inválido en beat "${b.id}"`);
    if (b.intent && !ACTING_INTENTS[b.intent]) throw new Error(`Intención desconocida "${b.intent}" en beat "${b.id}"`);
    if (b.energy != null && (b.energy < 0 || b.energy > 1.5)) throw new Error(`Energía fuera de rango en beat "${b.id}"`);
  }
  return true;
}

/**
 * Create a deterministic, scrub-safe acting director from any valid JSON acting script.
 * Supports arbitrary casts, props, reusable intents, keyPoses, gaze/blinks, AND automatic fallback
 * to a grounded, breathing, attentive stable pose whenever no beat specifies an actor's state!
 */
export function createActingDirector(script) {
  validateActingScript(script);
  const byActor = new Map();
  for (const id of script.actors) byActor.set(id, []);
  for (const beat of script.beats) {
    byActor.get(beat.actor)?.push(beat);
  }
  const channels = script.channels || {};
  const explicitAccents = script.accents || {};
  const explicitBlinks = script.blinks || {};

  function evalActorAccents(id, at) {
    // 1. Explicit accent track (if provided by a fine-tuned script like Cap 3 adapter)
    if (explicitAccents[id]) {
      return explicitAccents[id].reduce((sum, [c, w, width = 1, ant = 0.25]) =>
        sum + w * actingBeatImpulse(at, c, width, ant), 0);
    }
    // 2. Synthesize organic anticipation/accent/settle impulses automatically from declarative beats!
    const beats = byActor.get(id) || [];
    let sum = 0;
    for (const beat of beats) {
      const intentDef = ACTING_INTENTS[beat.intent || 'neutro'] || ACTING_INTENTS.neutro;
      const energy = (beat.energy ?? intentDef.energy) * resolveActorProfile(id).energyMul;
      const ant = beat.anticipation ?? intentDef.anticipation ?? 0.25;
      const span = beat.end - beat.start;
      const pause = clamp(beat.pause ?? 0.25, 0, span * 0.4);
      const peakT = beat.start + Math.min(0.45, span * 0.28);
      const width = clamp(span * 0.55, 0.55, 1.35);
      sum += energy * actingBeatImpulse(at, peakT, width, ant);
      if (span > 2.2) {
        const midPeak = beat.start + (span - pause) * 0.68;
        sum += energy * 0.65 * actingBeatImpulse(at, midPeak, width * 0.85, ant);
      }
    }
    return clamp(sum, -1.25, 1.35);
  }

  function evalBlink(id, t) {
    const list = explicitBlinks[id];
    if (list && list.length) {
      return Math.max(0, ...list.map((at) => sampleCurve(t - at, [[-0.062, 0], [0, 1], [0.032, 1], [0.127, 0]])));
    }
    // Deterministic natural blinks + beat-declared blinkAt marks
    const prof = resolveActorProfile(id);
    const beatBlinks = (byActor.get(id) || []).flatMap((b) => b.blinkAt || []);
    const periodic = [];
    const offset = (prof.breathPhase * 0.43) % prof.blinkInterval;
    for (let bt = 0.9 + offset; bt <= (script.duration || 20) + 1; bt += prof.blinkInterval) {
      periodic.push(bt);
    }
    const all = [...beatBlinks, ...periodic];
    return Math.max(0, ...all.map((at) => sampleCurve(t - at, [[-0.062, 0], [0, 1], [0.032, 1], [0.127, 0]])));
  }

  /**
   * Evaluate deterministic acting channels for `id` at timestamp `t` (seconds).
   * Always returns finite, bounded channels even if `id` is absent from beats (stable-pose fallback!).
   */
  function evaluate(id, t) {
    const prof = resolveActorProfile(id);
    const beats = byActor.get(id) || [];
    const ch = channels[id] || null;

    const b = evalActorAccents(id, t);
    const lead = evalActorAccents(id, t + prof.headLead);
    const lag = evalActorAccents(id, t - prof.headLag);
    const blink = evalBlink(id, t);
    const breath = Math.sin(prof.breathRate * t + prof.breathPhase);

    // Find active beat (if any) and compute smooth envelope w in [0, 1]
    let activeBeat = null;
    let activeWeight = 0;
    // Eyes acquire the next partner before the ribcage follows. A listener
    // keeps part of the previous orientation while yielding the floor.
    let gaze=0,gazeY=0,gazeWeight=0,listen=0,listenSide=0,prepare=0;
    for (const beat of beats) {
      const fadeIn = Math.min(0.32, (beat.end - beat.start) * 0.28);
      const fadeOut = Math.min(0.36, (beat.end - beat.start) * 0.30);
      const w = between(t, beat.start - 0.12, beat.start + fadeIn) * (1 - between(t, beat.end - fadeOut, beat.end + 0.14));
      const def=ACTING_INTENTS[beat.intent]||ACTING_INTENTS.neutro;
      const span=beat.end-beat.start;
      const anticipation=Math.min(def.anticipation??.18,span*.26);
      const focusIn=between(t,beat.start-anticipation,beat.start+.1);
      const focusOut=1-between(t,beat.end-.07,beat.end+.25);
      const focusWeight=focusIn*focusOut;
      const other=script.actors.indexOf(beat.target),self=script.actors.indexOf(id);
      const facing=other<0?0:Math.sign(other-self);
      gaze+=focusWeight*(beat.gaze?.x??facing*(def.gazeFocus??.6));
      gazeY+=focusWeight*(beat.gaze?.y??def.down??.05);
      gazeWeight+=focusWeight;
      if(beat.intent==='escuchar'){
        const attentive=between(t,beat.start-.06,beat.start+.38)*(1-between(t,beat.end-.14,beat.end+.28));
        listen+=attentive;listenSide+=attentive*facing;
      }else{
        prepare+=(beat.energy??def.energy)*focusIn*(1-between(t,beat.start,beat.start+.26));
      }
      if (w > activeWeight) {
        activeWeight = w;
        activeBeat = beat;
      }
    }

    const intentDef = activeBeat
      ? (ACTING_INTENTS[activeBeat.intent || 'neutro'] || ACTING_INTENTS.neutro)
      : ACTING_INTENTS.neutro;
    const isFallback = activeWeight < 0.04;

    // Channel curves: use explicit fine-tuned channels when supplied, else synthesize cleanly from beats + fallback!
    let open = ch?.open ? sampleCurve(t, ch.open) : 0;
    let look = ch?.look ? sampleCurve(t, ch.look) : 0;
    let down = ch?.down ? sampleCurve(t, ch.down) : 0;
    let weight = ch?.weight ? sampleCurve(t, ch.weight) : 0;
    let gesture = activeBeat?.gesture || intentDef.gesture || 'neutral';
    let emotion = activeBeat?.emotion || 'neutral';
    let energy = activeBeat ? (activeBeat.energy ?? intentDef.energy) * activeWeight : 0.22;
    let focus = activeBeat?.focus || activeBeat?.target || null;
    let propConstraint = activeBeat?.propConstraint || null;

    if (!ch?.open) {
      for (const beat of beats) {
        const def = ACTING_INTENTS[beat.intent || 'neutro'] || ACTING_INTENTS.neutro;
        const fade = Math.min(0.30, (beat.end - beat.start) * 0.25);
        const env = between(t, beat.start, beat.start + fade) * (1 - between(t, beat.end - fade, beat.end));
        const targetOpen = (beat.open ?? def.open) * (beat.energy ?? def.energy) * prof.gestureScale;
        open = Math.max(open, env * targetOpen);
        if (beat.keyPoses && beat.keyPoses.length) {
          const kpCurve = beat.keyPoses.map((kp) => [kp.t, kp.open ?? targetOpen]);
          open = Math.max(open, env * sampleCurve(t, kpCurve));
        }
      }
      open = clamp(open, 0, 1.1);
    }

    const remaining=Math.max(0,1-gazeWeight);
    if(!ch?.look)look=gaze/Math.max(1,gazeWeight)+remaining*.12*Math.sin(.55*t+prof.breathPhase);
    if(!ch?.down)down=gazeY/Math.max(1,gazeWeight)+remaining*.04;
    if (!ch?.weight) {
      let wVal = 0.14 * Math.sin(0.65 * t + prof.breathPhase); // subtle breathing weight shift in fallback
      for (const beat of beats) {
        if (beat.weightShift != null) {
          const fade = Math.min(0.4, (beat.end - beat.start) * 0.35);
          const env = between(t, beat.start - 0.1, beat.start + fade) * (1 - between(t, beat.end - fade, beat.end + 0.25));
          wVal += beat.weightShift * env;
        }
      }
      weight = clamp(wVal, -1, 1);
    }

    return {
      b, lead, lag, open, look, down, blink, weight, breath,
      attention:1-activeWeight,
      listen:clamp(listen,0,1),listenSide:clamp(listenSide,-1,1),prepare:clamp(prepare,0,1),
      intent: activeBeat?.intent || 'neutro',
      emotion,
      energy,
      gesture,
      focus,
      target: activeBeat?.target || null,
      propConstraint,
      profile: prof,
      fallback: isFallback,
      beatId: activeBeat?.id || null
    };
  }

  return { script, evaluate, resolveActorProfile };
}

// Declarative Cap 3 compatibility script (replaces hardcoded actor branches in chapter-acting.js!)
// Preserves all Astra verified beat timings while adding lively listening/shrug gestures for Ciwa in wide shots!
export const CAP03_ACTING_SCRIPT = {
  scene: 'cap03-restaurante',
  fps: 24,
  duration: 20,
  actors: ['joan', 'ciwa', 'alex'],
  props: [
    { id: 'phone', kind: 'phone', owner: 'joan' },
    { id: 'plate', kind: 'plate', owner: 'alex' }
  ],
  accents: {
    joan: [[0.49, 0.65], [1.58, 0.53], [2.64, 1], [3.34, 0.7], [4.36, -0.5], [6.38, -0.48], [7.22, 1], [8.28, 0.82], [9.32, 1], [10.08, 0.62], [11.73, -0.55], [13.61, 1], [14.66, 0.68], [15.68, 0.88], [17.22, -0.46], [19.86, 1]],
    ciwa: [[0.72, 0.23], [2.87, -0.55], [4.14, 1], [5.35, 0.72], [6.35, 0.55], [7.42, -0.6], [9.4, 0.37], [11.23, 0.29], [13.77, -0.34], [16.78, 0.98], [17.82, 0.55], [18.92, 0.86]],
    alex: [[1.4, 0.28], [3.12, -0.34], [4.41, 0.36], [7.39, -0.44], [9.66, 0.47], [10.86, 0.78], [11.9, 0.96], [12.82, 0.6], [14.13, 0.46], [15.2, 0.74], [17.3, 0.36], [19.23, -0.22]]
  },
  blinks: {
    joan: [1.96, 3.97, 6.59, 8.95, 10.68, 13.05, 16.05, 18.82],
    ciwa: [1.75, 3.59, 5.88, 7.08, 10.13, 12.92, 16.15, 18.29],
    alex: [2.36, 5.83, 8.65, 10.34, 12.47, 14.48, 16.76, 19.26]
  },
  channels: {
    joan: {
      open: [[0, 0], [2, 0.04], [2.55, 0.65], [3.32, 0.36], [3.7, 0], [6.5, 0], [7.38, 0.91], [7.92, 0.56], [8.55, 0.85], [9.17, 0.47], [9.70, 1], [10.83, 0], [12.94, 0], [13.64, 0.86], [14.25, 0.4], [14.74, 0.93], [15.82, 0.59], [16.39, 0]],
      look: [[0, -0.6], [0.65, 0.05], [1.1, 0], [2.05, 0], [2.38, -1], [3.78, -0.8], [4.6, 0.8], [6.67, 0.9], [7.13, -1], [9.58, -0.5], [10.44, 0.4], [12.8, 1], [13.58, 0.76], [15.65, 0.17], [16.43, 0.9], [19.75, 0.56]],
      down: [[0, 0.1], [0.67, 1], [1.94, 0.97], [2.36, 0.06], [3.7, 0], [4.36, 0.57], [6.65, 0.52], [7.13, 0.23], [10.5, 0.02], [16.28, 0.11], [17.06, 0.62]],
      weight: [[0, -0.45], [2.6, 0.8], [4.32, -0.28], [6.61, 0.42], [7.4, -0.98], [9.88, 0.56], [11.2, -0.4], [13.56, 0.99], [15.78, 0.24], [18, -0.43]]
    },
    ciwa: {
      // Lively dissembling/defensive listening openness in wide shots (fixes frozen Ciwa statue!)
      open: [[0, 0.06], [1.8, 0.14], [2.7, 0.34], [3.5, 0.16], [3.8, 0], [6.6, 0], [7.35, 0.44], [8.3, 0.24], [9.35, 0.48], [10.4, 0.18], [11.5, 0.30], [12.7, 0.14], [16.1, 0]],
      look: [[0, 0.5], [3.52, 0.6], [4, 0.05], [4.47, 0.88], [5, 0.03], [6.23, 0.82], [8, 0.48], [10.67, 0.94], [13, 0.37], [16.23, 0.02], [17.28, 0.81], [18.29, 0.05], [19.25, 0.92]],
      down: [[0, -0.42], [3.7, -0.4], [4.19, 0.08], [4.85, 0.98], [5.6, 0.92], [6.11, -0.22], [6.9, -0.51], [16.1, -0.3], [16.68, 1], [17.36, 0.74], [17.86, -0.12], [18.27, 0.69], [19.25, -0.42]],
      weight: [[0, -0.29], [3.6, -0.48], [4.29, 0.87], [6.63, 0.25], [7.47, -0.76], [12, 0.14], [16.9, 0.89], [19.87, -0.26]]
    },
    alex: {
      open: [[0, 0], [10.36, 0], [10.96, 0.66], [12.72, 0.66], [13.36, 0], [20, 0]],
      look: [[0, 0.5], [3.78, 0.3], [4.2, 0.92], [6.81, 0.7], [7.5, 0.28], [10.38, 0.52], [11.15, -0.82], [12.83, -0.4], [14, 0.36], [14.82, 0.05], [16.4, 0.8]],
      down: [[0, 0.17], [10, 0.12], [10.64, 0.01], [12.78, 0.04], [14.3, 0.12], [14.88, 1], [15.6, 0.77], [16.22, 0.16]],
      weight: [[0, 0.3], [7.7, -0.3], [10.98, 0.58], [13, 0.07], [15.29, 0.94], [16.52, -0.49]]
    }
  },
  beats: [
    { id: 'c3_joan_reservas', actor: 'joan', target: 'ciwa', focus: 'phone', start: 0.0, end: 3.7, intent: 'revisar', emotion: 'anxious', energy: 0.82, gesture: 'open', propConstraint: { prop: 'phone', action: 'hold' } },
    { id: 'c3_ciwa_escucha1', actor: 'ciwa', target: 'joan', focus: 'joan', start: 0.2, end: 3.7, intent: 'disimular', emotion: 'happy', energy: 0.55, gesture: 'shrug' },
    { id: 'c3_ciwa_confirma', actor: 'ciwa', target: 'joan', focus: 'phone', start: 3.78, end: 6.7, intent: 'presumir', emotion: 'happy', energy: 0.88, gesture: 'phone', propConstraint: { prop: 'phone', action: 'tap' } },
    { id: 'c3_joan_protesta', actor: 'joan', target: 'ciwa', focus: 'ciwa', start: 6.65, end: 10.6, intent: 'protestar', emotion: 'angry', energy: 0.96, gesture: 'open' },
    { id: 'c3_ciwa_defensa', actor: 'ciwa', target: 'joan', focus: 'joan', start: 6.8, end: 10.6, intent: 'disimular', emotion: 'surprised', energy: 0.62, gesture: 'calm' },
    { id: 'c3_alex_calma', actor: 'alex', target: 'joan', focus: 'joan', start: 10.36, end: 13.36, intent: 'calmar', emotion: 'happy', energy: 0.78, gesture: 'calm', propConstraint: { prop: 'plate', action: 'serve' } },
    { id: 'c3_ciwa_mira_alex', actor: 'ciwa', target: 'alex', focus: 'alex', start: 10.6, end: 13.2, intent: 'escuchar', emotion: 'happy', energy: 0.48, gesture: 'shrug' },
    { id: 'c3_joan_turno', actor: 'joan', target: 'alex', focus: 'alex', start: 13.0, end: 16.32, intent: 'protestar', emotion: 'angry', energy: 0.94, gesture: 'point' },
    { id: 'c3_alex_suelta', actor: 'alex', target: 'joan', focus: 'plate', start: 14.26, end: 15.92, intent: 'servir', emotion: 'neutral', energy: 0.65, gesture: 'plate', propConstraint: { prop: 'plate', action: 'release', releaseAt: 15.3256 } },
    { id: 'c3_ciwa_flyer', actor: 'ciwa', target: 'joan', focus: 'phone', start: 16.32, end: 20.0, intent: 'presumir', emotion: 'happy', energy: 0.90, gesture: 'phone', propConstraint: { prop: 'phone', action: 'tap' } }
  ]
};

export const cap03Director = createActingDirector(CAP03_ACTING_SCRIPT);
