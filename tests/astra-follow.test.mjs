import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {audit,checkActing} from '../src/animation-lab/rig3d/acting-audit.mjs';
import {lateralApproach} from '../src/animation-lab/rig3d/interaction-track.js';
const read=p=>JSON.parse(readFileSync(p));
const dir='tests/astra-next/';
const evidence=(title,name,check)=>test(title,{skip:!existsSync(dir+name)},()=>check(read(dir+name)));
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));

test('Transferencia de peso previa al apoyo simple y cierre estable',()=>{
 for(const sign of [-1,1]){
  const at=t=>lateralApproach(t,{start:0,end:3,width:22,distance:153*sign,transfer:.303});
  let last=at(0);
  for(let i=1;i<=720;i++){
   const p=at(i/240);
   for(const [side,k] of [[-1,'left'],[1,'right']]){
    if(!p.feet[k].grounded)assert.ok(p.load*side<-.99);
    if(last.feet[k].grounded&&p.feet[k].grounded)assert.equal(last.feet[k].x,p.feet[k].x);
   }
   assert.ok(Math.abs(last.pelvis-p.pelvis)<2);
   last=p;
  }
  assert.equal(last.pelvis,sign*153);
 }
});
evidence('Ciwa — salto de cabeza, pinzas, masa y suelas','Garment-Mesh-Frames.json',frames=>{
 assert.equal(frames.length,360);
 const {before,after}=JSON.parse(execFileSync(process.execPath,['tests/astra-motion-metrics.mjs','--next']));
 assert.ok(after.head65<1&&after.head.peak[0]<1.5&&after.all.peak[0]<before.all.peak[0]);
 assert.ok(after.com.peak[0]<=.96&&after.sole<1e-6&&after.slip<1e-6);
 assert.equal(after.contacts,78);assert.ok(after.error<=.027);
 const holds=rows=>rows.flatMap((f,i)=>f.B[1].contacts.filter(c=>c.weight>.999).map(c=>[i,c.hand,c.objectId]));
 assert.deepEqual(holds(frames),holds(read('tests/astra-evidence/Garment-Mesh-Frames.json')));
});
const arms=(d,f,id,side)=>d[f].actors.find(a=>a.id===id).arms.find(a=>a.side===side);
evidence('Joan — frenado de palma, voz y continuidad del montaje','chapter.json',d=>{
 const baseline=read('tests/astra-evidence/chapter.json');
 const track=frames=>frames.map(f=>[f.frame,f.cue,...f.actors.map(a=>[a.id,a.voice,a.viseme])]);
 assert.equal(d.length,480);assert.deepEqual(track(d),track(baseline));
 const stats=audit(d);checkActing(stats);
 assert.ok(stats.maxima.palm.value<12&&stats.maxima.wrist.value<9);
 assert.ok(dist(arms(d,248,'joan',-1).palm,arms(d,247,'joan',-1).palm)<9);
});
evidence('Alex — encuadre aislado reproduce el brazo del montaje','alex.json',rows=>{
 const d=read(dir+'chapter.json');
 assert.equal(rows.length,72);
 for(const r of rows)assert.deepEqual(arms([r],0,'alex',1),arms(d,r.frame,'alex',1));
 const plate=i=>d[i].actors.find(a=>a.id==='alex').contacts.some(c=>c.kind==='plate');
 assert.ok(plate(367)&&!plate(368));
 for(const k of ['palm','elbow','wrist'])assert.ok(dist(arms(d,367,'alex',1)[k],arms(d,368,'alex',1)[k])<.25);
});
evidence('Cafetería — doble agarre, descansos activos y alcance','new-scene-sitcom-metrics.json',({trajectory:r})=>{
 assert.equal(r.length,480);assert.equal(r.filter(x=>x.cup.dual).length,10);
 for(const id of ['lia','chris']){
  const a=r.map(x=>x.actors[id]);
  for(const [i,x] of a.entries()){
   assert.ok(r[i].clearance>1&&x.outside<=.96);
   if(r[i].cup.dual)assert.equal(x.weight,1);
   if(x.weight===1)assert.ok(x.glassErr<.001&&x.fingers.length===5&&x.fingers.every(v=>Math.abs(v)<.04));
   if(i)assert.ok(dist(x.wrist,a[i-1].wrist)<14);
   assert.ok(x.feet.some(f=>f[0])&&x.feet.every(([on,h])=>!on||Math.abs(h)<1e-6));
  }
  for(const key of ['elbow','idleElbow']){
   const hold=a.slice(192).map(x=>x[key]);
   assert.ok(Math.max(...hold.map(v=>dist(v,hold[0])))>3);
  }
 }
});

evidence('Transferencia lateral ? velocidad de hombro y codo en espacio com?n','new-scene-sitcom-metrics.json',({trajectory:r})=>{
 const prior=read(dir+'prior/new-scene-sitcom-metrics.json').trajectory;
 const ref=read('tests/astra-evidence/new-scene-sitcom-metrics.json').trajectory;
 for(const id of ['lia','chris']){
  assert.equal(prior.length,480);
  for(let i=0;i<192;i++)assert.ok(dist(prior[i].actors[id].wrist,ref[i].actors[id].wrist)<1e-6);
  for(const key of ['shoulder','elbow','idleElbow']){
   const points=r.map(x=>x.actors[id]).map(a=>[a.rootX+a[key][0],...a[key].slice(1)]);
   const peak=Math.max(...points.slice(1).map((p,i)=>dist(p,points[i])));
   assert.ok(peak<17,id+' '+key+' '+peak);
  }
 }
});