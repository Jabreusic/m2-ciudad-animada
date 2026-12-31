import test from 'node:test';
import assert from 'node:assert/strict';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
test('Free palms and forearms share a depth surface rather than rendering a second wrist cap',{timeout:120000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(async()=>{
 const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');
 const cast=(await(await fetch('/demos/animation-lab/cap03.json')).json()).characters,rows=[];
 const cv=document.createElement('canvas');cv.width=320;cv.height=540;const ctx=cv.getContext('2d');
 for(const a of cast){const draw=createUnifiedActorRenderer(a,cast.indexOf(a));for(const yaw of [-1.1,0,1.1])for(const action of ['idle','talk','handsOnHead']){
 const pose={action,upperAction:action,expression:'neutral',relYaw:yaw,elapsed:1.1,cueElapsed:1.1,cueDuration:3};
 const v=draw(ctx,1.1,pose,{...DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9',visualBackend:'gpu',visualQuality:'preview'});
 rows.push({id:a.id,yaw,action,join:v.telemetry.wristJoinSurface,weld:v.telemetry.wristWeld});
 }}return rows;})()`);
 assert.equal(r.length,63);
 for(const row of r){assert.equal(row.join.count,2,JSON.stringify(row));assert.equal(row.join.fusedHands,2,JSON.stringify(row));assert.equal(row.join.duplicateCaps,0);assert.ok(row.join.fusedHandPixels>0,JSON.stringify(row));assert.ok(row.weld.left>0&&row.weld.right>0,JSON.stringify(row));}
 assert.deepEqual(pageErrors,[]);
 },{page:'spatial-2d-rig-lab',probe:'Boolean(window.rig3dLab)',timeout:120000,webgl:true});
});
