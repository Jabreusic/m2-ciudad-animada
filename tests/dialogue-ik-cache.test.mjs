import test from 'node:test';
import assert from 'node:assert/strict';
import {DialogueIKTrack} from '../src/dialogue-ik-cache.js';
test('fixed-frame IK track reconstructs same prefix after seeking',()=>{
 const make=()=>{const track=new DialogueIKTrack(1,5);const sample=(t,ctx)=>{assert.equal(ctx.exact,true);const prev=track.frames.get(ctx.previous)?.[0]??0;track.record(ctx.i,[prev+Math.sin(t)]);};return {track,sample};};
 const a=make(),b=make();
 for(let i=0;i<73;i++){const t=a.track.time(i),ctx=a.track.ensure(t,a.sample);a.sample(t,ctx);}
 const ctx=b.track.ensure(4,b.sample);b.sample(4,ctx);
 assert.deepEqual(a.track.frames,b.track.frames);
 const seek=b.track.ensure(1.5,b.sample);assert.deepEqual(b.track.frames.get(seek.previous),a.track.frames.get(seek.previous));
 const fractional=b.track.context(2.01);assert.equal(fractional.exact,false);assert.ok(fractional.dt>0&&fractional.dt<1/24);
});
