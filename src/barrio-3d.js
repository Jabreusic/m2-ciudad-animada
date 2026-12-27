import * as THREE from '../vendor/three.module.js';
import {streets} from './neighborhood.js';
import {zones} from './zones.js';
import {createCrowd} from './crowd.js';
import {createBarrioTraffic, createBarrioPedestrians} from './barrio-routes.js';
import {addBarrioDecorations} from './barrio-props.js';
import {createOcclusionManager} from './camera-occlusion.js';

export const BARRIO_SCALE = 0.55;
export const EXTRA_SPOTS = [
 {name: 'Glorieta del Parque', short: 'Glorieta', point: [548, 446], yaw: 180, color: '#3e8e5c'},
 {name: 'Puesto de Frutas · C. 1ª', short: 'Frutas', point: [388, 336], yaw: -90, color: '#e05b3c'},
 {name: 'Mesa de Dominó · Altura', short: 'Dominó', point: [646, 412], yaw: 0, color: '#2b8580'},
 {name: 'Monumento Barrio Laia', short: 'Monumento', point: [392, 218], yaw: -20, color: '#e8b64c'}
];
const W = 1440, H = 1600, X = 317, Y = 504;

// Parse SVG M/L/Q road paths from neighborhood.js into polylines of [x, z] points.
function parseStreetPath(d){
 const tokens = d.match(/[MLQ]|-?\d+(?:\.\d+)?/g) || [];
 const polylines = [];
 let cur = null, i = 0, cmd = 'M', px = 0, pz = 0;
 while(i < tokens.length){
  if(/^[MLQ]$/.test(tokens[i])){ cmd = tokens[i++]; continue; }
  if(cmd === 'M'){
   px = +tokens[i++]; pz = +tokens[i++];
   cur = [[px, pz]]; polylines.push(cur);
   cmd = 'L';
  }else if(cmd === 'L'){
   px = +tokens[i++]; pz = +tokens[i++];
   cur?.push([px, pz]);
  }else if(cmd === 'Q'){
   const cx = +tokens[i++], cz = +tokens[i++], ex = +tokens[i++], ez = +tokens[i++];
   const sx = px, sz = pz;
   for(let s = 1; s <= 10; s++){
    const u = s / 10, iu = 1 - u;
    cur?.push([iu*iu*sx + 2*iu*u*cx + u*u*ex, iu*iu*sz + 2*iu*u*cz + u*u*ez]);
   }
   px = ex; pz = ez;
  }
 }
 return polylines;
}

const roadSegments = [];
const roadPolylines = [];
for(const [width, d] of streets){
 for(const poly of parseStreetPath(d)){
  if(poly.length < 2) continue;
  roadPolylines.push({width, poly});
  for(let i = 0; i < poly.length - 1; i++){
   const [x1, z1] = poly[i], [x2, z2] = poly[i + 1];
   const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
   if(len > 0.5) roadSegments.push({x1, z1, x2, z2, dx, dz, len, width});
  }
 }
}

// Find closest point on any neighborhood street and its tangent/normal direction.
export function nearestRoadInfo(mx, mz){
 let best = {dist: Infinity, rx: mx, rz: mz, tx: 1, tz: 0, width: 10};
 for(const seg of roadSegments){
  const t = Math.max(0, Math.min(1, ((mx - seg.x1)*seg.dx + (mz - seg.z1)*seg.dz) / (seg.len * seg.len)));
  const rx = seg.x1 + seg.dx * t, rz = seg.z1 + seg.dz * t;
  const dist = Math.hypot(mx - rx, mz - rz);
  if(dist < best.dist){
   best = {dist, rx, rz, tx: seg.dx / seg.len, tz: seg.dz / seg.len, width: seg.width};
  }
 }
 // Normal pointing from (mx, mz) toward the street
 let nx = best.rx - mx, nz = best.rz - mz;
 const nLen = Math.hypot(nx, nz);
 if(nLen > 0.01){ nx /= nLen; nz /= nLen; }
 else { nx = -best.tz; nz = best.tx; }
 const heading = Math.atan2(nx, nz);
 return {...best, nx, nz, heading};
}

// Procedural tileable facade texture tinted per building via InstancedMesh color.
function makeFacadeTextures(){
 const c = document.createElement('canvas');
 c.width = 512; c.height = 512;
 const g = c.getContext('2d');
 // Base neutral plaster (tinted by instance color)
 g.fillStyle = '#f2ede4';
 g.fillRect(0, 0, 512, 512);
 // Subtle plaster stucco horizontal bands & wainscoting
 g.fillStyle = 'rgba(30,42,56,0.14)';
 g.fillRect(0, 390, 512, 122);
 g.fillStyle = 'rgba(255,250,235,0.65)';
 g.fillRect(0, 382, 512, 10);
 g.fillRect(0, 248, 512, 8);
 g.fillStyle = 'rgba(20,30,42,0.18)';
 g.fillRect(0, 0, 512, 16);

 const e = document.createElement('canvas');
 e.width = 512; e.height = 512;
 const eg = e.getContext('2d');
 eg.fillStyle = '#000000';
 eg.fillRect(0, 0, 512, 512);

 // Two floors of tropical louver windows + ground door
 const drawWindow = (x, y, w, h, lit) => {
  g.fillStyle = '#fff5df';
  g.fillRect(x - 7, y - 7, w + 14, h + 14);
  g.fillStyle = '#243a4d';
  g.fillRect(x, y, w, h);
  for(let ly = y + 8; ly < y + h - 6; ly += 14){
   g.fillStyle = '#5f8793';
   g.fillRect(x + 5, ly, w - 10, 7);
  }
  // Iron grille bars
  g.fillStyle = '#fff3d6';
  for(let gx = x + w * 0.25; gx < x + w; gx += w * 0.25){
   g.fillRect(gx - 2, y, 4, h);
  }
  g.fillRect(x - 9, y + h + 4, w + 18, 9);
  if(lit){
   eg.fillStyle = '#e8a94c';
   eg.fillRect(x + 4, y + 4, w - 8, h - 8);
  }
 };

 // Upper floor windows
 drawWindow(36, 54, 114, 128, true);
 drawWindow(198, 54, 114, 128, false);
 drawWindow(360, 54, 114, 128, true);
 // Ground floor windows + central door
 drawWindow(36, 290, 114, 116, true);
 drawWindow(360, 290, 114, 116, false);
 // Door
 g.fillStyle = '#fff5df';
 g.fillRect(194, 282, 124, 230);
 g.fillStyle = '#3c4f61';
 g.fillRect(204, 292, 104, 220);
 g.fillStyle = '#5d4739';
 g.fillRect(212, 300, 88, 212);
 g.fillStyle = '#7d5f4a';
 g.fillRect(222, 314, 68, 72);
 g.fillRect(222, 404, 68, 86);
 g.fillStyle = '#f3d185';
 g.fillRect(284, 412, 8, 18);

 const map = new THREE.CanvasTexture(c);
 map.colorSpace = THREE.SRGBColorSpace;
 map.wrapS = map.wrapT = THREE.RepeatWrapping;
 const emissiveMap = new THREE.CanvasTexture(e);
 emissiveMap.colorSpace = THREE.SRGBColorSpace;
 emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
 return {map, emissiveMap};
}

