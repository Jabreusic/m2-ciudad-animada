// Subtle art-directed scene lighting on actual raster depth surfaces.
// Camera-space normals reconstructed from visible mesh depth, not painted gradients.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rgb=c=>{const n=c.getHex();return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
export function sampleActorLight(key,fill,hemi,point,origin,camYaw,extra=null){
 const co=Math.cos(camYaw),si=Math.sin(camYaw),lights=[];
 function add(l,pointSource=false){
  if(!l||!(l.intensity>0))return;
  const x=l.position.x-(pointSource?origin.x:0),y=l.position.y-(pointSource?origin.y:0),z=l.position.z-(pointSource?origin.z:0),d=Math.hypot(x,y,z)||1;
  const weight=pointSource?Math.min(.7,l.intensity/(2+d*d))*clamp(1-d/(l.distance||100),0,1):Math.min(1.5,l.intensity)*.62;
  lights.push({x:(x*co-z*si)/d,y:y/d,z:(x*si+z*co)/d,weight,color:rgb(l.color)});
 }
 add(key);add(fill);add(point,true);add(extra,true);
 return {lights,sky:rgb(hemi.color),ground:rgb(hemi.groundColor),ambient:clamp(hemi.intensity/1.5,0,1)};
}
export function shadeRaster(data,z,ids,w,h,S,light,ink,material,roll=0){
 if(!light)return 0;
 if(light.cartoonFinish==="sitcom")return shadeToonRaster(data,z,ids,w,h,S,light,ink,material,roll,"flat");
 const step=Math.max(1,Math.round(S*2)),cs=Math.cos(roll),sn=Math.sin(roll);
 const lights=light.lights.map(l=>({...l,x:l.x*cs-l.y*sn,y:l.x*sn+l.y*cs}));
 const sky=light.sky,ground=light.ground,amb=light.ambient;let shaded=0;
 for(let y=step;y<h-step;y++)for(let x=step;x<w-step;x++){
  const i=y*w+x,o=i*4,id=ids[i];if(!id||!data[o+3]||!Number.isFinite(z[i]))continue;
  const r=data[o],g=data[o+1],b=data[o+2];if(r===ink[0]&&g===ink[1]&&b===ink[2])continue;
  const l=i-step,rr=i+step,u=i-step*w,d=i+step*w;
  // Avoid reconstructing normals through material edges or occluding surfaces.
  if(ids[l]!==id||ids[rr]!==id||ids[u]!==id||ids[d]!==id)continue;
  const dx=clamp(-(z[rr]-z[l])*S/(2*step),-2.5,2.5),dy=clamp((z[d]-z[u])*S/(2*step),-2.5,2.5);
  const len=Math.hypot(dx,dy,1),nx=dx/len,ny=dy/len,nz=1/len;
  const wnX=nx*cs+ny*sn,wnY=-nx*sn+ny*cs;
  const bounce=(wnY+1)*.5;
  const spec=material(id,r,g,b);let lum=0,tr=0,tg=0,tb=0;
  for(const q of lights){
   const dot=Math.max(0,nx*q.x+ny*q.y+nz*q.z);
   const facing=Math.max(0,q.z)*.65+.12;
   const diffuse=(dot-facing)*q.weight;
   lum+=diffuse;
   const tint=dot*q.weight*.070;
   tr+=tint*(q.color[0]-.75);tg+=tint*(q.color[1]-.75);tb+=tint*(q.color[2]-.75);
   if(spec>0){const hz=q.z+1,hl=Math.hypot(q.x,q.y,hz)||1;lum+=Math.pow(Math.max(0,(nx*q.x+ny*q.y+nz*hz)/hl),10)*spec*q.weight;}
  }
  const strength=clamp(lum*.080,-.077,.067);
  const ambient=(k)=>.022*amb*((ground[k]*(1-bounce)+sky[k]*bounce)-.65);
  data[o]=r*clamp(1+strength+tr+ambient(0),.88,1.10);
  data[o+1]=g*clamp(1+strength+tg+ambient(1),.88,1.10);
  data[o+2]=b*clamp(1+strength+tb+ambient(2),.88,1.10);
  shaded++;
 }
 return shaded;
}

export function shadeToonRaster(data,z,ids,w,h,S,light,ink,material,roll=0,style="cel"){
 const step=Math.max(1,Math.round(S*4)),cs=Math.cos(roll),sn=Math.sin(roll),key=light?.lights?.[0]??{x:-.50,y:.62,z:.61},kx=key.x*cs-key.y*sn,ky=key.x*sn+key.y*cs,kz=Math.max(.28,key.z),n=Math.hypot(kx,ky,kz)||1;
 const lx=kx/n,ly=ky/n,lz=kz/n;const sat=(x)=>Math.max(0,Math.min(1,x));let count=0;
 for(let y=step;y<h-step;y++)for(let x=step;x<w-step;x++){
 const i=y*w+x,o=i*4,id=ids[i],r=data[o],g=data[o+1],b=data[o+2];if(!id||!data[o+3]||!Number.isFinite(z[i])||Math.max(r,g,b)<52||Math.min(r,g,b)>206)continue;
 if(Math.abs(r-ink[0])+Math.abs(g-ink[1])+Math.abs(b-ink[2])<27)continue;
 const l=i-step,rr=i+step,u=i-step*w,d=i+step*w;
 // One-sided derivatives at material boundaries avoid unshaded seams.
 let dx=ids[l]===id&&ids[rr]===id?-(z[rr]-z[l])*S/(2*step):ids[rr]===id?-(z[rr]-z[i])*S/step:ids[l]===id?-(z[i]-z[l])*S/step:0;
 let dy=ids[u]===id&&ids[d]===id?(z[d]-z[u])*S/(2*step):ids[d]===id?(z[d]-z[i])*S/step:ids[u]===id?(z[i]-z[u])*S/step:0;
 dx=clamp(dx,-2.5,2.5);dy=clamp(dy,-2.5,2.5);const len=Math.hypot(dx,dy,1);let v=(dx*lx+dy*ly+lz)/len;if(light?.toonHead){const nx=(x-w*.5)/(w*.5),ny=(y-h*.5)/(h*.5);v=.68+Math.sign(lx||-1)*nx*.92+ny*-.10;}
 const strong=style==='cel',edge=sat((v-.26)/.07),mid=sat((v-.63)/.07),shadow=strong?.81:.92,normal=strong?.96:1;
 const factor=shadow+(normal-shadow)*edge+(strong?.035:0)*mid;
 for(let k=0;k<3;k++){const raw=data[o+k],q=Math.round(raw/3)*3;data[o+k]=clamp(q*factor,0,255);}
 count++;
 }return count;
}