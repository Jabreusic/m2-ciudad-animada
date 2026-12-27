// M2 World Builder: Universal procedural 3D set constructor driven purely by JSON.
// Supports 13 genre archetypes + fully custom JSON sets with instanced geometry.
import {buildArena} from './arenas.js';
import * as T from '../vendor/three.module.js';
import {createOcclusionManager} from './camera-occlusion.js';

export const worldArchetypes={
 fightClub:{name:'Club Laia · Gimnasio',inside:true,floor:'#634438',wall:'#4a3234',accent:'#ef9836',sky:'#403541'},
 rooftop:{name:'Azotea · Cancha urbana',inside:false,floor:'#29394b',wall:'#3a5768',accent:'#ff9d46',sky:'#d68865'},
 warehouse:{name:'Almacén · Combate táctico',inside:true,floor:'#3b424a',wall:'#444d56',accent:'#efb43c',sky:'#26303c'},
 hospital:{name:'Hospital',inside:true,floor:'#d9e5ea',wall:'#eef5f7',accent:'#2b9eb3',sky:'#c5dce6'},
 school:{name:'Escuela / Aula',inside:true,floor:'#c8aa82',wall:'#f3e8d2',accent:'#2f6b4f',sky:'#8fb8d6'},
 police:{name:'Estación policial',inside:true,floor:'#7e8994',wall:'#d3dbe2',accent:'#24436b',sky:'#5b738c'},
 office:{name:'Oficina moderna',inside:true,floor:'#8c959e',wall:'#e4e8ec',accent:'#355c7d',sky:'#7aa0bf'},
 abandoned:{name:'Lugar abandonado',inside:true,floor:'#4d4a46',wall:'#5e5a52',accent:'#3b3834',sky:'#283036'},
 lab:{name:'Laboratorio futurista',inside:true,floor:'#1e2b38',wall:'#293a4a',accent:'#2ae6e6',sky:'#0d1926'},
 highway:{name:'Carretera / Autopista',inside:false,floor:'#343a42',wall:'#4c5560',accent:'#e8b838',sky:'#6e98c4'},
 beach:{name:'Playa',inside:false,floor:'#e8cf9b',wall:'#2b8fb3',accent:'#4aa86b',sky:'#6ec4e8'},
 forest:{name:'Bosque',inside:false,floor:'#3b5739',wall:'#273e29',accent:'#5c4230',sky:'#6c9480'},
 mountain:{name:'Montaña',inside:false,floor:'#6f7578',wall:'#8c969e',accent:'#e8eef2',sky:'#7ba3c7'},
 tunnel:{name:'Túnel / Estación',inside:true,floor:'#3a3f46',wall:'#4b525c',accent:'#e6a83a',sky:'#161b22'},
 castle:{name:'Castillo / Aldea medieval',inside:false,floor:'#6e6a64',wall:'#7c7770',accent:'#9e322e',sky:'#5b6a82'},
 fantasy:{name:'Mundo fantástico',inside:false,floor:'#2b2248',wall:'#443173',accent:'#c464ff',sky:'#1d1238'},
 bedroom:{name:'Dormitorio personalizable',inside:true,floor:'#b89874',wall:'#f0e4d4',accent:'#4d728a',sky:'#8fb8d6'},
 workshop:{name:'Taller / Mecánica',inside:true,floor:'#5b6168',wall:'#7b828a',accent:'#d98636',sky:'#687a8c'},
 street:{name:'Calle urbana amplia',inside:false,floor:'#3c444f',wall:'#6c7682',accent:'#e8b842',sky:'#7194b6'},
 shop:{name:'Local comercial / Tienda',inside:true,floor:'#d8d2c5',wall:'#f4efe4',accent:'#2b8a7e',sky:'#8fb8d6'},
 custom:{name:'Escenario personalizado',inside:false,floor:'#6e7880',wall:'#9aa6b0',accent:'#e6a84a',sky:'#7194b6'}
};

function rng(seed){
 let s=(seed|0)||123456;
 return ()=>{s=(Math.imul(1664525,s)+1013904223)|0;return (s>>>0)/4294967296;};
}