// A single texture keeps the stocked shelves inexpensive in wide shots.
function shopWindow(){
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=336;
 const g=canvas.getContext('2d');
 const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 rect(0,0,1024,336,'#11212b');
 const colors=['#c95b45','#3ea995','#e6b455','#6da3bb','#c97844','#9aa956'];
 for(const x of [24,628]){
  const light=g.createLinearGradient(0,0,0,208);
  light.addColorStop(0,'#965e3c');light.addColorStop(1,'#302930');
  rect(x,0,372,208,light);
  for(let row=0;row<3;row++){
   const y=68+row*60;
   for(let i=0;i<17;i++){
    const left=x+5+i*21,h=29+((i*7+row*11)%12);
    const color=colors[(Math.floor(i/3)+row*2)%colors.length];
    if(row===1)rect(left+5,y-h-8,7,10,color);
    rect(left,y-h,17,h,color);
    rect(left+2,y-h+4,2,h-6,'#ffffff42');
    rect(left,y-h+9,17,9,'#fff1bbaf');
   }
   rect(x,y,372,6,'#bc8250');rect(x,y+6,372,5,'#281e21');
  }
  rect(x,8,372,5,'#ffdf96');
  rect(x,200,372,136,'#67432f');
  for(let i=0;i<12;i++)rect(x+i*31,206,28,130,i%2?'#945937':'#a76941');
  rect(x-6,194,384,13,'#eac590');
  rect(x,207,372,8,'#38232088');
 }
 rect(423,28,178,308,'#21343a');
 rect(436,44,152,292,'#101c26');
 rect(446,48,132,4,'#fed595');
 const tex=new THREE.CanvasTexture(canvas);
 tex.colorSpace=THREE.SRGBColorSpace;
 return new THREE.MeshLambertMaterial({map:tex,emissiveMap:tex,emissive:0x767676});
}

// Create a crisp tropical shop/landmark sign texture.
function makeSignTexture(title, subtitle, bg, accent = '#ffce58', isChurch = false){
 const cv = document.createElement('canvas');
 cv.width = 768; cv.height = 220;
 const g = cv.getContext('2d');
 g.fillStyle = '#fff0cc'; g.fillRect(0, 0, 768, 220);
 g.fillStyle = bg; g.fillRect(12, 12, 744, 196);
 g.fillStyle = accent; g.fillRect(24, 24, 720, 7); g.fillRect(24, 189, 720, 7);
 g.textAlign = 'center'; g.textBaseline = 'middle';
 g.font = '900 ' + (isChurch ? '46' : '64') + 'px Montserrat,Arial';
 g.fillStyle = '#142534'; g.fillText(title, 388, subtitle ? 92 : 114, 690);
 g.fillStyle = '#fff6df'; g.fillText(title, 384, subtitle ? 88 : 110, 690);
 if(subtitle){
  g.font = '700 32px Montserrat,Arial';
  g.fillStyle = '#ffe59e';
  g.fillText(subtitle, 384, 154, 680);
 }
 const tex = new THREE.CanvasTexture(cv);
 tex.colorSpace = THREE.SRGBColorSpace;
 return tex;
}

