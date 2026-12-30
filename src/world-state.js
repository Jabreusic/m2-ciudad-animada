// M2 World State & Narrative Continuity Engine (100% deterministic at any time t).
// Tracks persistent object ownership, dual-hand placement (left/right), containers & inventory,
// coherent per-object actions, open/closed/powered/broken states, and persistent character changes.

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};

import {home,isHome,hasDoor} from './home-catalog.js';
import {frontDoor} from './exteriores.js';
import {
 getObjectSpec,
 getObjectTypesMap,
 isHandheldObject,
 isContainerObject,
 hasHingeObject,
 hasPowerObject,
 canPerformAction
} from './object-catalog.js';

export const objectTypes=getObjectTypesMap();

export const interactionTypes={
 turnOn:'Encender aparato',
 turnOff:'Apagar aparato',
 give:'Entregar objeto a otro personaje',
 pickup:'Recoger objeto del escenario',
 drop:'Dejar objeto en el escenario',
 moveObject:'Desplazar objeto en el escenario',
 break:'Romper objeto (restos persistentes)',
 open:'Abrir puerta o contenedor',
 close:'Cerrar puerta o contenedor',
 hide:'Ocultar objeto',
 show:'Mostrar objeto',
 occupy:'Marcar mueble como ocupado',
 vacate:'Marcar mueble como libre',
 store:'Guardar objeto (bolsillo o contenedor)',
 retrieve:'Sacar objeto guardado (bolsillo o contenedor)',
 switchHand:'Cambiar objeto de mano (izquierda / derecha)',
 consume:'Consumir alimento, bebida o cigarro',
 lock:'Bloquear con cerradura',
 unlock:'Desbloquear cerradura',
 useDoor:'Entrar o salir por una puerta real',
 ageCharacter:'Salto temporal / Envejecer personaje',
 changeOutfit:'Cambiar vestimenta persistente',
 vehicleMove:'Mover vehículo por trayectoria',
 boardVehicle:'Subir personaje a vehículo',
 exitVehicle:'Bajar personaje de vehículo',
 vehicleLights:'Encender/apagar luces de vehículo',
 anchor:'Anclar personaje a mueble (sentarse/acostarse/apoyarse)',
 releaseAnchor:'Soltar anclaje de mueble (levantarse)'
};

export function resolveActorIndex(characters,ref){
 if(Number.isInteger(ref)&&ref>=0&&ref<characters.length)return ref;
 if(typeof ref==='string'&&ref.trim()){
  const key=ref.trim().toLowerCase();
  const byId=characters.findIndex(c=>String(c.id||'').toLowerCase()===key);
  if(byId>=0)return byId;
  const byName=characters.findIndex(c=>String(c.name||'').toLowerCase()===key);
  if(byName>=0)return byName;
  if(/^\d+$/.test(key)){
   const n=+key;
   if(n>=0&&n<characters.length)return n;
  }
 }
 return -1;
}

