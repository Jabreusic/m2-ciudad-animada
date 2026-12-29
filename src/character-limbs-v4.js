// M2 Character Engine V4 (Phase 1) — Organic Continuous Bézier Limbs,
// Dynamic Joint Creases/Fabric Folds, and 2-Tone Cel-Shading Volume.
// Designed as an opt-in upgrade over V3 (`renderEngine === 'v4'`) so existing
// sitcom episodes and V3 renders remain 100% intact for A/B comparison.

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,u)=>a+(b-a)*u;

function segBasis(a,b,fallback=[0,1]){
 const dx=b[0]-a[0], dy=b[1]-a[1];
 const len=Math.hypot(dx,dy);
 if(len<1e-3){
  const u=fallback;
  return {u,n:[-u[1],u[0]],len:0};
 }
 const u=[dx/len,dy/len];
 return {u,n:[-u[1],u[0]],len};
}

function add(a,b,s=1){return [a[0]+b[0]*s,a[1]+b[1]*s];}
function mixPt(a,b,u){return [lerp(a[0],b[0],u),lerp(a[1],b[1],u)];}

// Compute quadratic Bezier control point so the curve passes through `midTarget` at t=0.5
function quadCtrlThrough(a,midTarget,b){
 return [2*midTarget[0]-.5*(a[0]+b[0]),2*midTarget[1]-.5*(a[1]+b[1])];
}

// Compute analytical limb geometry + bend angle + joint normals/crease anchor.
// Exported for deterministic unit testing and fabric/shading placement.
export function analyzeLimbGeometry(p0,p1,p2,radii,bias={}){
 const b1=segBasis(p0,p1,[0,1]);
 const b2=segBasis(p1,p2,b1.u);
 const dot=clamp(b1.u[0]*b2.u[0]+b1.u[1]*b2.u[1],-1,1);
 const cross=b1.u[0]*b2.u[1]-b1.u[1]*b2.u[0];
 const turnAngle=Math.acos(dot); // 0 = straight, PI/2 = 90deg bend, >1.8 = tight fold
 const bendRatio=clamp(turnAngle/Math.PI,0,1);
 const innerSign=Math.abs(cross)<.03?0:(cross>0?1:-1);

 // Unit bisector normal between segment 1 and segment 2
 let bx=b1.n[0]+b2.n[0], by=b1.n[1]+b2.n[1];
 const bLen=Math.hypot(bx,by);
 let nb;
 if(bLen<.12){
  // Extreme foldback fallback: bisect perpendicular to average direction
  const s=innerSign||1;
  nb=[-b1.u[0]*s,-b1.u[1]*s];
 }else{
  nb=[bx/bLen,by/bLen];
 }

 const {r0,rMid1,r1,rMid2,r2}=radii;
 const {mid1Plus=0,mid1Minus=0,mid2Plus=0,mid2Minus=0}=bias;
 const foldBack=turnAngle>2.05||b1.len<6||b2.len<6;

 // Joint anchor points for +1 and -1 sides
 const halfTurn=turnAngle*.5;
 const cosHalf=Math.max(.42,Math.cos(halfTurn));
 const outMiter=clamp(1/cosHalf,1.0,1.42);
 const pinch=lerp(1.0,.70,clamp(turnAngle/2.0,0,1));

 function sidePoints(s){
  const isInner=innerSign!==0&&s===innerSign&&turnAngle>.08;
  const a0=add(p0,b1.n,r0*s);
  const e2=add(p2,b2.n,r2*s);
  const m1Off=(rMid1+(s>0?mid1Plus:mid1Minus))*s;
  const m2Off=(rMid2+(s>0?mid2Plus:mid2Minus))*s;
  const mid1Pt=add(mixPt(p0,p1,.48),b1.n,m1Off);
  const mid2Pt=add(mixPt(p1,p2,.42),b2.n,m2Off);

  if(isInner){
   const jIn=add(p1,nb,r1*s*pinch*Math.min(1.06,1/Math.max(.62,cosHalf)));
   return {a0,j1:jIn,jCtrl:null,j2:jIn,e2,mid1Pt,mid2Pt,isInner:true};
  }
  const j1=add(p1,b1.n,r1*s);
  const j2=add(p1,b2.n,r1*s);
  const jCtrl=add(p1,nb,r1*s*outMiter);
  return {a0,j1,jCtrl,j2,e2,mid1Pt,mid2Pt,isInner:false};
 }

 const pos=sidePoints(1);
 const neg=sidePoints(-1);
 const creasePt=innerSign>0?pos.j1:innerSign<0?neg.j1:add(p1,nb,r1*.75);
 const outerPt=innerSign>0?neg.jCtrl:innerSign<0?pos.jCtrl:add(p1,nb,-r1);

 return {
  p0,p1,p2,b1,b2,nb,dot,cross,turnAngle,bendRatio,innerSign,foldBack,
  pos,neg,creasePt,outerPt,radii
 };
}

