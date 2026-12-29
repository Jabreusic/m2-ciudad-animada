import test from 'node:test';
import assert from 'node:assert/strict';
import {joinedYoke} from '../src/character-limbs-v4.js';
import {inertialOffset,hermiteScalar} from '../src/animation-lab/rig3d/continuity.js';
test('weighted yoke remains finite and follows bent hip/knee in front/profile/3-4',()=>{
 for(const w of [1,.7,.2]){
  const hips=[[160-12*w,250],[160+12*w,250]],knees=[[130,310],[185,307]],waist=[[140,239],[180,239]],root=joinedYoke(waist,hips,knees,[12,12]),bent=joinedYoke(waist,hips,[[105,275],[199,299]],[12,12]);
  assert.ok(root.length>=3);assert.ok(root.flat().every(Number.isFinite));assert.notDeepEqual(root,bent);
 }
});
test('inertial offset preserves incoming velocity and vanishes with zero derivative',()=>{
 const d=8,v=-12,t=.4,e=1e-6;
 assert.equal(inertialOffset(d,v,0,t),d);
 assert.ok(Math.abs((inertialOffset(d,v,e,t)-d)/e-v)<.001);
 assert.ok(Math.abs(inertialOffset(d,v,t,t))<1e-9);
 assert.ok(Math.abs(inertialOffset(d,v,t-e,t)/e)<.001);
 assert.equal(hermiteScalar(2,7,3,1,0,.5),2);assert.equal(hermiteScalar(2,7,3,1,1,.5),7);
});
