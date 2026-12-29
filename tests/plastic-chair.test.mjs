import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.js';
import {getObjectSpec,isHandheldObject,canPerformAction} from '../src/object-catalog.js';
import {buildExtendedPropModel} from '../src/prop-models.js';
import {movableChairs,getSetAnchors} from '../src/anchors.js';
import {stageSolids} from '../src/stage-solids.js';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const def=movableChairs.plasticChair;
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const project={schemaVersion:'3.0',duration:8,demo:false,setting:'barrio',metadata:{m2UnifiedRig:{enabled:true,engine:'m2-unified-rig-v1',baseVersion:'v2',motionVersion:'v3',skinVersion:'v3',wardrobeVersion:'v4',garmentVersion:'mesh2',anatomyVersion:'v1',visualVersion:'cartoon9',visualBackend:'gpu'}},characters:[{id:'ciwa',name:'Ciwa',bottom:'shorts'}],objects:[{id:'silla_rd',type:'plasticChair',x:1.5,y:.15,z:1.6,yaw:10,world:'restauranteComedor',space:'inside'}],events:[{type:'moveObject',objectId:'silla_rd',at:0,end:2,x:1.5,y:.15,z:1.6,endX:1.9,endY:.15,endZ:1.1,yaw:10,endYaw:100}],captions:[{start:0,end:2,world:'restauranteComedor',camera:'sitcomMaster',speaker:0,text:'Ven a conversar',actions:['idle'],blocking:[{manual:true,visible:true,x:3,z:2}]},{start:2,end:8,world:'restauranteComedor',camera:'sitcomMaster',speaker:0,text:'Como te digo',actions:['talk'],anchors:[{target:'silla_rd',mode:'sit'}],blocking:[{manual:true,visible:true,x:1.9,z:1.1}]}]};

test('monobloc chair is movable and occupiable but not a hand-held prop',()=>{
 const spec=getObjectSpec('plasticChair'); assert.equal(spec.material,'plastic'); assert.equal(isHandheldObject('plasticChair'),false); assert.equal(canPerformAction('plasticChair','occupy'),true);assert.equal(canPerformAction('plasticChair','pickup'),false);
 const p=normalize(project),o=direction(p,1).worldState.objects.get('silla_rd');assert.equal(o.type,'plasticChair');assert.equal(o.owner,-1);close(o.yaw,55);close(o.x,1.7);
});
test('model has a real seat, grip, slats, armrests and splayed feet within physical dimensions',()=>{
 const model=buildExtendedPropModel({type:'plasticChair'});assert.equal(model.userData.chairSpec,def);const b=new THREE.Box3().setFromObject(model),sz=b.getSize(new THREE.Vector3());assert.ok(sz.x<=def.w&&sz.y<=def.h+.0001&&sz.z<=def.d);close(b.min.y,0,.001);close(b.max.y,def.h,.001);
 const named=n=>model.children.filter(m=>m.name===n);assert.equal(named('splayedLeg').length,4);assert.equal(named('armrest').length,2);assert.equal(named('ventSlat').length,5);
 for(const mesh of model.children){assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));assert.equal(mesh.material.color.getHexString(),'f5f5f1');}
 close(new THREE.Box3().setFromObject(named('moldedSeat')[0]).max.y,def.seatHeight,.001);const grip=new THREE.Box3().setFromObject(named('backGrip')[0]);for(const side of [-1,1])assert.ok(grip.containsPoint(new THREE.Vector3(side*def.grip.halfSpan,def.grip.y,def.grip.z)));
});
test('actual anchor and collider follow a rotated moved chair',()=>{
 const p=normalize(project),r=direction(p,6);const chair=r.worldState.objects.get('silla_rd'),set={world:'restauranteComedor',setting:'barrio',space:'inside'}; const a=getSetAnchors(set,r.worldState).find(a=>a.id==='silla_rd'),s=stageSolids(set,r.worldState).find(s=>s.id==='silla_rd');assert.ok(a&&s);close(a.x,chair.x);close(a.z,chair.z);close(a.yaw,100*Math.PI/180);close(s.x,chair.x);close(s.seatHeight,.61);close(s.w,.30);close(s.d,.30);
});
test('actual editor renders the molded chair while moving and turning',{timeout:90000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(()=>{M2.setProject(${JSON.stringify(project)});M2.resize(640,360);const out=[];for(const t of [.5,1.5,6]){M2.renderAt(t);const o=M2.engine.sceneState.worldState.objects.get('silla_rd'),m=M2.engine.propMeshes.get('silla_rd').mesh;let names=[];m.traverse(v=>{if(v.isMesh)names.push(v.name)});out.push({t,visible:m.visible,names,position:m.position.toArray(),yaw:m.rotation.y,object:[o.x,o.y,o.z,o.yaw]});}return out;})()`);
 for(const x of r){assert.equal(x.visible,true);assert.ok(x.names.includes('moldedSeat')&&x.names.includes('backGrip'));for(let k=0;k<3;k++)close(x.position[k],x.object[k]);close(x.yaw,x.object[3]*Math.PI/180);}
 assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',timeout:90000,webgl:true});
});
