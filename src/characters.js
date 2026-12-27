import * as THREE from '../vendor/three.module.js';

const ink='#201d31', cream='#fff4db', gold='#ffca53', denim='#374363';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,u)=>a+(b-a)*u;
function mix(a,b,f){
 const channels=[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-f)+parseInt(b.slice(i,i+2),16)*f));
 return 'rgb('+channels.join(',')+')';
}

// Local 320x512 rig with multi-angle head/torso (front, 3/4, profile, back)
// and depth-sorted articulated limbs.
export function model(c,spec,index){
 const {skin,color,cap,hair,style,pants,outfit,glasses,earrings}=spec;
 const jacket=outfit==='jacket', hoodie=outfit==='hoodie', tee=outfit==='tee';
 const luna=index===1;
 const shade=mix(skin,'#580e2a',.31);
 const skinFar=mix(skin,ink,.16);
 const dark=mix(color,ink,.36);
 const colorFar=mix(color,ink,.18);
 const light=mix(color,cream,.42);
 const shine=mix(hair,cream,.2);
 const pantsFar=mix(pants,ink,.24);
 const pantsHi=mix(pants,cream,.22);
 const sleeveColor=tee?skin:jacket?cream:color;
 const sleeveFar=tee?skinFar:jacket?mix(cream,ink,.14):colorFar;

 c.lineJoin=c.lineCap='round';
 function paint(p,fill,stroke=ink,w=5){
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p);}
 }
 const path=(d,...args)=>paint(new Path2D(d),...args);
 function oval(x,y,rx,ry,fill,stroke=null,w=4,rot=0){
  const p=new Path2D();p.ellipse(x,y,Math.max(.5,rx),Math.max(.5,ry),rot,0,Math.PI*2);
  paint(p,fill,stroke,w);
 }
 function line(a,b,w,col){
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=w;c.strokeStyle=col;c.stroke();
 }

 function drawBlink(t){
  const cyc=(t*1.15+index*2.37)%4.2;
  return (cyc>3.88&&cyc<4.0)||(cyc>4.07&&cyc<4.17);
 }
 function resolveMood(expression,action,alarm){
  if(expression&&expression!=='auto')return expression;
  if(alarm||action==='fall')return 'shock';
  if(action==='laugh')return 'laugh';
  if(action==='celebrate')return 'happy';
  if(action==='sad')return 'sad';
  if(action==='punch')return 'angry';
  if(action==='dodge')return 'suspicious';
  return 'auto';
 }
 function drawEmote(emote,t,headY){
  if(!emote||emote==='none')return;
  c.save();
  const bounce=Math.sin(t*7.5)*4;
  if(emote==='sweat'){
   const drop=(t*18)%14;
   c.translate(220,headY-12+drop);
   path('M0 -18 Q13 0 11 10 A11 11 0 1 1 -11 10 Q-13 0 0 -18Z','#7ae7ff',ink,3.5);
   oval(-3,6,2.5,5,'#ffffff');
  }else if(emote==='anger'){
   const s=1+.12*Math.sin(t*14);
   c.translate(218,headY-48);c.scale(s,s);
   path('M-16 -6 Q-6 -6 -6 -16 M6 -16 Q6 -6 16 -6 M16 6 Q6 6 6 16 M-6 16 Q-6 6 -16 6',null,'#ff4d5a',6);
   path('M-16 -6 Q-6 -6 -6 -16 M6 -16 Q6 -6 16 -6 M16 6 Q6 6 6 16 M-6 16 Q-6 6 -16 6',null,'#fff2f2',2);
  }else if(emote==='heart'){
   for(let k=0;k<2;k++){
    const ph=(t*.9+k*.5)%1, y=headY-42-ph*38, x=196+k*26+Math.sin(t*4+k)*6;
    c.save();c.globalAlpha=1-ph*.85;c.translate(x,y);c.scale(.75+k*.2,.75+k*.2);
    path('M0 10 C-18 -4 -18 -20 0 -10 C18 -20 18 -4 0 10Z','#ff5e8a',ink,3.5);
    c.restore();
   }
  }else if(emote==='stars'){
   for(let k=0;k<3;k++){
    const a=t*4.5+k*Math.PI*2/3;
    const x=160+Math.cos(a)*58, y=headY-66+Math.sin(a)*12;
    c.save();c.translate(x,y);c.rotate(t*3+k);
    path('M0 -11 L3 -3 11 -3 5 2 7 10 0 5 -7 10 -5 2 -11 -3 -3 -3Z',gold,ink,3);
    c.restore();
   }
  }else{
   const txt=emote==='question'?'?':emote==='excl'?'!':'?!';
   const col=emote==='question'?'#ffd45e':emote==='excl'?'#ff5c5c':'#ff9944';
   c.translate(218,headY-52+bounce);
   c.font='900 42px Arial';c.textAlign='center';c.textBaseline='middle';
   c.lineWidth=8;c.strokeStyle=ink;c.strokeText(txt,0,0);
   c.fillStyle=col;c.fillText(txt,0,0);
  }
  c.restore();
 }

 // --- HEAD: BACK VIEW ---
 function headBack(hairSway){
  if(style==='puffs'){
   for(const side of [-1,1]){
    c.save();c.scale(side,1);c.translate(hairSway*side,0);
    oval(62,-44,36,36,hair,ink,6);
    for(let j=0;j<7;j++){
     const a=j*.79-2.4;
     oval(62+29*Math.cos(a),-44+28*Math.sin(a),15,15,ink);
    }
    oval(63,-46,31,31,hair);
    path('M47 -61 Q55 -77 68 -68',null,shine,6);
    oval(47,-40,10,25,gold,ink);
    c.restore();
   }
  }
  for(const x of [-64,64]){
   oval(x,15,13,16,skin,ink,5);
   if(earrings)oval(x,33,8.5,12,null,gold,5);
  }
  // Neck & back of skull
  oval(0,-4,68,70,hair,ink,6);
  path('M-46 47 Q0 62 46 47 L42 64 Q0 76 -42 64Z',skin,ink,5);
  if(style==='short'){
   path('M-58 26 Q-50 48 -28 53 Q0 57 28 53 Q50 48 58 26 Q66 -12 52 -52 Q0 -80 -52 -52 Q-66 -12 -58 26Z',hair,ink,5);
   path('M-34 -42 Q0 -58 34 -42',null,shine,7);
  }else if(style==='curls'){
   for(let j=0;j<10;j++){
    const a=Math.PI*(.88+j/9*1.24);
    oval(60*Math.cos(a),-8+56*Math.sin(a),17,17,hair,ink,3);
   }
   for(let j=0;j<6;j++)oval(-38+j*15,-22+8*Math.cos(j),16,16,hair,ink,3);
   for(let j=0;j<5;j++)oval(-32+j*16,14+7*Math.sin(j),16,16,hair,ink,3);
   path('M-26 -44 Q0 -56 26 -44',null,shine,6);
  }else if(style==='long'){
   c.save();c.translate(hairSway*1.2,0);
   path('M-68 -24 Q-78 46 -64 114 Q0 132 64 114 Q78 46 68 -24 Q60 -78 0 -78 Q-60 -78 -68 -24Z',hair,ink,6);
   path('M-40 -36 Q-46 36 -38 92 M0 -48 Q2 30 0 98 M38 -36 Q44 36 36 92',null,shine,5);
   c.restore();
  }else if(style==='puffs'){
   path('M-56 24 Q0 46 56 24 Q64 -38 0 -74 Q-64 -38 -56 24Z',hair,ink,5);
   path('M-26 -44 Q0 -56 26 -44',null,shine,6);
  }
  if(cap){
   path('M-69 -12 Q-72 -84 0 -86 Q72 -84 69 -12 Q0 4 -69 -12Z',color,ink,5);
   path('M-58 -14 Q-44 -76 0 -84 Q44 -76 58 -14',null,dark,4);
   oval(0,-85,10,5,color,ink);
   // Back cap strap & cutout
   path('M-24 -6 Q0 -26 24 -6Z',hair,ink,4);
   path('M-26 -8 H26',null,dark,7);
   path('M-10 -8 H10',null,cream,4);
  }
 }

 // --- HEAD: 3/4 BACK VIEW (facing +x and away from camera) ---
 function headBack34(hairSway){
  // Far puff peeking behind the facing edge
  if(style==='puffs'){
   c.save();c.translate(hairSway*.7,0);
   oval(42,-48,28,28,mix(hair,ink,.24),ink,5);
   c.restore();
  }
  // Subtle cheek/jaw edge peeking on the facing (+x) side
  path('M18 -34 Q54 -36 58 2 Q58 24 63 30 Q54 36 52 46 Q46 66 16 68 L-10 56Z',skinFar,ink,5);
  // Neck
  path('M-34 48 Q0 62 32 48 L28 66 Q0 76 -30 66Z',skin,ink,5);
  // Main back-side skull hair volume
  oval(-8,-8,65,68,hair,ink,6);
  if(style==='short'){
   path('M-62 24 Q-52 50 -24 54 Q10 56 36 42 Q50 18 46 -26 Q34 -68 -14 -72 Q-64 -62 -62 24Z',hair,ink,5);
   path('M-40 -40 Q-12 -58 22 -48',null,shine,7);
  }else if(style==='curls'){
   for(let j=0;j<9;j++){
    const a=Math.PI*(.75+j/8*1.28);
    oval(-8+58*Math.cos(a),-10+55*Math.sin(a),17,17,hair,ink,3);
   }
   for(let j=0;j<5;j++)oval(-42+j*15,-18+8*Math.cos(j),15,15,hair,ink,3);
   for(let j=0;j<4;j++)oval(-36+j*15,16+6*Math.sin(j),15,15,hair,ink,3);
   path('M-34 -42 Q-8 -56 20 -46',null,shine,6);
  }else if(style==='long'){
   c.save();c.translate(hairSway*1.2,0);
   path('M-64 -26 Q-78 44 -62 112 Q-6 128 48 104 Q56 42 46 -26 Q38 -76 -12 -76 Q-58 -74 -64 -26Z',hair,ink,6);
   path('M-42 -36 Q-48 36 -38 92 M-8 -48 Q-6 30 -8 96 M24 -34 Q28 32 22 86',null,shine,5);
   c.restore();
  }else if(style==='puffs'){
   path('M-60 22 Q-8 48 42 30 Q54 -34 -6 -72 Q-64 -42 -60 22Z',hair,ink,5);
   path('M-34 -42 Q-8 -56 20 -46',null,shine,6);
  }
  // Cap from 3/4 behind: dome + back strap shifted left + visor peeking out on +x
  if(cap){
   path('M34 -34 Q74 -40 90 -28 Q92 -21 76 -19 Q52 -16 30 -22Z',color,ink,5);
   path('M-68 -14 Q-70 -84 -6 -86 Q56 -84 58 -18 Q-6 4 -68 -14Z',color,ink,5);
   path('M-56 -16 Q-44 -76 -6 -84 Q34 -76 48 -20',null,dark,4);
   oval(-6,-85,10,5,color,ink);
   path('M-36 -8 Q-14 -26 6 -8Z',hair,ink,4);
   path('M-38 -10 H8',null,dark,7);
   path('M-22 -10 H-6',null,cream,4);
  }
  // Near puff on side-back
  if(style==='puffs'){
   c.save();c.translate(-hairSway,0);
   oval(-56,-42,35,35,hair,ink,6);
   for(let j=0;j<6;j++){
    const a=j*.95-2.6;
    oval(-56+27*Math.cos(a),-42+26*Math.sin(a),14,14,ink);
   }
   oval(-56,-43,30,30,hair);
   path('M-70 -56 Q-60 -68 -46 -60',null,shine,5);
   oval(-38,-36,9,23,gold,ink,4);
   c.restore();
  }
  // Near ear & optional earring + glasses edge peeking at cheek
  oval(-34,16,13,16,skin,ink,5);
  oval(-33,17,6,8,shade);
  if(earrings)oval(-34,34,8.5,12,null,gold,5);
  if(glasses)line([45,11],[57,11],4,ink);
 }

 // --- HEAD: TRUE SIDE PROFILE (facing +x) ---
 function headProfile(t,alarm,pose,hairSway){
  const {action,speaking}=pose;
  const blink=drawBlink(t), sad=action==='sad', laugh=action==='laugh', think=action==='think', run=pose.running;
  // Far puff behind head
  if(style==='puffs'){
   c.save();c.translate(hairSway*.7,0);
   oval(-38,-56,28,28,mix(hair,ink,.25),ink,5);
   c.restore();
  }
  // Long hair flowing back
  if(style==='long'){
   c.save();c.translate(hairSway*1.3,0);
   path('M-44 -48 Q-84 -6 -76 74 Q-52 104 -18 96 Q-26 32 -16 -36Z',hair,ink,6);
   path('M-56 -12 Q-64 34 -54 76',null,shine,5);
   c.restore();
  }
  // Back skull hair volume
  oval(-8,-12,62,64,hair,ink,6);
  // Profile face contour with forehead, nose, lips & chin
  const face='M-24 -52 Q26 -62 52 -30 Q58 -10 56 8 L66 24 Q68 31 56 34 L55 46 Q52 68 18 70 Q-26 70 -44 38 Q-54 8 -24 -52Z';
  path(face,shade,ink,5);
  c.save();c.clip(new Path2D(face));
  oval(4,-4,58,64,skin);
  oval(30,30,11,6,mix(skin,'#ff6250',.38));
  c.restore();
  path(face,null,ink,5);
  // Hair styles in profile
  if(!cap){
   if(style==='curls'){
    for(let j=0;j<8;j++){
     const a=Math.PI*(.72+j/7*1.12);
     oval(-8+55*Math.cos(a),-14+53*Math.sin(a),17,17,hair,ink,3);
    }
    oval(22,-54,18,16,hair,ink,4);
    oval(42,-44,14,13,hair,ink,4);
   }else{
    path('M-64 10 Q-74 -58 -14 -76 Q38 -84 58 -36 Q42 -42 20 -36 Q2 -28 -6 -10 Q-16 8 -26 24 Q-44 22 -64 10Z',hair,ink,5);
    path('M-42 -44 Q-12 -64 26 -54',null,shine,6);
   }
  }else{
   // Cap in true side profile with clear forward visor
   path('M-66 -16 Q-68 -84 -4 -86 Q48 -86 58 -34 L-54 -14Z',dark,ink,5);
   path('M-46 -18 Q-44 -76 -4 -84 Q48 -84 58 -34 Z',color,ink,5);
   oval(-4,-86,10,5,color,ink);
   path('M10 -34 Q68 -42 96 -28 Q100 -20 82 -17 Q46 -14 2 -20Z',color,ink,5);
   path('M18 -30 Q54 -35 84 -26',null,light,4);
   path('M24 -64 L36 -71 46 -62 34 -50Z',cream,ink,3);
  }
  // Near puff on side-back of head
  if(style==='puffs'){
   c.save();c.translate(-hairSway,0);
   oval(-56,-42,33,33,hair,ink,6);
   for(let j=0;j<6;j++){
    const a=j*.95-2.6;
    oval(-56+26*Math.cos(a),-42+25*Math.sin(a),13,13,ink);
   }
   oval(-56,-43,28,28,hair);
   path('M-70 -56 Q-60 -68 -46 -60',null,shine,5);
   oval(-38,-36,9,22,gold,ink,4);
   c.restore();
  }
  // Near ear (side of head)
  oval(-22,16,13,16,skin,ink,5);
  oval(-21,17,6,8,shade);
  if(earrings)oval(-22,34,8.5,12,null,gold,5);

  // Profile eye
  const mood=resolveMood(pose.expression,action,alarm);
  const isShock=mood==='shock', isSad=mood==='sad'||mood==='cry', isAngry=mood==='angry';
  const isLaugh=mood==='laugh', isSusp=mood==='suspicious', isShy=mood==='shy', isWink=mood==='wink';
  const pitchY=clamp((pose.pitch??0)*7,-4,4);
  if(isShy)oval(30,30,14,8,mix(skin,'#ff4d5a',.52));
  c.save();c.translate(36,12+pitchY);
  if(blink||isLaugh||isWink){
   path(isLaugh||isWink?'M-9 2 Q1 -7 10 2':'M-8 1 Q1 5 9 1',null,ink,5);
  }else{
   oval(0,0,9.5,isShock?16:isSusp?9.5:13.5,'#fffcf4',ink,3);
   const py=think?-4:isSad?2:0;
   oval(3.2,py,isShock?4.6:5.6,isShock?8:isSusp?7:11,ink);
   oval(1.5,py-4,2.4,2.4,'white');
   if(isSusp)path('M-10 -6 H11 V-14 H-10Z',skin,null);
   if(isSusp)line([-10,-5],[10,-5],3.5,ink);
   if(luna)line([-8,-8],[-13,-12],4,ink);
  }
  if(mood==='cry'){
   const ty=(t*24)%16;
   oval(2,14+ty,3.5,5.5,'#7de8ff',ink,1.5);
  }
  // Eyebrow
  path(isAngry?'M-9 -23 L11 -14':isShock?'M-9 -25 Q1 -28 11 -21':isSad?'M-9 -17 Q1 -24 11 -25':isSusp?'M-9 -17 L11 -20':think?'M-9 -22 Q1 -28 11 -24':'M-9 -19 Q1 -23 10 -18',null,ink,5);
  c.restore();

  // Glasses in profile (lens + temple arm to ear)
  if(glasses){
   oval(37,12,14,19,null,ink,4);
   line([-18,12],[23,12],4,ink);
  }

  // Profile mouth (supports real audio lip-sync via pose.mouth)
  const realMouth=Number.isFinite(pose.mouth)?pose.mouth:null;
  if(speaking||action==='talk'||isLaugh||realMouth!==null){
   const open=isLaugh?11:realMouth!==null?1.2+realMouth*11.5:2+9*Math.abs(Math.sin(t*12.5+index)*Math.cos(t*4.7));
   const wide=isLaugh?14:realMouth!==null?7+realMouth*7:8+4*Math.abs(Math.sin(t*7.3));
   if(realMouth!==null&&realMouth<.08&&!isLaugh){
    path('M42 46 Q49 49 56 45',null,ink,4.5);
   }else{
    path(`M${54-wide} 46 Q52 ${46-open*.5} 56 ${46-open*.2} Q55 ${48+open} ${54-wide} 46Z`,ink,ink,3);
    if(open>5)oval(50,47+open*.25,4,open*.22,'#f67979');
   }
  }else if(isAngry){
   path('M41 51 Q48 45 56 49',null,ink,5);
  }else if(isSad){
   path('M42 52 Q49 44 55 49',null,ink,4.5);
  }else if(isShock){
   oval(50,48,7.5,11,ink);
  }else if(isSusp||think||mood==='neutral'){
   path('M43 47 Q50 46 55 47',null,ink,4.5);
  }else if(isShy){
   path('M42 47 Q47 50 51 46 Q54 49 56 47',null,ink,4);
  }else{
   path('M39 43 Q48 47 56 41 Q53 54 42 52Z',ink,ink,3);
   path('M42 45 Q48 47 54 43 Q51 50 44 49Z',cream,null);
  }
 }

 // --- HEAD: FRONT TO 3/4 (yaw in [0, 0.82]) ---
 function headFront34(t,alarm,pose,yaw,hairSway){
  const {action,speaking}=pose;
  const blink=drawBlink(t), sad=action==='sad', laugh=action==='laugh', think=action==='think', celebrate=action==='celebrate', crossed=action==='crossed';
  const shift=yaw*28;
  // Puffs behind/sides
  if(style==='puffs'){
   // Far puff (right side when facing right) recedes slightly
   c.save();c.translate(hairSway*.7,0);
   const farX=62-yaw*22, farS=1-yaw*.16;
   c.save();c.translate(farX,-46);c.scale(farS,farS);
   oval(0,0,36,36,mix(hair,ink,yaw*.18),ink,6);
   for(let j=0;j<7;j++){const a=j*.79-2.4;oval(29*Math.cos(a),28*Math.sin(a),15,15,ink);}
   oval(1,-2,31,31,mix(hair,ink,yaw*.14));
   oval(-13,4,10,26,gold,ink);
   c.restore();
   // Near puff (left side) shifts slightly outward/back
   const nearX=-62-yaw*4;
   c.save();c.translate(nearX,-46);c.scale(-1,1);
   oval(0,0,36,36,hair,ink,6);
   for(let j=0;j<7;j++){const a=j*.79-2.4;oval(29*Math.cos(a),28*Math.sin(a),15,15,ink);}
   oval(1,-2,31,31,hair);
   path('M-15 -17 Q-7 -33 6 -24 M11 -21 Q20 -20 21 -12',null,shine,6);
   oval(-13,4,10,26,gold,ink);
   c.restore();
   c.restore();
  }
  // Base head hair silhouette
  oval(-yaw*4,-10,70-yaw*4,68,hair,ink,6);
  // Far ear (shrinks/tucks as yaw increases)
  if(yaw<.72){
   const ex=64-yaw*14, er=1-yaw*.38;
   oval(ex,16,14*er,17*er,skinFar,ink,5);
   oval(ex,17,7*er,9*er,shade);
   if(earrings)oval(ex,34,9*er,13*er,null,gold,5);
  }
  // Near ear (moves slightly forward/inward along jaw at 3/4)
  const nearEx=-64+yaw*18;
  oval(nearEx,16,14,17,skin,ink,5);
  oval(nearEx,17,7,9,shade);
  if(earrings)oval(nearEx,34,9,13,null,gold,5);

  // Face contour slightly asymmetric for 3/4
  const rxL=61-yaw*6, rxR=62+yaw*2;
  const face=`M${-rxL} -20 Q${-rxL+2} -59 ${yaw*6} -60 Q${rxR} -59 ${rxR} -16 L${rxR-1} 20 C${rxR-2} 55 ${34+yaw*6} 71 ${yaw*4} 71 C${-37+yaw*8} 71 ${-rxL-1} 52 ${-rxL-1} 17 Z`;
  path(face,shade);
  c.save();c.clip(new Path2D(face));
  oval(-8+yaw*10,-2,65,66,skin);
  for(const side of [-1,1]){
   const bx=side*42+shift*(side>0?.55:.85);
   oval(bx,29,12*(side>0?1-yaw*.22:1),6,mix(skin,'#ff6250',.38));
  }
  c.restore();
  path(face,null);

  // Curls framing forehead
  if(style==='curls')for(let j=0;j<8;j++){
   const a=Math.PI*(1+j/7);
   oval(60*Math.cos(a)-yaw*4,-17+51*Math.sin(a),17,18,hair,ink,3);
  }
  if(!cap){
   c.save();c.translate(-yaw*4,0);
   path('M-63 4 Q-85 -52 -38 -69 Q43 -105 68 -32 L62 4 Q50 -2 37 -39 Q7 -14 -33 -20 Q-54 -21 -63 4Z',hair);
   path('M-52 -39 Q-30 -63 5 -60 M15 -60 L23 -59',null,shine,7);
   if(style==='curls')for(let j=0;j<6;j++)oval(-48+j*19,-35+6*Math.cos(j),14,14,hair,ink,3);
   if(style==='puffs')path('M-23 -23 Q-46 -5 -52 -26 Q-54 -42 -34 -42',hair,ink,4);
   c.restore();
  }else{
   // Cap shifts and visor projects further forward in 3/4
   const vExt=yaw*18;
   path(`M-71 -22 Q-74 -84 -10 -86 Q52 -89 63 -34 L-55 -14 Z`,dark);
   path(`M${-38-yaw*8} -26 Q${-39-yaw*6} -74 ${-10+yaw*6} -85 Q53 -88 63 -34 Z`,color);
   oval(-9+yaw*6,-86,10,5,color,ink);
   path(`M${-64+yaw*14} -23 Q${14+vExt*.5} -47 ${82+vExt} -36 Q${96+vExt} -31 ${78+vExt} -23 Q${47+vExt*.5} -14 ${-40+yaw*16} -13Z`,color);
   path(`M${-48+yaw*14} -24 Q${vExt*.4} -35 ${53+vExt*.7} -34`,null,light,4);
   const emX=yaw*14;
   path(`M${emX} -65 L${emX+14} -73 ${emX+28} -65 ${emX+14} -51Z`,cream,ink,3);
  }

  // Facial features with perspective foreshortening on the far eye
  const mood=resolveMood(pose.expression,action,alarm);
  const isShock=mood==='shock'||mood==='fear', isSad=mood==='sad'||mood==='cry'||mood==='tired', isAngry=mood==='angry';
  const isLaugh=mood==='laugh', isHappy=mood==='happy', isSusp=mood==='suspicious'||mood==='sarcastic'||mood==='tired';
  const isShy=mood==='shy', isWink=mood==='wink', isConfused=mood==='confused', isNervous=mood==='anxious'||mood==='nervous'||mood==='fear';
  const pitchY=clamp((pose.pitch??0)*7,-4,4);
  c.save();c.translate(shift,pitchY);
  if(isShy){
   for(const side of [-1,1])oval(side*36,28,15,8,mix(skin,'#ff4d5a',.52));
  }
  const lookX=think?3.5:isSusp?4.5:isNervous?Math.sin(t*5)*3:yaw*4.2;
  const lookY=think?-4.5:isSad?2.5:0;
  for(const side of [-1,1]){
   const far=side>0&&yaw>.15;
   const ex=side*(far?26-yaw*7:26-yaw*2);
   const scaleX=far?1-yaw*.26:1;
   c.save();c.translate(ex,13);c.scale(scaleX,1);
   if(blink||isLaugh||(isWink&&side===1)){
    path(isLaugh||celebrate||isWink?'M-10 2 Q0 -7 10 2':'M-10 1 Q0 6 10 1',null,ink,5);
   }else{
    oval(0,0,12,isShock?17:isSusp?10:14,'#fffcf4',ink,3);
    const pr=isShock?4.8:isShy?6.5:7.6;
    oval(lookX,1+lookY,pr,isShock?7.5:isSusp?7.5:12,ink);
    oval(lookX-2,lookY-4,2.8,2.8,'white');
    if(isSusp){
     path('M-13 -4 H13 V-14 H-13Z',skin,null);
     line([-12,-4],[12,-4],3.5,ink);
    }
    if(luna)line([side*10,-7],[side*15,-11],4,ink);
   }
   if(mood==='cry'){
    const ty=(t*24+side*5)%18;
    oval(0,15+ty,4,6,'#7de8ff',ink,1.6);
   }
   c.scale(side,1);
   if(glasses)oval(0,0,21,21,null,ink,4);
   // Expressive eyebrows (-10 is inner/nose end, +11 is outer end)
   const brow=isAngry?'M-11 -15 L11 -25':
    isShock?'M-10 -26 Q1 -27 11 -20':
    isConfused&&side>0?'M-10 -27 Q1 -28 11 -22':
    isConfused?'M-10 -16 Q1 -19 11 -17':
    isNervous?'M-10 -25 Q0 -23 11 -17':
    isSad?'M-10 -25 Q0 -23 11 -16':
    isSusp&&side>0?'M-10 -19 Q1 -27 11 -21':
    isSusp?'M-10 -16 L11 -16':
    think&&side>0?'M-10 -25 Q1 -29 11 -23':
    crossed&&side>0?'M-10 -22 Q1 -26 11 -18':
    'M-10 -20 Q1 -25 11 -20';
   path(brow,null,ink,5);
   c.restore();
  }
  if(glasses){
   const lx=-26+yaw*2+21, rx=(26-yaw*7)-21*(1-yaw*.26);
   line([lx,12],[rx,12],4,ink);
  }
  // Directional nose
  if(yaw>.2)path(`M${-2+yaw*4} 24 Q${6+yaw*6} 28 ${-1+yaw*4} 32`,null,shade,4);
  else path('M-4 28 Q0 32 5 28',null,shade,4);

  // Expressive & multi-phoneme mouth (supports real audio lip-sync via pose.mouth)
  const realMouth=Number.isFinite(pose.mouth)?pose.mouth:null;
  if(speaking||action==='talk'||isLaugh||celebrate||isHappy||realMouth!==null){
   const open=isLaugh?12.5:celebrate||isHappy?10.5:realMouth!==null?1.2+realMouth*12:2.2+9.5*Math.abs(Math.sin(t*13.2+index)*Math.cos(t*4.3));
   const width=isLaugh?20:celebrate||isHappy?19:realMouth!==null?10+realMouth*9:9.5+5.5*Math.abs(Math.sin(t*7.8+index))+(open*.32);
   if((realMouth!==null?realMouth<.08:open<3.6)&&!isLaugh&&!celebrate&&!isHappy){
    const w=15*(1-yaw*.14);
    path(`M${-w} 45 Q0 52 ${w} 44`,null,ink,4.5);
   }else{
    oval(0,47,width*(1-yaw*.14),open,ink,ink,2);
    if(open>5.5){
     path(`M${-width*.72} ${47-open*.55} Q0 ${47-open*.2} ${width*.72} ${47-open*.55}`,cream,null);
     oval(0,47+open*.56,width*.42,open*.28,'#f67979');
    }
   }
  }else if(isAngry){
   path('M-15 53 Q0 42 15 53',null,ink,5.5);
  }else if(isSad){
   path('M-13 54 Q0 41 13 54',null,ink,5);
  }else if(isShock){
   oval(0,49,9.5*(1-yaw*.14),12.5,ink);
  }else if(isShy){
   path('M-10 47 Q-5 51 0 47 Q5 51 10 47',null,ink,4);
  }else if(isSusp||think||mood==='neutral'){
   path('M-11 48 Q0 47 12 48',null,ink,4.5);
  }else if(crossed){
   path('M-13 46 Q2 50 15 43',null,ink,4.5);
  }else{
   const w=20*(1-yaw*.12);
   path(`M${-w} 41 Q0 46 ${w} 39 Q${w*.68} 58 0 58 Q${-w*.65} 58 ${-w} 41Z`,ink,ink,3);
   path(`M${-w*.8} 43 Q0 48 ${w*.85} 41 Q${w*.55} 52 ${-w*.4} 49Z`,cream,null);
   oval(1,55,7.5,2.5,'#f67979');
  }
  c.restore();
 }

 // --- TORSO (front, 3/4, profile, back-3/4, back) ---
 function torso(yaw,isProfile,isBack,isBack34){
  if(isBack){
   if(hoodie)path('M-46 38 Q-76 -12 -28 -16 H28 Q76 -12 46 38Z',dark);
   path(jacket?'M-48 11 Q0 -9 48 11 L40 92 L49 121 H-49 L-40 92Z':'M-47 11 Q0 -6 47 11 L56 116 Q0 132 -56 116Z',color);
   path('M-49 109 Q0 116 49 109 L49 126 Q0 134 -49 126Z',dark);
   path('M-16 -14 H16 V4 Q0 14 -16 4Z',shade);
   if(hoodie){
    // Hood draped down the back
    path('M-34 4 Q0 -12 34 4 L40 46 Q0 62 -40 46Z',dark,ink,4);
    path('M-24 14 Q0 24 24 14',null,color,4);
   }else if(jacket){
    path('M-34 114 H34',null,cream,4);
    path('M-22 6 Q0 18 22 6',null,light,5);
   }else if(tee){
    path('M-22 4 Q0 14 22 4',null,cream,5);
   }
   return;
  }
  if(isBack34){
   c.save();c.scale(.86,1);
   if(hoodie)path('M-46 38 Q-74 -12 -26 -16 H26 Q66 -10 42 36Z',dark);
   path(jacket?'M-46 11 Q0 -9 44 11 L38 92 L46 121 H-46 L-38 92Z':'M-45 11 Q0 -6 45 11 L52 116 Q0 132 -52 116Z',color);
   path('M-46 109 Q0 116 46 109 L46 126 Q0 134 -46 126Z',dark);
   path('M-14 -14 H14 V6 Q0 16 -14 6Z',shade);
   if(hoodie){
    path('M-40 4 Q-8 -12 24 4 L30 46 Q-8 62 -46 46Z',dark,ink,4);
    path('M-30 14 Q-8 24 14 14',null,color,4);
   }else if(jacket){
    path('M-32 114 H30',null,cream,4);
    path('M-24 6 Q-4 18 20 8',null,light,5);
   }else if(tee){
    path('M-22 4 Q-4 14 18 4',null,cream,5);
   }
   c.restore();
   return;
  }
  if(isProfile){
   // Side profile torso
   if(hoodie)path('M-12 6 Q-46 -12 -40 24 Q-30 40 -12 34Z',dark,ink,4);
   path('M-28 10 Q4 -6 30 12 Q42 54 34 114 Q0 128 -32 114 Q-38 56 -28 10Z',color,ink,5);
   path('M-31 106 Q2 114 34 106 L34 122 Q2 130 -31 122Z',dark,ink,4);
   path('M-10 -14 H14 V8 Q4 20 -10 8Z',shade,ink,4);
   if(jacket){
    path('M18 10 Q28 56 26 114 L34 114 Q40 54 30 12Z',cream,ink,3);
    oval(14,50,7,8,gold,ink,3);
    path('M2 10 L18 22 L12 38',null,light,5);
   }else if(hoodie){
    path('M14 82 H34 L32 102 H10Z',dark,ink,3);
    path('M16 14 L24 44',null,cream,4);
   }else if(tee){
    path('M-8 6 Q10 22 26 10',null,cream,5);
   }
   return;
  }
  // Front & 3/4 torso (details shift with yaw)
  const sx=1-yaw*.14, dx=yaw*18;
  c.save();c.scale(sx,1);
  if(hoodie)path('M-40 40 Q-86 -8 -31 -12 L33 -12 Q86 -8 40 40Z',dark);
  path(jacket?'M-48 11 Q0 -9 48 11 L40 92 L49 121 H-49 L-40 92Z':'M-47 11 Q0 -6 47 11 L56 116 Q0 132 -56 116Z',color);
  path('M34 14 L44 109 L-44 109 L-43 98 Q31 103 34 14',dark,null);
  path('M-49 109 Q0 116 49 109 L49 126 Q0 134 -49 126Z',dark);
  path(`M${-16+dx*.35} -14 H${16+dx*.35} V9 Q${dx*.35} 37 ${-16+dx*.35} 9Z`,shade);
  c.save();c.translate(dx,0);c.scale(1-yaw*.12,1);
  if(jacket){
   path('M-20 7 Q0 33 20 7 L14 116 H-14Z',cream,ink,4);
   path('M-22 3 L-35 18 -16 37 M22 3 L35 18 16 37',null,light,6);
   path('M-47 116 L-15 118 M15 118 L47 116',null,cream,4);
   oval(30,49,10,10,gold,ink,3);
   path('M-18 13 Q0 51 18 13',null,gold,4);oval(0,32,5,5,gold,ink,2);
  }else if(tee){
   path('M-23 6 Q0 41 23 6',null,cream,6);
   oval(0,65,25,25,cream);path('M-16 66 L-3 78 16 52',null,dark,8);
  }else{
   path('M-41 7 L-8 24 H8 L41 7 M-17 21 L-19 47 M17 21 L19 43',null,cream,5);
   path('M-38 100 L-26 82 H26 L38 100',dark,ink,3);
   path('M2 39 H18 L6 56 H17 L-9 79 -3 62 H-16Z',cream,ink,3);
  }
  c.restore();
  c.restore();
 }

 // --- LEG ---
 function leg(side,bob,stride,lift,footRot,kneeBend,yaw,yawFull,isProfile,isBack,isFar,tuck){
  const hipSpread=isBack?24:lerp(24,6,yawFull*yawFull);
  const footSpread=isBack?32:lerp(32,5,yawFull*yawFull);
  const hip=[160+side*hipSpread,312+bob];
  const foot=[160+side*footSpread+stride,487-lift-tuck*34];
  const kneeForward=(isProfile||yaw>.25?1:side)*(kneeBend+tuck*24+lift*.82);
  const knee=[
   lerp(hip[0],foot[0],.5)+kneeForward*.55,
   lerp(hip[1],foot[1],.5)-lift*.32-tuck*18
  ];
  const fabric=isFar?pantsFar:pants;
  for(const [col,w] of [[ink,46],[fabric,36]]){
   line(hip,knee,w,col);line(knee,foot,w-6,col);
  }
  if(!isFar)line([hip[0]-7,hip[1]+15],[knee[0]-7,knee[1]-5],5,pantsHi);

  // Shoe
  c.save();c.translate(...foot);c.rotate(footRot);
  if(isBack){
   path('M-20 -16 H20 L22 14 Q0 18 -22 14Z',isFar?mix(cream,ink,.14):cream);
   path('M-18 -14 H18 V4 H-18Z',isFar?colorFar:color,null);
   path('M-22 6 H22 V15 Q0 19 -22 15Z',cream,ink,4);
  }else{
   if(side<0&&yaw<.22)c.scale(-1,1);
   const shoeBody=isFar?mix(cream,ink,.15):cream;
   const shoeAccent=isFar?colorFar:color;
   path('M-19 -19 H15 L18 -8 Q45 -4 41 14 H-21Z',shoeBody);
   path('M-18 -14 H7 L14 4 H-19Z',shoeAccent,null);
   path('M-21 6 H42 V16 Q8 20 -21 16Z',shoeBody,ink,4);
   line([13,-6],[20,-9],4,ink);
  }
  c.restore();
 }

 // --- ARM (explicit shoulder -> elbow -> hand target) ---
 function arm(shoulder,elbow,hand,side,isFar,opts={}){
  const col=isFar?sleeveFar:sleeveColor;
  const handCol=isFar?skinFar:skin;
  const cuffCol=isFar?mix(dark,ink,.2):dark;
  for(const [strokeCol,w] of [[ink,42],[col,32]]){
   line(shoulder,elbow,w,strokeCol);
   line(elbow,hand,w-5,strokeCol);
  }
  const cuff=[hand[0]*.66+elbow[0]*.34,hand[1]*.66+elbow[1]*.34];
  if(tee){
   const mid=[(shoulder[0]+elbow[0])*.48,(shoulder[1]+elbow[1])*.48];
   line(shoulder,mid,35,isFar?colorFar:color);
  }else{
   line(cuff,hand,29,cuffCol);
  }
  if(opts.point){
   const dir=opts.pointDir??1;
   line([hand[0],hand[1]-2],[hand[0]+dir*22,hand[1]-4],14,ink);
   line([hand[0],hand[1]-2],[hand[0]+dir*22,hand[1]-4],9,handCol);
  }
  if(opts.torch){
   c.save();c.translate(hand[0]-80,hand[1]-36);
   path('M60 35 L96 17 L107 38 L70 54Z',denim);
   path('M87 18 L106 7 L120 35 L99 42Z',gold);
   line([107,12],[116,31],8,cream);
   c.restore();
  }
  if(opts.prop==='phone'){
   c.save();c.translate(hand[0],hand[1]);c.rotate(-.25);
   path('M-12 -28 H14 V10 H-12Z','#1d2738',ink,4);
   path('M-8 -22 H10 V4 H-8Z','#8ce8ff',null);
   c.restore();
  }else if(opts.prop==='cup'){
   c.save();c.translate(hand[0]+8,hand[1]-6);
   path('M-14 -16 H14 L11 16 H-11Z','#fff4db',ink,4);
   path('M13 -10 Q24 -10 24 0 Q24 10 12 10',null,ink,4);
   path('M-13 -4 H13',null,color,5);
   const st=Math.sin((opts.t??0)*4)*3;
   path(`M-4 -22 Q${-8+st} -32 -2 -40 M5 -22 Q${9-st} -32 4 -40`,null,'rgba(255,255,255,.7)',3);
   c.restore();
  }else if(opts.prop==='bag'){
   c.save();c.translate(hand[0],hand[1]+4);
   path('M-14 0 Q0 -16 14 0',null,ink,4);
   path('M-22 2 H22 L26 48 H-26Z','#e89e55',ink,4);
   path('M-14 18 H14',null,cream,4);
   c.restore();
  }else if(opts.prop==='paper'){
   c.save();c.translate(hand[0]+8,hand[1]-10);c.rotate(.15);
   path('M-16 -24 H18 V16 H-16Z','#fffdf5',ink,3.5);
   line([-9,-12],[10,-12],3,'#8a99ad');line([-9,-2],[10,-2],3,'#8a99ad');line([-9,8],[4,8],3,'#8a99ad');
   c.restore();
  }else if(opts.prop==='mic'){
   c.save();c.translate(hand[0]+4,hand[1]-10);c.rotate(.35);
   line([0,14],[0,-16],9,ink);line([0,14],[0,-16],5,'#39475c');
   oval(0,-24,11,12,'#cbd6e2',ink,4);
   line([-9,-24],[9,-24],3,ink);
   c.restore();
  }else if(opts.prop==='umbrella'){
   c.save();c.translate(hand[0],hand[1]);
   line([0,12],[0,-148],7,ink);line([0,12],[0,-148],3.5,'#c7cdd6');
   path('M-104 -138 Q0 -196 104 -138 Q52 -152 0 -138 Q-52 -152 -104 -138Z',color,ink,5);
   path('M-42 -166 Q0 -182 42 -166',null,light,4);
   c.restore();
  }else if(opts.prop==='money'){
   c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(-.18);
   path('M-22 -12 H22 V12 H-22Z','#62b56e',ink,3.5);
   oval(0,0,7,7,'#c8f0c0',ink,2);
   c.restore();
  }else if(opts.prop==='keys'){
   c.save();c.translate(hand[0]+6,hand[1]+6);
   oval(0,0,8,8,null,gold,4);
   line([0,8],[-6,24],4,'#cfd8e0');line([0,8],[7,22],4,'#b0bac4');
   c.restore();
  }else if(opts.prop==='box'){
   c.save();c.translate(hand[0]+6,hand[1]-4);
   path('M-24 -20 H24 V20 H-24Z','#c98d52',ink,4);
   line([-24,-4],[24,-4],3.5,ink);line([0,-20],[0,-4],3.5,'#e8c488');
   c.restore();
  }else if(opts.prop==='bottle'){
   c.save();c.translate(hand[0]+6,hand[1]-10);
   path('M-9 -4 H9 L11 22 H-11Z','#66c4b8',ink,3.5);
   path('M-5 -20 H5 V-4 H-5Z','#66c4b8',ink,3.5);
   path('M-6 -24 H6 V-19 H-6Z','#e86552',ink,2.5);
   c.restore();
  }
  oval(...hand,15.5,16.5,handCol,ink,5);
  if(!opts.hideThumb)oval(hand[0]-side*10,hand[1]-5,6.5,8.5,handCol,ink,3);
 }

 // Compute expressive arm pose (shoulder, elbow, hand) in torso-local coords
 const smoothstep=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};
 function evalArm(side,ctx,act){
  const {t,yaw,yawFull,isProfile,isBack,walking,running,walkWeight,step,speaking,alarm,torch,prop,jumpPhase,elapsed}=ctx;
  const shX=isBack?side*44:side*lerp(44,6,yawFull*yawFull);
  const sh=[shX,21];
  const primary=isProfile?side===-1:side===1;
  const activeProp=primary?prop:'none';
  const propOpts=activeProp&&activeProp!=='none'&&activeProp!=='torch'?{prop:activeProp,t}:{};

  const breath=Math.sin(t*2.2+index)*2.5;
  const idleEl=[shX+side*lerp(20,6,yawFull),69+breath*.4];
  const idleHa=[shX+side*lerp(24,10,yawFull),114+breath];

  if((torch||activeProp==='torch')&&primary){
   return {sh,el:[74,50],ha:[80,36],opts:{torch:true}};
  }
  if(activeProp==='umbrella'&&primary){
   return {sh,el:[shX+28,50],ha:[shX+36,12],opts:propOpts};
  }
  if(act==='phone'&&primary){
   return {sh,el:[shX+side*24,62],ha:[isProfile?44:22+yaw*16,28],opts:{prop:'phone',t,hideThumb:true}};
  }
  if(act==='punch'){
   // Anticipation wind-up -> explosive snap -> guard recovery
   const wind=smoothstep(elapsed/.11);
   const strike=smoothstep((elapsed-.11)/.11);
   const recoil=smoothstep((elapsed-.28)/.24);
   if(primary){
    const reach=lerp(lerp(shX+10,shX-18,wind),134,strike)-recoil*34;
    const ey=lerp(lerp(60,46,wind),24,strike)+recoil*16;
    const hy=lerp(lerp(56,38,wind),20,strike)+recoil*14;
    return {sh,el:[lerp(shX-8,shX+46,strike)-recoil*14,ey],ha:[reach,hy],opts:{...propOpts,hideThumb:true}};
   }
   return {sh,el:[shX-18,52],ha:[shX-4,34],opts:{hideThumb:true}};
  }
  if(act==='dodge'){
   return {sh,el:[shX+side*28,54],ha:[shX+side*14,10],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='fall'){
   const tip=smoothstep(elapsed/.32);
   const flail=Math.sin(t*14+side)*16*tip;
   return {
    sh,
    el:[lerp(idleEl[0],shX+side*38,tip),lerp(idleEl[1],24+flail*.5,tip)],
    ha:[lerp(idleHa[0],shX+side*68,tip),lerp(idleHa[1],-18+flail,tip)],
    opts:propOpts
   };
  }
  if(act==='sit'){
   return {sh,el:[shX+side*18,64],ha:[shX+side*24,106],opts:propOpts};
  }
  if(act==='crouch'){
   return {sh,el:[shX+side*24,56],ha:[shX+side*16,86],opts:propOpts};
  }
  if(act==='wave'&&primary){
   const w=Math.sin(t*11);
   const bx=isProfile?44:78;
   return {sh,el:[bx,18],ha:[bx+28+14*w,-36+4*Math.cos(t*11)],opts:propOpts};
  }
  if(act==='wave'&&!primary){
   return {sh,el:[shX+side*22,64],ha:[shX+side*4,98],opts:{}};
  }
  if(act==='point'&&primary){
   const reach=isProfile?116:128;
   return {sh,el:[shX+52,32],ha:[reach,22+2*Math.sin(t*5)],opts:{...propOpts,point:true,pointDir:1}};
  }
  if(act==='point'&&!primary){
   return {sh,el:[shX+side*20,66],ha:[shX+side*6,100],opts:{}};
  }
  if(act==='think'){
   if(primary){
    const fx=isProfile?36:14+yaw*18;
    return {sh,el:[shX+side*24,52],ha:[fx,-11+1.5*Math.sin(t*2.4)],opts:{...propOpts,hideThumb:true}};
   }
   return {sh,el:[shX+side*14,68],ha:[isProfile?16:-side*10,64],opts:{}};
  }
  if(act==='crossed'){
   const cx=isProfile?22:0;
   return {sh,el:[shX+side*22,66],ha:[cx-side*20,60+side*4],opts:{hideThumb:true}};
  }
  if(act==='celebrate'){
   const pump=Math.sin(t*10.5+side*.6);
   return {sh,el:[shX+side*34,12-pump*8],ha:[shX+side*44,-44-pump*18],opts:propOpts};
  }
  if(alarm){
   const shake=Math.sin(t*36)*2.5;
   return {sh,el:[shX+side*32,48+shake],ha:[shX+side*48,-6+shake],opts:propOpts};
  }
  if(act==='jump'){
   const u=jumpPhase>=0?jumpPhase:.45;
   const crouchEl=[shX-lerp(side*-14,22,yawFull),68], crouchHa=[shX-lerp(side*-18,36,yawFull),102];
   const airEl=[shX+side*36,16], airHa=[shX+side*52,-34];
   const landEl=[shX+side*26,58], landHa=[shX+side*34,98];
   let el,ha;
   if(u<.15){
    const k=smoothstep(u/.15);
    el=[lerp(idleEl[0],crouchEl[0],k),lerp(idleEl[1],crouchEl[1],k)];
    ha=[lerp(idleHa[0],crouchHa[0],k),lerp(idleHa[1],crouchHa[1],k)];
   }else if(u<.28){
    const k=smoothstep((u-.15)/.13);
    el=[lerp(crouchEl[0],airEl[0],k),lerp(crouchEl[1],airEl[1],k)];
    ha=[lerp(crouchHa[0],airHa[0],k),lerp(crouchHa[1],airHa[1],k)];
   }else if(u<.64){
    el=airEl;ha=airHa;
   }else if(u<.82){
    const k=smoothstep((u-.64)/.18);
    el=[lerp(airEl[0],landEl[0],k),lerp(airEl[1],landEl[1],k)];
    ha=[lerp(airHa[0],landHa[0],k),lerp(airHa[1],landHa[1],k)];
   }else{
    const k=smoothstep((u-.82)/.18);
    el=[lerp(landEl[0],idleEl[0],k),lerp(landEl[1],idleEl[1],k)];
    ha=[lerp(landHa[0],idleHa[0],k),lerp(landHa[1],idleHa[1],k)];
   }
   return {sh,el,ha,opts:propOpts};
  }
  if(act==='laugh'){
   const b=Math.sin(t*15+side*.4)*7;
   return {sh,el:[shX+side*28,62+b*.5],ha:[shX+side*10,84+b],opts:propOpts};
  }
  if(act==='sad'){
   return {sh,el:[shX+side*12,72],ha:[shX+side*8,120],opts:propOpts};
  }
  if(act==='lie'){
   return {sh,el:[shX+side*16,66],ha:[shX+side*22,110],opts:propOpts};
  }
  if(act==='hug'){
   const reach=isProfile?86:side*48;
   return {sh,el:[shX+side*28,44],ha:[isProfile?reach:shX+reach*.5,36+Math.sin(t*3)*3],opts:{...propOpts,hideThumb:true}};
  }
  if(act==='argue'){
   const jab=Math.sin(t*11+side*2.2);
   return {sh,el:[shX+side*28+jab*10,50-jab*8],ha:[shX+side*(44+jab*18)+(isProfile?26:0),34-jab*18],opts:propOpts};
  }
  if(act==='eat'&&primary){
   const bite=.5+.5*Math.sin(t*4.2);
   const mx=isProfile?44:14+yaw*16;
   return {sh,el:[shX+side*26,56],ha:[lerp(shX+side*34,mx,bite),lerp(56,-14,bite)],opts:propOpts};
  }
  if(act==='drink'&&primary){
   const sip=.5+.5*Math.sin(t*2.6);
   const mx=isProfile?48:16+yaw*16;
   return {sh,el:[shX+side*28,54],ha:[lerp(shX+side*34,mx,sip),lerp(50,-16,sip)],opts:activeProp==='none'?{prop:'cup',t}:propOpts};
  }
  if(act==='carry'){
   const cx=isProfile?54:side*18;
   return {sh,el:[shX+side*22,58],ha:[cx,52+Math.sin(t*3)*2],opts:propOpts};
  }
  if(act==='work'){
   const tap=Math.sin(t*13+side*2.4)*5;
   return {sh,el:[shX+side*24,62],ha:[shX+side*22+(isProfile?28:0),74+tap],opts:propOpts};
  }
  if(running&&walkWeight>.001){
   const ph=step*2*Math.PI;
   const sw=-side*Math.cos(ph);
   const fwd=isBack?0:lerp(side*10,34,yawFull);
   const swingX=isBack?sw*8:sw*lerp(12,28,yawFull);
   const runEl=[shX+swingX-(isBack?0:lerp(0,6,yawFull)),64-Math.max(0,sw)*10];
   const runHa=[runEl[0]+fwd+sw*(isBack?6:14),runEl[1]-14-sw*12];
   return {
    sh,
    el:[lerp(idleEl[0],runEl[0],walkWeight),lerp(idleEl[1],runEl[1],walkWeight)],
    ha:[lerp(idleHa[0],runHa[0],walkWeight),lerp(idleHa[1],runHa[1],walkWeight)],
    opts:propOpts
   };
  }
  if(walking&&walkWeight>.001){
   const ph=step*2*Math.PI;
   const sw=-side*Math.cos(ph);
   const swing=sw*(isBack?9:lerp(14,36,yawFull));
   const walkEl=[shX+side*lerp(16,2,yawFull)+swing*.46,68-Math.abs(sw)*5];
   const walkHa=[shX+side*lerp(20,6,yawFull)+swing,112-Math.max(0,sw)*14];
   return {
    sh,
    el:[lerp(idleEl[0],walkEl[0],walkWeight),lerp(idleEl[1],walkEl[1],walkWeight)],
    ha:[lerp(idleHa[0],walkHa[0],walkWeight),lerp(idleHa[1],walkHa[1],walkWeight)],
    opts:propOpts
   };
  }
  if(act==='talk'||(speaking&&act!=='sad')){
   const g1=Math.sin(t*7.2+index+side*1.4);
   const g2=Math.cos(t*4.5+side*.9);
   const amp=act==='talk'?1:0.55;
   const lift=(act==='talk'?28:14)+g1*14*amp;
   return {
    sh,
    el:[shX+side*(22+g2*6*amp),68-lift*.35],
    ha:[shX+side*(28+g1*12*amp)+(isProfile?24:0),98-lift],
    opts:propOpts
   };
  }
  // Holding a handheld prop lifts the forearm naturally
  if(activeProp&&activeProp!=='none'&&activeProp!=='bag'){
   return {sh,el:[shX+side*20,66],ha:[shX+side*34,46+Math.sin(t*2.4)*2],opts:propOpts};
  }
  return {sh,el:idleEl,ha:idleHa,opts:propOpts};
 }

 function computeArm(side,ctx){
  const targetAct=ctx.upperAction||ctx.action;
  const cur=evalArm(side,ctx,targetAct);
  if(ctx.actionBlend<1&&ctx.prevAction!==targetAct){
   const prev=evalArm(side,ctx,ctx.prevAction);
   const b=ctx.actionBlend;
   return {
    sh:cur.sh,
    el:[lerp(prev.el[0],cur.el[0],b),lerp(prev.el[1],cur.el[1],b)],
    ha:[lerp(prev.ha[0],cur.ha[0],b),lerp(prev.ha[1],cur.ha[1],b)],
    opts:cur.opts
   };
  }
  return cur;
 }

 return (t,phase,flash,pose)=>{
  const {walking=false,running=false,walkWeight=walking?1:0,turn=0,back=false,relYaw,action='idle',upperAction=null,prevAction=action,actionBlend=1,expression='auto',prop='none',emote='none',distance=0,speaking:rawSpeaking=false,mouth=null,elapsed=0,jumpPhase=-1}=pose;
  const speaking=rawSpeaking||(Number.isFinite(mouth)&&mouth>.12);
  const alarm=action==='shock'||(action==='auto'&&phase===2&&!flash);
  // Resolve 360-degree camera-relative yaw into Front/3/4, Profile, Back-3/4, or Back.
  let signedYaw=relYaw;
  if(!Number.isFinite(signedYaw)){
   signedYaw=back?Math.PI:turn*(Math.PI/2);
  }
  const absYaw=Math.abs(signedYaw);
  const isBack=absYaw>2.72;
  const isBack34=!isBack&&absYaw>1.92;
  const isProfile=!isBack&&!isBack34&&absYaw>1.22;
  const yaw=isBack?0:isBack34?.62:isProfile?1:clamp(absYaw/1.22,0,.8);
  const yawFull=isBack?0:isBack34?.62:clamp(absYaw/(Math.PI/2),0,1);
  const mirror=!isBack&&signedYaw<0;
  const stepDist=running?.66:.84;
  const step=distance/(stepDist*spec.size)+index*.48;

  // Evaluate posture for an action so transitions can blend smoothly.
  function evalBody(act){
   let bob=Math.sin(t*2.2+index)*2.2;
   let lean=0, squashY=1, squashX=1, tuck=0, headTilt=.024*Math.sin(t*2+index), bodyRot=0;
   if(running&&walkWeight>.001){
    const s2=Math.sin(step*2*Math.PI);
    bob=lerp(bob,-12*Math.abs(s2)+3,walkWeight);
    lean=.13*walkWeight;
    headTilt+=.03*Math.sin(step*2*Math.PI-.5)*walkWeight;
   }else if(walking&&walkWeight>.001){
    const limp=act==='limp';
    const cyc=step*2*Math.PI;
    bob=lerp(bob,limp?(-10*Math.max(0,Math.sin(cyc))+6):(-7*Math.sin(cyc)**2),walkWeight);
    lean=(limp?.11+.05*Math.sin(cyc):.045)*walkWeight;
    headTilt+=(limp?.06:.018)*Math.sin(cyc-.5)*walkWeight;
   }else if(act==='jump'&&jumpPhase>=0){
    const u=jumpPhase;
    if(u<.15){
     const k=Math.sin(Math.PI*(u/.15));
     bob=16*k;squashY=1-.08*k;squashX=1+.06*k;lean=.06*k;
    }else if(u<.75){
     const air=(u-.15)/.6;
     tuck=Math.sin(Math.PI*air);
     const stretch=Math.sin(Math.PI*clamp(air*2.2,0,1))*(1-tuck*.6);
     bob=-4*tuck;squashY=1+.06*stretch;squashX=1-.04*stretch;
    }else if(u<.92){
     const land=(u-.75)/.17;
     const s=Math.sin(Math.PI*land);
     bob=14*s;squashY=1-.09*s;squashX=1+.07*s;
    }
   }else if(act==='laugh'){
    bob=5*Math.sin(t*15.5);
    lean=-.035;
    headTilt+=-.09+.05*Math.sin(t*15.5-.4);
   }else if(act==='celebrate'){
    bob=-8*Math.abs(Math.sin(t*5.2));
    headTilt+=.06*Math.sin(t*10.5-.3);
   }else if(act==='sad'){
    bob=4+Math.sin(t*1.6+index)*2;
    lean=.06;headTilt+=.14;
   }else if(act==='sit'){
    bob=54+Math.sin(t*1.8+index)*1.5;
    lean=.03;
   }else if(act==='crouch'){
    bob=46+Math.sin(t*2.4+index)*1.5;
    lean=.18;
   }else if(act==='punch'){
    const wind=smoothstep(elapsed/.11);
    const strike=smoothstep((elapsed-.11)/.11);
    const recoil=smoothstep((elapsed-.28)/.24);
    bob=lerp(4,10,strike)-recoil*3;
    lean=lerp(-.08*wind,.2,strike)-recoil*.09;
   }else if(act==='dodge'){
    bob=12;lean=-.15;
   }else if(act==='fall'){
    const tip=smoothstep(elapsed/.32);
    bob=22*tip;lean=-.42*tip;
    bodyRot=(-.34+.06*Math.sin(t*12))*tip;
   }else if(act==='lie'){
    bob=64;lean=0;bodyRot=-Math.PI/2+.02*Math.sin(t*1.6+index);
   }else if(act==='argue'){
    bob=2*Math.sin(t*11);lean=.1+.04*Math.sin(t*11);headTilt+=.06*Math.sin(t*11);
   }else if(act==='hug'){
    bob=4;lean=.12;
   }else if(act==='carry'){
    bob=4+Math.sin(t*2.4)*1.5;lean=-.05;
   }else if(act==='work'){
    bob=6;lean=.1;headTilt+=.14;
   }else if(act==='point'){
    lean=.055;
   }else if(act==='shock'&&elapsed<.25){
    const pop=Math.sin(Math.PI*(elapsed/.25));
    bob=-10*pop;squashY=1+.07*pop;squashX=1-.05*pop;
   }
   // Emotional posture modulation
   const em=pose.expression;
   if(em==='fear'||em==='anxious'||em==='nervous'){
    bob+=Math.sin(t*26+index)*1.4;
    lean-=.03;
   }else if(em==='tired'){
    bob+=6;lean+=.07;headTilt+=.1;
   }else if(em==='sarcastic'){
    headTilt-=.09;
   }else if(em==='angry'){
    lean+=.05;
   }
   if(alarm)headTilt+=.07;
   else if(act==='phone')headTilt+=.16;
   else if(act==='think')headTilt-=.08;
   else if(speaking||act==='talk')headTilt+=.035*Math.sin(t*5.6+index);
   return {bob,lean,squashX,squashY,tuck,headTilt,bodyRot};
  }

  let body=evalBody(action);
  if(actionBlend<1&&prevAction!==action){
   const pb=evalBody(prevAction);
   body={
    bob:lerp(pb.bob,body.bob,actionBlend),
    lean:lerp(pb.lean,body.lean,actionBlend),
    squashX:lerp(pb.squashX,body.squashX,actionBlend),
    squashY:lerp(pb.squashY,body.squashY,actionBlend),
    tuck:lerp(pb.tuck,body.tuck,actionBlend),
    headTilt:lerp(pb.headTilt,body.headTilt,actionBlend),
    bodyRot:lerp(pb.bodyRot,body.bodyRot,actionBlend)
   };
  }
  const {bob,lean,squashX,squashY,tuck,headTilt,bodyRot}=body;

  // Secondary-motion hair sway with subtle phase lag behind body bounce
  const hairSway=(walking||running)&&walkWeight>.01
   ?Math.sin(step*2*Math.PI-.6)*(running?6.5:3.8)*walkWeight
   :Math.sin(t*2.2+index-.4)*1.3;

  c.save();
  if(mirror){c.translate(320,0);c.scale(-1,1);}
  if(Math.abs(bodyRot)>.001){c.translate(160,370);c.rotate(bodyRot);c.translate(-160,-370);}

  // Subtle foot tap when arms crossed
  const tapLift=action==='crossed'?Math.max(0,Math.sin(t*7.5))*5:0;
  const strideScale=isBack?.22:lerp(.26,1,clamp(yawFull/.65,0,1));

  function evalLeg(side,act){
   let stride=0, lift=0, footRot=0, kneeBend=0;
   if((walking||running)&&walkWeight>.001){
    const ph=(step+(side>0?.5:0))%1;
    const sw=Math.max(0,ph*2-1);
    const amp=(running?56:40)*strideScale;
    stride=(ph<.5?amp-amp*4*ph:-amp+amp*2*sw*sw*(3-2*sw))*walkWeight;
    lift=Math.sin(Math.PI*sw)*(running?50:32)*walkWeight;
    footRot=(ph<.5?lerp(.12,-.16,ph*2):lerp(-.24,.18,sw))*walkWeight;
    kneeBend=(running?24+lift*.4:12+lift*.3)*walkWeight;
   }else if(act==='sit'){
    stride=isProfile||yaw>.2?34:side*8;
    kneeBend=62;
   }else if(act==='crouch'){
    stride=side*14;kneeBend=58;
   }else if(act==='punch'){
    stride=side*28;kneeBend=24;
   }else if(act==='dodge'){
    stride=side*22;kneeBend=22;
   }else if(act==='fall'){
    const tip=smoothstep(elapsed/.32);
    if(side===1){stride=48*tip;lift=72*tip;footRot=-.45*tip;kneeBend=28*tip;}
    else{stride=-26*tip;lift=16*tip;footRot=.25*tip;kneeBend=20*tip;}
   }else if(act==='jump'&&jumpPhase>=0){
    if(jumpPhase<.15||jumpPhase>=.75&&jumpPhase<.92){kneeBend=20;}
    else if(jumpPhase>=.15&&jumpPhase<.75){footRot=.22;kneeBend=18;}
   }else if(act==='crossed'&&side===1){
    footRot=-tapLift*.03;
   }
   return {stride,lift,footRot,kneeBend};
  }

  // Compute legs (far leg first, near leg second)
  const legOrder=isProfile||isBack34||yaw>.25?[1,-1]:[-1,1];
  const legDraw=side=>{
   const isFar=(isProfile||isBack34||yaw>.25)&&side===1;
   let lg=evalLeg(side,action);
   if(actionBlend<1&&prevAction!==action){
    const pl=evalLeg(side,prevAction);
    lg={
     stride:lerp(pl.stride,lg.stride,actionBlend),
     lift:lerp(pl.lift,lg.lift,actionBlend),
     footRot:lerp(pl.footRot,lg.footRot,actionBlend),
     kneeBend:lerp(pl.kneeBend,lg.kneeBend,actionBlend)
    };
   }
   leg(side,bob,lg.stride,lg.lift,lg.footRot,lg.kneeBend,yaw,yawFull,isProfile,isBack,isFar,tuck);
  };

  // Compute arms (upperAction runs independently from locomotion when specified!)
  const torchFlag=(flash&&luna&&action==='auto'||prop==='torch')&&!isBack&&!isBack34;
  const armCtx={t,yaw,yawFull,isProfile,isBack,walking,running,walkWeight,step,action,upperAction,prevAction,actionBlend,speaking,alarm,torch:torchFlag,prop,jumpPhase,elapsed};
  const armLeft=computeArm(-1,armCtx);
  const armRight=computeArm(1,armCtx);

  // Draw far leg
  legDraw(legOrder[0]);

  // Upper body transform
  const torsoX=160+6*walkWeight;
  const torsoY=192+bob;

  // Draw far arm BEHIND torso when turned (3/4, profile, or back-3/4):
  // when facing +x, side===1 is the far shoulder and side===-1 is the near shoulder.
  const turned=isProfile||isBack34||yaw>.2;
  const keepFarFront=!isBack34&&(action==='think'||action==='crossed'||action==='talk'||action==='phone'||action==='dodge'||action==='punch'||action==='hug'||action==='argue'||action==='eat'||action==='drink'||action==='carry'||action==='work'||upperAction==='wave'||upperAction==='point'||upperAction==='talk'||upperAction==='phone'||torchFlag||prop!=='none');
  if(turned&&!keepFarFront){
   c.save();c.translate(torsoX,torsoY);c.rotate(lean);c.scale(squashX,squashY);
   arm(armRight.sh,armRight.el,armRight.ha,1,true,armRight.opts);
   c.restore();
  }

  // Draw near leg
  legDraw(legOrder[1]);

  // Draw torso, long hair behind torso, head, and near/front arms
  c.save();
  c.translate(torsoX,torsoY);
  c.rotate(lean);
  c.scale(squashX,squashY);

  // Long hair behind torso (for front & 3/4)
  if(style==='long'&&!isBack&&!isBack34&&!isProfile){
   c.save();c.translate(hairSway-yaw*10,0);
   path('M-68 -87 Q-84 -2 -76 42 Q0 72 77 42 L66 -90Z',hair);
   c.restore();
  }

  // In front/back view, draw non-crossed arms behind torso unless overlay gestures or props
  const frontOverlay=!isBack&&(action==='crossed'||action==='think'||action==='talk'||action==='laugh'||action==='phone'||action==='dodge'||action==='punch'||action==='hug'||action==='argue'||action==='eat'||action==='drink'||action==='carry'||action==='work'||prop!=='none');
  if(!turned&&!frontOverlay){
   arm(armLeft.sh,armLeft.el,armLeft.ha,-1,false,armLeft.opts);
   arm(armRight.sh,armRight.el,armRight.ha,1,false,armRight.opts);
  }

  torso(yaw,isProfile,isBack,isBack34);

  // Head
  c.save();
  const headX=isProfile?4:isBack34?-2:yaw*8;
  const headBob=bob*.32+(speaking||action==='talk'?2.2*Math.sin(t*11+index):0);
  c.translate(headX,-79+headBob);
  c.rotate(headTilt);

  if(isBack)headBack(hairSway);
  else if(isBack34)headBack34(hairSway);
  else if(isProfile)headProfile(t,alarm,pose,hairSway);
  else headFront34(t,alarm,pose,yaw,hairSway);
  c.restore();

  // Foreground arms (near arm in 3/4, profile & back-3/4, plus foreground gestures)
  if(turned){
   if(keepFarFront)arm(armRight.sh,armRight.el,armRight.ha,1,false,armRight.opts);
   arm(armLeft.sh,armLeft.el,armLeft.ha,-1,false,armLeft.opts);
  }else if(frontOverlay){
   arm(armLeft.sh,armLeft.el,armLeft.ha,-1,false,armLeft.opts);
   arm(armRight.sh,armRight.el,armRight.ha,1,false,armRight.opts);
  }

  c.restore();
  c.restore();
  drawEmote(emote,t,113+bob);
 };
}

