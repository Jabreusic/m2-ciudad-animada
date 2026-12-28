import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {
 objectCatalog,
 objectCategories,
 canPerformAction,
 isHandheldObject,
 isContainerObject
} from '../src/object-catalog.js';
import {evaluateWorldState, objectTypes} from '../src/world-state.js';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {validateProject, buildCapabilitiesManifest} from '../src/schema.js';
import {buildExtendedPropModel} from '../src/prop-models.js';

const REQUIRED_BY_CATEGORY={
 personal:['phone','keys','wallet','money','card','backpack','purse','glassesProp','capProp','watchProp','umbrella','headphones'],
 home:['door','windowObj','sofa','bed','chair','table','fridge','tv','remote','fan','lamp','outlet','broom','bucket','clothes','towel'],
 colmado:['creditBook','pencil','cashRegister','shoppingBag','bottle','can','bread','cannedFood','box','shelf','waterJug'],
 restaurant:['tray','menu','plate','cutlery','glass','cup','pitcher','napkin','apron','pot','pan','bottle','receipt','posTerminal'],
 music:['guitar','mic','micStand','midiKeyboard','computer','studioMonitor','cables','audioInterface','sheetMusic','instrumentCase'],
 hospitalGym:['thermometer','stethoscope','medicine','stretcher','wheelchair','medicalChart','dumbbell','barbell','weightBench','waterBottle'],
 street:['bench','trashCan','trafficCone','streetPole','trafficSign','cardboardBox','toolbox','wrench']
};

test('all 7 narrative categories and every requested interactive object exist in catalog and capabilities',()=>{
 const cap=buildCapabilitiesManifest();
 for(const [cat,items] of Object.entries(REQUIRED_BY_CATEGORY)){
  assert.ok(Object.hasOwn(objectCategories,cat),`missing category ${cat}`);
  assert.ok(cap.objectCategories.includes(cat),`missing category in capabilities: ${cat}`);
  for(const type of items){
   assert.ok(Object.hasOwn(objectCatalog,type),`missing catalog item ${type}`);
   assert.ok(Object.hasOwn(objectTypes,type),`missing objectTypes item ${type}`);
   assert.ok(cap.objectTypes.includes(type),`missing capabilities objectType ${type}`);
   if(isHandheldObject(type)){
    assert.ok(cap.props.includes(type),`handheld object ${type} missing from props`);
   }
  }
 }
 // Street drivable vehicles remain available in vehicleTypes
 for(const v of ['motorcycle','car','bicycle']){
  assert.ok(cap.vehicleTypes.includes(v),`missing street vehicle ${v}`);
 }
});

test('coherent actions are enforced per object type in runtime and schema validation',()=>{
 assert.equal(canPerformAction('phone','pickup'),true);
 assert.equal(canPerformAction('phone','turnOn'),true);
 assert.equal(canPerformAction('phone','consume'),false);
 assert.equal(canPerformAction('sofa','occupy'),true);
 assert.equal(canPerformAction('sofa','pickup'),false);
 assert.equal(canPerformAction('bread','consume'),true);
 assert.equal(canPerformAction('bread','turnOn'),false);
 assert.equal(canPerformAction('keys','consume'),false);
 assert.equal(canPerformAction('cashRegister','open'),true);
 assert.equal(canPerformAction('cashRegister','lock'),true);

 // Attempting incoherent actions is ignored by evaluateWorldState and flagged by validateProject
 const raw={
  schemaVersion:'3.0',
  duration:10,
  demo:false,
  characters:[{id:'ciwa',name:'Ciwa'}],
  objects:[
   {id:'sillon',type:'sofa',x:0,z:-1},
   {id:'llaves',type:'keys',owner:'ciwa',hand:'right'},
   {id:'pan',type:'bread',owner:'ciwa',hand:'left'}
  ],
  events:[
   {id:'e1',type:'pickup',objectId:'sillon',actor:'ciwa',at:2},
   {id:'e2',type:'consume',objectId:'llaves',actor:'ciwa',at:3},
   {id:'e3',type:'turnOn',objectId:'pan',actor:'ciwa',at:4}
  ],
  captions:[{id:'c1',start:0,end:10,speaker:-1,text:''}]
 };
 const v=validateProject(raw);
 assert.equal(v.ok,true);
 assert.ok(v.warnings.some(w=>w.includes('sillon')&&w.includes('pickup')));
 assert.ok(v.warnings.some(w=>w.includes('llaves')&&w.includes('consume')));
 assert.ok(v.warnings.some(w=>w.includes('pan')&&w.includes('turnOn')));

 const p=normalize(raw);
 const ws=evaluateWorldState(p,6);
 assert.equal(ws.objects.get('sillon').owner,-1);
 assert.equal(ws.objects.get('llaves').state,'intact');
 assert.equal(ws.objects.get('llaves').owner,0);
 assert.equal(ws.objects.get('pan').powered,false);
});

