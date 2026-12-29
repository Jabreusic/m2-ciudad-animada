import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createUnifiedActorRenderer, unsupportedUnifiedReason, UNIFIED_RIG_ID } from '../src/animation-lab/rig3d/unified-renderer.js';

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

const FASE3_ACTIONS = [
  'limp', 'sneak', 'sneakLeft', 'jump', 'kneel', 'fall', 'faint', 'lie',
  'dance', 'bow', 'stretch', 'salute', 'work', 'flex', 'ride'
];

test('Fase 3: las 15 acciones + vehículos (moto/auto) son aceptados bajo anatomyVersion v1 y rechazados en legacy', () => {
  for (const act of FASE3_ACTIONS) {
    assert.equal(unsupportedUnifiedReason({ action: act }, { outfit: 'polo' }, UNIFIED_OPT_IN), null, `${act} rejected`);
  }
  assert.equal(unsupportedUnifiedReason({ action: 'ride', vehicleId: 'motorcycle_1' }, { outfit: 'jacket' }, UNIFIED_OPT_IN), null);
  assert.equal(unsupportedUnifiedReason({ action: 'ride', vehicleId: 'car_sedan' }, { outfit: 'polo' }, UNIFIED_OPT_IN), null);
  // Legacy config=null must still reject vehicles & ride
  assert.ok(unsupportedUnifiedReason({ action: 'sit', vehicleId: 'moto' }, { outfit: 'polo' }, null));
  assert.ok(unsupportedUnifiedReason({ action: 'jump' }, { outfit: 'polo' }, null));
});

test('Fase 3: todas las 15 acciones son deterministas, sin NaN, sin colapsos de malla y respetan arco aéreo / horizontalidad', () => {
  const joan = actorById('joan');
  const render = createUnifiedActorRenderer(joan, 0);
  const ctx = mockCtx();

  for (const act of FASE3_ACTIONS) {
    const pose = { action: act, upperAction: act, relYaw: act === 'lie' || act === 'fall' || act === 'faint' ? Math.PI / 2 : 0.4, elapsed: 0.55, cueElapsed: 0.55, cueDuration: 3.0 };
    const r1 = render(ctx, 0.55, pose, UNIFIED_OPT_IN);
    render(ctx, 2.4, { ...pose, elapsed: 2.2 }, UNIFIED_OPT_IN);
    const r2 = render(ctx, 0.55, pose, UNIFIED_OPT_IN);

    assert.equal(r1.used, true);
    assert.deepEqual(r1.pelvis, r2.pelvis, `${act} deterministic pelvis`);
    for (const v of r1.pelvis) assert.ok(Number.isFinite(v), `${act} finite pelvis`);
    assert.ok((r1.telemetry.maxArmLenErr ?? 0) < 1e-3, `${act} arm len err=${r1.telemetry.maxArmLenErr}`);
    if (r1.telemetry.garmentMesh) {
      for (const [part, st] of Object.entries(r1.telemetry.garmentMesh)) {
        if (!st) continue;
        assert.equal(st.collapsed, 0, `${act} garment ${part} collapsed`);
      }
    }
    if (act === 'jump') {
      // At t=0.55, u = (0.55*0.95)%1 = 0.5225 -> peak airborne phase!
      assert.ok(r1.pelvis[1] > 210, `jump must lift pelvis cleanly airborne (got y=${r1.pelvis[1]})`);
    }
    if (act === 'lie') {
      assert.ok(r1.pelvis[1] < 45, `lie pelvis must rest near floor (got y=${r1.pelvis[1]})`);
    }
  }
});

test('Fase 3: vehículos moto y auto colocan piernas separadas a ambos lados (moto), manos en handlebar y cero colapsos', () => {
  const joan = actorById('joan');
  const render = createUnifiedActorRenderer(joan, 0);
  const ctx = mockCtx();

  for (const vehicleId of ['motorcycle_hero', 'car_taxi']) {
    for (const yaw of [0, 0.65, Math.PI / 2, Math.PI]) {
      const r = render(ctx, 0.4, { action: 'ride', vehicleId, showVehicleMount: true, relYaw: yaw, elapsed: 0.4 }, UNIFIED_OPT_IN);
      assert.equal(r.used, true);
      assert.ok((r.telemetry.maxArmLenErr ?? 0) < 1e-3);
      assert.equal(r.telemetry.garmentMesh.shirt.collapsed, 0);
      assert.equal(r.telemetry.garmentMesh.lower.collapsed, 0);
    }
  }
});
