import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalize } from '../src/project.js';
import { direction, wrapAngle } from '../src/story.js';
import { sampleContinuity } from '../src/animation-lab/rig3d/continuity.js';
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/directed-short-cue.json',import.meta.url),'utf8'));
test('short directed cues preserve actor facing and planted motion through an adjustment, release and recovery',()=>{
  const p=normalize(structuredClone(fixture));
  const at=t=>sampleContinuity(p,direction(p,t),t,v=>direction(p,v,false,false)).actors.map(a=>({yaw:a.worldYaw,x:a.x,z:a.z,feet:a.worldFeet}));
  const frames=Array.from({length:36},(_,i)=>at((115+i)/24));
  for(let i=1;i<frames.length;i++)for(let k=0;k<frames[i].length;k++){
    const d=Math.abs(wrapAngle(frames[i][k].yaw-frames[i-1][k].yaw));
    assert.ok(Number.isFinite(d)&&d<10*Math.PI/180,`actor ${k}, frame ${i+115}, heading jumped ${d*180/Math.PI} degrees`);
  }
  for(let i=frames.length-1;i>=0;i--)assert.deepEqual(at((115+i)/24),frames[i]);
});
