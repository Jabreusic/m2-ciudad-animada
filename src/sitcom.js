import {screenSafeRect} from './screen-graphics.js';
export const screenTypes=['chat','notification','call','post','tv','videoCall'];
const clean=(v,n=180)=>typeof v==='string'?v.trim().slice(0,n):'';
export function screenSpec(raw){
 if(!screenTypes.includes(raw?.type))return null;
 const common={type:raw.type,title:clean(raw.title,46),text:clean(raw.text),status:clean(raw.status,42),
  thread:clean(raw.thread,60),viewer:clean(raw.viewer,46),
  messages:(Array.isArray(raw.messages)?raw.messages:[]).filter(m=>clean(m?.text)).slice(-60).map(m=>({
   from:clean(m.from,46),text:clean(m.text),at:Number.isFinite(+m.at)?Math.max(0,+m.at):0
  })).sort((a,b)=>a.at-b.at)};
 if(raw.type!=='videoCall')return common;
 const participants=(Array.isArray(raw.participants)?raw.participants:[]).slice(0,2).map(p=>{
  const o=typeof p==='string'||typeof p==='number'?{actor:p}:p||{};
  return {actor:Number.isInteger(o.actor)?o.actor:clean(o.actor,60),name:clean(o.name,46),camera:o.camera!==false,muted:o.muted===true,background:clean(o.background,20)};
 });
 return {...common,participants,state:['ringing','connected','ended'].includes(raw.state)?raw.state:'connected',active:Number.isInteger(raw.active)?raw.active:clean(raw.active,60)};
}
export function screenAt(project,q,t){
 const s=q?.screen;if(!s)return null;
 const rows=[];
 for(const prev of project.captions){
  const p=prev.screen;
  const current=prev===q||prev.id===q.id&&prev.start===q.start;
  if(p&&(current||s.thread&&s.thread===p.thread)){
   for(const m of p.messages)if(m.at<=prev.end-prev.start&&prev.start+m.at<=t)rows.push(m);
  }
  if(current)break;
 }
 const frame={...s,text:s.text||rows.at(-1)?.text||'',messages:rows,elapsed:t-q.start};
 if(s.type!=='videoCall')return frame;
 const chars=project.characters??[];
 const actorIndex=a=>Number.isInteger(a)?(a>=0&&a<chars.length?a:-1):a?chars.findIndex(c=>c.id===a||c.name===a):-1;
 const participants=s.participants.map((p,i)=>{
  const index=actorIndex(p.actor);
  return {...p,index,name:p.name||chars[index]?.name||(typeof p.actor==='string'&&p.actor)||('Participante '+(i+1))};
 });
 const current=project.captions.findIndex(p=>p===q||p.id===q.id&&p.start===q.start);
 let connectedStart=q.start,walk=q;
 if(s.thread&&s.state!=='ringing'){
  for(let i=current-1;i>=0;i--){
   const prev=project.captions[i],ps=prev.screen;
   if(!ps||ps.type!=='videoCall'||ps.thread!==s.thread||ps.state!=='connected'||Math.abs(walk.start-prev.end)>.08)break;
   connectedStart=prev.start;walk=prev;
  }
 }
 const explicit=actorIndex(s.active);
 const viewer=actorIndex(s.viewer);
 return {...frame,participants,viewerIndex:viewer,explicitActiveIndex:explicit,activeIndex:explicit>=0?explicit:q.speaker,
  callElapsed:s.state==='ringing'?0:Math.max(0,(s.state==='ended'?q.start:t)-connectedStart)};
}

