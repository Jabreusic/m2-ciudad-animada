import {streets as outdoorSets} from './exteriores.js';
import {worldArchetypes} from './world-builder.js';
import {sampleSfxLabels,sampleAmbienceLabels} from './sample-bank.js';
export const zones=[
 {name:'Colmado Laia',short:'Laia',room:'Mostrador',point:[468,336],color:'#dc6535'},
 {name:'Iglesia Fuente de Liberación Central',short:'Iglesia',room:'Templo',point:[504,172],color:'#496c85'},
 {name:'Ferretería Fernández Cuevas',short:'Ferretería',room:'Tienda',point:[77,375],color:'#2774a0'},
 {name:'Colmado Altura y Clase',short:'Altura y Clase',room:'Área de dominó',point:[656,417],color:'#bc6039'},
 {name:'Kanajo',short:'Kanajo',room:'Comedor',point:[302,76],color:'#bd582f'},
 {name:'Casa · C. M4',short:'Casa',room:'Sala',point:[309,506],color:'#35786a'},
 {name:'Parque y Cancha · C. 1ª',short:'Parque',room:'Glorieta',point:[518,474],color:'#3e8e5c'},
 {name:'Barbería El Corte · C. 2da',short:'Barbería',room:'Barbería',point:[156,258],color:'#2d68a8'},
 {name:'Salón Bella · C. M6',short:'Salón',room:'Salón',point:[116,128],color:'#b84c7c'},
 {name:'Café La Esquina · Las Torres',short:'Café',room:'Cafetería',point:[662,174],color:'#b9743a'},
 {name:'Parada de Guaguas · C. 22',short:'Parada',room:'Oficina',point:[748,294],color:'#487b9e'},
 {name:'Callejón Norte · C. 1ª',short:'Callejón',room:'Estudio',point:[374,134],color:'#6d557a'}
];
export const spaces={outside:'Exterior',inside:'Interior',kitchen:'Cocina',bedroom:'Habitación'};
export const lights={
 auto:'Del proyecto',
 day:'Día',
 dawn:'Amanecer',
 warm:'Atardecer',
 overcast:'Nublado',
 night:'Noche',
 off:'Apagón',
 dramatic:'Dramática (alto contraste)',
 horror:'Terror psicológico',
 neon:'Neón nocturno',
 emergency:'Emergencia (alerta)',
 backlight:'Contraluz / Silueta'
};
export const moves={
 still:'Fija',
 smart:'Inteligente (según acción)',
 push:'Acercamiento',
 pull:'Alejamiento',
 dollyZoom:'Dolly zoom (vértigo)',
 tracking:'Travelling (seguimiento)',
 truckLeft:'Travelling lateral ←',
 truckRight:'Travelling lateral →',
 craneLeft:'Grúa lateral ←',
 craneRight:'Grúa lateral →',
 pan:'Desplazamiento',
 panLeft:'Paneo ←',
 panRight:'Paneo →',
 craneUp:'Grúa ↑',
 craneDown:'Grúa ↓',
 orbit:'Órbita →',
 orbitRev:'Órbita ←',
 handheld:'Cámara en mano'
};
export const weathers={clear:'Despejado',rain:'Lluvia',storm:'Tormenta eléctrica',snow:'Nieve',wind:'Viento',fog:'Neblina / Drama'};
export const crowdModes={
 normal:'Caminar normal',
 auto:'Reacción automática (inteligente)',
 gossip:'Chismear / Conversar en grupos',
 watch:'Curiosear / Mirar (bochinche)',
 run:'Correr (carrera rápida)',
 panic:'Pánico / Huir despavoridos',
 shock:'Sorpresa / Congelados',
 cheer:'Celebrar / Aplaudir',
 protest:'Protesta / Agitación',
 scatter:'Dispersarse (vaciar calle)'
};
export const crowdTypes={
 mixed:'Mixta (barrio general)',
 kids:'Niños / Escolares',
 adults:'Adultos / Transeúntes',
 families:'Familias',
 passengers:'Pasajeros / Viajeros',
 spectators:'Espectadores / Público'
};
export const filters={none:'Normal',pastel:'Pastel / Serie infantil',dreamy:'Ensueño / Cuento',melancholy:'Melancolía (Drama)',goldenHour:'Hora dorada (Romance)',tealOrange:'Blockbuster (Teal & Orange)',thermal:'Cámara térmica (Acción)',vhs:'VHS / Found Footage',horror:'Terror / Pesadilla',nightVision:'Visión nocturna',cinema:'Cine (letterbox)',warm:'Cálido / Nostalgia',cold:'Frío / Tensión',noir:'Blanco y negro',sepia:'Flashback (sepia)',speed:'Líneas de acción',security:'Cámara de seguridad (CCTV)'};
export const textStyles={subtitle:'Subtítulo cine',bubble:'Globo de cómic',card:'Cartel / Intertítulo'};
export const sfxList={
 none:'Sin sonido',
 pop:'Pop cómico',
 boing:'Boing / Rebote',
 whoosh:'Whoosh / Acción',
 hit:'Golpe / Impacto',
 gunshot:'Disparo',
 burst:'Ráfaga de disparos',
 ricochet:'Rebote de bala',
 struggle:'Forcejeo / Lucha',
 animeClash:'Choque anime / Impacto',
 flashStep:'Flash-step / Teletransporte',
 powerAura:'Carga de aura anime',
 glass:'Cristal roto',
 door:'Puerta',
 footstep:'Pasos',
 heartbeat:'Latido de suspenso',
 siren:'Sirena policial',
 thunder:'Trueno',
 horn:'Bocina de carro',
 bell:'Timbre / Campana',
 dramatic:'Suspenso dramático',
 applause:'Celebración',
 crowdMurmur:'Murmullo / Chisme de multitud',
 crowdGasp:'Asombro colectivo (gasp)',
 crowdPanic:'Gritos y carreras de pánico',
 ...sampleSfxLabels
};
export const ambiences={
 none:'Sin ambiente',
 city:'Ciudad / Calle',
 rain:'Lluvia ambiental',
 night:'Noche / Grillos',
 wind:'Viento',
 indoor:'Interior tranquilo',
 tension:'Tensión / Dron bajo',
 ...sampleAmbienceLabels
};
export const voiceStyles={
 normal:'Normal',
 whisper:'Susurro',
 shout:'Grito',
 inner:'Monólogo interno',
 offscreen:'Voz fuera de cámara',
 phone:'Llamada telefónica'
};
export const transitions={
 cut:'Corte directo',
 fade:'Fundido a negro',
 flash:'Destello blanco (impacto)',
 whipLeft:'Barrido rápido ← (whip pan)',
 whipRight:'Barrido rápido → (whip pan)',
 wipeLeft:'Cortinilla ←',
 wipeRight:'Cortinilla →',
 iris:'Cierre circular (iris)',
 starWipe:'Cortinilla de estrella (infantil)',
 circlePop:'Pop circular (cartoon)',
 bloodWipe:'Cortinilla oscura / sangre (terror)',
 staticCut:'Corte de estática VHS',
 slashCut:'Corte de espada (acción)',
 shatter:'Impacto flash (acción)',
 dissolve:'Fundido suave (drama)',
 curtain:'Telón teatral (drama)',
 glitchCut:'Corte glitch'
};
export const blurModes={
 none:'Sin desenfoque',
 soft:'Desenfoque suave',
 radial:'Blur radial (velocidad / impacto)',
 motion:'Motion blur direccional',
 depth:'Profundidad de campo (bordes)'
};
const num=(x,d,min,max)=>Number.isFinite(+x)?Math.min(max,Math.max(min,+x)):d;

