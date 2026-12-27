// M2 World State & Narrative Continuity Engine (100% deterministic at any time t).
// Tracks persistent object ownership, world placement, open/closed/broken states,
// and persistent character outfit/appearance changes across scenes.

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};

import {home,isHome,hasDoor,hasPower} from './home-catalog.js';
export const objectTypes={
 ...Object.fromEntries(Object.entries(home).map(([key,[name]])=>[key,name])),
 phone:'Celular',
 cup:'Taza / Café',
 bag:'Bolsa',
 torch:'Linterna',
 paper:'Carta / Papel',
 umbrella:'Paraguas',
 mic:'Micrófono',
 money:'Dinero',
 keys:'Llaves',
 box:'Caja',
 bottle:'Botella / Vaso',
 chair:'Silla',
 door:'Puerta',
 ball:'Pelota',
 teddy:'Osito de peluche',
 balloon:'Globo',
 kite:'Cometa / Chichigua',
 gift:'Regalo',
 wand:'Varita mágica',
 book:'Libro / Cuento',
 crayon:'Crayón / Pincel',
 magnifying:'Lupa',
 map:'Mapa del tesoro',
 guitar:'Guitarra / Ukelele',
 icecream:'Helado',
 lollipop:'Paleta',
 apple:'Manzana',
 cake:'Pastel / Cupcake',
 flower:'Flor',
 star:'Estrella mágica',
 chest:'Cofre del tesoro',
 table:'Mesa',
 lantern:'Farol antiguo',
 candle:'Vela encendida',
 knife:'Cuchillo',
 axe:'Hacha',
 skull:'Calavera',
 cross:'Crucifijo / Amuleto',
 grimoire:'Grimorio maldito',
 radio:'Walkie-talkie / Radio',
 tombstone:'Lápida',
 pumpkin:'Calabaza de terror',
 cauldron:'Caldero embrujado',
 rifle:'Rifle táctico',
 katana:'Katana / Espada',
 shield:'Escudo táctico',
 grenade:'Granada',
 bat:'Bate / Bastón',
 briefcase:'Maletín metálico',
 detonator:'Detonador',
 medkit:'Botiquín táctico',
 barrel:'Barril explosivo',
 crate:'Caja militar',
 barricade:'Barricada táctica',
 rose:'Rosa roja',
 ring:'Anillo de compromiso',
 letter:'Carta sellada',
 photo:'Foto / Recuerdo',
 tissue:'Pañuelo',
 wine:'Copa de vino',
 suitcase:'Maleta de viaje',
 bouquet:'Ramo de flores',
 vase:'Florero con rosas',
 bench:'Banca de parque',
 wallet:'Cartera / Billetera',
 watchProp:'Reloj de pulsera',
 chainProp:'Cadena / Prenda',
 clothes:'Ropa / Prenda doblada',
 laptop:'Laptop / Portátil',
 cameraProp:'Cámara fotográfica',
 plate:'Plato de comida',
 pan:'Sartén de cocina',
 broom:'Escoba',
 wrench:'Llave inglesa / Herramienta',
 dumbbell:'Mancuerna / Pesa',
 trophy:'Trofeo dorado',
 clipboard:'Carpeta / Portapapeles',
 headphones:'Audífonos / Cascos',
 bed:'Cama modular',
 sofa:'Sofá modular',
 desk:'Escritorio modular',
 counter:'Mostrador modular',
 workbench:'Banco de taller',
 stool:'Taburete modular',
 custom:'Objeto genérico'
};

