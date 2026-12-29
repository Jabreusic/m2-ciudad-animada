import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {UNIVERSE_LOCATIONS,buildLocationBundle} from '../src/universe-locations.js';
const demo=JSON.parse(fs.readFileSync('demos/ciwa-comedor.json'));
const outside=process.argv.includes('--exteriores');
const rooms=outside?['casaCiwaExt','casaCrisExt','restauranteExt']:['casaCiwaInt','casaCrisInt','restauranteComedor','restauranteCocina','restauranteAlmacen'];
const projects=rooms.map(world=>{
 const objects=buildLocationBundle(UNIVERSE_LOCATIONS.find(l=>l.spaces.some(s=>s.world===world)).id).objects.filter(o=>o.world===world);
 const events=objects.filter(o=>['cashRegister','drawerCabinet'].includes(o.type)||o.id==='puerta_rest_cocina'||outside&&o.type==='door').map(o=>({type:'open',objectId:o.id,start:3,actor:0}));
 return {...demo,title:'',objects,metadata:{},events,captions:['day','night'].map((light,i)=>({
  world,light,camera:'wide',camPitch:outside?1:6,zoom:outside?1.05:.84,space:outside?'outside':'inside',start:i*4,end:(i+1)*4,blocking:[{visible:false}],text:''
 }))};
});
await withComparatorPage(async({evalJS,pageErrors})=>{
 const result=await evalJS(`(()=>{
 const c=document.createElement('canvas');c.width=1440;c.height=${rooms.length*360};
 const ctx=c.getContext('2d');
 for(const [row,p] of ${JSON.stringify(projects)}.entries()){
  M2.setProject(p);M2.resize(720,360);
  for(const [col,t] of [2.8,6.5].entries()){
   M2.renderAt(t);ctx.drawImage(M2.engine.canvas,col*720,row*360,720,360);
  }
 }
 return c.toDataURL('image/jpeg',.94).split(',')[1]})()`);
 assert.deepEqual(pageErrors,[]);
 fs.writeFileSync(outside?'demos/exteriores.jpg':'demos/interiores.jpg',Buffer.from(result,'base64'));
},{page:'index',probe:'!!window.M2?.ready',timeout:90000,webgl:true});
