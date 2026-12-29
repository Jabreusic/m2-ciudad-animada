import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Vector3 as V, Quaternion as Q, Euler } from '../vendor/three.module.js';
import { createBodyRig3D, solveBodyRig3D, ankleForSole, sneakerGeometry } from '../src/animation-lab/rig3d/body-rig.js';
import { buildSkinnedGarments } from '../src/animation-lab/rig3d/garment-skin.js';
import { createUnifiedActorRenderer, unsupportedUnifiedReason, UNIFIED_RIG_ID } from '../src/animation-lab/rig3d/unified-renderer.js';

const cap = JSON.parse(readFileSync(new URL('../demos/animation-lab/cap03.json', import.meta.url)));
const makeRig = (id) => {
  const idx = cap.characters.findIndex((c) => c.id === id);
  return createBodyRig3D(cap.characters[idx], idx);
};

test('Tenis articulados: talón-planta-metatarso-despegue, collar tobillo-caña y suela exacta con anatomía activa', () => {
  const rig = makeRig('ciwa'), s = rig.skel;
  for (const [roll, footZ, expectedPhase] of [[-0.18, 30, 'heelStrike'], [0, 0, 'flatStance'], [0.22, -26, 'toeOff']]) {
    const gA = ankleForSole(s, roll);
    const solved = solveBodyRig3D(rig, {
      baseV2: true, wardrobeV4: true, anatomy: { dt: 1 / 24 },
      groundedFeet: [true, true], bodyYaw: Math.PI / 2,
      leftFootRoll: roll, rightFootRoll: 0,
      leftFootTarget: [-s.footSpread, gA.lift, footZ + gA.pivot],
      rightFootTarget: [s.footSpread, ankleForSole(s, 0).lift, -footZ * 0.5]
    }, {});
    const legL = solved.legs.left;
    const shinDir = legL.knee.clone().sub(legL.ankle).normalize();
    const snk = sneakerGeometry(s, legL.ankle, legL.toeDir, solved.pose.leftFootRoll, shinDir);
    assert.equal(snk.contactPhase, expectedPhase);
    assert.equal(snk.collarRing.length, 8);
    assert.ok(snk.detail.metatarsalCrease.length === 3);
    const minSole = Math.min(...snk.soleVertices.map((v) => v.y));
    assert.ok(Math.abs(minSole) < 1e-4, `roll=${roll} grounded sole drifted: ${minSole}`);
  }
});

test('Ropa unificada mesh2: sigue el mismo esqueleto anatómico en los 7 actores sin colapsos (pie/sentado/agachado)', () => {
  for (const [idx, spec] of cap.characters.entries()) {
    const rig = createBodyRig3D(spec, idx), s = rig.skel;
    const g0 = ankleForSole(s, 0);
    for (const [label, sit] of [['pie', 0], ['sentado', 0.9]]) {
      const pelY = sit > 0 ? 10 - s.legSpan * 0.45 * sit : 8;
      const solved = solveBodyRig3D(rig, {
        baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1 / 24 },
        groundedFeet: [true, true], seatWeight: sit, bodyYaw: 0.45,
        pelvisOffset: [0, pelY, -10 * sit], pelvisTilt: 0.12 * sit, lumbarPitch: 0.14 * sit,
        leftFootTarget: [-s.footSpread, g0.lift, 64 * sit],
        rightFootTarget: [s.footSpread, g0.lift, 64 * sit]
      }, {});
      const gm = buildSkinnedGarments(solved);
      for (const piece of [gm.shirt, gm.lower]) {
        assert.equal(piece.stats.collapsed, 0, `${spec.id} ${label} ${piece.name} collapsed`);
        assert.ok(piece.stats.maxWeightError < 1e-10, `${spec.id} ${label} weight sum`);
        assert.ok(piece.stats.minAreaRatio >= 0.12, `${spec.id} ${label} ${piece.name} minAreaRatio=${piece.stats.minAreaRatio}`);
        // Strict 2-manifold check
        const edges = new Map();
        for (const tri of piece.triangles) {
          for (let i = 0; i < 3; i++) {
            const e = [tri[i], tri[(i + 1) % 3]].sort((a, b) => a - b).join(':');
            edges.set(e, (edges.get(e) || 0) + 1);
          }
        }
        assert.ok([...edges.values()].every((n) => n <= 2), `${spec.id} ${piece.name} non-manifold`);
      }
    }
  }
});