export function createBarrio3D(config){
 let state = (config.seed | 0) ^ 0x2f6e2b1;
 const rand = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
 const pick = a => a[Math.floor(rand() * a.length)];

 const rootGroup = new THREE.Group();
 const worldPivot = new THREE.Group();
 const worldRoot = new THREE.Group();
 worldPivot.add(worldRoot);
 rootGroup.add(worldPivot);
 const occlusion = createOcclusionManager(worldRoot);

 // 1. Paint high-resolution ground & road mask (same exact layout as neighborhood.js)
 const maskCv = document.createElement('canvas');
 maskCv.width = W; maskCv.height = H;
 const mg = maskCv.getContext('2d');
 mg.translate(X, Y); mg.lineCap = mg.lineJoin = 'round';
 for(const [w, d] of streets){
  mg.lineWidth = w + 4; mg.strokeStyle = 'white'; mg.stroke(new Path2D(d));
 }
 const mask = mg.getImageData(0, 0, W, H).data;

 const texScale = 2;
 const groundCv = document.createElement('canvas');
 groundCv.width = W * texScale; groundCv.height = H * texScale;
 const g = groundCv.getContext('2d');
 g.scale(texScale, texScale);
 g.translate(X, Y); g.lineCap = g.lineJoin = 'round';

 const drawRoads = (offset, col) => {
  for(const [w, d] of streets){
   g.lineWidth = w + offset; g.strokeStyle = col; g.stroke(new Path2D(d));
  }
 };
 // Earthy neighborhood blocks ground
 g.fillStyle = '#978779';
 g.fillRect(-X, -Y, W, H);
 // Sidewalks, curbs, and asphalt
 drawRoads(7.5, '#685f58');
 drawRoads(6.2, '#e2d1b9');
 drawRoads(1.2, '#5a636d');
 drawRoads(-0.6, config.palette?.road || '#45515e');

 // Dashed centerlines & crosswalks
 g.save(); g.setLineDash([7, 9]); g.strokeStyle = '#f3e3c2aa'; g.lineWidth = 1.3;
 for(const [w, d] of streets.slice(0, 10)) if(w >= 10) g.stroke(new Path2D(d));
 g.restore();
 for(const [cx, cy] of [[365,200],[365,336],[365,411],[362,575],[664,209],[637,555],[771,226],[280,469],[54,468]]){
  g.fillStyle = '#efe6d2dd';
  for(let k = -2; k <= 2; k++) g.fillRect(cx - 9, cy + k * 3.2 - 1, 18, 1.7);
 }

 // Park lawn & basketball court at Parque y Cancha (518, 474)
 g.fillStyle = '#4e8853'; g.beginPath(); g.roundRect(470, 428, 100, 96, 14); g.fill();
 g.strokeStyle = '#dfd0b8'; g.lineWidth = 4; g.strokeRect(475, 433, 90, 86);
 g.fillStyle = '#297a79'; g.fillRect(492, 452, 54, 42);
 g.strokeStyle = '#fff7e0'; g.lineWidth = 1.6; g.strokeRect(492, 452, 54, 42);
 g.beginPath(); g.moveTo(519, 452); g.lineTo(519, 494); g.stroke();
 g.beginPath(); g.arc(519, 473, 8, 0, Math.PI * 2); g.stroke();

 // Church front plaza with brick tile pattern
 g.fillStyle = '#d9cbb3'; g.beginPath(); g.roundRect(476, 146, 58, 52, 6); g.fill();
 g.strokeStyle = '#c4b49a'; g.lineWidth = 0.8;
 for(let px = 480; px < 532; px += 6){ g.beginPath(); g.moveTo(px, 148); g.lineTo(px, 196); g.stroke(); }
 for(let pz = 150; pz < 196; pz += 6){ g.beginPath(); g.moveTo(478, pz); g.lineTo(532, pz); g.stroke(); }

 // Callejón Norte cobblestone paving
 g.fillStyle = '#8b7b72'; g.fillRect(362, 118, 28, 34);
 g.strokeStyle = '#6f6058'; g.lineWidth = 0.8;
 for(let ax = 364; ax < 388; ax += 4){ g.beginPath(); g.moveTo(ax, 118); g.lineTo(ax, 152); g.stroke(); }
 for(let az = 120; az < 152; az += 4){ g.beginPath(); g.moveTo(362, az); g.lineTo(390, az); g.stroke(); }

 // Yellow/black speed bumps (policías acostados) on main avenues
 for(const [bx, by, horiz] of [[365,305,true],[365,445,true],[664,255,true],[764,268,true],[282,425,true],[445,201,false]]){
  g.save(); g.translate(bx, by); if(!horiz) g.rotate(Math.PI / 2);
  g.fillStyle = '#252a30'; g.fillRect(-7, -2, 14, 4);
  g.fillStyle = '#f2c144';
  for(let k = -6; k < 6; k += 4) g.fillRect(k, -2, 2, 4);
  g.restore();
 }

 // Yellow bus-stop bay painted on asphalt at Parada de Guaguas (C. 22)
 g.strokeStyle = '#f2c144cc'; g.lineWidth = 1.6;
 g.strokeRect(754, 276, 12, 34);
 g.save(); g.translate(760, 293); g.rotate(-Math.PI / 2);
 g.fillStyle = '#f2c144cc'; g.font = 'bold 5.5px Arial'; g.textAlign = 'center'; g.fillText('PARADA', 0, 2);
 g.restore();

 // Subtle ground texture grain
 for(let i = 0; i < 42000; i++){
  g.fillStyle = i % 2 ? '#3e2c2415' : '#ffe8cf1e';
  g.fillRect(rand() * W - X, rand() * H - Y, 1 + rand() * 3.5, 1.2);
 }

 const free = (x, z) => {
  const ix = Math.round(x) + X, iz = Math.round(z) + Y;
  if(ix < 0 || ix >= W || iz < 0 || iz >= H) return false;
  return !mask[(iz * W + ix) * 4 + 3];
 };
 const reserve = (x, z, w, d, a) => {
  const co = Math.cos(a), si = Math.sin(a), cells = [];
  for(let i = -w / 2; i <= w / 2; i += 1.5){
   for(let j = -d / 2; j <= d / 2; j += 1.5){
    const ix = Math.round(x + i * co - j * si) + X;
    const iz = Math.round(z + i * si + j * co) + Y;
    if(ix < 0 || ix >= W || iz < 0 || iz >= H) return false;
    const k = (iz * W + ix) * 4 + 3;
    if(mask[k]) return false;
    cells.push(k);
   }
  }
  for(const k of cells) mask[k] = 255;
  return true;
 };

 const forceReserve = (x, z, w, d, a = 0) => {
  const co = Math.cos(a), si = Math.sin(a);
  for(let i = -w / 2; i <= w / 2; i += 1.5){
   for(let j = -d / 2; j <= d / 2; j += 1.5){
    const ix = Math.round(x + i * co - j * si) + X;
    const iz = Math.round(z + i * si + j * co) + Y;
    if(ix >= 0 && ix < W && iz >= 0 && iz < H) mask[(iz * W + ix) * 4 + 3] = 255;
   }
  }
 };

 // 2. Reserve and build the 12 Hero Landmarks at their exact map coordinates
 const materials = new Map();
 const matte = hex => {
  if(!materials.has(hex)) materials.set(hex, new THREE.MeshLambertMaterial({color: hex}));
  return materials.get(hex);
 };
 const boxGeo = new THREE.BoxGeometry(1, 1, 1);
 const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
 const glowMats = [];

 const S = BARRIO_SCALE;
 const zoneAnchors = [];

 // Helper to add a box/cylinder in a local landmark group (already in meters)
 function addPart(parent, geo, mat, x, y, z, w, h, d, ry = 0){
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(w, h, d); m.rotation.y = ry;
  parent.add(m); return m;
 }

 const landmarkSpecs = [
  {title:'COLMADO LAIA', sub:'HIELO • PAN • RECARGAS', wall:config.palette?.wall || '#df895c', base:'#146764', accent:config.palette?.accent || '#28c6b5', w:11, d:9, h:6.2},
  {title:'IGLESIA FUENTE DE LIBERACIÓN', sub:'CENTRAL', wall:'#e7dfd0', base:'#395177', accent:'#fff0cc', w:15, d:11, h:7.5, church:true},
  {title:'FERRETERÍA FERNÁNDEZ', sub:'PINTURAS • HERRAMIENTAS', wall:'#e0a367', base:'#1c5891', accent:'#f4b942', w:11.5, d:9, h:5.8},
  {title:'COLMADO ALTURA Y CLASE', sub:'DOMINÓ • BEBIDAS', wall:'#df8d6c', base:'#8e3a29', accent:'#f6c857', w:11, d:9, h:5.8},
  {title:'KANAJO', sub:'COMEDOR • CAFETERÍA', wall:'#e8b878', base:'#ae4929', accent:'#ffcf6a', w:10.5, d:8.5, h:5.6},
  {title:'CASA · C. M4', sub:'', wall:'#78b8a6', base:'#35786a', accent:'#fff0cc', w:10, d:8.5, h:4.8, home:true},
  {title:'PARQUE Y CANCHA', sub:'', park:true},
  {title:'BARBERÍA EL CORTE', sub:'CORTES Y BARBA', wall:'#9ab7d3', base:'#255083', accent:'#dc4838', w:9.5, d:8, h:5.2},
  {title:'SALÓN BELLA', sub:'UÑAS Y PEINADOS', wall:'#e6a5b4', base:'#923f63', accent:'#ffe0a8', w:9.5, d:8, h:5.2},
  {title:'CAFÉ LA ESQUINA', sub:'JUGOS • EMPANADAS', wall:'#e4b27c', base:'#974c42', accent:'#ffce58', w:10, d:8.5, h:5.4},
  {title:'PARADA DE GUAGUAS', sub:'RUTA 22', busStop:true},
  {title:'CALLEJÓN NORTE', sub:'', alley:true}
 ];

 const facadeTex = makeFacadeTextures();
 const buildingMat = new THREE.MeshLambertMaterial({
  map: facadeTex.map,
  emissive: new THREE.Color('#ffb95a'),
  emissiveMap: facadeTex.emissiveMap,
  emissiveIntensity: 0.45
 });

 // Reserve park area & neighborhood prop landmarks first
 forceReserve(518, 474, 108, 104, 0);
 forceReserve(388, 336, 14, 14, 0); // Puesto de Frutas
 forceReserve(646, 412, 12, 12, 0); // Mesa de Dominó
 forceReserve(392, 218, 14, 10, 0); // Hito Barrio Laia

 zones.forEach((z, idx) => {
  const [mx, mz] = z.point;
  const spec = landmarkSpecs[idx] || landmarkSpecs[0];
  const road = nearestRoadInfo(mx, mz);

  if(spec.park){
   // Build 3D Park & Basketball Court right at (518, 474)
   const pg = new THREE.Group();
   pg.position.set(518 * S, 0, 474 * S);
   worldRoot.add(pg);
   // Two basketball hoops along X
   const iron = matte('#253646'), white = matte('#fff4db'), rim = matte('#dc5838'), wood = matte('#8a5233');
   for(const sx of [-1, 1]){
    const hg = new THREE.Group(); pg.add(hg);
    addPart(hg, cylGeo, iron, sx * 13.5, 2.1, 0, 0.22, 4.2, 0.22);
    addPart(hg, boxGeo, white, sx * 13.1, 3.6, 0, 0.14, 1.15, 1.75);
    addPart(hg, boxGeo, rim, sx * 12.6, 3.3, 0, 0.65, 0.1, 0.65);
    occlusion.addObjectFromBounds(hg, 0.45, 0.25);
   }
   // Park benches around the court
   for(const [bx, bz, ry] of [[-7, -14.5, 0], [7, -14.5, 0], [-7, 14.5, Math.PI], [7, 14.5, Math.PI]]){
    const bg = new THREE.Group(); bg.position.set(bx, 0, bz); bg.rotation.y = ry; pg.add(bg);
    addPart(bg, boxGeo, wood, 0, 0.52, 0, 2.2, 0.12, 0.55);
    addPart(bg, boxGeo, wood, 0, 0.88, -0.24, 2.2, 0.5, 0.1);
    addPart(bg, boxGeo, iron, -0.85, 0.28, 0, 0.12, 0.56, 0.5);
    addPart(bg, boxGeo, iron, 0.85, 0.28, 0, 0.12, 0.56, 0.5);
    occlusion.addObjectFromBounds(bg, 0.4, 0.2);
   }
   // Basketball on court + corner park globe lamps + low perimeter fence rails
   const ballM = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), matte('#e26a2c'));
   ballM.position.set(1.8, 0.22, -1.2); pg.add(ballM);
   const parkGlow = new THREE.MeshBasicMaterial({color: '#ffe49c'}); glowMats.push(parkGlow);
   for(const [lx, lz] of [[-21, -19], [21, -19], [-21, 19], [21, 19]]){
    const lg = new THREE.Group(); pg.add(lg);
    addPart(lg, cylGeo, iron, lx, 1.9, lz, 0.14, 3.8, 0.14);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), parkGlow);
    globe.position.set(lx, 3.9, lz); lg.add(globe);
    occlusion.addObjectFromBounds(lg, 0.4, 0.25);
   }
   for(const sx of [-1, 1]){
    const f1 = addPart(pg, boxGeo, iron, sx * 24.5, 0.55, -10, 0.12, 1.0, 18);
    const f2 = addPart(pg, boxGeo, iron, sx * 24.5, 0.55, 10, 0.12, 1.0, 18);
    occlusion.addObjectFromBounds(f1, 0.4, 0.2);
    occlusion.addObjectFromBounds(f2, 0.4, 0.2);
   }
   // Stage anchor right at the south edge of the court looking across the court & hoops
   zoneAnchors[idx] = {mx: 518, mz: 486, heading: 0};
   return;
  }

  if(spec.busStop){
   forceReserve(mx, mz, 22, 30, 0);
   const bg = new THREE.Group();
   bg.position.set(mx * S, 0, mz * S);
   bg.rotation.y = road.heading;
   worldRoot.add(bg);
   const iron = matte('#243848'), roofM = matte('#2f6a94'), glassM = matte('#82b8ca'), benchM = matte('#d89c4f');
   addPart(bg, boxGeo, roofM, 0, 3.1, 0, 5.2, 0.18, 1.8);
   addPart(bg, boxGeo, glassM, 0, 1.55, -0.78, 4.9, 2.8, 0.1);
   addPart(bg, boxGeo, iron, -2.4, 1.55, 0, 0.15, 3.1, 0.15);
   addPart(bg, boxGeo, iron, 2.4, 1.55, 0, 0.15, 3.1, 0.15);
   addPart(bg, boxGeo, benchM, 0, 0.62, -0.25, 3.8, 0.14, 0.55);
   // Illuminated route map panel inside shelter
   const mapTex = makeSignTexture('RUTA 22 · LAIA', 'PARADA CENTRAL', '#1a3b52', '#70d6c2');
   const mapPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.85), new THREE.MeshBasicMaterial({map: mapTex}));
   mapPanel.position.set(-1.3, 1.85, -0.7); bg.add(mapPanel);
   // Route sign pole
   const signG = new THREE.Group(); bg.add(signG);
   addPart(signG, cylGeo, iron, 3.2, 1.8, 0.4, 0.14, 3.6, 0.14);
   const signTex = makeSignTexture('PARADA', 'RUTA 22', '#245a88', '#ffd166');
   const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.6), new THREE.MeshBasicMaterial({map: signTex}));
   signMesh.position.set(3.2, 3.2, 0.52); signG.add(signMesh);
   occlusion.addObject(bg, mx * S, 1.6, mz * S, 5.4, 3.2, 2.0, road.heading, 0.55, 0.3);
   occlusion.addObjectFromBounds(signG, 0.45, 0.25);
   const stageDist = 4.2 / S;
   zoneAnchors[idx] = {mx: mx + road.nx * stageDist, mz: mz + road.nz * stageDist, heading: road.heading};
   return;
  }

  if(spec.alley){
   forceReserve(mx, mz, 24, 24, 0);
   const ag = new THREE.Group();
   ag.position.set(mx * S, 0, mz * S);
   ag.rotation.y = road.heading;
   worldRoot.add(ag);
   const iron = matte('#253646');
   // Flanking narrow brick/plaster alley walls framing a 5.4m walkable corridor (split so side shots only hide the blocking wall)
   const leftWallG = new THREE.Group(), rightWallG = new THREE.Group(), archG = new THREE.Group();
   ag.add(leftWallG, rightWallG, archG);
   addPart(leftWallG, boxGeo, matte('#6e515c'), -3.6, 2.4, -3.5, 1.4, 4.8, 9.5);
   addPart(leftWallG, boxGeo, matte('#423442'), -2.86, 0.55, -3.5, 0.12, 1.1, 9.5);
   addPart(leftWallG, boxGeo, matte('#4a5b69'), -2.25, 0.58, -2.6, 1.05, 1.1, 0.9);
   addPart(rightWallG, boxGeo, matte('#594959'), 3.6, 2.2, -3.5, 1.4, 4.4, 9.5);
   addPart(rightWallG, boxGeo, matte('#423442'), 2.86, 0.55, -3.5, 0.12, 1.1, 9.5);
   addPart(rightWallG, boxGeo, matte('#a46c45'), 2.25, 0.42, -2.2, 0.85, 0.82, 0.85);
   addPart(rightWallG, boxGeo, matte('#c96842'), 2.25, 1.05, -2.2, 0.55, 0.45, 0.55);
   // Entrance iron arch with sign
   addPart(archG, cylGeo, iron, -2.75, 2.1, 1.1, 0.16, 4.2, 0.16);
   addPart(archG, cylGeo, iron, 2.75, 2.1, 1.1, 0.16, 4.2, 0.16);
   addPart(archG, boxGeo, iron, 0, 4.15, 1.1, 5.7, 0.22, 0.22);
   const alleySign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.58), new THREE.MeshBasicMaterial({map: makeSignTexture('CALLEJÓN NORTE', '', '#382a3b', '#f2b84b')}));
   alleySign.position.set(0, 4.22, 1.24); archG.add(alleySign);
   // Overhead festive alley string lights
   const bulbMat = new THREE.MeshBasicMaterial({color: '#ffe28a'});
   glowMats.push(bulbMat);
   for(let row = 0; row < 2; row++){
    const zRow = -1.0 - row * 3.4;
    for(let k = 0; k < 6; k++){
     const lx = -2.5 + k * 1.0, ly = 4.05 - 0.35 * Math.sin((k / 5) * Math.PI);
     addPart(ag, boxGeo, bulbMat, lx, ly, zRow, 0.16, 0.2, 0.16);
    }
   }
   occlusion.addObjectFromBounds(leftWallG, 0.55, 0.3);
   occlusion.addObjectFromBounds(rightWallG, 0.55, 0.3);
   occlusion.addObjectFromBounds(archG, 0.45, 0.25);
   zoneAnchors[idx] = {mx, mz, heading: road.heading};
   return;
  }

  // Standard hero landmark building facing its nearest street
  const cx = mx === 77 ? 85 : mx === 656 ? 662 : mx;
  const cz = mx === 302 ? 94 : mz;
  const rInfo = nearestRoadInfo(cx, cz);
  const bwMap = (spec.w / S), bdMap = (spec.d / S);
  forceReserve(cx, cz, bwMap + 6, bdMap + 6, 0);

  const bg = new THREE.Group();
  bg.position.set(cx * S, 0, cz * S);
  bg.rotation.y = rInfo.heading; // +Z in bg faces the street!
  worldRoot.add(bg);

  const wallM = matte(spec.wall), baseM = matte(spec.base), whiteM = matte('#fff1cf'), roofM = matte(config.palette?.roof || '#d89b72');
  const hw = spec.w, hd = spec.d, hh = spec.h;
  addPart(bg, boxGeo, wallM, 0, hh / 2, 0, hw, hh, hd);
  addPart(bg, boxGeo, baseM, 0, 0.75, hd / 2 + 0.04, hw + 0.06, 1.5, 0.12);
  addPart(bg, boxGeo, roofM, 0, hh + 0.16, 0, hw + 0.3, 0.32, hd + 0.3);
  addPart(bg, boxGeo, whiteM, 0, hh * 0.58, hd / 2 + 0.15, hw + 0.15, 0.18, 0.5);

  if(spec.church){
   // Rooftop white cross + double wooden doors + cross windows
   addPart(bg, boxGeo, whiteM, 0, hh + 1.5, hd / 2 - 0.5, 0.28, 2.8, 0.28);
   addPart(bg, boxGeo, whiteM, 0, hh + 1.9, hd / 2 - 0.5, 1.5, 0.28, 0.28);
   addPart(bg, boxGeo, matte('#7a4332'), 0, 1.65, hd / 2 + 0.08, 2.9, 3.3, 0.18);
   for(const sx of [-4.2, 4.2]){
    addPart(bg, boxGeo, whiteM, sx, 2.4, hd / 2 + 0.07, 1.8, 2.4, 0.14);
    addPart(bg, boxGeo, baseM, sx, 2.4, hd / 2 + 0.12, 1.45, 2.05, 0.08);
   }
  }else if(spec.home){
   // Porch columns, railing, door & windows
   for(const sx of [-hw * 0.44, hw * 0.44]){
    addPart(bg, boxGeo, whiteM, sx, hh * 0.3, hd / 2 + 0.75, 0.24, hh * 0.6, 0.24);
   }
   addPart(bg, boxGeo, whiteM, 0, hh * 0.6, hd / 2 + 0.55, hw, 0.18, 1.15);
   addPart(bg, boxGeo, matte('#23384a'), 0, 1.45, hd / 2 + 0.06, 1.6, 2.9, 0.12);
   for(const sx of [-hw * 0.28, hw * 0.28]){
    addPart(bg, boxGeo, whiteM, sx, 1.9, hd / 2 + 0.06, 1.8, 1.6, 0.12);
    addPart(bg, boxGeo, matte('#517b8a'), sx, 1.9, hd / 2 + 0.11, 1.5, 1.3, 0.08);
   }
  }else{
   // Striped shop awning + dark counter opening
   const storefront=idx===0||idx===3?shopWindow():matte('#192d3d');
   addPart(bg, boxGeo, storefront, 0, 1.4, hd / 2 + 0.06, hw * 0.76, 2.7, 0.14);
   const stripes = 10;
   for(let j = 0; j < stripes; j++){
    const sx = (j + 0.5 - stripes / 2) * (hw / stripes);
    const am = j % 2 ? whiteM : matte(spec.accent);
    const awn = addPart(bg, boxGeo, am, sx, 3.05, hd / 2 + 0.72, hw / stripes, 0.11, 1.35);
    awn.rotation.x = 0.22;
    addPart(bg,boxGeo,am,sx,2.82,hd/2+1.36,hw/stripes,.22,.065);
   }
   // Window reveals, side pillars and a deep sill under the awning.
   for(const side of [-1,1]){
    const px=side*hw*.39;
    addPart(bg,boxGeo,whiteM,px,1.45,hd/2+.15,.21,2.9,.32);
    addPart(bg,boxGeo,baseM,px,.45,hd/2+.18,.32,.9,.42);
    addPart(bg,boxGeo,baseM,side*hw*.145,1.4,hd/2+.16,.11,2.7,.17);
    addPart(bg,boxGeo,whiteM,side*hw*.265,.96,hd/2+.22,hw*.234,.12,.42);
    if(idx!==0&&idx!==3){
     addPart(bg,boxGeo,matte('#3d6a7c'),side*hw*.265,1.87,hd/2+.14,hw*.217,1.62,.04);
     const glowPane=new THREE.MeshLambertMaterial({color:'#a4d3d6',emissive:'#f0b868',emissiveIntensity:.35});
     addPart(bg,boxGeo,glowPane,side*hw*.265,1.9,hd/2+.16,hw*.185,1.32,.03);
     addPart(bg,boxGeo,matte('#fff2d2'),side*hw*.265,2.49,hd/2+.175,hw*.217,.14,.036);
    }
   }
   addPart(bg,boxGeo,matte('#b1a395'),0,.075,hd/2+.83,hw+.28,.15,1.77);
   addPart(bg,boxGeo,matte('#736962'),0,.074,hd/2+1.75,hw+.3,.15,.1);
  }

  // Painted signboard on front facade
  if(spec.title && !spec.home){
   const sTex = makeSignTexture(spec.title, spec.sub, spec.base, spec.accent, spec.church);
   const signW = hw * 0.86, signH = signW * 0.24;
   const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), new THREE.MeshBasicMaterial({map: sTex}));
   sign.position.set(0, hh - signH * 0.68, hd / 2 + 0.14);
   bg.add(sign);
  }

  // Place-specific street-level props in front of each hero landmark
  const fz = hd / 2;
  if(idx === 0){ // Colmado Laia: beverage cooler, crates & outdoor colmado table
   addPart(bg, boxGeo, matte('#d94638'), -hw * 0.36, 0.65, fz + 0.65, 1.15, 1.3, 0.72);
   addPart(bg, boxGeo, whiteM, -hw * 0.36, 1.32, fz + 0.65, 1.18, 0.08, 0.74);
   addPart(bg, boxGeo, matte('#2d86b8'), hw * 0.34, 0.32, fz + 0.65, 0.68, 0.62, 0.62);
   addPart(bg, boxGeo, matte('#e6b341'), hw * 0.34, 0.88, fz + 0.65, 0.64, 0.5, 0.58);
  }else if(idx === 1){ // Iglesia: stepped entrance stairs & twin columns
   addPart(bg, boxGeo, matte('#dfd3bc'), 0, 0.14, fz + 0.85, 5.2, 0.28, 1.6);
   addPart(bg, boxGeo, matte('#eae0cc'), 0, 0.32, fz + 0.45, 4.4, 0.24, 0.9);
   for(const sx of [-2.2, 2.2]) addPart(bg, cylGeo, whiteM, sx, 2.2, fz + 0.65, 0.36, 4.1, 0.36);
  }else if(idx === 2){ // Ferretería: stacked paint buckets & PVC pipes
   for(let b = 0; b < 3; b++) addPart(bg, cylGeo, matte(['#e0533c','#347cb3','#f2c144'][b]), -hw * 0.35 + b * 0.48, 0.26, fz + 0.7, 0.38, 0.52, 0.38);
   addPart(bg, cylGeo, whiteM, hw * 0.36, 1.1, fz + 0.55, 0.16, 2.2, 0.16);
   addPart(bg, cylGeo, whiteM, hw * 0.4, 1.1, fz + 0.55, 0.16, 2.2, 0.16);
  }else if(idx === 3){ // Altura y Clase: colmado speaker box (bocina)
   addPart(bg, boxGeo, matte('#1f262e'), -hw * 0.36, 0.7, fz + 0.65, 0.72, 1.35, 0.58);
   addPart(bg, cylGeo, matte('#3a4552'), -hw * 0.36, 0.92, fz + 0.95, 0.44, 0.08, 0.44);
  }else if(idx === 4 || idx === 9){ // Kanajo & Café La Esquina: outdoor bistro table + menu board
   addPart(bg, cylGeo, matte('#263746'), hw * 0.32, 0.42, fz + 1.05, 0.12, 0.84, 0.12);
   addPart(bg, cylGeo, whiteM, hw * 0.32, 0.86, fz + 1.05, 1.1, 0.08, 1.1);
   addPart(bg, boxGeo, matte('#202b36'), -hw * 0.34, 0.62, fz + 0.95, 0.72, 1.1, 0.12);
  }else if(idx === 5){ // Casa C. M4: porch railing & terracotta potted plants
   addPart(bg, boxGeo, whiteM, -hw * 0.28, 0.88, fz + 0.78, hw * 0.34, 0.09, 0.1);
   addPart(bg, boxGeo, whiteM, hw * 0.28, 0.88, fz + 0.78, hw * 0.34, 0.09, 0.1);
   for(const sx of [-hw * 0.38, hw * 0.38]){
    addPart(bg, cylGeo, matte('#c26140'), sx, 0.26, fz + 1.1, 0.48, 0.48, 0.48);
    addPart(bg, cylGeo, matte('#3a7d58'), sx, 0.72, fz + 1.1, 0.58, 0.56, 0.58);
   }
  }else if(idx === 7){ // Barbería El Corte: classic red/white/blue barber pole
   addPart(bg, cylGeo, whiteM, -hw * 0.38, 1.65, fz + 0.24, 0.22, 1.15, 0.22);
   addPart(bg, cylGeo, matte('#dc4838'), -hw * 0.38, 1.9, fz + 0.24, 0.24, 0.22, 0.24);
   addPart(bg, cylGeo, matte('#22589c'), -hw * 0.38, 1.4, fz + 0.24, 0.24, 0.22, 0.24);
   addPart(bg, boxGeo, matte('#8a5233'), hw * 0.28, 0.48, fz + 0.8, 1.7, 0.12, 0.48);
  }else if(idx === 8){ // Salón Bella: pink/floral planters
   for(const sx of [-hw * 0.36, hw * 0.36]){
    addPart(bg, boxGeo, whiteM, sx, 0.28, fz + 0.75, 0.85, 0.52, 0.46);
    addPart(bg, boxGeo, matte('#42845d'), sx, 0.62, fz + 0.75, 0.72, 0.32, 0.36);
    addPart(bg, boxGeo, matte('#e6729c'), sx, 0.82, fz + 0.75, 0.52, 0.16, 0.24);
   }
  }

  // Register hero landmark as a single oriented occluder (including awning & front props)
  const occH = spec.church ? hh + 3.0 : hh + 0.5;
  occlusion.addObject(bg, cx * S, occH * 0.5, cz * S, hw + 0.5, occH, hd + 2.2, rInfo.heading, 0.65, 0.35);

  // Stage anchor right in front of the landmark on the sidewalk/street
  const frontOffsetMap = (hd / 2 + 4.2) / S;
  const ax = cx + rInfo.nx * frontOffsetMap;
  const az = cz + rInfo.nz * frontOffsetMap;
  forceReserve(ax, az, 18, 14, rInfo.heading);
  zoneAnchors[idx] = {
   mx: ax,
   mz: az,
   heading: rInfo.heading
  };
 });

 // 3. Pack neighborhood houses, roofs, tanks, and trees (matching neighborhood.js feel)
 const houses = [], roofs = [], tanks = [], treeTrunks = [], treeCrowns = [];
 const houseMeta = [], treeMeta = [];
 const roofPalette = ['#d0c7b9','#e8dfd1','#aaa8a4','#b0b3b4','#b6755e','#924d40','#d7cdc1','#967c74','#b1a499','#a3a6b1','#e6dace'];
 const wallPalette = ['#e8a078','#7dc2b4','#e6b968','#8fa9cf','#88be8d','#e2909d','#e9d5b5','#d98468'];

 function addTree(x, z, r){
  g.fillStyle = '#2a312b66'; g.beginPath(); g.arc(x + 2, z + 3, r, 0, Math.PI * 2); g.fill();
  const h = (r * 0.95 + 4) * S;
  const trunkIdx = treeTrunks.length;
  const crownStart = treeCrowns.length;
  treeTrunks.push([x * S, h * 0.35, z * S, Math.max(0.28, r * 0.08 * S), h * 0.7, Math.max(0.28, r * 0.08 * S), '#78543d', 0]);
  for(let i = 0; i < 3; i++){
   const a = i * 2.1 + rand();
   const cr = r * (0.62 + rand() * 0.22) * S;
   treeCrowns.push([
    (x + Math.cos(a) * r * 0.22) * S,
    h * 0.75 + i * 0.45,
    (z + Math.sin(a) * r * 0.22) * S,
    cr, cr * 0.85, cr,
    pick(['#2f7258','#3b7b58','#4c8856','#316450','#5f8f58']), a
   ]);
  }
  treeMeta.push({x: x * S, z: z * S, w: r * 1.65 * S, h: h + 1.6, trunkIdx, crownStart});
 }

 // Park & avenue trees
 for(const [tx, tz, tr] of [
  [484,444,12],[552,444,12],[484,506,13],[552,506,13],
  [182,185,18],[213,310,16],[528,79,18],[700,68,20],[691,333,15],
  [118,232,11],[164,50,13],[28,205,14],[603,402,11],[375,100,8]
 ]){
  if(free(tx, tz) || (tx > 470 && tx < 566 && tz > 428 && tz < 522)) addTree(tx, tz, tr);
 }

 // Procedural barrio houses filling the blocks
 for(let i = 0; i < 24000; i++){
  const x = rand() * (W - 80) - X + 40, z = rand() * (H - 80) - Y + 40;
  if(!free(x, z)) continue;
  const small = i > 8500;
  const w = small ? 9 + rand() * 8 : 16 + rand() * 14;
  const d = small ? 10 + rand() * 10 : 18 + rand() * 16;
  const a = (x < 240 && z < 260 ? -0.74 : x < 366 ? -0.02 : x < 649 ? (z < 200 || (z > 260 && z < 420) ? -0.22 : -0.05) : 0.07) + (rand() - 0.5) * 0.14;
  if(!reserve(x, z, w + 1.2, d + 1.2, a)) continue;
  const h = (6.2 + rand() * 3.8 + (rand() < 0.28 ? 5.2 : 0)) * S;
  const ws = w * S, ds = d * S;
  g.save(); g.translate(x, z); g.rotate(a);
  g.fillStyle = '#34202255'; g.fillRect(-w / 2 + 2, -d / 2 + 3, w + 1, d + 1);
  g.restore();
  const houseIdx = houses.length;
  houses.push([x * S, h / 2, z * S, ws, h, ds, pick(wallPalette), -a]);
  const roofIdx = roofs.length;
  roofs.push([x * S, h + 0.18, z * S, ws + 0.35, 0.36, ds + 0.35, pick(roofPalette), -a]);
  let tankIdx = -1;
  if(rand() < 0.26){
   tankIdx = tanks.length;
   tanks.push([(x - w * 0.18) * S, h + 0.95, z * S, 1.05, 1.45, 1.05, '#2f3d49', 0]);
  }
  houseMeta.push({x: x * S, z: z * S, w: ws + 0.35, h: tankIdx >= 0 ? h + 1.7 : h + 0.4, d: ds + 0.35, ry: -a, houseIdx, roofIdx, tankIdx});
 }

 for(let i = 0; i < 1600; i++){
  const x = rand() * (W - 80) - X + 40, z = rand() * (H - 80) - Y + 40;
  if(free(x, z) && reserve(x, z, 7, 7, 0)) addTree(x, z, 5 + rand() * 6);
 }

 // Ground plane mesh
 const groundTex = new THREE.CanvasTexture(groundCv);
 groundTex.colorSpace = THREE.SRGBColorSpace;
 groundTex.anisotropy = 8;
 const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(W * S, H * S),
  new THREE.MeshLambertMaterial({map: groundTex})
 );
 ground.rotation.x = -Math.PI / 2;
 ground.position.set((W / 2 - X) * S, 0, (H / 2 - Y) * S);
 worldRoot.add(ground);

 // Instanced batches for crisp 60fps performance
 function addBatch(rows, geometry, material){
  if(!rows.length) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, rows.length);
  const obj = new THREE.Object3D();
  const col = new THREE.Color();
  rows.forEach(([x, y, z, w, h, d, hex, ry], i) => {
   obj.position.set(x, y, z);
   obj.rotation.set(0, ry, 0);
   obj.scale.set(w, h, d);
   obj.updateMatrix();
   mesh.setMatrixAt(i, obj.matrix);
   mesh.setColorAt(i, col.set(hex));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if(mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  worldRoot.add(mesh);
  return mesh;
 }

 const houseMesh = addBatch(houses, boxGeo, buildingMat);
 const roofMesh = addBatch(roofs, boxGeo, new THREE.MeshLambertMaterial());
 const tankMesh = addBatch(tanks, cylGeo, new THREE.MeshLambertMaterial());
 const trunkMesh = addBatch(treeTrunks, cylGeo, new THREE.MeshLambertMaterial());
 const crownMesh = addBatch(treeCrowns, new THREE.DodecahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial({flatShading: true}));

 for(const hm of houseMeta){
  const parts = [{mesh: houseMesh, index: hm.houseIdx}, {mesh: roofMesh, index: hm.roofIdx}];
  if(hm.tankIdx >= 0 && tankMesh) parts.push({mesh: tankMesh, index: hm.tankIdx});
  occlusion.addInstances(parts, hm.x, hm.h * 0.5, hm.z, hm.w, hm.h, hm.d, hm.ry, 0.72, 0.35);
 }
 for(const tm of treeMeta){
  const parts = [
   {mesh: trunkMesh, index: tm.trunkIdx},
   {mesh: crownMesh, index: tm.crownStart},
   {mesh: crownMesh, index: tm.crownStart + 1},
   {mesh: crownMesh, index: tm.crownStart + 2}
  ];
  occlusion.addInstances(parts, tm.x, tm.h * 0.5, tm.z, tm.w, tm.h, tm.w, 0, 0.65, 0.35);
 }

 // 4. Streetlights & overhead sagging power cables along main avenues
 const lampPoles = [], lampBulbs = [], wireVerts = [];
 for(const {width, poly} of roadPolylines.slice(0, 10)){
  if(width < 10) continue;
  let acc = 0, prevPole = null;
  for(let i = 0; i < poly.length - 1; i++){
   const [x1, z1] = poly[i], [x2, z2] = poly[i + 1];
   const segLen = Math.hypot(x2 - x1, z2 - z1);
   const nx = -(z2 - z1) / (segLen || 1), nz = (x2 - x1) / (segLen || 1);
   for(let d = 28 - acc; d < segLen; d += 58){
    const u = d / segLen;
    const lx = x1 + (x2 - x1) * u + nx * (width * 0.65);
    const lz = z1 + (z2 - z1) * u + nz * (width * 0.65);
    if(lx < -80 || lx > 880 || lz < -80 || lz > 680){ prevPole = null; continue; }
    const wx = lx * S, wz = lz * S;
    lampPoles.push([wx, 2.75, wz, 0.16, 5.5, 0.16, '#3a4652', 0]);
    lampBulbs.push([wx, 5.45, wz, 0.42, 0.22, 0.42, '#ffd995', 0]);
    if(prevPole && Math.hypot(wx - prevPole[0], wz - prevPole[1]) < 45){
     // Two sagging catenary wires between consecutive poles
     for(const dy of [0, -0.22]){
      const steps = 6;
      for(let s = 0; s < steps; s++){
       const a0 = s / steps, a1 = (s + 1) / steps;
       const xA = prevPole[0] + (wx - prevPole[0]) * a0, zA = prevPole[1] + (wz - prevPole[1]) * a0;
       const xB = prevPole[0] + (wx - prevPole[0]) * a1, zB = prevPole[1] + (wz - prevPole[1]) * a1;
       const yA = 5.28 + dy - Math.sin(a0 * Math.PI) * 0.52;
       const yB = 5.28 + dy - Math.sin(a1 * Math.PI) * 0.52;
       wireVerts.push(xA, yA, zA, xB, yB, zB);
      }
     }
    }
    prevPole = [wx, wz];
   }
   acc = (acc + segLen) % 58;
  }
 }
 const poleMesh = addBatch(lampPoles, cylGeo, new THREE.MeshLambertMaterial());
 if(wireVerts.length){
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3));
  worldRoot.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({color: '#1e2c38'})));
 }
 const bulbBatchMat = new THREE.MeshBasicMaterial({color: '#ffd995'});
 glowMats.push(bulbBatchMat);
 const bulbMesh = addBatch(lampBulbs, boxGeo, bulbBatchMat);
 if(poleMesh && bulbMesh){
  lampPoles.forEach(([wx, , wz], i) => {
   occlusion.addInstances([{mesh: poleMesh, index: i}, {mesh: bulbMesh, index: i}], wx, 2.8, wz, 0.55, 5.7, 0.55, 0, 0.5, 0.3);
  });
 }

 // 5. Neighborhood landmarks, street signs, murals, glorieta, fruit stall, domino table & props
 addBarrioDecorations(worldRoot, S, matte, boxGeo, cylGeo, glowMats, occlusion);

 // 6. Animated 3D vehicles (conchos, guaguas, motoconchos, pickups, camiones, SUVs, patrulla) on connected routes
 const barrioTraffic = createBarrioTraffic(worldRoot, S, matte, boxGeo, cylGeo);

 // 7. Barrio-wide pedestrians strolling along sidewalks & park paths + local stage crowd
 const barrioWalkers = createBarrioPedestrians(worldRoot, S, config.crowd, rand);
 const walkers = new THREE.Group();
 rootGroup.add(walkers);
 let seedCrowd = config.seed ^ 0x7351;
 const crowdRand = () => ((seedCrowd = (Math.imul(1664525, seedCrowd) + 1013904223) >>> 0) / 4294967296);
 const updateCrowd = createCrowd(walkers, Math.min(12, config.crowd), crowdRand);

 // Anchor helper: places any neighborhood (mx, mz, heading) at stage origin (0, 0, 0)
 let currentAnchor = {mx: 468, mz: 336, heading: 0};
 function setAnchor(mx, mz, heading = 0){
  currentAnchor = {mx, mz, heading};
  worldRoot.position.set(-mx * S, 0, -mz * S);
  worldPivot.rotation.y = -heading;
 }
 function setWorldMode(){
  worldRoot.position.set(0, 0, 0);
  worldPivot.rotation.y = 0;
 }
 function getZoneAnchor(place){
  return zoneAnchors[place] || zoneAnchors[0] || {mx: 468, mz: 336, heading: 0};
 }
 function resolveAnchor(set){
  if(set.customPoint && Array.isArray(set.mapPoint)){
   const [mx, mz] = set.mapPoint;
   const heading = Number.isFinite(set.mapYaw) ? set.mapYaw * Math.PI / 180 : nearestRoadInfo(mx, mz).heading;
   return {mx, mz, heading};
  }
  const base = getZoneAnchor(set.place);
  if(Number.isFinite(set.mapYaw)) return {...base, heading: set.mapYaw * Math.PI / 180};
  return base;
 }

 function update(t, power, camera, cue, exploreOrCrowd = false){
  const exploreMode = exploreOrCrowd === true;
  const crowdState = exploreOrCrowd && typeof exploreOrCrowd === 'object' ? exploreOrCrowd : null;
  buildingMat.emissiveIntensity = (0.04 + 0.72 * power) * (power < 0.4 ? 0.35 : 0.85);
  for(const m of glowMats) m.color.set('#ffd995').multiplyScalar(0.18 + 0.82 * power);
  const isBlocked = occlusion.update(camera, exploreMode);
  barrioTraffic.group.visible = exploreMode ? config.traffic : (config.traffic && cue?.trafficOn !== false);
  if(barrioTraffic.group.visible) barrioTraffic.update(t, isBlocked);
  const crowdActive = exploreMode ? config.crowd > 0 : (cue?.crowdOn !== false);
  barrioWalkers.group.visible = crowdActive;
  if(crowdActive) barrioWalkers.update(t, crowdState, isBlocked);
  walkers.visible = !exploreMode && crowdActive;
  if(walkers.visible) updateCrowd(t, camera, power, crowdState);
 }

 return {
  group: rootGroup,
  worldRoot,
  setAnchor,
  setWorldMode,
  getZoneAnchor,
  resolveAnchor,
  getAnchor: () => currentAnchor,
  update
 };
}
