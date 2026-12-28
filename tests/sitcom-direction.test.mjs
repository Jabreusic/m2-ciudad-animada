import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {validateProject} from '../src/schema.js';
import {chooseConversationShot} from '../src/director.js';
import {packVoiceTimeline} from '../src/voice-engine.js';
import {createDubbing,collectDialogueWindows} from '../src/dubbing.js';

test('sitcom conversation camera alternates shot/reverse-shot, reaction cuts, and wide action resets deterministically',()=>{
 const raw={
  schemaVersion:'3.0',
  title:'Sitcom Cam Test',
  duration:14,
  demo:false,
  characters:[{id:'ana',name:'Ana'},{id:'beto',name:'Beto'}],
  objects:[{id:'door1',type:'door',label:'Puerta',x:2.2,y:0,z:-.5}],
  captions:[
   {id:'c1',start:0,end:4.2,camera:'sitcom',speaker:0,text:'¿Tú volviste a dejar la puerta abierta?'},
   {id:'c2',start:4.2,end:8.0,camera:'sitcom',speaker:1,text:'No fui yo, fue el viento.'},
   {id:'c3',start:8.0,end:12.0,camera:'sitcom',speaker:0,text:'Claro, el viento también se comió el flan.'},
   {id:'c4',start:12.0,end:14.0,camera:'sitcom',speaker:1,text:'Eso sí fui yo.'}
  ],
  events:[
   // Simultaneous action during c3: Beto walks to door1 and opens it
   {id:'walk1',type:'actorLayer',actor:1,cue:'c3',atPercent:.25,duration:1.5,moveTo:[2.0,-.2]},
   {id:'open1',type:'open',actor:1,objectId:'door1',after:'walk1',delay:0}
  ]
 };

 const v=validateProject(raw);
 assert.equal(v.ok,true);
 assert.deepEqual(v.warnings,[]);

 const proj=normalize(raw);

 // Opening beat of first cue in new set -> wide / twoShotTight establishing beat
 const sOpen=direction(proj,.4);
 const cOpen=chooseConversationShot({project:proj,cue:sOpen.cue,scene:sOpen,t:.4,characters:proj.characters});
 assert.equal(cOpen.shot,'twoShotTight');

 // Mid-line of c1 (Ana on left speaks) -> otsRight framing left speaker
 const sAna=direction(proj,1.8);
 const cAna=chooseConversationShot({project:proj,cue:sAna.cue,scene:sAna,t:1.8,characters:proj.characters});
 assert.equal(cAna.shot,'otsRight');
 assert.equal(cAna.targetActor,0);

 // Closing third of long c1 (u >= 0.64) -> automatic reaction cut to listener Beto + autoReact brow/expression!
 const sReact=direction(proj,3.3);
 const cReact=chooseConversationShot({project:proj,cue:sReact.cue,scene:sReact,t:3.3,characters:proj.characters});
 assert.equal(cReact.shot,'reaction');
 assert.equal(cReact.targetActor,1);
 assert.equal(sReact.actors[1].upperAction,'eyebrowRaise');
 assert.equal(sReact.actors[1].expression,'suspicious');

 // Reverse-shot on c2 (Beto on right speaks) -> otsLeft framing right speaker
 const sBeto=direction(proj,5.2);
 const cBeto=chooseConversationShot({project:proj,cue:sBeto.cue,scene:sBeto,t:5.2,characters:proj.characters});
 assert.equal(cBeto.shot,'otsLeft');
 assert.equal(cBeto.targetActor,1);

 // Simultaneous action during c3: Beto walking to door1 triggers wide/twoShotTight so both are visible
 const sWalk=direction(proj,9.6);
 assert.equal(sWalk.actors[1].walking,true);
 assert.equal(sWalk.actors[0].speaking,true);
 const cWalk=chooseConversationShot({project:proj,cue:sWalk.cue,scene:sWalk,t:9.6,characters:proj.characters});
 assert.equal(cWalk.shot,'twoShotTight');

 // Scrubbing determinism: evaluating backward returns identical shot and actor poses
 assert.deepEqual(chooseConversationShot({project:proj,cue:sReact.cue,scene:direction(proj,3.3),t:3.3,characters:proj.characters}),cReact);
});

