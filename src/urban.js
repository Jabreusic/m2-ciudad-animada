// Optional urban set. All offsets use the rig's own units and posed ring frames.
import {Vector3} from '../vendor/three.module.js';
import {paintPrints} from './art.js';

export const fabrics={jacket:'#137e87',tee:'#fff1ce',denim:'#38557d',trim:'#ffad39',rib:'#20324d'};
const color=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
export function urbanSpec(spec,style){
 if(style?.cut!=='open')return spec;
 const palette=Object.fromEntries(Object.entries(fabrics).map(([k,v])=>[k,color(style[k])?style[k]:v]));
 return {...spec,outfit:'plainTee',bottom:'pants',shoes:'sneakers',color:palette.jacket,pants:palette.denim,
  urban:{...palette,room:Math.max(.6,Math.min(1.4,Number.isFinite(style.room)?style.room:1))}};
}
const sides=['left','right'];
const center=(points,start,n)=>{
 const c=new Vector3();
 for(let i=start;i<start+n;i++)c.add(points[i]);
 return c.divideScalar(n);
};
const bend=(a,b,c)=>Math.min(1,a.clone().sub(b).normalize().add(c.clone().sub(b).normalize()).length()*.66);
const clamp=x=>Math.min(1,Math.max(0,x));
function tension(solved){
 const inv=solved.bones3D.pelvisQuat.clone().invert();
 return sides.map(k=>{
  const a=solved.arms[k],l=solved.legs[k];
  return {
   elbow:bend(a.shoulder,a.elbow,a.hand),
   lift:clamp(.5+.5*a.elbow.clone().sub(a.shoulder).normalize().y),
   knee:bend(l.hip,l.knee,l.ankle),
   hip:clamp(l.knee.clone().sub(l.hip).normalize().applyQuaternion(inv).z)
  };
 });
}

