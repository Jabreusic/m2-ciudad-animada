import {staging,location,defaultSlot} from './zones.js';
import {evaluateWorldState,normalizeInteraction,resolveActorIndex} from './world-state.js';
import {normalizeCueLayers,evaluateActorLayers} from './timeline.js';
import {normalizeCombat,evaluateCombat} from './combat.js';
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
 melancholy:'Melancolía / Nostalgia'
};
export const props={
 none:'Ninguno',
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
 gun:'Pistola / Arma',
 ball:'Pelota',
 teddy:'Osito de peluche',
 balloon:'Globo',
 kite:'Cometa / Chichigua',
 gift:'Regalo',
 wand:'Varita mágica',
 book:'Libro / Cuento',
 crayon:'Crayón / Pincel',
 magnifying:'Lupa de explorador',
 map:'Mapa del tesoro',
 guitar:'Guitarra / Ukelele',
 icecream:'Helado / Barquilla',
 lollipop:'Paleta / Chupeta',
 apple:'Manzana',
 cake:'Pastel / Cupcake',
 flower:'Flor',
 lantern:'Farol antiguo',
 candle:'Vela encendida',
 knife:'Cuchillo',
 axe:'Hacha',
 skull:'Calavera',
 cross:'Crucifijo / Amuleto',
 grimoire:'Grimorio maldito',
 radio:'Walkie-talkie / Radio',
 rifle:'Rifle táctico',
 katana:'Katana / Espada',
 shield:'Escudo táctico',
 grenade:'Granada',
 bat:'Bate / Bastón táctico',
 briefcase:'Maletín metálico',
 detonator:'Detonador',
 medkit:'Botiquín táctico',
 rose:'Rosa roja',
 ring:'Anillo de compromiso',
 letter:'Carta sellada / Amor',
 photo:'Foto / Recuerdo',
 tissue:'Pañuelo (lágrimas)',
 wine:'Copa de vino / Brindis',
 suitcase:'Maleta de despedida',
 bouquet:'Ramo de flores'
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
 back:'De espaldas'
};
import {rig} from './camera-rig.js';
export const cameras={
 free:'Cámara libre · A/B',
 director:'Director automático',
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
 detail:'Plano detalle',
 ecu:'Primerísimo primer plano',
 speaker:'Primer plano · Quien habla',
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
 stocky:'Robusto/a'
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
 buzz:'Fade / Rapado',
 afro:'Afro',
 bob:'Media melena (Bob)',
 ponytail:'Coleta',
 bun:'Moño alto',
 braids:'Trenzas / Dreads',
 spiky:'De punta / Anime',
 sidepart:'Raya al lado',
 wavy:'Ondulado largo'
};
export const facialHairs={
 none:'Sin barba',
 stubble:'Barba de días',
 mustache:'Bigote',
 goatee:'Candado / Chiva',
 beard:'Barba completa'
};
export const outfits={
 hoodie:'Sudadera',
 jacket:'Chaqueta',
 tee:'Camiseta',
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
  voiceGain:vg,
  ...staging(raw,n),rig:rig(raw.rig,n),
  speaker:sp,
  camera:pickCamera(raw.camera,n),
  actions:Array.from({length:n},(_,i)=>pick(actions,raw.actions?.[i],'auto')),
  angles:Array.from({length:n},(_,i)=>pick(angles,raw.angles?.[i],'auto')),
  expressions:Array.from({length:n},(_,i)=>pick(expressions,raw.expressions?.[i],'auto')),
  props:Array.from({length:n},(_,i)=>pick(props,raw.props?.[i],'none')),
  emotes:Array.from({length:n},(_,i)=>pick(emotes,raw.emotes?.[i],'none')),
  layers:normalizeCueLayers(raw.layers,n),
  interactions,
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
 if(action==='left'||action==='runLeft')return -1;
 if(action==='right'||action==='runRight'||action==='limp'||(action==='auto'&&inDemoWalk))return 1;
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
 const nextCue=index>=0&&index+1<c.captions.length?c.captions[index+1]:null;
 const endWalk=c.demo?3.4*c.duration/15:0;
 const limits=[-6,5.6];
 const spacing=count<=2?1.55:Math.max(.92,7.8/count);
 const slots=Array.from({length:count},(_,i)=>defaultSlot(i,count));
 // Integrate all actor paths together, including completed scenes when seeking.
 const x=count===2?(c.demo?[-3.5,-.7]:[-1.25,1.55]):slots.map(s=>clamp(c.demo?s.x-1.8:s.x,...limits));
 const distance=new Array(count).fill(0);
 function stepMove(pos,start,end,commands,now=t){
  const span=Math.min(now,end)-start;
  if(span<=0)return pos.slice();
  const next=Array.from({length:count},(_,i)=>{
   const action=commands?.[i]??'auto';
   const dx=action==='auto'&&endWalk?2.25*clamp(Math.min(endWalk,now,end)-start,0,endWalk)/endWalk:
    action==='left'?-span*.94:action==='right'?span*.94:action==='limp'?span*.52:
    action==='runLeft'?-span*1.78:action==='runRight'?span*1.78:0;
   return clamp(pos[i]+dx,...limits);
  });
  if(count===2){
   if(next[1]-next[0]<spacing){
    const closing=Math.max(0,next[0]-pos[0])+Math.max(0,pos[1]-next[1]);
    const ratio=clamp((pos[1]-pos[0]-spacing)/(closing||1),0,1);
    const left=next[0]<=pos[0]?next[0]:next[1]>=pos[1]?next[1]-spacing:pos[0]+(next[0]-pos[0])*ratio;
    next[0]=clamp(left,limits[0],limits[1]-spacing);next[1]=next[0]+spacing;
   }
  }else if(count>2){
   const order=Array.from({length:count},(_,i)=>i).sort((a,b)=>pos[a]-pos[b]);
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
 function move(start,end,commands){
  const next=stepMove(x,start,end,commands);
  for(let i=0;i<count;i++){distance[i]+=Math.abs(next[i]-x[i]);x[i]=next[i]}
 }
 let last=0;
 let prevLoc=location(c,null);
 for(let ci=0;ci<c.captions.length;ci++){
  const q=c.captions[ci];
  if(q.start>t)break;
  move(last,q.start);
  const here=location(c,q);
  if(!sameLocation(prevLoc,here)){
   slots.forEach((s,i)=>{x[i]=s.x});distance.fill(0);
  }
  prevLoc=here;
  move(Math.max(last,q.start),q.end,q.actions);
  last=Math.max(last,q.end);
 }
 move(last,t);
 // Probe a tiny forward step to detect actors currently blocked by bounds or neighbors.
 const probePos=stepMove(x,t,t+.02,cue?.actions,t+.02);
 const inDemoWalk=t<endWalk;
 const signs=Array.from({length:count},(_,i)=>moveSign(cue?.actions[i]??'auto',inDemoWalk));
 const finalX=[...x], finalZ=slots.map(s=>s.z), visibleFlags=new Array(count).fill(true);
 const manualFlags=new Array(count).fill(false), manualWalk=new Array(count).fill(false), manualYaw=new Array(count).fill(null);
 const manualProgress=new Array(count).fill(0);

 // First pass: resolve manual blocking positions & visibility for all actors
 for(let i=0;i<count;i++){
  const a=selected?.blocking?.[i];
  visibleFlags[i]=a?.visible!==false;
  if(a?.manual){
   manualFlags[i]=true;
   const span=Math.max(.001,selected.end-selected.start);
   const u=clamp((t-selected.start)/span,0,1);
   const eu=easePath(u);
   const dx=a.endX-a.x,dz=a.endZ-a.z,dist=Math.hypot(dx,dz);
   finalX[i]=a.x+dx*eu;finalZ[i]=a.z+dz*eu;distance[i]=dist*eu;
   manualWalk[i]=u<1&&dist>.01;
   manualProgress[i]=u;
   signs[i]=Math.sign(dx);
   if(dist>.01)manualYaw[i]=Math.atan2(dx,dz);
  }
 }

 const sameSetPrev=!!(cue&&prevCue&&(cue.start-prevCue.end)<.35&&sameLocation(location(c,prevCue),set));
 const sameSetNext=!!(cue&&nextCue&&(nextCue.start-cue.end)<.35&&sameLocation(location(c,nextCue),set));
 const worldState=evaluateWorldState(c,t);
 const layerState=evaluateActorLayers(c,cue,t);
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
 const combatState=evaluateCombat(cue,t,finalX,finalZ,c.characters);
 for(const [idx,ov] of combatState.overrides){
  if(idx>=0&&idx<count){
   finalX[idx]=clamp(finalX[idx]+ov.dx,...limits);
   if(ov.dz)finalZ[idx]=clamp(finalZ[idx]+ov.dz,-1.22,2.96);
  }
 }

 const actors=c.characters.map((p,i)=>{
  const layer=layerState[i];
  const cov=combatState.overrides.get(i);
  const baseAction=cue?.actions[i]??'auto';
  const action=cov?.action||layer?.locomotion||baseAction;
  const upperAction=cov?.action?null:(layer?.upperAction||null);
  const angle=cue?.angles[i]??'auto';
  const sign=layer?.locomotion?moveSign(layer.locomotion,inDemoWalk):signs[i];
  let walking=false;
  if(manualFlags[i]){
   walking=manualWalk[i];
  }else if(layer?.locomotion&&moveSign(layer.locomotion,false)!==0){
   walking=true;
  }else{
   walking=sign!==0&&Math.abs(probePos[i]-x[i])>.002;
  }
  const running=walking&&isRunningAction(action);
  // Look toward explicit lookAt target (actor, object, coordinates, camera), active speaker, or nearest neighbor.
  let towards=0, lookCamera=false, explicitLookYaw=null;
  if(layer?.lookAt!==null&&layer?.lookAt!==undefined){
   if(layer.lookAt==='camera'){
    lookCamera=true;
   }else if(Array.isArray(layer.lookAt)&&layer.lookAt.length>=2){
    const lx=Number(layer.lookAt[0])-finalX[i], lz=Number(layer.lookAt[1])-finalZ[i];
    if(Math.hypot(lx,lz)>.01)explicitLookYaw=Math.atan2(lx,lz);
   }else{
    const targetIdx=resolveActorIndex(c.characters,layer.lookAt);
    if(targetIdx>=0&&targetIdx!==i&&visibleFlags[targetIdx]){
     const lx=finalX[targetIdx]-finalX[i], lz=finalZ[targetIdx]-finalZ[i];
     towards=Math.sign(lx)||towards;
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
  }
  let worldYaw=resolveWorldYaw(angle,action,walking,running,sign,towards);
  if(manualYaw[i]!==null&&angle==='auto')worldYaw=manualYaw[i];
  if(explicitLookYaw!==null&&angle==='auto')worldYaw=explicitLookYaw;
  if(cov?.lookDir&&angle==='auto')worldYaw=cov.lookDir*1.42;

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
  if(sameSetPrev&&elapsed<.28){
   let prevYaw=resolveWorldYaw(prevAngle,prevAction,prevWalking,isRunningAction(prevAction),prevSign,towards);
   if(prevMovedManual&&prevAngle==='auto')prevYaw=Math.atan2(prevManual.endX-prevManual.x,prevManual.endZ-prevManual.z);
   worldYaw=lerpAngle(prevYaw,worldYaw,smooth(elapsed/.28));
  }else if(angle==='auto'&&action==='auto'&&endWalk>0&&t>=endWalk&&t<endWalk+.32){
   worldYaw=lerpAngle(1.34,worldYaw,smooth((t-endWalk)/.32));
  }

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

  // Smooth action/pose blend across adjacent scenes in the same location.
  const actionBlend=sameSetPrev&&elapsed<.28?smooth(elapsed/.28):1;

  let jump=0,jumpPhase=-1;
  if(action==='jump'){
   const cycle=Math.min(1.08,Math.max(.55,cue?cue.end-cue.start:.95));
   const u=(elapsed%cycle)/cycle;
   jumpPhase=u;
   if(u>=.15&&u<=.75){
    const air=(u-.15)/.6;
    jump=.48*Math.pow(Math.sin(Math.PI*air),1.15);
   }
  }
  if(cov?.dy)jump=Math.max(jump,cov.dy);
  const absW=Math.abs(worldYaw);
  const back=absW>2.72;
  const turn=back?0:Math.sign(worldYaw)*clamp(absW/(Math.PI/2),0,1);
  const expression=layer?.expression||cue?.expressions?.[i]||'auto';
  const heldObj=worldState.heldByActor[i];
  const explicitProp=layer?.prop||(cue?.props?.[i]&&cue.props[i]!=='none'?cue.props[i]:null);
  const prop=explicitProp||(heldObj&&Object.hasOwn(props,heldObj.type)?heldObj.type:'none');
  const emote=layer?.emote||cue?.emotes?.[i]||'none';
  const outfit=worldState.outfits[i];
  return {
   visible:visibleFlags[i],z:finalZ[i],x:finalX[i],walking,running,walkWeight,
   worldYaw,lookCamera,turn,back,action,upperAction,prevAction,actionBlend,expression,prop,emote,
   outfit,auraColor:cov?.auraColor??null,smearColor:cov?.smearColor??null,combatPhase:cov?.phase??-1,hitPulse:cov?.hitPulse??0,
   elapsed,jump,jumpPhase,speaking:cue?.speaker===i&&!!cue.text,distance:distance[i]
  };
 });
 return {actors,cue,index,set,worldState,hitstop:combatState.hitstop,hitstopT:combatState.hitstopT,combatFx:combatState.combatFx};
}
