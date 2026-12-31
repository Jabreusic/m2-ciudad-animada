// Grooming V2: independent head-local swept locks, no screen-facing sprites.
import {resolveHairLayers} from '../../character-v3.js';
import {getCartoon9Look} from './cartoon9-look.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,u)=>a+(b-a)*u,sm=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
export function resolveGrooming(spec){
 const g=getCartoon9Look(spec).grooming;if(!g)return null;
 const layers=resolveHairLayers(spec.style,spec.hairConfig),f=layers.front,b=layers.back,s=layers.sides;
 const front=g.fringe==='auto'?({bangs:'bangs',curtain:'curtain',sideSweep:'sweep',dreadsFront:'locs',braidsFront:'braids'}[f]||'none'):g.fringe;
 const back=g.tail==='auto'?({ponytail:'high',bun:'bun',puffs:'puffs'}[b]||'none'):g.tail;
 const fade=g.fade==='auto'?({taperFade:'low',highFade:'high',shaved:'skin'}[s]||'none'):g.fade;
 const lineup=g.lineup==='auto'?({straight:'straight',receding:'receding'}[layers.hairline]||'natural'):g.lineup;
 return {front,back,fade,lineup,length:g.length,volume:layers.volume,fadeCode:['none','low','mid','high','skin'].indexOf(fade),lineCode:['natural','straight','dominican','receding'].indexOf(lineup),layers};
}
export function groomingCoverage(g,x,l,phi,radius,baseLine){
 const frontal=1-sm((l-.75)/.60),temple=sm((l-.48)/.36),rear=sm((l-1.30)/1.15);
 let line=baseLine;
 if(g.lineCode===1)line=lerp(.52,.40,temple);
 if(g.lineCode===2)line=lerp(.48,.73,temple);
 if(g.lineCode===3)line=baseLine+.19*temple*(1-rear);
 if(g.lineCode===2&&Math.abs(x)/Math.max(radius,1)<.46)line=.48;
 const top=sm((phi-lerp(line,.08,sm((l-.75)/1.1))+.012)/.035);
 const nape=lerp(.03,-.65,rear),side=sm((l-1.03)/.29)*sm((phi-nape)/.07);
 const width=[.001,.36,.57,.86,1.05][g.fadeCode],fade=g.fadeCode?lerp(g.fadeCode===4?.035:.10,1,sm((phi-nape)/width)):1;
 return clamp(1-(1-top)*(1-side*fade),0,1);
}
export function addGroomingGeometry(g,{m,fMin,frontAt,profileAt,vertices,triangles}){
 if(!g)return 0;
 const start=vertices.length,r=m.rx,vol=g.volume,L=g.length;
 const TAU=Math.PI*2;
 const vec=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d)};
 const grid=(rows,cols,fn)=>{const off=vertices.length;for(let i=0;i<=rows;i++)for(let j=0;j<cols;j++){const p=fn(i/rows,j/cols*TAU);vertices.push({x:p[0],y:p[1],z:p[2],ear:3,co:0,uvx:p[0],uvy:p[1],uvz:.12+.55*Math.cos(j/cols*TAU)+.22*Math.sin(i/rows*Math.PI)});}for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){let a=off+i*cols+j,b=off+i*cols+(j+1)%cols;triangles.push([a,b,b+cols],[a,b+cols,a+cols]);}};
 const surface=(x,y,back=false)=>{const [lo,hi]=frontAt(y),[a,b]=profileAt(y),k=clamp((x-(lo+hi)/2)/Math.max(1,(hi-lo)/2),-.98,.98);return (a+b)/2+(back?-1:1)*(b-a)/2*Math.sqrt(1-k*k);};
 const point=(x,y,d=0,back=false)=>[x,y,surface(x,y,back)+(back?-d:d)];
 const lock=(p0,p1,p2,p3,width,thick,ripple=0)=>{
  const bez=(t)=>p0.map((v,i)=>v*(1-t)**3+3*p1[i]*t*(1-t)**2+3*p2[i]*t*t*(1-t)+p3[i]*t**3);
  grid(20,12,(t,theta)=>{const p=bez(t),axis=unit(vec(bez(Math.min(1,t+.008)),bez(Math.max(0,t-.008))));let u=unit(cross(axis,Math.abs(axis[2])>.94?[0,1,0]:[0,0,1])),v=cross(axis,u);const taper=Math.max(.035,Math.sin(Math.PI*(.14+.86*t))**.66),braid=1+ripple*Math.sin(t*TAU*9+theta*2);return p.map((z,i)=>z+taper*braid*(u[i]*Math.cos(theta)*width+v[i]*Math.sin(theta)*thick));});
 };
 const ell=(cx,cy,cz,rx,ry,rz)=>grid(12,24,(t,th)=>{const ph=(t-.5)*Math.PI;return [cx+Math.sin(th)*Math.cos(ph)*rx,cy+Math.sin(ph)*ry,cz+Math.cos(th)*Math.cos(ph)*rz]});
 const y0=fMin+18;
 if(['quiff','spiky','afroCrown'].includes(g.layers.front)&&g.front==='none'){
   for(let k=0;k<7;k++){const x=lerp(-r*.64,r*.64,k/6),h=17+11*Math.cos((k-3)*.33);
    lock(point(x,fMin+21,5),[x+3,fMin-h*vol,10],[x+5,fMin-h*vol*.8,-18],point(x,fMin+20,4,true),10*vol,12*vol);
   }
 }
 if(g.front!=='none'){
  const count=g.front==='wisps'?4:g.front==='locs'||g.front==='braids'?7:g.front==='sweep'?6:8;
  for(let k=0;k<count;k++){
   const u=k/(count-1),x=lerp(-r*.61,r*.61,u),side=x<0?-1:1;
   const curtain=g.front==='curtain',sweep=g.front==='sweep',wisp=g.front==='wisps',loc=g.front==='locs'||g.front==='braids';
   const root=point(x,y0+Math.abs(x)*.16,5+2*Math.sin(k*1.2)),tipX=curtain?x+side*r*.21:sweep?x+r*.20:x+(wisp?Math.sin(k*2)*6:Math.sin(k*1.2)*4);
   const endY=y0+(loc?54:curtain?41:wisp?24:33)*L+Math.abs(u-.5)*8+Math.sin(k*2.1)*3.8;
   const end=point(clamp(tipX,-r*.78,r*.78),endY,loc?5:2);
   const wide=(loc?4.2:wisp?4.0:8.1)*vol*(.92+.13*Math.cos(k*2));
   lock(root,point(x+(sweep?4:side*3),y0+8,10),point(end[0]-(sweep?10:side*3),endY-9,9),end,wide,loc?4.6:4.8,g.front==='braids'?.16:0);
  }
 }
 if(['high','low','twin'].includes(g.back)){
  const sides=g.back==='twin'?[-1,1]:[0];
  for(const side of sides){
   const x=side*r*.74,y=g.back==='low'?fMin+65:fMin+25,root=point(x,y,3,true);
   ell(...root,9*vol,8,8);
   const endY=y+96*L,endX=x+side*24,zz=root[2]-32;
   for(let k=0;k<3;k++){const q=k-1;lock([x+q*4,y+3,root[2]],[x+side*17+q*10,y+18,zz-8],[endX+q*11,endY-15,zz-6],[endX+q*5,endY,zz+9],(8- Math.abs(q))*vol,8*vol);}
  }
 }else if(g.back==='bun'||g.back==='puffs'){
  for(const side of g.back==='puffs'?[-1,1]:[0]){const p=point(side*r*.55,fMin+15,12,true);ell(...p,r*.32*vol,21*vol,20*vol);if(g.back==='puffs')for(let k=0;k<5;k++){let a=k*TAU/5;ell(p[0]+Math.cos(a)*12,p[1]+Math.sin(a)*13,p[2],10,10,11);}}
 }else if(['long','wavy','bob','mullet','dreads','braids'].includes(g.layers.back)){
  const short=g.layers.back==='bob',loc=['dreads','braids'].includes(g.layers.back);
  for(let k=0;k<7;k++){let t=k/6,x=lerp(-r*.71,r*.71,t),root=point(x,fMin+38,4,true),endY=fMin+(short?94:125)*L;
  lock(root,[x*1.25,fMin+63,root[2]-9],[x*1.44,endY-17,root[2]-6],[x*1.13,endY,root[2]+2],loc?5:11,loc?5:8,g.layers.back==='braids'?.14:0);}
 }
 return vertices.length-start;
}
