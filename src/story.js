import {staging,location,defaultSlot} from './zones.js';
import {evaluateWorldState,normalizeInteraction,resolveActorIndex} from './world-state.js';
import {normalizeCueLayers,evaluateActorLayers,evaluateNarrativeState} from './timeline.js';
import {screenSpec,screenAt} from './sitcom.js';
import {actionModes,directAction} from './action.js';
import {normalizeCombat,evaluateCombat} from './combat.js';
import {evaluateVehicles,getSeatWorldPose} from './vehicles.js';
import {getSetAnchors,resolveAnchorTarget,movableChairs} from './anchors.js';
import {applyChairArrangements} from './animation-lab/rig3d/chair-arrangement.js';
import {getActorWorldScale} from './character-v3.js';
import {getHandheldPropsMap} from './object-catalog.js';
export const actions={
 typePhone:'Escribir y enviar',readPhone:'Leer mensaje',readPaper:'Leer papel / documento',searchPocket:'Buscar en bolsillo',
 openDrawer:'Abrir gaveta',serveFood:'Servir comida',playGuitar:'Tocar guitarra',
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
 handsOnHead:'Manos a la cabeza',
 shock:'Sorpresa',
 laugh:'Reír',
 sad:'Tristeza',
 jump:'Saltar',
 sit:'Sentado',
 crouch:'Agachado',
 lean:'Apoyado',
 standUp:'Levantarse',
 ride:'Conducir / En vehículo',
 fall:'Caída / Tropiezo',
 lie:'Acostado',
 limp:'Cojear →',
 hug:'Abrazar',
 argue:'Discutir',
 eat:'Comer',
 drink:'Beber',
 carry:'Cargar objeto',
 work:'Trabajar / Teclear',
 punch:'Golpe / Acción',
 dodge:'Esquivar / Guardia',
 aim:'Apuntar arma',
 shoot:'Disparar',
 takeCover:'Cubrirse',
 grapple:'Forcejear',
 shove:'Empujar',
 block:'Bloquear golpe',
 hitReact:'Recibir impacto',
 dash:'Dash / Flash-step anime',
 combo:'Combo de 3 golpes',
 kick:'Patada alta / voladora',
 uppercut:'Gancho ascendente',
 clash:'Choque de fuerzas',
 parry:'Desvío / Parry',
 knockback:'Salir volando (knockback)',
 powerUp:'Carga de aura anime',
 phone:'Mirar celular',
 dance:'Bailar',
 clap:'Aplaudir',
 kneel:'Arrodillarse',
 facepalm:'Facepalm / Vergüenza',
 shrug:'Encogerse de hombros',
 sneak:'Sigilo →',
 sneakLeft:'Sigilo ←',
 bow:'Reverencia / Saludo',
 stretch:'Estirarse',
 salute:'Saludo militar',
 panic:'Pánico',
 doubleTake:'Doble mirada cómica',
 bellyLaugh:'Carcajada (agarrarse barriga)',
 faint:'Desmayo cómico',
 interrupt:'Interrumpir (alto ahí)',
 whisper:'Susurrar',
 flex:'Presumir músculos',
 dramaticGasp:'Sobresalto dramático',
 slowClap:'Aplauso lento sarcástico',
 eyebrowRaise:'Levantar una ceja'
};
export const expressions={
 auto:'Automática',
 neutral:'Neutral',
 happy:'Feliz',
 angry:'Enojado',
 sad:'Triste',
 cry:'Llorando',
 shock:'Sorpresa',
 fear:'Miedo',
 anxious:'Ansiedad',
 confused:'Confusión',
 tired:'Cansancio',
 nervous:'Nerviosismo',
 sarcastic:'Sarcasmo',
 suspicious:'Sospecha',
 shy:'Avergonzado',
 wink:'Guiño',
 terrified:'Aterrorizado',
 possessed:'Poseído (ojos brillantes)',
 creepy:'Sonrisa siniestra',
 determined:'Determinado / Combate',
 smirk:'Sonrisa confiada',
 battleCry:'Grito de batalla',
 heartbroken:'Corazón roto',
 inLove:'Enamorado/a',
 betrayed:'Traicionado / Herido',
 melancholy:'Melancolía / Nostalgia',
 jawDrop:'Mandíbula caída (comedia)',
 eyePop:'Ojos saltones (impacto)',
 deadpan:'Cara de póker (sin emoción)',
 disgusted:'Asco exagerado',
 cringe:'Vergüenza ajena (dientes)',
 evilGrin:'Sonrisa diabólica',
 exhausted:'Agotado (lengua afuera)',
 starstruck:'Ojos de estrella'
};
export const props={
 none:'Ninguno',
 gun:'Pistola / Arma',
 ...getHandheldPropsMap()
};
export const emotes={
 none:'Sin ícono',
 question:'Pregunta (?)',
 excl:'Exclamación (!)',
 wtf:'Sorpresa (?!)',
 sweat:'Gota de sudor',
 anger:'Vena de enojo',
 heart:'Corazones',
 stars:'Estrellas',
 sparkle:'Brillos mágicos',
 music:'Notas musicales (♪♫)',
 idea:'Idea (bombillo)',
 sleep:'Sueño (Zzz)',
 rainbow:'Arcoíris',
 ghost:'Fantasma',
 skull:'Calavera / Peligro',
 scream:'Ondas de grito',
 target:'Mira / Objetivo',
 boom:'Explosión cómic',
 fire:'Fuego / Determinación',
 brokenHeart:'Corazón roto',
 teardrop:'Lágrima dramática',
 gasp:'Revelación / Impacto dramático'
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
 back:'De espaldas',
 camera:'Mirar a cámara',
 away:'De espaldas a cámara',
 partner:'Mirar al otro actor'
};
import {rig} from './camera-rig.js';
export const cameras={
 free:'Cámara libre · A/B',
 director:'Director automático',
 sitcomMaster:'Sitcom · Máster del set',
 sitcomTwo:'Sitcom · Plano de dos',
 sitcomThree:'Sitcom · Plano de tres',
 sitcomSingle:'Sitcom · Plano medio individual',
 sitcomReaction:'Sitcom · Reacción',
 sitcomOTS:'Sitcom · Contraplano sobre hombro',
 sitcomInsert:'Sitcom · Detalle de objeto',
 sitcom:'Sitcom · Plano/contraplano y reacción',
 auto:'Recorrido original',
 map:'Vista aérea',fly:'Sobrevuelo',
 aerialOrbit:'Dron aéreo · Órbita',
 aerialSweep:'Dron aéreo · Barrido',
 aerialTop:'Dron aéreo · Cenital',
 extremeWide:'Gran plano general',
 establishing:'Plano general abierto',
 wide:'General',
 duo:'Plano de dos',
 american:'Plano americano',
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
 pov:'Cámara subjetiva (POV)',
 security:'Cámara de seguridad (CCTV)',
 follow:'Cámara de seguimiento',
 followVehicle:'Seguimiento de vehículo',
 followObject:'Seguimiento de objeto',
 detail:'Plano detalle',
 ecu:'Primerísimo primer plano',
 speaker:'Primer plano · Quien habla',
 reaction:'Plano reacción (quien escucha)',
 twoShotTight:'Plano cerrado de dos (comedia)',
 dialogueCycle:'Alternancia diálogo / reacción',
 faceDetail:'Detalle facial',
 handDetail:'Detalle de manos / gesto',
 silhouetteWide:'Plano general de siluetas',
 one:'Primer plano · 1',
 two:'Primer plano · 2'
};
export const genders={
 neutral:'Neutro',
 female:'Femenino',
 male:'Masculino'
};
export const builds={
 average:'Estándar',
 slim:'Delgado/a',
 athletic:'Atlético/a',
 muscular:'Musculoso/a',
 stocky:'Robusto/a',
 obese:'Obeso/a',
 short:'Bajito/a',
 tall:'Alto/a'
};
export const ages={
 adult:'Joven / Adulto',
 kid:'Niño / Niña',
 elder:'Mayor'
};
export const haircuts={
 short:'Corto',
 puffs:'Dos moños',
 curls:'Rizos',
 long:'Largo',
 bald:'Calvo / Rapado',
 buzz:'Rapado militar',
 fade:'Degradado clásico (Fade)',
 lowFade:'Degradado bajo (Low Fade)',
 highFade:'Degradado alto (High Fade)',
 curlyFade:'Degradado con rizos arriba',
 afro:'Afro',
 afroPuff:'Afro con degradado',
 flatTop:'Flat-Top / Alto',
 tightCurls:'Rizos apretados',
 bob:'Media melena (Bob)',
 ponytail:'Coleta',
 bun:'Moño alto',
 braids:'Trenzas',
 cornrows:'Trenzas pegadas (Cornrows)',
 boxBraids:'Trenzas largas con cuentas',
 dreadlocks:'Dreadlocks / Rastas',
 spiky:'De punta / Anime',
 sidepart:'Raya al lado',
 wavy:'Ondulado largo',
 longStraight:'Largo liso',
 longCurly:'Largo rizado',
 receding:'Entradas / Calvicie parcial',
 monkBald:'Calvicie superior',
 mullet:'Mullet',
 mohawk:'Mohawk / Cresta',
 slickBack:'Peinado hacia atrás',
 pompadour:'Copete / Pompadour'
};
export const facialHairs={
 none:'Sin barba',
 stubble:'Barba de días',
 mustache:'Bigote',
 handlebar:'Bigote curvo',
 soulPatch:'Mosca bajo el labio',
 goatee:'Candado / Chiva',
 vanDyke:'Bigote fino + mosca + chiva',
 chinCurtain:'Barba de contorno',
 beard:'Barba completa',
 fullBeard:'Barba larga y densa'
};
export const outfits={
 hoodie:'Sudadera',
 jacket:'Chaqueta',
 tee:'Camiseta',
 plainTee:'Camiseta lisa',
 shirt:'Camisa',
 suit:'Traje / Saco',
 dress:'Vestido',
 tank:'Sin mangas (Tank)',
 sweater:'Suéter / Jersey',
 polo:'Polo',
 crop:'Top corto',
 coat:'Abrigo / Gabardina',
 vest:'Chaleco',
 jersey:'Deportiva / Jersey',
 uniform:'Uniforme / Policía',
 doctor:'Bata médica',
 overalls:'Overol / Peto infantil',
 pajamas:'Pijama de estrellas',
 superhero:'Superhéroe (con capa)',
 school:'Uniforme escolar',
 cloak:'Túnica / Capa oscura',
 tattered:'Ropa rasgada (sobreviviente)',
 gothic:'Traje gótico / Vampiro',
 tactical:'Chaleco táctico / SWAT',
 armor:'Armadura futurista / Sci-Fi',
 gi:'Kimono / Artes marciales',
 leather:'Chaqueta de cuero',
 gown:'Vestido de gala / Novia',
 tuxedo:'Esmoquin / Gala',
 trench:'Gabardina romántica',
 cardigan:'Cárdigan / Suéter abierto'
};
export const bottoms={
 pants:'Pantalón',
 shorts:'Shorts / Corto',
 skirt:'Falda',
 longSkirt:'Falda larga',
 joggers:'Deportivo / Joggers'
};
export const shoeTypes={
 sneakers:'Tenis / Zapatillas',
 boots:'Botas',
 formal:'Zapatos formales',
 heels:'Tacones',
 sandals:'Sandalias'
};
export const headwears={
 none:'Ninguno',
 cap:'Gorra',
 propeller:'Gorra con hélice',
 beanie:'Gorro tejido',
 hat:'Sombrero / Fedora',
 bandana:'Pañuelo / Bandana',
 headband:'Diadema / Cinta',
 bow:'Lazo grande',
 ears:'Orejas de osito / gato',
 hijab:'Hiyab / Pañoleta',
 crown:'Corona',
 helmet:'Casco',
 hood:'Capucha oscura',
 mask:'Máscara de terror',
 horns:'Cuernos demoníacos',
 tacticalHelmet:'Casco táctico',
 balaclava:'Pasamontañas táctico',
 headset:'Comunicador táctico',
 beret:'Boina artística',
 veil:'Velo (novia / duelo)',
 tiara:'Tiara elegante'
};
export const eyewears={
 none:'Sin lentes',
 glasses:'Lentes clásicos',
 sunglasses:'Gafas de sol',
 round:'Lentes redondos',
 visor:'Visor futurista / Cyberpunk',
 goggles:'Gafas tácticas / Aviador'
};
export const accessories={
 none:'Ninguno',
 chain:'Cadena / Collar',
 scarf:'Bufanda',
 tie:'Corbata',
 bowtie:'Corbatín',
 backpack:'Mochila',
 watch:'Reloj'
};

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
export function scene(raw,count=2,characters=[]){
 const n=Math.max(1,count);
 const sp=characters.length?resolveActorIndex(characters,raw.speaker):(Number.isInteger(raw.speaker)&&raw.speaker>=0&&raw.speaker<n?raw.speaker:-1);
 const vg=Number.isFinite(+raw.voiceGain)?Math.max(.2,Math.min(2,+raw.voiceGain)):1;
 const defaultAt=Number.isFinite(+raw.start)?+raw.start:0;
 const defaultEnd=Number.isFinite(+raw.end)?+raw.end:defaultAt;
 const interactions=Array.isArray(raw.interactions)
  ?raw.interactions.map(it=>normalizeInteraction(it,characters,defaultAt,defaultEnd)).filter(Boolean)
  :[];
 return {
  id:typeof raw.id==='string'&&raw.id?raw.id:nextSceneId(),
  voiceGain:vg,screen:screenSpec(raw.screen),
  ...(raw.pauseAfter!==undefined&&raw.pauseAfter!==null&&raw.pauseAfter!==''&&Number.isFinite(+raw.pauseAfter)?{pauseAfter:+Math.max(-.35,Math.min(5,+raw.pauseAfter)).toFixed(3)}:{}),
  ...(typeof raw.autoReact==='boolean'?{autoReact:raw.autoReact}:{}),
  ...(idleModes.includes(raw.idleMode)?{idleMode:raw.idleMode}:{}),
  ...blendSettings(raw),...staging(raw,n),rig:rig(raw.rig,n),
  speaker:sp,
  camera:pickCamera(raw.camera,n),
  actions:Array.from({length:n},(_,i)=>pick(actions,raw.actions?.[i],'auto')),
  angles:Array.from({length:n},(_,i)=>pick(angles,raw.angles?.[i],'auto')),
  expressions:Array.from({length:n},(_,i)=>pick(expressions,raw.expressions?.[i],'auto')),
  props:Array.from({length:n},(_,i)=>pick(props,raw.props?.[i],'none')),
  emotes:Array.from({length:n},(_,i)=>pick(emotes,raw.emotes?.[i],'none')),
  anchors:Array.isArray(raw.anchors)?Array.from({length:n},(_,i)=>raw.anchors[i]??null):null,
  crowdType:typeof raw.crowdType==='string'&&['mixed','kids','adults','families','passengers','spectators'].includes(raw.crowdType)?raw.crowdType:'mixed',
  subDialogue:Array.isArray(raw.subDialogue)?raw.subDialogue.slice(0,6).filter(s=>s&&typeof s==='object'&&typeof s.text==='string'&&s.text.trim()).map(s=>({
   speaker:s.speaker===null||s.speaker===undefined||s.speaker===-1?-1:resolveActorIndex(characters,s.speaker),
   text:String(s.text).trim().slice(0,120),
   start:Math.max(defaultAt,Number.isFinite(+s.start)?+s.start:defaultAt),
   end:Math.min(defaultEnd,Number.isFinite(+s.end)?+s.end:defaultEnd)
  })):[],
  frameMode:['auto','face','fullBody','group','object'].includes(raw.frameMode)?raw.frameMode:'auto',
  autoFrame:raw.autoFrame!==false,
  focusObject:typeof raw.focusObject==='string'?raw.focusObject.trim():'',
  focusVehicle:typeof raw.focusVehicle==='string'?raw.focusVehicle.trim():'',
  layers:normalizeCueLayers(raw.layers,n),
  interactions,
  actionMode:pick(actionModes,raw.actionMode,'off'),
  combat:normalizeCombat(raw.combat,characters,defaultAt,defaultEnd)
 };
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};
// Smooth acceleration/deceleration path curve with constant-speed middle (12% ramps).
function easePath(u){
 const t=clamp(u,0,1), r=.12;
 if(t<r)return (t*t)/(2*r*(1-r));
 if(t>1-r)return 1-((1-t)*(1-t))/(2*r*(1-r));
 return (t-r/2)/(1-r);
}
export function wrapAngle(a){
 let r=(a+Math.PI)%(Math.PI*2);
 if(r<0)r+=Math.PI*2;
 return r-Math.PI;
}
function lerpAngle(a,b,u){
 return wrapAngle(a+wrapAngle(b-a)*u);
}

