// M2 World Builder: Universal procedural 3D set constructor driven purely by JSON.
// Supports 13 genre archetypes + fully custom JSON sets with instanced geometry.
import {buildArena} from './arenas.js';
import * as T from '../vendor/three.module.js';
import {createOcclusionManager} from './camera-occlusion.js';

export const worldCategories={
 all:'Todos',
 series:'Universo M2',
 home:'Hogar',
 city:'Ciudad',
 nature:'Naturaleza',
 fantasy:'Fantasía',
 transport:'Transporte'
};

export const worldArchetypes={
 casaCrisExt:{name:'Casa de Cris · Exterior',cat:'series',inside:false,floor:'#5b646d',wall:'#dfe8df',accent:'#2d6d66',sky:'#7ab3d8'},
 casaCrisInt:{name:'Casa de Cris · Sala y Pesas',cat:'series',inside:true,floor:'#a87d56',wall:'#e8eee6',accent:'#2b6760',sky:'#7ab3d8'},
 casaCiwaExt:{name:'Casa de Ciwa · Exterior',cat:'series',inside:false,floor:'#5e6166',wall:'#d18958',accent:'#d8a842',sky:'#7ea6c8'},
 casaCiwaInt:{name:'Casa de Ciwa · Sala Desordenada',cat:'series',inside:true,floor:'#b3936b',wall:'#ecd4a8',accent:'#a6533c',sky:'#7ea6c8'},
 restauranteExt:{name:'Restaurante Joan y Alex · Exterior',cat:'series',inside:false,floor:'#545c66',wall:'#f0dfca',accent:'#9c2f34',sky:'#78a8cf'},
 restauranteComedor:{name:'Restaurante Joan y Alex · Comedor y Caja',cat:'series',inside:true,floor:'#8c5b3e',wall:'#f5e4ca',accent:'#9c2f34',sky:'#78a8cf'},
 restauranteCocina:{name:'Restaurante Joan y Alex · Cocina',cat:'series',inside:true,floor:'#c8d2d6',wall:'#eaf2ef',accent:'#2e7b7a',sky:'#78a8cf'},
 restauranteAlmacen:{name:'Restaurante Joan y Alex · Almacén',cat:'series',inside:true,floor:'#6a7076',wall:'#9ea4aa',accent:'#b87638',sky:'#4c5661'},
 fightClub:{name:'Club Laia · Gimnasio',cat:'city',inside:true,floor:'#634438',wall:'#4a3234',accent:'#ef9836',sky:'#403541'},
 rooftop:{name:'Azotea · Cancha urbana',cat:'home',inside:false,floor:'#29394b',wall:'#3a5768',accent:'#ff9d46',sky:'#d68865'},
 warehouse:{name:'Almacén · Combate táctico',cat:'city',inside:true,floor:'#3b424a',wall:'#444d56',accent:'#efb43c',sky:'#26303c'},
 hospital:{name:'Hospital',cat:'city',inside:true,floor:'#d9e5ea',wall:'#eef5f7',accent:'#2b9eb3',sky:'#c5dce6'},
 school:{name:'Escuela / Aula',cat:'city',inside:true,floor:'#c8aa82',wall:'#f3e8d2',accent:'#2f6b4f',sky:'#8fb8d6'},
 police:{name:'Estación policial',cat:'city',inside:true,floor:'#7e8994',wall:'#d3dbe2',accent:'#24436b',sky:'#5b738c'},
 office:{name:'Oficina moderna',cat:'city',inside:true,floor:'#8c959e',wall:'#e4e8ec',accent:'#355c7d',sky:'#7aa0bf'},
 abandoned:{name:'Lugar abandonado',cat:'city',inside:true,floor:'#4d4a46',wall:'#5e5a52',accent:'#3b3834',sky:'#283036'},
 lab:{name:'Laboratorio futurista',cat:'fantasy',inside:true,floor:'#1e2b38',wall:'#293a4a',accent:'#2ae6e6',sky:'#0d1926'},
 highway:{name:'Carretera / Autopista',cat:'transport',inside:false,floor:'#343a42',wall:'#4c5560',accent:'#e8b838',sky:'#6e98c4'},
 beach:{name:'Playa',cat:'nature',inside:false,floor:'#e8cf9b',wall:'#2b8fb3',accent:'#4aa86b',sky:'#6ec4e8'},
 forest:{name:'Bosque',cat:'nature',inside:false,floor:'#3b5739',wall:'#273e29',accent:'#5c4230',sky:'#6c9480'},
 mountain:{name:'Montaña',cat:'nature',inside:false,floor:'#6f7578',wall:'#8c969e',accent:'#e8eef2',sky:'#7ba3c7'},
 tunnel:{name:'Túnel / Estación',cat:'transport',inside:true,floor:'#3a3f46',wall:'#4b525c',accent:'#e6a83a',sky:'#161b22'},
 castle:{name:'Castillo / Aldea medieval',cat:'fantasy',inside:false,floor:'#6e6a64',wall:'#7c7770',accent:'#9e322e',sky:'#5b6a82'},
 fantasy:{name:'Mundo fantástico',cat:'fantasy',inside:false,floor:'#2b2248',wall:'#443173',accent:'#c464ff',sky:'#1d1238'},
 bedroom:{name:'Dormitorio personalizable',cat:'home',inside:true,floor:'#b89874',wall:'#f0e4d4',accent:'#4d728a',sky:'#8fb8d6'},
 kitchenWorld:{name:'Cocina modular',cat:'home',inside:true,floor:'#d9d2c5',wall:'#f5efe4',accent:'#3a8c7e',sky:'#9ec2db'},
 livingRoom:{name:'Sala / Comedor hogar',cat:'home',inside:true,floor:'#a8825b',wall:'#f2e6d5',accent:'#3b7a6c',sky:'#9ec2db'},
 patio:{name:'Patio / Jardín',cat:'home',inside:false,floor:'#5b8c4e',wall:'#c98f63',accent:'#3e7855',sky:'#7dc4e8'},
 workshop:{name:'Taller / Mecánica',cat:'city',inside:true,floor:'#5b6168',wall:'#7b828a',accent:'#d98636',sky:'#687a8c'},
 street:{name:'Calle urbana amplia',cat:'city',inside:false,floor:'#3c444f',wall:'#6c7682',accent:'#e8b842',sky:'#7194b6'},
 alley:{name:'Callejón nocturno',cat:'city',inside:false,floor:'#2c3138',wall:'#4a4240',accent:'#d97b38',sky:'#1c2230'},
 shop:{name:'Local comercial / Colmado',cat:'city',inside:true,floor:'#d8d2c5',wall:'#f4efe4',accent:'#2b8a7e',sky:'#8fb8d6'},
 supermarket:{name:'Supermercado / Pasillo',cat:'city',inside:true,floor:'#dde2e6',wall:'#f2f5f7',accent:'#e04f3e',sky:'#9ec2db'},
 prison:{name:'Cárcel / Celda',cat:'city',inside:true,floor:'#5c6268',wall:'#737a82',accent:'#3b424a',sky:'#2d343d'},
 hotel:{name:'Hotel / Recepción',cat:'city',inside:true,floor:'#8c6244',wall:'#efe3d0',accent:'#b58938',sky:'#6b86a3'},
 bathroom:{name:'Baño moderno',cat:'home',inside:true,floor:'#d6e6eb',wall:'#edf5f7',accent:'#4ca3b8',sky:'#b7d5e0'},
 gym:{name:'Gimnasio / Pesas',cat:'city',inside:true,floor:'#3a3f47',wall:'#525a66',accent:'#e6533c',sky:'#485666'},
 restaurant:{name:'Restaurante / Comedor',cat:'city',inside:true,floor:'#7a5138',wall:'#f0dec8',accent:'#9e2f38',sky:'#8c6f5c'},
 bank:{name:'Banco / Bóveda',cat:'city',inside:true,floor:'#cfd4d9',wall:'#e9edf0',accent:'#24594c',sky:'#6d8799'},
 courtroom:{name:'Tribunal / Corte',cat:'city',inside:true,floor:'#6e4930',wall:'#8c6244',accent:'#b88c3e',sky:'#5b4c42'},
 subway:{name:'Vagón de metro / Tren',cat:'transport',inside:true,floor:'#4d5661',wall:'#cfd6de',accent:'#e08c2b',sky:'#161b22'},
 carInterior:{name:'Interior de carro',cat:'transport',inside:true,floor:'#282d35',wall:'#363d47',accent:'#4a90b8',sky:'#6d94bd'},
 busInterior:{name:'Interior de guagua / Bus',cat:'transport',inside:true,floor:'#474f59',wall:'#c9d1d9',accent:'#d99b26',sky:'#7198c2'},
 airplane:{name:'Cabina de avión',cat:'transport',inside:true,floor:'#314563',wall:'#e4eaf0',accent:'#2e6ca8',sky:'#5aa2e0'},
 ship:{name:'Cubierta / Camarote barco',cat:'transport',inside:false,floor:'#8f623c',wall:'#e6edf2',accent:'#245f8c',sky:'#57a8d9'},
 library:{name:'Biblioteca / Estudio',cat:'city',inside:true,floor:'#734f35',wall:'#d9c8b0',accent:'#2d6149',sky:'#5d6e78'},
 cinema:{name:'Sala de cine',cat:'city',inside:true,floor:'#2b1e26',wall:'#3d232b',accent:'#b82535',sky:'#140c12'},
 club:{name:'Discoteca / Bar nocturno',cat:'city',inside:true,floor:'#1c192b',wall:'#251f3b',accent:'#d936c8',sky:'#0d0a1a'},
 garage:{name:'Garaje / Marquesina',cat:'home',inside:true,floor:'#6c7278',wall:'#959ca3',accent:'#d67a29',sky:'#6b7f91'},
 cave:{name:'Cueva / Caverna',cat:'nature',inside:true,floor:'#3d3835',wall:'#4d4642',accent:'#685c52',sky:'#1c1a19'},
 river:{name:'Río / Orilla natural',cat:'nature',inside:false,floor:'#4c7a44',wall:'#2d8cb8',accent:'#7a5a3a',sky:'#72b5db'},
 desert:{name:'Desierto / Dunas',cat:'nature',inside:false,floor:'#e0b973',wall:'#c99750',accent:'#4e8c4a',sky:'#f0c986'},
 hell:{name:'Infierno / Inframundo',cat:'fantasy',inside:true,floor:'#291518',wall:'#3d1818',accent:'#ff591f',sky:'#240909'},
 heaven:{name:'Cielo / Nubes doradas',cat:'fantasy',inside:false,floor:'#f2f7ff',wall:'#dceaff',accent:'#f5d061',sky:'#8cc8ff'},
 dimension:{name:'Dimensión alternativa',cat:'fantasy',inside:true,floor:'#1b1433',wall:'#2b194f',accent:'#2ee6c5',sky:'#110924'},
 custom:{name:'Escenario personalizado',cat:'home',inside:false,floor:'#6e7880',wall:'#9aa6b0',accent:'#e6a84a',sky:'#7194b6'}
};

