import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../src/project.js';
import {direction,expressions} from '../src/story.js';
import {eyeMotion,mouthMotion} from '../src/face-motion.js';

function setup(fields={},extra={}){
 const c=normalize({demo:false,characters:[{name:'Tito'}],duration:6,captions:[
  {start:0,end:2,actions:['wave'],expressions:['happy'],zone:0},
  {start:2,end:6,actions:['crossed'],expressions:['angry'],zone:0,poseSeconds:1,faceSeconds:.5,...fields}
 ],...extra});
 return t=>direction(c,t).actors[0];
}
test('separate clocks for face and body, deterministic when seeking',()=>{
 const at=setup(),p=at(2.25);
 assert.equal(p.previousFace.expression,'happy');
 assert.equal(p.previousPose.action,'wave');
 assert.equal(p.faceBlend,.5);
 assert.equal(p.actionBlend,.15625);
 assert.equal(at(2.6).previousFace,undefined);
 assert.equal(at(3).previousPose,undefined);
 assert.deepEqual(at(2.25),p);
});
test('zero duration, gaps and changes of location cut cleanly',()=>{
 for(const q of [{zone:5},{start:2.1},{faceSeconds:0,poseSeconds:0}]){
  const a=setup(q)(2.12);
  assert.equal(a.previousPose,undefined);assert.equal(a.previousFace,undefined);
 }
});
test('short shots reach their target before the next change',()=>{
 const at=setup({end:2.15});
 assert.ok(at(2.06).actionBlend<1);
 assert.equal(at(2.14).actionBlend,1);
});
test('actor layers blend in and out inside a shot',()=>{
 const at=setup({},{events:[{type:'actorLayer',actor:0,start:3.2,end:4,upperAction:'point',expression:'shock'}]});
 assert.equal(at(3.25).previousFace.expression,'angry');
 assert.equal(at(3.95).previousFace,undefined);
 assert.equal(at(4.1).previousPose.upperAction,'point');
 assert.equal(at(4.1).previousFace.expression,'shock');
});
test('eyelids, eyebrows and lips remain finite through every expression pair',()=>{
 for(const a of Object.keys(expressions))for(const b of Object.keys(expressions)){
  const x={mood:a},y={mood:b};
  for(const profile of [true,false]){
   const eye=eyeMotion(x,y,.5,profile,1);
   assert.ok(Object.values(eye).every(Number.isFinite));
   assert.ok(eye.height>0);
  }
  const lips=mouthMotion(x,y,.5);
  assert.ok(lips.every(Number.isFinite));
  assert.deepEqual(lips,mouthMotion(y,x,.5));
 }
});
