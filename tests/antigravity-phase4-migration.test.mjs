import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { outfits as storyOutfits, bottoms as storyBottoms } from '../src/story.js';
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
if (typeof globalThis.DOMMatrix === 'undefined') {
  globalThis.DOMMatrix = class DOMMatrix {
    constructor() { this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0; }
    translate() { return this; } scale() { return this; } rotate() { return this; } multiply() { return this; }
    transformPoint(p) { return p || { x: 0, y: 0 }; }
  };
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
if (typeof globalThis.document === 'undefined') {
  globalThis.document = { createElement: () => ({ width: 320, height: 540, getContext: () => mockCtx() }) };
}

test('Fase 4: los 31/31 tops y 5/5 bottoms de producción son aceptados bajo mesh2 y sin colapsos en pie/sentado/agachado', () => {
  const lia = actorById('lia');
  const allOutfits = Object.keys(storyOutfits);
  const allBottoms = Object.keys(storyBottoms);
  assert.equal(allOutfits.length, 31);
  assert.equal(allBottoms.length, 5);

  const ctx = mockCtx();
  // Verify every single outfit (31/31)
  for (const outfit of allOutfits) {
    assert.equal(unsupportedUnifiedReason({ action: 'idle' }, { outfit }, UNIFIED_OPT_IN), null, `outfit ${outfit} rejected`);
    const spec = { ...lia, outfit, bottom: outfit === 'dress' || outfit === 'gown' ? 'skirt' : 'pants' };
    const rig = createBodyRig3D(spec, 0), s = rig.skel, g0 = ankleForSole(s, 0);
    for (const [label, extra] of [
      ['stand', { pelvisOffset: [0, 8, 0], seatWeight: 0 }],
      ['sit', { pelvisOffset: [0, 10 - s.legSpan * 0.46, -11], seatWeight: 1, leftFootTarget: [-s.footSpread, g0.lift, 66], rightFootTarget: [s.footSpread, g0.lift, 66] }]
    ]) {
      const solved = solveBodyRig3D(rig, {
        baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1 / 24 },
        bodyYaw: 0.42, groundedFeet: [true, true],
        leftFootTarget: [-s.footSpread, g0.lift, 0], rightFootTarget: [s.footSpread, g0.lift, 0],
        ...extra
      }, { originX: 160, originY: 480, scale: 1, perspective: 0.00015 });
      const gm = buildSkinnedGarments(solved);
      assert.equal(gm.stats.shirt.collapsed, 0, `${outfit}/${label} top collapsed`);
      assert.ok(gm.stats.shirt.minAreaRatio >= 0.12, `${outfit}/${label} top minR=${gm.stats.shirt.minAreaRatio}`);
      assert.equal(gm.stats.lower.collapsed, 0, `${outfit}/${label} lower collapsed`);
      renderBodyRig3D(ctx, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true });
      if (['superhero', 'cloak', 'gothic'].includes(outfit)) {
        assert.ok(solved.fragments.some((f) => f.id === 'cape'), `${outfit} must include depth-sorted cape`);
      }
    }
  }

  // Verify skirts (skirt & longSkirt) in standing, sitting, and crouching (0 collapses, minAreaRatio >= 0.12)
  for (const bottom of ['skirt', 'longSkirt']) {
    const rig = createBodyRig3D({ ...lia, outfit: 'polo', bottom }, 0), s = rig.skel, g0 = ankleForSole(s, 0);
    for (const [label, extra] of [
      ['stand', { pelvisOffset: [0, 8, 0], seatWeight: 0 }],
      ['sit', { pelvisOffset: [0, 10 - s.legSpan * 0.46, -11], seatWeight: 1, leftFootTarget: [-s.footSpread, g0.lift, 66], rightFootTarget: [s.footSpread, g0.lift, 66] }],
      ['crouch', { pelvisOffset: [0, 10 - s.legSpan * 0.49, -15], seatWeight: 1, pelvisTilt: 0.18, lumbarPitch: 0.22, leftFootTarget: [-s.footSpread, g0.lift, 58], rightFootTarget: [s.footSpread, g0.lift, 48] }]
    ]) {
      const solved = solveBodyRig3D(rig, {
        baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1 / 24 },
        bodyYaw: 0.5, groundedFeet: [true, true],
        leftFootTarget: [-s.footSpread, g0.lift, 0], rightFootTarget: [s.footSpread, g0.lift, 0],
        ...extra
      }, { originX: 160, originY: 480, scale: 1, perspective: 0.00015 });
      const gm = buildSkinnedGarments(solved);
      assert.equal(gm.isSkirt, true);
      assert.equal(gm.stats.skirt.collapsed, 0, `${bottom}/${label} collapsed`);
      assert.ok(gm.stats.skirt.minAreaRatio >= 0.12, `${bottom}/${label} minR=${gm.stats.skirt.minAreaRatio}`);
    }
  }
});

test('Fase 4: handover genérico y eventos de mundo (give, pickup, drop, useDoor, open, close, store, retrieve, switchHand) funcionan deterministamente', () => {
  const joan = actorById('joan');
  const render = createUnifiedActorRenderer(joan, 0);
  const ctx = mockCtx();

  assert.equal(unsupportedUnifiedReason({ action: 'idle', handover: true, prop: 'keys' }, joan, UNIFIED_OPT_IN), null);
  // Legacy config=null still rejects unmanaged handover
  assert.ok(unsupportedUnifiedReason({ action: 'idle', handover: true }, { outfit: 'polo' }, null));

  const interactions = ['give', 'pickup', 'drop', 'useDoor', 'open', 'close', 'store', 'retrieve', 'switchHand'];
  for (const wi of interactions) {
    const pose = { action: 'idle', prop: wi === 'useDoor' ? 'none' : 'wallet', worldInteraction: wi, handover: wi === 'give' ? { phase: 0.65, hand: 'right' } : false, relYaw: 0.35, elapsed: 0.45 };
    const r1 = render(ctx, 0.45, pose, UNIFIED_OPT_IN);
    render(ctx, 2.0, { ...pose, elapsed: 1.8 }, UNIFIED_OPT_IN);
    const r2 = render(ctx, 0.45, pose, UNIFIED_OPT_IN);
    assert.equal(r1.used, true);
    assert.deepEqual(r1.handTargets, r2.handTargets, `${wi} deterministic hands`);
    assert.ok((r1.telemetry.maxArmLenErr ?? 0) < 1e-3, `${wi} arm len err`);
  }
});