test('cue-anchored events and simultaneous moveTo walks survive WAV timeline packing cleanly',()=>{
 const raw={
  schemaVersion:'3.0',
  title:'Anchored Actions',
  duration:14,
  demo:false,
  characters:[{id:'a',voice:{pauseAfter:.15}},{id:'b',voice:{pauseAfter:.2}}],
  objects:[{id:'cup1',type:'cup',x:1.8,y:0,z:-.2}],
  captions:[
   {id:'q1',start:0,end:6,speaker:0,text:'Pásame esa taza mientras te cuento.'},
   {id:'q2',start:6,end:12,speaker:1,text:'Aquí la tienes.'}
  ],
  events:[
   {id:'w1',type:'actorLayer',actor:1,cue:'q1',atPercent:.5,duration:1.2,moveTo:[1.8,-.2]},
   {id:'p1',type:'pickup',actor:1,objectId:'cup1',afterCue:'q1',delay:.1},
   {id:'la1',type:'audio',track:'laughs',sound:'laugh',afterCue:'q2',delay:.05,duration:1.5}
  ]
 };

 const norm=normalize(raw);
 // Before packing: q1 is 0..6 -> w1 starts at 3.0, p1 at 6.1, la1 at 12.05
 assert.equal(norm.events.find(e=>e.id==='w1').start,3);
 assert.equal(norm.events.find(e=>e.id==='p1').at,6.1);
 assert.equal(norm.events.find(e=>e.id==='la1').start,12.05);

 // Idempotence of normalize on cue-anchored events
 assert.deepEqual(normalize(JSON.parse(JSON.stringify(norm))),norm);

 // Pack with real WAVs: q1 -> 2.0 + 0.15 = 2.15s; q2 -> 1.4 + 0.20 = 1.60s
 const packed=packVoiceTimeline(norm,new Map([['q1',2.0],['q2',1.4]]));
 assert.equal(packed.captions[0].end,2.15);
 assert.equal(packed.captions[1].start,2.15);
 assert.equal(packed.captions[1].end,3.75);

 // Cue-anchored events re-resolve accurately to the new cue boundaries!
 const w1=packed.events.find(e=>e.id==='w1');
 const p1=packed.events.find(e=>e.id==='p1');
 const la1=packed.events.find(e=>e.id==='la1');
 assert.ok(Math.abs(w1.start-1.075)<1e-3,`expected w1 at 50% of 2.15s = 1.075, got ${w1.start}`);
 assert.ok(Math.abs(p1.at-2.25)<1e-3,`expected p1 at 2.15 + 0.10 = 2.25, got ${p1.at}`);
 assert.ok(Math.abs(la1.start-3.8)<1e-3,`expected la1 at 3.75 + 0.05 = 3.80, got ${la1.start}`);

 // Verify Beto moves smoothly to [1.8, -0.2] during w1 and stays there after w1 ends
 const normPacked=normalize(packed);
 const mid=direction(normPacked,1.65);
 assert.equal(mid.actors[1].walking,true);
 const arrived=direction(normPacked,2.4);
 assert.ok(Math.abs(arrived.actors[1].x-1.8)<1e-3);
 assert.ok(Math.abs(arrived.actors[1].z-(-0.2))<1e-3);
});

test('interrupt lip-sync uses interrupt clipId + elapsed, subDialogue enables overlap, and loadClipEnvelope works headlessly',()=>{
 const proj=normalize({
  duration:8,
  demo:false,
  characters:[{id:'a'},{id:'b'}],
  captions:[
   {id:'q1',start:0,end:6,speaker:0,text:'Yo solo quería explicar que...',
    subDialogue:[{speaker:1,text:'¡Ajá, seguro!',start:.6,end:1.8}]}
  ],
  events:[
   {id:'int1',type:'interrupt',actor:1,target:0,start:2.5,end:4.2,text:'¡No expliques nada!'}
  ]
 });

 // During subDialogue (t=1.0), BOTH Ana (primary) and Beto (subDialogue) are speaking simultaneously!
 const overlap=direction(proj,1.0);
 assert.equal(overlap.actors[0].speaking,true);
 assert.equal(overlap.actors[1].speaking,true);
 assert.equal(overlap.actors[1].cueText,'¡Ajá, seguro!');
 assert.ok(Math.abs(overlap.actors[1].cueElapsed-.4)<1e-4);

 // During interrupt (t=3.0), activeClipId switches to 'int1' and cueElapsed is 0.5 (not 3.0!)
 const inter=direction(proj,3.0);
 assert.equal(inter.activeSpeaker,1);
 assert.equal(inter.activeClipId,'int1');
 assert.equal(inter.actors[1].clipId,'int1');
 assert.ok(Math.abs(inter.actors[1].cueElapsed-.5)<1e-4);
 assert.equal(inter.actors[0].expression,'shock');

 // Dubbing supports precomputed WAV envelopes (headless render.py --wav-dir) & interrupt clips
 const dub=createDubbing();
 dub.loadClipEnvelope('q1',[.1,.6,.8,.2],2.0,[.05,.06,.04,.2]);
 dub.loadClipEnvelope('int1',[.9,.95,.1],1.5,[.05,.04,.22]);
 const mQ=dub.sampleMouth('q1',.04);
 assert.ok(mQ.open>.5);
 const mInt=dub.sampleMouth('int1',.01);
 assert.equal(mInt.viseme,'O');

 // collectDialogueWindows includes interrupt clips for auto-ducking
 const clipMap=new Map([['q1',{duration:2.0,generated:true}],['int1',{duration:1.5,generated:true}]]);
 const wins=collectDialogueWindows(proj,clipMap,proj.duration);
 assert.equal(wins.length,2);
 assert.deepEqual(wins[0],{start:0,end:2.0});
 assert.deepEqual(wins[1],{start:2.5,end:4.0});
});
