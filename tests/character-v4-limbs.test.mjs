import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeLimbGeometry,drawOrganicArmV4,drawOrganicLegV4,drawTorsoCelShadingV4} from '../src/character-limbs-v4.js';
import {computeSkeleton,v3CastPresets} from '../src/character-v3.js';
import {model} from '../src/characters.js';

function makeMockCanvas2D(){
 const calls=[];
 const stubPath=class MockPath2D{
  constructor(d){this.d=d;this.ops=[];}
  moveTo(...a){this.ops.push(['M',...a]);}
  lineTo(...a){this.ops.push(['L',...a]);}
  quadraticCurveTo(...a){this.ops.push(['Q',...a]);}
  bezierCurveTo(...a){this.ops.push(['C',...a]);}
  arc(...a){this.ops.push(['A',...a]);}
  ellipse(...a){this.ops.push(['E',...a]);}
  rect(...a){this.ops.push(['R',...a]);}
  roundRect(...a){this.ops.push(['RR',...a]);}
  closePath(){this.ops.push(['Z']);}
 };
 if(typeof globalThis.Path2D==='undefined')globalThis.Path2D=stubPath;
 const ctx={
  calls,
  save(){calls.push('save');},
  restore(){calls.push('restore');},
  translate(){},
  rotate(){},
  scale(){},
  beginPath(){},
  closePath(){},
  moveTo(){},
  lineTo(){},
  quadraticCurveTo(){},
  bezierCurveTo(){},
  arc(){},
  ellipse(){},
  rect(){},
  roundRect(){},
  clip(){calls.push('clip');},
  fill(p){calls.push(p?'fillPath':'fill');},
  stroke(p){calls.push(p?'strokePath':'stroke');},
  fillText(){},
  strokeText(){},
  clearRect(){},
  setTransform(){},
  getTransform(){return {transformPoint:p=>p};}
 };
 return ctx;
}

test('analyzeLimbGeometry distinguishes straight, 90deg bend, and extreme hairpin foldback without NaN',()=>{
 const radii={r0:16,rMid1:17,r1:14,rMid2:13,r2:9};

 const straight=analyzeLimbGeometry([0,0],[0,60],[0,120],radii);
 assert.ok(straight.turnAngle < 0.01);
 assert.equal(straight.foldBack,false);
 assert.equal(straight.innerSign,0);

 const bent90=analyzeLimbGeometry([0,0],[0,60],[60,60],radii);
 assert.ok(Math.abs(bent90.turnAngle - Math.PI/2) < 0.01);
 assert.equal(bent90.foldBack,false);
 assert.notEqual(bent90.innerSign,0);
 assert.ok(Number.isFinite(bent90.creasePt[0]) && Number.isFinite(bent90.creasePt[1]));
 assert.ok(Number.isFinite(bent90.outerPt[0]) && Number.isFinite(bent90.outerPt[1]));

 const hairpin=analyzeLimbGeometry([0,0],[0,60],[5,10],radii);
 assert.ok(hairpin.turnAngle > 1.82);
 assert.equal(hairpin.foldBack,true);
 assert.ok(Number.isFinite(hairpin.nb[0]) && Number.isFinite(hairpin.nb[1]));

 // Degenerate zero-length segment safety
 const degen=analyzeLimbGeometry([10,10],[10,10],[10,40],radii);
 assert.equal(degen.foldBack,true);
 assert.ok(Number.isFinite(degen.pos.a0[0]) && Number.isFinite(degen.neg.e2[1]));
});

test('V4 organic arm, leg and torso cel-shading render cleanly with unified paths and clipping',()=>{
 const ctx=makeMockCanvas2D();
 const skel=computeSkeleton(v3CastPresets.chris,2);

 const armGeom=drawOrganicArmV4(ctx,{
  shoulder:[45,21],elbow:[62,74],hand:[98,52],side:1,isFar:false,skel,
  col:'#279687',shoulderSleeveCol:'#279687',cuffCol:'#1b6b60',
  shadowCol:'#144a42',hiCol:'#8df1d6',sleeveShadowCol:'#144a42',
  ink:'#201d31',silMode:false,shortSleeve:false,sleeveless:false,hasLongCuff:true,seamBlend:true
 });
 assert.equal(armGeom.foldBack,false);
 assert.ok(ctx.calls.includes('clip'),'V4 arm must clip cel-shading inside limb silhouette');
 assert.ok(ctx.calls.includes('fillPath'));
 assert.ok(ctx.calls.includes('strokePath'));

 const legGeom=drawOrganicLegV4(ctx,{
  hip:[140,312],knee:[156,400],foot:[142,487],side:-1,isFar:false,isProfile:false,yaw:0.4,skel,
  upperCol:'#242b3b',lowerCol:'#242b3b',pantsCol:'#242b3b',pantsHi:'#455068',pantsDark:'#181e29',
  skinShadowCol:'#6e4028',pantsShadowCol:'#141824',ink:'#201d31',silMode:false,
  bareUpper:false,bareLower:false,bottom:'pants'
 });
 assert.equal(legGeom.foldBack,false);

 drawTorsoCelShadingV4(ctx,'M-45 10 Q0 -7 45 10 L42 116 Q0 132 -42 116 Z',{
  view:'front',skel,shadowCol:'#144a42',hiCol:'#8df1d6',lean:0.12,silMode:false
 });
});

test('model() renders every V3 cast preset across 360 views and bent poses in both V3 and V4 engines',()=>{
 const ctx=makeMockCanvas2D();
 const yaws=[0, 0.65, 1.5, 2.2, 3.1, -0.75];
 const acts=['idle','right','talk','crossed','flex','sit','think','dance'];

 for(const [key,preset] of Object.entries(v3CastPresets)){
  for(const engine of ['v3','v4']){
   const draw=model(ctx,{...preset,renderEngine:engine},0);
   for(const relYaw of yaws){
    for(const action of acts){
     assert.doesNotThrow(()=>{
      draw(1.25,1,false,{
       walking:action==='right',running:false,relYaw,action,
       expression:'auto',distance:1.8,speaking:action==='talk',
       cueText:'Hola prueba V4',cueElapsed:0.6,cueDuration:2.0,
       elapsed:1.25,jumpPhase:-1,renderEngine:engine
      });
     },`${key} failed in ${engine} at yaw=${relYaw} action=${action}`);
    }
   }
  }
 }
});
