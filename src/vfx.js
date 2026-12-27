// Deterministic 2D post-processing VFX, weather, filters & text styles for M2.
const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};

export const fxTypes={
 fire:'Fuego / Llamas',
 smoke:'Humo',
 sparks:'Chispas eléctricas',
 explosion:'Explosión',
 energy:'Energía sobrenatural',
 portal:'Portal giratorio',
 shockwave:'Onda expansiva',
 glitch:'Distorsión / Glitch',
 magic:'Partículas mágicas'
};

export function applyWeather(ctx,w,h,t,weather,inside){
 if(!weather||weather==='clear'||inside)return;
 const s=Math.min(w,h)/1080;
 ctx.save();
 if(weather==='rain'||weather==='storm'){
  const intense=weather==='storm';
  ctx.fillStyle=intense?'rgba(8,18,34,.28)':'rgba(14,28,48,.16)';
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle=intense?'rgba(215,238,255,.58)':'rgba(205,232,255,.46)';
  ctx.lineWidth=Math.max(1.2,(intense?2.6:2.2)*s);
  ctx.lineCap='round';
  const drops=intense?165:110;
  ctx.beginPath();
  for(let i=0;i<drops;i++){
   const speed=(intense?1.5:1.15)+hash(i+3)*.85;
   const x0=hash(i*7+1)*w*1.2-w*.1;
   const y=((hash(i*13+5)+t*speed)%1.15)*h-h*.08;
   const len=(28+hash(i*19)*24)*s;
   const x=x0-(y/h)*w*(intense?.22:.14);
   ctx.moveTo(x,y);ctx.lineTo(x-len*(intense?.34:.26),y+len);
  }
  ctx.stroke();
  if(intense){
   const flashCycle=(t*1.1)%3.7;
   if(flashCycle<.14){
    ctx.fillStyle=`rgba(235,245,255,${(.55*(1-flashCycle/.14)).toFixed(3)})`;
    ctx.fillRect(0,0,w,h);
   }
  }
 }else if(weather==='snow'){
  ctx.fillStyle='rgba(200,224,245,.09)';
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle='rgba(255,255,255,.85)';
  for(let i=0;i<90;i++){
   const speed=.16+hash(i+7)*.22;
   const y=((hash(i*11+2)+t*speed)%1.1)*h-h*.05;
   const x=((hash(i*5+3)+.04*Math.sin(t*1.8+i))%1)*w;
   ctx.beginPath();ctx.arc(x,y,(2.2+hash(i*17)*3.8)*s,0,Math.PI*2);ctx.fill();
  }
 }else if(weather==='wind'){
  ctx.strokeStyle='rgba(235,244,250,.32)';
  ctx.lineWidth=Math.max(1.2,2.2*s);
  for(let i=0;i<24;i++){
   const y=hash(i*9+4)*h;
   const x=((hash(i*3+1)+t*(.85+hash(i)*.5))%1.3)*w-w*.15;
   const len=(70+hash(i*13)*90)*s;
   ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+len*.5,y-14*s*Math.sin(t*3+i),x+len,y);ctx.stroke();
  }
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

export function applyFilter(ctx,w,h,t,filter,dof=0){
 const s=Math.min(w,h)/1080;
 if(dof>0){
  ctx.save();
  const grad=ctx.createRadialGradient(w*.5,h*.46,Math.min(w,h)*(.28-.1*dof),w*.5,h*.48,Math.max(w,h)*.68);
  grad.addColorStop(0,'rgba(8,14,22,0)');
  grad.addColorStop(1,`rgba(8,14,22,${(.48*dof).toFixed(3)})`);
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  ctx.restore();
 }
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
   ctx.lineWidth=(1.5+hash(i*3)*3.2)*s;
   ctx.beginPath();
   ctx.moveTo(cx+Math.cos(a)*inner,cy+Math.sin(a)*inner);
   ctx.lineTo(cx+Math.cos(a)*outer,cy+Math.sin(a)*outer);
   ctx.stroke();
  }
 }else if(filter==='security'){
  // Subtle green-tinted CCTV scanlines + REC badge + deterministic timecode
  ctx.fillStyle='rgba(22,64,46,.16)';
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle='rgba(0,0,0,.14)';
  const step=Math.max(4,Math.round(6*s));
  for(let y=0;y<h;y+=step)ctx.fillRect(0,y,w,Math.max(1,Math.round(1.5*s)));
  const blink=Math.floor(t*2)%2===0;
  const m=Math.round(36*s);
  ctx.font='700 '+Math.round(22*s)+'px monospace';
  ctx.textBaseline='top';ctx.textAlign='left';
  if(blink){
   ctx.fillStyle='#ff3b48';
   ctx.beginPath();ctx.arc(m+8*s,h-m-10*s,7*s,0,Math.PI*2);ctx.fill();
  }
  ctx.fillStyle='#c8ffe0';
  const mm=String(Math.floor(t/60)).padStart(2,'0');
  const ss=String(Math.floor(t%60)).padStart(2,'0');
  const ff=String(Math.floor((t%1)*24)).padStart(2,'0');
  ctx.fillText(`REC  CAM-01  ${mm}:${ss}:${ff}`,m+24*s,h-m-22*s);
 }
 if(filter==='cinema'){
  const bar=Math.round(h*(w<h?.08:.11));
  ctx.fillStyle='#05080d';
  ctx.fillRect(0,0,w,bar);
  ctx.fillRect(0,h-bar,w,bar);
 }
 ctx.restore();
}

