// Non-mutating JSON preflight. Existing parser and project normalizer remain compatible.
import {validateProject,SCHEMA_VERSION} from './schema.js';
import {normalize} from './project.js';
import {parseProjectJson} from './project-import.js';
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const supportedVersions=new Set(['1.0','2.0','2.1',SCHEMA_VERSION]);
const val=x=>x===undefined?'(omitido)':JSON.stringify(x).slice(0,160);
const same=(a,b)=>Object.is(a,b)||(typeof a==='string'&&a.trim()!==''&&typeof b==='number'&&Number.isFinite(+a)&&+a===b);
function changes(a,b,path,out,actors){
 if(same(a,b))return;
 // Resolving an exact actor ID or name to its index is a lossless canonical conversion.
 if(typeof a==='string'&&Number.isInteger(b)&&b>=0&&/\.(speaker|actor|owner|to|from|driver|rider|attacker|defender)$/.test(path)&&(actors[b]?.id===a||actors[b]?.name===a))return;
 if(Array.isArray(a)&&Array.isArray(b)){
  const ids=new Map(b.filter(v=>object(v)&&typeof v.id==='string').map(v=>[v.id,v]));
  const uniqueIds=ids.size===b.length;
  if(a.length>b.length)out.push(path+': '+a.length+' elementos -> '+b.length);
  a.forEach((x,i)=>{const target=uniqueIds&&object(x)&&typeof x.id==='string'?ids.get(x.id):b[i];changes(x,target,path+'['+i+']',out,actors);});
  return;
 }
 if(object(a)&&object(b)){
  for(const k of Object.keys(a)){if(a[k]!==undefined)changes(a[k],Object.hasOwn(b,k)?b[k]:undefined,path?path+'.'+k:k,out,actors);}
  return;
 }
 if(a===undefined)return;
 // Report only authored values, not defaults the editor added.
 out.push(path+': '+val(a)+' -> '+val(b));
}
export function inspectProject(raw){
 const extraErrors=[],extraWarnings=[];
 if(object(raw)){
  const version=raw.schemaVersion==null?'1.0':String(raw.schemaVersion);
  if(!supportedVersions.has(version))extraWarnings.push('schemaVersion no reconocida: '+version+'. Usa '+SCHEMA_VERSION+' o una versión compatible.');
  for(const k of ['characters','captions','objects','vehicles','events','worlds','audioMarkers']){
   const a=raw[k];if(a===undefined)continue;
   if(!Array.isArray(a)){extraErrors.push(k+' debe ser una lista.');continue;}
   a.forEach((v,i)=>{if(!object(v))extraErrors.push(k+'['+i+'] debe ser un objeto.');});
  }
  const d=Number(raw.duration),caps=Array.isArray(raw.captions)?raw.captions.filter(object):[];
  const ids=new Set();
  for(const [i,q] of caps.entries()){
   if(typeof q.id==='string'&&q.id){if(ids.has(q.id))extraWarnings.push('ID de escena duplicado: '+q.id);ids.add(q.id);}
   if(Number.isFinite(+q.start)&&Number.isFinite(d)&&+q.start>=d)extraErrors.push('Escena #'+(i+1)+' empieza fuera de duration y se perdería.');
   if(Number.isFinite(+q.start)&&+q.start<0)extraWarnings.push('Escena #'+(i+1)+' empieza antes de 0; se recortaría.');
   for(const k of ['actions','angles','expressions','props','emotes','blocking','anchors','layers','interactions','combat','fx','subDialogue'])if(q[k]!==undefined&&q[k]!==null&&!Array.isArray(q[k]))extraWarnings.push('Escena #'+(i+1)+': '+k+' debe ser una lista.');
  }
  if(caps.length&&Number.isFinite(d)){
   const starts=caps.map(q=>+q.start).filter(Number.isFinite),ends=caps.map(q=>+q.end).filter(Number.isFinite);
   if(starts.length&&Math.min(...starts)>.25)extraWarnings.push('Hueco inicial: la primera escena empieza después de 0.');
   if(ends.length&&d-Math.max(...ends)>.25)extraWarnings.push('Hueco final: la última escena termina antes de duration.');
  }
  const elastic=raw.metadata?.m2UnifiedRig?.cartoonElasticity;
  if(elastic){
   if(!Array.isArray(elastic.cues))extraWarnings.push('cartoonElasticity.cues debe ser una lista.');
   else elastic.cues.forEach((q,i)=>{
    if(q?.actor!=='ciwa'||!raw.characters?.some?.(c=>c?.id===q.actor))extraWarnings.push('Elasticidad #'+(i+1)+': solo Ciwa existente está calibrado.');
    if(!Number.isFinite(q?.start)||q.start<0||!Number.isFinite(q?.duration)||q.duration<.75||q.duration>4||q.start+q.duration>d)extraWarnings.push('Elasticidad #'+(i+1)+': intervalo fuera de rango (0.75–4 s, dentro del proyecto).');
    if(q?.strength!==undefined&&(!Number.isFinite(q.strength)||q.strength<0||q.strength>1))extraWarnings.push('Elasticidad #'+(i+1)+': strength fuera de 0–1.');
   });
  }
 }
 let base;
 try{base=validateProject(raw)}catch(e){base={errors:['No se pudo validar la estructura: '+e.message],warnings:[],schemaVersion:SCHEMA_VERSION};}
 const errors=[...new Set([...base.errors,...extraErrors])],warnings=[...new Set([...base.warnings,...extraWarnings])],adjustments=[];
 if(!errors.length){try{changes(raw,normalize(raw),'',adjustments,raw.characters||[])}catch(e){errors.push('No se puede normalizar el proyecto: '+e.message);}}
 return {ok:!errors.length,schemaVersion:base.schemaVersion,errors,warnings,adjustments};
}
export function inspectProjectText(text){
 try{const raw=parseProjectJson(text);return {raw,report:inspectProject(raw)}}
 catch(e){return {raw:null,report:{ok:false,schemaVersion:SCHEMA_VERSION,errors:['JSON inválido: '+e.message],warnings:[],adjustments:[]}};}
}
export function acceptsProject(report,strict=false){return report.ok&&(!strict||(!report.warnings.length&&!report.adjustments.length));}
export function formatProjectPreflight(r){
 return ['M2 · Informe de validación ('+r.schemaVersion+')',r.errors.length+' errores · '+r.warnings.length+' avisos · '+r.adjustments.length+' ajustes de normalización','',...['errors','warnings','adjustments'].flatMap((k,i)=>[(['ERRORES (bloquean)','AVISOS (revisar)','AJUSTES (valor de entrada → normalizado)'][i]),...(r[k].length?r[k].map((x,j)=>(j+1)+'. '+x):['Ninguno.']),''])].join('\n');
}
