// Deterministic 2D post-processing VFX, weather, filters & text styles for M2.
const hash=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};

export const fxTypes={
 fire:'Fuego / Llamas',
 smoke:'Humo',
 sparks:'Chispas eléctricas',
 muzzleFlash:'Fogonazo de disparo',
 tracers:'Balas trazadoras',
 shellCasings:'Casquillos expulsados',
 debris:'Impacto / Escombros',
 dust:'Polvo en suspensión',
 impactLines:'Líneas de impacto (golpe/forcejeo)',
 speedLines:'Líneas de velocidad',
 explosion:'Explosión',
 energy:'Energía sobrenatural',
 portal:'Portal giratorio',
 shockwave:'Onda expansiva',
 glitch:'Distorsión / Glitch',
 magic:'Partículas mágicas',
 confetti:'Confeti de fiesta',
 bubbles:'Burbujas de jabón',
 sparkles:'Destellos / Brillos de cuento',
 hearts:'Corazones flotantes',
 stars:'Lluvia de estrellas',
 rainbow:'Arcoíris con nubes',
 notes:'Notas musicales (♪♫)',
 petals:'Pétalos de primavera',
 darkFog:'Niebla oscura rastrera',
 flicker:'Parpadeo eléctrico (terror)',
 vignettePulse:'Latido oscuro (viñeta)',
 lightning:'Relámpago ramificado',
 staticNoise:'Estática VHS / Ruido',
 bloodDrip:'Goteo carmesí',
 shadowHands:'Sombras acechantes',
 bats:'Bandada de murciélagos',
 slash:'Corte de espada / katana',
 laser:'Rayo láser de energía',
 embers:'Brasas volando',
 lensFlare:'Destello anamórfico (cine)',
 sniperScope:'Mira de francotirador',
 bulletTime:'Ondas de cámara lenta',
 smokeBomb:'Granada de humo',
 rosePetals:'Pétalos de rosa (romance)',
 bokeh:'Luces bokeh románticas',
 sunbeams:'Rayos de sol / Luz dramática',
 rainDrops:'Gotas en el lente (lluvia)',
 flashbackGlow:'Halo de recuerdo / Flashback',
 spotlight:'Foco teatral dramático'
};

function drawStarPath(ctx,cx,cy,spikes,outerR,innerR,rot=-Math.PI/2){
 ctx.beginPath();
 for(let i=0;i<spikes*2;i++){
  const r=i%2===0?outerR:innerR;
  const a=rot+i*Math.PI/spikes;
  const x=cx+Math.cos(a)*r, y=cy+Math.sin(a)*r;
  if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
 }
 ctx.closePath();
}

