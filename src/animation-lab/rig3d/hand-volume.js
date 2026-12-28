import {Vector3 as V} from '../../../vendor/three.module.js';

// Sample the same padded surface for collision checks and depth rendering.
export function palmPads(r,emit){
  for(let y=0;y<=10;y++){
    const u=y/10,R=r.palmThick*(.49+.065*Math.sin(Math.PI*u));
    const width=r.palmWidth*(.36+.14*Math.sin(2*u))-R;
    for(let i=-6;i<=6;i++)emit(new V(width*i/6,r.palmLen*(.02+.8*u)-.9*(i/6)**2,0),R);
  }
  // Thenar pad blends the thumb base into the heel.
  for(let j=0;j<7;j++){
    const u=j/6;
    emit(new V(r.radialSign*r.palmWidth*(.14+.17*u),r.palmLen*(.09+.2*u),r.palmThick*.14*u),
      r.palmThick*(.49-.05*u));
  }
}

export function handCloud(s,root=new V()){
  const points=[];
  const add=(v,r)=>points.push({v:v.add(root),r});
  palmPads(s.handRig,(p,r)=>add(p.applyQuaternion(s.handQuat).add(s.wristPos),r));
  for(const f of Object.values(s.fingers)){
    for(let j=0;j<3;j++)for(let k=0;k<=12;k++){
      const u=k/12;
      add(f.jointsWorld[j].clone().lerp(f.jointsWorld[j+1],u),f.radii[j]*(1-u)+f.radii[j+1]*u);
    }
  }
  return points;
}

export function handClearance(a,b){
  let gap=Infinity;
  for(const p of a)for(const q of b){
    const r=p.r+q.r,d=p.v.distanceToSquared(q.v);
    if(d<(r+gap)**2)gap=Math.min(gap,Math.sqrt(d)-r);
  }
  return gap;
}
