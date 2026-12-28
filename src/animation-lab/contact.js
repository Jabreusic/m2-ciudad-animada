import {Quaternion,Vector3 as V,Matrix4,Line3,Box3} from '../../vendor/three.module.js';

export const kinds=['grip','rest','seat','contact','orientation','entry','exit','manipulate'];
const unit=new V(1,1,1);
const world=new Matrix4();

// Anchor transforms are expressed in the object's coordinate system.
// An identity transform keeps IK and geometry in the same parent space.
export function anchor(def,parent=world){
  if(!def.id||!kinds.includes(def.kind)||def.position?.length!==3||
    !def.position.every(Number.isFinite))throw Error('Anclaje inválido '+def.id);
  const rotation=def.orientation??[0,0,0,1];
  if(rotation.length!==4||!rotation.every(Number.isFinite)||Math.hypot(...rotation)<1e-8)
    throw Error('Orientación inválida '+def.id);
  const matrix=new Matrix4().compose(new V(...def.position),new Quaternion(...rotation).normalize(),unit);
  matrix.premultiply(parent);
  const position=new V(),orientation=new Quaternion();
  matrix.decompose(position,orientation,new V());
  return {id:def.id,kind:def.kind,position,orientation,matrix};
}

export function transfer(from,to,start,end,t){
  if(!(end>start))throw Error('Intervalo de entrega inválido');
  const u=Math.min(1,Math.max(0,(t-start)/(end-start))),w=u*u*(3-2*u);
  return {owner:u<.5?from.id:to.id,position:from.position.clone().lerp(to.position,w),
    orientation:from.orientation.clone().slerp(to.orientation,w),shared:u>0&&u<1};
}

// Closest point of a limb segment to a solid box. The squared distance
// along the segment is convex. Use a bounded search, independent of pose history.
export function clearance(bone,radius,solid){
  const box=new Box3(new V(...solid.min),new V(...solid.max));
  const line=new Line3(bone.position,bone.end),sample=new V();
  const distance=u=>box.distanceToPoint(line.at(u,sample));
  let a=0,b=1;
  for(let k=0;k<28;k++){
    const u=(2*a+b)/3,v=(a+2*b)/3;
    if(distance(u)<distance(v))b=v;else a=u;
  }
  return Math.min(distance(0),distance(1),distance((a+b)/2))-radius;
}
