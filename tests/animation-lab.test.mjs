import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3 as V,Matrix4} from '../vendor/three.module.js';
import {anchor,transfer,clearance} from '../src/animation-lab/contact.js';
import {normalize} from '../src/project.js';
import {solveMount,mounts,reach} from '../src/animation-lab/spatial.js';
import {step,scenes,voiceEnvelope,direct,cueAt} from '../src/animation-lab/score.js';
import {clothMesh} from '../src/animation-lab/skin.js';
import {act,genres,validate,shot} from '../src/animation-lab/direction.js';
import {resolveV3HeadView} from '../src/animation-lab/head-v3.js';
import {computeSkeleton} from '../src/character-v3.js';
import {evaluatePerformanceActor} from '../src/performance-engine/index.js';

const cap=JSON.parse(readFileSync(new URL('../demos/animation-lab/cap03.json',import.meta.url)));
test('Elenco y parlamentos mantienen los identificadores del episodio',()=>{
  const p=normalize({...cap,duration:11});
  assert.deepEqual(p.characters.map(c=>c.id),['japosai','ciwa','chris','yeya','lia','joan','alex']);
  assert.deepEqual(p.captions.map(c=>c.text),cap.captions.map(c=>c.text));
  assert.equal(scenes.length,14);
  assert.equal(new Set(scenes.map(s=>s.id)).size,14);
});
test('Órbita completa y suspensión conservan lados, longitud, orientación y agarres',()=>{
  for(const [type,id] of [['motorcycle','ciwa'],['car','joan']]){
    const mount=mounts[type],spec=cap.characters.find(c=>c.id===id);
    for(let f=0;f<=360;f++){
      const rig=solveMount(spec,mount,f/36);
      for(const l of rig.limbs){
        assert.ok(l.reached);
        assert.ok(l.gap>0);
        assert.ok(l.error<1e-7);
        assert.ok(l.s*(l.joint.x-rig.pelvis.x)>0);
        const [x,y,z]=l.kind==='arm'?mount.grip:mount.rest;
        assert.ok(l.end.distanceTo(new V(rig.pelvis.x+l.s*x,y,z))<1e-7);
        for(const b of l.bones){
          const dir=new V(0,1,0).applyQuaternion(b.orientation);
          assert.ok(dir.distanceTo(b.end.clone().sub(b.position).normalize())<1e-7);
        }
      }
    }
  }
});
test('Anclajes locales, entrega de objeto y detección de cruces en mitad de un hueso',()=>{
  const parent=new Matrix4().makeRotationY(Math.PI/2).setPosition(1,2,3);
  const hand=anchor({id:'mano',kind:'grip',position:[0,0,1]},parent);
  const table=anchor({id:'mesa',kind:'rest',position:[4,2,3]});
  assert.ok(hand.position.distanceTo(new V(2,2,3))<1e-8);
  assert.equal(transfer(hand,table,0,2,0).owner,'mano');
  assert.equal(transfer(hand,table,0,2,2).owner,'mesa');
  assert.equal(transfer(hand,table,0,2,1).position.x,3);
  assert.ok(clearance({position:hand.position,end:table.position},.1,{min:[2.9,1,2],max:[3.1,3,4]})<0);
  assert.throws(()=>anchor({id:'x',kind:'grip',position:[0,NaN,1]}));
});
test('IK acota objetivos imposibles y polos colineales sin producir NaN',()=>{
  for(const d of [0,.01,8]){
    const l=reach(new V(),new V(0,d,0),new V(0,1,0),1,1);
    assert.equal(l.reached,false);
    assert.ok(Math.abs(l.joint.distanceTo(l.end)-1)<1e-6);
    assert.ok(Math.abs(l.joint.length()-1)<1e-6);
  }
});
test('La raíz compensa cada pie durante toda la fase de apoyo',()=>{
  for(const s of [-1,1]){
    let prev;
    for(let f=0;f<=600;f++){
      const t=f/60,p=step(t,s),world=p.pinX+112*t;
      if(p.liftY<1e-8&&prev!==undefined)assert.ok(Math.abs(world-prev)<1e-6);
      prev=p.liftY<1e-8?world:undefined;
    }
  }
});
test('Malla con pesos normalizados responde a la columna y conserva extremos',()=>{
  const bone=y=>({pos:[160,y],rot:0});
  const rig={bones:{pelvis:bone(340),spineMid:bone(290),collar:bone(240)},pelvisYaw:0,chestYaw:0};
  const geom={centers:Array.from({length:5},()=>({w:{leftExt:40,rightExt:40}}))};
  const a=clothMesh(rig,{},geom);
  rig.bones.spineMid.pos[0]+=20;
  const b=clothMesh(rig,{},geom);
  assert.equal(a.faces.length,192);
  for(const [i,p] of a.vertices.entries()){
    assert.ok(Math.abs(p.w.reduce((a,b)=>a+b)-1)<1e-7);
    assert.ok(Math.abs(b.vertices[i].x-p.x-20*p.w[1])<1e-7);
  }
});
test('Dirección determinista, reacción sin diálogo y errores de guion',()=>{
  const beat={id:'a',start:1,end:4,actor:'ciwa',intent:'disimular',target:'joan',intensity:.8};
  const plan={genre:'sitcom',scene:'talk',seed:22,beats:[beat]};
  const frame=validate(plan);
  const p={headTilt:0,holdAmp:1,expression:'neutral',relYaw:0};
  for(const genre of Object.keys(genres)){
    const script={...plan,genre};
    assert.ok(shot(script,2,frame).zoom>1);
    const result=act(script,frame,cap.characters[1],2,p);
    assert.equal(result.expression,'happy');assert.ok(result.gazeX<0);
    assert.deepEqual(act(script,frame,cap.characters[1],2,p),result);
    assert.equal(act(script,frame,cap.characters[5],2,p).expression,'surprised');
  }
  for(const beats of [[beat,beat],[{...beat,target:'alex'}],[{...beat,intensity:2}],[{...beat,end:0}]]){
    assert.throws(()=>validate({...plan,beats}));
  }
  assert.equal(voiceEnvelope(new Float32Array(200),100,1),0);
  assert.equal(voiceEnvelope(new Float32Array(200).fill(.4),100,1),1);
});

