// Phase 2 Verification: Invisible 3D Hand & Finger Rig (Joan & Ciwa)
// Produces:
//   - demos/animation-lab/hand-rig-poses-and-views.png (R/L handedness 0°/±90°/180° + legacy vs new across semantic poses)
//   - demos/animation-lab/hand-rig-props-and-transfer.png (glass grip & R->L transfer, phone, guitar, handlebar, back 180° + debug)
//   - demos/animation-lab/hand-rig-metrics.json (bone lengths, handedness, fingertip gaps, prop pinning)
//   - (--video) demos/animation-lab/verify-hand-rig-24fps.mp4 (24fps H.264: open->grip->release, 360° articulated turn, props + back)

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

async function withHandPage(fn) {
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
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/hand-rig-lab.html` }, sessionId);
    const evalJS = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result?.value;
    };
    for (let i = 0; i < 150; i++) {
      if (await evalJS('Boolean(window.handRigLab)')) break;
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

await withHandPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(async () => {
    const [{ createBodyRig3D, solveBodyRig3D, renderBodyRig3D }, { anchor, transfer }] = await Promise.all([
      import('./src/animation-lab/rig3d/body-rig.js'),
      import('./src/animation-lab/contact.js')
    ]);
    const cap = await (await fetch('demos/animation-lab/cap03.json')).json();
    const joanIdx = cap.characters.findIndex((c) => c.id === 'joan');
    const ciwaIdx = cap.characters.findIndex((c) => c.id === 'ciwa');
    const joanBody = createBodyRig3D(cap.characters[joanIdx], joanIdx);
    const ciwaBody = createBodyRig3D(cap.characters[ciwaIdx], ciwaIdx);

    // --- SHEET 1: Handedness (0° / +90° / -90° / 180° R & L) + All 14 Semantic Poses (Joan & Ciwa) ---
    const cv1 = document.createElement('canvas');
    cv1.width = 1680; cv1.height = 1040;
    const c1 = cv1.getContext('2d');
    c1.fillStyle = '#0f1822'; c1.fillRect(0, 0, cv1.width, cv1.height);

    const drawCell = (ctx, x, y, w, h, title, fn, accent = '#7ef7ce') => {
      ctx.save();
      ctx.beginPath(); ctx.rect(x + 4, y + 26, w - 8, h - 30); ctx.clip();
      ctx.fillStyle = '#efe2c8'; ctx.fillRect(x + 4, y + 26, w - 8, h - 30);
      fn(x + w / 2, y + h * 0.66);
      ctx.restore();
      ctx.fillStyle = '#162535'; ctx.fillRect(x + 4, y + 4, w - 8, 22);
      ctx.font = 'bold 12px system-ui'; ctx.fillStyle = accent;
      ctx.fillText(title, x + 10, y + 19);
    };

    // Row 0 (top 260px): Joan R & L across Palm 0°, Edge +90°, Edge -90°, Dorsum 180° (8 cells x 210px)
    const viewSpecs = [
      ['Joan Der · Palma 0°', 'joan', 'right', 0, {}],
      ['Joan Der · Canto +90°', 'joan', 'right', 90, {}],
      ['Joan Der · Canto -90°', 'joan', 'right', -90, {}],
      ['Joan Der · Dorso 180°', 'joan', 'right', 180, {}],
      ['Joan Izq · Palma 0°', 'joan', 'left', 0, {}],
      ['Joan Izq · Canto +90°', 'joan', 'left', 90, {}],
      ['Joan Izq · Dorso 180°', 'joan', 'left', 180, {}],
      ['Ciwa Der · Rig 21 Juntas', 'ciwa', 'right', 20, { rig: true }]
    ];
    for (const [i, [lbl, aid, side, deg, dbg]] of viewSpecs.entries()) {
      drawCell(c1, i * 210, 0, 210, 260, lbl, (cx, cy) => {
        handRigLab.renderSingleCloseUp(c1, handRigLab.handRigs[aid], side, 'open', 'none', deg * Math.PI / 180, {}, null, dbg, { originX: cx, originY: cy + 28, scale: 2.35 });
      });
    }

    // Rows 1..3 (3 x 260px): 12 Semantic Poses + Legacy Comparison (240px wide x 7 cols = 1680px -> 21 slots!)
    const poseCards = [
      ['Actual (legacy) · open', 'joan', 'right', 'open', 'none', true],
      ['Nuevo · open (Joan)', 'joan', 'right', 'open', 'none', false],
      ['Nuevo · neutral', 'joan', 'right', 'neutral', 'none', false],
      ['Nuevo · point', 'joan', 'right', 'point', 'none', false],
      ['Nuevo · fist (pulgar frente)', 'joan', 'right', 'fist', 'none', false],
      ['Nuevo · pinch', 'joan', 'right', 'pinch', 'none', false],
      ['Nuevo · thumbsUp', 'joan', 'right', 'thumbsUp', 'none', false],

      ['Actual (legacy) · grip', 'ciwa', 'right', 'glass', 'none', true],
      ['Nuevo · cylinder (Ciwa)', 'ciwa', 'right', 'cylinder', 'none', false],
      ['Nuevo · wave (Ciwa)', 'ciwa', 'left', 'wave', 'none', false],
      ['Nuevo · type (teclear)', 'joan', 'right', 'type', 'none', false],
      ['Nuevo · glass (vaso 3D)', 'joan', 'right', 'glass', 'glass', false],
      ['Nuevo · phone (móvil 3D)', 'ciwa', 'right', 'phone', 'phone', false],
      ['Nuevo · knob (pomo 3D)', 'joan', 'right', 'knob', 'knob', false],

      ['Nuevo · guitar (mástil)', 'joan', 'left', 'guitar', 'guitar', false],
      ['Nuevo · handlebar (frente)', 'ciwa', 'right', 'handlebar', 'handlebar', false],
      ['Manillar · espalda 180°', 'ciwa', 'right', 'handlebar', 'handlebar', false, 180],
      ['Vaso · espalda 180°', 'joan', 'right', 'glass', 'glass', false, 180],
      ['Vaso · oclusión mapa', 'joan', 'right', 'glass', 'glass', false, 20, { occlusion: true }],
      ['Móvil · rig + contactos', 'ciwa', 'right', 'phone', 'phone', false, 25, { rig: true, contacts: true }],
      ['Guitarra · rig + contactos', 'joan', 'left', 'guitar', 'guitar', false, -18, { rig: true, contacts: true }]
    ];

    const metrics = { poses: {}, props: {}, transfer: {} };
    for (const [i, card] of poseCards.entries()) {
      const [lbl, aid, side, pName, propT, isLegacy, deg = 18, dbg = {}] = card;
      const col = i % 7, row = Math.floor(i / 7);
      drawCell(c1, col * 240, 260 + row * 260, 240, 260, lbl, (cx, cy) => {
        if (isLegacy) {
          const tmp = document.createElement('canvas'); tmp.width = 600; tmp.height = 400;
          handRigLab.drawLegacyComparison(tmp.getContext('2d'), handRigLab.handRigs[aid], side, pName);
          c1.drawImage(tmp, 120, 40, 360, 320, col * 240 + 16, 260 + row * 260 + 28, 208, 224);
        } else {
          const out = handRigLab.renderSingleCloseUp(c1, handRigLab.handRigs[aid], side, pName, propT, deg * Math.PI / 180, {}, null, dbg, { originX: cx, originY: cy + 28, scale: 2.35 });
          const views = metrics.poses[pName] ??= {};
          views[aid+'_'+side+'_'+deg] = {
            maxBoneLenError: out.solved.telemetry.maxBoneLenError,
            fingers: Object.fromEntries(Object.entries(out.solved.telemetry.tips).map(([name,t]) =>
              [name,{active:t.active,gap:t.signedGap,segments:t.segmentGaps}]))
          };
          if (propT !== 'none' && deg !== 180 && !dbg.occlusion && !dbg.rig) {
            metrics.props[propT + '_' + aid] = {
              maxBoneLenError: out.solved.telemetry.maxBoneLenError,
              maxPropPenetration: out.solved.telemetry.maxPropPenetration,
              tipGaps: Object.fromEntries(Object.entries(out.solved.telemetry.tips).map(([k, v]) => [k, v.signedGap]))
            };
          }
        }
      }, isLegacy ? '#ffb48a' : '#7ef7ce');
    }

    // --- SHEET 2: Full-body Joan & Ciwa prop integration + Glass R->L Transfer + Back 180° ---
    const cv2 = document.createElement('canvas');
    cv2.width = 1440; cv2.height = 820;
    const c2 = cv2.getContext('2d');
    c2.fillStyle = '#0f1822'; c2.fillRect(0, 0, cv2.width, cv2.height);

    // Glass transfer from Joan's right hand (side -1) to Joan's left hand (side +1) via contact.js transfer()!
    const aR = anchor({ id: 'rightHand', kind: 'grip', position: [-56, 232, 62] });
    const aL = anchor({ id: 'leftHand', kind: 'grip', position: [56, 232, 62] });
    const bodyPanels = [
      ['Joan · Vaso mano der (t=0.0)', joanBody, 0, 0.0, 'rig3d', {}],
      ['Joan · Transferencia vaso (t=0.5)', joanBody, 18, 0.5, 'rig3d', {}],
      ['Joan · Vaso mano izq (t=1.0)', joanBody, -25, 1.0, 'rig3d', {}],
      ['Joan · Vaso vista espalda 180°', joanBody, 180, 1.0, 'rig3d', {}],
      ['Joan · Gesto abierto (Actual)', joanBody, 0, null, 'legacy', {}],
      ['Joan · Gesto abierto (Rig 3D Manos)', joanBody, 0, null, 'rig3d', {}],
      ['Ciwa · Gesto abierto + saludo', ciwaBody, -22, null, 'rig3d', {}],
      ['Joan · Vaso + Debug 3D huesos', joanBody, 35, 1.0, 'rig3d', { bones: true, landmarks: true }]
    ];

    for (const [i, [lbl, bodyRig, deg, tTrans, hMode, dbg]] of bodyPanels.entries()) {
      const col = i % 4, row = Math.floor(i / 4);
      const x0 = col * 360, y0 = row * 410;
      c2.save();
      c2.beginPath(); c2.rect(x0 + 4, y0 + 28, 352, 378); c2.clip();
      c2.fillStyle = '#efe2c8'; c2.fillRect(x0 + 4, y0 + 28, 352, 378);
      c2.fillStyle = '#cf936c'; c2.fillRect(x0 + 4, y0 + 340, 352, 66);
      let pose;
      if (tTrans !== null) {
        const tr = transfer(aR, aL, 0.2, 0.8, tTrans);
        const p = [tr.position.x, tr.position.y, tr.position.z];
        const ownerHand = tr.owner === 'rightHand' ? 'left' : 'right'; // body-rig propGlass.hand: 'left'=side-1, 'right'=side+1
        pose = {
          bodyYaw: deg * Math.PI / 180,
          expression: 'happy',
          propGlass: { hand: ownerHand, localPos: p, tilt: 0.06 },
          leftHandTarget: tr.shared ? p : (ownerHand === 'left' ? null : [-52, 175, 22]),
          rightHandTarget: tr.shared ? p : (ownerHand === 'right' ? null : [52, 175, 22]),
          leftGesture: tr.shared ? 'glass' : 'neutral',
          rightGesture: tr.shared ? 'glass' : 'neutral'
        };
      } else {
        const isCiwa = bodyRig === ciwaBody;
        pose = {
          bodyYaw: deg * Math.PI / 180,
          expression: isCiwa ? 'happy' : 'angry',
          leftHandTarget: isCiwa ? [-96, 206, 36] : [-104, 242, 44],
          rightHandTarget: isCiwa ? [102, 266, 34] : [104, 248, 46],
          leftGesture: 'open',
          rightGesture: isCiwa ? 'wave' : 'open'
        };
      }
      const solved = solveBodyRig3D(bodyRig, pose, { originX: x0 + 180, originY: y0 + 388, scale: 0.78, perspective: 0.00020 });
      renderBodyRig3D(c2, solved, dbg, { headMode: 'calibrated', handMode: hMode });
      if (i <= 3) {
        metrics.transfer['step_' + i] = {
          maxFingerLenError3D: solved.telemetry.maxFingerLenError3D,
          maxFingerPropPenetration3D: solved.telemetry.maxFingerPropPenetration3D,
          glassContactError3D: +solved.telemetry.glassContactError3D.toFixed(4)
        };
      }
      c2.restore();
      c2.fillStyle = '#162535'; c2.fillRect(x0 + 4, y0 + 4, 352, 24);
      c2.font = 'bold 13px system-ui'; c2.fillStyle = hMode === 'legacy' ? '#ffb48a' : '#7ef7ce';
      c2.fillText(lbl, x0 + 10, y0 + 21);
    }

    return {
      png1: cv1.toDataURL('image/png').split(',')[1],
      png2: cv2.toDataURL('image/png').split(',')[1],
      metrics
    };
  })()`);

  fs.writeFileSync(path.join(OUT, 'hand-rig-poses-and-views.png'), Buffer.from(res.png1, 'base64'));
  fs.writeFileSync(path.join(OUT, 'hand-rig-props-and-transfer.png'), Buffer.from(res.png2, 'base64'));
  fs.writeFileSync(path.join(OUT, 'hand-rig-metrics.json'), JSON.stringify(res.metrics, null, 2));
  console.log('Generated hand-rig-poses-and-views.png, hand-rig-props-and-transfer.png, hand-rig-metrics.json');
  console.log(JSON.stringify(res.metrics, null, 2));

  if (makeVideo) {
    const fps = 24, totalSec = 10;
    const ffmpeg = process.env.FFMPEG || 'ffmpeg';
    const codec = process.env.M2_CODEC || 'h264_nvenc';
    await evalJS(`(async () => {
      const m = document.createElement('canvas'); m.width = 1440; m.height = 460;
      const tmpLeg = document.createElement('canvas'); tmpLeg.width = 600; tmpLeg.height = 400;
      window.__handFrame = (t) => {
        const g = m.getContext('2d');
        g.fillStyle = '#0f1822'; g.fillRect(0, 0, 1440, 460);
        // 0..3.5s: Joan open -> glass grip -> release (smooth blend!)
        // 3.5..7.0s: Ciwa articulated hand 360° turn (palm -> +90 edge -> 180 dorsum -> -90 edge -> palm)
        // 7.0..10.0s: Props showcase (phone, guitar, handlebar rotating through 180° back!)
        let aid = 'joan', side = 'right', poseA = 'open', poseB = null, blend = 0, propT = 'none', yaw = 0, label = '';
        if (t < 3.5) {
          aid = 'joan'; propT = 'glass'; yaw = 0.28 + Math.sin(t * 1.4) * 0.25;
          if (t < 1.1) { poseA = 'open'; poseB = 'glass'; blend = t / 1.1; label = 'Joan · Apertura → Agarre vaso'; }
          else if (t < 2.3) { poseA = 'glass'; poseB = 'glass'; blend = 0; label = 'Joan · Agarre firme vaso 3D'; }
          else { poseA = 'glass'; poseB = 'open'; blend = (t - 2.3) / 1.2; label = 'Joan · Soltar vaso'; }
        } else if (t < 7.0) {
          const lt = t - 3.5;
          aid = 'ciwa'; side = 'right'; propT = 'none';
          yaw = (lt / 3.5) * Math.PI * 2;
          const poses = ['open', 'point', 'fist', 'pinch', 'thumbsUp'];
          const pIdx = Math.floor((lt / 3.5) * poses.length) % poses.length;
          const nIdx = (pIdx + 1) % poses.length;
          const pf = ((lt / 3.5) * poses.length) % 1;
          poseA = poses[pIdx]; poseB = poses[nIdx]; blend = pf;
          label = 'Ciwa · Giro 360° (' + Math.round((yaw * 180 / Math.PI) % 360) + '°) · ' + poseA;
        } else {
          const lt = t - 7.0;
          if (lt < 1.0) { aid = 'ciwa'; side = 'right'; poseA = 'phone'; propT = 'phone'; yaw = -0.3 + lt * 0.8; label = 'Ciwa · Teléfono 3D'; }
          else if (lt < 2.0) { aid = 'joan'; side = 'left'; poseA = 'guitar'; propT = 'guitar'; yaw = -0.35 + (lt - 1) * 0.7; label = 'Joan · Mástil guitarra 3D'; }
          else { aid = 'ciwa'; side = 'right'; poseA = 'handlebar'; propT = 'handlebar'; yaw = (lt - 2) * Math.PI; label = 'Ciwa · Manillar 3D (frente → espalda 180°)'; }
        }

        const entry = handRigLab.handRigs[aid];
        handRigLab.drawLegacyComparison(tmpLeg.getContext('2d'), entry, side, poseB && blend > 0.5 ? poseB : poseA);

        const panels = [
          ['A · ACTUAL (character-body.js)', 'legacy'],
          ['B · NUEVO RIG 3D (ARTE 2D)', 'art'],
          ['C · NUEVO RIG 3D (HUESOS + CONTACTOS)', 'dbg']
        ];
        for (const [col, [title, mode]] of panels.entries()) {
          const x0 = col * 480;
          g.save();
          g.beginPath(); g.rect(x0, 44, 480, 416); g.clip();
          g.fillStyle = '#efe2c8'; g.fillRect(x0, 44, 480, 416);
          if (mode === 'legacy') {
            g.drawImage(tmpLeg, 60, 0, 480, 400, x0, 52, 480, 400);
          } else {
            handRigLab.renderSingleCloseUp(g, entry, side, poseA, propT, yaw, {}, null,
              mode === 'dbg' ? { rig: true, contacts: true } : {},
              { originX: x0 + 240, originY: 300, scale: 3.3 }, poseB, blend);
          }
          g.restore();
          g.font = 'bold 14px system-ui'; g.textAlign = 'left';
          g.fillStyle = mode === 'art' ? '#7ef7ce' : (mode === 'legacy' ? '#ffb48a' : '#7de8ff');
          g.fillText(title, x0 + 12, 28);
        }
        g.fillStyle = '#294054'; g.fillRect(479, 44, 2, 416); g.fillRect(959, 44, 2, 416);
        g.font = 'bold 14px system-ui'; g.fillStyle = '#ffe5ad'; g.textAlign = 'right';
        g.fillText(label, 1428, 28);
        return m.toDataURL('image/jpeg', 0.93).split(',')[1];
      };
    })()`);
    const ff = spawn(ffmpeg, [
      '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0',
      '-pix_fmt', 'yuv420p', '-c:v', codec, '-b:v', '3200k', '-movflags', '+faststart',
      path.join(OUT, 'verify-hand-rig-24fps.mp4')
    ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
    const done = once(ff, 'close');
    try {
      for (let f = 0; f < fps * totalSec; f++) {
        const b64 = await evalJS(`window.__handFrame(${f / fps})`);
        if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await once(ff.stdin, 'drain');
      }
    } finally {
      ff.stdin.end();
    }
    const [code] = await done;
    if (code) throw new Error('ffmpeg verify-hand-rig-24fps exit ' + code);
    console.log('Rendered demos/animation-lab/verify-hand-rig-24fps.mp4');
  }
  if (pageErrors.length) throw new Error(pageErrors.join('\n'));
});
