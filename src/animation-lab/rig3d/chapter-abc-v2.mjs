// Priority 3: New 20s / 480-frame 24fps A/B/C comparison for Chapter 3 using the refactored
// reusable JSON acting-director.js + anchored ears + V3 close-up fidelity + lively Ciwa wide shots.
// Preserves Astra's original cap03-acting-abc.{mp4,png,json} 100% UNTOUCHED!
// Outputs:
//   - demos/animation-lab/cap03-acting-v2-abc.png (6 instants x A/B/C)
//   - demos/animation-lab/cap03-acting-v2-abc.mp4 (20s, 24fps H.264 + AAC audio from Cap03-Voces-stem.wav)
//   - demos/animation-lab/cap03-acting-v2-abc.json (480-frame telemetry audited with inter-shot continuity)

import {attachDirection} from './chapter-hooks.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {execFileSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {withComparatorPage} from '../../performance-engine/verify-browser.mjs';
import {audit,checkActing} from './acting-audit.mjs';
import assert from 'node:assert/strict';

const dir=process.env.M2_EP3||join(homedir(),'Downloads','Estos-Gangster-Cap03');
const base='ab5d4e9',out='demos/animation-lab/cap03-acting-v2-abc';
const project=JSON.parse(readFileSync(join(dir,'Capitulo-03-Final.json'),'utf8').replace(/^\uFEFF/,''));
const overrides=new Map();
for(const file of ['index.html','src/characters.js','src/engine.js','src/app.js']){
  overrides.set(file,execFileSync('git',['show',base+':'+file],{encoding:'utf8',maxBuffer:8e6}));
}
const source=overrides.get('src/characters.js');
const adapted="import {head,handB} from './animation-lab/rig3d/episode-adapter.js';\n"+source
  .replace('if(isBack)headBack(hairSway,pitchY);',
    'if(window.experimental)head(c,spec,index,headPose,absYaw,pitch,faceTrack(headPose,alarm),m=>drawBlink(t,m),hairSway);else if(isBack)headBack(hairSway,pitchY);')
  .replace("if(opts.prop==='phone'){", "if(window.experimental)handB(c,spec,index,hand,elbow,side,handCol,opts,true);if(opts.prop==='phone'){")
  .replace("if(armLeft.opts.gesture==='point')pair.reverse();", "if(armLeft.opts.gesture==='point')pair.reverse();if(window.experimental&&pair[1][0].opts.gesture==='point')pair[1][0].opts={...pair[1][0].opts,tapPhone:pair[0][0].ha,transition:actionBlend};")
  .replace('drawArticulatedHand(drawH,hand,elbow,side,handCol,ink,',
    'if(window.experimental)handB(c,spec,index,hand,elbow,side,handCol,opts);else drawArticulatedHand(drawH,hand,elbow,side,handCol,ink,');
assert.equal(adapted.split('if(window.experimental)').length,4);
overrides.set('src/characters.js',attachDirection(adapted));
overrides.set('episode.json',JSON.stringify(project));
for(const {id} of project.captions.slice(0,7))overrides.set(id+'.wav',readFileSync(join(dir,'Voces-Montaje',id+'.wav')));

await withComparatorPage(async({evalJS,pageErrors})=>{
  await evalJS(`(async()=>{
    const p=await(await fetch('/episode.json')).json();
    M2.setProject(p);M2.resize(450,800);
    for(const cue of p.captions.slice(0,7)){
      const name=cue.id+'.wav';
      const f=new File([await(await fetch('/'+name)).blob()],name,{type:'audio/wav'});
      await M2.dubbing.loadClip(cue.id,f);
    }
    await document.fonts.ready;
    const facings={};
    for(const cue of p.captions.slice(0,7)){
      window.collectYaw=facings[cue.id]={};
      M2.renderAt(cue.start+.72);
    }
    window.collectYaw=null;
    const cv=document.createElement('canvas');cv.width=1350;cv.height=842;
    const g=cv.getContext('2d');
    window.pair=(frame,lossless)=>{
      const t=frame/24, cue=p.captions.find(q=>q.start<=t&&t<q.end);
      g.fillStyle='#182132';g.fillRect(0,0,1350,842);
      let a;window.record={frame,cue:cue.id,actors:[],ms:[]};
      for(const i of (lossless===null?[2]:[0,1,2])){
        window.experimental=i===1;window.direction=i===2?{time:t,facing:facings[cue.id],report:record.actors}:null;
        const start=performance.now();M2.renderAt(t);
        record.ms.push(performance.now()-start);
        const m=M2.engine.camera.matrixWorld.elements.join(',');
        if(a&&a!==m)throw Error('Cámara divergente '+frame);
        a=m;
        g.drawImage(M2.engine.canvas,i*450,42);
        g.fillStyle=i===2?'#7ef7ce':(i===1?'#ffe5ad':'#ffffff');g.font='bold 16px system-ui';
        g.fillText((['A   ab5d4e9','B   12:21','C   ACTING v2 (JSON)'][i])+'    '+cue.id+'  /  '+t.toFixed(3)+' s',i*450+12,27);
      }
      if(lossless===null)return record;
      return cv.toDataURL(lossless?'image/png':'image/jpeg',.94).split(',')[1];
    };
    window.makeSheet=()=>{
      const s=document.createElement('canvas');s.width=2700;s.height=2526;
      const c=s.getContext('2d');
      for(const [j,f] of [28,66,116,175,282,349].entries()){
        pair(f,true);
        for(let i=0;i<3;i++)c.drawImage(cv,450*i,0,450,842,450*j,842*i,450,842);
      }
      return s.toDataURL().split(',')[1];
    };
  })()`);

  const sheet=await evalJS('makeSheet()');
  writeFileSync(out+'.png',Buffer.from(sheet,'base64'));
  console.log('Generated '+out+'.png');

  if(process.argv.includes('--video')){
    const ff=spawn(process.env.FFMPEG||'ffmpeg',[
      '-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0',
      '-i',join(dir,'Cap03-Voces-stem.wav'),'-t','20','-c:a','aac','-pix_fmt','yuv420p',
      '-c:v',process.env.M2_CODEC||'h264_nvenc','-b:v','7800k','-movflags','+faststart',out+'.mp4'
    ],{windowsHide:true,stdio:['pipe','ignore','inherit']});
    const done=once(ff,'close'),contacts=[];
    try{
      for(let i=0;i<480;i++){
        const {jpg,report}=await evalJS('({jpg:pair('+i+',false),report:window.record})');
        contacts.push(report);
        if(!ff.stdin.write(Buffer.from(jpg,'base64')))await once(ff.stdin,'drain');
        if(i%48===0)console.log('frame',i);
      }
    }finally{ff.stdin.end()}
    assert.equal((await done)[0],0);
    writeFileSync(out+'.json',JSON.stringify(contacts));
    const stats=audit(contacts);
    console.log('AUDIT v2:',{...stats,interShot:{...stats.interShot,cutDetails:stats.interShot.cutDetails.length+' entries'}});
    checkActing(stats);
    console.log('Rendered & audited '+out+'.mp4');
  }
  assert.deepEqual(pageErrors,[]);
},{page:'index',probe:'!!window.M2?.ready',timeout:60000,overrides,webgl:true});
