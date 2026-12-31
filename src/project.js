import {scene,genders,builds,ages,haircuts,facialHairs,outfits,bottoms,shoeTypes,headwears,eyewears,accessories} from './story.js';
import {idleModes} from './idle.js';
import {normalizeObject} from './world-state.js';
import {normalizeEvents} from './timeline.js';
import {worldArchetypes} from './world-builder.js';
import {normalizeVehicle} from './vehicles.js';
import {normalizeAnatomy,normalizeFace,normalizeHairConfig,v3CastPresets} from './character-v3.js';
import {normalizeCartoon9Look} from './animation-lab/rig3d/cartoon9-look.js';

export const MAX_ACTORS=8;
export const defaultAudioMix=Object.freeze({
 autoDuck:true,
 dialogue:Object.freeze({gain:1}),
 laughs:Object.freeze({gain:.9,duckTo:.35,duckAttack:.05,duckRelease:.18}),
 sfx:Object.freeze({gain:.95,duckTo:.55,duckAttack:.04,duckRelease:.15}),
 ambience:Object.freeze({gain:.85,duckTo:.25,duckAttack:.08,duckRelease:.25}),
 music:Object.freeze({gain:.85,duckTo:.26,duckAttack:.06,duckRelease:.2})
});
export function normalizeAudioMix(raw={}){
 const c=(x,a,b)=>Math.max(a,Math.min(b,x));
 const n=(x,f)=>Number.isFinite(Number(x))?Number(x):f;
 const track=(key)=>{
  const base=defaultAudioMix[key], src=raw?.[key]||{};
  if(key==='dialogue')return {gain:+c(n(src.gain,base.gain),0,2).toFixed(3)};
  return {
   gain:+c(n(src.gain,base.gain),0,2).toFixed(3),
   duckTo:+c(n(src.duckTo,base.duckTo),.05,1).toFixed(3),
   duckAttack:+c(n(src.duckAttack,base.duckAttack),.01,.5).toFixed(3),
   duckRelease:+c(n(src.duckRelease,base.duckRelease),.02,1).toFixed(3)
  };
 };
 return {
  autoDuck:raw?.autoDuck!==false,
  dialogue:track('dialogue'),
  laughs:track('laughs'),
  sfx:track('sfx'),
  ambience:track('ambience'),
  music:track('music')
 };
}
export function getAudioMix(project){
 return normalizeAudioMix(project?.audioMix);
}
export const actorPresets=[
  { id:'tito', name: 'Tito', gender:'male', build:'average', age:'adult', color: '#f4ac41', skin: '#cf8e66', cap: true, headwear:'cap', hair:'#352639',style:'short',facialHair:'none',outfit:'hoodie',bottom:'pants',shoes:'sneakers',pants:'#374363',glasses:false,eyewear:'none',earrings:false,freckles:false,accessory:'none',size:1,voice:{uri:'',pitch:.96,rate:1,fx:'none'} },
  { id:'luna', name: 'Luna', gender:'female', build:'slim', age:'adult', color: '#7e80ee', skin: '#a96147', cap: false, headwear:'none', hair:'#352639',style:'puffs',facialHair:'none',outfit:'jacket',bottom:'pants',shoes:'sneakers',pants:'#393357',glasses:false,eyewear:'none',earrings:true,freckles:false,accessory:'none',size:1,voice:{uri:'',pitch:1.12,rate:1.02,fx:'none'} },
  { id:'raul', name: 'Raúl', gender:'male', build:'athletic', age:'adult', color: '#28c6b5', skin: '#c8835a', cap: false, headwear:'none', hair:'#2f2233',style:'curls',facialHair:'stubble',outfit:'tee',bottom:'pants',shoes:'sneakers',pants:'#33445e',glasses:true,eyewear:'glasses',earrings:false,freckles:false,accessory:'none',size:1.03,voice:{uri:'',pitch:.88,rate:.98,fx:'none'} },
  { id:'sofia', name: 'Sofía', gender:'female', build:'slim', age:'adult', color: '#e36b88', skin: '#b77456', cap: false, headwear:'none', hair:'#4c2a24',style:'long',facialHair:'none',outfit:'jacket',bottom:'skirt',shoes:'boots',pants:'#3d3552',glasses:false,eyewear:'none',earrings:true,freckles:false,accessory:'chain',size:.97,voice:{uri:'',pitch:1.18,rate:1.04,fx:'none'} },
  { id:'mateo', name: 'Mateo', gender:'male', build:'stocky', age:'adult', color: '#6cb85b', skin: '#8e553e', cap: true, headwear:'cap', hair:'#261e2c',style:'buzz',facialHair:'goatee',outfit:'tee',bottom:'joggers',shoes:'sneakers',pants:'#39424f',glasses:false,eyewear:'none',earrings:false,freckles:false,accessory:'watch',size:1.05,voice:{uri:'',pitch:.84,rate:.96,fx:'none'} },
  { id:'camila', name: 'Camila', gender:'female', build:'average', age:'adult', color: '#e6884c', skin: '#d89b72', cap: false, headwear:'headband', hair:'#3a252a',style:'bob',facialHair:'none',outfit:'hoodie',bottom:'pants',shoes:'sneakers',pants:'#35405c',glasses:true,eyewear:'round',earrings:true,freckles:true,accessory:'backpack',size:.94,voice:{uri:'',pitch:1.22,rate:1.05,fx:'none'} },
  { id:'carlos', name: 'Don Carlos', gender:'male', build:'stocky', age:'elder', color: '#5c7a8c', skin: '#b97b59', cap: false, headwear:'hat', hair:'#b8bec9',style:'sidepart',facialHair:'mustache',outfit:'vest',bottom:'pants',shoes:'formal',pants:'#3a3742',glasses:true,eyewear:'glasses',earrings:false,freckles:false,accessory:'tie',size:1.02,voice:{uri:'',pitch:.78,rate:.92,fx:'none'} },
  { id:'valeria', name: 'Valeria', gender:'female', build:'slim', age:'adult', color: '#d14b6a', skin: '#c48363', cap: false, headwear:'none', hair:'#2d1e26',style:'wavy',facialHair:'none',outfit:'dress',bottom:'skirt',shoes:'heels',pants:'#4b2438',glasses:false,eyewear:'sunglasses',earrings:true,freckles:false,accessory:'chain',size:.98,voice:{uri:'',pitch:1.16,rate:1.02,fx:'none'} }
];

