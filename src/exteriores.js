// Dimensions are shared by the mesh builder, path planner and actor marks.
export const streets=Object.assign(Object.create(null),{
 casaCrisExt:{curb:-.6,porch:2.3,post:1.85,lamps:[-5.8],pots:[-2.2,2.2],bench:-4.15},
 casaCiwaExt:{curb:-.6,porch:2.2,post:1.75,lamps:[5.6],pots:[-4.95,-4.12],bench:-3.02},
 casaJabreuExt:{curb:-.6,porch:2.35,post:1.92,lamps:[-5.75,5.75],pots:[-2.32,2.32],bench:-4.25},
 restauranteExt:{curb:-.4,lamps:[-6.4,6.4],pots:[-5.25,5.35]}
});
export function frontDoor(o){
 return o?.type==='door'&&!!streets[o.world]&&o.z<=-3.4;
}
export function doorSwing(o,opening=o.opening??0){
 return (frontDoor(o)?1.54:-1.42)*opening;
}
export function knobPoint(o){
 const a=(o.yaw||0)*Math.PI/180,b=a+doorSwing(o),k=o.scale??1;
 return {x:o.x+k*(-.52*Math.cos(a)+.88*Math.cos(b)+.07*Math.sin(b)),
  y:o.y+1.02*k,z:o.z+k*(.52*Math.sin(a)-.88*Math.sin(b)+.07*Math.cos(b))};
}
export const terraceSeats=[
 {id:'rest_ext_table',label:'Terraza izquierda',x:2.34,yaw:Math.PI/2},
 {id:'rest_ext_right',label:'Terraza derecha',x:4.46,yaw:-Math.PI/2}
].map(s=>({...s,mode:'sit',z:-2,y:.04}));

export function streetHeight(world,x,z){
 const s=streets[world];
 if(!s)return 0;
 const ramp=d=>Math.min(1,Math.max(0,.5+d/.25));
 return .05*ramp(s.curb-z)+(s.porch ? .05*ramp(Math.min(s.porch-Math.abs(x),-2.1-z)) : 0);
}

export function streetSolids(world,add){
 const s=streets[world];
 if(!s)return;
 add('pared_fondo',0,-5.3,28,5,3.4);
 for(const x of s.lamps)add('farol_'+x,x,world==='casaCrisExt'?-1.25:world==='casaCiwaExt'?-1.2:world==='casaJabreuExt'?-1.18:-1.15,.24,5.2,.24);
 for(const x of s.pots)add('maceta_'+x,x,-2.55,.72,1.2,.72);
 if(s.porch){
  for(const x of [-s.post,s.post])add('columna_'+x,x,-2.72,.16,3.1,.16);
  add(world+'_banco',s.bench,-2.62,1.66,1.13,.56,0,0,.68);
  if(world==='casaCiwaExt')add('ciwa_mailbox',2.3,-2.05,.46,1.16,.56,.12);
  else if(world==='casaJabreuExt')add('jabreu_intercom',2.45,-2.1,.38,1.32,.38);
  else add('cris_mailbox',3.4,-1.85,.42,1.21,.54);
 }else{
  add('rest_ext_menu',-2.25,-2.15,.94,1.35,.55);
  add('rest_ext_service',3.4,-2,1.24,.91,1.24);
  for(const a of terraceSeats)add(a.id,a.x,a.z,.48,1.18,.48,a.yaw,0,.68);
 }
}

