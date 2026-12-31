// M2 Drivable Vehicle System (100% deterministic at any time t).
// Supports motorcycle, car, bus, and pickup as first-class JSON-directed actors
// with seat binding, animated wheels, suspension tilt, lights, and cross-scene continuity.
import * as THREE from '../vendor/three.module.js';
import {resolveActorIndex} from './world-state.js';

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};
const colorHex=(x,f)=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x:f;

export const vehicleTypes={
 motorcycle:'Motocicleta / Motor',
 scooter:'Pasola / Scooter urbano',
 bicycle:'Bicicleta urbana',
 car:'Carro / Sedán',
 carroConcho:'Carro concho (chofer + 2 alante + 4 atrás)',
 taxi:'Taxi / Carro público',
 policeCar:'Patrulla policial',
 suv:'Jeepeta / SUV',
 pickup:'Camioneta / Pickup',
 guagua:'Guagua pública / Voladora RD',
 bus:'Autobús / Guagua'
};

// Motorcycle contact coordinates are shared by the actual mesh and the actor IK.
export const motorcycleContactLayout=Object.freeze({saddleY:1.115,seatZ:[-.16,-.88],pegY:[.444,.482],pegZ:[.08,-.64],pegX:[.30,.28],gripY:1.44,gripZ:.49,gripX:.38,gripRadius:.034});
export function motorcycleMountWorld(v,seat,t){
 if(v?.type!=='motorcycle')return null;
 const l=motorcycleContactLayout,i=seat>0?1:0;
 const body=new THREE.Quaternion().setFromEuler(new THREE.Euler(v.pitch||0,0,v.tilt||0));
 const yaw=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),v.yaw);
 const offset=(v.engineOn?Math.sin(t*36)*.008:0)+(v.speed>.05?Math.sin(t*14)*.025:0);
 const point=(x,y,z)=>new THREE.Vector3(x,y,z).applyQuaternion(body).add(new THREE.Vector3(0,offset,0)).applyQuaternion(yaw).add(new THREE.Vector3(v.x,.14,v.z)).toArray();
 return {driver:i===0,yaw:v.yaw,seat:point(0,l.saddleY,l.seatZ[i]),feet:[point(-l.pegX[i],l.pegY[i],l.pegZ[i]),point(l.pegX[i],l.pegY[i],l.pegZ[i])],grips:i===0?[point(-l.gripX,l.gripY,l.gripZ),point(l.gripX,l.gripY,l.gripZ)]:[],radius:l.gripRadius};
}

// Local-space seat offsets (sprite feet anchor at y = 0.15 + seat.y;
// hips sit ~0.68m above feet in sit/ride pose, so seat.y places feet on footpegs/floor
// while hips rest squarely on the saddle/cushion).
export const vehicleSeatLayouts={
 motorcycle:[
  {x:0,y:.14,z:motorcycleContactLayout.seatZ[0],role:'driver',exitX:1.05,exitZ:-.15},
  {x:0,y:.20,z:-.88,role:'passenger',exitX:-1.05,exitZ:-.75}
 ],
 scooter:[
  {x:0,y:.14,z:-.18,role:'driver',exitX:1.0,exitZ:-.1},
  {x:0,y:.18,z:-.78,role:'passenger',exitX:-1.0,exitZ:-.65}
 ],
 bicycle:[
  {x:0,y:.18,z:-.22,role:'driver',exitX:.95,exitZ:-.15}
 ],
 car:[
  {x:-.46,y:.10,z:.15,role:'driver',exitX:-1.38,exitZ:.15},
  {x:.46,y:.10,z:.15,role:'passenger',exitX:1.38,exitZ:.15},
  {x:-.46,y:.10,z:-.72,role:'passenger',exitX:-1.38,exitZ:-.72},
  {x:.46,y:.10,z:-.72,role:'passenger',exitX:1.38,exitZ:-.72}
 ],
 carroConcho:[
  // 1 chofer + 2 pasajeros delante + 4 pasajeros atrás = 7 plazas reales (pies dentro del piso del carro, cabezas bajo techo)
  {x:-.68,y:-.26,z:.38,role:'driver',label:'Chofer',exitX:-1.72,exitZ:.38},
  {x:.02,y:-.26,z:.34,role:'passenger',label:'Delante 1 (centro)',exitX:1.72,exitZ:.34},
  {x:.70,y:-.26,z:.38,role:'passenger',label:'Delante 2 (ventana)',exitX:1.72,exitZ:.38},
  {x:-.80,y:-.20,z:-.74,role:'passenger',label:'Atrás 1 (izq.)',exitX:-1.72,exitZ:-.74},
  {x:-.27,y:-.20,z:-.76,role:'passenger',label:'Atrás 2 (centro-izq.)',exitX:-1.72,exitZ:-.76},
  {x:.27,y:-.20,z:-.76,role:'passenger',label:'Atrás 3 (centro-der.)',exitX:1.72,exitZ:-.76},
  {x:.80,y:-.20,z:-.74,role:'passenger',label:'Atrás 4 (der.)',exitX:1.72,exitZ:-.74}
 ],
 taxi:[
  {x:-.46,y:.10,z:.15,role:'driver',exitX:-1.38,exitZ:.15},
  {x:.46,y:.10,z:.15,role:'passenger',exitX:1.38,exitZ:.15},
  {x:-.46,y:.10,z:-.72,role:'passenger',exitX:-1.38,exitZ:-.72},
  {x:.46,y:.10,z:-.72,role:'passenger',exitX:1.38,exitZ:-.72}
 ],
 policeCar:[
  {x:-.46,y:.10,z:.15,role:'driver',exitX:-1.38,exitZ:.15},
  {x:.46,y:.10,z:.15,role:'passenger',exitX:1.38,exitZ:.15},
  {x:-.46,y:.10,z:-.72,role:'passenger',exitX:-1.38,exitZ:-.72},
  {x:.46,y:.10,z:-.72,role:'passenger',exitX:1.38,exitZ:-.72}
 ],
 suv:[
  {x:-.5,y:.22,z:.28,role:'driver',exitX:-1.46,exitZ:.28},
  {x:.5,y:.22,z:.28,role:'passenger',exitX:1.46,exitZ:.28},
  {x:-.5,y:.22,z:-.74,role:'passenger',exitX:-1.46,exitZ:-.74},
  {x:.5,y:.22,z:-.74,role:'passenger',exitX:1.46,exitZ:-.74}
 ],
 pickup:[
  {x:-.48,y:.22,z:.48,role:'driver',exitX:-1.45,exitZ:.48},
  {x:.48,y:.22,z:.48,role:'passenger',exitX:1.45,exitZ:.48},
  {x:0,y:.34,z:-1.0,role:'passenger',exitX:0,exitZ:-2.2}
 ],
 guagua:[
  // Chofer + cobrador en la puerta lateral + 6 pasajeros distribuidos en filas (cabezas centradas en ventanas panorámicas)
  {x:-.68,y:.02,z:2.28,role:'driver',label:'Chofer',exitX:1.82,exitZ:1.68},
  {x:.82,y:-.06,z:1.62,role:'cobrador',label:'Cobrador (puerta)',exitX:1.82,exitZ:1.62},
  {x:-.68,y:.04,z:.82,role:'passenger',label:'Fila 1 izq.',exitX:1.82,exitZ:1.62},
  {x:.68,y:.04,z:.46,role:'passenger',label:'Fila 1 der.',exitX:1.82,exitZ:1.62},
  {x:-.68,y:.04,z:-.42,role:'passenger',label:'Fila 2 izq.',exitX:1.82,exitZ:1.62},
  {x:.68,y:.04,z:-.72,role:'passenger',label:'Fila 2 der.',exitX:1.82,exitZ:1.62},
  {x:-.68,y:.04,z:-1.75,role:'passenger',label:'Fila 3 izq.',exitX:1.82,exitZ:1.62},
  {x:.68,y:.04,z:-1.75,role:'passenger',label:'Fila 3 der.',exitX:1.82,exitZ:1.62}
 ],
 bus:[
  {x:-.68,y:.02,z:2.28,role:'driver',label:'Chofer',exitX:1.82,exitZ:1.68},
  {x:.82,y:-.06,z:1.62,role:'cobrador',label:'Cobrador (puerta)',exitX:1.82,exitZ:1.62},
  {x:-.68,y:.04,z:.82,role:'passenger',label:'Fila 1 izq.',exitX:1.82,exitZ:1.62},
  {x:.68,y:.04,z:.46,role:'passenger',label:'Fila 1 der.',exitX:1.82,exitZ:1.62},
  {x:-.68,y:.04,z:-.42,role:'passenger',label:'Fila 2 izq.',exitX:1.82,exitZ:1.62},
  {x:.68,y:.04,z:-.72,role:'passenger',label:'Fila 2 der.',exitX:1.82,exitZ:1.62},
  {x:-.68,y:.04,z:-1.75,role:'passenger',label:'Fila 3 izq.',exitX:1.82,exitZ:1.62},
  {x:.68,y:.04,z:-1.75,role:'passenger',label:'Fila 3 der.',exitX:1.82,exitZ:1.62}
 ]
};

