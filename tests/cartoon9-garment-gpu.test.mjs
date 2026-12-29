import test from 'node:test';
import assert from 'node:assert/strict';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
test('Cartoon9 GPU garments preserve anatomy, surface art, and deterministic seek',{timeout:120000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(async()=>{
  const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');
  const cs=(await(await fetch('/demos/animation-lab/cap03.json')).json()).characters;
  const cv=document.createElement('canvas');cv.width=320;cv.height=540;const g=cv.getContext('2d');
  const config={...DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9'};
  const cases=[['idle',0],['talk',65],['crouch',45],['idle',180],['handsOnHead',-90]];
  const rows=[];for(const [i,a] of cs.entries()){
   const render=createUnifiedActorRenderer(a,i);
   for(const [action,yaw] of cases){
    const t=1.1,pose={action,upperAction:action,expression:'neutral',relYaw:yaw*Math.PI/180,elapsed:t,cueElapsed:t,cueDuration:3,speaking:action==='talk'};
    const draw=(backend)=>{g.clearRect(0,0,320,540);const start=performance.now(),report=render(g,t,pose,{...config,visualBackend:backend}),ms=performance.now()-start;return {report,ms,data:g.getImageData(0,0,320,540).data};};
    const cpu=draw('cpu'),gpu=draw('gpu');let active=0,big=0,alpha=0,abs=0;
    for(let k=0;k<cpu.data.length;k+=4){if(!cpu.data[k+3]&&!gpu.data[k+3])continue;active++;
     const d=Math.max(...[0,1,2,3].map(d=>Math.abs(cpu.data[k+d]-gpu.data[k+d])));if(d>12)big++;if(cpu.data[k+3]!==gpu.data[k+3])alpha++;abs+=d;}
    const again=draw('gpu');
    rows.push({actor:a.id,action,yaw,cpu:cpu.ms,gpu:gpu.ms,upper:gpu.report.telemetry?.shirt5?.backend,lower:gpu.report.telemetry?.art4?.backend,upperShade:gpu.report.telemetry?.shirt5?.shadeBackend,lowerShade:gpu.report.telemetry?.art4?.shadeBackend,same:gpu.data.every((v,k)=>v===again.data[k]),joints:JSON.stringify(cpu.report.jointWorld)===JSON.stringify(gpu.report.jointWorld),used:gpu.report.used&&cpu.report.used,big:big/active,alpha:alpha/active,mean:abs/active});
   }
  }
  const gl=document.createElement('canvas').getContext('webgl2'),ext=gl?.getExtension('WEBGL_debug_renderer_info');return {rows,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};
 })()`);
 console.log(JSON.stringify({renderer:r.renderer,count:r.rows.length,active:r.rows.filter(x=>x.upper==='gpu'&&x.lower==='gpu').length,meanCPU:r.rows.slice(1).reduce((n,x)=>n+x.cpu,0)/(r.rows.length-1),meanGPU:r.rows.slice(1).reduce((n,x)=>n+x.gpu,0)/(r.rows.length-1),maxDiff:Math.max(...r.rows.map(x=>x.big)),maxAlpha:Math.max(...r.rows.map(x=>x.alpha)),rows:r.rows},null,1));
 assert.equal(r.rows.length,35);for(const x of r.rows){assert.ok(x.used&&x.joints&&x.same,JSON.stringify(x));assert.ok(['gpu','cpu-fallback'].includes(x.upper)&&['gpu','cpu-fallback'].includes(x.lower),JSON.stringify(x));assert.ok(x.big<.025&&x.alpha<.015,JSON.stringify(x));}
 assert.deepEqual(pageErrors,[]);
 },{page:'spatial-2d-rig-lab',probe:'Boolean(window.rig3dLab)',timeout:120000,webgl:true});
});
