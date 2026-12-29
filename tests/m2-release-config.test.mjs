import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildCapabilitiesManifest,validateProject} from '../src/schema.js';
import {normalize} from '../src/project.js';
import {parseProjectText} from '../src/project-import.js';
const manifest=JSON.parse(fs.readFileSync(new URL('../capabilities.json',import.meta.url),'utf8'));
const guide=fs.readFileSync(new URL('../GUIA-IA.md',import.meta.url),'utf8');
test('capabilities on disk match the generated manifest and advertise the unified default and experimental Cartoon9',()=>{
 assert.deepEqual(manifest,buildCapabilitiesManifest());
 assert.equal(manifest.m2UnifiedRig.defaultEnabled,true);
 assert.equal(manifest.m2UnifiedRig.status,'experimental');
 assert.equal(manifest.m2UnifiedRig.engine,'m2-unified-rig-v1');assert.equal(manifest.m2UnifiedRig.newActivationPreset.anatomyVersion,'v1');assert.equal(manifest.m2UnifiedRig.newActivationPreset.garmentVersion,'mesh2');assert.ok(manifest.m2UnifiedRig.eligibleProps.includes('plate'));
 for(const key of Object.keys(manifest.m2UnifiedRig.versionFlags))assert.ok(guide.includes(key),key);
});
test('legacy metadata stays unchanged, experimental project retains the configured metadata on import and second normalization',()=>{
 const base={schemaVersion:'3.0',duration:5,title:'QA local',characters:[{id:'qa',name:'QA'}],captions:[{start:0,end:5,speaker:0,text:'Prueba'}]};
 assert.equal(normalize(base).metadata?.m2UnifiedRig,undefined);
 const cfg={enabled:true,engine:'m2-unified-rig-v1',actors:['qa'],baseVersion:'v2',motionVersion:'v3',skinVersion:'v3',wardrobeVersion:'v4',garmentVersion:'mesh1'};
 const raw={...base,metadata:{m2UnifiedRig:cfg}};
 assert.equal(validateProject(raw).ok,true);
 const normalized=normalize(parseProjectText(JSON.stringify(raw)));
 assert.deepEqual(normalized.metadata.m2UnifiedRig,cfg);
 assert.deepEqual(normalize(JSON.parse(JSON.stringify(normalized))).metadata.m2UnifiedRig,cfg);
 assert.equal(normalize({...raw,metadata:{m2UnifiedRig:{...cfg,enabled:false}}}).metadata.m2UnifiedRig.enabled,false);
});
