import {withComparatorPage} from '../../performance-engine/verify-browser.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='demos/animation-lab/';
await withComparatorPage(async({evalJS,pageErrors})=>{
  const data=await evalJS(`(()=>{
    const {handRigs,renderSingleCloseUp:show,HAND_POSES}=handRigLab;
    const m=document.createElement('canvas');m.width=1440;m.height=1140;
    const g=m.getContext('2d');g.fillStyle='#f5e7d0';g.fillRect(0,0,m.width,m.height);
    const angles=[0,45,90,135,180,-90];
    const props=['glass','phone','guitar','knob','handlebar'];
    for(const [i,type] of ['open',...props].entries())for(const [j,a] of angles.entries()){
      g.save();g.translate(j*240,i*190);g.beginPath();g.rect(0,0,240,190);g.clip();
      show(g,handRigs.joan,j===5?'left':'right',type,i?type:'none',a*Math.PI/180,{},null,{},
        {originX:112,originY:125,scale:2.65,perspective:0});
      g.fillStyle='#172439';g.font='13px system-ui';g.fillText(type+' '+a+'°',8,16);g.restore();
    }
    return m.toDataURL().split(',')[1]
  })()`);
  writeFileSync(out+'grips-contact.png',Buffer.from(data,'base64'));
  assert.deepEqual(pageErrors,[]);
},{page:'hand-rig-lab',probe:'!!window.handRigLab'});
