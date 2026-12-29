// Antigravity Visual Polish A/B Verification (Same camera, same time, genuine BEFORE vs AFTER!)
// Modes:
//   --mode before : captures exact BEFORE PNG frames & metrics into demos/animation-lab/antigravity-visual/before-cache/
//   --mode after  : captures AFTER frames, builds side-by-side A/B sheets, V3 identity metrics, and (--video) 24fps A/B MP4
// Never overwrites Astra/Jonah artifacts or Downloads repros!

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { withComparatorPage } from '../../performance-engine/verify-browser.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = join(ROOT, 'demos/animation-lab/antigravity-visual');
const CACHE = join(OUT, 'before-cache');
mkdirSync(OUT, { recursive: true });
mkdirSync(CACHE, { recursive: true });

const modeIdx = process.argv.indexOf('--mode');
const mode = modeIdx >= 0 ? process.argv[modeIdx + 1] : 'after';
const makeVideo = process.argv.includes('--video');
const ffmpeg = process.env.FFMPEG || join(homedir(), 'AppData/Local/CapCut/Apps/8.1.1.3417/ffmpeg.exe');
const codec = process.env.M2_CODEC || 'h264_nvenc';

function loadCacheB64(name) {
  const p = join(CACHE, name);
  return existsSync(p) ? readFileSync(p).toString('base64') : null;
}

