import * as THREE from '../vendor/three.module.js';

// Fast, deterministic 3D camera-to-subject sightline occlusion manager.
// Hides only the specific buildings, walls, trees, poles, props, or vehicles
// that contain the camera lens or intersect the sightline corridor between
// the camera and the active actors/look target—preserving all background geometry.

const _inv = new THREE.Matrix4();
const _cam = new THREE.Vector3();
const _pt = new THREE.Vector3();
const _zero16 = new Float32Array(16);

// Oriented Bounding Box (Y-rotated) vs 3D segment [A -> B] up to parameter uMax.
export function obbBlocksSegment(cx, cy, cz, hx, hy, hz, cosR, sinR, ax, ay, az, bx, by, bz, uMax, padXZ = 0.65, padY = 0.35){
 const sdx = bx - ax, sdz = bz - az;
 // Fast 2D circle-vs-segment coarse reject in XZ
 const maxR = Math.hypot(hx, hz) + padXZ;
 const len2 = sdx * sdx + sdz * sdz;
 let u2 = 0;
 if(len2 > 1e-6){
  u2 = ((cx - ax) * sdx + (cz - az) * sdz) / len2;
  if(u2 < 0) u2 = 0;
  else if(u2 > uMax) u2 = uMax;
 }
 const px2 = ax + sdx * u2 - cx;
 const pz2 = az + sdz * u2 - cz;
 if(px2 * px2 + pz2 * pz2 > maxR * maxR) return false;

 // Transform A and B into OBB local space (inverse Y rotation: -ry)
 const adx = ax - cx, ady = ay - cy, adz = az - cz;
 const bdx = bx - cx, bdy = by - cy, bdz = bz - cz;
 const lax = adx * cosR - adz * sinR;
 const laz = adx * sinR + adz * cosR;
 const lbx = bdx * cosR - bdz * sinR;
 const lbz = bdx * sinR + bdz * cosR;

 const ex = hx + padXZ, ey = hy + padY, ez = hz + padXZ;
 let tmin = 0, tmax = uMax;

 // X slab
 const dx = lbx - lax;
 if(Math.abs(dx) < 1e-6){
  if(lax < -ex || lax > ex) return false;
 }else{
  let t1 = (-ex - lax) / dx, t2 = (ex - lax) / dx;
  if(t1 > t2){ const tmp = t1; t1 = t2; t2 = tmp; }
  if(t1 > tmin) tmin = t1;
  if(t2 < tmax) tmax = t2;
  if(tmin > tmax) return false;
 }

 // Y slab
 const dy = bdy - ady;
 if(Math.abs(dy) < 1e-6){
  if(ady < -ey || ady > ey) return false;
 }else{
  let t1 = (-ey - ady) / dy, t2 = (ey - ady) / dy;
  if(t1 > t2){ const tmp = t1; t1 = t2; t2 = tmp; }
  if(t1 > tmin) tmin = t1;
  if(t2 < tmax) tmax = t2;
  if(tmin > tmax) return false;
 }

 // Z slab
 const dz = lbz - laz;
 if(Math.abs(dz) < 1e-6){
  if(laz < -ez || laz > ez) return false;
 }else{
  let t1 = (-ez - laz) / dz, t2 = (ez - laz) / dz;
  if(t1 > t2){ const tmp = t1; t1 = t2; t2 = tmp; }
  if(t1 > tmin) tmin = t1;
  if(t2 < tmax) tmax = t2;
  if(tmin > tmax) return false;
 }

 return true;
}