export const characterTemplates={
  urbano:{label:'Urbano / Barrio',gender:'male',build:'average',age:'adult',style:'buzz',facialHair:'stubble',outfit:'hoodie',bottom:'joggers',shoes:'sneakers',headwear:'cap',eyewear:'none',accessory:'chain',color:'#f4ac41',pants:'#343f56',hair:'#27202d',skin:'#c88760',earrings:false,freckles:false,size:1.02},
  urbana:{label:'Urbana / Streetwear',gender:'female',build:'slim',age:'adult',style:'braids',facialHair:'none',outfit:'crop',bottom:'joggers',shoes:'sneakers',headwear:'bandana',eyewear:'sunglasses',accessory:'chain',color:'#e36b88',pants:'#2f364a',hair:'#2a1d28',skin:'#a86448',earrings:true,freckles:false,size:.97},
  ejecutivo:{label:'Ejecutivo',gender:'male',build:'athletic',age:'adult',style:'sidepart',facialHair:'beard',outfit:'suit',bottom:'pants',shoes:'formal',headwear:'none',eyewear:'glasses',accessory:'tie',color:'#2d3e56',pants:'#263347',hair:'#2c242b',skin:'#cf916c',earrings:false,freckles:false,size:1.05},
  ejecutiva:{label:'Ejecutiva',gender:'female',build:'slim',age:'adult',style:'bun',facialHair:'none',outfit:'suit',bottom:'skirt',shoes:'heels',headwear:'none',eyewear:'glasses',accessory:'chain',color:'#42395c',pants:'#352d4a',hair:'#3b2520',skin:'#d89e78',earrings:true,freckles:false,size:.98},
  doctora:{label:'Médico / Doctora',gender:'female',build:'average',age:'adult',style:'ponytail',facialHair:'none',outfit:'doctor',bottom:'pants',shoes:'sneakers',headwear:'none',eyewear:'round',accessory:'none',color:'#3ba6b8',pants:'#2f4961',hair:'#3d2824',skin:'#be7f5e',earrings:true,freckles:false,size:.98},
  policia:{label:'Policía / Guardia',gender:'male',build:'athletic',age:'adult',style:'short',facialHair:'mustache',outfit:'uniform',bottom:'pants',shoes:'boots',headwear:'cap',eyewear:'sunglasses',accessory:'watch',color:'#29446e',pants:'#1f3252',hair:'#231f28',skin:'#b47251',earrings:false,freckles:false,size:1.06},
  deportista:{label:'Deportista',gender:'male',build:'athletic',age:'adult',style:'afro',facialHair:'none',outfit:'jersey',bottom:'shorts',shoes:'sneakers',headwear:'headband',eyewear:'none',accessory:'watch',color:'#d94e4e',pants:'#263147',hair:'#201a24',skin:'#8b513b',earrings:false,freckles:false,size:1.04},
  estudiante:{label:'Estudiante',gender:'female',build:'slim',age:'adult',style:'bob',facialHair:'none',outfit:'sweater',bottom:'skirt',shoes:'sneakers',headwear:'none',eyewear:'round',accessory:'backpack',color:'#58997e',pants:'#353c52',hair:'#472b26',skin:'#dba37c',earrings:false,freckles:true,size:.94},
  abuelo:{label:'Abuelo / Mayor',gender:'male',build:'stocky',age:'elder',style:'bald',facialHair:'beard',outfit:'vest',bottom:'pants',shoes:'formal',headwear:'hat',eyewear:'glasses',accessory:'bowtie',color:'#6e6257',pants:'#3b3a44',hair:'#cfd4dc',skin:'#c28562',earrings:false,freckles:false,size:1},
  abuela:{label:'Abuela / Mayor',gender:'female',build:'average',age:'elder',style:'bun',facialHair:'none',outfit:'sweater',bottom:'longSkirt',shoes:'formal',headwear:'none',eyewear:'round',accessory:'scarf',color:'#9a6b9e',pants:'#463854',hair:'#d4d8e0',skin:'#be805d',earrings:true,freckles:false,size:.95},
  nino:{label:'Niño (Overol)',gender:'male',build:'average',age:'kid',style:'spiky',facialHair:'none',outfit:'overalls',bottom:'shorts',shoes:'sneakers',headwear:'propeller',eyewear:'none',accessory:'backpack',color:'#42a5e0',pants:'#37558a',hair:'#382722',skin:'#d69a72',earrings:false,freckles:true,size:.84},
  nina:{label:'Niña (Lazo)',gender:'female',build:'average',age:'kid',style:'puffs',facialHair:'none',outfit:'dress',bottom:'skirt',shoes:'sandals',headwear:'bow',eyewear:'none',accessory:'none',color:'#f07ba6',pants:'#a3436a',hair:'#34212a',skin:'#b46e50',earrings:false,freckles:true,size:.82},
  supernino:{label:'Superhéroe infantil',gender:'neutral',build:'average',age:'kid',style:'curls',facialHair:'none',outfit:'superhero',bottom:'joggers',shoes:'boots',headwear:'none',eyewear:'none',accessory:'none',color:'#e84552',pants:'#2f5396',hair:'#2b1e2e',skin:'#c88862',earrings:false,freckles:true,size:.84},
  escolar:{label:'Escolar infantil',gender:'female',build:'average',age:'kid',style:'bob',facialHair:'none',outfit:'school',bottom:'skirt',shoes:'formal',headwear:'ears',eyewear:'round',accessory:'backpack',color:'#3f6bb8',pants:'#2b3c61',hair:'#422922',skin:'#dba07a',earrings:false,freckles:true,size:.82},
  pijama:{label:'Pijama / Cuento',gender:'male',build:'average',age:'kid',style:'short',facialHair:'none',outfit:'pajamas',bottom:'pants',shoes:'sandals',headwear:'none',eyewear:'none',accessory:'none',color:'#657de8',pants:'#4c60bf',hair:'#2f2230',skin:'#be7e5c',earrings:false,freckles:false,size:.82},
  elegante:{label:'Gala / Fiesta',gender:'female',build:'slim',age:'adult',style:'wavy',facialHair:'none',outfit:'dress',bottom:'longSkirt',shoes:'heels',headwear:'crown',eyewear:'none',accessory:'chain',color:'#b8385e',pants:'#78223d',hair:'#2b1c22',skin:'#c98b68',earrings:true,freckles:false,size:1},
  detective:{label:'Detective / Misterio',gender:'neutral',build:'average',age:'adult',style:'sidepart',facialHair:'stubble',outfit:'coat',bottom:'pants',shoes:'boots',headwear:'hat',eyewear:'none',accessory:'scarf',color:'#7a6452',pants:'#333442',hair:'#30252c',skin:'#d09774',earrings:false,freckles:false,size:1.03},
  sobreviviente:{label:'Sobreviviente (Terror)',gender:'female',build:'slim',age:'adult',style:'ponytail',facialHair:'none',outfit:'tattered',bottom:'pants',shoes:'boots',headwear:'none',eyewear:'none',accessory:'backpack',color:'#58695e',pants:'#2f353d',hair:'#2b1e24',skin:'#cfa084',earrings:false,freckles:false,size:.98},
  encapuchado:{label:'Encapuchado / Cultista',gender:'neutral',build:'average',age:'adult',style:'bald',facialHair:'none',outfit:'cloak',bottom:'longSkirt',shoes:'boots',headwear:'hood',eyewear:'none',accessory:'none',color:'#231d2e',pants:'#181421',hair:'#1a1624',skin:'#a79db0',earrings:false,freckles:false,size:1.08},
  enmascarado:{label:'Enmascarado / Slasher',gender:'male',build:'stocky',age:'adult',style:'buzz',facialHair:'none',outfit:'coat',bottom:'pants',shoes:'boots',headwear:'mask',eyewear:'none',accessory:'none',color:'#2b333d',pants:'#1f242c',hair:'#222028',skin:'#c2a596',earrings:false,freckles:false,size:1.14},
  vampiro:{label:'Gótico / Vampiro',gender:'male',build:'slim',age:'adult',style:'sidepart',facialHair:'goatee',outfit:'gothic',bottom:'pants',shoes:'formal',headwear:'none',eyewear:'none',accessory:'bowtie',color:'#331b2b',pants:'#1d1624',hair:'#191522',skin:'#d8d4de',earrings:false,freckles:false,size:1.06},
  fantasma:{label:'Espectro / Poseído',gender:'female',build:'slim',age:'adult',style:'long',facialHair:'none',outfit:'cloak',bottom:'longSkirt',shoes:'sandals',headwear:'none',eyewear:'none',accessory:'none',color:'#708294',pants:'#4f5d6b',hair:'#1f242e',skin:'#c8d4de',earrings:false,freckles:false,size:1},
  agente:{label:'Agente Secreto / Espía',gender:'male',build:'athletic',age:'adult',style:'sidepart',facialHair:'stubble',outfit:'suit',bottom:'pants',shoes:'formal',headwear:'headset',eyewear:'sunglasses',accessory:'tie',color:'#1f2533',pants:'#181d29',hair:'#231d26',skin:'#c98b68',earrings:false,freckles:false,size:1.06},
  tactico:{label:'Soldado / SWAT',gender:'male',build:'stocky',age:'adult',style:'buzz',facialHair:'none',outfit:'tactical',bottom:'joggers',shoes:'boots',headwear:'tacticalHelmet',eyewear:'goggles',accessory:'watch',color:'#2f3d47',pants:'#253038',hair:'#201c24',skin:'#b47654',earrings:false,freckles:false,size:1.08},
  artistaMarcial:{label:'Artista Marcial',gender:'male',build:'athletic',age:'adult',style:'spiky',facialHair:'none',outfit:'gi',bottom:'pants',shoes:'sneakers',headwear:'bandana',eyewear:'none',accessory:'none',color:'#e8edf2',pants:'#d6dde6',hair:'#1e1926',skin:'#cf926c',earrings:false,freckles:false,size:1.04},
  motoquero:{label:'Motoquero / Rebelde',gender:'female',build:'athletic',age:'adult',style:'ponytail',facialHair:'none',outfit:'leather',bottom:'pants',shoes:'boots',headwear:'none',eyewear:'goggles',accessory:'chain',color:'#2a2630',pants:'#252e40',hair:'#301e26',skin:'#bc7a58',earrings:true,freckles:false,size:1.01},
  ciber:{label:'Cyberpunk / Mercenario',gender:'neutral',build:'athletic',age:'adult',style:'spiky',facialHair:'none',outfit:'armor',bottom:'joggers',shoes:'boots',headwear:'none',eyewear:'visor',accessory:'watch',color:'#2c3d59',pants:'#20293d',hair:'#3be0ff',skin:'#c78c6c',earrings:false,freckles:false,size:1.05},
  protagonistaDrama:{label:'Protagonista (Drama)',gender:'female',build:'slim',age:'adult',style:'wavy',facialHair:'none',outfit:'trench',bottom:'pants',shoes:'boots',headwear:'none',eyewear:'none',accessory:'scarf',color:'#c29b70',pants:'#32384a',hair:'#3d241f',skin:'#d09370',earrings:true,freckles:false,size:.98},
  galan:{label:'Galán / Gala (Drama)',gender:'male',build:'athletic',age:'adult',style:'sidepart',facialHair:'stubble',outfit:'tuxedo',bottom:'pants',shoes:'formal',headwear:'none',eyewear:'none',accessory:'bowtie',color:'#1c202e',pants:'#171a26',hair:'#241c24',skin:'#c48462',earrings:false,freckles:false,size:1.06},
  novia:{label:'Novia / Boda',gender:'female',build:'slim',age:'adult',style:'bun',facialHair:'none',outfit:'gown',bottom:'longSkirt',shoes:'heels',headwear:'veil',eyewear:'none',accessory:'chain',color:'#f4f0e8',pants:'#e8e2d5',hair:'#3a2520',skin:'#cfa080',earrings:true,freckles:false,size:.98},
  villana:{label:'Villana / Telenovela',gender:'female',build:'slim',age:'adult',style:'long',facialHair:'none',outfit:'gown',bottom:'longSkirt',shoes:'heels',headwear:'tiara',eyewear:'none',accessory:'chain',color:'#7d182d',pants:'#54101e',hair:'#1f1622',skin:'#d69c7a',earrings:true,freckles:false,size:1.01},
  bohemio:{label:'Bohemio / Poeta',gender:'neutral',build:'slim',age:'adult',style:'curls',facialHair:'none',outfit:'cardigan',bottom:'pants',shoes:'formal',headwear:'beret',eyewear:'round',accessory:'scarf',color:'#7d5b4b',pants:'#38333d',hair:'#332226',skin:'#c98e6b',earrings:false,freckles:true,size:1},
  japosai:{label:'V3 · Japosai (Obeso)',...structuredClone(v3CastPresets.japosai)},
  ciwa:{label:'V3 · Ciwa (Bajito)',...structuredClone(v3CastPresets.ciwa)},
  chris:{label:'V3 · Chris (Alto)',...structuredClone(v3CastPresets.chris)},
  diablo:{label:'V3 · El Diablo',...structuredClone(v3CastPresets.diablo)},
  caraDemo:{label:'V3 · Cara Demo (Parecido)',...structuredClone(v3CastPresets.cara_demo)}
};

