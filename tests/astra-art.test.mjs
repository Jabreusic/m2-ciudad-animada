import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {decals,stamp,validateArt,syncArt,prepareArt} from '../src/art.js';
import {normalize} from '../src/project.js';
import {validateProject} from '../src/schema.js';
import * as THREE from '../vendor/three.module.js';

const demo=JSON.parse(readFileSync('demos/compositor-m2.json','utf8'));
const clip={id:'a',asset:decals[0].id,actor:0,mode:'shirt',width:.5,start:0,end:5};
test('5 × 12 unique transparent PNGs, no sheets',()=>{
 assert.equal(new Set(decals.map(d=>d.id)).size,60);
 for(let n=1;n<=5;n++)assert.equal(decals.filter(d=>d.group===n).length,12);
 for(const d of decals){
  const b=readFileSync(new URL(d.url));
  assert.equal(b.readUInt32BE(16),384);assert.equal(b.readUInt32BE(20),384);
  assert.equal(b[25],6);assert.ok(!existsSync(new URL('lamina.png',d.url)));
 }
});
test('all catalog assets work in each placement; no external paths, missing actors or invalid timing',()=>{
 for(const d of decals)for(const mode of ['shirt','wall','expression']){
  const k={...clip,asset:d.id,mode,scope:{zone:11},position:[0,0,0]};
  assert.deepEqual(validateArt([k],5,[{}]),[]);
 }
 for(const bad of [{actor:7},{width:-1},{mode:'wall'},{asset:'file:///x'},{start:5},{end:6},{x:NaN}]){
  assert.ok(validateArt([{...clip,...bad}],5,[{}]).length);
 }
 assert.ok(validateArt([clip,clip],5,[{}]).length);
});
test('art round trip preserves compositor, rejects unknown id through project validation',()=>{
 const p=structuredClone(demo);p.metadata.m2Art=[clip];
 assert.deepEqual(validateProject(p).errors,[]);
 assert.deepEqual(normalize(p).metadata,p.metadata);
 p.metadata.m2Art=[{...clip,asset:'unknown'}];
 assert.ok(validateProject(p).errors.some(s=>s.includes('m2Art')));
});
test('bind coordinates stretch on deformation and reject arms, sleeves, back and occluded pixels',()=>{
 const mesh={vertices:[[-.5,0],[.5,0],[-.5,1]].map(([x,y])=>({rest:{x,y,z:1}}))};
 const part={points:[[0,4],[4,4],[0,0]].map(([x,y])=>({x,y,z:2})),tris:[[0,1,2]]};
 const b={w:8,h:4,S:1,x0:0,y0:0,ids:new Uint8Array(32).fill(4),zbuf:new Float32Array(32).fill(2),data:new Uint8ClampedArray(128)};
 const pixels=new Uint8Array(192*192*4).fill(255);
 const run=()=>stamp(mesh,part,b,{width:1,y:-.07},pixels);
 const first=run();assert.ok(first>0);assert.equal(b.data[4*29],0);
 part.points[1].x=8;assert.ok(run()>first);assert.equal(b.data[4*29],255);
 for(const id of [0,5,6,8,9,10,12]){b.ids.fill(id);assert.equal(run(),0)}
 b.ids.fill(4);b.zbuf.fill(3);assert.equal(run(),0);
 b.zbuf.fill(2);mesh.vertices.forEach(v=>v.rest.z=-1);assert.equal(run(),0);
});
test('world scope, joint following, exact end and removal on backward seek',async()=>{
 const list=[{...clip,mode:'expression'},{...clip,id:'w',mode:'wall',scope:{zone:1},position:[0,1,0]}];
 const scene=new THREE.Scene(),camera=new THREE.Camera(),head=[1,2,3];
 const actors=[{sprite:new THREE.Sprite(),unifiedReport:{jointWorld:{head}}}];
 const run=(t,place)=>syncArt(scene,{place},list,t,actors,[{scale:1,pose:{}}],camera);
 globalThis.Image=class{async decode(){}};
 globalThis.document={createElement:()=>({getContext:()=>({drawImage(){},getImageData:()=>({data:[]})})})};
 try{
  await prepareArt({metadata:{m2Art:list},duration:5,characters:[{}]});
  run(0,1);assert.equal(scene.children.length,2);
  head[0]=3;run(1,2);assert.equal(scene.children.length,1);
  assert.equal(scene.children[0].position.x,3);
  run(5,1);assert.equal(scene.children.length,0);
  run(2,1);assert.equal(scene.children.length,2);
 }finally{delete globalThis.Image;delete globalThis.document}
});
