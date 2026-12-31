import {validateArt} from './art.js';
import {validChairArrangement} from './animation-lab/rig3d/chair-arrangement.js';
import {validateAnimeV1Config} from './animation-lab/rig3d/anime-v1.js';
import {validateElasticityConfig} from './animation-lab/rig3d/cartoon-elasticity.js';
import {validateCartoonTiming} from './animation-lab/rig3d/cartoon-timing.js';
// M2 Universal JSON v2 Validator & Dynamic Capabilities Manifest.
// Guarantees backward compatibility with v1 projects while validating references,
// time ranges, overlaps, and unknown enum values with clear diagnostics.
import {actions,angles,expressions,props,emotes,cameras,genders,builds,ages,haircuts,facialHairs,outfits,bottoms,shoeTypes,headwears,eyewears,accessories,cameraTarget} from './story.js';
import {zones,spaces,lights,moves,weathers,filters,crowdModes,crowdTypes,textStyles,sfxList,ambiences,voiceStyles,transitions,blurModes} from './zones.js';
import {objectTypes,interactionTypes,resolveActorIndex} from './world-state.js';
import {objectCategories,canPerformAction,isContainerObject,isHandheldObject} from './object-catalog.js';
import {eventTypes,audioTracks} from './timeline.js';
import {worldArchetypes,worldCategories} from './world-builder.js';
import {UNIVERSE_LOCATIONS} from './universe-locations.js';
import {screenTypes} from './sitcom.js';
import {actionModes} from './action.js';
import {combatMoves} from './combat.js';
import {fxTypes} from './vfx.js';
import {compositorCapabilities,validateCompositor} from './compositor.js';
import {CARTOON9_HEADWEAR,CARTOON9_EYEWEAR,GROOM_OPTIONS,TATTOO_KINDS,validateCartoon9Look} from './animation-lab/rig3d/cartoon9-look.js';
import {voiceEffects} from './dubbing.js';
import {MAX_ACTORS,defaultAudioMix} from './project.js';
import {vehicleTypes} from './vehicles.js';
import {anchorModes,modularFurniture} from './anchors.js';

import {blendDefaults} from './performance.js';
import {idleModes} from './idle.js';
import {headShapes,jawShapes,chinShapes,noseShapes,eyeShapes,browShapes,lipShapes,earShapes,complexions,hairFrontStyles,hairSideStyles,hairBackStyles,hairlines,tailStyles,v3CastPresets} from './character-v3.js';
export const SCHEMA_VERSION='3.0';

const KNOWN_ROOT_KEYS=new Set(['idleMode','schemaVersion','metadata','title','duration','demo','crowd','traffic','seed','setting','labels','showHud','place','palette','characters','worlds','objects','vehicles','events','audioMix','audioMarkers','lipSyncOffset','cameraSpeed','shake','powerCut','lightReturn','dubTts','captions']);
const KNOWN_CHAR_KEYS=new Set(['id','name','role','personality','gender','build','age','style','facialHair','outfit','bottom','shoes','headwear','eyewear','accessory','color','skin','hair','pants','cap','glasses','earrings','freckles','size','voice','anatomy','face','hairConfig','silhouetteOnly','cartoon9Look','visualProfile']);
const KNOWN_CUE_KEYS=new Set(['screen','actionMode','poseSeconds','faceSeconds','idleMode','id','start','end','zone','space','world','setting','mapPoint','mapYaw','camera','move','zoom','camYaw','camPitch','camRoll','rig','speaker','text','subDialogue','textStyle','voiceGain','voiceStyle','pauseAfter','autoReact','light','lightTo','weather','filter','transition','transitionDur','fade','blur','blurMode','dof','timeScale','sceneShake','sfx','sfxGain','ambience','ambienceGain','crowdOn','trafficOn','crowdMode','crowdType','crowdSpeed','crowdDensity','crowdFocus','actions','angles','expressions','props','emotes','blocking','anchors','frameMode','autoFrame','focusObject','focusVehicle','layers','interactions','combat','fx']);

