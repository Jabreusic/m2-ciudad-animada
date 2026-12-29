import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {parseProjectText} from '../src/project-import.js';
import {buildCapabilitiesManifest,validateProject} from '../src/schema.js';

const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const load=f=>parseProjectText(read('demos/'+f));
test('guide example matches the importable project and current vocabulary',()=>{
 const text=read('GUIA-IA.md');
 const example=parseProjectText(text.split('```json')[1].split('```')[0]);
 assert.deepEqual(example,load('guia-30.json'));
 assert.equal(validateProject(example).ok,true);
 const cap=buildCapabilitiesManifest();
 for(const key of ['idleModes','cameras','actions','objectTypes','eventTypes','props','expressions','worldArchetypes']){
  for(const code of cap[key])assert.ok(text.includes('`'+code+'`'),code);
 }
 const p=normalize(example);
 assert.equal(direction(p,5).actors[0].prop,'bag');
 assert.equal(direction(p,7).actors[1].prop,'bag');
});
test('all examples retain their normalized data and finite poses',()=>{
 const files=fs.readdirSync(new URL('../demos/',import.meta.url)).filter(f=>f.endsWith('.json'));
 for(const file of files){
  const p=normalize(load(file));
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(p))),p,file);
  for(let f=0;f<p.duration*24;f++){
   const {actors}=direction(p,f/24);
   for(const a of actors)assert.ok([a.x,a.y,a.z,a.jump,a.worldYaw].every(Number.isFinite),file);
  }
 }
});
test('gestures alternate, respect speakers and survive seeking',()=>{
 const p=normalize(load('gestos-espera.json')),seen=new Set();
 for(let frame=0;frame<24*p.duration;frame++){
  const t=frame/24,poses=direction(p,t).actors;
  const active=poses.filter(a=>a.idle?.weight>0);
  assert.ok(active.length<=1);
  for(const a of active){assert.equal(a.speaking,false);seen.add(a.idle.gesture)}
  assert.deepEqual(poses.map(a=>a.idle),direction(p,t).actors.map(a=>a.idle));
 }
 assert.ok(seen.has('scratchHead')&&seen.size>=4);
});
test('scene override, held objects and directed gaze take priority',()=>{
 const p=normalize({duration:9,demo:false,characters:[{},{},{}],captions:[
  {start:0,end:3,idleMode:'off'},
  {start:3,end:9,props:['cup','none','none'],layers:[null,{lookAt:[2,1]},{headAction:'nod'}]}
 ]});
 assert.ok(direction(p,1).actors.every(a=>!a.idle));
 for(let i=72;i<216;i++){
  const a=direction(p,i/24).actors;
  assert.ok(a.every(v=>!v.idle?.weight));
  // A cut in the same room blends facing directions for the first 0.28 s.
  assert.ok(Number.isFinite(a[1].worldYaw));
  if(i/24>=3.28)assert.ok(Math.abs(a[1].worldYaw-Math.atan2(2-a[1].x,1-a[1].z))<1e-6);
 }
});

import {syncGuideCatalog} from '../sync-guide-catalog.mjs';
import {cameraTarget} from '../src/story.js';
import {getActorWorldScale} from '../src/character-v3.js';
import {modularFurniture} from '../src/anchors.js';
import {objectTypes} from '../src/world-state.js';
test('catalog rows are generated from the real capability registry, not incidental mentions',()=>{
 const text=read('GUIA-IA.md');
 assert.equal(syncGuideCatalog(text),text.replace(/\r\n/g,'\n'));
 const c=buildCapabilitiesManifest();
 assert.deepEqual(c.dynamicActorCameras,['actor2','actor3','actor4','actor5','actor6','actor7']);
 for(const [i,key] of c.dynamicActorCameras.entries()){assert.equal(cameraTarget(key,8),i+2);assert.equal(cameraTarget(key,i+2),-1);}
 assert.ok(Object.hasOwn(objectTypes,'drawerCabinet')&&!Object.hasOwn(modularFurniture,'drawerCabinet'));
 assert.ok(Object.hasOwn(objectTypes,'domino'));
 assert.ok(Math.abs(getActorWorldScale({size:1.2,anatomy:{height:1.1}})-1.188)<1e-8);
 const p=JSON.parse(read('demos/animation-lab/cap03.json'));
 assert.equal(p.characters.find(x=>x.name==='Cris').id,'chris');
 assert.ok(text.lastIndexOf('### Revisión final antes de entregar')>text.lastIndexOf('## Elasticidad expresiva Cartoon9'));
});