// Build a single continuous Path2D envelope for a non-foldback organic 2-segment limb.
export function buildContinuousLimbPath(geom){
 const {p0,p2,b1,b2,pos,neg,radii}=geom;
 const {r0,r2}=radii;
 const c1Pos=quadCtrlThrough(pos.a0,pos.mid1Pt,pos.j1);
 const c2Pos=quadCtrlThrough(pos.j2,pos.mid2Pt,pos.e2);
 const c2Neg=quadCtrlThrough(neg.e2,neg.mid2Pt,neg.j2);
 const c1Neg=quadCtrlThrough(neg.j1,neg.mid1Pt,neg.a0);

 const rootCap=add(p0,b1.u,-r0*.82);
 const endCap=add(p2,b2.u,r2*.48);

 const p=new Path2D();
 p.moveTo(pos.a0[0],pos.a0[1]);
 p.quadraticCurveTo(c1Pos[0],c1Pos[1],pos.j1[0],pos.j1[1]);
 if(pos.jCtrl){
  p.quadraticCurveTo(pos.jCtrl[0],pos.jCtrl[1],pos.j2[0],pos.j2[1]);
 }
 p.quadraticCurveTo(c2Pos[0],c2Pos[1],pos.e2[0],pos.e2[1]);
 p.quadraticCurveTo(endCap[0],endCap[1],neg.e2[0],neg.e2[1]);
 p.quadraticCurveTo(c2Neg[0],c2Neg[1],neg.j2[0],neg.j2[1]);
 if(neg.jCtrl){
  p.quadraticCurveTo(neg.jCtrl[0],neg.jCtrl[1],neg.j1[0],neg.j1[1]);
 }
 p.quadraticCurveTo(c1Neg[0],c1Neg[1],neg.a0[0],neg.a0[1]);
 p.quadraticCurveTo(rootCap[0],rootCap[1],pos.a0[0],pos.a0[1]);
 p.closePath();
 return p;
}

// Build a single tapered organic capsule (used for extreme hairpin foldback, short sleeves, shorts, cuffs).
export function buildTaperedSegmentPath(a,b,rA,rMid,rB,opts={}){
 const {capA=.75,capB=.65,bulgePlus=0,bulgeMinus=0}=opts;
 const basis=segBasis(a,b,[0,1]);
 const {u,n}=basis;
 const aP=add(a,n,rA), aN=add(a,n,-rA);
 const bP=add(b,n,rB), bN=add(b,n,-rB);
 const mP=add(mixPt(a,b,.46),n,rMid+bulgePlus);
 const mN=add(mixPt(a,b,.46),n,-(rMid+bulgeMinus));
 const cP=quadCtrlThrough(aP,mP,bP);
 const cN=quadCtrlThrough(bN,mN,aN);
 const capAPt=add(a,u,-rA*capA);
 const capBPt=add(b,u,rB*capB);

 const p=new Path2D();
 p.moveTo(aP[0],aP[1]);
 p.quadraticCurveTo(cP[0],cP[1],bP[0],bP[1]);
 p.quadraticCurveTo(capBPt[0],capBPt[1],bN[0],bN[1]);
 p.quadraticCurveTo(cN[0],cN[1],aN[0],aN[1]);
 p.quadraticCurveTo(capAPt[0],capAPt[1],aP[0],aP[1]);
 p.closePath();
 return p;
}

// Build a shaped fabric band/hem between tStart and tEnd along a segment (for short sleeves, shorts, cuffs).
function buildSegmentSleevePath(a,b,tStart,tEnd,rStart,rEnd,opts={}){
 const {capStart=.65,hemCurve=4.5,flareEnd=0}=opts;
 const basis=segBasis(a,b,[0,1]);
 const {u,n}=basis;
 const pA=mixPt(a,b,tStart);
 const pB=mixPt(a,b,tEnd);
 const rB=rEnd+flareEnd;
 const aP=add(pA,n,rStart), aN=add(pA,n,-rStart);
 const bP=add(pB,n,rB), bN=add(pB,n,-rB);
 const capA=add(pA,u,-rStart*capStart);
 const hemCtrl=add(pB,u,hemCurve);

 const p=new Path2D();
 p.moveTo(aP[0],aP[1]);
 p.lineTo(bP[0],bP[1]);
 p.quadraticCurveTo(hemCtrl[0],hemCtrl[1],bN[0],bN[1]);
 p.lineTo(aN[0],aN[1]);
 if(tStart<=.02){
  p.quadraticCurveTo(capA[0],capA[1],aP[0],aP[1]);
 }else{
  const topCtrl=add(pA,u,-hemCurve*.45);
  p.quadraticCurveTo(topCtrl[0],topCtrl[1],aP[0],aP[1]);
 }
 p.closePath();
 return p;
}