const wheelRadii={motorcycle:.48,scooter:.32,bicycle:.46,car:.42,carroConcho:.42,taxi:.42,policeCar:.42,suv:.46,pickup:.46,guagua:.52,bus:.52};

export function normalizeVehicle(raw={},index=0,characters=[]){
 const type=Object.hasOwn(vehicleTypes,raw.type)?raw.type:'motorcycle';
 const id=typeof raw.id==='string'&&raw.id.trim()?raw.id.trim().slice(0,40):'veh_'+(index+1);
 const layout=vehicleSeatLayouts[type];
 const seats=new Array(layout.length).fill(-1);
 const driverRef=raw.driver??raw.rider;
 if(driverRef!==undefined&&driverRef!==null&&driverRef!==-1){
  const idx=resolveActorIndex(characters,driverRef);
  if(idx>=0)seats[0]=idx;
 }
 if(Array.isArray(raw.passengers)){
  raw.passengers.forEach((p,k)=>{
   const idx=resolveActorIndex(characters,p);
   if(idx>=0&&k+1<seats.length)seats[k+1]=idx;
  });
 }
 if(Array.isArray(raw.seats)){
  raw.seats.forEach((s,k)=>{
   if(k<seats.length){
    const idx=resolveActorIndex(characters,s);
    if(idx>=0)seats[k]=idx;
   }
  });
 }
 const defaultColors={
  motorcycle:'#d93b3b',scooter:'#3ca8a8',bicycle:'#e05a3f',car:'#4f7aa6',carroConcho:'#a83232',
  taxi:'#f2c12e',policeCar:'#1f2a38',suv:'#384d63',pickup:'#4a6b54',guagua:'#ebe6da',bus:'#3b78b8'
 };
 return {
  id,
  type,
  label:String(raw.label??vehicleTypes[type]).slice(0,32),
  color:colorHex(raw.color,defaultColors[type]||'#4f7aa6'),
  x:Number.isFinite(+raw.x)?clamp(+raw.x,-24,24):-2.5,
  z:Number.isFinite(+raw.z)?clamp(+raw.z,-4,5):.4,
  yaw:Number.isFinite(+raw.yaw)?+raw.yaw:Math.PI/2,
  lights:raw.lights!==false,
  visible:raw.visible!==false,
  zone:Number.isInteger(raw.zone)?raw.zone:-1,
  space:typeof raw.space==='string'?raw.space:'outside',
  seats
 };
}

export function getSeatWorldPose(v,seatIdx=0){
 const layout=vehicleSeatLayouts[v.type]??vehicleSeatLayouts.motorcycle;
 const s=layout[clamp(seatIdx,0,layout.length-1)];
 const sin=Math.sin(v.yaw), cos=Math.cos(v.yaw);
 return {
  x:v.x+s.x*cos+s.z*sin,
  y:s.y,
  z:v.z-s.x*sin+s.z*cos,
  yaw:v.yaw,
  exitX:v.x+s.exitX*cos+s.exitZ*sin,
  exitZ:v.z-s.exitX*sin+s.exitZ*cos
 };
}

function collectVehicleEvents(project){
 const list=[];
 const pushIf=(ev)=>{
  if(ev&&['vehicleMove','boardVehicle','exitVehicle','vehicleLights'].includes(ev.type))list.push(ev);
 };
 if(Array.isArray(project.events))project.events.forEach(pushIf);
 if(Array.isArray(project.captions)){
  for(const cue of project.captions){
   if(Array.isArray(cue.interactions))cue.interactions.forEach(pushIf);
  }
 }
 list.sort((a,b)=>(a.at-b.at)||(a.end-b.end));
 return list;
}

export function evaluateVehicles(project,t){
 const vehicles=new Map();
 if(Array.isArray(project.vehicles)){
  for(const v of project.vehicles){
   vehicles.set(v.id,{
    ...v,
    seats:[...v.seats],
    speed:0,
    wheelAngle:0,
    tilt:0,
    pitch:0,
    engineOn:false
   });
  }
 }
 const actorVehicle=new Map(); // actorIdx -> {vehicleId, seat}
 const exitedPos=new Map();    // actorIdx -> {x, z, yaw, at}

 // Seed initial seating
 for(const v of vehicles.values()){
  v.seats.forEach((aIdx,sIdx)=>{
   if(aIdx>=0)actorVehicle.set(aIdx,{vehicleId:v.id,seat:sIdx});
  });
 }

 const events=collectVehicleEvents(project);
 for(const ev of events){
  if(ev.at>t)break;
  const v=vehicles.get(ev.vehicleId||ev.objectId);
  if(!v)continue;
  if(ev.type==='vehicleLights'){
   v.lights=ev.lights!==false;
  }else if(ev.type==='boardVehicle'){
   const aIdx=ev.actor;
   if(aIdx>=0){
    // Clear previous seat if any
    const prev=actorVehicle.get(aIdx);
    if(prev){
     const pv=vehicles.get(prev.vehicleId);
     if(pv&&pv.seats[prev.seat]===aIdx)pv.seats[prev.seat]=-1;
    }
    const seat=Number.isInteger(ev.seat)?clamp(ev.seat,0,v.seats.length-1):Math.max(0,v.seats.indexOf(-1));
    v.seats[seat]=aIdx;
    actorVehicle.set(aIdx,{vehicleId:v.id,seat});
    exitedPos.delete(aIdx);
    v.engineOn=true;
   }
  }else if(ev.type==='exitVehicle'){
   const aIdx=ev.actor;
   if(aIdx>=0){
    const sIdx=v.seats.indexOf(aIdx);
    if(sIdx>=0){
     const pose=getSeatWorldPose(v,sIdx);
     v.seats[sIdx]=-1;
     actorVehicle.delete(aIdx);
     exitedPos.set(aIdx,{x:ev.x??pose.exitX,z:ev.z??pose.exitZ,yaw:v.yaw,at:ev.at});
    }
   }
  }else if(ev.type==='vehicleMove'){
   const sx=ev.x!==null&&ev.x!==undefined?ev.x:v.x;
   const sz=ev.z!==null&&ev.z!==undefined?ev.z:v.z;
   const ex=ev.endX!==null&&ev.endX!==undefined?ev.endX:sx;
   const ez=ev.endZ!==null&&ev.endZ!==undefined?ev.endZ:sz;
   const span=Math.max(.05,ev.end-ev.at);
   const rawU=clamp((t-ev.at)/span,0,1);
   const u=smooth(rawU);
   const dx=ex-sx, dz=ez-sz, dist=Math.hypot(dx,dz);
   v.x=sx+dx*u;
   v.z=sz+dz*u;
   if(dist>.02){
    const targetYaw=Math.atan2(dx,dz);
    v.yaw=Number.isFinite(ev.yaw)?ev.yaw:targetYaw;
   }else if(Number.isFinite(ev.yaw)){
    v.yaw=ev.yaw;
   }
   const rad=wheelRadii[v.type]||.36;
   v.wheelAngle+=(dist*u)/rad;
   if(rawU>0&&rawU<1){
    const du=6*rawU*(1-rawU); // derivative of smoothstep
    v.speed=(dist/span)*du;
    v.engineOn=true;
    // Slight lean on acceleration / braking
    const accel=6*(1-2*rawU);
    v.pitch=clamp(-accel*.018,-.08,.08);
    v.tilt=v.type==='motorcycle'?clamp(Math.sin(rawU*Math.PI)*.06*(dx>=0?1:-1),-.14,.14):0;
   }else{
    v.speed=0;v.pitch=0;v.tilt=0;
   }
   if(ev.lights!==null&&ev.lights!==undefined)v.lights=!!ev.lights;
  }
 }

 return {vehicles,actorVehicle,exitedPos};
}

