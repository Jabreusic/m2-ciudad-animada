// M2 Character Lab V3: Interactive visual character designer with sliders,
// full-body 360° preview, enlarged face portrait, stature/silhouette lineup,
// and exportable JSON presets compatible with M2 Ciudad Animada.
import {
 headShapes,jawShapes,chinShapes,noseShapes,eyeShapes,browShapes,lipShapes,earShapes,
 complexions,hairFrontStyles,hairSideStyles,hairBackStyles,hairlines,tailStyles,
 buildAnatomyPresets,normalizeAnatomy,normalizeFace,normalizeHairConfig,
 computeSkeleton,v3CastPresets,getActorWorldScale,sampleTextViseme
} from './character-v3.js';
import {
 genders,builds,ages,haircuts,facialHairs,outfits,bottoms,shoeTypes,
 headwears,eyewears,accessories,actions,expressions,props as storyProps
} from './story.js';
import {actorPresets} from './project.js';
import {renderCharacterPreview,model} from './characters.js';
import {Vector3 as V,Quaternion as Q} from '../vendor/three.module.js';
import {createBodyRig3D,solveBodyRig3D,renderBodyRig3D,ankleForSole} from './animation-lab/rig3d/body-rig.js';
import {renderCalibratedV3Head} from './animation-lab/rig3d/head-v3-morphed.js';
import {resolvePropArchetype} from './animation-lab/rig3d/prop-archetypes.js';
import {evaluateUnifiedPerformance} from './animation-lab/rig3d/performance-channels.js';
import {resolvePerformanceConfig} from './performance-engine/config.js';
const LAB_PERF_CFG=resolvePerformanceConfig(null,{enabled:true});

const $=id=>document.getElementById(id);
const LIB_KEY='m2_char_library_v1';

const ANATOMY_SLIDERS=[
 {key:'height',label:'Altura',min:.70,max:1.35,step:.01,fmt:v=>Math.round(v*170)+' cm ('+v.toFixed(2)+')'},
 {key:'weight',label:'Peso / Volumen',min:.60,max:1.85,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'shoulders',label:'Ancho de hombros',min:.70,max:1.55,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'belly',label:'Abdomen / Barriga',min:.65,max:1.95,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'waist',label:'Cintura',min:.65,max:1.65,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'neckWidth',label:'Grosor de cuello',min:.65,max:1.65,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'neckLength',label:'Largo de cuello',min:.55,max:1.45,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'legLength',label:'Longitud de piernas',min:.72,max:1.32,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'armLength',label:'Longitud de brazos',min:.75,max:1.30,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'muscle',label:'Musculatura / Definición',min:0,max:1,step:.01,fmt:v=>Math.round(v*100)+'%'}
];

const FACE_STRUCTURE_SLIDERS=[
 {key:'headWidth',label:'Ancho de cabeza',min:.78,max:1.28,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'headHeight',label:'Alto de cabeza',min:.82,max:1.24,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'jawWidth',label:'Ancho de mandíbula',min:.72,max:1.35,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'chinLength',label:'Largo de mentón',min:.75,max:1.35,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'cheekFullness',label:'Volumen de mejillas',min:0,max:1,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'cheekbones',label:'Pómulos marcados',min:0,max:1,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'doubleChin',label:'Papada',min:0,max:1,step:.01,fmt:v=>Math.round(v*100)+'%'}
];

const FACE_FEATURE_SLIDERS=[
 {key:'eyeSize',label:'Tamaño de ojos',min:.68,max:1.38,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'eyeSpacing',label:'Separación de ojos',min:.80,max:1.25,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'eyeTilt',label:'Inclinación de ojos',min:-.35,max:.35,step:.01,fmt:v=>Math.round(v*57)+'°'},
 {key:'browThickness',label:'Grosor de cejas',min:.55,max:1.85,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'noseWidth',label:'Ancho de nariz',min:.65,max:1.55,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'noseLength',label:'Largo de nariz',min:.70,max:1.45,step:.01,fmt:v=>Math.round(v*100)+'%'}
];

const FACE_DETAIL_SLIDERS=[
 {key:'lipFullness',label:'Volumen de labios',min:0,max:1.5,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'mouthWidth',label:'Ancho de boca',min:.72,max:1.35,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'earSize',label:'Tamaño de orejas',min:.60,max:1.45,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'eyeBags',label:'Ojeras',min:0,max:1,step:.01,fmt:v=>Math.round(v*100)+'%'},
 {key:'wrinkles',label:'Arrugas',min:0,max:1,step:.01,fmt:v=>Math.round(v*100)+'%'}
];

const HAIR_SLIDERS=[
 {key:'volume',label:'Volumen de cabello',min:.6,max:1.6,step:.01,fmt:v=>Math.round(v*100)+'%'}
];

const VIEWS=[
 {label:'Frente',deg:0},{label:'¾ →',deg:42},{label:'Perfil →',deg:90},
 {label:'Espalda ¾',deg:135},{label:'Espalda',deg:180},{label:'Perfil ←',deg:-90},{label:'¾ ←',deg:-42}
];

const QUICK_POSES=[
 {label:'Reposo',action:'idle'},
 {label:'Caminar',action:'right'},
 {label:'Hablar',action:'talk'},
 {label:'Apuntar',action:'point'},
 {label:'Sentado',action:'sit'},
 {label:'Agachado',action:'crouch'},
 {label:'Escribir cel',action:'typePhone'},
 {label:'Celebrar',action:'celebrate'},
 {label:'Facepalm',action:'facepalm'},
 {label:'Pánico',action:'panic'},
 {label:'Abrazar',action:'hug'},
 {label:'Aplaudir',action:'clap'}
];

function fillSelect(id,map){
 const el=$(id);el.replaceChildren();
 for(const [k,v] of Object.entries(map))el.add(new Option(v,k));
}

function mountSliders(containerId,defs,prefix){
 const host=$(containerId);host.replaceChildren();
 for(const d of defs){
  const wrap=document.createElement('label');
  wrap.innerHTML=`<div class="slider-head"><span>${d.label}</span><output id="${prefix}_${d.key}_out"></output></div><input type="range" id="${prefix}_${d.key}" min="${d.min}" max="${d.max}" step="${d.step}">`;
  host.append(wrap);
 }
}

fillSelect('fBuild',builds);
fillSelect('aTail',tailStyles);
fillSelect('fcHeadShape',headShapes);
fillSelect('fcJawShape',jawShapes);
fillSelect('fcChinShape',chinShapes);
fillSelect('fcEyeShape',eyeShapes);
fillSelect('fcBrowShape',browShapes);
fillSelect('fcNoseShape',noseShapes);
fillSelect('fcLipShape',lipShapes);
fillSelect('fcEarShape',earShapes);
fillSelect('fcComplexion',complexions);
fillSelect('fFacialHair',facialHairs);
fillSelect('fStyle',haircuts);
fillSelect('hcFront',hairFrontStyles);
fillSelect('hcSides',hairSideStyles);
fillSelect('hcBack',hairBackStyles);
fillSelect('hcHairline',hairlines);
fillSelect('fGender',genders);
fillSelect('fAge',ages);
fillSelect('fOutfit',outfits);
fillSelect('fBottom',bottoms);
fillSelect('fShoes',shoeTypes);
fillSelect('fHeadwear',headwears);
fillSelect('fEyewear',eyewears);
fillSelect('fAccessory',accessories);
fillSelect('pAction',{...actions,crouch:'Agachado (Flexión)'});
fillSelect('pExpr',expressions);
if($('pProp'))fillSelect('pProp',storyProps);