// Reserve the actual subtitle bounds before compositing story screens.
export function narrativeScreenLayout(w,h,type,subtitle=null,letterbox=0,headers=[]){
 const safe=screenSafeRect(w,h,'auto',letterbox),notice=type==='notification',tv=type==='tv';
 const W=tv?860:480,H=tv?454:notice?150:690;
 const gap=14*Math.min(w,h)/1080,frame=tv?0:9;
 const bottom=Math.min(safe.bottom,subtitle?subtitle.top-gap:safe.bottom);
 const available=Math.max(1,bottom-safe.top);
 const scale=Math.min(safe.width/(W+2*frame),available/(H+2*frame),h*(notice?.23:.86)/H);
 const portrait=w<h,top=safe.top+frame*scale,last=bottom-(H+frame)*scale;
 let x=notice&&!portrait?safe.left+frame*scale:(safe.left+safe.right-W*scale)/2;
 let y=notice?top:safe.top+(available-H*scale)/2;
 if(notice&&headers?.length){
  const intersects=(xx,yy)=>headers.some(b=>xx-frame*scale<b.right+gap&&xx+(W+frame)*scale>b.left-gap&&yy-frame*scale<b.bottom+gap&&yy+(H+frame)*scale>b.top-gap);
  const right=safe.right-(W+frame)*scale;
  if(intersects(x,y)&&!portrait&&!intersects(right,y))x=right;else if(intersects(x,y))y=Math.max(y,...headers.map(b=>b.bottom+gap+frame*scale));
 }
 y=Math.max(top,Math.min(last,y));
 return {W,H,x,y,scale,bounds:{left:x-frame*scale,top:y-frame*scale,right:x+(W+frame)*scale,bottom:y+(H+frame)*scale}};
}
export function drawScreen(g,s,context={}){
 if(!s)return null;
 if(s.type==='videoCall')return drawVideoCall(g,s,context);
 const {width:w,height:h}=g.canvas;
 const notice=s.type==='notification',tv=s.type==='tv';
 const {W,H,x,y,scale,bounds}=narrativeScreenLayout(w,h,s.type,context.subtitleBounds,context.letterbox,context.headerBounds);
 g.save();
 if(!notice&&!tv){g.fillStyle='#07131fe0';g.fillRect(0,0,w,h)}
 g.translate(x,y);g.scale(scale,scale);
 function rect(x,y,w,h,r,color){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=color;g.fill()}
 function font(size,bold=true){g.font=(bold?'700 ':'400 ')+size+'px Montserrat,Arial'}
 function label(str,x,y,size,color,max=W-60,align='left',bold=true){
  font(size,bold);g.fillStyle=color;g.textBaseline='middle';g.textAlign=align;g.fillText(str,x,y,max);
 }
 function wrap(text,width,size){
  font(size,false);const lines=[];let line='';
  for(const ch of text){
   if(ch==='\n'||g.measureText(line+ch).width>width){
    const cut=ch==='\n'?line.length:line.lastIndexOf(' ');
    lines.push(cut>0?line.slice(0,cut):line);line=cut>0?line.slice(cut+1):'';
   }
   if(ch!=='\n')line+=ch;
  }
  if(line)lines.push(line);return lines;
 }
 const ink='#102337',blue='#14576a',mint='#89f3cb',white='#ffffff';
 if(!tv){rect(-9,-9,W+18,H+18,34,'#09121e');rect(0,0,W,H,26,notice?'#fffefa':'#ebf1f4')}
 if(notice){
  rect(19,20,40,40,13,blue);label('✉',39,41,24,white,32,'center');
  label(s.title,75,40,23,ink,296);label('Ahora',449,40,16,blue,70,'right');
  const rows=wrap(s.text,423,20);
  rows.slice(0,3).forEach((v,i)=>label(v+(i===2&&rows.length>3?'…':''),25,78+i*25,20,ink,428,'left',false));
 }else if(tv){
  g.save();g.beginPath();g.roundRect(0,0,W,H,23);g.clip();
  g.drawImage(g.canvas,0,0,w,h,0,0,W,H);g.restore();g.strokeStyle=ink;g.lineWidth=12;g.stroke();
  g.beginPath();g.rect(-w/scale,-h/scale,3*w/scale,3*h/scale);g.roundRect(0,0,W,H,23);g.fillStyle='#0a1322';g.fill('evenodd');
  rect(28,28,160,46,6,'#be303c');label(s.status||'EN VIVO',108,52,23,white,142,'center');
  rect(28,260,804,165,10,'#0e2542');label(s.title,52,295,27,mint,750);
  wrap(s.text,752,28).slice(0,3).forEach((v,i)=>label(v,52,339+i*34,28,white,752,'left',false));
 }else{
  rect(0,0,W,111,25,blue);rect(0,69,W,45,0,blue);
  rect(23,26,61,61,31,mint);label(s.title.charAt(0).toUpperCase(),54,57,28,blue,50,'center');
  label(s.title,103,42,27,white,347);
  label(s.status||({chat:'En línea',post:'Publicación',call:'Llamada entrante'})[s.type],103,77,18,mint,340,'left',false);
  if(s.type==='chat'){
   let y=603;
   const rows=s.messages.length?s.messages:[{text:s.text,from:''}];
   for(const m of rows.slice().reverse()){
    const mine=!!s.viewer&&m.from===s.viewer;
    const lines=wrap(m.text,345,24).slice(0,12),height=64+lines.length*31;
    y-=height;if(y<125)break;
    const x=mine?76:18;
    rect(x,y,386,height,19,mine?'#a1f1d2':white);
    label(m.from,x+18,y+23,17,blue,309);
    lines.forEach((v,i)=>label(v,x+18,y+57+i*31,24,ink,349,'left',false));
    if(mine)label('✓✓',x+364,y+height-15,16,blue,50,'right');
    y-=12;
   }
   rect(14,623,452,52,26,white);label('Mensaje',39,649,20,'#64768b',300,'left',false);
   rect(410,627,44,44,22,blue);label('➤',433,650,20,white,31,'center');
  }else if(s.type==='call'){
   const r=89+7*Math.sin(s.elapsed*6);
   rect(240-r,281-r,2*r,2*r,r,'#a3eed7');label('☎',240,281,80,blue,130,'center');
   label(s.text||s.title,240,423,31,ink,410,'center');
   for(const i of [0,1]){rect(50+205*i,544,175,62,31,i?'#157957':'#bd3249');label(i?'Aceptar':'Rechazar',137+205*i,576,21,white,150,'center')}
  }else{
   rect(18,135,444,440,18,white);
   wrap(s.text,390,29).forEach((v,i)=>label(v,43,180+38*i,29,ink,390,'left',false));
   label('♥   Me gusta      ·      Compartir',37,624,21,blue,414);
  }
 }
 g.restore();return bounds;
}

