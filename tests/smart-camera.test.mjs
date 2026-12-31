import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {resolveSitcomCoverage} from '../src/sitcom-camera.js';
import {moves} from '../src/zones.js';
import {validateProject,buildCapabilitiesManifest} from '../src/schema.js';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';

const I=16/9,P=9/16;
const mark=(x,z,endX=x,endZ=z)=>({manual:true,visible:true,x,z,endX,endZ});
const base={schemaVersion:'3.0',title:'Pulido cámara',duration:5,demo:false,traffic:false,crowd:0,
 characters:[{id:'ana',name:'Ana'},{id:'beto',name:'Beto'}],
 captions:[{id:'scene',start:0,end:5,world:'hospital',space:'inside',camera:'sitcomTwo',move:'still',
  speaker:0,text:'Un momento, escucha.',actions:['talk','idle'],blocking:[mark(-.75,0),mark(.75,0)]}]};
const sceneProject=(extra={},rest={})=>normalize({...base,...rest,captions:[{...base.captions[0],...extra}]});
const frame=(p,t,aspect=I,override)=>resolveSitcomCoverage({raw:p.captions[0].camera,pick:'speaker',scene:override||direction(p,t),cue:p.captions[0],characters:p.characters,aspect,time:t,project:p});
const distance=(a,b)=>Math.hypot(...a.pos.map((v,i)=>v-b.pos[i]));
const radius=a=>Math.hypot(...a.pos.map((v,i)=>v-a.look[i]));
const finite=a=>a&&[...a.pos,...a.look,a.fov,a.fit.x,a.fit.y].every(Number.isFinite);
const safe=a=>finite(a)&&a.fit.x<=.87&&a.fit.y<=.80&&a.pos[2]>=-1.65&&a.blocked===0&&a.overlap===0;

