import {shadeRaster} from './scene-lighting.js';
import {palmPads} from './hand-volume.js';
import {RIG_PX_PER_M} from '../../functional-props-3d.js';
import {Vector3 as V} from '../../../vendor/three.module.js';

// Rasterize just the hand patch. All fingers, thenar pad, palm and prop
// share a depth buffer. Outlines follow the union and visible depth breaks.
// Supports both analytic solids and shared 3D functional triangle meshes!
const ink=[32,29,49],temp=new V();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function rgb(s){
  if(s.startsWith('#'))return [1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
  return s.match(/[\d.]+/g).slice(0,3).map(Number);
}
function surface(p,dir,obj){
  if(obj.kind==='sphere'){
    const b=p.dot(dir),d=b*b-p.lengthSq()+obj.radius**2;
    return d<0?-Infinity:-b+Math.sqrt(d);
  }
  let lo=-Infinity,hi=Infinity;
  function slab(x,d,r){
    if(Math.abs(d)<1e-7){if(Math.abs(x)>r)hi=-Infinity;return}
    const a=(-r-x)/d,b=(r-x)/d;
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  }
  if(obj.kind==='box'){
    for(const k of ['x','y','z'])slab(p[k],dir[k],obj.halfExtents[k]);
  }else{
    const axis=obj.propType==='glass'?'y':'x';
    slab(p[axis],dir[axis],obj.halfHeight);
    const a=1-dir[axis]**2,b=p.dot(dir)-p[axis]*dir[axis],c=p.lengthSq()-p[axis]**2-obj.radius**2;
    if(a<1e-7){if(c>0)return -Infinity}
    else{
      const q=b*b-a*c;if(q<0)return -Infinity;
      hi=Math.min(hi,(-b+Math.sqrt(q))/a);lo=Math.max(lo,(-b-Math.sqrt(q))/a);
    }
  }
  return lo<=hi?hi:-Infinity;
}
let patch;
const lightDir=new V(-0.42,0.58,0.69).normalize();
const halfVec=new V(-0.22,0.34,0.91).normalize();

export function drawDepthHand(ctx,s,skin,debug={},includeProp=false,layer='all',upperDepth=null,weldWrist=false,companion=null){
  const {handRig:r,wristPos:w,handQuat:q,camera:cam}=s,prop=s.propSolid;
  const hasMesh=Boolean(prop?.meshData?.vertices?.length);
  const anchor=cam.project(prop?.center||s.palmCenterWorld);
  const compact=includeProp==='compact',k=anchor.k;
  const handList=companion?[s,companion]:[s];

  // Transform shared 3D prop mesh into world + projected screen space when present
  let meshWorldPts=null,meshProjPts=null,meshWorldNorms=null;
  let minSX=anchor.x-36*r.scale*k,maxSX=anchor.x+36*r.scale*k,minSY=anchor.y-36*r.scale*k,maxSY=anchor.y+36*r.scale*k;
  if(hasMesh){
    const md=prop.meshData,sc=RIG_PX_PER_M*(prop.propScale??1),pq=prop.quat,pc=prop.center;
    meshWorldPts=new Array(md.vertices.length);
    meshProjPts=new Array(md.vertices.length);
    meshWorldNorms=new Array(md.normals.length);
    for(let i=0;i<md.vertices.length;i++){
      const wp=md.vertices[i].clone().multiplyScalar(sc).applyQuaternion(pq).add(pc);
      const pp=cam.project(wp);
      meshWorldPts[i]=wp;
      meshProjPts[i]=pp;
      meshWorldNorms[i]=md.normals[i].clone().applyQuaternion(pq).normalize();
      if(pp.x<minSX)minSX=pp.x; if(pp.x>maxSX)maxSX=pp.x;
      if(pp.y<minSY)minSY=pp.y; if(pp.y>maxSY)maxSY=pp.y;
    }
    // Also ensure all hand fingers + wrist are comfortably inside the patch bounds
    const pad=20*r.scale*k;
    for(const h of handList)for(const f of Object.values(h.fingers)){
      for(const jp of f.jointsProj){
        if(jp.x-pad<minSX)minSX=jp.x-pad; if(jp.x+pad>maxSX)maxSX=jp.x+pad;
        if(jp.y-pad<minSY)minSY=jp.y-pad; if(jp.y+pad>maxSY)maxSY=jp.y+pad;
      }
    }
    minSX-=10*k; maxSX+=10*k; minSY-=10*k; maxSY+=10*k;
  }

  let W,H,x0,y0,unit,pw,ph;
  if(hasMesh&&includeProp){
    const spanW=clamp(maxSX-minSX,44*k,260*k),spanH=clamp(maxSY-minSY,44*k,340*k);
    x0=minSX; y0=minSY;
    const scaleRes=k>2?3.0:2.4;
    pw=Math.min(460,Math.max(48,Math.ceil(spanW*scaleRes)));
    ph=Math.min(540,Math.max(48,Math.ceil(spanH*scaleRes)));
    W=spanW; H=spanH;
    unit=pw/(spanW/k);
  }else{
    const span=includeProp&&!compact?90:prop?55:36*r.scale;
    const n=Math.ceil(span*(k>2?3.8:3.1));
    pw=ph=n*2; unit=n/span;
    x0=anchor.x-span*k; y0=anchor.y-span*k;
    W=2*span*k; H=2*span*k;
  }
  const sxToPx=pw/W, syToPx=ph/H;
  const z=new Float32Array(pw*ph).fill(-Infinity),id=new Uint8Array(pw*ph);
  const rgbBuf=hasMesh?new Uint8Array(pw*ph*3):null;
  const partBuf=hasMesh?new Uint8Array(pw*ph):null;

  function ball(v,radius,j){
    const p=cam.project(v),cx=(p.x-x0)*sxToPx,cy=(p.y-y0)*syToPx,rad=radius*unit;
    const yMin=Math.max(1,Math.floor(cy-rad)),yMax=Math.min(ph-1,Math.ceil(cy+rad));
    const xMin=Math.max(1,Math.floor(cx-rad)),xMax=Math.min(pw-1,Math.ceil(cx+rad));
    for(let y=yMin;y<yMax;y++){
      for(let x=xMin;x<xMax;x++){
        const h=rad*rad-(cx-x)**2-(cy-y)**2;if(h<0)continue;
        const depth=v.z+Math.sqrt(h)/unit,i=y*pw+x;
        if(depth>z[i]){z[i]=depth;id[i]=j}
      }
    }
  }
  for(const sh of handList){
  const r=sh.handRig,q=sh.handQuat,w=sh.wristPos;
  palmPads(r,(p,radius)=>ball(p.applyQuaternion(q).add(w),radius,1));
  const forearm=sh.elbowPos.clone().sub(w);
  const joined=sh.wristJoinInUpper;
  const length=joined?0:Math.min(forearm.length(),includeProp&&!compact?54:(weldWrist?15:3)*r.scale);
  forearm.normalize();sh.telemetry.weldWristLength=joined?joined.exposed+joined.heel:weldWrist?length:0;sh.telemetry.separateForearmLength=length;
  // A wrist is elliptical, not a sphere with the full palm width. Keep the
  // near-wrist weld in the same anatomical plane as its actual palm/forearm.
  const radial=sh.radialAxisWorld.clone().addScaledVector(forearm,-sh.radialAxisWorld.dot(forearm));
  if(radial.lengthSq()<1e-5)radial.copy(sh.palmNormalWorld).cross(forearm);radial.normalize();
  for(let t=0;t<length;t+=.55){
    const width=r.palmWidth*(.30+.075*Math.min(1,t/24)),thick=r.palmThick*(.47+.15*Math.min(1,t/24)),spread=Math.max(0,width-thick);
    const center=w.clone().addScaledVector(forearm,t);
    for(let j=-3;j<=3;j++)ball(temp.copy(center).addScaledVector(radial,spread*j/3),thick,1);
  }
  for(const [j,f] of Object.values(sh.fingers).entries()){
    const points=f.jointsWorld;
    for(let i=0;i<3;i++){
      const a=points[i],b=points[i+1];
      for(let h=0;h<=12;h++){
        const u=h/12;
        temp.lerpVectors(a,b,u);
        ball(temp,f.radii[i]*(1-u)+f.radii[i+1]*u,j+2);
      }
    }
  }
  }
  const color=rgb(skin),dark=color.map((v,i)=>Math.round(v*.78+ink[i]*.22));
  const palette=[null,color,color,color,color,color,color,[63,75,92],[99,195,221],[245,160,52],[194,126,78],[252,221,149],[164,208,215],[65,105,70],[238,231,199],[201,163,60],[92,166,107],[246,241,223],[35,31,41],[171,185,195]];

  if(prop&&hasMesh){
    // Rasterize the EXACT shared 3D triangle mesh into the same Z-buffer as the fingers & palm!
    const md=prop.meshData,tris=md.triangles,pids=md.partIds,vcols=md.vertexColors;
    const specStr=md.material?.specular??0.32;
    const isGlass=md.type==='glass';
    for(let ti=0;ti<tris.length;ti++){
      const [i0,i1,i2]=tris[ti];
      const p0=meshProjPts[i0],p1=meshProjPts[i1],p2=meshProjPts[i2];
      const ax=(p0.x-x0)*sxToPx,ay=(p0.y-y0)*syToPx;
      const bx=(p1.x-x0)*sxToPx,by=(p1.y-y0)*syToPx;
      const cx=(p2.x-x0)*sxToPx,cy=(p2.y-y0)*syToPx;
      const den=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if(Math.abs(den)<1e-6)continue;
      const minx=Math.max(0,Math.floor(Math.min(ax,bx,cx))),maxx=Math.min(pw-1,Math.ceil(Math.max(ax,bx,cx)));
      const miny=Math.max(0,Math.floor(Math.min(ay,by,cy))),maxy=Math.min(ph-1,Math.ceil(Math.max(ay,by,cy)));
      const z0=meshWorldPts[i0].z,z1=meshWorldPts[i1].z,z2=meshWorldPts[i2].z;
      const n0=meshWorldNorms[i0],n1=meshWorldNorms[i1],n2=meshWorldNorms[i2];
      const c0=vcols[i0],c1=vcols[i1],c2=vcols[i2];
      const pid=pids[ti]||1;
      for(let yy=miny;yy<=maxy;yy++){
        for(let xx=minx;xx<=maxx;xx++){
          const px=xx+0.5-ax,py=yy+0.5-ay;
          const u=(px*(cy-ay)-py*(cx-ax))/den;
          const v=((bx-ax)*py-(by-ay)*px)/den;
          if(u<-0.0005||v<-0.0005||u+v>1.0005)continue;
          const w0=1-u-v;
          const depth=z0*w0+z1*u+z2*v;
          const idx=yy*pw+xx;
          const front=z[idx]>=depth;
          if(!includeProp){
            if((layer==='behindProp')===front&&id[idx]>0&&id[idx]<=6)id[idx]=0;
            continue;
          }
          if(front)continue;
          z[idx]=depth;
          id[idx]=20+pid;
          partBuf[idx]=pid;
          // Interpolate normal & vertex color for crisp Cartoon9 cel-shading + plastic/glass sheen
          let nx=n0.x*w0+n1.x*u+n2.x*v,ny=n0.y*w0+n1.y*u+n2.y*v,nz=n0.z*w0+n1.z*u+n2.z*v;
          const nlen=Math.hypot(nx,ny,nz)||1;
          nx/=nlen; ny/=nlen; nz/=nlen;
          // Flip back-face normals for double-sided plastic bag film so interior folds still shade cleanly
          if(nz<0){nx=-nx;ny=-ny;nz=-nz;}
          const ndotl=nx*lightDir.x+ny*lightDir.y+nz*lightDir.z;
          // Smooth cartoon 2-band cel ramp + specular ridge highlight
          const cel=ndotl>0.34?1.12:(ndotl>-0.18?0.97:0.78);
          const ndoth=Math.max(0,nx*halfVec.x+ny*halfVec.y+nz*halfVec.z);
          const spec=Math.pow(ndoth,isGlass?18:10)*specStr*255;
          // Glass vertical specular highlight ribbon on left-front wall
          const glassStreak=isGlass&&nx<-0.32&&nx>-0.68&&nz>0.45?42:0;
          const br=c0[0]*w0+c1[0]*u+c2[0]*v;
          const bg=c0[1]*w0+c1[1]*u+c2[1]*v;
          const bb=c0[2]*w0+c1[2]*u+c2[2]*v;
          const o=idx*3;
          rgbBuf[o]=clamp(Math.round(br*cel+spec+glassStreak),0,255);
          rgbBuf[o+1]=clamp(Math.round(bg*cel+spec+glassStreak),0,255);
          rgbBuf[o+2]=clamp(Math.round(bb*cel+spec+glassStreak),0,255);
        }
      }
    }
  }else if(prop){
    const inv=prop.quat.clone().invert(),dir=new V(0,0,1).applyQuaternion(inv),p=new V();
    const n=pw/2;
    for(let y=0;y<ph;y++)for(let x=0;x<pw;x++){
      const i=y*pw+x;
      p.set((x-n)/unit,(n-y)/unit,0).applyQuaternion(inv);
      let d=surface(p,dir,prop);if(prop.visualKind==='bottle'){const nk=surface(p.clone().sub(new V(0,22,0)),dir,{...prop,radius:4,halfHeight:7});d=Math.max(d,nk);}
      if(!Number.isFinite(d)){
        if(!includeProp&&layer==='behindProp')id[i]=0;
        continue;
      }
      const front=z[i]>=prop.center.z+d;
      if(!includeProp){
        if((layer==='behindProp')===front)id[i]=0;
        continue;
      }
      if(front)continue;
      p.addScaledVector(dir,d); if(prop.visualKind==='keys'){const ring=Math.abs(Math.hypot(p.x,p.y-5)-3.1)<1.25,teeth=p.y<3&&p.y>-10&&(Math.abs(p.x+2.3)<1.15||Math.abs(p.x-2.3)<1.15||p.y<-6&&Math.abs(p.x)<4);if(!ring&&!teeth)continue;} z[i]=prop.center.z+d;
      if(prop.visualKind==='bottle'){id[i]=p.y>24?15:Math.abs(p.y)<5?14:13;continue;} if(prop.visualKind==='can'){id[i]=Math.abs(p.y)>12?19:Math.abs(p.y)<5?14:16;continue;} if(prop.visualKind==='money'){id[i]=Math.hypot(p.x,p.y)<3?13:16;continue;} if(prop.visualKind==='keys'){id[i]=15;continue;} if(prop.visualKind==='domino'){const pip=[[0,5],[-2.7,-4],[2.7,-8]].some(([x,y])=>Math.hypot(p.x-x,p.y-y)<1.15);id[i]=Math.abs(p.y)<.65||pip?18:17;continue;}
      switch(prop.propType){
        case 'phone':id[i]=p.z>3&&Math.abs(p.x)<8.8&&Math.abs(p.y)<16?8:7;break;
        case 'glass':id[i]=p.y<8&&p.y>-20&&Math.abs(p.x)<10.7?9:12;break;
        case 'guitar':id[i]=Math.abs(p.y)<6&&Math.abs((p.y+9)%3-1.5)<.34?11:10;break;
        case 'knob':id[i]=11;break;
        default:id[i]=7;
      }
    }
  }
  // The full garment and the hand share physical camera Z even when their coarse
  // painter-order crosses. Only pixels genuinely behind fabric/skin are masked.
  let occludedByUpper=0,visiblePixels=0,visibleProp=0;
  if(upperDepth){
    for(let y=0;y<ph;y++)for(let x=0;x<pw;x++){
      const i=y*pw+x;if(!id[i])continue;
      const X=Math.floor((x0+x/sxToPx-upperDepth.x0)*upperDepth.S),Y=Math.floor((y0+y/syToPx-upperDepth.y0)*upperDepth.S);
      if(X<0||Y<0||X>=upperDepth.w||Y>=upperDepth.h)continue;
      const j=Y*upperDepth.w+X,mat=upperDepth.ids[j]>>2;
      if(upperDepth.ids[j]&&upperDepth.zbuf[j]>z[i]+(mat===2?2.8:.9)){id[i]=0;occludedByUpper++;}
    }
  }
  if(upperDepth){for(const mat of id){if(mat)visiblePixels++;if(mat>6)visibleProp++;}s.telemetry.upperDepthComposite={occludedByUpper,visiblePixels,visibleProp};}
  patch??=document.createElement('canvas');patch.width=pw;patch.height=ph;
  const c=patch.getContext('2d'),im=c.createImageData(pw,ph);
  const stride=Math.max(1,Math.round(unit*((includeProp||k>2)?1:1.55)));
  const wristPx=(s.wristProj.x-x0)*sxToPx, wristPy=(s.wristProj.y-y0)*syToPx;
  const weldR=r.palmWidth*(weldWrist?.70:.46)*unit;
  for(let y=0;y<ph;y++){
    for(let x=0;x<pw;x++){
      const i=y*pw+x,a=id[i];if(!a)continue;
      let col;
      if(debug.occlusion)col=a>6?palette[9]:palette[8];
      else if(a>=20&&rgbBuf)col=[rgbBuf[i*3],rgbBuf[i*3+1],rgbBuf[i*3+2]];
      else col=palette[a];
      const depthBreak=a>=20?4.2:2.6;
      for(const [ox,oy] of [[-stride,0],[stride,0],[0,-stride],[0,stride]]){
        const nx=x+ox,ny=y+oy;
        const b=(nx<0||nx>=pw||ny<0||ny>=ph)?0:id[ny*pw+nx];
        if(!b||((a>6)!==(b>6))){col=ink;break}
        if(a<=6&&b!==a&&a>1&&b>1&&z[i]>z[ny*pw+nx]+.45)col=dark;
        if(a>=20&&b>=20&&z[i]>z[ny*pw+nx]+depthBreak){col=ink;break}
        if(a>=20&&b>=20&&b!==a&&z[i]>z[ny*pw+nx]+1.2){col=ink;break}
        if(a<20&&b!==a&&z[i]>z[ny*pw+nx]+2.6)col=ink;
      }
      if(a===1&&col===ink&&(!includeProp||compact||s.wristJoinInUpper)){
        if(Math.hypot(x-wristPx,y-wristPy)<weldR)col=color;
      }
      im.data.set(col,i*4);im.data[i*4+3]=255;
    }
  }
  if(!debug.occlusion)s.telemetry.litPixels=shadeRaster(im.data,z,id,pw,ph,unit,s.sceneLighting,ink,id=>id<=6?.12:id===15?.24:.04);
  c.putImageData(im,0,0);
  ctx.drawImage(patch,x0,y0,W,H);
}
