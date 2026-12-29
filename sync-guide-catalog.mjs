import fs from 'node:fs';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {buildCapabilitiesManifest} from './src/schema.js';
// All these rows are exhaustive catalog lists; narrative examples remain hand-written.
export const guideCatalogRows=Object.freeze({gender:'genders',age:'ages',build:'builds',style:'haircuts',facialHair:'facialHairs',outfit:'outfits',bottom:'bottoms',shoes:'shoeTypes',headwear:'headwears',eyewear:'eyewears',accessory:'accessories',actions:'actions',angles:'angles',expressions:'expressions',props:'props',emotes:'emotes',headAction:'headActions',torsoAction:'torsoActions',world:'worldArchetypes',actionMode:'actionModes',camera:'cameras',move:'moves',Muebles:'modularFurniture',mode:'anchorModes','voice.fx':'voiceEffects',voiceStyle:'voiceStyles',light:'lights',weather:'weathers',filter:'filters',textStyle:'textStyles',transition:'transitions',blurMode:'blurModes',crowdMode:'crowdModes',crowdType:'crowdTypes',ambience:'ambiences',sfx:'sfx','fx[].type':'fxTypes','combat[].move':'combatMoves','vehicles[].type':'vehicleTypes','objects[].type':'objectTypes','events[].type':'eventTypes','interactions[].type':'interactionTypes'});
export function syncGuideCatalog(text,cap=buildCapabilitiesManifest()){
 const lines=text.split(/\r?\n/),bt=String.fromCharCode(96);
 for(const [label,key] of Object.entries(guideCatalogRows)){
  const prefix='| '+bt+label+bt+' |',indices=lines.map((line,i)=>line.startsWith(prefix)?i:-1).filter(i=>i>=0);
  if(indices.length!==1||!Array.isArray(cap[key]))throw Error('Catalog row invalid: '+label);
  const codes=key==='cameras'?[...cap[key],...cap.dynamicActorCameras]:cap[key];
  lines[indices[0]]=prefix+' '+[...new Set(codes)].map(k=>bt+k+bt).join(', ')+' |';
 }
 return lines.join('\n');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const file=fileURLToPath(new URL('./GUIA-IA.md',import.meta.url)),text=fs.readFileSync(file,'utf8'),next=syncGuideCatalog(text);
 if(process.argv.includes('--write')){fs.writeFileSync(file,next);console.log('Catálogo de guía sincronizado.');}
 else if(next!==text.replace(/\r\n/g,'\n')){console.error('La guía tiene tablas desactualizadas. Ejecuta node sync-guide-catalog.mjs --write');process.exitCode=1;}
 else console.log('Tablas coinciden con capabilities.json generado.');
}