function moveSign(action,inDemoWalk){
 if(action==='left'||action==='runLeft'||action==='sneakLeft')return -1;
 if(action==='right'||action==='runRight'||action==='limp'||action==='sneak'||(action==='auto'&&inDemoWalk))return 1;
 return 0;
}
function isRunningAction(action){
 return action==='runLeft'||action==='runRight';
}
function sameLocation(a,b){
 return a.place===b.place&&a.space===b.space&&a.setting===b.setting;
}
// World-space yaw in radians: 0 = facing +Z (street/front), +PI/2 = facing +X (right),
// -PI/2 = facing -X (left), PI = facing -Z (buildings/back).
function resolveWorldYaw(angle,action,walking,running,sign,towards){
 if(angle==='front'||angle==='camera')return 0;
 if(angle==='left')return -.78;
 if(angle==='right')return .78;
 if(angle==='profileLeft')return -Math.PI/2;
 if(angle==='profileRight')return Math.PI/2;
 if(angle==='backLeft')return -2.35;
 if(angle==='backRight')return 2.35;
 if(angle==='back'||angle==='away')return Math.PI;
 if(angle==='partner')return towards*.85;
 if(walking)return sign*(running?1.52:1.34);
 if(action==='shock'||action==='celebrate'||action==='panic')return towards*.42;
 return towards*.82;
}

