import {roomBounds,zones,lights,moves,weathers,filters,crowdModes,textStyles,sfxList,ambiences,transitions,blurModes,defaultSlot} from './zones.js';
import {actionModes} from './action.js';
import {worldArchetypes} from './world-builder.js';
import {streets} from './neighborhood.js';
import {EXTRA_SPOTS} from './barrio-3d.js';
import {playSfx,previewAmbience,stopSceneSounds} from './sfx.js';
import {soundCategories,sfxCategoryOf} from './sample-bank.js';
const $=id=>document.getElementById(id);
function options(id,data){
 $(id).replaceChildren(...Object.entries(data).map(([key,label])=>new Option(label,key)));
}
export function stageControls(){
 const host=$('staging');
 host.innerHTML=`
  <div class="grid"><label>Zona<select id="zone"></select></label><label>Espacio<select id="space"></select></label></div>
  <label>Escenario universal (opcional)<select id="worldPick"></select></label>
  <label>Acción dirigida<select id="actionMode"></select></label>
  <p class="note" id="actionHint" hidden>Usa los dos primeros actores visibles y libres. Sustituye sus recorridos, gestos y objetos en esta escena. Ajusta el volumen en SFX.</p>
  <details id="atlas" open><summary>🗺️ Mapa del barrio para grabar (clic en cualquier calle o hito)</summary>
  <p class="note" style="margin:4px 0">Toca un lugar, un hito o cualquier calle/callejón del plano para grabar ahí.</p>
  <div id="mapPick">
   <svg viewBox="0 0 806 591" aria-hidden="true">
    <rect x="472" y="430" width="96" height="92" rx="14" fill="#325d49"/>
    <rect x="492" y="452" width="54" height="42" fill="#236667" stroke="#d9f0e7" stroke-width="2"/>
    <rect x="476" y="146" width="58" height="52" rx="6" fill="#4f5f63"/>
    <rect x="362" y="118" width="28" height="34" rx="4" fill="#5e4b59"/>
    ${streets.map(([w,d])=>'<path d="'+d+'" fill="none" stroke="#628182" stroke-width="'+w+'" stroke-linecap="round"/>').join('')}
    ${streets.slice(0,10).map(([,d])=>'<path d="'+d+'" fill="none" stroke="#c8dfd744" stroke-width="1.4" stroke-dasharray="6 8"/>').join('')}
    <g fill="#d6ece6aa" font-size="14" font-weight="700" font-family="Montserrat,Arial" text-anchor="middle">
     <text transform="translate(366,358) rotate(-89)">Calle 1ª</text>
     <text transform="translate(58,392) rotate(-88)">C. 2da</text>
     <text transform="translate(282,366) rotate(-90)">C. M4</text>
     <text transform="translate(652,282) rotate(-81)">Las Torres</text>
     <text transform="translate(764,292) rotate(-88)">C. 22</text>
    </g>
   </svg>
   <span id="customPin" hidden title="Punto libre de grabación">🎬</span>
  </div>
  <div class="grid" style="margin-top:6px;align-items:end">
   <label style="margin:0">Orientación en calle <span id="mapYawRead">Auto</span><input type="range" id="mapYawRange" min="-180" max="180" step="1" value="0"></label>
   <div style="display:flex;gap:5px"><button type="button" id="mapYawAuto" style="padding:7px 8px" title="Alinear automáticamente con la calle">Auto</button><button type="button" id="exploreFromMap" style="flex:1;padding:7px 8px">🧭 Ver en 3D</button></div>
  </div></details>
  <div class="grid"><label>Luz<select id="light"></select></label><label>Transición<select id="transition"></select></label></div>
  <div class="grid"><label>Fundido<select id="fade"><option value="0">Corte directo</option><option value=".25">0,25 s</option><option value=".5">0,5 s</option><option value="1">1 s</option></select></label><label>Modo Blur<select id="blurMode"></select></label></div>`;
 options('zone',{'-1':'Del proyecto',...Object.fromEntries(zones.map((z,i)=>[i,z.short]))});
 $('zone').prepend($('zone').lastElementChild);
 options('worldPick',{'':'Usar Zona / Ciudad',...Object.fromEntries(Object.entries(worldArchetypes).map(([k,v])=>[k,v.name]))});
 options('light',lights);
 options('actionMode',actionModes);
 $('actionMode').oninput=()=>{$('actionHint').hidden=$('actionMode').value==='off'};
 options('transition',transitions);
 options('blurMode',blurModes);
 let mapPoint=null, mapYaw=null;
 function renderMapPin(){
  const pin=$('customPin');if(!pin)return;
  if(mapPoint){
   pin.hidden=false;
   pin.style.left=Math.max(3,Math.min(97,mapPoint[0]/8.06))+'%';
   pin.style.top=Math.max(4,Math.min(96,mapPoint[1]/5.91))+'%';
   pin.textContent=Number.isFinite(mapYaw)?'🎥':'🎬';
  }else pin.hidden=true;
  if($('mapYawRead'))$('mapYawRead').textContent=Number.isFinite(mapYaw)?mapYaw+'°':'Auto';
  if($('mapYawRange'))$('mapYawRange').value=Number.isFinite(mapYaw)?mapYaw:0;
 }
 function spaces(value){
  const n=+$('zone').value,place=n<0?+$('place').value:n;
  const data={outside:'Exterior',inside:zones[place]?.room??'Interior'};
  if(place===5){data.kitchen='Cocina';data.bedroom='Habitación';}
  options('space',data);$('space').value=data[value]?value:'outside';
  [...$('mapPick').querySelectorAll('button')].forEach((b,i)=>b.classList.toggle('active',!mapPoint&&i===place));
  renderMapPin();
 }
 $('place').addEventListener('change',()=>spaces($('space').value));
 $('zone').oninput=()=>{mapPoint=null;mapYaw=null;spaces($('space').value)};
 zones.forEach(({point:[x,y],short,name,color},i)=>{
  const b=document.createElement('button');b.type='button';b.title=name;b.textContent=short;
  b.style.left=Math.max(10,Math.min(88,x/8.06))+'%';b.style.top=Math.max(9,Math.min(91,y/5.91))+'%';
  b.style.borderColor=color;
  b.onclick=e=>{e.stopPropagation();mapPoint=null;mapYaw=null;$('zone').value=i;$('zone').dispatchEvent(new Event('input',{bubbles:true}))};
  $('mapPick').append(b);
 });
 EXTRA_SPOTS.forEach(({point:[x,y],short,name,yaw,color})=>{
  const b=document.createElement('button');b.type='button';b.title=name+' (hito barrial)';b.textContent='★ '+short;
  b.style.left=Math.max(10,Math.min(88,x/8.06))+'%';b.style.top=Math.max(9,Math.min(91,y/5.91))+'%';
  b.style.borderColor=color;b.style.background='#1c3542';b.style.color='#ffe7a8';
  b.onclick=e=>{
   e.stopPropagation();
   mapPoint=[x,y];mapYaw=yaw;
   $('zone').value='-1';$('worldPick').value='';
   spaces('outside');
   host.dispatchEvent(new Event('input',{bubbles:true}));
  };
  $('mapPick').append(b);
 });
 $('mapYawRange').oninput=()=>{
  mapYaw=+$('mapYawRange').value;
  renderMapPin();
  host.dispatchEvent(new Event('input',{bubbles:true}));
 };
 $('mapYawAuto').onclick=()=>{
  mapYaw=null;
  renderMapPin();
  host.dispatchEvent(new Event('input',{bubbles:true}));
 };
 $('mapPick').onclick=e=>{
  if(e.target.tagName==='BUTTON')return;
  const r=$('mapPick').getBoundingClientRect();
  const x=Math.round(((e.clientX-r.left)/r.width)*806);
  const y=Math.round(((e.clientY-r.top)/r.height)*591);
  mapPoint=[Math.max(10,Math.min(796,x)),Math.max(10,Math.min(581,y))];
  mapYaw=null;
  $('zone').value='-1';
  spaces($('space').value);
  host.dispatchEvent(new Event('input',{bubbles:true}));
 };
 $('camera').parentElement.insertAdjacentHTML('afterend',`
 <div class="grid" id="presetMoves"><label>Movimiento<select id="move"></select></label>
 <label>Zoom <span id="zoomRead"></span><input type="range" id="zoom" min=".7" max="1.6" step=".05"></label></div>
 <details id="camFine"><summary>Ángulo fino de cámara (giro, altura, inclinación)</summary>
 <div class="grid"><label>Giro <span id="camYawRead"></span><input type="range" id="camYaw" min="-180" max="180" step="1" value="0"></label>
 <label>Altura <span id="camPitchRead"></span><input type="range" id="camPitch" min="-35" max="45" step="1" value="0"></label></div>
 <div class="grid"><label>Inclinación <span id="camRollRead"></span><input type="range" id="camRoll" min="-20" max="20" step="1" value="0"></label>
 <label style="display:flex;align-items:flex-end"><button type="button" id="resetCam" style="width:100%">Restablecer</button></label></div>
 </details>
 <details id="genreVfx"><summary>Clima, estilo, texto y sonido (VFX / SFX)</summary>
 <div class="grid"><label>Clima<select id="weather"></select></label><label>Estilo visual<select id="filter"></select></label></div>
 <div class="grid"><label>Estilo de texto<select id="textStyle"></select></label>
 <label>Categoría SFX<select id="sfxCat"></select></label></div>
 <div class="grid"><label>Buscar efecto<input type="search" id="sfxSearch" placeholder="Puerta, pasos, golpe, sirena…"></label>
 <label>Sonido (SFX)<div style="display:flex;gap:4px"><select id="sfx"></select><button type="button" id="testSfx" title="Probar sonido" style="padding:6px 8px">🔊</button><button type="button" id="stopSfx" title="Detener audio" style="padding:6px 8px">⏹</button></div></label></div>
 <p class="note"><a href="./assets/sfx-library/index.html" target="_blank" rel="noopener">Escuchar las 424 muestras del catálogo CC0</a></p>
 <div class="grid"><label>Ambiente sonoro<div style="display:flex;gap:4px"><select id="ambience"></select><button type="button" id="testAmbience" title="Probar ambiente" style="padding:6px 8px">▶</button></div></label>
 <label>Velocidad <span id="timeScaleRead"></span><input type="range" id="timeScale" min=".2" max="2.5" step=".05" value="1"></label></div>
 <div class="grid"><label>Volumen SFX <span id="sfxGainRead">100%</span><input id="sfxGain" type="range" min="0" max="1.5" step=".05" value="1"></label><label>Volumen ambiente <span id="ambGainRead">100%</span><input id="ambienceGain" type="range" min="0" max="1.5" step=".05" value="1"></label></div>
 <div class="grid"><label>Sacudida <span id="sceneShakeRead"></span><input type="range" id="sceneShake" min="0" max="1" step=".05" value="0"></label>
 <label>Blur <span id="blurRead"></span><input type="range" id="blur" min="0" max="1" step=".05" value="0"></label></div>
 <div class="checks"><label><input type="checkbox" id="crowdOn" checked> Peatones en escena</label><label><input type="checkbox" id="trafficOn" checked> Tránsito en escena</label></div>
 <div class="grid"><label>Multitud (acción)<select id="crowdMode"></select></label>
 <label>Foco de multitud<select id="crowdFocus"><option value="actors">Seguir actores</option><option value="0">Centro (0)</option><option value="-4">Izquierda (−4)</option><option value="4">Derecha (+4)</option></select></label></div>
 <div class="grid"><label>Densidad multitud <span id="crowdDensityRead"></span><input type="range" id="crowdDensity" min="0" max="1" step=".05" value="1"></label>
 <label>Velocidad multitud <span id="crowdSpeedRead"></span><input type="range" id="crowdSpeed" min=".2" max="3" step=".1" value="1"></label></div>
 </details>
 <details id="positions"><summary>Posiciones y recorridos</summary>
 <p class="note">Arrastra los puntos para mover al personaje de lado o en profundidad. Arriba está el fondo y abajo la entrada. A es el inicio y B el final. Para dejar al personaje quieto, usa la misma posición.</p>
 <div id="board"><svg id="boardSvg" viewBox="0 0 100 100" preserveAspectRatio="none"></svg></div>
 <div id="actorTracks"></div>
 </details>`);
 options('move',moves);
 options('weather',weathers);
 options('filter',filters);
 options('crowdMode',crowdModes);
 options('textStyle',textStyles);
 options('sfxCat',soundCategories);
 $('sfxCat').value='curated';
 function filterSounds(selected=$('sfx').value){
  const q=$('sfxSearch').value.trim().toLowerCase();
  const cat=$('sfxCat').value;
  const filtered=Object.fromEntries(Object.entries(sfxList).filter(([k,v])=>{
   if(k===selected||k==='none')return true;
   if(q)return k.toLowerCase().includes(q)||v.toLowerCase().includes(q);
   if(cat==='all')return true;
   if(cat==='curated')return !k.startsWith('sample:');
   return sfxCategoryOf(k)===cat;
  }));
  options('sfx',filtered);
  $('sfx').value=selected&&Object.hasOwn(filtered,selected)?selected:'none';
 }
 filterSounds('none');
 $('sfxSearch').addEventListener('input',e=>{e.stopPropagation();filterSounds()});
 $('sfxSearch').addEventListener('change',e=>e.stopPropagation());
 $('sfxCat').addEventListener('input',e=>{e.stopPropagation();filterSounds()});
 $('sfxCat').addEventListener('change',e=>e.stopPropagation());
 options('ambience',ambiences);
 $('testSfx').onclick=()=>playSfx($('sfx').value,+$('sfxGain').value);
 $('stopSfx').onclick=()=>stopSceneSounds();
 $('testAmbience').onclick=()=>previewAmbience($('ambience').value,+$('ambienceGain').value);
 const board=$('board'), svg=$('boardSvg'), trackList=$('actorTracks');
 let tracks=[], held=null, actorCount=0;
 function report(at){
  board.dispatchEvent(new CustomEvent('input',{bubbles:true,detail:{at}}));
 }
 const bounds=()=>roomBounds($('worldPick').value);
 const halfWidth=()=>bounds()?.width??5;
 $('worldPick').addEventListener('input',paint);
 function depth(){return bounds()?[bounds().back,2.96]:$('space').value==='outside'?[-.8,.2]:[-1.22,2.96]}
 $('space').addEventListener('input',paint);
 function paint(){
  const [near,far]=depth();
  tracks.forEach((a,i)=>{
   const line=$('route'+i);
   if(!line)return;
   line.style.display=a.manual&&a.visible?'':'none';
   for(const k of [0,1]){
    const x=50+42*(k?a.endX:a.x)/halfWidth(),y=13+74*(Math.min(far,Math.max(near,k?a.endZ:a.z))-near)/(far-near);
    const dot=$('pin'+i+k);if(!dot)continue;
    dot.style.left=x+'%';dot.style.top=y+'%';dot.hidden=!a.visible||!a.manual;
    line.setAttribute('x'+(k+1),x);line.setAttribute('y'+(k+1),y);
   }
  });
 }
 function rebuildBoard(count){
  if(actorCount===count)return;
  actorCount=count;
  svg.innerHTML=Array.from({length:count},(_,i)=>`<line id="route${i}"/>`).join('');
  board.querySelectorAll('.pin').forEach(p=>p.remove());
  trackList.replaceChildren();
  for(let i=0;i<count;i++){
   trackList.insertAdjacentHTML('beforeend',`<div class="checks"><label><input type="checkbox" id="vis${i}"><b id="actorName${i}"></b></label>
    <label><input type="checkbox" id="manual${i}"> Recorrido</label><button type="button" id="station${i}">Fijar en A</button></div>`);
   $('vis'+i).oninput=()=>{if(tracks[i]){tracks[i].visible=$('vis'+i).checked;paint()}};
   $('manual'+i).oninput=()=>{
    const a=tracks[i];if(!a)return;
    a.manual=$('manual'+i).checked;
    if(a.manual&&a.x===a.endX&&a.z===a.endZ)a.endX=a.x+(a.x<0?1.1:-1.1);
    paint();
   };
   $('station'+i).onclick=()=>{
    const a=tracks[i];if(!a)return;
    a.manual=$('manual'+i).checked=true;a.endX=a.x;a.endZ=a.z;paint();report(0);
   };
   for(const k of [0,1]){
    const dot=document.createElement('button');dot.type='button';dot.id='pin'+i+k;dot.textContent=(i+1)+(k?'B':'A');
    dot.className='pin actor'+(i%8);board.append(dot);
    dot.onpointerdown=e=>{held=dot;dot.setPointerCapture(e.pointerId)};
    dot.onlostpointercapture=()=>{held=null};
    function update(x,z){
     const a=tracks[i];if(!a)return;
     a[k?'endX':'x']=+Math.max(-halfWidth(),Math.min(halfWidth(),x)).toFixed(2);
     const [near,far]=depth();
     a[k?'endZ':'z']=+Math.max(near,Math.min(far,z)).toFixed(2);
     paint();report(k);
    }
    dot.onpointermove=e=>{
     if(held!==dot)return;
     const r=board.getBoundingClientRect();
     const [near,far]=depth();
     update(((e.clientX-r.left)/r.width-.5)*halfWidth()/.42,near+((e.clientY-r.top)/r.height-.13)/.74*(far-near));
    };
    dot.onkeydown=e=>{
     if(!e.key.startsWith('Arrow'))return;
     e.preventDefault();
     const a=tracks[i];if(!a)return;
     update((k?a.endX:a.x)+(e.key==='ArrowRight'?.1:e.key==='ArrowLeft'?-.1:0),
      (k?a.endZ:a.z)+(e.key==='ArrowDown'?.05:e.key==='ArrowUp'?-.05:0));
    };
   }
  }
 }
 function zoom(){
  $('zoomRead').textContent=Math.round(+$('zoom').value*100)+'%';
  $('camYawRead').textContent=(+$('camYaw').value)+'°';
  $('camPitchRead').textContent=(+$('camPitch').value)+'°';
  $('camRollRead').textContent=(+$('camRoll').value)+'°';
  $('sceneShakeRead').textContent=Math.round(+$('sceneShake').value*100)+'%';
  $('blurRead').textContent=Math.round(+$('blur').value*100)+'%';
  $('sfxGainRead').textContent=Math.round(+$('sfxGain').value*100)+'%';
  $('ambGainRead').textContent=Math.round(+$('ambienceGain').value*100)+'%';
  $('timeScaleRead').textContent=(+$('timeScale').value).toFixed(2)+'×';
  $('crowdDensityRead').textContent=Math.round(+$('crowdDensity').value*100)+'%';
  $('crowdSpeedRead').textContent=(+$('crowdSpeed').value).toFixed(1)+'×';
 }
 for(const id of ['zoom','camYaw','camPitch','camRoll','sceneShake','blur','timeScale','crowdDensity','crowdSpeed','sfxGain','ambienceGain'])$(id).oninput=zoom;
 $('resetCam').onclick=()=>{
  $('zoom').value=1;$('camYaw').value=0;$('camPitch').value=0;$('camRoll').value=0;
  zoom();$('zoom').dispatchEvent(new Event('input',{bubbles:true}));
 };
 return {
  names(list){
   rebuildBoard(list.length);
   list.forEach((name,i)=>{const el=$('actorName'+i);if(el)el.textContent=(i+1)+' · '+name});
  },
  show(q){
   const n=q.blocking?.length||actorCount||2;
   rebuildBoard(n);
   for(const key of ['zone','light','transition','blurMode','move','zoom','camYaw','camPitch','camRoll','weather','filter','textStyle','sfx','ambience','timeScale','sceneShake','blur'])$(key).value=q[key]??(key==='timeScale'?1:key==='transition'?'cut':key==='blurMode'?'none':0);
   filterSounds(q.sfx??'none');$('sfxGain').value=q.sfxGain??1;$('ambienceGain').value=q.ambienceGain??1;
   $('sfxGainRead').textContent=Math.round((q.sfxGain??1)*100)+'%';
   $('ambGainRead').textContent=Math.round((q.ambienceGain??1)*100)+'%';
   $('worldPick').value=q.world??'';
   $('actionMode').value=q.actionMode??'off';
   $('actionMode').oninput();
   $('crowdOn').checked=q.crowdOn!==false;$('trafficOn').checked=q.trafficOn!==false;
   $('crowdMode').value=q.crowdMode??'normal';
   $('crowdDensity').value=q.crowdDensity??1;
   $('crowdSpeed').value=q.crowdSpeed??1;
   const cf=q.crowdFocus===undefined||q.crowdFocus===null||q.crowdFocus==='actors'?'actors':String(q.crowdFocus);
   if(![...$('crowdFocus').options].some(o=>o.value===cf))$('crowdFocus').add(new Option('Posición X = '+cf,cf));
   $('crowdFocus').value=cf;
   if(![...$('fade').options].some(o=>+o.value===q.fade))$('fade').add(new Option(q.fade+' s',q.fade));
   $('fade').value=[...$('fade').options].find(o=>+o.value===q.fade).value;
   mapPoint=Array.isArray(q.mapPoint)?[...q.mapPoint]:null;
   mapYaw=Number.isFinite(q.mapYaw)?q.mapYaw:null;
   spaces(q.space);zoom();
   tracks=Array.from({length:n},(_,i)=>{
    const a=q.blocking?.[i], slot=defaultSlot(i,n);
    return a?structuredClone(a):{visible:true,manual:false,x:slot.x,endX:slot.x,z:slot.z,endZ:slot.z};
   });
   tracks.forEach((a,i)=>{$('vis'+i).checked=a.visible;$('manual'+i).checked=a.manual});
   paint();
  },
  setSpot(mx,mz,yawDeg=null){
   mapPoint=[Math.round(Math.max(10,Math.min(796,mx))),Math.round(Math.max(10,Math.min(581,mz)))];
   mapYaw=Number.isFinite(yawDeg)?Math.round(Math.max(-180,Math.min(180,yawDeg))):null;
   $('zone').value='-1';
   $('worldPick').value='';
   spaces('outside');
   host.dispatchEvent(new Event('input',{bubbles:true}));
  },
  read(q){
   q.actionMode=$('actionMode').value;
   const [near,far]=depth();
   for(const a of tracks)for(const key of ['z','endZ'])a[key]=Math.max(near,Math.min(far,a[key]));
   paint();
   Object.assign(q,{zone:+$('zone').value,space:$('space').value,world:$('worldPick').value,mapPoint:mapPoint?[...mapPoint]:null,mapYaw:Number.isFinite(mapYaw)?mapYaw:null,light:$('light').value,transition:$('transition').value,blurMode:$('blurMode').value,blur:+$('blur').value,move:$('move').value,
    zoom:+$('zoom').value,camYaw:+$('camYaw').value,camPitch:+$('camPitch').value,camRoll:+$('camRoll').value,
    weather:$('weather').value,filter:$('filter').value,textStyle:$('textStyle').value,sfx:$('sfx').value,
    ambience:$('ambience').value,sfxGain:+$('sfxGain').value,ambienceGain:+$('ambienceGain').value,timeScale:+$('timeScale').value,
    sceneShake:+$('sceneShake').value,crowdOn:$('crowdOn').checked,
    crowdMode:$('crowdMode').value,crowdDensity:+$('crowdDensity').value,crowdSpeed:+$('crowdSpeed').value,
    crowdFocus:$('crowdFocus').value==='actors'?'actors':+$('crowdFocus').value,
    trafficOn:$('trafficOn').checked,
    fade:+$('fade').value,blocking:structuredClone(tracks)});
  }
 };
}
