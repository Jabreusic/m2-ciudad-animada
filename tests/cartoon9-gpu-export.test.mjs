import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const project=JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cartoon9-duo.json',import.meta.url),'utf8'));
project.metadata.m2UnifiedRig.visualBackend='gpu';
test('GPU Cartoon9 exports decodable AVC MP4 and falls back when hardware preference is refused',{timeout:90000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const r=await evalJS(`(async()=>{
   M2.setProject(${JSON.stringify(project)});M2.resize(1080,1920);M2.renderAt(1);
   const {exportDeterministic}=await import('/src/export.js'),original=VideoEncoder.isConfigSupported.bind(VideoEncoder);
   const run=async()=>{const start=performance.now(),b=await exportDeterministic(M2.engine,.5,()=>{},24,null,1),ms=performance.now()-start;
    const url=URL.createObjectURL(b),v=document.createElement('video');v.src=url;await new Promise((res,rej)=>{v.onloadedmetadata=res;v.onerror=rej;});let result={width:v.videoWidth,height:v.videoHeight,duration:v.duration,ms,bytes:b.size,preference:M2.engine.lastExportEncoderPreference};URL.revokeObjectURL(url);return result;};
   const hardware=await run();VideoEncoder.isConfigSupported=async c=>c.hardwareAcceleration==='prefer-hardware'?{supported:false,config:c}:original(c);
   let fallback;try{fallback=await run()}finally{VideoEncoder.isConfigSupported=original}
   return {hardware,fallback};
  })()`);
  console.log(JSON.stringify(r));for(const v of Object.values(r)){assert.equal(v.width,1080);assert.equal(v.height,1920);assert.ok(Math.abs(v.duration-.5)<.05&&v.bytes>1000);}
  assert.ok(['prefer-hardware','default'].includes(r.hardware.preference));assert.equal(r.fallback.preference,'default');assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',timeout:90000,webgl:true});
});
