// Renders the two short visual verification clips requested before batch re-render:
//  1) demos/animation-lab/verify-turn.mp4 (24 fps, 8s): Side-by-side V3 vs Lab continuous
//     360° head/body turnaround with expressions & lip movement (Lía + Ciwa).
//  2) demos/animation-lab/verify-joan-gesture.mp4 (24 fps, ~3.9s): Side-by-side V3 vs Lab
//     Scene 14 Cap. 3 (6.60s..10.458s) with real voice audio verifying Joan's open gesture
//     (7.0s..9.0s) and silent partner reactions.
import { withComparatorPage } from '../performance-engine/verify-browser.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const out = 'demos/animation-lab';
const fps = 24;
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const codec = process.env.M2_CODEC || 'h264_nvenc';

async function encodeClip(name, totalFrames, snapFn, audioArgs = []) {
  const ff = spawn(ffmpeg, [
    '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'mjpeg', '-i', 'pipe:0',
    ...audioArgs,
    '-pix_fmt', 'yuv420p', '-c:v', codec, '-b:v', '3200k', '-movflags', '+faststart',
    `${out}/${name}.mp4`
  ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
  const done = once(ff, 'close');
  try {
    for (let f = 0; f < totalFrames; f++) {
      const buf = await snapFn(f);
      if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
    }
  } finally {
    ff.stdin.end();
  }
  const [code] = await done;
  if (code) throw new Error(`ffmpeg failed on ${name} (exit ${code})`);
  console.log('Rendered', `${out}/${name}.mp4`);
}

await withComparatorPage(async ({ evalJS, pageErrors }) => {
  // Preload modules & reusable canvases once
  await evalJS(`(async () => {
    const [{ model }, { computeSkeleton }, { evaluatePerformanceActor, renderPerformanceCharacter }, { drawV3Head }, { fabric }] = await Promise.all([
      import('./src/characters.js'),
      import('./src/character-v3.js'),
      import('./src/performance-engine/index.js'),
      import('./src/animation-lab/head-v3.js'),
      import('./src/animation-lab/skin.js')
    ]);
    const cap = await (await fetch('demos/animation-lab/cap03.json')).json();
    const cv1 = document.createElement('canvas'); cv1.width = 1280; cv1.height = 420;
    const cv2 = document.createElement('canvas'); cv2.width = 1280; cv2.height = 410;
    window.__vClips = {
      turn(t) {
        const isSecond = t >= 4;
        const localT = isSecond ? t - 4 : t;
        const actorId = isSecond ? 'ciwa' : 'lia';
        const idx = cap.characters.findIndex(c => c.id === actorId);
        const spec = cap.characters[idx];
        const skel = computeSkeleton(spec, idx);
        const rawYaw = (localT / 4) * Math.PI * 2;
        const yaw = Math.atan2(Math.sin(rawYaw), Math.cos(rawYaw));
        const mood = localT < 1.3 ? 'happy' : localT < 2.6 ? 'surprised' : 'angry';
        const speaking = localT > 0.35 && localT < 3.45;
        const g = cv1.getContext('2d');
        g.fillStyle = '#132230'; g.fillRect(0, 0, 1280, 420);
        for (const [col, isLab] of [false, true].entries()) {
          const ox = col * 640;
          g.save();
          g.beginPath(); g.rect(ox, 44, 640, 376); g.clip();
          g.fillStyle = '#f2e5cb'; g.fillRect(ox, 44, 640, 376);
          g.fillStyle = '#d39a72'; g.fillRect(ox, 344, 640, 76);
          const scale = 0.68;
          g.translate(ox + 320, 396);
          g.scale(scale, scale);
          g.translate(-160, -skel.footY);
          if (!isLab) {
            model(g, { ...spec, renderEngine: 'v3' }, idx)(localT, 1, false, {
              renderEngine: 'v3', relYaw: yaw, expression: mood, speaking,
              cueText: 'Hola, mira el giro completo con expresiones.', cueElapsed: localT, cueDuration: 3.4, elapsed: localT
            });
          } else {
            const perf = evaluatePerformanceActor(spec, idx, localT, {
              relYaw: yaw, headYaw: yaw, chestYaw: yaw, pelvisYaw: yaw,
              expression: mood, speaking,
              cueText: 'Hola, mira el giro completo con expresiones.', cueElapsed: localT, cueDuration: 3.4,
              holdAmp: 0.35
            });
            renderPerformanceCharacter(g, spec, idx, perf.rig, perf.soft, {
              ...perf.state, lab: true, fabric, drawHead: drawV3Head
            });
          }
          g.restore();
        }
        g.fillStyle = '#294054'; g.fillRect(639, 44, 2, 376);
        g.font = 'bold 17px system-ui'; g.textAlign = 'left';
        g.fillStyle = '#d8e8f2'; g.fillText('A · V3 APROBADO (BASE)', 16, 29);
        g.fillStyle = '#98f2d5'; g.fillText('B · LABORATORIO (head-v3 + rig)', 656, 29);
        const deg = Math.round(((rawYaw * 180 / Math.PI) % 360));
        g.fillStyle = '#ffd98a'; g.textAlign = 'right';
        g.fillText(spec.name + ' · ' + deg + '° · ' + mood, 1264, 29);
        return cv1.toDataURL('image/jpeg', 0.93).split(',')[1];
      },
      joan(t) {
        lab.render(13, t, true, '', 'v3');
        const g = cv2.getContext('2d');
        g.fillStyle = '#132230'; g.fillRect(0, 0, 1280, 410);
        g.drawImage(document.getElementById('legacy'), 0, 50, 640, 360);
        g.drawImage(document.getElementById('art'), 640, 50, 640, 360);
        g.fillStyle = '#294054'; g.fillRect(639, 50, 2, 360);
        g.font = 'bold 17px system-ui'; g.textAlign = 'left';
        g.fillStyle = '#d8e8f2'; g.fillText('A · V3 APROBADO (BASE)', 16, 32);
        g.fillStyle = '#98f2d5'; g.fillText('B · LABORATORIO (head-v3 + arm-ik)', 656, 32);
        g.fillStyle = '#ffd98a'; g.textAlign = 'right';
        g.fillText('Escena 14 · Joan gesto · t=' + t.toFixed(2) + 's', 1264, 32);
        return cv2.toDataURL('image/jpeg', 0.93).split(',')[1];
      }
    };
  })()`);

  await encodeClip('verify-turn', fps * 8, async (f) =>
    Buffer.from(await evalJS(`window.__vClips.turn(${f / fps})`), 'base64')
  );

  const startSec = 6.60;
  const durSec = 10.458334 - startSec;
  await encodeClip(
    'verify-joan-gesture',
    Math.ceil(durSec * fps),
    async (f) => Buffer.from(await evalJS(`window.__vClips.joan(${startSec + f / fps})`), 'base64'),
    ['-ss', String(startSec), '-i', `${out}/voz.wav`, '-c:a', 'aac', '-shortest']
  );

  if (pageErrors.length) throw new Error(pageErrors.join('\n'));
}, { lab: true, webgl: true });