export function normalizeObject(raw={},index=0,characters=[]){
 const type=Object.hasOwn(objectTypes,raw.type)?raw.type:'custom';
 const spec=getObjectSpec(type);
 const id=typeof raw.id==='string'&&raw.id.trim()?raw.id.trim().slice(0,40):'obj_'+(index+1);
 const rawOwner=raw.owner===null||raw.owner===undefined||raw.owner===-1?-1:resolveActorIndex(characters,raw.owner);
 const owner=(isHome(type)||!isHandheldObject(type))?-1:rawOwner;
 const hand=raw.hand==='left'||raw.hand==='right'?raw.hand:'auto';
 const containerId=typeof raw.containerId==='string'?raw.containerId.trim().slice(0,40):'';
 const defaultState=containerId?'stored':(type==='door'||type==='elevator'||type==='wardrobe'||type==='drawerCabinet'?'closed':'intact');
 const state=['intact','open','closed','broken','hidden','occupied','stored','consumed'].includes(raw.state)?raw.state:defaultState;
 const parts=Array.isArray(raw.parts)?raw.parts.slice(0,32).filter(p=>p&&typeof p==='object').map(p=>({
  shape:['box','cylinder','cone','sphere'].includes(p.shape)?p.shape:'box',
  x:Number.isFinite(+p.x)?+p.x:0,y:Number.isFinite(+p.y)?+p.y:0,z:Number.isFinite(+p.z)?+p.z:0,
  w:Number.isFinite(+p.w)?clamp(+p.w,.02,6):.25,h:Number.isFinite(+p.h)?clamp(+p.h,.02,6):.25,d:Number.isFinite(+p.d)?clamp(+p.d,.02,6):.25,
  color:typeof p.color==='string'&&/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#d9b26f',
  rotY:Number.isFinite(+p.rotY)?+p.rotY:0
 })):undefined;
 return {
  id,
  type,
  label:String(raw.label??objectTypes[type]).slice(0,36),
  color:typeof raw.color==='string'&&/^#[0-9a-f]{6}$/i.test(raw.color)?raw.color:(home[type]?.[1]??spec.color??'#e8b85a'),
  owner:containerId?-1:owner,
  ...(hand!=='auto'?{hand}:{}),
  ...(containerId?{containerId}:{}),
  yaw:Number.isFinite(+raw.yaw)?clamp(+raw.yaw,-180,180):0,
  scale:Number.isFinite(+raw.scale)?clamp(+raw.scale,.3,2.5):1,
  ...(Number.isFinite(+raw.fill)?{fill:clamp(+raw.fill,0,1)}:{}),
  ...(Number.isFinite(+raw.mass)&&+raw.mass>0?{mass:clamp(+raw.mass,.05,40)}:{}),
  powered:hasPowerObject(type)&&raw.powered===true,
  locked:raw.locked===true,
  setting:typeof raw.setting==='string'?raw.setting:'',
  world:typeof raw.world==='string'?raw.world.trim():'',
  ...(parts?.length?{parts}:{}),
  ...(typeof raw.sprite==='string'&&raw.sprite.trim()?{sprite:raw.sprite.trim().slice(0,250000)}:{}),
  ...(raw.anchor&&typeof raw.anchor==='object'?{anchor:raw.anchor}:{}),
  ...(raw.collider&&typeof raw.collider==='object'?{collider:{w:clamp(+raw.collider.w||.5,.1,6),d:clamp(+raw.collider.d||.5,.1,6)}}:{}),
  x:Number.isFinite(+raw.x)?clamp(+raw.x,-8,8):0,
  y:Number.isFinite(+raw.y)?clamp(+raw.y,0,4):.15,
  z:Number.isFinite(+raw.z)?clamp(+raw.z,-4.2,4.5):-.2,
  zone:Number.isInteger(raw.zone)?raw.zone:-1,
  space:typeof raw.space==='string'?raw.space:'any',
  state
 };
}

