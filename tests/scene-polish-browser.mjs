import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';

// Optional private, local episode input; no source episode required by CI.
// A/B baseline points to the committed pre-polish version, served only in-memory.
const beforeRef=process.env.M2_SCENE_BASE||'d12921a';
const source=process.env.M2_EP01_SOURCE;
const fixture=JSON.parse(fs.readFileSync(source||'demos/animation-lab/cartoon9-duo.json','utf8'));
let shots;
if(source){
 shots=[
 ['Colmado | master','p01'],['Colmado | media Yeya','p02'],
 ['Colmado | contraplano Ciwa','p03'],['Colmado | dos actores','p05'],
 ['Hospital | establecimiento original','p10'],['Hospital | media Lia','p11'],
 ['Hospital | contraplano Japosai','p12'],['Hospital | dos actores','p13']
 ].map(([label,id])=>{
  const c=fixture.captions.find(c=>c.id===id);
  assert.ok(c,id);
  return {label,t:(c.start+c.end)/2,id};
 });
}else{
 // Self-contained local fixture, no generated/protected music or external files.
 const c=fixture.captions[0], n=fixture.characters.length;
 fixture.duration=32;fixture.objects=[];fixture.traffic=false;fixture.crowd=0;fixture.labels=false;
 const cameras=['sitcomMaster','sitcomSingle','sitcomSingle','sitcomTwo'];
 fixture.captions=[];
 shots=[];
 for(const [row,world] of ['','hospital'].entries())for(const [i,camera] of cameras.entries()){
  const idx=row*4+i,label=(world?'Hospital':'Colmado')+' | '+['master','media','contraplano','dos actores'][i];
  const t=idx*4, id='polish'+idx;
  fixture.captions.push({...c,id,start:t,end:t+4,world,zone:world?-1:0,space:'inside',camera,light:'day',
    speaker:i===2?1:0,text:'',transition:'cut',blocking:fixture.characters.map((_,k)=>({visible:k<2,manual:true,x:k===0?-.7:.7,endX:k===0?-.7:.7,z:.3,endZ:.3})),actions:new Array(n).fill('talk'),props:new Array(n).fill('none')});
  shots.push({label,t:t+2,id});
 }
}
const overrides=new Map(['src/interiors.js','src/world-builder.js'].map(f=>[f,execFileSync('git',['show',beforeRef+':'+f])]));
const outdir=process.env.M2_SCENE_EVIDENCE||'evidence/scene-polish';
fs.mkdirSync(outdir,{recursive:true});
async function sample(version,overrides){
 const result=await withComparatorPage(async({evalJS,pageErrors})=>{
  const data=await evalJS(`(()=>{
   M2.setProject(${JSON.stringify(fixture)});M2.resize(640,360);
   const E=M2.engine, canvas=document.createElement('canvas');canvas.width=1280;canvas.height=4*392+42;
   const g=canvas.getContext('2d');g.fillStyle='#14232d';g.fillRect(0,0,canvas.width,canvas.height);
   g.fillStyle='#fff';g.font='bold 22px system-ui';g.fillText(${JSON.stringify(version+' | M2 CITY — renders reales del editor')},20,29);
   const rows=[];
   for(const [index,s] of ${JSON.stringify(shots)}.entries()){
    const start=performance.now();M2.renderAt(s.t);const ms=performance.now()-start;
    const a=E.sceneState.sitcomCamera;
    const actors=E.sceneState.actors.map((p,i)=>[i,p.visible,p.x,p.z,p.y]);
    const solids=E.sceneState.solids?.map(p=>[p.id,p.x,p.z,p.w,p.d,p.base,p.top,p.seatHeight])||[];
    const v=E.renderer.info.render;
    rows.push({label:s.label,t:s.t,camera:a?{mode:a.mode,blocked:a.blocked,overlap:a.overlap,subjects:a.subjects,pos:a.pos,look:a.look,fit:a.fit}:null,actors,solids,calls:v.calls,triangles:v.triangles,ms});
    const x=(index%2)*640,y=Math.floor(index/2)*392+42;
    g.fillStyle='#fff';g.font='bold 16px system-ui';g.fillText(s.label,x+10,y+20);
    g.drawImage(E.canvas,x,y+28,640,360);
   }
   return {rows,data:canvas.toDataURL('image/jpeg',.94).split(',')[1]};
  })()`);
  assert.deepEqual(pageErrors,[]);
  return data;
 },{page:'index',probe:'!!window.M2?.ready',timeout:90000,webgl:true,overrides});
 fs.writeFileSync(path.join(outdir,version+'.jpg'),Buffer.from(result.data,'base64'));
 fs.writeFileSync(path.join(outdir,version+'.json'),JSON.stringify(result.rows,null,2));
 return result.rows;
}
const before=await sample('ANTES',overrides),after=await sample('DESPUES',null);
assert.equal(before.length,8);assert.equal(after.length,before.length);
for(let i=0;i<before.length;i++){
 const a=before[i],b=after[i];
 assert.deepEqual(b.actors,a.actors,a.label+' cambia posiciones');
 assert.deepEqual(b.solids,a.solids,a.label+' cambia geometría de colisión');
 assert.deepEqual(b.camera,a.camera,a.label+' cambia composición de cámara');
 if(a.camera&&a.camera.blocked===0)assert.equal(b.camera.blocked,0);
 if(a.camera&&a.camera.overlap===0)assert.equal(b.camera.overlap,0);
 assert.ok(b.calls<=a.calls+18,a.label+' excede presupuesto de draw calls '+a.calls+'→'+b.calls);
 assert.ok(b.triangles<a.triangles+6000,a.label+' excede presupuesto de triángulos');
}
console.log(JSON.stringify({source:!!source,shots:before.map((a,i)=>({label:a.label,drawCalls:[a.calls,after[i].calls],triangles:[a.triangles,after[i].triangles],ms:[a.ms,after[i].ms],camera:a.camera?.mode??'original',blocked:a.camera?.blocked??null,overlap:a.camera?.overlap??null}))},null,2));
console.log('8/8 cámaras, posiciones y sólidos idénticos; presupuesto de draw calls dentro de +18 por plano.');
