import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolveEffectiveUnifiedRig,DEFAULT_UNIFIED_RIG_CONFIG,UNIFIED_RIG_ID} from '../src/animation-lab/rig3d/unified-renderer.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
test('global migration supplies current defaults without mutating old projects',()=>{
 assert.equal(DEFAULT_UNIFIED_RIG_CONFIG.visualVersion,'cartoon9');
 const old={enabled:true,engine:UNIFIED_RIG_ID,actors:['ciwa'],custom:42};const snapshot=structuredClone(old),r=resolveEffectiveUnifiedRig(old);
 assert.equal(r.visualVersion,'cartoon9');assert.equal(r.garmentVersion,'mesh2');assert.deepEqual(r.actors,['ciwa']);assert.equal(r.custom,42);assert.deepEqual(old,snapshot);
 assert.equal(resolveEffectiveUnifiedRig({...old,visualVersion:'classic'}).visualVersion,'classic');
 assert.equal(resolveEffectiveUnifiedRig({...old,enabled:false}).enabled,false);
 assert.equal(resolveEffectiveUnifiedRig({engine:'foreign',enabled:true}).engine,'foreign');
});
test('editor migrates all seven sitcom actors, migrates a newly created actor with accessories and preserves explicit classic mode',{timeout:90000},async()=>{
 const chars=JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json',import.meta.url))).characters;
 const p={schemaVersion:'3.0',title:'Global Cartoon9 QA',duration:5,demo:false,setting:'barrio',crowd:0,traffic:false,characters:[...chars,{id:'extra',name:'Extra',outfit:'plainTee',headwear:'cap',eyewear:'glasses'}],captions:[{start:0,end:5,world:'restauranteComedor',camera:'sitcomMaster',speaker:0,text:'Prueba global',actions:['talk','idle','idle','idle','idle','idle','idle','idle'],expressions:chars.map(()=> 'neutral').concat('neutral'),blocking:Array.from({length:8},(_,i)=>({manual:true,visible:true,x:-3.5+i,z:0,endX:-3.5+i,endZ:0}))}]};
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const r=await evalJS(`(()=>{const p=${JSON.stringify(p)},box=document.getElementById('cartoon9Enabled');M2.setProject(p);M2.resize(640,360);M2.renderAt(1);
   const reports=()=>M2.engine.actors.map(a=>({used:a.unifiedReport?.used,id:a.unifiedReport?.id,head:a.unifiedReport?.telemetry?.cartoon9Head?.artVersion??null,quality:a.unifiedReport?.telemetry?.cartoon9Quality??null,err:a.unifiedReport?.telemetry?.maxArmLenError3D,shirt:a.unifiedReport?.telemetry?.garmentMesh?.shirt?.collapsed}));
   const first=reports(),defaultChecked=box.checked,originalMetadata=M2.engine.config.metadata?.m2UnifiedRig??null;
   const q={...p,metadata:{m2UnifiedRig:{enabled:true,engine:'m2-unified-rig-v1',customProbe:'keep'}}};M2.setProject(q);M2.renderAt(.8);const old=reports();
   box.checked=false;box.dispatchEvent(new Event('change',{bubbles:true}));M2.renderAt(.8);const off=reports(),saved=JSON.parse(JSON.stringify(M2.engine.config));M2.setProject(saved);M2.renderAt(.8);const after=reports();
   return {first,defaultChecked,originalMetadata,old,off,after,classic:saved.metadata.m2UnifiedRig.visualVersion,custom:saved.metadata.m2UnifiedRig.customProbe,checked:box.checked};
  })()`);
  assert.equal(r.defaultChecked,true);assert.equal(r.originalMetadata,null);
  for(const a of [r.first,r.old]){assert.ok(a.slice(0,7).every(x=>x.used&&x.head==='cartoon9'&&x.quality==='full'&&x.err<1e-6),JSON.stringify(a));assert.ok(a[7].used&&a[7].head==='cartoon9'&&a[7].quality==='full',JSON.stringify(a[7]));}
  assert.ok(r.off.every(a=>a.used&&a.head===null));assert.deepEqual(r.after,r.off);assert.equal(r.classic,'classic');assert.equal(r.custom,'keep');assert.equal(r.checked,false);assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',timeout:90000,webgl:true});
});
