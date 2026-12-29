// Run only from the repository root. Original lab fixtures are read-only.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {homedir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {withComparatorPage} from '../src/performance-engine/verify-browser.mjs';
const kind=process.argv[2],root=resolve('src/animation-lab/rig3d');
const prior=process.argv.includes('--prior'),diagnostic=process.argv.includes('--alex');
if(diagnostic&&prior)throw Error('Use the archived pre-change Alex view in tests/astra-next/prior.');
if(diagnostic&&!process.argv.includes('--next'))throw Error('Use --next --alex');
const out=resolve(process.argv.includes('--next')?'tests/astra-next'+(prior?'/prior':''):'tests/astra-evidence');
mkdirSync(out,{recursive:true});
const garment=join(homedir(),'Downloads','M2-Garment-Mesh');
const glass=join(homedir(),'Downloads','M2-Lab-Actuacion30');
const read=path=>readFileSync(path,'utf8');
const url=p=>pathToFileURL(p).href;
if(kind==='scan'||kind==='glass'){
  const isGlass=kind==='glass',p=JSON.parse(read(isGlass?join(glass,'Lab-Actuacion30.json'):join(garment,'Garment-Mesh.json')));
  const lo=isGlass?140:0,hi=isGlass?490:360;
  if(isGlass)Object.assign(p.metadata.m2UnifiedRig,{baseVersion:'v2',motionVersion:'v3',skinVersion:'v3'});
  await withComparatorPage(async({evalJS,pageErrors})=>{
    await evalJS(`(async()=>{M2.setProject(await(await fetch('/astra.json')).json());M2.resize(450,800);
      window.collect=i=>{M2.renderAt(i/24);return {t:i/24,B:M2.engine.actors.map(a=>{
        const r=a.unifiedReport;if(!r?.used)return null;
        const {id,contacts,jointWorld,worldFeet,walking,yaw}=r,b=r.telemetry.balance;
        return {id,contacts,jointWorld,worldFeet,walking,yaw,telemetry:{balance:{distance:b.distance,feet:b.feet.map(f=>({grounded:f.grounded,min:f.min}))}}};
      })}}})()`);
    const data=[];
    for(let f=lo;f<hi;f+=10)data.push(...await evalJS('Array.from({length:10},(_,j)=>collect('+f+'+j))'));
    writeFileSync(join(out,kind+'.json'),JSON.stringify(data));
    if(pageErrors.length)throw Error(pageErrors[0]);
  },{page:'index',probe:'!!window.M2?.ready',timeout:60000,overrides:new Map([['astra.json',JSON.stringify(p)]]),webgl:true});
}else{
  // Reuse the supplied render programs without overwriting their references.
  const file={garment:join(garment,'render.mjs'),chapter:join(root,'chapter-abc-v2.mjs'),cafe:join(root,'verify-reusable-acting.mjs')}[kind];
  let src=read(file).replaceAll('import.meta.url',JSON.stringify(url(file)))
    .replace(/^(import .+ from )'([.][^']+)'/gm,(_,prefix,p)=>prefix+"'"+new URL(p,url(file)).href+"'")
    .replace("out=join(homedir(),'Downloads','M2-Garment-Mesh')","out="+JSON.stringify(out))
    .replace("path.join(ROOT, 'demos/animation-lab')",JSON.stringify(out))
    .replace("out='demos/animation-lab/cap03-acting-v2-abc'","out="+JSON.stringify(join(out,'chapter')));
  if(diagnostic&&kind==='chapter'){
    src=src.replace(JSON.stringify(join(out,'chapter')),JSON.stringify(join(out,'alex')))
     .replace('cv.width=1350;cv.height=842','cv.width=600;cv.height=720')
     .replace('lossless===null?[2]:[0,1,2]','[2]')
     .replace('g.drawImage(M2.engine.canvas,i*450,42);',`
        const j=p.characters.findIndex(c=>c.id==='alex');
        const im=M2.engine.actors[j].sprite.material.map.image;
        g.fillStyle='#b0c7cd';g.fillRect(0,42,600,678);
        g.drawImage(im,im.width*.29,im.height*.23,im.width*.42,im.height*.45,0,42,600,678);
        g.fillStyle='#fff';g.font='bold 19px Arial';
        g.fillText('ALEX   /   f '+frame+'    '+t.toFixed(3)+' s    '+(record.actors.find(x=>x.id==='alex').contacts.some(c=>c.kind==='plate')?'APOYO':'RETIRADA'),18,29);
     `)
     .replace(/  const sheet=await evalJS[\s\S]*?if\(process.argv.includes/, '  if(process.argv.includes')
     .replace("'-i',join(dir,'Cap03-Voces-stem.wav'),'-t','20','-c:a','aac',","")
     .replace('let i=0;i<480','let i=336;i<408')
     .replace(/const stats=audit\(contacts\);[\s\S]*?checkActing\(stats\);/,"");
  }
  if(kind==='cafe'){
    if(process.argv.includes('--next')){
      src=src.replace('totalSec = 8','totalSec = 20').replaceAll('192','480')
        .replace('const director = createActingDirector(script);',`
          script.duration=20;
          for(const [i,actor,target,start,end] of [
            [0,'lia','chris',8.4,11.7],[1,'chris','lia',10.8,13.7],
            [2,'lia','japosai',13.2,16.1],[3,'chris','japosai',15.6,19.6],
            [4,'japosai','chris',9.4,12.5],[5,'japosai','lia',14.9,18.8]
          ])script.beats.push({id:'rest'+i,actor,target,start,end,focus:target,
              intent:'escuchar',emotion:'neutral',energy:.31,gesture:'neutral',blinkAt:[start+.26]});
          const director = createActingDirector(script);`);
    }
    src=src.replace("const director = createActingDirector(script);","const director=createActingDirector(script);const {playExchange}=await import('/tests/astra-cafe.js');")
     .replace(/      solveActor\('lia',[\s\S]*?solveActor\('chris',.*?;/,"      playExchange(ctx,t,cast,director,frameReport);")
     .replace('let maxArmErr = 0','const trajectory=[];let maxArmErr = 0')
     .replace('if (rep.actors.lia.fallback)',"trajectory.push(rep);if (rep.actors.lia.fallback)")
     .replace('scene: script.scene,','trajectory,scene: script.scene,')
     .replace('console.log(JSON.stringify(res.metrics, null, 2))','console.log(res.metrics.maxGlassErr)');
  }
  if(kind==='cafe'&&process.argv.includes('--next')&&!prior)src=src.replace('playExchange(ctx,t,cast,director,frameReport);','playExchange(ctx,t,cast,director,frameReport,true);');
  if(!src.includes(JSON.stringify(out).slice(1,-1)))throw Error('Output redirection failed');
  if(diagnostic&&!src.includes("out="+JSON.stringify(join(out,'alex'))))throw Error('Missing diagnostic redirect');
  try{await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))}
  catch(e){console.error(e.message);process.exitCode=1}
}
