import * as THREE from '../vendor/three.module.js';

// Multi-pose 2D crowd atlas: 32 frames x 24 wardrobe variants at 96x168 (3072x4032, safely under 4096x4096).
// Frame ranges:
//   0..7   : walk (normal strolling)
//   8..15  : run (fast sprint)
//   16..19 : panic (fleeing with arms raised, scared face & '!' emote)
//   20..23 : gossip (leaning in, gesturing/whispering & '...' bubble)
//   24..25 : watch (curious spectator pointing or holding phone)
//   26..27 : shock (frozen recoil, hands up & '?!' emote)
//   28..31 : cheer (jumping/waving arms, big smile & sparkles)
const frames=32, variants=24, width=120, height=208, cellW=96, cellH=168;
const ink='#302a3a', shoe='#e8dfca';
const shirts=['#499a91','#c06c55','#e6a64e','#6579ab','#8f729d','#559aba','#c66a7a','#7f995d','#d87a4a','#3e5c76','#a84e68','#5b8e7d'];
const skins=['#ab6446','#cd8960','#854c39','#e4a675','#92553f','#d99b72'];
const cuts=['#352738','#432f35','#583b36','#292638','#605158','#bfc5cf'];

function poseForFrame(col){
 if(col<8)return {pose:'walk',phase:col/8};
 if(col<16)return {pose:'run',phase:(col-8)/8};
 if(col<20)return {pose:'panic',phase:(col-16)/4};
 if(col<24)return {pose:'gossip',phase:(col-20)/4};
 if(col<26)return {pose:'watch',phase:(col-24)/2};
 if(col<28)return {pose:'shock',phase:(col-26)/2};
 return {pose:'cheer',phase:(col-28)/4};
}

