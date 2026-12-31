import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { withComparatorPage } from '../src/performance-engine/verify-browser.mjs';

const args = process.argv.slice(2);
const stageIdx = args.indexOf('--stage');
const stage = stageIdx >= 0 ? args[stageIdx + 1] : 'after';
const withVideo = args.includes('--video');

const tmpDir = path.resolve('E:/M2_Material_y_Proyectos/M2-Ciudad-Victor-Sprint02/.tmp-anime-qa');
fs.mkdirSync(tmpDir, { recursive: true });

const cap03 = JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json', import.meta.url), 'utf8'));
const ciwaSpec = cap03.characters.find((c) => c.id === 'ciwa');

// Dedicated anime showcase character (separate visualProfile: 'anime', preserves Cartoon9 cast identity untouched).
// In "before" stage, visualProfile is omitted/ignored by baseline renderer so it shows the exact current spiky/Cartoon9 output.
const animeSpec = {
  id: 'kenji_anime',
  name: 'Kenji',
  gender: 'male',
  build: 'athletic',
  age: 'adult',
  style: 'spiky',
  outfit: 'jacket',
  bottom: 'pants',
  shoes: 'sneakers',
  headwear: 'none',
  eyewear: 'none',
  accessory: 'none',
  color: '#2e5d9e',
  pants: '#222838',
  hair: '#1b2438',
  skin: '#e8bf9c',
  size: 1.03,
  visualProfile: stage === 'before' ? undefined : 'anime',
  face: {
    eyeColor: '#2c7be5',
    eyeSize: 1.08,
    eyeSpacing: 1.0,
    jawShape: 'sharp',
    chinShape: 'pointed'
  }
};

