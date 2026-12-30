import {streetSolids,streets,doorSwing} from './exteriores.js';
import {modularFurniture,movableChairs,diningTables,diningSeats} from './anchors.js';
import {home} from './home-catalog.js';
import {getActorWorldScale,getActorWidthFactor} from './character-v3.js';
import {isSeriesRoom} from './zones.js';
import {getFunctionalPropSpec} from './functional-props-3d.js';

const sizes={
 drawerCabinet:[1.12,1.12,1.14],cashRegister:[.56,.47,.44],
 chair:[.52,1.02,.52],table:[1.1,.76,.68],box:[.48,.42,.48],gift:[.44,.4,.44],
 wardrobe:[1.2,2.1,.68],chest:[.64,.57,.42],crate:[.64,.52,.52],
 barrel:[.56,.84,.56],barricade:[1.5,.72,.24],counter:[2.5,1.13,.88]
};
export function slidingDoor(o){
 return o.type==='door'&&['puerta_rest_cocina','puerta_rest_almacen'].includes(o.id);
}
export function stageSolids(set,state){
 const solids=[];
 function add(id,x,z,w,h,d,yaw=0,y=0,seatHeight){
  if(y>2.6||y+h<.17)return;
  solids.push({id,x,z,w:w/2,d:d/2,base:y,seatHeight,top:y+h,c:Math.cos(yaw),s:Math.sin(yaw)});
 }
 for(const o of state.objects.values()){
  if(o.owner>=0||o.containerId||['hidden','stored','consumed','broken'].includes(o.state)||
    o.setting&&o.setting!==set.setting||o.zone>=0&&o.zone!==set.place||
    o.space&&o.space!=='any'&&o.space!==set.space||
    o.world&&o.world!==set.world&&o.world!==set.customWorld?.id)continue;
  const f=modularFurniture[o.type],appliance=home[o.type],k=o.scale??1;
  if(o.type==='door'&&!o.collider){
   const yaw=(o.yaw||0)*Math.PI/180,leaf=yaw+doorSwing(o);
   const x=o.x-.52*k*Math.cos(yaw),z=o.z+.52*k*Math.sin(yaw);
   for(const side of [-1,1])add(o.id,o.x+side*.58*k*Math.cos(yaw),o.z-side*.58*k*Math.sin(yaw),.12*k,2.24*k,.18*k,yaw,o.y);
   if(slidingDoor(o)){
    const slide=1.09*k*(o.opening??0);
    add(o.id,o.x-slide*Math.cos(yaw)-.15*k*Math.sin(yaw),o.z+slide*Math.sin(yaw)-.15*k*Math.cos(yaw),1.04*k,2.14*k,.09*k,yaw,o.y);
   }else add(o.id,x+.52*k*Math.cos(leaf),z-.52*k*Math.sin(leaf),1.04*k,2.14*k,.09*k,leaf,o.y);
   continue;
  }
  const chair=movableChairs[o.type]; const fProp=getFunctionalPropSpec(o.type);
  const [w,h,d]=chair?[chair.w,chair.h,chair.d]:sizes[o.type]??(f?[f.w,f.h,f.d]:appliance?.[2]>=1.5?[appliance[3],appliance[2],1]:(o.collider&&fProp?.collider?fProp.collider:[]));
  if(!o.collider&&!w)continue;
  add(o.id,o.x,o.z,(o.collider?.w??w??fProp?.collider?.[0]??.3)*k,(h??fProp?.collider?.[1]??1)*k,(o.collider?.d??d??fProp?.collider?.[2]??.3)*k,(o.yaw||0)*Math.PI/180,o.y,chair?o.y+chair.seatHeight*k:undefined);
 }
 // Built-in sets use baked meshes instead of editable world objects.
 if(streets[set.world])streetSolids(set.world,add);
 else if(isSeriesRoom(set.world))add('pared_fondo',0,-4.34,18,6,.28);
 if(set.world==='casaCiwaInt'){
  add('ciwa_sofa',-1.2,-2.72,3.6,1.34,1.1,.06,0,.79);
  add(null,2.5,-2,2.2,.8,1.1,-.04);
  add(null,4.1,-3.7,1.9,3.05,.65);
 }else if(set.world==='casaCrisInt'){
  add('cris_sofa',-.4,-3.04,3.88,1.39,1.12,0,0,.91);
  add(null,-.4,-1.15,1.8,.56,.85);
  add(null,-3.4,-3.5,1.68,1.09,.78);
  add('cris_weights_rack',3,-3.4,1.56,.93,.6);
  add('cris_gym_bench',4.6,-2.45,1.85,.67,.66);
  add(null,1.95,-3.45,.66,1.38,.66);
 }else if(set.world==='estudioJabreuInt'){
  add('jabreu_sofa',-4.05,-2.95,2.68,1.34,1.08,0,0,.84);
  add(null,-4.05,-1.35,1.45,.5,.76);
  add('jabreu_desk',-.35,-3.35,2.98,1.55,1.12);
  add('jabreu_desk_seat',-.35,-2.22,.56,1.18,.54,Math.PI,0,.58);
  add('jabreu_guitar_amp',1.75,-3.48,.72,1.55,.62);
  add(null,2.78,-3.1,.18,3.2,2.0);
  add(null,5.12,-3.1,.18,3.2,2.0);
  add(null,4.36,-2.12,1.52,3.2,.16);
  add('jabreu_mic',4.28,-3.42,.42,1.82,.42);
 }else if(set.world==='parqueCancha'){
  add('parque_banca_izq',-5.2,-1.65,1.68,1.12,.52,0,0,.64);
  add('parque_banca_centro',-.6,-1.65,1.68,1.12,.52,0,0,.64);
  add('parque_banca_der',5.4,-1.18,1.68,1.12,.52,0,0,.64);
  add('parque_poste_aro',8.95,-4.4,.32,3.6,.32);
  add(null,-2.3,-2.9,1.65,1.9,.22);
  add(null,1.45,-1.62,.54,.96,.54);
  for(const lx of [-8.5,-2.6,2.8])add('farol_'+lx,lx,-1.55,.24,4.9,.24);
 }else if(set.world==='paseoBarrio'){
  add('pared_fondo',0,-5.3,52,6.4,2.3);
  add('paseo_parada_banca',-5.8,-2.65,1.64,1.1,.48,0,0,.66);
  add('paseo_banca_izq',-1.8,-2.72,1.64,1.1,.48,0,0,.66);
  add('paseo_banca_der',6.2,-2.72,1.64,1.1,.48,0,0,.66);
  add(null,3.15,-.62,.36,.92,.36);
  add(null,-3.4,-2.52,.48,.92,.48);
  for(const tx of [-10.8,3.9,10.8])add('arbol_'+tx,tx,-3.05,.55,3.2,.55);
  for(const lx of [-11.2,-3.7,3.8,11.3])add('farol_'+lx,lx,-.75,.24,5.4,.24);
 }else if(set.world==='street'){
  add('pared_fondo',0,-6.2,64,6.4,1.8);
  add('street_banca_izq',-5.4,-3.1,1.64,1.1,.48,0,0,.66);
  add('street_banca_der',5.4,-3.1,1.64,1.1,.48,0,0,.66);
  for(const tx of [-9.2,9.2])add('arbol_'+tx,tx,-3.6,.55,3.2,.55);
 }else if(set.world==='carroConchoInt'){
  add('concho_back_bench',0,-2.72,6.8,1.35,1.08,0,0,.78);
  add('concho_front_driver',-1.55,-.86,1.48,1.18,.98,0,0,.64);
  add('concho_front_bench',.72,-.86,2.65,1.18,.98,0,0,.64);
  add('concho_dash',0,.62,7.6,.9,.66);
 }else if(set.world==='guaguaInt'){
  add('guagua_chofer',-5.1,-2.15,1.08,1.25,.95,0,0,.68);
  add('guagua_dash',-5.8,-1.85,1.45,1.35,1.65);
  add('guagua_row',.9,-2.75,8.4,1.3,.98,0,0,.68);
  for(const px of [-3.6,.05,5.12])add('tubo_'+px,px,-1.25,.12,4.15,.12);
 }else if(set.world==='restauranteComedor'){
  for(const {x,z} of diningTables)add(null,x,z,1.64,.88,1.64);
  for(const {id,x,z,yaw} of diningSeats)add(id,x,z,.48,1.14,.52,yaw,0,.66);
  add(null,3.8,-2.45,2.92,1.18,1.02);
 }else if(set.world==='restauranteCocina'){
  add(null,-1.2,-3.45,3.3,1.18,1.02);
  add(null,0,-1.4,3.1,1.18,1.08);
 }else if(set.world==='restauranteAlmacen'){
  add('palet_izq',-1.4,-1.65,2.2,.24,1.16);
  add('palet_der',2.55,-2,1.3,.24,1.16);
  for(const x of [-2.4,3.2])add(null,x,-3.66,3.4,3.7,.96);
  add(null,1,-2.45,1.58,.92,.92);
 }
 set.customWorld?.furniture?.forEach((o,i)=>{
  const f=modularFurniture[o?.type];
  if(!f)return;
  const table=['table','desk','workbench'].includes(o.type);
  add(o.id||'furn_'+(i+1),+o.x||0,Number.isFinite(+o.z)?+o.z:-2.2,table?1.8:f.w,f.h,table?.9:f.d,+o.yaw||0);
 });
 for(const o of set.customWorld?.props||[]){
  if(o?.h>=.35&&o.w>=.2)add(null,+o.x||0,+o.z||-2,o.w,o.h,o.d||o.w,+o.rotY||0,(+o.y||.5)-o.h/2);
 }
 return solids;
}
export function seatSolid(boxes,seat){
 if(seat?.mode!=='sit')return;
 const id=String(seat.id)
  .replace(/^(ciwa|cris|jabreu)_sofa_(left|center|right)$/,'$1_sofa')
  .replace(/^concho_atras_[1-4]$/,'concho_back_bench')
  .replace(/^concho_delante_[12]$/,'concho_front_bench')
  .replace(/^concho_chofer$/,'concho_front_driver')
  .replace(/^guagua_asiento_[1-5]$/,'guagua_row');
 return boxes.find(b=>b.id===id);
}
export function actorRadius(actor){
 return .33*getActorWorldScale(actor)*Math.sqrt(getActorWidthFactor(actor));
}
const local=(b,p)=>[(p.x-b.x)*b.c-(p.z-b.z)*b.s,(p.x-b.x)*b.s+(p.z-b.z)*b.c];
const world=(b,x,z)=>({x:b.x+x*b.c+z*b.s,z:b.z-x*b.s+z*b.c});
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Clip a segment against the two local slabs of an expanded, rotated footprint.
function entry(b,a,end,r){
 const p=local(b,a),q=local(b,end);
 let lo=0,hi=1;
 for(let i=0;i<2;i++){
  const half=(i?b.d:b.w)+r-1e-7,v=q[i]-p[i];
  if(Math.abs(v)<1e-9){
   if(Math.abs(p[i])>=half)return Infinity;
   continue;
  }
  const t=(-half-p[i])/v,u=(half-p[i])/v;
  lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
  if(lo>=hi)return Infinity;
 }
 return lo;
}
export function clearMark(p,boxes,r){
 if(!boxes.some(b=>entry(b,p,p,r)===0))return p;
 let best,dist=Infinity;
 for(const b of boxes){
  const [x,z]=local(b,p),w=b.w+r,d=b.d+r;
  for(const u of [-w,x,w])for(const v of [-d,z,d]){
   const q=world(b,u,v),delta=length(p,q);
   if(delta<dist&&!boxes.some(o=>entry(o,q,q,r)===0)){best=q;dist=delta}
  }
 }
 return best??p;
}

