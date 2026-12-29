// M2 Director: cinematic shot framing, auto-director, dolly zoom, POV,
// security cam, detail shot, tracking, and interior camera bounds protection.

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

// Auto-director selects an intentional shot based on action, dialogue, emotion, and cast count.
import {home,isHome} from './home-catalog.js';
import {getActorWorldScale,getActorWidthFactor} from './character-v3.js';
const WORLD_ACTION_EVENTS=new Set(['open','close','useDoor','pickup','drop','give','moveObject','break','boardVehicle','exitVehicle']);

function sameShotPlace(a,b){
 if(!a||!b)return false;
 return (a.zone??-1)===(b.zone??-1)&&(a.space||'outside')===(b.space||'outside')&&(a.world||'')===(b.world||'')&&(a.setting||'')===(b.setting||'');
}

// Deterministic sitcom conversation director:
// 1. Opens new locations or simultaneous physical actions (walks, doors, pickups) in wide/two-shot.
// 2. Alternates shot/reverse-shot (OTS respecting 180° axis, or speaker close-up for 3+ cast).
// 3. Cuts to listener reaction on reaction/silence events or the closing third of long lines.
// Never uses mutable frame state so forward/backward scrubbing is 100% identical.
export function chooseConversationShot({project,cue,scene,t,characters}){
 const visible=scene.actors.map((a,i)=>({a,i})).filter(({a})=>a.visible);
 if(!visible.length)return {shot:'wide',targetActor:-1};

 // 1. Explicit silence or interrupt events take immediate priority
 if(scene.narrative?.silence){
  const tgt=scene.narrative.silence.target;
  return {shot:tgt>=0?'reaction':'twoShotTight',targetActor:tgt>=0?tgt:-1};
 }
 if(scene.narrative?.interrupt){
  return {shot:'speaker',targetActor:scene.narrative.interrupt.actor};
 }

 const activeSp=scene.activeSpeaker>=0&&scene.activeSpeaker<scene.actors.length&&scene.actors[scene.activeSpeaker]?.visible
  ?scene.activeSpeaker:-1;

 // 2. Active reaction event on a visible non-speaking actor -> cut straight to reaction
 if(Array.isArray(project?.events)){
  const reactEv=project.events.find(ev=>ev.type==='reaction'&&t>=ev.start&&t<ev.end&&ev.actor>=0&&ev.actor!==activeSp&&scene.actors[ev.actor]?.visible);
  if(reactEv)return {shot:'reaction',targetActor:reactEv.actor};
 }

 const dur=cue?Math.max(.1,cue.end-cue.start):2;
 const elapsed=cue?Math.max(0,t-cue.start):0;
 const u=clamp(elapsed/dur,0,1);

 // 3. Simultaneous physical action by a listener/actor (walking, door crossing, handover, pickup/open)
 const nonSpeakerMoving=visible.some(({a,i})=>i!==activeSp&&(a.walking||a.running||a.handover||a.combatPhase>=0));
 const doorActive=scene.worldState?.doorWalks&&[...scene.worldState.doorWalks.values()].some(dw=>dw.active);
 const nearWorldEvent=Array.isArray(project?.events)&&project.events.some(ev=>{
  if(!WORLD_ACTION_EVENTS.has(ev.type))return false;
  const s=Number.isFinite(+ev.start)?+ev.start:(Number.isFinite(+ev.at)?+ev.at:-99);
  const e=Number.isFinite(+ev.end)&&+ev.end>s?+ev.end:s+.6;
  return t>=s-.25&&t<=e+.35;
 });
 if(doorActive||nonSpeakerMoving||nearWorldEvent){
  return {shot:visible.length<=2?'twoShotTight':'wide',targetActor:-1};
 }

 // 4. New location establishing beat at the start of a new set
 const idx=scene.index;
 const prevCue=idx>0?project?.captions?.[idx-1]:null;
 const isNewSet=idx===0||(cue&&prevCue&&!sameShotPlace(cue,prevCue));
 if(isNewSet&&dur>=1.8&&elapsed<Math.min(1.15,dur*.35)){
  return {shot:visible.length<=2?'twoShotTight':'wide',targetActor:-1};
 }

 // 5. Conversation shot/reverse-shot & reaction cut
 if(activeSp>=0){
  const spActor=scene.actors[activeSp];
  // Find primary listener (prefer nearest visible non-speaker)
  let listenerIdx=-1, bestDist=Infinity;
  for(const {a,i} of visible){
   if(i===activeSp)continue;
   const d=Math.hypot(a.x-spActor.x,a.z-spActor.z);
   if(d<bestDist){bestDist=d;listenerIdx=i;}
  }

  // Cut to listener reaction in the punchline/closing window of longer lines (>= 3.2s)
  if(dur>=3.2&&listenerIdx>=0){
   const reactStart=.64, reactEnd=dur>=5.2?.88:1.01;
   if(u>=reactStart&&u<reactEnd&&(reactEnd-reactStart)*dur>=.65){
    return {shot:'reaction',targetActor:listenerIdx};
   }
   if(dur>=5.2&&u>=.88){
    return {shot:visible.length<=2?'twoShotTight':'duo',targetActor:-1};
   }
  }

  // High-intensity emotion -> tight ECU on speaker
  if(['shock','jawDrop','eyePop','angry','terrified','battleCry'].includes(spActor.expression)){
   return {shot:'ecu',targetActor:activeSp};
  }
  if(spActor.running||spActor.walking)return {shot:'follow',targetActor:activeSp};

  // Count consecutive cues by the same speaker to avoid stale repeated angle
  let streak=0;
  for(let k=idx-1;k>=0;k--){
   if(project?.captions?.[k]?.speaker===activeSp)streak++;
   else break;
  }

  if(visible.length===2){
   const byX=[...visible].sort((p,q)=>p.a.x-q.a.x);
   const isLeft=byX[0].i===activeSp;
   // Respect 180° line: otsRight frames left actor; otsLeft frames right actor.
   if(streak%3===1)return {shot:'speaker',targetActor:activeSp};
   if(streak%3===2)return {shot:'twoShotTight',targetActor:-1};
   return {shot:isLeft?'otsRight':'otsLeft',targetActor:activeSp};
  }
  if(streak%3===2)return {shot:'duo',targetActor:-1};
  return {shot:'speaker',targetActor:activeSp};
 }

 // 6. Silent / non-dialogue beat: frame reacting actor or two-shot
 const reactor=visible.find(({a})=>!['auto','neutral'].includes(a.expression)||a.upperAction||a.emote!=='none');
 if(reactor&&visible.length>1)return {shot:'reaction',targetActor:reactor.i};
 return {shot:visible.length>=2?'twoShotTight':'medium',targetActor:-1};
}

