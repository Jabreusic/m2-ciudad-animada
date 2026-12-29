// Experimental authored cartoon elasticity: only the calibrated Ciwa rig.
// Absolute-time envelope makes seeking/export deterministic. Geometry is rebuilt
// before IK, never warped as a finished bitmap, and contact poses bypass it.
const KEYS=Object.freeze([[0,0],[.28,-.20],[.42,.24],[.58,-.085],[.75,.10],[1,0]]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=u=>u*u*u*(u*(u*6-15)+10);
const FREE=new Set(['idle','auto','shock','panic','dramaticGasp','doubleTake','eyebrowRaise','talk','think']);
export function sampleCartoonElasticity(config,id,t){
 if(id!=='ciwa'||!Number.isFinite(t)||!Array.isArray(config?.cues))return 0;
 const cue=config.cues.find(q=>q?.actor===id&&Number.isFinite(q.start)&&Number.isFinite(q.duration)&&q.duration>=.75&&q.duration<=4&&t>=q.start&&t<=q.start+q.duration);
 if(!cue)return 0;
 const p=clamp((t-cue.start)/cue.duration,0,1), strength=Number.isFinite(cue.strength)?clamp(cue.strength,0,1):1;
 for(let i=1;i<KEYS.length;i++){const [a,y]=KEYS[i-1],[b,z]=KEYS[i];if(p<=b)return (y+(z-y)*ease(clamp((p-a)/(b-a),0,1)))*strength;}
 return 0;
}
export function canUseCartoonElasticity(action,upper,pose,blocked=false){
 return !blocked&&FREE.has(action)&&FREE.has(upper)&&!pose.walking&&!pose.running&&!pose.vehicleId&&!pose.anchorId&&!pose.handover&&!pose.worldInteraction&&!pose.socialBody&&!pose.socialProbe&&!pose.silhouetteOnly&&(!pose.prop||pose.prop==='none')&&!Object.values(pose.heldHands||{}).some(Boolean)&&!(pose.rigContacts?.length);
}
export function deformCartoonRig(rig,d){
 if(!Number.isFinite(d)||Math.abs(d)<1e-8)return rig;
 const k=1+clamp(d,-.20,.24),radial=1/Math.sqrt(k),s={...rig.skel};
 s.torsoLen*=k;
 for(const key of ['shoulderHalf','chestHalf','bellyHalf','profileChest','profileBack'])s[key]*=radial;
 s.waistHalf*=1+(radial-1)*.55;s.neckLength*=1+(k-1)*.48;
 return {...rig,skel:s};
}
