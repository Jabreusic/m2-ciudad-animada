import {knobPoint} from '../../exteriores.js';
import {chairGripPoint} from './chair-arrangement.js';
import {isFunctional3DProp,getFunctionalPropSpec} from '../../functional-props-3d.js';
// Explicit opt-in contact lanes are visual continuations of real world-state events.
// A tracked glass is rendered exactly once by the engine's world object mesh.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,u)=>a+(b-a)*u;
const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
function keyPoint(keys,t){
 const a=keys[0],b=keys.at(-1);if(t<=a.at)return {...a};if(t>=b.at)return {...b};
 let j=1;while(keys[j].at<t)j++;const l=keys[j-1],r=keys[j],u=smooth((t-l.at)/Math.max(.001,r.at-l.at));
 return {x:lerp(l.x,r.x,u),y:lerp(l.y,r.y,u),z:lerp(l.z,r.z,u)};
}
const validPoint=k=>k&&['x','y','z'].every(v=>Number.isFinite(k[v]));
// Round the endpoints more than cubic easing, without extending the authored interval.
function contactEase(u){const v=smooth(u);return v+.18*v*(1-v)*(2*v-1);}
function activeWeight(l,t){
 const start=l.start??0,end=l.end??start,contact=l.contact??start,release=l.release??end;
 if(t<start||t>end)return 0;
 const reach=t>=contact?1:contactEase((t-start)/(contact-start));
 const leave=t<=release?1:contactEase((end-t)/(end-release));
 return reach*leave;
}
const actorIndex=(project,id)=>typeof id==='number'?id:project.characters.findIndex(c=>c.id===id);
// A deterministic anticipation window: physically turn towards the real contact
// before the hand arrives, not after pickup changes ownership.
export function interactionFacingAt(project,actor,t,x,z,world){
 const cfg=project.metadata?.m2UnifiedRig,id=project.characters[actor]?.id;
 if(!cfg?.enabled||cfg.anatomyVersion!=='v1'||cfg.interactionVersion==='v1'||(Array.isArray(cfg.actors)&&!cfg.actors.includes(id)))return null;
 let best=null;
 for(const lane of cfg.interactions||[]){
  if(!lane.keys?.length||!lane.keys.every(k=>validPoint(k)&&Number.isFinite(k.at)))continue;
  const obj=world?.objects?.get(lane.objectId);if(!obj||!isFunctional3DProp(obj.type))continue;
  const keys=[...lane.keys].sort((a,b)=>a.at-b.at);
  for(const c of lane.contacts||[]){
   if(actorIndex(project,c.actor)!==actor)continue;
   for(const at of [c.contact??c.start,c.release??c.end]){
    if(!Number.isFinite(at))continue;
    const w=smooth((t-at+.85)/.62)*smooth((at+.62-t)/.39);
    if(w<=.001||best&&w<=best.weight)continue;
    const point=keyPoint(keys,at),dx=point.x-x,dz=point.z-z;
    if(Math.hypot(dx,dz)<.10)continue;
    best={yaw:Math.atan2(dx,dz),weight:w,objectId:lane.objectId,point};
   }
  }
 }
 return best;
}
// Local coordinates travel with the tray, including during a reversed opening.
export function drawerPoint(cabinet,x,y,z){
 const a=(cabinet.yaw||0)*Math.PI/180,k=cabinet.scale??1;
 z+=.28*(cabinet.opening??0);
 return {x:cabinet.x+k*(x*Math.cos(a)+z*Math.sin(a)),y:cabinet.y+k*y,
  z:cabinet.z+k*(z*Math.cos(a)-x*Math.sin(a))};
}
export function evaluateInteractionTracks(project,scene,t){
 const cfg=project.metadata?.m2UnifiedRig;
 const result={visuals:new Map(),contacts:new Map(),managed:new Set(),owners:{}};
 const objects=scene.worldState?.objects;
 for(const obj of objects?.values()??[]){
  if(obj.state!=='stored'||!obj.containerId)continue;
  const cabinet=objects.get(obj.containerId);
  const register=cabinet?.type==='cashRegister';
  if((!register&&cabinet?.type!=='drawerCabinet')||!['open','closed'].includes(cabinet.state))continue;
  const slot=obj.traySlot??0;
  if(slot>=(register?2:8))continue;
  const base=register?drawerPoint(cabinet,0,.05,.1-slot*.16)
   :drawerPoint(cabinet,[-.16,.06,.28,-.37][slot%4],.78,.15-.19*Math.floor(slot/4));
  result.visuals.set(obj.id,{...base,visible:cabinet.opening>0,parent:cabinet});
 }
 if(!cfg?.enabled||cfg.interactionVersion==='v1')return result;
 const add=(idx,c)=>{if(idx<0||!scene.actors[idx]?.visible||!cfg.actors?.includes(project.characters[idx].id)&&Array.isArray(cfg.actors))return;const list=result.contacts.get(idx)||[];list.push(c);result.contacts.set(idx,list);};
 for(const lane of cfg.interactions||[]){
  const obj=scene.worldState?.objects?.get(lane.objectId);
  if(!obj||!isFunctional3DProp(obj.type)||!Array.isArray(lane.keys)||!lane.keys.length||!lane.keys.every(k=>validPoint(k)&&Number.isFinite(k.at)))continue;
  const fSpec=getFunctionalPropSpec(obj.type);
  const stored=result.visuals.get(obj.id),objScale=obj.scale??1;
  const halfH=obj.type==='glass'?.08:(fSpec?.restOffsetY??.08);
  const rad=obj.type==='glass'?.065:((fSpec?.gripRadiusPx??9)*2.79/512);
  const center=stored?.parent?{x:stored.x,y:stored.y+halfH*objScale,z:stored.z}
   :keyPoint([...lane.keys].sort((a,b)=>a.at-b.at),t);
  // While carrying, follow the solved route, including detours around chairs.
  const carrier=scene.actors[obj.owner],carry=lane.carry;
  if(carrier&&carry&&t>=carry.start&&t<=carry.end&&validPoint(carry.offset)){
   center.x=carrier.x+carry.offset.x;
   center.z=carrier.z+carry.offset.z;
   center.y=(carrier.y||0)+(carrier.jump||0)+carry.offset.y;
  }
  const visible=stored?.visible??!['stored','hidden','consumed','broken'].includes(obj.state);
  result.visuals.set(obj.id,{...stored,x:center.x,y:center.y-halfH*objScale,z:center.z,visible,center,radius:rad*objScale,halfHeight:halfH*objScale});
  result.owners[obj.id]={owner:obj.owner,hand:obj.hand,state:obj.state,center,visible};
  for(const c of lane.contacts||[]){
   const idx=actorIndex(project,c.actor);
   if(idx>=0)result.managed.add(idx);
   const weight=activeWeight(c,t);if(weight<=0||!['left','right'].includes(c.hand))continue;
   if(!visible)continue;
   add(idx,{kind:fSpec?.gripKind==='sheetEdge'?'sheetEdge':fSpec?.gripKind==='bagHandle'?'bagHandle':'glass',objectId:obj.id,hand:c.hand,weight,center,radius:rad*objScale,halfHeight:halfH*objScale,owner:obj.owner,visible,...(fSpec?.gripKind==='sheetEdge'?{sheetType:obj.type,objectScale:objScale,yawRad:(obj.yaw??0)*Math.PI/180}:{})});
  }
 }
 for(const c of cfg.supports||[]){
  const cabinet=objects?.get(c.objectId);
  const point=c.chairGrip?chairGripPoint(cabinet,c.hand):c.handle&&cabinet?.type==='drawerCabinet'?drawerPoint(cabinet,0,.92,.35)
   :c.handle&&cabinet?.type==='door'?knobPoint(cabinet):c.point;
  if(!validPoint(point)||!['left','right'].includes(c.hand))continue;
  const weight=activeWeight(c,t);if(weight<=0)continue;
  const idx=actorIndex(project,c.actor);if(c.chairGrip){if(!scene.actors[idx]?.chairArrangement||scene.actors[idx].chairArrangement.chairId!==c.objectId)continue;result.managed.add(idx);add(idx,{kind:'chairGrip',objectId:c.objectId,hand:c.hand,weight,center:point,normal:point.normal,distal:point.distal});}else add(idx,{kind:'palm',objectId:c.objectId||'surface',hand:c.hand,weight,center:point,normal:c.normal||[0,-1,0]});
 }
 // A single wrist cannot satisfy two solids. Preserve a full grasp while
 // another action is still entering, irrespective of the order in the script.
 for(const [idx,list] of result.contacts){
   const chosen=new Map();
   for(const c of list){
    const old=chosen.get(c.hand);
    if(!old||c.weight>old.weight||(c.weight===old.weight&&c.kind==='glass'))chosen.set(c.hand,c);
   }
   result.contacts.set(idx,[...chosen.values()]);
 }
 return result;
}