export function chooseAutoShot(cue,scene,characters){
 const visible=scene.actors.filter(a=>a.visible);
 if(!visible.length)return 'wide';
 const sp=cue?.speaker>=0&&cue.speaker<scene.actors.length&&scene.actors[cue.speaker]?.visible?cue.speaker:-1;
 if(sp>=0){
  const a=scene.actors[sp];
  const expr=a.expression;
  if(a.action==='shock'||expr==='shock'||expr==='fear'||expr==='angry')return 'ecu';
  if(a.action==='phone'||a.action==='drink'||a.action==='eat'||a.prop==='money'||a.prop==='keys')return 'american';
  if(a.running||a.walking)return 'follow';
  if(visible.length===2){
   const byX=scene.actors.map((act,i)=>({act,i})).filter(x=>x.act.visible).sort((p,q)=>p.act.x-q.act.x);
   return byX[0]?.i===sp?'otsRight':'otsLeft';
  }
  return 'speaker';
 }
 if(visible.some(a=>a.running))return 'follow';
 if(visible.some(a=>a.action==='argue'||a.action==='punch'||a.action==='hug'))return 'american';
 if(scene.index===0)return 'establishing';
 return visible.length>=2?'duo':'medium';
}

// Compute camera {pos, look, fov, roll} for advanced cinematic shots.
// Returns null if the shot should fall through to standard engine framing.
export function resolveCinematicShot({shot,cue,scene,characters,portrait,radius,center,byX,visibleActors,baseFov,tween=0,targetActor=-1}){
 const activeSp=scene.activeSpeaker>=0&&scene.activeSpeaker<characters.length&&scene.actors[scene.activeSpeaker]?.visible
  ?scene.activeSpeaker
  :(cue?.speaker>=0&&cue.speaker<characters.length&&scene.actors[cue.speaker]?.visible?cue.speaker:scene.actors.findIndex(a=>a.visible));
 const spIdx=targetActor>=0&&targetActor<characters.length&&scene.actors[targetActor]?.visible?targetActor:activeSp;
 const subject=spIdx>=0?scene.actors[spIdx]:scene.actors[0];
 const scale=spIdx>=0?getActorWorldScale(characters[spIdx]):1;
 const poseDrop=subject?(subject.action==='sit'?.3:subject.action==='crouch'||subject.action==='takeCover'?.25:subject.action==='lie'||subject.action==='faint'?.75:subject.action==='fall'?.18:0):0;

 if(shot==='reaction'){
  // Frame the non-speaking listener/reactor (or explicit targetActor from cameraCut)
  let rIdx=targetActor>=0&&scene.actors[targetActor]?.visible?targetActor:-1;
  if(rIdx<0){
   rIdx=scene.actors.findIndex((a,i)=>a.visible&&i!==activeSp);
   if(rIdx<0)rIdx=Math.max(0,spIdx);
  }
  const a=scene.actors[rIdx]??{x:center,y:0,z:-.3,jump:0};
  const sc=getActorWorldScale(characters[rIdx]);
  const pd=a.action==='sit'?.3:a.action==='lie'||a.action==='faint'?.75:0;
  const y=.15+(a.y??0)+sc*(1.96-pd)+a.jump;
  return {
   look:[a.x,y,a.z],
   pos:[a.x+(rIdx%2?-.36:.36),y+.1,a.z+sc*(portrait?2.75:2.05)],
   fov:portrait?45:38,
   roll:0
  };
 }
 if(shot==='twoShotTight'){
  const first=byX[0]??subject??{x:center-.6,y:0,z:-.3,jump:0};
  const last=byX.at(-1)??subject??{x:center+.6,y:0,z:-.3,jump:0};
  const midX=(first.x+last.x)/2, midZ=(first.z+last.z)/2;
  const spread=Math.abs(last.x-first.x);
  const avgScale=visibleActors.reduce((acc,_,idx)=>acc+getActorWorldScale(characters[idx]),0)/Math.max(1,visibleActors.length);
  return {
   look:[midX,1.62*avgScale,midZ],
   pos:[midX,1.72*avgScale,midZ+Math.max(portrait?4.2:2.9,spread*(portrait?1.65:1.15)+1.6)],
   fov:portrait?48:40,
   roll:0
  };
 }
 if(shot==='dialogueCycle'){
  // Deterministically alternates speaker -> reaction -> tight two-shot respecting minimum hold time
  const dur=cue?Math.max(.1,cue.end-cue.start):3;
  const beat=dur<2.2?0:(dur<4.2?(tween>=.64?1:0):(tween>=.82?2:(tween>=.54?1:0)));
  if(beat===1)return resolveCinematicShot({shot:'reaction',cue,scene,characters,portrait,radius,center,byX,visibleActors,baseFov,tween,targetActor:-1});
  if(beat===2)return resolveCinematicShot({shot:'twoShotTight',cue,scene,characters,portrait,radius,center,byX,visibleActors,baseFov,tween,targetActor:-1});
  const a=subject??{x:center,y:0,z:-.3,jump:0};
  const y=.15+(a.y??0)+scale*(1.96-poseDrop)+a.jump;
  return {
   look:[a.x,y,a.z],
   pos:[a.x+(spIdx%2?-.42:.42),y+.1,a.z+scale*(portrait?2.9:2.18)],
   fov:portrait?45:39,
   roll:0
  };
 }
 if(shot==='faceDetail'){
  const a=subject??{x:0,y:0,z:-.3,jump:0};
  const y=.15+(a.y??0)+scale*(2.14-poseDrop)+a.jump;
  return {
   look:[a.x,y,a.z],
   pos:[a.x+(spIdx%2?-.16:.16),y+.02,a.z+scale*(portrait?1.88:1.38)],
   fov:portrait?40:34,
   roll:0
  };
 }
 if(shot==='handDetail'){
  const a=subject??{x:0,y:0,z:-.3,jump:0};
  const y=.15+(a.y??0)+scale*(1.28-poseDrop)+a.jump;
  return {
   look:[a.x+.14,y,a.z],
   pos:[a.x+.24,y+.08,a.z+scale*(portrait?2.05:1.48)],
   fov:36,
   roll:0
  };
 }
 if(shot==='silhouetteWide'){
  const span=byX.length>1?Math.abs(byX.at(-1).x-byX[0].x):2;
  return {
   look:[center,1.45,-.3],
   pos:[center,1.62,Math.max(portrait?7.8:5.4,span*(portrait?1.85:1.18)+3.2)],
   fov:portrait?50:42,
   roll:0
  };
 }

 if(shot==='aerialOrbit'){
  // Drone aerial orbit circling high above the active 3D scene
  const ang=-.85+tween*1.7;
  const dist=Math.max(11,radius*1.85);
  return {
   look:[center,1.35,-.3],
   pos:[center+Math.sin(ang)*dist,9.8-tween*1.4,Math.cos(ang)*dist],
   fov:portrait?58:52,
   roll:0
  };
 }
 if(shot==='aerialSweep'){
  // Drone flyby sweeping from left-high to right-mid over the action
  const x=center+(-10+tween*20);
  const y=11.5-tween*4.2;
  const z=Math.max(9.5,radius*1.5)-tween*2.2;
  return {
   look:[center,1.45,-.3],
   pos:[x,y,z],
   fov:portrait?58:50,
   roll:(tween-.5)*.05
  };
 }
 if(shot==='aerialTop'){
  // High top-down drone surveillance over street, vehicles & actors
  return {
   look:[center,1.1,-.3],
   pos:[center,14.5-tween*2.2,2.2],
   fov:portrait?56:48,
   roll:0
  };
 }
 if(shot==='extremeWide'){
  return {
   look:[center,1.95,-.8],
   pos:[center,4.8,Math.max(12,radius*2.65)],
   fov:portrait?58:52,
   roll:0
  };
 }
 if(shot==='american'){
  const a=subject??{x:center,y:0,z:-.3,jump:0};
  const focusX=visibleActors.length>=2?center:a.x;
  const ay=a.y??0;
  return {
   look:[focusX,1.38+ay+a.jump-poseDrop*.5,a.z],
   pos:[focusX,1.52+ay*.5,a.z+Math.max(portrait?5.2:3.6,radius*.66)],
   fov:baseFov,
   roll:0
  };
 }
 if(shot==='ecu'){
  const a=subject??{x:0,y:0,z:-.3,jump:0};
  const y=.15+(a.y??0)+scale*(2.16-poseDrop)+a.jump;
  return {
   look:[a.x,y,a.z],
   pos:[a.x+(spIdx%2?-.22:.22),y+.04,a.z+scale*(portrait?2.15:1.58)],
   fov:portrait?42:36,
   roll:0
  };
 }
 if(shot==='detail'){
  // Focus on an explicitly requested focusObject, an active world object, or the subject's held prop.
  const objMap=scene.worldState?.objects;
  const focused=cue?.focusObject&&objMap?.has(cue.focusObject)?objMap.get(cue.focusObject):null;
  if(focused&&focused.state!=='hidden'){
   if(focused.owner>=0&&scene.actors[focused.owner]?.visible){
    const oa=scene.actors[focused.owner], osc=characters[focused.owner]?.size??1;
    const y=.15+(oa.y??0)+osc*1.32+oa.jump;
    return {look:[oa.x+.16,y,oa.z],pos:[oa.x+.28,y+.12,oa.z+osc*(portrait?2.15:1.55)],fov:36,roll:0};
   }
   if(isHome(focused.type)){
    const [,,h,w]=home[focused.type],lid=['pot','riceCooker'].includes(focused.type);
    const y=focused.y+(lid?.76:.46)*h*focused.scale;
    const d=Math.max(lid?1.43:h,w/(portrait?.56:1.77))*focused.scale*2.13+.59+(focused.type==='stove'?.85:0);
    const angle=focused.yaw*Math.PI/180+.22;
    return {look:[focused.x,y,focused.z],pos:[focused.x+d*Math.sin(angle),y+.24*d,focused.z+d*Math.cos(angle)],fov:36,roll:0};
   }
   return {look:[focused.x,focused.y+.14,focused.z],pos:[focused.x+.42,focused.y+.62,focused.z+(portrait?2.05:1.5)],fov:36,roll:0};
  }
  const worldObjs=[...(objMap?.values()??[])].filter(o=>o.owner<0&&o.state!=='hidden');
  if(worldObjs.length&&(!subject||subject.prop==='none')){
   const o=worldObjs[0];
   return {
    look:[o.x,o.y+.12,o.z],
    pos:[o.x+.45,o.y+.68,o.z+(portrait?2.1:1.55)],
    fov:38,
    roll:0
   };
  }
  const a=subject??{x:0,y:0,z:-.3,jump:0};
  const y=.15+(a.y??0)+scale*(1.36-poseDrop)+a.jump;
  return {
   look:[a.x+.18,y,a.z],
   pos:[a.x+.32,y+.12,a.z+scale*(portrait?2.25:1.68)],
   fov:38,
   roll:0
  };
 }
 if(shot==='pov'){
  const a=subject??{x:0,y:0,z:-.3,jump:0,worldYaw:0};
  const eyeY=.15+(a.y??0)+scale*(2.12-poseDrop)+a.jump;
  const yaw=a.worldYaw??0;
  const dx=Math.sin(yaw), dz=Math.cos(yaw);
  return {
   look:[a.x+dx*4.5,eyeY-.12,a.z+dz*4.5],
   pos:[a.x+dx*.42,eyeY,a.z+dz*.42],
   fov:portrait?62:56,
   roll:0
  };
 }
 if(shot==='security'){
  return {
   look:[center,1.35,-.3],
   pos:[center+4.4,4.25,4.1],
   fov:portrait?62:56,
   roll:-.04
  };
 }
 if(shot==='followObject'){
  const objMap=scene.worldState?.objects;
  const focused=(cue?.focusObject&&objMap?.get(cue.focusObject))||[...(objMap?.values()??[])].find(o=>o.state!=='hidden'&&o.state!=='stored'&&o.state!=='consumed');
  if(focused){
   if(focused.owner>=0&&scene.actors[focused.owner]?.visible){
    const oa=scene.actors[focused.owner], osc=characters[focused.owner]?.size??1;
    const y=.15+(oa.y??0)+osc*1.35+oa.jump;
    return {look:[oa.x,y,oa.z],pos:[oa.x+.55,y+.28,oa.z+(portrait?3.8:2.65)],fov:42,roll:0};
   }
   return {look:[focused.x,focused.y+.24,focused.z],pos:[focused.x+.65,focused.y+.85,focused.z+(portrait?3.1:2.25)],fov:42,roll:0};
  }
 }
 if(shot==='followVehicle'){
  const vMap=scene.vehicleState?.vehicles;
  const v=(cue?.focusVehicle&&vMap?.get(cue.focusVehicle))||[...(vMap?.values()??[])].find(x=>x.visible!==false);
  if(v){
   const lead=Math.sin(v.yaw)*Math.min(1.4,v.speed*.22);
   const dist=v.type==='bus'?(portrait?11.5:8.2):v.type==='motorcycle'?(portrait?6.8:4.8):(portrait?8.4:6.0);
   return {
    look:[v.x+lead*.5,1.25,v.z],
    pos:[v.x-lead*.4,portrait?2.35:2.05,v.z+dist],
    fov:portrait?52:46,
    roll:clamp(-(v.tilt||0)*.25,-.05,.05)
   };
  }
 }
 if(shot==='follow'){
  const mover=visibleActors.find(a=>a.running||a.walking||a.vehicleId)||subject||{x:center,y:0,z:-.3,jump:0};
  const my=mover.y??0;
  return {
   look:[mover.x,1.62+my+mover.jump-poseDrop*.4,mover.z],
   pos:[mover.x+(mover.worldYaw>=0?-1.1:1.1),2.05+my*.4,mover.z+(portrait?6.2:4.4)],
   fov:baseFov,
   roll:0
  };
 }
 return null;
}

