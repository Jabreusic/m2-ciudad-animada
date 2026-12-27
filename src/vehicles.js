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
 taxi:'Taxi / Carro público',
 policeCar:'Patrulla policial',
 suv:'Jeepeta / SUV',
 pickup:'Camioneta / Pickup',
 bus:'Autobús / Guagua'
};

// Local-space seat offsets (sprite feet anchor at y = 0.15 + seat.y;
// hips sit ~0.68m above feet in sit/ride pose, so seat.y places feet on footpegs/floor
// while hips rest squarely on the saddle/cushion).
export const vehicleSeatLayouts={
 motorcycle:[
  {x:0,y:.14,z:-.22,role:'driver',exitX:1.05,exitZ:-.15},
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
 bus:[
  {x:-.55,y:.36,z:2.1,role:'driver',exitX:1.6,exitZ:2.0},
  {x:.55,y:.36,z:.8,role:'passenger',exitX:1.6,exitZ:.8},
  {x:-.55,y:.36,z:-.4,role:'passenger',exitX:1.6,exitZ:-.4},
  {x:.55,y:.36,z:-1.6,role:'passenger',exitX:1.6,exitZ:-1.6}
 ]
};

const wheelRadii={motorcycle:.48,scooter:.32,bicycle:.46,car:.42,taxi:.42,policeCar:.42,suv:.46,pickup:.46,bus:.52};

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
  motorcycle:'#d93b3b',scooter:'#3ca8a8',bicycle:'#e05a3f',car:'#4f7aa6',
  taxi:'#f2c12e',policeCar:'#1f2a38',suv:'#384d63',pickup:'#4a6b54',bus:'#3b78b8'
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

 // Headlight cone glow (subtle so it never washes out close-ups)
 const beamMat=new THREE.MeshBasicMaterial({color:'#fff4b8',transparent:true,opacity:.11,depthWrite:false});
 let beam=null;
 let sirenBlue=null, sirenRed=null;

 if(spec.type==='motorcycle'){
  // Authentic Bajaj Boxer / Yamaha RX-115 silhouette proportioned to 2.79m characters
  const stripeMat=new THREE.MeshLambertMaterial({color:'#f4f6fa'});
  const blackMat=new THREE.MeshLambertMaterial({color:'#191d24'});
  const finMat=new THREE.MeshLambertMaterial({color:'#8b96a3'});

  // Slender spoked wheels (front & rear)
  addWheel(0,.46,1.04,.46,.14);
  addWheel(0,.46,-1.0,.46,.16);

  // Tubular frame backbone & downtube
  const frameTop=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,1.35,8),blackMat);
  frameTop.rotation.x=Math.PI/2-.08;frameTop.position.set(0,.98,.12);bodyGroup.add(frameTop);
  const frameDown=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,.92,8),blackMat);
  frameDown.rotation.x=.55;frameDown.position.set(0,.78,.56);bodyGroup.add(frameDown);

  // Air-cooled 115/150cc engine block + silver cooling fins + crankcase
  const crank=new THREE.Mesh(new THREE.BoxGeometry(.34,.28,.56),finMat);
  crank.position.set(0,.52,.02);bodyGroup.add(crank);
  const cylBlock=new THREE.Mesh(new THREE.BoxGeometry(.26,.34,.28),blackMat);
  cylBlock.position.set(0,.76,.16);cylBlock.rotation.x=.14;bodyGroup.add(cylBlock);
  for(let f=0;f<4;f++){
   const fin=new THREE.Mesh(new THREE.BoxGeometry(.3,.025,.31),finMat);
   fin.position.set(0,.65+f*.075,.16);fin.rotation.x=.14;bodyGroup.add(fin);
  }
  // Rider & passenger footpegs sticking out both sides
  const pegFront=new THREE.Mesh(new THREE.CylinderGeometry(.024,.024,.66,8),blackMat);
  pegFront.rotation.z=Math.PI/2;pegFront.position.set(0,.42,.08);bodyGroup.add(pegFront);
  const pegRear=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.62,8),blackMat);
  pegRear.rotation.z=Math.PI/2;pegRear.position.set(0,.46,-.64);bodyGroup.add(pegRear);

  // Iconic Bajaj Boxer / RX-115 contoured fuel tank + racing stripe + cap
  const tankMain=new THREE.Mesh(new THREE.BoxGeometry(.42,.3,.72),mainMat);
  tankMain.position.set(0,1.14,.28);tankMain.rotation.x=-.14;bodyGroup.add(tankMain);
  const tankTop=new THREE.Mesh(new THREE.CylinderGeometry(.18,.21,.68,10),mainMat);
  tankTop.rotation.x=Math.PI/2-.14;tankTop.position.set(0,1.22,.28);bodyGroup.add(tankTop);
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(.44,.065,.62),stripeMat);
  stripe.position.set(0,1.14,.28);stripe.rotation.x=-.14;bodyGroup.add(stripe);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.04,10),chromeMat);
  cap.position.set(0,1.34,.34);bodyGroup.add(cap);

  // Side battery cover panels (classic 115 triangle/trapezoid side cover)
  const sideCover=new THREE.Mesh(new THREE.BoxGeometry(.36,.28,.46),blackMat);
  sideCover.position.set(0,.84,-.26);bodyGroup.add(sideCover);
  const badge=new THREE.Mesh(new THREE.BoxGeometry(.38,.07,.24),mainMat);
  badge.position.set(0,.86,-.26);bodyGroup.add(badge);

  // Flat ribbed Bajaj/115 seat + chrome rear grab rail (parrilla)
  const seat=new THREE.Mesh(new THREE.BoxGeometry(.38,.15,1.08),seatMat);
  seat.position.set(0,1.04,-.56);bodyGroup.add(seat);
  const parrilla=new THREE.Mesh(new THREE.BoxGeometry(.34,.04,.34),chromeMat);
  parrilla.position.set(0,1.06,-1.18);bodyGroup.add(parrilla);

  // Twin angled chrome rear shock absorbers
  for(const sx of [-.17,.17]){
   const shock=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,.66,8),chromeMat);
   shock.position.set(sx,.74,-.88);shock.rotation.x=.34;bodyGroup.add(shock);
  }

  // Twin chrome front telescopic forks
  for(const sx of [-.12,.12]){
   const fork=new THREE.Mesh(new THREE.CylinderGeometry(.034,.034,1.08,8),chromeMat);
   fork.position.set(sx,.96,.84);fork.rotation.x=.36;bodyGroup.add(fork);
  }
  // Curved front & rear mudguards (guardalodos)
  const fenderF=new THREE.Mesh(new THREE.BoxGeometry(.2,.06,.56),chromeMat);
  fenderF.position.set(0,.95,1.02);fenderF.rotation.x=.12;bodyGroup.add(fenderF);
  const fenderR=new THREE.Mesh(new THREE.BoxGeometry(.22,.06,.52),chromeMat);
  fenderR.position.set(0,.92,-1.14);fenderR.rotation.x=-.42;bodyGroup.add(fenderR);

  // Handlebars, grips, twin gauges & mirrors
  const bars=new THREE.Mesh(new THREE.CylinderGeometry(.026,.026,.88,8),chromeMat);
  bars.position.set(0,1.44,.6);bars.rotation.z=Math.PI/2;bodyGroup.add(bars);
  for(const sx of [-.38,.38]){
   const grip=new THREE.Mesh(new THREE.CylinderGeometry(.034,.034,.18,8),blackMat);
   grip.position.set(sx,1.44,.6);grip.rotation.z=Math.PI/2;bodyGroup.add(grip);
   const stem=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.22,6),blackMat);
   stem.position.set(sx*.75,1.55,.62);stem.rotation.z=-sx*.45;bodyGroup.add(stem);
   const mirror=new THREE.Mesh(new THREE.BoxGeometry(.12,.08,.03),blackMat);
   mirror.position.set(sx*.88,1.66,.62);bodyGroup.add(mirror);
  }
  for(const sx of [-.07,.07]){
   const gauge=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.06,10),blackMat);
   gauge.position.set(sx,1.42,.74);gauge.rotation.x=.55;bodyGroup.add(gauge);
  }

  // Round chrome classic headlight + black bucket + rear tail light
  const lampBucket=new THREE.Mesh(new THREE.CylinderGeometry(.14,.11,.16,14),blackMat);
  lampBucket.rotation.x=Math.PI/2;lampBucket.position.set(0,1.26,.94);bodyGroup.add(lampBucket);
  const lampRim=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.04,14),chromeMat);
  lampRim.rotation.x=Math.PI/2;lampRim.position.set(0,1.26,1.02);bodyGroup.add(lampRim);
  addLight(0,1.26,1.04,.125,true);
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
  // Bus / Guagua
  for(const sx of [-1.05,1.05])for(const sz of [-1.95,1.95])addWheel(sx,.48,sz,.48,.32);
  const body=new THREE.Mesh(new THREE.BoxGeometry(2.18,2.15,5.8),mainMat);
  body.position.set(0,1.56,0);bodyGroup.add(body);
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(2.22,.28,5.84),new THREE.MeshLambertMaterial({color:'#f4c95d'}));
  stripe.position.set(0,1.02,0);bodyGroup.add(stripe);
  const glass=new THREE.Mesh(new THREE.BoxGeometry(2.22,.82,5.3),glassMat);
  glass.position.set(0,1.92,.05);bodyGroup.add(glass);
  for(const sx of [-.76,.76]){addLight(sx,.82,2.92,.14,true);addLight(sx,.82,-2.92,.12,false);}
  beam=new THREE.Mesh(new THREE.ConeGeometry(1.25,3.8,14,1,true),beamMat);
  beam.rotation.x=-Math.PI/2;beam.position.set(0,.76,4.75);bodyGroup.add(beam);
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
