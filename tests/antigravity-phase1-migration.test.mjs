import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createUnifiedActorRenderer, unsupportedUnifiedReason, UNIFIED_RIG_ID } from '../src/animation-lab/rig3d/unified-renderer.js';
import { createBodyRig3D, solveBodyRig3D, renderBodyRig3D, ankleForSole } from '../src/animation-lab/rig3d/body-rig.js';
import { buildSkinnedGarments } from '../src/animation-lab/rig3d/garment-skin.js';

const cap03 = JSON.parse(fs.readFileSync('demos/animation-lab/cap03.json', 'utf8'));
const actorById = (id) => cap03.characters.find((c) => c.id === id);

const UNIFIED_OPT_IN = {
  enabled: true,
  engine: UNIFIED_RIG_ID,
  baseVersion: 'v2',
  skinVersion: 'v3',
  motionVersion: 'v3',
  wardrobeVersion: 'v4',
  garmentVersion: 'mesh2',
  anatomyVersion: 'v1',
  naturalActing: true
};

if (typeof globalThis.Path2D === 'undefined') {
  globalThis.Path2D = class Path2D {
    moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} arc() {} ellipse() {} rect() {} roundRect() {} closePath() {}
  };
}
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement: () => ({ width: 320, height: 540, getContext: () => mockCtx() }) };
}

function mockCtx() {
  const noop = () => {};
  return {
    save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    quadraticCurveTo: noop, bezierCurveTo: noop, arc: noop, ellipse: noop, rect: noop, roundRect: noop,
    fill: noop, stroke: noop, clip: noop, translate: noop, rotate: noop, scale: noop, setTransform: noop,
    setLineDash: noop, fillRect: noop, clearRect: noop, fillText: noop, strokeText: noop,
    drawImage: noop, putImageData: noop,
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    measureText: (s) => ({ width: String(s).length * 7 }),
    globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineJoin: 'round', lineCap: 'round'
  };
}

const FASE1_ACTIONS = [
  'phone', 'readPhone', 'typePhone', 'laugh', 'bellyLaugh', 'celebrate',
  'facepalm', 'panic', 'drink', 'eat', 'hug', 'clap', 'slowClap',
  'whisper', 'interrupt', 'dramaticGasp', 'serveFood', 'openDrawer'
];
const REFINED_ACTIONS = ['carry', 'doubleTake', 'eyebrowRaise', 'standUp'];

test('Fase 1: 0% fallback legacy en cap03.json, celular-de-ciwa.json y memoria-cero-episodio-1 bajo opt-in', () => {
  const episodes = [
    'demos/animation-lab/cap03.json',
    'demos/celular-de-ciwa.json',
    'demos/memoria-cero-episodio-1/episodio-final.json'
  ];
  for (const epPath of episodes) {
    const ep = JSON.parse(fs.readFileSync(epPath, 'utf8'));
    const chars = ep.characters || [];
    for (const cue of ep.captions || []) {
      for (let i = 0; i < chars.length; i++) {
        const spec = chars[i];
        const pose = {
          action: (cue.actions && cue.actions[i]) || 'idle',
          upperAction: (cue.upperActions && cue.upperActions[i]) || null,
          prop: (cue.props && cue.props[i]) || 'none'
        };
        const reason = unsupportedUnifiedReason(pose, spec, UNIFIED_OPT_IN);
        assert.equal(reason, null, `${epPath} cue ${cue.id || '?'} actor ${spec.id} (${pose.action}/${pose.prop}/${spec.outfit}): ${reason}`);
      }
    }
  }
  // Backward compatibility: legacy config=null still rejects Fase 1 additions
  assert.ok(unsupportedUnifiedReason({ action: 'typePhone', prop: 'phone' }, { outfit: 'polo' }, null));
  assert.ok(unsupportedUnifiedReason({ action: 'hug' }, { outfit: 'coat' }, null));
});

test('Fase 1: las 18 acciones nuevas + 4 refinadas son deterministas, sin NaN, sin colapsos ni penetración', () => {
  const joan = actorById('joan');
  const render = createUnifiedActorRenderer(joan, 0);
  const ctx = mockCtx();

  for (const act of [...FASE1_ACTIONS, ...REFINED_ACTIONS]) {
    const poseA = { action: act, upperAction: act, expression: 'neutral', relYaw: 0.32, elapsed: 0.65, cueElapsed: 0.65, cueDuration: 3.0 };
    const r1 = render(ctx, 0.85, poseA, UNIFIED_OPT_IN);
    // Jump ahead then scrub back to verify determinism
    render(ctx, 2.35, { ...poseA, elapsed: 2.1, cueElapsed: 2.1 }, UNIFIED_OPT_IN);
    const r2 = render(ctx, 0.85, poseA, UNIFIED_OPT_IN);

    assert.equal(r1.used, true, `${act} must run unified`);
    assert.deepEqual(r1.pelvis, r2.pelvis, `${act} pelvis must be deterministic on scrub`);
    assert.deepEqual(r1.handTargets, r2.handTargets, `${act} hands must be deterministic on scrub`);
    for (const v of r1.pelvis) assert.ok(Number.isFinite(v), `${act} finite pelvis`);
    assert.ok((r1.telemetry.soleGroundError ?? 0) < 0.05, `${act} sole ground error: ${r1.telemetry.soleGroundError}`);
    assert.ok((r1.telemetry.maxArmLenErr ?? 0) < 1e-3, `${act} arm len error: ${r1.telemetry.maxArmLenErr}`);

    if (act === 'phone' || act === 'readPhone' || act === 'typePhone') {
      assert.equal(r1.heldProps.phone, true, `${act} auto-holds phone`);
    }
    if (act === 'serveFood') {
      assert.equal(r1.heldProps.plate, true, `serveFood auto-holds plate`);
    }
    if (act === 'clap' || act === 'slowClap') {
      const lx = r1.handTargets.left[0], rx = r1.handTargets.right[0];
      assert.ok(Math.abs(rx - lx) >= 14, `${act} palms must not interpenetrate (dx=${Math.abs(rx - lx)})`);
    }
    if (act === 'facepalm') {
      const zMax = Math.max(r1.handTargets.left[2], r1.handTargets.right[2]);
      assert.ok(zMax >= 30, `facepalm hand must stay in front of forehead (z=${zMax})`);
    }
  }
});