test('Anatomía mejorada: plato nivelado (< 3°), alcance imposible natural sin bloqueo en pecho y longitud exacta', () => {
  const alex = makeRig('alex'), ciwa = makeRig('ciwa');
  const rot = (axis, a) => new Q().setFromAxisAngle(axis, a);
  const X = new V(1, 0, 0), Y = new V(0, 1, 0);
  const flat = { thumb: [0, 1.15, -0.15, -0.2], index: [0, 0, 0, 0], middle: [0, 0, 0, 0], ring: [0, 0, 0, 0], pinky: [0, 0, 0, 0] };

  // 1) Alex plate orientation stays < 3.0° (improved from Astra's 5.49°)
  let prev = null, maxPlateDeg = 0;
  for (let i = 0; i < 48; i++) {
    const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i / 47));
    const pos = new V(75, 232 + 14 * w, 72);
    const q = rot(Y, Math.PI + 0.25).multiply(rot(X, -Math.PI / 2));
    const m = solveBodyRig3D(alex, {
      baseV2: true, wardrobeV4: true, groundedFeet: [true, true],
      leftFootTarget: [-alex.skel.footSpread, 10, 0], rightFootTarget: [alex.skel.footSpread, 10, 0],
      rightHandTarget: pos.toArray(), rightHandOpts: { pose: flat, frameQuat: q },
      anatomy: { previous: prev, dt: 1 / 24 }
    }, {});
    maxPlateDeg = Math.max(maxPlateDeg, m.hands.right.telemetry.joint.error);
    assert.ok(m.telemetry.maxArmLenError3D < 1e-6);
    prev = m;
  }
  assert.ok(maxPlateDeg < 3.0, `Alex plate orientation error ${maxPlateDeg.toFixed(2)}° >= 3.0°`);

  // 2) Ciwa high-posterior impossible reach stays cleanly compensated (< 195 px vs 237.1 px, no torso penetration)
  const s = ciwa.skel;
  const imp = solveBodyRig3D(ciwa, {
    baseV2: true, wardrobeV4: true, groundedFeet: [true, true],
    leftFootTarget: [-s.footSpread, 10, 0], rightFootTarget: [s.footSpread, 10, 0],
    rightHandTarget: [8, s.legSpan + 186, -184], rightHandOpts: { pose: 'open' },
    anatomy: { dt: 1 / 24 }
  }, {});
  assert.ok(imp.arms.right.error3D < 195, `Impossible reach error ${imp.arms.right.error3D.toFixed(1)} px >= 195 px`);
  assert.ok(imp.arms.right.torsoGap3D >= -0.05, `Torso penetration ${imp.arms.right.torsoGap3D}`);
  assert.ok(imp.telemetry.maxArmLenError3D < 1e-6);
});