// Local artwork faces right in 120x208 coordinates. Each row is one wardrobe, each column a pose/frame.
function drawWalker(c,id,col){
 const {pose,phase}=poseForFrame(col);
 const shirt=shirts[id%shirts.length],skin=skins[id%skins.length],hair=cuts[id%cuts.length];
 const pants=['#3f526d','#524253','#394657','#4a3e4d'][id%4];
 const style=id%12, cap=style===0||style===6, beanie=style===9, hat=style===11;
 const isDress=id%6===4, isSkirt=id%6===1, isSuit=id%8===3, isShorts=id%7===5;
 const beard=style===2||style===8||style===11, bag=id%3===1;
 const cycle=phase*2*Math.PI;
 const isRunning=pose==='run'||pose==='panic';
 const isStanding=pose==='gossip'||pose==='watch'||pose==='shock'||pose==='cheer';
 const lift=pose==='cheer'?10*Math.abs(Math.sin(cycle)):pose==='shock'?-4:isRunning?6*Math.sin(cycle)**2:isStanding?1.5*Math.sin(cycle):3*Math.sin(cycle)**2;
 const lean=pose==='run'?.16:pose==='panic'?.13:pose==='gossip'?.08:pose==='watch'?.04:pose==='shock'?-.09:0;

 const path=(d,colFill,edge=ink,w=2.6)=>{
  const p=new Path2D(d);
  if(colFill){c.fillStyle=colFill;c.fill(p)}
  if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke(p)}
 };
 function dot(x,y,r,colFill,edge=false){
  c.fillStyle=colFill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  if(edge){c.strokeStyle=ink;c.lineWidth=2.4;c.stroke()}
 }
 function limb(a,b,d,w,colStroke){
  for(const [line,size] of [[ink,w+4],[colStroke,w]]){
   c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...d);
   c.lineWidth=size;c.strokeStyle=line;c.stroke();
  }
 }
 function leg(offset){
  let dx=0,up=0,kneeBias=0;
  if(isStanding){
   const spread=pose==='shock'?12:pose==='cheer'?10:7;
   dx=offset?spread:-spread;
   up=pose==='cheer'?Math.max(0,8*Math.sin(cycle)):0;
   kneeBias=pose==='shock'?7:0;
  }else{
   const step=(phase+offset)%1,u=Math.max(0,step*2-1);
   const amp=isRunning?31:23;
   dx=step<.5?amp-4*amp*step:-amp+2*amp*u*u*(3-2*u);
   up=(isRunning?26:16)*Math.sin(Math.PI*u);
  }
  const foot=[54+dx,197-up];
  const legCol=(isDress||isSkirt||isShorts)?skin:(offset?pants:'#343246');
  limb([55,127-lift],[57+dx*.48+up*.88+kneeBias,162-lift-up*.53],foot,13,legCol);
  if(isShorts)limb([55,127-lift],[56+dx*.24,144-lift],[57+dx*.38,154-lift],14,pants);
  c.save();c.translate(...foot);c.rotate(-up*.016);
  path('M-8 -5 H5 Q19 -3 18 6 H-9Z',isSuit?'#2a2634':shoe);
  if(!isSuit)path('M-7 1 H11',null,shirt,3);c.restore();
 }
 function arm(side){
  const shoulder=[56,86];
  let elbow,hand;
  if(pose==='panic'){
   const flail=Math.sin(cycle+side*1.4)*11;
   elbow=[56+side*14,68+flail*.4];
   hand=[60+side*22+flail*.5,40+flail];
  }else if(pose==='cheer'){
   const wave=Math.sin(cycle+side*.9)*9;
   elbow=[56+side*16,66];
   hand=[62+side*20+wave,36+Math.abs(wave)*.4];
  }else if(pose==='shock'){
   const jit=Math.sin(cycle)*2;
   elbow=[58+side*10,96];
   hand=[68+side*8+jit,63+jit];
  }else if(pose==='gossip'){
   if(side<0){
    const g=Math.sin(cycle)*7;
    elbow=[66,97];
    hand=[81+g*.5,72+g];
   }else{
    elbow=[51,105];
    hand=[60,118];
   }
  }else if(pose==='watch'){
   if(side<0){
    const holdingPhone=id%2===0;
    elbow=[68,94];
    hand=holdingPhone?[82,70]:[90,82+Math.sin(cycle)*3];
    limb(shoulder,elbow,hand,9,isSuit?shirt:skin);
    dot(...hand,6,skin,true);
    if(!isSuit)limb(shoulder,[60,89],[64,92],13,shirt);
    if(holdingPhone){
     c.save();c.translate(hand[0]+4,hand[1]-5);c.rotate(-.22);
     path('M-4 -9 H5 V9 H-4Z','#222834',ink,2);
     path('M-2 -6 H3 V5 H-2Z','#7cd8f5',null,0);
     c.restore();
    }
    return;
   }
   elbow=[50,106];hand=[55,123];
  }else if(pose==='run'){
   const swing=-side*28*Math.cos(cycle);
   elbow=[52+swing*.45,104-Math.abs(swing)*.12];
   hand=[66+swing*.9,106-swing*.32];
  }else{
   const swing=-side*21*Math.cos(cycle);
   elbow=[53+swing*.56,108];
   hand=[62+swing,128-Math.abs(swing)*.25];
  }
  limb(shoulder,elbow,hand,9,isSuit?shirt:skin);
  dot(...hand,6,skin,true);
  if(!isSuit){
   const u=.28;
   limb(shoulder,[shoulder[0]+(elbow[0]-shoulder[0])*u,shoulder[1]+(elbow[1]-shoulder[1])*u],
    [shoulder[0]+(elbow[0]-shoulder[0])*.48,shoulder[1]+(elbow[1]-shoulder[1])*.48],13,shirt);
  }
 }

 leg(0);leg(.5);
 c.save();
 c.translate(56,127-lift);c.rotate(lean);c.translate(-56,-127);
 arm(1);
 if(style===1||style===4||style===10)path('M37 32 Q18 52 20 92 Q31 108 56 96 L66 50Z',hair);
 path('M48 60 H67 V84 H48Z',skin);
 if(isDress){
  path('M44 76 Q58 82 67 75 Q81 84 74 105 L86 164 Q56 172 28 164 L39 92 Q39 79 44 76Z',shirt);
 }else{
  if(isSkirt)path('M38 124 H76 L83 160 Q56 168 31 160Z',pants);
  path('M44 76 Q58 82 67 75 Q81 84 74 105 L77 133 Q56 138 35 131 L39 92 Q39 79 44 76Z',shirt);
 }
 if(isSuit)path('M64 78 L72 104 L60 104Z',shoe);
 else if(id%4===2)path('M39 104 L75 104 M38 112 H75',null,shoe,4);
 else if(id%4===3)path('M68 78 L70 131 M44 81 L56 92 68 81',null,shoe,3);
 if(bag){
  path('M41 87 Q20 77 19 99 L18 121 Q21 129 40 125Z','#925941');
  path('M21 108 H37 M33 87 Q57 63 62 92',null,'#e1b578',4);
 }
 arm(-1);
 c.translate(2,0);c.rotate(.008*Math.sin(cycle));
 path('M34 37 Q39 13 67 21 Q87 25 86 47 L92 54 L86 57 Q85 76 62 73 Q34 70 34 37Z',skin);
 if(style!==8)path('M43 64 Q21 56 30 31 C34 12 69 7 85 25 Q97 39 76 39 L65 33 Q61 48 49 53Z',hair);
 if(style===1||style===5)dot(36,23,15,hair,true);
 if(style===5)dot(32,34,5,shirt);
 if(style===2||style===7){
  for(let i=0;i<7;i++)dot(57-25*Math.cos(i*.49),34-16*Math.sin(i*.49),10,hair,true);
  for(let i=0;i<7;i++)dot(57-25*Math.cos(i*.49),34-16*Math.sin(i*.49),9,hair);
 }
 if(cap){
  path('M26 39 Q29 11 56 12 Q79 11 84 32Z',shirt);
  path('M38 36 Q99 24 102 35 L61 40Z',shirt);
  dot(55,12,3,shirt,true);
 }else if(beanie){
  path('M28 38 Q30 8 56 9 Q80 10 83 34Z',shirt);
  path('M26 32 Q56 26 84 32 L82 40 Q56 35 28 40Z',pants);
 }else if(hat){
  path('M18 35 Q56 28 96 35 Q56 41 18 35Z',pants);
  path('M34 34 L38 14 Q56 9 74 14 L78 34Z',shirt);
 }
 if(beard)path('M64 58 Q78 60 88 57 Q86 76 64 74 Q58 68 64 58Z',hair);
 dot(49,54,6,skin,true);
 if(style===1||style===4||style===5||style===10)dot(49,61,3,'#f0be5b');

 // Facial expression per pose
 if(pose==='panic'||pose==='shock'){
  dot(76,49,4.3,'#ffffff',true);
  dot(77,49,2.1,ink);
  path('M70 40 L80 42',null,ink,2.2);
  c.fillStyle='#5c1f2c';c.beginPath();c.ellipse(79,63,4.2,5.6,0,0,Math.PI*2);c.fill();
  c.strokeStyle=ink;c.lineWidth=2;c.stroke();
 }else if(pose==='cheer'){
  dot(76,48,3.2,ink);
  path('M71 42 L80 41',null,ink,2.1);
  path('M74 60 Q80 68 85 60 Z','#ffffff',ink,2);
 }else if(pose==='gossip'){
  dot(76,49,3.1,ink);
  path('M71 43 L80 42',null,ink,2);
  const open=Math.sin(cycle)>0;
  if(open){c.fillStyle='#5c2430';c.beginPath();c.ellipse(80,62,3.4,2.8,0,0,Math.PI*2);c.fill();}
  else path('M76 63 Q80 65 84 62',null,ink,2);
 }else if(pose==='run'){
  dot(76,49,3.2,ink);
  path('M71 42 L80 44',null,ink,2.2);
  path('M76 62 Q80 65 84 62',null,ink,2.2);
 }else{
  dot(76,49,3.1,ink);
  path('M72 43 L79 42 M76 63 Q80 66 84 62',null,ink,2);
 }
 if(style===3||style===6){
  path('M54 48 L70 48 L89 46 Q90 58 77 58 Q70 58 70 48',ink);
  path('M75 51 L81 50',null,'#8ba7b5',2);
 }
 c.restore();

 // Comic reaction emotes above head (drawn upright)
 if(pose==='panic'){
  // Red/gold exclamation + sweat drop
  path('M92 6 L96 6 L95 19 L93 19Z','#ff4d4d',ink,1.8);
  dot(94,24,2.4,'#ff4d4d',true);
  path('M24 22 Q18 30 24 33 Q30 30 24 22Z','#74d4ff',ink,1.6);
 }else if(pose==='shock'){
  path('M86 5 L90 5 L89 18 L87 18Z','#ffd34d',ink,1.8);
  dot(88,23,2.3,'#ffd34d',true);
  path('M96 9 Q104 4 104 12 Q104 16 99 17 L99 19',null,'#ff6363',2.6);
  dot(99,24,2,'#ff6363');
 }else if(pose==='gossip'&&(col===20||col===22)){
  path('M82 6 Q82 1 94 1 H106 Q114 1 114 9 V17 Q114 23 106 23 H95 L88 28 L90 23 H86 Q82 23 82 17Z','#fffdf5',ink,1.8);
  dot(91,12,2.1,ink);dot(98,12,2.1,ink);dot(105,12,2.1,ink);
 }else if(pose==='cheer'&&(col===28||col===30)){
  const sx=col===28?96:26, sy=14;
  path(`M${sx} ${sy-8} L${sx+2.5} ${sy-2.5} L${sx+8} ${sy} L${sx+2.5} ${sy+2.5} L${sx} ${sy+8} L${sx-2.5} ${sy+2.5} L${sx-8} ${sy} L${sx-2.5} ${sy-2.5}Z`,'#ffe159',ink,1.5);
 }
}

