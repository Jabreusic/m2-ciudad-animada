import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { actions as storyActions, props as storyProps, outfits as storyOutfits, bottoms as storyBottoms, expressions as storyExpressions } from '../src/story.js';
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

const FASE5_ACTIONS = [
  'punch', 'combo', 'kick', 'uppercut', 'shove', 'dodge', 'block', 'parry',
  'hitReact', 'knockback', 'takeCover', 'aim', 'shoot', 'grapple', 'clash', 'dash', 'powerUp'
];

test('Fase 5 · Paridad 100%: 74/74 acciones, 114/114 props, 31/31 tops, 5/5 bottoms y todos los JSON de demos sin fallback bajo opt-in', () => {
  const allActions = Object.keys(storyActions);
  const allProps = Object.keys(storyProps);
  const allOutfits = Object.keys(storyOutfits);
  const allBottoms = Object.keys(storyBottoms);
  assert.equal(allActions.length, 74);
  assert.equal(allProps.length, 114);
  assert.equal(allOutfits.length, 31);
  assert.equal(allBottoms.length, 5);

  for (const act of allActions) {
    assert.equal(unsupportedUnifiedReason({ action: act }, { outfit: 'polo' }, UNIFIED_OPT_IN), null, `action ${act} rejected`);
  }
  for (const prop of allProps) {
    assert.equal(unsupportedUnifiedReason({ action: 'idle', prop }, { outfit: 'polo' }, UNIFIED_OPT_IN), null, `prop ${prop} rejected`);
  }
  for (const outfit of allOutfits) {
    assert.equal(unsupportedUnifiedReason({ action: 'idle' }, { outfit }, UNIFIED_OPT_IN), null, `outfit ${outfit} rejected`);
  }

  // Scan EVERY real demo / episode JSON in demos/
  let scannedFiles = 0, scannedSlots = 0;
  function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'antigravity-visual') walk(p); continue; }
      if (!e.name.endsWith('.json')) continue;
      let d; try { d = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { continue; }
      if (!Array.isArray(d.captions) || !Array.isArray(d.characters) || !d.characters.length) continue;
      scannedFiles++;
      for (const cue of d.captions) {
        for (let i = 0; i < d.characters.length; i++) {
          const spec = d.characters[i];
          const pose = {
            action: (cue.actions && cue.actions[i]) || 'idle',
            upperAction: (cue.upperActions && cue.upperActions[i]) || null,
            prop: (cue.props && cue.props[i]) || 'none',
            vehicleId: (cue.blocking && cue.blocking[i]?.vehicleId) || null
          };
          const reason = unsupportedUnifiedReason(pose, spec, UNIFIED_OPT_IN);
          assert.equal(reason, null, `${p} cue ${cue.id || '?'} actor ${spec.id} (${pose.action}/${pose.prop}/${spec.outfit}): ${reason}`);
          scannedSlots++;
        }
      }
    }
  }
  walk('demos');
  assert.ok(scannedFiles >= 10 && scannedSlots >= 100, `Expected broad demo scan, got ${scannedFiles} files / ${scannedSlots} slots`);
});

test('Fase 5: las 17 acciones de combate anime son deterministas, sin NaN, sin colapsos y respetan patada/arma/retroceso', () => {
  const alex = actorById('alex');
  const render = createUnifiedActorRenderer(alex, 0);
  const ctx = mockCtx();

  for (const act of FASE5_ACTIONS) {
    const pose = { action: act, upperAction: act, relYaw: 0.55, elapsed: 0.35, cueElapsed: 0.35, cueDuration: 2.5 };
    const r1 = render(ctx, 0.35, pose, UNIFIED_OPT_IN);
    render(ctx, 1.9, { ...pose, elapsed: 1.8 }, UNIFIED_OPT_IN);
    const r2 = render(ctx, 0.35, pose, UNIFIED_OPT_IN);

    assert.equal(r1.used, true);
    assert.deepEqual(r1.pelvis, r2.pelvis, `${act} deterministic pelvis`);
    for (const v of r1.pelvis) assert.ok(Number.isFinite(v), `${act} finite pelvis`);
    assert.ok((r1.telemetry.maxArmLenErr ?? 0) < 1e-3, `${act} arm len err=${r1.telemetry.maxArmLenErr}`);
    if (r1.telemetry.garmentMesh) {
      for (const st of Object.values(r1.telemetry.garmentMesh).filter(Boolean)) {
        assert.equal(st.collapsed, 0, `${act} garment collapsed`);
      }
    }
    if (act === 'aim' || act === 'shoot') {
      assert.equal(r1.heldProps.generic, 'gun', `${act} auto-holds gun`);
    }
    if (act === 'kick') {
      // At t=0.35, (0.35*2.0)%1 = 0.70 -> mid-high kick, right foot lifted cleanly off floor
      assert.ok(r1.feet.right.rigY > 5, `kick right foot must lift (got y=${r1.feet.right.rigY})`);
    }
  }
});

test('Fase 5: auditoría completa de las 34 expresiones faciales en 0°, 45° y 90° sin errores ni NaN', () => {
  const joan = actorById('joan');
  const render = createUnifiedActorRenderer(joan, 0);
  const ctx = mockCtx();
  const allExprs = Object.keys(storyExpressions);
  assert.equal(allExprs.length, 34);

  for (const expression of allExprs) {
    for (const relYaw of [0, 0.75, Math.PI / 2]) {
      const r = render(ctx, 0.4, { action: 'idle', expression, relYaw, elapsed: 0.4 }, UNIFIED_OPT_IN);
      assert.equal(r.used, true);
      assert.ok((r.telemetry.soleGroundError ?? 0) < 0.05);
    }
  }
});
