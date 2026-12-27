import * as THREE from '../vendor/three.module.js';

// Connected vehicular corridors & closed loops traced directly on the neighborhood street grid (806x591 map space).
export const VEHICLE_ROUTES = [
 // 1. Calle 1ª full corridor (North <-> South)
 {name: 'Calle 1ª', closed: false, lane: 1.55, pts: [[376,-120],[374,38],[367,142],[365,268],[365,395],[360,570],[356,740]]},
 // 2. C. 2da diagonal corridor (Ferretería -> Barbería -> Salón -> Kanajo)
 {name: 'C. 2da', closed: false, lane: 1.45, pts: [[48,740],[52,470],[60,305],[91,235],[148,178],[212,115],[284,76],[364,64]]},
 // 3. Las Torres corridor (Café -> Altura y Clase -> South)
 {name: 'Las Torres', closed: false, lane: 1.45, pts: [[664,-90],[666,144],[664,209],[641,350],[638,460],[635,558],[628,740]]},
 // 4. C. 22 Guaguas avenue (Parada de Guaguas)
 {name: 'C. 22', closed: false, lane: 1.55, pts: [[780,-90],[778,112],[771,223],[762,337],[758,477],[755,740]]},
 // 5. Circuito Central (closed loop: Calle 1ª -> Iglesia -> Las Torres -> Sur -> Calle 1ª)
 {name: 'Circuito Central', closed: true, lane: 1.45, pts: [[365,200],[445,201],[550,206],[664,209],[641,350],[638,460],[635,558],[532,571],[360,580],[365,395],[365,268]]},
 // 6. Circuito Oeste (closed loop: C. M4 -> Casa M4 -> Sur -> C. 2da -> Transversal)
 {name: 'Circuito Oeste', closed: true, lane: 1.35, pts: [[275,235],[284,399],[279,469],[276,578],[51,574],[55,468],[214,473],[279,469],[284,399],[275,235]]},
 // 7. Circuito Parque (closed loop around Parque y Cancha & Colmado Laia)
 {name: 'Circuito Parque', closed: true, lane: 1.3, pts: [[365,411],[419,412],[504,393],[577,373],[644,347],[638,460],[635,558],[532,571],[360,580]]},
 // 8. Avenida Sur (East <-> West)
 {name: 'Avenida Sur', closed: false, lane: 1.5, pts: [[-140,576],[51,574],[278,580],[360,580],[532,571],[633,553],[779,548],[960,547]]},
 // 9. Transversal Norte (Iglesia -> Café -> C. 22)
 {name: 'Transversal Norte', closed: false, lane: 1.35, pts: [[364,195],[445,201],[550,206],[664,209],[777,228],[940,224]]}
];

// Dedicated sidewalk & park pedestrian walkways (offset to stay off the asphalt).
export const PEDESTRIAN_ROUTES = [
 // Sidewalk West of Calle 1ª (past Colmado Laia & Callejón)
 {closed: false, offset: 4.9, pts: [[374,60],[367,142],[365,268],[365,395],[360,565]]},
 // Sidewalk East of Calle 1ª
 {closed: false, offset: -4.9, pts: [[360,565],[365,395],[365,268],[367,142],[374,60]]},
 // Park & Basketball Court perimeter loop (Parque y Cancha)
 {closed: true, offset: 0, pts: [[474,432],[564,432],[564,518],[474,518]]},
 // Church Plaza & Transversal Norte sidewalk
 {closed: false, offset: 4.5, pts: [[365,195],[445,201],[550,206],[664,209],[768,226]]},
 // C. 2da sidewalk (Ferretería -> Barbería -> Salón -> Kanajo)
 {closed: false, offset: 4.8, pts: [[54,465],[66,284],[148,178],[212,115],[284,76]]},
 // C. M4 sidewalk (Casa M4 neighborhood)
 {closed: false, offset: -4.1, pts: [[275,235],[284,399],[276,570]]},
 // Las Torres sidewalk (Café -> Altura y Clase)
 {closed: false, offset: 4.3, pts: [[666,144],[664,209],[641,350],[638,460],[635,552]]},
 // C. 22 sidewalk (Parada de Guaguas)
 {closed: false, offset: -4.8, pts: [[778,120],[771,223],[762,337],[758,477]]},
 // Transversal Parque (Calle 1ª -> Parque -> Altura y Clase)
 {closed: false, offset: 3.6, pts: [[365,411],[419,412],[504,393],[577,373],[644,347]]}
];

