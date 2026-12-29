// Pure, time-indexed reach planning for ordinary handheld props.
// Refuse a blocked or too-high target; never "solve" it by extending a limb.
import {walkRoute,clearMark} from '../../stage-solids.js';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
export function planObjectApproach({from,target,solids=[],radius=.33,scale=1,maxSpeed=1.1,seconds=3,reachLimit=.59*scale,preferredDistance=.44*scale}){
 if(![from?.x,from?.z,target?.x,target?.y,target?.z,scale,radius,maxSpeed,seconds].every(Number.isFinite)||scale<=0||seconds<=0||maxSpeed<=0)return {ok:false,reason:'invalid'};
 if(target.y<-.02||target.y>2.05*scale)return {ok:false,reason:'height'};
 const reach=Math.min(.59*scale,reachLimit),preferred=Math.min(reach,preferredDistance);if(reach<=.08)return {ok:false,reason:'reach-envelope'};
 const heightMode=target.y<.65*scale?'crouch':target.y>1.55*scale?'reachHigh':'stand';
 let best=null;
 for(const radiusToTarget of [preferred,reach]){
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12,goal={x:target.x+Math.sin(a)*radiusToTarget,z:target.z+Math.cos(a)*radiusToTarget};
   const clear=clearMark(goal,solids,radius);
   if(dist(clear,goal)>.015||dist(clear,target)>reach+.015)continue;
   const route=walkRoute(from,goal,1,solids,radius);
   if(!route||dist(route,goal)>.025||route.total>maxSpeed*seconds)continue;
   const cost=route.total+Math.abs(radiusToTarget-preferred)*4;
   if(!best||cost<best.cost)best={ok:true,from:{...from},goal,target:{...target},yaw:Math.atan2(target.x-goal.x,target.z-goal.z),heightMode,routeLength:route.total,seconds,cost,solids,radius};
  }
 }
 return best??{ok:false,reason:'blocked-or-too-far'};
}
export function sampleObjectApproach(plan,u){
 if(!plan?.ok)return null;
 const progress=smooth(clamp(u,0,1)),p=walkRoute(plan.from,plan.goal,progress,plan.solids,plan.radius);
 const heading=Math.hypot(p.dx,p.dz)>.001?Math.atan2(p.dx,p.dz):plan.yaw;
 const yaw=heading+Math.atan2(Math.sin(plan.yaw-heading),Math.cos(plan.yaw-heading))*smooth((u-.78)/.22);
 return {x:p.x,z:p.z,yaw,walking:u>0&&u<.98&&plan.routeLength>.03,progress,reach:u>=.9,heightMode:plan.heightMode};
}