export function makeActor(index){
  const base=structuredClone(actorPresets[index%actorPresets.length]);
  if(index>=actorPresets.length){base.name='Actor '+(index+1);base.id='actor_'+(index+1);}
  return base;
}

export const defaults = {
  schemaVersion: '2.0',
  title: 'Se fue la luz',
  duration: 15,
  demo: true,
  crowd: 24,
  traffic: true,
  seed: 20261226,
  setting: 'laia',
  labels: true,
  showHud: false,
  place: 0,
  palette: { wall: '#df895c', roof: '#db986f', accent: '#28c6b5', sky: '#7194b6', road: '#374961' },
  characters: actorPresets.slice(0,2).map(a=>structuredClone(a)),
  worlds: [],
  objects: [],
  vehicles: [],
  events: [],
  audioMarkers: [],
  lipSyncOffset: 0,
  cameraSpeed: 1, shake: 0.35,
  powerCut: 6.1, lightReturn: 11.2,
  captions: [
    {start: 0.65, end: 3.5, text: 'Todo iba normal en el barrio…'},
    {start: 3.7, end: 6.05, text: 'Hasta que pasó lo de siempre.'},
    {start: 6.35, end: 9.5, speaker:0, text: '¿Otra vez sin luz?'},
    {start: 9.7, end: 12.1, speaker:1, text: 'Tranquilo, tengo linterna.'},
    {start: 12.3, end: 14.8, speaker:0, text: '¡Eso es sobrevivir!'}
  ]
};

