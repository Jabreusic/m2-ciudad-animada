import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../src/project.js';
const read=name=>readFileSync(new URL('../demos/integracion/'+name,import.meta.url));
const json=name=>JSON.parse(read(name+'.json'));
test('El editor conserva el perfil de Kenji y el original de Ciwa',()=>{
 const [a,b]=normalize(json('escena')).characters;
 assert.equal(a.visualProfile,'anime');
 assert.equal(a.face.jawShape,'sharp');
 assert.equal(b.visualProfile,undefined);
 const {before,after}=json('control');
 assert.equal(before.length,15);
 assert.deepEqual(before,after);
});
test('La actuación coincide en ambos modos y el apoyo no invierte el giro',()=>{
 const pose=({t,action,head,yaw,seat,sit})=>({t,action,head,yaw,seat,sit});
 const cpu=json('cpu').rows,gpu=json('gpu').rows;
 assert.deepEqual(cpu.map(pose),gpu.map(pose));
 for(const rows of [cpu,gpu]){
  assert.equal(rows.length,240);
  assert.ok(rows.some(x=>x.contact>0)&&rows.some(x=>x.print>0));
  assert.ok(rows.filter(x=>x.seat).length>48);
  for(const r of rows){
   assert.ok(!r.seat||Math.cos(r.yaw)>.7);
   assert.equal(r.gaps,0);
   assert.deepEqual(r.rig,[true,true]);
   assert.equal(r.shorts,2);
   assert.deepEqual(r.collapsed,[0,0]);
  }
 }
});
// Version 0 boxes from the editor's own AVC/AAC muxer.
for(const mode of ['cpu','gpu'])test(mode+' · pistas de vídeo y audio',()=>{
 const b=read(mode+'.mp4'),av=json(mode+'-av');
 const u=i=>b.readUInt32BE(i);
 const box=(name,from)=>{
  const i=b.indexOf(name,from);
  assert.ok(i>=0,name);
  return i;
 };
 const movie=box('mvhd',box('moov',0)),video=box('mdhd',movie),audio=box('mdhd',video+4);
 const timing=box('stts',video);
 assert.equal(u(timing+8),1);
 assert.equal(u(timing+12),240);
 assert.equal(u(video+16)/u(timing+16),24);
 assert.equal(u(video+20)/u(video+16),10);
 assert.equal(u(audio+16),48000);
 assert.ok(Math.abs(u(audio+20)-480000)<1024);
 assert.equal(u(box('elst',video)+12)/u(movie+16),10);
 assert.equal(av.decoded,240);
 assert.equal(av.audio,10);
 assert.ok(av.offsets.length===4&&av.offsets.every(x=>Number.isFinite(x)&&Math.abs(x)<1000/24));
});
