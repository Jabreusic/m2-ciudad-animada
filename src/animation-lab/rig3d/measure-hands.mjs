import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {Vector3 as V,Quaternion} from '../../../vendor/three.module.js';
import {createCamera2D} from './camera.js';
import {HAND_POSES,activeDigits,buildPropSolid3D,createHandRig3D,solveHandRig3D,propSignedDistance} from './hand-rig.js';

const root='demos/animation-lab/', {characters}=JSON.parse(readFileSync(root+'cap03.json'));
const metrics={poses:{},props:{},worst:{gap:0,penetration:0,drift:0},units:'rig px'};
const cam=createCamera2D({perspective:0});
for(const [index,spec] of characters.entries())for(const side of ['left','right']){
  const rig=createHandRig3D(spec,index,side),id=spec.id+'_'+side;
  for(const pose of Object.keys(HAND_POSES)){
    const entries=(metrics.poses[pose]??={})[id]={};
    for(let a=-180;a<=180;a+=30){
      const q=new Quaternion().setFromAxisAngle(new V(0,1,0),a*Math.PI/180);
      const solved=solveHandRig3D(rig,{pose,wristPos:new V(),elbowPos:new V(0,-52,0),palmHint:new V(0,0,1).applyQuaternion(q)},cam);
      const points=Object.values(solved.fingers).flatMap(f=>f.jointsProj);
      const xs=points.map(v=>v.x),ys=points.map(v=>v.y);
      entries[a]={width:+(Math.max(...xs)-Math.min(...xs)).toFixed(3),height:+(Math.max(...ys)-Math.min(...ys)).toFixed(3),boneError:solved.telemetry.maxBoneLenError};
      assert.ok(points.every(v=>Number.isFinite(v.x+v.y+v.z)));
    }
  }
  for(const type of Object.keys(activeDigits)){
    const output=(metrics.props[type]??={})[id]={};
    let zero;
    for(const a of [0,30,60,90,120,150,180,-30,-60,-90,-120,-150,-180]){
      const q=new Quaternion().setFromAxisAngle(new V(0,1,0),a*Math.PI/180);
      const solid=buildPropSolid3D(type,new V(),q);
      const s=solveHandRig3D(rig,{pose:type,propSolid:solid},cam);
      zero??=s;
      const details={};
      for(const [name,f] of Object.entries(s.fingers)){
        const t=s.telemetry.tips[name];
        const drift=f.jointsLocal[3].distanceTo(zero.fingers[name].jointsLocal[3]);
        const gap=propSignedDistance(f.jointsWorld[3],solid)-f.radii[3];
        if(t.active)metrics.worst.gap=Math.max(metrics.worst.gap,Math.abs(gap));
        metrics.worst.drift=Math.max(metrics.worst.drift,drift);
        metrics.worst.penetration=Math.max(metrics.worst.penetration,...t.segmentGaps.map(x=>-x));
        details[name]={active:t.active,gap:+gap.toFixed(4),minSegmentGaps:t.segmentGaps.map(x=>+x.toFixed(4))};
      }
      metrics.worst.penetration=Math.max(metrics.worst.penetration,-s.telemetry.palmGap);
      output[a]={...details,palmGap:s.telemetry.palmGap};
    }
  }
}
console.log(metrics.worst);
writeFileSync(root+'hand-rig-metrics-contact.json',JSON.stringify(metrics));
assert.ok(metrics.worst.gap<.5);
assert.ok(metrics.worst.penetration<.10);
assert.ok(metrics.worst.drift<.01);
