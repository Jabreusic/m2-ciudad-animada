import {syncArt,withPrints} from './art.js';
import {isSitcomCoverage,resolveSitcomCoverage,plannedTravel,joinSitcomCoverage,resolveDialogueRail} from './sitcom-camera.js';
import {applyDialogueStaging,priorDialogueCue} from './dialogue-staging.js';
import {DialogueIKTrack} from './dialogue-ik-cache.js';
import {streetHeight,doorSwing,frontDoor} from './exteriores.js';
import {drawScreen} from './sitcom.js';
import {renderCallPortrait} from './video-call-portrait.js';
import {createActionStage,drawShots} from './action-stage.js';
import {evaluateRig} from './camera-rig.js';
import {chooseAutoShot,chooseConversationShot,resolveCinematicShot,computeSafeAutoFrame,clampInteriorCamera,lightingPresets} from './director.js';
import {createVehicleMesh,motorcycleMountWorld} from './vehicles.js';
import {interior} from './interiors.js';
import {neighborhood} from './neighborhood.js';
import {direction,wrapAngle,cameraTarget} from './story.js';
import {sampleContinuity} from './animation-lab/rig3d/continuity.js';
import {selectCartoonExposure,compatibleCartoonPose} from './animation-lab/rig3d/cartoon-timing.js';
import {evaluateInteractionTracks} from './animation-lab/rig3d/interaction-track.js';
import {applySocialContacts} from './animation-lab/rig3d/social-contact.js';
import {resolveEffectiveUnifiedRig,createUnifiedActorRenderer,wantsUnifiedRig} from './animation-lab/rig3d/unified-renderer.js';
import {sampleActorLight} from './animation-lab/rig3d/scene-lighting.js';
import {civilianGrips} from './animation-lab/rig3d/civilian-grip.js';
import {applyWeather,applyFilter,applyFx,applyBlur,applyTransition,drawIntertitle,drawSpeechBubble} from './vfx.js';
import {createWorld} from './world-builder.js';
import {renderCompositedFrame,syncCompositorWorld} from './compositor.js';
import {drawScreenHeaders,subtitleLayout,drawSubtitle,subtitleOpacity} from './screen-graphics.js';
import * as THREE from '../vendor/three.module.js';

// Test the actual camera-facing sprite quad, not the actor's root. Conservative
// margin keeps AA, partial limbs and near-plane intersections in the draw path.
export function isSpriteOutsideCamera(sprite,camera,margin=.10){
 const v=sprite.position.clone().applyMatrix4(camera.matrixWorldInverse);
 if(v.z>=-camera.near||v.z<=-camera.far)return false;
 const w=sprite.scale.x,h=sprite.scale.y,c=sprite.center;
 const bounds=[v.x-c.x*w,v.x+(1-c.x)*w,v.y-c.y*h,v.y+(1-c.y)*h];
 const a=new THREE.Vector3(bounds[0],bounds[2],v.z).applyMatrix4(camera.projectionMatrix);
 const b=new THREE.Vector3(bounds[1],bounds[3],v.z).applyMatrix4(camera.projectionMatrix);
 return Math.max(a.x,b.x)<-1-margin||Math.min(a.x,b.x)>1+margin||Math.max(a.y,b.y)<-1-margin||Math.min(a.y,b.y)>1+margin;
}
// The horizon matches the fog. Vertex colors darken the zenith without
// replacing the project's sky color or its animated lighting transitions.
function addSky(scene) {
 const geometry=new THREE.SphereGeometry(1,32,32);
 const positions=geometry.attributes.position,colors=[];
 for(let i=0;i<positions.count;i++){
  const height=Math.sqrt(Math.max(0,positions.getY(i)));
  colors.push(1-.66*height,1-.42*height,1-.13*height);
 }
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 const material=new THREE.MeshBasicMaterial({
  side:THREE.BackSide,vertexColors:true,fog:false,depthWrite:false
 });
 material.color=scene.background;
 const dome=new THREE.Mesh(geometry,material);
 dome.frustumCulled=false;
 dome.renderOrder=-1000;
 dome.onBeforeRender=(_renderer,_scene,camera)=>{
  dome.position.copy(camera.position);
  dome.scale.setScalar(camera.far*.95);
  dome.updateMatrixWorld();
 };
 scene.add(dome);
}
import {createCity} from './city.js';
import {createBarrio3D,BARRIO_SCALE} from './barrio-3d.js';
import {zones,nearestZone} from './zones.js';
import {evaluateCrowdEvent} from './timeline.js';
import {character,SPRITE_W,SPRITE_H} from './characters.js';
import {armClearance,slidingDoor} from './stage-solids.js';
import {getActorWorldScale} from './character-v3.js';
import {isHome} from './home-catalog.js';
import {homeModel} from './home-models.js';
import {buildExtendedPropModel} from './prop-models.js';
import {isFunctional3DProp,isFlexibleBagProp,buildFunctionalPropThreeMesh,updateFunctionalPropThreeMesh,getFunctionalPropSpec} from './functional-props-3d.js';
import {normalize} from './project.js';

const smooth=x=>x*x*(3-2*x);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,x)=>a+(b-a)*x;
const mix=(a,b,v)=>a.map((x,i)=>lerp(x,b[i],v));
const vec=a=>new THREE.Vector3(...a);

function resolveCrowdState(project,cue,scene,t,center){
 const ev=evaluateCrowdEvent(project,t);
 let mode=ev?.mode??cue?.crowdMode??'normal';
 const speed=ev?.speed??cue?.crowdSpeed??1;
 const density=ev?.density??cue?.crowdDensity??1;
 const rawFocus=ev?.focus??cue?.crowdFocus??'actors';
 const focusX=Number.isFinite(rawFocus)?rawFocus:center;
 const startT=ev?ev.start:(cue?.start??0);
 if(mode==='auto'){
  const visible=scene.actors.filter(a=>a.visible);
  const acts=new Set(visible.map(a=>a.action));
  const fxSet=new Set((cue?.fx??[]).map(f=>f.type));
  const sfx=cue?.sfx??'none';
  const light=cue?.light??'auto';
  if(scene.automatic?.boxes||acts.has('shoot')||acts.has('aim')||fxSet.has('explosion')||fxSet.has('fire')||fxSet.has('muzzleFlash')||fxSet.has('shockwave')||
   sfx==='gunshot'||sfx==='burst'||sfx==='explosion'||sfx==='siren'||sfx==='alarm'||sfx==='crowdPanic'||light==='emergency'||light==='horror'){
   mode='panic';
  }else if(scene.automatic||(cue?.combat?.length>0)||acts.has('punch')||acts.has('grapple')||acts.has('clash')||acts.has('combo')||
   acts.has('kick')||acts.has('uppercut')||acts.has('shove')||acts.has('argue')){
   mode=acts.has('clash')||acts.has('knockback')?'panic':'watch';
  }else if(acts.has('celebrate')||acts.has('laugh')||sfx==='applause'){
   mode='cheer';
  }else if(light==='off'||sfx==='thunder'||sfx==='crowdGasp'||acts.has('shock')||acts.has('fall')){
   mode='shock';
  }else if(acts.has('runRight')||acts.has('runLeft')||acts.has('dash')){
   mode='watch';
  }else{
   mode='normal';
  }
 }
 return {mode,speed,density,focusX,startT};
}

