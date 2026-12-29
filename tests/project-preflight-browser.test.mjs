import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const p=JSON.parse(fs.readFileSync(new URL('../demos/guia-30.json',import.meta.url)));
test('editor shows full preflight, blocks invalid loads, honors strict and protects active project',{timeout:60000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const r=await evalJS(`(()=>{
   const f=id=>document.getElementById(id),p=${JSON.stringify(p)},s=M2.engine.config.title;
   document.querySelector('[data-tab="world"]').click();f('pasteProject').open=true;
   f('projectText').value=JSON.stringify({duration:4,characters:[],captions:[]});f('validateProjectText').click();
   const before=f('validationOutput').value,neverLoaded=M2.engine.config.title===s;
   f('loadProjectText').click();const invalidBlocked=M2.engine.config.title===s;
   f('strictJson').checked=true;const bad=structuredClone(p);bad.captions[0].camera='not_real';bad.captions[0].actions=['not_real_action','idle'];f('projectText').value=JSON.stringify(bad);f('loadProjectText').click();
   const strictBlocked=M2.engine.config.title===s,badReport=f('validationOutput').value;
   f('projectText').value=JSON.stringify(p);f('loadProjectText').click();const goodLoaded=M2.engine.config.title===p.title;
   const after=f('validationOutput').value;f('strictJson').checked=false;f('projectText').value=JSON.stringify(bad);f('loadProjectText').click();
   const compatLoaded=M2.engine.config.title===bad.title,normalReport=f('validationOutput').value;
   f('strictJson').checked=true;M2.setProject({...p,captions:[{start:0,end:1,actions:['idle','idle']},{start:3,end:12,actions:['idle','idle']}]});f('export').click();const exportBlocked=f('status').textContent.includes('bloqueada');
   return {before,neverLoaded,invalidBlocked,strictBlocked,badReport,goodLoaded,after,compatLoaded,normalReport,exportBlocked};
  })()`);
  assert.ok(r.neverLoaded&&r.invalidBlocked&&r.strictBlocked&&r.goodLoaded&&r.compatLoaded&&r.exportBlocked,JSON.stringify(r));assert.match(r.before,/duration/);assert.match(r.before,/characters/);assert.match(r.before,/captions/);assert.match(r.badReport,/not_real/);assert.match(r.badReport,/not_real_action/);assert.match(r.normalReport,/AJUSTES/);assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',timeout:60000,webgl:true});
});
