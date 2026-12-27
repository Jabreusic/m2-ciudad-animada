// Face controls are local to the head. Keep a single outline for each
// feature throughout a transition, including when the camera turns.
const blend=(a,b,u)=>a+(b-a)*u;
function controls(m,act,profile,side){
 const fear=['terrified','fear','shock','betrayed'].includes(m);
 const sad=['sad','cry','tired','melancholy','heartbroken'].includes(m);
 const tense=['angry','creepy','battleCry','determined'].includes(m);
 const narrow=['sarcastic','suspicious','tired','melancholy'].includes(m);
 const worried=['anxious','nervous'].includes(m);
 const tiny=m==='creepy'||m==='terrified';
 const blush=m==='shy'||m==='inLove';
 const closed=m==='laugh'||(m==='wink'&&(profile||side===1));
 let brow=profile?[-19,-23,-18]:[-20,-25,-20];
 if(tense)brow=profile?[-23,-18.5,-14]:[-15,-20,-25];
 else if(fear)brow=profile?[-25,-28,-21]:[-26,-27,-20];
 else if(m==='confused')brow=side>0?[-27,-28,-22]:[-16,-19,-17];
 else if(sad||worried)brow=profile?[-17,-24,-25]:[-25,-23,-16];
 else if(narrow)brow=side>0?[-19,-27,-21]:[-16,-16,-16];
 else if(act==='think'&&side>0)brow=[-25,-29,-23];
 else if(act==='crossed'&&side>0)brow=[-22,-26,-18];
 return {
  inner:brow[0],arc:brow[1],outer:brow[2],
  height:closed?.5:fear?17:narrow?10:14,
  pupil:tiny?2.6:fear?4.8:blush?6.5:7.6,
  iris:tiny?3.6:fear||narrow?7.5:12,
  lid:+narrow,tear:+(m==='cry'||m==='heartbroken'),blush:+blush,
  gaze:act==='think'?-4.5:sad?2.5:0,closed:+closed
 };
}
export function eyeMotion(from,to,u,profile,side){
 const b=controls(to.mood,to.action,profile,side);
 if(u>=1)return b;
 const a=controls(from.mood,from.action,profile,side);
 for(const key in b)b[key]=blend(a[key],b[key],u);
 return b;
}

// Lip width, corner height, curvature, opening, asymmetric lift and teeth.
function lips({mood:m,action:act,speaking},voice){
 if(speaking||act==='talk'){
  const smile=m==='happy'||m==='laugh';
  return [12+voice*5,smile?44:47,smile?4:0,1+voice*11,0,1];
 }
 if(['terrified','battleCry'].includes(m))return [13,49,0,16,0,1];
 if(['shock','betrayed','fear'].includes(m))return [9,49,0,12,0,0];
 if(m==='laugh'||m==='happy'||act==='celebrate')return [19,44,5,m==='laugh'?12:10,0,1];
 if(['sad','cry','heartbroken','tired','melancholy'].includes(m))return [13,54,-6,0,0,0];
 if(m==='angry')return [15,53,-5,0,0,0];
 if(m==='smirk'||m==='sarcastic')return [16,46,4,0,4,0];
 if(m==='possessed'||m==='creepy')return [25,39,12,3,0,1];
 if(m==='shy'||m==='inLove')return [11,46,4,0,0,0];
 if(m==='auto'&&act!=='think'&&act!=='crossed')return [19,42,8,7,1,1];
 return [12,48,m==='confused'?-2:0,0,m==='confused'?2:0,0];
}
export function mouthMotion(from,to,u,voice=0){
 const a=lips(from,voice),b=lips(to,voice);
 return b.map((v,i)=>blend(a[i],v,u));
}
