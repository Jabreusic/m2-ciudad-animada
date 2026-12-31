import {mountMixer} from './mixer.js';
import {prepareArt} from './art.js';
import {compilePickupApproach} from './animation-lab/rig3d/reach-compiler.js';
import {compileChairApproach} from './animation-lab/rig3d/chair-compiler.js';
import {movableChairs} from './anchors.js';
import {DEFAULT_UNIFIED_RIG_CONFIG,UNIFIED_RIG_ID,resolveEffectiveUnifiedRig} from './animation-lab/rig3d/unified-renderer.js';
import {prepareEpisode,insertIntro,nextChapter} from './series.js';
import {homeEditor} from './home-editor.js';
import {editor} from './editor.js';
import {decodeProjectHash} from './project-import.js';
import {inspectProject,inspectProjectText,acceptsProject,formatProjectPreflight} from './project-preflight.js';
import {exportDeterministic,exportSrt} from './export.js';
import {defaults,normalize,getAudioMix,defaultAudioMix} from './project.js';
import {validateProject,buildCapabilitiesManifest} from './schema.js';
import {evaluateWorldState} from './world-state.js';
import {mountLibraryUI} from './library-ui.js';
import {CityEngine} from './engine.js';
import {zones} from './zones.js';
import {BARRIO_SCALE,EXTRA_SPOTS} from './barrio-3d.js';
import {wrapAngle} from './story.js';
import {prepareLiveSoundMix,playSceneSounds,stopSceneSounds} from './sfx.js';
import {createDubbing} from './dubbing.js';
import {localVoiceOrigin,voiceStatus,voiceLine,voiceSignature,resolveVoiceProfile,generateVoice,registerVoice,releaseVoiceModel,fitVoiceTimeline,packVoiceTimeline} from './voice-engine.js';
import {analyzePacing,formatPacingReport} from './pacing.js';
const $=id=>document.getElementById(id);
const dubbing=createDubbing();
let voiceConnected=false,voiceBusy=false,voiceAbort=null,voicePreview=null,voicePreviewUrl=null;
let project=normalize(defaults),engine,playing=false,preparing=false,playGeneration=0,playEnd=0,startTime=0,current=0,lastSceneIdx=-1,exporting=false,raf=0,audio=null,audioUrl=null,audioContext=null,audioSource=null,mediaDest=null,images=[null,null];
const status=t=>$('status').textContent=t;
const captureSize=()=>{
 const f=$('format').value;
 if(f==='horizontal')return [1920,1080];
 if(f==='square')return [1080,1080];
 if(f==='cinema')return [1920,804];
 return [1080,1920];
};
const previewSize=()=>captureSize().map(x=>Math.round(x/2));
const fields=['idleMode','title','duration','seed','crowd','setting','place','cameraSpeed','shake','powerCut','lightReturn'];
const ui=editor({refresh,seek:t=>{pause();draw(t)},preview:q=>{pause();draw(q.start);play(q.end)},exportScene:q=>exportRange(q.start,q.end),notify:status,dubbing,testNaturalVoice,
 onCastChange(kind,idx){
  if(kind==='add')images.push(null);
  else if(kind==='remove')images.splice(idx,1);
 },
 async image(i,file){
  if(exporting)return;
  let img=null;
  if(file){
   img=new Image();const url=URL.createObjectURL(file);img.src=url;
   try{await img.decode()}catch{status('No se pudo abrir la imagen.');return}finally{URL.revokeObjectURL(url)}
  }
  images[i]=img;engine.setImage(i,img);draw(current);
  status(img?'Imagen estática vinculada.':'Animación restaurada.');
 }
});
const homePanel=homeEditor({
 project:()=>project,scene:()=>engine?.sceneState,time:()=>current,notify:status,
 commit(fn){
  if(exporting)return;
  const before=structuredClone(project);
  fn(project);
  if(!refresh())project=before;
 }
});
const mixer=mountMixer({
 project:()=>project,time:()=>current,busy:()=>exporting,scene:()=>engine.sceneState,
 seek:t=>{pause();draw(t)},
 apply:(meta,t)=>{
  const previous=project.metadata;
  project.metadata=meta;
  if(!refresh(t)){project.metadata=previous;throw Error('Revisa los campos del proyecto.')}
 }
});
function show(){
 mixer.reset();
 // Keep imported world IDs available when the project is saved from the UI.
 const settings=$('setting');
 for(const el of settings.querySelectorAll('[data-imported]'))el.remove();
 if(!Array.from(settings.options).some(o=>o.value===project.setting)){
  const opt=new Option(project.worlds.find(w=>w.id===project.setting)?.name||project.setting,project.setting);
  opt.dataset.imported='true';settings.add(opt);
 }
 for(const key of fields)$(key).value=project[key];
 for(const key of ['traffic','demo','labels','dubTts','showHud'])$(key).checked=project[key];
 const cfg=resolveEffectiveUnifiedRig(project.metadata?.m2UnifiedRig);
 $('unifiedRigEnabled').checked=cfg?.enabled!==false;
 if($('cartoon9Enabled'))$('cartoon9Enabled').checked=cfg?.visualVersion==='cartoon9';
 if($('cartoon9Lighting'))$('cartoon9Lighting').checked=cfg?.visualVersion==='cartoon9'&&cfg?.sceneLighting==='subtle';
 if($('cartoon9Timing'))$('cartoon9Timing').checked=cfg?.visualVersion==='cartoon9'&&cfg?.cartoonTiming==='expressive';
 if($('cartoon9Finish'))$('cartoon9Finish').checked=cfg?.visualVersion==='cartoon9'&&cfg?.cartoonFinish==='sitcom';
 if($('cartoon9Gpu'))$('cartoon9Gpu').checked=cfg?.visualVersion==='cartoon9'&&cfg?.visualBackend==='gpu';
 for(const k of Object.keys(project.palette))$('color-'+k).value=project.palette[k];
 const mix=getAudioMix(project);
 if($('mixAutoDuck'))$('mixAutoDuck').checked=mix.autoDuck;
 for(const [id,key] of [['mixDialogue','dialogue'],['mixLaughs','laughs'],['mixSfx','sfx'],['mixAmbience','ambience'],['mixMusic','music']]){
  if($(id)){$(id).value=mix[key].gain;$(id+'Read').textContent=Math.round(mix[key].gain*100)+'%';}
 }
 $('scrub').max=project.duration;ui.show(project);updateChairSetupPanel();
}
function read(normalized=true){
 const raw=structuredClone(project);
 ui.read(raw);
 for(const key of fields)raw[key]=$(key).value;
 for(const key of ['traffic','demo','labels','dubTts','showHud'])raw[key]=$(key).checked;
 const cfg=raw.metadata?.m2UnifiedRig;
 if($('unifiedRigEnabled').checked){
  raw.metadata??={};
  raw.metadata.m2UnifiedRig={...DEFAULT_UNIFIED_RIG_CONFIG,...(cfg||{}),enabled:true,engine:UNIFIED_RIG_ID};
 }else{
  raw.metadata??={};
  raw.metadata.m2UnifiedRig={...(cfg||{}),enabled:false,engine:UNIFIED_RIG_ID};
 }
 if($('cartoon9Enabled')&&raw.metadata?.m2UnifiedRig){const rr=raw.metadata.m2UnifiedRig;if($('cartoon9Enabled').checked)rr.visualVersion='cartoon9';else rr.visualVersion='classic';if(rr.visualVersion==='cartoon9'&&$('cartoon9Gpu')?.checked)rr.visualBackend='gpu';else if(rr.visualBackend==='gpu')delete rr.visualBackend;}
 if($('cartoon9Lighting')&&raw.metadata?.m2UnifiedRig){const cfg=raw.metadata.m2UnifiedRig;if(cfg.visualVersion==='cartoon9'&&$('cartoon9Lighting').checked)cfg.sceneLighting='subtle';else delete cfg.sceneLighting;}
 if($('cartoon9Timing')&&raw.metadata?.m2UnifiedRig){const cfg=raw.metadata.m2UnifiedRig;if(cfg.visualVersion==='cartoon9'&&$('cartoon9Timing').checked)cfg.cartoonTiming='expressive';else if(cfg.cartoonTiming)cfg.cartoonTiming='continuous';}
 if($('cartoon9Finish')&&raw.metadata?.m2UnifiedRig){const cfg=raw.metadata.m2UnifiedRig;if(cfg.visualVersion==='cartoon9'&&$('cartoon9Finish').checked)cfg.cartoonFinish='sitcom';else if(cfg.cartoonFinish)cfg.cartoonFinish='original';}
 for(const k of Object.keys(raw.palette))raw.palette[k]=$('color-'+k).value;
 if($('mixAutoDuck')){
  const nextMix=getAudioMix(raw);
  nextMix.autoDuck=$('mixAutoDuck').checked;
  for(const [id,key] of [['mixDialogue','dialogue'],['mixLaughs','laughs'],['mixSfx','sfx'],['mixAmbience','ambience'],['mixMusic','music']]){
   if($(id)){const g=+$($(id).id).value;nextMix[key].gain=g;$(id+'Read').textContent=Math.round(g*100)+'%';}
  }
  const changed=raw.audioMix||nextMix.autoDuck!==defaultAudioMix.autoDuck||
   ['dialogue','laughs','sfx','ambience','music'].some(k=>Math.abs(nextMix[k].gain-defaultAudioMix[k].gain)>1e-4);
  if(changed)raw.audioMix=nextMix;
 }
 return normalized?normalize(raw):raw;
}
function refresh(t=current){
 if(exporting)return false;
 try{
  pause();project=read();dubbing.pruneGenerated(project,voiceSignature);engine.setProject(project);
  images.forEach((img,i)=>engine.setImage(i,img));
  $('scrub').max=project.duration;ui.portraits(project.characters);
  draw(t);status('Vista actualizada.');return true;
 }catch(e){status(e.message);return false}
}
function drawWaveform(){
 const master=dubbing.getMaster(), wrap=$('waveWrap');
 const hasMarkers=Array.isArray(project.audioMarkers)&&project.audioMarkers.length>0;
 if(!master&&!hasMarkers){wrap.hidden=true;return;}
 wrap.hidden=false;
 const cv=$('waveform'), g=cv.getContext('2d'), w=cv.width, h=cv.height;
 const dur=Math.max(.1,project.duration);
 g.clearRect(0,0,w,h);
 // Alternating scene shading & boundary markers
 project.captions.forEach((q,i)=>{
  const x0=(q.start/dur)*w, x1=(q.end/dur)*w;
  g.fillStyle=i%2?'rgba(141,241,214,.06)':'rgba(243,191,114,.05)';
  g.fillRect(x0,0,Math.max(1,x1-x0),h);
  g.fillStyle='rgba(243,191,114,.55)';
  g.fillRect(x0,0,1.5,h);
  if(x1-x0>20){g.fillStyle='rgba(255,244,219,.7)';g.font='bold 10px Arial';g.fillText(String(i+1),x0+4,11);}
 });
 // Beat grid ticks (if BPM detected)
 if(master?.beats?.length){
  g.fillStyle='rgba(120,210,255,.22)';
  for(const bt of master.beats){
   if(bt>dur)break;
   g.fillRect((bt/dur)*w,h-8,1,8);
  }
 }
 if($('bpmRead'))$('bpmRead').textContent=master?.bpm?`♪ ${master.bpm} BPM`:'';
 // Audio peaks
 if(master?.peaks){
  const peaks=master.peaks, barW=w/peaks.length;
  g.fillStyle='#59d6bd';
  for(let i=0;i<peaks.length;i++){
   const barH=Math.max(2,peaks[i]*(h-12));
   g.fillRect(i*barW,(h-barH)/2,Math.max(1,barW-.8),barH);
  }
 }
 // Editable audio markers
 if(hasMarkers){
  for(const mk of project.audioMarkers){
   const mx=(mk.time/dur)*w;
   g.fillStyle='#ff7ea8';g.fillRect(mx,0,2,h);
   if(mk.label){g.font='bold 9px Arial';g.fillText(mk.label.slice(0,10),mx+3,h-4);}
  }
 }
 // Playhead
 const px=(current/dur)*w;
 g.fillStyle='#ffdd88';g.fillRect(px-1,0,2.5,h);
}
function draw(t){if(exploring)stopExplore(false);current=Math.max(0,Math.min(project.duration,t));engine.cartoon9PreviewDuringPlayback=playing;try{engine.renderAt(current);}finally{engine.cartoon9PreviewDuringPlayback=false;}homePanel.sync();const idx=engine.sceneState.index;if(playing&&idx!==lastSceneIdx&&idx>=0){const cue=engine.sceneState.cue;playSceneSounds(cue,Math.max(0,current-cue.start),Math.max(0,playEnd-current),engine.sceneState.automatic?.sounds,project);dubbing.triggerScene(project,cue,Math.max(0,current-cue.start),project.dubTts);}lastSceneIdx=idx;mixer.tick(current);ui.mark(idx);$('scrub').value=current;$('time').textContent=current.toFixed(2)+' / '+project.duration.toFixed(2)+' s';drawWaveform();}
function pause(){playing=false;preparing=false;playGeneration++;stopSceneSounds();lastSceneIdx=-1;cancelAnimationFrame(raf);audio?.pause();dubbing.stopPlayback();$('play').textContent='▶ Reproducir'}
async function play(end=project.duration){if(current>=project.duration)current=0;const gen=++playGeneration;preparing=true;stopSceneSounds();$('play').textContent='Cargando sonidos…';let report;try{report=await prepareLiveSoundMix(project)}catch(e){report={failures:[{error:e.message}]}}if(gen!==playGeneration)return;preparing=false;if(report?.failures?.length)status('Algunos sonidos no cargaron; se conservarán los efectos disponibles.');playing=true;playEnd=end;lastSceneIdx=-1;startTime=performance.now()-current*1000;$('play').textContent='Ⅱ Pausar';if(audio){audio.currentTime=Math.min(current,Number.isFinite(audio.duration)?audio.duration:current);audio.play().catch(()=>{})}
 const tick=()=>{if(!playing)return;const t=(performance.now()-startTime)/1000;draw(Math.min(t,end===project.duration?end:end-.001));if(t<end)raf=requestAnimationFrame(tick);else pause()};tick();}
