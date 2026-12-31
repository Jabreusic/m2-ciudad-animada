import {urbanSpec} from './urban.js';
import * as THREE from '../vendor/three.module.js';

const ink='#201d31', cream='#fff4db', gold='#ffca53', denim='#374363';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,u)=>a+(b-a)*u;
function mix(a,b,f){
 const channels=[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-f)+parseInt(b.slice(i,i+2),16)*f));
 return 'rgb('+channels.join(',')+')';
}

// Local 320x512 rig with multi-angle head/torso (front, 3/4, profile, back),
// V3 parametric anatomy, sculpted faces, 3-layer hair, and articulated limbs.
import {eyeMotion,mouthMotion} from './face-motion.js';
import {computeSkeleton,sampleTextViseme,getActorWidthFactor} from './character-v3.js';
import {buildHeadMetrics,buildFrontFacePath,buildProfileFacePath,drawEarShape,drawDoubleChin,drawNose,drawFaceDetails,drawExpandedFacialHair,drawStyledLips,drawHairBackLayer,drawHairSidesLayer,drawHairFrontLayer} from './character-face.js';
import {getObjectSpec} from './object-catalog.js';
import {handSlotForSide,buildSculptedFrontTorsoPath,buildSculptedProfileTorsoPath,drawAnatomyShading,drawDevilTail,resolveHandGesture,drawArticulatedHand} from './character-body.js';
import {drawOrganicArmV4,drawOrganicLegV4,drawTorsoCelShadingV4} from './character-limbs-v4.js';
import {drawExtendedProp} from './prop-art.js';
import {wantsUnifiedRig,unsupportedUnifiedReason,createUnifiedActorRenderer} from './animation-lab/rig3d/unified-renderer.js';