function rng(seed){
 let s=(seed|0)||123456;
 return ()=>{s=(Math.imul(1664525,s)+1013904223)|0;return (s>>>0)/4294967296;};
}

export function createWorld(archetype,config={},customSpec=null){
 const base=worldArchetypes[archetype]??worldArchetypes.custom;
 const dims=customSpec?.dimensions&&typeof customSpec.dimensions==='object'?customSpec.dimensions:{};
 const roomW=Math.min(30,Math.max(8,Number.isFinite(+dims.w)?+dims.w:18));
 const roomH=Math.min(10,Math.max(3.6,Number.isFinite(+dims.h)?+dims.h:6));
 const roomD=Math.min(24,Math.max(8,Number.isFinite(+dims.d)?+dims.d:14));
 const spec={
  inside:typeof customSpec?.inside==='boolean'?customSpec.inside:base.inside,
  floor:customSpec?.floorColor||base.floor,
  wall:customSpec?.wallColor||base.wall,
  accent:customSpec?.accentColor||base.accent,
  sky:customSpec?.skyColor||base.sky,
  material:typeof customSpec?.material==='string'?customSpec.material:'matte',
  roomLight:customSpec?.roomLight&&typeof customSpec.roomLight==='object'?customSpec.roomLight:null,
  doors:Array.isArray(customSpec?.doors)?customSpec.doors:[],
  furniture:Array.isArray(customSpec?.furniture)?customSpec.furniture:[],
  props:Array.isArray(customSpec?.props)?customSpec.props:[]
 };
 const rand=rng((config.seed||2026)^archetype.length*997);
 const root=new T.Group();
 const skyline={north:new T.Group(),south:new T.Group()};
 const backWall=new T.Group(), leftWall=new T.Group(), rightWall=new T.Group(), roof=new T.Group();
 root.add(backWall,leftWall,rightWall,roof);
 const occlusion=createOcclusionManager(root);

 if(spec.roomLight){
  const rl=new T.PointLight(spec.roomLight.color||'#ffe2a8',Number.isFinite(+spec.roomLight.intensity)?+spec.roomLight.intensity:6,18,1.5);
  rl.position.set(+spec.roomLight.x||0,+spec.roomLight.y||3.6,+spec.roomLight.z||-1.5);
  root.add(rl);
 }

 const boxes=[], cyls=[], cones=[], spheres=[];
 const animated=[];
 const box=(col,x,y,z,w,h,d,ry=0,target='root')=>boxes.push([col,x,y,z,w,h,d,ry,target]);
 const cyl=(col,x,y,z,r,h,target='root')=>cyls.push([col,x,y,z,r*2,h,r*2,0,target]);
 const cone=(col,x,y,z,r,h,target='root')=>cones.push([col,x,y,z,r*2,h,r*2,0,target]);
 const sph=(col,x,y,z,rx,ry,rz,target='root')=>spheres.push([col,x,y,z,rx,ry,rz,0,target]);

 // Day / Night reactive helpers (windows, porch/street lamps, neon signs)
 const computeNightFactor=(power,cue)=>{
  const l=cue?.light??'auto';
  if(l==='night'||l==='neon'||l==='horror')return 1;
  if(l==='off')return .95;
  if(l==='dramatic'||l==='emergency'||l==='backlight')return .72;
  if(l==='warm'||l==='dawn')return .42;
  if(l==='day'||l==='overcast')return 0;
  return power<.35?1:0;
 };
 const dayNightPane=(x,y,z,w,h,dayHex,nightHex,parent=root)=>{
  const cDay=new T.Color(dayHex), cNight=new T.Color(nightHex);
  const mat=new T.MeshBasicMaterial({color:cDay.clone()});
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  animated.push((t,power,cue,nf)=>{
   const lit=power>.08?nf:0;
   mat.color.copy(cDay).lerp(cNight,lit);
  });
  return mesh;
 };
 const nightLamp=(x,y,z,{color='#ffd68a',offColor='#d6dce2',intensity=7,distance=12,radius=.16,flicker=false,alwaysOnInside=false,parent=root}={})=>{
  const cOff=new T.Color(offColor), cOn=new T.Color(color);
  const bulbMat=new T.MeshBasicMaterial({color:cOff.clone()});
  const bulb=new T.Mesh(new T.SphereGeometry(radius,10,8),bulbMat);
  bulb.position.set(x,y,z);
  parent.add(bulb);
  const light=new T.PointLight(color,0,distance,1.5);
  light.position.set(x,y-.1,z+.15);
  parent.add(light);
  animated.push((t,power,cue,nf)=>{
   const hasPower=power>.08;
   const level=hasPower?(alwaysOnInside?Math.max(.28,nf):nf):0;
   const fl=flicker&&level>.5?(Math.sin(t*19+x)>.86?.45:1):1;
   bulbMat.color.copy(cOff).lerp(cOn,level*fl);
   light.intensity=intensity*level*fl;
  });
 };
 const signboard=(x,y,z,w,h,{bg='#1c2630',border='#f2c94c',textColor='#fff5dc',title='',subtitle='',nightGlow=false,parent=root}={})=>{
  const board=new T.Mesh(new T.BoxGeometry(w+.12,h+.12,.14),new T.MeshLambertMaterial({color:border}));
  board.position.set(x,y,z-.04);
  parent.add(board);
  let mat;
  if(typeof document!=='undefined'){
   const cv=document.createElement('canvas');cv.width=768;cv.height=Math.max(128,Math.round(768*h/w));
   const g=cv.getContext('2d');
   g.fillStyle=bg;g.fillRect(0,0,cv.width,cv.height);
   g.strokeStyle=border;g.lineWidth=10;g.strokeRect(12,12,cv.width-24,cv.height-24);
   g.fillStyle=textColor;g.textAlign='center';g.textBaseline='middle';
   g.font='bold '+Math.round(cv.height*(subtitle?.38:.48))+'px Montserrat,Arial';
   g.fillText(title,cv.width/2,subtitle?cv.height*.38:cv.height*.52,cv.width-44);
   if(subtitle){
    g.fillStyle=border;g.font='bold '+Math.round(cv.height*.22)+'px Montserrat,Arial';
    g.fillText(subtitle,cv.width/2,cv.height*.74,cv.width-44);
   }
   const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
   mat=nightGlow?new T.MeshBasicMaterial({map,color:'#d8d8d8'}):new T.MeshLambertMaterial({map});
  }else{
   mat=new T.MeshLambertMaterial({color:bg});
  }
  const face=new T.Mesh(new T.PlaneGeometry(w,h),mat);
  face.position.set(x,y,z+.04);
  parent.add(face);
  if(nightGlow&&mat.isMeshBasicMaterial){
   const cDay=new T.Color('#d4d4d4'), cNight=new T.Color('#ffffff');
   const glow=new T.PointLight('#ffcf78',0,11,1.6);
   glow.position.set(x,y-.2,z+.65);
   parent.add(glow);
   animated.push((t,power,cue,nf)=>{
    const on=power>.08?nf:0;
    mat.color.copy(cDay).lerp(cNight,on);
    glow.intensity=7.5*on;
   });
  }
 };

 // Ground / floor
 box(spec.floor,0,0,0,spec.inside?roomW:90,.28,spec.inside?Math.max(60,roomD):70,0,'floor');

 // Interior enclosure shell (back wall + side walls + ceiling with camera cutaway)
 if(spec.inside){
  const halfW=roomW/2, backZ=-Math.max(4.3,roomD*.31);
  box(spec.wall,0,roomH/2,backZ,roomW,roomH,.28,0,'back');
  box(spec.accent,0,.7,backZ+.16,roomW,1.2,.08,0,'back');
  box(spec.wall,-halfW+.2,roomH/2,0,.3,roomH,roomD,0,'left');
  box(spec.wall,halfW-.2,roomH/2,0,.3,roomH,roomD,0,'right');
  box('#d8dee3',0,roomH-.1,0,roomW,.18,Math.max(60,roomD),0,'roof');
 }

 // --- ARCHETYPE DETAILS ---
 if(archetype==='casaCrisExt'){
  // Casa de Cris · Exterior: ordenada, tonos salvia y crema, macetas simétricas, farol nocturno
  box('#c7c2b6',0,.15,-2.5,24,.08,3.8); // acera limpia
  box('#d9d4c8',0,.18,-3.1,4.6,.12,2.0); // escalón/porche
  for(let lx=-18;lx<=18;lx+=4.2)box('#f2d06b',lx,.15,2.4,2.0,.03,.15); // línea de calle
  // Fachada principal (salvia/crema impecable)
  box('#dfe8df',0,2.75,-5.3,12.6,5.2,3.4);
  box('#2d6d66',0,.7,-3.56,12.6,1.15,.12); // zócalo inferior limpio
  box('#f6f3ea',0,5.35,-5.2,13.0,.26,3.8); // cornisa blanca
  box('#2d6d66',0,3.3,-3.25,4.2,.18,1.2); // marquesina del porche
  for(const px of [-1.85,1.85])box('#f6f3ea',px,1.72,-2.72,.14,3.1,.14);
  // Casas vecinas en segundo plano
  box('#d4a782',-10.2,2.4,-6.1,6.8,4.6,3.6);
  box('#9ab4be',10.2,2.6,-6.1,6.8,5.0,3.6);
  // Ventanas simétricas con reactividad día/noche
  for(const wx of [-3.4,3.4]){
   box('#2d6d66',wx,2.45,-3.6,2.1,1.85,.14);
   box('#f6f3ea',wx,1.5,-3.5,2.3,.12,.26);
   dayNightPane(wx,2.45,-3.51,1.86,1.62,'#7cb6d4','#ffd78a');
   box('#f6f3ea',wx,2.45,-3.48,.07,1.62,.06);
   box('#f6f3ea',wx,2.45,-3.48,1.86,.07,.06);
  }
  // Macetas simétricas + buzón limpio
  for(const mx of [-2.2,2.2]){
   cyl('#b56242',mx,.42,-2.55,.28,.56);
   sph('#3d7f55',mx,.88,-2.55,.38,.42,.38);
  }
  cyl('#2d3942',3.4,.58,-1.85,.06,.92);
  box('#2d6d66',3.4,1.08,-1.85,.42,.26,.54);
  // Letrero ordenado y luces nocturnas (porche + poste)
  signboard(0,3.68,-3.54,2.8,.48,{bg:'#23524d',border:'#f2e6c9',title:'CASA DE CRIS · #4'});
  nightLamp(1.18,2.62,-3.44,{color:'#ffe09c',intensity:6.5,distance:10,radius:.14});
  cyl('#3a4652',-5.8,2.6,-1.25,.1,5.2);
  box('#3a4652',-5.4,5.15,-1.25,.9,.12,.14);
  nightLamp(-5.0,4.98,-1.25,{color:'#ffd98a',intensity:10,distance:18,radius:.22});
 }else if(archetype==='casaCrisInt'){
  // Casa de Cris · Interior: sala ordenada, zona de pesas y gabinete de medicamentos
  box('#356d65',-.4,.15,-1.45,4.4,.03,2.7); // alfombra limpia centrada
  // Sofá impecable (centro)
  box('#2b6760',-.4,.5,-2.72,3.8,.64,1.12);
  box('#23544e',-.4,1.02,-3.18,3.8,.74,.24);
  for(const cx of [-1.5,-.4,.7])box('#4b8c82',cx,.84,-2.65,1.16,.14,.92);
  for(const ax of [-2.2,1.4])box('#23544e',ax,.74,-2.72,.28,.64,1.12);
  // Mesa de centro limpia (top y = 0.56)
  box('#8f5d38',-.4,.52,-1.15,1.8,.08,.85);
  for(const lx of [-1.18,.38])for(const lz of [-1.48,-.82])box('#5c3a22',lx,.26,lz,.08,.52,.08);
  // Ventanal trasero día/noche
  box('#2b6760',-.4,2.85,-4.16,3.4,2.15,.14,0,'back');
  dayNightPane(-.4,2.85,-4.06,3.12,1.9,'#86c7eb','#14223d',backWall);
  box('#f6f3ea',-.4,2.85,-4.03,.07,1.9,.05,0,'back');
  box('#f6f3ea',-.4,2.85,-4.03,3.12,.07,.05,0,'back');
  // Gabinete y estante de medicamentos (izquierda-centro, top y = 1.08)
  box('#f2f6f5',-3.4,.58,-3.5,1.6,.92,.72);
  box('#2b6760',-3.4,1.06,-3.5,1.68,.06,.78);
  box('#ffffff',-3.4,2.45,-4.08,1.35,1.1,.28,0,'back');
  box('#d94141',-3.4,2.45,-3.92,.46,.12,.04,0,'back');
  box('#d94141',-3.4,2.45,-3.92,.12,.46,.04,0,'back');
  // Rincón de pesas ordenado (derecha)
  box('#2c323a',4.2,.15,-2.2,3.6,.04,2.6); // alfombra de goma gym
  box('#2b3440',4.6,2.45,-4.14,2.4,2.55,.08,0,'back');
  box('#9bc0cf',4.6,2.45,-4.09,2.22,2.36,.04,0,'back'); // espejo gym
  // Banco de pesas (x=4.6, z=-2.45)
  box('#222830',4.6,.48,-2.45,1.85,.2,.66);
  box('#2b6760',4.6,.62,-2.45,1.72,.1,.58);
  for(const sx of [3.95,5.25])box('#444d59',sx,.24,-2.45,.12,.48,.52);
  // Rack de mancuernas (x=3.0, z=-3.4, top y = 0.92)
  box('#2c333d',3.0,.52,-3.4,1.5,.76,.56);
  box('#47525e',3.0,.91,-3.4,1.56,.04,.6);
  // Planta ordenada + lámpara de pie cálida
  cyl('#c47452',1.95,.4,-3.45,.25,.52);
  sph('#3d8559',1.95,.9,-3.45,.36,.48,.36);
  cyl('#2b3640',-2.25,1.15,-3.4,.05,2.0);
  cone('#f5e6c8',-2.25,2.25,-3.4,.34,.42);
  nightLamp(-2.25,2.1,-3.4,{color:'#ffd996',intensity:6,distance:11,radius:.13,alwaysOnInside:true});
  nightLamp(0,4.6,-1.6,{color:'#ffe8b8',intensity:5.5,distance:14,radius:.18,alwaysOnInside:true,parent:roof});
 }else if(archetype==='casaCiwaExt'){
  // Casa de Ciwa · Exterior: cálida pero descuidada, buzón lleno de cuentas, farol parpadeante
  box('#bdb6aa',0,.15,-2.5,24,.08,3.8);
  box('#a89b8a',0,.18,-3.1,4.4,.12,2.0);
  for(let lx=-18;lx<=18;lx+=4.2)box('#e0bd5a',lx,.15,2.4,1.9,.03,.14);
  // Fachada terracota/ocre desgastada
  box('#d18958',0,2.65,-5.3,12.2,5.0,3.4);
  box('#a6533c',0,.68,-3.56,12.2,1.1,.12);
  box('#d8a842',0,5.2,-5.2,12.6,.22,3.6);
  box('#8f452e',0,3.15,-3.22,3.9,.16,1.15);
  for(const px of [-1.75,1.75])box('#8f452e',px,1.65,-2.72,.14,2.95,.14);
  // Casas vecinas
  box('#789c94',-10.0,2.5,-6.1,6.6,4.8,3.6);
  box('#c7a86b',10.0,2.3,-6.1,6.6,4.4,3.6);
  // Ventanas con persianas torcidas y día/noche
  for(const wx of [-3.2,3.2]){
   box('#6e3a28',wx,2.4,-3.6,2.0,1.75,.14);
   dayNightPane(wx,2.4,-3.51,1.78,1.52,'#7aa4be','#ffbe63');
   box('#c9b28d',wx,2.85,-3.46,1.72,.26,.05,wx<0?.08:-.09);
  }
  // Buzón desbordado de sobres/cuentas (x=2.3, z=-2.05)
  cyl('#4a5058',2.3,.54,-2.05,.06,.86);
  box('#b83c32',2.3,1.02,-2.05,.46,.28,.56,.12);
  box('#fff3d9',2.28,1.06,-1.74,.34,.04,.22,.18);
  box('#ffcbc2',2.34,1.1,-1.72,.32,.04,.2,-.14);
  // Letrero y farol parpadeante nocturno + poste callejero
  signboard(.12,3.62,-3.54,2.7,.48,{bg:'#7d3826',border:'#f2c94c',title:'CASA DE CIWA'});
  nightLamp(-1.15,2.58,-3.44,{color:'#ffcb75',intensity:6.5,distance:10,radius:.14,flicker:true});
  cyl('#3d434a',5.6,2.6,-1.2,.1,5.2);
  box('#3d434a',5.2,5.15,-1.2,.9,.12,.14);
  nightLamp(4.8,4.98,-1.2,{color:'#ffd178',intensity:9.5,distance:17,radius:.22});
 }else if(archetype==='casaCiwaInt'){
  // Casa de Ciwa · Interior: desordenada, muebles chuecos, tablón de cuentas pendientes y trastos
  box('#9e4e38',-1.0,.15,-1.35,4.1,.03,2.5,.09); // alfombra algo chueca
  // Sofá desacomodado (izquierda-centro)
  box('#b86239',-1.2,.48,-2.72,3.6,.62,1.1,.06);
  box('#964b2a',-1.2,.98,-3.18,3.6,.72,.24,.06);
  box('#f0b94a',-2.2,.92,-2.52,.58,.46,.22,.35); // cojín caído/torcido
  box('#46828a',-.1,.88,-2.58,.54,.44,.22,-.28);
  // Mesa de cuentas pendientes (derecha-centro, x=2.5, z=-2.0, top y=0.80)
  box('#784c30',2.5,.76,-2.0,2.2,.08,1.1,-.04);
  for(const lx of [1.55,3.45])for(const lz of [-2.42,-1.58])box('#4d301e',lx,.38,lz,.09,.76,.09);
  // Tablón de corcho con recibos vencidos en pared trasera
  box('#b58958',2.5,2.65,-4.12,2.7,1.65,.1,0,'back');
  for(let k=0;k<7;k++){
   const px=1.55+(k%4)*.62, py=2.95-Math.floor(k/4)*.58;
   box(k%2?'#ffd4c4':'#fff4cf',px,py,-4.04,.38,.44,.04,(k%3-1)*.15,'back');
  }
  signboard(2.5,3.72,-4.08,2.5,.42,{bg:'#8c2d23',border:'#f5d061',title:'CUENTAS PENDIENTES',parent:backWall});
  // Estantería desordenada (derecha-fondo)
  box('#6e462d',4.1,1.6,-3.7,1.9,2.9,.55);
  for(let s=0;s<4;s++){
   box('#8f5d38',4.1,.5+s*.68,-3.55,1.8,.07,.54);
   box(['#c94c38','#e6b84c','#3d7a8a','#6a8f4e'][s],3.65+s*.22,.72+s*.68,-3.52,.42,.34,.36,(s-.5)*.22);
  }
  // Ventana trasera día/noche
  box('#784c30',-1.2,2.8,-4.16,2.9,1.95,.14,0,'back');
  dayNightPane(-1.2,2.8,-4.06,2.64,1.72,'#8cc4e3','#171e33',backWall);
  // Bombilla colgante + lámpara de mesa
  cyl('#2b3038',0,5.2,-1.6,.02,1.5,'roof');
  nightLamp(0,4.45,-1.6,{color:'#ffd180',intensity:6.5,distance:13,radius:.16,alwaysOnInside:true,flicker:true,parent:roof});
  nightLamp(3.35,1.15,-2.3,{color:'#ffcb70',intensity:4.5,distance:8,radius:.12,alwaysOnInside:true});
 }else if(archetype==='restauranteExt'){
  // Restaurante de Joan y Alex · Exterior: fachada comercial, toldo a rayas, letrero luminoso nocturno
  box('#c9c0b1',0,.15,-2.4,26,.08,4.0); // acera
  for(let lx=-18;lx<=18;lx+=4.2)box('#f2c94c',lx,.15,2.5,2.0,.03,.16);
  // Fachada del restaurante
  box('#f0dfca',0,2.85,-5.3,13.6,5.4,3.4);
  box('#9c2f34',0,.75,-3.56,13.6,1.25,.14); // zócalo rojo vino
  box('#593824',0,5.48,-5.2,14.0,.26,3.8);
  // Edificios vecinos
  box('#7a9e9f',-10.6,2.7,-6.1,6.8,5.2,3.6);
  box('#d9a66c',10.6,2.5,-6.1,6.8,4.8,3.6);
  // Toldo a rayas rojo y crema sobre vitrinas y entrada
  for(let k=0;k<12;k++){
   const ax=-5.5+k*1.0;
   box(k%2?'#9c2f34':'#fff2d6',ax,3.18,-3.12,.98,.14,1.35);
   box(k%2?'#9c2f34':'#fff2d6',ax,2.98,-2.48,.98,.26,.1);
  }
  // Vitrinas amplias día/noche
  for(const vx of [-3.6,3.6]){
   box('#593824',vx,1.98,-3.6,3.4,1.9,.14);
   dayNightPane(vx,1.98,-3.51,3.16,1.66,'#7eb6d4','#ffcf78');
  }
  // Pizarra caballete menú exterior (izquierda) + mesita exterior (derecha)
  box('#593824',-2.25,.66,-2.15,.85,1.02,.12,.18);
  box('#1e3632',-2.25,.68,-2.08,.74,.86,.04,.18);
  cyl('#ffffff',3.4,.86,-2.0,.62,.1);
  cyl('#4d301e',3.4,.44,-2.0,.1,.82);
  for(const cx of [2.5,4.3])box('#9c2f34',cx,.48,-2.0,.46,.1,.46);
  // Letrero principal luminoso "JOAN & ALEX" (brilla fuerte de noche!)
  signboard(0,4.28,-3.5,6.8,1.1,{bg:'#6e1d24',border:'#f5c85b',title:'JOAN & ALEX',subtitle:'RESTAURANTE · COMIDA CRIOLLA',nightGlow:true});
  // Apliques exteriores + postes callejeros nocturnos
  for(const lx of [-1.45,1.45])nightLamp(lx,2.62,-3.48,{color:'#ffd885',intensity:5.5,distance:9,radius:.13});
  for(const sx of [-6.4,6.4]){
   cyl('#343e48',sx,2.6,-1.15,.1,5.2);
   nightLamp(sx,5.15,-1.15,{color:'#ffda8a',intensity:9.5,distance:17,radius:.22});
  }
 }else if(archetype==='restauranteComedor'){
  // Restaurante Joan y Alex · Interior Comedor y Caja
  // 2 mesas vestidas (izquierda x=-3.6 z=-1.7, centro x=0.1 z=-1.4; top y=0.88)
  for(const [tx,tz] of [[-3.6,-1.7],[.1,-1.4]]){
   cyl('#fff4e0',tx,.83,tz,.82,.1);
   cyl('#593824',tx,.44,tz,.14,.8);
   for(const cx of [-.98,.98]){
    box('#8f2932',tx+cx,.48,tz,.48,.1,.48);
    box('#8f2932',tx+cx,.82,tz-.22,.48,.64,.08);
    box('#472c1c',tx+cx,.24,tz,.4,.48,.4);
   }
  }
  // Mostrador de Caja Registradora (derecha, x=3.8, z=-2.45, top y=1.16)
  box('#593824',3.8,.58,-2.45,2.8,1.08,.92);
  box('#f5ebd6',3.8,1.14,-2.45,2.92,.08,1.02);
  // Terminal POS / Caja registradora
  box('#262e38',3.8,1.32,-2.52,.64,.28,.46);
  box('#262e38',3.8,1.6,-2.65,.54,.36,.08);
  box('#6ee7c8',3.8,1.6,-2.6,.46,.26,.02);
  signboard(3.8,3.15,-4.08,2.2,.52,{bg:'#6e1d24',border:'#f5c85b',title:'CAJA',parent:backWall});
  // Pizarra menú del día en pared trasera (izquierda-centro)
  signboard(-3.65,3.0,-4.08,2.8,1.35,{bg:'#1e3632',border:'#8c5a34',title:'MENÚ DEL DÍA',subtitle:'BANDERA · MOFONGO · JUGOS',parent:backWall});
  // Ventanal hacia la calle (derecha-fondo) con día/noche
  box('#593824',5.8,2.75,-4.14,2.4,2.0,.14,0,'back');
  dayNightPane(5.8,2.75,-4.04,2.16,1.76,'#86c7eb','#142038',backWall);
  // Lámparas colgantes cálidas sobre comedor y caja
  for(const lx of [-3.6,.1,3.8]){
   cyl('#2c333d',lx,5.1,-1.8,.02,1.6,'roof');
   cone('#9c2f34',lx,4.3,-1.8,.36,.24,'roof');
   nightLamp(lx,4.15,-1.8,{color:'#ffd991',intensity:5.5,distance:11,radius:.14,alwaysOnInside:true,parent:roof});
  }
 }else if(archetype==='restauranteCocina'){
  // Restaurante Joan y Alex · Cocina (mesones acero, campana extractora, ventana de pase)
  for(let tx=-7;tx<=7;tx+=2)box('#c5d8d3',tx,2.2,-4.15,.04,4.2,.04,0,'back');
  // Mesones traseros de acero inoxidable (top y=1.18)
  box('#7c8a94',-1.2,.6,-3.45,3.2,1.08,.95);
  box('#dce4ea',-1.2,1.16,-3.45,3.3,.08,1.02);
  // Campana extractora industrial sobre zona de estufa (x=2.2)
  box('#aeb8c2',2.2,3.3,-3.45,2.4,.68,1.15);
  box('#8f99a3',2.2,4.6,-3.65,.7,2.0,.7);
  // Ventana de pase / servicio hacia el comedor (centro-fondo)
  box('#6e7c85',-.3,2.35,-4.12,2.5,1.25,.16,0,'back');
  dayNightPane(-.3,2.35,-4.03,2.28,1.02,'#ffdf9e','#ffbe59',backWall);
  signboard(-.3,3.35,-4.08,2.3,.42,{bg:'#2e7b7a',border:'#f5f0e0',title:'PASE · ÓRDENES',parent:backWall});
  // Isla central de preparación (x=0, z=-1.4, top y=1.18)
  box('#7c8a94',0,.6,-1.4,3.0,1.08,1.0);
  box('#e4ecf0',0,1.16,-1.4,3.1,.08,1.08);
  // Estante superior de platos/especias
  box('#aeb8c2',-2.2,2.5,-3.9,2.2,.08,.45,0,'back');
  for(let k=0;k<5;k++)cyl(['#d94e3b','#f2c94c','#3da36e','#d9843b','#ffffff'][k],-3.0+k*.4,2.7,-3.85,.12,.32,'back');
  // Tubos de luz blanca/cálida de cocina
  for(const lx of [-2.4,2.4]){
   box('#e8f0f5',lx,5.4,-1.8,2.2,.1,.26,0,'roof');
   nightLamp(lx,5.15,-1.8,{color:'#fff5e0',intensity:6.5,distance:13,radius:.14,alwaysOnInside:true,parent:roof});
  }
 }else if(archetype==='restauranteAlmacen'){
  // Restaurante Joan y Alex · Almacén (estanterías metálicas, palets, pizarra de inventario)
  // Estanterías industriales traseras y laterales
  for(const sx of [-2.4,3.2]){
   box('#4d5660',sx,1.9,-3.75,3.4,3.6,.72);
   for(let r=0;r<4;r++){
    box('#78828c',sx,.55+r*.82,-3.55,3.3,.08,.74);
    for(let k=0;k<4;k++){
     box(['#b8864b','#8c5a34','#c94c38','#3d7a5e'][(r+k)%4],sx-1.15+k*.76,.85+r*.82,-3.52,.52,.44,.46);
    }
   }
  }
  // Mesa/cajón de control de inventario (x=1.0, z=-2.45, top y=0.92)
  box('#7a5130',1.0,.46,-2.45,1.5,.88,.85);
  box('#9c6e44',1.0,.91,-2.45,1.58,.06,.92);
  // Palets de madera en el piso
  box('#9c6e44',-1.4,.19,-1.65,2.2,.1,1.3);
  box('#9c6e44',2.4,.19,-2.0,1.4,.1,1.2);
  // Ventanita alta de almacén día/noche + cartel INVENTARIO
  box('#444c54',.4,3.85,-4.14,1.9,.85,.14,0,'back');
  dayNightPane(.4,3.85,-4.05,1.7,.66,'#8cbcd6','#111a2e',backWall);
  signboard(.4,2.85,-4.08,2.4,.5,{bg:'#3a434d',border:'#e6a84a',title:'ALMACÉN · INVENTARIO',parent:backWall});
  // Bombilla colgante industrial
  cyl('#2b3038',0,5.2,-1.6,.02,1.6,'roof');
  nightLamp(0,4.35,-1.6,{color:'#ffd68a',intensity:7,distance:13,radius:.17,alwaysOnInside:true,parent:roof});
 }else if(archetype==='fightClub'||archetype==='rooftop'||archetype==='warehouse'){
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
 }else if(archetype==='bathroom'){
  // Modern bathroom: bathtub, vanity + mirror, toilet, towel rack, tile strip
  for(let tx=-7;tx<=7;tx+=2)box('#b9d6de',tx,2.2,-4.13,.04,4.2,.04,0,'back');
  // Bathtub (left)
  box('#ffffff',-3.4,.48,-2.7,3.1,.78,1.35);
  box('#99d6e8',-3.4,.82,-2.7,2.75,.14,1.02);
  cyl('#c4cfd6',-4.75,1.02,-2.7,.07,.36);
  // Vanity counter + sink + mirror (center)
  box('#78523a',.6,.56,-3.2,2.4,.92,.9);
  box('#f2f6f8',.6,1.06,-3.2,2.52,.1,.98);
  box('#9ec8d6',.6,2.45,-4.08,2.1,1.5,.08,0,'back');
  box('#593d2b',.6,2.45,-4.11,2.28,1.68,.06,0,'back');
  // Toilet (right)
  box('#ffffff',3.8,.44,-3.1,.68,.62,.82);
  box('#ffffff',3.8,1.0,-3.48,.68,.78,.34);
  box('#4ca3b8',5.6,1.7,-4.05,.9,.1,.14,0,'back');
  box('#f2f6f8',5.6,1.3,-4.02,.72,.7,.06,0,'back');
 }else if(archetype==='gym'){
  // Gym: weight bench, barbell rack, dumbbell rack, wall mirrors, swaying punching bag
  for(const mx of [-3.6,0,3.6]){
   box('#89a8ba',mx,2.4,-4.1,2.9,2.6,.08,0,'back');
   box('#2e343d',mx,2.4,-4.12,3.05,2.76,.06,0,'back');
  }
  // Weight bench (center)
  box('#232830',0,.56,-2.2,2.2,.24,.72);
  box('#e6533c',0,.72,-2.2,2.05,.12,.64);
  for(const sx of [-.85,.85])box('#444d59',sx,.28,-2.2,.14,.56,.58);
  // Squat / barbell rack (left)
  for(const rx of [-4.2,-2.6])box('#2c333d',rx,1.3,-2.8,.12,2.6,.12);
  cyl('#b8c4cf',-3.4,1.95,-2.8,.045,2.3);
  for(const px of [-4.5,-2.3])cyl('#21262e',px,1.95,-2.8,.34,.12);
  // Dumbbell rack (right)
  box('#2b313b',3.4,.62,-3.1,2.6,.95,.68);
  for(let d=0;d<5;d++)cyl('#47515e',2.4+d*.5,1.18,-3.1,.12,.38);
  // Animated swaying punching bag
  const bagPivot=new T.Group();bagPivot.position.set(5.4,4.8,-1.8);
  const chain=new T.Mesh(new T.CylinderGeometry(.025,.025,1.4,6),new T.MeshLambertMaterial({color:'#aeb8c2'}));
  chain.position.y=-.7;bagPivot.add(chain);
  const bag=new T.Mesh(new T.CylinderGeometry(.32,.32,1.65,12),new T.MeshLambertMaterial({color:'#c9362e'}));
  bag.position.y=-2.15;bagPivot.add(bag);
  root.add(bagPivot);
  animated.push(t=>{bagPivot.rotation.z=.07*Math.sin(t*2.1);});
 }else if(archetype==='restaurant'){
  // Elegant restaurant: 3 dressed tables with chairs, bar counter, wall frames
  for(const tx of [-4.2,0,4.2]){
   cyl('#ffffff',tx,.86,-2.1,.78,.14);
   cyl('#593824',tx,.44,-2.1,.14,.84);
   box('#e8c35a',tx,1.02,-2.1,.14,.2,.14);
   for(const cx of [-1.05,1.05]){
    box('#7a323b',tx+cx,.48,-2.1,.48,.12,.48);
    box('#7a323b',tx+cx,.82,-2.32,.48,.66,.08);
    box('#472c1c',tx+cx,.24,-2.1,.42,.48,.42);
   }
  }
  box('#522d22',0,.62,-3.65,6.4,1.12,.72);
  box('#d9b68c',0,1.22,-3.65,6.6,.1,.82);
  for(const fx of [-4.5,0,4.5])box('#a87943',fx,2.9,-4.1,2.0,1.35,.08,0,'back');
 }else if(archetype==='bank'){
  // Bank lobby: teller counter with glass dividers, steel vault door, waiting bench
  box('#24594c',-1.4,.62,-2.6,6.8,1.12,.92);
  box('#eef2f5',-1.4,1.22,-2.6,7.0,.1,1.02);
  for(let tx=-4.2;tx<=1.4;tx+=1.85){
   box('#b0d4e3',tx,1.9,-2.55,1.65,1.25,.05);
   box('#8a96a3',tx-.86,1.9,-2.55,.08,1.32,.1);
  }
  // Vault door on right wall
  box('#47525e',5.2,2.1,-3.95,3.2,3.4,.35,0,'back');
  cyl('#98a6b3',5.2,2.1,-3.72,.82,.16,0,'back');
  cyl('#d4af37',5.2,2.1,-3.62,.36,.1,0,'back');
  // Waiting bench
  box('#5e3d28',3.8,.48,-.8,2.2,.14,.68);
  box('#5e3d28',3.8,.84,-1.1,2.2,.62,.1);
 }else if(archetype==='courtroom'){
  // Courtroom: elevated judge bench, witness stand, counsel tables, wood paneling
  for(let px=-7;px<=7;px+=2.8)box('#634129',px,2.6,-4.12,2.4,3.8,.08,0,'back');
  // Judge's elevated bench
  box('#4a2e1b',0,.92,-3.1,4.2,1.68,1.25);
  box('#784d30',0,1.8,-3.1,4.4,.12,1.35);
  box('#c99e3c',0,1.92,-2.55,.45,.1,.22);
  // Witness stand (right)
  box('#593822',3.6,.68,-2.7,1.45,1.2,1.15);
  // Defense & prosecution tables
  for(const tx of [-3.2,3.2]){
   box('#6e462b',tx,.76,-.6,2.4,.12,1.0);
   for(const lx of [-1.0,1.0])box('#4a2e1b',tx+lx,.38,-.6,.12,.76,.82);
  }
 }else if(archetype==='subway'){
  // Subway train car interior: side benches, vertical handrails, doors, animated passing tunnel lights
  box('#8f9aa6',-6.2,2.2,-4.08,2.6,3.8,.12,0,'back');
  box('#8f9aa6',6.2,2.2,-4.08,2.6,3.8,.12,0,'back');
  for(const wx of [-2.4,2.4]){
   box('#141c26',wx,2.75,-4.08,3.6,1.65,.12,0,'back');
  }
  // Passing tunnel lights outside windows
  const passLight=new T.Mesh(new T.BoxGeometry(1.1,.28,.06),new T.MeshBasicMaterial({color:'#ffd46b'}));
  passLight.position.set(0,2.85,-4.01);backWall.add(passLight);
  animated.push(t=>{passLight.position.x=((t*18)%12)-6;});
  // Long passenger benches + vertical grab poles
  for(const bx of [-2.6,2.6]){
   box('#2d5c8a',bx,.54,-3.35,3.8,.16,.82);
   box('#244a70',bx,.98,-3.74,3.8,.84,.12);
  }
  for(const px of [-4.5,-.2,4.5])cyl('#d4dce3',px,2.95,-1.9,.045,5.6);
  cyl('#d4dce3',0,4.25,-2.5,.04,12);
 }else if(archetype==='library'){
  // Library: tall floor-to-ceiling bookshelves, colorful books, reading table + banker lamps
  const bookCols=['#b83b3b','#2f6b4f','#355c8a','#c99636','#7a436e'];
  for(const bx of [-5.2,0,5.2]){
   box('#593822',bx,2.4,-3.8,3.8,4.6,.55);
   for(let s=0;s<5;s++){
    box('#402716',bx,.5+s*.88,-3.58,3.6,.08,.56);
    for(let k=0;k<7;k++)box(bookCols[(s+k)%5],bx-1.5+k*.5,.78+s*.88,-3.56,.34,.48,.32);
   }
  }
  // Long reading table + green banker's lamps
  box('#6e462b',0,.78,-1.2,5.6,.12,1.25);
  for(const lx of [-2.4,2.4])box('#4a2e1b',lx,.39,-1.2,.14,.78,1.0);
  for(const gx of [-1.8,1.8]){
   cyl('#c9a236',gx,1.02,-1.2,.08,.36);
   box('#288a56',gx,1.26,-1.2,.42,.18,.26);
  }
 }else if(archetype==='cinema'){
  // Cinema hall: giant glowing screen with subtle movie flicker, stepped red velvet seats
  box('#141218',0,3.1,-4.1,12.2,4.2,.12,0,'back');
  const movieScreen=new T.Mesh(new T.PlaneGeometry(11.4,3.65),new T.MeshBasicMaterial({color:'#cce6ff'}));
  movieScreen.position.set(0,3.1,-4.02);backWall.add(movieScreen);
  animated.push(t=>{movieScreen.material.color.setHSL(.56+.05*Math.sin(t*1.3),.35,.72+.08*Math.sin(t*7.5));});
  // Front & back rows of red seats
  for(let row=0;row<2;row++){
   const rz=-1.6+row*1.8, ry=.48+row*.24;
   if(row>0)box('#241820',0,.14,rz,12,.28,1.4);
   for(const sx of [-3.2,-1.6,0,1.6,3.2]){
    box('#a82032',sx,ry,rz,1.15,.22,.78);
    box('#8c1828',sx,ry+.48,rz+.34,1.15,.92,.16);
   }
  }
 }else if(archetype==='club'){
  // Nightclub / Bar: DJ booth, neon dancefloor, animated laser/equalizer bars, VIP sofa
  const neonCols=['#ff2ec4','#2ee6ff','#9d4dff','#ffe03b'];
  for(let gx=-4;gx<=4;gx+=2)for(let gz=-1;gz<=1;gz+=2){
   box(neonCols[(Math.abs(gx)+Math.abs(gz))%4],gx,.16,gz,1.85,.04,1.85);
  }
  // DJ booth (center back)
  box('#1b162b',0,.68,-3.1,3.6,1.22,.92);
  box('#d936c8',0,1.32,-3.1,3.7,.08,.98);
  cyl('#2b303a',-.75,1.4,-3.1,.34,.08);cyl('#2b303a',.75,1.4,-3.1,.34,.08);
  // Equalizer neon bars on back wall (animated)
  for(let b=0;b<7;b++){
   const bar=new T.Mesh(new T.BoxGeometry(.42,1.6,.08),new T.MeshBasicMaterial({color:neonCols[b%4]}));
   bar.position.set(-3.6+b*1.2,2.8,-4.05);backWall.add(bar);
   animated.push(t=>{bar.scale.y=.35+.9*Math.abs(Math.sin(t*5.5+b*1.1));});
  }
  // VIP sofa (right) & bar (left)
  box('#6e1e58',4.8,.52,-2.2,2.6,.68,1.0);
  box('#541442',4.8,1.02,-2.65,2.6,.72,.22);
  box('#2c2542',-5.0,.62,-2.2,2.4,1.1,.85);
 }else if(archetype==='garage'){
  // Residential garage / marquesina: sectional door, tool cabinet, spare tires, storage shelves
  box('#c7cdd4',0,2.35,-4.08,8.4,4.4,.14,0,'back');
  for(let sy=.7;sy<=4.1;sy+=.85)box('#8b939c',0,sy,-3.99,8.4,.07,.06,0,'back');
  // Red tool cabinet + workbench (left)
  box('#c4352d',-5.2,.68,-2.8,1.8,1.22,.82);
  box('#30363d',-5.2,1.32,-2.8,1.9,.08,.88);
  // Storage rack (right) + spare tires
  box('#5c646e',5.2,1.65,-3.2,2.2,3.1,.7);
  for(let tIdx=0;tIdx<3;tIdx++)cyl('#1e2228',4.6,.22+tIdx*.34,-1.8,.42,.3);
 }else if(archetype==='kitchenWorld'){
  // Modular home kitchen: counters, cabinets, fridge, stove, island
  box('#6e4a32',-1.2,.62,-3.3,6.4,1.12,.95);
  box('#f5efe4',-1.2,1.22,-3.3,6.6,.1,1.05);
  box('#6e4a32',-1.2,3.1,-3.7,6.2,1.35,.52);
  box('#d6dde3',3.6,1.45,-3.2,1.55,2.7,1.05);
  box('#30363e',-3.0,.62,-3.25,1.25,1.12,.98);
  box('#6e4a32',0,.58,-1.1,2.8,1.02,.95);
  box('#f5efe4',0,1.12,-1.1,2.95,.1,1.05);
 }else if(archetype==='livingRoom'){
  // Modular living room: sofa, coffee table, TV console, rug, framed art
  box('#3b7a6c',0,.52,-2.6,4.2,.68,1.15);
  box('#2d6156',0,1.05,-3.08,4.2,.76,.24);
  box('#784c34',0,.34,-.95,1.9,.46,.9);
  box('#d9c298',0,.16,-1.1,5.2,.04,2.8);
  box('#252c36',-4.6,1.8,-3.7,2.4,1.35,.1);
  box('#8c5a38',-4.6,.56,-3.5,2.6,.86,.65);
  box('#b5854b',0,2.9,-4.1,3.4,1.8,.08,0,'back');
 }else if(archetype==='patio'){
  // Backyard patio: wooden fence, barbecue grill, picnic table, potted plants, tree
  for(let fx=-12;fx<=12;fx+=1.2)box('#9c6e44',fx,1.4,-4.4,1.05,2.6,.16);
  box('#7a5130',-2.4,.78,-2.1,2.4,.12,1.15);
  box('#7a5130',-2.4,.44,-1.25,2.4,.1,.42);
  box('#7a5130',-2.4,.44,-2.95,2.4,.1,.42);
  cyl('#2b3038',3.4,.85,-2.6,.48,.42);
  cyl('#525b66',3.4,.36,-2.6,.08,.65);
  cyl('#5e412c',6.5,2.2,-4.2,.32,4.4);
  sph('#3d8546',6.5,4.6,-4.2,2.1,1.6,1.9);
 }else if(archetype==='alley'){
  // Urban dark alley: brick walls, dumpster, trash cans, fire escape, flickering street lamp
  box('#593832',-5.8,3.6,-1.2,1.6,7.2,11);
  box('#4d3533',5.8,3.6,-1.2,1.6,7.2,11);
  box('#2e5c42',-3.6,.72,-2.8,1.8,1.25,1.1);
  cyl('#5e6770',3.4,.52,-2.4,.34,.86);
  cyl('#3a404a',3.8,3.2,-3.8,.1,6.2);
  const bulb=new T.Mesh(new T.SphereGeometry(.22,10,8),new T.MeshBasicMaterial({color:'#ffd97d'}));
  bulb.position.set(3.4,5.8,-3.5);root.add(bulb);
  animated.push(t=>{bulb.material.color.setHex(Math.sin(t*23)>.82?0x665022:0xffd97d);});
 }else if(archetype==='supermarket'){
  // Supermarket aisle: tall stocked shelves, checkout lane, bright ceiling strips
  const prodCols=['#e04f3e','#f2c94c','#3ca87a','#3d7ec9','#e6853c'];
  for(const sx of [-4.4,4.4]){
   box('#c8d0d8',sx,1.8,-3.1,4.8,3.3,.75);
   for(let r=0;r<4;r++){
    box('#8f99a3',sx,.55+r*.76,-2.72,4.7,.08,.76);
    for(let k=0;k<6;k++)box(prodCols[(r+k)%5],sx-1.9+k*.76,.82+r*.76,-2.65,.42,.42,.38);
   }
  }
  box('#2c6e8a',0,.62,-1.9,2.8,1.08,.95);
  box('#21262c',0,1.2,-1.9,2.2,.08,.58);
 }else if(archetype==='prison'){
  // Prison cell / block: iron bars, bunk bed, metal toilet, concrete bench
  for(let b=-6;b<=6;b+=.55)cyl('#38404a',b,2.7,-3.6,.045,5.2);
  box('#38404a',0,1.8,-3.6,12.8,.12,.12);
  box('#47505c',-4.2,.56,-2.2,2.6,.22,1.15);
  box('#d9dfe6',-4.2,.72,-2.2,2.45,.16,1.02);
  box('#47505c',-4.2,2.05,-2.2,2.6,.18,1.15);
  box('#99a3ad',4.2,.44,-2.8,.62,.62,.68);
 }else if(archetype==='hotel'){
  // Hotel lobby: marble reception desk, key rack, luggage cart, plush sofa
  box('#5e3d28',0,.66,-2.7,5.2,1.18,.95);
  box('#f5f2eb',0,1.28,-2.7,5.4,.1,1.05);
  box('#d4af37',0,2.7,-4.08,3.6,1.6,.1,0,'back');
  box('#8c2d3c',-5.2,.52,-1.8,2.6,.68,1.0);
  box('#73222f',-5.2,1.02,-2.25,2.6,.72,.22);
  box('#c9a236',4.6,.32,-2.1,1.4,.14,.85);
  for(const cx of [4.0,5.2])cyl('#c9a236',cx,1.2,-2.1,.04,1.8);
 }else if(archetype==='carInterior'){
  // Car interior: dashboard, steering wheel, windshield with scrolling road glow, 2 front seats
  box('#1e2229',0,.92,-2.8,6.4,1.1,1.1);
  box('#8cc2e8',0,2.6,-3.8,6.6,2.2,.1,0,'back');
  cyl('#14171c',-1.5,1.48,-2.25,.38,.09);
  for(const sx of [-1.6,1.6]){
   box('#3c4452',sx,.54,-.8,1.35,.22,1.1);
   box('#323945',sx,1.35,-1.28,1.35,1.45,.24);
  }
 }else if(archetype==='busInterior'){
  // Bus interior: central aisle, paired seats, overhead rails, large windows
  for(const wx of [-4.2,0,4.2])box('#8cc2e8',wx,2.85,-4.08,3.4,1.7,.1,0,'back');
  for(const sx of [-3.4,0,3.4]){
   box('#2b5e8c',sx,.52,-2.5,1.9,.22,.95);
   box('#224c73',sx,1.15,-2.92,1.9,1.1,.2);
  }
  cyl('#e0b338',0,4.15,-1.6,.04,13);
  for(const px of [-3.8,3.8])cyl('#e0b338',px,2.2,-1.6,.04,4.2);
 }else if(archetype==='airplane'){
  // Airplane cabin: curved-look fuselage walls, porthole windows, overhead bins, blue seats
  for(let wx=-5;wx<=5;wx+=2.5){
   sph('#8fd1ff',wx,2.6,-4.06,.48,.62,.08,'back');
  }
  box('#d4dce6',0,4.3,-3.6,14,.75,1.1,0,'back');
  for(const sx of [-3.2,0,3.2]){
   box('#28548a',sx,.52,-2.2,1.65,.22,.95);
   box('#1e4370',sx,1.22,-2.62,1.65,1.25,.2);
  }
 }else if(archetype==='ship'){
  // Ship deck: wooden planks, white railings, life preserver, animated ocean behind
  const sea=new T.Mesh(new T.BoxGeometry(90,.24,40),new T.MeshLambertMaterial({color:'#1d6f9c'}));
  sea.position.set(0,-.1,-24);root.add(sea);
  box('#e6edf2',0,1.2,-3.8,18,.16,.18);
  for(let rx=-8;rx<=8;rx+=2)cyl('#e6edf2',rx,.65,-3.8,.06,1.15);
  box('#d4dce3',-5.2,2.1,-2.8,3.8,3.8,2.2);
  sph('#e84d35',2.8,1.1,-3.68,.42,.42,.12);
  animated.push(t=>{sea.position.y=-.1+.08*Math.sin(t*1.8);});
 }else if(archetype==='cave'){
  // Cave / Cavern: rocky stalagmites, stalactites, glowing crystals
  for(let i=0;i<14;i++){
   const cx=-7+i*1.1, cz=-3.2-(i%3)*.6;
   cone('#574f4a',cx,.9+(i%3)*.4,cz,.75,1.8+(i%3)*.8);
   cone('#4a433f',cx,5.1-(i%2)*.4,cz,.65,1.6+(i%2)*.7);
  }
  for(const gx of [-3.8,3.8]){
   const cry=new T.Mesh(new T.OctahedronGeometry(.48),new T.MeshBasicMaterial({color:'#4cf2ff'}));
   cry.position.set(gx,1.1,-2.6);root.add(cry);
   animated.push(t=>{cry.rotation.y=t*.8+gx;});
  }
 }else if(archetype==='river'){
  // River bank: animated flowing water strip, boulders, wooden footbridge, pine trees
  const water=new T.Mesh(new T.BoxGeometry(90,.18,6.5),new T.MeshLambertMaterial({color:'#2d8cb8'}));
  water.position.set(0,.08,-6.2);root.add(water);
  const glint=new T.Mesh(new T.BoxGeometry(8,.04,.45),new T.MeshBasicMaterial({color:'#b8eeff'}));
  glint.position.set(0,.19,-5.2);root.add(glint);
  animated.push(t=>{glint.position.x=((t*6)%24)-12;});
  box('#8c5f3c',0,.34,-5.4,3.4,.14,7.2);
  for(const tx of [-9,-5.5,5.5,9]){
   cyl('#5e412c',tx,1.8,-10.5,.22,3.6);
   cone('#2f663c',tx,4.1,-10.5,1.5,3.2);
  }
 }else if(archetype==='desert'){
  // Desert dunes: golden sand mounds, saguaro cacti, sun-baked rocks
  for(let d=-24;d<=24;d+=8)sph('#d9aa5e',d,.4,-12-(Math.abs(d)%3)*4,6.5,2.4,5.5);
  for(const cx of [-6.4,-2.8,4.6,8.2]){
   cyl('#3f8245',cx,1.4,-3.6,.24,2.8);
   cyl('#3f8245',cx+.42,1.65,-3.6,.14,.85);
  }
 }else if(archetype==='hell'){
  // Hell / Underworld: obsidian pillars, glowing lava trench, animated flames & embers!
  const lava=new T.Mesh(new T.BoxGeometry(roomW,.08,1.8),new T.MeshBasicMaterial({color:'#ff591f'}));
  lava.position.set(0,.17,-3.6);root.add(lava);
  animated.push(t=>{lava.material.color.setHSL(.04+.015*Math.sin(t*3.2),.95,.52+.06*Math.sin(t*5));});
  for(const px of [-6.2,-2.2,2.2,6.2]){
   box('#241214',px,roomH/2,-3.8,.78,roomH,.78);
   const fl=new T.Mesh(new T.ConeGeometry(.32,.95,6),new T.MeshBasicMaterial({color:'#ff8c24'}));
   fl.position.set(px,2.35,-3.25);root.add(fl);
   animated.push(t=>{fl.scale.y=.78+.38*Math.sin(t*13+px);fl.scale.x=.88+.18*Math.cos(t*9+px);});
  }
 }else if(archetype==='heaven'){
  // Heaven: luminous golden gates, fluffy white clouds, marble columns
  for(const cx of [-6,-3,3,6]){
   cyl('#ffffff',cx,2.8,-4.2,.38,5.6);
   box('#f5d061',cx,5.6,-4.2,.95,.26,.95);
  }
  for(let i=0;i<10;i++)sph('#ffffff',-14+i*3.2,.25+(i%2)*.2,-6-(i%3)*3,2.4,.95,1.8);
 }else if(archetype==='dimension'){
  // Alternate dimension: neon grid floor, floating geometric monoliths & spinning portal ring
  for(let gx=-7;gx<=7;gx+=2)box('#6c38c9',gx,.16,0,.06,.02,13);
  for(const mx of [-4.6,4.6]){
   const mono=new T.Mesh(new T.OctahedronGeometry(.85),new T.MeshBasicMaterial({color:'#2ee6c5',wireframe:true}));
   mono.position.set(mx,2.4,-2.6);root.add(mono);
   animated.push(t=>{mono.rotation.y=t*1.1+mx;mono.position.y=2.4+.32*Math.sin(t*2+mx);});
  }
  const ring=new T.Mesh(new T.TorusGeometry(1.6,.12,10,28),new T.MeshBasicMaterial({color:'#ff47d1'}));
  ring.position.set(0,2.5,-3.6);root.add(ring);
  animated.push(t=>{ring.rotation.z=t*.9;});
 }

 // --- CUSTOM JSON DOORS & FURNITURE (V3) ---
 for(const d of spec.doors){
  const dx=+d.x||0, dz=+d.z||-4.05, dw=+d.w||1.15, dh=+d.h||2.35;
  const dcol=typeof d.color==='string'&&/^#[0-9a-f]{6}$/i.test(d.color)?d.color:'#6b4226';
  box('#2b211e',dx,dh/2+.12,dz,dw+.22,dh+.22,.22);
  if(d.state!=='open'){
   box(dcol,dx,dh/2+.12,dz+.06,dw,dh,.1);
  }else{
   box(dcol,dx-dw*.48,dh/2+.12,dz+dw*.48,.1,dh,dw);
  }
 }
 for(const f of spec.furniture){
  const fx=+f.x||0, fz=Number.isFinite(+f.z)?+f.z:-2.2, fry=+f.yaw||0;
  const fcol=typeof f.color==='string'&&/^#[0-9a-f]{6}$/i.test(f.color)?f.color:spec.accent;
  if(f.type==='bed'){box('#6b4428',fx,.42,fz,2.2,.44,1.6,fry);box(fcol,fx,.7,fz,2.1,.22,1.5,fry);}
  else if(f.type==='sofa'){box(fcol,fx,.46,fz,2.6,.56,1.0,fry);box(fcol,fx-.38*Math.sin(fry),.88,fz-.38*Math.cos(fry),2.6,.58,.22,fry);}
  else if(f.type==='table'||f.type==='desk'||f.type==='workbench'){box(fcol,fx,.76,fz,1.8,.1,.9,fry);box('#3b3f47',fx-.7,.38,fz,.1,.76,.75,fry);box('#3b3f47',fx+.7,.38,fz,.1,.76,.75,fry);}
  else if(f.type==='counter'){box(fcol,fx,.58,fz,2.4,1.05,.8,fry);box('#f2ece0',fx,1.12,fz,2.5,.08,.9,fry);}
  else if(f.type==='chair'||f.type==='stool'){box(fcol,fx,.48,fz,.56,.08,.56,fry);if(f.type==='chair')box(fcol,fx-.24*Math.sin(fry),.76,fz-.24*Math.cos(fry),.56,.54,.08,fry);}
  else if(f.type==='bench'){box(fcol,fx,.48,fz,1.5,.1,.52,fry);}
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
   const mat=k.endsWith('Lit')?new T.MeshBasicMaterial()
    :spec.material==='glossy'||spec.material==='metal'?new T.MeshPhongMaterial({shininess:spec.material==='metal'?90:55})
    :new T.MeshLambertMaterial();
   const mesh=new T.InstancedMesh(geo,mat,arr.length);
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
  update(t,power,camera,cue){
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
   const nf=computeNightFactor(power,cue);
   for(const fn of animated)fn(t,power,cue,nf);
  }
 };
}