export function normalizeInteraction(raw={},characters=[],defaultTime=0,defaultEnd=null){
 if(!raw||typeof raw!=='object')return null;
 const type=Object.hasOwn(interactionTypes,raw.type)?raw.type:null;
 if(!type)return null;
 const at=Number.isFinite(+raw.at)?Math.max(0,+raw.at):Number.isFinite(+raw.start)?Math.max(0,+raw.start):defaultTime;
 const end=Number.isFinite(+raw.end)?Math.max(at,+raw.end):(defaultEnd!==null?Math.max(at,defaultEnd):at);
 const actor=resolveActorIndex(characters,raw.actor??raw.from);
 const targetActor=resolveActorIndex(characters,raw.to??raw.targetActor);
 const num=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(+v)?+v:null;
 const nx=num(raw.x), ny=num(raw.y), nz=num(raw.z), nex=num(raw.endX), ney=num(raw.endY), nez=num(raw.endZ), nyaw=num(raw.yaw), nEndYaw=num(raw.endYaw);
 const hand=raw.hand==='left'||raw.hand==='right'?raw.hand:null;
 const containerId=typeof raw.containerId==='string'?raw.containerId.trim()
  :typeof raw.container==='string'?raw.container.trim()
  :typeof raw.in==='string'?raw.in.trim()
  :typeof raw.fromContainer==='string'?raw.fromContainer.trim():'';
 return {
  type,
  at,
  end,
  objectId:typeof raw.objectId==='string'?raw.objectId.trim():typeof raw.object==='string'?raw.object.trim():'',
  actor,
  to:targetActor,
  ...(hand?{hand}:{}),
  ...(containerId?{containerId}:{}),
  x:nx!==null?clamp(nx,-24,24):null,
  y:ny!==null?clamp(ny,0,4):null,
  z:nz!==null?clamp(nz,-4,5):null,
  endX:nex!==null?clamp(nex,-24,24):null,
  endY:ney!==null?clamp(ney,0,4):null,
  endZ:nez!==null?clamp(nez,-4,5):null,
  yaw:nyaw,
  ...(type==='moveObject'&&nEndYaw!==null?{endYaw:nEndYaw}:{}),
  vehicleId:typeof raw.vehicleId==='string'?raw.vehicleId.trim():'',
  seat:raw.seat!==null&&raw.seat!==undefined&&Number.isInteger(+raw.seat)?+raw.seat:null,
  lights:typeof raw.lights==='boolean'?raw.lights:null,
  anchorId:typeof raw.anchorId==='string'?raw.anchorId.trim():typeof raw.anchor==='string'?raw.anchor.trim():'',
  mode:typeof raw.mode==='string'?raw.mode.trim():null,
  outfit:typeof raw.outfit==='string'?raw.outfit:null,
  bottom:typeof raw.bottom==='string'?raw.bottom:null,
  shoes:typeof raw.shoes==='string'?raw.shoes:null,
  headwear:typeof raw.headwear==='string'?raw.headwear:null,
  eyewear:typeof raw.eyewear==='string'?raw.eyewear:null,
  accessory:typeof raw.accessory==='string'?raw.accessory:null,
  style:typeof raw.style==='string'?raw.style:null,
  facialHair:typeof raw.facialHair==='string'?raw.facialHair:null,
  color:typeof raw.color==='string'&&/^#[0-9a-f]{6}$/i.test(raw.color)?raw.color:null,
  pants:typeof raw.pants==='string'&&/^#[0-9a-f]{6}$/i.test(raw.pants)?raw.pants:null,
  cap:typeof raw.cap==='boolean'?raw.cap:null,
  glasses:typeof raw.glasses==='boolean'?raw.glasses:null,
  earrings:typeof raw.earrings==='boolean'?raw.earrings:null,
  freckles:typeof raw.freckles==='boolean'?raw.freckles:null,
  direction:raw.direction==='enter'||raw.direction==='exit'?raw.direction:'exit',
  age:['kid','adult','elder'].includes(raw.age)?raw.age:null,
  hair:typeof raw.hair==='string'&&/^#[0-9a-f]{6}$/i.test(raw.hair)?raw.hair:null,
  size:raw.size!==null&&raw.size!==undefined&&Number.isFinite(+raw.size)?clamp(+raw.size,.72,1.22):null
 };
}

// Collect all interactions from project.events and captions[].interactions in deterministic chronological order.
function collectInteractions(project){
 const list=[];
 if(Array.isArray(project.events)){
  for(const ev of project.events){
   if(ev&&ev.type&&Object.hasOwn(interactionTypes,ev.type)){
    list.push(ev);
   }
  }
 }
 if(Array.isArray(project.captions)){
  for(const cue of project.captions){
   if(Array.isArray(cue.interactions)){
    for(const it of cue.interactions)list.push(it);
   }
  }
 }
 list.sort((a,b)=>(a.at-b.at)||(a.end-b.end));
 return list;
}

