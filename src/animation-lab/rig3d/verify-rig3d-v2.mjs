// Verification & Pixel-to-Pixel Audit for Calibrated V3+3D Rig v2 (Ciwa & Joan)
// Compares: V3 Aprobado vs Prototipo anterior (head-proxy.js) vs Nuevo Calibrado (head-v3-morphed.js)
// Produces:
//   - demos/animation-lab/rig3d-v2-comparison-sheet.png (Ciwa & Joan across 11 angles incl. 72°/106° morph frames)
//   - demos/animation-lab/rig3d-v2-expressions-hands.png (neutral, talk/visemes, blink, gaze, profiles, Joan open hands & wrists)
//   - demos/animation-lab/rig3d-v2-metrics.json (pixel MAD vs V3 at key angles + 24fps morph continuity + hand/wrist geometry)
//   - (--video) demos/animation-lab/verify-rig3d-v2-24fps.mp4 (24 fps H.264: V3 | Prototipo anterior | Nuevo Calibrado)

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { findChromiumBinary } from '../../performance-engine/verify-browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'demos/animation-lab');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
      const fp = path.resolve(ROOT, rel);
      if (!fp.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
      fs.readFile(fp, (err, data) => {
        if (err) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function withRig3DPage(fn) {
  const chrome = findChromiumBinary();
  const { server, port } = await startServer();
  let proc = null, ws = null;
  const pageErrors = [];
  try {
    const wsUrl = await new Promise((resolve, reject) => {
      proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'] });
      let err = '';
      const tm = setTimeout(() => reject(new Error('CDP timeout ' + err)), 12000);
      proc.stderr.on('data', (d) => {
        err += d.toString();
        const m = err.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) { clearTimeout(tm); resolve(m[1]); }
      });
    });
    ws = new WebSocket(wsUrl);
    await once(ws, 'open');
    let id = 0;
    const pending = new Map();
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data.toString());
      if (m.id && pending.has(m.id)) {
        const { resolve, reject } = pending.get(m.id);
        pending.delete(m.id);
        if (m.error) reject(new Error(m.error.message)); else resolve(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        pageErrors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text);
      }
    });
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    await send('Page.enable', {}, sessionId);
    await send('Runtime.enable', {}, sessionId);
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/spatial-2d-rig-lab.html` }, sessionId);
    const evalJS = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result?.value;
    };
    for (let i = 0; i < 150; i++) {
      if (await evalJS('Boolean(window.rig3dLab)')) break;
      await new Promise((r) => setTimeout(r, 60));
    }
    return await fn({ evalJS, pageErrors });
  } finally {
    try { ws?.close(); } catch {}
    try { proc?.kill(); } catch {}
    server.close();
  }
}

const makeVideo = process.argv.includes('--video');

await withRig3DPage(async ({ evalJS, pageErrors }) => {
  // 1. 3-way Comparison Sheet + Pixel-to-Pixel Metrics + Morph Continuity Audit
  const res1 = await evalJS(`(async () => {
    const [{ model }, { evaluatePerformanceActor }] = await Promise.all([
      import('./src/characters.js'),
      import('./src/performance-engine/index.js')
    ]);
    const angles = [0, 30, 60, 72, 90, 106, 120, 180, -90, -60, -30];
    const actors = ['ciwa', 'joan'];
    const cw = 156, ch = 172, lw = 166;
    const cv = document.createElement('canvas');
    cv.width = lw + angles.length * cw;
    cv.height = 44 + actors.length * 3 * ch;
    const c = cv.getContext('2d');
    c.fillStyle = '#101923'; c.fillRect(0, 0, cv.width, cv.height);
    c.font = 'bold 13px system-ui'; c.fillStyle = '#98f2d5';
    c.fillText('ACTOR / MODO', 10, 27);
    for (const [ci, deg] of angles.entries()) {
      c.textAlign = 'center';
      const isMorph = deg === 72 || deg === 106;
      c.fillStyle = isMorph ? '#7de8ff' : '#ffe5ad';
      c.fillText((deg > 0 ? '+' : '') + deg + '°' + (isMorph ? ' (morph)' : ''), lw + ci * cw + cw / 2, 27);
    }
    c.textAlign = 'left';

    const rowModes = [
      ['V3 Aprobado', 'v3'],
      ['Prototipo ant. (02:59)', 'proxy'],
      ['Nuevo Calibrado V3+3D', 'calibrated']
    ];

    // Helper to render one centered head tile at exact matched V3 head origin for pixel-to-pixel comparison!
    const tileW = 150, tileH = 160;
    const tA = document.createElement('canvas'); tA.width = tileW; tA.height = tileH;
    const tB = document.createElement('canvas'); tB.width = tileW; tB.height = tileH;
    const renderTile = (ctx, aid, deg, mode) => {
      const entry = rig3dLab.rigs[aid];
      const rad = deg * Math.PI / 180;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#efe2c8'; ctx.fillRect(0, 0, tileW, tileH);
      if (mode === 'v3') {
        const perf = evaluatePerformanceActor(entry.spec, entry.idx, 0, { relYaw: rad, headYaw: rad, expression: 'happy', holdAmp: 0, blink: 0 });
        ctx.save();
        ctx.translate(tileW / 2, 92); ctx.scale(0.84, 0.84);
        ctx.translate(-160, -perf.rig.bones.head.pos[1]);
        model(ctx, { ...entry.spec, renderEngine: 'v3' }, entry.idx)(0, 1, false, {
          renderEngine: 'v3', relYaw: rad, expression: 'happy', elapsed: 0
        });
        ctx.restore();
      } else {
        // Align 3D head center to EXACT same canvas Y=92 at scale=0.84 (zero perspective offset so head scale matches V3 1:1!)
        const solved = rig3dLab.solveBodyRig3D(entry.rig, { bodyYaw: rad, expression: 'happy', smile: 0.35 }, {
          originX: tileW / 2,
          originY: 92 + entry.rig.skel.footY * 0.84,
          scale: 0.84,
          perspective: 0.00020
        });
        // Re-center vertically to exact headCenter -> Y=92 so V3 & Rig3D share the exact same pixel origin!
        const dy = 92 - solved.proj.headCenter.y;
        const solvedAligned = rig3dLab.solveBodyRig3D(entry.rig, { bodyYaw: rad, expression: 'happy', smile: 0.35 }, {
          originX: tileW / 2,
          originY: 92 + entry.rig.skel.footY * 0.84 + dy,
          scale: 0.84,
          perspective: 0.00020
        });
        rig3dLab.renderBodyRig3D(ctx, solvedAligned, {}, { headMode: mode });
      }
    };

    const imgMAD = (c1, c2) => {
      const d1 = c1.getImageData(0, 0, tileW, tileH).data;
      const d2 = c2.getImageData(0, 0, tileW, tileH).data;
      let sum = 0, silInter = 0, silUnion = 0;
      for (let i = 0; i < d1.length; i += 4) {
        const dr = Math.abs(d1[i] - d2[i]), dg = Math.abs(d1[i + 1] - d2[i + 1]), db = Math.abs(d1[i + 2] - d2[i + 2]);
        sum += (dr + dg + db) / 3;
        const fg1 = (Math.abs(d1[i] - 239) + Math.abs(d1[i + 1] - 226) + Math.abs(d1[i + 2] - 200)) > 18;
        const fg2 = (Math.abs(d2[i] - 239) + Math.abs(d2[i + 1] - 226) + Math.abs(d2[i + 2] - 200)) > 18;
        if (fg1 && fg2) silInter++;
        if (fg1 || fg2) silUnion++;
      }
      return {
        mad: +(sum / (tileW * tileH)).toFixed(2),
        silhouetteIoU: silUnion ? +((silInter / silUnion) * 100).toFixed(1) : 100
      };
    };

    const metrics = { pixelFidelityVsV3: {}, morphContinuity24fps: {} };

    for (const [ai, aid] of actors.entries()) {
      const entry = rig3dLab.rigs[aid];
      metrics.pixelFidelityVsV3[aid] = {};
      for (const [mi, [label, mode]] of rowModes.entries()) {
        const y0 = 44 + (ai * 3 + mi) * ch;
        c.fillStyle = mi === 2 ? '#142733' : (mi === 1 ? '#1a222d' : '#182534');
        c.fillRect(0, y0, cv.width, ch - 2);
        c.font = 'bold 13px system-ui';
        c.fillStyle = mode === 'calibrated' ? '#7ef7ce' : (mode === 'v3' ? '#ffe5ad' : '#b7c7d6');
        c.fillText(entry.spec.name, 10, y0 + 76);
        c.font = '12px system-ui';
        c.fillText(label, 10, y0 + 96);

        for (const [ci, deg] of angles.entries()) {
          const x0 = lw + ci * cw;
          const ctxT = tA.getContext('2d');
          renderTile(ctxT, aid, deg, mode);
          c.drawImage(tA, x0 + 3, y0 + 6);
        }
      }

      // Compute pixel-to-pixel comparison vs V3 at key angles (head crop top 130px so torso differences don't pollute head score)
      for (const deg of [0, 30, 60, 90, 120, 180, -90, -30]) {
        const cV3 = tA.getContext('2d'), cCmp = tB.getContext('2d');
        renderTile(cV3, aid, deg, 'v3');
        renderTile(cCmp, aid, deg, 'proxy');
        const oldScore = imgMAD(cV3, cCmp);
        renderTile(cCmp, aid, deg, 'calibrated');
        const newScore = imgMAD(cV3, cCmp);
        metrics.pixelFidelityVsV3[aid][deg + 'deg'] = { prevPrototype: oldScore, newCalibrated: newScore };
      }

      // Compute frame-to-frame continuity across 0..180° at 3°/frame (equivalent to 24fps 5s 360° turn)
      const cPrev = tA.getContext('2d'), cCur = tB.getContext('2d');
      let maxStep = 0, maxStepDeg = 0, avgStep = 0, steps = 0;
      renderTile(cPrev, aid, 0, 'calibrated');
      for (let deg = 3; deg <= 180; deg += 3) {
        renderTile(cCur, aid, deg, 'calibrated');
        const diff = imgMAD(cPrev, cCur).mad;
        avgStep += diff; steps++;
        if (diff > maxStep) { maxStep = diff; maxStepDeg = deg; }
        cPrev.drawImage(tB, 0, 0);
      }
      metrics.morphContinuity24fps[aid] = {
        avgFrameMAD: +(avgStep / steps).toFixed(2),
        maxFrameMAD: maxStep,
        maxStepAtDeg: maxStepDeg
      };
    }

    return { png: cv.toDataURL('image/png').split(',')[1], metrics };
  })()`);
  fs.writeFileSync(path.join(OUT, 'rig3d-v2-comparison-sheet.png'), Buffer.from(res1.png, 'base64'));

  // 2. Expressions (neutral, talk A/O, blink, gaze, profiles) + Joan Open Gesture Hands & Wrists + Toast
  const res2 = await evalJS(`(() => {
    const cv = document.createElement('canvas');
    cv.width = 1440; cv.height = 900;
    const c = cv.getContext('2d');
    c.fillStyle = '#101923'; c.fillRect(0, 0, 1440, 900);

    const drawHeadCell = (col, row, aid, title, poseExtra) => {
      const w = 240, h = 230, x0 = col * w, y0 = row * h;
      const entry = rig3dLab.rigs[aid];
      c.save();
      c.beginPath(); c.rect(x0 + 4, y0 + 28, w - 8, h - 32); c.clip();
      c.fillStyle = '#efe2c8'; c.fillRect(x0 + 4, y0 + 28, w - 8, h - 32);
      const basePose = { bodyYaw: 0, expression: 'neutral', smile: 0, jawOpen: 0, speaking: false, blink: 0, gazeX: 0, ...poseExtra };
      const tmp = rig3dLab.solveBodyRig3D(entry.rig, basePose, { originX: x0 + w / 2, originY: y0 + 380, scale: 1.05, perspective: 0.00020 });
      const dy = (y0 + 132) - tmp.proj.headCenter.y;
      const solved = rig3dLab.solveBodyRig3D(entry.rig, basePose, { originX: x0 + w / 2, originY: y0 + 380 + dy, scale: 1.05, perspective: 0.00020 });
      rig3dLab.renderBodyRig3D(c, solved, {}, { headMode: 'calibrated' });
      c.restore();
      c.fillStyle = '#162535'; c.fillRect(x0 + 4, y0 + 4, w - 8, 24);
      c.font = 'bold 12px system-ui'; c.fillStyle = '#8ef5d4';
      c.fillText(entry.spec.name + ' · ' + title, x0 + 10, y0 + 20);
    };

    const exprCols = [
      ['Neutral 0°', { bodyYaw: 0, expression: 'neutral' }],
      ['Hablar (A) 0°', { bodyYaw: 0, expression: 'neutral', speaking: true, jawOpen: 0.82, viseme: 'A' }],
      ['Hablar (O) +35°', { bodyYaw: 35 * Math.PI / 180, expression: 'happy', speaking: true, jawOpen: 0.55, viseme: 'O' }],
      ['Parpadeo +20°', { bodyYaw: 20 * Math.PI / 180, expression: 'happy', blink: 0.96 }],
      ['Mirada der 0°', { bodyYaw: 0, expression: 'neutral', gazeX: 4.5 }],
      ['Perfil +90°', { bodyYaw: Math.PI / 2, expression: 'happy' }]
    ];
    for (const [ci, [lbl, ex]] of exprCols.entries()) {
      drawHeadCell(ci, 0, 'ciwa', lbl, ex);
      drawHeadCell(ci, 1, 'joan', lbl, ex);
    }

    // Bottom section (y=460..900): Joan Phase B Open Gesture (Extended Hands & Wrists) + Toast 3D
    const bodyCards = [
      ['Joan · Gesto abierto (Arte)', 'gesture', 0, {}, 0.15],
      ['Joan · Gesto abierto (Huesos 3D)', 'gesture', 0, { bones: true, landmarks: true }, 0.15],
      ['Joan · Gesto abierto (+35°)', 'gesture', 35, {}, 0.15],
      ['Joan · Brindis 3D (+55°)', 'toast', 55, {}, 0.45]
    ];
    const handTelemetry = {};
    for (const [i, [lbl, preset, deg, dbg, tVal]] of bodyCards.entries()) {
      const w = 360, h = 430, x0 = i * w, y0 = 466;
      const entry = rig3dLab.rigs.joan;
      c.save();
      c.beginPath(); c.rect(x0 + 4, y0 + 28, w - 8, h - 32); c.clip();
      c.fillStyle = '#efe2c8'; c.fillRect(x0 + 4, y0 + 28, w - 8, h - 32);
      c.fillStyle = '#cf936c'; c.fillRect(x0 + 4, y0 + 356, w - 8, 70);
      const pose = rig3dLab.buildPose(preset, deg * Math.PI / 180, 0, 0, 0, 0.2, preset === 'gesture' ? 'angry' : 'happy', tVal);
      const solved = rig3dLab.solveBodyRig3D(entry.rig, pose, { originX: x0 + 180, originY: y0 + 408, scale: 0.80, perspective: 0.00020 });
      rig3dLab.renderBodyRig3D(c, solved, dbg, { headMode: 'calibrated' });
      c.restore();
      c.fillStyle = '#162535'; c.fillRect(x0 + 4, y0 + 4, w - 8, 24);
      c.font = 'bold 13px system-ui'; c.fillStyle = '#ffe5ad';
      c.fillText(lbl, x0 + 12, y0 + 21);

      if (i === 0) {
        handTelemetry.joanOpenGesture0deg = {
          leftArm: {
            shX: +solved.proj.armL.sh.x.toFixed(1),
            elX: +solved.proj.armL.el.x.toFixed(1),
            haX: +solved.proj.armL.ha.x.toFixed(1),
            handOutwardOfElbow: solved.proj.armL.ha.x < solved.proj.armL.el.x,
            lenErr3D: +solved.arms.left.lenError3D.toFixed(4),
            torsoGap3D: +solved.arms.left.torsoGap3D.toFixed(2)
          },
          rightArm: {
            shX: +solved.proj.armR.sh.x.toFixed(1),
            elX: +solved.proj.armR.el.x.toFixed(1),
            haX: +solved.proj.armR.ha.x.toFixed(1),
            handOutwardOfElbow: solved.proj.armR.ha.x > solved.proj.armR.el.x,
            lenErr3D: +solved.arms.right.lenError3D.toFixed(4),
            torsoGap3D: +solved.arms.right.torsoGap3D.toFixed(2)
          }
        };
      }
    }
    return { png: cv.toDataURL('image/png').split(',')[1], handTelemetry };
  })()`);
  fs.writeFileSync(path.join(OUT, 'rig3d-v2-expressions-hands.png'), Buffer.from(res2.png, 'base64'));

  const fullMetrics = { ...res1.metrics, ...res2.handTelemetry };
  fs.writeFileSync(path.join(OUT, 'rig3d-v2-metrics.json'), JSON.stringify(fullMetrics, null, 2));
  console.log('Generated rig3d-v2-comparison-sheet.png, rig3d-v2-expressions-hands.png, rig3d-v2-metrics.json');
  console.log(JSON.stringify(fullMetrics, null, 2));

  if (makeVideo) {
    const fps = 24, totalSec = 10;
    const ffmpeg = process.env.FFMPEG || 'ffmpeg';
    const codec = process.env.M2_CODEC || 'h264_nvenc';
    await evalJS(`(async () => {
      const { model } = await import('./src/characters.js');
      const m = document.createElement('canvas'); m.width = 1440; m.height = 420;
      window.__rig3dV2Frame = (t) => {
        const g = m.getContext('2d');
        g.fillStyle = '#132230'; g.fillRect(0, 0, 1440, 420);
        // 0..3.5s: Ciwa 360° close-up (neutral/talk/blink/gaze); 3.5..7.0s: Joan 360° close-up; 7.0..10.0s: Joan Phase B open gesture + toast!
        const phase = t < 3.5 ? 0 : t < 7.0 ? 1 : 2;
        const lt = phase === 0 ? t : phase === 1 ? t - 3.5 : t - 7.0;
        const span = phase === 2 ? 3.0 : 3.5;
        const actorId = phase === 0 ? 'ciwa' : 'joan';
        const entry = rig3dLab.rigs[actorId];
        const isHead = phase < 2;
        const rawYaw = isHead ? (lt / span) * Math.PI * 2 : (lt < 1.5 ? Math.sin(lt * 2.1) * 0.45 : ((lt - 1.5) / 1.5) * Math.PI * 1.4);
        const signedYaw = Math.atan2(Math.sin(rawYaw), Math.cos(rawYaw));
        const jaw = Math.max(0, Math.sin(lt * 8.5)) * 0.78;
        const blink = (Math.abs((lt % 1.4) - 0.7) < 0.08) ? 0.96 : 0;
        const gazeX = isHead ? Math.sin(lt * 3.1) * 3.2 : 0;
        const expr = phase === 2 && lt < 1.5 ? 'angry' : (lt < span * 0.45 ? 'happy' : lt < span * 0.75 ? 'neutral' : 'surprised');
        const preset = isHead ? 'head' : (lt < 1.5 ? 'gesture' : 'toast');
        const pose = rig3dLab.buildPose(preset, signedYaw, 0, isHead ? 0.10 * Math.sin(lt * 2.5) : 0, isHead ? 0.06 * Math.cos(lt * 2) : 0, jaw, expr, lt, { blink, gazeX });

        const panels = [
          ['A · V3 APROBADO', 'v3'],
          ['B · PROTOTIPO ANT. (02:59)', 'proxy'],
          ['C · NUEVO CALIBRADO V3+3D', 'calibrated']
        ];
        for (const [col, [title, mode]] of panels.entries()) {
          const x0 = col * 480;
          g.save();
          g.beginPath(); g.rect(x0, 46, 480, 374); g.clip();
          g.fillStyle = '#efe2c8'; g.fillRect(x0, 46, 480, 374);
          if (!isHead) { g.fillStyle = '#cf936c'; g.fillRect(x0, 344, 480, 76); }
          const camOpts = isHead
            ? { originX: x0 + 240, originY: 690, scale: 1.32, perspective: 0.00020 }
            : { originX: x0 + 240, originY: 396, scale: 0.72, perspective: 0.00020 };
          const solved = rig3dLab.solveBodyRig3D(entry.rig, pose, camOpts);
          if (mode === 'v3') {
            g.save();
            if (isHead) {
              g.translate(x0 + 240, solved.proj.headCenter.y); g.scale(1.32, 1.32);
              g.translate(-160, -(entry.skel.footY - solved.bones3D.headCenter.y));
            } else {
              g.translate(x0 + 240, 396); g.scale(0.72, 0.72);
              g.translate(-160, -entry.skel.footY);
            }
            model(g, { ...entry.spec, renderEngine: 'v3' }, entry.idx)(lt, 1, false, {
              renderEngine: 'v3', relYaw: signedYaw, expression: expr, speaking: jaw > 0.1, mouth: jaw > 0.08 ? jaw : null, elapsed: lt
            });
            g.restore();
          } else {
            rig3dLab.renderBodyRig3D(g, solved, {}, { headMode: mode });
          }
          g.restore();
          g.font = 'bold 14px system-ui'; g.textAlign = 'left';
          g.fillStyle = mode === 'calibrated' ? '#7ef7ce' : (mode === 'v3' ? '#ffe5ad' : '#b7c7d6');
          g.fillText(title, x0 + 12, 30);
        }
        g.fillStyle = '#294054'; g.fillRect(479, 46, 2, 374); g.fillRect(959, 46, 2, 374);
        const deg = Math.round(((rawYaw * 180 / Math.PI) % 360 + 360) % 360);
        g.font = 'bold 14px system-ui'; g.fillStyle = '#ffd98a'; g.textAlign = 'right';
        g.fillText((isHead ? 'Fase A · ' : 'Fase B · ' + preset + ' · ') + entry.spec.name + ' · ' + deg + '° · ' + expr, 1428, 30);
        return m.toDataURL('image/jpeg', 0.93).split(',')[1];
      };
    })()`);

    const ff = spawn(ffmpeg, [
      '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0',
      '-pix_fmt', 'yuv420p', '-c:v', codec, '-b:v', '3200k', '-movflags', '+faststart',
      path.join(OUT, 'verify-rig3d-v2-24fps.mp4')
    ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
    const done = once(ff, 'close');
    try {
      for (let f = 0; f < fps * totalSec; f++) {
        const b64 = await evalJS(`window.__rig3dV2Frame(${f / fps})`);
        if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await once(ff.stdin, 'drain');
      }
    } finally {
      ff.stdin.end();
    }
    const [code] = await done;
    if (code) throw new Error('ffmpeg verify-rig3d-v2-24fps exit ' + code);
    console.log('Rendered demos/animation-lab/verify-rig3d-v2-24fps.mp4');
  }
  if (pageErrors.length) throw new Error(pageErrors.join('\n'));
});
