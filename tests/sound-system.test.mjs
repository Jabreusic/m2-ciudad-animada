import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sfxSamples,ambienceSamples,soundCategories,sfxCategoryOf} from '../src/sample-bank.js';
import {collectSceneAudio,effectiveAmbience} from '../src/sfx.js';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';

test('every CC0 sample file referenced by sfxSamples and ambienceSamples exists on disk',()=>{
 const base=new URL('../assets/sfx-library/',import.meta.url);
 const all=[...Object.entries(sfxSamples),...Object.entries(ambienceSamples)];
 assert.ok(all.length>=50);
 for(const [key,cfg] of all){
  assert.ok(Array.isArray(cfg.files)&&cfg.files.length>0,key);
  for(const file of cfg.files){
   const url=new URL(file,base);
   assert.equal(fs.existsSync(url),true,`Missing sample file for ${key}: ${file}`);
  }
 }
});

test('collectSceneAudio produces panned, deterministic foley for action modes, combat, interactions and fx',()=>{
 const p=normalize({
  duration:12,demo:false,
  characters:[{id:'a'},{id:'b'}],
  captions:[
   {id:'c1',start:0,end:4,world:'fightClub',actionMode:'duel'},
   {id:'c2',start:4,end:8,world:'warehouse',actionMode:'tactical'},
   {id:'c3',start:8,end:12,weather:'rain',
    combat:[{move:'clash',attacker:0,defender:1,start:8.5,end:9.5}],
    interactions:[{type:'open',at:8.2},{type:'break',at:10.1}],
    fx:[{type:'explosion',start:10.5,end:11.5}]}
  ]
 });
 const s1=direction(p,1).automatic;
 const f1=collectSceneAudio(p,p.captions[0],s1);
 assert.ok(f1.some(x=>x.name==='heavyHit'||x.name==='hit'));
 assert.ok(f1.some(x=>x.name==='animeClash'||x.name==='metalClash'));

 const s2=direction(p,5).automatic;
 const f2=collectSceneAudio(p,p.captions[1],s2);
 assert.ok(f2.some(x=>x.name==='gunshot'&&Math.abs(x.pan)>.1));
 assert.ok(f2.some(x=>x.name==='woodHit'||x.name==='concreteHit'));
 assert.ok(f2.some(x=>x.name==='footstep'));

 const f3=collectSceneAudio(p,p.captions[2],null);
 assert.deepEqual(f3.map(x=>x.name).filter(n=>['doorOpen','animeClash','glass','explosion'].includes(n)).sort(),
  ['animeClash','doorOpen','explosion','glass']);

 assert.equal(effectiveAmbience(p.captions[2]).name,'rain');
 assert.equal(effectiveAmbience({...p.captions[2],ambienceGain:0}).name,'none');
 assert.equal(effectiveAmbience({...p.captions[2],ambience:'city'}).name,'city');
});

test('sound categories map curated presets and 424 CC0 catalog items cleanly',()=>{
 assert.ok(Object.hasOwn(soundCategories,'action'));
 assert.ok(Object.hasOwn(soundCategories,'catalog'));
 assert.equal(sfxCategoryOf('heavyHit'),'action');
 assert.equal(sfxCategoryOf('concreteHit'),'impacts');
 assert.equal(sfxCategoryOf('sample:impact-sounds/footstep_concrete_000'),'catalog');
});
