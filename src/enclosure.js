import * as T from '../vendor/three.module.js';
import {kit,district} from './district.js';

const ivory='#ffe7bb',dark='#273748',wood='#884d35',ochre='#df9647',glass='#629599';
const patterns=[
 ['#c68f52','#dfb378'],['#9f6743','#ac7653'],['#8b9697','#9ca6a2'],
 ['#a88168','#d6b08c'],['#ad6649','#c1784d'],['#b48256','#be9068'],['#9db8b5','#edf0db']
];
export function floorColors(id){return patterns[id]}

export function enclose(root,id,accent,wall,back,roof){
 const outside=district(root,id===6?5:id,true);
 const front=new T.Group();root.add(front);
 const {box,round,leaf,text,flush}=kit(front);
 const home=id===5||id===6,church=id===1;
 const door=church?1.7:home?1:1.48;
 const post=church?wood:home?ivory:dark;
 const windows=church?3:home?2:1;
 // A real opening onto the opposite block. Windows are built around cutouts.
 for(const s of [-1,1]){
  const span=8.2-door,x=s*(door+span/2);
  box(accent,x,.57,5.41,span,1.12,.26);
  box(wall,x,4.83,5.41,span,2.35,.26);
  box(ivory,x,1.16,5.35,span,.13,.59);
  for(let j=0;j<=windows;j++){
   const px=s*(door+j*span/windows);
   box(wall,px,2.5,5.4,.61,3,.32);
   box(post,px,2.32,5.2,.28,4.64,.17);
   box(ivory,px,3.63,5.21,.58,.19,.3);
  }
  for(let j=0;j<windows;j++){
   const px=s*(door+(j+.5)*span/windows),w=span/windows-.56;
   for(const y of [1.27,3.58])box(wood,px,y,5.34,w,.12,.18);
   if(church){
    for(let k=0;k<5;k++)box(['#397f90','#bc5446','#e5aa51','#397f90','#884d73'][k],px+(k-2)*w/5,2.49,5.36,w*.18,2.08,.05);
    box(ivory,px,2.52,5.22,.11,1.52,.11);box(ivory,px,2.82,5.22,w*.74,.12,.11);
   }else{
    for(let k=1;k<8;k++)box(post,px+(k/8-.5)*w,2.4,5.37,.038,2.25,.038);
    box(post,px,2.33,5.35,w,.056,.06);
    if(home)for(const a of [-1,1]){
     for(let k=0;k<4;k++)box(k%2?'#edbd67':'#f3d796',px+a*(w/2-.1*k),2.5,5.02,.128,2.94,.23);
    }
   }
  }
  // Distinct props along the entrance, away from the center walking lane.
  if(home||church){
   box(wood,s*4.75,.72,4.38,3.12,.18,.88);
   box(wood,s*4.75,1.2,4.76,3.12,.92,.16);
   for(const k of [-1,1])box(wood,s*4.75+k*1.33,.37,4.38,.16,.68,.72);
   if(home)box(ochre,s*4.04,1.19,4.52,.64,.61,.31,0,.23);
  }else if(id===4||id===3){
   round(wood,s*4.46,1.14,3.49,2,.16);round(dark,s*4.46,.63,3.49,.27,1);
   for(const a of [-1,1]){
    round(ivory,s*4.46+a*.54,1.25,3.49,.55,.04);
    round(accent,s*4.46+a*1.23,.69,3.49,.65,.16);
    round(dark,s*4.46+a*1.23,.39,3.49,.16,.59);
   }
   round('#dba347',s*4.46,1.51,3.49,.19,.55);
  }else{
   for(let k=0;k<3;k++){
    const px=s*(3.55+k*1.11);
    box(wood,px,.59,4.23,1.03,.88,1.06);
    for(let j=0;j<3;j++)box('#c58146',px,.32+j*.28,3.67,1.11,.19,.08);
    for(let j=0;j<9;j++){
     const dx=(j%3-1)*.31,dz=(Math.floor(j/3)-1)*.31;
     if(id===2)round([dark,ochre,glass][k],px+dx,1.25,4.2+dz,.28,.46);
     else leaf(['#eb9c27','#91ae37','#bf4730'][k],px+dx,1.08+.11*(j%2),4.2+dz,.35,.29,.35);
    }
   }
  }
  round('#b75b42',s*2.23,.53,4.66,.78,.82);
  for(let k=0;k<6;k++)leaf(k%2?'#549352':'#237460',s*2.23+.25*Math.cos(k),1.34+.08*k,4.66+.25*Math.sin(k),.32,1.11,.24,0,.65*Math.cos(k));
 }
 box(wall,0,4.93,5.41,door*2,2.18,.26);
 box(post,0,3.77,5.31,door*2+.28,.2,.42);
 if(!home)text(church?'PAZ':'SALIDA',accent,0,4.13,5.18,1.54,.42);
 if(home){
  box(wood,1.64,1.9,4.87,1.96,3.71,.13,.5);
  for(const y of [1,2.8])box('#ae7048',1.64,y,4.77,1.56,1.36,.09,.5);
 }
 flush();
 const sides=[];
 for(const sign of [-1,1]){
  const side=new T.Group();root.add(side);
  side.position.x=sign*8.14;side.rotation.y=sign*Math.PI/2;
  const {box,round,text,flush}=kit(side);
  const center=-.6*sign;
  box(wall,center,3,0,9.92,6,.22);
  box(accent,center,.86,-.14,9.92,1.72,.096);
  box(ivory,center,1.71,-.23,9.92,.12,.18);
  box(wood,center,5.25,-.14,9.92,.24,.26);
  for(let j=-1;j<=1;j++){
   const x=center+j*3.09;
   if((id===0||id===2||id===3)&&j!==sign){
    box(wood,x,2.05,-.32,2.91,3.78,.27);
    for(let k=0;k<5;k++){
     box('#cf9255',x,.37+k*.7,-.6,2.9,.11,.88);
     for(let l=0;l<7;l++){
      const col=[accent,ochre,'#bf523b','#7f9c65'][((l>>1)+k)%4];
      const px=x+(l-3)*.388;
      round(col,px,.68+k*.7,-.66,.338,.52);
      round(ivory,px,.71+k*.7,-.66,.347,.16);
     }
    }
    text(id===2?'PINTURAS':j===0?'OFERTAS':'VÍVERES',accent,x,4.26,-.21,2.43,.52);
   }else if(id===4&&j!==-sign){
    // Chalk specials and inset bottle shelves by the dining room.
    if(j===0){
     box(wood,x,2.83,-.28,2.96,2.43,.28);
     box('#204444',x,2.83,-.48,2.77,2.23,.19);
     ['MORIR SOÑANDO','CAFÉ DE OLLA','JUGO DE CHINOLA'].forEach((label,n)=>text(label,'#204444',x,3.46-n*.61,-.59,2.38,.48));
    }else{
     for(let row=0;row<3;row++){
      box(wood,x,1.58+row*.87,-.39,2.89,.12,.61);
      for(let k=0;k<6;k++){
       const px=x-1.1+.437*k,y=1.91+row*.87;
       round([accent,'#487c67',wood][k%3],px,y,-.42,.28,.52);
       round(ochre,px,y+.33,-.42,.12,.16);round(ivory,px,y,-.42,.29,.16);
      }
     }
    }
   }else if(id===6&&j===-sign){
    box(wood,x,2.65,-.36,2.98,3.97,.49);
    for(let k=0;k<4;k++){
     const y=1.25+k*.85;
     box(ivory,x,y,-.69,2.93,.12,.55);
     for(let n=0;n<3;n++)for(let a=0;a<=n+1;a++)round(n===1?glass:ivory,x+.9*(n-1),y+.12+a*.1,-.72,.7,.088);
    }
   }else if(id===1&&j===0){
    box(wood,x,2.84,-.23,2.17,3.6,.18);
    for(let k=0;k<9;k++)box(k%2?glass:'#a4554a',x+(k-4)*.21,2.83,-.36,.19,3.37,.12);
    box(ochre,x,2.9,-.5,.21,2.68,.14);box(ochre,x,3.41,-.51,1.41,.23,.13);
   }else if(j===0&&home){
    box(wood,x,1.94,-.21,2.61,3.84,.18);
    for(const y of [1,2.84])box('#b77246',x,y,-.36,2.18,1.52,.18);
    round(ochre,x+.87,1.86,-.53,.16,.17);
   }else{
    if(id===5&&j===sign){
     box(wood,x,2.83,-.33,2.79,1.78,.24);
     box('#152d41',x,2.83,-.49,2.61,1.61,.1);
     box('#52828a',x,2.91,-.55,1.71,.03,.03,0,-.53);
     box('#52828a',x+.21,2.93,-.55,1.39,.07,.03,0,-.53);
     box(wood,x,.79,-.67,2.66,1.29,1.04);continue;
    }
    box(wood,x,2.91,-.23,2.52,2.68,.19);
    box(glass,x,2.91,-.35,2.35,2.49,.11);
    for(let a=0;a<10;a++)box(church?['#dba15a','#6886b5','#bc6147'][a%3]:a%2?'#98bdb3':'#bad1be',x,1.84+a*.24,-.45,2.24,.178,.16,0,0,.23);
    box(ivory,x,2.96,-.59,.108,2.58,.13);box(ivory,x,1.66,-.39,2.71,.13,.55);
    if(home){
     box(wood,x,.79,-.67,2.66,1.29,1.04);
     for(const a of [-1,1])box(accent,x+a*.64,.79,-1.21,1.21,1.14,.12);
     round(ochre,x,1.72,-.73,.54,.59);
    }
   }
  }
  flush();sides.push(side);
 }
 // Each wall and its dressing is removed independently when the lens passes behind it.
 return camera=>{
  const {x,y,z}=camera.position;
  back.visible=z>-1.82;
  front.visible=z<3.24;
  sides[0].visible=x>-6.78;sides[1].visible=x<6.78;
  roof.visible=y<4.19;
  outside.visible=z<5.35;
 };
}
