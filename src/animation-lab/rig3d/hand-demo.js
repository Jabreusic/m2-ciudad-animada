import { Vector3 as V, Quaternion, Euler } from '../../../vendor/three.module.js';
import { drawArticulatedHand } from '../../character-body.js';
import { createCamera2D } from './camera.js';
import { createHandRig3D, solveHandRig3D, renderHandRig3D, buildPropSolid3D, HAND_POSES } from './hand-rig.js';

const $ = (id) => document.getElementById(id);
const cap = await (await fetch('demos/animation-lab/cap03.json')).json();

const handRigs = {};
for (const id of cap.characters.map(c=>c.id)) {
  const idx = cap.characters.findIndex((c) => c.id === id);
  const spec = cap.characters[idx];
  handRigs[id] = {
    idx, spec,
    right: createHandRig3D(spec, idx, 'right'),
    left: createHandRig3D(spec, idx, 'left')
  };
}

const INK = '#201d31';

export function drawProp2D(c, propSolid, cam, isOcc = false) {
  if (!propSolid) return;
  const pr = cam.project(propSolid.center);
  const k = pr.k ?? cam.scale;
  c.save();
  c.translate(pr.x, pr.y);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (propSolid.propType === 'glass') {
    const r = propSolid.radius * k, hh = propSolid.halfHeight * k;
    c.fillStyle = isOcc ? 'rgba(255,190,85,0.85)' : 'rgba(218,244,255,0.84)';
    c.strokeStyle = INK; c.lineWidth = Math.max(2, 1.4 * k);
    c.beginPath(); c.moveTo(-r, -hh); c.lineTo(r, -hh); c.lineTo(r * 0.84, hh); c.lineTo(-r * 0.84, hh); c.closePath();
    c.fill();
    if (!isOcc) {
      c.fillStyle = '#e89b38';
      c.beginPath(); c.moveTo(-r * 0.90, -hh * 0.35); c.lineTo(r * 0.90, -hh * 0.35); c.lineTo(r * 0.78, hh * 0.90); c.lineTo(-r * 0.78, hh * 0.90); c.closePath(); c.fill();
    }
    c.stroke();
  } else if (propSolid.propType === 'phone') {
    const hw = propSolid.halfExtents.x * k, hh = propSolid.halfExtents.y * k;
    c.fillStyle = isOcc ? '#ffbe55' : '#262e3d';
    c.strokeStyle = INK; c.lineWidth = Math.max(2, 1.4 * k);
    c.beginPath(); c.roundRect(-hw, -hh, hw * 2, hh * 2, 4 * k); c.fill(); c.stroke();
    if (!isOcc) {
      c.fillStyle = '#5eb8e6';
      c.beginPath(); c.roundRect(-hw * 0.82, -hh * 0.82, hw * 1.64, hh * 1.56, 2 * k); c.fill();
    }
  } else if (propSolid.propType === 'guitar') {
    const r = propSolid.radius * k, hh = propSolid.halfHeight * k;
    c.fillStyle = isOcc ? '#ffbe55' : '#8a522c';
    c.strokeStyle = INK; c.lineWidth = Math.max(2, 1.4 * k);
    c.beginPath(); c.rect(-hh, -r, hh * 2, r * 2); c.fill(); c.stroke();
    if (!isOcc) {
      c.strokeStyle = '#efe0b4'; c.lineWidth = Math.max(1, 0.5 * k);
      for (const s of [-0.55, -0.18, 0.18, 0.55]) {
        c.beginPath(); c.moveTo(-hh, s * r); c.lineTo(hh, s * r); c.stroke();
      }
    }
  } else if (propSolid.propType === 'handlebar') {
    const r = propSolid.radius * k, hh = propSolid.halfHeight * k;
    c.fillStyle = isOcc ? '#ffbe55' : '#2b303a';
    c.strokeStyle = INK; c.lineWidth = Math.max(2, 1.4 * k);
    c.beginPath(); c.roundRect(-hh, -r, hh * 2, r * 2, r * 0.45); c.fill(); c.stroke();
  } else if (propSolid.propType === 'knob') {
    const r = propSolid.radius * k;
    c.fillStyle = isOcc ? '#ffbe55' : '#e2b24c';
    c.strokeStyle = INK; c.lineWidth = Math.max(2, 1.4 * k);
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  c.restore();
}

export function renderSingleCloseUp(c, entry, handSide, poseName, propType, yawRad, wristDofs, fingerOverrides, debug, camOpts = {}, poseTo = null, blend = 0) {
  const handRig = entry[handSide];
  const cam = createCamera2D({ originX: 300, originY: 260, scale: 3.4, perspective: 0.0005, ...camOpts });
  const rotY = new Quaternion().setFromEuler(new Euler(0, yawRad, 0, 'YXZ'));

  // Anatomical forearm approach & prop placement per object type:
  //   - glass: horizontal forearm from wrist side so 4 fingers wrap horizontally around cylinder & thumb opposes on top!
  //   - phone: diagonal forearm from below-side so phone sits snugly in palm with thumb opposing front & 4 fingers wrapping far edge!
  //   - guitar/handlebar: approach from below-side so fingers wrap over cylinder neck/grip!
  const rSign = handRig.radialSign;
  const elbowLocal = propType === 'glass'
    ? new V(-rSign * 56, -4, -10)
    : propType === 'phone'
      ? new V(-rSign * 26, -48, -10)
      : (propType === 'guitar' || propType === 'handlebar')
        ? new V(rSign * -18, -48, -10)
        : new V(0, -56, -8);
  const wristWorld = new V(0, 0, 0);
  const elbowWorld = elbowLocal.clone().applyQuaternion(rotY);

  const palmHintLocal = propType === 'glass'
    ? new V(0, 0.15, 1.0)
    : propType === 'handlebar'
      ? new V(0, -0.35, 1.0)
      : propType === 'guitar'
        ? new V(0, 0.25, 1.0)
        : new V(0, 0, 1.0);
  const palmHint = palmHintLocal.clone().applyQuaternion(rotY);

  let propSolid = null;
  if (propType && propType !== 'none') {
    const localCenter = propType === 'glass'
      ? new V(rSign * (handRig.palmLen * 0.62), 2, 10.8)
      : propType === 'phone'
        ? new V(rSign * 3, handRig.palmLen * 0.66, 6.2)
        : propType === 'guitar'
          ? new V(0, handRig.palmLen * 0.68, 8.8)
          : propType === 'handlebar'
            ? new V(0, handRig.palmLen * 0.64, 8.4)
            : new V(0, handRig.palmLen * 0.68, 12.2);
    propSolid = buildPropSolid3D(propType, localCenter.clone().applyQuaternion(rotY), rotY);
  }

  const solved = solveHandRig3D(handRig, {
    wristPos: wristWorld,
    elbowPos: elbowWorld,
    palmHint,
    pose: poseName,
    poseTo,
    blend,
    wristDofs,
    fingerOverrides,
    propSolid
  }, cam);

  // Draw forearm stub into wrist
  const skin = entry.spec.skin || '#cf8e66';
  const eP = solved.elbowProj, wP = solved.wristProj;
  const k = wP.k ?? cam.scale;
  if(!propSolid){
  c.save();
  c.strokeStyle = INK; c.lineWidth = (handRig.palmWidth * 0.70 + 4.2) * k; c.lineCap = 'round';
  c.beginPath(); c.moveTo(eP.x, eP.y); c.lineTo(wP.x, wP.y); c.stroke();
  c.strokeStyle = skin; c.lineWidth = (handRig.palmWidth * 0.70) * k;
  c.beginPath(); c.moveTo(eP.x, eP.y); c.lineTo(wP.x, wP.y); c.stroke();
  c.restore();
  }

  if (propSolid) {
    renderHandRig3D(c,solved,debug,{skin,includeProp:true});
  } else {
    renderHandRig3D(c, solved, debug, { skin, layer: 'all' });
  }
  return { solved, propSolid, cam };
}

function drawLegacyComparison(c, entry, handSide, poseName) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#efe2c8'; c.fillRect(0, 0, 600, 400);
  const skin = entry.spec.skin || '#cf8e66';
  const legacyGesture = ['glass', 'cylinder', 'phone', 'knob', 'guitar', 'handlebar'].includes(poseName)
    ? 'grip' : (['open', 'wave'].includes(poseName) ? 'open' : (poseName === 'point' ? 'point' : (poseName === 'fist' || poseName === 'thumbsUp' ? 'fist' : (poseName === 'pinch' ? 'pinch' : 'relaxed'))));
  const paint = (p, fill, stroke = INK, w = 4) => {
    const pp = typeof p === 'string' ? new Path2D(p) : p;
    if (fill) { c.fillStyle = fill; c.fill(pp); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(pp); }
  };
  const oval = (x, y, rx, ry, fill, stroke = null, w = 4) => {
    const p = new Path2D(); p.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); paint(p, fill, stroke, w);
  };
  const line = (a, b, w, col) => { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  c.save();
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.translate(300, 230); c.scale(3.4, 3.4);
  line([0, 42], [0, 0], 15, INK); line([0, 42], [0, 0], 10, skin);
  drawArticulatedHand({ c, paint, path: paint, oval, line }, [0, 0], [0, 42], handSide === 'right' ? -1 : 1, skin, INK, legacyGesture, {
    hand: handSide, mirror: false, hideThumb: legacyGesture === 'grip'
  }, 1.0);
  c.restore();
}

