import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const OUT=path.join(process.env.USERPROFILE,'Downloads','M2-Ciwa-Mesh3-Lab');
await withComparatorPage(async({evalJS,pageErrors})=>{
 const result=await evalJS(`(async()=>{
 const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');
 const cap=await(await fetch('/demos/animation-lab/cap03.json')).json();
 const cfg={...DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9'};
 const casts=cap.characters, W=260,H=390,cv=document.createElement('canvas');cv.width=W*7;cv.height=75+H*6;const g=cv.getContext('2d');g.fillStyle='#182334';g.fillRect(0,0,cv.width,cv.height);g.fillStyle='#fff';g.font='bold 29px system-ui';g.fillText('M2 CARTOON9 | PRUEBA REAL DEL REPARTO',16,39);
 const stats=[];const cases=[['idle',0,'neutral'],['idle',0,'neutral'],['talk',70,'angry'],['idle',90,'neutral'],['idle',180,'neutral'],['crouch',45,'shock']];
 for(let i=0;i<casts.length;i++){const a=casts[i],render=createUnifiedActorRenderer(a,i);g.fillStyle='#fff';g.font='bold 17px system-ui';g.fillText(a.name, i*W+8,66);
  for(let j=0;j<cases.length;j++){const [action,yaw,expression]=cases[j],off=document.createElement('canvas');off.width=320;off.height=540;const c=off.getContext('2d');const t=1.1,pose={action,upperAction:action,expression,relYaw:yaw*Math.PI/180,elapsed:t,cueElapsed:t,cueDuration:3,speaking:action==='talk',gazeX:action==='talk'?1.5:0};
   const selected=j===0?DEFAULT_UNIFIED_RIG_CONFIG:cfg;const start=performance.now(),report=render(c,t,pose,selected),ms=performance.now()-start;
   g.fillStyle='#e8ddc9';g.fillRect(i*W+3,75+j*H+20,W-6,H-26);g.drawImage(off,35,0,250,540,i*W+5,75+j*H+22,W-10,H-30);g.fillStyle='#fff';g.font='bold 13px system-ui';g.fillText(j===0?'ACTUAL (BASELINE)':j===1?'CARTOON9 FRONTAL':j===5?'AGACHADO':yaw+' grados',i*W+8,75+j*H+16);
   stats.push({id:a.id,j,action,yaw,used:report.used,head:report.telemetry?.cartoon9Head,upper:report.telemetry?.shirt5,lower:report.telemetry?.art4,cloth:report.telemetry?.garmentMesh,ms});
  }
 }
 // Real editor project test, metadata activates art without changing default.
 return {png:cv.toDataURL('image/png').split(',')[1],stats};
 })()`);
 fs.writeFileSync(path.join(OUT,'Cartoon9-Reparto-Matriz.png'),Buffer.from(result.png,'base64'));
 fs.writeFileSync(path.join(OUT,'cartoon9-cast-metrics.json'),JSON.stringify(result.stats,null,2));
 console.log(JSON.stringify(result.stats.map(x=>({id:x.id,row:x.j,used:x.used,head:x.head?.vertices,upper:!!x.upper,shoes:x.lower?.shoesIntegrated,ms:Math.round(x.ms),collapsed:x.cloth?.lower?.collapsed,backEyes:x.j===4?x.head?.eyePixels:undefined})),null,1));
 assert.deepEqual(pageErrors,[]);
 for(const v of result.stats.filter(x=>x.j>0)){assert.ok(v.used,v.id);assert.equal(v.head?.artVersion,'cartoon9',v.id);assert.equal(v.lower?.shoesIntegrated,2,v.id);assert.ok(v.upper,v.id);if(v.j===4)assert.equal(v.head.eyesPixels??v.head.eyePixels,0,v.id);assert.equal(v.cloth?.lower?.collapsed,0,v.id);}
 console.log('PASS '+result.stats.filter(x=>x.j>0).length+' pose samples across '+new Set(result.stats.map(x=>x.id)).size+' actors');
},{page:'spatial-2d-rig-lab',probe:'Boolean(window.rig3dLab)',timeout:120000});
