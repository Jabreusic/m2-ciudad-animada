// M2 Anime Combat Choreographer: calibrated physical contact distances,
// phase-locked attacker/defender synchronization, hitstop freeze-frames,
// parabolic knockback with ground bounce, and 3D-projected impact VFX.
import {resolveActorIndex} from './world-state.js';

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};

export const combatMoves={
 dash:'Flash-step / Desplazamiento ultrarrápido',
 combo:'Combo fluido de 3 golpes',
 kick:'Patada alta / voladora',
 uppercut:'Gancho ascendente con lanzamiento',
 clash:'Choque de golpes / fuerzas',
 parry:'Desvío y contraataque',
 powerUp:'Carga de aura / energía anime'
};

export function normalizeCombat(rawList,characters=[],defaultStart=0,defaultEnd=3){
 if(!Array.isArray(rawList)||!rawList.length)return [];
 return rawList.filter(e=>e&&typeof e==='object').map(e=>{
  const move=Object.hasOwn(combatMoves,e.move)?e.move:'combo';
  const start=Number.isFinite(+e.start)?Math.max(0,+e.start):defaultStart;
  const end=Number.isFinite(+e.end)?Math.max(start+.15,+e.end):Math.max(start+.15,defaultEnd);
  const attacker=resolveActorIndex(characters,e.attacker??0);
  const defender=resolveActorIndex(characters,e.defender??(attacker===0?1:0));
  const defense=['block','dodge','parry','hit'].includes(e.defense)?e.defense:'block';
  const knockback=Number.isFinite(+e.knockback)?clamp(+e.knockback,0,4.5):(move==='uppercut'||move==='kick'?2.2:move==='combo'?1.2:0);
  const color=typeof e.color==='string'&&/^#[0-9a-f]{6}$/i.test(e.color)?e.color:'#ffd966';
  return {
   move,start,end,attacker,defender,defense,knockback,
   behind:e.behind===true,color
  };
 }).filter(e=>e.attacker>=0).sort((a,b)=>a.start-b.start);
}

