import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
import fs from 'node:fs';
const dining=process.argv.includes('--comedor');
const outside=process.argv.includes('--exterior');
const base=outside?'demos/ciwa-exterior':dining?'demos/ciwa-comedor':'demos/ciwa-gaveta';
const times=outside?[.6,3.2,4.95,5.85,6.6,8.75]:dining?[1,2.3,3.15,5.2,7.45,8.65]:[1,3.9,4.45,5.1,5.8,7.4];
const project=JSON.parse(fs.readFileSync(base+'.json'));
await withComparatorPage(async({evalJS,pageErrors})=>{
 const result=await evalJS(`(()=>{
 M2.setProject(${JSON.stringify(project)});
 M2.resize(640,480);
 const c=document.createElement('canvas');c.width=1280;c.height=1440;
 const ctx=c.getContext('2d');
 ${JSON.stringify(times)}.forEach((t,i)=>{
 M2.renderAt(t);ctx.drawImage(M2.engine.canvas,i%2*640,Math.floor(i/2)*480,640,480);
 });
 return c.toDataURL('image/jpeg',.94).split(',')[1]})()`);
 fs.writeFileSync(base+'.jpg',Buffer.from(result,'base64'));
 if(process.argv.includes('--video')){
  const data=await evalJS(`(async()=>{
   const {exportDeterministic}=await import('./src/export.js');
   M2.resize(960,720);
   const clip=await exportDeterministic(M2.engine,${project.duration});
   const reader=new FileReader();
   return new Promise(resolve=>{reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob([clip]))});
  })()`);
  fs.writeFileSync(base+'.mp4',Buffer.from(data,'base64'));
 }
 console.log(pageErrors);
},{page:'index',probe:'!!window.M2?.ready',timeout:90000,webgl:true});