export const interactionTypes={
 turnOn:'Encender aparato',turnOff:'Apagar aparato',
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
 const id=typeof raw.id==='string'&&raw.id.trim()?raw.id.trim().slice(0,40):'obj_'+(index+1);
 const owner=raw.owner===null||raw.owner===undefined||raw.owner===-1?-1:resolveActorIndex(characters,raw.owner);
 const state=['intact','open','closed','broken','hidden','occupied'].includes(raw.state)?raw.state:(type==='door'?'closed':'intact');
 return {
  id,
  type,
  label:String(raw.label??objectTypes[type]).slice(0,32),
  color:typeof raw.color==='string'&&/^#[0-9a-f]{6}$/i.test(raw.color)?raw.color:(home[type]?.[1]??'#e8b85a'),
  owner:isHome(type)?-1:owner,
  ...(isHome(type)?{
   yaw:Number.isFinite(+raw.yaw)?clamp(+raw.yaw,-180,180):0,
   scale:Number.isFinite(+raw.scale)?clamp(+raw.scale,.3,2):1,
   powered:hasPower(type)&&raw.powered===true,
   setting:typeof raw.setting==='string'?raw.setting:''
  }:{}),
  x:Number.isFinite(+raw.x)?clamp(+raw.x,-6,6):0,
  y:Number.isFinite(+raw.y)?clamp(+raw.y,0,4):.15,
  z:Number.isFinite(+raw.z)?clamp(+raw.z,-3.5,4):-.2,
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
 const nx=num(raw.x), ny=num(raw.y), nz=num(raw.z), nex=num(raw.endX), ney=num(raw.endY), nez=num(raw.endZ), nyaw=num(raw.yaw);
 return {
  type,
  at,
  end,
  objectId:typeof raw.objectId==='string'?raw.objectId.trim():typeof raw.object==='string'?raw.object.trim():'',
  actor,
  to:targetActor,
  x:nx!==null?clamp(nx,-24,24):null,
  y:ny!==null?clamp(ny,0,4):null,
  z:nz!==null?clamp(nz,-4,5):null,
  endX:nex!==null?clamp(nex,-24,24):null,
  endY:ney!==null?clamp(ney,0,4):null,
  endZ:nez!==null?clamp(nez,-4,5):null,
  yaw:nyaw,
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
  freckles:typeof raw.freckles==='boolean'?raw.freckles:null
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

export function evaluateWorldState(project,t){
 const objects=new Map();
 if(Array.isArray(project.objects)){
  for(const obj of project.objects){
   objects.set(obj.id,{...obj,...(isHome(obj.type)?{opening:obj.state==='open'?1:0}:{})});
  }
 }
 const outfits=project.characters.map(c=>({
  outfit:c.outfit,bottom:c.bottom,shoes:c.shoes,headwear:c.headwear,eyewear:c.eyewear,
  accessory:c.accessory,style:c.style,facialHair:c.facialHair,
  color:c.color,pants:c.pants,cap:c.cap,glasses:c.glasses,earrings:c.earrings,freckles:c.freckles,changed:false
 }));

 const interactions=collectInteractions(project);
 const handovers=new Map(); // actorIdx -> {role:'give'|'receive', partner, prop, u, contact}
 const HANDOVER_HALF=.85;
 const released=project.characters.map(()=>new Set());
 const recent=new Map();
 const transfers=[];
 for(const ev of interactions){
  if(ev.at>t+HANDOVER_HALF)break;
  if(ev.type==='give'){
   const obj=objects.get(ev.objectId);
   if(!obj||ev.actor<0||ev.to<0||ev.actor===ev.to||obj.owner!==ev.actor||
      obj.state==='hidden'||obj.state==='broken')continue;
   const age=Math.abs(t-ev.at);
   if(age<=HANDOVER_HALF){
    transfers.push({ev,age,u:smooth((.55-age)/.47),approach:smooth((HANDOVER_HALF-age)/.68),contact:age<.1});
   }
  }
  if(ev.at>t)continue;
  if(ev.type==='changeOutfit'){
   const idx=ev.actor;
   if(idx>=0&&idx<outfits.length){
    const o=outfits[idx];
    if(ev.outfit)o.outfit=ev.outfit;
    if(ev.bottom)o.bottom=ev.bottom;
    if(ev.shoes)o.shoes=ev.shoes;
    if(ev.accessory)o.accessory=ev.accessory;
    if(ev.style)o.style=ev.style;
    if(ev.facialHair)o.facialHair=ev.facialHair;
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
  if(isHome(obj.type)){
   if(['pickup','give','drop'].includes(ev.type))continue;
   if(ev.type==='turnOn'||ev.type==='turnOff'){
    obj.powered=hasPower(obj.type)&&ev.type==='turnOn';continue;
   }
   if(ev.type==='open'||ev.type==='close'){
    if(!hasDoor(obj.type)||obj.state==='broken')continue;
    const from=doorAt(obj,ev.at);
    obj.hinge={at:ev.at,from,to:ev.type==='open'?1:0};
    if(obj.state==='hidden')continue;
   }
  }
  const previous=obj.owner;
  if(ev.type==='give'){
   obj.owner=ev.to;
  }else if(ev.type==='pickup'){
   if(ev.actor<0||obj.state==='broken'||(previous>=0&&previous!==ev.actor))continue;
   obj.owner=ev.actor;
   obj.state=obj.state==='hidden'?'intact':obj.state;
  }else if(ev.type==='drop'){
   if(ev.actor>=0&&previous!==ev.actor)continue;
   if(previous>=0)obj.release={at:ev.at,actor:previous,x:ev.x,y:ev.y,z:ev.z};
   obj.owner=-1;
   if(ev.x!==null)obj.x=ev.x;
   if(ev.y!==null)obj.y=ev.y;
   if(ev.z!==null)obj.z=ev.z;
   obj.state=obj.state==='hidden'?'intact':obj.state;
  }else if(ev.type==='moveObject'){
   obj.owner=-1;
   const sx=ev.x!==null?ev.x:obj.x, sy=ev.y!==null?ev.y:obj.y, sz=ev.z!==null?ev.z:obj.z;
   const ex=ev.endX!==null?ev.endX:sx, ey=ev.endY!==null?ev.endY:sy, ez=ev.endZ!==null?ev.endZ:sz;
   const u=ev.end>ev.at?smooth((t-ev.at)/(ev.end-ev.at)):1;
   obj.x=sx+(ex-sx)*u;
   obj.y=sy+(ey-sy)*u;
   obj.z=sz+(ez-sz)*u;
  }else if(ev.type==='break'){
   obj.owner=-1;
   obj.state='broken';
   if(ev.x!==null)obj.x=ev.x;
   if(ev.y!==null)obj.y=ev.y;
   if(ev.z!==null)obj.z=ev.z;
  }else if(ev.type==='open'){
   obj.state='open';
  }else if(ev.type==='close'){
   obj.state='closed';
  }else if(ev.type==='hide'){
   obj.state='hidden';
  }else if(ev.type==='show'){
   obj.state='intact';
  }else if(ev.type==='occupy'){
   obj.state='occupied';
  }else if(ev.type==='vacate'){
   obj.state='intact';
  }
  if(obj.owner>=0||ev.type==='moveObject'||ev.type==='break')delete obj.release;
  if(previous>=0&&(previous!==obj.owner||obj.state==='hidden'))released[previous].add(obj.type);
  if(obj.owner>=0&&['give','pickup','show'].includes(ev.type)){
   released[obj.owner].delete(obj.type);
   recent.set(obj.owner,obj);
  }
 }

 function doorAt(o,now){
  const h=o.hinge;
  return h?h.from+(h.to-h.from)*smooth((now-h.at)/.55):o.opening;
 }
 for(const o of objects.values())if(o.hinge)o.opening=doorAt(o,t);
 // Map actor index -> primary held object (if any)
 const heldByActor=new Array(project.characters.length).fill(null);
 for(const obj of objects.values()){
  if(obj.owner>=0&&obj.owner<heldByActor.length&&obj.state!=='hidden'&&obj.state!=='broken'){
   if(!heldByActor[obj.owner]||recent.get(obj.owner)===obj)heldByActor[obj.owner]=obj;
  }
 }

 // Resolve overlapping gesture windows by proximity to contact, never half a pair.
 for(const {ev,age,...motion} of transfers.sort((a,b)=>a.age-b.age)){
  const obj=objects.get(ev.objectId);
  motion.color=obj.color;
  if(handovers.has(ev.actor)||handovers.has(ev.to)||obj.state==='hidden'||obj.state==='broken'||
     obj.owner!==(t<ev.at?ev.actor:ev.to))continue;
  handovers.set(ev.actor,{...motion,role:'give',partner:ev.to,prop:t<ev.at?obj.type:null});
  handovers.set(ev.to,{...motion,role:'receive',partner:ev.actor,prop:t>=ev.at?obj.type:null});
 }
 return {objects,outfits,heldByActor,handovers,released};
}
