import {scenes,ease,windowAt} from './score.js';

// tempo, gesture amplitude, camera push, light tint, pulse intensity
export const genres={
  sitcom:[1,1,.04,'#ffb250',.06],
  cartoon:[1.25,1.3,.08,'#ffdb44',.11],
  absurda:[1.36,1.45,.15,'#ee7298',.12],
  anime:[1.12,1.2,.12,'#75adff',.12],
  drama:[.81,.7,.06,'#864645',.12],
  terror:[.57,.59,.14,'#15153c',.31],
  accion:[1.2,1.23,.11,'#ee6521',.12],
  romance:[.77,.82,.09,'#ffadce',.13],
  videoclip:[1.34,1.15,.07,'#884eff',.21],
  documental:[.93,.61,.025,'#f5db9f',.04]
};
export const roles={
  ciwa:[1.25,.14,1],chris:[.82,.04,-1],japosai:[1.4,-.11,1],
  joan:[.94,.065,-1],alex:[.76,-.048,1],yeya:[1.07,.09,-1],lia:[.92,-.06,1]
};
export const intentions=['disimular','escuchar','protestar','callar','observar'];
export function validate(script){
  const scene=scenes.find(s=>s.id===script?.scene);
  if(!scene||!Object.hasOwn(genres,script.genre)||!Number.isSafeInteger(script.seed)||!Array.isArray(script.beats))
    throw Error('Escena, género, semilla o lista de acciones inválida');
  const ids=new Set();
  for(const e of script.beats){
    if(!e||typeof e.id!=='string'||!e.id.trim()||ids.has(e.id)||!scene.actors.includes(e.actor)||
      !intentions.includes(e.intent)||![e.start,e.end,e.intensity].every(Number.isFinite)||
      e.start<0||e.end>scene.duration||e.end<=e.start||e.intensity<0||e.intensity>1||
      (e.target!=null&&(!scene.actors.includes(e.target)||e.target===e.actor)))
      throw Error('Acción inválida o repetida '+e?.id);
    ids.add(e.id);
  }
  return scene;
}
export function act(script,frame,spec,t,p){
  const [tempo,amplitude]=genres[script.genre];
  const [energy,tilt,side]=roles[spec.id];
  const phase=Math.sin(t*tempo*energy*2+script.seed*.13);
  const out={...p,holdAmp:p.holdAmp*amplitude,headTilt:p.headTilt*amplitude};
  for(const b of script.beats){
    const own=b.actor===spec.id;
    if(!own&&b.target!==spec.id)continue;
    const delay=own?0:.23, at=t-delay;
    const u=windowAt(at,b.start,b.end,Math.min(.4,(b.end-b.start)/2))*b.intensity;
    if(!u)continue;
    const toward=Math.sign(frame.actors.indexOf(own?b.target:b.actor)-frame.actors.indexOf(spec.id))||side;
    const intent=own?b.intent:'escuchar';
    const avoid=intent==='disimular',pause=intent==='callar',angry=intent==='protestar';
    const weight=Math.min(1,u*energy*amplitude);
    const dir=avoid?-toward:toward;
    out.gazeX=(p.gazeX||0)*(1-weight)+dir*5*weight;
    out.headYaw=(p.headYaw??p.relYaw)*(1-weight)+dir*(avoid?.27:.59)*weight;
    out.headTilt+=tilt*weight;
    out.browRaiseL=weight*(angry?-3:6);
    out.browRaiseR=weight*(avoid?-2:3);
    out.squint=weight*(angry?.38:.1);
    out.prevExpression=p.expression;
    out.expression=avoid?'happy':angry?'angry':pause?'neutral':'surprised';
    out.faceBlend=weight;
    out.chestBend=(p.chestBend||0)+weight*tilt*(1+.22*phase);
    out.shoulderLiftR=weight*(avoid?12:5);
    if(pause){out.speaking=false;out.forceClosedMouth=true;out.holdAmp*=1-u}
  }
  return out;
}
export function shot(script,t,frame){
  const [tempo,,push,tint,amount]=genres[script.genre];
  const active=script.beats.find(b=>b.start<=t&&b.end>t);
  const u=active?windowAt(t,active.start,active.end,.5):0;
  const focal=active?frame.actors.indexOf(active.actor)-(frame.actors.length-1)/2:0;
  return {zoom:1+push*(ease(t/frame.duration)+u),x:480+focal*180*u,tint,alpha:amount*(.85+.15*Math.cos(t*tempo*3))};
}