function setup(raw){pause();project=normalize(raw);images=project.characters.map((_,i)=>images[i]??null);engine.setProject(project);images.forEach((x,i)=>{if(x)engine.setImage(i,x)});show();draw(0);homePanel.sync(true);if(project.metadata?.m2Art?.length){const p=project;return prepareArt(p).then(()=>{if(p===project&&!exporting)draw(current)}).catch(e=>{status(e.message);throw e})}}
async function checkNaturalVoices(){
 try{
  const info=await voiceStatus();voiceConnected=true;
  $('voiceEngineStatus').textContent='Conectado a Chatterbox V3 · '+(info.ready?(info.device||'modelo listo'):'modelo se carga en el primer diálogo')+' · '+info.profiles.length+' perfiles';
  $('voiceGenerate').disabled=voiceBusy;$('voiceAuto').disabled=false;$('registerVoice').disabled=voiceBusy;
  ui.refreshVoiceMenus?.();return true;
 }catch(e){
  voiceConnected=false;$('voiceEngineStatus').textContent='No conectado. Abre Abrir-Editor-Con-Voces.cmd en tu PC (puerto 8767). El TTS del navegador es solo vista previa.';
  $('voiceGenerate').disabled=true;$('voiceAuto').disabled=true;$('registerVoice').disabled=true;return false;
 }
}
async function testNaturalVoice(index){
 if(voiceBusy)return;
 if(!voiceConnected&&!await checkNaturalVoices())return;
 try{
  const p=read(), actor=p.characters[index];if(!actor)return;
  const line=voiceLine(p,{speaker:index,text:'Hola, soy '+actor.name+'. Esta es mi voz de prueba.',voiceStyle:'normal'});
  $('voiceEngineStatus').textContent='Generando muestra de '+actor.name+'...';
  const {file}=await generateVoice(line,undefined);
  voicePreview?.pause();if(voicePreviewUrl)URL.revokeObjectURL(voicePreviewUrl);
  voicePreviewUrl=URL.createObjectURL(file);voicePreview=new Audio(voicePreviewUrl);await releaseVoiceModel().catch(()=>{});await voicePreview.play();
  $('voiceEngineStatus').textContent='Muestra de '+actor.name+' generada.';
 }catch(e){$('voiceEngineStatus').textContent=e.message;status(e.message);}
}
async function generateNaturalVoices(){
 if(voiceBusy||exporting)return false;
 if(!voiceConnected&&!await checkNaturalVoices())return false;
 if(voiceBusy||exporting)return false;
 if(dubbing.getMaster()?.isViral){status('Quita el audio viral maestro antes de generar diálogos IA para evitar voces duplicadas.');return false;}
 let p;
 try{p=read();p.characters.forEach((a,i)=>{if(!a.voice.profile||a.voice.profile==='auto')a.voice.profile=resolveVoiceProfile(p,{speaker:i});});dubbing.pruneGenerated(p,voiceSignature);}catch(e){status(e.message);return false;}
 const candidates=p.captions.filter(q=>voiceLine(p,q)&&!dubbing.getClip(q.id));
 const count=p.captions.filter(q=>voiceLine(p,q)).length;
 if(!count){status('No hay diálogos de voz (los carteles no se narran).');return false;}
 if(!candidates.length){status('Las escenas ya tienen audio. Cambia el perfil o texto para regenerar la voz IA.');return true;}
 pause();voiceBusy=true;voiceAbort=new AbortController();
 const controls=[...document.querySelectorAll('input,select,textarea,button')].filter(e=>e.id!=='voiceCancel').map(e=>[e,e.disabled]);
 controls.forEach(([e])=>e.disabled=true);$('voiceCancel').disabled=false;
 try{
  const records=[];
  for(let i=0;i<candidates.length;i++){
   if(voiceAbort.signal.aborted)throw new DOMException('Cancelado','AbortError');
   const q=candidates[i];$('voiceEngineStatus').textContent='Generando diálogo '+(i+1)+' de '+candidates.length+'...';status('Voz IA '+(i+1)+' / '+candidates.length);
   const line=voiceLine(p,q), result=await generateVoice(line,voiceAbort.signal);
   records.push({id:q.id,file:result.file,signature:voiceSignature(p,q)});
  }
  if(voiceAbort.signal.aborted)throw new DOMException('Cancelado','AbortError');
  await releaseVoiceModel().catch(()=>{});
  const ready=await dubbing.prepareGeneratedClips(records);
  const durations=new Map();
  for(const q of p.captions){const clip=ready.get(q.id)||dubbing.getClip(q.id);if(clip?.generated)durations.set(q.id,clip.duration);}
  const fitted=fitVoiceTimeline(p,durations);fitted.dubTts=false;
  setup(fitted);dubbing.commitGeneratedClips(ready);show();draw(0);
  $('voiceEngineStatus').textContent='Listo: '+ready.size+' diálogos IA · '+project.duration.toFixed(2)+' s.';
  status('Voces IA listas, lip-sync y export MP4/WAV activos.');
  return true;
 }catch(e){void releaseVoiceModel().catch(()=>{});const msg=e.name==='AbortError'?'Generación cancelada; no se modificó el guion.':e.message;status(msg);$('voiceEngineStatus').textContent=msg;return false;}
 finally{voiceBusy=false;voiceAbort=null;controls.forEach(([e,was])=>{if(e.isConnected)e.disabled=was});$('voiceCancel').disabled=true;ui.refreshVoiceMenus?.();}
}
async function autoNaturalVoices(){
 if(!localVoiceOrigin()||!$('voiceAuto').checked||voiceBusy)return;
 if(!voiceConnected&&!await checkNaturalVoices())return;
 await generateNaturalVoices();
}
$('voiceCheck').onclick=checkNaturalVoices;
$('voiceGenerate').onclick=generateNaturalVoices;
$('voiceCancel').onclick=()=>voiceAbort?.abort();
$('registerVoice').onclick=async()=>{
 if(voiceBusy)return;
 if(!voiceConnected&&!await checkNaturalVoices())return;
 try{
  const v=await registerVoice($('voiceRef').files[0],$('voiceLabel').value,$('voiceConsent').checked);
  $('voiceRef').value='';$('voiceConsent').checked=false;$('voiceLabel').value='';
  await checkNaturalVoices();status('Perfil "'+v.label+'" guardado localmente. Selecciónalo en un personaje.');
 }catch(e){status(e.message);$('voiceEngineStatus').textContent=e.message;}
};