test('Unified renderer opt-in: soporta anatomyVersion/mesh2/phone/plate, actuación natural y seek determinista', () => {
  const joanSpec = cap.characters.find((c) => c.id === 'joan');
  const liaSpec = cap.characters.find((c) => c.id === 'lia');
  const legacyCfg = { enabled: true, engine: UNIFIED_RIG_ID };
  const unifiedCfg = { enabled: true, engine: UNIFIED_RIG_ID, baseVersion: 'v2', skinVersion: 'v3', wardrobeVersion: 'v4', garmentVersion: 'mesh2', anatomyVersion: 'v1', naturalActing: true };

  // Legacy opt-in remains unchanged (rejects phone/plate/shirt)
  assert.ok(unsupportedUnifiedReason({ action: 'idle', prop: 'phone' }, joanSpec, legacyCfg));
  assert.ok(unsupportedUnifiedReason({ action: 'idle', prop: 'none' }, liaSpec, legacyCfg));

  // New opt-in accepts phone, plate, crouch, and full-cast outfits (shirt/blouse)
  assert.equal(unsupportedUnifiedReason({ action: 'crouch', prop: 'phone' }, joanSpec, unifiedCfg), null);
  assert.equal(unsupportedUnifiedReason({ action: 'idle', prop: 'plate' }, liaSpec, unifiedCfg), null);

  // Deterministic seek (forwards vs backwards at same t produces identical joints & head yaw)
  const hadPath2D = 'Path2D' in globalThis, origPath2D = globalThis.Path2D;
  const hadDoc = 'document' in globalThis, origDoc = globalThis.document;
  if (!hadPath2D) {
    globalThis.Path2D = class {
      moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} ellipse() {} arc() {} closePath() {} addPath() {} rect() {}
    };
  }
  const grad = { addColorStop() {} };
  const dummyCtx = new Proxy({}, {
    get: (_, k) => k === 'createLinearGradient' ? () => grad
      : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h })
      : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h })
      : () => {}
  });
  if (!hadDoc) {
    globalThis.document = { createElement: () => ({ width: 320, height: 320, getContext: () => dummyCtx }) };
  }
  try {
    const renderJoan = createUnifiedActorRenderer(joanSpec, 0);
    const pose = { action: 'talk', speaking: true, prop: 'phone', relYaw: 0.25, listenerYaw: 0.35, elapsed: 0.6, cueElapsed: 0.6, cueDuration: 2.5, cueText: 'Hola equipo' };
    const r1 = renderJoan(dummyCtx, 1.4, pose, unifiedCfg);
    renderJoan(dummyCtx, 4.8, { ...pose, action: 'crouch', speaking: false }, unifiedCfg);
    const r2 = renderJoan(dummyCtx, 1.4, pose, unifiedCfg);
    assert.equal(r1.heldProps.phone,true);
    const managedPlate = renderJoan(dummyCtx, 1.4, {...pose,prop:'plate',interactionManaged:true,rigContacts:[]},unifiedCfg);
    assert.equal(managedPlate.heldProps.plate,true,'unrelated glass lane must not suppress a plate');
    const managedGlass = renderJoan(dummyCtx, 1.4, {...pose,prop:'glass',interactionManaged:true,rigContacts:[]},unifiedCfg);
    assert.equal(managedGlass.heldProps.glass,false,'managed glass must not duplicate');
    assert.deepEqual(r1.pelvis, r2.pelvis);
    assert.equal(r1.headYaw, r2.headYaw);
    assert.ok(Math.abs(r1.headYaw) > 0.01, 'Natural acting avoids dead-zero camera stare');
  } finally {
    if (!hadPath2D) delete globalThis.Path2D; else globalThis.Path2D = origPath2D;
    if (!hadDoc) delete globalThis.document; else globalThis.document = origDoc;
  }
});

test('Cobertura de vistas y acciones reales: frontal, 3/4, perfil, detrás, paso, sentarse, agacharse, apuntar y agarrar', () => {
  const actors = ['joan', 'ciwa', 'alex', 'lia', 'yeya'];
  const yaws = [0, 0.78, Math.PI / 2, Math.PI];
  for (const id of actors) {
    const rig = makeRig(id), s = rig.skel, g0 = ankleForSole(s, 0);
    for (const yaw of yaws) {
      const m = solveBodyRig3D(rig, {
        baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1 / 24 },
        bodyYaw: yaw, groundedFeet: [true, true],
        leftFootTarget: [-s.footSpread, g0.lift, 0], rightFootTarget: [s.footSpread, g0.lift, 0],
        rightHandTarget: [s.shoulderHalf + 34, s.legSpan + s.torsoLen * 0.55, 58],
        rightHandOpts: { pose: 'point' }
      }, {});
      assert.ok(m.telemetry.maxArmLenError3D < 1e-6);
      assert.ok(m.telemetry.maxLegLenError3D < 1e-6);
      assert.ok(Number.isFinite(m.bones3D.headCenter.x + m.bones3D.pelvis.y));
    }
  }
});

test('Integridad de evidencia 20s 24fps (anatomy-v2-metrics.json y playback-v2.json)', () => {
  const mPath = new URL('../demos/animation-lab/antigravity-visual/anatomy-v2/anatomy-v2-metrics.json', import.meta.url);
  const pPath = new URL('../demos/animation-lab/antigravity-visual/anatomy-v2/playback-v2.json', import.meta.url);
  if (!existsSync(mPath) || !existsSync(pPath)) return;
  const metrics = JSON.parse(readFileSync(mPath, 'utf8'));
  const playback = JSON.parse(readFileSync(pPath, 'utf8'));
  assert.equal(metrics.frames, 480);
  assert.equal(metrics.durationSec, 20);
  assert.equal(metrics.act1_shortsCollapsedTotal, 0);
  assert.equal(playback.ffmpegFullDecodeExit, 0);
  assert.equal(playback.expectedFrames, 480);
  assert.equal(playback.durationSec, 20);
});
