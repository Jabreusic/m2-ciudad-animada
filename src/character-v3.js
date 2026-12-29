// M2 Character Engine V3: Parametric anatomy, facial structure, 3-layer hair,
// skeletal proportions, procedural text visemes, and signature cast presets.

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=(x,f)=>Number.isFinite(Number(x))?Number(x):f;
const lerp=(a,b,u)=>a+(b-a)*u;
const hexColor=(x,f)=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x:f;

export const headShapes={
 oval:'Ovalada',
 round:'Redonda',
 square:'Cuadrada',
 pear:'Pera / Mejillas anchas',
 heart:'Corazón',
 long:'Alargada',
 diamond:'Diamante',
 angular:'Angular / Afilada'
};
export const jawShapes={
 soft:'Suave',
 square:'Cuadrada',
 pointed:'Puntiaguda',
 wide:'Ancha',
 heavy:'Pesada / Llena'
};
export const chinShapes={
 rounded:'Redondeado',
 pointed:'Puntiagudo',
 square:'Cuadrado',
 cleft:'Con hoyuelo',
 wide:'Ancho',
 receded:'Retraído'
};
export const noseShapes={
 button:'Botón / Clásica',
 broad:'Ancha / Redondeada',
 long:'Larga',
 pointed:'Puntiaguda',
 hooked:'Aguileña / Curva',
 flat:'Chata',
 roman:'Romana / Recta',
 upturned:'Respingada'
};
export const eyeShapes={
 round:'Redondos',
 almond:'Almendrados',
 hooded:'Encapotados / Relajados',
 narrow:'Estrechos',
 wide:'Grandes / Expresivos',
 droopy:'Caídos',
 sharp:'Afilados / Felinos'
};
export const browShapes={
 natural:'Naturales',
 thick:'Gruesas',
 arched:'Arqueadas',
 flat:'Rectas',
 angled:'En V / Intensas',
 bushy:'Pobladas',
 thin:'Finas',
 unibrow:'Uniceja'
};
export const lipShapes={
 classic:'Clásicos',
 full:'Gruesos / Carnosos',
 thin:'Finos',
 wide:'Anchos',
 bow:'Arco definido',
 smirk:'Asimétricos',
 plump:'Muy voluminosos'
};
export const earShapes={
 normal:'Normales',
 round:'Redondas',
 pointed:'Puntiagudas / Demoníacas',
 protruding:'Abiertas / Grandes',
 small:'Pequeñas / Pegadas'
};
export const complexions={
 smooth:'Lisa / Limpia',
 warmBlush:'Rubor cálido',
 freckles:'Pecas marcadas',
 weathered:'Curtida / Sombras',
 rosy:'Sonrosada',
 blemished:'Textura natural',
 scar:'Cicatriz',
 ashen:'Pálida / Ceniza',
 glow:'Luminosa'
};
export const hairFrontStyles={
 auto:'Automático (según peinado)',
 none:'Sin flequillo / Despejado',
 bangs:'Flequillo recto',
 curtain:'Cortina abierta',
 curlyTop:'Rizos arriba',
 quiff:'Copete / Quiff',
 spiky:'De punta',
 sideSweep:'Barrido lateral',
 dreadsFront:'Dreadlocks frontales',
 braidsFront:'Trenzas frontales',
 afroCrown:'Corona afro',
 slickBack:'Peinado hacia atrás',
 widowPeak:'Pico de viuda',
 buzz:'Rapado corto'
};
export const hairSideStyles={
 auto:'Automático (según peinado)',
 none:'Sin laterales / Calvo',
 shaved:'Rapado al ras',
 taperFade:'Degradado bajo (Taper)',
 highFade:'Degradado alto (High Fade)',
 short:'Corto natural',
 curls:'Rizos laterales',
 sideburns:'Patillas marcadas',
 bob:'Melena lateral (Bob)',
 braids:'Trenzas laterales',
 dreads:'Dreadlocks laterales',
 long:'Largo lateral',
 afro:'Volumen afro'
};
export const hairBackStyles={
 auto:'Automático (según peinado)',
 none:'Sin volumen posterior',
 short:'Corto / Nuca limpia',
 taper:'Degradado en nuca',
 afro:'Afro completo',
 curls:'Rizos posteriores',
 bob:'Melena media (Bob)',
 long:'Largo liso',
 wavy:'Largo ondulado',
 ponytail:'Coleta',
 bun:'Moño alto',
 puffs:'Dos moños (Puffs)',
 braids:'Trenzas largas',
 dreads:'Dreadlocks posteriores',
 mullet:'Mullet'
};
export const hairlines={
 natural:'Natural',
 straight:'Cerquillo recto (Line-up)',
 rounded:'Redondeada',
 widowPeak:'Pico de viuda',
 receding:'Entradas / Calvicie parcial',
 high:'Frente amplia'
};
export const tailStyles={
 none:'Sin cola',
 devil:'Cola demoníaca'
};

