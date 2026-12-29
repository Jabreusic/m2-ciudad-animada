import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {sampleContinuity} from '../src/animation-lab/rig3d/continuity.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const chars=[{id:'yeya',name:'Yeya',outfit:'polo',bottom:'pants',size:1},{id:'ciwa',name:'Ciwa',bottom:'shorts'}];
const mk=(chair=false)=>({schemaVersion:'3.0',duration:8,demo:false,setting:'barrio',metadata:{m2UnifiedRig:{enabled:true,engine:'m2-unified-rig-v1',baseVersion:'v2',motionVersion:'v3',skinVersion:'v3',wardrobeVersion:'v4',garmentVersion:'mesh2',anatomyVersion:'v1',visualVersion:'cartoon9',visualBackend:'gpu'}},characters:chars,objects:chair?[{id:'silla_movil',type:'chair',x:1.5,y:.15,z:1.6,yaw:10,world:'restauranteComedor',space:'inside'}]:[],events:chair?[{type:'moveObject',objectId:'silla_movil',at:0,end:2,x:1.5,y:.15,z:1.6,endX:1.9,endY:.15,endZ:1.1,yaw:10,endYaw:100}]:[],captions:[{start:0,end:2,world:'restauranteComedor',camera:'sitcomMaster',speaker:1,text:'Ven a conversar',actions:['idle','talk'],blocking:[{manual:true,visible:true,x:1.4,z:2},{manual:true,visible:true,x:-1.8,z:-.1}]},{start:2,end:5,world:'restauranteComedor',camera:'sitcomMaster',speaker:0,text:'Como te digo',actions:['auto','idle'],angles:['partner','partner'],layers:[{upperAction:'point',lookAt:'ciwa'},null],anchors:[{target:chair?'silla_movil':'rest_mesa2_izq',mode:'sit'},null],blocking:[{manual:true,visible:true,x:-.88,z:-1.4},{manual:true,visible:true,x:-1.8,z:-.1}]},{start:5,end:8,world:'restauranteComedor',camera:'sitcomMaster',speaker:0,text:'Sigo hablando',actions:['talk','idle'],angles:['partner','partner'],layers:[{lookAt:'ciwa'},null],anchors:[{target:chair?'silla_movil':'rest_mesa2_izq',mode:'sit'},null],blocking:[{manual:true,visible:true,x:-.88,z:-1.4},{manual:true,visible:true,x:-1.8,z:-.1}]}]});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
test('seat posture persists across gestures, look-at and cue changes',()=>{
 const p=normalize(mk());for(const t of [3.8,4.5,5.8,7.5]){
 const raw=direction(p,t),a=sampleContinuity(p,raw,t,q=>direction(p,q,false,false)).actors[0];
 assert.equal(a.seatLocked,true);assert.equal(a.action,'sit');assert.ok(Math.abs(wrap(a.worldYaw-Math.PI/2))<1e-8);assert.ok(Math.abs(a.x-a.chair.x)<1e-8&&Math.abs(a.z-a.chair.z)<1e-8);assert.ok(a.worldFeet.left.grounded&&a.worldFeet.right.grounded);
 if(t>5)assert.equal(a.upperAction,'talk');
 }
});
test('editable chair translation and shortest-angle rotation share collider and physical anchor',()=>{
 const p=normalize(mk(true));const midway=direction(p,1).worldState.objects.get('silla_movil');assert.ok(Math.abs(midway.yaw-55)<1e-8);
 const a=direction(p,6).actors[0];assert.equal(a.seatLocked,true);assert.ok(Math.abs(a.x-1.9)<1e-8&&Math.abs(a.z-1.1)<1e-8);assert.ok(Math.abs(wrap(a.worldYaw-100*Math.PI/180))<1e-8);assert.equal(a.chair.seatHeight,.665);
 const restored=normalize(JSON.parse(JSON.stringify(p)));assert.equal(direction(restored,1).worldState.objects.get('silla_movil').yaw,55);
});
test('real editor seats the pelvis above fixed and movable chair tops and preserves planted feet',{timeout:90000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(()=>{const result=[];for(const p of [${JSON.stringify(mk())},${JSON.stringify(mk(true))}]){M2.setProject(p);M2.resize(640,360);for(const t of [4,6,7.2]){M2.renderAt(t);const a=M2.engine.sceneState.actors[0],rep=M2.engine.actors[0].unifiedReport,root=rep.root,hip=rep.jointWorld.pelvis;result.push({t,locked:a.seatLocked,action:rep.action,sit:rep.sit,root,hip,chair:a.chair,feet:rep.worldFeet});}}return result;})()`);
 for(const x of r){assert.ok(x.locked&&x.sit>.95&&x.action==='sit',JSON.stringify(x));assert.ok(Math.hypot(x.hip[0]-x.chair.x,x.hip[2]-x.chair.z)<.05,JSON.stringify(x));assert.ok(x.hip[1]-x.chair.seatHeight>.03&&x.hip[1]-x.chair.seatHeight<.18,JSON.stringify(x));assert.ok(x.feet.left.error<.10&&x.feet.right.error<.10,JSON.stringify(x));}
 assert.deepEqual(pageErrors,[]);console.log('6 actual frames with fixed and rotated modular chairs.');
 },{page:'index',probe:'!!window.M2?.ready',timeout:90000,webgl:true});
});
