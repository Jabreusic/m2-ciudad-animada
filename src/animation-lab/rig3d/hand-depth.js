import {shadeRaster} from './scene-lighting.js';
import {palmPads} from './hand-volume.js';
import {Vector3 as V} from '../../../vendor/three.module.js';

// Rasterize just the hand patch. All fingers, thenar pad, palm and prop
// share a depth buffer. Outlines follow the union and visible depth breaks.
const ink=[32,29,49],temp=new V();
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
export function drawDepthHand(ctx,s,skin,debug={},includeProp=false,layer='all',upperDepth=null,weldWrist=false){
  const {handRig:r,wristPos:w,handQuat:q,camera:cam}=s,prop=s.propSolid;
  const anchor=cam.project(prop?.center||s.palmCenterWorld);
  const compact=includeProp==="compact",span=includeProp&&!compact?90:prop?55:36*r.scale,k=anchor.k;
  const n=Math.ceil(span*(k>2?3.8:3.1)),size=n*2,unit=n/span;
  const z=new Float32Array(size*size).fill(-Infinity),id=new Uint8Array(z.length);
  function ball(v,radius,j){
    const p=cam.project(v),cx=(p.x-anchor.x)*unit/k+n,cy=(p.y-anchor.y)*unit/k+n,rad=radius*unit;
    for(let y=Math.max(1,Math.floor(cy-rad));y<Math.min(size-1,cy+rad);y++){
      for(let x=Math.max(1,Math.floor(cx-rad));x<Math.min(size-1,cx+rad);x++){
        const h=rad*rad-(cx-x)**2-(cy-y)**2;if(h<0)continue;
        const depth=v.z+Math.sqrt(h)/unit,i=y*size+x;
        if(depth>z[i]){z[i]=depth;id[i]=j}
      }
    }
  }
  palmPads(r,(p,radius)=>ball(p.applyQuaternion(q).add(w),radius,1));
  const forearm=s.elbowPos.clone().sub(w);
  const length=Math.min(forearm.length(),includeProp&&!compact?54:(weldWrist?15:3)*r.scale);
  forearm.normalize();s.telemetry.weldWristLength=weldWrist?length:0;
  // A wrist is elliptical, not a sphere with the full palm width. Keep the
  // near-wrist weld in the same anatomical plane as its actual palm/forearm.
  const radial=s.radialAxisWorld.clone().addScaledVector(forearm,-s.radialAxisWorld.dot(forearm));
  if(radial.lengthSq()<1e-5)radial.copy(s.palmNormalWorld).cross(forearm);radial.normalize();
  for(let t=0;t<length;t+=.55){
    const width=r.palmWidth*(.30+.075*Math.min(1,t/24)),thick=r.palmThick*(.47+.15*Math.min(1,t/24)),spread=Math.max(0,width-thick);
    const center=w.clone().addScaledVector(forearm,t);
    for(let j=-3;j<=3;j++)ball(temp.copy(center).addScaledVector(radial,spread*j/3),thick,1);
  }
  for(const [j,f] of Object.values(s.fingers).entries()){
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
  const color=rgb(skin),dark=color.map((v,i)=>Math.round(v*.78+ink[i]*.22));
  const palette=[null,color,color,color,color,color,color,[63,75,92],[99,195,221],[245,160,52],[194,126,78],[252,221,149],[164,208,215],[65,105,70],[238,231,199],[201,163,60],[92,166,107],[246,241,223],[35,31,41],[171,185,195]];
  if(prop){
    const inv=prop.quat.clone().invert(),dir=new V(0,0,1).applyQuaternion(inv),p=new V();
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=y*size+x;
      p.set((x-n)/unit,(n-y)/unit,0).applyQuaternion(inv);
      let d=surface(p,dir,prop);if(prop.visualKind==="bottle"){const n=surface(p.clone().sub(new V(0,22,0)),dir,{...prop,radius:4,halfHeight:7});d=Math.max(d,n);}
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
      p.addScaledVector(dir,d); if(prop.visualKind==="keys"){const ring=Math.abs(Math.hypot(p.x,p.y-5)-3.1)<1.25,teeth=p.y<3&&p.y>-10&&(Math.abs(p.x+2.3)<1.15||Math.abs(p.x-2.3)<1.15||p.y<-6&&Math.abs(p.x)<4);if(!ring&&!teeth)continue;} z[i]=prop.center.z+d;
      if(prop.visualKind==="bottle"){id[i]=p.y>24?15:Math.abs(p.y)<5?14:13;continue;} if(prop.visualKind==="can"){id[i]=Math.abs(p.y)>12?19:Math.abs(p.y)<5?14:16;continue;} if(prop.visualKind==="money"){id[i]=Math.hypot(p.x,p.y)<3?13:16;continue;} if(prop.visualKind==="keys"){id[i]=15;continue;} if(prop.visualKind==="domino"){const pip=[[0,5],[-2.7,-4],[2.7,-8]].some(([x,y])=>Math.hypot(p.x-x,p.y-y)<1.15);id[i]=Math.abs(p.y)<.65||pip?18:17;continue;}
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
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=y*size+x;if(!id[i])continue;
      const X=Math.floor((anchor.x+(x-n)*k/unit-upperDepth.x0)*upperDepth.S),Y=Math.floor((anchor.y+(y-n)*k/unit-upperDepth.y0)*upperDepth.S);
      if(X<0||Y<0||X>=upperDepth.w||Y>=upperDepth.h)continue;
      const j=Y*upperDepth.w+X,mat=upperDepth.ids[j]>>2;
      if(upperDepth.ids[j]&&upperDepth.zbuf[j]>z[i]+(mat===2?2.8:.9)){id[i]=0;occludedByUpper++;}
    }
  }
  if(upperDepth){for(const mat of id){if(mat)visiblePixels++;if(mat>6)visibleProp++;}s.telemetry.upperDepthComposite={occludedByUpper,visiblePixels,visibleProp};}
  patch??=document.createElement('canvas');patch.width=patch.height=size;
  const c=patch.getContext('2d'),im=c.createImageData(size,size);
  const stride=Math.max(1,Math.round(unit*((includeProp||k>2)?1:1.55)));
  for(let i=0;i<z.length;i++){
    const a=id[i];if(!a)continue;
    let col=debug.occlusion?(a>6?palette[9]:palette[8]):palette[a];
    for(const off of [-stride,stride,-size*stride,size*stride]){
      const b=id[i+off];
      if(!b||((a>6)!==(b>6))){col=ink;break}
      if(a<=6&&b!==a&&a>1&&b>1&&z[i]>z[i+off]+.45)col=dark;
      if(b!==a&&z[i]>z[i+off]+2.6)col=ink;
    }
    if(a===1&&col===ink&&(!includeProp||compact)){
      const x=i%size-n,y=Math.floor(i/size)-n;
      if(Math.hypot(x-(s.wristProj.x-anchor.x)*unit/k,y-(s.wristProj.y-anchor.y)*unit/k)<r.palmWidth*(weldWrist?.70:.46)*unit)col=color;
    }
    im.data.set(col,i*4);im.data[i*4+3]=255;
  }
  if(!debug.occlusion)s.telemetry.litPixels=shadeRaster(im.data,z,id,size,size,unit,s.sceneLighting,ink,id=>id<=6?.12:id===15?.24:.04);
  c.putImageData(im,0,0);
  ctx.drawImage(patch,anchor.x-span*k,anchor.y-span*k,2*span*k,2*span*k);
}