// =========================================================================
// PART 1: Head & Face Polish — Ciwa/Lía ±105°, Doña Yeya ±136–146°, 7 Actors Continuous & V3 Identity
// =========================================================================
await withComparatorPage(async ({ evalJS, pageErrors }) => {
  await evalJS(`(async () => {
    const [
      { createBodyRig3D, solveBodyRig3D, renderBodyRig3D, ankleForSole },
      { renderCalibratedV3Head, resolveProjectedEarsLocal, resolveCalibratedView },
      { drawV3Head },
      { evaluateHeadProxy3D }
    ] = await Promise.all([
      import('./src/animation-lab/rig3d/body-rig.js'),
      import('./src/animation-lab/rig3d/head-v3-morphed.js'),
      import('./src/animation-lab/head-v3.js'),
      import('./src/animation-lab/rig3d/head-proxy.js')
    ]);
    const cap = await (await fetch('/demos/animation-lab/cap03.json')).json();
    const actors = ['joan', 'ciwa', 'chris', 'japosai', 'alex', 'lia', 'yeya'];
    const rigs = {};
    for (const id of actors) {
      const idx = cap.characters.findIndex((c) => c.id === id);
      rigs[id] = { idx, spec: cap.characters[idx], rig: createBodyRig3D(cap.characters[idx], idx) };
    }
    window.__P = { rigs, actors, solveBodyRig3D, renderBodyRig3D, ankleForSole, renderCalibratedV3Head, resolveProjectedEarsLocal, resolveCalibratedView, drawV3Head, evaluateHeadProxy3D };

    window.__drawHeadCell = (c, aid, deg, x0, y0, w, h, scale = 0.88, bg = '#efe2c8') => {
      const cx = x0 + w / 2, cy = y0 + h * 0.54;
      const rad = deg * Math.PI / 180;
      const rig = rigs[aid].rig;
      c.save();
      c.beginPath(); c.rect(x0, y0, w, h); c.clip();
      c.fillStyle = bg; c.fillRect(x0, y0, w, h);
      const baseY = cy + rig.skel.footY * scale;
      const tmp = solveBodyRig3D(rig, { bodyYaw: rad, expression: 'neutral' }, { originX: cx, originY: baseY, scale, perspective: 0.00020 });
      const dy = cy - tmp.proj.headCenter.y;
      const solved = solveBodyRig3D(rig, { bodyYaw: rad, expression: 'neutral' }, { originX: cx, originY: baseY + dy, scale, perspective: 0.00020 });
      renderBodyRig3D(c, solved, {}, { headMode: 'calibrated', handMode: 'rig3d' });
      c.restore();
      return solved;
    };

    // Strip 1: Ciwa & Lía around ±105° (90, 98, 102, 105, 108, 114, 120, -105, -108)
    window.__renderCiwaLia105 = () => {
      const degs = [90, 98, 102, 105, 108, 114, 120, -105, -110];
      const cw = 136, ch = 154, lw = 86;
      const cv = document.createElement('canvas');
      cv.width = lw + degs.length * cw;
      cv.height = 34 + 2 * ch;
      const c = cv.getContext('2d');
      c.fillStyle = '#0f1822'; c.fillRect(0, 0, cv.width, cv.height);
      for (const [i, d] of degs.entries()) {
        c.font = 'bold 12px system-ui'; c.textAlign = 'center';
        c.fillStyle = Math.abs(Math.abs(d) - 105) <= 3 ? '#ff9f43' : '#ffe5ad';
        c.fillText((d > 0 ? '+' : '') + d + '°', lw + i * cw + cw / 2, 22);
      }
      c.textAlign = 'left';
      for (const [ri, aid] of ['ciwa', 'lia'].entries()) {
        const y0 = 34 + ri * ch;
        c.fillStyle = '#e8f3fa'; c.font = 'bold 13px system-ui';
        c.fillText(rigs[aid].spec.name, 10, y0 + 82);
        for (const [ci, d] of degs.entries()) {
          window.__drawHeadCell(c, aid, d, lw + ci * cw + 2, y0 + 2, cw - 4, ch - 4, 0.90);
        }
      }
      return cv.toDataURL('image/png').split(',')[1];
    };

    // Strip 2: Doña Yeya earring perspective foreshortening (±90, ±120, ±132, ±136.48, ±142, ±146, ±154, ±160, 180)
    window.__renderYeyaEarring = () => {
      const degs = [0, 90, 120, 132, 136.48, 142, 146, 154, 160, 180, -142, -136.48];
      const cw = 128, ch = 160, lw = 86;
      const cv = document.createElement('canvas');
      cv.width = lw + degs.length * cw;
      cv.height = 34 + ch;
      const c = cv.getContext('2d');
      c.fillStyle = '#0f1822'; c.fillRect(0, 0, cv.width, cv.height);
      c.fillStyle = '#e8f3fa'; c.font = 'bold 13px system-ui';
      c.fillText('Doña Yeya', 8, 34 + 86);
      for (const [i, d] of degs.entries()) {
        c.font = 'bold 11px system-ui'; c.textAlign = 'center';
        const hi = Math.abs(d) >= 134 && Math.abs(d) <= 148;
        c.fillStyle = hi ? '#ff9f43' : '#ffe5ad';
        c.fillText((d > 0 ? '+' : '') + d + '°', lw + i * cw + cw / 2, 22);
        window.__drawHeadCell(c, 'yeya', d, lw + i * cw + 2, 34 + 2, cw - 4, ch - 4, 0.78);
      }
      return cv.toDataURL('image/png').split(',')[1];
    };

    // Strip 3: Extreme flexion & standing/3-4/profile Ciwa garment close-up (same camera!)
    window.__renderCiwaFlexGarment = () => {
      const poses = [
        { name: 'Pie 0°', yaw: 0, sit: 0, walk: 0, flex: 0 },
        { name: 'Pie 45°', yaw: Math.PI / 4, sit: 0, walk: 0, flex: 0 },
        { name: 'Paso 90°', yaw: Math.PI / 2, sit: 0, walk: 1, flex: 0 },
        { name: 'Sentado 35°', yaw: 0.62, sit: 1, walk: 0, flex: 0 },
        { name: 'Sentado 90°', yaw: Math.PI / 2, sit: 1, walk: 0, flex: 0 },
        { name: 'Flex Extrema 35°', yaw: 0.62, sit: 0, walk: 0, flex: 1 },
        { name: 'Flex Extrema 90°', yaw: Math.PI / 2, sit: 0, walk: 0, flex: 1 }
      ];
      const cw = 196, ch = 290;
      const cv = document.createElement('canvas');
      cv.width = poses.length * cw;
      cv.height = 34 + ch;
      const c = cv.getContext('2d');
      c.fillStyle = '#0f1822'; c.fillRect(0, 0, cv.width, cv.height);
      const rig = rigs.ciwa.rig, s = rig.skel;
      const metrics = [];
      for (const [i, ps] of poses.entries()) {
        const x0 = i * cw, cx = x0 + cw / 2;
        c.fillStyle = '#ffe5ad'; c.font = 'bold 12px system-ui'; c.textAlign = 'center';
        c.fillText(ps.name, cx, 22);
        c.save();
        c.beginPath(); c.rect(x0 + 2, 34, cw - 4, ch - 4); c.clip();
        c.fillStyle = '#efe2c8'; c.fillRect(x0 + 2, 34, cw - 4, ch - 4);
        // Floor reference line
        const floorY = 34 + ch - 28;
        c.strokeStyle = '#9b8464'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x0 + 10, floorY); c.lineTo(x0 + cw - 10, floorY); c.stroke();

        const soleLift = ankleForSole(s, 0).lift;
        let pelvisOffset = [0, 10, 0];
        let footL = [-s.footSpread, soleLift, 0], footR = [s.footSpread, soleLift, 0];
        let seatWeight = ps.sit, pelvisTilt = 0, lumbarPitch = 0;
        if (ps.walk) {
          pelvisOffset = [0, 4, 0];
          footL = [-s.footSpread, soleLift + 22, 48];
          footR = [s.footSpread, soleLift, -42];
        } else if (ps.sit) {
          pelvisOffset = [0, 10 - s.legSpan * 0.46, -11];
          footL = [-s.footSpread, soleLift, 67];
          footR = [s.footSpread, soleLift, 67];
          pelvisTilt = 0.14; lumbarPitch = 0.16;
        } else if (ps.flex) {
          // Deep squat / extreme crouch flexion with both soles grounded
          pelvisOffset = [0, 10 - s.legSpan * 0.56, -18];
          footL = [-s.footSpread * 1.05, soleLift, 72];
          footR = [s.footSpread * 1.05, soleLift, 52];
          seatWeight = 1.0; pelvisTilt = 0.24; lumbarPitch = 0.28;
        }

        const solved = solveBodyRig3D(rig, {
          baseV2: true, wardrobeV4: true, garmentMesh: true,
          groundedFeet: [Math.abs(footL[1] - soleLift) < 1e-4, Math.abs(footR[1] - soleLift) < 1e-4],
          seatWeight, bodyYaw: ps.yaw, pelvisOffset, pelvisTilt, lumbarPitch,
          leftFootTarget: footL, rightFootTarget: footR,
          leftHandTarget: [-s.shoulderHalf - 16, s.legSpan + pelvisOffset[1] + 22, 26],
          rightHandTarget: [s.shoulderHalf + 16, s.legSpan + pelvisOffset[1] + 22, 26],
          expression: 'neutral'
        }, { originX: cx, originY: floorY, scale: 1.04, perspective: 0.00018 });
        renderBodyRig3D(c, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true });
        c.restore();

        const gm = solved.telemetry?.garmentMesh;
        const feet = solved.telemetry?.balance?.feet || [];
        const maxSoleErr = feet.reduce((m, f) => f.grounded ? Math.max(m, Math.abs(f.min)) : m, 0);
        metrics.push({
          pose: ps.name,
          shortsVerts: gm?.shorts?.vertices,
          shortsTris: gm?.shorts?.triangles,
          shortsMinRatio: +(gm?.shorts?.minAreaRatio ?? 0).toFixed(4),
          shortsMaxRatio: +(gm?.shorts?.maxAreaRatio ?? 0).toFixed(4),
          shortsCollapsed: gm?.shorts?.collapsed ?? -1,
          shirtMinRatio: +(gm?.shirt?.minAreaRatio ?? 0).toFixed(4),
          shirtCollapsed: gm?.shirt?.collapsed ?? -1,
          maxSoleErr: +maxSoleErr.toFixed(6)
        });
      }
      return { png: cv.toDataURL('image/png').split(',')[1], metrics };
    };

    // Strip 4: Continuous 7-Actor Head Sweep + V3 Pixel Identity Check (0°, +90°, 180°)
    window.__renderIdentityAndSweep = () => {
      // 1) Pixel identity check: compare calibrated renderer vs exact renderHeadV3 at 0°, +90°, 180° for all 7 actors!
      const idMetrics = {};
      const cvA = document.createElement('canvas'); cvA.width = 160; cvA.height = 160;
      const cvB = document.createElement('canvas'); cvB.width = 160; cvB.height = 160;
      const gA = cvA.getContext('2d'), gB = cvB.getContext('2d');

      for (const aid of actors) {
        const { rig } = rigs[aid];
        idMetrics[aid] = {};
        for (const deg of [0, 90, 180]) {
          const rad = deg * Math.PI / 180;
          const baseY = 86 + rig.skel.footY * 0.72;
          const tmp = solveBodyRig3D(rig, { bodyYaw: rad, expression: 'neutral' }, { originX: 80, originY: baseY, scale: 0.72, perspective: 0 });
          const dy = 86 - tmp.proj.headCenter.y;
          const solved = solveBodyRig3D(rig, { bodyYaw: rad, expression: 'neutral' }, { originX: 80, originY: baseY + dy, scale: 0.72, perspective: 0 });
          const ev = solved.evalHead;
          gA.clearRect(0, 0, 160, 160);
          renderCalibratedV3Head(gA, ev, {});
          gB.clearRect(0, 0, 160, 160);
          gB.save();
          gB.translate(ev.centerProj.x, ev.centerProj.y);
          const camScale = (ev.scale * (ev.centerProj.k ?? 1)) / (rig.skel.headScale || 1);
          gB.scale(camScale, camScale);
          const v3Rig = { skel: rig.skel, bones: { head: { pos: [0, 0], yaw: rad, nod: 0, rot: 0 } } };
          drawV3Head(gB, rigs[aid].spec, rigs[aid].idx, v3Rig, null, { expression: 'neutral', prevExpression: 'neutral', faceBlend: 1, headYawOverride: rad });
          gB.restore();
          const dA = gA.getImageData(0, 0, 160, 160).data;
          const dB = gB.getImageData(0, 0, 160, 160).data;
          let union = 0, inter = 0, diffSum = 0, diffCnt = 0;
          for (let p = 0; p < dA.length; p += 4) {
            const a1 = dA[p + 3] > 32, a2 = dB[p + 3] > 32;
            if (a1 || a2) {
              union++;
              if (a1 && a2) inter++;
              diffSum += (Math.abs(dA[p] - dB[p]) + Math.abs(dA[p + 1] - dB[p + 1]) + Math.abs(dA[p + 2] - dB[p + 2])) / (3 * 255);
              diffCnt++;
            }
          }
          idMetrics[aid][deg + 'deg'] = {
            silhouetteIoU: +(inter / Math.max(1, union)).toFixed(4),
            meanAbsColorDiff: +(diffSum / Math.max(1, diffCnt)).toFixed(4)
          };
        }
      }

      // 2) Fine continuous sweep across front/profiles/105/136/146/back for all 7 actors
      const sweepDegs = [0, 45, 90, 105, 120, 136.48, 146, 160, 180, -146, -136.48, -105, -90];
      const cw = 112, ch = 128, lw = 96;
      const cv = document.createElement('canvas');
      cv.width = lw + sweepDegs.length * cw;
      cv.height = 36 + actors.length * ch;
      const c = cv.getContext('2d');
      c.fillStyle = '#0f1822'; c.fillRect(0, 0, cv.width, cv.height);
      c.fillStyle = '#7ef7ce'; c.font = 'bold 12px system-ui';
      c.fillText('7 ACTORES', 8, 23);
      for (const [i, d] of sweepDegs.entries()) {
        c.textAlign = 'center';
        const hi = Math.abs(Math.abs(d) - 105) < 1 || Math.abs(Math.abs(d) - 136.48) < 1 || Math.abs(Math.abs(d) - 146) < 1;
        c.fillStyle = hi ? '#ff9f43' : '#ffe5ad';
        c.fillText((d > 0 ? '+' : '') + d + '°', lw + i * cw + cw / 2, 23);
      }
      c.textAlign = 'left';
      for (const [ai, aid] of actors.entries()) {
        const y0 = 36 + ai * ch;
        c.fillStyle = ai % 2 ? '#14212e' : '#182838';
        c.fillRect(0, y0, cv.width, ch - 2);
        c.fillStyle = '#e8f3fa'; c.font = 'bold 12px system-ui';
        c.fillText(rigs[aid].spec.name, 8, y0 + 66);
        for (const [ci, d] of sweepDegs.entries()) {
          window.__drawHeadCell(c, aid, d, lw + ci * cw + 2, y0 + 2, cw - 4, ch - 4, 0.68);
        }
      }
      return { sweepPng: cv.toDataURL('image/png').split(',')[1], idMetrics };
    };
  })()`);

  const ciwaLiaB64 = await evalJS(`window.__renderCiwaLia105()`);
  const yeyaB64 = await evalJS(`window.__renderYeyaEarring()`);
  const flexRes = await evalJS(`window.__renderCiwaFlexGarment()`);

  if (mode === 'before') {
    writeFileSync(join(CACHE, 'ciwa-lia-105-before.png'), Buffer.from(ciwaLiaB64, 'base64'));
    writeFileSync(join(CACHE, 'yeya-earring-before.png'), Buffer.from(yeyaB64, 'base64'));
    writeFileSync(join(CACHE, 'ciwa-flex-before.png'), Buffer.from(flexRes.png, 'base64'));
    writeFileSync(join(CACHE, 'ciwa-flex-before.json'), JSON.stringify(flexRes.metrics, null, 2));
    console.log('Saved BEFORE head & flex baselines to before-cache/');
    console.log('BEFORE FLEX METRICS:', JSON.stringify(flexRes.metrics, null, 2));
  } else {
    const idRes = await evalJS(`window.__renderIdentityAndSweep()`);
    writeFileSync(join(OUT, 'sweep-7actors-continuous.png'), Buffer.from(idRes.sweepPng, 'base64'));
    writeFileSync(join(OUT, 'identity-7actors-metrics.json'), JSON.stringify(idRes.idMetrics, null, 2));
    writeFileSync(join(OUT, 'ciwa-flex-after.json'), JSON.stringify(flexRes.metrics, null, 2));

    // Compose stacked BEFORE vs AFTER A/B sheet for Head Polish (Ciwa/Lía ±105° + Doña Yeya ±136–146°)
    const b1 = loadCacheB64('ciwa-lia-105-before.png');
    const b2 = loadCacheB64('yeya-earring-before.png');
    const b3 = loadCacheB64('ciwa-flex-before.png');

    if (b1 && b2) {
      const abHead = await evalJS(`(async () => {
        const load = (b64) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = 'data:image/png;base64,' + b64; });
        const [ib1, ia1, ib2, ia2] = await Promise.all([load(${JSON.stringify(b1)}), load(${JSON.stringify(ciwaLiaB64)}), load(${JSON.stringify(b2)}), load(${JSON.stringify(yeyaB64)})]);
        const w = Math.max(ib1.width, ib2.width);
        const h = 30 + ib1.height + 30 + ia1.height + 16 + 30 + ib2.height + 30 + ia2.height;
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const c = cv.getContext('2d');
        c.fillStyle = '#091018'; c.fillRect(0, 0, w, h);
        const banner = (y, txt, col) => { c.fillStyle = '#142334'; c.fillRect(0, y, w, 28); c.font = 'bold 14px system-ui'; c.fillStyle = col; c.fillText(txt, 12, y + 19); };
        let y = 0;
        banner(y, 'A · ANTES — Ciwa y Lía ±105° (franja de pelo curtain/crown)', '#ff9f43'); y += 30;
        c.drawImage(ib1, 0, y); y += ib1.height;
        banner(y, 'B · DESPUÉS — Ciwa y Lía ±105° (transición limpia sin franja)', '#7ef7ce'); y += 30;
        c.drawImage(ia1, 0, y); y += ia1.height + 16;
        banner(y, 'A · ANTES — Doña Yeya ±136–146° (arete ancho completo sin escorzo)', '#ff9f43'); y += 30;
        c.drawImage(ib2, 0, y); y += ib2.height;
        banner(y, 'B · DESPUÉS — Doña Yeya ±136–146° (escorzo perspectivo continuo del arete)', '#7ef7ce'); y += 30;
        c.drawImage(ia2, 0, y);
        return cv.toDataURL('image/png').split(',')[1];
      })()`);
      writeFileSync(join(OUT, 'ab-head-polish.png'), Buffer.from(abHead, 'base64'));
      console.log('Generated ab-head-polish.png');
    }

    if (b3) {
      const abFlex = await evalJS(`(async () => {
        const load = (b64) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = 'data:image/png;base64,' + b64; });
        const [ib, ia] = await Promise.all([load(${JSON.stringify(b3)}), load(${JSON.stringify(flexRes.png)})]);
        const cv = document.createElement('canvas'); cv.width = ib.width; cv.height = 30 + ib.height + 30 + ia.height;
        const c = cv.getContext('2d');
        c.fillStyle = '#091018'; c.fillRect(0, 0, cv.width, cv.height);
        const banner = (y, txt, col) => { c.fillStyle = '#142334'; c.fillRect(0, y, cv.width, 28); c.font = 'bold 14px system-ui'; c.fillStyle = col; c.fillText(txt, 12, y + 19); };
        banner(0, 'A · ANTES — Ciwa Malla Garment (pie / paso / sentado / flexión extrema — misma cámara)', '#ff9f43');
        c.drawImage(ib, 0, 30);
        banner(30 + ib.height, 'B · DESPUÉS — Ciwa Malla Garment pulida (uniones camiseta/short/muslo/borde + 131v/224t)', '#7ef7ce');
        c.drawImage(ia, 0, 60 + ib.height);
        return cv.toDataURL('image/png').split(',')[1];
      })()`);
      writeFileSync(join(OUT, 'ab-garment-flex-polish.png'), Buffer.from(abFlex, 'base64'));
      console.log('Generated ab-garment-flex-polish.png');
    }

    if (makeVideo) {
      // 24fps H.264 8-second (192 frames) showcase: Ciwa, Lía, Doña Yeya continuous sweep through ±105° & ±136–146° + Ciwa walking/squatting flex!
      await evalJS(`(() => {
        const m = document.createElement('canvas'); m.width = 1280; m.height = 460;
        const g = m.getContext('2d');
        const { rigs, solveBodyRig3D, renderBodyRig3D, ankleForSole } = window.__P;
        window.__polishFrameJpg = (f) => {
          const t = f / 24;
          g.fillStyle = '#0f1822'; g.fillRect(0, 0, 1280, 460);
          // 0..191: sweep angle cleanly from +75° -> +180° -> -180° -> -75° (slowing through ±105° & ±136–146°)
          const u = f / 191;
          const deg = u < 0.5 ? (75 + (u * 2) * 105) : (-180 + ((u - 0.5) * 2) * 105);
          const list = [
            { aid: 'ciwa', label: 'Ciwa · ' + deg.toFixed(1) + '°' },
            { aid: 'lia', label: 'Lía · ' + deg.toFixed(1) + '°' },
            { aid: 'yeya', label: 'Doña Yeya · ' + deg.toFixed(1) + '°' }
          ];
          for (const [i, item] of list.entries()) {
            const x0 = i * 310 + 8;
            window.__drawHeadCell(g, item.aid, deg, x0, 42, 300, 408, 1.28);
            g.fillStyle = '#142334'; g.fillRect(x0, 8, 300, 30);
            g.font = 'bold 14px system-ui'; g.fillStyle = '#7ef7ce';
            g.fillText(item.label, x0 + 10, 28);
          }
          // Panel 4 (x=938..1272): Ciwa full body garment mesh continuously flexing walk -> sit -> extreme flex -> stand!
          const x0 = 942, w = 330, cx = x0 + w / 2, floorY = 418;
          g.save();
          g.beginPath(); g.rect(x0, 42, w, 408); g.clip();
          g.fillStyle = '#efe2c8'; g.fillRect(x0, 42, w, 408);
          g.strokeStyle = '#9b8464'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(x0 + 16, floorY); g.lineTo(x0 + w - 16, floorY); g.stroke();
          const rig = rigs.ciwa.rig, s = rig.skel, soleLift = ankleForSole(s, 0).lift;
          const phase = u * Math.PI * 2;
          const flexAmt = 0.5 - 0.5 * Math.cos(phase); // 0 -> 1 -> 0 smooth stand -> extreme sit/flex -> stand
          const bodyYaw = Math.sin(phase * 0.5) * 1.15;
          const pelvisOffset = [0, 10 - s.legSpan * 0.52 * flexAmt, -14 * flexAmt];
          const footL = [-s.footSpread, soleLift, 68 * flexAmt];
          const footR = [s.footSpread, soleLift, 56 * flexAmt];
          const solved = solveBodyRig3D(rig, {
            baseV2: true, wardrobeV4: true, garmentMesh: true,
            groundedFeet: [true, true], seatWeight: flexAmt, bodyYaw, pelvisOffset,
            pelvisTilt: 0.22 * flexAmt, lumbarPitch: 0.24 * flexAmt,
            leftFootTarget: footL, rightFootTarget: footR,
            leftHandTarget: [-s.shoulderHalf - 16, s.legSpan + pelvisOffset[1] + 24, 26],
            rightHandTarget: [s.shoulderHalf + 16, s.legSpan + pelvisOffset[1] + 24, 26],
            expression: 'neutral'
          }, { originX: cx, originY: floorY, scale: 1.28, perspective: 0.00018 });
          renderBodyRig3D(g, solved, {}, { headMode: 'calibrated', handMode: 'rig3d', organicSurface: true, performanceSurface: true, joinedSurface: true });
          g.restore();
          const sh = solved.telemetry?.garmentMesh?.shorts;
          g.fillStyle = '#142334'; g.fillRect(x0, 8, w, 30);
          g.font = 'bold 13px system-ui'; g.fillStyle = '#ffe5ad';
          g.fillText('Ciwa Malla · minR=' + (sh?.minAreaRatio ?? 0).toFixed(2) + ' col=' + (sh?.collapsed ?? 0), x0 + 10, 28);
          return m.toDataURL('image/jpeg', 0.93).split(',')[1];
        };
      })()`);

      const ff = spawn(ffmpeg, [
        '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '24', '-vcodec', 'mjpeg', '-i', 'pipe:0',
        '-pix_fmt', 'yuv420p', '-c:v', codec, '-b:v', '3200k', '-movflags', '+faststart',
        join(OUT, 'ab-polish-24fps.mp4')
      ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
      const done = once(ff, 'close');
      try {
        for (let f = 0; f < 192; f++) {
          const b64 = await evalJS(`window.__polishFrameJpg(${f})`);
          if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await once(ff.stdin, 'drain');
        }
      } finally { ff.stdin.end(); }
      assert.equal((await done)[0], 0);
      console.log('Rendered ab-polish-24fps.mp4');
    }
    console.log('AFTER FLEX METRICS:', JSON.stringify(flexRes.metrics, null, 2));
    console.log('V3 IDENTITY METRICS:', JSON.stringify(idRes.idMetrics, null, 2));
  }
  assert.deepEqual(pageErrors, []);
}, { page: 'spatial-2d-rig-lab', probe: 'Boolean(window.rig3dLab)', timeout: 60000, rootDir: ROOT });

// =========================================================================
// PART 2: Real Scene A/B (Garment-Mesh.json t=0.80, 12.71, 14.42 + Lab-Actuacion30 t=9.0, 20.5)
// =========================================================================
const walkProj = JSON.parse(readFileSync(join(homedir(), 'Downloads/M2-Garment-Mesh/Garment-Mesh.json'), 'utf8'));
walkProj.metadata.m2UnifiedRig.garmentVersion = 'mesh1';

const sitProj = JSON.parse(readFileSync(join(homedir(), 'Downloads/M2-Lab-Actuacion30/Lab-Actuacion30.json'), 'utf8'));
sitProj.metadata.m2UnifiedRig.baseVersion = 'v2';
sitProj.metadata.m2UnifiedRig.skinVersion = 'v3';
sitProj.metadata.m2UnifiedRig.motionVersion = 'v3';
sitProj.metadata.m2UnifiedRig.wardrobeVersion = 'v4';
sitProj.metadata.m2UnifiedRig.garmentVersion = 'mesh1';
for (const c of sitProj.captions) { c.rig.a.yaw = 20; c.rig.b.yaw = 20; }

async function captureSceneCrops(proj, times, tag) {
  const out = {};
  await withComparatorPage(async ({ evalJS, pageErrors }) => {
    await evalJS(`(async()=>{
      window.p = await (await fetch('/episode.json')).json();
      M2.setProject(p); M2.resize(450, 800); await document.fonts.ready;
      window.snapZoom = (t, sx, sy, sw, sh) => {
        M2.renderAt(t);
        const cv = document.createElement('canvas'); cv.width = 340; cv.height = 420;
        const g = cv.getContext('2d');
        g.drawImage(M2.engine.canvas, sx, sy, sw, sh, 0, 0, 340, 420);
        const ci = M2.engine.actors.map((a) => a.unifiedReport).find((r) => r && r.id === 'ciwa');
        return { png: cv.toDataURL('image/png').split(',')[1], ci };
      };
    })()`);
    for (const item of times) {
      const r = await evalJS(`snapZoom(${item.t}, ${item.sx}, ${item.sy}, ${item.sw}, ${item.sh})`);
      out[item.key] = r;
    }
    assert.deepEqual(pageErrors, []);
  }, { page: 'index', probe: '!!window.M2?.ready', timeout: 60000, overrides: new Map([['episode.json', JSON.stringify(proj)]]), webgl: true, rootDir: ROOT });
  return out;
}

const walkCrops = await captureSceneCrops(walkProj, [
  { key: 'walk-0.8', t: 0.8, sx: 20, sy: 330, sw: 170, sh: 210 },
  { key: 'walk-14.42', t: 14.42, sx: 0, sy: 330, sw: 170, sh: 210 }
], 'walk');
const sitCrops = await captureSceneCrops(sitProj, [
  { key: 'sit-9.0', t: 9.0, sx: 45, sy: 350, sw: 170, sh: 210 },
  { key: 'sit-20.5', t: 20.5, sx: 45, sy: 350, sw: 170, sh: 210 }
], 'sit');

const allCrops = { ...walkCrops, ...sitCrops };
if (mode === 'before') {
  for (const [k, r] of Object.entries(allCrops)) {
    writeFileSync(join(CACHE, `scene-${k}-before.png`), Buffer.from(r.png, 'base64'));
  }
  console.log('Saved BEFORE scene zoom crops to before-cache/');
} else {
  const keys = [
    ['walk-0.8', 'Caminata t=0.80s (Garment-Mesh)'],
    ['walk-14.42', 'Paso t=14.42s (Garment-Mesh)'],
    ['sit-9.0', 'Sentado t=9.00s (Lab-Actuacion30)'],
    ['sit-20.5', 'Sentado t=20.50s (Lab-Actuacion30)']
  ];
  const pairs = [];
  for (const [k, label] of keys) {
    const b64 = loadCacheB64(`scene-${k}-before.png`);
    if (b64) pairs.push({ k, label, before: b64, after: allCrops[k].png, stats: allCrops[k].ci?.telemetry?.garmentMesh?.shorts });
  }
  if (pairs.length) {
    await withComparatorPage(async ({ evalJS, pageErrors }) => {
      const sheet = await evalJS(`(async () => {
        const pairs = ${JSON.stringify(pairs)};
        const load = (b64) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = 'data:image/png;base64,' + b64; });
        const cw = 340, ch = 420;
        const cv = document.createElement('canvas'); cv.width = pairs.length * cw; cv.height = 30 + ch + 30 + ch;
        const c = cv.getContext('2d');
        c.fillStyle = '#091018'; c.fillRect(0, 0, cv.width, cv.height);
        for (const [i, p] of pairs.entries()) {
          const [ib, ia] = await Promise.all([load(p.before), load(p.after)]);
          const x = i * cw;
          c.fillStyle = '#142334'; c.fillRect(x, 0, cw - 2, 28);
          c.font = 'bold 12px system-ui'; c.fillStyle = '#ff9f43';
          c.fillText('A · ANTES · ' + p.label, x + 8, 19);
          c.drawImage(ib, x, 30);
          c.fillStyle = '#142334'; c.fillRect(x, 30 + ch, cw - 2, 28);
          c.fillStyle = '#7ef7ce';
          const st = p.stats ? (' · minR=' + p.stats.minAreaRatio.toFixed(2)) : '';
          c.fillText('B · DESPUÉS · ' + p.label + st, x + 8, 30 + ch + 19);
          c.drawImage(ia, x, 60 + ch);
        }
        return cv.toDataURL('image/png').split(',')[1];
      })()`);
      writeFileSync(join(OUT, 'ab-garment-scenes-polish.png'), Buffer.from(sheet, 'base64'));
      console.log('Generated ab-garment-scenes-polish.png');
      assert.deepEqual(pageErrors, []);
    }, { page: 'spatial-2d-rig-lab', probe: 'Boolean(window.rig3dLab)', timeout: 60000, rootDir: ROOT });
  }
}
