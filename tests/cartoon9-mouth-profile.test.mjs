import test from 'node:test';
import assert from 'node:assert/strict';
import { withComparatorPage } from '../src/performance-engine/verify-browser.mjs';
test('Cartoon9 articulated jaw and occluded lateral mouth, CPU/GPU parity for seven actors',{timeout:120000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const r=await evalJS(`(async()=>{
   const {buildHeadProxy3D}=await import('/src/animation-lab/rig3d/head-proxy.js');
   const {renderCartoon9Head}=await import('/src/animation-lab/rig3d/cartoon9-head.js');
   const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');
   const cap=await(await fetch('/demos/animation-lab/cap03.json')).json();
   const c=document.createElement('canvas');c.width=240;c.height=260;const ctx=c.getContext('2d');const rows=[];const integrated=[];
   const cases=[[0,0,'closed'],[90,0,'closed'],[0,1,'A'],[75,1,'A'],[90,1,'A'],[-90,1,'A'],[105,1,'A'],[180,1,'A'],[85,.7,'O'],[85,.6,'E'],[85,.5,'FV'],[90,0,'closed'],[55,1,'A'],[60,1,'A'],[65,1,'A']];
   for(const [index,spec] of cap.characters.entries()){
    const proxy=buildHeadProxy3D(spec,index);let initialClosed;
    for(const [i,[deg,jawOpen,viseme]] of cases.entries()){
     const ev={proxy,params:{yaw:deg*Math.PI/180,pitch:0,roll:0,expression:'neutral',speaking:jawOpen>0,jawOpen,viseme},centerProj:{x:116,y:120,k:1},scale:1.15,cartoon9Backend:'cpu'};
     ctx.clearRect(0,0,240,260);const cpu=renderCartoon9Head(ctx,ev),a=ctx.getImageData(0,0,240,260).data;
     if(i===1)initialClosed=c.toDataURL();
     const closedDeterministic=i===11?initialClosed===c.toDataURL():true;
     ctx.clearRect(0,0,240,260);const gpu=renderCartoon9Head(ctx,{...ev,cartoon9Backend:'gpu'}),b=ctx.getImageData(0,0,240,260).data;
     let active=0,big=0;for(let k=0;k<a.length;k+=4){if(!a[k+3]&&!b[k+3])continue;active++;if(Math.max(Math.abs(a[k]-b[k]),Math.abs(a[k+1]-b[k+1]),Math.abs(a[k+2]-b[k+2]))>10)big++;}
     rows.push({id:spec.id,case:i,deg,jawOpen,viseme,cpu,gpu,changed:big/Math.max(1,active),closedDeterministic});
    }
    // Check the actual full-body unified renderer entry point also uses the new head.
    const ac=document.createElement('canvas');ac.width=320;ac.height=540;const actx=ac.getContext('2d'),render=createUnifiedActorRenderer(spec,index);
    const p={action:'talk',upperAction:'talk',expression:'neutral',relYaw:Math.PI/2,elapsed:1.1,cueElapsed:1.1,cueDuration:3,speaking:true,mouth:1,viseme:'A'};
    const rep=render(actx,1.1,p,{...DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9',visualBackend:'gpu'});
    integrated.push({id:spec.id,used:rep.used,head:rep.telemetry?.cartoon9Head});
   }
   return {rows,integrated};
  })()`);
  assert.equal(r.rows.length,105);assert.ok(r.rows.every(x=>x.closedDeterministic));
  for(const x of r.rows){
   const msg=x.id+' '+x.deg+' '+x.viseme;
   assert.equal(x.cpu.artVersion,'cartoon9',msg);assert.ok(x.cpu.topologyStable,msg);
   assert.equal(x.cpu.noseDetailAlpha,x.gpu.noseDetailAlpha,msg);if(x.deg===0)assert.equal(x.cpu.noseDetailAlpha,1,msg);if(Math.abs(x.deg)>=90)assert.equal(x.cpu.noseDetailAlpha,0,msg);
   assert.ok(x.changed<.01,'CPU/GPU image difference '+msg);
   assert.ok(['gpu','cpu-fallback','gpu-raster-cpu-shade'].includes(x.gpu.backend),msg);
   if(x.viseme==='closed'){assert.equal(x.cpu.jawAmount,0,msg);assert.equal(x.cpu.mouthPixels,0,msg);}
   if(x.viseme==='A'&&Math.abs(x.deg)===90){assert.ok(x.cpu.jawAmount>.8,msg);assert.ok(x.cpu.mouthPixels>100,msg);assert.ok(x.cpu.teethPixels>5,msg);assert.ok(x.cpu.tonguePixels>5,msg);}
   if(x.viseme==='E'||x.viseme==='FV')assert.ok(x.cpu.teethPixels>4,msg);
   if([55,60,65].includes(x.deg)){assert.equal(x.cpu.mouthMode,"projected",msg);assert.ok(x.cpu.mouthPixels>100,msg);} if(x.deg===180){assert.equal(x.cpu.mouthPixels,0,msg);assert.equal(x.cpu.eyePixels,0,msg);}
  }
  for(const x of r.integrated){assert.ok(x.used,x.id);assert.equal(x.head?.artVersion,'cartoon9',x.id);assert.ok(x.head.jawAmount>.5,x.id);}
  assert.deepEqual(pageErrors,[]);
  console.log('105 head pose pairs; 7 unified body entries; GPU active '+r.rows.filter(x=>x.gpu.backend==='gpu').length+'/105');
 },{page:'spatial-2d-rig-lab',probe:'Boolean(window.rig3dLab)',timeout:120000,webgl:true});
});
