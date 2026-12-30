// M2 Extended 3D World Prop Models (Three.js).
// Builds recognizable 3D models with smooth hinge/drawer/power hooks for all interactive objects.
import * as THREE from '../vendor/three.module.js';
import {movableChairs} from './anchors.js';
import {isFunctional3DProp,buildFunctionalPropThreeMesh} from './functional-props-3d.js';

const lam=color=>new THREE.MeshLambertMaterial({color});
const bas=color=>new THREE.MeshBasicMaterial({color});
const box=(w,h,d,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);return o;};
const cyl=(rt,rb,h,m,x=0,y=0,z=0,s=12)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,s),m);o.position.set(x,y,z);return o;};

// Beveled injection-molded rectangular shell. All pieces share a matte plastic
// color, rounded edges and the same local dimensions as the chair registry.
function moldedPlate(w,h,thickness,r,material){
 const s=new THREE.Shape(),x=w*.5,y=h*.5;
 s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);
 s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);
 s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);
 s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);
 const geo=new THREE.ExtrudeGeometry(s,{depth:thickness,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:2,curveSegments:5});
 return new THREE.Mesh(geo,material);
}
// Molded rail with a rounded rectangular section, aligned to end positions.
function moldedRail(a,b,width,depth,material){
 const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start),len=delta.length();
 const m=moldedPlate(width,len,depth,Math.min(.012,width*.35),material);
 m.geometry.translate(0,0,-depth*.5);
 m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
 m.position.copy(start.add(end).multiplyScalar(.5));return m;
}
export function buildPlasticChair(obj={}){
 const g=new THREE.Group(),def=movableChairs.plasticChair;
 const mat=new THREE.MeshStandardMaterial({color:obj.color||'#f5f5f1',roughness:.62,metalness:0});
 const add=(m,name)=>{m.name=name;g.add(m);return m;};
 // Broad front edge and slightly smaller rounded shell at the rear.
 const seat=add(moldedPlate(.468,.455,.028,.055,mat),'moldedSeat');seat.rotation.x=-Math.PI/2;seat.position.set(0,def.seatHeight-.034,0);
 const apron=add(moldedPlate(.438,.055,.018,.020,mat),'frontApron');apron.position.set(0,.397,.207);
 // Four tapered, splayed feet. The whole geometry remains inside the physical
 // footprint; wide upper attachments blend into the seat molding.
 for(const x of [-1,1])for(const z of [-1,1]){
  const leg=add(moldedRail([x*.204,.424,z*.197],[x*.258,.035,z*.258],.047,.043,mat),'splayedLeg');
    const pa=leg.geometry.attributes.position;let minY=Infinity,maxY=-Infinity;
  for(let i=0;i<pa.count;i++){minY=Math.min(minY,pa.getY(i));maxY=Math.max(maxY,pa.getY(i));}
  for(let i=0;i<pa.count;i++){const k=1-.27*(pa.getY(i)-minY)/(maxY-minY);pa.setXYZ(i,pa.getX(i)*k,pa.getY(i),pa.getZ(i)*k);}
  pa.needsUpdate=true;leg.geometry.computeVertexNormals();
  const foot=add(moldedPlate(.041,.028,.034,.006,mat),'foot');foot.position.set(x*.258,.020,z*.258-.017);
 }
 // Reclined fan back, taller in the center; the slatted vents are actual open
 // geometry rather than a printed pattern. The top rail is a physical handhold.
 for(const side of [-1,1]){
  add(moldedRail([side*.205,.427,-.175],[side*.218,.866,-.255],.046,.036,mat),'backPost');
  add(moldedRail([side*.215,.438,.155],[side*.258,.668,.157],.044,.040,mat),'armSupport');
  add(moldedRail([side*.258,.674,.181],[side*.229,.674,-.195],.050,.045,mat),'armrest');
  add(moldedRail([side*.23,.68,-.192],[side*.209,.74,-.23],.044,.035,mat),'armBackJoin');
 }
 for(let j=-2;j<=2;j++){
  const x=j*.076;
  add(moldedRail([x*.82,.477,-.181],[x,.867,-.259],.045,.027,mat),'ventSlat');
 }
 const rim=new THREE.Shape();rim.moveTo(-.222,-.031);rim.quadraticCurveTo(-.233,-.009,-.214,.009);rim.quadraticCurveTo(0,.045,.214,.009);rim.quadraticCurveTo(.233,-.009,.222,-.031);rim.quadraticCurveTo(0,-.004,-.222,-.031);
 const top=add(new THREE.Mesh(new THREE.ExtrudeGeometry(rim,{depth:.032,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:3,curveSegments:12}),mat),'backGrip');
 top.position.set(0,def.grip.y-.0035,def.grip.z-.016);top.rotation.x=.10;
 // Separate cap is not necessary: this is a stackable one-piece monobloc.
 g.userData.chairSpec=def;
 return g;
}

