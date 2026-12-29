import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {validateProject} from '../src/schema.js';
import {evaluateInteractionTracks} from '../src/animation-lab/rig3d/interaction-track.js';
import {stageSolids,walkRoute} from '../src/stage-solids.js';
import {evaluateWorldState} from '../src/world-state.js';

const raw=JSON.parse(fs.readFileSync(new URL('../demos/ciwa-gaveta.json',import.meta.url)));
const project=normalize(raw);
function sample(t){
 const scene=direction(project,t);
 const tracks=evaluateInteractionTracks(project,scene,t);
 return {actor:scene.actors[0],cup:tracks.visuals.get('vaso_ciwa'),
  contacts:tracks.contacts.get(0),owner:scene.worldState.objects.get('vaso_ciwa').owner,
  opening:scene.worldState.objects.get('gaveta_ciwa').opening};
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z,(a.y??0)-(b.y??0));
test('Ciwa recorre el trayecto y retira el vaso sin saltos a 24 fps',()=>{
 assert.deepEqual(validateProject(raw).errors,[]);
 let prev=sample(0);
 for(let i=1;i<=192;i++){
  const t=i/24,s=sample(t);
  assert.ok(distance(s.actor,prev.actor)<.09,t+' paso');
  assert.ok(distance(s.cup,prev.cup)<.06,t+' vaso');
  assert.equal(s.owner,t<5.1?-1:0);
  if(t>=3.3)assert.ok(Math.hypot(s.actor.x+3.59,s.actor.z+.8)<.001);
  if(t>=3.9&&t<=4.45||t>=6.3&&t<=6.85){
   const handle=s.contacts.find(c=>c.kind==='palm');
   assert.equal(handle.weight,1);
   assert.ok(Math.abs(handle.center.x-(-4.2+.28*s.opening))<1e-6);
  }
  prev=s;
 }
 assert.ok(distance(sample(5.09999).cup,sample(5.1).cup)<1e-6);
 assert.equal(prev.opening,0);
 assert.equal(prev.cup.visible,true);
 assert.equal(sample(0).cup.visible,false);
 assert.equal(sample(4.6).opening,1);
});
test('Una gaveta cerrada, a medio abrir o bloqueada impide retirar el vaso',()=>{
 for(const start of [2,4,5.1]){
  const p=structuredClone(raw);
  p.events.find(e=>e.type==='retrieve').start=start;
  if(start===5.1)p.objects.find(o=>o.id==='gaveta_ciwa').locked=true;
  assert.equal(evaluateWorldState(normalize(p),8).objects.get('vaso_ciwa').owner,-1);
 }
});
test('El camino evita la hoja cerrada y pasa por el vano abierto',()=>{
 function route(opening){
  const door={type:'door',owner:-1,id:'d',x:0,z:0,y:.14,opening};
  const boxes=stageSolids({}, {objects:new Map([['d',door]])});
  return walkRoute({x:0,z:1.5},{x:0,z:-1},.5,boxes,.3);
 }
 assert.ok(route(0).total>2.5);
 assert.ok(route(1).total<2.51); // La hoja queda a 81 grados y exige un peque?o desv?o.
});
import {getSetAnchors} from '../src/anchors.js';
import {UNIVERSE_LOCATIONS,buildLocationBundle} from '../src/universe-locations.js';
const bundleFor=world=>buildLocationBundle(UNIVERSE_LOCATIONS.find(l=>l.spaces.some(s=>s.world===world)).id);
test('Las marcas de las casas y del restaurante admiten una ruta desde el centro',()=>{
 for(const world of ['casaCiwaInt','casaCrisInt','restauranteComedor','restauranteCocina','restauranteAlmacen']){
  const set={world},objects=new Map(bundleFor(world).objects.map(o=>[o.id,o]));
  const anchors=getSetAnchors(set,{objects}),boxes=stageSolids(set,{objects});
  const seats=anchors.filter(a=>a.mode==='sit');
  for(const a of anchors.filter(a=>['stand','sit','lean'].includes(a.mode))){
   const p=walkRoute({x:0,z:2},a,1,boxes,.39,seats);
   assert.ok(Math.hypot(p.x-a.x,p.z-a.z)<.01,world+' '+a.id);
   if(a.mode==='sit')assert.ok(p.support,a.id);
  }
 }
});
test('El vaso persiste en otra mesa al volver al comedor y al rebobinar',()=>{
 const world='restauranteComedor',objectId='vaso_comedor_1';
 const p=normalize({...raw,metadata:{},objects:bundleFor(world).objects,
 captions:[{start:0,end:3,world},{start:3,end:5,world:'restauranteCocina'},{start:5,end:8,world}],
 events:[{type:'pickup',actor:0,objectId,start:1},{type:'drop',actor:0,objectId,start:2,x:-3.6,y:.88,z:-1.3}]});
 const at=t=>direction(p,t).worldState.objects.get(objectId);
 assert.equal(at(7).x,-3.6);
 assert.equal(at(1.5).owner,0);
 assert.equal(at(0).x,.3);
 assert.deepEqual(at(7),at(2.5));
});
