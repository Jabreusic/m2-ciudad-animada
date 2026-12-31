import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG as q} from '../src/animation-lab/rig3d/unified-renderer.js';
import {buildFunctionalPropMeshData,buildFunctionalPropThreeMesh,SHEET_DIMENSIONS,M_PER_RIG_PX} from '../src/functional-props-3d.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {evaluateInteractionTracks} from '../src/animation-lab/rig3d/interaction-track.js';
const cast=JSON.parse(fs.readFileSync(new URL('../demos/animation-lab/cap03.json',import.meta.url))).characters;
const types=Object.keys(SHEET_DIMENSIONS);
const readProps=['paper','document','sheetMusic','map'];
test('sheet models share contact dimensions and exact world/held geometry',()=>{
 for(const type of types){
  const m=buildFunctionalPropMeshData(type),g=buildFunctionalPropThreeMesh({id:type,type});
  assert.ok(m.vertices.length>24&&m.normals.length===m.vertices.length);
  assert.ok(m.vertices.every(v=>[v.x,v.y,v.z].every(Number.isFinite)));
  assert.equal(g.userData.functionalPropMesh.geometry.attributes.position.count,m.vertices.length);
  assert.equal(g.userData.functionalPropMesh.geometry.index.count,m.triangles.length*3);
  assert.ok(Math.abs(m.bounds.maxX-SHEET_DIMENSIONS[type].halfW*M_PER_RIG_PX)<1e-9);
 }
});
test('all characters: paper grip in both hands, locomotion, read; anatomical lengths, no fallback', {timeout:120000},()=>{
 let count=0,supports=0,maxGap=0,maxPen=0;
 for(const [i,s] of cast.entries()){
  const render=createUnifiedActorRenderer(s,i);
  for(const type of types)for(const hand of ['left','right'])for(const [action,yaw] of [['idle',0],['right',.8],['readPaper',-1.5]]){
   const a=render(null,.8,{solveOnly:true,action,upperAction:action,prop:type,heldHands:{[hand]:{type,id:'doc'}},expression:'neutral',relYaw:yaw,elapsed:.8,distance:.5,walking:action==='right'},q);
   const g=a.telemetry.genericGripRefit;
   assert.equal(a.used,true);assert.equal(g.hand,hand);
   assert.ok(g.gripError<1e-6&&g.maxTipGap<.20&&g.penetration<.01,JSON.stringify({id:s.id,action,type,hand,g}));
   assert.ok(a.telemetry.maxArmLenError3D<1e-5&&a.telemetry.maxFingerLenError3D<1e-5);
   maxGap=Math.max(maxGap,g.maxTipGap);maxPen=Math.max(maxPen,g.penetration);count++;
   if(action==='readPaper'&&readProps.includes(type)){const b=a.telemetry.sheetSupport;
    if(b){assert.notEqual(b.hand,hand);assert.ok(b.maxTipGap<=.8&&b.penetration<=.15);supports++}
   }
  }
 }
 console.log({count,supports,maxGap,maxPen});assert.ok(supports>=(cast.length-1)*readProps.length*2*.70);
});
function stageProject(){
 const a=cast.find(c=>c.id==='ciwa'),b=cast.find(c=>c.id==='joan');
 const cue=(id,start,end,actions,props=['none','none'])=>({id,start,end,world:'restauranteComedor',camera:'duo',speaker:-1,text:'',actions,props,blocking:[{manual:true,x:-.7,endX:-.7,z:.4,endZ:.4},{manual:true,x:.7,endX:.7,z:.4,endZ:.4}]});
 return {schemaVersion:'3.0',title:'Papel QA',duration:8,setting:'city',crowd:0,traffic:false,characters:[a,b],objects:[{id:'doc',type:'document',x:-.7,y:.8,z:.55,space:'any'}],events:[{type:'pickup',objectId:'doc',actor:a.id,at:1,hand:'right'},{type:'switchHand',objectId:'doc',actor:a.id,at:2.5,hand:'left'},{type:'give',objectId:'doc',actor:a.id,to:b.id,at:4.5,hand:'right'},{type:'drop',objectId:'doc',actor:b.id,at:6.4}],captions:[cue('a',0,1,['idle','idle']),cue('b',1,4.5,['readPaper','idle']),cue('c',4.5,6.1,['idle','readPaper']),cue('d',6.1,8,['idle','idle'])],metadata:{m2UnifiedRig:q}};
}
test('World holds one owner after pickup, hand switch, handover and release; no phantom page',()=>{
 const p=normalize(stageProject());
 for(const [t,owner,hand] of [[.8,-1,null],[1.3,0,'right'],[3,0,'left'],[5,1,'right'],[7,-1,null]]){
   const sc=direction(p,t,false,false),obj=sc.worldState.objects.get('doc');
   assert.equal(obj.owner,owner);if(hand)assert.equal(obj.hand,hand);
 }
 assert.equal(direction(p,7,false,false).actors[1].prop,'none');
 // Managed authored path uses the real sheetEdge contact, not a cylinder.
 p.metadata.m2UnifiedRig.interactions=[{objectId:'doc',keys:[{at:0,x:0,y:1,z:0},{at:7,x:0,y:1,z:0}],contacts:[{actor:'ciwa',hand:'right',start:0,contact:1,release:3,end:4}]}];
 const sc=direction(p,1.5,false,false),i=evaluateInteractionTracks(p,sc,1.5);
 assert.equal(i.contacts.get(0)[0].kind,'sheetEdge');assert.equal(i.visuals.size,1);
});
test('Production editor: one visible object at release, both hands and actual canvas evidence', {timeout:120000},async()=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
   const result=await evalJS(`(async()=>{
    M2.setProject(${JSON.stringify(stageProject())});M2.resize(960,540);
    const stage=[];
    for(const t of [.8,1.3,3,4.9,6.3999,6.4001,6.55,7.1,6.55]){
      M2.renderAt(t);const s=M2.engine.sceneState.worldState.objects.get('doc'),entry=M2.engine.propMeshes.get('doc'),r=M2.engine.actors.map(x=>x.unifiedReport),g=M2.engine.sceneState.unifiedInteractions.visuals.get('doc');
      stage.push({t,owner:s.owner,hand:s.hand,visible:entry?.mesh?.visible??false,pos:entry?.mesh?.position?.toArray(),visual:g?.quaternion??null,reports:r.map(x=>({used:x?.used,held:x?.heldProps?.generic,grip:x?.telemetry?.genericGripRefit?.gripError,support:x?.telemetry?.sheetSupport?.hand}))});
    }
    const mod=await import('/src/animation-lab/rig3d/unified-renderer.js'),chars=${JSON.stringify(cast.filter(x=>['ciwa','japosai','joan'].includes(x.id)))};
    const sheet=document.createElement('canvas');sheet.width=1350;sheet.height=1050;const ctx=sheet.getContext('2d');ctx.fillStyle='#ede5d6';ctx.fillRect(0,0,sheet.width,sheet.height);
    for(let a=0;a<chars.length;a++)for(let v=0;v<4;v++){
      const x=v*337.5,y=a*350,r=mod.createUnifiedActorRenderer(chars[a],0),cv=document.createElement('canvas');cv.width=320;cv.height=512;const c=cv.getContext('2d');
      c.fillStyle='#ede5d6';c.fillRect(0,0,320,512);
      r(c,.8,{action:v===0?'idle':'readPaper',upperAction:v===0?'idle':'readPaper',prop:'document',heldHands:{right:{type:'document',id:'doc'}},relYaw:[0,0,.75,1.5][v],expression:'neutral',elapsed:.8,scale:1},mod.DEFAULT_UNIFIED_RIG_CONFIG);
      ctx.drawImage(cv,38,133,245,290,x+15,y+20,303,325);
      ctx.fillStyle='#25233a';ctx.font='bold 16px Arial';ctx.fillText(chars[a].name+' / '+['una mano','lectura frontal','lectura 3/4','lectura perfil'][v],x+12,y+18);
    }
    M2.renderAt(3);return {stage,png:sheet.toDataURL('image/png'),frame:M2.engine.canvas.toDataURL('image/png')};
   })()`);
   console.log(JSON.stringify(result.stage));
   const x=result.stage;assert.equal(x[0].visible,true);
   for(const v of x.slice(1,5)){assert.equal(v.visible,false,JSON.stringify(v));assert.ok(v.reports[v.owner]?.grip<1e-6,JSON.stringify(v))}
   for(const v of x.slice(5)) {assert.ok(v.visible&&v.visual,JSON.stringify(v));assert.ok(v.reports.every(a=>!a.held),JSON.stringify(v))}
   assert.deepEqual(x[6],x[8]);assert.deepEqual(pageErrors,[]);
   const dir=new URL('./agarres-evidence/',import.meta.url);fs.mkdirSync(dir,{recursive:true});
   for(const [name,key] of [['Paper-angles.png','png'],['Paper-editor.png','frame']])fs.writeFileSync(new URL(name,dir),Buffer.from(result[key].split(',')[1],'base64'));
 },{page:'index',probe:'!!window.M2?.ready',webgl:true,timeout:120000});
});