export class CityEngine {
 constructor(canvas,raw){
  this.canvas=canvas;this.ctx=canvas.getContext('2d');
  this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true, powerPreference:'high-performance'});
  this.renderer.setPixelRatio(1);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.NoToneMapping;
  this.camera=new THREE.PerspectiveCamera(48,1,.09,280);
  this.resize(540,960);this.setProject(raw);
 }
 resize(w,h){if(this.camera.aspect!==w/h)this.dialogueIKTracks=new Map();this.canvas.width=w;this.canvas.height=h;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 setProject(raw){
  this.dialogueIKTracks=new Map();
  const next=normalize(raw);
  const world=JSON.stringify([next.setting,next.place,next.seed,next.traffic,next.crowd,next.palette,next.duration]);
  if(this.scene&&this.world===world){
   this.config=next;
   if(this.actors.length===next.characters.length){
    this.actors.forEach((a,i)=>a.configure(next.characters[i]));
   }else{
    for(const a of this.actors){
     this.scene.remove(a.sprite,a.shadow);
     a.dispose();
     a.shadow.geometry.dispose();a.shadow.material.dispose();
    }
    this.actors=next.characters.map((p,i)=>character(p,i));
    for(const a of this.actors)this.scene.add(a.sprite,a.shadow);
   }
   return;
  }
  this.world=world;
  if(this.mapView&&this.config.seed!==next.seed){
   this.mapView.scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});
   this.mapView=null;
  }
  if(this.scene){this.scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms){if(m.map)m.map.dispose();m.dispose();}}});}
  this.config=next;this.scene=new THREE.Scene();this.sets=new Map();this.city=null;
  this.scene.background=new THREE.Color(this.config.palette.sky);
  addSky(this.scene);
  this.fog=new THREE.Fog(this.config.palette.sky,17,70);this.scene.fog=this.fog;

  this.hemi=new THREE.HemisphereLight('#d0e2f5','#6b5160',1.5);this.scene.add(this.hemi);
  this.key=new THREE.DirectionalLight('#ffe2a2',1.45);this.key.position.set(-9,11,8);this.scene.add(this.key);
  this.fill=new THREE.DirectionalLight('#8ebce9',.55);this.fill.position.set(10,5,-9);this.scene.add(this.fill);
  this.shopLight=new THREE.PointLight('#ffb85a',8,9,1.5);this.shopLight.position.set(-1.6,2.8,-2.4);this.scene.add(this.shopLight);
  this.lamp=new THREE.PointLight('#ffe5a8',0,6,1.3);this.scene.add(this.lamp);
  this.actors=this.config.characters.map((p,i)=>character(p,i));for(const a of this.actors){this.scene.add(a.sprite,a.shadow);}
  this.actionStage=createActionStage();this.scene.add(this.actionStage.group);
  this.propGroup=new THREE.Group();this.propMeshes=new Map();this.scene.add(this.propGroup);
  this.vehicleGroup=new THREE.Group();this.vehicleMeshes=new Map();this.scene.add(this.vehicleGroup);
  this.fxGroup=new THREE.Group();this.fxSprites=new Map();this.scene.add(this.fxGroup);
  this.flashGlow=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color:'#fff5bf',transparent:true,opacity:.68,depthWrite:false}));this.scene.add(this.flashGlow);
 }
 syncWorldFx(fxList,t,cue,visibleActors,centerX){
  const rendered3d=new Set();
  if(!this.fxGroup)return rendered3d;
  const activeKeys=new Set();
  const sceneStart=cue?.start??0, sceneEnd=cue?.end??(sceneStart+4);
  const minZ=visibleActors.length?Math.min(...visibleActors.map(a=>a.z)):0;
  (fxList??[]).forEach((fx,idx)=>{
   if(!fx)return;
   const is3d=(fx.type==='portal'&&fx.layer!=='front')||((fx.layer==='back'||fx.behind===true)&&(fx.type==='portal'||fx.type==='energy'));
   if(!is3d)return;
   const fStart=Number.isFinite(+fx.start)?+fx.start:sceneStart;
   const fEnd=Number.isFinite(+fx.end)?+fx.end:sceneEnd;
   if(t<fStart||t>fEnd)return;
   rendered3d.add(fx);
   const key='fx_'+idx;
   activeKeys.add(key);
   let entry=this.fxSprites.get(key);
   if(!entry){
    const cv=document.createElement('canvas');cv.width=256;cv.height=384;
    const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=false;
    const mat=new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,depthTest:true});
    const sprite=new THREE.Sprite(mat);
    this.fxGroup.add(sprite);
    entry={cv,ctx:cv.getContext('2d'),tex,sprite};
    this.fxSprites.set(key,entry);
   }
   const {cv,ctx,tex,sprite}=entry;
   ctx.clearRect(0,0,cv.width,cv.height);
   const col=typeof fx.color==='string'&&/^#[0-9a-f]{6}$/i.test(fx.color)?fx.color:null;
   const inten=Number.isFinite(+fx.intensity)?Math.max(.2,Math.min(2,+fx.intensity)):1;
   const sc=Number.isFinite(+fx.scale)?Math.max(.3,Math.min(2.5,+fx.scale)):1;
   ctx.save();
   ctx.translate(cv.width*.5,cv.height*.5);
   if(fx.type==='portal'){
    const rx=84, ry=138;
    const grad=ctx.createRadialGradient(0,0,rx*.12,0,0,ry);
    grad.addColorStop(0,'rgba(240,255,255,.92)');
    grad.addColorStop(.52,col||'rgba(128,96,255,.78)');
    grad.addColorStop(1,'rgba(20,10,60,0)');
    ctx.fillStyle=grad;ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#ffffff';ctx.lineWidth=4;
    for(let k=0;k<3;k++){
     ctx.beginPath();ctx.ellipse(0,0,rx*(.52+k*.2),ry*(.52+k*.2),0,t*4+k*2,t*4+k*2+3.6);ctx.stroke();
    }
   }else{
    const r=105*(.9+.1*Math.sin(t*12));
    const grad=ctx.createRadialGradient(0,0,r*.1,0,0,r);
    grad.addColorStop(0,'rgba(255,255,255,.78)');
    grad.addColorStop(.5,col||'rgba(140,90,255,.58)');
    grad.addColorStop(1,'rgba(40,10,120,0)');
    ctx.fillStyle=grad;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
   }
   ctx.restore();
   tex.needsUpdate=true;
   if(Array.isArray(fx.worldPos)){
    sprite.position.set(fx.worldPos[0],fx.worldPos[1],fx.worldPos[2]);
   }else{
    const fxX=Number.isFinite(+fx.x)?+fx.x:.5;
    const fxY=Number.isFinite(+fx.y)?+fx.y:.55;
    sprite.position.set(centerX+(fxX-.5)*5.8,clamp(1.75+(.55-fxY)*2.2,1.2,3.1),minZ-1.35);
   }
   const sW=(fx.type==='portal'?2.15:2.4)*sc*Math.min(1.4,inten);
   const sH=(fx.type==='portal'?3.25:2.4)*sc*Math.min(1.4,inten);
   sprite.scale.set(sW,sH,1);
   sprite.visible=true;
  });
  for(const [k,entry] of this.fxSprites){
   if(!activeKeys.has(k))entry.sprite.visible=false;
  }
  return rendered3d;
 }
 syncVehicles(vehicleState,set,t){
  if(!this.vehicleGroup)return;
  const activeIds=new Set();
  for(const v of vehicleState?.vehicles?.values()??[]){
   const inZone=v.zone<0||v.zone===set.place;
   const inSpace=v.space==='any'||v.space===set.space||(!set.inside&&v.space==='outside');
   if(!v.visible||!inZone||!inSpace)continue;
   activeIds.add(v.id);
   const key=v.id+'|'+v.type+'|'+v.color;
   let entry=this.vehicleMeshes.get(v.id);
   if(!entry||entry.key!==key){
    if(entry){this.vehicleGroup.remove(entry.mesh.group);entry.mesh.group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});}
    const mesh=createVehicleMesh(v);
    this.vehicleGroup.add(mesh.group);
    entry={key,mesh};
    this.vehicleMeshes.set(v.id,entry);
   }
   entry.mesh.update(v,t);
  }
  for(const [id,entry] of this.vehicleMeshes){
   if(!activeIds.has(id))entry.mesh.group.visible=false;
  }
 }
 syncWorldObjects(worldState,set,t,power,unifiedVisuals=null){
  if(!this.propGroup)return;
  const activeIds=new Set();
  for(const obj of worldState?.objects?.values()??[]){
   const inZone=obj.zone<0||obj.zone===set.place;
   const inSpace=obj.space==='any'||obj.space===set.space;
   const inWorld=!obj.world||obj.world===set.world||obj.world===set.customWorld?.id;
   const visual=unifiedVisuals?.get(obj.id);
   const parent=visual?.parent;
   if(parent&&((parent.world&&parent.world!==set.world&&parent.world!==set.customWorld?.id)||
    (parent.setting&&parent.setting!==set.setting)||(parent.zone>=0&&parent.zone!==set.place)||
    (parent.space!=='any'&&parent.space!==set.space)))continue;
   const visible=(!obj.setting||obj.setting===set.setting)&&(visual?visual.visible:(obj.owner<0&&obj.state!=='hidden'&&obj.state!=='stored'&&obj.state!=='consumed'))&&inZone&&inSpace&&inWorld;
   if(!visible)continue;
   activeIds.add(obj.id);
   const model=isHome(obj.type)&&obj.state!=='broken';
   const partsKey=obj.parts?obj.parts.length:'';
   const fillKey=isFlexibleBagProp(obj.type)?(obj.fill??'')+':'+(worldState.containedByObject?.get(obj.id)?.length??0):'';
   const key=[obj.id,obj.type,model?'model':obj.state,obj.color,obj.label,obj.powered?1:0,partsKey,obj.sprite?'sp':'',fillKey].join('|');
   let entry=this.propMeshes.get(obj.id);
   if(!entry||entry.key!==key){
    if(entry)this.removeProp(entry);
    const g=model?homeModel(obj.type,obj.color):new THREE.Group();
    if(!model){
    const mat=new THREE.MeshLambertMaterial({color:obj.color});
    if(obj.state==='broken'){
     for(let s=0;s<6;s++){
      const ang=s*1.05, r=.08+(s%3)*.06;
      const shard=new THREE.Mesh(new THREE.BoxGeometry(.09,.03,.07),mat);
      shard.position.set(Math.cos(ang)*r,.02,Math.sin(ang)*r);
      shard.rotation.set(.2*s,ang,.15*s);
      g.add(shard);
     }
    }else if(obj.sprite&&typeof document!=='undefined'){
     // Custom imported PNG/WebP sprite object (V3)
     const tex=new THREE.TextureLoader().load(obj.sprite);
     tex.colorSpace=THREE.SRGBColorSpace;
     const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,alphaTest:.05}));
     sp.scale.set(1.2,1.2,1);sp.position.y=.6;g.add(sp);
    }else if(obj.parts?.length){
     // Composite JSON geometry object (V3)
     for(const p of obj.parts){
      const pm=new THREE.MeshLambertMaterial({color:p.color});
      const geo=p.shape==='cylinder'?new THREE.CylinderGeometry(p.w*.5,p.w*.5,p.h,12)
       :p.shape==='cone'?new THREE.ConeGeometry(p.w*.5,p.h,10)
       :p.shape==='sphere'?new THREE.SphereGeometry(p.w*.5,12,10)
       :new THREE.BoxGeometry(p.w,p.h,p.d);
      const mesh=new THREE.Mesh(geo,pm);
      mesh.position.set(p.x,p.y,p.z);
      if(p.rotY)mesh.rotation.y=p.rotY;
      g.add(mesh);
     }
    }else if(obj.type==='door'){
     // Functional hinged door with frame, brass handle, smooth opening & optional room sign
     const frameMat=new THREE.MeshLambertMaterial({color:'#261e1c'});
     const leftJamb=new THREE.Mesh(new THREE.BoxGeometry(.12,2.24,.18),frameMat);leftJamb.position.set(-.58,1.12,0);g.add(leftJamb);
     const rightJamb=new THREE.Mesh(new THREE.BoxGeometry(.12,2.24,.18),frameMat);rightJamb.position.set(.58,1.12,0);g.add(rightJamb);
     const lintel=new THREE.Mesh(new THREE.BoxGeometry(1.28,.14,.2),frameMat);lintel.position.set(0,2.24,0);g.add(lintel);
     const pivot=new THREE.Group();pivot.position.set(-.52,0,0);
     const leaf=new THREE.Mesh(new THREE.BoxGeometry(1.04,2.14,.09),mat);leaf.position.set(.52,1.07,0);pivot.add(leaf);
     const knob=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),new THREE.MeshLambertMaterial({color:'#f2c94c'}));
     knob.position.set(.88,1.02,.07);pivot.add(knob);
     if(slidingDoor(obj)){
      pivot.position.z=-.15;
      g.userData.slidingPanel=pivot;
      const rail=new THREE.Mesh(new THREE.BoxGeometry(2.32,.07,.1),frameMat);
      rail.position.set(-.54,2.16,-.15);g.add(rail);
     }else g.userData.doorPivot=pivot;
     if(obj.world&&obj.z< -3.5&&set.inside){
      const opening=new THREE.Mesh(new THREE.BoxGeometry(1.04,2.14,.03),new THREE.MeshLambertMaterial({color:'#201d20'}));
      opening.position.set(0,1.07,-.26);g.add(opening);
     }
     g.add(pivot);
     if(!frontDoor(obj)&&obj.label&&obj.label!=='Puerta'&&typeof document!=='undefined'){
      const cv=document.createElement('canvas');cv.width=256;cv.height=64;
      const cx=cv.getContext('2d');
      cx.fillStyle='#1b1418';cx.fillRect(0,0,256,64);
      cx.strokeStyle='#f2c94c';cx.lineWidth=4;cx.strokeRect(4,4,248,56);
      cx.fillStyle='#fff4d6';cx.font='bold 24px Montserrat,Arial';cx.textAlign='center';cx.textBaseline='middle';
      cx.fillText(obj.label.slice(0,20),128,34);
      const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.18,.3),new THREE.MeshBasicMaterial({map:tex}));
      sign.position.set(0,2.48,.12);g.add(sign);
     }
    }else if(obj.type==='cigarBox'){
     // Hinged cigar box with visible cigars inside!
     const base=new THREE.Mesh(new THREE.BoxGeometry(.42,.12,.28),mat);base.position.y=.06;g.add(base);
     for(let cIdx=0;cIdx<4;cIdx++){
      const cig=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.22,8),new THREE.MeshLambertMaterial({color:'#6e3f22'}));
      cig.rotation.x=Math.PI/2;cig.position.set(-.12+cIdx*.08,.11,0);g.add(cig);
     }
     const lidPivot=new THREE.Group();lidPivot.position.set(0,.12,-.14);
     const lid=new THREE.Mesh(new THREE.BoxGeometry(.42,.03,.28),new THREE.MeshLambertMaterial({color:'#8c522e'}));
     lid.position.set(0,.015,.14);lidPivot.add(lid);
     lidPivot.rotation.x=(obj.opening??(obj.state==='open'?1:0))*-1.35;
     g.userData.lidPivot=lidPivot;
     g.add(lidPivot);
    }else if(obj.type==='cigarette'||obj.type==='cigar'){
     const isC=obj.type==='cigar';
     const body=new THREE.Mesh(new THREE.CylinderGeometry(isC?.022:.011,isC?.022:.011,isC?.24:.14,8),new THREE.MeshLambertMaterial({color:isC?'#6e3f22':'#f7f5f0'}));
     body.rotation.z=Math.PI/2;body.position.y=.03;g.add(body);
     if(obj.powered){
      const ember=new THREE.Mesh(new THREE.SphereGeometry(isC?.025:.014,8,6),new THREE.MeshBasicMaterial({color:'#ff591f'}));
      ember.position.set(isC?.13:.075,.03,0);g.add(ember);
     }
    }else if(obj.type==='lighter'){
     const bd=new THREE.Mesh(new THREE.BoxGeometry(.09,.16,.05),mat);bd.position.y=.08;g.add(bd);
     const cap=new THREE.Mesh(new THREE.BoxGeometry(.09,.05,.05),new THREE.MeshLambertMaterial({color:'#b8c4cf'}));cap.position.y=.185;g.add(cap);
     if(obj.powered){
      const fl=new THREE.Mesh(new THREE.ConeGeometry(.03,.09,6),new THREE.MeshBasicMaterial({color:'#ff9924'}));
      fl.position.y=.25;g.add(fl);
     }
    }else if(isFunctional3DProp(obj.type)){
     const containedCount=worldState.containedByObject?.get(obj.id)?.length??0;
     const fill=Number.isFinite(obj.fill)?obj.fill:(containedCount>0?clamp(.45+containedCount*.22,.45,1):undefined);
     const fm=buildFunctionalPropThreeMesh(obj,{mode:'resting',restFactor:visual?.restFactor??1,fill});
     if(fm){g.add(fm);Object.assign(g.userData,fm.userData);g.userData.lastRestFactor=visual?.restFactor??1;}
    }else if(obj.type==='glass'){
     const cup=new THREE.Mesh(new THREE.CylinderGeometry(.065,.05,.16,12),new THREE.MeshLambertMaterial({color:'#b8e6ff',transparent:true,opacity:.75}));
     cup.position.y=.08;g.add(cup);
    }else if(obj.type==='food'){
     const pl=new THREE.Mesh(new THREE.CylinderGeometry(.2,.16,.03,14),new THREE.MeshLambertMaterial({color:'#ffffff'}));pl.position.y=.015;g.add(pl);
     for(const [x,z,color] of [[-.05,0,'#db8135'],[.06,.03,'#59a455'],[.04,-.065,'#ffd880']]){
      const meal=new THREE.Mesh(new THREE.SphereGeometry(.059,10,6),new THREE.MeshLambertMaterial({color}));
      meal.position.set(x,.05,z);meal.scale.y=.68;g.add(meal);
     }
     const meal=new THREE.Mesh(new THREE.SphereGeometry(.11,10,8),mat);meal.scale.set(1,.5,1);meal.position.y=.06;g.add(meal);
    }else if(obj.type==='medicine'){
     const btl=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.16,10),new THREE.MeshLambertMaterial({color:'#f2f6fa'}));btl.position.y=.08;g.add(btl);
     const lid=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,.04,10),new THREE.MeshLambertMaterial({color:'#e04343'}));lid.position.y=.18;g.add(lid);
    }else if(obj.type==='toy'){
     const bd=new THREE.Mesh(new THREE.BoxGeometry(.18,.22,.14),mat);bd.position.y=.11;g.add(bd);
     const hd=new THREE.Mesh(new THREE.BoxGeometry(.16,.14,.14),new THREE.MeshLambertMaterial({color:'#42a5e0'}));hd.position.y=.29;g.add(hd);
    }else if(obj.type==='document'){
     const doc=new THREE.Mesh(new THREE.BoxGeometry(.24,.02,.32),new THREE.MeshLambertMaterial({color:'#fffdf5'}));doc.position.y=.01;g.add(doc);
    }else if(obj.type==='windowObj'){
     const frm=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.3,.12),new THREE.MeshLambertMaterial({color:'#593822'}));frm.position.y=1.6;g.add(frm);
     const gls=new THREE.Mesh(new THREE.BoxGeometry(1.22,1.12,.06),new THREE.MeshBasicMaterial({color:obj.state==='open'?'#a8dcff':'#7ab4d9'}));gls.position.y=1.6;g.add(gls);
    }else if(obj.type==='lock'){
     const bd=new THREE.Mesh(new THREE.BoxGeometry(.14,.16,.06),new THREE.MeshLambertMaterial({color:'#d4af37'}));bd.position.y=.08;g.add(bd);
     const sh=new THREE.Mesh(new THREE.TorusGeometry(.05,.014,6,12,Math.PI),new THREE.MeshLambertMaterial({color:'#b8c4cf'}));sh.position.y=obj.locked?.16:.21;g.add(sh);
    }else if(obj.type==='stairs'){
     for(let st=0;st<5;st++){
      const step=new THREE.Mesh(new THREE.BoxGeometry(1.4,.22,.32),mat);
      step.position.set(0,.11+st*.22,-st*.32);g.add(step);
     }
    }else if(obj.type==='elevator'){
     const frame=new THREE.Mesh(new THREE.BoxGeometry(1.8,2.4,.16),new THREE.MeshLambertMaterial({color:'#47525e'}));frame.position.y=1.2;g.add(frame);
     const sep=(obj.opening??(obj.state==='open'?1:0))*.46;
     const lDoor=new THREE.Mesh(new THREE.BoxGeometry(.78,2.2,.08),new THREE.MeshLambertMaterial({color:'#aeb8c2'}));lDoor.position.set(-.4-sep,1.1,.08);g.add(lDoor);
     const rDoor=new THREE.Mesh(new THREE.BoxGeometry(.78,2.2,.08),new THREE.MeshLambertMaterial({color:'#aeb8c2'}));rDoor.position.set(.4+sep,1.1,.08);g.add(rDoor);
     g.userData.elevDoors=[lDoor,rDoor];
    }else if(obj.type==='wardrobe'){
     const body=new THREE.Mesh(new THREE.BoxGeometry(1.2,2.1,.68),mat);body.position.y=1.05;g.add(body);
     const pivot=new THREE.Group();pivot.position.set(-.58,0,.35);
     const door=new THREE.Mesh(new THREE.BoxGeometry(1.16,2.0,.06),new THREE.MeshLambertMaterial({color:'#6b4428'}));door.position.set(.58,1.05,0);pivot.add(door);
     pivot.rotation.y=(obj.opening??(obj.state==='open'?1:0))*-1.35;
     g.userData.doorPivot=pivot;
     g.add(pivot);
    }else if(obj.type==='chair'){
     const seat=new THREE.Mesh(new THREE.BoxGeometry(.52,.07,.52),mat);seat.position.y=.48;g.add(seat);
     const back=new THREE.Mesh(new THREE.BoxGeometry(.52,.52,.07),mat);back.position.set(0,.76,-.22);g.add(back);
     for(const sx of [-.21,.21])for(const sz of [-.21,.21]){
      const leg=new THREE.Mesh(new THREE.BoxGeometry(.06,.48,.06),mat);leg.position.set(sx,.24,sz);g.add(leg);
     }
    }else if(obj.type==='box'){
     const b=new THREE.Mesh(new THREE.BoxGeometry(.48,.42,.48),mat);b.position.y=.21;g.add(b);
    }else if(obj.type==='gift'){
     const b=new THREE.Mesh(new THREE.BoxGeometry(.44,.4,.44),mat);b.position.y=.2;g.add(b);
     const ribMat=new THREE.MeshLambertMaterial({color:'#ffe45e'});
     const r1=new THREE.Mesh(new THREE.BoxGeometry(.46,.42,.08),ribMat);r1.position.y=.2;g.add(r1);
     const r2=new THREE.Mesh(new THREE.BoxGeometry(.08,.42,.46),ribMat);r2.position.y=.2;g.add(r2);
    }else if(obj.type==='chest'){
     const base=new THREE.Mesh(new THREE.BoxGeometry(.64,.36,.42),mat);base.position.y=.18;g.add(base);
     const lidPivot=new THREE.Group();lidPivot.position.set(0,.36,-.21);
     const lid=new THREE.Mesh(new THREE.BoxGeometry(.64,.16,.42),new THREE.MeshLambertMaterial({color:'#b57a3a'}));
     lid.position.set(0,.08,.21);lidPivot.add(lid);
     lidPivot.rotation.x=obj.state==='open'?-1.15:0;
     g.add(lidPivot);
    }else if(obj.type==='table'){
     const top=new THREE.Mesh(new THREE.BoxGeometry(1.1,.08,.68),mat);top.position.y=.72;g.add(top);
     for(const sx of [-.46,.46])for(const sz of [-.26,.26]){
      const leg=new THREE.Mesh(new THREE.BoxGeometry(.07,.72,.07),mat);leg.position.set(sx,.36,sz);g.add(leg);
     }
    }else if(obj.type==='ball'){
     const sp=new THREE.Mesh(new THREE.SphereGeometry(.13,20,16),mat);sp.position.y=.13;g.add(sp);
     for(const y of [-.048,.048]){
      const band=new THREE.Mesh(new THREE.TorusGeometry(.121,.007,6,32),new THREE.MeshLambertMaterial({color:'#ffe45e'}));
      band.rotation.x=Math.PI/2;band.position.y=y;sp.add(band);
     }
    }else if(obj.type==='balloon'){
     const st=new THREE.Mesh(new THREE.CylinderGeometry(.01,.01,.85,6),new THREE.MeshLambertMaterial({color:'#e8e8e8'}));st.position.y=.42;g.add(st);
     const bl=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),mat);bl.scale.set(1,1.2,1);bl.position.y=1.02;g.add(bl);
    }else if(obj.type==='cake'){
     const base=new THREE.Mesh(new THREE.CylinderGeometry(.24,.26,.22,16),mat);base.position.y=.11;g.add(base);
     const top=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.06,16),new THREE.MeshLambertMaterial({color:'#ff9ec4'}));top.position.y=.23;g.add(top);
     const candle=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,.12,8),new THREE.MeshLambertMaterial({color:'#66c7ff'}));candle.position.y=.31;g.add(candle);
    }else if(obj.type==='star'){
     const oct=new THREE.Mesh(new THREE.OctahedronGeometry(.22,0),new THREE.MeshLambertMaterial({color:obj.color||'#ffe45e',emissive:'#ffca42',emissiveIntensity:.35}));oct.position.y=.38;g.add(oct);
    }else if(obj.type==='book'){
     const bk=new THREE.Mesh(new THREE.BoxGeometry(.28,.06,.34),mat);bk.position.y=.03;g.add(bk);
    }else if(obj.type==='teddy'){
     const bd=new THREE.Mesh(new THREE.SphereGeometry(.16,12,10),mat);bd.position.y=.16;g.add(bd);
     const hd=new THREE.Mesh(new THREE.SphereGeometry(.13,12,10),mat);hd.position.y=.38;g.add(hd);
     for(const sx of [-.09,.09]){const ear=new THREE.Mesh(new THREE.SphereGeometry(.05,8,6),mat);ear.position.set(sx,.49,0);g.add(ear);}
    }else if(obj.type==='apple'){
     const ap=new THREE.Mesh(new THREE.SphereGeometry(.11,12,10),mat);ap.position.y=.11;g.add(ap);
    }else if(obj.type==='flower'){
     const st=new THREE.CylinderGeometry(.018,.018,.34,6);
     const stm=new THREE.Mesh(st,new THREE.MeshLambertMaterial({color:'#4caf50'}));stm.position.y=.17;g.add(stm);
     const fl=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),mat);fl.position.y=.36;g.add(fl);
    }else if(obj.type==='tombstone'){
     const base=new THREE.Mesh(new THREE.BoxGeometry(.68,.12,.26),new THREE.MeshLambertMaterial({color:'#565d66'}));base.position.y=.06;g.add(base);
     const slab=new THREE.Mesh(new THREE.BoxGeometry(.54,.82,.16),mat);slab.position.y=.52;g.add(slab);
     const top=new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.16,12),mat);top.rotation.x=Math.PI/2;top.position.y=.92;g.add(top);
    }else if(obj.type==='pumpkin'){
     const pk=new THREE.Mesh(new THREE.SphereGeometry(.26,14,10),new THREE.MeshLambertMaterial({color:obj.color||'#e87224',emissive:'#ff7b1c',emissiveIntensity:.28}));pk.scale.set(1.1,.85,1.1);pk.position.y=.22;g.add(pk);
     const st=new THREE.Mesh(new THREE.CylinderGeometry(.03,.04,.1,6),new THREE.MeshLambertMaterial({color:'#3c6b32'}));st.position.y=.46;g.add(st);
    }else if(obj.type==='cauldron'){
     const pot=new THREE.Mesh(new THREE.SphereGeometry(.34,14,10),new THREE.MeshLambertMaterial({color:'#262830'}));pot.scale.set(1,.82,1);pot.position.y=.28;g.add(pot);
     const brew=new THREE.Mesh(new THREE.CylinderGeometry(.26,.26,.04,14),new THREE.MeshLambertMaterial({color:'#42f578',emissive:'#26d95c',emissiveIntensity:.65}));brew.position.y=.5;g.add(brew);
    }else if(obj.type==='lantern'||obj.type==='candle'){
     const body=new THREE.Mesh(new THREE.CylinderGeometry(.09,.1,.26,10),mat);body.position.y=.13;g.add(body);
     const glow=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),new THREE.MeshLambertMaterial({color:'#ffe484',emissive:'#ffba42',emissiveIntensity:.9}));glow.position.y=.3;g.add(glow);
    }else if(obj.type==='skull'){
     const sk=new THREE.Mesh(new THREE.SphereGeometry(.14,12,10),new THREE.MeshLambertMaterial({color:'#ece7dc'}));sk.position.y=.14;g.add(sk);
    }else if(obj.type==='grimoire'){
     const bk=new THREE.Mesh(new THREE.BoxGeometry(.3,.08,.36),new THREE.MeshLambertMaterial({color:obj.color||'#382038'}));bk.position.y=.04;g.add(bk);
    }else if(obj.type==='barrel'){
     const cyl=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.84,16),new THREE.MeshLambertMaterial({color:obj.color||'#c93232'}));cyl.position.y=.42;g.add(cyl);
     const band=new THREE.Mesh(new THREE.CylinderGeometry(.29,.29,.12,16),new THREE.MeshLambertMaterial({color:'#ffd54f'}));band.position.y=.42;g.add(band);
    }else if(obj.type==='crate'){
     const cr=new THREE.Mesh(new THREE.BoxGeometry(.64,.52,.52),new THREE.MeshLambertMaterial({color:obj.color||'#4f5e44'}));cr.position.y=.26;g.add(cr);
    }else if(obj.type==='barricade'){
     const wall=new THREE.Mesh(new THREE.BoxGeometry(1.5,.72,.24),new THREE.MeshLambertMaterial({color:obj.color||'#545c66'}));wall.position.y=.36;g.add(wall);
     const stripe=new THREE.Mesh(new THREE.BoxGeometry(1.52,.1,.26),new THREE.MeshLambertMaterial({color:'#f4b942'}));stripe.position.y=.62;g.add(stripe);
    }else if(obj.type==='briefcase'||obj.type==='medkit'){
     const c=new THREE.Mesh(new THREE.BoxGeometry(.42,.3,.14),new THREE.MeshLambertMaterial({color:obj.type==='medkit'?'#f2f6fa':(obj.color||'#394452')}));c.position.y=.15;g.add(c);
     if(obj.type==='medkit'){
      const red=new THREE.MeshLambertMaterial({color:'#d94141'});
      const hBar=new THREE.Mesh(new THREE.BoxGeometry(.16,.045,.02),red);hBar.position.set(0,.15,.075);g.add(hBar);
      const vBar=new THREE.Mesh(new THREE.BoxGeometry(.045,.16,.02),red);vBar.position.set(0,.15,.075);g.add(vBar);
     }
    }else if(obj.type==='keys'){
     const gold=new THREE.MeshLambertMaterial({color:obj.color||'#f2c94c'});
     const ring=new THREE.Mesh(new THREE.TorusGeometry(.055,.012,8,14),new THREE.MeshLambertMaterial({color:'#cfd8e3'}));
     ring.rotation.x=Math.PI/2;ring.position.set(-.05,.02,0);g.add(ring);
     const k1=new THREE.Mesh(new THREE.BoxGeometry(.14,.02,.03),gold);k1.position.set(.05,.02,.015);k1.rotation.y=.22;g.add(k1);
     const k2=new THREE.Mesh(new THREE.BoxGeometry(.12,.02,.028),gold);k2.position.set(.04,.02,-.025);k2.rotation.y=-.34;g.add(k2);
    }else if(obj.type==='shield'){
     const sh=new THREE.Mesh(new THREE.BoxGeometry(.52,.98,.08),new THREE.MeshLambertMaterial({color:obj.color||'#2a3644'}));sh.position.y=.49;g.add(sh);
    }else if(obj.type==='suitcase'){
     const su=new THREE.Mesh(new THREE.BoxGeometry(.52,.38,.2),new THREE.MeshLambertMaterial({color:obj.color||'#8c5a3c'}));su.position.y=.19;g.add(su);
    }else if(obj.type==='vase'){
     const va=new THREE.Mesh(new THREE.CylinderGeometry(.1,.13,.34,12),new THREE.MeshLambertMaterial({color:obj.color||'#d8e4ec'}));va.position.y=.17;g.add(va);
     const fl=new THREE.Mesh(new THREE.SphereGeometry(.14,10,8),new THREE.MeshLambertMaterial({color:'#d92644'}));fl.position.y=.4;g.add(fl);
    }else if(obj.type==='bench'){
     const seat=new THREE.Mesh(new THREE.BoxGeometry(1.5,.07,.44),new THREE.MeshLambertMaterial({color:obj.color||'#8a5a3a'}));seat.position.y=.45;g.add(seat);
     const back=new THREE.Mesh(new THREE.BoxGeometry(1.5,.38,.06),new THREE.MeshLambertMaterial({color:obj.color||'#8a5a3a'}));back.position.set(0,.7,-.19);g.add(back);
     for(const sx of [-.64,.64]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.07,.45,.4),new THREE.MeshLambertMaterial({color:'#2a3038'}));leg.position.set(sx,.225,0);g.add(leg);}
    }else if(obj.type==='bed'){
     const frame=new THREE.Mesh(new THREE.BoxGeometry(2.2,.36,1.6),new THREE.MeshLambertMaterial({color:'#6e452e'}));frame.position.y=.18;g.add(frame);
     const mattr=new THREE.Mesh(new THREE.BoxGeometry(2.08,.24,1.5),new THREE.MeshLambertMaterial({color:'#f4eee0'}));mattr.position.y=.48;g.add(mattr);
     const blanket=new THREE.Mesh(new THREE.BoxGeometry(2.1,.14,.96),mat);blanket.position.set(0,.62,.24);g.add(blanket);
     const pillow=new THREE.Mesh(new THREE.BoxGeometry(.7,.16,.4),new THREE.MeshLambertMaterial({color:'#ffffff'}));pillow.position.set(0,.66,-.5);g.add(pillow);
    }else if(obj.type==='sofa'){
     const base=new THREE.Mesh(new THREE.BoxGeometry(2.5,.42,1.0),mat);base.position.y=.21;g.add(base);
     const back=new THREE.Mesh(new THREE.BoxGeometry(2.5,.52,.26),mat);back.position.set(0,.68,-.37);g.add(back);
     for(const sx of [-1.14,1.14]){const arm=new THREE.Mesh(new THREE.BoxGeometry(.22,.56,1.0),mat);arm.position.set(sx,.44,0);g.add(arm);}
    }else if(obj.type==='desk'||obj.type==='workbench'){
     const top=new THREE.Mesh(new THREE.BoxGeometry(1.8,.08,.9),mat);top.position.y=.76;g.add(top);
     for(const sx of [-.8,.8])for(const sz of [-.36,.36]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.08,.76,.08),new THREE.MeshLambertMaterial({color:'#38424d'}));leg.position.set(sx,.38,sz);g.add(leg);}
    }else if(obj.type==='counter'){
     const body=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.05,.78),mat);body.position.y=.525;g.add(body);
     const top=new THREE.Mesh(new THREE.BoxGeometry(2.5,.1,.88),new THREE.MeshLambertMaterial({color:'#f2e6cf'}));top.position.y=1.08;g.add(top);
    }else if(obj.type==='stool'){
     const top=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.08,12),mat);top.position.y=.56;g.add(top);
     const stem=new THREE.Mesh(new THREE.CylinderGeometry(.05,.08,.56,8),new THREE.MeshLambertMaterial({color:'#323b45'}));stem.position.y=.28;g.add(stem);
    }else if(obj.type==='wallet'||obj.type==='watchProp'||obj.type==='chainProp'||obj.type==='clothes'){
     const b=new THREE.Mesh(new THREE.BoxGeometry(.2,.06,.16),mat);b.position.y=.03;g.add(b);
    }else if(obj.type==='bottle'||obj.type==='cup'||obj.type==='wine'){
     const cyl=new THREE.Mesh(new THREE.CylinderGeometry(.065,.075,.24,10),mat);cyl.position.y=.12;g.add(cyl);
    }else if(obj.type==='phone'||obj.type==='money'||obj.type==='paper'||obj.type==='map'||obj.type==='clipboard'){
     const flat=new THREE.Mesh(new THREE.BoxGeometry(.22,.025,.14),mat);flat.position.y=.015;g.add(flat);
    }else if(obj.type==='laptop'){
     const base=new THREE.Mesh(new THREE.BoxGeometry(.36,.03,.26),mat);base.position.y=.015;g.add(base);
     const scr=new THREE.Mesh(new THREE.BoxGeometry(.36,.24,.025),new THREE.MeshLambertMaterial({color:'#2d3540'}));
     scr.position.set(0,.13,-.12);scr.rotation.x=-.18;g.add(scr);
     const glow=new THREE.Mesh(new THREE.BoxGeometry(.31,.19,.01),new THREE.MeshBasicMaterial({color:'#7ad7f0'}));
     glow.position.set(0,.13,-.105);glow.rotation.x=-.18;g.add(glow);
    }else if(obj.type==='cameraProp'){
     const bd=new THREE.Mesh(new THREE.BoxGeometry(.24,.16,.14),mat);bd.position.y=.08;g.add(bd);
     const lens=new THREE.Mesh(new THREE.CylinderGeometry(.055,.06,.1,12),new THREE.MeshLambertMaterial({color:'#222830'}));
     lens.rotation.x=Math.PI/2;lens.position.set(0,.08,.1);g.add(lens);
    }else if(obj.type==='plate'){
     const pl=new THREE.Mesh(new THREE.CylinderGeometry(.18,.15,.03,16),new THREE.MeshLambertMaterial({color:'#ffffff'}));
     pl.position.y=.015;g.add(pl);
    }else if(obj.type==='pan'){
     const panB=new THREE.Mesh(new THREE.CylinderGeometry(.17,.15,.06,14),new THREE.MeshLambertMaterial({color:'#2c323b'}));
     panB.position.y=.03;g.add(panB);
     const hdl=new THREE.Mesh(new THREE.BoxGeometry(.22,.03,.04),new THREE.MeshLambertMaterial({color:'#593824'}));
     hdl.position.set(.24,.05,0);g.add(hdl);
    }else if(obj.type==='broom'){
     const stick=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,1.15,8),new THREE.MeshLambertMaterial({color:'#b87c4b'}));
     stick.position.y=.72;g.add(stick);
     const head=new THREE.Mesh(new THREE.BoxGeometry(.26,.22,.08),new THREE.MeshLambertMaterial({color:'#e3b856'}));
     head.position.y=.11;g.add(head);
    }else if(obj.type==='wrench'){
     const bar=new THREE.Mesh(new THREE.BoxGeometry(.34,.03,.06),new THREE.MeshLambertMaterial({color:'#aeb8c2'}));
     bar.position.y=.02;g.add(bar);
    }else if(obj.type==='dumbbell'){
     const bar=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.34,8),new THREE.MeshLambertMaterial({color:'#b8c4cf'}));
     bar.rotation.z=Math.PI/2;bar.position.y=.09;g.add(bar);
     for(const sx of [-.14,.14]){
      const wt=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.07,12),new THREE.MeshLambertMaterial({color:'#262c34'}));
      wt.rotation.z=Math.PI/2;wt.position.set(sx,.09,0);g.add(wt);
     }
    }else if(obj.type==='trophy'){
     const base=new THREE.Mesh(new THREE.BoxGeometry(.16,.08,.16),new THREE.MeshLambertMaterial({color:'#593824'}));
     base.position.y=.04;g.add(base);
     const cup=new THREE.Mesh(new THREE.CylinderGeometry(.12,.06,.24,12),new THREE.MeshLambertMaterial({color:'#f2c94c'}));
     cup.position.y=.2;g.add(cup);
    }else if(obj.type==='headphones'){
     const arch=new THREE.Mesh(new THREE.TorusGeometry(.11,.02,8,16,Math.PI),mat);
     arch.position.y=.1;g.add(arch);
     for(const sx of [-.11,.11]){
      const pad=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.045,10),new THREE.MeshLambertMaterial({color:'#242930'}));
      pad.rotation.z=Math.PI/2;pad.position.set(sx,.08,0);g.add(pad);
     }
    }else{
     const ext=buildExtendedPropModel(obj,mat);
     if(ext){
      g.add(ext);
      Object.assign(g.userData,ext.userData);
     }else{
      const m=new THREE.Mesh(new THREE.BoxGeometry(.26,.22,.22),mat);m.position.y=.11;g.add(m);
     }
    }
    }
    this.propGroup.add(g);
    entry={key,mesh:g};
    this.propMeshes.set(obj.id,entry);
   }
   entry.mesh.visible=true;
   entry.mesh.position.set(visual?.x??obj.x,visual?.y??obj.y,visual?.z??obj.z);
   entry.mesh.scale.setScalar(obj.scale??1);
   entry.mesh.rotation.set(0,(obj.yaw??0)*Math.PI/180,0);if(visual?.quaternion)entry.mesh.quaternion.fromArray(visual.quaternion);
   if(model){
    const interlock=['washer','microwave'].includes(obj.type)&&obj.opening>0;
    entry.mesh.updateHome(t,power>.08&&obj.powered&&!interlock,obj.opening);
   }else{
    if(isFlexibleBagProp(obj.type)&&entry.mesh.userData.functionalPropMesh){
     const rf=visual?.restFactor??1;
     if(Math.abs((entry.mesh.userData.lastRestFactor??1)-rf)>.015){
      const containedCount=worldState.containedByObject?.get(obj.id)?.length??0;
      const fill=Number.isFinite(obj.fill)?obj.fill:(containedCount>0?clamp(.45+containedCount*.22,.45,1):undefined);
      updateFunctionalPropThreeMesh(entry.mesh,obj,{mode:rf<.5?'held':'resting',restFactor:rf,fill});
      entry.mesh.userData.lastRestFactor=rf;
     }
    }
    const op=obj.opening??(obj.state==='open'?1:0);
    if(entry.mesh.userData.doorPivot)entry.mesh.userData.doorPivot.rotation.y=doorSwing(obj,op);
    if(entry.mesh.userData.slidingPanel)entry.mesh.userData.slidingPanel.position.x=-.52-op*1.09;
    if(entry.mesh.userData.lidPivot)entry.mesh.userData.lidPivot.rotation.x=op*-1.35;
    if(entry.mesh.userData.bookPivot)entry.mesh.userData.bookPivot.rotation.z=op*2.1;
    if(entry.mesh.userData.drawerMesh)entry.mesh.userData.drawerMesh.position.z=op*.28;
    if(entry.mesh.userData.elevDoors){
     entry.mesh.userData.elevDoors[0].position.x=-.4-op*.46;
     entry.mesh.userData.elevDoors[1].position.x=.4+op*.46;
    }
   }
  }
  for(const [id,entry] of this.propMeshes){
   if(!worldState.objects.has(id)){this.removeProp(entry);this.propMeshes.delete(id)}
   else if(!activeIds.has(id))entry.mesh.visible=false;
  }
 }
 removeProp(entry){
  this.propGroup.remove(entry.mesh);
  entry.mesh.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();o.material?.dispose()});
 }
 activate(set){
  if(set.setting==='laia'&&!set.inside&&!set.world){
   const key='laia-barrio-3d';
   if(this.city&&this.city.group.name!==key)this.city.group.visible=false;
   if(!this.sets.has(key)){
    const built=createBarrio3D({...this.config,setting:'laia',place:set.place});
    built.group.name=key;this.sets.set(key,built);this.scene.add(built.group);
   }
   this.city=this.sets.get(key);this.city.group.visible=true;
   const anchor=this.city.resolveAnchor(set);
   this.city.setAnchor(anchor.mx,anchor.mz,anchor.heading);
   return;
  }
  const pt=set.customPoint?set.mapPoint.join(','):'';
  const key=[set.setting,set.place,set.space,set.world||'',pt].join('/');
  if(this.city?.group.name===key)return;
  if(this.city)this.city.group.visible=false;
  if(!this.sets.has(key)){
   const config={...this.config,setting:set.setting,place:set.place};
   if(set.setting==='laia')config.seed+=set.place*797+(set.customPoint?set.mapPoint[0]*31+set.mapPoint[1]*131:0);
   const built=set.world?createWorld(set.world,config,set.customWorld):set.inside?interior(set.place,set.space):createCity(config);
   built.group.name=key;this.sets.set(key,built);this.scene.add(built.group);
  }
  this.city=this.sets.get(key);this.city.group.visible=true;
 }
 ensureBarrio3D(){
  const key='laia-barrio-3d';
  if(!this.sets.has(key)){
   const built=createBarrio3D({...this.config,setting:'laia',place:this.config.place});
   built.group.name=key;this.sets.set(key,built);this.scene.add(built.group);
  }
  return this.sets.get(key);
 }
 getExploreAnchor(place=this.config.place,mapPoint=null,mapYaw=null){
  const b=this.ensureBarrio3D();
  if(Array.isArray(mapPoint)&&mapPoint.length===2){
   const a=b.resolveAnchor({place,mapPoint,mapYaw,customPoint:true});
   return {mx:a.mx,mz:a.mz,heading:a.heading,scale:BARRIO_SCALE};
  }
  const a=b.getZoneAnchor(place);
  return {mx:a.mx,mz:a.mz,heading:Number.isFinite(mapYaw)?mapYaw*Math.PI/180:a.heading,scale:BARRIO_SCALE};
 }
 renderExplore(cam){
  const b=this.ensureBarrio3D();
  if(this.city&&this.city!==b)this.city.group.visible=false;
  this.city=b;b.group.visible=true;b.setWorldMode();
  for(const a of this.actors){a.sprite.visible=false;a.shadow.visible=false;}
  this.actionStage.group.visible=false;
  if(this.propGroup)this.propGroup.visible=false;
  if(this.vehicleGroup)this.vehicleGroup.visible=false;
  this.flashGlow.visible=false;this.lamp.intensity=0;this.shopLight.intensity=0;
  this.key.color.set('#ffe5b0');this.hemi.intensity=1.55;this.key.intensity=1.42;this.fill.intensity=.52;
  this.scene.background.set(this.config.palette.sky);
  this.fog.color.copy(this.scene.background);this.fog.near=45;this.fog.far=235;
  this.camera.fov=56;this.camera.zoom=1;this.camera.near=.15;this.camera.far=320;
  this.camera.updateProjectionMatrix();
  this.camera.position.set(cam.x,cam.y,cam.z);
  this.camera.rotation.order='YXZ';
  this.camera.rotation.set(cam.pitch,cam.yaw,0);
  this.camera.userData.sightTargets=null;
  b.update(cam.time||0,1,this.camera,null,true);
  this.renderer.render(this.scene,this.camera);
  this.ctx.drawImage(this.renderer.domElement,0,0,this.canvas.width,this.canvas.height);
  if(this.propGroup)this.propGroup.visible=true;
  if(this.vehicleGroup)this.vehicleGroup.visible=true;
  // Minimal explorer HUD
  const g=this.ctx,w=this.canvas.width,h=this.canvas.height,s=Math.min(w,h)/1080;
  const mx=Math.round(cam.x/BARRIO_SCALE), mz=Math.round(cam.z/BARRIO_SCALE);
  const nearIdx=nearestZone(mx,mz), nearName=zones[nearIdx]?.short??'Barrio';
  g.save();
  g.fillStyle='rgba(8,18,28,.78)';
  g.beginPath();g.roundRect(24*s,24*s,460*s,86*s,14*s);g.fill();
  g.font='700 '+Math.round(22*s)+'px Montserrat,Arial';g.fillStyle='#ffdc86';
  g.textBaseline='top';g.fillText('🧭 EXPLORANDO BARRIO 3D',42*s,38*s);
  g.font='400 '+Math.round(19*s)+'px Montserrat,Arial';g.fillStyle='#dff7ef';
  g.fillText('Cerca de: '+nearName+'  •  ('+mx+', '+mz+')  •  Alt '+cam.y.toFixed(1)+'m',42*s,70*s);
  // Subtle center crosshair
  g.strokeStyle='rgba(255,220,134,.55)';g.lineWidth=2*s;
  g.beginPath();g.moveTo(w/2-12*s,h/2);g.lineTo(w/2+12*s,h/2);g.moveTo(w/2,h/2-12*s);g.lineTo(w/2,h/2+12*s);g.stroke();
  g.restore();
 }
 setImage(index,img){this.actors[index]?.setImage(img)}
 setMouthSampler(fn){if(this.mouthSampler!==fn)this.dialogueIKTracks=new Map();this.mouthSampler=fn}
 renderAt(time){
  const tracks=this.config.metadata?.m2Compositor;
  if(!tracks){
   const r=this.renderBaseAt(time);
   this.screenGraphicsReport=this.frameOverlay?.report??null;
   return r;
  }
  return this.screenGraphicsReport=renderCompositedFrame(this.ctx,Math.max(0,Math.min(this.config.duration,time)),this.config.duration,tracks,t=>{
   this.renderBaseAt(t,true);
   return this.frameOverlay;
  });
 }
 prepareDialogueIK(t){
  const c=this.config,opt=c.metadata?.m2DialogueStaging;
  if(opt?.enabled!==true||opt.ikContinuity===false||c.metadata?.m2UnifiedRig?.cartoonTiming==='expressive')return null;
  const q=direction(c,t,false,false),cue=q.cue;
  if(!cue)return null;
  const cam=resolveDialogueRail({raw:cue.camera,pick:'duo',scene:q,characters:c.characters,aspect:this.camera.aspect,cue,time:t,project:c});
  if(!cam?.rail)return null;
  const {first,last}=cam.rail,key=first+':'+last+':'+this.camera.aspect;
  this.dialogueIKTracks??=new Map();
  if(!this.dialogueIKTracks.has(key))this.dialogueIKTracks.set(key,new DialogueIKTrack(c.captions[first].start,c.captions[last].end));
  const track=this.dialogueIKTracks.get(key);
  try{return track.ensure(t,(at,ctx)=>{this._dialogueIKWarmup=ctx;this.renderBaseAt(at,true);});}
  finally{this._dialogueIKWarmup=null;}
 }
 renderBaseAt(time,deferSubtitle=false){
  const c=this.config,t=clamp(time,0,c.duration),u=t/c.duration*15, camT=clamp(7.5+(u-7.5)*c.cameraSpeed,0,15);
  const ikCtx=this._dialogueIKWarmup??this.prepareDialogueIK(t),ikWarm=!!this._dialogueIKWarmup,ikStates=[];
  // Four deterministic camera movements: establishing pan, dolly, impact shake,
  // and orbit. Position and look targets are independent keyframes.
  const shots=[
   {t:0,p:[10,5.9,13.2],look:[-.3,1.9,-2]},
   {t:3.3,p:[6.7,3.7,10.8],look:[.15,1.45,-.6]},
   {t:6.1,p:[2.2,2.8,7.2],look:[-.12,1.45,-.3]},
   {t:9.6,p:[-1.4,2.65,7.0],look:[-.15,1.45,0]},
   {t:12,p:[-3.6,2.85,7.0],look:[.4,1.35,-.1]},
   {t:15,p:[-6.1,3.65,8.8],look:[.0,1.65,-.8]}
  ];
  let i=0;while(i<shots.length-2&&camT>shots[i+1].t)i++;
  const a=shots[i],b=shots[i+1],v=smooth(clamp((camT-a.t)/(b.t-a.t),0,1));let pos=mix(a.p,b.p,v),look=mix(a.look,b.look,v);
  // Portrait expands the vertical FOV a little to retain both actors.
  this.camera.near=.09;
  const portrait=this.camera.aspect<1;this.camera.fov=portrait?51:44;this.camera.updateProjectionMatrix();
  const scene=this.sceneState=sampleContinuity(c,direction(c,t),t,at=>direction(c,at,false,false));
  const configuredRig=resolveEffectiveUnifiedRig(c.metadata?.m2UnifiedRig);
  const effectiveUnifiedRig=configuredRig?.visualVersion==='cartoon9'?{...configuredRig,visualQuality:this.cartoon9PreviewDuringPlayback?'preview':'full'}:configuredRig;
  const {cue,set}=scene;scene.socialContactReports=applySocialContacts(c,scene,t,configuredRig);
  const unifiedInteractions=scene.unifiedInteractions=evaluateInteractionTracks(c,scene,t);
  const rawAnimT=cue&&cue.timeScale!==1?cue.start+(t-cue.start)*cue.timeScale:t;
  const animT=scene.hitstop&&Number.isFinite(scene.hitstopT)?scene.hitstopT:rawAnimT;
  const explicit=!!scene.automatic||!!set.world||set.inside||cue?.zone>=0||cue?.blocking.some(a=>a.manual||!a.visible);
  const narCam=scene.narrative?.cameraCut?.camera||(scene.narrative?.interrupt?.camera)||(scene.narrative?.silence?.camera)||'';
  let narTarget=scene.narrative?.cameraCut?.actor>=0?scene.narrative.cameraCut.actor:(scene.narrative?.interrupt?.actor>=0?scene.narrative.interrupt.actor:(scene.narrative?.silence?.target>=0?scene.narrative.silence.target:-1));
  const rawShot=narCam||cue?.camera||'auto';
  let shot=rawShot;
  if(rawShot==='sitcom'){
   const pick=chooseConversationShot({project:c,cue,scene,t,characters:c.characters});
   shot=pick.shot;
   if(narTarget<0&&pick.targetActor>=0)narTarget=pick.targetActor;
  }else if(rawShot==='director'){
   shot=chooseAutoShot(cue,scene,c.characters);
  }
  const visibleActors=scene.actors.filter(a=>a.visible);
  const xs=visibleActors.map(a=>a.x);
  const minX=xs.length?Math.min(...xs):0, maxX=xs.length?Math.max(...xs):0;
  const center=xs.length?(minX+maxX)/2:0;
  const progress=cue?clamp((t-cue.start)/(cue.end-cue.start),0,1):0;
  const tween=smooth(progress);
  const fadeTime=cue?Math.min(cue.fade,(cue.end-cue.start)*.45):0;
  const fade=fadeTime?Math.min(1,progress*(cue.end-cue.start)/fadeTime,(1-progress)*(cue.end-cue.start)/fadeTime):1;
  this.opacity=fade;
  const intro=!explicit&&c.setting==='laia'&&c.demo&&shot==='auto'&&u<2.45;
  if(intro||shot==='map'||shot==='fly'){
   this.mapView??=neighborhood(c.seed);
   const progress=intro?u/2.45:scene.cue?(t-scene.cue.start)/(scene.cue.end-scene.cue.start):0;
   this.mapView.render(this.renderer,this.ctx,t,intro||shot==='fly',smooth(progress),c.labels,set.place,set.customPoint?set.mapPoint:null);
   this.overlay(t,1,true,deferSubtitle);this.fade();
   return;
  }
  this.activate(set);
  this.actionStage.update(scene.automatic);
  const gap=xs.length>1?maxX-minX:0;
  const radius=Math.max(portrait?8.5:5.4,(gap+2)/(this.camera.aspect*2*Math.tan(this.camera.fov*Math.PI/360)));
  const closeIdx=shot==='speaker'?(narTarget>=0&&narTarget<c.characters.length?narTarget:(scene.activeSpeaker>=0&&scene.activeSpeaker<c.characters.length?scene.activeSpeaker:0)):cameraTarget(shot,c.characters.length);
  const byX=[...visibleActors].sort((a,b)=>a.x-b.x);
  const baseFov=portrait?51:44;
  const cineCue=scene.narrative?.cameraCut?.focusObject?{...cue,focusObject:scene.narrative.cameraCut.focusObject}:cue;
  const cine=resolveCinematicShot({shot,cue:cineCue,scene,characters:c.characters,portrait,radius,center,byX,visibleActors,baseFov,tween,targetActor:narTarget});
  let extraRoll=shot==='dutch'?.19:0;
  if(cine){
   pos=cine.pos;look=cine.look;extraRoll=cine.roll;
   this.camera.fov=cine.fov;this.camera.updateProjectionMatrix();
  }else if(closeIdx>=0){
   const k=closeIdx, actor=scene.actors[k],scale=getActorWorldScale(c.characters[k]);
   const poseDrop=actor.action==='sit'?.3:actor.action==='crouch'?.25:actor.action==='lie'||actor.action==='faint'?.75:actor.action==='fall'?.18:0;
   look=[actor.x, .15+scale*(1.97-poseDrop)+actor.jump,actor.z];
   pos=[actor.x+(k%2?-.49:.49),look[1]+.15,look[2]+scale*(portrait?3.45:2.54)];
  }else if(shot==='otsLeft'||shot==='otsRight'){
   const leftA=byX[0]??scene.actors[0], rightA=byX.at(-1)??scene.actors[0];
   const from=shot==='otsLeft'?leftA:rightA, to=shot==='otsLeft'?rightA:leftA;
   const dir=Math.sign(to.x-from.x)||(shot==='otsLeft'?1:-1);
   look=[to.x,1.72+to.jump,to.z];
   pos=[from.x-dir*(portrait?1.65:1.35),2.14,from.z+(portrait?1.75:1.35)];
  }else if(shot==='back'){
   const baseFov=portrait?64:58;
   this.camera.fov=clamp(baseFov+Math.max(0,gap-2.6)*4.5,baseFov,78);
   this.camera.updateProjectionMatrix();
   look=[center,1.42,1.2];
   pos=[center,2.15,-2.72];
  }else if(shot==='left'||shot==='right'){
   const side=shot==='left'?-1:1;
   look=[center,1.55,-.31];
   pos=[center+side*Math.max(4.6,radius*.92),2.05,.95];
  }else if(shot==='diagLeft'||shot==='diagRight'){
   const side=shot==='diagLeft'?-1:1;
   look=[center,1.58,-.31];
   pos=[center+side*radius*.72,2.08,radius*.76];
  }else if(shot==='establishing'){
   look=[center,1.85,-.6];
   pos=[center,3.6,radius*1.95];
  }else if(shot==='medium'){
   look=[center,1.82,-.31];
   pos=[center,1.95,Math.max(portrait?5.8:3.85,radius*.74)];
  }else if(shot==='bird'){
   look=[center,1.15,-.31];
   pos=[center,Math.max(8.2,radius*1.45),Math.max(2.6,radius*.42)];
  }else if(shot==='worm'){
   look=[center,2.15,-.31];
   pos=[center,.38,Math.max(portrait?5.6:3.9,radius*.78)];
  }else if(shot==='dutch'){
   look=[center,1.65,-.31];
   pos=[center+radius*.22,1.95,radius*.92];
  }else if(explicit||shot!=='auto'||!c.demo||gap>3.45||Math.abs(center)>2.4){
   look=[center,1.57,-.31];
   pos=[center,shot==='high'?5.8:shot==='low'?.61:2.24,radius*(shot==='wide'?1.48:1)];
  }
  if(set.inside&&closeIdx<0&&!['reaction','handDetail','faceDetail'].includes(shot)&&shot!=='otsLeft'&&shot!=='otsRight'&&shot!=='ecu'&&shot!=='detail'&&shot!=='pov'&&shot!=='security'&&shot!=='aerialOrbit'&&shot!=='aerialSweep'&&shot!=='aerialTop'){
   if(shot==='back'){
    const depth=portrait?Math.max(7.8,radius):Math.max(5,radius);
    pos=[center,1.78,-depth];look=[center,1.56,0];
    // The interior swaps its back wall for the street-facing wall.
   }
   else if(shot==='left'||shot==='right'){
    pos=[center+(shot==='left'?-1:1)*3.65,2.18,4.35];look=[center,1.49,-.28];
   }else if(shot==='bird'){
    pos=[center,5.4,3.4];look=[center,1.3,-.3];
   }else{
    pos[2]=Math.max(pos[2],portrait?8.9:5.72);
    if(shot==='wide'||shot==='establishing'||shot==='extremeWide')pos[2]=Math.max(pos[2],portrait?10.5:8.15);
   }
  }
  if(shot==='free'){
   const view=evaluateRig(cue.rig,scene.actors,tween);
   pos=view.pos;look=view.look;extraRoll=view.roll;
   this.camera.fov=view.fov;this.camera.zoom=1;this.camera.updateProjectionMatrix();
  }else if(cue){
   let scale=1/cue.zoom;
   if(cue.move==='push')scale*=1.17-.32*tween;
   if(cue.move==='pull')scale*=.85+.32*tween;
   if(cue.move==='dollyZoom'){
    // Classic Vertigo effect: pull back while narrowing FOV (keeping subject size constant).
    const dzScale=lerp(.72,1.42,tween);
    const ox=pos[0]-look[0], oy=pos[1]-look[1], oz=pos[2]-look[2];
    pos=[look[0]+ox*dzScale,look[1]+oy*dzScale,look[2]+oz*dzScale];
    const startFov=this.camera.fov;
    this.camera.fov=clamp(2*Math.atan(Math.tan(startFov*Math.PI/360)/dzScale)*180/Math.PI,20,82);
   }
   if(cue.move==='tracking'){
    const mover=visibleActors.find(a=>a.running||a.walking)||visibleActors[0];
    if(mover){pos[0]=mover.x;look[0]=mover.x;}
   }
   if(cue.move==='pan'||(cue.move==='orbit'&&shot==='back'))pos[0]+=(tween-.5)*2.9;
   if(cue.move==='panLeft'){pos[0]-=(tween-.5)*3;look[0]-=(tween-.5)*1.4;}
   if(cue.move==='panRight'){pos[0]+=(tween-.5)*3;look[0]+=(tween-.5)*1.4;}
   if(cue.move==='craneUp')pos[1]+=(tween-.5)*2.8;
   if(cue.move==='craneDown')pos[1]=Math.max(.38,pos[1]-(tween-.5)*2.8);
   if((cue.move==='orbit'||cue.move==='orbitRev')&&shot!=='back'){
    const dir=cue.move==='orbitRev'?-1:1;
    const dx=pos[0]-look[0],dz=pos[2]-look[2],angle=dir*(tween-.5)*.98;
    pos[0]=look[0]+dx*Math.cos(angle)+dz*Math.sin(angle);
    pos[2]=look[2]+dz*Math.cos(angle)-dx*Math.sin(angle);
   }
   // New cinematic controls also work with standard (non-studio) lenses.
   // In studio coverage the final safe camera path is selected below.
   if(['smart','truckLeft','truckRight','craneLeft','craneRight'].includes(cue.move)&&!isSitcomCoverage(rawShot,set.inside)){
    const u=progress*progress*progress*(10+progress*(-15+6*progress)),duration=cue.end-cue.start;
    const a=clamp((duration-.55)/2.1,0,1),ox=pos[0]-look[0],oz=pos[2]-look[2],rad=Math.hypot(ox,oz)||1;
    const moving=plannedTravel(cue,scene.actors.map((v,i)=>v.visible?i:-1).filter(i=>i>=0),c);
    const close=shot==='speaker'||shot==='reaction'||shot==='ecu'||closeIdx>=0;
    const explicit=cue.move!=='smart';
    const strength=a*(explicit?1:.62);
    if(!explicit&&(close||cue.text?.trim())&&!moving){
     const d=1+.16*strength*(1-u);
     pos=pos.map((v,i)=>look[i]+(v-look[i])*d);
    }else if(explicit||moving||(!cue.text?.trim()&&['establishing','wide','medium','duo'].includes(shot))){
     const dir=cue.move.endsWith('Left')?-1:1,delta=dir*(u-.5)*Math.min(1.35,rad*.16)*2*strength*(portrait?.70:1);
     pos[0]+=oz/rad*delta;pos[2]-=ox/rad*delta;
     if(cue.move.startsWith('crane')||cue.move==='smart'&&!moving)pos[1]+=u*Math.min(.72,rad*.14)*strength;
    }
   }
   if(cue.move==='handheld'){
    pos[0]+=.08*Math.sin(t*2.7)+.04*Math.cos(t*6.1);
    pos[1]+=.06*Math.sin(t*3.4+1);
    extraRoll+=.014*Math.sin(t*2.1);
   }
   if(cue.camYaw||cue.camPitch){
    const ox=pos[0]-look[0],oy=pos[1]-look[1],oz=pos[2]-look[2];
    const dist=Math.hypot(ox,oy,oz)||1;
    const baseYaw=Math.atan2(ox,oz)+(cue.camYaw||0)*Math.PI/180;
    const basePitch=clamp(Math.asin(clamp(oy/dist,-1,1))+(cue.camPitch||0)*Math.PI/180,-.35,1.32);
    const h=dist*Math.cos(basePitch);
    pos=[look[0]+h*Math.sin(baseYaw),Math.max(.32,look[1]+dist*Math.sin(basePitch)),look[2]+h*Math.cos(baseYaw)];
   }
   extraRoll+=(cue.camRoll||0)*Math.PI/180;
   this.camera.zoom=1/scale;this.camera.updateProjectionMatrix();
  }else{this.camera.zoom=1;this.camera.updateProjectionMatrix()}
  const light=cue?.light??'auto';
  const scripted=c.demo&&light==='auto';
  const until=scripted?t-c.powerCut:-2, demoShock=until>=0&&until<.8?Math.exp(-until*6)*c.shake:0;
  const sceneShock=(cue?.sceneShake??0)*.28;
  const actionShock=(scene.hitstop?.12:0)+(scene.automatic?.shake||0)+(visibleActors.some(a=>a.action==='shoot')?.055:visibleActors.some(a=>a.action==='grapple'||a.action==='clash')?.04:0);
  const shock=demoShock+sceneShock+actionShock;
  pos[0]+=shock*Math.sin(t*34);pos[1]+=shock*.35*Math.cos(t*43);
  if(set.inside)pos=clampInteriorCamera(pos,shot);
  this.camera.position.set(...pos);this.camera.lookAt(vec(look));this.camera.rotateZ(extraRoll+shock*.035*Math.sin(t*43));
  if(shot==='free'&&cue.rig.fit&&visibleActors.length){
   // Find the smallest retreat along the optical axis that fits each sprite.
   // Screen-aligned bounding boxes stay valid when changing the lens or roll.
   const axis=this.camera.getWorldDirection(new THREE.Vector3());
   const inverse=this.camera.quaternion.clone().invert();
   const sy=Math.tan(this.camera.fov*Math.PI/360)*.88,sx=sy*this.camera.aspect;
   let retreat=0;
   scene.actors.forEach((actor,k)=>{
    if(!actor.visible)return;
    const v=new THREE.Vector3(actor.x,.15+(actor.y??0)+actor.jump,actor.z).sub(this.camera.position).applyQuaternion(inverse);
    const h=2.79*c.characters[k].size;
    retreat=Math.max(retreat,v.z+Math.max((Math.abs(v.x)+.23*h)/sx,Math.max(Math.abs(v.y),Math.abs(v.y+h))/sy));
   });
   this.camera.position.addScaledVector(axis,-retreat);
  }else if(cue?.autoFrame!==false&&visibleActors.length){
   // Smart auto-framing to prevent cropped heads, hands, or feet (especially in 9:16)
   const retreat=computeSafeAutoFrame({
    camera:this.camera,actors:scene.actors,characters:c.characters,
    vehicles:scene.vehicleState?.vehicles,shot,frameMode:cue?.frameMode||'auto',portrait,THREE
   });
   if(retreat>.02){
    const axis=this.camera.getWorldDirection(new THREE.Vector3());
    this.camera.position.addScaledVector(axis,-retreat);
    if(set.inside){
     const cl=clampInteriorCamera([this.camera.position.x,this.camera.position.y,this.camera.position.z],shot);
     this.camera.position.set(...cl);
    }
   }
  }
  const stagingPrev=priorDialogueCue(c,scene,t);
  const stagingPrior=stagingPrev?direction(c,Math.max(0,stagingPrev.end-1e-6),false,false):null;
  // Explicit sitcom lenses, and the existing automatic sitcom mode for
  // interiors, use the final studio framing instead of the generic retreat.
  if(isSitcomCoverage(rawShot,set.inside)){
   let studio=resolveDialogueRail({raw:rawShot,pick:shot,scene,characters:c.characters,aspect:this.camera.aspect,cue:cineCue,time:t,project:c})??resolveSitcomCoverage({raw:rawShot,pick:shot,scene,characters:c.characters,targetActor:narTarget,aspect:this.camera.aspect,cue:cineCue,time:t,project:c});
   if(studio&&!studio.rail&&stagingPrior&&stagingPrev.camera===rawShot&&!narCam&&["sitcomMaster","sitcomTwo","sitcomThree"].includes(rawShot)){
    const previous=resolveSitcomCoverage({raw:rawShot,pick:shot,scene:stagingPrior,characters:c.characters,aspect:this.camera.aspect,cue:stagingPrev,time:stagingPrev.end-1e-6,project:c});
    studio=joinSitcomCoverage(previous,studio,scene,c.characters,this.camera.aspect,t-cue.start);
   }
   if(studio){
    this.camera.position.set(...studio.pos);this.camera.lookAt(vec(studio.look));this.camera.fov=studio.fov;this.camera.zoom=1;this.camera.updateProjectionMatrix();
    scene.sitcomCamera=studio;
   }
  }
  let power=!scripted||t<c.powerCut?1:0.03;
  if(scripted&&t>=c.powerCut-.37&&t<c.powerCut)power=.2+.8*(Math.sin(t*127)>0?1:0);
  const second=scene.actors[1];
  const flash=scripted&&t>=c.lightReturn&&!!second?.visible;
  if(light!=='auto'){
   const pA=lightingPresets[light]??lightingPresets.day;
   const lightTo=cue?.lightTo&&cue.lightTo!=='auto'?cue.lightTo:light;
   const pB=lightingPresets[lightTo]??pA;
   const mixU=lightTo!==light?tween:0;
   power=lerp(pA.power,pB.power,mixU);
   const pulse=light==='emergency'||lightTo==='emergency'?.55+.45*Math.sin(t*8):light==='horror'?.9+.1*Math.sin(t*17):1;
   this.key.color.set(pA.key).lerp(new THREE.Color(pB.key),mixU);
   this.hemi.intensity=lerp(pA.hemiInt,pB.hemiInt,mixU);
   this.key.intensity=lerp(pA.keyInt,pB.keyInt,mixU)*pulse;
   this.fill.intensity=lerp(pA.fillInt,pB.fillInt,mixU);
   this.scene.background.set(pA.sky).lerp(new THREE.Color(pB.sky),mixU);
   this.fog.near=lerp(pA.fogNear,pB.fogNear,mixU);
   this.fog.far=lerp(pA.fogFar,pB.fogFar,mixU);
  }else{
   const night=power<.3;
   this.key.color.set(night?'#99b2ff':'#ffe2a2');
   this.hemi.intensity=lerp(.55,1.5,power);
   this.key.intensity=lerp(.12,1.35,power);
   this.fill.intensity=night?.56:.45;
   this.scene.background.set(c.palette.sky).lerp(new THREE.Color('#172d50'),1-power);
   this.fog.near=17;this.fog.far=70;
  }
  const night=power<.3;
  this.shopLight.position.set(set.inside?0:-1.6,set.inside?3.97:2.8,set.inside?-.95:-2.4);
  this.shopLight.intensity=(set.inside?11:7)*power;
  this.fog.color.copy(this.scene.background);
  applyDialogueStaging(c,scene,t,stagingPrior);
  let torchHolder=-1, torchRelYaw=0;
  const vMotor=(pose,scene,time)=>pose.vehicleId&&pose.vehicleType==='motorcycle'?motorcycleMountWorld(scene.vehicleState?.vehicles?.get(pose.vehicleId),pose.seat,time):null;
  const actorViews=this.actors.map((p,k)=>{
   const pose=scene.actors[k],scale=getActorWorldScale(c.characters[k]),z=pose.z;
   p.sprite.visible=p.shadow.visible=pose.visible;
   if(!pose.visible)return null;
   const dx=this.camera.position.x-pose.x, dz=this.camera.position.z-z;
   const camYaw=Math.atan2(dx,dz);
   const moto=vMotor(pose,scene,animT);const relYaw=moto?wrapAngle(moto.yaw-camYaw):pose.seatLocked?wrapAngle(pose.worldYaw-camYaw):pose.lookCamera?0:pose.lookAway?Math.PI:wrapAngle(pose.worldYaw-camYaw);
   const pitch=Math.atan2(this.camera.position.y-(1.45*scale+pose.jump),Math.hypot(dx,dz)||1);
   if(pose.prop==='torch'||(k===1&&flash&&pose.action==='auto')){torchHolder=k;torchRelYaw=relYaw;}
   return {pose,scale,z,relYaw,pitch,camYaw,moto};
  });
  const lit=torchHolder>=0&&Math.abs(torchRelYaw)<2.15;
  this.camera.updateMatrixWorld();
  this.gpuRenderStats={offscreenCulled:0};
  scene.cartoonTiming=[];const cartoonSamples=new Map();
  actorViews.forEach((v,k)=>{
   if(!v)return;
   const p=this.actors[k],{pose,scale,z,relYaw,pitch,moto}=v;const mount=moto&&wantsUnifiedRig(effectiveUnifiedRig,c.characters[k])&&effectiveUnifiedRig?.anatomyVersion==='v1'?moto:null;
   const pavement=streetHeight(set.world,pose.x,z);
   const elev=(pose.y??0)+pavement;
   const liftScale=1-Math.min(.36,(pose.jump+elev*.3)*.55);
   p.sprite.scale.set(SPRITE_W*scale,SPRITE_H*scale,1);
   // When riding a 2-wheeler (motorcycle/scooter/bicycle), nudge the rider sprite slightly toward
   // the camera so the rider's near leg and boot on the footpeg are never occluded by the bike's midline!
   let sx=pose.x, sz=z;
   if(!mount&&(pose.vehicleType==='motorcycle'||pose.vehicleType==='scooter'||pose.vehicleType==='bicycle')){
    const cdx=this.camera.position.x-pose.x, cdz=this.camera.position.z-z;
    const clen=Math.hypot(cdx,cdz)||1;
    const offset=pose.seat===1?.26:.32;
    sx+=cdx/clen*offset;
    sz+=cdz/clen*offset;
   }
   // A flat sprite has no knee depth. Keep its legs in front of the seat lip.
   const chair=pose.chair;
   if(chair&&!pose.continuityRoot&&!pose.seatLocked){
    const depth=(sx-chair.x)*chair.s+(sz-chair.z)*chair.c;
    const offset=Math.max(0,chair.d+.07-depth);
    sx+=chair.s*offset;sz+=chair.c*offset;
   }
   if(mount){sx=mount.seat[0];sz=mount.seat[2];}
   const spriteY=mount?mount.seat[1]-.88:.15+elev+pose.jump;
   p.sprite.position.set(sx,spriteY,sz);
   // Project mounted anatomy through the same real camera as the vehicle mesh.
   let mountProjection=null;if(mount){const inv=this.camera.quaternion.clone().invert(),co=Math.cos(v.camYaw),si=Math.sin(v.camYaw);mountProjection={origin:p.sprite.position.clone().sub(this.camera.position).applyQuaternion(inv).toArray(),axes:[[co,0,-si],[0,1,0],[si,0,co]].map(a=>new THREE.Vector3(...a).applyQuaternion(inv).toArray()),unit:2.79/512*scale};}
   p.shadow.visible=pose.visible&&!pose.vehicleId&&elev<.35;
   const wF=p.widthFactor??1;
   p.shadow.position.set(pose.x,set.world ? .147+pavement : .14,z);p.shadow.scale.set(scale*liftScale*Math.max(.85,wF*.95),.55*scale*liftScale*Math.max(.85,wF*.85),1);
   const mouthTarget=pose.clipId?{id:pose.clipId}:(scene.activeSpeaker===k&&scene.activeClipId?{id:scene.activeClipId}:null);
   const mouthSample=pose.speaking&&mouthTarget&&this.mouthSampler?this.mouthSampler(mouthTarget,pose.cueElapsed,c.characters[k]?.voice,t+(c.lipSyncOffset||0)):null;
   const mouth=typeof mouthSample==='object'&&mouthSample!==null?mouthSample.open:mouthSample;
   const viseme=typeof mouthSample==='object'&&mouthSample!==null?mouthSample.viseme:null;
   const listenerTarget=scene.activeSpeaker>=0&&scene.activeSpeaker!==k?scene.actors[scene.activeSpeaker]:null;
   const listenerYaw=listenerTarget?.visible?wrapAngle(Math.atan2(listenerTarget.x-pose.x,listenerTarget.z-pose.z)-v.camYaw-relYaw):null;
   const managed=unifiedInteractions.managed.has(k),rigContacts=(unifiedInteractions.contacts.get(k)||[]).map(contact=>{
    const origin=p.sprite.position,world=new THREE.Vector3(contact.center.x,contact.center.y,contact.center.z),normal=this.camera.getWorldDirection(new THREE.Vector3()),right=new THREE.Vector3(1,0,0).applyQuaternion(this.camera.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(this.camera.quaternion),ray=world.clone().sub(this.camera.position),den=ray.dot(normal),depth=origin.clone().sub(this.camera.position).dot(normal),plane=this.camera.position.clone().addScaledVector(ray,depth/Math.max(.05,den)),delta=plane.sub(origin),unit=2.79/512*scale,zRig=origin.clone().sub(world).dot(normal)/unit,persp=1/Math.max(.55,1-zRig*.00015),center=[delta.dot(right)/unit/persp,(delta.dot(up)/unit-(effectiveUnifiedRig?.baseVersion==='v2'&&pose.worldFeet?0:512-489))/persp,zRig];
    const Q=(x,y,z)=>[x*Math.cos(v.camYaw)-z*Math.sin(v.camYaw),y,x*Math.sin(v.camYaw)+z*Math.cos(v.camYaw)];return {...contact,centerRig:center,radiusRig:contact.radius?contact.radius/unit:0,halfHeightRig:contact.halfHeight?contact.halfHeight/unit:0,unit,...(contact.kind==="chairGrip"?{normalRig:Q(...contact.normal),distalRig:Q(...contact.distal)}:{})};
   });
   for(const h of pose.socialContactsWorld||[]){
    const unit=2.79/512*scale,origin=p.sprite.position,co=Math.cos(v.camYaw),si=Math.sin(v.camYaw);
    const Q=(x,y,z)=>[x*co-z*si,y,x*si+z*co];
    const centerRig=Q((h.center.x-origin.x)/unit,(h.center.y-origin.y)/unit,(h.center.z-origin.z)/unit);
    rigContacts.push({...h,centerRig,normalRig:Q(...h.normal),distalRig:Q(...h.distal),unit});
   }
   // Offscreen non-speakers with no contact or held objects need no sprite rasterization.
   // Keep world state, shadows, camera targets and time deterministic; draw immediately on re-entry.
   if(!ikWarm&&!ikCtx&&effectiveUnifiedRig?.visualVersion==='cartoon9'&&effectiveUnifiedRig.visualBackend==='gpu'&&!this.disableGpuOffscreenCulling&&!pose.speaking&&!managed&&!rigContacts.length&&(!pose.prop||pose.prop==='none')&&!Object.values(pose.heldHands||{}).some(Boolean)&&!scene.automatic?.shots?.length&&isSpriteOutsideCamera(p.sprite,this.camera)){
    p.sprite.visible=false;this.gpuRenderStats.offscreenCulled++;return;
   }
   const timingContext={contact:rigContacts.length>0,hitstop:scene.hitstop,combat:!!scene.combat?.active||!!cue?.combat?.length};
   let timing=selectCartoonExposure(wantsUnifiedRig(effectiveUnifiedRig,c.characters[k])?effectiveUnifiedRig:null,pose,cue,t,timingContext),actingPose=pose,actingRelYaw=relYaw,actingTime=t,actingAnimT=animT;
   if(timing.exposure>1&&timing.time<t-1e-7){
    let sampled=cartoonSamples.get(timing.time);if(!sampled){sampled=sampleContinuity(c,direction(c,timing.time),timing.time,at=>direction(c,at,false,false));cartoonSamples.set(timing.time,sampled);}
    const q=sampled.actors[k];
    if(sampled.index===scene.index&&compatibleCartoonPose(pose,q,timingContext)){
     actingTime=timing.time;actingAnimT=cue&&cue.timeScale!==1?cue.start+(actingTime-cue.start)*cue.timeScale:actingTime;
     // Use the authored pose at its exposure time, but retain live physical anchors.
     actingPose={...q,x:pose.x,z:pose.z,y:pose.y,jump:pose.jump,worldFeet:pose.worldFeet,heldHands:pose.heldHands,prop:pose.prop,visible:pose.visible,speaking:pose.speaking,clipId:pose.clipId};
     actingRelYaw=pose.lookCamera?0:pose.lookAway?Math.PI:wrapAngle(q.worldYaw-v.camYaw);
    }else timing={time:t,exposure:1,fps:24,reason:"protected-transition"};
   }
   scene.cartoonTiming[k]={...timing,poseTime:actingTime};
   withPrints(c.metadata?.m2Art,t,k,()=>p.update(actingAnimT,night?2:1,power,flash,{...actingPose,relYaw:actingRelYaw,pitch,mouth,viseme,lit,scale,listenerYaw,cameraYaw:v.camYaw,spriteWorld:{x:sx,z:sz,y:spriteY},motorcycleMount:mount,mountProjection,interactionManaged:managed,rigContacts,managedPropIds:Object.values(pose.heldHands||{}).filter(h=>h&&unifiedInteractions.visuals.has(h.id)).map(h=>h.id),
      sceneLighting:effectiveUnifiedRig?.visualVersion==='cartoon9'&&effectiveUnifiedRig?.sceneLighting==='subtle'?sampleActorLight(this.key,this.fill,this.hemi,this.shopLight,{x:sx,y:1.3*scale+elev,z:sz},v.camYaw):null,
      m2UnifiedRig:effectiveUnifiedRig,urbanStyle:c.metadata?.m2Urban?.[k],performanceTime:actingTime,
      solveOnly:ikWarm,anatomyPrevious:pose.dialogueStaged&&ikCtx?ikCtx.track.frames.get(ikCtx.previous)?.[k]:null,anatomyDt:ikCtx?.dt,
    clearance:armClearance(scene.solids,{...pose,x:sx,z:sz},v.camYaw)}));
   if(pose.dialogueStaged&&p.unifiedReport?.temporalArmState)ikStates[k]=p.unifiedReport.temporalArmState;
  });
  if(ikCtx?.exact)ikCtx.track.record(ikCtx.i,ikStates);
  if(ikWarm)return;
  if(lit){
   const scale=c.characters[torchHolder].size;
   this.lamp.position.set(torchRelYaw<0?-.61:.61,1.63,.06).multiplyScalar(scale)
    .applyQuaternion(this.camera.quaternion).add(this.actors[torchHolder].sprite.position);
  }
  this.lamp.intensity=lit?12+Math.sin(animT*8)*.6:0;
  this.flashGlow.position.copy(this.lamp.position);this.flashGlow.visible=lit;
  // A release samples the last held pose deterministically, not the last
  // displayed frame. Authored world-interaction tracks retain precedence.
  const rcfg=configuredRig;
  for(const obj of scene.worldState?.objects?.values()??[]){
    const release=obj.release;
    if(!release||(obj.type!=='glass'&&obj.type!=='phone'&&obj.type!=='guitar'&&!civilianGrips[obj.type]&&!isFunctional3DProp(obj.type))||unifiedInteractions.visuals.has(obj.id)||!rcfg?.enabled||rcfg.anatomyVersion!=='v1')continue;
    const spec=c.characters[release.actor];if(!spec||!wantsUnifiedRig(rcfg,spec))continue;
    const at=Math.max(0,release.at-.0001),prior=sampleContinuity(c,direction(c,at,false,false),at,q=>direction(c,q,false,false));
    const a=prior.actors[release.actor];if(!a||!Object.values(a.heldHands||{}).some(h=>h?.id===obj.id||h?.type===obj.type)&&a.prop!==obj.type)continue;
    const scale=getActorWorldScale(spec),baseY=.15+(a.y??0)+streetHeight(prior.set.world,a.x,a.z)+(a.jump||0),unit=2.79/512*scale;
    const report=createUnifiedActorRenderer(spec,release.actor)(null,at,{...a,solveOnly:true,relYaw:a.worldYaw,cameraYaw:0,scale,spriteWorld:{x:a.x,y:baseY,z:a.z},performanceTime:at},rcfg);
    const g1=report.telemetry?.genericGripRefit,g2=report.telemetry?.generic2GripRefit;
    const genGrip=(g1&&g1.id===obj.type)?g1:((g2&&g2.id===obj.type)?g2:null);
    const grip=obj.type==='glass'?report.telemetry?.glassGripRefit:obj.type==='phone'?report.telemetry?.phoneReleasePose:obj.type==='guitar'?report.telemetry?.guitarContact:genGrip;
    if(!grip)continue;
    const fSpec=getFunctionalPropSpec(obj.type);
    const dropOffset=fSpec?fSpec.restOffsetY:((obj.type==='glass'||civilianGrips[obj.type]?.cylinder)?.08:obj.type==='guitar'?.16:.015);
    const [gx,gy,gz]=grip.center,from={x:a.x+gx*unit,y:baseY+gy*unit-dropOffset*(obj.scale??1),z:a.z+gz*unit};
    const floor=release.y??.15,height=Math.max(0,from.y-floor),dur=Math.sqrt(2*height/9.81);
    const u=release.settled?1:dur?Math.min(1,Math.max(0,t-release.at)/dur):1;
    const rot=new THREE.Quaternion(...grip.quat).slerp(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),(obj.yaw??0)*Math.PI/180),u);
    const restFactor=isFlexibleBagProp(obj.type)?smooth(clamp((u-.35)/.65,0,1)):1;
    const pos={x:from.x+((release.x??from.x)-from.x)*u,y:floor+height*(1-u*u),z:from.z+((release.z??from.z)-from.z)*u,visible:true,quaternion:rot.toArray(),restFactor};
    unifiedInteractions.visuals.set(obj.id,pos);
    obj.x=pos.x;obj.y=pos.y;obj.z=pos.z;
  }
  this.syncWorldObjects(scene.worldState,set,animT,power,unifiedInteractions.visuals);
  this.syncVehicles(scene.vehicleState,set,animT);
  const rendered3dFx=this.syncWorldFx(cue?.fx,animT,cue,visibleActors,center);
  const sightTargets=[look];
  actorViews.forEach(v=>{
   if(!v)return;
   const {pose,scale,z}=v, y0=.15+pose.jump;
   sightTargets.push([pose.x,y0+1.15*scale,z],[pose.x,y0+2.05*scale,z]);
  });
  this.camera.userData.sightTargets=sightTargets;
  const crowdState=resolveCrowdState(c,cue,scene,animT,center);
  this.city.update(animT,power,this.camera,cue,crowdState);
  syncArt(this.scene,set,c.metadata?.m2Art,t,this.actors,actorViews,this.camera);
  syncCompositorWorld(this.scene,set,c.metadata?.m2Compositor,t);
  this.renderer.render(this.scene,this.camera);
  this.ctx.drawImage(this.renderer.domElement,0,0,this.canvas.width,this.canvas.height);
  applyWeather(this.ctx,this.canvas.width,this.canvas.height,animT,cue?.weather,set.inside);
  const projectedCombatFx=(scene.combatFx??[]).map(fx=>{
   if(!Array.isArray(fx.worldPos))return fx;
   const p=new THREE.Vector3(...fx.worldPos).project(this.camera);
   if(Math.abs(p.z)>1)return null;
   return {...fx,x:p.x*.5+.5,y:-.5*p.y+.5};
  }).filter(Boolean);
  const cue2dFx=(cue?.fx??[]).filter(fx=>!rendered3dFx.has(fx));
  const allFx=projectedCombatFx.length?[...cue2dFx,...projectedCombatFx]:cue2dFx;
  applyFx(this.ctx,this.canvas.width,this.canvas.height,animT,allFx,cue);
  drawShots(this.ctx,this.camera,this.actors,c.characters,scene.automatic?.shots);
  applyBlur(this.ctx,this.canvas.width,this.canvas.height,cue?.blur??0,cue?.blurMode);
  const activeFilter=cue?.filter&&cue.filter!=='none'?cue.filter:(shot==='security'?'security':'none');
  applyFilter(this.ctx,this.canvas.width,this.canvas.height,t,activeFilter,cue?.dof??0);
  const baseLetterbox=activeFilter==='cinema'?Math.round(this.canvas.height*(this.canvas.width<this.canvas.height?.08:.11)):0;
  this.overlay(t,power,false,deferSubtitle,baseLetterbox);
  applyTransition(this.ctx,this.canvas.width,this.canvas.height,t,cue,this.opacity);
 }
 fade(){
  if(this.opacity>=1)return;
  this.ctx.fillStyle='rgba(6,12,20,'+(1-this.opacity)+')';
  this.ctx.fillRect(0,0,this.canvas.width,this.canvas.height);
 }
 overlay(t,power,aerial=false,deferSubtitle=false,letterbox=0){
  const g=this.ctx,w=this.canvas.width,h=this.canvas.height,portrait=w<h,s=Math.min(w,h)/1080;
  const overlay=this.frameOverlay={subtitle:null,headers:[],reservations:[],letterbox,report:{subtitle:null,texts:[],letterbox}};
  // A subtle vignette, not a static character overlay.
  const grad=g.createRadialGradient(w*.51,h*.46,Math.min(w,h)*.18,w*.5,h*.5,Math.max(w,h)*.72);grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(6,12,24,.35)');g.fillStyle=grad;g.fillRect(0,0,w,h);
  const showHud=!aerial&&this.config.showHud;
  if(showHud){
   const header=this.sceneState.index<0?'M2':'M2  /  ESCENA '+String(this.sceneState.index+1).padStart(2,'0');
   overlay.headers.push({text:header,offset:0,size:23,color:'#ffdc86'});
  const {set,cue:current}=this.sceneState;
  const period=({day:'DÍA',dawn:'AMANECER',warm:'ATARDECER',overcast:'NUBLADO',night:'NOCHE',off:'SIN RED',dramatic:'DRAMÁTICO',horror:'TERROR',neon:'NEÓN',emergency:'ALERTA',backlight:'CONTRALUZ'})[current?.light]??(power<.2?'SIN RED':'ATARDECER');
  const label=set.name.toUpperCase()+'  •  '+(set.inside?(set.space==='kitchen'?'COCINA':set.space==='bedroom'?'HABITACIÓN':'INTERIOR')+'  •  ':'')+period;overlay.headers.push({text:label,offset:34,size:20,weight:400,color:'#f3e9d9'});
  }
  const fade=clamp((2.4-t)/.7,0,1);
  if(t<2.4&&this.config.title)overlay.headers.push({text:this.config.title.toUpperCase().slice(0,28),offset:showHud?77:0,size:43,color:'#fff2d0',alpha:fade,shadow:aerial||!showHud});
  if(!deferSubtitle)overlay.reservations=drawScreenHeaders(g,w,h,overlay.headers,letterbox);
  const cue=this.sceneState.cue;
  const screenText=this.sceneState.activeText!==undefined?this.sceneState.activeText:(cue?.text??'');
  const screenSp=this.sceneState.activeSpeaker!==undefined?this.sceneState.activeSpeaker:(cue?.speaker??-1);
  const screenSpeaker=this.config.characters[screenSp]?.name??'';
  const screenSubtitle=screenText&&!['card','bubble'].includes(cue?.textStyle)?subtitleLayout(g,w,h,screenText,screenSpeaker,{letterbox}):null;
  const screenBounds=drawScreen(g,this.sceneState.screen,{characters:this.config.characters,sceneState:this.sceneState,activeSpeaker:this.sceneState.activeSpeaker,unifiedRig:this.config.metadata?.m2UnifiedRig,renderPortrait:renderCallPortrait,mouthSampler:this.mouthSampler,lipSyncOffset:this.config.lipSyncOffset||0,time:t,letterbox,subtitleBounds:screenSubtitle?.bounds,headerBounds:overlay.reservations});
  overlay.report.screen=screenBounds??null;
  if(screenBounds)overlay.reservations.push(screenBounds);
  // Render overlapping sub-dialogues / comic interjections as secondary speech bubbles
  if(cue?.subDialogue?.length){
   for(const sd of cue.subDialogue){
    if(t<sd.start||t>sd.end||!sd.text)continue;
    let anchor=null, spName='';
    if(sd.speaker>=0&&this.config.characters[sd.speaker]&&this.sceneState.actors[sd.speaker]?.visible){
     const a=this.sceneState.actors[sd.speaker], sc=this.config.characters[sd.speaker].size;
     spName=this.config.characters[sd.speaker].name;
     const p=new THREE.Vector3(a.x,.15+2.72*sc+a.jump,a.z).project(this.camera);
     if(p.z<1)anchor={x:(p.x*.5+.5)*w,y:(-.5*p.y+.5)*h};
    }
    drawSpeechBubble(g,w,h,sd.text,spName,anchor);
   }
  }
  const activeText=this.sceneState.activeText!==undefined?this.sceneState.activeText:(cue?.text??'');
  const activeSp=this.sceneState.activeSpeaker!==undefined?this.sceneState.activeSpeaker:(cue?.speaker??-1);
  if(!activeText)return;
  if(cue?.textStyle==='card'){
   drawIntertitle(g,w,h,activeText);
   return;
  }
  if(cue?.textStyle==='bubble'){
   let anchor=null, speakerName='';
   if(activeSp>=0&&this.config.characters[activeSp]&&this.sceneState.actors[activeSp]?.visible){
    const a=this.sceneState.actors[activeSp], sc=getActorWorldScale(this.config.characters[activeSp]);
    speakerName=this.config.characters[activeSp].name;
    const p=new THREE.Vector3(a.x,.15+2.72*sc+a.jump,a.z).project(this.camera);
    if(p.z<1)anchor={x:(p.x*.5+.5)*w,y:(-.5*p.y+.5)*h};
   }
   drawSpeechBubble(g,w,h,activeText,speakerName,anchor);
   return;
  }
  const speaker=activeSp>=0&&this.config.characters[activeSp]?this.config.characters[activeSp].name:'';
  const match=cue?.text===activeText,interrupt=this.sceneState.narrative?.interrupt;
  overlay.subtitle={text:activeText,speaker,start:match?cue?.start:interrupt?.start,end:match?cue?.end:interrupt?.end};
  if(!deferSubtitle){
   const sl=subtitleLayout(g,w,h,activeText,speaker,{letterbox});
   drawSubtitle(g,sl,subtitleOpacity(t,overlay.subtitle.start,overlay.subtitle.end));
   overlay.report.subtitle=sl?.bounds??null;
  }
 }
}
