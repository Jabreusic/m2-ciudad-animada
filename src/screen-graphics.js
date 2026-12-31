/* Canvas-safe deterministic screen graphics for 16:9 and 9:16.
   World labels intentionally do not use these screen-space constraints. */
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=Number.isFinite;
const smooth=u=>u*u*u*(10+u*(-15+6*u));
const rect=(left,top,right,bottom)=>({left,top,right,bottom,width:right-left,height:bottom-top});
const graphemes=value=>Array.from(String(value??''));
export const screenRoles=Object.freeze(['free','title','lowerThird','caption']);
export const safeModes=Object.freeze(['auto','frame','off']);
export function screenSafeRect(w,h,mode='auto',letterbox=0){
 const portrait=w<h,unit=Math.min(w,h)/1080;
 const bar=clamp(letterbox,0,h*.2);
 if(mode==='off')return rect(0,0,w,h);
 const frame=mode==='frame';
 const left=w*(frame?.035:portrait?.065:.055),right=w*(1-(frame?.035:portrait?.11:.055));
 const top=Math.max(h*(frame?.035:portrait?.075:.055),bar+8*unit);
 const bottom=Math.min(h*(1-(frame?.035:portrait?.13:.055)),h-bar-8*unit);
 return rect(left,top,right,bottom);
}
export function overlaps(a,b,gap=0){
 return a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
}
/* Wrap in units of measured glyph width, including unbroken words. Never truncate text. */
export function wrapMeasured(g,text,maxWidth){
 const max=Math.max(1,maxWidth),lines=[];
 for(const raw of String(text??'').split('\n')){
  let line='';
  for(const word of raw.trim().split(/\s+/).filter(Boolean)){
   const joined=line?line+' '+word:word;
   if(g.measureText(joined).width<=max){line=joined;continue;}
   if(line){lines.push(line);line='';}
   if(g.measureText(word).width<=max){line=word;continue;}
   for(const ch of graphemes(word)){
    if(line&&g.measureText(line+ch).width>max){lines.push(line);line='';}
    line+=ch;
   }
  }
  lines.push(line);
 }
 return lines;
}
const roleDefaults={
 free:{size:72,x:.5,y:.22,align:'center',weight:900,width:.88},
 title:{size:82,x:.5,y:.19,align:'center',weight:900,width:.86},
 lowerThird:{size:48,x:.24,y:.82,align:'left',weight:800,width:.62},
 caption:{size:42,x:.5,y:.90,align:'center',weight:700,width:.84}
};
export function screenRole(k){return roleDefaults[k.role]??roleDefaults.free;}
function rotatedSize(w,h,scale,degrees){
 const a=degrees*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
 return {w:(w*c+h*s)*scale,h:(w*s+h*c)*scale};
}
function boundAt(x,y,w,h){return rect(x-w/2,y-h/2,x+w/2,y+h/2);}
function nearestSlot(safe,desired,box,occupied,gap){
 const hx=box.w/2,hy=box.h/2;
 if(box.w>safe.width+.01||box.h>safe.height+.01)return null;
 const capX=x=>clamp(x,safe.left+hx,safe.right-hx);
 const capY=y=>clamp(y,safe.top+hy,safe.bottom-hy);
 const x=capX(desired.x),y=capY(desired.y);
 const candidates=[{x,y}];
 // Snap next to each obstacle instead of stacking blindly. Cartesian slots
 // include safe corners/edges, allowing lower-thirds to preserve horizontal intent.
 const xs=[x,safe.left+hx,safe.right-hx],ys=[y,safe.top+hy,safe.bottom-hy];
 for(const o of occupied){xs.push(o.left-hx-gap,o.right+hx+gap);ys.push(o.top-hy-gap,o.bottom+hy+gap);}
 for(const i of xs)for(const j of ys)candidates.push({x:capX(i),y:capY(j)});
 candidates.sort((a,b)=>(a.x-x)**2+(a.y-y)**2-((b.x-x)**2+(b.y-y)**2));
 for(const p of candidates)if(!occupied.some(o=>overlaps(boundAt(p.x,p.y,box.w,box.h),o,gap-.01)))return p;
 return null;
}
/* Full text is measured before reveal. Pop, wipe and typewriter therefore
   never recenter or rewrap as glyphs appear. Keyframed scale uses the maximum
   requested scale for line measurement as well. */
