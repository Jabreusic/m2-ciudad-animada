import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { withComparatorPage } from '../src/performance-engine/verify-browser.mjs';
import { validateProject } from '../src/schema.js';

const renderMp4 = process.argv.includes('--render-mp4');
const projectPath = path.resolve('demos/interaccion-exageracion/interaccion-exageracion.json');
const sheetPath = path.resolve('demos/interaccion-exageracion/interaccion-exageracion-sheet.jpg');
const mp4Path = path.resolve('demos/interaccion-exageracion/interaccion-exageracion.mp4');
const project = JSON.parse(fs.readFileSync(projectPath, 'utf8'));

function findFfmpeg() {
  const candidates = [
    process.env.FFMPEG_PATH,
    'ffmpeg',
    'C:/Users/mun2_/.vscode/extensions/kilocode.kilo-code-7.11.3-win32-x64/bin/ffmpeg.exe'
  ].filter(Boolean);
  for (const bin of candidates) {
    if (bin === 'ffmpeg') {
      try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return 'ffmpeg'; } catch {}
    } else if (fs.existsSync(bin)) return bin;
  }
  throw new Error('ffmpeg not found');
}

const validation = validateProject(project);
console.log('Schema validation:', JSON.stringify({ ok: validation.ok, errors: validation.errors, warnings: validation.warnings }));
if (!validation.ok) {
  console.error('Project schema validation FAILED:', validation.errors);
  process.exit(1);
}