export function character(spec,index){
 const cv=document.createElement('canvas');cv.width=640;cv.height=1024;const c=cv.getContext('2d');c.scale(2,2);
 let baseSpec=spec, outfitKey='';
 let draw=model(c,spec,index);
 const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;map.minFilter=map.magFilter=THREE.LinearFilter;map.generateMipmaps=false;
 const material=new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,alphaTest:.025});
 const sprite=new THREE.Sprite(material);sprite.scale.set(1.74,2.79,1);sprite.center.set(.5,0);
 const shadow=new THREE.Mesh(new THREE.CircleGeometry(.64,24),new THREE.MeshBasicMaterial({color:'#15232c',transparent:true,opacity:.27,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.scale.set(1,.55,1);shadow.position.y=.155;
 let custom=null;
 const update=(t,phase,power,flash,pose)=>{
  if(pose?.outfit){
   const o=pose.outfit;
   const nextKey=o.changed?[o.outfit,o.color,o.pants,o.cap,o.glasses,o.earrings].join('|'):'';
   if(nextKey!==outfitKey){
    outfitKey=nextKey;
    draw=model(c,o.changed?{...baseSpec,...o}:baseSpec,index);
   }
  }
  c.clearRect(0,0,320,512);
  if(custom)c.drawImage(custom,0,0,320,512);
  else draw(t,phase,flash,pose);
  const illuminated=flash||pose?.lit;
  material.color.set('#ffffff').multiplyScalar(custom?1:.55+.45*Math.max(power,illuminated?.86:0));
  map.needsUpdate=true;
 };
 return {sprite,shadow,update,configure(next){baseSpec=next;outfitKey='';draw=model(c,next,index)},setImage(img){custom=img;map.needsUpdate=true;}};
}
