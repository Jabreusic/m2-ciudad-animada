import {Vector3 as V} from '../../../vendor/three.module.js';
import {buildPropSolid3D, gripFrame} from './hand-rig.js';
// Explicitly scoped to approved mundane props. Shape, dimensions and grasp travel together.
export const civilianGrips=Object.freeze({
 bottle:{shape:'bottle',cylinder:true,radius:9,halfHeight:17},
 waterBottle:{shape:'bottle',cylinder:true,radius:9,halfHeight:17},
 can:{shape:'can',cylinder:true,radius:9,halfHeight:14},
 money:{shape:'money',halfW:14,halfH:7,halfD:1.1},
 keys:{shape:'keys',halfW:5,halfH:10,halfD:1.2},
 domino:{shape:'domino',halfW:5.8,halfH:11.5,halfD:2}
});
export function civilianSolid(id,center,quat,clearance=0){
 const spec=civilianGrips[id];if(!spec)return null;
 const solid=buildPropSolid3D(spec.cylinder?'glass':'phone',center,quat,spec.cylinder?{radius:spec.radius,halfHeight:spec.halfHeight,gripClearance:clearance}:{halfW:spec.halfW,halfH:spec.halfH,halfD:spec.halfD});
 if(!spec.cylinder)solid.propType='pinchFlat';
 solid.visualKind=spec.shape;solid.civilianId=id;return solid;
}
export function bindCivilianSolid(id,old,hand,arm,clearance=0){
 const rel=old.quat.clone().invert().multiply(gripFrame(hand.handRig,old,true).q),q=hand.handQuat.clone().multiply(rel.invert()).normalize();
 const zero=civilianSolid(id,new V(),q,clearance),center=arm.hand.clone().sub(gripFrame(hand.handRig,zero,true).pin);
 return civilianSolid(id,center,q,clearance);
}