mountSliders('anatomySliders',ANATOMY_SLIDERS,'an');
mountSliders('faceStructureSliders',FACE_STRUCTURE_SLIDERS,'fc');
mountSliders('faceFeatureSliders',FACE_FEATURE_SLIDERS,'fc');
mountSliders('faceDetailSliders',FACE_DETAIL_SLIDERS,'fc');
mountSliders('hairSliders',HAIR_SLIDERS,'hc');

for(const v of VIEWS){
 const b=document.createElement('button');
 b.className='btn';b.textContent=v.label;
 b.onclick=()=>{
  $('pSpin').checked=false;
  $('pYaw').value=v.deg;
  $('pYawRead').textContent=v.deg+'°';
  $('fullLabel').textContent=v.label;
 };
 $('viewBar').append(b);
}

function syncQuickPoseHighlight(){
 const cur=$('pAction').value;
 for(const x of $('poseBar').children)x.classList.toggle('active',x.dataset.quickPose===cur);
}
for(const qp of QUICK_POSES){
 const b=document.createElement('button');
 b.className='btn';b.textContent=qp.label;b.dataset.quickPose=qp.action;
 b.onclick=()=>{
  $('pAction').value=qp.action;
  syncQuickPoseHighlight();
 };
 $('poseBar').append(b);
}
$('pAction').addEventListener('change',syncQuickPoseHighlight);

let engineMode='compare3d';
function setEngineMode(next){
 engineMode=['compare3d','rig3d','compare','v4','v3'].includes(next)?next:'compare3d';
 for(const b of $('engineBar').children){
  b.classList.toggle('active',b.dataset.engine===engineMode);
 }
}
for(const b of $('engineBar').children){
 b.onclick=()=>setEngineMode(b.dataset.engine);
}

// Load real cast specs (Joan, Alex, Lía, Doña Yeya, etc.) cleanly from cap03.json if available
const capCastPresets={};
try{
 const capData=await (await fetch('demos/animation-lab/cap03.json')).json();
 for(const ch of capData.characters||[])capCastPresets[ch.id]=ch;
}catch{/* offline fallback */}

let cachedRigSpecKey='';
let cachedRig3D=null;
function getLiveBodyRig3D(){
 const key=JSON.stringify(charSpec);
 if(key!==cachedRigSpecKey||!cachedRig3D){
  cachedRigSpecKey=key;
  cachedRig3D=createBodyRig3D(charSpec,0);
 }
 return cachedRig3D;
}

