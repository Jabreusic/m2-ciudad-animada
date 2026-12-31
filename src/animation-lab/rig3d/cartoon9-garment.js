import {palmPads} from './hand-volume.js';
import {getCartoon9Look,tattooPaths} from './cartoon9-look.js';
import {addNeck} from './neck-join.js';
import {urbanShell,finishUpper,finishJeans} from '../../urban.js';
// Cartoon9 fabric and shoes: shared 2D depth rasterization of the existing 3D skinned mesh.
import {Vector3 as V,Quaternion} from '../../../vendor/three.module.js';
import {shadeRaster} from './scene-lighting.js';
import {boundaryCandidates} from './cartoon9-raster.js';
import {tryGPUGarmentRaster,tryGPUGarmentShade} from './cartoon9-garment-gpu.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
function parse(col){if(col.startsWith('#'))return [1,3,5].map(i=>parseInt(col.slice(i,i+2),16));return (col.match(/[0-9.]+/g)||[70,100,130]).slice(0,3).map(Number);}
function tint(col,f){const a=parse(col);return 'rgb('+a.map(x=>Math.round(clamp(x*f,0,255))).join(',')+')';}
function strokeCurve(c,points,color,width){
 if(points.length<2)return;c.beginPath();c.moveTo(points[0].x,points[0].y);
 for(let i=1;i<points.length-1;i++){const p=points[i],q=points[i+1];c.quadraticCurveTo(p.x,p.y,(p.x+q.x)/2,(p.y+q.y)/2);}c.lineTo(points.at(-1).x,points.at(-1).y);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}

// Pose-space clothing art: pin seams to the same rest triangles, then project
// barycentric coordinates into the current pose. Hide the far side by depth.
const clothFeatureCache=new WeakMap();
function mesh3ArtFeatures(c,m,pts,camera,col,actorRig,solved=null){
 const upper=m.name==='shirt'||m.name==='coat';
 const fabric=upper?m.vertices.slice(0,112):m.vertices;
 const X=fabric.map(v=>v.rest.x),Y=fabric.map(v=>v.rest.y),minY=Math.min(...Y),h=Math.max(...Y)-minY,half=Math.max(...X.map(Math.abs));
 const bary=(x,y,a,b,d)=>{const ax=b.x-a.x,ay=b.y-a.y,bx=d.x-a.x,by=d.y-a.y,det=ax*by-ay*bx;if(Math.abs(det)<1e-7)return null;
 const u=((x-a.x)*by-(y-a.y)*bx)/det,v=(ax*(y-a.y)-ay*(x-a.x))/det,w=1-u-v;return u>=-.015&&v>=-.015&&w>=-.015?[w,u,v]:null;};
 let byRig=clothFeatureCache.get(actorRig);if(!byRig){byRig=new Map();clothFeatureCache.set(actorRig,byRig);}
 const key=m.name+':'+m.vertices.length+':'+m.triangles.length+':'+minY+':'+half;let restMap=byRig.get(key);if(!restMap){restMap=new Map();byRig.set(key,restMap);}
 // Projected triangle bins eliminate repeated scans of unrelated triangles.
 const tile=16,bins=new Map(),cell=(x,y)=>Math.floor(x/tile)+','+Math.floor(y/tile);
 for(const tri of m.triangles){const [a,b,d]=[pts[tri[0]],pts[tri[1]],pts[tri[2]]],margin=.035*Math.max(Math.abs(a.x-b.x),Math.abs(d.x-b.x),Math.abs(a.y-b.y),Math.abs(d.y-b.y),1);
 for(let yy=Math.floor((Math.min(a.y,b.y,d.y)-margin)/tile);yy<=Math.floor((Math.max(a.y,b.y,d.y)+margin)/tile);yy++)for(let xx=Math.floor((Math.min(a.x,b.x,d.x)-margin)/tile);xx<=Math.floor((Math.max(a.x,b.x,d.x)+margin)/tile);xx++){const k=xx+','+yy;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(tri);}}
 const map=(x,y,front)=>{
  const sampleKey=front+':'+x+':'+y;let best=restMap.get(sampleKey);
  if(best===undefined){best=null;for(const tri of m.triangles){const r=tri.map(i=>m.vertices[i].rest),b=bary(x,y,...r);if(!b)continue;const z=b.reduce((n,w,j)=>n+w*r[j].z,0);if(best&&(front?z<=best.z:z>=best.z))continue;best={tri,b,z};}restMap.set(sampleKey,best);}
  if(!best)return null;const point=best.tri.reduce((a,id,j)=>a.addScaledVector(m.points[id],best.b[j]),new V()),p=camera.project(point);
  for(const tri of bins.get(cell(p.x,p.y))||[]){const w=bary(p.x,p.y,pts[tri[0]],pts[tri[1]],pts[tri[2]]);if(!w)continue;const z=w.reduce((n,v,j)=>n+v*m.points[tri[j]].z,0);if(z>point.z+2.4)return null;}
  return p;
 };
 const line=(arr,front,color,width)=>{
  let segment=[];for(let i=0;i<arr.length-1;i++){const a=arr[i],b=arr[i+1];for(let j=0;j<=6;j++){const u=j/6,p=map(lerp(a[0],b[0],u)*half,minY+lerp(a[1],b[1],u)*h,front);if(p)segment.push(p);else{if(segment.length>1)strokeCurve(c,segment,color,width);segment=[];}}}if(segment.length>1)strokeCurve(c,segment,color,width);
 };
 const dark=tint(col,.64),soft=tint(col,.77),hi=tint(col,1.13);
 c.save();c.globalAlpha=.7;
 if(upper){
  const outfit=actorRig.spec?.outfit||'polo',structured=['polo','shirt','blouse','doctor','coat','trench','jacket'].includes(outfit);
  // Curved neckline and sewn hem stay on the fabric during turns. Keep each
  // actor's shirt color, and give structured cuts a more restrained finish.
  if(!solved?.joinAnimeNeck&&!structured)line([[-.25,.92],[-.15,.86],[0,.84],[.15,.86],[.25,.92]],true,dark,1.25);
  if(!solved?.joinAnimeNeck)line([[-.25,.92],[-.12,.89],[.12,.89],[.25,.92]],false,dark,1.10);
  if(solved?.joinAnimeNeck&&solved.neckJoinStyle==='cartoon9'){
   // The front collar lives entirely on the posed cloth. The neckline
   // itself is the shared rim with the neck, not a painted oval.
   const dot=(x,y,color,r)=>{const p=map(x*half,minY+y*h,true);if(!p)return;c.beginPath();c.arc(p.x,p.y,r,0,2*Math.PI);c.fillStyle=color;c.fill();c.strokeStyle=dark;c.lineWidth=.8;c.stroke();};
   if(['polo','shirt','blouse','doctor'].includes(outfit)){
    const doctor=outfit==='doctor',polo=outfit==='polo',tip=doctor?.64:polo?.77:.74;
    const collarInk=tint(col,.34);c.globalAlpha=.94;
    if(doctor){for(let i=0;i<=16;i++){const t=i/16,y=.69+.20*t,wide=.115*t;line([[-wide,y],[wide,y]],true,actorRig.spec.color||'#90c6cb',2.3);}}
    for(const d of [-1,1])line([[d*.30,.92],[d*.34,.84],[d*.15,tip],[0,tip+.07]],true,collarInk,1.95);
    line([[0,tip+.065],[0,doctor?.07:polo?.62:.18]],true,collarInk,1.25);
    for(const y of doctor?[.55,.43,.31]:polo?[.70,.60]:[.65,.54,.42,.30])dot(doctor?.055:0,y,'#efe8da',1.65);
    if(doctor)line([[.24,.59],[.44,.59],[.44,.47],[.24,.47],[.24,.59]],true,collarInk,1.2);c.globalAlpha=.7;
   }else if(outfit==='jersey')line([[-.28,.93],[0,.78],[.28,.93]],true,hi,2.2);
   else if(outfit==='tee')line([[.27,.65],[.44,.65],[.44,.51],[.27,.51],[.27,.65]],true,soft,1.2);
  }
  for(const side of [true,false]){line([[-.76,.075],[-.38,.06],[.38,.06],[.76,.075]],side,dark,1.12);line([[-.72,.095],[-.35,.085],[.35,.085],[.72,.095]],side,hi,.55);}
  // Garment-specific seams track cloth and are masked by the sleeves.
  if(outfit==='jacket'){
    line([[0,.09],[0,.40],[0,.72],[0,.90]],true,dark,2.4);
    for(const d of [-1,1]){line([[d*.27,.92],[d*.36,.82],[d*.15,.69],[0,.76]],true,dark,1.6);line([[d*.63,.36],[d*.31,.30],[d*.28,.24]],true,dark,1.5);}
  }else if(outfit==='hoodie'){
    line([[-.28,.94],[-.21,.80],[.21,.80],[.28,.94]],true,dark,1.6);
    for(const d of [-1,1])line([[d*.12,.81],[d*.15,.66],[d*.13,.59]],true,hi,1.6);
    line([[-.48,.19],[-.33,.39],[.33,.39],[.48,.19],[-.48,.19]],true,dark,1.7);
    line([[-.44,.92],[-.45,.76],[0,.62],[.45,.76],[.44,.92]],false,dark,2.0);
  }else if(outfit==='sweater'){
    for(const y of [.10,.125,.15])for(const face of [true,false])line([[-.70,y],[0,y-.015],[.70,y]],face,soft,.8);
  }
  // Deliberate side panel seams and soft folds, tied to bind-pose cloth.
  // Arm lift changes the armpit fold length, hip flex changes the hem fold;
  // leave the chest center free for an appropriately scaled small print.
  const arm=(key)=>{const a=solved?.arms?.[key];return a?clamp((a.elbow.y-a.shoulder.y+12)/42,0,1):0;};
  const hip=(key)=>{const l=solved?.legs?.[key];return l?clamp((l.knee.y-l.hip.y+32)/30,0,1):0;};
  for(const d of [-1,1]){
   const k=d<0?'left':'right',lift=arm(k),flex=hip(k);
   if(structured||outfit==='jersey')for(const face of [true,false])line([[d*.76,.71],[d*.84,.49],[d*.83,.24]],face,soft,.85);
   c.globalAlpha=.35+.17*lift;
   for(const face of [true,false])line([[d*.83,.70],[d*(.71-.08*lift),.67-.05*lift],[d*(.52-.04*lift),.62-.07*lift]],face,soft,.8);
   if(flex>.10){c.globalAlpha=.25+.25*flex;line([[d*.72,.13],[d*.57,.18+.06*flex],[d*.38,.19+.04*flex]],true,soft,.85);}
   c.globalAlpha=.7;
  }
 }else if(m.name==='shorts'||m.name==='pants'){
  // Two editable denim pocket seams, a fly stitch, and back patch pocket.
  for(const d of [-1,1]){
   line([[d*.82,.84],[d*.65,.73],[d*.49,.69],[d*.39,.59]],true,dark,1.25);
   line([[d*.81,.81],[d*.64,.70],[d*.48,.66]],true,hi,.55);
   const pLo=m.name==='pants'?.79:.57,pHi=m.name==='pants'?.92:.82;
   line([[d*.36,pLo],[d*.36,pHi],[d*.72,pHi],[d*.70,pLo],[d*.53,pLo-.028],[d*.36,pLo]],false,dark,1.25);
  }
  line([[0,.92],[.04,.78],[.05,.64],[0,.59]],true,soft,.9);
  if(m.name==='pants'&&m.stats.pantsKnees>.35){for(const d of [-1,1]){
   // Short cloth crease authored on the knee ring, not a band across the joint.
   line([[d*.78,.55],[d*.61,.50],[d*.44,.49]],true,soft,.80);
  }}
 }
 c.restore();
}

