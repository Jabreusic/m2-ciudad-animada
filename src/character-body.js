// M2 Character Engine V3 — Parametric Sculpted Torso, Devil Tail & Articulated Hand Gestures.
// Drives real anatomical silhouettes (slim, obese, muscular, short, tall) across all 360° angles.

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,u)=>a+(b-a)*u;

// Build front/3/4/back torso outline from skeletal measurements (in torso-local coords: y=0 collar, y=120 waist)
export function buildSculptedFrontTorsoPath(skel,opts={}){
 const {shoulderHalf,chestHalf,bellyHalf,waistHalf,bellyDrop,anatomy}=skel;
 const {fitted=false,crop=false,coat=false,dress=false,gown=false,tattered=false}=opts;
 const topY=10;
 const midY=56;
 const botY=crop?86:116+bellyDrop*.7;
 const shW=shoulderHalf;
 const chW=fitted?Math.max(chestHalf*.96,waistHalf):chestHalf;
 const blW=fitted?lerp(waistHalf,bellyHalf,.72):bellyHalf;
 const hemW=fitted?Math.max(waistHalf*1.02,bellyHalf*.86):Math.max(waistHalf*1.04,bellyHalf*.9);

 if(dress||gown){
  const skirtBot=gown?262:186;
  const skirtW=Math.max(gown?88:72,blW*1.12);
  return `M${-shW*.94} ${topY} Q0 -6 ${shW*.94} ${topY} Q${blW*.92} 54 ${waistHalf*.94} 86 L${skirtW} ${skirtBot} Q0 ${skirtBot+22} ${-skirtW} ${skirtBot} L${-waistHalf*.94} 86 Q${-blW*.92} 54 ${-shW*.94} ${topY}Z`;
 }
 if(coat){
  const cBot=184+bellyDrop*.4;
  const cW=Math.max(66,blW*1.08);
  return `M${-shW*1.04} ${topY} Q0 -9 ${shW*1.04} ${topY} Q${blW*1.02} 58 ${hemW} 96 L${cW} ${cBot} Q0 ${cBot+16} ${-cW} ${cBot} L${-hemW} 96 Q${-blW*1.02} 58 ${-shW*1.04} ${topY}Z`;
 }
 if(tattered){
  return `M${-shW} ${topY} Q0 -6 ${shW} ${topY} Q${blW} 64 ${hemW} ${botY} L${hemW*.68} ${botY+14} L${hemW*.34} ${botY-2} L0 ${botY+16} L${-hemW*.34} ${botY-2} L${-hemW*.68} ${botY+14} L${-hemW} ${botY} Q${-blW} 64 ${-shW} ${topY}Z`;
 }

 // Standard sculpted torso: broad V-taper for muscular, curved protruding belly for obese!
 const bellyCurveY=78+bellyDrop*.35;
 const muscleBump=anatomy.muscle>0.45?shW*1.04:chW;
 return `M${-shW} ${topY} Q0 -7 ${shW} ${topY} C${muscleBump} ${midY*.65} ${blW*1.08} ${bellyCurveY} ${hemW} ${botY} Q0 ${botY+16+bellyDrop*.45} ${-hemW} ${botY} C${-blW*1.08} ${bellyCurveY} ${-muscleBump} ${midY*.65} ${-shW} ${topY}Z`;
}

// Build true side-profile torso outline (facing +x) with real protruding belly & chest curve!
export function buildSculptedProfileTorsoPath(skel,opts={}){
 const {profileChest,profileBack,bellyFront,bellyDrop,anatomy}=skel;
 const {crop=false,coat=false,dress=false,gown=false}=opts;
 const botY=crop?86:114+bellyDrop*.75;
 const fChest=profileChest;
 const bBack=profileBack;
 const bellyX=fChest+bellyFront; // Dramatic protruding belly in profile for obese characters!
 const waistBack=bBack*(anatomy.belly>1.2?1.08:.92);

 if(dress||gown){
  const skirtBot=gown?258:180;
  const fSkirt=Math.max(48,bellyX*.92);
  const bSkirt=Math.max(46,waistBack*1.25);
  return `M${-bBack} 10 Q4 -6 ${fChest} 12 C${fChest+6} 40 ${bellyX} 68 ${Math.max(26,bellyX*.78)} 86 L${fSkirt} ${skirtBot} Q4 ${skirtBot+14} ${-bSkirt} ${skirtBot} L${-waistBack} 86 Q${-bBack-8} 48 ${-bBack} 10Z`;
 }
 if(coat){
  const cBot=176+bellyDrop*.4;
  return `M${-bBack-2} 10 Q4 -6 ${fChest+2} 12 C${fChest+8} 42 ${bellyX+6} 76 ${Math.max(42,bellyX*.92)} ${cBot} Q4 ${cBot+14} ${-Math.max(42,waistBack*1.2)} ${cBot} Q${-bBack-10} 68 ${-bBack-2} 10Z`;
 }
 return `M${-bBack} 10 Q4 -6 ${fChest} 12 C${fChest+8+anatomy.muscle*6} 34 ${bellyX+8} ${78+bellyDrop*.35} ${Math.max(28,bellyX*.88)} ${botY} Q${bellyFront*.35} ${botY+15+bellyDrop*.45} ${-waistBack} ${botY} C${-bBack-12} 76 ${-bBack-10} 42 ${-bBack} 10Z`;
}