const FLAT_PLATE_POSE={thumb:[0,1.15,-.15,-.2],index:[0,0,0,0],middle:[0,0,0,0],ring:[0,0,0,0],pinky:[0,0,0,0]};
function buildLabRig3DPose(rig,t,relYaw,act,expr,speak,txt){
 const s=rig.skel;
 const useAnatomy=$('pAnatomy')?$('pAnatomy').checked:true;
 const natural=$('pNatural')?$('pNatural').checked:true;
 const prop=$('pProp')?$('pProp').value:'none';
 const g0=ankleForSole(s,0);
 const breath=Math.sin(t*1.9);
 const contrapposto=natural?Math.sin(t*.65)*.5+.35:0;
 const sampled=speak?sampleTextViseme(txt||'Hola',t%4,4,expr==='auto'?'neutral':expr,0):null;
 const jawOpen=speak?Math.max(.18,sampled?.open??.45):0;
 const viseme=speak?(sampled?.viseme||'A'):'closed';
 const pose={
  baseV2:true,
  wardrobeV4:useAnatomy,
  garmentMesh:useAnatomy?'all':false,
  anatomy:useAnatomy?{dt:1/24}:null,
  bodyYaw:relYaw,
  groundedFeet:[true,true],
  pelvisOffset:[natural?contrapposto*5:0,8+breath*.8,0],
  pelvisTilt:natural?-contrapposto*.035:0,
  chestLeanX:natural?contrapposto*.025:0,
  chestTwist:natural?contrapposto*.06:0,
  shoulderLiftL:natural?-contrapposto*1.6:0,
  shoulderLiftR:natural?contrapposto*1.6:0,
  headYaw:natural?Math.sin(t*.55)*.14:0,
  headPitch:natural?breath*.02:0,
  gazeX:natural?Math.sin(t*.55)*2.0:0,
  blink:Math.max(0,1-Math.abs((t%3.1)-1.9)*16),
  expression:expr==='auto'?'neutral':expr,
  speaking:speak,jawOpen,viseme,
  leftFootTarget:[-s.footSpread,g0.lift,0],
  rightFootTarget:[s.footSpread,g0.lift,0]
 };
 if(act==='right'||act==='left'||act==='runRight'||act==='runLeft'){
  const cyc=(t*1.15)%1,stanceRatio=.62;
  const legEval=ph=>{
   const gr=ph<stanceRatio,sw=gr?0:(ph-stanceRatio)/(1-stanceRatio);
   const lift=gr?0:Math.pow(Math.sin(Math.PI*sw),1.4)*20;
   const z=gr?(26-(ph/stanceRatio)*52):(-26+(.5-.5*Math.cos(Math.PI*sw))*52);
   const roll=gr?(ph<.14?-.18*(1-ph/.14):ph>stanceRatio-.16?.24*((ph-(stanceRatio-.16))/.16):0):(.24*(1-sw)-.18*sw);
   const gA=ankleForSole(s,roll);
   return {gr,roll,target:[0,lift+gA.lift,z+gA.pivot]};
  };
  const lS=legEval(cyc),rS=legEval((cyc+.5)%1),phRad=cyc*Math.PI*2;
  lS.target[0]=-s.footSpread;rS.target[0]=s.footSpread;
  pose.walkingBase=true;pose.groundedFeet=[lS.gr,rS.gr];
  pose.leftFootTarget=lS.target;pose.rightFootTarget=rS.target;
  pose.leftFootRoll=lS.roll;pose.rightFootRoll=rS.roll;
  pose.pelvisOffset=[-Math.sin(phRad)*5,4-Math.cos(phRad*2)*3,0];
  pose.pelvisTwist=Math.cos(phRad)*.09;pose.chestTwist=-Math.cos(phRad-.18)*.12;pose.chestLeanZ=.07;
  pose.leftHandTarget=[-s.shoulderHalf-14,s.legSpan+14,12+Math.cos(phRad)*30];
  pose.rightHandTarget=[s.shoulderHalf+14,s.legSpan+14,12-Math.cos(phRad)*30];
 }else if(act==='sit'){
  pose.seatWeight=1;pose.pelvisOffset=[0,10-s.legSpan*.46,-11];
  pose.pelvisTilt=.12;pose.lumbarPitch=.14;
  pose.leftFootTarget=[-s.footSpread,g0.lift,66];pose.rightFootTarget=[s.footSpread,g0.lift,66];
  pose.leftHandTarget=[-s.shoulderHalf-10,s.legSpan+pose.pelvisOffset[1]+22,52];
  pose.rightHandTarget=[s.shoulderHalf+14,s.legSpan+pose.pelvisOffset[1]+38,56];
  pose.rightGesture='open';
 }else if(act==='crouch'){
  const gC=ankleForSole(s,.14);
  pose.seatWeight=1;pose.pelvisOffset=[0,10-s.legSpan*.49,-15];
  pose.pelvisTilt=.18;pose.lumbarPitch=.22;pose.chestLeanZ=.11;
  pose.leftFootRoll=.14;pose.rightFootRoll=.14;
  pose.leftFootTarget=[-s.footSpread*1.04,gC.lift,62+gC.pivot];
  pose.rightFootTarget=[s.footSpread*1.04,gC.lift,50+gC.pivot];
  pose.leftHandTarget=[-s.shoulderHalf-12,s.legSpan+pose.pelvisOffset[1]+14,48];
  pose.rightHandTarget=[s.shoulderHalf+14,s.legSpan+pose.pelvisOffset[1]+10,54];
 }else if(act==='point'){
  const w=.5+.5*Math.sin(t*2.4);
  pose.chestTwist=.14;pose.headYaw=.22;pose.gazeX=2.6;
  pose.rightHandTarget=[s.shoulderHalf+44,s.legSpan+s.torsoLen*.58+12*w,66];
  pose.rightHandOpts={pose:'point'};
 }else if(act==='talk'||act==='argue'||act==='wave'){
  const w=.5+.5*Math.sin(t*3.8);
  pose.leftHandTarget=[-s.shoulderHalf-16,s.legSpan+24+18*w,34];
  pose.rightHandTarget=[s.shoulderHalf+22,s.legSpan+42+24*(1-w),48];
  pose.leftGesture='open';pose.rightGesture=act==='wave'?'wave':'open';
 }else if(act==='crossed'){
  pose.leftHandTarget=[s.shoulderHalf*.3,s.legSpan+s.torsoLen*.42,40];
  pose.rightHandTarget=[-s.shoulderHalf*.3,s.legSpan+s.torsoLen*.48,46];
 }else if(act==='think'){
  pose.headPitch=.10;pose.headRoll=.06;
  pose.rightHandTarget=[10,s.legSpan+s.torsoLen+14,34];pose.rightHandOpts={pose:'pinch'};
 }else if(act!=='idle'&&act!=='auto'){
  // Route all Fase 1 unified actions (typePhone, readPhone, celebrate, facepalm, panic, hug, clap, drink, eat, laugh, etc.)
  const perf=evaluateUnifiedPerformance(rig.spec,0,{action:act,upperAction:act,expression:expr==='auto'?'neutral':expr,speaking:speak,elapsed:t%3.2,cueElapsed:t%3.2,cueDuration:3.2},t,s,null,LAB_PERF_CFG);
  const b=perf.body, pY=8+b.pelvisY;
  pose.pelvisOffset=[b.pelvisX,pY,0];
  pose.pelvisTilt=b.pelvisTilt;pose.lumbarPitch=b.lumbar;pose.chestLeanZ=b.chest;pose.chestLeanX=b.lateral;
  pose.shoulderLiftL=b.shoulderL;pose.shoulderLiftR=b.shoulderR;pose.torsoSquash=b.squash;
  pose.headPitch+=b.headPitch;pose.headRoll=(pose.headRoll||0)+b.headRoll;
  pose.browRaiseL=b.browL+(act==='eyebrowRaise'?-.08:0);pose.browRaiseR=b.browR+(act==='eyebrowRaise'?.30:0);
  if(act==='panic')pose.headYaw+=Math.sin(t*8.5)*.22;
  if(act==='phone'||act==='readPhone'||act==='typePhone'){pose.headPitch+=.14;pose.gazeY=2.4;}
  if(!speak&&(act==='laugh'||act==='bellyLaugh')){pose.speaking=true;pose.jawOpen=.36+.24*Math.abs(Math.sin(t*11));pose.viseme='A';}
  if(!speak&&act==='dramaticGasp'){pose.speaking=true;pose.jawOpen=.52;pose.viseme='O';}
  if(!speak&&act==='eat'){pose.speaking=true;pose.jawOpen=.12+.16*Math.abs(Math.sin(t*7.5));pose.viseme='E';}
  const ph=perf.hands(0,pY,{left:0,right:.5});
  pose.leftHandTarget=ph.left.v;pose.rightHandTarget=ph.right.v;
  pose.leftGesture=ph.left.hand;pose.rightGesture=ph.right.hand;
  pose.leftHandOpts={pose:ph.left.hand};pose.rightHandOpts={pose:ph.right.hand};
  // Fase 3 full-body kinematics inside Character Lab
  if(act==='jump'){
   const ju=(t*.95)%1;
   if(ju>=.22&&ju<.78){
    const arc=Math.sin(Math.PI*((ju-.22)/.56));
    pose.airborne=true;pose.groundedFeet=[false,false];pose.pelvisOffset=[0,58*arc,0];
    pose.leftFootTarget=[-s.footSpread,g0.lift+34*arc,16*arc];pose.rightFootTarget=[s.footSpread,g0.lift+28*arc,-14*arc];
   }
  }else if(act==='kneel'){
   const gToe=ankleForSole(s,.24);
   pose.seatWeight=1;pose.pelvisOffset=[0,10-s.legSpan*.48,-8];
   pose.leftFootTarget=[-s.footSpread,g0.lift,48];pose.rightFootTarget=[s.footSpread,gToe.lift,-48+gToe.pivot];
  }else if(act==='lie'||act==='fall'||act==='faint'){
   pose.bodyPitch=-Math.PI*.46;pose.bodyRoll=act==='fall'?.26:act==='faint'?-.18:0;
   pose.groundedFeet=[false,false];pose.seatWeight=1;pose.pelvisOffset=[0,-(s.footY-s.hipY-26),0];
   pose.leftFootTarget=[-s.footSpread,0,0];pose.rightFootTarget=[s.footSpread,0,0];
  }else if(act==='bow'){
   pose.lumbarPitch=.32;pose.chestLeanZ=.36;pose.pelvisOffset=[0,-2,-14];
  }else if(act==='dance'){
   const dp=t*5.4,bounce=Math.abs(Math.sin(dp));
   pose.pelvisOffset=[Math.sin(dp*.5)*10,8-12*(1-bounce),0];
   pose.leftFootTarget=[-s.footSpread*1.18,g0.lift+Math.max(0,Math.sin(dp))*8,0];
   pose.rightFootTarget=[s.footSpread*1.18,g0.lift+Math.max(0,-Math.sin(dp))*8,0];
  }else if(act==='ride'){
   const steer=Math.sin(t*2.2)*6;
   pose.seatWeight=1;pose.groundedFeet=[false,false];pose.kneeFlare=.62;pose.chestLeanZ=.22;
   pose.pelvisOffset=[0,8-s.legSpan*.34,-10];
   pose.leftFootTarget=[-s.footSpread*1.95,28,16];pose.rightFootTarget=[s.footSpread*1.95,28,16];
   pose.leftHandTarget=[-(s.shoulderHalf+16),s.legSpan+pose.pelvisOffset[1]+s.torsoLen*.60+steer*.4,62-steer];
   pose.rightHandTarget=[s.shoulderHalf+16,s.legSpan+pose.pelvisOffset[1]+s.torsoLen*.60-steer*.4,62+steer];
   pose.leftGesture='handlebar';pose.rightGesture='handlebar';
   pose.vehicleMount={type:'motorcycle',steer};
  }else if(act==='kick'){
   const k=Math.sin(Math.PI*Math.min(1,Math.max(0,((t*2.0)%1)/.72)));
   pose.groundedFeet=[true,k<.1];pose.pelvisOffset=[-10*k,8-4*k,0];
   pose.leftFootTarget=[-s.footSpread,g0.lift,0];pose.rightFootTarget=[s.footSpread+12*k,g0.lift+s.legSpan*.64*k,86*k];
  }else if(act==='knockback'){
   pose.airborne=true;pose.groundedFeet=[false,false];pose.bodyPitch=-.58;pose.bodyRoll=-.18;pose.pelvisOffset=[0,36,-22];
   pose.leftFootTarget=[-s.footSpread*1.2,44,38];pose.rightFootTarget=[s.footSpread*1.3,30,20];
  }else if(act==='takeCover'){
   pose.seatWeight=1;pose.pelvisOffset=[0,10-s.legSpan*.46,-14];
   pose.leftFootTarget=[-s.footSpread*1.1,g0.lift,56];pose.rightFootTarget=[s.footSpread*1.1,g0.lift,44];
  }else if(act==='dash'){
   const gToe=ankleForSole(s,.24);pose.chestLeanZ=.42;pose.pelvisOffset=[0,-14,0];
   pose.leftFootTarget=[-s.footSpread,g0.lift,46];pose.rightFootTarget=[s.footSpread,gToe.lift,-48+gToe.pivot];
  }else if(act==='powerUp'||act==='clash'||act==='grapple'||act==='block'){
   pose.pelvisOffset=[0,-8,0];
   pose.leftFootTarget=[-s.footSpread*1.38,g0.lift,14];pose.rightFootTarget=[s.footSpread*1.38,g0.lift,-14];
  }
 }
 const effProp=prop!=='none'?prop:(act==='phone'||act==='readPhone'||act==='typePhone')?'phone':act==='serveFood'?'plate':act==='drink'?'glass':act==='playGuitar'?'guitar':(act==='aim'||act==='shoot')?'gun':'none';
 if(effProp==='phone'){
  pose.propPhone={hand:'right',localPos:act==='typePhone'?[s.shoulderHalf*.36,s.legSpan+s.torsoLen*.48+pose.pelvisOffset[1],50]:[s.shoulderHalf*.55,s.legSpan+s.torsoLen*.54+pose.pelvisOffset[1],54],tilt:act==='typePhone'?.18:.08};
  pose.headYaw=.12;pose.headPitch=.14;pose.gazeX=1.6;pose.gazeY=2.4;
 }else if(effProp==='glass'){
  const sip=act==='drink'?.5+.5*Math.sin(t*2.2):0;
  pose.propGlass={hand:'right',localPos:[s.shoulderHalf*.65*(1-sip)+12*sip,s.legSpan+s.torsoLen*.50+pose.pelvisOffset[1]+sip*42,50-sip*6],tilt:.05*Math.sin(t*2)+sip*.18};
 }else if(effProp==='plate'){
  const q=new Q().setFromAxisAngle(new V(0,1,0),relYaw+Math.PI+.22).multiply(new Q().setFromAxisAngle(new V(1,0,0),-Math.PI/2));
  pose.propPlate={hand:'right',localPos:[s.shoulderHalf+20,s.legSpan+s.torsoLen*.52+pose.pelvisOffset[1],64],radius:25};
  pose.rightHandOpts={pose:FLAT_PLATE_POSE,frameQuat:q};
 }else if(effProp!=='none'){
  const arch=resolvePropArchetype(effProp);
  if(arch){
   pose.propGeneric={id:effProp,hand:'left',localPos:arch.offset(s,-1,pose.pelvisOffset[1]),tilt:effProp==='guitar'?Math.sin(t*5)*.04:0};
   pose.leftGesture=arch.gripPose;
   if(arch.twoHanded){
    pose.rightHandTarget=[s.shoulderHalf+18,s.legSpan+pose.pelvisOffset[1]+s.torsoLen*.40+(effProp==='guitar'?Math.sin(t*10)*7:0),50];
    pose.rightGesture=effProp==='guitar'?'guitar':'cylinder';
   }
  }
 }
 return pose;
}

