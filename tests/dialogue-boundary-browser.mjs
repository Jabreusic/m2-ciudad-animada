import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const p=JSON.parse(fs.readFileSync('demos/dialogue-continuity-validation.json','utf8'));
const files=['src/dialogue-staging.js','src/animation-lab/rig3d/unified-renderer.js','src/animation-lab/rig3d/performance-channels.js','src/animation-lab/rig3d/body-rig.js'];
const times=p.captions.slice(1).flatMap(q=>[q.start-.001,q.start+.001,q.start+.042,q.start+.13,q.start+.28]);
const out={};
for(const mode of process.argv.includes('--compare')?['before','after']:['after']){
 const overrides=mode==='before'?new Map(files.map(f=>[f,execFileSync('git',['show','435b7b4:'+f])])):new Map();
 out[mode]=await withComparatorPage(async({evalJS,pageErrors})=>{
  const r=await evalJS('(async()=>{const p='+JSON.stringify(p)+',times='+JSON.stringify(times)+';await M2.setProject(p);M2.resize(960,540);const E=M2.engine;return times.map(t=>{E.renderAt(t);return {t,actors:E.actors.map((a,i)=>({id:p.characters[i].id,head:a.unifiedReport?.headYaw,used:a.unifiedReport?.used,attention:E.sceneState.actors[i].attentionYaw,action:E.sceneState.actors[i].action,actionAge:E.sceneState.actors[i].actionElapsed,hand:a.unifiedReport?.handTargets,joints:a.unifiedReport?.jointWorld}))}})})()');assert.deepEqual(pageErrors,[]);return r;
 },{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:120000,overrides});
}
const changes=(mode)=>out[mode].filter((_,i)=>i%5===0).flatMap((x,j)=>x.actors.map((a,i)=>{const b=out[mode][j*5+1].actors[i];return{t:x.t,id:a.id,head:Math.abs(b.head-a.head),sameAction:a.action===b.action,age:a.actionAge,nextAge:b.actionAge}}));
const before=out.before?changes('before'):[],after=changes('after');assert.ok(out.after.every(q=>q.actors.every(a=>a.used&&Number.isFinite(a.head))));
const max=x=>Math.max(...x.map(a=>a.head));console.log(JSON.stringify({beforeMax:max(before),afterMax:max(after),before,after},null,2));
assert.ok(max(after)<.07);if(out.before)assert.ok(max(before)>.25);
const contactJump=mode=>{
 const r=out[mode],i=r.findIndex(row=>Math.abs(row.t-8.849)<1e-4);
 return Math.max(...['lefthand','righthand'].map(k=>Math.hypot(...r[i].actors[1].joints[k].map((v,j)=>v-r[i+1].actors[1].joints[k][j]))));
};
console.log({ciwaHandBefore:out.before?contactJump('before'):null,ciwaHandAfter:contactJump('after')});
if(out.before)assert.ok(contactJump('before')>.6);assert.ok(contactJump('after')<.05);
fs.mkdirSync('evidence/eye-lab',{recursive:true});fs.writeFileSync('evidence/eye-lab/Trio-Boundary-QA.json',JSON.stringify(out,null,2));