test('Fase 1: calzado articulado (sneakers, boots, formal, sandals) mantiene suela exacta en todos los ángulos y apoyos', () => {
  const base = actorById('joan');
  const ctx = mockCtx();
  for (const shoes of ['sneakers', 'boots', 'formal', 'sandals']) {
    const rig = createBodyRig3D({ ...base, shoes }, 0);
    const s = rig.skel;
    for (const yaw of [0, 0.65, Math.PI / 2, Math.PI]) {
      for (const roll of [-0.18, 0, 0.24]) {
        const g = ankleForSole(s, roll);
        const solved = solveBodyRig3D(rig, {
          baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1 / 24 },
          bodyYaw: yaw, groundedFeet: [true, true],
          leftFootRoll: roll, rightFootRoll: 0,
          leftFootTarget: [-s.footSpread, g.lift, g.pivot],
          rightFootTarget: [s.footSpread, ankleForSole(s, 0).lift, 0]
        }, { originX: 160, originY: 480, scale: 1, perspective: 0.00015 });
        renderBodyRig3D(ctx, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true });
        assert.ok((solved.telemetry.soleGroundError ?? 0) < 1e-3, `${shoes} yaw=${yaw} roll=${roll} sole err=${solved.telemetry.soleGroundError}`);
      }
    }
  }
});

test('Fase 1: ropa mesh2 de episodios (doctor, coat, trench, hoodie, jacket) sin colapsos en pie/sentado/agachado + Ciwa shorts intacto', () => {
  const lia = actorById('lia');
  const ciwa = actorById('ciwa');
  for (const outfit of ['doctor', 'coat', 'trench', 'hoodie', 'jacket']) {
    const rig = createBodyRig3D({ ...lia, outfit, bottom: 'pants' }, 0);
    const s = rig.skel, g0 = ankleForSole(s, 0);
    for (const [label, extra] of [
      ['stand', { pelvisOffset: [0, 8, 0], seatWeight: 0 }],
      ['sit', { pelvisOffset: [0, 10 - s.legSpan * 0.46, -11], seatWeight: 1, leftFootTarget: [-s.footSpread, g0.lift, 66], rightFootTarget: [s.footSpread, g0.lift, 66] }],
      ['crouch', { pelvisOffset: [0, 10 - s.legSpan * 0.49, -15], seatWeight: 1, pelvisTilt: 0.18, lumbarPitch: 0.22, leftFootTarget: [-s.footSpread, g0.lift, 58], rightFootTarget: [s.footSpread, g0.lift, 48] }]
    ]) {
      const solved = solveBodyRig3D(rig, {
        baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1 / 24 },
        bodyYaw: 0.45, groundedFeet: [true, true],
        leftFootTarget: [-s.footSpread, g0.lift, 0], rightFootTarget: [s.footSpread, g0.lift, 0],
        ...extra
      }, { originX: 160, originY: 480, scale: 1, perspective: 0.00015 });
      const gm = buildSkinnedGarments(solved);
      assert.equal(gm.stats.shirt.collapsed, 0, `${outfit}/${label} top collapsed`);
      assert.equal(gm.stats.lower.collapsed, 0, `${outfit}/${label} lower collapsed`);
      assert.ok(gm.stats.shirt.minAreaRatio >= 0.12, `${outfit}/${label} top minAreaRatio=${gm.stats.shirt.minAreaRatio}`);
      assert.ok(gm.stats.lower.minAreaRatio >= 0.12, `${outfit}/${label} lower minAreaRatio=${gm.stats.lower.minAreaRatio}`);
      assert.ok(gm.stats.shirt.maxWeightError < 1e-6, `${outfit}/${label} weight norm`);
    }
  }
  // Verify Ciwa shorts contract (131v / 224t / 0 collapsed) untouched
  const cRig = createBodyRig3D(ciwa, 1), cs = cRig.skel, cg0 = ankleForSole(cs, 0);
  const cSolved = solveBodyRig3D(cRig, {
    baseV2: true, wardrobeV4: true, garmentMesh: true, anatomy: { dt: 1 / 24 },
    bodyYaw: 0.4, groundedFeet: [true, true],
    leftFootTarget: [-cs.footSpread, cg0.lift, 0], rightFootTarget: [cs.footSpread, cg0.lift, 0]
  }, { originX: 160, originY: 480, scale: 1, perspective: 0.00015 });
  const cgm = buildSkinnedGarments(cSolved);
  assert.equal(cgm.stats.shorts.vertices, 131);
  assert.equal(cgm.stats.shorts.triangles, 224);
  assert.equal(cgm.stats.shorts.collapsed, 0);
});
