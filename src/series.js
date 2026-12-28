import {direction} from './story.js';
import {normalize} from './project.js';
import {packVoiceTimeline,parseWavDuration} from './voice-engine.js';

const crcTable=Uint32Array.from({length:256},(_,v)=>{
 for(let i=0;i<8;i++)v=v&1?0xedb88320^(v>>>1):v>>>1;
 return v;
});
function crc32(bytes){
 let n=0xffffffff;
 for(const b of bytes)n=crcTable[(n^b)&255]^(n>>>8);
 return (n^0xffffffff)>>>0;
}
async function inflate(bytes,size){
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
 const out=new Uint8Array(size);let n=0;
 while(true){
  const {value,done}=await reader.read();if(done)break;
  if(n+value.length>size){await reader.cancel();throw Error('Tamaño descomprimido incorrecto')}
  out.set(value,n);n+=value.length;
 }
 if(n!==size)throw Error('WAV incompleto');
 return out;
}

// Read only named WAV entries from the central directory. Never extract paths.
export async function readVoiceZip(file,ids){
 if(file.size>256*1024*1024)throw Error('El ZIP supera 256 MB');
 const data=new Uint8Array(await file.arrayBuffer()),v=new DataView(data.buffer);
 const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
 let end=data.length-22;
 while(end>=Math.max(0,data.length-65557)&&u32(end)!==0x06054b50)end--;
 if(end<0||u32(end)!==0x06054b50)throw Error('ZIP inválido');
 const count=u16(end+10),files=new Map();
 let pos=u32(end+16),total=0,seconds=0;
 for(let i=0;i<count;i++){
  if(u32(pos)!==0x02014b50)throw Error('Directorio ZIP inválido');
  const length=u16(pos+28),method=u16(pos+10),packed=u32(pos+20),size=u32(pos+24),local=u32(pos+42);
  const name=new TextDecoder().decode(data.subarray(pos+46,pos+46+length)).split(/[\\/]/).pop();
  const crc=u32(pos+16),flags=u16(pos+8);
  pos+=46+length+u16(pos+30)+u16(pos+32);
  if(!/\.wav$/i.test(name)||name.startsWith('._'))continue;
  const id=name.slice(0,-4);
  if(!ids.has(id))throw Error('No hay escena o interrupción para '+name);
  if(files.has(id))throw Error('WAV duplicado '+name);
  total+=size;
  if(total>256*1024*1024||size>64*1024*1024||flags&1||![0,8].includes(method)||u32(local)!==0x04034b50)throw Error('Entrada ZIP no admitida '+name);
  const start=local+30+u16(local+26)+u16(local+28);
  const chunk=data.subarray(start,start+packed),wav=method===8?await inflate(chunk,size):chunk;
  if(wav.length!==size||crc32(wav)!==crc)throw Error('WAV dañado '+name);
  seconds+=parseWavDuration(wav);
  if(seconds>900)throw Error('Más de 15 minutos de audio');
  files.set(id,{id,file:new File([wav],name,{type:'audio/wav'})});
 }
 if(!files.size)throw Error('No hay archivos WAV en el ZIP');
 return [...files.values()];
}

export function insertIntro(project){
 const intro=project.metadata?.intro;
 if(!intro||project.captions.some(q=>q.id==='m2_intro'))return project;
 const p=structuredClone(project),index=p.captions.findIndex(q=>q.id===intro.after);
 if(index<0)throw Error('No se encontró el hook para la intro');
 const hook=p.captions[index],start=hook.end,duration=Number(intro.duration);
 if(!(duration>=.25&&duration<=60)||p.duration+duration>600)throw Error('Duración de intro inválida');
 function shift(o,keys){
  for(const k of keys)if(typeof o[k]==='number')o[k]+=duration;
 }
 for(const q of p.captions.slice(index+1)){
  shift(q,['start','end']);
  for(const key of ['combat','fx','interactions','subDialogue'])for(const item of q[key]??[])shift(item,['start','end','at']);
 }
 for(const e of p.events){
  if((e.start??e.at)>=start)shift(e,['start','end','at']);
  else if(e.end>start)shift(e,['end']);
 }
 for(const m of p.audioMarkers)if(m.time>=start)shift(m,['time']);
 p.captions.splice(index+1,0,{id:'m2_intro',start,end:start+duration,text:intro.title||p.title,textStyle:'card',
  world:hook.world,zone:hook.zone,space:hook.space,light:hook.light,transition:'fade',speaker:-1,
  blocking:p.characters.map(()=>({visible:false})),pauseAfter:0});
 p.duration+=duration;
 return normalize(p);
}

export async function prepareEpisode(project,file,dubbing){
 const p=insertIntro(project);
 const lines=[...p.captions,...p.events.filter(e=>e.type==='interrupt')];
 const ids=new Set(lines.map(q=>q.id));
 if(ids.size!==lines.length)throw Error('Revisa los ID duplicados de escenas e interrupciones');
 const records=await readVoiceZip(file,ids);
 const pending=await dubbing.prepareGeneratedClips(records);
 const durations=new Map();
 for(const [id,clip] of pending){
  delete clip.generated;clip.originalSpeed=true;
  durations.set(id,clip.duration);
 }
 const missing=lines.filter(q=>q.text&&q.textStyle!=='card'&&!pending.has(q.id)&&!dubbing.getClip(q.id));
 if(missing.length)throw Error('Faltan voces para '+missing.map(q=>q.id).join(', '));
 const packed=packVoiceTimeline(p,durations);
 for(const e of packed.events)if(e.type==='interrupt'&&durations.has(e.id)){
  e.duration=durations.get(e.id);
  e.end=e.start+e.duration;
  if(e.end>packed.duration)packed.duration=e.end;
 }
 if(packed.duration>600)throw Error('El episodio supera los diez minutos');
 return {pending,project:normalize(packed)};
}

export function nextChapter(project){
 const last=project.captions.at(-1);
 if(!last)throw Error('Añade una escena antes de continuar');
 const scene=direction(project,last.end-1e-6);
 const p=structuredClone(project);
 p.characters.forEach((c,i)=>Object.assign(c,scene.worldState.outfits[i]));
 p.objects=[...scene.worldState.objects.values()];
 p.vehicles=[...scene.vehicleState.vehicles.values()];
 p.title='Continuación · '+project.title;p.duration=5;p.demo=false;p.audioMarkers=[];p.events=[];
 p.metadata={...p.metadata,previous:project.title,continuity:true};
 delete p.metadata.intro;
 p.captions=[{id:'inicio',start:0,end:5,zone:last.zone,space:last.space,world:last.world,
  mapPoint:last.mapPoint,mapYaw:last.mapYaw,light:last.lightTo==='auto'?last.light:last.lightTo,
  camera:'duo',anchors:scene.actors.map(a=>a.anchorId||null),
  expressions:scene.actors.map(a=>a.expression),
  actions:scene.actors.map(a=>['sit','lie','lean','crouch','crossed'].includes(a.action)?a.action:'idle'),
  blocking:scene.actors.map(a=>({visible:a.visible,manual:true,x:a.x,endX:a.x,z:a.z,endZ:a.z}))}];
 return normalize(p);
}