// A recessed doorway leaves enough room for the actor to cross the threshold.
export function buildFrontage(world,objects,{box,cyl,sph,nightLamp,dayNightPane,signboard}){
 const s=streets[world],cris=world==='casaCrisExt',jabreu=world==='casaJabreuExt',restaurant=!s.porch;
 const [width,height,wall,trim]=restaurant?[13.6,5.55,'#f0dfca','#9c2f34']:cris?[12.6,5.35,'#dfe8df','#2d6d66']:jabreu?[12.8,5.4,'#e6dfd1','#1e3346']:[12.2,5.15,'#d18958','#a6533c'];
 const halfGap=.535,side=width/2-halfGap;
 for(const k of [-1,1]){
  const x=k*(halfGap+side/2);
  box(wall,x,(height+.15)/2,-5.3,side,height-.15,3.4);
  box(trim,x,.73,-3.56,side,1.16,.12);
  box('#eed9ae',x,1.34,-3.49,side,.06,.07);
  box('#543829',k*.545,1.27,-4.54,.036,2.25,1.92);
 }
 box(wall,0,(height+2.36)/2,-5.3,1.08,height-2.36,3.4);
 box('#211c25',0,1.26,-5.5,1.09,2.25,.08);
 box('#967258',0,.145,-4.54,1.07,.08,1.92);
 if(!objects?.some(o=>o.type==='door'&&o.world===world)){
  box(trim,0,1.25,-3.54,1.07,2.2,.08);
  sph('#eda54a',.37,1.2,-3.45,.06,.06,.06);
 }
 // Pavement joints, painted kerb, storm drains and neighbouring houses.
 for(let i=-10;i<=10;i++){
  box('#9e998c',i*1.15,.191,(s.curb-3.5)/2,.014,.004,3.5+s.curb);
  box(i%4===0?'#d5a64e':'#aaa699',i*1.15,.164,s.curb,1.14,.055,.1);
 }
 for(const k of [-1,1]){
  box('#333c43',k*4.5,.15,s.curb+.28,1.04,.018,.39);
  for(let i=-5;i<=5;i++)box('#778084',k*4.5+i*.09,.161,s.curb+.28,.04,.012,.33);
  for(const x of [8.4,11.2]){
   box('#e9d5b5',k*x,2.34,-4.28,1.87,1.78,.16);
   dayNightPane(k*x,2.34,-4.18,1.62,1.53,'#749ca7','#ffca77');
   for(let j=-2;j<=2;j++)box('#354958',k*x+j*.31,2.34,-4.14,.033,1.55,.036);
  }
 }
 for(const x of s.pots){
  cyl('#ae5432',x,.43,-2.55,.29,.49);
  cyl('#de8759',x,.67,-2.55,.335,.1);
  cyl('#543b2b',x,.72,-2.55,.28,.022);
  for(let j=0;j<9;j++){
   const a=j*2.4,dx=Math.cos(a),dz=Math.sin(a);
   sph(j%2?'#296847':'#538946',x+.21*dx,.91+.065*(j%3),-2.55+.2*dz,.14,.25,.135);
   sph(cris?'#fff0bb':jabreu?'#f4b844':restaurant?'#ff9345':'#dd4971',x+.245*dx,1.13+.064*(j%3),-2.55+.235*dz,.085,.078,.085);
  }
 }
 if(s.bench){
  const x=s.bench;
  for(const dx of [-.64,.64]){
   box('#33403d',x+dx,.415,-2.62,.085,.45,.47);
   box('#33403d',x+dx,.865,-2.85,.075,.61,.072);
  }
  for(let j=0;j<3;j++){
   box(jabreu?'#8d5734':'#9d5936',x,.646,-2.8+.18*j,1.66,.068,.163);
   box(cris?'#38746a':jabreu?'#2c4b66':'#bd7042',x,.811+.14*j,-2.825,1.66,.113,.08);
  }
  for(const wx of [-1,1]){
   const cx=wx*(cris?3.4:jabreu?3.55:3.2);
   for(let i=-3;i<=3;i++)box(cris?'#f4eee0':jabreu?'#243544':'#543628',cx+i*.245,2.43,-3.4,.023,1.65,.036);
   box(trim,cx,2.1,-3.39,1.86,.045,.045);
   if(!cris&&!jabreu)for(let i=0;i<3;i++)box('#bd986d',cx,2.68-i*.105,-3.425,1.76,.067,.04);
  }
  // Decorative perforated blocks under the eaves.
  for(const side of [-1,1])for(let n=0;n<8;n++){
   const x=side*(2.1+n*.46);
   box('#f7e7c8',x,4.28,-3.55,.432,.33,.12);
   for(const dx of [-.093,.093])box(trim,x+dx,4.28,-3.48,.12,.21,.025);
  }
 }else{
  signboard(-2.25,.91,-2.035,.91,.83,{bg:'#193b32',border:'#f3ce86',title:'HOY',subtitle:'MANGÚ'});
  for(const x of [-2.63,-1.87])for(const z of [-2.32,-1.98])box('#593824',x,.42,z,.067,.46,.065);
  for(const {x,yaw} of terraceSeats){
   const back=x-.22*Math.sin(yaw);
   box('#9c2f34',x,.63,-2,.48,.1,.48);
   for(const dx of [-.18,.18])for(const dz of [-.18,.18])box('#512e24',x+dx,.39,-2+dz,.058,.4,.058);
   for(const dz of [-.18,.18])box('#512e24',back,.92,-2+dz,.055,.57,.055);
   for(const y of [.93,1.11])box('#ad3938',back,y,-2,.065,.145,.47);
  }
  cyl('#512e24',3.4,.227,-2,.37,.075);
  for(const x of [-3.6,3.6]){
   for(const dx of [-.78,.78])box('#533527',x+dx,1.98,-3.465,.064,1.72,.09);
   box('#533527',x,2.42,-3.46,3.2,.073,.08);
   box('#e0b778',x,1.09,-3.43,3.48,.097,.31);
  }
  for(let i=0;i<12;i++)sph('#ffd388',-5.5+i,2.84,-2.5,.062,.08,.062);
  signboard(1.26,1.85,-3.45,.86,.35,{bg:'#225447',border:'#f7d799',title:'ABIERTO',nightGlow:true});
 }
}
