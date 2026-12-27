import {evaluateCombat} from './combat.js';

export const actionModes={
 off:'Sin coreografía automática',
 duel:'Pelea · bloqueo y contraataque',
 crossfire:'Duelo · disparos y coberturas',
 ambush:'Emboscada · buscar refugio',
 tactical:'Asalto · avanzar entre coberturas'
};
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const ease=v=>{const u=clamp(v,0,1);return u*u*(3-2*u)};
const mix=(a,b,u)=>a+(b-a)*u;

// Segment against solid stage props. Retain the nearest entry, regardless of
// insertion order. Heights are measured from the same floor as the actors.
export function firstCover(from,to,boxes){
 let nearest=null;
 for(const box of boxes){
  let enter=0,leave=1;
  const center=[box.x,(box.y??.15)+box.h/2,box.z],extent=[box.w/2,box.h/2,box.d/2];
  for(let k=0;k<3;k++){
   const delta=to[k]-from[k],offset=center[k]-from[k];
   if(Math.abs(delta)<1e-8){
    if(Math.abs(offset)>extent[k]){leave=-1;break}
   }else{
    const a=(offset-extent[k])/delta,b=(offset+extent[k])/delta;
    enter=Math.max(enter,Math.min(a,b));leave=Math.min(leave,Math.max(a,b));
   }
  }
  if(enter<=leave&&(!nearest||enter<nearest.u)){
   nearest={box,u:enter,point:from.map((v,k)=>mix(v,to[k],enter))};
  }
 }
 return nearest;
}

// Sizes correspond to the solid props drawn by CityEngine.syncWorldObjects.
const sizes={crate:[.64,.52,.52],barrel:[.56,.84,.56],barricade:[1.5,.72,.24],
 counter:[2.5,1.13,.88],sofa:[2.5,.94,1],table:[1.1,.76,.68],desk:[1.8,.8,.9],shield:[.52,.98,.08]};
function obstacles(objects,set){
 const result=[];
 for(const obj of objects.values()){
  if(!Object.hasOwn(sizes,obj.type)||obj.owner>=0||obj.state==='hidden'||obj.state==='broken'||
     obj.setting&&obj.setting!==set.setting||obj.zone>=0&&obj.zone!==set.place||
     obj.space!=='any'&&obj.space!==set.space)continue;
  const [w,h,d]=sizes[obj.type];
  result.push({x:obj.x,y:obj.y,z:obj.z,w,h,d});
 }
 return result;
}

// Prefer the nearest clear strip to the director's marks. Score occupied
// strips by overlap if furniture leaves no completely clear alternative.
function clearLane(preferred,props,radius){
 let best=0,min=Infinity;
 for(let i=0;i<=28;i++){
  const depth=clamp(preferred+(i%2?1:-1)*Math.ceil(i/2)*.25,-.55,2.26);
  let score=Math.abs(depth-preferred);
  for(const p of props){
   if(Math.abs(p.x)>3.45+p.w/2)continue;
   score+=10*Math.max(0,radius+p.d/2-Math.abs(depth-p.z));
  }
  if(score<min){min=score;best=depth}
  if(!score)break;
 }
 return best;
}

