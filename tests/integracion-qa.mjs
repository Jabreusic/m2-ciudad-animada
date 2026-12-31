import {execFileSync} from 'node:child_process';
let baseline=true;
const changed=new Set(['src/project.js','src/editor.js','src/urban.js',...['body-rig','anime-head','cartoon9-garment','continuity'].map(n=>'src/animation-lab/rig3d/'+n+'.js')]);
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
  const rel=path.slice(process.cwd().length+1).split(sep).join('/');
  const file=baseline&&changed.has(rel)?execFileSync('git',['show','f2df2ef:'+rel]):await readFile(path);
  res.setHeader('Cache-Control','no-store');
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
 const dir='demos/integracion/';
 await mkdir(dir,{recursive:true});
 const pngFile=async(name,data)=>writeFile(dir+name+'.png',Buffer.from(data.split(',')[1],'base64'));
 const anime={id:'kenji_anime',name:'Kenji',gender:'male',build:'athletic',age:'adult',style:'spiky',outfit:'jacket',bottom:'pants',shoes:'sneakers',headwear:'none',eyewear:'none',accessory:'none',color:'#2e5d9e',pants:'#222838',hair:'#1b2438',skin:'#e8bf9c',size:1.03,visualProfile:'anime',face:{eyeColor:'#2c7be5',eyeSize:1.08,eyeSpacing:1,jawShape:'sharp',chinShape:'pointed'}};
 const ciwa=JSON.parse(await readFile('demos/animation-lab/cap03.json','utf8')).characters.find(c=>c.id==='ciwa');
 const art=[{id:'chest',mode:'shirt',asset:'estrella-con-audifonos',actor:0,start:0,end:10,width:.31,y:-.03}];
 const config={enabled:true,engine:'m2-unified-rig-v1',baseVersion:'v2',motionVersion:'v3',skinVersion:'v3',wardrobeVersion:'v4',garmentVersion:'mesh2',anatomyVersion:'v1',visualVersion:'cartoon9',naturalActing:true,visualBackend:'gpu',animeV1:{enabled:true,intensity:1}};
 const cast={anime,ciwa,art,config};

 const control=()=>page.evaluate(async({ciwa,config})=>{
  const {createUnifiedActorRenderer}=await import('/src/animation-lab/rig3d/unified-renderer.js');
  const render=createUnifiedActorRenderer(ciwa,1),cv=document.createElement('canvas');
  cv.width=640;cv.height=1080;
  const g=cv.getContext('2d',{willReadFrequently:true}),rows=[];
  for(const action of ['idle','talk','handsOnHead'])for(const angle of [0,45,90,135,180]){
   g.resetTransform();g.clearRect(0,0,640,1080);g.scale(2,2);
   const r=render(g,1.1,{action,upperAction:action,relYaw:angle*Math.PI/180,elapsed:1.1,cueElapsed:1.1,cueDuration:3},config);
   const t=r.telemetry;
   if(!r.used||t.animeHead||t.urban||t.art4?.shortsCuffTrimmed!==2)throw Error('Ciwa '+angle);
   const digest=await crypto.subtle.digest('SHA-256',g.getImageData(0,0,640,1080).data);
   rows.push({action,angle,rgba:Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')});
  }
  return rows;
 },cast);
 const before=await control();
 const sheet=async zoom=>page.evaluate(async({anime,ciwa,art,config,zoom})=>{
  const {createUnifiedActorRenderer}=await import('/src/animation-lab/rig3d/unified-renderer.js');
  const {urbanSpec}=await import('/src/urban.js');
  const {withPrints,prepareArt}=await import('/src/art.js');
  await prepareArt({characters:[anime,ciwa],metadata:{m2Art:art},duration:10});
  const render=createUnifiedActorRenderer(urbanSpec(anime,{cut:'open'}),0);
  const cv=document.createElement('canvas'),strip=document.createElement('canvas');
  cv.width=960;cv.height=1620;strip.width=1400;strip.height=780;
  const g=cv.getContext('2d',{willReadFrequently:true}),ctx=strip.getContext('2d');
  ctx.fillStyle='#bfcedd';ctx.fillRect(0,0,strip.width,strip.height);
  const stats=[];
  for(let i=0;i<15;i++){
   const yaw=[0,45,90,135,180][i%5],action=i<5?'idle':i<10?'talk':['celebrate','handsOnHead','crouch','sit','shock'][i-10];
   const expression=i<5?'neutral':['happy','angry','shock','sad','confused'][i%5];
   const pose={action,upperAction:action,expression,relYaw:yaw*Math.PI/180,elapsed:1.1,cueElapsed:1.1,cueDuration:3,speaking:action==='talk',mouth:.72};
   g.resetTransform();g.clearRect(0,0,960,1620);g.scale(3,3);
   const r=withPrints(art,1,0,()=>render(g,1.1,pose,config));
   const t=r.telemetry;stats.push([r.used,t.animeHead?.artVersion,t.urban?.pixels,t.printPixels,t.neckJoin]);
   const pixels=g.getImageData(0,0,960,1620).data;
   let top=0;while(top<pixels.length/4&&!pixels[4*top+3])top++;
   const y=Math.max(0,Math.floor(top/960)-8);
   ctx.drawImage(cv,...(zoom?[258,425,444,288]:[60,y,840,780]),(i%5)*280,Math.floor(i/5)*260,280,260);
  }
  return {img:strip.toDataURL(),stats};
 },{...cast,zoom});


 for(const name of ['antes','despues','cuello']){
  if(name==='despues'){
   baseline=false;
   await page.reload();
   await page.waitForFunction(()=>window.M2?.ready);
   const after=await control();
   assert.deepEqual(after,before);
   const gl=await page.evaluate(()=>{
    const ctx=document.createElement('canvas').getContext('webgl2');
    const ext=ctx?.getExtension('WEBGL_debug_renderer_info');
    return ext?ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL):null;
   });
   console.log('Ciwa OK',after.length,gl);
   await writeFile(dir+'control.json',JSON.stringify({chrome:browser.version(),gl,before,after},null,2)+'\n');
  }
  const sample=await sheet(name==='cuello');
  assert.ok(sample.stats.every(s=>s[0]&&s[1]==='anime-v1'&&s[2]>0));
  await pngFile(name,sample.img);
 }
 const pilot={schemaVersion:'3.0',title:'Turno de tarde',duration:10,demo:false,setting:'laia',crowd:0,traffic:false,dubTts:false,labels:false,showHud:false,seed:2018,characters:[anime,ciwa],
  objects:[{id:'asiento',type:'chair',world:'restauranteComedor',x:.86,z:-.18}],
  metadata:{m2Art:art,m2Urban:{0:{cut:'open',room:1}},m2UnifiedRig:config},captions:[]};
 let start=0;
 function cue(end,angle,action='idle',mood='neutral',other='idle',seat=false){
  pilot.captions.push({id:'toma-'+pilot.captions.length,start,end,world:'restauranteComedor',camera:'duo',move:'still',transition:'cut',poseSeconds:.28,
   blocking:[.86,-.86].map(x=>({manual:true,x,z:0,endX:x,endZ:0})),actions:[action,other],expressions:[mood,other==='wave'?'happy':'neutral'],angles:[angle,'right'],speaker:-1,text:'',...(seat?{anchors:['asiento',null]}:{})});
  start=end;
 }
 cue(.75,'front');
 for(const a of ['left','profileLeft','backLeft','back','backRight','profileRight','right','front'])cue(+(start+.375).toFixed(3),a);
 cue(5.2,'front','handsOnHead','shock','wave');
 cue(6.55,'left','shock','confused','talk');
 cue(7.4,'left','idle','happy','point');
 cue(8.9,'auto','auto','neutral','talk',true);
 cue(10,'auto','talk','happy','idle',true);
 await writeFile(dir+'escena.json',JSON.stringify(pilot,null,2)+'\n');
 const report=await page.evaluate(p=>M2.validateProject(p),pilot);
 console.log('validator',report.errors,report.warnings?.slice(0,3));assert.deepEqual(report.errors,[]);
 await page.setInputFiles('#file',{name:'escena.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pilot))});
 await page.waitForFunction(()=>M2.engine?.config?.title==='Turno de tarde',null,{timeout:10000});
 await page.selectOption('#format','horizontal');
 const silence=Buffer.alloc(44+48000*2*10);
 silence.write('RIFF');silence.writeUInt32LE(silence.length-8,4);silence.write('WAVEfmt ',8);
 silence.writeUInt32LE(16,16);silence.writeUInt16LE(1,20);silence.writeUInt16LE(1,22);silence.writeUInt32LE(48000,24);
 silence.writeUInt32LE(96000,28);silence.writeUInt16LE(2,32);silence.writeUInt16LE(16,34);silence.write('data',36);silence.writeUInt32LE(silence.length-44,40);
 // Four independent short noise ticks. No notes, tune or external sound.
 let seed=125;
 for(const sec of [1,4,6,9])for(let i=0;i<960;i++){
  seed=(1664525*seed+1013904223)>>>0;
  silence.writeInt16LE(Math.round(12500*(2*seed/4294967296-1)*Math.exp(-i/220)),44+2*(48000*sec+i));
 }
 await writeFile(dir+'marcas.wav',silence);
 await page.setInputFiles('#audioFile',{name:'marcas.wav',mimeType:'audio/wav',buffer:silence});
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Audio original cargado'),null,{timeout:12000});
 assert.deepEqual(await page.evaluate(()=>[M2.engine.config.characters[0].visualProfile,M2.engine.config.characters[0].face.jawShape,M2.engine.config.characters[1].visualProfile??null]),['anime','sharp',null]);
 const probe=await page.evaluate(()=>{
  const e=M2.engine,g=document.createElement('canvas');g.width=1440;g.height=4*203;
  const ctx=g.getContext('2d'),stats=[];
  for(const [i,t] of [.3,1,1.4,1.86,2.14,2.5,2.86,3.25,3.7,4.25,4.96,5.9,7.1,7.74,8.5,9.7].entries()){
   M2.renderAt(t);const [a,b]=e.actors.map(x=>x.unifiedReport);
   stats.push([t,a?.action,Math.round(a?.yaw*57.296),a?.telemetry?.animeHead?.artVersion,b?.used,!!b?.telemetry?.animeHead,!!e.sceneState.actors[0].seatLocked]);
   ctx.drawImage(e.canvas,i%4*360,Math.floor(i/4)*203,360,203);
  }
  return {stats,img:g.toDataURL()};
 });
 console.log(probe.stats.slice(-4));
 await pngFile('ensayo',probe.img);
 if(process.argv.includes('--movie')){
  await page.evaluate(()=>{
   const e=M2.engine,draw=e.renderAt.bind(e);
   e.renderAt=t=>{
    const start=performance.now();draw(t);
    const ms=performance.now()-start;
    if(e.canvas.width!==1920||!window.samples)return;
    const [a,b]=e.actors.map(x=>x.unifiedReport);
    const A=a?.telemetry,B=b?.telemetry;
    const map=e.actors[0].sprite.material.map.image;
    const {base,top}=A.neckJoin;
    const dpr=map.width/688;
    const x0=Math.floor((Math.min(base.x,top.x)-14+184)*dpr),y0=Math.floor((Math.min(base.y,top.y)-24+148)*dpr);
    const w=Math.ceil((Math.abs(base.x-top.x)+30)*dpr),h=Math.ceil((Math.abs(base.y-top.y)+41)*dpr);
    const im=map.getContext('2d').getImageData(x0,y0,w,h).data;
    let gaps=0;
    for(let step=-5;step<=28;step++)for(let dx=-3;dx<=3;dx++){
     const x=Math.floor((base.x+dx+184+(top.x-base.x)*step/20)*dpr)-x0;
     const y=Math.floor((base.y+148+(top.y-base.y)*step/20)*dpr)-y0;
     if(im[4*(y*w+x)+3]<240)gaps++;
    }
    samples.push({t,gaps,ms:+ms.toFixed(2),rig:[a?.used,b?.used],backend:[A?.shirt5?.backend,B?.shirt5?.backend],
     profiles:[A?.animeHead?.artVersion,!!B?.animeHead],neck:A?.neckJoin?.segments,area:A?.urban?.minArea,
     shorts:B?.art4?.shortsCuffTrimmed,collapsed:[A?.garmentMesh?.lower?.collapsed,B?.garmentMesh?.lower?.collapsed],
     print:A?.printPixels??0,action:a?.action,yaw:a?.yaw,seat:e.sceneState.actors[0].seatLocked,sit:a?.sit,
     skin:A?.shirt5?.visibleSkin,contact:A?.headContactSleevePixels??0,head:a?.jointWorld?.head});
   };
  });
  for(const mode of ['gpu','cpu']){
   await page.evaluate(mode=>{
    const input=document.querySelector('#cartoon9Gpu');
    input.checked=mode==='gpu';input.dispatchEvent(new Event('change',{bubbles:true}));
    window.samples=[];
   },mode);
   const dl=page.waitForEvent('download',{timeout:360000});
   await page.click('#export');
   const download=await dl;
   await download.saveAs(dir+mode+'.mp4');
   const rows=await page.evaluate(()=>samples.slice(-240));
   const ms=rows.map(r=>r.ms).sort((a,b)=>a-b);
   const fallback=rows.filter(r=>r.rig.some(x=>!x)||r.backend.some(x=>x!==mode)).length;
   const failures=rows.filter(r=>!r.area||r.neck!==16||r.shorts!==2||r.profiles[0]!=='anime-v1'||r.profiles[1]||r.collapsed.some(n=>n!==0));
   const metrics={gaps:rows.filter(r=>r.gaps>0).length,mode,count:rows.length,medianMs:ms[119],p95Ms:ms[227],fallback,failures:failures.length,
    minArea:Math.min(...rows.map(r=>r.area)),seat:rows.filter(r=>r.seat).length,
    maxTurnStep:Math.max(...rows.slice(1).map((r,i)=>Math.abs(Math.atan2(Math.sin(r.yaw-rows[i].yaw),Math.cos(r.yaw-rows[i].yaw)))*180/Math.PI))};
   console.log(metrics,failures[0]);
   await writeFile(dir+mode+'.json',JSON.stringify({metrics,rows})+'\n');
   assert.equal(metrics.gaps,0);assert.equal(failures.length,0);assert.equal(fallback,0);
   assert.equal(rows.length,240);assert.ok(rows.every((r,i)=>Math.abs(r.t-i/24)<1e-6));
   assert.ok(metrics.seat>24&&metrics.maxTurnStep<14);
  }
 }
 assert.deepEqual(errors,[]);
 if(process.argv.includes("--movie")) for(const mode of ['gpu','cpu']){
  const result=await page.evaluate(async mode=>{
   const g=document.createElement('canvas');g.width=1440;g.height=5*265;const ctx=g.getContext('2d');
   const chosen=[10,23,29,35,43,49,60,71,81,93,104,112,124,134,150,178,184,192,214,230];
   // Read the constant-rate, single-chunk AVC track emitted by src/export.js.
   const raw=new Uint8Array(await (await fetch('/demos/integracion/'+mode+'.mp4')).arrayBuffer()),dv=new DataView(raw.buffer);
   const track=new TextDecoder('latin1').decode(raw);const pos=name=>{
    const at=track.indexOf(name,track.lastIndexOf('moov'));
    if(at<4)throw Error('MP4 sin '+name);return at;
   };
   const u=p=>dv.getUint32(p),stsz=pos('stsz'),stco=pos('stco'),avc=pos('avcC'),stss=pos('stss');
   const keys=new Set(Array.from({length:u(stss+8)},(_,i)=>u(stss+12+4*i)-1));
   let cursor=u(stco+12),decoded=0;
   if(u(stsz+12)!==240||u(stco+8)!==1)throw Error('Pista AVC incompatible');
   const decoder=new VideoDecoder({output:frame=>{
    const n=decoded++;
    const i=chosen.indexOf(n);
    if(i>=0)ctx.drawImage(frame,982,n>=183?353:236,360,265,i%4*360,Math.floor(i/4)*265,360,265);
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

   const ac=new OfflineAudioContext(2,480000,48000),audio=await ac.decodeAudioData(raw.buffer.slice(0));
   const signal=audio.getChannelData(0);
   const offsets=[1,4,6,9].map(s=>{
    const at=48000*s;
    const hit=signal.subarray(at-4800,at+4800).findIndex(x=>Math.abs(x)>.04);
    return hit===-1?null:(hit-4800)/48;
   });
   const duration=u(pos('mvhd')+20)/u(pos('mvhd')+16);
   return {mode,decoded,duration,offsets,audio:audio.duration,img:g.toDataURL()};
  },mode);
  await pngFile('extremos-'+mode,result.img);delete result.img;
  console.log(result);
  assert.equal(result.duration,10);assert.equal(result.decoded,240);
  assert.ok(Math.abs(result.audio-10)<1/24&&result.offsets.every(d=>d!==null&&Math.abs(d)<1000/24));
  await writeFile(dir+mode+'-av.json',JSON.stringify(result,null,2)+'\n');
 }
}finally{await browser?.close();server.close()}
