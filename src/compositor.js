/* M2 Cinematic Compositor v1. Deterministic timeline, world decals, graphics, split-screen. */
import * as THREE from '../vendor/three.module.js';
import {applyBlur} from './vfx.js';
import {screenRoles,safeModes,screenRole,layoutScreenText,drawScreenText,drawScreenHeaders,subtitleLayout,drawSubtitle,subtitleOpacity} from './screen-graphics.js';

export const compositorCapabilities = Object.freeze({
 version:1, path:'metadata.m2Compositor', textModes:['screen','wall','floor'],
 animations:['none','fade','slideUp','slideLeft','pop','typewriter','wipe','countUp'],
 screenRoles,safeModes,alignments:['left','center','right'],screenSafeByDefault:true,
 effects:['blur','flash','vignette','letterbox','glow'], splits:['vertical','horizontal','pip'], splitFit:['cover','contain'],
 keyframes:['x','y','scale','opacity','rotation','blur','intensity'],
 timeUnit:'seconds, global timeline; keyframes.at relative to clip start',
 worldCoordinates:'meters, Euler rotation degrees; scope by zone/space/world',
 limits:{texts:64,effects:48,splits:16,keyframes:32}, splitSource:'sample at t+offset; secondary audio not mixed'
});
const CAP=compositorCapabilities;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const finite=Number.isFinite;
const lerp=(a,b,u)=>a+(b-a)*u;
const smooth=u=>u*u*u*(10+u*(-15+6*u));
const defaults={x:.5,y:.22,scale:1,opacity:1,rotation:0,blur:0,intensity:1};
const bounds={x:[0,1],y:[0,1],scale:[.05,5],opacity:[0,1],rotation:[-360,360],blur:[0,10],intensity:[0,1]};
const colorOK=v=>typeof v==='string'&&/^#[\da-f]{6}$/i.test(v);
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const vec3=v=>Array.isArray(v)&&v.length===3&&v.every(n=>finite(n)&&Math.abs(n)<=500);
const fonts=['Arial','Montserrat','Impact','Georgia','monospace','sans-serif'];
const inRange=(n,min,max)=>finite(n)&&n>=min&&n<=max;