// All footwear materials use the same depth buffer as trousers and the
// ankle/sole points that determine floor contact. No separate painted shoe.
export function shoePalette(kind,color,skin,pants){
 const col=parse(color),bare=parse(skin),dark=parse(pants).map(v=>Math.round(v*.42));
 if(kind==='boots')return {shoe:[67,48,39],soleColor:[31,27,31],midColor:[44,36,36],cuffColor:[57,42,37]};
 if(kind==='formal')return {shoe:[44,40,51],soleColor:[20,18,26],midColor:[33,30,40],cuffColor:dark};
 if(kind==='sandals')return {shoe:[138,93,59],soleColor:[43,37,40],midColor:[110,80,56],cuffColor:bare};
 if(kind==='heels')return {shoe:col.map(v=>Math.round(v*.76+13)),soleColor:[35,24,36],midColor:[59,39,53],cuffColor:bare};
 return {shoe:col,soleColor:[250,246,230],midColor:[236,233,218],cuffColor:[229,222,206]};
}
export function shoeSurfaces(kind,g,leg,roll=0){
 const classify=surface=>({points:surface.points,mat:surface.layer<=0?3:surface.layer===1?4:5});
 if(kind==='sneakers')return g.surfaces.map(surface=>({...classify(surface),points:surface.points.map(v=>(g.mid.includes(v)||g.upper.includes(v))?v.clone().add(new V(0,1.6,0)):v)}));
 if(kind==='boots')return [...g.surfaces,...g.detail.bootShaft].map(classify);
 if(kind==='formal')return g.surfaces.map(classify);
 if(kind==='sandals')return [...g.surfaces.map(surface=>({...classify(surface),mat:surface.layer>=2?2:surface.layer===1?4:3})),...g.detail.sandalStraps.map(points=>({points,mat:5}))];
 if(kind!=='heels')return g.surfaces.map(classify);
 const f=leg.toeDir,r=g.right,a=leg.ankle,h=g.half,cs=Math.cos(roll),sn=Math.sin(roll);
 const at=(x,y,z)=>a.clone().addScaledVector(r,x*h).addScaledVector(f,z*cs+y*sn).add(new V(0,y*cs-z*sn,0));
 const parts=[];
 const ring=(z,y,w)=>[at(-w,y,z),at(w,y,z)];
 // Two closed longitudinal shells: outsole carries the stiletto from
 // heel contact to forefoot; toe box and heel cup sit above the arch.
 function shell(stations,mat){
   const rings=stations.map(([z,y,top,w])=>[...ring(z,y,w),...ring(z,top,w*.86).reverse()]);
   for(let i=0;i<rings.length-1;i++)for(let j=0;j<4;j++)parts.push({points:[rings[i][j],rings[i][(j+1)%4],rings[i+1][(j+1)%4],rings[i+1][j]],mat});
   parts.push({points:rings[0],mat},{points:rings.at(-1),mat});
 }
 shell([[-13,-10,0,.29],[-8,-3,2,.31]],3);
 shell([[-13,0,2,.57],[-5,-4,-2,.66],[8,-10,-7,.87],[23,-10,-7,.42]],3);
 shell([[-13,2,6,.61],[-6,-3,6,.65],[3,-6,3,.71],[12,-7,1,.76],[23,-7,-3,.40]],2);
 shell([[-13,0,7,.65],[-6,-3,4,.76]],5);
 shell([[6,-7,-2,.82],[14,-7,1,.83],[23,-7,-3,.44]],5);
 return parts;
}
export function renderCartoon9Lower(c,m,solved,pants,skin,ink,shoeGeometry=null,shoeColor='#3aa7a7'){
 const s=solved.actorRig.skel,cam=solved.camera,parts=[],add=(pts,tris,mat,side)=>parts.push({points:pts.map(p=>cam.project(p)),tris,mat,side});
 // Real garment vertices; assign each visible face its anatomical side. No contour per triangle.
 const sideOf=tri=>{const x=tri.reduce((v,i)=>v+m.vertices[i].rest.x,0)/3;return x<0?1:2;};
 for(const side of [1,2])add(m.points,m.triangles.filter(t=>sideOf(t)===side),1,side);
 const N=20;
 let shortsCuffTrimmed=0;
 if(m.name==='shorts')for(const [k,side] of [['left',1],['right',2]]){
   const leg=solved.legs[k],h=leg.hip,kn=leg.knee,a=leg.ankle,up=kn.clone().sub(h).normalize(),low=a.clone().sub(kn).normalize();
   const pts=[],tris=[];
   // Fit exposed thigh skin cleanly inside the actual solved shorts legHem cuff so wide stances
   // (powerUp, crouch, kick, sit) never poke bare thigh triangles through upper shorts cloth.
   const cross=(d)=>{let b=new V(0,0,1);if(Math.abs(b.dot(d))>.94)b.set(1,0,0);b.addScaledVector(d,-b.dot(d)).normalize();return [b,d.clone().cross(b).normalize()];};
   const thigh=s.thighW*.475,calf=s.calfW*.47;
   const blend=up.clone().add(low);if(blend.lengthSq()<.01)blend.copy(low);blend.normalize();
   const stations=[[h.clone().lerp(kn,.45),up,thigh],[h.clone().lerp(kn,.72),up,thigh*.92],[h.clone().lerp(kn,.91),up,calf*1.05],[kn,blend,calf*.99],[kn.clone().lerp(a,.30),low,calf*1.04],[kn.clone().lerp(a,.63),low,calf*.87],[a.clone().lerp(kn,.025),low,Math.max(5.5,calf*.65)]];
   const rim=m.rims.find(r=>r.name==='legHem'&&Math.sign(r.ids.reduce((sum,i)=>sum+m.vertices[i].rest.x,0))===(side===1?-1:1));
   if(rim&&rim.ids.length){
     shortsCuffTrimmed++;
     const hemCenter=rim.ids.reduce((v,i)=>v.add(m.points[i]),new V()).divideScalar(rim.ids.length);
     const thighLen=Math.max(1e-3,h.distanceTo(kn));
     const hemRadius=Math.min(...rim.ids.map(i=>{const v=m.points[i].clone().sub(hemCenter);return v.addScaledVector(up,-v.dot(up)).length();}));
     const inset=Math.min(2.4,thighLen*.042);
     const exitDist=Math.min(3.4,thighLen*.062);
     const hemT=clamp(hemCenter.clone().sub(h).dot(up)/thighLen,.58,.82);
     const exitCenter=hemCenter.clone().addScaledVector(up,exitDist);
     stations.splice(0,2,
       [hemCenter.clone().addScaledVector(up,-inset),up,Math.min(thigh*.86,hemRadius*.78)],
       [exitCenter,up,Math.min(thigh*.92,Math.max(calf*1.04,hemRadius*.88))]
     );
     if(hemT+.09>.90)stations[2]=[h.clone().lerp(kn,clamp(hemT+.10,.88,.95)),up,calf*1.03];
   }
   for(const [center,dir,r] of stations){const [u,v]=cross(dir);for(let j=0;j<N;j++){const th=j*2*Math.PI/N;pts.push(center.clone().addScaledVector(u,Math.cos(th)*r*.94).addScaledVector(v,Math.sin(th)*r));}}
   for(let i=0;i<stations.length-1;i++)for(let j=0;j<N;j++){const u=i*N+j,v=i*N+(j+1)%N;tris.push([u,v,v+N],[u,v+N,u+N]);}add(pts,tris,2,side);
 }
 const shoes=[],kind=solved.actorRig.spec?.shoes||'sneakers';
 const palette=shoePalette(kind,shoeColor,skin,pants);
 if(shoeGeometry){
  for(const [k,side] of [['left',1],['right',2]]){const leg=solved.legs[k],roll=solved.pose[k==='left'?'leftFootRoll':'rightFootRoll']||0,g=shoeGeometry(s,leg.ankle,leg.toeDir,roll,leg.knee.clone().sub(leg.ankle));
   for(const surface of shoeSurfaces(kind,g,leg,roll)){
     const q=surface.points,tris=[];for(let i=1;i<q.length-1;i++)tris.push([0,i,i+1]);add(q,tris,surface.mat,side);
   }
   const axis=leg.knee.clone().sub(leg.ankle).normalize(),rc=g.collarRing.reduce((v,p)=>v.add(p),new V()).divideScalar(g.collarRing.length),ring=g.collarRing.map(v=>v.clone().sub(rc).multiplyScalar(1.06).add(rc).addScaledVector(axis,2.5)),lower=ring.map(v=>v.clone().addScaledVector(axis,-7.7)),n=ring.length,sock=[...lower,...ring],tris=[];for(let i=0;i<n;i++){const j=(i+1)%n;tris.push([i,j,j+n],[i,j+n,i+n]);}
   add(sock,tris,kind==='sandals'||kind==='heels'?2:6,side);shoes.push({g,side,leg,roll});
  }
 }
 const pts=parts.flatMap(p=>p.points),x0=Math.floor(Math.min(...pts.map(p=>p.x)))-3,y0=Math.floor(Math.min(...pts.map(p=>p.y)))-3,W=Math.ceil(Math.max(...pts.map(p=>p.x)))-x0+4,H=Math.ceil(Math.max(...pts.map(p=>p.y)))-y0+4;
 if(W<2||H<2||W>600||H>600)return false;
 const S=solved.cartoon9Quality==="preview"?1:2,w=W*S,h=H*S,zbuf=new Float32Array(w*h).fill(-Infinity),ids=new Uint8Array(w*h),depthSide=[0,(solved.legs.left.hip.z+solved.legs.left.knee.z)/2,(solved.legs.right.hip.z+solved.legs.right.knee.z)/2],near=depthSide[1]>depthSide[2]?1:2;
 const wantsGPU=solved.cartoon9Backend==='gpu',gpuUsed=wantsGPU&&tryGPUGarmentRaster(parts,w,h,x0,y0,S,false,zbuf,ids);
 if(!gpuUsed){ids.fill(0);zbuf.fill(-Infinity);}
 if(!gpuUsed) for(const part of parts)for(const t of part.tris){const a=part.points[t[0]],b=part.points[t[1]],d=part.points[t[2]],ax=(a.x-x0)*S,ay=(a.y-y0)*S,bx=(b.x-x0)*S,by=(b.y-y0)*S,dx=(d.x-x0)*S,dy=(d.y-y0)*S,den=(bx-ax)*(dy-ay)-(by-ay)*(dx-ax);if(Math.abs(den)<1e-6)continue;
  const minx=Math.max(0,Math.floor(Math.min(ax,bx,dx))),maxx=Math.min(w-1,Math.ceil(Math.max(ax,bx,dx))),miny=Math.max(0,Math.floor(Math.min(ay,by,dy))),maxy=Math.min(h-1,Math.ceil(Math.max(ay,by,dy)));
  for(let yy=miny;yy<=maxy;yy++)for(let xx=minx;xx<=maxx;xx++){const px=xx+.5-ax,py=yy+.5-ay,u=(px*(dy-ay)-py*(dx-ax))/den,v=((bx-ax)*py-(by-ay)*px)/den;if(u<-.0001||v<-.0001||u+v>1.0001)continue;const z=a.z*(1-u-v)+b.z*u+d.z*v,i=yy*w+xx;if(z>zbuf[i]){zbuf[i]=z;ids[i]=part.mat*2+(part.side-1);}}
 }
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d'),img=ctx.createImageData(w,h),cloth=parse(pants),bare=parse(skin),line=parse(ink),shoeRGB=palette.shoe;let overlapEdges=0,covered=0;
 // Stable ink: outer silhouette 3.2px, genuine occlusion boundaries / cuff 2.0px, no triangle lines.
 const stats={},gpuShade=gpuUsed&&tryGPUGarmentShade(w,h,S,ids,zbuf,null,{color0:cloth,color1:bare,ink:line,...palette},depthSide,near,false,false,img.data,stats);if(!gpuShade)img.data.fill(0);else{overlapEdges=stats[251]||0;covered=(stats[252]||0)+(stats[253]||0);}
 const radius=1.5*S,R=Math.ceil(radius),inner=S,edgeMask=gpuShade?null:boundaryCandidates(ids,w,h,R);
 if(!gpuShade)for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){
   const j=yy*w+xx,id=ids[j];if(!id&&!edgeMask[j])continue;let isOuter=false,isInner=false;
   if(edgeMask[j])for(let oy=-R;oy<=R&&!isOuter;oy++)for(let ox=-R;ox<=R;ox++){if(ox*ox+oy*oy>radius*radius)continue;const X=xx+ox,Y=yy+oy;if(X<0||Y<0||X>=w||Y>=h)continue;const k=Y*w+X,other=ids[k];if((id===0)!==(other===0)){if(id||other)isOuter=true;}else if(id&&other!==id&&other&&ox*ox+oy*oy<=inner*inner){const diff=Math.abs(zbuf[j]-zbuf[k]);if((id>>1)!==(other>>1)||diff>3.5)isInner=true;}}
   if(!id&&!isOuter)continue;const o=j*4;if(isOuter||isInner){img.data[o]=line[0];img.data[o+1]=line[1];img.data[o+2]=line[2];img.data[o+3]=255;if(isInner)overlapEdges++;continue;}covered++;
   const side=(id%2)+1,mat=id>>1,base=mat===1?cloth:mat===2?bare:mat===3?palette.soleColor:mat===4?palette.midColor:mat===5?shoeRGB:palette.cuffColor;
   const delta=Math.abs(depthSide[1]-depthSide[2]),f=side===near?1:1-Math.min(.15,delta*.004);
   const light=1.025-.075*(xx/w),weight=f*light;
   img.data[o]=Math.min(255,Math.round(base[0]*weight));img.data[o+1]=Math.min(255,Math.round(base[1]*weight));img.data[o+2]=Math.min(255,Math.round(base[2]*weight));img.data[o+3]=255;
 }
 if(solved.actorRig.spec?.urban)finishJeans(m,parts,{x0,y0,S,w,h,ids,zbuf,data:img.data,outline:line},solved);
 const litPixels=shadeRaster(img.data,zbuf,ids,w,h,S,solved.sceneLighting,line,id=>(id>>1)===2?.12:.035);
 ctx.putImageData(img,0,0);c.drawImage(cv,x0,y0,W,H);
 {solved._lowerDepth={x0,y0,w,h,S,ids,zbuf};}
 // Draw only surface-authored pocket seams on visible shorts (clip entire seam to depth-resolved fabric).
 const mask=document.createElement('canvas');mask.width=w;mask.height=h;const mc=mask.getContext('2d'),im=mc.createImageData(w,h);for(let i=0;i<ids.length;i++)if((ids[i]>>1)===1)im.data[i*4+3]=255;mc.putImageData(im,0,0);
 const overlay=document.createElement('canvas');overlay.width=w;overlay.height=h;const oc=overlay.getContext('2d');oc.scale(S,S);oc.translate(-x0,-y0);if(!solved.actorRig.spec?.urban)mesh3ArtFeatures(oc,m,m.points.map(p=>cam.project(p)),cam,pants,solved.actorRig);oc.resetTransform();oc.globalCompositeOperation='destination-in';oc.drawImage(mask,0,0);c.drawImage(overlay,x0,y0,W,H);
 let laceSegments=0;
 for(const {g,side,leg} of shoes){
   const vis=p=>{const X=Math.floor((p.x-x0)*S),Y=Math.floor((p.y-y0)*S);if(X<0||Y<0||X>=w||Y>=h)return false;const j=Y*w+X,id=ids[j];return (id>>1)===5&&((id%2)+1)===side&&p.z>=zbuf[j]-2.4;};
   const drawSegments=(points,col,width)=>{for(let i=0;i<points.length-1;i++){let seg=[];for(let n=0;n<=12;n++){const p=cam.project(points[i].clone().lerp(points[i+1],n/12));if(vis(p)){seg.push(p);}else{if(seg.length>1){strokeCurve(c,seg,col,width);laceSegments++;}seg=[];}}if(seg.length>1){strokeCurve(c,seg,col,width);laceSegments++;}}};
   if(kind==='sneakers'||kind==='boots'||kind==='formal'){
     const color=kind==='sneakers'?(side===near?'#fff4df':'#cbc9c1'):kind==='boots'?'#a18a76':'#a6a1ad';
     for(const pair of g.detail.laces)drawSegments(pair,color,kind==='formal'?.75:1.25);
     drawSegments(g.detail.toeCap,kind==='sneakers'?tint(shoeColor,.55):color,1.1);
     if(kind==='sneakers')for(const p of g.detail.side)drawSegments(p.points.slice(0,4),tint(shoeColor,.55),1.1);
   }
 }
 solved.telemetry.art4={backend:gpuUsed?"gpu":wantsGPU?"cpu-fallback":"cpu",shadeBackend:gpuShade?"gpu":"cpu",litPixels,covered,overlapEdges,depthSide,frontSide:near,meshDepth:true,shoesIntegrated:shoes.length,shoeKind:kind,laceSegments,shortsCuffTrimmed};
 return true;
}

