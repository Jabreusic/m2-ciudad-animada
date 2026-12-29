import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {getSetAnchors} from '../src/anchors.js';
import {stageSolids,walkRoute} from '../src/stage-solids.js';
import {buildLocationBundle,UNIVERSE_LOCATIONS} from '../src/universe-locations.js';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {evaluateInteractionTracks} from '../src/animation-lab/rig3d/interaction-track.js';
import {validateProject} from '../src/schema.js';

const demo=JSON.parse(fs.readFileSync(new URL('../demos/ciwa-comedor.json',import.meta.url)));
const rooms=['casaCrisExt','casaCiwaExt','restauranteExt','casaCiwaInt','casaCrisInt','restauranteComedor','restauranteCocina','restauranteAlmacen'];
const props=world=>buildLocationBundle(UNIVERSE_LOCATIONS.find(l=>l.spaces.some(s=>s.world===world)).id).objects.filter(o=>o.world===world);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
test('Recorridos entre todas las marcas con puertas abiertas y cerradas',t=>{
 let count=0,marks=0;
 const misses=new Set();
 for(const world of rooms)for(const opening of [0,1]){
  const objects=new Map(props(world).map(o=>[o.id,{...o,opening}]));
  const targets=getSetAnchors({world},{objects}).filter(a=>a.mode!=='lie');
  const seats=targets.filter(a=>a.mode==='sit');
  const boxes=stageSolids({world},{objects});
  if(!opening)marks+=targets.length;
  for(const a of [...targets,{x:-4,z:2},{x:0,z:2},{x:4,z:2}])for(const b of targets){
   if(a===b)continue;
   for(let i=1;i<12;i++){
    const p=walkRoute(a,b,i/12,boxes,.39,seats);
    assert.ok(p.z>=-3.811&&Math.abs(p.x)<8.3,world+' fuera de sala');
    for(const o of boxes){
     if(p.support===o)continue;
     const dx=p.x-o.x,dz=p.z-o.z;
     assert.ok(Math.abs(dx*o.c-dz*o.s)>=o.w+.38999||Math.abs(dx*o.s+dz*o.c)>=o.d+.38999,
      world+' '+a.id+' a '+b.id+' choca con '+o.id);
    }
   }
   const end=walkRoute(a,b,1,boxes,.39,seats);
   if(distance(end,b)>.001)misses.add(world+' '+b.id+' '+opening);
   count++;
  }
 }
 t.diagnostic(marks+' marcas, '+count+' trayectos');
 assert.deepEqual([...misses],[]);
});
test('Las marcas del fondo sobreviven al guardado, tanto en recorridos como en capas',()=>{
 for(const world of rooms){
  const objects=props(world);
  const targets=getSetAnchors({world},{objects:new Map(objects.map(o=>[o.id,o]))});
  for(const a of targets.filter(a=>a.mode!=='lie')){
   const blocking=[{manual:true,x:0,z:2,endX:a.x,endZ:a.z}];
   const p=normalize({...demo,metadata:{},objects,captions:[{start:0,end:9,world,blocking}],
    events:[{type:'actorLayer',start:0,end:6,actor:0,moveFrom:[0,2],moveTo:[a.x,a.z]}]});
   const saved=normalize(JSON.parse(JSON.stringify(p)));
   const mark=saved.captions[0].blocking[0];
   assert.ok(distance({x:mark.endX,z:mark.endZ},a)<.001,a.id);
   assert.ok(distance(direction(saved,7).actors[0],a)<.002,a.id);
  }
 }
});
test('El vaso sigue a Ciwa entre las mesas y permanece donde lo deja',()=>{
 assert.deepEqual(validateProject(demo).warnings,[]);
 const p=normalize(demo);
 let last;
 for(let i=0;i<216;i++){
  const t=i/24,scene=direction(p,t),a=scene.actors[0],v=evaluateInteractionTracks(p,scene,t).visuals.get('vaso_comedor_1');
  if(last){
   assert.ok(distance(a,last.a)<.075,'paso '+t);
   assert.ok(Math.hypot(distance(v,last.v),v.y-last.v.y)<.12,'vaso '+t);
  }
  if(t>=3.15&&t<=6.55)assert.ok(Math.abs(v.x-a.x+.45)<1e-6);
  if(t>=8)assert.ok(distance(v,scene.worldState.objects.get('vaso_comedor_1'))<1e-6);
  last={a,v};
 }
});
test('La registradora protege el cambio, lo desplaza y permite devolverlo al abrir',()=>{
 const world='restauranteComedor',id='registradora_rest',cash='cambio_rest';
 const events=[
  ['retrieve',.5,cash],['open',1,id],['retrieve',2,cash],['close',2.2,id],
  ['store',3,cash],['open',4,id],['store',5,cash],['close',6,id]
 ].map(([type,start,objectId])=>({type,start,objectId,actor:0,...(type==='store'?{containerId:id}:{})}));
 const p=normalize({...demo,metadata:{},events,objects:props(world)});
 const at=t=>direction(p,t).worldState.objects.get(cash);
 const view=t=>evaluateInteractionTracks(p,direction(p,t),t).visuals.get(cash);
 assert.equal(at(.9).state,'stored');
 assert.equal(view(.9).visible,false);
 assert.ok(view(1.7).z<view(1.25).z);
 assert.equal(at(3.6).owner,0);
 assert.equal(at(5.5).containerId,id);
 assert.equal(view(6.8).visible,false);
 assert.equal(distance(view(1.7),view(5.5)),0);
});
test('Al retirar un vaso, el siguiente conserva su lugar en la gaveta',()=>{
 const world='casaCiwaInt',objects=props(world);
 objects.push({id:'segundo',type:'glass',world,containerId:'gaveta_ciwa'});
 const p=normalize({...demo,metadata:{},objects,captions:[{world,start:0,end:9}],events:[
  {type:'open',actor:0,start:1,objectId:'gaveta_ciwa'},
  {type:'retrieve',actor:0,start:2,objectId:'vaso_ciwa'}]});
 const at=t=>evaluateInteractionTracks(p,direction(p,t),t).visuals.get('segundo');
 assert.equal(at(1.8).visible,true);
 assert.equal(distance(at(1.8),at(2.3)),0);
});

