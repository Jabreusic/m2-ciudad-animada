import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize,getAudioMix} from '../src/project.js';
import {validateProject} from '../src/schema.js';
import {analyzePacing,formatPacingReport} from '../src/pacing.js';
import {packVoiceTimeline,parseWavDuration,resolveCuePause} from '../src/voice-engine.js';
import {collectDialogueWindows,applyAutoDucking,computeTrackGainAt} from '../src/dubbing.js';
import {collectSceneAudio} from '../src/sfx.js';

function makePcm16Wav(seconds,sampleRate=24000,channels=1){
 const dataSize=Math.round(seconds*sampleRate)*channels*2;
 const buf=new ArrayBuffer(44+dataSize);
 const view=new DataView(buf);
 const str=(o,s)=>{for(let i=0;i<s.length;i++)view.setUint8(o+i,s.charCodeAt(i));};
 str(0,'RIFF');view.setUint32(4,36+dataSize,true);str(8,'WAVE');
 str(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);
 view.setUint16(22,channels,true);view.setUint32(24,sampleRate,true);
 view.setUint32(28,sampleRate*channels*2,true);view.setUint16(32,channels*2,true);view.setUint16(34,16,true);
 str(36,'data');view.setUint32(40,dataSize,true);
 return new Uint8Array(buf);
}

test('parseWavDuration reads exact duration from RIFF/WAVE PCM16 buffers',()=>{
 const wav=makePcm16Wav(2.375,24000,1);
 assert.ok(Math.abs(parseWavDuration(wav)-2.375)<1e-4);
 assert.throws(()=>parseWavDuration(new Uint8Array(10)),/corto/);
});

test('packVoiceTimeline rebuilds timeline from real WAVs with per-character and per-scene pauses',()=>{
 const raw={
  schemaVersion:'3.0',
  title:'Sitcom Pack Test',
  duration:24,
  demo:false,
  characters:[
   {id:'fast',name:'Rápido',voice:{pauseAfter:.08}},
   {id:'dry',name:'Seco',voice:{pauseAfter:.45}}
  ],
  captions:[
   {id:'c1',start:0,end:6,speaker:0,text:'¡Llegué tarde!'},
   {id:'c2',start:8.5,end:15,speaker:1,text:'Eso ya ni es noticia.',pauseAfter:.6},
   {id:'c3',start:15,end:18,speaker:-1,text:'',actions:['right','idle']},
   {id:'c4',start:18,end:20,speaker:0,text:'Bueno, pero traje café.'}
  ],
  events:[
   {id:'r1',type:'reaction',actor:1,start:1.2,end:2.2,expression:'deadpan'},
   {id:'l1',type:'audio',track:'laughs',sound:'laugh',start:14.2,duration:1.6,gain:.9}
  ],
  audioMarkers:[{id:'m1',time:15,label:'corte'}]
 };

 const wavs=new Map([
  ['c1',1.8],  // shrinks from 6s to 1.8 + 0.08 = 1.88s
  ['c2',2.0],  // shrinks from 6.5s to 2.0 + 0.60 (cue override) = 2.60s
  ['c4',2.5]   // stretches from 2s to 2.5 + 0.08 = 2.58s
 ]);

 const packed=packVoiceTimeline(raw,wavs);
 assert.equal(packed.captions[0].start,0);
 assert.equal(packed.captions[0].end,1.88);
 // Unscripted 2.5s gap between c1 and c2 is compacted away
 assert.equal(packed.captions[1].start,1.88);
 assert.equal(packed.captions[1].end,4.48);
 // Silent action scene c3 keeps its 3s authored duration
 assert.equal(packed.captions[2].start,4.48);
 assert.equal(packed.captions[2].end,7.48);
 // c4 stretches to fit 2.5s WAV + 0.08s pause
 assert.equal(packed.captions[3].start,7.48);
 assert.equal(packed.captions[3].end,10.06);
 assert.equal(packed.duration,10.06);

 // Events and markers remap deterministically inside the new duration
 assert.ok(packed.events[0].start>=0&&packed.events[0].end<=packed.captions[0].end);
 assert.ok(packed.events[1].start>=packed.captions[1].start&&packed.events[1].start<=packed.captions[1].end);
 assert.equal(packed.audioMarkers[0].time,4.48);

 // Packed project validates cleanly with zero warnings
 const v=validateProject(packed);
 assert.equal(v.ok,true);
 assert.deepEqual(v.warnings,[]);
});

