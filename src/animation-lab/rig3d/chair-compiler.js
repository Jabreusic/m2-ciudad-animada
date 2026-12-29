// Explicit authoring entry point. Returns a new project; never mutates a source.
// Use a quiet setup cue before dialogue, and keep the seat anchor in subsequent cues.
import {normalize} from '../../project.js';
import {direction} from '../../story.js';
import {movableChairs} from '../../anchors.js';
import {actorRadius} from '../../stage-solids.js';
import {computeSkeleton,getActorWorldScale} from '../../character-v3.js';
import {planChairArrangement,chairTimeline,chairPhases,sampleChairArrangement} from './chair-arrangement.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function compileChairApproach(source,{actor,objectId,lookAt,cueId}={}){
 const fail=(reason,details={})=>({ok:false,reason,...details});
 if(!source||typeof source!=='object')return fail('invalid-project');
 const p=normalize(structuredClone(source)),i=p.characters.findIndex(a=>a.id===actor);
 if(i<0||!objectId)return fail('invalid-actor-or-chair');
 const ci=cueId?p.captions.findIndex(q=>q.id===cueId):p.captions.length-1,cue=p.captions[ci];
 if(!cue||cue.text||cue.subDialogue?.length||cue.end-cue.start<5)return fail('requires-quiet-setup-cue');
 const scene=direction(p,cue.start+.00001,false,false),a=scene.actors[i],obj=scene.worldState.objects.get(objectId),def=movableChairs[obj?.type];
 if(!a?.visible||a.anchorId||a.vehicleId||a.walking)return fail('actor-not-free');
 if(!def||obj.owner>=0||obj.containerId||obj.state!=='intact'||!scene.solids.some(b=>b.id===objectId)||!['inside','outside','any'].includes(obj.space||'any'))return fail('requires-free-modular-chair');
 if(p.events.some(e=>e.objectId===objectId&&e.at<cue.end&&(e.end??e.at)>=cue.start))return fail('chair-already-scripted');
 if((p.metadata?.m2UnifiedRig?.chairArrangements||[]).some(q=>q.actor===actor&&q.phases?.hold?.end>cue.start&&q.phases?.approach?.start<cue.end))return fail('actor-already-arranging-chair');
 const others=scene.actors.map((x,j)=>({x,j})).filter(({x,j})=>j!==i&&x.visible);
 const last=direction(p,cue.end-.00001,false,false);
 if(others.some(({x,j})=>x.walking||x.vehicleId||dist(x,last.actors[j])>.025))return fail('other-actors-must-remain-still');
 let target=Array.isArray(lookAt)?{x:Number(lookAt[0]),z:Number(lookAt[1])}:typeof lookAt==='string'?scene.actors[p.characters.findIndex(c=>c.id===lookAt)]:null;
 if(!target||!Number.isFinite(target.x)||!Number.isFinite(target.z))return fail('choose-visible-actor-or-point');
 if(typeof lookAt==='string'&&!target.visible)return fail('target-not-visible');
 const obstacles=[...scene.solids,...others.map(({x,j})=>{const r=actorRadius(p.characters[j]);return{id:'actor:'+j,x:x.x,z:x.z,w:r,d:r,c:1,s:0};})];
 const scale=getActorWorldScale(p.characters[i]),s=computeSkeleton(p.characters[i],i),unit=2.79/512*scale;
 const seatWidth=(def.seatWidth??def.w*.85)*(obj.scale??1),hipWidth=(2*s.hipSpread+s.thighW*.5)*unit;
 const plan=planChairArrangement({actor:a,chair:obj,solids:obstacles,lookAt:target,radius:actorRadius(p.characters[i]),scale,shoulderY:.15+(s.legSpan+s.torsoLen*.70)*unit,armLength:(s.upperArmLen+s.lowerArmLen)*unit,seatWidth,hipWidth,seconds:cue.end-cue.start});
 if(!plan.ok)return plan;
 plan.actor=actor;plan.lookAt=typeof lookAt==='string'?lookAt:{x:target.x,z:target.z};plan.phases=chairTimeline(plan,cue.start,cue.end);
 const generated=chairPhases.map(name=>{
  const q=structuredClone(cue),phase=plan.phases[name],first=sampleChairArrangement(plan,phase.start+.000001),final=sampleChairArrangement(plan,phase.end-.000001);
  q.id=cue.id+'_chair_'+name;q.start=phase.start;q.end=phase.end;q.text='';q.speaker=-1;q.actions[i]=['sit','hold'].includes(name)?'sit':['approach','drag','around'].includes(name)?'right':'idle';q.props[i]='none';q.angles[i]='auto';
  q.layers??=p.characters.map(()=>null);q.layers[i]=null;q.anchors??=p.characters.map(()=>null);q.anchors[i]=['sit','hold'].includes(name)?{target:objectId,mode:'sit'}:null;
  q.blocking[i]={...q.blocking[i],manual:true,visible:true,x:first.x,z:first.z,endX:final.x,endZ:final.z};
  // Other actors stay on their authored marks; do not create an unexpected move.
  for(const {x,j} of others)q.blocking[j]={...q.blocking[j],manual:true,visible:true,x:x.x,z:x.z,endX:x.x,endZ:x.z};
  q.transition='cut';q.transitionDur=0;return q;
 });
 p.captions.splice(ci,1,...generated);
 const {grasp,drag,release}=plan.phases;
 p.events.push({type:'moveObject',objectId,at:drag.start,end:drag.end,x:obj.x,y:obj.y,z:obj.z,endX:plan.final.x,endY:obj.y,endZ:plan.final.z,yaw:plan.yaw0*180/Math.PI,endYaw:plan.yaw1*180/Math.PI});
 p.metadata??={};const rig=p.metadata.m2UnifiedRig={...p.metadata.m2UnifiedRig,enabled:true,engine:'m2-unified-rig-v1',baseVersion:'v2',motionVersion:'v3',skinVersion:'v3',wardrobeVersion:'v4',garmentVersion:'mesh2',anatomyVersion:'v1',visualVersion:'cartoon9',naturalActing:true};
 if(Array.isArray(rig.actors)&&!rig.actors.includes(actor))rig.actors.push(actor);
 rig.chairArrangements=[...(rig.chairArrangements||[]),plan];
 rig.supports=[...(rig.supports||[]),...['left','right'].map(hand=>({actor,hand,objectId,chairGrip:true,start:grasp.start,contact:drag.start,release:drag.end,end:release.end}))];
 return {ok:true,project:normalize(p),plan,requiresVisualValidation:true};
}
