import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const next=process.argv[2]==='--next';
const before=read(next?'tests/astra-evidence/Garment-Mesh-Frames.json':join(homedir(),'Downloads/M2-Garment-Mesh/Garment-Mesh-Frames.json'));
const after=read(next?'tests/astra-next/Garment-Mesh-Frames.json':'tests/astra-evidence/'+(process.argv[2]||'Garment-Mesh-Frames')+'.json');
function measure(data){
 const boundaries=[];
 for(const i of [77,144,216,288])for(const id of [1,5]){
  const p=d=>data[i-d].B[id].jointWorld;
  for(const [joint,v] of Object.entries(p(0)))boundaries.push([24*Math.hypot(...v.map((x,j)=>x-2*p(1)[joint][j]+p(2)[joint][j])),i,id,joint]);
 }
 const actor=data.map(f=>f.B[1]),jerks=[],co=[],holds=[];
 let count=0,sole=0,slip=0;
 for(const [i,r] of actor.entries()){
  const b=r.telemetry.balance;
  co.push([b.distance,i]);
  for(const f of b.feet)if(f.grounded){count++;sole=Math.max(sole,Math.abs(f.min))}
  for(const c of r.contacts)if(c.weight>.999)holds.push(c.errorWorld*1000);
  if(!i)continue;
  for(const k of ['left','right']){
   const f=r.worldFeet[k],p=actor[i-1].worldFeet[k];
   if(f.grounded&&p.grounded)slip=Math.max(slip,Math.hypot(f.x-p.x,f.z-p.z)*1000);
  }
  if(i<2)continue;
  for(const [joint,point] of Object.entries(r.jointWorld)){
   const jump=24*Math.hypot(...point.map((x,j)=>x-2*actor[i-1].jointWorld[joint][j]+actor[i-2].jointWorld[joint][j]));
   jerks.push([jump,i,joint]);
  }
 }
 const stats=v=>({mean:v.reduce((s,y)=>s+y[0],0)/v.length,peak:v.sort((a,b)=>b[0]-a[0])[0]});
 return {boundaries:stats(boundaries),all:stats(jerks),head:stats(jerks.filter(j=>j[2]==='head')),head65:jerks.find(j=>j[1]===65&&j[2]==='head')[0],stop:stats(jerks.filter(x=>x[1]===77)),start:stats(jerks.filter(x=>x[1]>=288&&x[1]<=300)),com:stats(co),contacts:holds.length,error:Math.max(...holds),count,sole,slip};
}
console.log(JSON.stringify({before:measure(before),after:measure(after)},null,2));