test('packVoiceTimeline preserves intentional silence/laugh gaps while compacting dead gaps',()=>{
 const raw=normalize({
  duration:14,demo:false,
  characters:[{id:'a'},{id:'b'}],
  captions:[
   {id:'c1',start:0,end:4,speaker:0,text:'Chiste'},
   {id:'c2',start:6.5,end:10,speaker:1,text:'Respuesta'}
  ],
  events:[
   {id:'laugh_gap',type:'audio',track:'laughs',sound:'laugh',start:4.1,end:5.9}
  ]
 });
 const packed=packVoiceTimeline(raw,new Map([['c1',2.0],['c2',1.5]]),{defaultPause:.2});
 // Gap between c1 (0..2.2) and c2 must preserve ~1.9s needed for the laugh event in the gap
 const newGap=packed.captions[1].start-packed.captions[0].end;
 assert.ok(newGap>=1.8&&newGap<=2.0,`expected preserved laugh gap, got ${newGap}`);
 assert.equal(resolveCuePause(raw,raw.captions[0],.18),.18);
});

test('analyzePacing detects dead gaps, voice tails, and voice overruns while respecting movement and laughs',()=>{
 const proj=normalize({
  duration:18,demo:false,
  characters:[{id:'a',name:'Ana'},{id:'b',name:'Beto'}],
  captions:[
   // c1: 5s slot with only 1.5s WAV and static actors -> ~3.5s dead voice tail
   {id:'c1',start:0,end:5,speaker:0,text:'Hola',actions:['idle','idle']},
   // unscripted 2.5s dead gap from 5.0 to 7.5
   // c2: 2s slot with 3.2s WAV -> overrun!
   {id:'c2',start:7.5,end:9.5,speaker:1,text:'Esta frase es mucho más larga que dos segundos.'},
   // c3: 4s slot with 1.5s WAV, but Beto walks + laugh event covers the tail -> NOT dead!
   {id:'c3',start:9.5,end:13.5,speaker:0,text:'Mira cómo sale.',actions:['idle','right']},
   // c4: 4.5s static silent scene -> dead staticBeat
   {id:'c4',start:13.5,end:18,speaker:-1,text:'',actions:['idle','idle']}
  ],
  events:[
   {id:'la1',type:'audio',track:'laughs',sound:'laugh',start:11.0,duration:2.2}
  ]
 });

 const report=analyzePacing(proj,{
  voiceDurations:new Map([['c1',1.5],['c2',3.2],['c3',1.5]])
 });

 assert.equal(report.usedRealWavs,true);
 assert.equal(report.voiceOverruns.length,1);
 assert.equal(report.voiceOverruns[0].cueId,'c2');
 assert.ok(report.deadSpans.some(d=>d.reason==='voiceTail'&&d.cueId==='c1'));
 assert.ok(report.deadSpans.some(d=>d.reason==='gap'));
 assert.ok(report.deadSpans.some(d=>d.reason==='staticBeat'&&d.cueId==='c4'));
 // c3 should NOT appear in deadSpans because walking + laugh track cover the tail
 assert.equal(report.deadSpans.some(d=>d.cueId==='c3'),false);
 assert.ok(report.deadSeconds>=8);
 assert.ok(report.paceScore<60);

 const text=formatPacingReport(report);
 assert.ok(text.includes('Auditoría de ritmo'));
 assert.ok(text.includes('c1'));
 assert.ok(text.includes('c2'));
});

