import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBodyRig3D,solveBodyRig3D} from '../src/animation-lab/rig3d/body-rig.js';
import {buildSkinnedGarments} from '../src/animation-lab/rig3d/garment-skin.js';
const p=JSON.parse(readFileSync(new URL('../demos/animation-lab/cap03.json',import.meta.url))),idx=p.characters.findIndex(c=>c.id==='ciwa'),rig=createBodyRig3D(p.characters[idx],idx),s=rig.skel;
const render=(yaw,sit)=>buildSkinnedGarments(solveBodyRig3D(rig,{baseV2:true,bodyYaw:yaw,pelvisOffset:[0,-sit*s.legSpan*.46,0],leftFootTarget:[-s.footSpread,10,50*sit],rightFootTarget:[s.footSpread,10,50*sit],leftHandTarget:[-s.shoulderHalf,170,60],rightHandTarget:[s.shoulderHalf,180,40]},{}));
test('shirt and shorts share indexed topology and normalized weights across views and bends',()=>{
 for(const yaw of [0,Math.PI/4,Math.PI/2,Math.PI])for(const sit of [0,.8,1]){
  const m=render(yaw,sit);
  for(const q of [m.shirt,m.shorts]){
   assert.ok(q.stats.vertices>100);assert.ok(q.stats.triangles>200);assert.ok(q.stats.maxWeightError<1e-10);assert.equal(q.stats.collapsed,0);
   const edges=new Map();for(const tri of q.triangles)for(let i=0;i<3;i++){let e=[tri[i],tri[(i+1)%3]].sort((a,b)=>a-b).join(':');edges.set(e,(edges.get(e)||0)+1);}
   assert.ok([...edges.values()].every(n=>n<=2));assert.ok(q.points.every(v=>Number.isFinite(v.x+v.y+v.z)));assert.equal([...edges.values()].filter(n=>n===1).length,q.name==='shirt'?48:40);
  }
 }
});
test('corrective mesh deforms deterministically from the same existing rig bones, not a static sprite',()=>{
 const a=render(0,0),b=render(0,1);assert.notDeepEqual(a.shorts.points,b.shorts.points);assert.deepEqual(b.shorts.points,render(0,1).shorts.points);assert.ok(b.shorts.stats.correctiveVertices>0);
});
