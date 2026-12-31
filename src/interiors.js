import {homeModel} from './home-models.js';
import {enclose,floorColors} from './enclosure.js';
import * as T from '../vendor/three.module.js';

const cream='#ffedc5',oak='#ac6139',walnut='#663b32',metal='#263545',brass='#ecac49';
const themes=[
 ['#237b73','#f8d896','COLMADO LAIA'],
 ['#335e83','#ffebca','FUENTE DE LIBERACIÓN'],
 ['#225b86','#d6d2bd','FERRETERÍA FERNÁNDEZ CUEVAS'],
 ['#a74338','#f4c16e','ALTURA Y CLASE'],
 ['#a43829','#f6cb8e','KANAJO'],
 ['#398881','#f1bb93',''],
 ['#427d97','#f6e5ba',''],
 ['#3a7a52','#e7f0dc','PARQUE LAIA'],
 ['#245484','#e9edf2','BARBERÍA EL CORTE'],
 ['#a64572','#fae4ec','SALÓN BELLA'],
 ['#8f5a34','#f5e1c3','CAFÉ LA ESQUINA'],
 ['#375b78','#dde6ee','OFICINA'],
 ['#523c5e','#cfc6d6','ESTUDIO'],
 ['#4d6e82','#f4e6d4','']
];
export function interior(place,space){
 const id=space==='kitchen'?6:space==='bedroom'?13:place>=6?place+1:place;
 const [accent,wall,title]=themes[id]??themes[0];
 const root=new T.Group(),group=new T.Group(),boxes=[],rounds=[],plants=[],rotors=[];
 function box(color,x,y,z,w,h,d,angle=0){boxes.push([color,x,y,z,w,h,d,angle])}
 function round(color,x,y,z,r,h){rounds.push([color,x,y,z,r,h,r,0])}
 function panel(x,y,z,w,h,paint,angle=0){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=Math.round(1024*h/w);
  const c=cv.getContext('2d');c.scale(cv.width/1000,cv.height/500);
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function text(msg,x,y,size,col,max=960){c.fillStyle=col;c.textAlign='center';c.font='bold '+size+'px Montserrat,Arial';c.fillText(msg,x,y,max)}
  paint(rect,text,c);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map}));
  mesh.position.set(x,y,z);mesh.rotation.y=angle;group.add(mesh);
 }
 function banner(x,y,w,msg){
  panel(x,y,-4.03,w,.78,(r,t)=>{
   r(0,0,1000,500,accent);r(10,26,980,448,brass);r(15,50,970,400,accent);
   t(msg,500,358,290,cream,920);
  });
 }
 function windowAt(x,y,w=2,h=2.5){
  box(walnut,x,y,-4.08,w+.22,h+.24,.16);
  panel(x,y,-3.97,w,h,(r,t,c)=>{
   const sky=c.createLinearGradient(0,0,0,350);
   sky.addColorStop(0,'#5ca9ce');sky.addColorStop(1,'#ffe2ab');
   r(0,0,1000,500,sky);
   c.fillStyle='#fff2bc';c.beginPath();c.ellipse(693,138,86,43,0,0,7);c.fill();
   for(let i=0;i<8;i++){
    const px=i*139,py=225+Math.sin(i*7+x)*54;
    r(px,py,136,340,['#799399','#be8263','#508882'][i%3]);
    r(px-3,py,141,9,'#ffe3b2');
    for(const dx of [18,74])for(const dy of [28,86])r(px+dx,py+dy,39,32,'#435b6b');
   }
   for(let i=0;i<17;i++){
    c.fillStyle=i%2?'#326554':'#599e66';c.beginPath();c.ellipse(i*69,427+Math.cos(i+x)*57,98,72,0,0,7);c.fill();
   }
   for(const dx of [110,215,740]){
    c.fillStyle='#fff6d534';c.beginPath();c.moveTo(dx,0);c.lineTo(dx+60,0);c.lineTo(dx-215,500);c.lineTo(dx-275,500);c.fill();
   }
  });
  for(const s of [-1,0,1])box(metal,x+s*w*.48,y,-3.939,.048,h,.06);
  for(const s of [-1,1])box(cream,x,y+s*.32*h,-3.925,w,.052,.068);
  box(cream,x,y-h/2,-3.88,w+.36,.12,.38);
 }
 function pot(x,z){
  round('#b55438',x,.47,z,.31,.68);round('#e89d6e',x,.76,z,.36,.12);
  for(let i=0;i<8;i++){
   const a=i*2.4;
   plants.push([i%2?'#448356':'#609645',x+.25*Math.sin(a),1.17+(i%3)*.16,z+.21*Math.cos(a),.18,.57,.14,a]);
  }
 }
 function stool(x,z,h=.65){
  round(oak,x,h,z,.41,.14);
  for(const a of [-1,1])for(const b of [-1,1])box(walnut,x+a*.21,h/2,z+b*.21,.086,h,.086);
 }
 function table(x,z,w,d,h){
  box(oak,x,h,z,w,.14,d);box(walnut,x,h-.11,z,w-.06,.1,d-.05);
  for(const a of [-1,1])for(const b of [-1,1])box(walnut,x+a*(w/2-.14),h/2,z+b*(d/2-.14),.12,h,.12);
 }
 function counter(x,z,w){
  box(accent,x,.73,z,w,1.24,.87);box(walnut,x,1.38,z,w+.2,.12,1.04);
  box(brass,x,1.26,z+.45,w,.05,.03);
  for(let i=-w*.5+.15;i<w*.5;i+=.22)box(oak,x+i,.62,z+.44,.13,.92,.035);
  box(metal,x+w*.28,1.56,z,.56,.23,.43);box(metal,x+w*.28,1.83,z,.52,.38,.12);
  box('#93cbbd',x+w*.28,1.83,z+.065,.44,.26,.02);
 }
 function rack(x,w,tools=false){
  box(walnut,x,1.86,-3.87,w,3.46,.24);
  const goods=['#c9442d','#358586','#f2b744','#618844','#efdfb1','#bc573c'];
  for(let j=0;j<5;j++){
   const y=.37+j*.62;
   box(oak,x,y,-3.63,w+.1,.09,.66);
   box(cream,x,y,-3.29,w+.1,.047,.035);
   const count=Math.floor(w/(tools?.5:.265));
   for(let k=0;k<count;k++){
    const px=x-w/2+(k+.5)*w/count,col=goods[(j*2+Math.floor(k/3))%6];
    if(tools){
     round(col,px,y+.26,-3.55,.208,.41);round('#d6dbe0',px,y+.474,-3.55,.223,.04);
     box(cream,px,y+.25,-3.343,.27,.13,.02);
    }else if(j%3===1){
     box(col,px,y+.26,-3.54,.226,.44,.32);box(cream,px,y+.32,-3.37,.19,.13,.02);
     if(id===0){
      box('#c0a88a',px,y+.47,-3.54,.223,.024,.317);
      box('#947954',px,y+.325,-3.357,.105,.017,.006);
     }
    }else{
     round(col,px,y+.23,-3.55,.108,.38);round(id===0?(k%3===0?'#ddc69b':'#667967'):col,px,y+.452,-3.55,.052,.1);
     round(cream,px,y+.23,-3.55,.112,.138);
    }
   }
  }
  for(const a of [-1,1])box(oak,x+a*w/2,1.86,-3.63,.1,3.46,.64);
 }
 const appliances=[];
 function appliance(type,x,y,z,scale=1,on=false){
  const mesh=homeModel(type);
  mesh.position.set(x,y,z);mesh.scale.setScalar(scale);
  group.add(mesh);appliances.push({mesh,on});
 }
 function fridge(x){appliance('fridge',x,.13,-3.44)}
 function art(x,y,w,h){
  box(walnut,x,y,-4.1,w+.16,h+.16,.16);
  panel(x,y,-3.98,w,h,(r,t,c)=>{
   r(0,0,1000,500,'#ffc58d');c.fillStyle='#fff5cc';c.beginPath();c.arc(650,165,109,0,7);c.fill();
   for(let i=0;i<3;i++){
    c.fillStyle=['#84a999','#427e79','#214f58'][i];c.beginPath();c.moveTo(0,500);
    for(let j=0;j<16;j++)c.lineTo(j*70,257+i*77+57*Math.sin(j*.72+i*5));
    c.lineTo(1000,500);c.fill();
   }
  });
 }
 const floor=floorColors(id%7);
 box('#997c64',0,.04,.7,27,.15,23);
 for(let i=-13;i<=13;i++)for(let j=-10;j<=11;j++){
  const woodFloor=id===1||id===5;
  box(floor[Math.abs(i+j)%2],i,.12,j,.991,.012,.991);
  if(woodFloor&&!(id===5&&Math.abs(i)<4&&Math.abs(j-.7)<3))for(const offset of [-.25,0,.25])box(walnut,i,.129,j+offset,.997,.005,.009);
  if(id===6&&(i+j)%2===0)box(accent,i,.13,j,.22,.005,.22);
 }
 if(id===1||id===5){
  const d=id===1?8:4.7,w=id===1?3.71:6.45,col=id===1?'#a4343e':'#386f71';
  box(col,0,.132,.7,w,.006,d);
  for(const a of [-1,1])for(const inset of [.09,.19]){
   box(brass,a*(w/2-inset),.136,.7,.041,.002,d-.15);
   box(brass,0,.136,.7+a*(d/2-inset),w-.15,.002,.041);
  }
 }
 root.add(group);
 batch(boxes.splice(0),new T.BoxGeometry(),root);
 const roof=new T.Group();root.add(roof);
 box('#e2ceb1',0,5.85,.57,16.5,.13,9.94);
 for(const x of [-6,-3,0,3,6])box(walnut,x,5.72,.57,.16,.15,9.94);
 batch(boxes.splice(0),new T.BoxGeometry(),roof);
 box(wall,0,3,-4.34,16.5,6,.25);
 box(accent,0,.92,-4.19,16.5,1.65,.09);
 for(let i=-8;i<=8;i++)box(accent,i,.9,-4.12,.055,1.5,.09);
 box(walnut,0,.22,-4.075,16.5,.16,.18);
 box(brass,0,1.62,-4.116,16.5,.043,.08);
 box(accent,0,4.87,-4.105,16.5,.18,.19);
 for(const y of [1.74,4.69])box(cream,0,y,-4.12,16.5,.11,.16);
 const cutaway=enclose(root,id,accent,wall,group,roof);
 if(id<5||(id>=7&&id<=12))banner(0,4.04,6.5,title);
 if(id===0){
  rack(-1.52,4.67);rack(2.14,2.43);fridge(4.57);counter(-.45,-2.25,6.88);
  windowAt(-5.5,2.55);pot(-4.7,-2.1);
  // Distinct local store counter details: actual shelves, small product tags
  // and candy jars, rather than adding furniture to the acting area.
  // These caps/labels remain inside the existing jar and counter footprint.
  for(let i=0;i<4;i++){
   const x=-1.15+i*.36,col=['#c98a4b','#7ca273','#b96553','#c3ad68'][i];
   round('#b7d3cb',x,1.59,-2.2,.16,.32);
   round(col,x,1.58,-2.2,.144,.26);
   round('#927a54',x,1.77,-2.2,.17,.06);
   box('#f6ead2',x,1.61,-2.047,.20,.128,.014);
   box('#6c7866',x,1.62,-2.036,.12,.015,.008);
  }
  // Small, low contrast department strips above stocked shelves. The
  // prominent original COLMADO LAIA sign remains the focal point.
  for(const [x,w,label] of [[-1.52,4.63,'COMESTIBLES'],[2.14,2.39,'BEBIDAS']]){
   box('#684337',x,3.51,-3.64,w,.18,.14);
   panel(x,3.51,-3.555,Math.min(w-.08,label==='BEBIDAS'?1.18:1.78),.17,(_r,_t,c)=>{
    // Text measured in texture pixels rather than stretched virtual units.
    // Preserve aspect ratio, even on this very wide narrow surface.
    const cw=c.canvas.width,ch=c.canvas.height;c.setTransform(1,0,0,1,0,0);
    c.fillStyle='#684337';c.fillRect(0,0,cw,ch);
    c.fillStyle='#e1caa2';c.textAlign='center';c.textBaseline='middle';
    c.font='bold '+Math.round(ch*.62)+'px Arial';c.fillText(label,cw/2,ch/2,cw*.88);
   });
  }
  // Handwritten-style price notice and receipt board are wall-mounted.
  box('#7e5e40',6.1,3.2,-4.08,.95,1.17,.14);
  panel(6.1,3.2,-3.98,.83,1.03,(r,t,c)=>{
   r(0,0,1000,500,'#eee5cb');r(35,18,930,99,'#46685a');
   t('OFERTAS',500,94,88,'#fff7df');
   const lines=['ARROZ','HABICHUELA','ACEITE','JUGOS'];
   for(let i=0;i<lines.length;i++){
    t(lines[i],365,184+i*73,54,'#42382f',630);
    r(690,164+i*73,195,10,'#ac8964');
   }
  });
  // A worn counter kickboard and small metal corner protectors give the
  // foreground a practical finish without changing its dimensions.
  box('#4f3c30',-.45,.19,-1.794,6.88,.13,.035);
  for(const x of [-3.84,2.94])box('#a7a294',x,.74,-1.79,.045,1.05,.045);
  // Small commodity price tabs and silhouettes share the instanced
  // shelf geometry; no per-frame canvas repaint or additional lights.
  for(const [cx,w] of [[-1.52,4.67],[2.14,2.43]]){
   for(let row=0;row<5;row++){
    const y=.37+row*.62, count=Math.floor(w/.265);
    for(let k=1;k<count;k+=3){
     const x=cx-w/2+(k+.5)*w/count;
     box('#ffe5af',x,y,-3.265,.12,.039,.006);
     box('#6d5944',x,y-.002,-3.259,.065,.012,.006);
    }
   }
  }
 }else if(id===1){
  box('#924431',0,.23,-3.05,7,.21,2.2);box(accent,0,1.99,-4,3.32,3.27,.25);
  box(brass,0,2.54,-3.79,.16,1.98,.12);box(brass,0,2.94,-3.77,1.2,.18,.12);
  box(oak,0,.95,-2.52,1.1,1.4,.62);box(walnut,0,1.69,-2.52,1.41,.14,.82);
  for(const side of [-1,1]){
   windowAt(4.52*side,2.64,1.86,3.25);pot(2.58*side,-2.86);
   for(const z of [-1.94,-.23,1.48]){
    const x=side*5.37;
    table(x,z,3.73,.78,.68);box(oak,x,1.06,z+.35,3.73,.82,.12);
   }
  }
 }else if(id===2){
  rack(-3.63,3.54,true);rack(3.63,3.54,true);
  box('#905839',0,2.08,-3.93,3.53,3.11,.24);
  for(let i=0;i<9;i++){
   const x=-1.45+i*.36;
   box(i%2?brass:'#c53b2a',x,2.68,-3.73,.11,.77,.1);
   box(metal,x,3.06,-3.72,.31,.21,.14);
   round('#819aa6',x,1.42,-3.59,.151,.74);
  }
  counter(0,-2.36,4.67);
  for(let i=0;i<6;i++)round('#a2b2ba',5.81+i*.18,1.66,-2.96,.08,2.75+i*.145);
 }else if(id===3){
  rack(-4.55,3.8);windowAt(.15,2.5,4.09,2.26);fridge(4.35);
  table(0,-2.4,2.13,1.42,1);box('#1f6758',0,1.08,-2.4,2.02,.03,1.27);
  for(let i=0;i<8;i++){
   const x=-.75+i*.21;
   box(cream,x,1.13,-2.31,.18,.059,.33);round(metal,x,1.17,-2.25,.024,.02);
  }
  for(const x of [-1.49,1.49])stool(x,-2.4);pot(2.88,-3.39);
  counter(-4.82,-2.24,3.33);
 }else if(id===4){
  panel(0,2.31,-3.99,3.36,2.37,(r,t)=>{
   r(0,0,1000,500,walnut);r(17,16,966,468,'#243d39');t('MENÚ DEL DÍA',500,137,99,brass);
   ['La bandera','Mofongo','Jugos naturales'].forEach((msg,i)=>t(msg,500,225+88*i,69,cream));
  });
  for(const x of [-3.73,3.73]){
   windowAt(x,2.51,2.6,2.43);table(x,-2.62,2.48,1.42,1.16);
   box('#e1b34e',x,1.26,-2.62,.55,.04,1.48);
   for(const a of [-1,1]){stool(x+a*1.5,-2.61);round(cream,x+a*.72,1.27,-2.59,.34,.04)}
   round(accent,x,1.5,-2.6,.13,.44);
  }
  pot(-6,-2.12);pot(6,-2.12);
 }else if(id===5){
  art(0,2.87,3.01,1.78);
  appliance('fan',-4.76,.13,-2.39,1,true);
  appliance('waterDispenser',5.47,.13,-2.49,1,true);
  box('#175764',0,.55,-3.01,4.88,.8,1.46);box(accent,0,1.23,-3.56,4.84,1.23,.46);
  for(const x of [-1.49,0,1.49])box('#559f98',x,.94,-2.83,1.43,.22,1.15);
  for(const a of [-1,1]){
   box(accent,a*2.32,1,-2.86,.39,.89,1.62);box(brass,a*1.74,1.42,-3.13,.71,.68,.26,a*.21);
   windowAt(4.56*a,2.55);pot(a*3.27,-2.72);
  }
  table(0,-1.68,2.17,.65,.61);
  round('#c14e34',0,.82,-1.68,.29,.31);
  for(let k=0;k<5;k++)plants.push([k%2?'#fcad38':'#dc5736',.19*Math.cos(1.4*k),1,.19*Math.sin(1.4*k)-1.68,.12,.12,.12,0]);
  for(const a of [-1,1])for(let k=0;k<4;k++)
   box(k%2?'#ebd598':'#ffe1b4',a*(3.42+.119*k),2.36,-3.72,.125,3.18,.13);
 }else if(id===6){
  fridge(-4.17);windowAt(0,2.86,2.79,1.77);
  box(metal,0,1.63,-3.34,1.63,.05,.71);
  round('#b6bebd',0,1.91,-3.72,.053,.63);box('#b6bebd',0,2.2,-3.53,.1,.12,.41);
  for(let j=0;j<4;j++){
   round([brass,'#a55538','#98784d',cream][j],-2.79+j*.37,1.88,-3.38,.157,.57);
   round(walnut,-2.79+j*.37,2.18,-3.38,.17,.071);
  }
  for(const [x,w] of [[-.63,5],[4.87,2]]){
   box(walnut,x,.81,-3.46,w,1.4,1.25);
   box(cream,x,1.54,-3.46,w,.13,1.38);
  }
  for(let j=0;j<9;j++){
   const x=-2.63+j;if(j===5||j===6)continue;
   box(accent,x,.85,-2.8,.96,1.21,.08);box(brass,x,1.23,-2.72,.32,.05,.06);
   if(Math.abs(x)>1.7){box(oak,x,3.34,-3.81,.94,1.47,.67);box(cream,x+.28,3.17,-3.46,.05,.36,.08)}
  }
  appliance('stove',2.87,.13,-3.45,1.04);
  appliance('pot',2.39,1.72,-3.15,.78);
  appliance('microwave',4.69,1.605,-3.36,1,true);
  appliance('blender',-1.28,1.605,-3.36,.76);
  appliance('dishRack',1.29,1.605,-3.36,.89);
  appliance('gasTank',-5.88,.13,-3.37);
 }else if(id===7){
  // Glorieta del Parque
  for(const x of [-4.5,0,4.5])windowAt(x,2.55,2.6,2.45);
  for(const x of [-2.8,2.8]){table(x,-2.35,2.2,1.2,.92);stool(x-1.2,-2.35);stool(x+1.2,-2.35);}
  pot(-5.6,-2.2);pot(5.6,-2.2);
 }else if(id===8||id===9){
  // Barbería / Salón Bella
  for(const x of [-3.6,0,3.6]){
   box(walnut,x,2.45,-4.06,1.95,2.1,.12);
   box('#8ebbc7',x,2.45,-3.98,1.72,1.86,.06);
   box(oak,x,1.2,-3.65,2,.14,.8);
   stool(x,-2.3,.74);box(accent,x,1.08,-2.65,.62,.62,.14);
  }
  pot(-5.8,-2.4);pot(5.8,-2.4);
 }else if(id===10){
  // Café La Esquina
  counter(-2.4,-2.35,4.8);
  appliance('coffeeMaker',-4,1.44,-2.36,1,true);
  appliance('fruitBowl',-2.64,1.44,-2.36);
  rack(-2.4,4.2);
  windowAt(3.4,2.55,3.2,2.3);
  table(3.4,-2.3,2.2,1.3,1.05);stool(2.1,-2.3);stool(4.7,-2.3);
  pot(5.7,-2.2);
 }else if(id===11){
  // Oficina
  windowAt(-3.6,2.6,2.8,2.3);
  rack(3.8,3.2);
  table(0,-2.35,3.4,1.3,1.05);
  box(metal,0,1.52,-2.55,1.05,.68,.08);box('#7bc4d8',0,1.52,-2.5,.92,.55,.03);
  stool(0,-1.4,.68);pot(-5.6,-2.3);
 }else if(id===12){
  // Estudio / Sótano
  art(0,2.55,3.4,1.9);
  box('#2b2434',-3.6,1.35,-3.2,1.2,2.4,1.1);box('#2b2434',3.6,1.35,-3.2,1.2,2.4,1.1);
  round(brass,-3.6,1.75,-2.62,.35,.06);round(brass,3.6,1.75,-2.62,.35,.06);
  box(accent,0,.55,-2.7,4.2,.75,1.35);box(walnut,0,1.15,-3.25,4.2,1.1,.35);
  pot(-5.5,-2.2);pot(5.5,-2.2);
 }else{
  // Habitación / Cuarto (Casa · C. M4)
  windowAt(-3.8,2.65,2.4,2.1);art(2.6,2.8,2.3,1.5);
  box(walnut,.6,.45,-2.7,3.4,.52,2.2);box(cream,.6,.78,-2.7,3.25,.28,2.05);
  box(accent,.6,.84,-2.2,3.25,.2,1.15);
  box('#fff8e6',-.45,.96,-3.45,.92,.22,.56);box('#fff8e6',1.65,.96,-3.45,.92,.22,.56);
  box(oak,-1.75,.55,-3.2,.85,.85,.75);round(brass,-1.75,1.25,-3.2,.24,.45);
  pot(4.6,-2.5);
 }
 const fixtureStart=rounds.length;
 for(const x of [-3,3]){
  round(metal,x,4.95,-1.85,.022,2.05);
  round(accent,x,3.99,-1.85,.39,.22);round('#ffde96',x,3.84,-1.85,.31,.09);
 }
 // Warm architectural wall sconces along the back wall flanks
 for(const sx of [-6.4,6.4]){
  box(metal,sx,2.88,-4.11,.16,.38,.12);
  box('#ffdfa0',sx,3.02,-4.02,.22,.28,.14);
 }
 if(id!==1){
  const fan=new T.Group();fan.position.set(0,4.37,-.77);roof.add(fan);
  round(metal,0,5.36,-.77,.04,2);round(walnut,0,4.35,-.77,.18,.25);
  for(let j=0;j<3;j++){
   const blade=new T.Mesh(new T.BoxGeometry(1.16,.052,.225).translate(.69,0,0),new T.MeshLambertMaterial({color:oak}));
   blade.rotation.y=j*2*Math.PI/3;fan.add(blade);
  }
  rotors.push(fan);
 }
 function batch(data,geo,parent=group){
  if(!data.length)return;
  const mesh=new T.InstancedMesh(geo,new T.MeshLambertMaterial(),data.length),o=new T.Object3D();
  data.forEach(([color,x,y,z,w,h,d,a],i)=>{
   o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.z=a; o.updateMatrix();
   mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(color));
  });
  parent.add(mesh);
 }
 batch(rounds.splice(fixtureStart),new T.CylinderGeometry(1,1,1,12),roof);
 batch(boxes,new T.BoxGeometry());batch(rounds,new T.CylinderGeometry(1,1,1,12));batch(plants,new T.SphereGeometry(1,8,5));
 return {group:root,update(t,power,camera){
  cutaway(camera);
  for(const {mesh,on} of appliances)mesh.updateHome(t,on&&power>.08);
  const spin=power>.08?t*4:0;
  for(const rotor of rotors)rotor.rotation.y=spin;
 }};
}