// Tabs
for(const btn of $('labTabs').children){
 btn.onclick=()=>{
  for(const b of $('labTabs').children)b.classList.toggle('active',b===btn);
  for(const p of document.querySelectorAll('.tab-pane'))p.classList.toggle('active',p.id==='tab-'+btn.dataset.tab);
 };
}

let currentPresetKey='japosai';
let charSpec=structuredClone(v3CastPresets.japosai);
let lineupSil=false;

function ensureFullSpec(raw){
 const base={
  id:raw.id||'personaje_v3',
  name:raw.name||'Personaje V3',
  gender:raw.gender||'male',
  age:raw.age||'adult',
  build:raw.build||'average',
  skin:raw.skin||'#cf8e66',
  color:raw.color||'#3e82b5',
  hair:raw.hair||'#231c26',
  pants:raw.pants||'#2f3b52',
  style:raw.style||'short',
  facialHair:raw.facialHair||'none',
  outfit:raw.outfit||'tee',
  bottom:raw.bottom||'pants',
  shoes:raw.shoes||'sneakers',
  headwear:raw.headwear||(raw.cap?'cap':'none'),
  eyewear:raw.eyewear||(raw.glasses?'glasses':'none'),
  accessory:raw.accessory||'none',
  earrings:!!raw.earrings,
  freckles:!!raw.freckles,
  size:Number.isFinite(+raw.size)?+raw.size:1
 };
 base.anatomy=normalizeAnatomy(raw.anatomy,base.build);
 base.face=normalizeFace(raw.face,base);
 base.hairConfig=normalizeHairConfig(raw.hairConfig);
 if(raw.cartoon9Look!==undefined)base.cartoon9Look=structuredClone(raw.cartoon9Look);
 if(raw.voice)base.voice=structuredClone(raw.voice);
 return base;
}

