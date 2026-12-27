import {staging,location,defaultSlot} from './zones.js';
export const actions={
 auto:'Automático',
 idle:'En reposo',
 right:'Caminar →',
 left:'Caminar ←',
 runRight:'Correr →',
 runLeft:'Correr ←',
 wave:'Saludar',
 point:'Señalar',
 talk:'Gesticular',
 think:'Pensar',
 crossed:'Brazos cruzados',
 celebrate:'Celebrar',
 shock:'Sorpresa',
 laugh:'Reír',
 sad:'Tristeza',
 jump:'Saltar',
 sit:'Sentado',
 crouch:'Agachado',
 fall:'Caída / Tropiezo',
 punch:'Golpe / Acción',
 dodge:'Esquivar / Guardia',
 phone:'Mirar celular'
};
export const expressions={
 auto:'Automática',
 neutral:'Neutral',
 happy:'Feliz',
 angry:'Enojado',
 sad:'Triste',
 cry:'Llorando',
 shock:'Sorpresa',
 suspicious:'Sospecha',
 shy:'Avergonzado',
 wink:'Guiño'
};
export const props={
 none:'Ninguno',
 phone:'Celular',
 cup:'Taza / Café',
 bag:'Bolsa',
 torch:'Linterna',
 paper:'Carta / Papel',
 umbrella:'Paraguas',
 mic:'Micrófono'
};
export const emotes={
 none:'Sin ícono',
 question:'Pregunta (?)',
 excl:'Exclamación (!)',
 wtf:'Sorpresa (?!)',
 sweat:'Gota de sudor',
 anger:'Vena de enojo',
 heart:'Corazones',
 stars:'Estrellas'
};
export const angles={
 auto:'Automático',
 front:'De frente',
 left:'Tres cuartos ←',
 right:'Tres cuartos →',
 profileLeft:'Perfil ←',
 profileRight:'Perfil →',
 backLeft:'Espalda ¾ ←',
 backRight:'Espalda ¾ →',
 back:'De espaldas'
};
import {rig} from './camera-rig.js';
export const cameras={
 free:'Cámara libre · A/B',
 auto:'Recorrido original',
 map:'Vista aérea',fly:'Sobrevuelo',
 establishing:'Plano general abierto',
 wide:'General',
 duo:'Plano de dos',
 medium:'Plano medio',
 diagLeft:'Diagonal ¾ izquierdo',
 diagRight:'Diagonal ¾ derecho',
 left:'Lateral izquierdo',
 right:'Lateral derecho',
 otsLeft:'Sobre el hombro · izq → der',
 otsRight:'Sobre el hombro · der → izq',
 back:'Desde atrás',
 high:'Picado',
 bird:'Cenital (desde arriba)',
 low:'Contrapicado',
 worm:'Contrapicado extremo',
 dutch:'Plano holandés',
 speaker:'Primer plano · Quien habla',
 one:'Primer plano · 1',
 two:'Primer plano · 2'
};
export const haircuts={short:'Corto',puffs:'Dos moños',curls:'Rizos',long:'Largo'};
export const outfits={hoodie:'Sudadera',jacket:'Chaqueta',tee:'Camiseta'};

export function cameraKeyForActor(i){
 return i===0?'one':i===1?'two':'actor'+i;
}
export function cameraTarget(camera,count=2){
 let idx=-1;
 if(camera==='one')idx=0;
 else if(camera==='two')idx=1;
 else if(typeof camera==='string'&&/^actor\d+$/.test(camera))idx=+camera.slice(5);
 return idx>=0&&idx<count?idx:-1;
}
export function cameraOptions(names){
 const out={};
 for(const [k,v] of Object.entries(cameras)){
  if(k==='one'||k==='two')continue;
  out[k]=k==='duo'&&names.length>2?'Plano grupal':v;
 }
 names.forEach((name,i)=>{out[cameraKeyForActor(i)]='Primer plano · '+name;});
 return out;
}

const pick=(options,key,fallback='auto')=>Object.hasOwn(options,key)?key:fallback;
function pickCamera(key,count){
 if(cameraTarget(key,count)>=0)return key;
 if(key==='one'||key==='two')return 'auto';
 return Object.hasOwn(cameras,key)?key:'auto';
}
let sceneSeq=0;
export function nextSceneId(){return 'sc_'+(++sceneSeq)+'_'+Math.random().toString(36).slice(2,6);}
export function scene(raw,count=2){
 const n=Math.max(1,count);
 const sp=Number.isInteger(raw.speaker)&&raw.speaker>=0&&raw.speaker<n?raw.speaker:-1;
 const vg=Number.isFinite(+raw.voiceGain)?Math.max(.2,Math.min(2,+raw.voiceGain)):1;
 return {
  id:typeof raw.id==='string'&&raw.id?raw.id:nextSceneId(),
  voiceGain:vg,
  ...staging(raw,n),rig:rig(raw.rig,n),
  speaker:sp,
  camera:pickCamera(raw.camera,n),
  actions:Array.from({length:n},(_,i)=>pick(actions,raw.actions?.[i],'auto')),
  angles:Array.from({length:n},(_,i)=>pick(angles,raw.angles?.[i],'auto')),
  expressions:Array.from({length:n},(_,i)=>pick(expressions,raw.expressions?.[i],'auto')),
  props:Array.from({length:n},(_,i)=>pick(props,raw.props?.[i],'none')),
  emotes:Array.from({length:n},(_,i)=>pick(emotes,raw.emotes?.[i],'none'))
 };
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};
export function wrapAngle(a){
 let r=(a+Math.PI)%(Math.PI*2);
 if(r<0)r+=Math.PI*2;
 return r-Math.PI;
}
function lerpAngle(a,b,u){
 return wrapAngle(a+wrapAngle(b-a)*u);
}

