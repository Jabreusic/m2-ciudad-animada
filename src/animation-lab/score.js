import {solveAnatomicalArm,buildTorsoFrame} from './arm-ik.js';

export const scenes=[
 ['walk','Paso y transferencia de peso',['chris']],
 ['talk','Tres voces · reacción en silencio',['ciwa','joan','yeya']],
 ['look','Mirada y giro',['lia']],
 ['motorcycle','Ciwa · órbita de 360°',['ciwa']],
 ['car','Joan al volante',['joan']],
 ['guitar','Japosai · ensayo',['japosai']],
 ['hug','Reencuentro',['alex','joan']],
 ['sit','Tomar asiento',['ciwa']],
 ['gag','El susto',['ciwa','japosai']],
 ['impact','Golpe de efecto',['chris','alex']],
 ['dance','A contratiempo',['lia','joan']],
 ['props','Brindis y llamada',['alex','ciwa','joan']],
 ['emotion','Disimular la deuda',['ciwa']],
 ['episode','Cap. 3 · El artista revelación',['ciwa','joan','alex']]
].map(([id,title,actors])=>({id,title,actors,duration:id==='episode'?10.458334:10,seed:23}));

const {sin,cos,PI}=Math;
export function ease(u){u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)}
export const windowAt=(t,a,b,d=.45)=>ease((t-a)/d)*ease((b-t)/d);
export function step(t,side){
  const phase=(t+(side>0?.5:0))%1, swing=Math.max(0,phase*2-1);
  // Heel-strike on landing (phase near 0), flat stance (0.08..0.38), toe-off before lift (0.38..0.5)
  const heelStrike=-.24*Math.max(0,1-phase/.10);
  const toeOff=.28*Math.max(0,Math.min(1,(phase-.36)/.14))*(swing===0?1:Math.max(0,1-swing*2.2));
  const airPitch=-.18*sin(PI*swing);
  return {
    lock:1,
    pinX:160+112*(.25-phase+ease(swing)),
    allowLift:true,
    liftY:22*sin(PI*swing)**2,
    roll:swing>0?airPitch:heelStrike+toeOff
  };
}
export function voiceEnvelope(samples,rate,t){
  let energy=0,n=0;
  for(let i=Math.max(0,Math.floor((t-.025)*rate));i<Math.min(samples.length,(t+.045)*rate);i++){
    energy+=samples[i]**2;n++;
  }
  return Math.min(1,Math.sqrt(energy/(n||1))*6);
}
export function voiceZcr(samples,rate,t){
  let cross=0,n=0;
  const s=Math.max(1,Math.floor((t-.025)*rate)),e=Math.min(samples.length,(t+.045)*rate);
  for(let i=s;i<e;i++){
    if((samples[i]>=0)!==(samples[i-1]>=0))cross++;
    n++;
  }
  return n?cross/n:0;
}
export function cueAt(scene,t,cap){
  if(scene.id==='episode')return cap.captions.find(c=>t>=c.start&&t<c.end)??cap.captions.at(-1);
  if(scene.id==='talk'){
    const i=Math.min(2,Math.floor(t/3.34));
    return {speaker:cap.characters.findIndex(c=>c.id===scene.actors[i]),start:i*3.34,end:i*3.34+3.12,
      text:['¿Quién pidió la cuenta?','Yo creí que tú invitabas.','¿Y ustedes trajeron dinero?'][i]};
  }
}
const makeArmSolver=(posture='open')=>({skel,shoulder,target,fkEnd,len1,len2,side,chestYaw,pelvisPos,collarPos,chestBasis,mix,softRatio})=>
  solveAnatomicalArm({
    shoulder,target,fkEnd,len1,len2,side,chestYaw,
    torso:buildTorsoFrame(skel,pelvisPos,collarPos,chestBasis,chestYaw),
    mix,posture,softRatio
  });

