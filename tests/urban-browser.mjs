import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const server=createServer(async(req,res)=>{
 try{
  const path=resolve('.'+new URL(req.url,'http://localhost').pathname);
  if(!path.startsWith(process.cwd()+sep))throw Error();
  const file=await readFile(path);
  res.setHeader('Content-Type',({'.js':'text/javascript','.json':'application/json','.html':'text/html','.css':'text/css','.png':'image/png','.mp4':'video/mp4'})[extname(path)]??'application/octet-stream');
  res.end(file);
 }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:1080}});
 const errors=[],png=new Set();
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 page.on('request',r=>{if(r.url().includes('/decals/')&&r.url().endsWith('.png'))png.add(r.url())});
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
 await page.waitForFunction(()=>window.M2?.ready,null,{timeout:30000});
 assert.equal(png.size,0);
 const dir='demos/urban/';
 await mkdir(dir,{recursive:true});
 const pngFile=async(name,data)=>writeFile(dir+name+'.png',Buffer.from(data.split(',')[1],'base64'));
 const demo=JSON.parse(await readFile('demos/astra-sprint02/escena.json','utf8'));
 demo.metadata={m2Art:[{...demo.metadata.m2Art[0],width:.31,y:-.03}],m2UnifiedRig:{enabled:true,engine:'m2-unified-rig-v1',visualVersion:'cartoon9',visualBackend:'gpu'}};
 demo.title='Piloto urbano';
 const base=demo.captions[0];
 base.blocking[0].x=base.blocking[0].endX=0;
 base.camera='duo';base.move='still';base.blocking[1].visible=false;
 demo.captions=['idle','celebrate','right','sit','crouch','idle','idle','idle','idle','idle'].map((action,i)=>{
  const cue=structuredClone(base);
  cue.id='urban-'+i;cue.start=i;cue.end=i+1;cue.actions=[action,'idle'];
  cue.angles=[['camera','camera','camera','right','camera','camera','right','profileRight','backRight','away'][i],'camera'];
  cue.blocking[0].x=i<=2?-.75:.75;cue.blocking[0].endX=i<2?-.75:.75;
  return cue;
 });
 await page.setInputFiles('#file',{name:'urbano.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(demo))});
 await page.waitForFunction(()=>M2.engine.config.title==='Piloto urbano',null,{timeout:10000});
 await page.evaluate(async()=>{await (await import('./src/art.js')).prepareArt(M2.engine.config)});
 await page.selectOption('#format','horizontal');
 await page.locator('#scrub').evaluate(el=>{el.value=.55;el.dispatchEvent(new Event('input'))});
 const close=async()=>{assert.deepEqual(errors,[])};
 const capture=()=>page.evaluate(()=>{
  const a=M2.engine.actors[0],im=a.sprite.material.map.image;
  window.takes??=[];const copy=document.createElement('canvas');copy.width=im.width;copy.height=im.height;
  copy.getContext('2d').drawImage(im,0,0);window.takes.push(copy);
  return {joints:a.unifiedReport?.jointWorld,look:a.unifiedReport?.telemetry?.urban,print:a.unifiedReport?.telemetry?.printPixels};
 });
 const before=await capture();
 await page.click('#mixToggle');await page.click('#mixer summary');
 await page.getByRole('button',{name:'Vestir personaje'}).click({timeout:6000});
 const after=await capture();
 console.log('UI',after.look,after.print);
 assert.ok(after.look?.pixels>3000);assert.ok(after.print>0);
 assert.deepEqual(before.joints,after.joints);
 await page.screenshot({path:dir+'editor.png'});
 const dressed=await page.evaluate(()=>M2.engine.config.metadata.m2Urban);
 demo.metadata.m2Urban=dressed;
 const validation=await page.evaluate(p=>M2.validateProject(p).errors,demo);
 console.log('JSON',validation);assert.deepEqual(validation,[]);
 await writeFile(dir+'piloto.json',JSON.stringify(demo,null,2)+'\n');
 for(const zoom of [false,true]){
  const data=await page.evaluate(zoom=>{
   const cv=document.createElement('canvas'),w=zoom?570:412,h=zoom?660:800;
   cv.width=w*2;cv.height=h+76;
   const ctx=cv.getContext('2d');ctx.fillStyle='#182439';ctx.fillRect(0,0,w*2,h+76);
   takes.forEach((im,i)=>{
    ctx.fillStyle='#dce4eb';ctx.fillRect(i*w+2,0,w-4,h);
    ctx.fillStyle=i?'#88f4db':'#edf1fc';ctx.textAlign='center';ctx.font='bold 25px Arial';
    ctx.fillText(i?'DESPUÉS   /   URBANO':'ANTES   /   ORIGINAL',(i+.5)*w,h+47);
    const scale=im.width/688,box=zoom?[245,308,198,229]:[205,139,278,540];
    ctx.drawImage(im,...box.map(x=>x*scale),i*w,0,w,h);
   });
   return cv.toDataURL();
  },zoom);
  await pngFile(zoom?'detalle':'cuerpo',data);
 }
 await page.getByRole('button',{name:'Restaurar ropa'}).click({timeout:6000});
 assert.equal(await page.evaluate(()=>M2.engine.config.metadata.m2Urban),undefined);
 await page.evaluate(p=>M2.setProject(p),demo);
 const sample=await page.evaluate(async p=>{
  const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');
  const {urbanSpec}=await import('/src/urban.js');
  const {withPrints}=await import('/src/art.js');
  const g=document.createElement('canvas');g.width=320*5;g.height=540*2;
  const ctx=g.getContext('2d');ctx.fillStyle='#cbd1db';ctx.fillRect(0,0,g.width,g.height);
  const draw=createUnifiedActorRenderer(urbanSpec(p.characters[0],{cut:'open'}),0);
  const stats=[];
  for(let i=0;i<10;i++){
   const yaw=[0,45,90,135,180,0,45,90,0,0][i],action=i<5?'idle':['celebrate','sit','crouch','handsOnHead','right'][i-5];
   const pose={action,upperAction:action,relYaw:yaw*Math.PI/180,elapsed:1.1,cueElapsed:1.1,cueDuration:3,expression:'neutral'};
   ctx.save();ctx.translate(i%5*320,Math.floor(i/5)*540);
   const report=withPrints(p.metadata.m2Art,1,0,()=>draw(ctx,1.1,pose,{...DEFAULT_UNIFIED_RIG_CONFIG,visualBackend:'gpu'}));
   ctx.restore();
   stats.push([report.telemetry.urban?.minArea,report.telemetry.urban?.pixels,report.telemetry.printPixels]);
  }
  return {stats,img:g.toDataURL()};
 },demo);
 console.log(sample.stats);
 await pngFile('poses',sample.img);
 assert.ok(sample.stats.every(([area,n])=>area>.02&&n>3000));
 assert.ok(!sample.stats[4][2]&&sample.stats[0][2]>500);
 if(process.argv.includes('--movie')){
  await page.evaluate(()=>{
   const e=M2.engine,draw=e.renderAt.bind(e);
   window.motion=[];
   e.renderAt=t=>{
    const start=performance.now();draw(t);
    if(e.canvas.width!==1920)return;
    const r=e.actors[0].unifiedReport,a=r?.telemetry;
    motion.push({t,ms:performance.now()-start,action:r?.action,walk:r?.walking,yaw:r?.yaw,
     area:a?.urban?.minArea,skin:a?.shirt5?.visibleSkin,print:a?.printPixels??0,
     pixels:a?.urban?.pixels,collapsed:a?.garmentMesh?.lower?.collapsed,backend:a?.shirt5?.backend});
   };
  });
  const download=page.waitForEvent('download',{timeout:300000});
  await page.click('#export');
  await (await download).saveAs(dir+'movimiento.mp4');
  const result=await page.evaluate(async()=>{
   const v=document.createElement('video');v.src=URL.createObjectURL(await (await fetch('/demos/urban/movimiento.mp4')).blob());
   await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error('video'))});
   const g=document.createElement('canvas');g.width=1200;g.height=1080;
   const ctx=g.getContext('2d');
   // Read the constant-rate, single-chunk AVC track emitted by src/export.js.
   const raw=new Uint8Array(await (await fetch('/demos/urban/movimiento.mp4')).arrayBuffer()),dv=new DataView(raw.buffer);
   const pos=name=>{
    const at=new TextDecoder('latin1').decode(raw).lastIndexOf(name);
    if(at<4)throw Error('MP4 sin '+name);return at;
   };
   const u=p=>dv.getUint32(p),stsz=pos('stsz'),stco=pos('stco'),avc=pos('avcC'),stss=pos('stss');
   const keys=new Set(Array.from({length:u(stss+8)},(_,i)=>u(stss+12+4*i)-1));
   let cursor=u(stco+12),decoded=0;
   if(u(stsz+12)!==240||u(stco+8)!==1)throw Error('Pista AVC incompatible');
   const decoder=new VideoDecoder({output:frame=>{
    const n=decoded++;
    if(n%12===6){
     const i=Math.floor(n/12);
     ctx.drawImage(frame,480,0,960,1080,i%5*240,Math.floor(i/5)*270,240,270);
    }
    frame.close();
   },error:e=>{throw e}});
   decoder.configure({codec:'avc1.'+Array.from(raw.slice(avc+5,avc+8),x=>x.toString(16).padStart(2,'0')).join(''),description:raw.slice(avc+4,avc-4+u(avc-4))});
   for(let i=0;i<240;i++){
    const size=u(stsz+16+i*4);
    decoder.decode(new EncodedVideoChunk({type:keys.has(i)?'key':'delta',timestamp:Math.round(i*1e6/24),data:raw.slice(cursor,cursor+size)}));
    cursor+=size;
   }
   await decoder.flush();decoder.close();
   if(decoded!==240)throw Error('Fotogramas decodificados: '+decoded);
   return {duration:v.duration,width:v.videoWidth,height:v.videoHeight,rows:motion.slice(-240),img:g.toDataURL()};
  });
  await pngFile('secuencia',result.img);
  const rows=result.rows,ms=rows.map(r=>r.ms).sort((a,b)=>a-b);
  const metrics={width:result.width,height:result.height,seconds:result.duration,frames:rows.length,
   missing:rows.filter(r=>!(r.area>.02)||!(r.pixels>0)||r.collapsed!==0).length,
   maxSkin:Math.max(...rows.map(r=>r.skin)),minArea:Math.min(...rows.map(r=>r.area)),
   walkFrames:rows.filter(r=>r.walk).length,medianMs:ms[120],p95Ms:ms[228],gpu:rows.filter(r=>r.backend==='gpu').length};
  console.log('Motion',metrics,rows.filter((_,i)=>i%24===12).map(r=>[r.action,r.yaw,r.print]));
  await writeFile(dir+'motion.json',JSON.stringify({metrics,rows},null,2)+'\n');
  assert.equal(result.duration,10);assert.equal(rows.length,240);
  assert.ok(rows.every((r,i)=>Math.abs(r.t-i/24)<1e-5));
  assert.equal(metrics.missing,0);assert.equal(metrics.maxSkin,0);assert.equal(metrics.gpu,240);assert.ok(metrics.walkFrames>0);
 }
 await close();
}finally{await browser?.close();server.close()}
