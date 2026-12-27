// Deterministic 2D post-processing VFX, weather, filters & text styles for M2.
const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};

export function applyWeather(ctx,w,h,t,weather,inside){
 if(!weather||weather==='clear'||inside)return;
 const s=Math.min(w,h)/1080;
 ctx.save();
 if(weather==='rain'){
  ctx.fillStyle='rgba(14,28,48,.16)';
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='rgba(205,232,255,.46)';
  ctx.lineWidth=Math.max(1.2,2.2*s);
  ctx.lineCap='round';
  const drops=110;
  ctx.beginPath();
  for(let i=0;i<drops;i++){
   const speed=1.15+hash(i+3)*.85;
   const x0=hash(i*7+1)*w*1.2-w*.1;
   const y=((hash(i*13+5)+t*speed)%1.15)*h-h*.08;
   const len=(28+hash(i*19)*24)*s;
   const x=x0-(y/h)*w*.14;
   ctx.moveTo(x,y);ctx.lineTo(x-len*.26,y+len);
  }
  ctx.stroke();
 }else if(weather==='fog'){
  const grad=ctx.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'rgba(195,212,226,.22)');
  grad.addColorStop(.55,'rgba(182,202,218,.12)');
  grad.addColorStop(1,'rgba(162,184,204,.28)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='rgba(255,248,232,.26)';
  for(let i=0;i<26;i++){
   const x=((hash(i*5+2)+t*(.018+hash(i)*.02))%1)*w;
   const y=(hash(i*11+3)+.03*Math.sin(t*1.2+i))*h;
   ctx.beginPath();ctx.arc(x,y,(2+hash(i*17)*3.5)*s,0,Math.PI*2);ctx.fill();
  }
 }
 ctx.restore();
}

export function applyFilter(ctx,w,h,t,filter){
 if(!filter||filter==='none')return;
 ctx.save();
 if(filter==='noir'||filter==='sepia'){
  ctx.globalCompositeOperation='saturation';
  ctx.fillStyle='hsl(0,0%,50%)';
  ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='source-over';
  if(filter==='sepia'){
   ctx.fillStyle='rgba(116,74,30,.28)';
   ctx.fillRect(0,0,w,h);
  }else{
   ctx.fillStyle='rgba(12,18,28,.12)';
   ctx.fillRect(0,0,w,h);
  }
 }else if(filter==='warm'){
  ctx.fillStyle='rgba(255,152,64,.14)';
  ctx.fillRect(0,0,w,h);
 }else if(filter==='cold'){
  ctx.fillStyle='rgba(48,118,215,.16)';
  ctx.fillRect(0,0,w,h);
 }else if(filter==='speed'){
  const cx=w*.5, cy=h*.46, outer=Math.hypot(w,h)*.65;
  ctx.strokeStyle='rgba(255,250,235,.42)';
  const rays=38;
  for(let i=0;i<rays;i++){
   const a=(i/rays)*Math.PI*2+Math.floor(t*18)*.04;
   const inner=outer*(.48+hash(i+Math.floor(t*14))*0.18);
   ctx.lineWidth=(1.5+hash(i*3)*3.2)*Math.min(w,h)/1080;
   ctx.beginPath();
   ctx.moveTo(cx+Math.cos(a)*inner,cy+Math.sin(a)*inner);
   ctx.lineTo(cx+Math.cos(a)*outer,cy+Math.sin(a)*outer);
   ctx.stroke();
  }
 }
 if(filter==='cinema'){
  const bar=Math.round(h*(w<h?.08:.11));
  ctx.fillStyle='#05080d';
  ctx.fillRect(0,0,w,bar);
  ctx.fillRect(0,h-bar,w,bar);
 }
 ctx.restore();
}

export function drawIntertitle(ctx,w,h,text){
 const s=Math.min(w,h)/1080;
 ctx.save();
 ctx.fillStyle='#070c14';
 ctx.fillRect(0,0,w,h);
 const font=Math.round((w<h?54:62)*s);
 ctx.font='700 '+font+'px Montserrat,Arial';
 ctx.fillStyle='#f8e3b0';
 ctx.textAlign='center';ctx.textBaseline='middle';
 const maxW=w*.8, words=text.toUpperCase().split(/\s+/), lines=[];
 let line='';
 for(const word of words){
  const next=line?line+' '+word:word;
  if(ctx.measureText(next).width>maxW&&line){lines.push(line);line=word;}
  else line=next;
 }
 if(line)lines.push(line);
 const row=font*1.32, startY=h/2-(lines.length-1)*row/2;
 lines.forEach((l,i)=>ctx.fillText(l,w/2,startY+i*row,maxW));
 ctx.fillStyle='#f3bf72';
 ctx.fillRect(w/2-60*s,startY-font*.95,120*s,4*s);
 ctx.fillRect(w/2-60*s,startY+(lines.length-1)*row+font*.78,120*s,4*s);
 ctx.restore();
}

export function drawSpeechBubble(ctx,w,h,text,speakerName,anchor){
 const s=Math.min(w,h)/1080, portrait=w<h;
 const font=Math.round((portrait?38:36)*s);
 ctx.save();
 ctx.font='700 '+font+'px Montserrat,Arial';
 const maxW=w*(portrait?.76:.52);
 const words=text.split(/\s+/), lines=[];
 let line='';
 for(const word of words){
  const next=line?line+' '+word:word;
  if(ctx.measureText(next).width>maxW-48*s&&line){lines.push(line);line=word;}
  else line=next;
 }
 if(line)lines.push(line);
 const row=font*1.22;
 const bw=Math.min(maxW,Math.max(180*s,...lines.map(l=>ctx.measureText(l).width))+56*s);
 const bh=lines.length*row+38*s+(speakerName?22*s:0);
 const margin=24*s;
 const tx=anchor?anchor.x:w/2;
 const ty=anchor?anchor.y:h*.34;
 const bx=Math.max(margin,Math.min(w-bw-margin,tx-bw/2));
 const by=Math.max(96*s,Math.min(h-bh-120*s,ty-bh-28*s));
 // Bubble body
 ctx.fillStyle='#fffdf6';
 ctx.strokeStyle='#201d31';
 ctx.lineWidth=Math.max(3,5*s);
 ctx.beginPath();ctx.roundRect(bx,by,bw,bh,22*s);ctx.fill();ctx.stroke();
 // Pointer tail toward speaker
 if(anchor){
  const tailX=Math.max(bx+26*s,Math.min(bx+bw-26*s,tx));
  ctx.beginPath();
  ctx.moveTo(tailX-12*s,by+bh-2*s);
  ctx.lineTo(tailX+(tx-tailX)*.35,by+bh+22*s);
  ctx.lineTo(tailX+12*s,by+bh-2*s);
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#fffdf6';
  ctx.fillRect(tailX-14*s,by+bh-6*s,28*s,7*s);
 }
 ctx.textAlign='center';ctx.textBaseline='top';
 let y=by+16*s;
 if(speakerName){
  ctx.font='700 '+Math.round(20*s)+'px Montserrat,Arial';
  ctx.fillStyle='#c96d2c';
  ctx.fillText(speakerName.toUpperCase(),bx+bw/2,y,bw-30*s);
  y+=24*s;
 }
 ctx.font='700 '+font+'px Montserrat,Arial';
 ctx.fillStyle='#1d1a2c';
 lines.forEach((l,i)=>ctx.fillText(l,bx+bw/2,y+i*row,bw-32*s));
 ctx.restore();
}
