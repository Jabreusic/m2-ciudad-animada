// M2: auditoria de prepublicacion, solo lectura. No toca el indice ni el proyecto.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const tracked=new Set(git('ls-files').split(/\r?\n/));
const seen=new Set(),missing=[],untracked=[];
function walk(rel){
 rel=path.posix.normalize(rel.replace(/\\/g,'/'));
 if(seen.has(rel))return;seen.add(rel);
 const abs=path.join(root,rel);if(!fs.existsSync(abs)){missing.push(rel);return;}
 if(!tracked.has(rel))untracked.push(rel);
 if(!/\.(js|mjs)$/.test(rel))return;
 const source=fs.readFileSync(abs,'utf8');
 for(const m of source.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.[^'"]+)['"]/g))if(/\.(js|mjs)$/.test(m[1]))walk(path.posix.join(path.posix.dirname(rel),m[1]));
}
for(const file of ['src/studio.js','src/app.js','src/character-lab.js'])walk(file);
const caps=JSON.parse(fs.readFileSync(path.join(root,'capabilities.json'),'utf8'));
const doc=fs.readFileSync(path.join(root,'GUIA-IA.md'),'utf8');
const renderer=fs.readFileSync(path.join(root,'src/animation-lab/rig3d/unified-renderer.js'),'utf8');
const pending=git('ls-files','--others','--exclude-standard').split(/\r?\n/).filter(Boolean);
let bytes=0;for(const p of pending){try{bytes+=fs.statSync(path.join(root,p)).size}catch{}}
const report={head:git('rev-parse','--short','HEAD'),modules:seen.size,missing,untrackedImports:untracked,untrackedFileCount:pending.length,untrackedSizeMB:Math.round(bytes/1048576*10)/10,manifestMentionsUnified:/m2UnifiedRig|unifiedRig/i.test(JSON.stringify(caps)),guideMentionsUnified:doc.includes('m2UnifiedRig'),rendererMentionsAnatomy:/\banatomy\s*[:=]|\banatomyVersion\b/.test(renderer),warning:'Este analisis estatico no certifica la animacion ni la exportacion. Ejecutar suite, prueba editor, grabacion y revision visual.'};
console.log(JSON.stringify(report,null,2));
if(missing.length)process.exitCode=1;
if(process.argv.includes('--release')&&(untracked.length||!report.manifestMentionsUnified||!report.guideMentionsUnified||!report.rendererMentionsAnatomy))process.exitCode=2;
