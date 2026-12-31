import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
import {validateProject} from '../src/schema.js';
const evidenceDir=process.env.M2_SITCOM_EVIDENCE||path.resolve('evidence','sitcom-studio-camera');
const evidence=(name,data)=>{fs.mkdirSync(evidenceDir,{recursive:true});fs.writeFileSync(path.join(evidenceDir,name),data);};
const sample=JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cartoon9-duo.json',import.meta.url),'utf8'));
const cap=JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json',import.meta.url),'utf8'));
sample.characters.push(cap.characters.find(c=>c.id==='japosai'));
const cameras=['sitcomMaster','sitcomTwo','sitcomThree','sitcomSingle','sitcomReaction','sitcomOTS','sitcomInsert','sitcom'];
sample.title='M2 | Cobertura sitcom';sample.duration=24;sample.demo=false;sample.objects=[{id:'vaso_demo',type:'glass',x:-3.6,y:.884,z:-1.45,world:'restauranteComedor',space:'inside',scale:1}];
sample.captions=cameras.map((camera,i)=>({...sample.captions[0],id:'studio'+i,start:i*3,end:(i+1)*3,world:'restauranteComedor',space:'inside',camera,speaker:i%2,text:'',light:'day',focusObject:camera==='sitcomInsert'?'vaso_demo':'',blocking:[{visible:true,manual:true,x:i===5?-.85:-1.8,endX:i===5?-.85:-1.8,z:i===5?.85:.5,endZ:i===5?.85:.5},{visible:true,manual:true,x:i===5?.65:.25,endX:i===5?.65:.25,z:i===5?-.8:.1,endZ:i===5?-.8:.1},{visible:i!==1&&i!==5,manual:true,x:2.3,endX:2.3,z:.4,endZ:.4}],actions:['idle','talk','idle'],angles:['auto','auto','auto'],expressions:['neutral','neutral','neutral'],props:['none','none','none'],emotes:['none','none','none']}));
sample.metadata.m2UnifiedRig.visualBackend='gpu';
test('Studio coverage, real editor 16:9 and 9:16, stable seek and known modes',{timeout:120000},async()=>{
 assert.equal(validateProject(sample).ok,true);
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(async()=>{
 const p=${JSON.stringify(sample)};M2.setProject(p);const E=M2.engine,cv=document.createElement('canvas');cv.width=1440;cv.height=1140;const c=cv.getContext('2d');c.fillStyle='#172233';c.fillRect(0,0,cv.width,cv.height);c.font='bold 22px system-ui';c.fillStyle='#fff';c.fillText('COBERTURA MULTICÁMARA M2 · PLANOS REALES',20,29);
 const rows=[];
 for(const [w,h] of [[640,360],[360,640]]){
  M2.resize(w,h);
  for(let i=0;i<p.captions.length;i++){
   const t=i*3+1;M2.renderAt(t);const a=E.sceneState.sitcomCamera;
   if(!a)throw Error('missing '+p.captions[i].camera);
   rows.push({camera:p.captions[i].camera,aspect:w/h,mode:a.mode,fit:a.fit,subjects:a.subjects,blocked:a.blocked,overlap:a.overlap,foreground:a.foreground,pos:a.pos,look:a.look});
   const bx=(i%4)*360,by=Math.floor(i/4)*280+(w>h?48:608);
   c.fillStyle='#f9f9f9';c.font='bold 15px system-ui';c.fillText(p.captions[i].camera+' / '+a.mode,bx+8,by+17);
   const f=Math.min(344/w,242/h);c.drawImage(E.canvas,bx+(360-w*f)/2,by+23,w*f,h*f);
  }
 }
 M2.resize(640,360);M2.renderAt(10);const a=JSON.stringify(E.sceneState.sitcomCamera);M2.renderAt(1);M2.renderAt(10);
 return {rows,seek:a===JSON.stringify(E.sceneState.sitcomCamera),png:cv.toDataURL().split(',')[1]};
 })()`);
 assert.equal(r.seek,true);assert.equal(r.rows.length,16);assert.ok(r.rows.every(x=>x.fit.x<=.87&&x.fit.y<=.80&&x.pos[2]>-1.65-.001));assert.ok(r.rows.filter(x=>x.camera==='sitcomMaster').every(x=>x.subjects.length===3));assert.ok(r.rows.filter(x=>x.camera==='sitcomTwo').every(x=>x.subjects.length===2));assert.ok(r.rows.filter(x=>x.camera==='sitcomThree').every(x=>x.subjects.length===3));assert.ok(r.rows.filter(x=>x.camera==='sitcomSingle'||x.camera==='sitcomReaction').every(x=>x.subjects.length===1));assert.ok(r.rows.every(x=>x.blocked===0&&x.overlap===0));assert.ok(r.rows.filter(x=>x.camera==='sitcomInsert').every(x=>x.mode==='insert'));assert.ok(r.rows.filter(x=>x.camera==='sitcomOTS').every(x=>x.mode==='ots'&&x.foreground));assert.deepEqual(pageErrors,[]);
 evidence('M2-Sitcom-Planos.png',Buffer.from(r.png,'base64'));console.log(JSON.stringify(r.rows));console.log('Stable seek');
 },{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:120000});
});


test('Coverage reuses the real Ciwa, Cris and studio sets without changing staging',{timeout:120000},async()=>{
 const sets=['casaCiwaInt','casaCrisInt','estudioJabreuInt'];
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(async()=>{const p=${JSON.stringify(sample)};p.objects=[];p.duration=18;p.captions=[];const base=${JSON.stringify(sample.captions[0])};const sets=${JSON.stringify(sets)};for(const [i,world] of sets.entries())for(const [j,camera] of ['sitcomMaster','sitcomSingle'].entries()){const t=i*6+j*3;p.captions.push({...base,id:world+j,world,camera,start:t,end:t+3,speaker:i%3,blocking:base.blocking.map((b,k)=>({...b,z:1.0,endZ:1.0}))});}M2.setProject(p);M2.resize(640,360);const E=M2.engine,cv=document.createElement('canvas');cv.width=1280;cv.height=1170;const c=cv.getContext('2d');c.fillStyle='#172233';c.fillRect(0,0,1280,1170);c.font='bold 20px system-ui';c.fillStyle='white';c.fillText('SETS REALES · MASTER Y PLANO INDIVIDUAL',20,26);let rows=[];for(let i=0;i<6;i++){M2.renderAt(i*3+1);const a=E.sceneState.sitcomCamera;rows.push({world:E.sceneState.set.world,mode:a.mode,fit:a.fit,blocked:a.blocked,overlap:a.overlap});const x=i%2*640,y=Math.floor(i/2)*380+32;c.fillText(p.captions[i].world+' | '+a.mode,x+12,y+17);c.drawImage(E.canvas,x,y+20,640,360);}return {rows,png:cv.toDataURL().split(',')[1]}})()`);
 assert.ok(r.rows.every(a=>a.blocked===0&&a.overlap===0&&a.fit.x<=.87&&a.fit.y<=.80));assert.deepEqual(pageErrors,[]);evidence('M2-Sitcom-Sets.png',Buffer.from(r.png,'base64'));console.log(JSON.stringify(r.rows));
 },{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:120000});
});