function syncUiFromSpec(){
 $('fBuild').value=charSpec.build;
 $('aTail').value=charSpec.anatomy.tail;
 for(const d of ANATOMY_SLIDERS){
  $('an_'+d.key).value=charSpec.anatomy[d.key];
  $('an_'+d.key+'_out').textContent=d.fmt(charSpec.anatomy[d.key]);
 }
 $('fcHeadShape').value=charSpec.face.headShape;
 $('fcJawShape').value=charSpec.face.jawShape;
 $('fcChinShape').value=charSpec.face.chinShape;
 $('fcEyeShape').value=charSpec.face.eyeShape;
 $('fcBrowShape').value=charSpec.face.browShape;
 $('fcNoseShape').value=charSpec.face.noseShape;
 $('fcLipShape').value=charSpec.face.lipShape;
 $('fcEarShape').value=charSpec.face.earShape;
 $('fcComplexion').value=charSpec.face.complexion;
 $('fcUseEyeColor').checked=!!charSpec.face.eyeColor;
 if(charSpec.face.eyeColor)$('fcEyeColor').value=charSpec.face.eyeColor;
 $('fFacialHair').value=charSpec.facialHair;
 for(const d of [...FACE_STRUCTURE_SLIDERS,...FACE_FEATURE_SLIDERS,...FACE_DETAIL_SLIDERS]){
  $('fc_'+d.key).value=charSpec.face[d.key];
  $('fc_'+d.key+'_out').textContent=d.fmt(charSpec.face[d.key]);
 }
 $('fStyle').value=charSpec.style;
 $('hcFront').value=charSpec.hairConfig.front;
 $('hcSides').value=charSpec.hairConfig.sides;
 $('hcBack').value=charSpec.hairConfig.back;
 $('hcHairline').value=charSpec.hairConfig.hairline;
 for(const d of HAIR_SLIDERS){
  $('hc_'+d.key).value=charSpec.hairConfig[d.key];
  $('hc_'+d.key+'_out').textContent=d.fmt(charSpec.hairConfig[d.key]);
 }
 $('fName').value=charSpec.name;
 $('fId').value=charSpec.id;
 $('fGender').value=charSpec.gender;
 $('fAge').value=charSpec.age;
 $('fOutfit').value=charSpec.outfit;
 $('fBottom').value=charSpec.bottom;
 $('fShoes').value=charSpec.shoes;
 $('fHeadwear').value=charSpec.headwear;
 $('fEyewear').value=charSpec.eyewear;
 $('fAccessory').value=charSpec.accessory;
 $('fSkin').value=charSpec.skin;
 $('fHair').value=charSpec.hair;
 $('fColor').value=charSpec.color;
 $('fPants').value=charSpec.pants;
 $('fEarrings').checked=!!charSpec.earrings;
 $('fFreckles').checked=!!charSpec.freckles;
 refreshJsonAndMetrics();
}

function readSpecFromUi(buildChanged=false){
 const nextBuild=$('fBuild').value;
 if(buildChanged&&buildAnatomyPresets[nextBuild]){
  charSpec.build=nextBuild;
  charSpec.anatomy=normalizeAnatomy({...buildAnatomyPresets[nextBuild],tail:$('aTail').value},nextBuild);
  charSpec.size=+charSpec.anatomy.height.toFixed(2);
  syncUiFromSpec();
  return;
 }
 charSpec.build=nextBuild;
 charSpec.anatomy.tail=$('aTail').value;
 for(const d of ANATOMY_SLIDERS){
  const v=+$('an_'+d.key).value;
  charSpec.anatomy[d.key]=v;
  $('an_'+d.key+'_out').textContent=d.fmt(v);
 }
 charSpec.size=+Math.min(1.35,Math.max(.72,charSpec.anatomy.height)).toFixed(2);
 charSpec.face.headShape=$('fcHeadShape').value;
 charSpec.face.jawShape=$('fcJawShape').value;
 charSpec.face.chinShape=$('fcChinShape').value;
 charSpec.face.eyeShape=$('fcEyeShape').value;
 charSpec.face.browShape=$('fcBrowShape').value;
 charSpec.face.noseShape=$('fcNoseShape').value;
 charSpec.face.lipShape=$('fcLipShape').value;
 charSpec.face.earShape=$('fcEarShape').value;
 charSpec.face.complexion=$('fcComplexion').value;
 charSpec.face.eyeColor=$('fcUseEyeColor').checked?$('fcEyeColor').value:'';
 charSpec.facialHair=$('fFacialHair').value;
 for(const d of [...FACE_STRUCTURE_SLIDERS,...FACE_FEATURE_SLIDERS,...FACE_DETAIL_SLIDERS]){
  const v=+$('fc_'+d.key).value;
  charSpec.face[d.key]=v;
  $('fc_'+d.key+'_out').textContent=d.fmt(v);
 }
 charSpec.style=$('fStyle').value;
 charSpec.hairConfig.front=$('hcFront').value;
 charSpec.hairConfig.sides=$('hcSides').value;
 charSpec.hairConfig.back=$('hcBack').value;
 charSpec.hairConfig.hairline=$('hcHairline').value;
 for(const d of HAIR_SLIDERS){
  const v=+$('hc_'+d.key).value;
  charSpec.hairConfig[d.key]=v;
  $('hc_'+d.key+'_out').textContent=d.fmt(v);
 }
 charSpec.name=$('fName').value.trim()||'Personaje V3';
 charSpec.id=$('fId').value.trim().toLowerCase().replace(/[^a-z0-9_-]+/g,'_')||'personaje_v3';
 charSpec.gender=$('fGender').value;
 charSpec.age=$('fAge').value;
 charSpec.outfit=$('fOutfit').value;
 charSpec.bottom=$('fBottom').value;
 charSpec.shoes=$('fShoes').value;
 charSpec.headwear=$('fHeadwear').value;
 charSpec.cap=charSpec.headwear==='cap';
 charSpec.eyewear=$('fEyewear').value;
 charSpec.glasses=charSpec.eyewear!=='none';
 charSpec.accessory=$('fAccessory').value;
 charSpec.skin=$('fSkin').value;
 charSpec.hair=$('fHair').value;
 charSpec.color=$('fColor').value;
 charSpec.pants=$('fPants').value;
 charSpec.earrings=$('fEarrings').checked;
 charSpec.freckles=$('fFreckles').checked;
 refreshJsonAndMetrics();
}

function buildExportObject(){
 const out=structuredClone(charSpec);
 out.cap=out.headwear==='cap';
 out.glasses=out.eyewear!=='none';
 return out;
}

function refreshJsonAndMetrics(){
 const skel=computeSkeleton(charSpec,0);
 const cm=Math.round(getActorWorldScale(charSpec)*170);
 $('charMetrics').innerHTML=`
  <span>Estatura: <strong>${cm} cm</strong></span>
  <span>Hombros: <strong>${Math.round(skel.shoulderHalf*2)}px</strong></span>
  <span>Abdomen: <strong>${Math.round(skel.bellyHalf*2)}px</strong></span>
  <span>Proyección perfil: <strong>+${Math.round(skel.bellyFront)}px</strong></span>
 `;
 $('jsonOut').textContent=JSON.stringify(buildExportObject(),null,2);
}

