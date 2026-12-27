import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {direction} from '../src/story.js';
import {normalize} from '../src/project.js';

const demo=JSON.parse(fs.readFileSync(new URL('../demos/prueba-movimiento.json',import.meta.url)));
const show=normalize(demo);
const at=t=>direction(show,t);
test('same poses when scrubbing in reverse',()=>{
 const frames=Array.from({length:240},(_,k)=>at(k/24));
 for(let k=239;k>=0;k--)assert.deepEqual(at(k/24),frames[k]);
});
test('one ball, two hands and an unrelated event before contact',()=>{
 const c=normalize({...demo,events:[...demo.events,{type:'changeOutfit',actor:0,at:1.9,color:'#445566'}]});
 for(const t of [1.7,1.99,2,2.1,3.9]){
  const {actors,worldState}=direction(c,t);
  assert.equal(worldState.objects.get('pelota').owner,t<2?0:1);
  assert.equal(actors.filter(a=>a.prop==='ball').length,1);
  assert.equal(actors[t<2?0:1].propColor,'#f89431');
  if(t<2.2)assert.equal(worldState.handovers.size,2);
 }
});
test('drop follows gravity, bounces and rests at the release location',()=>{
 const ball=t=>at(t).worldState.objects.get('pelota');
 assert.equal(ball(4).owner,-1);
 assert.ok(ball(4.1).y>ball(4.35).y);
 assert.ok(ball(4.7).y>ball(4.52).y);
 assert.equal(ball(9).y,.15);
 assert.equal(ball(9).x,ball(4).x);
 assert.equal(ball(9).space,'inside');
});
test('manual paths cross at different depths without snapping',()=>{
 let prev;
 for(let i=0;i<180;i++){
  const [a,b]=at(6+i/60).actors;
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.999);
  if(prev)assert.ok(Math.abs(a.z-prev.z)<.1);
  prev=a;
 }
});
test('one jump settles even on a long shot',()=>{
 const c=normalize({demo:false,captions:[{start:0,end:5,actions:['jump']}]});
 assert.ok(direction(c,.5).actors[0].jump>.4);
 for(const t of [1,1.6,2.7,4.5])assert.equal(direction(c,t).actors[0].jump,0);
});
test('layer locomotion moves through hidden actors then stops',()=>{
 const c=normalize({demo:false,captions:[{start:0,end:5,blocking:[{},{visible:false}]}],
 events:[{type:'actorLayer',actor:0,start:1,end:3,locomotion:'runRight'}]});
 const a=t=>direction(c,t).actors[0];
 assert.ok(a(2).walking);
 assert.ok(Math.abs(a(4).x-a(0).x-3.56)<.001);
 assert.equal(a(4).walking,false);
});
test('a stale prop cannot clone a phone after a transfer or an invalid second give',()=>{
 const c=normalize({...demo,objects:[{id:'pelota',type:'phone',owner:0}],
 captions:[{start:0,end:8,props:['phone','none']}],
 events:[demo.events[0],{...demo.events[0],at:5}]});
 assert.deepEqual(direction(c,5).actors.map(a=>a.prop),['none','phone']);
 assert.equal(direction(c,5).worldState.handovers.size,0);
});
