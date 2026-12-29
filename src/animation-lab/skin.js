// Cloth coordinates in the bind pose. Each horizontal band is pinned
// to adjacent spine stations using normalized quadratic weights.
export function clothMesh(rig,soft,geom,cols=8,rows=12){
  const {pelvis,spineMid,collar}=rig.bones;
  const vertices=[],faces=[];
  for(let j=0;j<=rows;j++){
    const v=j/rows, w=[(1-v)**2,2*v*(1-v),v*v];
    const bones=[pelvis,spineMid,collar];
    const u=v*(geom.centers.length-1), k=Math.min(Math.floor(u),geom.centers.length-2);
    const width=key=>geom.centers[k].w[key]*(1-u+k)+geom.centers[k+1].w[key]*(u-k);
    const yaw=(1-v)*rig.pelvisYaw+v*rig.chestYaw;
    for(let i=0;i<=cols;i++){
      const s=i/cols*2-1;
      const offset=s*width(s<0?'leftExt':'rightExt');
      let x=(soft?.cloth?.x||0)*w[0], y=(soft?.cloth?.y||0)*w[0]+(1-s*s)*8*(1-v);
      for(let b=0;b<3;b++){
        const {pos,rot}=bones[b];
        x+=w[b]*(pos[0]+offset*Math.cos(rot));
        y+=w[b]*(pos[1]+offset*Math.sin(rot));
      }
      vertices.push({x,y,w,yaw,s,v});
      const n=vertices.length-1;
      if(i&&j)faces.push([n-cols-2,n-cols-1,n],[n-cols-2,n,n-1]);
    }
  }
  return {vertices,faces,cols,rows};
}
export function fabric(c,rig,soft,geom,spec,debug){
  const {vertices,faces,cols,rows}=clothMesh(rig,soft,geom);
  const at=(i,j)=>vertices[i+(cols+1)*j];
  const p=new Path2D();
  for(let j=0;j<=rows;j++){
    const {x,y}=at(0,j);
    p.lineTo(x,y);
  }
  for(let j=rows;j>=0;j--){
    const {x,y,v}=at(1,j);
    p.lineTo(x+4*Math.sin(v*Math.PI),y);
  }
  p.closePath();c.fillStyle='rgba(32,21,48,.13)';c.fill(p);
  if(['polo','shirt','doctor'].includes(spec.outfit)){
    const vis=Math.max(0,Math.cos(rig.chestYaw));
    if(vis>.05){
      const seam=j=>{
        const {x,y,yaw}=at(4,j);
        return [x+Math.sin(yaw)*12,y];
      };
      c.save();c.globalAlpha*=vis;
      const [cx,cy]=seam(rows);
      c.translate(cx,cy+2);c.rotate(rig.bones.collar.rot);c.scale(Math.max(.42,vis),1);
      c.strokeStyle='#201d31';c.lineWidth=3.2;c.lineJoin='round';
      c.fillStyle=spec.outfit==='doctor'?'#fafafa':spec.color;
      const collar=new Path2D('M-26 -2 Q-14 12 0 18 L-10 29 L-30 8Z M26 -2 Q14 12 0 18 L10 29 L30 8Z');
      c.fill(collar);c.stroke(collar);
      c.restore();
      c.save();c.globalAlpha*=vis;
      for(let j=rows-3;j>=(spec.outfit==='polo'?7:2);j-=2){
        const [bx,by]=seam(j);
        c.beginPath();c.arc(bx,by,2.8,0,2*Math.PI);c.fillStyle='#fff4db';c.fill();
        c.strokeStyle='#34253d';c.lineWidth=1.8;c.stroke();
      }
      c.restore();
    }
  }
  if(debug){
    c.beginPath();
    for(const face of faces){
      for(const [k,i] of face.entries()){
        const {x,y}=vertices[i];
        if(!k)c.moveTo(x,y);else c.lineTo(x,y);
      }
      c.closePath();
    }
    c.strokeStyle='#60fff0';c.lineWidth=.9;c.stroke();
  }
}