function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function updateChairSetupPanel(){
 if(!$('chairSetupCue'))return;
 const put=(id,rows)=>{const el=$(id),previous=el.value;el.replaceChildren(...rows.map(([v,label])=>new Option(label,v)));if(rows.some(r=>r[0]===previous))el.value=previous;};
 put('chairSetupCue',project.captions.filter(q=>!q.text&&!q.subDialogue?.length&&q.end-q.start>=5).map(q=>[q.id,q.start.toFixed(1)+'–'+q.end.toFixed(1)+' s · '+(q.world||project.setting)]));
 put('chairSetupActor',project.characters.map(c=>[c.id,c.name||c.id]));
 put('chairSetupObject',project.objects.filter(o=>movableChairs[o.type]).map(o=>[o.id,o.label||o.id]));
 const actor=$('chairSetupActor').value;put('chairSetupTarget',project.characters.filter(c=>c.id!==actor).map(c=>[c.id,c.name||c.id]));
 $('chairSetupCompile').disabled=!$('chairSetupCue').value||!$('chairSetupObject').value||!$('chairSetupTarget').value;
}
$('chairSetupActor').onchange=updateChairSetupPanel;
$('chairSetupCompile').onclick=()=>{
 if(exporting)return;
 pause();
 try{
  const r=compileChairApproach(read(),{actor:$('chairSetupActor').value,objectId:$('chairSetupObject').value,lookAt:$('chairSetupTarget').value,cueId:$('chairSetupCue').value});
  if(!r.ok){const reason=({'chair-too-narrow':'La silla es demasiado estrecha para este personaje.','no-clear-chair-placement':'No hay espacio libre para girar la silla.','backrest-blocked':'No se puede llegar al respaldo sin chocar.','backrest-unreachable':'El respaldo está fuera del alcance.','no-safe-route-or-insufficient-time':'No hay un recorrido seguro o falta tiempo. Amplía la escena.','requires-quiet-setup-cue':'Selecciona una escena silenciosa y suficientemente larga.','other-actors-must-remain-still':'Los demás personajes deben permanecer en su lugar durante la preparación.'})[r.reason]||r.reason; $('chairSetupStatus').textContent=reason;return;}
  const report=inspectProject(r.project);if(!showValidation(report,'Silla automática')){$('chairSetupStatus').textContent='No se ha aplicado: hay errores de validación.';return;}
  setup(r.project);draw(r.plan.phases.approach.start);$('chairSetupStatus').textContent='Secuencia generada: '+r.plan.total.toFixed(1)+' segundos mínimos. Revisa el agarre y la silla en la vista previa.';
 }catch(e){$('chairSetupStatus').textContent=e.message;}
};
$('apply').onclick=()=>refresh();
$('format').onchange=()=>{if(exporting)return;pause();engine.resize(...previewSize());draw(current)};
$('play').onclick=()=>{if(!exporting){if(playing||preparing)pause();else if(refresh())play()}};$('stop').onclick=()=>{if(!exporting){pause();draw(0)}};$('scrub').oninput=()=>{if(!exporting){pause();draw(+$('scrub').value)}};
$('save').onclick=()=>{try{download(new Blob([JSON.stringify(read(),null,2)],{type:'application/json'}),'m2-proyecto.json')}catch(e){status(e.message)}};
let lastValidation=null;
function showValidation(report,context){
 lastValidation=report;
 $('jsonValidation').open=true;
 const strict=$('strictJson').checked,accepted=acceptsProject(report,strict);
 $('validationSummary').textContent=context+': '+report.errors.length+' error(es), '+report.warnings.length+' aviso(s), '+report.adjustments.length+' ajuste(s). '+(accepted?'Puede continuar.':'Bloqueado: revisa el informe.');
 $('validationSummary').style.color=accepted?'#91dfcd':'#ff8ea8';
 $('validationOutput').value=formatProjectPreflight(report);
 $('downloadValidation').disabled=false;
 return accepted;
}
function importParsedProject(parsed,report=inspectProject(parsed)){
 if(!showValidation(report,'Importación')){const msg='Proyecto no cargado. Revisa el validador; el proyecto actual y los audios se conservan.';status(msg);$('pasteStatus').textContent=msg;return false;}
 setup(parsed)?.catch(e=>status(e.message));dubbing.clearGeneratedClips();
 const note=report.warnings.length||report.adjustments.length?' Revisa todos los avisos y ajustes del validador.':' Sin observaciones.';
 status('Proyecto abierto.'+note);$('pasteStatus').textContent='Proyecto cargado.'+note;
 void autoNaturalVoices();return true;
}
function importProjectText(raw){
 if(exporting)return false;
 const {raw:parsed,report}=inspectProjectText(raw);
 try{return importParsedProject(parsed,report)}catch(e){const msg='No se pudo cargar: '+e.message;status(msg);$('pasteStatus').textContent=msg;return false;}
}
$('validateProjectText').onclick=()=>{if(!exporting){const {report}=inspectProjectText($('projectText').value);showValidation(report,'JSON pegado (sin cargar)');}};
$('validateCurrent').onclick=()=>{if(!exporting)try{showValidation(inspectProject(read(false)),'Proyecto actual')}catch(e){showValidation({ok:false,schemaVersion:'3.0',errors:[e.message],warnings:[],adjustments:[]},'Proyecto actual')}};
$('downloadValidation').onclick=()=>{if(lastValidation)download(new Blob([formatProjectPreflight(lastValidation)],{type:'text/plain;charset=utf-8'}),'m2-validacion.txt');};