test('dual hands (left & right), switchHand, container store/retrieve and lock protection work deterministically',()=>{
 const p=normalize({
  schemaVersion:'3.0',
  duration:15,
  demo:false,
  characters:[{id:'ciwa',name:'Ciwa'},{id:'luna',name:'Luna'}],
  objects:[
   {id:'libreta',type:'creditBook',owner:'ciwa',hand:'left',state:'closed'},
   {id:'lapiz',type:'pencil',owner:'ciwa',hand:'right'},
   {id:'estuche',type:'instrumentCase',x:1,z:-1,locked:true},
   {id:'mochila',type:'backpack',owner:'ciwa',hand:'left'}
  ],
  events:[
   // Note: mochila overrides left hand if also placed in left at init, so let's keep estuche unlocked at t=3
   {id:'openBook',type:'open',objectId:'libreta',at:1},
   {id:'swapPencil',type:'switchHand',objectId:'lapiz',actor:'ciwa',hand:'left',at:2},
   {id:'tryStoreLocked',type:'store',objectId:'lapiz',actor:'ciwa',containerId:'estuche',at:2.5},
   {id:'unlockCase',type:'unlock',objectId:'estuche',at:3},
   {id:'storeInCase',type:'store',objectId:'lapiz',actor:'ciwa',containerId:'estuche',at:4},
   {id:'lockCase',type:'lock',objectId:'estuche',at:5},
   {id:'tryRetrieveLocked',type:'retrieve',objectId:'lapiz',actor:'luna',hand:'right',at:6},
   {id:'unlockForLuna',type:'unlock',objectId:'estuche',at:7},
   {id:'retrieveByLuna',type:'retrieve',objectId:'lapiz',actor:'luna',hand:'right',at:8}
  ],
  captions:[{id:'c1',start:0,end:15,speaker:-1,text:''}]
 });

 // At t=1.5: libreta open, lapiz in right hand
 const ws1=evaluateWorldState(p,1.5);
 assert.equal(ws1.objects.get('libreta').state,'open');
 assert.equal(ws1.handsByActor[0].right?.id,'lapiz');

 // At t=2.2: lapiz switched to left hand
 const ws2=evaluateWorldState(p,2.2);
 assert.equal(ws2.handsByActor[0].left?.id,'lapiz');

 // At t=2.8: storing in locked estuche failed
 assert.equal(evaluateWorldState(p,2.8).objects.get('lapiz').state,'intact');

 // At t=4.5: stored inside estuche
 const ws4=evaluateWorldState(p,4.5);
 assert.equal(ws4.objects.get('lapiz').state,'stored');
 assert.equal(ws4.objects.get('lapiz').containerId,'estuche');
 assert.equal(ws4.containedByObject.get('estuche')?.[0]?.id,'lapiz');
 assert.equal(isContainerObject('estuche'),true);

 // At t=6.5: retrieve while locked fails
 assert.equal(evaluateWorldState(p,6.5).objects.get('lapiz').state,'stored');

 // At t=8.5: Luna retrieves lapiz into her right hand
 const ws8=evaluateWorldState(p,8.5);
 assert.equal(ws8.objects.get('lapiz').state,'intact');
 assert.equal(ws8.objects.get('lapiz').owner,1);
 assert.equal(ws8.handsByActor[1].right?.id,'lapiz');
});