function drawSparkle4(ctx,cx,cy,r){
 ctx.beginPath();
 ctx.moveTo(cx,cy-r);
 ctx.quadraticCurveTo(cx+r*.18,cy-r*.18,cx+r,cy);
 ctx.quadraticCurveTo(cx+r*.18,cy+r*.18,cx,cy+r);
 ctx.quadraticCurveTo(cx-r*.18,cy+r*.18,cx-r,cy);
 ctx.quadraticCurveTo(cx-r*.18,cy-r*.18,cx,cy-r);
 ctx.closePath();
}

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
 }else if(filter==='pastel'){
  ctx.fillStyle='rgba(255,244,236,.12)';
  ctx.fillRect(0,0,w,h);
  const grad=ctx.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'rgba(255,210,235,.10)');
  grad.addColorStop(1,'rgba(190,238,255,.10)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 }else if(filter==='dreamy'){
  const grad=ctx.createRadialGradient(w*.5,h*.45,Math.min(w,h)*.22,w*.5,h*.5,Math.max(w,h)*.72);
  grad.addColorStop(0,'rgba(255,250,232,.06)');
  grad.addColorStop(1,'rgba(255,205,230,.24)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 }else if(filter==='melancholy'){
  ctx.globalCompositeOperation='saturation';
  ctx.fillStyle='rgba(128,128,128,.55)';ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='rgba(34,62,102,.22)';ctx.fillRect(0,0,w,h);
  const grad=ctx.createRadialGradient(w*.5,h*.46,Math.min(w,h)*.26,w*.5,h*.48,Math.max(w,h)*.7);
  grad.addColorStop(0,'rgba(0,0,0,0)');
  grad.addColorStop(1,'rgba(12,22,40,.42)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 }else if(filter==='goldenHour'){
  const grad=ctx.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'rgba(255,190,95,.22)');
  grad.addColorStop(.55,'rgba(255,140,80,.14)');
  grad.addColorStop(1,'rgba(175,78,52,.2)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 }else if(filter==='tealOrange'){
  const grad=ctx.createLinearGradient(0,0,w,h);
  grad.addColorStop(0,'rgba(16,126,148,.18)');
  grad.addColorStop(.5,'rgba(255,148,54,.08)');
  grad.addColorStop(1,'rgba(240,115,38,.18)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 }else if(filter==='thermal'){
  ctx.globalCompositeOperation='saturation';
  ctx.fillStyle='hsl(0,0%,50%)';ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='source-over';
  const grad=ctx.createRadialGradient(w*.5,h*.5,Math.min(w,h)*.12,w*.5,h*.5,Math.max(w,h)*.65);
  grad.addColorStop(0,'rgba(255,220,40,.34)');
  grad.addColorStop(.45,'rgba(235,52,78,.28)');
  grad.addColorStop(1,'rgba(28,18,128,.48)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 }else if(filter==='horror'){
  ctx.fillStyle='rgba(10,22,20,.26)';
  ctx.fillRect(0,0,w,h);
  const grad=ctx.createRadialGradient(w*.5,h*.48,Math.min(w,h)*.2,w*.5,h*.48,Math.max(w,h)*.68);
  grad.addColorStop(0,'rgba(0,0,0,0)');
  grad.addColorStop(1,'rgba(2,4,10,.68)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
 }else if(filter==='vhs'){
  ctx.fillStyle='rgba(18,12,28,.16)';
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle='rgba(0,0,0,.16)';
  const step=Math.max(3,Math.round(5*s));
  for(let y=0;y<h;y+=step)ctx.fillRect(0,y,w,Math.max(1,Math.round(1.5*s)));
  const bandY=((t*.22)%1.2-.1)*h;
  ctx.fillStyle='rgba(255,255,255,.12)';
  ctx.fillRect(0,bandY,w,26*s);
  const m=Math.round(34*s);
  ctx.font='700 '+Math.round(24*s)+'px monospace';
  ctx.fillStyle='rgba(245,250,255,.82)';
  ctx.textAlign='left';ctx.textBaseline='top';
  ctx.fillText('PLAY ▶  SP',m,m);
  const mm=String(Math.floor(t/60)).padStart(2,'0'), ss=String(Math.floor(t%60)).padStart(2,'0');
  ctx.fillText(`OCT 31 1998  00:${mm}:${ss}`,m,h-m-26*s);
 }else if(filter==='nightVision'){
  ctx.globalCompositeOperation='saturation';
  ctx.fillStyle='hsl(0,0%,50%)';ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='rgba(28,175,72,.34)';ctx.fillRect(0,0,w,h);
  const grad=ctx.createRadialGradient(w*.5,h*.5,Math.min(w,h)*.22,w*.5,h*.5,Math.max(w,h)*.66);
  grad.addColorStop(0,'rgba(0,0,0,0)');
  grad.addColorStop(1,'rgba(0,18,6,.76)');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='rgba(155,255,175,.38)';ctx.lineWidth=Math.max(1.5,2*s);
  const b=44*s, m=36*s;
  ctx.beginPath();
  ctx.moveTo(m,m+b);ctx.lineTo(m,m);ctx.lineTo(m+b,m);
  ctx.moveTo(w-m-b,m);ctx.lineTo(w-m,m);ctx.lineTo(w-m,m+b);
  ctx.moveTo(m,h-m-b);ctx.lineTo(m,h-m);ctx.lineTo(m+b,h-m);
  ctx.moveTo(w-m-b,h-m);ctx.lineTo(w-m,h-m);ctx.lineTo(w-m,h-m-b);
  ctx.stroke();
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
   // Soft warm glow behind flames + layered teardrop flame tongues + rising embers
   const glowR=115*sc*inten;
   const g=ctx.createRadialGradient(cx,cy-35*sc,glowR*.08,cx,cy-35*sc,glowR);
   g.addColorStop(0,'rgba(255,220,110,.55)');
   g.addColorStop(.55,col||'rgba(255,110,30,.32)');
   g.addColorStop(1,'rgba(255,60,10,0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy-35*sc,glowR,0,Math.PI*2);ctx.fill();
   for(let i=0;i<14;i++){
    const ph=(t*2.4+hash(i*7))%1;
    const x=cx+(hash(i*13)-.5)*76*sc+Math.sin(t*8+i)*10*sc;
    const y=cy-ph*132*sc*inten;
    const rw=(28*(1-ph*.72))*sc*inten, rh=rw*1.55;
    ctx.fillStyle=ph<.32?'#fff6b8':ph<.65?(col||'#ff9430'):'rgba(225,52,24,.78)';
    ctx.globalAlpha=(1-ph)*.9;
    ctx.beginPath();
    ctx.moveTo(x,y-rh);
    ctx.quadraticCurveTo(x+rw,y,x,y+rw*.65);
    ctx.quadraticCurveTo(x-rw,y,x,y-rh);
    ctx.fill();
   }
  }else if(fx.type==='smoke'){
   for(let i=0;i<12;i++){
    const ph=(t*.72+hash(i*11))%1;
    const x=cx+(hash(i*5)-.5)*76*sc+ph*48*sc+Math.sin(t*2+i)*8*sc;
    const y=cy-ph*200*sc*inten;
    const r=(26+ph*56)*sc*inten;
    const g=ctx.createRadialGradient(x,y,r*.1,x,y,r);
    g.addColorStop(0,col||'rgba(205,214,222,.58)');
    g.addColorStop(1,'rgba(175,186,196,0)');
    ctx.globalAlpha=(1-ph)*.72*inten;
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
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
  }else if(fx.type==='muzzleFlash'){
   // Pulsed gunfire muzzle flash + brief powder smoke puff
   const rate=Number.isFinite(+fx.rate)?+fx.rate:5.5;
   const cyc=(t*rate)%1;
   if(cyc<.28){
    const k=1-cyc/.28;
    const r=(54+32*k)*sc*inten;
    const grad=ctx.createRadialGradient(cx,cy,r*.05,cx,cy,r*1.4);
    grad.addColorStop(0,'rgba(255,255,235,.98)');
    grad.addColorStop(.35,col||'rgba(255,195,70,.9)');
    grad.addColorStop(1,'rgba(255,90,20,0)');
    ctx.fillStyle=grad;ctx.beginPath();ctx.arc(cx,cy,r*1.4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fffbe6';
    ctx.beginPath();
    for(let p=0;p<8;p++){
     const a=p*Math.PI/4+(Math.floor(t*rate)*.37);
     const len=(p%2?r*.55:r*1.25)*k;
     const x=cx+Math.cos(a)*len, y=cy+Math.sin(a)*len;
     if(p===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.closePath();ctx.fill();
   }else{
    const sm=(cyc-.28)/.72;
    ctx.fillStyle='rgba(200,208,216,.38)';
    ctx.globalAlpha=(1-sm)*.45*inten;
    ctx.beginPath();ctx.arc(cx+(fx.direction==='left'?-sm*48:sm*48)*sc,cy-sm*26*sc,(14+sm*30)*sc,0,Math.PI*2);ctx.fill();
   }
  }else if(fx.type==='tracers'){
   // Directional bullet tracers streaking across the frame
   const dir=fx.direction==='left'?Math.PI:Number.isFinite(+fx.direction)?(+fx.direction)*Math.PI/180:0;
   const dx=Math.cos(dir), dy=Math.sin(dir);
   const count=Math.round(5*inten);
   ctx.lineCap='round';
   for(let i=0;i<count;i++){
    const ph=(t*(3.2+hash(i*5)*1.4)+hash(i*17))%1;
    const spread=(hash(i*11)-.5)*110*sc;
    const dist=(ph-.15)*w*.85;
    const x1=cx+dx*dist-dy*spread, y1=cy+dy*dist+dx*spread;
    const len=(95+hash(i*7)*80)*sc;
    const x0=x1-dx*len, y0=y1-dy*len;
    const g=ctx.createLinearGradient(x0,y0,x1,y1);
    g.addColorStop(0,'rgba(255,180,60,0)');
    g.addColorStop(.7,col||'rgba(255,220,120,.85)');
    g.addColorStop(1,'rgba(255,255,245,1)');
    ctx.strokeStyle=g;ctx.lineWidth=Math.max(2,4.2*sc);
    ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();
   }
  }else if(fx.type==='shellCasings'){
   // Spinning brass casings ejected in parabolic arcs
   const dir=fx.direction==='left'?1:-1;
   for(let i=0;i<8;i++){
    const ph=(t*2.4+hash(i*13))%1;
    const vx=(65+hash(i*3)*55)*dir*sc;
    const vy=-(120+hash(i*7)*65)*sc;
    const x=cx+vx*ph, y=cy+vy*ph+290*sc*ph*ph;
    ctx.save();ctx.translate(x,y);ctx.rotate(ph*16+i);
    ctx.globalAlpha=1-ph*.75;
    ctx.fillStyle=col||'#f0c250';
    ctx.fillRect(-6*sc,-2.5*sc,12*sc,5*sc);
    ctx.restore();
   }
  }else if(fx.type==='debris'){
   // Impact sparks, dust puff & flying wall/ground fragments
   for(let i=0;i<16;i++){
    const ph=(t*2.1+hash(i*19))%1;
    const ang=hash(i*7)*Math.PI*2;
    const spd=(60+hash(i*11)*130)*sc*inten;
    const x=cx+Math.cos(ang)*spd*ph;
    const y=cy+Math.sin(ang)*spd*ph+180*sc*ph*ph;
    ctx.globalAlpha=1-ph;
    ctx.fillStyle=i%3===0?(col||'#ffd878'):i%2?'#8c877f':'#4f4a44';
    const sz=(4+hash(i*5)*6)*sc;
    ctx.fillRect(x-sz*.5,y-sz*.5,sz,sz);
   }
   const puff=(t*1.8)%1;
   ctx.fillStyle='rgba(198,192,182,.34)';
   ctx.globalAlpha=(1-puff)*.42*inten;
   ctx.beginPath();ctx.arc(cx,cy-puff*32*sc,(22+puff*56)*sc*inten,0,Math.PI*2);ctx.fill();
  }else if(fx.type==='dust'){
   for(let i=0;i<36;i++){
    const x=((hash(i*5+1)+t*(.03+hash(i)*.04))%1)*w;
    const y=((hash(i*11+3)+.02*Math.sin(t*1.5+i))%1)*h;
    ctx.fillStyle=col||'rgba(235,220,195,.36)';
    ctx.beginPath();ctx.arc(x,y,(2+hash(i*17)*4.5)*sc*inten,0,Math.PI*2);ctx.fill();
   }
  }else if(fx.type==='impactLines'){
   // Comic/action radial clash burst for struggle, punch or bullet hit
   const rays=22, pulse=.75+.25*Math.sin(t*22);
   ctx.strokeStyle=col||'#fff6d6';
   for(let i=0;i<rays;i++){
    const a=(i/rays)*Math.PI*2+Math.floor(t*16)*.12;
    const r0=(28+hash(i*5)*28)*sc*inten;
    const r1=(130+hash(i*9)*140)*sc*inten*pulse;
    ctx.lineWidth=(2+hash(i*3)*4.5)*sc;
    ctx.beginPath();
    ctx.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0);
    ctx.lineTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);
    ctx.stroke();
   }
   const flash=(t*6)%1;
   if(flash<.25){
    ctx.fillStyle='rgba(255,250,230,.55)';
    ctx.beginPath();ctx.arc(cx,cy,44*sc*inten*(1-flash*3),0,Math.PI*2);ctx.fill();
   }
  }else if(fx.type==='speedLines'){
   // High-speed kinetic streaks (directional or radial)
   const radial=fx.direction==='radial'||!fx.direction;
   ctx.strokeStyle=col||'rgba(255,252,240,.52)';
   if(radial){
    const outer=Math.hypot(w,h)*.62;
    for(let i=0;i<44;i++){
     const a=(i/44)*Math.PI*2+Math.floor(t*20)*.05;
     const inner=outer*(.42+hash(i+Math.floor(t*16))*.22);
     ctx.lineWidth=(1.5+hash(i*3)*3.5)*sc*inten;
     ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*inner,cy+Math.sin(a)*inner);ctx.lineTo(cx+Math.cos(a)*outer,cy+Math.sin(a)*outer);ctx.stroke();
    }
   }else{
    const dir=fx.direction==='left'?-1:1;
    for(let i=0;i<32;i++){
     const y=hash(i*13+2)*h;
     const x=((hash(i*7+1)+dir*t*(2.2+hash(i)*.9))%1.3+1.3)%1.3*w-w*.15;
     const len=(140+hash(i*5)*160)*sc*inten;
     ctx.lineWidth=(1.5+hash(i*3)*3)*sc;
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+len*dir,y);ctx.stroke();
    }
   }
  }else if(fx.type==='magic'){
   // Glowing fairy-dust aura + twinkling 4-point sparkles & rising stardust
   const auraR=110*sc*inten;
   const g=ctx.createRadialGradient(cx,cy,auraR*.08,cx,cy,auraR);
   g.addColorStop(0,'rgba(255,252,210,.45)');
   g.addColorStop(.55,col||'rgba(155,235,255,.28)');
   g.addColorStop(1,'rgba(155,235,255,0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,auraR,0,Math.PI*2);ctx.fill();
   const pal=[col||'#ffe870','#9ef7ff','#ff9ee0','#ffffff'];
   for(let i=0;i<24;i++){
    const a=t*1.45+i*.85, rad=(24+hash(i*5)*132)*sc*inten;
    const x=cx+Math.cos(a)*rad, y=cy+Math.sin(a*1.25)*rad*.72-((t*35+hash(i*9)*60)%55)*sc;
    const tw=.35+.65*Math.abs(Math.sin(t*5.5+i*1.3));
    const r=(6+hash(i*13)*9)*sc*tw;
    ctx.fillStyle=pal[i%pal.length];
    ctx.globalAlpha=.35+.65*tw;
    drawSparkle4(ctx,x,y,r);
    ctx.fill();
   }
  }else if(fx.type==='confetti'){
   const pal=['#ff5e7e','#ffd54f','#52d1ff','#72e088','#b982ff','#ff944d'];
   const count=Math.round(52*inten);
   for(let i=0;i<count;i++){
    const spd=.24+hash(i*7)*.28;
    const y=((hash(i*13+2)+t*spd)%1.15)*h-h*.08;
    const x=((hash(i*5+1)+.05*Math.sin(t*2.8+i))%1+1)%1*w;
    const cw=(8+hash(i*3)*8)*sc, ch=(4+hash(i*11)*5)*sc;
    ctx.save();ctx.translate(x,y);ctx.rotate(t*4+i*1.7);
    ctx.scale(1,Math.cos(t*6+i)*.7+.3);
    ctx.fillStyle=col||pal[i%pal.length];
    ctx.fillRect(-cw*.5,-ch*.5,cw,ch);
    ctx.restore();
   }
  }else if(fx.type==='bubbles'){
   const count=Math.round(24*inten);
   for(let i=0;i<count;i++){
    const spd=.14+hash(i*7)*.18;
    const ph=(hash(i*13)+t*spd)%1.15;
    const y=h*(1.08-ph);
    const x=((hash(i*5+2)+.035*Math.sin(t*2.4+i))%1+1)%1*w;
    const r=(12+hash(i*11)*24)*sc;
    const g=ctx.createRadialGradient(x-r*.3,y-r*.3,r*.08,x,y,r);
    g.addColorStop(0,'rgba(255,255,255,.55)');
    g.addColorStop(.7,i%2?'rgba(150,235,255,.22)':'rgba(255,180,240,.22)');
    g.addColorStop(1,'rgba(255,255,255,.68)');
    ctx.fillStyle=g;ctx.strokeStyle='rgba(255,255,255,.78)';ctx.lineWidth=Math.max(1.5,2.2*sc);
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='rgba(255,255,255,.85)';
    ctx.beginPath();ctx.ellipse(x-r*.34,y-r*.34,r*.24,r*.14,-.6,0,Math.PI*2);ctx.fill();
   }
  }else if(fx.type==='sparkles'){
   const pal=[col||'#fff282','#a6f3ff','#ffb3e6','#ffffff'];
   const count=Math.round(28*inten);
   for(let i=0;i<count;i++){
    const x=hash(i*7+3)*w, y=hash(i*11+5)*h;
    const tw=Math.max(0,Math.sin(t*4.5+i*2.1));
    if(tw<.05)continue;
    const r=(10+hash(i*17)*18)*sc*tw;
    ctx.fillStyle=pal[i%pal.length];
    ctx.globalAlpha=tw*.92;
    drawSparkle4(ctx,x,y,r);ctx.fill();
   }
  }else if(fx.type==='hearts'){
   const pal=[col||'#ff5e8a','#ff8fb8','#ff7272','#ffb3d1'];
   const count=Math.round(18*inten);
   for(let i=0;i<count;i++){
    const ph=(hash(i*9)+t*(.18+hash(i*3)*.16))%1;
    const x=cx+(hash(i*5)-.5)*w*.7+Math.sin(t*3+i)*24*sc;
    const y=h*(1.05-ph*1.15);
    const sz=(12+hash(i*13)*14)*sc;
    ctx.save();ctx.translate(x,y);ctx.globalAlpha=Math.sin(ph*Math.PI)*.9;
    ctx.fillStyle=pal[i%pal.length];ctx.strokeStyle='#201d31';ctx.lineWidth=Math.max(1.8,2.5*sc);
    ctx.beginPath();
    ctx.moveTo(0,sz*.55);
    ctx.bezierCurveTo(-sz,-sz*.15,-sz,-sz*.95,0,-sz*.4);
    ctx.bezierCurveTo(sz,-sz*.95,sz,-sz*.15,0,sz*.55);
    ctx.fill();ctx.stroke();
    ctx.restore();
   }
  }else if(fx.type==='stars'){
   const pal=[col||'#ffe45e','#7ee8ff','#ff92c2','#9ef08c'];
   const count=Math.round(24*inten);
   for(let i=0;i<count;i++){
    const ph=(hash(i*7)+t*(.45+hash(i*3)*.35))%1;
    const ang=hash(i*11)*Math.PI*2;
    const dist=ph*260*sc*inten;
    const x=cx+Math.cos(ang)*dist, y=cy+Math.sin(ang)*dist+ph*ph*65*sc;
    const r=(10+hash(i*17)*14)*sc*(1-ph*.45);
    ctx.save();ctx.globalAlpha=1-ph*.85;
    ctx.fillStyle=pal[i%pal.length];ctx.strokeStyle='#201d31';ctx.lineWidth=Math.max(1.8,2.4*sc);
    drawStarPath(ctx,x,y,5,r,r*.45,t*3+i);
    ctx.fill();ctx.stroke();
    ctx.restore();
   }
  }else if(fx.type==='rainbow'){
   const cols=['#ff5e73','#ffad42','#ffe45e','#62db86','#58b8ff','#b07bff'];
   const baseR=Math.min(w,h)*.34*sc/s*inten;
   ctx.lineCap='round';
   ctx.globalAlpha=.84;
   cols.forEach((cHex,idx)=>{
    ctx.beginPath();
    ctx.arc(cx,cy+baseR*.15,Math.max(12,baseR-idx*16*sc),Math.PI,0);
    ctx.lineWidth=16*sc;ctx.strokeStyle=cHex;ctx.stroke();
   });
   ctx.globalAlpha=.96;
   for(const side of [-1,1]){
    const nx=cx+side*(baseR-36*sc), ny=cy+baseR*.18;
    ctx.fillStyle='#ffffff';ctx.strokeStyle='#201d31';ctx.lineWidth=3.5*sc;
    ctx.beginPath();
    ctx.arc(nx-24*sc,ny,22*sc,0,Math.PI*2);
    ctx.arc(nx,ny-12*sc,28*sc,0,Math.PI*2);
    ctx.arc(nx+24*sc,ny,22*sc,0,Math.PI*2);
    ctx.fill();
   }
  }else if(fx.type==='notes'){
   const pal=[col||'#ff7bc4','#5ed8ff','#ffe45e','#8bf086'];
   const syms=['♪','♫','♩'];
   const count=Math.round(16*inten);
   ctx.textAlign='center';ctx.textBaseline='middle';
   for(let i=0;i<count;i++){
    const ph=(hash(i*13)+t*(.22+hash(i*5)*.16))%1;
    const x=cx+(hash(i*7)-.5)*w*.65+Math.sin(t*3.5+i)*20*sc;
    const y=h*(.98-ph*1.05);
    const sz=Math.round((28+hash(i*17)*18)*sc);
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(t*4+i)*.22);
    ctx.globalAlpha=Math.sin(ph*Math.PI)*.95;
    ctx.font=`900 ${sz}px Arial`;
    ctx.lineWidth=Math.max(3,5*sc);ctx.strokeStyle='#201d31';ctx.strokeText(syms[i%3],0,0);
    ctx.fillStyle=pal[i%pal.length];ctx.fillText(syms[i%3],0,0);
    ctx.restore();
   }
  }else if(fx.type==='petals'){
   const pal=[col||'#ffb5d8','#ffd6e8','#fff0a8','#b5f2c4'];
   const count=Math.round(32*inten);
   for(let i=0;i<count;i++){
    const spd=.16+hash(i*7)*.18;
    const y=((hash(i*11+2)+t*spd)%1.15)*h-h*.08;
    const x=((hash(i*5+3)+t*.08+.04*Math.sin(t*2.4+i))%1+1)%1*w;
    const rx=(7+hash(i*13)*6)*sc, ry=rx*.55;
    ctx.save();ctx.translate(x,y);ctx.rotate(t*2.5+i*1.3);
    ctx.fillStyle=pal[i%pal.length];ctx.globalAlpha=.85;
    ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.fill();
    ctx.restore();
   }
  }else if(fx.type==='darkFog'){
   for(let i=0;i<10;i++){
    const x=((hash(i*7)+t*(.06+hash(i*3)*.04))%1.4-.2)*w;
    const y=h*(.78+hash(i*11)*.24);
    const r=(160+hash(i*5)*150)*sc*inten;
    const g=ctx.createRadialGradient(x,y,r*.1,x,y,r);
    g.addColorStop(0,col||'rgba(18,24,34,.58)');
    g.addColorStop(1,'rgba(10,14,22,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
   }
  }else if(fx.type==='flicker'){
   const f=hash(Math.floor(t*18));
   if(f>.62){
    ctx.fillStyle=col||`rgba(4,6,12,${((f-.5)*1.45*Math.min(1,inten)).toFixed(3)})`;
    ctx.fillRect(0,0,w,h);
   }
  }else if(fx.type==='vignettePulse'){
   const beat=Math.pow(Math.max(0,Math.sin(t*5.2)),4);
   const g=ctx.createRadialGradient(w*.5,h*.48,Math.min(w,h)*(.28-.08*beat),w*.5,h*.5,Math.max(w,h)*.68);
   g.addColorStop(0,'rgba(0,0,0,0)');
   g.addColorStop(1,col?col:`rgba(${Math.round(35+beat*95)},4,12,${(.52+.32*beat)*Math.min(1,inten)})`);
   ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  }else if(fx.type==='lightning'){
   const cyc=(t*1.15)%2.8;
   if(cyc<.22){
    const k=1-cyc/.22;
    ctx.fillStyle=`rgba(225,240,255,${(.45*k*inten).toFixed(3)})`;
    ctx.fillRect(0,0,w,h);
    ctx.strokeStyle=col||'#eef6ff';ctx.lineWidth=Math.max(2.5,6*sc*k);
    ctx.shadowColor='#7ec8ff';ctx.shadowBlur=18*sc;
    let lx=cx, ly=0;
    ctx.beginPath();ctx.moveTo(lx,ly);
    for(let step=1;step<=8;step++){
     lx+=(hash(step*13+Math.floor(t*4))-.5)*85*sc;
     ly=(step/8)*h*.78;
     ctx.lineTo(lx,ly);
    }
    ctx.stroke();ctx.shadowBlur=0;
   }
  }else if(fx.type==='staticNoise'){
   const seed=Math.floor(t*24);
   const count=Math.round(140*inten);
   for(let i=0;i<count;i++){
    const nx=hash(i*17+seed)*w, ny=hash(i*23+seed)*h;
    const nw=(6+hash(i*7+seed)*48)*sc, nh=(2+hash(i*11+seed)*4)*sc;
    ctx.fillStyle=i%2?`rgba(240,245,255,${(.18+hash(i+seed)*.28).toFixed(2)})`:'rgba(10,12,18,.32)';
    ctx.fillRect(nx,ny,nw,nh);
   }
  }else if(fx.type==='bloodDrip'){
   ctx.fillStyle=col||'#8f1120';
   const drips=16;
   for(let i=0;i<drips;i++){
    const x=(i/(drips-1))*w;
    const maxLen=(60+hash(i*19)*220)*sc*inten;
    const len=Math.min(maxLen,maxLen*(.3+.7*u)+Math.sin(t*1.5+i)*8*sc);
    const rw=(12+hash(i*7)*16)*sc;
    ctx.beginPath();
    ctx.moveTo(x-rw,0);ctx.lineTo(x+rw,0);ctx.lineTo(x+rw*.55,len);
    ctx.arc(x,len,rw*.55,0,Math.PI);ctx.closePath();ctx.fill();
   }
  }else if(fx.type==='shadowHands'){
   const reach=Math.min(1,u*1.6)*inten;
   ctx.fillStyle=col||'rgba(8,6,14,.84)';
   for(const side of [-1,1]){
    for(let k=0;k<3;k++){
     const y=h*(.26+k*.24)+Math.sin(t*2.4+k+side)*14*sc;
     const bx=side<0?0:w;
     const tx=bx-side*(95+hash(k*9+side)*75)*sc*reach;
     ctx.beginPath();
     ctx.moveTo(bx,y-22*sc);
     ctx.quadraticCurveTo((bx+tx)*.5,y-10*sc,tx,y-14*sc);
     ctx.lineTo(tx-side*28*sc,y-22*sc);
     ctx.lineTo(tx-side*8*sc,y-4*sc);
     ctx.lineTo(tx-side*32*sc,y+4*sc);
     ctx.lineTo(tx-side*8*sc,y+12*sc);
     ctx.lineTo(tx-side*22*sc,y+24*sc);
     ctx.quadraticCurveTo((bx+tx)*.5,y+22*sc,bx,y+24*sc);
     ctx.closePath();ctx.fill();
    }
   }
  }else if(fx.type==='bats'){
   const count=Math.round(14*inten);
   ctx.fillStyle=col||'#120f1c';
   for(let i=0;i<count;i++){
    const ph=(hash(i*7)+t*(.32+hash(i*3)*.22))%1.25;
    const x=(1.15-ph)*w;
    const y=h*(.14+hash(i*11)*.5)+Math.sin(t*5+i)*26*sc;
    const flap=Math.sin(t*20+i*2.3)*10*sc;
    const sz=(14+hash(i*13)*12)*sc;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x-sz*.7,y-sz*.8+flap,x-sz*1.4,y+flap);
    ctx.quadraticCurveTo(x-sz*.6,y+sz*.35,x,y+sz*.25);
    ctx.quadraticCurveTo(x+sz*.6,y+sz*.35,x+sz*1.4,y+flap);
    ctx.quadraticCurveTo(x+sz*.7,y-sz*.8+flap,x,y);
    ctx.fill();
   }
  }else if(fx.type==='slash'){
   const cyc=(t*2.4)%1;
   if(cyc<.42){
    const k=1-cyc/.42;
    ctx.save();ctx.translate(cx,cy);ctx.rotate(-.58);
    const len=260*sc*inten, th=22*sc*k;
    ctx.shadowColor=col||'#7ae8ff';ctx.shadowBlur=22*sc;
    ctx.fillStyle=col||'#8cf0ff';ctx.globalAlpha=k*.9;
    ctx.beginPath();ctx.moveTo(-len,0);ctx.quadraticCurveTo(0,-th,len,0);ctx.quadraticCurveTo(0,th,-len,0);ctx.fill();
    ctx.fillStyle='#ffffff';
    ctx.beginPath();ctx.moveTo(-len*.85,0);ctx.quadraticCurveTo(0,-th*.42,len*.85,0);ctx.quadraticCurveTo(0,th*.42,-len*.85,0);ctx.fill();
    ctx.restore();
   }
  }else if(fx.type==='laser'){
   const dir=fx.direction==='left'?Math.PI:Number.isFinite(+fx.direction)?(+fx.direction)*Math.PI/180:0;
   const len=Math.hypot(w,h), x2=cx+Math.cos(dir)*len, y2=cy+Math.sin(dir)*len;
   const pulse=.85+.15*Math.sin(t*36);
   ctx.lineCap='round';
   ctx.strokeStyle=col||'rgba(255,48,80,.72)';ctx.lineWidth=22*sc*inten*pulse;
   ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(x2,y2);ctx.stroke();
   ctx.strokeStyle='#ffffff';ctx.lineWidth=6*sc*inten*pulse;
   ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(x2,y2);ctx.stroke();
  }else if(fx.type==='embers'){
   const count=Math.round(38*inten);
   for(let i=0;i<count;i++){
    const spd=.2+hash(i*7)*.32;
    const ph=(hash(i*13)+t*spd)%1.1;
    const y=h*(1.05-ph);
    const x=((hash(i*5)+t*.12+.04*Math.sin(t*3.6+i))%1+1)%1*w;
    const r=(2.5+hash(i*11)*4.5)*sc;
    ctx.fillStyle=col||(i%2?'#ff9830':'#ffe46b');
    ctx.globalAlpha=(1-ph*.8)*.92;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
   }
  }else if(fx.type==='lensFlare'){
   const g=ctx.createRadialGradient(cx,cy,4*sc,cx,cy,180*sc*inten);
   g.addColorStop(0,'rgba(255,255,255,.92)');
   g.addColorStop(.25,col||'rgba(90,210,255,.45)');
   g.addColorStop(1,'rgba(90,210,255,0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,180*sc*inten,0,Math.PI*2);ctx.fill();
   const barG=ctx.createLinearGradient(0,cy,w,cy);
   barG.addColorStop(0,'rgba(90,210,255,0)');
   barG.addColorStop(.5,col||'rgba(155,235,255,.78)');
   barG.addColorStop(1,'rgba(90,210,255,0)');
   ctx.fillStyle=barG;ctx.fillRect(0,cy-6*sc*inten,w,12*sc*inten);
  }else if(fx.type==='sniperScope'){
   const r=Math.min(w,h)*.38*Math.max(.5,Math.min(1.2,inten));
   ctx.fillStyle='rgba(4,8,14,.84)';
   ctx.beginPath();ctx.rect(0,0,w,h);ctx.arc(cx,cy,r,0,Math.PI*2,true);ctx.fill();
   ctx.strokeStyle=col||'rgba(255,70,70,.85)';ctx.lineWidth=Math.max(1.5,2.5*sc);
   ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);
   ctx.moveTo(cx-r,cy);ctx.lineTo(cx+r,cy);ctx.moveTo(cx,cy-r);ctx.lineTo(cx,cy+r);ctx.stroke();
   ctx.fillStyle='#ff3b48';ctx.beginPath();ctx.arc(cx,cy,4*sc,0,Math.PI*2);ctx.fill();
  }else if(fx.type==='bulletTime'){
   for(let k=0;k<4;k++){
    const ph=(t*1.6+k*.25)%1;
    const rx=(30+ph*220)*sc*inten, ry=rx*.65;
    ctx.strokeStyle=col||'rgba(210,240,255,.55)';
    ctx.lineWidth=Math.max(1.5,(6*(1-ph))*sc);
    ctx.globalAlpha=1-ph;
    ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);ctx.stroke();
   }
  }else if(fx.type==='smokeBomb'){
   const expand=Math.min(1,u*1.8);
   for(let i=0;i<16;i++){
    const ang=hash(i*7)*Math.PI*2;
    const dist=expand*(40+hash(i*11)*170)*sc*inten;
    const x=cx+Math.cos(ang)*dist, y=cy+Math.sin(ang)*dist*.72;
    const r=(55+expand*95+hash(i*5)*40)*sc*inten;
    const g=ctx.createRadialGradient(x,y,r*.12,x,y,r);
    g.addColorStop(0,col||'rgba(198,208,218,.78)');
    g.addColorStop(1,'rgba(155,168,180,0)');
    ctx.globalAlpha=(1-u*.35)*.85;
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
   }
  }else if(fx.type==='rosePetals'){
   const pal=[col||'#d92644','#ff5277','#b81834','#ff85a1'];
   const count=Math.round(30*inten);
   for(let i=0;i<count;i++){
    const spd=.13+hash(i*7)*.15;
    const y=((hash(i*11+2)+t*spd)%1.15)*h-h*.08;
    const x=((hash(i*5+3)+.06*Math.sin(t*1.8+i))%1+1)%1*w;
    const rx=(9+hash(i*13)*7)*sc, ry=rx*.65;
    ctx.save();ctx.translate(x,y);ctx.rotate(t*1.9+i*1.4);
    ctx.fillStyle=pal[i%pal.length];ctx.globalAlpha=.88;
    ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.fill();
    ctx.restore();
   }
  }else if(fx.type==='bokeh'){
   const pal=[col||'rgba(255,215,135,.32)','rgba(255,165,190,.28)','rgba(255,245,210,.26)','rgba(170,220,255,.24)'];
   const count=Math.round(22*inten);
   for(let i=0;i<count;i++){
    const x=((hash(i*7+1)+.02*Math.sin(t*.7+i))%1+1)%1*w;
    const y=((hash(i*11+3)-t*(.03+hash(i*3)*.03))%1+1)%1*h;
    const r=(24+hash(i*17)*52)*sc;
    ctx.fillStyle=pal[i%pal.length];
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
   }
  }else if(fx.type==='sunbeams'){
   ctx.save();ctx.globalAlpha=.22*Math.min(1.5,inten);
   for(let i=0;i<5;i++){
    const bx=w*(.1+i*.22)+Math.sin(t*.5+i)*24*sc;
    const bw=(70+hash(i*7)*60)*sc;
    const g=ctx.createLinearGradient(bx,0,bx+w*.22,h);
    g.addColorStop(0,col||'rgba(255,238,185,.85)');
    g.addColorStop(1,'rgba(255,238,185,0)');
    ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(bx,0);ctx.lineTo(bx+bw,0);ctx.lineTo(bx+bw+w*.26,h);ctx.lineTo(bx+w*.18,h);ctx.closePath();ctx.fill();
   }
   ctx.restore();
  }else if(fx.type==='rainDrops'){
   const count=Math.round(26*inten);
   for(let i=0;i<count;i++){
    const x=hash(i*7+2)*w;
    const y=((hash(i*11+5)+t*(.06+hash(i*3)*.08))%1.1)*h-h*.05;
    const r=(4+hash(i*13)*8)*sc;
    ctx.fillStyle='rgba(215,238,255,.28)';ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=1.5*sc;
    ctx.beginPath();ctx.ellipse(x,y,r*.8,r*1.25,0,0,Math.PI*2);ctx.fill();ctx.stroke();
   }
  }else if(fx.type==='flashbackGlow'){
   const g=ctx.createRadialGradient(w*.5,h*.48,Math.min(w,h)*.24,w*.5,h*.5,Math.max(w,h)*.66);
   g.addColorStop(0,'rgba(255,248,232,0)');
   g.addColorStop(1,col||`rgba(255,242,214,${(.58*Math.min(1.4,inten)).toFixed(3)})`);
   ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  }else if(fx.type==='spotlight'){
   const r=Math.min(w,h)*.32*sc/s*inten;
   const g=ctx.createRadialGradient(cx,cy,r*.28,cx,cy,r*1.65);
   g.addColorStop(0,'rgba(255,248,225,.08)');
   g.addColorStop(.55,'rgba(6,10,18,.48)');
   g.addColorStop(1,'rgba(4,6,12,.88)');
   ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  }
  ctx.restore();
 }
}

// Reusable scratch buffers for real canvas blur / motion-blur / radial-blur without allocations per frame.
let blurCanvas=null, blurCtx=null, blurCanvas2=null, blurCtx2=null;
function ensureBlurBuf(w,h){
 if(!blurCanvas){blurCanvas=document.createElement('canvas');blurCtx=blurCanvas.getContext('2d');}
 if(blurCanvas.width!==w||blurCanvas.height!==h){blurCanvas.width=w;blurCanvas.height=h;}
 return blurCanvas;
}
function ensureBlurBuf2(w,h){
 if(!blurCanvas2){blurCanvas2=document.createElement('canvas');blurCtx2=blurCanvas2.getContext('2d');}
 if(blurCanvas2.width!==w||blurCanvas2.height!==h){blurCanvas2.width=w;blurCanvas2.height=h;}
 return blurCanvas2;
}

// Real post-process blur & speed blur (soft, motion, radial, depth).
export function applyBlur(ctx,w,h,amount,mode){
 if(!amount||amount<=.01||!mode||mode==='none')return;
 const s=Math.min(w,h)/1080;
 const buf=ensureBlurBuf(w,h);
 blurCtx.clearRect(0,0,w,h);
 blurCtx.drawImage(ctx.canvas,0,0);
 ctx.save();
 if(mode==='soft'){
  ctx.filter=`blur(${(amount*10*s).toFixed(1)}px)`;
  ctx.drawImage(buf,0,0);
  ctx.filter='none';
 }else if(mode==='motion'){
  const taps=4, maxShift=amount*15*s;
  ctx.globalAlpha=.13;
  for(let k=1;k<=taps;k++){
   const off=(k/taps)*maxShift;
   ctx.drawImage(buf,-off,0);
   ctx.drawImage(buf,off,0);
  }
 }else if(mode==='radial'){
  const taps=4;
  ctx.globalAlpha=.12;
  for(let k=1;k<=taps;k++){
   const sc=1+(k/taps)*amount*.045;
   ctx.save();
   ctx.translate(w/2,h/2);ctx.scale(sc,sc);ctx.translate(-w/2,-h/2);
   ctx.drawImage(buf,0,0);
   ctx.restore();
  }
 }else if(mode==='depth'){
  // Blur the copy onto a reused temp layer and composite only outer edges (selective focus).
  const b2=ensureBlurBuf2(w,h);
  const g2=blurCtx2;
  g2.clearRect(0,0,w,h);
  g2.globalCompositeOperation='source-over';
  g2.filter=`blur(${(amount*11*s).toFixed(1)}px)`;
  g2.drawImage(buf,0,0);
  g2.filter='none';
  g2.globalCompositeOperation='destination-out';
  const mask=g2.createRadialGradient(w*.5,h*.46,Math.min(w,h)*.18,w*.5,h*.48,Math.max(w,h)*.62);
  mask.addColorStop(0,'rgba(0,0,0,1)');
  mask.addColorStop(1,'rgba(0,0,0,0)');
  g2.fillStyle=mask;g2.fillRect(0,0,w,h);
  g2.globalCompositeOperation='source-over';
  ctx.drawImage(b2,0,0);
 }
 ctx.restore();
}

// Cinematic scene transitions (fade, flash, whipLeft, whipRight, wipeLeft, wipeRight, iris, glitchCut).
export function applyTransition(ctx,w,h,t,cue,fadeOpacity){
 const tr=cue?.transition||'cut';
 if(tr==='cut'){
  if(fadeOpacity<1){
   ctx.fillStyle='rgba(6,12,20,'+(1-fadeOpacity)+')';
   ctx.fillRect(0,0,w,h);
  }
  return;
 }
 const dur=cue?Math.min(cue.transitionDur||.35,(cue.end-cue.start)*.45):0;
 if(dur<=0)return;
 const into=Math.max(0,Math.min(1,(t-cue.start)/dur));
 const out=Math.max(0,Math.min(1,(cue.end-t)/dur));
 const edge=Math.min(into,out); // 0 at scene boundary, 1 in middle of scene
 if(edge>=1)return;
 const amt=1-edge; // 1 at boundary, 0 inside scene
 const smoothAmt=amt*amt*(3-2*amt);
 ctx.save();
 if(tr==='fade'){
  ctx.fillStyle=`rgba(6,12,20,${smoothAmt.toFixed(3)})`;
  ctx.fillRect(0,0,w,h);
 }else if(tr==='flash'){
  ctx.fillStyle=`rgba(255,252,240,${smoothAmt.toFixed(3)})`;
  ctx.fillRect(0,0,w,h);
 }else if(tr==='whipLeft'||tr==='whipRight'){
  const dir=tr==='whipLeft'?-1:1;
  const buf=ensureBlurBuf(w,h);
  blurCtx.clearRect(0,0,w,h);blurCtx.drawImage(ctx.canvas,0,0);
  const shift=dir*smoothAmt*w*.45;
  ctx.fillStyle='#080e16';ctx.fillRect(0,0,w,h);
  ctx.globalAlpha=.32;
  for(let k=-2;k<=2;k++)ctx.drawImage(buf,shift+k*smoothAmt*38,0);
  ctx.globalAlpha=1;
 }else if(tr==='wipeLeft'||tr==='wipeRight'){
  const cutW=w*smoothAmt;
  ctx.fillStyle='#060c14';
  if(tr==='wipeLeft')ctx.fillRect(w-cutW,0,cutW,h);
  else ctx.fillRect(0,0,cutW,h);
 }else if(tr==='iris'){
  const maxR=Math.hypot(w,h)*.55;
  const r=Math.max(0,maxR*(1-smoothAmt));
  ctx.fillStyle='#060c14';
  ctx.beginPath();ctx.rect(0,0,w,h);ctx.arc(w/2,h/2,r,0,Math.PI*2,true);ctx.fill();
 }else if(tr==='starWipe'){
  const maxR=Math.hypot(w,h)*.72;
  const r=Math.max(0,maxR*(1-smoothAmt));
  ctx.fillStyle='#241d42';
  ctx.beginPath();
  ctx.rect(0,0,w,h);
  for(let i=0;i<10;i++){
   const rad=i%2===0?r:r*.46;
   const a=-Math.PI/2-i*Math.PI/5+smoothAmt*.6;
   const x=w/2+Math.cos(a)*rad, y=h/2+Math.sin(a)*rad;
   if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.closePath();ctx.fill('evenodd');
 }else if(tr==='circlePop'){
  const maxR=Math.hypot(w,h)*.6;
  const r=Math.max(0,maxR*(1-smoothAmt));
  ctx.fillStyle='#ff94b8';
  ctx.beginPath();ctx.rect(0,0,w,h);ctx.arc(w/2,h/2,r,0,Math.PI*2,true);ctx.fill();
  ctx.strokeStyle='#ffe45e';ctx.lineWidth=Math.max(6,16*Math.min(w,h)/1080);
  ctx.beginPath();ctx.arc(w/2,h/2,r,0,Math.PI*2);ctx.stroke();
 }else if(tr==='bloodWipe'){
  ctx.fillStyle='#5c0a14';
  const dropY=h*smoothAmt;
  ctx.fillRect(0,0,w,dropY);
  for(let i=0;i<14;i++){
   const x=(i/13)*w, extra=(24+hash(i*11)*90)*smoothAmt;
   ctx.beginPath();ctx.arc(x,dropY+extra*.4,w/18,0,Math.PI*2);ctx.fill();
  }
 }else if(tr==='staticCut'){
  ctx.fillStyle=`rgba(10,12,16,${(.4+.55*smoothAmt).toFixed(3)})`;
  ctx.fillRect(0,0,w,h);
  const seed=Math.floor(t*30);
  for(let i=0;i<90;i++){
   const ny=hash(i*17+seed)*h, nh=3+hash(i*7+seed)*14;
   ctx.fillStyle=i%2?`rgba(230,240,255,${(.45*smoothAmt).toFixed(2)})`:'rgba(0,0,0,.6)';
   ctx.fillRect(0,ny,w,nh);
  }
 }else if(tr==='slashCut'){
  ctx.fillStyle=`rgba(8,14,24,${(smoothAmt*.88).toFixed(3)})`;
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#8cf0ff';ctx.lineWidth=Math.max(4,26*(1-smoothAmt*.6)*Math.min(w,h)/1080);
  ctx.beginPath();ctx.moveTo(0,h*(1-smoothAmt*.3));ctx.lineTo(w,h*(smoothAmt*.3));ctx.stroke();
  ctx.strokeStyle='#ffffff';ctx.lineWidth=Math.max(2,8*Math.min(w,h)/1080);
  ctx.beginPath();ctx.moveTo(0,h*(1-smoothAmt*.3));ctx.lineTo(w,h*(smoothAmt*.3));ctx.stroke();
 }else if(tr==='shatter'){
  ctx.fillStyle=`rgba(255,246,210,${(smoothAmt*.92).toFixed(3)})`;
  ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='rgba(255,150,45,.8)';ctx.lineWidth=Math.max(2,6*Math.min(w,h)/1080);
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6;
   ctx.beginPath();ctx.moveTo(w/2,h/2);ctx.lineTo(w/2+Math.cos(a)*w,h/2+Math.sin(a)*h);ctx.stroke();
  }
 }else if(tr==='dissolve'){
  ctx.fillStyle=`rgba(255,246,232,${(smoothAmt*.96).toFixed(3)})`;
  ctx.fillRect(0,0,w,h);
 }else if(tr==='curtain'){
  const cw=w*.5*smoothAmt;
  ctx.fillStyle='#4a101e';
  ctx.fillRect(0,0,cw,h);ctx.fillRect(w-cw,0,cw,h);
  ctx.fillStyle='#d9a84e';
  ctx.fillRect(cw-6,0,6,h);ctx.fillRect(w-cw,0,6,h);
 }else if(tr==='glitchCut'){
  for(let i=0;i<14;i++){
   const gy=hash(i+Math.floor(t*24))*h;
   const gh=(12+hash(i*5)*48)*smoothAmt;
   ctx.fillStyle=i%3===0?'rgba(0,255,230,.55)':i%3===1?'rgba(255,40,120,.5)':'rgba(6,12,20,.75)';
   ctx.fillRect(0,gy,w,gh);
  }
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
