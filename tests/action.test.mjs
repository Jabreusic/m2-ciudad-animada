import test from 'node:test';
import assert from 'node:assert/strict';
import {firstCover,actionModes} from '../src/action.js';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';

test('firstCover finds nearest cover intersection regardless of box order',()=>{
 const a={x:-1,y:.15,z:0,w:.8,h:1.2,d:1.2};
 const b={x:1,y:.15,z:0,w:.8,h:1.2,d:1.2};
 const hit1=firstCover([-3,.9,0],[3,.9,0],[b,a]);
 const hit2=firstCover([-3,.9,0],[3,.9,0],[a,b]);
 assert.ok(hit1&&hit2);
 assert.equal(hit1.box,a);
 assert.equal(hit2.box,a);
 assert.ok(Math.abs(hit1.point[0]-(-1.4))<1e-6);
 assert.equal(firstCover([-3,2.2,0],[3,2.2,0],[a,b]),null);
});

test('all action modes are deterministic when scrubbing forward and backward',()=>{
 for(const mode of Object.keys(actionModes).filter(m=>m!=='off')){
  const p=normalize({
   duration:8,demo:false,
   characters:[{id:'a'},{id:'b'},{id:'c'},{id:'d'}],
   captions:[{id:'act',start:0,end:8,world:mode==='tactical'?'warehouse':'rooftop',actionMode:mode}]
  });
  const samples=[.4,1.6,2.8,4.1,5.9,7.3];
  const fwd=samples.map(t=>direction(p,t));
  const rev=[...samples].reverse().map(t=>direction(p,t)).reverse();
  for(let i=0;i<samples.length;i++){
   assert.deepEqual(rev[i].actors.map(a=>[a.x,a.z,a.action,a.prop]),fwd[i].actors.map(a=>[a.x,a.z,a.action,a.prop]),mode);
   for(const a of fwd[i].actors){
    assert.ok([a.x,a.z,a.worldYaw].every(Number.isFinite),mode);
   }
  }
 }
});

test('tactical shootout places forward central cover and produces shots & audio cues',()=>{
 const p=normalize({
  duration:6,demo:false,
  characters:[{id:'a'},{id:'b'}],
  captions:[{id:'tac',start:0,end:6,world:'warehouse',actionMode:'tactical'}]
 });
 let sawShot=false, sawBoxes=0, sawSprint=false;
 for(let f=0;f<144;f++){
  const s=direction(p,f/24);
  if(s.automatic?.boxes?.length)sawBoxes=Math.max(sawBoxes,s.automatic.boxes.length);
  if(s.automatic?.shots?.length)sawShot=true;
  if(s.actors[0].running)sawSprint=true;
 }
 assert.equal(sawBoxes,3);
 assert.equal(sawShot,true);
 assert.equal(sawSprint,true);
});
