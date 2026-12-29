// Verification generator for Phase A (Ciwa & Joan 3D->2D Head Proxy) and Phase B (Joan 3D->2D Body + Glass)
// Produces:
//   - demos/animation-lab/rig3d-ciwa-joan-sheet.png (0°, ±30°, ±60°, ±90°, ±120°, 180° vs V3 & head-v3 fallback)
//   - demos/animation-lab/rig3d-body-orbit.png (Joan 3D->2D body + glass contact + open gesture across 360° + depth debug)
//   - demos/animation-lab/verify-rig3d-24fps.mp4 (24 fps H.264 continuous turnaround + gestures: V3 | 3D->2D Art | 3D->2D Debug)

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
  // 1. High-res 0/±30/±60/±90/±120/180 comparison sheet for Ciwa & Joan
  const sheetB64 = await evalJS(`(async () => {
    const [{ model }, { evaluatePerformanceActor, renderPerformanceCharacter }, { drawV3Head }] = await Promise.all([
      import('./src/characters.js'),
      import('./src/performance-engine/index.js'),
      import('./src/animation-lab/head-v3.js')
    ]);
    const angles = [0, 30, 60, 90, 120, 180, -120, -90, -60, -30];
    const actors = ['ciwa', 'joan'];
    const cw = 165, ch = 175, lw = 140;
    const cv = document.createElement('canvas');
    cv.width = lw + angles.length * cw;
    cv.height = 42 + actors.length * 4 * ch;
    const c = cv.getContext('2d');
    c.fillStyle = '#121c27'; c.fillRect(0, 0, cv.width, cv.height);
    c.font = 'bold 14px system-ui'; c.fillStyle = '#98f2d5';
    c.fillText('ACTOR / MODO', 10, 26);
    for (const [ci, deg] of angles.entries()) {
      c.textAlign = 'center'; c.fillStyle = '#ffe5ad';
      c.fillText((deg > 0 ? '+' : '') + deg + '°', lw + ci * cw + cw / 2, 26);
    }
    c.textAlign = 'left';

    const rowModes = [
      ['V3 Aprobado', 'v3'],
      ['head-v3 fallback', 'fb'],
      ['Rig 3D→2D (Arte)', 'art'],
      ['Rig 3D→2D (Debug)', 'dbg']
    ];
    for (const [ai, aid] of actors.entries()) {
      const entry = rig3dLab.rigs[aid];
      for (const [mi, [label, mode]] of rowModes.entries()) {
        const y0 = 42 + (ai * 4 + mi) * ch;
        c.fillStyle = mi % 2 ? '#172330' : '#1b2a38';
        c.fillRect(0, y0, cv.width, ch - 2);
        c.font = 'bold 13px system-ui';
        c.fillStyle = mode === 'art' ? '#98f2d5' : '#d6e5f0';
        c.fillText(entry.spec.name, 10, y0 + 78);
        c.fillStyle = '#a5bdcc';
        c.fillText(label, 10, y0 + 98);

        for (const [ci, deg] of angles.entries()) {
          const rad = deg * Math.PI / 180;
          const x0 = lw + ci * cw;
          const cx = x0 + cw / 2;
          c.save();
          c.beginPath(); c.rect(x0 + 2, y0 + 2, cw - 4, ch - 6); c.clip();
          c.fillStyle = '#efe2c8'; c.fillRect(x0 + 2, y0 + 2, cw - 4, ch - 6);

          if (mode === 'v3') {
            const perf = evaluatePerformanceActor(entry.spec, entry.idx, 0, { relYaw: rad, headYaw: rad, expression: 'happy', holdAmp: 0, blink: 0 });
            c.translate(cx, y0 + 98); c.scale(0.84, 0.84);
            c.translate(-160, -perf.rig.bones.head.pos[1]);
            model(c, { ...entry.spec, renderEngine: 'v3' }, entry.idx)(0, 1, false, {
              renderEngine: 'v3', relYaw: rad, expression: 'happy', elapsed: 0
            });
          } else if (mode === 'fb') {
            const perf = evaluatePerformanceActor(entry.spec, entry.idx, 0, { relYaw: rad, headYaw: rad, chestYaw: rad, pelvisYaw: rad, expression: 'happy', holdAmp: 0, blink: 0 });
            c.translate(cx, y0 + 98); c.scale(0.84, 0.84);
            c.translate(-perf.rig.bones.head.pos[0], -perf.rig.bones.head.pos[1]);
            renderPerformanceCharacter(c, entry.spec, entry.idx, perf.rig, perf.soft, { ...perf.state, lab: true, drawHead: drawV3Head, blink: 0 });
          } else {
            const solved = rig3dLab.solveBodyRig3D(entry.rig, { bodyYaw: rad, expression: 'happy', smile: 0.35 }, { originX: cx, originY: y0 + 382, scale: 0.84, perspective: 0.00022 });
            rig3dLab.renderBodyRig3D(c, solved, mode === 'dbg' ? { proxy: true, bones: true, landmarks: true, normals: true } : {});
          }
          c.restore();
        }
      }
    }
    return cv.toDataURL('image/png').split(',')[1];
  })()`);
  fs.writeFileSync(path.join(OUT, 'rig3d-ciwa-joan-sheet.png'), Buffer.from(sheetB64, 'base64'));

  // 2. Phase B Body + 3D Glass + Open Gesture Orbit Sheet (Joan)
  const bodyB64 = await evalJS(`(() => {
    const entry = rig3dLab.rigs.joan;
    const cv = document.createElement('canvas'); cv.width = 1440; cv.height = 760;
    const c = cv.getContext('2d');
    c.fillStyle = '#121c27'; c.fillRect(0, 0, 1440, 760);
    const cols = [
      ['Brindis 3D · 0°', 'toast', 0, {}],
      ['Brindis 3D · +55°', 'toast', 55, {}],
      ['Brindis 3D · +115°', 'toast', 115, {}],
      ['Gesto abierto · 0°', 'gesture', 0, {}],
      ['Brindis · Profundidad', 'toast', 55, { depth: true }],
      ['Brindis · Huesos 3D', 'toast', 55, { proxy: true, bones: true, landmarks: true }],
      ['Gesto · Huesos 3D', 'gesture', 0, { bones: true, landmarks: true }],
      ['Caminata 3D · +75°', 'walk', 75, {}]
    ];
    for (const [i, [lbl, preset, deg, dbg]] of cols.entries()) {
      const col = i % 4, row = Math.floor(i / 4);
      const x0 = col * 360, y0 = row * 380;
      c.save();
      c.beginPath(); c.rect(x0 + 4, y0 + 30, 352, 346); c.clip();
      c.fillStyle = '#efe2c8'; c.fillRect(x0 + 4, y0 + 30, 352, 346);
      c.fillStyle = '#cf936c'; c.fillRect(x0 + 4, y0 + 312, 352, 64);
      const pose = rig3dLab.buildPose(preset, deg * Math.PI / 180, 0, 0, 0, 0.25, preset === 'gesture' ? 'angry' : 'happy', 0.45);
      const solved = rig3dLab.solveBodyRig3D(entry.rig, pose, { originX: x0 + 180, originY: y0 + 356, scale: 0.72, perspective: 0.00020 });
      rig3dLab.renderBodyRig3D(c, solved, dbg);
      c.restore();
      c.fillStyle = '#162535'; c.fillRect(x0 + 4, y0 + 4, 352, 26);
      c.font = 'bold 14px system-ui'; c.fillStyle = '#98f2d5';
      c.fillText(lbl, x0 + 12, y0 + 22);
    }
    return cv.toDataURL('image/png').split(',')[1];
  })()`);
  fs.writeFileSync(path.join(OUT, 'rig3d-body-orbit.png'), Buffer.from(bodyB64, 'base64'));
  console.log('Generated rig3d-ciwa-joan-sheet.png and rig3d-body-orbit.png');

  if (makeVideo) {
    const fps = 24, totalSec = 10;
    const ffmpeg = process.env.FFMPEG || 'ffmpeg';
    const codec = process.env.M2_CODEC || 'h264_nvenc';
    await evalJS(`(async () => {
      const { model } = await import('./src/characters.js');
      const m = document.createElement('canvas'); m.width = 1440; m.height = 420;
      window.__rig3dFrame = (t) => {
        const g = m.getContext('2d');
        g.fillStyle = '#132230'; g.fillRect(0, 0, 1440, 420);
        // 0..3.5s: Ciwa close-up 360° head turn; 3.5..7s: Joan close-up 360° head turn; 7..10s: Joan Phase B body+glass 360° orbit
        const phase = t < 3.5 ? 0 : t < 7.0 ? 1 : 2;
        const lt = phase === 0 ? t : phase === 1 ? t - 3.5 : t - 7.0;
        const span = phase === 2 ? 3.0 : 3.5;
        const actorId = phase === 0 ? 'ciwa' : 'joan';
        const entry = rig3dLab.rigs[actorId];
        const rawYaw = (lt / span) * Math.PI * 2;
        const signedYaw = Math.atan2(Math.sin(rawYaw), Math.cos(rawYaw));
        const jaw = Math.max(0, Math.sin(lt * 8.5)) * 0.78;
        const expr = lt < span * 0.45 ? 'happy' : lt < span * 0.78 ? 'surprised' : 'angry';
        const isHead = phase < 2;
        const pose = rig3dLab.buildPose(isHead ? 'head' : 'toast', signedYaw, 0, 0.14 * Math.sin(lt * 2.5), 0.08 * Math.cos(lt * 2), jaw, expr, lt);
        const panels = [
          ['A · V3 APROBADO', 'v3'],
          ['B · RIG 3D→2D (ARTE)', 'art'],
          ['C · RIG 3D→2D (DEBUG)', 'dbg']
        ];
        for (const [col, [title, mode]] of panels.entries()) {
          const x0 = col * 480;
          g.save();
          g.beginPath(); g.rect(x0, 46, 480, 374); g.clip();
          g.fillStyle = '#efe2c8'; g.fillRect(x0, 46, 480, 374);
          if (!isHead) { g.fillStyle = '#cf936c'; g.fillRect(x0, 344, 480, 76); }
          const camOpts = isHead
            ? { originX: x0 + 240, originY: 690, scale: 1.32, perspective: 0.00022 }
            : { originX: x0 + 240, originY: 396, scale: 0.72, perspective: 0.00020 };
          const solved = rig3dLab.solveBodyRig3D(entry.rig, pose, camOpts);
          if (mode === 'v3') {
            g.save();
            if (isHead) {
              g.translate(x0 + 240, 232); g.scale(1.32, 1.32);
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
            rig3dLab.renderBodyRig3D(g, solved, mode === 'dbg' ? { proxy: true, bones: true, landmarks: true, normals: isHead } : {});
          }
          g.restore();
          g.font = 'bold 15px system-ui'; g.textAlign = 'left';
          g.fillStyle = mode === 'art' ? '#98f2d5' : '#d8e8f2';
          g.fillText(title, x0 + 12, 30);
        }
        g.fillStyle = '#294054'; g.fillRect(479, 46, 2, 374); g.fillRect(959, 46, 2, 374);
        const deg = Math.round((rawYaw * 180 / Math.PI) % 360);
        g.font = 'bold 15px system-ui'; g.fillStyle = '#ffd98a'; g.textAlign = 'right';
        g.fillText((isHead ? 'Fase A · ' : 'Fase B · ') + entry.spec.name + ' · ' + deg + '° · ' + expr, 1428, 30);
        return m.toDataURL('image/jpeg', 0.93).split(',')[1];
      };
    })()`);

    const ff = spawn(ffmpeg, [
      '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0',
      '-pix_fmt', 'yuv420p', '-c:v', codec, '-b:v', '3200k', '-movflags', '+faststart',
      path.join(OUT, 'verify-rig3d-24fps.mp4')
    ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
    const done = once(ff, 'close');
    try {
      for (let f = 0; f < fps * totalSec; f++) {
        const b64 = await evalJS(`window.__rig3dFrame(${f / fps})`);
        if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await once(ff.stdin, 'drain');
      }
    } finally {
      ff.stdin.end();
    }
    const [code] = await done;
    if (code) throw new Error('ffmpeg verify-rig3d-24fps exit ' + code);
    console.log('Rendered demos/animation-lab/verify-rig3d-24fps.mp4');
  }
  if (pageErrors.length) throw new Error(pageErrors.join('\n'));
});