// Mesh2 long tee has seven 16-vertex torso rings and two sets of seven 8-vertex sleeve rings.
// Retain the welded armhole. Duplicate the central facing underneath the split and
// raise the collar from the actual neckline. Never move the hand or skeleton.
export function urbanShell(m,solved){
 const style=solved.actorRig.spec.urban;
 if(!style||m.name!=='shirt'||m.points.length!==224||m.rims.find(r=>r.name==='neck')?.ids[0]!==96)return m;
 const points=m.points.map(p=>p.clone()),vertices=m.vertices.slice(),load=tension(solved);
 const triangles=m.triangles.filter(t=>!t.some(i=>i<112&&i%16===0));
 const shirt=m.triangles.filter(t=>t.every(i=>i<112&&Math.min(i%16,16-i%16)<=2));
 const quad=(a,b,c,d)=>triangles.push([a,b,c],[a,c,d]);
 const add=(i,p)=>{vertices.push(m.vertices[i]);return points.push(p)-1};
 const inner=new Map();
 for(const t of shirt)triangles.push(t.map(i=>{
  if(!inner.has(i))inner.set(i,add(i,m.points[i]));
  return inner.get(i);
 }));
 const {room}=style;
 const {pelvisQuat,chestQuat}=solved.bones3D;
 for(let j=0;j<7;j++){
  const c=center(m.points,j*16,16),up=new Vector3(0,1,0).applyQuaternion(j<3?pelvisQuat:chestQuat);
  for(let i=1;i<16;i++){
   const ix=j*16+i,p=points[ix],f=load[i<8?1:0];
   const edge=i===1||i===15;
   if(edge)p.lerp(m.points[ix+(i===1?1:-1)],[.31,.18,.15,.20,.27,.19,.04][j]);
   const fullness=[4,7,6,5,5,5,3][j]+(edge?2:0);
   p.addScaledVector(p.clone().sub(c).normalize(),fullness*room);
   const pull=(j<3?f.hip*(edge?3:1):0)+f.lift*[1,2,3,4,2,1,0][j];
   p.addScaledVector(up,pull+[3,0,0,0,1,3,1][j]);
  }
 }
 // A narrow return from each zipper rail to the underlying tee seals the profile.
 for(const i of [1,15])for(let j=0;j<6;j++){
  const a=16*j+i;quad(a,a+16,inner.get(a+16),inner.get(a));
 }
 // Close the lining at the front hem; the tee keeps its own longer hem.
 for(const [a,b] of [[1,2],[14,15]])quad(a,b,inner.get(b),inner.get(a));
 if(solved.joinAnimeNeck){
  const up=new Vector3(0,1,0).applyQuaternion(chestQuat);
  for(let i=0;i<16;i++){
   const front=Math.max(0,Math.cos(i*Math.PI/8)),a=96+i;
   if(i)points[a].addScaledVector(up,-3-5*front);
   if(inner.has(a))points[inner.get(a)]=points[inner.get(a)].clone().addScaledVector(up,-2-8*front*front);
  }
 }
 const collar=[];
 for(let i=1;i<16;i++){
  const a=96+i,h=Math.min(1,Math.min(i-1,15-i)/2);
  const flare=solved.joinAnimeNeck?-1:3;
  const p=points[a].clone().add(new Vector3(Math.sin(i*Math.PI/8)*flare,solved.joinAnimeNeck?1+4*h:3+8*h,Math.cos(i*Math.PI/8)*(solved.joinAnimeNeck?4:3)).applyQuaternion(chestQuat));
  collar.push(add(a,p));
  if(i>1)quad(a-1,a,collar.at(-1),collar.at(-2));
 }
 for(let side=0;side<2;side++)for(let j=0;j<7;j++){
  const start=112+side*56+j*8,c=center(points,start,8);
  const swell=[3.1,4.3,4.9,3.3,4.1,4.4,1.1][j]+(j===2||j===4?load[side].elbow*1.6:0);
  for(let i=start;i<start+8;i++)points[i].addScaledVector(points[i].clone().sub(c).normalize(),room*swell);
 }
 let minArea=Infinity;
 const ab=new Vector3(),ac=new Vector3();
 for(const [a,b,c] of triangles)minArea=Math.min(minArea,ab.subVectors(points[b],points[a]).cross(ac.subVectors(points[c],points[a])).length()*.5);
 if(!(minArea>.02)){solved.telemetry.urbanFallback=true;return m}
 solved.telemetry.urban={minArea,triangles:triangles.length,vertices:points.length,load};
 return {...m,vertices,points,triangles,urban:{joined:solved.joinAnimeNeck,style,load,inner,collar,base:m,shirt}};
}

