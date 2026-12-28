import {parseSvgPathToPolyline,morphContours} from './vector-morph.js';

// Work in head coordinates. Match stroke and fill independently, preserve
// winding and align closed loops by minimum squared displacement.
const cache=new WeakMap();
function uniform(points,closed){
  if(closed)points.push(points[0]);
  const arc=[0];
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1];
    arc.push(arc.at(-1)+Math.hypot(points[i][0]-x,points[i][1]-y));
  }
  let j=1;
  return Array.from({length:64},(_,k)=>{
    const t=arc.at(-1)*k/(closed?64:63);
    while(j<arc.length-1&&arc[j]<t)j++;
    const u=(t-arc[j-1])/(arc[j]-arc[j-1]||1);
    return points[j-1].map((x,i)=>x+(points[j][i]-x)*u);
  });
}
function capture(draw){
  const entries=[],stack=[];
  let m=new DOMMatrix();
  let ellipse=null;
  const c={beginPath(){ellipse=null},ellipse(x,y,w,h){ellipse={x,y,w,h}},clip(){},save(){stack.push([m,ellipse])},restore(){[m,ellipse]=stack.pop()},translate(x,y){m=m.translate(x,y)},
    scale(x,y){m=m.scale(x,y)},rotate(a){m=m.rotate(a*180/Math.PI)}};
  function record(points,fill,stroke,w=5,closed=!!fill){
    if(points.length<2)return;
    if(ellipse)points=points.map(([x,y])=>{const a=x-ellipse.x,b=y-ellipse.y,t=Math.max(1,Math.hypot(a/ellipse.w,b/ellipse.h));return [ellipse.x+a/t,ellipse.y+b/t]});
    const pts=uniform(points.map(([x,y])=>[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f]),closed);
    entries.push({pts,fill,stroke,w,closed});
  }
  draw({c,path:(d,...args)=>record(parseSvgPathToPolyline(d),...args),
    oval:(x,y,rx,ry,f,s=null,w=4.5)=>record(Array.from({length:32},(_,i)=>
      [x+rx*Math.cos(i*Math.PI/16),y+ry*Math.sin(i*Math.PI/16)]),f,s,w,true)});
  return entries;
}
function align(a,b,closed){
  let best=Infinity,out=b;
  for(const dir of [1,-1])for(let start=0;start<(closed?64:1);start++){
    const candidate=b.map((_,i)=>b[(start+64+dir*i+(dir<0&&!closed?63:0))%64]);
    let d=0;
    for(let i=0;i<64;i++){
      d+=(a[i][0]-candidate[i][0])**2+(a[i][1]-candidate[i][1])**2;
      if(d>=best)break;
    }
    if(d<best){out=candidate;best=d}
  }
  return out;
}
function collapse(pts){
  const center=pts.reduce(([x,y],[a,b])=>[x+a/64,y+b/64],[0,0]);
  return pts.map(()=>center);
}
export function tweenLayer(proxy,key,h,u,from,to){
  if(u<=0)return from(h);
  if(u>=1)return to(h);
  if(!cache.has(proxy))cache.set(proxy,new Map());
  const map=cache.get(proxy);
  if(!map.has(key)){
    const a=capture(from),b=capture(to),pairs=[];
    for(const entry of a){
      let i=-1,cost=Infinity;
      for(const [j,e] of b.entries()){
        if(e.closed!==entry.closed||e.fill!==entry.fill)continue;
        const xs=p=>p.pts.map(v=>v[0]),span=p=>Math.max(...xs(p))-Math.min(...xs(p));
        const a=collapse(entry.pts)[0],q=collapse(e.pts)[0];
        const d=Math.hypot(a[0]-q[0],a[1]-q[1])+Math.abs(span(entry)-span(e))*2;
        if(d<cost && (key!=='sides'||d<49)){cost=d;i=j}
      }
      const other=i<0?null:b.splice(i,1)[0];
      pairs.push({...entry,to:other?align(entry.pts,other.pts,entry.closed):collapse(entry.pts),endW:other?.w??0});
    }
    for(const e of b){
      const origin=collapse(e.pts);
      if(key==='sides'){origin[0][0]=-proxy.headM.cheekHalf*.86;origin[0][1]=-9}
      pairs.push({...e,pts:origin,to:e.pts,w:0,endW:e.w});
    }
    map.set(key,pairs);
  }
  for(const e of map.get(key)){
    const pts=morphContours(e.pts,e.to,u);
    const p=new Path2D();p.moveTo(...pts[0]);
    for(let j=1;j<pts.length;j++)p.lineTo(...pts[j]);
    if(e.closed)p.closePath();
    h.paint(p,e.fill,e.stroke,e.w+(e.endW-e.w)*u);
  }
}
