// Explicit experimental authoring command: compile a free, silent final cue
// into walk-around-furniture, face, grasp and hold. Never mutate source project.
import {normalize} from '../../project.js';
import {direction} from '../../story.js';
import {actorRadius} from '../../stage-solids.js';
import {getActorWorldScale,computeSkeleton} from '../../character-v3.js';
import {planObjectApproach} from './reach-planner.js';
import {isFunctional3DProp,getFunctionalPropSpec} from '../../functional-props-3d.js';
export function compilePickupApproach(source,{actor,objectId,contact,hand='right'}={}){
 const p=normalize(structuredClone(source)),i=p.characters.findIndex(a=>a.id===actor);
 const fail=reason=>({ok:false,reason});
 if(i<0||!['left','right'].includes(hand)||!Number.isFinite(contact))return fail('invalid');
 const cue=p.captions.at(-1);
 if(!cue||cue.text||cue.subDialogue?.length||contact<cue.start+1.1||contact>cue.end-.5)return fail('requires-silent-final-cue');
 const scene=direction(p,cue.start+.00001,false,false),a=scene.actors[i],obj=scene.worldState.objects.get(objectId);
 if(!a?.visible||a.anchorId||a.vehicleId||p.characters.some((_,k)=>k!==i&&scene.actors[k]?.visible))return fail('requires-free-single-visible-actor');
 if(!obj||!isFunctional3DProp(obj.type)||obj.owner>=0||obj.containerId||obj.state!=='intact'||p.events.some(e=>e.objectId===objectId))return fail('requires-free-unmodified-functional-prop');
 if(obj.world&&obj.world!==scene.set.world)return fail('different-location');
 const fSpec=getFunctionalPropSpec(obj.type);
 const gripOffY=obj.type==='glass'?.08:(fSpec?.restOffsetY??.08);
 const scale=getActorWorldScale(p.characters[i]),center={x:obj.x,y:obj.y+gripOffY*(obj.scale||1),z:obj.z};
 const skel=computeSkeleton(p.characters[i],i),unit=2.79/512*scale,shoulder=.15+(skel.legSpan+skel.torsoLen)*unit,arm=(skel.upperArmLen+skel.lowerArmLen)*unit+.10*scale,crouch=center.y<shoulder-.28,floorStoop=center.y<.65*scale?36:0,lowered=shoulder-(crouch?(.34*skel.legSpan+.28*skel.torsoLen+floorStoop)*unit:0),vertical=Math.abs(center.y-lowered),horizontal=Math.sqrt(Math.max(0,arm*arm-vertical*vertical));
 const stop=contact-.55,plan=planObjectApproach({from:{x:a.x,z:a.z},target:center,solids:scene.solids,radius:actorRadius(p.characters[i]),scale,seconds:stop-cue.start,reachLimit:Math.min(.50*scale,horizontal+.06),preferredDistance:.28*scale});
 if(!plan.ok)return fail(plan.reason);if(crouch)plan.heightMode='crouch';
 if(plan.heightMode==='reachHigh')return fail('high-reach-not-validated');
 const c1=structuredClone(cue),c2=structuredClone(cue);c1.id=cue.id+'_walk';c2.id=cue.id+'_pick';c1.end=stop;c2.start=stop;
 c1.blocking[i]={...c1.blocking[i],manual:true,visible:true,x:a.x,z:a.z,endX:plan.goal.x,endZ:plan.goal.z};
 c2.blocking[i]={...c2.blocking[i],manual:true,visible:true,x:plan.goal.x,z:plan.goal.z,endX:plan.goal.x,endZ:plan.goal.z};
 c1.actions[i]=plan.routeLength>.03?(plan.goal.x<a.x?'left':'right'):'idle';c2.actions[i]=plan.heightMode==='crouch'?'crouch':'idle';
 c1.angles[i]='auto';c2.angles[i]='auto';c1.layers??=p.characters.map(()=>null);c2.layers??=p.characters.map(()=>null);c1.layers[i]=null;c2.layers[i]={lookAt:objectId};c1.props[i]='none';c2.props[i]='none';
 p.captions.splice(-1,1,c1,c2);
 p.events.push({type:'pickup',at:contact,actor:i,objectId,hand});
 const cfg=p.metadata??={};cfg.m2UnifiedRig={...cfg.m2UnifiedRig,enabled:true,engine:'m2-unified-rig-v1',baseVersion:'v2',motionVersion:'v3',skinVersion:'v3',wardrobeVersion:'v4',garmentVersion:'mesh2',anatomyVersion:'v1',naturalActing:true};
 const r=cfg.m2UnifiedRig,held={x:plan.goal.x+Math.sin(plan.yaw)*.37*scale,y:Math.min(center.y,1.25*scale),z:plan.goal.z+Math.cos(plan.yaw)*.37*scale};
 r.interactions=[...(r.interactions||[]),{objectId,keys:[{at:cue.start,...center},{at:contact,...center},{at:Math.min(cue.end-.05,contact+.45),...held},{at:cue.end,...held}],contacts:[{actor,hand,start:stop,contact,release:cue.end,end:cue.end}]}];
 return {ok:true,requiresContactValidation:true,project:normalize(p),plan:{goal:plan.goal,yaw:plan.yaw,routeLength:plan.routeLength,heightMode:plan.heightMode,contact}};
}