function walkSheet(){
 const cv=document.createElement('canvas');cv.width=frames*cellW;cv.height=variants*cellH;
 const c=cv.getContext('2d');c.lineJoin=c.lineCap='round';
 const sx=cellW/width, sy=cellH/height;
 for(let row=0;row<variants;row++)for(let col=0;col<frames;col++){
  c.save();c.translate(col*cellW,row*cellH);c.scale(sx,sy);drawWalker(c,row,col);c.restore();
 }
 const texture=new THREE.CanvasTexture(cv);
 texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;
 texture.minFilter=THREE.LinearFilter;return texture;
}

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,u)=>a+(b-a)*u;
const smooth=u=>u*u*(3-2*u);

export function createCrowd(group,count,random){
 if(!count)return ()=>{};
 const geometry=new THREE.PlaneGeometry(1,1).translate(0,.5,0);
 const tile=new THREE.InstancedBufferAttribute(new Float32Array(count*3),3);
 tile.setUsage(THREE.DynamicDrawUsage);geometry.setAttribute('tile',tile);
 const map=walkSheet();
 const material=new THREE.MeshLambertMaterial({
  map,emissiveMap:map,emissive:'#ffffff',emissiveIntensity:.22,
  alphaTest:.32,alphaToCoverage:true,color:'#e9e6e8'
 });
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec3 tile;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vEmissiveMapUv=vMapUv=vec2(tile.x+mix(uv.x,1.-uv.x,tile.z),tile.y+uv.y)/vec2(${frames}.0,${variants}.0);
  `);
 };
 const mesh=new THREE.InstancedMesh(geometry,material,count);
 const shadows=new THREE.InstancedMesh(new THREE.CircleGeometry(1,14).rotateX(-Math.PI/2),
  new THREE.MeshBasicMaterial({color:'#172431',transparent:true,opacity:.24,depthWrite:false}),count);
 mesh.name='Peatones 2D';
 for(const obj of [mesh,shadows]){
  obj.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  obj.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,-1),22);group.add(obj);
 }
 const length=36;
 // Shuffle complete sets before reuse to distribute the different outfits.
 const wardrobe=Array.from({length:variants},(_,i)=>i);
 for(let j=variants-1;j>0;j--){
  const k=Math.floor(random()*(j+1));
  [wardrobe[j],wardrobe[k]]=[wardrobe[k],wardrobe[j]];
 }
 const people=Array.from({length:count},(_,i)=>{
  const lane=i%2,slots=lane?Math.floor(count/2):Math.ceil(count/2);
  const start=slots===1?length/2+(lane?2:-2):(Math.floor(i/2)+.25+lane*.35+(random()-.5)*.48)*length/slots;
  const jitter=random();
  // Deterministic gossip pair centers spaced along visible sidewalk (-12..12)
  const pairIdx=Math.floor(i/2), pairTotal=Math.max(1,Math.ceil(count/2));
  const gossipCenter=-11+(pairIdx+.5)*(22/pairTotal)+(jitter-.5)*.6;
  const pairSide=i%2===0?-1:1;
  return {
   row:wardrobe[(i+Math.floor(i/variants)*5)%variants],
   speed:lane?-.87:1.08,
   z:lane?-1.41:-.91,
   start,
   size:2.79+(random()-.5)*.26,
   phase:random(),
   jitter,
   gossipCenter,
   pairSide,
   watchSide:i%2===0?-1:1,
   watchRank:Math.floor(i/2)
  };
 });
 const walker=new THREE.Object3D(),shadow=new THREE.Object3D();

 return (t,camera,power=1,state=null)=>{
  material.emissiveIntensity=.145+.16*power;
  let camRightX=1;
  if(camera){
   camera.updateMatrixWorld();
   walker.quaternion.copy(camera.quaternion);
   camRightX=camera.matrixWorld.elements[0];
  }
  const flipSign=camRightX<0?-1:1;
  const mode=state?.mode||'normal';
  const speedMul=clamp(Number.isFinite(state?.speed)?state.speed:1,.2,3);
  const density=clamp(Number.isFinite(state?.density)?state.density:1,0,1);
  const focusX=Number.isFinite(state?.focusX)?state.focusX:0;
  const startT=Number.isFinite(state?.startT)?state.startT:0;
  const dt=Math.max(0,t-startT);
  const activeCount=Math.round(count*density);

  people.forEach((p,i)=>{
   if(i>=activeCount){
    walker.scale.set(0,0,0);walker.updateMatrix();mesh.setMatrixAt(i,walker.matrix);
    shadow.scale.set(0,0,0);shadow.updateMatrix();shadows.setMatrixAt(i,shadow.matrix);
    return;
   }
   const baseTravel=startT*p.speed;
   const xAtStart=THREE.MathUtils.euclideanModulo(p.start+baseTravel,length)-length/2;
   let x, y=.12, z=p.z, frame=0, facing=Math.sign(p.speed)||1, visible=true;

   if(mode==='run'){
    const travel=t*p.speed*2.65*speedMul;
    x=THREE.MathUtils.euclideanModulo(p.start+travel,length)-length/2;
    z=p.z-.22*Math.max(0,1-Math.min(Math.abs(x+8),Math.abs(x-7))/1.25);
    const ph=(p.phase+Math.abs(travel)*height/(108*p.size))%1;
    frame=8+Math.min(7,Math.floor(ph*8));
    facing=Math.sign(p.speed)||1;
   }else if(mode==='panic'||mode==='scatter'){
    const fleeDir=Math.abs(xAtStart-focusX)<.35?p.watchSide:(xAtStart>=focusX?1:-1);
    const fleeSpeed=(2.95+p.jitter*.95)*speedMul;
    const rawX=xAtStart+fleeDir*dt*fleeSpeed;
    if(mode==='scatter'){
     x=rawX;
     if(Math.abs(x)>length/2+1.2)visible=false;
    }else{
     x=THREE.MathUtils.euclideanModulo(rawX+length/2,length)-length/2;
    }
    z=p.z+Math.sin(t*7.5+p.phase*6.28)*.13;
    const ph=(p.phase+dt*fleeSpeed*1.35)%1;
    frame=mode==='scatter'&&p.jitter<.45?(8+Math.min(7,Math.floor(ph*8))):(16+Math.min(3,Math.floor(ph*4)));
    facing=fleeDir;
   }else if(mode==='gossip'){
    const targetX=p.gossipCenter+p.pairSide*.46;
    const targetZ=-1.22+(p.pairSide>0?.07:-.07)+(p.jitter-.5)*.14;
    const settle=smooth(clamp(dt/.75,0,1));
    x=lerp(xAtStart,targetX,settle);
    z=lerp(p.z,targetZ,settle);
    if(settle<.95&&Math.abs(targetX-xAtStart)>.3){
     facing=Math.sign(targetX-xAtStart)||1;
     const ph=(p.phase+dt*1.9)%1;
     frame=Math.min(7,Math.floor(ph*8));
    }else{
     // Face partner; alternate who talks vs listens
     facing=-p.pairSide;
     const turnTaking=Math.sin(t*1.8*speedMul+p.gossipCenter*.7)>(p.pairSide>0?-.15:.15);
     const ph=(p.phase+t*1.65*speedMul)%1;
     frame=turnTaking?(20+Math.min(3,Math.floor(ph*4))):(20+(Math.floor(ph*2)*2+1));
    }
   }else if(mode==='watch'){
    const ringDist=2.15+p.watchRank*.82+p.jitter*.45;
    const targetX=clamp(focusX+p.watchSide*ringDist,-length/2+1,length/2-1);
    const targetZ=-1.38+(p.watchRank%2)*.36+(p.jitter-.5)*.12;
    const settle=smooth(clamp(dt/.85,0,1));
    x=lerp(xAtStart,targetX,settle);
    z=lerp(p.z,targetZ,settle);
    if(settle<.92&&Math.abs(targetX-xAtStart)>.35){
     facing=Math.sign(targetX-xAtStart)||1;
     const ph=(p.phase+dt*2.1)%1;
     frame=Math.min(7,Math.floor(ph*8));
    }else{
     facing=Math.sign(focusX-x)||-p.watchSide;
     const ph=(p.phase+t*1.3*speedMul)%1;
     // 1/3 whisper gossip while watching the scene, 2/3 point or film with phone
     frame=i%3===2?(20+Math.min(3,Math.floor(ph*4))):(24+Math.min(1,Math.floor(ph*2)));
    }
   }else if(mode==='shock'){
    const tremble=Math.sin(t*28+p.phase*12)*.024;
    x=xAtStart+tremble;
    z=p.z;
    facing=Math.sign(focusX-x)||1;
    const ph=(p.phase+t*2.4*speedMul)%1;
    frame=26+Math.min(1,Math.floor(ph*2));
   }else if(mode==='cheer'||mode==='protest'){
    const dense=mode==='protest'?.62:.85;
    const ringDist=(mode==='protest'?1.65:2.05)+p.watchRank*dense+p.jitter*.4;
    const targetX=clamp(focusX+p.watchSide*ringDist,-length/2+1,length/2-1);
    const targetZ=-1.36+(p.watchRank%2)*.34+(p.jitter-.5)*.1;
    const settle=smooth(clamp(dt/.65,0,1));
    x=lerp(xAtStart,targetX,settle);
    z=lerp(p.z,targetZ,settle);
    facing=Math.sign(focusX-x)||-p.watchSide;
    const bounce=Math.abs(Math.sin(t*(mode==='protest'?5.2:6.5)*speedMul+p.phase*6.28));
    y=.12+bounce*(mode==='protest'?.13:.2);
    const ph=(p.phase+t*2.4*speedMul)%1;
    frame=mode==='protest'&&i%3===0?(26+Math.min(1,Math.floor(ph*2))):(28+Math.min(3,Math.floor(ph*4)));
   }else{
    // Normal strolling
    const travel=t*p.speed*speedMul;
    x=THREE.MathUtils.euclideanModulo(p.start+travel,length)-length/2;
    z=p.z-.27*Math.max(0,1-Math.min(Math.abs(x+8),Math.abs(x-7))/1.25);
    const ph=(p.phase+Math.abs(travel)*height/(92*p.size))%1;
    frame=Math.min(7,Math.floor(ph*8));
    facing=Math.sign(p.speed)||1;
   }

   if(visible&&Math.hypot(x-camera.position.x,z-camera.position.z)<1.35)visible=false;
   if(!visible){
    walker.scale.set(0,0,0);walker.updateMatrix();mesh.setMatrixAt(i,walker.matrix);
    shadow.scale.set(0,0,0);shadow.updateMatrix();shadows.setMatrixAt(i,shadow.matrix);
    return;
   }
   tile.setXYZ(i,frame,variants-1-p.row,(facing*flipSign)<0?1:0);
   walker.position.set(x,y,z);walker.scale.set(p.size*width/height,p.size,1);
   walker.updateMatrix();mesh.setMatrixAt(i,walker.matrix);
   const shadowScale=1-Math.min(.32,(y-.12)*1.2);
   shadow.position.set(x,.128,z);shadow.scale.set(p.size*.238*shadowScale,1,p.size*.093*shadowScale);
   shadow.updateMatrix();shadows.setMatrixAt(i,shadow.matrix);
  });
  tile.needsUpdate=mesh.instanceMatrix.needsUpdate=shadows.instanceMatrix.needsUpdate=true;
 };
}
