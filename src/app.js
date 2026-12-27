import {editor} from './editor.js';
import {parseProjectText,decodeProjectHash} from './project-import.js';
import {exportDeterministic,exportSrt} from './export.js';
import {defaults,normalize} from './project.js';
import {validateProject,buildCapabilitiesManifest} from './schema.js';
import {evaluateWorldState} from './world-state.js';
import {CityEngine} from './engine.js';
import {prepareLiveSoundMix,playSceneSounds,stopSceneSounds} from './sfx.js';
import {createDubbing} from './dubbing.js';
const $=id=>document.getElementById(id);
const dubbing=createDubbing();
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
const fields=['title','duration','seed','crowd','setting','place','cameraSpeed','shake','powerCut','lightReturn'];
const ui=editor({refresh,seek:t=>{pause();draw(t)},preview:q=>{pause();draw(q.start);play(q.end)},exportScene:q=>exportRange(q.start,q.end),notify:status,dubbing,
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
function show(){
 for(const key of fields)$(key).value=project[key];
 for(const key of ['traffic','demo','labels','dubTts'])$(key).checked=project[key];
 for(const k of Object.keys(project.palette))$('color-'+k).value=project.palette[k];
 $('scrub').max=project.duration;ui.show(project);
}
function read(){
 const raw=structuredClone(project);
 ui.read(raw);
 for(const key of fields)raw[key]=$(key).value;
 for(const key of ['traffic','demo','labels','dubTts'])raw[key]=$(key).checked;
 for(const k of Object.keys(raw.palette))raw.palette[k]=$('color-'+k).value;
 return normalize(raw);
}
function refresh(t=current){
 if(exporting)return false;
 try{
  pause();project=read();engine.setProject(project);
  images.forEach((img,i)=>engine.setImage(i,img));
  $('scrub').max=project.duration;ui.portraits(project.characters);
  draw(t);status('Vista actualizada.');return true;
 }catch(e){status(e.message);return false}
}
function drawWaveform(){
 const master=dubbing.getMaster(), wrap=$('waveWrap');
 if(!master){wrap.hidden=true;return;}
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
 // Audio peaks
 const peaks=master.peaks, barW=w/peaks.length;
 g.fillStyle='#59d6bd';
 for(let i=0;i<peaks.length;i++){
  const barH=Math.max(2,peaks[i]*(h-12));
  g.fillRect(i*barW,(h-barH)/2,Math.max(1,barW-.8),barH);
 }
 // Playhead
 const px=(current/dur)*w;
 g.fillStyle='#ffdd88';g.fillRect(px-1,0,2.5,h);
}
function draw(t){current=Math.max(0,Math.min(project.duration,t));engine.renderAt(current);const idx=engine.sceneState.index;if(playing&&idx!==lastSceneIdx&&idx>=0){const cue=engine.sceneState.cue;playSceneSounds(cue,Math.max(0,current-cue.start),Math.max(0,playEnd-current));dubbing.triggerScene(project,cue,Math.max(0,current-cue.start),project.dubTts);}lastSceneIdx=idx;ui.mark(idx);$('scrub').value=current;$('time').textContent=current.toFixed(2)+' / '+project.duration.toFixed(2)+' s';drawWaveform();}
function pause(){playing=false;preparing=false;playGeneration++;stopSceneSounds();lastSceneIdx=-1;cancelAnimationFrame(raf);audio?.pause();dubbing.stopPlayback();$('play').textContent='▶ Reproducir'}
async function play(end=project.duration){if(current>=project.duration)current=0;const gen=++playGeneration;preparing=true;stopSceneSounds();$('play').textContent='Cargando sonidos…';let report;try{report=await prepareLiveSoundMix(project)}catch(e){report={failures:[{error:e.message}]}}if(gen!==playGeneration)return;preparing=false;if(report?.failures?.length)status('Algunos sonidos no cargaron; se conservarán los efectos disponibles.');playing=true;playEnd=end;lastSceneIdx=-1;startTime=performance.now()-current*1000;$('play').textContent='Ⅱ Pausar';if(audio){audio.currentTime=Math.min(current,Number.isFinite(audio.duration)?audio.duration:current);audio.play().catch(()=>{})}
 const tick=()=>{if(!playing)return;const t=(performance.now()-startTime)/1000;draw(Math.min(t,end===project.duration?end:end-.001));if(t<end)raf=requestAnimationFrame(tick);else pause()};tick();}
function setup(raw){pause();project=normalize(raw);images=project.characters.map((_,i)=>images[i]??null);engine.setProject(project);images.forEach((x,i)=>{if(x)engine.setImage(i,x)});show();draw(0)}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$('apply').onclick=()=>refresh();
$('format').onchange=()=>{if(exporting)return;pause();engine.resize(...previewSize());draw(current)};
$('play').onclick=()=>{if(!exporting){if(playing||preparing)pause();else if(refresh())play()}};$('stop').onclick=()=>{if(!exporting){pause();draw(0)}};$('scrub').oninput=()=>{if(!exporting){pause();draw(+$('scrub').value)}};
$('save').onclick=()=>{try{download(new Blob([JSON.stringify(read(),null,2)],{type:'application/json'}),'m2-proyecto.json')}catch(e){status(e.message)}};
function importProjectText(raw){
 if(exporting)return false;
 try{
  const parsed=parseProjectText(raw);
  const check=validateProject(parsed);
  setup(parsed);
  const warnNote=check.warnings.length?` (${check.warnings.length} aviso${check.warnings.length>1?'s':''}: ${check.warnings[0]})`:'';
  status('Proyecto abierto.'+warnNote);
  $('pasteStatus').textContent='Proyecto cargado correctamente.'+warnNote;
  return true;
 }catch(e){const msg='JSON inválido: '+e.message;status(msg);$('pasteStatus').textContent=msg;return false;}
}
$('open').onclick=()=>{const file=$('file');file.value='';file.click()};
$('file').onchange=async()=>{if(exporting||!$('file').files?.length)return;try{importProjectText(await $('file').files[0].text())}catch(e){const msg='No se pudo leer el archivo: '+e.message;status(msg);$('pasteStatus').textContent=msg;}};
$('loadProjectText').onclick=()=>{if(importProjectText($('projectText').value))$('pasteProject').open=false;};
$('loadViral').onclick=()=>$('audioFile').click();
$('splitNow').onclick=()=>{if(ui.splitAt(current))drawWaveform();};
$('autoCut').onclick=()=>{ui.autoCutFromAudio();drawWaveform();};
$('viralMode').onchange=()=>{dubbing.setMasterViral($('viralMode').checked);draw(current);status($('viralMode').checked?'Lip-sync activado desde el audio viral.':'Audio en modo música de fondo.');};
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
$('audioFile').onchange=async()=>{if(exporting)return;pause();if(audioUrl)URL.revokeObjectURL(audioUrl);const f=$('audioFile').files[0];if(!f){if(audio){audio.removeAttribute('src');audio.load()}if(audioContext){audioContext.close().catch(()=>{});audioContext=null;audioSource=null;mediaDest=null}audio=null;dubbing.clearMaster();drawWaveform();$('audioName').textContent='Sin audio';return}audioUrl=URL.createObjectURL(f);if(!audio){audio=new Audio();}audio.src=audioUrl;audio.preload='auto';$('audioName').textContent='Audio local: '+f.name;try{const m=await dubbing.loadMaster(f,$('viralMode').checked);const dur=Math.min(300,Math.max(5,+m.duration.toFixed(2)));$('duration').value=dur;if(!refresh(0))draw(0);drawWaveform();status('Audio viral cargado ('+m.duration.toFixed(2)+' s). Usa "⚡ Auto-cortar frases" o "✂ Cortar aquí" (tecla C).');}catch(e){status('Audio vinculado; no se pudo analizar la onda: '+e.message);}};
$('frame').onclick=()=>{if(!refresh())return;engine.resize(...captureSize());draw(current);$('preview').toBlob(b=>{download(b,'m2-fotograma.png');engine.resize(...previewSize());draw(current)},'image/png')};
async function exportRange(start=0,end=null){
 if(exporting)return;pause();try{project=normalize(read());engine.setProject(project);images.forEach((x,i)=>{if(x)engine.setImage(i,x)});}catch(e){status(e.message);return}
 exporting=true;const controls=[...document.querySelectorAll('input,select,textarea,button')];controls.forEach(e=>e.disabled=true);
 try{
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
await document.fonts.ready;
try{engine=new CityEngine($('preview'),project);engine.setMouthSampler((cue,elapsed,voice,absTime)=>dubbing.sampleMouth(cue,elapsed,voice,absTime));show();draw(0);status('Listo.');window.M2={engine,dubbing,validateProject,evaluateWorldState,capabilities:buildCapabilitiesManifest(),renderAt:t=>engine.renderAt(t),resize:(w,h)=>engine.resize(w,h),setProject:p=>setup(p),ready:true}}catch(e){status('WebGL no disponible: '+e.message);throw e}
if(location.hash.startsWith('#m2=')){
 try{const shared=await decodeProjectHash(location.hash);if(shared){setup(shared);status('Proyecto abierto desde el enlace.');}}
 catch(e){status('No se pudo abrir el enlace: '+e.message);$('pasteProject').open=true;$('pasteStatus').textContent=e.message;}
}