$('open').onclick=()=>{const file=$('file');file.value='';file.click()};
$('file').onchange=async()=>{if(exporting||!$('file').files?.length)return;try{importProjectText(await $('file').files[0].text())}catch(e){const msg='No se pudo leer el archivo: '+e.message;status(msg);$('pasteStatus').textContent=msg;}};
$('loadProjectText').onclick=()=>{if(importProjectText($('projectText').value))$('pasteProject').open=false;};
$('loadViral').onclick=()=>$('audioFile').click();
$('splitNow').onclick=()=>{if(ui.splitAt(current))drawWaveform();};
$('autoCut').onclick=()=>{ui.autoCutFromAudio();drawWaveform();};
$('addMarker').onclick=()=>{
 const label=prompt('Etiqueta del marcador (ej. golpe, coro, entra moto):','Marca '+(project.audioMarkers.length+1));
 if(label===null)return;
 project.audioMarkers.push({id:'mk_'+(project.audioMarkers.length+1),time:+current.toFixed(2),label:label.trim().slice(0,48),action:'',camera:'',speaker:-1});
 project.audioMarkers.sort((a,b)=>a.time-b.time);
 drawWaveform();status('Marcador agregado en '+current.toFixed(2)+' s.');
};
$('viralMode').onchange=()=>{dubbing.setMasterViral($('viralMode').checked);if($('viralMode').checked)$('dubTts').checked=false;draw(current);status($('viralMode').checked?'Lip-sync por fonemas activado desde el audio original (sin doblaje TTS).':'Audio en modo música de fondo.');};
$('waveform').onpointerdown=e=>{
 if(exporting)return;
 const r=$('waveform').getBoundingClientRect();
 const u=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
 pause();draw(u*project.duration);
};
window.addEventListener('keydown',e=>{
 if(e.key.toLowerCase()!=='c'||e.ctrlKey||e.metaKey||e.altKey)return;
 if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;
 if(dubbing.getMaster()&&!exporting){e.preventDefault();ui.splitAt(current);drawWaveform();}
});
$('audioFile').onchange=async()=>{if(exporting)return;pause();if(audioUrl)URL.revokeObjectURL(audioUrl);const f=$('audioFile').files[0];if(!f){if(audio){audio.removeAttribute('src');audio.load()}if(audioContext){audioContext.close().catch(()=>{});audioContext=null;audioSource=null;mediaDest=null}audio=null;dubbing.clearMaster();drawWaveform();$('audioName').textContent='Sin audio';return}audioUrl=URL.createObjectURL(f);if(!audio){audio=new Audio();}audio.src=audioUrl;audio.preload='auto';$('audioName').textContent='Audio local: '+f.name;try{const m=await dubbing.loadMaster(f,$('viralMode').checked);if($('viralMode').checked)$('dubTts').checked=false;const dur=Math.min(300,Math.max(5,+m.duration.toFixed(2)));$('duration').value=dur;if(!refresh(0))draw(0);drawWaveform();status(`Audio original cargado (${m.duration.toFixed(2)} s${m.bpm?' · '+m.bpm+' BPM':''}). Sin doblaje involuntario.`);}catch(e){status('Audio vinculado; no se pudo analizar la onda: '+e.message);}};
$('frame').onclick=async()=>{if(!refresh())return;const p=project;try{await prepareArt(p)}catch(e){status(e.message);return}if(project!==p||exporting)return;engine.resize(...captureSize());draw(current);$('preview').toBlob(b=>{download(b,'m2-fotograma.png');engine.resize(...previewSize());draw(current)},'image/png')};
async function exportRange(start=0,end=null){
 if(exporting)return;pause();try{const raw=read(false),report=inspectProject(raw);if(!showValidation(report,'Antes de exportar MP4')){status('Exportación bloqueada por validación JSON.');return;}project=normalize(raw);dubbing.pruneGenerated(project,voiceSignature);engine.setProject(project);images.forEach((x,i)=>{if(x)engine.setImage(i,x)});}catch(e){status(e.message);return}
 exporting=true;const controls=[...document.querySelectorAll('input,select,textarea,button')];controls.forEach(e=>e.disabled=true);
 try{
  await prepareArt(project);
  const dur=end!==null?Math.max(.2,end-start):project.duration;
  engine.resize(...captureSize());draw(start);
  const file=document.getElementById('audioFile').files[0]||null;
  status('Mezclando voces, efectos y música.');
  let mixed=await dubbing.renderMix(project,project.duration,file);
  if(mixed&&end!==null){const rate=mixed.sampleRate,first=Math.round(start*rate),length=Math.max(1,Math.round(dur*rate));const cropped=new AudioBuffer({numberOfChannels:mixed.numberOfChannels,length,sampleRate:rate});for(let c=0;c<mixed.numberOfChannels;c++)cropped.copyToChannel(mixed.getChannelData(c).subarray(first,first+length),c);mixed=cropped;}
  const blob=await exportDeterministic(engine,dur,(ratio,i,n)=>status('Renderizando '+i+' / '+n+' fotogramas ('+Math.round(ratio*100)+'%)'),24,mixed||file,start);
  const suffix=end!==null?`-escena-${start.toFixed(1)}s`:'';
  download(blob,'m2-ciudad-'+document.getElementById('format').value+suffix+'.mp4');
  status('MP4 exacto a 24 fps terminado.');
 }catch(e){status(e.message)}finally{audio?.pause();engine.resize(...previewSize());draw(start);controls.forEach(e=>e.disabled=false);exporting=false}
}
$('export').onclick=()=>exportRange(0,null);
$('exportSrt').onclick=()=>{
 if(!refresh())return;
 const srt=exportSrt(project);
 if(!srt){status('No hay diálogos para exportar en SRT.');return;}
 download(new Blob([srt],{type:'text/plain;charset=utf-8'}),'m2-subtitulos.srt');
 status('Subtítulos SRT descargados.');
};
$('exportWav').onclick=async()=>{
 if(exporting)return;if(!refresh())return;
 try{
  const file=document.getElementById('audioFile').files[0]||null;
  const mixed=await dubbing.renderMix(project,project.duration,file);
  if(!mixed){status('No hay voces, efectos SFX ni música para mezclar.');return;}
  download(dubbing.encodeWav(mixed),'m2-doblaje.wav');
  status('Mezcla de doblaje WAV descargada.');
 }catch(e){status(e.message)}
};
function collectLoadedVoiceDurations(proj){
 const durations=new Map();
 for(const q of proj.captions){
  const clip=dubbing.getClip(q.id);
  if(!clip)continue;
  const voice=q.speaker>=0?proj.characters[q.speaker]?.voice:{};
  durations.set(q.id,+(clip.duration/dubbing.clipRate(clip,voice)).toFixed(4));
 }
 return durations;
}
for(const id of ['mixDialogue','mixLaughs','mixSfx','mixAmbience','mixMusic']){
 $(id)?.addEventListener('input',()=>{$(id+'Read').textContent=Math.round(+$(id).value*100)+'%';});
}
function episodeResult(s){$('episodeResult').textContent=s;status(s)}
$('episodeZip').onchange=async e=>{
 const file=e.target.files[0];if(!file||exporting||voiceBusy)return;
 pause();const before=project;e.target.disabled=true;
 try{
  episodeResult('Leyendo y ajustando voces…');
  const result=await prepareEpisode(read(),file,dubbing);
  if(before!==project||exporting||voiceBusy)throw Error('El proyecto cambió. Vuelve a cargar el ZIP.');
  setup(result.project);dubbing.commitGeneratedClips(result.pending);show();draw(0);
  episodeResult(result.pending.size+' WAV sincronizados · '+project.duration.toFixed(2)+' s. Listo para exportar MP4.');
 }catch(err){episodeResult(err.message)}
 finally{e.target.value='';e.target.disabled=false}
};
$('episodeIntro').onclick=()=>{
 try{const p=read();if(!p.metadata?.intro)throw Error('Define metadata.intro en el JSON.');
 setup(insertIntro(p));episodeResult('Intro colocada después del hook.')}catch(err){episodeResult(err.message)}
};
$('episodeNext').onclick=()=>{
 try{download(new Blob([JSON.stringify(nextChapter(read()),null,2)],{type:'application/json'}),'m2-continuacion.json');episodeResult('Continuación guardada.')}catch(err){episodeResult(err.message)}
};
$('packTimeline')?.addEventListener('click',()=>{
 if(exporting)return;
 try{
  const cur=read();
  const durations=collectLoadedVoiceDurations(cur);
  if(!durations.size){status('Carga o genera al menos un clip WAV de diálogo para empaquetar el timeline.');return;}
  const packed=packVoiceTimeline(cur,durations);
  const diff=+(packed.duration-cur.duration).toFixed(2);
  setup(packed);
  status(`Timeline ajustado a ${durations.size} WAV(s): ${packed.duration.toFixed(2)} s (${diff>=0?'+':''}${diff} s).`);
 }catch(e){status(e.message);}
});
$('auditPacing')?.addEventListener('click',()=>{
 if(exporting)return;
 try{
  const cur=read();
  const durations=collectLoadedVoiceDurations(cur);
  const report=analyzePacing(cur,{voiceDurations:durations.size?durations:null});
  const box=$('pacingReport');
  box.hidden=false;
  box.replaceChildren();
  const head=document.createElement('div');
  head.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px';
  const title=document.createElement('strong');
  title.style.color=report.paceScore>=80?'#8df1d6':report.paceScore>=60?'var(--gold)':'#ff8ea8';
  title.textContent=`Ritmo ${report.paceScore}/100 · Voz ${report.voiceSeconds}s / ${report.duration}s · Tramo muerto ${report.deadSeconds}s`;
  const closeBtn=document.createElement('button');
  closeBtn.type='button';closeBtn.textContent='✕';closeBtn.style.cssText='padding:2px 7px;font-size:11px';
  closeBtn.onclick=()=>{box.hidden=true;};
  head.append(title,closeBtn);
  box.append(head);

  const summary=document.createElement('p');
  summary.className='note';summary.style.margin='0 0 6px';
  summary.textContent=`Fuera de voz: ${report.outsideVoiceSeconds}s (acción visual ${report.activeOutsideVoiceSeconds}s · pausas/risas ${report.beatOutsideVoiceSeconds}s · sin actividad ${report.deadSeconds}s).`;
  box.append(summary);

  if(report.voiceOverruns.length){
   const warn=document.createElement('p');warn.style.cssText='margin:4px 0;color:#ff8ea8';
   warn.textContent=`⚠ ${report.voiceOverruns.length} escena(s) más cortas que su WAV (usa "Empaquetar timeline desde WAVs").`;
   box.append(warn);
  }
  if(report.deadSpans.length){
   const list=document.createElement('div');list.style.cssText='display:flex;flex-direction:column;gap:4px;margin-top:4px';
   for(const span of report.deadSpans.slice(0,10)){
    const btn=document.createElement('button');
    btn.type='button';btn.style.cssText='text-align:left;padding:5px 8px;font-size:11px;background:#162734';
    btn.textContent=`⏱ ${span.start}s–${span.end}s (${span.duration}s · ${span.reason==='gap'?'hueco':span.reason==='voiceTail'?'cola WAV':'estático'}) — ${span.suggestion}`;
    btn.onclick=()=>{pause();draw(span.start);};
    list.append(btn);
   }
   box.append(list);
  }else{
   const ok=document.createElement('p');ok.style.cssText='margin:4px 0;color:#8df1d6';
   ok.textContent='✓ Sin tramos muertos relevantes detectados.';
   box.append(ok);
  }
  status(formatPacingReport(report).split('\n')[0]);
 }catch(e){status(e.message);}
});
await document.fonts.ready;
let exploring=false, exploreRaf=0, exploreLast=0;
const exploreCam={x:468*BARRIO_SCALE,y:2.4,z:336*BARRIO_SCALE,yaw:0,pitch:-0.05,time:0};
const exploreKeys=new Set();
let exploreDrag=null;
const stageEl=document.querySelector('.stage');
const previewCv=$('preview');
$('exploreJump').replaceChildren(
 new Option('Ir a un lugar…',''),
 ...zones.map((z,i)=>new Option(z.short,'z:'+i)),
 ...EXTRA_SPOTS.map((s,i)=>new Option('★ '+s.short,'e:'+i))
);

