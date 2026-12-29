import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
import {validateProject} from '../src/schema.js';
const raw=JSON.parse(fs.readFileSync(new URL('../demos/social-contact-demo.json',import.meta.url),'utf8'));
test('Social contacts in real editor: distinct mouths, cheeks, hands, height adaptation and deterministic seeking',{timeout:120000},async()=>{
 assert.ok(validateProject(raw).ok);
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const rows=await evalJS(`(()=>{M2.setProject(${JSON.stringify(raw)});M2.resize(480,320);const rows=[];for(const t of [2.5,8.5,14.5,20.5,2.5]){M2.renderAt(t);const r=M2.engine.sceneState.socialContactReports[0],a=M2.engine.actors[r.a].unifiedReport.socialRig,b=M2.engine.actors[r.b].unifiedReport.socialRig,D=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i])),C=(h)=>h.palm.map((v,i)=>v+h.normal[i]*h.thickness*.5);rows.push({kind:r.kind,fitError:r.fitError,drop:r.drop,noseGap:r.noseGap,actual:r.kind==='romanticKiss'?D(a.land.mouth,b.land.mouth):r.kind==='cheekKiss'?D(a.land.mouth,b.land.cheekR):r.kind==='handshake'?D(C(a.hands.right),C(b.hands.right)):null});}return rows})()`);
 console.log(JSON.stringify(rows));assert.equal(rows.length,5);assert.deepEqual(rows[0],rows[4]);for(const r of rows){assert.ok(r.fitError<.10,JSON.stringify(r));if(r.kind.includes('Kiss')){assert.ok(r.actual<.025&&r.noseGap>.04,JSON.stringify(r));}if(r.kind==='handshake')assert.ok(r.actual<.075,JSON.stringify(r));}assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:120000});
});