export function validateCompositor(c,duration){
 if(c===undefined)return [];
 const errors=[];const bad=s=>errors.push('M2 Compositor: '+s);
 if(!isObj(c)){bad('metadata.m2Compositor debe ser un objeto.');return errors;}
 if(c.version!==undefined&&c.version!==1)bad('version debe ser 1.');
 for(const key of Object.keys(c))if(!['version','texts','effects','splits'].includes(key))bad('campo desconocido: '+key);
 const ids=new Set();
 for(const [list,max] of Object.entries(CAP.limits)){
  if(list==='keyframes')continue;
  if(c[list]===undefined)continue;
  if(!Array.isArray(c[list])||c[list].length>max){bad(list+' debe ser una lista de máximo '+max+'.');continue;}
  c[list].forEach((k,i)=>{
   const n=list+'['+i+']';
   if(!isObj(k)){bad(n+' inválido.');return;}
   if(typeof k.id!=='string'||!k.id||ids.has(k.id))bad(n+' id faltante o duplicado.');else ids.add(k.id);
   if(!inRange(k.start,0,duration)||!inRange(k.end,0,duration)||k.end<=k.start){bad(n+' intervalo inválido.');return;}
   for(const prop of ['intro','outro'])if(k[prop]!==undefined&&!inRange(k[prop],0,k.end-k.start))bad(n+' '+prop+' fuera del intervalo.');
   if((k.intro??0)+(k.outro??0)>k.end-k.start)bad(n+' entrada y salida se solapan.');
   if(k.animation!==undefined&&!CAP.animations.includes(k.animation))bad(n+' animación no soportada.');
   if(k.keyframes!==undefined){
    if(!Array.isArray(k.keyframes)||k.keyframes.length>CAP.limits.keyframes)bad(n+' keyframes inválidos.');
    else {let prev=-1;for(const f of k.keyframes){if(!isObj(f)||!inRange(f.at,0,k.end-k.start)||f.at<=prev){bad(n+' keyframes no ordenados o fuera de rango.');break;}prev=f.at;for(const [p,v] of Object.entries(f)){if(p==='at')continue;if(!bounds[p]||!inRange(v,...bounds[p]))bad(n+' propiedad animada inválida: '+p);}}}
   }
   for(const [p,lim] of Object.entries(bounds))if(k[p]!==undefined&&!inRange(k[p],...lim))bad(n+' '+p+' inválido.');
   if(list==='texts'){
    if(!CAP.textModes.includes(k.mode))bad(n+' mode inválido.');
    if(typeof k.text!=='string'||k.text.length<1||k.text.length>240)bad(n+' text requiere 1–240 caracteres.');
    if(k.font!==undefined&&!fonts.includes(k.font))bad(n+' fuente no soportada.');
    for(const p of ['color','stroke','background','shadow','accent'])if(k[p]!==undefined&&k[p]!==null&&!colorOK(k[p]))bad(n+' '+p+' debe ser #RRGGBB.');
    if(k.size!==undefined&&!inRange(k.size,12,220))bad(n+' size fuera de rango.');
    if(k.maxWidth!==undefined&&!inRange(k.maxWidth,.15,1))bad(n+' maxWidth inválido.');
    if(k.role!==undefined&&!CAP.screenRoles.includes(k.role))bad(n+' role no soportado.');
    if(k.safeArea!==undefined&&!CAP.safeModes.includes(k.safeArea))bad(n+' safeArea no soportada.');
    if(k.align!==undefined&&!CAP.alignments.includes(k.align))bad(n+' align no soportado.');
    if(k.animation==='countUp'&&k.from!==undefined&&!inRange(k.from,0,1000000000))bad(n+' countUp from inválido.');
    if(k.animation==='countUp'&&!inRange(k.to,0,1000000000))bad(n+' countUp necesita to válido.');
    if(k.mode!=='screen'){
     if(k.role!==undefined||k.safeArea!==undefined||k.align!==undefined||k.accent!==undefined)bad(n+' opciones de pantalla requieren mode screen.');
     if(!vec3(k.position)||!inRange(k.width,.1,20)||!isObj(k.scope))bad(n+' world requiere position, width y scope.');
     if(k.euler!==undefined&&!vec3(k.euler))bad(n+' euler inválido.');
     if(!k.scope||(!Number.isInteger(k.scope.zone)&&typeof k.scope.world!=='string'))bad(n+' scope requiere zona o mundo.');
     if(k.scope?.space!==undefined&&typeof k.scope.space!=='string')bad(n+' space inválido.');
     if(k.animation!==undefined&&!['none','fade','pop'].includes(k.animation))bad(n+' animación espacial soporta none/fade/pop.');
     for(const f of (Array.isArray(k.keyframes)?k.keyframes:[]))if(isObj(f)&&Object.keys(f).some(p=>!['at','scale','opacity'].includes(p)))bad(n+' keyframes espaciales solo scale/opacity.');
    }
   }else if(list==='effects'){
    if(!CAP.effects.includes(k.kind))bad(n+' kind inválido.');
    for(const f of (Array.isArray(k.keyframes)?k.keyframes:[]))if(isObj(f)&&Object.keys(f).some(p=>!['at','intensity'].includes(p)))bad(n+' keyframes de efectos solo intensity.');
    if(k.kind==='blur'&&k.mode!==undefined&&!['soft','motion','radial','depth'].includes(k.mode))bad(n+' blur mode inválido.');
    if(k.color!==undefined&&!colorOK(k.color))bad(n+' color inválido.');
   }else{
    if(k.fit!==undefined&&!CAP.splitFit.includes(k.fit))bad(n+' fit inválido.');
    if(k.keyframes!==undefined||k.animation!==undefined||k.intro!==undefined||k.outro!==undefined)bad(n+' divisiones v1 son cortes de montaje.');
    if(!CAP.splits.includes(k.layout)||!finite(k.offset)||k.start+k.offset<0||k.end+k.offset>duration+1e-6)bad(n+' layout/offset inválido o fuente fuera del proyecto.');
   }
  });
 }
 const splits=Array.isArray(c.splits)?c.splits.filter(isObj):[];
 for(let i=0;i<splits.length;i++)for(let j=i+1;j<splits.length;j++)if(splits[i].start<splits[j].end&&splits[j].start<splits[i].end)bad('splits se solapan.');
 return errors;
}