function makePlateTex(text, bg, fg){
 const cv = document.createElement('canvas');
 cv.width = 256; cv.height = 64;
 const c = cv.getContext('2d');
 c.fillStyle = bg; c.fillRect(0, 0, 256, 64);
 c.fillStyle = fg; c.font = '900 40px Montserrat,Arial';
 c.textAlign = 'center'; c.textBaseline = 'middle';
 c.fillText(text, 128, 34, 240);
 const tex = new THREE.CanvasTexture(cv);
 tex.colorSpace = THREE.SRGBColorSpace;
 return tex;
}

function addPart(parent, geo, mat, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0){
 const m = new THREE.Mesh(geo, mat);
 m.position.set(x, y, z); m.scale.set(w, h, d);
 if(rx || ry || rz) m.rotation.set(rx, ry, rz);
 parent.add(m); return m;
}

function addWheels(parent, cylGeo, darkM, silverM, xs, zs, r = 0.34, width = 0.24){
 const wheels = [];
 for(const x of xs) for(const z of zs){
  const w = addPart(parent, cylGeo, darkM, x, r, z, r * 2, width, r * 2, 0, 0, Math.PI / 2);
  addPart(parent, cylGeo, silverM, x + (x < 0 ? -0.02 : 0.02), r, z, r * 1.1, width * 0.9, r * 1.1, 0, 0, Math.PI / 2);
  wheels.push(w);
 }
 return wheels;
}

