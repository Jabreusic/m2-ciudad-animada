import test from 'node:test';import assert from 'node:assert/strict';
import {planObjectApproach,sampleObjectApproach} from '../src/animation-lab/rig3d/reach-planner.js';
test('plans around furniture and ends looking at the reachable prop',()=>{
 const table={id:'table',x:0,z:0,w:.55,d:.55,c:1,s:0,top:1.0,base:0};
 const p=planObjectApproach({from:{x:-2,z:0},target:{x:1.3,z:0,y:1.1},solids:[table],seconds:6});
 assert.equal(p.ok,true);assert.ok(p.routeLength>2);
 for(let i=0;i<=100;i++){const a=sampleObjectApproach(p,i/100);assert.ok(Math.abs(a.x)>=table.w+.33-.002||Math.abs(a.z)>=table.d+.33-.002);}
 const e=sampleObjectApproach(p,1);assert.ok(Math.abs(Math.atan2(Math.sin(e.yaw-p.yaw),Math.cos(e.yaw-p.yaw)))<1e-8);assert.ok(Math.hypot(e.x-1.3,e.z)<.61);
 assert.deepEqual(sampleObjectApproach(p,.45),sampleObjectApproach(p,.45));
});
test('unreachable heights and impossible time do not fabricate contact',()=>{
 const a={from:{x:0,z:0},target:{x:1,z:0,y:3},seconds:4};assert.equal(planObjectApproach(a).reason,'height');
 assert.equal(planObjectApproach({...a,target:{x:5,z:0,y:.8},seconds:.1}).ok,false);
 assert.equal(planObjectApproach({...a,target:{x:1,z:0,y:.2}}).heightMode,'crouch');
});