// A* over visible corners. Recompute from the authored marks for random access.
function path(start,end,boxes,r){
 const clear=(p,q)=>!boxes.some(b=>entry(b,p,q,r)<1);
 if(clear(start,end))return [start,end];
 const nodes=[start,end];
 for(const b of boxes)for(const x of [-1,1])for(const z of [-1,1]){
  const p=world(b,x*(b.w+r),z*(b.d+r));
  if(b.id!=='pared_fondo'&&clear(p,p))nodes.push(p);
 }
 const cost=nodes.map(()=>Infinity),prev=[],done=new Set();
 cost[0]=0;
 while(true){
  let i=-1,min=Infinity;
  nodes.forEach((p,j)=>{
   const score=cost[j]+length(p,end);
   if(!done.has(j)&&score<min){i=j;min=score}
  });
  if(i<0)return [start,start];
  if(i===1){
   const route=[];
   for(;i!=null;i=prev[i])route.unshift(nodes[i]);
   return route;
  }
  done.add(i);
  nodes.forEach((p,j)=>{
   if(done.has(j))return;
   const d=cost[i]+length(nodes[i],p);
   if(d<cost[j]&&clear(nodes[i],p)){cost[j]=d;prev[j]=i}
  });
 }
}
export function walkRoute(a,b,u,boxes,r,seats=[]){
 // Prefer the front edge. A table can block it, so allow a lateral approach to chairs.
 function mark(p){
  const seat=seats.find(s=>length(s,p)<.035);
  const support=seatSolid(boxes,seat);
  if(!support)return {gate:clearMark(p,boxes,r)};
  const [x,z]=local(support,p);
  const gates=[world(support,x,support.d+r)];
  if(support.w<.5)for(const side of [-1,1])gates.push(world(support,side*(support.w+r),z));
  const gate=gates.find(q=>!boxes.some(o=>o!==support&&entry(o,p,q,r)<1));
  return gate?{gate,support}:{gate:clearMark(p,boxes,r)};
 }
 const from=mark(a);
 if(length(a,b)<1e-6){
  const p=from.support?a:from.gate;
  return {...p,dx:0,dz:0,total:0,support:from.support};
 }
 const to=mark(b);
 let points=path(from.gate,to.gate,boxes,r);
 if(from.support)points.unshift(a);
 if(to.support&&points.at(-1)===to.gate)points.push(b);
 const spans=points.slice(1).map((p,i)=>length(points[i],p));
 const total=spans.reduce((sum,v)=>sum+v,0);
 let remaining=total*u;
 for(let i=0;i<spans.length;i++){
  if(remaining>spans[i]&&i+1<spans.length){remaining-=spans[i];continue}
  const p=points[i],q=points[i+1],k=remaining/(spans[i]||1),dx=q.x-p.x,dz=q.z-p.z;
  return {x:p.x+k*dx,z:p.z+k*dz,dx,dz,total,support:i===0&&from.support||i===spans.length-1&&to.support};
 }
}

// Clearance from a sprite's center along the screen horizontal, in world units.
export function armClearance(boxes,pose,yaw){
 const limit=dir=>{
  const end={x:pose.x+dir*Math.cos(yaw),z:pose.z-dir*Math.sin(yaw)};
  let d=1;
  for(const b of boxes){
   if(b.top<pose.y+pose.jump+.65||b.base>pose.y+pose.jump+1.9||
      b===pose.chair||b.id===pose.anchorId&&b.id!=null||entry(b,pose,pose,.09)===0)continue;
   d=Math.min(d,entry(b,pose,end,.09));
  }
  return d;
 };
 return [limit(-1),limit(1)];
}
