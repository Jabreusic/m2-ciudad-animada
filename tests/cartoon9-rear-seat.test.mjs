import test from 'node:test';
import assert from 'node:assert/strict';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
test('Cartoon9 rear seat stays continuous in bilateral hip flexion across the cast',{timeout:120000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(async()=>{
 const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');
 const cast=(await(await fetch('/demos/animation-lab/cap03.json')).json()).characters,rows=[];
 const cv=document.createElement('canvas');cv.width=320;cv.height=540;const ctx=cv.getContext('2d');
 for(const [i,a] of cast.entries()){const renderer=createUnifiedActorRenderer(a,i);
 for(const action of ['idle','crouch','sit','right'])for(const yaw of [0,135,180,-135]){
 const t=1.1,pose={action,upperAction:action,expression:'neutral',relYaw:yaw*Math.PI/180,elapsed:t,cueElapsed:t,cueDuration:3,distance:action==='right'?1.25:0};
 const render=backend=>{ctx.clearRect(0,0,320,540);return renderer(ctx,t,pose,{...DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9',visualQuality:'preview',visualBackend:backend});};
 const cpu=render('cpu'),gpu=render('gpu'),a0=cpu.telemetry.garmentMesh.lower,a1=gpu.telemetry.garmentMesh.lower;
 rows.push({id:a.id,action,yaw,cpu:a0,gpu:a1,backend:gpu.telemetry.art4.backend,shoes:gpu.telemetry.art4.shoesIntegrated});
 }}return rows;})()`);
 assert.equal(r.length,112);
 for(const x of r){assert.equal(x.cpu.collapsed,0,JSON.stringify(x));assert.deepEqual(x.cpu,x.gpu,JSON.stringify(x));assert.equal(x.shoes,2);
 assert.ok(x.cpu.rearSeatCorrection>=0&&x.cpu.rearSeatCorrection<=12,JSON.stringify(x));
 if(x.action==='idle')assert.equal(x.cpu.rearSeatCorrection,0,JSON.stringify(x));}
 const seated=r.filter(x=>x.action==='sit');assert.ok(seated.every(x=>x.cpu.rearSeatCorrection>0),JSON.stringify(seated.map(x=>[x.id,x.yaw,x.cpu.rearSeatCorrection])));
 console.log(JSON.stringify({cases:r.length,gpu:r.filter(x=>x.backend==='gpu').length,seatedCorrections:seated.map(x=>[x.id,x.yaw,Number(x.cpu.rearSeatCorrection.toFixed(2))]),crouched:r.filter(x=>x.action==='crouch'&&x.cpu.rearSeatCorrection>0).length}));
 assert.deepEqual(pageErrors,[]);
 },{page:'spatial-2d-rig-lab',probe:'Boolean(window.rig3dLab)',timeout:120000,webgl:true});
});

test('Cartoon9 pants occlude the far forearm in profile without erasing nearer upper skin',{timeout:120000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(async()=>{
 const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');
 const cast=(await(await fetch('/demos/animation-lab/cap03.json')).json()).characters,rows=[];
 const cv=document.createElement('canvas');cv.width=320;cv.height=540;const ctx=cv.getContext('2d');
 for(const a of cast.filter(c=>['ciwa','joan'].includes(c.id))){
 const renderer=createUnifiedActorRenderer(a,cast.indexOf(a));
 for(const yaw of [1.57,1.71,1.98,-1.57,-1.71,-1.98]){
 const t=1.1,pose={action:'idle',upperAction:'idle',expression:'neutral',relYaw:yaw,elapsed:t,cueElapsed:t,cueDuration:3};
 const draw=visualBackend=>{ctx.clearRect(0,0,320,540);return renderer(ctx,t,pose,{...DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9',visualBackend}).telemetry.shirt5;};
 const cpu=draw('cpu'),gpu=draw('gpu');rows.push({id:a.id,yaw,cpu:cpu.lowerSkinOcclusion,gpu:gpu.lowerSkinOcclusion,visibleCPU:cpu.visibleSkin,visibleGPU:gpu.visibleSkin});
 }}return rows;})()`);
 console.log(JSON.stringify(r));assert.equal(r.length,12);
 for(const row of r){assert.ok(row.cpu>=0&&row.gpu>=0);assert.ok(row.visibleCPU>0&&row.visibleGPU>0);}
 for(const id of ['ciwa','joan'])assert.ok(r.some(x=>x.id===id&&x.cpu>0&&x.gpu>0),JSON.stringify(r));
 assert.deepEqual(pageErrors,[]);
 },{page:'spatial-2d-rig-lab',probe:'Boolean(window.rig3dLab)',timeout:120000,webgl:true});
});
test('Cartoon9 long-sleeve free wrists use continuous skin; frontal nose stays exact and side detail fades',{timeout:120000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(async()=>{
 const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');
 const cap=await(await fetch('/demos/animation-lab/cap03.json')).json(),spec=cap.characters.find(a=>a.id==='japosai'),render=createUnifiedActorRenderer(spec,0);
 const cv=document.createElement('canvas');cv.width=320;cv.height=540;const ctx=cv.getContext('2d'),rows=[];
 for(const yaw of [0,Math.PI/3,-Math.PI/3,Math.PI/2,-Math.PI/2])for(const action of ['shrug','talk','idle']){
 const t=1.1,pose={action,upperAction:action,expression:'neutral',relYaw:yaw,elapsed:t,cueElapsed:t,cueDuration:3,speaking:action!=='idle',mouth:.7,viseme:'A'};
 const r=render(ctx,t,pose,{...DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9',visualQuality:'preview'});
 rows.push({yaw,action,weld:r.telemetry.wristWeld,nose:r.telemetry.cartoon9Head.noseDetailAlpha,actual:yaw===0?r.telemetry.cartoon9Head.yaw:null,oral:r.telemetry.cartoon9Head.mouthPixels});
 }return rows;})()`);
 assert.equal(r.length,15);for(const q of r){assert.ok(q.weld.left>0&&q.weld.right>0,JSON.stringify(q));assert.ok(q.nose>=0&&q.nose<=1,JSON.stringify(q));if(q.yaw===0)assert.equal(q.nose,1);else if(Math.abs(q.yaw)>1.5)assert.ok(q.nose<.25,JSON.stringify(q));}
 assert.deepEqual(pageErrors,[]);console.log('15 Japosai poses: continuous wrist skin, preserved front detail, faded lateral nose.');
 },{page:'spatial-2d-rig-lab',probe:'Boolean(window.rig3dLab)',timeout:120000});
});