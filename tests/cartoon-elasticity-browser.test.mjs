import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const p=JSON.parse(fs.readFileSync(new URL('../demos/ciwa-elasticidad.json',import.meta.url),'utf8'));
test('editor loads authored elastic cue, renders both extremes and returns to neutral',{timeout:60000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const r=await evalJS(`(()=>{
   M2.setProject(${JSON.stringify(p)});M2.resize(640,360);
   const times=[.8,1.448,1.672,2.6,3.2];const rows=[];
   for(const t of times){M2.renderAt(t);const x=M2.engine.actors[0].unifiedReport;rows.push({t,d:x?.telemetry?.cartoonElasticity,used:x?.used,arm:x?.telemetry?.maxArmLenError3D,leg:x?.telemetry?.maxLegLenError3D,shirt:x?.telemetry?.garmentMesh?.shirt?.collapsed,lower:x?.telemetry?.garmentMesh?.lower?.collapsed});}
   M2.renderAt(1.672);const snap=M2.engine.canvas.toDataURL('image/png');
   M2.renderAt(3.2);M2.renderAt(1.672);const seek=snap===M2.engine.canvas.toDataURL('image/png');
   M2.engine.config.metadata.m2UnifiedRig.cartoonElasticity=undefined;M2.renderAt(1.672);
   return {rows,seek,off:M2.engine.actors[0].unifiedReport?.telemetry?.cartoonElasticity,png:snap.split(',')[1]};
  })()`);
  assert.ok(r.rows.every(x=>x.used&&x.arm<1e-6&&x.leg<1e-6&&x.shirt===0&&x.lower===0),JSON.stringify(r.rows));
  assert.ok(r.rows[1].d<-.19&&r.rows[2].d>.23,JSON.stringify(r.rows));
  assert.equal(r.rows[0].d,0);assert.equal(r.rows.at(-1).d,0);assert.equal(r.off,0);assert.ok(r.seek);assert.deepEqual(pageErrors,[]);
  if(process.env.M2_ELASTIC_EVIDENCE)fs.writeFileSync(process.env.M2_ELASTIC_EVIDENCE,Buffer.from(r.png,'base64'));
  console.log(JSON.stringify(r.rows));
 },{page:'index',probe:'!!window.M2?.ready',timeout:60000,webgl:true});
});
