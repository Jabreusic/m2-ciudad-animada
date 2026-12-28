// M2 World & Props Engine V3 — Visual Library (Scenarios + Interactive Objects + Hands + JSON Presets).
// Organizes interactive objects into 7 sitcom/narrative categories with live action capability badges.
import {worldArchetypes,worldCategories} from './world-builder.js';
import {objectTypes,normalizeObject} from './world-state.js';
import {objectCategories,objectCategoryOf,getObjectSpec,actionLabels} from './object-catalog.js';
import {normalizeVehicle} from './vehicles.js';

const CORE_BADGE_ORDER=['pickup','drop','give','store','retrieve','open','close','consume','break','turnOn','turnOff','lock','unlock','occupy'];

export function mountLibraryUI(host,api){
 if(!host)return null;
 host.innerHTML=`
  <details id="v3LibraryBox" style="margin:12px 0;border:1px solid var(--border);border-radius:12px;padding:10px;background:#0d1a24">
   <summary style="font-weight:700;color:var(--gold)">🧩 Biblioteca V3 · Escenarios y Objetos Interactivos</summary>
   <div style="margin-top:10px">
    <strong style="font-size:12px;color:#8df1d6">Escenarios modulares</strong>
    <div class="grid" style="margin-top:4px">
     <select id="libWorldCat"></select>
     <input id="libWorldSearch" type="search" placeholder="Buscar escenario…">
    </div>
    <div id="libWorldGrid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;max-height:170px;overflow:auto;margin-top:8px"></div>
   </div>
   <div style="margin-top:12px;border-top:1px solid var(--border);padding-top:10px">
    <strong style="font-size:12px;color:#8df1d6">Objetos interactivos (7 categorías narrativas)</strong>
    <div class="grid" style="margin-top:4px">
     <select id="libObjCat"></select>
     <input id="libObjSearch" type="search" placeholder="Buscar objeto…">
    </div>
    <label style="margin:6px 0 4px">Objeto seleccionado<select id="libObjPick"></select></label>
    <div id="libObjMeta" style="font-size:11px;color:#b8d7e8;margin:4px 0 6px;line-height:1.45"></div>
    <div id="libStreetVeh" hidden style="margin:6px 0;padding:6px;border-radius:8px;background:#112230">
     <small style="display:block;color:#8df1d6;margin-bottom:4px">Vehículos de calle interactivos</small>
     <div class="row" style="margin:0;gap:4px">
      <button type="button" data-veh="motorcycle" style="flex:1;font-size:11px">+ Motor</button>
      <button type="button" data-veh="car" style="flex:1;font-size:11px">+ Automóvil</button>
      <button type="button" data-veh="bicycle" style="flex:1;font-size:11px">+ Bicicleta</button>
     </div>
    </div>
    <div class="grid">
     <label style="margin:3px 0">Etiqueta<input id="libObjLabel" type="text" maxlength="32" placeholder="Ej. Celular de Ciwa"></label>
     <label style="margin:3px 0">Color<input id="libObjColor" type="color" value="#1d2738" style="width:100%;height:34px"></label>
    </div>
    <div class="grid" id="libObjOwnerRow">
     <label style="margin:3px 0">Dueño inicial<select id="libObjOwner"></select></label>
     <label style="margin:3px 0">Mano<select id="libObjHand"><option value="auto">Automática</option><option value="right">Mano derecha</option><option value="left">Mano izquierda</option></select></label>
    </div>
    <div class="grid">
     <label style="margin:3px 0">X (−8..8)<input id="libObjX" type="number" step=".2" min="-8" max="8" value="0"></label>
     <label style="margin:3px 0">Y (0..4)<input id="libObjY" type="number" step=".1" min="0" max="4" value="0.15"></label>
    </div>
    <div class="grid">
     <label style="margin:3px 0">Z (−4..4)<input id="libObjZ" type="number" step=".2" min="-4.2" max="4.5" value="-0.6"></label>
     <label style="margin:3px 0">Tamaño (0.3..2.5)<input id="libObjScale" type="number" step=".1" min=".3" max="2.5" value="1"></label>
    </div>
    <div class="grid">
     <label style="margin:3px 0">Rotación °<input id="libObjYaw" type="number" step="15" min="-180" max="180" value="0"></label>
     <div style="display:flex;align-items:end;padding-bottom:3px"><button type="button" id="libObjAdd" class="primary" style="width:100%">+ Colocar</button></div>
    </div>
    <div id="libPlacedList" style="margin-top:8px;max-height:130px;overflow:auto;font-size:11px"></div>
   </div>
   <div style="margin-top:10px;border-top:1px solid var(--border);padding-top:8px">
    <div class="row" style="margin:0">
     <button type="button" id="libExportPreset" style="flex:1">📦 Exportar preset JSON</button>
     <button type="button" id="libCopyPreset" style="flex:1">📋 Copiar preset</button>
    </div>
    <p id="libStatus" class="note" style="margin:6px 0 0"></p>
   </div>
  </details>`;

 const $=id=>host.querySelector('#'+id);
 $('libWorldCat').replaceChildren(...Object.entries(worldCategories).map(([k,v])=>new Option(v,k)));
 $('libObjCat').replaceChildren(...Object.entries(objectCategories).map(([k,v])=>new Option(v,k)));

 function renderWorlds(){
  const cat=$('libWorldCat').value, q=$('libWorldSearch').value.trim().toLowerCase();
  const grid=$('libWorldGrid');grid.replaceChildren();
  for(const [id,w] of Object.entries(worldArchetypes)){
   if(cat!=='all'&&w.cat!==cat)continue;
   if(q&&!id.toLowerCase().includes(q)&&!w.name.toLowerCase().includes(q))continue;
   const btn=document.createElement('button');
   btn.type='button';
   btn.style.cssText='text-align:left;padding:7px 8px;display:flex;flex-direction:column;gap:4px;background:#112230;border-radius:8px';
   btn.innerHTML=`<span style="display:flex;gap:3px"><i style="flex:1;height:6px;border-radius:3px;background:${w.wall}"></i><i style="flex:1;height:6px;border-radius:3px;background:${w.accent}"></i><i style="flex:1;height:6px;border-radius:3px;background:${w.floor}"></i></span><strong style="font-size:11px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${w.name}</strong><small style="font-size:10px;color:#8fa9b8">${w.inside?'Interior':'Exterior'} · ${id}</small>`;
   btn.onclick=()=>{
    api.applyWorld(id);
    $('libStatus').textContent='Escenario aplicado: '+w.name+' ('+id+').';
   };
   grid.append(btn);
  }
 }

 function syncOwnerOptions(){
  const sel=$('libObjOwner');
  const prev=sel.value;
  const chars=api.getProject().characters||[];
  const opts=[new Option('En el escenario (libre)','-1'),...chars.map((c,i)=>new Option(`En mano de ${c.name||c.id}`,String(i)))];
  sel.replaceChildren(...opts);
  if(opts.some(o=>o.value===prev))sel.value=prev;
 }

 function updateSelectedMeta(){
  const type=$('libObjPick').value;
  const spec=getObjectSpec(type);
  $('libObjColor').value=spec.color||'#e8b85a';
  const acts=CORE_BADGE_ORDER.filter(a=>spec.actions.includes(a)).map(a=>actionLabels[a]||a);
  const tags=[];
  if(spec.handheld)tags.push(`✋ Portátil (${spec.defaultHand==='left'?'mano izq.':'mano der.'})`);
  else tags.push('🏠 Fijo en escenario');
  if(spec.container)tags.push('📦 Contenedor');
  $('libObjMeta').innerHTML=`<div style="color:#ffd980">${tags.join(' · ')}</div><div>Acciones: ${acts.join(' · ')||'Mover'}</div>`;
  $('libObjOwnerRow').hidden=!spec.handheld;
  if(!spec.handheld)$('libObjOwner').value='-1';
 }

 function renderObjects(){
  const cat=$('libObjCat').value, q=$('libObjSearch').value.trim().toLowerCase();
  const prev=$('libObjPick').value;
  const opts=Object.entries(objectTypes).filter(([k,v])=>{
   if(cat!=='all'&&objectCategoryOf(k)!==cat)return false;
   if(q&&!k.toLowerCase().includes(q)&&!v.toLowerCase().includes(q))return false;
   return true;
  });
  $('libObjPick').replaceChildren(...opts.map(([k,v])=>new Option(`${v} (${k})`,k)));
  if(opts.some(([k])=>k===prev))$('libObjPick').value=prev;
  $('libStreetVeh').hidden=cat!=='street';
  syncOwnerOptions();
  updateSelectedMeta();
 }

 function renderPlaced(){
  syncOwnerOptions();
  const list=$('libPlacedList');
  const p=api.getProject();
  const objs=p.objects||[];
  if(!objs.length){list.innerHTML='<span class="note">Sin objetos colocados en el proyecto.</span>';return;}
  list.replaceChildren(...objs.map((o,i)=>{
   const row=document.createElement('div');
   row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;border-bottom:1px solid #223544';
   const ownerTxt=o.owner>=0&&p.characters?.[o.owner]
    ?`✋ ${p.characters[o.owner].name} (${o.hand==='left'?'izq.':'der.'})`
    :`[${o.x}, ${o.y}, ${o.z}]`;
   row.innerHTML=`<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${o.label||o.type}</b> (${o.id}) · ${ownerTxt}</span>`;
   const del=document.createElement('button');del.type='button';del.textContent='✕';del.style.cssText='padding:2px 6px;font-size:10px';
   del.onclick=()=>{api.removeObject(i);renderPlaced();};
   row.append(del);
   return row;
  }));
 }

 function buildPreset(){
  const p=api.getProject();
  return {
   presetVersion:'3.0',
   title:p.title||'Preset M2',
   setting:p.setting,
   worlds:p.worlds||[],
   objects:p.objects||[],
   vehicles:p.vehicles||[]
  };
 }

 $('libWorldCat').oninput=renderWorlds;
 $('libWorldSearch').oninput=renderWorlds;
 $('libObjCat').oninput=renderObjects;
 $('libObjSearch').oninput=renderObjects;
 $('libObjPick').onchange=updateSelectedMeta;
 $('libObjAdd').onclick=()=>{
  const type=$('libObjPick').value;if(!type)return;
  const p=api.getProject();
  const idx=(p.objects?.length||0)+1;
  const spec=getObjectSpec(type);
  const owner=spec.handheld?+$('libObjOwner').value:-1;
  const hand=$('libObjHand').value;
  const obj=normalizeObject({
   id:`${type}_${idx}`,
   type,
   label:$('libObjLabel').value.trim()||objectTypes[type],
   color:$('libObjColor').value,
   x:+$('libObjX').value||0,
   y:+$('libObjY').value||.15,
   z:+$('libObjZ').value||-.6,
   scale:+$('libObjScale').value||1,
   yaw:+$('libObjYaw').value||0,
   owner,
   hand:owner>=0?hand:'auto',
   space:'any',
   zone:-1
  },idx,p.characters);
  api.addObject(obj);
  renderPlaced();
  $('libStatus').textContent=owner>=0
   ?`Objeto "${obj.label}" entregado a ${p.characters[owner]?.name||'actor'} (${hand==='left'?'mano izq.':hand==='right'?'mano der.':'mano auto'}).`
   :`Objeto "${obj.label}" añadido en [${obj.x}, ${obj.y}, ${obj.z}].`;
 };
 host.querySelectorAll('#libStreetVeh button[data-veh]').forEach(btn=>{
  btn.onclick=()=>{
   const vType=btn.dataset.veh;
   const p=api.getProject();
   const idx=(p.vehicles?.length||0)+1;
   const veh=normalizeVehicle({id:`${vType}_${idx}`,type:vType,x:+$('libObjX').value||-2,z:.4},idx,p.characters);
   if(api.addVehicle)api.addVehicle(veh);
   else{p.vehicles=[...(p.vehicles||[]),veh];}
   $('libStatus').textContent=`Vehículo "${veh.label}" (${veh.id}) añadido a la calle.`;
  };
 });
 $('libExportPreset').onclick=()=>{
  const blob=new Blob([JSON.stringify(buildPreset(),null,2)],{type:'application/json'});
  const a=Object.assign(document.createElement('a'),{href:URL.createObjectURL(blob),download:'preset-m2-v3.json'});
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  $('libStatus').textContent='Preset JSON descargado (preset-m2-v3.json).';
 };
 $('libCopyPreset').onclick=async()=>{
  const txt=JSON.stringify(buildPreset(),null,2);
  try{await navigator.clipboard.writeText(txt);$('libStatus').textContent='Preset JSON copiado al portapapeles.';}
  catch{$('libStatus').textContent='No se pudo copiar automáticamente; usa Exportar preset JSON.';}
 };

 renderWorlds();
 renderObjects();
 renderPlaced();
 return {refresh:renderPlaced};
}
