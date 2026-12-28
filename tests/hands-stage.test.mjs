import test from 'node:test';
import assert from 'node:assert/strict';
import {drawArticulatedHand,handSlotForSide} from '../src/character-body.js';
import {getSetAnchors} from '../src/anchors.js';
import {actorRadius,armClearance,stageSolids,walkRoute} from '../src/stage-solids.js';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';

const state=(...objects)=>({objects:new Map(objects.map(o=>[o.id,{owner:-1,x:0,z:0,y:.15,...o}]))});
const chair={type:'chair',id:'seat'};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('anatomical slots survive the camera mirror and full rear view',()=>{
 for(const [back,mirror,right] of [[false,false,-1],[false,true,1],[true,false,1]]){
  assert.equal(handSlotForSide(right,back,mirror),'right');
  assert.equal(handSlotForSide(-right,back,mirror),'left');
 }
});

test('four distinct fingertips plus the opposed thumb for each open palm',()=>{
 for(const gesture of ['open','interrupt','talk','relaxed']){
  for(const mirror of [true,false])for(const hand of ['left','right']){
   let x=mirror?-1:1;
   const tips=[];
   const c={save(){},restore(){},translate(){},rotate(){},scale(s){x*=s}};
   const line=(a,b,w,col)=>{if(col==='skin')tips.push(b[0]*x)};
   drawArticulatedHand({c,line,oval(){}},[0,0],[0,gesture==='relaxed'?-10:10],1,'skin','ink',gesture,{mirror,hand});
   assert.equal(new Set(tips).size,5);
   assert.equal(Math.sign(tips.at(-1)),hand==='left'?-1:1);
  }
 }
});

test('only visible solid objects in this set participate, including custom rotated footprints',()=>{
 const solids=stageSolids({world:'room'},state({...chair,world:'street'},
  {...chair,id:'hidden',state:'stored'},{...chair,id:'held',owner:0},
  {type:'custom',id:'column',collider:{w:2,d:.4},yaw:90,scale:1.5}));
 assert.equal(solids.length,1);
 const pose={x:-.8,y:0,z:1.35,jump:0};
 const [left,right]=armClearance(solids,pose,0);
 close(left,1);close(right,.41);
 close(armClearance(solids,pose,Math.PI)[0],right);
});

test('seat anchors follow rotated and scaled chairs, approach through the front',()=>{
 const s=state({...chair,yaw:90,scale:1.5}),boxes=stageSolids({},s);
 const [seat]=getSetAnchors({},s);
 close(seat.x,.27);close(seat.z,0);close(seat.yaw,Math.PI/2);
 for(let i=0;i<=100;i++){
  const p=walkRoute({x:-2,z:0},seat,i/100,boxes,.3,[seat]);
  if(p.support)assert.ok(p.x>=.26999&&Math.abs(p.z)<1e-6);
  else assert.ok(Math.max(Math.abs(p.x),Math.abs(p.z))>=.68999);
  if(i===100)close(p.x,seat.x);
 }
});

test('manual and simultaneous dialogue walks avoid a chair and a rotated table without jumping on seek',()=>{
 for(const layer of [false,true]){
  const project=normalize({demo:false,duration:6,characters:[{id:'a'},{id:'b'}],
   objects:[{...chair,x:-.65,z:0},{id:'desk',type:'table',x:.7,z:0,yaw:32}],
   captions:[{start:0,end:6,speaker:0,text:'Hola',blocking:[{manual:true,x:-2,z:0,endX:layer?-2:2,endZ:0},{visible:false}]}],
   events:layer?[{id:'move',type:'actorLayer',actor:0,start:0,duration:6,moveFrom:[-2,0],moveTo:[2,0]}]:[]});
  const at=t=>direction(project,t,false,false),r=actorRadius(project.characters[0]);
  const mid=at(3).actors[0];
  let prev;
  for(let i=0;i<120;i++){
   const scene=at(i/20),p=scene.actors[0];
   for(const b of scene.solids){
    const x=p.x-b.x,z=p.z-b.z;
    assert.ok(Math.abs(x*b.c-z*b.s)>=b.w+r-1e-6||Math.abs(x*b.s+z*b.c)>=b.d+r-1e-6);
   }
   if(prev)assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<.12);
   prev=p;
  }
  assert.ok(prev.x>1.98);
  assert.ok(Math.abs(mid.z)>.5);
  close(at(3).actors[0].z,mid.z);
 }
});