// Build 7 distinct neighborhood vehicle types oriented with +Z forward.
export function createBarrioVehicle(kind, colorHex, matte, boxGeo, cylGeo){
 const root = new THREE.Group();
 const bodyM = matte(colorHex);
 const glassM = matte('#304b5e');
 const darkM = matte('#1e242c');
 const silverM = matte('#bfc6c9');
 const whiteM = matte('#f6efe0');
 const headM = new THREE.MeshBasicMaterial({color: '#fff4be'});
 const tailM = new THREE.MeshBasicMaterial({color: '#ef4536'});
 let sirenA = null, sirenB = null;

 if(kind === 'guagua'){
  // Urban minibus / Guagua Ruta 22
  addPart(root, boxGeo, whiteM, 0, 1.38, 0, 2.25, 1.85, 6.4);
  addPart(root, boxGeo, bodyM, 0, 0.78, 0, 2.28, 0.72, 6.44);
  addPart(root, boxGeo, matte('#f3be48'), 0, 1.15, 0, 2.3, 0.14, 6.46);
  // Panoramic side & front windows
  addPart(root, boxGeo, glassM, 0, 1.72, 0.15, 2.29, 0.72, 5.2);
  addPart(root, boxGeo, glassM, 0, 1.68, 3.21, 1.98, 0.82, 0.08);
  // Roof AC unit & destination sign
  addPart(root, boxGeo, silverM, 0, 2.42, -0.4, 1.2, 0.24, 1.8);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.34), new THREE.MeshBasicMaterial({map: makePlateTex('RUTA 22 · LAIA', '#142a3d', '#ffd45e')}));
  banner.position.set(0, 2.16, 3.23); root.add(banner);
  // Bumpers & lights
  addPart(root, boxGeo, darkM, 0, 0.42, 3.23, 2.26, 0.24, 0.14);
  addPart(root, boxGeo, darkM, 0, 0.42, -3.23, 2.26, 0.24, 0.14);
  for(const sx of [-0.78, 0.78]){
   addPart(root, boxGeo, headM, sx, 0.72, 3.24, 0.38, 0.22, 0.08);
   addPart(root, boxGeo, tailM, sx, 0.74, -3.24, 0.34, 0.26, 0.08);
  }
  addWheels(root, cylGeo, darkM, silverM, [-1.06, 1.06], [-1.95, 1.85], 0.42, 0.28);
 }else if(kind === 'moto'){
  // Motoconcho with rider & helmet
  addPart(root, boxGeo, darkM, 0, 0.56, 0, 0.28, 0.34, 1.25);
  addPart(root, boxGeo, bodyM, 0, 0.78, 0.22, 0.34, 0.26, 0.58);
  addPart(root, boxGeo, darkM, 0, 0.78, -0.32, 0.32, 0.16, 0.72);
  addPart(root, boxGeo, silverM, 0, 0.96, 0.52, 0.76, 0.08, 0.08); // Handlebars
  addPart(root, boxGeo, headM, 0, 0.88, 0.66, 0.2, 0.18, 0.12);
  addPart(root, boxGeo, tailM, 0, 0.72, -0.74, 0.16, 0.12, 0.08);
  // Rider torso, legs & helmet
  addPart(root, boxGeo, matte('#2d435a'), 0, 0.88, -0.1, 0.42, 0.55, 0.42);
  addPart(root, boxGeo, matte('#f2a944'), 0, 1.28, -0.12, 0.44, 0.54, 0.3);
  addPart(root, boxGeo, matte('#d84a3c'), 0, 1.68, -0.05, 0.32, 0.32, 0.34); // Helmet
  addPart(root, boxGeo, glassM, 0, 1.68, 0.12, 0.28, 0.12, 0.06);
  addWheels(root, cylGeo, darkM, silverM, [0], [-0.66, 0.66], 0.31, 0.14);
 }else if(kind === 'pickup'){
  // Colmado pickup truck loaded with beverage crates & water jugs
  addPart(root, boxGeo, bodyM, 0, 0.66, 0.15, 1.95, 0.74, 4.45);
  addPart(root, boxGeo, bodyM, 0, 1.32, 0.55, 1.82, 0.68, 1.65);
  addPart(root, boxGeo, glassM, 0, 1.34, 0.62, 1.85, 0.52, 1.42);
  // Open cargo bed cavity + colorful crates & blue botellones
  addPart(root, boxGeo, darkM, 0, 0.86, -1.18, 1.72, 0.42, 1.82);
  addPart(root, boxGeo, matte('#e64d3b'), -0.42, 1.15, -0.95, 0.56, 0.46, 0.56);
  addPart(root, boxGeo, matte('#f4c145'), 0.42, 1.15, -0.95, 0.56, 0.46, 0.56);
  addPart(root, cylGeo, matte('#5cb8e4'), -0.38, 1.22, -1.62, 0.42, 0.64, 0.42);
  addPart(root, cylGeo, matte('#5cb8e4'), 0.38, 1.22, -1.62, 0.42, 0.64, 0.42);
  for(const sx of [-0.66, 0.66]){
   addPart(root, boxGeo, headM, sx, 0.72, 2.39, 0.36, 0.22, 0.08);
   addPart(root, boxGeo, tailM, sx, 0.72, -2.09, 0.32, 0.22, 0.08);
  }
  addWheels(root, cylGeo, darkM, silverM, [-0.98, 0.98], [-1.32, 1.48], 0.39, 0.26);
 }else if(kind === 'camion'){
  // Water / delivery box truck
  addPart(root, boxGeo, whiteM, 0, 1.62, -0.75, 2.2, 1.82, 3.85);
  addPart(root, boxGeo, bodyM, 0, 1.22, 1.82, 2.02, 1.38, 1.45);
  addPart(root, boxGeo, glassM, 0, 1.48, 2.55, 1.8, 0.62, 0.08);
  const sideTex = makePlateTex('AGUA PURA', '#2b7bb9', '#ffffff');
  for(const s of [-1, 1]){
   const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({map: sideTex}));
   sign.position.set(s * 1.12, 1.68, -0.75); sign.rotation.y = s * Math.PI / 2; root.add(sign);
  }
  for(const sx of [-0.72, 0.72]){
   addPart(root, boxGeo, headM, sx, 0.78, 2.56, 0.34, 0.22, 0.08);
   addPart(root, boxGeo, tailM, sx, 0.78, -2.69, 0.32, 0.22, 0.08);
  }
  addWheels(root, cylGeo, darkM, silverM, [-1.05, 1.05], [-1.65, 1.68], 0.44, 0.28);
 }else if(kind === 'patrulla'){
  // Police patrol sedan with animated roof lightbar
  addPart(root, boxGeo, whiteM, 0, 0.58, 0, 1.88, 0.7, 4.15);
  addPart(root, boxGeo, matte('#1b3554'), 0, 0.62, 0, 1.9, 0.26, 4.17);
  addPart(root, boxGeo, whiteM, 0, 1.14, -0.1, 1.62, 0.58, 2.1);
  addPart(root, boxGeo, glassM, 0, 1.14, -0.08, 1.65, 0.46, 1.92);
  sirenA = new THREE.MeshBasicMaterial({color: '#ff3848'});
  sirenB = new THREE.MeshBasicMaterial({color: '#3488ff'});
  addPart(root, boxGeo, sirenA, -0.32, 1.5, -0.05, 0.48, 0.14, 0.24);
  addPart(root, boxGeo, sirenB, 0.32, 1.5, -0.05, 0.48, 0.14, 0.24);
  for(const sx of [-0.62, 0.62]){
   addPart(root, boxGeo, headM, sx, 0.62, 2.09, 0.34, 0.2, 0.08);
   addPart(root, boxGeo, tailM, sx, 0.62, -2.09, 0.34, 0.2, 0.08);
  }
  addWheels(root, cylGeo, darkM, silverM, [-0.94, 0.94], [-1.26, 1.28], 0.34, 0.24);
 }else if(kind === 'suv'){
  // Modern urban SUV / Jeepeta
  addPart(root, boxGeo, bodyM, 0, 0.72, 0, 2.0, 0.82, 4.35);
  addPart(root, boxGeo, bodyM, 0, 1.38, -0.22, 1.82, 0.66, 2.65);
  addPart(root, boxGeo, glassM, 0, 1.38, -0.2, 1.85, 0.5, 2.42);
  addPart(root, boxGeo, silverM, 0, 1.74, -0.25, 1.48, 0.06, 2.2);
  for(const sx of [-0.68, 0.68]){
   addPart(root, boxGeo, headM, sx, 0.78, 2.19, 0.38, 0.22, 0.08);
   addPart(root, boxGeo, tailM, sx, 0.82, -2.19, 0.38, 0.24, 0.08);
  }
  addWheels(root, cylGeo, darkM, silverM, [-1.0, 1.0], [-1.36, 1.38], 0.4, 0.26);
 }else{
  // Classic Concho sedan (Ruta 12 / Ruta 27) with roof sign
  addPart(root, boxGeo, bodyM, 0, 0.56, 0, 1.84, 0.68, 4.05);
  addPart(root, boxGeo, bodyM, 0, 1.1, -0.14, 1.56, 0.58, 2.05);
  addPart(root, boxGeo, glassM, 0, 1.1, -0.12, 1.59, 0.44, 1.86);
  const roofSign = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.24), new THREE.MeshBasicMaterial({color: '#ffc63d'}));
  roofSign.position.set(0, 1.47, 0.05); root.add(roofSign);
  for(const sx of [-0.6, 0.6]){
   addPart(root, boxGeo, headM, sx, 0.58, 2.04, 0.34, 0.2, 0.08);
   addPart(root, boxGeo, tailM, sx, 0.58, -2.04, 0.34, 0.2, 0.08);
  }
  addWheels(root, cylGeo, darkM, silverM, [-0.92, 0.92], [-1.22, 1.24], 0.33, 0.24);
 }

 return {root, sirenA, sirenB};
}