function teleportExplorer(place,mapPoint=null,mapYaw=null){
 const a=engine.getExploreAnchor(place,mapPoint,mapYaw);
 // Start 5.5m back from the stage anchor so you immediately see the landmark in front
 exploreCam.yaw=a.heading;
 exploreCam.pitch=-0.04;
 exploreCam.x=a.mx*a.scale+Math.sin(a.heading)*5.5;
 exploreCam.z=a.mz*a.scale+Math.cos(a.heading)*5.5;
 exploreCam.y=2.4;
}
function exploreTick(now){
 if(!exploring)return;
 const dt=Math.min(0.05,(now-exploreLast)/1000||0.016);
 exploreLast=now;
 exploreCam.time+=dt;
 const speed=(exploreKeys.has('Shift')?36:14)*dt;
 const fwdX=-Math.sin(exploreCam.yaw), fwdZ=-Math.cos(exploreCam.yaw);
 const rightX=Math.cos(exploreCam.yaw), rightZ=-Math.sin(exploreCam.yaw);
 if(exploreKeys.has('w')||exploreKeys.has('ArrowUp')){exploreCam.x+=fwdX*speed;exploreCam.z+=fwdZ*speed;}
 if(exploreKeys.has('s')||exploreKeys.has('ArrowDown')){exploreCam.x-=fwdX*speed;exploreCam.z-=fwdZ*speed;}
 if(exploreKeys.has('d')||exploreKeys.has('ArrowRight')){exploreCam.x+=rightX*speed;exploreCam.z+=rightZ*speed;}
 if(exploreKeys.has('a')||exploreKeys.has('ArrowLeft')){exploreCam.x-=rightX*speed;exploreCam.z-=rightZ*speed;}
 if(exploreKeys.has('e'))exploreCam.y=Math.min(95,exploreCam.y+speed*0.8);
 if(exploreKeys.has('q'))exploreCam.y=Math.max(1.5,exploreCam.y-speed*0.8);
 exploreCam.x=Math.max(-60,Math.min(540,exploreCam.x));
 exploreCam.z=Math.max(-60,Math.min(440,exploreCam.z));
 engine.renderExplore(exploreCam);
 exploreRaf=requestAnimationFrame(exploreTick);
}
function startExplore(){
 if(exporting||exploring)return;
 pause();
 exploring=true;
 const sel=ui.getSelectedScene();
 const place=sel?.zone>=0?sel.zone:project.place;
 teleportExplorer(place,sel?.zone<0?sel?.mapPoint:null,sel?.mapYaw??null);
 $('exploreBar').hidden=false;
 $('exploreToggle').classList.add('active');
 stageEl?.classList.add('exploring');
 exploreLast=performance.now();
 status('Explorando el barrio 3D. Muévete con WASD/flechas, arrastra para mirar y pulsa "📍 Grabar escena aquí".');
 exploreTick(exploreLast);
}
function stopExplore(redraw=true){
 if(!exploring)return;
 exploring=false;
 cancelAnimationFrame(exploreRaf);
 exploreKeys.clear();exploreDrag=null;
 $('exploreBar').hidden=true;
 $('exploreToggle').classList.remove('active');
 stageEl?.classList.remove('exploring');
 if(redraw)draw(current);
}
$('exploreToggle').onclick=()=>exploring?stopExplore(true):startExplore();
$('exploreFromMap')?.addEventListener('click',()=>startExplore());
$('exploreExit').onclick=()=>stopExplore(true);
$('exploreStreet').onclick=()=>{exploreCam.y=2.3;exploreCam.pitch=-0.04;};
$('exploreDrone').onclick=()=>{exploreCam.y=34;exploreCam.pitch=-0.65;};
$('exploreJump').onchange=()=>{
 const v=$('exploreJump').value;
 if(!v)return;
 if(v.startsWith('e:')){
  const sp=EXTRA_SPOTS[+v.slice(2)];
  if(sp)teleportExplorer(0,sp.point,sp.yaw);
 }else{
  teleportExplorer(+v.slice(2));
 }
 $('exploreJump').value='';
};
$('explorePlaceHere').onclick=()=>{
 if(!exploring)return;
 const dist=exploreCam.y>10?Math.min(28,exploreCam.y*0.65):4.8;
 const tx=exploreCam.x-Math.sin(exploreCam.yaw)*dist;
 const tz=exploreCam.z-Math.cos(exploreCam.yaw)*dist;
 const mx=Math.round(tx/BARRIO_SCALE), mz=Math.round(tz/BARRIO_SCALE);
 const yawDeg=Math.round(wrapAngle(exploreCam.yaw)*180/Math.PI);
 stopExplore(false);
 if(ui.setExploreSpot(mx,mz,yawDeg)){
  refresh(current);
  status('Escena ubicada en el punto ('+mx+', '+mz+') del barrio 3D.');
 }else{
  draw(current);
 }
};
window.addEventListener('keydown',e=>{
 if(!exploring)return;
 if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;
 if(e.key==='Escape'){e.preventDefault();stopExplore(true);return;}
 const k=e.key.length===1?e.key.toLowerCase():e.key;
 if(['w','a','s','d','q','e','Shift','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){
  e.preventDefault();exploreKeys.add(k);
 }
});
window.addEventListener('keyup',e=>{
 const k=e.key.length===1?e.key.toLowerCase():e.key;
 exploreKeys.delete(k);
});
previewCv.addEventListener('pointerdown',e=>{
 if(!exploring)return;
 exploreDrag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:exploreCam.yaw,pitch:exploreCam.pitch};
 previewCv.setPointerCapture(e.pointerId);
});
previewCv.addEventListener('pointermove',e=>{
 if(!exploring||!exploreDrag||e.pointerId!==exploreDrag.id)return;
 exploreCam.yaw=exploreDrag.yaw-(e.clientX-exploreDrag.x)*0.0055;
 exploreCam.pitch=Math.max(-1.35,Math.min(0.85,exploreDrag.pitch-(e.clientY-exploreDrag.y)*0.0045));
});
previewCv.addEventListener('pointerup',e=>{if(exploreDrag?.id===e.pointerId)exploreDrag=null;});
previewCv.addEventListener('pointercancel',()=>{exploreDrag=null;});
previewCv.addEventListener('wheel',e=>{
 if(!exploring)return;
 e.preventDefault();
 exploreCam.y=Math.max(1.5,Math.min(95,exploreCam.y+Math.sign(e.deltaY)*2.2));
},{passive:false});

