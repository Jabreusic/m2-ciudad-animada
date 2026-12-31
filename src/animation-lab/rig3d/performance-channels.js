// Unified XYZ is the solver; this adapter restores the existing acting/performance channels.
// No scene-specific or actor-ID-specific gesture hacks.
import {resolveActionDirective} from '../../performance-engine/config.js';
import {evalMovingHold,computeOverlapTimes,actingProgress,smootherstep} from '../../performance-engine/curves.js';
import {solveSoftSecondary} from '../../performance-engine/deform.js';
import {actingBeatImpulse,resolveActorProfile} from './acting-director.js';
import {inertialOffset} from './continuity.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,u)=>a+(b-a)*u;
const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
const mix=(a,b,u)=>a.map((v,i)=>lerp(v,b[i],u));
// Curved 3D wrist arc interpolation: sweeps outward & slightly forward/up along a natural shoulder arc
// instead of robotic straight-line XYZ interpolation across the ribcage.
function arcMix(from,to,u,side){
 const dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2];
 const dist=Math.hypot(dx,dy,dz);
 const base=mix(from,to,u);
 if(dist<8)return base;
 const arc=Math.sin(Math.PI*clamp(u,0,1))*clamp(dist*.16,0,20);
 return [base[0]+side*arc*.48,base[1]+arc*.20,base[2]+arc*.52];
}
// Subtle cascading finger micro-life (index leads, pinky trails) for free expressive hands
// so idle/open/wave hands breathe organically instead of freezing like plastic mannequin hands.
function evalFingerLife(handPose,t,side,breath,accent){
 if(!['neutral','open','wave'].includes(handPose))return null;
 const amp=handPose==='open'?.085:handPose==='wave'?.075:.055;
 const drive=breath*.55+clamp(accent,-.4,.6)*.45;
 const f=(lag,scale)=>{
  const w=Math.sin(t*1.55+side*.9-lag)*.55+drive*.45;
  return {curlDelta:w*amp*scale,spreadDelta:handPose==='open'?-w*.035*scale:0};
 };
 return {index:f(0,.78),middle:f(.28,.95),ring:f(.56,1.10),pinky:f(.84,1.25)};
}
// Deterministic prosody analyzer for any dialogue text (works even without explicit config.acting!).
function analyzeCueProsody(text,duration){
 const raw=String(text||'').trim();
 if(!raw)return {isQuestion:false,isExclaim:false,isHesitant:false,beats:[{at:Math.min(.5,duration*.28),w:.68}]};
 const isQuestion=/[?¿]/.test(raw);
 const isExclaim=/[!¡]/.test(raw);
 const isHesitant=/\.\.\.|…/.test(raw);
 const clauses=raw.split(/[,.;:!?¡¿…]+/).map(s=>s.trim()).filter(Boolean);
 const count=clamp(clauses.length,1,3);
 const beats=[];
 for(let i=0;i<count;i++){
  const frac=count===1?.32:(i+.38)/count;
  const at=clamp(duration*frac,.22,Math.max(.25,duration-.24));
  const w=(i===count-1&&isExclaim)?.96:(i===0?.78:.58)*(isHesitant?.72:1);
  beats.push({at,w});
 }
 return {isQuestion,isExclaim,isHesitant,beats};
}
const FIELDS=['pelvisX','pelvisY','pelvisTilt','lumbarBend','chestBend','neckBend','headTilt','headNod','shoulderLiftL','shoulderLiftR','weightBias','squashY'];
const exprSet=new Set(['angry','nervous','anxious','sad','tired','confused','suspicious','deadpan']);
const poseGesture=(a,speaking)=>[
 'point','wave','think','crossed','searchPocket','shrug','shock','carry','lean','sad',
 'phone','readPhone','typePhone','laugh','bellyLaugh','celebrate','facepalm','panic',
 'drink','eat','hug','clap','slowClap','whisper','interrupt','dramaticGasp',
 'serveFood','openDrawer','doubleTake','eyebrowRaise','standUp','playGuitar',
 'limp','sneak','sneakLeft','jump','kneel','fall','faint','lie','dance','bow','stretch','salute','work','flex','ride',
 'punch','combo','kick','uppercut','shove','dodge','block','parry','hitReact','knockback','takeCover','aim','shoot','grapple','clash','dash','powerUp'
].includes(a)?a:a==='argue'?'open':speaking||a==='talk'?'open':'neutral';
export function evaluateUnifiedPerformance(spec,index,pose,t,skel,director,config){
 const sample=evaluateTransition(spec,index,pose,t,skel,director,config);
 const stage=pose.stageMotion;
 if(stage){
   const b=sample.body,load=stage.load;
   // Plan the mass shift before toe-off. The sole solver still gets the final say.
   b.pelvisX+=load*(stage.walk?21:12);
   b.lateral+=load*.057;
   b.shoulderL-=load*1.8;b.shoulderR+=load*1.8;
   if(stage.walk){
     // Match the standing origin as the renderer changes stance.
     b.pelvisY+=(1-stage.weight)*(5.2/.35);
     b.chest-=.065*(1-stage.weight);
   }
 }
 return sample;
}
function evaluateTransition(spec,index,pose,t,skel,director,config){
 const m=pose.motionTransition;if(!m||t<m.at||t-m.at>=m.length)return evaluateCore(spec,index,pose,t,skel,director,config);
 const clean=v=>({...v,previousPose:null,prevAction:v.action,actionBlend:1,motionTransition:null});
 const current=evaluateCore(spec,index,clean(pose),t,skel,director,config),a=evaluateCore(spec,index,clean(m.old),m.at-1e-6,skel,director,config),b=evaluateCore(spec,index,clean(m.old2),m.at-m.dt,skel,director,config),n=evaluateCore(spec,index,clean(m.next),m.at+1e-6,skel,director,config),n2=evaluateCore(spec,index,clean(m.next2),m.at+m.dt,skel,director,config);
 const age=t-m.at,fix=(val,old,prior,next,next2,cap=75)=>val+inertialOffset(old-next,clamp(((old-prior)-(next2-next))/m.dt,-cap,cap),age,m.length);
 for(const k of Object.keys(current.body))if([current.body[k],a.body[k],b.body[k],n.body[k],n2.body[k]].every(Number.isFinite))current.body[k]=fix(current.body[k],a.body[k],b.body[k],n.body[k],n2.body[k],60);
 const sampleHands=current.hands;current.hands=(sit,y,phase)=>{
  const cur=sampleHands(sit,y,phase),oldSit=m.old.action==='sit'?1:0,nextSit=m.next.action==='sit'?1:0;
  const old=a.hands(oldSit,y,m.oldPhases),prev=b.hands(oldSit,y,m.old2Phases),next=n.hands(nextSit,y,m.nextPhases),next2=n2.hands(nextSit,y,m.next2Phases);
  for(const k of ['left','right']){cur[k].v=cur[k].v.map((value,i)=>fix(value,old[k].v[i],prev[k].v[i],next[k].v[i],next2[k].v[i],95));cur[k].from=old[k].hand;cur[k].blend=smooth(age/m.length);}
  return cur;
 };current.motionC1=true;return current;
}
function evaluateCore(spec,index,pose,t,skel,director,config){
 const profile=resolveActorProfile(spec.id),action=pose.action||'idle',upper=pose.upperAction||action;
 const prev=pose.previousPose,previous=pose.prevAction||prev?.action||action;
 const prevUpper=prev?.upperAction||previous;
 const blend=prev?clamp(pose.actionBlend??1,0,1):previous!==action?smooth((pose.elapsed??1)/.32):1;
 // Separate shot/action elapsed from speaking elapsed (story.js sets cueElapsed=0 for silent actors!).
 const actElapsed=Number.isFinite(pose.actionElapsed)?pose.actionElapsed:Number.isFinite(pose.elapsed)?pose.elapsed:(pose.cueElapsed??0);
 const elapsed=pose.speaking===true?(pose.cueElapsed??actElapsed):actElapsed, duration=pose.cueDuration??3;
 const speaking=pose.speaking===true, idle=pose.idle;
 const weighted=(tau)=>{
  const now=resolveActionDirective(upper,{...pose,t:tau},skel),old=resolveActionDirective(prevUpper,{...pose,...prev,t:tau-.08},skel),body={};
  for(const k of FIELDS)body[k]=lerp(old[k]??0,now[k]??0,blend);
  return body;
 };
 const overlap=computeOverlapTimes(t,config,'follow');
 const pelvic=weighted(overlap.pelvis),lumbar=weighted(overlap.lumbar),chest=weighted(overlap.chest),head=weighted(overlap.head),shoulders=weighted(overlap.shoulders);
 const directed=director?.evaluate(spec.id,t),dp=director?.evaluate(spec.id,overlap.pelvis),dc=director?.evaluate(spec.id,overlap.chest),dh=director?.evaluate(spec.id,overlap.head);
 const hold=evalMovingHold(t,index+1.3,profile.energyMul*(config?.acting?.movingHold??1));
 const cueStart=t-elapsed;
 const prosody=speaking&&!director?analyzeCueProsody(pose.cueText,duration):null;
 const speechGate=speaking&&Number.isFinite(pose.mouth)?(.32+.68*smooth(pose.mouth/.20)):1;
 const rawAccent=tau=>{
  if(!speaking)return 0;
  if(prosody){
   let sum=0;
   for(const b of prosody.beats)sum+=actingBeatImpulse(tau,cueStart+b.at,clamp(duration*.42,.65,1.25),.24)*b.w;
   return clamp(sum,-.95,1.15)*speechGate;
  }
  const peak=cueStart+Math.min(.5,duration*.28),mid=cueStart+duration*.68;
  return (actingBeatImpulse(tau,peak,1.0,.24)*.72+(duration>1.8?actingBeatImpulse(tau,mid,1.1,.2)*.46:0))*speechGate;
 };
 const accent=directed?.b??rawAccent(t),lead=dc?.lead??rawAccent(overlap.chest+.1),lag=dh?.lag??rawAccent(overlap.head-.12);
 const active=upper==='argue'||speaking;
 const intensity=clamp(pose.intensity??1,.2,1.5),weight=dp?.weight??pelvic.weightBias;
 const listen=dc?.listen??0,orient=dc?.listenSide??0,prep=dp?.prepare??0;
 const rest=idle&&!speaking&&!pose.walking&&!pose.running?clamp(idle.amount??0,0,1):0;
 const idleGesture=rest>0&&idle.weight>.01?idle.gesture:null;
 const idleEnv=rest*clamp(idle?.weight??0,0,1);
 const expression=pose.expression;
 const fear=['nervous','anxious','fear'].includes(expression)?1:0,angry=expression==='angry'?1:0,sad=['sad','tired'].includes(expression)?1:0;
 const qTilt=prosody?.isQuestion?(.055*profile.dominantSide*clamp(accent+.35,0,1)):0;
 const qBrow=prosody?.isQuestion?.14*clamp(accent+.4,0,1):0;
 const headAction=pose.headAction;
 let headPitch=head.neckBend+head.headNod,headRoll=head.headTilt+qTilt;
 if(headAction==='lookUp')headPitch-=.14;if(headAction==='lookDown')headPitch+=.16;
 if(headAction==='tiltLeft')headRoll-=.16;if(headAction==='tiltRight')headRoll+=.16;
 if(headAction==='shake')headRoll+=Math.sin((pose.headElapsed??elapsed)*11)*.032;
 if(idleGesture==='nod')headPitch+=Math.sin((idle.phase??0)*Math.PI*3)*.095*idleEnv;
 if(idleGesture==='checkWatch'||idleGesture==='rubChin'||idleGesture==='adjustCollar')headPitch+=.13*idleEnv;
 const torsoAction=pose.torsoAction;
 const torsoExtra=torsoAction==='leanForward'?.15:torsoAction==='leanBack'?-.14:torsoAction==='slouch'?.14:torsoAction==='tense'?.05:0;
 const gait=pose.walking||pose.running;
 const body={
  pelvisX:clamp(pelvic.pelvisX*.55+orient*1.8-prep*profile.dominantSide*1.5+weight*profile.weightScale*.67+hold.weightDrift*3.3*rest,-13,13),
  pelvisY:clamp(-((action==='sit'?0:pelvic.pelvisY)*.50)+Math.max(0,-accent)*2.5-sad*3+hold.pelvisBob*.72,-12,7),
  pelvisTilt:clamp(pelvic.pelvisTilt+weight*.035,-.18,.18),
  lumbar:clamp((lumbar.lumbarBend+torsoExtra+angry*.035+sad*.058+fear*.025+lead*.04+(prosody?.isExclaim?.028*clamp(lead,0,1):0))*intensity,-.25,.34),
  chest:clamp((chest.chestBend+.034*listen-.028*prep+torsoExtra*.55+lag*.04+angry*.03+sad*.028)*intensity,-.25,.32),
  lateral:clamp(-weight*.045+.035*lead+hold.weightDrift*.024*rest,-.11,.11),
  headPitch:clamp(headPitch+.031*listen+lag*.07+sad*.065+fear*.018,-.35,.35),
  headRoll:clamp(headRoll-.045*lead+.055*lag+hold.microHead+weight*.03,-.25,.25),
  shoulderL:clamp(-shoulders.shoulderLiftL+1.9*orient-1.3*listen+hold.shoulderBreath*.6+(profile.dominantSide===-1?1:.62)*accent*4.5,-12,13),
  shoulderR:clamp(-shoulders.shoulderLiftR-1.9*orient-1.3*listen+hold.shoulderBreath*.6+(profile.dominantSide===1?1:.62)*lag*4.5,-12,13),
  squash:clamp(pelvic.squashY+hold.chestExpand+accent*.011,.92,1.08),
  hairSway:clamp((lag-lead)*1.8+hold.microHead*14,-4,4),
  browL:clamp(accent*.18+qBrow*.7,-.3,.3),browR:clamp(accent*.28+qBrow,-.3,.3)
 };
 // Existing deterministic spring driver: approximate projected body-channel motion, not a second skeleton.
 const secondary=solveSoftSecondary(tau=>{
  const q=director?.evaluate(spec.id,tau),a=q?.b??rawAccent(tau),w=q?.weight??weighted(tau).weightBias,h=evalMovingHold(tau,index+1.3,.65);
  const x=w*profile.weightScale*.85+h.weightDrift*2.5*rest,y=-a*3+h.pelvisBob;
  return {pelvisPos:[x,y],chestPos:[x+5*a,y-85],chestRot:a*.06,headPos:[x+7*a,y-150],headRot:a*.08};
 },t,config);
 const mood=directed?.emotion;
 const gesture=directed?.gesture||poseGesture(upper,speaking);
 const prevGesture=poseGesture(prevUpper,prev?.speaking===true);
 const baseOpen=clamp(directed?.open??(gesture==='neutral'?.08:gesture==='point'?.68:gesture==='shrug'?.72:gesture==='open'?(upper==='argue'?.76:.48*(sad?.62:prosody?.isExclaim?1.18:1)):.62),0,1);
 const open=clamp(baseOpen+accent*.19,0,1);
 const previousOpen=prev?.speaking?.48:prevGesture==='neutral'?.08:.60;
 function target(side,gesture,amt,sit,pelvisY,phase,prior=false){
  const dom=profile.dominantSide===side;
  // Asymmetric arm energy & subtle phase lag break robotic mirror symmetry during dialogue and idle holds.
  const armLead=dom?accent:(lag*.72);
  const a=clamp(amt*(dom?1:.54)+(gesture==='open'?armLead*(dom?.14:.07):0),0,1.05);
  const sx=skel.shoulderHalf,sy=skel.legSpan+skel.torsoLen*.70+pelvisY;
  const fullArm=skel.upperArmLen+skel.lowerArmLen;
  // Natural relaxed standing posture: soft elbow bend (87-89% reach) & subtle left/right asymmetry instead of stiff straight arms.
  const restBend=dom?.875:.895;
  const restBreath=hold.breath*(dom?1.4:.9);
  const baseClearX=Math.max(sx+10,Math.max(skel.chestHalf||sx,skel.waistHalf||sx)*.72+(skel.upperArmW||26)*.38+3);
  let x=side*(baseClearX+a*30+(dom?2:-1)),y=sy-fullArm*restBend+a*86+restBreath,z=(dom?17:13)+a*50,hand=a>.22?'open':'neutral';
  let palmHintLocal=null;
  if(gesture==='open'&&a>.22){
   palmHintLocal=prosody?.isQuestion?[side*.25,.85,.45]:dom?[-side*.62,.42,.66]:[-side*.75,.28,.55];
  }
  if(gait){
    const w=clamp(pose.walkWeight??1,0,1);
    const swing=Math.cos(phase*Math.PI*2-.22)*29;
    const walkMix=pose.stageMotion?w:1;
    x=lerp(x,side*(sx+15),walkMix);
    y=lerp(y,sy-fullArm*.91+Math.abs(swing)*.23,walkMix);
    z=lerp(z,8-swing,walkMix);
    if(w>.5){hand='neutral';palmHintLocal=null;}
  }
  else if(sit>.1){x=side*(sx+7+a*12);y=skel.legSpan+pelvisY+skel.torsoLen*.25+a*42;z=52+a*15;}
  if(gesture==='point'&&dom){
   const ptPop=smooth(actElapsed/.24);
   x=lerp(x,side*(sx+30+a*30),ptPop);y=lerp(y,sy-24+17*a+accent*5,ptPop);z=lerp(z,61+a*17,ptPop);hand='point';palmHintLocal=[-side*.82,.15,.55];
  }
  if(gesture==='shrug'||gesture==='calm'){
   const shEnv=gesture==='shrug'?smooth(actElapsed/.26)*(1-.22*smooth((actElapsed-.82)/.70)):1;
   x=lerp(x,side*(sx+14+a*(dom?39:31)),shEnv);y=lerp(y,sy-(dom?41:46)+a*37+hold.breath*1.6,shEnv);z=lerp(z,31+20*a,shEnv);hand='open';
   palmHintLocal=gesture==='calm'?[0,-.92,.38]:[side*.20,.90,.38];
  }
  if(gesture==='wave'&&dom){x=side*(sx+29+Math.cos(t*5.6)*4);y=sy+25+Math.sin(t*5.6)*6.5;z=27;hand='wave';palmHintLocal=[0,.18,.98];}
  if(gesture==='think'){
   if(dom){x=side*(18+Math.sin(t*1.35)*1.8);y=sy+26+hold.breath*1.4;z=46;hand='pinch';}
   else{x=side*(sx*.52);y=sy-56+hold.breath*1.2;z=42;hand='neutral';}
  }
  if(gesture==='crossed'){x=-side*(sx*.28);y=sy-43+(dom?8:0)+hold.breath*1.8;z=44+(dom?8:0);hand='neutral';}
  if(gesture==='searchPocket'){x=side*(sx*.65);y=skel.legSpan+pelvisY-5+Math.sin(t*3.2)*2;z=20;hand='neutral';}
  if(gesture==='shock'){
   const shPop=smooth(actElapsed/.22)*(1-.18*smooth((actElapsed-.58)/.68));
   x=lerp(x,side*(sx+(dom?18:13)),shPop);y=lerp(y,sy+(dom?15:9)+hold.breath*1.8,shPop);z=lerp(z,42,shPop);hand='open';
  }
  if(gesture==='sad'||gesture==='lean'){x=side*(sx+7);y=sy-fullArm*.92+hold.breath*1.1;z=6;hand='neutral';}
  // Fase 1 Sitcom & Episode choreography (anatomical 3D hand targets + poses)
  if(gesture==='phone'||gesture==='readPhone'){
   if(dom){x=side*(sx*.48);y=sy-28;z=54;hand='phone';}
   else{x=side*(sx+8);y=sy-74;z=16;hand='neutral';}
  }
  if(gesture==='typePhone'){
   const tap=Math.sin(t*9.5)*2.2;
   if(dom){x=side*(sx*.36);y=sy-32;z=50;hand='phone';}
   else{x=-side*4+side*tap*.6;y=sy-29+Math.abs(tap);z=55;hand='type';}
  }
  if(gesture==='laugh'){
   const burst=.4+.6*Math.pow(.5+.5*Math.sin(t*1.65),1.4);
   const b=Math.sin(t*7.2)*5*burst;
   x=side*(sx+(dom?18:13));y=sy-(dom?30:36)+b;z=34;hand='open';
  }
  if(gesture==='bellyLaugh'){
   const burst=.4+.6*Math.pow(.5+.5*Math.sin(t*1.65),1.4);
   const b=Math.sin(t*7.2)*4.2*burst;
   x=side*(sx*.44);y=skel.legSpan+pelvisY+skel.torsoLen*.26+b;z=36;hand='open';
  }
  if(gesture==='celebrate'){
   const w=Math.sin(t*5.8+(dom?0:.7))*8;
   x=side*(sx+26);y=sy+(dom?66:58)+w;z=24;hand=Math.sin(t*2.9)>0?'fist':'open';
  }
  if(gesture==='facepalm'){
   if(dom){x=side*6;y=sy+(skel.neckLen||16)+(skel.headR||52)*1.08;z=Math.max(52,(skel.headR||52)*1.04);hand='open';}
   else{x=side*(sx+10);y=sy-76;z=10;hand='neutral';}
  }
  if(gesture==='panic'){
   const sh=Math.tanh(Math.sin(t*4.8+(dom?0:.8))*1.8)*5.5;
   x=side*(sx+(dom?16:12));y=sy+(dom?26:19)+sh;z=34;hand='open';
  }
  if(gesture==='drink'){
   const rawS=.5+.5*Math.sin(t*1.85);
   const sip=rawS*rawS*(3-2*rawS);
   // Match anatomical right hand (canvas slot left -> side === -1) where propGlass anchors
   if(side===-1){x=side*lerp(sx*.75,12,sip);y=lerp(sy-28,sy+24,sip);z=lerp(48,44,sip);hand='glass';}
   else{x=side*(sx+10);y=sy-76;z=10;hand='neutral';}
  }
  if(gesture==='eat'){
   const rawB=.5+.5*Math.sin(t*2.55);
   const bite=rawB*rawB*(3-2*rawB);
   if(dom){x=side*lerp(sx*.55,10,bite);y=lerp(sy-38,sy+24,bite);z=lerp(44,42,bite);hand='pinch';}
   else{x=side*(sx*.55);y=sy-42;z=38;hand='open';}
  }
  if(gesture==='hug'){
   x=side*(sx+18);y=sy-4+(dom?8:-4)+hold.breath*1.8;z=58;hand='open';
  }
  if(gesture==='clap'||gesture==='slowClap'){
   const freq=gesture==='clap'?6.4:2.6;
   const strike=Math.pow(.5+.5*Math.sin(t*freq),2.4);
   x=side*lerp(33,13,strike);y=sy-16+(side>0?3:-3)+(gesture==='clap'?strike*4.5:0)+hold.breath;z=54;hand='open';
  }
  if(gesture==='whisper'){
   if(dom){x=side*14;y=sy+20+hold.breath*1.4;z=40;hand='open';}
   else{x=side*(sx+6);y=sy-68+hold.breath;z=16;hand='neutral';}
  }
  if(gesture==='interrupt'){
   const iPop=smooth(actElapsed/.22);
   if(dom){x=lerp(x,side*(sx+14),iPop);y=lerp(y,sy+8+hold.breath*1.5,iPop);z=lerp(z,60,iPop);hand='open';}
   else{x=side*(sx*.90);y=sy-62+hold.breath;z=16;hand='neutral';}
  }
  if(gesture==='dramaticGasp'){
   const gPop=smooth(actElapsed/.20)*(1-.18*smooth((actElapsed-.6)/.65));
   x=lerp(x,side*18,gPop);y=lerp(y,sy+14+hold.breath*2.0,gPop);z=lerp(z,44,gPop);hand='open';
  }
  if(gesture==='serveFood'){
   if(dom){x=side*(sx+16);y=sy-22;z=62;hand='open';}
   else{x=side*(sx+4);y=sy-48;z=18;hand='neutral';}
  }
  if(gesture==='openDrawer'){
   const pull=.5+.5*Math.sin(t*2.6);
   if(dom){x=side*(sx*.52);y=sy-48;z=lerp(64,34,pull);hand='pinch';}
   else{x=side*(sx+10);y=sy-66;z=16;hand='neutral';}
  }
  if(gesture==='carry'){
   x=side*(sx*.74);y=sy-38;z=46;hand='open';
  }
  if(gesture==='doubleTake'){
   const pop=Math.sin(Math.PI*clamp(((actElapsed||0)-.15)/.38,0,1));
   x=side*(sx+14+pop*8);y=sy-16+pop*22;z=34+pop*10;hand='open';
  }
  if(gesture==='eyebrowRaise'){
   if(dom){x=side*(sx*.88);y=sy-64;z=16;hand='neutral';}
   else{x=side*(sx+6);y=sy-78;z=10;hand='neutral';}
  }
  if(gesture==='standUp'){
   const u=clamp((actElapsed||0)/1.2,0,1);
   const push=u<.45?Math.sin(Math.PI*(u/.45)):0;
   x=side*(sx+8);y=lerp(sy-72,skel.legSpan+pelvisY+12,push);z=lerp(12,48,push);hand=push>.2?'open':'neutral';
  }
  if(gesture==='playGuitar'){
   const strum=Math.sin(t*10)*7;
   if(side<0){x=-sx*.45;y=skel.legSpan+pelvisY+skel.torsoLen*.34+strum;z=48;hand='guitar';}
   else{x=sx+18;y=skel.legSpan+pelvisY+skel.torsoLen*.42;z=50;hand='guitar';}
  }
  // Fase 3 Locomotion, Floor Postures, Expressiveness & Vehicles
  if(gesture==='sneak'||gesture==='sneakLeft'){
   const sway=Math.sin(t*4.2+side)*8;
   x=side*(sx+18);y=sy-34+sway*.5;z=36+sway;hand='open';
  }
  if(gesture==='limp'){
   const drop=Math.max(0,Math.sin(((t*.85)%1)*Math.PI*2));
   x=side*(sx+12+(side>0?drop*10:0));y=sy-66+(side<0?drop*14:-drop*6);z=14+side*12*drop;hand='neutral';
  }
  if(gesture==='jump'){
   const u=(t*.95)%1;
   if(u<.22){const c=Math.sin(Math.PI*(u/.22));x=side*(sx+16);y=sy-58;z=-18*c;hand='open';}
   else if(u<.78){const a=Math.sin(Math.PI*((u-.22)/.56));x=side*(sx+24);y=sy+48*a;z=22*a;hand='open';}
   else{x=side*(sx+14);y=sy-48;z=26;hand='open';}
  }
  if(gesture==='kneel'){
   if(side<0){x=side*(sx*.65);y=skel.legSpan+pelvisY+12;z=46;hand='open';}
   else{x=side*(sx+10);y=sy-58;z=18;hand='neutral';}
  }
  if(gesture==='dance'){
   const ph=t*5.4;
   const lift=Math.sin(ph+(side>0?Math.PI:0));
   x=side*(sx+22+lift*10);y=sy-6+lift*34;z=32+Math.cos(ph)*12;hand=lift>.2?'open':'fist';
  }
  if(gesture==='bow'){
   x=side*(sx*.68);y=sy-54;z=24;hand='open';
  }
  if(gesture==='stretch'){
   const rawSt=.5+.5*Math.sin(t*1.65);
   const s=rawSt*rawSt*(3-2*rawSt);
   x=side*(sx+16+s*10);y=sy+56+s*22;z=14;hand='open';
  }
  if(gesture==='salute'){
   // Crisp right-hand salute (anatomical right = slot left = side === -1) to right brow/temple
   if(side<0){x=-24;y=sy+(skel.neckLen||16)+(skel.headR||50)*.98;z=32;hand='open';}
   else{x=sx+6;y=sy-(skel.upperArmLen+skel.lowerArmLen)*.92;z=6;hand='neutral';}
  }
  if(gesture==='work'){
   // Natural bursty typing cadence with brief reading pauses instead of constant 14 rad/s buzz
   const typingBurst=.35+.65*Math.pow(.5+.5*Math.sin(t*1.4),1.6);
   const tap=Math.sin(t*7.8+side*1.7)*3.2*typingBurst;
   x=side*(sx*.52);y=sy-42+tap;z=54;hand='type';
  }
  if(gesture==='flex'){
   x=side*(sx+28);y=sy+34;z=14;hand='fist';
  }
  if(gesture==='ride'){
   const steer=Math.sin(t*2.2)*5;
   x=side*(sx+14);y=sy-16+side*steer*.4;z=62-side*steer;hand='handlebar';
  }
  if(gesture==='fall'){
   x=side*(sx+34);y=sy+14;z=34;hand='open';
  }
  if(gesture==='faint'){
   const u=clamp((actElapsed||0)/1.4,0,1);
   if(u<.40&&side<0){x=-8;y=sy+(skel.neckLen||16)+(skel.headR||50)*1.05;z=40;hand='open';}
   else{x=side*(sx+28);y=sy-28;z=16;hand='open';}
  }
  if(gesture==='lie'){
   x=side*(sx+12);y=sy-54;z=10;hand='neutral';
  }
  // Fase 5 Action & Anime Combat Choreography
  if(gesture==='punch'){
   const ph=(t*2.6)%1,hit=Math.sin(Math.PI*clamp((ph-.18)/.42,0,1));
   if(side<0){x=lerp(-sx-8,-6,hit);y=sy-12+hit*10;z=lerp(20,92,hit);hand='fist';}
   else{x=sx*.85;y=sy+4;z=36;hand='fist';}
  }
  if(gesture==='combo'){
   const beat=Math.floor((t*4.2)%3),ph=(t*4.2)%1,hit=Math.sin(Math.PI*clamp(ph/.7,0,1));
   const active=(beat===0&&side<0)||(beat===1&&side>0)||(beat===2&&side<0);
   if(active){x=side*lerp(sx+6,8,hit);y=sy-10+(beat===2?28*hit:6*hit);z=lerp(24,90,hit);hand='fist';}
   else{x=side*(sx*.85);y=sy+4;z=36;hand='fist';}
  }
  if(gesture==='uppercut'){
   const ph=(t*2.4)%1,hit=Math.sin(Math.PI*clamp((ph-.20)/.48,0,1));
   if(side<0){x=-12;y=lerp(sy-54,sy+62,hit);z=lerp(24,62,hit);hand='fist';}
   else{x=sx*.9;y=sy+2;z=34;hand='fist';}
  }
  if(gesture==='kick'){
   x=side*(sx+14);y=sy+6+(side<0?8:-4);z=38;hand='fist';
  }
  if(gesture==='shove'){
   const ph=(t*2.2)%1,push=Math.sin(Math.PI*clamp(ph/.65,0,1));
   x=side*(sx*.75);y=sy-14;z=lerp(24,84,push);hand='open';
  }
  if(gesture==='dodge'){
   x=side*(sx+10);y=sy+4;z=34;hand='fist';
  }
  if(gesture==='block'){
   x=side*14;y=sy+18+(side<0?6:-4);z=48;hand='fist';
  }
  if(gesture==='parry'){
   const sw=Math.sin(Math.PI*clamp(((t*2.6)%1)/.65,0,1));
   if(side<0){x=-sx-28*sw;y=sy+14;z=lerp(36,68,sw);hand='open';}
   else{x=sx*.85;y=sy-4;z=34;hand='fist';}
  }
  if(gesture==='hitReact'||gesture==='knockback'){
   x=side*(sx+28);y=sy+16;z=24;hand='open';
  }
  if(gesture==='takeCover'){
   x=side*(sx*.62);y=sy+24;z=40;hand='fist';
  }
  if(gesture==='aim'||gesture==='shoot'){
   const rec=gesture==='shoot'?Math.pow(Math.max(0,Math.sin(t*14)),4):0;
   if(side<0){x=-sx*.65;y=sy-6+rec*14;z=80-rec*12;hand='cylinder';}
   else{x=sx*.45;y=sy-12+rec*10;z=64-rec*10;hand='open';}
  }
  if(gesture==='grapple'){
   x=side*(sx*.85);y=sy-2;z=68;hand='cylinder';
  }
  if(gesture==='clash'){
   const vib=Math.sin(t*26)*2.5;
   x=side*12+vib;y=sy-6+vib*.5;z=72;hand='fist';
  }
  if(gesture==='dash'){
   if(side<0){x=-(sx+22);y=sy-26;z=-42;hand='open';}
   else{x=sx+14;y=sy-12;z=46;hand='fist';}
  }
  if(gesture==='powerUp'){
   const vib=Math.sin(t*28)*3;
   x=side*(sx+22)+vib;y=sy-42+vib;z=26;hand='fist';
  }
  if(!prior&&!gait&&idleGesture&&dom&&idleEnv>0){
    const q=idleGesture==='checkWatch'?[side*(sx*.55),sy-45,55]:idleGesture==='rubChin'?[side*12,sy+25,31]:idleGesture==='adjustCollar'?[side*13,sy-6,27]:idleGesture==='scratchNeck'?[side*18,sy+16,4]:null;
    if(q){[x,y,z]=arcMix([x,y,z],q,idleEnv*.85,side);hand='pinch';palmHintLocal=null;}
  }
  return {v:[x,y,z],hand,palmHintLocal};
 }
 function hands(sit,pelvisY,phases){
  const out={};
  for(const [slot,side] of [['left',-1],['right',1]]){
   const cur=target(side,gesture,open,sit,pelvisY,phases[slot]),pr=target(side,prevGesture,previousOpen,sit,pelvisY,phases[slot],true);
   const dom=profile.dominantSide===side;
   // Staggered curved-arc transition: `blend` from performance.js is already smoothstep-eased,
   // so avoid double-easing whip spikes while giving dominant arm a gentle lead & subtle settle.
   const uArm=blend>=1?1:blend<=0?0:(dom
    ? clamp(smooth(clamp(blend*1.08,0,1))*.35+clamp(blend*1.08,0,1)*.65+Math.sin(Math.PI*2*blend)*.018,0,1.03)
    : clamp((blend-.08)/.92,0,1));
   // Organic wrist follow-through & cascading finger breath for free hands
   const transitionDrag=blend>0&&blend<1?-Math.sin(Math.PI*blend)*.16:0;
   const waveDev=gesture==='wave'&&dom?-Math.cos(t*5.6)*.22:0;
   const speechFlex=gesture==='open'?(lag-accent)*(dom?.18:.10):0;
   const wristDofs={
    pronation:prosody?.isQuestion&&dom&&gesture==='open'?-.22:0,
    flexion:clamp(transitionDrag+speechFlex,-.28,.28),
    deviation:clamp(waveDev,-.26,.26)
   };
   const fingerOverrides=evalFingerLife(cur.hand,t,side,hold.breath,dom?accent:lag);
   out[slot]={v:blend>=1?cur.v:arcMix(pr.v,cur.v,uArm,side),hand:cur.hand,from:pr.hand,blend,palmHintLocal:cur.palmHintLocal,wristDofs,fingerOverrides};
  }return out;
 }
 return {body,secondary,hold,gesture,open,accent,mood,profile,blend,hands,listenerIdle:idleGesture};
}

