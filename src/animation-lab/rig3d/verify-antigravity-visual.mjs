// Antigravity Independent Visual & Metrics Verification (Zero overwrite of Astra/Jonah artifacts!)
// Outputs exclusively to demos/animation-lab/antigravity-visual/:
//   1. ear-7actors-sweep.png         — All 7 actors across 0/±45/±90/±120/±136.48/±160/180 + Joan -136.48° debug
//   2. qa-sit-after-sheet.png        — Exact Lab-Actuacion30 sitting + Joan -136.48° repro (t=3.7, 5.3, 9, 20.5, 21s)
//   3. garment-walk-metrics.json     — Full 360-frame metrics on Garment-Mesh.json + 5-instant sitting metrics
//   4. (--video) garment-walk-after-24fps.mp4 — 24fps H.264 15s (360f) Garment-Mesh.json ROPA V4 vs MALLA+PESOS (AFTER)
//   5. (--video) ear-turnaround-24fps.mp4     — 24fps H.264 10s Joan/Ciwa/Japosai/Lía 360° ear & head audit

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { withComparatorPage } from '../../performance-engine/verify-browser.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = join(ROOT, 'demos/animation-lab/antigravity-visual');
mkdirSync(OUT, { recursive: true });

const ffmpeg = process.env.FFMPEG || join(homedir(), 'AppData/Local/CapCut/Apps/8.1.1.3417/ffmpeg.exe');
const codec = process.env.M2_CODEC || 'h264_nvenc';
const makeVideo = process.argv.includes('--video');