// Anatomical presets driven by `build` (preserving backward compatibility for average/slim/athletic/stocky).
export const buildAnatomyPresets={
 average:{height:1,weight:1,shoulders:1,belly:1,waist:1,neckWidth:1,neckLength:1,legLength:1,armLength:1,muscle:0.15,tail:'none'},
 slim:{height:1.02,weight:0.74,shoulders:0.86,belly:0.78,waist:0.80,neckWidth:0.82,neckLength:1.10,legLength:1.06,armLength:1.04,muscle:0.1,tail:'none'},
 athletic:{height:1.05,weight:0.98,shoulders:1.18,belly:0.82,waist:0.88,neckWidth:1.06,neckLength:1.02,legLength:1.05,armLength:1.04,muscle:0.55,tail:'none'},
 muscular:{height:1.08,weight:1.22,shoulders:1.42,belly:0.78,waist:0.80,neckWidth:1.28,neckLength:0.92,legLength:1.02,armLength:1.06,muscle:0.95,tail:'none'},
 stocky:{height:0.98,weight:1.28,shoulders:1.16,belly:1.26,waist:1.24,neckWidth:1.22,neckLength:0.86,legLength:0.94,armLength:0.96,muscle:0.3,tail:'none'},
 obese:{height:1.0,weight:1.70,shoulders:1.18,belly:1.86,waist:1.56,neckWidth:1.48,neckLength:0.64,legLength:0.88,armLength:0.94,muscle:0.08,tail:'none'},
 short:{height:0.80,weight:0.92,shoulders:0.88,belly:0.94,waist:0.90,neckWidth:0.88,neckLength:0.92,legLength:0.78,armLength:0.86,muscle:0.15,tail:'none'},
 tall:{height:1.24,weight:0.94,shoulders:1.16,belly:0.78,waist:0.84,neckWidth:0.94,neckLength:1.20,legLength:1.26,armLength:1.20,muscle:0.35,tail:'none'}
};

export const defaultFace={
 headShape:'oval',headWidth:1,headHeight:1,
 jawShape:'soft',jawWidth:1,
 chinShape:'rounded',chinLength:1,
 cheekFullness:0.25,cheekbones:0.2,doubleChin:0,
 noseShape:'button',noseWidth:1,noseLength:1,
 eyeShape:'round',eyeSize:1,eyeSpacing:1,eyeTilt:0,eyeColor:'',
 browShape:'natural',browThickness:1,
 lipShape:'classic',lipFullness:0.35,mouthWidth:1,
 earShape:'normal',earSize:1,
 eyeBags:0,wrinkles:0,complexion:'smooth'
};

export const defaultHairConfig={
 front:'auto',
 sides:'auto',
 back:'auto',
 hairline:'natural',
 volume:1
};

export function normalizeAnatomy(raw,build='average'){
 const base=buildAnatomyPresets[build]||buildAnatomyPresets.average;
 const a=raw&&typeof raw==='object'?raw:{};
 return {
  height:clamp(finite(a.height,base.height),.70,1.35),
  weight:clamp(finite(a.weight,base.weight),.60,1.85),
  shoulders:clamp(finite(a.shoulders,base.shoulders),.70,1.55),
  belly:clamp(finite(a.belly,base.belly),.65,1.95),
  waist:clamp(finite(a.waist,base.waist),.65,1.65),
  neckWidth:clamp(finite(a.neckWidth,base.neckWidth),.65,1.65),
  neckLength:clamp(finite(a.neckLength,base.neckLength),.55,1.45),
  legLength:clamp(finite(a.legLength,base.legLength),.72,1.32),
  armLength:clamp(finite(a.armLength,base.armLength),.75,1.30),
  muscle:clamp(finite(a.muscle,base.muscle),0,1),
  tail:Object.hasOwn(tailStyles,a.tail)?a.tail:base.tail
 };
}