// Opt-in blocking for a lateral handoff. Targets remain in actor coordinates.
// Keep the grip pin authoritative; the arc only affects the unloaded hand.
export function exchangePosture(d,step,side,weight,skel){
 const reach=weight,arc=Math.sin(Math.PI*weight);
 const ready=d.prepare??0,listen=d.listen??0;
 const sway=step.load,settle=d.lag-d.lead;
 const free=-side,shoulder=skel.shoulderHalf;
 const height=skel.legSpan;
 const assist=3.4*ready+2.8*d.lead+2*reach-1.6*listen;
 const counter=1.9*sway+1.4*d.listenSide;
 const lift=s=>(s===side?assist:1.8*d.lag-1.6*ready)+s*counter;
 const balance=3.5*d.weight+side*(3*ready-1.7*settle);
 return {
   rest:[side*(shoulder+16+6*listen+3*d.lag),height+10+7*listen+4*d.lag,22+8*listen],
   arc:[-side*4*arc,19*arc,9*arc],
   pose:{
     [(side>0?'left':'right')+'HandTarget']:[
       free*(shoulder+18+5*d.lag)+sway*7,height+9+9*ready+7*listen-4*d.lag,
       19+9*listen+7*side*sway+7*d.lag],
     shoulderLiftL:lift(-1),shoulderLiftR:lift(1),
     pelvisOffset:[(step.pelvis-step.x)*.89+balance,2-3*sway*sway-1.4*ready,0],
     chestLeanX:-.015*sway+.027*d.lead+.019*d.listenSide,
     chestLeanZ:.022*d.b+.035*ready+.024*listen,
     headPitch:d.down*.25+.048*listen+.032*settle,
     headRoll:.044*d.weight-.022*d.listenSide
   }
 };
}
