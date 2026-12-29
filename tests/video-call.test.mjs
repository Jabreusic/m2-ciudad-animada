import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {screenSpec,videoCallLayout} from '../src/sitcom.js';
import {validateProject,buildCapabilitiesManifest} from '../src/schema.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const raw=JSON.parse(fs.readFileSync(new URL('../demos/video-call.json',import.meta.url),'utf8'));
const p=normalize(raw);
test('Videollamada: estado, actores por ID y reloj continuo determinista',()=>{
 const result=validateProject(raw);assert.equal(result.ok,true);assert.deepEqual(result.warnings,[]);
 assert.ok(buildCapabilitiesManifest().sitcom.screenTypes.includes('videoCall'));
 assert.equal(direction(p,1).screen.callElapsed,0);
 assert.equal(direction(p,3).screen.callElapsed,1);
 assert.equal(direction(p,8).screen.callElapsed,6);
 assert.equal(direction(p,11).screen.callElapsed,9);
 let final=direction(p,13).screen;
 assert.equal(final.state,'ended');assert.equal(final.callElapsed,10);
 assert.deepEqual(final.participants.map(x=>x.index),[0,1]);
 assert.equal(final.viewerIndex,0);assert.equal(final.participants[1].camera,false);assert.equal(final.participants[1].muted,true);
 assert.equal(direction(p,4).screen.callElapsed,2);
 const round=normalize(p);
 assert.deepEqual(round.captions[2].screen,p.captions[2].screen);
 assert.equal(screenSpec({type:'videoCall',participants:[0,'chris'],active:0}).active,0);
 assert.equal(screenSpec({type:'videoCall',participants:[0,'chris']}).participants[0].actor,0);
});
test('Videollamada: valida dos participantes, no duplica y permite avatar sin cámara',()=>{
 const copy=structuredClone(raw);copy.captions[0].screen.participants=['chris','chris'];
 assert.ok(validateProject(copy).warnings.some(x=>x.includes('participantes distintos')));
 copy.captions[0].screen.participants=[{actor:'japosai'},{name:'Invitado',camera:false}];
 assert.deepEqual(validateProject(copy).warnings,[]);
 copy.captions[0].screen.participants=['japosai'];
 assert.ok(validateProject(copy).warnings.some(x=>x.includes('dos participantes')));
 copy.captions[0].screen.participants=['japosai','chris'];copy.captions[0].screen.state='fake';
 assert.ok(validateProject(copy).warnings.some(x=>x.includes('Estado de videollamada')));
});
test('Videollamada: reserva dinámica de subtítulos en ambos formatos',()=>{
 for(const [w,h] of [[1080,1920],[1920,1080],[432,768]])for(const n of [0,1,2,4,6]){
  const l=videoCallLayout(w,h,n);
  assert.ok(l.x>=0&&l.y>=0&&l.scale>0);
  assert.ok(l.x+l.W*l.scale<=w);
  assert.ok(l.y+l.H*l.scale<=h-l.reserve+.01);
 }
});
test('Videollamada real en editor: rostro dibujado, cámara apagada, timeline y export canvas', {timeout:110000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const r=await evalJS(`(async()=>{const project=${JSON.stringify(raw)};M2.setProject(project);M2.resize(1080,1920);
  const {renderCallPortrait}=await import('/src/video-call-portrait.js');const frames=[];const portraits=[];
  for(const t of [1,3.25,8,11,13]){
   M2.renderAt(t);
   const sc=M2.engine.sceneState;
   if(t===3.25||t===8){const cv=document.createElement('canvas');cv.width=420;cv.height=400;const g=cv.getContext('2d');for(const x of sc.screen.participants){g.clearRect(0,0,420,400);const ok=renderCallPortrait(g,x,{x:0,y:0,w:420,h:400},{active:x.index===sc.activeSpeaker,context:{characters:M2.engine.config.characters,sceneState:sc,unifiedRig:M2.engine.config.metadata.m2UnifiedRig,time:t},elapsed:sc.screen.callElapsed});const d=g.getImageData(0,0,420,400).data;let alpha=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)alpha++;portraits.push({name:x.name,ok,alpha,active:x.index===sc.activeSpeaker});}}
   frames.push({t,state:sc.screen.state,active:sc.activeSpeaker,elapsed:sc.screen.callElapsed,visible:sc.actors.map(x=>x.visible),png:M2.engine.canvas.toDataURL('image/png').split(',')[1]});
  }
  M2.resize(1920,1080);M2.renderAt(8);
  frames.push({t:'landscape',png:M2.engine.canvas.toDataURL('image/png').split(',')[1]});
  return {frames,portraits,normalized:M2.engine.config.captions[2].screen};
  })()`);
  assert.deepEqual(r.frames.slice(0,5).map(x=>x.state),['ringing','connected','connected','connected','ended']);
  assert.deepEqual(r.frames.slice(0,5).map(x=>x.active),[-1,1,0,0,-1]);
  for(const p of r.portraits){assert.ok(p.ok,p.name);assert.ok(p.alpha>18000,p.name+' must render a real character crop');}
  assert.deepEqual(pageErrors,[]);
  assert.equal(r.normalized.type,'videoCall');assert.equal(r.normalized.participants.length,2);
  if(process.env.M2_SAVE_VIDEO_CALL==='1'){
   const dir=path.join(process.env.USERPROFILE,'Downloads','M2-VideoCall-QA');fs.mkdirSync(dir,{recursive:true});
   for(const f of r.frames)fs.writeFileSync(path.join(dir,'video-call-'+f.t+'.png'),Buffer.from(f.png,'base64'));
   fs.writeFileSync(path.join(dir,'qa.json'),JSON.stringify({frames:r.frames.map(({png,...f})=>f),portraits:r.portraits,pageErrors},null,2));
  }
 },{page:'index',probe:'!!window.M2?.ready',timeout:110000,webgl:true});
});
