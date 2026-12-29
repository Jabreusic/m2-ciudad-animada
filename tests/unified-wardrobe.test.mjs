import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3 as V} from '../vendor/three.module.js';
import {sneakerGeometry,shoeGeometry,ankleForSole} from '../src/animation-lab/rig3d/body-rig.js';
test('rounded sneaker preserves sole ground contact in six yaw and roll combinations',()=>{
 const skel={calfW:17};for(const yaw of [0,.7,1.57,2.1,3.14,-1.57])for(const roll of [-.16,0,.22]){
  const a=ankleForSole(skel,roll),toe=new V(Math.sin(yaw),0,Math.cos(yaw)),ankle=toe.clone().multiplyScalar(a.pivot);ankle.y=a.lift;
  const g=sneakerGeometry(skel,ankle,toe,roll),min=Math.min(...g.soleVertices.map(v=>v.y));
  assert.equal(g.soleVertices.length,14);assert.ok(g.surfaces.length>40);assert.ok(Math.abs(min)<1e-8);assert.ok(g.soleVertices.every(v=>v.y>=-1e-8));
  assert.ok(g.detail.laces.flat().every(v=>Number.isFinite(v.x+v.y+v.z)));
 }
});
test('toe-off softens forefoot without moving rigid heel or toe ground reference',()=>{
 const skel={calfW:17},roll=.22,toe=new V(0,0,1),a=ankleForSole(skel,roll),ankle=new V(0,a.lift,a.pivot),g=sneakerGeometry(skel,ankle,toe,roll);
 const z15=g.soleVertices[5],rigid=(a.lift-10*Math.cos(roll)-15*Math.sin(roll));
 assert.ok(z15.y<rigid);assert.ok(z15.y>0);
 const old=shoeGeometry(skel,ankle,toe,roll);assert.ok(Math.abs(Math.min(...old.soleVertices.map(v=>v.y))-Math.min(...g.soleVertices.map(v=>v.y)))<1e-8);
});
