import {cameraDesk} from './camera-rig.js';
import {stageControls} from './stage-controls.js';
import {screenSpec} from './sitcom.js';
import {zones,defaultSlot} from './zones.js';
import {actions,angles,expressions,props,emotes,cameraOptions,cameraTarget,cameraKeyForActor,genders,builds,ages,haircuts,facialHairs,outfits,bottoms,shoeTypes,headwears,eyewears,accessories,scene,nextSceneId} from './story.js';
import {MAX_ACTORS,makeActor,characterTemplates} from './project.js';
import {model,renderCharacterPreview} from './characters.js';
import {voiceEffects} from './dubbing.js';
import {getVoiceProfiles} from './voice-engine.js';
const $=id=>document.getElementById(id);
import {normalizeCartoon9Look,validateCartoon9Look} from './animation-lab/rig3d/cartoon9-look.js';
const keys=['name','gender','age','build','style','facialHair','outfit','bottom','shoes','headwear','eyewear','accessory','size','color','skin','hair','pants','earrings','freckles'];
const pickRandom=obj=>{const ks=Object.keys(obj);return ks[Math.floor(Math.random()*ks.length)];};
const randomPalette={
 color:['#f4ac41','#7e80ee','#28c6b5','#e36b88','#6cb85b','#e6884c','#3d6cb9','#c94c4c','#8f6ab8','#52997e','#2f3e56','#d14b6a'],
 skin:['#e4a675','#d89b72','#cf8e66','#c2815c','#a96147','#8e553e','#754230'],
 hair:['#261e2c','#352639','#4c2a24','#6b442a','#9c7244','#b8bec9','#201a24'],
 pants:['#374363','#393357','#33445e','#2f364a','#463854','#3b3a44','#263347']
};
function randomActorStyle(baseName){
 const gender=pickRandom(genders);
 const age=Math.random()<.16?'kid':Math.random()<.16?'elder':'adult';
 const build=pickRandom(builds);
 const femaleHair=['puffs','long','bob','ponytail','bun','braids','wavy','curls'];
 const maleHair=['short','buzz','curls','afro','spiky','sidepart','bald'];
 const style=gender==='female'?femaleHair[Math.floor(Math.random()*femaleHair.length)]:gender==='male'?maleHair[Math.floor(Math.random()*maleHair.length)]:pickRandom(haircuts);
 const facialHair=gender==='male'&&age!=='kid'&&Math.random()<.45?pickRandom(facialHairs):'none';
 const outfit=pickRandom(outfits);
 const bottom=outfit==='dress'?'skirt':gender==='female'&&Math.random()<.35?(Math.random()<.5?'skirt':'longSkirt'):pickRandom({pants:1,shorts:1,joggers:1});
 const shoes=gender==='female'&&Math.random()<.3?'heels':pickRandom(shoeTypes);
 const headwear=Math.random()<.38?pickRandom(headwears):'none';
 const eyewear=Math.random()<.3?pickRandom(eyewears):'none';
 const accessory=Math.random()<.45?pickRandom(accessories):'none';
 const pickC=arr=>arr[Math.floor(Math.random()*arr.length)];
 return {
  name:baseName,gender,age,build,style,facialHair,outfit,bottom,shoes,headwear,eyewear,accessory,
  cap:headwear==='cap',glasses:eyewear!=='none',
  color:pickC(randomPalette.color),skin:pickC(randomPalette.skin),
  hair:age==='elder'?'#c8cdd6':pickC(randomPalette.hair),pants:pickC(randomPalette.pants),
  earrings:gender==='female'?Math.random()<.7:Math.random()<.15,
  freckles:Math.random()<.2,
  size:age==='kid'?+(.76+Math.random()*.08).toFixed(2):+(.92+Math.random()*.18).toFixed(2)
 };
}
function menu(id,options){
 const el=$(id);el.replaceChildren();
 for(const [k,v] of Object.entries(options))el.add(new Option(v,k));
}
export function editor({refresh,seek,preview,exportScene,notify,image,onCastChange,dubbing,testNaturalVoice}){
 let items=[],selected=0,undoStack=[],redoStack=[],lastPeople=[],actorCount=0;
 const LIB_KEY='m2_char_library_v1';
 function readLib(){try{const raw=localStorage.getItem(LIB_KEY);const arr=JSON.parse(raw||'[]');return Array.isArray(arr)?arr:[]}catch{return []}}
 function writeLib(list){try{localStorage.setItem(LIB_KEY,JSON.stringify(list.slice(0,40)));}catch{}}
 function syncHistoryUi(){
  $('undoStory').hidden=!undoStack.length;
  $('redoStory').hidden=!redoStack.length;
 }
 const stage=stageControls(),desk=cameraDesk();
 const previewViews=[
  {label:'Frente',relYaw:0},
  {label:'¾ →',relYaw:.78},
  {label:'Perfil →',relYaw:Math.PI/2},
  {label:'Espalda ¾ →',relYaw:2.35},
  {label:'Espalda',relYaw:Math.PI},
  {label:'Espalda ¾ ←',relYaw:-2.35},
  {label:'Perfil ←',relYaw:-Math.PI/2},
  {label:'¾ ←',relYaw:-.78}
 ];
 let previewIndex=[];
 function tab(key){
  for(const button of $('tabs').children){
   const active=button.dataset.tab===key;
   button.classList.toggle('active',active);$(button.dataset.tab).hidden=!active;
  }
 }
 for(const button of $('tabs').children)button.onclick=()=>tab(button.dataset.tab);
 for(const [key,name] of Object.entries({wall:'Muros',roof:'Techos',accent:'Acento',sky:'Cielo',road:'Suelo'})){
  const label=document.createElement('label');label.textContent=name;
  const input=document.createElement('input');input.type='color';input.id='color-'+key;
  label.append(input);$('palette').append(label);
 }

 $('cast').innerHTML=`<div class="head"><h2>Elenco (<span id="castCount"></span>)</h2><button type="button" id="addActor">+ Personaje</button></div><div id="castList"></div>`;

 function buildActors(count){
  actorCount=count;
  while(previewIndex.length<count)previewIndex.push(0);
  previewIndex.length=count;
  $('castCount').textContent=count+' / '+MAX_ACTORS;
  $('addActor').disabled=count>=MAX_ACTORS;
  $('poses').replaceChildren();
  $('castList').replaceChildren();
  for(let i=0;i<count;i++){
   $('poses').insertAdjacentHTML('beforeend',`<div class="actor-pose"><strong id="actor${i}"></strong>
   <div class="grid"><label>Acción<select id="action${i}"></select></label><label>Orientación<select id="angle${i}"></select></label></div>
   <div class="grid"><label>Expresión<select id="expr${i}"></select></label><label>Objeto<select id="prop${i}"></select></label></div>
   <label>Ícono / Emote<select id="emote${i}"></select></label></div>`);
   menu('action'+i,actions);menu('angle'+i,angles);menu('expr'+i,expressions);menu('prop'+i,props);menu('emote'+i,emotes);
   $('castList').insertAdjacentHTML('beforeend',`<article><div class="head" style="margin-bottom:6px"><small class="actor-badge actor${i%8}">#${i+1}</small><div style="display:flex;gap:4px;flex-wrap:wrap"><button type="button" class="mini-lib" id="randActor${i}" title="Generar apariencia aleatoria" style="padding:4px 7px;font-size:11px">🎲</button><select id="tplActor${i}" aria-label="Plantilla rápida" style="width:auto;margin:0;padding:3px 6px;font-size:11px"><option value="">✨ Plantilla</option></select><button type="button" class="mini-lib" id="saveLib${i}" title="Guardar en biblioteca" style="padding:4px 7px;font-size:11px">💾</button><select id="loadLib${i}" aria-label="Cargar de biblioteca" style="width:auto;margin:0;padding:3px 6px;font-size:11px"><option value="">📚</option></select><button type="button" class="remove-actor" id="removeActor${i}" ${count<=1?'hidden':''}>Quitar</button></div></div>
   <div class="grid">
   <div class="avatar-box"><canvas id="avatar${i}" width="320" height="512"></canvas><button type="button" class="mini-angle" id="turnView${i}" title="Rotar vista del personaje">Frente</button></div>
   <div><label>Nombre · ${i+1}<input id="name${i}" maxlength="24"></label>
   <label>Género<select id="gender${i}"></select></label>
   <label>Edad<select id="age${i}"></select></label>
   <label>Complexión<select id="build${i}"></select></label></div></div>
   <div class="grid"><label>Peinado<select id="style${i}"></select></label><label>Barba / Bigote<select id="facialHair${i}"></select></label></div>
   <div class="grid"><label>Vestuario<select id="outfit${i}"></select></label><label>Prenda inferior<select id="bottom${i}"></select></label></div>
   <div class="grid"><label>Calzado<select id="shoes${i}"></select></label><label>Cabeza<select id="headwear${i}"></select></label></div>
   <div class="grid"><label>Lentes<select id="eyewear${i}"></select></label><label>Accesorio<select id="accessory${i}"></select></label></div>
   <details><summary>Cartoon9 · accesorios avanzados</summary><div class="grid"><label>Peinado detallado<select id="c9Groom${i}"><option value="">Elegir estilo</option><option value="lineup">Cerquillo dominicano</option><option value="wisps">Mechones / fade bajo</option><option value="bangs">Flequillo / fade medio</option><option value="curtain">Cortina + cola alta</option><option value="low">Cola baja</option><option value="twin">Dos colas</option><option value="braids">Trenzas y moño</option><option value="locs">Locs / fade alto</option><option value="puffs">Dos puffs</option><option value="reset">Quitar peinado detallado</option></select></label><label>Tatuaje de muestra<select id="c9Ink${i}"><option value="">Elegir motivo</option><option value="rose">Rosa antebrazo izq.</option><option value="star">Estrella antebrazo der.</option><option value="bands">Bandas antebrazo der.</option><option value="cross">Cruz rostro</option><option value="reset">Quitar tatuajes del brazo</option></select></label></div><label>Perfil JSON de accesorios (opcional)<textarea id="c9Look${i}" rows="5" placeholder='{ "capStyle": "backward", "chainLayers": 2 }'></textarea></label><button type="button" id="c9Apply${i}">Aplicar personalización</button><small id="c9Status${i}"></small></details>
   <div class="colors">${[['Ropa','color'],['Piel','skin'],['Cabello','hair'],['Inferior','pants']].map(([label,k])=>'<label>'+label+'<input type="color" id="'+k+i+'"></label>').join('')}</div>
   <div class="checks"><label><input type="checkbox" id="earrings${i}"> Aros</label><label><input type="checkbox" id="freckles${i}"> Pecas</label></div>
   <label>Estatura · <span id="height${i}"></span><input type="range" min=".72" max="1.35" step=".01" id="size${i}"></label>
   <div class="row" style="margin:4px 0"><a href="character-lab.html" target="_blank" style="font-size:11px;color:#8df1d6;text-decoration:none;border:1px solid var(--border);padding:5px 9px;border-radius:8px;background:#0d1c27">🎭 Personalizar anatomía y rostro en Laboratorio V3 →</a></div>
   <details class="voice-box"><summary>Voz / Doblaje</summary>
   <label>Perfil voz IA local<select id="voiceProfile${i}"></select></label><button type="button" id="testNatural${i}">Probar voz IA</button><label>Voz TTS del navegador<select id="voiceUri${i}"></select></label>
   <div class="grid"><label>Tono <span id="voicePitchRead${i}"></span><input type="range" min=".6" max="1.6" step=".01" id="voicePitch${i}" value="1"></label>
   <label>Velocidad <span id="voiceRateRead${i}"></span><input type="range" min=".7" max="1.4" step=".01" id="voiceRate${i}" value="1"></label></div>
   <label>Pausa tras hablar <span id="voicePauseRead${i}">0.18 s</span><input type="range" min="-.25" max="1.5" step=".02" id="voicePause${i}" value=".18"></label>
   <div class="grid"><label>Efecto de voz<select id="voiceFx${i}"></select></label>
   <label style="display:flex;align-items:flex-end"><button type="button" id="testVoice${i}" style="width:100%">▶ Probar voz</button></label></div>
   </details>
   <details><summary>Usar imagen estática</summary><input id="sprite${i}" type="file" accept="image/png,image/webp"><button type="button" id="restore${i}">Volver al personaje animado</button></details></article>`);
   menu('gender'+i,genders);menu('age'+i,ages);menu('build'+i,builds);
   menu('style'+i,haircuts);menu('facialHair'+i,facialHairs);
   menu('outfit'+i,outfits);menu('bottom'+i,bottoms);menu('shoes'+i,shoeTypes);
   menu('headwear'+i,headwears);menu('eyewear'+i,eyewears);menu('accessory'+i,accessories);
   menu('voiceFx'+i,voiceEffects);
   const tplSel=$('tplActor'+i);
   for(const [tk,tv] of Object.entries(characterTemplates))tplSel.add(new Option(tv.label,tk));
   tplSel.onchange=()=>{
    const tpl=characterTemplates[tplSel.value];tplSel.value='';if(!tpl)return;
    const cur=readCastInputs();
    cur[i]={...cur[i],...tpl,name:cur[i].name,cap:tpl.headwear==='cap',glasses:tpl.eyewear!=='none'};
    fillCastInputs(cur);names();portraits(cur);refresh();
    notify('Plantilla "'+tpl.label+'" aplicada a '+cur[i].name+'.');
   };
   $('c9Apply'+i).onclick=()=>{const value=$('c9Look'+i).value.trim();try{const raw=value?JSON.parse(value):undefined;const errors=validateCartoon9Look(raw);if(errors.length)throw Error(errors.join('; '));if(raw===undefined)delete actorMeta[i].cartoon9Look;else actorMeta[i].cartoon9Look=normalizeCartoon9Look(raw);const cur=readCastInputs();fillCastInputs(cur);names();portraits(cur);refresh();$('c9Status'+i).textContent='Look aplicado al motor';}catch(e){$('c9Status'+i).textContent='No aplicado: '+e.message;}};
   const presets={lineup:{fringe:'none',tail:'none',fade:'mid',lineup:'dominican'},wisps:{fringe:'wisps',tail:'none',fade:'low',lineup:'dominican'},bangs:{fringe:'bangs',tail:'none',fade:'mid'},curtain:{fringe:'curtain',tail:'high'},low:{fringe:'sweep',tail:'low'},twin:{fringe:'wisps',tail:'twin'},braids:{fringe:'braids',tail:'bun'},locs:{fringe:'locs',tail:'none',fade:'high'},puffs:{fringe:'none',tail:'puffs'}};
   const amendLook=(fn)=>{try{const box=$('c9Look'+i),look=box.value.trim()?JSON.parse(box.value):{};fn(look);box.value=JSON.stringify(look,null,2);$('c9Apply'+i).click();}catch(e){$('c9Status'+i).textContent='No aplicado: '+e.message;}};
   $('c9Groom'+i).onchange=()=>{const key=$('c9Groom'+i).value;$('c9Groom'+i).value='';if(!key)return;amendLook(look=>{if(key==='reset')delete look.grooming;else look.grooming={...presets[key],length:1};});};
   $('c9Ink'+i).onchange=()=>{const key=$('c9Ink'+i).value;$('c9Ink'+i).value='';if(!key)return;amendLook(look=>{if(key==='reset')look.armTattoos=[];else if(key==='cross')look.marks=[...(look.marks||[]).filter(m=>!(m.kind==='cross'&&m.x===-34)),{kind:'cross',x:-34,y:25,size:4}].slice(-10);else{const arm=key==='rose'?'left':'right';look.armTattoos=[...(look.armTattoos||[]).filter(t=>!(t.arm===arm&&t.region==='forearm')),{kind:key,arm,region:'forearm',position:.5,size:1.25}].slice(-8);}});};
   $('randActor'+i).onclick=()=>{
    const cur=readCastInputs();
    cur[i]={...cur[i],...randomActorStyle(cur[i].name)};
    fillCastInputs(cur);names();portraits(cur);refresh();
   };
   populateVoiceMenu(i);populateNaturalMenu(i);
   $('turnView'+i).onclick=()=>{previewIndex[i]=(previewIndex[i]+1)%previewViews.length;if(lastPeople.length)portraits(lastPeople);};
   $('testNatural'+i).onclick=()=>testNaturalVoice?.(i);
   $('testVoice'+i).onclick=()=>{
    const v={uri:$('voiceUri'+i).value,pitch:+$('voicePitch'+i).value,rate:+$('voiceRate'+i).value,fx:$('voiceFx'+i).value};
    dubbing?.speakTts('Hola, soy '+($('name'+i).value.trim()||'Personaje '+(i+1))+'.',v);
   };
   $('sprite'+i).onchange=()=>image(i,$('sprite'+i).files[0]);
   $('restore'+i).onclick=()=>{$('sprite'+i).value='';image(i,null)};
   $('removeActor'+i).onclick=()=>removeActor(i);
   $('saveLib'+i).onclick=()=>{
    const actor=readCastInputs()[i];if(!actor)return;
    const lib=readLib().filter(x=>x.name!==actor.name);
    lib.unshift(actor);writeLib(lib);refreshLibMenus();
    notify('Personaje "'+actor.name+'" guardado en biblioteca.');
   };
   $('loadLib'+i).onchange=()=>{
    const pick=readLib()[+$('loadLib'+i).value];
    $('loadLib'+i).value='';if(!pick)return;
    const cur=readCastInputs();cur[i]={...cur[i],...pick};
    fillCastInputs(cur);names();portraits(cur);refresh();
    notify('Personaje "'+pick.name+'" cargado de la biblioteca.');
   };
  }
  refreshLibMenus();
 }
 function refreshLibMenus(){
  const lib=readLib();
  for(let i=0;i<actorCount;i++){
   const el=$('loadLib'+i);if(!el)continue;
   el.replaceChildren(new Option('📚 Biblioteca',''),...lib.map((c,idx)=>new Option(c.name,idx)));
  }
 }

 function populateNaturalMenu(i,selectedProfile=null){
  const el=$('voiceProfile'+i);if(!el)return;
  const keep=selectedProfile??el.value??'auto';
  el.replaceChildren(new Option('Automático por personaje','auto'),...getVoiceProfiles().map(v=>new Option(v.label,v.id)));
  if(keep&&!Array.from(el.options).some(o=>o.value===keep))el.add(new Option(keep+' (no instalado)',keep));
  el.value=keep||'auto';
 }
 function populateVoiceMenu(i,selectedUri=''){
  const el=$('voiceUri'+i);if(!el)return;
  const keep=selectedUri||el.value||'';
  el.replaceChildren(new Option('Voz del sistema (automática)',''));
  const list=dubbing?.listTtsVoices?.()??[];
  for(const v of list)el.add(new Option(v.name+' ('+v.lang+')',v.voiceURI));
  el.value=[...el.options].some(o=>o.value===keep)?keep:'';
 }
 if(typeof speechSynthesis!=='undefined'){
  speechSynthesis.addEventListener?.('voiceschanged',()=>{
   for(let i=0;i<actorCount;i++)populateVoiceMenu(i);
  });
 }

 let actorMeta=[];
 function fillCastInputs(people){
  actorMeta=people.map(({id,role,personality,anatomy,face,hairConfig,silhouetteOnly,cartoon9Look,visualProfile})=>({id,role,personality,anatomy,face,hairConfig,silhouetteOnly,cartoon9Look,visualProfile}));
  people.forEach((a,i)=>{
   const normalized={
    ...a,
    headwear:a.headwear||(a.cap?'cap':'none'),
    eyewear:a.eyewear||(a.glasses?'glasses':'none'),
    gender:a.gender||'neutral',age:a.age||'adult',build:a.build||'average',
    facialHair:a.facialHair||'none',bottom:a.bottom||'pants',shoes:a.shoes||'sneakers',
    accessory:a.accessory||'none',freckles:!!a.freckles
   };
   for(const k of keys){
    const el=$(k+i);if(!el)continue;
    el[el.type==='checkbox'?'checked':'value']=normalized[k];
   }
   if($('c9Look'+i)){$('c9Look'+i).value=a.cartoon9Look?JSON.stringify(a.cartoon9Look,null,2):'';$('c9Status'+i).textContent='';}
   const v=a.voice??{uri:'',pitch:1,rate:1,fx:'none'};
   populateVoiceMenu(i,v.uri);populateNaturalMenu(i,v.profile||'auto');
   $('voicePitch'+i).value=v.pitch;$('voicePitchRead'+i).textContent=Math.round(v.pitch*100)+'%';
   $('voiceRate'+i).value=v.rate;$('voiceRateRead'+i).textContent=Math.round(v.rate*100)+'%';
   const vp=Number.isFinite(+v.pauseAfter)?+v.pauseAfter:.18;
   if($('voicePause'+i)){$('voicePause'+i).value=vp;$('voicePauseRead'+i).textContent=vp.toFixed(2)+' s';}
   $('voiceFx'+i).value=v.fx;
  });
 }
 function readCastInputs(){
  return Array.from({length:actorCount},(_,i)=>{
   const a={...actorMeta[i]};
   for(const k of keys){
    const el=$(k+i);
    a[k]=el.type==='checkbox'?el.checked:el.value;
   }
   a.size=+a.size;
   a.cap=a.headwear==='cap';
   a.glasses=a.eyewear!=='none';
   const pitch=+$('voicePitch'+i).value, rate=+$('voiceRate'+i).value;
   const pauseEl=$('voicePause'+i), pause=pauseEl?+pauseEl.value:.18;
   $('voicePitchRead'+i).textContent=Math.round(pitch*100)+'%';
   $('voiceRateRead'+i).textContent=Math.round(rate*100)+'%';
   if(pauseEl)$('voicePauseRead'+i).textContent=pause.toFixed(2)+' s';
   a.voice={uri:$('voiceUri'+i).value,profile:$('voiceProfile'+i).value||'auto',pitch,rate,fx:$('voiceFx'+i).value,...(Math.abs(pause-.18)>1e-4?{pauseAfter:+pause.toFixed(3)}:{})};
   return a;
  });
 }

 function addActor(){
  if(actorCount>=MAX_ACTORS)return;
  try{validate();}catch{}
  const current=readCastInputs();
  const nextCount=current.length+1;
  current.push(makeActor(current.length));
  items.forEach(q=>{
   q.actions.push('auto');
   q.angles.push('auto');
   q.expressions??=[];q.expressions.push('auto');
   q.props??=[];q.props.push('none');
   q.emotes??=[];q.emotes.push('none');
   const slot=defaultSlot(nextCount-1,nextCount);
   q.blocking.push({visible:true,manual:false,x:slot.x,endX:slot.x,z:slot.z,endZ:slot.z});
  });
  onCastChange?.('add',nextCount-1);
  buildActors(nextCount);
  fillCastInputs(current);
  names();portraits(current);display();
  refresh();
 }

 function removeActor(idx){
  if(actorCount<=1)return;
  try{validate();}catch{}
  const current=readCastInputs();
  current.splice(idx,1);
  previewIndex.splice(idx,1);
  const nextCount=current.length;
  items.forEach(q=>{
   q.actions.splice(idx,1);
   q.angles.splice(idx,1);
   q.expressions?.splice(idx,1);
   q.props?.splice(idx,1);
   q.emotes?.splice(idx,1);
   q.blocking.splice(idx,1);
   if(q.speaker===idx)q.speaker=-1;
   else if(q.speaker>idx)q.speaker--;
   if(q.rig?.follow===idx)q.rig.follow=-2;
   else if(q.rig?.follow>idx)q.rig.follow--;
   const target=cameraTarget(q.camera,nextCount+1);
   if(target===idx)q.camera='auto';
   else if(target>idx)q.camera=cameraKeyForActor(target-1);
  });
  onCastChange?.('remove',idx);
  buildActors(nextCount);
  fillCastInputs(current);
  names();portraits(current);display();
  refresh();
 }

 $('addActor').onclick=addActor;

 function names(){
  const who=$('speaker').value,cam=$('camera').value;
  const list=Array.from({length:actorCount},(_,i)=>$('name'+i).value.trim()||'Personaje '+(i+1));
  stage.names(list);desk.names(list);
  list.forEach((name,i)=>$('actor'+i).textContent=name);
  const speakerOpts={'-1':'Narración'};
  list.forEach((name,i)=>{speakerOpts[i]=name;});
  menu('speaker',speakerOpts);
  const camOpts=cameraOptions(list);
  menu('camera',camOpts);
  $('speaker').value=Object.hasOwn(speakerOpts,who)?who:'-1';
  $('camera').value=Object.hasOwn(camOpts,cam)?cam:'auto';
 }
 function portraits(people){
  lastPeople=people;
  people.forEach((p,i)=>{
   if(!$('avatar'+i))return;
   const hScale=p.anatomy?.height??p.size;
   $('height'+i).textContent=Math.round(hScale*100)+' %';
   const view=previewViews[previewIndex[i]??0];
   $('turnView'+i).textContent='↻ '+view.label;
   const ctx=$('avatar'+i).getContext('2d');
   renderCharacterPreview(ctx,p,i,{t:.2,relYaw:view.relYaw,action:'idle',mode:'full'});
  });
 }
 function timeline(){
  $('timeline').replaceChildren();
  items.forEach((q,i)=>{
   const b=document.createElement('button'),label=document.createElement('small');
   const hasDub=dubbing?.getClip(q.id);
   label.textContent=(hasDub?'🎙 ':'')+(i+1)+'  ·  '+q.start+'–'+q.end+' s';
   const site=zones[q.zone];
   const info=site?site.short+(q.space==='outside'?' · Ext.':q.space==='kitchen'?' · Cocina':' · '+site.room):'';
   if(info){const small=document.createElement('small');small.textContent=info;b.append(small)}
   b.append(label,q.text||'Sin diálogo');b.classList.toggle('active',i===selected);
   b.onclick=()=>{selected=i;tab('story');display();seek(q.start+Math.min(q.fade,(q.end-q.start)*.45))};
   $('timeline').append(b);
  });
  const strip=$('timeline'),button=strip.children[selected];
  if(button){
   const offset=button.getBoundingClientRect().left-strip.getBoundingClientRect().left;
   if(offset<0||offset+button.offsetWidth>strip.clientWidth)strip.scrollLeft+=offset;
  }
 }
 function updateDubUi(){
  const q=items[selected];if(!q||!dubbing)return;
  const clip=dubbing.getClip(q.id);
  const rec=dubbing.isRecording();
  $('dubRec').textContent=rec?'⏹ Detener':'🎤 Grabar';
  $('dubRec').classList.toggle('recording',rec);
  $('dubInfo').textContent=rec?'Grabando voz…':clip?`Clip: ${clip.name} (${clip.duration.toFixed(2)} s · lip-sync activo)`:'Sin clip de voz (usa micrófono, audio o TTS)';
  $('dubFit').disabled=!clip;
  $('dubClear').disabled=!clip;
  $('voiceGain').value=q.voiceGain??1;
  $('voiceGainRead').textContent=Math.round((q.voiceGain??1)*100)+'%';
 }
 $('dubRec').onclick=async()=>{
  const q=items[selected];if(!q||!dubbing)return;
  try{
   if(dubbing.isRecording()){
    const clip=await dubbing.stopRecord();
    if(clip)notify('Voz grabada ('+clip.duration.toFixed(2)+' s).');
    updateDubUi();timeline();refresh();
   }else{
    await dubbing.startRecord(q.id);
    updateDubUi();notify('Grabando micrófono para escena '+(selected+1)+'…');
   }
  }catch(e){notify(e.message);updateDubUi();}
 };
 $('dubPick').onclick=()=>$('dubFile').click();
 $('dubFile').onchange=async()=>{
  const q=items[selected], f=$('dubFile').files[0];
  $('dubFile').value='';if(!q||!f||!dubbing)return;
  try{
   const clip=await dubbing.loadClip(q.id,f);
   notify('Audio vinculado a escena '+(selected+1)+' ('+clip.duration.toFixed(2)+' s).');
   updateDubUi();timeline();refresh();
  }catch(e){notify('No se pudo cargar el audio: '+e.message);}
 };
 $('dubPlay').onclick=()=>{
  const q=items[selected];if(!q||!dubbing)return;
  dubbing.stopPlayback();
  const sp=+$('speaker').value;
  const voice=sp>=0?readCastInputs()[sp]?.voice:{};
  if(dubbing.getClip(q.id)){
   dubbing.playClip(q.id,voice,+$('voiceGain').value,0);
  }else if($('dialogue').value.trim()){
   dubbing.speakTts($('dialogue').value.trim(),voice);
  }else{notify('Escribe diálogo o graba/sube un clip de voz primero.');}
 };
 $('dubFit').onclick=()=>{
  const q=items[selected], clip=q?dubbing?.getClip(q.id):null;
  if(!clip)return;
  const sp=+$('speaker').value;
  const pitch=clip.generated?1:sp>=0?(+$('voicePitch'+sp).value||1):1;
  const pause=sp>=0&&$('voicePause'+sp)?+$('voicePause'+sp).value:.18;
  const dur=+Math.max(.35,clip.duration/pitch+pause).toFixed(2);
  const delta=dur-(q.end-q.start);
  if(q.start+dur>600){notify('Excede 600 s.');return;}
  q.end=+(q.start+dur).toFixed(2);
  for(const next of items.slice(selected+1)){
   next.start=+(next.start+delta).toFixed(2);
   next.end=+(next.end+delta).toFixed(2);
  }
  const total=items.at(-1)?.end??q.end;
  $('duration').value=Math.min(600,Math.max(5,+total.toFixed(2)));
  display();refresh(q.start);notify('Duración ajustada al clip ('+dur+' s).');
 };
 $('dubClear').onclick=()=>{
  const q=items[selected];if(!q||!dubbing)return;
  dubbing.removeClip(q.id);updateDubUi();timeline();refresh();notify('Clip de voz eliminado.');
 };
 $('voiceGain').oninput=()=>{$('voiceGainRead').textContent=Math.round(+$('voiceGain').value*100)+'%';};

 function display(){
  const q=items[selected];$('director').hidden=!q;desk.load(q,selected);
  if(q){
   $('sceneNumber').textContent='Escena '+(selected+1)+' de '+items.length;
   for(const key of ['start','end','camera','speaker'])$(key).value=q[key];
   for(const key of ['poseSeconds','faceSeconds']){
    $(key).value=q[key];$(key+'Read').textContent=+q[key]?q[key]+' s':'Corte';
   }
   stage.show(q);$('dialogue').value=q.text;
   $('screenJSON').value=q.screen?JSON.stringify(q.screen,null,2):'';
   for(let i=0;i<actorCount;i++){
    $('action'+i).value=q.actions[i]??'auto';
    $('angle'+i).value=q.angles[i]??'auto';
    $('expr'+i).value=q.expressions?.[i]??'auto';
    $('prop'+i).value=q.props?.[i]??'none';
    $('emote'+i).value=q.emotes?.[i]??'none';
   }
   updateDubUi();
  }
  timeline();
 }
 function validate(){
  const q=items[selected];
  if(!q)return;
  const a=+$('start').value,b=+$('end').value;
  if(!$('start').value||!(b>a&&a>=0&&b<=600))throw Error('Usa un intervalo válido entre 0 y 600 segundos.');
  if(a<items[selected-1]?.end||b>items[selected+1]?.start)throw Error('El intervalo se superpone con otra escena.');
  if(b>q.end&&b>+$('duration').value)$('duration').value=b;
  const screenText=$('screenJSON').value.trim();
  const screen=screenText?JSON.parse(screenText):null;
  if(screenText&&!screenSpec(screen))throw Error('Usa chat, notification, call, post, tv o videoCall en type.');
  q.screen=screenSpec(screen);
  stage.read(q);desk.save(q);
  Object.assign(q,{start:a,end:b,text:$('dialogue').value,speaker:+$('speaker').value,camera:$('camera').value,
   poseSeconds:+$('poseSeconds').value,faceSeconds:+$('faceSeconds').value,
   voiceGain:+$('voiceGain').value,
   actions:Array.from({length:actorCount},(_,i)=>$('action'+i).value),
   angles:Array.from({length:actorCount},(_,i)=>$('angle'+i).value),
   expressions:Array.from({length:actorCount},(_,i)=>$('expr'+i).value),
   props:Array.from({length:actorCount},(_,i)=>$('prop'+i).value),
   emotes:Array.from({length:actorCount},(_,i)=>$('emote'+i).value)});
 }
 $('director').oninput=e=>{
  if(e.target.type==='number')return;
  if(['poseSeconds','faceSeconds'].includes(e.target.id))$(e.target.id+'Read').textContent=+e.target.value?e.target.value+' s':'Corte';
  edit(e);
 };
 function edit(e){
  try{
   validate();timeline();
   const q=items[selected],at=e?.detail?.at;
   const edge=Math.min(.45,q.fade/(q.end-q.start));
   const u=at===1?.999-edge:at===0?edge:e?.target.id==='move'?.5:Math.min(.5,(q.fade+.25)/(q.end-q.start));
   refresh(q.start+(q.end-q.start)*u);
  }
  catch(e){notify(e.message)}
 }
 $('start').onchange=$('end').onchange=edit;
 $('viewScene').onclick=()=>{if(refresh())preview(items[selected])};
 $('exportScene').onclick=()=>{if(refresh()&&items[selected])exportScene?.(items[selected])};
 $('cast').oninput=e=>{if(e.target.type!=='file'){names();refresh()}};
 $('world').onchange=e=>{if(e.target.type!=='file')refresh()};
 function snapshot(){
  return {items:structuredClone(items),selected,duration:$('duration').value,title:$('title').value,demo:$('demo').checked};
 }
 function restoreSnap(snap){
  ({items,selected}=snap);$('duration').value=snap.duration;$('title').value=snap.title;$('demo').checked=snap.demo;
  syncHistoryUi();display();refresh(items[selected]?.start??0);
 }
 function mutate(fn){
  try{
   validate();
   const old=snapshot();
   if(fn()===false)return;
   undoStack.push(old);if(undoStack.length>30)undoStack.shift();
   redoStack.length=0;syncHistoryUi();display();refresh(items[selected]?.start??0);
  }catch(e){notify(e.message)}
 }
 function add(copy){
  const start=items.at(-1)?.end??0;
  if(start>=600)throw Error('El proyecto llegó a 600 s. Acorta la última escena.');
  const q=copy?structuredClone(items[selected]):null;
  const end=Math.min(600,+(start+(q?q.end-q.start:3)).toFixed(3));
  const previous=items[selected];
  const base=scene(previous?{zone:previous.zone,world:previous.world,space:previous.space,mapPoint:previous.mapPoint,mapYaw:previous.mapYaw,light:previous.light,weather:previous.weather,filter:previous.filter,textStyle:previous.textStyle,blocking:previous.blocking.map(a=>({...a,x:a.endX,z:a.endZ}))}:{},actorCount);
  const created={...(q??{...base,text:''}),id:nextSceneId(),start,end};
  if(q&&dubbing)dubbing.copyClip(q.id,created.id);
  items.push(created);
  selected=items.length-1;$('duration').value=Math.max(+$('duration').value,end);
 }
 $('importScript').onclick=()=>mutate(()=>{
  const raw=$('scriptText').value.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(!raw.length)throw Error('Escribe al menos una línea de guion.');
  const castNames=Array.from({length:actorCount},(_,i)=>$('name'+i).value.trim().toLowerCase());
  const built=[];let cursor=0;
  for(const line of raw){
   if(cursor>=298)break;
   const m=line.match(/^([^:]{1,24}):\s*(.+)$/);
   let speaker=-1, text=line, textStyle='subtitle';
   if(m){
    const who=m[1].trim().toLowerCase();
    const idx=castNames.findIndex(n=>n&&(n===who||n.startsWith(who)));
    if(idx>=0){speaker=idx;text=m[2].trim();}
    else if(who==='cartel'||who==='titulo'||who==='título'){textStyle='card';text=m[2].trim();}
    else if(who==='narrador'||who==='narracion'||who==='narración'){text=m[2].trim();}
   }
   const dur=Math.min(6,Math.max(2.2,+(1.5+text.length*.045).toFixed(2)));
   const end=Math.min(300,+(cursor+dur).toFixed(2));
   const base=scene({speaker,textStyle,camera:speaker>=0?'duo':'wide'},actorCount);
   built.push({...base,start:cursor,end,text});
   cursor=end;
  }
  items=built;selected=0;$('demo').checked=false;$('duration').value=Math.max(5,Math.ceil(cursor));
  $('scriptImport').open=false;
 });
 $('addScene').onclick=()=>mutate(()=>add(false));
 $('copyScene').onclick=()=>mutate(()=>add(true));
 $('removeScene').onclick=()=>mutate(()=>{
  if(!items.length)return false;
  const [old]=items.splice(selected,1),gap=old.end-old.start;
  for(const q of items.slice(selected)){
   q.start=+(q.start-gap).toFixed(4);q.end=+(q.end-gap).toFixed(4);
  }
  const lastEnd=items.at(-1)?.end??5;
  $('duration').value=Math.max(5,lastEnd,+(+$('duration').value-gap).toFixed(4));
  selected=Math.max(0,selected-1);
 });
 for(const [id,delta] of [['earlier',-1],['later',1]])$(id).onclick=()=>mutate(()=>{
  const other=selected+delta;
  if(!items[other])return false;
  const a=items[selected],b=items[other];
  items[selected]={...b,start:a.start,end:a.end};items[other]={...a,start:b.start,end:b.end};selected=other;
 });
 $('newStory').onclick=()=>mutate(()=>{
  items=[];selected=0;$('title').value='';$('duration').value=5;$('demo').checked=false;add(false);items[0].end=5;
 });
 $('undoStory').onclick=()=>{
  if(!undoStack.length)return;
  redoStack.push(snapshot());
  restoreSnap(undoStack.pop());
 };
 $('redoStory').onclick=()=>{
  if(!redoStack.length)return;
  undoStack.push(snapshot());
  restoreSnap(redoStack.pop());
 };
 window.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;
  if(e.key.toLowerCase()==='z'&&!e.shiftKey&&undoStack.length){e.preventDefault();$('undoStory').click();}
  else if((e.key.toLowerCase()==='y'||(e.key.toLowerCase()==='z'&&e.shiftKey))&&redoStack.length){e.preventDefault();$('redoStory').click();}
 });
 function splitAt(time){
  const t=+time.toFixed(2);
  const idx=items.findIndex(q=>t>q.start+.2&&t<q.end-.2);
  if(idx<0){notify('Coloca el cursor dentro de una escena (al menos a 0.2 s del borde).');return false;}
  mutate(()=>{
   const a=items[idx];
   const nextSpeaker=a.speaker>=0?(a.speaker+1)%actorCount:0;
   let nextCam=a.camera;
   const target=cameraTarget(a.camera,actorCount);
   if(target>=0)nextCam=cameraKeyForActor(nextSpeaker);
   const b={...structuredClone(a),id:nextSceneId(),start:t,end:a.end,speaker:nextSpeaker,camera:nextCam,text:''};
   a.end=t;
   items.splice(idx+1,0,b);
   selected=idx+1;
  });
  return true;
 }
 function autoCutFromAudio(){
  const master=dubbing?.getMaster();
  if(!master){notify('Primero carga un audio viral.');return;}
  const segs=dubbing.detectSegments();
  if(!segs.length){notify('No se detectaron segmentos en el audio.');return;}
  const shots=['duo','one','two','diagLeft','diagRight'];
  mutate(()=>{
   items=segs.map((seg,i)=>{
    const sp=i%actorCount;
    const cam=actorCount>=2?(i===0?'duo':cameraKeyForActor(sp)):shots[i%shots.length];
    return {...scene({speaker:sp,camera:cam},actorCount),start:seg.start,end:seg.end,text:''};
   });
   selected=0;
   $('demo').checked=false;
   $('duration').value=Math.min(300,Math.max(5,+Math.min(300,master.duration).toFixed(2)));
  });
  notify('Audio dividido automáticamente en '+segs.length+' escenas listas para actuar.');
 }
 return {portraits,splitAt,autoCutFromAudio,refreshVoiceMenus(){for(let i=0;i<actorCount;i++)populateNaturalMenu(i);},
  getSelectedScene(){return items[selected]??null;},
  setExploreSpot(mx,mz,yawDeg){
   if(!items[selected])return false;
   $('setting').value='laia';
   stage.setSpot(mx,mz,yawDeg);
   return true;
  },
  show(p){
  items=structuredClone(p.captions);selected=0;undoStack.length=0;redoStack.length=0;syncHistoryUi();
  buildActors(p.characters.length);
  fillCastInputs(p.characters);
  names();portraits(p.characters);display();
 },read(raw){
  validate();
  if(+$('duration').value<(items.at(-1)?.end??0))throw Error('Acorta las escenas antes de reducir la duración.');
  raw.captions=items;
  raw.characters=readCastInputs();
 },mark(index){Array.from($('timeline').children).forEach((b,i)=>b.classList.toggle('playing',i===index))}};
}