const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const ink=[20,29,49],silver=[220,229,225],stitch=[213,171,108];
const abs=Math.abs;
// Evaluate material coordinates only where this triangle won the garment's own z test.
function surface({points,tris},buf,coordinates,shade,material=0){
 const {x0,y0,S,w,h,zbuf,ids,data,outline}=buf;
 let hits=0;
 for(const tri of tris){
  const [i,j,k]=tri,a=points[i],b=points[j],c=points[k];
  const ax=(a.x-x0)*S,ay=(a.y-y0)*S,bx=(b.x-a.x)*S,by=(b.y-a.y)*S,cx=(c.x-a.x)*S,cy=(c.y-a.y)*S;
  const den=bx*cy-by*cx;
  if(abs(den)<1e-6)continue;
  const [A,B,C,kind,side]=coordinates(tri);
  const x1=Math.min(w,Math.ceil(ax+Math.max(0,bx,cx))),y1=Math.min(h,Math.ceil(ay+Math.max(0,by,cy)));
  const xStart=Math.max(0,Math.floor(ax+Math.min(0,bx,cx)));
  for(let y=Math.max(0,Math.floor(ay+Math.min(0,by,cy)));y<y1;y++)for(let x=xStart;x<x1;x++){
   const p=y*w+x,o=p*4;
   if((ids[p]>>(material?1:2))!==(material||1)||
      (data[o]===outline[0]&&data[o+1]===outline[1]&&data[o+2]===outline[2]))continue;
   const dx=x+.5-ax,dy=y+.5-ay,s=(dx*cy-dy*cx)/den,t=(bx*dy-by*dx)/den,r=1-s-t;
   if(Math.min(r,s,t)<-.00001||abs(a.z*r+b.z*s+c.z*t-zbuf[p])>.035)continue;
   const u=A[0]*r+B[0]*s+C[0]*t,v=A[1]*r+B[1]*s+C[1]*t;
   const base=shade(u,v,kind,side);
   const dz=x>1&&x<w-2&&ids[p-2]===ids[p]&&ids[p+2]===ids[p]?(zbuf[p+2]-zbuf[p-2])*S/4:0;
   const light=dz<-.62?.81:dz>.48?1.09:1;
   for(let n=0;n<3;n++)data[o+n]=base[n]*light;
   hits++;
  }
 }
 return hits;
}
const tone=(c,t)=>c.map(n=>n*t);
const within=(x,a,b)=>x>=a&&x<=b;
function jacketShader({style,load,joined}){
 const main=rgb(style.jacket),rib=rgb(style.rib),accent=rgb(style.trim),tee=rgb(style.tee);
 const dark=tone(main,.65),bright=tone(main,1.24),welt=tone(rib,1.45),shadow=tone(tee,.78);
 return (u,v,kind,side)=>{
  const f=load[side];
  if(kind==='inside')return joined?(v>.983?shadow:tee):v>.88-.04*abs(u)?rib:abs(u)>1.05?shadow:tee;
  if(kind==='return')return rib;
  if(kind==='collar')return v>.82?ink:v>.62?accent:rib;
  if(kind==='arm'){
   if(v>1.72)return v<1.77||v>1.9?ink:v<1.82?accent:rib;
   if(v<.34)return v<.22?rib:v<.275?accent:v<.3?tee:main;
   const z=v+.11*u;
   if(abs(z-1.03)<(.028+.075*f.elbow)*clamp(.55+.72*u)||f.elbow>.5&&abs(v-.87-.09*u)<.055*f.elbow*clamp(1-u))return dark;
   if(f.elbow>.45&&abs(z-1.14)<.026*f.elbow)return bright;
   if(v>1.61+.05*u||abs(v-.48-.09*u)<.042*clamp(1-u))return dark;
   if(u>.62&&v<1.52)return bright;
   return main;
  }
  // u follows the 14 open shell sectors, zero at the zipper on either side.
  const x=Math.min(u,14-u);
  if(x<.10)return ink;
  if(side===0&&within(v,.093,.19)&&x<.55)return within(x,.16,.42)&&within(v,.105,.177)?silver:ink;
  if(x<.27)return Math.floor(v*28)%2?stitch:silver;
  if(x<.39)return rib;
  if(v>.66&&x<.4+(v-.66)*4.2)return (x-.41)>(v-.66)*3.35?ink:welt;
  if(v<.11)return v<.02||v>.09?ink:v<.046?accent:rib;
  const shoulder=.77-.032*Math.min(x,3)+.035*f.lift;
  if(v>shoulder)return v<shoulder+.021?ink:v<shoulder+.057?accent:v<shoulder+.077?tee:rib;
  if(x>3.3&&x<4.35)return dark;
  if(x<2.7){
   const pocket=x-(.55+4.1*(v-.17));
   if(within(v,.16,.39)&&abs(pocket)<.28)return abs(pocket)>.18?ink:pocket<0?welt:rib;
   if(side===1&&within(x,.59,1.9)&&within(v,.54,.635))return v<.56?accent:v>.61?ink:rib;
   const fold=v-.12*x;
   if(x>1.25&&abs(fold-.31)<(.018+.045*f.lift)*(x-1.25))return dark;
   if(x>.6&&abs(v-.15-.03*x)<.009+.027*f.hip)return dark;
  }else if(x>4.3){
   if(abs(v-.61+.055*(7-x))<.011)return dark;
   if(7-x>1&&abs(v-.18-.038*(7-x))<(.012+.033*f.hip)*(6-x))return dark;
  }
  return main;
 };
}
function jacketCoords(m){
 const {inner,collar}=m.urban,inverse=new Map([...inner].map(([a,b])=>[b,a]));
 const heights=[0,.16,.39,.6,.77,.92,1.02];
 return tri=>{
  const arm=tri.find(i=>i>=112&&i<224),inside=tri.filter(i=>inverse.has(i)).length;
  const kind=arm!==undefined?'arm':inside===3?'inside':inside?'return':tri.some(i=>i>=collar[0])?'collar':'shell';
  const side=arm!==undefined?Number(arm>=168):Number(m.vertices[tri[0]].rest.x>0);
  const uv=tri.map(i=>{
   if(kind==='arm'){
    if(i<112)return [m.vertices[i].rest.z/25,0];
    const n=(i-112)%56;
    return [Math.sin((n%8-1)*Math.PI/4),[.18,.44,.74,1,1.32,1.68,1.92][n>>3]];
   }
   if(kind==='collar')return [0,Number(i>=collar[0])];
   if(kind==='return')return [0,0];
   const j=inverse.get(i)??i;
   return [kind==='inside'?(j%16>8?j%16-16:j%16):j%16-1,heights[j>>4]];
  });
  return [...uv,kind,side];
 };
}
export function finishUpper(m,parts,buf,solved){
 if(!m.urban)return paintPrints(m,parts[0],buf,{outfit:solved.actorRig.spec.outfit,color:solved.actorRig.spec.color});
 const {base,shirt}=m.urban,coords=jacketCoords(m),shader=jacketShader(m.urban);
 solved.telemetry.urban.pixels=parts.slice(0,3).reduce((n,p)=>n+surface(p,buf,coords,shader),0);
 return paintPrints(base,{points:base.points.map(p=>solved.camera.project(p)),tris:shirt},buf,{outfit:'plainTee',color:m.urban.style.tee});
}

