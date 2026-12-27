import * as THREE from '../vendor/three.module.js';

const frames=16, variants=24, width=120, height=208;
const ink='#302a3a', shoe='#e8dfca';
const shirts=['#499a91','#c06c55','#e6a64e','#6579ab','#8f729d','#559aba','#c66a7a','#7f995d','#d87a4a','#3e5c76','#a84e68','#5b8e7d'];
const skins=['#ab6446','#cd8960','#854c39','#e4a675','#92553f','#d99b72'];
const cuts=['#352738','#432f35','#583b36','#292638','#605158','#bfc5cf'];

// Local artwork faces right. Each row is one wardrobe, each column a step.
function drawWalker(c,id,frame){
 const shirt=shirts[id%shirts.length],skin=skins[id%skins.length],hair=cuts[id%cuts.length];
 const pants=['#3f526d','#524253','#394657','#4a3e4d'][id%4];
 const style=id%12, cap=style===0||style===6, beanie=style===9, hat=style===11;
 const isDress=id%6===4, isSkirt=id%6===1, isSuit=id%8===3, isShorts=id%7===5;
 const beard=style===2||style===8||style===11, bag=id%3===1;
 const phase=frame/frames,cycle=phase*2*Math.PI, lift=3*Math.sin(cycle)**2;
 const path=(d,col,edge=ink,w=2.6)=>{
  const p=new Path2D(d);
  if(col){c.fillStyle=col;c.fill(p)}
  if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke(p)}
 };
 function dot(x,y,r,col,edge=false){
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  if(edge){c.strokeStyle=ink;c.lineWidth=2.4;c.stroke()}
 }
 function limb(a,b,d,w,col){
  for(const [line,size] of [[ink,w+4],[col,w]]){
   c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...d);
   c.lineWidth=size;c.strokeStyle=line;c.stroke();
  }
 }
 function leg(offset){
  const step=(phase+offset)%1,u=Math.max(0,step*2-1);
  const dx=step<.5?23-92*step:-23+46*u*u*(3-2*u);
  const up=16*Math.sin(Math.PI*u);
  const foot=[54+dx,197-up];
  const legCol=(isDress||isSkirt||isShorts)?skin:(offset?pants:'#343246');
  limb([55,127-lift],[57+dx*.48+up*.88,162-lift-up*.53],foot,13,legCol);
  if(isShorts)limb([55,127-lift],[56+dx*.24,144-lift],[57+dx*.38,154-lift],14,pants);
  c.save();c.translate(...foot);c.rotate(-up*.016);
  path('M-8 -5 H5 Q19 -3 18 6 H-9Z',isSuit?'#2a2634':shoe);
  if(!isSuit)path('M-7 1 H11',null,shirt,3);c.restore();
 }
 function arm(side){
  const swing=-side*21*Math.cos(cycle);
  const hand=[62+swing,128-Math.abs(swing)*.25];
  limb([56,86],[53+swing*.56,108],hand,9,isSuit?shirt:skin);
  dot(...hand,6,skin,true);
  if(!isSuit)limb([56,86],[55+swing*.21,93],[54+swing*.33,99],13,shirt);
 }
 leg(0);leg(.5);
 c.save();c.translate(0,-lift);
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
 dot(76,49,3.1,ink);
 path('M72 43 L79 42 M76 63 Q80 66 84 62',null,ink,2);
 if(style===3||style===6){
  path('M54 48 L70 48 L89 46 Q90 58 77 58 Q70 58 70 48',ink);
  path('M75 51 L81 50',null,'#8ba7b5',2);
 }
 c.restore();
}

function walkSheet(){
 const cv=document.createElement('canvas');cv.width=frames*width;cv.height=variants*height;
 const c=cv.getContext('2d');c.lineJoin=c.lineCap='round';
 for(let row=0;row<variants;row++)for(let col=0;col<frames;col++){
  c.save();c.translate(col*width,row*height);drawWalker(c,row,col);c.restore();
 }
 const texture=new THREE.CanvasTexture(cv);
 texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;
 texture.minFilter=THREE.LinearFilter;return texture;
}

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
  obj.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1,-1),20);group.add(obj);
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
  return {row:wardrobe[(i+Math.floor(i/variants)*5)%variants],speed:lane?-.87:1.08,z:lane?-1.41:-.91,
   start:slots===1?length/2+(lane?2:-2):(Math.floor(i/2)+.25+lane*.35+(random()-.5)*.48)*length/slots,
   size:2.79+(random()-.5)*.26,phase:random()};
 });
 const walker=new THREE.Object3D(),shadow=new THREE.Object3D();
 return (t,camera,power=1)=>{
  material.emissiveIntensity=.145+.16*power;
  let camRightX=1;
  if(camera){
   camera.updateMatrixWorld();
   walker.quaternion.copy(camera.quaternion);
   camRightX=camera.matrixWorld.elements[0];
  }
  const flipSign=camRightX<0?-1:1;
  people.forEach((p,i)=>{
   const travel=t*p.speed;
   const x=THREE.MathUtils.euclideanModulo(p.start+travel,length)-length/2;
   const z=p.z-.27*Math.max(0,1-Math.min(Math.abs(x+8),Math.abs(x-7))/1.25);
   const phase=(p.phase+Math.abs(travel)*height/(92*p.size))%1;
   const frame=Math.min(frames-1,Math.floor(phase*frames));
   tile.setXYZ(i,frame,variants-1-p.row,(p.speed*flipSign)<0?1:0);
   walker.position.set(x,.12,z);walker.scale.set(p.size*width/height,p.size,1);
   walker.updateMatrix();mesh.setMatrixAt(i,walker.matrix);
   shadow.position.set(x,.128,z);shadow.scale.set(p.size*.238,1,p.size*.093);
   shadow.updateMatrix();shadows.setMatrixAt(i,shadow.matrix);
  });
  tile.needsUpdate=mesh.instanceMatrix.needsUpdate=shadows.instanceMatrix.needsUpdate=true;
 };
}


