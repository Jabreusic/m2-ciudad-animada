// Unified XYZ is the solver; this adapter restores the existing acting/performance channels.
// No scene-specific or actor-ID-specific gesture hacks.
import {resolveActionDirective} from '../../performance-engine/config.js';
import {evalMovingHold,computeOverlapTimes} from '../../performance-engine/curves.js';
import {solveSoftSecondary} from '../../performance-engine/deform.js';
import {actingBeatImpulse,resolveActorProfile} from './acting-director.js';
import {inertialOffset} from './continuity.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,u)=>a+(b-a)*u;
const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
const mix=(a,b,u)=>a.map((v,i)=>lerp(v,b[i],u));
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
 const age=t-m.at,fix=(val,old,prior,next,next2)=>val+inertialOffset(old-next,clamp(((old-prior)-(next2-next))/m.dt,-250,250),age,m.length);
 for(const k of Object.keys(current.body))if([current.body[k],a.body[k],b.body[k],n.body[k],n2.body[k]].every(Number.isFinite))current.body[k]=fix(current.body[k],a.body[k],b.body[k],n.body[k],n2.body[k]);
 const sampleHands=current.hands;current.hands=(sit,y,phase)=>{
  const cur=sampleHands(sit,y,phase),oldSit=m.old.action==='sit'?1:0,nextSit=m.next.action==='sit'?1:0;
  const old=a.hands(oldSit,y,m.oldPhases),prev=b.hands(oldSit,y,m.old2Phases),next=n.hands(nextSit,y,m.nextPhases),next2=n2.hands(nextSit,y,m.next2Phases);
  for(const k of ['left','right']){cur[k].v=cur[k].v.map((value,i)=>fix(value,old[k].v[i],prev[k].v[i],next[k].v[i],next2[k].v[i]));cur[k].from=old[k].hand;cur[k].blend=smooth(age/m.length);}
  return cur;
 };current.motionC1=true;return current;
}
function evaluateCore(spec,index,pose,t,skel,director,config){
 const profile=resolveActorProfile(spec.id),action=pose.action||'idle',upper=pose.upperAction||action;
 const prev=pose.previousPose,previous=pose.prevAction||prev?.action||action;
 const prevUpper=prev?.upperAction||previous;
 const blend=prev?clamp(pose.actionBlend??1,0,1):previous!==action?smooth((pose.elapsed??1)/.32):1;
 const elapsed=pose.cueElapsed??pose.elapsed??0, duration=pose.cueDuration??3;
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
 const rawAccent=tau=>{if(!speaking)return 0;const peak=cueStart+Math.min(.5,duration*.28),mid=cueStart+duration*.68;return actingBeatImpulse(tau,peak,1.0,.24)*.72+(duration>1.8?actingBeatImpulse(tau,mid,1.1,.2)*.46:0);};
 const accent=directed?.b??rawAccent(t),lead=dc?.lead??rawAccent(overlap.chest+.1),lag=dh?.lag??rawAccent(overlap.head-.12);
 const active=upper==='argue'||speaking;
 const intensity=clamp(pose.intensity??1,.2,1.5),weight=dp?.weight??pelvic.weightBias;
 const listen=dc?.listen??0,orient=dc?.listenSide??0,prep=dp?.prepare??0;
 const rest=idle&&!speaking&&!pose.walking&&!pose.running?clamp(idle.amount??0,0,1):0;
 const idleGesture=rest>0&&idle.weight>.01?idle.gesture:null;
 const idleEnv=rest*clamp(idle?.weight??0,0,1);
 const expression=pose.expression;
 const fear=['nervous','anxious','fear'].includes(expression)?1:0,angry=expression==='angry'?1:0,sad=['sad','tired'].includes(expression)?1:0;
 const headAction=pose.headAction;
 let headPitch=head.neckBend+head.headNod,headRoll=head.headTilt;
 if(headAction==='lookUp')headPitch-=.14;if(headAction==='lookDown')headPitch+=.16;
 if(headAction==='tiltLeft')headRoll-=.16;if(headAction==='tiltRight')headRoll+=.16;
 if(headAction==='shake')headRoll+=Math.sin(elapsed*13)*.035;
 if(idleGesture==='nod')headPitch+=Math.sin((idle.phase??0)*Math.PI*3)*.095*idleEnv;
 if(idleGesture==='checkWatch'||idleGesture==='rubChin'||idleGesture==='adjustCollar')headPitch+=.13*idleEnv;
 const torsoAction=pose.torsoAction;
 const torsoExtra=torsoAction==='leanForward'?.15:torsoAction==='leanBack'?-.14:torsoAction==='slouch'?.14:torsoAction==='tense'?.05:0;
 const gait=pose.walking||pose.running;
 const body={
  pelvisX:clamp(pelvic.pelvisX*.55+orient*1.8-prep*profile.dominantSide*1.5+weight*profile.weightScale*.67+hold.weightDrift*3.3*rest,-13,13),
  pelvisY:clamp(-((action==='sit'?0:pelvic.pelvisY)*.50)+Math.max(0,-accent)*2.5-sad*3+hold.pelvisBob*.72,-12,7),
  pelvisTilt:clamp(pelvic.pelvisTilt+weight*.035,-.18,.18),
  lumbar:clamp((lumbar.lumbarBend+torsoExtra+angry*.035+sad*.058+fear*.025+lead*.04)*intensity,-.25,.34),
  chest:clamp((chest.chestBend+.034*listen-.028*prep+torsoExtra*.55+lag*.04+angry*.03+sad*.028)*intensity,-.25,.32),
  lateral:clamp(-weight*.045+.035*lead+hold.weightDrift*.024*rest,-.11,.11),
  headPitch:clamp(headPitch+.031*listen+lag*.07+sad*.065+fear*.018,-.35,.35),
  headRoll:clamp(headRoll-.045*lead+.055*lag+hold.microHead+weight*.03,-.25,.25),
  shoulderL:clamp(-shoulders.shoulderLiftL+1.9*orient-1.3*listen+hold.shoulderBreath*.6+(profile.dominantSide===-1?1:.62)*accent*4.5,-12,13),
  shoulderR:clamp(-shoulders.shoulderLiftR-1.9*orient-1.3*listen+hold.shoulderBreath*.6+(profile.dominantSide===1?1:.62)*lag*4.5,-12,13),
  squash:clamp(pelvic.squashY+hold.chestExpand+accent*.011,.92,1.08),
  hairSway:clamp((lag-lead)*1.8+hold.microHead*14,-4,4),
  browL:clamp(accent*.18,-.3,.3),browR:clamp(accent*.28,-.3,.3)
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
 const baseOpen=clamp(directed?.open??(gesture==='neutral'?.08:gesture==='point'?.68:gesture==='shrug'?.72:gesture==='open'?(upper==='argue'?.79:.54):.62),0,1);
 const open=clamp(baseOpen+accent*.17,0,1);
 const previousOpen=prev?.speaking?.48:prevGesture==='neutral'?.08:.60;
 function target(side,gesture,amt,sit,pelvisY,phase,prior=false){
  const dom=profile.dominantSide===side;
  const a=amt*(dom?1:.65),sx=skel.shoulderHalf,sy=skel.legSpan+skel.torsoLen*.70+pelvisY;
  let x=side*(sx+10+a*31),y=sy-(skel.upperArmLen+skel.lowerArmLen)*.92+a*87,z=12+a*51,hand=a>.2?'open':'neutral';
  if(gait){
    const w=clamp(pose.walkWeight??1,0,1);
    const swing=Math.cos(phase*Math.PI*2-.22)*29;
    const walkMix=pose.stageMotion?w:1;
    x=lerp(x,side*(sx+15),walkMix);
    y=lerp(y,sy-(skel.upperArmLen+skel.lowerArmLen)*.92+Math.abs(swing)*.23,walkMix);
    z=lerp(z,8-swing,walkMix);
    if(w>.5)hand='neutral';
  }
  else if(sit>.1){x=side*(sx+7+a*12);y=skel.legSpan+pelvisY+skel.torsoLen*.25+a*42;z=52+a*15;}
  if(gesture==='point'&&dom){x=side*(sx+31+a*32);y=sy-24+17*a;z=61+a*17;hand='point';}
  if(gesture==='shrug'||gesture==='calm'){x=side*(sx+14+a*39);y=sy-43+a*37;z=31+20*a;hand='open';}
  if(gesture==='wave'&&dom){x=side*(sx+29);y=sy+25+Math.sin(t*8)*7;z=27;hand='wave';}
  if(gesture==='think'&&dom){x=side*12;y=sy+29;z=31;hand='pinch';}
  if(gesture==='crossed'){x=-side*(sx*.32);y=sy-43+(dom?8:0);z=42+(dom?8:0);hand='neutral';}
  if(gesture==='searchPocket'){x=side*(sx*.65);y=skel.legSpan+pelvisY-5;z=18;hand='neutral';}
  if(gesture==='shock'){x=side*(sx+13);y=sy+13;z=40;hand='open';}
  if(gesture==='sad'||gesture==='lean'){x=side*(sx+7);y=sy-(skel.upperArmLen+skel.lowerArmLen)*.93;z=3;hand='neutral';}
  // Fase 1 Sitcom & Episode choreography (anatomical 3D hand targets + poses)
  if(gesture==='phone'||gesture==='readPhone'){
   if(dom){x=side*(sx*.48);y=sy-28;z=54;hand='phone';}
   else{x=side*(sx+8);y=sy-74;z=16;hand='neutral';}
  }
  if(gesture==='typePhone'){
   const tap=Math.sin(t*14)*2.5;
   if(dom){x=side*(sx*.36);y=sy-32;z=50;hand='phone';}
   else{x=-side*4+side*tap*.6;y=sy-29+Math.abs(tap);z=55;hand='type';}
  }
  if(gesture==='laugh'){
   const b=Math.sin(t*11)*6;
   x=side*(sx+16);y=sy-32+b;z=34;hand='open';
  }
  if(gesture==='bellyLaugh'){
   const b=Math.sin(t*11)*5;
   x=side*(sx*.44);y=skel.legSpan+pelvisY+skel.torsoLen*.26+b;z=36;hand='open';
  }
  if(gesture==='celebrate'){
   const w=Math.sin(t*7.2+side)*9;
   x=side*(sx+26);y=sy+66+w;z=24;hand=Math.sin(t*3.6)>0?'fist':'open';
  }
  if(gesture==='facepalm'){
   if(dom){x=side*6;y=sy+(skel.neckLen||16)+(skel.headR||52)*1.02;z=Math.max(48,(skel.headR||52)*.98);hand='open';}
   else{x=side*(sx+10);y=sy-76;z=10;hand='neutral';}
  }
  if(gesture==='panic'){
   const sh=Math.sin(t*12+side)*7;
   x=side*(sx+14);y=sy+26+sh;z=34;hand='open';
  }
  if(gesture==='drink'){
   const sip=.5+.5*Math.sin(t*2.2);
   // Match anatomical right hand (canvas slot left -> side === -1) where propGlass anchors
   if(side===-1){x=side*lerp(sx*.75,12,sip);y=lerp(sy-28,sy+24,sip);z=lerp(48,44,sip);hand='glass';}
   else{x=side*(sx+10);y=sy-76;z=10;hand='neutral';}
  }
  if(gesture==='eat'){
   const bite=.5+.5*Math.sin(t*3.0);
   if(dom){x=side*lerp(sx*.55,10,bite);y=lerp(sy-38,sy+24,bite);z=lerp(44,42,bite);hand='pinch';}
   else{x=side*(sx*.55);y=sy-42;z=38;hand='open';}
  }
  if(gesture==='hug'){
   x=side*(sx+18);y=sy-4+(dom?8:-4);z=58;hand='open';
  }
  if(gesture==='clap'||gesture==='slowClap'){
   const freq=gesture==='clap'?11.0:2.8;
   const strike=Math.pow(.5+.5*Math.sin(t*freq),2.2);
   x=side*lerp(34,13,strike);y=sy-16+(side>0?3:-3)+(gesture==='clap'?strike*5:0);z=54;hand='open';
  }
  if(gesture==='whisper'){
   if(dom){x=side*14;y=sy+20;z=40;hand='open';}
   else{x=side*(sx+6);y=sy-68;z=16;hand='neutral';}
  }
  if(gesture==='interrupt'){
   if(dom){x=side*(sx+14);y=sy+8;z=60;hand='open';}
   else{x=side*(sx*.90);y=sy-62;z=16;hand='neutral';}
  }
  if(gesture==='dramaticGasp'){
   x=side*14;y=sy+14;z=42;hand='open';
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
   const pop=Math.sin(Math.PI*clamp(((elapsed||0)-.15)/.38,0,1));
   x=side*(sx+14+pop*8);y=sy-16+pop*22;z=34+pop*10;hand='open';
  }
  if(gesture==='eyebrowRaise'){
   if(dom){x=side*(sx*.88);y=sy-64;z=16;hand='neutral';}
   else{x=side*(sx+6);y=sy-78;z=10;hand='neutral';}
  }
  if(gesture==='standUp'){
   const u=clamp((elapsed||0)/1.2,0,1);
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
   const s=.5+.5*Math.sin(t*2.0);
   x=side*(sx+16+s*10);y=sy+56+s*22;z=14;hand='open';
  }
  if(gesture==='salute'){
   // Crisp right-hand salute (anatomical right = slot left = side === -1) to right brow/temple
   if(side<0){x=-24;y=sy+(skel.neckLen||16)+(skel.headR||50)*.98;z=32;hand='open';}
   else{x=sx+6;y=sy-(skel.upperArmLen+skel.lowerArmLen)*.92;z=6;hand='neutral';}
  }
  if(gesture==='work'){
   const tap=Math.sin(t*14+side*1.7)*4;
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
   const u=clamp((elapsed||0)/1.4,0,1);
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
    if(q){[x,y,z]=mix([x,y,z],q,idleEnv*.85);hand='pinch';}
  }
  return {v:[x,y,z],hand};
 }
 function hands(sit,pelvisY,phases){
  const out={};
  for(const [slot,side] of [['left',-1],['right',1]]){
   const cur=target(side,gesture,open,sit,pelvisY,phases[slot]),pr=target(side,prevGesture,previousOpen,sit,pelvisY,phases[slot],true);
   out[slot]={v:mix(pr.v,cur.v,blend),hand:cur.hand,from:pr.hand,blend};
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