export function renderCartoon9Upper(c,m,solved,shirt,skin,ink,longSleeve=false){
 if(solved.actorRig.spec?.urban)m=urbanShell(m,solved);
 const s=solved.actorRig.skel,cam=solved.camera,parts=[],add=(pts,tris,mat,side)=>parts.push({points:pts.map(p=>cam.project(p)),tris,mat,side});
 // Torso and both sleeves, indexed welded mesh: material1. Material2 is anatomical skin.
 // Keep sleeve identity in the depth buffer. A sleeve crossing the chest is an occlusion,
 // not the same flat torso material. Only draw an internal edge where surfaces differ in Z.
 // Fit the terminal fabric rim to the real wrist, not to the maximum forearm diameter.
 if(longSleeve){m={...m,points:m.points.slice()};for(const rim of m.rims.filter(x=>x.name==='sleeve')){const k=rim.ids.reduce((v,i)=>v+m.vertices[i].rest.x,0)<0?'left':'right',ar=solved.arms[k],hand=solved.hands[k],hr=hand.handRig,d=ar.hand.clone().sub(ar.elbow).normalize();const n=hand.palmNormalWorld.clone().addScaledVector(d,-hand.palmNormalWorld.dot(d));if(n.lengthSq()<1e-5)n.set(0,0,1).addScaledVector(d,-d.z);if(n.lengthSq()<1e-5)n.set(1,0,0).addScaledVector(d,-d.x);n.normalize();const u=d.clone().cross(n).normalize(),old=rim.ids.reduce((v,i)=>v.add(m.points[i]),new V()).divideScalar(rim.ids.length),center=ar.hand.clone().addScaledVector(d,-Math.min(6,ar.hand.distanceTo(ar.elbow)*.09));const rx=Math.max(4.5,hr.palmWidth*.32)+2.3,rz=Math.max(3.4,hr.palmThick*.51)+2.2;for(const i of rim.ids){const delta=m.points[i].clone().sub(old),angle=Math.atan2(delta.dot(n),delta.dot(u));m.points[i]=center.clone().addScaledVector(u,Math.cos(angle)*rx).addScaledVector(n,Math.sin(angle)*rz);}}}
 const clothSide=t=>{let l=0,r=0;for(const i of t){const w=m.vertices[i].weights||{};l+=(w.armleft||0)+(w.forearmleft||0);r+=(w.armright||0)+(w.forearmright||0);}return Math.max(l,r)>1.35?(l>r?1:2):0;};
 for(const side of [0,1,2])add(m.points,m.triangles.filter(t=>clothSide(t)===side),1,side);
 const tattooSurfaces=new Map(),wristJoins=[],fusedSamples=[];
 const N=20,cross=d=>{let b=new V(0,0,1);if(Math.abs(b.dot(d))>.94)b.set(1,0,0);b.addScaledVector(d,-b.dot(d)).normalize();return [b,d.clone().cross(b).normalize()];};
 function tube(stations,mat,side,capWrist=false){const pts=[],tris=[];for(const [center,dir,r,ratio=1,basis] of stations){const [u,v]=basis||cross(dir);for(let j=0;j<N;j++){const th=j*2*Math.PI/N;pts.push(center.clone().addScaledVector(u,Math.cos(th)*r*ratio).addScaledVector(v,Math.sin(th)*r));}}
 for(let i=0;i<stations.length-1;i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N;tris.push([a,b,b+N],[a,b+N,a+N]);}
 // The wrist is not a hollow tube: close its anatomical skin at the solved hand.
 if(capWrist){const ring=(stations.length-1)*N,center=pts.length;pts.push(stations.at(-1)[0].clone());for(let j=0;j<N;j++)tris.push([ring+j,ring+(j+1)%N,center]);}
 add(pts,tris,mat,side);return pts;}
 const depths=[solved.bones3D.spineMid.z,0,0,0];let shortSleeveTrimmed=0;
 const outerwear=['jacket','hoodie','sweater'].includes(solved.actorRig.spec?.outfit),strongSleeveEdges=longSleeve&&!outerwear;
 for(const [k,side] of [['left',1],['right',2]]){const ar=solved.arms[k],sh=ar.shoulder,el=ar.elbow,ha=ar.hand,d1=el.clone().sub(sh).normalize(),d2=ha.clone().sub(el).normalize(),mid=d1.clone().add(d2);if(mid.lengthSq()<.01)mid.copy(d2);mid.normalize();const ur=s.upperArmW*.48,fr=s.forearmW*.48;
  const stations=[[sh.clone().lerp(el,.24),d1,ur*.96],[sh.clone().lerp(el,.48),d1,ur*.95],[sh.clone().lerp(el,.76),d1,fr*1.02],[sh.clone().lerp(el,.92),d1,fr*.91],[el,mid,fr*.92],[el.clone().lerp(ha,.22),d2,fr],[el.clone().lerp(ha,.55),d2,fr*.90],[el.clone().lerp(ha,.84),d2,fr*.72],[ha.clone().addScaledVector(d2,1.2),d2,Math.max(4.4,fr*.66)]];
  // The skin of a sleeved upper arm begins inside its actual garment cuff.
  // Eliminate impossible shoulder breakthroughs without masking a hand or exposed forearm.
  if(!longSleeve){
    const rim=m.rims.find(r=>r.name==='sleeve'&&Math.sign(r.ids.reduce((sum,i)=>sum+m.vertices[i].rest.x,0))===(side===1?-1:1));
    if(rim){
      shortSleeveTrimmed++;
      const center=rim.ids.reduce((v,i)=>v.add(m.points[i]),new V()).divideScalar(rim.ids.length);
      const cuffT=clamp(center.clone().sub(sh).dot(d1)/sh.distanceTo(el),.40,.60);
      const radius=Math.min(...rim.ids.map(i=>{const v=m.points[i].clone().sub(center);return v.addScaledVector(d1,-v.dot(d1)).length();}));
      const inset=Math.min(2,sh.distanceTo(el)*.035);
      stations.splice(0,2,[center.clone().addScaledVector(d1,-inset),d1,Math.min(ur*.88,radius*.78)],[sh.clone().lerp(el,cuffT+.075),d1,ur*.94]);
    }
  }
  const hand=solved.hands[k],hr=hand.handRig,normal=hand.palmNormalWorld.clone();normal.addScaledVector(d2,-normal.dot(d2));if(normal.lengthSq()<1e-5)normal.copy(cross(d2)[0]);normal.normalize();
  const radial=d2.clone().cross(normal).normalize(),wristThickness=Math.max(3.1,hr.palmThick*.51),wristWidth=Math.max(4.0,hr.palmWidth*.31),basis=[radial,normal];
  // Continuous skin surface from forearm through the anatomical wrist and into the heel of the palm.
  // The hand renderer supplies only palm/fingers, never a second forearm stump.
  const distal=hand.distalAxisWorld.clone().normalize(),heelBasis=[hand.radialAxisWorld.clone().normalize(),hand.palmNormalWorld.clone().normalize()];
  const palmT=hr.palmLen*.26,palmThick=hr.palmThick*.51,palmWidth=hr.palmWidth*.397;
  const atWrist=[ha.clone(),d2,wristThickness,wristWidth/wristThickness,basis];
  const heel=[ha.clone().addScaledVector(distal,palmT),distal,palmThick,palmWidth/palmThick,heelBasis];
  const approach=[el.clone().lerp(ha,.91),d2,wristThickness*1.18,wristWidth*1.12/(wristThickness*1.18),basis];
  // The forearm ends at the real wrist; the seamless palm heel is rasterized in the same skin buffer below.
  stations[stations.length-1]=approach;stations.push(atWrist);
  const exposed=Math.min(8,el.distanceTo(ha)*.13);
  const rings=longSleeve?[[ha.clone().addScaledVector(d2,-exposed),d2,wristThickness*1.15,wristWidth*1.08/(wristThickness*1.15),basis],atWrist]:stations;
  const points=tube(rings,2,side,true);tattooSurfaces.set(k,{rings,points,side,el,ha,sh,longSleeve});
  const wrist=cam.project(ha),balls=[],fused=!!hand.wristJoinInUpper?.fused;
  const ball=(world,radius,part)=>{const v=cam.project(world);fusedSamples.push({x:v.x,y:v.y,z:v.z,r:radius,k:v.k,part,side});if(part===1&&Math.hypot(v.x-wrist.x,v.y-wrist.y)<hr.palmLen*1.2)balls.push({x:v.x,y:v.y,r:radius*v.k});};
  palmPads(hr,(p,radius)=>{if(fused||p.y<hr.palmLen*.33)ball(p.applyQuaternion(hand.handQuat).add(ha),radius,1);});
  if(fused)for(const [j,f] of Object.values(hand.fingers).entries())for(let i=0;i<3;i++)for(let n=0;n<=12;n++){const t=n/12;ball(f.jointsWorld[i].clone().lerp(f.jointsWorld[i+1],t),f.radii[i]*(1-t)+f.radii[i+1]*t,j+2);}
  wristJoins.push({side,wrist,balls,limit:hr.palmLen*.95,heel:cam.project(heel[0]),fused});
  depths[side]=(sh.z+el.z+ha.z)/3;
 }
 const collar=solved.bones3D.collar,head=solved.bones3D.headBase,nd=head.clone().sub(collar).normalize(),nw=s.neckWidth*.89;
 if(solved.joinAnimeNeck)addNeck(m,solved,add);
 depths[3]=(head.z+collar.z)/2;
 // Collar and cuff bands use the real current mesh rims; no independent overlay stuck on the camera plane.
 for(const rim of m.rims.filter(r=>r.name==='sleeve'||(!solved.joinAnimeNeck&&r.name==='neck'))){
  const ids=rim.ids,n=ids.length,center=ids.reduce((v,i)=>v.add(m.points[i]),new V()).divideScalar(n),restX=ids.reduce((v,i)=>v+m.vertices[i].rest.x,0)/n,side=restX<0?1:2;
  const arm=solved.arms[side===1?'left':'right'];
  const cuff=rim.name==='sleeve'&&longSleeve;
  const axis=rim.name==='neck'?nd.clone().negate():cuff?arm.elbow.clone().sub(arm.hand).normalize():arm.shoulder.clone().sub(arm.elbow).normalize();
  const band=[];for(const i of ids){const p=m.points[i],r=p.clone().sub(center);band.push(p.clone().addScaledVector(r,.025));}
  for(const p of band.slice())band.push(p.clone().addScaledVector(axis,rim.name==='neck'?3.1:cuff?2.0:3.6));
  const tris=[];for(let i=0;i<n;i++){const j=(i+1)%n;tris.push([i,j,j+n],[i,j+n,i+n]);}
  add(band,tris,3,0);
  if(cuff){
    // Annular fabric finish aligned to the actual forearm. The skin cap/wrist fills the opening.
    const annulus=band.slice(0,n).map(v=>v.clone());
    for(const v of annulus.slice()){const d=v.clone().sub(center);d.addScaledVector(axis,-d.dot(axis));annulus.push(center.clone().addScaledVector(d,.71).addScaledVector(axis,.35));}
    const faces=[];for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([i,j,j+n],[i,j+n,i+n]);}
    add(annulus,faces,3,0);
  }
 }
 const all=parts.flatMap(p=>p.points).concat(fusedSamples.flatMap(p=>[{x:p.x-p.r*p.k,y:p.y-p.r*p.k},{x:p.x+p.r*p.k,y:p.y+p.r*p.k}])),x0=Math.floor(Math.min(...all.map(p=>p.x)))-4,y0=Math.floor(Math.min(...all.map(p=>p.y)))-4,W=Math.ceil(Math.max(...all.map(p=>p.x)))-x0+5,H=Math.ceil(Math.max(...all.map(p=>p.y)))-y0+5;
 if(W<2||H<2||W>600||H>600)return false;
 const S=solved.cartoon9Quality==="preview"?1:2,w=W*S,h=H*S,zbuf=new Float32Array(w*h).fill(-Infinity),ids=new Uint8Array(w*h);
 let hidden=0,visibleSkin=0,behindShirt=0;
 const wantsGPU=solved.cartoon9Backend==='gpu',gpuUsed=wantsGPU&&tryGPUGarmentRaster(parts,w,h,x0,y0,S,true,zbuf,ids);
 if(!gpuUsed){ids.fill(0);zbuf.fill(-Infinity);}
 if(!gpuUsed) for(const part of parts)for(const t of part.tris){const a=part.points[t[0]],b=part.points[t[1]],d=part.points[t[2]],ax=(a.x-x0)*S,ay=(a.y-y0)*S,bx=(b.x-x0)*S,by=(b.y-y0)*S,dx=(d.x-x0)*S,dy=(d.y-y0)*S,den=(bx-ax)*(dy-ay)-(by-ay)*(dx-ax);if(Math.abs(den)<1e-6)continue;const minx=Math.max(0,Math.floor(Math.min(ax,bx,dx))),maxx=Math.min(w-1,Math.ceil(Math.max(ax,bx,dx))),miny=Math.max(0,Math.floor(Math.min(ay,by,dy))),maxy=Math.min(h-1,Math.ceil(Math.max(ay,by,dy)));
 for(let yy=miny;yy<=maxy;yy++)for(let xx=minx;xx<=maxx;xx++){const px=xx+.5-ax,py=yy+.5-ay,u=(px*(dy-ay)-py*(dx-ax))/den,v=((bx-ax)*py-(by-ay)*px)/den;if(u<-.00001||v<-.00001||u+v>1.00001)continue;const j=yy*w+xx,z=a.z*(1-u-v)+b.z*u+d.z*v+(part.mat===3?.6:0),id=part.mat*4+part.side;if(z>zbuf[j]){if(ids[j]&&ids[j]!==id)hidden++;zbuf[j]=z;ids[j]=id;}else if(part.mat===2&&(ids[j]>>2)!==2)behindShirt++;}}
 // Merge the hand anatomy into the same material/depth samples as the arm BEFORE outlining.
 const handPart=new Uint8Array(w*h);let fusedHandPixels=0;
 for(const p of fusedSamples){const cx=(p.x-x0)*S,cy=(p.y-y0)*S,r=p.r*p.k*S;if(r<=0)continue;for(let yy=Math.max(0,Math.floor(cy-r));yy<Math.min(h,Math.ceil(cy+r));yy++)for(let xx=Math.max(0,Math.floor(cx-r));xx<Math.min(w,Math.ceil(cx+r));xx++){const d=r*r-(xx+.5-cx)**2-(yy+.5-cy)**2;if(d<0)continue;let i=yy*w+xx,z=p.z+Math.sqrt(d)/(p.k*S);if(z>zbuf[i]){zbuf[i]=z;ids[i]=8+p.side;handPart[i]=p.part;}}}
 for(const v of handPart)if(v)fusedHandPixels++;
 let lowerOcclusion=0,lowerSkinOcclusion=0;const blocked=new Uint8Array(w*h),lower=solved._lowerDepth;
 if(lower){const hipFlex=Math.max(...['left','right'].map(side=>Math.max(0,solved.legs[side].knee.clone().sub(solved.legs[side].hip).normalize().applyQuaternion(solved.bones3D.pelvisQuat.clone().invert()).z)));
 for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const j=yy*w+xx;if(!ids[j])continue;const X=Math.floor((x0+xx/S-lower.x0)*lower.S),Y=Math.floor((y0+yy/S-lower.y0)*lower.S);if(X<0||Y<0||X>=lower.w||Y>=lower.h)continue;const k=Y*lower.w+X;if(!lower.ids[k]||lower.zbuf[k]<=zbuf[j]+1.0)continue;const lowerMat=lower.ids[k]>>1,py=y0+yy/S;let thighVisible=false;if(lowerMat===1&&hipFlex>.48&&py>solved.proj.pelvis.y-12&&m.name!=='coat'){const kneeNear=Math.min(Math.hypot(x0+xx/S-solved.proj.legL.knee.x,py-solved.proj.legL.knee.y),Math.hypot(x0+xx/S-solved.proj.legR.knee.x,py-solved.proj.legR.knee.y));thighVisible=kneeNear<s.thighW*1.65;}/* The far forearm must never paint through nearer trousers. Untucked shirt fabric retains its intentional hem priority. */const upperSkin=(ids[j]>>2)===2;if(lowerMat!==1||upperSkin||thighVisible){if(upperSkin)lowerSkinOcclusion++;blocked[j]=1;ids[j]=0;lowerOcclusion++;}}
 }
 const original=ids.slice(),smoothMask=boundaryCandidates(original,w,h,2);
 // Round one-pixel staircase corners on the 2x coverage mask, leave material interfaces physically depth-tested.
 if(S===2)for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){const j=y*w+x,id=original[j];if(!smoothMask[j])continue;let zero=0,filled=0,best=-1,bestZ=-Infinity;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){if(dx*dx+dy*dy>5)continue;const k=(y+dy)*w+x+dx;if(original[k]){filled++;if(zbuf[k]>bestZ){best=k;bestZ=zbuf[k];}}else zero++;}
 if(id&&zero>=16){ids[j]=0;}else if(!id&&!blocked[j]&&filled>=16&&best>=0){ids[j]=original[best];zbuf[j]=bestZ;}}
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;const ctx=cv.getContext('2d'),img=ctx.createImageData(w,h),cl=parse(shirt),sk=parse(skin),ln=parse(ink);
 let outline=0,internal=0,clothPixels=0;const stats={},gpuShade=gpuUsed&&tryGPUGarmentShade(w,h,S,ids,zbuf,blocked,{color0:cl,color1:sk,ink:ln,shoe:[0,0,0]},depths,0,true,strongSleeveEdges,img.data,stats);if(!gpuShade)img.data.fill(0);else{outline=stats[250]||0;internal=stats[251]||0;visibleSkin=stats[252]||0;clothPixels=stats[253]||0;}
 const radius=1.5*S,R=Math.ceil(radius),edgeMask=gpuShade?null:boundaryCandidates(ids,w,h,R);
 if(!gpuShade)for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const j=yy*w+xx,id=ids[j],mat=id>>2,side=id%4;if(blocked[j]||(!id&&!edgeMask[j]))continue;let outer=false,inner=false;
  if(edgeMask[j])for(let oy=-R;oy<=R&&!outer;oy++)for(let ox=-R;ox<=R;ox++){const r2=ox*ox+oy*oy;if(r2>radius*radius)continue;const X=xx+ox,Y=yy+oy;if(X<0||Y<0||X>=w||Y>=h)continue;const k=Y*w+X,other=ids[k],om=other>>2;if(!!id!==!!other&&!blocked[k])outer=true;else if(id&&other&&id!==other&&r2<=Math.max(1,2.5*(S/2)**2)){if((mat===2)!==(om===2)||(mat===2&&om===2&&Math.abs(zbuf[j]-zbuf[k])>3.5)||(mat===1&&om===1&&(side!==other%4)&&Math.abs(zbuf[j]-zbuf[k])>(strongSleeveEdges?1.3:3.5)))inner=true;}}
  if(!id&&!outer)continue;const o=j*4;if(outer||inner){img.data[o]=ln[0];img.data[o+1]=ln[1];img.data[o+2]=ln[2];img.data[o+3]=255;if(outer)outline++;else internal++;continue;}
  if(mat===2)visibleSkin++;else clothPixels++;
  const base=mat===2?sk:cl,rel=mat===2?Math.max(0,depths[0]-depths[side]):0,f=mat===3?.86:1-Math.min(.16,rel*.0033);
  const sample=(X,Y)=>{if(X>=0&&Y>=0&&X<w&&Y<h){const k=Y*w+X;if(ids[k]===id)return zbuf[k];}return zbuf[j];};
 const dzx=(sample(xx+5,yy)-sample(xx-5,yy))/5,dzy=(sample(xx,yy+5)-sample(xx,yy-5))/5;
 const relief=clamp(-dzx*.55-dzy*.28,-1,1);
 const light=1.025-.065*(xx/w)+relief*(mat===2?.035:.055),weight=f*light;img.data[o]=Math.min(255,Math.round(base[0]*weight));img.data[o+1]=Math.min(255,Math.round(base[1]*weight));img.data[o+2]=Math.min(255,Math.round(base[2]*weight));img.data[o+3]=255;
 }
 // Remove only the artificial distal cap stroke where the upper skin genuinely joins the palm volume.
 // Keep the outside contour and the real fabric/skin cuff boundary, even in profile.
 let joinedInkPixels=0;
 for(const q of wristJoins.filter(x=>!x.fused)){const r=q.limit*S;const cx=(q.heel.x-x0)*S,cy=(q.heel.y-y0)*S;
  for(let yy=Math.max(0,Math.floor(cy-r));yy<Math.min(h,Math.ceil(cy+r));yy++)for(let xx=Math.max(0,Math.floor(cx-r));xx<Math.min(w,Math.ceil(cx+r));xx++){
   const j=yy*w+xx,o=j*4;if(ids[j]!==8+q.side||img.data[o]!==ln[0]||img.data[o+1]!==ln[1]||img.data[o+2]!==ln[2])continue;
   const px=x0+(xx+.5)/S,py=y0+(yy+.5)/S;if(!q.balls.some(b=>Math.hypot(px-b.x,py-b.y)<b.r*.94))continue;
   const f=1-Math.min(.16,Math.max(0,depths[0]-depths[q.side])*.0033);for(let k=0;k<3;k++)img.data[o+k]=Math.round(sk[k]*f);joinedInkPixels++;
  }
 }
 // Use the finer hand outline width on the shared skin surface. The torso outline is too wide for digits.
 // In the wrist/heel region the underlying skin/cuff remains continuous, with no closed palm ring.
 const fusedSides=new Set(wristJoins.filter(q=>q.fused).map(q=>q.side));const handMask=new Uint8Array(w*h);for(let j=0;j<ids.length;j++)if(handPart[j]&&(ids[j]>>2)===2&&fusedSides.has(ids[j]%4))handMask[j]=1;
 const hEdge=boundaryCandidates(handMask,w,h,Math.ceil(1.6*S)),rHand=Math.max(1,Math.ceil(.85*S)),rOuter=Math.ceil(1.6*S);let fineInk=0;
 for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const j=yy*w+xx,o=j*4,id=ids[j];if(blocked[j])continue;
  if(!id&&hEdge[j]&&img.data[o+3]){let nearHand=false,nearBody=false;for(let dy=-rOuter;dy<=rOuter;dy++)for(let dx=-rOuter;dx<=rOuter;dx++){if(dx*dx+dy*dy>rOuter*rOuter)continue;const X=xx+dx,Y=yy+dy;if(X<0||X>=w||Y<0||Y>=h)continue;const k=Y*w+X;if(handMask[k])nearHand=true;else if(ids[k])nearBody=true;}if(nearHand&&!nearBody)img.data[o+3]=0;continue;}
  if(!handMask[j])continue;let outer=false,crease=false;const p=handPart[j];for(let dy=-rHand;dy<=rHand;dy++)for(let dx=-rHand;dx<=rHand;dx++){if(dx*dx+dy*dy>rHand*rHand)continue;const X=xx+dx,Y=yy+dy;if(X<0||X>=w||Y<0||Y>=h){outer=true;continue;}const k=Y*w+X;if(!ids[k])outer=true;else if(ids[k]!==id&&p>1&&zbuf[j]>zbuf[k]+.7)outer=true;else if(p>1&&handPart[k]>1&&p!==handPart[k]&&zbuf[j]>zbuf[k]+.55)crease=true;}
  const shade=1-Math.min(.16,Math.max(0,depths[0]-depths[id%4])*.0033);for(let ch=0;ch<3;ch++)img.data[o+ch]=outer?ln[ch]:crease?Math.round(sk[ch]*shade*.68+ln[ch]*.32):Math.round(sk[ch]*shade*.995);if(outer)fineInk++;img.data[o+3]=255;
 }
 solved.telemetry.wristJoinSurface={count:wristJoins.length,joinedInkPixels,duplicateCaps:0,fusedHands:wristJoins.filter(x=>x.fused).length,fusedHandPixels,fineInk};
 const tattoos=getCartoon9Look(solved.actorRig.spec||{}).armTattoos;
 let tattooPixels=0;const inkMask=tattoos.length?new Uint8Array(w*h):null;
 for(const t of tattoos){
  const ar=tattooSurfaces.get(t.arm);if(!ar||ar.longSleeve)continue;
  const {rings,points,side,el,ha,sh}=ar;
  const elbowIndex=rings.reduce((best,v,i)=>v[0].distanceTo(el)<rings[best][0].distanceTo(el)?i:best,0);
  const from=t.region==='upper'?0:elbowIndex,to=t.region==='upper'?elbowIndex:rings.length-1;
  if(to<=from)continue;
  const center=lerp(from,to,t.position),extent=Math.min((to-from)*.5,.52*t.size),halfAngle=.49*t.size/(2*Math.PI)*N,bias=t.around/360*N;
  const projected=(u,v)=>{
    const a=clamp(center+v*extent,from,to-.001),i=Math.floor(a),f=a-i;
    const b=((bias+u*halfAngle)%N+N)%N,j=Math.floor(b),q=b-j,j2=(j+1)%N;
    const p=points[i*N+j].clone().lerp(points[i*N+j2],q).lerp(points[(i+1)*N+j].clone().lerp(points[(i+1)*N+j2],q),f);
    return cam.project(p);
  };
  const rgb=parse(t.color),paint=p=>{
   const X=Math.round((p.x-x0)*S),Y=Math.round((p.y-y0)*S);
   for(let dy=-S;dy<=S;dy++)for(let dx=-S;dx<=S;dx++){if(dx*dx+dy*dy>S*S)continue;const xx=X+dx,yy=Y+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;const k=yy*w+xx,o=k*4;
    if(ids[k]!==8+side||Math.abs(zbuf[k]-p.z)>2.25||!img.data[o+3]||inkMask[k])continue;inkMask[k]=1;
    for(let ch=0;ch<3;ch++)img.data[o+ch]=Math.round(lerp(img.data[o+ch],rgb[ch],.54));tattooPixels++;
   }
  };
  for(const path of tattooPaths(t.kind))for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];for(let j=0;j<=16;j++){const u=j/16;paint(projected(lerp(a[0],b[0],u),lerp(a[1],b[1],u)));}
  }
 }
 if(tattoos.length)solved.telemetry.tattooPixels=tattooPixels;
 const printed=finishUpper(m,parts,{w,h,x0,y0,S,ids,zbuf,data:img.data,outline:ln},solved);
 if(printed)solved.telemetry.printPixels=printed;
 const litPixels=shadeRaster(img.data,zbuf,ids,w,h,S,solved.sceneLighting,ln,id=>(id>>2)===2?.12:.035);
 ctx.putImageData(img,0,0);c.drawImage(cv,x0,y0,W,H);
 solved._upperDepth={x0,y0,w,h,S,ids,zbuf};
 // Surface seams clipped against depth-resolved fabric, never drawn across an arm.
 const mask=document.createElement('canvas');mask.width=w;mask.height=h;const mc=mask.getContext('2d'),mi=mc.createImageData(w,h);for(let i=0;i<ids.length;i++)if((ids[i]>>2)===1)mi.data[i*4+3]=255;mc.putImageData(mi,0,0);
 const overlay=document.createElement('canvas');overlay.width=w;overlay.height=h;const oc=overlay.getContext('2d');oc.scale(S,S);oc.translate(-x0,-y0);if(!m.urban)mesh3ArtFeatures(oc,m,m.points.map(p=>cam.project(p)),cam,shirt,solved.actorRig,solved);oc.resetTransform();oc.globalCompositeOperation='destination-in';oc.drawImage(mask,0,0);c.drawImage(overlay,x0,y0,W,H);
 if(solved.pose.headContactWeight>0||(solved.pose.facepalmContact?.weight>0)||(solved.pose.headReach?.weight>0)||Object.values(solved.hands).some(h=>h.wristJoinInUpper?.fused&&h.palmCenterWorld.distanceTo(solved.bones3D.headCenter)<s.headScale*105)){ctx.drawImage(overlay,0,0);solved._upperDepth.canvas=cv;}
 solved.telemetry.shirt5={backend:gpuUsed?"gpu":wantsGPU?"cpu-fallback":"cpu",shadeBackend:gpuShade?"gpu":"cpu",litPixels,depth:true,outfit:solved.actorRig.spec?.outfit||'polo',hidden:gpuUsed?null:hidden,behindShirt:gpuUsed?null:behindShirt,visibleSkin,clothPixels,outline,internal,lowerOcclusion,lowerSkinOcclusion,shortSleeveTrimmed,sleeves:m.rims.filter(r=>r.name==='sleeve').length,neck:m.rims.filter(r=>r.name==='neck').length};
 return true;
}

