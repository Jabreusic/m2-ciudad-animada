import {evaluateRig} from './camera-rig.js';
import {interior} from './interiors.js';
import {neighborhood} from './neighborhood.js';
import {direction,wrapAngle,cameraTarget} from './story.js';
import {applyWeather,applyFilter,drawIntertitle,drawSpeechBubble} from './vfx.js';
﻿import * as THREE from '../vendor/three.module.js';
import {createCity} from './city.js';
import {character} from './characters.js';
import {normalize} from './project.js';

const smooth=x=>x*x*(3-2*x);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,x)=>a+(b-a)*x;
const mix=(a,b,v)=>a.map((x,i)=>lerp(x,b[i],v));
const vec=a=>new THREE.Vector3(...a);

export class CityEngine {
 constructor(canvas,raw){
  this.canvas=canvas;this.ctx=canvas.getContext('2d');
  this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true, powerPreference:'high-performance'});
  this.renderer.setPixelRatio(1);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.NoToneMapping;
  this.camera=new THREE.PerspectiveCamera(48,1,.09,100);
  this.resize(540,960);this.setProject(raw);
 }
 resize(w,h){this.canvas.width=w;this.canvas.height=h;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 setProject(raw){
  const next=normalize(raw);
  const world=JSON.stringify([next.setting,next.place,next.seed,next.traffic,next.crowd,next.palette,next.duration]);
  if(this.scene&&this.world===world){
   this.config=next;
   if(this.actors.length===next.characters.length){
    this.actors.forEach((a,i)=>a.configure(next.characters[i]));
   }else{
    for(const a of this.actors){
     this.scene.remove(a.sprite,a.shadow);
     a.sprite.material.map?.dispose();a.sprite.material.dispose();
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
  this.fog=new THREE.Fog(this.config.palette.sky,17,70);this.scene.fog=this.fog;

  this.hemi=new THREE.HemisphereLight('#d0e2f5','#6b5160',1.5);this.scene.add(this.hemi);
  this.key=new THREE.DirectionalLight('#ffe2a2',1.45);this.key.position.set(-9,11,8);this.scene.add(this.key);
  this.fill=new THREE.DirectionalLight('#8ebce9',.55);this.fill.position.set(10,5,-9);this.scene.add(this.fill);
  this.shopLight=new THREE.PointLight('#ffb85a',8,9,1.5);this.shopLight.position.set(-1.6,2.8,-2.4);this.scene.add(this.shopLight);
  this.lamp=new THREE.PointLight('#ffe5a8',0,6,1.3);this.scene.add(this.lamp);
  this.actors=this.config.characters.map((p,i)=>character(p,i));for(const a of this.actors){this.scene.add(a.sprite,a.shadow);}
  this.flashGlow=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color:'#fff5bf',transparent:true,opacity:.68,depthWrite:false}));this.scene.add(this.flashGlow);
 }
 activate(set){
  const pt=set.customPoint?set.mapPoint.join(','):'';
  const key=[set.setting,set.place,set.space,pt].join('/');
  if(this.city?.group.name===key)return;
  if(this.city)this.city.group.visible=false;
  if(!this.sets.has(key)){
   const config={...this.config,setting:set.setting,place:set.place};
   if(set.setting==='laia')config.seed+=set.place*797+(set.customPoint?set.mapPoint[0]*31+set.mapPoint[1]*131:0);
   const built=set.inside?interior(set.place,set.space):createCity(config);
   built.group.name=key;this.sets.set(key,built);this.scene.add(built.group);
  }
  this.city=this.sets.get(key);this.city.group.visible=true;
 }
 setImage(index,img){this.actors[index]?.setImage(img)}
 setMouthSampler(fn){this.mouthSampler=fn}
 renderAt(time){
  const c=this.config,t=clamp(time,0,c.duration),u=t/c.duration*15, camT=clamp(7.5+(u-7.5)*c.cameraSpeed,0,15);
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
  const scene=this.sceneState=direction(c,t);
  const {cue,set}=scene;
  const explicit=set.inside||cue?.zone>=0||cue?.blocking.some(a=>a.manual||!a.visible);
  const shot=cue?.camera??'auto';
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
   this.overlay(t,1,true);this.fade();
   return;
  }
  this.activate(set);
  const gap=xs.length>1?maxX-minX:0;
  const radius=Math.max(portrait?8.5:5.4,(gap+2)/(this.camera.aspect*2*Math.tan(this.camera.fov*Math.PI/360)));
  const closeIdx=shot==='speaker'?(cue?.speaker>=0&&cue.speaker<c.characters.length?cue.speaker:0):cameraTarget(shot,c.characters.length);
  const byX=[...visibleActors].sort((a,b)=>a.x-b.x);
  if(closeIdx>=0){
   const k=closeIdx, actor=scene.actors[k],scale=c.characters[k].size;
   look=[actor.x, .15+scale*1.97+actor.jump,actor.z];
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
  if(set.inside&&closeIdx<0&&shot!=='otsLeft'&&shot!=='otsRight'){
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
    if(shot==='wide'||shot==='establishing')pos[2]=Math.max(pos[2],portrait?10.5:8.15);
   }
  }
  let extraRoll=shot==='dutch'?.19:0;
  if(shot==='free'){
   const view=evaluateRig(cue.rig,scene.actors,tween);
   pos=view.pos;look=view.look;extraRoll=view.roll;
   this.camera.fov=view.fov;this.camera.zoom=1;this.camera.updateProjectionMatrix();
  }else if(cue){
   let scale=1/cue.zoom;
   if(cue.move==='push')scale*=1.17-.32*tween;
   if(cue.move==='pull')scale*=.85+.32*tween;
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
  const shock=demoShock+sceneShock;
  pos[0]+=shock*Math.sin(t*81);pos[1]+=shock*.35*Math.cos(t*93);this.camera.position.set(...pos);this.camera.lookAt(vec(look));this.camera.rotateZ(extraRoll+shock*.035*Math.sin(t*93));
  if(shot==='free'&&cue.rig.fit&&visibleActors.length){
   // Find the smallest retreat along the optical axis that fits each sprite.
   // Screen-aligned bounding boxes stay valid when changing the lens or roll.
   const axis=this.camera.getWorldDirection(new THREE.Vector3());
   const inverse=this.camera.quaternion.clone().invert();
   const sy=Math.tan(this.camera.fov*Math.PI/360)*.88,sx=sy*this.camera.aspect;
   let retreat=0;
   scene.actors.forEach((actor,k)=>{
    if(!actor.visible)return;
    const v=new THREE.Vector3(actor.x,.15+actor.jump,actor.z).sub(this.camera.position).applyQuaternion(inverse);
    const h=2.79*c.characters[k].size;
    retreat=Math.max(retreat,v.z+Math.max((Math.abs(v.x)+.23*h)/sx,Math.max(Math.abs(v.y),Math.abs(v.y+h))/sy));
   });
   this.camera.position.addScaledVector(axis,-retreat);
  }
  let power=!scripted||t<c.powerCut?1:0.03;
  if(scripted&&t>=c.powerCut-.37&&t<c.powerCut)power=.2+.8*(Math.sin(t*127)>0?1:0);
  if(light!=='auto')power={day:1,warm:.72,night:.22,off:.03}[light];
  const second=scene.actors[1];
  const flash=scripted&&t>=c.lightReturn&&!!second?.visible, night=power<.3;
  this.key.color.set(light==='warm'?'#ffae62':night?'#99b2ff':'#ffe2a2');
  this.shopLight.position.set(set.inside?0:-1.6,set.inside?3.97:2.8,set.inside?-.95:-2.4);
  const ambient=lerp(.55,1.5,power);this.hemi.intensity=ambient;this.key.intensity=lerp(.12,1.35,power);this.fill.intensity=night?.56:.45;this.shopLight.intensity=(set.inside?11:7)*power;
  this.scene.background.set(c.palette.sky).lerp(new THREE.Color('#172d50'),1-power);
  this.fog.color.copy(this.scene.background);
  let torchHolder=-1, torchRelYaw=0;
  this.actors.forEach((p,k)=>{
   const pose=scene.actors[k],scale=c.characters[k].size,z=pose.z;
   p.sprite.visible=p.shadow.visible=pose.visible;
   if(!pose.visible)return;
   const liftScale=1-Math.min(.36,pose.jump*.55);
   const dx=this.camera.position.x-pose.x, dz=this.camera.position.z-z;
   const camYaw=Math.atan2(dx,dz);
   const relYaw=wrapAngle(pose.worldYaw-camYaw);
   const pitch=Math.atan2(this.camera.position.y-(1.45*scale+pose.jump),Math.hypot(dx,dz)||1);
   if(pose.prop==='torch'||(k===1&&flash&&pose.action==='auto')){torchHolder=k;torchRelYaw=relYaw;}
   p.sprite.scale.set(1.74*scale,2.79*scale,1);
   p.sprite.position.set(pose.x,.15+pose.jump,z);
   p.shadow.position.set(pose.x,.14,z);p.shadow.scale.set(scale*liftScale,.55*scale*liftScale,1);
   const mouth=cue&&cue.speaker===k&&this.mouthSampler?this.mouthSampler(cue,pose.elapsed,c.characters[k]?.voice,t):null;
   p.update(t,night?2:1,power,flash,{...pose,relYaw,pitch,mouth});
  });
  const lit=torchHolder>=0&&Math.abs(torchRelYaw)<2.15;
  if(lit){
   const scale=c.characters[torchHolder].size;
   this.lamp.position.set(torchRelYaw<0?-.61:.61,1.63,.06).multiplyScalar(scale)
    .applyQuaternion(this.camera.quaternion).add(this.actors[torchHolder].sprite.position);
  }
  this.lamp.intensity=lit?12+Math.sin(t*8)*.6:0;
  this.flashGlow.position.copy(this.lamp.position);this.flashGlow.visible=lit;
  // Per-scene crowd & traffic visibility toggle
  if(this.city?.group&&!set.inside){
   const crowdObj=this.city.group.getObjectByName('Peatones 2D');
   if(crowdObj)crowdObj.visible=cue?.crowdOn!==false;
  }
  this.city.update(t,power,this.camera,cue);this.renderer.render(this.scene,this.camera);
  this.ctx.drawImage(this.renderer.domElement,0,0,this.canvas.width,this.canvas.height);
  applyWeather(this.ctx,this.canvas.width,this.canvas.height,t,cue?.weather,set.inside);
  applyFilter(this.ctx,this.canvas.width,this.canvas.height,t,cue?.filter);
  this.overlay(t,power);this.fade();
 }
 fade(){
  if(this.opacity>=1)return;
  this.ctx.fillStyle='rgba(6,12,20,'+(1-this.opacity)+')';
  this.ctx.fillRect(0,0,this.canvas.width,this.canvas.height);
 }
 overlay(t,power,aerial=false){
  const g=this.ctx,w=this.canvas.width,h=this.canvas.height,portrait=w<h,s=Math.min(w,h)/1080;
  // A subtle vignette, not a static character overlay.
  const grad=g.createRadialGradient(w*.51,h*.46,Math.min(w,h)*.18,w*.5,h*.5,Math.max(w,h)*.72);grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(6,12,24,.35)');g.fillStyle=grad;g.fillRect(0,0,w,h);
  const top=portrait?64*s:38*s;const margin=portrait?62*s:54*s;
  g.textBaseline='top';
  if(!aerial){g.font='700 '+Math.round(23*s)+'px Montserrat,Arial';g.fillStyle='#ffdc86';g.fillText(this.sceneState.index<0?'M2':'M2  /  ESCENA '+String(this.sceneState.index+1).padStart(2,'0'),margin,top);
  const {set,cue:current}=this.sceneState;
  const period=({day:'DÍA',warm:'ATARDECER',night:'NOCHE',off:'SIN RED'})[current?.light]??(power<.2?'SIN RED':'ATARDECER');
  const label=set.name.toUpperCase()+'  •  '+(set.inside?(set.space==='kitchen'?'COCINA':set.space==='bedroom'?'HABITACIÓN':'INTERIOR')+'  •  ':'')+period;g.font='400 '+Math.round(20*s)+'px Montserrat,Arial';g.fillStyle='#f3e9d9';g.fillText(label,margin,top+34*s);
  }
  const fade=clamp((2.4-t)/.7,0,1);
  if(t<2.4&&this.config.title){g.globalAlpha=fade;if(aerial){g.shadowColor='#111';g.shadowBlur=7*s;}g.fillStyle='#fff2d0';g.font='700 '+Math.round(43*s)+'px Montserrat,Arial';g.fillText(this.config.title.toUpperCase().slice(0,28),margin,top+77*s, w-2*margin);g.globalAlpha=1;g.shadowBlur=0;}
  const cue=this.sceneState.cue;
  if(!cue?.text)return;
  if(cue.textStyle==='card'){
   drawIntertitle(g,w,h,cue.text);
   return;
  }
  if(cue.textStyle==='bubble'){
   let anchor=null, speakerName='';
   if(cue.speaker>=0&&this.config.characters[cue.speaker]&&this.sceneState.actors[cue.speaker]?.visible){
    const a=this.sceneState.actors[cue.speaker], sc=this.config.characters[cue.speaker].size;
    speakerName=this.config.characters[cue.speaker].name;
    const p=new THREE.Vector3(a.x,.15+2.72*sc+a.jump,a.z).project(this.camera);
    if(p.z<1)anchor={x:(p.x*.5+.5)*w,y:(-.5*p.y+.5)*h};
   }
   drawSpeechBubble(g,w,h,cue.text,speakerName,anchor);
   return;
  }
  const maxWidth=w*(portrait?.86:.74), font=Math.round((portrait?47:49)*s);
  g.font='700 '+font+'px Montserrat,Arial';g.textAlign='left';
  const speaker=cue.speaker>=0&&this.config.characters[cue.speaker]?this.config.characters[cue.speaker].name.toUpperCase()+': ':'';
  const words=(speaker+cue.text).split(/\s+/),lines=[];let line='';
  for(const word of words){const next=line?line+' '+word:word;if(g.measureText(next).width>maxWidth-50*s&&line){lines.push(line);line=word;}else line=next;}
  if(line)lines.push(line);const row=font*1.24, height=lines.length*row+38*s, bottom=h-(portrait?180:90)*s;
  const widest=Math.min(maxWidth,Math.max(...lines.map(x=>g.measureText(x).width))+62*s),x=(w-widest)/2,y=bottom-height;
  g.fillStyle='rgba(8,17,29,.86)';g.beginPath();g.roundRect(x,y,widest,height,18*s);g.fill();
  g.fillStyle='#fad272';g.fillRect(x,y+15*s,5*s,height-30*s);
  g.fillStyle='#fff8eb';g.textAlign='center';lines.forEach((l,i)=>g.fillText(l,w/2,y+19*s+i*row,widest-35*s));g.textAlign='left';
 }
}


