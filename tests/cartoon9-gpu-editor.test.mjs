import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const p=JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cartoon9-duo.json',import.meta.url),'utf8'));
p.metadata.m2UnifiedRig.visualVersion='cartoon9';delete p.metadata.m2UnifiedRig.visualBackend;
test('Cartoon9 GPU is explicit, same pose, stable seek, CPU opt-out', {timeout:90000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const r=await evalJS(`(()=>{M2.setProject(${JSON.stringify(p)});M2.resize(540,960);M2.renderAt(1);let box=document.querySelector('#cartoon9Gpu');let reports=()=>M2.engine.actors.filter(a=>a.sprite.visible).map(a=>({backend:a.unifiedReport?.telemetry?.cartoon9Head?.backend,used:a.unifiedReport?.used,joint:a.unifiedReport?.jointWorld}));const baseline=reports();const wasChecked=box.checked;box.checked=true;box.dispatchEvent(new Event('change',{bubbles:true}));M2.renderAt(1);let gpu=reports(),cfg=M2.engine.config.metadata.m2UnifiedRig;const saved=JSON.parse(JSON.stringify(M2.engine.config));M2.renderAt(2.1);let png=M2.engine.canvas.toDataURL();M2.renderAt(1);M2.renderAt(2.1);let seek=png===M2.engine.canvas.toDataURL();box.checked=false;box.dispatchEvent(new Event('change',{bubbles:true}));M2.renderAt(1);let off=reports(),flag=M2.engine.config.metadata.m2UnifiedRig.visualBackend;M2.setProject(saved);return{baseline,wasChecked,gpu,cfg,seek,off,flag,restored:box.checked}})()`);
  assert.equal(r.wasChecked,false);assert.ok(r.baseline.length>0&&r.baseline.every(a=>a.used&&a.backend==='cpu'));assert.equal(r.cfg.visualBackend,'gpu');assert.ok(r.gpu.every(a=>a.used&&a.backend==='gpu'));assert.deepEqual(r.gpu.map(a=>a.joint),r.baseline.map(a=>a.joint));assert.equal(r.seek,true);assert.ok(r.off.every(a=>a.backend==='cpu'));assert.equal(r.flag,undefined);assert.equal(r.restored,true);assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:90000});
});
test('Cartoon9 GPU gracefully falls back when creating WebGL2 fails',{timeout:90000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(()=>{M2.setProject(${JSON.stringify(p)});M2.resize(360,640);M2.renderAt(1);const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...a){return type==='webgl2'?null:orig.call(this,type,...a)};const box=document.querySelector('#cartoon9Gpu');box.checked=true;box.dispatchEvent(new Event('change',{bubbles:true}));M2.renderAt(1);const rows=M2.engine.actors.filter(a=>a.sprite.visible).map(a=>({used:a.unifiedReport?.used,backend:a.unifiedReport?.telemetry?.cartoon9Head?.backend}));HTMLCanvasElement.prototype.getContext=orig;return rows;})()`);
 assert.ok(r.length>0&&r.every(x=>x.used&&x.backend==='cpu-fallback'));assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:90000});
});
