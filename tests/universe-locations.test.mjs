import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {UNIVERSE_LOCATIONS,getUniverseLocation,listUniverseLocations,buildLocationBundle,applyUniverseLocationToProject} from '../src/universe-locations.js';
import {worldArchetypes,createWorld} from '../src/world-builder.js';
import {getSetAnchors} from '../src/anchors.js';
import {normalize} from '../src/project.js';
import {validateProject,buildCapabilitiesManifest} from '../src/schema.js';
import {evaluateWorldState} from '../src/world-state.js';
import {parseProjectText} from '../src/project-import.js';

const EXPECTED_IDS = [
 'casa_cris',
 'casa_ciwa',
 'restaurante_joan_alex',
 'estudio_jabreu',
 'casa_joan',
 'callejon_barrio',
 'barberia_barrio',
 'parque_cancha',
 'discoteca_barrio'
];

test('all 9 recurring universe locations are registered with narrative identity and day/night config',()=>{
 assert.equal(UNIVERSE_LOCATIONS.length,9);
 for(const id of EXPECTED_IDS){
  const loc=getUniverseLocation(id);
  assert.ok(loc,`missing universe location ${id}`);
  assert.ok(loc.name.length>0);
  assert.ok(loc.identity.length>0);
  assert.ok(loc.dayNight?.day?.light && loc.dayNight?.night?.light);
  assert.ok(Array.isArray(loc.spaces)&&loc.spaces.length>=1);
 }
});

test('priority Chapter 2 locations have exterior, interior, functional doors, movable props, 3D archetypes and anchors',()=>{
 const cap2=listUniverseLocations({priority:'cap2'});
 assert.deepEqual(cap2.map(l=>l.id),['casa_cris','casa_ciwa','restaurante_joan_alex']);
 for(const loc of cap2){
  assert.equal(loc.status,'ready');
  assert.ok(loc.spaces.some(s=>s.inside===false),`${loc.id} needs an exterior`);
  assert.ok(loc.spaces.some(s=>s.inside===true),`${loc.id} needs an interior`);
  assert.ok(loc.doors.length>=2,`${loc.id} needs functional doors`);
  assert.ok(loc.props.length>=5,`${loc.id} needs movable props`);
  for(const sp of loc.spaces){
   assert.ok(Object.hasOwn(worldArchetypes,sp.world),`missing archetype ${sp.world}`);
   assert.equal(worldArchetypes[sp.world].inside,sp.inside);
   const built=createWorld(sp.world,{seed:42});
   assert.ok(built.group);
   // Day and night updates execute cleanly without DOM
   built.update(1.5,1,null,{light:'day'});
   built.update(3.5,0.2,null,{light:'night'});
   built.update(4.0,0.03,null,{light:'off'});
   const anchors=getSetAnchors({world:sp.world,inside:sp.inside});
   assert.ok(anchors.length>=2,`${sp.world} should expose at least 2 physical anchors`);
  }
 }
 // Restaurante specifically exposes comedor, cocina, caja (in comedor) and almacen
 const rest=getUniverseLocation('restaurante_joan_alex');
 assert.deepEqual(rest.spaces.map(s=>s.id),['exterior','comedor','cocina','almacen']);
});

test('applyUniverseLocationToProject merges doors & movable props idempotently for day and night',()=>{
 const project=normalize({
  schemaVersion:'3.0',
  title:'Prueba Universo Cap 2',
  duration:12,
  demo:false,
  setting:'casaCrisInt',
  characters:[{id:'cris',name:'Cris'}],
  captions:[{start:0,end:12,world:'casaCrisInt',light:'night',speaker:'cris',text:'En casa.'}]
 });
 const first=applyUniverseLocationToProject(project,'casa_cris',{timeOfDay:'night'});
 assert.ok(first.added>=10);
 assert.equal(first.skipped,0);
 assert.equal(first.bundle.light,'night');

 const second=applyUniverseLocationToProject(project,'casa_cris',{timeOfDay:'day'});
 assert.equal(second.added,0);
 assert.equal(second.skipped,first.added);

 const bundle=buildLocationBundle('restaurante_joan_alex',{timeOfDay:'night'});
 assert.ok(bundle.objects.some(o=>o.type==='door'&&o.id==='puerta_rest_almacen'&&o.locked===true));
 assert.ok(bundle.objects.some(o=>o.id==='dinero_caja'&&o.world==='restauranteComedor'));
 assert.ok(bundle.objects.some(o=>o.id==='sarten_cocina'&&o.world==='restauranteCocina'));
 assert.ok(bundle.objects.some(o=>o.id==='caja_almacen_1'&&o.world==='restauranteAlmacen'));
});

test('Chapter 2 showcase demo validates cleanly and executes doors, pickups, moves and unlocks deterministically',()=>{
 const raw=parseProjectText(fs.readFileSync(new URL('../demos/universo-cap2-locaciones.json',import.meta.url),'utf8'));
 const check=validateProject(raw);
 assert.equal(check.ok,true,JSON.stringify(check.errors));
 assert.deepEqual(check.warnings,[]);

 const p=normalize(raw);
 // Functional door opening during Cris entry
 const sDoor=evaluateWorldState(p,3.0);
 assert.equal(sDoor.objects.get('puerta_cris_ext').state,'open');
 assert.ok(sDoor.doorWalks.get(0)?.active===true);

 // Movable dumbbell pickup & drop in Casa de Cris
 assert.equal(evaluateWorldState(p,6.0).objects.get('mancuerna_cris_suelo').owner,0);
 assert.equal(evaluateWorldState(p,7.5).objects.get('mancuerna_cris_suelo').owner,-1);

 // Movable box & lost keys pickup in Casa de Ciwa
 const sCiwa=evaluateWorldState(p,17.0);
 assert.ok(sCiwa.objects.get('caja_ciwa_1').x < -3.5);
 assert.equal(sCiwa.objects.get('llaves_perdidas_ciwa').owner,1);

 // Locked storage door unlocks and opens in Restaurante Almacén
 assert.equal(evaluateWorldState(p,32.1).objects.get('puerta_almacen_salida').locked,true);
 const sAlm=evaluateWorldState(p,33.0);
 assert.equal(sAlm.objects.get('puerta_almacen_salida').locked,false);
 assert.equal(sAlm.objects.get('puerta_almacen_salida').state,'open');

 // Capabilities manifest exposes universeLocations
 const cap=buildCapabilitiesManifest();
 assert.equal(cap.universeLocations.length,9);
 assert.equal(cap.universeLocations.filter(l=>l.status==='ready').length,5);
});