function correctEdges(m){
 const base=m.points.map(p=>p.clone()),points=m.points.map(p=>p.clone());
 const pinned=new Set(m.rims.flatMap(r=>r.ids)),neighbors=new Map();
 const edges=[];const seen=new Set();
 for(const tri of m.triangles)for(let i=0;i<3;i++){const a=tri[i],b=tri[(i+1)%3],key=[a,b].sort((x,y)=>x-y).join(':');if(seen.has(key))continue;seen.add(key);const len=m.vertices[a].rest.distanceTo(m.vertices[b].rest);if(len>.1)edges.push({a,b,len});}
 // Rigidity map: collars/waists/cuffs/hem stay fastened. Soft folds near
 // hips/armpits/upper thighs move more, while single-bone panels remain rigid.
 const mobility=m.vertices.map((v,i)=>pinned.has(i)?0:(Object.keys(v.weights).length>1?.66:.16));
 const bound=m.name==='shorts'?2.7:2.3;
 for(let iter=0;iter<5;iter++){
  for(const {a,b,len} of edges){
   const pa=points[a],pb=points[b],d=pb.clone().sub(pa),dist=d.length();if(dist<1e-6)continue;
   const target=clamp(dist,len*.80,len*1.33),diff=dist-target;if(Math.abs(diff)<.08)continue;
   const wa=mobility[a],wb=mobility[b],sum=wa+wb;if(sum<1e-6)continue;
   const change=d.multiplyScalar(diff/dist*.52);
   pa.addScaledVector(change,wa/sum);pb.addScaledVector(change,-wb/sum);
  }
  for(let i=0;i<points.length;i++){const d=points[i].clone().sub(base[i]),limit=bound*mobility[i];if(d.length()>limit)points[i].copy(base[i]).add(d.setLength(limit));}
 }
 let min=Infinity,max=0,collapsed=0,maxDisplacement=0,changed=0,minArea=Infinity;
 for(let i=0;i<points.length;i++){const d=points[i].distanceTo(base[i]);maxDisplacement=Math.max(maxDisplacement,d);if(d>.03)changed++;}
 for(const tri of m.triangles){const [a,b,c]=tri.map(i=>points[i]),[x,y,z]=tri.map(i=>m.vertices[i].rest),area=b.clone().sub(a).cross(c.clone().sub(a)).length()*.5,rest=y.clone().sub(x).cross(z.clone().sub(x)).length()*.5;minArea=Math.min(minArea,area);if(area<.05)collapsed++;if(rest>.05){min=Math.min(min,area/rest);max=Math.max(max,area/rest);}}
 // Reject invalid geometry rather than sacrifice topology for a pretty contour.
 if(collapsed>m.stats.collapsed||min<Math.min(.12,m.stats.minAreaRatio)-1e-5||min<m.stats.minAreaRatio-.02||max>m.stats.maxAreaRatio+.08)return {...m,stats:{...m.stats,mesh3Rejected:true,mesh3Changed:0,mesh3MaxDisplacement:0}};
 return {...m,points,stats:{...m.stats,minAreaRatio:min,maxAreaRatio:max,minArea,collapsed,mesh3Rejected:false,mesh3Changed:changed,mesh3MaxDisplacement:maxDisplacement,mesh3Pinned:pinned.size}};
}


