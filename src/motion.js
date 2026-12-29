import {roomBounds} from './zones.js';
﻿const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};

// Sample the release pose once per distinct time. No integration from the last
// displayed frame: a seek, a reverse preview and an export use the same arc.
export function settleDrops(world,t,sample){
 const frames=new Map();
 for(const obj of world.objects.values()){
  const r=obj.release;
  if(!r)continue;
  if(!frames.has(r.at))frames.set(r.at,sample(r.at));
  const {actors,set}=frames.get(r.at),p=actors[r.actor];
  if(!p)continue;
  const x=p.x+.38*Math.sin(p.worldYaw),z=p.z+.38*Math.cos(p.worldYaw);
  const floor=r.y??.15, height=Math.max(0,1.45+p.y+p.jump-floor);
  const duration=Math.sqrt(2*height/9.81),age=Math.max(0,t-r.at);
  const u=r.settled?1:(duration?Math.min(1,age/duration):1);
  obj.x=x+((r.x??x)-x)*u;
  obj.z=z+((r.z??z)-z)*u;
  obj.y=floor+height*(1-u*u);
  if(!r.settled&&obj.type==='ball'&&age>duration){
   let dt=age-duration;
   for(let v=9.81*duration*.52;v>.35;v*=.52){
    const span=2*v/9.81;
    if(dt<span){obj.y=floor+dt*(v-4.905*dt);break;}
    dt-=span;
   }
  }
  obj.zone=set.place;
  obj.space=set.space;
  obj.setting=set.setting;
  obj.world=set.world||'';
 }
}

export function stageContacts(cast,cue,world,bindings,combat,visible,x,z){
 const motion=cast.map(()=>({weight:0,distance:0}));
 const fixed=bindings.map((b,i)=>!!(b.anchorPose||b.seatPose||combat.overrides.get(i)?.directed));
 for(const [i,h] of world.handovers){
  const j=h.partner;
  if(!visible[i]||!visible[j]){world.handovers.delete(i);continue;}
  if(h.role!=='give')continue;
  const dx=x[j]-x[i],dz=z[j]-z[i],d=Math.hypot(dx,dz);
  const gap=.56*(cast[i].size+cast[j].size);
  const offset=(d-gap)*h.approach;
  for(const k of [i,j]){
   if(fixed[k])continue;
   const move=offset*(k===i?1:-1)*(fixed[k===i?j:i]?1:.5);
   x[k]+=move*(d?dx/d:1);
   z[k]+=move*(d?dz/d:0);
   motion[k]={distance:Math.abs(move),weight:Math.sin(Math.PI*h.approach)*Math.min(1,Math.abs(d-gap)*2)};
  }
 }
 // Separate along the perpendicular to relative travel. A radial push alone
 // reverses direction halfway through a crossing and makes both bodies pop.
 const paths=cast.map((_,i)=>{
  const a=cue?.blocking?.[i];
  return a?.manual&&!fixed[i]?[a.endX-a.x,a.endZ-a.z]:[0,0];
 });
 for(let pass=0;pass<8;pass++){
  let changed=false;
  for(let i=0;i<cast.length;i++)for(let j=i+1;j<cast.length;j++){
   if(!visible[i]||!visible[j]||fixed[i]&&fixed[j]||bindings[i].seatPose||bindings[j].seatPose)continue;
   if(world.handovers.get(i)?.partner===j||combat.overrides.has(i)&&combat.overrides.has(j))continue;
   if([i,j].some(k=>['hug','grapple'].includes(cue?.actions[k])))continue;
   const gap=.5*(cast[i].size+cast[j].size);
   const dx=x[j]-x[i],dz=z[j]-z[i],dist=Math.hypot(dx,dz);
   const vx=paths[j][0]-paths[i][0],vz=paths[j][1]-paths[i][1],v=Math.hypot(vx,vz);
   let nx=dist?dx/dist:1,nz=dist?dz/dist:0,push=gap-dist;
   if(v>.01&&pass===0){
    nx=-vz/v;nz=vx/v;
    const side=dx*nx+dz*nz,along=Math.abs((dx*vx+dz*vz)/v);
    if(side<0){nx=-nx;nz=-nz;}
    push=gap*(1-smooth((along/gap-.32)/1.25))-Math.abs(side);
    if(dist<gap)push=Math.max(push,Math.sqrt(gap*gap-along*along)-Math.abs(side));
   }
   if(!(push>.0001))continue;
   const movingI=Math.hypot(...paths[i])>.01,movingJ=Math.hypot(...paths[j])>.01;
   const weight=fixed[i]?0:fixed[j]?1:movingI===movingJ?.5:movingI?1:0;
   for(const [k,f] of [[i,-weight],[j,1-weight]]){
    if(!f)continue;
    const bounds=roomBounds(cue?.world);
    x[k]=clamp(x[k]+nx*f*push,-(bounds?.width??6),bounds?.width??5.6);
    z[k]=clamp(z[k]+nz*f*push,bounds?.back??-1.22,2.96);
   }
   changed=true;
  }
  if(!changed)break;
 }
 return motion;
}
