// Cartoon9: stable calibrated mesh from approved Ciwa Face8/Corona9.
// Each actor owns a mesh from its own V3 proportions and hair/face metadata.
import {buildFrontFacePath,buildProfileFacePath,drawNose,drawStyledLips} from '../../character-face.js';
import {eyeMotion,mouthMotion} from '../../face-motion.js';
import {shadeRaster} from './scene-lighting.js';
import {boundaryCandidates} from './cartoon9-raster.js';
import {CARTOON9_HEADWEAR,CARTOON9_EYEWEAR,extendCartoon9Geometry,materialOfHeadVertex,customLookPalette,drawCustomFaceDetails} from './cartoon9-look.js';
import {resolveGrooming,groomingCoverage,addGroomingGeometry} from './cartoon9-grooming.js';
import {tryGPUHeadRaster,tryGPUHeadShade} from './cartoon9-head-gpu.js';
const INK='#201d31',CREAM='#fff4db';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,u)=>a+(b-a)*u,smoothstep=u=>{const x=clamp(u,0,1);return x*x*(3-2*x);};
function parseRgb(col){if(col[0]==='#')return [1,3,5].map(i=>parseInt(col.slice(i,i+2),16));const m=col.match(/\d+/g);return m?[Number(m[0]),Number(m[1]),Number(m[2])]:[0,0,0];}
function mix(a,b,f){const ca=parseRgb(a),cb=parseRgb(b);return 'rgb('+ca.map((v,i)=>Math.round(lerp(v,cb[i],f))).join(',')+')';}
export const CARTOON9_CAST=Object.freeze(['ciwa','chris','japosai','joan','alex','yeya','lia']);
export function supportsCartoon9Head(spec){return !!spec&&CARTOON9_HEADWEAR.includes(spec.headwear||'none')&&CARTOON9_EYEWEAR.includes(spec.eyewear||'none');}
export function resolveCartoon9Hair(spec){const cfg=spec.hairConfig||{},kind=spec.style||'short',front=cfg.front||kind;return {kind,volume:cfg.volume??.75,curls:/curly|curls/i.test(front+' '+kind),fade:/fade/i.test((cfg.sides||'')+' '+kind),bun:kind==='bun',pony:kind==='ponytail',bald:kind==='bald'&&!resolveGrooming(spec),grooming:resolveGrooming(spec)};}
const face8Cache=new WeakMap();
function buildCartoon9HeadMesh(proxy){
 let cached=face8Cache.get(proxy);if(cached)return cached;
 const m=proxy.headM,f=proxy.face,spec=proxy.spec,ciwa=spec.id==="ciwa",hairProfile=resolveCartoon9Hair(spec),cv=document.createElement('canvas'),c=cv.getContext('2d');
 const front=new Path2D(buildFrontFacePath(m,0,f)),profile=new Path2D(buildProfileFacePath(m,f)),fr=new Path2D(),pr=new Path2D();
 fr.ellipse(0,-10,m.rx+8,(m.botY-m.topY)*.53,0,0,Math.PI*2);pr.ellipse(-8,-12,m.rx,Math.max(58,(m.botY-m.topY)*.5),0,0,Math.PI*2);
 function span(a,b,y){let min=Infinity,max=-Infinity;for(let x=-105;x<=105;x+=.5)if(c.isPointInPath(a,x,y)||c.isPointInPath(b,x,y)){min=Math.min(min,x);max=Math.max(max,x);}return min<=max?[min,max]:null;}
 let fMin=0,fMax=0,pMin=0,pMax=0;const fb=[],pb=[];for(let y=-105;y<=100;y+=.5){const a=span(fr,front,y),b=span(pr,profile,y);if(a)fb.push({y,a});if(b)pb.push({y,a:b});}fMin=fb[0].y;fMax=fb.at(-1).y;pMin=pb[0].y;pMax=pb.at(-1).y;
 function at(l,y){const i=clamp((y-l[0].y)*2,0,l.length-1),a=Math.floor(i),b=Math.min(a+1,l.length-1),u=i-a;return [lerp(l[a].a[0],l[b].a[0],u),lerp(l[a].a[1],l[b].a[1],u)];}
 const N=72,VN=76,vertices=[],triangles=[];
 const profileAt=y=>at(pb,lerp(pMin,pMax,clamp((y-fMin)/(fMax-fMin),0,1)));
 // One watertight topology. The width is calibrated to the approved front art,
 // the depth to the approved profile art. Facial relief is concentrated on the front meridian.
 for(let i=0;i<=VN;i++){
  const t=(1-Math.cos(i*Math.PI/VN))*.5,y=lerp(fMin,fMax,t),[lo,hi]=at(fb,y),[back,fore]=profileAt(y),xC=(lo+hi)*.5,rx=Math.max(.22,(hi-lo)*.5),zc=(back+fore)*.5,rz=Math.max(.22,(fore-back)*.5);
  const frontalBump=8.5*Math.exp(-Math.pow((y-24)/9,2))+3.0*Math.exp(-Math.pow((y-47)/5,2));const relief=Math.min(rz*.16,frontalBump),base=rz-relief;
  for(let j=0;j<N;j++){const th=j*Math.PI*2/N,co=Math.cos(th);const x=xC+rx*Math.sin(th),socket=co>0?11.5*Math.exp(-Math.pow((Math.abs(x)-26*(f.eyeSpacing||1))/15,2)-Math.pow((y-12)/18,2))*smoothstep(co/.4):0,z=zc+(co>=0?base*co+relief*Math.pow(co,7):rz*co)-socket;let gx=x,gy=y,gz=z;
     if(!ciwa&&hairProfile.curls){const phi=-Math.asin(clamp(2*t-1,-1,1)),l=Math.acos(clamp(co,-1,1)),crown=smoothstep((phi-.38)/.36),tuft=(4.1+2.8*Math.sin(th*11+phi*8)*Math.cos(phi*16))*hairProfile.volume*crown;gx+=Math.sin(th)*tuft*.58;gz+=co*tuft*.58;gy-=tuft;}
     vertices.push({x:gx,y:gy,z:gz,co,ear:0,uvx:x,uvy:y});}
 }
 for(let i=0;i<VN;i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N;triangles.push([a,b,b+N],[a,b+N,a+N]);}
 const earSize=f.earSize||1;
 for(const side of [-1,1]){const start=vertices.length,lat=20,lon=40,cx=side*(m.cheekHalf+1),cy=16,cz=-10,earWide=ciwa?1:f.earShape==="small"?.83:f.earShape==="protruding"?1.10:1,ex=13.8*earSize*earWide,ey=15.6*earSize,ez=13.1*earSize;
  for(let i=0;i<=lat;i++){const ph=(i/lat-.5)*Math.PI;for(let j=0;j<lon;j++){const th=j/lon*2*Math.PI,X=Math.sin(th)*Math.cos(ph),Y=Math.sin(ph),Z=Math.cos(th)*Math.cos(ph);vertices.push({x:cx+X*ex,y:cy+Y*ey,z:cz+Z*ez,co:0,ear:side,uvx:X,uvy:Y,uvz:Z});}}
  for(let i=0;i<lat;i++)for(let j=0;j<lon;j++){const a=start+i*lon+j,b=start+i*lon+(j+1)%lon;triangles.push([a,b,b+lon],[a,b+lon,a+lon]);}
 }
 // Hair volume follows the head and is occluded in the same depth buffer.
 if(!ciwa){
  const ellipsoid=(cx,cy,cz,rx,ry,rz,material)=>{
   const start=vertices.length,lat=16,lon=32;
   for(let i=0;i<=lat;i++){const ph=(i/lat-.5)*Math.PI;for(let j=0;j<lon;j++){const th=j/lon*2*Math.PI,X=Math.sin(th)*Math.cos(ph),Y=Math.sin(ph),Z=Math.cos(th)*Math.cos(ph);vertices.push({x:cx+X*rx,y:cy+Y*ry,z:cz+Z*rz,co:0,ear:material,uvx:X,uvy:Y,uvz:Z});}}
   for(let i=0;i<lat;i++)for(let j=0;j<lon;j++){const a=start+i*lon+j,b=start+i*lon+(j+1)%lon;triangles.push([a,b,b+lon],[a,b+lon,a+lon]);}
  };
  if(hairProfile.bun&&!hairProfile.grooming)ellipsoid(0,fMin+7,-m.rx*.88,m.rx*.38,24,22,3);
  if(hairProfile.curls)for(let k=0;k<9;k++){const theta=(-1.25+k*2.5/8),xx=Math.sin(theta)*m.rx*.56,zz=Math.cos(theta)*m.rx*.64;ellipsoid(xx,fMin+14+Math.abs(Math.sin(theta))*8,zz,9+2*Math.cos(k*1.8),10,10,3);}
  if(hairProfile.pony&&!hairProfile.grooming){ellipsoid(0,fMin+25,-m.rx*.90,15,17,17,3);ellipsoid(0,fMin+76,-m.rx*1.04,19,49,16,3);}
  if(spec.earrings)for(const side of [-1,1]){
   const cx=side*(m.cheekHalf+4),cy=16+12*earSize,cz=-8,major=7.4,minor=1.55,start=vertices.length,N=24,R=8;
   for(let i=0;i<N;i++)for(let j=0;j<R;j++){const th=i*2*Math.PI/N,ph=j*2*Math.PI/R;vertices.push({x:cx+(major+minor*Math.cos(ph))*Math.cos(th),y:cy+(major+minor*Math.cos(ph))*Math.sin(th),z:cz+minor*Math.sin(ph),ear:4,co:0,uvx:Math.cos(th),uvy:Math.sin(th),uvz:Math.sin(ph)});}
   for(let i=0;i<N;i++)for(let j=0;j<R;j++){const a=start+i*R+j,b=start+((i+1)%N)*R+j,c=start+((i+1)%N)*R+(j+1)%R,d=start+i*R+(j+1)%R;triangles.push([a,b,c],[a,c,d]);}
  }
 }
 const groomVertices=addGroomingGeometry(hairProfile.grooming,{m,fMin,frontAt:y=>at(fb,y),profileAt,vertices,triangles});
 const personalization=extendCartoon9Geometry({spec,m,fMin,fMax,frontAt:y=>at(fb,y),profileAt,vertices,triangles,legacy:!!hairProfile.grooming||(CARTOON9_CAST.includes(spec.id)&&!spec.cartoon9Look)});
 cached={vertices,triangles,groomVertices,fMin,fMax,N,VN,frontRanges:fb,profileRanges:pb,profileAt,frontAt:(y)=>at(fb,y),personalization};face8Cache.set(proxy,cached);return cached;
}
export function cartoon9ContactPoint(ev,kind){
 if(typeof document==='undefined')return null;
 const m=buildCartoon9HeadMesh(ev.proxy),p=ev.params,scale=ev.scale;
 const y=kind==='mouth'?47:kind==='nose'?24:29,[lo,hi]=m.frontAt(y),[back,fore]=m.profileAt(y);
 const rx=(hi-lo)*.5,xc=(hi+lo)*.5,rz=(fore-back)*.5,zc=(fore+back)*.5;
 const th=kind==='cheekL'?-.86:kind==='cheekR'?.86:0;
 const x=xc+rx*Math.sin(th),z=zc+rz*Math.cos(th);
 const cy=Math.cos(p.yaw||0),sy=Math.sin(p.yaw||0),cp=Math.cos(p.pitch||0),sp=Math.sin(p.pitch||0);
 const Y=y*cp+z*sp,Z=-y*sp+z*cp,X=x*cy+Z*sy,dep=-x*sy+Z*cy,cr=Math.cos(p.roll||0),sr=Math.sin(p.roll||0);
 return ev.headWorldPos.clone().set(ev.headWorldPos.x+(X*cr-Y*sr)*scale,ev.headWorldPos.y-(X*sr+Y*cr)*scale,ev.headWorldPos.z+dep*scale);
}
export function renderCartoon9Head(c,ev){
 const {proxy,params,centerProj,scale}=ev,{spec,face,headM:m}=proxy,mesh=buildCartoon9HeadMesh(proxy),rawYaw=params.yaw||0,pitch=clamp(params.pitch||0,-.65,.75),cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(rawYaw),sy=Math.sin(rawYaw),sc=scale*(centerProj.k??(ev.camera?.scale??1));
 const style=resolveCartoon9Hair(spec),ciwa=spec.id==="ciwa",skin=spec.skin||"#cf8e66",hair=spec.hair||"#231c26",sk=parseRgb(skin),ha=parseRgb(hair),ink=parseRgb(INK);
 const custom=!!spec.cartoon9Look||!CARTOON9_CAST.includes(spec.id),pal=customLookPalette(spec).map(parseRgb),extra=["hat","horns","propeller","ears","crown"].includes(spec.headwear);
 const groom=style.grooming;
 const S=ev.cartoon9Quality==="preview"?1:2,x0=groom?-155:ciwa&&!custom?-104:extra?-148:-124,y0=groom?-165:ciwa&&!custom?-104:extra?-160:-135,W=-2*x0,H=-2*y0,w=W*S,h=H*S;
 // Facial illustration is painted ONCE in head-local UV space, preserving feature proportions.
 const len=w*h,resources=(mesh.resources??=new Map());let buf=resources.get(S);
 if(!buf){const tex=document.createElement('canvas'),cv=document.createElement('canvas');tex.width=cv.width=w;tex.height=cv.height=h;const tc=tex.getContext('2d',{willReadFrequently:true}),oc=cv.getContext('2d');buf={tex,tc,cv,oc,im:oc.createImageData(w,h),zbuf:new Float32Array(len),id:new Int8Array(len),ux:new Float32Array(len),uy:new Float32Array(len),uz:new Float32Array(len),co:new Float32Array(len),eyeDepth:new Float32Array(len),pts:mesh.vertices.map(p=>({...p}))};resources.set(S,buf);}
 const {tex,tc,cv,oc,im,zbuf,id,ux,uy,uz,co,eyeDepth,pts}=buf;tc.resetTransform();tc.clearRect(0,0,w,h);tc.scale(S,S);tc.translate(-x0,-y0);tc.lineJoin='round';tc.lineCap='round';im.data.fill(0);zbuf.fill(-Infinity);id.fill(0);eyeDepth.fill(-Infinity);
 const paint=(p,fill,stroke=INK,width=3.2)=>{if(fill){tc.fillStyle=fill;tc.fill(p);}if(stroke){tc.strokeStyle=stroke;tc.lineWidth=width>=2.8?3.2:1.6;tc.stroke(p);}};
 const path=(d,fill,stroke=INK,width=3.2)=>paint(typeof d==='string'?new Path2D(d):d,fill,stroke,width);
 const oval=(x,y,rx,ry,fill,stroke=null,width=2,rot=0)=>{const p=new Path2D();p.ellipse(x,y,Math.max(.5,rx),Math.max(.5,ry),rot,0,Math.PI*2);paint(p,fill,stroke,width);};
 const line=(a,b,width,col)=>{tc.beginPath();tc.moveTo(...a);tc.lineTo(...b);tc.lineWidth=width>=2.8?3.2:1.6;tc.strokeStyle=col;tc.stroke();};
 const dh={c:tc,path,oval,paint,line},mood=params.expression||'neutral',speaking=!!params.speaking,tr=params.track??{from:{mood,action:'idle',speaking},to:{mood,action:'idle',speaking},u:1},blink=clamp(params.blink||0,0,1);
 const eS=face.eyeSize||1,esp=face.eyeSpacing||1,sitcomFinish=ev.cartoon9Finish==="sitcom";
 for(const side of [-1,1]){const e=eyeMotion(tr.from,tr.to,tr.u,false,side,face),x=side*26*esp,y=13,rx=(sitcomFinish?13:12)*eS,ry=Math.max(2,e.height*(sitcomFinish?.80:1)*(1-blink)*eS*(custom?({almond:.86,hooded:.78,narrow:.67,wide:1.13,droopy:.83,sharp:.74}[face.eyeShape]??1):1)),gx=clamp(params.gazeX||0,-5.5,5.5),gy=clamp((e.gaze||0)+(params.gazeY||0),-5.5,5.5);
  tc.save();tc.translate(x,y);if(face.eyeTilt)tc.rotate(-side*face.eyeTilt);
  if(blink>.87||e.closed>.87)path('M-10 2 Q0 6 10 1',null,INK,3.2);else{
   let eyePath; if(sitcomFinish){eyePath=new Path2D();eyePath.moveTo(-rx,0);eyePath.bezierCurveTo(-rx*.76,-ry*1.20,rx*.72,-ry*1.20,rx,0);eyePath.bezierCurveTo(rx*.72,ry*1.14,-rx*.73,ry*1.14,-rx,0);eyePath.closePath();paint(eyePath,'#fffcf4',INK,2.1);}else{eyePath=new Path2D();eyePath.ellipse(0,0,rx,ry,0,0,Math.PI*2);paint(eyePath,'#fffcf4',INK,2.1);}tc.save();tc.clip(eyePath);const p=e.pupil*(sitcomFinish?.78:1)*eS,ih=sitcomFinish?Math.min(e.iris*.78,ry*.91):Math.min(e.iris,e.height*.85)*eS;oval(gx,gy,p,ih,face.eyeColor||INK);oval(gx+(sitcomFinish?0:.4),gy,p*(sitcomFinish?.62:.52),ih*(sitcomFinish?.65:.58),INK);oval(gx-(sitcomFinish?1.7:2.2),gy-(sitcomFinish?2.5:3.8),sitcomFinish?1.5:2.7,sitcomFinish?1.5:2.7,'white');tc.restore();
   const lid=clamp((e.lid||0)+(params.squint||0),0,.85);if(lid>.06){const ly=lerp(-ry,-ry*.12,lid);tc.save();tc.beginPath();tc.ellipse(0,0,rx,ry,0,0,Math.PI*2);tc.clip();path(`M${-rx-1} ${ly} H${rx+1} V${-ry-3} H${-rx-1}Z`,skin,null);line([-rx,ly],[rx,ly],1.6,INK);tc.restore();}
  }
  if(!ciwa&&spec.gender==='female'&&blink<.75&&e.closed<.75){path(`M${side*7} ${-ry*.55} Q${side*12} ${-ry*.80} ${side*14} ${-ry*1.05}`,null,INK,1.6);}
  const br=(side>0?params.browRaiseR:params.browRaiseL)||0;tc.scale(side,1);if(custom){const bend=({flat:0,arched:-3,thick:-1,angled:-2,bushy:-1,thin:0}[face.browShape]??0);tc.lineWidth=3.2*(face.browThickness??1);tc.strokeStyle=INK;tc.stroke(new Path2D(`M-11 ${e.inner-br*6} Q0 ${e.arc-br*9+bend} 11 ${e.outer-br*4}`));}else path(`M-11 ${e.inner-br*6} Q0 ${e.arc-br*9} 11 ${e.outer-br*4}`,null,INK,3.2);tc.restore();
 }
 const eyeTexture=tc.getImageData(0,0,w,h).data;tc.clearRect(x0,y0,W,H);tc.save();const noseYaw=Math.abs(Math.atan2(Math.sin(rawYaw),Math.cos(rawYaw)));const noseDetailAlpha=(1-.58*smoothstep((noseYaw-.35)/.89))*(1-smoothstep((noseYaw-1.28)/.43));tc.globalAlpha=noseDetailAlpha;drawNose(dh,'front',0,face,skin,mix(skin,INK,.22),INK);tc.restore();
 drawCustomFaceDetails(tc,spec,face,skin,hair,!custom);
 const realMouth=speaking||params.jawOpen>.04?clamp(params.jawOpen||0,0,1):null,mouthVals=mouthMotion(tr.from,tr.to,tr.u,speaking?(params.jawOpen||0):0,face);
 // Derive the oral cavity parameters from the same viseme that drives the lips.
 const v=params.viseme||'A',mw=face.mouthWidth??1,baseOpen=1.2+(realMouth??0)*12,baseWidth=(10+(realMouth??0)*9)*mw;
 const open=realMouth!==null?(realMouth<.08||v==='closed'||v==='FV'?0:v==='O'?Math.max(8,baseOpen*1.08):v==='E'?Math.max(4,baseOpen*.62):baseOpen):Math.max(0,mouthVals[3]);
 const cavityY=realMouth!==null?47:mouthVals[1],cavityW=realMouth!==null?(v==='O'?Math.max(7.5,baseWidth*.56):v==='E'?baseWidth*1.18:baseWidth):mouthVals[0];
 // Use one mouth silhouette at a time: the frontal UV illustration is exact
 // when near front, while the projected oral patch continuously narrows from
 // 3/4 to profile. No translucent duplicate during an angle change.
 const az=Math.abs(Math.atan2(Math.sin(rawYaw),Math.cos(rawYaw))),profileOpen=v==='FV'&&realMouth!==null&&realMouth>=.08?2.7:open;
 const projectedMouth=az>.65&&profileOpen>1.8,profileMorph=smoothstep((az-.65)/.66),profileMouth=projectedMouth?1-smoothstep((az-1.72)/.36):0,sideStretch=1;
 if(!projectedMouth)drawStyledLips(dh,{profile:false,yaw:0,face,skin,mix,ink:INK,cream:CREAM,mood,mouthVals,realMouth,viseme:params.viseme});
 const texture=tc.getImageData(0,0,w,h).data;
 // Articulated lower jaw, same topology and UV for CPU and GPU.
 const jawAmount=smoothstep((open-1)/12),jawAngle=.115*jawAmount;
 for(let i=0;i<mesh.vertices.length;i++){
  const p=mesh.vertices[i],q=pts[i];let y=p.y,z=p.z;
  if(jawAmount>0&&p.ear===0){
   const radial=Math.hypot(p.uvx/(cavityW*sideStretch*1.08+1), (p.uvy-cavityY)/Math.max(3,open*.86));
   const groove=smoothstep((1-radial)*2.6)*smoothstep((p.co-.3)/.5);
   z-=7*jawAmount*groove;
   const hingeY=22,hingeZ=-15,w=smoothstep((p.uvy-(cavityY-2))/18)*smoothstep((p.co+.28)/.85),a=jawAngle*w;
   const dy=y-hingeY,dz=z-hingeZ;y=hingeY+dy*Math.cos(a)+dz*Math.sin(a);z=hingeZ-dy*Math.sin(a)+dz*Math.cos(a);
  }
  const P=y*cp+z*sp,Z=-y*sp+z*cp;q.x=p.x*cy+Z*sy;q.y=P;q.z=-p.x*sy+Z*cy;q.uvz=p.uvz||0;
 }
 const wantsGPU=ev.cartoon9Backend==='gpu',gpuUsed=wantsGPU&&tryGPUHeadRaster(pts,mesh.triangles,w,h,x0,y0,S,id,zbuf,ux,uy,uz,co);if(!gpuUsed){id.fill(0);zbuf.fill(-Infinity);
 for(const tri of mesh.triangles){const a=pts[tri[0]],b=pts[tri[1]],d=pts[tri[2]],ax=(a.x-x0)*S,ay=(a.y-y0)*S,bx=(b.x-x0)*S,by=(b.y-y0)*S,dx=(d.x-x0)*S,dy=(d.y-y0)*S,den=(bx-ax)*(dy-ay)-(by-ay)*(dx-ax);if(Math.abs(den)<1e-7)continue;const minX=Math.max(0,Math.floor(Math.min(ax,bx,dx))),maxX=Math.min(w-1,Math.ceil(Math.max(ax,bx,dx))),minY=Math.max(0,Math.floor(Math.min(ay,by,dy))),maxY=Math.min(h-1,Math.ceil(Math.max(ay,by,dy)));
  for(let Y=minY;Y<=maxY;Y++)for(let X=minX;X<=maxX;X++){const px=X+.5-ax,py=Y+.5-ay,u=(px*(dy-ay)-py*(dx-ax))/den,v=((bx-ax)*py-(by-ay)*px)/den;if(u<-.00001||v<-.00001||u+v>1.00001)continue;const k=Y*w+X,A=1-u-v,z=a.z*A+b.z*u+d.z*v;if(z<=zbuf[k])continue;zbuf[k]=z;id[k]=materialOfHeadVertex(a);ux[k]=a.uvx*A+b.uvx*u+d.uvx*v;uy[k]=a.uvy*A+b.uvy*u+d.uvy*v;uz[k]=a.uvz*A+b.uvz*u+d.uvz*v;co[k]=a.co*A+b.co*u+d.co*v;}
 }
}
 let visibleFaceTex=0,visibleEar=0;const radius=1.5*S,R=Math.ceil(radius),edgeMask=boundaryCandidates(id,w,h,R),data=im.data,inkR=ink[0],inkG=ink[1],inkB=ink[2];
 const gpuShaded=gpuUsed&&tryGPUHeadShade(w,h,S,x0,y0,mesh,m,style,spec,ciwa,sk,ha,ink,texture,data);
 if(gpuShaded){for(let i=3;i<data.length;i+=4){const a=data[i];if(a===253){visibleFaceTex++;data[i]=255;}else if(a===254){visibleEar++;data[i]=255;}}}
 else {
 data.fill(0);
 for(let Y=0;Y<h;Y++)for(let X=0;X<w;X++){const j=Y*w+X,mat=id[j];if(!mat&&!edgeMask[j])continue;let edge=false,earBorder=false;
  if(edgeMask[j])for(let dy=-R;dy<=R&&!edge;dy++)for(let dx=-R;dx<=R;dx++){if(dx*dx+dy*dy>radius*radius)continue;const xx=X+dx,yy=Y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const k=yy*w+xx,o=id[k];if(!!o!==!!mat)edge=true;else if(mat&&o&&o!==mat&&dx*dx+dy*dy<=Math.max(1,3*(S/2)**2)&&Math.abs(zbuf[k]-zbuf[j])>1.5)earBorder=true;}
  if(!mat&&!edge)continue;const o=j*4;if(edge||earBorder){data[o]=inkR;data[o+1]=inkG;data[o+2]=inkB;data[o+3]=255;continue;}
  let r=sk[0],g=sk[1],b=sk[2];
  if(mat===1){
   const y=uy[j],x=ux[j],l=Math.acos(clamp(co[j],-1,1)),yy=clamp((2*(y-mesh.fMin)/(mesh.fMax-mesh.fMin)-1),-1,1),phi=-Math.asin(yy);
   let hairA=0;
   if(ciwa&&!style.grooming){const rear=smoothstep((l-1.55)/1.12),temple=smoothstep((l-1.18)/.39),upper=lerp(.29,.64,rear)+.025*Math.cos(l*2),lower=lerp(-.17,-1.04,rear),sideHair=temple*smoothstep((upper-phi+.025)/.10)*smoothstep((phi-lower+.035)/.17);
    // Short dark hair comes over the top; a softly receding hairline joins the temples.
    const hairline=lerp(.64,.27,smoothstep((l-.65)/1.05))+.075*Math.exp(-Math.pow((l-.66)/.35,2));
    const top=smoothstep((phi-hairline+.025)/.11),cover=1-(1-sideHair)*(1-top);
    // Circular thinning area in head-local scalp space, centred behind the crown.
    const centerPhi=1.00,angle=Math.acos(clamp(Math.sin(phi)*Math.sin(centerPhi)+Math.cos(phi)*Math.cos(centerPhi)*Math.cos(l-Math.PI),-1,1));
    const fade=1-.94*Math.exp(-Math.pow(angle/.43,2)),micro=.026*Math.sin(ux[j]*4.1+uy[j]*2.6)*Math.cos(ux[j]*3.7-uy[j]*4.3);
    hairA=clamp(cover*fade+(cover>0.03?micro*(1-fade):0),0,1);
   }
   if(!ciwa||style.grooming){
    // All fictional cast members retain their specified hairline and hair type, never Ciwa's crown fade.
    const hairline=(style.curls?.52:style.bun||style.pony?.43:.64)-(style.fade?.08:0);
    const frontLine=hairline+.045*Math.cos(l*2)+.025*Math.sin(l*10)*(style.curls?1:0);
    const fullTop=smoothstep((phi-lerp(frontLine,.04,smoothstep((l-.55)/1.15))+.015)/.038);
    const nape=lerp(.02,-.64,smoothstep((l-1.35)/.90));
    const scalp=smoothstep((l-1.17)/.25)*smoothstep((phi-nape)/.07);
    const taper=style.fade?lerp(.12,.99,smoothstep((phi-nape)/.57)):1;
    hairA=style.bald?0:style.grooming?groomingCoverage(style.grooming,x,l,phi,m.rx,hairline):clamp(1-(1-fullTop)*(1-scalp*taper),0,1);
   }
   const light=clamp(1.025-.035*((X-w*.5)/(w*.5))-.048*Math.max(0,yy),.91,1.10),grain=.016*Math.sin(l*67+phi*43)*Math.sin(l*43-phi*51);
   const shade=light+grain*hairA,keep=1-hairA;r=(r*keep+ha[0]*hairA)*shade;g=(g*keep+ha[1]*hairA)*shade;b=(b*keep+ha[2]*hairA)*shade;
   if(!ciwa&&spec.facialHair&&spec.facialHair!=="none"){
    const fh=spec.facialHair,nx=Math.abs(x)/Math.max(10,m.cheekHalf),frontBeard=smoothstep((co[j]-.01)/.10),full=fh==="fullBeard",curtain=fh==="chinCurtain";
    const cheekLine=lerp(43,23,smoothstep((nx-.25)/.68)),chinLine=lerp(53,32,smoothstep((nx-.55)/.41));
    let beard=full?smoothstep((y-cheekLine)/2.8)*frontBeard:curtain?smoothstep((y-chinLine)/2.8)*frontBeard:fh==="stubble"?smoothstep((y-42)/3)*.40*frontBeard:0;
    if(full&&Math.abs(x)<19&&y>35&&y<47)beard*=1-smoothstep((19-Math.abs(x))/4)*.82;
    const f=.98+.025*Math.sin(x*4+y*5),a=clamp(beard,0,.96);r=lerp(r,ha[0]*f,a);g=lerp(g,ha[1]*f,a);b=lerp(b,ha[2]*f,a);
   }
   // Only the front surface receives the illustration. Far eye and lip disappear by actual 3D self-occlusion.
   if(co[j]>.02){const tx=clamp(Math.floor((x-x0)*S),0,w-1),ty=clamp(Math.floor((y-y0)*S),0,h-1),k=(ty*w+tx)*4,alpha=texture[k+3]/255;if(alpha>.01){r=lerp(r,texture[k],alpha);g=lerp(g,texture[k+1],alpha);b=lerp(b,texture[k+2],alpha);visibleFaceTex++;}}
  }else if(mat===4){const f=.99+.045*Math.cos(ux[j]*15+uy[j]*13)+(groom?.length? .16*clamp(uz[j],-.4,1):0);r=ha[0]*f;g=ha[1]*f;b=ha[2]*f;}else if(mat===5){const f=1+.13*uz[j];r=212*f;g=161*f;b=65*f;}else if(mat>=6&&mat<=10){const rgb=pal[mat-6],f=clamp(.96+.10*uz[j],.83,1.12);r=rgb[0]*f;g=rgb[1]*f;b=rgb[2]*f;}else{
   visibleEar++;const x=ux[j],y=uy[j],z=uz[j],outer=Math.abs(x),depress=Math.exp(-((z+.12)**2*9+(y-.10)**2*6)),f=clamp(1-.20*depress-.06*Math.max(0,y),.68,1.04);r*=f;g*=f;b*=f;
   const folds=Math.abs(Math.sqrt((z+.08)**2*1.4+(y-.05)**2)-.47);if(folds<.045&&outer>.32&&!(z>.08&&y>.06)){r=lerp(r,inkR,.44);g=lerp(g,inkG,.44);b=lerp(b,inkB,.44);}
  }
  data[o]=Math.round(clamp(r,0,255));data[o+1]=Math.round(clamp(g,0,255));data[o+2]=Math.round(clamp(b,0,255));data[o+3]=255;
 }
}
  // Project each eye on a small tangent surface with fixed rig coordinates. Its aspect is authored,
 // not UV-stretched around the head. Occlude using the same skull depth array.
 let eyePixels=0;
 const surfaceZ=(x,y)=>{const [lo,hi]=mesh.frontAt(y),[back,fore]=mesh.profileAt(y),rx=Math.max(.22,(hi-lo)*.5),zc=(back+fore)*.5,rz=Math.max(.22,(fore-back)*.5),r=clamp((x-(lo+hi)*.5)/rx,-.999,.999),co=Math.sqrt(1-r*r);const relief=Math.min(rz*.16,8.5*Math.exp(-Math.pow((y-24)/9,2))+3*Math.exp(-Math.pow((y-47)/5,2)));const socket=11.5*Math.exp(-Math.pow((Math.abs(x)-26*(face.eyeSpacing||1))/15,2)-Math.pow((y-12)/18,2))*smoothstep(co/.4);return zc+(rz-relief)*co+relief*Math.pow(co,7)-socket;};
 const project=(x,y,z)=>{const Y=y*cp+z*sp,Z=-y*sp+z*cp;return {x:(x*cy+Z*sy-x0)*S,y:(Y-y0)*S,z:-x*sy+Z*cy};};
 // A single projected oral silhouette morphs toward a profile wedge. Every
 // anchor sits on the actual skull surface; the final mask also respects the
 // head material and facing direction. Upper teeth and tongue are clipped.
 let mouthPixels=0,teethPixels=0,tonguePixels=0;
 if(profileMouth>.001){
  const dir=Math.sin(rawYaw)>=0?1:-1,upperY=cavityY-profileOpen*.43,lowerY=cavityY+profileOpen*.52;
  const jawProject=(x,y)=>{
   let z=surfaceZ(x,y);
   const [lo,hi]=mesh.frontAt(y),rx=Math.max(.22,(hi-lo)*.5),u=clamp((x-(lo+hi)*.5)/rx,-.999,.999),co0=Math.sqrt(1-u*u);
   const radial=Math.hypot(x/(cavityW*1.08+1),(y-cavityY)/Math.max(3,open*.86));
   z-=7*jawAmount*smoothstep((1-radial)*2.6)*smoothstep((co0-.3)/.5);
   const a=jawAngle*smoothstep((y-(cavityY-2))/18)*smoothstep((co0+.28)/.85);
   const dy=y-22,dz=z+15;return project(x,22+dy*Math.cos(a)+dz*Math.sin(a),-15-dy*Math.sin(a)+dz*Math.cos(a));
  };
  const topAnchor=jawProject(0,upperY),botAnchor=jawProject(0,lowerY),tY=clamp(topAnchor.y,2,h-3),bY=clamp(botAnchor.y,tY+2,h-3),mid=(tY+bY)/2;
  function rim(y){const yy=clamp(Math.floor(y),1,h-2);for(let x=dir>0?w-1:0;x>=0&&x<w;x-=dir){if(id[yy*w+x]===1)return x;}return NaN;}
  const ux0=rim(tY),lx0=rim(bY),midX=rim(mid);
  if(Number.isFinite(ux0)&&Number.isFinite(lx0)&&Number.isFinite(midX)){
   const width=clamp(cavityW*.64,7.5,17)*S,nearTarget={x:midX-dir*width,y:mid},farTarget={x:midX-dir*.9*S,y:mid},topTarget={x:ux0-dir*1.75*S,y:tY},bottomTarget={x:lx0-dir*1.75*S,y:bY};
   const srcNear=jawProject(-dir*cavityW,cavityY),srcFar=jawProject(dir*cavityW,cavityY),srcTop=jawProject(0,cavityY-profileOpen*.84),srcBottom=jawProject(0,cavityY+profileOpen*.83);
   const inset3Q=4.2*S*Math.sin(Math.PI*clamp((az-.65)/.72,0,1));
   const morph=(a,b)=>({x:lerp(a.x,b.x,profileMorph)-dir*inset3Q,y:lerp(a.y,b.y,profileMorph)}),near=morph(srcNear,nearTarget),far=morph(srcFar,farTarget),top=morph(srcTop,topTarget),bottom=morph(srcBottom,bottomTarget);
   tc.resetTransform();tc.clearRect(0,0,w,h);tc.lineJoin='round';tc.lineCap='round';
   const shape=new Path2D(),tx=(far.x-near.x)*.24,ty=(far.y-near.y)*.24,vx=(bottom.x-top.x)*.24,vy=(bottom.y-top.y)*.24;
   shape.moveTo(near.x,near.y);shape.bezierCurveTo(near.x-vx,near.y-vy,top.x-tx,top.y-ty,top.x,top.y);
   shape.bezierCurveTo(top.x+tx,top.y+ty,far.x-vx,far.y-vy,far.x,far.y);
   shape.bezierCurveTo(far.x+vx,far.y+vy,bottom.x+tx,bottom.y+ty,bottom.x,bottom.y);
   shape.bezierCurveTo(bottom.x-tx,bottom.y-ty,near.x+vx,near.y+vy,near.x,near.y);shape.closePath();
   tc.fillStyle=INK;tc.fill(shape);tc.strokeStyle=mix(skin,'#b84d5e',clamp(.28+(face.lipFullness??.35)*.22,0,.62));tc.lineWidth=Math.max(1.3,S*(.8+(face.lipFullness??.35)*.65));tc.stroke(shape);
   tc.save();tc.clip(shape);
   const sideW=Math.max(2*S,Math.abs(far.x-near.x)),mouthH=Math.max(2*S,Math.abs(bottom.y-top.y));
   const center=(near.x+far.x)*.5;
   if((open>5.5||(v==='E'&&open>4.1)||v==='FV')&&v!=='O'){
    tc.fillStyle=CREAM;tc.beginPath();tc.ellipse(lerp(center,top.x,.28*profileMorph),top.y+mouthH*.11,sideW*.40,Math.max(S,mouthH*(v==='FV'?.28:v==='E'?.21:.13)),0,0,2*Math.PI);tc.fill();
   }
   if(open>4&&v!=='FV'){
    tc.fillStyle='#f67979';tc.beginPath();tc.ellipse(lerp(center,bottom.x,.40*profileMorph),bottom.y-mouthH*.19,sideW*.24,Math.max(S,mouthH*.16),0,0,Math.PI*2);tc.fill();
   }
   tc.restore();
   const minY=Math.max(0,Math.floor(Math.min(top.y,bottom.y,near.y,far.y)-6*S)),maxY=Math.min(h,Math.ceil(Math.max(top.y,bottom.y,near.y,far.y)+6*S)),minX=Math.max(0,Math.floor(Math.min(near.x,far.x,top.x,bottom.x)-6*S)),maxX=Math.min(w,Math.ceil(Math.max(near.x,far.x,top.x,bottom.x)+6*S)),cw=maxX-minX,ch=maxY-minY;
   if(cw>0&&ch>0){
    const oral=tc.getImageData(minX,minY,cw,ch).data;
    for(let Y=minY;Y<maxY;Y++)for(let X=minX;X<maxX;X++){
     const j=Y*w+X,o=j*4,t=((Y-minY)*cw+X-minX)*4,a=oral[t+3]/255*profileMouth;
     if(a<.01||id[j]!==1||co[j]<.05)continue;for(let q=0;q<3;q++)data[o+q]=Math.round(lerp(data[o+q],oral[t+q],a));data[o+3]=255;mouthPixels++;if(oral[t]>225&&oral[t+1]>205&&oral[t+2]>170)teethPixels++;if(oral[t]>225&&oral[t+1]<160&&oral[t+2]<160)tonguePixels++;
    }
   }
  }
 }
 // Readable cartoon eye staging: the near eye retains its tangent rig. The far
 // eye is a deliberately foreshortened panel, not a UV sliver pasted to the rim.
 // Gaze, iris, blink and eyebrow remain in the same eye texture. Fade the entire
 // far eye together before true profile, respecting skull/ear/hair occlusion.
 const eyeSides={left:0,right:0};
 for(const side of [-1,1]){
  const cx=side*26*esp,cy0=13,baseTilt=side*.52,yawSigned=Math.atan2(Math.sin(rawYaw),Math.cos(rawYaw)),absYaw=Math.abs(yawSigned);
  const farEye=side*Math.sin(rawYaw)>.08;
  const nearEye=side*Math.sin(rawYaw)<-.08&&absYaw<1.79;
  const normalZ=Math.cos(rawYaw+baseTilt)*cp;
  const reveal=farEye?1-smoothstep((absYaw-(sitcomFinish?.88:.90))/(sitcomFinish?.16:.18)):1;
  if(reveal<=.005||(!farEye&&normalZ<=.13)||absYaw>1.95)continue;
  const viewAngle=Math.atan2(Math.sin(rawYaw+baseTilt),Math.cos(rawYaw+baseTilt)),correction=clamp(-viewAngle,-.26,.26)*smoothstep((1-normalZ)/.72),tilt=baseTilt+correction,tx=Math.tan(tilt);
  const edgeScale=smoothstep((normalZ-.13)/.14),z0=surfaceZ(cx,cy0)-.8;
  const anchor=project(cx,cy0,z0),farBlend=farEye?smoothstep((absYaw-.25)/.43):0;
  let panelScale=lerp(Math.max(sitcomFinish?.64:.5,Math.abs(Math.cos(rawYaw+tilt))),sitcomFinish?.78:.66,farBlend)*reveal;
  // Fit the far orbit into the facial strip between the near eye and visible
  // rim, leaving negative space between the two eyelids even at large turns.
  const dir=Math.sign(yawSigned),row=clamp(Math.floor(anchor.y),0,h-1),nearAnchor=project(-cx,cy0,surfaceZ(-cx,cy0)-.8);
  let farCenter=anchor.x-dir*S*lerp(0,11.4,farBlend);
  if(farBlend>.03){
   let rim=dir>0?w-1:0;
   for(;rim>=0&&rim<w;rim-=dir)if(id[row*w+rim]===1)break;
   const nearR=(sitcomFinish?13:12)*eS*S*1.05,gap=(sitcomFinish?4:3.2)*S,edge=(sitcomFinish?3:2.2)*S,available=dir*(rim-nearAnchor.x)-nearR-gap-edge;
   panelScale=Math.min(panelScale,Math.max(.02,available/((sitcomFinish?26:24)*eS*S)));
   const farR=(sitcomFinish?13:12)*eS*S*panelScale;
   const min=nearR+gap+farR,max=dir*(rim-nearAnchor.x)-edge-farR;
   farCenter=nearAnchor.x+dir*clamp(dir*(farCenter-nearAnchor.x),Math.min(min,max),max);
   if(panelScale<(sitcomFinish?.16:.09))continue;
  }
  const verts=[];
  for(const [dx,dy] of [[-18,-23],[18,-23],[18,20],[-18,20]]){
   const X=cx+dx*Math.max(edgeScale,farBlend),Y=cy0+dy,Z=z0-dx*Math.max(edgeScale,farBlend)*tx;
   const q=project(X,Y,Z);if(sitcomFinish&&nearEye)q.x-=Math.sign(yawSigned)*S*4.5*smoothstep((absYaw-.45)/.8);
   if(farBlend>0){q.x=lerp(q.x,farCenter+dx*S*panelScale,farBlend);q.y=lerp(q.y,anchor.y+dy*S,farBlend);}
   verts.push({...q,u:cx+dx,v:Y});
  }
  for(const tri of [[0,1,2],[0,2,3]]){const [a,b,d]=tri.map(i=>verts[i]),den=(b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x);if(Math.abs(den)<1e-7)continue;
   const minX=Math.max(0,Math.floor(Math.min(a.x,b.x,d.x))),maxX=Math.min(w-1,Math.ceil(Math.max(a.x,b.x,d.x))),minY=Math.max(0,Math.floor(Math.min(a.y,b.y,d.y))),maxY=Math.min(h-1,Math.ceil(Math.max(a.y,b.y,d.y)));
   for(let Y=minY;Y<=maxY;Y++)for(let X=minX;X<=maxX;X++){const px=X+.5-a.x,py=Y+.5-a.y,u=(px*(d.y-a.y)-py*(d.x-a.x))/den,v=((b.x-a.x)*py-(b.y-a.y)*px)/den;if(u<0||v<0||u+v>1)continue;const A=1-u-v,k=Y*w+X,z=a.z*A+b.z*u+d.z*v;if(id[k]!==1||z<eyeDepth[k])continue;const sameOrbit=(ux[k]*side>0&&Math.abs(ux[k]-cx)<21&&Math.abs(uy[k]-cy0)<30&&co[k]>.08);
    // The far panel may intentionally cheat depth inside its orbit, but never
    // cover the external contour, the opposite eye, or the skull's rear.
    const farOrbit=farBlend>.05&&co[k]>.08&&Math.abs(uy[k]-cy0)<31&&X>2*S&&X<w-2*S&&id[k-2*S]===1&&id[k+2*S]===1;
    if(z<zbuf[k]-4.2&&!sameOrbit&&!nearEye&&!farOrbit)continue;
    const U=a.u*A+b.u*u+d.u*v,V=a.v*A+b.v*u+d.v*v,ix=clamp(Math.floor((U-x0)*S),0,w-1),iy=clamp(Math.floor((V-y0)*S),0,h-1),i=(iy*w+ix)*4,alpha=eyeTexture[i+3]/255*smoothstep(reveal/.24);if(alpha<.03)continue;eyeDepth[k]=z;for(let q=0;q<3;q++)im.data[k*4+q]=Math.round(lerp(im.data[k*4+q],eyeTexture[i+q],alpha));im.data[k*4+3]=255;eyePixels++;eyeSides[side<0?'left':'right']++;}
  }
 }
 // At the back of the skull the nape and neck share skin. Remove only
 // the head's internal outline where the actual neck surface lies beneath.
 // Preserve the front chin, beard, eyes, hair and external silhouette.
 let napeBlendPixels=0;
 const up=ev.neckSurface,rearBlend=smoothstep((az-1.68)/.85);
 if(up&&rearBlend>.001){
  const cs=Math.cos(params.roll||0),sn=Math.sin(params.roll||0);
  for(let Y=Math.max(1,Math.floor((mesh.fMax*.47-y0)*S));Y<h-1;Y++)for(let X=1;X<w-1;X++){
   const j=Y*w+X,o=j*4;
   if(!data[o+3]||id[j]>1||Math.abs(data[o]-ink[0])+Math.abs(data[o+1]-ink[1])+Math.abs(data[o+2]-ink[2])>12)continue;
   if(![j-1,j+1,j-w,j+w].some(k=>id[k]===1))continue;
   const dx=(x0+(X+.5)/S)*sc,dy=(y0+(Y+.5)/S)*sc;
   const u=Math.floor((centerProj.x+cs*dx-sn*dy-up.x0)*up.S),v=Math.floor((centerProj.y+sn*dx+cs*dy-up.y0)*up.S);
   if(u<0||u>=up.w||v<0||v>=up.h||up.ids[v*up.w+u]!==11)continue;
   for(let k=0;k<3;k++)data[o+k]=Math.round(lerp(data[o+k],sk[k]*.96,rearBlend));
   napeBlendPixels++;
  }
 }
 // Long locks behind the head also obey the posed torso/arm depth buffer.
 let groomOcclusion=0;
 if(groom&&up){
  const groomIds=id.slice(),hr=Math.ceil(1.5*S);
  const cs=Math.cos(params.roll||0),sn=Math.sin(params.roll||0);
  for(let Y=Math.max(1,Math.floor((mesh.fMax*.35-y0)*S));Y<h-1;Y++)for(let X=1;X<w-1;X++){
   const j=Y*w+X,o=j*4;if(!data[o+3])continue;
   let z=groomIds[j]===4?zbuf[j]:-Infinity;
   if(!groomIds[j])for(let v=-hr;v<=hr;v++)for(let u=-hr;u<=hr;u++){if(u*u+v*v>(1.5*S)**2||X+u<0||X+u>=w||Y+v<0||Y+v>=h)continue;const k=j+v*w+u;if(groomIds[k]===4)z=Math.max(z,zbuf[k]);}
   if(!Number.isFinite(z))continue;
   const dx=(x0+(X+.5)/S)*sc,dy=(y0+(Y+.5)/S)*sc;
   const u=Math.floor((centerProj.x+cs*dx-sn*dy-up.x0)*up.S),v=Math.floor((centerProj.y+sn*dx+cs*dy-up.y0)*up.S);if(u<0||u>=up.w||v<0||v>=up.h)continue;
   const k=v*up.w+u;if(up.ids[k]&&up.zbuf[k]>centerProj.z+scale*z+.5){data[o+3]=0;id[j]=0;groomOcclusion++;}
  }
 }
 const litPixels=shadeRaster(data,zbuf,id,w,h,S,(ev.sceneLighting&&sitcomFinish?{...ev.sceneLighting,toonHead:true}:ev.sceneLighting),ink,(_id,r,g,b)=>Math.max(r,g,b)<65?.045:.12,params.roll||0);
 if(ev.captureDepth)ev.depthSurface={x0,y0,S,w,h,zbuf,id,centerX:centerProj.x,centerY:centerProj.y,centerZ:centerProj.z,scale:sc,worldScale:scale,roll:params.roll||0};
 oc.putImageData(im,0,0);c.save();c.translate(centerProj.x,centerProj.y);c.rotate(params.roll||0);c.scale(sc,sc);c.drawImage(cv,x0,y0,W,H);c.restore();
 return {artVersion:"cartoon9",litPixels,napeBlendPixels,jawAmount,oralCavity:open>1,mouthMode:projectedMouth?"projected":"uv",noseDetailAlpha,mouthPixels,teethPixels,tonguePixels,backend:gpuShaded?"gpu":gpuUsed?"gpu-raster-cpu-shade":wantsGPU?"cpu-fallback":"cpu",id:spec.id,style:style.kind,vertices:mesh.vertices.length,triangles:mesh.triangles.length,textureSamples:visibleFaceTex,eyePixels,eyeSides,earSamples:visibleEar,yaw:rawYaw,frontHeight:mesh.fMax-mesh.fMin,topologyStable:true,personalization:mesh.personalization,groomVertices:mesh.groomVertices,groomOcclusion,customLook:custom};
}
