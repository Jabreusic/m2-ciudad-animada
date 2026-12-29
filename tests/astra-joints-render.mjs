import {mkdirSync,writeFileSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const out='tests/astra-joints/',ff=process.env.FFMPEG||'ffmpeg';
mkdirSync(out,{recursive:true});
const html='<!doctype html><canvas width="1280" height="720"></canvas>';
await withComparatorPage(async({evalJS,pageErrors})=>{
 await evalJS("import('/tests/astra-joints-view.js').then(()=>true)");
 const rows=[];
 const encoder=spawn(ff,['-y','-loglevel','error','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-pix_fmt','yuv420p','-c:v',process.env.M2_CODEC||'libx264','-b:v','5M',out+'anatomy-AB.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']});
 const done=once(encoder,'close');
 try{
  for(let f=0;f<384;f++){
   const {jpg,...metrics}=await evalJS('frame('+f+')');
   rows.push(metrics);
   if(!encoder.stdin.write(Buffer.from(jpg,'base64')))await once(encoder.stdin,'drain');
  }
 }finally{encoder.stdin.end()}
 assert.equal((await done)[0],0);
 writeFileSync(out+'joints.json',JSON.stringify(rows));
 const review=await evalJS(`(async()=>{
 const v=document.createElement('video');v.muted=true;document.body.append(v);
 const data=await fetch('/tests/astra-joints/anatomy-AB.mp4');
 v.src=URL.createObjectURL(new Blob([await data.arrayBuffer()],{type:'video/mp4'}));
 const cv=document.createElement('canvas'),c=cv.getContext('2d');cv.width=1280;cv.height=1080;
 let count=0;
 function cb(_,m){
 if(m.mediaTime*24>=count*64+31){c.drawImage(v,(count%2)*640,Math.floor(count/2)*360,640,360);count++}
 if(count<6)v.requestVideoFrameCallback(cb);
 }
 v.requestVideoFrameCallback(cb);
 const end=new Promise(r=>v.onended=()=>r());
 await v.play();await end;
 const q=v.getVideoPlaybackQuality();
 return {duration:v.duration,frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,count,png:cv.toDataURL().split(',')[1]}
 })()`);
 const {png,...quality}=review;writeFileSync(out+'normal.png',Buffer.from(png,'base64'));
 console.log(quality);writeFileSync(out+'playback.json',JSON.stringify(quality));
 assert.deepEqual(pageErrors,[]);
},{page:'joints-lab',overrides:new Map([['joints-lab.html',html]]),probe:'!!document.querySelector("canvas")'});
execFileSync(ff,['-loglevel','error','-y','-i',out+'anatomy-AB.mp4','-vf','select=between(n\\,349\\,354),scale=640:360,tile=2x3','-frames:v','1',out+'extreme.png']);