// Preset buttons
for(const btn of document.querySelectorAll('#presetStrip [data-preset]')){
 btn.onclick=()=>{
  for(const b of document.querySelectorAll('#presetStrip [data-preset]'))b.classList.toggle('active',b===btn);
  const key=btn.dataset.preset;
  currentPresetKey=key;
  if(capCastPresets[key])charSpec=ensureFullSpec(structuredClone(capCastPresets[key]));
  else if(v3CastPresets[key])charSpec=ensureFullSpec(structuredClone(v3CastPresets[key]));
  else if(key==='tito')charSpec=ensureFullSpec(structuredClone(actorPresets[0]));
  else if(key==='luna')charSpec=ensureFullSpec(structuredClone(actorPresets[1]));
  if(key==='diablo')$('pExpr').value='evilGrin';
  else if(key==='cara_demo')$('pExpr').value='neutral';
  else $('pExpr').value='auto';
  syncUiFromSpec();
  $('status').textContent='Preset cargado: '+charSpec.name;
 };
}

$('btnRandom').onclick=()=>{
 const pick=o=>{const ks=Object.keys(o);return ks[Math.floor(Math.random()*ks.length)];};
 const r=(a,b)=>+(a+Math.random()*(b-a)).toFixed(2);
 const b=pick(builds);
 const baseA=buildAnatomyPresets[b];
 charSpec=ensureFullSpec({
  id:'custom_'+Math.floor(Math.random()*900+100),
  name:'Personaje #'+Math.floor(Math.random()*99+1),
  gender:pick(genders),age:Math.random()<.14?'elder':'adult',build:b,
  skin:['#ebd0ba','#d8a484','#cf8e66','#a96147','#8e553e','#6b3b28'][Math.floor(Math.random()*6)],
  color:['#f4ac41','#2e6b9e','#279687','#e36b88','#6cb85b','#8f6ab8','#c84b4b'][Math.floor(Math.random()*7)],
  hair:['#1a161c','#2e2024','#4a2c20','#7d5432','#c8cdd6'][Math.floor(Math.random()*5)],
  pants:['#262e3d','#323c52','#2f3644','#42364a'][Math.floor(Math.random()*4)],
  style:pick(haircuts),facialHair:Math.random()<.5?pick(facialHairs):'none',
  outfit:pick(outfits),bottom:pick(bottoms),shoes:pick(shoeTypes),
  headwear:Math.random()<.28?pick(headwears):'none',eyewear:Math.random()<.22?pick(eyewears):'none',
  accessory:Math.random()<.35?pick(accessories):'none',
  anatomy:{
   height:r(Math.max(.74,baseA.height-.08),Math.min(1.32,baseA.height+.08)),
   weight:r(Math.max(.65,baseA.weight-.15),Math.min(1.82,baseA.weight+.15)),
   shoulders:r(Math.max(.74,baseA.shoulders-.12),Math.min(1.5,baseA.shoulders+.12)),
   belly:r(Math.max(.68,baseA.belly-.15),Math.min(1.9,baseA.belly+.15)),
   waist:r(Math.max(.68,baseA.waist-.12),Math.min(1.6,baseA.waist+.12)),
   neckWidth:r(.75,1.45),neckLength:r(.62,1.32),legLength:r(.76,1.28),armLength:r(.8,1.24),
   muscle:r(0,.85),tail:'none'
  },
  face:{
   headShape:pick(headShapes),headWidth:r(.86,1.2),headHeight:r(.88,1.16),
   jawShape:pick(jawShapes),jawWidth:r(.8,1.26),chinShape:pick(chinShapes),chinLength:r(.84,1.24),
   cheekFullness:r(.05,.9),cheekbones:r(0,.85),doubleChin:baseA.weight>1.35?r(.4,.9):r(0,.25),
   noseShape:pick(noseShapes),noseWidth:r(.75,1.4),noseLength:r(.8,1.3),
   eyeShape:pick(eyeShapes),eyeSize:r(.78,1.26),eyeSpacing:r(.88,1.15),eyeTilt:r(-.18,.2),
   browShape:pick(browShapes),browThickness:r(.7,1.5),
   lipShape:pick(lipShapes),lipFullness:r(.2,1.35),mouthWidth:r(.82,1.22),
   earShape:pick(earShapes),earSize:r(.7,1.3),eyeBags:r(0,.65),wrinkles:r(0,.45),complexion:pick(complexions)
  }
 });
 currentPresetKey='custom';
 syncUiFromSpec();
 $('status').textContent='Nuevo personaje V3 generado con identidad propia.';
};

$('resetAnatomy').onclick=()=>{
 charSpec.anatomy=normalizeAnatomy(null,charSpec.build);
 syncUiFromSpec();
};
$('resetFace').onclick=()=>{
 charSpec.face=normalizeFace(null,charSpec);
 syncUiFromSpec();
};

// Wire inputs
$('fBuild').onchange=()=>readSpecFromUi(true);
for(const el of document.querySelectorAll('main select, main input')){
 if(el.id==='fBuild'||el.id.startsWith('p'))continue;
 el.oninput=()=>readSpecFromUi(false);
}
$('pYaw').oninput=()=>{
 $('pSpin').checked=false;
 $('pYawRead').textContent=$('pYaw').value+'°';
 $('fullLabel').textContent=$('pYaw').value+'°';
};
$('toggleSilQuick').onclick=()=>{
 $('pSilhouette').checked=!$('pSilhouette').checked;
 $('toggleSilQuick').classList.toggle('active',$('pSilhouette').checked);
};
$('toggleLineupSil').onclick=()=>{
 lineupSil=!lineupSil;
 $('toggleLineupSil').classList.toggle('active',lineupSil);
 $('lineupCard').classList.toggle('sil-bg',lineupSil);
 $('toggleLineupSil').textContent=lineupSil?'Ver Lineup en Color':'Probar Siluetas sin Vestuario';
};

// Export / Import / Library buttons
$('btnCopyJson').onclick=async()=>{
 try{
  await navigator.clipboard.writeText($('jsonOut').textContent);
  $('status').textContent='Preset JSON copiado al portapapeles.';
 }catch{
  $('status').textContent='Selecciona y copia el JSON manualmente.';
 }
};
$('btnDownloadJson').onclick=()=>{
 const blob=new Blob([$('jsonOut').textContent],{type:'application/json'});
 const a=document.createElement('a');
 a.href=URL.createObjectURL(blob);
 a.download=(charSpec.id||'personaje')+'-v3.json';
 a.click();
 URL.revokeObjectURL(a.href);
 $('status').textContent='Archivo '+a.download+' descargado.';
};
$('btnSaveLib').onclick=()=>{
 try{
  const raw=localStorage.getItem(LIB_KEY);
  const lib=Array.isArray(JSON.parse(raw||'[]'))?JSON.parse(raw||'[]'):[];
  const entry=buildExportObject();
  const next=[entry,...lib.filter(x=>x.name!==entry.name)].slice(0,40);
  localStorage.setItem(LIB_KEY,JSON.stringify(next));
  $('status').textContent='"'+entry.name+'" guardado en la Biblioteca del Editor Principal.';
 }catch{
  $('status').textContent='No se pudo acceder al almacenamiento local.';
 }
};
$('btnImportJson').onclick=()=>{
 const pasted=prompt('Pega aquí el JSON de un personaje M2 (objeto de characters[]):');
 if(!pasted)return;
 try{
  const parsed=JSON.parse(pasted);
  const obj=Array.isArray(parsed.characters)?parsed.characters[0]:parsed;
  charSpec=ensureFullSpec(obj);
  currentPresetKey='custom';
  syncUiFromSpec();
  $('status').textContent='Personaje importado: '+charSpec.name;
 }catch(e){
  $('status').textContent='JSON inválido: '+e.message;
 }
};

