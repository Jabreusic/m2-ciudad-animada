import {withComparatorPage} from '../../performance-engine/verify-browser.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const acting=process.argv.includes('--acting');
const out='demos/animation-lab/';
await withComparatorPage(async({evalJS,pageErrors})=>{
  const {image,metrics}=await evalJS(`(async()=>{
    const {renderCalibratedV3Head:draw}=await import('/src/animation-lab/rig3d/head-v3-morphed.js');
    const {buildHeadProxy3D}=await import('/src/animation-lab/rig3d/head-proxy.js');
    const {characters}=await (await fetch('/demos/animation-lab/cap03.json')).json();
    const canvas=document.createElement('canvas'),sheet=document.createElement('canvas');
    const angles=${acting?'[86,96,100,102,104,106,108,110,112,114,116,118,120,124,130,144]':'[0,56,68,72,76,86,96,102,106,110,114,120,124,144,160,180]'};
    const size=192, tile=104;
    canvas.width=canvas.height=size;sheet.width=angles.length*tile;sheet.height=7*tile+24;
    const c=canvas.getContext('2d',{willReadFrequently:true}),g=sheet.getContext('2d');
    g.fillStyle='#273449';g.fillRect(0,0,sheet.width,sheet.height);g.fillStyle='white';g.font='14px system-ui';
    angles.forEach((a,j)=>g.fillText(a+'°',j*tile+35,17));
    const metrics={};
    characters.forEach((spec,i)=>{
      const proxy=buildHeadProxy3D(spec,i);
      const diff={};let prev;
      for(let a=-180;a<=180;a+=2){
        c.fillStyle='#f6e9cf';c.fillRect(0,0,size,size);
        draw(c,{proxy,params:{acting:${acting},yaw:a*Math.PI/180,expression:'neutral'},centerProj:{x:96,y:104,k:1},scale:.94});
        const buf=c.getImageData(0,0,size,size).data;
        if(prev){
          let sum=0;
          for(let k=0;k<buf.length;k++)sum+=Math.abs(buf[k]-prev[k]);
          diff[a]=+(sum/(size*size*3)).toFixed(3);
        }
        prev=buf;
        if(angles.includes(a))g.drawImage(canvas,angles.indexOf(a)*tile,i*tile+24,tile,tile);
      }
      metrics[spec.id]=diff;
    });
    return {metrics,image:sheet.toDataURL().split(',')[1]};
  })()`);
  writeFileSync(out+(acting?'continuity-acting':'continuity-contact')+'.png',Buffer.from(image,'base64'));
  writeFileSync(out+(acting?'continuity-acting':'continuity-contact')+'.json',JSON.stringify(metrics,null,2));
  for(const [name,d] of Object.entries(metrics)){
    console.log(name,d[72],Object.entries(d).filter(([a])=>a>0).sort((a,b)=>b[1]-a[1]).slice(0,4));
    assert.equal(Object.keys(d).length,180);
    assert.ok(Math.max(...Object.values(d))<11,name+' peak MAD');
    assert.ok(Math.max(d[72],d[-70])<9,name+' profile MAD');
  }
  assert.deepEqual(pageErrors,[]);
},{lab:true});