export function evaluateWorldState(project,t,set=null){
 const count=project.characters.length;
 const objects=new Map();
 // Preserve each item's position if a neighbour is removed or time is scrubbed.
 function reserveSlot(obj,container){
  if(!['drawerCabinet','cashRegister'].includes(container?.type))return;
  const taken=new Set();
  for(const other of objects.values())if(other!==obj&&other.containerId===container.id) taken.add(other.traySlot);
  let i=0;
  while(taken.has(i))i++;
  obj.traySlot=i;
  obj.world=container.world;
 }
 const inaccessible=(container,at)=>['drawerCabinet','cashRegister'].includes(container?.type)
  &&(container.state!=='open'||doorAt(container,at)<.95);
 const handsByActor=Array.from({length:count},()=>({left:null,right:null}));

 function clearFromHands(obj){
  for(let a=0;a<count;a++){
   if(handsByActor[a].left===obj)handsByActor[a].left=null;
   if(handsByActor[a].right===obj)handsByActor[a].right=null;
  }
 }

 function resolveSlot(actorIdx,obj,preferred){
  if(preferred==='left'||preferred==='right')return preferred;
  if(obj.hand==='left'||obj.hand==='right')return obj.hand;
  const def=getObjectSpec(obj.type).defaultHand;
  const other=def==='left'?'right':'left';
  const slots=handsByActor[actorIdx];
  if(!slots)return def;
  if(!slots[def]||slots[def]===obj)return def;
  if(!slots[other]||slots[other]===obj)return other;
  return def;
 }

 function assignHand(actorIdx,obj,preferred=null){
  clearFromHands(obj);
  if(actorIdx<0||actorIdx>=count)return;
  const slot=resolveSlot(actorIdx,obj,preferred);
  const existing=handsByActor[actorIdx][slot];
  if(existing&&existing!==obj&&existing.owner===actorIdx){
   const other=slot==='left'?'right':'left';
   if(!handsByActor[actorIdx][other]){
    handsByActor[actorIdx][other]=existing;
    existing.hand=other;
   }
  }
  handsByActor[actorIdx][slot]=obj;
  obj.hand=slot;
 }

 if(Array.isArray(project.objects)){
  for(const rawObj of project.objects){
   const hasH=isHome(rawObj.type)||hasHingeObject(rawObj.type);
   const clone={
    ...rawObj,
    hand:rawObj.hand||'auto',
    containerId:rawObj.containerId||'',
    originalOwner:rawObj.owner,
    lastOwner:rawObj.owner,
    ...(hasH?{opening:rawObj.state==='open'?1:0}:{})
   };
   objects.set(clone.id,clone);
   if(clone.owner>=0&&clone.owner<count&&!['hidden','broken','stored','consumed'].includes(clone.state)){
    assignHand(clone.owner,clone,rawObj.hand==='left'||rawObj.hand==='right'?rawObj.hand:null);
   }
  }
 }

 for(const obj of objects.values())if(obj.containerId)reserveSlot(obj,objects.get(obj.containerId));
 const outfits=project.characters.map(c=>({
  outfit:c.outfit,bottom:c.bottom,shoes:c.shoes,headwear:c.headwear,eyewear:c.eyewear,
  accessory:c.accessory,style:c.style,facialHair:c.facialHair,age:c.age,hair:c.hair,size:c.size,
  color:c.color,pants:c.pants,cap:c.cap,glasses:c.glasses,earrings:c.earrings,freckles:c.freckles,changed:false
 }));

 const interactions=collectInteractions(project);
 const handovers=new Map(); // actorIdx -> {role:'give'|'receive', partner, prop, hand, u, contact, color}
 const actorInteractions=new Map(); // actorIdx -> {type, hand, objectId, u, weight, low, bagHandle}
 const doorWalks=new Map(); // actorIdx -> {doorId, direction, u, x, z, startX, startZ, endX, endZ, visible}
 const HANDOVER_HALF=.85;
 const released=project.characters.map(()=>new Set());
 const recentStores=new Array(count).fill(null);
 const recent=new Map();
 const transfers=[];

 for(const ev of interactions){
  if(ev.type==='useDoor'){
   const door=objects.get(ev.objectId);
   // An entrance must not hide the actor in the following interior shot.
   if(set&&door?.world&&door.world!==set.world&&door.world!==set.customWorld?.id)continue;
   if(door&&ev.actor>=0&&!door.locked&&canPerformAction(door.type,'useDoor')){
    const dur=Math.max(.6,(ev.end??ev.at)-ev.at);
    const endT=ev.at+dur;
    const rad=(door.yaw||0)*Math.PI/180;
    const fx=Math.sin(rad), fz=Math.cos(rad);
    const depth=frontDoor(door)?1.55:.65;
    const insideX=door.x-fx*depth, insideZ=door.z-fz*depth;
    const outsideX=ev.endX!==null?ev.endX:(door.x+fx*1.45);
    const outsideZ=ev.endZ!==null?ev.endZ:(door.z+fz*1.45);
    if(t<ev.at){
     if(ev.direction==='exit')doorWalks.set(ev.actor,{doorId:door.id,direction:'exit',u:0,x:insideX,z:insideZ,visible:false,active:false});
    }else if(t<=endT){
     const phase=(t-ev.at)/dur;
     const u=frontDoor(door)?smooth((phase-.08)/.84):smooth(phase);
     const sx=ev.direction==='exit'?insideX:outsideX, sz=ev.direction==='exit'?insideZ:outsideZ;
     const ex=ev.direction==='exit'?outsideX:insideX, ez=ev.direction==='exit'?outsideZ:insideZ;
     door.state='open';
     delete door.hinge;
     door.opening=phase<.8?smooth(phase/.2):1-smooth((phase-.8)/.2);
     doorWalks.set(ev.actor,{doorId:door.id,direction:ev.direction,u,x:sx+(ex-sx)*u,z:sz+(ez-sz)*u,startX:sx,startZ:sz,endX:ex,endZ:ez,visible:true,active:true});
    }else{
     delete door.hinge;
     door.state='closed';
     door.opening=0;
     if(ev.direction==='enter')doorWalks.set(ev.actor,{doorId:door.id,direction:'enter',u:1,x:insideX,z:insideZ,visible:false,active:false});
     else doorWalks.set(ev.actor,{doorId:door.id,direction:'exit',u:1,x:outsideX,z:outsideZ,visible:true,active:false});
    }
   }
   continue;
  }
  if(ev.at>t+HANDOVER_HALF)break;
  if(ev.type==='give'){
   const obj=objects.get(ev.objectId);
   if(!obj||!canPerformAction(obj.type,'give')||ev.actor<0||ev.to<0||ev.actor===ev.to||obj.owner!==ev.actor||
      obj.state==='hidden'||obj.state==='broken'||obj.state==='consumed')continue;
   const age=Math.abs(t-ev.at);
   if(age<=HANDOVER_HALF){
    const giveHand=obj.hand==='left'||obj.hand==='right'?obj.hand:getObjectSpec(obj.type).defaultHand;
    const receiveHand=ev.hand||resolveSlot(ev.to,obj,null);
    transfers.push({ev,age,giveHand,receiveHand,u:smooth((.55-age)/.47),approach:smooth((HANDOVER_HALF-age)/.68),contact:age<.1});
   }
  }
  if(ev.type==='pickup'||ev.type==='switchHand'){
   const obj=objects.get(ev.objectId);
   if(obj&&ev.actor>=0&&canPerformAction(obj.type,ev.type)&&obj.state!=='broken'&&obj.state!=='consumed'){
    const halfWin=ev.type==='switchHand'?.32:.38;
    const dt=t-ev.at;
    if(Math.abs(dt)<=halfWin){
     const u=(dt+halfWin)/(2*halfWin);
     const weight=Math.sin(Math.PI*clamp(u,0,1));
     const prev=actorInteractions.get(ev.actor);
     if(!prev||weight>prev.weight){
      const isBag=obj.type==='shoppingBag'||obj.type==='bag';
      actorInteractions.set(ev.actor,{
       type:ev.type,
       hand:ev.hand||obj.hand||getObjectSpec(obj.type).defaultHand,
       objectId:obj.id,
       u,weight,
       low:ev.type==='pickup'&&(obj.y??.15)<.55,
       bagHandle:isBag
      });
     }
    }
   }
  }
  if(ev.at>t)continue;
  if(ev.type==='changeOutfit'||ev.type==='ageCharacter'){
   const idx=ev.actor;
   if(idx>=0&&idx<outfits.length){
    const o=outfits[idx];
    if(ev.outfit)o.outfit=ev.outfit;
    if(ev.bottom)o.bottom=ev.bottom;
    if(ev.shoes)o.shoes=ev.shoes;
    if(ev.accessory)o.accessory=ev.accessory;
    if(ev.style)o.style=ev.style;
    if(ev.facialHair)o.facialHair=ev.facialHair;
    if(ev.age)o.age=ev.age;
    if(ev.hair)o.hair=ev.hair;
    if(ev.size!==null)o.size=ev.size;
    if(ev.color)o.color=ev.color;
    if(ev.pants)o.pants=ev.pants;
    if(ev.headwear){o.headwear=ev.headwear;o.cap=ev.headwear==='cap';}
    else if(ev.cap!==null){o.cap=ev.cap;o.headwear=ev.cap?'cap':'none';}
    if(ev.eyewear){o.eyewear=ev.eyewear;o.glasses=ev.eyewear!=='none';}
    else if(ev.glasses!==null){o.glasses=ev.glasses;o.eyewear=ev.glasses?'glasses':'none';}
    if(ev.earrings!==null)o.earrings=ev.earrings;
    if(ev.freckles!==null)o.freckles=ev.freckles;
    o.changed=true;
   }
   continue;
  }

  const obj=objects.get(ev.objectId);
  if(!obj)continue;

  if(['vehicleMove','boardVehicle','exitVehicle','vehicleLights','anchor','releaseAnchor'].includes(ev.type))continue;
  if(!canPerformAction(obj.type,ev.type))continue;

  if(ev.type==='lock'){
   if(obj.state==='broken')continue;
   obj.locked=true;
   if(obj.state==='open'){
    if(isHome(obj.type)||hasHingeObject(obj.type))obj.hinge={at:ev.at,from:doorAt(obj,ev.at),to:0};
    obj.state='closed';
   }
   continue;
  }
  if(ev.type==='unlock'){
   if(obj.state==='broken')continue;
   obj.locked=false;
   continue;
  }
  if(ev.type==='turnOn'||ev.type==='turnOff'){
   if(obj.state==='broken'||obj.state==='consumed')continue;
   if(hasPowerObject(obj.type))obj.powered=ev.type==='turnOn';
   continue;
  }
  if(ev.type==='open'||ev.type==='close'){
   if(obj.state==='broken'||obj.state==='consumed'||(ev.type==='open'&&obj.locked))continue;
   if(isHome(obj.type)&&!hasDoor(obj.type))continue;
   if(isHome(obj.type)||hasHingeObject(obj.type)){
    const from=doorAt(obj,ev.at);
    obj.hinge={at:ev.at,from,to:ev.type==='open'?1:0};
   }
   if(obj.state==='hidden'||obj.state==='stored')continue;
   obj.state=ev.type==='open'?'open':'closed';
   continue;
  }

  const previous=obj.owner;
  if(ev.type==='give'){
   if(ev.actor<0||ev.to<0||ev.actor===ev.to||obj.owner!==ev.actor||obj.state==='hidden'||obj.state==='broken'||obj.state==='consumed')continue;
   obj.lastOwner=ev.actor;
   obj.owner=ev.to;
   obj.containerId='';
   if(obj.state==='stored')obj.state='intact';
   assignHand(ev.to,obj,ev.hand||null);
  }else if(ev.type==='pickup'){
   if(ev.actor<0||obj.state==='broken'||obj.state==='consumed')continue;
   if(obj.state==='stored'){
    // Legacy compatibility: allow actor to pick up from own pocket, otherwise require retrieve
    if(obj.containerId||previous!==ev.actor)continue;
   }else if(previous>=0&&previous!==ev.actor){
    continue;
   }
   obj.owner=ev.actor;
   obj.lastOwner=ev.actor;
   obj.containerId='';
   obj.state=obj.state==='hidden'||obj.state==='stored'?'intact':obj.state;
   assignHand(ev.actor,obj,ev.hand||null);
  }else if(ev.type==='drop'){
   if(ev.actor>=0&&previous!==ev.actor)continue;
   if(previous<0&&ev.actor>=0)continue;
   clearFromHands(obj);
   if(previous>=0){
    obj.lastOwner=previous;
    obj.release={at:ev.at,actor:previous,x:ev.x,y:ev.y,z:ev.z};
   }
   obj.owner=-1;
   obj.containerId='';
   obj.hand='auto';
   if(ev.x!==null)obj.x=ev.x;
   if(ev.y!==null)obj.y=ev.y;
   if(ev.z!==null)obj.z=ev.z;
   obj.state=obj.state==='hidden'||obj.state==='stored'?'intact':obj.state;
  }else if(ev.type==='store'){
   if(obj.state==='broken'||obj.state==='consumed')continue;
   if(ev.actor>=0&&previous>=0&&previous!==ev.actor)continue;
   const prevHand=obj.hand==='left'||obj.hand==='right'?obj.hand:'right';
   if(ev.containerId){
    const container=objects.get(ev.containerId);
    if(!container||container.id===obj.id||!isContainerObject(container.type)||container.locked||container.state==='broken')continue;
    if(inaccessible(container,ev.at))continue;
    if(ev.actor>=0&&container.owner>=0&&container.owner!==ev.actor)continue;
    clearFromHands(obj);
    obj.lastOwner=previous>=0?previous:(ev.actor>=0?ev.actor:obj.lastOwner);
    if(obj.lastOwner>=0&&obj.lastOwner<count)recentStores[obj.lastOwner]={at:ev.at,hand:prevHand,type:obj.type};
    obj.owner=-1;
    obj.containerId=container.id;
    reserveSlot(obj,container);
    obj.hand='auto';
    obj.state='stored';
   }else{
    clearFromHands(obj);
    const holder=ev.actor>=0?ev.actor:previous;
    if(holder>=0){obj.owner=holder;obj.lastOwner=holder;if(holder<count)recentStores[holder]={at:ev.at,hand:prevHand,type:obj.type};}
    obj.containerId='';
    obj.hand='auto';
    obj.state='stored';
   }
  }else if(ev.type==='retrieve'){
   if(ev.actor<0||obj.state!=='stored')continue;
   if(obj.containerId){
    const container=objects.get(obj.containerId);
    if(inaccessible(container,ev.at))continue;
    if(container&&(container.locked||container.state==='broken'||(container.owner>=0&&container.owner!==ev.actor)))continue;
   }else if(previous>=0&&previous!==ev.actor){
    continue;
   }
   obj.owner=ev.actor;
   obj.lastOwner=ev.actor;
   obj.containerId='';
   obj.state='intact';
   obj.retrievedAt=ev.at;
   assignHand(ev.actor,obj,ev.hand||null);
  }else if(ev.type==='switchHand'){
   if(ev.actor<0||obj.owner!==ev.actor||['hidden','broken','stored','consumed'].includes(obj.state))continue;
   const nextHand=ev.hand||(obj.hand==='left'?'right':'left');
   assignHand(ev.actor,obj,nextHand);
  }else if(ev.type==='consume'){
   if(obj.state==='broken'||obj.state==='consumed')continue;
   if(ev.actor>=0&&previous>=0&&previous!==ev.actor)continue;
   clearFromHands(obj);
   if(previous>=0)obj.lastOwner=previous;
   obj.owner=-1;
   obj.containerId='';
   obj.hand='auto';
   obj.powered=false;
   obj.state='consumed';
  }else if(ev.type==='moveObject'){
   clearFromHands(obj);
   obj.owner=-1;
   obj.containerId='';
   obj.hand='auto';
   const sx=ev.x!==null?ev.x:obj.x, sy=ev.y!==null?ev.y:obj.y, sz=ev.z!==null?ev.z:obj.z;
   const ex=ev.endX!==null?ev.endX:sx, ey=ev.endY!==null?ev.endY:sy, ez=ev.endZ!==null?ev.endZ:sz;
   const u=ev.end>ev.at?smooth((t-ev.at)/(ev.end-ev.at)):1;
   obj.x=sx+(ex-sx)*u;
   obj.y=sy+(ey-sy)*u;
   obj.z=sz+(ez-sz)*u;
   if(Number.isFinite(ev.endYaw)){const start=Number.isFinite(ev.yaw)?ev.yaw:obj.yaw,delta=((ev.endYaw-start+180)%360+360)%360-180;obj.yaw=((start+delta*u+180)%360+360)%360-180;}
  }else if(ev.type==='break'){
   if(obj.state==='consumed')continue;
   clearFromHands(obj);
   if(previous>=0)obj.lastOwner=previous;
   obj.owner=-1;
   obj.containerId='';
   obj.hand='auto';
   obj.powered=false;
   obj.state='broken';
   if(ev.x!==null||ev.y!==null||ev.z!==null){
    if(ev.x!==null)obj.x=ev.x;
    if(ev.y!==null)obj.y=ev.y;
    if(ev.z!==null)obj.z=ev.z;
    delete obj.release;
   }else if(obj.release){
    obj.release={...obj.release,settled:true};
   }
  }else if(ev.type==='hide'){
   clearFromHands(obj);
   obj.state='hidden';
  }else if(ev.type==='show'){
   obj.state='intact';
   if(obj.owner>=0&&!obj.containerId)assignHand(obj.owner,obj,ev.hand||null);
  }else if(ev.type==='occupy'){
   if(obj.state==='broken')continue;
   obj.state='occupied';
  }else if(ev.type==='vacate'){
   if(obj.state==='broken')continue;
   obj.state='intact';
  }

  if(obj.owner>=0||ev.type==='moveObject'||ev.type==='store'||ev.type==='consume')delete obj.release;
  if(previous>=0&&(previous!==obj.owner||obj.state==='hidden'||obj.state==='stored'||obj.state==='consumed'||obj.state==='broken')){
   released[previous].add(obj.type);
  }
  if(obj.owner>=0&&['give','pickup','retrieve','switchHand','show'].includes(ev.type)){
   released[obj.owner].delete(obj.type);
   recent.set(obj.owner,obj);
  }
 }

 function doorAt(o,now){
  const h=o.hinge;
  return h?h.from+(h.to-h.from)*smooth((now-h.at)/.55):(o.opening??0);
 }
 for(const o of objects.values())if(o.hinge)o.opening=doorAt(o,t);

 // Map actor index -> primary held object (backward-compatible) + inventory + container contents
 const heldByActor=new Array(count).fill(null);
 const inventoryByActor=Array.from({length:count},()=>[]);
 const containedByObject=new Map();

 for(let i=0;i<count;i++){
  const rec=recent.get(i);
  const {left,right}=handsByActor[i];
  if(rec&&(rec===left||rec===right))heldByActor[i]=rec;
  else heldByActor[i]=right||left||null;
 }

 for(const obj of objects.values()){
  if(obj.state==='stored'){
   if(obj.containerId){
    if(!containedByObject.has(obj.containerId))containedByObject.set(obj.containerId,[]);
    containedByObject.get(obj.containerId).push(obj);
   }else if(obj.owner>=0&&obj.owner<count){
    inventoryByActor[obj.owner].push(obj);
   }
  }
 }

 // Resolve overlapping gesture windows by proximity to contact, never half a pair.
 for(const {ev,age,giveHand,receiveHand,...motion} of transfers.sort((a,b)=>a.age-b.age)){
  const obj=objects.get(ev.objectId);
  motion.color=obj.color;
  if(handovers.has(ev.actor)||handovers.has(ev.to)||obj.state==='hidden'||obj.state==='broken'||obj.state==='consumed'||
     obj.owner!==(t<ev.at?ev.actor:ev.to))continue;
  handovers.set(ev.actor,{...motion,role:'give',partner:ev.to,hand:giveHand,prop:t<ev.at?obj.type:null});
  handovers.set(ev.to,{...motion,role:'receive',partner:ev.actor,hand:receiveHand,prop:t>=ev.at?obj.type:null});
 }

 return {objects,outfits,heldByActor,handsByActor,inventoryByActor,containedByObject,handovers,actorInteractions,released,recentStores,doorWalks};
}
