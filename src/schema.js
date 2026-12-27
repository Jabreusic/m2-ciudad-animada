// M2 Universal JSON v2 Validator & Dynamic Capabilities Manifest.
// Guarantees backward compatibility with v1 projects while validating references,
// time ranges, overlaps, and unknown enum values with clear diagnostics.
import {actions,angles,expressions,props,emotes,cameras,haircuts,outfits,cameraTarget} from './story.js';
import {zones,spaces,lights,moves,weathers,filters,textStyles,sfxList,ambiences,voiceStyles} from './zones.js';
import {objectTypes,interactionTypes,resolveActorIndex} from './world-state.js';
import {eventTypes} from './timeline.js';
import {worldArchetypes} from './world-builder.js';
import {fxTypes} from './vfx.js';
import {voiceEffects} from './dubbing.js';
import {MAX_ACTORS} from './project.js';

export const SCHEMA_VERSION='2.0';

export function buildCapabilitiesManifest(){
 return {
  engine:'M2 Animation Engine',
  schemaVersion:SCHEMA_VERSION,
  backwardCompatibleWith:['1.0'],
  limits:{maxActors:MAX_ACTORS,minDuration:5,maxDuration:300,maxTextLength:180},
  settings:['laia','barrio','downtown','costero',...Object.keys(worldArchetypes)],
  worldArchetypes:Object.keys(worldArchetypes),
  fxTypes:Object.keys(fxTypes),
  zones:zones.map((z,i)=>({id:i,short:z.short,name:z.name,room:z.room})),
  spaces:Object.keys(spaces),
  haircuts:Object.keys(haircuts),
  outfits:Object.keys(outfits),
  actions:Object.keys(actions),
  angles:Object.keys(angles),
  expressions:Object.keys(expressions),
  props:Object.keys(props),
  emotes:Object.keys(emotes),
  cameras:Object.keys(cameras),
  moves:Object.keys(moves),
  lights:Object.keys(lights),
  weathers:Object.keys(weathers),
  filters:Object.keys(filters),
  textStyles:Object.keys(textStyles),
  sfx:Object.keys(sfxList),
  ambiences:Object.keys(ambiences),
  soundBank:{license:"CC0-1.0",samples:424,manifest:"assets/sfx-library/manifest.json",sampleIdFormat:"sample:<manifest asset id>",sfxGain:[0,1.5],ambienceGain:[0,1.5]},
  voiceStyles:Object.keys(voiceStyles),
  voiceEffects:Object.keys(voiceEffects),
  objectTypes:Object.keys(objectTypes),
  interactionTypes:Object.keys(interactionTypes),
  eventTypes:Object.keys(eventTypes),
  layers:['locomotion','upperAction','expression','lookAt','prop','emote']
 };
}

