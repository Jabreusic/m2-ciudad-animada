import {Vector3 as V} from '../../../vendor/three.module.js';
import {buildPropSolid3D, gripFrame} from './hand-rig.js';
import {buildFunctionalPropMeshData, getFunctionalPropSpec, SHEET_DIMENSIONS} from '../../functional-props-3d.js';

// Explicitly scoped to approved mundane & functional 3D props.
// Shape, shared 3D mesh, dimensions and anatomical grasp travel together.
export const civilianGrips=Object.freeze({
 ...Object.fromEntries(Object.entries(SHEET_DIMENSIONS).map(([id,d])=>[id,{shape:'sheet',sheetEdge:true,...d,functional3d:true}])),
 bottle:{shape:'bottle',cylinder:true,radius:9,halfHeight:17,functional3d:true},
 waterBottle:{shape:'bottle',cylinder:true,radius:9,halfHeight:17,functional3d:true},
 shoppingBag:{shape:'plasticBag',bagHandle:true,radius:4.6,halfHeight:13.5,functional3d:true},
 bag:{shape:'plasticBag',bagHandle:true,radius:4.6,halfHeight:13.5,functional3d:true},
 can:{shape:'can',cylinder:true,radius:9,halfHeight:14},
 money:{shape:'money',halfW:14,halfH:7,halfD:1.1},
 keys:{shape:'keys',halfW:5,halfH:10,halfD:1.2},
 domino:{shape:'domino',halfW:5.8,halfH:11.5,halfD:2}
});

export function civilianSolid(id,center,quat,clearance=0,opts={}){
 const spec=civilianGrips[id];if(!spec)return null;
 const scale=Number.isFinite(opts.scale)?Math.max(0.3,Math.min(2.5,opts.scale)):1;
 let solid;
 if(spec.sheetEdge){
  solid=buildPropSolid3D('phone',center,quat,{id:opts.objectId||id,halfW:spec.halfW*scale,halfH:spec.halfD*scale,halfD:spec.halfH*scale,gripClearance:clearance});
  solid.propType='sheetEdge'; solid.sheetAngle=opts.readingAngle??Math.PI/2;
  solid.meshData=opts.meshData||buildFunctionalPropMeshData(id,opts);
  solid.propScale=scale;
 }else if(spec.bagHandle){
  const meshData=opts.meshData||buildFunctionalPropMeshData(id,{
   color:opts.color,
   state:opts.state,
   fill:opts.fill,
   mode:'held',
   restFactor:opts.restFactor??0,
   swayX:opts.swayX??0,
   swayZ:opts.swayZ??0,
   stretch:opts.stretch,
   seed:opts.seed
  });
  solid=buildPropSolid3D('bagHandle',center,quat,{
   id:opts.objectId||id,
   radius:spec.radius*Math.min(1.2,Math.max(0.75,scale)),
   halfHeight:spec.halfHeight*Math.min(1.2,Math.max(0.75,scale)),
   gripClearance:clearance,
   meshData,
   propScale:scale
  });
 }else if(spec.cylinder){
  solid=buildPropSolid3D('glass',center,quat,{
   id:opts.objectId||id,
   radius:spec.radius*scale,
   halfHeight:spec.halfHeight*scale,
   gripClearance:clearance
  });
  if(spec.functional3d){
   solid.meshData=opts.meshData||buildFunctionalPropMeshData(id,{
    color:opts.color,
    state:opts.state,
    radiusPx:spec.radius,
    halfHeightPx:spec.halfHeight
   });
   solid.propScale=scale;
  }
 }else{
  solid=buildPropSolid3D('phone',center,quat,{halfW:spec.halfW,halfH:spec.halfH,halfD:spec.halfD});
  solid.propType='pinchFlat';
 }
 solid.visualKind=spec.shape;
 solid.civilianId=id;
 solid.functionalSpec=getFunctionalPropSpec(id);
 solid.propOpts=opts;
 return solid;
}

export function bindCivilianSolid(id,old,hand,arm,clearance=0){
 const rel=old.quat.clone().invert().multiply(gripFrame(hand.handRig,old,true).q);
 const q=hand.handQuat.clone().multiply(rel.invert()).normalize();
 const opts={...(old.propOpts||{}),meshData:old.meshData||null,scale:old.propScale??1};
 const zero=civilianSolid(id,new V(),q,clearance,opts);
 const center=arm.hand.clone().sub(gripFrame(hand.handRig,zero,true).pin);
 return civilianSolid(id,center,q,clearance,opts);
}