// Paint a limb path with crisp 2-tone cartoon cel-shading + subtle rim highlight + unified ink outline.
function paintCelShadedLimb(c,limbPath,geom,fill,shadowCol,hiCol,ink,outlineW,opts={}){
 const {silMode=false,silCol='#121826',isFar=false,lightX=-1}=opts;
 if(silMode){
  c.fillStyle=silCol;c.fill(limbPath);
  c.strokeStyle=silCol;c.lineWidth=outlineW;c.stroke(limbPath);
  return;
 }
 c.fillStyle=fill;
 c.fill(limbPath);

 // Clipped directional 2-tone cel-shading along the limb spine
 c.save();
 c.clip(limbPath);
 const {p0,p1,p2,b1,b2,radii}=geom;
 const avgR=(radii.r0+radii.r1+radii.r2)/3;
 // Choose shaded side consistently away from upper-left key light
 const shadeDir1=(b1.n[0]*lightX+b1.n[1]*-.35)>0?-1:1;
 const shadeDir2=(b2.n[0]*lightX+b2.n[1]*-.35)>0?-1:1;

 // Core shadow ribbon along far/underside edge
 c.strokeStyle=shadowCol;
 c.lineCap='round';
 c.lineJoin='round';
 c.globalAlpha=isFar?.34:.28;
 c.lineWidth=Math.max(4,avgR*.92);
 const s0=add(p0,b1.n,radii.r0*.74*shadeDir1);
 const s1=add(p1,b1.n,radii.r1*.70*shadeDir1);
 const s2=add(p2,b2.n,radii.r2*.74*shadeDir2);
 c.beginPath();
 c.moveTo(s0[0],s0[1]);
 c.quadraticCurveTo(s1[0],s1[1],s2[0],s2[1]);
 c.stroke();

 // Subtle key-light rim highlight on lit edge (foreground limbs only)
 if(!isFar&&hiCol){
  c.strokeStyle=hiCol;
  c.globalAlpha=.20;
  c.lineWidth=Math.max(2.5,avgR*.34);
  const h0=add(p0,b1.n,-radii.r0*.64*shadeDir1);
  const h1=add(p1,b1.n,-radii.r1*.60*shadeDir1);
  const h2=add(p2,b2.n,-radii.r2*.64*shadeDir2);
  c.beginPath();
  c.moveTo(h0[0],h0[1]);
  c.quadraticCurveTo(h1[0],h1[1],h2[0],h2[1]);
  c.stroke();
 }
 c.restore();

 // Crisp unified outer ink outline
 c.strokeStyle=ink;
 c.lineWidth=outlineW;
 c.lineJoin='round';
 c.lineCap='round';
 c.stroke(limbPath);
}

// Draw organic inner joint crease + dynamic fabric fold lines when elbow or knee bends.
function drawJointCreaseAndFolds(c,geom,ink,foldCol,isClothed,isFar){
 if(geom.innerSign===0||geom.turnAngle<.28)return;
 const intensity=clamp((geom.turnAngle-.28)/1.15,0,1);
 const {p1,nb,b1,b2,innerSign,creasePt,radii}=geom;
 const r=radii.r1;

 c.save();
 c.lineCap='round';
 // Inner anatomical overlap crease (starts at concave pinch and curves slightly into the joint)
 const inwardDir=[-nb[0]*innerSign,-nb[1]*innerSign];
 const creaseLen=r*(.32+intensity*.54);
 const cEnd=add(creasePt,inwardDir,creaseLen);
 const cCtrl=add(mixPt(creasePt,cEnd,.55),b2.u,r*.14*intensity);

 c.strokeStyle=ink;
 c.globalAlpha=.55+intensity*.40;
 c.lineWidth=lerp(2.0,3.4,intensity);
 c.beginPath();
 c.moveTo(creasePt[0],creasePt[1]);
 c.quadraticCurveTo(cCtrl[0],cCtrl[1],cEnd[0],cEnd[1]);
 c.stroke();

 // Dynamic fabric tension folds radiating from the inner crease on clothed limbs
 if(isClothed&&intensity>.18){
  c.strokeStyle=foldCol;
  c.globalAlpha=(isFar?.45:.68)*intensity;
  c.lineWidth=lerp(1.8,2.8,intensity);
  const f1Start=add(creasePt,b1.u,-r*.28);
  const f1End=add(p1,b1.u,-r*.58);
  const f1Mid=add(mixPt(f1Start,f1End,.5),inwardDir,r*.16);
  c.beginPath();
  c.moveTo(f1Start[0],f1Start[1]);
  c.quadraticCurveTo(f1Mid[0],f1Mid[1],f1End[0],f1End[1]);
  c.stroke();

  if(intensity>.46){
   const f2Start=add(creasePt,b2.u,r*.24);
   const f2End=add(p1,b2.u,r*.52);
   const f2Mid=add(mixPt(f2Start,f2End,.5),inwardDir,r*.12);
   c.beginPath();
   c.moveTo(f2Start[0],f2Start[1]);
   c.quadraticCurveTo(f2Mid[0],f2Mid[1],f2End[0],f2End[1]);
   c.stroke();
  }
 }
 c.restore();
}