// A narrative screen (never a real call): deterministic 9:16 / 16:9 layout.
// Keep the control row and participants above the engine's subtitle card.
export function videoCallLayout(w,h,subtitleLines=0){
 const portrait=w<h,W=portrait?480:820,H=portrait?690:452;
 const unit=Math.min(w,h)/1080;
 const baseline=(portrait?196:126)*unit;
 const textRow=(portrait?47:49)*unit*1.24;
 const reserve=Math.max(h*(portrait?.245:.22),subtitleLines>0?baseline+subtitleLines*textRow+62*unit:0);
 const top=h*(portrait?.035:.025),available=Math.max(1,h-top-reserve);
 const scale=Math.max(.01,Math.min(w*.92/W,available/H));
 return {W,H,x:(w-W*scale)/2,y:top+(available-H*scale)*.45,scale,portrait,reserve};
}
function subtitleLineCount(g,w,h,context){
 const active=context.sceneState?.activeText??context.sceneState?.cue?.text??'';
 if(!active)return 0;
 if(context.sceneState?.cue?.textStyle==='card'||context.sceneState?.cue?.textStyle==='bubble')return 0;
 const portrait=w<h,s=Math.min(w,h)/1080,limit=w*(portrait?.86:.74)-50*s,font=Math.round((portrait?47:49)*s);
 g.save();g.font='700 '+font+'px Montserrat,Arial';
 const name=context.characters?.[context.activeSpeaker]?.name;
 let lines=1,line='';
 for(const word of ((name?name.toUpperCase()+': ':'')+active).split(/\s+/)){
  const next=line?line+' '+word:word;
  if(line&&g.measureText(next).width>limit){lines++;line=word;}else line=next;
 }
 g.restore();return lines;
}
const callClock=t=>{const sec=Math.max(0,Math.floor(Number(t)||0));return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')};
function callInitials(name){return name.trim().split(/\s+/).slice(0,2).map(s=>s.charAt(0).toUpperCase()).join('')||'?';}
function drawVideoCall(g,s,context){
 const {width:w,height:h}=g.canvas;
 const L=videoCallLayout(w,h,subtitleLineCount(g,w,h,context)),{W,H,portrait}=L;
 const people=s.participants?.length?s.participants:[];
 const viewerIndex=s.viewerIndex??-1;
 let mine=people.findIndex(p=>p.index>=0&&p.index===viewerIndex);
 if(mine<0)mine=people.findIndex(p=>p.actor===s.viewer||p.name===s.viewer);
 if(mine<0)mine=0;
 const local=people[mine]??{name:s.viewer||'Tú',camera:false,index:-1};
 const remote=people[1-mine]??{name:s.title||'Participante',camera:false,index:-1};
 const activeIndex=s.explicitActiveIndex>=0?s.explicitActiveIndex:Number.isInteger(context.activeSpeaker)?context.activeSpeaker:s.activeIndex;
 const isActive=p=>s.state==='connected'&&!p.muted&&p.index>=0&&p.index===activeIndex;
 const ink='#101923',white='#f3f7f9',soft='#b8cad9',green='#74e0b5';
 g.save();g.fillStyle='#08131ddd';g.fillRect(0,0,w,h);g.translate(L.x,L.y);g.scale(L.scale,L.scale);
 function panel(x,y,ww,hh,r,col){g.beginPath();g.roundRect(x,y,ww,hh,r);g.fillStyle=col;g.fill();}
 function txt(value,x,y,px,col=white,max=W-24,align='left',bold=true){g.font=(bold?'700 ':'400 ')+px+'px Montserrat,Arial';g.fillStyle=col;g.textAlign=align;g.textBaseline='middle';g.fillText(String(value||''),x,y,max);}
 function circle(x,y,r,col){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=col;g.fill();}
 function strokeIcon(type,x,y,size,col,off=false){
  g.save();g.translate(x,y);g.scale(size/32,size/32);g.strokeStyle=col;g.fillStyle=col;g.lineWidth=2.7;g.lineJoin='round';g.lineCap='round';
  g.beginPath();
  if(type==='camera'){g.roundRect(-12,-8,17,16,3);g.moveTo(5,-4);g.lineTo(12,-8);g.lineTo(12,8);g.lineTo(5,4);}
  if(type==='mic'){g.roundRect(-4,-12,8,17,4);g.moveTo(-9,-3);g.arc(0,-3,9,Math.PI,0,true);g.moveTo(0,6);g.lineTo(0,12);g.moveTo(-6,12);g.lineTo(6,12);}
  if(type==='hang'){g.moveTo(-14,4);g.quadraticCurveTo(0,-8,14,4);g.lineTo(11,10);g.lineTo(5,7);g.lineTo(5,2);g.quadraticCurveTo(0,0,-5,2);g.lineTo(-5,7);g.lineTo(-11,10);g.closePath();g.fill();}
  else g.stroke();
  if(off){g.strokeStyle=col;g.beginPath();g.moveTo(-15,15);g.lineTo(15,-15);g.stroke();}
  g.restore();
 }
 function background(p,x,y,ww,hh){
  const palette={room:['#273a43','#536e6c','#394c51'],office:['#263d52','#536d83','#385165'],street:['#324853','#8b8f77','#48595c'],neutral:['#253647','#53657a','#3a4b5e']}[p.background]??['#35465b','#617883','#405665'];
  const grad=g.createLinearGradient(x,y,x+ww,y+hh);grad.addColorStop(0,palette[1]);grad.addColorStop(1,palette[0]);g.fillStyle=grad;g.fillRect(x,y,ww,hh);
  g.fillStyle=palette[2];g.fillRect(x,y+hh*.72,ww,hh*.28);
  g.fillStyle='#ffffff12';g.fillRect(x+ww*.07,y+hh*.10,ww*.34,hh*.48);g.fillStyle='#00000012';g.fillRect(x+ww*.78,y,ww*.16,hh*.72);
 }
 function tile(p,x,y,ww,hh,pip=false){
  const radius=pip?15:22,active=isActive(p),name=p.name??'Participante',on=p.camera!==false&&s.state!=='ended'&&(s.state!=='ringing'||p===local);
  g.save();g.beginPath();g.roundRect(x,y,ww,hh,radius);g.clip();
  background(p,x,y,ww,hh);
  let rendered=false;
  if(on&&context.renderPortrait)rendered=context.renderPortrait(g,p,{x,y,w:ww,h:hh},{active,context,elapsed:s.callElapsed})===true;
  if(!rendered){
   g.fillStyle='#10192385';g.fillRect(x,y,ww,hh);
   const rr=Math.min(ww,hh)*(pip?.27:.17);
   circle(x+ww*.5,y+hh*.40,rr,'#687d91');txt(callInitials(name),x+ww/2,y+hh*.40,rr*.92,white,rr*1.65,'center');
   if(!pip)txt(!on?(s.state==='ringing'?'Esperando respuesta':s.state==='ended'?'Llamada finalizada':'Cámara desactivada'):'Sin vídeo',x+ww/2,y+hh*.58,19,soft,ww-28,'center',false);
  }
  const grad=g.createLinearGradient(x,y+hh*.68,x,y+hh);grad.addColorStop(0,'#0a142000');grad.addColorStop(1,'#0a1420dd');g.fillStyle=grad;g.fillRect(x,y+hh*.56,ww,hh*.44);
  txt(p===local?name+' · Tú':name,x+(pip?9:15),y+hh-(pip?19:30),pip?14:22,white,ww-(pip?25:44));
  if(p.muted)strokeIcon('mic',x+ww-(pip?14:24),y+(pip?16:25),pip?18:24,soft,true);
  g.restore();
  g.strokeStyle=active?green:'#ffffff40';g.lineWidth=active?3.6:1.2;g.beginPath();g.roundRect(x,y,ww,hh,radius);g.stroke();
  if(active&&!pip){panel(x+14,y+14,112,30,15,'#14372c');circle(x+30,y+29,4.5,green);txt('Hablando',x+43,y+29,15,green,75,'left');}else if(active){panel(x+8,y+8,70,20,10,'#14372c');circle(x+18,y+18,3,green);txt('Hablando',x+25,y+18,10,green,48,'left');}
 }
 // Outer phone/monitor, not a stock photo or real conferencing session.
 panel(-7,-7,W+14,H+14,portrait?36:25,'#070d15');panel(0,0,W,H,portrait?30:20,ink);
 circle(31,31,5.5,s.state==='connected'?green:s.state==='ringing'?'#ffd989':'#adb9c6');
 txt('VIDEOLLAMADA',45,31,17,white,W-150);
 txt(s.state==='connected'?callClock(s.callElapsed):s.state==='ringing'?'LLAMANDO':('FIN · '+callClock(s.callElapsed)),W-25,31,19,s.state==='connected'?green:soft,190,'right');
 if(portrait){
  tile(remote,16,62,W-32,H-188);
  tile(local,W-164,H-307,134,166,true);
 }else{
  const paneW=(W-44)/2,paneH=H-174;
  tile(remote,16,62,paneW,paneH);
  tile(local,28+paneW,62,paneW,paneH);
 }
 const y=H-66;
 const controls=[['mic',local.muted,'Micrófono'],['camera',local.camera===false,'Cámara'],['hang',false,s.state==='ringing'?'Cancelar':'Colgar']];
 controls.forEach(([icon,off,label],i)=>{
  const x=W/2+(i-1)*102;
  circle(x,y-10,29,icon==='hang'?'#db454d':off?'#465462':'#273a4b');
  strokeIcon(icon,x,y-10,32,white,off);
  txt(label,x,y+31,13,soft,98,'center',false);
 });
 g.restore();
}