// Build a compiled polyline path in meters (supporting open & closed routes).
function compilePath(ptsMap, scale, closed, sideOffset = 0){
 const pts = ptsMap.map(([mx, mz]) => new THREE.Vector2(mx * scale, mz * scale));
 if(closed && pts.length > 2) pts.push(pts[0].clone());
 const segLens = [];
 let totalLen = 0;
 for(let i = 0; i < pts.length - 1; i++){
  const l = pts[i].distanceTo(pts[i + 1]);
  segLens.push(l); totalLen += l;
 }
 return {pts, segLens, totalLen, closed, sideOffset};
}

function samplePath(path, dist, dir = 1){
 const dWrap = ((dist % path.totalLen) + path.totalLen) % path.totalLen;
 const d = dir < 0 ? path.totalLen - dWrap : dWrap;
 let acc = 0, idx = 0;
 while(idx < path.segLens.length - 1 && acc + path.segLens[idx] < d){
  acc += path.segLens[idx]; idx++;
 }
 const segL = path.segLens[idx] || 1;
 const u = Math.max(0, Math.min(1, (d - acc) / segL));
 const p1 = path.pts[idx], p2 = path.pts[idx + 1];
 const dx = (p2.x - p1.x) * dir, dz = (p2.y - p1.y) * dir;
 const len = Math.hypot(dx, dz) || 1;
 const rightX = -dz / len, rightZ = dx / len;
 return {
  x: p1.x + (p2.x - p1.x) * u + rightX * path.sideOffset,
  z: p1.y + (p2.y - p1.y) * u + rightZ * path.sideOffset,
  yaw: Math.atan2(dx, dz),
  dx: dx / len, dz: dz / len
 };
}