// Reusable parameterized VFX overlay (fire, smoke, sparks, explosion, energy, portal, shockwave, glitch, magic).
export function applyFx(ctx,w,h,t,fxList,cue){
 if(!Array.isArray(fxList)||!fxList.length)return;
 const s=Math.min(w,h)/1080;
 const sceneStart=cue?.start??0, sceneEnd=cue?.end??(sceneStart+4);
 for(const fx of fxList){
  if(!fx||!Object.hasOwn(fxTypes,fx.type))continue;
  const fStart=Number.isFinite(+fx.start)?+fx.start:sceneStart;
  const fEnd=Number.isFinite(+fx.end)?+fx.end:sceneEnd;
  if(t<fStart||t>fEnd)continue;
  const u=Math.max(0,Math.min(1,(t-fStart)/Math.max(.05,fEnd-fStart)));
  const cx=(Number.isFinite(+fx.x)?+fx.x:.5)*w;
  const cy=(Number.isFinite(+fx.y)?+fx.y:.55)*h;
  const sc=(Number.isFinite(+fx.scale)?+fx.scale:1)*s;
  const inten=Number.isFinite(+fx.intensity)?Math.max(.1,Math.min(2,+fx.intensity)):1;
  const col=typeof fx.color==='string'&&/^#[0-9a-f]{6}$/i.test(fx.color)?fx.color:null;
  ctx.save();
  if(fx.type==='fire'){
   for(let i=0;i<14;i++){
    const ph=(t*2.4+hash(i*7))%1;
    const x=cx+(hash(i*13)-.5)*90*sc+Math.sin(t*7+i)*12*sc;
    const y=cy-ph*130*sc*inten;
    const r=(34*(1-ph*.75))*sc*inten;
    ctx.fillStyle=ph<.35?(col||'#fff0a0'):ph<.7?'#ff8c2e':'rgba(210,45,25,.65)';
    ctx.globalAlpha=(1-ph)*.85;
    ctx.beginPath();ctx.arc(x,y,Math.max(2,r),0,Math.PI*2);ctx.fill();
   }
  }else if(fx.type==='smoke'){
   for(let i=0;i<12;i++){
    const ph=(t*.75+hash(i*11))%1;
    const x=cx+(hash(i*5)-.5)*70*sc+ph*45*sc;
    const y=cy-ph*200*sc*inten;
    const r=(24+ph*52)*sc*inten;
    ctx.fillStyle=col||'rgba(175,186,196,.45)';
    ctx.globalAlpha=(1-ph)*.48*inten;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
   }
  }else if(fx.type==='sparks'){
   ctx.strokeStyle=col||'#ffe478';
   ctx.lineWidth=Math.max(1.5,3*sc);
   for(let i=0;i<18;i++){
    const ph=(t*2.8+hash(i*19))%1;
    const ang=hash(i*3)*Math.PI*2;
    const dist=ph*140*sc*inten;
    const x1=cx+Math.cos(ang)*dist, y1=cy+Math.sin(ang)*dist+ph*ph*40*sc;
    const x2=x1+Math.cos(ang)*18*sc, y2=y1+Math.sin(ang)*18*sc;
    ctx.globalAlpha=1-ph;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
   }
  }else if(fx.type==='explosion'){
   const blast=Math.sin(Math.PI*Math.min(1,u*1.3));
   const r=(40+u*260)*sc*inten;
   const grad=ctx.createRadialGradient(cx,cy,r*.08,cx,cy,r);
   grad.addColorStop(0,'rgba(255,252,220,.95)');
   grad.addColorStop(.45,col||'rgba(255,130,38,.82)');
   grad.addColorStop(1,'rgba(90,20,10,0)');
   ctx.globalAlpha=Math.max(0,1-u*.85);
   ctx.fillStyle=grad;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='rgba(255,235,190,.65)';ctx.lineWidth=6*sc*(1-u);
   ctx.beginPath();ctx.arc(cx,cy,r*1.25*(.4+.6*blast),0,Math.PI*2);ctx.stroke();
  }else if(fx.type==='energy'){
   const r=95*sc*inten;
   const grad=ctx.createRadialGradient(cx,cy,r*.1,cx,cy,r);
   grad.addColorStop(0,'rgba(255,255,255,.7)');
   grad.addColorStop(.5,col||'rgba(140,90,255,.55)');
   grad.addColorStop(1,'rgba(40,10,120,0)');
   ctx.fillStyle=grad;ctx.beginPath();ctx.arc(cx,cy,r*(.9+.12*Math.sin(t*12)),0,Math.PI*2);ctx.fill();
   ctx.strokeStyle=col||'#b98aff';ctx.lineWidth=3*sc;
   for(let i=0;i<6;i++){
    const a=t*3+i*Math.PI/3;
    ctx.beginPath();ctx.moveTo(cx,cy);
    ctx.quadraticCurveTo(cx+Math.cos(a+.4)*r*.6,cy+Math.sin(a+.4)*r*.6,cx+Math.cos(a)*r,cy+Math.sin(a)*r);
    ctx.stroke();
   }
  }else if(fx.type==='portal'){
   const rx=86*sc*inten, ry=135*sc*inten;
   ctx.translate(cx,cy);
   const grad=ctx.createRadialGradient(0,0,rx*.15,0,0,ry);
   grad.addColorStop(0,'rgba(240,255,255,.9)');
   grad.addColorStop(.55,col||'rgba(64,225,255,.72)');
   grad.addColorStop(1,'rgba(20,10,60,0)');
   ctx.fillStyle=grad;ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.fill();
   ctx.strokeStyle='#ffffff';ctx.lineWidth=4*sc;
   for(let k=0;k<3;k++){
    ctx.beginPath();ctx.ellipse(0,0,rx*(.55+k*.2),ry*(.55+k*.2),0,t*4+k*2,t*4+k*2+3.6);ctx.stroke();
   }
  }else if(fx.type==='shockwave'){
   const r=(20+u*360)*sc*inten;
   ctx.strokeStyle=col||'rgba(235,248,255,.85)';
   ctx.lineWidth=Math.max(2,14*(1-u)*sc);
   ctx.globalAlpha=1-u;
   ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
  }else if(fx.type==='glitch'){
   const bands=8;
   for(let i=0;i<bands;i++){
    const gy=hash(i+Math.floor(t*16))*h;
    const gh=(8+hash(i*7+Math.floor(t*12))*26)*sc;
    ctx.fillStyle=i%2?(col||'rgba(0,255,230,.24)'):'rgba(255,40,140,.22)';
    ctx.fillRect(0,gy,w,gh);
   }
  }else if(fx.type==='magic'){
   for(let i=0;i<22;i++){
    const a=t*1.6+i*.9, rad=(30+hash(i*5)*120)*sc*inten;
    const x=cx+Math.cos(a)*rad, y=cy+Math.sin(a*1.3)*rad*.7;
    ctx.fillStyle=col||(i%2?'#ffe680':'#9ef7ff');
    ctx.globalAlpha=.45+.55*Math.sin(t*6+i);
    ctx.beginPath();ctx.arc(x,y,(3+hash(i*13)*4.5)*sc,0,Math.PI*2);ctx.fill();
   }
  }
  ctx.restore();
 }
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