export function finishJeans(m,parts,buf,solved){
 const style=solved.actorRig.spec.urban;
 if(!style||m.name!=='pants')return;
 const s=solved.actorRig.skel,load=tension(solved),denim=rgb(style.denim);
 const wash=tone(denim,1.24),deep=tone(denim,.63),cuff=tone(denim,1.65);
 const shade=(x,y,z,side)=>{
  const f=load[side],outer=abs(x);
  if(y>1.82)return y<1.85||y>1.93?deep:cuff;
  if(x>.86)return x>.935?deep:x>.91?stitch:denim;
  if(z<0&&within(y,.12,.39-.06*outer)&&outer<.72)return outer>.63||y<.15||y>.36-.06*outer?deep:denim;
  const fold=y+.095*x;
  if(abs(fold-.87)<(.027+.059*f.knee)*clamp(x+.4)||abs(y-1.1-.073*x)<(.022+.043*f.knee)*clamp(.42-x))return deep;
  if(abs(y-.28+.07*x)<(.021+.048*f.hip)*clamp(x+.65)||abs(y-1.71-.08*x)<.034*clamp(.65-x))return deep;
  if(f.hip>.32&&abs(y-.47-.035*x)<.044*f.hip*clamp(.45-x))return deep;
  if(y<.16||x<-.56||z<0)return deep;
  return outer<.52&&y<1.52?wash:denim;
 };
 for(let i=0;i<2;i++){
  const coords=tri=>{
   const uv=tri.map(j=>{
    const p=m.vertices[j].rest;
    const y=(s.legSpan-p.y)/(s.legSpan*.502),x=p.x*(i?1:-1)-s.hipSpread;
    return [x/Math.max(1,Math.hypot(x,p.z)),y];
   });
   return [...uv,tri.reduce((n,j)=>n+m.vertices[j].rest.z,0),i];
  };
  surface(parts[i],buf,coords,shade,1);
 }
 // Shoe upper follows the existing 14-sector toe/heel plan. Never change the sole or contact points.
 const accent=rgb(style.trim),rib=rgb(style.rib),crown=rgb(style.jacket),toe=rgb(style.tee);
 for(const side of [1,2]){
  const upper=parts.filter(p=>p.side===side&&p.mat===5);
  if(upper.length!==28)continue;
  upper.forEach((p,i)=>{
   const sector=i%14,d=Math.abs(7-sector);
   const shoe=(u,v)=>d>=6?rib:d>=5?accent:d<=1?toe:d===3&&v>.18&&v<.79?accent:crown;
   surface(p,buf,t=>[...t.map(j=>[0,j>=2?1:0]),0,side],shoe,5);
  });
 }
}