export function normalizeFace(raw,spec={}){
 const f=raw&&typeof raw==='object'?raw:{};
 const isObese=spec.build==='obese'||(spec.anatomy?.weight??1)>=1.45;
 const isElder=spec.age==='elder';
 const baseCheek=isObese?0.78:defaultFace.cheekFullness;
 const baseDoubleChin=isObese?0.72:defaultFace.doubleChin;
 const baseWrinkles=isElder?0.65:defaultFace.wrinkles;
 const baseComplexion=spec.freckles?'freckles':defaultFace.complexion;
 return {
  headShape:Object.hasOwn(headShapes,f.headShape)?f.headShape:(isObese?'round':defaultFace.headShape),
  headWidth:clamp(finite(f.headWidth,isObese?1.12:defaultFace.headWidth),.78,1.28),
  headHeight:clamp(finite(f.headHeight,defaultFace.headHeight),.82,1.24),
  jawShape:Object.hasOwn(jawShapes,f.jawShape)?f.jawShape:(isObese?'heavy':defaultFace.jawShape),
  jawWidth:clamp(finite(f.jawWidth,isObese?1.22:defaultFace.jawWidth),.72,1.35),
  chinShape:Object.hasOwn(chinShapes,f.chinShape)?f.chinShape:defaultFace.chinShape,
  chinLength:clamp(finite(f.chinLength,defaultFace.chinLength),.75,1.35),
  cheekFullness:clamp(finite(f.cheekFullness,baseCheek),0,1),
  cheekbones:clamp(finite(f.cheekbones,defaultFace.cheekbones),0,1),
  doubleChin:clamp(finite(f.doubleChin,baseDoubleChin),0,1),
  noseShape:Object.hasOwn(noseShapes,f.noseShape)?f.noseShape:defaultFace.noseShape,
  noseWidth:clamp(finite(f.noseWidth,defaultFace.noseWidth),.65,1.55),
  noseLength:clamp(finite(f.noseLength,defaultFace.noseLength),.70,1.45),
  eyeShape:Object.hasOwn(eyeShapes,f.eyeShape)?f.eyeShape:defaultFace.eyeShape,
  eyeSize:clamp(finite(f.eyeSize,defaultFace.eyeSize),.68,1.38),
  eyeSpacing:clamp(finite(f.eyeSpacing,defaultFace.eyeSpacing),.80,1.25),
  eyeTilt:clamp(finite(f.eyeTilt,defaultFace.eyeTilt),-.35,.35),
  eyeColor:hexColor(f.eyeColor,''),
  browShape:Object.hasOwn(browShapes,f.browShape)?f.browShape:defaultFace.browShape,
  browThickness:clamp(finite(f.browThickness,defaultFace.browThickness),.55,1.85),
  lipShape:Object.hasOwn(lipShapes,f.lipShape)?f.lipShape:defaultFace.lipShape,
  lipFullness:clamp(finite(f.lipFullness,defaultFace.lipFullness),0,1.5),
  mouthWidth:clamp(finite(f.mouthWidth,defaultFace.mouthWidth),.72,1.35),
  earShape:Object.hasOwn(earShapes,f.earShape)?f.earShape:defaultFace.earShape,
  earSize:clamp(finite(f.earSize,defaultFace.earSize),.60,1.45),
  eyeBags:clamp(finite(f.eyeBags,defaultFace.eyeBags),0,1),
  wrinkles:clamp(finite(f.wrinkles,baseWrinkles),0,1),
  complexion:Object.hasOwn(complexions,f.complexion)?f.complexion:baseComplexion
 };
}

export function normalizeHairConfig(raw){
 const h=raw&&typeof raw==='object'?raw:{};
 return {
  front:Object.hasOwn(hairFrontStyles,h.front)?h.front:defaultHairConfig.front,
  sides:Object.hasOwn(hairSideStyles,h.sides)?h.sides:defaultHairConfig.sides,
  back:Object.hasOwn(hairBackStyles,h.back)?h.back:defaultHairConfig.back,
  hairline:Object.hasOwn(hairlines,h.hairline)?h.hairline:defaultHairConfig.hairline,
  volume:clamp(finite(h.volume,defaultHairConfig.volume),.6,1.6)
 };
}

