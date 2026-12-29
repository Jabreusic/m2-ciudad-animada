import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {compileChairApproach} from '../src/animation-lab/rig3d/chair-compiler.js';
import {sampleChairArrangement,chairGripPoint} from '../src/animation-lab/rig3d/chair-arrangement.js';
import {direction} from '../src/story.js';
import {evaluateInteractionTracks} from '../src/animation-lab/rig3d/interaction-track.js';
import {normalize} from '../src/project.js';
import {validateProject} from '../src/schema.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const cast=JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json',import.meta.url),'utf8')).characters;
export const fixture=()=>({schemaVersion:'3.0',duration:15,demo:false,title:'Yeya acomoda una silla blanca',setting:'barrio',characters:cast.filter(a=>['yeya','ciwa'].includes(a.id)),objects:[{id:'silla_blanca',type:'plasticChair',world:'restauranteComedor',space:'inside',x:1.1,y:.15,z:1.3,yaw:0}],captions:[{id:'setup',start:0,end:15,world:'restauranteComedor',camera:'sitcomMaster',speaker:-1,text:'',actions:['idle','idle'],angles:['auto','auto'],blocking:[{manual:true,visible:true,x:3.2,z:1.4,endX:3.2,endZ:1.4},{manual:true,visible:true,x:0,z:1.9,endX:0,endZ:1.9}]}]});
const req={actor:'yeya',objectId:'silla_blanca',lookAt:'ciwa'};
const make=()=>compileChairApproach(fixture(),req);
test('planner compiles eight phases without mutating input; rail moves only during drag, chair and actor finish aligned',()=>{
 const p=fixture(),before=JSON.stringify(p),r=compileChairApproach(p,req);assert.equal(r.ok,true,JSON.stringify(r));assert.equal(JSON.stringify(p),before);assert.deepEqual(normalize(JSON.parse(JSON.stringify(r.project))),r.project);
 assert.ok(r.plan.candidateCount>0);const {approach,drag,hold}=r.plan.phases;
 const samples=Array.from({length:61},(_,i)=>approach.start+(hold.end-approach.start)*i/61);
 for(const t of samples){const scene=direction(r.project,t),a=scene.actors[1],o=scene.worldState.objects.get(req.objectId),q=sampleChairArrangement(r.plan,t);assert.ok(Math.hypot(q.x-a.x,q.z-a.z)<1e-8);
  if(t<drag.start)assert.ok(Math.abs(o.yaw)<1e-8);
  if(t>drag.end)assert.ok(Math.abs(o.yaw-r.plan.yaw1*180/Math.PI)<1e-8);
  if(t>=drag.start&&t<=drag.end){const c=evaluateInteractionTracks(r.project,scene,t).contacts.get(1);assert.equal(c.length,2);for(const hand of c){assert.equal(hand.kind,'chairGrip');const actual=chairGripPoint(o,hand.hand);assert.deepEqual(hand.center,actual);assert.ok(hand.weight>.9999);}}
 }
 const a=direction(r.project,hold.start+.5).actors[1];assert.equal(a.action,'sit');assert.equal(a.seatLocked,true);assert.ok(Math.hypot(a.x-r.plan.final.x,a.z-r.plan.final.z)<1e-8);
});
test('planner declines blocked or too-small setup instead of teleporting chair',()=>{
 const p=fixture();p.duration=5;p.captions[0].end=5;const r=compileChairApproach(p,req);assert.equal(r.ok,false);
 const q=fixture();q.objects[0].scale=.4;assert.equal(compileChairApproach(q,req).reason,'chair-too-narrow');
 const m=fixture();m.captions[0].text='dialogue';assert.equal(compileChairApproach(m,req).reason,'requires-quiet-setup-cue');
});
test('actual editor retains chair positions and both palm contacts across drag and finishes seated',{timeout:120000},async()=>{
 const r=make();assert.ok(r.ok,JSON.stringify(r));const {drag,hold}=r.plan.phases,ts=Array.from({length:16},(_,i)=>drag.start+(drag.end-drag.start)*i/15);
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const result=await evalJS(`(()=>{M2.setProject(${JSON.stringify(r.project)});M2.resize(640,360);const times=${JSON.stringify(ts)},rows=times.map(t=>{M2.renderAt(t);const a=M2.engine.actors[1].unifiedReport,s=M2.engine.sceneState.actors[1];return {t,phase:s.chairArrangement.phase,contacts:a.contacts,arm:a.telemetry.maxArmLenError3D,legs:a.telemetry.maxLegLenError3D,root:a.root};});M2.renderAt(${hold.start+.5});const a=M2.engine.actors[1].unifiedReport,s=M2.engine.sceneState.actors[1];return {rows,seat:{root:a.root,pelvis:a.jointWorld.pelvis,chair:s.chair,sit:a.sit,feet:a.worldFeet}};})()`);
  console.log(JSON.stringify(result.rows.map(q=>[q.t,q.contacts.map(c=>c.errorWorld)])));
  assert.ok(result.rows.every(x=>x.contacts.length===2&&x.arm<1e-6&&x.legs<1e-6));
  const max=Math.max(...result.rows.flatMap(x=>x.contacts.map(c=>c.errorWorld)));console.log('max contact error meters',max);
  assert.ok(max<.045,'grip error '+max);assert.ok(result.seat.sit>.99);assert.ok(Math.hypot(result.seat.pelvis[0]-result.seat.chair.x,result.seat.pelvis[2]-result.seat.chair.z)<.03);assert.ok(result.seat.pelvis[1]-result.seat.chair.seatHeight>.03&&result.seat.pelvis[1]-result.seat.chair.seatHeight<.18);
  assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',timeout:120000,webgl:true});
});