export function sampleClip(k,t){
 if(!k||t<k.start||t>=k.end)return null;
 const local=t-k.start,d=k.end-k.start,entry=k.intro??Math.min(.35,d/3),exit=k.outro??Math.min(.25,d/3);
 const a=entry?clamp(local/entry):1,b=exit?clamp((d-local)/exit):1;
 const u=smooth(a),v=smooth(b);
 const role=screenRole(k),baseDefaults={...defaults,...(k.mode==='screen'?{x:role.x,y:role.y}:{})};
 const s={...baseDefaults,progress:clamp(local/d),entry:a,exit:b};
 for(const p of Object.keys(defaults)){
  const start=finite(k[p])?k[p]:baseDefaults[p];
  const keys=(k.keyframes??[]).filter(f=>finite(f[p])).map(f=>({at:f.at,val:f[p]}));
  if(!keys.length){s[p]=start;continue;}
  const pts=keys[0].at>0?[{at:0,val:start},...keys]:keys;
  let j=0;while(j<pts.length-1&&local>pts[j+1].at)j++;
  const l=pts[j],r=pts[Math.min(j+1,pts.length-1)];
  s[p]=r.at===l.at?l.val:lerp(l.val,r.val,smooth(clamp((local-l.at)/(r.at-l.at))));
 }
 // Reserve the settled anchor and full-size reference before animation;
 // line breaks no longer change as glyphs or scale appear.
 s.anchorX=s.x;s.anchorY=s.y;
 s.layoutScale=Math.max(k.scale??1,...(k.keyframes??[]).map(f=>finite(f.scale)?f.scale:0))*(k.animation==='pop'?1.10:1);
 s.layoutBlur=Math.max(k.blur??0,...(k.keyframes??[]).map(f=>finite(f.blur)?f.blur:0));
 if(k.animation!=='none'&&k.animation!=='typewriter'&&k.animation!=='wipe')s.opacity*=u*v;
 if(k.animation==='slideUp')s.y+=(1-u)*.065-(1-v)*.045;
 if(k.animation==='slideLeft')s.x+=(1-u)*.115-(1-v)*.07;
 if(k.animation==='pop')s.scale*=(.80+.20*u+.105*16*a*a*(1-a)*(1-a))*(.94+.06*v);
 s.layoutText=k.text;
 if(k.animation==='typewriter')s.text=Array.from(k.text).slice(0,Math.floor(Array.from(k.text).length*a+1e-7)).join('');
 else if(k.animation==='countUp'){
  const value=Math.round((k.from??0)+((k.to??0)-(k.from??0))*u);
  s.text=k.text.replace('{value}',value.toLocaleString('es-DO'));
  const ref=Math.max(k.from??0,k.to??0).toLocaleString('es-DO').replace(/\d/g,'8');
  s.layoutText=k.text.replace('{value}',ref);
 }else s.text=k.text;
 if(k.animation==='wipe')s.reveal=u;
 if(k.animation==='typewriter'||k.animation==='wipe')s.opacity*=v*smooth(clamp(a/.10));
 s.intensity*=u*v;
 return s;
}

