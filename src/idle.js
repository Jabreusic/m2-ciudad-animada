// Use timeline time, not random state or frame counters. All actors agree on
// the featured gesture for each beat, even when seeking in the middle of it.
export const idleModes=['off','subtle','natural','lively'];
const smooth=x=>{const u=Math.max(0,Math.min(1,x));return u*u*(3-2*u)};
function noise(seed){
 let x=Math.imul(seed^(seed>>>16),0x45d9f3b);
 x=Math.imul(x^(x>>>16),0x45d9f3b);
 return ((x^(x>>>16))>>>0)/4294967296;
}
export function idleDirection(c,cue,index,t,actors){
 const mode=cue?.idleMode??c.idleMode??'natural';
 if(mode==='off')return;
 const elapsed=t-(cue?.start??0),duration=cue?cue.end-cue.start:c.duration;
 const lively=mode==='lively',quiet=mode==='subtle';
 const base=quiet?.52:lively?1.12:1;
 const listening=!!(cue?.text&&cue.speaker>=0);
 const seed=(c.seed|0)+Math.round((cue?.start??0)*100)*17+index*83;
 const fade=smooth(elapsed/.26)*smooth((duration-elapsed)/.28);
 const free=[];
 actors.forEach((a,i)=>{
  if(!a.visible||a.speaking||a.walking||a.running||a.handover||a.anchorId||a.vehicleId||
    a.upperAction||a.headAction||a.torsoAction||a.combatPhase>=0||!['auto','idle'].includes(a.action))return;
  const attention=cue?.layers?.[i]?.lookAt!=null||a.directedLook;
  const calm=attention||!['auto','neutral','happy','tired'].includes(a.expression);
  a.idle={amount:base*fade,attention:attention||listening,gesture:'none',phase:0,weight:0};
  if(!calm&&a.prop==='none')free.push(i);
 });
 if(!free.length||!fade)return;
 const span=lively?2.7:quiet?5.9:4.05;
 const beat=Math.floor(elapsed/span);
 const local=elapsed-beat*span,room=Math.min(span,duration-beat*span);
 if(room<1.15)return;
 const id=free[(Math.floor(noise(seed+73)*free.length)+beat)%free.length];
 const a=actors[id],spec=c.characters[id],s=seed+beat*197+id*37;
 const remaining=room-.28;
 const len=Math.min(remaining,1.58+.53*noise(s+5));
 const delay=.14+(remaining-len)*(.15+.58*noise(s+95));
 const u=(local-delay)/len;
 if(u<=0||u>=1)return;
 const options=quiet?['nod','weightTap','lookAround']:listening?
  ['nod','adjustCollar','nod','scratchNeck','weightTap','nod','rubChin']:
  ['scratchHead','weightTap','adjustCollar','lookAround','scratchNeck','stretch','rubChin'];
 if(!quiet){
  if(spec.accessory==='watch')options.push('checkWatch');
  if(spec.eyewear!=='none')options.push('adjustGlasses');
  if(['cap','hat','propeller'].includes(spec.headwear))options.push('adjustCap');
 }
 const gesture=options[(Math.floor(noise(seed+29)*options.length)+beat+index+id)%options.length];
 const weight=smooth(u/.29)*smooth((1-u)/.29)*fade;
 Object.assign(a.idle,{gesture,phase:u,weight});
}
