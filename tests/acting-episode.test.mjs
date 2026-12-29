import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {audit,checkActing} from '../src/animation-lab/rig3d/acting-audit.mjs';
import {direction} from '../src/animation-lab/rig3d/chapter-acting.js';
import {createActingDirector,validateActingScript} from '../src/animation-lab/rig3d/acting-director.js';
import {anchorEarToContour} from '../src/animation-lab/rig3d/head-v3-morphed.js';
import {v3CastPresets,computeSkeleton} from '../src/character-v3.js';
import {buildHeadMetrics} from '../src/character-face.js';

test('Capítulo 3 · anticipación, reacción y movimiento secundario reproducibles al buscar en la línea de tiempo',()=>{
  for(const id of ['joan','ciwa','alex']){
    const frames=Array.from({length:480},(_,f)=>direction(id,f/24));
    for(let i=479;i>=0;i--)assert.deepEqual(direction(id,i/24),frames[i]);
    assert.ok(frames.some(x=>x.b<-.18));
    assert.ok(frames.some(x=>Math.abs(x.lead-x.lag)>.45));
    assert.ok(frames.every(x=>x.blink>=0&&x.blink<=1));
  }
  assert.ok(direction('joan',7.26).open>.85);
  assert.ok(direction('ciwa',4.94).down>.9);
  assert.ok(direction('alex',14.95).down>.9);
  // Ciwa is no longer frozen in wide shots (e3p03 protest)
  assert.ok(direction('ciwa',7.35).open>.35);
});
test('Capítulo 3 · medición intra-plano e inter-plano de los 480 fotogramas exportados (Astra y v2 JSON)',()=>{
  for(const file of ['../demos/animation-lab/cap03-acting-abc.json','../demos/animation-lab/cap03-acting-v2-abc.json']){
    const data=JSON.parse(readFileSync(new URL(file,import.meta.url)));
    const stats=audit(data);
    checkActing(stats);
    assert.equal(new Set(data.map(f=>f.cue)).size,7);
    assert.equal(stats.interShot.cuts,6);
    assert.equal(stats.interShot.propContinuityOk,true);
  }
});
test('Dirección reutilizable por JSON · escena nueva (Japosai/Lía/Cris + vaso) y fallback estable sin beats',()=>{
  const script=JSON.parse(readFileSync(new URL('../demos/animation-lab/scene-cafeteria-script.json',import.meta.url)));
  assert.equal(validateActingScript(script),true);
  const dir=createActingDirector(script);
  for(const id of ['japosai','lia','chris']){
    const fwd=Array.from({length:192},(_,f)=>dir.evaluate(id,f/24));
    for(let i=191;i>=0;i--)assert.deepEqual(dir.evaluate(id,i/24),fwd[i]);
    assert.ok(fwd.every(x=>Number.isFinite(x.b)&&Number.isFinite(x.weight)&&x.blink>=0&&x.blink<=1));
  }
  // Verify active beats and automatic fallback to stable pose when Lía has no beat (t=5.5s)
  assert.equal(dir.evaluate('japosai',1.2).intent,'persuadir');
  assert.equal(dir.evaluate('lia',3.2).intent,'ofrecer');
  const fb=dir.evaluate('lia',5.8);
  assert.equal(fb.fallback,true);
  assert.equal(fb.intent,'neutro');
  assert.ok(Math.abs(fb.weight)<0.25 && fb.open<=0.12);
});
test('Anclaje de orejas · Cara Demo (104%/105%/42%) y Japosai 180° quedan pegados al contorno sin flotar',()=>{
  const cara=structuredClone(Object.values(v3CastPresets).find(p=>p.id==='cara_demo'));
  cara.face.headWidth=1.04;cara.face.jawWidth=1.05;cara.face.cheekFullness=0.42;
  const cap=JSON.parse(readFileSync(new URL('../demos/animation-lab/cap03.json',import.meta.url)));
  const japo=cap.characters.find(c=>c.id==='japosai');
  for(const spec of [cara,japo]){
    const sk=computeSkeleton(spec,0);
    const m=buildHeadMetrics(sk.face,sk);
    const rx=m.rx+6,ry=(m.botY-m.topY)*.54;
    const edgeR=rx*Math.sqrt(Math.max(.18,1-Math.pow(19/ry,2)));
    const anchored=anchorEarToContour(m.cheekHalf+2,1,edgeR,sk.face,1);
    const erx=(sk.face.earShape==='small'?8.5:13)*(sk.face.earSize||1);
    const tuck=sk.face.earShape==='small'?-5:0;
    const innerEdge=(anchored+tuck)-erx;
    assert.ok(innerEdge<=edgeR-3.4,`${spec.id} ear still floating: inner=${innerEdge.toFixed(1)} vs edge=${edgeR.toFixed(1)}`);
  }
});
