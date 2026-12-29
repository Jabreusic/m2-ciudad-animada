import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const p=JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cartoon9-duo.json',import.meta.url),'utf8'));
p.metadata.m2UnifiedRig.visualVersion='cartoon9';
test('Subtle scene light uses real direction, stable silhouettes and editor opt-in',{timeout:120000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(async()=>{
 M2.setProject(${JSON.stringify(p)});M2.resize(540,960);const E=M2.engine,box=document.querySelector('#cartoon9Lighting');
 const key=E.key.position.clone();
 const snap=()=>{M2.renderAt(1);const a=E.actors.find(a=>a.sprite.visible),cv=a.sprite.material.map.image;return {data:cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data,report:a.unifiedReport.telemetry,png:E.canvas.toDataURL()}};
 const old=snap();box.checked=true;box.dispatchEvent(new Event('change',{bubbles:true}));const left=snap();
 E.key.position.set(9,11,-8);const right=snap();E.key.position.copy(key);const again=snap();
 let alpha=0,changed=0,direction=0,err=0,absMean=0,n=0;for(let i=0;i<old.data.length;i+=4){if(old.data[i+3]!==left.data[i+3])alpha++;if(old.data[i+3]!==255)continue;n++;let d=0;for(let k=0;k<3;k++){d+=Math.abs(old.data[i+k]-left.data[i+k]);err=Math.max(err,Math.abs(old.data[i+k]-left.data[i+k]));}absMean+=d/3;if(d)changed++;if(left.data.slice(i,i+3).some((v,k)=>v!==right.data[i+k]))direction++;}
 const enabled=E.config.metadata.m2UnifiedRig.sceneLighting;const saved=JSON.parse(JSON.stringify(E.config));box.checked=false;box.dispatchEvent(new Event('change',{bubbles:true}));const off=snap();M2.setProject(saved);
 const comp=document.createElement('canvas');comp.width=1080;comp.height=1020;const c=comp.getContext('2d');c.fillStyle='#111827';c.fillRect(0,0,1080,1020);c.font='bold 24px sans-serif';c.fillStyle='white';c.fillText('ARTE ORIGINAL',18,33);c.fillText('LUZ SUTIL REAL',558,33);for(const [i,A] of [old,left].entries()){const im=new Image();im.src=A.png;await im.decode();c.drawImage(im,i*540,60,540,960);}
 return {alpha,changed,direction,err,mean:absMean/n,n,enabled,restored:box.checked,head:left.report.cartoon9Head?.litPixels,shirt:left.report.shirt5?.litPixels,lower:left.report.art4?.litPixels,seek:again.data.every((v,i)=>v===left.data[i]),off:off.data.every((v,i)=>v===old.data[i]),png:comp.toDataURL().split(',')[1]};
 })()`);
 assert.equal(r.alpha,0);assert.ok(r.changed>1000);assert.ok(r.direction>1000);assert.ok(r.mean<12);assert.ok(r.head>0&&r.shirt>0&&r.lower>0);assert.equal(r.enabled,'subtle');assert.ok(r.restored&&r.seek&&r.off);assert.deepEqual(pageErrors,[]);
 const out=path.join(process.env.USERPROFILE,'Downloads','M2-Luz-Sutil-AB.png');fs.writeFileSync(out,Buffer.from(r.png,'base64'));delete r.png;console.log(JSON.stringify(r));
 },{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:120000});
});
