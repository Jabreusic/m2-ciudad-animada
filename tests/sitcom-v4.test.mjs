import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {insertIntro,nextChapter,readVoiceZip} from '../src/series.js';
import {validateProject,buildCapabilitiesManifest} from '../src/schema.js';
import {packVoiceTimeline} from '../src/voice-engine.js';
import {exportSrt} from '../src/export.js';
const read=name=>JSON.parse(fs.readFileSync(new URL('../'+name,import.meta.url)));
const [demo,episode]=buildCapabilitiesManifest().sitcom.examples.map(read);
const p=normalize(demo),at=t=>direction(p,t);

test('Astra: timed messages, notification, read and wordless reaction',()=>{
 assert.deepEqual(validateProject(demo).warnings,[
  'Continuidad: escena #13 mueve a Joan 0.50 m entre planos del mismo escenario. Escribe recorrido o corte narrativo intencional.',
  'Continuidad: escena #13 mueve a Japosai 3.30 m entre planos del mismo escenario. Escribe recorrido o corte narrativo intencional.',
  'Continuidad: escena #14 mueve a Joan 1.00 m entre planos del mismo escenario. Escribe recorrido o corte narrativo intencional.'
 ]);
 assert.equal(at(1).actors[0].action,'typePhone');
 assert.equal(at(2.6).screen.messages.length,1);
 assert.equal(at(4).screen.messages.length,2);
 assert.equal(at(6.6).screen.text,at(4).screen.messages[1].text);
 assert.equal(at(6.6).actors[1].action,'searchPocket');
 assert.equal(at(8).actors[1].prop,'phone');
 assert.equal(at(9.5).activeText,'');
 assert.equal(at(9.5).actors[1].expression,'shock');
 assert.deepEqual([28.5,30,32].map(t=>at(t).screen.type),['call','post','tv']);
 assert.equal(at(2.6).screen.messages.length,1);
});

test('Astra: moving dialogue, serving, sitting and the register drawer',()=>{
 assert.ok(at(11).actors[1].walking&&at(11).actors[1].speaking);
 assert.ok(at(13.6).actors[1].speaking);
 assert.equal(at(13.6).actors[2].action,'serveFood');
 assert.equal(at(13.6).actors[2].prop,'plate');
 assert.equal(at(15.6).worldState.objects.get('cena').owner,-1);
 assert.equal(at(15.6).worldState.objects.get('cena').y,.92);
 for(const i of [1,2])assert.equal(at(15.6).actors[i].action,'sit');
 for(const t of [13,15,16,16.8]){
  for(const i of [1,2]){
   const a=at(t-.001).actors[i],b=at(t).actors[i];
   assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.02);
  }
 }
 assert.ok(at(19.2).worldState.objects.get('caja').opening>0);
});
test('Astra: playing while talking, independent gaze and staggered listeners',()=>{
 const a=at(21).actors[3];
 assert.equal(a.action,'playGuitar');assert.ok(a.speaking&&a.directedLook);
 const frame=at(26);
 assert.equal(frame.activeSpeaker,1);
 const gestures=frame.actors.slice(2).map(a=>a.upperAction);
 assert.ok(gestures.every(Boolean));assert.equal(new Set(gestures).size,2);
 assert.ok(exportSrt(p).includes('00:00:25,400 --> 00:00:27,400\nJoan: ¡Estoy en el grupo!'));
});
test('Carry positions, clothes, pockets and room into next chapter',()=>{
 const project=normalize({...demo,objects:[{id:'tel',type:'phone',owner:0,state:'stored'}],
  events:[{type:'changeOutfit',actor:0,at:1,color:'#004477'}],
  captions:[{start:0,end:2,world:'casaCiwaInt',blocking:[{manual:true,x:0,z:0,endX:-3,endZ:1}]},
    {start:2,end:4,world:'casaCiwaInt'}]});
 const previous=direction(project,3).actors[0];
 assert.equal(previous.x,-3);
 const next=nextChapter(project);
 const s=direction(next,0);
 assert.equal(s.set.world,'casaCiwaInt');assert.equal(s.actors[0].x,previous.x);
 assert.equal(next.characters[0].color,'#004477');assert.equal(next.objects[0].state,'stored');
 assert.equal(next.objects[0].owner,0);
});
test('Pack 78 lines, insert intro only once, keep laughter on its beat',async()=>{
 const first=insertIntro(normalize(episode));
 assert.deepEqual(insertIntro(first),first);
 const map=new Map(episode.captions.map(q=>[q.id,3.6]));
 const packed=packVoiceTimeline(first,map);
 assert.equal(map.size,78);assert.equal(packed.duration,300);
 assert.equal(packed.captions[1].id,'m2_intro');
 const q=packed.captions.find(q=>q.id==='voz06');
 assert.ok(Math.abs(packed.events[0].start-q.start-3.04)<.001);
 await assert.rejects(readVoiceZip(new Blob(['bad']),new Set()),/ZIP/);
});
