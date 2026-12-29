import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createBodyRig3D,solveBodyRig3D,ankleForSole} from '../src/animation-lab/rig3d/body-rig.js';
const cast=JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json',import.meta.url),'utf8')).characters;
test('neck is always occluded by its own head across cast, extreme pitch and yaw',()=>{
 let count=0;for(const [i,spec] of cast.entries()){
 const rig=createBodyRig3D(spec,i),s=rig.skel,g=ankleForSole(s,0);
 for(const yaw of [-Math.PI,-2.4,-Math.PI/2,-.8,0,.8,Math.PI/2,2.4,Math.PI])for(const pitch of [-.9,-.45,0,.45,.9])for(const lean of [-.55,.55]){
 const pose=solveBodyRig3D(rig,{baseV2:true,anatomy:{dt:1/24},bodyYaw:yaw,headYaw:yaw*.22,headPitch:pitch,chestLeanZ:lean,leftFootTarget:[-s.footSpread,g.lift,0],rightFootTarget:[s.footSpread,g.lift,0]},{});
 const order=pose.telemetry.fragmentOrder;
 assert.ok(order.indexOf('neck')<order.indexOf('head'),spec.id+' '+yaw+' '+pitch+' '+lean);
 count++;
 }}assert.ok(count>=630);
});
