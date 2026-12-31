import {calibratedHead,guitarHands} from './rig3d/motion-bindings.js';
import {WebGLRenderer} from '../../vendor/three.module.js';
import {model} from '../characters.js';
import {computeSkeleton} from '../character-v3.js';
import {evaluatePerformanceActor,renderPerformanceCharacter,buildDeformedTorsoGeometry} from '../performance-engine/index.js';
import {scenes,direct,cueAt,voiceEnvelope,voiceZcr} from './score.js';
import {spatialStage} from './vehicles.js';
import {act,shot,validate} from './direction.js';
import {fabric} from './skin.js';
import {drawV3Head} from './head-v3.js';

const $=id=>document.getElementById(id), ctx=id=>$(id).getContext('2d',{willReadFrequently:true});
const cap=await (await fetch('demos/animation-lab/cap03.json')).json();
// The local QA voice recording is optional. Published labs must boot without it.
const voiceUrl='demos/animation-lab/voz.wav';let voice=null;
try{const response=await fetch(voiceUrl);if(response.ok){voice=await new OfflineAudioContext(1,1,24000).decodeAudioData(await response.arrayBuffer());}}catch{/* no optional local voice; keep the visual timeline */}
if(voice)$('voice').src=voiceUrl;else $('audioStatus').textContent='Voz de prueba local no incluida; el laboratorio funciona sin audio.';
const flags={},stages={},black='#242039';
let renderer,script;
const buffer=document.createElement('canvas');buffer.width=960;buffer.height=540;
function rect(c,x,y,w,h,color,r=0){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
}
function oval(c,x,y,w,h,color){
  c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill();
}
function line(c,points,color,width=3){
  c.beginPath();for(const point of points)c.lineTo(...point);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function backdrop(c,id,t){
  c.reset();
  const street=['car','motorcycle','walk'].includes(id), night=['impact','dance'].includes(id);
  const sky=c.createLinearGradient(0,0,0,435);
  sky.addColorStop(0,night?'#252446':'#92ced6');sky.addColorStop(1,night?'#a45768':'#ffe4b4');
  rect(c,0,0,960,540,sky);oval(c,753,96,58,58,'#fff2ca');
  for(let i=-1;i<11;i++){
    const x=i*112-(street?t*25%112:0), y=153+48*Math.cos(i*12.9);
    rect(c,x,y,110,220,night?'#493c61':'#86afb4');
    for(let k=0;k<3;k++)rect(c,x+11+k*32,y+18,19,33,night?'#ffc279':'#b0d3ca');
  }
  if(!street){
    for(let x=0;x<960;x+=320){
      rect(c,x,0,30,350,night?'#332842':'#be6250');
      for(let i=0;i<10;i++)rect(c,x+i*32,0,32,52,i%2?'#fff0c9':'#df6249',12);
    }
    rect(c,0,318,960,70,night?'#56415c':'#f5cc95');
    rect(c,0,310,960,14,'#794557');
  }
  rect(c,0,street?337:380,960,210,street?'#606679':night?'#433954':'#cf936c');
  if(street)for(let i=0;i<7;i++)rect(c,200*i-(t*155%200),426,102,7,'#ffe6a3');
  else for(let x=-1200;x<2200;x+=260)line(c,[[480+x*.35,380],[480+x,540]],'#40203428');
}
function guitar(c,rig){
  c.save();
  const [px,py]=rig.bones.pelvis.pos;
  c.translate(px-32,py-16);c.rotate(-.16+rig.bones.collar.rot*.55);
  // Shoulder strap across chest (stays cleanly below beard/chin)
  line(c,[[-42,-12],[18,-72]],'#402938',10);
  const body=new Path2D('M0 -50 C36 -45 20 -29 56 -32 C111 -37 111 41 56 35 C21 31 35 56 -10 51 C-86 46 -78 -60 0 -50Z');
  c.fillStyle='#dd8832';c.fill(body);c.strokeStyle=black;c.lineWidth=5;c.stroke(body);
  oval(c,19,0,22,22,black);rect(c,52,-10,144,20,'#583042');rect(c,184,-15,42,30,'#713735',7);
  for(let j=-6;j<=6;j+=3)line(c,[[-24,j],[208,j]],'#fff0cd',1);
  c.restore();
}
function diagnostics(c,{rig,soft},p){
  if(flags.mesh){
    const {leftPts,rightPts}=buildDeformedTorsoGeometry(rig,soft);
    for(let i=0;i<5;i++)line(c,[leftPts[i],rightPts[i],leftPts[Math.min(i+1,4)]],'#45fbe0',2);
    for(const pts of [leftPts,rightPts])line(c,pts,'#45fbe0',2);
  }
  for(const side of ['left','right']){
    const a=rig.arms[side],l=rig.legs[side],goal=p.armDirectives[side]?.target;
    if(flags.bones){
      line(c,[a.hand,a.elbow,a.shoulder,rig.bones.collar.pos,rig.bones.pelvis.pos,l.hip,l.knee,l.ankle],'#1fffff');
      line(c,[rig.bones.head.pos,rig.bones.collar.pos],'#1fffff');
    }
    if(flags.anchors)for(const pt of [goal||a.hand,l.foot.ankle])oval(c,...pt,7,7,'#fff154');
    if(flags.limits&&goal)line(c,[a.hand,goal],'#ff2255',5);
    if(flags.collisions)for(const pt of [a.hand,l.knee,l.ankle])oval(c,...pt,24,24,'#ff295b55');
    if(flags.depth)line(c,[a.shoulder,a.elbow,a.hand],a.isFar?'#357aff':'#fe6941',9);
  }
}
function effects(c,t,origin=[540,235]){
  const u=t-4;
  if(u<0||u>1)return;
  const [ox,oy]=origin;
  c.save();c.globalAlpha=(1-u)**2;
  if(u<.07)rect(c,0,0,960,540,'#fffad4');
  for(let j=0;j<24;j++){
    const a=j*2.4,pt=r=>[ox+r*Math.cos(a),oy+r*Math.sin(a)];
    line(c,[pt(14+u*130),pt(30+j*3+u*185)],j%2?'#ff5729':'#fff4b4',6);
    oval(c,...pt(56+u*240),7,7,'#fff2aa');
  }
  c.restore();
}
function render(num,t,compare=false,override='',compareEngine='v3'){
  const scene=scenes[num], {id}=scene, cue=cueAt(scene,t,cap);
  const c=ctx('art'),a=ctx('legacy'),report={contacts:[],feet:[],bounds:[],heads:[],audioLevel:null,mouthOpen:null};
  const spatial=['motorcycle','car'].includes(id);
  backdrop(c,id,t);
  if(compare)backdrop(a,id,t);
  const cast=override?[override]:scene.actors;
  const plan=script?.scene===id?script:null;
  const frame={...scene,actors:cast,seed:plan?.seed??scene.seed,speakerId:cap.characters[cue?.speaker]?.id};
  let foreground, impactPt=[540,235];
  for(const [i,key] of cast.entries()){
    const index=cap.characters.findIndex(s=>s.id===key),spec=cap.characters[index],skel=computeSkeleton(spec,index);
    const sample=tau=>{
      const pose=direct(frame,tau,i,spec,index,skel,cue);
      if(plan)pose.p=act(plan,frame,spec,tau,pose.p);
      return pose;
    };
    const {x,p}=sample(t);
    const scale=id==='walk'?.7:['emotion','look'].includes(id)?1.26:.85;
    const floor=scale>1?650:459;
    if(compare&&!spatial){
      a.save();a.translate(x,floor);a.scale(scale,scale);a.translate(-160,-skel.footY);
      model(a,{...spec,renderEngine:compareEngine},index)(t,1,false,{...p,renderEngine:compareEngine,elapsed:t,distance:t*1.2,walking:id==='walk',
        action:spatial?'ride':id==='guitar'?'guitar':p.action||'idle',relYaw:spatial?t*Math.PI/5:p.headYaw??p.relYaw});
      a.restore();
    }
    if(spatial){
      renderer??=new WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      if(renderer.domElement.width!==960)renderer.setSize(960,540);
      const stage=stages[id]??=spatialStage(id);
      oval(c,480,444,217,29,'#22233660');
      const angle=id==='car'?1.27*Math.sin(t*.63):t*Math.PI/5;
      if(compare){
        oval(a,480,444,217,29,'#22233660');
        stage.draw(renderer,spec,t,angle,{},true,compareEngine);
        a.drawImage(renderer.domElement,0,0);
      }
      const rig=stage.draw(renderer,spec,t,angle,flags);
      c.drawImage(renderer.domElement,0,0);
      report.contacts=rig.limbs.map(l=>l.error);
      if(flags.rig3d)report.gripPenetration=rig.limbs.map(l=>l.penetration??0);
      if(flags.rig3d)report.gripBound=rig.limbs.map(l=>l.maxGap??0);
      report.clearance=Math.min(...rig.limbs.map(l=>l.gap));
      continue;
    }
    const perf=evaluatePerformanceActor(spec,index,t,tau=>sample(tau).p);
    const {rig,soft,state}=perf;
    state.lab=true;state.fabric=fabric;state.mesh=flags.mesh;
    state.cartoon9Head=!!flags.cartoon9;state.animeHead=!!flags.anime;state.gpu=!!flags.gpu;
    state.drawHead=(flags.rig3d||flags.cartoon9||flags.anime)?calibratedHead:drawV3Head;
    state.browRaiseL/=7;state.browRaiseR/=7;
    if(id==='episode'&&voice){
      const ch=voice.getChannelData(0);
      state.audioLevel=voiceEnvelope(ch,voice.sampleRate,t);
      state.audioZcr=voiceZcr(ch,voice.sampleRate,t);
      if(state.speaking)report.audioLevel=state.audioLevel;
    }
    if(id==='guitar'){
      state.beforeArms=guitar;
      if(flags.rig3d)state.drawRigHand=guitarHands(spec,index,rig,t,report);
    }
    c.save();c.translate(x,floor);c.scale(scale,scale);c.translate(-160,-skel.footY);
    oval(c,160,skel.footY+7,100,14,'#45182c40');
    if(id==='sit'){
      const h=skel.hipY+.44*skel.legSpan+18;
      // Clean side-profile chair positioned cleanly beneath Ciwa's seated thighs & behind shins
      rect(c,62,h-138,18,skel.footY-h+138,'#644151',6);
      rect(c,168,h+14,15,skel.footY-h-14,'#644151',4);
      rect(c,58,h,132,18,'#853f39',6);
    }
    renderPerformanceCharacter(c,spec,index,rig,soft,state);
    if(id==='hug'&&i===0){
      const transform=c.getTransform();
      foreground=()=>{
        c.save();c.setTransform(transform);
        renderPerformanceCharacter(c,spec,index,rig,soft,{...state,armOnly:'left'});
        c.restore();
      };
    }
    if(id==='impact'&&i===0){
      const fist=rig.arms.right.hand;
      impactPt=[x+scale*(fist[0]-160),floor+scale*(fist[1]-skel.footY)];
    }
    diagnostics(c,perf,p);c.restore();
    for(const side of ['left','right']){
      const l=rig.legs[side],arm=rig.arms[side],dir=p.armDirectives[side];
      report.feet.push([x+scale*(l.ankle[0]-160),l.ankle[1],l.foot.grounded]);
      if(id==='guitar'&&flags.rig3d)report.contacts.push(side==='right'?report.fretError:report.pickError);
      else if(dir?.target&&(dir.ikMix??1)===1)report.contacts.push(Math.hypot(...arm.hand.map((v,j)=>v-dir.target[j])));
    }
    report.heads.push([x+scale*(rig.bones.head.pos[0]-160),floor+scale*(rig.bones.head.pos[1]-skel.footY),rig.bones.head.yaw]);
    report.bounds.push([x,rig.bones.head.pos[1],rig.squashX]);
  }
  foreground?.();
  if(id==='impact')effects(c,t,impactPt);
  if(plan){
    const {zoom,x,tint,alpha}=shot(plan,t,frame);
    buffer.getContext('2d').drawImage(c.canvas,0,0);
    c.drawImage(buffer,x*(1-zoom),230*(1-zoom),960*zoom,540*zoom);
    c.globalAlpha=alpha;rect(c,0,0,960,540,tint);c.globalAlpha=1;
  }
  if(cue){
    for(const g of compare?[a,c]:[c]){
      rect(g,45,478,870,48,'#18202aeb',12);g.textAlign='center';g.font='bold 22px system-ui';g.fillStyle='#fff5de';
      g.fillText(cap.characters[cue.speaker].name+' · '+cue.text,480,510,842);
    }
  }
  return report;
}

for(const [i,s] of scenes.entries())$('scene').add(new Option(String(i+1).padStart(2,'0')+'  '+s.title,i));
$('cast').add(new Option('Elenco del guion',''));
for(const s of cap.characters)$('cast').add(new Option(s.name,s.id));
for(const [k,label] of Object.entries({cartoon9:'Cabeza Cartoon9 3D',anime:'Cabeza Anime 3D',gpu:'GPU WebGL2',rig3d:'Rig 3D (manos/calibrado)',bones:'Huesos',mesh:'Malla',anchors:'Anclajes',depth:'Profundidad',collisions:'Radios de contacto',limits:'Restricciones'})){
  const l=document.createElement('label'),b=document.createElement('input');b.type='checkbox';
  if(k==='cartoon9'||k==='gpu'){b.checked=true;flags[k]=true;}
  b.onchange=()=>{flags[k]=b.checked;draw()};l.append(b,label);$('tools').append(l);
}
let playing=false,start=0;
const current=()=>scenes[+$('scene').value],audio=$('voice');
function draw(){
  const t=+$('time').value;
  $('clock').textContent=t.toFixed(2)+' / '+current().duration.toFixed(2)+' s';
  $('base').hidden=!$('ab').checked;
  const stamp=performance.now();
  const r=render(+$('scene').value,t,$('ab').checked,$('cast').value);
  $('log').textContent=(performance.now()-stamp).toFixed(1)+' ms · '+(r.contacts.length?
    'Error máximo de objetivo '+Math.max(...r.contacts).toFixed(3)+(r.feet.length?' px de rig':' m'):'Sin objetivos de mano');
}
let raf;
function stop(){playing=false;cancelAnimationFrame(raf);audio.pause();$('hit').pause();$('play').textContent='Reproducir'}
function tick(now){
  if(!playing)return;
  const previous=+$('time').value;
  $('time').value=current().id==='episode'&&voice&&!audio.paused?audio.currentTime:(now-start)/1000;
  if(current().id==='impact'&&previous<4&&+$('time').value>=4){
    $('hit').currentTime=0;$('hit').play().catch(e=>$('error').textContent=e.message);
  }
  draw();
  if(+$('time').value>=current().duration-.001)stop();else raf=requestAnimationFrame(tick);
}
$('play').onclick=()=>{
  if(playing)return stop();
  if(+$('time').value>=current().duration-.001)$('time').value=0;
  playing=true;start=performance.now()-1000*$('time').value;
  if(current().id==='episode'&&voice){audio.currentTime=+$('time').value;audio.play().catch(()=>{$('audioStatus').textContent='Audio no disponible; reproducción visual activa.';});}
  $('play').textContent='Pausa';raf=requestAnimationFrame(tick);
};
$('scene').onchange=()=>{
  script=null;$('error').textContent='';
  stop();$('time').max=current().duration;$('time').value=0;
  $('cast').value='';$('cast').disabled=current().actors.length>1;draw();
};
$('script').value=JSON.stringify({scene:'talk',genre:'sitcom',seed:23,beats:[
  {id:'deuda',actor:'ciwa',intent:'disimular',target:'joan',start:0,end:3.3,intensity:.9},
  {id:'duda',actor:'joan',intent:'protestar',target:'ciwa',start:3.4,end:6.6,intensity:.8}
]},null,2);
function load(plan){
  const scene=validate(plan);
  $('scene').value=scenes.indexOf(scene);$('scene').onchange();
  script=structuredClone(plan);$('cast').disabled=true;draw();
  $('error').textContent='Guion activo · '+plan.genre;
}
$('apply').onclick=()=>{
  try{load(JSON.parse($('script').value))}catch(e){$('error').textContent=e.message}
};
$('restore').onclick=()=>$('scene').onchange();
$('cast').onchange=$('ab').onchange=draw;
$('time').oninput=()=>{stop();draw()};
$('clean').onclick=()=>{
  for(const el of document.querySelectorAll('input[type=checkbox]'))el.checked=false;
  for(const key in flags)flags[key]=false;draw();
};
$('scene').onchange();
window.lab={render,scenes,flags,load,hasVoice:!!voice};
