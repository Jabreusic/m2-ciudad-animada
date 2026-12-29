// Priority 1 & 2 Verification:
//   1. Cara Demo (104% headWidth, 105% jawWidth, 42% cheekFullness + default) & Japosai ear anchoring check:
//      demos/animation-lab/ear-anchor-cara-demo.png
//   2. Brand-new independent sitcom scene (Japosai, Lía, Cris + shared 3D glass) driven 100% by JSON
//      via acting-director.js (includes automatic fallback to stable pose when Lía has no beat at t=4.8..7.8s!):
//      demos/animation-lab/new-scene-sitcom-sheet.png
//      demos/animation-lab/new-scene-sitcom-metrics.json
//      (--video) demos/animation-lab/new-scene-sitcom-24fps.mp4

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

async function withLabPage(fn) {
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

await withLabPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(async () => {
    const [{ v3CastPresets, computeSkeleton }, { model }, { createBodyRig3D, solveBodyRig3D, renderBodyRig3D }, { createActingDirector }, { anchor, transfer }] = await Promise.all([
      import('./src/character-v3.js'),
      import('./src/characters.js'),
      import('./src/animation-lab/rig3d/body-rig.js'),
      import('./src/animation-lab/rig3d/acting-director.js'),
      import('./src/animation-lab/contact.js')
    ]);
    const script = await (await fetch('demos/animation-lab/scene-cafeteria-script.json')).json();
    const director = createActingDirector(script);

    // --- PART 1: Cara Demo (104/105/42 & default) + Japosai Ear Anchor Verification Sheet ---
    const caraDef = structuredClone(Object.values(v3CastPresets).find((p) => p.id === 'cara_demo'));
    const cara104 = structuredClone(caraDef);
    cara104.name = 'Cara Demo 104/105/42';
    cara104.face.headWidth = 1.04;
    cara104.face.jawWidth = 1.05;
    cara104.face.cheekFullness = 0.42;
    const japoSpec = rig3dLab.rigs.japosai.spec;

    const earCases = [
      ['Cara Demo 104/105/42 · V3 actual', cara104, 'v3'],
      ['Cara Demo 104/105/42 · Lab anclado', cara104, 'calibrated'],
      ['Cara Demo preset · Lab anclado', caraDef, 'calibrated'],
      ['Japosai · V3 actual (180° flota)', japoSpec, 'v3'],
      ['Japosai · Lab anclado', japoSpec, 'calibrated']
    ];
    const earAngles = [
      ['0°', 0, 0, 0],
      ['+35°', 35, 0, 0],
      ['+90°', 90, 0, 0],
      ['+135°', 135, 0, 0],
      ['180°', 180, 0, 0],
      ['180° + tilt', 180, -0.18, 0.14],
      ['0° + tilt', 0, 0.22, -0.16]
    ];
    const ew = 152, eh = 160, elw = 215;
    const cvEar = document.createElement('canvas');
    cvEar.width = elw + earAngles.length * ew;
    cvEar.height = 40 + earCases.length * eh;
    const ce = cvEar.getContext('2d');
    ce.fillStyle = '#0f1822'; ce.fillRect(0, 0, cvEar.width, cvEar.height);
    ce.font = 'bold 13px system-ui'; ce.fillStyle = '#7ef7ce';
    ce.fillText('VERIFICACIÓN OREJAS (ANCLAJE)', 10, 25);
    for (const [ci, [lbl]] of earAngles.entries()) {
      ce.textAlign = 'center'; ce.fillStyle = '#ffe5ad';
      ce.fillText(lbl, elw + ci * ew + ew / 2, 25);
    }
    ce.textAlign = 'left';

    for (const [ri, [lbl, spec, mode]] of earCases.entries()) {
      const y0 = 40 + ri * eh;
      ce.fillStyle = mode === 'calibrated' ? '#132632' : '#1b2430';
      ce.fillRect(0, y0, cvEar.width, eh - 2);
      ce.font = 'bold 12px system-ui';
      ce.fillStyle = mode === 'calibrated' ? '#7ef7ce' : '#ffb48a';
      ce.fillText(lbl, 10, y0 + 82);
      const rig = createBodyRig3D(spec, ri);
      const skel = computeSkeleton(spec, ri);
      for (const [ci, [, deg, pitch, roll]] of earAngles.entries()) {
        const x0 = elw + ci * ew;
        const rad = deg * Math.PI / 180;
        ce.save();
        ce.beginPath(); ce.rect(x0 + 3, y0 + 3, ew - 6, eh - 8); ce.clip();
        ce.fillStyle = '#efe2c8'; ce.fillRect(x0 + 3, y0 + 3, ew - 6, eh - 8);
        if (mode === 'v3') {
          ce.translate(x0 + ew / 2, y0 + 96); ce.rotate(roll); ce.scale(0.68, 0.68);
          ce.translate(-160, -(skel.footY - (skel.footY - skel.hipY + skel.torsoLen + skel.neckLength + 57 * skel.headScale * 0.96)));
          model(ce, { ...spec, renderEngine: 'v3' }, ri)(0, 1, false, { renderEngine: 'v3', relYaw: rad, expression: 'neutral', elapsed: 0 });
        } else {
          const baseY = y0 + 96 + skel.footY * 0.68;
          const tmp = solveBodyRig3D(rig, { bodyYaw: rad, headPitch: pitch, headRoll: roll, expression: 'neutral' }, { originX: x0 + ew / 2, originY: baseY, scale: 0.68, perspective: 0.00020 });
          const dy = (y0 + 96) - tmp.proj.headCenter.y;
          const solved = solveBodyRig3D(rig, { bodyYaw: rad, headPitch: pitch, headRoll: roll, expression: 'neutral' }, { originX: x0 + ew / 2, originY: baseY + dy, scale: 0.68, perspective: 0.00020 });
          renderBodyRig3D(ce, solved, {}, { headMode: 'calibrated', handMode: 'rig3d' });
        }
        ce.restore();
      }
    }

    // --- PART 2: Brand-New Independent Sitcom Scene (Japosai, Lía, Cris + Shared 3D Glass) ---
    const cast = {
      japosai: { rig: rig3dLab.rigs.japosai.rig, x: 240, baseYaw: 0.48 },
      lia:     { rig: rig3dLab.rigs.lia.rig,     x: 640, baseYaw: -0.15 },
      chris:   { rig: rig3dLab.rigs.chris.rig,   x: 1030, baseYaw: -0.52 }
    };

    const drawSitcomFrame = (ctx, W, H, t) => {
      // Warm cafeteria background (different location from Cap 3!)
      ctx.fillStyle = '#e7d9bf'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#5a788a'; ctx.fillRect(70, 56, W - 140, 210);
      ctx.fillStyle = '#a7cde0'; ctx.fillRect(84, 70, W - 168, 182);
      ctx.strokeStyle = '#3b4f5c'; ctx.lineWidth = 6;
      for (let gx = 280; gx < W - 100; gx += 260) { ctx.beginPath(); ctx.moveTo(gx, 70); ctx.lineTo(gx, 252); ctx.stroke(); }
      ctx.fillStyle = '#c48358'; ctx.fillRect(0, 392, W, H - 392);
      ctx.fillStyle = '#8b573b'; ctx.fillRect(0, 386, W, 10);
      // Cafe counter table between Lía & Cris
      ctx.fillStyle = '#7c4d32'; ctx.fillRect(460, 312, 390, 14);
      ctx.fillStyle = '#5c3823'; ctx.fillRect(486, 326, 14, 78); ctx.fillRect(810, 326, 14, 78);

      const dJ = director.evaluate('japosai', t);
      const dL = director.evaluate('lia', t);
      const dC = director.evaluate('chris', t);

      // Shared 3D glass smoothly transferred from Lía's hand to Cris's hand between t=2.8s and t=4.2s!
      const gFrom = anchor({ id: 'lia_hold', kind: 'grip', position: [715, 224, 52] });
      const gTo   = anchor({ id: 'chris_hold', kind: 'grip', position: [942, 232, 54] });
      const tr = transfer(gFrom, gTo, 2.8, 4.1, t);
      const glassOwner = t < 3.45 ? 'lia' : 'chris';
      const inTransfer = t >= 2.6 && t <= 4.3;

      const frameReport = { t: +t.toFixed(3), actors: {}, glassOwner, inTransfer };

      const solveActor = (id, d, baseX, baseYaw) => {
        const rig = cast[id].rig;
        const shH = rig.skel.footY - rig.skel.hipY + rig.skel.torsoLen * 0.72;
        const yaw = baseYaw + d.look * 0.24;
        const openAmt = d.open;
        let leftTarget = null, rightTarget = null, propGlass = null;
        let leftG = d.gesture === 'point' ? 'point' : (d.gesture === 'shrug' ? 'wave' : (openAmt > 0.3 ? 'open' : 'neutral'));
        let rightG = openAmt > 0.25 ? 'open' : 'neutral';

        if (id === 'japosai') {
          if (openAmt > 0.15) {
            leftTarget = [-94 - openAmt * 18, shH - 42 + openAmt * 38, 38];
            rightTarget = [96 + openAmt * 26, shH - 36 + openAmt * 46, 48];
            rightG = d.gesture === 'point' ? 'point' : 'open';
          }
        } else if (id === 'lia') {
          if (glassOwner === 'lia') {
            const reachX = inTransfer ? 74 + (t - 2.6) * 28 : 54;
            propGlass = { hand: 'right', localPos: [reachX, shH - 32 + d.b * 8, 56], tilt: inTransfer ? 0.12 : 0.04 };
            leftTarget = [-58, shH - 72 + openAmt * 22, 22];
          } else if (d.fallback) {
            // Automatic fallback stable pose when Lía has no beat (t=4.4..8.0s)!
            leftTarget = [-54, shH - 84 + d.breath * 4, 18];
            rightTarget = [54, shH - 84 - d.breath * 4, 18];
            leftG = 'neutral'; rightG = 'neutral';
          }
        } else if (id === 'chris') {
          if (glassOwner === 'chris') {
            const toastLift = t > 5.2 ? Math.sin((t - 5.2) * 2.4) * 14 + 16 : 0;
            propGlass = { hand: 'left', localPos: [-62, shH - 28 + toastLift + d.b * 8, 56], tilt: -0.06 };
            rightTarget = [58 + openAmt * 14, shH - 78 + openAmt * 28, 22];
          } else {
            leftTarget = [-56 - (inTransfer ? 26 : 0), shH - 76 + (inTransfer ? 38 : 0), inTransfer ? 52 : 20];
            rightTarget = [56, shH - 82, 18];
          }
        }

        const solved = solveBodyRig3D(rig, {
          bodyYaw: yaw,
          pelvisOffset: [d.weight * 9, -4.5 - Math.abs(d.weight) * 2 + d.breath * 1.4, 0],
          chestLeanX: -d.weight * 0.04,
          chestLeanZ: d.b * 0.03,
          headYaw: d.look * 0.22,
          headPitch: d.down * 0.28,
          headRoll: d.weight * 0.04 + (d.lag - d.lead) * 0.05,
          expression: d.emotion,
          smile: d.emotion === 'happy' ? 0.35 : 0,
          blink: d.blink,
          gazeX: d.look * 3.8,
          gazeY: d.down * 3.2,
          speaking: !d.fallback && d.energy > 0.65 && Math.sin(t * 9 + baseX) > -0.2,
          jawOpen: !d.fallback && d.energy > 0.65 ? Math.max(0, Math.sin(t * 9 + baseX)) * 0.65 : 0,
          leftHandTarget: leftTarget,
          rightHandTarget: rightTarget,
          leftGesture: leftG,
          rightGesture: rightG,
          propGlass
        }, { originX: baseX, originY: 428, scale: 0.74, perspective: 0.00018 });

        // Ground shadow
        ctx.beginPath(); ctx.ellipse(baseX + d.weight * 6, 430, 54, 10, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(30,18,32,0.22)'; ctx.fill();
        renderBodyRig3D(ctx, solved, {}, { headMode: 'calibrated', handMode: 'rig3d' });

        frameReport.actors[id] = {
          intent: d.intent,
          fallback: d.fallback,
          armLenErr: +solved.telemetry.maxArmLenError3D.toFixed(5),
          legLenErr: +solved.telemetry.maxLegLenError3D.toFixed(5),
          fingerLenErr: +solved.telemetry.maxFingerLenError3D.toFixed(5),
          glassErr: +solved.telemetry.glassContactError3D.toFixed(5)
        };
      };

      solveActor('japosai', dJ, cast.japosai.x, cast.japosai.baseYaw);
      solveActor('lia', dL, cast.lia.x, cast.lia.baseYaw);
      solveActor('chris', dC, cast.chris.x, cast.chris.baseYaw);

      // Header bar showing active JSON intents + fallback indicator
      ctx.fillStyle = 'rgba(16,24,33,0.88)'; ctx.fillRect(0, 0, W, 38);
      ctx.font = 'bold 14px system-ui'; ctx.fillStyle = '#7ef7ce';
      ctx.fillText('ESCENA NUEVA REUTILIZABLE (JSON) · Japosai / Lía / Cris + Vaso 3D', 14, 24);
      ctx.textAlign = 'right'; ctx.fillStyle = '#ffe5ad';
      ctx.fillText(
        't=' + t.toFixed(2) + 's · Japosai:' + dJ.intent + ' · Lía:' + (dL.fallback ? 'FALLBACK estable' : dL.intent) + ' · Cris:' + dC.intent,
        W - 14, 24
      );
      ctx.textAlign = 'left';
      return frameReport;
    };

    window.__drawSitcomFrame = drawSitcomFrame;

    // Generate 6-instant contact sheet (2x3 grid) + full 192-frame metrics
    const instants = [0.9, 1.9, 3.1, 3.9, 5.4, 6.8];
    const sw = 640, sh = 240;
    const cvSheet = document.createElement('canvas');
    cvSheet.width = sw * 2; cvSheet.height = sh * 3;
    const cs = cvSheet.getContext('2d');
    const tmp = document.createElement('canvas'); tmp.width = 1280; tmp.height = 480;
    const tc = tmp.getContext('2d');
    for (const [i, ts] of instants.entries()) {
      drawSitcomFrame(tc, 1280, 480, ts);
      cs.drawImage(tmp, (i % 2) * sw, Math.floor(i / 2) * sh, sw, sh);
    }

    // Collect full 192-frame telemetry (8s @ 24fps)
    let maxArmErr = 0, maxLegErr = 0, maxFingerErr = 0, maxGlassErr = 0, fallbackFramesLia = 0;
    for (let f = 0; f < 192; f++) {
      const rep = drawSitcomFrame(tc, 1280, 480, f / 24);
      if (rep.actors.lia.fallback) fallbackFramesLia++;
      for (const a of Object.values(rep.actors)) {
        maxArmErr = Math.max(maxArmErr, a.armLenErr);
        maxLegErr = Math.max(maxLegErr, a.legLenErr);
        maxFingerErr = Math.max(maxFingerErr, a.fingerLenErr);
        maxGlassErr = Math.max(maxGlassErr, a.glassErr);
      }
    }

    return {
      earPng: cvEar.toDataURL('image/png').split(',')[1],
      sheetPng: cvSheet.toDataURL('image/png').split(',')[1],
      metrics: {
        scene: script.scene,
        frames: 192,
        fps: 24,
        actors: script.actors,
        fallbackFramesLia,
        maxArmErr,
        maxLegErr,
        maxFingerErr,
        maxGlassErr
      }
    };
  })()`);

  fs.writeFileSync(path.join(OUT, 'ear-anchor-cara-demo.png'), Buffer.from(res.earPng, 'base64'));
  fs.writeFileSync(path.join(OUT, 'new-scene-sitcom-sheet.png'), Buffer.from(res.sheetPng, 'base64'));
  fs.writeFileSync(path.join(OUT, 'new-scene-sitcom-metrics.json'), JSON.stringify(res.metrics, null, 2));
  console.log('Generated ear-anchor-cara-demo.png, new-scene-sitcom-sheet.png, new-scene-sitcom-metrics.json');
  console.log(JSON.stringify(res.metrics, null, 2));

  if (makeVideo) {
    const fps = 24, totalSec = 8;
    const ffmpeg = process.env.FFMPEG || 'ffmpeg';
    const codec = process.env.M2_CODEC || 'h264_nvenc';
    await evalJS(`(() => {
      const m = document.createElement('canvas'); m.width = 1280; m.height = 480;
      const mc = m.getContext('2d');
      window.__sitcomJpg = (t) => {
        window.__drawSitcomFrame(mc, 1280, 480, t);
        return m.toDataURL('image/jpeg', 0.93).split(',')[1];
      };
    })()`);
    const ff = spawn(ffmpeg, [
      '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0',
      '-pix_fmt', 'yuv420p', '-c:v', codec, '-b:v', '3600k', '-movflags', '+faststart',
      path.join(OUT, 'new-scene-sitcom-24fps.mp4')
    ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
    const done = once(ff, 'close');
    try {
      for (let f = 0; f < fps * totalSec; f++) {
        const b64 = await evalJS(`window.__sitcomJpg(${f / fps})`);
        if (!ff.stdin.write(Buffer.from(b64, 'base64'))) await once(ff.stdin, 'drain');
      }
    } finally {
      ff.stdin.end();
    }
    const [code] = await done;
    if (code) throw new Error('ffmpeg new-scene-sitcom-24fps exit ' + code);
    console.log('Rendered demos/animation-lab/new-scene-sitcom-24fps.mp4');
  }
  if (pageErrors.length) throw new Error(pageErrors.join('\n'));
});