// --- PUBLIC V4 ORGANIC ARM ---
export function drawOrganicArmV4(c,params){
 const {
  shoulder,elbow,hand,side,isFar,skel,
  col,shoulderSleeveCol,cuffCol,shadowCol,hiCol,sleeveShadowCol,
  ink,silMode,silCol='#121826',
  shortSleeve=false,sleeveless=false,hasLongCuff=false,
  seamBlend=false,jointRoot=null
 }=params;

 const muscle=skel.anatomy?.muscle||0;
 const weight=skel.anatomy?.weight||1;
 const isClothed=!shortSleeve&&!sleeveless;

 // Anatomical half-widths (tapered wrist, subtly fuller deltoid/bicep)
 const baseUp=skel.upperArmW*.5;
 const baseFore=skel.forearmW*.5;
 const radii={
  r0:baseUp*(1.06+muscle*.10),
  rMid1:baseUp*(1.02+muscle*.14+(weight>1.3?.06:0)),
  r1:baseFore*.98,
  rMid2:baseFore*(.92+muscle*.06),
  r2:Math.max(5.5,baseFore*.66) // Real tapered wrist!
 };
 const geom=analyzeLimbGeometry(shoulder,elbow,hand,radii,{
  mid1Plus:muscle*1.6,
  mid1Minus:muscle*.9
 });

 if(geom.foldBack){
  // Tight foldback (flex, crossed, facepalm): two organically tapered segments with clean overlap
  const upPath=buildTaperedSegmentPath(shoulder,elbow,radii.r0,radii.rMid1,radii.r1,{capA:.78,capB:.78});
  const forePath=buildTaperedSegmentPath(elbow,hand,radii.r1*.98,radii.rMid2,radii.r2,{capA:.72,capB:.52});
  paintCelShadedLimb(c,upPath,geom,col,shadowCol,hiCol,ink,4.6,{silMode,silCol,isFar});
  if(!silMode&&shortSleeve){
   const slPath=buildSegmentSleevePath(shoulder,elbow,0,.52,radii.r0+2.8,radii.rMid1+2.6,{hemCurve:4.2});
   paintCelShadedLimb(c,slPath,geom,shoulderSleeveCol,sleeveShadowCol||shadowCol,hiCol,ink,4.2,{silMode,silCol,isFar});
  }
  paintCelShadedLimb(c,forePath,geom,col,shadowCol,hiCol,ink,4.4,{silMode,silCol,isFar});
 }else{
  const limbPath=buildContinuousLimbPath(geom);
  paintCelShadedLimb(c,limbPath,geom,col,shadowCol,hiCol,ink,4.6,{silMode,silCol,isFar});
  if(!silMode){
   drawJointCreaseAndFolds(c,geom,ink,shadowCol,isClothed,isFar);
  }
  // Fitted short sleeve over bare upper arm with underside skin cast shadow
  if(!silMode&&shortSleeve){
   const slEndT=.50;
   const b1=geom.b1;
   const hemCenter=mixPt(shoulder,elbow,slEndT);
   const rHem=lerp(radii.r0,radii.r1,slEndT);
   // Subtle cast shadow onto bare bicep right under sleeve opening
   c.save();
   c.clip(limbPath);
   c.strokeStyle='rgba(26,20,42,.26)';
   c.lineWidth=7;
   c.lineCap='round';
   const shL=add(add(hemCenter,b1.u,3.5),b1.n,rHem+4);
   const shR=add(add(hemCenter,b1.u,3.5),b1.n,-(rHem+4));
   c.beginPath();c.moveTo(shL[0],shL[1]);c.lineTo(shR[0],shR[1]);c.stroke();
   c.restore();

   if(jointRoot&&!isFar){const a=attachedSleeve(shoulder,elbow,jointRoot,radii.r0+2.8,rHem+2.8,slEndT);paintCelShadedLimb(c,a.p,geom,shoulderSleeveCol,sleeveShadowCol||shadowCol,hiCol,ink,.05,{silMode,silCol,isFar});c.strokeStyle=ink;c.lineWidth=3.8;c.stroke(a.outline);}
   else{const slPath=buildSegmentSleevePath(shoulder,elbow,0,slEndT,radii.r0+2.8,rHem+2.8,{capStart:.74,hemCurve:4.5});paintCelShadedLimb(c,slPath,geom,shoulderSleeveCol,sleeveShadowCol||shadowCol,hiCol,ink,4.3,{silMode,silCol,isFar});}
  }
 }

 // Contoured wrist cuff for long-sleeve garments
 if(!silMode&&hasLongCuff){
  const cuffPath=buildSegmentSleevePath(elbow,hand,.76,1.0,lerp(radii.rMid2,radii.r2,.55)+1.6,radii.r2+1.2,{capStart:0,hemCurve:3.2});
  c.fillStyle=cuffCol;c.fill(cuffPath);
  c.strokeStyle=ink;c.lineWidth=3.6;c.lineJoin='round';c.stroke(cuffPath);
 }

 // Soft shoulder cap blend into torso for matching near sleeves (hides "pinned-on tube" seam)
 if(!silMode&&seamBlend&&!isFar){
  c.save();
  const capR=radii.r0*.76;
  c.fillStyle=shortSleeve?shoulderSleeveCol:col;
  c.beginPath();
  c.ellipse(shoulder[0]-side*2,shoulder[1]+1,capR*.92,capR*.85,0,0,Math.PI*2);
  c.fill();
  c.restore();
 }

 return geom;
}