// Lineup renderer: Japosai, Ciwa, Chris, El Diablo (+ live current custom if different)
function drawMetricLineup(t){
 const cv=$('lineupCanvas'), g=cv.getContext('2d');
 const w=cv.width, h=cv.height;
 g.clearRect(0,0,w,h);
 const groundY=h-44;
 const pxPerUnit=184;
 g.save();
 g.font='700 10px Montserrat,Arial';
 for(const cm of [130,150,170,190,210]){
  const y=groundY-(cm/170)*pxPerUnit;
  if(y<12||y>groundY-8)continue;
  g.strokeStyle=lineupSil?'rgba(20,30,45,.16)':'rgba(141,241,214,.14)';
  g.lineWidth=1;g.beginPath();g.moveTo(48,y);g.lineTo(w-14,y);g.stroke();
  g.fillStyle=lineupSil?'#344457':'#89a4b5';
  g.fillText(cm+' cm',8,y+3);
 }
 g.strokeStyle=lineupSil?'rgba(20,30,45,.38)':'rgba(243,191,114,.35)';
 g.lineWidth=2;g.beginPath();g.moveTo(46,groundY);g.lineTo(w-14,groundY);g.stroke();
 g.restore();

 const cast=[
  currentPresetKey==='japosai'?charSpec:v3CastPresets.japosai,
  currentPresetKey==='ciwa'?charSpec:v3CastPresets.ciwa,
  currentPresetKey==='chris'?charSpec:v3CastPresets.chris,
  currentPresetKey==='diablo'?charSpec:v3CastPresets.diablo
 ];
 if(!['japosai','ciwa','chris','diablo'].includes(currentPresetKey))cast.push(charSpec);

 const slotW=(w-76)/cast.length;
 cast.forEach((member,idx)=>{
  const cx=58+slotW*(idx+.5);
  const scale=getActorWorldScale(member);
  const skel=computeSkeleton(member,idx);
  const drawScale=(scale*pxPerUnit)/455;
  // Shadow first
  g.save();
  g.fillStyle=lineupSil?'rgba(18,24,38,.16)':'rgba(0,0,0,.35)';
  g.beginPath();g.ellipse(cx,groundY+2,24*scale*Math.max(.85,skel.silhouetteWidthRatio*.85),5.5,0,0,Math.PI*2);g.fill();
  g.restore();

  g.save();
  g.translate(cx,groundY);
  g.scale(drawScale,drawScale);
  g.translate(-160,-skel.footY-14);
  const yaw=idx===0?.34:idx===1?-.16:idx===2?.14:idx===3?-.26:0;
  const lineupEngine=engineMode==='v3'?'v3':'v4';
  model(g,{...member,silhouetteOnly:lineupSil,renderEngine:lineupEngine},idx)(t,1,false,{
   walking:false,running:false,relYaw:yaw,action:'idle',
   expression:member.id==='diablo'?'evilGrin':member.id==='cara_demo'?'neutral':'auto',
   distance:0,speaking:false,elapsed:t,jumpPhase:-1,silhouetteOnly:lineupSil,renderEngine:lineupEngine
  });
  g.restore();

  g.save();
  g.textAlign='center';
  g.font='700 12px Montserrat,Arial';
  g.fillStyle=lineupSil?'#141e2e':'#f8f4ea';
  g.fillText(member.name,cx,h-22);
  g.font='400 10px Montserrat,Arial';
  g.fillStyle=lineupSil?'#415368':'#8df1d6';
  g.fillText(Math.round(scale*170)+' cm · '+(builds[member.build]||member.build),cx,h-7);
  g.restore();
 });
}

await document.fonts.ready;
const params=new URLSearchParams(location.search);
if(params.has('preset')){
 const pk=params.get('preset');
 const src=capCastPresets[pk]||v3CastPresets[pk];
 if(src){
  currentPresetKey=pk;
  charSpec=ensureFullSpec(structuredClone(src));
  for(const b of document.querySelectorAll('#presetStrip [data-preset]'))b.classList.toggle('active',b.dataset.preset===pk);
  if(pk==='diablo')$('pExpr').value='evilGrin';
  else if(pk==='cara_demo')$('pExpr').value='neutral';
 }
}
if(params.has('view')){
 const v=Math.max(-180,Math.min(180,Number(params.get('view'))||0));
 $('pYaw').value=v;$('pYawRead').textContent=v+'°';$('fullLabel').textContent=v+'°';
}
if(params.get('sil')==='1'){$('pSilhouette').checked=true;$('toggleSilQuick').classList.add('active');}
if(params.get('lineupSil')==='1'){
 lineupSil=true;$('toggleLineupSil').classList.add('active');$('lineupCard').classList.add('sil-bg');
 $('toggleLineupSil').textContent='Ver Lineup en Color';
}
if(params.has('action')&&(Object.hasOwn(actions,params.get('action'))||params.get('action')==='crouch'))$('pAction').value=params.get('action');
if(params.has('expr')&&Object.hasOwn(expressions,params.get('expr')))$('pExpr').value=params.get('expr');
if(params.has('engine'))setEngineMode(params.get('engine'));
syncQuickPoseHighlight();
syncUiFromSpec();

const fullCtx=$('fullCanvas').getContext('2d');
const faceCtx=$('faceCanvas').getContext('2d');
const t0=performance.now();

function drawStageBadge(ctx,x,y,text,accent,sil){
 ctx.save();
 ctx.font='700 11px Montserrat,Arial';
 const padX=10, tw=ctx.measureText(text).width;
 const bw=tw+padX*2, bh=22;
 ctx.fillStyle=sil?'rgba(18,24,38,.86)':'rgba(9,19,28,.82)';
 ctx.strokeStyle=accent;
 ctx.lineWidth=1.4;
 ctx.beginPath();
 ctx.roundRect(x-bw/2,y,bw,bh,999);
 ctx.fill();
 ctx.stroke();
 ctx.fillStyle=accent;
 ctx.textAlign='center';
 ctx.textBaseline='middle';
 ctx.fillText(text,x,y+bh/2+.5);
 ctx.restore();
}