export function createOcclusionManager(spaceObject = null){
 const objects = [];     // {obj, cx, cy, cz, hx, hy, hz, cosR, sinR, padXZ, padY, baseVisible}
 const batches = new Map(); // InstancedMesh -> {mesh, backup: Float32Array, dirty: boolean}
 const instGroups = [];  // {cx, cy, cz, hx, hy, hz, cosR, sinR, padXZ, padY, parts: [{batch, idx}], hidden: boolean}
 const dynamicChecks = []; // custom callbacks(camLocal, rays)

 function registerBatch(mesh){
  if(!mesh) return null;
  let b = batches.get(mesh);
  if(!b){
   b = {mesh, backup: new Float32Array(mesh.instanceMatrix.array), dirty: false};
   batches.set(mesh, b);
  }
  return b;
 }

 function addObject(obj, cx, cy, cz, w, h, d, ry = 0, padXZ = 0.65, padY = 0.35){
  if(!obj) return;
  objects.push({
   obj, cx, cy, cz,
   hx: Math.abs(w) * 0.5, hy: Math.abs(h) * 0.5, hz: Math.abs(d) * 0.5,
   cosR: Math.cos(ry), sinR: Math.sin(ry),
   padXZ, padY
  });
 }

 // Register an Object3D using its current local-space bounding box.
 function addObjectFromBounds(obj, padXZ = 0.55, padY = 0.3){
  if(!obj) return;
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if(box.isEmpty()) return;
  if(spaceObject){
   spaceObject.updateWorldMatrix(true, false);
   _inv.copy(spaceObject.matrixWorld).invert();
   box.applyMatrix4(_inv);
  }
  const c = box.getCenter(new THREE.Vector3());
  const s = box.getSize(new THREE.Vector3());
  addObject(obj, c.x, c.y, c.z, s.x, s.y, s.z, 0, padXZ, padY);
 }

 // Register one or more linked InstancedMesh instances (e.g. house + roof + tank, or tree trunk + crowns).
 function addInstances(parts, cx, cy, cz, w, h, d, ry = 0, padXZ = 0.7, padY = 0.35){
  const linked = [];
  for(const p of parts){
   if(!p?.mesh || p.index < 0) continue;
   const batch = registerBatch(p.mesh);
   if(batch) linked.push({batch, idx: p.index});
  }
  if(!linked.length) return;
  instGroups.push({
   cx, cy, cz,
   hx: Math.abs(w) * 0.5, hy: Math.abs(h) * 0.5, hz: Math.abs(d) * 0.5,
   cosR: Math.cos(ry), sinR: Math.sin(ry),
   padXZ, padY,
   parts: linked,
   hidden: false
  });
 }

 function addDynamic(fn){
  if(typeof fn === 'function') dynamicChecks.push(fn);
 }

 function setInstHidden(group, hide){
  if(group.hidden === hide) return;
  group.hidden = hide;
  for(const {batch, idx} of group.parts){
   const arr = batch.mesh.instanceMatrix.array;
   const off = idx * 16;
   if(hide){
    arr.set(_zero16, off);
   }else{
    arr.set(batch.backup.subarray(off, off + 16), off);
   }
   batch.dirty = true;
  }
 }

 function flushBatches(){
  for(const batch of batches.values()){
   if(batch.dirty){
    batch.mesh.instanceMatrix.needsUpdate = true;
    batch.dirty = false;
   }
  }
 }

 function restoreAll(){
  for(const item of objects) item.obj.visible = true;
  for(const g of instGroups) setInstHidden(g, false);
  flushBatches();
 }

 function update(camera, disabled = false){
  const targets = camera?.userData?.sightTargets;
  if(disabled || !camera || !Array.isArray(targets) || !targets.length){
   restoreAll();
   return;
  }
  _cam.copy(camera.position);
  if(spaceObject){
   spaceObject.updateWorldMatrix(true, false);
   _inv.copy(spaceObject.matrixWorld).invert();
   _cam.applyMatrix4(_inv);
  }
  const ax = _cam.x, ay = _cam.y, az = _cam.z;
  const rays = [];
  for(let i = 0; i < targets.length; i++){
   const t = targets[i];
   _pt.set(t[0], t[1], t[2]);
   if(spaceObject) _pt.applyMatrix4(_inv);
   const len = Math.hypot(_pt.x - ax, _pt.y - ay, _pt.z - az);
   if(len < 0.25) continue;
   const uMax = Math.min(0.92, Math.max(0.05, 1 - 0.65 / len));
   rays.push({bx: _pt.x, by: _pt.y, bz: _pt.z, uMax, len});
  }
  if(!rays.length){
   restoreAll();
   return;
  }

  for(let i = 0; i < objects.length; i++){
   const it = objects[i];
   let blocked = false;
   for(let r = 0; r < rays.length; r++){
    const ray = rays[r];
    if(obbBlocksSegment(it.cx, it.cy, it.cz, it.hx, it.hy, it.hz, it.cosR, it.sinR, ax, ay, az, ray.bx, ray.by, ray.bz, ray.uMax, it.padXZ, it.padY)){
     blocked = true;
     break;
    }
   }
   it.obj.visible = !blocked;
  }

  for(let i = 0; i < instGroups.length; i++){
   const g = instGroups[i];
   let blocked = false;
   for(let r = 0; r < rays.length; r++){
    const ray = rays[r];
    if(obbBlocksSegment(g.cx, g.cy, g.cz, g.hx, g.hy, g.hz, g.cosR, g.sinR, ax, ay, az, ray.bx, ray.by, ray.bz, ray.uMax, g.padXZ, g.padY)){
     blocked = true;
     break;
    }
   }
   setInstHidden(g, blocked);
  }

  for(let i = 0; i < dynamicChecks.length; i++){
   dynamicChecks[i](ax, ay, az, rays);
  }

  flushBatches();
  return (cx, cy, cz, w, h, d, ry = 0, padXZ = 0.55, padY = 0.3) => {
   const hx = Math.abs(w) * 0.5, hy = Math.abs(h) * 0.5, hz = Math.abs(d) * 0.5;
   const cosR = ry ? Math.cos(ry) : 1, sinR = ry ? Math.sin(ry) : 0;
   for(let r = 0; r < rays.length; r++){
    const ray = rays[r];
    if(obbBlocksSegment(cx, cy, cz, hx, hy, hz, cosR, sinR, ax, ay, az, ray.bx, ray.by, ray.bz, ray.uMax, padXZ, padY)) return true;
   }
   return false;
  };
 }

 return {addObject, addObjectFromBounds, addInstances, addDynamic, update, restoreAll};
}