// Resolve front / sides / back hair layers from legacy `style` plus explicit `hairConfig` overrides.
const STYLE_LAYER_MAP={
 short:{front:'sideSweep',sides:'short',back:'short'},
 puffs:{front:'bangs',sides:'short',back:'puffs'},
 curls:{front:'curlyTop',sides:'curls',back:'curls'},
 long:{front:'curtain',sides:'long',back:'long'},
 bald:{front:'none',sides:'none',back:'none'},
 buzz:{front:'buzz',sides:'shaved',back:'taper'},
 afro:{front:'afroCrown',sides:'afro',back:'afro'},
 bob:{front:'bangs',sides:'bob',back:'bob'},
 ponytail:{front:'sideSweep',sides:'short',back:'ponytail'},
 bun:{front:'sideSweep',sides:'short',back:'bun'},
 braids:{front:'braidsFront',sides:'braids',back:'braids'},
 spiky:{front:'spiky',sides:'short',back:'short'},
 sidepart:{front:'sideSweep',sides:'short',back:'short'},
 wavy:{front:'curtain',sides:'long',back:'wavy'},
 fade:{front:'buzz',sides:'taperFade',back:'taper'},
 lowFade:{front:'sideSweep',sides:'taperFade',back:'taper'},
 highFade:{front:'quiff',sides:'highFade',back:'taper'},
 curlyFade:{front:'curlyTop',sides:'taperFade',back:'taper'},
 dreadlocks:{front:'dreadsFront',sides:'dreads',back:'dreads'},
 cornrows:{front:'braidsFront',sides:'shaved',back:'braids'},
 boxBraids:{front:'braidsFront',sides:'braids',back:'braids'},
 afroPuff:{front:'afroCrown',sides:'taperFade',back:'afro'},
 flatTop:{front:'quiff',sides:'highFade',back:'taper'},
 tightCurls:{front:'curlyTop',sides:'curls',back:'curls'},
 receding:{front:'sideSweep',sides:'short',back:'short',hairline:'receding'},
 monkBald:{front:'none',sides:'short',back:'short',hairline:'receding'},
 longStraight:{front:'curtain',sides:'long',back:'long'},
 longCurly:{front:'curlyTop',sides:'curls',back:'wavy'},
 mullet:{front:'spiky',sides:'shaved',back:'mullet'},
 mohawk:{front:'spiky',sides:'shaved',back:'taper'},
 slickBack:{front:'slickBack',sides:'taperFade',back:'short'},
 pompadour:{front:'quiff',sides:'taperFade',back:'short'}
};

export function resolveHairLayers(style='short',hairConfig=null){
 const h=normalizeHairConfig(hairConfig);
 const base=STYLE_LAYER_MAP[style]||STYLE_LAYER_MAP.short;
 return {
  front:h.front==='auto'?base.front:h.front,
  sides:h.sides==='auto'?base.sides:h.sides,
  back:h.back==='auto'?base.back:h.back,
  hairline:h.hairline==='natural'&&base.hairline?base.hairline:h.hairline,
  volume:h.volume,
  isCustom:h.front!=='auto'||h.sides!=='auto'||h.back!=='auto'||h.hairline!=='natural'||Math.abs(h.volume-1)>.02
 };
}

