import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalize} from '../src/project.js';
import {direction,actions,expressions,cameras} from '../src/story.js';
import {validateProject,buildCapabilitiesManifest} from '../src/schema.js';
import {
 computeSkeleton,normalizeAnatomy,normalizeFace,normalizeHairConfig,
 resolveHairLayers,sampleTextViseme,v3CastPresets,getActorWorldScale
} from '../src/character-v3.js';
import {buildHeadMetrics} from '../src/character-face.js';
import {eyeMotion,mouthMotion} from '../src/face-motion.js';

const loadDemo=f=>JSON.parse(fs.readFileSync(new URL('../demos/'+f,import.meta.url),'utf8'));

test('V3 test cast (Japosai, Ciwa, Chris, El Diablo) have measurably distinct silhouettes without colors or outfits',()=>{
 const j=computeSkeleton(v3CastPresets.japosai,0);
 const c=computeSkeleton(v3CastPresets.ciwa,1);
 const ch=computeSkeleton(v3CastPresets.chris,2);
 const d=computeSkeleton(v3CastPresets.diablo,3);

 // Height separation: Ciwa (short) < Japosai < Diablo < Chris (tall)
 assert.ok(c.worldScale < j.worldScale - 0.18,'Ciwa must be markedly shorter than Japosai');
 assert.ok(ch.worldScale > j.worldScale + 0.20,'Chris must be markedly taller than Japosai');
 assert.ok(ch.legSpan > c.legSpan + 55,'Chris must have substantially longer legs than Ciwa');

 // Obese Japosai: huge real belly in front AND profile + thick short neck + papada
 assert.ok(j.bellyHalf > ch.bellyHalf * 1.45,'Japosai belly width must dwarf lean Chris');
 assert.ok(j.bellyFront > 45,'Japosai must have real forward protruding belly in profile');
 assert.ok(ch.bellyFront < 5 && d.bellyFront < 5,'Chris and Diablo must stay lean in profile');
 assert.ok(j.neckLength < ch.neckLength * 0.65,'Japosai must have a shorter thicker neck');
 assert.ok(j.face.doubleChin >= 0.75,'Japosai must have prominent papada');

 // El Diablo: sharp V-taper + devil tail + horns + pointed ears
 assert.ok(d.shoulderHalf / d.waistHalf > 1.6,'El Diablo must have dramatic muscular V-taper');
 assert.equal(d.anatomy.tail,'devil');
 assert.equal(v3CastPresets.diablo.headwear,'horns');
 assert.equal(d.face.earShape,'pointed');

 // Head silhouettes differ measurably
 const hj=buildHeadMetrics(j.face,j);
 const hch=buildHeadMetrics(ch.face,ch);
 const hd=buildHeadMetrics(d.face,d);
 assert.ok(hj.jawHalf > hd.jawHalf * 1.3,'Japosai jaw must be much wider than El Diablo');
 assert.ok(hch.botY - hch.topY > (hj.botY - hj.topY) * 1.05,'Chris head must be more elongated than Japosai');
});

test('Cara Demo likeness preset normalizes cleanly and retains all facial & 3-layer hair parameters',()=>{
 const raw=loadDemo('cara-demo-parecido.json');
 const report=validateProject(raw);
 assert.equal(report.ok,true);
 assert.deepEqual(report.warnings,[]);

 const norm=normalize(raw);
 const char=norm.characters[0];
 assert.equal(char.face.headShape,'pear');
 assert.equal(char.face.eyeShape,'hooded');
 assert.equal(char.face.noseShape,'broad');
 assert.equal(char.face.lipShape,'full');
 assert.ok(char.face.doubleChin > 0.6);
 assert.ok(char.face.eyeBags > 0.4);
 assert.equal(char.facialHair,'vanDyke');

 const layers=resolveHairLayers(char.style,char.hairConfig);
 assert.equal(layers.front,'curlyTop');
 assert.equal(layers.sides,'taperFade');
 assert.equal(layers.back,'taper');
 assert.equal(layers.hairline,'rounded');
});

