import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { props as storyProps } from '../src/story.js';
import { v3CastPresets } from '../src/character-v3.js';
import { createUnifiedActorRenderer, unsupportedUnifiedReason, UNIFIED_RIG_ID } from '../src/animation-lab/rig3d/unified-renderer.js';
import { resolvePropArchetype, PROP_ARCHETYPES } from '../src/animation-lab/rig3d/prop-archetypes.js';
import { createBodyRig3D, solveBodyRig3D, renderBodyRig3D, ankleForSole } from '../src/animation-lab/rig3d/body-rig.js';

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
    fill: noop, stroke: noop, clip: noop, translate: noop, rotate: noop, scale: noop, transform: noop, setTransform: noop,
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

test('Fase 2: los 114 props de producción se clasifican en los 6 arquetipos 3D y son aceptados bajo anatomyVersion v1', () => {
  const allPropIds = Object.keys(storyProps);
  assert.ok(allPropIds.length >= 114, `Expected >=114 props, got ${allPropIds.length}`);
  const seenArchetypes = new Set();
  for (const id of allPropIds) {
    assert.equal(unsupportedUnifiedReason({ action: 'idle', prop: id }, { outfit: 'polo' }, UNIFIED_OPT_IN), null, `prop ${id} rejected`);
    if (id !== 'none') {
      const info = resolvePropArchetype(id);
      assert.ok(info && PROP_ARCHETYPES[info.archetype], `prop ${id} invalid archetype`);
      seenArchetypes.add(info.archetype);
    }
  }
  assert.equal(seenArchetypes.size, 6, 'All 6 archetypes must be covered');
  // Legacy config=null still rejects non-glass props
  assert.ok(unsupportedUnifiedReason({ action: 'idle', prop: 'guitar' }, { outfit: 'polo' }, null));
  assert.ok(unsupportedUnifiedReason({ action: 'idle', silhouetteOnly: true }, { outfit: 'polo' }, null));
});

test('Fase 2: los 6 arquetipos 3D + playGuitar evalúan deterministamente sin NaN ni error de suela', () => {
  const joan = actorById('joan');
  const render = createUnifiedActorRenderer(joan, 0);
  const ctx = mockCtx();
  const sampleProps = ['cup', 'torch', 'gun', 'wallet', 'keys', 'umbrella', 'mic', 'apple', 'guitar', 'briefcase', 'book', 'rose'];

  for (const propId of sampleProps) {
    const act = propId === 'guitar' ? 'playGuitar' : 'idle';
    const pose = { action: act, upperAction: act, prop: propId, relYaw: 0.35, elapsed: 0.5, cueElapsed: 0.5, cueDuration: 3 };
    const r1 = render(ctx, 0.75, pose, UNIFIED_OPT_IN);
    render(ctx, 2.2, { ...pose, elapsed: 2.0 }, UNIFIED_OPT_IN);
    const r2 = render(ctx, 0.75, pose, UNIFIED_OPT_IN);
    assert.equal(r1.used, true);
    assert.equal(r1.heldProps.generic, propId, `generic prop ${propId} must attach`);
    assert.deepEqual(r1.pelvis, r2.pelvis, `${propId} deterministic pelvis`);
    assert.ok((r1.telemetry.soleGroundError ?? 0) < 0.05, `${propId} sole err`);
    assert.ok((r1.telemetry.maxArmLenErr ?? 0) < 1e-3, `${propId} arm len err`);
  }
});

test('Fase 2: headwear (cap/horns/headband/beret/bandana/headset/bow/propeller), eyewear, tail, accesorios y silhouetteOnly en 360°', () => {
  const ctx = mockCtx();
  const configs = [
    { ...v3CastPresets.diablo, outfit: 'coat', headwear: 'horns', anatomy: { ...v3CastPresets.diablo.anatomy, tail: 'devil' } },
    { ...actorById('joan'), headwear: 'cap', eyewear: 'sunglasses', accessory: 'backpack' },
    { ...actorById('lia'), headwear: 'headset', eyewear: 'glasses', accessory: 'scarf' },
    { ...actorById('alex'), headwear: 'beret', eyewear: 'round', accessory: 'tie' },
    { ...actorById('ciwa'), headwear: 'bandana', accessory: 'watch' },
    { ...actorById('yeya'), headwear: 'bow', accessory: 'chain' },
    { ...actorById('chris'), headwear: 'propeller', accessory: 'bowtie' },
    { ...actorById('japosai'), headwear: 'headband', silhouetteOnly: true }
  ];
  for (const spec of configs) {
    assert.equal(unsupportedUnifiedReason({ action: 'idle', silhouetteOnly: !!spec.silhouetteOnly }, spec, UNIFIED_OPT_IN), null);
    const rig = createBodyRig3D(spec, 0);
    const s = rig.skel, g0 = ankleForSole(s, 0);
    for (const yaw of [0, 0.75, Math.PI / 2, 2.35, Math.PI]) {
      const solved = solveBodyRig3D(rig, {
        baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1 / 24 },
        bodyYaw: yaw, groundedFeet: [true, true],
        leftFootTarget: [-s.footSpread, g0.lift, 0], rightFootTarget: [s.footSpread, g0.lift, 0]
      }, { originX: 160, originY: 480, scale: 1, perspective: 0.00015 });
      renderBodyRig3D(ctx, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true, silhouetteOnly: !!spec.silhouetteOnly });
      assert.ok((solved.telemetry.soleGroundError ?? 0) < 1e-3);
      if (spec.anatomy?.tail && spec.anatomy.tail !== 'none') {
        assert.ok(solved.fragments.some((f) => f.id === 'tail'), 'tail fragment must be depth-sorted');
      }
      if (spec.accessory === 'backpack') {
        assert.ok(solved.fragments.some((f) => f.id === 'backpack'), 'backpack fragment must be depth-sorted');
      }
    }
  }
});
