import * as THREE from '../vendor/three.module.js';
import catalog from '../assets/decals/catalogo.json' with {type:'json'};

export const decals=catalog.tandas.flatMap(t=>t.iconos.map(({id,archivo})=>({
 id,group:t.tanda,url:new URL('../assets/decals/'+archivo,import.meta.url).href
})));
const index=new Map(decals.map(d=>[d.id,d])), ready=new Map(), pending=new Map();
const finite=Number.isFinite, vector=a=>Array.isArray(a)&&a.length===3&&a.every(finite);
export function validateArt(list,duration,cast){
 if(list===undefined)return [];
 if(!Array.isArray(list)||list.length>120)return ['m2Art requiere una lista de hasta 120 gráficos.'];
 const errors=[],ids=new Set();
 for(const [i,k] of list.entries()){
  const bad=s=>errors.push('m2Art['+i+'] '+s);
  if(!k||typeof k.id!=='string'||!k.id||ids.has(k.id)){bad('id ausente o repetido');continue}
  ids.add(k.id);
  if(!index.has(k.asset))bad('gráfico desconocido');
  if(!finite(k.start)||!finite(k.end)||k.start<0||k.end<=k.start||k.end>duration)bad('intervalo inválido');
  if(!finite(k.width)||k.width<=0||k.width>20)bad('ancho inválido');
  if(k.mode==='wall'){
   if(!vector(k.position)||(k.euler!==undefined&&!vector(k.euler))||
    !(Number.isInteger(k.scope?.zone)||typeof k.scope?.world==='string'))bad('posición, giro o zona inválidos');
  }else if(['shirt','expression'].includes(k.mode)){
   if(!Number.isInteger(k.actor)||!cast[k.actor])bad('actor inexistente');
   if(!finite(k.x??0)||!finite(k.y??0)||k.mode==='shirt'&&k.width>1)bad('ajuste inválido');
  }else bad('destino desconocido');
 }
 return errors;
}
async function load(id){
 if(ready.has(id))return;
 if(!pending.has(id))pending.set(id,(async()=>{
  const img=new Image();
  img.src=index.get(id).url;
  await img.decode();
  const c=document.createElement('canvas');
  c.width=c.height=192;
  const g=c.getContext('2d');
  g.drawImage(img,0,0,192,192);
  ready.set(id,{img,pixels:g.getImageData(0,0,192,192).data});
 })().finally(()=>pending.delete(id)));
 return pending.get(id);
}
export async function prepareArt(project){
 const list=project.metadata?.m2Art;
 if(!list?.length)return;
 const errors=validateArt(list,project.duration,project.characters);
 if(errors.length)throw Error(errors.join(' '));
 await Promise.all([...new Set(list.map(k=>k.asset))].map(load));
}
const active=(k,t)=>t>=k.start&&t<k.end;
const caches=new WeakMap();
export function syncArt(scene,set,list,t,actors,views,camera){
 let cache=caches.get(scene);
 if(!cache&&!list?.length)return;
 if(!cache)caches.set(scene,cache=new Map());
 const shown=new Set();
 for(const k of list??[]){
  if(!active(k,t)||k.mode==='shirt'||!ready.has(k.asset))continue;
  const wall=k.mode==='wall',q=k.scope??{},actor=actors[k.actor]?.sprite;
  if(wall){
   if(q.zone!==undefined&&q.zone!==set.place||q.space!==undefined&&q.space!==set.space||
     q.world!==undefined&&q.world!==set.world&&q.world!==set.customWorld?.id)continue;
  }else if(!views[k.actor]||!actor?.visible)continue;
  const key=JSON.stringify([k.id,k.asset,k.mode]);
  shown.add(key);
  let m=cache.get(key);
  if(!m){
   const map=new THREE.Texture(ready.get(k.asset).img);
   map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;
   const opts={map,transparent:true,alphaTest:.04,depthTest:true,depthWrite:false};
   m=wall?new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({
    ...opts,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
   })):new THREE.Sprite(new THREE.SpriteMaterial(opts));
   m.name='M2_ART_'+k.id;
   cache.set(key,m);scene.add(m);
  }
  if(wall){
   m.position.set(...k.position);
   m.rotation.set(...(k.euler??[0,0,0]).map(v=>v*Math.PI/180));
   m.scale.setScalar(k.width);
  }else{
   const {scale,pose}=views[k.actor];
   const height=({sit:1.85,crouch:1.65,lie:.85,faint:.85})[pose.action]??2.54;
   const head=actors[k.actor].unifiedReport?.jointWorld?.head;
   const anchor=head?new THREE.Vector3(...head):actor.position;
   m.position.set(k.x??0,(head ? .65 : height)+(k.y??0),.12).multiplyScalar(scale)
    .applyQuaternion(camera.quaternion).add(anchor);
   m.scale.setScalar(k.width*scale);
  }
 }
 for(const [key,m] of cache)if(!shown.has(key)){
  scene.remove(m);if(m.isMesh)m.geometry.dispose();
  m.material.map.dispose();m.material.dispose();cache.delete(key);
 }
}

// Synchronous scope isolates actors, secondary split samples and nested renders.
let prints=[];
export function withPrints(list,t,actor,render){
 if(!list?.length)return render();
 const previous=prints;
 prints=list.filter(k=>k.actor===actor&&k.mode==='shirt'&&active(k,t)&&ready.has(k.asset));
 try{return render()}finally{prints=previous}
}
export function paintPrints(mesh,part,buffer,style){
 if(!prints.length)return 0;
 let count=0;
 for(const k of prints)count+=stamp(mesh,part,buffer,k,ready.get(k.asset).pixels,style);
 return count;
}

