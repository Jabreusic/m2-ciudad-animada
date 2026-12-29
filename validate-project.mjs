import fs from 'node:fs';
import {inspectProjectText,acceptsProject,formatProjectPreflight} from './src/project-preflight.js';
const args=process.argv.slice(2),strict=args.includes('--strict'),json=args.includes('--json');
const files=args.filter(x=>x!=='--strict'&&x!=='--json');
if(files.length!==1||files[0].startsWith('-')){
 console.error('Uso: node validate-project.mjs proyecto.json [--strict] [--json]');
 process.exitCode=1;
}else{
 try{
  const {report}=inspectProjectText(fs.readFileSync(files[0],'utf8'));
  const accepted=acceptsProject(report,strict);
  console.log(json?JSON.stringify({...report,strict,accepted},null,2):formatProjectPreflight(report)+'\n'+(accepted?'APROBADO':'BLOQUEADO'));
  if(!accepted)process.exitCode=2;
 }catch(e){console.error('No se pudo leer el archivo: '+e.message);process.exitCode=1;}
}
