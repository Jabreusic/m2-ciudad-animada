// Face controls are local to the head. Keep a single outline for each
// feature throughout a transition, including when the camera turns.
const blend=(a,b,u)=>a+(b-a)*u;

function controls(m,act,profile,side,face){
 const fear=['terrified','fear','shock','betrayed','jawDrop','eyePop'].includes(m);
 const sad=['sad','cry','tired','melancholy','heartbroken','exhausted'].includes(m);
 const tense=['angry','creepy','battleCry','determined','evilGrin','disgusted'].includes(m);
 const narrow=['sarcastic','suspicious','tired','melancholy','deadpan','cringe','exhausted'].includes(m);
 const worried=['anxious','nervous'].includes(m);
 const tiny=m==='creepy'||m==='terrified'||m==='eyePop';
 const blush=m==='shy'||m==='inLove';
 const closed=m==='laugh'||(m==='wink'&&(profile||side===1))||m==='cringe';
 const pop=m==='eyePop'||m==='jawDrop';
 const deadpan=m==='deadpan';

 let brow=profile?[-19,-23,-18]:[-20,-25,-20];
 if(m==='evilGrin')brow=profile?[-25,-20,-13]:[-13,-21,-28];
 else if(m==='disgusted')brow=profile?[-20,-17,-15]:(side>0?[-15,-22,-19]:[-18,-15,-14]);
 else if(m==='cringe')brow=profile?[-20,-24,-19]:[-24,-20,-16];
 else if(deadpan)brow=profile?[-16,-16,-16]:[-16,-16,-16];
 else if(m==='exhausted')brow=profile?[-16,-20,-23]:[-23,-20,-15];
 else if(m==='starstruck')brow=profile?[-25,-28,-22]:[-25,-28,-22];
 else if(tense)brow=profile?[-23,-18.5,-14]:[-15,-20,-25];
 else if(fear)brow=profile?[-26,-30,-22]:[-27,-29,-21];
 else if(m==='confused'||act==='eyebrowRaise')brow=side>0?[-28,-30,-23]:[-15,-17,-16];
 else if(sad||worried)brow=profile?[-17,-24,-25]:[-25,-23,-16];
 else if(narrow)brow=side>0?[-19,-27,-21]:[-16,-16,-16];
 else if(act==='think'&&side>0)brow=[-25,-29,-23];
 else if(act==='crossed'&&side>0)brow=[-22,-26,-18];

 // Incorporate character's baseline brow & eye personality when provided
 const browShape=face?.browShape||'natural';
 if(browShape==='arched'){brow=[brow[0],brow[1]-3.5,brow[2]+1];}
 else if(browShape==='flat'){const avg=(brow[0]+brow[1]+brow[2])/3;brow=[avg+1,avg,avg+1];}
 else if(browShape==='angled'){brow=[brow[0]+3,brow[1],brow[2]-4];}
 else if(browShape==='bushy'){brow=[brow[0]+2,brow[1]+1,brow[2]+2];}

 const eyeShape=face?.eyeShape||'round';
 const baseLid=eyeShape==='hooded'?.48:eyeShape==='droopy'?.38:eyeShape==='narrow'?.42:0;
 const shapeHeight=eyeShape==='wide'?1.16:eyeShape==='narrow'?.74:eyeShape==='hooded'?.88:eyeShape==='sharp'?.9:1;

 let height=closed?.5:pop?19.5:fear?17:deadpan?9.5:narrow?10:14;
 height=Math.max(.5,height*shapeHeight);

 return {
  inner:brow[0],arc:brow[1],outer:brow[2],
  height,
  pupil:tiny?2.6:pop?3.2:fear?4.8:blush?6.5:m==='starstruck'?8.2:7.6,
  iris:tiny?3.6:pop?5.2:fear||narrow?7.5:12,
  lid:Math.max(narrow?1:0,deadpan?1:0,m==='exhausted'?.85:0,baseLid*(pop||fear?.15:1)),
  tear:+(m==='cry'||m==='heartbroken'),
  blush:+blush,
  gaze:act==='think'?-4.5:sad?2.5:deadpan?0:0,
  closed:+closed,
  pop:pop?1:0
 };
}

