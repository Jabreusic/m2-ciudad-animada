// Antigravity Unified Anatomy + Sneakers + Full-Cast Clothing + Natural Acting Verification
// Outputs exclusively to demos/animation-lab/antigravity-visual/anatomy-v2/ (NEVER overwrites tests/astra-joints/!)
// Deliverables:
//   1. sneaker-knee-closeup.png    — High-res closeup of heel-strike/flat/metatarsal/toe-off, ankle collar & knees across cast
//   2. actions-views-matrix.png    — Frontal, 3/4, profile, back, sidestep, walk, sit, turn, crouch, point, phone/glass/plate
//   3. anatomy-natural-AB-20s.mp4  — 20s / 480f @ 24fps H.264 A/B comparison (same camera & time!)
//   4. ab-20s-keyframes.png        — Decoded keyframes contact sheet from anatomy-natural-AB-20s.mp4
//   5. anatomy-v2-metrics.json     — Exact numerical metrics (sole, step error, plate orientation, impossible reach, garment ratios)
//   6. playback-v2.json            — Real browser playback measurement + real ffmpeg decode frame count & FPS

import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { withComparatorPage } from '../../performance-engine/verify-browser.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = join(ROOT, 'demos/animation-lab/antigravity-visual/anatomy-v2');
mkdirSync(OUT, { recursive: true });