// --- PART 1: 7-Actor Ear & Head Sweep (0/±45/±90/±120/±136.48/±160/180) + 24fps Turnaround ---
await withComparatorPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(async () => {
    const [{ createBodyRig3D, solveBodyRig3D, renderBodyRig3D }, { resolveProjectedEarsLocal, resolveCalibratedView }] = await Promise.all([
      import('./src/animation-lab/rig3d/body-rig.js'),
      import('./src/animation-lab/rig3d/head-v3-morphed.js')
    ]);
    const cap = await (await fetch('/demos/animation-lab/cap03.json')).json();
    const actors = ['joan', 'ciwa', 'chris', 'japosai', 'alex', 'lia', 'yeya'];
    const angles = [0, 45, 90, 120, 136.48, 160, 180, -160, -136.48, -120, -90, -45];
    const rigs = {};
    for (const id of actors) {
      const idx = cap.characters.findIndex((c) => c.id === id);
      rigs[id] = { idx, spec: cap.characters[idx], rig: createBodyRig3D(cap.characters[idx], idx) };
    }
    window.__earRigs = rigs;
    window.__solveBodyRig3D = solveBodyRig3D;
    window.__renderBodyRig3D = renderBodyRig3D;

    const cw = 136, ch = 152, lw = 112;
    const cv = document.createElement('canvas');
    cv.width = lw + angles.length * cw;
    cv.height = 42 + actors.length * ch + 178; // extra bottom strip for Joan -136.48° / +136.48° close-up & debug!
    const c = cv.getContext('2d');
    c.fillStyle = '#0f1822'; c.fillRect(0, 0, cv.width, cv.height);
    c.font = 'bold 12px system-ui'; c.fillStyle = '#7ef7ce';
    c.fillText('7 ACTORES', 10, 26);
    for (const [ci, deg] of angles.entries()) {
      c.textAlign = 'center';
      c.fillStyle = Math.abs(Math.abs(deg) - 136.48) < 1 ? '#ff9f43' : '#ffe5ad';
      c.fillText((deg > 0 ? '+' : '') + deg + '°', lw + ci * cw + cw / 2, 26);
    }
    c.textAlign = 'left';

    const earReport = {};
    for (const [ai, aid] of actors.entries()) {
      const y0 = 42 + ai * ch;
      c.fillStyle = ai % 2 ? '#14212e' : '#182838';
      c.fillRect(0, y0, cv.width, ch - 2);
      c.font = 'bold 13px system-ui'; c.fillStyle = '#e8f3fa';
      c.fillText(rigs[aid].spec.name, 10, y0 + 78);
      c.font = '11px system-ui'; c.fillStyle = '#9bb8c8';
      c.fillText(aid, 10, y0 + 96);
      earReport[aid] = {};

      for (const [ci, deg] of angles.entries()) {
        const x0 = lw + ci * cw, cx = x0 + cw / 2;
        const rad = deg * Math.PI / 180;
        c.save();
        c.beginPath(); c.rect(x0 + 2, y0 + 2, cw - 4, ch - 6); c.clip();
        c.fillStyle = '#efe2c8'; c.fillRect(x0 + 2, y0 + 2, cw - 4, ch - 6);
        const baseY = y0 + 92 + rigs[aid].rig.skel.footY * 0.72;
        const tmp = solveBodyRig3D(rigs[aid].rig, { bodyYaw: rad, expression: 'neutral' }, { originX: cx, originY: baseY, scale: 0.72, perspective: 0.00020 });
        const dy = (y0 + 92) - tmp.proj.headCenter.y;
        const solved = solveBodyRig3D(rigs[aid].rig, { bodyYaw: rad, expression: 'neutral' }, { originX: cx, originY: baseY + dy, scale: 0.72, perspective: 0.00020 });
        renderBodyRig3D(c, solved, {}, { headMode: 'calibrated', handMode: 'rig3d' });
        c.restore();

        if (Math.abs(Math.abs(deg) - 136.48) < 1) {
          const v = resolveCalibratedView(rad, 124);
          const drawS = solved.evalHead.scale * (solved.evalHead.centerProj.k ?? 1);
          const e3d = resolveProjectedEarsLocal(solved.evalHead, v, drawS);
          earReport[aid][deg + 'deg'] = {
            mirror: v.mirror,
            centerX: +solved.evalHead.centerProj.x.toFixed(1),
            nearKey: e3d.near.key,
            nearScreenX: +e3d.near.screenX.toFixed(1),
            nearLocalX: +e3d.near.localX.toFixed(1),
            nearSideCorrect: deg < 0 ? (e3d.near.screenX < solved.evalHead.centerProj.x) : (e3d.near.screenX > solved.evalHead.centerProj.x),
            farKey: e3d.far.key,
            farOccluded: e3d.far.occluded,
            farNormalZ: +e3d.far.normalZ.toFixed(2)
          };
        }
      }
    }

    // Bottom close-up diagnostic strip: Joan -136.48° (Art + Debug), Joan +136.48° (Art + Debug), Lía -136.48°, Japosai 180°
    const yBot = 42 + actors.length * ch + 4;
    const strip = [
      ['Joan -136.48° (ARTE)', 'joan', -136.48, {}],
      ['Joan -136.48° (LANDMARKS 3D)', 'joan', -136.48, { proxy: true, landmarks: true, normals: true }],
      ['Joan +136.48° (ARTE)', 'joan', 136.48, {}],
      ['Joan +136.48° (LANDMARKS 3D)', 'joan', 136.48, { proxy: true, landmarks: true, normals: true }],
      ['Lía -136.48° (ARTE)', 'lia', -136.48, {}],
      ['Japosai 180° (OREJAS ANCLADAS)', 'japosai', 180, {}]
    ];
    const sw = Math.floor(cv.width / strip.length);
    for (const [i, [lbl, aid, deg, dbg]] of strip.entries()) {
      const x0 = i * sw, cx = x0 + sw / 2;
      c.save();
      c.beginPath(); c.rect(x0 + 4, yBot + 24, sw - 8, 146); c.clip();
      c.fillStyle = '#efe2c8'; c.fillRect(x0 + 4, yBot + 24, sw - 8, 146);
      const rad = deg * Math.PI / 180;
      const baseY = yBot + 106 + rigs[aid].rig.skel.footY * 0.92;
      const tmp = solveBodyRig3D(rigs[aid].rig, { bodyYaw: rad, expression: 'neutral' }, { originX: cx, originY: baseY, scale: 0.92, perspective: 0.00020 });
      const dy = (yBot + 106) - tmp.proj.headCenter.y;
      const solved = solveBodyRig3D(rigs[aid].rig, { bodyYaw: rad, expression: 'neutral' }, { originX: cx, originY: baseY + dy, scale: 0.92, perspective: 0.00020 });
      renderBodyRig3D(c, solved, dbg, { headMode: 'calibrated', handMode: 'rig3d' });
      c.restore();
      c.fillStyle = '#162535'; c.fillRect(x0 + 4, yBot, sw - 8, 22);
      c.font = 'bold 12px system-ui'; c.fillStyle = '#7ef7ce';
      c.fillText(lbl, x0 + 10, yBot + 15);
    }

    return { png: cv.toDataURL('image/png').split(',')[1], earReport };
  })()`);

  writeFileSync(join(OUT, 'ear-7actors-sweep.png'), Buffer.from(res.png, 'base64'));
  writeFileSync(join(OUT, 'ear-136-metrics.json'), JSON.stringify(res.earReport, null, 2));
  console.log('Generated ear-7actors-sweep.png & ear-136-metrics.json');
  console.log('Joan ±136.48°:', JSON.stringify(res.earReport.joan));

  if (makeVideo) {
    await evalJS(`(() => {
      const m = document.createElement('canvas'); m.width = 1280; m.height = 420;
      const g = m.getContext('2d');
      window.__earTurnJpg = (t) => {
        g.fillStyle = '#0f1822'; g.fillRect(0, 0, 1280, 420);
        const list = ['joan', 'lia', 'ciwa', 'japosai'];
        const deg = ((t / 8) * 360 - 180);
        const rad = deg * Math.PI / 180;
        for (const [i, aid] of list.entries()) {
          const x0 = i * 320, cx = x0 + 160;
          g.save();
          g.beginPath(); g.rect(x0 + 4, 40, 312, 376); g.clip();
          g.fillStyle = '#efe2c8'; g.fillRect(x0 + 4, 40, 312, 376);
          const rig = window.__earRigs[aid].rig;
          const baseY = 232 + rig.skel.footY * 1.15;
          const tmp = window.__solveBodyRig3D(rig, { bodyYaw: rad, expression: 'neutral' }, { originX: cx, originY: baseY, scale: 1.15, perspective: 0.00020 });
          const dy = 232 - tmp.proj.headCenter.y;
          const solved = window.__solveBodyRig3D(rig, { bodyYaw: rad, expression: 'neutral' }, { originX: cx, originY: baseY + dy, scale: 1.15, perspective: 0.00020 });
          window.__renderBodyRig3D(g, solved, {}, { headMode: 'calibrated', handMode: 'rig3d' });
          g.restore();
          g.font = 'bold 14px system-ui'; g.fillStyle = '#7ef7ce';
          g.fillText(window.__earRigs[aid].spec.name + ' · ' + Math.round(deg) + '°', x0 + 14, 26);
        }
        return m.toDataURL('image/jpeg', 0.93).split(',')[1];
      };
    })()`);
    const ff = spawn(ffmpeg, [
      '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '24', '-vcodec', 'mjpeg', '-i', 'pipe:0',
      '-pix_fmt', 'yuv420p', '-c:v', codec, '-b:v', '3200k', '-movflags', '+faststart',
      join(OUT, 'ear-turnaround-24fps.mp4')
    ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
    const done = once(ff, 'close');
    try {
      for (let f = 0; f < 192; f++) {
        const b64 = await evalJS(`window.__earTurnJpg(${f / 24})`);
        if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await once(ff.stdin, 'drain');
      }
    } finally { ff.stdin.end(); }
    assert.equal((await done)[0], 0);
    console.log('Rendered ear-turnaround-24fps.mp4');
  }
  assert.deepEqual(pageErrors, []);
}, { page: 'spatial-2d-rig-lab', probe: 'Boolean(window.rig3dLab)', timeout: 60000, rootDir: ROOT });

// --- PART 2: Exact Lab-Actuacion30 Sitting + Joan -136.48° Repro (same scene as qa-sit.mjs!) ---
const sitProj = JSON.parse(readFileSync(join(homedir(), 'Downloads/M2-Lab-Actuacion30/Lab-Actuacion30.json'), 'utf8'));
sitProj.metadata.m2UnifiedRig.baseVersion = 'v2';
sitProj.metadata.m2UnifiedRig.skinVersion = 'v3';
sitProj.metadata.m2UnifiedRig.motionVersion = 'v3';
sitProj.metadata.m2UnifiedRig.wardrobeVersion = 'v4';
sitProj.metadata.m2UnifiedRig.garmentVersion = 'mesh1';
for (const c of sitProj.captions) { c.rig.a.yaw = 20; c.rig.b.yaw = 20; }

const sitMetrics = [];
await withComparatorPage(async ({ evalJS, pageErrors }) => {
  await evalJS(`(async()=>{
    window.p = await (await fetch('/episode.json')).json();
    M2.setProject(p); M2.resize(450, 800); await document.fonts.ready;
    window.makeSitPair = (t) => {
      const cv = document.createElement('canvas'); cv.width = 900; cv.height = 600;
      const g = cv.getContext('2d');
      const reports = [];
      for (let i = 0; i < 2; i++) {
        M2.engine.config.metadata.m2UnifiedRig.garmentVersion = i ? 'mesh1' : 'v4';
        M2.renderAt(t);
        g.drawImage(M2.engine.canvas, 0, 170, 450, 560, i * 450, 36, 450, 560);
        g.fillStyle = '#142132'; g.fillRect(i * 450, 0, 450, 36);
        g.font = 'bold 16px sans-serif'; g.fillStyle = i ? '#7ef7ce' : '#ffffff';
        g.fillText((i ? 'MALLA + PESOS (AFTER)' : 'ROPA V4') + ' • ' + t.toFixed(2) + 's', i * 450 + 10, 23);
        reports.push(M2.engine.actors.map((a) => a.unifiedReport));
      }
      return { image: cv.toDataURL('image/png').split(',')[1], reports };
    };
  })()`);

  const times = [3.7, 5.3, 9.0, 20.5, 21.0];
  const pairs = [];
  for (const t of times) {
    const q = await evalJS(`makeSitPair(${t})`);
    if (t === 20.5 || t === 9.0) {
      writeFileSync(join(OUT, `QA-Sit-After-${t}.png`), Buffer.from(q.image, 'base64'));
    }
    const ci = q.reports[1].find((r) => r && r.id === 'ciwa');
    sitMetrics.push({
      t,
      sit: ci?.sit,
      shorts: ci?.telemetry?.garmentMesh?.shorts,
      shirt: ci?.telemetry?.garmentMesh?.shirt,
      balance: ci?.telemetry?.balance?.feet?.map((f) => ({ grounded: f.grounded, min: f.min }))
    });
    pairs.push(q.image);
  }
  console.log('SIT AFTER METRICS:', JSON.stringify(sitMetrics, null, 2));
  assert.deepEqual(pageErrors, []);
}, { page: 'index', probe: '!!window.M2?.ready', timeout: 60000, overrides: new Map([['episode.json', JSON.stringify(sitProj)]]), webgl: true, rootDir: ROOT });

// --- PART 3: Exact Garment-Mesh.json 360-Frame Walking & Leaning Repro (AFTER FIX) ---
const walkProj = JSON.parse(readFileSync(join(homedir(), 'Downloads/M2-Garment-Mesh/Garment-Mesh.json'), 'utf8'));
await withComparatorPage(async ({ evalJS, pageErrors }) => {
  await evalJS(`(async()=>{
    window.p = await (await fetch('/episode.json')).json();
    M2.setProject(p); M2.resize(450, 800); await document.fonts.ready;
    window.makeWalkPair = (t) => {
      const cv = document.createElement('canvas'); cv.width = 900; cv.height = 650;
      const g = cv.getContext('2d');
      const reports = [];
      for (let i = 0; i < 2; i++) {
        M2.engine.config.metadata.m2UnifiedRig.garmentVersion = i ? 'mesh1' : 'v4';
        M2.renderAt(t);
        g.drawImage(M2.engine.canvas, 0, 170, 450, 560, i * 450, 36, 450, 560);
        g.fillStyle = '#142132'; g.fillRect(i * 450, 0, 450, 36);
        g.font = 'bold 17px sans-serif'; g.fillStyle = i ? '#7ef7ce' : '#ffffff';
        g.fillText((i ? 'MALLA + PESOS (AFTER)' : 'ROPA V4') + ' • ' + t.toFixed(2) + 's', i * 450 + 10, 23);
        reports.push(M2.engine.actors.map((a) => a.unifiedReport));
      }
      g.fillStyle = '#142132'; g.fillRect(0, 596, 900, 54);
      g.font = 'bold 16px sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center';
      const cap = p.captions.find((c) => c.start <= t && t < c.end);
      g.fillText(cap ? cap.text : '', 450, 620);
      g.font = '13px sans-serif'; g.fillStyle = '#a9c8d8';
      g.fillText('Garment-Mesh.json • Antigravity visual fix (orejas 3D + entrepierna short)', 450, 641);
      return { image: cv.toDataURL('image/png').split(',')[1], reports };
    };
  })()`);

  // Save key preview PNGs matching t=0.8, 12.71, 14.42 (former worst collapse & stretch frames!)
  for (const t of [0.8, 12.71, 14.42]) {
    const q = await evalJS(`makeWalkPair(${t})`);
    writeFileSync(join(OUT, `Walk-After-${t}.png`), Buffer.from(q.image, 'base64'));
  }

  let ff = null, done = null;
  if (makeVideo) {
    ff = spawn(ffmpeg, [
      '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '24', '-vcodec', 'png', '-i', 'pipe:0',
      '-an', '-pix_fmt', 'yuv420p', '-c:v', codec, '-b:v', '1800k', '-movflags', '+faststart',
      join(OUT, 'garment-walk-after-24fps.mp4')
    ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
    done = once(ff, 'close');
  }

  let minShortRatio = Infinity, maxShortRatio = 0, totalCollapsed = 0, minShortT = 0, maxShortT = 0;
  let maxSoleError = 0, maxContactError = 0, worstShirtMin = Infinity;
  try {
    for (let i = 0; i < 360; i++) {
      const t = i / 24;
      const q = await evalJS(`makeWalkPair(${t})`);
      if (ff) {
        if (!ff.stdin.write(Buffer.from(q.image, 'base64'))) await once(ff.stdin, 'drain');
      }
      for (const r of q.reports[1].filter(Boolean)) {
        const sh = r.telemetry?.garmentMesh?.shorts;
        if (sh) {
          totalCollapsed += sh.collapsed;
          if (sh.minAreaRatio < minShortRatio) { minShortRatio = sh.minAreaRatio; minShortT = +t.toFixed(3); }
          if (sh.maxAreaRatio > maxShortRatio) { maxShortRatio = sh.maxAreaRatio; maxShortT = +t.toFixed(3); }
        }
        const sr = r.telemetry?.garmentMesh?.shirt;
        if (sr && sr.minAreaRatio < worstShirtMin) worstShirtMin = sr.minAreaRatio;
        for (const ft of r.telemetry?.balance?.feet || []) {
          if (ft.grounded) maxSoleError = Math.max(maxSoleError, Math.abs(ft.min));
        }
        for (const ct of r.contacts || []) {
          if (ct.weight > 0.999) maxContactError = Math.max(maxContactError, ct.errorWorld);
        }
      }
      if (i % 120 === 0) console.log('Walk frame', i);
    }
  } finally {
    if (ff) ff.stdin.end();
  }
  if (done) assert.equal((await done)[0], 0);

  const summary = {
    walk360Frames: {
      frames: 360,
      shortsMinAreaRatio: +minShortRatio.toFixed(4),
      shortsMinAtSec: minShortT,
      shortsMaxAreaRatio: +maxShortRatio.toFixed(4),
      shortsMaxAtSec: maxShortT,
      shortsCollapsed: totalCollapsed,
      shirtMinAreaRatio: +worstShirtMin.toFixed(4),
      maxSoleError: +maxSoleError.toFixed(6),
      maxContactError: +maxContactError.toFixed(6)
    },
    beforeBaseline: {
      shortsMinAreaRatio: 0.0292,
      shortsMinAtSec: 14.417,
      shortsMaxAreaRatio: 2.7973,
      shortsMaxAtSec: 12.708
    },
    sitInstants: sitMetrics
  };
  writeFileSync(join(OUT, 'garment-walk-metrics.json'), JSON.stringify(summary, null, 2));
  console.log('WALK + SIT SUMMARY:', JSON.stringify(summary, null, 2));
  assert.deepEqual(pageErrors, []);
}, { page: 'index', probe: '!!window.M2?.ready', timeout: 60000, overrides: new Map([['episode.json', JSON.stringify(walkProj)]]), webgl: true, rootDir: ROOT });
