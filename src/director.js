// M2 Director: cinematic shot framing, auto-director, dolly zoom, POV,
// security cam, detail shot, tracking, and interior camera bounds protection.

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

// Auto-director selects an intentional shot based on action, dialogue, emotion, and cast count.
export function chooseAutoShot(cue,scene,characters){
 const visible=scene.actors.filter(a=>a.visible);
 if(!visible.length)return 'wide';
 const sp=cue?.speaker>=0&&cue.speaker<scene.actors.length&&scene.actors[cue.speaker]?.visible?cue.speaker:-1;
 if(sp>=0){
  const a=scene.actors[sp];
  const expr=a.expression;
  if(a.action==='shock'||expr==='shock'||expr==='fear'||expr==='angry')return 'ecu';
  if(a.action==='phone'||a.action==='drink'||a.action==='eat'||a.prop==='money'||a.prop==='keys')return 'american';
  if(a.running||a.walking)return 'follow';
  if(visible.length===2)return sp===0?'otsRight':'otsLeft';
  return 'speaker';
 }
 if(visible.some(a=>a.running))return 'follow';
 if(visible.some(a=>a.action==='argue'||a.action==='punch'||a.action==='hug'))return 'american';
 if(scene.index===0)return 'establishing';
 return visible.length>=2?'duo':'medium';
}

// Compute camera {pos, look, fov, roll} for advanced cinematic shots.
// Returns null if the shot should fall through to standard engine framing.
export function resolveCinematicShot({shot,cue,scene,characters,portrait,radius,center,byX,visibleActors,baseFov,tween=0}){
 const spIdx=cue?.speaker>=0&&cue.speaker<characters.length&&scene.actors[cue.speaker]?.visible
  ?cue.speaker
  :scene.actors.findIndex(a=>a.visible);
 const subject=spIdx>=0?scene.actors[spIdx]:scene.actors[0];
 const scale=spIdx>=0?(characters[spIdx]?.size??1):1;
 const poseDrop=subject?(subject.action==='sit'?.3:subject.action==='crouch'||subject.action==='takeCover'?.25:subject.action==='lie'?.75:subject.action==='fall'?.18:0):0;

 if(shot==='aerialOrbit'){
  // Drone aerial orbit circling high above the active 3D scene
  const ang=-.85+tween*1.7;
  const dist=Math.max(11,radius*1.85);
  return {
   look:[center,1.35,-.3],
   pos:[center+Math.sin(ang)*dist,9.8-tween*1.4,Math.cos(ang)*dist],
   fov:portrait?58:52,
   roll:0
  };
 }
 if(shot==='aerialSweep'){
  // Drone flyby sweeping from left-high to right-mid over the action
  const x=center+(-10+tween*20);
  const y=11.5-tween*4.2;
  const z=Math.max(9.5,radius*1.5)-tween*2.2;
  return {
   look:[center,1.45,-.3],
   pos:[x,y,z],
   fov:portrait?58:50,
   roll:(tween-.5)*.05
  };
 }
 if(shot==='aerialTop'){
  // High top-down drone surveillance over street, vehicles & actors
  return {
   look:[center,1.1,-.3],
   pos:[center,14.5-tween*2.2,2.2],
   fov:portrait?56:48,
   roll:0
  };
 }
 if(shot==='extremeWide'){
  return {
   look:[center,1.95,-.8],
   pos:[center,4.8,Math.max(12,radius*2.65)],
   fov:portrait?58:52,
   roll:0
  };
 }
 if(shot==='american'){
  const a=subject??{x:center,z:-.3,jump:0};
  const focusX=visibleActors.length>=2?center:a.x;
  return {
   look:[focusX,1.38+a.jump-poseDrop*.5,a.z],
   pos:[focusX,1.52,a.z+Math.max(portrait?5.2:3.6,radius*.66)],
   fov:baseFov,
   roll:0
  };
 }
 if(shot==='ecu'){
  const a=subject??{x:0,z:-.3,jump:0};
  const y=.15+scale*(2.16-poseDrop)+a.jump;
  return {
   look:[a.x,y,a.z],
   pos:[a.x+(spIdx%2?-.22:.22),y+.04,a.z+scale*(portrait?2.05:1.52)],
   fov:portrait?42:36,
   roll:0
  };
 }
 if(shot==='detail'){
  // Focus on an active world object if available, otherwise the subject's prop/hand height.
  const worldObjs=[...(scene.worldState?.objects?.values()??[])].filter(o=>o.owner<0&&o.state!=='hidden');
  if(worldObjs.length&&(!subject||subject.prop==='none')){
   const o=worldObjs[0];
   return {
    look:[o.x,o.y+.12,o.z],
    pos:[o.x+.45,o.y+.68,o.z+(portrait?2.1:1.55)],
    fov:38,
    roll:0
   };
  }
  const a=subject??{x:0,z:-.3,jump:0};
  const y=.15+scale*(1.36-poseDrop)+a.jump;
  return {
   look:[a.x+.18,y,a.z],
   pos:[a.x+.32,y+.12,a.z+scale*(portrait?2.25:1.68)],
   fov:38,
   roll:0
  };
 }
 if(shot==='pov'){
  const a=subject??{x:0,z:-.3,jump:0,worldYaw:0};
  const eyeY=.15+scale*(2.12-poseDrop)+a.jump;
  const yaw=a.worldYaw??0;
  const dx=Math.sin(yaw), dz=Math.cos(yaw);
  return {
   look:[a.x+dx*4.5,eyeY-.12,a.z+dz*4.5],
   pos:[a.x+dx*.42,eyeY,a.z+dz*.42],
   fov:portrait?62:56,
   roll:0
  };
 }
 if(shot==='security'){
  return {
   look:[center,1.35,-.3],
   pos:[center+4.4,4.25,4.1],
   fov:portrait?62:56,
   roll:-.04
  };
 }
 if(shot==='follow'){
  const mover=visibleActors.find(a=>a.running||a.walking)||subject||{x:center,z:-.3,jump:0};
  return {
   look:[mover.x,1.62+mover.jump-poseDrop*.4,mover.z],
   pos:[mover.x+(mover.worldYaw>=0?-1.1:1.1),2.05,mover.z+(portrait?6.2:4.4)],
   fov:baseFov,
   roll:0
  };
 }
 return null;
}