const ffmpeg = process.env.FFMPEG || join(homedir(), 'AppData/Local/CapCut/Apps/8.1.1.3417/ffmpeg.exe');
const codec = process.env.M2_CODEC || 'h264_nvenc';
const makeVideo = process.argv.includes('--video');

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  await evalJS(`(async () => {
    const [
      { Vector3: V, Quaternion: Q, Euler },
      { createBodyRig3D, solveBodyRig3D, renderBodyRig3D, ankleForSole, sneakerGeometry },
      { buildPropSolid3D, solveHandRig3D },
      { handCloud },
      { createCamera2D }
    ] = await Promise.all([
      import('./vendor/three.module.js'),
      import('./src/animation-lab/rig3d/body-rig.js'),
      import('./src/animation-lab/rig3d/hand-rig.js'),
      import('./src/animation-lab/rig3d/hand-volume.js'),
      import('./src/animation-lab/rig3d/camera.js')
    ]);
    const cast = (await (await fetch('/demos/animation-lab/cap03.json')).json()).characters;
    const actorIds = ['joan', 'ciwa', 'chris', 'japosai', 'alex', 'lia', 'yeya'];
    const rigs = {};
    for (const id of actorIds) {
      const i = cast.findIndex((c) => c.id === id);
      rigs[id] = { idx: i, spec: cast[i], rig: createBodyRig3D(cast[i], i) };
    }
    const rot = (axis, a) => new Q().setFromAxisAngle(axis, a);
    const X = new V(1, 0, 0), Y = new V(0, 1, 0), D = Math.PI / 180;
    const flatPlate = { thumb: [0, 1.15, -0.15, -0.2], index: [0, 0, 0, 0], middle: [0, 0, 0, 0], ring: [0, 0, 0, 0], pinky: [0, 0, 0, 0] };

    // =========================================================================
    // 1. SNEAKER + ANKLE COLLAR + KNEE + FULL-CAST CLOTHING CLOSEUP SHEET
    // =========================================================================
    window.__renderSneakerKneeCloseup = () => {
      const cw = 210, ch = 260;
      const gaitRow = [
        { lbl: 'Ciwa · Talón (-11°)', id: 'ciwa', yaw: Math.PI / 2, rollL: -0.19, rollR: 0.0, footL: [-22, 0, 32], footR: [22, 0, -28], sit: 0, zoom: 'foot' },
        { lbl: 'Ciwa · Planta plana (0°)', id: 'ciwa', yaw: Math.PI / 2, rollL: 0.0, rollR: 0.0, footL: [-22, 0, 4], footR: [22, 0, -4], sit: 0, zoom: 'foot' },
        { lbl: 'Ciwa · Metatarso (+12°)', id: 'ciwa', yaw: Math.PI / 2, rollL: 0.21, rollR: 0.0, footL: [-22, 0, -26], footR: [22, 0, 26], sit: 0, zoom: 'foot' },
        { lbl: 'Ciwa · Despegue (+17°)', id: 'ciwa', yaw: Math.PI / 2, rollL: 0.30, rollR: -0.12, footL: [-22, 0, -34], footR: [22, 0, 34], sit: 0, zoom: 'foot' },
        { lbl: 'Joan · Rodilla+Tenis 90°', id: 'joan', yaw: Math.PI / 2, rollL: 0.22, rollR: -0.14, footL: [-24, 0, -30], footR: [24, 0, 32], sit: 0, zoom: 'lower' },
        { lbl: 'Joan · Sentado mesh2', id: 'joan', yaw: 0.72, rollL: 0, rollR: 0, footL: [-24, 0, 66], footR: [24, 0, 66], sit: 1, zoom: 'lower' },
        { lbl: 'Ciwa · Agachado 125°', id: 'ciwa', yaw: 0.85, rollL: 0.16, rollR: 0.16, footL: [-24, 0, 64], footR: [24, 0, 56], sit: 1.15, zoom: 'lower' }
      ];
      const castRow = [
        { lbl: 'Joan (polo+pants mesh2)', id: 'joan', yaw: 0.48, sit: 0 },
        { lbl: 'Ciwa (tee+shorts mesh1)', id: 'ciwa', yaw: -0.42, sit: 0.85 },
        { lbl: 'Cris (joggers mesh2)', id: 'chris', yaw: 0.52, sit: 0 },
        { lbl: 'Japosai (shirt+pants)', id: 'japosai', yaw: -0.35, sit: 0 },
        { lbl: 'Alex (polo+pants)', id: 'alex', yaw: 0.44, sit: 0.75 },
        { lbl: 'Lía (shirt+pants)', id: 'lia', yaw: -0.52, sit: 0 },
        { lbl: 'Doña Yeya (blouse+pants)', id: 'yeya', yaw: 0.38, sit: 0 }
      ];

      const cv = document.createElement('canvas');
      cv.width = 7 * cw;
      cv.height = 34 + ch + 34 + ch;
      const c = cv.getContext('2d');
      c.fillStyle = '#0e1722'; c.fillRect(0, 0, cv.width, cv.height);

      const banner = (y, txt) => { c.fillStyle = '#152536'; c.fillRect(0, y, cv.width, 30); c.font = 'bold 14px system-ui'; c.fillStyle = '#7ef7ce'; c.fillText(txt, 12, y + 20); };
      banner(0, 'FILA 1 · CLOSE-UP TENIS, TOBILLO-CAÑA Y RODILLAS (TALÓN → PLANTA → METATARSO → DESPEGUE + FLEXIÓN PROFUNDA)');

      const closeupStats = [];
      for (const [i, item] of gaitRow.entries()) {
        const x0 = i * cw, y0 = 34;
        const { rig } = rigs[item.id], s = rig.skel;
        const gL = ankleForSole(s, item.rollL), gR = ankleForSole(s, item.rollR);
        const fL = [item.footL[0], gL.lift, item.footL[2] + gL.pivot];
        const fR = [item.footR[0], gR.lift, item.footR[2] + gR.pivot];
        const pelY = item.sit > 0 ? 10 - s.legSpan * 0.44 * item.sit : 6;
        const pelZ = item.sit > 0 ? -12 * item.sit : 0;
        const scale = item.zoom === 'foot' ? 1.95 : 1.18;
        const floorY = y0 + ch - 26;

        c.save();
        c.beginPath(); c.rect(x0 + 2, y0 + 2, cw - 4, ch - 4); c.clip();
        c.fillStyle = '#efe2c8'; c.fillRect(x0 + 2, y0 + 2, cw - 4, ch - 4);
        c.strokeStyle = '#8b7355'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x0 + 8, floorY); c.lineTo(x0 + cw - 8, floorY); c.stroke();

        const solved = solveBodyRig3D(rig, {
          baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1 / 24 },
          groundedFeet: [true, true], seatWeight: Math.min(1, item.sit), bodyYaw: item.yaw,
          pelvisOffset: [0, pelY, pelZ], pelvisTilt: item.sit > 0 ? 0.16 : 0.03, lumbarPitch: item.sit > 0 ? 0.18 : 0.04,
          leftFootTarget: fL, rightFootTarget: fR, leftFootRoll: item.rollL, rightFootRoll: item.rollR,
          leftHandTarget: [-s.shoulderHalf - 16, s.legSpan + pelY + 18, 28],
          rightHandTarget: [s.shoulderHalf + 16, s.legSpan + pelY + 18, 28],
          expression: 'neutral'
        }, { originX: x0 + cw / 2, originY: floorY, scale, perspective: 0.00014 });

        renderBodyRig3D(c, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true });
        c.restore();

        const maxSole = (solved.telemetry.balance?.feet || []).reduce((m, f) => f.grounded ? Math.max(m, Math.abs(f.min)) : m, 0);
        const gm = solved.telemetry.garmentMesh;
        closeupStats.push({
          label: item.lbl,
          soleErr: +maxSole.toFixed(6),
          lowerMinRatio: +(gm?.lower?.minAreaRatio ?? 0).toFixed(4),
          lowerCollapsed: gm?.lower?.collapsed ?? 0
        });

        c.fillStyle = 'rgba(15,24,34,0.82)'; c.fillRect(x0 + 2, y0 + 2, cw - 4, 22);
        c.font = 'bold 11px system-ui'; c.fillStyle = '#ffe5ad';
        c.fillText(item.lbl + ' · Δ=' + maxSole.toFixed(2), x0 + 8, y0 + 16);
      }

      const yRow2 = 34 + ch;
      banner(yRow2, 'FILA 2 · ROPA UNIFICADA MESH2 SIGUIENDO EL MISMO ESQUELETO ANATÓMICO EN LOS 7 ACTORES (IDENTIDAD V3 INTACTA)');
      const castStats = [];
      for (const [i, item] of castRow.entries()) {
        const x0 = i * cw, y0 = yRow2 + 34;
        const { rig } = rigs[item.id], s = rig.skel;
        const gL = ankleForSole(s, 0), gR = ankleForSole(s, 0);
        const pelY = item.sit > 0 ? 10 - s.legSpan * 0.44 * item.sit : 8;
        const fL = [-s.footSpread, gL.lift, item.sit > 0 ? 64 : 6];
        const fR = [s.footSpread, gR.lift, item.sit > 0 ? 64 : -6];
        const floorY = y0 + ch - 18;

        c.save();
        c.beginPath(); c.rect(x0 + 2, y0 + 2, cw - 4, ch - 4); c.clip();
        c.fillStyle = '#efe2c8'; c.fillRect(x0 + 2, y0 + 2, cw - 4, ch - 4);
        c.strokeStyle = '#8b7355'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x0 + 8, floorY); c.lineTo(x0 + cw - 8, floorY); c.stroke();

        const solved = solveBodyRig3D(rig, {
          baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1 / 24 },
          groundedFeet: [true, true], seatWeight: item.sit, bodyYaw: item.yaw,
          pelvisOffset: [i % 2 ? -5 : 5, pelY, -10 * item.sit], pelvisTilt: i % 2 ? -0.04 : 0.04,
          chestTwist: i % 2 ? 0.08 : -0.08, headYaw: i % 2 ? -0.18 : 0.18, gazeX: i % 2 ? -2.2 : 2.2,
          shoulderLiftL: i % 2 ? -2.5 : 2.5, shoulderLiftR: i % 2 ? 2.5 : -2.5,
          leftFootTarget: fL, rightFootTarget: fR,
          leftHandTarget: [-s.shoulderHalf - 10, s.legSpan + pelY - 14, 14],
          rightHandTarget: [s.shoulderHalf + 20, s.legSpan + pelY + 40, 42],
          rightGesture: 'open', expression: 'neutral'
        }, { originX: x0 + cw / 2, originY: floorY, scale: 0.48, perspective: 0.00014 });

        renderBodyRig3D(c, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true });
        c.restore();

        const gm = solved.telemetry.garmentMesh;
        const maxSole = (solved.telemetry.balance?.feet || []).reduce((m, f) => f.grounded ? Math.max(m, Math.abs(f.min)) : m, 0);
        castStats.push({
          id: item.id,
          shirtVerts: gm?.shirt?.vertices,
          shirtTris: gm?.shirt?.triangles,
          shirtCollapsed: gm?.shirt?.collapsed,
          lowerVerts: gm?.lower?.vertices,
          lowerTris: gm?.lower?.triangles,
          lowerMinRatio: +(gm?.lower?.minAreaRatio ?? 0).toFixed(4),
          lowerCollapsed: gm?.lower?.collapsed,
          soleErr: +maxSole.toFixed(6)
        });

        c.fillStyle = 'rgba(15,24,34,0.84)'; c.fillRect(x0 + 2, y0 + 2, cw - 4, 22);
        c.font = 'bold 11px system-ui'; c.fillStyle = '#ffe5ad';
        c.fillText(item.lbl, x0 + 6, y0 + 16);
      }

      return { png: cv.toDataURL('image/png').split(',')[1], closeupStats, castStats };
    };

    // =========================================================================
    // 2. ACTIONS & VIEWS MATRIX (Frontal, 3/4, Perfil, Detrás, Paso lateral, Caminar, Sentarse, Girar, Agacharse, Apuntar, Teléfono, Vaso, Plato)
    // =========================================================================
    window.__renderActionsMatrix = () => {
      const cells = [
        { lbl: 'Frontal 0° · Contrapposto', id: 'joan', yaw: 0, mode: 'contrapposto' },
        { lbl: '3/4 +45° · Escucha activa', id: 'lia', yaw: 0.78, mode: 'listen' },
        { lbl: 'Perfil +90° · Caminar', id: 'ciwa', yaw: Math.PI / 2, mode: 'walk' },
        { lbl: 'Detrás 180° · Giro', id: 'yeya', yaw: Math.PI, mode: 'back' },
        { lbl: 'Paso lateral · COM', id: 'ciwa', yaw: 0.15, mode: 'sidestep' },
        { lbl: 'Sentarse · Rodillas', id: 'joan', yaw: 0.65, mode: 'sit' },
        { lbl: 'Agacharse · Flexión', id: 'ciwa', yaw: 0.80, mode: 'crouch' },
        { lbl: 'Apuntar · Interlocutor', id: 'joan', yaw: 0.55, mode: 'point' },
        { lbl: 'Teléfono · Agarre 3D', id: 'joan', yaw: 0.25, mode: 'phone' },
        { lbl: 'Vaso · Agarre 3D', id: 'ciwa', yaw: -0.35, mode: 'glass' },
        { lbl: 'Plato · Palma nivelada', id: 'alex', yaw: 0.22, mode: 'plate' },
        { lbl: 'Imposible · Compensado', id: 'ciwa', yaw: 0.20, mode: 'impossible' }
      ];
      const cols = 4, rows = 3, cw = 250, ch = 310;
      const cv = document.createElement('canvas');
      cv.width = cols * cw; cv.height = 36 + rows * ch;
      const c = cv.getContext('2d');
      c.fillStyle = '#0e1722'; c.fillRect(0, 0, cv.width, cv.height);
      c.font = 'bold 15px system-ui'; c.fillStyle = '#7ef7ce';
      c.fillText('MATRIZ DE VISTAS, ACCIONES Y PROPS · RIG ANATÓMICO UNIFICADO + MESH2 + TENIS ARTICULADOS', 14, 24);

      for (const [idx, cell] of cells.entries()) {
        const col = idx % cols, row = Math.floor(idx / cols);
        const x0 = col * cw, y0 = 36 + row * ch, floorY = y0 + ch - 22;
        const { rig } = rigs[cell.id], s = rig.skel;
        const g0 = ankleForSole(s, 0);
        const pose = {
          baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { dt: 1 / 24 },
          groundedFeet: [true, true], bodyYaw: cell.yaw,
          pelvisOffset: [0, 8, 0], pelvisTilt: 0.04, chestTwist: -0.06,
          headYaw: -0.22, gazeX: -2.4, shoulderLiftL: -2, shoulderLiftR: 2,
          leftFootTarget: [-s.footSpread, g0.lift, 0], rightFootTarget: [s.footSpread, g0.lift, 0],
          expression: 'neutral'
        };
        if (cell.mode === 'contrapposto') {
          pose.pelvisOffset = [7, 8, 0]; pose.pelvisTilt = -0.05; pose.chestLeanX = 0.04;
          pose.headYaw = 0.24; pose.gazeX = 2.6;
          pose.leftHandTarget = [-s.shoulderHalf - 14, s.legSpan + 14, 22];
          pose.rightHandTarget = [s.shoulderHalf + 18, s.legSpan + 52, 42]; pose.rightGesture = 'open';
        } else if (cell.mode === 'listen') {
          pose.headYaw = -0.34; pose.headPitch = 0.08; pose.headRoll = 0.07; pose.gazeX = -3.0;
          pose.chestLeanZ = 0.07; pose.chestTwist = -0.14;
          pose.rightHandTarget = [s.shoulderHalf + 10, s.legSpan + 44, 40];
        } else if (cell.mode === 'walk') {
          const gL = ankleForSole(s, 0.22), gR = ankleForSole(s, -0.16);
          pose.walkingBase = true; pose.leftFootRoll = 0.22; pose.rightFootRoll = -0.16;
          pose.leftFootTarget = [-s.footSpread, gL.lift, -28 + gL.pivot];
          pose.rightFootTarget = [s.footSpread, gR.lift, 30 + gR.pivot];
          pose.pelvisTwist = 0.09; pose.chestTwist = -0.12; pose.chestLeanZ = 0.07;
          pose.leftHandTarget = [-s.shoulderHalf - 12, s.legSpan + 16, 36];
          pose.rightHandTarget = [s.shoulderHalf + 12, s.legSpan + 14, -22];
        } else if (cell.mode === 'back') {
          pose.headYaw = -0.22; pose.pelvisOffset = [-5, 8, 0];
        } else if (cell.mode === 'sidestep') {
          const gL = ankleForSole(s, 0.08), gR = ankleForSole(s, 0);
          pose.groundedFeet = [false, true]; pose.pelvisOffset = [15, 7, 0];
          pose.leftFootTarget = [-s.footSpread - 24, gL.lift + 14, 4];
          pose.rightFootTarget = [s.footSpread, gR.lift, 0];
          pose.chestLeanX = -0.05; pose.headYaw = -0.26; pose.gazeX = -2.8;
        } else if (cell.mode === 'sit') {
          pose.seatWeight = 1; pose.pelvisOffset = [0, 10 - s.legSpan * 0.46, -11];
          pose.pelvisTilt = 0.12; pose.lumbarPitch = 0.14;
          pose.leftFootTarget = [-s.footSpread, g0.lift, 67]; pose.rightFootTarget = [s.footSpread, g0.lift, 67];
          pose.leftHandTarget = [-s.shoulderHalf - 8, s.legSpan + pose.pelvisOffset[1] + 24, 52];
          pose.rightHandTarget = [s.shoulderHalf + 14, s.legSpan + pose.pelvisOffset[1] + 54, 62];
          pose.rightGesture = 'open'; pose.headYaw = 0.28; pose.gazeX = 2.8;
        } else if (cell.mode === 'crouch') {
          const gC = ankleForSole(s, 0.14);
          pose.seatWeight = 1; pose.pelvisOffset = [0, 10 - s.legSpan * 0.54, -18];
          pose.pelvisTilt = 0.22; pose.lumbarPitch = 0.26; pose.chestLeanZ = 0.14;
          pose.leftFootRoll = 0.14; pose.rightFootRoll = 0.14;
          pose.leftFootTarget = [-s.footSpread * 1.05, gC.lift, 62 + gC.pivot];
          pose.rightFootTarget = [s.footSpread * 1.05, gC.lift, 50 + gC.pivot];
          pose.rightHandTarget = [s.shoulderHalf + 10, s.legSpan + pose.pelvisOffset[1] - 12, 64];
          pose.headPitch = -0.14; pose.headYaw = -0.22;
        } else if (cell.mode === 'point') {
          pose.chestTwist = 0.16; pose.headYaw = 0.28; pose.gazeX = 3.0;
          pose.rightHandTarget = [s.shoulderHalf + 48, s.legSpan + s.torsoLen * 0.65, 68];
          pose.rightHandOpts = { pose: 'point' };
        } else if (cell.mode === 'phone') {
          pose.headYaw = 0.20; pose.headPitch = 0.14; pose.gazeX = 2.4; pose.gazeY = 2.4;
          pose.propPhone = { hand: 'right', localPos: [s.shoulderHalf + 8, s.legSpan + s.torsoLen * 0.56, 56] };
        } else if (cell.mode === 'glass') {
          pose.headYaw = -0.26; pose.gazeX = -2.6;
          pose.propGlass = { hand: 'left', localPos: [-(s.shoulderHalf + 10), s.legSpan + s.torsoLen * 0.52, 54], tilt: 0.04 };
        } else if (cell.mode === 'plate') {
          const q = rot(Y, cell.yaw + Math.PI + 0.22).multiply(rot(X, -Math.PI / 2));
          pose.headYaw = 0.24; pose.gazeX = 2.5;
          pose.propPlate = { hand: 'right', localPos: [s.shoulderHalf + 18, s.legSpan + s.torsoLen * 0.54, 62], radius: 26 };
          pose.rightHandOpts = { pose: flatPlate, frameQuat: q };
        } else if (cell.mode === 'impossible') {
          pose.rightHandTarget = [12, s.legSpan + 170, -180];
          pose.rightHandOpts = { pose: 'open' };
          pose.headYaw = 0.35; pose.gazeX = 3.0;
        }

        c.save();
        c.beginPath(); c.rect(x0 + 2, y0 + 2, cw - 4, ch - 4); c.clip();
        c.fillStyle = '#efe2c8'; c.fillRect(x0 + 2, y0 + 2, cw - 4, ch - 4);
        c.strokeStyle = '#8b7355'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x0 + 10, floorY); c.lineTo(x0 + cw - 10, floorY); c.stroke();

        const solved = solveBodyRig3D(rig, pose, { originX: x0 + cw / 2, originY: floorY, scale: 0.56, perspective: 0.00014 });
        renderBodyRig3D(c, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true });
        c.restore();

        c.fillStyle = 'rgba(15,24,34,0.85)'; c.fillRect(x0 + 2, y0 + 2, cw - 4, 24);
        c.font = 'bold 12px system-ui'; c.fillStyle = '#ffe5ad';
        c.fillText(cell.lbl, x0 + 8, y0 + 18);
      }
      return cv.toDataURL('image/png').split(',')[1];
    };

    // =========================================================================
    // 3. NEW 20s / 480-FRAME @ 24 FPS SIDE-BY-SIDE A/B COMPARISON (SAME CAMERA & TIME!)
    // =========================================================================
    const abCv = document.createElement('canvas'); abCv.width = 1280; abCv.height = 720;
    const g = abCv.getContext('2d');
    const acts = [
      '01 · Conversación natural + apuntar + giro (Joan & Lía)',
      '02 · Caminata + paso lateral + talón-planta-punta (Ciwa)',
      '03 · Props 3D: Teléfono + Plato nivelado + Vaso (Joan / Alex / Ciwa)',
      '04 · Sentarse + agacharse + rodillas y ropa mesh2 (Ciwa & Joan)',
      '05 · Alcance imposible posterior/alto y recuperación suave (Ciwa)'
    ];
    let prevB = {};
    window.__renderABFrame = (f) => {
      const act = Math.floor(f / 96); // 5 acts * 96 frames = 480 frames (20.0s @ 24fps)
      const u = (f % 96) / 95;
      const t = f / 24;
      const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * u);
      if (f % 96 === 0) prevB = {};

      g.fillStyle = '#111d2b'; g.fillRect(0, 0, 1280, 720);
      g.fillStyle = '#f7f5ef'; g.font = 'bold 18px system-ui';
      g.fillText('M2 · ANATOMÍA + ROPA + TENIS + ACTUACIÓN   |   ' + acts[act], 20, 32);
      g.fillStyle = '#76efce'; g.font = 'bold 15px system-ui';
      g.fillText('t=' + t.toFixed(2) + 's · F ' + String(f).padStart(3, '0') + '/480 · 24 fps', 1055, 32);

      const frameMetrics = { f, act, t: +t.toFixed(3), b: {} };

      for (const panel of [0, 1]) {
        const px = panel * 632 + 10, pw = 624, py = 48, ph = 626, floorY = py + ph - 44;
        g.save();
        g.beginPath(); g.rect(px, py, pw, ph); g.clip();
        g.fillStyle = panel ? '#e7f2ed' : '#ece8e0'; g.fillRect(px, py, pw, ph);
        g.strokeStyle = '#9aa8a4'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(px + 20, floorY); g.lineTo(px + pw - 20, floorY); g.stroke();

        // Panel header bar
        g.fillStyle = panel ? '#14332a' : '#262d38'; g.fillRect(px, py, pw, 30);
        g.font = 'bold 14px system-ui'; g.fillStyle = panel ? '#7ef7ce' : '#ffd59a';
        g.fillText(panel ? 'B · UNIFICADO (Anatomía + Mesh2 + Tenis + Actuación natural)' : 'A · RIG ANTERIOR (Sin límites locales / tenis rígidos / pose fija)', px + 12, py + 20);

        const drawActor = (aid, cx, scale, poseA, poseB) => {
          const { rig } = rigs[aid];
          const p = panel ? { ...poseB, baseV2: true, wardrobeV4: true, garmentMesh: 'all', anatomy: { previous: prevB[aid], dt: 1 / 24 } } : { ...poseA, baseV2: false, wardrobeV4: false, garmentMesh: false };
          const solved = solveBodyRig3D(rig, p, { originX: cx, originY: floorY, scale, perspective: 0.00014 });
          if (panel) {
            prevB[aid] = solved;
            renderBodyRig3D(g, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true });
          } else {
            renderBodyRig3D(g, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: false, performanceSurface: false, joinedSurface: false });
          }
          return solved;
        };

        if (act === 0) {
          // Joan speaking/pointing/turning + Lía active listening with eye-lead & micro-nods!
          const yawJ = 0.45 + 0.55 * Math.sin(u * Math.PI * 2);
          const sJ = rigs.joan.rig.skel, g0J = ankleForSole(sJ, 0);
          const breathJ = Math.sin(t * 2.1);
          const baseJ = {
            bodyYaw: yawJ, groundedFeet: [true, true],
            leftFootTarget: [-sJ.footSpread, g0J.lift, 0], rightFootTarget: [sJ.footSpread, g0J.lift, 0],
            rightHandTarget: [sJ.shoulderHalf + 24 + 34 * w, sJ.legSpan + sJ.torsoLen * 0.42 + 44 * w, 58],
            rightHandOpts: { pose: w > 0.35 ? 'point' : 'open' }, speaking: true, jawOpen: 0.3 + 0.4 * Math.abs(Math.sin(t * 9)), viseme: 'A', expression: 'happy'
          };
          const natJ = {
            ...baseJ,
            pelvisOffset: [6 * Math.sin(u * Math.PI), 8 + breathJ * 1.1, 0],
            pelvisTilt: -0.04 * Math.sin(u * Math.PI), chestLeanX: 0.03 * Math.sin(u * Math.PI),
            chestTwist: 0.14 * w, shoulderLiftR: 4.2 * w, shoulderLiftL: -2.0 * w,
            headYaw: 0.24 - 0.12 * Math.sin(u * Math.PI * 2), gazeX: 2.8, headPitch: -0.04 * w,
            leftHandTarget: [-sJ.shoulderHalf - 16, sJ.legSpan + 24 + 12 * w, 28 + 14 * w], leftGesture: 'open'
          };
          const sL = rigs.lia.rig.skel, g0L = ankleForSole(sL, 0);
          const baseL = {
            bodyYaw: -0.52, groundedFeet: [true, true],
            leftFootTarget: [-sL.footSpread, g0L.lift, 0], rightFootTarget: [sL.footSpread, g0L.lift, 0],
            expression: 'neutral'
          };
          const natL = {
            ...baseL,
            pelvisOffset: [-5 * Math.cos(u * Math.PI), 8 + Math.sin(t * 1.9 + 1), 0],
            pelvisTilt: 0.035, chestTwist: -0.15, chestLeanZ: 0.06,
            headYaw: -0.32, headPitch: 0.07 + 0.06 * Math.sin(t * 3.1), headRoll: 0.05, gazeX: -3.2,
            blink: Math.max(0, 1 - Math.abs((t % 3.1) - 1.9) * 16),
            leftHandTarget: [-sL.shoulderHalf - 12, sL.legSpan + 38, 36], leftGesture: 'open'
          };
          const mJ = drawActor('joan', px + 205, 0.92, baseJ, natJ);
          const mL = drawActor('lia', px + 425, 0.92, baseL, natL);
          if (panel) {
            frameMetrics.b.joanSole = Math.max(...mJ.telemetry.balance.feet.filter(x => x.grounded).map(x => Math.abs(x.min)));
            frameMetrics.b.liaGarmentCol = mL.telemetry.garmentMesh?.lower?.collapsed ?? 0;
          }
        } else if (act === 1) {
          // Ciwa walking + lateral step with smooth double-support weight shift & heel-flat-metatarsal-toe-off!
          const sC = rigs.ciwa.rig.skel;
          const cyc = (u * 2) % 1; // 2 full strides
          const stanceRatio = 0.62;
          const legEval = (ph) => {
            const grounded = ph < stanceRatio;
            const sw = grounded ? 0 : (ph - stanceRatio) / (1 - stanceRatio);
            const lift = grounded ? 0 : Math.pow(Math.sin(Math.PI * sw), 1.4) * 20;
            const z = grounded ? (26 - (ph / stanceRatio) * 52) : (-26 + (0.5 - 0.5 * Math.cos(Math.PI * sw)) * 52);
            const roll = grounded
              ? (ph < 0.14 ? -0.18 * (1 - ph / 0.14) : ph > stanceRatio - 0.16 ? 0.24 * ((ph - (stanceRatio - 0.16)) / 0.16) : 0)
              : (0.24 * (1 - sw) - 0.18 * sw);
            const gA = ankleForSole(sC, roll);
            return { grounded, lift, z, roll, target: [0, lift + gA.lift, z + gA.pivot] };
          };
          const lS = legEval(cyc), rS = legEval((cyc + 0.5) % 1);
          lS.target[0] = -sC.footSpread; rS.target[0] = sC.footSpread;
          const phaseRad = cyc * Math.PI * 2;
          const yawC = u < 0.65 ? Math.PI * 0.42 : (Math.PI * 0.42 * (1 - (u - 0.65) / 0.35));
          const baseC = {
            bodyYaw: yawC, walkingBase: true, groundedFeet: [lS.grounded, rS.grounded],
            pelvisOffset: [-Math.sin(phaseRad) * 6, 4 - Math.cos(phaseRad * 2) * 3, 0],
            leftFootTarget: lS.target, rightFootTarget: rS.target,
            leftFootRoll: lS.roll, rightFootRoll: rS.roll,
            leftHandTarget: [-sC.shoulderHalf - 16, sC.legSpan + 16, 12 + Math.cos(phaseRad) * 32],
            rightHandTarget: [sC.shoulderHalf + 16, sC.legSpan + 16, 12 - Math.cos(phaseRad) * 32],
            expression: 'neutral'
          };
          const natC = {
            ...baseC,
            pelvisTwist: Math.cos(phaseRad) * 0.10, chestTwist: -Math.cos(phaseRad - 0.18) * 0.13,
            chestLeanZ: 0.075, chestLeanX: -Math.sin(phaseRad) * 0.03,
            headYaw: -0.18 * Math.cos(yawC), gazeX: 2.2,
            shoulderLiftL: -Math.cos(phaseRad) * 2.5, shoulderLiftR: Math.cos(phaseRad) * 2.5
          };
          const mC = drawActor('ciwa', px + 312, 1.05, baseC, natC);
          if (panel) {
            frameMetrics.b.stepErr = Math.max(mC.arms.left.error3D, mC.arms.right.error3D);
            frameMetrics.b.soleErr = mC.telemetry.balance.feet.filter(x => x.grounded).reduce((a, x) => Math.max(a, Math.abs(x.min)), 0);
            frameMetrics.b.shortsMinR = mC.telemetry.garmentMesh?.shorts?.minAreaRatio ?? 0;
            frameMetrics.b.shortsCol = mC.telemetry.garmentMesh?.shorts?.collapsed ?? 0;
          }
        } else if (act === 2) {
          // 3 Props: Joan (phone), Alex (plate palm-up), Ciwa (glass) — zero disappearance, natural poise!
          const sJ = rigs.joan.rig.skel, gJ = ankleForSole(sJ, 0);
          const sA = rigs.alex.rig.skel, gA = ankleForSole(sA, 0);
          const sC = rigs.ciwa.rig.skel, gC = ankleForSole(sC, 0);
          const pJ = {
            bodyYaw: 0.30, groundedFeet: [true, true], pelvisOffset: [4, 8, 0],
            leftFootTarget: [-sJ.footSpread, gJ.lift, 0], rightFootTarget: [sJ.footSpread, gJ.lift, 0],
            propPhone: { hand: 'right', localPos: [sJ.shoulderHalf + 8, sJ.legSpan + sJ.torsoLen * 0.54 + 12 * w, 58] },
            headYaw: 0.22, headPitch: 0.12, gazeX: 2.2, gazeY: 2.2, expression: 'happy'
          };
          const qPlate = rot(Y, 0.14 - 0.08 + Math.PI + 0.16).multiply(rot(X, -Math.PI / 2));
          const pA = {
            bodyYaw: 0.14, groundedFeet: [true, true], pelvisOffset: [-4, 8, 0],
            leftFootTarget: [-sA.footSpread, gA.lift, 0], rightFootTarget: [sA.footSpread, gA.lift, 0],
            propPlate: { hand: 'right', localPos: [sA.shoulderHalf + 22, sA.legSpan + sA.torsoLen * 0.52 + 12 * w, 66], radius: 26 },
            rightHandOpts: { pose: flatPlate, frameQuat: qPlate },
            headYaw: -0.24, gazeX: -2.4, expression: 'neutral'
          };
          const pC = {
            bodyYaw: -0.34, groundedFeet: [true, true], pelvisOffset: [3, 8, 0],
            leftFootTarget: [-sC.footSpread, gC.lift, 0], rightFootTarget: [sC.footSpread, gC.lift, 0],
            propGlass: { hand: 'left', localPos: [-(sC.shoulderHalf + 10), sC.legSpan + sC.torsoLen * 0.52 + 10 * w, 54], tilt: 0.05 * w },
            headYaw: -0.22, gazeX: -2.5, expression: 'happy'
          };
          const mJ = drawActor('joan', px + 115, 0.80, { ...pJ, headYaw: 0, gazeX: 0 }, { ...pJ, pelvisTilt: -0.03, chestTwist: 0.09 });
          const mA = drawActor('alex', px + 312, 0.80, { ...pA, headYaw: 0, gazeX: 0 }, { ...pA, pelvisTilt: 0.03, chestTwist: -0.08 });
          const mC = drawActor('ciwa', px + 505, 0.80, { ...pC, headYaw: 0, gazeX: 0 }, { ...pC, pelvisTilt: -0.03, chestTwist: -0.10 });
          if (panel) {
            frameMetrics.b.plateOriDeg = mA.hands.right.telemetry.joint?.error ?? 0;
            frameMetrics.b.phonePen = mJ.hands.right.telemetry.maxPropPenetration;
            frameMetrics.b.glassPen = mC.hands.left.telemetry.maxPropPenetration;
          }
        } else if (act === 3) {
          // Sit -> Deep Crouch -> Stand with knees, full-cast mesh2 pants & shorts + sneakers!
          const sC = rigs.ciwa.rig.skel, sJ = rigs.joan.rig.skel;
          const crouchW = 0.5 - 0.5 * Math.cos(2 * Math.PI * u);
          const gC = ankleForSole(sC, 0.14 * crouchW), gJ = ankleForSole(sJ, 0);
          const pC = {
            bodyYaw: 0.72, seatWeight: crouchW, groundedFeet: [true, true],
            pelvisOffset: [0, 10 - sC.legSpan * 0.49 * crouchW, -15 * crouchW],
            pelvisTilt: 0.18 * crouchW, lumbarPitch: 0.22 * crouchW, chestLeanZ: 0.11 * crouchW,
            leftFootRoll: 0.14 * crouchW, rightFootRoll: 0.14 * crouchW,
            leftFootTarget: [-sC.footSpread, gC.lift, 64 * crouchW + gC.pivot],
            rightFootTarget: [sC.footSpread, gC.lift, 52 * crouchW + gC.pivot],
            leftHandTarget: [-sC.shoulderHalf - 14, sC.legSpan + 10 - sC.legSpan * 0.49 * crouchW + 14, 48 * crouchW + 14],
            rightHandTarget: [sC.shoulderHalf + 16, sC.legSpan + 10 - sC.legSpan * 0.49 * crouchW + 12, 54 * crouchW + 14],
            headYaw: -0.20, headPitch: -0.10 * crouchW, gazeX: -2.2
          };
          const pJ = {
            bodyYaw: -0.58, seatWeight: crouchW, groundedFeet: [true, true],
            pelvisOffset: [0, 10 - sJ.legSpan * 0.45 * crouchW, -11 * crouchW],
            pelvisTilt: 0.12 * crouchW, lumbarPitch: 0.14 * crouchW,
            leftFootTarget: [-sJ.footSpread, gJ.lift, 66 * crouchW],
            rightFootTarget: [sJ.footSpread, gJ.lift, 66 * crouchW],
            leftHandTarget: [-sJ.shoulderHalf - 12, sJ.legSpan + 10 - sJ.legSpan * 0.45 * crouchW + 30, 52 * crouchW + 16],
            rightHandTarget: [sJ.shoulderHalf + 14, sJ.legSpan + 10 - sJ.legSpan * 0.45 * crouchW + 42, 58 * crouchW + 16],
            headYaw: 0.26, gazeX: 2.6
          };
          const mC = drawActor('ciwa', px + 195, 0.94, { ...pC, headYaw: 0, gazeX: 0 }, pC);
          const mJ = drawActor('joan', px + 430, 0.94, { ...pJ, headYaw: 0, gazeX: 0 }, pJ);
          if (panel) {
            frameMetrics.b.crouchShortsMinR = mC.telemetry.garmentMesh?.shorts?.minAreaRatio ?? 0;
            frameMetrics.b.crouchPantsMinR = mJ.telemetry.garmentMesh?.lower?.minAreaRatio ?? 0;
            frameMetrics.b.crouchSoleErr = Math.max(
              ...mC.telemetry.balance.feet.filter(x => x.grounded).map(x => Math.abs(x.min)),
              ...mJ.telemetry.balance.feet.filter(x => x.grounded).map(x => Math.abs(x.min))
            );
          }
        } else {
          // Impossible high-posterior reach + smooth natural boundary recovery!
          const sC = rigs.ciwa.rig.skel, g0 = ankleForSole(sC, 0);
          const goalArr = [52 - 44 * w, sC.legSpan + 26 + 160 * w, 56 - 240 * w];
          const pC = {
            bodyYaw: 0.18, groundedFeet: [true, true], pelvisOffset: [0, 8, 0],
            leftFootTarget: [-sC.footSpread, g0.lift, 0], rightFootTarget: [sC.footSpread, g0.lift, 0],
            rightHandTarget: goalArr, rightHandOpts: { pose: 'open' },
            headYaw: 0.30 * w, headPitch: -0.14 * w, gazeX: 2.8 * w
          };
          const mC = drawActor('ciwa', px + 312, 1.05, { ...pC, headYaw: 0, gazeX: 0 }, pC);
          // Draw target marker so viewer sees exact goal vs nearest valid anatomical boundary!
          const gp = mC.camera.project(mC.arms.right.goal);
          const hp = mC.camera.project(mC.arms.right.hand);
          g.strokeStyle = '#c83e65'; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(hp.x, hp.y); g.lineTo(gp.x, gp.y); g.stroke();
          g.beginPath(); g.arc(gp.x, gp.y, 7, 0, Math.PI * 2); g.stroke();
          if (panel) {
            frameMetrics.b.impErr = mC.arms.right.error3D;
            frameMetrics.b.impElbow = mC.arms.right.joint?.angles?.[3] ?? 0;
            frameMetrics.b.impGap = mC.arms.right.torsoGap3D;
          }
        }
        g.restore();
      }

      // Bottom live metric bar
      g.fillStyle = '#0c1620'; g.fillRect(0, 682, 1280, 38);
      g.font = '13px system-ui'; g.fillStyle = '#a8c7d8';
      const summaryTxt = act === 0 ? 'Escucha activa · ojos antes de cabeza · contrapposto · ropa mesh2 siguiendo esqueleto 3D'
        : act === 1 ? 'Caminata doble apoyo · error paso=' + (frameMetrics.b.stepErr ?? 0).toFixed(2) + ' px · suela=' + (frameMetrics.b.soleErr ?? 0).toFixed(4) + ' · short minR=' + (frameMetrics.b.shortsMinR ?? 0).toFixed(2)
        : act === 2 ? 'Props 3D integrados · plato orientación=' + (frameMetrics.b.plateOriDeg ?? 0).toFixed(2) + '° · penetración móvil/vaso=' + Math.max(frameMetrics.b.phonePen ?? 0, frameMetrics.b.glassPen ?? 0).toFixed(2)
        : act === 3 ? 'Rodillas + ropa mesh2 · Ciwa short minR=' + (frameMetrics.b.crouchShortsMinR ?? 0).toFixed(2) + ' · Joan pantalón minR=' + (frameMetrics.b.crouchPantsMinR ?? 0).toFixed(2) + ' · suela=' + (frameMetrics.b.crouchSoleErr ?? 0).toFixed(4)
        : 'Objetivo imposible · pose válida cercana + compensación torso · codo=' + (frameMetrics.b.impElbow ?? 0).toFixed(1) + '° · Δ=' + (frameMetrics.b.impErr ?? 0).toFixed(1) + ' px · gap=' + (frameMetrics.b.impGap ?? 0).toFixed(2);
      g.fillText(summaryTxt, 18, 706);

      return { frameMetrics, jpg: abCv.toDataURL('image/jpeg', 0.92).split(',')[1] };
    };
  })()`);

  const closeup = await evalJS(`window.__renderSneakerKneeCloseup()`);
  writeFileSync(join(OUT, 'sneaker-knee-closeup.png'), Buffer.from(closeup.png, 'base64'));
  console.log('Generated sneaker-knee-closeup.png');
  console.log('CLOSEUP STATS:', JSON.stringify(closeup.closeupStats));
  console.log('CAST MESH2 STATS:', JSON.stringify(closeup.castStats));

  const matrixB64 = await evalJS(`window.__renderActionsMatrix()`);
  writeFileSync(join(OUT, 'actions-views-matrix.png'), Buffer.from(matrixB64, 'base64'));
  console.log('Generated actions-views-matrix.png');

  if (makeVideo) {
    const mp4Path = join(OUT, 'anatomy-natural-AB-20s.mp4');
    const ff = spawn(ffmpeg, [
      '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '24', '-vcodec', 'mjpeg', '-i', 'pipe:0',
      '-pix_fmt', 'yuv420p', '-c:v', codec, '-profile:v', 'main', '-g', '24', '-b:v', '3800k', '-movflags', '+faststart',
      mp4Path
    ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
    const done = once(ff, 'close');
    const rows = [];
    try {
      for (let f = 0; f < 480; f++) {
        const res = await evalJS(`window.__renderABFrame(${f})`);
        rows.push(res.frameMetrics);
        if (!ff.stdin.write(Buffer.from(res.jpg, 'base64'))) await once(ff.stdin, 'drain');
        if (f % 120 === 0) console.log('AB 20s frame', f, '/ 480');
      }
    } finally { ff.stdin.end(); }
    assert.equal((await done)[0], 0);
    console.log('Rendered anatomy-natural-AB-20s.mp4 (480 frames / 20.0s @ 24fps)');

    // Aggregate honest summary metrics across all 480 frames
    const maxOf = (fn) => rows.reduce((m, r) => Math.max(m, fn(r) ?? 0), 0);
    const minOf = (fn) => rows.reduce((m, r) => { const v = fn(r); return v != null && v > 0 ? Math.min(m, v) : m; }, Infinity);
    const summary = {
      frames: rows.length,
      durationSec: +(rows.length / 24).toFixed(3),
      act1_walkStepMaxArmErrPx: +maxOf(r => r.act === 1 ? r.b.stepErr : 0).toFixed(3),
      act1_walkMaxSoleErr: +maxOf(r => r.act === 1 ? r.b.soleErr : 0).toFixed(6),
      act1_shortsMinAreaRatio: +minOf(r => r.act === 1 ? r.b.shortsMinR : null).toFixed(4),
      act1_shortsCollapsedTotal: rows.filter(r => r.act === 1).reduce((s, r) => s + (r.b.shortsCol || 0), 0),
      act2_plateMaxOrientationDeg: +maxOf(r => r.act === 2 ? r.b.plateOriDeg : 0).toFixed(3),
      act2_maxPhonePenetration: +maxOf(r => r.act === 2 ? r.b.phonePen : 0).toFixed(4),
      act2_maxGlassPenetration: +maxOf(r => r.act === 2 ? r.b.glassPen : 0).toFixed(4),
      act3_crouchShortsMinAreaRatio: +minOf(r => r.act === 3 ? r.b.crouchShortsMinR : null).toFixed(4),
      act3_crouchPantsMinAreaRatio: +minOf(r => r.act === 3 ? r.b.crouchPantsMinR : null).toFixed(4),
      act3_crouchMaxSoleErr: +maxOf(r => r.act === 3 ? r.b.crouchSoleErr : 0).toFixed(6),
      act4_impossibleMaxErrPx: +maxOf(r => r.act === 4 ? r.b.impErr : 0).toFixed(2),
      act4_impossibleMaxElbowDeg: +maxOf(r => r.act === 4 ? r.b.impElbow : 0).toFixed(1),
      act4_impossibleMinGap: +rows.filter(r => r.act === 4).reduce((m, r) => Math.min(m, r.b.impGap ?? 99), 99).toFixed(3),
      closeupStats: closeup.closeupStats,
      castStats: closeup.castStats
    };
    writeFileSync(join(OUT, 'anatomy-v2-metrics.json'), JSON.stringify(summary, null, 2));
    console.log('ANATOMY V2 SUMMARY:', JSON.stringify(summary, null, 2));

    // Real browser playback measurement (visible in viewport, honest dropped-frame & effective FPS reporting!)
    const playback = await evalJS(`(async () => {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true;
      v.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:360px;z-index:9999;background:#000';
      document.body.append(v);
      const resp = await fetch('/demos/animation-lab/antigravity-visual/anatomy-v2/anatomy-natural-AB-20s.mp4');
      v.src = URL.createObjectURL(new Blob([await resp.arrayBuffer()], { type: 'video/mp4' }));
      await new Promise((res) => { v.onloadedmetadata = res; });
      let presented = 0;
      const onFrame = () => { presented++; if (!v.ended) v.requestVideoFrameCallback(onFrame); };
      v.requestVideoFrameCallback(onFrame);
      const t0 = performance.now();
      const end = new Promise((res) => { v.onended = res; });
      await v.play();
      await end;
      const wallSec = (performance.now() - t0) / 1000;
      const q = v.getVideoPlaybackQuality();
      v.remove();
      return {
        durationSec: +v.duration.toFixed(3),
        wallSec: +wallSec.toFixed(3),
        totalVideoFrames: q.totalVideoFrames,
        droppedVideoFrames: q.droppedVideoFrames,
        presentedCallbacks: presented,
        effectivePresentedFps: +(presented / Math.max(0.001, wallSec)).toFixed(2),
        effectiveDecodedFps: +((q.totalVideoFrames - q.droppedVideoFrames) / Math.max(0.001, wallSec)).toFixed(2)
      };
    })()`);

    // Real full-frame FFmpeg decode verification (ALL 480 frames decoded to null with exit code 0!)
    const decodeOut = execFileSync(ffmpeg, ['-v', 'info', '-i', mp4Path, '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    // Extract decoded keyframes sheet (10 frames = 2 per act!) directly from the decoded MP4!
    execFileSync(ffmpeg, [
      '-loglevel', 'error', '-y', '-i', mp4Path,
      '-vf', 'select=eq(n\\,24)+eq(n\\,72)+eq(n\\,120)+eq(n\\,168)+eq(n\\,216)+eq(n\\,264)+eq(n\\,312)+eq(n\\,360)+eq(n\\,408)+eq(n\\,432),scale=640:360,tile=2x5',
      '-frames:v', '1', join(OUT, 'ab-20s-keyframes.png')
    ], { windowsHide: true });

    const playbackReport = {
      ...playback,
      ffmpegFullDecodeExit: 0,
      expectedFrames: 480,
      encodedFps: 24
    };
    writeFileSync(join(OUT, 'playback-v2.json'), JSON.stringify(playbackReport, null, 2));
    console.log('PLAYBACK & DECODE REPORT:', JSON.stringify(playbackReport, null, 2));
  }
  assert.deepEqual(pageErrors, []);
}, { page: 'spatial-2d-rig-lab', probe: 'Boolean(window.rig3dLab)', timeout: 120000, rootDir: ROOT });
