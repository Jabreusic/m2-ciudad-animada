import {district,avenue} from './district.js';
import {createTraffic} from './traffic.js';
import {createBarrio} from './barrio.js';
import * as THREE from '../vendor/three.module.js';
import {createCrowd} from './crowd.js';
import {createOcclusionManager} from './camera-occlusion.js';
const rng = seed => { let a=seed|0; return ()=>{a=(a*1664525+1013904223)|0;return (a>>>0)/4294967296;}; };
export function createCity(config){
 const random=rng(config.seed), group=new THREE.Group(), windows=[], glow=[], materials=new Map();
 const matte=(hex)=>{if(!materials.has(hex))materials.set(hex,new THREE.MeshLambertMaterial({color:hex}));return materials.get(hex)};
 const basic=(hex)=>new THREE.MeshBasicMaterial({color:hex});
 const box=new THREE.BoxGeometry(1,1,1), cyl=new THREE.CylinderGeometry(.5,.5,1,8), cone=new THREE.ConeGeometry(.65,1,6);
 const add=(geometry,material,x,y,z,w,h,d,rotation=0)=>{const m=new THREE.Mesh(geometry,material); m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.y=rotation;group.add(m);return m;};
 const cube=(mat,x,y,z,w,h,d,r)=>add(box,mat,x,y,z,w,h,d,r);
 const rod=(a,b,rad,mat)=>{const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),d=vb.clone().sub(va);const m=add(cyl,mat,...va.clone().add(vb).multiplyScalar(.5).toArray(),rad*2,d.length(),rad*2);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return m;};
 const roadway=matte(config.palette.road), concrete=matte('#8c9aa3'), dark=matte('#263645'), trim=matte('#e6cf9b');
 cube(roadway,0,-.17,0,78,.28,50);cube(concrete,0,.02,-1.5,75,.20,3.8);cube(concrete,0,.04,8.7,75,.2,2.5);
 cube(matte('#dbba8a'),0,.14,.42,75,.16,.16);
 for(let x=-36;x<38;x+=3.6) cube(matte('#d3b991'),x,-.016,4.2,1.65,.045,.10);
 for(let i=-3;i<=3;i++)cube(matte('#d8d8bc'),i*.55,-.005,1.75,.34,.042,3.0);
 // Windows share their luminous material, driven by the power timeline.
 const glass=new THREE.MeshLambertMaterial({color:'#4b7d92',emissive:'#e9a84b',emissiveIntensity:.72});windows.push(glass);
 const walls=config.setting==='downtown'?[config.palette.wall,'#40566e','#8f9cab','#61717e','#576d87','#8395ae','#98a6b4']:config.setting==='costero'?[config.palette.wall,'#68a9ad','#f1d5a0','#7caea1','#e8ae91','#e4e5d3','#7fbed2']:[config.palette.wall,'#496b84','#b6a77d','#718e8b','#cb795f','#867b9f','#94a5b2'];const skyline=config.setting==='downtown'?1.65:config.setting==='costero'?.65:1;
 function building(x,z,w,h,dep,index,foreground=false){
  const color=walls[index%walls.length],wall=matte(color);
  cube(wall,x,h/2,z,w,h,dep);
  cube(matte(config.palette.roof),x,h+.12,z,w+.18,.24,dep+.18);
  cube(dark,x,h+.3,z,w*.5,.23,dep*.48);
  if(index%3===0)cube(matte('#455b65'),x+w*.31,h+.65,z+.1,1.1,1,1.1);
  const face=z+dep/2+.032;
  const floorCount=Math.min(4,Math.max(1,Math.floor(h/1.8)));
  for(let floor=foreground?1:0;floor<floorCount;floor++){
   const yy=1.15+floor*1.65;if(yy>h-.45)continue;
   for(let wx=x-w/2+.8;wx<x+w/2-.3;wx+=1.38){
    cube(dark,wx,yy,face,.94,.98,.07);cube(glass,wx,yy,face+.048,.76,.79,.03);cube(trim,wx,yy-.47,face+.08,1,.12,.14);
   }
  }
  if(foreground){cube(dark,x-w*.19,1.0,face,.94,1.9,.09);cube(matte('#677989'),x+w*.20,1.03,face,1.45,1.9,.07);for(let j=0;j<6;j++)cube(dark,x+w*.20,.30+j*.29,face+.04,1.45,.035,.03);}
  if(index%2===0) cube(matte('#2e4258'),x,h+.34,z,w+.06,.25,.32);
 }
 // Physical rows of buildings produce real camera parallax.
 const opposite=district(group,config.place);
 const farStreet=new THREE.Group();group.add(farStreet);avenue(farStreet,config.place);
 const edgeStart=group.children.length;
 let x=-28,idx=0;
 const barrio=['barrio','laia'].includes(config.setting);
 if(barrio)createBarrio({group,config,cube,add,cyl,matte,random});
 else while(x<29){const w=4.2+random()*3.1;building(x,-6.2,w,(4.1+random()*3.2)*(config.setting==='downtown'?1.25:1),6,idx++,true);x+=w+.8;}
 x=-36;
 while(x<36){const w=4+random()*4;building(x,-16,w,(6+random()*10)*skyline,7,idx++);x+=w+1.3;}
 x=-40;
 while(x<40){const w=6+random()*5;building(x,-28,w,(10+random()*10)*skyline,9,idx++);x+=w+2;}
 if(!barrio){
 // The visible corner shop is an original fictional frontage.
 cube(matte('#235d62'),-1.4,1.85,-3.08,5.9,3.7,.12);
 cube(dark,-3.20,1.2,-2.99,1.2,2.3,.08);
 cube(glass,-.12,1.35,-2.99,2.7,1.95,.07);
 cube(dark,-.12,1.36,-2.94,.07,1.95,.06);
 cube(matte('#c78d56'),-1.4,3.08,-2.95,6.17,.82,.22);
 const label=document.createElement('canvas');label.width=768;label.height=128;const q=label.getContext('2d');
 q.fillStyle='#133942';q.fillRect(0,0,768,128);q.fillStyle='#f6d58a';q.fillRect(14,14,740,100);q.fillStyle='#163a44';q.fillRect(22,22,724,84);q.fillStyle='#fff3ce';q.font='bold 58px Arial';q.textAlign='center';q.textBaseline='middle';q.fillText(config.setting==='costero'?'EL MUELLE':config.setting==='downtown'?'KIOSCO 12':'COLMADO RUTA 12',384,65);
 const signTex=new THREE.CanvasTexture(label);signTex.colorSpace=THREE.SRGBColorSpace;
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(5.6,.72),new THREE.MeshBasicMaterial({map:signTex}));sign.position.set(-1.4,3.08,-2.82);group.add(sign);
 for(let j=0;j<14;j++)cube(matte(j%2?'#e8b874':config.palette.accent),-4.25+j*.44,2.57,-2.48,.44,.14,1.03);
 cube(matte('#68959a'),-1.4,.18,-2.40,5.9,.12,1.12);
 }
 const skylineMeshes=group.children.slice(edgeStart);
 const occlusion=createOcclusionManager(group);
 const fixtureGroups=[];
 // Trees and street fixtures (grouped so each tree/lamp occludes cleanly as a unit).
 const trunk=matte('#7a594c'),leaves=matte(config.setting==='costero'?'#4d966f':'#4e766c');
 for(const [tx,tz] of [[-8,-.7],[7,-.7],[-15,8],[13,8],[19,-1.4]]){
  const tg=new THREE.Group();group.add(tg);
  const mk=(geo,mat,x,y,z,w,h,d)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(w,h,d);tg.add(m);};
  mk(cyl,trunk,tx,1.17,tz,.31,2.35,.31);
  mk(cone,leaves,tx,2.60,tz,1.65,1.9,1.65);mk(cone,leaves,tx,3.25,tz,1.1,1.5,1.1);
  occlusion.addObject(tg,tx,2.0,tz,1.7,4.0,1.7,0,.55,.3);
  fixtureGroups.push({g:tg,z:tz});
 }
 const poleMat=matte('#424b54'), bulb=basic('#ffd995');glow.push(bulb);
 for(const px of [-12,6,22]){
  const lg=new THREE.Group();group.add(lg);
  const mk=(geo,mat,x,y,z,w,h,d)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(w,h,d);lg.add(m);return m;};
  mk(cyl,poleMat,px,2.3,.35,.18,4.6,.18);
  const va=new THREE.Vector3(px,4.38,.35),vb=new THREE.Vector3(px+.85,4.38,.35),d=vb.clone().sub(va);
  const arm=mk(cyl,poleMat,...va.clone().add(vb).multiplyScalar(.5).toArray(),.11,d.length(),.11);
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  mk(box,poleMat,px+.85,4.32,.35,.55,.16,.32);mk(box,bulb,px+.85,4.22,.35,.37,.05,.23);
  occlusion.addObject(lg,px+.3,2.3,.35,1.2,4.7,.6,0,.5,.3);
  fixtureGroups.push({g:lg,z:.35});
 }

 const utilityStart=group.children.length;
 const poles=[-25,-12.5,barrio?(config.setting==='laia'&&[1,2,3].includes(config.place)?2.51:1.71):0,12.5,25], poleZ=barrio?-1.98:-2.45;
 const poleGroups=[];
 for(const px of poles){
  const pg=new THREE.Group();group.add(pg);
  const m1=new THREE.Mesh(cyl,poleMat);m1.position.set(px,3,poleZ);m1.scale.set(.17,6,.17);pg.add(m1);
  const m2=new THREE.Mesh(box,poleMat);m2.position.set(px,5.64,poleZ);m2.scale.set(1.2,.12,.16);pg.add(m2);
  occlusion.addObject(pg,px,3,poleZ,.5,6,.5,0,.45,.3);
  poleGroups.push(pg);
 }
 for(let i=1;i<poles.length;i++)for(let k=0;k<2;k++){
  const points=[];for(let n=0;n<=18;n++){const v=n/18;points.push(new THREE.Vector3(poles[i-1]+(poles[i]-poles[i-1])*v,5.7-.68*Math.sin(Math.PI*v)+k*.18,poleZ-.02+k*.10));}
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:'#1d303c'}));group.add(line);
 }
 const utility=group.children.slice(utilityStart);
 const cars=new THREE.Group();group.add(cars);
 const updateTraffic=barrio&&config.traffic?createTraffic(cars,matte):null;
 if(!barrio){
 const car=new THREE.Group();car.position.set(5,-.04,6.5);
 function carMesh(mat,geo,x,y,z,sx,sy,sz){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);car.add(m);return m;}
 carMesh(matte('#bd754e'),box,0,.55,0,3.1,.66,1.36);carMesh(matte('#5d798b'),box,-.2,1,0,1.65,.67,1.23);carMesh(matte('#d3be9a'),box,0,.39,.72,2.9,.12,.14);
 for(const xx of [-1,1])for(const zz of [-.73,.73]){const m=carMesh(dark,cyl,xx,.37,zz,.63,.26,.63);m.rotation.x=Math.PI/2;}
 group.add(car);
 occlusion.addObject(car,5,.7,6.5,3.2,1.5,1.6,0,.55,.3);
 }
 // Small crates, painted bollards, benches; closer objects add depth.
 for(const [cx,cz] of barrio?[[-4.9,-2.01],[2.37,-2.01]]:[[-5,-1.95],[2.16,-2],[4.4,-2.26]]){cube(matte('#a46c45'),cx,.28,cz,.62,.55,.64);cube(matte('#d1a363'),cx,.55,cz,.67,.08,.7);}
 for(const bx of [-7,3.8]){cube(matte('#da9980'),bx,.23,.63,.22,.52,.22);cube(trim,bx,.48,.63,.25,.11,.24);}
 // Dust motes: deterministic 3D points, above the sidewalk.
 const particles=new THREE.BufferGeometry(),base=[];for(let i=0;i<100;i++)base.push((random()-.5)*30, .3+random()*5, -5+random()*12);
 const attr=new THREE.Float32BufferAttribute(base,3);particles.setAttribute('position',attr);
 const pm=new THREE.PointsMaterial({color:'#f5d498',size:.055,transparent:true,opacity:.43,depthWrite:false});
 const dust=new THREE.Points(particles,pm);group.add(dust);
 const walkers=new THREE.Group();group.add(walkers);
 const updateCrowd=createCrowd(walkers,config.crowd,rng(config.seed^0x7351));
 return {group,windows,glow,dust,base, update(t,power,camera,cue,crowdState=null){
  const pos=camera.position;
  const view=camera.getWorldDirection(new THREE.Vector3());
  opposite.visible=pos.z<8.3||view.z>-.24||pos.y>10;
  farStreet.visible=pos.z<7.1||view.z>-.24||pos.y>8;
  // Cut the entire near row together so that projecting balconies, door
  // panels and window bars cannot remain in front of the reverse shot.
  const rear=pos.z< -1.86&&view.z>0&&pos.y<10;
  for(const m of skylineMeshes)m.visible=!rear;
  occlusion.update(camera);
  for(const f of fixtureGroups)if(rear&&f.z<=4)f.g.visible=false;
  const showUtil=pos.z>poleZ+.25||view.z<0||pos.y>9;
  for(const obj of utility)if(!showUtil)obj.visible=false;
  walkers.visible=cue?.crowdOn!==false;
  // Do not shoot through the near lane from the opposite direction.
  if(pos.z< -1.5&&view.z>.3)walkers.visible=false;
  cars.visible=cue?.trafficOn!==false;
  updateCrowd(t,camera,power,crowdState);updateTraffic?.(t);for(let i=0;i<base.length;i+=3){attr.array[i]=base[i]+.34*Math.sin(t*.65+i);attr.array[i+1]=base[i+1]+.14*Math.cos(t*.8+i);attr.array[i+2]=base[i+2]+.30*Math.sin(t*.4+i);}attr.needsUpdate=true; glass.emissiveIntensity=.06+.75*power;bulb.color.set('#ffd995').multiplyScalar(.15+.85*power); pm.opacity=.22+.26*power;}}
}


