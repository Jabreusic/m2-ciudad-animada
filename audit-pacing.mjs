#!/usr/bin/env node
// M2 Sitcom Pacing Auditor & WAV Timeline Packer CLI (zero external dependencies).
// Usage:
//   node audit-pacing.mjs <project.json> [--voices voice-timing.json] [--wav-dir ./voces]
//                         [--min-dead 1.2] [--default-pause 0.18] [--pack out.json] [--json]
import fs from 'node:fs';
import path from 'node:path';
import {analyzePacing,formatPacingReport,normalizeVoiceDurations} from './src/pacing.js';
import {packVoiceTimeline,parseWavDuration} from './src/voice-engine.js';

function parseArgs(argv){
 const out={files:[],flags:{}};
 for(let i=0;i<argv.length;i++){
  const a=argv[i];
  if(a.startsWith('--')){
   const key=a.slice(2);
   const next=argv[i+1];
   if(key==='json'||key==='help'||!next||next.startsWith('--'))out.flags[key]=true;
   else{out.flags[key]=next;i++;}
  }else{
   out.files.push(a);
  }
 }
 return out;
}

function loadWavDir(dir){
 const map=new Map();
 if(!fs.existsSync(dir))throw Error('No existe la carpeta de WAVs: '+dir);
 for(const entry of fs.readdirSync(dir)){
  if(!entry.toLowerCase().endsWith('.wav'))continue;
  const full=path.join(dir,entry);
  const id=path.basename(entry,path.extname(entry));
  const dur=parseWavDuration(fs.readFileSync(full));
  map.set(id,+dur.toFixed(4));
 }
 return map;
}

const {files,flags}=parseArgs(process.argv.slice(2));
if(flags.help||!files.length){
 console.log('Uso: node audit-pacing.mjs <proyecto.json> [--voices voice-timing.json] [--wav-dir ./voces] [--min-dead 1.2] [--default-pause 0.18] [--pack salida.json] [--json]');
 process.exit(files.length?0:1);
}

const projectPath=path.resolve(files[0]);
const rawProject=JSON.parse(fs.readFileSync(projectPath,'utf8'));

const voiceMap=new Map();
if(flags.voices){
 const vData=JSON.parse(fs.readFileSync(path.resolve(flags.voices),'utf8'));
 for(const [k,v] of normalizeVoiceDurations(vData))voiceMap.set(k,v);
}
if(flags['wav-dir']){
 for(const [k,v] of loadWavDir(path.resolve(flags['wav-dir'])))voiceMap.set(k,v);
}

const auditOpts={
 voiceDurations:voiceMap.size?voiceMap:null,
 minDeadSpan:flags['min-dead']?Number(flags['min-dead']):1.2,
 maxVoiceTail:flags['max-tail']?Number(flags['max-tail']):.9,
 maxStaticCamera:flags['max-static']?Number(flags['max-static']):8
};

const before=analyzePacing(rawProject,auditOpts);

if(flags.pack){
 const packed=packVoiceTimeline(rawProject,voiceMap,{
  defaultPause:flags['default-pause']!==undefined?Number(flags['default-pause']):.18
 });
 const outPath=path.resolve(flags.pack);
 fs.writeFileSync(outPath,JSON.stringify(packed,null,2),'utf8');
 const after=analyzePacing(packed,auditOpts);
 if(flags.json){
  console.log(JSON.stringify({before,after,packedPath:outPath},null,2));
 }else{
  console.log('=== ANTES ===');
  console.log(formatPacingReport(before));
  console.log('\n=== DESPUÉS DE EMPAQUETAR ('+path.basename(outPath)+') ===');
  console.log(formatPacingReport(after));
 }
}else if(flags.json){
 console.log(JSON.stringify(before,null,2));
}else{
 console.log(formatPacingReport(before));
}
