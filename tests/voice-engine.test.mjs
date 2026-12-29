import assert from 'node:assert/strict';
import {normalize} from '../src/project.js';
import {validateProject,buildCapabilitiesManifest} from '../src/schema.js';
import {fitVoiceTimeline,voiceLine,voiceSignature,resolveVoiceProfile,localVoiceOrigin} from '../src/voice-engine.js';
import fs from 'node:fs';
const initial=normalize({duration:6,characters:[{id:'a',gender:'male',voice:{profile:'studio-grave'}},{id:'b',gender:'female',voice:{profile:'ref-example',rate:1.1}}],captions:[{id:'x',start:0,end:1,speaker:0,text:'Hola'},{id:'y',start:2,end:4,speaker:1,text:'Rosa',fx:[{type:'bokeh',start:2,end:3}]}],events:[{type:'crowd',id:'e',mode:'watch',start:2,end:3}]});
assert.equal(initial.characters[1].voice.profile,'ref-example');
assert.equal(voiceLine(initial,initial.captions[1]).profile,'ref-example');
assert.equal(voiceLine(initial,{textStyle:'card',text:'Cartel'}),null);
assert.equal(voiceSignature(initial,initial.captions[0]),JSON.stringify(voiceLine(initial,initial.captions[0])));
assert.equal(localVoiceOrigin({protocol:'https:',hostname:'jabreusic.github.io'}),false);
assert.equal(localVoiceOrigin({protocol:'http:',hostname:'127.0.0.1'}),true);
const out=fitVoiceTimeline(initial,new Map([['x',2.84],['y',2.84]]));
assert.equal(out.captions[0].end,3);assert.equal(out.captions[1].start,4);assert.equal(out.captions[1].end,7);
assert.equal(out.events[0].start,4);assert.equal(out.events[0].end,5);assert.equal(out.duration,9);
assert.equal(initial.captions[0].end,1);
assert.throws(()=>fitVoiceTimeline({...initial,duration:300},new Map([['x',5]])),/300/);
assert.deepEqual(JSON.parse(fs.readFileSync(new URL('../capabilities.json',import.meta.url),'utf8')),buildCapabilitiesManifest());
for(const f of fs.readdirSync(new URL('../demos/',import.meta.url)).filter(f=>f.endsWith('.json'))){
 const v=validateProject(JSON.parse(fs.readFileSync(new URL('../demos/'+f,import.meta.url),'utf8')));
 assert.equal(v.ok,true,f);
 // These authored marks intentionally remain warnings rather than being silently rewritten.
 const knownContinuity={'astra-v4.json':3,'capitulo-infierno.json':2,'combate-anime-coreografiado.json':3,'elenco-v3-siluetas.json':1,'sitcom-studio-camera.json':4};
 assert.equal(v.warnings.length,knownContinuity[f]||0,f+': '+v.warnings.join('; '));
 assert.ok(v.warnings.every(w=>w.startsWith('Continuidad:')),f);
}
console.log('OK: perfiles persistentes, firma, localización, extensiones, eventos, límites, demos y manifiesto.');
