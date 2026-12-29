// Only pixels near a material boundary can meet an outline/occlusion test.
// Square dilation is conservative, so the exact circular test still decides the ink.
export function boundaryCandidates(ids,w,h,radius=3){
 const out=new Uint8Array(w*h),r=radius+1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,v=ids[i];if((x+1<w&&ids[i+1]!==v)||(y+1<h&&ids[i+w]!==v)){const a=Math.max(0,x-r),b=Math.min(w,x+r+2);for(let yy=Math.max(0,y-r);yy<Math.min(h,y+r+2);yy++)out.fill(1,yy*w+a,yy*w+b);}}
 return out;
}