function moveSign(action,inDemoWalk){
 if(action==='left'||action==='runLeft')return -1;
 if(action==='right'||action==='runRight'||(action==='auto'&&inDemoWalk))return 1;
 return 0;
}
function isRunningAction(action){
 return action==='runLeft'||action==='runRight';
}
// World-space yaw in radians: 0 = facing +Z (street/front), +PI/2 = facing +X (right),
// -PI/2 = facing -X (left), PI = facing -Z (buildings/back).
function resolveWorldYaw(angle,action,walking,running,sign,towards){
 if(angle==='front')return 0;
 if(angle==='left')return -.78;
 if(angle==='right')return .78;
 if(angle==='profileLeft')return -Math.PI/2;
 if(angle==='profileRight')return Math.PI/2;
 if(angle==='backLeft')return -2.35;
 if(angle==='backRight')return 2.35;
 if(angle==='back')return Math.PI;
 if(walking)return sign*(running?1.52:1.34);
 if(action==='shock'||action==='celebrate')return towards*.42;
 return towards*.82;
}

export function direction(c,t){
 const count=Math.max(1,c.characters.length);
 const index=c.captions.findIndex(q=>t>=q.start&&t<q.end);
 const cue=c.captions[index];
 const selected=cue??c.captions.filter(q=>q.end<=t).at(-1);
 const set=location(c,selected);
 const prevCue=index>0?c.captions[index-1]:null;
 const endWalk=c.demo?3.4*c.duration/15:0;
 const limits=[-6,5.6];
 const spacing=count<=2?1.55:Math.max(.92,7.8/count);
 const slots=Array.from({length:count},(_,i)=>defaultSlot(i,count));
 // Integrate all actor paths together, including completed scenes when seeking.
 const x=count===2?(c.demo?[-3.5,-.7]:[-1.25,1.55]):slots.map(s=>clamp(c.demo?s.x-1.8:s.x,...limits));
 const distance=new Array(count).fill(0);
 function move(start,end,commands){
  const span=Math.min(t,end)-start;
  if(span<=0)return;
  const next=Array.from({length:count},(_,i)=>{
   const action=commands?.[i]??'auto';
   const dx=action==='auto'&&endWalk?2.25*clamp(Math.min(endWalk,t,end)-start,0,endWalk)/endWalk:
    action==='left'?-span*.94:action==='right'?span*.94:
    action==='runLeft'?-span*1.78:action==='runRight'?span*1.78:0;
   return clamp(x[i]+dx,...limits);
  });
  if(count===2){
   if(next[1]-next[0]<spacing){
    const closing=Math.max(0,next[0]-x[0])+Math.max(0,x[1]-next[1]);
    const ratio=clamp((x[1]-x[0]-spacing)/(closing||1),0,1);
    const left=next[0]<=x[0]?next[0]:next[1]>=x[1]?next[1]-spacing:x[0]+(next[0]-x[0])*ratio;
    next[0]=clamp(left,limits[0],limits[1]-spacing);next[1]=next[0]+spacing;
   }
  }else if(count>2){
   const order=Array.from({length:count},(_,i)=>i).sort((a,b)=>x[a]-x[b]);
   for(let pass=0;pass<3;pass++){
    for(let k=0;k<order.length-1;k++){
     const a=order[k],b=order[k+1];
     const overlap=spacing-(next[b]-next[a]);
     if(overlap>0){
      next[a]=clamp(next[a]-overlap*.5,limits[0],limits[1]);
      next[b]=clamp(next[b]+overlap*.5,limits[0],limits[1]);
     }
    }
   }
  }
  for(let i=0;i<count;i++){distance[i]+=Math.abs(next[i]-x[i]);x[i]=next[i]}
 }
 let last=0;
 for(const q of c.captions){
  if(q.start>t)break;
  move(last,q.start);
  const here=location(c,q);
  if(here.inside||q.zone>=0){
   const prior=location(c,c.captions[c.captions.indexOf(q)-1]);
   if(prior.place!==here.place||prior.space!==here.space||prior.setting!==here.setting){
    slots.forEach((s,i)=>{x[i]=s.x});distance.fill(0);
   }
  }
  move(Math.max(last,q.start),q.end,q.actions);
  last=Math.max(last,q.end);
 }
 move(last,t);
 const inDemoWalk=t<endWalk;
 const signs=Array.from({length:count},(_,i)=>moveSign(cue?.actions[i]??'auto',inDemoWalk));
 const finalX=[...x], finalZ=slots.map(s=>s.z), visibleFlags=new Array(count).fill(true);
 const manualFlags=new Array(count).fill(false), manualWalk=new Array(count).fill(false), manualYaw=new Array(count).fill(null);

 // First pass: resolve manual blocking positions & visibility for all actors
 for(let i=0;i<count;i++){
  const a=selected?.blocking?.[i];
  visibleFlags[i]=a?.visible!==false;
  if(a?.manual){
   manualFlags[i]=true;
   const u=clamp((t-selected.start)/(selected.end-selected.start),0,1);
   const dx=a.endX-a.x,dz=a.endZ-a.z;
   finalX[i]=a.x+dx*u;finalZ[i]=a.z+dz*u;distance[i]=Math.hypot(dx,dz)*u;
   manualWalk[i]=u<1&&Math.hypot(dx,dz)>.01;
   signs[i]=Math.sign(dx);
   if(manualWalk[i])manualYaw[i]=Math.atan2(dx,dz);
  }
 }

 const actors=c.characters.map((p,i)=>{
  const action=cue?.actions[i]??'auto',angle=cue?.angles[i]??'auto',sign=signs[i];
  let walking=false;
  if(manualFlags[i]){
   walking=manualWalk[i];
  }else{
   let blocked=false;
   if(count===2){
    blocked=x[1]-x[0]<=spacing+.0001&&signs[0]>signs[1]&&sign===(i?-1:1);
    walking=!blocked&&sign!==0&&(sign>0?x[i]<limits[1]-.001:x[i]>limits[0]+.001)
      &&!(x[1]-x[0]<=spacing+.0001&&(sign>0?x[1]>=limits[1]-.001:x[0]<=limits[0]+.001));
   }else{
    walking=sign!==0&&(sign>0?x[i]<limits[1]-.001:x[i]>limits[0]+.001);
   }
  }
  const running=walking&&isRunningAction(action);
  // Look toward the active speaker if visible, otherwise nearest visible neighbor.
  let towards=0;
  if(cue?.speaker>=0&&cue.speaker!==i&&visibleFlags[cue.speaker]){
   towards=Math.sign(finalX[cue.speaker]-finalX[i]);
  }else{
   let bestDist=Infinity,bestDir=0;
   for(let j=0;j<count;j++){
    if(j===i||!visibleFlags[j])continue;
    const d=Math.abs(finalX[j]-finalX[i]);
    if(d<bestDist){bestDist=d;bestDir=Math.sign(finalX[j]-finalX[i]);}
   }
   towards=bestDir||(i%2?-1:1);
  }
  let worldYaw=resolveWorldYaw(angle,action,walking,running,sign,towards);
  const elapsed=cue?t-cue.start:0;
  // Smooth deterministic angular turn at scene boundaries or end of demo walk.
  if(cue&&prevCue&&elapsed<.26){
   const prevAction=prevCue.actions[i]??'auto';
   const prevAngle=prevCue.angles[i]??'auto';
   const prevSign=moveSign(prevAction,prevCue.end<=endWalk);
   const prevYaw=resolveWorldYaw(prevAngle,prevAction,prevSign!==0,isRunningAction(prevAction),prevSign,towards);
   worldYaw=lerpAngle(prevYaw,worldYaw,smooth(elapsed/.26));
  }else if(angle==='auto'&&action==='auto'&&endWalk>0&&t>=endWalk&&t<endWalk+.3){
   worldYaw=lerpAngle(1.34,worldYaw,smooth((t-endWalk)/.3));
  }
  if(manualYaw[i]!==null&&angle==='auto')worldYaw=manualYaw[i];
  let jump=0,jumpPhase=-1;
  if(action==='jump'){
   const cycle=Math.min(1.08,Math.max(.55,cue?cue.end-cue.start:.95));
   const u=(elapsed%cycle)/cycle;
   jumpPhase=u;
   if(u>=.14&&u<=.74){
    const air=(u-.14)/.6;
    jump=.48*Math.sin(Math.PI*air);
   }
  }
  const absW=Math.abs(worldYaw);
  const back=absW>2.72;
  const turn=back?0:Math.sign(worldYaw)*clamp(absW/(Math.PI/2),0,1);
  const expression=cue?.expressions?.[i]??'auto';
  const prop=cue?.props?.[i]??'none';
  const emote=cue?.emotes?.[i]??'none';
  return {visible:visibleFlags[i],z:finalZ[i],x:finalX[i],walking,running,worldYaw,turn,back,action,expression,prop,emote,elapsed,jump,jumpPhase,speaking:cue?.speaker===i&&!!cue.text,distance:distance[i]};
 });
 return {actors,cue,index,set};
}
