// Studio-style coverage for open-front built-in sets. All lenses stay on
// the audience side of the set; no per-frame mutable camera history.
import {getActorWorldScale,getActorWidthFactor} from './character-v3.js';
export const sitcomShots=new Set(['sitcomMaster','sitcomTwo','sitcomThree','sitcomSingle','sitcomReaction','sitcomOTS','sitcomInsert']);
export function isSitcomCoverage(raw,inside){return sitcomShots.has(raw)||(raw==='sitcom'&&inside);}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const norm=v=>{const d=Math.hypot(...v)||1;return v.map(n=>n/d);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function segmentBox(a,b,s){
 const tr=p=>[(p[0]-s.x)*s.c-(p[2]-s.z)*s.s,p[1],(p[0]-s.x)*s.s+(p[2]-s.z)*s.c];
 const p=tr(a),q=tr(b),mins=[-s.w-.04,s.base-.025,-s.d-.04],maxs=[s.w+.04,s.top+.025,s.d+.04];let lo=0,hi=1;
 for(let i=0;i<3;i++){const d=q[i]-p[i];if(Math.abs(d)<1e-7){if(p[i]<mins[i]||p[i]>maxs[i])return false;continue;}let u=(mins[i]-p[i])/d,v=(maxs[i]-p[i])/d;if(u>v)[u,v]=[v,u];lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>hi)return false;}
 // Furniture supporting the subject is allowed at the very end of the ray.
 return hi>.001&&lo<.92;
}
function actorInfo(a,i,characters){
 const sc=getActorWorldScale(characters[i]),width=getActorWidthFactor(characters[i]),base=.15+(a.y||0)+(a.jump||0);
 const sit=a.action==='sit'||a.chair? .40:a.action==='crouch'||a.action==='takeCover'?.57:0,lie=['lie','faint','sleep'].includes(a.action);
 const h=lie?.85*sc:2.79*sc-sit*sc;
 return {a,i,x:a.x,z:a.z,base,h,face:base+h*.83,halfW:Math.max(.28,.68*sc*Math.max(1,width*.83)),sc,lie};
}
function screenPoint(cam,p,aspect){
 const forward=norm(sub(cam.look,cam.pos)),right=norm(cross(forward,[0,1,0])),up=cross(right,forward),v=sub(p,cam.pos),d=dot(v,forward),f=Math.tan(cam.fov*Math.PI/360);
 return [dot(v,right)/(Math.max(.001,d)*f*aspect),dot(v,up)/(Math.max(.001,d)*f),d];
}
// When a camera is moving, favour a readable gesture/held prop over a
// gratuitously tight head shot. Existing fixed cues retain their old framing.
const handActions=new Set(['point','wave','drink','eat','phone','readPhone','typePhone','searchPocket','openDrawer','serveFood','playGuitar','handsOnHead','carry','give','receive','pickup','drop','work','present','takeCover','hug','handshake','shakeHands']);
const travelActions=new Set(['left','right','runLeft','runRight','limp','sneak','sneakLeft','walk','walkLeft','walkRight','dash','run','jump']);
const activeDuring=(event,cue)=>{const start=event.start??event.at;return Number.isFinite(start)&&start<cue.end&&Math.max(event.end??start+.1,start+.1)>cue.start;};
export function plannedTravel(cue,indices,project){
 if(!cue)return false;
 const moving=indices.some(i=>{
  const b=cue.blocking?.[i];
  return b?.manual&&Math.hypot((b.endX??b.x)-b.x,(b.endZ??b.z)-b.z)>.09||
   travelActions.has(cue.actions?.[i])||travelActions.has(cue.layers?.[i]?.locomotion);
 });
 return moving||!!project?.events?.some(e=>indices.includes(e.actor)&&activeDuring(e,cue)&&
  (['useDoor','boardVehicle','exitVehicle'].includes(e.type)||e.type==='actorLayer'&&(e.moveTo||travelActions.has(e.locomotion))));
}
function usesHands(info,scene,cue,project){
 const a=info.a,i=info.i,layer=cue?.layers?.[i];
 // Reserve the hands for the entire cue if an action or event will use them,
 // so picking up/dropping a prop midway cannot change the lens abruptly.
 const planned=cue&&((cue.props?.[i]&&cue.props[i]!=='none')||handActions.has(cue.actions?.[i])||
  layer?.prop&&layer.prop!=='none'||handActions.has(layer?.upperAction)||
  cue.interactions?.some(e=>e.actor===i&&['pickup','drop','retrieve','give','receive','use','open','close','store'].includes(e.type))||
  project?.events?.some(e=>activeDuring(e,cue)&&(e.actor===i||e.toActor===i||e.targetActor===i||e.to===i)&&
   (['pickup','drop','retrieve','give','receive','use','open','close','store'].includes(e.type)||
   e.type==='actorLayer'&&(handActions.has(e.upperAction)||e.prop&&e.prop!=='none'))));
 return planned||(a.prop&&a.prop!=='none')||
  [...(scene.worldState?.objects?.values()||[])].some(o=>o.owner===i&&o.state!=='hidden'&&o.state!=='stored');
}
function fitRect(info,mode,protect=false){
 const low=protect&&!info.lie?(mode==='single'||mode==='reaction'||mode==='ots'?.27:mode==='two'||mode==='three'?.14:0):mode==='single'||mode==='reaction'||mode==='ots'?.53:mode==='two'||mode==='three'?.25:0;
 return {x:info.x,z:info.z,y0:info.base+info.h*low,y1:info.base+info.h,halfW:protect?Math.max(info.halfW,(info.lie?.78:.98)*info.sc):info.halfW,protect};
}
function chooseTargets(visible,primary,mode){
 const other=visible.filter(a=>a!==primary).sort((a,b)=>Math.hypot(a.x-primary.x,a.z-primary.z)-Math.hypot(b.x-primary.x,b.z-primary.z)||a.i-b.i);
 if(mode==='master')return visible;
 if(mode==='two')return [primary,...other.slice(0,1)];
 if(mode==='three')return [primary,...other.slice(0,2)];
 return [primary];
}
function chooseMode(raw,pick,count){
 if(raw!=='sitcom')return {sitcomMaster:'master',sitcomTwo:'two',sitcomThree:'three',sitcomSingle:'single',sitcomReaction:'reaction',sitcomOTS:'ots',sitcomInsert:'insert'}[raw];
 if(['wide','establishing','follow'].includes(pick))return 'master';
 if(pick==='twoShotTight')return 'master';
 if(pick==='duo')return count>2?'three':'two';
 if(pick==='reaction')return 'reaction';
 if(pick==='otsLeft'||pick==='otsRight')return 'ots';
 return 'single';
}
// Deterministic motion palette. No mutable previous frame: reverse seek and
// export sample precisely the same camera at a given cue time.
const smoother=u=>u*u*u*(10+u*(-15+6*u));
const mobileMoves=new Set(['smart','push','pull','dollyZoom','tracking','pan','panLeft','panRight','truckLeft','truckRight','craneUp','craneDown','craneLeft','craneRight','orbit','orbitRev','handheld']);
function motionIntent(raw,mode,subjects,primary,cue,project){
 if(!mobileMoves.has(raw)||!(cue?.end-cue?.start>=.85))return 'still';
 if(raw!=='smart')return raw;
 if(mode==='insert')return 'still'; // Keep object readable.
 const moving=plannedTravel(cue,subjects.map(a=>a.i),project);
 if(moving)return 'tracking'; // Base coverage follows the actors; small lead only.
 const speaking=primary.i===cue?.speaker;
 if(mode==='reaction')return 'push';
 if(mode==='single'||mode==='ots')return speaking||Boolean(cue?.text?.trim())?'push':'still';
 if(mode==='master'&&!speaking&&!cue?.text?.trim())return 'craneRight';
 // A group talking remains readable; use a slow, modest approach.
 if(mode==='master'||mode==='two'||mode==='three')return speaking?'push':'still';
 return 'still';
}
function evaluateCoverage(cam,{rects,mode,visible,subjects,primary,partner,solidList,aspect,x,lookY,z}){
 const forward=norm(sub(cam.look,cam.pos)),right=norm(cross(forward,[0,1,0])),tan=Math.tan(cam.fov*Math.PI/360);
 let maxX=0,maxY=0,protectedLow=0;
 for(const r of rects)for(const h of [r.y0,r.y1])for(const s of [-1,1]){
  const p=[r.x+right[0]*r.halfW*s,h,r.z+right[2]*r.halfW*s],q=screenPoint(cam,p,aspect);
  maxX=Math.max(maxX,Math.abs(q[0]));maxY=Math.max(maxY,Math.abs(q[1]));
  if(r.protect&&h===r.y0)protectedLow=Math.max(protectedLow,-q[1]);
 }
 // Match the old fast path: reject poor fit before expensive sight rays.
 if(maxX>.87||maxY>.80||protectedLow>.68)return {maxX,maxY,protectedLow,blocked:0,overlap:0,foreground:false,intrusions:0};
 let blocked=0,overlap=0,foreground=false,intrusions=0;
 if(mode==='insert'){
  const q=screenPoint(cam,[x,lookY,z],aspect);
  if(solidList.some(s=>segmentBox(cam.pos,[x,lookY,z],s)))blocked++;
  for(const b of visible){const p0=screenPoint(cam,[b.x,b.base,b.z],aspect),p1=screenPoint(cam,[b.x,b.base+b.h,b.z],aspect),half=b.halfW/(Math.max(.2,p0[2])*tan*aspect);if(p0[2]<q[2]&&Math.abs(p0[0]-q[0])<half&&q[1]>=Math.min(p0[1],p1[1])&&q[1]<=Math.max(p0[1],p1[1]))overlap++;}
 }
 for(const a of mode==='insert'?[]:subjects){
  const eye=[a.x,a.face,a.z];
  if(solidList.some(s=>segmentBox(cam.pos,eye,s)))blocked++;
  const q=screenPoint(cam,eye,aspect);
  for(const b of visible){if(a===b)continue;const v=screenPoint(cam,[b.x,b.face,b.z],aspect);if(v[2]>=q[2]-.10)continue;const half=b.halfW/(Math.max(.2,v[2])*tan*aspect);
   if(Math.abs(v[0]-q[0])<half*.84&&Math.abs(v[1]-q[1])<.30)overlap++;
   if(b===partner&&mode==='ots'&&Math.abs(v[0])<1.3&&Math.abs(v[0]-q[0])>=half*.84)foreground=true;
  }
 }
 if(mode==='single'||mode==='reaction')for(const b of visible){if(b===primary)continue;const p=screenPoint(cam,[b.x,b.face,b.z],aspect);const half=b.halfW/(Math.max(.2,p[2])*tan*aspect);if(Math.abs(p[0])<1+half&&Math.abs(p[1])<1.2)intrusions+=Math.max(0,1+half-Math.abs(p[0]));}
 return {maxX,maxY,protectedLow,blocked,overlap,foreground,intrusions};
}
// Move the optical centre in 3D, keeping the selected subject(s) in view.
// A slower quintic path has zero velocity and acceleration at both ends.
function motionCamera(base,kind,phase,a,duration,portrait,smart,trackDirection){
 const u=smoother(clamp(phase,0,1)),pos=base.pos.slice(),look=base.look.slice();
 const off=sub(pos,look),rad=Math.hypot(off[0],off[2])||1,right=[off[2]/rad,0,-off[0]/rad];
 const strength=Math.min(1,Math.max(0,(duration-.55)/2.1))*(smart?.62:1)*a;
 const slide=Math.min(.88,rad*.155)*(portrait?.68:1)*strength, rise=Math.min(.62,rad*.135)*strength;
 let fov=base.fov;
 if(kind==='push'||kind==='pull'||kind==='dollyZoom'){
  const amount=(kind==='dollyZoom'?.19:.23)*strength;
  const d=1+amount*(kind==='push'?1-u:u);
  for(let i=0;i<3;i++)pos[i]=look[i]+off[i]*d;
  if(kind==='dollyZoom')fov=2*Math.atan(Math.tan(base.fov*Math.PI/360)/d)*180/Math.PI;
 }else if(kind==='craneUp'||kind==='craneDown'){
  pos[1]+=(kind==='craneUp'?u:1-u)*rise;
 }else if(kind==='orbit'||kind==='orbitRev'){
  const angle=(kind==='orbit'?1:-1)*strength*.25*(u-.5);
  pos[0]=look[0]+off[0]*Math.cos(angle)+off[2]*Math.sin(angle);
  pos[2]=look[2]+off[2]*Math.cos(angle)-off[0]*Math.sin(angle);
 }else if(kind==='handheld'){
  // Explicit request only; use a small eased arc rather than random shake.
  pos[0]+=Math.sin(Math.PI*2*u)*slide*.10;
  pos[1]+=Math.sin(Math.PI*u)*rise*.12;
 }else{
  const dir=['panLeft','truckLeft','craneLeft'].includes(kind)?-1:1;
  const delta=kind==='tracking'?-trackDirection*(1-u)*slide*.55:dir*(u-.5)*slide*2;
  for(let i=0;i<3;i++)pos[i]+=right[i]*delta;
  if(kind==='craneLeft'||kind==='craneRight')pos[1]+=u*rise;
 }
 return {pos,look,fov,roll:0};
}
function movingCoverage(base,context,cue,time,intent){
 const duration=Math.max(0,(cue?.end??0)-(cue?.start??0));
 if(intent==='still'||duration<.85)return base;
 const phase=clamp((time-cue.start)/duration,0,1),smart=cue.move==='smart';
 const {primary,partner,solidList,aspect,mode}=context;
 const mover=context.subjects.find(({a})=>a.walking||a.running)||primary;
 const mark=cue.blocking?.[mover.i];
 const action=cue.actions?.[mover.i]||cue.layers?.[mover.i]?.locomotion||'';
 const trackDirection=Math.sign((mark?.endX??0)-(mark?.x??0))||(action.toLowerCase().includes('left')?-1:1);
 if(base.blocked||base.overlap)return {...base,motion:{requested:cue.move,intent:'still',gain:0,phase,protectedHands:context.rects.some(r=>r.protect),limited:true}};
 // Never move further into a broken framing. A new camera path may retreat
 // or shrink to zero; no new collision/overlap is knowingly introduced.
 const side=pos=>partner?(partner.x-primary.x)*(pos[2]-primary.z)-(partner.z-primary.z)*(pos[0]-primary.x):0;
 const baseSide=side(base.pos);
 function safe(cam){
  if(cam.pos[2]<-1.65||cam.pos[2]<Math.max(...(mode==='insert'?context.rects:context.subjects).map(b=>b.z))+(mode==='insert'?.44:.70))return null;
  if(cam.pos[1]<.54||cam.pos[1]>Math.max(4.1,base.pos[1])||Math.abs(cam.pos[0])>Math.max(7.3,Math.abs(base.pos[0]))+.001)return null;
  if(Math.abs(baseSide)>.08&&baseSide*side(cam.pos)<=0)return null;
  const m=evaluateCoverage(cam,context);
  if(m.maxX>.87||m.maxY>.80||m.protectedLow>.68||
   m.blocked>base.blocked||m.overlap>base.overlap||
   (mode==='ots'&&base.foreground&&!m.foreground)||m.intrusions>base.intrusions+.12)return null;
  return m;
 }
 // Validate the whole path (including the current sample) and reduce its
 // amplitude uniformly, avoiding jumps as the progress value changes.
 for(const gain of [1,.72,.48,.28]){
  let prev=null,ok=true;
  for(const p of [0,.125,.25,.375,.5,.625,.75,.875,1]){
   const cam=motionCamera(base,intent,p,gain,duration,aspect<1,smart,trackDirection);
   if(!safe(cam)||prev&&solidList.some(s=>segmentBox(prev,cam.pos,s))){ok=false;break;}
   prev=cam.pos;
  }
  if(!ok)continue;
  const cam=motionCamera(base,intent,phase,gain,duration,aspect<1,smart,trackDirection),m=safe(cam);
  if(!m)continue;
  return {...base,...cam,fit:{x:m.maxX,y:m.maxY},blocked:m.blocked,overlap:m.overlap,foreground:m.foreground,intrusions:m.intrusions,
   motion:{requested:cue.move,intent,gain,phase,protectedHands:context.rects.some(r=>r.protect),lowerSafe:m.protectedLow}};
 }
 return {...base,motion:{requested:cue.move,intent:'still',gain:0,phase,protectedHands:context.rects.some(r=>r.protect),limited:true}};
}
export function resolveSitcomCoverage({raw,pick,scene,characters,targetActor=-1,aspect=16/9,cue,time=cue?.start??0,project}){
 const visible=scene.actors.map((a,i)=>a.visible?actorInfo(a,i,characters):null).filter(Boolean);if(!visible.length)return null;
 const active=visible.find(a=>a.i===scene.activeSpeaker)||visible.find(a=>a.i===cue?.speaker)||visible[0];
 let mode=chooseMode(raw,pick,visible.length),primary=visible.find(a=>a.i===targetActor)||active;
 if(mode==='reaction'&&targetActor<0)primary=visible.filter(a=>a!==active).sort((a,b)=>Math.hypot(a.x-active.x,a.z-active.z)-Math.hypot(b.x-active.x,b.z-active.z))[0]||active;
 const partner=visible.filter(a=>a!==primary).sort((a,b)=>Math.hypot(a.x-primary.x,a.z-primary.z)-Math.hypot(b.x-primary.x,b.z-primary.z))[0];
 if(mode==='ots'&&!partner)mode='single';
 const solidList=scene.solids||[];
 let subjects=chooseTargets(visible,primary,mode),object=null;
 if(mode==='insert'){
  const id=cue?.focusObject;object=id&&scene.worldState?.objects?.get(id);
  if(!object||object.owner>=0||object.state==='hidden'||object.state==='stored')mode='single';
 }
 const objectSize=object?({glass:[.16,.10],cup:[.18,.13],phone:[.10,.12],money:[.035,.12],keys:[.03,.10],bottle:[.35,.12],can:[.16,.08],plate:[.06,.22],domino:[.04,.08]}[object.type]||[.65,.48]):null;
 const intent=motionIntent(cue?.move,mode,subjects,primary,cue,project);
 const rects=mode==='insert'?[{x:object.x,z:object.z,y0:object.y-.03*(object.scale||1),y1:object.y+(objectSize[0]+.03)*(object.scale||1),halfW:objectSize[1]*(object.scale||1)}]:subjects.map(a=>fitRect(a,mode,intent!=='still'&&usesHands(a,scene,cue,project)));
 const x=(Math.min(...rects.map(r=>r.x-r.halfW))+Math.max(...rects.map(r=>r.x+r.halfW)))/2;
 const z=(Math.min(...rects.map(r=>r.z))+Math.max(...rects.map(r=>r.z)))/2;
 const y0=Math.min(...rects.map(r=>r.y0)),y1=Math.max(...rects.map(r=>r.y1));
 // Keep lower margin for subtitles and avoid too much empty ceiling; faces remain protected.
 const lookY=(y0+y1)/2-.04*(y1-y0),portrait=aspect<1;
 const frontSide=partner?Math.sign(partner.x-primary.x)||1:(primary.i%2?1:-1);
 // A true OTS attempt uses a near-partner diagonal; if foreground hides
 // the face, the same-side clean medium single wins instead.
 const offsets=mode==='insert'?[0,-.40,.40,-.66,.66]:mode==='ots'?[frontSide*.50,frontSide*.65,frontSide*.35,frontSide*.25,frontSide*.12,0,-frontSide*.14]:mode==='single'||mode==='reaction'?[frontSide*.20,frontSide*.34,0,-frontSide*.18,frontSide*.48,-frontSide*.48]:[0,-.22,.22,-.37,.37,-.56,.56];
 const context={rects,mode,visible,subjects,primary,partner,solidList,aspect,x,lookY,z};
 let best=null;
 for(const angle of offsets){
  const fov=portrait?(mode==='master'?48:43):(mode==='master'?43:37),tan=Math.tan(fov*Math.PI/360);
  // Calculate real viewing distance using the aspect and all intended subject bounds.
  const dx=Math.max(...rects.map(r=>Math.abs(r.x-x)+r.halfW));
  let distance=Math.max(mode==='insert'?.80:1.65,dx/(tan*aspect*.85),(y1-y0)*.5/(tan*.83));
  for(let k=0;k<25;k++){
   const cx=x+Math.sin(angle)*distance,cz=Math.max(-1.65,z+Math.cos(angle)*distance,...rects.map(r=>r.z+(mode==='insert'?.45:.75)));
   const cam={look:[x,lookY,z],pos:[cx,clamp(lookY+(mode==='insert'?.45:.10)+(mode==='master'?.18:0),.65,3.6),cz],fov,roll:0};
   const m=evaluateCoverage(cam,context),{maxX,maxY,protectedLow,blocked,overlap,foreground,intrusions}=m;
   if(maxX>.87||maxY>.80||protectedLow>.68){distance*=1.09;continue;}
   // Keep the clear broadcast angle before stylized foreground or intimacy.
   const score=blocked*300+overlap*140+intrusions*12+(mode==='ots'&&!foreground?8:0)+Math.abs(angle-offsets[0])*3+distance*(portrait&&subjects.length>1?.55:.02);
   const row={...cam,mode,requested:raw,subjects:mode==='insert'?[]:subjects.map(a=>a.i),target:primary.i,blocked,overlap,foreground,intrusions,fit:{x:maxX,y:maxY},score};
   if(!best||score<best.score)best=row;
   break;
  }
 }
 if(!best)return null;
 if(mode==='insert'&&(best.blocked||best.overlap))return resolveSitcomCoverage({raw:'sitcomSingle',pick,scene,characters,targetActor,aspect,cue,time,project});
 if(mode==='ots'&&(!best.foreground||best.overlap||best.blocked))best.mode='single';
 if(intent!=='still')return movingCoverage(best,{...context,mode:best.mode},cue,time,intent);
 return best;
}

