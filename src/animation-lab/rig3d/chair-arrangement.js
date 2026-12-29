// Deterministic chair setup: rigid furniture + occupied seat + two hand contacts.
// The authoring compiler chooses a safe plan once; the runtime only samples it.
import {movableChairs} from '../../anchors.js';
import {clearMark,walkRoute} from '../../stage-solids.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const lerp=(a,b,u)=>a+(b-a)*u,wrap=x=>Math.atan2(Math.sin(x),Math.cos(x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const direction=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const deg=x=>x*Math.PI/180;
const offset=(p,yaw,x,z)=>({x:p.x+x*Math.cos(yaw)+z*Math.sin(yaw),z:p.z-x*Math.sin(yaw)+z*Math.cos(yaw)});
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const inside=p=>p.x>=-5.85&&p.x<=5.45&&p.z>=-3.65&&p.z<=2.85;
const axes=b=>[[b.c,-b.s],[b.s,b.c]];
function overlap(a,b,pad=.025){
 const d=[b.x-a.x,b.z-a.z],A=axes(a),B=axes(b);
 for(const n of [...A,...B]){
  const dot=(x,y)=>x[0]*y[0]+x[1]*y[1],r=a.w*Math.abs(dot(A[0],n))+a.d*Math.abs(dot(A[1],n))+b.w*Math.abs(dot(B[0],n))+b.d*Math.abs(dot(B[1],n));
  if(Math.abs(dot(d,n))>=r+pad)return false;
 }
 return true;
}
const boxFor=(chair,p,yaw)=>({id:chair.id,x:p.x,z:p.z,w:chair.w,d:chair.d,c:Math.cos(yaw),s:Math.sin(yaw)});
const free=(p,boxes,r)=>inside(p)&&dist(clearMark(p,boxes,r),p)<.012;
const chairFree=(p,yaw,chair,boxes)=>inside(p)&&!boxes.some(b=>overlap(boxFor(chair,p,yaw),b));
function route(a,b,boxes,r){
 const last=walkRoute(a,b,1,boxes,r);
 if(!last||dist(last,b)>.018||!Number.isFinite(last.total))return null;
 const n=Math.max(2,Math.ceil(last.total/.045)),points=[];let length=0;
 for(let i=0;i<=n;i++){
  const at=walkRoute(a,b,i/n,boxes,r);
  if(!valid(at)||!free(at,boxes,r-.002))return null;
  const prev=points.at(-1);if(prev)length+=dist(prev,at);
  points.push({x:at.x,z:at.z,d:length});
 }
 if(dist(points[0],a)>.025)return null;
 return {points,length};
}
function pointAt(route,u){
 const goal=clamp(u,0,1)*route.length,points=route.points;
 const point=d=>{d=clamp(d,0,route.length);let i=1;while(i<points.length-1&&points[i].d<d)i++;const a=points[i-1],b=points[i],f=clamp((d-a.d)/Math.max(1e-8,b.d-a.d),0,1);return {x:lerp(a.x,b.x,f),z:lerp(a.z,b.z,f)};};
 const p=point(goal),a=point(goal-.12),b=point(goal+.12);
 return {...p,yaw:dist(a,b)>.001?direction(a,b):0,d:goal};
}
export function chairGripPoint(obj,hand){
 const d=movableChairs[obj?.type];if(!d)return null;
 const k=obj.scale??1,yaw=deg(obj.yaw??0),side=hand==='left'?1:-1;
 return {...offset(obj,yaw,side*d.grip.halfSpan*k,d.grip.z*k),y:obj.y+d.grip.y*k,distal:[Math.sin(yaw),0,Math.cos(yaw)],normal:[0,-1,0]};
}
export function planChairArrangement({actor,chair,solids,lookAt,radius,scale,shoulderY,armLength,seatWidth,hipWidth,seconds,minMove=.22}){
 const def=movableChairs[chair?.type];
 if(!def||!valid(actor)||!valid(chair)||!valid(lookAt)||![radius,scale,shoulderY,armLength,seatWidth,hipWidth,seconds].every(Number.isFinite))return {ok:false,reason:'invalid-chair-request'};
 const k=chair.scale??1;if(hipWidth>seatWidth+.025)return {ok:false,reason:'chair-too-narrow'};
 const c={id:chair.id,w:def.w*k*.5,d:def.d*k*.5},yaw0=deg(chair.yaw??0),start={x:chair.x,z:chair.z},boxes=solids.filter(b=>b.id!==chair.id);
 const rearDist=c.d+radius+.035,frontDist=c.d+radius+.075,behind=(p,yaw)=>offset(p,yaw,0,-rearDist),front=(p,yaw)=>offset(p,yaw,0,frontDist);
 const rear0=behind(start,yaw0),gripY=chair.y+def.grip.y*k,horizontal=rearDist+def.grip.z*k;
 // A slight bend is allowed for high actors; refuse an impossible reach.
 const requiredDrop=Math.max(0,shoulderY-gripY-Math.sqrt(Math.max(0,(armLength*.94+.065)**2-horizontal**2)));
 const stoop=clamp(requiredDrop+.21,.19,.30);if(requiredDrop>.24||horizontal>armLength+.035)return {ok:false,reason:'backrest-unreachable'};
 const srcBox=boxFor(c,start,yaw0),approach=route(actor,rear0,[...boxes,srcBox],radius);
 if(!approach)return {ok:false,reason:'backrest-blocked'};
 const candidates=[];
 for(const distance of [.24,.40,.58,.78,1.02,1.26]){
  if(distance+1e-6<minMove)continue;
  for(let i=0;i<16;i++){
   const yaw=yaw0+i*Math.PI/8,pos=offset(start,yaw,0,distance),finalYaw=direction(pos,lookAt),delta=wrap(finalYaw-yaw0);
   const rear1=behind(pos,finalYaw),front1=front(pos,finalYaw);
   if(!chairFree(pos,finalYaw,c,boxes)||!free(rear1,boxes,radius)||!free(front1,boxes,radius)||dist(pos,lookAt)<.90)continue;
   let ok=true,dragLength=0,prev=rear0;
   const n=Math.max(14,Math.ceil((distance+Math.abs(delta)*rearDist)/.025));
   for(let j=0;j<=n;j++){
    const u=j/n,q={x:lerp(start.x,pos.x,u),z:lerp(start.z,pos.z,u)},a=yaw0+delta*u,b=behind(q,a);
    if(!chairFree(q,a,c,boxes)||!free(b,boxes,radius)){ok=false;break;}
    dragLength+=dist(prev,b);prev=b;
   }
   if(!ok)continue;
   const score=distance+.15*Math.abs(delta)+.08*dist(pos,lookAt);
   candidates.push({pos,finalYaw,delta,rear1,front1,dragLength,score});
  }
 }
 candidates.sort((a,b)=>a.score-b.score);
 for(const q of candidates.slice(0,24)){
  const dstBox=boxFor(c,q.pos,q.finalYaw),around=route(q.rear1,q.front1,[...boxes,dstBox],radius);
  if(!around)continue;
  const times={approach:Math.max(.50,approach.length/.82),grasp:.58,drag:Math.max(1.20,q.dragLength/.58,Math.abs(q.delta)/1.25),release:.48,around:Math.max(.75,around.length/.80),align:.55,sit:.95,hold:.65};
  const total=Object.values(times).reduce((a,b)=>a+b,0);
  if(total>seconds)continue;
  return {ok:true,chairId:chair.id,initial:start,final:q.pos,startYaw:Number.isFinite(actor.worldYaw)?actor.worldYaw:yaw0,yaw0,yaw1:yaw0+q.delta,delta:q.delta,rearDist,frontDist,rear0,rear1:q.rear1,front1:q.front1,approach,around,dragLength:q.dragLength,stoop,times,total,clearanceSamples:true,candidateCount:candidates.length};
 }
 return {ok:false,reason:candidates.length?'no-safe-route-or-insufficient-time':'no-clear-chair-placement',candidateCount:candidates.length};
}
export const chairPhases=['approach','grasp','drag','release','around','align','sit','hold'];
export function chairTimeline(plan,start,end){
 let at=start;const phases={};
 for(const name of chairPhases){const finish=name==='hold'?end:at+plan.times[name];phases[name]={start:at,end:finish};at=finish;}
 return phases;
}
export function validChairArrangement(p){
 if(!p?.ok||typeof p.actor!=='string'||typeof p.chairId!=='string'||!chairPhases.every(k=>Number.isFinite(p.phases?.[k]?.start)&&Number.isFinite(p.phases?.[k]?.end)&&p.phases[k].end>p.phases[k].start))return false;
 if(!chairPhases.slice(1).every((k,i)=>Math.abs(p.phases[k].start-p.phases[chairPhases[i]].end)<1e-5))return false;
 if(!['initial','final','rear0','rear1','front1'].every(k=>valid(p[k]))||!['yaw0','yaw1','rearDist','dragLength','stoop'].every(k=>Number.isFinite(p[k])))return false;
 return ['approach','around'].every(k=>Number.isFinite(p[k]?.length)&&p[k].length>=0&&Array.isArray(p[k].points)&&p[k].points.length>=2&&p[k].points.every(q=>valid(q)&&Number.isFinite(q.d)));
}export function sampleChairArrangement(plan,t){
 if(!validChairArrangement(plan)||t<plan.phases.approach.start-1e-6||t>plan.phases.hold.end+1e-6)return null;
 const name=chairPhases.find(k=>t<plan.phases[k].end)||'hold',p=plan.phases[name],u=clamp((t-p.start)/Math.max(.001,p.end-p.start),0,1),v=smooth(u);
 let q,yaw=plan.yaw0,walking=false,seat=0,d=0,stoop=0;
 const walked=plan.approach.length,dragged=walked+plan.dragLength,around=dragged+plan.around.length;
 if(name==='approach'){q=pointAt(plan.approach,v);yaw=q.yaw+wrap((plan.startYaw??plan.yaw0)-q.yaw)*(1-smooth(u/.18));yaw+=wrap(plan.yaw0-yaw)*smooth((u-.82)/.18);d=q.d;walking=plan.approach.length>.025&&u<.999;}
 else if(name==='grasp'){q=plan.rear0;d=walked;stoop=plan.stoop*v;}
 else if(name==='drag'){const center={x:lerp(plan.initial.x,plan.final.x,v),z:lerp(plan.initial.z,plan.final.z,v)};yaw=lerp(plan.yaw0,plan.yaw1,v);q=offset(center,yaw,0,-plan.rearDist);walking=u<.999;d=walked+plan.dragLength*v;stoop=plan.stoop;}
 else if(name==='release'){q=plan.rear1;yaw=plan.yaw1;d=dragged;stoop=plan.stoop*(1-v);}
 else if(name==='around'){q=pointAt(plan.around,v);yaw=q.yaw+wrap(plan.yaw1-q.yaw)*(1-smooth(u/.14));yaw+=wrap(plan.yaw1-yaw)*smooth((u-.86)/.14);d=dragged+q.d;walking=u<.999;}
 else if(name==='align'){q=plan.front1;yaw=plan.yaw1;d=around;}
 else if(name==='sit'){const back=smooth(u/.84);q={x:lerp(plan.front1.x,plan.final.x,back),z:lerp(plan.front1.z,plan.final.z,back)};yaw=plan.yaw1;d=around;seat=smooth((u-.32)/.68);}
 else{q=plan.final;yaw=plan.yaw1;d=around;seat=1;}
 return {...q,yaw:wrap(yaw),phase:name,walking,seat,stoop,d,weight:walking?smooth(u/.15)*smooth((1-u)/.15):0};
}
export function applyChairArrangements(project,actors,worldState,solids,t){
 const rig=project.metadata?.m2UnifiedRig;
 if(rig?.enabled!==true||rig.engine!=='m2-unified-rig-v1'||!Array.isArray(rig.chairArrangements))return;
 for(const lane of rig.chairArrangements){if(!lane||typeof lane!=="object")continue;
  const i=project.characters.findIndex(c=>c.id===lane.actor),a=actors[i],obj=worldState.objects.get(lane.chairId),p=sampleChairArrangement(lane,t);
  if(!p||!a?.visible||!obj||!movableChairs[obj.type])continue;
  // No camera-facing or look-at tracking can rotate the hips away from a live grip.
  a.x=p.x;a.z=p.z;a.worldYaw=p.yaw;a.lookCamera=false;a.lookAway=false;a.turnOverlap=null;
  a.walking=p.walking;a.running=false;a.walkWeight=p.weight;a.distance=p.d;
  a.action=p.phase==='sit'||p.phase==='hold'?'sit':p.walking?'right':'idle';a.upperAction=null;
  a.chairArrangement={...p,chairId:lane.chairId};
  a.interactionFacing={yaw:p.yaw,weight:1,objectId:lane.chairId};
  if(a.action==='sit'){
   a.chair=solids.find(b=>b.id===lane.chairId)||null;a.anchorId=lane.chairId;a.seatLocked=!!a.chair;a.continuitySit=p.seat;
  }else{a.chair=null;a.anchorId=null;a.seatLocked=false;}
  const target=typeof lane.lookAt==='string'?actors[project.characters.findIndex(c=>c.id===lane.lookAt)]:lane.lookAt;
  if(a.action==='sit'&&valid(target)){a.attentionYaw=wrap(direction(a,target)-p.yaw);a.gazeX=clamp(a.attentionYaw*4.8,-3.5,3.5);}
  else{a.attentionYaw=0;a.gazeX=0;}
 }
}
