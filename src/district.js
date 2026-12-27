import * as T from '../vendor/three.module.js';

const bone='#ffe4b5', iron='#293948', wood='#8a4b35', gold='#efad43';
const tones=['#e79c62','#90c7b4','#df795f','#b9a0c3','#f6c857','#5eabae','#9ab6c8'];
const shops=['CAFÉ  27','BARBERÍA','PICA POLLO','FARMACIA','SALÓN LUZ','REPUESTOS'];
// Local axes: facade faces -Z. Batch small details by material and shape.
export function kit(parent){
 const entries=[[],[],[]];
 function part(kind,c,x,y,z,w,h,d,ay=0,az=0,ax=0){entries[kind].push([c,x,y,z,w,h,d,ay,az,ax])}
 const box=(...args)=>part(0,...args),round=(...args)=>part(1,...args),leaf=(...args)=>part(2,...args);
 function text(word,bg,x,y,z,w,h,angle=Math.PI){
  const cv=document.createElement('canvas');cv.width=768;cv.height=150;
  const g=cv.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,768,150);
  g.strokeStyle='#f8d99a';g.lineWidth=6;g.strokeRect(10,10,748,130);
  g.font='bold 83px Montserrat,Arial';g.fillStyle='#fff4d7';g.textAlign='center';g.fillText(word,384,104,704);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  const obj=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map}));
  obj.position.set(x,y,z);obj.rotation.y=angle;parent.add(obj);
 }
 function flush(){
  entries.forEach((rows,i)=>{
   if(!rows.length)return;
   const geometry=i===0?new T.BoxGeometry():i===1?new T.CylinderGeometry(.5,.5,1,10):new T.IcosahedronGeometry(.5,1);
   const batch=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),rows.length);
   const o=new T.Object3D();
   rows.forEach(([color,x,y,z,w,h,d,ay,az,ax],k)=>{
    o.position.set(x,y,z);o.rotation.set(ax,ay,az,'YXZ');o.scale.set(w,h,d);o.updateMatrix();
    batch.setMatrixAt(k,o.matrix);batch.setColorAt(k,new T.Color(color));
   });
   parent.add(batch);rows.length=0;
  });
 }
 function palm(x,z,h){
  round('#946548',x,h/2,z,.24,h,.24);
  for(let i=0;i<9;i++){
   const a=i*2.399,dx=Math.sin(a),dz=Math.cos(a);
   leaf(i%2?'#337255':'#4e8b53',x+dx*.86,h+.04+(i%3)*.14,z+dz*.86,.78,.36,2.68,a,0,.21);
   leaf('#376c49',x+dx*1.7,h-.4,z+dz*1.7,.56,.2,1.37,a,0,.81);
  }
  for(let i=0;i<3;i++)leaf('#836037',x+.25*Math.sin(i*2),h-.25,z+.25*Math.cos(i*2),.32,.42,.34);
 }
 return {box,round,leaf,text,palm,flush};
}
export function district(parent,place=0,seenFromDoor=false){
 const row=new T.Group();parent.add(row);
 const {box,round,text,palm,flush}=kit(row);
 const start=seenFromDoor?13.5:10;
 const shopColors=['#1e7376','#214769','#a83d2c','#26775a','#aa506e','#2e4958'];
 const junction=[-7,7,-10,9,-6,6][place]??7;
 if(seenFromDoor){
  box('#5a6574',0,-.05,11,77,.18,24);
  box('#bcae98',0,.03,6,50,.14,3.2);
  box('#c9b28e',0,.035,12.5,50,.16,2);
 }
 box('#59636a',junction,.004,start+8,6.4,.09,24);
 for(let j=0;j<6;j++)box(bone,junction-2.25+j*.9,.066,start-.83,.51,.035,1.6);
 for(let j=0;j<8;j++)box('#d7b37d',junction,.061,start+1+j*2.7,.078,.03,1.07);
 for(const side of [-1,1]){
  let edge=junction+3.4*side;
  for(let i=0;i<7;i++){
   const n=(i*7+place*5+(side===1?3:1))%13;
   const w=5.3+(n%4)*.63,x=edge+w*.5*side,z=start+(n%3)*.25;
   edge+=side*(w+.14);
   const floors=1+n%3,h=3.62+(floors-1)*2.78;
   const col=tones[n%7],base=shopColors[n%6],shop=n%3!==0;
   box(col,x,h*.5,z+3,w,h,6);
   box(base,x,.55,z-.05,w,1.1,.12);
   box(bone,x,h+.1,z+2.81,w+.2,.22,6.6);
   box(base,x,h+.28,z,w,.16,.18);
   if(n%2){
    round(iron,x+1.27,h+.88,z+1.62,1.24,1.3,1.24);
    round('#48576a',x+1.27,h+1.54,z+1.62,.91,.12,.91);
   }
   if(shop){
    text(shops[n%6],base,x,3.05,z-.2,w-.39,.79);
    box(iron,x,1.25,z-.16,w-.74,2.38,.19);
    for(let k=0;k<11;k++){
     const px=x-w*.5+w*(k+.5)/11;
     box(k%2?base:bone,px,2.47,z-.63,w/11,.11,1.28,0,0,-.15);
     box(k%2?base:bone,px,2.29,z-1.25,w/11,.21,.083);
    }
    for(const s of [-1,1]){
     box('#779697',x+s*w*.268,1.4,z-.29,w*.27,1.68,.09);
     for(let k=0;k<4;k++)box(bone,x+s*w*.268+.31*(k-1.5),1.4,z-.35,.032,1.68,.04);
     box(bone,x+s*w*.268,.53,z-.36,w*.29,.13,.27);
    }
   }else{
    box(wood,x,1.24,z-.11,1.36,2.54,.16);
    box(bone,x,2.55,z-.15,1.58,.13,.28);
    for(const s of [-1,1]){
     box(iron,x+1.72*s,1.65,z-.13,1.35,1.48,.18);
     for(let k=0;k<8;k++)box('#91b7b1',x+1.72*s,1.06+.17*k,z-.26,1.24,.11,.1);
     box(bone,x+2.41*s,1.65,z-.65,.19,3.3,.19);
    }
    box(bone,x,3.34,z-.46,w,.17,1.64);
   }
   for(let f=1;f<floors;f++){
    const y=f*2.78+.78;
    box(bone,x,y,z-.44,w+.09,.18,1.25);
    for(const a of [-1,0,1]){
     box(base,x+a*w*.313,y+1.22,z-.086,1.39,1.91,.15);
     box('#456274',x+a*w*.313,y+1.27,z-.19,1.18,1.56,.075);
     box(bone,x+a*w*.313,y+1.27,z-.25,.054,1.56,.08);
     box(bone,x+a*w*.313,y+1.32,z-.25,1.18,.059,.08);
    }
    for(let k=0;k<16;k++)box(iron,x+w*(k/16-.47),y+.56,z-1,.048,1.04,.048);
    box(iron,x,y+1.08,z-1,w,.071,.078);
    if(n%2===0)for(let k=0;k<4;k++)box(tones[(n+k)%7],x+k*.55-1,y+1,z-1.065,.43,.68,.035);
   }
   const height=8.35+n%5;
   box(tones[(n+2)%7],x,height/2,z+10,w+.05,height,6);
   box(bone,x,height,z+10,w+.26,.27,6.5);
   for(let j=0;j<3;j++){
    const y=height-1.36-j*2.37;
    box(base,x,y-.94,z+6.88,w,.14,.4);
    for(let k=-1;k<=1;k++){
     const px=x+k*w*.306;
     box(iron,px,y,z+6.91,1.28,1.55,.13);
     box('#618893',px,y,z+6.81,1.09,1.33,.08);
     box(bone,px,y,z+6.75,.058,1.37,.08);
    }
   }
   if(i===1||i===3)palm(x-w*.42,start-1.3,4.9);
  }
 }
 for(let j=0;j<7;j++){
  const x=junction-17+j*5.5;
  box(tones[j],3===j?junction:x,4,start+20,5.32,8,6);
  for(let k=0;k<3;k++)box(iron,x-1.6+k*1.6,4,start+16.9,1,1.5,.1);
 }
 // A bus stop, rails, street signs and overhead lines make a reverse view readable.
 const stop=junction+(junction>0?-10:10);
 for(const a of [-1,1]){
  round(iron,stop+a*1.64,1.56,start-1.17,.106,3.1,.106);
  box(iron,stop+a,.39,start-1.46,.14,.71,.54);
 }
 box(wood,stop,.75,start-1.46,3,.12,.58);
 box('#288282',stop,3.14,start-1.29,3.88,.16,1.64);
 text('PARADA',iron,stop,2.78,start-1.41,2.11,.47);
 for(let i=-2;i<=2;i++){
  round('#725f51',i*13+4,3.4,start-.92,.2,6.8,.2);
  box(iron,i*13+4,6.41,start-.92,.18,.14,1.7);
 }
 for(let i=-2;i<2;i++)for(const a of [-1,1]){
  for(let k=0;k<8;k++){
   const at=j=>6.54-.61*Math.sin(j*Math.PI/8);
   box(iron,i*13+4+(k+.5)*1.625,(at(k)+at(k+1))/2,start-.92+a*.51,1.68,.034,.035,0,Math.atan2(at(k+1)-at(k),1.625));
  }
 }
 flush();
 return row;
}