// Joined lower garment. The waist/thigh junction is computed from weighted
// current joint positions, not a fixed ellipse or cap at the hip.
export function joinedYoke(waist,hips, knees,radii){
 const center=mixPt(hips[0],hips[1],.5);
 const pts=[...waist];
 for(let i=0;i<2;i++){
  const f=segBasis(hips[i],knees[i]),mid=mixPt(hips[i],knees[i],.19);
  const root=mixPt(center,hips[i],.84),rad=radii[i];
  pts.push(add(root,f.n,rad),add(root,f.n,-rad),add(mid,f.n,rad*.91),add(mid,f.n,-rad*.91));
 }
 const order=[...pts].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 const h=[];for(const q of order){while(h.length>1&&cross(h.at(-2),h.at(-1),q)<=0)h.pop();h.push(q);}const n=h.length;for(let j=order.length-2;j>=0;j--){const q=order[j];while(h.length>n&&cross(h.at(-2),h.at(-1),q)<=0)h.pop();h.push(q);}h.pop();
 return h;
}
function contourFromHull(v){
 const p=new Path2D();if(v.length<3)return p;
 const m=(a,b)=>mixPt(a,b,.5);let first=m(v.at(-1),v[0]);p.moveTo(...first);
 for(let i=0;i<v.length;i++){const q=v[i],mid=m(q,v[(i+1)%v.length]);p.quadraticCurveTo(...q,...mid);}p.closePath();return p;
}
export function drawJoinedLowerGarment(c,{legs,waist,skel,bottom,pants,pantsFar,skin,skinFar,ink,shade,hiCol,wardrobe=false}){
 const short=bottom==='shorts',muscle=skel.anatomy?.muscle||0,weight=skel.anatomy?.weight||1,up=skel.thighW*.5,calf=skel.calfW*.5,extra=short?0:bottom==='joggers'?2.7:1.6;
 const pieces=legs.map((q)=>{
  const radii={r0:up*(1.08+(weight>1.3?.06:0))+extra,rMid1:up*(1.02+muscle*.06)+extra,r1:calf*.98+extra*.85,rMid2:calf*(.94+muscle*.10)+extra*.75,r2:Math.max(6.2,calf*(short?.60:.74))};
  const geom=analyzeLimbGeometry(q.hip,q.knee,q.foot,radii,{});let path=new Path2D();
  if(geom.foldBack){path.addPath(buildTaperedSegmentPath(q.hip,q.knee,radii.r0,radii.rMid1,radii.r1));path.addPath(buildTaperedSegmentPath(q.knee,q.foot,radii.r1*.96,radii.rMid2,radii.r2));}else path=buildContinuousLimbPath(geom);
  const garment=short?buildSegmentSleevePath(q.hip,q.knee,0,.76,radii.r0+3,lerp(radii.r0,radii.r1,.76)+3.4,{capStart:.68,hemCurve:4.8}):path;
  return {...q,geom,path,garment,r:radii.r0+(short?3:0)};
 });
 const hull=joinedYoke(waist,legs.map(q=>q.hip),legs.map(q=>q.knee),pieces.map(q=>q.r));
 const yoke=contourFromHull(hull),order=[...pieces].sort((a,b)=>a.z-b.z);
 if(short)for(const q of order)paintCelShadedLimb(c,q.path,q.geom,q.isFar?skinFar:skin,shade,hiCol,ink,4.3,{isFar:q.isFar});
 // First the ink of every region; then all fills. Internal overlap/cap ink is
 // removed without erasing the real cloth boundary or the lower-leg silhouette.
 c.save();c.lineJoin='round';c.lineCap='round';c.strokeStyle=ink;c.lineWidth=4.4;
 c.stroke(yoke);for(const q of order)c.stroke(q.garment);
 c.fillStyle=pants;c.fill(yoke);
 for(const q of order){
  c.fillStyle=q.isFar?pantsFar:pants;c.fill(q.garment);
  c.save();c.clip(q.garment);const g=q.geom,r=g.radii;
  const b0=add(mixPt(g.p0,g.p1,.23),g.b1.n,r.r0*.61),b1=add(g.p1,g.b1.n,r.r1*.64),b2=add(g.p2,g.b2.n,r.r2*.62);
  c.strokeStyle=pantsFar;c.globalAlpha=.38;c.lineWidth=Math.max(3,r.r1*.62);c.beginPath();c.moveTo(...b0);c.quadraticCurveTo(...b1,...b2);c.stroke();c.restore();
  if(wardrobe){
   // Broad cel volume sampled along thigh/knee/calf, shaped by actual bend;
   // use closed tapered ribbons, not a constant-width decorative stripe.
   c.save();c.clip(q.garment);
   const side=(g.b1.n[0]<0?-1:1),h0=add(mixPt(g.p0,g.p1,.17),g.b1.n,r.r0*.42*side),h1=add(g.p1,g.nb,r.r1*.45*side),h2=add(mixPt(g.p1,g.p2,.78),g.b2.n,r.r2*.53*side);
   const t0=add(h0,g.b1.n,-side*r.r0*.66),t1=add(h1,g.nb,-side*r.r1*.45),t2=add(h2,g.b2.n,-side*r.r2*.44);
   const v=new Path2D();v.moveTo(...h0);v.quadraticCurveTo(...h1,...h2);v.quadraticCurveTo(...t2,...t1);v.quadraticCurveTo(...t0,...h0);v.closePath();c.fillStyle=hiCol;c.globalAlpha=q.isFar?.065:.125;c.fill(v);
   const s0=add(mixPt(g.p0,g.p1,.12),g.b1.n,-r.r0*.92*side),s1=add(g.p1,g.nb,-r.r1*.78*side),s2=add(g.p2,g.b2.n,-r.r2*.78*side);
   const sh0=add(s0,g.b1.n,r.r0*.60*side),sh1=add(s1,g.nb,r.r1*.52*side),sh2=add(s2,g.b2.n,r.r2*.34*side);
   const w=new Path2D();w.moveTo(...s0);w.quadraticCurveTo(...s1,...s2);w.quadraticCurveTo(...sh2,...sh1);w.quadraticCurveTo(...sh0,...s0);w.closePath();c.fillStyle=ink;c.globalAlpha=.23;c.fill(w);
   if(short){
     // Hem band follows thigh direction and folds; clipped to fabric so never floats.
     const b=segBasis(g.p0,g.p1),h=mixPt(g.p0,g.p1,.72),rh=lerp(r.r0,r.r1,.72)+3.4;
     c.globalAlpha=.36;c.fillStyle=ink;const p=new Path2D();p.moveTo(...add(h,b.n,rh));p.quadraticCurveTo(...add(h,b.u,4),...add(h,b.n,-rh));p.lineTo(...add(add(h,b.u,7),b.n,-rh));p.quadraticCurveTo(...add(h,b.u,11),...add(add(h,b.u,7),b.n,rh));p.closePath();c.fill(p);
   }
   c.restore();
 }
 if(!short)drawJointCreaseAndFolds(c,g,ink,pantsFar,true,q.isFar);
 }
 // The shared yoke remains one material, ownership is independent of leg order.
 c.fillStyle=pants;c.fill(yoke);c.restore();
 return {hull,areas:pieces.map(q=>q.geom.radii.r0),junctionVertices:hull.length};
}
function attachedSleeve(shoulder,elbow,anchor,r0,r1,until=.5){
 const basis=segBasis(shoulder,elbow,[0,1]),hem=mixPt(shoulder,elbow,until);
 const joint=mixPt(shoulder,anchor,.45),root=mixPt(shoulder,anchor,.80);
 const a=add(root,basis.n,r0*.72),b=add(shoulder,basis.n,r0),d=add(hem,basis.n,r1);
 const e=add(hem,basis.n,-r1),f=add(shoulder,basis.n,-r0),g=add(root,basis.n,-r0*.72);
 const p=new Path2D(),outline=new Path2D();
 for(const z of [p,outline]){z.moveTo(...a);z.quadraticCurveTo(...add(joint,basis.n,r0),...b);z.quadraticCurveTo(...add(mixPt(shoulder,hem,.52),basis.n,(r0+r1)*.5),...d);z.quadraticCurveTo(...add(hem,basis.u,4.5),...e);z.quadraticCurveTo(...add(mixPt(shoulder,hem,.52),basis.n,-(r0+r1)*.5),...f);z.quadraticCurveTo(...add(joint,basis.n,-r0),...g);}
 p.lineTo(...a);p.closePath();return {p,outline};
}
// --- PUBLIC V4 ORGANIC LEG ---
export function drawOrganicLegV4(c,params){
 const {
  hip,knee,foot,side,isFar,isProfile,yaw,skel,
  upperCol,lowerCol,pantsCol,pantsHi,pantsDark,skinShadowCol,pantsShadowCol,
  ink,silMode,silCol='#121826',
  bareUpper=false,bareLower=false,bottom='pants'
 }=params;

 const muscle=skel.anatomy?.muscle||0;
 const weight=skel.anatomy?.weight||1;
 const isPants=!bareUpper&&!bareLower;
 const isShorts=!bareUpper&&bareLower;

 // Anatomical half-widths: fuller thigh, gentle knee, organic calf curve, tapered ankle
 const baseThigh=skel.thighW*.5;
 const baseCalf=skel.calfW*.5;
 const trouserExtra=isPants?1.8:0;
 const radii={
  r0:baseThigh*(1.08+(weight>1.3?.06:0))+trouserExtra,
  rMid1:baseThigh*(1.02+muscle*.06)+trouserExtra,
  r1:baseCalf*(.98)+trouserExtra*.85,
  rMid2:baseCalf*(.94+muscle*.10)+trouserExtra*.75,
  r2:Math.max(6.2,baseCalf*(isPants?.74:.60)) // Slimmer ankle!
 };

 // Subtle calf fullness toward the back of the lower leg when in profile/3-4
 const calfBackSign=(isProfile||yaw>.2)?-1:0;
 const geom=analyzeLimbGeometry(hip,knee,foot,radii,{
  mid2Plus:calfBackSign>0?1.8+muscle*2.2:0,
  mid2Minus:calfBackSign<0?1.8+muscle*2.2:0
 });

 const baseFill=isShorts?lowerCol:upperCol;
 const baseShadow=isShorts?skinShadowCol:(bareUpper?skinShadowCol:pantsShadowCol);
 const baseHi=(!bareUpper&&!isShorts)?(bottom==='joggers'?'#fff4db':pantsHi):'rgba(255,248,232,.4)';

 if(geom.foldBack){
  const upPath=buildTaperedSegmentPath(hip,knee,radii.r0,radii.rMid1,radii.r1,{capA:.72,capB:.78});
  const lowPath=buildTaperedSegmentPath(knee,foot,radii.r1*.96,radii.rMid2,radii.r2,{capA:.72,capB:.46});
  paintCelShadedLimb(c,upPath,geom,upperCol,bareUpper?skinShadowCol:pantsShadowCol,baseHi,ink,4.8,{silMode,silCol,isFar});
  paintCelShadedLimb(c,lowPath,geom,lowerCol,bareLower?skinShadowCol:pantsShadowCol,baseHi,ink,4.6,{silMode,silCol,isFar});
 }else{
  const limbPath=buildContinuousLimbPath(geom);
  paintCelShadedLimb(c,limbPath,geom,baseFill,baseShadow,baseHi,ink,4.8,{silMode,silCol,isFar});
  // Crisp trouser stripe / jogger highlight clipped cleanly inside the leg silhouette
  if(!silMode&&isPants&&!isFar&&bottom==='joggers'){
   const stripeA=add(mixPt(hip,knee,.14),geom.b1.n,-radii.rMid1*.42);
   const stripeB=add(mixPt(hip,knee,.86),geom.b1.n,-radii.r1*.38);
   c.save();
   c.clip(limbPath);
   c.strokeStyle='#fff4db';
   c.lineWidth=4.2;
   c.lineCap='round';
   c.beginPath();c.moveTo(stripeA[0],stripeA[1]);c.lineTo(stripeB[0],stripeB[1]);c.stroke();
   c.restore();
  }
  if(!silMode){
   drawJointCreaseAndFolds(c,geom,ink,baseShadow,isPants,isFar);
  }
  // Shorts hem wrapping organically over the thigh with cast shadow on skin
  if(!silMode&&isShorts){
   const shEnd=.76;
   const b1=geom.b1;
   const hemCenter=mixPt(hip,knee,shEnd);
   const rHem=lerp(radii.r0,radii.r1,shEnd);
   c.save();
   c.clip(limbPath);
   c.strokeStyle='rgba(26,20,42,.26)';
   c.lineWidth=7.5;
   c.lineCap='round';
   const shL=add(add(hemCenter,b1.u,4),b1.n,rHem+5);
   const shR=add(add(hemCenter,b1.u,4),b1.n,-(rHem+5));
   c.beginPath();c.moveTo(shL[0],shL[1]);c.lineTo(shR[0],shR[1]);c.stroke();
   c.restore();

   const shortsPath=buildSegmentSleevePath(hip,knee,0,shEnd,radii.r0+3.0,rHem+3.4,{capStart:.68,hemCurve:4.8});
   paintCelShadedLimb(c,shortsPath,geom,pantsCol,pantsShadowCol,pantsHi,ink,4.5,{silMode,silCol,isFar});
  }
 }

 // Contoured jogger ankle cuff
 if(!silMode&&bottom==='joggers'&&!bareLower){
  const cuffPath=buildSegmentSleevePath(knee,foot,.84,1.0,lerp(radii.rMid2,radii.r2,.65)+1.5,radii.r2+1.2,{capStart:0,hemCurve:3.2});
  c.fillStyle=isFar?pantsShadowCol:pantsDark;c.fill(cuffPath);
  c.strokeStyle=ink;c.lineWidth=3.6;c.lineJoin='round';c.stroke(cuffPath);
 }

 return geom;
}