function loop(now){
 const t=(now-t0)/1000;
 const sil=$('pSilhouette').checked;
 $('fullCard').classList.toggle('sil-bg',sil);
 $('faceCard').classList.toggle('sil-bg',sil);

 let deg=+$('pYaw').value;
 if($('pSpin').checked){
  deg=Math.round((((t*55+180)%360)-180));
  $('pYaw').value=deg;
  $('pYawRead').textContent=deg+'°';
  $('fullLabel').textContent=deg+'°';
 }
 const relYaw=deg*Math.PI/180;
 const act=$('pAction').value;
 const expr=$('pExpr').value;
 const speak=$('pSpeak').checked;
 const txt=$('pText').value;

 const fw=fullCtx.canvas.width, fh=fullCtx.canvas.height;
 fullCtx.clearRect(0,0,fw,fh);
 const common={
  t,relYaw,action:act==='crouch'?'sit':act,expression:expr,speaking:speak,
  cueText:txt,cueElapsed:t%4,cueDuration:4,silhouetteOnly:sil,mode:'full'
 };
 let solvedLive=null;
 const useRig3D=(engineMode==='compare3d'||engineMode==='rig3d');
 if(useRig3D){
  const rig=getLiveBodyRig3D();
  const pose3D=buildLabRig3DPose(rig,t,relYaw,act,expr,speak,txt);
  const floorY=fh-38;
  const draw3D=(cx,sc,clipX,clipW)=>{
   fullCtx.save();
   fullCtx.beginPath();fullCtx.rect(clipX,0,clipW,fh);fullCtx.clip();
   fullCtx.strokeStyle=sil?'rgba(18,24,38,.25)':'rgba(141,241,214,.28)';fullCtx.lineWidth=1.5;
   fullCtx.beginPath();fullCtx.moveTo(clipX+18,floorY);fullCtx.lineTo(clipX+clipW-18,floorY);fullCtx.stroke();
   const s3d=solveBodyRig3D(rig,pose3D,{originX:cx,originY:floorY,scale:sc,perspective:.00016});
   renderBodyRig3D(fullCtx,s3d,{},{headMode:'calibrated',handMode:'rig3d',organicSurface:true,performanceSurface:true,joinedSurface:true,silhouetteOnly:sil});
   fullCtx.restore();
   return s3d;
  };
  if(engineMode==='compare3d'){
   const half=fw/2;
   fullCtx.save();
   fullCtx.strokeStyle='rgba(243,191,114,.26)';fullCtx.lineWidth=1.5;
   fullCtx.beginPath();fullCtx.moveTo(18,floorY);fullCtx.lineTo(half-18,floorY);fullCtx.stroke();
   fullCtx.restore();
   renderCharacterPreview(fullCtx,charSpec,0,{...common,renderEngine:'v3',width:half,height:fh,offsetX:0,zoom:1.44,clear:false});
   solvedLive=draw3D(half+half*.5,.86,half,half);
   fullCtx.save();
   fullCtx.strokeStyle='rgba(141,241,214,.25)';
   fullCtx.setLineDash([5,5]);fullCtx.lineWidth=1.5;
   fullCtx.beginPath();fullCtx.moveTo(half,12);fullCtx.lineTo(half,fh-12);fullCtx.stroke();
   fullCtx.restore();
   drawStageBadge(fullCtx,half*.5,14,'V3 · REFERENCIA','#f3bf72',sil);
   drawStageBadge(fullCtx,half*1.5,14,'RIG 3D UNIFICADO (MESH2+TENIS)','#8df1d6',sil);
  }else{
   solvedLive=draw3D(fw*.5,1.02,0,fw);
   drawStageBadge(fullCtx,fw*.5,14,'RIG 3D UNIFICADO (ANATOMÍA + MESH2 + TENIS)','#8df1d6',sil);
  }
  if(solvedLive){
   const sErr=solvedLive.telemetry?.soleGroundError??0;
   const gm=solvedLive.telemetry?.garmentMesh;
   const parts=gm?Object.values(gm).filter(x=>x&&Number.isFinite(x.vertices)):[];
   const v=parts.reduce((a,x)=>a+x.vertices,0), tr=parts.reduce((a,x)=>a+x.triangles,0), col=parts.reduce((a,x)=>a+(x.collapsed||0),0);
   const gmTxt=parts.length?` · ${v}v/${tr}t · ${col} col`:'';
   drawStageBadge(fullCtx,engineMode==='compare3d'?fw*.75:fw*.5,fh-28,`Suela Δ ${sErr.toFixed(2)} px${gmTxt}`,'#8df1d6',sil);
  }
 }else if(engineMode==='compare'){
  const half=fw/2;
  renderCharacterPreview(fullCtx,charSpec,0,{...common,renderEngine:'v3',width:half,height:fh,offsetX:0,zoom:1.22,clear:false});
  renderCharacterPreview(fullCtx,charSpec,0,{...common,renderEngine:'v4',width:half,height:fh,offsetX:half,zoom:1.22,clear:false});
  fullCtx.save();
  fullCtx.strokeStyle=sil?'rgba(18,24,38,.25)':'rgba(141,241,214,.25)';
  fullCtx.setLineDash([5,5]);
  fullCtx.lineWidth=1.5;
  fullCtx.beginPath();fullCtx.moveTo(half,12);fullCtx.lineTo(half,fh-12);fullCtx.stroke();
  fullCtx.restore();
  drawStageBadge(fullCtx,half*.5,14,'ACTUAL (V3)','#f3bf72',sil);
  drawStageBadge(fullCtx,half*1.5,14,'NUEVO (V4 · ORGÁNICO)','#8df1d6',sil);
 }else{
  renderCharacterPreview(fullCtx,charSpec,0,{...common,renderEngine:engineMode,width:fw,height:fh,offsetX:0,clear:false});
  drawStageBadge(fullCtx,fw*.5,14,engineMode==='v4'?'V4 · ORGÁNICO':'V3 · ACTUAL',engineMode==='v4'?'#8df1d6':'#f3bf72',sil);
 }
 if(useRig3D){
  const rig=getLiveBodyRig3D();
  const faceW=faceCtx.canvas.width, faceH=faceCtx.canvas.height;
  faceCtx.clearRect(0,0,faceW,faceH);
  const fPose=buildLabRig3DPose(rig,t,relYaw,'idle',expr,speak,txt);
  const baseY=faceH*.56+rig.skel.footY*1.62;
  const tmp=solveBodyRig3D(rig,fPose,{originX:faceW*.5,originY:baseY,scale:1.62,perspective:.00018});
  const dy=faceH*.54-tmp.proj.headCenter.y;
  const solvedF=solveBodyRig3D(rig,fPose,{originX:faceW*.5,originY:baseY+dy,scale:1.62,perspective:.00018});
  renderCalibratedV3Head(faceCtx,solvedF.evalHead,{});
 }else{
  renderCharacterPreview(faceCtx,charSpec,0,{
   t,relYaw:Math.abs(relYaw)>1.7?0:relYaw,action:act==='lie'||act==='crouch'?'idle':act,expression:expr,speaking:speak,
   cueText:txt,cueElapsed:t%4,cueDuration:4,silhouetteOnly:sil,mode:'face',
   renderEngine:engineMode==='v3'?'v3':'v4'
  });
 }
 drawMetricLineup(t);
 requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
