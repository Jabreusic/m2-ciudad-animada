import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vector3 as V } from '../vendor/three.module.js';
import { createBodyRig3D, solveBodyRig3D, ankleForSole } from '../src/animation-lab/rig3d/body-rig.js';
import { buildSkinnedGarments } from '../src/animation-lab/rig3d/garment-skin.js';
import { resolveCalibratedView, resolveProjectedEarsLocal, anchorEarToContour, computeEarringPerspectiveScale } from '../src/animation-lab/rig3d/head-v3-morphed.js';
import { computeSkeleton, v3CastPresets } from '../src/character-v3.js';
import { buildHeadMetrics } from '../src/character-face.js';

const cap = JSON.parse(readFileSync(new URL('../demos/animation-lab/cap03.json', import.meta.url)));

test('Orejas 3D: Joan a yaw -136.48° y +136.48° proyecta la oreja visible al lado correcto sin doble mirror y ocluye la lejana', () => {
  const idx = cap.characters.findIndex((c) => c.id === 'joan');
  const rig = createBodyRig3D(cap.characters[idx], idx);

  // Exact reported regression angle: -136.48° (facing back-left)
  const neg = solveBodyRig3D(rig, { bodyYaw: -136.48 * Math.PI / 180, expression: 'neutral' }, { originX: 160, originY: 487, scale: 1, perspective: 0 });
  const vNeg = resolveCalibratedView(-136.48 * Math.PI / 180, 124);
  assert.equal(vNeg.regime, 'back34');
  assert.equal(vNeg.mirror, true);
  assert.equal(neg.evalHead.landmarks.earL.visible, false, 'earL must be occluded at -136.48°');
  assert.equal(neg.evalHead.landmarks.earR.visible, true, 'earR must be visible at -136.48°');
  assert.ok(neg.evalHead.landmarks.earR.proj.x < 160, 'earR projected X must stay on screen-left (<160)');

  const drawScaleNeg = neg.evalHead.scale * (neg.evalHead.centerProj.k ?? 1);
  const earsNeg = resolveProjectedEarsLocal(neg.evalHead, vNeg, drawScaleNeg);
  assert.equal(earsNeg.near.key, 'earR');
  assert.equal(earsNeg.far.key, 'earL');
  assert.equal(earsNeg.far.occluded, true);
  // Undo mirror verification: drawing at localX under canvas scale(drawScale * mirrorSign) lands back at exact screen X (< 160)!
  const drawnScreenXNeg = neg.evalHead.centerProj.x + earsNeg.near.localX * drawScaleNeg * (vNeg.mirror ? -1 : 1);
  assert.ok(Math.abs(drawnScreenXNeg - neg.evalHead.landmarks.earR.proj.x) < 1e-4, 'No double mirror: drawn screen X matches 3D landmark X');
  assert.ok(drawnScreenXNeg < 160, 'Joan visible ear at -136.48° must draw on screen-left (<160), never over back-right hair');

  // Exact symmetric check: +136.48° (facing back-right)
  const pos = solveBodyRig3D(rig, { bodyYaw: 136.48 * Math.PI / 180, expression: 'neutral' }, { originX: 160, originY: 487, scale: 1, perspective: 0 });
  const vPos = resolveCalibratedView(136.48 * Math.PI / 180, 124);
  const drawScalePos = pos.evalHead.scale * (pos.evalHead.centerProj.k ?? 1);
  const earsPos = resolveProjectedEarsLocal(pos.evalHead, vPos, drawScalePos);
  const drawnScreenXPos = pos.evalHead.centerProj.x + earsPos.near.localX * drawScalePos * (vPos.mirror ? -1 : 1);
  assert.ok(Math.abs(drawnScreenXPos - pos.evalHead.landmarks.earL.proj.x) < 1e-4);
  assert.ok(drawnScreenXPos > 160, 'Joan visible ear at +136.48° must draw on screen-right (>160)');
});

