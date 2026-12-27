// Run only while voice_server.py is listening locally. Isolated Chrome profile.
import cp from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const base='http://127.0.0.1:8767/', chrome=process.env.M2_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const out=fs.mkdtempSync(path.join(os.tmpdir(),'m2-voice-e2e-')), profile=path.join(out,'profile');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const project={schemaVersion:'2.0',title:'Prueba voz local',duration:5,demo:false,setting:'barrio',place:5,crowd:0,traffic:false,labels:false,characters:[{name:'Mateo',gender:'male',outfit:'polo',voice:{profile:'studio-grave',rate:1}},{name:'Rosa',gender:'female',voice:{profile:'studio-aguda',rate:1}},{name:'Berto',gender:'male',outfit:'pajamas',voice:{profile:'studio-neutral',rate:1}}],captions:[{id:'qa_1',start:0,end:.9,zone:5,space:'inside',speaker:0,camera:'one',text:'Rosa, dime la verdad.'},{id:'qa_2',start:.9,end:1.8,zone:5,space:'inside',speaker:1,camera:'two',text:'Mateo, escucha, yo puedo explicarlo.'},{id:'qa_3',start:1.8,end:5,zone:5,space:'inside',speaker:2,camera:'actor2',text:'Yo soy plomero, jefe.'}]};
let child,ws;
try{
 child=cp.spawn(chrome,['--headless=new','--no-first-run','--remote-debugging-port=0','--remote-allow-origins=*','--user-data-dir='+profile,'--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling',base],{windowsHide:true,stdio:'ignore'});
 let port;for(let i=0;i<160;i++){try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);if(port)break}catch{}await sleep(150)}assert.ok(port,'Chrome did not open');
 let page;for(let i=0;i<40;i++){const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();page=tabs.find(t=>t.url.startsWith(base));if(page)break;await sleep(250)}assert.ok(page);
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let seq=0;const pending=new Map();ws.onmessage=e=>{let x=JSON.parse(e.data);let h=pending.get(x.id);if(h){pending.delete(x.id);h(x)}};
 const send=(method,params={})=>new Promise(r=>{const id=++seq;pending.set(id,r);ws.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{let x=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(x.result?.exceptionDetails)throw Error(JSON.stringify(x.result.exceptionDetails));return x.result?.result?.value};
 let ready;for(let i=0;i<120;i++){ready=await ev('window.M2?.ready===true&&!document.getElementById("voiceGenerate")?.disabled');if(ready)break;await sleep(250)}assert.ok(ready,'editor not ready');
 await ev('document.getElementById("projectText").value='+JSON.stringify(JSON.stringify(project))+';document.getElementById("loadProjectText").click();true');
 let state;for(let i=0;i<260;i++){state=await ev('({status:document.getElementById("status").textContent,voice:document.getElementById("voiceEngineStatus").textContent,clips:["qa_1","qa_2","qa_3"].map(id=>M2.dubbing.getClip(id)?.duration??null),duration:M2.engine.config.duration})');if(state.clips.every(Boolean))break;await sleep(500)}
 console.log('AUTO IMPORT',JSON.stringify(state));assert.ok(state.clips.every(Boolean));assert.ok(state.duration>5);
 const metrics=await ev('(async()=>{const p=M2.engine.config,m=await M2.dubbing.renderMix(p,p.duration);let peak=0;for(const x of m.getChannelData(0))peak=Math.max(peak,Math.abs(x));const status=await(await fetch("/api/voice/status")).json();return {peak,seconds:m.duration,sampleRate:m.sampleRate,modelReleased:!status.ready,profiles:p.characters.map(a=>a.voice.profile),sceneTimes:p.captions.map(q=>[q.start,q.end]),lipSample:M2.dubbing.sampleMouth(p.captions[0],.2,p.characters[0].voice)}})()');
 console.log('MIX',JSON.stringify(metrics));assert.ok(metrics.peak>.01&&metrics.peak<.98);assert.ok(metrics.modelReleased);assert.deepEqual(metrics.profiles,['studio-grave','studio-aguda','studio-neutral']);assert.ok(metrics.seconds>5);
 // Render actual M2 deterministic H.264 + AAC output (smaller canvas for QA).
 const exportMetrics=await ev('(async()=>{const p=M2.engine.config,m=await M2.dubbing.renderMix(p,p.duration);M2.resize(360,640);const {exportDeterministic}=await import("/src/export.js");const b=await exportDeterministic(M2.engine,p.duration,()=>{},24,m,0);const a=new Uint8Array(await b.arrayBuffer()),txt=new TextDecoder("latin1").decode(a);return {bytes:a.length,video:txt.includes("avc1"),audio:txt.includes("mp4a")};})()');
 console.log('MP4',JSON.stringify(exportMetrics));assert.ok(exportMetrics.bytes>10000&&exportMetrics.video&&exportMetrics.audio);
 // Cross-origin safety, no references exposed.
 const forbidden=await fetch(base+'api/voice/generate',{method:'POST',headers:{'Content-Type':'application/json','X-M2-Voice':'1','Origin':'https://example.com'},body:JSON.stringify({text:'No',profile:'studio-grave'})});assert.equal(forbidden.status,403);
 const illegal=await fetch(base+'voice_server.py');assert.equal(illegal.status,404);
 console.log('PASS: importación automática, audio por personaje, extensión, mezcla, AAC, liberación, bloqueo de origen externo.');
}finally{if(ws)ws.close();if(child)child.kill();console.log('QA folder',out)}
