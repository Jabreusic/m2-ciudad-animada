import test from 'node:test';
import assert from 'node:assert/strict';
import {motorcycleMountWorld,motorcycleContactLayout,createVehicleMesh} from '../src/vehicles.js';
import {createCamera2D} from '../src/animation-lab/rig3d/camera.js';
import {Vector3} from '../vendor/three.module.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';

test('motorcycle anchors follow physical body transform, both footrests and rider roles',()=>{
 const v={type:'motorcycle',color:'#ad2d24',x:2,z:-3,yaw:1.3,tilt:.06,pitch:-.04,speed:1.1,engineOn:true,visible:true};
 const t=1.25,model=createVehicleMesh(v);model.update(v,t);model.group.updateMatrixWorld(true);
 const body=model.group.children[0],l=motorcycleContactLayout;
 for(let i=0;i<2;i++){
  const m=motorcycleMountWorld(v,i,t);
  const actual=(x,y,z)=>body.localToWorld(new Vector3(x,y,z)).toArray();
  const close=(a,b)=>assert.ok(Math.hypot(...a.map((x,j)=>x-b[j]))<1e-8);
  close(m.seat,actual(0,l.saddleY,l.seatZ[i]));
  close(m.feet[0],actual(-l.pegX[i],l.pegY[i],l.pegZ[i]));
  close(m.feet[1],actual(l.pegX[i],l.pegY[i],l.pegZ[i]));
  assert.equal(m.grips.length,i===0?2:0);
  if(!i)close(m.grips[0],actual(-l.gripX,l.gripY,l.gripZ));
 }
});
test('motorcycle projection uses perspective and camera-space depth',()=>{
 const cam=createCamera2D({mountProjection:{origin:[0,0,-5],axes:[[1,0,0],[0,1,0],[0,0,1]],unit:.01}});
 const far=cam.project({x:20,y:10,z:-50}),near=cam.project({x:20,y:10,z:50});
 assert.ok(near.x>far.x&&near.y<far.y&&near.z>far.z);
});

test('actual motor renders two mounted characters, foot and driver wrist anchors, front and side views',{timeout:180000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const rows=await evalJS('(async()=>{ const cast=(await(await fetch("/demos/animation-lab/cap03.json")).json()).characters;const rows=[];for(const [i,yaw] of [0,1.2,Math.PI,-Math.PI/2].entries()){const actors=[cast[0],cast[1]];const p={schemaVersion:"3.0",title:"Moto QA",duration:6,demo:false,setting:"laia",place:10,characters:actors,vehicles:[{id:"moto",type:"motorcycle",driver:actors[0].id,passengers:[actors[1].id],x:0,z:1.4,yaw,lights:false}],events:[{type:"vehicleMove",vehicleId:"moto",at:1,end:5,x:0,z:1.4,endX:1,endZ:1.4,yaw}],captions:[{start:0,end:6,zone:10,space:"outside",camera:"wide",speaker:-1,text:"",actions:["ride","ride"],angles:["front","back"],crowdOn:false,trafficOn:false}]};M2.setProject(p);M2.resize(960,540);for(const t of [.4,2.1,3.7]){M2.renderAt(t);rows.push(M2.engine.actors.map(a=>({mount:a.unifiedReport?.telemetry?.motorcycleMount,depth:a.sprite.material.customProgramCacheKey(),used:a.unifiedReport?.used})));}}return rows;})()');
  assert.equal(rows.length,12);
  for(const pair of rows){assert.equal(pair.length,2);for(const [i,x] of pair.entries()){assert.ok(x.used&&x.mount,JSON.stringify(x));assert.equal(x.mount.driver,i===0);assert.equal(Object.keys(x.mount.grips).length,i===0?2:0);assert.equal(x.depth,'motorcycle-lower-depth-v1');for(const e of [...Object.values(x.mount.feet),...Object.values(x.mount.grips)])assert.ok(Number.isFinite(e)&&e<15,JSON.stringify(x));}}
  assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',timeout:180000,webgl:true});
});
