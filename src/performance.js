export const blendDefaults={poseSeconds:.32,faceSeconds:.24};
export function blendSettings(raw){
 const result={};
 for(const [key,value] of Object.entries(blendDefaults)){
  const n=raw[key];
  result[key]=n==null||n===''||!Number.isFinite(+n)?value:Math.max(0,Math.min(1.5,+n));
 }
 return result;
}
function ease(age,length,room){
 const span=Math.min(length,room*.8);
 if(span<=0)return 1;
 const u=Math.min(1,Math.max(0,age/span));
 return u*u*(3-2*u);
}
// Sample the last authored pose, never the last rendered frame. Adjacent cuts
// and layer starts/ends can affect different tracks independently.
export function blendPerformance(c,scene,t,continued,sample){
 const {cue,actors}=scene;
 if(!cue)return;
 const {poseSeconds,faceSeconds}=cue;
 const cache=new Map();
 function before(time,i){
  if(!cache.has(time))cache.set(time,sample(time-1e-6));
  return cache.get(time)[i];
 }
 actors.forEach((a,i)=>{
  if(!a.visible||a.combatPhase>=0)return;
  const track=(seconds,keys)=>{
   if(!seconds)return null;
   let start=continued?cue.start:-Infinity,end=cue.end;
   for(const e of c.events??[]){
    if(!['actorLayer','reaction','interrupt'].includes(e.type)||e.actor!==i||!keys.some(key=>e[key]!=null))continue;
    for(const edge of [e.start,e.end]){
     if(edge<=cue.start||edge>=cue.end)continue;
     if(edge<=t)start=Math.max(start,edge);
     else end=Math.min(end,edge);
    }
   }
   if(Number.isFinite(a.autoReactAt)&&a.autoReactAt>cue.start&&a.autoReactAt<cue.end){
    if(a.autoReactAt<=t)start=Math.max(start,a.autoReactAt);
    else end=Math.min(end,a.autoReactAt);
   }
   if(t-start>=seconds)return null;
   const weight=ease(t-start,seconds,end-start);
   if(weight>=1)return null;
   const prior=before(start,i);
   if(!prior.visible||prior.vehicleId!==a.vehicleId||prior.anchorId!==a.anchorId)return null;
   return {prior,weight};
  };
  const body=track(poseSeconds,['locomotion','upperAction','headAction','torsoAction']);
  if(body){
   a.previousPose=body.prior;
   a.prevAction=body.prior.action;
   a.actionBlend=body.weight;
  }
  const face=track(faceSeconds,['locomotion','expression','intensity']);
  if(face){
   a.previousFace=face.prior;
   a.faceBlend=face.weight;
  }
 });
}
