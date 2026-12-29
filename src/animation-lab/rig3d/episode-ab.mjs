import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {execFileSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {withComparatorPage} from '../../performance-engine/verify-browser.mjs';
import assert from 'node:assert/strict';

const dir=process.env.M2_EP3||join(homedir(),'Downloads','Estos-Gangster-Cap03');
const base='ab5d4e9',out='demos/animation-lab/cap03-contact-ab';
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
overrides.set('src/characters.js',adapted);
overrides.set('episode.json',JSON.stringify(project));
for(const {id} of project.captions.slice(0,4))overrides.set(id+'.wav',readFileSync(join(dir,'Voces-Montaje',id+'.wav')));

await withComparatorPage(async({evalJS,pageErrors})=>{
  await evalJS(`(async()=>{
    const p=await(await fetch('/episode.json')).json();
    M2.setProject(p);M2.resize(450,800);
    for(const cue of p.captions.slice(0,4)){
      const name=cue.id+'.wav';
      const f=new File([await(await fetch('/'+name)).blob()],name,{type:'audio/wav'});
      await M2.dubbing.loadClip(cue.id,f);
    }
    await document.fonts.ready;
    const cv=document.createElement('canvas');cv.width=900;cv.height=842;
    const g=cv.getContext('2d');
    window.pair=(frame,lossless)=>{
      const t=frame/24, cue=p.captions.find(q=>q.start<=t&&t<q.end);
      g.fillStyle='#182132';g.fillRect(0,0,900,842);
      let a;window.contactReport=[];
      for(const i of [0,1]){
        window.experimental=!!i;M2.renderAt(t);
        const m=M2.engine.camera.matrixWorld.elements.join(',');
        if(i&&a!==m)throw Error('Cámara divergente '+frame);
        a=m;
        g.drawImage(M2.engine.canvas,i*450,42);
        g.fillStyle=i?'#96ffd2':'#ffffff';g.font='bold 17px system-ui';
        g.fillText((i?'B   RIG 3D':'A   ab5d4e9')+'      '+cue.id+'    /    '+t.toFixed(3)+' s',i*450+14,27);
      }
      return cv.toDataURL(lossless?'image/png':'image/jpeg',.94).split(',')[1];
    };
    window.makeSheet=()=>{
      const s=document.createElement('canvas');s.width=1350;s.height=1684;
      const c=s.getContext('2d');
      for(const [j,f] of [66,126,193].entries()){
        pair(f,true);
        for(let i=0;i<2;i++)c.drawImage(cv,450*i,0,450,842,450*j,842*i,450,842);
      }
      return s.toDataURL().split(',')[1];
    };
  })()`);
  if(!process.argv.includes('--video')){
    const sheet=await evalJS('makeSheet()');
    writeFileSync(out+'.png',Buffer.from(sheet,'base64'));
  }else{
    const ff=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-i',join(dir,'Cap03-Voces-stem.wav'),'-t','12','-c:a','aac','-pix_fmt','yuv420p','-c:v',process.env.M2_CODEC||'libx264','-b:v','5200k','-movflags','+faststart',out+'.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']});
    const done=once(ff,'close'),contacts=[];
    try{
      for(let i=0;i<288;i++){
        const {jpg,report}=await evalJS('({jpg:pair('+i+',false),report:window.contactReport})');
        if(report.length)contacts.push({frame:i,report});
        if(!ff.stdin.write(Buffer.from(jpg,'base64')))await once(ff.stdin,'drain');
        if(i%24===0)console.log('frame',i);
      }
    }finally{ff.stdin.end()}
    assert.equal((await done)[0],0);
    writeFileSync(out+'.json',JSON.stringify(contacts));
    const taps=contacts.filter(c=>c.report.some(r=>r.action==='tap'));
    assert.ok(taps.length>=68&&taps.some(x=>x.frame===126));
    for(const action of ['hold','tap']){
      const samples=contacts.flatMap(x=>x.report.filter(r=>r.action===action));
      assert.ok(samples.length);
      const gap=Math.max(...samples.map(x=>x.gap));
      console.log(action,samples.length,gap);
      assert.ok(gap<.5);
      assert.ok(samples.every(x=>(x.penetration??0)<.1));
    }
  }
  assert.deepEqual(pageErrors,[]);
},{page:'index',probe:'!!window.M2?.ready',timeout:60000,overrides,webgl:true});
