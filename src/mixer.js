import {fabrics} from './urban.js';
import {decals,prepareArt,validateArt} from './art.js';
import {compositorCapabilities as cap,validateCompositor,sampleClip} from './compositor.js';
import {screenRole,screenSafeRect} from './screen-graphics.js';

const tracks={art:'Arte',texts:'Texto',effects:'Efecto',splits:'División'};
const groups=['Camisetas','Grafitis','Interiores','Rótulos','Expresiones'];
const labels={shirt:'Estampado',expression:'Expresión',wall:'Pared',screen:'Pantalla',floor:'Suelo',
 vertical:'Vertical',horizontal:'Horizontal',pip:'Ventana',cover:'Cubrir',contain:'Encajar',
 blur:'Desenfoque',flash:'Destello',vignette:'Viñeta',glow:'Resplandor',letterbox:'Bandas',
 none:'Ninguna',fade:'Fundido',slideUp:'Subir',slideLeft:'Desde la derecha',pop:'Rebote',
 typewriter:'Máquina de escribir',wipe:'Barrido',countUp:'Contador',scale:'Escala',opacity:'Opacidad',
 intensity:'Intensidad',rotation:'Giro °',x:'X',y:'Y'};
const el=(tag,parent,text,cls)=>{
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 if(text!=null)n.textContent=text;
 parent.append(n);return n;
};
function button(p,text,fn,cls){
 const b=el('button',p,text,cls);b.type='button';b.onclick=fn;return b;
}
const list=(meta,type)=>type==='art'?meta?.m2Art:meta?.m2Compositor?.[type];
const title=k=>k.asset?.replaceAll('-',' ')||k.text||labels[k.kind]||labels[k.layout];