export function buildCapabilitiesManifest(){
 return {
  idleModes,performance:{...blendDefaults,minSeconds:0,maxSeconds:1.5},
  engine:'M2 Animation Engine V3',
  schemaVersion:SCHEMA_VERSION,
  backwardCompatibleWith:['1.0','2.0','2.1'],
  projectValidation:{editor:'Validador JSON',strictOption:'strictJson',api:'M2.inspectProjectText(text)',cli:'node validate-project.mjs proyecto.json --strict --json',render:'python render.py --project proyecto.json --strict-json',errorsAlwaysBlock:true,strictBlocksWarningsAndAdjustments:true},
  m2UnifiedRig:{
   status:'experimental',path:'metadata.m2UnifiedRig',engine:'m2-unified-rig-v1',defaultEnabled:true,defaultVisualVersion:'cartoon9',classicVisualVersion:'classic',
   editorControl:'Proyecto y ciudad > Animación de personajes > Rig 3D Unificado (Motor Principal M2)',
   actors:'ID de personajes; si se omite, todo el reparto elegible',
   versionFlags:{baseVersion:'v2',motionVersion:'v3',skinVersion:'v3',wardrobeVersion:'v4',garmentVersion:'mesh1 (Ciwa) | mesh2 (reparto)',visualVersion:'cartoon9 (predeterminado; cabezas parametrizadas por actor y accesorios compatibles; fallback V3 especializado) | classic (opt-out explícito)',sceneLighting:'subtle (luz ambiental sutil sobre profundidad Cartoon9, opt-in)',visualBackend:'gpu (profundidad y sombreado de rostro y ropa Cartoon9 experimental; CPU fallback y preferencia H.264 acelerada)',anatomyVersion:'v1',naturalActing:true,surfaceVersion:'v1 desactiva superficie organica',qualityVersion:'v1 desactiva actuacion restaurada',continuityVersion:'v1 desactiva continuidad nueva',interactionVersion:'v1 desactiva contactos nuevos'},
   cartoonFinish:{status:'opt-in',values:['original','sitcom'],default:'original',path:'metadata.m2UnifiedRig.cartoonFinish',description:'Ojos estilizados y sombreado suave del laboratorio aprobado de Ciwa. No usa las vistas dibujadas rechazadas.'},
   cartoonTiming:{status:'opt-in',values:['continuous','expressive'],default:'continuous',fps:24,exposure:[1,2,3,4],guard:'Locomocion, apoyos, objetos, sillas, vehiculos, contacto social y combate continuos; camara y audio a tiempo real.',path:'metadata.m2UnifiedRig.cartoonTiming'},
   cartoonElasticity:{status:'active',scope:'Full cast with per-anatomy safe bounds (Ciwa kid [-20%,+24%], slim/standard [-16%,+20%], heavy [-13%,+16%], elder [-12%,+14%]); standing free reactions, contact-guarded, no silent fallback',path:'metadata.m2UnifiedRig.cartoonElasticity.cues',cue:{actor:'ciwa',start:1,duration:1.6,strength:1},requires:{visualVersion:'cartoon9',garmentVersion:'mesh2',anatomyVersion:'v1'}},
   animeV1:{status:'active',scope:'Deterministic 24fps Anime V1 timing, line-of-action, scapular girdle coupling and anatomy-bounded elasticity; strict opt-in without silent fallback',path:'metadata.m2UnifiedRig.animeV1',requires:{engine:'m2-unified-rig-v1',baseVersion:'v2',anatomyVersion:'v1',garmentVersion:'mesh2'}},
   tracks:['emotions','turns','acting','interactions','supports','socialContacts','chairArrangements'], socialContacts:{status:'experimental',kinds:['handshake','cheekKiss','romanticKiss','hug'],lane:{kind:'romanticKiss',a:'japosai',b:'lia',start:0,contact:1.5,release:4,end:5.5},scope:'two visible free standing characters; anatomical contact, no bone stretch'},
   eligibleActionScope:'Subconjunto base; anatomyActionCodes describe la aceptación por el guard con anatomyVersion v1, no validación universal.',
   eligibleActions:['auto','idle','right','left','runRight','runLeft','sit','standUp','talk','think','point','shrug','argue','carry','shock','sad','wave','crossed','eyebrowRaise','doubleTake','searchPocket','lean','crouch'],
   eligibleProps:['none','glass','phone','plate'],eligibleTops:['tee','plainTee','polo','jersey','shirt','blouse','doctor','sweater','hoodie','jacket'],
   anatomyActionCodes:Object.keys(actions),anatomyPropCodes:Object.keys(props),
   propConditions:{phone:'anatomyVersion v1, sostenido y lectura/escritura visual en casos ensayados; no prometer transferencia universal',plate:'anatomyVersion v1, sostenido; no transferencia fisica universal',glass:'malla 3D compartida escenario/mano con líquido y borde, agarre en ambas manos y pista interactions; recogida experimental',bottle:'malla 3D compartida escenario/mano (bottle y waterBottle), tapa/etiqueta, agarre en ambas manos y caída determinista',shoppingBag:'funda plástica negra flexible 3D compartida escenario/mano (shoppingBag y bag): asas en dedos, pliegues, deformación por contenido/gravedad, balanceo por inercia al caminar y reposo colapsado al apoyarse',guitar:'dos contactos calibrados para Japosai; otros actores necesitan revisión'},
   functionalProps3D:{stage:2,objects:['shoppingBag','bag','bottle','waterBottle','glass','paper','document','letter','receipt','sheetMusic','map','photo'],readingAction:'readPaper',sheetEdgeGrip:true,dualHand:true,sharedStageHeldMesh:true,flexibleBag:{types:['shoppingBag','bag'],fields:['fill','mass','color','scale'],features:['fingerHandles','gravityAndContentsDeform','creasesAndFolds','inertiaSway','restingCollapse']},demo:'demos/alex-funda-negra.json'},
   garmentConditions:{mesh1:'Ciwa short',mesh2:'vestuario ponderado del elenco; no todos los extremos visuales validados'},
   reachAuthoring:{status:'experimental',entry:'M2.compilePickupApproach',object:'glass',objects:['glass','bottle','waterBottle','shoppingBag','bag'],scope:'ultimo plano silencioso, un actor visible libre, devuelve copia',requiresContactValidation:true},
   chairAuthoring:{status:'experimental',entry:'M2.compileChairApproach',editorControl:'Acomodar silla automaticamente',objects:['chair','plasticChair'],request:{actor:'yeya',objectId:'silla_blanca',lookAt:'ciwa',cueId:'setup'},scope:'escena silenciosa, silla libre modular, otros quietos; devuelve copia',phases:['approach','grasp','drag','release','around','align','sit','hold'],requiresVisualValidation:true},
   newActivationPreset:{baseVersion:'v2',motionVersion:'v3',skinVersion:'v3',wardrobeVersion:'v4',garmentVersion:'mesh2',anatomyVersion:'v1',visualVersion:'cartoon9',naturalActing:true},
   caveats:['Rig unificado y Cartoon9 por defecto al importar, también si faltan flags antiguos; visualVersion classic desactiva el arte y enabled false desactiva el rig. GPU opcional. Actores/accesorios no calibrados conservan cabeza clásica; acciones no compatibles usan el render anterior.','Anatomia v1 admite las acciones del catalogo; vehiculos, combate, lectura/escritura de telefono y guitarra tienen pruebas de casos específicos, no certificacion de todas las combinaciones. La recogida y transferencia de vaso son experimentales.','No garantizar naturalidad ni exportacion de historias completas: verificar el encuadre y accion de cada escena.']
  },
  limits:{maxActors:MAX_ACTORS,minDuration:5,maxDuration:600,maxTextLength:320},
  dynamicActorCameras:Array.from({length:MAX_ACTORS-2},(_,i)=>'actor'+(i+2)),
  rotationUnits:{objectYaw:'degrees',objectMoveYaw:'degrees (yaw and endYaw)',objectPartRotY:'radians',customWorldPropRotY:'radians',vehicleYaw:'radians',vehicleMoveYaw:'radians',cameraYawPitchRoll:'degrees',rigTurns:'radians relative to camera'},
  layerActionVocabulary:{locomotion:'actions (cuerpo base; movimiento efectivo con right/left/runRight/runLeft/limp/sneak/sneakLeft)',upperAction:'actions (gestos del tronco y brazos; no sustituye locomotion)',nullable:true},
  settings:['laia','barrio','downtown','costero',...Object.keys(worldArchetypes)],
  worldCategories:Object.keys(worldCategories),
  worldArchetypes:Object.keys(worldArchetypes),
  universeLocations:UNIVERSE_LOCATIONS.map(loc=>({
   id:loc.id,
   name:loc.name,
   status:loc.status,
   priority:loc.priority,
   identity:loc.identity,
   spaces:loc.spaces.map(s=>({id:s.id,label:s.label,world:s.world,inside:s.inside})),
   doors:loc.doors.map(d=>d.id),
   props:loc.props.map(p=>p.id),
   anchors:loc.anchors
  })),
  customWorldFields:['id','name','archetype','inside','dimensions','material','roomLight','floorColor','wallColor','accentColor','skyColor','doors','furniture','props'],
  customObjectFields:['id','type','label','color','owner','hand','containerId','x','y','z','yaw','scale','fill','mass','powered','locked','zone','space','world','setting','state','parts','sprite','anchor','collider'],
  objectCategories:Object.keys(objectCategories),
  handSlots:['auto','left','right'],
  fxTypes:Object.keys(fxTypes),
  compositor:compositorCapabilities,
  cartoon9Personalization:{path:'characters[].cartoon9Look',headwear3D:CARTOON9_HEADWEAR,eyewear3D:CARTOON9_EYEWEAR,customFields:['hairForm','beardForm','capStyle','headwearColor','brimColor','frameColor','lensColor','lensShape','metalColor','earSide','piercings','marks','grooming','armTattoos','chainLayers','chainColor','pendant','watch'],groomingOptions:GROOM_OPTIONS,armTattooKinds:TATTOO_KINDS,legacyFallback:'headwear not listed uses calibrated V3 head'},
  zones:zones.map((z,i)=>({id:i,short:z.short,name:z.name,room:z.room})),
  spaces:Object.keys(spaces),
  genders:Object.keys(genders),
  builds:Object.keys(builds),
  ages:Object.keys(ages),
  haircuts:Object.keys(haircuts),
  facialHairs:Object.keys(facialHairs),
  outfits:Object.keys(outfits),
  bottoms:Object.keys(bottoms),
  shoeTypes:Object.keys(shoeTypes),
  headwears:Object.keys(headwears),
  eyewears:Object.keys(eyewears),
  accessories:Object.keys(accessories),
  actions:Object.keys(actions),
  angles:Object.keys(angles),
  expressions:Object.keys(expressions),
  props:Object.keys(props),
  emotes:Object.keys(emotes),
  cameras:Object.keys(cameras),
  moves:Object.keys(moves),
  lights:Object.keys(lights),
  weathers:Object.keys(weathers),
  filters:Object.keys(filters),
  crowdModes:Object.keys(crowdModes),
  crowdTypes:Object.keys(crowdTypes),
  transitions:Object.keys(transitions),
  blurModes:Object.keys(blurModes),
  textStyles:Object.keys(textStyles),
  sfx:Object.keys(sfxList),
  ambiences:Object.keys(ambiences),
  soundBank:{license:"CC0-1.0",samples:424,manifest:"assets/sfx-library/manifest.json",sampleIdFormat:"sample:<manifest asset id>",sfxGain:[0,1.5],ambienceGain:[0,1.5]},
  voiceGeneration:{engine:'Chatterbox Multilingual V3',local:true,profileField:'characters[].voice.profile',profileValues:['auto','studio-neutral','studio-grave','studio-aguda','studio-calma','studio-clara','ref-*'],note:'Automatic dialogue requires the local voice editor; ref-* requires a registered authorized reference.'},
  voiceStyles:Object.keys(voiceStyles),
  voiceEffects:Object.keys(voiceEffects),
  objectTypes:Object.keys(objectTypes),
  modularFurniture:Object.keys(modularFurniture),
  vehicleTypes:Object.keys(vehicleTypes),
  anchorModes:Object.keys(anchorModes),
  frameModes:['auto','face','fullBody','group','object'],
  headActions:['nod','shake','lookUp','lookDown','tiltLeft','tiltRight'],
  torsoActions:['leanForward','leanBack','slouch','tense'],
  visemes:['closed','A','E','O','FV'],
  interactionTypes:Object.keys(interactionTypes),
  combatMoves:Object.keys(combatMoves),
  actionModes:Object.keys(actionModes),
  sitcom:{name:'M2 Sitcom Director V4',studioExample:'demos/sitcom-studio-camera.json',studioShots:['sitcomMaster','sitcomTwo','sitcomThree','sitcomSingle','sitcomReaction','sitcomOTS','sitcomInsert'],screenTypes,continuity:'metadata.continuity',intro:{after:'voz01',duration:3.6,title:'ASTRA'},screen:{type:'chat',viewer:'Ciwa',thread:'fiesta',messages:[{from:'Ciwa',text:'Es su fiesta sorpresa.',at:.65}]},videoCall:{type:'videoCall',thread:'llamada-demo',viewer:'ciwa',participants:[{actor:'ciwa',background:'room'},{actor:'chris',background:'office'}],state:'connected'},videoCallExample:'demos/video-call.json',examples:['demos/astra-v4.json','demos/episodio-v4.json'],voiceZip:'<id>.wav'},
  eventTypes:Object.keys(eventTypes),
  audioTracks:Object.keys(audioTracks),
  audioMix:defaultAudioMix,
  layers:['locomotion','upperAction','headAction','torsoAction','expression','intensity','lookAt','prop','emote'],
  characterV3:{
   anatomyFields:['height','weight','shoulders','belly','waist','neckWidth','neckLength','legLength','armLength','muscle','tail'],
   headShapes:Object.keys(headShapes),
   jawShapes:Object.keys(jawShapes),
   chinShapes:Object.keys(chinShapes),
   noseShapes:Object.keys(noseShapes),
   eyeShapes:Object.keys(eyeShapes),
   browShapes:Object.keys(browShapes),
   lipShapes:Object.keys(lipShapes),
   earShapes:Object.keys(earShapes),
   complexions:Object.keys(complexions),
   hairFrontStyles:Object.keys(hairFrontStyles),
   hairSideStyles:Object.keys(hairSideStyles),
   hairBackStyles:Object.keys(hairBackStyles),
   hairlines:Object.keys(hairlines),
   tailStyles:Object.keys(tailStyles),
   presets:Object.keys(v3CastPresets)
  }
 };
}