// 9 key dramatic beats covering: handshake approach/contact, debt demand, anticipation pause,
// peak squash (-20%), peak stretch (+24%), handsOnHead peak, natural recovery & punchline!
const beats = [
  { t: 0.6, label: '01 · t=0.60s · Acercamiento saludo (Shot 1: duo)' },
  { t: 2.0, label: '02 · t=2.00s · Saludo palma-palma (Joan+Ciwa)' },
  { t: 4.9, label: '03 · t=4.90s · Joan reclama deuda (Shot 2: wide)' },
  { t: 6.95, label: '04 · t=6.95s · Pausa / anticipación (doubleTake)' },
  { t: 8.16, label: '05 · t=8.16s · Squash exagerado Ciwa (-20%)' },
  { t: 8.49, label: '06 · t=8.49s · Stretch exagerado Ciwa (+24%)' },
  { t: 11.3, label: '07 · t=11.30s · Manos a cabeza (Shot 3: diagRight)' },
  { t: 13.6, label: '08 · t=13.60s · Remate cómico (shrug · Shot 1)' },
  { t: 15.4, label: '09 · t=15.40s · Vuelta a postura natural (idle)' }
];

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  const res = await evalJS(`(() => {
    const p = ${JSON.stringify(project)};
    const beats = ${JSON.stringify(beats)};
    const insp = M2.inspectProjectText(JSON.stringify(p));
    M2.setProject(insp.raw);
    M2.resize(1280, 720);

    // 3x3 high-res 16:9 contact sheet (1920 x 1080)
    const cw = 640, ch = 360;
    const out = document.createElement('canvas');
    out.width = cw * 3; out.height = ch * 3;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#0d1420'; ctx.fillRect(0, 0, out.width, out.height);

    const telemetry = [];
    beats.forEach((b, idx) => {
      M2.renderAt(b.t);
      const col = idx % 3, row = Math.floor(idx / 3);
      ctx.drawImage(M2.engine.canvas, col * cw, row * ch, cw, ch);

      const actors = M2.engine.actors.map((a, i) => {
        const rep = a.unifiedReport || {};
        return {
          id: p.characters[i].id,
          usedUnified: rep.used === true,
          action: rep.action,
          mood: rep.mood,
          headArt: rep.telemetry?.cartoon9Head?.artVersion || 'fallback',
          elasticity: +(rep.telemetry?.cartoonElasticity || 0).toFixed(3),
          armErr: rep.telemetry?.maxArmLenError3D ?? null,
          legErr: rep.telemetry?.maxLegLenError3D ?? null,
          shortsTrim: rep.telemetry?.art4?.shortsCuffTrimmed ?? null,
          headReach: rep.telemetry?.headContactSleevePixels ?? null,
          pos: [+(a.x || 0).toFixed(3), +(a.z || 0).toFixed(3)]
        };
      });
      const social = (M2.engine.sceneState.socialContactReports || []).map((r) => ({
        kind: r.kind, state: r.state, weight: +r.weight.toFixed(3), fitError: r.fitError != null ? +r.fitError.toFixed(4) : null
      }));
      telemetry.push({ t: b.t, label: b.label, actors, social });

      ctx.fillStyle = 'rgba(10,16,28,0.86)';
      ctx.fillRect(col * cw + 8, row * ch + 8, cw - 16, 26);
      ctx.fillStyle = '#8ef0d0';
      ctx.font = 'bold 14px Montserrat, Arial';
      ctx.fillText(b.label, col * cw + 14, row * ch + 26);

      const ciwa = actors[1];
      const badge = social.length
        ? 'handshake fitErr=' + (social[0].fitError ?? '-') + ' w=' + social[0].weight
        : 'ciwa: act=' + ciwa.action + ' el=' + ciwa.elasticity + ' mood=' + ciwa.mood + ' armErr=' + (ciwa.armErr ? ciwa.armErr.toExponential(0) : '0');
      ctx.fillStyle = 'rgba(10,16,28,0.80)';
      ctx.fillRect(col * cw + 8, row * ch + ch - 30, cw - 16, 22);
      ctx.fillStyle = '#ffdc86';
      ctx.font = '12px monospace';
      ctx.fillText(badge, col * cw + 14, row * ch + ch - 15);
    });

    // Sweep 24fps audit across entire 16s for zero fallback & zero teleport (>0.35m root jump)
    let fallbackCount = 0, maxJump = 0, maxJumpAt = null, maxArmErr = 0, maxLegErr = 0, handshakeMinErr = Infinity, elasticMin = 0, elasticMax = 0;
    let prevPos = null;
    for (let f = 0; f <= 384; f += 4) {
      const t = f / 24;
      M2.renderAt(t);
      const curPos = [];
      for (let i = 0; i < M2.engine.actors.length; i++) {
        const a = M2.engine.actors[i];
        const rep = a.unifiedReport;
        if (!rep?.used || rep.telemetry?.cartoon9Head?.artVersion !== 'cartoon9') fallbackCount++;
        maxArmErr = Math.max(maxArmErr, rep?.telemetry?.maxArmLenError3D || 0);
        maxLegErr = Math.max(maxLegErr, rep?.telemetry?.maxLegLenError3D || 0);
        if (i === 1) {
          const e = rep?.telemetry?.cartoonElasticity || 0;
          elasticMin = Math.min(elasticMin, e);
          elasticMax = Math.max(elasticMax, e);
        }
        curPos.push([a.x || 0, a.z || 0]);
        if (prevPos) {
          const d = Math.hypot(curPos[i][0] - prevPos[i][0], curPos[i][1] - prevPos[i][1]);
          if (d > maxJump) { maxJump = d; maxJumpAt = { t: +t.toFixed(2), actor: p.characters[i].id, dist: +d.toFixed(4) }; }
        }
      }
      prevPos = curPos;
      for (const r of (M2.engine.sceneState.socialContactReports || [])) {
        if (r.kind === 'handshake' && r.weight > 0.95 && r.fitError != null) handshakeMinErr = Math.min(handshakeMinErr, r.fitError);
      }
    }

    return {
      preflight: insp.report,
      sheetB64: out.toDataURL('image/jpeg', 0.92).split(',')[1],
      telemetry,
      audit: {
        fallbackCount,
        maxJump: +maxJump.toFixed(4),
        maxJumpAt,
        maxArmErr,
        maxLegErr,
        handshakeMinErr: Number.isFinite(handshakeMinErr) ? +handshakeMinErr.toFixed(4) : null,
        elasticMin: +elasticMin.toFixed(3),
        elasticMax: +elasticMax.toFixed(3)
      }
    };
  })()`);

  fs.writeFileSync(sheetPath, Buffer.from(res.sheetB64, 'base64'));
  console.log('Preflight:', JSON.stringify(res.preflight));
  console.log('Audit:', JSON.stringify(res.audit, null, 2));
  console.log('Beats:', JSON.stringify(res.telemetry.map((x) => ({
    t: x.t,
    social: x.social,
    joan: { act: x.actors[0].action, mood: x.actors[0].mood, art: x.actors[0].headArt },
    ciwa: { act: x.actors[1].action, mood: x.actors[1].mood, el: x.actors[1].elasticity, art: x.actors[1].headArt },
    japosai: { act: x.actors[2].action, mood: x.actors[2].mood, art: x.actors[2].headArt }
  })), null, 2));
  console.log('pageErrors:', pageErrors.length);
  if (pageErrors.length) { console.error(pageErrors); process.exitCode = 1; }

  if (renderMp4 && pageErrors.length === 0) {
    const ffmpegBin = findFfmpeg();
    const fps = 24;
    const totalFrames = Math.round(project.duration * fps);
    console.log(`Rendering ${totalFrames} frames (1920x1080 @ ${fps}fps) to ${mp4Path}...`);

    await evalJS(`(() => {
      const insp = M2.inspectProjectText(${JSON.stringify(JSON.stringify(project))});
      if (!insp.report.ok || insp.report.warnings.length || insp.report.adjustments.length) {
        throw new Error('Strict JSON preflight failed: ' + JSON.stringify(insp.report));
      }
      M2.setProject(insp.raw);
      M2.resize(1920, 1080);
      return true;
    })()`);

    const proc = spawn(ffmpegBin, [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0',
      '-an',
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      '-t', String(project.duration),
      mp4Path
    ], { stdio: ['pipe', 'inherit', 'inherit'] });

    const procExit = new Promise((resolve, reject) => {
      proc.on('error', reject);
      proc.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg exited ' + code))));
    });

    const tStart = Date.now();
    let renderFallbacks = 0;
    for (let f = 0; f < totalFrames; f++) {
      const out = await evalJS(`(() => {
        M2.renderAt(${f / fps});
        let fb = 0;
        for (const a of M2.engine.actors) {
          if (!a.unifiedReport?.used || a.unifiedReport?.telemetry?.cartoon9Head?.artVersion !== 'cartoon9') fb++;
        }
        return { fb, b64: M2.engine.canvas.toDataURL('image/jpeg', 0.93).split(',')[1] };
      })()`);
      renderFallbacks += out.fb;
      const buf = Buffer.from(out.b64, 'base64');
      if (!proc.stdin.write(buf)) {
        await new Promise((r) => proc.stdin.once('drain', r));
      }
      if (f % 48 === 0 || f === totalFrames - 1) {
        console.log(`Frame ${f + 1}/${totalFrames} (${((Date.now() - tStart) / 1000).toFixed(1)}s, fallbacks=${renderFallbacks})`);
      }
    }
    proc.stdin.end();
    await procExit;
    console.log(`MP4 encoded: ${mp4Path} (${(fs.statSync(mp4Path).size / 1024 / 1024).toFixed(2)} MB, totalFallbacks=${renderFallbacks})`);
    if (renderFallbacks > 0) throw new Error('Detected rig fallback during 1080p render: ' + renderFallbacks);
  }
}, { page: 'index', probe: '!!window.M2?.ready', timeout: 600000, webgl: true });
