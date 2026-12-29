import {withComparatorPage} from '../performance-engine/verify-browser.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='demos/animation-lab/';
await withComparatorPage(async ({evalJS,pageErrors})=>{
  const rows=await evalJS(`lab.scenes.map(({id,duration},i)=>{
    const start=performance.now(),frames=['gag','impact','hug','walk'].includes(id)?360:60;
    let last,maxStep=0,maxContact=0,maxDrift=0,minScale=1,maxScale=1,minGap=Infinity,minHeadDist=Infinity,maxHeadYaw=0;
    let voiceActive=0,voiceSilent=0;
    for(let f=0;f<=frames;f++){
      const r=lab.render(i,duration*f/frames);
      maxContact=Math.max(maxContact,...r.contacts);
      if(Number.isFinite(r.clearance))minGap=Math.min(minGap,r.clearance);
      if(r.heads.length>=2){
        const d=Math.hypot(r.heads[1][0]-r.heads[0][0],r.heads[1][1]-r.heads[0][1]);
        minHeadDist=Math.min(minHeadDist,d);
      }
      for(const h of r.heads)maxHeadYaw=Math.max(maxHeadYaw,Math.abs(h[2])*180/Math.PI);
      if(r.audioLevel!=null){
        if(r.audioLevel>=.055)voiceActive++;else voiceSilent++;
      }
      for(const [j,[x,y,ground]] of r.feet.entries()){
        const prev=last?.feet[j];
        if(prev && ground && prev[2] && Math.abs(y-487)<.05 && Math.abs(prev[1]-487)<.05)
          maxDrift=Math.max(maxDrift,Math.abs(x-prev[0]));
      }
      for(const [j,[x,y,scale]] of r.bounds.entries()){
        minScale=Math.min(minScale,scale);maxScale=Math.max(maxScale,scale);
        if(last)maxStep=Math.max(maxStep,Math.abs(y-last.bounds[j][1]));
      }
      last=r;
    }
    return {
      id,samples:frames+1,msPerFrame:(performance.now()-start)/(frames+1),maxContact,units:last.feet.length?'rig px':'m',
      ...(Number.isFinite(minGap)?{minGap}:{}),
      ...(last.feet.length?{maxDrift,maxStep,minScale,maxScale}:{}),
      ...(id==='hug'?{minHeadDist}:{}),
      ...(id==='look'?{maxHeadYawDeg:maxHeadYaw}:{}),
      ...(id==='episode'?{voiceActiveFrames:voiceActive,voiceSilentFrames:voiceSilent}:{})
    };
  })`);
  console.table(rows.map(r=>[r.id,r.msPerFrame.toFixed(1),r.maxContact.toFixed(3),r.minGap!=null?r.minGap.toFixed(3):r.maxDrift?.toFixed(2)]));
  writeFileSync(out+'metrics.json',JSON.stringify(rows,null,2));
  const sheet=await evalJS(`(()=>{
    const m=document.createElement('canvas');m.width=1920;m.height=1800;
    const g=m.getContext('2d');
    const picks=[[0,2.35,'01 Walk · Cris'],[3,2.5,'04 Motorcycle 360° · Ciwa'],[4,1.6,'05 Car · Joan'],[12,3.2,'13 Emotion · Ciwa'],[13,1.4,'14 Cap. 3 · Voz real']];
    for(const [row,[n,t,label]] of picks.entries()){
      lab.render(n,t,true,'','v3');
      g.drawImage(document.getElementById('legacy'),0,row*360,640,360);
      lab.render(n,t,true,'','v4');
      g.drawImage(document.getElementById('legacy'),640,row*360,640,360);
      g.drawImage(document.getElementById('art'),1280,row*360,640,360);
      for(const [col,tag] of ['A · V3 (Base)','B · V4 (Orgánico)','C · Laboratorio'].entries()){
        g.fillStyle='#142230e8';g.fillRect(col*640,row*360,340,28);
        g.fillStyle=col===2?'#98f2d5':'#eef4f8';g.font='bold 14px system-ui';
        g.fillText(tag+'  ·  '+label+'  ('+t+'s)',col*640+10,row*360+19);
      }
    }
    return m.toDataURL().split(',')[1]
  })()`);
  writeFileSync(out+'comparison.png',Buffer.from(sheet,'base64'));
  for(const i of [0,3,4,13]){
    assert.equal(await evalJS(`(()=>{lab.render(${i},1.25);const c=document.getElementById('art'),a=c.toDataURL();lab.render(${i},8);lab.render(${i},1.25);return a===c.toDataURL()})()`),true,'seek '+i);
  }
  assert.deepEqual(pageErrors,[]);
  assert.ok(rows[0].maxDrift<1,'walk foot slide');
  assert.ok(rows[3].minGap>0,'motorcycle solid clearance');
  assert.ok(rows[4].minGap>0,'car solid clearance');
  assert.ok(rows[6].minHeadDist>135,'hug head separation');
  assert.ok(rows[2].maxHeadYawDeg>140,'look back-of-head nuca turn');
  assert.ok(rows.every(r=>r.maxContact<1 && (r.maxDrift??0)<1));
  await evalJS(`(()=>{
    for(const f of ['bones','mesh','anchors','depth','collisions','limits'])lab.flags[f]=true;
    for(const i of [2,3,4])lab.render(i,2,true);
    document.getElementById('clean').click();
    lab.load(JSON.parse(document.getElementById('script').value));
    lab.render(1,2,true);
  })()`);
  assert.deepEqual(pageErrors,[]);
  assert.ok(rows[3].maxContact<1e-5 && rows[4].maxContact<1e-5);
},{lab:true,webgl:true});
