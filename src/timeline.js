// M2 Multilayer Timeline: resolves chained events (after: eventId),
// independent per-actor performance layers, chained reactions, interruptions,
// dramatic silences, and mid-scene camera alternation.
import {resolveActorIndex,normalizeInteraction,interactionTypes} from './world-state.js';
import {crowdModes,roomBounds} from './zones.js';

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

export const audioTracks={
 laughs:'Risas / Público',
 sfx:'Efectos (SFX)',
 ambience:'Ambiente',
 music:'Música'
};

const LAUGH_TRACK_SOUNDS=new Set(['laugh','applause','crowdGasp','crowdMurmur','crowdPanic']);

export const eventTypes={
 turnOn:interactionTypes.turnOn,turnOff:interactionTypes.turnOff,
 actorLayer:'Capa de actuación independiente (caminar + brazos + cabeza + torso + mirar + emoción)',
 reaction:'Reacción encadenada de un personaje (expresión, gesto, mirada y emote)',
 interrupt:'Interrupción en medio de un diálogo con gesto, mirada del grupo y texto propio',
 silence:'Silencio dramático o pausa cómica con tensión y control de cámara',
 cameraCut:'Cambio de cámara dentro de un plano (alternar diálogo, reacción y detalle)',
 crowd:'Control de multitud (chismear, correr, pánico, curiosear, celebrar, etc.)',
 audio:'Evento de audio en pista independiente (risas, SFX, ambiente o música) con volumen y ducking automático',
 give:'Entregar objeto',
 pickup:'Recoger objeto',
 drop:'Dejar objeto en escena',
 moveObject:'Mover objeto',
 break:'Romper objeto',
 open:'Abrir puerta / contenedor',
 close:'Cerrar puerta / contenedor',
 hide:'Ocultar objeto',
 show:'Mostrar objeto',
 occupy:'Marcar mueble ocupado',
 vacate:'Marcar mueble libre',
 store:'Guardar objeto (bolsillo o contenedor)',
 retrieve:'Sacar objeto guardado (bolsillo o contenedor)',
 switchHand:'Cambiar objeto de mano (izquierda / derecha)',
 consume:'Consumir objeto',
 lock:'Cerrar con llave',
 unlock:'Abrir con llave',
 useDoor:'Cruzar puerta',
 ageCharacter:'Cambiar edad de personaje',
 changeOutfit:'Cambiar vestimenta persistente',
 vehicleMove:'Mover vehículo por trayectoria',
 boardVehicle:'Subir personaje a vehículo',
 exitVehicle:'Bajar personaje de vehículo',
 vehicleLights:'Encender/apagar luces de vehículo',
 anchor:'Anclar personaje a mueble (sentarse/acostarse/apoyarse)',
 releaseAnchor:'Soltar anclaje de mueble (levantarse)'
};