// Full pants: pose-local joint-space ring correction. A straight femur and tibia
// must remain straight even in a deep squat; the knee is the only change of axis.
export function correctPantsKnees(m,solved){
 if(!solved||m.name!=='pants')return m;
 const s=solved.actorRig.skel,base=solved.bones3D.pelvisQuat||solved.bones3D.rootQuat,H=s.legSpan,UL=H*.502,LL=H*.500,down=new V(0,-1,0);
 const dirs={};for(const [k,side] of [['left',-1],['right',1]]){
  const l=solved.legs[k],a=l.knee.clone().sub(l.hip).normalize(),b=l.ankle.clone().sub(l.knee).normalize(),bend=Math.acos(clamp(a.dot(b),-1,1));
  const qT=new Quaternion().setFromUnitVectors(down.clone().applyQuaternion(base),a).multiply(base),qS=new Quaternion().setFromUnitVectors(down.clone().applyQuaternion(qT),b).multiply(qT),qK=qT.clone().slerp(qS,.5);
  dirs[k]={l,a,b,bend,qT,qS,qK,side,outer:a.clone().sub(b).normalize()};
 }
 const strength=Math.max(...Object.values(dirs).map(d=>clamp((d.bend-.58)/.64,0,1)));
 if(strength<.001)return {...m,stats:{...m.stats,pantsKnees:0}};
 const targets=m.points.map((v,i)=>{
  const rest=m.vertices[i].rest,w=m.vertices[i].weights,k=(w.thighleft||w.shinleft)&&!(w.thighright||w.shinright)?'left':(w.thighright||w.shinright)&&!(w.thighleft||w.shinleft)?'right':null;
  if(!k)return {pos:v,a:0};
  const d=dirs[k],flex=clamp((d.bend-.58)/.64,0,1),dy=H-rest.y,t=dy<=UL?dy/UL:1+(dy-UL)/LL;
  // Preserve the crotch and ankle/cuff anchors. Only independent leg rings are adjusted.
  if(t<.48||t>1.75||flex<.001)return {pos:v,a:0};
  let centre=t<=1?d.l.hip.clone().lerp(d.l.knee,t):d.l.knee.clone().lerp(d.l.ankle,t-1),q=t<1?d.qT:d.qS;
  // Rounded knee transition over only the stitched knee zone. The rest of
  // the thigh and shin remain straight along their own bones; no angular spike.
  if(t>=.88&&t<=1.12){
   const u=clamp((t-.88)/.24,0,1),a=d.l.hip.clone().lerp(d.l.knee,.88),b=d.l.knee,c=d.l.knee.clone().lerp(d.l.ankle,.12);
   const curve=a.multiplyScalar((1-u)**2).addScaledVector(b,2*(1-u)*u).addScaledVector(c,u*u);
   centre.lerp(curve,flex);q=d.qT.clone().slerp(d.qS,u*u*(3-2*u));
  }
  const radial=new V(rest.x-d.side*s.hipSpread,0,rest.z).applyQuaternion(q);
  if(Math.abs(t-1)<.125){const v=radial.dot(d.outer),blend=Math.max(0,1-Math.abs(t-1)/.125);radial.addScaledVector(d.outer,v*(v>0?-.06:-.13)*flex*blend);}
  const mix= t<.58?.90:t<1.35?.96:.67;
  return {pos:centre.add(radial),a:mix*flex};
 });
 function measure(points){
  let min=Infinity,max=0,collapsed=0,minArea=Infinity;
  for(const tri of m.triangles){const [a,b,c]=tri.map(i=>points[i]),[x,y,z]=tri.map(i=>m.vertices[i].rest),ar=b.clone().sub(a).cross(c.clone().sub(a)).length()*.5,rest=y.clone().sub(x).cross(z.clone().sub(x)).length()*.5;minArea=Math.min(minArea,ar);if(ar<.05)collapsed++;if(rest>.05){min=Math.min(min,ar/rest);max=Math.max(max,ar/rest);}}
  return {minAreaRatio:min,maxAreaRatio:max,collapsed,minArea};
 }
 // Local safety limiter: a single triangle in a slim actor's inner fold
 // must not force the whole leg back into the curved baseline.
 const triArea=(p,t)=>p[t[1]].clone().sub(p[t[0]]).cross(p[t[2]].clone().sub(p[t[0]])).length()*.5;
 const rest=m.vertices.map(v=>v.rest),limits=m.triangles.map(t=>{const a=triArea(rest,t),b=triArea(m.points,t);return {min:Math.max(.05,Math.min(a*.12,b*.72)),max:Math.max(a*4,b+a*1.4)};});
 const factors=targets.map(t=>t.a>0?1:0);
 for(let iter=0;iter<12;iter++){
  const points=m.points.map((v,i)=>v.clone().lerp(targets[i].pos,targets[i].a*factors[i])),bad=new Set();
  for(let i=0;i<m.triangles.length;i++){const t=m.triangles[i],a=triArea(points,t),lim=limits[i];if(a<lim.min||a>lim.max)for(const j of t)if(factors[j]>.001)bad.add(j);}
  if(!bad.size){const stats=measure(points);if(stats.collapsed<=m.stats.collapsed&&stats.minAreaRatio>=Math.min(.12,m.stats.minAreaRatio)*.65&&stats.maxAreaRatio<=Math.max(4,m.stats.maxAreaRatio+1.4)){
    let before=0,after=0,n=0,mean=0;for(let i=0;i<targets.length;i++)if(targets[i].a>.01){before+=m.points[i].distanceTo(targets[i].pos);after+=points[i].distanceTo(targets[i].pos);mean+=factors[i];n++;}
    return {...m,points,stats:{...m.stats,...stats,pantsKnees:strength*mean/Math.max(1,n),pantsKneeTargetErrorBefore:before/Math.max(1,n),pantsKneeTargetErrorAfter:after/Math.max(1,n),pantsKneeCorrectedVertices:n,pantsKneeLocalLimit:true}};
   }break;}
  for(const j of bad)factors[j]*=.50;
 }
 const kneeTrials=[];
 for(const factor of [1,.85,.70,.56,.42,.32,.24,.16,.10,.05]){
  const points=m.points.map((v,i)=>v.clone().lerp(targets[i].pos,targets[i].a*factor)),stats=measure(points);
  if(stats.collapsed>m.stats.collapsed||stats.minAreaRatio<Math.min(.12,m.stats.minAreaRatio)*.65||stats.maxAreaRatio>Math.max(4.0,m.stats.maxAreaRatio+1.4)){kneeTrials.push({factor,...stats});continue;}
  // Quantify centerline straightness relative to real joints before and after.
  let before=0,after=0,n=0;for(let i=0;i<targets.length;i++)if(targets[i].a>.01){before+=m.points[i].distanceTo(targets[i].pos);after+=points[i].distanceTo(targets[i].pos);n++;}
  return {...m,points,stats:{...m.stats,...stats,pantsKnees:strength*factor,pantsKneeTargetErrorBefore:before/Math.max(1,n),pantsKneeTargetErrorAfter:after/Math.max(1,n),pantsKneeCorrectedVertices:n}};
 }
 return {...m,stats:{...m.stats,pantsKnees:0,pantsKneeRejected:true,pantsKneeTrials:kneeTrials}};
}

