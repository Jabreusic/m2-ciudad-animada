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
function fitRect(info,mode){
 const low=mode==='single'||mode==='reaction'||mode==='ots'?.53:mode==='two'||mode==='three'?.25:0;
 return {x:info.x,z:info.z,y0:info.base+info.h*low,y1:info.base+info.h,halfW:info.halfW};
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
export function resolveSitcomCoverage({raw,pick,scene,characters,targetActor=-1,aspect=16/9,cue}){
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
 const rects=mode==='insert'?[{x:object.x,z:object.z,y0:object.y-.03*(object.scale||1),y1:object.y+(objectSize[0]+.03)*(object.scale||1),halfW:objectSize[1]*(object.scale||1)}]:subjects.map(a=>fitRect(a,mode));
 const x=(Math.min(...rects.map(r=>r.x-r.halfW))+Math.max(...rects.map(r=>r.x+r.halfW)))/2;
 const z=(Math.min(...rects.map(r=>r.z))+Math.max(...rects.map(r=>r.z)))/2;
 const y0=Math.min(...rects.map(r=>r.y0)),y1=Math.max(...rects.map(r=>r.y1));
 // Keep lower margin for subtitles and avoid too much empty ceiling; faces remain protected.
 const lookY=(y0+y1)/2-.04*(y1-y0),portrait=aspect<1;
 const frontSide=partner?Math.sign(partner.x-primary.x)||1:(primary.i%2?1:-1);
 // A true OTS attempt uses a near-partner diagonal; if foreground hides
 // the face, the same-side clean medium single wins instead.
 const offsets=mode==='insert'?[0,-.40,.40,-.66,.66]:mode==='ots'?[frontSide*.50,frontSide*.65,frontSide*.35,frontSide*.25,frontSide*.12,0,-frontSide*.14]:mode==='single'||mode==='reaction'?[frontSide*.20,frontSide*.34,0,-frontSide*.18,frontSide*.48,-frontSide*.48]:[0,-.22,.22,-.37,.37,-.56,.56];
 let best=null;
 for(const angle of offsets){
  const fov=portrait?(mode==='master'?48:43):(mode==='master'?43:37),tan=Math.tan(fov*Math.PI/360);
  // Calculate real viewing distance using the aspect and all intended subject bounds.
  const dx=Math.max(...rects.map(r=>Math.abs(r.x-x)+r.halfW));
  let distance=Math.max(mode==='insert'?.80:1.65,dx/(tan*aspect*.85),(y1-y0)*.5/(tan*.83));
  for(let k=0;k<25;k++){
   const cx=x+Math.sin(angle)*distance,cz=Math.max(-1.65,z+Math.cos(angle)*distance,...rects.map(r=>r.z+(mode==='insert'?.45:.75)));
   const cam={look:[x,lookY,z],pos:[cx,clamp(lookY+(mode==='insert'?.45:.10)+(mode==='master'?.18:0),.65,3.6),cz],fov,roll:0};
   const forward=norm(sub(cam.look,cam.pos)),right=norm(cross(forward,[0,1,0]));
   let maxX=0,maxY=0;
   for(const r of rects)for(const h of [r.y0,r.y1])for(const s of [-1,1]){
     const p=[r.x+right[0]*r.halfW*s,h,r.z+right[2]*r.halfW*s],q=screenPoint(cam,p,aspect);maxX=Math.max(maxX,Math.abs(q[0]));maxY=Math.max(maxY,Math.abs(q[1]));
   }
   if(maxX>.87||maxY>.80){distance*=1.09;continue;}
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
   // Keep the clear broadcast angle before stylized foreground or intimacy.
   const score=blocked*300+overlap*140+intrusions*12+(mode==='ots'&&!foreground?8:0)+Math.abs(angle-offsets[0])*3+distance*(portrait&&subjects.length>1?.55:.02);
   const row={...cam,mode,requested:raw,subjects:mode==='insert'?[]:subjects.map(a=>a.i),target:primary.i,blocked,overlap,foreground,intrusions,fit:{x:maxX,y:maxY},score};
   if(!best||score<best.score)best=row;
   break;
  }
 }
 if(!best)return null;
 if(mode==='insert'&&(best.blocked||best.overlap))return resolveSitcomCoverage({raw:'sitcomSingle',pick,scene,characters,targetActor,aspect,cue});
 if(mode==='ots'&&(!best.foreground||best.overlap||best.blocked))best.mode='single';
 return best;
}