test('Orejas 3D: barrido de los 7 actores en 0/±45/±90/±120/±136.48/±160/180 conserva lateralidad y anclaje sin orejas flotantes', () => {
  const angles = [0, 45, 90, 120, 136.48, 160, 180, -160, -136.48, -120, -90, -45];
  for (const [idx, spec] of cap.characters.entries()) {
    const rig = createBodyRig3D(spec, idx);
    for (const deg of angles) {
      const rad = deg * Math.PI / 180;
      const solved = solveBodyRig3D(rig, { bodyYaw: rad, expression: 'neutral' }, { originX: 160, originY: 487, scale: 1, perspective: 0 });
      const v = resolveCalibratedView(rad, 124);
      const drawS = solved.evalHead.scale * (solved.evalHead.centerProj.k ?? 1);
      const e = resolveProjectedEarsLocal(solved.evalHead, v, drawS);
      assert.ok(Number.isFinite(e.near.localX) && Number.isFinite(e.far.localX), `${spec.id} ${deg}° finite ear coords`);
      if (Math.abs(deg) > 105 && Math.abs(deg) < 155) {
        assert.equal(e.far.occluded, true, `${spec.id} ${deg}° far ear must be occluded`);
        const drawnX = solved.evalHead.centerProj.x + e.near.localX * drawS * (v.mirror ? -1 : 1);
        if (deg < 0) assert.ok(drawnX < 160, `${spec.id} ${deg}° visible ear must stay screen-left`);
        else assert.ok(drawnX > 160, `${spec.id} ${deg}° visible ear must stay screen-right`);
      }
    }
  }
  // Cara Demo (104/105/42) & Japosai 180° remain embedded inside skull contour
  const cara = structuredClone(Object.values(v3CastPresets).find((p) => p.id === 'cara_demo'));
  cara.face.headWidth = 1.04; cara.face.jawWidth = 1.05; cara.face.cheekFullness = 0.42;
  for (const spec of [cara, cap.characters.find((c) => c.id === 'japosai')]) {
    const sk = computeSkeleton(spec, 0);
    const m = buildHeadMetrics(sk.face, sk);
    const rx = m.rx + 6, ry = (m.botY - m.topY) * 0.54;
    const edgeR = rx * Math.sqrt(Math.max(0.18, 1 - Math.pow(19 / ry, 2)));
    const anchored = anchorEarToContour(m.cheekHalf + 2, 1, edgeR, sk.face, 1);
    const erx = (sk.face.earShape === 'small' ? 8.5 : 13) * (sk.face.earSize || 1);
    const tuck = sk.face.earShape === 'small' ? -5 : 0;
    assert.ok((anchored + tuck) - erx <= edgeR - 3.4, `${spec.id} ear must not float at 180°`);
  }
});

