// Two passes over one silhouette. The forearm, thenar pad and roots share ink.
export function directedHand(c,opts,elbow,skin,ink,width){
  const {hand:h,plate,prop,tap}=opts.directed;
  const k=h.handRig.scale,w=h.wristProj,p=h.palmCenterProj;
  const v=[w.x,w.y],fingers=Object.values(h.fingers);
  const pad=width*.44;
  const line=(a,b,r)=>{
    c.lineWidth=r*2;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
  };
  const dots=(f,i)=>{
    const pts=f.jointsProj.map(j=>[j.x,j.y]);
    const r=f.radii;
    for(let j=0;j<3;j++){
      const a=pts[j],b=pts[j+1];
      for(let u=0;u<=1;u+=.25){
        const x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u;
        const radius=(r[j]+(r[j+1]-r[j])*u)*(prop||tap?1:1.08)+i;
        c.moveTo(x+radius,y);c.arc(x,y,radius,0,Math.PI*2);
      }
    }
  };
  c.save();c.lineCap='round';c.lineJoin='round';
  const base=v.map((a,j)=>a+.54*(elbow[j]-a));
  for(const i of [2.4,0]){
    c.fillStyle=c.strokeStyle=i?ink:skin;
    line(base,v,pad+i);
    line(v,[p.x,p.y],Math.max(pad*.92,k*9.6)+i);
    for(const f of fingers){
      const j=f.jointsProj[0];
      line([p.x,p.y],[j.x,j.y],k*5.0+i);
    }
    c.beginPath();for(const f of fingers)dots(f,i);c.fill();
    if(!i)line(elbow,v,pad);
  }
  if(!plate){
    c.strokeStyle=ink;c.globalAlpha*=.42;
    for(let j=1;j<4;j++){
      const a=fingers[j].jointsProj,b=fingers[j+1].jointsProj;
      if(Math.hypot(a[3].x-b[3].x,a[3].y-b[3].y)<5.2*k)continue;
      const mid=n=>[(a[n].x+b[n].x)/2,(a[n].y+b[n].y)/2];
      line(mid(1),mid(2),.58*k);
    }
  }
  c.restore();
}
export function plateArt(c,opts,ink){
  const {anchor,lean}=opts.directed;
  c.save();c.translate(anchor.x,-anchor.y);c.rotate(-lean);
  const oval=(x,y,w,h,color,stroke)=>{
    c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill();
    if(stroke){c.strokeStyle=ink;c.lineWidth=stroke;c.stroke()}
  };
  oval(0,5,19,8,'#efe6db',3);oval(0,0,24,10,'#fff',3.5);oval(0,-1,16,6,'#f0e6d2',1.8);
  oval(-4,-4,7,5,'#d97a36',2);oval(6,-3,6,4,'#52a84a',2);
  c.restore();
}