// Unified anatomical skeleton derived from character spec.
// Every view (front, 3/4, profile, back-3/4, back) and posture (walk, run, sit, lie)
// reads from these exact measurements so proportions never drift or deform.
export function computeSkeleton(spec={},index=0){
 const gender=spec.gender||'neutral';
 const age=spec.age||'adult';
 const build=spec.build||'average';
 const isFemale=gender==='female'||(gender==='neutral'&&index===1);
 const isMale=gender==='male';
 const isKid=age==='kid';
 const isElder=age==='elder';
 const anatomy=normalizeAnatomy(spec.anatomy,build);
 const face=normalizeFace(spec.face,spec);

 const genderW=isFemale?.92:isMale?1.04:1;
 const footY=487;
 const legFactor=anatomy.legLength*(isKid?.80:1);
 const legSpan=clamp(175*legFactor,118,228);
 const hipY=footY-legSpan;
 const upperLegLen=94*legFactor;
 const lowerLegLen=92*legFactor;

 const torsoHeightScale=lerp(.90,1.10,clamp((anatomy.height-.70)/.65,0,1))*(isKid?.84:1);
 const torsoLen=120*torsoHeightScale;
 // Head scale subtly decreases for very tall adults and increases for short/kid builds for strong cartoon silhouettes
 const statureHeadFactor=isKid?1.24:clamp(1.06-(anatomy.height-1)*.24,.88,1.16);
 const headScale=statureHeadFactor;

 const shoulderHalf=clamp(47*anatomy.shoulders*genderW*(isKid?.94:1),30,82);
 const waistHalf=clamp(46*anatomy.waist*genderW*(isKid?.94:1),26,88);
 const weightExcess=Math.max(0,anatomy.weight-1);
 const bellyExcess=Math.max(0,anatomy.belly-1);
 // Real protruding belly in both front/3/4 width and profile projection
 const bellySide=Math.max(0,(anatomy.belly-.94)*34+weightExcess*26);
 const bellyFront=Math.max(0,(anatomy.belly-.94)*48+weightExcess*28);
 const bellyDrop=Math.max(0,(anatomy.belly-1.05)*22+weightExcess*14);
 const bellyHalf=clamp(Math.max(waistHalf,lerp(shoulderHalf*.9,waistHalf,0.5)+bellySide),28,108);
 const chestHalf=clamp(shoulderHalf*lerp(.94,1.08,anatomy.muscle)+weightExcess*12,30,96);
 const profileChest=clamp(28*lerp(.84,1.26,(anatomy.weight-.6)/1.25)+anatomy.muscle*10,20,56);
 const profileBack=clamp(26*lerp(.84,1.30,(anatomy.weight-.6)/1.25)+weightExcess*8,18,52);

 const neckWidth=clamp(16*anatomy.neckWidth*(1+weightExcess*.32)*(isKid?.9:1),10,36);
 const neckLength=clamp(22*anatomy.neckLength*(isKid?.78:1),10,38);
 // In torso-local coordinates (y=0 near collar/top of torso, y=torsoLen at waist)
 const shoulderY=21;
 const headY=-57-neckLength;

 const hipSpread=clamp(24*lerp(.84,1.72,(anatomy.waist*.52+anatomy.weight*.48-.65)/1.05),17,52);
 const footSpread=clamp(32*lerp(.84,1.52,(anatomy.waist*.45+anatomy.weight*.55-.65)/1.05),22,56);

 const thighW=clamp(36*lerp(.70,1.62,(anatomy.weight-.6)/1.25)+anatomy.muscle*5+(isKid?-5:0),22,68);
 const calfW=clamp(thighW*.82,18,54);
 const upperArmW=clamp(32*lerp(.70,1.52,(anatomy.weight-.6)/1.25)+anatomy.muscle*8+(isKid?-4:0),19,58);
 const forearmW=clamp(upperArmW*.85,16,48);
 const upperArmLen=58*anatomy.armLength*(isKid?.85:1);
 const lowerArmLen=58*anatomy.armLength*(isKid?.85:1);

 // World-space scale combines legacy `size` with V3 `anatomy.height`
 const baseSize=clamp(finite(spec.size,1),.72,1.22);
 const hasExplicitHeight=spec.anatomy&&Number.isFinite(Number(spec.anatomy.height));
 const worldScale=hasExplicitHeight?clamp(anatomy.height*(baseSize===1?1:lerp(1,baseSize,.4)),.66,1.42):baseSize;
 const silhouetteWidthRatio=clamp(Math.max(shoulderHalf,bellyHalf)/48,.75,2.2);

 return {
  anatomy,face,isFemale,isMale,isKid,isElder,
  footY,legSpan,hipY,upperLegLen,lowerLegLen,
  torsoLen,torsoHeightScale,shoulderY,headY,headScale,
  shoulderHalf,chestHalf,waistHalf,bellyHalf,bellySide,bellyFront,bellyDrop,
  profileChest,profileBack,neckWidth,neckLength,
  hipSpread,footSpread,thighW,calfW,upperArmW,forearmW,
  upperArmLen,lowerArmLen,armReach:anatomy.armLength,
  worldScale,silhouetteWidthRatio
 };
}

