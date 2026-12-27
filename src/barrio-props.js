import * as THREE from '../vendor/three.module.js';

function addPart(parent, geo, mat, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0){
 const m = new THREE.Mesh(geo, mat);
 m.position.set(x, y, z); m.scale.set(w, h, d);
 if(rx || ry || rz) m.rotation.set(rx, ry, rz);
 parent.add(m); return m;
}

function makeStreetSignTex(label, bg = '#1e5c4d', fg = '#fff5dd'){
 const cv = document.createElement('canvas');
 cv.width = 384; cv.height = 96;
 const c = cv.getContext('2d');
 c.fillStyle = '#fff0cc'; c.fillRect(0, 0, 384, 96);
 c.fillStyle = bg; c.fillRect(6, 6, 372, 84);
 c.fillStyle = fg; c.font = '900 44px Montserrat,Arial';
 c.textAlign = 'center'; c.textBaseline = 'middle';
 c.fillText(label, 192, 50, 350);
 const tex = new THREE.CanvasTexture(cv);
 tex.colorSpace = THREE.SRGBColorSpace;
 return tex;
}

function makeMuralTex(variant = 0){
 const cv = document.createElement('canvas');
 cv.width = 512; cv.height = 256;
 const c = cv.getContext('2d');
 if(variant === 0){
  // Tropical sun, palm silhouette & barrio colors
  const gr = c.createLinearGradient(0, 0, 512, 256);
  gr.addColorStop(0, '#e86f4c'); gr.addColorStop(0.55, '#f2b84b'); gr.addColorStop(1, '#2b8a84');
  c.fillStyle = gr; c.fillRect(0, 0, 512, 256);
  c.fillStyle = '#fff0b8'; c.beginPath(); c.arc(370, 96, 52, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#1e3547';
  c.beginPath(); c.moveTo(0, 210); c.lineTo(140, 150); c.lineTo(290, 195); c.lineTo(512, 135); c.lineTo(512, 256); c.lineTo(0, 256); c.fill();
  c.fillStyle = '#fff5dc'; c.font = '900 56px Montserrat,Arial'; c.fillText('LAIA', 42, 118);
  c.fillStyle = '#203647'; c.font = '700 22px Montserrat,Arial'; c.fillText('ARTE • BARRIO • CULTURA', 44, 150);
 }else{
  // Geometric Caribbean abstract mural
  c.fillStyle = '#1c394b'; c.fillRect(0, 0, 512, 256);
  const cols = ['#eb6d4b','#f5c149','#35b29e','#e46b89','#5ea7d6'];
  for(let i = 0; i < 8; i++){
   c.fillStyle = cols[i % cols.length];
   c.beginPath(); c.arc(60 + i * 62, 128 + Math.sin(i * 1.4) * 45, 36 + (i % 3) * 14, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#fff4da'; c.font = '900 44px Montserrat,Arial'; c.textAlign = 'center';
  c.fillText('M2 · BARRIO VIVO', 256, 224);
 }
 const tex = new THREE.CanvasTexture(cv);
 tex.colorSpace = THREE.SRGBColorSpace;
 return tex;
}

export function addBarrioDecorations(worldRoot, scale, matte, boxGeo, cylGeo, glowMats, occlusion = null){
 const S = scale;
 const group = new THREE.Group();
 worldRoot.add(group);

 const iron = matte('#253646');
 const white = matte('#fff2d6');
 const wood = matte('#8c5334');
 const red = matte('#d94b3b');
 const teal = matte('#2b8580');
 const gold = matte('#f0b949');
 const concrete = matte('#c7beae');
 const coneGeo = new THREE.ConeGeometry(0.5, 1, 8);

 // 1. Glorieta / Quiosco del Parque (corner of Parque y Cancha)
 {
  const gx = 548 * S, gz = 446 * S;
  const g = new THREE.Group(); g.position.set(gx, 0, gz); group.add(g);
  addPart(g, cylGeo, concrete, 0, 0.2, 0, 5.2, 0.4, 5.2);
  for(let i = 0; i < 6; i++){
   const a = (i / 6) * Math.PI * 2;
   addPart(g, cylGeo, white, Math.cos(a) * 2.15, 1.85, Math.sin(a) * 2.15, 0.22, 3.1, 0.22);
  }
  addPart(g, coneGeo, matte('#b84f3c'), 0, 4.1, 0, 6.2, 1.65, 6.2);
  addPart(g, cylGeo, gold, 0, 4.95, 0, 0.28, 0.4, 0.28);
  const lanternMat = new THREE.MeshBasicMaterial({color: '#ffe292'});
  glowMats.push(lanternMat);
  addPart(g, boxGeo, lanternMat, 0, 3.15, 0, 0.36, 0.42, 0.36);
  occlusion?.addObjectFromBounds(g, 0.55, 0.3);
 }

 // 2. Gradas (bleachers) & Marcador (scoreboard) at the basketball court
 {
  const g = new THREE.Group(); g.position.set(518 * S, 0, 456 * S); group.add(g);
  for(let tier = 0; tier < 3; tier++){
   addPart(g, boxGeo, matte('#5f7180'), 0, 0.38 + tier * 0.42, -tier * 0.58, 9.5, 0.14, 0.5);
   for(const sx of [-4, 0, 4]){
    addPart(g, boxGeo, iron, sx, (0.38 + tier * 0.42) / 2, -tier * 0.58, 0.16, 0.38 + tier * 0.42, 0.16);
   }
  }
  // Court scoreboard sign
  addPart(g, cylGeo, iron, 6.5, 1.8, -1.4, 0.16, 3.6, 0.16);
  const sbTex = makeStreetSignTex('LOCAL 24 · VIS 22', '#172636', '#ffd25c');
  const sb = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.75), new THREE.MeshBasicMaterial({map: sbTex}));
  sb.position.set(6.5, 3.25, -1.28); g.add(sb);
  occlusion?.addObjectFromBounds(g, 0.55, 0.3);
 }

 // 3. Puesto de Frutas y Empanadas near Colmado Laia / Calle 1ª corner
 {
  const g = new THREE.Group(); g.position.set(388 * S, 0, 336 * S); g.rotation.y = -Math.PI / 2; group.add(g);
  addPart(g, boxGeo, wood, 0, 0.55, 0, 3.4, 1.1, 1.4);
  for(const sx of [-1.55, 1.55]) addPart(g, cylGeo, wood, sx, 1.35, -0.55, 0.12, 2.7, 0.12);
  for(let j = 0; j < 7; j++){
   const awn = addPart(g, boxGeo, j % 2 ? white : red, -1.5 + j * 0.5, 2.65, 0.1, 0.5, 0.1, 1.9);
   awn.rotation.x = 0.22;
  }
  // Fruit crates (plantains, oranges, mangoes, avocados)
  const fruitCols = ['#e8b638','#e66b32','#679e3b','#d9453b'];
  for(let k = 0; k < 4; k++){
   addPart(g, boxGeo, matte('#b8824d'), -1.1 + k * 0.74, 1.24, 0.15, 0.62, 0.28, 0.78);
   addPart(g, boxGeo, matte(fruitCols[k]), -1.1 + k * 0.74, 1.4, 0.15, 0.52, 0.18, 0.66);
  }
  const stSign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.55), new THREE.MeshBasicMaterial({map: makeStreetSignTex('FRUTAS Y EMPANADAS', '#a63e2e', '#fff2cc')}));
  stSign.position.set(0, 2.98, 0.6); g.add(stSign);
  occlusion?.addObjectFromBounds(g, 0.55, 0.3);
 }

 // 4. Mesa de Dominó barrial con sombrilla y sillas (outside Colmado Altura y Clase)
 {
  const g = new THREE.Group(); g.position.set(646 * S, 0, 412 * S); group.add(g);
  addPart(g, boxGeo, white, 0, 0.76, 0, 1.35, 0.09, 1.35);
  addPart(g, cylGeo, iron, 0, 0.38, 0, 0.12, 0.76, 0.12);
  // Umbrella pole & canopy
  addPart(g, cylGeo, iron, 0, 1.65, 0, 0.08, 2.5, 0.08);
  addPart(g, coneGeo, teal, 0, 2.95, 0, 3.1, 0.75, 3.1);
  // 4 plastic chairs around table
  const chairM = matte('#e8e2d5');
  for(const [cx, cz, ry] of [[0,1.05,Math.PI],[0,-1.05,0],[1.05,0,-Math.PI/2],[-1.05,0,Math.PI/2]]){
   const ch = new THREE.Group(); ch.position.set(cx, 0, cz); ch.rotation.y = ry; g.add(ch);
   addPart(ch, boxGeo, chairM, 0, 0.45, 0, 0.48, 0.07, 0.48);
   addPart(ch, boxGeo, chairM, 0, 0.74, -0.21, 0.48, 0.52, 0.07);
   addPart(ch, boxGeo, chairM, -0.19, 0.22, 0.19, 0.06, 0.44, 0.06);
   addPart(ch, boxGeo, chairM, 0.19, 0.22, 0.19, 0.06, 0.44, 0.06);
   addPart(ch, boxGeo, chairM, -0.19, 0.22, -0.19, 0.06, 0.44, 0.06);
   addPart(ch, boxGeo, chairM, 0.19, 0.22, -0.19, 0.06, 0.44, 0.06);
  }
  // Tiny domino tiles on table
  for(let d = 0; d < 6; d++){
   addPart(g, boxGeo, matte('#1b2530'), (d - 2.5) * 0.14, 0.82, Math.sin(d) * 0.22, 0.09, 0.025, 0.16, 0, d * 0.7, 0);
  }
  occlusion?.addObjectFromBounds(g, 0.55, 0.3);
 }

 // 5. Hito / Monumento "BIENVENIDOS A LAIA" at Calle 1ª × Transversal Norte
 {
  const g = new THREE.Group(); g.position.set(392 * S, 0, 218 * S); g.rotation.y = -0.35; group.add(g);
  addPart(g, boxGeo, concrete, 0, 0.35, 0, 4.4, 0.7, 1.5);
  addPart(g, boxGeo, matte('#3e7f54'), 0, 0.72, 0, 4.0, 0.12, 1.15);
  addPart(g, boxGeo, white, 0, 1.65, 0, 3.6, 1.35, 0.28);
  const wSign = new THREE.Mesh(new THREE.PlaneGeometry(3.35, 1.05), new THREE.MeshBasicMaterial({map: makeStreetSignTex('BARRIO LAIA', '#184e59', '#ffd466')}));
  wSign.position.set(0, 1.68, 0.16); g.add(wSign);
  const wSignB = wSign.clone(); wSignB.position.z = -0.16; wSignB.rotation.y = Math.PI; g.add(wSignB);
  occlusion?.addObjectFromBounds(g, 0.55, 0.3);
 }

 // 6. Banderines festivos (colorful overhead flags across Callejón Norte & Church plaza)
 const pennantCols = ['#e65242','#f3c246','#32a898','#5a89d6','#e37294'];
 function addPennantLine(x1, z1, x2, z2, y = 4.6, count = 11){
  for(let i = 0; i < count; i++){
   const u = (i + 0.5) / count;
   const px = (x1 + (x2 - x1) * u) * S;
   const pz = (z1 + (z2 - z1) * u) * S;
   const sag = Math.sin(u * Math.PI) * 0.55;
   addPart(group, boxGeo, matte(pennantCols[i % pennantCols.length]), px, y - sag, pz, 0.34, 0.42, 0.05, 0, Math.atan2(x2 - x1, z2 - z1), 0.12);
  }
 }
 addPennantLine(356, 128, 392, 138, 4.8, 12); // Callejón Norte
 addPennantLine(480, 168, 526, 168, 5.2, 12); // Iglesia plaza
 addPennantLine(478, 434, 520, 434, 4.9, 10); // Entrada Parque

 // 7. Murales callejeros en esquinas clave
 const muralA = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), new THREE.MeshLambertMaterial({map: makeMuralTex(0)}));
 muralA.position.set(383 * S, 2.0, 130 * S); muralA.rotation.y = -Math.PI / 2; group.add(muralA);
 occlusion?.addObject(muralA, 383 * S, 2.0, 130 * S, 0.3, 2.8, 5.6, 0, 0.45, 0.25);
 const muralB = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.6), new THREE.MeshLambertMaterial({map: makeMuralTex(1)}));
 muralB.position.set(475 * S, 1.9, 432 * S); muralB.rotation.y = 0; group.add(muralB);
 occlusion?.addObject(muralB, 475 * S, 1.9, 432 * S, 5.2, 2.6, 0.3, 0, 0.45, 0.25);

 // 8. Street name signs at major intersections
 const streetSigns = [
  [355, 206, 'CALLE 1ª', 0],
  [355, 342, 'CALLE 1ª', 0],
  [68, 368, 'C. 2DA', Math.PI / 2],
  [292, 476, 'C. M4', 0],
  [652, 216, 'LAS TORRES', 0],
  [760, 294, 'C. 22', -Math.PI / 2]
 ];
 for(const [mx, mz, label, ry] of streetSigns){
  const sg = new THREE.Group(); sg.position.set(mx * S, 0, mz * S); sg.rotation.y = ry; group.add(sg);
  addPart(sg, cylGeo, iron, 0, 1.6, 0, 0.1, 3.2, 0.1);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.44), new THREE.MeshBasicMaterial({map: makeStreetSignTex(label)}));
  pl.position.set(0, 3.0, 0.07); sg.add(pl);
  const plB = pl.clone(); plB.position.z = -0.07; plB.rotation.y = Math.PI; sg.add(plB);
  occlusion?.addObjectFromBounds(sg, 0.45, 0.25);
 }

 // 9. Instanced street furniture (hydrants, trash bins, planters, traffic cones, beverage crates)
 const hydrants = [], bins = [], cones = [], crates = [];
 const spots = [
  [356, 326], [376, 344], [356, 405], [492, 198], [520, 198],
  [84, 386], [148, 252], [124, 138], [296, 496], [652, 424],
  [656, 184], [756, 286], [756, 306], [486, 430], [546, 430], [380, 142]
 ];
 spots.forEach(([mx, mz], i) => {
  const x = mx * S, z = mz * S;
  if(i % 4 === 0) hydrants.push([x, 0.4, z, 0.28, 0.8, 0.28, '#d94538']);
  else if(i % 4 === 1) bins.push([x, 0.45, z, 0.46, 0.9, 0.46, '#2d5c57']);
  else if(i % 4 === 2) cones.push([x, 0.34, z, 0.34, 0.68, 0.34, '#f07b2e']);
  else crates.push([x, 0.28, z, 0.62, 0.54, 0.62, i % 2 ? '#e0533c' : '#2f7db3']);
 });

 function batchProps(rows, geo){
  if(!rows.length) return;
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), rows.length);
  const o = new THREE.Object3D(), col = new THREE.Color();
  rows.forEach(([x, y, z, w, h, d, hex], i) => {
   o.position.set(x, y, z); o.scale.set(w, h, d); o.updateMatrix();
   mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, col.set(hex));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if(mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  group.add(mesh);
  if(occlusion){
   rows.forEach(([x, y, z, w, h, d], i) => {
    occlusion.addInstances([{mesh, index: i}], x, y, z, w, h, d, 0, 0.42, 0.25);
   });
  }
 }
 batchProps(hydrants, cylGeo);
 batchProps(bins, cylGeo);
 batchProps(cones, coneGeo);
 batchProps(crates, boxGeo);

 return group;
}
