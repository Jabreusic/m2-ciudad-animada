// M2 Interactive Object Library Catalog
// Single source of truth for categories, coherent actions, hand affinity,
// container capability, power/hinge/consumable/fragile traits, and foley materials.
import {home,hasDoor,hasPower} from './home-catalog.js';

export const objectCategories={
 all:'Todos',
 personal:'Personales',
 home:'Casa y Electrodomésticos',
 colmado:'Colmado',
 restaurant:'Restaurante',
 music:'Música y Estudio',
 hospitalGym:'Hospital y Gimnasio',
 street:'Calle',
 other:'Aventura / Acción / Drama'
};

export const actionLabels={
 pickup:'Agarrar',
 drop:'Soltar',
 give:'Entregar',
 store:'Guardar',
 retrieve:'Sacar',
 switchHand:'Cambiar mano',
 open:'Abrir',
 close:'Cerrar',
 consume:'Consumir',
 break:'Romper',
 turnOn:'Encender',
 turnOff:'Apagar',
 lock:'Bloquear',
 unlock:'Desbloquear',
 occupy:'Ocupar',
 vacate:'Desocupar',
 useDoor:'Cruzar puerta',
 moveObject:'Mover',
 hide:'Ocultar',
 show:'Mostrar'
};

const BASE_ACTIONS=['moveObject','hide','show'];
const HAND_ACTIONS=['pickup','drop','give','store','retrieve','switchHand'];
const OPEN_ACTIONS=['open','close'];
const POWER_ACTIONS=['turnOn','turnOff'];
const LOCK_ACTIONS=['lock','unlock'];
const OCCUPY_ACTIONS=['occupy','vacate'];

function spec(label,cat,color,opts={}){
 const handheld=opts.handheld===true;
 const actions=new Set(BASE_ACTIONS);
 if(handheld)for(const a of HAND_ACTIONS)actions.add(a);
 if(opts.openable)for(const a of OPEN_ACTIONS)actions.add(a);
 if(opts.power)for(const a of POWER_ACTIONS)actions.add(a);
 if(opts.lockable)for(const a of LOCK_ACTIONS)actions.add(a);
 if(opts.occupiable)for(const a of OCCUPY_ACTIONS)actions.add(a);
 if(opts.consumable)actions.add('consume');
 if(opts.breakable!==false)actions.add('break');
 if(opts.door)actions.add('useDoor');
 if(Array.isArray(opts.extraActions))for(const a of opts.extraActions)actions.add(a);
 return {
  label,
  cat,
  color,
  handheld,
  defaultHand:opts.defaultHand==='left'?'left':'right',
  container:opts.container===true,
  hinge:opts.hinge===true||(opts.openable===true&&opts.noHinge!==true),
  power:opts.power===true,
  consumable:opts.consumable===true,
  breakable:opts.breakable!==false,
  lockable:opts.lockable===true,
  occupiable:opts.occupiable===true,
  material:opts.material||'wood',
  actions:[...actions]
 };
}

// Home catalog appliances automatically imported with exact home-catalog metadata
const homeEntries=Object.fromEntries(Object.entries(home).map(([key,[label,color]])=>[
 key,
 spec(label,'home',color,{
  handheld:false,
  openable:hasDoor(key),
  power:hasPower(key),
  hinge:hasDoor(key),
  breakable:!['gasTank'].includes(key),
  material:key==='pot'||key==='fridge'||key==='stove'||key==='washer'?'metal':'electronic'
 })
]));

