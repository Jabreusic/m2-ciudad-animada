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
export const lights={auto:'Del proyecto',day:'Día',warm:'Atardecer',night:'Noche',off:'Apagón'};
export const moves={
 still:'Fija',
 push:'Acercamiento',
 pull:'Alejamiento',
 pan:'Desplazamiento',
 panLeft:'Paneo ←',
 panRight:'Paneo →',
 craneUp:'Grúa ↑',
 craneDown:'Grúa ↓',
 orbit:'Órbita →',
 orbitRev:'Órbita ←',
 handheld:'Cámara en mano'
};
export const weathers={clear:'Despejado',rain:'Lluvia',fog:'Neblina / Drama'};
export const filters={none:'Normal',cinema:'Cine (letterbox)',warm:'Cálido / Nostalgia',cold:'Frío / Tensión',noir:'Blanco y negro',sepia:'Flashback (sepia)',speed:'Líneas de acción'};
export const textStyles={subtitle:'Subtítulo cine',bubble:'Globo de cómic',card:'Cartel / Intertítulo'};
export const sfxList={none:'Sin sonido',pop:'Pop cómico',boing:'Boing / Rebote',whoosh:'Whoosh / Acción',hit:'Golpe / Impacto',thunder:'Trueno',horn:'Bocina de carro',bell:'Timbre / Campana',dramatic:'Suspenso dramático',applause:'Celebración'};
const num=(x,d,min,max)=>Number.isFinite(+x)?Math.min(max,Math.max(min,+x)):d;

export function defaultSlot(i,count=2){
 if(count<=1)return {x:0,z:-.3};
 if(count===2)return {x:i?1.4:-1.4,z:i?-.2:-.42};
 const span=Math.min(4.2,(count-1)*.95);
 const x=+(-span+(2*span*i)/(count-1)).toFixed(2);
 const z=+(-.48+(i%2)*.24+(i>=4?.08:0)).toFixed(2);
 return {x,z};
}

export function staging(raw,count=2){
 const zone=Number.isInteger(raw.zone)&&zones[raw.zone]?raw.zone:-1;
 const allowHome=zone===5||zone===-1;
 const space=raw.space==='kitchen'&&allowHome?'kitchen':raw.space==='bedroom'&&allowHome?'bedroom':raw.space==='inside'?'inside':'outside';
 const mp=Array.isArray(raw.mapPoint)&&raw.mapPoint.length===2&&Number.isFinite(+raw.mapPoint[0])&&Number.isFinite(+raw.mapPoint[1])
  ?[Math.round(Math.max(10,Math.min(796,+raw.mapPoint[0]))),Math.round(Math.max(10,Math.min(581,+raw.mapPoint[1])))]
  :null;
 return {zone,space,mapPoint:mp,
  light:Object.hasOwn(lights,raw.light)?raw.light:'auto',
  move:Object.hasOwn(moves,raw.move)?raw.move:'still',
  fade:num(raw.fade,0,0,1),zoom:num(raw.zoom,1,.7,1.6),
  camYaw:num(raw.camYaw,0,-180,180),camPitch:num(raw.camPitch,0,-35,45),camRoll:num(raw.camRoll,0,-20,20),
  weather:Object.hasOwn(weathers,raw.weather)?raw.weather:'clear',
  filter:Object.hasOwn(filters,raw.filter)?raw.filter:'none',
  textStyle:Object.hasOwn(textStyles,raw.textStyle)?raw.textStyle:'subtitle',
  sfx:Object.hasOwn(sfxList,raw.sfx)?raw.sfx:'none',
  sceneShake:num(raw.sceneShake,0,0,1),
  crowdOn:raw.crowdOn!==false,
  trafficOn:raw.trafficOn!==false,
  blocking:Array.from({length:count},(_,i)=>{
   const a=raw.blocking?.[i]??{}, slot=defaultSlot(i,count);
   return {visible:a.visible!==false,manual:a.manual===true,
    x:num(a.x,slot.x,-5,5),endX:num(a.endX,slot.x,-5,5),
    z:num(a.z,slot.z,-1.22,2.96),endZ:num(a.endZ,slot.z,-1.22,2.96)};
  })};
}
export function nearestZone(x,y){
 let best=0,bestD=Infinity;
 zones.forEach((z,i)=>{const d=Math.hypot(z.point[0]-x,z.point[1]-y);if(d<bestD){bestD=d;best=i;}});
 return best;
}
export function location(c,q){
 const hasPoint=Array.isArray(q?.mapPoint)&&q.mapPoint.length===2;
 const local=q?.zone>=0;
 const place=local?q.zone:hasPoint?nearestZone(q.mapPoint[0],q.mapPoint[1]):c.place;
 const rawSpace=q?.space??'outside';
 const space=(rawSpace==='kitchen'||rawSpace==='bedroom')&&place!==5?'inside':rawSpace;
 const setting=local||hasPoint||space!=='outside'?'laia':c.setting;
 const mapPoint=hasPoint?q.mapPoint:zones[place]?.point??[468,336];
 const zoneLabel=zones[place]?.short??'Barrio';
 const name=setting==='laia'?(hasPoint&&!local?zoneLabel+' · Punto':zoneLabel):({barrio:'Ruta 12',downtown:'Centro',costero:'Costa'})[setting];
 return {place,space,setting,inside:space!=='outside',mapPoint,customPoint:hasPoint&&!local,name};
}