test('narrative events (reaction, interrupt, silence, cameraCut) work deterministically across scrubbing',()=>{
 const raw=loadDemo('elenco-v3-siluetas.json');
 const report=validateProject(raw);
 assert.equal(report.ok,true);
 assert.deepEqual(report.warnings,['Continuidad: escena #2 mueve a Japosai 0.30 m entre planos del mismo escenario. Escribe recorrido o corte narrativo intencional.']);

 const proj=normalize(raw);
 // Mid-scene cameraCut on Japosai
 const fCut=direction(proj,5.0);
 assert.equal(fCut.narrative.cameraCut?.camera,'faceDetail');
 assert.equal(fCut.narrative.cameraCut?.actor,0);

 // Interruption by Ciwa overrides activeSpeaker and text, and shocks Japosai
 const fInt=direction(proj,7.5);
 assert.equal(fInt.activeSpeaker,1);
 assert.ok(fInt.activeText.includes('barriga'));
 assert.equal(fInt.actors[1].speaking,true);
 assert.equal(fInt.actors[0].speaking,false);
 assert.equal(fInt.actors[0].expression,'shock');

 // Chained reactions after interruption fire deterministically
 const fReact=direction(proj,9.8);
 assert.equal(fReact.actors[0].expression,'jawDrop');
 assert.equal(fReact.actors[0].upperAction,'doubleTake');
 assert.equal(fReact.actors[2].expression,'deadpan');
 assert.equal(fReact.actors[2].upperAction,'slowClap');

 // Dramatic silence suspends active speaking and applies sweat emote
 const fSil=direction(proj,12.2);
 assert.equal(fSil.activeSpeaker,-1);
 assert.equal(fSil.activeText,'');
 assert.equal(fSil.actors[0].emote,'sweat');

 // Height-aware gaze: short Ciwa (0.78) looking at tall Chris (1.28) looks UP (negative gazeY)
 const fGaze=direction(proj,2.0);
 const ciwaLookChris=normalize({
  demo:false,duration:6,
  characters:[v3CastPresets.ciwa,v3CastPresets.chris],
  captions:[{start:0,end:6,zone:0,space:'outside',camera:'duo',speaker:1,text:'Hola Ciwa',actions:['idle','talk']}]
 });
 const gFrame=direction(ciwaLookChris,2.0);
 assert.ok(gFrame.actors[0].gazeY < -0.5,'Short Ciwa should look UP toward tall Chris');
 assert.ok(gFrame.actors[1].gazeY > 0.5,'Tall Chris should look DOWN toward short Ciwa');

 // Scrubbing backward produces identical state
 assert.deepEqual(direction(proj,9.8),fReact);
});

test('speaking faces vary by emotion & text visemes rather than identical generic ovals',()=>{
 const angryMouth=mouthMotion({mood:'angry',speaking:true},{mood:'angry',speaking:true},1,0.7,v3CastPresets.diablo.face);
 const happyMouth=mouthMotion({mood:'happy',speaking:true},{mood:'happy',speaking:true},1,0.7,v3CastPresets.japosai.face);
 const deadpanMouth=mouthMotion({mood:'deadpan',speaking:true},{mood:'deadpan',speaking:true},1,0.7,v3CastPresets.chris.face);
 assert.notDeepEqual(angryMouth,happyMouth);
 assert.notDeepEqual(deadpanMouth,happyMouth);

 const vA=sampleTextViseme('Aaaaa',0.2,1,'happy',0);
 const vO=sampleTextViseme('Ooooo',0.2,1,'shock',1);
 const vPause=sampleTextViseme('Hola... mundo',0.45,1,'neutral',0);
 assert.equal(vA.viseme,'A');
 assert.equal(vO.viseme,'O');
 assert.equal(vPause.viseme,'closed');
});

test('backward compatibility: legacy v1/v2 projects normalize without adding unsolicited V3 blocks',()=>{
 const legacy={
  title:'Legacy V1',duration:10,demo:false,
  characters:[{name:'Tito',color:'#f4ac41',cap:true,size:1},{name:'Luna',style:'puffs',size:0.98}],
  captions:[{start:0,end:10,speaker:0,text:'Hola mundo'}]
 };
 const norm=normalize(legacy);
 assert.equal(norm.characters[0].anatomy,undefined);
 assert.equal(norm.characters[0].face,undefined);
 assert.equal(norm.characters[0].hairConfig,undefined);
 assert.equal(getActorWorldScale(norm.characters[0]),1);
 assert.equal(getActorWorldScale(norm.characters[1]),0.98);
 assert.equal(validateProject(legacy).ok,true);
});

test('all V3 actions, expressions, cameras and characterV3 catalogs are registered in capabilities manifest',()=>{
 const cap=buildCapabilitiesManifest();
 for(const a of ['doubleTake','bellyLaugh','faint','interrupt','whisper','flex','dramaticGasp','slowClap','eyebrowRaise']){
  assert.ok(Object.hasOwn(actions,a));
  assert.ok(cap.actions.includes(a));
 }
 for(const e of ['jawDrop','eyePop','deadpan','disgusted','cringe','evilGrin','exhausted','starstruck']){
  assert.ok(Object.hasOwn(expressions,e));
  assert.ok(cap.expressions.includes(e));
 }
 for(const cam of ['reaction','twoShotTight','dialogueCycle','faceDetail','handDetail','silhouetteWide']){
  assert.ok(Object.hasOwn(cameras,cam));
  assert.ok(cap.cameras.includes(cam));
 }
 assert.ok(cap.characterV3.presets.includes('japosai'));
 assert.ok(cap.characterV3.presets.includes('cara_demo'));
});