test('Ciwa llega al pomo, cruza la fachada y sigue visible en el interior',()=>{
 const raw=JSON.parse(fs.readFileSync(new URL('../demos/ciwa-exterior.json',import.meta.url)));
 assert.deepEqual(validateProject(raw).errors,[]);
 const p=normalize(raw);
 let last;
 for(let i=0;i<240;i++){
  const t=i/24,s=direction(p,t),a=s.actors[0],d=s.worldState.objects.get('puerta_ciwa_ext');
  if(last&&i!==168)assert.ok(distance(a,last)<.1,'salto en '+t);
  if(t<6.95||t>=7)assert.ok(a.visible,'visibilidad en '+t);
  if(t<7&&Math.abs(a.z-d.z)<.35)assert.ok(d.opening>.99);
  if(t>=7)assert.equal(s.worldState.doorWalks.has(0),false);
  last=a;
 }
 const s=direction(p,4.95);
 const contact=evaluateInteractionTracks(p,s,4.95).contacts.get(0)[0];
 assert.equal(contact.weight,1);
 assert.ok(distance(contact.center,{x:.36,z:-3.43})<1e-5);
 assert.equal(direction(p,6.99).worldState.objects.get('puerta_ciwa_ext').opening,0);
});
test('Ambos bancos y las dos sillas de terraza se alcanzan con soporte',()=>{
 let count=0;
 for(const world of rooms.filter(w=>w.endsWith('Ext'))){
  const objects=new Map(props(world).map(o=>[o.id,o]));
  const seats=getSetAnchors({world},{objects}).filter(a=>a.mode==='sit');
  const boxes=stageSolids({world},{objects});
  for(const seat of seats){
   const p=walkRoute({x:0,z:2},seat,1,boxes,.39,seats);
   assert.equal(p.support.id,seat.id);
   count++;
  }
 }
 assert.equal(count,4);
});
