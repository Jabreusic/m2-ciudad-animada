import * as THREE from '../vendor/three.module.js';

const ivory='#fff0cc', navy='#203749', red='#dc4838', blue='#174f88';
const colors=['#ee9078','#60c6ba','#e8af58','#9dafdf','#80bc88','#e58b99'];

// Draw small architectural details together on a single plane per floor.
function paintFloor(c,type,wall,base,number,place){
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 function line(points,col,width){
  c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);
  c.lineWidth=width;c.strokeStyle=col;c.stroke();
 }
 function text(str,x,y,size,col,max=910){
  c.fillStyle=col;c.font='900 '+size+'px Arial';c.textAlign='center';c.fillText(str,x,y,max);
 }
 function grille(x,y,w,h){
  rect(x,y,w,8,ivory);rect(x,y+h-8,w,8,ivory);
  const n=Math.round(w/54),step=w/n;
  for(let i=0;i<=n;i++)rect(x+i*step-3,y,6,h,ivory);
  for(let i=0;i<n;i++){
   const a=x+i*step,b=y+h*.48;
   line([[a,b],[a+step/2,b-43],[a+step,b],[a+step/2,b+43],[a,b]],ivory,5);
  }
 }
 function windowAt(x,y,w,h){
  rect(x-14,y-14,w+28,h+28,ivory);rect(x,y,w,h,navy);
  for(let j=10;j<h-6;j+=19)rect(x+6,y+j,w-12,12,'#668d94');
  grille(x,y,w,h);rect(x-20,y+h+8,w+40,16,base);
 }
 function flag(x,y,w){
  const h=w*.66;
  rect(x,y,w,h,'white');
  for(let i=0;i<4;i++)rect(x+i%2*w*.56,y+Math.floor(i/2)*h*.59,w*.44,h*.41,i===0||i===3?blue:red);
  rect(x+w*.46,y+h*.43,w*.08,h*.14,'#376343');
 }
 rect(0,0,1000,600,wall);rect(0,435,1000,165,base);rect(0,425,1000,10,ivory);
 rect(0,0,1000,32,'#17233033');
 if(type==='casa'){
  for(let i=0;i<14;i++){
   const x=58+i*64;
   rect(x,49,58,51,ivory);rect(x+7,56,44,37,base);
   line([[x+7,74],[x+29,56],[x+51,74],[x+29,93],[x+7,74]],ivory,6);
  }
  rect(378,142,244,458,ivory);rect(392,156,216,444,navy);
  for(let i=0;i<4;i++)rect(407+i%2*96,174+Math.floor(i/2)*207,89,195,base);
  grille(395,159,210,422);
  windowAt(79,194,227,217);windowAt(694,194,227,217);
  rect(632,158,62,38,navy);text(String(number),663,187,30,ivory,58);
  return;
 }
 const shop=type==='colmado',barber=type==='barbería';
 if(shop&&place===1){
  rect(22,24,956,143,ivory);rect(32,34,936,123,base);
  text('IGLESIA FUENTE DE LIBERACIÓN',500,92,56,ivory);
  text('CENTRAL',500,139,42,ivory);
  for(const x of [156,844]){
   rect(x-92,253,184,260,ivory);rect(x-80,264,160,236,base);
   rect(x-10,282,20,186,ivory);rect(x-59,334,118,21,ivory);
  }
  rect(304,234,392,366,ivory);rect(318,248,364,352,navy);
  for(const x of [332,508]){rect(x,263,160,337,'#874838');rect(x+15,283,130,204,'#ad6c4b')}
  rect(466,435,16,64,ivory);rect(517,435,16,64,ivory);return;
 }
 const sign=shop?(['COLMADO LAIA','','FERRETERÍA FERNÁNDEZ CUEVAS','COLMADO ALTURA Y CLASE','KANAJO'][place]??'COLMADO RUTA 12'):barber?'BARBERÍA EL CORTE':type==='salón'?'SALÓN BELLA':'CAFÉ LA ESQUINA';
 rect(20,14,960,147,ivory);rect(29,23,942,129,base);
 rect(42,34,916,6,'#ffce58');rect(42,135,916,6,'#ffce58');
 text(sign,505,117,86,navy,shop?735:860);text(sign,501,112,86,ivory,shop?735:860);
 if(shop){flag(48,61,82);flag(870,61,82)}
 rect(57,209,886,391,ivory);rect(72,224,856,376,navy);
 if(shop||type==='café'){
  for(let j=0;j<4;j++){
   const y=297+j*70;
   for(let i=0;i<20;i++){
    const x=89+i*42,col=['#cc5935','#dfb546','#4ba38a','#b8d9cd','#f38859'][(i*7+j*3+Math.floor(i/3))%5];
    if(place===2){rect(x+1,y-47,32,47,col);rect(x,y-53,34,7,ivory)}
    else{rect(x+9,y-53,10,18,col);rect(x+2,y-38,24,38,col)}rect(x+2,y-30,24,16,ivory);
   }
   rect(72,y,856,10,'#c98148');
  }
  rect(89,225,225,375,'#132737');grille(93,228,93,370);
  rect(323,403,605,197,base);rect(316,395,620,21,ivory);
  text(shop?(place===2?'PINTURAS  •  HERRAMIENTAS':place===4?'COMEDOR  •  CAFETERÍA':'HIELO  •  PAN  •  RECARGAS'):'JUGOS  •  EMPANADAS',623,496,44,ivory,555);
  rect(348,526,554,6,'#ffca61');
 }else{
  rect(94,242,232,358,'#416579');rect(350,242,550,293,'#699398');
  line([[398,499],[588,262]],'#87b2b7',46);line([[474,499],[664,262]],'#87b2b7',15);
  rect(350,327,550,105,base);text(barber?'CORTES Y BARBA':'UÑAS Y PEINADOS',625,395,46,ivory,516);
  if(barber)for(let i=0;i<10;i++)line([[117,289+i*26],[166,264+i*26]],[red,ivory,blue,ivory][i%4],25);
  rect(284,386,12,56,ivory);
 }
}

