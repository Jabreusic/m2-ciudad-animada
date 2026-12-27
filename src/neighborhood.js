import {zones} from './zones.js';
import * as T from '../vendor/three.module.js';

// Coordinates traced by eye on the supplied 806 x 591 view. North is up.
export const streets=[
 [15,'M381 -510 L374 38 L367 142 L365 268 L365 395 L360 570 L354 1100'],
 [15,'M45 1100 L52 470 Q55 300 66 284 Q91 235 148 178 L212 115 Q245 83 284 76 L364 64'],
 [10,'M182 -50 L246 87 Q282 122 275 235 L284 399 L276 578 L272 1100'],
 [12,'M-260 369 L40 101 L139 16 L218 -64'],
 [10,'M-95 5 L120 207 M-88 140 L70 271'],
 [11,'M-270 485 L55 468 L156 467 L214 473 L279 469'],
 [14,'M-340 579 L51 574 L278 580 L360 580 L532 571 L633 553 L779 548 L1100 547'],
 [14,'M364 195 L445 201 L550 206 L664 209 L777 228 L1080 222'],
 [11,'M668 -510 L663 20 L666 144 L664 209 L641 350 L638 460 L635 558 L621 1100'],
 [15,'M786 -510 L778 112 L771 223 L762 337 L758 477 L754 1100'],
 [9,'M365 411 L419 412 L504 393 L577 373 L644 347'],
 [8,'M365 294 L460 272 L554 258 L545 205 M554 258 L571 373'],
 [8,'M367 133 L431 125 L482 111 L564 90 L666 82'],
 [8,'M526 206 L501 110 L477 -70 M555 85 L587 207'],
 [7,'M642 415 L765 406 M649 309 L762 306 M121 465 L126 572 M207 472 L210 577'],
 [7,'M203 470 L209 333 L194 233 L216 190 L198 131 M80 249 L126 268 L201 261'],
 [7,'M-230 812 L1020 836 M-240 991 L1060 1004 M-240 -278 L950 -262 M-200 -422 L1030 -437'],
 [7,'M180 -500 L193 -76 M510 571 L519 1080 M130 575 L119 1080 M589 -500 L581 -81'],
 [7,'M-220 665 L1110 650 M-250 -88 L1080 -106 M-60 266 L-64 704 M862 -190 L885 860']
];
const landmarks=zones.map(z=>[...z.point,z.name,z.color]);
const names=[[368,361,'Calle 1ª',-1.55],[57,393,'C. 2da',-1.53],[198,127,'C. 2da',-.76],
 [282,367,'C. M4',-1.58],[84,65,'C. M6',-.73],[654,279,'C. Las Torres',-1.41],[765,291,'C. 22',-1.54]];
