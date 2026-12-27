import * as T from '../vendor/three.module.js';

// Painted, walkable arena floor. The thin layer sits just above the base slab.
function court(parent,mode,accent){
 const cv=document.createElement('canvas');cv.width=1536;cv.height=1024;
 const c=cv.getContext('2d');
 c.scale(128,128);c.translate(6,4);
 const white='#ffefca';
 if(mode==='warehouse'){
  c.fillStyle='#3b424a';c.fillRect(-6,-4,12,8);
  c.fillStyle='#454d56';c.fillRect(-5.3,-3.3,10.6,6.6);
  // Subtle concrete slab joints
  c.fillStyle='rgba(12,18,24,.28)';
  for(let x=-5;x<=5;x+=1.25)c.fillRect(x,-3.3,.025,6.6);
  for(let z=-3;z<=3;z+=1.5)c.fillRect(-5.3,z,10.6,.025);
  // Yellow/black industrial hazard perimeter border
  c.save();c.strokeStyle='#efb43c';c.lineWidth=.14;c.strokeRect(-5.1,-3.1,10.2,6.2);
  c.strokeStyle='#1c232b';c.setLineDash([.32,.32]);c.lineWidth=.12;c.strokeRect(-5.1,-3.1,10.2,6.2);
  c.restore();
  // Tactical zone lines & center emblem
  c.strokeStyle='rgba(255,235,180,.55)';c.lineWidth=.04;
  c.beginPath();c.moveTo(0,-3.02);c.lineTo(0,3.02);c.stroke();
  c.beginPath();c.arc(0,0,1.45,0,Math.PI*2);c.stroke();
  c.font='900 .72px Arial';c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='rgba(255,212,112,.45)';c.fillText('SECTOR M2',0,0);
 }else{
  const gym=mode==='fightClub';
  const base=gym?'#28616a':'#306c71';
  c.fillStyle=base;c.fillRect(-6,-4,12,8);
  c.fillStyle=gym?'#1c414d':'#bd5841';
  c.fillRect(-5.5,-3.5,11,7);
  c.fillStyle=gym?'#2c6671':'#36777c';
  c.fillRect(-5.16,-3.16,10.32,6.32);
  for(let i=0;i<2;i++){
   c.strokeStyle=i?white:accent;c.lineWidth=i?.035:.09;
   c.strokeRect(-5.1+i*.14,-3.1+i*.14,10.2-i*.28,6.2-i*.28);
   c.beginPath();c.arc(0,0,1.72+i*.15,0,Math.PI*2);c.stroke();
  }
  c.fillStyle=accent;
  for(const s of [-1,1]){
   c.save();c.scale(s,s);
   for(let i=-2;i<=2;i++)c.fillRect(2.12+i*.23,-.045,.14,.09);
   c.beginPath();c.moveTo(4.94,-2.94);c.lineTo(3.95,-2.94);c.lineTo(4.94,-1.95);c.fill();
   if(!gym){
    c.strokeStyle=white;c.lineWidth=.05;c.beginPath();c.arc(4.95,0,2.15,Math.PI/2,Math.PI*1.5);c.stroke();
   }
   c.restore();
  }
  c.font='italic 900 1.35px Arial';c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='#184450';c.fillText('M2',.025,.125);
  c.fillStyle=white;c.fillText('M2',0,.05);
  c.fillStyle='rgba(10,26,41,.2)';
  for(let x=-5;x<=5;x++)c.fillRect(x,-3.19,.012,6.38);
  for(let z=-3;z<=3;z++)c.fillRect(-5.19,z,10.38,.012);
 }
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const mat=new T.Mesh(new T.PlaneGeometry(12,8),new T.MeshLambertMaterial({map}));
 mat.rotation.x=-Math.PI/2;mat.position.y=.143;parent.add(mat);
}

function badge(parent){
 const cv=document.createElement('canvas');cv.width=1024;cv.height=1024;
 const c=cv.getContext('2d');c.translate(512,512);
 const disk=(r,color)=>{c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()};
 disk(498,'#142636');disk(483,'#f2ab45');disk(462,'#193748');disk(380,'#f3c063');
 for(let i=0;i<24;i++){
  c.rotate(Math.PI/12);c.fillStyle='#e57a3d';c.beginPath();c.moveTo(0,0);c.lineTo(0,-380);c.lineTo(48,-376);c.fill();
  c.fillStyle='#f9daa4';c.fillRect(-5,-444,10,38);
 }
 disk(252,'#d44334');
 c.fillStyle='#142636';c.fillRect(-470,-123,940,263);
 c.fillStyle='#fff1cf';c.textAlign='center';c.font='italic 900 232px Arial';c.fillText('LAIA',-12,88);
 c.font='900 82px Arial';c.fillText('CLUB',0,-175);c.fillText('M2',0,236);
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
 const sign=new T.Mesh(new T.PlaneGeometry(2.93,2.93),new T.MeshLambertMaterial({map,transparent:true,alphaTest:.4}));
 sign.position.set(0,3.17,-3.97);parent.add(sign);
}