// Draw subtle anatomical chest/belly volume contours so body types read even in simple t-shirts
export function drawAnatomyShading(h,view,skel,dark,ink){
 const {path}=h;
 const {anatomy,bellyHalf,bellyFront,bellyDrop,shoulderHalf,waistHalf}=skel;
 if(view==='back'||view==='back34')return;

 if(view==='profile'){
  if(anatomy.belly>1.18||anatomy.weight>1.28){
   const by=94+bellyDrop*.55;
   const bx=skel.profileChest+bellyFront*.82;
   // Subtle belly fold & underside weight curve
   path(`M6 ${by+10} Q${bx*.68} ${by+16} ${bx*.92} ${by-2}`,null,dark,4.5);
  }
  if(anatomy.muscle>.55){
   path(`M4 44 Q${skel.profileChest*.85} 48 ${skel.profileChest+2} 36`,null,dark,3.5);
  }
  return;
 }

 // Front / 3/4 view
 if(anatomy.belly>1.18||anatomy.weight>1.28){
  const by=92+bellyDrop*.55;
  const bw=bellyHalf*.78;
  // Curved belly drape shadow line & subtle shirt stretch folds
  path(`M${-bw} ${by} Q0 ${by+22+bellyDrop*.3} ${bw} ${by}`,null,dark,4.5);
  path(`M${-bw*.92} ${by-26} Q${-bw*.65} ${by-18} ${-bw*.48} ${by-24}`,null,dark,2.5);
  path(`M${bw*.92} ${by-26} Q${bw*.65} ${by-18} ${bw*.48} ${by-24}`,null,dark,2.5);
 }
 if(anatomy.muscle>.58&&anatomy.belly<1.15){
  // Subtle cartoon pectoral & tapered torso shading
  const pw=shoulderHalf*.55;
  path(`M${-pw} 44 Q${-pw*.45} 52 -4 44 M4 44 Q${pw*.45} 52 ${pw} 44`,null,dark,3.5);
  path(`M${-waistHalf*.55} 72 Q0 76 ${waistHalf*.55} 72`,null,dark,2.5);
 }
}

// Animated demonic spade tail (visible in normal AND silhouette-only modes!)
export function drawDevilTail(h,view,t,index,skel,fill,ink){
 if(skel.anatomy.tail!=='devil')return;
 const {path}=h;
 const sway=Math.sin(t*3.8+index*1.4)*14;
 const wag=Math.cos(t*3.8+index*1.4)*8;
 h.c.save();
 if(view==='profile'){
  const base=[-skel.profileBack+4,98];
  const tip=[-108+wag,44+sway];
  path(`M${base[0]} ${base[1]} C${base[0]-42} ${base[1]+26} ${base[0]-82} ${base[1]-12} ${tip[0]} ${tip[1]}`,null,ink,12);
  path(`M${base[0]} ${base[1]} C${base[0]-42} ${base[1]+26} ${base[0]-82} ${base[1]-12} ${tip[0]} ${tip[1]}`,null,fill,6.5);
  // Pointed spade tip
  path(`M${tip[0]-22} ${tip[1]-14} L${tip[0]+6} ${tip[1]-10} L${tip[0]-4} ${tip[1]+16} L${tip[0]-10} ${tip[1]+2}Z`,fill,ink,4);
 }else{
  const s=view==='back'?1:-1;
  const bx=s*(skel.waistHalf*.75);
  const tipX=s*(skel.waistHalf+64)+wag*.7;
  const tipY=52+sway;
  path(`M${bx} 102 C${bx+s*46} 122 ${bx+s*72} 84 ${tipX} ${tipY}`,null,ink,12);
  path(`M${bx} 102 C${bx+s*46} 122 ${bx+s*72} 84 ${tipX} ${tipY}`,null,fill,6.5);
  path(`M${tipX+s*18} ${tipY-16} L${tipX-s*8} ${tipY-8} L${tipX+s*6} ${tipY+14} L${tipX+s*6} ${tipY}Z`,fill,ink,4);
 }
 h.c.restore();
}

