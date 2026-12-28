import {modularFurniture} from './anchors.js';
import {home} from './home-catalog.js';
import {getActorWorldScale,getActorWidthFactor} from './character-v3.js';

const sizes={
 chair:[.52,1.02,.52],table:[1.1,.76,.68],box:[.48,.42,.48],gift:[.44,.4,.44],
 wardrobe:[1.2,2.1,.68],chest:[.64,.57,.42],crate:[.64,.52,.52],
 barrel:[.56,.84,.56],barricade:[1.5,.72,.24],counter:[2.5,1.13,.88]
};
export function stageSolids(set,state){
 const solids=[];
 function add(id,x,z,w,h,d,yaw=0,y=0,seatHeight){
  if(y>2.6||y+h<.17)return;
  solids.push({id,x,z,w:w/2,d:d/2,base:y,seatHeight,top:y+h,c:Math.cos(yaw),s:Math.sin(yaw)});
 }
 for(const o of state.objects.values()){
  if(o.owner>=0||o.containerId||['hidden','stored','consumed','broken'].includes(o.state)||
    o.setting&&o.setting!==set.setting||o.zone>=0&&o.zone!==set.place||
    o.space&&o.space!=='any'&&o.space!==set.space||
    o.world&&o.world!==set.world&&o.world!==set.customWorld?.id)continue;
  const f=modularFurniture[o.type],appliance=home[o.type],k=o.scale??1;
  const [w,h,d]=sizes[o.type]??(f?[f.w,f.h,f.d]:appliance?.[2]>=1.5?[appliance[3],appliance[2],1]:[]);
  if(!o.collider&&!w)continue;
  add(o.id,o.x,o.z,(o.collider?.w??w)*k,(h??1)*k,(o.collider?.d??d)*k,(o.yaw||0)*Math.PI/180,o.y,o.type==='chair'?o.y+.515*k:undefined);
 }
 // Built-in sets use baked meshes instead of editable world objects.
 if(set.world==='casaCiwaInt'){
  add('ciwa_sofa',-1.2,-2.72,3.6,1.34,1.1,.06,0,.79);
  add(null,2.5,-2,2.2,.8,1.1,-.04);
  add(null,4.1,-3.7,1.9,3.05,.65);
 }else if(set.world==='casaCrisInt'){
  add('cris_sofa',-.4,-2.72,3.88,1.39,1.12,0,0,.91);
  add(null,-.4,-1.15,1.8,.56,.85);
  add(null,-3.4,-3.5,1.68,1.09,.78);
 }else if(set.world==='restauranteComedor'){
  for(const [x,z,n] of [[-3.6,-1.7,1],[.1,-1.4,2]]){
   add(null,x,z,1.64,.88,1.64);
   add('rest_mesa'+n+'_izq',x-.98,z,.48,1.14,.52);
   add('rest_mesa'+n+'_der',x+.98,z,.48,1.14,.52);
  }
  add(null,3.8,-2.45,2.92,1.18,1.02);
 }
 set.customWorld?.furniture?.forEach((o,i)=>{
  const f=modularFurniture[o?.type];
  if(!f)return;
  const table=['table','desk','workbench'].includes(o.type);
  add(o.id||'furn_'+(i+1),+o.x||0,Number.isFinite(+o.z)?+o.z:-2.2,table?1.8:f.w,f.h,table?.9:f.d,+o.yaw||0);
 });
 for(const o of set.customWorld?.props||[]){
  if(o?.h>=.35&&o.w>=.2)add(null,+o.x||0,+o.z||-2,o.w,o.h,o.d||o.w,+o.rotY||0,(+o.y||.5)-o.h/2);
 }
 return solids;
}
export function seatSolid(boxes,seat){
 if(seat?.mode!=='sit')return;
 const id=String(seat.id).replace(/^(ciwa|cris)_sofa_(left|center|right)$/,'$1_sofa');
 return boxes.find(b=>b.id===id);
}
export function actorRadius(actor){
 return .33*getActorWorldScale(actor)*Math.sqrt(getActorWidthFactor(actor));
}
const local=(b,p)=>[(p.x-b.x)*b.c-(p.z-b.z)*b.s,(p.x-b.x)*b.s+(p.z-b.z)*b.c];
const world=(b,x,z)=>({x:b.x+x*b.c+z*b.s,z:b.z-x*b.s+z*b.c});
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Clip a segment against the two local slabs of an expanded, rotated footprint.
function entry(b,a,end,r){
 const p=local(b,a),q=local(b,end);
 let lo=0,hi=1;
 for(let i=0;i<2;i++){
  const half=(i?b.d:b.w)+r-1e-7,v=q[i]-p[i];
  if(Math.abs(v)<1e-9){
   if(Math.abs(p[i])>=half)return Infinity;
   continue;
  }
  const t=(-half-p[i])/v,u=(half-p[i])/v;
  lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
  if(lo>=hi)return Infinity;
 }
 return lo;
}
export function clearMark(p,boxes,r){
 if(!boxes.some(b=>entry(b,p,p,r)===0))return p;
 let best,dist=Infinity;
 for(const b of boxes){
  const [x,z]=local(b,p),w=b.w+r,d=b.d+r;
  for(const u of [-w,x,w])for(const v of [-d,z,d]){
   const q=world(b,u,v),delta=length(p,q);
   if(delta<dist&&!boxes.some(o=>entry(o,q,q,r)===0)){best=q;dist=delta}
  }
 }
 return best??p;
}

