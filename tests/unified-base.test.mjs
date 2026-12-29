import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 as V } from '../vendor/three.module.js';
import { ankleForSole,shoeGeometry } from '../src/animation-lab/rig3d/body-rig.js';
test('same rendered sole vertices and contact target are coherent at every yaw and roll',()=>{
 const skel={calfW:17};
 for(const yaw of [0,.7,1.57,2.1,3.14,-1.57])for(const roll of [-.16,0,.22]){
  const g=ankleForSole(skel,roll),toe=new V(Math.sin(yaw),0,Math.cos(yaw)),ankle=toe.clone().multiplyScalar(g.pivot);ankle.y=g.lift;
  const m=shoeGeometry(skel,ankle,toe,roll),min=Math.min(...m.soleVertices.map(v=>v.y));assert.ok(Math.abs(min)<1e-8);
  const contact=m.soleVertices.filter(v=>Math.abs(v.y)<1e-8);assert.equal(contact.length,roll===0?4:2);
  assert.ok(m.soleVertices.every(v=>v.y>=-1e-8));
 }
});
