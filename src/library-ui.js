// M2 World & Props Engine V3 — Visual Library (Scenarios + Objects + Size/Position + JSON Presets).
// Mobile-friendly, zero external dependencies, instant live preview.
import {worldArchetypes,worldCategories} from './world-builder.js';
import {objectTypes,normalizeObject} from './world-state.js';
import {isHome} from './home-catalog.js';
import {modularFurniture} from './anchors.js';

const OBJECT_CATS={
 all:'Todos',
 social:'Bebidas, Tabaco y Comida',
 structure:'Puertas, Ventanas y Estructura',
 furniture:'Muebles Modulares',
 tools:'Herramientas y Oficina',
 home:'Electrodomésticos y Hogar',
 other:'Otros / Aventura / Drama'
};

function objectCategoryOf(key){
 if(['cigarette','cigar','cigarBox','lighter','bottle','glass','wine','cup','food','plate','pan','apple','cake','icecream','lollipop','medicine'].includes(key))return 'social';
 if(['door','windowObj','lock','stairs','elevator','wardrobe','box','crate','barrel','barricade','chest','suitcase'].includes(key))return 'structure';
 if(Object.hasOwn(modularFurniture,key)||['chair','table','bench'].includes(key))return 'furniture';
 if(['laptop','cameraProp','wrench','clipboard','document','phone','radio','mic','briefcase','keys','money','wallet','paper','book','magnifying','map'].includes(key))return 'tools';
 if(isHome(key))return 'home';
 return 'other';
}

export function mountLibraryUI(host,api){
 if(!host)return null;
 host.innerHTML=`
  <details id="v3LibraryBox" style="margin:12px 0;border:1px solid var(--border);border-radius:12px;padding:10px;background:#0d1a24">
   <summary style="font-weight:700;color:var(--gold)">🧩 Biblioteca V3 · Escenarios, Objetos y Presets</summary>
   <div style="margin-top:10px">
    <strong style="font-size:12px;color:#8df1d6">Escenarios modulares</strong>
    <div class="grid" style="margin-top:4px">
     <select id="libWorldCat"></select>
     <input id="libWorldSearch" type="search" placeholder="Buscar escenario…">
    </div>
    <div id="libWorldGrid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;max-height:170px;overflow:auto;margin-top:8px"></div>
   </div>
   <div style="margin-top:12px;border-top:1px solid var(--border);padding-top:10px">
    <strong style="font-size:12px;color:#8df1d6">Objetos interactivos (2D / 3D)</strong>
    <div class="grid" style="margin-top:4px">
     <select id="libObjCat"></select>
     <input id="libObjSearch" type="search" placeholder="Buscar objeto…">
    </div>
    <label style="margin:6px 0 4px">Objeto seleccionado<select id="libObjPick"></select></label>
    <div class="grid">
     <label style="margin:3px 0">Etiqueta<input id="libObjLabel" type="text" maxlength="32" placeholder="Ej. Puerta 1"></label>
     <label style="margin:3px 0">Color<input id="libObjColor" type="color" value="#b86b3a" style="width:100%;height:34px"></label>
    </div>
    <div class="grid">
     <label style="margin:3px 0">X (−8..8)<input id="libObjX" type="number" step=".2" min="-8" max="8" value="0"></label>
     <label style="margin:3px 0">Y (0..4)<input id="libObjY" type="number" step=".1" min="0" max="4" value="0.15"></label>
    </div>
    <div class="grid">
     <label style="margin:3px 0">Z (−4..4)<input id="libObjZ" type="number" step=".2" min="-4.2" max="4.5" value="-2.2"></label>
     <label style="margin:3px 0">Tamaño (0.3..2.5)<input id="libObjScale" type="number" step=".1" min=".3" max="2.5" value="1"></label>
    </div>
    <div class="grid">
     <label style="margin:3px 0">Rotación °<input id="libObjYaw" type="number" step="15" min="-180" max="180" value="0"></label>
     <div style="display:flex;align-items:end;padding-bottom:3px"><button type="button" id="libObjAdd" class="primary" style="width:100%">+ Colocar</button></div>
    </div>
    <div id="libPlacedList" style="margin-top:8px;max-height:120px;overflow:auto;font-size:11px"></div>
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
 $('libObjCat').replaceChildren(...Object.entries(OBJECT_CATS).map(([k,v])=>new Option(v,k)));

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
 }

 function renderPlaced(){
  const list=$('libPlacedList');
  const objs=api.getProject().objects||[];
  if(!objs.length){list.innerHTML='<span class="note">Sin objetos colocados en el proyecto.</span>';return;}
  list.replaceChildren(...objs.map((o,i)=>{
   const row=document.createElement('div');
   row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;border-bottom:1px solid #223544';
   row.innerHTML=`<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${o.label||o.type}</b> (${o.id}) · [${o.x}, ${o.y}, ${o.z}]</span>`;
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
   objects:p.objects||[]
  };
 }

 $('libWorldCat').oninput=renderWorlds;
 $('libWorldSearch').oninput=renderWorlds;
 $('libObjCat').oninput=renderObjects;
 $('libObjSearch').oninput=renderObjects;
 $('libObjAdd').onclick=()=>{
  const type=$('libObjPick').value;if(!type)return;
  const p=api.getProject();
  const idx=(p.objects?.length||0)+1;
  const obj=normalizeObject({
   id:`${type}_${idx}`,
   type,
   label:$('libObjLabel').value.trim()||objectTypes[type],
   color:$('libObjColor').value,
   x:+$('libObjX').value||0,
   y:+$('libObjY').value||.15,
   z:+$('libObjZ').value||-2.2,
   scale:+$('libObjScale').value||1,
   yaw:+$('libObjYaw').value||0,
   owner:-1,
   space:'any',
   zone:-1
  },idx,p.characters);
  api.addObject(obj);
  renderPlaced();
  $('libStatus').textContent=`Objeto "${obj.label}" añadido en [${obj.x}, ${obj.y}, ${obj.z}].`;
 };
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