// Pose-local seat gusset: the rear pelvis/crotch saddle is one continuous
// garment, not two independent thigh caps. Extend only the shared rear
// fabric bridge during bilateral hip flexion; do not deform the body bones,
// waistband, knees, or cuffs. Safety checks keep the index topology intact.
function correctRearSeat(m,solved){
 if(!solved||!['pants','shorts'].includes(m.name))return m;
 const s=solved.actorRig.skel,q=solved.bones3D.pelvisQuat,inv=q.clone().invert();
 const flex=Math.min(...['left','right'].map(k=>Math.max(0,solved.legs[k].knee.clone().sub(solved.legs[k].hip).normalize().applyQuaternion(inv).z)));
 const u=clamp((flex-.35)/.60,0,1),weight=u*u*(3-2*u);
 if(weight<.001)return {...m,stats:{...m.stats,rearSeatCorrection:0,rearSeatVertices:0}};
 const radius=s.hipSpread+s.thighW*.5,depth=Math.max(s.profileBack,s.profileChest)*.45;
 const offsets=m.vertices.map(v=>{
  const r=v.rest,h=s.legSpan-r.y;
  if(h<=0||h>=33||r.z>=0)return new V();
  const center=1-clamp(Math.abs(r.x)/radius,0,1),back=clamp(-r.z/depth,0,1),ring=clamp(1-Math.abs(h-13)/20,0,1);
  return new V(0,-Math.min(12,s.legSpan*.095)*weight*center*back*ring,0).applyQuaternion(q);
 });
 const area=(a,b,c)=>b.clone().sub(a).cross(c.clone().sub(a)).length()*.5;
 for(const factor of [1,.8,.6,.4,.2]){
  const points=m.points.map((p,i)=>p.clone().addScaledVector(offsets[i],factor));
  let min=Infinity,max=0,collapsed=0,minArea=Infinity,valid=true;
  for(const t of m.triangles){
   const [a,b,c]=t.map(i=>points[i]),[x,y,z]=t.map(i=>m.vertices[i].rest);
   const ar=area(a,b,c),rest=area(x,y,z),prior=area(...t.map(i=>m.points[i]));
   if(ar<Math.max(.05,Math.min(rest*.12,prior*.65))||ar>Math.max(rest*4,prior+rest*1.2)){valid=false;break;}
   minArea=Math.min(minArea,ar);if(ar<.05)collapsed++;if(rest>.05){min=Math.min(min,ar/rest);max=Math.max(max,ar/rest);}
  }
  if(!valid||collapsed>m.stats.collapsed)continue;
  return {...m,points,stats:{...m.stats,minAreaRatio:min,maxAreaRatio:max,minArea,collapsed,rearSeatCorrection:Math.max(...offsets.map(v=>v.length()))*factor,rearSeatVertices:offsets.filter(v=>v.length()*factor>.03).length}};
 }
 return {...m,stats:{...m.stats,rearSeatCorrection:0,rearSeatVertices:0,rearSeatRejected:true}};
}
export function correctCartoon9Cloth(m,solved=null){
 if(!m)return m;
 let adjusted=m.name==='pants'?correctPantsKnees(m,solved):m;
 adjusted=correctRearSeat(adjusted,solved);
 if(solved&&m.name==='shirt'){
  const s=solved.actorRig.skel,q=solved.bones3D.pelvisQuat.clone(),inv=q.clone().invert(),flex=['left','right'].map(k=>Math.max(0,solved.legs[k].knee.clone().sub(solved.legs[k].hip).normalize().applyQuaternion(inv).z));
  const points=m.points.map(v=>v.clone()),smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};let maxLift=0;
  const width=Math.max(s.waistHalf,s.hipSpread+s.thighW*.5),dep=Math.max(s.profileChest,s.profileBack);
  for(let i=0;i<points.length;i++){const r=m.vertices[i].rest,h=r.y-s.legSpan;if(h>s.torsoLen*.31)continue;const w=smooth(clamp(1-(h+5.5)/(s.torsoLen*.31+5.5),0,1)),side=smooth(clamp(.5+r.x/(width*2),0,1)),f=lerp(flex[0],flex[1],side),front=smooth(clamp(.5+r.z/(2*dep),0,1)),lift=w*f*(3.5+front*8.5);points[i].add(new V(0,lift,w*f*front*2.4).applyQuaternion(q));maxLift=Math.max(maxLift,lift);}
  let min=Infinity,max=0,collapsed=0,minArea=Infinity;for(const tri of m.triangles){const [x,y,z]=tri.map(i=>points[i]),[u,v,w]=tri.map(i=>m.vertices[i].rest),ar=y.clone().sub(x).cross(z.clone().sub(x)).length()*.5,rest=v.clone().sub(u).cross(w.clone().sub(u)).length()*.5;minArea=Math.min(minArea,ar);if(ar<.05)collapsed++;if(rest>.05){min=Math.min(min,ar/rest);max=Math.max(max,ar/rest);}}
  if(collapsed<=m.stats.collapsed&&min>=Math.min(.16,m.stats.minAreaRatio)-.01&&max<=m.stats.maxAreaRatio+.5)adjusted={...m,points,stats:{...m.stats,minAreaRatio:min,maxAreaRatio:max,minArea,collapsed,hemLift:maxLift,hemRejected:false}};
  else adjusted={...m,stats:{...m.stats,hemLift:0,hemRejected:true}};
 }
 return correctEdges(adjusted);
}