// Resolve `after`, `cue`, and `afterCue` dependencies between events deterministically (multi-pass topological cap).
export function normalizeEvents(rawEvents,characters,duration,captions=[]){
 if(!Array.isArray(rawEvents)||!rawEvents.length)return [];
 const cueMap=new Map((Array.isArray(captions)?captions:[]).filter(q=>q&&typeof q.id==='string').map(q=>[q.id,q]));
 const resolved=new Map();
 const pending=rawEvents.filter(e=>e&&typeof e==='object').map((e,i)=>({
  raw:e,
  id:typeof e.id==='string'&&e.id.trim()?e.id.trim():'ev_'+(i+1)
 }));

 const inputOrder=new Map(pending.map((item,i)=>[item.id,i]));
 const out=[];
 for(let pass=0;pass<6&&pending.length;pass++){
  for(let i=pending.length-1;i>=0;i--){
   const item=pending[i], e=item.raw;
   const afterId=typeof e.after==='string'?e.after.trim():'';
   if(afterId&&!resolved.has(afterId)&&pass<5)continue;
   const cueRef=typeof (e.cue??e.cueId)==='string'?(e.cue??e.cueId).trim():'';
   const afterCueRef=typeof e.afterCue==='string'?e.afterCue.trim():'';
   const delay=Number.isFinite(+e.delay)?Math.max(0,+e.delay):0;
   const offset=Number.isFinite(+e.offset)?+e.offset:0;
   const atPercent=Number.isFinite(+e.atPercent)?clamp(+e.atPercent,0,1):null;
   let start;
   let anchorMeta=null;
   if(cueRef&&cueMap.has(cueRef)){
    const ac=cueMap.get(cueRef);
    const pct=atPercent??0;
    start=clamp(ac.start+(ac.end-ac.start)*pct+offset,0,duration);
    anchorMeta={cue:cueRef,...(atPercent!==null?{atPercent:pct}:{}),...(offset?{offset}:{})};
   }else if(afterCueRef&&cueMap.has(afterCueRef)){
    const ac=cueMap.get(afterCueRef);
    start=clamp(ac.end+delay+offset,0,duration);
    anchorMeta={afterCue:afterCueRef,...(delay?{delay}:{}),...(offset?{offset}:{})};
   }else{
    const baseStart=afterId&&resolved.has(afterId)?resolved.get(afterId).end:0;
    start=clamp(Number.isFinite(+e.start)?+e.start:Number.isFinite(+e.at)?+e.at:baseStart+delay,0,duration);
   }
   const dur=Number.isFinite(+e.duration)?Math.max(0,+e.duration):null;
   const defaultDur=e.type==='reaction'?1.2:e.type==='interrupt'?1.6:e.type==='silence'?1.4:e.type==='cameraCut'?2.0:e.type==='audio'?(e.track==='ambience'?4.0:(e.track==='laughs'||LAUGH_TRACK_SOUNDS.has(e.sound)?2.4:1.4)):(e.type==='actorLayer'&&Array.isArray(e.moveTo)?1.8:0);
   const explicitEnd=!anchorMeta&&Number.isFinite(+e.end)?+e.end:null;
   const end=clamp(explicitEnd!==null?explicitEnd:(dur!==null?start+dur:start+defaultDur),start,duration);

   let norm=null;
   if(Object.hasOwn(interactionTypes,e.type)){
    norm=normalizeInteraction({...e,at:start,end},characters,start,end);
    if(norm)norm.id=item.id;
   }else if(e.type==='actorLayer'){
    const actor=resolveActorIndex(characters,e.actor);
    if(actor>=0){
     const bounds=roomBounds(captions.find(q=>q.start<=start&&start<q.end)?.world);
     const toPt=Array.isArray(e.moveTo)&&e.moveTo.length>=2&&Number.isFinite(+e.moveTo[0])&&Number.isFinite(+e.moveTo[1])
      ?[+clamp(+e.moveTo[0],-(bounds?.width??6),bounds?.width??5.6).toFixed(3),+clamp(+e.moveTo[1],bounds?.back??-1.22,2.96).toFixed(3)]:null;
     const fromPt=Array.isArray(e.moveFrom)&&e.moveFrom.length>=2&&Number.isFinite(+e.moveFrom[0])&&Number.isFinite(+e.moveFrom[1])
      ?[+clamp(+e.moveFrom[0],-(bounds?.width??6),bounds?.width??5.6).toFixed(3),+clamp(+e.moveFrom[1],bounds?.back??-1.22,2.96).toFixed(3)]:null;
     norm={
      id:item.id,
      type:'actorLayer',
      start,end:Math.max(start+.05,end),
      actor,
      locomotion:typeof e.locomotion==='string'?e.locomotion:null,
      upperAction:typeof e.upperAction==='string'?e.upperAction:null,
      headAction:typeof e.headAction==='string'?e.headAction:null,
      torsoAction:typeof e.torsoAction==='string'?e.torsoAction:null,
      expression:typeof e.expression==='string'?e.expression:null,
      intensity:e.intensity!=null&&Number.isFinite(+e.intensity)?clamp(+e.intensity,.2,2):null,
      prop:typeof e.prop==='string'?e.prop:null,
      emote:typeof e.emote==='string'?e.emote:null,
      lookAt:e.lookAt??null,
      ...(toPt?{moveTo:toPt}:{}),
      ...(fromPt?{moveFrom:fromPt}:{})
     };
    }
   }else if(e.type==='reaction'){
    const actor=resolveActorIndex(characters,e.actor);
    if(actor>=0){
     norm={
      id:item.id,
      type:'reaction',
      start,end:Math.max(start+.05,end),
      actor,
      upperAction:typeof (e.upperAction||e.action)==='string'?(e.upperAction||e.action):null,
      headAction:typeof e.headAction==='string'?e.headAction:null,
      torsoAction:typeof e.torsoAction==='string'?e.torsoAction:null,
      expression:typeof e.expression==='string'?e.expression:'shock',
      intensity:e.intensity!=null&&Number.isFinite(+e.intensity)?clamp(+e.intensity,.2,2):1.2,
      emote:typeof e.emote==='string'?e.emote:null,
      lookAt:e.lookAt??null
     };
    }
   }else if(e.type==='interrupt'){
    const actor=resolveActorIndex(characters,e.actor);
    if(actor>=0){
     const target=e.target!==undefined&&e.target!==null?resolveActorIndex(characters,e.target):-1;
     norm={
      id:item.id,
      type:'interrupt',
      start,end:Math.max(start+.1,end),
      actor,
      target,
      text:typeof e.text==='string'?e.text.slice(0,320):'',
      upperAction:typeof (e.upperAction||e.action)==='string'?(e.upperAction||e.action):'interrupt',
      expression:typeof e.expression==='string'?e.expression:'determined',
      emote:typeof e.emote==='string'?e.emote:'excl',
      camera:typeof e.camera==='string'?e.camera:''
     };
    }
   }else if(e.type==='silence'){
    const target=e.target!==undefined&&e.target!==null?resolveActorIndex(characters,e.target):-1;
    norm={
     id:item.id,
     type:'silence',
     start,end:Math.max(start+.15,end),
     tension:['awkward','tense','comic'].includes(e.tension)?e.tension:'awkward',
     target,
     emote:typeof e.emote==='string'?e.emote:(e.tension==='comic'?'sweat':'none'),
     camera:typeof e.camera==='string'?e.camera:''
    };
   }else if(e.type==='cameraCut'){
    const actor=e.actor!==undefined&&e.actor!==null?resolveActorIndex(characters,e.actor):
     (e.target!==undefined&&e.target!==null?resolveActorIndex(characters,e.target):-1);
    norm={
     id:item.id,
     type:'cameraCut',
     start,end:Math.max(start+.1,end),
     camera:typeof e.camera==='string'&&e.camera.trim()?e.camera.trim():'reaction',
     actor,
     focusObject:typeof e.focusObject==='string'?e.focusObject.trim():'',
     move:typeof e.move==='string'?e.move:'',
     zoom:e.zoom!=null&&Number.isFinite(+e.zoom)?clamp(+e.zoom,.7,1.8):null
    };
   }else if(e.type==='crowd'){
    const mode=Object.hasOwn(crowdModes,e.mode)?e.mode:'normal';
    norm={
     id:item.id,
     type:'crowd',
     start,end:Math.max(start+.05,end),
     mode,
     speed:e.speed!=null&&Number.isFinite(+e.speed)?clamp(+e.speed,.2,3):null,
     density:e.density!=null&&Number.isFinite(+e.density)?clamp(+e.density,0,1):null,
     focus:e.focus==='actors'||e.focus===undefined||e.focus===null?null:(Number.isFinite(+e.focus)?clamp(+e.focus,-10,10):null)
    };
   }else if(e.type==='audio'){
    const sound=typeof (e.sound||e.sfx||e.ambience)==='string'?(e.sound||e.sfx||e.ambience).trim():'';
    if(sound&&sound!=='none'){
     const rawTrack=typeof e.track==='string'?e.track.trim():'';
     const track=Object.hasOwn(audioTracks,rawTrack)?rawTrack:(LAUGH_TRACK_SOUNDS.has(sound)?'laughs':(e.ambience?'ambience':'sfx'));
     norm={
      id:item.id,
      type:'audio',
      track,
      sound,
      start,end:Math.max(start+.1,end),
      gain:e.gain!=null&&Number.isFinite(+e.gain)?clamp(+e.gain,0,1.5):1,
      pan:e.pan!=null&&Number.isFinite(+e.pan)?clamp(+e.pan,-1,1):0,
      duck:e.duck!==false
     };
    }
   }
   if(norm){
    if(anchorMeta){
     Object.assign(norm,anchorMeta);
     if(dur!==null)norm.duration=dur;
    }
    resolved.set(item.id,{start,end:norm.end??end});
    out.push(norm);
   }
   pending.splice(i,1);
  }
 }
 out.sort((a,b)=>(a.start??a.at??0)-(b.start??b.at??0)||inputOrder.get(a.id)-inputOrder.get(b.id));
 return out;
}

