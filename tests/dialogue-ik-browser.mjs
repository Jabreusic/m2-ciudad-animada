import assert from 'node:assert/strict';import fs from 'node:fs';import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const p=JSON.parse(fs.readFileSync('demos/dialogue-continuity-validation.json','utf8'));
const out=await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS('(async()=>{const p='+JSON.stringify(p)+';await M2.setProject(p);M2.resize(960,540);let E=M2.engine;const sample=t=>{E.renderAt(t);return E.actors.map(a=>({used:a.unifiedReport?.used,angles:a.unifiedReport?.temporalArmState?.arms,joints:a.unifiedReport?.jointWorld}))};const forward=[];for(let i=0;i<=58;i++)forward.push(sample(i/24));const seek=sample(52/24);await M2.setProject(p);E=M2.engine;const cold=sample(52/24);return{forward,seek,cold};})()');assert.deepEqual(pageErrors,[]);return r;
},{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:300000});
assert.deepEqual(out.seek,out.forward[52]);assert.deepEqual(out.cold,out.forward[52]);
let maxAngle=0,maxHand=0,minGap=Infinity;
for(let i=0;i<out.forward.length;i++)for(let j=0;j<3;j++){const a=out.forward[i][j];assert.ok(a.used&&a.angles);for(const side of ['left','right']){const v=a.angles[side].joint;minGap=Math.min(minGap,v.gap);if(i){const b=out.forward[i-1][j];maxAngle=Math.max(maxAngle,...v.angles.map((n,k)=>Math.abs(n-b.angles[side].joint.angles[k])));maxHand=Math.max(maxHand,Math.hypot(...a.joints[side+'hand'].map((n,k)=>n-b.joints[side+'hand'][k])));}}}
assert.ok(maxAngle<=12.501);assert.ok(minGap>-.02);assert.ok(maxHand<.20);
console.log({maxAngle,maxHand,minGap,seek:'identical',frames:out.forward.length});