export function createBarrio({group,config,cube,add,cyl,matte,random}){
 const white=matte(ivory), iron=matte(navy), leaves=matte('#37765b');
 function floor(x,w,y,h,type,wall,base,id){
  const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=600;
  paintFloor(canvas.getContext('2d'),type,wall,base,id,config.setting==='laia'?config.place:-1);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshLambertMaterial({map}));
  panel.position.set(x,y+h/2,-3.18);group.add(panel);
 }
 function plant(x,y,z){
  add(cyl,matte('#c86442'),x,y+.17,z,.41,.34,.41);
  for(let i=-1;i<=1;i++){
   const leaf=add(cyl,leaves,x+i*.13,y+.52,z,.14,.54,.14);
   leaf.rotation.z=-i*.48;
  }
 }
 function block(x,w,id,type){
  const home=type==='casa', shop=type==='colmado';
  const wall=shop?config.palette.wall:colors[(id+Math.floor(random()*3))%colors.length];
  const place=shop&&config.setting==='laia'?config.place:-1;
  const base=shop?(['#146764','#395177','#1c5891','#8e3a29','#ae4929'][place]??'#146764'):type==='barbería'?'#255083':type==='salón'?'#923f63':['#217877','#974c42','#385e78'][id%3];
  const upper=(shop&&place!==1)||id%3===1, h=shop?(place===1?4.2:3.7):home?3.12:3.43, roof=h+(upper?2.85:0);
  cube(matte(wall),x,roof/2,-6.2,w,roof,6);
  floor(x,w,.12,h-.12,type,wall,base,10+id);
  cube(white,x,h,-2.91,w+.06,.16,.88);
  cube(matte(base),x,.175,-2.76,w,.11,.87);
  if(home){
   for(const side of [-1,1]){
    const px=x+side*(w/2-.15);
    cube(white,px,h/2,-2.61,.19,h,.19);
    cube(matte(base),px,.52,-2.61,.29,.72,.29);
    cube(white,x+side*w*.324,.94,-2.61,w*.31,.11,.16);
    for(let j=0;j<6;j++)add(cyl,white,x+side*w*(.18+j*.052),.57,-2.61,.095,.69,.095);
   }
   plant(x-w*.39,.23,-2.35);
  }else{
   const stripe=matte(shop&&place<=0?config.palette.accent:base);
   for(let j=0;j<14;j++){
    const px=x+w*((j+.5)/14-.5),mat=j%2?white:stripe;
    cube(mat,px,h*.705,-2.69,w/14,.09,1.04).rotation.x=.19;
    cube(mat,px,h*.705-.16,-2.18,w/14,.17,.07);
   }
   plant(x+w*.46,.12,-2.19);
  }
  if(upper){
   floor(x,w,h,2.85,'casa',wall,base,110+id);
   cube(white,x,h+.06,-2.72,w,.14,1.06);
   for(let j=0;j<=16;j++)cube(white,x+w*(j/16-.5),h+.58,-2.22,.05,.94,.05);
   cube(matte(base),x,h+1.06,-2.22,w+.06,.11,.12);
   plant(x+w*.34,h+.13,-2.66);
  }
  cube(matte(config.palette.roof),x,roof+.12,-6.1,w+.09,.24,6.42);
  if(place===1){
   cube(white,x,roof+.83,-3.35,.17,1.6,.17);cube(white,x,roof+1.07,-3.35,.87,.17,.17);
  }else if(id%2===0){
   const tx=x-w*.28;
   add(cyl,iron,tx,roof+.87,-4.3,1.17,1.3,1.17);
   for(const dy of [.39,1.24,1.49])add(cyl,matte('#374554'),tx,roof+dy,-4.3,1.24,.08,1.24);
   add(cyl,iron,tx,roof+1.57,-4.3,.73,.13,.73);
  }
 }
 const place=config.setting==='laia'?config.place:-1;
 const width=place===1||place===2||place===3?7.7:place===6||place===10||place===11?8.2:6.1;
 if(place===6){
  // Parque y Cancha exterior: green lawn, stone walkway, benches, trees & basketball hoop
  cube(matte('#4a8756'),-1.4,.16,-6.2,width+1.4,.14,6.4);
  cube(matte('#c8c1ae'),-1.4,.18,-3.1,width+1.4,.16,.7);
  cube(matte('#2e7978'),-1.4,.21,-6.4,5.6,.06,4.2);
  cube(white,-1.4,.25,-4.35,5.6,.03,.08);
  // Basketball hoop
  add(cyl,iron,-1.4,1.9,-8.1,.18,3.6,.18);
  cube(white,-1.4,3.35,-7.92,1.5,.95,.09);
  cube(matte('#dc5838'),-1.4,3.12,-7.65,.55,.08,.48);
  // Park benches & lush trees
  for(const bx of [-3.4,.6]){
   cube(matte('#8a5233'),bx,.54,-2.5,1.65,.12,.48);
   cube(matte('#8a5233'),bx,.86,-2.72,1.65,.46,.09);
   for(const s of [-.65,.65])cube(iron,bx+s,.32,-2.5,.1,.52,.44);
  }
  for(const tx of [-5.1,2.3]){
   add(cyl,matte('#764f3c'),tx,1.35,-4.4,.36,2.5,.36);
   add(cyl,leaves,tx,3.1,-4.4,2.1,1.8,2.1);
  }
 }else if(place===10){
  // Parada de Guaguas exterior: bus stop shelter on the sidewalk in front of the facade
  block(-1.4,width,0,'casa');
  cube(matte('#36688d'),-1.4,2.85,-2.35,4.6,.16,1.35);
  cube(matte('#7db1c4'),-1.4,1.45,-2.95,4.3,2.55,.08);
  for(const sx of [-3.55,.75])cube(iron,sx,1.5,-2.35,.13,2.65,.13);
  cube(matte('#d89c4f'),-1.4,.58,-2.52,3.4,.12,.48);
  // Route 22 stop pole & sign
  add(cyl,iron,1.55,1.65,-2.05,.12,3.1,.12);
  cube(matte('#245a88'),1.55,2.9,-2.05,.82,.65,.1);
  cube(white,1.55,2.9,-1.98,.64,.16,.04);
 }else if(place===11){
  // Callejón Norte: moody brick alley walls, warm string lights & crates
  cube(matte('#5a4350'),-1.4,2.8,-6.2,width,5.6,6);
  cube(matte('#3e2f3d'),-1.4,.6,-3.14,width,1.2,.12);
  // Mural stripe & painted graffiti accent
  cube(matte('#d96846'),-2.4,2.1,-3.12,2.6,1.4,.08);
  cube(matte('#45b3a8'),.2,2.4,-3.12,2.2,1.1,.08);
  // Overhead string lights
  for(let k=0;k<7;k++){
   const lx=-4.8+k*1.12, ly=3.9-.35*Math.sin((k/6)*Math.PI);
   cube(matte('#ffe28a'),lx,ly,-2.45,.16,.2,.16);
  }
  cube(matte('#485865'),-4.2,.58,-2.4,1.15,1.05,.92);
  cube(matte('#a46c45'),1.6,.42,-2.45,.82,.72,.75);
 }else{
  const heroType=place===5?'casa':place===7?'barbería':place===8?'salón':place===9?'café':'colmado';
  block(-1.4,width,0,heroType);
 }
 for(const dir of [-1,1]){
  let edge=-1.4+dir*width/2;
  const types=dir<0?['casa','salón','casa','café','casa']:['casa','barbería','casa','café','casa'];
  for(const [i,type] of types.entries()){
   const w=4.8+random()*1.4;
   block(edge+dir*(w/2+.12),w,2*i+(dir<0?1:2),type);
   edge+=dir*(w+.12);
  }
 }
}