test('Joan 7.0–9.0s y ensayos clave conservan longitudes de brazo, codos anatómicos y continuidad temporal',()=>{
  const checkSeq=(sceneId,actorId,tStart,tEnd,steps)=>{
    const scene=scenes.find(s=>s.id===sceneId);
    const i=scene.actors.indexOf(actorId), idx=cap.characters.findIndex(c=>c.id===actorId);
    const spec=cap.characters[idx], skel=computeSkeleton(spec,idx);
    let prev=null, maxJump=0, maxLenErr=0, minDown=Infinity, maxPen=0;
    for(let k=0;k<=steps;k++){
      const t=tStart+(tEnd-tStart)*k/steps;
      const cue=cueAt(scene,t,cap);
      const frame={...scene,speakerId:cap.characters[cue?.speaker]?.id};
      const ev=evaluatePerformanceActor(spec,idx,t,tau=>direct(frame,tau,i,spec,idx,skel,cueAt(scene,tau,cap)).p);
      for(const s of ['left','right']){
        const a=ev.rig.arms[s], m=a.metrics;
        assert.ok(m,'arm solver metrics required');
        maxLenErr=Math.max(maxLenErr,m.lenError);
        minDown=Math.min(minDown,m.elbowDownward);
        maxPen=Math.max(maxPen,m.torsoPenetration);
        if(prev)maxJump=Math.max(maxJump,Math.hypot(a.elbow[0]-prev[s][0],a.elbow[1]-prev[s][1]));
      }
      prev={left:ev.rig.arms.left.elbow,right:ev.rig.arms.right.elbow};
    }
    return {maxJump,maxLenErr,minDown,maxPen};
  };
  // Regresión específica de Joan (escena 14, 7.0–9.0 s, incluyendo t=7.00s y t=7.78s)
  const joan=checkSeq('episode','joan',7.0,9.0,48);
  assert.ok(joan.maxLenErr<0.1,`Joan arm length shrank during FK/IK mix: ${joan.maxLenErr}`);
  assert.ok(joan.minDown>30,`Joan elbow lifted/inverted: minDown=${joan.minDown}`);
  assert.ok(joan.maxPen<0.6,`Joan elbow crossed torso: maxPen=${joan.maxPen}`);
  assert.ok(joan.maxJump<14,`Joan elbow snapped between branches: maxJump=${joan.maxJump}`);
  // Guitarra, brindis, caminata y sentado conservan longitud exacta de brazo
  for(const [sc,ac,a,b] of [['guitar','japosai',0.5,6.0],['props','alex',1.0,6.0],['props','joan',1.0,6.0],['walk','chris',0.2,3.0],['sit','ciwa',1.0,8.5]]){
    const r=checkSeq(sc,ac,a,b,36);
    assert.ok(r.maxLenErr<0.1,`${sc}/${ac} bone length error: ${r.maxLenErr}`);
  }
  // Caminata: brazos oscilan en contrafase real (izquierdo y derecho no coinciden en X)
  const wScene=scenes.find(s=>s.id==='walk'), cIdx=cap.characters.findIndex(c=>c.id==='chris');
  const cSpec=cap.characters[cIdx], cSkel=computeSkeleton(cSpec,cIdx);
  const wEv=evaluatePerformanceActor(cSpec,cIdx,0.5,tau=>direct(wScene,tau,0,cSpec,cIdx,cSkel,null).p);
  assert.ok(Math.abs(wEv.rig.arms.left.hand[0]-wEv.rig.arms.right.hand[0])>40,'walk arms must counter-swing');
});

test('Cabeza V3 desacoplada resuelve todas las vistas aprobadas (0°, ±30°, ±60°, ±90°, ±120°, 180°)',()=>{
  const map=deg=>resolveV3HeadView(deg*Math.PI/180);
  assert.equal(map(0).view,'front');
  assert.equal(map(30).view,'front');assert.equal(map(30).mirror,false);
  assert.equal(map(-30).view,'front');assert.equal(map(-30).mirror,true);
  assert.equal(map(60).view,'front');
  assert.equal(map(90).view,'profile');assert.equal(map(90).mirror,false);
  assert.equal(map(-90).view,'profile');assert.equal(map(-90).mirror,true);
  assert.equal(map(120).view,'back34');assert.equal(map(120).mirror,false);
  assert.equal(map(-120).view,'back34');assert.equal(map(-120).mirror,true);
  assert.equal(map(180).view,'back');assert.equal(map(180).mirror,false);
});