function wrapLines(g,text,max){
 const lines=[];
 for(const raw of String(text).split('\n')){
  let line='';
  for(const word of raw.split(/\s+/)){let q=line?line+' '+word:word;if(line&&g.measureText(q).width>max){lines.push(line);q=word;}line=q;}
  lines.push(line);
 }
 return lines.slice(0,8);
}
function drawText(g,w,h,k,s){
 if(!s||!s.opacity||!s.text)return;
 const ref=Math.min(w,h)/1080,size=(k.size??72)*ref,lineH=size*1.13,max=w*(k.maxWidth??.88);
 g.save();g.globalAlpha=clamp(s.opacity);g.translate(w*s.x,h*s.y);g.rotate(s.rotation*Math.PI/180);g.scale(s.scale,s.scale);
 g.font='900 '+size+'px '+(k.font??'Montserrat')+',Arial';g.textAlign='center';g.textBaseline='middle';
 const lines=wrapLines(g,s.text,max/s.scale),height=lines.length*lineH;
 const width=Math.min(max/s.scale,Math.max(...lines.map(l=>g.measureText(l).width)));
 if(s.reveal!==undefined){g.beginPath();g.rect(-width/2-size*.3,-height/2-size*.5,(width+size*.6)*s.reveal,height+size);g.clip();}
 if(k.background){g.fillStyle=k.background;g.globalAlpha*=.88;g.fillRect(-width/2-size*.25,-height/2-size*.2,width+size*.5,height+size*.4);g.globalAlpha=clamp(s.opacity);}
 if(k.shadow){g.shadowColor=k.shadow;g.shadowBlur=12*ref;g.shadowOffsetY=4*ref;}
 if(s.blur>0)g.filter='blur('+s.blur*ref+'px)';
 g.fillStyle=k.color??'#ffffff';
 if(k.stroke){g.lineWidth=Math.max(1,size*.05);g.strokeStyle=k.stroke;g.lineJoin='round';}
 lines.forEach((l,i)=>{const y=(i-(lines.length-1)/2)*lineH;if(k.stroke)g.strokeText(l,0,y,max/s.scale);g.fillText(l,0,y,max/s.scale);});
 g.restore();
}
const buffers=new WeakMap(),worlds=new WeakMap();
function buffer(ctx,key){let b=buffers.get(ctx);if(!b){b={};buffers.set(ctx,b);}let c=b[key];if(!c){c=document.createElement('canvas');b[key]=c;}if(c.width!==ctx.canvas.width||c.height!==ctx.canvas.height){c.width=ctx.canvas.width;c.height=ctx.canvas.height;}return c;}
function copy(ctx,key){const b=buffer(ctx,key),g=b.getContext('2d');g.clearRect(0,0,b.width,b.height);g.drawImage(ctx.canvas,0,0);return b;}
function fillPanel(g,source,x,y,w,h,fit){if(fit==='contain'){const r=Math.min(w/source.width,h/source.height);const dw=source.width*r,dh=source.height*r;g.drawImage(source,x+(w-dw)/2,y+(h-dh)/2,dw,dh);}else{const r=Math.max(w/source.width,h/source.height);const sw=w/r,sh=h/r;g.drawImage(source,(source.width-sw)/2,(source.height-sh)/2,sw,sh,x,y,w,h);}}
export function renderCompositedFrame(ctx,t,duration,tracks,renderBase){
 const split=tracks?.splits?.find(k=>t>=k.start&&t<k.end);
 let overlay=null;
 if(split){
  renderBase(clamp(t+split.offset,0,duration));const second=copy(ctx,'second');
  overlay=renderBase(t);const first=copy(ctx,'first'),w=ctx.canvas.width,h=ctx.canvas.height;
  ctx.save();ctx.globalAlpha=1;ctx.fillStyle='#11151c';ctx.fillRect(0,0,w,h);const gap=Math.max(3,Math.min(w,h)*.006);
  if(split.layout==='horizontal'){fillPanel(ctx,first,0,0,w,h/2-gap,split.fit);fillPanel(ctx,second,0,h/2+gap,w,h/2-gap,split.fit);}
  else if(split.layout==='pip'){ctx.drawImage(first,0,0);ctx.fillStyle='#11151c';ctx.fillRect(w*.62-gap,h*.08-gap,w*.34+2*gap,h*.34+2*gap);fillPanel(ctx,second,w*.62,h*.08,w*.34,h*.34,split.fit);}
  else {fillPanel(ctx,first,0,0,w/2-gap,h,split.fit);fillPanel(ctx,second,w/2+gap,0,w/2-gap,h,split.fit);}
  ctx.restore();
 }else overlay=renderBase(t);
 const w=ctx.canvas.width,h=ctx.canvas.height;
 let letterbox=(!split||split.layout==='pip')?(overlay?.letterbox??0):0;
 for(const k of tracks?.effects??[]){
  const s=sampleClip(k,t);if(!s||s.intensity<=0)continue;const a=s.intensity;
  if(k.kind==='blur'){applyBlur(ctx,w,h,6*a,k.mode??'soft');continue;}
  ctx.save();
  if(k.kind==='flash'){ctx.globalAlpha=a*.72;ctx.fillStyle=k.color??'#ffffff';ctx.fillRect(0,0,w,h);}
  if(k.kind==='letterbox'){letterbox=Math.max(letterbox,h*.12*a);ctx.fillStyle='#07090e';ctx.fillRect(0,0,w,h*.12*a);ctx.fillRect(0,h-h*.12*a,w,h*.12*a);}
  if(k.kind==='vignette'||k.kind==='glow'){
   const g=ctx.createRadialGradient(w*.5,h*.48,Math.min(w,h)*.12,w*.5,h*.5,Math.max(w,h)*.65);
   if(k.kind==='vignette'){g.addColorStop(0,'#00000000');g.addColorStop(1,k.color??'#000000');}
   else {g.addColorStop(0,k.color??'#ffb04a');g.addColorStop(1,'#00000000');}
   ctx.globalAlpha=a*(k.kind==='glow'?.35:.74);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  }ctx.restore();
 }
 const occupied=drawScreenHeaders(ctx,w,h,overlay?.headers,letterbox,split?.layout==='pip'?w*.60:w);
 if(split?.layout==='pip')occupied.push({left:w*.62-8,top:h*.08-8,right:w*.96+8,bottom:h*.42+8});
 const subtitle=overlay?.subtitle;
 const sl=subtitle?subtitleLayout(ctx,w,h,subtitle.text,subtitle.speaker,{letterbox}):null;
 if(sl){drawSubtitle(ctx,sl,subtitleOpacity(t,subtitle.start,subtitle.end));occupied.push(sl.bounds);}
 const screen=!split?overlay?.report?.screen??null:null;
 if(screen)occupied.push(screen);
 const report={subtitle:sl?.bounds??null,screen,texts:[],letterbox,split:split?.layout??null};
 // Reserve layout even before the first glyph is visible.
 for(const k of tracks?.texts??[]){
  if(k.mode!=='screen')continue;
  const s=sampleClip(k,t);if(!s)continue;
  const l=layoutScreenText(ctx,w,h,k,s,{letterbox,occupied});
  if(!l){report.texts.push({id:k.id,omitted:true});continue;}
  drawScreenText(ctx,k,s,l);
  report.texts.push({id:k.id,bounds:l.bounds,reserve:l.reserve,safe:l.safe,lines:l.lines,size:l.size,visible:s.opacity>0&&!!s.text});
  if(l.mode!=='off')occupied.push(l.reserve);
 }
 return report;
}