const anglesDeg = [0, 45, 90, 135, 180];

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  if (stage === 'before') {
    const res = await evalJS(`(async () => {
      const mod = await import('/src/animation-lab/rig3d/unified-renderer.js');
      const animeSpec = ${JSON.stringify(animeSpec)};
      const ciwaSpec = ${JSON.stringify(ciwaSpec)};
      const angles = ${JSON.stringify(anglesDeg)};

      function makeStrip(spec, idx, angles, cfg, poseFn, crop) {
        const W = crop ? 300 : 300, H = crop ? 320 : 500;
        const out = document.createElement('canvas');
        out.width = W * angles.length; out.height = H;
        const ctx = out.getContext('2d');
        const r = mod.createUnifiedActorRenderer(spec, idx);
        const telemetry = [];
        angles.forEach((deg, i) => {
          const cv = document.createElement('canvas'); cv.width = 320; cv.height = 540;
          const g = cv.getContext('2d');
          g.fillStyle = '#e7dfd0'; g.fillRect(0, 0, 320, 470);
          g.fillStyle = '#b99c7c'; g.fillRect(0, 470, 320, 70);
          const rep = r(g, 0.35, poseFn(deg * Math.PI / 180, deg), cfg);
          telemetry.push({ deg, head: rep.telemetry.cartoon9Head || rep.telemetry.animeHead || null, art4: rep.telemetry.art4 || null });
          if (crop) {
            ctx.fillStyle = '#e7dfd0'; ctx.fillRect(i * W, 0, W, H);
            const padY = crop.padY || 0;
            ctx.drawImage(cv, crop.sx, crop.sy, crop.sw, crop.sh, i * W, padY, W, H - padY);
          } else {
            ctx.drawImage(cv, 10, 0, 300, 520, i * W, 0, W, H);
          }
          ctx.fillStyle = 'rgba(12,18,30,0.82)'; ctx.fillRect(i * W + 8, 8, 76, 26);
          ctx.fillStyle = '#ffdc86'; ctx.font = 'bold 14px Montserrat, Arial';
          ctx.fillText(deg + '°', i * W + 22, 26);
        });
        return { b64: out.toDataURL('image/png').split(',')[1], telemetry };
      }

      const cfgGpu = { ...mod.DEFAULT_UNIFIED_RIG_CONFIG, visualVersion: 'cartoon9', visualBackend: 'gpu', animeV1: { enabled: true, intensity: 1.0 } };
      const cfgCpu = { ...cfgGpu, visualBackend: 'cpu' };

      const close = makeStrip(animeSpec, 0, angles, cfgGpu, (rad) => ({ action: 'idle', upperAction: 'idle', expression: 'neutral', relYaw: rad, elapsed: 1, blink: 0 }), { sx: 50, sy: 0, sw: 220, sh: 226, padY: 16 });
      const full = makeStrip(animeSpec, 0, angles, cfgGpu, (rad) => ({ action: 'idle', upperAction: 'idle', expression: 'neutral', relYaw: rad, elapsed: 1, blink: 0 }), null);
      const ciwaFull = makeStrip(ciwaSpec, 0, angles, cfgGpu, (rad) => ({ action: 'powerUp', upperAction: 'powerUp', expression: 'angry', relYaw: rad, elapsed: 0.35 }), null);
      const ciwaZoom = makeStrip(ciwaSpec, 0, angles, cfgGpu, (rad) => ({ action: 'powerUp', upperAction: 'powerUp', expression: 'angry', relYaw: rad, elapsed: 0.35 }), { sx: 85, sy: 330, sw: 150, sh: 160 });

      function bench(spec, cfg, poseFn, rounds = 6) {
        const cv = document.createElement('canvas'); cv.width = 320; cv.height = 540;
        const g = cv.getContext('2d');
        const r = mod.createUnifiedActorRenderer(spec, 0);
        // warmup
        for (const deg of angles) r(g, 0.35, poseFn(deg * Math.PI / 180), cfg);
        const times = [];
        for (let k = 0; k < rounds; k++) {
          for (const deg of angles) {
            const t0 = performance.now();
            r(g, 0.35 + k * 0.04, poseFn(deg * Math.PI / 180), cfg);
            times.push(performance.now() - t0);
          }
        }
        times.sort((a, b) => a - b);
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        const p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))];
        return { avgMs: +avg.toFixed(3), p95Ms: +p95.toFixed(3), samples: times.length };
      }

      const perf = {
        animeHead_cpu: bench(animeSpec, cfgCpu, (rad) => ({ action: 'idle', upperAction: 'idle', expression: 'neutral', relYaw: rad, elapsed: 1, blink: 0 })),
        animeHead_gpu: bench(animeSpec, cfgGpu, (rad) => ({ action: 'idle', upperAction: 'idle', expression: 'neutral', relYaw: rad, elapsed: 1, blink: 0 })),
        ciwaPowerUp_cpu: bench(ciwaSpec, cfgCpu, (rad) => ({ action: 'powerUp', upperAction: 'powerUp', expression: 'angry', relYaw: rad, elapsed: 0.35 })),
        ciwaPowerUp_gpu: bench(ciwaSpec, cfgGpu, (rad) => ({ action: 'powerUp', upperAction: 'powerUp', expression: 'angry', relYaw: rad, elapsed: 0.35 }))
      };
      return { close: close.b64, full: full.b64, ciwaFull: ciwaFull.b64, ciwaZoom: ciwaZoom.b64, perf };
    })()`);

    fs.writeFileSync(path.join(tmpDir, 'before_anime_closeup.png'), Buffer.from(res.close, 'base64'));
    fs.writeFileSync(path.join(tmpDir, 'before_anime_fullbody.png'), Buffer.from(res.full, 'base64'));
    fs.writeFileSync(path.join(tmpDir, 'before_ciwa_full.png'), Buffer.from(res.ciwaFull, 'base64'));
    fs.writeFileSync(path.join(tmpDir, 'before_ciwa_zoom.png'), Buffer.from(res.ciwaZoom, 'base64'));
    fs.writeFileSync(path.join(tmpDir, 'before_perf.json'), JSON.stringify(res.perf, null, 2));
    console.log('BEFORE captured:', JSON.stringify(res.perf));
  } else {
    const beforeCloseB64 = fs.readFileSync(path.join(tmpDir, 'before_anime_closeup.png')).toString('base64');
    const beforeFullB64 = fs.readFileSync(path.join(tmpDir, 'before_anime_fullbody.png')).toString('base64');
    const beforeCiwaFullB64 = fs.readFileSync(path.join(tmpDir, 'before_ciwa_full.png')).toString('base64');
    const beforeCiwaZoomB64 = fs.readFileSync(path.join(tmpDir, 'before_ciwa_zoom.png')).toString('base64');

    const res = await evalJS(`(async () => {
      const mod = await import('/src/animation-lab/rig3d/unified-renderer.js');
      const animeSpec = ${JSON.stringify(animeSpec)};
      const ciwaSpec = ${JSON.stringify(ciwaSpec)};
      const angles = ${JSON.stringify(anglesDeg)};

      function loadImg(b64) {
        return new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = 'data:image/png;base64,' + b64;
        });
      }

      function makeStrip(spec, idx, angles, cfg, poseFn, crop) {
        const W = 300, H = crop ? 320 : 500;
        const out = document.createElement('canvas');
        out.width = W * angles.length; out.height = H;
        const ctx = out.getContext('2d');
        const r = mod.createUnifiedActorRenderer(spec, idx);
        const telemetry = [];
        angles.forEach((deg, i) => {
          const cv = document.createElement('canvas'); cv.width = 320; cv.height = 540;
          const g = cv.getContext('2d');
          g.fillStyle = '#e7dfd0'; g.fillRect(0, 0, 320, 470);
          g.fillStyle = '#b99c7c'; g.fillRect(0, 470, 320, 70);
          const rep = r(g, 0.35, poseFn(deg * Math.PI / 180, deg), cfg);
          telemetry.push({ deg, head: rep.telemetry.animeHead || rep.telemetry.cartoon9Head || null, art4: rep.telemetry.art4 || null });
          if (crop) {
            ctx.fillStyle = '#e7dfd0'; ctx.fillRect(i * W, 0, W, H);
            const padY = crop.padY || 0;
            ctx.drawImage(cv, crop.sx, crop.sy, crop.sw, crop.sh, i * W, padY, W, H - padY);
          } else {
            ctx.drawImage(cv, 10, 0, 300, 520, i * W, 0, W, H);
          }
          ctx.fillStyle = 'rgba(12,18,30,0.82)'; ctx.fillRect(i * W + 8, 8, 76, 26);
          ctx.fillStyle = '#8ef0d0'; ctx.font = 'bold 14px Montserrat, Arial';
          ctx.fillText(deg + '°', i * W + 22, 26);
        });
        return { canvas: out, telemetry };
      }

      function composeAB(beforeImg, afterCanvas, titleTop, titleBottom) {
        const W = afterCanvas.width, H = afterCanvas.height, header = 36;
        const out = document.createElement('canvas');
        out.width = W; out.height = (H + header) * 2;
        const ctx = out.getContext('2d');
        ctx.fillStyle = '#121a28'; ctx.fillRect(0, 0, out.width, out.height);
        ctx.fillStyle = '#ff9a8b'; ctx.font = 'bold 18px Montserrat, Arial';
        ctx.fillText(titleTop, 16, 24);
        ctx.drawImage(beforeImg, 0, header, W, H);
        ctx.fillStyle = '#7bf5c8'; ctx.font = 'bold 18px Montserrat, Arial';
        ctx.fillText(titleBottom, 16, header + H + 24);
        ctx.drawImage(afterCanvas, 0, header * 2 + H, W, H);
        return out.toDataURL('image/jpeg', 0.93).split(',')[1];
      }

      const cfgGpu = { ...mod.DEFAULT_UNIFIED_RIG_CONFIG, visualVersion: 'cartoon9', visualBackend: 'gpu', animeV1: { enabled: true, intensity: 1.0 } };
      const cfgCpu = { ...cfgGpu, visualBackend: 'cpu' };

      const [bFull, bCiwaFull, bCiwaZoom] = await Promise.all([
        loadImg(${JSON.stringify(beforeFullB64)}),
        loadImg(${JSON.stringify(beforeCiwaFullB64)}),
        loadImg(${JSON.stringify(beforeCiwaZoomB64)})
      ]);
      const baseAnimeSpec = { ...animeSpec, visualProfile: undefined };
      const bCloseStrip = makeStrip(baseAnimeSpec, 0, angles, cfgGpu, (rad) => ({ action: 'idle', upperAction: 'idle', expression: 'neutral', relYaw: rad, elapsed: 1, blink: 0, lookCamera: true }), { sx: 50, sy: 0, sw: 220, sh: 226, padY: 16 });
      const bClose = bCloseStrip.canvas;

      const aClose = makeStrip(animeSpec, 0, angles, cfgGpu, (rad) => ({ action: 'idle', upperAction: 'idle', expression: 'neutral', relYaw: rad, elapsed: 1, blink: 0, lookCamera: true }), { sx: 50, sy: 0, sw: 220, sh: 226, padY: 16 });
      const aFull = makeStrip(animeSpec, 0, angles, cfgGpu, (rad) => ({ action: 'idle', upperAction: 'idle', expression: 'neutral', relYaw: rad, elapsed: 1, blink: 0, lookCamera: true }), null);
      const aCiwaFull = makeStrip(ciwaSpec, 0, angles, cfgGpu, (rad) => ({ action: 'powerUp', upperAction: 'powerUp', expression: 'angry', relYaw: rad, elapsed: 0.35 }), null);
      const aCiwaZoom = makeStrip(ciwaSpec, 0, angles, cfgGpu, (rad) => ({ action: 'powerUp', upperAction: 'powerUp', expression: 'angry', relYaw: rad, elapsed: 0.35 }), { sx: 85, sy: 330, sw: 150, sh: 160 });

      const closeAB = composeAB(bClose, aClose.canvas, 'ANTES · Perfil base Cartoon9/spiky (0° / 45° / 90° / 135° / 180°)', 'DESPUÉS · Perfil Visual Anime 3D separado (mechones anclados a cráneo, nuca/sienes, ojos y nariz consistentes)');
      const fullAB = composeAB(bFull, aFull.canvas, 'ANTES · Cuerpo completo personaje estilo anime (0° / 45° / 90° / 135° / 180°)', 'DESPUÉS · Cuerpo completo Perfil Visual Anime 3D (0° / 45° / 90° / 135° / 180°)');

      // Ciwa shorts AB: combine zoom + full body comparison
      const ciwaOut = document.createElement('canvas');
      ciwaOut.width = 1500; ciwaOut.height = 36 + 320 + 36 + 320 + 36 + 500;
      const cctx = ciwaOut.getContext('2d');
      cctx.fillStyle = '#121a28'; cctx.fillRect(0, 0, ciwaOut.width, ciwaOut.height);
      cctx.fillStyle = '#ff9a8b'; cctx.font = 'bold 18px Montserrat, Arial';
      cctx.fillText('ANTES · Ciwa powerUp (huecos triangulares en shorts · zoom 0° / 45° / 90° / 135° / 180°)', 16, 24);
      cctx.drawImage(bCiwaZoom, 0, 36, 1500, 320);
      cctx.fillStyle = '#7bf5c8';
      cctx.fillText('DESPUÉS · Ciwa powerUp (shorts cerrados sin rupturas · zoom 0° / 45° / 90° / 135° / 180°)', 16, 36 + 320 + 24);
      cctx.drawImage(aCiwaZoom.canvas, 0, 72 + 320, 1500, 320);
      cctx.fillStyle = '#8fd0ff';
      cctx.fillText('DESPUÉS · Ciwa powerUp cuerpo completo (identidad Cartoon9 preservada · 0° / 45° / 90° / 135° / 180°)', 16, 72 + 640 + 24);
      cctx.drawImage(aCiwaFull.canvas, 0, 108 + 640, 1500, 500);
      const ciwaAB = ciwaOut.toDataURL('image/jpeg', 0.93).split(',')[1];

      // Expressions + Eyelids + Mouth interior sheet (12 panels: 4x3)
      const exprPanels = [
        { label: 'Neutral 0°', yaw: 0, expression: 'neutral', blink: 0, speaking: false, jawOpen: 0, viseme: 'closed' },
        { label: 'Feliz 0° (boca abierta)', yaw: 0, expression: 'happy', blink: 0, speaking: true, jawOpen: 0.72, viseme: 'A' },
        { label: 'Enojado 0° (dientes)', yaw: 0, expression: 'angry', blink: 0, speaking: true, jawOpen: 0.65, viseme: 'E' },
        { label: 'Shock 0° (interior boca)', yaw: 0, expression: 'shock', blink: 0, speaking: true, jawOpen: 0.95, viseme: 'O' },
        { label: 'Triste 0°', yaw: 0, expression: 'sad', blink: 0.15, speaking: false, jawOpen: 0, viseme: 'closed' },
        { label: 'Sarcástico 0°', yaw: 0, expression: 'sarcastic', blink: 0, speaking: false, jawOpen: 0, viseme: 'closed' },
        { label: 'Parpadeo 50% (párpado)', yaw: 0, expression: 'neutral', blink: 0.52, speaking: false, jawOpen: 0, viseme: 'closed' },
        { label: 'Parpadeo 100% (cerrado)', yaw: 0, expression: 'neutral', blink: 1.0, speaking: false, jawOpen: 0, viseme: 'closed' },
        { label: 'Habla A · 45° (dientes+lengua)', yaw: Math.PI / 4, expression: 'happy', blink: 0, speaking: true, jawOpen: 0.85, viseme: 'A' },
        { label: 'Enojado E · 45°', yaw: Math.PI / 4, expression: 'angry', blink: 0, speaking: true, jawOpen: 0.68, viseme: 'E' },
        { label: 'Grito O · 90° perfil', yaw: Math.PI / 2, expression: 'shock', blink: 0, speaking: true, jawOpen: 0.92, viseme: 'O' },
        { label: 'Parpadeo · 90° perfil', yaw: Math.PI / 2, expression: 'neutral', blink: 1.0, speaking: false, jawOpen: 0, viseme: 'closed' }
      ];
      const exprOut = document.createElement('canvas');
      exprOut.width = 300 * 4; exprOut.height = 320 * 3;
      const ectx = exprOut.getContext('2d');
      ectx.fillStyle = '#121a28'; ectx.fillRect(0, 0, exprOut.width, exprOut.height);
      const rAnime = mod.createUnifiedActorRenderer(animeSpec, 0);
      exprPanels.forEach((ep, i) => {
        const cv = document.createElement('canvas'); cv.width = 320; cv.height = 540;
        const g = cv.getContext('2d');
        g.fillStyle = '#e7dfd0'; g.fillRect(0, 0, 320, 540);
        rAnime(g, 0.5, { action: 'idle', upperAction: 'idle', relYaw: ep.yaw, expression: ep.expression, blink: ep.blink, speaking: ep.speaking, jawOpen: ep.jawOpen, viseme: ep.viseme, elapsed: 1, lookCamera: true }, cfgGpu);
        const col = i % 4, row = Math.floor(i / 4);
        ectx.fillStyle = '#e7dfd0'; ectx.fillRect(col * 300, row * 320, 300, 320);
        ectx.drawImage(cv, 50, 0, 220, 226, col * 300, row * 320 + 16, 300, 304);
        ectx.fillStyle = 'rgba(12,18,30,0.84)'; ectx.fillRect(col * 300 + 6, row * 320 + 6, 288, 26);
        ectx.fillStyle = '#ffd98a'; ectx.font = 'bold 13px Montserrat, Arial';
        ectx.fillText(ep.label, col * 300 + 12, row * 320 + 24);
      });
      const exprB64 = exprOut.toDataURL('image/jpeg', 0.93).split(',')[1];

      function bench(spec, cfg, poseFn, rounds = 6) {
        const cv = document.createElement('canvas'); cv.width = 320; cv.height = 540;
        const g = cv.getContext('2d');
        const r = mod.createUnifiedActorRenderer(spec, 0);
        for (const deg of angles) r(g, 0.35, poseFn(deg * Math.PI / 180), cfg);
        const times = [];
        for (let k = 0; k < rounds; k++) {
          for (const deg of angles) {
            const t0 = performance.now();
            r(g, 0.35 + k * 0.04, poseFn(deg * Math.PI / 180), cfg);
            times.push(performance.now() - t0);
          }
        }
        times.sort((a, b) => a - b);
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        const p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))];
        return { avgMs: +avg.toFixed(3), p95Ms: +p95.toFixed(3), samples: times.length };
      }

      const perf = {
        animeHead_cpu: bench(animeSpec, cfgCpu, (rad) => ({ action: 'idle', upperAction: 'idle', expression: 'neutral', relYaw: rad, elapsed: 1, blink: 0 })),
        animeHead_gpu: bench(animeSpec, cfgGpu, (rad) => ({ action: 'idle', upperAction: 'idle', expression: 'neutral', relYaw: rad, elapsed: 1, blink: 0 })),
        ciwaPowerUp_cpu: bench(ciwaSpec, cfgCpu, (rad) => ({ action: 'powerUp', upperAction: 'powerUp', expression: 'angry', relYaw: rad, elapsed: 0.35 })),
        ciwaPowerUp_gpu: bench(ciwaSpec, cfgGpu, (rad) => ({ action: 'powerUp', upperAction: 'powerUp', expression: 'angry', relYaw: rad, elapsed: 0.35 }))
      };

      return { closeAB, fullAB, ciwaAB, exprB64, perf, headTelemetry: aClose.telemetry, ciwaTelemetry: aCiwaFull.telemetry };
    })()`);

    fs.writeFileSync('demos/victor-sprint02-anime-closeup-ab.jpg', Buffer.from(res.closeAB, 'base64'));
    fs.writeFileSync('demos/victor-sprint02-anime-fullbody-ab.jpg', Buffer.from(res.fullAB, 'base64'));
    fs.writeFileSync('demos/victor-sprint02-ciwa-shorts-ab.jpg', Buffer.from(res.ciwaAB, 'base64'));
    fs.writeFileSync('demos/victor-sprint02-anime-expressions.jpg', Buffer.from(res.exprB64, 'base64'));
    fs.writeFileSync(path.join(tmpDir, 'after_perf.json'), JSON.stringify(res.perf, null, 2));
    console.log('AFTER sheets saved. Perf:', JSON.stringify(res.perf));
    console.log('Anime head telemetry:', JSON.stringify(res.headTelemetry.map((x) => ({ deg: x.deg, art: x.head?.artVersion, locks: x.head?.hairLockCount, eyePx: x.head?.eyePixels, dupEye: x.head?.duplicatedEyePixels, farOccluded: x.head?.farEyeOccluded }))));

    if (withVideo) {
      const framesDir = path.join(tmpDir, 'frames');
      fs.rmSync(framesDir, { recursive: true, force: true });
      fs.mkdirSync(framesDir, { recursive: true });
      const totalFrames = 144; // 6 seconds at 24fps
      const batchSize = 24;
      for (let start = 0; start < totalFrames; start += batchSize) {
        const end = Math.min(totalFrames, start + batchSize);
        const batch = await evalJS(`(async () => {
          const mod = await import('/src/animation-lab/rig3d/unified-renderer.js');
          const animeSpec = ${JSON.stringify(animeSpec)};
          const ciwaSpec = ${JSON.stringify(ciwaSpec)};
          const cfgGpu = { ...mod.DEFAULT_UNIFIED_RIG_CONFIG, visualVersion: 'cartoon9', visualBackend: 'gpu', animeV1: { enabled: true, intensity: 1.0 } };
          const rAnime = mod.createUnifiedActorRenderer(animeSpec, 0);
          const rCiwa = mod.createUnifiedActorRenderer(ciwaSpec, 1);
          const frames = [];
          const out = document.createElement('canvas'); out.width = 960; out.height = 540;
          const ctx = out.getContext('2d');
          const cvA = document.createElement('canvas'); cvA.width = 320; cvA.height = 540;
          const gA = cvA.getContext('2d');
          const cvC = document.createElement('canvas'); cvC.width = 320; cvC.height = 540;
          const gC = cvC.getContext('2d');

          for (let f = ${start}; f < ${end}; f++) {
            const t = f / 24;
            ctx.fillStyle = '#e7dfd0'; ctx.fillRect(0, 0, 960, 470);
            ctx.fillStyle = '#b99c7c'; ctx.fillRect(0, 470, 960, 70);

            // Smooth 0 -> 180 -> 0 turnaround over 6s with holds near key angles
            const u = t / 6.0;
            const yaw = Math.PI * (0.5 - 0.5 * Math.cos(u * Math.PI * 2));
            const deg = Math.round(yaw * 180 / Math.PI);

            // Expression & blink & talk transitions
            let expr = 'neutral', speaking = false, jaw = 0, viseme = 'closed', blink = 0;
            if (t >= 0.45 && t < 0.65) blink = Math.sin(((t - 0.45) / 0.20) * Math.PI);
            else if (t >= 4.2 && t < 4.42) blink = Math.sin(((t - 4.2) / 0.22) * Math.PI);
            if (t >= 0.7 && t < 2.2) { expr = 'happy'; speaking = true; jaw = 0.35 + 0.55 * Math.abs(Math.sin(t * 9.5)); viseme = (Math.floor(t * 5) % 2 === 0) ? 'A' : 'E'; }
            else if (t >= 2.2 && t < 4.0) { expr = 'angry'; speaking = true; jaw = 0.45 + 0.45 * Math.abs(Math.sin(t * 7.5)); viseme = (Math.floor(t * 4) % 2 === 0) ? 'O' : 'E'; }
            else if (t >= 4.5 && t < 5.4) { expr = 'shock'; speaking = true; jaw = 0.85; viseme = 'O'; }

            const action = t >= 3.0 && t < 5.2 ? 'powerUp' : 'idle';
            gA.clearRect(0, 0, 320, 540);
            rAnime(gA, t, { action, upperAction: action, relYaw: yaw, expression: expr, blink, speaking, jawOpen: jaw, viseme, elapsed: t }, cfgGpu);

            gC.clearRect(0, 0, 320, 540);
            rCiwa(gC, t, { action: 'powerUp', upperAction: 'powerUp', relYaw: yaw, expression: 'angry', elapsed: t }, cfgGpu);

            // Left: Anime Close-up (primer plano), Middle: Anime Full-body, Right: Ciwa powerUp Full-body
            ctx.fillStyle = '#e7dfd0'; ctx.fillRect(12, 64, 300, 320);
            ctx.drawImage(cvA, 50, 0, 220, 226, 12, 80, 300, 304);
            ctx.strokeStyle = '#1b2438'; ctx.lineWidth = 3; ctx.strokeRect(12, 64, 300, 320);
            ctx.drawImage(cvA, 324, 0, 310, 520);
            ctx.drawImage(cvC, 644, 0, 310, 520);

            ctx.fillStyle = 'rgba(12,18,30,0.85)'; ctx.fillRect(0, 0, 960, 40);
            ctx.fillStyle = '#7bf5c8'; ctx.font = 'bold 15px Montserrat, Arial';
            ctx.fillText('Perfil Anime 3D (Primer Plano + Cuerpo) & Ciwa powerUp (Shorts Fix) · 24fps', 14, 25);
            ctx.fillStyle = '#ffdc86'; ctx.font = 'bold 14px monospace';
            ctx.fillText('t=' + t.toFixed(2) + 's  f=' + String(f).padStart(3,'0') + '  yaw=' + String(deg).padStart(3,' ') + '°  expr=' + expr, 610, 25);

            frames.push(out.toDataURL('image/jpeg', 0.90).split(',')[1]);
          }
          return frames;
        })()`);
        batch.forEach((b64, idx) => {
          fs.writeFileSync(path.join(framesDir, `frame_${String(start + idx).padStart(4, '0')}.jpg`), Buffer.from(b64, 'base64'));
        });
      }
      const ffmpegBin = process.env.FFMPEG_PATH || [
        'ffmpeg',
        'C:/Users/mun2_/.vscode/extensions/kilocode.kilo-code-7.11.3-win32-x64/bin/ffmpeg.exe'
      ].find((bin) => bin === 'ffmpeg' ? (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })() : fs.existsSync(bin));
      if (!ffmpegBin) throw new Error('ffmpeg executable not found; set FFMPEG_PATH');
      execFileSync(ffmpegBin, [
        '-y', '-framerate', '24',
        '-i', path.join(framesDir, 'frame_%04d.jpg'),
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20',
        'demos/victor-sprint02-anime-turn-seq.mp4'
      ], { stdio: 'inherit' });
      console.log('Saved 24fps animated sequence: demos/victor-sprint02-anime-turn-seq.mp4');
    }
  }
  if (pageErrors.length) { console.error(pageErrors); process.exitCode = 1; }
}, { page: 'index', probe: '!!window.M2?.ready', timeout: 180000, webgl: true });