// New optional dialogue mode joins adjacent group coverage without resetting
// the camera on every line. Real shot changes stay cuts.
export function joinSitcomCoverage(from,to,scene,characters,aspect,elapsed){
 const duration=Math.min(.65,Math.max(.1,(scene.cue?.end-scene.cue?.start)*.8||.65));
 if(!from||!to||elapsed>=duration||from.mode!==to.mode||from.blocked||to.blocked||from.overlap||to.overlap||
 String([...from.subjects].sort())!==String([...to.subjects].sort()))return to;
 const visible=scene.actors.map((a,i)=>a.visible?actorInfo(a,i,characters):null).filter(Boolean);
 if(visible.some(b=>b.a.walking||b.a.running)||scene.solids?.some(s=>segmentBox(from.pos,to.pos,s)))return to;
 const u=smoother(clamp(elapsed/duration,0,1)),mix=(a,b)=>a+(b-a)*u;
 const cam={...to,pos:from.pos.map((v,i)=>mix(v,to.pos[i])),look:from.look.map((v,i)=>mix(v,to.look[i])),fov:mix(from.fov,to.fov)};
 if(cam.pos[2]<Math.max(...visible.map(a=>a.z))+.70)return to;
 const subjects=visible.filter(a=>to.subjects.includes(a.i)),rects=subjects.map(a=>fitRect(a,to.mode,!!(from.motion?.protectedHands||to.motion?.protectedHands)));
 const ctx={rects,mode:to.mode,visible,subjects,primary:subjects[0],solidList:scene.solids??[],aspect};
 // Entire interpolation is only accepted if both the path and current framing
 // remain clear. Existing deliberate cuts are not touched.
 const m=evaluateCoverage(cam,ctx);
 if(m.blocked||m.overlap||m.maxX>.94||m.maxY>.88)return to;
 return {...cam,fit:{x:m.maxX,y:m.maxY},join:u};
}

