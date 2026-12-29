import test from 'node:test';import assert from 'node:assert/strict';
import {compilePickupApproach} from '../src/animation-lab/rig3d/reach-compiler.js';
import {direction} from '../src/story.js';
const p={schemaVersion:'3.0',title:'Auto reach',duration:8,setting:'laia',crowd:0,traffic:false,characters:[{id:'qa',name:'QA',outfit:'plainTee'}],objects:[{id:'table',type:'table',world:'restauranteComedor',x:0,z:1.5,y:0,scale:1},{id:'g',type:'glass',world:'restauranteComedor',x:1.5,z:1.5,y:1,state:'intact'}],captions:[{id:'qa',start:0,end:8,world:'restauranteComedor',camera:'medium',speaker:-1,text:'',actions:['idle'],angles:['auto'],blocking:[{manual:true,visible:true,x:-2,z:1.5,endX:-2,endZ:1.5}]}]};
test('compiles collision-aware walk and actual pickup only on reachable target',()=>{
 const copy=structuredClone(p),r=compilePickupApproach(p,{actor:'qa',objectId:'g',contact:6});assert.equal(r.ok,true,JSON.stringify(r));assert.deepEqual(p,copy);
 const a=direction(r.project,5.6,false,false).actors[0];assert.ok(Math.hypot(a.x-r.plan.goal.x,a.z-r.plan.goal.z)<.1);
 assert.equal(direction(r.project,5.9,false,false).worldState.objects.get('g').owner,-1);
 assert.equal(direction(r.project,6.1,false,false).worldState.objects.get('g').owner,0);
 const q=structuredClone(p);q.objects[1].y=5;assert.equal(compilePickupApproach(q,{actor:'qa',objectId:'g',contact:6}).ok,false);
});
