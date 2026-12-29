import {withComparatorPage} from '../../performance-engine/verify-browser.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
await withComparatorPage(async ({evalJS,pageErrors})=>{
  const result=await evalJS(`(async()=>{
    const v=document.querySelector('video');
    // Blob avoids a dependency on HTTP Range in the development server.
    const response=await fetch(v.getAttribute('src'));
    const url=URL.createObjectURL(new Blob([await response.arrayBuffer()],{type:'video/mp4'}));
    v.src=url;v.muted=true;
    const sheet=document.createElement('canvas');sheet.width=1350;sheet.height=5*236;
    const c=sheet.getContext('2d');
    const sample=(i)=>c.drawImage(v,900,80,450,710,i%9*150,Math.floor(i/9)*236,150,236);
    let next=0;
    function atFrame(now,info){
      if(info.mediaTime>=next*.6&&next<32)sample(next++);
      if(!v.ended)v.requestVideoFrameCallback(atFrame);
    }
    v.requestVideoFrameCallback(atFrame);
    const end=new Promise((resolve,reject)=>{v.onended=resolve;v.onerror=()=>reject(Error(v.error.message))});
    const start=performance.now();
    document.getElementById('normal').click();
    await end;
    const elapsed=(performance.now()-start)/1000,quality=v.getVideoPlaybackQuality();
    const step=async f=>{
      const ready=new Promise(resolve=>v.addEventListener('seeked',resolve,{once:true}));
      jump(f);await ready;
      if(frame()!==f)throw Error('seek '+f);
    };
    for(let n=0;n<13;n++){await step(362+n);sample(n+32)}
    return {elapsed,duration:v.duration,rate:v.playbackRate,samples:next,
      total:quality.totalVideoFrames,dropped:quality.droppedVideoFrames,
      image:sheet.toDataURL().split(',')[1]};
  })()`);
  const {image,...info}=result;
  writeFileSync('demos/animation-lab/acting-playback.png',Buffer.from(image,'base64'));
  console.log(info);
  assert.equal(info.rate,1);assert.equal(info.duration,20);
  assert.ok(info.samples===32&&info.elapsed>19.5&&info.elapsed<23);
  assert.deepEqual(pageErrors,[]);
},{page:'acting-review',probe:'!!document.querySelector("#normal")'});

