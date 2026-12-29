import test from 'node:test';
import assert from 'node:assert/strict';
import {interactionFacingAt} from '../src/animation-lab/rig3d/interaction-track.js';
const p={characters:[{id:'joan'}],metadata:{m2UnifiedRig:{enabled:true,anatomyVersion:'v1',interactions:[{objectId:'g',keys:[{at:0,x:0,y:1,z:-1},{at:4,x:0,y:1,z:-1}],contacts:[{actor:'joan',hand:'right',start:1,contact:2,release:3,end:4}]}]}}};
const world={objects:new Map([['g',{type:'glass'}]])};
test('turns towards actual target behind actor before contact, then releases gaze',()=>{
 assert.equal(interactionFacingAt(p,0,0,0,0,world),null);
 const anticipation=interactionFacingAt(p,0,1.85,0,0,world);
 assert.ok(anticipation.weight>.95);assert.ok(Math.abs(Math.abs(anticipation.yaw)-Math.PI)<1e-6);
 assert.equal(interactionFacingAt(p,0,4,0,0,world),null);
 const q=structuredClone(p);delete q.metadata.m2UnifiedRig.anatomyVersion;assert.equal(interactionFacingAt(q,0,2,0,0,world),null);
});
