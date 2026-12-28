import {Vector3 as V, Quaternion} from '../../vendor/three.module.js';
import {anchor,clearance} from './contact.js';

const up = new V(0,1,0);
export const segment = (a,b) => ({
  position:a, end:b, orientation:new Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize())
});

// Project the pole onto the bend plane, then intersect two spheres.
export function reach(base, goal, pole, a, b, maxFlex = 2.65) {
  if(!(a>0&&b>0&&maxFlex>0&&maxFlex<Math.PI))throw Error('Longitud o flexión inválida');
  const axis=goal.clone().sub(base), d=axis.length();
  if(d<1e-8) axis.set(0,-1,0);
  else axis.divideScalar(d);
  const min=Math.sqrt(a*a+b*b+2*a*b*Math.cos(maxFlex));
  const span=Math.max(min,Math.min(d,a+b-1e-6));
  const bend=pole.clone().addScaledVector(axis,-pole.dot(axis));
  if(bend.lengthSq()<1e-9) bend.crossVectors(axis,Math.abs(axis.y)<.9?up:new V(1,0,0));
  const along=(a*a-b*b+span*span)/(2*span);
  const joint=base.clone().addScaledVector(axis,along)
    .addScaledVector(bend.normalize(),Math.sqrt(Math.max(0,a*a-along*along)));
  const end=base.clone().addScaledVector(axis,span);
  const error=end.distanceTo(goal);
  return {base,joint,end,goal,error,reached:error<1e-5,bones:[segment(base,joint),segment(joint,end)]};
}

export const mounts={
  motorcycle:{seat:[0,1.24,-.28],grip:[.38,1.44,.6],rest:[.41,.54,.12],scale:1,lean:.31,hipSpread:.235,
    solids:[
      {id:'tank',min:[-.22,.98,-.08],max:[.22,1.40,.64]},
      {id:'seat',min:[-.19,.96,-1.08],max:[.19,1.115,-.02]},
      {id:'muffler',min:[.15,.44,-1.15],max:[.31,.60,.03]}
    ]},
  car:{seat:[-.34,.70,-.26],grip:[.158,1.03,.27],rest:[.11,.42,.26],scale:.66,lean:.14,hipSpread:.155,
    solids:[
      {id:'floor',min:[-.78,.22,-1.55],max:[.78,.33,1.55]},
      {id:'dash',min:[-.77,.63,.44],max:[.77,.97,.80]},
      {id:'doorL',min:[-.86,.33,-.90],max:[-.76,.91,.70]},
      {id:'doorR',min:[.76,.33,-.90],max:[.86,.91,.70]}
    ]}
};

export function solveMount(spec,mount,t) {
  const {seat,grip,rest,scale:k}=mount;
  const {height=1,shoulders=1,armLength=1,legLength=1}=spec.anatomy||{};
  const pelvis=anchor({id:'seat',kind:'seat',position:seat}).position;
  const chest=pelvis.clone().add(new V(0,k*(.54*height+.005*Math.sin(3*t)),(mount.lean??.195)*k));
  const limbs=[];
  for(const s of [-1,1]){
    const local=(kind,[x,y,z])=>anchor({id:kind+s,kind,position:[seat[0]+s*x,y,z],orientation:mount[kind+'Rotation']});
    const shoulder=chest.clone().add(new V(s*.225*shoulders*k,0,0));
    const hip=pelvis.clone().add(new V(s*(mount.hipSpread??.168)*k,0,0));
    const arm=.402*k*armLength, leg=.452*k*legLength;
    for(const [kind,target,start,a,b,r] of [
      ['leg',local('rest',rest),hip,leg,leg,.098*k],
      ['arm',local('grip',grip),shoulder,arm,arm*.96,.078*k]
    ]){
      let best;
      // Keep the end pinned while searching alternate bend planes.
      const spreads=kind==='leg'
        ? (mount.hipSpread>.18 ? [.62,.85,1.08,1.32,1.56,1.82] : [.18,.34,.52,.74,.96,1.18])
        : [.44,.68,.9,1.12,1.34,1.56,1.78];
      for(const spread of spreads){
        const pole=kind==='leg'?new V(s*spread,.18,1):new V(s*(spread+.21),-1,-.2);
        const chain=reach(start,target.position,pole,a,b);
        let gap=Infinity;
        for(const box of mount.solids||[])for(const bone of chain.bones)
          gap=Math.min(gap,clearance(bone,r,box));
        if(!best||gap>best.gap)best={kind,s,target,gap,...chain};
        if(gap>=.008)break;
      }
      limbs.push(best);
    }
  }
  return {pelvis,chest,spine:segment(pelvis,chest),limbs};
}
