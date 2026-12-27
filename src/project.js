import {scene,haircuts,outfits} from './story.js';
import {normalizeObject} from './world-state.js';
import {normalizeEvents} from './timeline.js';
import {worldArchetypes} from './world-builder.js';

export const MAX_ACTORS=6;
export const actorPresets=[
  { id:'tito', name: 'Tito', color: '#f4ac41', skin: '#cf8e66', cap: true, hair:'#352639',style:'short',outfit:'hoodie',pants:'#374363',glasses:false,earrings:false,size:1,voice:{uri:'',pitch:.96,rate:1,fx:'none'} },
  { id:'luna', name: 'Luna', color: '#7e80ee', skin: '#a96147', cap: false, hair:'#352639',style:'puffs',outfit:'jacket',pants:'#393357',glasses:false,earrings:true,size:1,voice:{uri:'',pitch:1.12,rate:1.02,fx:'none'} },
  { id:'raul', name: 'Raúl', color: '#28c6b5', skin: '#c8835a', cap: false, hair:'#2f2233',style:'curls',outfit:'tee',pants:'#33445e',glasses:true,earrings:false,size:1.03,voice:{uri:'',pitch:.88,rate:.98,fx:'none'} },
  { id:'sofia', name: 'Sofía', color: '#e36b88', skin: '#b77456', cap: false, hair:'#4c2a24',style:'long',outfit:'jacket',pants:'#3d3552',glasses:false,earrings:true,size:.97,voice:{uri:'',pitch:1.18,rate:1.04,fx:'none'} },
  { id:'mateo', name: 'Mateo', color: '#6cb85b', skin: '#8e553e', cap: true, hair:'#261e2c',style:'short',outfit:'tee',pants:'#39424f',glasses:false,earrings:false,size:1.05,voice:{uri:'',pitch:.84,rate:.96,fx:'none'} },
  { id:'camila', name: 'Camila', color: '#e6884c', skin: '#d89b72', cap: false, hair:'#3a252a',style:'puffs',outfit:'hoodie',pants:'#35405c',glasses:true,earrings:true,size:.94,voice:{uri:'',pitch:1.22,rate:1.05,fx:'none'} }
];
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
  d.dubTts=raw.dubTts===true;
  for(const k of Object.keys(d.palette))d.palette[k]=color(raw.palette?.[k],d.palette[k]);
  const source=Array.isArray(raw.characters)&&raw.characters.length?raw.characters.slice(0,MAX_ACTORS):d.characters;
  const usedIds=new Set();
  d.characters=source.map((a={},i)=>{
    const p=makeActor(i);
    for(const key of ['color','skin','hair','pants'])p[key]=color(a[key],p[key]);
    for(const key of ['cap','glasses','earrings'])if(typeof a[key]==='boolean')p[key]=a[key];
    if(Object.hasOwn(haircuts,a.style))p.style=a.style;
    if(Object.hasOwn(outfits,a.outfit))p.outfit=a.outfit;
    p.size=clamp(finite(a.size,p.size),.75,1.18);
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