function choreographPair(q,pair,x,z,cast,props,laneOffset,colorA,colorB){
 const combat=[],sounds=[];
 const scale=(cast[pair[0]].size+cast[pair[1]].size)/2;
 let [a,b]=pair,at=q.start,beat=0;
 let gap=Math.abs(x[a]-x[b]);
 const side=Math.sign(x[b]-x[a])||1;
 // Reserve space for a landing on both sides, even for starts near a wall.
 const center=clamp((x[a]+x[b])/2,-1.5,1.5);
 gap=clamp(gap,1.12*scale,3.5);
 x[a]=center-side*gap/2;x[b]=center+side*gap/2;
 const depth=clearLane(clamp((z[a]+z[b])/2+laneOffset,-.45,1.4),props,.52);
 z[a]=z[b]=depth;
 const marks=[...x];
 while(at<q.end-.01){
  // A cornered fighter regains initiative via parry or flash-step escape.
  const bCornered=Math.abs(marks[b])>2.14&&Math.abs(marks[b])>Math.abs(marks[a]);
  if(bCornered)[a,b]=[b,a];
  const dir=Math.sign(marks[b]-marks[a])||side;
  const rem=q.end-at;
  const last=rem<1.75;
  const canParry=Math.abs(marks[b]-dir*(.88*scale+1.15))<2.95;
  const centered=Math.abs((marks[a]+marks[b])/2)<1.45;
  let move,defense,behind=false,dur;
  if(last){
   move='uppercut';defense='hit';dur=rem;
  }else if(gap>2.45*scale&&rem>1.4){
   // Close wide distance with an anime flash-step (occasionally flanking behind).
   move='dash';defense='dodge';behind=beat%3===1&&Math.abs(marks[b]+dir*.95*scale)<2.8;dur=.66;
  }else if(beat===2&&centered&&rem>2.3){
   // Dramatic mid-fight clash of fists with shockwave & hitstop!
   move='clash';defense='block';dur=1.18;
  }else if(beat%4===1&&canParry){
   move='parry';defense='parry';dur=1.02;
  }else if(beat%4===3){
   move='kick';defense=bCornered?'block':'dodge';dur=1.02;
  }else{
   move='combo';defense=beat%3===2?'dodge':'block';dur=1.34;
  }
  const knockback=last?Math.min(1.28,Math.max(0,3.55-dir*marks[b])):
   move==='kick'&&defense!=='dodge'?Math.min(.95,Math.max(0,3.2-dir*marks[b])):
   defense==='block'&&move==='combo'?.42:0;
  const end=Math.min(q.end,at+dur);
  combat.push({attacker:a,defender:b,start:at,end,move,defense,knockback,behind,color:a===pair[0]?colorA:colorB});
  const pan=clamp((marks[a]+marks[b])/7,-.65,.65);
  const sound=(u,name,gain=.72,p=pan)=>sounds.push({at:mix(at,end,u),name,gain,pan:p});
  if(move==='dash'){
   sound(.16,'flashStep',.72);
  }else if(move==='clash'){
   sound(.1,'whoosh',.52);sound(.22,'animeClash',.86);sound(.22,'metalClash',.56);
  }else if(move==='parry'){
   sound(.14,'whoosh',.54);sound(.34,'metalClash',.82);sound(.38,'hit',.52);
  }else if(move==='combo'){
   sound(.14,'whoosh',.56);
   if(defense!=='dodge'){sound(.24,'hit',.72);sound(.5,'hit',.76);sound(.74,'heavyHit',.9);}
   else{sound(.46,'whoosh',.5);sound(.72,'whoosh',.52);}
  }else{
   sound(.16,'whoosh',.6);
   if(defense!=='dodge'){
    sound(.38,'heavyHit',.9);
    if(knockback>.85)sound(.84,'bodyFall',.62,clamp((marks[b]+dir*knockback)/3.5,-.75,.75));
   }
  }

  // Update deterministic tracking marks for next beat
  if(move==='dash'){
   const contactDist=.92*scale;
   marks[a]=behind?marks[b]+dir*contactDist:marks[b]-dir*contactDist;
  }else if(move==='clash'){
   const mid=(marks[a]+marks[b])/2;
   marks[a]=mid-dir*.62*scale;marks[b]=mid+dir*.62*scale;
  }else{
   marks[a]=marks[b]-dir*((move==='kick'||move==='uppercut'?.85:.88)*scale+(move==='parry'?1.15:0));
   if(defense!=='dodge'&&move!=='parry')marks[b]+=dir*knockback;
  }
  gap=Math.abs(marks[b]-marks[a]);
  // Keep initiative after a dash so the dash immediately leads into an attack!
  if(move!=='dash')[a,b]=[b,a];
  at=end;beat++;
 }
 return {combat,sounds};
}

