import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {home,hasDoor} from '../src/home-catalog.js';
import {homeModel} from '../src/home-models.js';
import {normalize} from '../src/project.js';
import {evaluateWorldState} from '../src/world-state.js';
const demo=JSON.parse(fs.readFileSync(new URL('../demos/hogar.json',import.meta.url)));
const reload=p=>normalize(JSON.parse(JSON.stringify(p)));
test('every appliance has finite geometry at both ends of its motion',()=>{
 for(const type of Object.keys(home)){
  const model=homeModel(type);
  for(const u of [0,1]){
   model.updateHome(2,true,u);
   model.updateMatrixWorld(true);
   let count=0;
   model.traverse(n=>{
    if(!n.isInstancedMesh)return;
    count+=n.count;
    assert.ok(n.matrixWorld.elements.every(Number.isFinite));
    assert.ok(n.instanceMatrix.array.every(Number.isFinite));
   });
   assert.ok(count>4,type);
  }
 }
});
test('showcase survives save and reopen, including all hinges and the countertop',()=>{
 const p=normalize(demo),saved=reload(p);
 for(const cue of p.captions.slice(1)){
  const t=cue.start+1.5;
  const objects=evaluateWorldState(saved,t).objects;
  assert.deepEqual(objects,evaluateWorldState(p,t).objects);
  const item=objects.get(cue.focusObject);
  assert.notEqual(item.state,'hidden');
  if(item.y>1)assert.notEqual(objects.get('meseta').state,'hidden');
  if(hasDoor(item.type))assert.equal(item.opening,1);
 }
});
test('interrupted hinge, power and same-time event order survive scrubbing',()=>{
 const p=reload(normalize({objects:[{id:'x',type:'washer',yaw:70,scale:1.2,setting:'laia'}],
  events:[['turnOn',1],['open',2],['close',2.275],['turnOff',3],['hide',4],['show',4]].map(([type,at])=>({type,at,objectId:'x'}))}));
 const obj=t=>evaluateWorldState(p,t).objects.get('x');
 assert.equal(obj(4).state,'intact');
 assert.equal(obj(3).powered,false);
 assert.equal(obj(2).powered,true);
 assert.equal(obj(3).opening,0);
 assert.ok(Math.abs(obj(2.275).opening-.5)<1e-6);
 assert.equal(obj(1).yaw,70);assert.equal(obj(1).scale,1.2);
});