// Smart cinematic auto-framing: guarantees heads, hands, and feet are never
// accidentally clipped (especially in 9:16 portrait), while respecting intentional close-ups.
export function computeSafeAutoFrame({camera,actors,characters,vehicles,shot,frameMode='auto',portrait=false,THREE}){
 if(!camera||!actors?.length)return 0;
 if(['reaction','handDetail','faceDetail'].includes(shot)&&frameMode==='auto')return 0;
 if(shot==='pov'||shot==='detail'||shot==='security'||shot==='map'||shot==='fly'||shot==='aerialOrbit'||shot==='aerialSweep'||shot==='aerialTop'||shot==='free')return 0;
 const isClose=frameMode==='face'||shot==='ecu'||shot==='speaker'||shot==='one'||shot==='two'||/^actor\d+$/.test(shot||'');
 const isGroup=frameMode==='group'||frameMode==='fullBody'||!isClose;
 const visible=actors.map((a,i)=>({a,i})).filter(({a})=>a.visible);
 if(!visible.length)return 0;

 const inverse=camera.quaternion.clone().invert();
 const marginY=portrait?.84:.88, marginX=portrait?.82:.88;
 const sy=Math.tan(camera.fov*Math.PI/360)*marginY;
 const sx=sy*camera.aspect*(marginX/marginY);
 let retreat=0;

 for(const {a,i} of visible){
  if(isClose&&visible.length>1){
   // For close-ups, only protect the primary subject's head/shoulders
   const target=shot==='one'?0:shot==='two'?1:/^actor\d+$/.test(shot||'')?+shot.slice(5):-1;
   if(target>=0&&i!==target)continue;
  }
  const scale=getActorWorldScale(characters[i]);
  const widthF=getActorWidthFactor(characters[i]);
  const baseY=.15+(a.y??0)+(a.jump>.12?a.jump:0);
  const h=2.79*scale;
  const topH=isGroup?h*1.08:h*1.04;
  const botH=isGroup?0:h*.56;
  const halfW=h*(isGroup?.31:.25)*Math.max(1,widthF*.85);
  const v=new THREE.Vector3(a.x,baseY,a.z).sub(camera.position).applyQuaternion(inverse);
  // In camera local space, forward is -Z, so depth d = -v.z
  const reqZ=Math.max(
   (Math.abs(v.x)+halfW)/sx,
   Math.max(Math.abs(v.y+botH),Math.abs(v.y+topH))/sy
  );
  const need=reqZ-(-v.z);
  if(need>retreat)retreat=need;
 }

 // Also keep any ridden vehicle horizontally inside frame on group/followVehicle shots
 if(isGroup&&vehicles?.size){
  for(const v of vehicles.values()){
   if(v.visible===false)continue;
   const hasRider=v.seats?.some(s=>s>=0);
   if(!hasRider&&shot!=='followVehicle')continue;
   const halfW=v.type==='bus'?2.6:v.type==='motorcycle'?1.15:1.95;
   const pt=new THREE.Vector3(v.x,1.0,v.z).sub(camera.position).applyQuaternion(inverse);
   const reqZ=(Math.abs(pt.x)+halfW)/sx;
   const need=reqZ-(-pt.z);
   if(need>retreat)retreat=need;
  }
 }
 return clamp(retreat,0,portrait&&isGroup?36:9.5);
}