function scoreboardSign(parent,title,sub,y,z,accent='#ffbd47',w=3.4,h=.85){
 const cv=document.createElement('canvas');cv.width=768;cv.height=192;
 const c=cv.getContext('2d');
 c.fillStyle='#121f2b';c.fillRect(0,0,768,192);
 c.strokeStyle=accent;c.lineWidth=10;c.strokeRect(8,8,752,176);
 c.textAlign='center';c.textBaseline='middle';
 c.font='900 68px Montserrat,Arial';c.fillStyle=accent;c.fillText(title,384,74,710);
 c.font='700 34px Montserrat,Arial';c.fillStyle='#e6f2f8';c.fillText(sub,384,142,700);
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
 mesh.position.set(0,y,z);parent.add(mesh);
}

export function buildArena({root,backWall,archetype,box,cyl,sph,rand,spec,skyline}){
 const steel='#192b3c',cream='#ffdf99',gold=spec.accent;
 court(root,archetype,gold);

 if(archetype==='fightClub'){
  const back=(col,x,y,z,w,h,d)=>box(col,x,y,z,w,h,d,0,'back');
  for(let j=0;j<22;j++)for(let i=-11;i<=11;i++){
   back(['#774340','#864b40','#914f42','#824a45'][Math.floor(rand()*4)],.82*i+.41*(j%2),.24+j*.26,-4.12,.805,.245,.08);
  }
  back('#143646',0,.81,-4,18,1.35,.16);
  for(const y of [1.31,1.47])back(gold,0,y,-3.91,18,.055,.05);
  for(const side of [-1,1]){
   for(const i of [2.02,5.69,8.42]){
    back(steel,i*side,2.9,-3.89,.23,5.82,.36);
    back('#495564',i*side,2.9,-3.67,.29,5.82,.08);
   }
   for(let i=0;i<6;i++)for(let j=0;j<5;j++){
    back(['#efb777','#fddf98','#bbdbca','#82bdd0','#5294b4'][j],side*(2.53+i*.52),1.98+j*.58,-4,.49,.54,.14);
   }
   for(const y of [1.64,4.65])back(steel,3.88*side,y,-3.87,3.62,.14,.32);
   for(const y of [4.95,5.17])back('#b97545',4.35*side,y,-3.82,8.7,.11,.11);
   // Leather training bags and suspension straps, outside the active lane.
   const x=4.28*side,col=side>0?'#1f6da0':'#bf3938';
   cyl(steel,x,4.4,-2.42,.032,2.76,'back');
   cyl(col,x,1.92,-2.42,.395,2.32,'back');
   for(const y of [.85,2.68,3.02])cyl(steel,x,y,-2.42,.408,.14,'back');
   cyl(cream,x,2.48,-2.42,.402,.06,'back');
   // Corner ring posts & padded turnbuckles framing the far corners of the mat
   cyl(steel,5.25*side,.92,-3.22,.11,1.56,'back');
   cyl(side>0?'#226ea3':'#c93d3b',5.25*side,1.02,-3.22,.16,.92,'back');
   // Wooden corner gym bench against far wing
   back('#8e5636',6.6*side,.46,-3.35,1.8,.12,.52);
   for(const dx of [-.7,.7])back(steel,6.6*side+dx,.24,-3.35,.08,.44,.44);
   for(let k=0;k<3;k++){
    const y=.68+k*.34;
    back(k===2?'#e2553e':cream,4.23*side,y,-3.32,8.46,.039,.039);
   }
   for(const z of [-3,-.3,2.4]){
    if(side===1)box(steel,0,5.46,z,17.6,.34,.26,0,'roof');
    box(cream,side*2.6,5.23,z,3.6,.1,.34,0,'roof');
   }
  }
  badge(backWall);
  scoreboardSign(backWall,'ROUND 01','LAIA FIGHT CLUB · M2',4.66,-3.94,'#ffbd47',2.65,.62);
 }else if(archetype==='warehouse'){
  // Tactical Industrial Warehouse: steel trusses, skylights, perimeter containers & crates
  const back=(col,x,y,z,w,h,d)=>box(col,x,y,z,w,h,d,0,'back');
  for(let i=-16;i<=16;i++){
   back(i%2?'#444d56':'#3d454e',i*.54,2.9,-4.12,.52,5.8,.08);
  }
  // Yellow-black hazard wainscot stripe along back wall
  back('#242c34',0,.62,-4.02,18,.98,.14);
  for(let i=-11;i<=11;i++)back(i%2?'#efb43c':'#1a2229',i*.78,1.14,-3.94,.76,.14,.06);
  // Heavy steel I-beam columns framing the center sign & upper industrial skylights
  for(const cx of [-7.2,-3.6,3.6,7.2]){
   back(steel,cx,2.9,-3.85,.34,5.8,.42);
   back('#586674',cx,2.9,-3.63,.42,5.8,.08);
  }
  for(const sx of [-5.4,-1.8,1.8,5.4]){
   back('#8ecae6',sx,4.35,-4.04,2.8,1.25,.08);
   back(steel,sx,4.35,-3.98,2.9,.08,.12);
   back(steel,sx,4.35,-3.98,.08,1.3,.12);
  }
  // Perimeter stacked cargo containers & barrels (strictly outside center tactical lane!)
  back('#b54b38',-6.2,1.25,-2.95,3.2,2.25,1.5);
  back('#2b6b84',6.2,1.25,-2.95,3.2,2.25,1.5);
  for(let k=-1;k<=1;k++){
   back('#923a2b',-6.2+k*.9,1.25,-2.18,.12,2.05,.08);
   back('#215266',6.2+k*.9,1.25,-2.18,.12,2.05,.08);
  }
  for(const bx of [-4.2,-3.55,3.6,4.25]){
   cyl(bx<0?'#cc5c34':'#2d7491',bx,.58,-3.1,.28,.88,'back');
   cyl('#efb43c',bx,.58,-3.1,.29,.12,'back');
  }
  // Overhead industrial steel rafters + warm sodium pendant lights
  for(const z of [-2.8,0,2.8]){
   box(steel,0,5.45,z,17.8,.28,.24,0,'roof');
   for(const lx of [-4.5,0,4.5]){
    cyl(steel,lx,5.02,z,.05,.72,'roof');
    cyl('#293642',lx,4.64,z,.38,.22,'roof');
    cyl('#ffe094',lx,4.52,z,.3,.08,'roof');
   }
  }
  scoreboardSign(backWall,'SECTOR M2 · ALMACÉN','ZONA DE COMBATE TÁCTICO',3.12,-3.92,'#f6b846');
 }else{
  // Rooftop Arena: parapet, rail, corner floodlight towers, HVAC units & 3-layer city skyline
  for(const s of [-1,1]){
   box(steel,0,.43,s*5.4,16.4,.57,.29);
   box('#68858a',0,.745,s*5.4,16.5,.085,.34);
   for(const y of [1.02,1.4])box(steel,0,y,s*5.4,16.5,.064,.064);
   for(let i=-6;i<=6;i++)box(steel,i*1.35,1.05,s*5.4,.072,.84,.072);
   box(steel,s*8.1,.5,0,.25,.86,10.8);
   // Rooftop HVAC vent units & access hatch tucked near outer wings
   box('#536574',s*6.8,.62,-3.9,1.65,.95,1.15);
   box('#2d3a46',s*6.8,.68,-3.3,1.25,.55,.06);
   for(const z of [-4.5,4.5]){
    const x=6.6*s;
    cyl(steel,x,2.58,z,.082,5);
    box(steel,x,4.92,z,1.5,.62,.2);
    for(let i=0;i<4;i++)for(const j of [-1,1])box(cream,x+(i-1.5)*.35,4.92+j*.14,z-Math.sign(z)*.11,.28,.21,.06,z>0?'southLit':'northLit');
   }
   const points=[];
   for(let i=-19;i<=19;i++){
    const x=i*.34,y=3.56+.0035*i*i;
    points.push(new T.Vector3(x,y,s*4.5));
    if(i%2===0)sph(i%4===0?cream:'#ff9152',x,y-.082,s*4.5,.064,.09,.064,s>0?'southLit':'northLit');
   }
   const wire=new T.TubeGeometry(new T.CatmullRomCurve3(points),40,.017,5,false);
   skyline[s>0?'south':'north'].add(new T.Mesh(wire,new T.MeshBasicMaterial({color:steel})));
  }
  scoreboardSign(skyline.north,'M2 ARENA · AZOTEA','VISTA URBANA',2.25,-5.35,'#ff9e4a');
  for(const side of [-1,1])for(let layer=0;layer<3;layer++)for(let i=-10;i<=10;i++){
   const x=i*3.6+rand()*1.3,z=side*(10+layer*6+rand()*2);
   const top=.8+rand()*(3.3+layer*3.2),w=2.8+rand()*.86;
   const group=side>0?'south':'north';
   box(['#38697a','#644967','#3e495e','#254159','#96585a'][Math.floor(rand()*5)],x,top/2,z,w,top,3.2,0,group);
   box(steel,x,top,z,w+.14,.16,3.4,0,group);
   if(i%3===0){
    cyl('#293b50',x,top+.66,z,.68,1.29,group);
    for(const dy of [.18,.92,1.3])cyl('#435067',x,top+dy,z,.71,.086,group);
   }
   for(let j=0;j<4;j++)for(let y=top-.55;y>.3;y-=.87){
    const lit=rand()>.61;
    box(lit?(j%2?'#ffce88':'#ee824b'):'#203449',x+(j-1.5)*.7,y,z-side*1.61,.43,.45,.055,0,lit?group+'Lit':group);
   }
  }
 }
}
