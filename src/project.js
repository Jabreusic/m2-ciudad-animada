import {scene,genders,builds,ages,haircuts,facialHairs,outfits,bottoms,shoeTypes,headwears,eyewears,accessories} from './story.js';
import {normalizeObject} from './world-state.js';
import {normalizeEvents} from './timeline.js';
import {worldArchetypes} from './world-builder.js';

export const MAX_ACTORS=8;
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
  nino:{label:'Niño',gender:'male',build:'slim',age:'kid',style:'spiky',facialHair:'none',outfit:'tee',bottom:'shorts',shoes:'sneakers',headwear:'cap',eyewear:'none',accessory:'backpack',color:'#42a5e0',pants:'#374d6e',hair:'#2e2230',skin:'#d69a72',earrings:false,freckles:true,size:.8},
  nina:{label:'Niña',gender:'female',build:'slim',age:'kid',style:'puffs',facialHair:'none',outfit:'dress',bottom:'skirt',shoes:'sandals',headwear:'headband',eyewear:'none',accessory:'none',color:'#f07ba6',pants:'#a3436a',hair:'#34212a',skin:'#b46e50',earrings:false,freckles:true,size:.78},
  elegante:{label:'Gala / Fiesta',gender:'female',build:'slim',age:'adult',style:'wavy',facialHair:'none',outfit:'dress',bottom:'longSkirt',shoes:'heels',headwear:'crown',eyewear:'none',accessory:'chain',color:'#b8385e',pants:'#78223d',hair:'#2b1c22',skin:'#c98b68',earrings:true,freckles:false,size:1},
  detective:{label:'Detective / Misterio',gender:'neutral',build:'average',age:'adult',style:'sidepart',facialHair:'stubble',outfit:'coat',bottom:'pants',shoes:'boots',headwear:'hat',eyewear:'none',accessory:'scarf',color:'#7a6452',pants:'#333442',hair:'#30252c',skin:'#d09774',earrings:false,freckles:false,size:1.03}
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
  events: [],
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
  d.schemaVersion=raw.schemaVersion?String(raw.schemaVersion):'1.0';
  const duration=clamp(finite(raw.duration,d.duration),5,300);
  d.duration=duration; d.title=String(raw.title??d.title).slice(0,75);
  d.demo=raw.demo!==false;
  d.traffic=typeof raw.traffic==='boolean'?raw.traffic:d.traffic;
  d.crowd=Math.round(clamp(finite(raw.crowd,d.crowd),0,60));
  d.seed=Math.round(finite(raw.seed,d.seed));
  d.worlds=Array.isArray(raw.worlds)?raw.worlds.filter(w=>w&&typeof w==='object').map((w,i)=>({
    id:typeof w.id==='string'&&w.id.trim()?w.id.trim().slice(0,40):'world_'+(i+1),
    name:String(w.name??'Escenario').slice(0,36),
    archetype:Object.hasOwn(worldArchetypes,w.archetype)?w.archetype:'custom',
    inside:typeof w.inside==='boolean'?w.inside:undefined,
    floorColor:color(w.floorColor,''),
    wallColor:color(w.wallColor,''),
    accentColor:color(w.accentColor,''),
    skyColor:color(w.skyColor,''),
    props:Array.isArray(w.props)?w.props.slice(0,60):[]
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
    p.size=clamp(finite(a.size,p.size),.72,1.22);
    p.name=String(a.name??p.name).trim().slice(0,24)||p.name;
    let id=typeof a.id==='string'&&a.id.trim()?slug(a.id,'actor_'+i):slug(p.name,'actor_'+i);
    if(usedIds.has(id))id=id+'_'+i;
    usedIds.add(id);
    p.id=id;
    if(typeof a.role==='string')p.role=a.role.slice(0,40);
    if(typeof a.personality==='string')p.personality=a.personality.slice(0,80);
    const v=a.voice??{};
    p.voice={
      uri:typeof v.uri==='string'?v.uri.slice(0,120):p.voice.uri,
      pitch:clamp(finite(v.pitch,p.voice.pitch),.6,1.6),
      rate:clamp(finite(v.rate,p.voice.rate),.7,1.4),
      fx:['none','phone','echo','robot'].includes(v.fx)?v.fx:'none'
    };
    return p;
  });
  const count=d.characters.length;
  d.objects=Array.isArray(raw.objects)?raw.objects.map((o,i)=>normalizeObject(o,i,d.characters)):[];
  d.events=normalizeEvents(raw.events,d.characters,duration);
  d.cameraSpeed=clamp(finite(raw.cameraSpeed,1),0.4,2);
  d.shake=clamp(finite(raw.shake,.35),0,1);
  d.powerCut=clamp(finite(raw.powerCut,6.1),0,duration);
  d.lightReturn=clamp(finite(raw.lightReturn,11.2),d.powerCut,duration);
  d.captions=(Array.isArray(raw.captions)?raw.captions:d.captions).filter(x=>x&&Number.isFinite(+x.start)&&Number.isFinite(+x.end)&&+x.end>+x.start).map(x=>({...scene(x,count,d.characters),start:clamp(+x.start,0,duration),end:clamp(+x.end,0,duration),text:String(x.text??'').slice(0,180)})).filter(x=>x.end>x.start).sort((a,b)=>a.start-b.start);
  return d;
}