// Continue the avenue beyond the performance area. A bend with shops at
// either end closes the sightline in tracking shots down the road.
export function avenue(parent,place){
 const {box,round,leaf,palm,text,flush}=kit(parent);
 const colors=['#d39058','#6fa899','#c5684e','#ecbf75','#7796ae'];
 for(const s of [-1,1]){
  box('#414e5d',s*44,-.15,4.1,14,.22,12);
  for(let i=0;i<9;i++){
   const z=-18+i*5.55,x=s*(37+Math.cos(i)*1.25);
   const h=4+((i*7+place)%6)*1.28;
   box(colors[(i+place)%5],x,h*.5,z,5,h,5.45);
   box(bone,x,h,z,5.33,.24,5.54);
   for(let j=0;j<3;j++)for(let y=1.45;y<h-.59;y+=2.34)
    box(iron,x-2.55*s,y,z+(j-1)*1.58,.14,1.32,1);
  }
  for(let i=0;i<3;i++){
   palm(s*(24+i*3.4),i%2?-1:8.1,4.68+i*.56);
   leaf('#477567',s*42,4,-9+i*15,20,13,21);
  }
  for(let i=0;i<6;i++){
   const px=(9.5+i*4.15)*s;
   box('#677a7e',px,.15,7.54,3.78,.18,.19);
   box('#d4bc8f',px,.1,7.33,3.78,.12,.18);
  }
 }
 // Street details differ at each destination.
 const left=place%2===0?-1:1;
 palm(left*10.6,8.46,5.22);
 for(const s of [-1,1]){
  const x=s*5.52;
  round(iron,x,1.75,7.86,.11,3.46);
  box(iron,x,3.46,7.86,.65,.12,.54);
  box('#ffd985',x,3.28,7.86,.43,.25,.4);
  box(iron,x,3.08,7.86,.55,.13,.48);
 }
 const lane=['CALLE 1ª','LA IGLESIA','CALLE 2DA','LAS TORRES','KANAJO','C. M4'][place];
 const x=left*4.41;
 round(iron,x,1.44,7.68,.093,2.88);
 text(lane,'#246352',x,2.66,7.58,1.94,.42);
 if(place===0||place===4){
  const stallX=-left*6.98;
  for(let j=0;j<8;j++)box(j%2?'#db583c':bone,stallX+.4*j-1.4,2.57,8.75,.404,.16,2.12,0,0,-.14);
  box(wood,stallX,.71,8.77,3.08,1.27,1.38);
  for(const s of [-1,1])round(wood,stallX+1.45*s,1.36,8.51,.12,2.61);
  for(let j=0;j<10;j++)for(let k=0;k<3;k++)leaf(['#ebad39','#b4432d','#719638'][j%3],stallX+.303*j-1.36,1.42+k*.11,8.45+k*.27,.34,.31,.34);
 }else{
  for(const s of [-1,1]){
   const px=s*8.5;
   box(wood,px,.66,8.42,2.81,.13,.7);
   box(wood,px,1.16,8.68,2.81,.7,.11);
   for(const k of [-1,1])box(iron,px+k,.36,8.46,.18,.62,.73);
  }
 }
 flush();
}
