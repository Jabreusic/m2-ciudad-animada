import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {inspectProject,inspectProjectText,acceptsProject,formatProjectPreflight} from '../src/project-preflight.js';
const sample=JSON.parse(fs.readFileSync(new URL('../demos/guia-30.json',import.meta.url)));
test('current guide and legacy guide both validate without destructive adjustments',()=>{
 for(const v of ['3.0','2.1']){const p={...sample,schemaVersion:v},r=inspectProject(p);assert.equal(r.ok,true);assert.deepEqual(r.errors,[]);assert.deepEqual(r.warnings,[]);assert.deepEqual(r.adjustments,[]);assert.ok(acceptsProject(r,true));}
});
test('syntax, missing structure and invalid time always block',()=>{
 for(const raw of ['{invalid','{}',JSON.stringify({duration:5,characters:[null],captions:[{start:4,end:2}]}),JSON.stringify({duration:5,characters:[{}],captions:[{start:6,end:7}]})]){
 const {report}=inspectProjectText(raw);assert.equal(report.ok,false);assert.ok(report.errors.length);assert.equal(acceptsProject(report),false);}
});
test('warnings and normalization paths are complete, non-mutating and strict is optional',()=>{
 const p=structuredClone(sample);p.setting='unknown';p.captions[0].camera='fakeCamera';p.captions[0].actions=['invented','idle'];p.characters[0].size=99;p.captions[1].text='x'.repeat(330);
 const copy=structuredClone(p),r=inspectProject(p);assert.deepEqual(p,copy);assert.ok(r.ok);assert.ok(r.warnings.some(x=>x.includes('fakeCamera')));assert.ok(r.warnings.some(x=>x.includes('invented')));assert.ok(r.adjustments.some(x=>x.startsWith('setting:')));assert.ok(r.adjustments.some(x=>x.startsWith('characters[0].size:')));assert.ok(r.adjustments.some(x=>x.startsWith('captions[1].text:')));assert.equal(acceptsProject(r),true);assert.equal(acceptsProject(r,true),false);assert.match(formatProjectPreflight(r),/fakeCamera/);assert.match(formatProjectPreflight(r),/invented/);
});
test('invalid experimental cue and unknown schema are visible',()=>{
 const p=structuredClone(sample);p.schemaVersion='99';p.metadata={m2UnifiedRig:{cartoonElasticity:{cues:[{actor:'unknown',start:-1,duration:12,strength:9}]}}};
 const r=inspectProject(p);assert.ok(r.warnings.length>=4);assert.equal(acceptsProject(r,true),false);
});