// Spawn diverse traffic fleet on the vehicular routes.
export function createBarrioTraffic(worldRoot, scale, matte, boxGeo, cylGeo){
 const group = new THREE.Group();
 worldRoot.add(group);
 const compiled = VEHICLE_ROUTES.map(r => compilePath(r.pts, scale, r.closed, r.lane));
 const fleet = [
  ['concho', '#e4d8b3', 0, 1, 8.2, 0.05],
  ['guagua', '#2f6a94', 3, 1, 7.2, 0.12],
  ['moto', '#c9382d', 0, -1, 10.5, 0.28],
  ['pickup', '#3a7e6e', 4, 1, 7.8, 0.08],
  ['concho', '#a64a40', 4, -1, 8.4, 0.55],
  ['camion', '#2b7bb9', 7, 1, 6.4, 0.22],
  ['suv', '#3a4b5c', 1, 1, 8.8, 0.15],
  ['moto', '#2670cc', 1, -1, 10.8, 0.62],
  ['patrulla', '#ffffff', 5, 1, 8.5, 0.35],
  ['concho', '#e8b64c', 2, 1, 8.0, 0.18],
  ['pickup', '#c46c44', 2, -1, 7.6, 0.72],
  ['guagua', '#2c7d68', 8, 1, 7.0, 0.42],
  ['moto', '#e59a38', 6, 1, 9.8, 0.25],
  ['suv', '#8c3f4d', 6, -1, 8.2, 0.78],
  ['concho', '#5386a6', 3, -1, 8.6, 0.64],
  ['pickup', '#d8a64e', 7, -1, 7.5, 0.81],
  ['moto', '#39a094', 8, -1, 10.2, 0.51],
  ['camion', '#d46a3c', 0, 1, 6.6, 0.68]
 ];
 const sizeFor = kind => kind === 'guagua' ? [2.35, 2.55, 6.5] : kind === 'camion' ? [2.15, 2.65, 5.4] : kind === 'moto' ? [0.85, 1.85, 1.7] : [1.95, 1.75, 4.4];
 const agents = fleet.map(([kind, color, routeIdx, dir, speed, offset], i) => {
  const path = compiled[routeIdx % compiled.length];
  const v = createBarrioVehicle(kind, color, matte, boxGeo, cylGeo);
  const [bw, bh, bd] = sizeFor(kind);
  group.add(v.root);
  return {v, path, dir, speed, offset, phase: i * 1.3, bw, bh, bd};
 });
 return {
  group,
  update(t, isBlocked = null){
   for(const a of agents){
    const s = samplePath(a.path, t * a.speed + a.offset * a.path.totalLen, a.dir);
    a.v.root.position.set(s.x, 0, s.z);
    a.v.root.rotation.y = s.yaw;
    a.v.root.visible = !(isBlocked && isBlocked(s.x, a.bh * 0.5, s.z, a.bw, a.bh, a.bd, s.yaw));
    if(a.v.sirenA && a.v.sirenB){
     const blink = Math.sin(t * 14 + a.phase) > 0;
     a.v.sirenA.color.set(blink ? '#ff2a3c' : '#551218');
     a.v.sirenB.color.set(blink ? '#132a5c' : '#328bff');
    }
   }
  }
 };
}