test('independent audio tracks, chained audio events, and automatic dialogue ducking work cleanly',()=>{
 const raw={
  schemaVersion:'3.0',
  title:'Sitcom Mix',
  duration:12,
  demo:false,
  audioMix:{
   autoDuck:true,
   dialogue:{gain:1},
   laughs:{gain:.9,duckTo:.3,duckAttack:.05,duckRelease:.2},
   sfx:{gain:.8,duckTo:.5,duckAttack:.04,duckRelease:.15},
   ambience:{gain:.7,duckTo:.2,duckAttack:.08,duckRelease:.25},
   music:{gain:.6,duckTo:.25,duckAttack:.05,duckRelease:.2}
  },
  characters:[{id:'a'},{id:'b'}],
  captions:[
   {id:'q1',start:0,end:4,speaker:0,text:'Remate uno.',ambience:'city'},
   {id:'q2',start:4,end:8,speaker:1,text:'Remate dos.',sfx:'doorOpen'},
   {id:'q3',start:8,end:12,speaker:-1,text:'',actions:['idle','laugh']}
  ],
  events:[
   {id:'react1',type:'reaction',actor:1,start:2.5,duration:.8,expression:'jawDrop'},
   {id:'risa1',type:'audio',after:'react1',delay:.1,sound:'laugh',duration:2.0,gain:.95,pan:.2},
   {id:'amb1',type:'audio',track:'ambience',sound:'rain',start:6,end:12,gain:.6,duck:false}
  ]
 };

 const v=validateProject(raw);
 assert.equal(v.ok,true);
 assert.deepEqual(v.warnings,[]);

 const proj=normalize(raw);
 const mix=getAudioMix(proj);
 assert.equal(mix.laughs.duckTo,.3);
 assert.equal(mix.ambience.duckTo,.2);

 // Chained audio event resolves `after: react1` + `delay: 0.1` -> start = 3.4, auto-track = 'laughs'
 const risaEv=proj.events.find(e=>e.id==='risa1');
 assert.equal(risaEv.track,'laughs');
 assert.ok(Math.abs(risaEv.start-3.4)<1e-6);

 // collectSceneAudio picks up the timeline audio event for live playback
 const sceneAudio=collectSceneAudio(proj,proj.captions[0],null);
 assert.ok(sceneAudio.some(x=>x.name==='laugh'&&x.track==='laughs'&&x.fromTimeline));

 // Dialogue windows merge nearby clips and drive smooth auto-ducking
 const clips=new Map([
  ['q1',{duration:2.4,generated:true}],
  ['q2',{duration:2.2,generated:true}]
 ]);
 const windows=collectDialogueWindows(proj,clips,proj.duration);
 assert.equal(windows.length,2);
 assert.deepEqual(windows[0],{start:0,end:2.4});
 assert.deepEqual(windows[1],{start:4,end:6.2});

 // Verify AudioParam automation calls
 const ops=[];
 const fakeParam={
  setValueAtTime:(val,t)=>ops.push(['set',+val.toFixed(3),+t.toFixed(3)]),
  linearRampToValueAtTime:(val,t)=>ops.push(['ramp',+val.toFixed(3),+t.toFixed(3)])
 };
 applyAutoDucking(fakeParam,mix.ambience.gain,windows,{
  duckTo:mix.ambience.duckTo,duckAttack:mix.ambience.duckAttack,duckRelease:mix.ambience.duckRelease,duration:proj.duration
 });
 assert.equal(ops[0][0],'set');
 assert.equal(ops[0][1],0.7);
 assert.ok(ops.some(([op,val])=>op==='ramp'&&Math.abs(val-0.14)<1e-3),'ambience must duck to 0.7 * 0.2 = 0.14');

 // Scalar gain matches ducked during dialogue and full volume during silent beat
 const gDuringTalk=computeTrackGainAt(proj,'ambience',1.2,windows);
 const gDuringPause=computeTrackGainAt(proj,'ambience',3.2,windows);
 const gDialogue=computeTrackGainAt(proj,'dialogue',1.2,windows);
 assert.ok(Math.abs(gDuringTalk-0.14)<1e-4);
 assert.ok(Math.abs(gDuringPause-0.7)<1e-4);
 assert.equal(gDialogue,1);
});