// A stationary group conversation has a single continuous dolly/rail over
// the whole dialogue, not a freshly fitted camera for every line.
export function resolveDialogueRail({raw,pick,scene,characters,aspect,cue,time,project}){
 if(project.metadata?.m2DialogueStaging?.enabled!==true||!cue||!scene.set?.inside||!['sitcomMaster','sitcomThree','sitcomTwo'].includes(raw))return null;
 const count=scene.actors.filter(a=>a.visible).length;
 if(count<2||raw==='sitcomTwo'&&count>2||raw==='sitcomThree'&&count>3)return null;
 const marks=cue.blocking??[];
 if(scene.actors.some((a,i)=>a.visible&&(!marks[i]?.manual||a.walking||a.running||a.seatLocked||a.anchorId||a.vehicleId||a.interactionFacing||a.worldInteraction)))return null;
 const sameMarks=q=>q?.camera===raw&&q.world===cue.world&&q.space===cue.space&&characters.every((_,i)=>{
  const a=marks[i],b=q.blocking?.[i];return a?.manual&&b?.manual&&a.visible===b.visible&&Math.hypot(a.x-b.x,a.z-b.z)<.005&&Math.hypot(b.endX-b.x,b.endZ-b.z)<.005;
 })&&!plannedTravel(q,characters.map((_,i)=>i),project);
 const safeActions=new Set(['auto','idle','talk','point','crossed','think','shrug','wave','shock','doubleTake','handsOnHead','facepalm','bellyLaugh','laugh','sad','celebrate','searchPocket','present']);
 const eligible=q=>sameMarks(q)&&q.actions.every(a=>safeActions.has(a))&&!q.interactions?.length;
 if(!eligible(cue))return null;
 let first=scene.index,last=scene.index;
 while(first>0&&eligible(project.captions[first-1])&&Math.abs(project.captions[first-1].end-project.captions[first].start)<.001)first--;
 while(last<project.captions.length-1&&eligible(project.captions[last+1])&&Math.abs(project.captions[last].end-project.captions[last+1].start)<.001)last++;
 if(first===last)return null;
 const q0=project.captions[first],q1=project.captions[last],move=mobileMoves.has(q0.move)?q0.move:'smart';
 const fixed={...scene,activeSpeaker:scene.actors.findIndex(a=>a.visible),actors:scene.actors.map(a=>({...a,action:'point',jump:0}))};
 const railCue={...q0,end:q1.end,move,actions:characters.map(()=> 'point'),speaker:fixed.activeSpeaker,text:q0.text||'Dialogue'};
 const cam=resolveSitcomCoverage({raw,pick,scene:fixed,characters,aspect,cue:railCue,time,project});
 return cam&&!cam.blocked&&!cam.overlap?{...cam,rail:{first,last}}:null;
}