const clamp = (x,a,b)=>Math.max(a,Math.min(b,x));
const finite = (x,f)=>Number.isFinite(Number(x))?Number(x):f;
const color = (x,f)=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x:f;
const slug = (s,f)=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9_-]+/g,'_').replace(/^_|_$/g,'')||f;
export function normalize(raw={}){
  const d=structuredClone(defaults);
  if(raw.metadata&&typeof raw.metadata==='object'&&!Array.isArray(raw.metadata))d.metadata=structuredClone(raw.metadata);
  d.schemaVersion=raw.schemaVersion?String(raw.schemaVersion):'1.0';
  const duration=clamp(finite(raw.duration,d.duration),5,600);
  d.duration=duration; d.title=String(raw.title??d.title).slice(0,75);
  d.demo=raw.demo!==false;
  d.idleMode=idleModes.includes(raw.idleMode)?raw.idleMode:'natural';
  d.traffic=typeof raw.traffic==='boolean'?raw.traffic:d.traffic;
  d.crowd=Math.round(clamp(finite(raw.crowd,d.crowd),0,60));
  d.seed=Math.round(finite(raw.seed,d.seed));
  d.worlds=Array.isArray(raw.worlds)?raw.worlds.filter(w=>w&&typeof w==='object').map((w,i)=>({
    id:typeof w.id==='string'&&w.id.trim()?w.id.trim().slice(0,40):'world_'+(i+1),
    name:String(w.name??'Escenario').slice(0,36),
    archetype:Object.hasOwn(worldArchetypes,w.archetype)?w.archetype:'custom',
    inside:typeof w.inside==='boolean'?w.inside:undefined,
    dimensions:w.dimensions&&typeof w.dimensions==='object'?{
      w:clamp(finite(w.dimensions.w,18),8,30),
      h:clamp(finite(w.dimensions.h,6),3.6,10),
      d:clamp(finite(w.dimensions.d,14),8,24)
    }:undefined,
    material:['matte','glossy','metal','wood','stone'].includes(w.material)?w.material:'matte',
    roomLight:w.roomLight&&typeof w.roomLight==='object'?{
      color:color(w.roomLight.color,'#ffe2a8'),
      intensity:clamp(finite(w.roomLight.intensity,6),0,20),
      x:clamp(finite(w.roomLight.x,0),-12,12),
      y:clamp(finite(w.roomLight.y,3.6),1,9),
      z:clamp(finite(w.roomLight.z,-1.5),-10,8)
    }:undefined,
    floorColor:color(w.floorColor,''),
    wallColor:color(w.wallColor,''),
    accentColor:color(w.accentColor,''),
    skyColor:color(w.skyColor,''),
    doors:Array.isArray(w.doors)?w.doors.slice(0,12):[],
    furniture:Array.isArray(w.furniture)?w.furniture.slice(0,24):[],
    props:Array.isArray(w.props)?w.props.slice(0,80):[]
  })):[];
  const customWorldIds=new Set(d.worlds.map(w=>w.id));
  d.setting=(['laia','barrio','downtown','costero'].includes(raw.setting)||Object.hasOwn(worldArchetypes,raw.setting)||customWorldIds.has(raw.setting))?raw.setting:'barrio';
  d.place=Math.round(clamp(finite(raw.place,0),0,11));
  d.labels=raw.labels!==false;
  d.showHud=raw.showHud===true;
  d.dubTts=raw.dubTts===true;
  for(const k of Object.keys(d.palette))d.palette[k]=color(raw.palette?.[k],d.palette[k]);
  const source=Array.isArray(raw.characters)&&raw.characters.length?raw.characters.slice(0,MAX_ACTORS):d.characters;
  const usedIds=new Set();
  d.characters=source.map((a={},i)=>{
    const p=makeActor(i);
    for(const key of ['color','skin','hair','pants'])p[key]=color(a[key],p[key]);
    for(const key of ['cap','glasses','earrings','freckles'])if(typeof a[key]==='boolean')p[key]=a[key];
    if(Object.hasOwn(genders,a.gender))p.gender=a.gender;
    if(p.gender==='male'&&a.earrings===undefined)p.earrings=false;
    if(Object.hasOwn(builds,a.build))p.build=a.build;
    if(Object.hasOwn(ages,a.age))p.age=a.age;
    if(Object.hasOwn(haircuts,a.style))p.style=a.style;
    if(Object.hasOwn(facialHairs,a.facialHair))p.facialHair=a.facialHair;
    if(Object.hasOwn(outfits,a.outfit))p.outfit=a.outfit;
    if(Object.hasOwn(bottoms,a.bottom))p.bottom=a.bottom;
    if(Object.hasOwn(shoeTypes,a.shoes))p.shoes=a.shoes;
    if(Object.hasOwn(accessories,a.accessory))p.accessory=a.accessory;
    // Backward-compatible sync between cap <-> headwear and glasses <-> eyewear
    if(Object.hasOwn(headwears,a.headwear)){
      p.headwear=a.headwear;
      p.cap=a.headwear==='cap';
    }else if(typeof a.cap==='boolean'){
      p.headwear=a.cap?'cap':'none';
    }
    if(Object.hasOwn(eyewears,a.eyewear)){
      p.eyewear=a.eyewear;
      p.glasses=a.eyewear!=='none';
    }else if(typeof a.glasses==='boolean'){
      p.eyewear=a.glasses?'glasses':'none';
    }
    p.size=clamp(finite(a.size,p.size),.72,1.35);
    if(a.anatomy&&typeof a.anatomy==='object')p.anatomy=normalizeAnatomy(a.anatomy,p.build);
    if(a.face&&typeof a.face==='object')p.face=normalizeFace(a.face,{...p,anatomy:p.anatomy});
    if(a.hairConfig&&typeof a.hairConfig==='object')p.hairConfig=normalizeHairConfig(a.hairConfig);
    if(['anime','cartoon9'].includes(a.visualProfile))p.visualProfile=a.visualProfile;
    if(p.visualProfile==='anime'&&a.face?.jawShape==='sharp')p.face.jawShape='sharp';
    if(a.cartoon9Look!==undefined)p.cartoon9Look=normalizeCartoon9Look(a.cartoon9Look);
    if(typeof a.silhouetteOnly==='boolean')p.silhouetteOnly=a.silhouetteOnly;
    p.name=String(a.name??p.name).trim().slice(0,24)||p.name;
    let id=typeof a.id==='string'&&a.id.trim()?slug(a.id,'actor_'+i):slug(p.name,'actor_'+i);
    if(usedIds.has(id))id=id+'_'+i;
    usedIds.add(id);
    p.id=id;
    if(typeof a.role==='string')p.role=a.role.slice(0,40);
    if(typeof a.personality==='string')p.personality=a.personality.slice(0,80);
    const v=a.voice??{};
    const voicePause=v.pauseAfter!==undefined&&v.pauseAfter!==null&&v.pauseAfter!==''&&Number.isFinite(+v.pauseAfter)
      ?+clamp(+v.pauseAfter,-.35,3).toFixed(3):undefined;
    p.voice={
      uri:typeof v.uri==='string'?v.uri.slice(0,120):p.voice.uri,
      profile:typeof v.profile==='string'&&/^[a-z0-9][a-z0-9_-]{0,47}$/.test(v.profile)?v.profile:'auto',
      pitch:clamp(finite(v.pitch,p.voice.pitch),.6,1.6),
      rate:clamp(finite(v.rate,p.voice.rate),.7,1.4),
      fx:['none','phone','echo','robot'].includes(v.fx)?v.fx:'none',
      ...(voicePause!==undefined?{pauseAfter:voicePause}:{})
    };
    return p;
  });
  const count=d.characters.length;
  d.objects=Array.isArray(raw.objects)?raw.objects.map((o,i)=>normalizeObject(o,i,d.characters)):[];
  d.vehicles=Array.isArray(raw.vehicles)?raw.vehicles.map((v,i)=>normalizeVehicle(v,i,d.characters)):[];
  d.captions=(Array.isArray(raw.captions)?raw.captions:d.captions).filter(x=>x&&Number.isFinite(+x.start)&&Number.isFinite(+x.end)&&+x.end>+x.start).map(x=>({...scene(x,count,d.characters),start:clamp(+x.start,0,duration),end:clamp(+x.end,0,duration),text:String(x.text??'').slice(0,320)})).filter(x=>x.end>x.start).sort((a,b)=>a.start-b.start);
  d.events=normalizeEvents(raw.events,d.characters,duration,d.captions);
  if(raw.audioMix&&typeof raw.audioMix==='object'&&!Array.isArray(raw.audioMix)){
    d.audioMix=normalizeAudioMix(raw.audioMix);
  }
  d.audioMarkers=Array.isArray(raw.audioMarkers)?raw.audioMarkers.filter(m=>m&&Number.isFinite(+m.time)).map((m,i)=>({
    id:typeof m.id==='string'&&m.id.trim()?m.id.trim().slice(0,32):'mk_'+(i+1),
    time:clamp(+m.time,0,duration),
    label:String(m.label??'').slice(0,48),
    action:typeof m.action==='string'?m.action:'',
    camera:typeof m.camera==='string'?m.camera:'',
    speaker:Number.isInteger(+m.speaker)?+m.speaker:-1
  })).sort((a,b)=>a.time-b.time):[];
  d.lipSyncOffset=clamp(finite(raw.lipSyncOffset,0),-.5,.5);
  d.cameraSpeed=clamp(finite(raw.cameraSpeed,1),0.4,2);
  d.shake=clamp(finite(raw.shake,.35),0,1);
  d.powerCut=clamp(finite(raw.powerCut,6.1),0,duration);
  d.lightReturn=clamp(finite(raw.lightReturn,11.2),d.powerCut,duration);
  return d;
}