export function eyeMotion(from,to,u,profile,side,face=null){
 const b=controls(to.mood,to.action,profile,side,face);
 if(u>=1)return b;
 const a=controls(from.mood,from.action,profile,side,face);
 for(const key in b)b[key]=blend(a[key],b[key],u);
 return b;
}

// Lip width, corner height, curvature, opening, asymmetric lift and teeth.
// Speaking shapes vary authentically by emotion & character mouth structure
// so two talking characters never share the same generic oval mouth.
function lips({mood:m,action:act,speaking},voice,face){
 const mw=face?.mouthWidth??1;
 const lipBias=face?.lipShape==='wide'?1.15:face?.lipShape==='thin'?.92:face?.lipShape==='smirk'?1.04:1;
 const ws=mw*lipBias;

 if(speaking||act==='talk'){
  if(m==='angry'||m==='battleCry')return [(15+voice*6)*ws,50,-4,2+voice*13,1.5,1];
  if(m==='sad'||m==='cry'||m==='heartbroken'||m==='melancholy')return [(11+voice*4)*ws,53,-5,.8+voice*7,0,0];
  if(m==='sarcastic'||m==='smirk')return [(14+voice*4)*ws,47,3,.8+voice*7,4.5,1];
  if(m==='evilGrin')return [(20+voice*5)*ws,43,9,1.5+voice*9,2.5,1];
  if(m==='shock'||m==='fear'||m==='terrified'||m==='jawDrop'||m==='eyePop')return [(10+voice*4)*ws,49,0,4+voice*13,0,0];
  if(m==='deadpan'||m==='tired'||m==='exhausted')return [(11+voice*3)*ws,50,-1,.6+voice*5,0,0];
  if(m==='disgusted'||m==='cringe')return [(14+voice*4)*ws,51,-3,1+voice*6,-3.5,1];
  const smile=m==='happy'||m==='laugh'||m==='starstruck'||act==='bellyLaugh';
  return [(12+voice*5)*ws,smile?44:47,smile?4.5:0,1+voice*11,face?.lipShape==='smirk'?2.5:0,1];
 }
 if(m==='jawDrop')return [14*ws,51,1,21,0,1];
 if(m==='eyePop')return [11*ws,50,0,15,0,0];
 if(m==='deadpan')return [14*ws,50,0,0,0,0];
 if(m==='disgusted')return [15*ws,53,-7,3,-4,1];
 if(m==='cringe')return [18*ws,49,-2,5,0,1];
 if(m==='evilGrin')return [23*ws,41,10,5,2,1];
 if(m==='exhausted')return [14*ws,52,-4,8,0,0];
 if(m==='starstruck')return [18*ws,44,7,11,0,1];
 if(['terrified','battleCry'].includes(m))return [13*ws,49,0,16,0,1];
 if(['shock','betrayed','fear'].includes(m))return [9*ws,49,0,12,0,0];
 if(m==='laugh'||m==='happy'||act==='celebrate'||act==='bellyLaugh')return [19*ws,44,5,m==='laugh'||act==='bellyLaugh'?14:10,0,1];
 if(['sad','cry','heartbroken','tired','melancholy'].includes(m))return [13*ws,54,-6,0,0,0];
 if(m==='angry')return [15*ws,53,-5,0,0,0];
 if(m==='smirk'||m==='sarcastic')return [16*ws,46,4,0,4,0];
 if(m==='possessed'||m==='creepy')return [25*ws,39,12,3,0,1];
 if(m==='shy'||m==='inLove')return [11*ws,46,4,0,0,0];
 if(m==='auto'&&act!=='think'&&act!=='crossed')return [19*ws,42,8,7,1,1];
 return [12*ws,48,m==='confused'?-2:0,0,m==='confused'?2:(face?.lipShape==='smirk'?2.5:0),0];
}

export function mouthMotion(from,to,u,voice=0,face=null){
 const a=lips(from,voice,face),b=lips(to,voice,face);
 return b.map((v,i)=>blend(a[i],v,u));
}