// Fit to the actual central body panels instead of sleeve span, coat length
// or the actor's total height. Oversized user graphics are gracefully reduced;
// their chosen icon and placement are preserved within a garment-specific area.
export function fitShirtPrint(mesh,k,style={}){
 const torso=mesh.vertices.slice(0,112),ys=torso.map(v=>v.rest.y),bottom=Math.min(...ys),top=Math.max(...ys),height=top-bottom;
 if(mesh.vertices.length<112)return {size:k.width*height,centerX:(k.x??0)*height,centerY:bottom+(.57+(k.y??0))*height,bottom,top,panel:0,collar:false};
 const collar=['polo','shirt','blouse','doctor','coat','trench'].includes(style.outfit);
 const panel=Math.max(2,...torso.slice(32,80).map(v=>Math.abs(v.rest.x)))*2;
 const uniform=['doctor','coat','trench'].includes(style.outfit);
 const maxSize=Math.min(panel*(uniform?.22:collar?.33:.56),height*(uniform?.19:collar?.26:.38));
 const size=Math.max(.001,Math.min(k.width*height,maxSize));
 const xLimit=Math.max(0,panel*.40-size*.5),placement=collar&&Math.abs(k.x??0)<.03?-panel*.19:(k.x??0)*height,centerX=Math.max(-xLimit,Math.min(xLimit,placement));
 const localY=Math.max(.29+size/(2*height),Math.min((collar?.78:.83)-size/(2*height),(collar?.66:.60)+(k.y??0)));
 return {size,centerX,centerY:bottom+localY*height,bottom,top,panel,collar};
}
// Interpolate bind-pose UVs at the same pixel centres as the depth pass.
export function stamp(mesh,{points,tris},{ids,zbuf,w,h,S,x0,y0,data,outline},k,pixels,style){
 let count=0;
 const {size,centerX,centerY,collar}=fitShirtPrint(mesh,k,style);
 const base=typeof style?.color==='string'&&/^#[0-9a-f]{6}$/i.test(style.color)?[1,3,5].map(i=>parseInt(style.color.slice(i,i+2),16)):null;
 const uv=mesh.vertices.map(({rest:r})=>({
  u:.5+(r.x-centerX)/size,
  v:.5+(centerY-r.y)/size,z:r.z
 }));
 for(const [i,j,l] of tris){
  const A=uv[i],B=uv[j],C=uv[l];
  if(Math.max(A.z,B.z,C.z)<=0||Math.max(A.u,B.u,C.u)<0||Math.min(A.u,B.u,C.u)>1||
     Math.max(A.v,B.v,C.v)<0||Math.min(A.v,B.v,C.v)>1)continue;
  const a=points[i],b=points[j],c=points[l];
  const ax=(a.x-x0)*S,ay=(a.y-y0)*S,bx=(b.x-a.x)*S,by=(b.y-a.y)*S,
   cx=(c.x-a.x)*S,cy=(c.y-a.y)*S,det=bx*cy-by*cx;
  if(Math.abs(det)<1e-6)continue;
  const right=Math.min(w,Math.ceil(ax+Math.max(0,bx,cx))),end=Math.min(h,Math.ceil(ay+Math.max(0,by,cy)));
  for(let y=Math.max(0,Math.floor(ay+Math.min(0,by,cy)));y<end;y++)
   for(let x=Math.max(0,Math.floor(ax+Math.min(0,bx,cx)));x<right;x++){
    const p=y*w+x;
    if(ids[p]!==4||outline&&outline.every((v,j)=>data[4*p+j]===v))continue;
    const dx=x+.5-ax,dy=y+.5-ay,s=(dx*cy-dy*cx)/det,t=(bx*dy-by*dx)/det,r=1-s-t;
    if(Math.min(r,s,t)<-1e-6||Math.abs(a.z*r+b.z*s+c.z*t-zbuf[p])>.03||A.z*r+B.z*s+C.z*t<=0)continue;
    const u=Math.floor(192*(A.u*r+B.u*s+C.u*t)),v=Math.floor(192*(A.v*r+B.v*s+C.v*t));
    if(u<0||v<0||u>=192||v>=192)continue;
    const o=4*(v*192+u),alpha=pixels[o+3]/255*(style?(collar?.75:.90):1);
    if(!alpha)continue;
    // Ink inherits the cloth light and a little of its dye: no flat floating sticker.
    const local=base?Math.max(.72,Math.min(1.13,(data[4*p]+data[4*p+1]+data[4*p+2]+3)/(base[0]+base[1]+base[2]+3))):1;
    if(!style){for(let n=0;n<3;n++)data[4*p+n]+=alpha*(pixels[o+n]-data[4*p+n]);count++;continue;}
    const tone=(pixels[o]+pixels[o+1]+pixels[o+2])/3;
    for(let n=0;n<3;n++){const dye=base?.[n]??data[4*p+n],ink=collar?pixels[o+n]*.78+tone*.22:pixels[o+n],pigment=(ink*(collar?.80:.92)+dye*(collar?.20:.08))*local;data[4*p+n]+=alpha*(pigment-data[4*p+n]);}
    count++;
   }
 }
 return count;
}