// A* over visible corners. Recompute from the authored marks for random access.
function path(start,end,boxes,r){
 const clear=(p,q)=>!boxes.some(b=>entry(b,p,q,r)<1);
 if(clear(start,end))return [start,end];
 const nodes=[start,end];
 for(const b of boxes)for(const x of [-1,1])for(const z of [-1,1]){
  const p=world(b,x*(b.w+r),z*(b.d+r));
  if(clear(p,p))nodes.push(p);
 }
 const cost=nodes.map(()=>Infinity),prev=[],done=new Set();
 cost[0]=0;
 while(true){
  let i=-1,min=Infinity;
  nodes.forEach((p,j)=>{
   const score=cost[j]+length(p,end);
   if(!done.has(j)&&score<min){i=j;min=score}
  });
  if(i<0)return [start,start];
  if(i===1){
   const route=[];
   for(;i!=null;i=prev[i])route.unshift(nodes[i]);
   return route;
  }
  done.add(i);
  nodes.forEach((p,j)=>{
   if(done.has(j))return;
   const d=cost[i]+length(nodes[i],p);
   if(d<cost[j]&&clear(nodes[i],p)){cost[j]=d;prev[j]=i}
  });
 }
}
export function walkRoute(a,b,u,boxes,r,seats=[]){
 // Only enter the seat through its front edge, and only on the final approach.
 function mark(p){
  const seat=seats.find(s=>length(s,p)<.035);
  const support=seatSolid(boxes,seat);
  if(!support)return {gate:clearMark(p,boxes,r)};
  const gate=world(support,local(support,p)[0],support.d+r);
  if(boxes.some(o=>o!==support&&entry(o,p,gate,r)<1))return {gate:clearMark(p,boxes,r)};
  return {gate,support};
 }
 const from=mark(a);
 if(length(a,b)<1e-6){
  const p=from.support?a:from.gate;
  return {...p,dx:0,dz:0,total:0,support:from.support};
 }
 const to=mark(b);
 let points=path(from.gate,to.gate,boxes,r);
 if(from.support)points.unshift(a);
 if(to.support&&points.at(-1)===to.gate)points.push(b);
 const spans=points.slice(1).map((p,i)=>length(points[i],p));
 const total=spans.reduce((sum,v)=>sum+v,0);
 let remaining=total*u;
 for(let i=0;i<spans.length;i++){
  if(remaining>spans[i]&&i+1<spans.length){remaining-=spans[i];continue}
  const p=points[i],q=points[i+1],k=remaining/(spans[i]||1),dx=q.x-p.x,dz=q.z-p.z;
  return {x:p.x+k*dx,z:p.z+k*dz,dx,dz,total,support:i===0&&from.support||i===spans.length-1&&to.support};
 }
}

// Clearance from a sprite's center along the screen horizontal, in world units.
export function armClearance(boxes,pose,yaw){
 const limit=dir=>{
  const end={x:pose.x+dir*Math.cos(yaw),z:pose.z-dir*Math.sin(yaw)};
  let d=1;
  for(const b of boxes){
   if(b.top<pose.y+pose.jump+.65||b.base>pose.y+pose.jump+1.9||
      b===pose.chair||b.id===pose.anchorId&&b.id!=null||entry(b,pose,pose,.09)===0)continue;
   d=Math.min(d,entry(b,pose,end,.09));
  }
  return d;
 };
 return [limit(-1),limit(1)];
}
