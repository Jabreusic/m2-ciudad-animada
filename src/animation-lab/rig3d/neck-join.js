import {Vector3,Quaternion} from '../../../vendor/three.module.js';
// Sew the neck into the posed opening. The top ring ends inside the skull,
// behind the anime jaw. Keep the existing head, expression and contact solver.
export function addNeck(m,solved,add){
 const {collar,headBase,headCenter,chestQuat}=solved.bones3D;
 const axis=headCenter.clone().sub(headBase).normalize();
 const r=solved.actorRig.skel.neckWidth,points=[],tris=[];
 const rim=m.rims.find(a=>a.name==='neck').ids,n=rim.length;
 for(const id of rim)points.push(m.points[m.urban?.inner.get(id)??id]);
 const up=new Vector3(0,1,0).applyQuaternion(chestQuat);
 const turn=new Quaternion().setFromUnitVectors(up,axis).multiply(chestQuat);
 const cartoon=solved.neckJoinStyle==='cartoon9';
 const stages=cartoon?[[.20,.99,.83],[.56,.87,.78],[.90,.84,.79],[1.20,.80,.74],[1.45,.72,.68]]:[[.15,1.03,.95],[.58,.86,.81],[1,.86,.86],[1.53,.98,.94],[2.05,1,1]];
 for(const [t,dx,dz] of stages){
  const c=collar.clone().lerp(headBase,t),offset=points.length;
  for(let i=0;i<n;i++){
   const theta=i*2*Math.PI/n;
   points.push(new Vector3(Math.sin(theta)*dx*r,0,Math.cos(theta)*dz*r).applyQuaternion(turn).add(c));
   const a=offset+i,b=offset+(i+1)%n;
   tris.push([a-n,b-n,b],[a-n,b,a]);
  }
 }
 if(cartoon){
  const last=points.length-n,center=points.slice(last).reduce((v,p)=>v.add(p),new Vector3()).divideScalar(n);
  points.push(center);for(let i=0;i<n;i++)tris.push([last+i,last+(i+1)%n,points.length-1]);
 }
 add(points,tris,2,3);
 const baseError=Math.max(...rim.map((id,i)=>points[i].distanceTo(m.points[m.urban?.inner.get(id)??id])));
 solved.telemetry.neckJoin={segments:n,base:solved.camera.project(collar),top:solved.camera.project(headBase),style:cartoon?'cartoon9':'anime',sharedRimError:baseError,triangles:tris.length};
}

// Compare the underside of the jaw with the actual neck and collar, not the
// average torso Z. Include the silhouette halo using its closest face sample.
export function resolveJaw(up,data,id,zbuf,head){
 const {w,h,S,x0,y0,sc,scale,centerProj,roll,skin}=head;
 const cs=Math.cos(roll),sn=Math.sin(roll),R=Math.ceil(1.45*S);
 let hidden=0;
 for(let y=Math.floor((-y0+12)*S);y<h;y++)for(let x=0;x<w;x++){
  const j=y*w+x;
  if(!data[j*4+3]||id[j]>1)continue;
  const dx=(x0+(x+.5)/S)*sc,dy=(y0+(y+.5)/S)*sc;
  const X=Math.floor((centerProj.x+cs*dx-sn*dy-up.x0)*up.S);
  const Y=Math.floor((centerProj.y+sn*dx+cs*dy-up.y0)*up.S);
  if(X<0||Y<0||X>=up.w||Y>=up.h)continue;
  const k=Y*up.w+X;
  if(![4,11,12].includes(up.ids[k]))continue;
  let z=zbuf[j];
  if(!id[j]){
   z=-Infinity;
   for(let v=-R;v<=R;v++)for(let u=-R;u<=R;u++){
    const q=j+v*w+u;
    if(id[q])z=Math.max(z,zbuf[q]);
   }
   if(!Number.isFinite(z))continue;
  }
  if(up.zbuf[k]>centerProj.z+scale*z+.35){
   // In a rear view the side contour of the neck becomes an internal skin
   // boundary. Keep the external silhouette; blend the hidden ink into skin.
   const edge=up.ids[k]===11&&id[j]===1&&
    [k-2*up.S,k+2*up.S,k-up.w*2*up.S,k+up.w*2*up.S].some(p=>up.ids[p]===0);
   if(edge){
    for(let ch=0;ch<3;ch++)data[4*j+ch]=skin[ch]*.96;
   }else data[j*4+3]=0;
   hidden++;
  }
 }
 return hidden;
}
