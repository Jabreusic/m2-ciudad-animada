import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const server=createServer(async(req,res)=>{
 try{
  const path=resolve('.'+new URL(req.url,'http://localhost').pathname);
  if(!path.startsWith(process.cwd()+sep))throw Error();
  const file=await readFile(path);
  res.setHeader('Content-Type',({'.js':'text/javascript','.json':'application/json','.html':'text/html','.css':'text/css','.png':'image/png'})[extname(path)]??'application/octet-stream');
  res.end(file);
 }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:1080}});
 const errors=[],png=new Set();
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('request',r=>{if(r.url().includes('/decals/')&&r.url().endsWith('.png'))png.add(r.url())});
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
 await page.waitForFunction(()=>window.M2?.ready,null,{timeout:30000});
 assert.equal(png.size,0);
 const demo=JSON.parse(await readFile('demos/compositor-m2.json','utf8'));
 demo.captions[0].angles=['camera','camera'];
 demo.captions[0].camera='duo';
 const comp=demo.metadata.m2Compositor;
 comp.texts=comp.texts.filter(k=>['intro','splitlabel'].includes(k.id));
 Object.assign(comp.texts[0],{text:'¿Y ESA VAINA?',y:.8,background:'#10131a'});
 comp.effects=comp.effects.filter(k=>k.kind==='vignette');
 demo.metadata.m2Art=[
  {id:'tee',mode:'shirt',asset:'estrella-con-audifonos',actor:0,start:0,end:10,width:.58},
  {id:'duda',mode:'expression',asset:'interrogacion-duda',actor:1,start:0,end:5,width:.52,x:.51,y:-.06},
  {id:'pared',mode:'wall',asset:'ritmo',position:[-2.5,1.82,-2.5],scope:{zone:11},width:1.1,start:0,end:5}
 ];
 const checks=await page.evaluate(async p=>{
  await M2.setProject(p);M2.renderAt(1);
  return {validation:M2.validateProject(p).errors,rig:M2.engine.actors.map(a=>[a.unifiedReport?.used,a.unifiedReport?.telemetry?.printPixels]),art:M2.engine.scene.children.filter(o=>o.name.startsWith('M2_ART')).map(o=>o.name)};
 },demo);
 console.log(checks);
 assert.deepEqual(checks.validation,[]);
 assert.ok(checks.rig[0][1]>100);
 assert.equal(checks.rig[1][1],undefined);
 assert.equal(checks.art.length,2);
 assert.equal(png.size,3);
 const path='demos/astra-sprint02/';
 await mkdir(path,{recursive:true});
 const click=s=>page.locator(s).first().click({timeout:8000});
 const shot=name=>page.screenshot({path:path+name+'.png'});
 await page.selectOption('#format','horizontal');
 await page.locator('#scrub').evaluate(el=>{el.value=1;el.dispatchEvent(new Event('input'))});
 await click('#mixToggle');await click('.mx-lane.art button');
 await shot('arte');
 console.log('ART',await page.evaluate(()=>M2.engine.actors[0].unifiedReport?.telemetry?.printPixels));
 const apply=async()=>{await click('#mixer .primary');await page.waitForFunction(()=>!document.querySelector('#mixer output')?.textContent)};
 await click('.mx-gallery button:nth-child(2)');
 await apply();
 await page.waitForFunction(()=>M2.engine.config.metadata.m2Art[0].asset==='rayo-alado',null,{timeout:6000});
 await click('.mx-lane.texts button:has-text("¿Y ESA VAINA?")');
 await page.fill('#mixer textarea','¡DIME, MI GENTE!');
 await click('#mixer button:has-text("En cursor")');
 await page.fill('.frame input[name=x]','0.52');
 await apply();
 await shot('compositor');
 await click('.mx-lane.effects button:has-text("Viñeta")');
 await page.fill('#mixer [name=intensity]','0.43');await apply();
 await click('.mx-lane.splits button');
 await page.selectOption('#mixer [name=layout]','vertical');await apply();
 await shot('division');
 await click('#mixer button:has-text("+ Arte")');
 await page.selectOption('#mixer [name=mode]','expression');
 await page.selectOption('#mixer [name=actor]','1');
 await click('.mx-gallery button:nth-child(4)');
 await apply();
 await page.waitForFunction(()=>M2.engine.config.metadata.m2Art.length===4);
 assert.equal(await page.evaluate(()=>M2.engine.config.metadata.m2Art[3].actor),1);
 await click('#mixer button:has-text("Eliminar")');
 await page.waitForFunction(()=>M2.engine.config.metadata.m2Art.length===3);
 const bar=await page.locator('.mx-lane.effects button').first().boundingBox();
 await page.mouse.move(bar.x+10,bar.y+8);await page.mouse.down();
 await page.mouse.move(bar.x-55,bar.y+8,{steps:5});await page.mouse.up();
 await apply();
 assert.ok(await page.evaluate(()=>M2.engine.config.metadata.m2Compositor.effects[0].start<5));
 await page.evaluate(async()=>{
  const p=structuredClone(M2.engine.config);
  p.metadata.m2UnifiedRig={...p.metadata.m2UnifiedRig,visualBackend:'gpu'};
  await M2.setProject(p);
  M2.renderAt(1);
 });
 const gpu=await page.evaluate(()=>{
  const {printPixels,shirt5}=M2.engine.actors[0].unifiedReport.telemetry;
  return {printPixels,backend:shirt5.backend};
 });
 console.log('Garment',gpu);assert.ok(gpu.printPixels>100);

 const result=await page.evaluate(async()=>{
  const e=M2.engine,c=e.config,comp=c.metadata.m2Compositor;
  const {exportDeterministic}=await import('./src/export.js');
  M2.resize(480,270);
  const blob=await exportDeterministic(e,.125,()=>{},24,null,8);
  const video=document.createElement('video');
  video.src=URL.createObjectURL(blob);
  await new Promise((ok,fail)=>{video.onloadeddata=ok;video.onerror=()=>fail(Error('MP4 ilegible'))});
  URL.revokeObjectURL(video.src);
  return {errors:M2.validateProject(c).errors,keys:comp.texts.find(t=>t.id==='intro').keyframes,
   effect:comp.effects.find(t=>t.id==='theater').intensity,layout:comp.splits[0].layout,
   bytes:blob.size,video:[video.videoWidth,video.videoHeight,video.duration]};
 });
 console.log(result);
 assert.deepEqual(result.errors,[]);
 assert.equal(result.keys[0].x,.52);assert.equal(result.effect,.43);assert.equal(result.layout,'vertical');
 assert.equal(result.video[0],480);assert.ok(result.bytes>1000);
 assert.deepEqual(errors,[]);
}finally{await browser?.close();server.close()}