// Lightweight barrio-wide instanced 3D pedestrians strolling along the real sidewalks & park!
export function createBarrioPedestrians(worldRoot, scale, count, rand){
 const total = Math.max(0, Math.min(48, Math.round(count * 1.4)));
 const group = new THREE.Group();
 worldRoot.add(group);
 if(!total) return {group, update(){}};

 const compiled = PEDESTRIAN_ROUTES.map(r => compilePath(r.pts, scale, r.closed, r.offset));
 const shirts = ['#499a91','#c96c55','#e6a64e','#6579ab','#9a6ea8','#4f9bb8','#d16a7c','#7ba15b','#e67e48'];
 const skins = ['#ab6446','#cd8960','#854c39','#e4a675','#92553f'];
 const pants = ['#31435c','#4a3d4e','#2f3c4c','#5c4b3c'];
 const hairs = ['#261e2b','#3d2922','#1d1b24','#4f362c'];

 const box = new THREE.BoxGeometry(1, 1, 1);
 const headGeo = new THREE.SphereGeometry(0.5, 8, 6);
 const mat = new THREE.MeshLambertMaterial();
 const shadowMat = new THREE.MeshBasicMaterial({color: '#131d27', transparent: true, opacity: 0.26, depthWrite: false});

 const torsos = new THREE.InstancedMesh(box, mat, total);
 const heads = new THREE.InstancedMesh(headGeo, mat, total);
 const legL = new THREE.InstancedMesh(box, mat, total);
 const legR = new THREE.InstancedMesh(box, mat, total);
 const shadows = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 10).rotateX(-Math.PI / 2), shadowMat, total);

 for(const m of [torsos, heads, legL, legR, shadows]){
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.frustumCulled = false;
  group.add(m);
 }

 const col = new THREE.Color();
 const walkers = [];
 for(let i = 0; i < total; i++){
  const path = compiled[i % compiled.length];
  const dir = i % 2 === 0 ? 1 : -1;
  const speed = 1.15 + rand() * 0.65;
  const offset = rand();
  const hScale = 0.88 + rand() * 0.22;
  const lateral = (rand() - 0.5) * 1.1;
  torsos.setColorAt(i, col.set(shirts[i % shirts.length]));
  heads.setColorAt(i, col.set(skins[i % skins.length]));
  const pCol = pants[i % pants.length];
  legL.setColorAt(i, col.set(pCol));
  legR.setColorAt(i, col.set(pCol));
  walkers.push({path, dir, speed, offset, hScale, lateral, phase: rand() * Math.PI * 2});
 }
 for(const m of [torsos, heads, legL, legR]) if(m.instanceColor) m.instanceColor.needsUpdate = true;

 const obj = new THREE.Object3D();
 return {
  group,
  update(t, crowdState = null, isBlocked = null){
   const mode = crowdState?.mode || 'normal';
   const speedMul = Math.max(0.2, Math.min(3, Number.isFinite(crowdState?.speed) ? crowdState.speed : 1));
   const density = Math.max(0, Math.min(1, Number.isFinite(crowdState?.density) ? crowdState.density : 1));
   const startT = Number.isFinite(crowdState?.startT) ? crowdState.startT : 0;
   const activeTotal = Math.round(total * density);
   const isFast = mode === 'run' || mode === 'panic' || mode === 'scatter';
   const isStopped = mode === 'gossip' || mode === 'watch' || mode === 'shock' || mode === 'cheer' || mode === 'protest';
   const isJumping = mode === 'cheer' || mode === 'protest';
   const runFactor = mode === 'panic' || mode === 'scatter' ? 3.05 : mode === 'run' ? 2.55 : 1;

   for(let i = 0; i < total; i++){
    if(i >= activeTotal){
     obj.scale.set(0, 0, 0); obj.updateMatrix();
     for(const m of [torsos, heads, legL, legR, shadows]) m.setMatrixAt(i, obj.matrix);
     continue;
    }
    const w = walkers[i];
    const effSpeed = w.speed * speedMul * runFactor;
    const sampleT = isStopped ? startT : t;
    const s = samplePath(w.path, sampleT * (isStopped ? w.speed : effSpeed) + w.offset * w.path.totalLen, w.dir);
    const panicJitter = mode === 'panic' ? Math.sin(t * 9 + w.phase) * 0.22 : mode === 'shock' ? Math.sin(t * 26 + w.phase) * 0.04 : 0;
    const wx = s.x - s.dz * (w.lateral + panicJitter);
    const wz = s.z + s.dx * (w.lateral + panicJitter);
    const sc = w.hScale;
    if(isBlocked && isBlocked(wx, 0.9 * sc, wz, 0.7 * sc, 1.85 * sc, 0.7 * sc, 0)){
     obj.scale.set(0, 0, 0); obj.updateMatrix();
     for(const m of [torsos, heads, legL, legR, shadows]) m.setMatrixAt(i, obj.matrix);
     continue;
    }
    const stride = isStopped ? 0 : Math.sin(t * effSpeed * (isFast ? 5.8 : 4.8) + w.phase);
    const jump = isJumping ? Math.abs(Math.sin(t * 6.4 * speedMul + w.phase)) * 0.24 * sc : 0;
    const bob = isStopped ? (mode === 'gossip' ? Math.sin(t * 4.5 + w.phase) * 0.025 * sc : jump) : Math.abs(stride) * (isFast ? 0.11 : 0.06) * sc;
    const yaw = mode === 'gossip' ? s.yaw + (i % 2 ? 0.9 : -0.9) : s.yaw;
    const leanX = isFast ? 0.22 : mode === 'gossip' ? 0.1 : mode === 'shock' ? -0.1 : 0;

    // Shadow
    obj.position.set(wx, 0.04, wz);
    obj.rotation.set(0, 0, 0);
    const shScale = sc * (1 - Math.min(0.3, jump * 0.8));
    obj.scale.set(shScale, 1, shScale);
    obj.updateMatrix();
    shadows.setMatrixAt(i, obj.matrix);

    // Torso
    obj.position.set(wx, 1.02 * sc + bob, wz);
    obj.rotation.set(leanX, yaw, mode === 'panic' ? Math.sin(t * 14 + w.phase) * 0.12 : 0);
    obj.scale.set(0.44 * sc, 0.64 * sc, 0.26 * sc);
    obj.updateMatrix();
    torsos.setMatrixAt(i, obj.matrix);

    // Head
    obj.position.set(wx, 1.54 * sc + bob, wz);
    obj.rotation.set(0, yaw + (mode === 'gossip' ? Math.sin(t * 6 + w.phase) * 0.25 : 0), 0);
    obj.scale.set(0.36 * sc, 0.38 * sc, 0.36 * sc);
    obj.updateMatrix();
    heads.setMatrixAt(i, obj.matrix);

    // Legs swinging in stride
    const co = Math.cos(yaw), si = Math.sin(yaw);
    for(const side of [-1, 1]){
     const sw = side * stride * (isFast ? 0.25 : 0.16) * sc;
     const lx = wx + co * (side * 0.11 * sc) + si * sw;
     const lz = wz - si * (side * 0.11 * sc) + co * sw;
     obj.position.set(lx, 0.36 * sc + jump * 0.85, lz);
     obj.rotation.set(side * stride * (isFast ? 0.65 : 0.42), yaw, 0);
     obj.scale.set(0.16 * sc, 0.72 * sc, 0.18 * sc);
     obj.updateMatrix();
     (side < 0 ? legL : legR).setMatrixAt(i, obj.matrix);
    }
   }
   for(const m of [torsos, heads, legL, legR, shadows]) m.instanceMatrix.needsUpdate = true;
  }
 };
}
