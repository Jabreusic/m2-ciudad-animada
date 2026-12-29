
import test from 'node:test';
import assert from 'node:assert/strict';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
test('Short sleeves hide covered arm volume at the actual cuff, but leave exposed arms and props', {timeout:120000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const rows=await evalJS(`(async()=>{const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js'),cast=(await(await fetch('/demos/animation-lab/cap03.json')).json()).characters,cv=document.createElement('canvas');cv.width=320;cv.height=540;const c=cv.getContext('2d'),out=[];for(const a of cast){const render=createUnifiedActorRenderer(a,cast.indexOf(a));for(const [action,yaw] of [['idle',0],['readPhone',0],['readPhone',1.57],['readPhone',-1.57],['handsOnHead',0],['talk',2.9]]){for(const backend of ['cpu','gpu']){const t=1.1,pose={action:'sit',upperAction:action,prop:action==='readPhone'?'phone':'none',expression:'neutral',relYaw:yaw,elapsed:t,cueElapsed:t,cueDuration:3,speaking:true};c.clearRect(0,0,320,540);const r=render(c,t,pose,{...DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9',visualQuality:'preview',visualBackend:backend});out.push({id:a.id,action,yaw,backend,used:r.used,shirt:r.telemetry.shirt5,grip:r.telemetry.phoneGripError3D});}}}return out;})()`);
  assert.equal(rows.length,84);let trimmed=0;
  for(const r of rows){assert.ok(r.used&&r.shirt,JSON.stringify(r));assert.ok(r.shirt.shortSleeveTrimmed===0||r.shirt.shortSleeveTrimmed===2,JSON.stringify(r));if(r.shirt.shortSleeveTrimmed){trimmed++;assert.ok(r.shirt.visibleSkin>0,JSON.stringify(r));}if(r.action==='readPhone')assert.ok(r.grip<1e-6,JSON.stringify(r));}
  assert.ok(trimmed>=24);assert.deepEqual(pageErrors,[]);console.log(JSON.stringify({frames:rows.length,trimmed}));
 },{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:90000});
});