export function validateProject(raw){
 const errors=[], warnings=[];
 if(!raw||typeof raw!=='object'||Array.isArray(raw)){
  return {ok:false,schemaVersion:SCHEMA_VERSION,errors:['El proyecto debe ser un objeto JSON.'],warnings};
 }
 const version=raw.schemaVersion?String(raw.schemaVersion):'1.0';
 const duration=Number(raw.duration);
 if(!Number.isFinite(duration)||duration<5||duration>300){
  errors.push('duration debe ser un número entre 5 y 300 segundos.');
 }
 const chars=Array.isArray(raw.characters)?raw.characters:[];
 if(!chars.length)errors.push('characters debe contener al menos 1 personaje.');
 if(chars.length>MAX_ACTORS)warnings.push(`characters excede el máximo (${MAX_ACTORS}); se truncará.`);

 const seenCharIds=new Set();
 const normChars=chars.slice(0,MAX_ACTORS).map((c,i)=>{
  const id=typeof c?.id==='string'&&c.id.trim()?c.id.trim():'actor_'+i;
  if(seenCharIds.has(id))warnings.push(`Personaje con id duplicado: "${id}".`);
  seenCharIds.add(id);
  if(c?.style&&!Object.hasOwn(haircuts,c.style))warnings.push(`Peinado desconocido en personaje #${i}: "${c.style}".`);
  if(c?.outfit&&!Object.hasOwn(outfits,c.outfit))warnings.push(`Vestuario desconocido en personaje #${i}: "${c.outfit}".`);
  return {id,name:c?.name??''};
 });

 const objIds=new Set();
 if(Array.isArray(raw.objects)){
  raw.objects.forEach((o,i)=>{
   if(!o||typeof o!=='object')return;
   const id=typeof o.id==='string'&&o.id.trim()?o.id.trim():'obj_'+(i+1);
   if(objIds.has(id))warnings.push(`Objeto con id duplicado: "${id}".`);
   objIds.add(id);
   if(o.type&&!Object.hasOwn(objectTypes,o.type))warnings.push(`Tipo de objeto desconocido "${o.type}" en "${id}".`);
   if(o.owner!==undefined&&o.owner!==null&&o.owner!==-1&&resolveActorIndex(normChars,o.owner)<0){
    warnings.push(`Propietario inexistente "${o.owner}" en objeto "${id}".`);
   }
  });
 }

 const caps=Array.isArray(raw.captions)?raw.captions:[];
 if(!caps.length)errors.push('captions debe contener al menos una escena.');

 const sorted=[...caps].map((q,idx)=>({q,idx})).sort((a,b)=>(+a.q?.start||0)-(+b.q?.start||0));
 for(let i=0;i<sorted.length;i++){
  const {q,idx}=sorted[i];
  const s=+q?.start, e=+q?.end;
  if(!Number.isFinite(s)||!Number.isFinite(e)||e<=s){
   errors.push(`Escena #${idx+1} tiene intervalo inválido (start=${q?.start}, end=${q?.end}).`);
   continue;
  }
  if(Number.isFinite(duration)&&e>duration+.01){
   warnings.push(`Escena #${idx+1} termina (${e}s) después de duration (${duration}s).`);
  }
  if(i>0){
   const prev=sorted[i-1].q;
   if(Number.isFinite(+prev?.end)&&s<+prev.end-.001){
    warnings.push(`Solapamiento temporal entre escena #${sorted[i-1].idx+1} y #${idx+1} (${s}s < ${prev.end}s).`);
   }
  }
  if(q.speaker!==undefined&&q.speaker!==-1&&q.speaker!==null){
   if(resolveActorIndex(normChars,q.speaker)<0){
    warnings.push(`Escena #${idx+1} referencia speaker inexistente: "${q.speaker}".`);
   }
  }
  if(q.camera&&!Object.hasOwn(cameras,q.camera)&&cameraTarget(q.camera,normChars.length)<0){
   warnings.push(`Escena #${idx+1} usa cámara desconocida: "${q.camera}".`);
  }
  if(q.light&&!Object.hasOwn(lights,q.light))warnings.push(`Escena #${idx+1} usa luz desconocida: "${q.light}".`);
  if(q.lightTo&&!Object.hasOwn(lights,q.lightTo))warnings.push(`Escena #${idx+1} usa lightTo desconocido: "${q.lightTo}".`);
  if(q.weather&&!Object.hasOwn(weathers,q.weather))warnings.push(`Escena #${idx+1} usa clima desconocido: "${q.weather}".`);
  if(q.filter&&!Object.hasOwn(filters,q.filter))warnings.push(`Escena #${idx+1} usa filtro desconocido: "${q.filter}".`);
  if(q.sfx&&!Object.hasOwn(sfxList,q.sfx))warnings.push(`Escena #${idx+1} usa SFX desconocido: "${q.sfx}".`);
  if(q.ambience&&!Object.hasOwn(ambiences,q.ambience))warnings.push(`Escena #${idx+1} usa ambiente desconocido: "${q.ambience}".`);
  if(q.voiceStyle&&!Object.hasOwn(voiceStyles,q.voiceStyle))warnings.push(`Escena #${idx+1} usa voiceStyle desconocido: "${q.voiceStyle}".`);
  if(q.world&&!Object.hasOwn(worldArchetypes,q.world)&&!(Array.isArray(raw.worlds)&&raw.worlds.some(w=>w?.id===q.world))){
   warnings.push(`Escena #${idx+1} referencia escenario desconocido: "${q.world}".`);
  }
  if(Array.isArray(q.fx)){
   q.fx.forEach((f,fi)=>{if(!f?.type||!Object.hasOwn(fxTypes,f.type))warnings.push(`FX desconocido "${f?.type}" en escena #${idx+1} (#${fi+1}).`);});
  }
  if(Array.isArray(q.actions)){
   q.actions.forEach((a,ai)=>{if(a&&!Object.hasOwn(actions,a))warnings.push(`Acción desconocida "${a}" en escena #${idx+1}, actor ${ai}.`);});
  }
  if(Array.isArray(q.expressions)){
   q.expressions.forEach((ex,ai)=>{if(ex&&!Object.hasOwn(expressions,ex))warnings.push(`Expresión desconocida "${ex}" en escena #${idx+1}, actor ${ai}.`);});
  }
  if(Array.isArray(q.interactions)){
   q.interactions.forEach((it,ii)=>{
    if(!it?.type||!Object.hasOwn(interactionTypes,it.type)){
     warnings.push(`Interacción desconocida "${it?.type}" en escena #${idx+1} (#${ii+1}).`);
    }else if(it.type!=='changeOutfit'&&it.objectId&&!objIds.has(it.objectId)){
     warnings.push(`Interacción en escena #${idx+1} referencia objeto inexistente "${it.objectId}".`);
    }
   });
  }
 }

 if(Array.isArray(raw.events)){
  raw.events.forEach((ev,i)=>{
   if(!ev?.type||!Object.hasOwn(eventTypes,ev.type)){
    warnings.push(`Evento #${i+1} tiene tipo desconocido: "${ev?.type}".`);
   }else if(ev.type!=='actorLayer'&&ev.type!=='changeOutfit'&&ev.objectId&&!objIds.has(ev.objectId)){
    warnings.push(`Evento #${i+1} referencia objeto inexistente "${ev.objectId}".`);
   }
  });
 }

 return {ok:errors.length===0,schemaVersion:version,errors,warnings};
}
