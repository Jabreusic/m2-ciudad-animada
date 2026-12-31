import {streets as exteriorSets,buildFrontage} from './exteriores.js';
// M2 World Builder: Universal procedural 3D set constructor driven purely by JSON.
// Supports 13 genre archetypes + fully custom JSON sets with instanced geometry.
import {buildArena} from './arenas.js';
import {diningSeats,diningTables} from './anchors.js';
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
 casaJabreuExt:{name:'Casa de Jabreu · Exterior',cat:'series',inside:false,floor:'#545b64',wall:'#e6dfd1',accent:'#1e3346',sky:'#75abd3'},
 estudioJabreuInt:{name:'Estudio Casero de Jabreu',cat:'series',inside:true,floor:'#6d4c34',wall:'#252b36',accent:'#e08c34',sky:'#1a2230'},
 parqueCancha:{name:'Parque y Cancha del Barrio',cat:'series',inside:false,floor:'#4d824b',wall:'#3e6e48',accent:'#d97538',sky:'#74b4de'},
 paseoBarrio:{name:'Avenida del Barrio · Desplazamiento',cat:'series',inside:false,floor:'#444b54',wall:'#d9cbb8',accent:'#e5a93c',sky:'#76afd6'},
 carroConchoInt:{name:'Interior de Carro Concho (Chofer + 2 alante + 4 atrás)',cat:'series',inside:true,floor:'#262b33',wall:'#2f3540',accent:'#e8b838',sky:'#6d94bd'},
 guaguaInt:{name:'Interior de Guagua Pública / Voladora RD',cat:'series',inside:true,floor:'#3b424c',wall:'#cfd6de',accent:'#e09a2b',sky:'#7198c2'},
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
 if(exteriorSets[archetype])buildFrontage(archetype,config.objects,{box,cyl,sph,nightLamp,dayNightPane,signboard});
 if(archetype==='casaCrisExt'){
  // Casa de Cris · Exterior: ordenada, tonos salvia y crema, macetas simétricas, farol nocturno
  box('#c7c2b6',0,.15,-2.5,24,.08,3.8); // acera limpia
  box('#d9d4c8',0,.18,-3.1,4.6,.12,2.0); // escalón/porche
  for(let lx=-18;lx<=18;lx+=4.2)box('#f2d06b',lx,.15,2.4,2.0,.03,.15); // línea de calle
  // Fachada principal (salvia/crema impecable)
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
  box('#2b6760',-.4,.5,-3.04,3.8,.64,1.12);
  box('#23544e',-.4,1.02,-3.5,3.8,.74,.24);
  for(const cx of [-1.5,-.4,.7])box('#4b8c82',cx,.84,-2.97,1.16,.14,.92);
  for(const ax of [-2.2,1.4])box('#23544e',ax,.74,-3.04,.28,.64,1.12);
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
  cyl('#2b3640',-2.46,1.15,-3.7,.05,2.0);
  cone('#f5e6c8',-2.46,2.25,-3.7,.34,.42);
  nightLamp(-2.46,2.1,-3.7,{color:'#ffd996',intensity:6,distance:11,radius:.13,alwaysOnInside:true});
  signboard(4.6,4.16,-4.08,2.4,.48,{bg:'#173456',border:'#eee6cd',title:'BÉISBOL · SANTO DOMINGO',parent:backWall});
  nightLamp(3.5,4.6,-1.6,{color:'#dbf2ff',intensity:5.5,distance:12,radius:.18,alwaysOnInside:true,parent:roof});
 }else if(archetype==='casaCiwaExt'){
  // Casa de Ciwa · Exterior: cálida pero descuidada, buzón lleno de cuentas, farol parpadeante
  box('#bdb6aa',0,.15,-2.5,24,.08,3.8);
  box('#a89b8a',0,.18,-3.1,4.4,.12,2.0);
  for(let lx=-18;lx<=18;lx+=4.2)box('#e0bd5a',lx,.15,2.4,1.9,.03,.14);
  // Fachada terracota/ocre desgastada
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
  // Persianas de aluminio entreabiertas y calendario del colmado.
  for(let i=0;i<6;i++)box('#eee2c6',-1.2,2.06+i*.29,-3.99,2.68,.065,.13,0,'back');
  signboard(-3.56,2.53,-4.08,1.24,1.36,{bg:'#195e64',border:'#e8b753',title:'COLMADO',subtitle:'LA QUISQUEYANA',parent:backWall});
  // Bombilla colgante + lámpara de mesa
  cyl('#2b3038',0,5.2,-1.6,.02,1.5,'roof');
  nightLamp(0,4.45,-1.6,{color:'#ffd180',intensity:6.5,distance:13,radius:.16,alwaysOnInside:true,flicker:true,parent:roof});
  cyl('#343736',3.35,.83,-2.3,.14,.06);
  cyl('#b88a47',3.35,1.01,-2.3,.025,.32);
  cone('#e59540',3.35,1.32,-2.3,.22,.27);
  nightLamp(3.35,1.15,-2.3,{color:'#ffbb63',intensity:3.3,distance:5,radius:.09,alwaysOnInside:true});
 }else if(archetype==='casaJabreuExt'){
  // Casa de Jabreu · Exterior: casa moderna de barrio dominicano con identidad de estudio casero
  box('#c5bfb2',0,.15,-2.5,26,.08,3.8); // acera continua
  box('#d7d0c3',0,.18,-3.1,4.7,.12,2.05); // escalón/porche amplio
  for(let lx=-20;lx<=20;lx+=4.2)box('#f2d06b',lx,.15,2.4,2.0,.03,.15); // líneas viales
  // Cornisa arquitectónica slate-navy + detalle de madera cedro
  box('#1e3346',0,5.42,-5.2,13.2,.28,3.85);
  box('#b06b3b',0,5.16,-3.38,12.8,.12,.14);
  // Marquesina moderna con cielo raso de madera cálida y columnas de acero oscuro
  box('#23384b',0,3.34,-3.22,4.45,.18,1.28);
  box('#b87340',0,3.22,-3.22,4.28,.06,1.16);
  for(const px of [-1.92,1.92]){
   box('#243442',px,1.74,-2.72,.14,3.12,.14);
   box('#b87340',px,.44,-2.72,.22,.52,.22);
  }
  // Panel decorativo de listones de madera cedro junto a la entrada
  for(let i=0;i<5;i++)box('#a86234',-1.48+i*.11,2.15,-3.53,.055,2.05,.07);
  // Ventana izquierda (sala): cálida al anochecer
  box('#1e3346',-3.55,2.45,-3.6,2.15,1.88,.14);
  box('#e8e1d3',-3.55,1.48,-3.49,2.34,.12,.26);
  dayNightPane(-3.55,2.45,-3.51,1.88,1.62,'#7cb6d4','#ffd484');
  // Ventana derecha (cuarto del estudio): persiana acústica + brillo violeta/ámbar nocturno
  box('#1e3346',3.55,2.45,-3.6,2.15,1.88,.14);
  box('#e8e1d3',3.55,1.48,-3.49,2.34,.12,.26);
  dayNightPane(3.55,2.45,-3.51,1.88,1.62,'#5d8099','#9a5ce8');
  for(let i=0;i<4;i++)box('#b87340',3.55,2.92-i*.15,-3.44,1.82,.06,.04);
  // Indicador exterior "ON AIR" sobre la ventana del estudio
  const extOnAir=new T.Mesh(new T.BoxGeometry(.64,.14,.06),new T.MeshBasicMaterial({color:'#4c2026'}));
  extOnAir.position.set(3.55,3.52,-3.48);root.add(extOnAir);
  animated.push((t,power,cue,nf)=>{
   const pulse=.75+.25*Math.sin(t*3.2);
   extOnAir.material.color.setHex(power>.08&&nf>.3?0xff3b52:0x662830);
   extOnAir.scale.x=power>.08&&nf>.3?.96+.05*pulse:1;
  });
  // Intercomunicador / timbre moderno del estudio (x=2.45, z=-2.1)
  cyl('#263542',2.45,.66,-2.1,.065,1.16);
  box('#1f2c38',2.45,1.12,-2.1,.28,.38,.18);
  box('#d5dde5',2.45,1.15,-2.0,.18,.24,.04);
  const bellLed=new T.Mesh(new T.SphereGeometry(.032,8,6),new T.MeshBasicMaterial({color:'#45e695'}));
  bellLed.position.set(2.45,1.06,-1.96);root.add(bellLed);
  animated.push(t=>{bellLed.material.color.setHex(Math.sin(t*2.6)>0?0x45e695:0xf5b841);});
  // Verja lateral baja + arbustos tropicales + casas vecinas coloridas y palmas al fondo
  for(const side of [-1,1]){
   box('#d8d0c2',side*6.15,.52,-3.45,.86,.78,.24);
   for(let r=0;r<4;r++)box('#253542',side*(5.76+r*.24),1.26,-3.45,.045,.72,.045);
   box('#253542',side*6.15,1.62,-3.45,.92,.06,.06);
   sph('#2f7849',side*6.25,.85,-3.05,.52,.42,.38);
   sph('#f26a4b',side*6.28,1.06,-2.88,.14,.12,.14);
  }
  box('#d89d7c',-10.4,2.55,-6.1,6.8,4.9,3.6);
  box('#78a6a0',10.4,2.75,-6.1,6.8,5.3,3.6);
  for(const px of [-14.2,14.2]){
   cyl('#7d5a3c',px,3.1,-9.2,.18,6.2);
   for(let f=0;f<5;f++){const a=f*1.25;box('#3a7d48',px+Math.cos(a)*1.2,6.2,-9.2+Math.sin(a)*1.1,2.2,.16,.58,a);}
  }
  // Letrero luminoso del estudio y faroles cálidos en ambos extremos
  signboard(0,3.82,-3.52,3.45,.66,{bg:'#192b3b',border:'#f2b94b',title:'CASA DE JABREU',subtitle:'ESTUDIO M2 · #7',nightGlow:true});
  nightLamp(-1.2,2.62,-3.44,{color:'#ffd996',intensity:5.8,distance:10,radius:.13});
  nightLamp(1.2,2.62,-3.44,{color:'#ffd996',intensity:5.8,distance:10,radius:.13});
  for(const lx of [-5.75,5.75]){
   const dir=lx<0?1:-1;
   cyl('#2d3944',lx,2.28,-1.18,.095,4.45);
   box('#2d3944',lx+dir*.38,4.48,-1.18,.82,.11,.13);
   cone('#24303a',lx+dir*.72,4.58,-1.18,.24,.16);
   nightLamp(lx+dir*.72,4.34,-1.18,{color:'#ffd685',intensity:9.5,distance:18,radius:.2});
  }
 }else if(archetype==='estudioJabreuInt'){
  // Estudio Casero de Jabreu: paneles acústicos, escritorio DAW doble monitor, cabina vocal con cristal y sofá del coro
  // Alfombra de estudio cálida con borde ámbar
  box('#243042',-.6,.15,-1.35,7.4,.03,3.5);
  box('#d98b38',-.6,.155,-1.35,6.8,.025,2.95);
  box('#28364a',-.6,.16,-1.35,6.5,.025,2.65);
  // Tratamiento acústico en pared trasera (espuma geométrica + difusor de listones de madera)
  for(let r=0;r<3;r++)for(let c=-7;c<=7;c++){
   if(Math.abs(c)<=2&&r===1)continue; // espacio del difusor central
   const col=(Math.abs(c)+r)%2?'#1b2029':'#2d3544';
   box(col,c*.95,1.55+r*.82,-4.12,.76,.64,.1,0,'back');
  }
  // Difusor QRD de madera cedro detrás del escritorio del productor
  box('#6e4628',-.35,2.42,-4.12,3.4,1.35,.1,0,'back');
  for(let i=-8;i<=8;i++){
   const dep=.07+((Math.abs(i*3+2)%4)*.032);
   box(i%2?'#b5723c':'#8f542a',-.35+i*.19,2.42,-4.06+dep*.3,.15,1.22,dep,0,'back');
  }
  // Trampas de graves en las esquinas
  for(const bx of [-8.35,8.35])box('#1a1f28',bx,2.85,-3.92,.72,5.3,.72,.78,'back');
  // Discos de oro / platino enmarcados sobre el sofá del coro (discos circulares mirando al frente)
  for(const rx of [-5.0,-3.9,-2.8]){
   box('#181d24',rx,2.95,-4.08,.76,.88,.08,0,'back');
   box('#e8e4da',rx,2.95,-4.03,.64,.76,.04,0,'back');
   const disc=new T.Mesh(new T.CylinderGeometry(.24,.24,.025,20),new T.MeshLambertMaterial({color:rx===-3.9?'#dce4ec':'#f2c549'}));
   disc.rotation.x=Math.PI/2;disc.position.set(rx,3.03,-4.0);backWall.add(disc);
   const lbl=new T.Mesh(new T.CylinderGeometry(.075,.075,.03,14),new T.MeshLambertMaterial({color:'#1f2630'}));
   lbl.rotation.x=Math.PI/2;lbl.position.set(rx,3.03,-3.995);backWall.add(lbl);
   box('#1f2630',rx,2.68,-4.0,.42,.08,.02,0,'back'); // placa grabada
  }
  // Paneles acústicos + apliques cálidos en paredes laterales para dar riqueza en planos abiertos
  for(const side of [-1,1]){
   const tgt=side<0?'left':'right', wx=side*8.62;
   for(let k=0;k<3;k++)box(k%2?'#1b2029':'#2e3746',wx,2.25,-2.6+k*2.1,.1,1.35,1.45,0,tgt);
   box('#b5723c',wx,1.35,-.5,.08,.12,6.2,0,tgt);
  }
  // Planta decorativa + teclado auxiliar en esquinas laterales del estudio
  cyl('#9e5736',-6.9,.42,-1.1,.26,.54);
  sph('#347a4c',-6.9,.95,-1.1,.42,.52,.42);
  box('#242b34',6.7,.56,-1.1,1.35,.82,.56); // mueble de vinilos/equipos derecha
  for(let v=0;v<6;v++)box(['#c94c38','#f2b94b','#3b7ea8','#4c9665','#9e4cb8','#e8e4da'][v],6.2+v*.18,1.1,-1.1,.12,.3,.36);
  // Letrero principal del estudio
  signboard(-.35,3.82,-4.08,3.6,.58,{bg:'#16202e',border:'#f2a93b',title:'ESTUDIO JABREU · M2',subtitle:'BEATS & VOCES',nightGlow:true,parent:backWall});
  // Tira LED RGB reactiva en techo/pared trasera y borde del escritorio
  const ledStripTop=new T.Mesh(new T.BoxGeometry(14.8,.09,.08),new T.MeshBasicMaterial({color:'#ffaa44'}));
  ledStripTop.position.set(0,4.52,-4.06);backWall.add(ledStripTop);
  const ledStripDesk=new T.Mesh(new T.BoxGeometry(2.9,.07,.07),new T.MeshBasicMaterial({color:'#38e8ff'}));
  ledStripDesk.position.set(-.35,.92,-3.84);root.add(ledStripDesk);
  const neonWash=new T.PointLight('#9e52ff',0,14,1.5);
  neonWash.position.set(-.35,3.6,-1.8);root.add(neonWash);
  animated.push((t,power,cue,nf)=>{
   const neon=cue?.light==='neon'||cue?.light==='night'||nf>.55;
   const hasPower=power>.08;
   if(!hasPower){
    ledStripTop.material.color.setHex(0x222832);
    ledStripDesk.material.color.setHex(0x222832);
    neonWash.intensity=0;
    return;
   }
   const hue=.54+.18*Math.sin(t*.7);
   if(neon){
    ledStripTop.material.color.setHSL(hue,.9,.62);
    ledStripDesk.material.color.setHSL((hue+.35)%1,.95,.6);
    neonWash.color.setHSL(hue,.85,.55);
    neonWash.intensity=6.2;
   }else{
    ledStripTop.material.color.setHex(0xf5b856);
    ledStripDesk.material.color.setHex(0x47d4f2);
    neonWash.intensity=1.6;
   }
  });
  // --- SOFÁ DEL CORO (izquierda, x=-4.05, z=-2.95) ---
  box('#2b4056',-4.05,.5,-2.95,2.65,.62,1.08);
  box('#213244',-4.05,.98,-3.4,2.65,.72,.24);
  for(const cx of [-4.65,-3.45])box('#3d5a78',cx,.83,-2.88,1.12,.14,.86);
  for(const ax of [-5.28,-2.82])box('#213244',ax,.72,-2.95,.24,.62,1.08);
  box('#e8993c',-4.88,.95,-3.12,.42,.38,.18,.18); // cojín mostaza
  box('#c94d4d',-3.2,.95,-3.12,.42,.38,.18,-.22); // cojín rojo
  // Mesa baja del coro (x=-4.05, z=-1.35, top y=.50)
  box('#8a5834',-4.05,.46,-1.35,1.45,.08,.76);
  for(const lx of [-4.62,-3.48])for(const lz of [-1.62,-1.08])box('#242b34',lx,.23,lz,.06,.46,.06);
  // --- ESCRITORIO DEL PRODUCTOR + DAW + MONITORES + MIDI (centro, x=-0.35, z=-3.35) ---
  box('#593924',-.35,.78,-3.35,2.95,.09,1.08); // tablero principal
  box('#402819',-.35,.96,-3.62,2.85,.1,.44); // puente elevado para monitores
  for(const lx of [-1.68,.98])for(const lz of [-3.78,-2.94])box('#202630',lx,.39,lz,.08,.78,.08);
  box('#1a1f27',-1.42,.42,-3.45,.46,.62,.58); // subwoofer / torre PC bajo escritorio
  // Monitores de referencia de estudio con cono amarillo mirando al frente (izq/der del puente)
  for(const mx of [-1.52,.82]){
   box('#1d222b',mx,1.24,-3.62,.36,.46,.34,mx<0?.16:-.16);
   sph('#f2c83d',mx,1.17,-3.44,.11,.11,.025);
   sph('#14171e',mx,1.17,-3.415,.045,.045,.02);
   sph('#d9e0e8',mx,1.36,-3.44,.055,.055,.02);
  }
  // Doble pantalla DAW con barras de ecualizador y waveform animadas
  for(const sx of [-.86,.16]){
   box('#171b22',sx,1.39,-3.56,.92,.56,.06);
   box('#1f2633',sx,1.08,-3.62,.12,.16,.12);
   const scr=new T.Mesh(new T.PlaneGeometry(.82,.46),new T.MeshBasicMaterial({color:'#16283d'}));
   scr.position.set(sx,1.39,-3.52);root.add(scr);
   for(let b=0;b<6;b++){
    const barCol=b>4?'#ff5252':b>2?'#f5c542':'#3be8b0';
    const bar=new T.Mesh(new T.BoxGeometry(.09,.28,.02),new T.MeshBasicMaterial({color:barCol}));
    bar.position.set(sx-.3+b*.12,1.36,-3.505);root.add(bar);
    animated.push((t,power)=>{
     const amp=power>.08?(.25+.75*Math.abs(Math.sin(t*6.4+b*1.15+sx*2))):0.05;
     bar.scale.y=amp;
     bar.position.y=1.24+amp*.14;
    });
   }
  }
  // Teclado MIDI + interfaz de audio sobre la mesa
  box('#1b2029',-.55,.85,-3.08,1.15,.07,.32);
  for(let k=0;k<10;k++)box('#f4f5f7',-1.02+k*.104,.89,-3.04,.088,.025,.24);
  for(let k=0;k<7;k++)if(k!==2&&k!==6)box('#14171d',-.97+k*.104,.905,-3.1,.052,.03,.14);
  box('#b83232',.48,.86,-3.15,.42,.08,.26); // interfaz de audio roja
  for(let k=0;k<3;k++)cyl('#e0e6ec',.36+k*.12,.87,-3.01,.025,.03);
  // Silla giratoria del productor (frente al escritorio, x=-0.35, z=-2.22)
  cyl('#232933',-.35,.22,-2.22,.05,.44);
  for(let a=0;a<5;a++){const r=a*1.256;box('#232933',-.35+Math.cos(r)*.18,.08,-2.22+Math.sin(r)*.18,.34,.04,.05,r);}
  box('#2b3340',-.35,.48,-2.22,.56,.1,.52);
  box('#2b3340',-.35,.86,-1.98,.54,.68,.1);
  // --- RINCÓN DE GUITARRA Y AMPLIFICADOR (x=1.75, z=-3.55) ---
  box('#1c2026',1.75,.42,-3.65,.68,.56,.44); // ampli combo
  box('#323a46',1.75,.44,-3.42,.56,.42,.04);
  cyl('#c77b38',1.75,.72,-3.22,.22,.1); // guitarra acústica en soporte
  sph('#d48942',1.75,.95,-3.22,.22,.32,.07);
  box('#52321e',1.75,1.42,-3.22,.08,.65,.05);
  box('#1c2026',1.75,.95,-3.16,.08,.08,.02);
  // --- CABINA VOCAL CON CRISTAL (derecha, x=3.95, z=-3.10) ---
  // Marco, piso flotante y paredes acústicas internas de la cabina
  box('#38271d',3.95,.19,-3.1,2.45,.12,2.0); // piso elevado de cabina
  box('#222730',5.12,1.72,-3.1,.14,3.16,2.0); // pared derecha cabina
  box('#222730',3.95,1.72,-4.05,2.45,3.16,.14); // fondo cabina
  box('#222730',2.78,1.72,-3.1,.14,3.16,2.0); // pared divisoria con ventana
  box('#2b313c',3.95,3.34,-3.1,2.52,.16,2.08); // techo de cabina
  for(let r=0;r<3;r++)for(let c=0;c<3;c++){
   box((r+c)%2?'#181d25':'#2f3746',3.25+c*.7,1.25+r*.62,-3.95,.58,.48,.07);
  }
  // Cristal frontal transparente de la cabina vocal + puerta abierta a la izquierda para acceso limpio
  box('#5c3c26',4.36,.58,-2.12,1.52,.92,.12);
  box('#5c3c26',4.36,2.85,-2.12,1.52,.12,.14);
  box('#5c3c26',3.62,1.72,-2.12,.12,3.16,.14);
  const boothGlass=new T.Mesh(new T.PlaneGeometry(1.42,1.76),new T.MeshBasicMaterial({color:'#7ec4e8',transparent:true,opacity:.22,side:T.DoubleSide}));
  boothGlass.position.set(4.36,1.94,-2.12);root.add(boothGlass);
  // Micrófono de condensador en brazo + filtro antipop dentro de la cabina
  cyl('#232933',4.28,.24,-3.42,.2,.05);
  cyl('#aeb8c2',4.28,.95,-3.42,.025,1.42);
  cyl('#2d333d',4.28,1.68,-3.38,.055,.18);
  cyl('#d4af37',4.28,1.76,-3.38,.05,.08); // cápsula dorada
  sph('#14171c',4.22,1.68,-3.24,.095,.095,.018); // filtro antipop circular mirando al cantante
  // Letrero luminoso "ON AIR · GRABANDO" sobre la cabina
  signboard(3.95,3.62,-2.06,1.88,.4,{bg:'#5c151d',border:'#ff6b78',title:'ON AIR · GRABANDO',nightGlow:true});
  nightLamp(3.95,3.12,-3.05,{color:'#ffe0a8',intensity:5.2,distance:7,radius:.13,alwaysOnInside:true});
  // Lámpara principal de techo del estudio
  nightLamp(-.5,4.9,-1.5,{color:'#ffe4ba',intensity:6.0,distance:15,radius:.18,alwaysOnInside:true,parent:roof});
 }else if(archetype==='parqueCancha'){
  // Parque y Cancha del Barrio: paseo peatonal amplio, media cancha de baloncesto, glorieta, bancas y faroles
  // Paseo peatonal pavimentado al frente para desplazamientos y caminatas largas (x=-18..18, z=-0.9..2.9)
  box('#c8c2b5',0,.155,.9,38,.06,4.0);
  box('#9e998c',0,.17,-1.12,38,.09,.16);
  box('#9e998c',0,.17,2.92,38,.09,.16);
  for(let j=-16;j<=16;j+=2)box('#aaa497',j,.188,.9,.04,.008,3.9);
  for(let fx=-12;fx<=12;fx+=4.0){
   sph(fx%8===0?'#3a7d48':'#2f6b3f',fx,.46,3.45,.62,.36,.52);
   sph('#f2c44d',fx+.12,.68,3.45,.14,.1,.14);
  }
  // Media cancha de baloncesto pintada (derecha-fondo, x=5.0, z=-4.4)
  box('#56616c',5.0,.155,-4.4,9.8,.05,6.4); // losa de asfalto
  box('#c96a38',5.0,.182,-4.4,8.8,.012,5.6); // superficie terracota
  box('#2b6b84',7.35,.186,-4.4,3.4,.012,2.4); // llave azul-petróleo
  // Líneas blancas de cancha
  box('#f5f3ec',5.0,.19,-1.65,8.8,.01,.08);
  box('#f5f3ec',5.0,.19,-7.15,8.8,.01,.08);
  box('#f5f3ec',.65,.19,-4.4,.08,.01,5.55);
  box('#f5f3ec',9.35,.19,-4.4,.08,.01,5.55);
  box('#f5f3ec',5.65,.19,-4.4,.08,.01,2.45);
  box('#f5f3ec',7.35,.19,-3.2,3.45,.01,.07);
  box('#f5f3ec',7.35,.19,-5.6,3.45,.01,.07);
  // Poste, tablero, aro naranja y malla de baloncesto (x=8.75, z=-4.4)
  cyl('#303842',8.95,1.85,-4.4,.11,3.55);
  box('#303842',8.52,3.48,-4.4,.88,.12,.12);
  box('#f2f6f9',8.08,3.62,-4.4,.09,1.12,1.62); // tablero
  box('#d94136',8.02,3.52,-4.4,.02,.42,.56); // recuadro rojo
  box('#f2f6f9',8.01,3.52,-4.4,.025,.32,.46);
  const rim=new T.Mesh(new T.TorusGeometry(.26,.028,8,18),new T.MeshLambertMaterial({color:'#e85d24'}));
  rim.rotation.x=Math.PI/2;rim.position.set(7.76,3.26,-4.4);root.add(rim);
  const net=new T.Mesh(new T.CylinderGeometry(.24,.15,.44,10,1,true),new T.MeshBasicMaterial({color:'#f2efe6',wireframe:true}));
  net.position.set(7.76,3.02,-4.4);root.add(net);
  // Glorieta / gazebo del parque (izquierda-fondo, x=-5.6, z=-4.6)
  cyl('#b8b0a2',-5.6,.3,-4.6,2.35,.32);
  for(const gx of [-1.45,1.45])for(const gz of [-1.45,1.45])cyl('#f0eadc',-5.6+gx,1.65,-4.6+gz,.09,2.45);
  for(const s of [-1,1]){
   box('#e8e0cf',-5.6,.98,-4.6+s*1.45,2.9,.08,.08);
   box('#e8e0cf',-5.6+s*1.45,.98,-4.6,.08,.08,2.9);
  }
  cone('#2b634b',-5.6,3.55,-4.6,2.75,1.45);
  nightLamp(-5.6,2.72,-4.6,{color:'#ffd996',intensity:6.5,distance:11,radius:.15});
  // Tres bancas de parque con anclajes físicos
  for(const bx of [-5.2,-.6,5.4]){
   const bz=bx>4?-1.18:-1.65;
   for(const dx of [-.68,.68]){
    box('#2d373d',bx+dx,.42,bz,.08,.48,.48);
    box('#2d373d',bx+dx,.84,bz-.22,.07,.54,.07);
   }
   for(let j=0;j<3;j++){
    box('#8f5934',bx,.62,bz-.16+j*.16,1.68,.06,.14);
    box('#386e4d',bx,.82+j*.13,bz-.21,1.68,.1,.06);
   }
  }
  // Cartel de madera del parque + zafacón verde
  for(const px of [-2.9,-1.7])cyl('#593b24',px,.9,-2.9,.06,1.65);
  signboard(-2.3,1.52,-2.84,1.55,.58,{bg:'#23523b',border:'#e6c786',title:'PARQUE · C. 1ª',subtitle:'CANCHA DEL BARRIO'});
  cyl('#2d6b47',1.45,.52,-1.62,.24,.78);
  cyl('#1e262b',1.45,.92,-1.62,.26,.08);
  // Verja perimetral trasera, setos y árboles tropicales frondosos
  for(let fx=-16;fx<=16;fx+=2.4){
   box('#2c3a37',fx,1.15,-8.1,.1,2.0,.1);
   box('#334742',fx+1.2,1.6,-8.1,2.4,.07,.07);
   box('#334742',fx+1.2,.65,-8.1,2.4,.07,.07);
  }
  for(let hx=-15;hx<=15;hx+=3.2)sph(hx%2?'#326e41':'#3f824a',hx,.65,-7.6,1.35,.65,.75);
  for(const [tx,tz,h] of [[-12.5,-6.2,4.4],[-9.4,-9.2,5.2],[-1.5,-9.6,5.4],[3.2,-9.5,4.8],[12.4,-6.8,5.0]]){
   cyl('#69472e',tx,h*.45,tz,.24,h*.9);
   sph('#2f7343',tx,h+.5,tz,1.95,1.55,1.85);
   sph('#458c4d',tx+.55,h+.95,tz+.3,1.35,1.15,1.3);
  }
  // Faroles del paseo peatonal + reflector nocturno de cancha
  for(const lx of [-8.5,-2.6,2.8]){
   cyl('#2d3740',lx,2.5,-1.55,.09,4.85);
   box('#2d3740',lx,4.9,-1.55,.32,.14,.32);
   nightLamp(lx,4.98,-1.55,{color:'#ffd98f',intensity:8.5,distance:16,radius:.22});
  }
  cyl('#3a4450',9.4,3.4,-6.9,.12,6.6);
  box('#3a4450',9.0,6.6,-6.9,1.2,.24,.32);
  nightLamp(8.6,6.35,-6.5,{color:'#eef5ff',intensity:13,distance:24,radius:.26});
 }else if(archetype==='paseoBarrio'){
  // Avenida del Barrio · Zona de Desplazamiento continuo (23m transitables con acera, negocios, parada y cruce)
  // Acera continua con juntas de concreto y contén amarillo/gris
  box('#cbc5b8',0,.17,-2.2,52,.1,3.9);
  for(let i=-22;i<=22;i++){
   box('#a8a296',i*1.15,.222,-2.2,.025,.006,3.85);
   box(i%4===0?'#dba848':'#a6a194',i*1.15,.195,-.25,1.13,.06,.14);
  }
  // Doble línea amarilla vial + carriles + paso peatonal cebra (x=-1.2..1.2)
  box('#e6b942',0,.15,2.55,52,.02,.12);
  box('#e6b942',0,.15,2.78,52,.02,.12);
  for(let x=-22;x<=22;x+=4.2)box('#edf0f2',x,.15,1.25,1.8,.02,.1);
  for(let z=.3;z<=4.6;z+=.65)box('#f2f0e8',0,.152,z,2.35,.018,.34);
  // Alcantarillas
  for(const sx of [-7.5,7.5])box('#303840',sx,.155,.08,1.1,.02,.42);
  // Frente continuo de edificios dominicanos variados (x=-19..19, z=-6.2)
  const bldgs=[
   {x:-16.2,w:6.4,h:5.6,wall:'#d9865b',trim:'#9c3c2f',awn:'#b83a32',sign:'COLMADO',sub:'LA ESQUINA'},
   {x:-9.5,w:6.2,h:6.4,wall:'#e5c49b',trim:'#2e6b64',awn:'#2e6b64',sign:'',sub:''},
   {x:-2.8,w:6.4,h:5.8,wall:'#88aeb5',trim:'#2b4a5e',awn:'#d98a38',sign:'CAFÉ M2',sub:'JUGOS & PAN'},
   {x:4.0,w:6.4,h:6.6,wall:'#e8d6be',trim:'#a64348',awn:'#9c2f34',sign:'',sub:''},
   {x:10.7,w:6.2,h:5.5,wall:'#b8ccb8',trim:'#2d6356',awn:'#2d6356',sign:'PANADERÍA',sub:'CALIENTE'},
   {x:17.2,w:6.4,h:6.1,wall:'#d4a26a',trim:'#593b29',awn:'#3b5978',sign:'',sub:''}
  ];
  for(const b of bldgs){
   box(b.wall,b.x,b.h/2+.15,-6.2,b.w,b.h,4.0);
   box(b.trim,b.x,.72,-4.16,b.w,1.12,.1);
   box('#f4eee2',b.x,b.h+.18,-6.15,b.w+.22,.22,4.2);
   // Toldo comercial y puerta
   box(b.awn,b.x,2.95,-3.8,b.w-.8,.22,.92,.0);
   box('#4d3324',b.x-.1,1.25,-4.18,1.15,2.15,.08);
   // Ventanas de planta alta y vitrina reactivas día/noche
   for(const wx of [-1.75,1.75]){
    box(b.trim,b.x+wx,1.95,-4.17,1.45,1.25,.08);
    dayNightPane(b.x+wx,1.95,-4.11,1.28,1.08,'#78a9c4','#ffd27d');
    if(b.h>5.7){
     box(b.trim,b.x+wx,4.35,-4.17,1.38,1.28,.08);
     dayNightPane(b.x+wx,4.35,-4.11,1.2,1.1,'#7ba8c2','#ffca70');
     box('#323c46',b.x+wx,3.72,-3.96,1.58,.08,.36);
    }
   }
   if(b.sign)signboard(b.x,3.55,-4.12,2.6,.56,{bg:b.trim,border:'#f5d484',title:b.sign,subtitle:b.sub,nightGlow:true});
  }
  // Parada de guaguas (x=-5.8, z=-2.65)
  box('#2d3c4a',-5.8,2.68,-2.55,3.2,.14,1.35);
  for(const px of [-7.25,-4.35])cyl('#2d3c4a',px,1.42,-3.05,.07,2.45);
  const stopGlass=new T.Mesh(new T.PlaneGeometry(2.75,1.95),new T.MeshBasicMaterial({color:'#8cc4de',transparent:true,opacity:.26,side:T.DoubleSide}));
  stopGlass.position.set(-5.8,1.55,-3.05);root.add(stopGlass);
  signboard(-5.8,2.98,-1.86,2.1,.38,{bg:'#1e4266',border:'#f2c94c',title:'PARADA · RUTA M2',nightGlow:true});
  nightLamp(-5.8,2.52,-2.45,{color:'#eef7ff',intensity:5.5,distance:8,radius:.13});
  // Bancas de parada y acera (x=-5.8, -1.8, 6.2)
  for(const [bx,bz] of [[-5.8,-2.65],[-1.8,-2.72],[6.2,-2.72]]){
   for(const dx of [-.65,.65])box('#2c353d',bx+dx,.44,bz,.08,.48,.46);
   box('#8f5934',bx,.64,bz,1.62,.08,.42);
   box('#2d5952',bx,.92,bz-.19,1.62,.36,.07);
  }
  // Señal de calle, hidrante rojo, zafacón y árboles en alcorques
  cyl('#525d69',2.2,1.65,-2.4,.055,2.95);
  signboard(2.2,2.85,-2.34,1.45,.34,{bg:'#1e5942',border:'#ffffff',title:'CALLE 1ª · M2'});
  cyl('#c9342c',3.15,.52,-.62,.16,.68);
  sph('#c9342c',3.15,.88,-.62,.17,.12,.17);
  cyl('#2b6b47',-3.4,.54,-2.52,.22,.76);
  for(const tx of [-10.8,3.9,10.8]){
   box('#474f57',tx,.22,-3.05,1.15,.04,1.15);
   cyl('#69472e',tx,1.65,-3.05,.18,2.9);
   sph('#367d46',tx,3.45,-3.05,1.35,1.2,1.3);
  }
  // Postes de alumbrado público a lo largo de la avenida
  for(const lx of [-11.2,-3.7,3.8,11.3]){
   cyl('#37424d',lx,2.85,-.75,.1,5.4);
   box('#37424d',lx,5.45,-.32,.14,.12,.95);
   nightLamp(lx,5.28,.08,{color:'#ffd88c',intensity:9.5,distance:19,radius:.22});
  }
 }else if(archetype==='restauranteExt'){
  // Restaurante de Joan y Alex · Exterior: fachada comercial, toldo a rayas, letrero luminoso nocturno
  box('#c9c0b1',0,.15,-2.4,26,.08,4.0); // acera
  for(let lx=-18;lx<=18;lx+=4.2)box('#f2c94c',lx,.15,2.5,2.0,.03,.16);
  // Fachada del restaurante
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

  // Letrero principal luminoso "JOAN & ALEX" (brilla fuerte de noche!)
  signboard(0,4.28,-3.5,6.8,1.1,{bg:'#6e1d24',border:'#f5c85b',title:'JOAN & ALEX',subtitle:'RESTAURANTE · COMIDA CRIOLLA',nightGlow:true});
  // Apliques exteriores + postes callejeros nocturnos
  for(const lx of [-1.45,1.45])nightLamp(lx,2.62,-3.48,{color:'#ffd885',intensity:5.5,distance:9,radius:.13});
  for(const sx of [-6.4,6.4]){
   cyl('#343e48',sx,2.6,-1.15,.1,5.2);
   nightLamp(sx,5.15,-1.15,{color:'#ffda8a',intensity:9.5,distance:17,radius:.22});
  }
 }else if(archetype==='restauranteComedor'){
  for(let i=-8;i<=8;i++){
   box('#794632',i,.141,.4,.012,.002,9);
   for(let j=0;j<3;j++)box('#794632',i+.5,.141,-3.7+j*3+(i%2)*1.3,1,.002,.012);
  }
  box('#7e2428',0,1.34,-4.09,17,.08,.08,0,'back');
  box('#d8a349',0,1.4,-4.09,17,.025,.08,0,'back');
  // Restaurante Joan y Alex · Interior Comedor y Caja
  // 2 mesas vestidas (izquierda x=-3.6 z=-1.7, centro x=0.1 z=-1.4; top y=0.88)
  for(const {x:tx,z:tz} of diningTables){
   cyl('#fff4e0',tx,.83,tz,.82,.1);
   cyl('#9c2f34',tx,.764,tz,.81,.04);
   cyl('#593824',tx,.44,tz,.14,.8);
   cyl('#3f2b23',tx,.18,tz,.41,.08);
   cyl('#c49b59',tx,.235,tz,.165,.03);
  }
  for(const {x,z,yaw} of diningSeats){
   box('#8f2932',x,.61,z,.48,.1,.48);
   box('#8f2932',x-.22*Math.sin(yaw),.85,z,.08,.58,.48);
   for(const dx of [-.18,.18])for(const dz of [-.18,.18])box('#472c1c',x+dx,.35,z+dz,.065,.42,.065);
  }
  // Mostrador de Caja Registradora (derecha, x=3.8, z=-2.45, top y=1.16)
  box('#593824',3.8,.58,-2.45,2.8,1.08,.92);
  box('#f5ebd6',3.8,1.12,-2.45,2.92,.08,1.02);
  // Keep the old terminal for scripts without the interactive register.
  if(!config.objects?.some(o=>o.id==='registradora_rest')){
   box('#262e38',3.8,1.30,-2.52,.64,.28,.46);
   box('#262e38',3.8,1.6,-2.65,.54,.36,.08);
   box('#6ee7c8',3.8,1.6,-2.6,.46,.26,.02);
  }
  for(let i=0;i<16;i++)box('#875331',2.54+i*.168,.62,-1.978,.11,.86,.045);
  box('#ce9645',3.8,1.045,-1.97,2.76,.036,.06);
  // Manteles individuales de fibras trenzadas y saleros en el lado del fondo.
  for(const {x,z} of diningTables){
   for(const side of [-1,1]){
    cyl('#dcae68',x+side*.38,.88,z,.32,.004);
    cyl('#f1ce90',x+side*.38,.883,z,.295,.003);
   }
   for(const side of [-1,1]){
    cyl(side<0?'#f3ece1':'#814f34',x+side*.066,.953,z-.55,.048,.145);
    cyl('#a8b5b7',x+side*.066,1.036,z-.55,.049,.026);
   }
  }
  signboard(3.45,3.15,-4.08,1.82,.52,{bg:'#6e1d24',border:'#f5c85b',title:'CAJA',parent:backWall});
  // Pizarra menú del día en pared trasera (izquierda-centro)
  signboard(-3.65,3.3,-4.08,2.62,1.22,{bg:'#1e3632',border:'#8c5a34',title:'MENÚ DEL DÍA',subtitle:'LA BANDERA · MOFONGO · CHINOLA',parent:backWall});
  // Ventanal hacia la calle (derecha-fondo) con día/noche
  box('#593824',5.8,2.75,-4.14,2.4,2.0,.14,0,'back');
  dayNightPane(5.8,2.75,-4.04,2.16,1.76,'#86c7eb','#142038',backWall);
  box('#593824',5.8,2.75,-4,.055,1.76,.05,0,'back');
  box('#593824',5.8,2.75,-4,2.16,.055,.05,0,'back');
  box('#6a442b',5.8,1.73,-3.97,2.55,.09,.34,0,'back');
  for(const x of [5.16,6.42]){
   cyl('#b05a33',x,1.88,-3.94,.13,.21,'back');
   for(const side of [-1,0,1])sph('#377950',x+.09*side,2.12-.05*Math.abs(side),-3.94,.078,.19,.075,'back');
  }
  // Lámparas colgantes cálidas sobre comedor y caja
  for(const lx of [-3.6,.1,3.8]){
   cyl('#2c333d',lx,5.1,-1.8,.02,1.6,'roof');
   cone('#9c2f34',lx,4.3,-1.8,.36,.24,'roof');
   nightLamp(lx,4.15,-1.8,{color:lx===3.8?'#fff1da':'#ffd18a',intensity:5.5,distance:9,radius:.14,alwaysOnInside:true,parent:roof});
  }
 }else if(archetype==='restauranteCocina'){
  // Restaurante Joan y Alex · Cocina (mesones acero, campana extractora, ventana de pase)
  for(let tx=-7;tx<=7;tx+=.65)box('#c5d8d3',tx,2.2,-4.15,.015,4.2,.04,0,'back');
  for(let ty=1.4;ty<4.4;ty+=.65)box('#c5d8d3',0,ty,-4.15,14,.015,.04,0,'back');
  box('#27817e',0,1.52,-4.13,14,.11,.04,0,'back');
  // Mesones traseros de acero inoxidable (top y=1.18)
  box('#7c8a94',-1.2,.6,-3.45,3.2,1.08,.95);
  box('#dce4ea',-1.2,1.14,-3.45,3.3,.08,1.02);
  // Campana extractora industrial sobre zona de estufa (x=2.2)
  box('#aeb8c2',2.2,3.3,-3.45,2.4,.68,1.15);
  box('#8f99a3',2.2,4.6,-3.65,.7,2.0,.7);
  // Ventana de pase / servicio hacia el comedor (centro-fondo)
  box('#6e7c85',-.3,2.35,-4.12,2.5,1.25,.16,0,'back');
  dayNightPane(-.3,2.35,-4.03,2.28,1.02,'#ffdf9e','#ffbe59',backWall);
  signboard(-.3,3.35,-4.08,2.3,.42,{bg:'#2e7b7a',border:'#f5f0e0',title:'PASE · ÓRDENES',parent:backWall});
  // Isla central de preparación (x=0, z=-1.4, top y=1.18)
  box('#7c8a94',0,.6,-1.4,3.0,1.08,1.0);
  box('#e4ecf0',0,1.14,-1.4,3.1,.08,1.08);
  for(const x of [-1,0,1]){
   box('#abb8c2',x,.67,-.89,.95,.84,.04);
   box('#35454b',x,.95,-.846,.42,.052,.06);
  }
  box('#bf804c',1,1.204,-1.48,.68,.048,.46);
  for(let i=0;i<3;i++){
   sph(['#7da143','#efb92e','#cc4034'][i],.83+.17*i,1.31,-1.5,.092,.092,.09);
   cyl('#477035',.83+.17*i,1.41,-1.5,.015,.047);
  }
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
   box('#4d5660',sx,1.9,-4.05,3.4,3.6,.09);
   for(const side of [-1,1])box('#384352',sx+side*1.65,1.9,-3.55,.09,3.6,.8);
   for(let r=0;r<4;r++){
    box('#78828c',sx,.55+r*.82,-3.55,3.3,.08,.74);
    for(let k=0;k<4;k++){
     const x=sx-1.15+k*.76,y=.81+r*.82;
     box(['#b8864b','#8c5a34','#c94c38','#3d7a5e'][(r+k)%4],x,y,-3.52,.52,.44,.46);
     box('#e8c18a',x,y+.22,-3.52,.09,.012,.46);
     box('#f5e8c9',x,y,-3.28,.29,.14,.015);
     for(let j=0;j<5;j++)box('#433c37',x-.09+j*.04,y,-3.269,.012+.004*(j%2),.088,.008);
    }
   }
  }
  // Mesa/cajón de control de inventario (x=1.0, z=-2.45, top y=0.92)
  box('#7a5130',1.0,.46,-2.45,1.5,.88,.85);
  box('#9c6e44',1.0,.89,-2.45,1.58,.06,.92);
  // Palets de madera en el piso
  for(const [x,z,w] of [[-1.4,-1.65,2.2],[2.55,-2,1.3]]){
   for(const side of [-1,1])box('#714528',x+side*w*.39,.166,z,.11,.052,1.16);
   for(let i=0;i<6;i++)box('#aa7548',x,.216,z-.5+i*.2,w,.048,.17);
  }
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
  // Consultation room: all new detailing either hangs on the perimeter or
  // occupies the prior bed/cabinet/monitor footprint. Keep old actor marks.
  // A lightly gridded polished terrazzo floor grounds the sprites.
  const grout='#b5c7ce',seamY=.143;
  for(let x=-8;x<=8;x+=1.6)box(grout,x,seamY,1.3,.018,.004,10.8,0,'floor');
  for(let z=-3.9;z<7;z+=1.25)box(grout,0,seamY,z,17,.004,.018,0,'floor');
  // Flush wall trim, protective bumper and washable contrasting panels.
  box('#829da8',0,.19,-4.105,17.6,.095,.04,0,'back');
  box('#bdd6d9',0,1.36,-4.104,17.5,.11,.04,0,'back');
  box('#f9fcfc',0,1.43,-4.102,17.5,.035,.045,0,'back');
  for(const x of [-6.3,-3.15,3.15,6.3])box('#d7e4e6',x,2.78,-4.115,.025,2.6,.035,0,'back');
  // Consultation signage rather than an oversized logo in the actors' faces.
  signboard(0,3.55,-4.07,3.4,.69,{bg:'#edf5f4',border:'#397d86',textColor:'#345661',title:'CONSULTA EXTERNA',subtitle:'ATENCIÓN AL PACIENTE',parent:backWall});
  box('#b94e4c',-2.04,3.56,-4.03,.48,.12,.05,0,'back');
  box('#b94e4c',-2.04,3.56,-4.03,.12,.48,.05,0,'back');
  // High frosted window with layered recess; day and night remain distinct.
  box('#77939e',-4.15,3.32,-4.13,2.55,1.62,.14,0,'back');
  dayNightPane(-4.15,3.32,-4.045,2.31,1.38,'#aacbdc','#35495e',backWall);
  for(const x of [-4.91,-4.15,-3.39])box('#e5eff1',x,3.32,-4.01,.045,1.39,.038,0,'back');
  box('#e5eff1',-4.15,3.11,-4.01,2.30,.05,.04,0,'back');
  for(let i=0;i<4;i++)box('#c1d5da',-4.15,3.53+i*.125,-3.985,2.28,.065,.025,0,'back');
  // A flush closed consultation door (decorative, intentionally not an
  // interactive world object); depth and frame stay behind all actor marks.
  box('#829ea5',5.15,1.56,-4.12,1.68,2.86,.12,0,'back');
  box('#c6d8da',5.15,1.55,-4.038,1.45,2.67,.05,0,'back');
  box('#6d8b95',5.15,2.11,-4.004,.63,.82,.02,0,'back');
  box('#9ebec8',5.15,2.11,-3.99,.53,.72,.014,0,'back');
  box('#667e87',5.66,1.27,-3.985,.23,.06,.052,0,'back');
  box('#9bb4b9',5.15,.4,-3.995,1.37,.23,.018,0,'back');
  signboard(5.15,3.28,-4.06,1.55,.35,{bg:'#397d86',border:'#e1eeee',title:'CONSULTORIO 02',parent:backWall});
  // Wall-mounted clinical information, not an obstructing prop.
  signboard(3.17,2.65,-4.08,.94,1.16,{bg:'#f8faf8',border:'#91aeb3',textColor:'#397580',title:'HIGIENE',subtitle:'LAVA TUS MANOS',parent:backWall});
  box('#9eafb3',3.19,1.6,-4.025,.27,.32,.09,0,'back');
  box('#f7fafa',3.19,1.66,-3.972,.21,.20,.045,0,'back');
  box('#91a7ae',0,2.24,-4.02,2.25,.25,.12,0,'back');
  for(const x of [-.77,-.48,.48,.77]){
   box('#f2f5f5',x,2.24,-3.948,.16,.14,.024,0,'back');
   box(x<0?'#89aeb7':'#81a892',x,2.24,-3.932,.07,.07,.012,0,'back');
  }
  // One continuous examination headboard and compressed wall equipment.
  // Existing bed and mattress dimensions/height are preserved.
  box('#c4d8de',0,.65,-2.6,3.2,.45,1.5);
  box('#f3f7f7',0,.89,-2.6,3.07,.10,1.46);
  box('#82b4bd',.4,.9,-2.6,2.1,.16,1.45);
  box('#9cc3c8',1.13,.99,-2.6,.56,.025,1.37);
  box('#e9f0f1',-1.2,.98,-2.6,.65,.22,1.1);
  box('#c8dce1',-1.2,1.105,-2.6,.59,.025,1.01);
  box('#6b8996',-1.65,.8,-2.6,.12,1.3,1.55);
  box('#6b8996',1.65,.6,-2.6,.12,.9,1.55);
  for(const end of [-1.65,1.65])box('#dde8ea',end,end<0?1.46:1.06,-2.6,.125,.045,1.55);
  for(const x of [-1.24,1.24])for(const z of [-3.12,-2.09]){
   box('#758d98',x,.36,z,.13,.37,.13);
   box('#829ba6',x,.19,z,.28,.10,.22);
   cyl('#4a616d',x,.178,z,.12,.078);
  }
  box('#9bb1b9',0,.39,-2.59,2.52,.10,.10);
  // Supply cupboard: realistic face panels, labels and recessed handles.
  box('#c4d9de',-4.2,1.2,-3.3,2.2,2.2,.8);
  box('#e8f0f0',-4.2,2.29,-3.3,2.22,.045,.82);
  for(const side of [-1,1]){
   const x=-4.2+side*.53;
   box('#e6eeef',x,1.58,-2.865,1.005,1.34,.04);
   box('#8ca7ae',x,1.66,-2.842,.84,.77,.014);
   box('#d3e3e5',x,.62,-2.865,1.005,.52,.04);
   box('#627d85',x-side*.32,1.55,-2.823,.05,.36,.065);
   box('#627d85',x,.69,-2.823,.31,.043,.066);
  }
  // ECG device stands within the former monitor footprint. A static canvas
  // trace + blinking status LED avoids repainting a texture each frame.
  box('#80959e',2.4,.19,-3.1,.52,.10,.42);
  box('#819ba6',2.4,.78,-3.1,.13,1.18,.12);
  box('#31454e',2.4,1.65,-3.1,.85,.65,.2);
  const monitorMat=new T.MeshBasicMaterial({color:'#1d3439'});
  if(typeof document!=='undefined'){
   const cv=document.createElement('canvas');cv.width=256;cv.height=160;
   const g=cv.getContext('2d');g.fillStyle='#102b2d';g.fillRect(0,0,256,160);
   g.strokeStyle='#234243';g.lineWidth=1;
   for(let x=8;x<256;x+=16){g.beginPath();g.moveTo(x,0);g.lineTo(x,160);g.stroke();}
   for(let y=8;y<160;y+=16){g.beginPath();g.moveTo(0,y);g.lineTo(256,y);g.stroke();}
   g.strokeStyle='#76d7a4';g.lineWidth=3;g.beginPath();g.moveTo(5,83);
   for(let i=0;i<=220;i+=44){
    for(const [x,y] of [[i,83],[i+7,83],[i+13,73],[i+17,95],[i+19,43],[i+22,104],[i+26,83],[i+41,83]])g.lineTo(x+5,y);
   }
   g.stroke();g.fillStyle='#bce9d3';g.font='bold 20px Arial';g.fillText('ECG',12,25);
   g.fillStyle='#83cbb0';g.font='15px Arial';g.fillText('MONITOR',12,149);
   const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
   monitorMat.map=map;monitorMat.color.set('#ffffff');
  }
  const monitor=new T.Mesh(new T.PlaneGeometry(.71,.46),monitorMat);
  monitor.position.set(2.4,1.67,-2.994);root.add(monitor);
  const pulse=new T.Mesh(new T.BoxGeometry(.055,.045,.015),new T.MeshBasicMaterial({color:'#42a77b'}));
  pulse.position.set(2.72,1.385,-2.981);root.add(pulse);
  const pulseHi=new T.Color(0xbbf7d2);
  animated.push(t=>{pulse.material.color.setHex(0x42a77b).lerp(pulseHi,.5+.5*Math.sin(t*4));});
  // Diffuse exam light: gentle, power-aware, no intrusive point light.
  box('#bbcbd0',0,4.19,-4.095,2.56,.16,.16,0,'back');
  box('#f7faf7',0,4.12,-3.99,2.36,.065,.075,0,'back');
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
  // Multi-lane asphalt highway: shoulder lines, double yellow median, dashed lane lines, gantry sign, palms & real night lamps
  box('#edf0f2',0,.15,-2.95,90,.02,.12);
  box('#edf0f2',0,.15,4.15,90,.02,.12);
  box('#f2c94c',0,.15,.48,90,.022,.12);
  box('#f2c94c',0,.15,.72,90,.022,.12);
  for(let x=-42;x<=42;x+=4.4){
   box('#edf0f2',x,.15,-1.25,2.1,.02,.12);
   box('#edf0f2',x,.15,2.45,2.1,.02,.12);
  }
  // Steel W-beam guardrail + reflector posts
  box('#cfd7de',0,.58,-3.55,88,.24,.12);
  box('#b4bec7',0,.42,-3.55,88,.08,.14);
  for(let x=-36;x<=36;x+=4.5){
   box('#5c6773',x,.34,-3.6,.12,.68,.12);
   box('#ff9f38',x,.64,-3.47,.08,.12,.04);
  }
  // Overhead green highway gantry sign
  for(const gx of [-6.4,6.4])cyl('#687482',gx,3.1,-4.2,.18,6.2);
  box('#687482',0,5.9,-4.2,13.2,.24,.24);
  signboard(0,5.65,-3.98,5.8,1.15,{bg:'#176342',border:'#ffffff',title:'SANTO DOMINGO ↑',subtitle:'SALIDA BARRIO M2 · 2 KM',nightGlow:true});
  // Highway light poles with real day/night illumination
  for(let x=-28;x<=28;x+=14){
   cyl('#586470',x,3.3,-4.15,.12,6.6);
   box('#586470',x,6.45,-3.5,.16,.14,1.35);
   nightLamp(x,6.28,-2.88,{color:'#ffe2a6',intensity:11,distance:22,radius:.24});
  }
  // Layered tropical hills & roadside palms
  for(let h=-38;h<=38;h+=13)cone('#436655',h,4.8,-24,12,9.5);
  for(let h=-32;h<=32;h+=16)cone('#567a64',h,3.6,-18,9.5,7.2);
  for(const px of [-18,-9.5,9.5,18]){
   cyl('#7d5a3c',px,2.8,-6.2,.2,5.6);
   for(let f=0;f<5;f++){const a=f*1.25;box('#3a7d48',px+Math.cos(a)*1.2,5.6,-6.2+Math.sin(a)*1.1,2.3,.16,.58,a);}
  }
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
  // Refined wide urban street: tiled sidewalks, painted curb, zebra crosswalk, day/night storefronts, awnings, benches & trees
  box('#bcb7ab',0,.17,-3.5,90,.12,4.6);
  for(let i=-24;i<=24;i++){
   box('#9a958a',i*1.4,.232,-3.5,.025,.006,4.55);
   box(i%4===0?'#d9a94a':'#9d998e',i*1.4,.2,-1.22,1.38,.06,.14);
  }
  for(let x=-36;x<=36;x+=4.2)box('#f2c94c',x,.15,1.25,2.0,.03,.15);
  for(let z=-.4;z<=3.2;z+=.62)box('#f2f0e8',0,.152,z,2.3,.018,.34);
  // Real nightLamp streetlamps
  for(let x=-21;x<=21;x+=10.5){
   cyl('#404b57',x,3.05,-1.65,.11,5.9);
   box('#404b57',x,5.88,-1.18,.14,.14,1.0);
   nightLamp(x,5.72,-.72,{color:'#ffd88a',intensity:10.5,distance:20,radius:.24});
  }
  // Varied storefronts with awnings, doors and day/night windows
  const cols=['#c96c52','#4f8580','#d8a254','#6a7a9e','#b86b77'];
  const awns=['#8f2d2c','#295954','#345270','#9c4b2f','#2d634b'];
  for(let b=-3;b<=3;b++){
   const bx=b*7.8, bh=6.2+(Math.abs(b)%3)*.95, col=cols[Math.abs(b)%5], awn=awns[Math.abs(b)%5];
   box(col,bx,bh/2+.15,-8.1,7.2,bh,4.6);
   box('#ece5d6',bx,bh+.18,-8.05,7.4,.22,4.8);
   box(awn,bx,2.85,-5.35,6.4,.22,.95);
   box('#4a3123',bx,1.2,-5.78,1.18,2.1,.08);
   for(const wx of [-2.1,2.1]){
    box('#2e3842',bx+wx,1.88,-5.77,1.52,1.22,.08);
    dayNightPane(bx+wx,1.88,-5.71,1.34,1.04,'#78a9c4','#ffd27d');
    box('#2e3842',bx+wx,4.35,-5.77,1.46,1.32,.08);
    dayNightPane(bx+wx,4.35,-5.71,1.28,1.12,'#7aa7c2','#ffca70');
   }
  }
  // Sidewalk benches, trees, fire hydrant & trash bin
  for(const bx of [-5.4,5.4]){
   for(const dx of [-.65,.65])box('#2c353d',bx+dx,.44,-3.1,.08,.48,.46);
   box('#8f5934',bx,.64,-3.1,1.62,.08,.42);
   box('#355e5a',bx,.92,-3.28,1.62,.36,.07);
  }
  for(const tx of [-9.2,9.2]){
   box('#474f57',tx,.24,-3.6,1.1,.04,1.1);
   cyl('#69472e',tx,1.65,-3.6,.18,2.9);
   sph('#367d46',tx,3.45,-3.6,1.35,1.2,1.3);
  }
  cyl('#c9342c',3.1,.52,-1.55,.16,.68);
  cyl('#2d6b47',-3.1,.54,-2.95,.22,.76);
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
  // Refined backyard patio: stone stepping path, wooden pergola with warm string lights, picnic table, detailed BBQ & garden
  box('#bfb5a4',-2.4,.155,-2.1,4.6,.04,3.4); // patio stone deck under pergola
  for(let s=-4;s<=5;s++)cyl('#c4baa9',s*1.15,.155,.55+Math.sin(s)*.25,.42,.04); // stepping stones
  // Sturdy slatted fence with rails
  for(let fx=-12;fx<=12;fx+=1.1)box('#9c6e44',fx,1.42,-4.45,.96,2.62,.14);
  box('#78502e',0,.75,-4.34,25,.12,.12);
  box('#78502e',0,2.15,-4.34,25,.12,.12);
  // Wooden pergola over picnic zone + warm hanging string lights
  for(const px of [-4.45,-.35])for(const pz of [-3.55,-.65])box('#6b4628',px,1.55,pz,.16,2.9,.16);
  for(const pz of [-3.55,-.65])box('#78502e',-2.4,2.98,pz,4.5,.16,.16);
  for(let rx=-4.3;rx<=-.4;rx+=.65)box('#875b36',rx,3.1,-2.1,.1,.14,3.3);
  for(let i=0;i<7;i++)sph('#ffd98a',-4.2+i*.6,2.85,-.72,.065,.08,.065);
  nightLamp(-2.4,2.78,-2.1,{color:'#ffd68a',intensity:7.2,distance:13,radius:.15});
  // Upgraded picnic table with legs & benches
  box('#7a5130',-2.4,.78,-2.1,2.4,.12,1.15);
  box('#7a5130',-2.4,.46,-1.22,2.4,.1,.42);
  box('#7a5130',-2.4,.46,-2.98,2.4,.1,.42);
  for(const lx of [-3.3,-1.5])box('#593820',lx,.39,-2.1,.12,.76,1.65);
  // Detailed BBQ grill with hood, side shelf & warm embers glow
  cyl('#232830',3.4,.86,-2.6,.5,.44);
  sph('#2d333d',3.4,1.14,-2.72,.48,.28,.46);
  box('#8f5934',4.12,.84,-2.6,.52,.07,.48);
  for(const dx of [-.24,.24])cyl('#525b66',3.4+dx,.42,-2.6,.045,.72);
  const embers=new T.Mesh(new T.CylinderGeometry(.38,.38,.05,12),new T.MeshBasicMaterial({color:'#ff6824'}));
  embers.position.set(3.4,1.08,-2.52);root.add(embers);
  animated.push(t=>{embers.material.color.setHSL(.05+.015*Math.sin(t*4),.95,.52+.06*Math.sin(t*6.5));});
  // Flowerbed border, planters & shade trees
  box('#543b28',0,.24,-4.05,16,.2,.68);
  for(let bx=-6.5;bx<=6.5;bx+=1.6){
   sph(bx%2?'#367d46':'#4b8f4c',bx,.55,-4.02,.52,.36,.42);
   sph(bx%3===0?'#f05a5a':bx%3===1?'#f5c542':'#e878b2',bx+.1,.76,-3.96,.12,.1,.12);
  }
  for(const [tx,tz] of [[-7.2,-4.6],[6.8,-4.2]]){
   cyl('#5e412c',tx,2.2,tz,.3,4.4);
   sph('#367d44',tx,4.6,tz,2.1,1.6,1.9);
  }
 }else if(archetype==='alley'){
  // Refined urban dark alley: layered brick walls, metal fire escape, AC units, pipes, dumpster, crates & flickering nightLamp
  box('#593832',-5.8,3.6,-1.2,1.6,7.2,12);
  box('#4d3533',5.8,3.6,-1.2,1.6,7.2,12);
  box('#3d3838',0,3.2,-6.8,11.6,6.4,.6); // rear alley wall
  box('#2b333b',0,1.4,-6.42,2.4,2.5,.12); // metal service gate
  // Wall buttresses, pipes & AC units
  for(let z=-5;z<=2;z+=3.2){
   box('#472c28',-4.95,3.6,z,.24,7.2,.38);
   box('#3f2b29',4.95,3.6,z,.24,7.2,.38);
  }
  cyl('#525b66',-4.88,3.6,-2.4,.08,7.0);
  cyl('#525b66',4.88,3.6,-3.8,.08,7.0);
  box('#9aa4ad',4.65,2.75,-1.6,.62,.52,.82); // AC unit
  box('#222830',4.32,2.75,-1.6,.04,.38,.52);
  // Metal fire escape landing & rail on left wall
  box('#2c333b',-4.3,3.15,-2.8,1.5,.12,3.4);
  box('#2c333b',-3.6,3.65,-2.8,.08,1.0,3.4);
  box('#2c333b',-4.3,4.25,-4.4,1.4,.12,1.2);
  // Wet puddle sheen on alley asphalt
  box('#415061',.35,.152,-1.4,2.8,.012,1.65);
  // Dumpster, wooden crates & trash cans
  box('#2b5c42',-3.45,.72,-2.9,1.85,1.24,1.12);
  box('#1d3d2c',-3.45,1.36,-2.9,1.92,.09,1.18);
  box('#8c6239',-3.35,.36,-1.45,.72,.58,.68,.16);
  box('#a87846',-3.25,.88,-1.5,.58,.46,.54,-.12);
  cyl('#5e6770',3.45,.52,-2.45,.34,.86);
  cyl('#485058',3.45,.96,-2.45,.36,.06);
  // Overhead flickering street lamp + warm wall bulkhead lantern
  cyl('#3a404a',3.85,3.2,-3.8,.1,6.2);
  box('#3a404a',3.42,6.1,-3.8,.92,.12,.14);
  nightLamp(3.02,5.92,-3.8,{color:'#ffd97d',intensity:10.5,distance:19,radius:.22,flicker:true});
  nightLamp(-4.72,2.55,-4.8,{color:'#ff9f54',intensity:5.2,distance:10,radius:.13});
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
 }else if(archetype==='carroConchoInt'){
  // Interior de Carro Concho RD: vista parabrisas hacia cabina con 7 puestos reales (chofer + 2 alante + 4 atrás)
  // Pared trasera con cristal panorámico trasero y ciudad dominicana animada pasando afuera
  box('#242933',0,2.85,-4.08,8.6,2.1,.14,0,'back');
  dayNightPane(0,2.85,-4.0,8.1,1.78,'#8cc4e8','#121b2e',backWall);
  // Edificios/faroles del barrio desplazándose por el cristal trasero
  const passGroup=new T.Group();
  const bCols=['#d9865b','#78a6a0','#e5c49b','#c96c52','#88aeb5'];
  for(let i=0;i<7;i++){
   const bm=new T.Mesh(new T.BoxGeometry(1.15,1.05+(i%3)*.22,.03),new T.MeshBasicMaterial({color:bCols[i%5]}));
   bm.position.set(-4.5+i*1.55,2.42,-3.96);passGroup.add(bm);
   const lm=new T.Mesh(new T.BoxGeometry(.16,.12,.035),new T.MeshBasicMaterial({color:'#ffd982'}));
   lm.position.set(-4.5+i*1.55,3.25,-3.95);passGroup.add(lm);
  }
  backWall.add(passGroup);
  animated.push(t=>{passGroup.position.x=((t*4.5)%3.1)-1.55;});
  // Marcos y pilares internos de cabina (izquierda/derecha) + puertas interiores con manijas y ventanillas
  for(const side of [-1,1]){
   const wx=side*4.18;
   box('#2c323d',wx,2.2,-1.6,.35,4.2,5.6);
   box('#47352c',wx-side*.16,1.18,-1.6,.12,1.1,5.2); // tapizado puerta vinilo
   box('#232830',wx-side*.18,1.25,-.6,.14,.12,1.3); // apoyabrazos puerta
   box('#cfd6de',wx-side*.2,1.42,-1.1,.05,.07,.24); // manija interior cromada
   dayNightPane(wx-side*.2,2.75,-1.6,.04,1.55,'#8cc4e8','#141f36');
   box('#242933',wx-side*.16,2.8,-3.9,.22,2.2,.24); // pilar C
   box('#242933',wx-side*.16,2.8,-1.55,.18,2.2,.22); // pilar B
  }
  // Bandeja trasera con bocinas ovaladas, caja de pañuelos y calcomanía de ruta
  box('#2b2422',0,1.68,-3.65,7.9,.18,.82);
  for(const sx of [-2.4,2.4]){
   box('#171a20',sx,1.8,-3.65,.78,.08,.48);
   box('#3a424d',sx,1.84,-3.65,.62,.04,.34);
  }
  box('#f0e6d2',0,1.86,-3.65,.52,.18,.32); // pañuelos en bandeja trasera
  signboard(-2.45,3.96,-3.98,2.35,.42,{bg:'#192b3b',border:'#f2c94c',title:'CONCHO · RUTA M2',nightGlow:true,parent:backWall});
  signboard(2.45,3.96,-3.98,2.35,.42,{bg:'#8f242b',border:'#f5e2a8',title:'PAGUE AL SUBIR · RD$35',parent:backWall});
  // --- FILA TRASERA (4 PASAJEROS ATRÁS, elevada y=.22 para visibilidad limpia de los 4 rostros) ---
  box('#252a32',0,.22,-2.65,7.4,.2,1.45); // base escalón trasero
  box('#52352c',0,.62,-2.62,7.1,.28,1.02); // cojín ancho corrido para 4 pasajeros
  box('#452c24',0,1.28,-3.14,7.1,1.18,.24); // espaldar corrido
  for(const cx of [-2.4,-.8,.8,2.4]){
   box('#664338',cx,.78,-2.58,1.56,.08,.86); // 4 marcas de plazas traseras
   box('#3b251e',cx,1.98,-3.14,.62,.28,.16); // apoyacabezas
  }
  // --- FILA DELANTERA (1 CHOFER + 2 PASAJEROS DELANTE, z=-0.78) ---
  // Asiento del chofer (izq.) + asiento corrido/compartido para los 2 pasajeros de adelante + túnel central
  box('#323842',-.15,.36,-.75,.78,.42,1.35); // túnel de transmisión entre chofer y pasajeros
  box('#52352c',-1.55,.52,-.78,1.48,.24,.98); // asiento chofer
  box('#452c24',-1.55,1.08,-1.22,1.44,1.04,.22); // espaldar chofer
  box('#3b251e',-1.55,1.72,-1.22,.56,.26,.16);
  box('#52352c',.72,.52,-.78,2.65,.24,.98); // banco delantero compartido (2 pasajeros alante)
  box('#452c24',.72,1.08,-1.22,2.6,1.04,.22);
  for(const fx of [-.08,1.35])box('#664338',fx,.66,-.74,1.18,.07,.82);
  // --- TABLERO DELANTERO EN PRIMER PLANO (bajo para NO tapar torsos/caras, z=+0.52) ---
  box('#1e232b',0,.48,.62,7.6,.68,.62);
  box('#2a313c',0,.84,.58,7.6,.12,.68);
  // Tablero de instrumentos iluminado + volante frente al chofer (x=-1.55)
  box('#14181f',-1.55,.94,.46,1.15,.22,.16);
  const cluster=new T.Mesh(new T.PlaneGeometry(.92,.14),new T.MeshBasicMaterial({color:'#38e89e'}));
  cluster.rotation.y=Math.PI;cluster.position.set(-1.55,.94,.37);root.add(cluster);
  const stWheel=new T.Mesh(new T.TorusGeometry(.32,.038,10,20),new T.MeshLambertMaterial({color:'#181c22'}));
  stWheel.position.set(-1.55,1.12,.16);stWheel.rotation.x=-.28;root.add(stWheel);
  const stHub=new T.Mesh(new T.CylinderGeometry(.08,.08,.06,12),new T.MeshLambertMaterial({color:'#2c333e'}));
  stHub.rotation.x=Math.PI/2;stHub.position.set(-1.55,1.12,.16);root.add(stHub);
  // Palanca de cambios (en el medio, justo frente al pasajero delantero central!)
  cyl('#b8c4cf',-.62,.62,.14,.025,.58);
  sph('#191d24',-.62,.94,.14,.065,.065,.065);
  // Radio / reproductor con LED + sticker de guantera
  box('#151920',0,.78,.28,.88,.22,.08);
  const radioDisp=new T.Mesh(new T.PlaneGeometry(.62,.1),new T.MeshBasicMaterial({color:'#48d1ff'}));
  radioDisp.rotation.y=Math.PI;radioDisp.position.set(0,.78,.23);root.add(radioDisp);
  // Espejo retrovisor colgante con banderita dominicana / aromatizante pino balanceándose
  cyl('#232830',0,4.15,.15,.025,.65,'roof');
  box('#1b2028',0,3.8,.15,.85,.2,.1);
  const charmPivot=new T.Group();charmPivot.position.set(0,3.7,.15);
  const cord=new T.Mesh(new T.CylinderGeometry(.008,.008,.24,6),new T.MeshBasicMaterial({color:'#e8e4da'}));
  cord.position.y=-.12;charmPivot.add(cord);
  const flagB=new T.Mesh(new T.BoxGeometry(.16,.11,.02),new T.MeshBasicMaterial({color:'#1c4fa1'}));
  flagB.position.set(-.08,-.3,0);charmPivot.add(flagB);
  const flagR=new T.Mesh(new T.BoxGeometry(.16,.11,.02),new T.MeshBasicMaterial({color:'#ce2634'}));
  flagR.position.set(.08,-.3,0);charmPivot.add(flagR);
  const flagC=new T.Mesh(new T.BoxGeometry(.34,.032,.025),new T.MeshBasicMaterial({color:'#ffffff'}));
  flagC.position.set(0,-.3,0);charmPivot.add(flagC);
  const flagV=new T.Mesh(new T.BoxGeometry(.032,.12,.025),new T.MeshBasicMaterial({color:'#ffffff'}));
  flagV.position.set(0,-.3,0);charmPivot.add(flagV);
  roof.add(charmPivot);
  animated.push(t=>{charmPivot.rotation.z=.18*Math.sin(t*3.1);});
  // Luz de techo interior del carro
  nightLamp(0,4.35,-1.55,{color:'#ffe4b0',intensity:6.2,distance:13,radius:.16,alwaysOnInside:true,parent:roof});
 }else if(archetype==='guaguaInt'){
  // Interior de Guagua Pública / Voladora RD: cabina de chofer, ventanas panorámicas animadas, pasamanos amarillos con agarraderas y puerta del cobrador
  // Piso acanalado con franja amarilla central y escalón de puerta derecha
  box('#f2c53d',0,.155,-.85,11.6,.018,.18);
  box('#f2c53d',5.55,.16,-1.25,1.8,.03,1.85);
  box('#22272f',5.6,.18,-1.25,1.5,.04,1.55);
  // 4 ventanas panorámicas en pared trasera con vista animada de calle dominicana
  for(const wx of [-3.9,-1.3,1.3,3.9]){
   box('#2d3642',wx,2.82,-4.08,2.45,1.76,.14,0,'back');
   dayNightPane(wx,2.82,-4.0,2.24,1.56,'#86c4e8','#121d33',backWall);
  }
  // Edificios y palmas pasando afuera por las ventanas panorámicas
  const busPass=new T.Group();
  const colsG=['#d9865b','#78a6a0','#e5c49b','#88aeb5','#c96c52','#b8ccb8'];
  for(let i=0;i<9;i++){
   const bm=new T.Mesh(new T.BoxGeometry(1.15,.95+(i%3)*.18,.03),new T.MeshBasicMaterial({color:colsG[i%6]}));
   bm.position.set(-5.8+i*1.55,2.42,-3.96);busPass.add(bm);
   const lm=new T.Mesh(new T.BoxGeometry(.18,.11,.035),new T.MeshBasicMaterial({color:'#ffd87a'}));
   lm.position.set(-5.8+i*1.55,3.26,-3.95);busPass.add(lm);
  }
  backWall.add(busPass);
  animated.push(t=>{busPass.position.x=((t*6.2)%3.1)-1.55;});
  // Franja superior interior con letreros auténticos de guagua dominicana
  box('#263242',0,4.02,-4.02,14.2,.58,.18,0,'back');
  signboard(-2.4,4.02,-3.9,3.4,.44,{bg:'#163452',border:'#f5c542',title:'EXPRESO M2 · RD$35',subtitle:'VILLA MELLA · CENTRO',nightGlow:true,parent:backWall});
  signboard(2.4,4.02,-3.9,3.4,.44,{bg:'#8f242b',border:'#f5e2a8',title:'NO HABLE CON EL CHOFER',subtitle:'BAJE POR LA PUERTA',parent:backWall});
  // --- CABINA DEL CHOFER (izquierda, x=-5.4, z=-1.85) ---
  box('#252c36',-5.8,.78,-1.85,1.45,1.22,1.65); // tablero lateral del chofer
  box('#1a1f27',-5.55,1.22,-1.18,.95,.36,.52);
  const busWheel=new T.Mesh(new T.TorusGeometry(.36,.042,10,20),new T.MeshLambertMaterial({color:'#181c22'}));
  busWheel.position.set(-5.45,1.42,-1.35);busWheel.rotation.set(.52,.45,0);root.add(busWheel);
  cyl('#c4ced8',-4.95,.82,-1.28,.025,1.05); // palanca larga de guagua
  sph('#191d24',-4.95,1.36,-1.28,.06,.06,.06);
  // Asiento del chofer + mampara protectora detrás
  box('#244a70',-5.1,.56,-2.15,1.05,.2,.92);
  box('#1e3e5e',-5.1,1.18,-2.58,1.05,1.08,.2);
  box('#f2c53d',-4.15,1.35,-2.35,.08,2.4,.08); // tubo separador cabina
  // --- 5 ASIENTOS DE PASAJEROS A LO LARGO DE LAS VENTANAS (x=-2.5, -0.8, 0.9, 2.6, 4.3) ---
  for(const sx of [-2.5,-.8,.9,2.6,4.3]){
   box('#2b5e8c',sx,.54,-2.68,1.48,.2,.94);
   box('#214a70',sx,1.16,-3.12,1.48,1.1,.2);
   box('#f2c53d',sx,1.72,-3.08,1.48,.07,.07); // agarradera superior amarilla
   box('#343c47',sx,.26,-2.68,1.22,.42,.66); // base metálica
  }
  // --- PUERTA LATERAL ABIERTA DEL COBRADOR (derecha, x=5.65, z=-1.85) ---
  box('#2c3542',6.2,2.15,-2.75,.28,3.9,1.8); // marco puerta trasera
  box('#2c3542',6.2,2.15,.25,.28,3.9,.55); // marco puerta delantera
  dayNightPane(6.35,2.25,-1.25,.04,3.1,'#96cde8','#162238'); // apertura al exterior en la puerta
  // Pasamanos amarillos del techo, tubos verticales y agarraderas colgantes que se balancean
  const topBar1=new T.Mesh(new T.CylinderGeometry(.038,.038,11.6,10),new T.MeshLambertMaterial({color:'#f2c53d'}));
  topBar1.rotation.z=Math.PI/2;topBar1.position.set(.2,3.72,-1.25);roof.add(topBar1);
  const topBar2=new T.Mesh(new T.CylinderGeometry(.034,.034,11.6,10),new T.MeshLambertMaterial({color:'#f2c53d'}));
  topBar2.rotation.z=Math.PI/2;topBar2.position.set(.2,3.72,-2.35);roof.add(topBar2);
  for(const px of [-3.6,.05,5.12])cyl('#f2c53d',px,2.22,-1.25,.042,4.15);
  for(let k=0;k<6;k++){
   const sx=-3.1+k*1.35;
   const strap=new T.Group();strap.position.set(sx,3.72,-1.25);
   const band=new T.Mesh(new T.BoxGeometry(.045,.34,.03),new T.MeshLambertMaterial({color:'#232933'}));
   band.position.y=-.17;strap.add(band);
   const handle=new T.Mesh(new T.TorusGeometry(.09,.022,6,12),new T.MeshLambertMaterial({color:'#f2c53d'}));
   handle.position.y=-.4;strap.add(handle);
   roof.add(strap);
   animated.push(t=>{strap.rotation.z=.16*Math.sin(t*3.6+k*.7);});
  }
  // Lámparas fluorescentes interiores en el techo
  for(const lx of [-2.8,2.8]){
   box('#eef6ff',lx,4.65,-1.65,2.4,.08,.28,0,'roof');
   nightLamp(lx,4.5,-1.65,{color:'#eaf4ff',intensity:5.8,distance:13,radius:.15,alwaysOnInside:true,parent:roof});
  }
 }else if(archetype==='carInterior'){
  // Car interior (refinado con vista animada y detalles)
  box('#1e2229',0,.92,-2.8,6.4,1.1,1.1);
  dayNightPane(0,2.6,-3.8,6.6,2.2,'#8cc2e8','#142038',backWall);
  const carWheel=new T.Mesh(new T.TorusGeometry(.32,.038,10,18),new T.MeshLambertMaterial({color:'#14171c'}));
  carWheel.position.set(-1.5,1.48,-2.25);carWheel.rotation.x=.35;root.add(carWheel);
  for(const sx of [-1.6,1.6]){
   box('#3c4452',sx,.54,-.8,1.35,.22,1.1);
   box('#323945',sx,1.35,-1.28,1.35,1.45,.24);
  }
  nightLamp(0,4.2,-1.4,{color:'#ffe4b0',intensity:5.2,distance:12,radius:.14,alwaysOnInside:true,parent:roof});
 }else if(archetype==='busInterior'){
  // Bus interior (refinado con pasamanos amarillos, ventanas día/noche y letrero de ruta)
  for(const wx of [-4.2,0,4.2]){
   box('#2d3642',wx,2.85,-4.08,3.55,1.82,.12,0,'back');
   dayNightPane(wx,2.85,-4.0,3.34,1.62,'#8cc2e8','#142038',backWall);
  }
  for(const sx of [-3.4,0,3.4]){
   box('#2b5e8c',sx,.52,-2.5,1.9,.22,.95);
   box('#224c73',sx,1.15,-2.92,1.9,1.1,.2);
   box('#e0b338',sx,1.72,-2.88,1.9,.07,.07);
  }
  const railH=new T.Mesh(new T.CylinderGeometry(.04,.04,13,10),new T.MeshLambertMaterial({color:'#e0b338'}));
  railH.rotation.z=Math.PI/2;railH.position.set(0,4.05,-1.6);roof.add(railH);
  for(const px of [-3.8,3.8])cyl('#e0b338',px,2.2,-1.6,.04,4.2);
  signboard(0,4.05,-3.96,3.4,.42,{bg:'#1b3f66',border:'#f2c94c',title:'GUAGUA URBANA · M2',parent:backWall});
  nightLamp(0,4.45,-1.6,{color:'#eaf4ff',intensity:5.8,distance:14,radius:.16,alwaysOnInside:true,parent:roof});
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
     // The facade should mask the actor after crossing the threshold.
     if(exteriorSets[archetype]&&z<=-3.35)return;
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
