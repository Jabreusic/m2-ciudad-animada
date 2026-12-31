
import {Vector3 as V,Quaternion} from '../../../vendor/three.module.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
const norm=w=>{const s=Object.values(w).reduce((a,b)=>a+b,0)||1;return Object.fromEntries(Object.entries(w).filter(([k,v])=>v>1e-7).map(([k,v])=>[k,v/s]));};
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
function frame(rest,origin,base,dir){const source=new V(0,-1,0).applyQuaternion(base),q=new Quaternion().setFromUnitVectors(source,dir.clone().normalize()).multiply(base);return {rest,origin,q};}
function mesh(name){return {name,vertices:[],triangles:[],seams:[],rims:[],add(v,w){this.vertices.push({rest:v,weights:norm(w)});return this.vertices.length-1;},quad(a,b,c,d){this.triangles.push([a,b,c],[a,c,d]);},bridge(a,b){if(a.length!==b.length)throw Error('unmatched seam');for(let i=0;i<a.length;i++)this.quad(a[i],a[(i+1)%a.length],b[(i+1)%a.length],b[i]);this.seams.push(a);}};}
const up=new V(0,1,0);
function baseFrames(solved){
 const {skel:s}=solved.actorRig,{pelvis,spineMid,collar,rootQuat,chestQuat,lumbarQuat,pelvisQuat}=solved.bones3D,H=s.legSpan,L=s.torsoLen;
 const pr=new V(0,H,0),lr=pr.clone().add(new V(0,L*.46,0)),cr=lr.clone().add(new V(0,L*.54,0)),F={pelvis:{rest:pr,origin:pelvis,q:pelvisQuat||rootQuat},lumbar:{rest:lr,origin:spineMid,q:lumbarQuat||rootQuat},chest:{rest:lr,origin:spineMid,q:chestQuat}};
 for(const [k,side] of [['left',-1],['right',1]]){
  const a=solved.arms[k],l=solved.legs[k],sh=lr.clone().add(new V(side*s.shoulderHalf*.94,L*.54*.72,0)),hp=pr.clone().add(new V(side*s.hipSpread,0,0));
  F['arm'+k]=frame(sh,a.shoulder,chestQuat,a.elbow.clone().sub(a.shoulder));
  F['forearm'+k]=frame(sh.clone().add(new V(0,-s.upperArmLen,0)),a.elbow,F['arm'+k].q,a.hand.clone().sub(a.elbow));
  F['thigh'+k]=frame(hp,l.hip,pelvisQuat||rootQuat,l.knee.clone().sub(l.hip));
  F['shin'+k]=frame(hp.clone().add(new V(0,-s.legSpan*.502,0)),l.knee,F['thigh'+k].q,l.ankle.clone().sub(l.knee));
 }
 return F;
}
function torsoWeights(v){if(v<.46){const f=smooth(v/.46);return {pelvis:1-f,lumbar:f};}const f=smooth((v-.46)/.54);return {lumbar:1-f,chest:f};}
function blendW(a,b,f){let r={...a};for(let k in r)r[k]*=1-f;for(let k in b)r[k]=(r[k]||0)+b[k]*f;return norm(r);}
function tee(s,F,longSleeve=false,outfit='polo',cartoon9=false){
 const isLongCoat=['doctor','coat','trench','cloak'].includes(outfit);
 const isDress=outfit==='dress', isGown=outfit==='gown';
 const isSleeveless=['tank','vest'].includes(outfit);
 const isCrop=outfit==='crop';
 const m=mesh((isLongCoat||isDress||isGown)?'coat':'shirt'),N=16,H=s.legSpan,L=s.torsoLen;
 const stations=isCrop?[.24,.36,.52,.66,.80,.92,1.02]:[0,.16,.39,.60,.77,.92,1.02],ring=[];
 const hemW=Math.max(s.waistHalf*1.02,s.bellyHalf*.88,s.hipSpread+s.thighW*.51);
 const widths=[hemW,Math.max(s.waistHalf,hemW*.97),s.bellyHalf*.92,Math.max(s.chestHalf,s.waistHalf)*.99,s.shoulderHalf*.98,s.shoulderHalf*.94,Math.max(s.neckWidth*1.12,s.shoulderHalf*.47)];
 // Per-cut ease profiles: retain the same welded armholes and bone weights.
 // Values describe added fabric room, not a change in the underlying actor.
 const ease=cartoon9?({polo:[1.015,1.025,1.035,1.04,1.02,1.015,.93],plainTee:[1.035,1.045,1.065,1.055,1.035,1.025,1],tee:[1.035,1.045,1.065,1.055,1.035,1.025,1],jersey:[1.06,1.045,1.055,1.08,1.05,1.025,1.02],shirt:[1.02,1.035,1.04,1.045,1.025,1.015,.94],jacket:[1.055,1.075,1.09,1.085,1.055,1.035,.98],hoodie:[1.075,1.11,1.125,1.10,1.055,1.03,1.03],sweater:[1.025,1.075,1.085,1.075,1.03,1.02,1.03],tank:[1,1.015,1.03,1.01,.97,.95,.98],crop:[1.025,1.035,1.03,1.035,1.02,1.015,.98]}[outfit]||[1,1,1,1,1,1,1]):[1,1,1,1,1,1,1];
 for(let i=0;i<widths.length;i++)widths[i]*=ease[i];
 for(let j=0;j<stations.length;j++){const t=stations[j],rr=[];for(let i=0;i<N;i++){
  const th=i*2*Math.PI/N,side=Math.sin(th),z=Math.cos(th),width=widths[j];
  const depthScale=(j===6?.48:j===0?(z<0?.83:.93):.88)*(j===6?1:Math.sqrt(ease[j]));
  const d=(z>0?s.profileChest:s.profileBack)*depthScale;
  let w=j===0?{pelvis:.90,lumbar:.10}:torsoWeights(clamp(t,0,1)),nearL=i>=11&&i<=13,nearR=i>=3&&i<=5;
  if(!isSleeveless&&j>=3&&j<=5&&(nearL||nearR)){const k=nearL?'left':'right',f=j===4?.34:.18;w=blendW(w,{['arm'+k]:1},f);}
  let vy=H+t*L-(j===0&&!isCrop?5.5:0),vx=side*width,vz=z*d;
  if(cartoon9&&j===6&&['plainTee','tee','polo','shirt','doctor','jersey','blouse','jacket','hoodie','sweater'].includes(outfit)){
   const structured=['polo','shirt','doctor','blouse','jacket'].includes(outfit);
   const front=Math.max(0,z),back=Math.max(0,-z);
   // Collar opening hugs the root of the neck in bind space. The front
   // neckline drops subtly relative to the nape; shoulders stay separate.
   const rx=Math.max(s.neckWidth*1.12,s.shoulderHalf*(structured?.38:.34));
   vx=side*rx;
   vz=z*Math.max(s.neckWidth*.79,(z>0?s.profileChest:s.profileBack)*.38);
   vy=H+L*(.997-.020*back-(structured?.064:.035)*Math.pow(front,1.65));
   if(outfit==='jersey')vy-=L*.032*Math.pow(front,4);
  }
  rr.push(m.add(new V(vx,vy,vz),w));
 }ring.push(rr);}
 let hemIds=ring[0];
 if(isLongCoat||isDress||isGown){
  const upperLen=s.legSpan*.502,lowerLen=s.legSpan*.500;
  const skirtSpecs=isGown
   ? [[upperLen*.28,1.08,.98,.68,0],[upperLen*.62,1.18,1.06,.42,0],[upperLen*.96,1.26,1.12,.22,.16],[upperLen+lowerLen*.44,1.34,1.16,.10,.45]]
   : isDress
     ? [[upperLen*.28,1.07,.98,.68,0],[upperLen*.58,1.15,1.04,.44,0],[upperLen*.88,1.22,1.08,.26,.08]]
     : [[upperLen*.26,1.05,.96,.68,0],[upperLen*.56,1.11,1.02,.44,0]];
  let prev=ring[0];
  for(const [dropY,wMul,dMul,pelW,shinW] of skirtSpecs){
   const rr=[];
   for(let i=0;i<N;i++){
    const th=i*2*Math.PI/N,side=Math.sin(th),z=Math.cos(th);
    const d=(z>0?s.profileChest:s.profileBack)*dMul;
    const rem=1-pelW, sAmt=clamp(Math.abs(side),0,1), sideShare=rem*(.22+.78*sAmt), oppShare=rem-sideShare;
    const thSide=sideShare*(1-shinW), shSide=sideShare*shinW, thOpp=oppShare*(1-shinW), shOpp=oppShare*shinW;
    const wObj=side<0
     ? {pelvis:pelW,thighleft:thSide,thighright:thOpp,shinleft:shSide,shinright:shOpp}
     : {pelvis:pelW,thighright:thSide,thighleft:thOpp,shinright:shSide,shinleft:shOpp};
    rr.push(m.add(new V(side*hemW*wMul,H-5.5-dropY,z*d),wObj));
   }
   m.bridge(rr,prev);prev=rr;
  }
  hemIds=prev;
 }
 m.rims.push({name:'hem',ids:hemIds},{name:'neck',ids:ring.at(-1)});
 for(let j=0;j<ring.length-1;j++)for(let i=0;i<N;i++){
  if(!isSleeveless&&j>=3&&j<5&&((i>=3&&i<5)||(i>=11&&i<13)))continue;
  const n=(i+1)%N;m.quad(ring[j][i],ring[j][n],ring[j+1][n],ring[j+1][i]);
 }
 if(!isSleeveless){
  const thick=cartoon9?({jacket:1.13,hoodie:1.17,sweater:1.09}[outfit]||1):1;
  const sleeveStops=longSleeve
   ? [[.18,1.02,{arm:.64,chest:.36}],[.44,.98,{arm:.92,chest:.08}],[.74,.93,{arm:.88,fore:.12}],[1.0,.88,{arm:.50,fore:.50}],[1.32,.83,{arm:.14,fore:.86}],[1.68,.76,{fore:1}],[1.92,.70,{fore:1}]]
   : [[.16,1.02,{arm:.64,chest:.36}],[.34,.98,{arm:.89,chest:.11}],[.50,.95,{arm:1}]];
  for(const [k,side,start] of [['left',-1,11],['right',1,3]]){
   const root=[ring[3][start],ring[3][start+1],ring[3][start+2],ring[4][start+2],ring[5][start+2],ring[5][start+1],ring[5][start],ring[4][start]],sh=F['arm'+k].rest;
   let old=root;for(const [t,rad,wt] of sleeveStops){
    const rr=[];
    const yOff=t<=1?-s.upperArmLen*t:-s.upperArmLen-s.lowerArmLen*(t-1);
    const wObj={};if(wt.chest)wObj.chest=wt.chest;if(wt.arm)wObj['arm'+k]=wt.arm;if(wt.fore)wObj['forearm'+k]=wt.fore;
    for(let i=0;i<8;i++){const th=(i-1)*Math.PI/4,rx=-side*Math.cos(th),rz=Math.sin(th),r=(t<=1?s.upperArmW:s.forearmW)*.53*rad*thick+1.4,v=sh.clone().add(new V(side*1.2+rx*r,yOff,rz*r*.92));rr.push(m.add(v,wObj));}m.bridge(old,rr);old=rr;
   }m.rims.push({name:'sleeve',ids:old});
  }
 }
 // Folded hood is an actual attached fabric panel behind the collar.
 // The top starts on the rear half of the neck ring; the sides and lower
 // tip follow chest and lumbar bones as the actor leans and turns.
 if(cartoon9&&outfit==='hoodie'){
  const back=ring[6].slice(5,12),rows=[back];
  for(const [height,width,depth] of [[.94,.53,1.00],[.80,.60,1.14],[.68,.44,1.09],[.59,.16,.96]]){
   const rr=[];for(let i=0;i<7;i++){
    const u=(i-3)/3,round=1-u*u;
    rr.push(m.add(new V(width*s.shoulderHalf*u,H+L*(height+.035*round),-s.profileBack*(depth+.10*round)),torsoWeights(height)));
   }rows.push(rr);
  }
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<6;i++)m.quad(rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i]);
 }
 return m;
}
function shorts(s,F){
 const m=mesh('shorts'),N=16,H=s.legSpan,rad=Math.max(s.waistHalf*.94,s.hipSpread+s.thighW*.49),depth=Math.max(s.profileBack,s.profileChest)*.86,top=[],low=[];
 // Smooth pelvis-to-thigh weight distribution across the hip crease (no sharp cliff at low->rr0!)
 const wAt=(x,z)=>{
  const t=clamp(Math.abs(x)/(rad*.66),0,1),front=z>0?.06:0;
  const sideW=(.34+front)*t, midW=.16*(1-t);
  return {pelvis:1-(sideW+2*midW),thighleft:(x<0?sideW:0)+midW,thighright:(x>0?sideW:0)+midW};
 };
 for(let i=0;i<N;i++){
  const th=i*2*Math.PI/N,x=Math.sin(th)*rad,z=Math.cos(th)*depth;
  top.push(m.add(new V(x,H+5,z),{pelvis:1}));
  // Raised hip-belt ring (H-10) gives healthy vertical triangle aspect ratio into crotch & upper thigh!
  low.push(m.add(new V(x*.96,H-10,z*.94),wAt(x,z)));
 }m.bridge(top,low);m.rims.push({name:'waist',ids:top});
 // Shared centreline crotch saddle: same 3 indexed vertices join both leg openings (preserves 131 verts / 224 tris / 40 rim edges!)
 const middle=[
  m.add(new V(0,H-14,-depth*.42),{pelvis:.54,thighleft:.23,thighright:.23}),
  m.add(new V(0,H-16,0),{pelvis:.50,thighleft:.25,thighright:.25}),
  m.add(new V(0,H-14,depth*.42),{pelvis:.54,thighleft:.23,thighright:.23})
 ];
 for(const [k,side] of [['left',-1],['right',1]]){
  const boundary=side>0?[...low.slice(0,9),...middle]:[...low.slice(8),low[0],...middle.slice().reverse()];
  const hp=F['thigh'+k].rest,N2=boundary.length;
  // Perimeter order follows pelvis ring, angles are sampled from same shared rest boundary.
  const angles=boundary.map(i=>{const v=m.vertices[i].rest;return Math.atan2(v.x-hp.x,v.z-hp.z);});
  let old=boundary;
  // Clean mid-thigh leg stations (ends at 0.74 above knee) with full hip-crease height (0.30) & progressive crotch/front weights!
  for(const [ringIdx,[t,rx,rz,wBase]] of [[.30,1.16,1.12,.68],[.49,1.02,.96,.94],[.67,.91,.87,1],[.74,.89,.85,1]].entries()){
   const rr=[];
   for(let i=0;i<N2;i++){
    const a=angles[i],sinA=Math.sin(a),cosA=Math.cos(a);
    const v=hp.clone().add(new V(sinA*s.thighW*.53*rx,-s.legSpan*.502*t,cosA*s.thighW*.51*rz));
    // Soften inner-crotch & front-crease thigh weight on the upper ring (ringIdx===0) to eliminate weight cliff against middle/low[0]!
    let w=wBase;
    if(ringIdx===0){
     const inner=clamp(-side*sinA,0,1);
     const frontCrease=clamp(cosA,0,1);
     w=clamp(wBase-0.14*inner-0.06*frontCrease,.48,.76);
    }
    rr.push(m.add(v,{['thigh'+k]:w,pelvis:1-w}));
   }
   m.bridge(old,rr);old=rr;
  }m.rims.push({name:'legHem',ids:old});
 }
 return m;
}
// Full-length trousers / joggers mesh bound to the exact same anatomical pelvis + thigh + shin skeleton!
// Smooth knee-zone weight blend + quaternion corrective rotation prevents knee rings, cracks, or collapse at 135° bend.
function trousers(s,F,isJoggers=false,cartoon9=false){
 const m=mesh('pants'),N=16,H=s.legSpan,rad=Math.max(s.waistHalf*.95,s.hipSpread+s.thighW*.50),depth=Math.min(Math.max(s.profileBack,s.profileChest)*.86,s.thighW*.82),top=[],low=[];
 const wAt=(x,z)=>{
  const t=clamp(Math.abs(x)/(rad*.66),0,1),front=z>0?.06:0;
  const sideW=(.34+front)*t, midW=.16*(1-t);
  return {pelvis:1-(sideW+2*midW),thighleft:(x<0?sideW:0)+midW,thighright:(x>0?sideW:0)+midW};
 };
 for(let i=0;i<N;i++){
  const th=i*2*Math.PI/N,x=Math.sin(th)*rad,z=Math.cos(th)*depth;
  top.push(m.add(new V(x,H+5,z),{pelvis:1}));
  low.push(m.add(new V(x*.96,H-8,z*.94),wAt(x,z)));
 }m.bridge(top,low);m.rims.push({name:'waist',ids:top});
 const middle=[
  m.add(new V(0,H-12.5,-depth*.42),{pelvis:.54,thighleft:.23,thighright:.23}),
  m.add(new V(0,H-14.5,0),{pelvis:.50,thighleft:.25,thighright:.25}),
  m.add(new V(0,H-12.5,depth*.42),{pelvis:.54,thighleft:.23,thighright:.23})
 ];
 const upperLen=s.legSpan*.502,lowerLen=s.legSpan*.500,extra=isJoggers?2.0:1.2;
 // Stations along thigh (t in 0..1) and shin (t in 1..2, stopping cleanly inside sneaker collar at t=1.96!)
 const legRings=[
  {t:.30,r:s.thighW*.53*1.14+extra,w:{thigh:.68,pelvis:.32},crotch:true},
  {t:.52,r:s.thighW*.51+extra,w:{thigh:.94,pelvis:.06}},
  {t:.74,r:lerp(s.thighW,s.calfW,.60)*.50+extra,w:{thigh:.76,shin:.24}},
  ...(cartoon9?[{t:.88,r:s.calfW*.52+extra*.94,w:{thigh:.78,shin:.22}},{t:.95,r:s.calfW*.515+extra*.92,w:{thigh:.60,shin:.40}}]:[]),
  {t:1.00,r:s.calfW*.51+extra*.9,w:{thigh:.50,shin:.50},knee:true},
  ...(cartoon9?[{t:1.05,r:s.calfW*.51+extra*.88,w:{thigh:.40,shin:.60}},{t:1.12,r:s.calfW*.50+extra*.85,w:{thigh:.20,shin:.80}}]:[]),
  {t:1.28,r:s.calfW*.50+extra*.8,w:{thigh:.24,shin:.76}},
  {t:1.58,r:s.calfW*.48+extra*.6,w:{shin:1}},
  {t:1.86,r:Math.max(7.2,s.calfW*(isJoggers?.39:.43)),w:{shin:1}},
  {t:1.96,r:Math.max(6.8,s.calfW*(isJoggers?.36:.41)),w:{shin:1}}
 ];
 for(const [k,side] of [['left',-1],['right',1]]){
  const boundary=side>0?[...low.slice(0,9),...middle]:[...low.slice(8),low[0],...middle.slice().reverse()];
  const hp=F['thigh'+k].rest,N2=boundary.length;
  const angles=boundary.map(i=>{const v=m.vertices[i].rest;return Math.atan2(v.x-hp.x,v.z-hp.z);});
  let old=boundary;
  for(const st of legRings){
   const rr=[];
   const yOff=st.t<=1?-upperLen*st.t:-upperLen-lowerLen*(st.t-1);
   for(let i=0;i<N2;i++){
    const a=angles[i],sinA=Math.sin(a),cosA=Math.cos(a);
    const v=hp.clone().add(new V(sinA*st.r,yOff,cosA*st.r*.95));
    let wObj={};
    if(st.crotch){
     const inner=clamp(-side*sinA,0,1),frontCrease=clamp(cosA,0,1);
     const wt=clamp(st.w.thigh-0.14*inner-0.06*frontCrease,.48,.76);
     wObj={['thigh'+k]:wt,pelvis:1-wt};
    }else if(st.knee){
     // Subtle back-of-knee weight softening prevents inner-knee crease pinch at 135° bend!
     const backKnee=clamp(-cosA,0,1);
     const wt=clamp(.50+.06*(cosA>0?1:-backKnee),.42,.58);
     wObj={['thigh'+k]:wt,['shin'+k]:1-wt};
    }else{
     if(st.w.pelvis)wObj.pelvis=st.w.pelvis;
     if(st.w.thigh)wObj['thigh'+k]=st.w.thigh;
     if(st.w.shin)wObj['shin'+k]=st.w.shin;
    }
    rr.push(m.add(v,wObj));
   }
   m.bridge(old,rr);old=rr;
  }
  m.rims.push({name:'legHem',ids:old});
 }
 return m;
}
// Continuous A-line flared skirt / longSkirt mesh bound smoothly across pelvis, thighs (and shins for longSkirt).
function skirtMesh(s,F,isLong=false){
 const m=mesh('skirt'),N=16,H=s.legSpan,rad=Math.max(s.waistHalf*.96,s.hipSpread+s.thighW*.50),depth=Math.max(s.profileBack,s.profileChest)*.88;
 const upperLen=s.legSpan*.502,lowerLen=s.legSpan*.500;
 const stops=isLong
  ? [[-5,1.00,.98,1,0],[upperLen*.22,1.08,1.02,.72,0],[upperLen*.54,1.16,1.06,.44,0],[upperLen*.88,1.22,1.10,.24,.18],[upperLen+lowerLen*.26,1.28,1.14,.12,.48],[upperLen+lowerLen*.58,1.33,1.18,.06,.72]]
  : [[-5,1.00,.98,1,0],[upperLen*.22,1.08,1.02,.72,0],[upperLen*.48,1.16,1.06,.46,0],[upperLen*.74,1.23,1.10,.28,0]];
 let prev=null;
 for(const [dropY,wMul,dMul,pelW,shinW] of stops){
  const rr=[];
  for(let i=0;i<N;i++){
   const th=i*2*Math.PI/N,side=Math.sin(th),z=Math.cos(th);
   const rem=1-pelW, sAmt=clamp(Math.abs(side),0,1), sideShare=rem*(.22+.78*sAmt), oppShare=rem-sideShare;
   const thSide=sideShare*(1-shinW), shSide=sideShare*shinW, thOpp=oppShare*(1-shinW), shOpp=oppShare*shinW;
   const wObj=pelW>=.999?{pelvis:1}:(side<0
    ? {pelvis:pelW,thighleft:thSide,thighright:thOpp,shinleft:shSide,shinright:shOpp}
    : {pelvis:pelW,thighright:thSide,thighleft:thOpp,shinright:shSide,shinleft:shOpp});
   rr.push(m.add(new V(side*rad*wMul,H-dropY,z*depth*dMul),wObj));
  }
  if(!prev)m.rims.push({name:'waist',ids:rr});
  else m.bridge(prev,rr);
  prev=rr;
 }
 m.rims.push({name:'hem',ids:prev});
 return m;
}
function skin(m,F){
 let maxWeightError=0,correctiveVertices=0;const points=m.vertices.map(v=>{const q=new V(),entries=Object.entries(v.weights),rp=new V(),wp=new V();let sum=0,ref=null,sx=0,sy=0,sz=0,sw=0,maxAngle=0;
 for(const [k,w] of entries){const f=F[k];sum+=w;if(!f)throw Error('unknown bone '+k);q.addScaledVector(v.rest.clone().sub(f.rest).applyQuaternion(f.q).add(f.origin),w);rp.addScaledVector(f.rest,w);wp.addScaledVector(f.origin,w);
 if(!ref)ref=f.q;const dot=ref.dot(f.q),sgn=dot<0?-1:1;maxAngle=Math.max(maxAngle,2*Math.acos(clamp(Math.abs(dot),0,1)));sx+=sgn*w*f.q.x;sy+=sgn*w*f.q.y;sz+=sgn*w*f.q.z;sw+=sgn*w*f.q.w;
 }
 // Volume-preserving quaternion-averaged corrective rotation around blended joint centre in folds.
 // Stronger on shorts/pants (.68) & sleeve armpits/elbows (.38) to prevent LBS candy-wrapper compression in bends.
 if(entries.length>1&&maxAngle>.20){
  const rot=new Quaternion(sx,sy,sz,sw).normalize(),rigid=v.rest.clone().sub(rp).applyQuaternion(rot).add(wp);
  const strength=m.name==='pants'?smooth((maxAngle-.18)/1.10)*.72:m.name==='shorts'?smooth((maxAngle-.20)/1.15)*.68:(m.name==='coat'||m.name==='skirt')?smooth((maxAngle-.20)/1.15)*.70:smooth((maxAngle-.28)/1.35)*.38;
  if(strength>1e-4){q.lerp(rigid,strength);correctiveVertices++;}
 }
 maxWeightError=Math.max(maxWeightError,Math.abs(sum-1));return q;});
 let minArea=Infinity,collapsed=0,maxAreaRatio=0,minAreaRatio=Infinity;for(const tri of m.triangles){const [a,b,c]=tri.map(i=>points[i]),[x,y,z]=tri.map(i=>m.vertices[i].rest),area=b.clone().sub(a).cross(c.clone().sub(a)).length()*.5,rest=y.clone().sub(x).cross(z.clone().sub(x)).length()*.5;minArea=Math.min(minArea,area);if(area<.05)collapsed++;if(rest>.05){maxAreaRatio=Math.max(maxAreaRatio,area/rest);minAreaRatio=Math.min(minAreaRatio,area/rest);}}
 return {...m,points,stats:{vertices:points.length,triangles:m.triangles.length,sharedSeams:m.seams.length,maxWeightError,minArea,collapsed,minAreaRatio,maxAreaRatio,correctiveVertices}};
}
export function buildSkinnedGarments(solved,opts={}){
 const F=baseFrames(solved),s=solved.actorRig.skel,spec=solved.actorRig.spec||{};
 const outfit=spec.outfit||'polo',bottom=spec.bottom||'pants';
 const isSleeveless=['tank','vest'].includes(outfit);
 const longSleeve=!!(opts.cartoon9&&spec.urban)||!isSleeveless&&!['tee','plainTee','polo','jersey','crop','tattered'].includes(outfit);
 const a=skin(tee(s,F,longSleeve,outfit,opts.cartoon9&&!spec.urban),F);
 const isShorts=bottom==='shorts';
 const isSkirt=bottom==='skirt'||bottom==='longSkirt';
 const b=skin(isShorts?shorts(s,F):isSkirt?skirtMesh(s,F,bottom==='longSkirt'):trousers(s,F,bottom==='joggers',opts.cartoon9===true),F);
 return {shirt:a,shorts:isShorts?b:null,skirt:isSkirt?b:null,pants:(!isShorts&&!isSkirt)?b:null,lower:b,longSleeve,isSleeveless,isShorts,isSkirt,stats:{shirt:a.stats,shorts:isShorts?b.stats:undefined,skirt:isSkirt?b.stats:undefined,pants:(!isShorts&&!isSkirt)?b.stats:undefined,lower:b.stats}};
}
function parse(col){if(col.startsWith('#'))return [1,3,5].map(i=>parseInt(col.slice(i,i+2),16));return (col.match(/[0-9.]+/g)||[70,100,130]).slice(0,3).map(Number);}
const light=new V(-.65,.55,.65).normalize();
function tint(col,f){const a=parse(col);return 'rgb('+a.map(x=>Math.round(clamp(x*f,0,255))).join(',')+')';}
export function renderSkinnedGarment(c,m,camera,col,ink,shadow){
 const pts=m.points.map(v=>camera.project(v)),normals=m.points.map(()=>new V());
 const faces=m.triangles.map((tri)=>{const [a,b,d]=tri.map(i=>m.points[i]),n=b.clone().sub(a).cross(d.clone().sub(a));
 // Facing-normal alignment is for stylized projection; shared vertex smoothing avoids
 // triangular ink and abrupt flat faceting near sleeve/hip deformation.
 if(n.z<0)n.negate();for(const i of tri)normals[i].add(n);const p=new Path2D(),[x,y,z]=tri.map(i=>pts[i]);p.moveTo(x.x,x.y);p.lineTo(y.x,y.y);p.lineTo(z.x,z.y);p.closePath();return {tri,p,z:(a.z+b.z+d.z)/3};}).sort((a,b)=>a.z-b.z);
 const shades=normals.map(n=>clamp(.94+.13*n.normalize().dot(light),.84,1.06));
 c.save();c.lineJoin='round';c.lineCap='round';c.strokeStyle=ink;c.lineWidth=3.6;for(const f of faces)c.stroke(f.p);
 for(const f of faces){const sorted=[...f.tri].sort((a,b)=>shades[a]-shades[b]),a=pts[sorted[0]],b=pts[sorted[2]],low=shades[sorted[0]],high=shades[sorted[2]];let k=tint(col,(low+high)*.5);
 if(Math.hypot(a.x-b.x,a.y-b.y)>1&&high-low>.02){const grad=c.createLinearGradient(a.x,a.y,b.x,b.y);grad.addColorStop(0,tint(col,low));grad.addColorStop(1,tint(col,high));k=grad;}
 c.fillStyle=k;c.strokeStyle=k;c.lineWidth=1.2;c.fill(f.p);c.stroke(f.p);}
 // Visible hem / neckline / sleeve boundary follows the same skinned vertices without internal crisscross seams.
 for(const rim of m.rims){
  if(rim.name==='waist')continue;
  const ids=rim.ids,len=ids.length;
  const center=ids.reduce((v,i)=>v.add(m.points[i]),new V()).divideScalar(len);
  const ringNormal=new V();
  for(let j=0;j<len;j++){const pa=m.points[ids[j]].clone().sub(center),pb=m.points[ids[(j+1)%len]].clone().sub(center);ringNormal.add(pa.cross(pb));}
  const ringAxisZ=ringNormal.lengthSq()>1e-6?Math.abs(ringNormal.normalize().z):0;
  // Avoid stamping a closed dark oval over the front of a head-on bent thigh or sleeve opening.
  if((rim.name==='legHem'||rim.name==='sleeve')&&ringAxisZ>.62)continue;
  c.strokeStyle=tint(col,.64);c.lineWidth=rim.name==='neck'?2.2:1.65;
  const zThresh=(rim.name==='sleeve'||rim.name==='legHem')?.22:.08;
  for(let j=0;j<len;j++){
   const a=ids[j],b=ids[(j+1)%len];
   const mid=m.points[a].clone().add(m.points[b]).multiplyScalar(.5).sub(center);
   const rLen=mid.length();
   if(rLen<1e-4||mid.z/rLen<zThresh)continue;
   c.beginPath();c.moveTo(pts[a].x,pts[a].y);c.lineTo(pts[b].x,pts[b].y);c.stroke();
  }
 }
 c.restore();
}
