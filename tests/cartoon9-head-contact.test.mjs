import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
import {actions} from '../src/story.js';
const actors=JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json',import.meta.url),'utf8')).characters.filter(c=>['japosai','ciwa','chris'].includes(c.id));
test('head contacts follow stylized skull, elevate clavicles and resolve near sleeve',{timeout:90000},async()=>{
 assert.ok(actions.handsOnHead);
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const rows=await evalJS(`(async()=>{const chars=${JSON.stringify(actors)},m=await import('/src/animation-lab/rig3d/unified-renderer.js'),q={...m.DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9'},rows=[];for(const [i,s] of chars.entries()){const render=m.createUnifiedActorRenderer(s,i),cv=document.createElement('canvas');cv.width=320;cv.height=540;for(const yaw of [0,.82,1.45]){const r=render(cv.getContext('2d'),1,{action:'handsOnHead',upperAction:'handsOnHead',expression:'shock',relYaw:yaw,elapsed:1,cueElapsed:1,cueDuration:3},q);rows.push({id:s.id,yaw,used:r.used,contacts:r.telemetry.headContacts,depth:r.telemetry.headContactSleevePixels,armLen:r.telemetry.maxArmLenError3D});}}return rows})()`);
 console.log(JSON.stringify(rows.map(r=>({id:r.id,yaw:r.yaw,maxError:Math.max(...Object.values(r.contacts).map(c=>c.error)),minNormal:Math.min(...Object.values(r.contacts).map(c=>c.normalDot)),sleevePixels:r.depth,armLen:r.armLen}))));
 assert.equal(rows.length,actors.length*3);for(const r of rows){assert.ok(r.used);assert.ok(r.armLen<1e-5,JSON.stringify(r));for(const c of Object.values(r.contacts)){assert.ok(c.clavicle[1]>8);assert.ok(c.error<8,JSON.stringify(r));assert.ok(c.normalDot>.85,JSON.stringify(r));}if(r.id==='japosai'&&r.yaw>1)assert.ok(r.depth>100,JSON.stringify(r));}assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:90000});
});