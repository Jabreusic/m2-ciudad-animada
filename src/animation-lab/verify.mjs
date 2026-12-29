import {withComparatorPage} from '../performance-engine/verify-browser.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {scenes} from './score.js';
const out='demos/animation-lab',fps=Number(process.env.M2_FPS)||24;
const video=process.argv.includes('--video');
const filter=process.argv.slice(2).filter(x=>!x.startsWith('--'));
mkdirSync(out,{recursive:true});
await withComparatorPage(async({evalJS,pageErrors})=>{
  const snap=async (n,t)=>Buffer.from(await evalJS(n===scenes.length?`(()=>{
    const m=document.createElement('canvas');m.width=1920;m.height=410;
    const c=m.getContext('2d'),t=${t};
    const seg=t<4?[0,t,'01 WALK · CRIS']:t<10?[3,(t-4)*10/6,'04 MOTO 360° · CIWA']:t<14?[4,t-10,'05 AUTO · JOAN']:t<18?[12,t-13.5,'13 EMOCIÓN · CIWA']:[13,t-18,'14 CAP. 3 · VOZ REAL'];
    lab.render(seg[0],seg[1],true,'','v3');
    c.fillStyle='#132230';c.fillRect(0,0,m.width,m.height);
    c.drawImage(document.getElementById('legacy'),0,50,640,360);
    lab.render(seg[0],seg[1],true,'','v4');
    c.drawImage(document.getElementById('legacy'),640,50,640,360);
    c.drawImage(document.getElementById('art'),1280,50,640,360);
    c.fillStyle='#2a3f52';c.fillRect(639,50,2,360);c.fillRect(1279,50,2,360);
    c.font='bold 18px system-ui';
    c.fillStyle='#d4e6f1';c.fillText('A · M2 V3 (PRODUCCIÓN)',16,32);
    c.fillStyle='#d4e6f1';c.fillText('B · M2 V4 (ORGÁNICO)',656,32);
    c.fillStyle='#98f2d5';c.fillText('C · M2 LABORATORIO (IK + PIEL + ACTUACIÓN)',1296,32);
    c.fillStyle='#ffd98a';c.textAlign='right';c.fillText(seg[2]+'  ·  t='+seg[1].toFixed(2)+'s',1904,32);
    return m.toDataURL('image/jpeg',.94).split(',')[1]
  })()`:`(lab.render(${n},${t}),document.getElementById('art').toDataURL("image/jpeg",.94).split(',')[1])`),'base64');
  if(!video){
    const img=await evalJS(`(()=>{
      const sheet=document.createElement('canvas'); sheet.width=1280;sheet.height=900;
      const c=sheet.getContext('2d');
      for(const [i,[n,t]] of [[0,2.35],[1,1.2],[2,3.4],[3,0],[3,2.5],[3,5.0],[4,1.6],[5,2.4],[6,4.5],[7,4.5],[8,5.38],[9,4.15],[10,2.2],[11,4.2],[12,3.0],[12,6.8],[13,1.4],[13,4.8],[13,8.0],[2,6.8]].entries()){
        lab.render(n,t,false);
        c.drawImage(document.getElementById('art'),i%4*320,Math.floor(i/4)*180,320,180);
      }
      return sheet.toDataURL().split(',')[1];
    })()`);
    writeFileSync(out+'/contact.png',Buffer.from(img,'base64'));
  }else for(const [n,s] of [...scenes,{id:'comparison',duration:24}].entries()){
    if(filter.length&&!filter.includes(s.id))continue;
    const ff=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0',
      ...(s.id==='episode'?['-i',out+'/voz.wav','-c:a','aac','-shortest']:[]),
      ...(s.id==='impact'?['-i','assets/sfx-library/impact-sounds/impactSoft_heavy_002.ogg','-af','adelay=4000:all=1,apad','-shortest','-c:a','aac']:[]),
      ...(s.id==='comparison'?['-i',out+'/voz.wav','-af','atrim=0:6,adelay=18000:all=1,apad','-shortest','-c:a','aac']:[]),
      '-pix_fmt','yuv420p','-c:v',process.env.M2_CODEC||'libx264','-b:v','3200k','-movflags','+faststart',out+'/'+s.id+'.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true});
    const done=once(ff,'close');
    try{
      for(let f=0;f<Math.ceil(s.duration*fps);f++){
        if(!ff.stdin.write(await snap(n,f/fps)))await once(ff.stdin,'drain');
      }
    }finally{ff.stdin.end()}
    if((await done)[0])throw Error('ffmpeg '+s.id);
    console.log(s.id);
  }
  if(pageErrors.length)throw Error(pageErrors.join('\n'));
},{lab:true,webgl:true});
