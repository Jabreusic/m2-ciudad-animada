export const screenTypes=['chat','notification','call','post','tv'];
const clean=(v,n=180)=>typeof v==='string'?v.trim().slice(0,n):'';
export function screenSpec(raw){
 if(!screenTypes.includes(raw?.type))return null;
 return {type:raw.type,title:clean(raw.title,46),text:clean(raw.text),status:clean(raw.status,42),
  thread:clean(raw.thread,60),viewer:clean(raw.viewer,46),
  messages:(Array.isArray(raw.messages)?raw.messages:[]).filter(m=>clean(m?.text)).slice(-60).map(m=>({
   from:clean(m.from,46),text:clean(m.text),at:Number.isFinite(+m.at)?Math.max(0,+m.at):0
  })).sort((a,b)=>a.at-b.at)};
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
 return {...s,text:s.text||rows.at(-1)?.text||'',messages:rows,elapsed:t-q.start};
}

export function drawScreen(g,s){
 if(!s)return;
 const {width:w,height:h}=g.canvas;
 const notice=s.type==='notification',tv=s.type==='tv';
 const W=tv?860:480,H=tv?454:notice?150:690;
 const scale=Math.min(w*.92/W,h*(notice?.23:.86)/H);
 g.save();
 if(!notice&&!tv){g.fillStyle='#07131fe0';g.fillRect(0,0,w,h)}
 g.translate((w-W*scale)/2,notice?(w>h?h*.73:h*.055):(h-H*scale)/2);g.scale(scale,scale);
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
 g.restore();
}
