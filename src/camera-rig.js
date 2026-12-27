// Orbit around an explicit point, or follow a moving subject with a local offset.
const fields={
 yaw:['Giro',-180,180,1,0,'°'],pitch:['Elevación',-38,83,1,6,'°'],
 radius:['Distancia',1,21,.05,6.5,''],fov:['Campo visual',20,90,1,44,'°'],
 x:['Centro X',-10,10,.05,0,''],y:['Altura',.15,6,.05,1.55,''],
 z:['Fondo Z',-5,8,.05,-.3,''],roll:['Inclinación',-30,30,1,0,'°']
};
function frame(raw){
 const out={};
 for(const [k,[,lo,hi,,base]] of Object.entries(fields)){
  const n=Number(raw?.[k]);
  out[k]=Number.isFinite(n)?Math.max(lo,Math.min(n,hi)):base;
 }
 return out;
}
export function rig(raw,count=2){
 const follow=Number(raw?.follow);
 return {fit:raw?.fit===true,a:frame(raw?.a),b:frame(raw?.b??raw?.a),animate:raw?.animate===true,
  follow:Number.isInteger(follow)&&follow>=-1&&follow<count?follow:-2};
}
export function evaluateRig(data,actors,u){
 const q={},p=data.animate?u:0;
 for(const key in fields){
  let delta=data.b[key]-data.a[key];
  if(key==='yaw'&&Math.abs(delta)>180)delta-=Math.sign(delta)*360;
  q[key]=data.a[key]+delta*p;
 }
 const target=actors[data.follow],visible=actors.filter(a=>a.visible);
 if(target){q.x+=target.x;q.z+=target.z;q.y+=target.jump}
 else if(data.follow===-1&&visible.length){
  q.x+=visible.reduce((n,a)=>n+a.x,0)/visible.length;
  q.z+=visible.reduce((n,a)=>n+a.z,0)/visible.length;
 }
 const r=Math.PI/180,d=q.radius*Math.cos(q.pitch*r);
 return {pos:[q.x+d*Math.sin(q.yaw*r),Math.max(.28,q.y+q.radius*Math.sin(q.pitch*r)),q.z+d*Math.cos(q.yaw*r)],
  look:[q.x,q.y,q.z],roll:q.roll*r,fov:q.fov};
}
export function cameraDesk(){
 const $=id=>document.getElementById(id);
 const canvas=$('preview'),stage=canvas.parentElement;
 stage.insertAdjacentHTML('beforebegin',`
  <div id="rigBar"><button id="toggleRig">Cámara libre</button><span id="rigScene"></span>
   <div id="rigTools" hidden><button id="orbitMode">Girar</button><button id="panMode">Reencuadrar</button>
   <button id="switchEnds">Invertir A/B</button></div>
  </div>`);
 stage.insertAdjacentHTML('afterend',`<div id="rigPanel" hidden>
  <div class="rigRow">
   <button id="keyA">A · Inicio</button><button id="keyB">B · Final</button>
   <label><input type="checkbox" id="animateRig"> Animar A → B</label>
   <label><input type="checkbox" id="rigFit"> Mantener elenco en cuadro</label>
   <select aria-label="Objetivo de cámara" id="rigFollow"></select>
   <select aria-label="Encuadres rápidos" id="rigAngles"><option value="">Encuadres rápidos</option>
    <option value="front">Frente</option><option value="side">Perfil</option><option value="reverse">Contraplano</option>
    <option value="floor">A ras del suelo</option><option value="top">Desde arriba</option>
    <option value="detail">Detalle</option><option value="street">Esquina</option>
   </select>
  </div>
  <div class="rigFields">${Object.entries(fields).map(([k,[title,lo,hi,step]])=>`<label>${title} <output id="out-${k}"></output>
   <input type="range" id="rig-${k}" min="${lo}" max="${hi}" step="${step}"></label>`).join('')}</div>
  <div class="note">Arrastra sobre la imagen para girar. Usa Mayús o Reencuadrar para desplazar el centro y la rueda para acercarte. El plano libre usa sus propios ajustes.</div>
 </div>`);
 let data=rig(),key='a',pan=false,drag,active=false,previous='duo',count=2;
 const current=()=>data[key];
 function show(){
  $('rigTools').hidden=$('rigPanel').hidden=!active;
  $('presetMoves').hidden=$('camFine').hidden=active;
  $('toggleRig').classList.toggle('active',active);
  $('toggleRig').textContent=active?'Volver al plano':'Cámara libre';
  $('rigBar').hidden=$('director').hidden;
  stage.classList.toggle('orbiting',active);
  $('rigFit').checked=data.fit;
  $('animateRig').checked=data.animate;$('rigFollow').value=data.follow;
  for(const [id,on] of [['orbitMode',!pan],['panMode',pan],['keyA',key==='a'],['keyB',key==='b']])$(id).classList.toggle('active',on);
  for(const [k,[,,,,,unit]] of Object.entries(fields)){
   $('rig-'+k).value=current()[k];$('out-'+k).textContent=+current()[k].toFixed(2)+unit;
  }
 }
 function commit(){
  if($('export').disabled||$('director').hidden)return;
  data[key]=frame(current());show();
  $('camera').dispatchEvent(new CustomEvent('input',{bubbles:true,detail:{at:key==='b'?1:0}}));
 }
 $('toggleRig').onclick=()=>{
  if(!active){
   previous=$('camera').value;
   if(canvas.height>canvas.width&&data.a.radius===6.5&&!data.animate)data.fit=true;
  }
  $('camera').value=active?previous:'free';key='a';active=!active;commit();
 };
 function end(on){
  if(on&&!data.animate)data.b={...data.a};
  data.animate=on;key=on?'b':'a';commit();
 }
 $('rigFit').onchange=()=>{data.fit=$('rigFit').checked;commit()};
 $('keyA').onclick=()=>{key='a';commit()};
 $('keyB').onclick=()=>end(true);
 $('animateRig').onchange=()=>end($('animateRig').checked);
 $('switchEnds').onclick=()=>{if(data.animate){[data.a,data.b]=[data.b,data.a];commit()}};
 $('rigFollow').onchange=()=>{
  data.follow=+$('rigFollow').value;
  for(const q of [data.a,data.b]){q.x=0;q.z=data.follow===-2?-.3:0}
  commit();
 };
 $('orbitMode').onclick=()=>{pan=false;show()};
 $('panMode').onclick=()=>{pan=true;show()};
 for(const k in fields)$('rig-'+k).oninput=()=>{current()[k]=+$('rig-'+k).value;commit()};
 $('rigAngles').onchange=()=>{
  const preset={front:[0,5,6.5],side:[76,6,6],reverse:[164,8,7],floor:[-21,-13,5.4],top:[28,69,10],detail:[-15,0,2.5],street:[-52,21,11]}[$('rigAngles').value];
  if(!preset)return;
  if($('rigAngles').value==='detail')data.fit=false;
  const [yaw,pitch,radius]=preset;
  data[key]=frame({yaw,pitch,radius:canvas.width<canvas.height?radius*1.5:radius,y:radius===2.5?1.99:1.55,z:data.follow===-2?-.3:0});
  $('rigAngles').value='';commit();
 };
 canvas.addEventListener('pointerdown',e=>{
  if(!active||$('export').disabled)return;
  canvas.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,q:{...current()},move:pan||e.shiftKey};
 });
 canvas.addEventListener('lostpointercapture',()=>drag=null);
 canvas.addEventListener('pointermove',e=>{
  if(!active||!drag||!canvas.hasPointerCapture(e.pointerId))return;
  const dx=(e.clientX-drag.x)/canvas.clientWidth,dy=(e.clientY-drag.y)/canvas.clientHeight;
  const q=drag.q,a=q.yaw*Math.PI/180;
  if(drag.move){
   const span=2*q.radius*Math.tan(q.fov*Math.PI/360);
   const slide=dx*span*canvas.width/canvas.height;
   current().x=q.x-slide*Math.cos(a);current().z=q.z+slide*Math.sin(a);current().y=q.y+dy*span;
  }else{current().yaw=((q.yaw-280*dx+540)%360+360)%360-180;current().pitch=q.pitch+100*dy}
  commit();
 });
 canvas.addEventListener('wheel',e=>{
  if(!active||$('export').disabled)return;
  e.preventDefault();current().radius*=Math.exp(Math.sign(e.deltaY)*.077);commit();
 },{passive:false});
 return {
  names(list){
   count=list.length;
   $('rigFollow').replaceChildren(new Option('Centro fijo','-2'),new Option('Seguir grupo','-1'),...list.map((n,i)=>new Option('Seguir a '+n,i)));
   if(data.follow>=count)data.follow=-2;
   $('rigFollow').value=data.follow;
  },
  load(q,i){
   if(!q){active=false;$('rigBar').hidden=$('rigPanel').hidden=true;stage.classList.remove('orbiting');return}
   key='a';data=rig(q.rig,count);active=q.camera==='free';previous=active?'duo':q.camera;
   $('rigScene').textContent='Escena '+(i+1);show();
  },
  save(q){
   active=$('camera').value==='free';q.rig=structuredClone(data);
   if(!active)previous=$('camera').value;
   show();
  }
 };
}
