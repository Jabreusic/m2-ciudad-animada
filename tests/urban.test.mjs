import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {urbanSpec,urbanShell} from '../src/urban.js';
import {createBodyRig3D,solveBodyRig3D} from '../src/animation-lab/rig3d/body-rig.js';
import {buildSkinnedGarments} from '../src/animation-lab/rig3d/garment-skin.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const people=JSON.parse(readFileSync('demos/animation-lab/cap03.json','utf8')).characters;
test('Opt-in outfit preserves the character and the untouched default path',()=>{
 for(const a of people){
  const original=structuredClone(a);
  assert.equal(urbanSpec(a),a);
  const b=urbanSpec(a,{cut:'open',room:3,trim:'blue'});
  assert.deepEqual(a,original);
  assert.equal(b.urban.room,1.4);
  assert.equal(b.urban.trim,'#ffad39');
  for(const k of ['id','skin','headwear','anatomy','cartoon9Look','accessory'])assert.equal(b[k],a[k]);
 }
});
test('Jacket and liner keep the same topology and finite geometry at both ease limits',()=>{
 for(const [idx,a] of people.entries())for(const room of [.6,1.4]){
  const rig=createBodyRig3D(urbanSpec(a,{cut:'open',room}),idx),s=rig.skel;
  for(const yaw of [0,45,90,135,180]){
   const solved=solveBodyRig3D(rig,{baseV2:true,bodyYaw:yaw*Math.PI/180,
    leftFootTarget:[-s.footSpread,10,0],rightFootTarget:[s.footSpread,10,0],
    leftHandTarget:[-s.shoulderHalf,170,60],rightHandTarget:[s.shoulderHalf,180,40]},{});
   const m=buildSkinnedGarments(solved,{cartoon9:true}),before=m.shirt.points.map(v=>v.toArray());
   const shell=urbanShell(m.shirt,solved);
   assert.equal(shell.triangles.length,480);
   assert.equal(shell.points.length,274);
   assert.equal(shell.urban.inner.size,35);
   assert.equal(m.longSleeve,true);
   assert.deepEqual(m.shirt.points.map(v=>v.toArray()),before);
   assert.ok(shell.points.every(v=>v.toArray().every(Number.isFinite)));
   assert.ok(solved.telemetry.urban.minArea>.02);
   for(const q of [m.shirt,m.lower]){assert.equal(q.stats.collapsed,0);assert.ok(q.stats.maxWeightError<1e-10)}
  }
 }
});
test('GPU/CPU parity, bare-skin leakage, skeletal invariance and pose timing',{timeout:180000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const result=await evalJS(`(async()=>{
   const {urbanSpec}=await import('/src/urban.js');
   const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');
   const p=await (await fetch('/demos/urban/piloto.json')).json(),actor=p.characters[0];
   const plain=createUnifiedActorRenderer(actor,0),dressed=createUnifiedActorRenderer(urbanSpec(actor,{cut:'open'}),0);
   const cv=document.createElement('canvas');cv.width=320;cv.height=540;
   const g=cv.getContext('2d',{willReadFrequently:true}),rows=[];
   for(const action of ['idle','celebrate','right','sit','crouch'])for(const deg of [0,45,90,135,180]){
    const pose={action,upperAction:action,relYaw:deg*Math.PI/180,elapsed:1.1,cueElapsed:1.1,cueDuration:3,expression:'neutral',spriteWorld:{x:0,y:0,z:0},distance:action==='right'?1.4:0};
    const draw=(fn,backend)=>{
     g.clearRect(0,0,320,540);
     const start=performance.now();
     const r=fn(g,1.1,pose,{...DEFAULT_UNIFIED_RIG_CONFIG,visualBackend:backend});
     const ms=performance.now()-start;
     return {r,ms,data:g.getImageData(0,0,320,540).data};
    };
    const a=draw(plain,'gpu'),b=draw(dressed,'gpu'),cpu=draw(dressed,'cpu'),again=draw(dressed,'gpu');
    let active=0,big=0,alpha=0,repeat=0;
    for(let i=0;i<b.data.length;i+=4){
     if(!b.data[i+3]&&!cpu.data[i+3])continue;
     active++;
     if(b.data[i+3]!==cpu.data[i+3])alpha++;
     if(Math.max(...[0,1,2,3].map(j=>Math.abs(b.data[i+j]-cpu.data[i+j])))>15)big++;
     if([0,1,2,3].some(j=>b.data[i+j]!==again.data[i+j]))repeat++;
    }
    const t=b.r.telemetry;
    rows.push({action,deg,big:big/active,alpha:alpha/active,repeat,original:a.ms,urban:b.ms,cpu:cpu.ms,
     joints:!!a.r.jointWorld&&JSON.stringify(a.r.jointWorld)===JSON.stringify(b.r.jointWorld),
     area:t.urban?.minArea,skin:t.shirt5?.visibleSkin,shoes:t.art4?.shoesIntegrated,backend:t.shirt5?.backend,
     collapsed:t.garmentMesh.lower.collapsed+t.garmentMesh.shirt.collapsed});
   }
   return rows;
  })()`);
  const median=k=>result.map(r=>r[k]).sort((a,b)=>a-b)[12];
  const max=k=>Math.max(...result.map(r=>r[k]));
  console.log({cases:result.length,originalGPU:median('original'),urbanGPU:median('urban'),urbanCPU:median('cpu'),
   gpu:result.filter(r=>r.backend==='gpu').length,maxBig:max('big'),maxAlpha:max('alpha'),maxRepeat:max('repeat')});
  assert.equal(result.length,25);
  assert.ok(result.every(r=>r.backend==='gpu'),'WebGL2 requerido para la comparación real');
  for(const r of result){
   assert.ok(r.area>.02&&r.skin===0&&r.collapsed===0&&r.shoes===2&&r.joints,JSON.stringify(r));
   assert.ok(r.big<.012&&r.alpha<.003&&r.repeat===0,JSON.stringify(r));
  }
  assert.deepEqual(pageErrors,[]);
 },{page:'spatial-2d-rig-lab',probe:'Boolean(window.rig3dLab)',timeout:180000,webgl:true});
});
