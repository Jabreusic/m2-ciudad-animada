import {home,isHome,hasDoor,hasPower} from './home-catalog.js';
import {normalizeObject,interactionTypes} from './world-state.js';

export function homeEditor({project,scene,time,commit,notify}){
 const box=document.createElement('details');
 document.getElementById('world').prepend(box);
 const fields={x:['Posición X',-6,6,.05],z:['Fondo Z',-3.5,4,.05],y:['Altura',0,4,.05],yaw:['Giro (°)',-180,180,5],scale:['Escala',.3,2,.05]};
 box.innerHTML=`<summary>Objetos y electrodomésticos</summary>
 <p class="note">Añade objetos al lugar que aparece en la vista previa. Se mantienen en las demás tomas del mismo espacio.</p>
 <div class="grid"><select aria-label="Catálogo" id="homeType"></select><button id="homeAdd" class="primary">+ Colocar</button></div>
 <label>Objetos del lugar<select id="homeList"></select></label>
 <div id="homeEdit"><div class="grid">
 ${Object.entries(fields).map(([k,[label,min,max,step]])=>`<label>${label}<input id="home-${k}" type="number" min="${min}" max="${max}" step="${step}"></label>`).join('')}
 <label>Acabado<input type="color" id="home-color"></label></div>
 <div class="row"><label><input id="home-on" type="checkbox"> Encendido inicial</label><label><input id="home-open" type="checkbox"> Puerta o tapa abierta</label></div>
 <div id="homeKeys"><small>Programar en el instante de la vista previa</small>
 <div class="row">${['open','close','turnOn','turnOff'].map((k,i)=>`<button id="home-${k}At">${['Abrir','Cerrar','Encender','Apagar'][i]}</button>`).join('')}</div>
 <div id="homeEvents" class="row"></div></div><button id="homeDelete">Retirar objeto</button></div>`;
 const el=id=>box.querySelector('#home'+id);
 const list=el('List'),type=el('Type');
 for(const [key,[label]] of Object.entries(home))type.add(new Option(label,key));
 const current=()=>project().objects.find(o=>o.id===list.value&&isHome(o.type));
 const here=(obj,set)=>(!obj.setting||obj.setting===set.setting)&&(obj.zone<0||obj.zone===set.place)&&(obj.space==='any'||obj.space===set.space);
 const events=['open','close','turnOn','turnOff'];
 let last='';
 function sync(force=false){
  if(!box.open||!scene()?.set)return;
  const set=scene().set;
  const items=project().objects.filter(o=>isHome(o.type)&&here(o,set));
  const key=JSON.stringify([set.setting,set.place,set.space,items]);
  if(!force&&last===key)return;
  last=key;
  const id=list.value;
  list.replaceChildren(...items.map(o=>new Option(o.label+' · '+o.id,o.id)));
  if(items.some(o=>o.id===id))list.value=id;
  list.disabled=!items.length;
  if(!items.length)list.add(new Option('Sin objetos añadidos',''));
  fill();
 }
 function fill(){
  const o=current();
  el('Edit').hidden=!o;
  if(!o)return;
  for(const k of [...Object.keys(fields),'color'])el('-'+k).value=o[k];
  const door=hasDoor(o.type),power=hasPower(o.type);
  el('-on').checked=o.powered;el('-open').checked=o.state==='open';
  el('-on').parentElement.hidden=!power;el('-open').parentElement.hidden=!door;
  el('Keys').hidden=!power&&!door;
  for(const k of events)el('-'+k+'At').hidden=k.startsWith('turn')?!power:!door;
  el('Events').replaceChildren();
  for(const e of project().events.filter(e=>e.objectId===o.id&&events.includes(e.type))){
   const b=document.createElement('button');
   b.textContent=e.at+' s · '+interactionTypes[e.type]+' ×';
   b.title='Quitar evento';
   b.onclick=()=>apply(p=>{p.events=p.events.filter(a=>a.id!==e.id||a.objectId!==o.id)});
   el('Events').append(b);
  }
 }
 function apply(fn){commit(fn);sync(true)}
 box.ontoggle=()=>sync(true);
 box.onchange=e=>{
  e.stopPropagation();
  if(e.target===type)return;
  if(e.target===list)return fill();
  const o=current();if(!o)return;
  const k=e.target.id.slice(5);
  if(e.target.value==='')return fill();
  apply(()=>{
   if(k==='on')o.powered=e.target.checked;
   else if(k==='open')o.state=e.target.checked?'open':'closed';
   else if(k==='color'||Object.hasOwn(fields,k))o[k]=k==='color'?e.target.value:+e.target.value;
  });
 };
 el('Add').onclick=()=>{
  const set=scene().set;
  if(['map','fly'].includes(scene().cue?.camera))return notify('Selecciona un plano a nivel de calle o interior.');
  let i=1;
  while(project().objects.some(o=>o.id===type.value+'_'+i))i++;
  const id=type.value+'_'+i;
  const occupied=project().objects.filter(o=>here(o,set));
  const x=[0,2,-2,4,-4,5.8,-5.8].find(x=>occupied.every(o=>Math.abs(o.x-x)>1.55||Math.abs(o.z-.65)>1.1))??0;
  apply(p=>p.objects.push(normalizeObject({id,type:type.value,x,z:.65,zone:set.place,space:set.space,setting:set.setting,powered:true})));
  list.value=id;fill();
 };
 for(const k of events)el('-'+k+'At').onclick=()=>{
  const o=current(),at=+time().toFixed(3);
  if(!o)return;
  apply(p=>{
   p.events=p.events.filter(e=>!(e.objectId===o.id&&events.includes(e.type)&&e.at===at&&e.type.startsWith('turn')===k.startsWith('turn')));
   p.events.push({type:k,objectId:o.id,at,id:'home_'+Date.now().toString(36)+'_'+k+'_'+o.id});
  });
 };
 el('Delete').onclick=()=>{
  const o=current();if(!o)return;
  if(project().captions.some(q=>q.focusObject===o.id||q.interactions?.some(e=>e.objectId===o.id))||
     project().events.some(e=>e.objectId===o.id&&!events.includes(e.type))){
   return notify('El objeto sigue vinculado a un plano o interacción. Quita esa referencia antes de retirarlo.');
  }
  apply(p=>{p.objects=p.objects.filter(a=>a!==o);p.events=p.events.filter(e=>e.objectId!==o.id)});
 };
 return {sync};
}
