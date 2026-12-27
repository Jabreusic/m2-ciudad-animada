// M2 World State & Narrative Continuity Engine (100% deterministic at any time t).
// Tracks persistent object ownership, world placement, open/closed/broken states,
// and persistent character outfit/appearance changes across scenes.

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};

export const objectTypes={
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
 custom:'Objeto genérico'
};

export const interactionTypes={
 give:'Entregar objeto a otro personaje',
 pickup:'Recoger objeto del escenario',
 drop:'Dejar objeto en el escenario',
 moveObject:'Desplazar objeto en el escenario',
 break:'Romper objeto (restos persistentes)',
 open:'Abrir puerta o contenedor',
 close:'Cerrar puerta o contenedor',
 hide:'Ocultar objeto',
 show:'Mostrar objeto',
 changeOutfit:'Cambiar vestimenta persistente'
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
 const state=['intact','open','closed','broken','hidden'].includes(raw.state)?raw.state:(type==='door'?'closed':'intact');
 return {
  id,
  type,
  label:String(raw.label??objectTypes[type]).slice(0,32),
  color:typeof raw.color==='string'&&/^#[0-9a-f]{6}$/i.test(raw.color)?raw.color:'#e8b85a',
  owner,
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
 return {
  type,
  at,
  end,
  objectId:typeof raw.objectId==='string'?raw.objectId.trim():typeof raw.object==='string'?raw.object.trim():'',
  actor,
  to:targetActor,
  x:Number.isFinite(+raw.x)?clamp(+raw.x,-6,6):null,
  y:Number.isFinite(+raw.y)?clamp(+raw.y,0,4):null,
  z:Number.isFinite(+raw.z)?clamp(+raw.z,-3.5,4):null,
  endX:Number.isFinite(+raw.endX)?clamp(+raw.endX,-6,6):null,
  endY:Number.isFinite(+raw.endY)?clamp(+raw.endY,0,4):null,
  endZ:Number.isFinite(+raw.endZ)?clamp(+raw.endZ,-3.5,4):null,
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
   objects.set(obj.id,{...obj});
  }
 }
 const outfits=project.characters.map(c=>({
  outfit:c.outfit,bottom:c.bottom,shoes:c.shoes,headwear:c.headwear,eyewear:c.eyewear,
  accessory:c.accessory,style:c.style,facialHair:c.facialHair,
  color:c.color,pants:c.pants,cap:c.cap,glasses:c.glasses,earrings:c.earrings,freckles:c.freckles,changed:false
 }));

 const interactions=collectInteractions(project);
 for(const ev of interactions){
  if(ev.at>t)break;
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
  if(ev.type==='give'){
   if(ev.to>=0)obj.owner=ev.to;
   obj.state=obj.state==='hidden'?'intact':obj.state;
  }else if(ev.type==='pickup'){
   if(ev.actor>=0)obj.owner=ev.actor;
   obj.state=obj.state==='hidden'?'intact':obj.state;
  }else if(ev.type==='drop'){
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
  }
 }

 // Map actor index -> primary held object (if any)
 const heldByActor=new Array(project.characters.length).fill(null);
 for(const obj of objects.values()){
  if(obj.owner>=0&&obj.owner<heldByActor.length&&obj.state!=='hidden'&&obj.state!=='broken'){
   if(!heldByActor[obj.owner])heldByActor[obj.owner]=obj;
  }
 }

 return {objects,outfits,heldByActor};
}
