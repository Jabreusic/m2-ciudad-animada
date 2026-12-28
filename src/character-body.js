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

// "side" is a rig slot before the canvas mirror, never a screen-space hand.
export function handSlotForSide(side,isBack,mirror){
 const right=isBack?side===1:side===(mirror?1:-1);
 return right?'right':'left';
}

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
 const {c,oval,line}=h;
 const angle=Math.atan2(hand[1]-elbow[1],hand[0]-elbow[0]);
 const s=clamp(handScale,.78,1.38);
 const palmSide=opts.hand?(opts.hand==='right'?-1:1)*(opts.mirror?-1:1):side;
 c.save();
 c.translate(...hand);
 c.scale(s,s);
 // Draw the outlines together, then fill the digits into the palm.
 function palm(digits,thumb,rx=12,ry=11){
  const strokes=opts.hideThumb||!thumb?digits:[...digits,thumb];
  oval(0,0,rx,ry,handCol,ink,3.6);
  for(const edge of [true,false]){
   for(const [x,y,tx,ty,w=5] of strokes)line([x,y],[tx,ty],w+(edge?3:0),edge?ink:handCol);
  }
  oval(0,0,rx-1.6,ry-1.6,handCol);
 }
 if(gesture==='open'||gesture==='talk'||gesture==='interrupt'){
  if(gesture!=='interrupt')c.rotate(angle+Math.PI/2);
  c.scale(palmSide,1);
  const spread=gesture==='talk'?.68:1;
  palm([[-7,-5,-10*spread,-18],[-2,-6,-2*spread,-22],[3,-6,6*spread,-20],[7,-4,13*spread,-14,4.5]],
   [-8,2,-17,-6,6]);
 }else if(gesture==='peace'){
  c.scale(palmSide,1);
  palm([[-5,-6,-9,-22,6],[2,-6,7,-21,6]],[-8,0,-3,-6,6]);
  line([4,-6],[8,-3],2,ink);
 }else if(gesture==='point'){
  const dir=opts.pointDir??Math.sign(hand[0]-elbow[0]);
  c.scale(dir||1,1);
  palm([[6,-5,25,-5,6]],[-5,-5,2,-12,6],12,12);
  for(const y of [1,6])line([6,y],[10,y],1.8,ink);
 }else if(gesture==='relaxed'){
  c.rotate(angle-Math.PI/2);
  c.scale(palmSide,1);
  palm([[-7,4,-8,13],[-2,5,-2,16],[3,5,4,15],[7,3,9,11,4]],[-7,0,-13,7,6],11,11);
 }else{
  // Folded fingers wrap around the handle. Leave the upper part of the prop visible.
  if(gesture==='fist')c.rotate(angle+Math.PI/2);
  c.scale(palmSide,1);
  if(gesture==='grip')c.translate(0,4);
  oval(0,0,13,11,handCol,ink,3.6);
  for(const x of [-6,0,6])line([x,-8],[x,-3],1.8,ink);
  if(!opts.hideThumb)oval(-7,gesture==='pinch'?-6:1,6,5,handCol,ink,2.6);
 }
 c.restore();
}
