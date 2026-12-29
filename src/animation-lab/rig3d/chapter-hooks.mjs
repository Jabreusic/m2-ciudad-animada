// Applied in memory to ab5d4e9 after inserting the B hooks. C alone uses the rig.
export function attachDirection(source){
  let s="import {acting} from './animation-lab/rig3d/chapter-acting.js';\n"+
    "import {directedHand,plateArt} from './animation-lab/rig3d/chapter-skin.js';\n"+source;
  function patch(key,replacement){
    if(s.split(key).length!==2)throw Error('Unexpected production source '+key);
    s=s.replace(key,replacement);
  }
  patch('const absYaw=Math.abs(signedYaw);',`if(window.collectYaw)window.collectYaw[spec.id]=signedYaw;
  if(window.direction)signedYaw=window.direction.facing[spec.id]??signedYaw;
  const absYaw=Math.abs(signedYaw);`);
  patch('const {bob,lean,squashX',`const stage=window.direction?acting(spec,index,pose,window.direction,absYaw,mirror):null;
  if(stage)Object.assign(body,stage.body);
  const {bob,lean,squashX`);
  patch('const cl=constrainLimb(hip,kneeHint,rawFoot,','const cl=window.stageLeg?window.stageLeg(hip,rawFoot,side):constrainLimb(hip,kneeHint,rawFoot,');
  patch('leg(side,bob,lg.stride,lg.lift,lg.footRot,lg.kneeBend,yaw,yawFull,isProfile,isBack,isFar,tuck,hipShiftX);',
    `if(stage)leg(side,bob,0,0,0,0,yaw,yawFull,isProfile,isBack,isFar,0,hipShiftX,stage.leg);
     else leg(side,bob,lg.stride,lg.lift,lg.footRot,lg.kneeBend,yaw,yawFull,isProfile,isBack,isFar,tuck,hipShiftX);`);
  patch('function leg(side,bob,stride,lift,footRot,kneeBend,yaw,yawFull,isProfile,isBack,isFar,tuck,hipShiftX=0)',
    'function leg(side,bob,stride,lift,footRot,kneeBend,yaw,yawFull,isProfile,isBack,isFar,tuck,hipShiftX=0,stageLeg=null)');
  s=s.replaceAll('window.stageLeg','stageLeg');
  patch('const armRight=computeArm(1,armCtx);','const armRight=computeArm(1,armCtx);if(stage)stage.arms(armLeft,armRight);');
  patch('c.translate(headX,skel.headY+headBob);','c.translate(headX,skel.headY+(stage?bob*.32+stage.body.headTilt*9:headBob));');
  patch('if(window.experimental)head(c,','if(stage)stage.head(c,faceTrack(headPose,alarm));else if(window.experimental)head(c,');
  patch('if(window.experimental)handB(c,spec,index,hand,elbow,side,handCol,opts,true);',
    `if(opts.directed){
      directedHand(c,opts,elbow,handCol,ink,foreW);
      if(opts.directed.plate){plateArt(c,opts,ink);return}
      if(opts.directed.anchor)hand=[opts.directed.anchor.x,-opts.directed.anchor.y];
    }else if(window.experimental)handB(c,spec,index,hand,elbow,side,handCol,opts,true);`);
  patch('if(window.experimental)handB(c,spec,index,hand,elbow,side,handCol,opts);','if(opts.directed)return;else if(window.experimental)handB(c,spec,index,hand,elbow,side,handCol,opts);');
  patch('const keepFarFront=!isBack','const keepFarFront=(stage&&!!armRight.opts.directed.prop)||!isBack');
  return s;
}