export function model(c,spec,index,onMuzzle){
 const {
  skin,color,cap,hair,style='short',pants,outfit='hoodie',glasses,earrings,
  gender='neutral',build='average',age='adult',facialHair='none',
  bottom='pants',shoes='sneakers',headwear:rawHeadwear,eyewear:rawEyewear,
  accessory='none',freckles=false
 }=spec;
 const skel=computeSkeleton(spec,index);
 const face=skel.face;
 const headM=buildHeadMetrics(face,skel);
 const headScaleX=headM.rx/62;
 const headwear=rawHeadwear||(cap?'cap':'none');
 const eyewear=rawEyewear||(glasses?'glasses':'none');
 const hasCap=headwear==='cap'||headwear==='propeller';
 const hasHijab=headwear==='hijab'||headwear==='hood'||headwear==='balaclava';
 const isFemale=skel.isFemale;
 const isMale=skel.isMale;
 const isKid=skel.isKid;
 const isElder=skel.isElder;
 const luna=index===1;
 const torsoScaleX=clamp(skel.shoulderHalf/47,.72,1.65);
 const kidHipDrop=skel.hipY-312;
 const kidTorsoY=skel.torsoHeightScale;
 const limbDelta=Math.round((skel.thighW-36)*.7);
 const headScale=skel.headScale;
 const seedHash=String(spec.id||spec.name||index).split('').reduce((a,ch)=>((a*31)+ch.charCodeAt(0))|0,index*17+3);
 let silMode=false;
 let useV4=spec.renderEngine==='v4';
 const SIL_COL='#121826';

 const jacket=outfit==='jacket', hoodie=outfit==='hoodie', tee=outfit==='tee', plainTee=outfit==='plainTee';
 const shortSleeve=tee||plainTee||outfit==='polo'||outfit==='jersey'||outfit==='crop'||outfit==='dress'||outfit==='overalls'||outfit==='school';
 const sleeveless=outfit==='tank';
 const labWhite='#f2f4f8';
 const shade=mix(skin,'#580e2a',.31);
 const skinFar=mix(skin,ink,.16);
 const dark=mix(color,ink,.36);
 const colorFar=mix(color,ink,.18);
 const light=mix(color,cream,.42);
 const shine=mix(hair,cream,.22);
 const pantsFar=mix(pants,ink,.24);
 const pantsHi=mix(pants,cream,.22);
 const sleeveColor=sleeveless||shortSleeve?skin:jacket||outfit==='vest'?cream:outfit==='doctor'?labWhite:color;
 const sleeveFar=sleeveless||shortSleeve?skinFar:jacket||outfit==='vest'?mix(cream,ink,.14):outfit==='doctor'?mix(labWhite,ink,.14):colorFar;
 const shoulderSleeve=outfit==='doctor'||outfit==='school'?labWhite:outfit==='overalls'?cream:color;
 const shoulderSleeveFar=outfit==='doctor'||outfit==='school'?mix(labWhite,ink,.16):outfit==='overalls'?mix(cream,ink,.16):colorFar;

 c.lineJoin=c.lineCap='round';
 function paint(p,fill,stroke=ink,w=5){
  if(silMode){
   if(fill){c.fillStyle=SIL_COL;c.fill(p);}
   if(stroke){c.strokeStyle=SIL_COL;c.lineWidth=w;c.stroke(p);}
   return;
  }
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p);}
 }
 const path=(d,...args)=>paint(new Path2D(d),...args);
 function oval(x,y,rx,ry,fill,stroke=null,w=4,rot=0){
  const p=new Path2D();p.ellipse(x,y,Math.max(.5,rx),Math.max(.5,ry),rot,0,Math.PI*2);
  paint(p,fill,stroke,w);
 }
 function line(a,b,w,col){
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=w;c.strokeStyle=silMode?SIL_COL:col;c.stroke();
 }
 const drawH={c,paint,path,oval,line};

 function drawBlink(t,mood){
  if(mood==='shock'||mood==='terrified'||mood==='jawDrop'||mood==='eyePop')return 0;
  const period=3.5+((Math.abs(seedHash)%15)*.14);
  const offset=(Math.abs(seedHash)%100)*.07;
  const cyc=(t*1.08+offset)%period;
  const pulse=(center,width)=>smoothstep(1-Math.abs(cyc-center)/width);
  const b1=pulse(period-.28,.095);
  const dbl=(Math.abs(seedHash+Math.floor(t/period))%3)===0?pulse(period-.09,.075):0;
  return Math.max(b1,dbl);
 }
 function resolveMood(expression,action,alarm){
  if(expression&&expression!=='auto')return expression;
  if(action==='panic')return 'terrified';
  if(action==='dramaticGasp')return 'jawDrop';
  if(action==='doubleTake')return 'shock';
  if(action==='faint')return 'exhausted';
  if(action==='eyebrowRaise')return 'suspicious';
  if(action==='slowClap')return 'sarcastic';
  if(action==='flex')return 'smirk';
  if(action==='interrupt')return 'determined';
  if(alarm||['fall','hitReact','knockback'].includes(action))return 'shock';
  if(action==='laugh'||action==='bellyLaugh')return 'laugh';
  if(['celebrate','dance','clap'].includes(action))return 'happy';
  if(action==='sad')return 'sad';
  if(action==='facepalm')return 'tired';
  if(action==='shrug')return 'confused';
  if(action==='punch')return 'angry';
  if(['aim','shoot','block','kick','combo','parry','clash','uppercut','salute'].includes(action))return 'determined';
  if(['takeCover','dodge','sneak','sneakLeft'].includes(action))return 'suspicious';
  return 'auto';
 }
 function faceTrack(pose,alarm){
  const old=pose.previousFace;
  const to={mood:resolveMood(pose.expression,pose.action,alarm),action:pose.action,speaking:pose.speaking};
  const from=old?{mood:resolveMood(old.expression,old.action,old.action==='shock'),action:old.action,speaking:old.speaking}:to;
  return {from,to,u:pose.faceBlend??1};
 }
 function eyelid(eye,blink){
  eye.height*=1-blink;
  eye.closed=Math.max(blink,eye.closed);
 }
 function clipIris(rx,ry){
  c.save();c.beginPath();c.ellipse(0,0,rx,ry,0,0,Math.PI*2);c.clip();
 }
 function browCurve(eye,w){
  const bs=face.browShape||'natural';
  const baseW=(isMale||isElder?5.6:4.3)*(face.browThickness||1);
  const bw=bs==='thin'?baseW*.65:bs==='thick'||bs==='bushy'?baseW*1.32:baseW;
  const col=bs==='bushy'||isElder?hair:ink;
  path('M'+(-w)+' '+eye.inner+' Q0 '+eye.arc+' '+w+' '+eye.outer,null,col,bw);
  if(bs==='bushy'){
   path('M'+(-w*.85)+' '+(eye.inner-2)+' Q0 '+(eye.arc-2.5)+' '+(w*.85)+' '+(eye.outer-2),null,ink,2);
  }
 }
 function restingMouth(faceTr,profile,yaw,t,pose){
  const mood=faceTr.u<.5?faceTr.from.mood:faceTr.to.mood;
  const realMouth=Number.isFinite(pose?.mouth)?pose.mouth:null;
  let vis=pose?.viseme||null;
  let lipOpen=realMouth;
  if(lipOpen===null&&(faceTr.to.speaking||pose?.action==='talk')&&pose?.cueText){
   const tv=sampleTextViseme(pose.cueText,pose.cueElapsed??pose.elapsed??0,pose.cueDuration??3,mood,index);
   if(tv){lipOpen=tv.open;vis=tv.viseme;}
  }
  const voice=Math.abs(Math.sin(t*(12.4+(Math.abs(seedHash)%5)*.6)+index*1.9)*Math.cos(t*4.1+index));
  const mouthVals=mouthMotion(faceTr.from,faceTr.to,faceTr.u,voice,face);
  drawStyledLips(drawH,{profile,yaw,face,skin,mix,ink,cream,mood,mouthVals,realMouth:lipOpen,viseme:vis});
 }
 function drawEmote(emote,t,headY){
  if(!emote||emote==='none')return;
  c.save();
  const bounce=Math.sin(t*7.5)*4;
  if(emote==='sweat'){
   const drop=(t*18)%14;
   c.translate(220,headY-12+drop);
   path('M0 -18 Q13 0 11 10 A11 11 0 1 1 -11 10 Q-13 0 0 -18Z','#7ae7ff',ink,3.5);
   oval(-3,6,2.5,5,'#ffffff');
  }else if(emote==='anger'){
   const s=1+.12*Math.sin(t*14);
   c.translate(218,headY-48);c.scale(s,s);
   path('M-16 -6 Q-6 -6 -6 -16 M6 -16 Q6 -6 16 -6 M16 6 Q6 6 6 16 M-6 16 Q-6 6 -16 6',null,'#ff4d5a',6);
   path('M-16 -6 Q-6 -6 -6 -16 M6 -16 Q6 -6 16 -6 M16 6 Q6 6 6 16 M-6 16 Q-6 6 -16 6',null,'#fff2f2',2);
  }else if(emote==='heart'){
   for(let k=0;k<2;k++){
    const ph=(t*.9+k*.5)%1, y=headY-42-ph*38, x=196+k*26+Math.sin(t*4+k)*6;
    c.save();c.globalAlpha=1-ph*.85;c.translate(x,y);c.scale(.75+k*.2,.75+k*.2);
    path('M0 10 C-18 -4 -18 -20 0 -10 C18 -20 18 -4 0 10Z','#ff5e8a',ink,3.5);
    c.restore();
   }
  }else if(emote==='stars'){
   for(let k=0;k<3;k++){
    const a=t*4.5+k*Math.PI*2/3;
    const x=160+Math.cos(a)*58, y=headY-66+Math.sin(a)*12;
    c.save();c.translate(x,y);c.rotate(t*3+k);
    path('M0 -11 L3 -3 11 -3 5 2 7 10 0 5 -7 10 -5 2 -11 -3 -3 -3Z',gold,ink,3);
    c.restore();
   }
  }else if(emote==='sparkle'){
   for(let k=0;k<4;k++){
    const ph=(t*1.6+k*.25)%1;
    const x=112+k*32+Math.sin(t*4+k)*8, y=headY-58-Math.sin(ph*Math.PI)*24;
    const sc=.55+.55*Math.sin(ph*Math.PI);
    c.save();c.translate(x,y);c.scale(sc,sc);
    path('M0 -16 Q3 -3 16 0 Q3 3 0 16 Q-3 3 -16 0 Q-3 -3 0 -16Z',k%2?'#fff288':'#9bf3ff',ink,2.5);
    c.restore();
   }
  }else if(emote==='music'){
   for(let k=0;k<2;k++){
    const ph=(t*.85+k*.5)%1, x=204+k*26+Math.sin(t*4+k)*8, y=headY-42-ph*42;
    c.save();c.globalAlpha=1-ph*.8;c.translate(x,y);c.rotate(Math.sin(t*5+k)*.18);
    c.font='900 34px Arial';c.textAlign='center';c.textBaseline='middle';
    c.lineWidth=6;c.strokeStyle=ink;c.strokeText(k?'♫':'♪',0,0);
    c.fillStyle=k?'#ff86c8':'#6ee8ff';c.fillText(k?'♫':'♪',0,0);
    c.restore();
   }
  }else if(emote==='idea'){
   const glow=.85+.15*Math.sin(t*12);
   c.translate(160,headY-84+bounce*.5);
   for(let k=0;k<6;k++){
    const a=-Math.PI*.85+k*Math.PI*.34;
    line([Math.cos(a)*20,Math.sin(a)*20-4],[Math.cos(a)*30*glow,Math.sin(a)*30*glow-4],4,'#ffe46b');
   }
   oval(0,-4,16,18,'#fff07a',ink,3.5);
   path('M-8 10 H8 V20 H-8Z','#b6c3d1',ink,3);
   oval(-4,-9,4,6,'#ffffff');
  }else if(emote==='sleep'){
   for(let k=0;k<3;k++){
    const ph=(t*.55+k*.33)%1, x=196+ph*34, y=headY-36-ph*46;
    c.save();c.globalAlpha=1-ph*.85;c.translate(x,y);
    const sz=Math.round(18+ph*16);
    c.font=`900 ${sz}px Arial`;c.textAlign='center';c.textBaseline='middle';
    c.lineWidth=5;c.strokeStyle=ink;c.strokeText('Z',0,0);
    c.fillStyle='#a6d8ff';c.fillText('Z',0,0);
    c.restore();
   }
  }else if(emote==='rainbow'){
   c.translate(160,headY-58+bounce*.4);
   const cols=['#ff5e73','#ffad42','#ffe45e','#62db86','#58b8ff','#b07bff'];
   cols.forEach((col,idx)=>{
    c.beginPath();c.arc(0,12,48-idx*5,Math.PI,0);
    c.lineWidth=5.5;c.strokeStyle=col;c.stroke();
   });
   oval(-42,14,13,9,'#ffffff',ink,3);oval(42,14,13,9,'#ffffff',ink,3);
  }else if(emote==='ghost'){
   const fy=Math.sin(t*4)*7;
   c.translate(218,headY-48+fy);
   path('M-18 14 V-8 A18 18 0 0 1 18 -8 V14 L11 8 L4 15 L-4 8 L-11 15Z','rgba(235,246,255,.9)',ink,3.5);
   oval(-6,-6,3.5,4.5,ink);oval(6,-6,3.5,4.5,ink);oval(0,3,3,4,ink);
  }else if(emote==='skull'){
   c.translate(218,headY-48+bounce*.5);
   oval(0,-4,17,15,'#ece8df',ink,3.5);
   path('M-10 8 H10 V17 H-10Z','#ece8df',ink,3);
   oval(-6,-5,4.5,4.5,ink);oval(6,-5,4.5,4.5,ink);
   line([-4,10],[-4,16],2.5,ink);line([4,10],[4,16],2.5,ink);
  }else if(emote==='scream'){
   c.translate(216,headY-46);
   for(let k=0;k<3;k++){
    const ph=(t*3.2+k*.33)%1;
    c.globalAlpha=1-ph;
    c.beginPath();c.arc(0,0,10+ph*34,-1.1,1.1);
    c.lineWidth=4.5*(1-ph*.5);c.strokeStyle='#ff4f5e';c.stroke();
   }
  }else if(emote==='target'){
   const pulse=1+.08*Math.sin(t*10);
   c.translate(218,headY-48);c.scale(pulse,pulse);
   oval(0,0,18,18,null,'#ff4050',4);oval(0,0,7,7,'#ff4050');
   line([-24,0],[-10,0],4,'#ff4050');line([10,0],[24,0],4,'#ff4050');
   line([0,-24],[0,-10],4,'#ff4050');line([0,10],[0,24],4,'#ff4050');
  }else if(emote==='boom'){
   const s=1+.1*Math.sin(t*14);
   c.translate(218,headY-48);c.scale(s,s);
   path('M0 -24 L7 -9 24 -14 13 -1 24 12 7 9 0 24 -7 9 -24 12 -13 -1 -24 -14 -7 -9Z','#ff9a2e',ink,3.5);
   path('M0 -13 L4 -4 13 -6 7 0 12 8 3 5 0 13 -3 5 -12 8 -7 0 -13 -6 -4 -4Z','#fff280',null);
  }else if(emote==='fire'){
   const fl=Math.sin(t*14)*3;
   c.translate(218,headY-46);
   path(`M0 -24 Q${18+fl} -6 14 10 Q0 22 -14 10 Q${-18-fl} -6 0 -24Z`,'#ff6624',ink,3.5);
   path(`M0 -10 Q${9-fl} 2 6 10 Q0 16 -6 10 Q${-9+fl} 2 0 -10Z`,'#ffe866',null);
  }else if(emote==='brokenHeart'){
   const s=Math.sin(t*5)*3;
   c.translate(218,headY-48+bounce*.4);
   path(`M${-2-s} 14 C${-22-s} -2 ${-22-s} -20 ${-2-s} -10 L${-5-s} -2 L${-1-s} 5Z`,'#e83c62',ink,3);
   path(`M${2+s} 14 C${22+s} -2 ${22+s} -20 ${2+s} -10 L${-1+s} -2 L${3+s} 5Z`,'#e83c62',ink,3);
  }else if(emote==='teardrop'){
   const drop=(t*16)%16;
   c.translate(218,headY-44+drop);
   path('M0 -20 Q14 2 11 12 A11 11 0 1 1 -11 12 Q-14 2 0 -20Z','#84e2ff',ink,3.5);
   oval(-3,6,2.5,5,'#ffffff');
  }else if(emote==='gasp'){
   c.translate(160,headY-58);
   for(let k=0;k<7;k++){
    const a=-Math.PI*.88+k*Math.PI*.128;
    const pulse=.8+.2*Math.sin(t*18+k);
    line([Math.cos(a)*46,Math.sin(a)*34],[Math.cos(a)*74*pulse,Math.sin(a)*54*pulse],4,'#fff4db');
   }
  }else{
   const txt=emote==='question'?'?':emote==='excl'?'!':'?!';
   const col=emote==='question'?'#ffd45e':emote==='excl'?'#ff5c5c':'#ff9944';
   c.translate(218,headY-52+bounce);
   c.font='900 42px Arial';c.textAlign='center';c.textBaseline='middle';
   c.lineWidth=8;c.strokeStyle=ink;c.strokeText(txt,0,0);
   c.fillStyle=col;c.fillText(txt,0,0);
  }
  c.restore();
 }

 // --- HEADWEAR HELPER (view: 'front'|'profile'|'back34'|'back') ---
 function drawHeadwear(view,yaw=0,t=0){
  if(!headwear||headwear==='none')return;
  if(silMode&&headwear!=='horns'&&headwear!=='ears')return;
  c.save();
  const hSX=clamp(headScaleX,.84,1.26), hSY=clamp((headM.botY-headM.topY)/130,.86,1.22);
  c.translate(0,(headM.topY+60)*.55);
  c.scale(hSX,hSY);
  if(headwear==='cap'||headwear==='propeller'){
   if(view==='back'){
    path('M-69 -12 Q-72 -84 0 -86 Q72 -84 69 -12 Q0 4 -69 -12Z',color,ink,5);
    path('M-58 -14 Q-44 -76 0 -84 Q44 -76 58 -14',null,dark,4);
    oval(0,-85,10,5,color,ink);
    path('M-24 -6 Q0 -26 24 -6Z',hair,ink,4);
    path('M-26 -8 H26',null,dark,7);
    path('M-10 -8 H10',null,cream,4);
   }else if(view==='back34'){
    const vx=lerp(-24,8,yaw);
    path(`M${34+vx*.5} -34 Q${70+vx} -40 ${84+vx} -28 Q${86+vx} -21 ${72+vx} -19 Q${50+vx*.5} -16 ${30+vx*.4} -22Z`,color,ink,5);
    path('M-68 -14 Q-70 -84 -6 -86 Q56 -84 58 -18 Q-6 4 -68 -14Z',color,ink,5);
    path('M-56 -16 Q-44 -76 -6 -84 Q34 -76 48 -20',null,dark,4);
    oval(-6,-85,10,5,color,ink);
    path('M-36 -8 Q-14 -26 6 -8Z',hair,ink,4);
    path('M-38 -10 H8',null,dark,7);
    path('M-22 -10 H-6',null,cream,4);
   }else if(view==='profile'){
    path('M-66 -16 Q-68 -84 -4 -86 Q48 -86 58 -34 L-54 -14Z',dark,ink,5);
    path('M-46 -18 Q-44 -76 -4 -84 Q48 -84 58 -34 Z',color,ink,5);
    oval(-4,-86,10,5,color,ink);
    path('M10 -34 Q68 -42 96 -28 Q100 -20 82 -17 Q46 -14 2 -20Z',color,ink,5);
    path('M18 -30 Q54 -35 84 -26',null,light,4);
    path('M24 -64 L36 -71 46 -62 34 -50Z',cream,ink,3);
   }else{
    const vExt=yaw*18;
    path(`M-71 -22 Q-74 -84 -10 -86 Q52 -89 63 -34 L-55 -14 Z`,dark);
    path(`M${-38-yaw*8} -26 Q${-39-yaw*6} -74 ${-10+yaw*6} -85 Q53 -88 63 -34 Z`,color);
    oval(-9+yaw*6,-86,10,5,color,ink);
    path(`M${-64+yaw*14} -23 Q${14+vExt*.5} -47 ${82+vExt} -36 Q${96+vExt} -31 ${78+vExt} -23 Q${47+vExt*.5} -14 ${-40+yaw*16} -13Z`,color);
    path(`M${-48+yaw*14} -24 Q${vExt*.4} -35 ${53+vExt*.7} -34`,null,light,4);
    const emX=yaw*14;
    path(`M${emX} -65 L${emX+14} -73 ${emX+28} -65 ${emX+14} -51Z`,cream,ink,3);
   }
   if(headwear==='propeller'){
    const px=view==='back'?0:view==='back34'||view==='profile'?-5:-9+yaw*6;
    const spin=Math.abs(Math.cos(t*14));
    line([px,-86],[px,-102],6,ink);line([px,-86],[px,-102],3,'#ffd54f');
    oval(px-22*spin,-102,22*spin+4,6,'#ff5e73',ink,3);
    oval(px+22*spin,-102,22*spin+4,6,'#52d1ff',ink,3);
    oval(px,-102,6,6,gold,ink,3);
   }
  }else if(headwear==='bow'){
   const bx=view==='profile'?-10:view==='back34'?-8:yaw*6;
   path(`M${bx} -76 Q${bx-36} -112 ${bx-44} -76 Q${bx-34} -52 ${bx} -72Z`,color,ink,4.5);
   path(`M${bx} -76 Q${bx+36} -112 ${bx+44} -76 Q${bx+34} -52 ${bx} -72Z`,color,ink,4.5);
   oval(bx,-74,11,11,light,ink,4);
  }else if(headwear==='ears'){
   const ox=view==='profile'||view==='back34'?-4:0;
   path(`M${-60+ox} -20 Q${-54+ox} -76 ${ox} -78 Q${54+ox} -76 ${60+ox} -20`,null,ink,10);
   path(`M${-60+ox} -20 Q${-54+ox} -76 ${ox} -78 Q${54+ox} -76 ${60+ox} -20`,null,color,5);
   for(const s of [-1,1]){
    const ex=ox+s*(view==='profile'?12:38);
    oval(ex,-84,18,18,color,ink,4.5);
    oval(ex,-84,10,10,light,null);
   }
  }else if(headwear==='beanie'){
   const ox=view==='profile'||view==='back34'?-6:0;
   path(`M${-68+ox} -16 Q${-66+ox} -94 ${ox} -96 Q${66+ox} -94 ${68+ox} -16 Q${ox} -4 ${-68+ox} -16Z`,color,ink,5);
   path(`M${-70+ox} -24 Q${ox} -34 ${70+ox} -24 L${68+ox} -6 Q${ox} 4 ${-68+ox} -6Z`,dark,ink,5);
   for(let k=-2;k<=2;k++)line([ox+k*22,-24],[ox+k*21,-7],3,color);
   oval(ox,-97,13,11,light,ink,4);
  }else if(headwear==='hat'){
   const ox=view==='profile'||view==='back34'?-4:yaw*4;
   path(`M${-94+ox} -24 Q${ox} -40 ${94+ox} -24 Q${ox} -6 ${-94+ox} -24Z`,dark,ink,5);
   path(`M${-54+ox} -26 L${-44+ox} -84 Q${ox} -96 ${44+ox} -84 L${54+ox} -26 Q${ox} -18 ${-54+ox} -26Z`,color,ink,5);
   path(`M${-52+ox} -36 Q${ox} -28 ${52+ox} -36 L${54+ox} -26 Q${ox} -18 ${-54+ox} -26Z`,gold,ink,3.5);
  }else if(headwear==='bandana'){
   const ox=view==='profile'||view==='back34'?-4:0;
   path(`M${-64+ox} -20 Q${ox} -36 ${64+ox} -20 L${62+ox} -38 Q${ox} -52 ${-62+ox} -38Z`,color,ink,4.5);
   path(`M${-42+ox} -30 Q${ox} -39 ${42+ox} -30`,null,cream,3.5);
   if(view==='back'||view==='back34'||view==='profile'){
    const tx=view==='back'?0:view==='back34'?-34:-60;
    oval(tx,-28,9,9,dark,ink,3.5);
    path(`M${tx-4} -22 L${tx-18} 4 L${tx-4} -2Z M${tx+4} -22 L${tx+16} 8 L${tx+2} 0Z`,color,ink,3.5);
   }
  }else if(headwear==='headband'){
   const ox=view==='profile'||view==='back34'?-4:0;
   path(`M${-62+ox} -18 Q${-56+ox} -76 ${ox} -78 Q${56+ox} -76 ${62+ox} -18`,null,ink,14);
   path(`M${-62+ox} -18 Q${-56+ox} -76 ${ox} -78 Q${56+ox} -76 ${62+ox} -18`,null,color,8);
   if(view==='front')oval(26+yaw*10,-68,11,7,gold,ink,3,-.3);
  }else if(headwear==='hijab'){
   if(view==='back'||view==='back34'){
    path('M-70 -20 Q-72 -88 0 -88 Q72 -88 70 -20 L74 74 Q0 92 -74 74Z',color,ink,5);
    path('M-46 -40 Q0 -58 46 -40 M-52 24 Q0 42 52 24',null,dark,4);
   }else if(view==='profile'){
    path('M-68 -16 Q-70 -86 -4 -88 Q48 -88 56 -36 Q24 -42 12 -10 Q8 32 34 66 Q-10 86 -66 72Z',color,ink,5);
    path('M-46 52 Q-4 72 38 64 L32 82 Q-12 94 -62 78Z',dark,ink,4);
   }else{
    path('M-70 -18 Q-72 -88 0 -88 Q72 -88 70 -18 L72 68 Q0 88 -72 68Z',null,null);
    path('M-70 -18 Q-72 -88 0 -88 Q72 -88 70 -18 L68 58 Q46 72 34 64 Q56 26 56 -18 Q54 -58 0 -58 Q-54 -58 -56 -18 Q-56 26 -34 64 Q-46 72 -68 58Z',color,ink,5);
    path('M-54 54 Q0 76 54 54 L56 76 Q0 94 -56 76Z',dark,ink,4.5);
   }
  }else if(headwear==='crown'){
   const ox=view==='profile'||view==='back34'?-4:yaw*6;
   path(`M${-42+ox} -56 L${-48+ox} -96 L${-18+ox} -74 L${ox} -104 L${18+ox} -74 L${48+ox} -96 L${42+ox} -56 Q${ox} -48 ${-42+ox} -56Z`,gold,ink,4.5);
   oval(ox,-66,6,6,'#e84c6c',ink,2.5);
   oval(ox-22,-64,4.5,4.5,'#5ad6e8',ink,2);
   oval(ox+22,-64,4.5,4.5,'#5ad6e8',ink,2);
  }else if(headwear==='helmet'){
   const ox=view==='profile'||view==='back34'?-4:0;
   path(`M${-72+ox} -4 Q${-74+ox} -92 ${ox} -94 Q${74+ox} -92 ${72+ox} -4 Q${ox} -16 ${-72+ox} -4Z`,color,ink,5);
   path(`M${-12+ox} -92 Q${ox} -94 ${12+ox} -92 L${10+ox} -16 Q${ox} -14 ${-10+ox} -16Z`,cream,ink,3);
   if(view==='front'||view==='profile'){
    const vx=view==='profile'?36:yaw*12;
    path(`M${-46+vx} -16 Q${vx} -26 ${46+vx} -16 Q${40+vx} 2 ${vx} 4 Q${-40+vx} 2 ${-46+vx} -16Z`,'#26394d',ink,4);
    line([-22+vx,-12],[18+vx,-14],4,'rgba(255,255,255,.45)');
   }
  }else if(headwear==='hood'){
   if(view==='back'||view==='back34'){
    path('M-74 -16 Q-76 -96 0 -98 Q76 -96 74 -16 L78 76 Q0 94 -78 76Z',dark,ink,5);
    path('M-34 -72 Q0 -88 34 -72',null,color,4);
   }else if(view==='profile'){
    path('M-74 -16 Q-76 -94 -4 -98 Q54 -96 66 -34 Q28 -44 12 -6 Q6 36 32 70 Q-14 90 -74 74Z',dark,ink,5);
    path('M-8 -58 Q40 -52 54 -14 L18 12 Q8 -24 -8 -58Z','rgba(10,8,18,.52)',null);
   }else{
    path('M-74 -18 Q-76 -96 0 -98 Q76 -96 74 -18 L72 68 Q48 80 34 68 Q56 26 56 -18 Q54 -60 0 -62 Q-54 -60 -56 -18 Q-56 26 -34 68 Q-48 80 -72 68Z',dark,ink,5);
    path('M-54 -22 Q-52 -60 0 -62 Q52 -60 54 -22 Q0 -8 -54 -22Z','rgba(10,8,18,.55)',null);
   }
  }else if(headwear==='horns'){
   const ox=view==='profile'||view==='back34'?-4:yaw*4;
   for(const s of [-1,1]){
    const hx=ox+s*(view==='profile'?12:34);
    path(`M${hx-s*13} -52 Q${hx+s*8} -74 ${hx+s*22} -114 Q${hx+s*24} -78 ${hx+s*11} -48 Q${hx-s*2} -44 ${hx-s*13} -52Z`,'#a81e2d',ink,4.2);
    path(`M${hx-s*4} -62 Q${hx+s*8} -78 ${hx+s*16} -98`,null,'#d94854',2.5);
   }
  }else if(headwear==='tacticalHelmet'){
   const ox=view==='profile'||view==='back34'?-4:0;
   path(`M${-72+ox} -14 Q${-74+ox} -92 ${ox} -94 Q${74+ox} -92 ${72+ox} -14 Q${ox} -24 ${-72+ox} -14Z`,'#2f3b45',ink,5);
   path(`M${-62+ox} -34 Q${ox} -44 ${62+ox} -34`,null,'#495a69',5);
   if(view==='front'||view==='profile'){
    const vx=view==='profile'?44:yaw*14;
    path(`M${-16+vx} -68 H${16+vx} V-46 H${-16+vx}Z`,'#1f262e',ink,3.5);
    oval(vx-6,-56,5,5,'#4ef2a1',ink,2);oval(vx+6,-56,5,5,'#4ef2a1',ink,2);
   }
  }else if(headwear==='balaclava'){
   if(view==='back'||view==='back34'){
    path('M-68 -16 Q-70 -84 0 -86 Q70 -84 68 -16 L64 64 Q0 76 -64 64Z','#232630',ink,5);
   }else if(view==='profile'){
    path('M-64 -16 Q-66 -84 -4 -86 Q48 -84 56 -32 L58 64 Q16 74 -46 58Z','#232630',ink,5);
    path('M22 -4 H58 V24 H22Z',skin,ink,3);
   }else{
    path('M-66 -16 Q-68 -84 0 -86 Q68 -84 66 -16 L62 64 Q0 76 -62 64Z','#232630',ink,5);
    path(`M${-44+yaw*20} -4 H${44+yaw*12} V24 H${-44+yaw*20}Z`,skin,ink,3);
   }
  }else if(headwear==='headset'){
   const ox=view==='profile'||view==='back34'?-4:0;
   path(`M${-64+ox} 12 Q${-64+ox} -80 ${ox} -82 Q${64+ox} -80 ${64+ox} 12`,null,ink,10);
   path(`M${-64+ox} 12 Q${-64+ox} -80 ${ox} -82 Q${64+ox} -80 ${64+ox} 12`,null,'#3b4754',5);
   if(view==='profile'){
    oval(-22,14,15,19,'#2c3540',ink,4);
    path('M-16 26 Q12 46 38 44',null,ink,5);oval(40,44,5,4,'#4ef2a1',ink,2);
   }else{
    oval(-62+yaw*14,14,13,18,'#2c3540',ink,4);
    if(view==='front'){path(`M${-58+yaw*14} 26 Q${-28+yaw*14} 46 ${-4+yaw*18} 44`,null,ink,4.5);oval(-2+yaw*18,44,5,4,'#4ef2a1',ink,2);}
   }
  }else if(headwear==='beret'){
   const ox=view==='profile'||view==='back34'?-6:yaw*4;
   path(`M${-76+ox} -28 Q${-62+ox} -90 ${10+ox} -86 Q${76+ox} -80 ${64+ox} -34 Q${ox} -16 ${-76+ox} -28Z`,color,ink,5);
   path(`M${-62+ox} -28 Q${ox} -18 ${62+ox} -32`,null,dark,6);
   line([ox-2,-84],[ox+4,-96],5,ink);
  }else if(headwear==='veil'){
   c.save();c.globalAlpha=.72;
   if(view==='back'||view==='back34'){
    path('M-64 -58 Q0 -88 64 -58 L84 116 Q0 134 -84 116Z',color,ink,3.5);
   }else if(view==='profile'){
    path('M-18 -68 Q-76 -42 -84 104 Q-44 116 -22 86 Q-30 16 -12 -52Z',color,ink,3.5);
   }else{
    path('M-62 -56 Q0 -86 62 -56 L82 96 Q54 108 46 84 L54 -26 Q0 -52 -54 -26 L-46 84 Q-54 108 -82 96Z',color,ink,3.5);
   }
   c.restore();
  }else if(headwear==='tiara'){
   const ox=view==='profile'||view==='back34'?-4:yaw*6;
   path(`M${-38+ox} -58 Q${ox} -88 ${38+ox} -58 Q${ox} -64 ${-38+ox} -58Z`,'#e8eef5',ink,3.5);
   oval(ox,-74,5.5,5.5,'#9beeff',ink,2);
   oval(ox-18,-66,3.5,3.5,'#ffffff',ink,1.5);oval(ox+18,-66,3.5,3.5,'#ffffff',ink,1.5);
  }
  c.restore();
 }

 function drawMaskOverlay(view,yaw=0,shift=0){
  if(headwear!=='mask')return;
  if(view==='profile'){
   path('M28 -44 Q56 -42 62 0 L64 26 Q62 66 28 66 Q14 48 16 4 Q16 -30 28 -44Z','#f2efe8',ink,4.5);
   oval(42,10,9,11,ink);
   path('M44 46 Q52 44 58 47',null,ink,4);
   line([-20,10],[18,10],4,ink);
  }else if(view==='front'){
   c.save();c.translate(shift,0);
   const w=52*(1-yaw*.12);
   path(`M${-w} -24 Q${-w} -56 0 -58 Q${w} -56 ${w} -24 L${w-4} 22 Q${w-10} 66 0 68 Q${-w+10} 66 ${-w+4} 22Z`,'#f2efe8',ink,4.5);
   oval(-20,8,10,12,ink);oval(20,8,10,12,ink);
   path('M-18 44 Q0 54 18 44',null,ink,4.5);
   for(const sx of [-12,-4,4,12])line([sx,40],[sx,53],2.5,ink);
   for(const [dx,dy] of [[-18,-28],[18,-28],[-28,28],[28,28]])oval(dx,dy,3.2,3.2,'#b82b3a');
   c.restore();
  }
 }

 // --- FACIAL HAIR HELPER ---
 function drawFacialHair(view,yaw=0,shift=0){
  if(silMode)return;
  drawExpandedFacialHair(drawH,view,headM,yaw,shift,facialHair,hair,ink,isKid);
 }

 // --- EYEWEAR HELPER ---
 function drawEyewear(view,yaw=0,shift=0){
  if(silMode||!eyewear||eyewear==='none')return;
  const isSun=eyewear==='sunglasses', isRound=eyewear==='round', isVisor=eyewear==='visor', isGoggles=eyewear==='goggles';
  const lensFill=isSun?'rgba(20,24,36,.88)':isGoggles?'rgba(255,175,65,.62)':null;
  if(view==='back34'){
   line([45,11],[57,11],4,ink);
   return;
  }
  if(view==='profile'){
   if(isVisor){
    path('M18 0 H58 L54 22 H20Z','rgba(48,232,255,.82)',ink,4);
    line([24,6],[50,6],3,'#ffffff');
   }else if(isSun||isGoggles){
    path('M24 2 H51 L49 22 Q36 25 24 18Z',lensFill,ink,isGoggles?5.5:4);
    line([29,6],[37,16],3,'rgba(255,255,255,.55)');
   }else{
    oval(37,12,isRound?15:14,isRound?16:19,null,ink,4);
   }
   line([-18,12],[23,12],isVisor||isGoggles?6:4,ink);
   return;
  }
  if(isVisor){
   const w=48*(1-yaw*.14);
   path(`M${-w} -2 Q0 -8 ${w} -2 L${w-4} 22 Q0 28 ${-w+4} 22Z`,'rgba(48,232,255,.82)',ink,4.5);
   line([-w+10,5],[w-10,5],3.5,'rgba(255,255,255,.78)');
   return;
  }
  // front / 3/4 (drawn in shifted face coordinates)
  for(const side of [-1,1]){
   const far=side>0&&yaw>.15;
   const ex=side*(far?26-yaw*7:26-yaw*2);
   const scaleX=far?1-yaw*.26:1;
   c.save();c.translate(ex,13);c.scale(scaleX,1);
   if(isSun){
    path('M-22 -12 H22 L19 10 Q0 16 -19 10Z',lensFill,ink,4);
    line([-12,-8],[-2,6],3,'rgba(255,255,255,.45)');
   }else if(isGoggles){
    oval(0,0,22,17,lensFill,ink,5.5);
    line([-10,-6],[0,6],3,'rgba(255,255,255,.55)');
   }else if(isRound){
    oval(0,0,20,20,null,ink,4);
   }else{
    oval(0,0,21,21,null,ink,4);
   }
   c.restore();
  }
  const lx=-26+yaw*2+20, rx=(26-yaw*7)-20*(1-yaw*.26);
  line([lx,12],[rx,12],isGoggles?6:4,ink);
 }

 // --- HEAD: BACK VIEW ---
 function headBack(hairSway,pitchY=0){
  const hideHair=silMode?false:hasHijab;
  const rx=headM.rx+6, ry=(headM.botY-headM.topY)*.54;
  if(!hideHair){
   for(const s of [-1,1])drawEarShape(drawH,s*(headM.cheekHalf+2),15+pitchY*.45,s,face,skin,shade,ink,!silMode&&earrings,gold);
  }
  // Skull & neck
  oval(0,-4,rx,ry,style==='bald'?skin:hair,ink,6);
  const nw=clamp(skel.neckWidth*1.45,26,56);
  path(`M${-nw} ${headM.botY-20+pitchY*.35} Q0 ${headM.botY-6+pitchY*.35} ${nw} ${headM.botY-20+pitchY*.35} L${nw*.92} ${headM.botY-2+pitchY*.35} Q0 ${headM.botY+10+pitchY*.35} ${-nw*.92} ${headM.botY-2+pitchY*.35}Z`,skin,ink,5);
  drawHairBackLayer(drawH,'back',headM,0,0,hairSway,spec,hair,shine,ink,gold,hideHair);
  drawHeadwear('back');
 }

 // --- HEAD: 3/4 BACK VIEW (continuously parameterized by backYaw in [0=near-back .. 1=near-profile]) ---
 function headBack34(hairSway,backYaw=.55,pitchY=0){
  const hideHair=silMode?false:hasHijab;
  const cheekX=lerp(-16,6,backYaw);
  const skullX=lerp(-2,-10,backYaw);
  const earX=lerp(-headM.cheekHalf,-headM.cheekHalf*.68,backYaw);
  const rx=headM.rx+3, ry=(headM.botY-headM.topY)*.53;
  c.save();c.translate(cheekX,pitchY*.35);
  path(`M18 ${headM.topY+24} Q${headM.cheekHalf-4} ${headM.topY+22} ${headM.cheekHalf} 2 Q${headM.cheekHalf} 24 ${headM.cheekHalf+5} 30 Q${headM.cheekHalf-4} 36 ${headM.jawHalf+6} 46 Q${headM.jawHalf} ${headM.botY-4} 16 ${headM.botY-2} L-10 ${headM.botY-14}Z`,skinFar,ink,5);
  c.restore();
  const nw=clamp(skel.neckWidth*1.2,24,48);
  path(`M${-nw} ${headM.botY-20+pitchY*.3} Q0 ${headM.botY-6+pitchY*.3} ${nw} ${headM.botY-20+pitchY*.3} L${nw*.9} ${headM.botY-2+pitchY*.3} Q0 ${headM.botY+8+pitchY*.3} ${-nw*.9} ${headM.botY-2+pitchY*.3}Z`,skin,ink,5);
  oval(skullX,-8,rx,ry,style==='bald'?skin:hair,ink,6);
  drawHairBackLayer(drawH,'back34',headM,0,backYaw,hairSway,spec,hair,shine,ink,gold,hideHair);
  drawHeadwear('back34',backYaw);
  if(!hideHair){
   drawEarShape(drawH,earX,18+pitchY*.4,-1,face,skin,shade,ink,!silMode&&earrings,gold,.88);
  }
  if(backYaw>.22)drawEyewear('back34');
 }

 // --- HEAD: TRUE SIDE PROFILE (facing +x) ---
 function headProfile(t,alarm,pose,hairSway){
  const hideHair=silMode?false:hasHijab;
  const faceTr=faceTrack(pose,alarm);
  const mood=faceTr.u<.5?faceTr.from.mood:faceTr.to.mood;
  const blink=drawBlink(t,mood);
  // Layer 1: Back hair behind skull
  drawHairBackLayer(drawH,'profile',headM,1,0,hairSway,spec,hair,shine,ink,gold,hideHair);
  // Base skull volume
  oval(-8,-12,headM.rx,Math.max(58,(headM.botY-headM.topY)*.5),style==='bald'?skin:hair,ink,6);
  // Double chin (papada) under profile jawline
  drawDoubleChin(drawH,'profile',headM,1,face,skin,shade,ink);
  // Profile face contour with parametric nose, lips & chin
  const faceOutline=buildProfileFacePath(headM,face);
  path(faceOutline,shade,ink,5);
  if(!silMode){
   c.save();c.clip(new Path2D(faceOutline));
   oval(4,-4,headM.rx*.96,(headM.botY-headM.topY)*.52,skin);
   oval(30,30,11,6,mix(skin,'#ff6250',.32+(face.cheekFullness||0)*.14));
   c.restore();
  }
  path(faceOutline,null,ink,5);
  // Layer 2 & 3: Side hair (fades/sideburns/dreads) + Front hair (crown/curls/hairline)
  drawHairSidesLayer(drawH,'profile',headM,1,spec,hair,skin,mix,ink,gold,!silMode&&hasCap,hideHair,silMode?'none':headwear);
  drawHairFrontLayer(drawH,'profile',headM,1,spec,hair,shine,skin,mix,ink,!silMode&&hasCap,hideHair,silMode?'none':headwear);
  drawHeadwear('profile',0,t);
  if(!hideHair){
   drawEarShape(drawH,-22,16,-1,face,skin,shade,ink,!silMode&&earrings,gold);
  }
  if(silMode)return;

  // Facial hair, nose accent & details in profile
  drawFacialHair('profile');
  drawNose(drawH,'profile',1,face,skin,shade,ink);
  drawFaceDetails(drawH,'profile',headM,1,face,skin,shade,ink,mix,freckles,isElder);

  // Profile eye
  const isTerrified=mood==='terrified', isPossessed=mood==='possessed', isCreepy=mood==='creepy';
  const isLaugh=mood==='laugh',isWink=mood==='wink',isStarstruck=mood==='starstruck';
  const pitch=clamp(pose.pitch??0,-.75,.95);
  const pitchY=clamp(pitch*11,-7.5,8.5);
  const shakeX=(pose.shakeX||0)*.4;
  if(pitch<-.16)path('M6 60 Q28 73 48 60',null,shade,4);
  const eye=eyeMotion(faceTr.from,faceTr.to,faceTr.u,true,1,face);
  if(eye.blush)oval(30+shakeX,30+pitchY*.5,14,8,mix(skin,'#ff4d5a',.52*eye.blush));
  c.save();c.translate(36*clamp(headScaleX,.9,1.12)+shakeX,12+pitchY);
  if(face.eyeTilt)c.rotate(face.eyeTilt*.6);
  if(!isPossessed&&!isTerrified)eyelid(eye,blink);
  if(eye.closed>.87){
   path(isLaugh||isWink?'M-9 2 Q1 -7 10 2':'M-8 1 Q1 5 9 1',null,ink,5);
  }else if(isPossessed){
   oval(0,0,10.5,14,'#e8ffff',ink,3.5);
   oval(0,0,5,7,'rgba(140,255,255,.7)');
  }else{
   const eyeS=(isKid?1.22:1)*(face.eyeSize||1)*(eye.pop?1.24:1);
   const eyeRx=(face.eyeShape==='almond'||face.eyeShape==='sharp'?10.5:9.5)*eyeS;
   const eyeRy=Math.max(2,eye.height*.96*eyeS);
   oval(0,0,eyeRx,eyeRy,'#fffcf4',ink,3);
   clipIris(eyeRx,eyeRy);
   const py=eye.gaze*.9+(pose.idleLookY||0)+(pose.gazeY||0);
   const jit=isTerrified||eye.pop?Math.sin(t*38)*1.5:0;
   const irisCol=face.eyeColor||ink;
   oval(3.2+jit,py,eye.pupil*.78*eyeS,Math.min(eye.iris,eye.height*.85)*eyeS,irisCol);
   if(face.eyeColor)oval(3.6+jit,py,eye.pupil*.44*eyeS,Math.min(eye.iris,eye.height*.85)*.55*eyeS,ink);
   if(isStarstruck)path('M3 -6 L5 -1 10 -1 6 2 8 7 3 4 -2 7 0 2 -4 -1 1 -1Z','#ffe45e',ink,1.4);
   else if(!isTerrified&&!isCreepy)oval(1.5,py-3.5,2.5,2.5,'white');
   c.restore();
   if(eye.lid>.06){
    const lidY=lerp(-eyeRy*.9,-eyeRy*.15,clamp(eye.lid,0,1));
    c.save();c.beginPath();c.ellipse(0,0,eyeRx+1,eyeRy+1,0,0,Math.PI*2);c.clip();
    path(`M${-eyeRx-2} ${lidY} H${eyeRx+2} V${-eyeRy-4} H${-eyeRx-2}Z`,skin,null);
    line([-eyeRx,lidY],[eyeRx,lidY],3.2,ink);
    c.restore();
   }
   if(isFemale){line([-8,-8],[-14,-12],4,ink);line([-9,-3],[-14,-5],3,ink);}
  }
  if(eye.tear){c.save();c.globalAlpha*=eye.tear;
   const ty=(t*24)%16;
   oval(2,14+ty,3.5,5.5,'#7de8ff',ink,1.5);c.restore();
  }
  browCurve(eye,10);
  c.restore();

  drawEyewear('profile');

  // Profile mouth (supports real audio lip-sync, text visemes & styled lips)
  c.save();c.translate(shakeX*.6,pitchY*.6);
  restingMouth(faceTr,true,0,t,pose);
  c.restore();
  drawMaskOverlay('profile');
 }

 // --- HEAD: FRONT TO 3/4 (yaw in [0, 0.82]) ---
 function headFront34(t,alarm,pose,yaw,hairSway){
  const hideHair=silMode?false:hasHijab;
  const {action}=pose;
  const celebrate=action==='celebrate';
  const faceTr=faceTrack(pose,alarm);
  const mood=faceTr.u<.5?faceTr.from.mood:faceTr.to.mood;
  const blink=drawBlink(t,mood);
  const shift=yaw*28;

  // Layer 1: Back hair behind head (puffs, bun, ponytail, afro, dreads)
  drawHairBackLayer(drawH,'front',headM,yaw,0,hairSway,spec,hair,shine,ink,gold,hideHair);
  // Base head hair silhouette
  oval(-yaw*4,-10,headM.rx+8-yaw*4,(headM.botY-headM.topY)*.53,style==='bald'?skin:hair,ink,6);
  // Ears (hidden by hijab)
  if(!hideHair){
   if(yaw<.72){
    const ex=headM.cheekHalf+2-yaw*14, er=1-yaw*.38;
    drawEarShape(drawH,ex,16,1,face,skinFar,shade,ink,!silMode&&earrings,gold,er);
   }
   const nearEx=-(headM.cheekHalf+2)+yaw*18;
   drawEarShape(drawH,nearEx,16,-1,face,skin,shade,ink,!silMode&&earrings,gold,1);
  }

  // Double chin (papada) behind lower jaw contour
  drawDoubleChin(drawH,'front',headM,yaw,face,skin,shade,ink);

  // Parametric face contour (headShape, jawShape, chinShape, cheekFullness, cheekbones)
  const faceOutline=buildFrontFacePath(headM,yaw,face);
  path(faceOutline,shade);
  if(!silMode){
   c.save();c.clip(new Path2D(faceOutline));
   oval(-8+yaw*10,-2,headM.cheekHalf*1.04,(headM.botY-headM.topY)*.52,skin);
   for(const side of [-1,1]){
    const bx=side*(headM.cheekHalf*.68)+shift*(side>0?.55:.85);
    oval(bx,29,(isKid?14:12)*(side>0?1-yaw*.22:1),isKid?7.5:6,mix(skin,'#ff6250',isKid?.48:.26+(face.cheekFullness||0)*.14));
   }
   c.restore();
  }
  path(faceOutline,null);

  // Layer 2 & 3: Sides hair (fades/braids/dreads/bob) + Front hair (curls/quiff/hairline)
  drawHairSidesLayer(drawH,'front',headM,yaw,spec,hair,skin,mix,ink,gold,!silMode&&hasCap,hideHair,silMode?'none':headwear);
  drawHairFrontLayer(drawH,'front',headM,yaw,spec,hair,shine,skin,mix,ink,!silMode&&hasCap,hideHair,silMode?'none':headwear);
  drawHeadwear('front',yaw,t);
  if(silMode)return;

  // Facial hair in front/3-4
  drawFacialHair('front',yaw,shift);

  // Facial features with perspective foreshortening on the far eye + vertical pitch + head shake
  const isTerrified=mood==='terrified', isPossessed=mood==='possessed', isCreepy=mood==='creepy';
  const isLaugh=mood==='laugh',isWink=mood==='wink',isInLove=mood==='inLove',isStarstruck=mood==='starstruck';
  const pitch=clamp(pose.pitch??0,-.75,.95);
  const pitchY=clamp(pitch*11,-7.5,8.5);
  const shakeX=pose.shakeX||0;
  if(pitch<-.16){
   path(`M${-24+shift*.5} ${headM.botY-8} Q${shift*.5} ${headM.botY+4} ${24+shift*.5} ${headM.botY-8}`,null,shade,4);
  }
  c.save();c.translate(shift+shakeX,pitchY);
  const baseEye=eyeMotion(faceTr.from,faceTr.to,faceTr.u,false,1,face);
  if(baseEye.blush){
   for(const side of [-1,1])oval(side*36,28,15,8,mix(skin,'#ff4d5a',.52*baseEye.blush));
  }
  drawFaceDetails(drawH,'front',headM,yaw,face,skin,shade,ink,mix,freckles,isElder);
  function gaze({action,mood}){
   if(action==='think')return 3.5;
   if(['suspicious','sarcastic','tired','melancholy'].includes(mood))return 4.5;
   if(['anxious','nervous','fear','terrified'].includes(mood))return Math.sin(t*5)*3;
   return yaw*4.2+(pose.idleLookX||0)+(pose.gazeX||0);
  }
  const lookX=clamp(lerp(gaze(faceTr.from),gaze(faceTr.to),faceTr.u),-6.5,6.5);
  const lookY=clamp(baseEye.gaze+(pose.idleLookY||0)+(pose.gazeY||0),-5.5,5.5);
  const esp=face.eyeSpacing||1;
  for(const side of [-1,1]){
   const eye=side===1?baseEye:eyeMotion(faceTr.from,faceTr.to,faceTr.u,false,side,face);
   const far=side>0&&yaw>.15;
   const ex=side*(far?26*esp-yaw*7:26*esp-yaw*2);
   const scaleX=far?1-yaw*.26:1;
   c.save();c.translate(ex,13);c.scale(scaleX,1);
   if(face.eyeTilt)c.rotate(-side*face.eyeTilt);
   if(!isPossessed&&!isTerrified)eyelid(eye,blink);
   if(eye.closed>.87){
    path(isLaugh||celebrate||isWink?'M-10 2 Q0 -7 10 2':'M-10 1 Q0 6 10 1',null,ink,5);
   }else if(isPossessed){
    oval(0,0,14,17,'rgba(24,20,38,.45)');
    oval(0,0,12,15,'#ebffff',ink,3.5);
    oval(0,0,6,8,'rgba(120,255,255,.75)');
   }else if(isInLove){
    oval(0,0,12,14,'#fffcf4',ink,3);
    path('M0 8 C-11 -2 -11 -11 0 -5 C11 -11 11 -2 0 8Z','#ff4d84',ink,2);
    oval(-3,-3,2.2,2.2,'#ffffff');
   }else{
    const eyeS=(isKid?1.22:1)*(face.eyeSize||1)*(eye.pop?1.26:1);
    const eyeRx=(face.eyeShape==='almond'||face.eyeShape==='sharp'||face.eyeShape==='hooded'?13.2:12)*eyeS;
    const eyeRy=Math.max(2,eye.height*eyeS);
    if(face.eyeShape==='sharp'){
     path(`M${-eyeRx} 2 Q0 ${-eyeRy*1.15} ${eyeRx} ${-eyeRy*.3} Q${eyeRx*.4} ${eyeRy*1.05} ${-eyeRx} 2Z`,'#fffcf4',ink,3);
     c.save();c.clip(new Path2D(`M${-eyeRx} 2 Q0 ${-eyeRy*1.15} ${eyeRx} ${-eyeRy*.3} Q${eyeRx*.4} ${eyeRy*1.05} ${-eyeRx} 2Z`));
    }else{
     oval(0,0,eyeRx,eyeRy,'#fffcf4',ink,3);
     clipIris(eyeRx,eyeRy);
    }
    const jit=isTerrified||eye.pop?Math.sin(t*38+side)*1.6:0;
    const pr=eye.pupil*eyeS;
    const irisCol=face.eyeColor||ink;
    const irisH=Math.min(eye.iris,eye.height*.85)*eyeS;
    oval(lookX+jit,1+lookY,pr,irisH,irisCol);
    if(face.eyeColor)oval(lookX+jit,1+lookY,pr*.52,irisH*.58,ink);
    if(isStarstruck){
     path(`M${lookX} ${lookY-7} L${lookX+2.4} ${lookY-1.5} ${lookX+8} ${lookY-1.5} ${lookX+3.5} ${lookY+2} ${lookX+5.5} ${lookY+7.5} ${lookX} ${lookY+4} ${lookX-5.5} ${lookY+7.5} ${lookX-3.5} ${lookY+2} ${lookX-8} ${lookY-1.5} ${lookX-2.4} ${lookY-1.5}Z`,'#ffe45e',ink,1.4);
    }else if(!isTerrified&&!isCreepy){
     oval(lookX-2.2,lookY-3.8,2.9,2.9,'white');
     if(isKid)oval(lookX+3.4,lookY+3.2,1.8,1.8,'white');
    }
    c.restore();
    if(eye.lid>.06){
     const lidY=lerp(-eyeRy*.92,-eyeRy*.12,clamp(eye.lid,0,1));
     c.save();c.beginPath();c.ellipse(0,0,eyeRx+1,eyeRy+1,0,0,Math.PI*2);c.clip();
     path(`M${-eyeRx-2} ${lidY} H${eyeRx+2} V${-eyeRy-4} H${-eyeRx-2}Z`,skin,null);
     line([-eyeRx,lidY],[eyeRx,lidY],3.2,ink);
     c.restore();
     if(face.eyeShape==='hooded'){
      path(`M${-eyeRx*.85} ${lidY-3.2} Q0 ${lidY-5.5} ${eyeRx*.85} ${lidY-2.8}`,null,shade,2);
     }
    }
    if(isFemale){line([side*10,-7],[side*16,-11],4,ink);line([side*11,-2],[side*16,-4],3,ink);}
   }
   if(eye.tear){c.save();c.globalAlpha*=eye.tear;
    const ty=(t*24+side*5)%18;
    oval(0,15+ty,4,6,'#7de8ff',ink,1.6);c.restore();
   }
   c.scale(side,1);
   browCurve(eye,11.5);
   c.restore();
  }
  if(face.browShape==='unibrow'){
   path(`M${-16*esp} ${13+baseEye.inner} Q0 ${13+baseEye.inner+2} ${16*esp} ${13+baseEye.inner}`,null,ink,5.2*(face.browThickness||1));
  }
  drawEyewear('front',yaw,0);
  drawNose(drawH,'front',yaw,face,skin,shade,ink);

  // Expressive & multi-phoneme mouth (real audio, text viseme, or expression-varied speech!)
  restingMouth(faceTr,false,yaw,t,pose);
  c.restore();
  drawMaskOverlay('front',yaw,shift);
 }

 // --- TORSO (front, 3/4, profile, back-3/4, back) ---
 function drawAccessory(view,yaw=0,dx=0){
  if(!accessory||accessory==='none')return;
  if(accessory==='backpack'){
   if(view==='back'){
    path('M-40 16 H40 Q48 16 48 26 V100 Q48 112 36 112 H-36 Q-48 112 -48 100 V26 Q-48 16 -40 16Z',dark,ink,5);
    path('M-30 58 H30 V96 H-30Z',light,ink,4);
    line([-24,68],[24,68],4,ink);
    path('M-14 16 Q0 0 14 16',null,ink,5);
   }else if(view==='back34'){
    path('M-44 16 H26 Q34 16 34 26 V100 Q34 112 22 112 H-40 Q-50 112 -50 100 V26 Q-50 16 -44 16Z',dark,ink,5);
    path('M-36 58 H20 V96 H-36Z',light,ink,4);
   }else if(view==='profile'){
    path('M-52 16 H-22 V106 H-52 Q-64 106 -64 92 V30 Q-64 16 -52 16Z',dark,ink,5);
    path('M-60 56 H-34 V92 H-60Z',light,ink,3.5);
   }else{
    for(const s of [-1,1]){
     path(`M${s*34} 8 Q${s*38} 56 ${s*32} 106`,null,ink,11);
     path(`M${s*34} 8 Q${s*38} 56 ${s*32} 106`,null,dark,6);
    }
   }
  }else if(accessory==='scarf'){
   if(view==='profile'){
    path('M-22 0 Q4 16 26 2 L24 22 Q2 34 -24 20Z',light,ink,4);
    path('M8 14 L24 68 L6 72 L-4 22Z',light,ink,4);
   }else if(view==='back'||view==='back34'){
    path('M-36 0 Q0 18 36 0 L34 22 Q0 36 -34 22Z',light,ink,4);
    path('M-10 18 L-18 68 L2 70 L8 20Z',light,ink,4);
   }else{
    c.save();c.translate(dx,0);
    path('M-34 0 Q0 22 34 0 L32 22 Q0 40 -32 22Z',light,ink,4);
    path('M6 18 L18 76 L0 80 L-8 22Z',light,ink,4);
    c.restore();
   }
  }else if(view==='front'){
   c.save();c.translate(dx,0);
   if(accessory==='chain'){
    path('M-22 10 Q0 42 22 10',null,gold,5);
    oval(0,30,6,6,gold,ink,2.5);
   }else if(accessory==='tie'){
    path('M-7 16 H7 L10 78 L0 94 L-10 78Z',dark,ink,3.5);
    path('M-9 10 H9 L5 20 H-5Z',light,ink,3);
   }else if(accessory==='bowtie'){
    path('M-20 8 L0 18 L-20 26Z M20 8 L0 18 L20 26Z',dark,ink,3.5);
    oval(0,18,6,6,light,ink,2.5);
   }
   c.restore();
  }
 }

 function torso(yaw,isProfile,isBack,isBack34,t=0,backYaw=.55,lean=0){
  const isDress=outfit==='dress', isCoat=outfit==='coat', isCrop=outfit==='crop';
  const isSuit=outfit==='suit', isShirt=outfit==='shirt', isVest=outfit==='vest';
  const isSweater=outfit==='sweater', isPolo=outfit==='polo', isJersey=outfit==='jersey';
  const isUniform=outfit==='uniform', isDoctor=outfit==='doctor', isTank=outfit==='tank';
  const isOveralls=outfit==='overalls', isPajamas=outfit==='pajamas', isHero=outfit==='superhero', isSchool=outfit==='school';
  const isCloak=outfit==='cloak', isTattered=outfit==='tattered', isGothic=outfit==='gothic';
  const isTactical=outfit==='tactical', isArmor=outfit==='armor', isGi=outfit==='gi', isLeather=outfit==='leather';
  const isGown=outfit==='gown', isTux=outfit==='tuxedo', isTrench=outfit==='trench', isCardigan=outfit==='cardigan';
  const bodyFill=silMode?SIL_COL:(isDoctor||isSchool?labWhite:isOveralls?cream:color);
  const hemFill=silMode?SIL_COL:(isDoctor||isSchool?mix(labWhite,ink,.16):isOveralls?pants:dark);
  const capeSway=Math.sin(t*6.5+index)*10;
  const nw=skel.neckWidth, nTop=-skel.neckLength-2;
  const bDrop=skel.bellyDrop;
  const hemW=Math.max(skel.waistHalf*1.02,skel.bellyHalf*.9);

  c.save();
  // Pure silhouette mode renders exact sculpted anatomy (zero clothing fluff, retains devil tail)
  if(silMode){
   if(isProfile){
    drawDevilTail(drawH,'profile',t,index,skel,SIL_COL,SIL_COL);
    path(buildSculptedProfileTorsoPath(skel),SIL_COL,SIL_COL,5);
    path(`M${-nw*.7} ${nTop} H${nw*.85} V10 Q0 20 ${-nw*.7} 10Z`,SIL_COL,SIL_COL,4);
   }else{
    const sx=isBack?1:isBack34?lerp(.96,.74,backYaw):(1-yaw*.14);
    c.scale(sx,1);
    drawDevilTail(drawH,isBack?'back':'front',t,index,skel,SIL_COL,SIL_COL);
    path(buildSculptedFrontTorsoPath(skel),SIL_COL,SIL_COL,5);
    path(`M${-nw} ${nTop} H${nw} V10 Q0 24 ${-nw} 10Z`,SIL_COL,SIL_COL,4);
   }
   c.restore();
   return;
  }

  if(isBack){
   if(isHero||isGothic){
    path(`M${-skel.shoulderHalf} 8 Q0 -6 ${skel.shoulderHalf} 8 L${Math.max(68,skel.bellyHalf+16)+capeSway} 174 Q${capeSway*.6} 192 ${-Math.max(68,skel.bellyHalf+16)+capeSway} 174Z`,isGothic?'#4a1222':dark,ink,5);
    if(isHero)path('M-34 10 Q0 24 34 10',null,gold,6);
   }
   if(hoodie)path(`M${-skel.shoulderHalf} 38 Q${-skel.shoulderHalf*1.5} -12 -28 -16 H28 Q${skel.shoulderHalf*1.5} -12 ${skel.shoulderHalf} 38Z`,dark);
   let torsoShell=null;
   if(isCrop){
    torsoShell=buildSculptedFrontTorsoPath(skel,{crop:true});
    path(torsoShell,bodyFill);
    path(`M${-skel.bellyHalf*.9} 84 Q0 94 ${skel.bellyHalf*.9} 84 L${hemW} ${118+bDrop*.5} Q0 ${128+bDrop*.5} ${-hemW} ${118+bDrop*.5}Z`,skin,ink,4);
   }else if(isCoat||isCloak||isTrench){
    torsoShell=buildSculptedFrontTorsoPath(skel,{coat:true});
    path(torsoShell,bodyFill);
    if(isCoat||isTrench){line([0,116],[0,178],4,dark);path(`M${-skel.bellyHalf*.92} 84 Q0 92 ${skel.bellyHalf*.92} 84`,null,dark,10);}
    if(isCloak)path(`M${-skel.shoulderHalf*.75} 16 L${-skel.bellyHalf*.85} 176 M${skel.shoulderHalf*.75} 16 L${skel.bellyHalf*.85} 176`,null,dark,3.5);
   }else if(isTattered){
    torsoShell=buildSculptedFrontTorsoPath(skel,{tattered:true});
    path(torsoShell,bodyFill);
   }else if(isDress||isGown){
    torsoShell=buildSculptedFrontTorsoPath(skel,{dress:isDress,gown:isGown});
    path(torsoShell,bodyFill);
    path(`M${-skel.waistHalf*.9} 84 Q0 92 ${skel.waistHalf*.9} 84`,null,dark,7);
   }else if(!isHero){
    torsoShell=buildSculptedFrontTorsoPath(skel,{fitted:jacket||isSuit});
    path(torsoShell,bodyFill);
    path(`M${-hemW} ${109+bDrop*.6} Q0 ${116+bDrop*.75} ${hemW} ${109+bDrop*.6} L${hemW} ${124+bDrop*.65} Q0 ${132+bDrop*.8} ${-hemW} ${124+bDrop*.65}Z`,hemFill);
   }
   if(useV4&&torsoShell){
    drawTorsoCelShadingV4(c,torsoShell,{view:'back',skel,shadowCol:dark,hiCol:light,lean,silMode});
    path(torsoShell,null,ink,5);
   }
   // Back-specific outfit details (no front-only chest plates!)
   if(isOveralls){
    path(`M${-skel.bellyHalf*.88} 58 H${skel.bellyHalf*.88} L${hemW} ${124+bDrop*.5} Q0 ${136+bDrop*.6} ${-hemW} ${124+bDrop*.5}Z`,pants,ink,4.5);
    line([-26,8],[-26,62],12,ink);line([-26,8],[-26,62],6,pants);
    line([26,8],[26,62],12,ink);line([26,8],[26,62],6,pants);
   }else if(isPajamas){
    for(const [sx,sy] of [[-24,42],[20,38],[0,76],[-26,92],[26,88]])oval(sx,sy,5,5,gold);
   }else if(isTactical){
    path(`M${-skel.shoulderHalf*.7} 18 H${skel.shoulderHalf*.7} L${skel.waistHalf*.8} 102 H${-skel.waistHalf*.8}Z`,'#232b34',ink,4);
    path('M-24 34 H24 V66 H-24Z','#34404d',ink,3);
   }else if(isArmor){
    path(`M${-skel.shoulderHalf*.78} 18 L${-skel.waistHalf*.55} 98 H${skel.waistHalf*.55} L${skel.shoulderHalf*.78} 18Z`,light,ink,4);
    line([0,22],[0,94],4,'#46f0ff');
   }else if(isGi){
    path(`M${-hemW} 86 H${hemW} V102 H${-hemW}Z`,'#22202c',ink,3.5);
   }else if(isLeather){
    path(`M${-skel.shoulderHalf*.7} 36 Q0 44 ${skel.shoulderHalf*.7} 36`,null,dark,4);
    path(`M${-hemW*.92} 106 H${hemW*.92}`,null,ink,8);
   }else if(isSchool){
    path('M-42 10 L-36 46 Q0 58 36 46 L42 10Z',color,ink,4);
   }
   path(`M${-nw} ${nTop} H${nw} V4 Q0 14 ${-nw} 4Z`,shade);
   if(hoodie){
    path('M-34 4 Q0 -12 34 4 L40 46 Q0 62 -40 46Z',dark,ink,4);
    path('M-24 14 Q0 24 24 14',null,color,4);
   }else if(jacket){
    path(`M${-hemW*.7} 114 H${hemW*.7}`,null,cream,4);
    path('M-22 6 Q0 18 22 6',null,light,5);
   }else if(tee||plainTee||isTank){
    path('M-22 4 Q0 14 22 4',null,plainTee?dark:cream,5);
   }else if(isJersey){
    c.font='900 34px Arial';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=cream;c.strokeStyle=ink;c.lineWidth=4;c.strokeText('10',0,62);c.fillText('10',0,62);
   }else if(isSweater){
    path(`M${-skel.bellyHalf*.9} 56 Q0 66 ${skel.bellyHalf*.9} 56`,null,light,10);
   }
   drawDevilTail(drawH,'back',t,index,skel,skin,ink);
   drawAccessory('back');
   c.restore();
   return;
  }

  if(isBack34){
   c.save();c.scale(lerp(.96,.74,backYaw),1);
   if(isHero||isGothic)path(`M${-skel.shoulderHalf} 8 Q0 -6 ${skel.shoulderHalf*.9} 8 L${Math.max(58,skel.bellyHalf+12)+capeSway} 172 Q${capeSway*.5} 188 ${-Math.max(64,skel.bellyHalf+14)+capeSway} 172Z`,isGothic?'#4a1222':dark,ink,5);
   if(hoodie)path(`M${-skel.shoulderHalf} 38 Q${-skel.shoulderHalf*1.45} -12 -26 -16 H26 Q${skel.shoulderHalf*1.3} -10 ${skel.shoulderHalf*.9} 36Z`,dark);
   let torsoShell=null;
   if(isCrop){
    torsoShell=buildSculptedFrontTorsoPath(skel,{crop:true});
    path(torsoShell,bodyFill);
    path(`M${-skel.bellyHalf*.88} 84 Q0 94 ${skel.bellyHalf*.88} 84 L${hemW} ${118+bDrop*.5} Q0 ${128+bDrop*.5} ${-hemW} ${118+bDrop*.5}Z`,skin,ink,4);
   }else if(isCoat||isCloak||isTrench){
    torsoShell=buildSculptedFrontTorsoPath(skel,{coat:true});
    path(torsoShell,bodyFill);
    if(isCoat||isTrench)path(`M${-skel.bellyHalf*.9} 84 Q0 92 ${skel.bellyHalf*.9} 84`,null,dark,10);
   }else if(isDress||isGown){
    torsoShell=buildSculptedFrontTorsoPath(skel,{dress:isDress,gown:isGown});
    path(torsoShell,bodyFill);
    path(`M${-skel.waistHalf*.85} 84 Q0 92 ${skel.waistHalf*.85} 84`,null,dark,7);
   }else if(!isHero){
    torsoShell=buildSculptedFrontTorsoPath(skel,{fitted:jacket||isSuit});
    path(torsoShell,bodyFill);
    path(`M${-hemW} ${109+bDrop*.6} Q0 ${116+bDrop*.75} ${hemW} ${109+bDrop*.6} L${hemW} ${124+bDrop*.65} Q0 ${132+bDrop*.8} ${-hemW} ${124+bDrop*.65}Z`,hemFill);
   }
   if(useV4&&torsoShell){
    drawTorsoCelShadingV4(c,torsoShell,{view:'back34',skel,shadowCol:dark,hiCol:light,lean,silMode});
    path(torsoShell,null,ink,5);
   }
   if(isOveralls){
    path(`M${-skel.bellyHalf*.85} 58 H${skel.bellyHalf*.82} L${hemW} ${124+bDrop*.5} Q0 ${136+bDrop*.6} ${-hemW} ${124+bDrop*.5}Z`,pants,ink,4.5);
    line([-24,8],[-24,62],12,ink);line([-24,8],[-24,62],6,pants);
   }else if(isPajamas){
    for(const [sx,sy] of [[-20,44],[16,42],[-6,82]])oval(sx,sy,5,5,gold);
   }
   path(`M${-nw*.9} ${nTop} H${nw*.9} V6 Q0 16 ${-nw*.9} 6Z`,shade);
   if(hoodie){
    path('M-40 4 Q-8 -12 24 4 L30 46 Q-8 62 -46 46Z',dark,ink,4);
    path('M-30 14 Q-8 24 14 14',null,color,4);
   }else if(jacket){
    path(`M${-hemW*.68} 114 H${hemW*.64}`,null,cream,4);
    path('M-24 6 Q-4 18 20 8',null,light,5);
   }else if(tee||plainTee||isTank){
    path('M-22 4 Q-4 14 18 4',null,plainTee?dark:cream,5);
   }
   drawDevilTail(drawH,'back',t,index,skel,skin,ink);
   drawAccessory('back34');
   c.restore();
   c.restore();
   return;
  }

  if(isProfile){
   drawDevilTail(drawH,'profile',t,index,skel,skin,ink);
   if(isHero||isGothic)path(`M-18 10 Q-58 76 ${-68+capeSway} 168 L${-26+capeSway*.5} 164 Q-16 86 -6 14Z`,isGothic?'#4a1222':dark,ink,4.5);
   if(hoodie)path(`M${-skel.profileBack*.4} 6 Q${-skel.profileBack-22} -12 ${-skel.profileBack-14} 24 Q${-skel.profileBack-4} 40 ${-skel.profileBack*.4} 34Z`,dark,ink,4);
   const fFront=skel.profileChest+skel.bellyFront;
   const bBack=skel.profileBack;
   let torsoShell=null;
   if(isCrop){
    torsoShell=buildSculptedProfileTorsoPath(skel,{crop:true});
    path(torsoShell,bodyFill,ink,5);
    path(`M${-bBack} 86 Q2 94 ${Math.max(28,fFront*.85)} 86 L${Math.max(28,fFront*.88)} ${118+bDrop*.5} Q2 ${126+bDrop*.6} ${-bBack} ${118+bDrop*.5}Z`,skin,ink,4);
   }else if(isCoat||isCloak||isTrench){
    torsoShell=buildSculptedProfileTorsoPath(skel,{coat:true});
    path(torsoShell,bodyFill,ink,5);
    if(isCoat||isTrench)path(`M${-bBack-2} 84 Q4 94 ${Math.max(34,fFront*.92)} 84`,null,dark,9);
   }else if(isDress||isGown){
    torsoShell=buildSculptedProfileTorsoPath(skel,{dress:isDress,gown:isGown});
    path(torsoShell,bodyFill,ink,5);
    path(`M${-bBack} 84 Q2 92 ${Math.max(26,fFront*.82)} 84`,null,dark,7);
   }else{
    torsoShell=buildSculptedProfileTorsoPath(skel);
    path(torsoShell,bodyFill,ink,5);
    const botY=108+bDrop*.7;
    path(`M${-bBack-2} ${botY} Q${skel.bellyFront*.35} ${botY+9+bDrop*.25} ${Math.max(30,fFront*.88)} ${botY} L${Math.max(28,fFront*.86)} ${botY+15} Q${skel.bellyFront*.3} ${botY+24+bDrop*.3} ${-bBack-2} ${botY+15}Z`,hemFill,ink,4);
   }
   if(useV4&&torsoShell){
    drawTorsoCelShadingV4(c,torsoShell,{view:'profile',skel,shadowCol:dark,hiCol:light,lean,silMode});
    path(torsoShell,null,ink,5);
   }
   drawAnatomyShading(drawH,'profile',skel,dark,ink);
   if(isOveralls){
    path(`M${-bBack} 56 H${Math.max(32,fFront*.88)} L${Math.max(30,fFront*.88)} ${120+bDrop*.5} Q2 ${128+bDrop*.6} ${-bBack} ${120+bDrop*.5}Z`,pants,ink,4);
    line([2,10],[12,60],11,ink);line([2,10],[12,60],5,pants);
    oval(14,62,4.5,4.5,gold,ink,2);
   }else if(isPajamas){
    for(const [sx,sy] of [[-6,44],[16,66],[0,92]])oval(sx,sy,4.5,4.5,gold);
   }else if(isHero){
    path(`M${-bBack} ${100+bDrop*.5} Q2 ${108+bDrop*.6} ${Math.max(34,fFront*.88)} ${100+bDrop*.5}`,null,gold,10);
   }else if(isGothic){
    path(`M${skel.profileChest-10} 6 L${skel.profileChest+4} 52 L${skel.profileChest-2} 6Z`,cream,ink,3);
    path(`M${-bBack} 10 L${-bBack-14} -24 L-4 -10Z`,'#4a1222',ink,4);
   }else if(isTactical){
    path(`M${-bBack*.85} 22 H${skel.profileChest*.95} V98 H${-bBack*.85}Z`,'#232b34',ink,4);
    path(`M4 58 H${skel.profileChest*.85} V86 H4Z`,'#2d3844',ink,3);
   }else if(isArmor){
    path(`M${-bBack*.85} 18 H${skel.profileChest*.98} L${skel.profileChest*.8} 96 H${-bBack*.75}Z`,light,ink,4);
    oval(skel.profileChest*.65,42,7,10,'#46f0ff',ink,2.5);
   }else if(isGi){
    path(`M${-bBack} 86 H${Math.max(32,fFront*.88)} V102 H${-bBack}Z`,'#22202c',ink,3.5);
   }else if(isLeather){
    path(`M${-bBack} 104 H${Math.max(32,fFront*.88)}`,null,ink,8);
    line([skel.profileChest*.3,24],[skel.profileChest*.6,96],3.5,'#cfd8e3');
   }else if(isSchool){
    path('M-12 10 L14 34 L28 14',color,ink,3.5);
   }
   path(`M${-nw*.72} ${nTop} H${nw*.88} V8 Q4 20 ${-nw*.72} 8Z`,shade,ink,4);
   if(jacket||isSuit||isTux){
    path(`M${skel.profileChest-10} 10 Q${fFront*.88} 56 ${fFront*.82} ${114+bDrop*.5} L${fFront*.92} ${114+bDrop*.5} Q${fFront*.98} 54 ${skel.profileChest} 12Z`,cream,ink,3);
    oval(skel.profileChest-12,50,7,8,gold,ink,3);
    path('M2 10 L18 22 L12 38',null,light,5);
   }else if(hoodie){
    path(`M14 ${82+bDrop*.4} H${Math.max(34,fFront*.85)} L${Math.max(32,fFront*.82)} ${102+bDrop*.5} H10Z`,dark,ink,3);
    path(`M${skel.profileChest-10} 14 L${skel.profileChest} 44`,null,cream,4);
   }else if(isDoctor){
    path(`M${skel.profileChest-12} 10 Q${fFront*.85} 56 ${fFront*.82} ${114+bDrop*.5} L${fFront*.92} ${114+bDrop*.5} Q${fFront*.98} 54 ${skel.profileChest} 12Z`,color,ink,3);
    path('M-4 6 Q10 26 24 14',null,'#2f3e52',5);
   }else if(isUniform){
    oval(skel.profileChest-8,42,7,9,gold,ink,2.5);
   }else if(tee||plainTee||isTank){
    path('M-8 6 Q10 22 26 10',null,plainTee?dark:cream,5);
   }
   drawAccessory('profile');
   c.restore();
   return;
  }

  // Front & 3/4 torso (sculpted silhouette + details shift with yaw)
  const sx=1-yaw*.14, dx=yaw*18;
  c.save();c.scale(sx,1);
  drawDevilTail(drawH,'front',t,index,skel,skin,ink);
  if(isHero||isGothic){
   const cw=Math.max(66,skel.bellyHalf+16);
   path(`M${-skel.shoulderHalf} 12 L${-cw+capeSway*.6} 166 Q0 182 ${cw+capeSway*.6} 166 L${skel.shoulderHalf} 12Z`,isGothic?'#4a1222':dark,ink,4.5);
  }
  if(isGothic){
   path(`M${-skel.shoulderHalf} 10 L${-skel.shoulderHalf-12} -30 L-16 -14 H16 L${skel.shoulderHalf+12} -30 L${skel.shoulderHalf} 10Z`,'#4a1222',ink,4.5);
  }
  if(hoodie)path(`M${-skel.shoulderHalf*.88} 40 Q${-skel.shoulderHalf*1.75} -8 -31 -12 L33 -12 Q${skel.shoulderHalf*1.75} -8 ${skel.shoulderHalf*.88} 40Z`,dark);
  let torsoShell=null;
  if(isCrop){
   torsoShell=buildSculptedFrontTorsoPath(skel,{crop:true});
   path(torsoShell,bodyFill);
   path(`M${-skel.bellyHalf*.9} 86 Q0 96 ${skel.bellyHalf*.9} 86 L${hemW} ${122+bDrop*.5} Q0 ${132+bDrop*.6} ${-hemW} ${122+bDrop*.5}Z`,skin,ink,4);
  }else if(isCoat||isCloak||isTrench){
   torsoShell=buildSculptedFrontTorsoPath(skel,{coat:true});
   path(torsoShell,bodyFill);
   if(isCoat||isTrench){path(`M${-skel.bellyHalf*.92} 84 Q0 92 ${skel.bellyHalf*.92} 84`,null,dark,10);oval(dx*.6,88,9,7,gold,ink,3);}
   if(isTrench){path('M-36 4 L-22 26 0 10 22 26 36 4',dark,ink,3.5);}
   if(isCloak){path('M-34 10 Q0 28 34 10',null,gold,4);line([dx*.5,18],[dx*.5,186],4,dark);}
  }else if(isTattered){
   torsoShell=buildSculptedFrontTorsoPath(skel,{tattered:true});
   path(torsoShell,bodyFill);
   path('M-30 42 L-10 52 M16 66 L34 74 M-26 84 H-8 V98 H-26Z',dark,ink,3);
  }else if(isDress||isGown){
   torsoShell=buildSculptedFrontTorsoPath(skel,{dress:isDress,gown:isGown});
   path(torsoShell,bodyFill);
   path(`M${-skel.waistHalf*.9} 84 Q0 94 ${skel.waistHalf*.9} 84`,null,isGown?gold:dark,8);
  }else{
   torsoShell=buildSculptedFrontTorsoPath(skel,{fitted:jacket||isSuit||isTux});
   path(torsoShell,bodyFill);
   path(`M${-hemW} ${109+bDrop*.6} Q0 ${116+bDrop*.78} ${hemW} ${109+bDrop*.6} L${hemW} ${124+bDrop*.68} Q0 ${133+bDrop*.85} ${-hemW} ${124+bDrop*.68}Z`,hemFill);
  }
  if(useV4&&torsoShell){
   drawTorsoCelShadingV4(c,torsoShell,{view:'front',skel,shadowCol:dark,hiCol:light,lean,silMode});
   path(torsoShell,null,ink,5);
  }
  drawAnatomyShading(drawH,'front',skel,dark,ink);
  path(`M${-nw+dx*.35} ${nTop} H${nw+dx*.35} V9 Q${dx*.35} 34 ${-nw+dx*.35} 9Z`,shade);

  c.save();c.translate(dx,0);c.scale((1-yaw*.12)*clamp(skel.shoulderHalf/47,.82,1.25),1);
  if(isOveralls){
   path('M-34 46 H34 L46 122 Q0 134 -46 122Z',pants,ink,4.5);
   path('M-24 66 H24 V92 Q0 98 -24 92Z',pantsHi,ink,3);
   line([-26,6],[-26,50],13,ink);line([-26,6],[-26,50],7,pants);
   line([26,6],[26,50],13,ink);line([26,6],[26,50],7,pants);
   oval(-26,50,5.5,5.5,gold,ink,2.5);oval(26,50,5.5,5.5,gold,ink,2.5);
  }else if(isPajamas){
   path('M-20 6 L-8 22 L0 14 L8 22 L20 6',light,ink,3.5);
   line([0,16],[0,114],3.5,dark);
   for(const by of [38,64,90])oval(0,by,3.5,3.5,cream,ink,2);
   for(const [sx,sy] of [[-26,44],[26,42],[-22,82],[24,78]])oval(sx,sy,5.5,5.5,gold);
  }else if(isHero){
   path('M-26 6 Q0 24 26 6',null,gold,6);
   oval(0,56,24,24,gold,ink,3.5);
   path('M0 37 L5 49 18 49 8 57 12 69 0 61 -12 69 -8 57 -18 49 -5 49Z',color,ink,2.5);
   path('M-49 102 Q0 110 49 102',null,gold,11);
   oval(0,106,10,8,cream,ink,3);
  }else if(isGothic){
   path('M-18 6 L0 56 L18 6Z',cream,ink,3.5);
   path('M-10 14 L0 32 L10 14 L0 48Z','#b01e34',ink,3);
   oval(0,22,6,6,gold,ink,2);
  }else if(isTactical){
   path('M-34 18 H34 L38 104 H-38Z','#232b34',ink,4);
   path('M-28 28 H28 V52 H-28Z','#34404d',ink,3);
   for(const px of [-24,0,24])path(`M${px-9} 64 H${px+9} V92 H${px-9}Z`,'#2d3844',ink,3);
   line([-28,4],[-28,22],10,ink);line([28,4],[28,22],10,ink);
  }else if(isArmor){
   path('M-40 16 L-18 54 H18 L40 16 L46 66 L26 106 H-26 L-46 66Z',light,ink,4);
   oval(0,42,12,12,'#46f0ff',ink,3);
   path('M-36 74 H36 M-26 92 H26',null,'#46f0ff',3.5);
  }else if(isGi){
   path('M-22 6 L12 88 M22 6 L-12 88',null,ink,5);
   path('M-50 86 H50 V102 H-50Z','#22202c',ink,3.5);
   path('M-8 100 L-20 132 M8 100 L20 132',null,'#22202c',9);
  }else if(isLeather){
   path('M-20 6 L-34 26 -14 48 M20 6 L34 26 14 48',dark,ink,4);
   line([-14,48],[18,112],4,'#cfd8e3');
   path('M-34 62 H-14 M16 56 H36',null,'#cfd8e3',3.5);
   path('M-46 106 H46',null,ink,9);oval(0,106,8,6,'#cfd8e3',ink,2.5);
  }else if(isSchool){
   path('M-30 6 L-18 32 L0 18 L18 32 L30 6',color,ink,4);
   path('M-16 22 L0 32 L-16 40Z M16 22 L0 32 L16 40Z','#e84d62',ink,3);
   oval(0,31,5,5,'#ff8596',ink,2);
   path('M-48 106 Q0 114 48 106',null,color,8);
  }else if(jacket){
   path('M-20 7 Q0 33 20 7 L14 116 H-14Z',cream,ink,4);
   path('M-22 3 L-35 18 -16 37 M22 3 L35 18 16 37',null,light,6);
   path('M-47 116 L-15 118 M15 118 L47 116',null,cream,4);
   oval(30,49,10,10,gold,ink,3);
   path('M-18 13 Q0 51 18 13',null,gold,4);oval(0,32,5,5,gold,ink,2);
  }else if(isSuit||isTux){
   path('M-20 6 L0 58 L20 6Z',cream,ink,4);
   path('M-20 6 L-34 28 -14 58 0 58 M20 6 L34 28 14 58 0 58',isTux?'#141620':null,isTux?ink:dark,5);
   if(isTux){
    path('M-16 14 L0 21 L-16 28Z M16 14 L0 21 L16 28Z','#141620',ink,2.5);
    oval(0,21,4,4,cream,ink,2);
   }else if(accessory!=='bowtie'&&accessory!=='tie'){
    path('M-5 16 H5 L7 50 L0 60 L-7 50Z',light,ink,2.5);
   }
   oval(0,74,4.5,4.5,ink);oval(0,96,4.5,4.5,ink);
   path('M18 36 H34 V42 H18Z',cream,ink,2);
  }else if(isCardigan){
   path('M-22 6 H22 L18 114 H-18Z',cream,ink,3.5);
   path('M-22 6 L-18 114 M22 6 L18 114',null,dark,5);
   for(const by of [38,62,86])oval(-14,by,3.5,3.5,dark,ink,1.5);
  }else if(isShirt){
   path('M-22 6 L-8 24 L0 14 L8 24 L22 6',light,ink,3.5);
   line([0,16],[0,114],4,dark);
   for(const by of [36,58,80,100])oval(0,by,3.5,3.5,cream,ink,2);
   path('M14 40 H34 V60 H14Z',dark,ink,3);
  }else if(isVest){
   path('M-18 6 L0 48 L18 6Z',cream,ink,3.5);
   path('M-22 6 L-10 22 L0 14 L10 22 L22 6',cream,ink,3.5);
   line([0,48],[0,114],3.5,dark);
   for(const by of [62,82,102])oval(0,by,4,4,gold,ink,2);
  }else if(isSweater){
   path('M-24 6 Q0 28 24 6',null,dark,8);
   path('M-49 52 Q0 62 49 52',null,light,12);
   path('M-50 68 Q0 78 50 68',null,cream,5);
  }else if(isPolo){
   path('M-22 6 L-10 24 L0 14 L10 24 L22 6',light,ink,3.5);
   path('M-5 16 H5 V44 H-5Z',light,ink,3);
   oval(0,26,3,3,cream,ink,1.5);oval(0,38,3,3,cream,ink,1.5);
  }else if(isJersey){
   path('M-24 6 L0 32 L24 6',null,cream,6);
   path('M-46 38 H46 V50 H-46Z',cream,ink,2.5);
   c.font='900 32px Arial';c.textAlign='center';c.textBaseline='middle';
   c.fillStyle=cream;c.strokeStyle=ink;c.lineWidth=4;c.strokeText('10',0,78);c.fillText('10',0,78);
  }else if(isUniform){
   path('M-22 6 L-8 24 L0 14 L8 24 L22 6',dark,ink,3.5);
   line([0,16],[0,112],4,ink);
   path('M-36 38 H-12 V60 H-36Z M12 38 H36 V60 H12Z',dark,ink,3);
   oval(24,28,8,10,gold,ink,2.5);
   path('M-44 10 H-24 M24 10 H44',null,gold,5);
  }else if(isDoctor){
   path('M-18 8 Q0 32 18 8 L14 114 H-14Z',color,ink,3.5);
   path('M-20 8 L-34 32 -16 58 M20 8 L34 32 16 58',null,mix(labWhite,ink,.25),4);
   // Stethoscope around neck
   path('M-20 4 Q-26 36 -14 54 M20 4 Q26 36 14 54',null,'#2f3e52',5);
   oval(14,58,7,7,'#b5c6d6',ink,2.5);
   path('M-38 78 H-16 V104 H-38Z M16 78 H38 V104 H16Z',mix(labWhite,ink,.08),ink,3);
  }else if(isCoat){
   path('M-22 6 L0 54 L22 6Z',dark,ink,3.5);
   path('M-22 6 L-38 30 -16 62 M22 6 L38 30 16 62',null,light,5);
   line([0,54],[0,176],4,dark);
  }else if(isDress){
   path('M-22 8 Q0 30 22 8',null,light,5);
  }else if(isTank||isCrop){
   path('M-22 6 Q0 34 22 6',null,cream,5);
  }else if(plainTee){
   path('M-24 6 Q0 34 24 6',null,dark,6);
   path('M-20 8 Q0 28 20 8',null,ink,3);
  }else if(tee){
   path('M-23 6 Q0 41 23 6',null,cream,6);
   oval(0,65,25,25,cream);path('M-16 66 L-3 78 16 52',null,dark,8);
  }else{
   path('M-41 7 L-8 24 H8 L41 7 M-17 21 L-19 47 M17 21 L19 43',null,cream,5);
   path('M-38 100 L-26 82 H26 L38 100',dark,ink,3);
   path('M2 39 H18 L6 56 H17 L-9 79 -3 62 H-16Z',cream,ink,3);
  }
  c.restore();
  drawAccessory('front',yaw,dx);
  c.restore();
  c.restore();
 }

 // Smooth, jitter-free 2-segment limb constraint:
 // Prevents anatomical overstretching without discontinuous sign-flips ("tembeleke").
 function constrainLimb(root,midHint,target,len1,len2){
  let dx=target[0]-root[0], dy=target[1]-root[1];
  let dist=Math.hypot(dx,dy);
  const maxD=len1+len2;
  let end=target;
  if(dist>maxD&&dist>.001){
   const s=maxD/dist;
   end=[root[0]+dx*s,root[1]+dy*s];
   dx*=s;dy*=s;dist=maxD;
  }
  // Keep joint close to its smooth artistic hint, gently pulled inside anatomical reach
  let mx=midHint[0], my=midHint[1];
  const d1=Math.hypot(mx-root[0],my-root[1]);
  if(d1>len1&&d1>.001){
   const s=len1/d1;
   mx=root[0]+(mx-root[0])*s;
   my=root[1]+(my-root[1])*s;
  }
  const d2=Math.hypot(mx-end[0],my-end[1]);
  if(d2>len2&&d2>.001){
   const s=len2/d2;
   mx=end[0]+(mx-end[0])*s;
   my=end[1]+(my-end[1])*s;
  }
  return {mid:[mx,my],end};
 }

 // --- LEG & SHOES ---
 function leg(side,bob,stride,lift,footRot,kneeBend,yaw,yawFull,isProfile,isBack,isFar,tuck,hipShiftX=0){
  const hipSpread=isBack?skel.hipSpread:lerp(skel.hipSpread,6,yawFull*yawFull);
  const footSpread=isBack?skel.footSpread:lerp(skel.footSpread,5,yawFull*yawFull);
  const hip=[160+hipShiftX+side*hipSpread,skel.hipY+bob];
  const rawFoot=[
   clamp(160+side*footSpread+stride,-80,400),
   clamp(skel.footY-lift-tuck*34,180,498)
  ];
  const kneeForward=(isProfile||yaw>.25?1:side)*(kneeBend+tuck*24+lift*.45);
  const kneeHint=[
   lerp(hip[0],rawFoot[0],.5)+kneeForward*.55,
   lerp(hip[1],rawFoot[1],.5)-lift*.26-tuck*16
  ];
  const cl=constrainLimb(hip,kneeHint,rawFoot,skel.upperLegLen,skel.lowerLegLen);
  const knee=cl.mid, foot=cl.end;
  const bareLower=silMode||bottom==='shorts'||bottom==='skirt'||outfit==='dress';
  const bareUpper=silMode||bottom==='skirt'||outfit==='dress';
  const upperCol=bareUpper?(isFar?skinFar:skin):(isFar?pantsFar:pants);
  const lowerCol=bareLower?(isFar?skinFar:skin):(isFar?pantsFar:pants);
  const thighW=skel.thighW;
  const calfW=skel.calfW;

  if(useV4){
   drawOrganicLegV4(c,{
    hip,knee,foot,side,isFar,isProfile,yaw,skel,
    upperCol,lowerCol,
    pantsCol:isFar?pantsFar:pants,
    pantsHi,pantsDark:dark,
    skinShadowCol:shade,
    pantsShadowCol:mix(pants,ink,.38),
    ink,silMode,silCol:SIL_COL,
    bareUpper,bareLower,bottom
   });
  }else{
   for(const [col,w] of [[ink,thighW+10],[upperCol,thighW]]){
    line(hip,knee,w,col);
   }
   for(const [col,w] of [[ink,calfW+8],[lowerCol,calfW]]){
    line(knee,foot,w,col);
   }
   if(!silMode&&!bareUpper&&!isFar){
    line([hip[0]-7,hip[1]+15],[knee[0]-7,knee[1]-5],5,bottom==='joggers'?cream:pantsHi);
   }
   if(!silMode&&bottom==='joggers'){
    const cuff=[lerp(knee[0],foot[0],.86),lerp(knee[1],foot[1],.86)];
    line(cuff,foot,calfW+2,ink);
    line(cuff,foot,calfW-4,isFar?pantsFar:dark);
   }
  }

  // Shoe (or clean anatomical foot in silhouette-only mode)
  c.save();c.translate(...foot);c.rotate(footRot);
  if(silMode){
   if(!isBack&&side<0&&yaw<.22)c.scale(-1,1);
   if(isBack)path('M-16 -10 H16 L18 14 Q0 17 -18 14Z',SIL_COL,SIL_COL,4);
   else path('M-16 -12 H12 L16 -2 Q38 0 36 13 H-18Z',SIL_COL,SIL_COL,4);
   c.restore();
   return;
  }
  const shoeBody=isFar?mix(cream,ink,.15):cream;
  const shoeAccent=isFar?colorFar:color;
  const bootCol=isFar?mix('#2f2938',ink,.25):'#3b3347';
  const formalCol=isFar?mix('#22202c',ink,.25):'#2b2738';
  if(isBack){
   if(shoes==='boots'){
    path('M-21 -30 H21 L23 15 Q0 19 -23 15Z',bootCol,ink,4);
    path('M-22 8 H22 V16 Q0 20 -22 16Z',ink,ink,3);
   }else if(shoes==='formal'||shoes==='heels'){
    path('M-18 -14 H18 L19 14 Q0 18 -19 14Z',formalCol,ink,4);
    if(shoes==='heels')path('M-6 10 H6 V22 H-6Z',formalCol,ink,3);
   }else if(shoes==='sandals'){
    path('M-18 -14 H18 L19 8 H-19Z',isFar?skinFar:skin,ink,3.5);
    path('M-20 6 H20 V15 Q0 18 -20 15Z',bootCol,ink,3.5);
   }else{
    path('M-20 -16 H20 L22 14 Q0 18 -22 14Z',shoeBody);
    path('M-18 -14 H18 V4 H-18Z',shoeAccent,null);
    path('M-22 6 H22 V15 Q0 19 -22 15Z',shoeBody,ink,4);
   }
  }else{
   if(side<0&&yaw<.22)c.scale(-1,1);
   if(shoes==='boots'){
    path('M-20 -34 H15 L18 -8 Q45 -2 42 15 H-22Z',bootCol,ink,4.5);
    path('M-22 7 H43 V16 Q8 20 -22 16Z',ink,ink,3);
    line([10,-22],[18,-22],3.5,cream);line([10,-13],[18,-13],3.5,cream);
   }else if(shoes==='formal'){
    path('M-19 -15 H14 L18 -6 Q46 -2 43 14 H-21Z',formalCol,ink,4);
    path('M6 -2 Q24 -2 34 6',null,'rgba(255,255,255,.32)',3);
    path('M-21 9 H43 V15 H-21Z',ink,ink,2.5);
   }else if(shoes==='heels'){
    path('M-18 -14 H10 L18 -2 Q44 4 42 14 H10 L-4 2 L-8 16 H-18Z',shoeAccent,ink,4);
    line([-13,2],[-13,16],5,ink);
   }else if(shoes==='sandals'){
    path('M-18 -14 H12 L18 -2 Q40 2 38 11 H-19Z',isFar?skinFar:skin,ink,3.5);
    path('M-20 8 H40 V15 Q8 18 -20 15Z',bootCol,ink,3.5);
    path('M-4 -4 Q12 -10 24 8',null,shoeAccent,6);
   }else{
    path('M-19 -19 H15 L18 -8 Q45 -4 41 14 H-21Z',shoeBody);
    path('M-18 -14 H7 L14 4 H-19Z',shoeAccent,null);
    path('M-21 6 H42 V16 Q8 20 -21 16Z',shoeBody,ink,4);
    line([13,-6],[20,-9],4,ink);
   }
  }
  c.restore();
 }

 // --- SKIRT / LONG SKIRT OVERLAY (when bottom is skirt or longSkirt and outfit isn't dress) ---
 function drawSkirt(bob,isProfile,yaw,hipShiftX=0){
  if(silMode||outfit==='dress'||(bottom!=='skirt'&&bottom!=='longSkirt'))return;
  const isLong=bottom==='longSkirt';
  const sx=(isProfile?.66:1-yaw*.14)*Math.max(.85,skel.waistHalf/46);
  const topY=skel.hipY-6+bob, botY=isLong?466+bob*.35:(skel.hipY+80+bob*.7);
  const topW=44, botW=isLong?66:62;
  c.save();c.translate(160+hipShiftX,0);c.scale(sx,1);
  path(`M${-topW} ${topY} Q0 ${topY+10} ${topW} ${topY} L${botW} ${botY} Q0 ${botY+16} ${-botW} ${botY}Z`,pants,ink,5);
  path(`M${-topW+4} ${topY} Q0 ${topY+8} ${topW-4} ${topY} L${topW-2} ${topY+12} Q0 ${topY+20} ${-topW+2} ${topY+12}Z`,pantsFar,ink,3);
  line([-18,topY+14],[-28,botY-4],3.5,pantsFar);
  line([18,topY+14],[28,botY-4],3.5,pantsFar);
  c.restore();
 }

 // --- ARM (explicit shoulder -> elbow -> hand target) ---
 // Draws upper arm first, then forearm on top so bent/foreshortened arms keep clear depth.
 function arm(shoulder,elbow,hand,side,isFar,opts={}){
  const col=silMode?SIL_COL:(isFar?sleeveFar:sleeveColor);
  const handCol=silMode?SIL_COL:(isFar?skinFar:skin);
  const cuffCol=isFar?mix(dark,ink,.2):dark;
  const upW=skel.upperArmW;
  const foreW=skel.forearmW;
  if(useV4){
   const isSkinArm=sleeveless||shortSleeve;
   const armShadow=isSkinArm?shade:(jacket||outfit==='vest'||outfit==='doctor'?mix(col,ink,.26):dark);
   const armHi=isSkinArm?'rgba(255,248,232,.42)':light;
   const sleeveSolidMatch=['tee','plainTee','hoodie','sweater','polo','shirt','coat','trench','cardigan','dress','gown','crop'].includes(outfit);
   drawOrganicArmV4(c,{
    shoulder,elbow,hand,side,isFar,skel,
    col,
    shoulderSleeveCol:isFar?shoulderSleeveFar:shoulderSleeve,
    cuffCol,
    shadowCol:armShadow,
    hiCol:armHi,
    sleeveShadowCol:dark,
    ink,silMode,silCol:SIL_COL,
    shortSleeve,sleeveless,
    hasLongCuff:!shortSleeve&&!sleeveless,
    seamBlend:sleeveSolidMatch&&!opts.behindTorso
   });
  }else{
   // Upper arm (shoulder -> elbow)
   line(shoulder,elbow,upW+10,ink);
   line(shoulder,elbow,upW,col);
   if(!silMode&&shortSleeve){
    const mid=[(shoulder[0]+elbow[0])*.48,(shoulder[1]+elbow[1])*.48];
    line(shoulder,mid,upW+9,ink);
    line(shoulder,mid,upW+2,isFar?shoulderSleeveFar:shoulderSleeve);
   }
   // Forearm (elbow -> hand) layered over upper arm for clean overlap
   line(elbow,hand,foreW+8,ink);
   line(elbow,hand,foreW,col);
   const cuff=[hand[0]*.72+elbow[0]*.28,hand[1]*.72+elbow[1]*.28];
   if(!silMode&&!shortSleeve&&!sleeveless){
    line(cuff,hand,foreW+6,ink);
    line(cuff,hand,foreW-2,cuffCol);
   }
  }
  if(!silMode&&accessory==='watch'&&opts.hand==='left'){
   const wr=[lerp(elbow[0],hand[0],.82),lerp(elbow[1],hand[1],.82)];
   oval(wr[0],wr[1],8,11,gold,ink,3);
  }
  if(silMode){
   const handScale=clamp(foreW/27,.82,1.28);
   drawArticulatedHand(drawH,hand,elbow,side,SIL_COL,SIL_COL,opts.gesture||'relaxed',opts,handScale);
   return;
  }
  if(opts.torch){
   c.save();c.translate(hand[0]-80,hand[1]-36);
   path('M60 35 L96 17 L107 38 L70 54Z',denim);
   path('M87 18 L106 7 L120 35 L99 42Z',gold);
   line([107,12],[116,31],8,cream);
   c.restore();
  }
  if(opts.prop==='phone'){
   c.save();c.translate(hand[0],hand[1]);c.rotate(-.25);
   path('M-12 -28 H14 V10 H-12Z',opts.color||'#1d2738',ink,4);
   path('M-8 -22 H10 V4 H-8Z',opts.powered===false?'#2b3544':'#8ce8ff',null);
   c.restore();
  }else if(opts.prop==='cup'){
   c.save();c.translate(hand[0]+8,hand[1]-6);
   path('M-14 -16 H14 L11 16 H-11Z','#fff4db',ink,4);
   path('M13 -10 Q24 -10 24 0 Q24 10 12 10',null,ink,4);
   path('M-13 -4 H13',null,color,5);
   const st=Math.sin((opts.t??0)*4)*3;
   path(`M-4 -22 Q${-8+st} -32 -2 -40 M5 -22 Q${9-st} -32 4 -40`,null,'rgba(255,255,255,.7)',3);
   c.restore();
  }else if(opts.prop==='bag'){
   c.save();c.translate(hand[0],hand[1]+4);
   path('M-14 0 Q0 -16 14 0',null,ink,4);
   path('M-22 2 H22 L26 48 H-26Z','#e89e55',ink,4);
   path('M-14 18 H14',null,cream,4);
   c.restore();
  }else if(opts.prop==='paper'){
   c.save();c.translate(hand[0]+8,hand[1]-10);c.rotate(.15);
   path('M-16 -24 H18 V16 H-16Z','#fffdf5',ink,3.5);
   line([-9,-12],[10,-12],3,'#8a99ad');line([-9,-2],[10,-2],3,'#8a99ad');line([-9,8],[4,8],3,'#8a99ad');
   c.restore();
  }else if(opts.prop==='mic'){
   c.save();c.translate(hand[0]+4,hand[1]-10);c.rotate(.35);
   line([0,14],[0,-16],9,ink);line([0,14],[0,-16],5,'#39475c');
   oval(0,-24,11,12,'#cbd6e2',ink,4);
   line([-9,-24],[9,-24],3,ink);
   c.restore();
  }else if(opts.prop==='umbrella'){
   c.save();c.translate(hand[0],hand[1]);
   if(opts.state==='closed'){
    line([0,18],[0,-76],7,ink);line([0,18],[0,-76],3.5,'#c7cdd6');
    path('M-9 -64 L0 -80 L9 -64 L5 4 H-5Z',opts.color||color,ink,3.5);
   }else{
    line([0,12],[0,-148],7,ink);line([0,12],[0,-148],3.5,'#c7cdd6');
    path('M-104 -138 Q0 -196 104 -138 Q52 -152 0 -138 Q-52 -152 -104 -138Z',opts.color||color,ink,5);
    path('M-42 -166 Q0 -182 42 -166',null,light,4);
   }
   c.restore();
  }else if(opts.prop==='money'){
   c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(-.18);
   path('M-22 -12 H22 V12 H-22Z','#62b56e',ink,3.5);
   oval(0,0,7,7,'#c8f0c0',ink,2);
   c.restore();
  }else if(opts.prop==='keys'){
   c.save();c.translate(hand[0]+6,hand[1]+6);
   oval(0,0,8,8,null,gold,4);
   line([0,8],[-6,24],4,'#cfd8e0');line([0,8],[7,22],4,'#b0bac4');
   c.restore();
  }else if(opts.prop==='box'){
   c.save();c.translate(hand[0]+6,hand[1]-4);
   path('M-24 -20 H24 V20 H-24Z','#c98d52',ink,4);
   line([-24,-4],[24,-4],3.5,ink);line([0,-20],[0,-4],3.5,'#e8c488');
   c.restore();
  }else if(opts.prop==='bottle'){
   c.save();c.translate(hand[0]+6,hand[1]-10);
   path('M-9 -4 H9 L11 22 H-11Z','#66c4b8',ink,3.5);
   path('M-5 -20 H5 V-4 H-5Z','#66c4b8',ink,3.5);
   path('M-6 -24 H6 V-19 H-6Z','#e86552',ink,2.5);
   c.restore();
  }else if(opts.prop==='gun'){
   c.save();c.translate(hand[0]+8,hand[1]-6);
   if(onMuzzle)onMuzzle(c.getTransform().transformPoint({x:36,y:-4}));
   path('M-10 12 L-4 -10 H36 V4 H10 L4 16Z','#2d3642',ink,3.5);
   line([4,-4],[32,-4],3,'#5c6b7c');
   if(opts.firing){
    const k=opts.firing;
    c.save();c.translate(42,-4);
    const r=26*k;
    c.fillStyle='rgba(255,215,90,.92)';
    c.beginPath();
    for(let p=0;p<8;p++){
     const a=p*Math.PI/4;
     const l=p%2?r*.45:r*1.2;
     const px=Math.cos(a)*l, py=Math.sin(a)*l;
     if(p===0)c.moveTo(px,py);else c.lineTo(px,py);
    }
    c.closePath();c.fill();
    oval(2,0,r*.35,r*.35,'#fffdf0');
    c.restore();
   }
   c.restore();
  }else if(opts.prop==='ball'){
   c.save();c.translate(hand[0]+8,hand[1]-6);
   oval(0,0,22,22,opts.color||'#ff6b6b',ink,4);
   path('M-16 -14 Q0 -4 16 -14 M-20 4 Q0 14 20 4',null,'#ffe45e',5);
   oval(-6,-7,5,4,'rgba(255,255,255,.65)');
   c.restore();
  }else if(opts.prop==='teddy'){
   c.save();c.translate(hand[0]+6,hand[1]-10);c.rotate(-.12);
   oval(-14,-28,8,8,'#b57545',ink,3);oval(14,-28,8,8,'#b57545',ink,3);
   oval(0,4,17,20,'#b57545',ink,3.5);oval(0,6,10,12,'#e8be92');
   oval(0,-18,16,15,'#b57545',ink,3.5);oval(0,-14,8,6,'#e8be92');
   oval(-5,-21,2.2,2.2,ink);oval(5,-21,2.2,2.2,ink);oval(0,-16,3,2.2,ink);
   path('M-9 -4 L0 1 L-9 5Z M9 -4 L0 1 L9 5Z','#e84d62',ink,2);
   c.restore();
  }else if(opts.prop==='balloon'){
   const sway=Math.sin((opts.t??0)*3.2)*10;
   c.save();c.translate(hand[0],hand[1]);
   path(`M0 0 Q${sway*.5} -46 ${sway} -94`,null,ink,3);
   oval(sway,-124,28,34,'#ff5e8a',ink,4);
   path(`M${sway-6} -90 L${sway} -96 L${sway+6} -90Z`,'#ff5e8a',ink,3);
   oval(sway-10,-136,7,11,'rgba(255,255,255,.55)',null,0,-.3);
   c.restore();
  }else if(opts.prop==='kite'){
   const sway=Math.sin((opts.t??0)*4)*12;
   c.save();c.translate(hand[0],hand[1]);
   path(`M0 0 Q${sway*.6} -42 ${sway+14} -86`,null,ink,2.5);
   c.translate(sway+14,-114);c.rotate(.2);
   path('M0 -34 L24 0 L0 34 L-24 0Z','#52c7ff',ink,4);
   path('M0 -34 L24 0 L0 0Z','#ffe45e',ink,2.5);
   path('M0 34 L-24 0 L0 0Z','#ff6b8b',ink,2.5);
   path('M0 34 Q14 52 2 70',null,'#ff9a3c',3.5);
   c.restore();
  }else if(opts.prop==='gift'){
   c.save();c.translate(hand[0]+6,hand[1]-6);
   path('M-22 -18 H22 V20 H-22Z','#ff6b8b',ink,4);
   path('M-25 -24 H25 V-12 H-25Z','#ff85a1',ink,3.5);
   path('M-5 -24 H5 V20 H-5Z','#ffe45e',ink,2.5);
   path('M0 -24 Q-16 -42 -18 -26 Q-12 -18 0 -24Z M0 -24 Q16 -42 18 -26 Q12 -18 0 -24Z','#ffe45e',ink,3);
   c.restore();
  }else if(opts.prop==='wand'){
   const glow=.8+.2*Math.sin((opts.t??0)*10);
   c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(.45);
   line([0,18],[0,-36],7,ink);line([0,18],[0,-36],3.5,'#ff85c0');
   c.save();c.translate(0,-42);c.scale(glow,glow);
   path('M0 -18 L5 -5 18 -5 8 3 12 16 0 8 -12 16 -8 3 -18 -5 -5 -5Z','#ffe866',ink,3);
   c.restore();
   c.restore();
  }else if(opts.prop==='book'){
   c.save();c.translate(hand[0]+8,hand[1]-8);c.rotate(-.12);
   path('M-20 -24 H18 Q24 -24 24 -18 V20 Q24 24 18 24 H-20Z','#4a8be0',ink,4);
   path('M-20 -24 H-12 V24 H-20Z','#2f5fa3',ink,3);
   path('M-6 -14 H16 V-4 H-6Z','#fff4db',ink,2.5);
   c.restore();
  }else if(opts.prop==='crayon'){
   c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(.5);
   path('M-7 -24 H7 V22 H-7Z','#ff5e5e',ink,3.5);
   path('M-7 -24 L0 -38 L7 -24Z','#ff5e5e',ink,3.5);
   path('M-7 -12 H7 V8 H-7Z','#201d31',null);
   c.restore();
  }else if(opts.prop==='magnifying'){
   c.save();c.translate(hand[0]+8,hand[1]-8);c.rotate(.35);
   line([0,18],[0,-8],9,ink);line([0,18],[0,-8],5,'#b86f42');
   oval(0,-28,20,20,'rgba(170,238,255,.65)',ink,5);
   path('M-9 -36 Q-2 -42 8 -34',null,'#ffffff',3.5);
   c.restore();
  }else if(opts.prop==='map'){
   c.save();c.translate(hand[0]+8,hand[1]-8);
   path('M-26 -22 L-8 -18 L8 -24 L26 -18 V18 L8 14 L-8 20 L-26 16Z','#f7e2b0',ink,3.5);
   path('M-16 -6 Q-2 -14 10 4',null,'#c95a42',3);
   line([8,-2],[18,8],3.5,'#d93838');line([18,-2],[8,8],3.5,'#d93838');
   c.restore();
  }else if(opts.prop==='guitar'){
   c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(-.55);
   line([0,-6],[0,-56],10,ink);line([0,-6],[0,-56],5,'#8a5634');
   oval(0,16,22,20,'#e89a4a',ink,4);oval(0,-4,15,14,'#e89a4a',ink,4);
   oval(0,12,7,7,'#3b2418',ink,2.5);
   c.restore();
  }else if(opts.prop==='icecream'){
   c.save();c.translate(hand[0]+4,hand[1]-8);c.rotate(.15);
   path('M-12 -4 L0 26 L12 -4Z','#e8b068',ink,3.5);
   oval(0,-14,15,13,'#ff8fb8',ink,3.5);
   oval(0,-26,12,11,'#fff2c2',ink,3.5);
   oval(2,-36,4.5,4.5,'#e8384f',ink,2);
   c.restore();
  }else if(opts.prop==='lollipop'){
   c.save();c.translate(hand[0]+4,hand[1]-6);c.rotate(.2);
   line([0,18],[0,-16],6,ink);line([0,18],[0,-16],3,'#ffffff');
   oval(0,-30,18,18,'#ff66a3',ink,4);
   path('M0 -30 Q10 -36 10 -26 Q10 -18 -4 -20 Q-12 -22 -10 -34',null,'#fff2a6',4);
   c.restore();
  }else if(opts.prop==='apple'){
   c.save();c.translate(hand[0]+4,hand[1]-6);
   oval(0,0,15,14,'#e84545',ink,3.5);
   line([0,-12],[2,-22],4,ink);
   oval(8,-19,7,4,'#5ec962',ink,2.5,-.4);
   oval(-5,-4,3.5,5,'rgba(255,255,255,.55)');
   c.restore();
  }else if(opts.prop==='cake'){
   c.save();c.translate(hand[0]+6,hand[1]-4);
   path('M-18 -4 H18 L14 18 H-14Z','#e8a258',ink,3.5);
   path('M-20 -4 Q-10 -20 0 -18 Q10 -20 20 -4 Q12 4 0 0 Q-12 4 -20 -4Z','#ff9ec4',ink,3.5);
   line([0,-18],[0,-30],5,'#66c7ff');
   oval(0,-36,4.5,7,'#ffe45e',ink,2);
   c.restore();
  }else if(opts.prop==='flower'){
   c.save();c.translate(hand[0]+4,hand[1]-4);c.rotate(.2);
   line([0,18],[0,-22],6,ink);line([0,18],[0,-22],3.5,'#52b858');
   for(let k=0;k<6;k++){
    const a=k*Math.PI/3;
    oval(Math.cos(a)*11,-28+Math.sin(a)*11,7,7,'#ff86c8',ink,2.5);
   }
   oval(0,-28,7,7,'#ffe45e',ink,2.5);
   c.restore();
  }else if(opts.prop==='lantern'){
   const flick=.85+.15*Math.sin((opts.t??0)*18);
   c.save();c.translate(hand[0]+4,hand[1]+20);
   oval(0,4,30*flick,30*flick,'rgba(255,205,90,.28)');
   path('M-12 -18 Q0 -34 12 -18',null,ink,4);
   path('M-16 -14 H16 L14 22 H-14Z','#323a46',ink,4);
   path('M-10 -8 H10 V16 H-10Z','#ffe484',ink,2.5);
   oval(0,6,5*flick,8*flick,'#fff9d6');
   c.restore();
  }else if(opts.prop==='candle'){
   const flick=.82+.18*Math.sin((opts.t??0)*22);
   c.save();c.translate(hand[0]+6,hand[1]-6);
   oval(0,-30,22*flick,22*flick,'rgba(255,190,75,.28)');
   path('M-8 -16 H8 V18 H-8Z','#f5efe0',ink,3.5);
   path('M0 -38 Q8 -24 0 -18 Q-8 -24 0 -38Z','#ffaa33',ink,2.5);
   oval(0,-24,3,5,'#fff7c2');
   c.restore();
  }else if(opts.prop==='knife'){
   c.save();c.translate(hand[0]+8,hand[1]-4);c.rotate(-.35);
   path('M-14 0 H6 V9 H-14Z','#2a2430',ink,3.5);
   path('M6 -2 L42 -6 Q34 9 6 9Z','#d6e0ea',ink,3.5);
   line([10,2],[32,0],2.5,'#ffffff');
   c.restore();
  }else if(opts.prop==='axe'){
   c.save();c.translate(hand[0]+8,hand[1]-8);c.rotate(.25);
   line([0,24],[0,-42],9,ink);line([0,24],[0,-42],5,'#8a5738');
   path('M2 -42 Q32 -48 30 -18 Q16 -22 2 -24Z','#c5d1dc',ink,3.5);
   c.restore();
  }else if(opts.prop==='skull'){
   c.save();c.translate(hand[0]+6,hand[1]-10);
   oval(0,-4,18,16,'#ece7dc',ink,3.5);
   path('M-11 8 H11 V18 H-11Z','#ece7dc',ink,3);
   oval(-6,-4,4.5,5,ink);oval(6,-4,4.5,5,ink);
   line([-4,10],[-4,17],2.5,ink);line([4,10],[4,17],2.5,ink);
   c.restore();
  }else if(opts.prop==='cross'){
   c.save();c.translate(hand[0]+6,hand[1]-10);
   path('M-5 -32 H5 V24 H-5Z','#d9a84e',ink,3.5);
   path('M-20 -16 H20 V-6 H-20Z','#d9a84e',ink,3.5);
   c.restore();
  }else if(opts.prop==='grimoire'){
   c.save();c.translate(hand[0]+8,hand[1]-8);c.rotate(-.12);
   path('M-20 -26 H20 V22 H-20Z','#382038',ink,4);
   oval(0,-2,11,11,null,'#c96bff',3);
   path('M0 -11 L6 6 -8 -4 8 -4 -6 6Z',null,'#c96bff',2);
   c.restore();
  }else if(opts.prop==='radio'){
   c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(-.1);
   line([8,-20],[10,-48],5,ink);
   path('M-13 -22 H14 V18 H-13Z','#2a3440',ink,3.5);
   path('M-8 -15 H9 V-3 H-8Z','#4a695c',ink,2);
   oval(-6,-10,2.5,2.5,Math.floor((opts.t??0)*4)%2?'#ff4040':'#5a1e1e');
   c.restore();
  }else if(opts.prop==='rifle'){
   c.save();c.translate(hand[0]+8,hand[1]-6);
   path('M-34 6 L-18 -8 H52 V4 H16 L12 22 H2 L4 4 H-14 L-26 16Z','#262e38',ink,3.5);
   line([52,-2],[78,-2],6,ink);line([52,-2],[76,-2],2.5,'#5e6d7e');
   path('M-2 -18 H22 V-8 H-2Z','#384454',ink,2.5);
   if(opts.firing){
    const k=opts.firing, r=32*k;
    c.save();c.translate(84,-2);
    c.fillStyle='rgba(255,215,90,.94)';
    c.beginPath();
    for(let p=0;p<8;p++){const a=p*Math.PI/4, l=p%2?r*.45:r*1.25;if(p===0)c.moveTo(Math.cos(a)*l,Math.sin(a)*l);else c.lineTo(Math.cos(a)*l,Math.sin(a)*l);}
    c.closePath();c.fill();oval(2,0,r*.35,r*.35,'#fffdf0');c.restore();
   }
   c.restore();
  }else if(opts.prop==='katana'){
   c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(-.45);
   line([0,24],[0,-4],8,ink);line([0,24],[0,-4],4,'#8f2232');
   line([-10,-4],[10,-4],5,gold);
   path('M-4 -4 Q-8 -66 2 -118 Q10 -66 4 -4Z','#e4eef7',ink,3);
   line([0,-10],[1,-102],2,'#ffffff');
   c.restore();
  }else if(opts.prop==='shield'){
   c.save();c.translate(hand[0]+14,hand[1]-4);
   path('M-28 -52 H28 V24 Q0 62 -28 24Z','#2a3644',ink,4.5);
   path('M-18 -36 H18 V-18 H-18Z','#7ad8ff',ink,3);
   path('M-22 6 H22',null,gold,6);
   c.restore();
  }else if(opts.prop==='grenade'){
   c.save();c.translate(hand[0]+6,hand[1]-4);
   oval(0,2,14,17,'#4b6147',ink,3.5);
   path('M-6 -15 H6 V-22 H-6Z','#707c86',ink,2.5);
   oval(11,-18,6,6,null,gold,3);
   c.restore();
  }else if(opts.prop==='bat'){
   c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(.4);
   path('M-5 16 L-4 -14 L-9 -76 Q0 -84 9 -76 L4 -14 L5 16Z','#b87a46',ink,4);
   line([-4,2],[4,2],4,ink);line([-4,10],[4,10],4,ink);
   c.restore();
  }else if(opts.prop==='briefcase'){
   c.save();c.translate(hand[0]+2,hand[1]+22);
   path('M-12 -18 Q0 -30 12 -18',null,ink,4);
   path('M-28 -16 H28 V22 H-28Z','#394452',ink,4);
   line([-28,-2],[28,-2],3,'#8e9cad');
   oval(-14,-2,4,4,gold,ink,2);oval(14,-2,4,4,gold,ink,2);
   c.restore();
  }else if(opts.prop==='detonator'){
   c.save();c.translate(hand[0]+6,hand[1]-6);
   path('M-12 -14 H12 V20 H-12Z','#36404d',ink,3.5);
   oval(0,-18,7,6,Math.floor((opts.t??0)*6)%2?'#ff3b48':'#9c1c26',ink,2.5);
   c.restore();
  }else if(opts.prop==='medkit'){
   c.save();c.translate(hand[0]+4,hand[1]+16);
   path('M-10 -18 Q0 -28 10 -18',null,ink,3.5);
   path('M-24 -16 H24 V20 H-24Z','#f2f6fa',ink,4);
   path('M-4 -8 H4 V12 H-4Z M-10 -2 H10 V6 H-10Z','#e83c4c',null);
   c.restore();
  }else if(opts.prop==='rose'){
   c.save();c.translate(hand[0]+4,hand[1]-4);c.rotate(.25);
   line([0,22],[0,-26],6,ink);line([0,22],[0,-26],3,'#3e9c4a');
   oval(8,-6,7,4,'#3e9c4a',ink,2,-.4);
   oval(0,-34,13,12,'#d92644',ink,3.5);
   path('M-6 -34 Q0 -42 6 -34 Q0 -28 -6 -34Z','#ff6b84',ink,2);
   c.restore();
  }else if(opts.prop==='ring'){
   const gl=.75+.25*Math.sin((opts.t??0)*10);
   c.save();c.translate(hand[0]+6,hand[1]-6);
   path('M-16 -2 H16 V16 H-16Z','#5e1a32',ink,3.5);
   path('M-16 -2 L-14 -18 H14 L16 -2Z','#7a2240',ink,3);
   oval(0,-4,8,8,null,gold,3.5);
   c.save();c.translate(0,-14);c.scale(gl,gl);
   path('M0 -8 L7 0 L0 6 L-7 0Z','#b8f4ff',ink,2);
   c.restore();
   c.restore();
  }else if(opts.prop==='letter'){
   c.save();c.translate(hand[0]+8,hand[1]-6);c.rotate(-.12);
   path('M-22 -14 H22 V16 H-22Z','#fff6e6',ink,3.5);
   path('M-22 -14 L0 4 L22 -14',null,ink,3);
   oval(0,3,6,6,'#d92b48',ink,2);
   c.restore();
  }else if(opts.prop==='photo'){
   c.save();c.translate(hand[0]+8,hand[1]-8);c.rotate(.1);
   path('M-18 -22 H18 V22 H-18Z','#fffdf8',ink,3.5);
   path('M-13 -17 H13 V10 H-13Z','#7ca6c4',ink,2);
   oval(0,-4,5,5,'#f4d0a4');
   c.restore();
  }else if(opts.prop==='tissue'){
   c.save();c.translate(hand[0]+6,hand[1]-4);
   path('M-16 -12 Q0 -20 18 -8 Q14 14 2 20 Q-14 12 -16 -12Z','#ffffff',ink,3.5);
   c.restore();
  }else if(opts.prop==='wine'){
   c.save();c.translate(hand[0]+6,hand[1]-8);
   line([0,2],[0,20],5,ink);line([-10,20],[10,20],5,ink);
   path('M-12 -22 H12 Q12 4 0 4 Q-12 4 -12 -22Z','rgba(235,248,255,.7)',ink,3.5);
   path('M-10 -8 H10 Q9 2 0 2 Q-9 2 -10 -8Z','#9e1b34',null);
   c.restore();
  }else if(opts.prop==='suitcase'){
   c.save();c.translate(hand[0]+2,hand[1]+26);
   path('M-14 -24 Q0 -36 14 -24',null,ink,4);
   path('M-30 -22 H30 V26 H-30Z','#8c5a3c',ink,4);
   line([-16,-22],[-16,26],5,'#593824');line([16,-22],[16,26],5,'#593824');
   c.restore();
  }else if(opts.prop==='bouquet'){
   c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(.18);
   path('M-14 -6 L0 26 L14 -6Z','#f2d8b3',ink,3.5);
   for(const [bx,by,bc] of [[-12,-14,'#e83c62'],[0,-22,'#ff7aa2'],[12,-14,'#e83c62'],[-6,-8,'#ffd54f'],[7,-8,'#ffffff']]){
    oval(bx,by,9,9,bc,ink,2.5);
   }
   c.restore();
  }else if(opts.prop==='wallet'){
   c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(-.15);
   path('M-18 -12 H18 V12 H-18Z','#5c3826',ink,3.5);
   path('M-14 -15 H12 V-10 H-14Z','#62b56e',ink,2);
   path('M6 -4 H19 V4 H6Z','#784c35',ink,2.5);
   c.restore();
  }else if(opts.prop==='watchProp'){
   c.save();c.translate(hand[0]+6,hand[1]-2);
   path('M-5 -20 H5 V20 H-5Z','#2d3440',ink,3);
   oval(0,0,10,10,gold,ink,3);oval(0,0,6.5,6.5,'#fffdf5',ink,1.5);
   line([0,0],[0,-4],2,ink);line([0,0],[3,2],2,ink);
   c.restore();
  }else if(opts.prop==='chainProp'){
   c.save();c.translate(hand[0]+4,hand[1]+4);
   path('M-10 -6 Q0 28 10 -6',null,ink,8);
   path('M-10 -6 Q0 28 10 -6',null,gold,4.5);
   oval(0,18,6,7,gold,ink,2.5);
   c.restore();
  }else if(opts.prop==='clothes'){
   c.save();c.translate(hand[0]+4,hand[1]+4);
   path('M-24 -14 H24 L20 18 H-20Z',color,ink,3.5);
   path('M-16 -14 Q0 -4 16 -14',null,cream,4);
   c.restore();
  }else if(opts.prop==='laptop'){
   c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(-.08);
   path('M-24 2 H24 L28 12 H-28Z','#9aa5b1',ink,3.5);
   path('M-22 -24 H22 V2 H-22Z','#2d3540',ink,3.5);
   path('M-18 -20 H18 V-2 H-18Z','#7ad7f0',null);
   c.restore();
  }else if(opts.prop==='cameraProp'){
   c.save();c.translate(hand[0]+6,hand[1]-4);
   path('M-20 -12 H-8 L-4 -18 H8 L12 -12 H20 V14 H-20Z','#2b313a',ink,3.5);
   oval(0,1,9,9,'#5c6b7a',ink,3);oval(0,1,4.5,4.5,'#8ce0ff',ink,1.5);
   oval(13,-7,3,3,'#ff5252',null);
   c.restore();
  }else if(opts.prop==='plate'){
   c.save();c.translate(hand[0]+4,hand[1]-4);
   oval(0,0,24,10,'#ffffff',ink,3.5);
   oval(0,-1,16,6,'#f0e6d2',ink,1.8);
   oval(-4,-4,7,5,'#d97a36',ink,2);oval(6,-3,6,4,'#52a84a',ink,2);
   c.restore();
  }else if(opts.prop==='pan'){
   c.save();c.translate(hand[0]+4,hand[1]-2);c.rotate(-.25);
   line([-28,0],[0,0],7,ink);line([-26,0],[-2,0],4,'#593824');
   oval(14,0,18,13,'#323842',ink,3.5);oval(14,0,12,8,'#4f5763',ink,1.8);
   c.restore();
  }else if(opts.prop==='broom'){
   c.save();c.translate(hand[0]+4,hand[1]);c.rotate(.22);
   line([0,-44],[0,34],7,ink);line([0,-42],[0,32],4,'#b87c4b');
   path('M-16 30 H16 L22 56 H-22Z','#e3b856',ink,3.5);
   line([-10,38],[-12,54],2,ink);line([0,38],[0,55],2,ink);line([10,38],[12,54],2,ink);
   c.restore();
  }else if(opts.prop==='wrench'){
   c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(-.55);
   path('M-6 -22 H6 V24 H-6Z','#aeb8c2',ink,3.5);
   oval(0,-24,11,10,'#aeb8c2',ink,3.5);
   path('M-4 -32 H4 V-21 H-4Z','#2b313a',null);
   c.restore();
  }else if(opts.prop==='dumbbell'){
   c.save();c.translate(hand[0]+4,hand[1]-2);c.rotate(.15);
   line([-18,0],[18,0],7,ink);line([-16,0],[16,0],4,'#b8c4cf');
   path('M-24 -12 H-14 V12 H-24Z','#2c323b',ink,3);
   path('M14 -12 H24 V12 H14Z','#2c323b',ink,3);
   c.restore();
  }else if(opts.prop==='trophy'){
   c.save();c.translate(hand[0]+4,hand[1]-10);
   path('M-12 18 H12 V26 H-12Z','#593824',ink,3);
   line([0,4],[0,18],7,ink);line([0,4],[0,18],4,gold);
   path('M-16 -20 H16 Q14 6 0 6 Q-14 6 -16 -20Z',gold,ink,3.5);
   path('M-16 -14 Q-24 -10 -15 -2',null,gold,3.5);
   path('M16 -14 Q24 -10 15 -2',null,gold,3.5);
   c.restore();
  }else if(opts.prop==='clipboard'){
   c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(.12);
   path('M-18 -24 H18 V22 H-18Z','#9e6b40',ink,3.5);
   path('M-14 -18 H14 V18 H-14Z','#fffdf5',ink,2);
   path('M-8 -28 H8 V-18 H-8Z','#8a96a3',ink,2.5);
   line([-9,-8],[9,-8],2,ink);line([-9,0],[9,0],2,ink);line([-9,8],[4,8],2,ink);
   c.restore();
  }else if(opts.prop==='headphones'){
   c.save();c.translate(hand[0]+4,hand[1]-6);
   path('M-18 4 Q-18 -22 0 -22 Q18 -22 18 4',null,ink,8);
   path('M-18 4 Q-18 -22 0 -22 Q18 -22 18 4',null,'#e64c4c',4.5);
   oval(-18,6,7,11,'#2d3440',ink,3);oval(18,6,7,11,'#2d3440',ink,3);
   c.restore();
  }else if(opts.prop==='cigarette'||opts.prop==='cigar'){
   const isCigar=opts.prop==='cigar';
   c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(-.22);
   path(isCigar?'M-14 -5 H18 V5 H-14Z':'M-14 -3 H16 V3 H-14Z',isCigar?'#6e3f22':'#f7f5f0',ink,2.5);
   if(!isCigar)path('M-14 -3 H-4 V3 H-14Z','#d9913b',null);
   else path('M-4 -5 H4 V5 H-4Z','#d4af37',ink,1.5);
   oval(18,0,isCigar?4.5:3,isCigar?4.5:3,'#ff591f',null);
   const sm=Math.sin((opts.t??0)*4)*3;
   path(`M22 -4 Q${26+sm} -14 ${20-sm} -24`,null,'rgba(220,225,235,.55)',3);
   c.restore();
  }else if(opts.prop==='cigarBox'){
   c.save();c.translate(hand[0]+6,hand[1]-2);c.rotate(-.08);
   path('M-22 -14 H22 V14 H-22Z','#7a4526',ink,3.5);
   path('M-18 -10 H18 V10 H-18Z','#b87a42',ink,2);
   path('M-10 -4 H10 V4 H-10Z','#d93636',ink,1.8);
   c.restore();
  }else if(opts.prop==='lighter'){
   c.save();c.translate(hand[0]+6,hand[1]-4);
   path('M-9 -8 H9 V16 H-9Z','#d94238',ink,3);
   path('M-9 -14 H9 V-8 H-9Z','#b8c4cf',ink,2.5);
   const fl=.85+.2*Math.sin((opts.t??0)*18);
   c.save();c.translate(0,-16);c.scale(fl,fl);
   path('M0 -14 Q8 -4 0 2 Q-8 -4 0 -14Z','#ff9924',ink,2);
   c.restore();
   c.restore();
  }else if(opts.prop==='glass'){
   c.save();c.translate(hand[0]+5,hand[1]-6);
   path('M-10 -14 H10 L8 14 H-8Z','rgba(210,240,255,.7)',ink,3);
   path('M-8 -4 H8 L7 12 H-7Z','#d98e32',null);
   c.restore();
  }else if(opts.prop==='food'){
   c.save();c.translate(hand[0]+4,hand[1]-4);
   oval(0,4,22,9,'#ffffff',ink,3);
   oval(-5,-2,10,7,'#d97a36',ink,2.5);oval(7,-1,8,6,'#52a84a',ink,2.5);
   c.restore();
  }else if(opts.prop==='medicine'){
   c.save();c.translate(hand[0]+6,hand[1]-4);
   path('M-10 -12 H10 V16 H-10Z','#f2f6fa',ink,3);
   path('M-11 -18 H11 V-12 H-11Z','#e04343',ink,2.5);
   path('M-4 -2 H4 V8 H-4Z M-7 1 H7 V5 H-7Z','#e04343',null);
   c.restore();
  }else if(opts.prop==='toy'){
   c.save();c.translate(hand[0]+6,hand[1]-4);
   path('M-12 -14 H12 V2 H-12Z','#42a5e0',ink,3);
   oval(-4,-6,2.5,2.5,'#ffe45e',ink,1.5);oval(4,-6,2.5,2.5,'#ffe45e',ink,1.5);
   path('M-10 2 H10 V18 H-10Z','#e84c5c',ink,3);
   c.restore();
  }else if(opts.prop==='document'){
   c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(.1);
   path('M-16 -20 H16 V20 H-16Z','#fffdf5',ink,3);
   line([-10,-10],[10,-10],2.2,ink);line([-10,-2],[10,-2],2.2,ink);line([-10,6],[6,6],2.2,ink);
   oval(6,13,4,4,'#d93636',ink,1.5);
   c.restore();
  }else if(opts.prop&&opts.prop!=='none'&&opts.prop!=='torch'){
   drawExtendedProp(drawH,opts.prop,hand,opts);
  }
  const handScale=clamp(foreW/27,.82,1.28);
  drawArticulatedHand(drawH,hand,elbow,side,handCol,ink,opts.gesture||'relaxed',opts,handScale);
  if(opts.handoverContact){
   c.save();c.translate(hand[0]+10,hand[1]-4);
   path('M0 -14 Q3 -3 14 0 Q3 3 0 14 Q-3 3 -14 0 Q-3 -3 0 -14Z','#fff29a',ink,2);
   c.restore();
  }
 }

 // Compute expressive arm pose (shoulder, elbow, hand) in torso-local coords
 const smoothstep=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};
 // Explosive martial-arts snap curve (fast strike with slight overshoot settle)
 const snapStrike=x=>{const u=clamp(x,0,1);return 1-Math.pow(1-u,4);};
 const elasticPulse=x=>{const u=clamp(x,0,1);return Math.sin(Math.PI*Math.pow(u,.65));};
 function primaryHand(ctx,act){
  const types=({phone:['phone'],typePhone:['phone'],readPhone:['phone'],drink:['cup','glass','bottle'],eat:['food','plate'],shoot:['gun'],aim:['gun']})[act]||[ctx.prop];
  const desired=types[0];
  for(const slot of ['right','left'])if(types.includes(ctx.heldHands?.[slot]?.type))return slot;
  return getObjectSpec(desired).defaultHand;
 }
 function evalArm(side,ctx,act){
  const {t,yaw,yawFull,isProfile,isBack,mirror,walking,running,walkWeight,step,speaking,alarm,torch,prop,heldHands,jumpPhase,elapsed}=ctx;
  const turned=isProfile||yaw>.2;
  const shBase=clamp(skel.shoulderHalf*.95,28,78);
  const shX=isBack?side*shBase:side*(ctx.isBack34?-1:1)*lerp(shBase,6,yawFull*yawFull);
  const sh=[shX,skel.shoulderY];
  const rSc=skel.armReach;
  const myHand=handSlotForSide(side,isBack,mirror);
  const primary=myHand===primaryHand(ctx,act);
  const dirX=turned?1:side;
  const slotObj=heldHands?.[myHand]??null;
  const hasAnyWorldHand=!!(heldHands?.left||heldHands?.right);
  const activeProp=slotObj?slotObj.type:(!hasAnyWorldHand&&primary?prop:'none');
  const propOpts=activeProp&&activeProp!=='none'&&activeProp!=='torch'
   ?{prop:activeProp,t,...(slotObj?{color:slotObj.color,state:slotObj.state,powered:slotObj.powered}:{})}
   :{};

  const breath=Math.sin(t*2.2+index)*2.5;
  const bellyClear=Math.max(0,(skel.bellyHalf-shBase)*.65);
  const outward=ctx.isBack34?-side:side;
  const idleEl=[shX+outward*(lerp(20,6,yawFull)+bellyClear*.65),skel.shoulderY+48*rSc+breath*.4];
  const idleHa=[shX+outward*(lerp(24,10,yawFull)+bellyClear*.5),skel.shoulderY+93*rSc+breath];

  if((torch&&primary&&!hasAnyWorldHand)||activeProp==='torch'){
   return {sh,el:[shX+dirX*36,48],ha:[shX+dirX*54,34],opts:{torch:true}};
  }
  if(activeProp==='umbrella'){
   return {sh,el:[shX+dirX*30,50],ha:[shX+dirX*40,12],opts:propOpts};
  }
  if(act==='typePhone'||act==='readPhone'){
   const typing=act==='typePhone',tap=typing?Math.sin(elapsed*19):0;
   const holds=hasAnyWorldHand?activeProp==='phone':primary;
   const phoneSide=holds?side:-side;
   const x=turned?66:phoneSide*13;
   if(holds)return {sh,el:[shX+side*18,75],ha:[x,43+tap],opts:{...propOpts,prop:'phone',powered:true,hideThumb:true}};
   if(typing&&!slotObj)return {sh,el:[shX+side*14,76],ha:[x-24*phoneSide+tap*2,34+tap*5],opts:{gesture:'point',pointDir:phoneSide}};
   return {sh,el:idleEl,ha:idleHa,opts:propOpts};
  }
  if(act==='searchPocket'&&primary){
   const reach=smoothstep(elapsed/.36);
   return {sh,el:[shX-26,64],ha:[shX+side*6,85+reach*(43+6*Math.sin(elapsed*15))],opts:propOpts};
  }
  if(act==='openDrawer'&&primary){
   const pull=smoothstep((elapsed-.4)/.55);
   return {sh,el:[shX+26,78],ha:[38+65*smoothstep(elapsed/.4)-48*pull,71+pull*10],opts:propOpts};
  }
  if(act==='serveFood'){
   const place=smoothstep((elapsed-.22)/.68),back=smoothstep((elapsed-1)/.56);
   const reach=place-back;
   return {sh,el:[shX+28,63],ha:[52+52*reach+side*16,52+reach*38],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='playGuitar'){
   const fret=myHand==='left', neck=mirror||isBack?-1:1;
   return {sh,el:[shX+side*25,66],ha:fret?[neck*(85+9*Math.sin(elapsed*3)),47]:[neck*(-22+6*Math.cos(elapsed*14)),75+16*Math.sin(elapsed*14)],opts:{gesture:fret?'grip':'pinch',hideThumb:fret}};
  }
  if(act==='phone'&&primary&&!ctx.handover&&(!slotObj||activeProp==='phone')){
   return {sh,el:[shX+side*24,64],ha:[isProfile?38:side*30+yaw*16,12],opts:{prop:'phone',t,hideThumb:true}};
  }
  if(act==='punch'){
   // Chamber coil -> explosive snap punch -> guard retraction
   const u=ctx.combatPhase>=0?ctx.combatPhase:Math.min(1,elapsed/.52);
   const wind=smoothstep(u/.22);
   const strike=snapStrike((u-.2)/.18);
   const recoil=smoothstep((u-.52)/.42);
   if(primary){
    const reach=lerp(lerp(shX+8,shX-26,wind),142,strike)-recoil*56;
    const ey=lerp(lerp(62,48,wind),20,strike)+recoil*24;
    const hy=lerp(lerp(56,40,wind),16,strike)+recoil*22;
    return {sh,el:[lerp(shX-14,shX+54,strike)-recoil*24,ey],ha:[reach,hy],opts:{...propOpts,hideThumb:true}};
   }
   // Guard hand pulls tight to cheek during strike (realistic boxing/anime guard)
   return {sh,el:[shX-22+strike*10,50-strike*8],ha:[shX-2+strike*14,22-strike*10],opts:{hideThumb:true}};
  }
  if(act==='dodge'){
   // Fluid slip/weave dodge: reactive sway back/down with guard up and balance arm
   const u=ctx.combatPhase>=0?ctx.combatPhase:((t*1.9)%1);
   const ev=ctx.hitPulse>0?ctx.hitPulse:elasticPulse(clamp((u-.1)/.65,0,1));
   if(primary){
    return {sh,el:[shX+side*18-ev*16,52+ev*10],ha:[shX+side*24-ev*10,14+ev*14],opts:{...propOpts,hideThumb:true}};
   }
   return {sh,el:[shX-side*18-ev*14,56+ev*6],ha:[shX-side*36-ev*20,38+ev*12],opts:{hideThumb:true}};
  }
  if(act==='aim'||act==='shoot'){
   const cyc=ctx.shotAge!=null?ctx.shotAge*4:(t*5.5)%1;
   const recoil=act==='shoot'&&cyc<.28?Math.sin(Math.PI*(cyc/.28)):0;
   const firing=act==='shoot'&&cyc<.22?(1-cyc/.22):0;
   const reach=(isProfile?94:96)*(ctx.peek==null?1:.4+.6*ctx.peek);
   const gunOpts=primary?{prop:activeProp==='none'?'gun':activeProp,t,firing,hideThumb:true}:{hideThumb:true};
   if(primary){
    return {sh,el:[shX+42-recoil*12,34-recoil*6],ha:[reach-recoil*14,24-recoil*12],opts:gunOpts};
   }
   // Support hand steadying the weapon
   return {sh,el:[shX+30-recoil*8,44-recoil*4],ha:[reach-20-recoil*12,28-recoil*10],opts:{hideThumb:true}};
  }
  if(act==='takeCover'){
   return {sh,el:[shX+side*22,42],ha:[shX+side*10,4],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='grapple'){
   const push=Math.sin(t*9.5)*14, tug=Math.cos(t*14+side)*6;
   const reach=isProfile?96:shX+side*56;
   return {sh,el:[shX+side*32+push*.5,44+tug*.5],ha:[reach+push,34+tug],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='shove'){
   const wind=smoothstep(elapsed/.12);
   const thrust=smoothstep((elapsed-.12)/.14);
   const rec=smoothstep((elapsed-.35)/.25);
   const reach=lerp(lerp(shX+18,shX-8,wind),isProfile?122:shX+side*76,thrust)-rec*32;
   return {sh,el:[lerp(shX+12,shX+48,thrust)-rec*16,44],ha:[reach,32],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='block'){
   const cx=isProfile?36:10;
   const rec=(ctx.hitPulse||0)*12;
   return {sh,el:[shX+side*28-rec*.6,46+rec*.3],ha:[cx-side*12-rec,6+rec*.4],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='hitReact'){
   const jolt=ctx.combatPhase>=0?ctx.hitPulse:Math.sin(Math.min(1,elapsed/.28)*Math.PI);
   return {sh,el:[shX+side*34-jolt*14,34-jolt*10],ha:[shX+side*58-jolt*18,-6-jolt*16],opts:propOpts};
  }
  if(act==='dash'){
   // Flash-step sprint: anticipation crouch -> aerodynamic sweep
   const u=ctx.combatPhase>=0?ctx.combatPhase:.5;
   const sw=smoothstep(u/.22);
   return {sh,el:[lerp(shX-12,shX-48,sw),lerp(62,42,sw)],ha:[lerp(shX-22,shX-86,sw),lerp(88,64,sw)],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='combo'){
   // Phase-locked 3-beat anime flurry with crisp chamber -> snap -> retract on each beat
   const u=ctx.combatPhase>=0?ctx.combatPhase:((t*2.1)%1);
   if(u<.34){
    const b=clamp((u-.04)/.3,0,1);
    const wind=smoothstep(b/.25)*(1-smoothstep((b-.22)/.18));
    const s=elasticPulse(clamp((b-.2)/.62,0,1));
    if(primary)return {sh,el:[shX-18*wind+52*s,34-8*s],ha:[shX-22*wind+138*s,24-6*s],opts:{...propOpts,hideThumb:true}};
    return {sh,el:[shX-20,48],ha:[shX+8,24],opts:{hideThumb:true}};
   }
   if(u<.62){
    const b=clamp((u-.34)/.28,0,1);
    const wind=smoothstep(b/.24)*(1-smoothstep((b-.2)/.18));
    const s=elasticPulse(clamp((b-.18)/.64,0,1));
    if(!primary)return {sh,el:[shX-16*wind+54*s,32-10*s],ha:[shX-18*wind+140*s,18-6*s],opts:{hideThumb:true}};
    return {sh,el:[shX-24,46],ha:[shX-4,24],opts:{...propOpts,hideThumb:true}};
   }
   // Beat 3: spinning high kick counterweight arms
   const ks=elasticPulse(clamp((u-.62)/.36,0,1));
   return {sh,el:[shX+side*(18+28*ks),40-22*ks],ha:[shX+side*(26+46*ks),18-32*ks],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='kick'){
   const u=ctx.combatPhase>=0?ctx.combatPhase:((t*1.8)%1);
   const chamber=smoothstep(u/.2)*(1-smoothstep((u-.18)/.14));
   const ext=elasticPulse(clamp((u-.18)/.5,0,1));
   return {
    sh,
    el:[shX-side*(12+30*ext)+side*10*chamber,50-16*ext+8*chamber],
    ha:[shX-side*(20+44*ext)+side*14*chamber,32-28*ext+10*chamber],
    opts:{...propOpts,hideThumb:true}
   };
  }
  if(act==='uppercut'){
   const u=ctx.combatPhase>=0?ctx.combatPhase:((t*1.6)%1);
   const wind=smoothstep(u/.22);
   const rise=smoothstep((u-.22)/.22);
   const rec=smoothstep((u-.66)/.34);
   if(primary){
    const ex=lerp(lerp(shX+18,shX+8,wind),shX+48,rise)-rec*20;
    const ey=lerp(lerp(64,86,wind),-14,rise)+rec*48;
    const hx=lerp(lerp(shX+28,shX+14,wind),shX+80,rise)-rec*34;
    const hy=lerp(lerp(72,98,wind),-72,rise)+rec*96;
    return {sh,el:[ex,ey],ha:[hx,hy],opts:{...propOpts,hideThumb:true}};
   }
   return {sh,el:[shX-28,60],ha:[shX-6,82],opts:{hideThumb:true}};
  }
  if(act==='clash'){
   const vib=Math.sin(t*46)*3.2;
   if(primary)return {sh,el:[shX+52+vib,26],ha:[136+vib,22+vib*.5],opts:{...propOpts,hideThumb:true}};
   return {sh,el:[shX-26,48],ha:[shX-46,24],opts:{hideThumb:true}};
  }
  if(act==='parry'){
   const u=ctx.combatPhase>=0?ctx.combatPhase:Math.min(1,elapsed/.4);
   const snap=Math.sin(Math.PI*clamp((u-.15)/.48,0,1));
   if(primary)return {sh,el:[shX+34+10*snap,30-16*snap],ha:[shX+54+32*snap,12-52*snap],opts:{...propOpts,hideThumb:true}};
   return {sh,el:[shX-18,56],ha:[shX+10,44],opts:{hideThumb:true}};
  }
  if(act==='knockback'){
   const fl=Math.sin(t*18+side)*14;
   return {sh,el:[shX+side*42,18+fl*.4],ha:[shX+side*74,-24+fl],opts:propOpts};
  }
  if(act==='powerUp'){
   const vib=Math.sin(t*36)*2.5;
   return {sh,el:[shX+side*38+vib,48],ha:[shX+side*22+vib,66],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='fall'){
   const tip=smoothstep(elapsed/.32);
   const flail=Math.sin(t*14+side)*16*tip;
   return {
    sh,
    el:[lerp(idleEl[0],shX+side*38,tip),lerp(idleEl[1],24+flail*.5,tip)],
    ha:[lerp(idleHa[0],shX+side*68,tip),lerp(idleHa[1],-18+flail,tip)],
    opts:propOpts
   };
  }
  if(act==='sit'){
   return {sh,el:[shX+side*18,64],ha:[isProfile?59:shX-side*10,106],opts:propOpts};
  }
  if(act==='lie'){
   const br=Math.sin(t*1.6+index)*2;
   if(primary&&activeProp&&activeProp!=='none'){
    // Holding phone/book comfortably up while lying down
    return {sh,el:[shX+side*24,48+br],ha:[shX+side*14+(isProfile?36:18),8+br],opts:propOpts};
   }
   if(side===-1){
    // Near arm resting casually bent across chest/stomach
    return {sh,el:[shX-18,62+br],ha:[shX+18,86+br],opts:{...propOpts,hideThumb:true}};
   }
   // Far arm relaxed near pillow / side
   return {sh,el:[shX+22,42+br],ha:[shX+12,-4+br],opts:{hideThumb:true}};
  }
  if(act==='ride'){
   // Both hands reaching forward to motorcycle handlebars / steering wheel
   const rx=isProfile?86:shX+side*24;
   return {sh,el:[shX+side*18+(isProfile?36:0),54],ha:[rx,44+Math.sin(t*14)*2],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='lean'){
   return {sh,el:[shX+side*22+(isProfile?22:0),62],ha:[shX+side*34+(isProfile?44:0),74],opts:propOpts};
  }
  if(act==='standUp'){
   const up=smoothstep(elapsed/.45);
   return {sh,el:[shX+side*lerp(22,18,up),lerp(60,68,up)],ha:[shX+side*lerp(28,22,up),lerp(96,112,up)],opts:propOpts};
  }
  if(act==='crouch'){
   return {sh,el:[shX+side*24,56],ha:[shX+side*16,86],opts:propOpts};
  }
  if(act==='wave'&&primary){
   const w=Math.sin(t*11);
   const waveDir=isProfile||ctx.isBack34?1:outward;
   return {sh,el:[shX+waveDir*36,22],ha:[shX+waveDir*(isProfile?87:60)+12*w,-34+4*Math.cos(t*11)],opts:propOpts};
  }
  if(act==='wave'&&!primary){
   return {sh,el:[shX+side*18,70],ha:[shX+side*12,110],opts:{gesture:'relaxed'}};
  }
  if(act==='point'&&primary){
   const reach=turned?(isProfile?108:shX+104):shX+dirX*92;
   return {sh,el:[shX+dirX*46,38],ha:[reach,28+2*Math.sin(t*5)],opts:{...propOpts,point:true,pointDir:dirX}};
  }
  if(act==='point'&&!primary){
   return {sh,el:[shX+side*18,70],ha:[shX+side*12,108],opts:{}};
  }
  if(act==='think'){
   if(primary){
    const fx=isProfile?32:10+yaw*16;
    return {sh,el:[shX+side*24,66],ha:[fx,-2+1.5*Math.sin(t*2.4)],opts:{...propOpts,hideThumb:true}};
   }
   return {sh,el:[shX+side*16,70],ha:[isProfile?14:shX+side*6,106],opts:{}};
  }
  if(act==='crossed'){
   const cx=isProfile?22:0;
   return {sh,el:[shX+side*22,66],ha:[cx-side*20,60+side*4],opts:{hideThumb:true}};
  }
  if(act==='celebrate'){
   const pump=Math.sin(t*10.5+side*.6);
   return {sh,el:[shX+side*34,12-pump*8],ha:[shX+side*44,-44-pump*18],opts:propOpts};
  }
  if(alarm){
   const shake=Math.sin(t*28+side)*2.2;
   const hi=primary?1:0;
   return {
    sh,
    el:[shX+side*(28+hi*6),58-hi*6+shake],
    ha:[shX+side*(34+hi*12)+(isProfile?18:0),18-hi*16+shake],
    opts:propOpts
   };
  }
  if(act==='jump'){
   const u=jumpPhase>=0?jumpPhase:.45;
   const crouchEl=[shX-lerp(side*-14,22,yawFull),68], crouchHa=[shX-lerp(side*-18,36,yawFull),102];
   const airEl=[shX+side*36,16], airHa=[shX+side*52,-34];
   const landEl=[shX+side*26,58], landHa=[shX+side*34,98];
   let el,ha;
   if(u<.15){
    const k=smoothstep(u/.15);
    el=[lerp(idleEl[0],crouchEl[0],k),lerp(idleEl[1],crouchEl[1],k)];
    ha=[lerp(idleHa[0],crouchHa[0],k),lerp(idleHa[1],crouchHa[1],k)];
   }else if(u<.28){
    const k=smoothstep((u-.15)/.13);
    el=[lerp(crouchEl[0],airEl[0],k),lerp(crouchEl[1],airEl[1],k)];
    ha=[lerp(crouchHa[0],airHa[0],k),lerp(crouchHa[1],airHa[1],k)];
   }else if(u<.64){
    el=airEl;ha=airHa;
   }else if(u<.82){
    const k=smoothstep((u-.64)/.18);
    el=[lerp(airEl[0],landEl[0],k),lerp(airEl[1],landEl[1],k)];
    ha=[lerp(airHa[0],landHa[0],k),lerp(airHa[1],landHa[1],k)];
   }else{
    const k=smoothstep((u-.82)/.18);
    el=[lerp(landEl[0],idleEl[0],k),lerp(landEl[1],idleEl[1],k)];
    ha=[lerp(landHa[0],idleHa[0],k),lerp(landHa[1],idleHa[1],k)];
   }
   return {sh,el,ha,opts:propOpts};
  }
  if(act==='laugh'){
   const b=Math.sin(t*15+side*.4)*7;
   return {sh,el:[shX+side*28,62+b*.5],ha:[shX+side*10,84+b],opts:propOpts};
  }
  if(act==='bellyLaugh'){
   const b=Math.sin(t*16+side*.35)*9;
   return {sh,el:[shX+side*32,68+b*.5],ha:[isProfile?skel.profileChest+skel.bellyFront*.6:side*14,88+skel.bellyDrop*.4+b],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='doubleTake'){
   const jolt=Math.sin(Math.min(1,elapsed/.4)*Math.PI);
   return {sh,el:[shX+side*(26+jolt*14),52-jolt*12],ha:[shX+side*(34+jolt*18),22-jolt*24],opts:propOpts};
  }
  if(act==='dramaticGasp'){
   const fx=isProfile?34:side*22+yaw*12;
   return {sh,el:[shX+side*34,36],ha:[fx,2+Math.sin(t*18)*2],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='interrupt'){
   if(primary){
    const pulse=Math.sin(t*9)*4;
    return {sh,el:[shX+dirX*38,34],ha:[isProfile?94:shX+dirX*64,6+pulse],opts:{...propOpts,gesture:'interrupt'}};
   }
   return {sh,el:[shX+side*20,68],ha:[shX+side*14,106],opts:{}};
  }
  if(act==='whisper'){
   if(primary){
    return {sh,el:[shX+dirX*28,44],ha:[isProfile?44:12+yaw*16,-20],opts:{...propOpts,hideThumb:true}};
   }
   return {sh,el:[shX+side*18,70],ha:[shX+side*14,110],opts:{}};
  }
  if(act==='flex'){
   const pump=Math.sin(t*6)*3;
   return {sh,el:[shX+side*46,24+pump*.4],ha:[shX+side*26,-26+pump],opts:{...propOpts,gesture:'fist'}};
  }
  if(act==='slowClap'){
   const cl=Math.pow(Math.abs(Math.sin(t*2.6)),2.4);
   const cx=isProfile?48:yaw*22;
   return {sh,el:[shX+side*(24+cl*8),64],ha:[cx+side*(6+cl*24),48-cl*3],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='eyebrowRaise'){
   if(primary)return {sh,el:[shX+side*22,66],ha:[shX+side*6,96],opts:{...propOpts,hideThumb:true}};
   return {sh,el:idleEl,ha:idleHa,opts:{}};
  }
  if(act==='faint'){
   const u=smoothstep(elapsed/.55);
   return {sh,el:[lerp(idleEl[0],shX+side*34,u),lerp(idleEl[1],18,u)],ha:[lerp(idleHa[0],shX+side*56,u),lerp(idleHa[1],-28,u)],opts:propOpts};
  }
  if(act==='sad'){
   return {sh,el:[shX+side*12,72],ha:[shX+side*8,120],opts:propOpts};
  }
  if(act==='hug'){
   const reach=isProfile?86:side*48;
   return {sh,el:[shX+side*28,44],ha:[isProfile?reach:shX+reach*.5,36+Math.sin(t*3)*3],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='argue'){
   const jab=Math.sin(t*10.5+side*2.4);
   const lead=primary?1:.65;
   return {
    sh,
    el:[shX+side*(24+jab*6*lead),64-jab*6*lead],
    ha:[shX+side*(44+jab*14*lead)+(isProfile?24:0),40-jab*14*lead],
    opts:propOpts
   };
  }
  if(act==='eat'&&primary){
   const bite=.5+.5*Math.sin(t*4.2);
   const mx=isProfile?44:14+yaw*16;
   return {sh,el:[shX+side*26,56],ha:[lerp(shX+side*34,mx,bite),lerp(56,-14,bite)],opts:propOpts};
  }
  if(act==='drink'&&primary){
   const sip=.5+.5*Math.sin(t*2.6);
   const mx=isProfile?48:16+yaw*16;
   return {sh,el:[shX+side*28,54],ha:[lerp(shX+side*34,mx,sip),lerp(50,-16,sip)],opts:activeProp==='none'?{prop:'cup',t}:propOpts};
  }
  if(act==='carry'){
   const cx=isProfile?54:side*18;
   return {sh,el:[shX+side*22,58],ha:[cx,52+Math.sin(t*3)*2],opts:propOpts};
  }
  if(act==='work'){
   const tap=Math.sin(t*13+side*2.4)*5;
   return {sh,el:[shX+side*24,62],ha:[shX+side*22+(isProfile?28:0),74+tap],opts:propOpts};
  }
  if(act==='dance'){
   const g=Math.sin(t*6.5+(side>0?0:Math.PI));
   return {sh,el:[shX+side*34,46-g*18],ha:[shX+side*(28+g*18)+(isProfile?18:0),8-g*34],opts:propOpts};
  }
  if(act==='clap'){
   const cl=Math.abs(Math.sin(t*8.5));
   const cx=isProfile?48:yaw*22;
   return {sh,el:[shX+side*(26+cl*10),62],ha:[cx+side*(6+cl*24),42-cl*4],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='kneel'){
   if(primary)return {sh,el:[shX+dirX*28,60],ha:[isProfile?54:shX+dirX*38,68],opts:propOpts};
   return {sh,el:[shX+side*18,66],ha:[shX+side*12,98],opts:{}};
  }
  if(act==='facepalm'){
   if(primary){
    const fx=isProfile?44:(turned?18:6+yaw*18);
    return {sh,el:[shX+dirX*36,16],ha:[fx,-68],opts:{hideThumb:true}};
   }
   return {sh,el:[shX+side*26,62],ha:[shX+side*6,94],opts:propOpts};
  }
  if(act==='shrug'){
   const bobH=Math.sin(t*4+side)*2.5;
   return {sh,el:[shX+side*20,62+bobH],ha:[shX+side*(isProfile?46:54)+(isProfile?22:0),38+bobH],opts:propOpts};
  }
  if(act==='sneak'||act==='sneakLeft'){
   const sw=Math.sin(step*2*Math.PI+(side>0?0:Math.PI));
   return {sh,el:[shX+side*24,52+sw*4],ha:[shX+(isProfile?54:side*38)+sw*8,56-sw*6],opts:propOpts};
  }
  if(act==='bow'){
   const u=smoothstep(elapsed/.42);
   return {sh,el:[shX+side*lerp(20,14,u),lerp(69,64,u)],ha:[isProfile?lerp(12,24,u):side*lerp(28,12,u),lerp(112,92,u)],opts:propOpts};
  }
  if(act==='stretch'){
   const s=.5+.5*Math.sin(t*2.2);
   return {sh,el:[shX+side*44,-8-s*12],ha:[shX+side*34,-88-s*20],opts:propOpts};
  }
  if(act==='salute'){
   if(primary){
    const u=smoothstep(elapsed/.22);
    const elT=isProfile?[shX+46,-8]:turned?[shX-50,-16]:[shX+52,-16];
    const haT=isProfile?[38,-82]:turned?[-22+yaw*16,-84]:[34+yaw*10,-84];
    return {sh,el:[lerp(idleEl[0],elT[0],u),lerp(idleEl[1],elT[1],u)],ha:[lerp(idleHa[0],haT[0],u),lerp(idleHa[1],haT[1],u)],opts:{hideThumb:true}};
   }
   return {sh,el:[shX+side*10,68],ha:[shX+side*8,114],opts:propOpts};
  }
  if(act==='panic'){
   const w=Math.sin(t*18+side*1.6);
   return {sh,el:[shX+side*38,10+w*8],ha:[shX+side*(48+w*18),-56+Math.cos(t*18+side)*14],opts:propOpts};
  }
  if(running&&walkWeight>.001){
   const ph=step*2*Math.PI;
   const sw=-side*Math.cos(ph);
   const fwd=isBack?0:lerp(side*10,34,yawFull);
   const swingX=isBack?sw*8:sw*lerp(12,28,yawFull);
   const runEl=[shX+swingX-(isBack?0:lerp(0,6,yawFull)),64-Math.max(0,sw)*10];
   const runHa=[runEl[0]+fwd+sw*(isBack?6:14),runEl[1]-14-sw*12];
   return {
    sh,
    el:[lerp(idleEl[0],runEl[0],walkWeight),lerp(idleEl[1],runEl[1],walkWeight)],
    ha:[lerp(idleHa[0],runHa[0],walkWeight),lerp(idleHa[1],runHa[1],walkWeight)],
    opts:propOpts
   };
  }
  if(walking&&walkWeight>.001){
   const ph=step*2*Math.PI;
   const sw=-side*Math.cos(ph);
   const swing=sw*(isBack?9:lerp(14,36,yawFull));
   const walkEl=[shX+side*lerp(16,2,yawFull)+swing*.46,68-Math.abs(sw)*5];
   const walkHa=[shX+side*lerp(20,6,yawFull)+swing,112-Math.max(0,sw)*14];
   return {
    sh,
    el:[lerp(idleEl[0],walkEl[0],walkWeight),lerp(idleEl[1],walkEl[1],walkWeight)],
    ha:[lerp(idleHa[0],walkHa[0],walkWeight),lerp(idleHa[1],walkHa[1],walkWeight)],
    opts:propOpts
   };
  }
  if(act==='talk'||(speaking&&act!=='sad')){
   const g1=Math.sin(t*6.4+index+side*1.7);
   const g2=Math.cos(t*4.1+index+side*.9);
   const amp=act==='talk'?1:0.55;
   if(primary){
    // Expressive gesturing hand with clear elbow-to-hand length
    const lift=(act==='talk'?24:14)+g1*12*amp;
    return {
     sh,
     el:[shX+side*(20+g2*4*amp),74-lift*.2],
     ha:[shX+side*(42+g1*10*amp)+(isProfile?26:0),86-lift],
     opts:propOpts
    };
   }
   // Relaxed secondary hand with subtle complementary sway
   const lift=(act==='talk'?10:5)+g2*7*amp;
   return {
    sh,
    el:[shX+side*(16+g1*3*amp),74-lift*.15],
    ha:[shX+side*(24+g2*6*amp)+(isProfile?14:0),106-lift],
    opts:propOpts
   };
  }
  // Holding a handheld prop lifts the forearm naturally
  if(activeProp&&activeProp!=='none'&&activeProp!=='bag'){
   return {sh,el:[shX+side*20,66],ha:[shX+side*34,46+Math.sin(t*2.4)*2],opts:propOpts};
  }
  // Expressive idle micro-actions when not talking/walking
  const iq=ctx.idle;
  if(iq&&iq.armEnv>.001&&(act==='idle'||act==='auto')){
   const e=iq.armEnv, u=iq.armPhase;
   let qEl=null, qHa=null, qOpts=propOpts;
   if(iq.armQuirk==='weightTap'&&primary){
    qEl=[shX+side*30,62];qHa=[shX+side*6,94];qOpts={hideThumb:true};
   }else if(primary&&['scratchHead','scratchNeck','adjustCap','adjustGlasses','adjustCollar','rubChin'].includes(iq.armQuirk)){
    const rub=Math.sin(u*Math.PI*9)*4;
    const sideX=turned?-1:1;
    const targets={
     scratchHead:[sideX*57+rub,-89+rub],
     scratchNeck:[sideX*39,-9+rub],
     adjustCap:[sideX*51,-92+Math.sin(u*9)*4],
     adjustGlasses:[isProfile?49:sideX*40,-61+Math.cos(u*10)*4],
     adjustCollar:[sideX*(19+rub),16+Math.sin(u*9)*4],
     rubChin:[turned?51:15+rub,-18+rub*.45]
    };
    qHa=targets[iq.armQuirk];
    qEl=[shX+sideX*39+qHa[0]*.22,44+qHa[1]*.52];
    qOpts={hideThumb:true};
   }else if(iq.armQuirk==='checkWatch'&&primary){
    qEl=[shX+side*26,62];qHa=[isProfile?32:8,46];qOpts={hideThumb:true};
   }else if(iq.armQuirk==='stretch'){
    qEl=[shX+side*28,60];qHa=[shX+side*34,94];
   }
   if(qEl&&qHa){
    return {
     sh,
     el:[lerp(idleEl[0],qEl[0],e),lerp(idleEl[1],qEl[1],e)],
     ha:[lerp(idleHa[0],qHa[0],e),lerp(idleHa[1],qHa[1],e)],
     opts:qOpts
    };
   }
  }
  return {sh,el:idleEl,ha:idleHa,opts:propOpts};
 }

 function computeArm(side,ctx){
  const targetAct=ctx.upperAction||ctx.action;
  const cur=evalArm(side,ctx,targetAct);
  let res=cur;
  if(ctx.previous&&ctx.actionBlend<1){
   const source=ctx.previous;
   const prev=evalArm(side,{...ctx,elapsed:source.elapsed,speaking:source.speaking,
    jumpPhase:source.jumpPhase,alarm:source.action==='shock',prop:source.prop,
    combatPhase:source.combatPhase,hitPulse:source.hitPulse},source.upperAction||source.action);
   const b=ctx.actionBlend;
   res={
    sh:cur.sh,
    el:[lerp(prev.el[0],cur.el[0],b),lerp(prev.el[1],cur.el[1],b)],
    ha:[lerp(prev.ha[0],cur.ha[0],b),lerp(prev.ha[1],cur.ha[1],b)],
    opts:cur.opts
   };
  }
  // Interpolate from the actual pose, including a held prop or a wave.
  const h=ctx.handover;
  const myHand=handSlotForSide(side,ctx.isBack,ctx.mirror);
  const handoverArm=h&&h.u>0&&(myHand===(h.hand||primaryHand(ctx,targetAct)));
  if(handoverArm){
   const u=h.u, sx=res.sh[0];
   const reach=ctx.isProfile?104:sx+88;
   res.el=[lerp(res.el[0],sx+48,u),lerp(res.el[1],52,u)];
   res.ha=[lerp(res.ha[0],reach,u),lerp(res.ha[1],h.role==='give'?36:39,u)];
   res.opts={prop:h.prop||'none',torch:h.prop==='torch',color:h.color,t:ctx.t,handoverContact:h.contact&&h.role==='give'};
  }
  const slotObj=ctx.heldHands?.[myHand]??null;
  if(!slotObj&&res.opts.prop&&res.opts.prop!==ctx.prop&&(ctx.handover||ctx.released?.has(res.opts.prop))){
   res.opts={...res.opts,prop:ctx.prop,firing:0};
  }
  if(!res.opts.color&&res.opts.prop===ctx.prop)res.opts.color=ctx.propColor;
  const primary=myHand===primaryHand(ctx,targetAct);
  res.opts.hand=myHand;
  res.opts.mirror=ctx.mirror;
  if(slotObj&&!handoverArm&&targetAct!=='playGuitar'){
   Object.assign(res.opts,{prop:slotObj.type,color:slotObj.color,state:slotObj.state,powered:slotObj.powered,t:ctx.t,torch:slotObj.type==='torch',gesture:'grip'});
  }
  if(!res.opts.gesture)res.opts.gesture=resolveHandGesture(targetAct,primary,res.opts);
  // Keep the elbow and fingertips on the free side of nearby furniture.
  if(ctx.clearance&&!handoverArm&&!['serveFood','openDrawer','playGuitar','lie','ride'].includes(targetAct)){
   const [l,r]=ctx.mirror?[...ctx.clearance].reverse():ctx.clearance;
   const unit=1.74/320*(ctx.scale||1);
   for(const joint of [res.el,res.ha]){
    const margin=res.opts.gesture==='point'?16:4;
    const lo=Math.min(0,-l/unit+margin-ctx.hipShiftX);
    const hi=Math.max(0,r/unit-margin-ctx.hipShiftX);
    joint[0]=clamp(joint[0],lo,hi);
   }
  }
  // Enforce smooth anatomical arm reach scaled to character's real armLength
  const cl=constrainLimb(res.sh,res.el,res.ha,skel.upperArmLen,skel.lowerArmLen);
  return {sh:res.sh,el:cl.mid,ha:cl.end,opts:res.opts};
 }

 return (t,phase,flash,pose)=>{
  silMode=!!(spec.silhouetteOnly||pose?.silhouetteOnly);
  useV4=(spec.renderEngine==='v4'||pose?.renderEngine==='v4');
  const {walking=false,running=false,walkWeight=walking?1:0,turn=0,back=false,relYaw,action='idle',upperAction=null,prevAction=action,actionBlend=1,expression='auto',prop='none',emote='none',auraColor=null,smearColor=null,combatPhase=-1,hitPulse=0,distance=0,speaking:rawSpeaking=false,mouth=null,elapsed=0,jumpPhase=-1}=pose;
  const speaking=rawSpeaking||(Number.isFinite(mouth)&&mouth>.12);
  const alarm=action==='shock'||(action==='auto'&&phase===2&&!flash);
  // Resolve 360-degree camera-relative yaw into Front/3/4, Profile, Back-3/4, or Back.
  let signedYaw=relYaw;
  if(!Number.isFinite(signedYaw)){
   signedYaw=back?Math.PI:turn*(Math.PI/2);
  }
  const absYaw=Math.abs(signedYaw);
  const isBack=absYaw>2.72;
  const isBack34=!isBack&&absYaw>1.92;
  const isProfile=!isBack&&!isBack34&&absYaw>1.22;
  const backYaw=isBack34?clamp((2.72-absYaw)/(2.72-1.92),0,1):0;
  const yaw=isBack?0:isBack34?lerp(.25,.9,backYaw):isProfile?1:clamp(absYaw/1.22,0,.92);
  const yawFull=isBack?0:isBack34?lerp(.28,.9,backYaw):clamp(absYaw/(Math.PI/2),0,1);
  const pitch=clamp(pose.pitch??0,-.75,.95);
  const pitchY=clamp(pitch*11,-7.5,8.5);
  const pitchScaleY=1-clamp(pitch*.11,-.05,.13);
  const mirror=!isBack&&signedYaw<0;
  const stepDist=running?.66:.84;
  const step=distance/(stepDist*spec.size)+index*.48;

  const rest=pose.idle;
  const isTrueIdle=!!rest&&!speaking&&!alarm&&!flash&&!walking&&!running&&!upperAction;
  const idle={
   shiftX:0,lean:0,bob:0,headTilt:0,squashY:1,
   lookX:0,lookY:0,
   footSide:0,footTap:0,kneeSide:0,kneeAmt:0,
   armQuirk:'none',armEnv:0,armPhase:0
  };
  if(isTrueIdle){
   const wPhase=t*(.82+(index%3)*.13)+index*2.1;
   const wHold=Math.tanh(Math.sin(wPhase)*1.75)*rest.amount;
   idle.shiftX=wHold*7.5;
   idle.lean=-wHold*.024;
   idle.bob=Math.abs(wHold)*2;
   idle.kneeSide=wHold>0?-1:1;
   idle.kneeAmt=Math.abs(wHold)*9;
   idle.footSide=idle.kneeSide;

   const gCycle=3.1+(index%4)*.45;
   const gt=(t+index*1.7)%gCycle, gu=gt/gCycle;
   const gIdx=Math.floor((t+index*1.7)/gCycle);
   const gEnv=(rest.attention?.12:1)*rest.amount*smoothstep(gu/.18)*(1-smoothstep((gu-.68)/.22));
   const gDir=((gIdx*7+index*3)%5)-2;
   idle.lookX=clamp(gDir*2.1,-4.2,4.2)*gEnv;
   idle.lookY=((gIdx+index)%4===0?-2.2:0)*gEnv;
   idle.headTilt=idle.lookX*.012;

   const breath=Math.sin(t*(2.15+.1*(index%4))+index*2.7)*rest.amount;
   idle.bob+=1.6*breath;idle.squashY-=.009*breath;
   if(rest.weight>0){
    const {gesture:qName,phase:u,weight:env}=rest;
    idle.armQuirk=qName;idle.armEnv=env;idle.armPhase=u;
    if(qName==='lookAround'){
     const sweep=Math.sin(u*Math.PI*2);
     idle.lookX=sweep*4.5*env;
     idle.headTilt=sweep*.11*env;
     idle.lean+=sweep*.025*env;
    }else if(qName==='weightTap'){
     idle.shiftX=9*env;idle.lean=-.035*env;
     idle.footSide=-1;idle.footTap=Math.max(0,Math.sin(u*Math.PI*6))*7*env;
     idle.kneeSide=-1;idle.kneeAmt=12*env;
    }else if(qName==='nod'){
     const dip=Math.sin(u*Math.PI*3-.7)*env;
     idle.headTilt+=.13*dip;idle.bob+=3*dip;idle.lean+=.034*env;
    }else if(qName==='scratchNeck'||qName==='adjustCollar'){
     idle.headTilt+=.11*env;idle.lookY=2*env;idle.lean+=.04*env;
    }else if(qName==='adjustGlasses'||qName==='adjustCap'||qName==='rubChin'){
     idle.headTilt+=.085*env;idle.lookY=(qName==='rubChin'?-2:2)*env;
    }else if(qName==='scratchHead'){
     idle.headTilt-=.08*env;idle.lookX=-2.5*env;idle.lookY=-2.5*env;
    }else if(qName==='checkWatch'){
     idle.headTilt+=.14*env;idle.lookY=3.2*env;idle.lean+=.03*env;
    }else if(qName==='stretch'){
     const inh=Math.sin(u*Math.PI)*env;
     idle.bob-=5*inh;idle.squashY=1+.04*inh;idle.lean-=.04*inh;idle.headTilt-=.06*inh;
    }
   }
  }
  const shakeX=pose.headAction==='shake'?Math.sin(t*14)*9:0;
  const headPose={...(isTrueIdle?{...pose,idleLookX:idle.lookX,idleLookY:idle.lookY}:pose),shakeX};

  // Evaluate posture for an action so transitions can blend smoothly.
  const prior=pose.previousPose;
  function evalBody(act,source){
   const {elapsed,jumpPhase,combatPhase,hitPulse}=source;
   const speaking=source===pose?!!(rawSpeaking||mouth>.12):source.speaking;
   let bob=Math.sin(t*2.2+index)*2.2;
   let lean=0, squashY=1, squashX=1, tuck=0, headTilt=.024*Math.sin(t*2+index), bodyRot=0, shiftX=0;
   if(running&&walkWeight>.001){
    const s2=Math.sin(step*2*Math.PI);
    bob=lerp(bob,-12*Math.abs(s2)+3,walkWeight);
    lean=.13*walkWeight;
    headTilt+=.03*Math.sin(step*2*Math.PI-.5)*walkWeight;
   }else if(walking&&walkWeight>.001){
    const limp=act==='limp';
    const sneak=act==='sneak'||act==='sneakLeft';
    const cyc=step*2*Math.PI;
    bob=lerp(bob,sneak?(28+5*Math.sin(cyc)):limp?(-10*Math.max(0,Math.sin(cyc))+6):(-7*Math.sin(cyc)**2),walkWeight);
    lean=(sneak?.22:limp?.11+.05*Math.sin(cyc):.045)*walkWeight;
    headTilt+=(sneak?-.08:limp?.06*Math.sin(cyc-.5):.018*Math.sin(cyc-.5))*walkWeight;
   }else if(act==='jump'&&jumpPhase>=0){
    const u=jumpPhase;
    if(u<.15){
     const k=Math.sin(Math.PI*(u/.15));
     bob=16*k;squashY=1-.08*k;squashX=1+.06*k;lean=.06*k;
    }else if(u<.75){
     const air=(u-.15)/.6;
     tuck=Math.sin(Math.PI*air);
     const stretch=Math.sin(Math.PI*clamp(air*2.2,0,1))*(1-tuck*.6);
     bob=-4*tuck;squashY=1+.06*stretch;squashX=1-.04*stretch;
    }else if(u<.92){
     const land=(u-.75)/.17;
     const s=Math.sin(Math.PI*land);
     bob=14*s;squashY=1-.09*s;squashX=1+.07*s;
    }
   }else if(act==='laugh'){
    bob=5*Math.sin(t*15.5);
    lean=-.035;
    headTilt+=-.09+.05*Math.sin(t*15.5-.4);
   }else if(act==='bellyLaugh'){
    bob=7*Math.sin(t*16);
    lean=-.14+.04*Math.sin(t*16);
    headTilt+=-.18+.07*Math.sin(t*16-.4);
    squashY=1+.04*Math.sin(t*16);squashX=1-.03*Math.sin(t*16);
   }else if(act==='doubleTake'){
    const u=clamp(elapsed/.55,0,1);
    const snap=Math.sin(Math.PI*clamp((u-.25)/.35,0,1));
    bob=-12*snap;lean=-.12*snap;shiftX=-10*snap;headTilt+=.22*snap;
    squashY=1+.08*snap;squashX=1-.05*snap;
   }else if(act==='dramaticGasp'){
    const pop=Math.sin(Math.PI*clamp(elapsed/.32,0,1));
    bob=-10*pop;lean=-.1*pop-.04;squashY=1+.06*pop;squashX=1-.04*pop;headTilt-=.08;
   }else if(act==='interrupt'){
    const u=smoothstep(elapsed/.22);
    bob=-4*u;lean=.12*u;shiftX=10*u;headTilt-=.04*u;
   }else if(act==='whisper'){
    bob=8;lean=.22;headTilt+=.12;
   }else if(act==='flex'){
    bob=-4+Math.sin(t*6)*2;lean=-.06;squashX=1.06;squashY=1.03;headTilt-=.06;
   }else if(act==='slowClap'){
    bob=2*Math.sin(t*2.6);lean=-.04;headTilt+=.08;
   }else if(act==='eyebrowRaise'){
    bob=0;lean=-.04;headTilt-=.11;
   }else if(act==='faint'){
    const u=smoothstep(elapsed/.65);
    bob=36*u;lean=-.18*u;
    bodyRot=(-Math.PI/2+.06)*u;
   }else if(act==='celebrate'){
    bob=-8*Math.abs(Math.sin(t*5.2));
    headTilt+=.06*Math.sin(t*10.5-.3);
   }else if(act==='sad'){
    bob=4+Math.sin(t*1.6+index)*2;
    lean=.06;headTilt+=.14;
   }else if(act==='sit'){
    const height=(pose.chair?.seatHeight??.665)-.15-(pose.y||0);
    bob=clamp(512-skel.hipY-18-height/(.00545*(pose.scale||1)),0,skel.legSpan*.68)+Math.sin(t*1.8+index)*1.5;
    lean=.03;
   }else if(act==='ride'){
    bob=48+Math.sin(t*14)*2;
    lean=.18;
   }else if(act==='lean'){
    bob=12+Math.sin(t*2+index)*1.5;
    lean=.14;
   }else if(act==='standUp'){
    const up=smoothstep(elapsed/.45);
    bob=lerp(52,0,up);lean=lerp(.12,0,up);
   }else if(act==='crouch'){
    bob=46+Math.sin(t*2.4+index)*1.5;
    lean=.18;
   }else if(act==='punch'){
    const u=combatPhase>=0?combatPhase:Math.min(1,elapsed/.52);
    const wind=smoothstep(u/.22), strike=snapStrike((u-.2)/.18), recoil=smoothstep((u-.52)/.42);
    bob=lerp(4,12,strike)-recoil*4;
    lean=lerp(-.12*wind,.24,strike)-recoil*.14;
    shiftX=lerp(-10*wind,22,strike)-recoil*12;
    squashX=1+.06*strike-.03*recoil;squashY=1-.04*strike+.02*recoil;
   }else if(act==='dodge'){
    // Dynamic weave/slip dodge: quick drop & lean back with squash, then spring recover
    const u=combatPhase>=0?combatPhase:((t*1.9)%1);
    const ev=hitPulse>0?hitPulse:elasticPulse(clamp((u-.1)/.65,0,1));
    bob=10+ev*28;lean=-.06-ev*.28;shiftX=-ev*26;
    squashY=1-ev*.1;squashX=1+ev*.08;headTilt+=ev*.16;
   }else if(act==='aim'){
    bob=8;lean=.08;
   }else if(act==='shoot'){
    const cyc=source.shotAge!=null?source.shotAge*4:(t*5.5)%1;
    const rec=cyc<.28?Math.sin(Math.PI*(cyc/.28)):0;
    bob=8+rec*4;lean=.08-rec*.14;shiftX=-rec*8;headTilt-=rec*.08;
   }else if(act==='takeCover'){
    bob=48+Math.sin(t*3)*2;lean=.22;headTilt+=.12;
   }else if(act==='grapple'){
    const s=Math.sin(t*9.5);
    bob=14+Math.abs(s)*5;lean=.16+s*.1;shiftX=s*10;headTilt+=.08+s*.05;
   }else if(act==='shove'){
    const thrust=snapStrike((elapsed-.12)/.14), rec=smoothstep((elapsed-.35)/.25);
    bob=10;lean=lerp(-.1,.26,thrust)-rec*.14;shiftX=lerp(-8,22,thrust)-rec*14;
   }else if(act==='block'){
    bob=20+hitPulse*8;lean=-.12-hitPulse*.14;shiftX=-hitPulse*14;squashY=1-hitPulse*.07;squashX=1+hitPulse*.06;headTilt+=.08;
   }else if(act==='hitReact'){
    // Whiplash reaction: torso snaps back first, head lags slightly behind
    const jolt=combatPhase>=0?hitPulse:elasticPulse(Math.min(1,elapsed/.36));
    const headLag=combatPhase>=0?hitPulse:elasticPulse(Math.min(1,Math.max(0,elapsed-.04)/.36));
    bob=12+jolt*12;lean=-.32*jolt-.06;shiftX=-22*jolt;headTilt-=.24*headLag;
    squashX=1-.06*jolt;squashY=1+.06*jolt;
   }else if(act==='dash'){
    const u=combatPhase>=0?combatPhase:.5;
    const sw=smoothstep(u/.22);
    bob=lerp(14,24,sw);lean=lerp(.12,.38,sw);shiftX=20*sw;squashX=1+.1*sw;squashY=1-.08*sw;headTilt=-.14*sw;
   }else if(act==='combo'){
    const u=combatPhase>=0?combatPhase:((t*2.1)%1);
    const b1=u<.34?elasticPulse(clamp((u-.1)/.22,0,1)):0;
    const b2=u>=.34&&u<.62?elasticPulse(clamp((u-.38)/.22,0,1)):0;
    const b3=u>=.62?elasticPulse(clamp((u-.64)/.32,0,1)):0;
    bob=10+b1*4+b2*5-b3*14;
    lean=.16+(b1+b2)*.14-b3*.42;
    shiftX=(b1+b2)*18-b3*10;
    squashX=1+(b1+b2)*.05;squashY=1-(b1+b2)*.03+b3*.06;
   }else if(act==='kick'){
    const u=combatPhase>=0?combatPhase:((t*1.8)%1);
    const chamber=smoothstep(u/.2)*(1-smoothstep((u-.18)/.14));
    const ext=elasticPulse(clamp((u-.18)/.5,0,1));
    bob=12+chamber*10-ext*18;lean=.08+chamber*.1-ext*.36;shiftX=-ext*12;
    squashY=1-.06*chamber+.08*ext;squashX=1+.05*chamber-.05*ext;headTilt=.16*ext;
   }else if(act==='uppercut'){
    const u=combatPhase>=0?combatPhase:((t*1.6)%1);
    const wind=smoothstep(u/.22), rise=snapStrike((u-.22)/.2), rec=smoothstep((u-.66)/.34);
    bob=lerp(lerp(8,34,wind),-16,rise)+rec*18;
    lean=lerp(lerp(.04,.24,wind),-.16,rise)+rec*.14;
    shiftX=lerp(-8*wind,18,rise)-rec*10;
    squashY=1-.08*wind+.13*rise-.05*rec;
    squashX=1+.07*wind-.08*rise+.02*rec;
   }else if(act==='clash'){
    bob=14+Math.sin(t*44)*2;lean=.26;shiftX=12+Math.sin(t*44)*2;
   }else if(act==='parry'){
    const u=combatPhase>=0?combatPhase:Math.min(1,elapsed/.4);
    const snap=elasticPulse(clamp((u-.15)/.48,0,1));
    bob=10-snap*6;lean=-.14*snap;shiftX=snap*10;
   }else if(act==='knockback'){
    const ku=combatPhase>=0?combatPhase:.4;
    const bounce=ku>=.72&&ku<=.88?Math.sin(Math.PI*(ku-.72)/.16):0;
    bob=18+bounce*18;lean=-.22*(1-bounce*.5);shiftX=-6*(1-ku*.5);
    squashY=1-bounce*.14;squashX=1+bounce*.12;
    bodyRot=(-.46+.06*Math.sin(t*14))*(1-ku*.35);
   }else if(act==='powerUp'){
    bob=22+Math.sin(t*32)*2.5;lean=.08;squashY=.95+.03*Math.sin(t*24);squashX=1.05;headTilt=-.12;
   }else if(act==='fall'){
    const tip=smoothstep(elapsed/.32);
    bob=22*tip;lean=-.22*tip;
    bodyRot=(-.34+.06*Math.sin(t*12))*tip;
   }else if(act==='lie'){
    bob=40;lean=.05;headTilt+=.18;
    bodyRot=-Math.PI/2+.075+.015*Math.sin(t*1.6+index);
   }else if(act==='argue'){
    bob=2*Math.sin(t*11);lean=.1+.04*Math.sin(t*11);headTilt+=.06*Math.sin(t*11);
   }else if(act==='hug'){
    bob=4;lean=.12;
   }else if(act==='carry'){
    bob=4+Math.sin(t*2.4)*1.5;lean=-.05;
   }else if(act==='work'){
    bob=6;lean=.1;headTilt+=.14;
   }else if(act==='dance'){
    bob=-9*Math.abs(Math.sin(t*6.5))+3;
    shiftX=Math.sin(t*3.25)*14;
    lean=Math.sin(t*3.25)*.09;
    squashY=1+.04*Math.cos(t*13);
    headTilt+=Math.sin(t*6.5-.4)*.1;
   }else if(act==='clap'){
    bob=-5*Math.abs(Math.sin(t*8.5));
    headTilt+=.05*Math.sin(t*8.5);
   }else if(act==='kneel'){
    bob=72+Math.sin(t*2+index)*1.5;
    lean=.08;headTilt+=.05;
   }else if(act==='facepalm'){
    bob=8;lean=.09;headTilt+=.16+.04*Math.sin(t*5);
   }else if(act==='shrug'){
    bob=-4+Math.sin(t*3.5)*2;squashY=.96;squashX=1.05;headTilt+=.15;
   }else if(act==='bow'){
    const u=smoothstep(elapsed/.42);
    bob=22*u;lean=.44*u;headTilt+=.18*u;
   }else if(act==='stretch'){
    const s=.55+.45*Math.sin(t*2.2);
    bob=-8*s;lean=-.1*s;squashY=1+.06*s;squashX=1-.04*s;headTilt-=.14*s;
   }else if(act==='salute'){
    bob=-3;lean=-.02;squashY=1.03;headTilt=0;
   }else if(act==='panic'){
    bob=-6*Math.abs(Math.sin(t*14))+Math.sin(t*32)*2.5;
    shiftX=Math.sin(t*11)*14;lean=Math.sin(t*11)*.12;
    headTilt+=Math.sin(t*18)*.14;
   }else if(act==='point'){
    lean=.055;
   }else if(act==='shock'&&elapsed<.25){
    const pop=Math.sin(Math.PI*(elapsed/.25));
    bob=-10*pop;squashY=1+.07*pop;squashX=1-.05*pop;
   }
   // Emotional posture modulation (scaled by configurable pose.intensity 0.2..2.0)
   function emotion(src,weight){
    const em=src.expression,inten=(src.intensity??1)*weight;
    if(em==='fear'||em==='anxious'||em==='nervous'||em==='terrified'){
     bob+=Math.sin(t*(em==='terrified'?16:12)+index)*(em==='terrified'?1.5:.85)*inten;
     lean-=(em==='terrified'?.055:.028)*inten;
    }else if(em==='tired'){
     bob+=6*inten;lean+=.07*inten;headTilt+=.1*inten;
    }else if(em==='sarcastic'){
     headTilt-=.09*inten;
    }else if(em==='angry'){
     lean+=.05*inten;
    }
   }
   if(pose.previousFace)emotion(pose.previousFace,1-pose.faceBlend);
   emotion(pose,pose.faceBlend??1);
   // Independent head & torso layer overrides
   if(source.headAction==='nod')headTilt+=.14*Math.sin(t*8);
   else if(source.headAction==='shake')headTilt+=.04*Math.sin(t*14);
   else if(source.headAction==='lookUp')headTilt-=.14;
   else if(source.headAction==='lookDown')headTilt+=.16;
   else if(source.headAction==='tiltLeft')headTilt-=.18;
   else if(source.headAction==='tiltRight')headTilt+=.18;
   if(source.torsoAction==='leanForward')lean+=.16;
   else if(source.torsoAction==='leanBack')lean-=.14;
   else if(source.torsoAction==='slouch'){bob+=10;lean+=.12;}
   else if(source.torsoAction==='tense'){squashY*=1.04;lean+=.06;}
   if(act==='idle'||act==='auto'){
    bob+=idle.bob;lean+=idle.lean;shiftX+=idle.shiftX;headTilt+=idle.headTilt;squashY*=idle.squashY;
   }
   if(source.action==='shock'||(source===pose&&alarm))headTilt+=.07;
   else if(act==='phone')headTilt+=.16;
   if(['readPhone','typePhone','openDrawer','searchPocket'].includes(source.upperAction||act))headTilt+=.19;
   if((source.upperAction||act)==='serveFood')lean+=.24*Math.sin(Math.PI*clamp(elapsed/1.7,0,1));
   else if(act==='think')headTilt-=.08;
   else if(speaking||act==='talk')headTilt+=.026*Math.sin(t*2.4+index);
   if(source.peek!=null){
    const duck=1-source.peek;
    bob=lerp(bob,108+hitPulse*9+Math.sin(t*3)*2,duck);
    lean=lerp(lean,.32-hitPulse*.15,duck);
    shiftX-=duck*(13+hitPulse*12);headTilt+=duck*.12;
   }
   return {bob,lean,squashX,squashY,tuck,headTilt,bodyRot,shiftX};
  }

  let body=evalBody(action,pose);
  if(prior&&actionBlend<1){
   const pb=evalBody(prevAction,prior);
   body={
    bob:lerp(pb.bob,body.bob,actionBlend),
    lean:lerp(pb.lean,body.lean,actionBlend),
    squashX:lerp(pb.squashX,body.squashX,actionBlend),
    squashY:lerp(pb.squashY,body.squashY,actionBlend),
    tuck:lerp(pb.tuck,body.tuck,actionBlend),
    headTilt:lerp(pb.headTilt,body.headTilt,actionBlend),
    bodyRot:lerp(pb.bodyRot,body.bodyRot,actionBlend),
    shiftX:lerp(pb.shiftX,body.shiftX,actionBlend)
   };
  }


  if(pose.handover?.role==='receive'&&pose.handover.prop){
   body.headTilt+=.1*Math.sin(Math.PI*pose.handover.u);
  }
  const {bob,lean,squashX,squashY,tuck,headTilt,bodyRot,shiftX}=body;
  // Secondary-motion hair sway with inertia from body lean/shiftX and walk bounce
  const hairSway=((walking||running)&&walkWeight>.01
   ?Math.sin(step*2*Math.PI-.6)*(running?6.5:3.8)*walkWeight
   :Math.sin(t*2.2+index-.4)*1.3)-shiftX*.28;

  c.save();
  if(mirror){c.translate(320,0);c.scale(-1,1);}
  if(Math.abs(bodyRot)>.001){
   // Dynamic anatomical pivot so tall, short, and obese bodies lie/fall without distortion or clipping
   const down=smoothstep((Math.abs(bodyRot)-.52)/1.03);
   const pivotY=lerp(skel.hipY+56,skel.footY-42,down);
   const srcY=lerp(skel.hipY+56,skel.hipY-16,down);
   c.translate(160-bodyRot*72*(1-down),pivotY);
   c.scale(1-.06*down,1-.06*down);
   c.rotate(bodyRot);c.translate(-160,-srcY);
  }

  // Subtle foot tap when arms crossed
  const tapLift=action==='crossed'?Math.max(0,Math.sin(t*7.5))*5:0;
  const strideScale=isBack?.22:lerp(.26,1,clamp(yawFull/.65,0,1));

  function evalLeg(side,act,source=pose){
   const {elapsed,combatPhase,hitPulse,jumpPhase}=source;
   let stride=0, lift=0, footRot=0, kneeBend=0;
   if((walking||running)&&walkWeight>.001){
    const sneak=act==='sneak'||act==='sneakLeft';
    const ph=(step+(side>0?.5:0))%1;
    const sw=Math.max(0,ph*2-1);
    const amp=(running?56:sneak?30:40)*strideScale;
    stride=(ph<.5?amp-amp*4*ph:-amp+amp*2*sw*sw*(3-2*sw))*walkWeight;
    lift=Math.sin(Math.PI*sw)*(running?50:sneak?44:32)*walkWeight;
    footRot=(ph<.5?lerp(sneak?.16:.12,-.16,ph*2):lerp(sneak?-.3:-.24,.18,sw))*walkWeight;
    kneeBend=(running?24+lift*.4:sneak?36+lift*.45:12+lift*.3)*walkWeight;
   }else if(act==='sit'||act==='ride'){
    const profileLike=isProfile||yaw>.2;
    const sitScale=skel.legSpan/175;
    stride=profileLike?(act==='ride'?22:36)*sitScale:side*-6;
    lift=act==='ride'?18*sitScale:0;
    footRot=act==='ride'?.08:0;
    kneeBend=(profileLike?(act==='ride'?74:68):(act==='ride'?34:26))*sitScale;
   }else if(act==='faint'){
    const u=smoothstep(elapsed/.65);
    stride=side*14*u;lift=10*u;kneeBend=18*u;footRot=-.32*u;
   }else if(act==='standUp'){
    const up=smoothstep(elapsed/.45);
    stride=lerp(isProfile||yaw>.2?30:side*8,0,up);
    kneeBend=lerp(56,0,up);
   }else if(act==='crouch'){
    stride=side*14;kneeBend=58;
   }else if(act==='kneel'){
    const profileLike=isProfile||yaw>.2;
    if(side===1){stride=profileLike?32:16;kneeBend=66;}
    else{stride=profileLike?-24:-14;lift=20;footRot=.55;kneeBend=86;}
   }else if(act==='dance'){
    const g=Math.sin(t*3.25+(side>0?0:Math.PI));
    stride=side*18+g*10;lift=Math.max(0,g)*14;kneeBend=14+Math.max(0,-g)*18;
   }else if(act==='clap'){
    stride=side*12;kneeBend=8+4*Math.abs(Math.sin(t*8.5));
   }else if(act==='facepalm'){
    stride=side*10;kneeBend=10;
   }else if(act==='shrug'){
    stride=side*14;kneeBend=8;
   }else if(act==='bow'){
    const u=smoothstep(elapsed/.42);
    stride=side*8;kneeBend=10*u;
   }else if(act==='stretch'){
    stride=side*12;lift=5*(.5+.5*Math.sin(t*2.2));footRot=.12;
   }else if(act==='salute'){
    stride=side*4;kneeBend=0;
   }else if(act==='panic'){
    const p=Math.sin(t*14+(side>0?0:Math.PI));
    stride=side*20+p*12;lift=Math.max(0,p)*24;kneeBend=18+Math.max(0,p)*16;
   }else if(act==='punch'){
    const u=combatPhase>=0?combatPhase:Math.min(1,elapsed/.52);
    const lunge=snapStrike((u-.18)/.18)*(1-smoothstep((u-.55)/.4));
    stride=side*(26+lunge*18);kneeBend=20+lunge*18;footRot=side<0?-.18*lunge:0;
   }else if(act==='dodge'){
    // Deep weight shift back onto rear foot during slip/weave dodge
    const u=combatPhase>=0?combatPhase:((t*1.9)%1);
    const ev=hitPulse>0?hitPulse:elasticPulse(clamp((u-.1)/.65,0,1));
    stride=side*24-ev*18;kneeBend=22+ev*34;footRot=side>0?-.18*ev:.1*ev;
   }else if(act==='block'||act==='aim'||act==='shoot'||act==='grapple'||act==='shove'){
    stride=side*24-(act==='block'?hitPulse*10:0);kneeBend=24+(act==='block'?hitPulse*14:0);
   }else if(act==='takeCover'){
    stride=side*16;kneeBend=60;
   }else if(act==='hitReact'){
    const jolt=combatPhase>=0?hitPulse:elasticPulse(Math.min(1,elapsed/.36));
    stride=side*26-jolt*14;lift=side===1?16*jolt:0;kneeBend=18+jolt*16;footRot=-.2*jolt;
   }else if(act==='dash'){
    stride=side===1?52:-48;lift=side===1?12:28;kneeBend=30;
   }else if(act==='combo'){
    const u=combatPhase>=0?combatPhase:((t*2.1)%1);
    if(u>.62&&side===1){
     const chamber=smoothstep((u-.62)/.08)*(1-smoothstep((u-.7)/.08));
     const ks=elasticPulse(clamp((u-.65)/.32,0,1));
     stride=24*chamber+88*ks;lift=56*chamber+122*ks;footRot=-.42*ks;kneeBend=46*chamber+10*ks;
    }else{
     const stepFwd=u<.34?elasticPulse(clamp((u-.1)/.22,0,1)):elasticPulse(clamp((u-.38)/.22,0,1));
     stride=side*(26+stepFwd*14);kneeBend=24+stepFwd*12;
    }
   }else if(act==='kick'){
    const u=combatPhase>=0?combatPhase:((t*1.8)%1);
    const chamber=smoothstep(u/.2)*(1-smoothstep((u-.18)/.14));
    const ext=elasticPulse(clamp((u-.18)/.5,0,1));
    if(side===1){stride=26*chamber+90*ext;lift=66*chamber+124*ext;footRot=-.42*ext;kneeBend=52*chamber+10*ext;}
    else{stride=-22-ext*8;kneeBend=18+chamber*18;}
   }else if(act==='uppercut'||act==='clash'||act==='parry'||act==='powerUp'){
    stride=side*30;kneeBend=act==='powerUp'?36:24;
   }else if(act==='knockback'){
    if(side===1){stride=54;lift=84;footRot=-.45;kneeBend=28;}
    else{stride=-34;lift=36;footRot=.3;kneeBend=32;}
   }else if(act==='fall'){
    const tip=smoothstep(elapsed/.32);
    if(side===1){stride=48*tip;lift=72*tip;footRot=-.45*tip;kneeBend=28*tip;}
    else{stride=-26*tip;lift=16*tip;footRot=.25*tip;kneeBend=20*tip;}
   }else if(act==='lie'){
    const br=Math.sin(t*1.6+index);
    if(side===1){stride=14;lift=12;kneeBend=32;footRot=-.38;}
    else{stride=-4;lift=4;kneeBend=14;footRot=-.32+br*.03;}
   }else if(act==='jump'&&jumpPhase>=0){
    if(jumpPhase<.15||jumpPhase>=.75&&jumpPhase<.92){kneeBend=20;}
    else if(jumpPhase>=.15&&jumpPhase<.75){footRot=.22;kneeBend=18;}
   }else if(act==='crossed'&&side===1){
    footRot=-tapLift*.03;
   }else if(isTrueIdle&&(act==='idle'||act==='auto')){
    if(side===idle.kneeSide){kneeBend=idle.kneeAmt;lift=idle.footTap*.45;}
    if(side===idle.footSide){footRot=-idle.footTap*.035;}
   }
   if(source.peek!=null){
    stride=lerp(side*42,side*24,source.peek);
    kneeBend=lerp(82,24,source.peek);
   }
   return {stride,lift,footRot,kneeBend};
  }

  // Compute legs (far leg first, near leg second) coupled to waist hipShiftX
  const hipShiftX=6*walkWeight+shiftX*.72;
  const waistX=160+hipShiftX, waistY=skel.hipY+bob;
  const applyTorsoTransform=()=>{
   c.translate(waistX,waistY);
   c.rotate(lean);
   c.scale(squashX,squashY*kidTorsoY*pitchScaleY);
   c.translate(0,-120);
  };
  const legOrder=isProfile||isBack34||yaw>.25?[1,-1]:[-1,1];
  const legDraw=side=>{
   const isFar=(isProfile||isBack34||yaw>.25)&&side===1;
   let lg=evalLeg(side,action);
   if(actionBlend<1&&prevAction!==action){
    const pl=evalLeg(side,prevAction,prior||pose);
    lg={
     stride:lerp(pl.stride,lg.stride,actionBlend),
     lift:lerp(pl.lift,lg.lift,actionBlend),
     footRot:lerp(pl.footRot,lg.footRot,actionBlend),
     kneeBend:lerp(pl.kneeBend,lg.kneeBend,actionBlend)
    };
   }
   leg(side,bob,lg.stride,lg.lift,lg.footRot,lg.kneeBend,yaw,yawFull,isProfile,isBack,isFar,tuck,hipShiftX);
  };

  // Compute arms (upperAction runs independently from locomotion when specified!)
  const torchFlag=(flash&&luna&&action==='auto'||prop==='torch')&&!isBack&&!isBack34;
  const armCtx={clearance:pose.clearance,scale:pose.scale,hipShiftX,peek:pose.peek,shotAge:pose.shotAge,previous:pose.previousPose,released:pose.released,propColor:pose.propColor,heldHands:pose.heldHands??null,mirror,t,yaw,yawFull,isProfile,isBack,isBack34,walking,running,walkWeight,step,action,upperAction,prevAction,actionBlend,combatPhase,hitPulse,speaking,alarm,torch:torchFlag,prop,handover:pose.handover??null,jumpPhase,elapsed,idle};
  const armLeft=computeArm(-1,armCtx);
  const armRight=computeArm(1,armCtx);

  // Anime Aura behind body during powerUp or clash
  if(action==='powerUp'||auraColor){
   const ac=auraColor||'#ffd966';
   c.save();
   for(let k=0;k<3;k++){
    const pulse=1+.08*Math.sin(t*18+k*2);
    c.globalAlpha=.28-k*.07;
    c.fillStyle=ac;
    c.beginPath();
    c.ellipse(160,265+bob*.5,(82+k*18)*pulse,(175+k*22)*pulse,0,0,Math.PI*2);
    c.fill();
   }
   c.restore();
  }

  // Subtle anime afterimage ghost trail during high-speed dodges & dashes
  if((action==='dodge'&&Math.abs(shiftX)>10)||(action==='dash'&&shiftX>8)){
   c.save();
   c.globalAlpha=.22;
   c.translate(160-shiftX*.9,255+bob);
   c.fillStyle=smearColor||color;
   c.beginPath();c.ellipse(0,-65,50,52,0,0,Math.PI*2);c.fill();
   c.beginPath();c.ellipse(0,30,44,72,lean,0,Math.PI*2);c.fill();
   c.restore();
  }

  // Draw far leg
  legDraw(legOrder[0]);

  // Draw far arm BEHIND torso when turned (3/4, profile, or back-3/4):
  // side===1 is the far shoulder behind the chest, side===-1 is the near shoulder in front.
  const turned=isProfile||isBack34||yaw>.2;
  const keepFarFront=!isBack&&!isBack34&&(['playGuitar','typePhone','readPhone','serveFood','carry','eat','drink'].includes(upperAction||action)||!isProfile&&(action==='crossed'||action==='clap'||action==='shrug'||action==='stretch'||action==='panic'));
  if(turned&&!keepFarFront){
   c.save();applyTorsoTransform();
   arm(armRight.sh,armRight.el,armRight.ha,1,true,{...armRight.opts,behindTorso:true});
   c.restore();
  }

  // Draw near leg + pelvis bridge so pants ALWAYS stay welded to the waist with zero gap
  legDraw(legOrder[1]);
  if(silMode||(bottom!=='skirt'&&bottom!=='longSkirt'&&outfit!=='dress')){
   const pelW=isProfile?Math.max(26,(skel.profileBack+skel.profileChest+skel.bellyFront*.65)*.5):lerp(Math.max(skel.waistHalf*.95,skel.bellyHalf*.82),28,yawFull);
   oval(waistX,waistY+4,pelW,18+skel.bellyDrop*.22,silMode?SIL_COL:pants,silMode?SIL_COL:ink,4.5);
  }
  drawSkirt(bob,isProfile,yaw,hipShiftX);

  // Draw torso, long hair behind torso, head, and near/front arms pivoted at the WAIST
  c.save();
  applyTorsoTransform();

  // Long hair behind torso (for front & 3/4)
  if((style==='long'||style==='wavy'||style==='braids'||style==='longStraight'||style==='longCurly'||style==='boxBraids')&&!hasHijab&&!isBack&&!isBack34&&!isProfile){
   c.save();c.translate(hairSway-yaw*10,0);
   if(style==='braids'||style==='boxBraids'){
    for(let k=-2;k<=2;k++){
     const bx=k*22;
     path(`M${bx-7} -84 Q${bx-10} -10 ${bx-6} 44 Q${bx} 52 ${bx+6} 44 Q${bx+10} -10 ${bx+7} -84Z`,hair,ink,4);
     if(!silMode)oval(bx,38,6,4,gold,ink,2);
    }
   }else{
    path('M-68 -87 Q-84 -2 -76 42 Q0 72 77 42 L66 -90Z',hair);
   }
   c.restore();
  }

  // In front/back view, draw non-crossed arms behind torso unless overlay gestures or props
  const idleArmFront=idle.armEnv>.01&&!['lookAround','nod','stretch'].includes(idle.armQuirk);
  const hasAnyProp=prop!=='none'||!!(pose.heldHands?.left||pose.heldHands?.right);
  const frontOverlay=!isBack&&(['sit','typePhone','readPhone','openDrawer','serveFood','searchPocket','playGuitar'].includes(upperAction||action)||(prior&&actionBlend<.9&&['crossed','think','talk','phone','clap','facepalm','salute','shrug','dance','bow','kneel','stretch','panic','lie','bellyLaugh','dramaticGasp','interrupt','whisper','flex','slowClap'].includes(prior.upperAction||prevAction))||!!pose.handover||idleArmFront||action==='lie'||action==='crossed'||action==='think'||action==='talk'||action==='laugh'||action==='bellyLaugh'||action==='dramaticGasp'||action==='doubleTake'||action==='interrupt'||action==='whisper'||action==='flex'||action==='slowClap'||action==='eyebrowRaise'||action==='faint'||action==='phone'||action==='dodge'||action==='punch'||action==='aim'||action==='shoot'||action==='takeCover'||action==='grapple'||action==='shove'||action==='block'||action==='hitReact'||action==='combo'||action==='uppercut'||action==='clash'||action==='parry'||action==='powerUp'||action==='hug'||action==='argue'||action==='eat'||action==='drink'||action==='carry'||action==='work'||action==='dance'||action==='clap'||action==='kneel'||action==='facepalm'||action==='shrug'||action==='sneak'||action==='sneakLeft'||action==='bow'||action==='stretch'||action==='salute'||action==='panic'||hasAnyProp);
  if(!turned&&!frontOverlay){
   arm(armLeft.sh,armLeft.el,armLeft.ha,-1,false,{...armLeft.opts,behindTorso:true});
   arm(armRight.sh,armRight.el,armRight.ha,1,false,{...armRight.opts,behindTorso:true});
  }

  function drawGuitar(){
   c.save();c.scale(mirror||isBack?-1:1,1);c.translate(-22,76);c.rotate(-.27);
   line([0,0],[146,0],19,ink);line([0,0],[146,0],13,'#845335');
   oval(143,0,18,12,'#b66a34',ink,4);
   oval(-13,0,44,42,'#a65327',ink,4);oval(23,0,30,32,'#e79a43',ink,4);
   oval(-11,0,41,38,'#e79a43');oval(11,0,15,15,ink,'#ffe09e',3);
   for(let i=52;i<130;i+=10)line([i,-6],[i,6],1.5,cream);
   for(let j=-4;j<=4;j+=2)line([-31,j],[145,j],.9,cream);
   c.restore();
  }

  const guitar=(upperAction||action)==='playGuitar';
  if(guitar&&(isBack||isBack34))drawGuitar();
  torso(yaw,isProfile,isBack,isBack34,t,backYaw,lean);
  if(guitar&&!isBack&&!isBack34)drawGuitar();

  // Head
  c.save();
  const headX=isProfile?4:isBack34?lerp(0,-4,backYaw):yaw*8;
  const talking=+(speaking||action==='talk');
  const talkWeight=prior?lerp(+(prior.speaking||prevAction==='talk'),talking,actionBlend):talking;
  const headBob=(action==='sit'?0:bob*.32)+talkWeight*1.15*Math.sin(t*4.2+index)+pitch*7;
  c.translate(headX,skel.headY+headBob);
  c.rotate(headTilt);
  if(headScale!==1)c.scale(headScale,headScale/kidTorsoY);

  if(isBack)headBack(hairSway,pitchY);
  else if(isBack34)headBack34(hairSway,backYaw,pitchY);
  else if(isProfile)headProfile(t,alarm,headPose,hairSway);
  else headFront34(t,alarm,headPose,yaw,hairSway);
  c.restore();

  // Foreground arms (near arm in 3/4, profile & back-3/4, plus foreground gestures)
  if((upperAction||action)==='typePhone'&&(!turned&&frontOverlay||keepFarFront)){
   // Draw the tapping index on top of the screen, whichever hand holds it.
   const pair=[[armLeft,-1],[armRight,1]];
   if(armLeft.opts.gesture==='point')pair.reverse();
   for(const [a,side] of pair)arm(a.sh,a.el,a.ha,side,false,a.opts);
  }else if(turned){
   if(keepFarFront)arm(armRight.sh,armRight.el,armRight.ha,1,false,armRight.opts);
   arm(armLeft.sh,armLeft.el,armLeft.ha,-1,false,armLeft.opts);
  }else if(frontOverlay){
   arm(armLeft.sh,armLeft.el,armLeft.ha,-1,false,armLeft.opts);
   arm(armRight.sh,armRight.el,armRight.ha,1,false,armRight.opts);
  }

  c.restore();

  // Dynamic anime smear arcs ONLY on peak high-velocity strike / flash-step frames
  if(action==='combo'||action==='kick'||action==='uppercut'||action==='dash'||action==='parry'){
   const u=combatPhase>=0?combatPhase:((t*2)%1);
   let smearAlpha=0;
   if(action==='dash')smearAlpha=u>.18&&u<.72?Math.sin(Math.PI*(u-.18)/.54)*.75:0;
   else if(action==='uppercut')smearAlpha=u>.22&&u<.58?Math.sin(Math.PI*(u-.22)/.36)*.88:0;
   else if(action==='kick')smearAlpha=u>.24&&u<.58?Math.sin(Math.PI*(u-.24)/.34)*.85:0;
   else if(action==='parry')smearAlpha=u>.22&&u<.56?Math.sin(Math.PI*(u-.22)/.34)*.85:0;
   else if(action==='combo'){
    const b1=u>.14&&u<.3?Math.sin(Math.PI*(u-.14)/.16)*.72:0;
    const b2=u>.4&&u<.56?Math.sin(Math.PI*(u-.4)/.16)*.76:0;
    const b3=u>.66&&u<.88?Math.sin(Math.PI*(u-.66)/.22)*.9:0;
    smearAlpha=Math.max(b1,b2,b3);
   }
   if(smearAlpha>.05){
    const sc=smearColor||'#fff3b8';
    c.save();
    c.strokeStyle=sc;c.lineCap='round';c.globalAlpha=smearAlpha*.65;
    if(action==='dash'){
     for(let k=0;k<4;k++){
      c.lineWidth=8-k*1.5;
      c.beginPath();c.moveTo(24,165+k*60);c.lineTo(126,165+k*60);c.stroke();
     }
    }else if(action==='uppercut'){
     c.lineWidth=11;c.beginPath();c.arc(196,178,56,-1.15,.2);c.stroke();
     c.strokeStyle='#ffffff';c.lineWidth=4;c.beginPath();c.arc(196,178,56,-1.05,.1);c.stroke();
    }else if(action==='kick'||(action==='combo'&&u>.62)){
     c.lineWidth=12;c.beginPath();c.arc(195,292,86,-1.0,.3);c.stroke();
     c.strokeStyle='#ffffff';c.lineWidth=4;c.beginPath();c.arc(195,292,86,-.9,.2);c.stroke();
    }else if(action==='combo'){
     c.lineWidth=10;c.beginPath();c.arc(210,214,62,-.6,.5);c.stroke();
    }else if(action==='parry'){
     c.lineWidth=9;c.beginPath();c.arc(212,175,54,-1.35,.2);c.stroke();
    }
    c.restore();
   }
  }

  c.restore();
  if(!silMode)drawEmote(emote,t,skel.hipY-skel.torsoLen+skel.headY+bob);
 };
}

// Generous transparent margin around the 320x512 rig so obese bellies, broad shoulders,
// tall legs, horns, tails, weapons, knockback, kicks, auras, and emotes never clip.
const RIG_W=320, RIG_H=512;
const PAD_X=184, PAD_TOP=148, PAD_BOTTOM=68;
const CANVAS_W=RIG_W+PAD_X*2;
const CANVAS_H=RIG_H+PAD_TOP+PAD_BOTTOM;
const BASE_SPRITE_W=1.74, BASE_SPRITE_H=2.79;
export const SPRITE_W=BASE_SPRITE_W*(CANVAS_W/RIG_W);
export const SPRITE_H=BASE_SPRITE_H*(CANVAS_H/RIG_H);
export const SPRITE_CENTER_Y=PAD_BOTTOM/CANVAS_H;

// Clean 2D canvas preview renderer for Character Lab, Editor avatars, and close-up portraits.
export function renderCharacterPreview(ctx,spec,index=0,opts={}){
 const {
  t=.2,relYaw=0,action='idle',expression='auto',speaking=false,
  cueText='',cueElapsed=0,cueDuration=3,silhouetteOnly=false,
  renderEngine=spec.renderEngine||'v3',zoom=1,
  mode='full',width=ctx.canvas.width,height=ctx.canvas.height,offsetX=0,offsetY=0,clear=true
 }=opts;
 if(clear)ctx.clearRect(offsetX,offsetY,width,height);
 const skel=computeSkeleton(spec,index);
 ctx.save();
 ctx.beginPath();ctx.rect(offsetX,offsetY,width,height);ctx.clip();
 if(mode==='face'){
  // Enlarged portrait framing centered squarely on the head
  const headCanvasY=skel.hipY-120*skel.torsoHeightScale+skel.headY*skel.torsoHeightScale;
  const fZoom=(Math.min(width,height)/235)*zoom;
  ctx.translate(offsetX+width/2,offsetY+height*.54);
  ctx.scale(fZoom,fZoom);
  ctx.translate(-160,-headCanvasY+6);
 }else{
  // Full-body fit respecting padded height so horns, tall legs & obese bellies stay inside frame
  const fit=Math.min(width/500,height/660)*zoom;
  ctx.translate(offsetX+width/2,offsetY+height*.94);
  ctx.scale(fit,fit);
  ctx.translate(-160,-skel.footY-14);
 }
 const draw=model(ctx,{...spec,silhouetteOnly,renderEngine},index);
 draw(t,1,false,{walking:action==='right'||action==='left'||action==='sneak'||action==='sneakLeft',running:action==='runRight'||action==='runLeft',relYaw,action,expression,distance:t*1.2,speaking,cueText,cueElapsed,cueDuration,elapsed:t,jumpPhase:action==='jump'?(t%1):-1,silhouetteOnly,renderEngine});
 ctx.restore();
}

export function character(spec,index){
 const isMobile=typeof window!=='undefined'&&Math.min(window.innerWidth||999,window.innerHeight||999)<760;
 const DPR=isMobile?1.2:1.5;
 const cv=document.createElement('canvas');cv.width=Math.round(CANVAS_W*DPR);cv.height=Math.round(CANVAS_H*DPR);
 const c=cv.getContext('2d');
 let baseSpec=spec, outfitKey='', activeSpec=spec, unified=null, unifiedReport=null;
 let muzzle=null;
 const recordMuzzle=p=>{muzzle=[(p.x/cv.width-.5)*SPRITE_W,(1-p.y/cv.height-SPRITE_CENTER_Y)*SPRITE_H]};
 let draw=model(c,spec,index,recordMuzzle);
 const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;map.minFilter=map.magFilter=THREE.LinearFilter;map.generateMipmaps=false;
 const material=new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,alphaTest:.025});
 // A seated rider needs real near/far leg depth against the motorcycle mesh, not a camera-facing offset.
 let mountMaterial=null,mountDepth=null,mountDepthBytes=null,mountUniform={value:0};
 function setMountDepth(depth,scale){
  if(!depth){sprite.material=material;return;}
  if(!mountMaterial){
   mountDepthBytes=new Uint8Array(CANVAS_W*CANVAS_H*4);mountDepth=new THREE.DataTexture(mountDepthBytes,CANVAS_W,CANVAS_H,THREE.RGBAFormat);mountDepth.flipY=true;mountDepth.minFilter=mountDepth.magFilter=THREE.NearestFilter;mountDepth.generateMipmaps=false;
   mountMaterial=material.clone();mountMaterial.onBeforeCompile=shader=>{
    shader.uniforms.mountDepthMap={value:mountDepth};shader.uniforms.mountUnit=mountUniform;
    shader.vertexShader='varying vec3 vMountDepth;\n'+shader.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;','vMountDepth = vec3(mvPosition.z,projectionMatrix[2][2],projectionMatrix[3][2]);\n gl_Position = projectionMatrix * mvPosition;');
    shader.fragmentShader='uniform sampler2D mountDepthMap;\nuniform float mountUnit;\nvarying vec3 vMountDepth;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\n vec4 md = texture2D(mountDepthMap,vMapUv);\n gl_FragDepth = gl_FragCoord.z;\n if(md.a > .5){float rigZ=(md.r*65280.0+md.g*255.0)/65535.0*512.0-256.0;float eyeZ=vMountDepth.x+rigZ*mountUnit;gl_FragDepth=clamp((vMountDepth.y*eyeZ+vMountDepth.z)/(-eyeZ)*.5+.5,0.0,1.0);}');
   };mountMaterial.customProgramCacheKey=()=> 'motorcycle-lower-depth-v1';
  }
  const {x0,y0,w,h,S,zbuf}=depth;mountDepthBytes.fill(0);
  for(let yy=Math.max(0,y0+PAD_TOP-2);yy<Math.min(CANVAS_H,y0+PAD_TOP+Math.ceil(h/S)+2);yy++)for(let xx=Math.max(0,x0+PAD_X-2);xx<Math.min(CANVAS_W,x0+PAD_X+Math.ceil(w/S)+2);xx++){
   const X=Math.floor((xx-PAD_X-x0+.5)*S),Y=Math.floor((yy-PAD_TOP-y0+.5)*S);let z=-Infinity;
   if(X>=0&&X<w&&Y>=0&&Y<h)z=zbuf[Y*w+X];
   if(!Number.isFinite(z)){for(let dy=-2*S;dy<=2*S;dy+=S)for(let dx=-2*S;dx<=2*S;dx+=S){let a=X+dx,b=Y+dy;if(a>=0&&a<w&&b>=0&&b<h)z=Math.max(z,zbuf[b*w+a]);}}
   if(!Number.isFinite(z))continue;const n=Math.round((Math.max(-256,Math.min(256,z))+256)/512*65535),i=(yy*CANVAS_W+xx)*4;mountDepthBytes[i]=n>>8;mountDepthBytes[i+1]=n&255;mountDepthBytes[i+3]=255;
  }
  mountUniform.value=2.79/512*(scale||1);mountDepth.needsUpdate=true;sprite.material=mountMaterial;
 }
 const sprite=new THREE.Sprite(material);sprite.scale.set(SPRITE_W,SPRITE_H,1);sprite.center.set(.5,SPRITE_CENTER_Y);
 const shadow=new THREE.Mesh(new THREE.CircleGeometry(.64,24),new THREE.MeshBasicMaterial({color:'#15232c',transparent:true,opacity:.27,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.scale.set(1,.55,1);shadow.position.y=.155;
 let custom=null;
 const update=(t,phase,power,flash,pose)=>{
  if(pose?.outfit){
   const o=pose.outfit;
   const nextKey=o.changed?[o.outfit,o.bottom,o.shoes,o.headwear,o.eyewear,o.accessory,o.style,o.facialHair,o.age,o.hair,o.size,o.color,o.pants,o.cap,o.glasses,o.earrings,o.freckles].join('|'):'';
   if(nextKey!==outfitKey){
    outfitKey=nextKey;
    activeSpec=o.changed?{...baseSpec,...o}:baseSpec;unified=null;draw=model(c,activeSpec,index,recordMuzzle);
   }
  }
  muzzle=null;
  c.setTransform(DPR,0,0,DPR,PAD_X*DPR,PAD_TOP*DPR);
  c.clearRect(-PAD_X,-PAD_TOP,CANVAS_W,CANVAS_H);
  unifiedReport=null;
  if(custom)c.drawImage(custom,0,0,RIG_W,RIG_H);
  else if(wantsUnifiedRig(pose?.m2UnifiedRig,activeSpec)){
   const reason=unsupportedUnifiedReason(pose,activeSpec,pose.m2UnifiedRig);
   if(reason){unifiedReport={enabled:true,used:false,reason};draw(t,phase,flash,pose);}
   else {unified??=createUnifiedActorRenderer(urbanSpec(activeSpec,pose.m2UnifiedRig.visualVersion==='cartoon9'?pose.urbanStyle:null),index);unifiedReport=unified(c,t,pose,pose.m2UnifiedRig);}
  }else draw(t,phase,flash,pose);
  setMountDepth(unifiedReport?.mountDepth,pose?.scale);if(unifiedReport)delete unifiedReport.mountDepth;
  const illuminated=flash||pose?.lit;
  material.color.set('#ffffff').multiplyScalar(custom?1:.55+.45*Math.max(power,illuminated?.86:0));
  if(mountMaterial)mountMaterial.color.copy(material.color);
  map.needsUpdate=true;
 };
 return {sprite,shadow,update,dispose(){map.dispose();material.dispose();mountMaterial?.dispose();mountDepth?.dispose();},get muzzle(){return muzzle},get widthFactor(){return getActorWidthFactor(baseSpec)},get unifiedReport(){return unifiedReport},configure(next){baseSpec=next;activeSpec=next;unified=null;outfitKey='';draw=model(c,next,index,recordMuzzle)},setImage(img){custom=img;map.needsUpdate=true;}};
}