export function layoutScreenText(g,w,h,k,s,{letterbox=0,occupied=[]}={}){
 if(!s||!s.layoutText&&!s.text)return null;
 const role=screenRole(k),mode=k.safeArea??'auto',frameSafe=screenSafeRect(w,h,mode,letterbox),unit=Math.min(w,h)/1080;
 const free=mode==='off',reference=String(s.layoutText??s.text);
 // Semantic roles protect the visible acting space in the middle. "free"
 // still allows creative normalized anchors; "off" is fully unconstrained.
 const safe=free?frameSafe:k.role==='title'?rect(frameSafe.left,frameSafe.top,frameSafe.right,Math.min(frameSafe.bottom,frameSafe.top+h*.29)):k.role==='lowerThird'||k.role==='caption'?rect(frameSafe.left,Math.max(frameSafe.top,frameSafe.bottom-h*.30),frameSafe.right,frameSafe.bottom):frameSafe;
 const maxRows=free?Infinity:k.role==='title'?3:k.role==='lowerThird'?2:Infinity;
 const originalScale=finite(s.layoutScale)?s.layoutScale:Math.max(.05,s.scale);
 const maxScale=Math.max(.05,originalScale),scale=Math.max(.05,s.scale);
 const angle=s.rotation??0,rotates=(k.keyframes??[]).some(f=>finite(f.rotation)&&f.rotation!==(k.rotation??0));
 const reservedAngle=rotates?null:angle;
 const desired={x:w*(s.anchorX??s.x??role.x),y:h*(s.anchorY??s.y??role.y)};
 const aiming={x:w*(s.x??role.x)-desired.x,y:h*(s.y??role.y)-desired.y};
 const maxWidth=Math.max(1,Math.min(w*(k.maxWidth??role.width),safe.width));
 const gap=12*unit;
 const blockers=free?[]:occupied.filter(Boolean);
 // Try the narrower corridors beside overlays before shrinking typography.
 // In portrait PiP this preserves large, legible multi-line headlines instead
 // of squeezing a whole title onto one tiny line.
 const widths=[maxWidth];
 if(!free)for(const o of blockers){
  if(o.bottom<=safe.top||o.top>=safe.bottom)continue;
  for(const width of [o.left-safe.left-gap,safe.right-o.right-gap])if(width>=safe.width*.18&&width<maxWidth)widths.push(width);
 }
 const candidates=[...new Set(widths)].sort((a,b)=>b-a);
 let size=(k.size??role.size)*unit,chosen=null;
 g.save();
 for(let attempt=0;attempt<34&&!chosen;attempt++){
  const font=role.weight+' '+size+'px '+(k.font??'Montserrat')+',Arial';
  g.font=font;
  const padX=(k.background||k.role==='lowerThird'?size*.34:size*.09)+(k.stroke?size*.05:0)+(k.shadow?14*unit:0);
  const padY=(k.background||k.role==='lowerThird'?size*.23:size*.13)+(k.stroke?size*.05:0)+(k.shadow?16*unit:0)+(s.layoutBlur??s.blur??0)*unit*2;
  const lineH=size*(k.role==='lowerThird'?1.18:1.16);
  for(const width of candidates){
   const limit=Math.max(1,width/maxScale-2*padX);
   const lines=wrapMeasured(g,reference,limit),lineWidth=Math.max(1,...lines.map(line=>g.measureText(line).width));
   if(lines.length>maxRows)continue;
   const textW=lineWidth+2*padX,textH=lines.length*lineH+2*padY;
   // Keyframed rotation fits its entire angular sweep without width jitter.
   const box=reservedAngle===null?{w:Math.hypot(textW,textH)*maxScale,h:Math.hypot(textW,textH)*maxScale}:rotatedSize(textW,textH,maxScale,reservedAngle);
   const fits=box.w<=safe.width+.01&&box.h<=safe.height+.01;
   const slot=free?desired:nearestSlot(safe,desired,box,blockers,gap);
   if((fits||free)&&slot){chosen={font,size,lineH,lineWidth,lines,textW,textH,padX,padY,box,slot};break;}
  }
  if(!chosen)size*=.88;
 }
 g.restore();
 if(!chosen)return null; // pathological crowding: never clip a graphic off screen
 const {font,lineH,lineWidth,lines,textW,textH,padX,padY,box,slot}=chosen;
 // Limit slide to free travel along its original ray; keep a stable
 // envelope around the entire possible slide so other layers stay put.
 function limited(dx,dy){
  const x=free?slot.x+dx:clamp(slot.x+dx,safe.left+box.w/2,safe.right-box.w/2);
  const y=free?slot.y+dy:clamp(slot.y+dy,safe.top+box.h/2,safe.bottom-box.h/2);
  let travel=1;
  if(!free){
   const vx=x-slot.x,vy=y-slot.y,hx=box.w/2,hy=box.h/2;
   // Exact swept rectangle for one-axis movement; a small gap is kept even
   // if a label is very narrow or a large easing step crosses its edge.
   for(const o of blockers){
    if(vx!==0&&Math.abs(vy)<1e-8&&slot.y+hy>o.top-gap+.01&&slot.y-hy<o.bottom+gap-.01){
     if(vx>0&&slot.x+hx<=o.left-gap+.01)travel=Math.min(travel,clamp((o.left-gap+.01-hx-slot.x)/vx,0,1));
     if(vx<0&&slot.x-hx>=o.right+gap-.01)travel=Math.min(travel,clamp((o.right+gap-.01+hx-slot.x)/vx,0,1));
    }
    if(vy!==0&&Math.abs(vx)<1e-8&&slot.x+hx>o.left-gap+.01&&slot.x-hx<o.right+gap-.01){
     if(vy>0&&slot.y+hy<=o.top-gap+.01)travel=Math.min(travel,clamp((o.top-gap+.01-hy-slot.y)/vy,0,1));
     if(vy<0&&slot.y-hy>=o.bottom+gap-.01)travel=Math.min(travel,clamp((o.bottom+gap-.01+hy-slot.y)/vy,0,1));
    }
   }
  }
  return {x:slot.x+(x-slot.x)*travel,y:slot.y+(y-slot.y)*travel};
 }
 const {x:centerX,y:centerY}=limited(aiming.x,aiming.y);
 const live=rotatedSize(textW,textH,scale,angle);
 const bounds=boundAt(centerX,centerY,live.w,live.h);
 const ends=[slot];
 if(k.animation==='slideUp')ends.push(limited(0,h*.065),limited(0,-h*.045));
 if(k.animation==='slideLeft')ends.push(limited(w*.115,0),limited(-w*.07,0));
 const reserve=rect(Math.min(...ends.map(p=>p.x))-box.w/2,Math.min(...ends.map(p=>p.y))-box.h/2,Math.max(...ends.map(p=>p.x))+box.w/2,Math.max(...ends.map(p=>p.y))+box.h/2);
 const align=k.align??role.align;
 return {font,size:chosen.size,lineH,lineWidth,lines,textW,textH,padX,padY,x:centerX,y:centerY,scale,rotation:angle,align,bounds,reserve,safe,mode,unit};
}
/* Project the currently revealed text onto the already wrapped full text.
   Spaces/newlines consumed by wrapping are ignored only at row boundaries. */