// Articulated cartoon hand gestures (replaces static circle hand with expressive poses!)
export function resolveHandGesture(act,primary,opts){
 if(opts.prop&&opts.prop!=='none')return 'grip';
 if(opts.torch)return 'grip';
 if(opts.point)return 'point';
 if(['punch','uppercut','clash','combo','powerUp','block','grapple','shove','flex'].includes(act))return 'fist';
 if(act==='interrupt')return primary?'interrupt':'relaxed';
 if(['wave','celebrate','panic','shock','dramaticGasp','shrug','clap','slowClap','stretch'].includes(act))return 'open';
 if(act==='salute')return primary?'open':'relaxed';
 if(['talk','argue','whisper'].includes(act))return primary?'talk':'open';
 if(act==='dance')return 'peace';
 if(act==='think'||act==='facepalm')return primary?'pinch':'relaxed';
 return 'relaxed';
}

export function drawArticulatedHand(h,hand,elbow,side,handCol,ink,gesture,opts={},handScale=1){
 const {c,oval,path,line}=h;
 const dx=hand[0]-elbow[0], dy=hand[1]-elbow[1];
 const ang=Math.atan2(dy,dx);
 const s=clamp(handScale,.78,1.38);

 c.save();
 c.translate(hand[0],hand[1]);
 if(gesture==='fist'){
  c.rotate(ang);
  oval(2*s,0,15*s,14*s,handCol,ink,4.2);
  // Knuckle ridge & tucked thumb
  path(`M${6*s} ${-8*s} V${8*s} M${11*s} ${-6*s} V${6*s}`,null,ink,2.4);
  oval(-2*s,-9*s*Math.sign(side||1),7.5*s,5.5*s,handCol,ink,3);
 }else if(gesture==='point'){
  const dir=opts.pointDir??1;
  oval(0,0,13.5*s,13.5*s,handCol,ink,4.2);
  // Extended index finger
  line([4*dir*s,-3*s],[25*dir*s,-5*s],13*s,ink);
  line([4*dir*s,-3*s],[25*dir*s,-5*s],8*s,handCol);
  // Curled lower fingers + thumb
  oval(3*dir*s,6*s,6*s,5*s,handCol,ink,2.8);
  oval(-5*dir*s,-8*s,5.5*s,6.5*s,handCol,ink,3);
 }else if(gesture==='interrupt'){
  // Open palm held forward ("Alto ahí / Espera!")
  oval(0,0,15*s,15*s,handCol,ink,4.2);
  for(const [fx,fy] of [[-8,-16],[-2,-19],[5,-18],[11,-14]]){
   line([fx*.45*s,-4*s],[fx*s,fy*s],8.5*s,ink);
   line([fx*.45*s,-4*s],[fx*s,fy*s],4.8*s,handCol);
  }
  line([-10*s,2*s],[-18*s,-4*s],9*s,ink);
  line([-10*s,2*s],[-18*s,-4*s],5*s,handCol);
 }else if(gesture==='open'){
  c.rotate(ang+Math.PI/2);
  oval(0,0,14*s,13.5*s,handCol,ink,4);
  for(const [fx,fy] of [[-9,-15],[-3,-18],[4,-17],[10,-13]]){
   line([fx*.45*s,-4*s],[fx*s,fy*s],7.8*s,ink);
   line([fx*.45*s,-4*s],[fx*s,fy*s],4.2*s,handCol);
  }
  if(!opts.hideThumb){
   line([-9*s,1*s],[-16*s,-5*s],8.2*s,ink);
   line([-9*s,1*s],[-16*s,-5*s],4.5*s,handCol);
  }
 }else if(gesture==='talk'){
  // Expressive open/gesturing hand with thumb & index accent
  c.rotate(ang*.35);
  oval(0,0,14*s,14*s,handCol,ink,4.2);
  const fDir=side>=0?1:-1;
  line([4*fDir*s,-4*s],[17*fDir*s,-12*s],8.2*s,ink);
  line([4*fDir*s,-4*s],[17*fDir*s,-12*s],4.5*s,handCol);
  line([6*fDir*s,2*s],[16*fDir*s,-2*s],7.6*s,ink);
  line([6*fDir*s,2*s],[16*fDir*s,-2*s],4*s,handCol);
  if(!opts.hideThumb)oval(-8*fDir*s,-6*s,5.8*s,7.2*s,handCol,ink,3);
 }else if(gesture==='peace'){
  oval(0,0,13.5*s,13.5*s,handCol,ink,4);
  line([-3*s,-6*s],[-9*s,-22*s],8*s,ink);line([-3*s,-6*s],[-9*s,-22*s],4.4*s,handCol);
  line([3*s,-6*s],[9*s,-22*s],8*s,ink);line([3*s,-6*s],[9*s,-22*s],4.4*s,handCol);
 }else if(gesture==='pinch'){
  oval(0,0,13*s,13.5*s,handCol,ink,4);
  oval(7*s,-5*s,6*s,5*s,handCol,ink,3);
 }else{
  // relaxed / grip
  oval(0,0,14*s,15*s,handCol,ink,4.5);
  if(!opts.hideThumb)oval(-side*8.8*s,-4.5*s,5.6*s,7.4*s,handCol,ink,3);
 }
 c.restore();
}