export function validateProject(raw){
 const errors=[], warnings=[];
 if(!raw||typeof raw!=='object'||Array.isArray(raw)){
  return {ok:false,schemaVersion:SCHEMA_VERSION,errors:['El proyecto debe ser un objeto JSON.'],warnings};
 }
 const rigMeta=raw.metadata?.m2UnifiedRig;
 if(rigMeta&&typeof rigMeta==='object'){
  const aCheck=validateAnimeV1Config(rigMeta);
  if(aCheck.enabled&&!aCheck.ok)errors.push(...aCheck.errors);
  errors.push(...validateCartoonTiming(rigMeta));
  if(rigMeta.cartoonFinish!=null&&!["original","sitcom"].includes(rigMeta.cartoonFinish))errors.push("cartoonFinish debe ser original o sitcom.");
  const eCheck=validateElasticityConfig(rigMeta);
  if(eCheck.enabled&&!eCheck.ok)errors.push(...eCheck.errors);
 }
 const chairLanes=raw.metadata?.m2UnifiedRig?.chairArrangements;
 if(chairLanes!==undefined){
  if(!Array.isArray(chairLanes))errors.push('chairArrangements debe ser una lista generada por el compilador.');
  else for(const [i,lane] of chairLanes.entries()){
   if(!validChairArrangement(lane)||!raw.characters?.some?.(a=>a.id===lane.actor)||!raw.objects?.some?.(o=>o.id===lane.chairId&&['chair','plasticChair'].includes(o.type))||lane.phases.approach.start<0||lane.phases.hold.end>Number(raw.duration)+1e-6)errors.push('Acomodo de silla #'+(i+1)+' inválido o fuera del proyecto. Regenera con el compilador.');
  }
 } const version=raw.schemaVersion?String(raw.schemaVersion):'1.0';
 for(const k of Object.keys(raw)){
  if(!KNOWN_ROOT_KEYS.has(k))warnings.push(`Campo desconocido en raíz del proyecto: "${k}".`);
 }
 const duration=Number(raw.duration);
 errors.push(...validateArt(raw.metadata?.m2Art,duration,raw.characters??[]));
 errors.push(...validateCompositor(raw.metadata?.m2Compositor,duration));
 if(!Number.isFinite(duration)||duration<5||duration>600){
  errors.push('duration debe ser un número entre 5 y 600 segundos.');
 }
 const chars=Array.isArray(raw.characters)?raw.characters:[];
 if(!chars.length)errors.push('characters debe contener al menos 1 personaje.');
 if(chars.length>MAX_ACTORS)warnings.push(`characters excede el máximo (${MAX_ACTORS}); se truncará.`);

 const seenCharIds=new Set();
 const normChars=chars.slice(0,MAX_ACTORS).map((c,i)=>{
  if(c&&typeof c==='object'){
   for(const k of Object.keys(c)){
    if(!KNOWN_CHAR_KEYS.has(k))warnings.push(`Campo desconocido en personaje #${i}: "${k}".`);
   }
  }
  const id=typeof c?.id==='string'&&c.id.trim()?c.id.trim():'actor_'+i;
  if(seenCharIds.has(id))warnings.push(`Personaje con id duplicado: "${id}".`);
  seenCharIds.add(id);
  if(c?.voice?.profile!==undefined&&(typeof c.voice.profile!=='string'||!/^[a-z0-9][a-z0-9_-]{0,47}$/.test(c.voice.profile)))warnings.push('Perfil de voz invalido en personaje #'+i);
  if(c?.voice?.pauseAfter!==undefined&&(!Number.isFinite(+c.voice.pauseAfter)||+c.voice.pauseAfter<-.35||+c.voice.pauseAfter>3))warnings.push(`voice.pauseAfter fuera de rango (-0.35..3) en personaje #${i}.`);
    if(c?.gender&&!Object.hasOwn(genders,c.gender))warnings.push(`Género desconocido en personaje #${i}: "${c.gender}".`);
  if(c?.build&&!Object.hasOwn(builds,c.build))warnings.push(`Complexión desconocida en personaje #${i}: "${c.build}".`);
  if(c?.age&&!Object.hasOwn(ages,c.age))warnings.push(`Edad desconocida en personaje #${i}: "${c.age}".`);
  if(c?.style&&!Object.hasOwn(haircuts,c.style))warnings.push(`Peinado desconocido en personaje #${i}: "${c.style}".`);
  if(c?.facialHair&&!Object.hasOwn(facialHairs,c.facialHair))warnings.push(`Barba desconocida en personaje #${i}: "${c.facialHair}".`);
  if(c?.outfit&&!Object.hasOwn(outfits,c.outfit))warnings.push(`Vestuario desconocido en personaje #${i}: "${c.outfit}".`);
  if(c?.bottom&&!Object.hasOwn(bottoms,c.bottom))warnings.push(`Prenda inferior desconocida en personaje #${i}: "${c.bottom}".`);
  if(c?.shoes&&!Object.hasOwn(shoeTypes,c.shoes))warnings.push(`Calzado desconocido en personaje #${i}: "${c.shoes}".`);
  for(const problem of validateCartoon9Look(c?.cartoon9Look))errors.push('Personaje #'+i+': '+problem);
  if(c?.visualProfile!==undefined&&!['cartoon9','anime'].includes(c.visualProfile))errors.push(`Personaje #${i}: visualProfile inválido "${c.visualProfile}" (usa "cartoon9" o "anime").`);
  if(c?.headwear&&!Object.hasOwn(headwears,c.headwear))warnings.push(`Accesorio de cabeza desconocido en personaje #${i}: "${c.headwear}".`);
  if(c?.eyewear&&!Object.hasOwn(eyewears,c.eyewear))warnings.push(`Lentes desconocidos en personaje #${i}: "${c.eyewear}".`);
  if(c?.accessory&&!Object.hasOwn(accessories,c.accessory))warnings.push(`Accesorio desconocido en personaje #${i}: "${c.accessory}".`);
  return {id,name:c?.name??''};
 });

 const objIds=new Set();
 const objTypesById=new Map();
 if(Array.isArray(raw.objects)){
  raw.objects.forEach((o,i)=>{
   if(!o||typeof o!=='object')return;
   const id=typeof o.id==='string'&&o.id.trim()?o.id.trim():'obj_'+(i+1);
   if(objIds.has(id))warnings.push(`Objeto con id duplicado: "${id}".`);
   objIds.add(id);
   const type=o.type&&Object.hasOwn(objectTypes,o.type)?o.type:'custom';
   objTypesById.set(id,type);
   if(o.type&&!Object.hasOwn(objectTypes,o.type))warnings.push(`Tipo de objeto desconocido "${o.type}" en "${id}".`);
   if(o.hand!==undefined&&!['auto','left','right'].includes(o.hand))warnings.push(`Mano inválida "${o.hand}" en objeto "${id}" (usa auto, left o right).`);
   if(o.owner!==undefined&&o.owner!==null&&o.owner!==-1){
    if(resolveActorIndex(normChars,o.owner)<0)warnings.push(`Propietario inexistente "${o.owner}" en objeto "${id}".`);
    else if(!isHandheldObject(type))warnings.push(`El objeto "${id}" (tipo "${type}") no se lleva en la mano; permanecerá en el escenario.`);
   }
  });
  raw.objects.forEach((o,i)=>{
   if(!o||typeof o!=='object'||!o.containerId)return;
   const id=typeof o.id==='string'&&o.id.trim()?o.id.trim():'obj_'+(i+1);
   const cid=String(o.containerId).trim();
   if(!objIds.has(cid))warnings.push(`Contenedor inexistente "${cid}" en objeto "${id}".`);
   else if(!isContainerObject(objTypesById.get(cid)))warnings.push(`El objeto "${cid}" no funciona como contenedor para "${id}".`);
  });
 }

 const vehIds=new Set();
 if(Array.isArray(raw.vehicles)){
  raw.vehicles.forEach((v,i)=>{
   if(!v||typeof v!=='object')return;
   const id=typeof v.id==='string'&&v.id.trim()?v.id.trim():'veh_'+(i+1);
   if(vehIds.has(id))warnings.push(`Vehículo con id duplicado: "${id}".`);
   vehIds.add(id);
   if(v.type&&!Object.hasOwn(vehicleTypes,v.type))warnings.push(`Tipo de vehículo desconocido "${v.type}" en "${id}".`);
   const driver=v.driver??v.rider;
   if(driver!==undefined&&driver!==null&&driver!==-1&&resolveActorIndex(normChars,driver)<0){
    warnings.push(`Conductor inexistente "${driver}" en vehículo "${id}".`);
   }
  });
 }

 const caps=Array.isArray(raw.captions)?raw.captions:[];
 if(!caps.length)errors.push('captions debe contener al menos una escena.');

 const sorted=[...caps].map((q,idx)=>({q,idx})).sort((a,b)=>(+a.q?.start||0)-(+b.q?.start||0));
 for(let i=0;i<sorted.length;i++){
  const {q,idx}=sorted[i];
  if(q&&typeof q==='object'){
   for(const k of Object.keys(q)){
    if(!KNOWN_CUE_KEYS.has(k))warnings.push(`Campo desconocido en escena #${idx+1}: "${k}".`);
   }
  }
  // Authoring continuity: do not silently animate a teleport or override intentional cuts.
  // Flag same-set adjoining manual marks so the director can write a route or show passage of time.
  const prior=i>0?sorted[i-1].q:null;
  if(prior&&q&&Math.abs(+q.start-+prior.end)<.05&&(q.world??raw.setting??'')===(prior.world??raw.setting??'')&&(q.zone??-1)===(prior.zone??-1)&&(q.space??'')===(prior.space??'')){
   for(let k=0;k<normChars.length;k++){
    const a=prior.blocking?.[k],b=q.blocking?.[k];
    if(!a?.manual||!b?.manual||a.visible===false||b.visible===false)continue;
    const dx=Number(b.x)-Number(a.endX??a.x),dz=Number(b.z)-Number(a.endZ??a.z),dist=Math.hypot(dx,dz);
    if(Number.isFinite(dist)&&dist>.20+1e-6)warnings.push('Continuidad: escena #'+(idx+1)+' mueve a '+(normChars[k].name||normChars[k].id)+' '+dist.toFixed(2)+' m entre planos del mismo escenario. Escribe recorrido o corte narrativo intencional.');
   }
  }
  const s=+q?.start, e=+q?.end;
  if(!Number.isFinite(s)||!Number.isFinite(e)||e<=s){
   errors.push(`Escena #${idx+1} tiene intervalo inválido (start=${q?.start}, end=${q?.end}).`);
   continue;
  }
  if(Number.isFinite(duration)&&e>duration+.01){
   warnings.push(`Escena #${idx+1} termina (${e}s) después de duration (${duration}s).`);
  }
  if(i>0){
   const prev=sorted[i-1].q;
   if(Number.isFinite(+prev?.end)&&s<+prev.end-.001){
    warnings.push(`Solapamiento temporal entre escena #${sorted[i-1].idx+1} y #${idx+1} (${s}s < ${prev.end}s).`);
   }else if(Number.isFinite(+prev?.end)&&s-+prev.end>.25){
    warnings.push(`Hueco temporal (${(s-+prev.end).toFixed(2)}s) entre escena #${sorted[i-1].idx+1} y #${idx+1}.`);
   }
  }
  // Empty shot check + manual actor collision check + 9:16 crop risk check
  if(Array.isArray(q.blocking)){
   const visBlocking=q.blocking.map((b,bi)=>({b,bi})).filter(({b})=>b?.visible!==false);
   if(!visBlocking.length&&!q.text&&!vehIds.size){
    warnings.push(`Escena #${idx+1} parece vacía (sin actores visibles, sin texto ni vehículos).`);
   }
   const manualVis=visBlocking.filter(({b})=>b?.manual);
   for(let a=0;a<manualVis.length;a++){
    for(let b=a+1;b<manualVis.length;b++){
     const pA=manualVis[a], pB=manualVis[b];
     const actA=q.actions?.[pA.bi], actB=q.actions?.[pB.bi];
     if(actA==='hug'||actB==='hug'||actA==='grapple'||actB==='grapple')continue;
     const dist=Math.hypot((+pA.b.x||0)-(+pB.b.x||0),(+pA.b.z||0)-(+pB.b.z||0));
     if(dist<.45)warnings.push(`Posible colisión entre actores #${pA.bi+1} y #${pB.bi+1} en escena #${idx+1} (distancia ${dist.toFixed(2)}m).`);
    }
   }
   if(q.autoFrame===false&&manualVis.length>=2){
    const xs=manualVis.map(({b})=>+b.x||0);
    if(Math.max(...xs)-Math.min(...xs)>3.2){
     warnings.push(`Escena #${idx+1} tiene autoFrame=false con actores muy separados; riesgo de recorte en 9:16.`);
    }
   }
  }
  if(q.speaker!==undefined&&q.speaker!==-1&&q.speaker!==null){
   if(resolveActorIndex(normChars,q.speaker)<0){
    warnings.push(`Escena #${idx+1} referencia speaker inexistente: "${q.speaker}".`);
   }
  }
  if(q.camera&&!Object.hasOwn(cameras,q.camera)&&cameraTarget(q.camera,normChars.length)<0){
   warnings.push(`Escena #${idx+1} usa cámara desconocida: "${q.camera}".`);
  }
  if(q.light&&!Object.hasOwn(lights,q.light))warnings.push(`Escena #${idx+1} usa luz desconocida: "${q.light}".`);
  if(q.lightTo&&!Object.hasOwn(lights,q.lightTo))warnings.push(`Escena #${idx+1} usa lightTo desconocido: "${q.lightTo}".`);
  if(q.weather&&!Object.hasOwn(weathers,q.weather))warnings.push(`Escena #${idx+1} usa clima desconocido: "${q.weather}".`);
  if(q.filter&&!Object.hasOwn(filters,q.filter))warnings.push(`Escena #${idx+1} usa filtro desconocido: "${q.filter}".`);
  if(q.crowdMode&&!Object.hasOwn(crowdModes,q.crowdMode))warnings.push(`Escena #${idx+1} usa crowdMode desconocido: "${q.crowdMode}".`);
  if(q.transition&&!Object.hasOwn(transitions,q.transition))warnings.push(`Escena #${idx+1} usa transición desconocida: "${q.transition}".`);
  if(q.blurMode&&!Object.hasOwn(blurModes,q.blurMode))warnings.push(`Escena #${idx+1} usa blurMode desconocido: "${q.blurMode}".`);
  if(q.sfx&&!Object.hasOwn(sfxList,q.sfx))warnings.push(`Escena #${idx+1} usa SFX desconocido: "${q.sfx}".`);
  if(q.ambience&&!Object.hasOwn(ambiences,q.ambience))warnings.push(`Escena #${idx+1} usa ambiente desconocido: "${q.ambience}".`);
  if(q.voiceStyle&&!Object.hasOwn(voiceStyles,q.voiceStyle))warnings.push(`Escena #${idx+1} usa voiceStyle desconocido: "${q.voiceStyle}".`);
  if(q.world&&!Object.hasOwn(worldArchetypes,q.world)&&!(Array.isArray(raw.worlds)&&raw.worlds.some(w=>w?.id===q.world))){
   warnings.push(`Escena #${idx+1} referencia escenario desconocido: "${q.world}".`);
  }
  if(Array.isArray(q.fx)){
   q.fx.forEach((f,fi)=>{if(!f?.type||!Object.hasOwn(fxTypes,f.type))warnings.push(`FX desconocido "${f?.type}" en escena #${idx+1} (#${fi+1}).`);});
  }
  if(q.screen&&!screenTypes.includes(q.screen.type))warnings.push('Pantalla desconocida en escena '+(idx+1));
  if(q.screen?.type==='videoCall'){
   const call=q.screen,p=call.participants;
   if(!Array.isArray(p)||p.length!==2)warnings.push('Videollamada requiere dos participantes en escena '+(idx+1));
   else{
    const values=p.map(x=>typeof x==='string'||typeof x==='number'?x:x?.actor);
    const ids=values.map(x=>resolveActorIndex(normChars,x));
    if(ids[0]>=0&&ids[0]===ids[1])warnings.push('Videollamada requiere participantes distintos en escena '+(idx+1));
    for(let k=0;k<2;k++)if(ids[k]<0&&(p[k]?.camera!==false||!p[k]?.name))warnings.push('Participante de videollamada sin actor válido en escena '+(idx+1)+' (#'+(k+1)+')');
   }
   if(call.state!==undefined&&!['ringing','connected','ended'].includes(call.state))warnings.push('Estado de videollamada desconocido en escena '+(idx+1));
  }
  if(q.actionMode&&!Object.hasOwn(actionModes,q.actionMode))warnings.push(`Acción dirigida desconocida "${q.actionMode}" en escena #${idx+1}.`);
  if(Object.hasOwn(actionModes,q.actionMode)&&q.actionMode!=='off'){
   if(normChars.filter((_,i)=>q.blocking?.[i]?.visible!==false&&!q.anchors?.[i]).length<2)warnings.push(`La acción dirigida necesita dos actores visibles y libres en escena #${idx+1}.`);
   if(q.combat?.length)warnings.push(`La acción dirigida reemplaza combat en escena #${idx+1}.`);
  }
  if(Array.isArray(q.combat)){
   q.combat.forEach((cb,ci)=>{
    if(!cb?.move||!Object.hasOwn(combatMoves,cb.move))warnings.push(`Movimiento de combate desconocido "${cb?.move}" en escena #${idx+1} (#${ci+1}).`);
    if(cb?.attacker!==undefined&&resolveActorIndex(normChars,cb.attacker)<0)warnings.push(`Atacante inexistente "${cb.attacker}" en combate de escena #${idx+1}.`);
    if(cb?.defender!==undefined&&resolveActorIndex(normChars,cb.defender)<0)warnings.push(`Defensor inexistente "${cb.defender}" en combate de escena #${idx+1}.`);
   });
  }
  if(Array.isArray(q.actions)){
   q.actions.forEach((a,ai)=>{if(a&&!Object.hasOwn(actions,a))warnings.push(`Acción desconocida "${a}" en escena #${idx+1}, actor ${ai}.`);});
  }
  if(Array.isArray(q.angles)){
   q.angles.forEach((an,ai)=>{if(an&&!Object.hasOwn(angles,an))warnings.push(`Ángulo desconocido "${an}" en escena #${idx+1}, actor ${ai}.`);});
  }
  if(Array.isArray(q.expressions)){
   q.expressions.forEach((ex,ai)=>{if(ex&&!Object.hasOwn(expressions,ex))warnings.push(`Expresión desconocida "${ex}" en escena #${idx+1}, actor ${ai}.`);});
  }
  if(Array.isArray(q.interactions)){
   q.interactions.forEach((it,ii)=>{
    if(!it?.type||!Object.hasOwn(interactionTypes,it.type)){
     warnings.push(`Interacción desconocida "${it?.type}" en escena #${idx+1} (#${ii+1}).`);
    }else if(['vehicleMove','boardVehicle','exitVehicle','vehicleLights'].includes(it.type)){
     const vid=it.vehicleId||it.objectId;
     if(vid&&!vehIds.has(vid))warnings.push(`Interacción en escena #${idx+1} referencia vehículo inexistente "${vid}".`);
    }else if(!['changeOutfit','ageCharacter','anchor','releaseAnchor'].includes(it.type)&&it.objectId){
     if(!objIds.has(it.objectId)){
      warnings.push(`Interacción en escena #${idx+1} referencia objeto inexistente "${it.objectId}".`);
     }else if(!canPerformAction(objTypesById.get(it.objectId),it.type)){
      warnings.push(`Acción incoherente "${it.type}" para el objeto "${it.objectId}" (tipo "${objTypesById.get(it.objectId)}") en escena #${idx+1}.`);
     }
     if(it.hand!==undefined&&!['left','right'].includes(it.hand)){
      warnings.push(`Mano inválida "${it.hand}" en interacción #${ii+1} de escena #${idx+1}.`);
     }
     const cid=it.containerId||it.container||it.in;
     if(cid&&(!objIds.has(cid)||!isContainerObject(objTypesById.get(cid)))){
      warnings.push(`Contenedor inválido "${cid}" en interacción #${ii+1} de escena #${idx+1}.`);
     }
    }
   });
  }
 }

 const cueIds=new Set(caps.map(q=>q?.id).filter(id=>typeof id==='string'&&id.trim()));
 if(Array.isArray(raw.events)){
  raw.events.forEach((ev,i)=>{
   if(!ev?.type||!Object.hasOwn(eventTypes,ev.type)){
    warnings.push(`Evento #${i+1} tiene tipo desconocido: "${ev?.type}".`);
   }else{
    const cueRef=typeof (ev.cue??ev.cueId)==='string'?(ev.cue??ev.cueId).trim():'';
    const afterCueRef=typeof ev.afterCue==='string'?ev.afterCue.trim():'';
    if(cueRef&&!cueIds.has(cueRef))warnings.push(`Evento #${i+1} referencia escena inexistente cue="${cueRef}".`);
    if(afterCueRef&&!cueIds.has(afterCueRef))warnings.push(`Evento #${i+1} referencia escena inexistente afterCue="${afterCueRef}".`);
    if(ev.type==='crowd'){
     if(ev.mode&&!Object.hasOwn(crowdModes,ev.mode))warnings.push(`Evento #${i+1} usa crowd mode desconocido: "${ev.mode}".`);
    }else if(ev.type==='audio'){
     if(ev.track&&!Object.hasOwn(audioTracks,ev.track))warnings.push(`Evento #${i+1} usa pista de audio desconocida: "${ev.track}".`);
     const snd=ev.sound||ev.sfx||ev.ambience;
     if(!snd)warnings.push(`Evento de audio #${i+1} requiere sound.`);
     else if(ev.track==='ambience'&&!Object.hasOwn(ambiences,snd))warnings.push(`Evento #${i+1} usa ambiente desconocido: "${snd}".`);
     else if(ev.track!=='ambience'&&!Object.hasOwn(sfxList,snd))warnings.push(`Evento #${i+1} usa sonido desconocido: "${snd}".`);
    }else if(['vehicleMove','boardVehicle','exitVehicle','vehicleLights'].includes(ev.type)){
     const vid=ev.vehicleId||ev.objectId;
     if(vid&&!vehIds.has(vid))warnings.push(`Evento #${i+1} referencia vehículo inexistente "${vid}".`);
    }else if(!['actorLayer','reaction','interrupt','silence','cameraCut','changeOutfit','ageCharacter','anchor','releaseAnchor'].includes(ev.type)&&ev.objectId){
     if(!objIds.has(ev.objectId)){
      warnings.push(`Evento #${i+1} referencia objeto inexistente "${ev.objectId}".`);
     }else if(!canPerformAction(objTypesById.get(ev.objectId),ev.type)){
      warnings.push(`Acción incoherente "${ev.type}" para el objeto "${ev.objectId}" (tipo "${objTypesById.get(ev.objectId)}") en evento #${i+1}.`);
     }
     if(ev.hand!==undefined&&!['left','right'].includes(ev.hand)){
      warnings.push(`Mano inválida "${ev.hand}" en evento #${i+1}.`);
     }
     const cid=ev.containerId||ev.container||ev.in;
     if(cid&&(!objIds.has(cid)||!isContainerObject(objTypesById.get(cid)))){
      warnings.push(`Contenedor inválido "${cid}" en evento #${i+1}.`);
     }
    }
   }
  });
 }

 return {ok:errors.length===0,schemaVersion:version,errors,warnings};
}
