import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {direction,wrapAngle} from '../src/story.js';
import {normalize} from '../src/project.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const cast=JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json',import.meta.url),'utf8')).characters;
const actors=cast.filter(x=>['japosai','ciwa','chris'].includes(x.id));
test('same set shot boundaries retain true previous yaw and height-aware target',()=>{
 const p=normalize({schemaVersion:'3.0',title:'Continuity',duration:9,characters:actors,captions:[
 {id:'a',start:0,end:3,world:'restauranteComedor',speaker:0,text:'Hola',actions:['talk','idle','idle'],angles:['partner','partner','partner'],blocking:[{manual:true,x:-1,z:.3,endX:-1,endZ:.3},{manual:true,x:1,z:.6,endX:1,endZ:.6},{manual:true,x:0,z:-1,endX:0,endZ:-1}],layers:[null,{lookAt:actors[0].id},null]},
 {id:'b',start:3,end:6,world:'restauranteComedor',speaker:1,text:'Bien',actions:['idle','talk','idle'],angles:['partner','partner','partner'],blocking:[{manual:true,x:-1,z:.3,endX:-1,endZ:.3},{manual:true,x:1,z:.6,endX:1,endZ:.6},{manual:true,x:0,z:-1,endX:0,endZ:-1}],layers:[{lookAt:actors[1].id},null,null]},
 {id:'c',start:6,end:9,world:'restauranteComedor',speaker:2,text:'Ey',actions:['idle','idle','talk'],angles:['partner','partner','partner'],blocking:[{manual:true,x:-1,z:.3,endX:-1,endZ:.3},{manual:true,x:1,z:.6,endX:1,endZ:.6},{manual:true,x:0,z:-1,endX:0,endZ:-1}],layers:[{lookAt:actors[2].id},{lookAt:actors[2].id},null]}]});
 for(const t of [3,6]){const a=direction(p,t-.001),b=direction(p,t+.001);for(let i=0;i<3;i++){assert.ok(Math.abs(wrapAngle(a.actors[i].worldYaw-b.actors[i].worldYaw))<.02);assert.equal(a.actors[i].x,b.actors[i].x);assert.equal(a.actors[i].z,b.actors[i].z);}}
 const q=direction(p,4.2);assert.ok(q.actors.some(a=>Number.isFinite(a.attentionYaw)&&Number.isFinite(a.attentionPitch)));
});
test('real Cartoon9 phone stays on solved wrist, reduces penetration and aims to eyes',{timeout:90000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const rows=await evalJS(`(async()=>{const chars=${JSON.stringify(actors)},mod=await import('/src/animation-lab/rig3d/unified-renderer.js'),q={...mod.DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9'},rows=[];for(const [i,s] of chars.entries()){const render=mod.createUnifiedActorRenderer(s,i),cv=document.createElement('canvas');cv.width=320;cv.height=540;const ctx=cv.getContext('2d');for(const yaw of [0,.9,1.55,2.8,-1.55]){const r=render(ctx,1,{action:'readPhone',upperAction:'readPhone',prop:'phone',expression:'neutral',relYaw:yaw,elapsed:1,cueElapsed:1,cueDuration:3},q);rows.push({id:s.id,yaw,used:r.used,attention:r.telemetry.phoneAttention,grip:r.telemetry.phoneGripError3D,penetration:r.telemetry.maxFingerPropPenetration3D,watch:r.telemetry.fragmentOrder.includes('watch'),depth:r.telemetry.phoneDepthComposite});}}return rows})()`);
 assert.equal(rows.length,15);for(const r of rows){assert.ok(r.used&&r.attention);assert.ok(r.grip<1e-6,JSON.stringify(r));assert.ok(r.penetration<.35,JSON.stringify(r));assert.ok(r.attention.screenDot>.90,JSON.stringify(r));if(r.id==='japosai')assert.equal(r.watch,true);assert.ok(r.depth,JSON.stringify(r));if(r.yaw===2.8)assert.equal(r.depth.visibleProp,0);else assert.ok(r.depth.visibleProp>0,JSON.stringify(r));}assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:90000});
});
