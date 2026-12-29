import {Vector3 as V,Quaternion as Q,Euler} from '../vendor/three.module.js';
import {createBodyRig3D,solveBodyRig3D,renderBodyRig3D} from '../src/animation-lab/rig3d/body-rig.js';
import {buildPropSolid3D,renderHandRig3D,solveHandRig3D} from '../src/animation-lab/rig3d/hand-rig.js';
import {handCloud} from '../src/animation-lab/rig3d/hand-volume.js';
import {createCamera2D} from '../src/animation-lab/rig3d/camera.js';
const cast=(await (await fetch('/demos/animation-lab/cap03.json')).json()).characters;
const rigs=Object.fromEntries(['ciwa','joan','alex'].map(id=>{
 const i=cast.findIndex(c=>c.id===id);return [id,createBodyRig3D(cast[i],i)];
}));
const cv=document.querySelector('canvas'),ctx=cv.getContext('2d');
const X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1),D=Math.PI/180;
const rot=(axis,a)=>new Q().setFromAxisAngle(axis,a);
const ink='#17293b',white='#f7f5ef',mint='#76efce',gold='#ffb561';
const label=(str,x,y,sz,color=ink,bold=false)=>{
 ctx.fillStyle=color;ctx.font=(bold?'bold ':'')+sz+'px Arial';ctx.fillText(str,x,y);
};
function line(a,b,color,w){
 ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
}
function axes(p,q,P){
 [X,Y,Z].forEach((v,j)=>line(P(p),P(p.clone().addScaledVector(v.clone().applyQuaternion(q),26)),['#dc3844','#0b9565','#3463ef'][j],3));
}
const scenes=[['joan','Señalar · giro de vista'],['ciwa','Paso · apoyo alterno'],['joan','Teléfono'],['joan','Vaso'],['alex','Plato · palma arriba'],['ciwa','Objetivo imposible · regreso']];
const flat={thumb:[0,1.15,-.15,-.2],index:[0,0,0,0],middle:[0,0,0,0],ring:[0,0,0,0],pinky:[0,0,0,0]};
let previous,last=-1;
window.frame=f=>{
 const scene=Math.floor(f/64),[id,name]=scenes[scene],rig=rigs[id],s=rig.skel;
 const u=f%64/63,t=2*Math.PI*u,w=.5-.5*Math.cos(t),yaw=scene===0?Math.PI*(.5-.5*Math.cos(Math.PI*u)):0;
 const feet=s.footSpread,level=s.legSpan,upper=s.torsoLen;
 const pose={baseV2:true,softElbow:true,wardrobeV4:true,bodyYaw:yaw,
   groundedFeet:[true,true],leftFootTarget:[-feet,10,0],rightFootTarget:[feet,10,0],
   shoulderLiftR:2.7*Math.sin(t+.4),chestLeanX:.018*Math.sin(t),headYaw:.14*Math.sin(t+.25),
   gazeX:2.5*Math.sin(t+.48),blink:Math.max(0,1-Math.abs(u-.62)*25),expression:'neutral'};
 let prop,plate;
 if(scene===0){
  pose.rightHandTarget=[60+34*w,level+.35*upper+50*w,56];
  pose.rightHandOpts={pose:'point'};
 }else if(scene===1){
  const left=u<.5,swing=Math.sin(t)**2;
  const phase=left?u*2:2*u-1;
  pose.walkingBase=true;pose.groundedFeet=[!left,left];
  pose.pelvisOffset=[(left?1:-1)*swing*16,0,0];
  pose[left?'leftFootTarget':'rightFootTarget'][1]+=10*swing;
  pose.leftFootTarget[2]=left?-16*Math.cos(Math.PI*phase):16;
  pose.rightFootTarget[2]=left?-16:-16*Math.cos(Math.PI*phase);
  pose.leftHandTarget=[-58,level+13,20-26*Math.sin(t)];
  pose.rightHandTarget=[58,level+13,20+26*Math.sin(t)];
 }else if(scene===2||scene===3){
  const kind=scene===2?'phone':'glass';
  prop=buildPropSolid3D(kind,new V(60+4*w,239+15*w,70),rot(Y,kind==='phone'?-1.10:-.45));
  pose.rightHandOpts={propSolid:prop,pose:kind};
 }else if(scene===4){
  const pos=new V(75,232+14*w,72),q=rot(Y,Math.PI+.25).multiply(rot(X,-Math.PI/2));
  pose.rightHandTarget=pos.toArray();pose.rightHandOpts={pose:flat,frameQuat:q};
  const ideal=solveHandRig3D(rig.handRigR,{wristPos:pos,frameQuat:q,pose:flat},createCamera2D());
  plate=new V(72,Math.max(...handCloud(ideal).map(p=>p.v.y+p.r)),87);
 }else{
  pose.rightHandTarget=[52-44*w,level+26+160*w,56-260*w];
  pose.rightHandOpts={pose:'wave',frameQuat:new Q().setFromEuler(new Euler(1.4*w,2.85*w,2.4*w)),frameBlend:w};
 }
 if(f%64===0||last!==f-1)previous=null;
 last=f;
 ctx.fillStyle=ink;ctx.fillRect(0,0,1280,720);
 label('M2    /    ARTICULACIONES     '+String(scene+1).padStart(2,'0')+'     '+name,22,35,21,white,true);
 label(id.toUpperCase()+'     '+Math.round(yaw/D)+'°     F '+String(f).padStart(3,'0'),724,35,17,mint,true);
 const panel=[];
 for(const b of [0,1]){
  const x=b*450;
  ctx.fillStyle=b?'#e1f1ec':'#eceae4';ctx.fillRect(x+8,56,442,654);
  ctx.fillStyle='#bccbc9';ctx.fillRect(x+8,648,442,2);
  label(b?'B   Límites locales':'A   Rig anterior',x+29,91,21,ink,true);
  const cam={originX:x+227,originY:649,scale:1.08,perspective:0};
  const m=solveBodyRig3D(rig,b?{...pose,anatomy:{previous,dt:1/24}}:pose,cam);
  const P=m.camera.project,a=m.arms.right,h=m.hands.right,l=m.legs.right;
  renderBodyRig3D(ctx,m,{},prop?{skipHand:'right'}:{});
  if(prop){
    renderHandRig3D(ctx,h,{}, {layer:'behindProp'});
    const p=P(prop.center);ctx.fillStyle=scene===2?ink:'#f3ab4b';ctx.strokeStyle=ink;ctx.lineWidth=2;
    ctx.beginPath();ctx.roundRect(p.x-12,p.y-23,24,46,4);ctx.fill();ctx.stroke();
    if(scene===2){ctx.fillStyle='#9bd9e9';ctx.fillRect(p.x-9,p.y-20,18,35)}
    renderHandRig3D(ctx,h,{}, {layer:'inFrontOfProp'});
  }
  if(plate){
   const p=P(plate);ctx.fillStyle=white;ctx.strokeStyle=ink;ctx.lineWidth=2;
   ctx.beginPath();ctx.ellipse(p.x,p.y-6,25,6,0,0,2*Math.PI);ctx.fill();ctx.stroke();
  }
  if(scene===5){
   const goal=P(a.goal);line(P(a.hand),goal,'#aa506a',1.5);
   ctx.strokeStyle='#aa234a';ctx.beginPath();ctx.arc(goal.x,goal.y,7,0,Math.PI*2);ctx.stroke();
  }
  const angle=(x,y,z)=>x.clone().sub(y).angleTo(y.clone().sub(z))/D;
  const elbow=angle(a.shoulder,a.elbow,a.hand),knee=angle(l.hip,l.knee,l.ankle);
  label('Codo '+elbow.toFixed(1)+'°     Rodilla '+knee.toFixed(1)+'°     Δ '+a.error3D.toFixed(1)+' px',x+24,687,17);
  const palm=plate?plate.y-Math.max(...handCloud(h).map(p=>p.v.y+p.r)):null;
  panel.push({elbow,knee,palm,error:a.error3D,penetration:h.telemetry.maxPropPenetration});
  if(!b)continue;
  previous=m;
  const j=h.telemetry.joint;
  const chest=m.bones3D.chestQuat,hip=m.bones3D.pelvisQuat;
  axes(a.shoulder,chest.clone().multiply(a.joint.upper),P);
  axes(a.elbow,j.forearm,P);axes(a.hand,h.handQuat,P);
  axes(l.knee,hip.clone().multiply(l.joint.lower),P);
  const lines=[['Hombro · flexión',a.joint.angles[0]],['Abducción',a.joint.angles[1]],['Rotación',a.joint.angles[2]],['Codo',elbow],['Antebrazo',j.angles[0]],['Muñeca · flexión',j.angles[1]],['Desviación radial',j.angles[2]],['Cadera · flexión',l.joint.angles[0]],['Rodilla',knee],['Tobillo',l.ankleState.angles[0]]];
  label('LADO +X   /   IZQUIERDO',927,88,18,mint,true);
  lines.forEach(([k,v],i)=>{const y=128+39*i;label(k,927,y,18,white);label(v.toFixed(1)+'°',1182,y,18,mint,true)});
  label('Residuo de orientación',927,537,17,white);label(j.error.toFixed(1)+'°',1182,537,18,gold,true);
  label('Error de alcance',927,571,17,white);label(a.error3D.toFixed(1)+' px',1160,571,18,gold,true);
  label('X',930,617,20,'#ff868a',true);label('Y',973,617,20,mint,true);label('Z',1017,617,20,'#86b1ff',true);
  label('Ejes locales',1064,617,17,white);
  label('Antebrazo + pronación / − supinación',927,663,16,white);
  label('Presets de laboratorio   •   24 fps',927,690,16,mint);
  Object.assign(panel[1],{angles:lines.map(x=>x[1]),orientation:j.error,clearance:a.joint.gap,
    bones:Math.max(m.telemetry.maxArmLenError3D,m.telemetry.maxLegLenError3D),
    sole:m.telemetry.balance.feet.filter(foot=>foot.grounded).map(foot=>foot.min),
    tips:Object.values(h.telemetry.tips).filter(x=>x.active).map(x=>x.signedGap)});
 }
 return {f,scene,id,panel,jpg:cv.toDataURL('image/jpeg',.93).split(',')[1]};
};