// Keep camera safely inside interior room bounds (unless cutaway back shot intentionally pulls behind).
export function clampInteriorCamera(pos,shot){
 if(shot==='back'||shot==='free')return pos;
 return [
  clamp(pos[0],-7.3,7.3),
  clamp(pos[1],.35,5.3),
  pos[2]
 ];
}

// Lighting & atmospheric presets (supports smooth interpolation between light -> lightTo).
export const lightingPresets={
 day:{power:1,sky:'#7194b6',key:'#ffe2a2',keyInt:1.35,hemiInt:1.5,fillInt:.45,fogNear:17,fogFar:70},
 dawn:{power:.78,sky:'#d89b8c',key:'#ffb982',keyInt:1.18,hemiInt:1.2,fillInt:.52,fogNear:16,fogFar:62},
 warm:{power:.72,sky:'#c88462',key:'#ffae62',keyInt:1.15,hemiInt:1.18,fillInt:.46,fogNear:16,fogFar:64},
 overcast:{power:.82,sky:'#8fa1b0',key:'#dbe4ec',keyInt:.85,hemiInt:1.45,fillInt:.68,fogNear:12,fogFar:52},
 night:{power:.22,sky:'#1a2d4c',key:'#99b2ff',keyInt:.42,hemiInt:.68,fillInt:.56,fogNear:14,fogFar:58},
 off:{power:.03,sky:'#101d34',key:'#7b93cc',keyInt:.15,hemiInt:.55,fillInt:.48,fogNear:12,fogFar:52},
 dramatic:{power:.52,sky:'#293347',key:'#ffcf8c',keyInt:1.65,hemiInt:.62,fillInt:.22,fogNear:14,fogFar:56},
 horror:{power:.16,sky:'#11242b',key:'#78d1c2',keyInt:.45,hemiInt:.42,fillInt:.32,fogNear:7,fogFar:34},
 neon:{power:.28,sky:'#1a1438',key:'#ff66cc',keyInt:1.15,hemiInt:.72,fillInt:.92,fogNear:12,fogFar:50},
 emergency:{power:.25,sky:'#261218',key:'#ff3b3b',keyInt:1.35,hemiInt:.48,fillInt:.28,fogNear:10,fogFar:44},
 backlight:{power:.45,sky:'#d9a06c',key:'#ffe6b8',keyInt:.35,hemiInt:.58,fillInt:1.25,fogNear:13,fogFar:54}
};