// Build stylized Three.js 3D mesh for a drivable vehicle (local +Z is forward).
export function createVehicleMesh(spec){
 const group=new THREE.Group();
 const bodyGroup=new THREE.Group();
 group.add(bodyGroup);
 const mainMat=new THREE.MeshLambertMaterial({color:spec.color});
 const darkMat=new THREE.MeshLambertMaterial({color:'#232934'});
 const chromeMat=new THREE.MeshLambertMaterial({color:'#c8d4de'});
 const glassMat=new THREE.MeshLambertMaterial({color:'#8cd4e8',transparent:true,opacity:.78});
 const seatMat=new THREE.MeshLambertMaterial({color:'#2d2429'});
 const headMat=new THREE.MeshBasicMaterial({color:'#fff6c2'});
 const tailMat=new THREE.MeshBasicMaterial({color:'#ff3b48'});
 const wheels=[];

 function addWheel(x,y,z,r,w){
  const wg=new THREE.Group();
  wg.position.set(x,y,z);
  const tire=new THREE.Mesh(new THREE.CylinderGeometry(r,r,w,20),darkMat);
  tire.rotation.z=Math.PI/2;wg.add(tire);
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(r*.68,r*.68,w+.015,16),chromeMat);
  rim.rotation.z=Math.PI/2;wg.add(rim);
  const inner=new THREE.Mesh(new THREE.CylinderGeometry(r*.58,r*.58,w+.025,14),darkMat);
  inner.rotation.z=Math.PI/2;wg.add(inner);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(r*.2,r*.2,w+.04,10),chromeMat);
  hub.rotation.z=Math.PI/2;wg.add(hub);
  for(let k=0;k<5;k++){
   const sp=new THREE.Mesh(new THREE.BoxGeometry(w+.03,r*1.16,.035),chromeMat);
   sp.rotation.x=k*Math.PI/5;wg.add(sp);
  }
  group.add(wg);
  wheels.push(wg);
 }

 const lightMeshes=[];
 function addLight(x,y,z,r,isHead){
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,10,8),isHead?headMat:tailMat);
  m.position.set(x,y,z);
  bodyGroup.add(m);
  lightMeshes.push({mesh:m,isHead});
 }
 function makeSignMat(bg,border,title,subtitle='',emissive=false){
  if(typeof document==='undefined')return new THREE.MeshBasicMaterial({color:bg});
  const cv=document.createElement('canvas');cv.width=512;cv.height=128;
  const g=cv.getContext('2d');
  g.fillStyle=bg;g.fillRect(0,0,512,128);
  g.strokeStyle=border;g.lineWidth=8;g.strokeRect(6,6,500,116);
  g.fillStyle='#ffffff';g.textAlign='center';g.textBaseline='middle';
  g.font='bold '+(subtitle?'44':'54')+'px Montserrat,Arial';
  g.fillText(title,256,subtitle?48:64,476);
  if(subtitle){
   g.fillStyle=border;g.font='bold 28px Montserrat,Arial';
   g.fillText(subtitle,256,96,476);
  }
  const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;
  return emissive?new THREE.MeshBasicMaterial({map}):new THREE.MeshLambertMaterial({map});
 }
 const clearGlassMat=new THREE.MeshBasicMaterial({color:'#8cd4e8',transparent:true,opacity:.24,depthWrite:false,side:THREE.DoubleSide});
 const bumperMat=new THREE.MeshLambertMaterial({color:'#2c323b'});
 const amberMat=new THREE.MeshBasicMaterial({color:'#ffaa33'});

 // Headlight cone glow (subtle so it never washes out close-ups)
 const beamMat=new THREE.MeshBasicMaterial({color:'#fff4b8',transparent:true,opacity:.11,depthWrite:false});
 let beam=null;
 let sirenBlue=null, sirenRed=null;

 if(spec.type==='motorcycle'){
  // Authentic Bajaj Boxer / Yamaha RX-115 silhouette proportioned to 2.79m characters
  const blackMat=new THREE.MeshLambertMaterial({color:'#191d24'});
  const finMat=new THREE.MeshLambertMaterial({color:'#8b96a3'});

  // Side profiles interpreted from Jabreu's 2024 Illustrator motorcycle drawings.
  // These are real closed 3D surfaces; the independent contacts remain unchanged.
  function sculptedPart(stations,material,exponent=1){
   const N=24,vertices=[],triangles=[];
   const signedPow=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),e);
   for(const [z,y,rx,ry] of stations)for(let i=0;i<N;i++){const a=i/N*Math.PI*2;vertices.push(rx*signedPow(Math.cos(a),exponent),y+ry*signedPow(Math.sin(a),exponent),z);}
   for(let j=0;j<stations.length-1;j++)for(let i=0;i<N;i++){let a=j*N+i,b=j*N+(i+1)%N,c=b+N,d=a+N;triangles.push(a,b,c,a,c,d);}
   for(let i=1;i<N-1;i++){triangles.push(0,i+1,i);let k=(stations.length-1)*N;triangles.push(k,k+i,k+i+1);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(triangles);g.computeVertexNormals();const m=new THREE.Mesh(g,material);bodyGroup.add(m);return m;
  }
  function pipe(a,b,r1,r2,mat){const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),d=to.clone().sub(from),m=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,d.length(),12),mat);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());m.position.copy(from.add(to).multiplyScalar(.5));bodyGroup.add(m);return m;}
  function wheelGuard(z,angleStart,angleEnd,material){const pos=[],idx=[],N=22,W=8;
   for(let j=0;j<=N;j++){const a=angleStart+(angleEnd-angleStart)*j/N;for(let i=0;i<=W;i++){const u=i/W*2-1,r=.505-.025*u*u;pos.push(u*.125,.46+Math.cos(a)*r,z+Math.sin(a)*r);}}
   for(let j=0;j<N;j++)for(let i=0;i<W;i++){const a=j*(W+1)+i,b=a+W+1;idx.push(a,b,a+1,a+1,b,b+1);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();const mat=material.clone();mat.side=THREE.DoubleSide;const m=new THREE.Mesh(g,mat);bodyGroup.add(m);return m;
  }
  // Slender spoked wheels (front & rear)
  addWheel(0,.46,1.04,.46,.14);
  addWheel(0,.46,-1.0,.46,.16);

  // Tubular frame backbone & downtube
  pipe([0,.94,-.68],[0,1.28,.61],.034,.036,blackMat);
  pipe([0,1.28,.61],[0,.48,.36],.035,.035,blackMat);
  pipe([0,.48,.36],[0,.43,-.28],.035,.035,blackMat);

  // Air-cooled 115/150cc engine block + silver cooling fins + crankcase
  sculptedPart([[-.30,.54,.09,.075],[-.21,.54,.19,.15],[.01,.51,.20,.17],[.23,.52,.15,.13],[.29,.53,.06,.06]],finMat,.65);
  for(const side of [-1,1]){const cover=new THREE.Mesh(new THREE.CylinderGeometry(.115,.115,.045,20),chromeMat);cover.rotation.z=Math.PI/2;cover.position.set(side*.20,.54,.02);bodyGroup.add(cover);}
  const cylBlock=new THREE.Mesh(new THREE.BoxGeometry(.26,.34,.28),blackMat);
  cylBlock.position.set(0,.76,.16);cylBlock.rotation.x=.14;bodyGroup.add(cylBlock);
  for(let f=0;f<4;f++){
   const fin=new THREE.Mesh(new THREE.BoxGeometry(.3,.025,.31),finMat);
   fin.position.set(0,.65+f*.075,.16);fin.rotation.x=.14;bodyGroup.add(fin);
  }
  // Rider & passenger footpegs sticking out both sides
  const pegFront=new THREE.Mesh(new THREE.CylinderGeometry(.024,.024,.66,8),blackMat);
  pegFront.rotation.z=Math.PI/2;pegFront.position.set(0,motorcycleContactLayout.pegY[0]-.024,motorcycleContactLayout.pegZ[0]);bodyGroup.add(pegFront);
  const pegRear=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.62,8),blackMat);
  pegRear.rotation.z=Math.PI/2;pegRear.position.set(0,motorcycleContactLayout.pegY[1]-.022,motorcycleContactLayout.pegZ[1]);bodyGroup.add(pegRear);

  // Iconic Bajaj Boxer / RX-115 contoured fuel tank + racing stripe + cap
  sculptedPart([[-.075,1.105,.055,.055],[-.025,1.15,.135,.10],[.12,1.18,.202,.137],[.28,1.195,.224,.151],[.44,1.20,.213,.145],[.58,1.17,.164,.12],[.66,1.13,.06,.055],[.69,1.12,.012,.014]],mainMat,.72);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.051,.051,.024,16),chromeMat);
  cap.position.set(0,1.35,.30);bodyGroup.add(cap);

  // Side battery cover panels (classic 115 triangle/trapezoid side cover)
  sculptedPart([[-.65,.89,.07,.055],[-.56,.875,.185,.12],[-.33,.81,.21,.15],[-.14,.835,.175,.10],[-.08,.89,.045,.045]],blackMat,.40);
  for(const side of [-1,1]){const sh=new THREE.Shape();sh.moveTo(-.56,.955);sh.quadraticCurveTo(-.50,.97,-.40,.96);sh.lineTo(-.13,.94);sh.lineTo(-.27,.77);sh.quadraticCurveTo(-.40,.79,-.56,.89);sh.closePath();const g=new THREE.ExtrudeGeometry(sh,{depth:.018,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.015,bevelThickness:.015,curveSegments:10});g.rotateY(-Math.PI/2);const m=new THREE.Mesh(g,mainMat);m.position.x=side*.196+(side===1?.018:0);bodyGroup.add(m);}

  // Flat ribbed Bajaj/115 seat + chrome rear grab rail (parrilla)
  const sy=motorcycleContactLayout.saddleY;
  sculptedPart([[-1.12,sy-.015,.16,.07],[-1.05,sy-.05,.198,.07],[-.88,sy-.065,.205,.065],[-.56,sy-.065,.202,.065],[-.16,sy-.065,.188,.065],[-.04,sy-.085,.145,.052],[-.008,sy-.10,.04,.028]],seatMat,.44);
  for(const side of [-1,1]){pipe([side*.19,1.04,-1.05],[side*.21,1.14,-1.33],.023,.023,chromeMat);pipe([side*.21,1.14,-1.33],[side*.14,1.14,-1.44],.023,.023,chromeMat);}
  pipe([-.14,1.14,-1.44],[.14,1.14,-1.44],.023,.023,chromeMat);

  // Twin angled chrome rear shock absorbers
  for(const sx of [-.17,.17]){
   pipe([sx,.46,-1.0],[sx,1.00,-.72],.035,.035,chromeMat);
   pipe([sx,.63,-.91],[sx,.91,-.77],.048,.048,blackMat);
  }

  // Twin chrome front telescopic forks
  for(const sx of [-.12,.12]){
   pipe([sx,.46,1.04],[sx,1.40,.64],.038,.032,chromeMat);
   pipe([sx,.49,1.025],[sx,.94,.835],.057,.052,blackMat);
  }
  pipe([-.15,1.40,.64],[.15,1.40,.64],.044,.044,blackMat);
  pipe([0,1.40,.64],[0,motorcycleContactLayout.gripY,motorcycleContactLayout.gripZ],.045,.034,chromeMat);
  pipe([0,1.04,.56],[0,1.40,.64],.05,.045,blackMat);
  // Curved front & rear mudguards (guardalodos)
  wheelGuard(1.04,-.95,1.13,mainMat);
  wheelGuard(-1.0,-1.18,.82,blackMat);

  // Handlebars, grips, twin gauges & mirrors
  const bars=new THREE.Mesh(new THREE.CylinderGeometry(.026,.026,.88,8),chromeMat);
  bars.position.set(0,motorcycleContactLayout.gripY,motorcycleContactLayout.gripZ);bars.rotation.z=Math.PI/2;bodyGroup.add(bars);
  for(const sx of [-.38,.38]){
   const grip=new THREE.Mesh(new THREE.CylinderGeometry(.034,.034,.18,8),blackMat);
   grip.position.set(sx,motorcycleContactLayout.gripY,motorcycleContactLayout.gripZ);grip.rotation.z=Math.PI/2;bodyGroup.add(grip);
   const stem=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.22,6),blackMat);
   stem.position.set(sx*.75,1.55,motorcycleContactLayout.gripZ+.02);stem.rotation.z=-sx*.45;bodyGroup.add(stem);
   const mirror=new THREE.Mesh(new THREE.BoxGeometry(.12,.08,.03),blackMat);
   mirror.position.set(sx*.88,1.66,motorcycleContactLayout.gripZ+.02);bodyGroup.add(mirror);
  }
  for(const sx of [-.07,.07]){
   const gauge=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.06,10),blackMat);
   gauge.position.set(sx,1.42,motorcycleContactLayout.gripZ+.14);gauge.rotation.x=.55;bodyGroup.add(gauge);
  }

  // Round chrome classic headlight + black bucket + rear tail light
  const lampBucket=new THREE.Mesh(new THREE.CylinderGeometry(.14,.11,.16,14),blackMat);
  lampBucket.rotation.x=Math.PI/2;lampBucket.position.set(0,1.26,.83);bodyGroup.add(lampBucket);
  pipe([-.12,1.25,.705],[0,1.25,.83],.022,.022,blackMat);
  pipe([.12,1.25,.705],[0,1.25,.83],.022,.022,blackMat);
  const lampRim=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.04,14),chromeMat);
  lampRim.rotation.x=Math.PI/2;lampRim.position.set(0,1.26,.91);bodyGroup.add(lampRim);
  addLight(0,1.26,.93,.125,true);
  addLight(0,1.02,-1.28,.08,false);

  // Classic angled chrome exhaust pipe (mofle 115 / Bajaj) on right side
  const header=new THREE.Mesh(new THREE.CylinderGeometry(.038,.042,.58,8),chromeMat);
  header.position.set(.2,.54,.24);header.rotation.x=.78;bodyGroup.add(header);
  const muffler=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,1.18,10),chromeMat);
  muffler.position.set(.23,.52,-.56);muffler.rotation.x=Math.PI/2-.12;bodyGroup.add(muffler);
  const shield=new THREE.Mesh(new THREE.BoxGeometry(.04,.1,.52),blackMat);
  shield.position.set(.28,.54,-.54);shield.rotation.x=-.12;bodyGroup.add(shield);

  beam=new THREE.Mesh(new THREE.ConeGeometry(.72,2.8,12,1,true),beamMat);
  beam.rotation.x=-Math.PI/2;beam.position.set(0,1.16,2.45);bodyGroup.add(beam);
 }else if(spec.type==='scooter'){
  // Pasola / Urban scooter: step-through footboard, front leg shield, compact wheels
  const blackMat=new THREE.MeshLambertMaterial({color:'#1b2028'});
  addWheel(0,.30,.86,.30,.14);
  addWheel(0,.30,-.82,.30,.16);
  const deck=new THREE.Mesh(new THREE.BoxGeometry(.44,.12,1.15),blackMat);
  deck.position.set(0,.36,.04);bodyGroup.add(deck);
  const shield=new THREE.Mesh(new THREE.BoxGeometry(.48,.92,.24),mainMat);
  shield.position.set(0,.82,.66);shield.rotation.x=-.22;bodyGroup.add(shield);
  const rearBody=new THREE.Mesh(new THREE.BoxGeometry(.48,.48,.92),mainMat);
  rearBody.position.set(0,.66,-.52);bodyGroup.add(rearBody);
  const seat=new THREE.Mesh(new THREE.BoxGeometry(.44,.16,.96),seatMat);
  seat.position.set(0,.98,-.48);bodyGroup.add(seat);
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.04,.045,.42,8),mainMat);
  stem.position.set(0,1.26,.54);bodyGroup.add(stem);
  const bars=new THREE.Mesh(new THREE.CylinderGeometry(.024,.024,.78,8),chromeMat);
  bars.rotation.z=Math.PI/2;bars.position.set(0,1.38,.52);bodyGroup.add(bars);
  const muffler=new THREE.Mesh(new THREE.CylinderGeometry(.05,.06,.72,8),blackMat);
  muffler.rotation.x=Math.PI/2;muffler.position.set(.26,.36,-.64);bodyGroup.add(muffler);
  addLight(0,1.26,.72,.11,true);
  addLight(0,.84,-1.0,.08,false);
  beam=new THREE.Mesh(new THREE.ConeGeometry(.62,2.4,12,1,true),beamMat);
  beam.rotation.x=-Math.PI/2;beam.position.set(0,1.18,1.98);bodyGroup.add(beam);
 }else if(spec.type==='bicycle'){
  // Urban bicycle: slender diamond frame, thin spoked wheels, pedals, saddle & handlebars
  const blackMat=new THREE.MeshLambertMaterial({color:'#1d222a'});
  addWheel(0,.44,.88,.44,.065);
  addWheel(0,.44,-.86,.44,.065);
  const topTube=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,1.02,8),mainMat);
  topTube.rotation.x=Math.PI/2;topTube.position.set(0,.96,.08);bodyGroup.add(topTube);
  const downTube=new THREE.Mesh(new THREE.CylinderGeometry(.024,.024,1.05,8),mainMat);
  downTube.rotation.x=.78;downTube.position.set(0,.68,.26);bodyGroup.add(downTube);
  const seatTube=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.78,8),mainMat);
  seatTube.rotation.x=-.24;seatTube.position.set(0,.78,-.28);bodyGroup.add(seatTube);
  const chainStay=new THREE.Mesh(new THREE.CylinderGeometry(.016,.016,.76,6),mainMat);
  chainStay.rotation.x=Math.PI/2;chainStay.position.set(0,.44,-.48);bodyGroup.add(chainStay);
  const fork=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.96,8),mainMat);
  fork.rotation.x=.32;fork.position.set(0,.86,.74);bodyGroup.add(fork);
  const saddle=new THREE.Mesh(new THREE.BoxGeometry(.18,.08,.34),seatMat);
  saddle.position.set(0,1.18,-.36);bodyGroup.add(saddle);
  const bars=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,.72,8),chromeMat);
  bars.rotation.z=Math.PI/2;bars.position.set(0,1.34,.56);bodyGroup.add(bars);
  const pedalAxle=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.36,8),blackMat);
  pedalAxle.rotation.z=Math.PI/2;pedalAxle.position.set(0,.42,-.12);bodyGroup.add(pedalAxle);
  addLight(0,1.22,.68,.06,true);
  addLight(0,.92,-.82,.05,false);
 }else if(spec.type==='carroConcho'){
  // Carro Concho Dominicano (proporcionado a personajes 2.79m: cabina alta y ancha para 1 chofer + 2 alante + 4 atrás = 7 plazas)
  const stripeMat=new THREE.MeshLambertMaterial({color:'#f2c94c'});
  const trimMat=new THREE.MeshLambertMaterial({color:'#1d222a'});
  const interiorMat=new THREE.MeshLambertMaterial({color:'#362d2a'});
  for(const sx of [-1.14,1.14])for(const sz of [-1.36,1.36])addWheel(sx,.40,sz,.40,.26);
  // Chasis inferior, capó delantero y baúl trasero
  const floorPan=new THREE.Mesh(new THREE.BoxGeometry(2.26,.18,4.35),trimMat);
  floorPan.position.set(0,.44,0);bodyGroup.add(floorPan);
  const hood=new THREE.Mesh(new THREE.BoxGeometry(2.26,.64,1.22),mainMat);
  hood.position.set(0,.82,1.56);bodyGroup.add(hood);
  const trunk=new THREE.Mesh(new THREE.BoxGeometry(2.26,.66,.96),mainMat);
  trunk.position.set(0,.84,-1.68);bodyGroup.add(trunk);
  // Puertas laterales bajas (hasta línea de ventana y=1.14) + franja amarilla de concho + manijas cromadas
  for(const sx of [-1.09,1.09]){
   const sideDoor=new THREE.Mesh(new THREE.BoxGeometry(.12,.66,2.32),mainMat);
   sideDoor.position.set(sx,.82,-.12);bodyGroup.add(sideDoor);
   const routeStripe=new THREE.Mesh(new THREE.BoxGeometry(.14,.14,4.24),stripeMat);
   routeStripe.position.set(sx,.80,-.02);bodyGroup.add(routeStripe);
   for(const hz of [.26,-.72]){
    const handle=new THREE.Mesh(new THREE.BoxGeometry(.05,.04,.18),chromeMat);
    handle.position.set(sx*1.05,1.02,hz);bodyGroup.add(handle);
   }
   // Espejos retrovisores laterales
   const mirror=new THREE.Mesh(new THREE.BoxGeometry(.2,.12,.08),trimMat);
   mirror.position.set(sx*1.12,1.22,.78);bodyGroup.add(mirror);
  }
  // Parachoques, parrilla cromada, placa dominicana y escape
  const frontBump=new THREE.Mesh(new THREE.BoxGeometry(2.32,.24,.24),bumperMat);
  frontBump.position.set(0,.54,2.22);bodyGroup.add(frontBump);
  const rearBump=new THREE.Mesh(new THREE.BoxGeometry(2.32,.24,.24),bumperMat);
  rearBump.position.set(0,.54,-2.22);bodyGroup.add(rearBump);
  const grille=new THREE.Mesh(new THREE.BoxGeometry(1.28,.28,.08),trimMat);
  grille.position.set(0,.82,2.18);bodyGroup.add(grille);
  for(let g=0;g<3;g++){
   const bar=new THREE.Mesh(new THREE.BoxGeometry(1.22,.03,.1),chromeMat);
   bar.position.set(0,.74+.08*g,2.20);bodyGroup.add(bar);
  }
  const plateF=new THREE.Mesh(new THREE.PlaneGeometry(.48,.16),makeSignMat('#f2c94c','#1e242c','A-247812'));
  plateF.position.set(0,.54,2.35);bodyGroup.add(plateF);
  const plateR=new THREE.Mesh(new THREE.PlaneGeometry(.48,.16),makeSignMat('#f2c94c','#1e242c','A-247812'));
  plateR.rotation.y=Math.PI;plateR.position.set(0,.56,-2.35);bodyGroup.add(plateR);
  const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.34,8),chromeMat);
  exhaust.rotation.x=Math.PI/2;exhaust.position.set(.68,.42,-2.28);bodyGroup.add(exhaust);
  // Asientos interiores visibles + tablero + volante
  const dash=new THREE.Mesh(new THREE.BoxGeometry(2.08,.36,.44),trimMat);
  dash.position.set(0,1.02,.96);bodyGroup.add(dash);
  const wheel=new THREE.Mesh(new THREE.TorusGeometry(.17,.026,8,16),trimMat);
  wheel.position.set(-.68,1.22,.76);wheel.rotation.x=.32;bodyGroup.add(wheel);
  const frontBench=new THREE.Mesh(new THREE.BoxGeometry(2.06,.18,.56),interiorMat);
  frontBench.position.set(0,.62,.36);bodyGroup.add(frontBench);
  const frontBack=new THREE.Mesh(new THREE.BoxGeometry(2.06,.58,.14),interiorMat);
  frontBack.position.set(0,.96,.04);bodyGroup.add(frontBack);
  const rearBench=new THREE.Mesh(new THREE.BoxGeometry(2.10,.2,.58),interiorMat);
  rearBench.position.set(0,.66,-.74);bodyGroup.add(rearBench);
  const rearBack=new THREE.Mesh(new THREE.BoxGeometry(2.10,.62,.16),interiorMat);
  rearBack.position.set(0,1.02,-1.08);bodyGroup.add(rearBack);
  // Pilares A/B/C y techo alto (y=2.36) para que todas las 7 cabezas queden limpias dentro del carro
  for(const sx of [-1.05,1.05]){
   const pilA=new THREE.Mesh(new THREE.BoxGeometry(.09,1.26,.09),mainMat);
   pilA.position.set(sx,1.74,.88);pilA.rotation.x=-.2;bodyGroup.add(pilA);
   const pilB=new THREE.Mesh(new THREE.BoxGeometry(.08,1.22,.09),trimMat);
   pilB.position.set(sx,1.74,-.06);bodyGroup.add(pilB);
   const pilC=new THREE.Mesh(new THREE.BoxGeometry(.1,1.26,.14),mainMat);
   pilC.position.set(sx,1.74,-1.08);pilC.rotation.x=.2;bodyGroup.add(pilC);
   // Cristales laterales translúcidos
   const sideGlass=new THREE.Mesh(new THREE.PlaneGeometry(1.98,1.16),clearGlassMat);
   sideGlass.rotation.y=Math.PI/2;sideGlass.position.set(sx*1.01,1.74,-.1);bodyGroup.add(sideGlass);
  }
  const roof=new THREE.Mesh(new THREE.BoxGeometry(2.16,.1,1.98),mainMat);
  roof.position.set(0,2.38,-.1);bodyGroup.add(roof);
  const frontGlass=new THREE.Mesh(new THREE.PlaneGeometry(2.04,1.18),clearGlassMat);
  frontGlass.position.set(0,1.74,.9);frontGlass.rotation.x=-.19;bodyGroup.add(frontGlass);
  const rearGlass=new THREE.Mesh(new THREE.PlaneGeometry(2.04,1.18),clearGlassMat);
  rearGlass.position.set(0,1.74,-1.1);rearGlass.rotation.x=.19;bodyGroup.add(rearGlass);
  // Letrero luminoso superior de concho ("CONCHO · RUTA M2")
  const signBase=new THREE.Mesh(new THREE.BoxGeometry(1.06,.26,.34),new THREE.MeshBasicMaterial({color:'#ffe066'}));
  signBase.position.set(0,2.56,.18);bodyGroup.add(signBase);
  const signMat=makeSignMat('#192b3b','#ffd447','CONCHO · M2','RD$35',true);
  const signF=new THREE.Mesh(new THREE.PlaneGeometry(.98,.22),signMat);
  signF.position.set(0,2.56,.355);bodyGroup.add(signF);
  const signB=new THREE.Mesh(new THREE.PlaneGeometry(.98,.22),signMat);
  signB.rotation.y=Math.PI;signB.position.set(0,2.56,.005);bodyGroup.add(signB);
  for(const sx of [-.82,.82]){
   addLight(sx,.82,2.18,.13,true);
   const turn=new THREE.Mesh(new THREE.BoxGeometry(.15,.11,.06),amberMat);
   turn.position.set(sx*1.2,.82,2.17);bodyGroup.add(turn);
   addLight(sx,.82,-2.18,.12,false);
  }
  beam=new THREE.Mesh(new THREE.ConeGeometry(1.08,3.4,14,1,true),beamMat);
  beam.rotation.x=-Math.PI/2;beam.position.set(0,.74,3.82);bodyGroup.add(beam);
 }else if(spec.type==='car'||spec.type==='taxi'||spec.type==='policeCar'){
  for(const sx of [-.84,.84])for(const sz of [-1.05,1.05])addWheel(sx,.36,sz,.36,.24);
  const lower=new THREE.Mesh(new THREE.BoxGeometry(1.72,.58,3.45),mainMat);
  lower.position.set(0,.62,0);bodyGroup.add(lower);
  const cabinMat=spec.type==='policeCar'?new THREE.MeshLambertMaterial({color:'#f4f6fa'}):mainMat;
  const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.48,.58,1.72),cabinMat);
  cabin.position.set(0,1.16,-.12);bodyGroup.add(cabin);
  const wind=new THREE.Mesh(new THREE.BoxGeometry(1.52,.44,1.56),glassMat);
  wind.position.set(0,1.16,-.12);bodyGroup.add(wind);
  if(spec.type==='taxi'){
   // Checkered side trim + glowing TAXI roof sign
   const trim=new THREE.Mesh(new THREE.BoxGeometry(1.76,.1,3.3),new THREE.MeshLambertMaterial({color:'#1c2026'}));
   trim.position.set(0,.64,0);bodyGroup.add(trim);
   const sign=new THREE.Mesh(new THREE.BoxGeometry(.54,.2,.26),new THREE.MeshBasicMaterial({color:'#ffe45e'}));
   sign.position.set(0,1.54,-.08);bodyGroup.add(sign);
  }else if(spec.type==='policeCar'){
   // White doors + flashing blue/red roof siren bar
   const doors=new THREE.Mesh(new THREE.BoxGeometry(1.76,.52,1.55),new THREE.MeshLambertMaterial({color:'#f4f6fa'}));
   doors.position.set(0,.62,-.06);bodyGroup.add(doors);
   const barBase=new THREE.Mesh(new THREE.BoxGeometry(1.06,.08,.24),darkMat);
   barBase.position.set(0,1.49,-.08);bodyGroup.add(barBase);
   sirenBlue=new THREE.Mesh(new THREE.BoxGeometry(.42,.14,.22),new THREE.MeshBasicMaterial({color:'#2994ff'}));
   sirenBlue.position.set(-.28,1.56,-.08);bodyGroup.add(sirenBlue);
   sirenRed=new THREE.Mesh(new THREE.BoxGeometry(.42,.14,.22),new THREE.MeshBasicMaterial({color:'#ff3848'}));
   sirenRed.position.set(.28,1.56,-.08);bodyGroup.add(sirenRed);
  }
  for(const sx of [-.58,.58]){addLight(sx,.68,1.74,.11,true);addLight(sx,.68,-1.74,.1,false);}
  beam=new THREE.Mesh(new THREE.ConeGeometry(.95,3.2,14,1,true),beamMat);
  beam.rotation.x=-Math.PI/2;beam.position.set(0,.62,3.3);bodyGroup.add(beam);
 }else if(spec.type==='suv'){
  // Jeepeta / SUV: tall boxy silhouette, roof rack, rear spare tire
  for(const sx of [-.92,.92])for(const sz of [-1.22,1.22])addWheel(sx,.42,sz,.42,.28);
  const lower=new THREE.Mesh(new THREE.BoxGeometry(1.9,.68,3.9),mainMat);
  lower.position.set(0,.74,0);bodyGroup.add(lower);
  const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.8,.76,2.45),mainMat);
  cabin.position.set(0,1.44,-.38);bodyGroup.add(cabin);
  const wind=new THREE.Mesh(new THREE.BoxGeometry(1.84,.54,2.24),glassMat);
  wind.position.set(0,1.44,-.38);bodyGroup.add(wind);
  for(const rx of [-.76,.76]){
   const rail=new THREE.Mesh(new THREE.BoxGeometry(.07,.07,2.1),darkMat);
   rail.position.set(rx,1.86,-.38);bodyGroup.add(rail);
  }
  const spare=new THREE.Mesh(new THREE.CylinderGeometry(.36,.36,.22,14),darkMat);
  spare.rotation.x=Math.PI/2;spare.position.set(0,.98,-2.04);bodyGroup.add(spare);
  for(const sx of [-.66,.66]){addLight(sx,.8,1.97,.12,true);addLight(sx,.8,-1.97,.11,false);}
  beam=new THREE.Mesh(new THREE.ConeGeometry(1.05,3.4,14,1,true),beamMat);
  beam.rotation.x=-Math.PI/2;beam.position.set(0,.72,3.58);bodyGroup.add(beam);
 }else if(spec.type==='pickup'){
  for(const sx of [-.92,.92])for(const sz of [-1.25,1.25])addWheel(sx,.42,sz,.42,.28);
  const lower=new THREE.Mesh(new THREE.BoxGeometry(1.88,.66,4.0),mainMat);
  lower.position.set(0,.72,0);bodyGroup.add(lower);
  const cab=new THREE.Mesh(new THREE.BoxGeometry(1.74,.74,1.45),mainMat);
  cab.position.set(0,1.38,.45);bodyGroup.add(cab);
  const wind=new THREE.Mesh(new THREE.BoxGeometry(1.78,.54,1.22),glassMat);
  wind.position.set(0,1.38,.45);bodyGroup.add(wind);
  const bed=new THREE.Mesh(new THREE.BoxGeometry(1.66,.35,1.65),darkMat);
  bed.position.set(0,.98,-1.05);bodyGroup.add(bed);
  for(const sx of [-.68,.68]){addLight(sx,.78,2.02,.12,true);addLight(sx,.78,-2.02,.11,false);}
  beam=new THREE.Mesh(new THREE.ConeGeometry(1.05,3.4,14,1,true),beamMat);
  beam.rotation.x=-Math.PI/2;beam.position.set(0,.72,3.65);bodyGroup.add(beam);
 }else{
  // Guagua pública / Voladora RD (y autobús urbano) con cabina panorámica abierta, puerta del cobrador y letrero de ruta
  const isGuagua=spec.type==='guagua';
  const stripeBlue=new THREE.MeshLambertMaterial({color:isGuagua?'#1e5c99':'#f4c95d'});
  const stripeRed=new THREE.MeshLambertMaterial({color:isGuagua?'#c93438':'#2c4a6b'});
  const cabinDark=new THREE.MeshLambertMaterial({color:'#232933'});
  const railYellow=new THREE.MeshLambertMaterial({color:'#f2c53d'});
  const seatBlue=new THREE.MeshLambertMaterial({color:'#2c5578'});
  for(const sx of [-1.12,1.12])for(const sz of [-2.05,2.05])addWheel(sx,.48,sz,.48,.32);
  // Chasis, piso, nariz delantera, pared trasera y faldones laterales (dejando puerta lateral derecha abierta para cobrador)
  const floor=new THREE.Mesh(new THREE.BoxGeometry(2.36,.22,6.25),cabinDark);
  floor.position.set(0,.56,0);bodyGroup.add(floor);
  const frontLower=new THREE.Mesh(new THREE.BoxGeometry(2.36,1.02,.52),mainMat);
  frontLower.position.set(0,1.14,2.88);bodyGroup.add(frontLower);
  const rearLower=new THREE.Mesh(new THREE.BoxGeometry(2.36,1.06,.32),mainMat);
  rearLower.position.set(0,1.16,-2.98);bodyGroup.add(rearLower);
  // Costado izquierdo completo hasta línea de ventana (y=1.66)
  const leftSide=new THREE.Mesh(new THREE.BoxGeometry(.14,1.02,5.96),mainMat);
  leftSide.position.set(-1.12,1.14,-.04);bodyGroup.add(leftSide);
  // Costado derecho dividido para abrir puerta lateral de pasajeros/cobrador (z = +1.15 .. +2.15)
  const rightRear=new THREE.Mesh(new THREE.BoxGeometry(.14,1.02,4.12),mainMat);
  rightRear.position.set(1.12,1.14,-.94);bodyGroup.add(rightRear);
  const rightFront=new THREE.Mesh(new THREE.BoxGeometry(.14,1.02,.96),mainMat);
  rightFront.position.set(1.12,1.14,2.62);bodyGroup.add(rightFront);
  // Escalón y tubo amarillo en la puerta del cobrador
  const step=new THREE.Mesh(new THREE.BoxGeometry(.48,.08,1.02),bumperMat);
  step.position.set(.96,.42,1.62);bodyGroup.add(step);
  const doorPole=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,2.15,8),railYellow);
  doorPole.position.set(1.06,1.64,1.22);bodyGroup.add(doorPole);
  // Franjas dominicanas de ruta (azul y rojo) a lo largo de la guagua
  const stL1=new THREE.Mesh(new THREE.BoxGeometry(.16,.18,6.0),stripeBlue);
  stL1.position.set(-1.13,1.24,-.04);bodyGroup.add(stL1);
  const stL2=new THREE.Mesh(new THREE.BoxGeometry(.16,.1,6.0),stripeRed);
  stL2.position.set(-1.13,1.06,-.04);bodyGroup.add(stL2);
  const stR1=new THREE.Mesh(new THREE.BoxGeometry(.16,.18,4.14),stripeBlue);
  stR1.position.set(1.13,1.24,-.94);bodyGroup.add(stR1);
  const stR2=new THREE.Mesh(new THREE.BoxGeometry(.16,.1,4.14),stripeRed);
  stR2.position.set(1.13,1.06,-.94);bodyGroup.add(stR2);
  const stF=new THREE.Mesh(new THREE.BoxGeometry(2.38,.18,.54),stripeBlue);
  stF.position.set(0,1.24,2.88);bodyGroup.add(stF);
  // Parachoques, parrilla cromada, espejos grandes de guagua y unidad A/C en el techo
  const fBump=new THREE.Mesh(new THREE.BoxGeometry(2.42,.26,.24),bumperMat);
  fBump.position.set(0,.66,3.18);bodyGroup.add(fBump);
  const rBump=new THREE.Mesh(new THREE.BoxGeometry(2.42,.26,.24),bumperMat);
  rBump.position.set(0,.66,-3.18);bodyGroup.add(rBump);
  const grille=new THREE.Mesh(new THREE.BoxGeometry(1.48,.34,.08),cabinDark);
  grille.position.set(0,.98,3.16);bodyGroup.add(grille);
  for(const sx of [-1.26,1.26]){
   const arm=new THREE.Mesh(new THREE.BoxGeometry(.26,.05,.05),cabinDark);
   arm.position.set(sx,2.1,2.78);bodyGroup.add(arm);
   const mir=new THREE.Mesh(new THREE.BoxGeometry(.08,.34,.16),cabinDark);
   mir.position.set(sx*1.08,1.98,2.84);bodyGroup.add(mir);
  }
  // Techo alto (y=3.08), unidad A/C y pilares panorámicos (cabina abierta visible con pasajeros dentro)
  const roof=new THREE.Mesh(new THREE.BoxGeometry(2.36,.16,6.18),mainMat);
  roof.position.set(0,3.08,0);bodyGroup.add(roof);
  const acUnit=new THREE.Mesh(new THREE.BoxGeometry(1.42,.22,1.85),new THREE.MeshLambertMaterial({color:'#dce2e8'}));
  acUnit.position.set(0,3.26,-.2);bodyGroup.add(acUnit);
  for(const pz of [2.84,1.12,-.18,-1.52,-2.95]){
   for(const sx of [-1.12,1.12]){
    const pil=new THREE.Mesh(new THREE.BoxGeometry(.12,1.38,.14),mainMat);
    pil.position.set(sx,2.34,pz);bodyGroup.add(pil);
   }
  }
  // Ventanas panorámicas translúcidas + parabrisas + trasera
  const glassL=new THREE.Mesh(new THREE.PlaneGeometry(5.82,1.28),clearGlassMat);
  glassL.rotation.y=Math.PI/2;glassL.position.set(-1.14,2.34,-.06);bodyGroup.add(glassL);
  const glassR=new THREE.Mesh(new THREE.PlaneGeometry(4.06,1.28),clearGlassMat);
  glassR.rotation.y=Math.PI/2;glassR.position.set(1.14,2.34,-.94);bodyGroup.add(glassR);
  const glassF=new THREE.Mesh(new THREE.PlaneGeometry(2.18,1.24),clearGlassMat);
  glassF.position.set(0,2.32,3.08);bodyGroup.add(glassF);
  const glassB=new THREE.Mesh(new THREE.PlaneGeometry(2.18,1.22),clearGlassMat);
  glassB.position.set(0,2.32,-3.08);bodyGroup.add(glassB);
  // Asientos interiores visibles, tablero, volante y pasamanos amarillo superior
  const dash=new THREE.Mesh(new THREE.BoxGeometry(1.35,.46,.52),cabinDark);
  dash.position.set(-.45,1.24,2.62);bodyGroup.add(dash);
  const swheel=new THREE.Mesh(new THREE.TorusGeometry(.2,.028,8,16),cabinDark);
  swheel.position.set(-.68,1.52,2.45);swheel.rotation.x=.42;bodyGroup.add(swheel);
  const topRail=new THREE.Mesh(new THREE.CylinderGeometry(.028,.028,4.6,8),railYellow);
  topRail.rotation.x=Math.PI/2;topRail.position.set(0,2.82,-.25);bodyGroup.add(topRail);
  for(const sz of [.72,-.52,-1.78]){
   for(const sx of [-.68,.68]){
    const st=new THREE.Mesh(new THREE.BoxGeometry(.72,.16,.58),seatBlue);
    st.position.set(sx,.88,sz);bodyGroup.add(st);
    const bk=new THREE.Mesh(new THREE.BoxGeometry(.72,.64,.12),seatBlue);
    bk.position.set(sx,1.22,sz-.24);bodyGroup.add(bk);
   }
  }
  // Letreros luminosos de ruta (frontal + lateral)
  const routeMat=makeSignMat('#13293d','#f5c542',isGuagua?'EXPRESO M2 · RD$35':'RUTA URBANA M2',isGuagua?'VILLA MELLA · CENTRO':'',true);
  const frontBoard=new THREE.Mesh(new THREE.PlaneGeometry(1.75,.34),routeMat);
  frontBoard.position.set(0,2.92,3.15);bodyGroup.add(frontBoard);
  const sideBoard=new THREE.Mesh(new THREE.PlaneGeometry(1.65,.3),routeMat);
  sideBoard.rotation.y=Math.PI/2;sideBoard.position.set(1.19,2.86,-.1);bodyGroup.add(sideBoard);
  const sideBoardL=new THREE.Mesh(new THREE.PlaneGeometry(1.65,.3),routeMat);
  sideBoardL.rotation.y=-Math.PI/2;sideBoardL.position.set(-1.19,2.86,-.1);bodyGroup.add(sideBoardL);
  // Luces delanteras, traseras y luces de techo ámbar
  for(const sx of [-.82,.82]){addLight(sx,.96,3.16,.14,true);addLight(sx,.96,-3.16,.12,false);}
  for(const sx of [-.88,0,.88]){
   const mk=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),amberMat);
   mk.position.set(sx,3.12,3.1);bodyGroup.add(mk);
  }
  beam=new THREE.Mesh(new THREE.ConeGeometry(1.3,4.0,14,1,true),beamMat);
  beam.rotation.x=-Math.PI/2;beam.position.set(0,.88,5.1);bodyGroup.add(beam);
 }

 return {
  group,
  update(state,t){
   group.visible=state.visible!==false;
   group.position.set(state.x,.14,state.z);
   group.rotation.y=state.yaw;
   const idleVib=state.engineOn?Math.sin(t*36)*.008:0;
   const rideBob=state.speed>.05?Math.sin(t*14)*.025:0;
   bodyGroup.position.y=idleVib+rideBob;
   bodyGroup.rotation.x=state.pitch||0;
   bodyGroup.rotation.z=state.tilt||0;
   for(const w of wheels)w.rotation.x=state.wheelAngle;
   const on=!!state.lights;
   for(const lm of lightMeshes){
    lm.mesh.material.color.set(lm.isHead?(on?'#fff6c2':'#5a6270'):(on?'#ff3b48':'#5a2228'));
   }
   if(sirenBlue&&sirenRed){
    const phase=Math.floor(t*7)%2===0;
    sirenBlue.material.color.set(on?(phase?'#38b6ff':'#133a66'):'#1b3352');
    sirenRed.material.color.set(on?(!phase?'#ff3848':'#66141d'):'#521b22');
   }
   if(beam)beam.visible=on;
  }
 };
}
