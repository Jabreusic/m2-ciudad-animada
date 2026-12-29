import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sampleCartoonElasticity,canUseCartoonElasticity,deformCartoonRig} from '../src/animation-lab/rig3d/cartoon-elasticity.js';
import {createBodyRig3D} from '../src/animation-lab/rig3d/body-rig.js';
import {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG} from '../src/animation-lab/rig3d/unified-renderer.js';
import {normalize} from '../src/project.js';
const project=JSON.parse(fs.readFileSync(new URL('../demos/ciwa-elasticidad.json',import.meta.url)));
const spec=project.characters[0], lane=project.metadata.m2UnifiedRig.cartoonElasticity, cue=lane.cues[0];
const cfg={...DEFAULT_UNIFIED_RIG_CONFIG,...project.metadata.m2UnifiedRig};
test('elastic envelope has neutral endpoints, bounded extremes and deterministic seek',()=>{
 assert.equal(sampleCartoonElasticity(lane,'joan',cue.start+.4),0);
 assert.equal(sampleCartoonElasticity(lane,'ciwa',cue.start),0);
 assert.equal(sampleCartoonElasticity(lane,'ciwa',cue.start+cue.duration),0);
 const a=Array.from({length:121},(_,i)=>sampleCartoonElasticity(lane,'ciwa',cue.start+cue.duration*i/120));
 assert.ok(Math.min(...a)<=-.19&&Math.max(...a)>=.23);
 assert.ok(a.every(x=>x>=-.200001&&x<=.240001));
});
test('rig deforms torso but keeps limb lengths and head/hand identity',()=>{
 const r=createBodyRig3D(spec,0),s=r.skel,b=deformCartoonRig(r,.24);
 assert.ok(Math.abs(b.skel.torsoLen/s.torsoLen-1.24)<1e-8);
 for(const key of ['upperArmLen','lowerArmLen','upperLegLen','lowerLegLen','headScale','hipSpread','footSpread'])assert.equal(b.skel[key],s[key]);
 assert.equal(b.headProxy,r.headProxy);assert.equal(b.handRigL,r.handRigL);
 assert.equal(deformCartoonRig(r,0),r);assert.notEqual(b.skel,r.skel);
});
test('integration passes deterministic solved poses, no length errors and contact guard',()=>{
 const render=createUnifiedActorRenderer(spec,0),p={action:'shock',upperAction:'shock',expression:'shock',relYaw:.18,elapsed:.8,solveOnly:true};
 const when=cue.start+cue.duration*.42;
 const r=render(null,when,p,cfg);
 assert.ok(r.telemetry.cartoonElasticity>.23);
 assert.ok(r.telemetry.maxArmLenError3D<1e-6&&r.telemetry.maxLegLenError3D<1e-6);
 assert.deepEqual(render(null,when,p,cfg).telemetry,r.telemetry);
 assert.equal(render(null,when,{...p,prop:'phone'},cfg).telemetry.cartoonElasticity,0);
 assert.equal(render(null,when,p,{...cfg,cartoonElasticity:undefined}).telemetry.cartoonElasticity,0);
 assert.ok(!canUseCartoonElasticity('shock','shock',{rigContacts:[{}]}));
 assert.deepEqual(normalize(project).metadata.m2UnifiedRig.cartoonElasticity,lane);
});
