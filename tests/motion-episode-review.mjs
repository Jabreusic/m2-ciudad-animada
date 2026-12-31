import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const source=process.argv[2];if(!source)throw Error('Uso: node tests/motion-episode-review.mjs Project-16x9.json [segundos...]');
const project=JSON.parse(fs.readFileSync(source,'utf8'));
const times=process.argv.slice(3).map(Number).filter(t=>Number.isFinite(t)&&t>=0&&t<=project.duration);
if(!times.length)times.push(5,10,30,47);
const dir=fileURLToPath(new URL('./motion-polish-evidence/episode/',import.meta.url));
fs.mkdirSync(dir,{recursive:true});
await withComparatorPage(async({evalJS,pageErrors})=>{
 const res=await evalJS('(async()=>{await M2.setProject('+JSON.stringify(project)+');const frames=[];for(const [w,h] of [[1920,1080],[1080,1920]]){M2.resize(w,h);for(const t of '+JSON.stringify(times)+'){M2.renderAt(t);frames.push({w,h,t,report:M2.engine.screenGraphicsReport,jpg:M2.engine.canvas.toDataURL("image/jpeg",.91).split(",")[1]});}}return frames;})()');
 if(pageErrors.length)throw Error(JSON.stringify(pageErrors));
 for(const f of res)fs.writeFileSync(path.join(dir,f.w+'x'+f.h+'-'+f.t+'.jpg'),Buffer.from(f.jpg,'base64'));
 fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(res.map(({jpg,...f})=>f),null,2));
 console.log('Frames reviewed:',res.length,'pageErrors:',pageErrors.length,'output:',dir);
},{page:'index',probe:'!!window.M2?.ready',timeout:180000,webgl:true});