export function createWorld(archetype,config={},customSpec=null){
 const base=worldArchetypes[archetype]??worldArchetypes.custom;
 const spec={
  inside:typeof customSpec?.inside==='boolean'?customSpec.inside:base.inside,
  floor:customSpec?.floorColor||base.floor,
  wall:customSpec?.wallColor||base.wall,
  accent:customSpec?.accentColor||base.accent,
  sky:customSpec?.skyColor||base.sky,
  props:Array.isArray(customSpec?.props)?customSpec.props:[]
 };
 const rand=rng((config.seed||2026)^archetype.length*997);
 const root=new T.Group();
 const skyline={north:new T.Group(),south:new T.Group()};
 const backWall=new T.Group(), leftWall=new T.Group(), rightWall=new T.Group(), roof=new T.Group();
 root.add(backWall,leftWall,rightWall,roof);
 const occlusion=createOcclusionManager(root);

 const boxes=[], cyls=[], cones=[], spheres=[];
 const animated=[];
 const box=(col,x,y,z,w,h,d,ry=0,target='root')=>boxes.push([col,x,y,z,w,h,d,ry,target]);
 const cyl=(col,x,y,z,r,h,target='root')=>cyls.push([col,x,y,z,r*2,h,r*2,0,target]);
 const cone=(col,x,y,z,r,h,target='root')=>cones.push([col,x,y,z,r*2,h,r*2,0,target]);
 const sph=(col,x,y,z,rx,ry,rz,target='root')=>spheres.push([col,x,y,z,rx,ry,rz,0,target]);

 // Ground / floor
 box(spec.floor,0,0,0,spec.inside?18:90,.28,spec.inside?14:70,0,'floor');

 // Interior enclosure shell (back wall + side walls + ceiling with camera cutaway)
 if(spec.inside){
  box(spec.wall,0,3,-4.3,18,6,.28,0,'back');
  box(spec.accent,0,.7,-4.14,18,1.2,.08,0,'back');
  box(spec.wall,-8.8,3,0,.3,6,14,0,'left');
  box(spec.wall,8.8,3,0,.3,6,14,0,'right');
  box('#d8dee3',0,5.9,0,18,.18,14,0,'roof');
 }

 // --- ARCHETYPE DETAILS ---
 if(archetype==='fightClub'||archetype==='rooftop'||archetype==='warehouse'){
  if(archetype==='rooftop')root.add(skyline.north,skyline.south);
  buildArena({root,backWall,archetype,box,cyl,sph,rand,spec,skyline});
 }else if(archetype==='hospital'){
  // Medical bed, cross emblem, cabinets, IV stand & pulsing ECG monitor
  box('#ffffff',0,.65,-2.6,3.2,.45,1.5);
  box('#8bc6d4',.4,.9,-2.6,2.1,.16,1.45);
  box('#e2edf2',-1.2,.98,-2.6,.65,.22,1.1);
  box('#7c909c',-1.65,.8,-2.6,.12,1.3,1.55);
  box('#7c909c',1.65,.6,-2.6,.12,.9,1.55);
  box('#d94141',0,3.6,-4.1,1.1,.28,.08,0,'back');
  box('#d94141',0,3.6,-4.1,.28,1.1,.08,0,'back');
  box('#2b3b47',2.4,1.65,-3.1,.85,.65,.2);
  const pulse=new T.Mesh(new T.BoxGeometry(.65,.42,.04),new T.MeshBasicMaterial({color:'#42f59b'}));
  pulse.position.set(2.4,1.65,-2.98);root.add(pulse);
  animated.push(t=>{pulse.material.color.setHex(Math.sin(t*7)>.65?0x9dffcc:0x22a866);});
  box('#d2e4ea',-4.2,1.2,-3.3,2.2,2.2,.8);
 }else if(archetype==='school'){
  // Chalkboard, teacher desk, rows of student desks
  box('#1e4d3b',0,2.7,-4.1,6.4,2.3,.1,0,'back');
  box('#8c5936',0,1.55,-4.02,6.6,.12,.18,0,'back');
  box('#8c5936',-3.8,.55,-2.6,2.1,1.0,1.0);
  for(const sx of [-3.2,0,3.2])for(const sz of [-1.2,1.2]){
   box('#b87c4b',sx,.72,sz,1.4,.1,.85);
   box('#394652',sx-.55,.36,sz,.08,.72,.7);
   box('#394652',sx+.55,.36,sz,.08,.72,.7);
  }
 }else if(archetype==='police'){
  // Evidence board, reception desk, jail bars on right
  box('#b08962',-2.6,2.7,-4.1,3.6,2.1,.1,0,'back');
  for(let k=0;k<6;k++)box(k%2?'#f4ebd9':'#f2d388',-3.8+k*.48,2.7+(k%2-.5)*.45,-4.03,.34,.42,.04,0,'back');
  box('#324b69',-2.4,.68,-2.3,3.8,1.2,.95);
  box('#232d38',3.8,2.2,-3.9,3.8,4.1,.15,0,'back');
  for(let b=0;b<8;b++)cyl('#7c8b99',2.2+b*.45,2.2,-3.2,.045,4.1);
 }else if(archetype==='office'){
  // City window + desks + monitors + bookshelves
  box('#7ab4d9',0,2.8,-4.12,8.4,2.8,.08,0,'back');
  for(let wx=-3.2;wx<=3.2;wx+=1.6)box('#3b4c5e',wx,2.8,-4.06,.12,2.9,.12,0,'back');
  for(const dx of [-3,2.8]){
   box('#c9ced4',dx,.76,-2.4,2.6,.1,1.1);
   box('#26323d',dx,1.22,-2.6,1.0,.62,.08);
   box('#6dd5ed',dx,1.22,-2.55,.88,.5,.03);
  }
 }else if(archetype==='abandoned'){
  // Boarded windows, fallen debris, cracked dark walls
  for(const wx of [-3.5,3.5]){
   box('#1d242b',wx,2.7,-4.1,2.2,2.4,.12,0,'back');
   box('#6b4c32',wx,3.0,-4.0,2.5,.24,.08,.16,'back');
   box('#6b4c32',wx,2.3,-4.0,2.5,.24,.08,-.2,'back');
  }
  for(let i=0;i<16;i++){
   box(i%2?'#57534d':'#3f3d39',-6+rand()*12,.18,-3.5+rand()*5,.3+rand()*.6,.2+rand()*.35,.3+rand()*.5,rand()*3);
  }
 }else if(archetype==='lab'){
  // Futuristic cyan glow floor grid, containment tubes & holographic core
  for(let gx=-7;gx<=7;gx+=2)box('#1c5d6e',gx,.15,0,.06,.02,13);
  for(const cx of [-4.2,4.2]){
   cyl('#374f63',cx,.3,-3.0,1.05,.45);
   cyl('#374f63',cx,4.1,-3.0,1.05,.45);
   const tube=new T.Mesh(new T.CylinderGeometry(.82,.82,3.4,16),new T.MeshBasicMaterial({color:'#38f0ff',transparent:true,opacity:.28}));
   tube.position.set(cx,2.2,-3.0);root.add(tube);
   animated.push(t=>{tube.material.opacity=.22+.12*Math.sin(t*3+cx);});
  }
  box('#24384a',0,1.1,-3.3,3.6,1.6,.9);
  const screen=new T.Mesh(new T.PlaneGeometry(3.1,1.1),new T.MeshBasicMaterial({color:'#4cf2ff'}));
  screen.position.set(0,2.7,-4.08);backWall.add(screen);
  animated.push(t=>{screen.material.color.setHSL(.52+.04*Math.sin(t*2),.85,.62);});
 }else if(archetype==='highway'){
  // Multi-lane asphalt, dashed yellow dividers, guardrails, street lamps & distant hills
  for(let x=-40;x<=40;x+=4.2)box('#f2c94c',x,.15,1.2,2.1,.03,.16);
  box('#d4dbe0',0,.45,-3.6,86,.26,.14);
  for(let x=-36;x<=36;x+=6)box('#6c7782',x,.3,-3.6,.14,.6,.14);
  for(let x=-32;x<=32;x+=16){
   cyl('#586470',x,3.2,-4.1,.12,6.4);
   box('#ffeaad',x,6.2,-3.5,.7,.16,.35);
  }
  for(let h=-36;h<=36;h+=14)cone('#4d6b5d',h,4.5,-22,11,9);
 }else if(archetype==='beach'){
  // Animated ocean strip, palm trees, beach umbrellas
  const sea=new T.Mesh(new T.BoxGeometry(90,.24,36),new T.MeshLambertMaterial({color:'#2389b8'}));
  sea.position.set(0,.04,-21);root.add(sea);
  const foam=new T.Mesh(new T.BoxGeometry(90,.05,1.4),new T.MeshBasicMaterial({color:'#e6f8ff'}));
  foam.position.set(0,.16,-3.2);root.add(foam);
  animated.push(t=>{foam.position.z=-3.2+.45*Math.sin(t*1.6);});
  for(const px of [-9,-4.8,6.2,11]){
   cyl('#8a6240',px,2.2,-3.2,.24,4.4);
   for(let f=0;f<5;f++){
    const a=f*1.25;
    box('#3e9453',px+Math.cos(a)*1.1,4.4,-3.2+Math.sin(a)*1.1,2.2,.16,.65,a);
   }
  }
 }else if(archetype==='forest'){
  // Layered trees in depth
  for(let i=0;i<36;i++){
   const tx=-26+rand()*52, tz=-2.8-rand()*24;
   const h=3.2+rand()*3.8;
   cyl('#5e412c',tx,h*.45,tz,.22+rand()*.14,h*.9);
   cone(i%2?'#2f613b':'#3c7544',tx,h,tz,1.4+rand()*.9,2.8+rand()*1.6);
   cone('#4a854e',tx,h+1.4,tz,1.0+rand()*.6,2.1+rand());
  }
 }else if(archetype==='mountain'){
  // Layered mountain peaks with snow caps + alpine pines
  for(let i=0;i<11;i++){
   const mx=-34+i*7.2, mz=-14-rand()*16, mh=8+rand()*11;
   cone('#5c6c7a',mx,mh/2,mz,5.5+rand()*3,mh);
   cone('#eef5fa',mx,mh*.82,mz,2.2+rand(),mh*.36);
  }
  for(let i=0;i<18;i++){
   const tx=-18+rand()*36, tz=-3-rand()*8;
   cyl('#573d2c',tx,1.1,tz,.16,2.2);
   cone('#2d5940',tx,2.5,tz,1.0,2.4);
  }
 }else if(archetype==='tunnel'){
  // Repeating arches, rail tracks & ceiling sodium lamps
  for(let tx=-18;tx<=18;tx+=4.5){
   box('#2d333b',tx,2.9,-3.8,.65,5.8,.7);
   box('#2d333b',tx,5.6,-.6,.65,.65,7.2);
   box('#ffcf70',tx,5.3,-.8,1.2,.12,.3);
  }
  box('#78828c',0,.17,-2.2,40,.08,.12);
  box('#78828c',0,.17,-1.2,40,.08,.12);
 }else if(archetype==='castle'){
  // Stone castle walls, battlements, banners & flickering torches
  box('#736e68',0,3.2,-5.6,28,6.4,1.2);
  for(let bx=-13;bx<=13;bx+=2.2)box('#635f59',bx,6.9,-5.6,1.2,1.1,1.3);
  box('#2b1e18',0,1.9,-4.95,3.2,3.8,.22);
  for(const tx of [-5.2,5.2]){
   box('#9e2a2b',tx,3.6,-4.9,1.1,2.6,.08);
   const flame=new T.Mesh(new T.ConeGeometry(.22,.55,6),new T.MeshBasicMaterial({color:'#ffaa33'}));
   flame.position.set(tx,2.9,-4.65);root.add(flame);
   animated.push(t=>{flame.scale.y=.85+.3*Math.sin(t*14+tx);flame.scale.x=.9+.15*Math.cos(t*11+tx);});
  }
 }else if(archetype==='fantasy'){
  // Floating glowing crystals & mystical monoliths
  for(let i=0;i<8;i++){
   const fx=-12+i*3.4, fz=-4.5-(i%3)*3.2;
   box('#392861',fx,2.4+(i%2),fz,1.1,4.8+(i%2)*2,1.1);
   const crystal=new T.Mesh(new T.OctahedronGeometry(.55),new T.MeshBasicMaterial({color:i%2?'#c864ff':'#4cf2ff'}));
   const baseY=3.2+(i%3)*.8;
   crystal.position.set(fx,baseY,fz+1.1);root.add(crystal);
   animated.push(t=>{crystal.position.y=baseY+.35*Math.sin(t*2.4+i);crystal.rotation.y=t*1.2+i;});
  }
 }else if(archetype==='bedroom'){
  // Modular bedroom: bed, pillows, nightstand, lamp, desk, window
  box('#784c34',.6,.42,-2.6,3.4,.48,2.1);
  box('#f5eedc',.6,.74,-2.6,3.24,.26,1.98);
  box(spec.accent,.6,.8,-2.15,3.24,.18,1.1);
  box('#ffffff',-.4,.92,-3.35,.9,.2,.54);box('#ffffff',1.6,.92,-3.35,.9,.2,.54);
  box('#996442',-1.75,.52,-3.1,.85,.82,.72);
  cyl('#e8b84a',-1.75,1.18,-3.1,.2,.4);
  box('#996442',-3.4,.74,-2.4,1.8,.1,.95);
  box('#7cbfe0',-3.6,2.7,-4.1,2.6,2.1,.1,0,'back');
 }else if(archetype==='workshop'){
  // Modular workshop: workbench, tool pegboard, oil drums, shelves
  box('#8c5a34',0,.92,-2.5,3.8,.12,1.0);
  for(const sx of [-1.7,1.7])box('#3a424d',sx,.46,-2.5,.12,.92,.88);
  box('#525b66',0,2.35,-4.08,3.8,1.8,.1,0,'back');
  for(let k=0;k<7;k++)box(k%2?'#d94e3b':'#e8b842',-1.5+k*.5,2.45,-4.0,.14,.62,.06,0,'back');
  cyl('#c94238',-4.2,.52,-2.6,.34,.96);cyl('#35688a',4.2,.52,-2.6,.34,.96);
 }else if(archetype==='street'){
  // Wide urban street with sidewalks, crosswalks, storefronts & streetlamps
  box('#7f878f',0,.18,-4.2,90,.12,4.4);
  for(let x=-36;x<=36;x+=4.5)box('#f2c94c',x,.15,1.1,2.0,.03,.15);
  for(let x=-28;x<=28;x+=14){
   cyl('#495461',x,3.1,-3.8,.11,6.2);
   box('#ffe8a8',x,6.0,-3.2,.68,.15,.34);
  }
  const cols=['#c96c52','#4f8580','#d8a254','#6a7a9e'];
  for(let b=-3;b<=3;b++)box(cols[Math.abs(b)%4],b*8.2,3.4,-9.6,7.4,6.8,4.6);
 }else if(archetype==='shop'){
  // Commercial shop: display shelves + counter + glowing sign
  box(spec.accent,0,.62,-2.2,4.6,1.1,.88);
  box('#f5ebd6',0,1.2,-2.2,4.8,.1,1.0);
  for(const sx of [-3.6,3.6]){
   box('#784c34',sx,1.7,-3.7,2.8,3.2,.45);
   for(let j=0;j<4;j++)box('#c9945a',sx,.55+j*.72,-3.55,2.7,.08,.48);
  }
 }

 // --- CUSTOM JSON PROPS (works on ANY archetype or 'custom') ---
 for(const p of spec.props){
  const col=typeof p?.color==='string'&&/^#[0-9a-f]{6}$/i.test(p.color)?p.color:spec.accent;
  const x=+p.x||0, y=+p.y||.5, z=+p.z||-2, w=+p.w||1, h=+p.h||1, d=+p.d||1, ry=+p.rotY||0;
  if(p.shape==='cylinder')cyl(col,x,y,z,w*.5,h);
  else if(p.shape==='cone')cone(col,x,y,z,w*.5,h);
  else if(p.shape==='sphere')sph(col,x,y,z,w*.5,h*.5,d*.5);
  else box(col,x,y,z,w,h,d,ry);
 }

 function flush(list,geo){
  const groups={floor:[],root:[],back:[],left:[],right:[],roof:[],north:[],south:[],northLit:[],southLit:[]};
  for(const item of list)(groups[item[8]||'root']||groups.root).push(item);
  const targets={floor:root,root,back:backWall,left:leftWall,right:rightWall,roof,...skyline,northLit:skyline.north,southLit:skyline.south};
  for(const [k,arr] of Object.entries(groups)){
   if(!arr.length)continue;
   const mesh=new T.InstancedMesh(geo,k.endsWith('Lit')?new T.MeshBasicMaterial():new T.MeshLambertMaterial(),arr.length);
   const o=new T.Object3D();
   arr.forEach(([col,x,y,z,w,h,d,ry],i)=>{
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,ry,0);o.updateMatrix();
    mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(col));
   });
   targets[k].add(mesh);
   if(k==='root'){
    arr.forEach(([,x,y,z,w,h,d,ry],i)=>{
     if(h>.25&&w<40&&d<40)occlusion.addInstances([{mesh,index:i}],x,y,z,w,h,d,ry,.5,.25);
    });
   }
  }
 }
 flush(boxes,new T.BoxGeometry());
 flush(cyls,new T.CylinderGeometry(.5,.5,1,12));
 flush(cones,new T.ConeGeometry(.5,1,8));
 flush(spheres,new T.SphereGeometry(1,10,8));

 return {
  group:root,
  skyColor:spec.sky,
  update(t,power,camera){
   if(archetype==='rooftop'&&camera){
    skyline.north.visible=camera.position.z>-4;
    skyline.south.visible=camera.position.z<4;
   }
   if(spec.inside&&camera){
    backWall.visible=camera.position.z>-1.9;
    leftWall.visible=camera.position.x>-7.4;
    rightWall.visible=camera.position.x<7.4;
    roof.visible=camera.position.y<4.3;
   }
   occlusion.update(camera);
   for(const fn of animated)fn(t,power);
  }
 };
}