// Keep camera safely inside interior room bounds (unless cutaway back shot intentionally pulls behind).
export function clampInteriorCamera(pos,shot){
 if(shot==='back'||shot==='free')return pos;
 return [
  clamp(pos[0],-7.3,7.3),
  clamp(pos[1],.35,5.3),
  pos[2]
 ];
}

// Lighting & atmospheric presets (supports smooth interpolation between light -> lightTo).
export const lightingPresets={
 day:{power:1,sky:'#7194b6',key:'#ffe2a2',keyInt:1.35,hemiInt:1.5,fillInt:.45,fogNear:17,fogFar:70},
 dawn:{power:.78,sky:'#d89b8c',key:'#ffb982',keyInt:1.18,hemiInt:1.2,fillInt:.52,fogNear:16,fogFar:62},
 warm:{power:.72,sky:'#c88462',key:'#ffae62',keyInt:1.15,hemiInt:1.18,fillInt:.46,fogNear:16,fogFar:64},
 overcast:{power:.82,sky:'#8fa1b0',key:'#dbe4ec',keyInt:.85,hemiInt:1.45,fillInt:.68,fogNear:12,fogFar:52},
 night:{power:.22,sky:'#1a2d4c',key:'#99b2ff',keyInt:.42,hemiInt:.68,fillInt:.56,fogNear:14,fogFar:58},
 off:{power:.03,sky:'#101d34',key:'#7b93cc',keyInt:.15,hemiInt:.55,fillInt:.48,fogNear:12,fogFar:52},
 dramatic:{power:.52,sky:'#293347',key:'#ffcf8c',keyInt:1.65,hemiInt:.62,fillInt:.22,fogNear:14,fogFar:56},
 horror:{power:.16,sky:'#11242b',key:'#78d1c2',keyInt:.45,hemiInt:.42,fillInt:.32,fogNear:7,fogFar:34},
 neon:{power:.28,sky:'#1a1438',key:'#ff66cc',keyInt:1.15,hemiInt:.72,fillInt:.92,fogNear:12,fogFar:50},
 emergency:{power:.25,sky:'#261218',key:'#ff3b3b',keyInt:1.35,hemiInt:.48,fillInt:.28,fogNear:10,fogFar:44},
 backlight:{power:.45,sky:'#d9a06c',key:'#ffe6b8',keyInt:.35,hemiInt:.58,fillInt:1.25,fogNear:13,fogFar:54}
};