export function defaultSlot(i,count=2){
 if(count<=1)return {x:0,z:-.3};
 if(count===2)return {x:i?1.4:-1.4,z:i?-.2:-.42};
 const span=Math.min(4.2,(count-1)*.95);
 const x=+(-span+(2*span*i)/(count-1)).toFixed(2);
 const z=+(-.48+(i%2)*.24+(i>=4?.08:0)).toFixed(2);
 return {x,z};
}

// Keep legacy framing for streets. Interior marks extend to the rear service aisle.
const seriesRooms=new Set(['casaCiwaInt','casaCrisInt','estudioJabreuInt','carroConchoInt','guaguaInt','restauranteComedor','restauranteCocina','restauranteAlmacen']);
const traversalWorlds=Object.assign(Object.create(null),{
 parqueCancha:{width:9.5,back:-3.4},
 paseoBarrio:{width:11.5,back:-3.2},
 street:{width:10.5,back:-3.4},
 highway:{width:12,back:-3}
});
export function isSeriesRoom(world){
 return seriesRooms.has(world);
}
export function roomBounds(world){
 return outdoorSets[world]?{width:6.2,back:-3.1}:seriesRooms.has(world)?{width:6.2,back:-3.6}:traversalWorlds[world]??null;
}
export function staging(raw,count=2){
 const zone=Number.isInteger(raw.zone)&&zones[raw.zone]?raw.zone:-1;
 const allowHome=zone===5||zone===-1;
 const space=raw.space==='kitchen'&&allowHome?'kitchen':raw.space==='bedroom'&&allowHome?'bedroom':raw.space==='inside'?'inside':'outside';
 const mp=Array.isArray(raw.mapPoint)&&raw.mapPoint.length===2&&Number.isFinite(+raw.mapPoint[0])&&Number.isFinite(+raw.mapPoint[1])
  ?[Math.round(Math.max(10,Math.min(796,+raw.mapPoint[0]))),Math.round(Math.max(10,Math.min(581,+raw.mapPoint[1])))]
  :null;
 const mapYaw=Number.isFinite(raw.mapYaw===null||raw.mapYaw===undefined||raw.mapYaw===''?NaN:+raw.mapYaw)
  ?Math.round(Math.max(-180,Math.min(180,+raw.mapYaw)))
  :null;
 return {zone,space,mapPoint:mp,mapYaw,
  world:typeof raw.world==='string'&&raw.world.trim()?raw.world.trim().slice(0,40):'',
  light:Object.hasOwn(lights,raw.light)?raw.light:'auto',
  lightTo:Object.hasOwn(lights,raw.lightTo)?raw.lightTo:'auto',
  move:Object.hasOwn(moves,raw.move)?raw.move:'still',
  fade:num(raw.fade,0,0,1),zoom:num(raw.zoom,1,.7,1.6),
  transition:Object.hasOwn(transitions,raw.transition)?raw.transition:'cut',
  transitionDur:num(raw.transitionDur,.35,.08,1.2),
  blur:num(raw.blur,0,0,1),
  blurMode:Object.hasOwn(blurModes,raw.blurMode)?raw.blurMode:'none',
  timeScale:num(raw.timeScale,1,.2,2.5),
  dof:num(raw.dof,0,0,1),
  camYaw:num(raw.camYaw,0,-180,180),camPitch:num(raw.camPitch,0,-35,45),camRoll:num(raw.camRoll,0,-20,20),
  weather:Object.hasOwn(weathers,raw.weather)?raw.weather:'clear',
  filter:Object.hasOwn(filters,raw.filter)?raw.filter:'none',
  fx:Array.isArray(raw.fx)?raw.fx.filter(f=>f&&typeof f==='object'&&typeof f.type==='string'):[],
  textStyle:Object.hasOwn(textStyles,raw.textStyle)?raw.textStyle:'subtitle',
  sfx:Object.hasOwn(sfxList,raw.sfx)?raw.sfx:'none',
  ambience:Object.hasOwn(ambiences,raw.ambience)?raw.ambience:'none',
  sfxGain:num(raw.sfxGain,1,0,1.5),ambienceGain:num(raw.ambienceGain,1,0,1.5),
  voiceStyle:Object.hasOwn(voiceStyles,raw.voiceStyle)?raw.voiceStyle:'normal',
  sceneShake:num(raw.sceneShake,0,0,1),
  crowdOn:raw.crowdOn!==false,
  crowdMode:Object.hasOwn(crowdModes,raw.crowdMode)?raw.crowdMode:'normal',
  crowdDensity:num(raw.crowdDensity,1,0,1),
  crowdSpeed:num(raw.crowdSpeed,1,.2,3),
  crowdFocus:raw.crowdFocus==='actors'||raw.crowdFocus===undefined||raw.crowdFocus===null||raw.crowdFocus===''?'actors':num(raw.crowdFocus,0,-10,10),
  trafficOn:raw.trafficOn!==false,
  blocking:Array.from({length:count},(_,i)=>{
   const a=raw.blocking?.[i]??{}, slot=defaultSlot(i,count);
   const {width=5,back=-1.22}=roomBounds(raw.world)??{};
   return {visible:a.visible!==false,manual:a.manual===true,
    x:num(a.x,slot.x,-width,width),endX:num(a.endX,slot.x,-width,width),
    z:num(a.z,slot.z,back,2.96),endZ:num(a.endZ,slot.z,back,2.96)};
  })};
}
export function nearestZone(x,y){
 let best=0,bestD=Infinity;
 zones.forEach((z,i)=>{const d=Math.hypot(z.point[0]-x,z.point[1]-y);if(d<bestD){bestD=d;best=i;}});
 return best;
}
export function location(c,q){
 const worldRef=q?.world||(q?.zone<0||q?.zone===undefined?c.setting:'');
 const customWorld=Array.isArray(c.worlds)?c.worlds.find(w=>w.id===worldRef):null;
 const archetype=customWorld?(Object.hasOwn(worldArchetypes,customWorld.archetype)?customWorld.archetype:'custom'):(Object.hasOwn(worldArchetypes,worldRef)?worldRef:null);
 if(archetype){
  const base=worldArchetypes[archetype];
  const inside=typeof customWorld?.inside==='boolean'?customWorld.inside:base.inside;
  const name=customWorld?.name||base.name;
  return {place:0,space:inside?'inside':'outside',setting:worldRef,world:archetype,customWorld,inside,mapPoint:[468,336],customPoint:false,name};
 }
 const hasPoint=Array.isArray(q?.mapPoint)&&q.mapPoint.length===2;
 const local=q?.zone>=0;
 const place=local?q.zone:hasPoint?nearestZone(q.mapPoint[0],q.mapPoint[1]):c.place;
 const rawSpace=q?.space??'outside';
 const space=(rawSpace==='kitchen'||rawSpace==='bedroom')&&place!==5?'inside':rawSpace;
 const setting=local||hasPoint||space!=='outside'?'laia':c.setting;
 const mapPoint=hasPoint?q.mapPoint:zones[place]?.point??[468,336];
 const mapYaw=Number.isFinite(q?.mapYaw)?q.mapYaw:null;
 const zoneLabel=zones[place]?.short??'Barrio';
 const name=setting==='laia'?(hasPoint&&!local?zoneLabel+' · Punto':zoneLabel):({barrio:'Ruta 12',downtown:'Centro',costero:'Costa'})[setting];
 return {place,space,setting,world:null,customWorld:null,inside:space!=='outside',mapPoint,mapYaw,customPoint:hasPoint&&!local,name};
}
