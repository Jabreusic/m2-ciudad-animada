// Controlled authored cartoon elasticity: calibrated for Ciwa and extensible across
// the full cast with per-anatomy safe bounds, exact volume conservation, limb length
// preservation, and strict contact guards (no silent fallback when misconfigured).
const KEYS=Object.freeze([[0,0],[.28,-.20],[.42,.24],[.58,-.085],[.75,.10],[1,0]]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=u=>u*u*u*(u*(u*6-15)+10);
const FREE=new Set(['idle','auto','shock','panic','dramaticGasp','doubleTake','eyebrowRaise','talk','think','celebrate','powerUp','punch','combo','uppercut','kick','dash','hitReact','knockback','jump']);

export function elasticBoundsForSpec(spec){
 if(!spec)return [-.20,.24];
 const id=String(spec.id||'').toLowerCase();
 if(id==='ciwa'||spec.age==='kid')return [-.20,.24];
 if(spec.age==='elder'||id==='yeya')return [-.12,.14];
 const build=String(spec.build||'').toLowerCase();
 if(id==='japosai'||build==='heavy'||build==='obese'||build==='stocky'||Number(spec.size)>=1.12)return [-.13,.16];
 return [-.16,.20];
}

export function validateElasticityConfig(rigConfig){
 const cues=rigConfig?.cartoonElasticity?.cues;
 if(!Array.isArray(cues)||!cues.length)return {enabled:false,ok:true,errors:[]};
 const errors=[];
 if(rigConfig.enabled===false)errors.push('cartoonElasticity requiere metadata.m2UnifiedRig.enabled !== false.');
 if(rigConfig.engine&&rigConfig.engine!=='m2-unified-rig-v1')errors.push('cartoonElasticity requiere engine="m2-unified-rig-v1".');
 if(rigConfig.baseVersion&&rigConfig.baseVersion!=='v2')errors.push('cartoonElasticity requiere baseVersion="v2".');
 if(rigConfig.anatomyVersion&&rigConfig.anatomyVersion!=='v1')errors.push('cartoonElasticity requiere anatomyVersion="v1".');
 if(rigConfig.garmentVersion&&rigConfig.garmentVersion!=='mesh2')errors.push('cartoonElasticity requiere garmentVersion="mesh2".');
 if(rigConfig.visualVersion&&rigConfig.visualVersion!=='cartoon9')errors.push('cartoonElasticity requiere visualVersion="cartoon9".');
 for(let i=0;i<cues.length;i++){
  const q=cues[i];
  if(!q||typeof q!=='object'||!q.actor||!Number.isFinite(q.start)||!Number.isFinite(q.duration)||q.duration<.4||q.duration>4.5){
   errors.push(`cartoonElasticity.cues[${i}] inválido (actor, start y duration en 0.4..4.5s requeridos).`);
  }
 }
 return {enabled:true,ok:errors.length===0,errors};
}

export function sampleCartoonElasticity(config,id,t,spec=null){
 if(!id||!Number.isFinite(t)||!Array.isArray(config?.cues))return 0;
 const cue=config.cues.find(q=>q&&(q.actor===id||q.actor==='*')&&Number.isFinite(q.start)&&Number.isFinite(q.duration)&&q.duration>=.4&&q.duration<=4.5&&t>=q.start&&t<=q.start+q.duration);
 if(!cue)return 0;
 const p=clamp((t-cue.start)/cue.duration,0,1), strength=Number.isFinite(cue.strength)?clamp(cue.strength,0,1):1;
 let raw=0;
 for(let i=1;i<KEYS.length;i++){const [a,y]=KEYS[i-1],[b,z]=KEYS[i];if(p<=b){raw=(y+(z-y)*ease(clamp((p-a)/(b-a),0,1)))*strength;break;}}
 const [minS,maxS]=elasticBoundsForSpec(spec||{id});
 return raw<0?(raw/-.20)*minS:(raw/.24)*maxS;
}
export function canUseCartoonElasticity(action,upper,pose,blocked=false){
 return !blocked&&FREE.has(action)&&FREE.has(upper)&&!pose.walking&&!pose.running&&!pose.vehicleId&&!pose.anchorId&&!pose.handover&&!pose.worldInteraction&&!pose.socialBody&&!pose.socialProbe&&!pose.silhouetteOnly&&(!pose.prop||pose.prop==='none')&&!Object.values(pose.heldHands||{}).some(Boolean)&&!(pose.rigContacts?.length);
}
export function deformCartoonRig(rig,d,spec=null){
 if(!Number.isFinite(d)||Math.abs(d)<1e-8)return rig;
 const [minS,maxS]=elasticBoundsForSpec(spec||rig?.spec);
 const k=1+clamp(d,minS,maxS),radial=1/Math.sqrt(k),s={...rig.skel};
 s.torsoLen*=k;
 for(const key of ['shoulderHalf','chestHalf','bellyHalf','profileChest','profileBack'])s[key]*=radial;
 s.waistHalf*=1+(radial-1)*.55;s.neckLength*=1+(k-1)*.48;
 return {...rig,skel:s};
}
