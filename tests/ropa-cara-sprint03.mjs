import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';

const files=['src/art.js','src/urban.js','src/animation-lab/rig3d/garment-skin.js','src/animation-lab/rig3d/cartoon9-head.js','src/animation-lab/rig3d/cartoon9-garment.js'];
const overrides=new Map(files.map(f=>[f,execFileSync('git',['show','d12921a:'+f])]));
const out=path.resolve('demos/ropa-cara-sprint03');
fs.mkdirSync(out,{recursive:true});
const run=async(label,old)=>{
 await withComparatorPage(async({evalJS,pageErrors})=>{
 const r=await evalJS(`(async()=>{
  const {buildHeadProxy3D}=await import('/src/animation-lab/rig3d/head-proxy.js');
  const {renderCartoon9Head}=await import('/src/animation-lab/rig3d/cartoon9-head.js');
  const {createUnifiedActorRenderer,DEFAULT_UNIFIED_RIG_CONFIG}=await import('/src/animation-lab/rig3d/unified-renderer.js');
  const {prepareArt,withPrints}=await import('/src/art.js');
  const cap=await(await fetch('/demos/animation-lab/cap03.json')).json();
  const assets=['estrella-con-audifonos','klk','rayo-alado','paisaje-tropical','microfono'];
  const cat=await(await fetch('/assets/decals/catalogo.json')).json();
  const ids=cat.tandas[0].iconos.map(v=>v.id);
  const chosen=cap.characters.map((s,i)=>({id:'print-'+i,actor:i,mode:'shirt',start:0,end:1,width:.58,x:0,y:0,asset:ids.includes(assets[i])?assets[i]:ids[i%ids.length]}));
  await prepareArt({duration:1,characters:cap.characters,metadata:{m2Art:chosen}});
  const degs=[0,30,45,60,90,180,-30,-45,-60,-90], cw=205,ch=218, sheets=[];
  const sheet=document.createElement('canvas');sheet.width=cw*degs.length;sheet.height=ch*cap.characters.length+48;
  const g=sheet.getContext('2d');g.fillStyle='#172435';g.fillRect(0,0,sheet.width,sheet.height);g.fillStyle='white';g.font='bold 18px Arial';g.fillText('${label.toUpperCase()} | CARTOON9 3/4',12,25);
  const cv=document.createElement('canvas');cv.width=220;cv.height=220;const ctx=cv.getContext('2d',{willReadFrequently:true});
  const compare=(a,b)=>{let diff=0,active=0;for(let k=0;k<a.length;k+=4){if(!a[k+3]&&!b[k+3])continue;active++;if(Math.max(...[0,1,2,3].map(j=>Math.abs(a[k+j]-b[k+j])))>15)diff++;}return diff/Math.max(active,1);};
  const heads=[],bodies=[];
  for(const [i,spec] of cap.characters.entries()){
   const proxy=buildHeadProxy3D(spec,i);
   for(const [j,deg] of degs.entries()){
    const ev={proxy,params:{yaw:deg*Math.PI/180,pitch:0,roll:0,expression:'neutral',speaking:true,jawOpen:.8,viseme:'A'},centerProj:{x:110,y:108,k:1},scale:1.01,cartoon9Backend:'gpu'};
    ctx.clearRect(0,0,220,220);const rep=renderCartoon9Head(ctx,ev),gpu=ctx.getImageData(0,0,220,220).data;
    const x=j*cw,y=48+i*ch;g.fillStyle='#eee0c8';g.fillRect(x+3,y+20,cw-6,ch-22);g.drawImage(cv,0,0,220,220,x+4,y+20,cw-8,ch-22);g.fillStyle='white';g.font='bold 13px Arial';g.fillText(spec.name+' / '+deg,x+7,y+15);
    let parity=null;
    if(!${old}&&[0,45,-45,90,180].includes(deg)){ctx.clearRect(0,0,220,220);renderCartoon9Head(ctx,{...ev,cartoon9Backend:'cpu'});parity=compare(gpu,ctx.getImageData(0,0,220,220).data);}
    heads.push({actor:spec.id,deg,eyes:rep.eyeSides??null,eyePixels:rep.eyePixels,backend:rep.backend,mouth:rep.mouthPixels,parity});
   }
  }
  sheets.push(sheet.toDataURL().split(',')[1]);
  const cases=[['idle',0],['talk',45],['talk',-45],['idle',90],['idle',180],['crouch',45],['celebrate',-45]];
  const bodySheet=document.createElement('canvas'),bw=210,bh=320;bodySheet.width=bw*cases.length;bodySheet.height=bh*cap.characters.length+48;
  const bg=bodySheet.getContext('2d');bg.fillStyle='#172435';bg.fillRect(0,0,bodySheet.width,bodySheet.height);bg.fillStyle='white';bg.font='bold 18px Arial';bg.fillText('${label.toUpperCase()} | VESTUARIO Y POSES',12,25);
  const bcv=document.createElement('canvas');bcv.width=320;bcv.height=540;const bc=bcv.getContext('2d',{willReadFrequently:true});
  for(const [i,spec] of cap.characters.entries()){
   const render=createUnifiedActorRenderer(spec,i);
   for(const [j,[action,deg]] of cases.entries()){
    const pose={action,upperAction:action,expression:'neutral',relYaw:deg*Math.PI/180,elapsed:.55,cueElapsed:.55,cueDuration:2,speaking:action==='talk',mouth:.8,viseme:'A'};
    const draw=backend=>{bc.clearRect(0,0,320,540);return withPrints(chosen,.55,i,()=>render(bc,.55,pose,{...DEFAULT_UNIFIED_RIG_CONFIG,visualVersion:'cartoon9',visualBackend:backend}));};
    const rep=draw('gpu'),gpu=bc.getImageData(0,0,320,540).data;
    const x=j*bw,y=48+i*bh;bg.fillStyle='#e8ddc9';bg.fillRect(x+3,y+20,bw-6,bh-22);bg.drawImage(bcv,0,0,320,540,x+5,y+22,bw-10,bh-26);bg.fillStyle='white';bg.font='bold 13px Arial';bg.fillText(spec.name+' / '+action+' '+deg,x+5,y+15);
    let parity=null;
    if(!${old}&&['crouch','celebrate'].includes(action)){draw('cpu');parity=compare(gpu,bc.getImageData(0,0,320,540).data);}
    bodies.push({actor:spec.id,outfit:spec.outfit,action,deg,used:rep.used,head:rep.telemetry?.cartoon9Head?.backend,upper:rep.telemetry?.shirt5?.backend,lower:rep.telemetry?.art4?.backend,collapsed:rep.telemetry?.garmentMesh?.shirt?.collapsed,print:rep.telemetry?.printPixels||0,parity});
   }
  }
  sheets.push(bodySheet.toDataURL().split(',')[1]);
  return {sheets,heads,bodies};
 })()`);
 for(const [i,png] of r.sheets.entries())fs.writeFileSync(path.join(out,label+'-'+(i?'ropa':'cara')+'.png'),Buffer.from(png,'base64'));
 fs.writeFileSync(path.join(out,label+'.json'),JSON.stringify({heads:r.heads,bodies:r.bodies},null,2));
 assert.deepEqual(pageErrors,[]);
 if(!old){
  assert.ok(r.heads.every(x=>x.backend==='gpu'),JSON.stringify(r.heads.filter(x=>x.backend!=='gpu')));
  assert.ok(r.heads.every(x=>x.parity===null||x.parity<.012),'head CPU/GPU parity');
  assert.ok(r.heads.filter(x=>Math.abs(x.deg)===45).every(x=>Math.min(x.eyes.left,x.eyes.right)/Math.max(x.eyes.left,x.eyes.right)>.36),'readable far eye at 45');
  assert.ok(r.heads.filter(x=>x.deg===180).every(x=>x.eyePixels===0&&x.mouth===0),'rear clear');
  assert.ok(r.bodies.every(x=>x.used&&x.head==='gpu'&&x.upper==='gpu'&&x.lower==='gpu'&&x.collapsed===0),JSON.stringify(r.bodies.filter(x=>!x.used||x.upper!=='gpu'||x.collapsed!==0)));
  assert.ok(r.bodies.every(x=>x.parity===null||x.parity<.02),'body CPU/GPU parity');
  assert.ok(r.bodies.filter(x=>x.deg===180).every(x=>x.print===0),'no back prints');
 }
 console.log(label,JSON.stringify({heads:r.heads.length,bodies:r.bodies.length,gpuHeads:r.heads.filter(x=>x.backend==='gpu').length,gpuBodies:r.bodies.filter(x=>x.upper==='gpu'&&x.lower==='gpu').length,far45:r.heads.filter(x=>Math.abs(x.deg)===45).map(x=>[x.actor,x.deg,x.eyes]),maxHeadParity:Math.max(...r.heads.map(x=>x.parity||0)),maxBodyParity:Math.max(...r.bodies.map(x=>x.parity||0))}));
 },{page:'spatial-2d-rig-lab',probe:'Boolean(window.rig3dLab)',timeout:180000,webgl:true,overrides:old?overrides:undefined});
};
await run('despues',false);
await run('antes',true);