test('Ropa mesh1 short Ciwa: preserva topología 131v/224t manifold/40 bordes y minAreaRatio >= 0.12 en sentado y caminando sin colapsos', () => {
  const idx = cap.characters.findIndex((c) => c.id === 'ciwa');
  const rig = createBodyRig3D(cap.characters[idx], idx);
  const s = rig.skel;
  const poses = [
    { name: 'stand', bodyYaw: 0 },
    { name: 'walk_L', bodyYaw: Math.PI / 2, pelvisOffset: [0, -8, 0], leftFootTarget: [-s.footSpread, 22, 54], rightFootTarget: [s.footSpread, 0, -48] },
    { name: 'walk_R', bodyYaw: -Math.PI / 2, pelvisOffset: [0, -8, 0], leftFootTarget: [-s.footSpread, 0, -48], rightFootTarget: [s.footSpread, 22, 54] },
    { name: 'sit_80', bodyYaw: 0.35, pelvisOffset: [0, -s.legSpan * 0.46, 0], leftFootTarget: [-s.footSpread, 10, 50], rightFootTarget: [s.footSpread, 10, 50] },
    { name: 'sit_deep', bodyYaw: 0, pelvisOffset: [0, -s.legSpan * 0.50, 0], leftFootTarget: [-s.footSpread, 0, 62], rightFootTarget: [s.footSpread, 0, 62] },
    { name: 'sit_lift', bodyYaw: -0.4, pelvisOffset: [0, -s.legSpan * 0.46, 0], leftFootTarget: [-s.footSpread, 34, 55], rightFootTarget: [s.footSpread, 0, 48] }
  ];

  for (const p of poses) {
    const m = buildSkinnedGarments(solveBodyRig3D(rig, { baseV2: true, ...p }, {}));
    const sh = m.shorts;
    assert.equal(sh.stats.vertices, 131, `${p.name} vertex count`);
    assert.equal(sh.stats.triangles, 224, `${p.name} triangle count`);
    assert.equal(sh.stats.collapsed, 0, `${p.name} zero collapsed triangles`);
    assert.ok(sh.stats.maxWeightError < 1e-10, `${p.name} normalized weights`);
    assert.ok(sh.stats.minAreaRatio >= 0.12, `${p.name} shorts minAreaRatio ${sh.stats.minAreaRatio.toFixed(4)} < 0.12`);
    assert.ok(sh.stats.maxAreaRatio < 2.2, `${p.name} shorts maxAreaRatio ${sh.stats.maxAreaRatio.toFixed(3)} >= 2.2`);
    // Verify strict 2-manifold and exact 40 boundary rim edges (16 waist + 12 left legHem + 12 right legHem)
    const edges = new Map();
    for (const tri of sh.triangles) {
      for (let i = 0; i < 3; i++) {
        const e = [tri[i], tri[(i + 1) % 3]].sort((a, b) => a - b).join(':');
        edges.set(e, (edges.get(e) || 0) + 1);
      }
    }
    assert.ok([...edges.values()].every((n) => n <= 2), `${p.name} non-manifold edge`);
    assert.equal([...edges.values()].filter((n) => n === 1).length, 40, `${p.name} exact 40 rim edges`);
  }
});

test('Arete Doña Yeya y barrido continuo 0°..±180°: escorzo perspectivo en ±136–146° y continuidad sin saltos', () => {
  // Exact V3 preservation at front (0°), profile (±90°), and back (180°)
  assert.equal(computeEarringPerspectiveScale(0), 1.0);
  assert.equal(computeEarringPerspectiveScale(90), 1.0);
  assert.equal(computeEarringPerspectiveScale(-90), 1.0);
  assert.equal(computeEarringPerspectiveScale(180), 1.0);

  // Perspective foreshortening around ±136°–146° (narrowed edge-on, never collapsing to 0)
  for (const deg of [136.48, 140, 142, 146, -136.48, -142, -146]) {
    const sc = computeEarringPerspectiveScale(deg);
    assert.ok(sc >= 0.36 && sc <= 0.55, `earring foreshortening at ${deg}° expected in [0.36, 0.55], got ${sc}`);
  }

  // Symmetric L/R and C0 continuous across every 1° step (0°..180°) without jumps!
  let prev = computeEarringPerspectiveScale(0);
  for (let d = 1; d <= 180; d++) {
    const cur = computeEarringPerspectiveScale(d);
    assert.equal(cur, computeEarringPerspectiveScale(-d), `symmetric earring scale at ±${d}°`);
    assert.ok(Math.abs(cur - prev) < 0.045, `jump at ${d}°: ${prev.toFixed(4)} -> ${cur.toFixed(4)}`);
    prev = cur;
  }

  // Continuous 5° sweep across all 7 actors (including ±105° Ciwa/Lía & ±136–146° Yeya)
  for (const [idx, spec] of cap.characters.entries()) {
    const rig = createBodyRig3D(spec, idx);
    for (let deg = -180; deg <= 180; deg += 15) {
      const rad = deg * Math.PI / 180;
      const solved = solveBodyRig3D(rig, { bodyYaw: rad, expression: 'neutral' }, { originX: 160, originY: 487, scale: 1, perspective: 0 });
      const v = resolveCalibratedView(rad, 124);
      const drawS = solved.evalHead.scale * (solved.evalHead.centerProj.k ?? 1);
      const e = resolveProjectedEarsLocal(solved.evalHead, v, drawS);
      assert.ok(Number.isFinite(e.near.localX) && Number.isFinite(e.far.localX), `${spec.id} ${deg}° finite ear`);
    }
  }
});