// World height scale helper usable by engine.js, director.js, motion.js without building full canvas rig
export function getActorWorldScale(spec={}){
 const baseSize=clamp(finite(spec.size,1),.72,1.22);
 const h=spec.anatomy?.height;
 if(Number.isFinite(Number(h)))return clamp(Number(h)*(baseSize===1?1:lerp(1,baseSize,.4)),.66,1.42);
 return baseSize;
}

export function getActorWidthFactor(spec={}){
 const a=normalizeAnatomy(spec.anatomy,spec.build||'average');
 return clamp(Math.max(a.shoulders,a.waist,a.belly*.92,a.weight*.92),.75,1.95);
}

// Deterministic text-driven procedural lip-sync viseme sampler with coarticulation.
// Blends smoothly across neighboring phonemes (syllable flow) instead of slamming shut on every letter.
export function sampleTextViseme(text,elapsed,duration,mood='auto',actorIndex=0){
 const str=String(text||'').trim();
 if(!str||duration<=.05)return null;
 const dur=Math.max(.2,duration);
 const u=clamp(elapsed/dur,0,1);
 const phraseEnv=clamp(elapsed/.09,0,1)*clamp((dur-elapsed)/.12,0,1);
 const smoothPhrase=phraseEnv*phraseEnv*(3-2*phraseEnv);
 // Subtle per-character speech cadence offset so two characters never look identical
 const rate=1+((actorIndex%3)-1)*.08;
 const pos=u*str.length*rate;
 const idx=Math.floor(pos);
 if(idx<0||idx>=str.length)return {open:.04,viseme:'closed',energy:0};
 const moodBoost=mood==='angry'||mood==='battleCry'||mood==='shock'||mood==='laugh'||mood==='jawDrop'?1.24:
  mood==='sad'||mood==='tired'||mood==='deadpan'||mood==='exhausted'?.64:1;

 const evalChar=(k)=>{
  if(k<0||k>=str.length)return {open:.04,viseme:'closed',energy:0,close:true};
  const ch=str[k].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(/[\s,.;:!?…]/.test(ch))return {open:.04,viseme:'closed',energy:0,close:true};
  if(/[mbp]/.test(ch))return {open:.05,viseme:'closed',energy:.15,close:true};
  if(/[fv]/.test(ch))return {open:.26,viseme:'FV',energy:.45,close:false};
  if(/[ou]/.test(ch))return {open:.76,viseme:'O',energy:.85,close:false};
  if(/[a]/.test(ch))return {open:.88,viseme:'A',energy:1.0,close:false};
  if(/[ei]/.test(ch))return {open:.58,viseme:'E',energy:.72,close:false};
  return {open:.34,viseme:k%2?'E':'A',energy:.48,close:false};
 };

 const cur=evalChar(idx),prev=evalChar(idx-1),next=evalChar(idx+1);
 const frac=clamp(pos-idx,0,1);
 // True C1 quadratic B-spline kernel across [prev, cur, next]: value AND slope match
 // identically at every character boundary (zero jaw-chatter discontinuity!).
 const om=1-frac;
 const wPrev=.5*om*om;
 const wCur=.75-(frac-.5)*(frac-.5);
 const wNext=.5*frac*frac;
 const coOpen=prev.open*wPrev+cur.open*wCur+next.open*wNext;
 const coEnergy=prev.energy*wPrev+cur.energy*wCur+next.energy*wNext;
 const open=clamp(coOpen*moodBoost*(.22+.78*smoothPhrase),.04,1);
 const viseme=open<.10?'closed':cur.close?(frac<.5?prev.viseme:next.viseme):cur.viseme;
 return {open,viseme,energy:clamp(coEnergy*smoothPhrase,0,1)};
}

