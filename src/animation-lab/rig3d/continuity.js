// Opt-in continuity / support track. Pure time-indexed sampling, never frame-history state.
// Uses the existing story evaluator, not a substitute pathfinder. Large authored jumps are left explicit.
import { computeSkeleton,getActorWorldScale } from '../../character-v3.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,u)=>a+(b-a)*u;
const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const yawMix=(a,b,u)=>a+wrap(b-a)*u;
const round=1e-5;
const cache=new WeakMap();
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const enabled=(config,id)=>config?.enabled===true&&config.engine==='m2-unified-rig-v1'&&config.continuityVersion!=='v1'&&(!Array.isArray(config.actors)||config.actors.includes(id));
const setKey=s=>JSON.stringify([s?.world??'',s?.inside??false,s?.place??0,s?.zone??-1,s?.customPoint??null]);
export function groundRoot(pose){
 let x=pose.x,z=pose.z;if(pose.chair&&!pose.seatLocked){const q=pose.chair,depth=(x-q.x)*q.s+(z-q.z)*q.c,offset=Math.max(0,q.d+.07-depth);x+=q.s*offset;z+=q.c*offset;}
 return {x,z,y:pose.y??0,yaw:pose.worldYaw||0};
}
// C1 offset: exact previous position and velocity at t=0, zero residual
// position/velocity at the end. Pure time function, not frame-history spring.
export function inertialOffset(displacement,velocity,elapsed,duration){
 const t=clamp(elapsed/Math.max(.001,duration),0,1),t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*displacement+(t3-2*t2+t)*duration*velocity;
}
export function hermiteScalar(a,b,va,vb,u,dt){
 const u2=u*u,u3=u2*u;return (2*u3-3*u2+1)*a+(u3-2*u2+u)*dt*va+(-2*u3+3*u2)*b+(u3-u2)*dt*vb;
}
export function bridgeBoundary(prior,next,elapsed,duration){
 const u=smooth(elapsed/Math.max(.01,duration));
 return {x:lerp(prior.x,next.x,u),z:lerp(prior.z,next.z,u),y:lerp(prior.y,next.y,u),yaw:yawMix(prior.yaw,next.yaw,u),u};
}
function build(project,index,sampler){
 let memo=cache.get(project);if(!memo){memo=new Map();cache.set(project,memo);}
 const baseV2=project.metadata?.m2UnifiedRig?.baseVersion==='v2',motionV3=baseV2&&project.metadata?.m2UnifiedRig?.motionVersion==='v3',key=index+':'+(motionV3?'v3':baseV2?'v2':'v1');if(memo.has(key))return memo.get(key);
 const cue=project.captions[index],prevCue=project.captions[index-1],start=cue.start,end=cue.end,span=end-start;
 const first=sampler(start+round),last=sampler(Math.max(start+round,end-round));
 const prev=prevCue&&Math.abs(prevCue.end-start)<.01?sampler(start-round):null;
 const compatible=prev&&setKey(prev.set)===setKey(first.set);const step=.02,prevEarlier=motionV3&&compatible?sampler(Math.max(prevCue.start+round,start-step)):null,nextLater=motionV3?sampler(Math.min(end-round,start+step)):null;
 const n=Math.min(180,Math.max(4,Math.ceil(span*24))),channels=project.characters.map((spec,k)=>{
  const a=first.actors[k],b=last.actors[k],p=compatible?prev.actors[k]:null;
  const initial=groundRoot(a),final=groundRoot(b),prior=p?.visible?groundRoot(p):null;
  const opt=enabled(project.metadata?.m2UnifiedRig,spec.id)&&a.visible&&!a.vehicleId;
  const connected=opt&&prior&&p.visible&&a.visible&&!p.vehicleId;
  const gap=connected?dist(initial,prior):0;
  const bridge=connected&&gap>.045&&gap<1.85?Math.min(span*.55,clamp(gap/1.05,.30,1.25)):0;
  const angleTarget=groundRoot(sampler(Math.min(end-round,start+.34)).actors[k]).yaw;
  const yawGap=connected?Math.max(Math.abs(wrap(angleTarget-prior.yaw)),Math.abs(wrap(initial.yaw-prior.yaw))):0;
  const turn=connected&&yawGap>.08?Math.min(span*.60,clamp(yawGap*.39,.34,.67)):0;
  const scale=getActorWorldScale(spec),skel=computeSkeleton(spec,k);
  let correction=null;
  if(motionV3&&connected&&gap<1.85){const prev0=prevEarlier?.actors[k]?.visible?groundRoot(prevEarlier.actors[k]):prior,next0=nextLater?.actors[k]?.visible?groundRoot(nextLater.actors[k]):initial;
   const delta={},vel={};for(const prop of ['x','y','z','yaw']){const w=prop==='yaw'?wrap:v=>v;delta[prop]=w(prior[prop]-initial[prop]);vel[prop]=clamp((w(prior[prop]-prev0[prop])-w(next0[prop]-initial[prop]))/step,-5,5);}
   const snapshot=(source,at,cu)=>({...source,previousPose:null,prevAction:source.action,actionBlend:1,cueElapsed:Math.max(0,at-cu.start),cueDuration:cu.end-cu.start});
   correction={delta,vel,poseSamples:{old:snapshot(p,start-round,prevCue),old2:snapshot(prevEarlier.actors[k],start-step,prevCue),next:snapshot(a,start+round,cue),next2:snapshot(nextLater.actors[k],start+step,cue),at:start,dt:step},duration:Math.min(span*.65,Math.max(.32,bridge,turn)),priorYawVel:clamp(wrap(prior.yaw-prev0.yaw)/step,-5,5)};
  }
  return {opt,connected,prior,initial,final,bridge,turn,angleTarget,span,samples:[],scale,skel,motionV3,correction,seated:a.seatLocked,anchor:a.anchorId,prevAnchor:p?.anchorId??null,seatYaw:a.chair?Math.atan2(a.chair.s,a.chair.c):final.yaw};
 });
 for(let j=0;j<=n;j++){
  const t=start+span*j/n,raw=sampler(Math.min(end-round,t+round));
  for(let k=0;k<channels.length;k++){
   const q=channels[k],a=raw.actors[k];let pos=groundRoot(a);
   if(q.correction){const e=t-start,c=q.correction;for(const k of ['x','z','y','yaw'])pos[k]+=inertialOffset(c.delta[k],c.vel[k],e,c.duration);}else if(q.connected&&q.bridge>0&&t-start<q.bridge){const v=bridgeBoundary(q.prior,pos,t-start,q.bridge);pos={...pos,...v};}
   // Story's previous-yaw reconstruction can lose actual partner/explicit target. Crossfade from actual prior body.
   if(!q.correction&&q.connected&&q.turn>0&&t-start<q.turn)pos.yaw=yawMix(q.prior.yaw,q.angleTarget,smooth((t-start)/q.turn));
   const prev=q.samples.at(-1);q.samples.push({...pos,t,interactionFacing:a.interactionFacing??null,d:prev?prev.d+dist(prev,pos):0});
  }
 }
 for(const [k,q] of channels.entries()){q.total=q.samples.at(-1).d;q.start=start;q.end=end;q.baseV2=baseV2;if(baseV2){const speed=q.total/Math.max(.05,span),normalized=speed/q.scale,cadence=clamp(1.0+.625*normalized,1.0,2.6);q.half=clamp(speed/cadence,.13*q.scale,.72*q.scale);q.cadence=cadence;q.stanceRatio=.62;q.phaseOffset=0;if(q.connected&&index>0&&q.total>.025){const prevTrack=build(project,index-1,sampler)[k];if(prevTrack?.total>.025&&prevTrack.half)q.phaseOffset=((prevTrack.phaseOffset||0)+prevTrack.total/(2*prevTrack.half))%1;}}
  if(q.opt&&!q.seated&&q.total>.025&&!['camera','away'].includes(cue.angles?.[k])){for(let j=0;j<q.samples.length;j++){const a=q.samples[Math.max(0,j-3)],b=q.samples[Math.min(q.samples.length-1,j+3)],p=q.samples[j],dt=Math.max(.01,b.t-a.t),speed=dist(a,b)/dt;if(speed>.015&&!p.interactionFacing){const heading=Math.atan2(b.x-a.x,b.z-a.z),weight=smooth(speed/.23)*smooth((p.t-start)/.20)*smooth((end-p.t)/.20)*.94;p.yaw=yawMix(p.yaw,heading,weight);}}}
  // A short directed adjustment is not a cut: walking backward while looking
  // at a partner must retain the previous planted-foot and yaw track.
  const directedPhase=cue.angles?.[k]==='auto'&&cue.layers?.[k]?.lookAt!=null;
  if(q.opt&&motionV3&&!q.anchor&&!q.prevAnchor&&(q.span>.5||directedPhase)){
    const prev=q.connected&&dist(q.initial,q.prior)<1.85?build(project,index-1,sampler)[k]:null;
    planSteps(q,prev,cue,k,directedPhase);
  }
 }
 memo.set(key,channels);return channels;
}
// A stride has a take-off, a single support interval and a double support
// interval. Pins are world positions computed once, independent of playback order.
const ease5=x=>{x=clamp(x,0,1);return x*x*x*(10+x*(6*x-15));};
function planSteps(q,previous,cue,k,directedPhase){
 const {start,end,span,skel,scale}=q,unit=2.79/512*scale;
 const walk=q.total>.025;
 const from=previous?.samples.at(-1),fromYaw=from?.yaw??q.initial.yaw;
 const dx=q.final.x-q.initial.x,dz=q.final.z-q.initial.z;
 const heading=Math.atan2(dx,dz);
 const sideStep=!!cue.layers?.[k]?.lookAt||['camera','away'].includes(cue.angles?.[k]);
 const goal=walk&&!sideStep?heading:q.final.yaw;
 const yaw0=from?fromYaw:goal;
 const turn=wrap(goal-yaw0);
 const turnTime=Math.min(span*(directedPhase?.99:.78),Math.max(.48,Math.abs(turn)*.48));
 if(!walk&&Math.abs(turn)<.04&&!previous?.steps&&!q.connected)return;
 if(walk&&!sideStep&&Math.hypot(dx,dz)<.75*q.total)return;
 for(const p of q.samples)if(!p.interactionFacing)p.yaw=yaw0+turn*ease5((p.t-start)/turnTime);
 const lateral=walk?Math.cos(goal)*dx-Math.sin(goal)*dz:0;
 const width=skel.footSpread*unit,stance=width*.67;
 const count=Math.max(2,Math.min(Math.max(2,Math.floor(span/.31)),
   Math.ceil(q.total/(.35*scale))+1+Math.floor(Math.abs(turn)/1.4)));
 const duration=walk?span:Math.min(span,Math.max(.92,turnTime+.42));
 const delay=Math.min(.14,duration*.08),interval=(duration-delay*2)/count;
 const first=Math.abs(lateral)>.04?Math.sign(lateral):turn<0?1:-1;
 // Directed short adjustments shift weight rather than restart a full heel-strike cycle.
 const shuffle=directedPhase&&q.total>.025&&q.total<.35*scale;
 const steps={left:[],right:[],interval,first,start:start+delay,walk:walk&&!shuffle,count};
 const beatTime=(idx)=>{
  const u=clamp(idx/count,0,1);
  // Subtle start/stop cadence easing on multi-step walks (first & closing steps breathe slightly longer than mid-stride)
  const warped=walk&&count>=4?lerp(u,u*u*(3-2*u),.12):u;
  return steps.start+(duration-delay*2)*warped;
 };
 for(const side of [-1,1]){
  const key=side<0?'left':'right',old=previous?.steps?.[key].at(-1)?.to;
  // Initial stagger shares the first stride instead of leaving the rear foot at the origin.
  const a=atTime(q,start),lead=!from&&walk&&side!==first;
  const pin=lead?atTime(q,beatTime(.5)):from||a;
  const p=old??offset(pin,side,lead?stance:width,yaw0);
  steps[key].push({to:p,id:'pin:'+start+':'+side});
 }
 for(let j=0;j<count;j++){
  const side=first*(j%2?-1:1),lane=steps[side<0?'left':'right'];
  const begin=beatTime(j+.19),land=beatTime(j+(walk?.75:.81));
  const final=j>=count-2;
  const p=atTime(q,final?end:Math.min(end,land+interval*.75));
  const to=offset(p,side,final?width:stance,p.yaw);
  const old=lane.at(-1).to;
  const travel=dist(old,to);
  if(!walk&&travel<.024&&Math.abs(wrap(to.yaw-old.yaw))<.13)continue;
  lane.push({begin,land,from:old,to,id:'pin:'+start+':'+side+':'+j,
   lift:shuffle?Math.min(.018*scale,travel*.065):clamp(travel*(walk?.132:.19),.028*scale,(walk?.072:.105)*scale)});
 }
 q.steps=steps;
}
function stepPhase(q,t,side){
 const p=q.steps,beats=clamp((t-p.start)/p.interval,0,p.count);
 return ((beats+(p.first===side?1:0))*.5)%1;
}
function stepFoot(q,t,side){
 const lane=q.steps[side<0?'left':'right'],phase=stepPhase(q,t,side);
 let pin=lane[0],nextStep=null;
 for(const step of lane.slice(1)){
  if(t<=step.begin){nextStep=step;break;}
  if(t>=step.land){pin=step;continue;}
  const u=(t-step.begin)/(step.land-step.begin),a=step.from,b=step.to;
  const h=Math.sin(Math.PI*u)**2,f=smooth(u);
  const yaw=yawMix(a.yaw,b.yaw,f),arc=side*h*.022*q.scale;
  // Smooth swing foot roll: continues from toe-off (+0.17) into heel-strike preparation (-0.13)
  const roll=q.steps.walk?lerp(.17,-.13,smooth(u)):.15*Math.sin(2*Math.PI*u)*h;
  return {x:lerp(a.x,b.x,f)+arc*Math.cos(yaw),z:lerp(a.z,b.z,f)-arc*Math.sin(yaw),
   yaw,y:step.lift*h,phase,roll,grounded:false,contactId:step.id};
 }
 // Articulated grounded heel-strike settling & toe-off peel (keeps sole locked at y=0 via ankleForSole!)
 let roll=0;
 if(q.steps.walk){
  if(pin.land!=null&&t-pin.land<.10)roll=-.13*(1-smooth((t-pin.land)/.10));
  if(nextStep&&nextStep.begin-t<.11)roll=Math.max(roll,.17*smooth((.11-(nextStep.begin-t))/.11));
 }
 return {...pin.to,y:0,phase,roll,grounded:true,contactId:pin.id};
}
function atTime(q,t){
 const u=clamp((t-q.start)/(q.end-q.start),0,1)*(q.samples.length-1),i=Math.min(q.samples.length-2,Math.floor(u)),a=q.samples[i],b=q.samples[i+1],f=u-i;
 if(q.motionV3){const l=q.samples[Math.max(0,i-1)],r=q.samples[Math.min(q.samples.length-1,i+2)],dt=b.t-a.t,ret={d:lerp(a.d,b.d,f)};
  for(const k of ['x','z','y','yaw']){const w=k==='yaw'?wrap:v=>v,va=w(b[k]-l[k])/Math.max(.001,b.t-l.t),vb=w(r[k]-a[k])/Math.max(.001,r.t-a.t),end=a[k]+w(b[k]-a[k]);ret[k]=hermiteScalar(a[k],end,va,vb,f,dt);}return ret;}
 return {x:lerp(a.x,b.x,f),z:lerp(a.z,b.z,f),y:lerp(a.y,b.y,f),yaw:yawMix(a.yaw,b.yaw,f),d:lerp(a.d,b.d,f)};
}
function atDistance(q,d){
 const clamped=clamp(d,0,q.total);let i=0;while(i<q.samples.length-2&&q.samples[i+1].d<clamped)i++;
 const a=q.samples[i],b=q.samples[i+1],u=(b.d-a.d)>1e-6?(clamped-a.d)/(b.d-a.d):0;
 const dir=dist(a,b)>.001?Math.atan2(b.x-a.x,b.z-a.z):a.yaw;
 return {x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),yaw:dir};
}
function offset(p,side,w,yaw=p.yaw){return {x:p.x+Math.cos(yaw)*side*w,z:p.z-Math.sin(yaw)*side*w,yaw};}
function stanceFor(q,pos,t,side,walking,weight,priorFoot=null){
 if(q.steps)return stepFoot(q,t,side);
 function seated(base){if(!q.anchor)return base;const unit=2.79/512*q.scale,w=q.skel.footSpread*unit;const yaw=q.seatYaw,goal=offset({x:q.final.x+Math.sin(yaw)*60*unit,z:q.final.z+Math.cos(yaw)*60*unit,yaw},side,w,yaw);const elapsed=t-q.start;if(q.prevAnchor===q.anchor)return {...goal,y:0,grounded:true,phase:0,roll:0,contactId:'seat:'+q.anchor+':'+side};if(elapsed<q.bridge)return base;const step=clamp((elapsed-q.bridge-(side<0?0:.16))/.32,0,1),u=smooth(step);return {x:lerp(base.x,goal.x,u),z:lerp(base.z,goal.z,u),yaw:yawMix(base.yaw,goal.yaw,u),y:step>0&&step<1?Math.sin(Math.PI*u)*.045:0,grounded:step===0||step===1,phase:step,roll:0,contactId:step===1?'seat:'+q.anchor+':'+side:base.contactId};}
 const unit=2.79/512*q.scale,w=q.skel.footSpread*unit,elapsed=t-q.start;
 const half=q.baseV2?q.half:.29*q.scale,cycle=half*2,phase0=(side<0?0:.5)+(q.baseV2?q.phaseOffset:0),stance=q.baseV2?q.stanceRatio:.5;
 const d=pos.d;
 if(q.total<.025){
  const initial=q.prior??q.initial,final=q.final;
  const old=priorFoot??offset(initial,side,w,initial.yaw),goal=offset(pos,side,w,final.yaw);
  const settle=q.turn>.01?q.turn+.15:Math.hypot(old.x-goal.x,old.z-goal.z)>.055?.44:0;
  if(settle>0&&elapsed<settle&&!q.anchor){
   const a=side<0?0:.44,b=side<0?.56:1,progress=clamp(elapsed/settle,0,1),u=smooth((progress-a)/(b-a));
   const moving=progress>a&&progress<b;
   return {x:lerp(old.x,goal.x,u),z:lerp(old.z,goal.z,u),y:moving?Math.sin(Math.PI*u)*.045:0,yaw:yawMix(old.yaw,goal.yaw,u),grounded:!moving,phase:progress,roll:0,contactId:'turn:'+side+':'+(u>=1?'new':'old')};
  }
  return seated({...goal,y:0,grounded:true,phase:0,roll:0,contactId:'idle:'+side});
 }
 const u=(d/cycle+phase0)%1,cycleIndex=Math.floor(d/cycle+phase0),contactD=(cycleIndex-phase0)*cycle;
 const pin=(at)=>{
   if(at<=0&&priorFoot)return priorFoot;
   const p=atDistance(q,at+half*.5);
   // Use trajectory root tangent rather than torso-facing direction during a walk.
   return offset(p,side,w,p.yaw);
 };
 const a=pin(contactD),b=pin(contactD+cycle),support=u<stance,sw=smooth((u-stance)/(1-stance));
 const lift=!support&&walking?Math.pow(Math.sin(Math.PI*clamp((u-stance)/(1-stance),0,1)),1.35)*.13*q.scale*Math.max(.12,weight):0;
 const roll=walking?(support?(u<.12?-.16*(1-smooth(u/.12)):u>stance-.12?.22*smooth((u-stance+.12)/.12):0):lerp(.22,-.16,sw)):0;
 return seated({x:support?a.x:lerp(a.x,b.x,sw),z:support?a.z:lerp(a.z,b.z,sw),y:lift,yaw:support?a.yaw:yawMix(a.yaw,b.yaw,sw),grounded:support||!walking,phase:u,roll,contactId:'walk:'+side+':'+cycleIndex,cadence:q.cadence,stanceRatio:stance});
}
export function sampleContinuity(project,scene,t,sampler){
 const index=scene.index,config=project.metadata?.m2UnifiedRig;
 if(index<0||!config?.enabled||config.continuityVersion==='v1')return scene;
 const tracks=build(project,index,sampler);
 for(let k=0;k<scene.actors.length;k++){
  const a=scene.actors[k],q=tracks[k];if(!q?.opt||!a.visible||a.vehicleId)continue;
  const elapsed=t-q.start,pos=atTime(q,t),isBridge=!a.chairArrangement&&q.bridge>0&&elapsed<q.bridge;
  // A short backward seat transfer follows the authored chair yaw, not the travel heading.
  if(a.seatLocked&&a.seatPhase==='sitDown')pos.yaw=a.worldYaw;
  if(a.chairArrangement){pos.x=a.x;pos.z=a.z;pos.y=a.y;pos.yaw=a.worldYaw;}
  const probe=atTime(q,Math.min(q.end-round,t+.045)),speed=dist(probe,pos)/.045;
  // Deterministic eyes->head->chest->pelvis turn overlap sampled purely from the track clock (100% scrub-safe)
  const tAhead=Math.min(q.end-round,t+.10),tBehind=Math.max(q.start+round,t-.08);
  const aheadPos=atTime(q,tAhead),behindPos=atTime(q,tBehind);
  const dtYaw=Math.max(.02,tAhead-tBehind);
  a.turnOverlap={headLead:wrap(aheadPos.yaw-pos.yaw),pelvisLag:wrap(behindPos.yaw-pos.yaw),yawVel:wrap(aheadPos.yaw-behindPos.yaw)/dtYaw};
  const walking=a.chairArrangement?a.chairArrangement.walking:q.steps?q.steps.walk:(a.walking||isBridge||speed>.045)&&speed>.018;
  const weight=q.steps&&walking?smooth(elapsed/.34)*smooth((q.end-t)/.43):walking?clamp(a.walkWeight||speed/.4,.15,1):0;
  a.x=pos.x;a.z=pos.z;a.y=pos.y;a.worldYaw=pos.yaw;a.distance=pos.d;
  if(q.motionV3){
   const f=q.steps;
   let load=0;
   if(f)for(const side of [-1,1]){
    for(const step of f[side<0?'left':'right'].slice(1)){
     const overlap=Math.min(.24,f.interval*.44);
     // Bring the trunk over the last planted sole before unloading the
     // trailing leg. Keep the pin and the authored end position unchanged.
     if(walking && step===f[side<0?'left':'right'].at(-1) && step.land>q.end-f.interval){
       const pin=f[side<0?'right':'left'].at(-1).to;
       const u=smooth((t-step.begin+overlap*.93)/(overlap*.93))*
         smooth((step.land-t)/(step.land-step.begin));
       const sn=Math.sin(pos.yaw),cs=Math.cos(pos.yaw);
       const advance=clamp((pin.x-pos.x)*sn+(pin.z-pos.z)*cs-.064*q.scale,0,.13*q.scale);
       pos.x+=u*(sn*advance-side*cs*.046*q.scale);
       pos.z+=u*(cs*advance+side*sn*.046*q.scale);
       a.x=pos.x;a.z=pos.z;
     }
     load-=side*smooth((t-step.begin+overlap)/overlap)*smooth((step.land+overlap-t)/overlap);
    }
   }
   a.stageMotion={load,weight,speed,walk:walking,age:elapsed,span:q.span};
  }
  a.continuityRoot=true;a.continuityBridge=isBridge;a.walking=walking;a.walkWeight=weight;
  if(a.action==='sit'&&!a.chairArrangement&&q.bridge>0&&q.anchor!==q.prevAnchor){a.continuitySit=smooth((elapsed-q.bridge)/.42);if(isBridge){a.action='idle';a.upperAction=null;a.prop='none';a.chair=null;}}
  else if(!a.chairArrangement&&a.seatPhase&&(a.seatPhase==='sitDown'||a.seatPhase==='standUp')&&Number.isFinite(a.seatTransition)){
   a.continuitySit=a.seatTransition;
   if(a.seatPhase==='standUp'){
    const wu=smooth((.45-a.seatTransition)/.35);
    a.walkWeight*=wu;
    if(wu<.02)a.walking=false;
   }
  }
  const prevTrack=q.connected&&index>0?build(project,index-1,sampler)[k]:null;
  const prevPos=prevTrack?atTime(prevTrack,prevTrack.end-round):null;
  const prevFeet=prevTrack&&prevPos?{left:stanceFor(prevTrack,prevPos,prevTrack.end-round,-1,false,0),right:stanceFor(prevTrack,prevPos,prevTrack.end-round,1,false,0)}:null;
  if(q.motionV3&&q.correction?.poseSamples&&elapsed<Math.min(.4,q.span*.6)){
    const old2Pos=prevTrack?atTime(prevTrack,prevTrack.end-.02):null,new0=atTime(q,q.start),new2=atTime(q,q.start+.02);
    const phases=(q,p,t,walking)=>q&&p?{left:stanceFor(q,p,t,-1,walking,1).phase,right:stanceFor(q,p,t,1,walking,1).phase}:{left:0,right:.5};
    const snapshots={...q.correction.poseSamples};
    // Boundary samples must use the same stride envelope as the live channel.
    for(const [key,track,age] of [['old',prevTrack,0],['old2',prevTrack,.02],['next',q,0],['next2',q,.02]]){
      if(!track?.steps)continue;
      const w=track.steps.walk?smooth(age/(track===q ? .34 : .43)):0;
      snapshots[key]={...snapshots[key],walking:track.steps.walk,walkWeight:w,stageMotion:{weight:w,load:0}};
    }
    a.motionTransition={...snapshots,length:Math.min(.4,q.span*.6),oldPhases:phases(prevTrack,prevPos,prevTrack?.end-round,!!q.correction.poseSamples.old.walking),old2Phases:phases(prevTrack,old2Pos,prevTrack?.end-.02,!!q.correction.poseSamples.old2.walking),nextPhases:phases(q,new0,q.start,walking),next2Phases:phases(q,new2,q.start+.02,walking)};
  }
  a.worldFeet={left:stanceFor(q,pos,t,-1,walking,weight,prevFeet?.left),right:stanceFor(q,pos,t,1,walking,weight,prevFeet?.right),root:pos,unit:2.79/512*q.scale,bridge:!!isBridge};
 }
 // Tracking explicit interlocutors uses corrected world positions. Camera-facing remains an authored exception.
 for(let k=0;k<scene.actors.length;k++){const a=scene.actors[k],q=tracks[k];if(a.seatLocked&&!a.continuityBridge&&a.chair){const chairYaw=Math.atan2(a.chair.s,a.chair.c);if(!(a.seatPhase==='sitDown'&&Number.isFinite(a.seatTransition)&&a.seatTransition<.999))a.worldYaw=chairYaw;const look=scene.cue?.layers?.[k]?.lookAt,j=typeof look==='string'?project.characters.findIndex(x=>x.id===look):-1,target=j>=0?scene.actors[j]:null;if(target?.visible)a.attentionYaw=wrap(Math.atan2(target.x-a.x,target.z-a.z)-a.worldYaw);continue;}if(!a.continuityRoot||a.interactionFacing||(a.walking&&!q.steps)||a.lookCamera||a.lookAway)continue;const look=scene.cue?.layers?.[k]?.lookAt;const j=typeof look==='string'?project.characters.findIndex(x=>x.id===look):-1;const target=j>=0?scene.actors[j]:null;if(target?.visible&&Math.hypot(target.x-a.x,target.z-a.z)>.04){const wanted=Math.atan2(target.x-a.x,target.z-a.z),u=q.connected&&q.turn>0?smooth((t-q.start)/q.turn):1;a.worldYaw=q.steps?yawMix(a.worldYaw,wanted,smooth((t-q.start)/.65)):q.motionV3&&q.correction?wanted+inertialOffset(wrap(q.prior.yaw-wanted),q.correction.priorYawVel,t-q.start,q.correction.duration):q.connected&&q.turn>0?yawMix(q.prior.yaw,wanted,u):wanted;}}
 return scene;
}
