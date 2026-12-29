// Phase 1 Verification:
//   1. 5°-step transition audit sheet for Ciwa & Joan (55°..120° and 135°..180°):
//      demos/animation-lab/rig3d-phase1-5deg-transitions.png
//   2. Individual V3 vs Calibrated comparison for the remaining 5 cast actors
//      (Cris [chris], Japosai [japosai], Alex [alex], Lía [lia], Doña Yeya [yeya]):
//      demos/animation-lab/rig3d-phase1-5actors-v3-sheet.png
//   3. Pixel fidelity & 24fps transition continuity metrics across all 7 actors:
//      demos/animation-lab/rig3d-phase1-metrics.json
//   4. (--video) 24fps H.264 transition verification clip:
//      demos/animation-lab/verify-phase1-transitions-24fps.mp4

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
  const res = await evalJS(`(async () => {
    const [{ model }, { evaluatePerformanceActor }] = await Promise.all([
      import('./src/characters.js'),
      import('./src/performance-engine/index.js')
    ]);

    const tileW = 148, tileH = 160;
    const tA = document.createElement('canvas'); tA.width = tileW; tA.height = tileH;
    const tB = document.createElement('canvas'); tB.width = tileW; tB.height = tileH;

    const renderTile = (ctx, aid, deg, mode, expr = 'happy') => {
      const entry = rig3dLab.rigs[aid];
      const rad = deg * Math.PI / 180;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#efe2c8'; ctx.fillRect(0, 0, tileW, tileH);
      if (mode === 'v3') {
        const perf = evaluatePerformanceActor(entry.spec, entry.idx, 0, { relYaw: rad, headYaw: rad, expression: expr, holdAmp: 0, blink: 0 });
        ctx.save();
        ctx.translate(tileW / 2, 96); ctx.scale(0.76, 0.76);
        ctx.translate(-160, -perf.rig.bones.head.pos[1]);
        model(ctx, { ...entry.spec, renderEngine: 'v3' }, entry.idx)(0, 1, false, {
          renderEngine: 'v3', relYaw: rad, expression: expr, elapsed: 0
        });
        ctx.restore();
      } else {
        const baseY = 96 + entry.rig.skel.footY * 0.76;
        const tmp = rig3dLab.solveBodyRig3D(entry.rig, { bodyYaw: rad, expression: expr, smile: expr === 'happy' ? 0.35 : 0 }, {
          originX: tileW / 2, originY: baseY, scale: 0.76, perspective: 0.00020
        });
        const dy = 96 - tmp.proj.headCenter.y;
        const solved = rig3dLab.solveBodyRig3D(entry.rig, { bodyYaw: rad, expression: expr, smile: expr === 'happy' ? 0.35 : 0 }, {
          originX: tileW / 2, originY: baseY + dy, scale: 0.76, perspective: 0.00020
        });
        rig3dLab.renderBodyRig3D(ctx, solved, {}, { headMode: mode });
      }
    };

    const imgDiff = (c1, c2, yMax = 132) => {
      const d1 = c1.getImageData(0, 0, tileW, yMax).data;
      const d2 = c2.getImageData(0, 0, tileW, yMax).data;
      let sum = 0, inter = 0, uni = 0;
      for (let i = 0; i < d1.length; i += 4) {
        sum += (Math.abs(d1[i] - d2[i]) + Math.abs(d1[i + 1] - d2[i + 1]) + Math.abs(d1[i + 2] - d2[i + 2])) / 3;
        const f1 = (Math.abs(d1[i] - 239) + Math.abs(d1[i + 1] - 226) + Math.abs(d1[i + 2] - 200)) > 18;
        const f2 = (Math.abs(d2[i] - 239) + Math.abs(d2[i + 1] - 226) + Math.abs(d2[i + 2] - 200)) > 18;
        if (f1 && f2) inter++;
        if (f1 || f2) uni++;
      }
      return { mad: +(sum / (tileW * yMax)).toFixed(2), silhouetteIoU: uni ? +((inter / uni) * 100).toFixed(1) : 100 };
    };

    // --- SHEET 1: 5°-step transitions for Ciwa & Joan (2 bands: 55..120° and 130..180°) ---
    const bandA = [55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120];
    const bandB = [125, 130, 135, 140, 145, 150, 155, 160, 165, 170, 175, 180];
    const colsMax = bandA.length;
    const cw = 132, ch = 150, lw = 144;
    const cv1 = document.createElement('canvas');
    cv1.width = lw + colsMax * cw;
    cv1.height = 120 + 4 * ch;
    const c1 = cv1.getContext('2d');
    c1.fillStyle = '#0f1822'; c1.fillRect(0, 0, cv1.width, cv1.height);

    const drawBand = (yStart, title, angles, actorList) => {
      c1.fillStyle = '#162535'; c1.fillRect(0, yStart, cv1.width, 52);
      c1.font = 'bold 13px system-ui'; c1.fillStyle = '#7ef7ce'; c1.textAlign = 'left';
      c1.fillText(title, 10, yStart + 20);
      for (const [ci, deg] of angles.entries()) {
        c1.textAlign = 'center';
        const hi = (deg >= 75 && deg <= 85) || deg === 105 || (deg >= 145 && deg <= 160);
        c1.fillStyle = hi ? '#7de8ff' : '#ffe5ad';
        c1.fillText('+' + deg + '°', lw + ci * cw + cw / 2, yStart + 43);
      }
      c1.textAlign = 'left';
      for (const [ri, aid] of actorList.entries()) {
        const y0 = yStart + 52 + ri * ch;
        c1.fillStyle = ri % 2 ? '#14212e' : '#182838';
        c1.fillRect(0, y0, cv1.width, ch - 2);
        c1.font = 'bold 13px system-ui'; c1.fillStyle = '#e7f2f8';
        c1.fillText(rig3dLab.rigs[aid].spec.name, 10, y0 + 72);
        c1.font = '11px system-ui'; c1.fillStyle = '#9bb8c8';
        c1.fillText('Calibrado V3+3D', 10, y0 + 90);
        for (const [ci, deg] of angles.entries()) {
          renderTile(tA.getContext('2d'), aid, deg, 'calibrated', 'happy');
          c1.drawImage(tA, 0, 0, tileW, tileH, lw + ci * cw + 3, y0 + 4, cw - 6, ch - 10);
        }
      }
    };
    drawBand(4, 'TRAMO 55°–120° (cada 5°: patilla 79–85°, perfil 90°, boca 105–110°)', bandA, ['ciwa', 'joan']);
    drawBand(4 + 52 + 2 * ch + 8, 'TRAMO 125°–180° (cada 5°: 2ª oreja progresiva 144–160°, nuca 180°)', bandB, ['ciwa', 'joan']);

    // --- SHEET 2: Individual V3 vs Calibrated comparison for the remaining 5 cast actors ---
    const fiveActors = ['chris', 'japosai', 'alex', 'lia', 'yeya'];
    const angles5 = [0, 30, 60, 75, 90, 106, 120, 152, 180, -90];
    const cw5 = 148, ch5 = 160, lw5 = 168;
    const cv2 = document.createElement('canvas');
    cv2.width = lw5 + angles5.length * cw5;
    cv2.height = 42 + fiveActors.length * 2 * ch5;
    const c2 = cv2.getContext('2d');
    c2.fillStyle = '#0f1822'; c2.fillRect(0, 0, cv2.width, cv2.height);
    c2.font = 'bold 13px system-ui'; c2.fillStyle = '#98f2d5';
    c2.fillText('ACTOR (ID) / MODO', 10, 26);
    for (const [ci, deg] of angles5.entries()) {
      c2.textAlign = 'center';
      const isTrans = deg === 75 || deg === 106 || deg === 152;
      c2.fillStyle = isTrans ? '#7de8ff' : '#ffe5ad';
      c2.fillText((deg > 0 ? '+' : '') + deg + '°', lw5 + ci * cw5 + cw5 / 2, 26);
    }
    c2.textAlign = 'left';

    const metrics = { continuity3deg: {}, headFidelityVsV3: {} };
    const all7 = ['ciwa', 'joan', 'chris', 'japosai', 'alex', 'lia', 'yeya'];

    for (const [ai, aid] of fiveActors.entries()) {
      const entry = rig3dLab.rigs[aid];
      for (const [mi, [label, mode]] of [['V3 Aprobado', 'v3'], ['Calibrado V3+3D', 'calibrated']].entries()) {
        const y0 = 42 + (ai * 2 + mi) * ch5;
        c2.fillStyle = mi ? '#132632' : '#182433';
        c2.fillRect(0, y0, cv2.width, ch5 - 2);
        c2.font = 'bold 13px system-ui';
        c2.fillStyle = mi ? '#7ef7ce' : '#ffe5ad';
        c2.fillText(entry.spec.name + ' (' + aid + ')', 10, y0 + 68);
        c2.font = '12px system-ui';
        c2.fillText(label, 10, y0 + 88);
        c2.font = '11px system-ui'; c2.fillStyle = '#8fa9b9';
        c2.fillText(entry.spec.style + (entry.spec.facialHair && entry.spec.facialHair !== 'none' ? ' · ' + entry.spec.facialHair : ''), 10, y0 + 108);
        for (const [ci, deg] of angles5.entries()) {
          renderTile(tA.getContext('2d'), aid, deg, mode, 'happy');
          c2.drawImage(tA, lw5 + ci * cw5, y0);
        }
      }
    }

    // Metrics across all 7 actors (pure head crop y=0..132 so torso doesn't pollute head accuracy!)
    for (const aid of all7) {
      metrics.headFidelityVsV3[aid] = {};
      for (const deg of [0, 30, 60, 90, 120, 180, -90]) {
        renderTile(tA.getContext('2d'), aid, deg, 'v3', 'happy');
        renderTile(tB.getContext('2d'), aid, deg, 'calibrated', 'happy');
        metrics.headFidelityVsV3[aid][deg + 'deg'] = imgDiff(tA.getContext('2d'), tB.getContext('2d'), 132);
      }
      // 3°-step continuity across 0..180° (equivalent to 24fps 5s full 360° turn)
      renderTile(tA.getContext('2d'), aid, 0, 'calibrated', 'happy');
      let sum = 0, count = 0, maxStep = 0, maxAt = 0, max144_165 = 0;
      for (let deg = 3; deg <= 180; deg += 3) {
        renderTile(tB.getContext('2d'), aid, deg, 'calibrated', 'happy');
        const m = imgDiff(tA.getContext('2d'), tB.getContext('2d'), 132).mad;
        sum += m; count++;
        if (m > maxStep) { maxStep = m; maxAt = deg; }
        if (deg >= 144 && deg <= 165 && m > max144_165) max144_165 = m;
        tA.getContext('2d').drawImage(tB, 0, 0);
      }
      metrics.continuity3deg[aid] = {
        avgFrameMAD: +(sum / count).toFixed(2),
        maxFrameMAD: maxStep,
        maxStepAtDeg: maxAt,
        maxStep144to165: max144_165
      };
    }

    return {
      png5deg: cv1.toDataURL('image/png').split(',')[1],
      png5actors: cv2.toDataURL('image/png').split(',')[1],
      metrics
    };
  })()`);

  fs.writeFileSync(path.join(OUT, 'rig3d-phase1-5deg-transitions.png'), Buffer.from(res.png5deg, 'base64'));
  fs.writeFileSync(path.join(OUT, 'rig3d-phase1-5actors-v3-sheet.png'), Buffer.from(res.png5actors, 'base64'));
  fs.writeFileSync(path.join(OUT, 'rig3d-phase1-metrics.json'), JSON.stringify(res.metrics, null, 2));
  console.log('Generated Phase 1 sheets & metrics:');
  console.log(JSON.stringify(res.metrics, null, 2));

  if (makeVideo) {
    const fps = 24, totalSec = 10;
    const ffmpeg = process.env.FFMPEG || 'ffmpeg';
    const codec = process.env.M2_CODEC || 'h264_nvenc';
    await evalJS(`(async () => {
      const { model } = await import('./src/characters.js');
      const m = document.createElement('canvas'); m.width = 1440; m.height = 420;
      window.__p1Frame = (t) => {
        const g = m.getContext('2d');
        g.fillStyle = '#101923'; g.fillRect(0, 0, 1440, 420);
        // 0..4s: Ciwa slow 360° turnaround; 4..8s: Joan slow 360° turnaround; 8..10s: 5 actors 0->180 preview
        let actorId, rawYaw, expr = 'happy', jaw = Math.max(0, Math.sin(t * 7.5)) * 0.65;
        if (t < 4) { actorId = 'ciwa'; rawYaw = (t / 4) * Math.PI * 2; }
        else if (t < 8) { actorId = 'joan'; rawYaw = ((t - 4) / 4) * Math.PI * 2; }
        else {
          const list = ['chris', 'japosai', 'alex', 'lia', 'yeya'];
          const lt = t - 8;
          const slot = Math.min(4, Math.floor(lt / 0.4));
          actorId = list[slot];
          rawYaw = ((lt - slot * 0.4) / 0.4) * Math.PI;
          jaw = 0.25;
        }
        const signedYaw = Math.atan2(Math.sin(rawYaw), Math.cos(rawYaw));
        const entry = rig3dLab.rigs[actorId];
        const pose = rig3dLab.buildPose('head', signedYaw, 0, 0.06 * Math.sin(t * 2.2), 0.04 * Math.cos(t * 1.9), jaw, expr, t, {});
        for (const [col, [title, mode]] of [['A · V3 APROBADO', 'v3'], ['B · CALIBRADO V3+3D (FASE 1)', 'calibrated'], ['C · CALIBRADO + PROXY DEBUG', 'dbg']].entries()) {
          const x0 = col * 480;
          g.save();
          g.beginPath(); g.rect(x0, 46, 480, 374); g.clip();
          g.fillStyle = '#efe2c8'; g.fillRect(x0, 46, 480, 374);
          const camOpts = { originX: x0 + 240, originY: 670, scale: 1.25, perspective: 0.00020 };
          const tmp = rig3dLab.solveBodyRig3D(entry.rig, pose, camOpts);
          const dy = 236 - tmp.proj.headCenter.y;
          const solved = rig3dLab.solveBodyRig3D(entry.rig, pose, { ...camOpts, originY: 670 + dy });
          if (mode === 'v3') {
            g.save();
            g.translate(x0 + 240, 236); g.scale(1.25, 1.25);
            g.translate(-160, -(entry.skel.footY - solved.bones3D.headCenter.y));
            model(g, { ...entry.spec, renderEngine: 'v3' }, entry.idx)(t, 1, false, {
              renderEngine: 'v3', relYaw: signedYaw, expression: expr, speaking: jaw > 0.1, mouth: jaw > 0.08 ? jaw : null, elapsed: t
            });
            g.restore();
          } else {
            rig3dLab.renderBodyRig3D(g, solved, mode === 'dbg' ? { proxy: true, landmarks: true } : {}, { headMode: 'calibrated' });
          }
          g.restore();
          g.font = 'bold 14px system-ui'; g.textAlign = 'left';
          g.fillStyle = mode === 'calibrated' ? '#7ef7ce' : '#ffe5ad';
          g.fillText(title, x0 + 12, 30);
        }
        g.fillStyle = '#294054'; g.fillRect(479, 46, 2, 374); g.fillRect(959, 46, 2, 374);
        const deg = Math.round(((rawYaw * 180 / Math.PI) % 360 + 360) % 360);
        g.font = 'bold 14px system-ui'; g.fillStyle = '#7de8ff'; g.textAlign = 'right';
        g.fillText(entry.spec.name + ' (' + actorId + ') · ' + deg + '°', 1428, 30);
        return m.toDataURL('image/jpeg', 0.93).split(',')[1];
      };
    })()`);
    const ff = spawn(ffmpeg, [
      '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0',
      '-pix_fmt', 'yuv420p', '-c:v', codec, '-b:v', '3200k', '-movflags', '+faststart',
      path.join(OUT, 'verify-phase1-transitions-24fps.mp4')
    ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
    const done = once(ff, 'close');
    try {
      for (let f = 0; f < fps * totalSec; f++) {
        const b64 = await evalJS(`window.__p1Frame(${f / fps})`);
        if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await once(ff.stdin, 'drain');
      }
    } finally {
      ff.stdin.end();
    }
    const [code] = await done;
    if (code) throw new Error('ffmpeg verify-phase1-transitions-24fps exit ' + code);
    console.log('Rendered demos/animation-lab/verify-phase1-transitions-24fps.mp4');
  }
  if (pageErrors.length) throw new Error(pageErrors.join('\n'));
});
