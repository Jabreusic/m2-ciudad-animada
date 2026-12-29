import {withComparatorPage} from '../../performance-engine/verify-browser.mjs';
import {writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const out='demos/animation-lab/motion-contact';
await withComparatorPage(async({evalJS,pageErrors})=>{
  await evalJS(`(async()=>{
    const {createBodyRig3D}=await import('/src/animation-lab/rig3d/body-rig.js');
    const {drawExchange}=await import('/src/animation-lab/rig3d/exchange.js');
    const {characters}=await (await fetch('/demos/animation-lab/cap03.json')).json();
    const actors=[5,6].map(i=>createBodyRig3D(characters[i],i));
    const cv=document.getElementById('art'),c=cv.getContext('2d');
    lab.flags.rig3d=true;
    window.motion=(n,t)=>{
      if(n===6){
        const x=drawExchange(c,actors,t);
        return {pos:x.center.toArray(),arms:x.pair.map(({solved:s,key,approach})=>({
          wrist:s.arms[key].hand.toArray(),elbow:s.arms[key].elbow.toArray(),
          foot:Math.max(s.legs.left.groundError3D,s.legs.right.groundError3D),
          err:s.arms[key].error3D,weight:approach,
          tips:Object.values(s.hands[key].telemetry.tips).map(v=>v.signedGap)
        }))};
      }
      return lab.render(n,t);
    };
    window.motionSheet=()=>{
      const m=document.createElement('canvas');m.width=1440;m.height=810;
      const g=m.getContext('2d');
      for(const [j,[n,t]] of [[3,1.2],[4,1.4],[5,1.3],[6,.5],[6,2.3],[6,2.9],[6,3.2],[6,3.8],[6,5.8]].entries()){
        motion(n,t);g.drawImage(cv,j%3*480,Math.floor(j/3)*270,480,270);
      }
      return m.toDataURL().split(',')[1]
    };
  })()`);
  writeFileSync(out+'.png',Buffer.from(await evalJS('motionSheet()'),'base64'));
  if(process.argv.includes('--probe')){
    const g=await evalJS('Array.from({length:72},(_,i)=>motion(5,i/24))');
    for(const [j,p] of g.entries())if(p.pickError>.1||p.fretPenetration>.1||p.strings.some(x=>Math.abs(x)>.1))console.log(j,p.pickError,p.fretPenetration,p.strings);
  }
  if(process.argv.includes('--video')){
    const proc=spawn(process.env.FFMPEG||'ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-pix_fmt','yuv420p','-c:v',process.env.M2_CODEC||'libx264','-b:v','3700k',out+'.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true});
    const done=once(proc,'close'),frames=[];
    try{
      for(const [id,count] of [[3,240],[4,72],[5,72],[6,144]])for(let f=0;f<count;f++){
        const {jpg,report}=await evalJS('({report:motion('+id+','+f+'/24),jpg:document.getElementById("art").toDataURL("image/jpeg",.94).split(",")[1]})');
        frames.push({id,f,report});
        if(id===3||id===4){
          assert.ok(Math.max(...report.gripBound)<.0002);
          assert.ok(Math.max(...report.gripPenetration)<.0001);
        }
        if(id===5){
          assert.ok(report.pickError<.1&&report.fretPenetration<.1&&report.pickClearance>-.01);
          assert.ok(Math.max(...report.strings.map(Math.abs))<.1);
        }
        if(id===5)assert.ok(report.fretError<.1&&Math.max(...report.fretGaps.map(Math.abs))<.5);
        if(id===6){
          const prev=f?frames.at(-2).report:report;
          const distance=(a,b)=>Math.hypot(...a.map((v,j)=>v-b[j]));
          assert.ok(distance(report.pos,prev.pos)<1.6);
          report.arms.forEach((a,i)=>{
            assert.ok(a.foot<.01&&a.err<.01);
            assert.ok(distance(a.elbow,prev.arms[i].elbow)<2.5);
            assert.ok(distance(a.wrist,prev.arms[i].wrist)<6);
          });
        }
        if(!proc.stdin.write(Buffer.from(jpg,'base64')))await once(proc.stdin,'drain');
      }
    }finally{proc.stdin.end()}
    assert.equal((await done)[0],0);
    writeFileSync(out+'.json',JSON.stringify(frames));
    const guitar=frames.filter(x=>x.id===5);
    for(let j=0;j<5;j++)assert.ok(guitar.some(x=>Math.abs(x.report.pickGaps[j])<.1));
  }
  assert.deepEqual(pageErrors,[]);
},{lab:true,webgl:true});