test('editor chair panel generates an importable plan, and rejects malformed tracks',{timeout:90000},async()=>{
 const r=make();const bad=structuredClone(r.project);bad.metadata.m2UnifiedRig.chairArrangements[0].phases.drag=null;assert.equal(validateProject(bad).ok,false);
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const q=await evalJS(`(()=>{M2.setProject(${JSON.stringify(fixture())});const a=document.getElementById('chairSetupActor'),b=document.getElementById('chairSetupObject'),t=document.getElementById('chairSetupTarget');a.value='yeya';a.dispatchEvent(new Event('change'));b.value='silla_blanca';t.value='ciwa';document.getElementById('chairSetupCompile').click();return {message:document.getElementById('chairSetupStatus').textContent,lanes:M2.engine.config.metadata?.m2UnifiedRig?.chairArrangements?.length,captions:M2.engine.config.captions.length,valid:M2.validateProject(M2.engine.config).ok};})()`);
  assert.equal(q.lanes,1,JSON.stringify(q));assert.equal(q.captions,8);assert.equal(q.valid,true);assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',timeout:90000,webgl:true});
});
test('wood chair with shorter Ciwa grips the rail throughout a differently oriented drag',{timeout:90000},async()=>{
 const p=fixture();p.objects[0].type='chair';p.objects[0].id='silla_madera';
 const r=compileChairApproach(p,{actor:'ciwa',objectId:'silla_madera',lookAt:'yeya'});assert.ok(r.ok,JSON.stringify(r));const d=r.plan.phases.drag,ts=Array.from({length:9},(_,i)=>d.start+(d.end-d.start)*i/8);
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const rows=await evalJS(`(()=>{M2.setProject(${JSON.stringify(r.project)});M2.resize(640,360);return ${JSON.stringify(ts)}.map(t=>{M2.renderAt(t);const a=M2.engine.actors[0].unifiedReport;return {contacts:a.contacts,arm:a.telemetry.maxArmLenError3D};});})()`);
  assert.ok(rows.every(x=>x.contacts.length===2&&x.arm<1e-6));assert.ok(Math.max(...rows.flatMap(x=>x.contacts.map(c=>c.errorWorld)))<.045);assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',timeout:90000,webgl:true});
});