function scoped(k,set){const q=k.scope??{};return (q.zone===undefined||q.zone===set?.place)&&(q.space===undefined||q.space===set?.space)&&(q.world===undefined||q.world===set?.world||q.world===set?.customWorld?.id);}
function makeWorldLabel(k){
 const c=document.createElement('canvas');c.width=1024;c.height=320;const g=c.getContext('2d');
 g.clearRect(0,0,c.width,c.height);drawText(g,c.width,c.height,{...k,size:(k.size??100)*2.6,maxWidth:.94,background:k.background??null},{...defaults,x:.5,y:.5,text:k.text,opacity:1});
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,c.height/c.width),new THREE.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.045,depthWrite:true,depthTest:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
 mesh.name='M2_COMPOSITOR_'+k.id;
 return mesh;
}
export function syncCompositorWorld(scene,set,tracks,t){
 let cache=worlds.get(scene);const worldTracks=(tracks?.texts??[]).filter(k=>k.mode==='floor'||k.mode==='wall');if(!cache&&!worldTracks.length)return;if(!cache){cache=new Map();worlds.set(scene,cache);}const ids=new Set(worldTracks.map(k=>k.id));
 for(const [id,entry] of cache)if(!ids.has(id)){scene.remove(entry.mesh);entry.mesh.geometry.dispose();entry.mesh.material.map.dispose();entry.mesh.material.dispose();cache.delete(id);}
 const active=new Set();
 for(const k of tracks?.texts??[]){
  if(k.mode==='screen'||!scoped(k,set))continue;const s=sampleClip(k,t);if(!s||s.opacity<=0)continue;
  active.add(k.id);const signature=JSON.stringify([k.text,k.color,k.stroke,k.background,k.font,k.size,k.shadow]);
  let entry=cache.get(k.id);
  if(!entry||entry.signature!==signature){
   if(entry){scene.remove(entry.mesh);entry.mesh.geometry.dispose();entry.mesh.material.map.dispose();entry.mesh.material.dispose();}
   entry={signature,mesh:makeWorldLabel(k)};cache.set(k.id,entry);scene.add(entry.mesh);
  }
  const m=entry.mesh;m.visible=true;m.position.set(...k.position);const e=k.euler??(k.mode==='floor'?[-90,0,0]:[0,0,0]);m.rotation.set(...e.map(n=>n*Math.PI/180));m.scale.setScalar(k.width*s.scale);m.material.opacity=s.opacity;
 }
 for(const [id,entry] of cache)if(!active.has(id))entry.mesh.visible=false;
}
