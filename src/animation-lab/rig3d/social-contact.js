// M2 social contacts: deterministic pair fitting, semantic body landmarks.
import {createUnifiedActorRenderer,wantsUnifiedRig} from './unified-renderer.js';
import {getActorWorldScale} from '../../character-v3.js';
import {streetHeight} from '../../exteriores.js';
import {Vector3 as V} from '../../../vendor/three.module.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const vec=a=>new V(...a),add=(a,b)=>a.clone().add(b);
const modes=new Set(['handshake','cheekKiss','romanticKiss','hug']);
const rootY=(set,a)=>.15+(a.y??0)+(a.jump??0)+streetHeight(set.world,a.x,a.z);
function blendAngle(a,b,w){return a+wrap(b-a)*w}
function readActor(project,ref){return Number.isInteger(ref)?ref:project.characters.findIndex(c=>c.id===ref);}
const probeRenderers=new WeakMap();
function probe(project,scene,index,a,body,cfg,t,contacts=[]){
 const spec=project.characters[index],scale=getActorWorldScale(spec),y=rootY(scene.set,a),unit=2.79/512*scale;
 let r=probeRenderers.get(spec);if(!r){r=createUnifiedActorRenderer(spec,index);probeRenderers.set(spec,r);}
 const rigContacts=contacts.map(c=>({...c,centerRig:[(c.center.x-a.x)/unit,(c.center.y-y)/unit,(c.center.z-a.z)/unit],normalRig:c.normal,distalRig:c.distal,unit}));
 return r(null,t,{...a,prop:'none',heldHands:{},action:'idle',upperAction:'idle',walking:false,running:false,worldFeet:null,lookCamera:false,lookAway:false,speaking:false,solveOnly:true,socialProbe:true,socialBody:body,relYaw:a.worldYaw,cameraYaw:0,scale,spriteWorld:{x:a.x,y,z:a.z},performanceTime:t,rigContacts},cfg);
}
export function applySocialContacts(project,scene,t,cfg){
 const lanes=cfg?.socialContacts;if(!Array.isArray(lanes)||!cfg.enabled||cfg.anatomyVersion!=='v1')return [];
 const reports=[],busy=new Set();
 for(const lane of lanes){
  if(!lane||!modes.has(lane.kind)||![lane.start,lane.contact,lane.release,lane.end].every(Number.isFinite)||lane.contact<lane.start||lane.release<lane.contact||lane.end<lane.release||t<lane.start||t>lane.end)continue;
  const ia=readActor(project,lane.a),ib=readActor(project,lane.b),a=scene.actors[ia],b=scene.actors[ib];
  if(!a?.visible||!b?.visible||ia===ib||busy.has(ia)||busy.has(ib)||!wantsUnifiedRig(cfg,project.characters[ia])||!wantsUnifiedRig(cfg,project.characters[ib]))continue;
  // Don't override seated/vehicle actors, or occupied hands for handshake/hug.
  if(a.vehicleId||b.vehicleId||a.anchorId||b.anchorId)continue;
  if(['handshake','hug'].includes(lane.kind)&&[a,b].some(x=>Object.values(x.heldHands||{}).some(Boolean)||x.prop&&x.prop!=='none'))continue;
  busy.add(ia);busy.add(ib);
  const w=smooth((t-lane.start)/Math.max(.001,lane.contact-lane.start))*smooth((lane.end-t)/Math.max(.001,lane.end-lane.release));
  if(w<1e-6)continue;
  const A={...a},B={...b},mid=new V((a.x+b.x)/2,0,(a.z+b.z)/2),dir=new V(b.x-a.x,0,b.z-a.z);
  if(dir.length()<.001)dir.set(1,0,0);dir.normalize();
  const yaw=Math.atan2(dir.x,dir.z),side=new V(Math.cos(yaw),0,-Math.sin(yaw));
  A.worldYaw=yaw;B.worldYaw=wrap(yaw+Math.PI);
  let ba={drop:0,pitch:0,yawOffset:0,roll:0,blink:0},bb={...ba},pa,pb;
  const kiss=lane.kind==='romanticKiss'||lane.kind==='cheekKiss';
  const cheek=lane.cheek==='left'?'cheekL':'cheekR';
  const keyA='mouth',keyB=lane.kind==='cheekKiss'?cheek:'mouth';
  let contactsA=[],contactsB=[],fitError=null,noseGap=null,unsupported=false;
  if(kiss){
   // Face normals approach from different angles rather than intersecting noses.
   ba={...ba,kiss:true,blink:1,roll:.13,yawOffset:.10};
   bb={...bb,kiss:true,blink:1,roll:-.13,yawOffset:lane.kind==='cheekKiss'?(cheek==='cheekR'?-.86:.86):.10};
   pa=probe(project,scene,ia,A,ba,cfg,t);pb=probe(project,scene,ib,B,bb,cfg,t);
   const diff=pa.socialRig.land[keyA][1]-pb.socialRig.land[keyB][1];
   ba.pitch=diff>0?.17:-.10;bb.pitch=diff<0?.17:-.10;
   for(let i=0;i<3;i++){
    pa=probe(project,scene,ia,A,ba,cfg,t);pb=probe(project,scene,ib,B,bb,cfg,t);
    const d=pa.socialRig.land[keyA][1]-pb.socialRig.land[keyB][1];
    if(Math.abs(d)<.004)break;
    if(d>0)ba.drop=clamp(ba.drop+d/pa.socialRig.unit,0,52);
    else bb.drop=clamp(bb.drop-d/pb.socialRig.unit,0,52);
   }
   pa=probe(project,scene,ia,A,ba,cfg,t);pb=probe(project,scene,ib,B,bb,cfg,t);
   const ca=vec(pa.socialRig.land[keyA]),cb=vec(pb.socialRig.land[keyB]),oa=ca.clone().sub(new V(A.x,0,A.z)),ob=cb.clone().sub(new V(B.x,0,B.z));
   const center=mid.clone(),delta=oa.clone().sub(ob);delta.y=0;
   // Lips nearly touch; leave a tiny surface gap, not head penetration.
   delta.addScaledVector(dir,.008);
   if(delta.length()<.26||delta.length()>1.6||Math.abs(ca.y-cb.y)>.07)unsupported=true;
   if(!unsupported){
    A.x=center.x-delta.x/2;A.z=center.z-delta.z/2;B.x=center.x+delta.x/2;B.z=center.z+delta.z/2;
    const fa=probe(project,scene,ia,A,ba,cfg,t),fb=probe(project,scene,ib,B,bb,cfg,t);
    fitError=vec(fa.socialRig.land[keyA]).distanceTo(vec(fb.socialRig.land[keyB]));noseGap=vec(fa.socialRig.land.nose).distanceTo(vec(fb.socialRig.land.nose));
   }
  }else{
   const gap=lane.kind==='hug'?.70:.72;
   A.x=mid.x-dir.x*gap/2;A.z=mid.z-dir.z*gap/2;B.x=mid.x+dir.x*gap/2;B.z=mid.z+dir.z*gap/2;
   pa=probe(project,scene,ia,A,ba,cfg,t);pb=probe(project,scene,ib,B,bb,cfg,t);
   if(lane.kind==='handshake'){
    let ha=pa.socialRig.hands.right,hb=pb.socialRig.hands.right;const heightDiff=ha.shoulder[1]-hb.shoulder[1];if(heightDiff>.25){ba.drop=Math.min(16,heightDiff*.20/pa.socialRig.unit);ba.lean=.15;ba.pitch=.10;}else if(heightDiff<-.25){bb.drop=Math.min(16,-heightDiff*.20/pb.socialRig.unit);bb.lean=.15;bb.pitch=.10;}pa=probe(project,scene,ia,A,ba,cfg,t);pb=probe(project,scene,ib,B,bb,cfg,t);ha=pa.socialRig.hands.right;hb=pb.socialRig.hands.right;
    const h=(ha.shoulder[1]+hb.shoulder[1])*.5-.25;
    const center=mid.clone().setY(h).addScaledVector(side,-.09);
    const make=(normal,distal,thickness)=>({kind:'socialPalm',hand:'right',objectId:'social:'+ia+':'+ib,center:{x:center.x-normal.x*thickness*.5,y:center.y,z:center.z-normal.z*thickness*.5},normal:normal.toArray(),distal:distal.toArray(),handPose:'open',weight:1,visible:true});
    let best=null;
    for(let it=0;it<6;it++){
      contactsA=[make(side,dir,ha.thickness)];contactsB=[make(side.clone().negate(),dir.clone().negate(),hb.thickness)];
      const sa=probe(project,scene,ia,A,ba,cfg,t,contactsA),sb=probe(project,scene,ib,B,bb,cfg,t,contactsB);
      const aa=sa.socialRig.hands.right,ab=sb.socialRig.hands.right;
      const p1=vec(aa.palm).addScaledVector(vec(aa.normal),aa.thickness*.5),p2=vec(ab.palm).addScaledVector(vec(ab.normal),ab.thickness*.5);
      const err=p1.distanceTo(p2),targetErr=p1.distanceTo(center)+p2.distanceTo(center);
      if(!best||err+targetErr*.15<best.score)best={score:err+targetErr*.15,err,a:contactsA,b:contactsB};
      if(err<.018)break;
      center.lerp(p1.clone().lerp(p2,.5),.80);
    }
    contactsA=best.a;contactsB=best.b;fitError=best.err;
    // Compensate bounded-wrist residual independently for the two participants.
    // This adjusts the IK request, never the solved hand or bone length.
    const wantA={...contactsA[0].center},wantB={...contactsB[0].center};
    for(let it=0;it<5;it++){
      const sa=probe(project,scene,ia,A,ba,cfg,t,contactsA),sb=probe(project,scene,ib,B,bb,cfg,t,contactsB);
      const aa=sa.socialRig.hands.right,ab=sb.socialRig.hands.right;
      const p1=vec(aa.palm).addScaledVector(vec(aa.normal),aa.thickness*.5),p2=vec(ab.palm).addScaledVector(vec(ab.normal),ab.thickness*.5);
      const err=p1.distanceTo(p2);
      if(err<best.err)best={...best,err,a:structuredClone(contactsA),b:structuredClone(contactsB)};
      if(err<.012)break;
      for(const [c,want,h] of [[contactsA[0],wantA,aa],[contactsB[0],wantB,ab]])for(const [k,i] of [['x',0],['y',1],['z',2]])c.center[k]+=clamp((want[k]-h.palm[i])*.8,-.10,.10);
    }
    contactsA=best.a;contactsB=best.b;fitError=best.err;
   }else{
    const dy=pa.socialRig.hands.right.shoulder[1]-pb.socialRig.hands.right.shoulder[1];if(dy>.15){ba.drop=Math.min(25,dy*.36/pa.socialRig.unit);ba.lean=.18;ba.pitch=.12;}else if(dy<-.15){bb.drop=Math.min(25,-dy*.36/pb.socialRig.unit);bb.lean=.18;bb.pitch=.12;}pa=probe(project,scene,ia,A,ba,cfg,t);pb=probe(project,scene,ib,B,bb,cfg,t);
    const make=(hand,target,forward,actor)=>({kind:'socialPalm',hand,objectId:'hug:'+ia+':'+ib,center:{x:target[0]-forward.x*.13,y:target[1]-.03,z:target[2]-forward.z*.13},normal:forward.toArray(),distal:[0,1,0],handPose:'open',weight:1,visible:true});
    contactsA=['left','right'].map(h=>make(h,pb.socialRig.hands[h==='left'?'right':'left'].shoulder,dir,A));
    contactsB=['left','right'].map(h=>make(h,pa.socialRig.hands[h==='left'?'right':'left'].shoulder,dir.clone().negate(),B));
    const wantA=contactsA.map(c=>({...c.center})),wantB=contactsB.map(c=>({...c.center}));
    let best=null;
    for(let it=0;it<5;it++){
     const ar=probe(project,scene,ia,A,ba,cfg,t,contactsA),br=probe(project,scene,ib,B,bb,cfg,t,contactsB);
     let max=0;
     for(const [cs,ws,rig] of [[contactsA,wantA,ar.socialRig],[contactsB,wantB,br.socialRig]])for(let j=0;j<cs.length;j++){const p=rig.hands[cs[j].hand].palm,goal=ws[j];max=Math.max(max,Math.hypot(p[0]-goal.x,p[1]-goal.y,p[2]-goal.z));}
     if(!best||max<best.max)best={max,a:structuredClone(contactsA),b:structuredClone(contactsB)};
     if(max<.025)break;
     for(const [cs,ws,rig] of [[contactsA,wantA,ar.socialRig],[contactsB,wantB,br.socialRig]])for(let j=0;j<cs.length;j++)for(const [k,i] of [['x',0],['y',1],['z',2]])cs[j].center[k]+=clamp((ws[j][k]-rig.hands[cs[j].hand].palm[i])*.65,-.10,.10);
    }
    contactsA=best.a;contactsB=best.b;fitError=best.max;
   }
  }
  if(unsupported){reports.push({kind:lane.kind,a:ia,b:ib,state:'unreachable',weight:w,fitError});continue;}
  const body=(p)=>({...p,drop:p.drop*w,pitch:p.pitch*w,roll:p.roll*w,yawOffset:p.yawOffset*w,blink:p.blink*w,lean:(p.lean||0)*w});
  for(const [o,target,posture,contacts] of [[a,A,ba,contactsA],[b,B,bb,contactsB]]){
   o.x+=(target.x-o.x)*w;o.z+=(target.z-o.z)*w;o.worldYaw=blendAngle(o.worldYaw,target.worldYaw,w);
   o.lookCamera=false;o.lookAway=false;o.worldFeet=null;o.walking=false;o.running=false;o.socialBody=body(posture);o.socialContactsWorld=contacts.map(c=>({...c,weight:w}));o.action='idle';o.upperAction='idle';
   if(kiss){o.expression='inLove';o.speaking=false;}
  }
  reports.push({kind:lane.kind,a:ia,b:ib,state:'fitted',weight:w,fitError,noseGap,drop:[ba.drop,bb.drop]});
 }
 return reports;
}
