import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolveGrooming,groomingCoverage,addGroomingGeometry} from '../src/animation-lab/rig3d/cartoon9-grooming.js';
import {normalizeCartoon9Look,validateCartoon9Look,tattooPaths} from '../src/animation-lab/rig3d/cartoon9-look.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
test('extended hair and ink choices validate and remain opt-in',()=>{
 assert.equal(resolveGrooming({style:'short'}),null);
 assert.deepEqual(validateCartoon9Look({grooming:{fade:'mid',lineup:'dominican',tail:'twin',length:1.1},armTattoos:[{kind:'rose',arm:'left',region:'forearm'}]}),[]);
 assert.ok(validateCartoon9Look({grooming:{fade:'bad',length:999},armTattoos:[{kind:'rose',arm:'left',region:'head'}]}).length>=3);
 for(const fringe of ['none','wisps','bangs','curtain','sweep','locs','braids'])for(const tail of ['none','high','low','twin','bun','puffs']){
  const g=resolveGrooming({style:'short',cartoon9Look:{grooming:{fringe,tail,fade:'high',lineup:'dominican'}}});
  const vertices=[],triangles=[];addGroomingGeometry(g,{m:{rx:52},fMin:-75,frontAt:()=>[-52,52],profileAt:()=>[-50,50],vertices,triangles});
  assert.ok(vertices.every(v=>[v.x,v.y,v.z].every(Number.isFinite)));assert.ok(triangles.every(t=>t.every(i=>i>=0&&i<vertices.length)));assert.ok(vertices.length<8500);
  for(let x=-50;x<=50;x+=10)for(let l=0;l<=3;l+=.2)for(let phi=-1;phi<=1;phi+=.25)assert.ok(groomingCoverage(g,x,l,phi,52,.6)>=0&&groomingCoverage(g,x,l,phi,52,.6)<=1);
 }
 for(const k of ['star','cross','rose','bolt','bands','diamond','heart','wave'])assert.ok(tattooPaths(k).flat().flat().every(Number.isFinite));
 assert.equal(normalizeCartoon9Look({armTattoos:[{kind:'rose',arm:'left',region:'forearm',size:50}]}).armTattoos[0].size,1.7);
});
test('real Cartoon9 renderer turns groomed actors with head-local ink and depth-masked skin tattoos',{timeout:180000},async()=>{
 const result=await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS("(async()=>{"+
  "const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');"+
  "const cast=(await(await fetch('/demos/animation-lab/cap03.json')).json()).characters;"+
  "const specs=[['Cerquillo / fade bajo','short',{fringe:'wisps',tail:'none',fade:'low',lineup:'dominican'}],['Flequillo','short',{fringe:'bangs',tail:'none',fade:'mid',lineup:'straight'}],['Cortina + coleta','ponytail',{fringe:'curtain',tail:'high',length:1}],['Cola baja','long',{fringe:'sweep',tail:'low',length:1.15}],['Dos colas','short',{fringe:'wisps',tail:'twin'}],['Trenzas y moño','braids',{fringe:'braids',tail:'bun',fade:'high',lineup:'dominican'}],['Locs / fade alto','dreadlocks',{fringe:'locs',tail:'none',fade:'high',lineup:'straight'}],['Dos puffs','puffs',{fringe:'none',tail:'puffs',fade:'skin',lineup:'dominican'}]];"+
  "const rows=[],cv=document.createElement('canvas'),sheet=document.createElement('canvas');cv.width=320;cv.height=540;sheet.width=specs.length*250;sheet.height=4*265;const c=cv.getContext('2d'),s=sheet.getContext('2d');s.fillStyle='#eee6d5';s.fillRect(0,0,sheet.width,sheet.height);"+
  "for(const [i,[label,style,grooming]] of specs.entries()){const a={...cast[i%cast.length],id:'groom'+i,name:label,style,outfit:'tee',headwear:'none',eyewear:'none',hairConfig:{front:'auto',sides:'auto',back:'auto',volume:1},cartoon9Look:{grooming,marks:[{kind:'cross',x:-34,y:25,size:4}],armTattoos:[{kind:'rose',arm:'left',region:'forearm',position:.5,size:1.5},{kind:'bands',arm:'right',region:'forearm',position:.5,size:1.2}]}};const render=createUnifiedActorRenderer(a,i);"+
  "for(const [j,yaw] of [0,45,90,180].entries()){const pose={action:'idle',upperAction:'idle',expression:'neutral',relYaw:yaw*Math.PI/180,elapsed:1.1,cueElapsed:1.1,cueDuration:3};const draw=backend=>{c.clearRect(0,0,320,540);let q=render(c,1.1,pose,{...DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9',visualBackend:backend});return {head:q.telemetry?.cartoon9Head,tattoo:q.telemetry?.tattooPixels??0,data:c.getImageData(0,0,320,540).data}};let cpu=draw('cpu'),gpu=draw('gpu'),again=draw('gpu'),n=0,d=0;for(let k=0;k<cpu.data.length;k+=4){if(!cpu.data[k+3]&&!gpu.data[k+3])continue;n++;if(Math.max(...[0,1,2,3].map(x=>Math.abs(cpu.data[k+x]-gpu.data[k+x])))>12)d++;}"+
  "s.fillStyle='#172333';s.font='bold 14px Arial';s.fillText(label+' / '+yaw+'°',i*250+5,j*265+17);s.drawImage(cv,20,0,280,320,i*250,j*265+24,250,235);rows.push({label,yaw,backend:gpu.head?.backend,vertices:gpu.head?.groomVertices,eyes:gpu.head?.eyePixels,tattoo:gpu.tattoo,occlusion:gpu.head?.groomOcclusion,delta:d/n,stable:again.data.every((v,k)=>v===gpu.data[k])});}}"+
  "return {rows,png:sheet.toDataURL('image/png').split(',')[1]};})()");
 assert.deepEqual(pageErrors,[]);return r;
 },{page:'spatial-2d-rig-lab',probe:'Boolean(window.rig3dLab)',timeout:180000,webgl:true});
 fs.mkdirSync('evidence/grooming',{recursive:true});fs.writeFileSync('evidence/grooming/Peinados-Cartoon9.png',Buffer.from(result.png,'base64'));fs.writeFileSync('evidence/grooming/metrics.json',JSON.stringify(result.rows,null,2));
 console.log(JSON.stringify(result.rows));assert.equal(result.rows.length,32);
 for(const x of result.rows){assert.equal(x.backend,'gpu',JSON.stringify(x));assert.ok(x.vertices>0&&x.stable&&x.delta<.025,JSON.stringify(x));if(x.yaw===180)assert.equal(x.eyes,0);}
 assert.ok(result.rows.some(x=>x.tattoo>0),'visible arm tattoo expected');assert.ok(result.rows.some(x=>x.occlusion>0),'rear hair hidden by body when appropriate');
});

