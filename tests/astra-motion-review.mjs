import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const next=process.argv.includes('--next'),old='tests/astra-evidence/',dir=next?'tests/astra-next/':old,demo='demos/animation-lab/';
const clips=next?[
 ['ciwa',old+'Garment-Mesh-AB.mp4','Garment-Mesh-AB.mp4','450:650:450:0',[59,60,63,64,65,66,304,309]],
 ['cafe',dir+'prior/new-scene-sitcom-24fps.mp4','new-scene-sitcom-24fps.mp4',null,[35,66,78,82,83,87,267,395]],
 ['chapter',old+'chapter.mp4','chapter.mp4','450:842:900:0',[98,245,246,247,248,249,367,368]],
 ['alex',dir+'prior/alex.mp4','alex.mp4','600:720:0:0',[27,30,31,32,33,34,37,44]]
]:[
 ['ciwa',homedir()+'/Downloads/M2-Garment-Mesh/Garment-Mesh-AB.mp4','Garment-Mesh-AB.mp4','450:650:450:0',[64,65,75,76,77,78,288,295]],
 ['cafe',demo+'new-scene-sitcom-24fps.mp4','new-scene-sitcom-24fps.mp4',null,[24,50,77,78,82,83,87,88]],
 ['chapter',demo+'cap03-acting-v2-abc.mp4','chapter.mp4','450:842:900:0',[19,98,173,267,367,368,391,440]]
];
const selected=clips.filter(([key])=>!process.argv.includes('--only')||process.argv.includes(key));
for(const [key,a,b,crop] of selected){
 const filter=crop?'[0:v]crop='+crop+'[a];[1:v]crop='+crop+'[b];[a][b]hstack[v]':'[0:v][1:v]vstack[v]';
 execFileSync(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-i',a,'-i',dir+b,'-filter_complex',filter,'-map','[v]','-map','1:a?','-c:a','copy','-c:v',process.env.M2_CODEC||'libx264','-b:v','6M',dir+key+'-AB.mp4']);
}
await withComparatorPage(async({evalJS})=>{
 for(const [k,,,crop,frames] of selected){
 const data=await evalJS(`(async()=>{
 const v=document.querySelector('video');
 const r=await fetch('/${dir}${k}-AB.mp4');
 if(!r.ok)throw Error(r.status+' '+r.url);
 v.src=URL.createObjectURL(new Blob([await r.arrayBuffer()],{type:'video/mp4'}));
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
 const w=360,h=Math.round(w*${crop?Number(crop.split(':')[1])/(2*Number(crop.split(':')[0])):.75});
 canvas.width=w*4;canvas.height=h*2;
 function draw(i,f){const x=i%4*w,y=Math.floor(i/4)*h;c.drawImage(v,x,y,w,h);c.fillStyle='black';c.fillRect(x,y,68,18);c.fillStyle='white';c.font='14px sans-serif';c.fillText('f '+(f+${k==='alex'?336:0}),x+5,y+14)}
 let n=0;
 function sample(_,m){if(n<8&&m.mediaTime>=v.duration*(n+.45)/8)draw(n++,Math.round(m.mediaTime*24));if(n<8)v.requestVideoFrameCallback(sample)}
 v.requestVideoFrameCallback(sample);
 const end=new Promise(resolve=>v.onended=()=>resolve());
 await v.play();await end;
 const q=v.getVideoPlaybackQuality(),normal=canvas.toDataURL('image/jpeg',.91);
 for(const [i,f] of ${JSON.stringify(frames)}.entries()){
 await new Promise(resolve=>{v.onseeked=()=>resolve();v.currentTime=(f+.25)/24});draw(i,f)}
 return {normal,seek:canvas.toDataURL('image/jpeg',.93),frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,duration:v.duration}
 })()`);
 for(const name of ['normal','seek']){
 writeFileSync(dir+k+'-'+name+'.jpg',Buffer.from(data[name].split(',')[1],'base64'));delete data[name]}
 console.log(k,data);writeFileSync(dir+k+'-playback.json',JSON.stringify(data));
 }
},{page:'astra-preview',overrides:new Map([['astra-preview.html','<!doctype html><video muted></video>']]),probe:'!!document.querySelector("video")'});