function revealedLines(lines,visible){
 const chars=graphemes(visible);let left=chars.length;const out=[];
 for(const line of lines){
  const n=graphemes(line).length;
  if(left<=0){out.push('');continue;}
  out.push(graphemes(line).slice(0,left).join(''));left-=n;
  if(left>0&&/\s/.test(chars[chars.length-left]??''))left--;
 }
 return out;
}
export function drawScreenText(g,k,s,layout){
 if(!layout||!s.opacity||!s.text)return;
 const {font,size,lineH,lineWidth,lines,textW,textH,x,y,scale,rotation,align}=layout;
 g.save();g.globalAlpha=clamp(s.opacity,0,1);g.translate(x,y);g.rotate(rotation*Math.PI/180);g.scale(scale,scale);
 if(s.reveal!==undefined){g.beginPath();g.rect(-textW/2,-textH/2,textW*clamp(s.reveal,0,1),textH);g.clip();}
 const back=k.background??(k.role==='lowerThird'?'#121923':null);
 if(back){g.save();g.globalAlpha*=k.role==='lowerThird'?.84:.90;g.fillStyle=back;g.beginPath();g.roundRect(-textW/2,-textH/2,textW,textH,Math.min(size*.20,textH*.15));g.fill();g.restore();}
 if(k.role==='lowerThird'){g.fillStyle=k.accent??'#f5c464';g.beginPath();g.roundRect(-textW/2+size*.12,-textH/2+size*.14,size*.075,textH-size*.28,size*.035);g.fill();}
 if(k.shadow){g.shadowColor=k.shadow;g.shadowBlur=12*layout.unit;g.shadowOffsetY=4*layout.unit;}
 if(s.blur>0)g.filter='blur('+s.blur*layout.unit+'px)';
 g.font=font;g.textAlign=align;g.textBaseline='middle';g.lineJoin='round';
 const text=k.animation==='typewriter'?revealedLines(lines,s.text):k.animation==='countUp'?wrapMeasured(g,s.text,lineWidth+.01):lines;
 const px=align==='left'?-lineWidth/2:align==='right'?lineWidth/2:0;
 g.fillStyle=k.color??'#ffffff';g.strokeStyle=k.stroke??'transparent';g.lineWidth=Math.max(1,size*.05);
 text.forEach((line,i)=>{
  if(!line)return;
  const py=(i-(lines.length-1)/2)*lineH;
  if(k.stroke)g.strokeText(line,px,py,lineWidth);
  g.fillText(line,px,py,lineWidth);
 });
 g.restore();
}
// System HUD and programme title are global screen graphics, including
// split/PiP. The editor/renderer use the same safe-area metrics.
export function drawScreenHeaders(g,w,h,headers=[],letterbox=0,maxRight=w){
 const safe=screenSafeRect(w,h,'auto',letterbox),unit=Math.min(w,h)/1080,occupied=[];
 if(!headers.length)return occupied;
 g.save();g.textAlign='left';g.textBaseline='top';
 for(const k of headers){
  const x=safe.left,y=safe.top+k.offset*unit;
  const size=k.size*unit;
  g.font=(k.weight??700)+' '+size+'px Montserrat,Arial';g.fillStyle=k.color;
  g.globalAlpha=k.alpha??1;g.shadowColor=k.shadow?'#111':'transparent';g.shadowBlur=k.shadow?7*unit:0;
  const limit=Math.max(1,Math.min(safe.width,maxRight-x));
  const width=Math.min(g.measureText(k.text).width,limit);
  if(y+size*1.22>safe.bottom)continue;
  g.fillText(k.text,x,y,limit);
  occupied.push(rect(x,y,x+width,y+size*1.22));
 }
 g.restore();return occupied;
}
export function subtitleLayout(g,w,h,text,speaker='',options={}){
 if(!text)return null;
 const safe=screenSafeRect(w,h,'auto',options.letterbox??0),unit=Math.min(w,h)/1080,portrait=w<h;
 const prefix=speaker?speaker.toUpperCase()+': ':'',all=prefix+text;
 let size=(portrait?43:42)*unit;
 const limit=Math.min(safe.width,w*(portrait?.83:.82))-size*.72-2*unit,maxHeight=Math.min(safe.height*.38,h*(portrait?.24:.25));
 let lines=[],row=0,hw=0,font='';
 g.save();
 for(let i=0;i<35;i++){
  font='700 '+size+'px Montserrat,Arial';g.font=font;
  row=size*1.18;lines=wrapMeasured(g,all,limit);
  hw=Math.max(...lines.map(l=>g.measureText(l).width))/2;
  if(lines.length*row+size*.45<=maxHeight)break;
  size*=.9;
 }
 g.restore();
 const pad=size*.18,height=lines.length*row+2*pad,center=(safe.left+safe.right)/2;
 const y=safe.bottom-height;
 const bounds=rect(center-hw-size*.3,y,center+hw+size*.3,safe.bottom);
 return {font,lines,row,size,x:center,y,pad,prefix,bounds,safe};
}
export function drawSubtitle(g,l,alpha=1){
 if(!l)return;
 g.save();g.globalAlpha=clamp(alpha,0,1);
 g.font=l.font;g.textBaseline='middle';g.textAlign='left';g.lineJoin='round';
 g.lineWidth=Math.max(1,l.size*.125);g.strokeStyle='rgba(6,12,20,.94)';
 g.shadowColor='rgba(0,0,0,.72)';g.shadowBlur=l.size*.18;g.shadowOffsetY=l.size*.06;
 l.lines.forEach((line,i)=>{
  const x=l.x-g.measureText(line).width/2,py=l.y+l.pad+(i+.5)*l.row;
  g.strokeText(line,x,py);g.fillStyle='#fff9f1';g.fillText(line,x,py);
  if(i===0&&l.prefix&&line.startsWith(l.prefix)){
   g.shadowColor='transparent';g.fillStyle='#ffe0a0';g.fillText(l.prefix,x,py);g.shadowColor='rgba(0,0,0,.72)';
  }
 });
 g.restore();
}
export function subtitleOpacity(t,start,end){
 if(!finite(start)||!finite(end)||end<=start)return 1;
 const edge=Math.min(.08,(end-start)/4);
 return .80+.20*smooth(clamp(Math.min(t-start,end-t)/edge,0,1));
}