test('editor presets are selectable and exported into the active project',{timeout:90000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(()=>{const select=document.getElementById('c9Groom0'),ink=document.getElementById('c9Ink0');select.value='curtain';select.dispatchEvent(new Event('change',{bubbles:true}));ink.value='rose';ink.dispatchEvent(new Event('change',{bubbles:true}));M2.renderAt(1);const p=JSON.parse(JSON.stringify(M2.engine.config)),look=p.characters[0].cartoon9Look;M2.setProject(p);return {look,head:M2.engine.actors[0]?.unifiedReport?.telemetry?.cartoon9Head,restored:JSON.parse(document.getElementById('c9Look0').value)};})()`);
 assert.equal(r.look.grooming.tail,'high');assert.equal(r.look.armTattoos[0].kind,'rose');assert.deepEqual(r.look,r.restored);assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',timeout:90000,webgl:true});
});

test('moving arm ink follows skin and disappears under long sleeves',{timeout:90000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(async()=>{const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');const base=(await(await fetch('/demos/animation-lab/cap03.json')).json()).characters[2];const cv=document.createElement('canvas');cv.width=320;cv.height=540;const c=cv.getContext('2d');const res=[];for(const outfit of ['tee','hoodie']){const render=createUnifiedActorRenderer({...base,id:'test_groom_movement',outfit,style:'ponytail',cartoon9Look:{grooming:{fringe:'wisps',tail:'low'},armTattoos:[{kind:'rose',arm:'left',region:'forearm'},{kind:'cross',arm:'right',region:'forearm'}]}},0);for(const [action,yaw] of [['idle',0],['talk',45],['crouch',90],['handsOnHead',-45]]){c.clearRect(0,0,320,540);const q=render(c,1.2,{action,upperAction:action,expression:'neutral',relYaw:yaw*Math.PI/180,elapsed:1.2,cueDuration:3},{...DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9',visualBackend:'gpu'});res.push({outfit,action,ink:q.telemetry?.tattooPixels||0,head:q.telemetry?.cartoon9Head?.backend});}}return res;})()`);
 assert.ok(r.every(v=>v.head==='gpu'));assert.ok(r.filter(v=>v.outfit==='hoodie').every(v=>v.ink===0),JSON.stringify(r));assert.ok(r.filter(v=>v.outfit==='tee').some(v=>v.ink>0));assert.deepEqual(pageErrors,[]);
 },{page:'spatial-2d-rig-lab',probe:'Boolean(window.rig3dLab)',timeout:90000,webgl:true});
});