test('Ciwa phone sitcom demo: lend -> store in backpack -> retrieve -> lose -> persist across cut -> Chris finds -> returns',()=>{
 const raw=JSON.parse(fs.readFileSync(new URL('../demos/celular-de-ciwa.json',import.meta.url),'utf8'));
 const v=validateProject(raw);
 assert.equal(v.ok,true);
 assert.equal(v.warnings.length,0,v.warnings.join('; '));

 const p=normalize(raw);

 // t=1: Ciwa holds phone in RIGHT hand AND creditBook in LEFT hand simultaneously!
 const f1=direction(p,1);
 assert.equal(f1.actors[0].rightProp,'phone');
 assert.equal(f1.actors[0].leftProp,'creditBook');
 assert.equal(f1.actors[0].leftPropState,'open');
 assert.equal(f1.actors[0].rightPropPowered,true);
 assert.equal(f1.actors[1].leftProp,'backpack');

 // t=4.5: After Ciwa lends phone to Japosai (t=3.5), ONLY Japosai holds it; Ciwa still holds creditBook in left!
 const f4=direction(p,4.5);
 assert.equal(f4.worldState.objects.get('cel_ciwa').owner,1);
 assert.equal(f4.worldState.objects.get('cel_ciwa').originalOwner,0);
 assert.equal(f4.worldState.objects.get('cel_ciwa').lastOwner,0);
 assert.equal(f4.actors[0].rightProp,'none');
 assert.equal(f4.actors[0].leftProp,'creditBook');
 assert.equal(f4.actors[1].rightProp,'phone');
 assert.equal(f4.actors[1].leftProp,'backpack');

 // t=7: Phone stored inside Japosai's backpack (neither hand holds phone)
 const f7=direction(p,7);
 assert.equal(f7.worldState.objects.get('cel_ciwa').state,'stored');
 assert.equal(f7.worldState.objects.get('cel_ciwa').containerId,'mochila_japosai');
 assert.equal(f7.actors[1].rightProp,'none');

 // t=8.5: Retrieved back into Japosai's right hand
 const f8=direction(p,8.5);
 assert.equal(f8.worldState.objects.get('cel_ciwa').state,'intact');
 assert.equal(f8.actors[1].rightProp,'phone');

 // t=12: Scene cut to Casa (zone 5) -> phone stays persistently in Colmado Laia (zone 0, inside)!
 const f12=direction(p,12);
 const lostPhone=f12.worldState.objects.get('cel_ciwa');
 assert.equal(lostPhone.owner,-1);
 assert.equal(lostPhone.zone,0);
 assert.equal(lostPhone.space,'inside');
 assert.equal(lostPhone.y,.15);
 assert.equal(f12.actors.every(a=>a.leftProp!=='phone'&&a.rightProp!=='phone'),true);

 // t=17: Chris picks up phone in LEFT hand
 const f17=direction(p,17);
 assert.equal(f17.worldState.objects.get('cel_ciwa').owner,2);
 assert.equal(f17.actors[2].leftProp,'phone');
 assert.equal(f17.actors[2].rightProp,'none');

 // t=18.5: Chris switches phone to RIGHT hand
 const f18=direction(p,18.5);
 assert.equal(f18.actors[2].leftProp,'none');
 assert.equal(f18.actors[2].rightProp,'phone');

 // t=22.5: Chris returns phone to Ciwa's RIGHT hand
 const f22=direction(p,22.5);
 assert.equal(f22.worldState.objects.get('cel_ciwa').owner,0);
 assert.equal(f22.actors[0].rightProp,'phone');
 assert.equal(f22.actors[2].rightProp,'none');

 // Reverse scrubbing determinism check
 const samples=[1,4.5,7,8.5,12,17,18.5,22.5];
 const fwd=samples.map(t=>direction(p,t));
 for(let i=samples.length-1;i>=0;i--){
  assert.deepEqual(direction(p,samples[i]),fwd[i],`reverse scrub mismatch at t=${samples[i]}`);
 }
});

test('all new extended 3D prop models build finite Three.js geometry',()=>{
 const newTypes=[
  'card','backpack','purse','glassesProp','capProp','remote','lamp','outlet','bucket','towel',
  'creditBook','pencil','cashRegister','shoppingBag','can','bread','cannedFood','shelf','waterJug',
  'tray','menu','cutlery','pitcher','napkin','apron','receipt','posTerminal',
  'micStand','midiKeyboard','computer','studioMonitor','cables','audioInterface','sheetMusic','instrumentCase',
  'thermometer','stethoscope','stretcher','wheelchair','medicalChart','barbell','weightBench','waterBottle',
  'trashCan','trafficCone','streetPole','trafficSign','cardboardBox','toolbox'
 ];
 for(const type of newTypes){
  const obj={id:'m_'+type,type,color:objectCatalog[type].color,powered:true,state:'open',opening:1};
  const mat=new THREE.MeshLambertMaterial({color:obj.color});
  const mesh=buildExtendedPropModel(obj,mat);
  assert.ok(mesh,`missing 3D model for ${type}`);
  mesh.updateMatrixWorld(true);
  let meshes=0;
  mesh.traverse(n=>{
   if(!n.isMesh)return;
   meshes++;
   assert.ok(n.matrixWorld.elements.every(Number.isFinite),`non-finite matrix in ${type}`);
  });
  assert.ok(meshes>=1,`empty 3D model for ${type}`);
 }
});
