import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const p=JSON.parse(fs.readFileSync('demos/animation-lab/cartoon9-duo.json','utf8')),c=p.captions[0],n=p.characters.length;
p.title='';p.duration=6;p.objects=[];p.demo=false;p.traffic=false;p.crowd=0;p.events=[];
p.captions=[['sitcomTwo','smart','Observa el acercamiento.'],['sitcomMaster','craneRight','']].map(([camera,move,text],i)=>({...c,id:'moving'+i,start:i*3,end:3*(i+1),world:'hospital',space:'inside',transition:'cut',camera,move,light:'day',text,speaker:text?0:-1,actions:[text?'talk':'idle',...new Array(n-1).fill('idle')],props:new Array(n).fill('none'),angles:new Array(n).fill('auto'),blocking:p.characters.map((_,k)=>({manual:true,visible:k<2,x:k===0?-.75:.75,endX:k===0?-.75:.75,z:0,endZ:0}))}));
const result=await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(async()=>{
  const project=${JSON.stringify(p)};M2.setProject(project);M2.resize(640,360);
  const {exportDeterministic}=await import('/src/export.js'),E=M2.engine;
  const frames=[],original=E.renderAt.bind(E);
  E.renderAt=t=>{
   original(t);const v=E.sceneState.sitcomCamera;frames.push({t,pos:v.pos,fit:v.fit,motion:v.motion?.intent,gain:v.motion?.gain,blocked:v.blocked,overlap:v.overlap});
  };
  let blob;try{blob=await exportDeterministic(E,6,()=>{},24,null,0);}finally{E.renderAt=original;}
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(blob);});
  return {frames,data,mime:blob.type,size:blob.size};
 })()`);
 assert.deepEqual(pageErrors,[]);return r;
},{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:120000});
assert.equal(result.frames.length,144);assert.equal(result.mime,'video/mp4');assert.ok(result.size>5000);
assert.ok(result.frames.every(f=>f.blocked===0&&f.overlap===0&&f.fit.x<=.87&&f.fit.y<=.80&&f.gain>0));
for(const [start,end,expected] of [[0,71,'push'],[72,143,'craneRight']]){
 const a=result.frames[start],b=result.frames[end];
 assert.equal(a.motion,expected);assert.equal(b.motion,expected);
 assert.ok(Math.hypot(...a.pos.map((x,i)=>x-b.pos[i]))>.25);
 assert.ok(Math.max(...result.frames.slice(start+1,end+1).map((f,i)=>Math.hypot(...f.pos.map((x,j)=>x-result.frames[start+i].pos[j]))))<.08);
}
const dir=process.env.M2_CAMERA_EVIDENCE||path.join('evidence','smart-camera');
fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'Camaras-6s-silencioso.mp4'),Buffer.from(result.data,'base64'));
fs.writeFileSync(path.join(dir,'export-metrics.json'),JSON.stringify(result.frames,null,2));
console.log(result.frames.length+' frames exactos en MP4, movimientos push y craneRight, tamaño '+result.size+' bytes, sin pista de sonido.');