let animMode = null, raf = 0, t0 = 0;
function stopAnim() { animMode = null; cancelAnimationFrame(raf); }

function getFingerOverrides() {
  const ov = {};
  const to = +$('thumbOpp').value, tc = +$('thumbCurl').value;
  $('vThumbOpp').textContent = to < 0 ? 'auto' : to.toFixed(2);
  $('vThumbCurl').textContent = tc < 0 ? 'auto' : tc.toFixed(2);
  if (to >= 0 || tc >= 0) {
    ov.thumb = {};
    if (to >= 0) ov.thumb.opp = to;
    if (tc >= 0) ov.thumb.curl = tc;
  }
  for (const [id, key, lbl] of [['fIndex', 'index', 'vIdx'], ['fMiddle', 'middle', 'vMid'], ['fRing', 'ring', 'vRng'], ['fPinky', 'pinky', 'vPnk']]) {
    const v = +$(id).value;
    $(lbl).textContent = v < 0 ? 'auto' : v.toFixed(2);
    if (v >= 0) ov[key] = { curl: v };
  }
  return Object.keys(ov).length ? ov : null;
}

function drawFrame(poseOverride = null, poseTo = null, blend = 0) {
  const actorId = $('actor').value;
  const handSel = $('hand').value;
  const poseName = poseOverride || $('pose').value;
  const propType = $('prop').value;
  const yawDeg = +$('yaw').value;
  const pronDeg = +$('pron').value, flexDeg = +$('flex').value, devDeg = +$('dev').value;
  $('vYaw').textContent = yawDeg + '°';
  $('vPron').textContent = pronDeg + '°';
  $('vFlex').textContent = flexDeg + '°';
  $('vDev').textContent = devDeg + '°';

  const entry = handRigs[actorId];
  const wristDofs = { pronation: pronDeg * Math.PI / 180, flexion: flexDeg * Math.PI / 180, deviation: devDeg * Math.PI / 180 };
  const debug = { rig: $('dbgRig').checked, contacts: $('dbgContacts').checked, occlusion: $('dbgOcc').checked };
  const fingerOverrides = getFingerOverrides();

  drawLegacyComparison($('legacy').getContext('2d'), entry, handSel === 'left' ? 'left' : 'right', poseName);

  const c = $('rig3d').getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#efe2c8'; c.fillRect(0, 0, 600, 400);

  let out;
  if (handSel === 'both') {
    out = renderSingleCloseUp(c, entry, 'right', poseName, propType, yawDeg * Math.PI / 180, wristDofs, fingerOverrides, debug, { originX: 175, originY: 270, scale: 2.8 }, poseTo, blend);
    renderSingleCloseUp(c, entry, 'left', poseName, propType, yawDeg * Math.PI / 180, wristDofs, fingerOverrides, debug, { originX: 425, originY: 270, scale: 2.8 }, poseTo, blend);
  } else {
    out = renderSingleCloseUp(c, entry, handSel, poseName, propType, yawDeg * Math.PI / 180, wristDofs, fingerOverrides, debug, { originX: 300, originY: 270, scale: 3.4 }, poseTo, blend);
  }

  const tel = out.solved.telemetry;
  $('log').textContent =
    `Mano: ${tel.hand} (radial ${tel.radialSign > 0 ? '+X' : '-X'}) · Normal palma Z: ${tel.palmFacingZ} · ` +
    `Err. longitud falanges: ${tel.maxBoneLenError.toFixed(5)} px · Penetración prop: ${tel.maxPropPenetration.toFixed(2)} px`;
  return out;
}