// --- PUBLIC V4 TORSO CEL-SHADING & DYNAMIC LEAN FOLDS ---
export function drawTorsoCelShadingV4(c,torsoPathStr,opts={}){
 const {view='front',skel,shadowCol,hiCol,lean=0,silMode=false}=opts;
 if(silMode||!torsoPathStr)return;
 const p=new Path2D(torsoPathStr);
 const w=view==='profile'?(skel.profileChest+skel.bellyFront):Math.max(skel.shoulderHalf,skel.bellyHalf);
 const bDrop=skel.bellyDrop||0;

 c.save();
 c.clip(p);

 // 1. Core shadow crescent along the far/right side and lower hem
 c.fillStyle=shadowCol;
 c.globalAlpha=.26;
 if(view==='profile'){
  c.beginPath();
  c.ellipse(-skel.profileBack*.78,64+bDrop*.25,skel.profileBack*.88,88+bDrop*.35,0,0,Math.PI*2);
  c.fill();
  // Underside belly/hem shadow
  c.beginPath();
  c.ellipse(skel.bellyFront*.25,116+bDrop*.7,w*1.1,26,0,0,Math.PI*2);
  c.fill();
 }else if(view==='back'||view==='back34'){
  c.beginPath();
  c.ellipse(w*.74,64+bDrop*.25,w*.62,96+bDrop*.35,.08,0,Math.PI*2);
  c.fill();
 }else{
  // Front & 3/4: core shadow on right flank + subtle under-hem shadow
  c.beginPath();
  c.ellipse(w*.78,66+bDrop*.25,w*.56,96+bDrop*.35,.08,0,Math.PI*2);
  c.fill();
  c.beginPath();
  c.ellipse(0,118+bDrop*.75,w*1.08,22,0,0,Math.PI*2);
  c.fill();
 }

 // 2. Warm key-light highlight along upper-left shoulder/chest edge
 if(hiCol&&view!=='back'){
  c.fillStyle=hiCol;
  c.globalAlpha=.16;
  const hx=view==='profile'?skel.profileChest*.62:-skel.shoulderHalf*.66;
  c.beginPath();
  c.ellipse(hx,36,w*.32,48,-.18,0,Math.PI*2);
  c.fill();
 }

 // 3. Subtle neck/chin cast shadow right below collar
 if(view!=='back'&&view!=='back34'){
  c.fillStyle='rgba(20,16,36,.20)';
  c.globalAlpha=1;
  c.beginPath();
  c.ellipse(view==='profile'?4:0,12,skel.neckWidth*1.25,11,0,0,Math.PI*2);
  c.fill();
 }

 // 4. Subtle waist fabric compression creases driven by torso lean
 if(Math.abs(lean)>.045){
  const side=lean>0?1:-1;
  const k=clamp(Math.abs(lean)/.22,0,1);
  c.strokeStyle=shadowCol;
  c.globalAlpha=.42*k;
  c.lineWidth=2.6;
  c.lineCap='round';
  const fx=view==='profile'?(side>0?skel.profileChest*.55:-skel.profileBack*.55):side*skel.waistHalf*.72;
  c.beginPath();
  c.moveTo(fx,74+bDrop*.2);
  c.quadraticCurveTo(fx-side*14,79+bDrop*.2,fx-side*26,75+bDrop*.2);
  c.moveTo(fx-side*2,88+bDrop*.3);
  c.quadraticCurveTo(fx-side*12,92+bDrop*.3,fx-side*20,89+bDrop*.3);
  c.stroke();
 }

 c.restore();
}