test('All new moves are registered, importable and persist through normalization',()=>{
 const codes=['smart','truckLeft','truckRight','craneLeft','craneRight'];
 for(const code of codes){
  assert.ok(Object.hasOwn(moves,code));
  assert.ok(buildCapabilitiesManifest().moves.includes(code));
  const p=sceneProject({move:code});
  assert.equal(p.captions[0].move,code);
  assert.equal(normalize(JSON.parse(JSON.stringify(p))).captions[0].move,code);
  assert.equal(validateProject(p).ok,true);
 }
});
test('Fixed legacy shots are unchanged by time and remain default if no move supplied',()=>{
 for(const aspect of [I,P]){
  const fixed=sceneProject(),without=sceneProject({move:undefined});
  const a=frame(fixed,.01,aspect),b=frame(fixed,4.99,aspect),c=frame(without,2,aspect);
  assert.deepEqual(a,b);assert.deepEqual(a,c);assert.ok(safe(a));assert.equal(a.motion,undefined);
 }
});
test('Quintic approach, pullback, lateral crane and tracking maintain both aspect ratios and no camera jump',()=>{
 for(const aspect of [I,P])for(const move of ['smart','push','pull','truckLeft','truckRight','craneLeft','craneRight','craneUp','craneDown','tracking','panLeft','panRight','orbit','orbitRev','dollyZoom']){
  const p=sceneProject({move});
  const rows=Array.from({length:120},(_,i)=>frame(p,i/24,aspect));
  assert.ok(rows.every(safe),move+' invalid camera '+aspect);
  assert.ok(rows.every(x=>x.motion?.gain>0),move+' unexpectedly suppressed '+aspect);
  const start=rows[0],end=rows.at(-1);
  assert.ok(distance(start,end)>.08,move+' motion ignored '+aspect);
  const maxStep=Math.max(...rows.slice(1).map((cam,i)=>distance(cam,rows[i])));
  assert.ok(maxStep<.065,move+' frame jump '+maxStep);
  assert.ok(distance(rows[0],rows[1])<.004,move+' endpoint not eased');
  assert.ok(distance(rows.at(-1),rows.at(-2))<.004,move+' endpoint not eased');
  assert.deepEqual(frame(p,1.75,aspect),frame(p,1.75,aspect));
  assert.equal(Math.sign(start.pos[2]),Math.sign(end.pos[2]));
  if(move==='smart'||move==='push')assert.ok(radius(start)>radius(end));
  if(move==='pull')assert.ok(radius(start)<radius(end));
  if(move==='truckRight'||move==='craneRight')assert.ok(end.pos[0]>start.pos[0]);
  if(move==='truckLeft'||move==='craneLeft')assert.ok(end.pos[0]<start.pos[0]);
  if(move==='craneRight'||move==='craneLeft'||move==='craneUp')assert.ok(end.pos[1]>start.pos[1]);
  if(move==='craneDown')assert.ok(end.pos[1]<start.pos[1]);
  if(move==='dollyZoom')assert.ok(end.fov<start.fov);
 }
});
test('Smart protects a gesture/prop and stays still on object inserts or sub-second cuts',()=>{
 for(const aspect of [I,P]){
  const p=sceneProject({move:'smart',camera:'sitcomSingle',actions:['readPhone','idle'],props:['phone','none']});
  const a=frame(p,.1,aspect),b=frame(p,4.8,aspect);
  assert.ok(finite(a)&&finite(b));assert.ok(a.motion?.protectedHands);
  if(a.motion.gain>0)assert.ok(a.motion.lowerSafe<=.68);
  assert.ok(b.fit.x<=.87&&b.fit.y<=.80);
  const fixed=sceneProject({move:'smart',camera:'sitcomInsert',focusObject:'vaso'},{objects:[{id:'vaso',type:'glass',x:0,y:1,z:-.5,world:'hospital'}]});
  // Use manual world data for an unobstructed insert, testing the policy
  // independently of location-specific default object/actor routes.
  const st=direction(fixed,2);st.actors.forEach(a=>a.visible=false);st.actors[0].visible=true;st.actors[0].x=-3;
  const i=frame(fixed,2,aspect,st);assert.ok(finite(i));if(i.mode==='insert')assert.equal(i.motion,undefined);
  const short=sceneProject({start:0,end:.7,move:'push'});
  assert.equal(frame(short,.3,aspect).motion,undefined);
 }
});
test('Smart tracks authored travel across the cue and reserves hands during a planned pickup',()=>{
 const p=sceneProject({move:'smart',camera:'sitcomMaster',actions:['right','idle'],blocking:[mark(-1.2,0,.8,0),mark(2.1,0)]});
 for(const t of [.05,.75,2.25,4.9])assert.equal(frame(p,t,I).motion?.intent,'tracking');
 const q=sceneProject({move:'smart',camera:'sitcomSingle'},{objects:[{id:'paper',type:'paper',x:.15,y:.45,z:.25,world:'hospital'}],
 events:[{type:'pickup',start:2,actor:0,objectId:'paper'},{type:'drop',start:4,actor:0,objectId:'paper'}]});
 for(const t of [.05,2.8,4.9])assert.equal(frame(q,t,I).motion?.protectedHands,true);
});
test('An obstruction in the camera rail limits the swing rather than breaking the line or occluding subjects',()=>{
 const p=sceneProject({move:'craneRight'});
 const fixed=sceneProject(),aspect=I;
 const s=direction(p,2),a=frame(fixed,2,aspect),b=frame(p,4.8,aspect);
 const desired={x:b.pos[0],z:b.pos[2],w:.24,d:.24,base:0,top:3.6,c:1,s:0};
 s.solids=[desired];
 const tested=frame(p,2,aspect,s);
 if(tested.motion?.gain===1)assert.ok(tested.pos[2]!==b.pos[2]||tested.pos[0]!==b.pos[0]); // alternative clear angle
 assert.ok(finite(tested));assert.ok(tested.fit.x<=.87&&tested.fit.y<=.80);
 assert.equal(tested.blocked,0);assert.equal(tested.overlap,0);assert.ok(tested.pos[2]>0);
});
test('Real editor, 16:9 and 9:16: motion is visible, deterministic, options exist and generic lenses move',{timeout:120000},async()=>{
 const sample=JSON.parse(fs.readFileSync('demos/animation-lab/cartoon9-duo.json','utf8'));
 const n=sample.characters.length,c=sample.captions[0];
 const cues=[
  ['Smart: interlocutor','sitcomTwo','smart','talk','none','Una conversación.'],
  ['Smart: mostrar teléfono','sitcomSingle','smart','readPhone','phone','Mira esto.'],
  ['Grúa lateral derecha','sitcomMaster','craneRight','idle','none',''],
  ['Travelling lateral izquierda','sitcomTwo','truckLeft','talk','none','Vamos a conversar.'],
  ['Acercamiento cine general','medium','smart','talk','none','Escucha esta parte.']
 ];
 const project={...sample,duration:25,objects:[],demo:false,traffic:false,crowd:0,captions:cues.map(([,camera,move,action,prop,text],i)=>({...c,id:'cam'+i,start:i*5,end:(i+1)*5,space:'inside',world:'hospital',light:'day',camera,move,transition:'cut',
 speaker:text?0:-1,text,actions:[action,...new Array(n-1).fill('idle')],props:[prop,...new Array(n-1).fill('none')],angles:new Array(n).fill('auto'),blocking:sample.characters.map((_,k)=>({...mark(k===0?-.75:.75,0),visible:k<2}))}))};
 await withComparatorPage(async({evalJS,pageErrors})=>{
  const data=await evalJS(`(async()=>{
   const project=${JSON.stringify(project)},names=${JSON.stringify(cues.map(c=>c[0]))};
   M2.setProject(project);const E=M2.engine,cv=document.createElement('canvas');cv.width=1280;cv.height=5*262+52;
   const g=cv.getContext('2d');g.fillStyle='#14212a';g.fillRect(0,0,cv.width,cv.height);g.fillStyle='#fff';g.font='bold 23px system-ui';g.fillText('M2 | Cámara inteligente y grúa: inicio, medio, fin',18,28);
   const rows=[];let stable=true;
   function inspect(id,t){M2.renderAt(t);const a=E.sceneState.sitcomCamera;return {id,t,camera:a||null,pos:E.camera.position.toArray(),fov:E.camera.fov,zoom:E.camera.zoom,actors:E.sceneState.actors.map(x=>[x.x,x.y,x.z,x.visible])};}
   for(const [w,h] of [[640,360],[360,640]]){
    M2.resize(w,h);
    for(let i=0;i<5;i++){
     const t=i*5, row=[];
     if(w>h){g.fillStyle='white';g.font='bold 16px system-ui';g.fillText(names[i],10,i*262+68);}
     for(const [j,phase] of [.12,2.5,4.88].entries()){
      const a=inspect(i,t+phase);row.push(a);
      const tw=w>h?300:112,th=w>h?169:199,x=(w>h?10+j*308:934+j*114),y=80+i*262;
      g.drawImage(E.canvas,x,y,tw,th);g.fillStyle='#fff';g.font='12px system-ui';g.fillText(phase.toFixed(2)+' s',x+2,y+th+15);
     }
     const again=inspect(i,t+2.5);stable&&=JSON.stringify(again)===JSON.stringify(row[1]);
     rows.push({id:i,aspect:w/h,samples:row});
    }
   }
   const moves=[...document.querySelector('#move').options].map(o=>o.value);
   return {stable,rows,moves,jpg:cv.toDataURL('image/jpeg',.93).split(',')[1]};
  })()`);
  assert.deepEqual(pageErrors,[]);assert.equal(data.stable,true);
  for(const c of ['smart','truckLeft','truckRight','craneLeft','craneRight'])assert.ok(data.moves.includes(c),c);
  for(const row of data.rows){
   const [a,,b]=row.samples;
   assert.ok(Math.hypot(...a.pos.map((x,i)=>x-b.pos[i]))>.025,row.id+' stationary '+row.aspect);
   if(row.id!==4)for(const sample of row.samples){assert.ok(safe(sample.camera),JSON.stringify(sample));assert.ok(sample.camera.motion?.gain>0);}
   if(row.id===1)assert.ok(row.samples.every(x=>x.camera.motion.protectedHands));
   if(row.id===2){assert.ok(b.pos[0]>a.pos[0]);assert.ok(b.pos[1]>a.pos[1]);}
   if(row.id===3)assert.ok(b.pos[0]<a.pos[0]);
  }
  const outdir=process.env.M2_CAMERA_EVIDENCE||path.join('evidence','smart-camera');fs.mkdirSync(outdir,{recursive:true});
  fs.writeFileSync(path.join(outdir,'CAMARAS.jpg'),Buffer.from(data.jpg,'base64'));
  fs.writeFileSync(path.join(outdir,'metrics.json'),JSON.stringify({...data,jpg:undefined},null,2));
  console.log(data.rows.map(r=>({id:r.id,aspect:r.aspect,motion:r.samples[1].camera?.motion,
   travel:Math.hypot(...r.samples[0].pos.map((x,i)=>x-r.samples[2].pos[i]))})));
 },{page:'index',probe:'!!window.M2?.ready',timeout:120000,webgl:true});
});
