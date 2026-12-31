import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCartoon9Look,validateCartoon9Look,extendCartoon9Geometry} from '../src/animation-lab/rig3d/cartoon9-look.js';
import {normalize} from '../src/project.js';
import {validateProject,buildCapabilitiesManifest} from '../src/schema.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';

test('legacy EP5 frohawk and chin tuft survive the unified project schema',()=>{
 const look={hairForm:'frohawk',beardForm:'chinTuft'};
 assert.deepEqual(validateCartoon9Look(look),[]);
 assert.equal(normalizeCartoon9Look(look).hairForm,'frohawk');
 assert.equal(normalizeCartoon9Look(look).beardForm,'chinTuft');
 assert.ok(validateCartoon9Look({hairForm:'bad'}).length>0);
 const p={schemaVersion:'3.0',duration:6,characters:[{id:'jabreu',name:'Jabreu',style:'mohawk',facialHair:'goatee',cartoon9Look:look}],captions:[{start:0,end:6,speaker:-1,text:''}]};
 assert.deepEqual(validateProject(p).errors,[]);
 const n=normalize(p);assert.equal(n.characters[0].cartoon9Look.hairForm,'frohawk');assert.equal(n.characters[0].cartoon9Look.beardForm,'chinTuft');
 for(const k of ['hairForm','beardForm'])assert.ok(buildCapabilitiesManifest().cartoon9Personalization.customFields.includes(k));
 const geometry=l=>{const vertices=[],triangles=[];extendCartoon9Geometry({spec:{style:'mohawk',facialHair:'goatee',hairConfig:{volume:1},cartoon9Look:l},m:{rx:55,cheekHalf:47},fMin:-75,fMax:75,frontAt:()=>[-55,55],profileAt:()=>[-50,50],vertices,triangles});assert.ok(vertices.every(v=>[v.x,v.y,v.z].every(Number.isFinite)));return vertices.length};
 assert.ok(geometry(look)>geometry({}));
});
test('real Cartoon9 editor loads the EP5 look and keeps it across renders and reload',{timeout:120000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS('(()=>{const a={...M2.engine.config.characters[0],id:"jabreu",style:"mohawk",facialHair:"goatee",cartoon9Look:{hairForm:"frohawk",beardForm:"chinTuft"}};const p={schemaVersion:"3.0",duration:6,demo:false,title:"Look QA",setting:"laia",place:10,characters:[a],captions:[{start:0,end:6,zone:10,space:"outside",camera:"wide",speaker:-1,text:"",actions:["idle"],angles:["front"],blocking:[{visible:true,manual:true,x:0,z:0,endX:0,endZ:0}]}]};M2.setProject(p);M2.renderAt(1.1);const q=M2.engine.actors[0].unifiedReport;return {look:M2.engine.config.characters[0].cartoon9Look,used:q?.used,head:q?.telemetry?.cartoon9Head?.artVersion}})()');
 assert.equal(r.look.hairForm,'frohawk');assert.equal(r.look.beardForm,'chinTuft');assert.equal(r.used,true);assert.equal(r.head,'cartoon9');assert.deepEqual(pageErrors,[]);
 },{page:'index',probe:'!!window.M2?.ready',timeout:120000,webgl:true});
});