const W=1440,H=1600,X=317,Y=504;
export function neighborhood(seed){
 let state=seed|0;
 const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
 const pick=a=>a[Math.floor(rand()*a.length)];
 const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,1,2500);
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;
 const g=cv.getContext('2d');g.translate(X,Y);g.lineCap=g.lineJoin='round';
 function roads(offset,color){
  for(const [w,d] of streets){
   g.lineWidth=w+offset;g.strokeStyle=color;g.stroke(new Path2D(d));
  }
 }
 roads(4,'white');
 const mask=g.getImageData(0,0,W,H).data;
 g.fillStyle='#948375';g.fillRect(-X,-Y,W,H);
 roads(5,'#685f58');roads(4,'#decbb3');roads(.7,'#a49c97');roads(-1,'#b6afa9');
 // Dashed lane centerlines on primary streets + crosswalks at main intersections
 g.save();g.setLineDash([7,9]);g.strokeStyle='#f3e3c288';g.lineWidth=1.4;
 for(const [w,d] of streets.slice(0,10))if(w>=10)g.stroke(new Path2D(d));
 g.restore();
 for(const [cx,cy] of [[365,200],[365,336],[365,411],[362,575],[664,209],[637,555],[771,226],[280,469],[54,468]]){
  g.fillStyle='#efe6d2cc';
  for(let k=-2;k<=2;k++)g.fillRect(cx-9,cy+k*3.2-1,18,1.7);
 }
 // Green park & basketball court at Parque y Cancha (518, 474)
 g.fillStyle='#5c8d58';g.beginPath();g.roundRect(472,430,96,92,14);g.fill();
 g.strokeStyle='#decbb3';g.lineWidth=3.5;g.strokeRect(476,434,88,84);
 g.fillStyle='#2e7b7a';g.fillRect(492,452,54,42);
 g.strokeStyle='#fff7e0';g.lineWidth=1.8;g.strokeRect(492,452,54,42);
 g.beginPath();g.moveTo(519,452);g.lineTo(519,494);g.stroke();
 g.beginPath();g.arc(519,473,8,0,Math.PI*2);g.stroke();
 // Church courtyard plaza
 g.fillStyle='#d8cab3';g.beginPath();g.roundRect(478,148,54,48,6);g.fill();
 for(let i=0;i<65000;i++){
  g.fillStyle=i%2?'#47312814':'#ffe5cd20';
  g.fillRect(rand()*W-X,rand()*H-Y,rand()*4,1);
 }
 const boxes=[],trees=[],tanks=[];
 function box(x,y,z,w,h,d,color,a=0){boxes.push([x,y,z,w,h,d,color,a])}
 function free(x,z){return !mask[((Math.round(z)+Y)*W+Math.round(x)+X)*4+3]}
 function reserve(x,z,w,d,a){
  const co=Math.cos(a),si=Math.sin(a),cells=[];
  for(let i=-w/2;i<=w/2;i++)for(let j=-d/2;j<=d/2;j++){
   const k=((Math.round(z+i*si+j*co)+Y)*W+Math.round(x+i*co-j*si)+X)*4+3;
   if(mask[k])return false;
   cells.push(k);
  }
  for(const k of cells)mask[k]=255;
  return true;
 }
 function tree(x,z,r){
  g.fillStyle='#2a312b73';g.beginPath();g.arc(x+3,z+5,r,0,7);g.fill();
  for(let i=0;i<6;i++){
   const a=i*1.26;
   trees.push([x+Math.sin(a)*r*.54,r*.89+rand()*5,z+Math.cos(a)*r*.54,r*.72,r*.84,r*.74,
    pick(['#2c6856','#356954','#467953','#305b4d','#5c8656']),a]);
  }
 }
 // Reserve the park court area so houses don't spawn over the court.
 reserve(518,474,98,94,0);
 for(const [x,z,r] of [[484,444,14],[552,444,14],[484,506,15],[552,506,15],[182,185,22],[213,310,19],[528,79,22],[700,68,25],[691,333,18],[118,232,12],[164,50,15],[28,205,16],[603,402,12],[375,100,9]]){
  if(free(x,z)||x>470&&x<566&&z>428&&z<522){tree(x,z,r)}
 }
 const roofs=['#d0c7b9','#e8dfd1','#aaa8a4','#b0b3b4','#b6755e','#924d40','#d7cdc1','#967c74','#b1a499','#a3a6b1','#e6dace'];
 const walls=['#d49168','#8fa49d','#bf9969','#73929a','#e7c388','#dbb6a3'];
 function house(x,z,w,d,a,roof,marker=false){
  const h=marker?16:6+rand()*4+(rand()<.24?6:0);
  g.save();g.translate(x,z);g.rotate(a);
  g.fillStyle='#34202266';g.fillRect(-w/2+3,-d/2+4,w+1,d+1);
  g.restore();
  box(x,h/2,z,w,h,d,pick(walls),a);box(x,h+.5,z,w+.6,1,d+.6,roof,a);
  function part(dx,dz,y,b,l,k,col){
   box(x+dx*Math.cos(a)-dz*Math.sin(a),h+y,z+dx*Math.sin(a)+dz*Math.cos(a),b,l,k,col,a);
  }
  if(rand()<.48){
   for(let i=-w/2+2;i<w/2;i+=2.6)part(i,0,1.13,.45,.29,d,'#876e62');
  }else{
   for(const s of [-1,1])part(s*w*.48,0,1.35,.75,1,d,'#e3d9c8');
   if(rand()<.55)part(w*.19,d*.18,1.8,w*.4,1.7,d*.36,pick(roofs));
  }
  if(rand()<.28)tanks.push([x-w*.18,h+2.4,z,1.65,3,1.65,'#343e47',0]);
 }
 for(const [x,z,label,color] of landmarks){
  if(label.startsWith('Parque')||label.startsWith('Callejón'))continue;
  if(label.startsWith('Parada')){
   reserve(x,z,14,22,0);
   box(x,4,z,8,7,18,color,0);box(x,8,z,10,1,20,'#eef4f8',0);
   continue;
  }
  const w=label.startsWith('Iglesia')?37:21;
  const cx=x===77?85:x===656?662:x;
  const cz=x===302?94:z;
  reserve(cx,cz,w+3,24,0);house(cx,cz,w,22,0,color,true);
  if(w===37){box(x,18,z,3,2,16,'#fff4d3');box(x,18,z-2,12,2,3,'#fff4d3')}
 }
 // Pack lots in the directions of the neighboring streets, then fill small gaps.
 for(let i=0;i<48000;i++){
  const x=rand()*(W-60)-X+30,z=rand()*(H-60)-Y+30;
  if(!free(x,z))continue;
  const small=i>11500,w=small?7+rand()*9:16+rand()*16,d=small?8+rand()*11:20+rand()*20;
  const a=(x<240&&z<260?-.74:x<366?-.02:x<649?(z<200||z>260&&z<420?-.22:-.05):.07)+(rand()-.5)*.17;
  if(reserve(x,z,w+.42,d+.42,a))house(x,z,w,d,a,pick(roofs));
 }
 for(let i=0;i<3100;i++){
  const x=rand()*(W-60)-X+30,z=rand()*(H-60)-Y+30;
  if(free(x,z)&&reserve(x,z,6,6,0))tree(x,z,4+rand()*7);
 }
 const surface=new T.CanvasTexture(cv);surface.colorSpace=T.SRGBColorSpace;
 const ground=new T.Mesh(new T.PlaneGeometry(W,H),new T.MeshBasicMaterial({map:surface}));
 ground.rotation.x=-Math.PI/2;ground.position.set(W/2-X,0,H/2-Y);scene.add(ground);
 function batch(data,geometry){
  const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({flatShading:true}),data.length);
  const obj=new T.Object3D();
  data.forEach(([x,y,z,w,h,d,color,a],i)=>{
   obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.y=-a;obj.updateMatrix();
   mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,new T.Color(color));
  });
  scene.add(mesh);
 }
 batch(boxes,new T.BoxGeometry());batch(trees,new T.DodecahedronGeometry(1));batch(tanks,new T.CylinderGeometry(1,1,1,8));
 scene.add(new T.HemisphereLight('#fff8f1','#bda794',1.64));
 const sun=new T.DirectionalLight('#fff0dc',1.72);sun.position.set(-6,10,-5);scene.add(sun);
 const cars=[];
 for(const [x,z,rate] of [[365,290,15],[365,527,-19],[55,400,13],[763,340,-14],[279,299,16]]){
  const car=new T.Mesh(new T.BoxGeometry(3.6,2.9,8),new T.MeshLambertMaterial({color:pick(['#b53c36','#245571','#ffe7bb'])}));
  scene.add(car);cars.push({car,x,z,rate});
 }
 function render(renderer,ctx,t,flight,progress,labels,place,targetPoint=null){
  const {width:w,height:h}=ctx.canvas,ratio=w/h;
  const f=flight?progress:0;
  const span=Math.max(620,Math.min(1440,835/ratio))*(1-.66*f);
  camera.left=-span*ratio/2;camera.right=-camera.left;camera.top=span/2;camera.bottom=-span/2;
  camera.updateProjectionMatrix();
  const [tx,tz]=targetPoint??landmarks[place]??landmarks[0];
  const cx=403+(tx-403)*f,cz=296+(tz-296)*f;
  camera.position.set(cx-145*f,1000,cz+15+550*f);camera.lookAt(cx,0,cz);
  for(const {car,x,z,rate} of cars)car.position.set(x+(rate>0?-2.5:2.5),1.6,z+Math.sin(t*rate/55)*48);
  renderer.render(scene,camera);ctx.drawImage(renderer.domElement,0,0,w,h);
  if(!labels)return;
  const s=Math.min(w/1080,h/750)*(ratio<1?1.26:1);
  function screen(x,z){
   const p=new T.Vector3(x,0,z).project(camera);
   return [(p.x+1)*w/2,(1-p.y)*h/2];
  }
  ctx.save();ctx.textBaseline='middle';ctx.textAlign='center';
  for(const [x,z,name,angle] of names){
   const [px,py]=screen(x,z);
   ctx.save();ctx.translate(px,py);ctx.rotate(angle);
   ctx.font='700 '+15*s+'px Montserrat,Arial';ctx.lineWidth=4*s;ctx.strokeStyle='#f5eadb';ctx.fillStyle='#353538';
   ctx.strokeText(name,0,0);ctx.fillText(name,0,0);ctx.restore();
  }
  // Paint the destination last so it remains legible in dense blocks.
  const destination=targetPoint?null:landmarks[place];
  const pins=destination?[...landmarks.filter(p=>p!==destination),destination]:landmarks;
  for(const pin of pins){
   const [x,z,label,color]=pin,selected=pin===destination;
   const [px,py]=screen(x,z);
   if(px<0||py<0||px>w||py>h)continue;
   const short=label.split(' · ')[0];
   ctx.font='700 '+(selected?18:14)*s+'px Montserrat,Arial';
   const width=ctx.measureText(short).width+20*s;
   const left=Math.max(5,Math.min(w-width-5,px-width/2));
   ctx.fillStyle=selected?'#ffda83':'#112536ee';
   const height=(selected?34:26)*s;
   ctx.shadowColor='#09132599';ctx.shadowBlur=6*s;ctx.shadowOffsetY=3*s;
   ctx.beginPath();ctx.roundRect(left,py-14*s-height,width,height,8*s);ctx.fill();
   ctx.shadowBlur=ctx.shadowOffsetY=0;
   ctx.fillStyle=selected?'#201930':'white';ctx.fillText(short,left+width/2,py-14*s-height/2);
   if(selected){
    ctx.fillStyle='#ffda8380';ctx.beginPath();ctx.arc(px,py,14*s,0,Math.PI*2);ctx.fill();
   }
   ctx.fillStyle=color;ctx.strokeStyle='white';ctx.lineWidth=2.6*s;ctx.beginPath();ctx.arc(px,py,6.5*s,0,7);ctx.fill();ctx.stroke();
  }
  if(targetPoint){
   const [px,py]=screen(targetPoint[0],targetPoint[1]);
   ctx.fillStyle='#ffd166';ctx.strokeStyle='#15232c';ctx.lineWidth=3*s;
   ctx.beginPath();ctx.arc(px,py,9*s,0,7);ctx.fill();ctx.stroke();
  }
  ctx.restore();
 }
 return {scene,render};
}