function tick(now) {
  if (!animMode) return;
  const t = (now - t0) / 1000;
  if (animMode === 'grip') {
    const cyc = t % 3.0;
    const targetPose = $('prop').value !== 'none' ? $('prop').value : 'cylinder';
    if (cyc < 1.0) drawFrame('open', targetPose, cyc);
    else if (cyc < 2.0) drawFrame(targetPose, targetPose, 0);
    else drawFrame(targetPose, 'open', cyc - 2.0);
  } else if (animMode === 'spin') {
    $('yaw').value = Math.round(((t * 72) % 360) - 180);
    drawFrame();
  }
  raf = requestAnimationFrame(tick);
}

$('playGrip').onclick = () => {
  if (animMode === 'grip') return stopAnim();
  animMode = 'grip'; t0 = performance.now(); raf = requestAnimationFrame(tick);
};
$('playSpin').onclick = () => {
  if (animMode === 'spin') return stopAnim();
  animMode = 'spin'; t0 = performance.now(); raf = requestAnimationFrame(tick);
};
$('reset').onclick = () => {
  stopAnim();
  for (const id of ['yaw', 'pron', 'flex', 'dev']) $(id).value = 0;
  for (const id of ['thumbOpp', 'thumbCurl', 'fIndex', 'fMiddle', 'fRing', 'fPinky']) $(id).value = -1;
  drawFrame();
};
for (const el of document.querySelectorAll('select,input')) el.addEventListener('input', () => { stopAnim(); drawFrame(); });

window.handRigLab = { handRigs, renderSingleCloseUp, drawLegacyComparison, drawProp2D, drawFrame, HAND_POSES };
drawFrame();
