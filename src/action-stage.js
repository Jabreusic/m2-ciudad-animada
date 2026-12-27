import * as T from '../vendor/three.module.js';

// Unit meshes are built once. The planner owns world dimensions and positions.
function barricade(inside){
 const parts=[];
 const part=(color,x,y,z,w,h,d,angle=0)=>parts.push({color,x,y,z,w,h,d,angle});
 const metal='#233446',edge='#647c87',gold='#ffbc43';
 if(inside){
  part('#744730',0,.5,0,.96,.96,.96);
  for(let i=0;i<6;i++)part(i%2?'#bb7444':'#cd8955',0,.5,(i-2.5)*.16,.98,.86,.15);
  for(const s of [-1,1]){
   for(let j=0;j<4;j++)part(j%2?'#b07646':'#c48853',(j-1.5)*.24,.5,s*.49,.23,.88,.02);
   part(metal,s*.43,.5,0,.12,1,1.01);
   part(metal,0,.5,s*.37,1.01,1,.08);
   part(edge,0,.5,s*.37,1.025,.16,.115);
   part('#dbad69',0,.5,s*.503,1,.085,.024,s*.78);
  }
  for(const y of [.055,.945])part('#e2a768',0,y,0,1.03,.105,1.02);
 }else{
  part('#77868d',0,.49,0,.73,.94,.99);
  part('#495664',0,.115,0,1,.23,1);
  part('#b8c3c5',0,.96,0,.77,.08,1);
  part(metal,0,.72,0,.76,.24,1.01);
  for(const s of [-1,1]){
   for(let i=-1;i<=1;i++)part(gold,i*.225,.72,s*.51,.115,.22,.02,-.48);
   for(let i=-3;i<=3;i++)part(gold,s*.39,.72,i*.135,.02,.21,.07);
   for(const y of [.37,.5])part('#455360',0,y,s*.5,.38,.035,.012);
  }
 }
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),parts.length);
 const transform=new T.Object3D();
 parts.forEach(({color,x,y,z,w,h,d,angle},i)=>{
  transform.position.set(x,y,z);transform.scale.set(w,h,d);transform.rotation.z=angle;transform.updateMatrix();
  mesh.setMatrixAt(i,transform.matrix);mesh.setColorAt(i,new T.Color(color));
 });
 const shadow=new T.Mesh(new T.PlaneGeometry(1.3,1.15),new T.MeshBasicMaterial({color:'#101521',transparent:true,opacity:.35,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.set(.04,.001,-.025);mesh.add(shadow);
 return mesh;
}

const MAX_BARRIERS=4;
export function createActionStage(){
 const group=new T.Group();
 const models=[false,true].map(inside=>Array.from({length:MAX_BARRIERS},()=>barricade(inside)));
 group.add(...models.flat());
 function update(automatic){
  group.visible=!!automatic?.boxes?.length;
  if(!group.visible)return;
  const boxes=automatic.boxes;
  models.forEach((pool,k)=>pool.forEach((mesh,i)=>{
   const active=k===Number(automatic.inside)&&i<boxes.length;
   mesh.visible=active;
   if(!active)return;
   const {x,z,w,h,d}=boxes[i];
   mesh.position.set(x,.15,z);mesh.scale.set(w,h,d);
  }));
 }
 return {group,update};
}

// The gun lives on a camera-facing character canvas. Convert its actual tip
// through the sprite basis, while impact sparks & debris stay on the world-space surface.
export function drawShots(ctx,camera,actors,specs,shots){
 if(!shots?.length)return;
 const {width:w,height:h}=ctx.canvas;
 const project=p=>p.project(camera);
 const pixel=p=>[(p.x+1)*w/2,(1-p.y)*h/2];
 ctx.save();ctx.lineCap='round';
 for(const {id,source,end,age,blocked,material,dir=1} of shots){
  const actor=actors[id],tip=actor?.muzzle;
  const a=project(tip?new T.Vector3(...tip,0).multiplyScalar(specs[id].size).applyQuaternion(camera.quaternion).add(actor.sprite.position):new T.Vector3(...source));
  const b=project(new T.Vector3(...end));
  if(Math.abs(a.z)>1||Math.abs(b.z)>1)continue;
  const [x,y]=pixel(a),[ex,ey]=pixel(b),dx=ex-x,dy=ey-y;
  const scale=Math.min(w,h)/640;
  function line(x1,y1,x2,y2,width,col){
   ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineWidth=width*scale;ctx.strokeStyle=col;ctx.stroke();
  }
  function glow(gx,gy,r){
   const g=ctx.createRadialGradient(gx,gy,0,gx,gy,r);
   g.addColorStop(0,'#fff7ba');g.addColorStop(.24,'#ff9d36cc');g.addColorStop(1,'#ff681000');
   ctx.fillStyle=g;ctx.fillRect(gx-r,gy-r,2*r,2*r);
  }

  // Soft muzzle smoke puff (normal blending)
  if(age>.02&&age<.28){
   const su=(age-.02)/.26;
   ctx.save();
   ctx.globalCompositeOperation='source-over';
   ctx.globalAlpha=(1-su)*.34;
   ctx.fillStyle='#dfe7ee';
   const sr=(8+22*su)*scale;
   ctx.beginPath();ctx.arc(x+dx*.04,y-14*su*scale,sr,0,Math.PI*2);ctx.fill();
   ctx.restore();
  }

  // Spinning ejected brass shell casing
  if(age<.26){
   const cu=age/.26;
   const sx=x-(dir||1)*(14+38*cu)*scale;
   const sy=y-(22*cu-46*cu*cu)*scale;
   ctx.save();
   ctx.globalCompositeOperation='source-over';
   ctx.globalAlpha=1-cu*.8;
   ctx.translate(sx,sy);ctx.rotate(cu*12*(dir||1));
   ctx.fillStyle='#f7ca59';ctx.fillRect(-3.2*scale,-1.4*scale,6.4*scale,2.8*scale);
   ctx.restore();
  }

  // Additive muzzle flash + tracer streak
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  if(age<.12){
   const head=Math.min(1,.28+age/.062),tail=Math.max(0,(age-.042)/.068);
   ctx.globalAlpha=1-age/.12;
   glow(x,y,scale*48);
   // Star-shaped muzzle spike
   for(let k=0;k<4;k++){
    const ang=(k*Math.PI/2)+(age*6);
    line(x-Math.cos(ang)*14*scale,y-Math.sin(ang)*14*scale,x+Math.cos(ang)*14*scale,y+Math.sin(ang)*14*scale,2.4,'#fff4c2');
   }
   for(const [width,col] of [[7.5,'#ff812672'],[2.2,'#fff0c2']])line(x+dx*tail,y+dy*tail,x+dx*head,y+dy*head,width,col);
  }

  // Cover impact sparks & debris chips
  if(blocked&&age>.045){
   const u=Math.min(1,(age-.045)/.26);
   ctx.globalAlpha=(1-u)**2;
   glow(ex,ey,(38+20*u)*scale);
   for(let j=0;j<14;j++){
    const angle=2.15*j+.45*id,r=(26+(j*13)%54)*scale;
    const vx=Math.cos(angle)*r,vy=Math.sin(angle)*r;
    line(ex+vx*u,ey+vy*u+36*u*u*scale,ex+vx*(u+.16),ey+vy*(u+.16)+36*u*u*scale,2.5,j%2?'#ffba53':'#fff7d9');
   }
   // Material chips (wood splinters for indoor crates, concrete dust/chips outdoors)
   ctx.globalCompositeOperation='source-over';
   ctx.globalAlpha=(1-u)*.82;
   ctx.fillStyle=material==='wood'?'#d89a5b':'#c8d1d8';
   for(let c=0;c<6;c++){
    const a2=1.9*c-.6, r2=(16+(c*9)%30)*scale;
    const cx=ex+Math.cos(a2)*r2*u, cy=ey+Math.sin(a2)*r2*u+44*u*u*scale;
    ctx.fillRect(cx-2*scale,cy-2*scale,4.2*scale,3*scale);
   }
  }
  ctx.restore();
 }
 ctx.restore();
}