// Signature V3 Test Cast + Likeness Demo Preset (100% original procedural parameters, zero copyrighted assets)
export const v3CastPresets={
 japosai:{
  id:'japosai',
  name:'Japosai',
  role:'Protagonista / Comedia',
  personality:'Bonachón, expresivo, reacciona con todo el cuerpo',
  gender:'male',age:'adult',build:'obese',
  skin:'#ebd0ba',color:'#2e6b9e',hair:'#1e181d',pants:'#2b3648',
  style:'curlyFade',
  hairConfig:{front:'curlyTop',sides:'taperFade',back:'taper',hairline:'rounded',volume:1.12},
  facialHair:'vanDyke',
  outfit:'tee',bottom:'joggers',shoes:'sneakers',
  headwear:'none',eyewear:'none',accessory:'chain',
  earrings:false,freckles:false,size:1.02,
  anatomy:{height:1.02,weight:1.74,shoulders:1.18,belly:1.90,waist:1.58,neckWidth:1.52,neckLength:0.62,legLength:0.86,armLength:0.94,muscle:0.08,tail:'none'},
  face:{
   headShape:'pear',headWidth:1.18,headHeight:1.04,
   jawShape:'heavy',jawWidth:1.28,
   chinShape:'rounded',chinLength:0.96,
   cheekFullness:0.92,cheekbones:0.12,doubleChin:0.88,
   noseShape:'broad',noseWidth:1.30,noseLength:1.04,
   eyeShape:'hooded',eyeSize:0.92,eyeSpacing:1.02,eyeTilt:-0.04,eyeColor:'#4a3020',
   browShape:'thick',browThickness:1.32,
   lipShape:'full',lipFullness:1.25,mouthWidth:1.04,
   earShape:'small',earSize:0.78,
   eyeBags:0.42,wrinkles:0.15,complexion:'warmBlush'
  },
  voice:{uri:'',profile:'studio-grave',pitch:0.86,rate:0.95,fx:'none'}
 },
 ciwa:{
  id:'ciwa',
  name:'Ciwa',
  role:'Compañero rápido y pícaro',
  personality:'Bajito, eléctrico, habla rápido y gesticula sin parar',
  gender:'male',age:'adult',build:'short',
  skin:'#6b3b28',color:'#f0a630',hair:'#171319',pants:'#263245',
  style:'dreadlocks',
  hairConfig:{front:'dreadsFront',sides:'dreads',back:'dreads',hairline:'straight',volume:1.22},
  facialHair:'stubble',
  outfit:'hoodie',bottom:'shorts',shoes:'sneakers',
  headwear:'none',eyewear:'none',accessory:'watch',
  earrings:true,freckles:false,size:0.78,
  anatomy:{height:0.78,weight:0.88,shoulders:0.86,belly:0.88,waist:0.86,neckWidth:0.84,neckLength:0.94,legLength:0.76,armLength:0.84,muscle:0.25,tail:'none'},
  face:{
   headShape:'round',headWidth:0.96,headHeight:0.96,
   jawShape:'soft',jawWidth:0.88,
   chinShape:'rounded',chinLength:0.92,
   cheekFullness:0.32,cheekbones:0.35,doubleChin:0,
   noseShape:'flat',noseWidth:1.22,noseLength:0.86,
   eyeShape:'wide',eyeSize:1.22,eyeSpacing:1.05,eyeTilt:0.04,eyeColor:'#2c1a12',
   browShape:'arched',browThickness:1.08,
   lipShape:'plump',lipFullness:1.18,mouthWidth:1.08,
   earShape:'protruding',earSize:1.18,
   eyeBags:0.1,wrinkles:0,complexion:'smooth'
  },
  voice:{uri:'',profile:'studio-aguda',pitch:1.18,rate:1.10,fx:'none'}
 },
 chris:{
  id:'chris',
  name:'Chris',
  role:'El alto sereno y calculador',
  personality:'Alto, moreno, elegante, mirada seca y sarcástica',
  gender:'male',age:'adult',build:'tall',
  skin:'#9c603e',color:'#279687',hair:'#1a161c',pants:'#242b3b',
  style:'highFade',
  hairConfig:{front:'quiff',sides:'highFade',back:'taper',hairline:'straight',volume:1.28},
  facialHair:'chinCurtain',
  outfit:'jacket',bottom:'pants',shoes:'boots',
  headwear:'none',eyewear:'none',accessory:'watch',
  earrings:false,freckles:false,size:1.28,
  anatomy:{height:1.28,weight:0.96,shoulders:1.26,belly:0.74,waist:0.80,neckWidth:0.94,neckLength:1.24,legLength:1.30,armLength:1.24,muscle:0.55,tail:'none'},
  face:{
   headShape:'long',headWidth:0.88,headHeight:1.18,
   jawShape:'square',jawWidth:0.98,
   chinShape:'square',chinLength:1.16,
   cheekFullness:0.10,cheekbones:0.68,doubleChin:0,
   noseShape:'roman',noseWidth:0.95,noseLength:1.20,
   eyeShape:'almond',eyeSize:0.94,eyeSpacing:0.98,eyeTilt:0.05,eyeColor:'#3a2518',
   browShape:'flat',browThickness:1.15,
   lipShape:'bow',lipFullness:0.82,mouthWidth:0.96,
   earShape:'normal',earSize:0.92,
   eyeBags:0.15,wrinkles:0.1,complexion:'weathered'
  },
  voice:{uri:'',profile:'studio-calma',pitch:0.88,rate:0.96,fx:'none'}
 },
 diablo:{
  id:'diablo',
  name:'El Diablo',
  role:'Antagonista travieso / Tentador',
  personality:'Teatral, sarcástico, sonrisa afilada y presencia imponente',
  gender:'male',age:'adult',build:'muscular',
  skin:'#c83238',color:'#241826',hair:'#16121a',pants:'#1c1522',
  style:'slickBack',
  hairConfig:{front:'widowPeak',sides:'taperFade',back:'short',hairline:'widowPeak',volume:1.16},
  facialHair:'goatee',
  outfit:'gothic',bottom:'pants',shoes:'formal',
  headwear:'horns',eyewear:'none',accessory:'bowtie',
  earrings:false,freckles:false,size:1.18,
  anatomy:{height:1.18,weight:0.96,shoulders:1.40,belly:0.70,waist:0.72,neckWidth:0.96,neckLength:1.16,legLength:1.14,armLength:1.16,muscle:0.82,tail:'devil'},
  face:{
   headShape:'angular',headWidth:0.92,headHeight:1.14,
   jawShape:'pointed',jawWidth:0.84,
   chinShape:'pointed',chinLength:1.28,
   cheekFullness:0.05,cheekbones:0.92,doubleChin:0,
   noseShape:'hooked',noseWidth:0.82,noseLength:1.28,
   eyeShape:'sharp',eyeSize:1.02,eyeSpacing:0.96,eyeTilt:0.22,eyeColor:'#ffd43b',
   browShape:'angled',browThickness:1.35,
   lipShape:'wide',lipFullness:0.45,mouthWidth:1.28,
   earShape:'pointed',earSize:1.32,
   eyeBags:0.55,wrinkles:0.35,complexion:'glow'
  },
  voice:{uri:'',profile:'studio-grave',pitch:0.74,rate:0.92,fx:'echo'}
 },
 cara_demo:{
  id:'cara_demo',
  name:'Cara Demo (Parecido)',
  role:'Prueba de parecido facial V3',
  personality:'Sereno, mirada relajada, facciones paramétricas reales',
  gender:'male',age:'adult',build:'obese',
  skin:'#d8a484',color:'#252927',hair:'#1b1719',pants:'#262c36',
  style:'curlyFade',
  hairConfig:{front:'curlyTop',sides:'taperFade',back:'taper',hairline:'rounded',volume:1.16},
  facialHair:'vanDyke',
  outfit:'plainTee',bottom:'pants',shoes:'sneakers',
  headwear:'none',eyewear:'none',accessory:'none',
  earrings:false,freckles:false,size:1.02,
  anatomy:{height:1.02,weight:1.48,shoulders:1.16,belly:1.52,waist:1.38,neckWidth:1.42,neckLength:0.68,legLength:0.92,armLength:0.96,muscle:0.15,tail:'none'},
  face:{
   headShape:'pear',headWidth:1.12,headHeight:1.06,
   jawShape:'heavy',jawWidth:1.24,
   chinShape:'rounded',chinLength:1.0,
   cheekFullness:0.88,cheekbones:0.14,doubleChin:0.78,
   noseShape:'broad',noseWidth:1.30,noseLength:1.12,
   eyeShape:'hooded',eyeSize:0.84,eyeSpacing:0.98,eyeTilt:-0.05,eyeColor:'#523524',
   browShape:'arched',browThickness:1.26,
   lipShape:'full',lipFullness:1.42,mouthWidth:1.0,
   earShape:'small',earSize:0.58,
   eyeBags:0.46,wrinkles:0.10,complexion:'smooth'
  },
  voice:{uri:'',profile:'studio-neutral',pitch:0.94,rate:0.98,fx:'none'}
 }
};