test('Ropa mesh1 pulida: holgura camiseta/short, flexión extrema y contacto exacto de suela', () => {
  const idx = cap.characters.findIndex((c) => c.id === 'ciwa');
  const rig = createBodyRig3D(cap.characters[idx], idx);
  const s = rig.skel;
  const soleLift = ankleForSole(s, 0).lift;

  const extreme = [
    { name: 'stand_0', bodyYaw: 0, pelvisOffset: [0, 10, 0], leftFootTarget: [-s.footSpread, soleLift, 0], rightFootTarget: [s.footSpread, soleLift, 0], groundedFeet: [true, true] },
    { name: 'sit_90', bodyYaw: Math.PI / 2, seatWeight: 1, pelvisTilt: 0.14, lumbarPitch: 0.16, pelvisOffset: [0, 10 - s.legSpan * 0.46, -11], leftFootTarget: [-s.footSpread, soleLift, 67], rightFootTarget: [s.footSpread, soleLift, 67], groundedFeet: [true, true] },
    { name: 'deep_squat', bodyYaw: 0.62, seatWeight: 1, pelvisTilt: 0.24, lumbarPitch: 0.28, pelvisOffset: [0, 10 - s.legSpan * 0.56, -18], leftFootTarget: [-s.footSpread * 1.05, soleLift, 72], rightFootTarget: [s.footSpread * 1.05, soleLift, 52], groundedFeet: [true, true] }
  ];

  for (const p of extreme) {
    const solved = solveBodyRig3D(rig, { baseV2: true, wardrobeV4: true, garmentMesh: true, ...p }, {});
    const g = buildSkinnedGarments(solved);
    assert.equal(g.shorts.stats.vertices, 131);
    assert.equal(g.shorts.stats.triangles, 224);
    assert.equal(g.shorts.stats.collapsed, 0);
    assert.ok(g.shorts.stats.minAreaRatio >= 0.12, `${p.name} shorts minAreaRatio ${g.shorts.stats.minAreaRatio}`);
    assert.equal(g.shirt.stats.vertices, 160);
    assert.equal(g.shirt.stats.triangles, 272);
    assert.equal(g.shirt.stats.collapsed, 0);
    assert.ok(g.shirt.stats.minAreaRatio >= 0.40, `${p.name} shirt minAreaRatio ${g.shirt.stats.minAreaRatio}`);

    // Shirt lower hem (ring 0) stays outside shorts waist (ring 0) in standing rest radius (clean overlap)
    if (p.name === 'stand_0') {
      const shirtHemR = Math.max(...g.shirt.rims.find((r) => r.name === 'hem').ids.map((id) => Math.abs(g.shirt.vertices[id].rest.x)));
      const shortsWaistR = Math.max(...g.shorts.rims.find((r) => r.name === 'waist').ids.map((id) => Math.abs(g.shorts.vertices[id].rest.x)));
      assert.ok(shirtHemR > shortsWaistR, `shirt hem X (${shirtHemR.toFixed(2)}) must clear shorts waist X (${shortsWaistR.toFixed(2)})`);
    }

    // Grounded soles remain pinned with zero sole error
    for (const ft of solved.telemetry.balance.feet) {
      if (ft.grounded) assert.ok(Math.abs(ft.min) < 1e-4, `${p.name} grounded sole error ${ft.min}`);
    }
  }
});