export function direct(scene,t,i,spec,index,skel,cue){
  const {id,actors}=scene, n=actors.length;
  const side=i===0?1:-1, rhythm=1.7+index*.135;
  const beat=sin(t*rhythm+index+scene.seed*.13);
  const speaking=cue?.speaker===index&&t<cue.end-(cue.pauseAfter||0);
  const p={relYaw:n===1?0:side*.37,expression:'neutral',
    armDirectives:{left:{solver:makeArmSolver('open')},right:{solver:makeArmSolver('open')}},
    speaking,headTilt:beat*.032,holdAmp:.48};
  const [L,R]=['left','right'];
  const hand=(name,x,y,extra={})=>{
    const {posture='open',...rest}=extra;
    p.armDirectives[name]={target:[x,y],solver:makeArmSolver(posture),...rest};
  };
  let x=480+(i-(n-1)/2)*(n===3?262:290);
  const y=skel.hipY;
  if(cue){
    const dt=t-cue.start, turn=actors.indexOf(scene.speakerId);
    const toward=Math.sign(turn-i);
    // Stagger silent listeners slightly so reactions feel organic instead of synchronized robots
    const reactDelay=0.16+0.14*(i%2);
    const reaction=windowAt(dt,reactDelay,Math.max(reactDelay+0.4,cue.end-cue.start-0.1),0.32);
    const cueMood=cue.expressions?.[index]||'happy';
    const isAngry=cueMood==='angry', isAnxious=cueMood==='anxious';
    const listenerMood=id==='episode'
      ? (cue.id==='e3p02'&&spec.id==='joan'?'anxious':cue.id==='e3p03'&&spec.id==='ciwa'?'anxious':'surprised')
      : (i===2?'serious':'surprised');
    Object.assign(p,{action:cue.actions?.[index]||'idle',cueElapsed:dt,cueDuration:cue.end-cue.start,cueText:cue.text,
      gazeX:speaking?(toward||beat)*1.8:toward*4.8,
      headYaw:speaking?(toward||side)*.26:toward*.62,
      expression:speaking?cueMood:listenerMood,
      faceBlend:speaking?ease(dt/.20):reaction*.82,prevExpression:'neutral',
      browRaiseL:speaking?(isAngry?-2.5:isAnxious?5.5:3.5*beat):(listenerMood==='anxious'?5*reaction:5.5*reaction),
      browRaiseR:speaking?(isAngry?-2.5:isAnxious?4.5:2.0*beat):(listenerMood==='serious'?-1.5*reaction:4*reaction),
      squint:speaking?(isAngry?.34:0):(listenerMood==='serious'?.26*reaction:0),
      headNod:speaking?(isAngry?.22*sin(10*t):.14*sin(7*t)):reaction*(listenerMood==='anxious'?.08*sin(5*t):.09),
      headTilt:speaking?side*(isAnxious?-.08:.05)*beat:toward*-.09*reaction,
      chestBend:speaking?(isAngry?.11*ease(dt/.25):.04*beat):reaction*(listenerMood==='anxious'?-.06:.06)*side,
      shoulderLiftL:speaking&&isAnxious?8*ease(dt/.25):0,
      shoulderLiftR:speaking&&isAnxious?8*ease(dt/.25):(!speaking&&listenerMood==='anxious'?7*reaction:0),
      weightBias:speaking?side*.22*sin(t*2.4):-toward*.18*reaction});
    if(speaking){
      const gestMix=windowAt(t,cue.start+.05,cue.end-.1,.25);
      if(isAngry){
        // Open emphatic outward gestures at true forearm reach: elbows hang DOWN & OUTWARD with 100% temporal continuity!
        hand(L,62+10*sin(t*8),y-64+10*cos(t*8),{ikMix:gestMix,gesture:'point',posture:'open'});
        hand(R,272+10*sin(t*7),y-58+10*sin(t*7),{ikMix:gestMix,gesture:'open',posture:'open'});
      }else{
        hand(R,256+14*beat,y-58+16*sin(t*5.5),{ikMix:gestMix,gesture:'talk',posture:'open'});
      }
    }
    if(cue.props?.[index]==='phone'){
      hand(L,142,y-64+4*sin(t*3),{prop:'phone',gesture:'grip',posture:'reachAcross',forceFront:true});
    }
  }
  switch(id){
    case 'walk':{
      // Upright athletic walk cycle: passing pose rises tall, contact/down dips cleanly, natural backward profile elbows!
      x=88+78.4*t;
      const stride=2*PI*t;
      Object.assign(p,{action:'right',relYaw:1.30,
        pelvisY:-1.2+3.4*cos(2*stride),
        pelvisTilt:.03*sin(stride),
        chestBend:.055+.025*sin(2*stride),
        chestYaw:1.24+.16*sin(stride),
        headYaw:1.30,
        headNod:.045*cos(2*stride),
        expression:'happy',
        footDirectives:{left:step(t,-1),right:step(t,1)}});
      for(const s of [-1,1]){
        const swing=cos(stride+(s>0?PI:0));
        hand(s<0?L:R,162+34*swing,y-6-10*Math.max(0,swing),{posture:'profileSwing',gesture:'relaxed'});
      }
      break;
    }
    case 'look':{
      // True eye-lead -> 3/4 -> profile -> natural full upper-body & back-of-head (giro de nuca) -> left 3/4 turnaround!
      const turnRight=windowAt(t,.9,5.0,.95);
      const deepNuca=windowAt(t,2.1,4.4,.75);
      const turnLeft=windowAt(t,5.3,8.9,.95);
      const yaw=1.42*turnRight+1.26*deepNuca-1.18*turnLeft;
      p.headYaw=yaw;
      p.gazeX=5.2*(windowAt(t,.45,4.8,.45)-windowAt(t,4.9,8.7,.45));
      // Chest turns past 90° during deep nuca so torso back shows naturally (no owl-neck buttons on back!)
      p.chestYaw=.65*turnRight+1.28*deepNuca-.52*turnLeft;
      p.pelvisYaw=.32*turnRight+.66*deepNuca-.24*turnLeft;
      p.footDirectives={left:{lock:1,pinX:144,liftY:0},right:{lock:1,pinX:176,liftY:0}};
      p.headTilt=.08*turnRight-.09*turnLeft;
      p.browRaiseR=6*windowAt(t,5.6,8.4,.4);
      p.expression=t>5.4&&t<8.8?'happy':'neutral';
      p.faceBlend=windowAt(t,5.4,8.8,.35);
      break;
    }
    case 'guitar':{
      // Soulful guitar groove: elbows stay naturally outside torso (never crossing neck!), strumming & fretting aligned!
      const groove=t*PI*2.4;
      const strum=sin(t*13.5);
      const fretShift=sin(t*2.4);
      p.pelvisY=3.5+4.2*cos(groove*2);
      p.pelvisX=7*sin(groove);
      p.chestBend=.065*sin(groove-.35);
      p.headNod=.14*sin(groove*2);
      p.headTilt=.09*cos(groove);
      p.expression='happy';
      p.squint=.22*windowAt(t,3.4,6.4,.6);
      p.blink=windowAt(t,4.2,5.4,.28)*.92;
      hand(L,132+8*cos(t*13.5),y-18+14*strum,{posture:'open',forceFront:true,gesture:'open'});
      hand(R,242+18*fretShift,y-46-4*fretShift,{posture:'open',forceFront:true,gesture:'grip'});
      break;
    }
    case 'hug':{
      // Anticipation (arms open wide) -> foot-locked step in -> warm cheek-to-shoulder embrace (ZERO head clip!) -> back-pat -> release
      const openArms=windowAt(t,.35,1.8,.42);
      const u=windowAt(t,1.15,8.75,1.45);
      const hold=windowAt(t,2.4,7.4,.6);
      const pat=hold*sin(t*7.5);
      x=480+(i===0?-148:148)+side*72*u;
      p.relYaw=side*(.48+.68*u);
      p.chestBend=side*(.035*u-.05*openArms)+side*.015*sin(t*3)*hold;
      p.pelvisY=3*u+2*sin(t*3)*hold;
      p.footDirectives={};
      for(const [j,slot] of [L,R].entries()){
        const phase=Math.min(1,Math.max(0,2*u-j));
        p.footDirectives[slot]={lock:1,pinX:160+side*(72/.85)*(ease(phase)-u)+(j?13:-13),
          allowLift:true,liftY:16*sin(PI*phase)**2};
      }
      p.expression='happy';
      p.headTilt=-side*(.11*u-.05*openArms);
      p.headYaw=side*(.48+.42*u);
      const nearArm=i?R:L, farArm=i?L:R;
      const armMix=Math.max(openArms,u);
      const blend=u/(armMix+1e-6);
      const nearX=160+side*(68*(1-blend)+76*blend);
      const nearY=y-56*(1-blend)-(68-16*i-5*pat)*blend;
      const farX=160+side*(-44*(1-blend)+64*blend);
      const farY=y-50*(1-blend)-46*blend;
      hand(nearArm,nearX,nearY,{ikMix:armMix,gesture:'open',posture:'profileSwing',forceFront:true});
      hand(farArm,farX,farY,{ikMix:armMix,gesture:u>.3?'relaxed':'open',posture:'profileSwing',forceFront:false});
      break;
    }
    case 'sit':{
      // Glance -> forward anticipation lean -> feet planted ahead of chair -> rest cleanly on cushion -> relaxed seated idle -> stand up
      const prepSit=windowAt(t,.6,2.1,.45);
      const u=windowAt(t,1.1,8.8,1.35);
      const seated=windowAt(t,2.3,7.6,.5);
      const prepStand=windowAt(t,7.2,8.7,.45);
      p.relYaw=1.18;
      p.pelvisY=skel.legSpan*.44*u;
      p.pelvisX=-26*u+8*(prepSit+prepStand);
      p.chestBend=.28*sin(PI*u)+.06*sin(t*1.8)*seated;
      p.headTilt=-.14*sin(PI*u)+.08*sin(t*1.2)*seated;
      p.gazeX=3.5*sin(t*1.3)*seated;
      p.footDirectives={
        left:{lock:1,pinX:178,liftY:0,roll:.08*sin(t*4)*seated},
        right:{lock:1,pinX:192,liftY:0,roll:0}
      };
      hand(L,182+12*u,y+4+skel.legSpan*.24*u,{ikMix:u,gesture:'relaxed',posture:'profileSwing'});
      hand(R,196+8*u,y+8+skel.legSpan*.24*u,{ikMix:u,gesture:'relaxed',posture:'profileSwing'});
      p.action=u>.96?'sit':'idle';
      break;
    }
    case 'dance':{
      // Smooth upbeat counter-tempo partner choreography (zero sharp vertical spikes!)
      const phase=t*PI*1.65-.65*i;
      p.pelvisX=16*sin(phase);
      p.pelvisY=6+5.5*cos(2*phase);
      p.weightBias=.45*sin(phase);
      p.chestBend=.14*sin(phase-.45);
      p.chestYaw=.24*sin(phase);
      p.headTilt=.13*cos(phase);
      p.headYaw=side*.28+.18*sin(phase);
      p.expression='happy';
      p.footDirectives={
        left:{lock:1,pinX:136,liftY:0,roll:.18*Math.max(0,sin(phase))},
        right:{lock:1,pinX:184,liftY:0,roll:.18*Math.max(0,-sin(phase))}
      };
      for(const s of [-1,1]){
        const arc=sin(phase+(s>0?0:PI));
        hand(s<0?L:R,160+s*(84+10*cos(phase)),y-54-34*arc,{gesture:arc>.25?'peace':'open',posture:'open'});
      }
      break;
    }
    case 'gag':{
      // Classic cartoon "El susto": Ciwa creeps in -> jumps out "BOO!" -> Japosai airborne cartoon jump & recoil -> glare vs laugh!
      const dt=t-5.0;
      const creep=windowAt(t,.8,4.6,.9);
      const pounce=windowAt(dt,-.35,1.2,.25);
      const shock=windowAt(dt,0,2.5,.18);
      const air=windowAt(dt,.12,.72,.16);
      const after=windowAt(t,7.3,9.6,.5);
      p.relYaw=side*.98;
      if(i===0){
        const travel=52*creep+46*pounce;
        x+=travel;
        p.pelvisY=10*creep-8*pounce+4*Math.abs(sin(t*9))*after;
        p.chestBend=.16*creep+.20*pounce-.12*after;
        p.squashY=1-.08*creep+.08*pounce;
        p.expression=after>.2?'laugh':pounce>.1?'surprised':'happy';
        p.faceBlend=Math.max(creep,pounce,after);
        p.footDirectives={};
        for(const [j,slot] of [R,L].entries()){
          const u=travel/98, ph=Math.min(1,Math.max(0,2*u-j));
          p.footDirectives[slot]={lock:1,pinX:160+(j?-15:15)+(98*ease(ph)-travel)/.85,allowLift:true,liftY:20*sin(PI*ph)**2};
        }
        hand(R,268+18*pounce,y-96-18*pounce,{ikMix:Math.max(pounce,after*.4),gesture:'open',posture:'profileSwing'});
        hand(L,244+12*pounce,y-86-22*pounce,{ikMix:pounce,gesture:'open',posture:'profileSwing'});
      }else{
        const squashPre=windowAt(dt,-.05,.18,.08);
        const travel=76*shock;
        x+=travel;
        p.pelvisY=16*squashPre-42*air+12*shock*(1-air);
        p.squashY=1-.10*squashPre+.12*air-.06*windowAt(dt,.68,1.1,.15);
        p.chestBend=.30*shock-.10*after;
        p.headTilt=shock*.24*sin(15*dt);
        p.browRaiseL=9*shock-3*after;p.browRaiseR=9*shock-3*after;
        p.expression=after>.25?'angry':'surprised';
        p.prevExpression='neutral';
        p.faceBlend=Math.max(shock,after);
        p.footDirectives={};
        for(const [j,slot] of [R,L].entries()){
          const u=travel/76, ph=Math.min(1,Math.max(0,2*u-j));
          const jumpLift=42*air;
          p.footDirectives[slot]={lock:1,pinX:160+(j?-18:18)+(76*ease(ph)-travel)/.85,
            allowLift:true,liftY:Math.max(jumpLift,22*sin(PI*ph)**2)};
        }
        hand(L,108,y-114-16*air,{ikMix:shock,gesture:'open',posture:'profileSwing'});
        hand(R,228,y-134-18*air,{ikMix:shock,gesture:'open',posture:'profileSwing'});
      }
      break;
    }
    case 'impact':{
      // Crisp anticipation coil -> explosive fist punch at t=4.00s synced to SFX -> dynamic recoil & recovery!
      const dt=t-4.0;
      const prep=windowAt(dt,-1.15,-.05,.35);
      const drive=windowAt(dt,-.18,.85,.18);
      const shock=windowAt(dt,0,2.7,.18);
      p.relYaw=side*.98;
      const distance=i?78:98;
      const travel=i?shock*distance:drive*distance;
      x+=travel;
      p.pelvisX=i?10*shock:-24*prep;
      p.pelvisY=i?8*shock:10*prep-4*drive;
      p.footDirectives={};
      for(const [j,slot] of [R,L].entries()){
        const u=travel/distance, ph=Math.min(1,Math.max(0,2*u-j));
        p.footDirectives[slot]={lock:1,pinX:160+(j?-16:16)+(distance*ease(ph)-travel)/.85,
          allowLift:true,liftY:24*sin(PI*ph)**2};
      }
      p.chestBend=i?shock*.38:drive*.26-prep*.22;
      p.chestYaw=i?side*(.98-.32*shock):side*(.98-.42*prep+.24*drive);
      p.squashY=1-.10*prep+.06*drive-.07*windowAt(dt,0,.25,.1);
      p.expression=i?'surprised':'angry';
      p.prevExpression='neutral';
      p.faceBlend=i?shock:Math.max(prep,drive);
      if(i===0){
        const fistMix=Math.max(prep,drive);
        const fx=prep>drive?108:308;
        const fy=prep>drive?y-62:y-98;
        hand(R,fx,fy,{ikMix:fistMix,gesture:'fist',posture:'profileSwing',forceFront:true});
        hand(L,122,y-46,{ikMix:fistMix*.8,gesture:'fist',posture:'profileSwing'});
      }else{
        p.headTilt=-.26*shock;
        hand(L,106,y-106,{ikMix:shock,gesture:'open',posture:'profileSwing'});
        hand(R,242,y-144,{ikMix:shock,gesture:'open',posture:'profileSwing'});
      }
      break;
    }
    case 'props':{
      // Coordinated toast & phone call: Alex & Joan raise glasses with natural downward/outward elbows; Ciwa takes a call!
      const toast=windowAt(t,1.8,6.6,1.1);
      const clink=windowAt(t,3.4,5.0,.45);
      const sip=windowAt(t,6.6,8.8,.6);
      if(i===1){
        const call=windowAt(t,.9,9.1,.85);
        const glance=windowAt(t,3.6,5.8,.5);
        p.headYaw=.48*glance-.12*call;
        p.gazeX=4.5*glance;
        p.headTilt=-.12*call+.06*beat;
        p.browRaiseL=5*call;
        p.expression=glance>.3?'surprised':'happy';
        p.faceBlend=Math.max(call*.5,glance);
        hand(L,108,y-120+5*beat,{ikMix:call,gesture:'grip',prop:'phone',posture:'open',forceFront:true});
      }else{
        p.relYaw=side*(.35+.28*toast);
        p.footDirectives={left:{lock:1,pinX:142,liftY:0},right:{lock:1,pinX:178,liftY:0}};
        p.chestBend=side*.08*clink;
        p.headYaw=side*(.42*toast+.16*clink);
        p.expression=toast>.2||sip>.2?'happy':'neutral';
        p.faceBlend=Math.max(toast,sip);
        const gx=160+side*(96+20*clink-18*sip);
        const gy=y-42-56*toast-12*clink-26*sip;
        hand(i?L:R,gx,gy,{gesture:'grip',prop:'glass',propOpts:{tilt:side*(.18*clink-.34*sip)},posture:'open',forceFront:true});
      }
      break;
    }
    case 'emotion':{
      // Nuanced silent acting: nervous eye darts -> guilty shoulder hunch -> gulp blink -> forced innocent grin -> sneaky side-eye check!
      const u=windowAt(t,.7,9.3,.9);
      const anxiousPhase=windowAt(t,.9,4.9,.55);
      const smilePhase=windowAt(t,4.9,9.0,.55);
      const gulp=windowAt(t,4.55,5.15,.22);
      const sneakEye=windowAt(t,6.6,8.1,.35);
      p.expression=t<4.9?'anxious':'happy';
      p.prevExpression='neutral';
      p.faceBlend=u*ease(Math.abs(t-4.9)/.42);
      p.gazeX=5.2*(windowAt(t,1.1,2.7,.3)-windowAt(t,2.7,4.5,.3)+.95*sneakEye);
      p.gazeY=-2.5*anxiousPhase+1.5*gulp;
      p.browRaiseL=7.5*anxiousPhase+2.5*smilePhase;
      p.browRaiseR=5.5*anxiousPhase-1.0*sneakEye;
      p.squint=.22*anxiousPhase+.18*sneakEye;
      p.headTilt=.16*anxiousPhase-.13*smilePhase;
      p.headNod=.16*gulp;
      p.blink=gulp*.92;
      p.shoulderLiftR=12*anxiousPhase+7*smilePhase;
      p.shoulderLiftL=6*anxiousPhase+5*smilePhase;
      p.chestBend=.06*anxiousPhase-.04*smilePhase;
      hand(R,182+6*sin(t*4)*anxiousPhase,y-64-8*smilePhase,{ikMix:u,gesture:t<4.9?'open':'relaxed',posture:'reachAcross',forceFront:true});
      break;
    }
  }
  return {x,p};
}
