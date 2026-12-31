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
test('200 comedor frames: directed recovery reduces turn peak and preserves planted soles across reverse seek',()=>{
 const p=normalize(structuredClone(fixture));
 const at=t=>sampleContinuity(p,direction(p,t),t,v=>direction(p,v,false,false)).actors.map(a=>({yaw:a.worldYaw,x:a.x,z:a.z,feet:a.worldFeet}));
 const frames=Array.from({length:200},(_,i)=>at(i/24));
 // Measured at 24 fps; the pre-port Chris peak was 15.25 degrees.
 const peak=frames[0].map(()=>0);
 for(let i=1;i<frames.length;i++)for(let k=0;k<frames[i].length;k++){
  const a=frames[i-1][k],b=frames[i][k],d=Math.abs(wrapAngle(b.yaw-a.yaw))*180/Math.PI;
  assert.ok(Number.isFinite(d));peak[k]=Math.max(peak[k],d);
  for(const side of ['left','right']){
   const x=a.feet?.[side],y=b.feet?.[side];
   if(x?.grounded&&y?.grounded&&x.contactId===y.contactId)assert.ok(Math.hypot(y.x-x.x,y.z-x.z,y.y-x.y)<1e-8);
  }
 }
 assert.ok(peak[0]<6.1&&peak[1]<12.6&&peak[2]<.1,JSON.stringify(peak));
 for(let i=frames.length-1;i>=0;i--)assert.deepEqual(at(i/24),frames[i]);
});
