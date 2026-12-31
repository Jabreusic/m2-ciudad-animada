import test from 'node:test';
import assert from 'node:assert/strict';
import {normalize} from '../src/project.js';
import {direction} from '../src/story.js';
import {applyDialogueStaging,priorDialogueCue,dialogueActionAge} from '../src/dialogue-staging.js';
import {resolveSitcomCoverage,joinSitcomCoverage,resolveDialogueRail} from '../src/sitcom-camera.js';
const mark=x=>({manual:true,visible:true,x,z:.9,endX:x,endZ:.9});
const cue=(id,start,end,speaker,move,look)=>({id,start,end,speaker,text:'Mira.',world:'restauranteComedor',space:'inside',camera:'sitcomThree',move,actions:['talk','idle','idle'],angles:['partner','partner','partner'],blocking:[mark(-1.55),mark(0),mark(1.65)],layers:look.map(lookAt=>({lookAt}))});
const project=normalize({schemaVersion:'3.0',duration:5,demo:false,characters:['joan','ciwa','japosai'].map(id=>({id,name:id})),metadata:{m2DialogueStaging:{enabled:true}},captions:[cue('a',0,2,0,'push',['ciwa','joan','joan']),cue('b',2,5,2,'truckRight',['japosai','japosai','ciwa'])]});
test('opens free dialogue torsos, preserves target direction and eases switch',()=>{
 const s=direction(project,1);applyDialogueStaging(project,s,1);
 assert.ok(s.actors.every(a=>a.dialogueStaged&&Math.abs(a.worldYaw)<.81));
 assert.ok(s.actors.every(a=>Math.abs(Math.abs(a.attentionYaw+a.worldYaw)-Math.PI/2)<.01));
 const n=direction(project,2.001),p=direction(project,1.999);
 applyDialogueStaging(project,n,2.001,p);
 assert.ok(Math.abs(n.actors[1].worldYaw-s.actors[1].worldYaw)<.01);
 const late=direction(project,2.6);applyDialogueStaging(project,late,2.6,p);assert.ok(late.actors[1].worldYaw>0);
 const original=direction(project,1),saved=original.actors[0].worldYaw;
 original.actors[0].walking=true;applyDialogueStaging(project,original,1);
 assert.equal(original.actors[0].worldYaw,saved);assert.equal(original.actors[0].dialogueStaged,undefined);
 const off={...project,metadata:{}};const old=direction(off,1),before=JSON.stringify(old.actors);applyDialogueStaging(off,old,1);assert.equal(JSON.stringify(old.actors),before);
});
test('same group camera joins without a discontinuity, cut mode remains independent',()=>{
 const current=direction(project,2.001),prev=priorDialogueCue(project,current,2.001);assert.equal(prev.id,'a');
 const prior=direction(project,1.999);
 const config=(s,t)=>({raw:'sitcomThree',pick:'duo',scene:s,characters:project.characters,aspect:16/9,cue:s.cue,time:t,project});
 const a=resolveSitcomCoverage(config(prior,1.999)),b=resolveSitcomCoverage(config(current,2.001));
 const join=joinSitcomCoverage(a,b,current,project.characters,16/9,.001);
 assert.ok(Math.hypot(...a.pos.map((v,i)=>v-join.pos[i]))<.02);
 assert.deepEqual(joinSitcomCoverage(a,b,current,project.characters,16/9,.7),b);
 assert.deepEqual(joinSitcomCoverage(a,{...b,mode:'single'},current,project.characters,16/9,.1),{...b,mode:'single'});
});

test('group rail has no jumps at individual speaker boundaries',()=>{
 const cameras=Array.from({length:120},(_,i)=>{const t=i/24,s=direction(project,t);return resolveDialogueRail({raw:'sitcomThree',pick:'duo',scene:s,characters:project.characters,aspect:16/9,cue:s.cue,time:t,project});});
 assert.ok(cameras.every(c=>c?.rail?.first===0&&c.rail.last===1&&!c.blocked&&!c.overlap));
 const steps=cameras.slice(1).map((v,i)=>Math.hypot(...v.pos.map((n,j)=>n-cameras[i].pos[j])));
 assert.ok(Math.max(...steps)<.035);
});

test('dialogue boundaries carry action clock onward but real gesture changes restart it',()=>{
 const p=structuredClone(project);
 p.captions[0].actions[0]='point';p.captions[1].actions[0]='point';
 assert.ok(Math.abs(dialogueActionAge(p,1,0,2.001)-2.001)<1e-6);
 const curr=direction(p,2.001),prev=direction(p,1.999);
 applyDialogueStaging(p,curr,2.001,prev);
 assert.ok(curr.actors[0].attentionSettled);assert.equal(curr.actors[0].attentionTurn,0);
 assert.ok(curr.actors[0].actionElapsed>2);
 p.captions[1].actions[0]='handsOnHead';
 assert.ok(dialogueActionAge(p,1,0,2.001)<.01);
 p.captions[1].actions[0]='point';p.events.push({type:'actorLayer',actor:0,start:2.5,end:3,upperAction:'think'});
 assert.ok(Math.abs(dialogueActionAge(p,1,0,2.7)-.2)<1e-6);
 assert.ok(Math.abs(dialogueActionAge(p,1,0,3.1)-.1)<1e-6);
});