import {blendPerformance,blendSettings} from './performance.js';
import {idleDirection,idleModes} from './idle.js';
import {stageSolids,seatSolid,walkRoute,clearMark,actorRadius} from './stage-solids.js';
import {stageContacts,settleDrops} from './motion.js';
import {interactionFacingAt} from './animation-lab/rig3d/interaction-track.js';
export function direction(c,t,sampleDrops=true,blend=true){
 const count=Math.max(1,c.characters.length);
 const index=c.captions.findIndex(q=>t>=q.start&&t<q.end);
 const cue=c.captions[index];
 const selected=cue??c.captions.filter(q=>q.end<=t).at(-1);
 const set=location(c,selected);
 const prevCue=index>0?c.captions[index-1]:null;
 const nextCue=index>=0&&index+1<c.captions.length?c.captions[index+1]:null;
 const endWalk=c.demo?3.4*c.duration/15:0;
 const limits=[-6,5.6];
 const worldState=evaluateWorldState(c,t,set);
 if(sampleDrops)settleDrops(worldState,t,at=>direction(c,at,false,false));
 const setAnchors=getSetAnchors(set,worldState);
 const solids=stageSolids(set,worldState);
 const seats=setAnchors.filter(a=>a.mode==='sit');
 const support=[],radii=c.characters.map(actorRadius);
 function route(i,x,z,endX,endZ,u){
  const point=walkRoute({x,z},{x:endX,z:endZ},u,solids,radii[i],seats);
  support[i]=point.support;
  return point;
 }
 const spacing=count<=2?1.55:Math.max(.92,7.8/count);
 const slots=Array.from({length:count},(_,i)=>defaultSlot(i,count));
 // Integrate all actor paths together, including completed scenes when seeking.
 const x=count===2?(c.demo?[-3.5,-.7]:[-1.25,1.55]):slots.map(s=>clamp(c.demo?s.x-1.8:s.x,...limits));
 const distance=new Array(count).fill(0);
 function stepMove(pos,start,end,commands,now=t,blocking){
  const span=Math.min(now,end)-start;
  if(span<=0)return pos.slice();
  const next=Array.from({length:count},(_,i)=>{
   const action=commands?.[i]??'auto';
   const dx=action==='auto'&&endWalk?2.25*clamp(Math.min(endWalk,now,end)-start,0,endWalk)/endWalk:
    action==='left'?-span*.94:action==='right'?span*.94:action==='limp'?span*.52:
    action==='sneak'?span*.48:action==='sneakLeft'?-span*.48:
    action==='runLeft'?-span*1.78:action==='runRight'?span*1.78:0;
   return clamp(pos[i]+dx,...limits);
  });
  const order=Array.from({length:count},(_,i)=>i)
   .filter(i=>blocking?.[i]?.visible!==false&&!blocking?.[i]?.manual).sort((a,b)=>pos[a]-pos[b]);
  if(order.length===2&&count===2){
   if(next[1]-next[0]<spacing){
    const closing=Math.max(0,next[0]-pos[0])+Math.max(0,pos[1]-next[1]);
    const ratio=clamp((pos[1]-pos[0]-spacing)/(closing||1),0,1);
    const left=next[0]<=pos[0]?next[0]:next[1]>=pos[1]?next[1]-spacing:pos[0]+(next[0]-pos[0])*ratio;
    next[0]=clamp(left,limits[0],limits[1]-spacing);next[1]=next[0]+spacing;
   }
  }else if(order.length>1){
   // Forward pass (respect left boundary and minimum spacing)
   for(let k=0;k<order.length;k++){
    const id=order[k];
    const minX=k===0?limits[0]:next[order[k-1]]+spacing;
    if(next[id]<minX)next[id]=minX;
   }
   // Backward pass (respect right boundary and minimum spacing)
   for(let k=order.length-1;k>=0;k--){
    const id=order[k];
    const maxX=k===order.length-1?limits[1]:next[order[k+1]]-spacing;
    if(next[id]>maxX)next[id]=maxX;
   }
  }
  return next;
 }
 const locomotionEvents=c.events?.filter(e=>e.type==='actorLayer'&&e.locomotion)??[];
 function commandsAt(q,at){
  if(!q?.layers&&!locomotionEvents.length)return q?.actions;
  return evaluateActorLayers(c,q,at).map((l,i)=>l.locomotion||q?.actions[i]||'auto');
 }
 const detours=[];
 function segment(start,end,commands,blocking){
  const next=stepMove(x,start,end,commands,t,blocking);
  const goal=solids.length?stepMove(x,start,end,commands,end,blocking):next;
  for(let i=0;i<count;i++){
   const delta=goal[i]-x[i];
   detours[i]=null;
   if(solids.length&&!blocking?.[i]?.manual&&Math.abs(delta)>.001){
    const u=clamp((next[i]-x[i])/delta,0,1);
    const p=route(i,x[i],depths[i],goal[i],depths[i],u);
    if(Math.abs(p.z-depths[i])>1e-6||Math.abs(p.x-next[i])>1e-6||p.dz){
     distance[i]+=p.total*u;
     x[i]=p.x;depths[i]=p.z;
     detours[i]=p;
     continue;
    }
   }
   distance[i]+=Math.abs(next[i]-x[i]);x[i]=next[i];
  }
 }
 function move(start,end,q){
  if(end<=start||t<=start)return;
  const cuts=[start,end];
  for(const ev of locomotionEvents){
   for(const at of [ev.start,ev.end])if(at>start&&at<end)cuts.push(at);
  }
  cuts.sort((a,b)=>a-b);
  for(let k=1;k<cuts.length&&cuts[k-1]<t;k++){
   segment(cuts[k-1],cuts[k],commandsAt(q,cuts[k-1]),q?.blocking);
  }
 }
 let last=0;
 let prevLoc=location(c,null);
 const keepMarks=c.metadata?.continuity===true;
 const depths=slots.map(s=>s.z);
 for(let ci=0;ci<c.captions.length;ci++){
  const q=c.captions[ci];
  if(q.start>t)break;
  move(last,q.start);
  const here=location(c,q);
  if(!sameLocation(prevLoc,here)){
   slots.forEach((s,i)=>{x[i]=s.x;depths[i]=s.z});distance.fill(0);support.fill(null);detours.fill(null);
  }
  prevLoc=here;
  move(Math.max(last,q.start),q.end,q);
  if(keepMarks&&q.end<=t)q.blocking.forEach((b,i)=>{
   if(b.manual&&b.visible){x[i]=b.endX;depths[i]=b.endZ}
  });
  last=Math.max(last,q.end);
 }
 move(last,t);
 // Probe a tiny forward step to detect actors currently blocked by bounds or neighbors.
 const probePos=stepMove(x,t,t+.02,commandsAt(cue,t),t+.02,cue?.blocking);
 const inDemoWalk=t<endWalk;
 const signs=Array.from({length:count},(_,i)=>moveSign(cue?.actions[i]??'auto',inDemoWalk));
 const finalX=[...x], finalZ=depths, visibleFlags=new Array(count).fill(true);
 const manualFlags=new Array(count).fill(false), manualWalk=new Array(count).fill(false), manualYaw=new Array(count).fill(null);
 const manualProgress=new Array(count).fill(0);

 // First pass: resolve manual blocking positions & visibility for all actors
 for(let i=0;i<count;i++){
  const a=selected?.blocking?.[i];
  visibleFlags[i]=a?.visible!==false;
  if(!a?.manual&&detours[i]&&signs[i]){
   const p=detours[i];
   if(p.total>.01)manualYaw[i]=Math.atan2(p.dx,p.dz);
  }
  if(a?.manual){
   manualFlags[i]=true;
   const span=Math.max(.001,selected.end-selected.start);
   const u=clamp((t-selected.start)/span,0,1);
   const eu=easePath(u);
   const {dx,dz,total:dist,x:px,z:pz}=route(i,a.x,a.z,a.endX,a.endZ,eu);
   finalX[i]=px;finalZ[i]=pz;distance[i]=dist*eu;
   manualWalk[i]=u<1&&dist>.01;
   manualProgress[i]=u;
   signs[i]=Math.sign(dx);
   if(dist>.01)manualYaw[i]=Math.atan2(dx,dz);
  }
 }

 const sameSetPrev=!!(cue&&prevCue&&(cue.start-prevCue.end)<.35&&sameLocation(location(c,prevCue),set));
 let priorActorPoses=null;
 const sameSetNext=!!(cue&&nextCue&&(nextCue.start-cue.end)<.35&&sameLocation(location(c,nextCue),set));

 // Apply simultaneous actorLayer walk trajectories (`moveTo`) without splitting dialogue cues
 if(Array.isArray(c.events)){
  let locStart=0;
  if(index>=0){
   let k=index;
   while(k>0&&sameLocation(location(c,c.captions[k-1]),set))k--;
   locStart=c.captions[k].start;
  }
  for(const ev of c.events){
   if(ev.type!=='actorLayer'||!Array.isArray(ev.moveTo)||ev.start<locStart-1e-4||ev.start>t)continue;
   const idx=ev.actor;
   if(idx<0||idx>=count)continue;
   const sx=Array.isArray(ev.moveFrom)?ev.moveFrom[0]:finalX[idx];
   const sz=Array.isArray(ev.moveFrom)?ev.moveFrom[1]:finalZ[idx];
   const ex=ev.moveTo[0], ez=ev.moveTo[1];
   const u=t>=ev.end?1:clamp((t-ev.start)/Math.max(.05,ev.end-ev.start),0,1);
   const eu=easePath(u);
   const {x:px,z:pz,dx,dz,total:dist}=route(idx,sx,sz,ex,ez,eu);
   finalX[idx]=px;finalZ[idx]=pz;
   if(t<ev.end){
    distance[idx]+=dist*eu;
    manualFlags[idx]=true;manualWalk[idx]=u<1&&dist>.01;manualProgress[idx]=u;
    signs[idx]=Math.sign(dx)||1;
    if(dist>.01)manualYaw[idx]=Math.atan2(dx,dz);
   }else{
    distance[idx]+=dist;
   }
  }
 }
 // Apply real door entrances & exits (useDoor events) to actor position, visibility & walk animation
 if(worldState.doorWalks?.size){
  for(const [idx,dw] of worldState.doorWalks){
   if(idx<0||idx>=count)continue;
   if(!dw.visible){
    visibleFlags[idx]=false;
    finalX[idx]=dw.x;finalZ[idx]=dw.z;
    continue;
   }
   visibleFlags[idx]=true;
   if(dw.active){
    finalX[idx]=dw.x;finalZ[idx]=dw.z;
    manualFlags[idx]=true;manualWalk[idx]=true;manualProgress[idx]=dw.u;
    const ddx=dw.endX-dw.startX, ddz=dw.endZ-dw.startZ;
    distance[idx]=Math.hypot(ddx,ddz)*dw.u;
    signs[idx]=Math.sign(ddx)||1;
    if(Math.hypot(ddx,ddz)>.01)manualYaw[idx]=Math.atan2(ddx,ddz);
   }else if(!manualFlags[idx]){
    finalX[idx]=dw.x;finalZ[idx]=dw.z;
   }
  }
 }
 const vehicleState=evaluateVehicles(c,t);

 const layerState=evaluateActorLayers(c,cue,t);
 const narrative=evaluateNarrativeState(c,t);
 const activeSpeaker=narrative.silence?-1:(narrative.interrupt?narrative.interrupt.actor:(cue?.speaker??-1));
 const activeText=narrative.silence?'':(narrative.interrupt&&narrative.interrupt.text?narrative.interrupt.text:(cue?.text??''));
 const activeClipId=narrative.silence?null:(narrative.interrupt?narrative.interrupt.id:(cue?.id??null));
 const activeSpeakStart=narrative.interrupt?narrative.interrupt.start:(cue?.start??0);
 const activeSpeakDur=narrative.interrupt?Math.max(.2,narrative.interrupt.end-narrative.interrupt.start):(cue?Math.max(.2,cue.end-cue.start):2);
 // Evaluate persistent anchor events up to time t
 const eventAnchors=new Array(count).fill(null);
 if(Array.isArray(c.events)){
  for(const ev of c.events){
   if((ev.at??ev.start??0)>t)break;
   if(ev.type==='anchor'&&ev.actor>=0&&ev.actor<count){
    eventAnchors[ev.actor]={target:ev.anchorId||ev.objectId,mode:ev.mode};
   }else if(ev.type==='releaseAnchor'&&ev.actor>=0&&ev.actor<count){
    eventAnchors[ev.actor]=null;
   }
  }
 }
 // Close-contact auto spacing for grapple/hug when not manually positioned
 if(count===2&&cue&&!manualFlags[0]&&!manualFlags[1]){
  const a0=cue.actions?.[0], a1=cue.actions?.[1];
  const closeContact=(a0==='grapple'||a0==='hug'||a1==='grapple'||a1==='hug');
  if(closeContact&&visibleFlags[0]&&visibleFlags[1]){
   const mid=(finalX[0]+finalX[1])*.5, avgS=((c.characters[0]?.size??1)+(c.characters[1]?.size??1))*.5;
   const targetGap=.78*avgS;
   const curGap=Math.abs(finalX[1]-finalX[0]);
   if(curGap>targetGap){
    const s=Math.sign(finalX[1]-finalX[0])||1;
    const pull=smooth((t-cue.start)/.22);
    const gap=curGap+(targetGap-curGap)*pull;
    finalX[0]=mid-s*gap*.5;finalX[1]=mid+s*gap*.5;
    finalZ[0]=finalZ[1]=(finalZ[0]+finalZ[1])*.5;
   }
  }
 }
 const automatic=cue?.actionMode&&cue.actionMode!=='off'?directAction(cue,t,finalX,finalZ,c.characters,set,
  visibleFlags.map((v,i)=>v&&!vehicleState.actorVehicle.has(i)&&!worldState.handovers.has(i)&&
   !resolveAnchorTarget(setAnchors,cue.anchors?.[i]??eventAnchors[i])),worldState.objects):null;
 const combatState=automatic??evaluateCombat(cue,t,finalX,finalZ,c.characters);
 for(const [idx,ov] of combatState.overrides){
  if(idx>=0&&idx<count){
   finalX[idx]=clamp(finalX[idx]+ov.dx,...limits);
   if(ov.dz)finalZ[idx]=clamp(finalZ[idx]+ov.dz,-1.22,2.96);
  }
 }

 const bindings=c.characters.map((p,i)=>{
  const vehBind=vehicleState.actorVehicle.get(i);
  const vehObj=vehBind?vehicleState.vehicles.get(vehBind.vehicleId):null;
  const seatPose=vehObj?getSeatWorldPose(vehObj,vehBind.seat):null;
  const anchorRef=cue?.anchors?.[i]??eventAnchors[i];
  let anchorPose=!seatPose?resolveAnchorTarget(setAnchors,anchorRef):null;
  // Modular chairs use the actual movable collider center rather than the legacy forward sprite marker.
  if(anchorPose?.mode==='sit'&&movableChairs[worldState.objects.get(anchorPose.objectId)?.type]){const chair=seatSolid(solids,anchorPose);if(chair)anchorPose={...anchorPose,x:chair.x,z:chair.z};}
  const exited=vehicleState.exitedPos.get(i);

  let actorY=0;
  if(seatPose){
   finalX[i]=seatPose.x;finalZ[i]=seatPose.z;actorY=seatPose.y;
  }else if(anchorPose){
   finalX[i]=anchorPose.x;finalZ[i]=anchorPose.z;actorY=anchorPose.y;
   if(anchorPose.mode!=='stand'&&anchorPose.objectId&&worldState.objects.has(anchorPose.objectId)){
    worldState.objects.get(anchorPose.objectId).state='occupied';
   }
  }else if(exited&&!manualFlags[i]&&!combatState.overrides.get(i)?.directed){
   finalX[i]=clamp(exited.x,...limits);finalZ[i]=exited.z;
  }

  return {vehBind,vehObj,seatPose,anchorPose,actorY};
 });
 const approach=stageContacts(c.characters,cue,worldState,bindings,combatState,visibleFlags,finalX,finalZ);
 for(let i=0;i<count&&solids.length;i++){
  if(!visibleFlags[i]||bindings[i].anchorPose||bindings[i].seatPose)continue;
  const crossing=worldState.doorWalks?.get(i);
  const boxes=crossing?.active?solids.filter(o=>o.id!==crossing.doorId&&o.id!=='pared_fondo')
   :support[i]?solids.filter(o=>o!==support[i]):solids;
  const mark=clearMark({x:finalX[i],z:finalZ[i]},boxes,radii[i]);
  finalX[i]=mark.x;finalZ[i]=mark.z;
 }
 const rigCfg=c.metadata?.m2UnifiedRig;
 const seatMeta=new Array(count).fill(null);
 const sitEligible=(p,i)=>{
  const layer=layerState[i],cov=combatState.overrides.get(i),{anchorPose}=bindings[i];
  const baseAction=cue?.actions[i]??'auto';
  const chairContact=anchorPose?.mode==='sit'?seatSolid(solids,anchorPose):null;
  const seated=!!(chairContact&&Number.isFinite(chairContact.seatHeight)&&!cov?.directed&&rigCfg?.enabled!==false&&(!rigCfg?.engine||rigCfg.engine==='m2-unified-rig-v1')&&(!Array.isArray(rigCfg?.actors)||rigCfg.actors.includes(p.id)));
  const standing=baseAction==='standUp'||layer?.locomotion==='standUp';
  return {chairContact,seated,standing};
 };
 const seatStates=c.characters.map((p,i)=>sitEligible(p,i));
 // Smooth deterministic sit-down and stand-up root continuity across same-set shot boundaries:
 // eliminates ~18 cm single-frame teleports between standing approach and physical chair center.
 if(blend&&cue&&sameSetPrev&&Math.abs(cue.start-prevCue.end)<.001){
  const span=Math.max(.05,cue.end-cue.start),el=Math.max(0,t-cue.start);
  const quintic=v=>{const u=clamp(v,0,1);return u*u*u*(u*(u*6-15)+10);};
  const needsSeatCheck=seatStates.some((st,i)=>st.seated||prevCue.anchors?.[i]||c.events?.some(ev=>(ev.type==='anchor'||ev.type==='releaseAnchor')&&ev.actor===i));
  if(needsSeatCheck){
   priorActorPoses??=direction(c,Math.max(0,prevCue.end-1e-6),false,false).actors;
   for(let i=0;i<count;i++){
    const prior=priorActorPoses[i],st=seatStates[i];
    if(!prior?.visible||!visibleFlags[i]||bindings[i].seatPose)continue;
    if(!prior.seatLocked&&st.seated&&!st.standing){
     const gap=Math.hypot(prior.x-finalX[i],prior.z-finalZ[i]);
     if(gap>.005&&gap<.90){
      const sitDur=Math.min(.45,Math.max(.28,span*.42)),u=quintic(el/sitDur);
      finalX[i]=prior.x+(finalX[i]-prior.x)*u;
      finalZ[i]=prior.z+(finalZ[i]-prior.z)*u;
      seatMeta[i]={transition:u,phase:'sitDown',dur:sitDur,priorYaw:prior.worldYaw,leavingChair:null};
     }
    }else if(prior.seatLocked&&prior.chair&&(!st.seated||st.standing)){
     const startX=manualFlags[i]&&selected?.blocking?.[i]?selected.blocking[i].x:finalX[i];
     const startZ=manualFlags[i]&&selected?.blocking?.[i]?selected.blocking[i].z:finalZ[i];
     const gap=Math.hypot(prior.x-startX,prior.z-startZ);
     if(gap<.90){
      const standDur=Math.min(.45,Math.max(.28,span*.46)),u=quintic(el/standDur);
      finalX[i]+=(prior.x-startX)*(1-u);
      finalZ[i]+=(prior.z-startZ)*(1-u);
      seatMeta[i]={transition:1-u,phase:'standUp',dur:standDur,priorYaw:prior.worldYaw,leavingChair:prior.chair};
     }
    }
   }
  }
 }
 const actors=c.characters.map((p,i)=>{
  const layer=layerState[i],cov=combatState.overrides.get(i);
  const {vehBind,vehObj,seatPose,anchorPose,actorY}=bindings[i];
  const baseAction=cue?.actions[i]??'auto';
  const anchorAction=seatPose?'ride':anchorPose?(anchorPose.mode==='lie'?'lie':anchorPose.mode==='sit'?'sit':anchorPose.mode==='lean'?'lean':null):null;
  const {chairContact,seated,standing}=seatStates[i];
  const action=seated&&!standing?'sit':cov?.action||layer?.locomotion||(baseAction!=='auto'?baseAction:anchorAction)||'auto';
  const upperAction=cov?.action?null:(layer?.upperAction||(seated&&['talk','point','wave','shrug','think','crossed','laugh','sad','handsOnHead','facepalm','readPhone','typePhone','readPaper','playGuitar','drink','eat','searchPocket'].includes(baseAction)?baseAction:null));
  const headAction=layer?.headAction||null;
  const torsoAction=layer?.torsoAction||null;
  const intensity=layer?.intensity??1;
  const angle=cue?.angles[i]??'auto';
  const sign=(seatPose||anchorPose)?0:(layer?.locomotion?moveSign(layer.locomotion,inDemoWalk):signs[i]);
  let walking=false;
  if(seatPose||anchorPose){
   walking=false;
  }else if(manualFlags[i]){
   walking=manualWalk[i];
  }else{
   walking=sign!==0&&(detours[i]?detours[i].total>.01:Math.abs(probePos[i]-x[i])>.002);
  }
  if(approach[i].weight>0){
   walking=true;
   distance[i]+=approach[i].distance;
  }
  if(cov?.directed){
   walking=!!cov.walking;
   if(walking)distance[i]+=Math.max(0,t-(cue?.start??0))*2.4;
  }
  const running=cov?.directed?!!cov.running:walking&&isRunningAction(action);
  // Look toward explicit lookAt target (actor, object, coordinates, camera), active speaker, or nearest neighbor.
  // Also compute height-aware eye-contact gaze (gazeX, gazeY) between characters of different statures!
  let towards=0, lookCamera=angle==='camera', lookAway=angle==='away', explicitLookYaw=null, partnerYaw=null, gazeTargetIdx=-1;
  if(layer?.lookAt!==null&&layer?.lookAt!==undefined){
   if(layer.lookAt==='camera'){
    lookCamera=true;lookAway=false;
   }else if(Array.isArray(layer.lookAt)&&layer.lookAt.length>=2){
    const lx=Number(layer.lookAt[0])-finalX[i], lz=Number(layer.lookAt[1])-finalZ[i];
    if(Math.hypot(lx,lz)>.01)explicitLookYaw=Math.atan2(lx,lz);
   }else{
    const targetIdx=resolveActorIndex(c.characters,layer.lookAt);
    if(targetIdx>=0&&targetIdx!==i&&visibleFlags[targetIdx]){
     const lx=finalX[targetIdx]-finalX[i], lz=finalZ[targetIdx]-finalZ[i];
     towards=Math.sign(lx)||towards;
     gazeTargetIdx=targetIdx;
     if(Math.hypot(lx,lz)>.01)explicitLookYaw=Math.atan2(lx,lz);
    }else if(typeof layer.lookAt==='string'&&worldState.objects.has(layer.lookAt)){
     const obj=worldState.objects.get(layer.lookAt);
     const ox=obj.owner>=0?finalX[obj.owner]:obj.x, oz=obj.owner>=0?finalZ[obj.owner]:obj.z;
     const lx=ox-finalX[i], lz=oz-finalZ[i];
     if(Math.hypot(lx,lz)>.01)explicitLookYaw=Math.atan2(lx,lz);
    }
   }
  }
  if(!towards){
   if(activeSpeaker>=0&&activeSpeaker!==i&&visibleFlags[activeSpeaker]){
    const lx=finalX[activeSpeaker]-finalX[i], lz=finalZ[activeSpeaker]-finalZ[i];
    towards=Math.sign(lx);
    gazeTargetIdx=activeSpeaker;
    if(Math.hypot(lx,lz)>.01)partnerYaw=Math.atan2(lx,lz);
   }else{
    let bestDist=Infinity,bestDir=0,bestIdx=-1;
    for(let j=0;j<count;j++){
     if(j===i||!visibleFlags[j])continue;
     const d=Math.hypot(finalX[j]-finalX[i],finalZ[j]-finalZ[i]);
     if(d<bestDist){bestDist=d;bestDir=Math.sign(finalX[j]-finalX[i]);bestIdx=j;}
    }
    if(bestIdx>=0&&bestDist>.01){partnerYaw=Math.atan2(finalX[bestIdx]-finalX[i],finalZ[bestIdx]-finalZ[i]);gazeTargetIdx=bestIdx;}
    towards=bestDir||(i%2?-1:1);
   }
  }
  // Height-aware vertical eye gaze between characters (short looking up at tall, tall looking down at short!)
  let gazeX=0, gazeY=0;
  if(gazeTargetIdx>=0&&!lookCamera&&!lookAway){
   const myH=getActorWorldScale(c.characters[i])*2.05+actorY;
   const targetH=getActorWorldScale(c.characters[gazeTargetIdx])*2.05+(bindings[gazeTargetIdx]?.actorY??0);
   const hDist=Math.max(.55,Math.hypot(finalX[gazeTargetIdx]-finalX[i],finalZ[gazeTargetIdx]-finalZ[i]));
   const elev=Math.atan2(targetH-myH,hDist);
   gazeY=clamp(-elev*7.2,-4.2,4.2);
   gazeX=clamp(towards*1.2,-2.2,2.2);
  }
  const handover=worldState.handovers?.get(i)??null;
  if(handover&&handover.partner>=0&&visibleFlags[handover.partner]){
   const lx=finalX[handover.partner]-finalX[i], lz=finalZ[handover.partner]-finalZ[i];
   if(Math.hypot(lx,lz)>.01)explicitLookYaw=lerpAngle(explicitLookYaw??resolveWorldYaw(angle,action,walking,running,sign,towards),Math.atan2(lx,lz),handover.approach);
  }
  let worldYaw=resolveWorldYaw(angle,action,walking,running,sign,towards);
  if(angle==='partner'&&partnerYaw!==null)worldYaw=partnerYaw;
  if(seatPose&&angle==='auto')worldYaw=seatPose.yaw;
  else if(anchorPose&&angle==='auto')worldYaw=anchorPose.yaw;
  if(manualYaw[i]!==null&&angle==='auto'&&!seatPose&&!anchorPose)worldYaw=manualYaw[i];
  if(explicitLookYaw!==null&&(angle==='auto'||angle==='partner'))worldYaw=explicitLookYaw;
  if(cov?.lookDir&&(angle==='auto'||cov.directed)){worldYaw=cov.lookDir*1.42;lookCamera=false;lookAway=false;}

  const elapsed=cue?t-cue.start:0;
  const remaining=cue?cue.end-t:0;
  const prevAction=sameSetPrev?(prevCue.actions[i]??'auto'):action;
  const prevAngle=sameSetPrev?(prevCue.angles[i]??'auto'):angle;
  const prevSign=sameSetPrev?moveSign(prevAction,prevCue.end<=endWalk):0;
  const prevManual=sameSetPrev?prevCue.blocking?.[i]:null;
  const prevMovedManual=!!(prevManual?.manual&&Math.hypot(prevManual.endX-prevManual.x,prevManual.endZ-prevManual.z)>.01);
  const prevWalking=sameSetPrev&&(prevMovedManual||prevSign!==0);
  const nextAction=sameSetNext?(nextCue.actions[i]??'auto'):'auto';
  const nextSign=sameSetNext?moveSign(nextAction,nextCue.start<endWalk):0;
  const nextManual=sameSetNext?nextCue.blocking?.[i]:null;
  const nextWalking=sameSetNext&&(nextSign!==0||!!(nextManual?.manual&&Math.hypot(nextManual.endX-nextManual.x,nextManual.endZ-nextManual.z)>.01));

  // Smooth deterministic angular turn at scene boundaries (same set) or end of demo walk.
  let turnOverlap=null;
  const directedTurn=c.metadata?.m2UnifiedRig?.motionVersion==='v3'&&angle==='auto'&&cue?.layers?.[i]?.lookAt!=null;
  const turnTime=cue?(directedTurn?Math.min(.85,Math.max(.5,cue.poseSeconds),(cue.end-cue.start)*.92):Math.min(.28,cue.poseSeconds,(cue.end-cue.start)*.8)):0;
  if(!cov?.directed&&sameSetPrev&&Math.abs(cue.start-prevCue.end)<.001&&elapsed<turnTime&&prevCue.blocking[i]?.visible!==false){
   let prevYaw=resolveWorldYaw(prevAngle,prevAction,prevWalking,isRunningAction(prevAction),prevSign,towards);
   if(prevMovedManual&&prevAngle==='auto')prevYaw=Math.atan2(prevManual.endX-prevManual.x,prevManual.endZ-prevManual.z);
   // Sample the actual previous authored pose once, never a guessed partner angle.
   // No dependency on playback history; unblended samples do not recursively sample.
   if(blend){priorActorPoses??=direction(c,Math.max(0,prevCue.end-1e-6),false,false).actors;const prior=priorActorPoses[i];if(prior?.visible&&Number.isFinite(prior.worldYaw))prevYaw=prior.worldYaw;}
   const targetYaw=worldYaw,uNow=smooth(elapsed/turnTime);
   const uAhead=smooth((elapsed+.09)/turnTime),uBehind=smooth((elapsed-.07)/turnTime);
   const deltaYaw=wrapAngle(targetYaw-prevYaw);
   worldYaw=lerpAngle(prevYaw,targetYaw,uNow);
   if(Math.abs(deltaYaw)>.05)turnOverlap={headLead:deltaYaw*(uAhead-uNow),pelvisLag:deltaYaw*(uBehind-uNow),yawVel:deltaYaw*(uAhead-uBehind)/.16};
  }else if(angle==='auto'&&action==='auto'&&endWalk>0&&t>=endWalk&&t<endWalk+.32){
   const targetYaw=worldYaw,uNow=smooth((t-endWalk)/.32);
   const uAhead=smooth((t-endWalk+.09)/.32),uBehind=smooth((t-endWalk-.07)/.32);
   const deltaYaw=wrapAngle(targetYaw-1.34);
   worldYaw=lerpAngle(1.34,targetYaw,uNow);
   if(Math.abs(deltaYaw)>.05)turnOverlap={headLead:deltaYaw*(uAhead-uNow),pelvisLag:deltaYaw*(uBehind-uNow),yawVel:deltaYaw*(uAhead-uBehind)/.16};
  }

  // Eye target is independent of body orientation, including intentional seated/profile poses.
  if(seated){
   const chairYaw=Math.atan2(chairContact.s,chairContact.c);
   if(seatMeta[i]?.phase==='sitDown'&&seatMeta[i].transition<.999){
    worldYaw=lerpAngle(seatMeta[i].priorYaw,chairYaw,seatMeta[i].transition);
   }else{
    worldYaw=chairYaw;turnOverlap=null;
   }
  }
  const eyeTargetYaw=gazeTargetIdx>=0&&!lookCamera&&!lookAway?(explicitLookYaw??partnerYaw):null;
  const attentionYaw=Number.isFinite(eyeTargetYaw)?wrapAngle(eyeTargetYaw-worldYaw):null;
  const attentionPitch=gazeTargetIdx>=0&&!lookCamera&&!lookAway?clamp(gazeY/7.2,-.60,.60):null;
  if(Number.isFinite(attentionYaw))gazeX=clamp(attentionYaw*4.8,-3.5,3.5);
  const interactionFacing=!seatPose&&!anchorPose&&!cov?.directed?interactionFacingAt(c,i,t,finalX[i],finalZ[i],worldState):null;
  if(interactionFacing){worldYaw=lerpAngle(worldYaw,interactionFacing.yaw,interactionFacing.weight);lookCamera=false;lookAway=false;}

  // Smooth walk-cycle weight (0..1) so legs lift and plant cleanly on start/stop.
  let walkWeight=walking?1:0;
  if(walking){
   if(manualFlags[i]){
    const span=Math.max(.001,selected.end-selected.start);
    const rampIn=prevWalking?1:smooth(elapsed/.18);
    const rampOut=nextWalking?1:smooth((1-manualProgress[i])*span/.18);
    walkWeight=Math.min(rampIn,rampOut);
   }else if(cue){
    const rampIn=prevWalking?1:smooth(elapsed/.18);
    const rampOut=(nextWalking||(action==='auto'&&inDemoWalk&&endWalk>cue.end))?1:
     (action==='auto'&&inDemoWalk?smooth((endWalk-t)/.24):smooth(remaining/.18));
    walkWeight=Math.min(rampIn,rampOut);
   }else if(inDemoWalk){
    walkWeight=smooth((endWalk-t)/.24);
   }
  }

  if(approach[i].weight>0&&!manualWalk[i]&&!sign)walkWeight=approach[i].weight;
  const actionBlend=1;

  let jump=0,jumpPhase=-1;
  if(action==='jump'){
   const cycle=Math.min(1.08,Math.max(.55,cue?cue.end-cue.start:.95));
   const u=Math.min(1,elapsed/cycle);
   jumpPhase=u;
   if(u>=.15&&u<=.75){
    const air=(u-.15)/.6;
    jump=Math.min(.48,9.81*(.6*cycle)**2/8)*4*air*(1-air);
   }
  }
  if(cov?.dy)jump=Math.max(jump,cov.dy);
  const absW=Math.abs(worldYaw);
  const back=absW>2.72;
  const turn=back?0:Math.sign(worldYaw)*clamp(absW/(Math.PI/2),0,1);
  let expression=layer?.expression||cue?.expressions?.[i]||'auto';
  let finalUpperAction=upperAction;
  let finalHeadAction=headAction;
  const heldObj=worldState.heldByActor[i];
  const actorHands=worldState.handsByActor?.[i]??{left:null,right:null};
  const leftObj=actorHands.left&&Object.hasOwn(props,actorHands.left.type)?actorHands.left:null;
  const rightObj=actorHands.right&&Object.hasOwn(props,actorHands.right.type)?actorHands.right:null;
  const explicitProp=layer?.prop||(cue?.props?.[i]&&cue.props[i]!=='none'?cue.props[i]:null);
  const listed=explicitProp&&!worldState.released[i].has(explicitProp)?explicitProp:null;
  const paperReleased=['paper','document','letter','receipt','sheetMusic','map','photo'].some(type=>worldState.released[i].has(type));
  const impliedProp=({typePhone:'phone',readPhone:'phone',readPaper:paperReleased?null:'paper',playGuitar:'guitar'})[finalUpperAction||action];
  const prop=cov?.directed?cov.prop:handover?(handover.prop||'none'):(listed||(heldObj&&Object.hasOwn(props,heldObj.type)?heldObj.type:impliedProp||'none'));
  const leftProp=cov?.directed?'none':(leftObj?leftObj.type:'none');
  const rightProp=cov?.directed?'none':(rightObj?rightObj.type:'none');
  const emote=layer?.emote||cue?.emotes?.[i]||'none';
  const outfit=worldState.outfits[i];
  const activeSub=!narrative.silence&&Array.isArray(cue?.subDialogue)
   ?cue.subDialogue.find(sd=>sd.speaker===i&&t>=sd.start&&t<sd.end):null;
  const isPrimarySpeaker=activeSpeaker===i&&!!activeText;
  const isSpeakingNow=isPrimarySpeaker||Boolean(activeSub);
  const speakText=isPrimarySpeaker?activeText:(activeSub?activeSub.text:'');
  const speakElapsed=isPrimarySpeaker?Math.max(0,t-activeSpeakStart):(activeSub?Math.max(0,t-activeSub.start):0);
  const speakDur=isPrimarySpeaker?activeSpeakDur:(activeSub?Math.max(.2,activeSub.end-activeSub.start):activeSpeakDur);
  const clipId=isPrimarySpeaker?activeClipId:null;

  const business=finalUpperAction||action;
  if(['typePhone','readPhone','readPaper','searchPocket','openDrawer'].includes(business)&&layer?.lookAt==null)gazeY=4;
  let autoReactAt=null;
  if(narrative.interrupt&&cue.autoReact&&i!==activeSpeaker&&i!==narrative.interrupt.target&&
     !finalUpperAction&&expression==='auto'&&business==='auto'){
   const listeners=visibleFlags.map((v,k)=>v&&k!==activeSpeaker&&k!==narrative.interrupt.target?k:-1).filter(k=>k>=0);
   const rank=listeners.indexOf(i);
   const triggerAt=activeSpeakStart+.06+rank*.065;
   if(rank>=0&&t>=triggerAt){
    autoReactAt=triggerAt;
    finalUpperAction=['doubleTake','facepalm','shrug','eyebrowRaise','dramaticGasp','think','crossed','slowClap'][(rank+index)%8];
    expression=['suspicious','deadpan','confused','shock'][(rank+index)%4];
   }
  }
  // Automatic subtle sitcom listener reactions (only when camera==='sitcom' or cue.autoReact===true)
  const autoReactOn=cue&&(cue.autoReact===true||(cue.camera==='sitcom'&&cue.autoReact!==false));
  if(autoReactOn&&!isSpeakingNow&&activeSpeaker>=0&&activeSpeaker!==i&&visibleFlags[i]&&
     ['auto','idle'].includes(action)&&expression==='auto'&&!finalUpperAction&&!finalHeadAction&&!walking&&!running&&!handover&&cov?.phase===undefined){
   const uSpeak=clamp((t-activeSpeakStart)/Math.max(.2,activeSpeakDur),0,1);
   if(uSpeak>=.58){
    autoReactAt=activeSpeakStart+.58*Math.max(.2,activeSpeakDur);
    const spExpr=layerState[activeSpeaker]?.expression||cue?.expressions?.[activeSpeaker]||'auto';
    const txt=activeText||'';
    if(['angry','battleCry'].includes(spExpr)||txt.includes('!')){
     expression='shock';
     if(!finalUpperAction)finalUpperAction='eyebrowRaise';
    }else if(['sarcastic','smirk','deadpan'].includes(spExpr)){
     expression='deadpan';
     finalHeadAction='tiltLeft';
    }else if(txt.includes('?')||['shock','jawDrop','confused'].includes(spExpr)){
     expression='suspicious';
     if(!finalUpperAction)finalUpperAction='eyebrowRaise';
    }else if(['happy','laugh'].includes(spExpr)){
     expression='happy';
     finalHeadAction='nod';
    }else{
     finalHeadAction='nod';
    }
   }
  }

  return {
   chair:(anchorPose?seatSolid(solids,anchorPose):support[i])||null,seatLocked:seated,
   seatTransition:seatMeta[i]?seatMeta[i].transition:(seated&&!standing?1:0),
   seatPhase:seatMeta[i]?.phase??null,leavingChair:seatMeta[i]?.leavingChair??null,
   peek:cov?.peek,shotAge:cov?.shotAge,visible:visibleFlags[i],z:finalZ[i],x:finalX[i],y:actorY,walking,running,walkWeight,
   worldYaw,turnOverlap,lookCamera,lookAway,interactionFacing,directedLook:layer?.lookAt!=null||!!interactionFacing,attentionYaw,attentionPitch,gazeX,gazeY,turn,back,action,upperAction:finalUpperAction,headAction:finalHeadAction,torsoAction,intensity,prevAction,actionBlend,expression,prop,emote,autoReactAt,
   leftProp,rightProp,
   leftPropColor:leftObj?.color??null,rightPropColor:rightObj?.color??null,
   leftPropState:leftObj?.state??'intact',rightPropState:rightObj?.state??'intact',
   leftPropPowered:leftObj?.powered===true,rightPropPowered:rightObj?.powered===true,
   heldHands:{
    left:leftObj?{id:leftObj.id,type:leftObj.type,color:leftObj.color,state:leftObj.state,powered:leftObj.powered,scale:leftObj.scale??1,fill:leftObj.fill,mass:leftObj.mass,containedCount:worldState.containedByObject?.get(leftObj.id)?.length??0,retrievedAt:leftObj.retrievedAt??null}:null,
    right:rightObj?{id:rightObj.id,type:rightObj.type,color:rightObj.color,state:rightObj.state,powered:rightObj.powered,scale:rightObj.scale??1,fill:rightObj.fill,mass:rightObj.mass,containedCount:worldState.containedByObject?.get(rightObj.id)?.length??0,retrievedAt:rightObj.retrievedAt??null}:null
   },
   outfit,handover,worldInteraction:worldState.actorInteractions?.get(i)??null,propColor:handover?.color??(heldObj?.type===prop?heldObj.color:null),
   released:worldState.released[i],recentStore:worldState.recentStores?.[i]??null,auraColor:cov?.auraColor??null,smearColor:cov?.smearColor??null,combatPhase:cov?.phase??-1,hitPulse:cov?.hitPulse??0,
   vehicleId:vehBind?.vehicleId??null,vehicleType:vehObj?.type??null,seat:vehBind?.seat??-1,anchorId:anchorPose?.id??null,
   elapsed,jump,jumpPhase,speaking:isSpeakingNow,cueText:speakText,cueElapsed:speakElapsed,cueDuration:speakDur,clipId,distance:distance[i]
  };
 });
 applyChairArrangements(c,actors,worldState,solids,t);
 idleDirection(c,cue,index,t,actors);
 if(blend)blendPerformance(c,{cue,actors},t,sameSetPrev&&Math.abs(cue.start-prevCue.end)<.001,
  at=>direction(c,at,false,false).actors);
 return {actors,solids,cue,screen:screenAt(c,cue,t),index,set,worldState,vehicleState,setAnchors,automatic,narrative,activeSpeaker,activeText,activeClipId,hitstop:combatState.hitstop,hitstopT:combatState.hitstopT,combatFx:combatState.combatFx};
}