try{engine=new CityEngine($('preview'),project);engine.setMouthSampler((cue,elapsed,voice,absTime)=>dubbing.sampleMouth(cue,elapsed,voice,absTime));show();draw(0);status('Listo.');window.M2={engine,dubbing,compilePickupApproach:(request)=>compilePickupApproach(project,request),compileChairApproach:(request)=>compileChairApproach(project,request),validateProject,inspectProject,inspectProjectText,importProjectText,evaluateWorldState,analyzePacing,formatPacingReport,packVoiceTimeline,capabilities:buildCapabilitiesManifest(),renderAt:t=>engine.renderAt(t),resize:(w,h)=>engine.resize(w,h),setProject:p=>setup(p),generateVoices:generateNaturalVoices,voiceStatus:checkNaturalVoices,startExplore,stopExplore,ready:true}}catch(e){status('WebGL no disponible: '+e.message);throw e}
mountLibraryUI($('v3Library'),{
 getProject:()=>project,
 applyWorld:(id,opts={})=>{
  if(opts.light&&$('light'))$('light').value=opts.light;
  if($('worldPick')){$('worldPick').value=id;$('worldPick').dispatchEvent(new Event('input',{bubbles:true}));}
  else{project.setting=id;refresh(current);}
 },
 applyLight:light=>{
  if($('light')){$('light').value=light;$('light').dispatchEvent(new Event('input',{bubbles:true}));}
 },
 loadUniverseLocation:(worldId,light)=>{
  if(light&&$('light'))$('light').value=light;
  if($('worldPick')){$('worldPick').value=worldId;$('worldPick').dispatchEvent(new Event('input',{bubbles:true}));}
  else{project.setting=worldId;refresh(current);}
 },
 addObject:obj=>{project.objects=[...(project.objects||[]),obj];refresh(current);},
 removeObject:idx=>{project.objects=(project.objects||[]).filter((_,i)=>i!==idx);refresh(current);},
 addVehicle:veh=>{project.vehicles=[...(project.vehicles||[]),veh];refresh(current);}
});
if(location.hash.startsWith('#m2=')){
 try{const shared=await decodeProjectHash(location.hash);if(shared){importParsedProject(shared);}}
 catch(e){status('No se pudo abrir el enlace: '+e.message);$('pasteProject').open=true;$('pasteStatus').textContent=e.message;}
}

void checkNaturalVoices();