export const objectCatalog={
 ...homeEntries,

 // ── 1. PERSONALES ──────────────────────────────────────────────────────────
 phone:spec('Celular','personal','#1d2738',{handheld:true,power:true,material:'electronic'}),
 keys:spec('Llaves','personal','#d4af37',{handheld:true,breakable:false,material:'metal'}),
 wallet:spec('Cartera / Billetera','personal','#5c3826',{handheld:true,openable:true,container:true,breakable:false,material:'fabric'}),
 money:spec('Dinero','personal','#62b56e',{handheld:true,breakable:false,material:'paper'}),
 card:spec('Tarjeta (débito / crédito / ID)','personal','#2b78c7',{handheld:true,material:'plastic'}),
 backpack:spec('Mochila','personal','#3b5b8a',{handheld:true,defaultHand:'left',openable:true,container:true,material:'fabric'}),
 purse:spec('Bolso','personal','#b34a6c',{handheld:true,defaultHand:'left',openable:true,container:true,material:'fabric'}),
 bag:spec('Bolsa','personal','#e89e55',{handheld:true,defaultHand:'left',openable:true,container:true,material:'paper'}),
 glassesProp:spec('Lentes','personal','#2a3240',{handheld:true,material:'glass'}),
 capProp:spec('Gorra','personal','#d94a3d',{handheld:true,breakable:false,material:'fabric'}),
 watchProp:spec('Reloj de pulsera','personal','#d9a84e',{handheld:true,defaultHand:'left',material:'metal'}),
 umbrella:spec('Paraguas','personal','#3c72b8',{handheld:true,openable:true,material:'fabric'}),
 headphones:spec('Audífonos / Cascos','personal','#e64c4c',{handheld:true,power:true,material:'electronic'}),
 chainProp:spec('Cadena / Prenda','personal','#f0c040',{handheld:true,breakable:false,material:'metal'}),

 // ── 2. CASA ────────────────────────────────────────────────────────────────
 door:spec('Puerta','home','#8c522e',{handheld:false,openable:true,lockable:true,door:true,hinge:true,material:'wood'}),
 windowObj:spec('Ventana modular','home','#593822',{handheld:false,openable:true,lockable:true,hinge:true,material:'glass'}),
 sofa:spec('Sofá modular','home','#5e7894',{handheld:false,occupiable:true,material:'fabric'}),
 bed:spec('Cama modular','home','#6b82b8',{handheld:false,occupiable:true,material:'fabric'}),
 chair:spec('Silla','home','#9c663c',{handheld:false,occupiable:true,material:'wood'}),
 plasticChair:spec('Silla plástica blanca','home','#f5f5f1',{handheld:false,occupiable:true,material:'plastic'}),
 table:spec('Mesa','home','#8c5a34',{handheld:false,occupiable:true,material:'wood'}),
 remote:spec('Control remoto','home','#262d38',{handheld:true,power:true,material:'electronic'}),
 lamp:spec('Lámpara','home','#f0c45a',{handheld:true,power:true,material:'glass'}),
 outlet:spec('Enchufe / Tomacorriente','home','#e8e4d8',{handheld:false,power:true,material:'electronic'}),
 broom:spec('Escoba','home','#b87c4b',{handheld:true,material:'wood'}),
 bucket:spec('Cubo / Balde','home','#3c8bc9',{handheld:true,defaultHand:'left',openable:true,container:true,material:'plastic'}),
 clothes:spec('Ropa / Prenda doblada','home','#5a82b8',{handheld:true,defaultHand:'left',breakable:false,material:'fabric'}),
 towel:spec('Toalla','home','#e8f0f5',{handheld:true,defaultHand:'left',breakable:false,material:'fabric'}),
 wardrobe:spec('Armario / Clóset','home','#734a2d',{handheld:false,openable:true,lockable:true,container:true,hinge:true,material:'wood'}),
 drawerCabinet:spec('Cómoda con gaveta','home','#985932',{handheld:false,openable:true,lockable:true,container:true,material:'wood'}),
 desk:spec('Escritorio modular','home','#8a5d3b',{handheld:false,occupiable:true,material:'wood'}),
 counter:spec('Mostrador modular','home','#a8764c',{handheld:false,occupiable:true,material:'wood'}),
 workbench:spec('Banco de taller','home','#7d5232',{handheld:false,occupiable:true,material:'wood'}),
 stool:spec('Taburete modular','home','#8f5e3b',{handheld:false,occupiable:true,material:'wood'}),
 lock:spec('Cerradura / Candado','home','#d4af37',{handheld:false,lockable:true,material:'metal'}),
 stairs:spec('Escalera modular','home','#8c7d6e',{handheld:false,breakable:false,material:'wood'}),
 elevator:spec('Ascensor / Puerta elevador','home','#aeb8c2',{handheld:false,openable:true,lockable:true,hinge:true,breakable:false,material:'metal'}),

 // ── 3. COLMADO ─────────────────────────────────────────────────────────────
 domino:spec('Ficha de domino','colmado','#f3eedf',{handheld:true,breakable:false,material:'plastic'}),
 creditBook:spec('Libreta de fiado','colmado','#2d6a8e',{handheld:true,defaultHand:'left',openable:true,material:'paper'}),
 pencil:spec('Lápiz','colmado','#f2c138',{handheld:true,material:'wood'}),
 cashRegister:spec('Caja registradora','colmado','#3c4754',{handheld:false,openable:true,lockable:true,power:true,container:true,hinge:true,material:'metal'}),
 shoppingBag:spec('Funda plástica negra','colmado','#1d2129',{handheld:true,defaultHand:'left',openable:true,container:true,material:'plastic'}),
 bottle:spec('Botella','colmado','#3a9c6d',{handheld:true,openable:true,consumable:true,material:'glass'}),
 can:spec('Lata de bebida','colmado','#d93b3b',{handheld:true,openable:true,consumable:true,material:'metal'}),
 bread:spec('Pan','colmado','#d99b4e',{handheld:true,consumable:true,breakable:false,material:'food'}),
 cannedFood:spec('Producto enlatado','colmado','#cc5a38',{handheld:true,openable:true,consumable:true,material:'metal'}),
 box:spec('Caja','colmado','#c98d52',{handheld:true,openable:true,container:true,material:'paper'}),
 shelf:spec('Estante de colmado','colmado','#7d5638',{handheld:false,occupiable:true,container:true,material:'wood'}),
 waterJug:spec('Botellón de agua','colmado','#5cb8e8',{handheld:true,openable:true,consumable:true,material:'plastic'}),

 // ── 4. RESTAURANTE ─────────────────────────────────────────────────────────
 tray:spec('Bandeja de mesero','restaurant','#b8c2cc',{handheld:true,defaultHand:'left',material:'metal'}),
 menu:spec('Menú de restaurante','restaurant','#7a2432',{handheld:true,defaultHand:'left',openable:true,material:'paper'}),
 plate:spec('Plato de comida','restaurant','#f7f5f0',{handheld:true,consumable:true,material:'glass'}),
 cutlery:spec('Cubiertos','restaurant','#c4cdd6',{handheld:true,breakable:false,material:'metal'}),
 glass:spec('Vaso / Copa','restaurant','#b8e6ff',{handheld:true,consumable:true,material:'glass'}),
 cup:spec('Taza / Café','restaurant','#fff4db',{handheld:true,consumable:true,material:'glass'}),
 pitcher:spec('Jarra','restaurant','#8cd4f0',{handheld:true,openable:true,consumable:true,material:'glass'}),
 napkin:spec('Servilleta','restaurant','#ffffff',{handheld:true,defaultHand:'left',consumable:true,breakable:false,material:'paper'}),
 apron:spec('Delantal','restaurant','#2d5e48',{handheld:true,defaultHand:'left',breakable:false,material:'fabric'}),
 pan:spec('Sartén de cocina','restaurant','#323842',{handheld:true,breakable:false,material:'metal'}),
 receipt:spec('Factura / Cuenta','restaurant','#fffdf2',{handheld:true,breakable:false,material:'paper'}),
 posTerminal:spec('Terminal de pago (Verifone)','restaurant','#2b3442',{handheld:true,power:true,material:'electronic'}),
 wine:spec('Copa de vino','restaurant','#9e1b34',{handheld:true,consumable:true,material:'glass'}),
 food:spec('Alimento / Comida','restaurant','#d97a36',{handheld:true,consumable:true,breakable:false,material:'food'}),
 apple:spec('Manzana','restaurant','#e84545',{handheld:true,consumable:true,breakable:false,material:'food'}),
 cake:spec('Pastel / Cupcake','restaurant','#ff9ec4',{handheld:true,consumable:true,breakable:false,material:'food'}),
 icecream:spec('Helado','restaurant','#ff8fb8',{handheld:true,consumable:true,breakable:false,material:'food'}),
 lollipop:spec('Paleta','restaurant','#ff66a3',{handheld:true,consumable:true,material:'food'}),

 // ── 5. MÚSICA Y ESTUDIO ────────────────────────────────────────────────────
 guitar:spec('Guitarra / Ukelele','music','#e89a4a',{handheld:true,material:'wood'}),
 mic:spec('Micrófono','music','#39475c',{handheld:true,power:true,material:'electronic'}),
 micStand:spec('Pedestal de micrófono','music','#2a3038',{handheld:true,material:'metal'}),
 midiKeyboard:spec('Teclado MIDI','music','#232933',{handheld:true,power:true,material:'electronic'}),
 computer:spec('Computadora de estudio','music','#2c3542',{handheld:false,power:true,material:'electronic'}),
 laptop:spec('Laptop / Portátil','music','#4a5564',{handheld:true,openable:true,power:true,material:'electronic'}),
 studioMonitor:spec('Monitor de audio','music','#242830',{handheld:false,power:true,material:'electronic'}),
 cables:spec('Cables de audio','music','#1e242c',{handheld:true,defaultHand:'left',material:'plastic'}),
 audioInterface:spec('Interfaz de audio','music','#b83232',{handheld:true,power:true,material:'electronic'}),
 sheetMusic:spec('Partituras','music','#fffbf0',{handheld:true,defaultHand:'left',breakable:false,material:'paper'}),
 instrumentCase:spec('Estuche de instrumento','music','#2a262e',{handheld:true,defaultHand:'left',openable:true,lockable:true,container:true,material:'wood'}),

 // ── 6. HOSPITAL Y GIMNASIO ─────────────────────────────────────────────────
 thermometer:spec('Termómetro','hospitalGym','#f0f5fa',{handheld:true,power:true,material:'glass'}),
 stethoscope:spec('Estetoscopio','hospitalGym','#2c4c6e',{handheld:true,defaultHand:'left',material:'metal'}),
 medicine:spec('Medicamentos genéricos','hospitalGym','#f2f6fa',{handheld:true,openable:true,consumable:true,material:'plastic'}),
 stretcher:spec('Camilla médica','hospitalGym','#dce8f2',{handheld:false,occupiable:true,material:'metal'}),
 wheelchair:spec('Silla de ruedas','hospitalGym','#3b5a7a',{handheld:false,occupiable:true,material:'metal'}),
 medicalChart:spec('Carpeta médica','hospitalGym','#4a8cc7',{handheld:true,defaultHand:'left',openable:true,material:'paper'}),
 dumbbell:spec('Pesas / Mancuerna','hospitalGym','#2c323b',{handheld:true,breakable:false,material:'metal'}),
 barbell:spec('Barra de pesas','hospitalGym','#323842',{handheld:true,breakable:false,material:'metal'}),
 weightBench:spec('Banco de ejercicio','hospitalGym','#2b313a',{handheld:false,occupiable:true,material:'metal'}),
 waterBottle:spec('Botella de agua','hospitalGym','#3db8e0',{handheld:true,openable:true,consumable:true,material:'plastic'}),
 medkit:spec('Botiquín táctico','hospitalGym','#f2f6fa',{handheld:true,openable:true,container:true,material:'plastic'}),
 clipboard:spec('Carpeta / Portapapeles','hospitalGym','#9e6b40',{handheld:true,defaultHand:'left',material:'wood'}),

 // ── 7. CALLE ───────────────────────────────────────────────────────────────
 bench:spec('Banca de parque','street','#8a5a3a',{handheld:false,occupiable:true,material:'wood'}),
 trashCan:spec('Zafacón','street','#3e6b4e',{handheld:false,openable:true,container:true,hinge:true,material:'metal'}),
 trafficCone:spec('Cono de tránsito','street','#f06824',{handheld:true,material:'plastic'}),
 streetPole:spec('Poste de luz','street','#4d5866',{handheld:false,power:true,material:'metal'}),
 trafficSign:spec('Señal de tránsito','street','#d93636',{handheld:false,material:'metal'}),
 cardboardBox:spec('Caja de cartón','street','#bd8b54',{handheld:true,openable:true,container:true,material:'paper'}),
 toolbox:spec('Caja de herramientas','street','#c93434',{handheld:true,openable:true,lockable:true,container:true,material:'metal'}),
 wrench:spec('Herramienta / Llave inglesa','street','#aeb8c2',{handheld:true,breakable:false,material:'metal'}),

 // ── 8. OTROS / AVENTURA / ACCIÓN / DRAMA ──────────────────────────────────
 torch:spec('Linterna','other','#374363',{handheld:true,power:true,material:'metal'}),
 paper:spec('Carta / Papel','other','#fffdf5',{handheld:true,breakable:false,material:'paper'}),
 ball:spec('Pelota','other','#ff6b6b',{handheld:true,material:'plastic'}),
 teddy:spec('Osito de peluche','other','#b57545',{handheld:true,material:'fabric'}),
 balloon:spec('Globo','other','#ff5e8a',{handheld:true,material:'plastic'}),
 kite:spec('Cometa / Chichigua','other','#52c7ff',{handheld:true,material:'paper'}),
 gift:spec('Regalo','other','#ff6b8b',{handheld:true,openable:true,container:true,material:'paper'}),
 wand:spec('Varita mágica','other','#ff85c0',{handheld:true,power:true,material:'wood'}),
 book:spec('Libro / Cuento','other','#4a8be0',{handheld:true,openable:true,material:'paper'}),
 crayon:spec('Crayón / Pincel','other','#ff5e5e',{handheld:true,material:'wood'}),
 magnifying:spec('Lupa','other','#b86f42',{handheld:true,material:'glass'}),
 map:spec('Mapa del tesoro','other','#f7e2b0',{handheld:true,openable:true,breakable:false,material:'paper'}),
 flower:spec('Flor','other','#ff86c8',{handheld:true,material:'fabric'}),
 star:spec('Estrella mágica','other','#ffe45e',{handheld:false,power:true,material:'glass'}),
 chest:spec('Cofre del tesoro','other','#8c522e',{handheld:false,openable:true,lockable:true,container:true,hinge:true,material:'wood'}),
 lantern:spec('Farol antiguo','other','#323a46',{handheld:true,power:true,material:'glass'}),
 candle:spec('Vela encendida','other','#f5efe0',{handheld:true,power:true,consumable:true,material:'wood'}),
 knife:spec('Cuchillo','other','#d6e0ea',{handheld:true,breakable:false,material:'metal'}),
 axe:spec('Hacha','other','#8a5738',{handheld:true,breakable:false,material:'metal'}),
 skull:spec('Calavera','other','#ece7dc',{handheld:true,material:'wood'}),
 cross:spec('Crucifijo / Amuleto','other','#d9a84e',{handheld:true,material:'metal'}),
 grimoire:spec('Grimorio maldito','other','#382038',{handheld:true,openable:true,material:'paper'}),
 radio:spec('Walkie-talkie / Radio','other','#2a3440',{handheld:true,power:true,material:'electronic'}),
 tombstone:spec('Lápida','other','#565d66',{handheld:false,material:'wood'}),
 pumpkin:spec('Calabaza de terror','other','#e87224',{handheld:false,power:true,material:'food'}),
 cauldron:spec('Caldero embrujado','other','#262830',{handheld:false,power:true,container:true,material:'metal'}),
 rifle:spec('Rifle táctico','other','#262e38',{handheld:true,material:'metal'}),
 katana:spec('Katana / Espada','other','#e4eef7',{handheld:true,material:'metal'}),
 shield:spec('Escudo táctico','other','#2a3644',{handheld:true,defaultHand:'left',material:'metal'}),
 grenade:spec('Granada','other','#4b6147',{handheld:true,material:'metal'}),
 bat:spec('Bate / Bastón','other','#b87a46',{handheld:true,material:'wood'}),
 briefcase:spec('Maletín metálico','other','#394452',{handheld:true,defaultHand:'left',openable:true,lockable:true,container:true,material:'metal'}),
 detonator:spec('Detonador','other','#36404d',{handheld:true,power:true,material:'electronic'}),
 barrel:spec('Barril explosivo','other','#c93232',{handheld:false,material:'metal'}),
 crate:spec('Caja militar','other','#4f5e44',{handheld:false,openable:true,container:true,material:'wood'}),
 barricade:spec('Barricada táctica','other','#545c66',{handheld:false,material:'metal'}),
 rose:spec('Rosa roja','other','#d92644',{handheld:true,material:'fabric'}),
 ring:spec('Anillo de compromiso','other','#f0c040',{handheld:true,openable:true,breakable:false,material:'metal'}),
 letter:spec('Carta sellada','other','#fff6e6',{handheld:true,openable:true,breakable:false,material:'paper'}),
 photo:spec('Foto / Recuerdo','other','#fffdf8',{handheld:true,material:'paper'}),
 tissue:spec('Pañuelo','other','#ffffff',{handheld:true,consumable:true,breakable:false,material:'paper'}),
 suitcase:spec('Maleta de viaje','other','#8c5a3c',{handheld:true,defaultHand:'left',openable:true,lockable:true,container:true,material:'fabric'}),
 bouquet:spec('Ramo de flores','other','#e83c62',{handheld:true,material:'fabric'}),
 vase:spec('Florero con rosas','other','#d8e4ec',{handheld:false,material:'glass'}),
 cameraProp:spec('Cámara fotográfica','other','#2b313a',{handheld:true,power:true,material:'electronic'}),
 trophy:spec('Trofeo dorado','other','#f2c94c',{handheld:true,material:'metal'}),
 cigarette:spec('Cigarrillo','other','#f7f5f0',{handheld:true,power:true,consumable:true,material:'paper'}),
 cigar:spec('Habano / Puro','other','#6e3f22',{handheld:true,power:true,consumable:true,material:'paper'}),
 cigarBox:spec('Caja de habanos','other','#7a4526',{handheld:true,openable:true,container:true,hinge:true,material:'wood'}),
 lighter:spec('Encendedor','other','#d94238',{handheld:true,power:true,material:'metal'}),
 toy:spec('Juguete infantil','other','#42a5e0',{handheld:true,material:'plastic'}),
 document:spec('Documento / Expediente','other','#fffdf5',{handheld:true,openable:true,breakable:false,material:'paper'}),
 custom:spec('Objeto genérico','other','#e8b85a',{
  handheld:true,openable:true,power:true,lockable:true,consumable:true,occupiable:true,container:true,material:'wood'
 })
};

export function getObjectSpec(type){
 return Object.hasOwn(objectCatalog,type)?objectCatalog[type]:objectCatalog.custom;
}
export function isHandheldObject(type){return getObjectSpec(type).handheld;}
export function isContainerObject(type){return getObjectSpec(type).container;}
export function hasHingeObject(type){return getObjectSpec(type).hinge;}
export function hasPowerObject(type){return getObjectSpec(type).power;}
export function objectCategoryOf(type){return getObjectSpec(type).cat;}

export function canPerformAction(type,action){
 const s=getObjectSpec(type);
 return s.actions.includes(action);
}

export function getObjectTypesMap(){
 const out={};
 for(const [k,v] of Object.entries(objectCatalog))out[k]=v.label;
 return out;
}

export function getHandheldPropsMap(){
 const out={};
 for(const [k,v] of Object.entries(objectCatalog)){
  if(v.handheld&&k!=='custom')out[k]=v.label;
 }
 return out;
}