function duel(q,t,ids,x,z,cast,props){
 const allCombat=[],allSounds=[];
 const pairs=[];
 for(let k=0;k+1<ids.length;k+=2)pairs.push([ids[k],ids[k+1]]);
 pairs.forEach((pair,pIdx)=>{
  const laneOff=pairs.length>1?(pIdx===0?-.32:.48):0;
  const res=choreographPair(q,pair,x,z,cast,props,laneOff,pIdx?'#ff7fa8':'#ffc058',pIdx?'#7cf5a8':'#69eeff');
  allCombat.push(...res.combat);
  allSounds.push(...res.sounds);
 });
 const state=evaluateCombat({combat:allCombat},t,x,z,cast);
 for(const [i,o] of state.overrides){
  if(!ids.includes(i))continue;
  o.directed=true;o.prop='none';
 }
 // Compute subtle impact shake pulse from hitstop/active bursts
 let shake=state.hitstop?.22:0;
 for(const o of state.overrides.values())if(o.hitPulse>.5)shake=Math.max(shake,.12*o.hitPulse);
 return {...state,sounds:allSounds,shake};
}

function shootout(q,t,ids,x,z,cast,inside,props){
 const overrides=new Map(),sounds=[],shots=[];
 const mode=q.actionMode;
 const tactical=mode==='tactical';
 const ambush=mode==='ambush';
 const sign=x[ids[0]]<=x[ids[1]]?-1:1;
 const duration=q.end-q.start;
 const turns=Math.max(1,Math.round(duration/(tactical?1.65:1.52))),span=duration/turns;
 const turn=clamp(Math.floor((t-q.start)/span),0,turns-1);
 const phase=(t-q.start)/span-turn;
 const activeTeam=k=>ambush?0:k%2;
 const teamA=ids.filter((_,i)=>i%2===0);
 const teamB=ids.filter((_,i)=>i%2===1);
 const teams=[teamA,teamB];
 const depth=clearLane(clamp((z[ids[0]]+z[ids[1]])/2,-.45,1.8),props,1.08);
 const avgSize=ids.reduce((acc,id)=>acc+cast[id].size,0)/ids.length;

 // Primary flank barriers + optional forward tactical cover in tactical/multi-actor scenes.
 const baseDist=tactical?2.25:1.68;
 const boxes=[
  {x:sign*baseDist,z:depth+sign*.24,w:.86,h:1.22*avgSize,d:1.64,kind:inside?'wood':'concrete'},
  {x:-sign*baseDist,z:depth-sign*.24,w:.86,h:1.22*avgSize,d:1.64,kind:inside?'wood':'concrete'}
 ];
 if(tactical||ids.length>2){
  // Low central tactical cover that fighters can sprint to and shoot across!
  boxes.push({x:0,z:depth+.34,w:.76,h:.84*avgSize,d:1.28,kind:inside?'wood':'concrete'});
 }

 // Compute per-actor tactical state: peek-and-fire, suppressing fire, reload crouch, or cover sprint.
 const shooterTeam=activeTeam(turn), targetTeam=1-shooterTeam;
 teams.forEach((members,teamIdx)=>{
  const side=teamIdx?-sign:sign;
  const homeBox=boxes[teamIdx];
  const isShootingTeam=teamIdx===shooterTeam;
  // Reload cycle: after 2 active turns for a team, briefly duck & reload on early phase.
  const teamVolleyCount=Math.floor(turn/2);
  const reloading=!isShootingTeam&&turn>0&&teamVolleyCount%2===1&&phase<.45;

  members.forEach((id,mIdx)=>{
   const size=cast[id].size;
   const squadSpread=members.length>1?(mIdx===0?-.44:.48):0;
   // In tactical mode, lead fighter sprints forward to the low mid-cover on turns >= 1!
   const advancing=tactical&&mIdx===0&&teamIdx===0;
   const targetX=advancing&&turn>=1?(boxes[2].x+side*(boxes[2].w/2+.46*size)):(homeBox.x+side*(homeBox.w/2+.46*size));
   const prevX=advancing&&turn>=2?targetX:(homeBox.x+side*(homeBox.w/2+.46*size));
   const sprintU=advancing&&turn===1?ease(phase/.42):1;
   const sprinting=advancing&&turn===1&&phase<.42;

   const shift=k=>((Math.floor(k/2)+teamIdx+mIdx)%2?1:-1)*.32+squadSpread;
   const lane=mix(shift(turn),shift(turn+1),ease((phase-.72)/.28));
   const peekStart=sprinting?.44:.08;
   const peek=isShootingTeam?ease((phase-peekStart)/.2)*(1-ease((phase-.72)/.2)):0;

   x[id]=mix(prevX,targetX,sprintU)+side*(.15*(1-peek));
   z[id]=(advancing&&turn>=1?mix(homeBox.z,boxes[2].z,sprintU):homeBox.z)+lane;

   let act='takeCover';
   if(sprinting)act='runRight';
   else if(peek>.04)act='aim';
   else if(reloading)act='crouch';

   overrides.set(id,{
    dx:0,dz:0,dy:0,lookDir:-side,action:act,
    phase,peek,shotAge:null,directed:true,
    walking:sprinting,running:sprinting,
    prop:ambush&&teamIdx===1?'none':'gun'
   });
  });
 });

 let shake=0;
 for(let k=0;k<turns;k++){
  const sTeamIdx=activeTeam(k), tTeamIdx=1-sTeamIdx;
  const sTeam=teams[sTeamIdx], tTeam=teams[tTeamIdx];
  const shooterSide=sTeamIdx?-sign:sign;
  const targetSide=-shooterSide;
  const sPan=clamp(shooterSide*.52,-.7,.7), tPan=clamp(targetSide*.52,-.7,.7);
  if(tactical&&k===1)sounds.push({at:q.start+k*span+.05,name:'footstep',gain:.52,pan:sPan*.5});
  if(k>0&&Math.floor(k/2)%2===1)sounds.push({at:q.start+k*span+.18,name:'reload',gain:.52,pan:tPan});
  const suppressing=k%3===2;
  const pulses=span<.65?[.45]:suppressing?[.28,.40,.52,.64]:k%3===1?[.34,.56]:[.32,.47,.62];
  for(const [pIdx,u] of pulses.entries()){
   const at=q.start+(k+u)*span;
   sounds.push({at,name:'gunshot',gain:suppressing?.74:.68,pan:sPan});
   // Cover impact & ricochet foley timed right as the bullet hits the opposite barrier
   sounds.push({at:at+.055,name:inside?'woodHit':'concreteHit',gain:.52,pan:tPan});
   if(!inside&&(k+pIdx)%3===0)sounds.push({at:at+.065,name:'ricochet',gain:.46,pan:tPan});
   const age=t-at;
   if(k!==turn||age<0||age>.32)continue;
   const id=sTeam[pIdx%sTeam.length];
   const other=tTeam[pIdx%tTeam.length];
   const s=cast[id].size, os=cast[other].size;
   const ov=overrides.get(id);
   if(ov.running)continue;
   const dir=ov.lookDir;
   const source=[x[id]+dir*.77*s,.15+1.57*s,z[id]];
   // Aim slightly varied between upper cover edge (suppressing) and torso height
   const aimY=suppressing?(.86+pIdx*.08)*os:(.82+u*.42)*os;
   const aim=[x[other],.15+aimY,z[other]];
   const contact=firstCover(source,aim,[...boxes,...props]);
   if(age<.14){ov.action='shoot';ov.shotAge=age;shake=Math.max(shake,.09*(1-age/.14));}
   shots.push({
    id,source,end:contact?.point??aim,blocked:!!contact,age,
    material:contact?.box?.kind||(inside?'wood':'concrete'),dir
   });
   const reaction=overrides.get(other);
   reaction.hitPulse=Math.max(reaction.hitPulse||0,Math.sin(Math.PI*clamp((age-.04)/.22,0,1)));
   if(!contact)reaction.action='hitReact';
  }
 }
 return {overrides,combatFx:[],hitstop:false,hitstopT:null,boxes,shots,sounds,inside,shake};
}

// Use the same start marks for every sample. Neither playback order nor the
// previous frame's animation state can influence a replay or an offline export.
export function directAction(q,t,x,z,cast,set,eligible,objects){
 const ids=cast.map((_,i)=>i).filter(i=>eligible[i]).slice(0,4);
 if(ids.length<2||!q?.actionMode||q.actionMode==='off')return null;
 ids.forEach((id,i)=>{
  const mark=q.blocking[id];
  const side=i%2?1:-1;
  const row=Math.floor(i/2);
  x[id]=mark?.manual?mark.x:side*(1.15+row*.75);
  z[id]=mark?.manual?mark.z:row*.45;
 });
 const props=obstacles(objects,set);
 return q.actionMode==='duel'?duel(q,t,ids,x,z,cast,props):shootout(q,t,ids,x,z,cast,set.inside,props);
}
