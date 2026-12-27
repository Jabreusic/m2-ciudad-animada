import * as T from '../vendor/three.module.js';
import {home} from './home-catalog.js';

const ink='#223041',steel='#a5b7c0',light='#fff4d9',black='#121e29',glass='#50798a',gold='#f1b041',red='#dc4f38',blue='#279bc1';
const pi=Math.PI,Q=pi/2;

// Batch fixed parts on each hinge so a whole grille costs one draw call.
export function homeModel(type,color=home[type][1]){
 const root=new T.Group(),batches=new Map(),updates=[];
 root.name=type;
 function pivot(x,y,z,fn){
  const g=new T.Group();g.position.set(x,y,z);root.add(g);
  updates.push((t,on,u)=>fn(g,t,on,u));return g;
 }
 function part(shape,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,parent=root){
  if(!batches.has(parent))batches.set(parent,{});
  const groups=batches.get(parent);
  (groups[shape]??=[]).push([c,x,y,z,w,h,d,rx,ry,rz]);
 }
 const box=(...a)=>part('box',...a);
 const cyl=(c,x,y,z,r,h,p=root)=>part('cyl',c,x,y,z,r,h,r,0,0,0,p);
 const disc=(c,x,y,z,r,h,p=root)=>part('cyl',c,x,y,z,r,h,r,Q,0,0,p);
 const oval=(c,x,y,z,w,h,d,p=root,a=0)=>part('oval',c,x,y,z,w,h,d,0,0,a,p);
 const ring=(c,x,y,z,r,p=root)=>part('ring',c,x,y,z,r,r,r,0,0,0,p);
 const panel=(c,x,y,z,w,h,d,p)=>box(c,x,y,z,w,h,d,0,0,0,p);
 const powered=pivot(0,0,0,(g,t,on)=>g.visible=on);
 function led(x,y,z){disc(black,x,y,z,.045,.024);disc('#76ffc2',x,y,z+.015,.031,.02,powered)}
 function vents(x,y,z,n,w){for(let i=0;i<n;i++)box(ink,x,y+i*.042,z,w,.018,.018)}
 function dial(x,y,z){
  disc(ink,x,y,z,.096,.04);disc(light,x,y,z+.035,.076,.054);box(ink,x,y+.04,z+.067,.014,.052,.01);
 }
 function cabinet(w,h,d){
  box(ink,0,.07,0,w*.94,.14,d*.92);
  box(color,0,(h+.12)/2,-.035,w,h-.12,d-.07);
  box(light,0,h-.033,0,w+.025,.066,d);
 }
 if(type==='fridge'){
  cabinet(1.6,3.22,1.14);
  box(ink,0,1.25,.51,1.52,2.19,.03);
  box('#cbeced',0,1.25,.53,1.4,2.04,.03);
  for(let i=0;i<3;i++){
   const y=.34+i*.64;
   box(light,0,y,.6,1.45,.055,.17);
   for(let j=0;j<4;j++){
    const x=-.51+j*.34;
    cyl([red,gold,blue,'#419361'][(i+j)%4],x,y+.2,.61,.112,.34);
    cyl(light,x,y+.4,.61,.068,.065);
    cyl(light,x,y+.18,.61,.114,.1);
   }
  }
  const door=pivot(-.8,.15,.74,(g,t,on,u)=>g.rotation.y=-1.78*u);
  panel(color,.8,1.09,0,1.6,2.18,.1,door);
  panel(steel,.8,1.09,-.056,1.5,2.08,.03,door);
  panel(color,0,2.79,.61,1.6,.81,.36);
  box(ink,0,2.36,.62,1.57,.036,.32);
  for(const [p,x,y,z] of [[root,.61,2.78,.85],[door,1.41,1.78,.12]]){
   panel(ink,x,y,z,.07,.51,.085,p);
   for(const s of [-1,1])panel(steel,x,y+s*.23,z-.045,.08,.06,.13,p);
  }
  panel(light,.55,1.54,.058,.54,.52,.018,door);
  for(let i=0;i<3;i++)panel(blue,.54,1.4+i*.09,.073,.36,.016,.01,door);
  disc(red,.55,1.77,.086,.07,.024,door);
  for(let i=0;i<3;i++)disc([red,gold,blue][i],-.6+i*.18,2.92,.81,.063,.04);
 }else if(type==='stove'){
  cabinet(1.84,1.42,1.23);
  box(color,0,1.63,-.54,1.83,.46,.12);
  box(ink,0,1.68,-.47,.56,.18,.04);
  panel('#80f5cb',0,1.68,-.44,.29,.05,.02,powered);
  for(const x of [-.46,.46])for(const z of [-.26,.29]){
   cyl(black,x,1.44,z,.246,.04);cyl(steel,x,1.47,z,.155,.026);
   for(let j=0;j<3;j++)box(ink,x,1.509,z,.59,.04,.036,0,j*pi/3);
   if(z>0)for(let i=0;i<12;i++)oval('#50cfff',x+.17*Math.cos(i*pi/6),1.54,z+.17*Math.sin(i*pi/6),.023,.055,.023,powered);
  }
  box(steel,0,1.25,.596,1.84,.28,.084);
  for(let i=-2;i<=2;i++)dial(.34*i,1.25,.65);
  box(black,0,.62,.57,1.65,.86,.065);
  for(let j=0;j<3;j++)box(steel,0,.35+j*.24,.615,1.43,.024,.026);
  const door=pivot(0,.17,.66,(g,t,on,u)=>g.rotation.x=u*1.47);
  panel(ink,0,.46,0,1.78,.89,.078,door);
  panel(glass,0,.4,.047,1.48,.54,.027,door);
  panel(steel,0,.805,.105,1.52,.065,.1,door);
  panel('#83a1a9',0,.52,.065,1.31,.036,.015,door);
 }else if(type==='washer'){
  cabinet(1.53,1.76,1.21);
  box(steel,0,1.52,.56,1.51,.31,.1);dial(0,1.52,.62);
  box(light,-.44,1.53,.63,.47,.19,.04);box(ink,-.44,1.57,.66,.33,.031,.03);
  box(ink,.44,1.53,.62,.42,.19,.04);led(.55,1.53,.65);
  disc(ink,0,.78,.55,.547,.092);disc(steel,0,.78,.61,.432,.044);
  const drum=pivot(0,.78,.653,(g,t,on)=>g.rotation.z=on?t*4:0);
  for(let i=0;i<6;i++){
   const a=i*pi/3;
   oval([glass,light,blue][i%3],.239*Math.cos(a),.239*Math.sin(a),0,.14,.1,.035,drum,a);
  }
  const door=pivot(-.5,.78,.72,(g,t,on,u)=>g.rotation.y=-1.93*u);
  ring(black,.5,0,0,.49,door);ring(steel,.5,0,.02,.454,door);
  panel(ink,.98,0,.044,.091,.23,.075,door);
  vents(.54,.19,.54,3,.28);
 }else if(type==='microwave'){
  cabinet(1.42,.78,.88);
  box(black,-.16,.424,.38,1.03,.52,.046);
  box(light,-.16,.218,.416,.88,.027,.036);
  const door=pivot(-.7,.445,.47,(g,t,on,u)=>g.rotation.y=-1.95*u);
  panel(ink,.55,0,0,1.1,.636,.07,door);
  panel(glass,.5,0,.04,.79,.43,.02,door);
  for(let i=0;i<6;i++)panel(ink,.5,-.15+i*.059,.059,.735,.012,.01,door);
  panel(steel,1,0,.09,.054,.45,.068,door);
  box(black,.55,.59,.4,.23,.149,.061);led(.55,.59,.439);
  dial(.55,.295,.435);
 }else if(type==='fan'){
  cyl(ink,0,.05,0,.5,.1);cyl(color,0,.117,0,.39,.06);
  cyl(color,0,.52,0,.088,.82);cyl(steel,0,1.3,0,.055,1.1);
  const head=pivot(0,1.83,0,(g,t,on)=>g.rotation.y=on?.47*Math.sin(t*1.28):0);
  disc(ink,0,0,-.09,.207,.39,head);
  const blades=pivot(0,0,.14,(g,t,on)=>g.rotation.z=on?-t*10:0);head.add(blades);
  for(let j=0;j<4;j++){
   const a=j*Q;
   oval(color,.33*Math.cos(a),.33*Math.sin(a),0,.295,.147,.045,blades,a+.39);
  }
  for(let i=0;i<12;i++)box(ink,0,0,.22,1.31,.012,.014,0,0,i*pi/12,head);
  for(const r of [.34,.52,.665])ring(ink,0,0,.22,r,head);
  disc(color,0,0,.249,.154,.06,head);disc(light,0,0,.285,.087,.025,head);
 }else if(type==='tv'){
  for(const s of [-1,1])box(color,s*.78,.12,0,.083,.29,.48,0,0,s*.46);
  box(color,0,.89,0,2.35,1.35,.139);box(black,0,.9,.075,2.23,1.19,.023);
  panel('#73ceef',0,.9,.1,2.22,1.18,.02,powered);
  disc('#ffdb67',.55,1.2,.12,.21,.023,powered);
  for(let i=0;i<3;i++)oval(['#277c92','#3c995f','#25586a'][i],-.56+.52*i,.649-i*.07,.139+i*.018,.538,.288,.014,powered);
  panel('#2583ac',0,.45,.22,2.22,.28,.025,powered);
  led(.98,.265,.087);
 }else if(type==='waterDispenser'){
  cabinet(.91,1.69,.83);
  box(glass,0,1.14,.36,.76,.75,.05);
  box(ink,0,.78,.43,.75,.065,.19);
  for(const s of [-1,1]){
   box(s<0?red:blue,.18*s,1.425,.44,.16,.106,.18);
   cyl(light,.18*s,1.323,.49,.046,.12);
  }
  vents(0,.29,.356,6,.55);led(.31,1.585,.364);
  cyl('#61b7dc',0,2.16,0,.365,.8);
  for(const y of [1.86,2,2.34,2.49])cyl(blue,0,y,0,.387,.046);
  oval('#70cdef',0,2.55,0,.365,.08,.365);box('#a7deef',-.21,2.21,.299,.046,.52,.035);
 }else if(type==='blender'){
  cyl(ink,0,.04,0,.246,.08);cyl(color,0,.206,0,.226,.305);
  dial(0,.19,.205);cyl(ink,0,.397,0,.192,.093);
  cyl('#abdee0',0,.748,0,.212,.603);cyl(gold,0,.64,0,.214,.336);
  for(let i=0;i<5;i++)box(ink,.064,.57+i*.094,.207,.081,.011,.012);
  box(steel,.292,.77,0,.05,.399,.083);
  for(const y of [.57,.97])box(steel,.244,y,0,.14,.045,.08);
  cyl(ink,0,1.071,0,.247,.059);cyl(color,0,1.131,0,.097,.069);
  const swirl=pivot(0,.814,0,(g,t,on)=>{g.visible=on;g.rotation.y=t*8});
  for(const s of [-1,1])oval(light,.15*s,0,.14*s,.04,.054,.04,swirl);
 }else if(type==='coffeeMaker'){
  box(black,0,.055,0,.68,.11,.63);box(color,0,.54,-.217,.66,1,.195);
  box(color,0,.895,0,.68,.31,.62);led(.222,.88,.32);
  cyl(ink,0,.699,.053,.208,.1);
  cyl(glass,0,.344,.068,.214,.427);cyl('#623a2b',0,.248,.068,.219,.208);
  cyl(black,0,.58,.068,.226,.057);box(ink,.262,.365,.068,.095,.37,.084);
  const drip=pivot(0,0,.09,(g,t,on)=>{g.visible=on;g.position.y=.65-(t*2%1)*.058});
  cyl('#5b3426',0,0,0,.018,.04,drip);
 }else if(type==='riceCooker'||type==='pot'){
  const rice=type==='riceCooker',y=rice?.5:.426;
  cyl(ink,0,.041,0,.319,.082);cyl(color,0,y/2+.034,0,.384,y-.061);
  cyl(ink,0,y,0,.396,.039);cyl('#fff6d9',0,y+.019,0,.343,.014);
  for(const s of [-1,1])box(ink,s*.434,y-.073,0,.183,.082,.137);
  const lid=pivot(0,y+.071,-.383,(g,t,on,u)=>g.rotation.x=-u*1.45);
  cyl(steel,0,0,.383,.404,.061,lid);cyl(ink,0,.078,.383,.095,.093,lid);
  if(rice){box(light,0,.243,.372,.27,.204,.084);led(0,.282,.421);box(red,0,.2,.441,.1,.037,.048)}
 }else if(type==='dishRack'){
  box(color,0,.068,0,1.2,.119,.65);
  for(const s of [-1,1])box(steel,0,.235,s*.293,1.18,.037,.039);
  for(let i=0;i<7;i++)part('cyl',i%2?light:blue,-.46+i*.15,.353,0,.253,.042,.253,0,0,1.31);
 }else if(type==='fruitBowl'){
  cyl(ink,0,.032,0,.305,.06);oval(color,0,.142,0,.524,.145,.524);
  for(let i=0;i<7;i++){
   const a=pi*i/3,x=i===6?0:.31*Math.cos(a),z=i===6?0:.31*Math.sin(a),y=i===6?.399:.294;
   oval([gold,red,'#77ab49'][i%3],x,y,z,.145,.149,.145);
   oval('#367742',x+.04,y+.146,z,.082,.031,.035,root,.4);
  }
 }else if(type==='gasTank'){
  cyl(ink,0,.063,0,.298,.126);cyl(color,0,.611,0,.401,.727);
  for(const y of [.244,.973])oval(color,0,y,0,.401,.222,.401);
  cyl(steel,0,.604,0,.41,.045);cyl(ink,0,1.228,0,.071,.157);
  box(red,0,1.31,0,.233,.052,.075);
  for(const x of [-.21,.21])box(color,x,1.297,0,.051,.322,.163);
  box(color,0,1.452,0,.47,.054,.163);
 }
 const shapes={box:()=>new T.BoxGeometry(),cyl:()=>new T.CylinderGeometry(1,1,1,24),oval:()=>new T.SphereGeometry(1,16,10),ring:()=>new T.TorusGeometry(1,.042,6,36)};
 const tmp=new T.Object3D(),mat=new T.MeshLambertMaterial();
 for(const [parent,groups] of batches)for(const [shape,parts] of Object.entries(groups)){
  const mesh=new T.InstancedMesh(shapes[shape](),mat,parts.length);
  parts.forEach(([c,x,y,z,w,h,d,rx,ry,rz],i)=>{
   tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz);tmp.scale.set(w,h,d);tmp.updateMatrix();
   mesh.setMatrixAt(i,tmp.matrix);mesh.setColorAt(i,new T.Color(c));
  });
  parent.add(mesh);
 }
 root.updateHome=(t,on,open=0)=>updates.forEach(fn=>fn(t,on,open));
 root.updateHome(0,false);
 return root;
}