export function mountMixer({project,time,seek,apply,scene,busy}){
 const panel=document.querySelector('#mixer'),lanes=document.querySelector('#lanes'),
  controls=document.querySelector('.controls'),toggle=document.querySelector('#mixToggle');
 let type='art',id,group=1,playhead,draft,guideEnabled=false;
 const canvas=document.querySelector('#preview'),stage=canvas?.parentElement;
 const safeGuide=stage?el('div',stage,'ÁREA SEGURA','mx-safe-guide'):null;
 if(safeGuide){safeGuide.hidden=true;safeGuide.setAttribute('aria-hidden','true');}
 function updateGuide(){
  if(!safeGuide)return;
  safeGuide.hidden=!guideEnabled||panel.hidden||busy();
  if(safeGuide.hidden)return;
  const w=canvas.width,h=canvas.height,a=canvas.getBoundingClientRect(),b=stage.getBoundingClientRect();
  if(!w||!h)return;
  const split=project().metadata?.m2Compositor?.splits?.find(k=>time()>=k.start&&time()<k.end);
  let letterbox=(!split||split.layout==='pip')&&scene()?.cue?.filter==='cinema'?Math.round(h*(w<h?.08:.11)):0;
  for(const k of project().metadata?.m2Compositor?.effects??[])if(k.kind==='letterbox')letterbox=Math.max(letterbox,h*.12*(sampleClip(k,time())?.intensity??0));
  const mode=draft?.mode==='screen'?(draft.safeArea??'auto'):'auto',r=screenSafeRect(w,h,mode,letterbox);
  Object.assign(safeGuide.style,{left:(a.left-b.left+r.left*a.width/w)+'px',top:(a.top-b.top+r.top*a.height/h)+'px',width:(r.width*a.width/w)+'px',height:(r.height*a.height/h)+'px'});
 }
 if(stage&&globalThis.ResizeObserver){const ob=new ResizeObserver(updateGuide);ob.observe(stage);ob.observe(canvas);}
 const position=t=>100*t/project().duration+'%';
 const scope=()=>{
  const q=scene()?.set;
  return {zone:q?.place??project().place,space:q?.space};
 };
 function timeline(){
  lanes.replaceChildren();
  const area=el('div',lanes,null,'mx-area');
  const ruler=el('div',area,null,'mx-ruler');
  for(let i=0;i<=4;i++)el('span',ruler,+(project().duration*i/4).toFixed(2)+'s');
  for(const [key,name] of Object.entries(tracks)){
   const lane=el('div',area,null,'mx-lane '+key);
   el('b',lane,name);
   const ends=[];
   for(const clip of [...(list(project().metadata,key)??[])].sort((a,b)=>a.start-b.start)){
    let row=ends.findIndex(e=>e<=clip.start);
    if(row<0)row=ends.length;
    ends[row]=clip.end;
    let moved=false;
    const b=button(lane,title(clip),e=>{
     e.stopPropagation();if(busy()||moved)return;
     if(time()<clip.start||time()>=clip.end)seek((clip.start+clip.end)/2);
     select(key,clip.id);
    },key===type&&clip.id===id?'chosen':'');
    // Drag previews a new interval. Apply commits it through the same validator.
    b.onpointerdown=e=>{
     if(busy()||e.button!==0)return;
     moved=false;
     const width=lane.clientWidth,duration=project().duration,length=clip.end-clip.start;
     let start=clip.start;
     b.setPointerCapture(e.pointerId);
     b.onpointermove=ev=>{
      const dx=ev.clientX-e.clientX;
      if(Math.abs(dx)<4&&!moved)return;
      moved=true;
      start=Math.max(0,Math.min(duration-length,Math.round((clip.start+dx*duration/width)*24)/24));
      b.style.left=position(start);
     };
     b.onpointerup=b.onpointercancel=ev=>{
      b.onpointermove=b.onpointerup=b.onpointercancel=null;
      if(!moved)return;
      b.style.left=position(clip.start);
      if(ev.type==='pointercancel'||busy())return;
      select(key,clip.id);
      draft.start=start;draft.end=Math.min(duration,start+length);
      render();
      lanes.querySelector('.chosen').style.left=position(start);
      panel.querySelector('output').textContent='Movimiento pendiente. Pulsa Aplicar para guardar.';
     };
    };
    b.title=title(clip)+' · '+clip.start+' – '+clip.end+' s';
    Object.assign(b.style,{left:position(clip.start),width:position(clip.end-clip.start),top:2+row*26+'px'});
    for(const f of clip.keyframes??[])el('i',b).style.left=100*f.at/(clip.end-clip.start)+'%';
   }
   lane.style.height=Math.max(1,ends.length)*26+'px';
  }
  playhead=el('div',area,null,'mx-head');playhead.style.left=position(time());
  area.onclick=e=>{
   if(busy())return;
   const r=area.getBoundingClientRect();
   seek(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*project().duration);
  };
 }
 function select(key,clipId){
  type=key;id=clipId;
  draft=structuredClone(list(project().metadata,type)?.find(c=>c.id===id));
  group=decals.find(d=>d.id===draft?.asset)?.group??group;
  render();
 }
 function start(key){
  const end=project().duration,start=Math.max(0,Math.min(time(),end-.5));
  type=key;id=undefined;
  draft={id:key+'-'+(crypto.randomUUID?.()??Date.now()),start,end:Math.min(end,start+3)};
  Object.assign(draft,{
   art:{mode:'shirt',asset:decals[0].id,actor:0,width:.52},
   texts:{text:'¡Qué lo qué!',mode:'screen',animation:'pop',size:78,color:'#ffda73',stroke:'#122335'},
   effects:{kind:'vignette',intensity:.65},
   splits:{layout:'vertical',fit:'cover',offset:Math.min(2,end-draft.end)}
  }[key]);
  group=1;render();
 }
 async function save(remove=false){
  if(busy())return;
  const p=project(),meta=structuredClone(p.metadata??{}),original=draft;
  const a=type==='art'?(meta.m2Art??=[]):((meta.m2Compositor??={version:1})[type]??=[]);
  const i=a.findIndex(k=>k.id===id);
  if(remove){if(i<0)return;a.splice(i,1)}
  else if(i<0)a.push(structuredClone(draft));else a[i]=structuredClone(draft);
  const err=panel.querySelector('output');
  try{
   const errors=[...validateArt(meta.m2Art,p.duration,p.characters),...validateCompositor(meta.m2Compositor,p.duration)];
   if(errors.length)throw Error(errors.join(' '));
   await prepareArt({...p,metadata:meta});
   if(p!==project()||original!==draft||busy())return;
   const t=remove||time()>=draft.start&&time()<draft.end?time():(draft.start+draft.end)/2;
   apply(meta,t);
   select(type,remove?undefined:draft.id);
  }catch(e){err.textContent=e.message}
 }
 function render(){
  timeline();panel.replaceChildren();panel.scrollTop=0;
  const head=el('div',panel,null,'mx-row');
  el('h2',head,'Arte y composición');
  const safeBtn=button(head,guideEnabled?'Ocultar área segura':'Mostrar área segura',()=>{guideEnabled=!guideEnabled;render();updateGuide()},guideEnabled?'mx-active':'');
  safeBtn.setAttribute('aria-pressed',String(guideEnabled));
  button(head,'Cerrar',()=>toggle.click());updateGuide();
  const wardrobe=el('details',panel);
  el('summary',wardrobe,'Vestuario · Chaqueta urbana');
  const actors=el('select',wardrobe);actors.setAttribute('aria-label','Actor de vestuario');
  project().characters.forEach((a,i)=>actors.add(new Option(a.name,i)));
  const settings=el('div',wardrobe);
  function customize(){
   settings.replaceChildren();
   const i=+actors.value,style=project().metadata?.m2Urban?.[i];
   const controls=el('div',settings,null,'mx-row');
   const inputs={};
   for(const [key,name] of Object.entries({jacket:'Chaqueta',tee:'Interior',denim:'Jeans',trim:'Franja',rib:'Puños'})){
    const input=el('input',el('label',controls,name));
    input.type='color';input.value=style?.[key]??fabrics[key];inputs[key]=input;
   }
   const room=el('input',el('label',settings,'Holgura'));
   Object.assign(room,{type:'range',min:.6,max:1.4,step:.05,value:style?.room??1});
   const row=el('div',settings,null,'mx-row');
   function commit(enable){
    if(busy())return;
    const meta=structuredClone(project().metadata??{});
    if(enable){
     meta.m2Urban??={};
     meta.m2Urban[i]={cut:'open',room:+room.value,...Object.fromEntries(Object.entries(inputs).map(([k,input])=>[k,input.value]))};
    }else{
     delete meta.m2Urban[i];
     if(!Object.keys(meta.m2Urban).length)delete meta.m2Urban;
    }
    apply(meta,time());customize();
   }
   button(row,style?'Actualizar conjunto':'Vestir personaje',()=>commit(true),'primary');
   if(style)button(row,'Restaurar ropa',()=>commit(false));
   el('small',settings,'Cartoon9 · Añade un estampado en Arte → Estampado. Ancho sugerido 0.32.');
  }
  actors.onchange=customize;customize();
  const add=el('div',panel,null,'mx-row');
  for(const [key,name] of Object.entries(tracks))button(add,'+ '+name,()=>start(key),type===key?'mx-active':'');
  if(!draft){
   el('p',panel,'Agrega una capa en el cursor o selecciona una pista bajo la vista previa.');
   return;
  }
  const k=draft;
  function field(parent,name,label,def,options,obj=k,update,kind='number'){
   const wrap=el('label',parent,label);
   const input=el(options?'select':kind==='textarea'?'textarea':'input',wrap);
   input.name=String(name);
   if(options){
    for(const opt of options){
     const [v,l]=Array.isArray(opt)?opt:[opt,labels[opt]??opt];
     input.add(new Option(l,v));
    }
   }else if(kind!=='textarea'){input.type=kind;if(kind==='number')input.step='any'}
   input.value=obj[name]??def??'';

   input.oninput=()=>{
    if(input.value===''){if(Array.isArray(obj))obj[name]=0;else delete obj[name]}
    else obj[name]=name==='actor'?Number(input.value):options||kind!=='number'?input.value:Number(input.value);
   };
   input.onchange=()=>{input.oninput();if(update){update();render()}};
   return input;
  }
  const grid=()=>el('div',panel,null,'mx-grid');
  const times=grid();
  field(times,'start','Inicio · s');field(times,'end','Fin · s');
  function spatial(){
   k.scope??=scope();k.position??=[0,1.6,-1];k.euler??=k.mode==='floor'?[-90,0,0]:[0,0,0];
   const g=grid();
   field(g,'width','Ancho · m',1);field(g,'zone','Zona',null,null,k.scope);
   field(g,'space','Espacio',null,null,k.scope,null,'text');field(g,'world','Mundo',null,null,k.scope,null,'text');
   for(const [arr,label] of [[k.position,'Posición'],[k.euler,'Giro °']]){
    const row=el('div',panel,null,'mx-grid three');
    arr.forEach((_,i)=>field(row,i,label+' '+'XYZ'[i],null,null,arr));
   }
  }
  if(type==='art'){
   const g=grid();
   field(g,'mode','Destino',null,['shirt','wall','expression'],k,()=>{
    Object.assign(k,{width:{shirt:.52,wall:1.3,expression:.53}[k.mode],x:0,y:0});
    if(k.mode==='wall')delete k.actor;else {k.actor??=0;delete k.scope;delete k.position;delete k.euler}
    group={shirt:1,wall:2,expression:5}[k.mode];
    if(!id)k.asset=decals.find(d=>d.group===group).id;
   });
   const filter=field(g,'group','Colección',group,groups.map((n,i)=>[i+1,n]),{},()=>{group=+filter.value});
   const gallery=el('div',panel,null,'mx-gallery');
   for(const d of decals.filter(d=>d.group===group)){
    const b=button(gallery,'',()=>{k.asset=d.id;render()},k.asset===d.id?'mx-active':'');
    const img=el('img',b);img.alt=b.title=d.id.replaceAll('-',' ');img.src=d.url;
   }
   el('p',panel,title(k),'mx-caption');
   if(k.mode==='wall')spatial();
   else{
    const row=grid();
    field(row,'actor','Personaje',0,project().characters.map((a,i)=>[i,a.name]));
    field(row,'width',k.mode==='shirt'?'Ancho · fracción torso':'Ancho · m');
    field(row,'x','Desplazar X',0);field(row,'y','Elevar Y',0);
    if(k.mode==='shirt')el('small',panel,'Requiere camiseta y rig Cartoon9. Ancho máximo 1.');
   }
  }else if(type==='splits'){
   const g=grid();
   field(g,'layout','División',null,cap.splits);field(g,'fit','Ajuste','cover',cap.splitFit);
   field(g,'offset','Desfase · s',0);
   el('small',g,'La segunda toma usa el tiempo actual más el desfase.');
  }else{
   const text=type==='texts';
   if(text){
    field(panel,'text','Texto',null,null,k,null,'textarea');
    const g=grid();
    field(g,'mode','Anclaje',null,cap.textModes,k,()=>{
     if(k.mode!=='screen'){
      k.width??=2;k.euler=k.mode==='floor'?[-90,0,0]:[0,0,0];
      if(!['pop','fade','none'].includes(k.animation))k.animation='fade';
      for(const n of ['role','align','safeArea','accent'])delete k[n];
     }
    });
    field(g,'animation','Animación','fade',k.mode==='screen'?cap.animations:['none','fade','pop'],k,()=>{if(k.animation==='countUp')k.to??=100});
    if(k.animation==='countUp'){field(g,'from','Desde',0);field(g,'to','Hasta',100)}
    field(g,'font','Fuente','Montserrat',['Montserrat','Arial','Impact','Georgia','monospace','sans-serif']);
    field(g,'size','Tamaño',k.mode==='screen'?screenRole(k).size:72);
    if(k.mode!=='screen')spatial();
    else {
     field(g,'role','Jerarquía','free',[['free','Libre'],['title','Título superior'],['lowerThird','Rótulo inferior'],['caption','Leyenda']],k,()=>{});
     if(k.role==='lowerThird')field(g,'accent','Acento','#f5c464',null,k,null,'color');
     field(g,'safeArea','Área segura','auto',[['auto','Automática / redes'],['frame','Solo cuadro'],['off','Sin restricción']],k,updateGuide);
     field(g,'align','Alineación',screenRole(k).align,[['left','Izquierda'],['center','Centro'],['right','Derecha']]);
     field(g,'maxWidth','Ancho máximo',screenRole(k).width);
     el('small',panel,'La guía de seguridad solo está en la vista previa; no se exporta. En automático, el texto evita otras capas y subtítulos.');
    }
   }else{
    const g=grid();
    field(g,'kind','Efecto',null,cap.effects,k,()=>{});
    if(k.kind==='blur')field(g,'mode','Tipo','soft',['soft','motion','radial','depth']);
   }
   const colors=el('div',panel,null,'mx-row');
   for(const [name,label] of text?[['color','Tinta'],['stroke','Borde'],['background','Fondo'],['shadow','Sombra']]:[['color','Tinte']]){
    field(colors,name,label,name==='color'?'#ffffff':'#000000',null,k,null,'color');
    if(k[name])button(colors,'×',()=>{delete k[name];render()}).title='Quitar '+label;
   }
   const g=grid();
   field(g,'intro','Entrada · s');field(g,'outro','Salida · s');
   const props=text?k.mode==='screen'?cap.keyframes.filter(n=>n!=='intensity'):['scale','opacity']:['intensity'];
   const defaults={x:text&&k.mode==='screen'?screenRole(k).x:.5,y:text&&k.mode==='screen'?screenRole(k).y:.22,scale:1,opacity:1,rotation:0,blur:0,intensity:1};
   for(const n of props)field(g,n,labels[n],defaults[n]);
   const bar=el('div',panel,null,'mx-row');
   el('h3',bar,'Fotogramas clave');
   button(bar,'+ En cursor',()=>{
    const at=Math.min(k.end-k.start,Math.max(0,+(time()-k.start).toFixed(3)));
    const a=k.keyframes??=[];
    if(!a.some(f=>f.at===at))a.push({at,[props[0]]:k[props[0]]??defaults[props[0]]});
    a.sort((a,b)=>a.at-b.at);render();
   });
   for(const [i,f] of (k.keyframes??[]).entries()){
    const row=el('div',panel,null,'mx-grid three frame');
    field(row,'at','Tiempo local · s',0,null,f);
    for(const n of props)field(row,n,labels[n],null,null,f);
    button(row,'Quitar',()=>{k.keyframes.splice(i,1);render()});
   }
  }
  el('output',panel).setAttribute('role','alert');
  const actions=el('div',panel,null,'mx-row mx-actions');
  button(actions,id?'Aplicar':'Crear capa',()=>save(),'primary');
  button(actions,'Cancelar',()=>select(type,id));
  if(id)button(actions,'Eliminar',()=>save(true));
 }
 toggle.onclick=()=>{
  if(busy())return;
  panel.hidden=!panel.hidden;lanes.hidden=panel.hidden;controls.hidden=!panel.hidden;
  toggle.setAttribute('aria-pressed',String(!panel.hidden));
  if(!panel.hidden)select(type,id);updateGuide();
 };
 return {reset(){if(!panel.hidden)select(type,undefined)},tick(t){if(!panel.hidden&&playhead)playhead.style.left=position(t);updateGuide()}};
}