// Normalize per-scene layer overrides (cue.layers = [{locomotion, upperAction, expression, lookAt, prop, emote}, ...])
export function normalizeCueLayers(rawLayers,count){
 if(!Array.isArray(rawLayers))return null;
 return Array.from({length:count},(_,i)=>{
  const l=rawLayers[i];
  if(!l||typeof l!=='object')return null;
  return {
   locomotion:typeof l.locomotion==='string'?l.locomotion:null,
   upperAction:typeof l.upperAction==='string'?l.upperAction:null,
   headAction:typeof l.headAction==='string'?l.headAction:null,
   torsoAction:typeof l.torsoAction==='string'?l.torsoAction:null,
   expression:typeof l.expression==='string'?l.expression:null,
   intensity:l.intensity!=null&&Number.isFinite(+l.intensity)?clamp(+l.intensity,.2,2):null,
   prop:typeof l.prop==='string'?l.prop:null,
   emote:typeof l.emote==='string'?l.emote:null,
   lookAt:l.lookAt??null
  };
 });
}

// Resolve active actor layers at time t by combining cue.layers and active project.events
// (actorLayer, reaction, interrupt, silence).
export function evaluateActorLayers(project,cue,t){
 const count=project.characters.length;
 const out=Array.from({length:count},(_,i)=>{
  const cl=cue?.layers?.[i];
  return cl?{...cl}:{locomotion:null,upperAction:null,headAction:null,torsoAction:null,expression:null,intensity:null,prop:null,emote:null,lookAt:null};
 });
 if(Array.isArray(project.events)){
  for(const ev of project.events){
   if(t<ev.start||t>=ev.end)continue;
   if(ev.type==='actorLayer'||ev.type==='reaction'){
    const dst=out[ev.actor];
    if(!dst)continue;
    if(ev.locomotion)dst.locomotion=ev.locomotion;
    if(ev.upperAction)dst.upperAction=ev.upperAction;
    if(ev.headAction)dst.headAction=ev.headAction;
    if(ev.torsoAction)dst.torsoAction=ev.torsoAction;
    if(ev.expression)dst.expression=ev.expression;
    if(ev.intensity!==null&&ev.intensity!==undefined)dst.intensity=ev.intensity;
    if(ev.prop)dst.prop=ev.prop;
    if(ev.emote)dst.emote=ev.emote;
    if(ev.lookAt!==null&&ev.lookAt!==undefined)dst.lookAt=ev.lookAt;
   }else if(ev.type==='interrupt'){
    const dst=out[ev.actor];
    if(dst){
     if(ev.upperAction)dst.upperAction=ev.upperAction;
     if(ev.expression)dst.expression=ev.expression;
     if(ev.emote)dst.emote=ev.emote;
     if(ev.target>=0)dst.lookAt=ev.target;
    }
    // Interrupted target reacts in surprise and turns toward the interrupter
    if(ev.target>=0&&out[ev.target]){
     if(!out[ev.target].expression)out[ev.target].expression='shock';
     out[ev.target].lookAt=ev.actor;
    }
   }else if(ev.type==='silence'){
    if(ev.target>=0&&out[ev.target]){
     if(!out[ev.target].expression)out[ev.target].expression=ev.tension==='tense'?'suspicious':'deadpan';
     if(ev.emote&&ev.emote!=='none'&&!out[ev.target].emote)out[ev.target].emote=ev.emote;
    }else if(ev.tension==='comic'||ev.tension==='awkward'){
     for(let i=0;i<count;i++){
      if(!out[i].expression)out[i].expression='deadpan';
     }
    }
   }
  }
 }
 return out;
}

// Evaluate active narrative overrides at time t (interruption, dramatic silence, mid-scene cameraCut).
export function evaluateNarrativeState(project,t){
 let interrupt=null, silence=null, cameraCut=null;
 if(!Array.isArray(project?.events))return {interrupt,silence,cameraCut};
 for(const ev of project.events){
  if(t<ev.start||t>=ev.end)continue;
  if(ev.type==='interrupt')interrupt=ev;
  else if(ev.type==='silence')silence=ev;
  else if(ev.type==='cameraCut')cameraCut=ev;
 }
 return {interrupt,silence,cameraCut};
}

// Resolve active mid-scene crowd event at time t (returns latest active crowd event or null).
export function evaluateCrowdEvent(project,t){
 if(!Array.isArray(project?.events))return null;
 let active=null;
 for(const ev of project.events){
  if(ev.type!=='crowd')continue;
  if(t>=ev.start&&t<ev.end)active=ev;
 }
 return active;
}
