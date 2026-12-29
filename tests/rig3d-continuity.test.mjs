import { test } from 'node:test';
import { Vector3 as V, Quaternion, Euler } from '../vendor/three.module.js';
import { mountHand } from '../src/animation-lab/rig3d/motion-bindings.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handCloud, handClearance, palmPads } from '../src/animation-lab/rig3d/hand-volume.js';
import { exchange } from '../src/animation-lab/rig3d/exchange.js';
import { segmentGaps, propSignedDistance } from '../src/animation-lab/rig3d/hand-rig.js';
import { createBodyRig3D } from '../src/animation-lab/rig3d/body-rig.js';

const { characters } = JSON.parse(readFileSync(new URL('../demos/animation-lab/cap03.json',import.meta.url)));
test('Volante inclinado en movimiento, distancias medidas en el espacio del aro',()=>{
  const wheel={position:new V(-.34,1.03,.27),quaternion:new Quaternion()};
  for(const s of [-1,1])for(let frame=0;frame<72;frame++){
    wheel.quaternion.setFromEuler(new Euler(.38,0,.22*Math.sin(frame*1.4/24)));
    const arm={s,base:new V(-.34+s*.2,1.24,-.09),
      bones:[.34,.31].map(length=>({position:new V(),end:new V(length,0,0)}))};
    const solved=mountHand(characters[5],arm,wheel);
    const inverse=wheel.quaternion.clone().invert();
    for(const {path,r} of solved.fingers){
      for(let j=0;j<3;j++)for(let i=0;i<=16;i++){
        const t=i/16;
        const p=path[j].clone().lerp(path[j+1],t).sub(wheel.position).applyQuaternion(inverse);
        const gap=Math.hypot(Math.hypot(p.x,p.y)-.16,p.z)-.022-r[j]*(1-t)-r[j+1]*t;
        assert.ok(gap>-.0001);
        if(j===2&&i===16)assert.ok(Math.abs(gap)<.0002);
      }
    }
  }
});
for(const degrees of [0,90,-90,180]){
  test('Vaso en movimiento, contacto y relevo a '+degrees+' grados',()=>{
    const actors=[5,6].map(i=>createBodyRig3D(characters[i],i));
    let previous,overlap=0;
    for(let frame=0;frame<144;frame++){
      const {center,pair}=exchange(actors,frame/24,degrees*Math.PI/180);
      if(previous)assert.ok(center.distanceTo(previous)<1.6);
      previous=center;
      const clouds=pair.map(({solved,key,root})=>handCloud(solved.hands[key],root));
      assert.ok(handClearance(...clouds)>1,'colision entre actores '+frame);
      const holding=pair.filter(p=>p.approach===1);
      assert.ok(holding.length>=1);
      if(holding.length===2)overlap++;
      for(const {solved,key,prop,approach} of pair){
        const hand=solved.hands[key];
        palmPads(hand.handRig,(v,r)=>{
          const gap=propSignedDistance(v.applyQuaternion(hand.handQuat).add(hand.wristPos),prop)-r;
          assert.ok(gap>-.1,'palma contra vaso '+frame);
        });
        assert.ok(solved.arms[key].error3D<.01);
        for(const leg of Object.values(solved.legs))assert.ok(leg.groundError3D<.01);
        for(const {jointsWorld:joints,radii} of Object.values(solved.hands[key].fingers)){
          const gaps=segmentGaps({joints,radii},prop);
          assert.ok(Math.min(...gaps)>-.1,'penetración en '+frame+' '+key);
          if(approach===1)assert.ok(Math.abs(propSignedDistance(joints[3],prop)-radii[3])<.1);
        }
      }
    }
    assert.ok(overlap>=14);
  });
}