// Sidestep in the actor's ground plane. The trailing foot closes each pair.
// Distances and sole positions share the same units as the caller's rig.
export function lateralApproach(t,{start,end,distance,width,pairs=3,lift=12,transfer=.24}){
 const sign=Math.sign(distance)||1,n=Math.max(1,Math.floor(pairs));
 const u=clamp((t-start)/Math.max(.01,end-start),0,1)*2*n;
 const stride=distance/n,blend=clamp(transfer,.24,.34);
 const feet={};
 for(const side of [-1,1]){
  let x=side*width,h=0;
  for(let j=0;j<n;j++){
    const v=clamp((u-2*j-(side===sign?0:1)-blend)/(1-2*blend),0,1);
    x+=stride*smooth(v);h+=lift*Math.sin(Math.PI*v)**2;
  }
  feet[side<0?'left':'right']={x,lift:h,grounded:h<1e-7};
 }
 const x=(feet.left.x+feet.right.x)*.5;
 // Transfer to the next support during double stance, before lifting.
 let load=0;
 for(let j=0;j<2*n;j++){
  const v=u-j,pre=j===0?0:-blend,post=j===2*n-1?1:1+blend;
  const w=smooth((v-pre)/(blend-pre))*(1-smooth((v-1+blend)/(post-1+blend)));
  load+=sign*(j%2?1:-1)*w;
 }
 return {x,feet,load,pelvis:x+load*(feet.right.x-feet.left.x)*.40};
}
export function exchangeWindow(t,start,exchange,end,overlap=.36){
 const half=Math.min(overlap*.5,exchange-start,end-exchange);
 const into=exchange-half,out=exchange+half;
 return {give:1-contactEase((t-out)/Math.max(.001,end-out)),
   take:contactEase((t-start)/Math.max(.001,into-start)),
   dual:t>=into&&t<=out,owner:t<exchange?'giver':'receiver'};
}