// Evaluates all combat exchanges in the active cue deterministically at time t.
// Uses actual actor scales & Z coords so fists/feet make real physical contact
// and impact VFX project directly onto the 3D contact point.
export function evaluateCombat(cue,t,baseX,baseZ=[],characters=[]){
 const empty={overrides:new Map(),hitstop:false,hitstopT:null,combatFx:[]};
 const list=cue?.combat;
 if(!Array.isArray(list)||!list.length)return empty;

 const overrides=new Map();
 const combatFx=[];
 let hitstop=false, hitstopT=null;

 const setOv=(idx,patch)=>{
  if(idx<0)return;
  const prev=overrides.get(idx)||{dx:0,dy:0,dz:0,action:null,lookDir:0,auraColor:null,smearColor:null,phase:-1,hitPulse:0};
  overrides.set(idx,{
   dx:prev.dx+(patch.dx||0),
   dy:Math.max(prev.dy,patch.dy||0),
   dz:prev.dz+(patch.dz||0),
   action:patch.action??prev.action,
   lookDir:patch.lookDir||prev.lookDir,
   auraColor:patch.auraColor??prev.auraColor,
   smearColor:patch.smearColor??prev.smearColor,
   phase:patch.phase!==undefined?patch.phase:prev.phase,
   hitPulse:Math.max(prev.hitPulse,patch.hitPulse||0)
  });
 };

 const curX=idx=>(baseX[idx]??0)+(overrides.get(idx)?.dx??0);
 const curZ=idx=>(baseZ[idx]??-.3)+(overrides.get(idx)?.dz??0);
 const scaleOf=idx=>characters[idx]?.size??1;

 for(const ex of list){
  const dur=Math.max(.15,ex.end-ex.start);
  const aX=curX(ex.attacker), dX=curX(ex.defender);
  const aZ=curZ(ex.attacker), dZ=curZ(ex.defender);
  const avgScale=(scaleOf(ex.attacker)+scaleOf(ex.defender))*.5;
  const dir=Math.sign(dX-aX)||1;
  const hasDef=ex.defender>=0&&ex.defender!==ex.attacker;

  // Persistent displacement after an exchange finishes within the same cue
  if(t>=ex.end){
   if(ex.move==='dash'){
    const contactDist=.92*avgScale;
    const targetDist=hasDef?(ex.behind?(dX-aX)+dir*contactDist:(dX-aX)-dir*contactDist):dir*2.4;
    setOv(ex.attacker,{dx:targetDist,dz:hasDef?(dZ-aZ):0});
   }else if(hasDef&&['combo','kick','uppercut','parry'].includes(ex.move)){
    const gap=(ex.move==='kick'||ex.move==='uppercut'?.85:.88)*avgScale;
    setOv(ex.attacker,{dx:dX-aX-dir*(gap+(ex.move==='parry'?1.15:0)),dz:dZ-aZ});
    if(ex.defense!=='dodge'&&ex.move!=='parry')setOv(ex.defender,{dx:dir*ex.knockback});
   }else if(hasDef&&ex.move==='clash'){
    const dx=(dX-aX)*.5-dir*.62*avgScale, dz=(dZ-aZ)*.5;
    setOv(ex.attacker,{dx,dz});
    setOv(ex.defender,{dx:-dx,dz:-dz});
   }
   continue;
  }
  if(t<ex.start)continue;

  const u=clamp((t-ex.start)/dur,0,1);

  if(ex.move==='powerUp'){
   setOv(ex.attacker,{action:'powerUp',auraColor:ex.color,phase:u});
   combatFx.push({type:'energy',worldPos:[aX,1.35*scaleOf(ex.attacker),aZ],scale:1.15,intensity:1.1,color:ex.color,start:ex.start,end:ex.end});
   combatFx.push({type:'dust',intensity:.8,start:ex.start,end:ex.end});
  }else if(ex.move==='dash'){
   const contactDist=.92*avgScale;
   const targetDist=hasDef?(ex.behind?(dX-aX)+dir*contactDist:(dX-aX)-dir*contactDist):dir*2.4;
   // Anticipation crouch (0..0.18), explosive flash-step (0.18..0.68), brake settle (0.68..1.0)
   const ease=u<.18?smooth(u/.18)*.08:u<.68?.08+smooth((u-.18)/.5)*.92:1;
   const dzMove=hasDef?(dZ-aZ)*ease:0;
   setOv(ex.attacker,{dx:targetDist*ease,dz:dzMove,action:u<.76?'dash':'idle',lookDir:ex.behind&&u>.65?-dir:dir,smearColor:ex.color,phase:u});
   if(u>.18&&u<.72){
    combatFx.push({type:'speedLines',direction:dir>0?'right':'left',intensity:1.1,color:ex.color,start:ex.start,end:ex.end});
   }
  }else if(ex.move==='combo'){
   // Calibrated physical contact: attacker closes to 0.88*scale and aligns Z with defender
   const contactDist=.88*avgScale;
   const approach=smooth(u/.16);
   const close=hasDef?((dX-aX)-dir*contactDist)*approach:dir*.9*approach;
   const dzAlign=hasDef?(dZ-aZ)*approach:0;
   setOv(ex.attacker,{dx:close,dz:dzAlign,action:'combo',lookDir:dir,smearColor:ex.color,phase:u});

   // 3 synchronized impact beats: hit1 (0.24), hit2 (0.50), decisive kick hit3 (0.74)
   const hit1=u>=.21&&u<=.28;
   const hit2=u>=.47&&u<=.54;
   const hit3=u>=.72&&u<=.79;
   const pulse=hit1?Math.sin(Math.PI*(u-.21)/.07):hit2?Math.sin(Math.PI*(u-.47)/.07):hit3?1:0;
   if(hit3&&ex.defense!=='dodge'){hitstop=true;hitstopT=ex.start+dur*.72;}

   if(hasDef){
    const evaded=ex.defense==='dodge';
    const blockPush=evaded?(pulse*.24):(hit1?.09:hit2?.14:0);
    let kb=0, arc=0;
    if(!evaded&&u>.77&&ex.knockback>0){
     const ku=clamp((u-.77)/.23,0,1);
     kb=smooth(ku)*ex.knockback;
     // Parabolic flight (0..0.75) + crisp ground bounce (0.75..1.0)
     arc=ku<.75?Math.sin(Math.PI*(ku/.75))*.48:Math.sin(Math.PI*((ku-.75)/.25))*.12;
    }
    const defAct=evaded?'dodge':(u>.72?(ex.knockback>.5?'knockback':'hitReact'):(ex.defense==='parry'&&u>.52?'parry':ex.defense==='hit'?'hitReact':'block'));
    setOv(ex.defender,{dx:dir*(kb+blockPush),dy:arc,action:defAct,lookDir:-dir,phase:u,hitPulse:pulse});
   }

   const contactX=aX+close+dir*(contactDist*.58);
   const contactY=(hit3?1.52:1.38)*avgScale;
   const contactZ=aZ+dzAlign;
   if(hasDef&&ex.defense!=='dodge'&&(hit1||hit2||hit3)){
    combatFx.push({type:'impactLines',worldPos:[contactX,contactY,contactZ],scale:hit3?1.08:.78,intensity:hit3?1.3:.95,color:ex.color,start:ex.start,end:ex.end});
    combatFx.push({type:'sparks',worldPos:[contactX,contactY,contactZ],scale:hit3?1.0:.75,intensity:hit3?1.2:.9,color:ex.color,start:ex.start,end:ex.end});
   }
  }else if(ex.move==='kick'||ex.move==='uppercut'){
   const contactDist=.85*avgScale;
   const approach=smooth(u/.22);
   const close=hasDef?((dX-aX)-dir*contactDist)*approach:dir*.8*approach;
   const dzAlign=hasDef?(dZ-aZ)*approach:0;
   const lift=ex.move==='uppercut'&&u>.22&&u<.72?Math.sin(Math.PI*(u-.22)/.5)*.58:
              ex.move==='kick'&&u>.2&&u<.65?Math.sin(Math.PI*(u-.2)/.45)*.38:0;
   setOv(ex.attacker,{dx:close,dy:lift,dz:dzAlign,action:ex.move,lookDir:dir,smearColor:ex.color,phase:u});
   const evaded=ex.defense==='dodge';
   const hitWindow=!evaded&&u>=.38&&u<=.46;
   if(hitWindow){hitstop=true;hitstopT=ex.start+dur*.38;}
   if(hasDef){
    if(evaded){
     const ev=Math.sin(Math.PI*clamp((u-.22)/.48,0,1));
     setOv(ex.defender,{dx:dir*ev*.45,action:'dodge',lookDir:-dir,phase:u,hitPulse:ev});
    }else if(u>=.38){
     const ku=clamp((u-.38)/.62,0,1);
     const kb=smooth(ku)*ex.knockback;
     // Parabolic launch + realistic ground bounce at ku=0.76
     const peak=ex.move==='uppercut'?1.05:.62;
     const arc=ku<.76?Math.sin(Math.PI*(ku/.76))*peak:Math.sin(Math.PI*((ku-.76)/.24))*(peak*.18);
     setOv(ex.defender,{dx:dir*kb,dy:arc,action:'knockback',lookDir:-dir,phase:ku,hitPulse:hitWindow?1:0});
     if(ku>=.74&&ku<=.86){
      combatFx.push({type:'debris',worldPos:[dX+dir*kb,.18,dZ],scale:.85,intensity:1.0,start:ex.start+dur*.82,end:ex.end});
     }
    }else{
     setOv(ex.defender,{action:'dodge',lookDir:-dir,phase:u});
    }
   }
   const contactX=aX+close+dir*(contactDist*.55);
   const contactY=(ex.move==='uppercut'?1.68:1.48)*avgScale;
   const contactZ=aZ+dzAlign;
   if(!evaded&&u>=.36&&u<=.68){
    combatFx.push({type:'impactLines',worldPos:[contactX,contactY,contactZ],scale:1.12,intensity:1.3,color:ex.color,start:ex.start,end:ex.end});
    combatFx.push({type:'shockwave',worldPos:[contactX,contactY,contactZ],scale:1.05,intensity:1.15,color:ex.color,start:ex.start+dur*.38,end:ex.end});
    combatFx.push({type:'sparks',worldPos:[contactX,contactY,contactZ],scale:.95,intensity:1.2,color:ex.color,start:ex.start+dur*.38,end:ex.end});
   }
  }else if(ex.move==='clash'){
   // Both fighters rush to midpoint with fists physically colliding at halfDist=0.62*scale!
   const midX=(aX+dX)/2, midZ=(aZ+dZ)/2;
   const halfDist=.62*avgScale;
   const rush=smooth(u/.22);
   setOv(ex.attacker,{dx:(midX-dir*halfDist-aX)*rush,dz:(midZ-aZ)*rush,action:'clash',lookDir:dir,auraColor:ex.color,phase:u});
   if(hasDef){
    setOv(ex.defender,{dx:(midX+dir*halfDist-dX)*rush,dz:(midZ-dZ)*rush,action:'clash',lookDir:-dir,auraColor:'#66e0ff',phase:u});
   }
   if(u>=.22){
    if(u<=.3){hitstop=true;hitstopT=ex.start+dur*.22;}
    const cy=1.42*avgScale;
    combatFx.push({type:'sparks',worldPos:[midX,cy,midZ],scale:1.15,intensity:1.4,color:ex.color,start:ex.start,end:ex.end});
    combatFx.push({type:'shockwave',worldPos:[midX,cy,midZ],scale:1.25,intensity:1.15,color:ex.color,start:ex.start+dur*.22,end:ex.end});
    combatFx.push({type:'impactLines',worldPos:[midX,cy,midZ],scale:.95,intensity:1.1,color:'#ffffff',start:ex.start+dur*.22,end:ex.end});
    combatFx.push({type:'speedLines',direction:'radial',intensity:1.0,color:ex.color,start:ex.start+dur*.22,end:ex.end});
   }
  }else if(ex.move==='parry'){
   const contactDist=.88*avgScale;
   const approach=smooth(u/.26);
   const close=hasDef?((dX-aX)-dir*contactDist)*approach:0;
   const dzAlign=hasDef?(dZ-aZ)*approach:0;
   const hitWindow=u>=.34&&u<=.42;
   if(hitWindow){hitstop=true;hitstopT=ex.start+dur*.34;}
   const recoil=u>.42?-dir*smooth((u-.42)/.58)*1.15:0;
   setOv(ex.attacker,{dx:close+recoil,dz:dzAlign,action:u>.42?'hitReact':'punch',lookDir:dir,phase:u,hitPulse:hitWindow?1:0});
   if(hasDef){
    setOv(ex.defender,{action:'parry',lookDir:-dir,smearColor:'#8cf5ff',phase:u});
   }
   const contactX=dX-dir*(contactDist*.42);
   const contactY=1.5*avgScale;
   if(u>=.32&&u<=.58){
    combatFx.push({type:'impactLines',worldPos:[contactX,contactY,dZ],scale:.95,intensity:1.25,color:'#8cf5ff',start:ex.start,end:ex.end});
    combatFx.push({type:'sparks',worldPos:[contactX,contactY,dZ],scale:1.0,intensity:1.25,color:'#ffffff',start:ex.start,end:ex.end});
   }
  }
 }

 return {overrides,hitstop,hitstopT,combatFx};
}
