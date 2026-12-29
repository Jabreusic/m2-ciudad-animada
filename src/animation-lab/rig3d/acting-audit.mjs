import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const cut='demos/animation-lab/cap03-acting-abc';
const distance=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));

export function audit(frames){
  assert.equal(frames.length,480);
  const maxima={},events={},voices={},blinks={},range={},ms=[[],[],[]];
  const interShot={cuts:0,maxWeightJump:0,maxHeadPitchJump:0,propContinuityOk:true,cutDetails:[]};
  const sample=(key,value,frame)=>{
    assert.ok(Number.isFinite(value),key+' '+frame);
    if(!maxima[key]||value>maxima[key].value)maxima[key]={value,frame};
  };
  let clearance=Infinity;
  frames.forEach(({frame,cue,actors,ms:times},i)=>{
    assert.equal(frame,i);
    assert.equal(actors.length,3);
    assert.equal(times.length,3);
    times.forEach((n,j)=>ms[j].push(n));
    const prev=frames[i-1];
    const isCut=prev&&prev.cue!==cue;
    if(isCut)interShot.cuts++;

    for(const a of actors){
      const prevActor=prev?prev.actors.find(b=>b.id===a.id):null;
      const old=prev?.cue===cue?prevActor:null;
      assert.equal(a.arms.length,2);assert.equal(a.legs.length,2);
      if(a.voice>.12&&a.viseme)voices[a.id]=(voices[a.id]||0)+1;
      if(a.blink>.82)blinks[a.id]=(blinks[a.id]||0)+1;
      (range[a.id]??=[]).push(a.hip[0]);
      if(a.between!=null)clearance=Math.min(clearance,a.between);

      // Inter-shot continuity validation (across camera cuts, not just intra-shot!)
      if(isCut&&prevActor){
        const wJump=Math.abs((a.hip?.[0]??0)-(prevActor.hip?.[0]??0));
        const pJump=a.head&&prevActor.head?Math.abs(a.head[1]-prevActor.head[1]):0;
        if(wJump>interShot.maxWeightJump)interShot.maxWeightJump=wJump;
        if(pJump>interShot.maxHeadPitchJump)interShot.maxHeadPitchJump=pJump;
        // Verify prop continuity across shot cuts (e.g., Alex must not drop plate abruptly at a cut before frame 368!)
        if(a.id==='alex'&&frame<368){
          const hadPlate=prevActor.contacts.some(p=>p.kind==='plate');
          const hasPlate=a.contacts.some(p=>p.kind==='plate');
          if(hadPlate!==hasPlate)interShot.propContinuityOk=false;
        }
        interShot.cutDetails.push({frame,fromCue:prev.cue,toCue:cue,actor:a.id,hipJump:+wJump.toFixed(2),pitchJump:+pJump.toFixed(3)});
      }

      for(const p of a.contacts){
        events[p.kind]=(events[p.kind]||0)+1;
        sample(p.kind,Math.abs(p.gap),i);
        sample('penetration',p.penetration,i);
        if(p.kind==='tap'){
          sample('depth',Math.abs(p.z-p.lift),i);
          if(p.lift===0)events.touch=(events.touch||0)+1;
        }
      }
      if(a.id==='alex')assert.equal(a.contacts.some(p=>p.kind==='plate'),frame<368);
      for(const type of ['arms','legs'])for(const chain of a[type]){
        sample('bone',Math.max(...chain.bones),i);
        sample('goal',chain.error,i);
        if(!old)continue;
        const last=old[type].find(x=>x.side===chain.side);
        for(const k of type==='legs'?['foot','knee']:['elbow','palm','wrist']){
          sample(k,distance(last[k],chain[k]),i);
        }
      }
    }
  });
  const perf=ms.map(v=>{
    v.sort((a,b)=>a-b);
    return {median:v[240],p95:v[455],mean:v.reduce((a,b)=>a+b,0)/v.length};
  });
  const travel=Object.fromEntries(Object.entries(range).map(([id,v])=>[id,Math.max(...v)-Math.min(...v)]));
  return {maxima,clearance,events,voices,blinks,travel,interShot,perf};
}

export function checkActing(stats){
  for(const [key,limit] of Object.entries({bone:.001,goal:.05,foot:.01,knee:4,elbow:6,wrist:12,palm:16,phone:.1,plate:.05,tap:.05,depth:.05,penetration:.05})){
    const {value,frame}=stats.maxima[key];
    assert.ok(value<limit,key+' '+value+' @ '+frame);
  }
  assert.ok(stats.clearance>1);
  assert.ok(stats.events.touch>=50&&stats.events.plate===368);
  for(const id of ['ciwa','joan','alex']){
    assert.ok(stats.travel[id]>5&&stats.blinks[id]>=5&&stats.voices[id]>=10,id);
  }
  // Inter-shot cut continuity checks
  if(stats.interShot){
    assert.equal(stats.interShot.cuts,6,'Expected 6 inter-shot cuts across 7 cues');
    assert.ok(stats.interShot.propContinuityOk,'Prop ownership must stay continuous across cuts');
    assert.ok(stats.interShot.maxWeightJump<4.5,'Hip weight shift jump across shot cut too large: '+stats.interShot.maxWeightJump);
    assert.ok(stats.interShot.maxHeadPitchJump<0.35,'Head pitch jump across shot cut too large: '+stats.interShot.maxHeadPitchJump);
  }
  assert.ok(stats.perf.every(p=>p.mean>0&&Number.isFinite(p.p95)));
  const c=stats.perf[2];
  assert.ok(c.median<1000/24 && c.p95<2000/24,'C exceeds the laboratory frame budget');
}

if(process.argv[1]?.endsWith('acting-audit.mjs')){
  const file=process.argv[2]||(cut+'.json');
  const stats=audit(JSON.parse(readFileSync(file)));
  console.log({...stats,interShot:{...stats.interShot,cutDetails:stats.interShot.cutDetails.length+' entries'}});
  checkActing(stats);
}
