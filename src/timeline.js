// M2 Multilayer Timeline: resolves chained events (after: eventId) and
// independent per-actor performance layers (locomotion, upperAction, expression, lookAt, prop).
import {resolveActorIndex,normalizeInteraction,interactionTypes} from './world-state.js';
import {crowdModes} from './zones.js';

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

export const eventTypes={
 turnOn:interactionTypes.turnOn,turnOff:interactionTypes.turnOff,
 actorLayer:'Capa de actuación independiente (caminar + brazos + cabeza + torso + mirar + emoción)',
 crowd:'Control de multitud (chismear, correr, pánico, curiosear, celebrar, etc.)',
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
 changeOutfit:'Cambiar vestimenta persistente',
 vehicleMove:'Mover vehículo por trayectoria',
 boardVehicle:'Subir personaje a vehículo',
 exitVehicle:'Bajar personaje de vehículo',
 vehicleLights:'Encender/apagar luces de vehículo',
 anchor:'Anclar personaje a mueble (sentarse/acostarse/apoyarse)',
 releaseAnchor:'Soltar anclaje de mueble (levantarse)'
};

// Resolve `after` dependencies between events deterministically (single pass + topological cap).
export function normalizeEvents(rawEvents,characters,duration){
 if(!Array.isArray(rawEvents)||!rawEvents.length)return [];
 const resolved=new Map();
 const pending=rawEvents.filter(e=>e&&typeof e==='object').map((e,i)=>({
  raw:e,
  id:typeof e.id==='string'&&e.id.trim()?e.id.trim():'ev_'+(i+1)
 }));

 const inputOrder=new Map(pending.map((item,i)=>[item.id,i]));
 const out=[];
 for(let pass=0;pass<4&&pending.length;pass++){
  for(let i=pending.length-1;i>=0;i--){
   const item=pending[i], e=item.raw;
   const afterId=typeof e.after==='string'?e.after.trim():'';
   if(afterId&&!resolved.has(afterId)&&pass<3)continue;
   const baseStart=afterId&&resolved.has(afterId)?resolved.get(afterId).end:0;
   const delay=Number.isFinite(+e.delay)?Math.max(0,+e.delay):0;
   const start=clamp(Number.isFinite(+e.start)?+e.start:Number.isFinite(+e.at)?+e.at:baseStart+delay,0,duration);
   const dur=Number.isFinite(+e.duration)?Math.max(0,+e.duration):null;
   const end=clamp(Number.isFinite(+e.end)?+e.end:(dur!==null?start+dur:start),start,duration);

   let norm=null;
   if(Object.hasOwn(interactionTypes,e.type)){
    norm=normalizeInteraction({...e,at:start,end},characters,start,end);
    if(norm)norm.id=item.id;
   }else if(e.type==='actorLayer'){
    const actor=resolveActorIndex(characters,e.actor);
    if(actor>=0){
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
      lookAt:e.lookAt??null
     };
    }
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
   }
   if(norm){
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

// Resolve active actor layers at time t by combining cue.layers and active project.events (actorLayer).
export function evaluateActorLayers(project,cue,t){
 const count=project.characters.length;
 const out=Array.from({length:count},(_,i)=>{
  const cl=cue?.layers?.[i];
  return cl?{...cl}:{locomotion:null,upperAction:null,headAction:null,torsoAction:null,expression:null,intensity:null,prop:null,emote:null,lookAt:null};
 });
 if(Array.isArray(project.events)){
  for(const ev of project.events){
   if(ev.type!=='actorLayer')continue;
   if(t<ev.start||t>=ev.end)continue;
   const dst=out[ev.actor];
   if(!dst)continue;
   if(ev.locomotion)dst.locomotion=ev.locomotion;
   if(ev.upperAction)dst.upperAction=ev.upperAction;
   if(ev.headAction)dst.headAction=ev.headAction;
   if(ev.torsoAction)dst.torsoAction=ev.torsoAction;
   if(ev.expression)dst.expression=ev.expression;
   if(ev.intensity!==null)dst.intensity=ev.intensity;
   if(ev.prop)dst.prop=ev.prop;
   if(ev.emote)dst.emote=ev.emote;
   if(ev.lookAt!==null&&ev.lookAt!==undefined)dst.lookAt=ev.lookAt;
  }
 }
 return out;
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