export function buildExtendedPropModel(obj,mat){
 const g=new THREE.Group();
 const t=obj.type;
 const isOn=obj.powered===true;
 const op=obj.opening??(obj.state==='open'?1:0);

 // ── Personales ─────────────────────────────────────────────────────────────
 if(t==='guitar'){
  const wood=lam('#d98834'),neck=lam('#6e4022'),dark=lam('#29201e'),str=lam('#e5cb90');
  const body=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),wood);body.scale.set(.17,.15,.045);body.position.set(-.17,.16,0);g.add(body);
  const upper=new THREE.Mesh(new THREE.SphereGeometry(1,18,10),wood);upper.scale.set(.10,.115,.036);upper.position.set(-.05,.16,0);g.add(upper);
  g.add(box(.38,.045,.036,neck,.16,.16,0));g.add(box(.075,.068,.044,dark,.38,.16,0));
  const hole=new THREE.Mesh(new THREE.CircleGeometry(.043,18),dark);hole.position.set(-.085,.16,.047);g.add(hole);
  for(let k=0;k<6;k++)g.add(box(.52,.0012,.002,str,.05,.149+k*.004,.048));
  return g;
 }
 if(t==='domino'){
  g.add(box(.063,.023,.126,lam('#f3eedf'),0,.0115,0));
  g.add(box(.057,.001,.002,lam('#27242b'),0,.024,0));
  for(const [x,z] of [[0,-.031],[-.018,.016],[.018,.046]])g.add(cyl(.004,.004,.001,lam('#27242b'),x,.024,z,10));
  return g;
 }
 if(t==='card'){
  g.add(box(.12,.008,.08,mat,0,.006,0));
  g.add(box(.025,.01,.02,lam('#f2c94c'),-.03,.007,0));
  return g;
 }
 if(t==='backpack'){
  g.add(box(.34,.44,.2,mat,0,.22,0));
  g.add(box(.26,.2,.08,lam('#294166'),0,.14,.12));
  g.add(box(.28,.05,.18,lam('#22334d'),0,.45,0));
  return g;
 }
 if(t==='purse'){
  g.add(box(.28,.22,.12,mat,0,.11,0));
  const strap=new THREE.Mesh(new THREE.TorusGeometry(.09,.014,6,14,Math.PI),lam('#3b222c'));
  strap.position.y=.22;g.add(strap);
  g.add(box(.04,.04,.02,lam('#f2c94c'),0,.14,.07));
  return g;
 }
 if(t==='glassesProp'){
  const fr=lam(obj.color||'#2a3240');
  for(const sx of [-.055,.055]){
   const l=new THREE.Mesh(new THREE.TorusGeometry(.036,.008,6,14),fr);
   l.position.set(sx,.04,.04);g.add(l);
  }
  g.add(box(.03,.01,.01,fr,0,.04,.04));
  g.add(box(.01,.01,.14,fr,-.09,.04,-.03));
  g.add(box(.01,.01,.14,fr,.09,.04,-.03));
  return g;
 }
 if(t==='capProp'){
  const dome=new THREE.Mesh(new THREE.SphereGeometry(.13,12,8,0,Math.PI*2,0,Math.PI/2),mat);
  dome.position.y=.02;g.add(dome);
  g.add(box(.18,.018,.13,mat,0,.02,.13));
  return g;
 }

 // ── Casa ───────────────────────────────────────────────────────────────────
 if(t==='plasticChair')return buildPlasticChair(obj);
 if(t==='remote'){
  g.add(box(.07,.025,.22,mat,0,.014,0));
  g.add(box(.018,.01,.018,isOn?bas('#ff4444'):lam('#992a2a'),0,.03,-.07));
  return g;
 }
 if(t==='lamp'){
  g.add(cyl(.14,.16,.05,lam('#4a5360'),0,.025,0));
  g.add(cyl(.025,.025,.42,lam('#c9b27a'),0,.24,0));
  const shadeMat=isOn?new THREE.MeshLambertMaterial({color:'#fff1a6',emissive:'#ffda66',emissiveIntensity:.85}):mat;
  const shade=cyl(.12,.22,.24,shadeMat,0,.52,0,14);
  g.add(shade);
  g.userData.powerGlow=shade;
  return g;
 }
 if(t==='outlet'){
  g.add(box(.18,.24,.04,mat,0,.12,0));
  g.add(box(.03,.05,.045,lam('#20252e'),-.035,.15,0));
  g.add(box(.03,.05,.045,lam('#20252e'),.035,.15,0));
  g.add(box(.025,.025,.046,isOn?bas('#4ef2a1'):lam('#555'),0,.06,0));
  return g;
 }
 if(t==='bucket'){
  g.add(cyl(.18,.14,.32,mat,0,.16,0,14));
  const handle=new THREE.Mesh(new THREE.TorusGeometry(.16,.012,6,14,Math.PI),lam('#cfd8e0'));
  handle.position.y=.32;g.add(handle);
  return g;
 }
 if(t==='towel'){
  g.add(box(.36,.07,.24,mat,0,.035,0));
  g.add(box(.37,.02,.04,lam('#66a8d9'),0,.05,.07));
  return g;
 }

 // ── Colmado ────────────────────────────────────────────────────────────────
 if(t==='creditBook'||t==='menu'||t==='medicalChart'){
  g.add(box(.24,.02,.32,mat,0,.01,0));
  g.add(box(.22,.015,.3,lam('#fffdf5'),0,.025,0));
  const lidPivot=new THREE.Group();lidPivot.position.set(-.12,.032,0);
  const cover=box(.24,.014,.32,mat,.12,0,0);
  lidPivot.add(cover);
  lidPivot.rotation.z=op*2.1;
  g.userData.bookPivot=lidPivot;
  g.add(lidPivot);
  return g;
 }
 if(t==='pencil'){
  const p=cyl(.012,.012,.24,mat,0,.014,0,8);p.rotation.z=Math.PI/2;g.add(p);
  const tip=new THREE.Mesh(new THREE.ConeGeometry(.012,.04,8),lam('#f2d4a7'));
  tip.rotation.z=-Math.PI/2;tip.position.set(.14,.014,0);g.add(tip);
  return g;
 }
 if(t==='drawerCabinet'){
  const dark=lam('#522e20'),brass=lam('#edb555'),cedar=lam('#bc794b');
  g.add(box(1.12,.72,.58,mat,0,.36),box(1.12,.06,.58,mat,0,1.09),
   box(1,.34,.04,dark,0,.89,-.27));
  for(const side of [-1,1]){
   g.add(box(.06,.34,.58,mat,side*.53,.89),
    box(.47,.60,.04,cedar,side*.25,.37,.29),
    box(.05,.06,.035,brass,side*.08,.5,.33));
  }
  const tray=new THREE.Group();
  tray.add(box(.98,.04,.5,cedar,0,.76),box(.99,.31,.04,mat,0,.9,.27),
   box(.96,.14,.03,dark,0,.85,-.23),box(.34,.045,.065,brass,0,.92,.32));
  for(const side of [-1,1])tray.add(box(.03,.14,.5,cedar,side*.47,.85));
  tray.position.z=op*.28;
  g.userData.drawerMesh=tray;
  g.add(tray);
  return g;
 }
 if(t==='cashRegister'){
  const casing=lam('#2d3642'),steel=lam('#83909a');
  g.add(box(.56,.025,.44,casing,0,.0125),box(.56,.015,.44,casing,0,.133));
  for(const side of [-1,1])g.add(box(.03,.13,.44,casing,side*.265,.07));
  const drawer=new THREE.Group();
  drawer.position.z=op*.28;
  drawer.add(box(.48,.02,.4,casing,0,.04),box(.49,.09,.025,steel,0,.076,.208),
   box(.15,.025,.025,casing,0,.076,.23));
  for(const x of [-.23,.23])drawer.add(box(.016,.07,.4,steel,x,.07));
  g.userData.drawerMesh=drawer;
  g.add(drawer);
  g.add(box(.5,.24,.34,mat,0,.26,-.04));
  for(let row=0;row<3;row++)for(let i=0;i<5;i++)
   g.add(box(.065,.018,.048,i===4?lam('#ffb43d'):steel,-.16+i*.08,.39,-.04+row*.06));
  g.add(box(.36,.16,.035,casing,0,.45,-.156));
  g.add(box(.30,.09,.018,isOn?bas('#82e4c0'):casing,0,.45,-.182));
  g.add(box(.32,.1,.04,isOn?bas('#6df0b0'):lam('#1f262e'),0,.42,-.12));
  return g;
 }
 if(isFunctional3DProp(t)){
  const fm=buildFunctionalPropThreeMesh(obj,{mode:'resting',restFactor:1});
  if(fm)return fm;
 }
 if(t==='shoppingBag'){
  g.add(box(.32,.34,.18,mat,0,.17,0));
  for(const sx of [-.08,.08]){
   const h=new THREE.Mesh(new THREE.TorusGeometry(.06,.012,6,12,Math.PI),mat);
   h.position.set(sx,.34,0);g.add(h);
  }
  return g;
 }
 if(t==='can'||t==='cannedFood'){
  const h=t==='can'?.16:.14, r=t==='can'?.045:.06;
  g.add(cyl(r,r,h,mat,0,h/2,0,12));
  g.add(cyl(r*.96,r*.96,.012,lam('#cfd8e0'),0,h+.005,0,12));
  return g;
 }
 if(t==='bread'){
  const loaf=new THREE.Mesh(new THREE.SphereGeometry(.16,12,10),mat);
  loaf.scale.set(1.5,.65,.8);loaf.position.y=.09;g.add(loaf);
  return g;
 }
 if(t==='shelf'){
  g.add(box(1.7,.06,.48,mat,0,.18,0));
  g.add(box(1.7,.06,.48,mat,0,.85,0));
  g.add(box(1.7,.06,.48,mat,0,1.52,0));
  g.add(box(1.7,.06,.48,mat,0,2.15,0));
  for(const sx of [-.82,.82])g.add(box(.08,2.2,.48,mat,sx,1.1,0));
  return g;
 }
 if(t==='waterJug'){
  const jugMat=new THREE.MeshLambertMaterial({color:obj.color||'#5cb8e8',transparent:true,opacity:.8});
  g.add(cyl(.17,.17,.42,jugMat,0,.21,0,16));
  g.add(cyl(.06,.16,.12,jugMat,0,.48,0,16));
  g.add(cyl(.05,.05,.08,lam('#2468b0'),0,.56,0,12));
  return g;
 }

 // ── Restaurante ────────────────────────────────────────────────────────────
 if(t==='tray'){
  g.add(cyl(.28,.26,.025,mat,0,.015,0,18));
  return g;
 }
 if(t==='cutlery'){
  g.add(box(.025,.012,.22,lam('#cfd8e0'),-.04,.01,0));
  g.add(box(.025,.012,.22,lam('#dce4ec'),.04,.01,0));
  return g;
 }
 if(t==='pitcher'){
  const pMat=new THREE.MeshLambertMaterial({color:obj.color||'#8cd4f0',transparent:true,opacity:.78});
  g.add(cyl(.085,.1,.26,pMat,0,.13,0,14));
  const h=new THREE.Mesh(new THREE.TorusGeometry(.07,.014,6,12,Math.PI),pMat);
  h.rotation.z=-Math.PI/2;h.position.set(.095,.14,0);g.add(h);
  return g;
 }
 if(t==='napkin'||t==='receipt'){
  g.add(box(t==='receipt'?.12:.2,.008,t==='receipt'?.22:.2,mat,0,.006,0));
  return g;
 }
 if(t==='apron'){
  g.add(box(.32,.04,.38,mat,0,.02,0));
  return g;
 }
 if(t==='posTerminal'){
  g.add(box(.14,.08,.22,mat,0,.04,0));
  g.add(box(.1,.02,.09,isOn?bas('#6df0b0'):lam('#415061'),0,.085,-.04));
  return g;
 }

 // ── Música y estudio ───────────────────────────────────────────────────────
 if(t==='micStand'){
  g.add(cyl(.22,.24,.04,lam('#262c34'),0,.02,0,14));
  g.add(cyl(.02,.022,1.45,mat,0,.74,0,10));
  const micHead=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),lam('#cfd8e0'));
  micHead.position.set(0,1.5,0);g.add(micHead);
  return g;
 }
 if(t==='midiKeyboard'){
  g.add(box(.96,.09,.32,mat,0,.045,0));
  g.add(box(.88,.025,.16,lam('#ffffff'),0,.095,.05));
  for(let k=-.36;k<=.36;k+=.12)g.add(box(.04,.035,.09,lam('#1b2028'),k,.108,.01));
  g.add(box(.04,.02,.04,isOn?bas('#4ef2a1'):lam('#555'),-.4,.1,-.1));
  return g;
 }
 if(t==='computer'){
  g.add(box(.24,.46,.42,mat,-.42,.23,0));
  g.add(box(.66,.4,.05,mat,.1,.32,-.06));
  g.add(box(.6,.34,.02,isOn?bas('#7ad7f0'):lam('#182028'),.1,.32,-.03));
  g.add(box(.18,.12,.14,lam('#394452'),.1,.06,-.06));
  g.add(box(.46,.025,.16,lam('#cfd8e0'),.1,.015,.16));
  return g;
 }
 if(t==='studioMonitor'){
  g.add(box(.28,.42,.28,mat,0,.21,0));
  const w=cyl(.09,.09,.02,lam('#f2c94c'),0,.14,.145,14);w.rotation.x=Math.PI/2;g.add(w);
  const tw=cyl(.04,.04,.02,lam('#495566'),0,.31,.145,12);tw.rotation.x=Math.PI/2;g.add(tw);
  g.add(box(.025,.02,.02,isOn?bas('#4ef2a1'):lam('#555'),.09,.36,.145));
  return g;
 }
 if(t==='cables'){
  const loop=new THREE.Mesh(new THREE.TorusGeometry(.12,.02,8,16),mat);
  loop.rotation.x=Math.PI/2;loop.position.y=.02;g.add(loop);
  return g;
 }
 if(t==='audioInterface'){
  g.add(box(.32,.09,.18,mat,0,.045,0));
  g.add(box(.28,.06,.02,lam('#1c2026'),0,.045,.09));
  g.add(box(.03,.02,.02,isOn?bas('#4ef2a1'):lam('#555'),-.1,.06,.1));
  return g;
 }
 if(t==='sheetMusic'){
  g.add(box(.26,.012,.34,mat,0,.008,0));
  return g;
 }
 if(t==='instrumentCase'){
  g.add(box(1.06,.16,.4,mat,0,.08,0));
  const lidPivot=new THREE.Group();lidPivot.position.set(0,.16,-.2);
  const lid=box(1.06,.06,.4,lam('#3c3542'),0,.03,.2);
  lidPivot.add(lid);
  lidPivot.rotation.x=op*-1.3;
  g.userData.lidPivot=lidPivot;
  g.add(lidPivot);
  return g;
 }

 // ── Hospital y gimnasio ────────────────────────────────────────────────────
 if(t==='thermometer'){
  const b=cyl(.012,.012,.2,mat,0,.015,0,8);b.rotation.z=Math.PI/2;g.add(b);
  return g;
 }
 if(t==='stethoscope'){
  const s=new THREE.Mesh(new THREE.TorusGeometry(.11,.016,8,16),mat);
  s.rotation.x=Math.PI/2;s.position.y=.02;g.add(s);
  g.add(cyl(.04,.04,.02,lam('#cfd8e0'),.13,.02,0,12));
  return g;
 }
 if(t==='stretcher'){
  g.add(box(2.1,.14,.84,lam('#f4f7fa'),0,.68,0));
  g.add(box(2.16,.08,.9,lam('#96a8b8'),0,.58,0));
  g.add(box(.5,.12,.68,lam('#ffffff'),-.72,.78,0));
  for(const sx of [-.85,.85])for(const sz of [-.34,.34]){
   g.add(cyl(.025,.025,.52,lam('#aeb8c2'),sx,.32,sz,8));
   const wh=cyl(.07,.07,.04,lam('#262c34'),sx,.07,sz,10);wh.rotation.x=Math.PI/2;g.add(wh);
  }
  return g;
 }
 if(t==='wheelchair'){
  g.add(box(.62,.08,.56,mat,0,.48,0));
  g.add(box(.62,.58,.08,mat,0,.78,-.26));
  for(const sx of [-.36,.36]){
   const wh=new THREE.Mesh(new THREE.TorusGeometry(.32,.032,8,18),lam('#242930'));
   wh.rotation.y=Math.PI/2;wh.position.set(sx,.32,-.04);g.add(wh);
   g.add(box(.05,.05,.48,lam('#aeb8c2'),sx,.68,0));
  }
  return g;
 }
 if(t==='barbell'){
  const bar=cyl(.02,.02,1.6,lam('#cfd8e0'),0,.2,0,10);bar.rotation.z=Math.PI/2;g.add(bar);
  for(const sx of [-.66,-.58,.58,.66]){
   const pl=cyl(.2,.2,.05,mat,sx,.2,0,16);pl.rotation.z=Math.PI/2;g.add(pl);
  }
  return g;
 }
 if(t==='weightBench'){
  g.add(box(1.55,.12,.48,mat,0,.5,0));
  for(const sx of [-.58,.58])g.add(box(.08,.5,.42,lam('#495566'),sx,.25,0));
  for(const sz of [-.32,.32])g.add(box(.07,1.1,.07,lam('#495566'),-.68,.55,sz));
  return g;
 }
 if(t==='waterBottle'){
  g.add(cyl(.045,.045,.2,mat,0,.1,0,12));
  g.add(cyl(.032,.032,.05,lam('#244c7a'),0,.22,0,10));
  return g;
 }

 // ── Calle ──────────────────────────────────────────────────────────────────
 if(t==='trashCan'){
  g.add(cyl(.28,.24,.78,mat,0,.39,0,14));
  const lidPivot=new THREE.Group();lidPivot.position.set(0,.78,-.26);
  const lid=cyl(.29,.29,.06,lam('#2c4d38'),0,.03,.26,14);
  lidPivot.add(lid);
  lidPivot.rotation.x=op*-1.35;
  g.userData.lidPivot=lidPivot;
  g.add(lidPivot);
  return g;
 }
 if(t==='trafficCone'){
  g.add(box(.38,.05,.38,mat,0,.025,0));
  const cone=new THREE.Mesh(new THREE.ConeGeometry(.16,.58,12),mat);
  cone.position.set(0,.33,0);g.add(cone);
  g.add(cyl(.085,.11,.1,lam('#ffffff'),0,.34,0,12));
  return g;
 }
 if(t==='streetPole'){
  g.add(cyl(.07,.1,3.6,mat,0,1.8,0,10));
  g.add(box(.85,.08,.08,mat,.38,3.55,0));
  const bulb=box(.28,.1,.18,isOn?bas('#fff2a6'):lam('#7c8a99'),.74,3.48,0);
  g.add(bulb);
  return g;
 }
 if(t==='trafficSign'){
  g.add(cyl(.04,.04,2.3,lam('#7c8a99'),0,1.15,0,10));
  const plate=cyl(.34,.34,.04,mat,0,2.25,.04,8);
  plate.rotation.x=Math.PI/2;g.add(plate);
  g.add(box(.36,.08,.05,lam('#ffffff'),0,2.25,.05));
  return g;
 }
 if(t==='cardboardBox'){
  g.add(box(.56,.44,.48,mat,0,.22,0));
  const lidPivot=new THREE.Group();lidPivot.position.set(0,.44,-.24);
  const flap=box(.56,.025,.48,lam('#cfa06b'),0,.01,.24);
  lidPivot.add(flap);
  lidPivot.rotation.x=op*-1.45;
  g.userData.lidPivot=lidPivot;
  g.add(lidPivot);
  return g;
 }
 if(t==='toolbox'){
  g.add(box(.52,.26,.26,mat,0,.13,0));
  const lidPivot=new THREE.Group();lidPivot.position.set(0,.26,-.13);
  const lid=box(.52,.08,.26,lam('#a62828'),0,.04,.13);
  lidPivot.add(lid);
  lidPivot.rotation.x=op*-1.35;
  g.userData.lidPivot=lidPivot;
  g.add(lidPivot);
  const h=new THREE.Mesh(new THREE.TorusGeometry(.08,.014,6,12,Math.PI),lam('#cfd8e0'));
  h.position.y=.34;g.add(h);
  return g;
 }

 return null;
}
