import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {sampleClip,validateCompositor} from '../src/compositor.js';
import {screenSafeRect,wrapMeasured,layoutScreenText,subtitleLayout,overlaps} from '../src/screen-graphics.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
import {validateProject,buildCapabilitiesManifest} from '../src/schema.js';

const base={id:'test',mode:'screen',text:'UNA HISTORIA QUE DEBE LEERSE DE PRINCIPIO A FIN',animation:'slideUp',start:0,end:4,intro:1,outro:1,x:.95,y:.93,size:88};
const fakeCtx=()=>({font:'700 42px Arial',save(){},restore(){},measureText(s){return {width:Array.from(s).length*(Number(this.font.match(/([\d.]+)px/)?.[1])||42)*.57}}});
const inside=(r,s)=>r.left>=s.left-.05&&r.right<=s.right+.05&&r.top>=s.top-.05&&r.bottom<=s.bottom+.05;
const flat=s=>s.replace(/\s+/g,'');
test('screen clip validates role / alignment / safe controls; world untouched',()=>{
 assert.deepEqual(validateCompositor({texts:[{...base,role:'lowerThird',align:'left',safeArea:'frame',accent:'#fdc870'}]},4),[]);
 assert.ok(validateCompositor({texts:[{...base,safeArea:'bad',role:'wrong'}]},4).length>=2);
 assert.ok(validateCompositor({texts:[{...base,mode:'floor',position:[0,0,0],width:3,scope:{zone:1},animation:'none',safeArea:'auto'}]},4).length>0);
 assert.equal(sampleClip({...base,role:'title',x:undefined,y:undefined},2).anchorY,.19);
 assert.equal(buildCapabilitiesManifest().compositor.screenSafeByDefault,true);
});
test('quintic entry and exit are smooth, including position and pop settling',()=>{
 const e=1e-4;
 for(const anim of ['slideUp','slideLeft','pop','fade','wipe']){
  const k={...base,animation:anim};
  const a=sampleClip(k,0),b=sampleClip(k,e),c=sampleClip(k,1-e),d=sampleClip(k,1),z=sampleClip(k,4-e);
  for(const prop of ['opacity','scale','y','x']){
   assert.ok(Math.abs(b[prop]-a[prop])/e<.01,anim+' initial '+prop);
   assert.ok(Math.abs(c[prop]-d[prop])/e<.01,anim+' settle '+prop);
  }
  assert.ok(z.opacity<1e-8,anim+' fades out');
 }
 assert.ok(sampleClip(base,3.9).y<base.y);
});
test('unbroken words, rotated scaled long titles and subtitles stay safe in both resolutions',()=>{
 for(const [w,h] of [[1920,1080],[1080,1920],[540,960]]){
  const g=fakeCtx(),safe=screenSafeRect(w,h,'auto',h*.10);
  const sub=subtitleLayout(g,w,h,'Un diálogo muy largo para revisar la seguridad y legibilidad del subtítulo sobre cualquier escena. '+ 'PALABRAMUYLARGASINESPACIOS'.repeat(2),'Japosai',{letterbox:h*.1});
  assert.ok(inside(sub.bounds,safe));
  const label={...base,text:'MUYLARGASINESPACIOS'.repeat(8),size:140,rotation:33,scale:2.6,background:'#102039',shadow:'#000000',blur:7,maxWidth:.80};
  const l=layoutScreenText(g,w,h,label,sampleClip(label,2),{letterbox:h*.1,occupied:[sub.bounds]});
  assert.ok(l,'long title must fit');assert.ok(inside(l.reserve,safe));assert.ok(!overlaps(l.reserve,sub.bounds));
  assert.equal(flat(l.lines.join(' ')),flat(label.text));
  assert.ok(wrapMeasured(g,'ABCDEFGHIJKLMNOPQRSTUVWXYZ',30).length>1);
 }
});
test('typewriter and pop use stable multiline layout and slide reserves its full envelope',()=>{
 const g=fakeCtx(),w=1080,h=1920,k={...base,x:.46,y:.46,animation:'typewriter',text:'La misma línea no puede saltar mientras se escribe palabra por palabra.'};
 const layouts=[.1,.3,.6,.95,1.2,3.8].map(t=>layoutScreenText(g,w,h,k,sampleClip(k,t)));
 assert.ok(layouts.every(x=>x));for(const l of layouts)assert.deepEqual(l.lines,layouts[0].lines);
 for(const l of layouts)assert.deepEqual(l.reserve,layouts[0].reserve);
 const pop={...k,animation:'pop'};const ap=[.1,.4,.6,1.1].map(t=>layoutScreenText(g,w,h,pop,sampleClip(pop,t)));
 for(const l of ap)assert.deepEqual(l.reserve,ap[0].reserve);
 const slide={...k,animation:'slideUp'},ls=[.05,.4,1.2,3.8].map(t=>layoutScreenText(g,w,h,slide,sampleClip(slide,t)));
 for(const l of ls)assert.deepEqual(l.reserve,ls[0].reserve);
 assert.notEqual(ls[0].y,ls[2].y);
});
const project=JSON.parse(fs.readFileSync(new URL('../demos/compositor-m2.json',import.meta.url),'utf8'));
project.title='M2 - CONTROL DE ROTULOS';
project.captions[0].text='El barrio se mueve, y nosotros tenemos que escuchar lo que pasa antes de tomar una decisión.';
project.captions[0].speaker=0;
project.captions[1].text='Esto es una prueba de diálogo de varias líneas en pantalla, con el rótulo inferior, transición de cámara y el cuadro dividido.';
project.captions[1].speaker=1;
const tracks=project.metadata.m2Compositor;
tracks.texts=tracks.texts.filter(x=>x.mode!=='screen');
tracks.texts.push(
 {id:'headline',mode:'screen',role:'title',start:.8,end:4.75,text:'UNA HISTORIA DEL BARRIO QUE MERECE SER CONTADA',animation:'typewriter',intro:1.2,outro:.35,size:82,x:.96,y:.03,maxWidth:.79,color:'#ffdf8c',stroke:'#17191e'},
 {id:'name',mode:'screen',role:'lowerThird',start:1,end:4.7,text:'ACTOR M2 | LA HISTORIA',animation:'slideUp',intro:.45,outro:.4,x:.18,y:.94,size:46,accent:'#ffbf65'},
 {id:'edge',mode:'screen',role:'lowerThird',start:5.1,end:6.9,text:'DESPUÉS DEL CORTE · NUEVO MOMENTO',animation:'pop',size:64,intro:.45,outro:.35,x:.98,y:.96,rotation:8},
 {id:'pipTitle',mode:'screen',role:'title',start:7,end:8.5,text:'DOS TOMAS · PANTALLA CON VENTANA',animation:'wipe',intro:.35,outro:.25,size:72,x:.95,y:.18,stroke:'#14171b'},
 {id:'splitTitle',mode:'screen',role:'title',start:8.5,end:10,text:'DOS PERSPECTIVAS',animation:'slideLeft',intro:.3,outro:.3,size:84,x:.92,y:.03,stroke:'#151a20'}
);
tracks.effects.push({id:'bars',kind:'letterbox',start:4.8,end:7,intro:.4,outro:.4,intensity:.75});
tracks.splits=[{id:'pip',start:7,end:8.5,offset:-5,layout:'pip',fit:'contain'},{id:'split',start:8.5,end:10,offset:-5,layout:'horizontal',fit:'cover'}];
test('real M2 editor, safe guide, split/letterbox and 1080p AVC both aspects',{timeout:180000},async()=>{
 assert.deepEqual(validateProject(project).errors,[]);
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS('(async()=>{const p='+JSON.stringify(project)+';await M2.setProject(p);const {exportDeterministic}=await import("/src/export.js");const reports=[],captures=[],videos=[];for(const [w,h] of [[1920,1080],[1080,1920]]){M2.resize(w,h);for(const t of [1.1,1.5,3.4,5.6,7.6,9.1]){M2.renderAt(t);const s=M2.engine.screenGraphicsReport;reports.push({w,h,t,...s,actors:M2.engine.actors.map(a=>({used:a.unifiedReport?.used,visible:a.sprite?.visible}))});if([3.4,5.6,7.6,9.1].includes(t))captures.push({w,h,t,jpg:M2.engine.canvas.toDataURL("image/jpeg",.87).split(",")[1]});} M2.renderAt(3.4);const orig=M2.engine.canvas.toDataURL("image/png");M2.renderAt(9.1);M2.renderAt(3.4);const seek=orig===M2.engine.canvas.toDataURL("image/png");const blob=await exportDeterministic(M2.engine,.5,()=>{},24,null,7.35),url=URL.createObjectURL(blob),v=document.createElement("video");v.src=url;await new Promise((res,rej)=>{v.onloadedmetadata=res;v.onerror=()=>rej(Error("MP4 decode"));});videos.push({w,h,seek,width:v.videoWidth,height:v.videoHeight,duration:v.duration,bytes:blob.size});URL.revokeObjectURL(url);} M2.renderAt(3.4);const before=M2.engine.canvas.toDataURL("image/png");document.getElementById("mixToggle").click();const b=[...document.querySelectorAll("#mixer button")].find(x=>x.textContent.includes("Mostrar área segura"));b.click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const guide=document.querySelector(".mx-safe-guide"),guideBox=guide.getBoundingClientRect();const guideVisible=!guide.hidden&&guideBox.width>0&&guideBox.height>0;const noBake=before===M2.engine.canvas.toDataURL("image/png");document.getElementById("mixToggle").click();return {reports,captures,videos,guideVisible,noBake};})()');
 assert.deepEqual(pageErrors,[]);
 for(const f of r.reports){
  const safe=screenSafeRect(f.w,f.h,'auto',f.letterbox);
  assert.ok(f.subtitle&&inside(f.subtitle,safe),'caption must remain safe '+JSON.stringify({w:f.w,t:f.t,subtitle:f.subtitle,safe}));
  for(const q of f.texts){
   assert.ok(!q.omitted,q.id+' must be drawn');assert.ok(inside(q.reserve,q.safe),q.id+' reserve off-screen');
   assert.ok(!overlaps(q.reserve,f.subtitle),q.id+' overlaps subtitle');
   if(f.split==='pip')assert.ok(!overlaps(q.reserve,{left:f.w*.62-8,top:f.h*.08-8,right:f.w*.96+8,bottom:f.h*.42+8}),q.id+' overlaps pip');
  }
  for(let i=0;i<f.texts.length;i++)for(let j=i+1;j<f.texts.length;j++)assert.ok(!overlaps(f.texts[i].reserve,f.texts[j].reserve),'labels overlap');
 }
 for(const v of r.videos){assert.deepEqual([v.width,v.height],[v.w,v.h]);assert.ok(v.bytes>1000&&Math.abs(v.duration-.5)<.02);assert.ok(v.seek);}
 assert.ok(r.guideVisible&&r.noBake,'guide must not become part of the render');
 console.log(JSON.stringify({frames:r.reports.length,videos:r.videos,guideVisible:r.guideVisible,guideNotBaked:r.noBake}));
 if(process.env.M2_MOTION_EVIDENCE==='1'){
  const dir=fileURLToPath(new URL('./motion-polish-evidence/',import.meta.url));fs.mkdirSync(dir,{recursive:true});
  for(const f of r.captures)fs.writeFileSync(path.join(dir,f.w+'x'+f.h+'-'+f.t+'.jpg'),Buffer.from(f.jpg,'base64'));
  fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify({reports:r.reports,videos:r.videos,guideVisible:r.guideVisible,guideNotBaked:r.noBake,pageErrors},null,2));
 }
 },{page:'index',probe:'!!window.M2?.ready',timeout:180000,webgl:true});
});
