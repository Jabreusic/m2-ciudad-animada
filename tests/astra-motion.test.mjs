import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {lateralApproach,exchangeWindow} from '../src/animation-lab/rig3d/interaction-track.js';
import {cap03Director} from '../src/animation-lab/rig3d/acting-director.js';

for(const distance of [-153,153])test('Cierre lateral y apoyo '+distance,()=>{
 const at=t=>lateralApproach(t,{start:0,end:3,width:25,distance});
 let prev=at(0),swings=0;
 for(let i=1;i<=360;i++){
  const p=at(i/120);
  assert.ok(p.feet.left.grounded||p.feet.right.grounded);
  for(const key of ['left','right']){
   const a=prev.feet[key],b=p.feet[key];
   if(a.grounded&&b.grounded)assert.equal(a.x,b.x);
   if(a.grounded&&!b.grounded){swings++;assert.ok(Math.abs(p.load)>.95)}
  }
  prev=p;
 }
 assert.equal(swings,6);assert.equal(prev.pelvis,distance);
 assert.deepEqual(at(4),prev);assert.equal(at(-1).x,0);
});
test('El receptor cierra antes de la retirada',()=>{
 for(let i=0;i<=192;i++){
  const w=exchangeWindow(i/24,2.56,3.45,4.36,.42);
  assert.equal(Math.max(w.take,w.give),1);
  assert.equal(w.dual,w.take===1&&w.give===1);
 }
});
test('Escucha y anticipacion reproducibles al retroceder',()=>{
 const seq=Array.from({length:480},(_,i)=>cap03Director.evaluate('ciwa',i/24));
 for(const key of ['prepare','listen','attention','look']){
  assert.ok(seq.some(s=>s[key]>.2),key);
  for(let i=479;i>0;i--){
   assert.equal(cap03Director.evaluate('ciwa',i/24)[key],seq[i][key]);
   assert.ok(Math.abs(seq[i][key]-seq[i-1][key])<.5,key+' '+i);
  }
 }
});
const dir='tests/astra-evidence/';
test('Vaso unificado — Joan y Alex comparten el mismo objeto',{skip:!existsSync(dir+'glass.json')},()=>{
 const frames=JSON.parse(readFileSync(dir+'glass.json'));
 const grip=(actor,side)=>actor?.contacts.find(c=>c.objectId==='lab_glass'&&c.hand===side&&c.weight===1);
 const shared=frames.filter(f=>grip(f.B[5],'right')&&grip(f.B[6],'left'));
 assert.equal(shared.length,10);
 assert.ok(Math.abs(shared.at(-1).t-shared[0].t-9/24)<1e-6);
 for(const {B} of shared)for(const c of [grip(B[5],'right'),grip(B[6],'left')]){
  assert.ok(c.errorWorld*1000<.027&&c.penetration<.01);
 }
});
test('Ciwa — 360 cuadros de malla y contactos', {skip:!existsSync(dir+'Garment-Mesh-Frames.json')||!existsSync(homedir()+'/Downloads/M2-Garment-Mesh/Garment-Mesh-Frames.json')},()=>{
 const {before:a,after:b}=JSON.parse(execFileSync(process.execPath,['tests/astra-motion-metrics.mjs']));
 assert.ok(b.boundaries.mean<a.boundaries.mean*.3&&b.boundaries.peak[0]<1.6);
 assert.ok(b.stop.peak[0]<.55&&b.all.peak[0]<2.6&&b.com.peak[0]<1);
 assert.equal(b.contacts,78);assert.ok(b.error<=.027&&b.sole<1e-6&&b.slip<1e-6&&b.count>=a.count);
});
test('Cafeteria — dos manos, suela y alcance',{skip:!existsSync(dir+'new-scene-sitcom-metrics.json')},()=>{
 const rows=JSON.parse(readFileSync(dir+'new-scene-sitcom-metrics.json')).trajectory;
 assert.equal(rows.length,192);assert.equal(rows.filter(x=>x.cup.dual).length,10);
 for(const [i,r] of rows.entries()){
  assert.ok(r.clearance>1);
  for(const key of ['lia','chris']){
   const a=r.actors[key];
   if(r.cup.dual)assert.equal(a.weight,1);
   if(a.weight===1)assert.ok(a.glassErr<.01&&a.fingers.length===5&&a.fingers.every(v=>Math.abs(v)<.04));
   assert.ok(a.feet.some(f=>f[0])&&a.feet.every(([g,h])=>!g||Math.abs(h)<1e-6));
   if(i)assert.ok(Math.hypot(...a.wrist.map((v,j)=>v-rows[i-1].actors[key].wrist[j]))<14);
  }
 }
});
