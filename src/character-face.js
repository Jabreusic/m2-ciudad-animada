// M2 Character Engine V3 — Parametric Cartoon Face & 3-Layer Hair Renderer.
// Renders head shapes, jaw/chin/cheeks, double chin (papada), ears, noses,
// eye shapes & iris colors, eye bags (ojeras), wrinkles, lips, expanded facial hair,
// and separated back/sides/front hair layers with hairlines across all 360° angles.

import {resolveHairLayers} from './character-v3.js';

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,u)=>a+(b-a)*u;

export function buildHeadMetrics(face,skel){
 const hs=face.headShape||'oval';
 const js=face.jawShape||'soft';
 const cs=face.chinShape||'rounded';
 let wMul=face.headWidth||1;
 let hMul=face.headHeight||1;
 let topW=1, cheekW=1, jawW=face.jawWidth||1, chinW=1, chinDrop=face.chinLength||1;

 if(hs==='round'){wMul*=1.08;hMul*=.96;cheekW*=1.06;jawW*=1.05;}
 else if(hs==='square'){wMul*=1.04;topW*=1.06;jawW*=1.16;chinW*=1.14;}
 else if(hs==='pear'){topW*=.90;cheekW*=1.12;jawW*=1.16;chinW*=1.08;}
 else if(hs==='heart'){topW*=1.08;cheekW*=1.02;jawW*=.84;chinW*=.74;}
 else if(hs==='long'){wMul*=.90;hMul*=1.12;chinDrop*=1.06;}
 else if(hs==='diamond'){topW*=.88;cheekW*=1.12;jawW*=.84;chinW*=.72;}
 else if(hs==='angular'){wMul*=.94;hMul*=1.08;topW*=.96;cheekW*=1.06;jawW*=.82;chinW*=.64;chinDrop*=1.12;}

 if(js==='square'){jawW*=1.12;chinW*=1.14;}
 else if(js==='pointed'){jawW*=.82;chinW*=.65;chinDrop*=1.08;}
 else if(js==='wide'){jawW*=1.14;cheekW*=1.06;}
 else if(js==='heavy'){jawW*=1.18;cheekW*=1.12;chinW*=1.16;}

 if(cs==='pointed'){chinW*=.62;chinDrop*=1.12;}
 else if(cs==='square'){chinW*=1.22;}
 else if(cs==='wide'){chinW*=1.26;}
 else if(cs==='receded'){chinDrop*=.88;}

 // Cheek fullness widens lower face gently
 const cheekBoost=1+(face.cheekFullness||0)*.16;
 const rx=clamp(61*wMul*(skel.isFemale?.96:1),45,84);
 const topY=clamp(-60*hMul,-78,-46);
 const botY=clamp(70*hMul*lerp(.94,1.08,(chinDrop-.75)/.6),56,92);
 const jawHalf=clamp(rx*jawW*cheekBoost*.74,26,84);
 const cheekHalf=clamp(rx*cheekW*cheekBoost,44,90);
 const templeHalf=clamp(rx*topW,42,84);
 const chinHalf=clamp(rx*.42*chinW,14,50);
 return {rx,topY,botY,jawHalf,cheekHalf,templeHalf,chinHalf,wMul,hMul,chinDrop};
}

export function buildFrontFacePath(m,yaw,face){
 const {topY,botY,jawHalf,cheekHalf,templeHalf,chinHalf}=m;
 const rxL=templeHalf-yaw*5, rxR=templeHalf+yaw*2;
 const chL=cheekHalf-yaw*6, chR=cheekHalf+yaw*3;
 const jL=jawHalf-yaw*4, jR=jawHalf+yaw*5;
 const cb=(face.cheekbones||0)*6;
 const cleft=face.chinShape==='cleft';
 const cx=yaw*5;
 const midY=topY*.32;
 const jawY=botY*.58;
 const chinCurveL=cx-chinHalf+yaw*4;
 const chinCurveR=cx+chinHalf+yaw*3;
 const chinMid=cleft?`Q${cx-5} ${botY+1} ${cx} ${botY-4} Q${cx+5} ${botY+1} ${chinCurveR} ${botY-2}`:`Q${cx} ${botY+2} ${chinCurveR} ${botY-2}`;
 return `M${-rxL} ${midY} Q${-rxL+2} ${topY} ${cx} ${topY} Q${rxR} ${topY} ${rxR} ${midY+4} C${chR+cb} ${12} ${chR+cb*.6} ${jawY*.65} ${jR} ${jawY} Q${jR*.85} ${botY-4} ${chinCurveR} ${botY-2} ${cleft?`Q${cx+4} ${botY+1} ${cx} ${botY-4} Q${cx-4} ${botY+1} ${chinCurveL} ${botY-2}`:`Q${cx} ${botY+3} ${chinCurveL} ${botY-2}`} Q${-jL*.85} ${botY-4} ${-jL} ${jawY} C${-chL-cb*.6} ${jawY*.65} ${-chL-cb} ${12} ${-rxL} ${midY} Z`;
}

export function buildProfileFacePath(m,face){
 const {topY,botY,wMul}=m;
 const ns=face.noseShape||'button';
 const nLen=face.noseLength||1;
 const nW=face.noseWidth||1;
 const fX=50*lerp(.92,1.10,(wMul-.78)/.5);
 // Profile nose silhouette varies clearly by noseShape!
 let noseTipX=fX+14*nLen, noseTipY=24, noseBridgeX=fX+4, noseUnderY=33;
 if(ns==='broad'){noseTipX=fX+15*nLen;noseTipY=25;noseUnderY=35;}
 else if(ns==='long'){noseTipX=fX+20*nLen;noseTipY=26;noseUnderY=34;}
 else if(ns==='pointed'){noseTipX=fX+21*nLen;noseTipY=23;noseUnderY=32;}
 else if(ns==='hooked'){noseBridgeX=fX+13*nLen;noseTipX=fX+19*nLen;noseTipY=28;noseUnderY=33;}
 else if(ns==='flat'){noseTipX=fX+8*nLen;noseTipY=25;noseUnderY=33;}
 else if(ns==='roman'){noseBridgeX=fX+11*nLen;noseTipX=fX+17*nLen;noseTipY=24;noseUnderY=33;}
 else if(ns==='upturned'){noseTipX=fX+14*nLen;noseTipY=19;noseUnderY=31;}
 const chinOut=face.chinShape==='pointed'?fX+8:face.chinShape==='receded'?fX-8:face.chinShape==='square'?fX+5:fX+1;
 const lipOut=fX+2+(face.lipFullness||.35)*4.5;
 const jawDrop=(face.cheekFullness||0)*6+(face.doubleChin||0)*5;
 return `M-24 ${topY+6} Q${fX*.55} ${topY-2} ${fX} ${topY+28} Q${fX+6} ${-8} ${noseBridgeX} 10 Q${noseTipX+3} ${noseTipY-4} ${noseTipX} ${noseTipY} Q${noseTipX} ${noseUnderY} ${fX+3} ${noseUnderY} Q${lipOut+3} 41 ${lipOut} 47 Q${lipOut+2} 53 ${fX+1} 56 Q${chinOut+3} ${botY-4} ${chinOut-6} ${botY} Q${16} ${botY+jawDrop} ${-26} ${botY-2+jawDrop*.5} Q${-48} ${38} ${-48} 8 Q${-52} ${topY+32} -24 ${topY+6} Z`;
}

export function drawEarShape(h,x,y,side,face,fill,shade,ink,earrings,gold,scaleX=1){
 const {oval,path}=h;
 const es=face.earSize||1;
 const shape=face.earShape||'normal';
 const rx=(shape==='small'?8.5:shape==='protruding'?17:shape==='round'?14.5:13)*es*scaleX;
 const ry=(shape==='small'?12:shape==='pointed'?20:16.5)*es;
 const tuckX=shape==='small'?-side*5:shape==='pointed'?side*3:0;
 h.c.save();
 h.c.translate(x+tuckX,y+(shape==='small'?4:0));
 if(shape==='pointed'){
  const s=side>=0?1:-1;
  path(`M${-s*rx*.35} ${-ry*.55} Q${s*rx*1.85} ${-ry*1.45} ${s*rx*1.65} ${-ry*.55} Q${s*rx*1.1} ${ry*.55} ${-s*rx*.15} ${ry*.85} Q${-s*rx*.75} ${ry*.2} ${-s*rx*.35} ${-ry*.55}Z`,fill,ink,4.5);
  path(`M${0} ${-ry*.2} Q${s*rx*.9} ${-ry*.65} ${s*rx*.75} ${ry*.1}`,null,shade,3);
 }else{
  oval(0,0,rx,ry,fill,ink,4.5);
  oval(side*.8,1,rx*.5,ry*.52,shade);
 }
 if(earrings)oval(0,ry+3,7.5*es*scaleX,10.5*es,null,gold,4.5);
 h.c.restore();
}

export function drawDoubleChin(h,view,m,yaw,face,skin,shade,ink){
 const dc=face.doubleChin||0;
 if(dc<.08)return;
 const {path,oval}=h;
 const {botY,jawHalf,chinHalf}=m;
 if(view==='profile'){
  const drop=10+dc*16;
  const bulge=12+dc*18;
  path(`M-16 ${botY-6} Q18 ${botY+drop*1.35} ${42+dc*6} ${botY+drop*.2} Q18 ${botY+drop*.35} -14 ${botY-12}Z`,skin,ink,4);
  path(`M-8 ${botY+drop*.25} Q16 ${botY+drop*.9} ${36} ${botY+drop*.1}`,null,shade,3.2);
 }else{
  const cx=yaw*5;
  const w=clamp(chinHalf*1.35+dc*16,24,jawHalf*.96);
  const drop=8+dc*15;
  // Soft rounded papada under chin
  path(`M${cx-w} ${botY-10} Q${cx} ${botY+drop*1.35} ${cx+w} ${botY-10} Q${cx} ${botY+2} ${cx-w} ${botY-10}Z`,skin,ink,4);
  // Subtle under-chin fold crease
  path(`M${cx-w*.58} ${botY-1} Q${cx} ${botY+drop*.55} ${cx+w*.58} ${botY-1}`,null,shade,3);
 }
}

export function drawNose(h,view,yaw,face,skin,shade,ink){
 const {path,oval}=h;
 const ns=face.noseShape||'button';
 const nw=face.noseWidth||1;
 const nl=face.noseLength||1;
 if(view==='profile'){
  // Nostril & bridge highlight in profile
  const tipX=50*lerp(.92,1.10,((face.headWidth||1)-.78)/.5)+(ns==='flat'?8:ns==='long'||ns==='pointed'?19:14)*nl;
  if(ns==='broad'||ns==='flat'||ns==='roman'||ns==='hooked'){
   oval(tipX-7,29,3.5*nw,2.2,shade);
  }
  if(ns==='broad'){
   path(`M${tipX-11} 23 Q${tipX-5} 20 ${tipX-2} 25`,null,shade,2.4);
  }
  return;
 }
 // Front / 3/4 view nose
 const ny=26+(nl-1)*5;
 const w=8.5*nw;
 const bridgeTop=ny-15*nl;
 const dir=yaw>.12?1:0;
 const shiftX=yaw*6;

 if(ns==='button'){
  if(yaw>.2)path(`M${-2+shiftX} ${ny-2} Q${6+shiftX+w*.3} ${ny+2} ${-1+shiftX} ${ny+6}`,null,shade,4);
  else path(`M${-w*.55} ${ny+2} Q0 ${ny+6} ${w*.55} ${ny+2}`,null,shade,4);
 }else if(ns==='broad'){
  // Bridge shadow + prominent rounded bulbous tip + defined nostrils (great for likeness & Japosai!)
  path(`M${-w*.42+shiftX*.5} ${bridgeTop+4} Q${-w*.55+shiftX*.4} ${ny-2} ${-w*.82+shiftX*.6} ${ny+4}`,null,shade,2.6);
  path(`M${w*.42+shiftX*.5} ${bridgeTop+4} Q${w*.55+shiftX*.4} ${ny-2} ${w*.82+shiftX*.6} ${ny+4}`,null,shade,2.2);
  // Bulbous tip shadow
  path(`M${-w*1.12+shiftX} ${ny+5} Q${-w*1.18+shiftX} ${ny-2} ${-w*.62+shiftX} ${ny-1} Q${shiftX} ${ny+10} ${w*.62+shiftX} ${ny-1} Q${w*1.18+shiftX} ${ny-2} ${w*1.12+shiftX} ${ny+5}`,null,shade,3.6);
  path(`M${-w*.52+shiftX} ${ny+6} Q${shiftX} ${ny+10} ${w*.52+shiftX} ${ny+6}`,null,ink,2.6);
  // Clear cartoon nostrils
  oval(-w*.58+shiftX,ny+5.5,3.2*nw,1.9,ink);
  oval(w*.58+shiftX,ny+5.5,3.2*nw*(1-yaw*.25),1.9,ink);
 }else if(ns==='long'||ns==='roman'){
  path(`M${shiftX*.4-2} ${bridgeTop} L${shiftX+3*dir} ${ny+4} Q${shiftX-w*.5} ${ny+8} ${shiftX-w*.8} ${ny+4}`,null,ink,3.4);
  if(ns==='roman')path(`M${shiftX*.5-w*.55} ${bridgeTop+6} Q${shiftX*.5-w*.45} ${ny} ${shiftX-w*.65} ${ny+5}`,null,shade,2.5);
  oval(shiftX-w*.45,ny+6,2.3*nw,1.5,shade);
  oval(shiftX+w*.45,ny+6,2.3*nw*(1-yaw*.25),1.5,shade);
 }else if(ns==='pointed'||ns==='hooked'){
  const hook=ns==='hooked'?3:0;
  path(`M${shiftX*.3} ${bridgeTop+2} Q${shiftX+5+hook} ${ny} ${shiftX+2+hook} ${ny+7} L${shiftX-w*.65} ${ny+4}`,null,ink,3.6);
  oval(shiftX-w*.35,ny+6,2.1*nw,1.4,shade);
 }else if(ns==='flat'){
  path(`M${-w*1.05+shiftX} ${ny+3} Q${shiftX} ${ny+8} ${w*1.05+shiftX} ${ny+3}`,null,shade,3.8);
  oval(-w*.55+shiftX,ny+4.5,3.4*nw,1.8,ink);
  oval(w*.55+shiftX,ny+4.5,3.4*nw*(1-yaw*.25),1.8,ink);
 }else if(ns==='upturned'){
  path(`M${-w*.65+shiftX} ${ny+2} Q${shiftX} ${ny-5} ${w*.65+shiftX} ${ny+2}`,null,shade,3.6);
  oval(-w*.38+shiftX,ny+3.5,2.4*nw,1.7,ink);
  oval(w*.38+shiftX,ny+3.5,2.4*nw*(1-yaw*.25),1.7,ink);
 }
}

export function drawFaceDetails(h,view,m,yaw,face,skin,shade,ink,mix,freckles,isElder){
 const {path,oval}=h;
 const comp=face.complexion||'smooth';
 const bags=face.eyeBags||0;
 const wr=Math.max(face.wrinkles||0,isElder?.55:0);

 // Complexion traits
 if(freckles||comp==='freckles'){
  const pts=view==='profile'?[[24,26],[31,29],[38,26],[28,33]]:[[-34,27],[-26,30],[-19,26],[19,26],[26,30],[34,27],[-29,34],[29,34]];
  for(const [fx,fy] of pts)oval(fx,fy,2.1,2.1,shade);
 }
 if(comp==='warmBlush'||comp==='rosy'){
  const alpha=comp==='rosy'?.48:.24;
  if(view==='profile')oval(26,29,14,8,mix(skin,'#ff5e5e',alpha));
  else for(const s of [-1,1])oval(s*38,28,15,8,mix(skin,'#ff5e5e',alpha));
 }
 if(comp==='weathered'){
  if(view==='profile')path('M18 32 Q24 40 28 48',null,shade,2.4);
  else{
   path('M-34 32 Q-28 42 -22 48 M34 32 Q28 42 22 48',null,shade,2.2);
   path('M-14 -32 Q0 -36 14 -32',null,shade,2);
  }
 }
 if(comp==='scar'){
  if(view==='profile')path('M18 22 L30 38 M21 28 L27 25',null,mix(skin,'#8c2432',.55),3);
  else path('M18 20 L34 36 M21 26 L28 23 M26 32 L33 29',null,mix(skin,'#8c2432',.55),3);
 }
 if(comp==='blemished'){
  const pts=view==='profile'?[[16,32],[28,18],[22,42]]:[[-32,20],[-22,38],[30,24],[18,40],[-12,-28]];
  for(const [bx,by] of pts)oval(bx,by,1.8,1.6,shade);
 }

 // Eye bags (ojeras)
 if(bags>.08){
  h.c.save();
  h.c.globalAlpha=clamp(.25+bags*.55,0,.82);
  const bagCol=mix(skin,'#46263c',.42);
  const esp=face.eyeSpacing||1;
  if(view==='profile'){
   path(`M27 ${22+bags*2} Q36 ${27+bags*4} 45 ${22+bags*2}`,null,bagCol,2.5+bags*2.2);
   oval(36,23+bags*2,8.5,3+bags*1.8,bagCol);
  }else{
   for(const s of [-1,1]){
    const far=s>0&&yaw>.15;
    const ex=s*(far?26*esp-yaw*7:26*esp-yaw*2);
    const sx=far?1-yaw*.26:1;
    h.c.save();h.c.translate(ex,13);h.c.scale(sx,1);
    oval(0,11+bags*2.5,11.5,3.2+bags*2,bagCol);
    path(`M-10 ${11+bags*2} Q0 ${16+bags*3.5} 10 ${11+bags*2}`,null,bagCol,2.2+bags*1.5);
    h.c.restore();
   }
  }
  h.c.restore();
 }

 // Wrinkles (arrugas: forehead lines, crow's feet, nasolabial folds)
 if(wr>.1){
  h.c.save();
  h.c.globalAlpha=clamp(wr*.85,0,.85);
  if(view==='profile'){
   path('M28 -26 Q38 -28 46 -24 M30 -19 Q38 -21 45 -18',null,shade,2.2);
   path('M20 36 Q28 43 32 52',null,shade,2.4);
   path('M18 12 L11 10 M18 16 L10 17',null,shade,2);
  }else{
   path('M-22 -34 Q0 -39 22 -34',null,shade,2.4);
   if(wr>.45)path('M-16 -27 Q0 -31 16 -27',null,shade,2);
   path('M-34 34 Q-28 44 -24 52 M34 34 Q28 44 24 52',null,shade,2.4);
   if(wr>.4){
    path('M-40 12 L-47 9 M-40 16 L-48 17 M40 12 L47 9 M40 16 L48 17',null,shade,2);
   }
  }
  h.c.restore();
 }

 // Cheekbone contour highlight/shadow
 if((face.cheekbones||0)>.45){
  h.c.save();
  h.c.globalAlpha=(face.cheekbones-.35)*.55;
  if(view==='profile')path('M6 26 Q18 32 30 28',null,shade,3);
  else path('M-48 26 Q-38 35 -28 32 M48 26 Q38 35 28 32',null,shade,3);
  h.c.restore();
 }
}

export function drawExpandedFacialHair(h,view,m,yaw,shift,facialHair,hair,ink,isKid){
 if(isKid||!facialHair||facialHair==='none')return;
 const {path,oval}=h;
 const {botY,jawHalf,chinHalf}=m;
 const mouthY=46;
 const chinY=botY;

 if(view==='profile'){
  if(facialHair==='stubble'){
   path(`M24 38 Q46 38 56 44 L54 ${chinY-6} Q38 ${chinY+4} 16 ${chinY-2} Q16 52 24 38Z`,'rgba(32,29,49,.22)',null);
  }else if(facialHair==='mustache'){
   path('M36 42 Q49 34 62 42 Q52 46 36 42Z',hair,ink,3.5);
  }else if(facialHair==='handlebar'){
   path('M32 42 Q48 33 63 40 Q56 47 44 45 Q36 49 28 44Z',hair,ink,3.5);
  }else if(facialHair==='soulPatch'){
   path('M44 52 Q50 52 54 55 L50 62 Q45 60 44 52Z',hair,ink,2.5);
  }else if(facialHair==='goatee'){
   path('M36 42 Q49 35 61 42 Q52 46 36 42Z',hair,ink,3.5);
   path(`M38 56 Q49 58 56 54 L53 ${chinY+4} Q42 ${chinY+8} 34 ${chinY-2}Z`,hair,ink,3.5);
  }else if(facialHair==='vanDyke'){
   // Thin dark mustache + distinct soul patch under lip + dense chin goatee tuft
   path('M36 43 Q47 36 58 41 Q52 44 40 45Z',hair,ink,2.6);
   path('M46 53 Q51 53 53 56 L49 60 Q45 59 46 53Z',hair,null);
   path(`M32 ${chinY-8} Q44 ${chinY-4} 54 ${chinY-8} L50 ${chinY+8} Q36 ${chinY+11} 24 ${chinY+2}Z`,hair,ink,3.2);
  }else if(facialHair==='chinCurtain'){
   path(`M-4 32 Q6 ${chinY-8} 42 ${chinY-6} L52 ${chinY-4} Q44 ${chinY+6} 14 ${chinY+6} Q-12 ${chinY-2} -12 34Z`,hair,ink,4);
  }else if(facialHair==='beard'||facialHair==='fullBeard'){
   const extra=facialHair==='fullBeard'?14:0;
   path(`M4 28 Q16 50 40 44 L56 44 L55 ${chinY-10} Q50 ${chinY+10+extra} 20 ${chinY+8+extra} Q-6 ${chinY+2+extra*.5} -10 38Z`,hair,ink,4.5);
   path('M38 42 Q49 36 60 42',null,ink,3.5);
  }
  return;
 }

 if(view==='front'){
  h.c.save();h.c.translate(shift,0);
  const wScale=clamp(jawHalf/46,.8,1.35);
  const cScale=clamp(chinHalf/26,.75,1.45);
  if(facialHair==='stubble'){
   path(`M${-46*wScale} 28 Q${-44*wScale} ${chinY-2} 0 ${chinY+2} Q${44*wScale} ${chinY-2} ${46*wScale} 28 Q${34*wScale} 52 0 54 Q${-34*wScale} 52 ${-46*wScale} 28Z`,'rgba(32,29,49,.2)',null);
  }else if(facialHair==='mustache'){
   path(`M${-22*cScale} 41 Q${-10*cScale} 32 0 38 Q${10*cScale} 32 ${22*cScale} 41 Q${10*cScale} 46 0 42 Q${-10*cScale} 46 ${-22*cScale} 41Z`,hair,ink,3.5);
  }else if(facialHair==='handlebar'){
   path(`M${-32*cScale} 45 Q${-22*cScale} 34 0 39 Q${22*cScale} 34 ${32*cScale} 45 Q${24*cScale} 50 ${16*cScale} 44 Q0 42 ${-16*cScale} 44 Q${-24*cScale} 50 ${-32*cScale} 45Z`,hair,ink,3.5);
  }else if(facialHair==='soulPatch'){
   path('M-5 53 Q0 52 5 53 L2 61 Q0 63 -2 61Z',hair,ink,2);
  }else if(facialHair==='goatee'){
   path(`M${-18*cScale} 40 Q${-8*cScale} 33 0 38 Q${8*cScale} 33 ${18*cScale} 40 Q${10*cScale} 44 0 41 Q${-10*cScale} 44 ${-18*cScale} 40Z`,hair,ink,3.5);
   path(`M${-16*cScale} 52 Q0 62 ${16*cScale} 52 L${13*cScale} ${chinY} Q0 ${chinY+8} ${-13*cScale} ${chinY}Z`,hair,ink,3.5);
  }else if(facialHair==='vanDyke'){
   // Thin curving mustache + centered soul patch + soft chin goatee tuft (matches likeness demo!)
   path(`M${-21*cScale} 44 Q${-11*cScale} 36.5 0 39 Q${11*cScale} 36.5 ${21*cScale} 44 Q${12*cScale} 41.5 0 41 Q${-12*cScale} 41.5 ${-21*cScale} 44Z`,hair,null);
   path(`M${-20*cScale} 43.5 Q${-10*cScale} 37.5 0 39.5 Q${10*cScale} 37.5 ${20*cScale} 43.5`,null,ink,1.8);
   path('M-4 54.5 Q0 53.5 4 54.5 L2.5 59.5 Q0 61 -2.5 59.5Z',hair,null);
   path(`M${-20*cScale} ${chinY-9} Q0 ${chinY-2} ${20*cScale} ${chinY-9} L${15*cScale} ${chinY+6} Q0 ${chinY+12} ${-15*cScale} ${chinY+6}Z`,hair,ink,2.8);
  }else if(facialHair==='chinCurtain'){
   path(`M${-50*wScale} 22 Q${-50*wScale} ${chinY} 0 ${chinY+4} Q${50*wScale} ${chinY} ${50*wScale} 22 Q${44*wScale} ${chinY-12} 0 ${chinY-8} Q${-44*wScale} ${chinY-12} ${-50*wScale} 22Z`,hair,ink,4);
  }else if(facialHair==='beard'||facialHair==='fullBeard'){
   const extra=facialHair==='fullBeard'?16:0;
   path(`M${-52*wScale} 20 Q${-54*wScale} ${chinY+extra*.4} 0 ${chinY+8+extra} Q${54*wScale} ${chinY+extra*.4} ${52*wScale} 20 Q${42*wScale} 40 ${22*cScale} 42 Q0 36 ${-22*cScale} 42 Q${-42*wScale} 40 ${-52*wScale} 20Z`,hair,ink,4.5);
  }
  h.c.restore();
 }
}

// Expressive stylized cartoon lips & mouth (respects lipShape, lipFullness, mouthWidth, mood & visemes)
export function drawStyledLips(h,opts){
 const {c,oval,path,paint}=h;
 const {profile,yaw,face,skin,mix,ink,cream,mood,mouthVals,realMouth,viseme}=opts;
 const lipShape=face.lipShape||'classic';
 const fullness=face.lipFullness??.35;
 const mw=face.mouthWidth??1;
 const lipCol=mix(skin,'#b84d5e',clamp(.28+fullness*.22,0,.62));
 const upperLipCol=mix(lipCol,ink,.14);

 // Real audio or text-driven viseme lip-sync
 if(realMouth!==null){
  const baseOpen=1.2+realMouth*12;
  const baseWidth=(10+realMouth*9)*mw;
  const open=viseme==='O'?Math.max(8,baseOpen*1.08):viseme==='E'?Math.max(4,baseOpen*.62):viseme==='FV'?Math.min(3.5,baseOpen*.4):baseOpen;
  const width=viseme==='O'?Math.max(7.5,baseWidth*.56):viseme==='E'?baseWidth*1.18:baseWidth;
  c.save();
  if(profile){
   const mx=48, my=47;
   if(realMouth<.08||viseme==='closed'){
    if(fullness>.55){
     path(`M${mx-7} ${my} Q${mx+2} ${my-4.5*fullness} ${mx+8} ${my} Q${mx+2} ${my+5.5*fullness} ${mx-7} ${my}Z`,lipCol,ink,2.8);
    }
    path(`M${mx-7} ${my} Q${mx+1} ${my+2.5} ${mx+8} ${my-1}`,null,ink,4);
   }else{
    const w=Math.min(16,width*.78);
    path(`M${mx+6-w} ${my} Q${mx+4} ${my-open*.5} ${mx+8} ${my-open*.2} Q${mx+7} ${my+2+open} ${mx+6-w} ${my}Z`,ink,ink,3);
    if(open>5)oval(mx+2,my+1+open*.25,4,open*.22,'#f67979');
   }
  }else{
   const w=width*(1-yaw*.14);
   if(viseme==='closed'||realMouth<.08){
    if(fullness>.55){
     const lh=4.2*fullness;
     path(`M${-w} 46 Q${-w*.45} ${46-lh*1.15} 0 ${46-lh*.6} Q${w*.45} ${46-lh*1.15} ${w} 46 Q0 ${46+lh*1.55} ${-w} 46Z`,lipCol,ink,2.6);
     path(`M${-w} 46 Q0 47.5 ${w} 46`,null,ink,3.4);
    }else{
     path(`M${-w} 45 Q0 50 ${w} 44`,null,ink,4.5);
    }
   }else if(viseme==='FV'){
    path(`M${-w} 46 Q0 49 ${w} 46`,null,ink,4.5);
    path(`M${-w*.7} 45 H${w*.7} V49 H${-w*.7}Z`,cream,null);
   }else{
    if(fullness>.6){
     oval(0,47,w*1.12,open+3.5*fullness,lipCol,ink,2.4);
    }
    oval(0,47,w,open,ink,ink,2);
    if(open>5.5){
     path(`M${-w*.72} ${47-open*.55} Q0 ${47-open*.2} ${w*.72} ${47-open*.55}`,cream,null);
     oval(0,47+open*.56,w*.42,open*.28,'#f67979');
    }
   }
  }
  c.restore();
  return;
 }

 // Procedural / expression mouth from mouthMotion
 const [w,y,bend,open,lift,teeth]=mouthVals;
 c.save();
 c.translate(profile?48:0,y);
 c.scale(profile?.53:1-yaw*.14,profile?.83:1);

 // Draw stylized lip volume when fullness is pronounced (e.g. full / plump / bow lips)
 if(fullness>.55&&open<6&&mood!=='jawDrop'){
  const lh=clamp(4.0*fullness,2.4,8.2);
  const bowDip=lipShape==='bow'?lh*.65:lh*.38;
  const upper=new Path2D();
  upper.moveTo(-w,lift);
  upper.quadraticCurveTo(-w*.45,bend-lh*1.15,0,bend-lh+bowDip);
  upper.quadraticCurveTo(w*.45,bend-lh*1.15,w,-lift);
  upper.quadraticCurveTo(0,bend+1,-w,lift);
  paint(upper,upperLipCol,ink,2.2);

  const lower=new Path2D();
  lower.moveTo(-w,lift);
  lower.quadraticCurveTo(0,bend+1,w,-lift);
  lower.quadraticCurveTo(w*.52,bend+lh*1.85+open*.7,0,bend+lh*1.75+open*.9);
  lower.quadraticCurveTo(-w*.52,bend+lh*1.85+open*.7,-w,lift);
  paint(lower,lipCol,ink,2.2);
 }

 const p=new Path2D();
 p.moveTo(-w,lift);
 p.bezierCurveTo(-w,bend-1.33*open,w,bend-1.33*open,w,-lift);
 if(open>.15){
  p.bezierCurveTo(w,bend+1.33*open,-w,bend+1.33*open,-w,lift);
  p.closePath();
 }
 paint(p,open>.15?ink:null,ink,open>1?3:(fullness>.75?2.8:4.2));

 if(open>1){
  c.save();
  c.clip(p);
  if(teeth>.01){
   c.globalAlpha*=teeth;
   if(mood==='cringe'){
    // Clenched cartoon teeth grid
    path(`M${-w} ${bend-open} H${w} V${bend+open} H${-w}Z`,cream,ink,2);
    for(let tx=-w*.6;tx<=w*.6;tx+=w*.4)path(`M${tx} ${bend-open} V${bend+open}`,null,ink,2);
    path(`M${-w} ${bend} H${w}`,null,ink,2);
   }else{
    oval(0,bend*.75-open*.74,w*.86,Math.min(4.2,open*.4),cream);
    if(mood==='evilGrin'){
     // Sharp cartoon fangs for El Diablo / evil grin!
     path(`M${-w*.55} ${bend-open*.45} L${-w*.4} ${bend+open*.35} L${-w*.25} ${bend-open*.45}Z`,cream,ink,1.8);
     path(`M${w*.25} ${bend-open*.45} L${w*.4} ${bend+open*.35} L${w*.55} ${bend-open*.45}Z`,cream,ink,1.8);
    }
   }
  }
  if(open>4){
   oval(0,bend*.75+open*.78,w*.5,open*.38,'#f67979');
  }
  c.restore();
  // Exhausted panting tongue sticking out
  if(mood==='exhausted'){
   path(`M${-w*.35} ${bend+open*.3} Q0 ${bend+open*1.85} ${w*.35} ${bend+open*.3}Z`,'#ff7b89',ink,2.8);
  }
 }
 c.restore();
}

// ============================================================================
// 3-LAYER HAIR SYSTEM (Back -> Sides -> Front + Hairline)
// ============================================================================

export function drawHairBackLayer(h,view,m,yaw,backYaw,hairSway,spec,hair,shine,ink,gold,hasHijab){
 if(hasHijab)return;
 const layers=resolveHairLayers(spec.style,spec.hairConfig);
 const back=layers.back, vol=layers.volume;
 if(back==='none')return;
 const {oval,path}=h;
 const {rx,topY,botY}=m;
 const scaleX=rx/62, scaleY=(botY-topY)/130;

 h.c.save();
 if(back==='puffs'){
  if(view==='back'){
   for(const side of [-1,1]){
    h.c.save();h.c.scale(side,1);h.c.translate(hairSway*side,0);
    oval(62*scaleX,-44*scaleY,35*vol,35*vol,hair,ink,6);
    for(let j=0;j<7;j++){const a=j*.79-2.4;oval(62*scaleX+28*vol*Math.cos(a),-44*scaleY+27*vol*Math.sin(a),14*vol,14*vol,ink);}
    oval(63*scaleX,-46*scaleY,30*vol,30*vol,hair);
    path(`M${47*scaleX} ${-61*scaleY} Q${55*scaleX} ${-77*scaleY} ${68*scaleX} ${-68*scaleY}`,null,shine,6);
    oval(47*scaleX,-40*scaleY,10,25,gold,ink);
    h.c.restore();
   }
  }else if(view==='front'){
   h.c.save();h.c.translate(hairSway*.7,0);
   const farX=(62*scaleX)-yaw*22, farS=1-yaw*.16;
   h.c.save();h.c.translate(farX,-46*scaleY);h.c.scale(farS,farS);
   oval(0,0,35*vol,35*vol,hair,ink,6);
   oval(-13,4,10,24,gold,ink);
   h.c.restore();
   h.c.save();h.c.translate(-62*scaleX-yaw*4,-46*scaleY);h.c.scale(-1,1);
   oval(0,0,35*vol,35*vol,hair,ink,6);
   path('M-15 -17 Q-7 -33 6 -24',null,shine,5);
   oval(-13,4,10,24,gold,ink);
   h.c.restore();
   h.c.restore();
  }else if(view==='profile'){
   h.c.save();h.c.translate(hairSway*.7,0);
   oval(-44*scaleX,-52*scaleY,30*vol,30*vol,hair,ink,5);
   h.c.restore();
  }else if(view==='back34'){
   h.c.save();h.c.translate(hairSway*.7,0);
   oval(lerp(56,34,backYaw)*scaleX,-48*scaleY,28*vol,28*vol,hair,ink,5);
   oval(-56*scaleX,-42*scaleY,33*vol,33*vol,hair,ink,6);
   h.c.restore();
  }
 }else if(back==='bun'){
  const bx=view==='profile'?-28:view==='back34'?lerp(-4,-20,backYaw):-yaw*8;
  oval(bx,topY-22*vol,28*vol,24*vol,hair,ink,5);
  path(`M${bx-14} ${topY-32*vol} Q${bx} ${topY-40*vol} ${bx+14} ${topY-32*vol}`,null,shine,5);
  path(`M${bx-20} ${topY-4} Q${bx} ${topY+4} ${bx+20} ${topY-4}`,null,gold,6);
 }else if(back==='ponytail'){
  h.c.save();h.c.translate(hairSway*1.1,0);
  if(view==='back'){
   oval(0,-16,16,11,gold,ink,4);
   path(`M-16 -12 Q-38 38 -26 ${98*vol} Q0 ${116*vol} 26 ${98*vol} Q38 38 16 -12Z`,hair,ink,5);
   path('M0 4 Q4 44 0 84',null,shine,5);
  }else if(view==='profile'){
   oval(-60*scaleX,-18,11,14,gold,ink,4);
   path(`M${-64*scaleX} -16 Q${-96*scaleX} 16 ${-86*scaleX} ${78*vol} Q${-64*scaleX} ${88*vol} ${-50*scaleX} ${64*vol} Q${-52*scaleX} 22 ${-52*scaleX} -12Z`,hair,ink,5);
  }else if(view==='back34'){
   oval(-44*scaleX,-14,14,11,gold,ink,4);
   path(`M${-54*scaleX} -8 Q${-78*scaleX} 36 ${-66*scaleX} ${96*vol} Q${-42*scaleX} ${110*vol} ${-24*scaleX} ${90*vol} Q${-26*scaleX} 36 ${-34*scaleX} -8Z`,hair,ink,5);
  }else{
   const px=-56*scaleX-yaw*14;
   path(`M${px+8} -12 Q${px-24} 26 ${px-12} ${84*vol} Q${px+12} ${96*vol} ${px+22} ${66*vol} Q${px+18} 20 ${px+18} -12Z`,hair,ink,5);
  }
  h.c.restore();
 }else if(back==='afro'){
  const ox=view==='profile'?-14:view==='back34'?-10:-yaw*6;
  const arx=84*scaleX*vol, ary=80*scaleY*vol;
  oval(ox,-18*scaleY,arx,ary,hair,ink,6);
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6;
   oval(ox+arx*.92*Math.cos(a),-18*scaleY+ary*.9*Math.sin(a),17*vol,17*vol,hair,ink,3);
  }
  oval(ox,-18*scaleY,arx*.88,ary*.88,hair);
  if(view==='back'||view==='back34')path(`M${ox-34} ${-62*vol} Q${ox} ${-76*vol} ${ox+34} ${-62*vol}`,null,shine,7);
 }else if(back==='dreads'){
  h.c.save();h.c.translate(hairSway*1.1,0);
  const count=view==='profile'?5:7;
  for(let k=0;k<count;k++){
   const u=count>1?k/(count-1):.5;
   const bx=view==='profile'?lerp(-74*scaleX,-26*scaleX,u):lerp(-66*scaleX,66*scaleX,u)-yaw*8;
   const len=(76+Math.sin(k*2.1)*14)*vol;
   const w=9.5;
   path(`M${bx-w} ${-40*scaleY} Q${bx-w-5} ${len*.3} ${bx-w+2} ${len} Q${bx} ${len+12} ${bx+w-2} ${len} Q${bx+w+3} ${len*.3} ${bx+w} ${-40*scaleY}Z`,hair,ink,4);
   // Dreadlock horizontal texture wraps
   for(let r=0;r<4;r++)path(`M${bx-w+2} ${-14+r*22} Q${bx} ${-10+r*22} ${bx+w-2} ${-14+r*22}`,null,shine,2.2);
  }
  h.c.restore();
 }else if(back==='braids'){
  h.c.save();h.c.translate(hairSway,0);
  const count=view==='profile'?4:7;
  for(let k=0;k<count;k++){
   const u=count>1?k/(count-1):.5;
   const bx=view==='profile'?lerp(-70*scaleX,-24*scaleX,u):lerp(-60*scaleX,60*scaleX,u)-yaw*8;
   const len=96*vol;
   path(`M${bx-7} -36 Q${bx-10} 36 ${bx-6} ${len} Q${bx} ${len+8} ${bx+6} ${len} Q${bx+10} 36 ${bx+7} -36Z`,hair,ink,3.8);
   oval(bx,len-8,6,4,gold,ink,2);
  }
  h.c.restore();
 }else if(back==='mullet'){
  h.c.save();h.c.translate(hairSway,0);
  if(view==='profile'){
   path(`M${-42*scaleX} -20 Q${-78*scaleX} 26 ${-68*scaleX} ${88*vol} L${-42*scaleX} ${72*vol} L${-36*scaleX} ${92*vol} L${-16*scaleX} 48Z`,hair,ink,5);
  }else{
   path(`M${-62*scaleX} 6 Q${-74*scaleX} 52 ${-54*scaleX} ${96*vol} L${-26*scaleX} ${80*vol} L0 ${102*vol} L${26*scaleX} ${80*vol} L${54*scaleX} ${96*vol} Q${74*scaleX} 52 ${62*scaleX} 6Z`,hair,ink,5);
  }
  h.c.restore();
 }else if(back==='long'||back==='wavy'){
  h.c.save();h.c.translate(hairSway*1.2,0);
  const wv=back==='wavy'?10:0;
  if(view==='profile'){
   path(`M${-42*scaleX} -48 Q${-84*scaleX-wv} -6 ${-76*scaleX} ${76*vol} Q${-52*scaleX} ${108*vol} ${-18*scaleX} ${98*vol} Q${-26*scaleX} 32 ${-16*scaleX} -36Z`,hair,ink,6);
   path(`M${-56*scaleX} -12 Q${-64*scaleX} 34 ${-54*scaleX} ${76*vol}`,null,shine,5);
  }else if(view==='back'||view==='back34'){
   path(`M${-68*scaleX} -24 Q${-82*scaleX-wv} 26 ${-64*scaleX} 74 Q${-78*scaleX-wv} ${104*vol} ${-60*scaleX} ${118*vol} Q0 ${136*vol} ${60*scaleX} ${118*vol} Q${78*scaleX+wv} ${104*vol} ${64*scaleX} 74 Q${82*scaleX+wv} 26 ${68*scaleX} -24 Q${60*scaleX} ${topY-16} 0 ${topY-16} Q${-60*scaleX} ${topY-16} ${-68*scaleX} -24Z`,hair,ink,6);
   path(`M${-38*scaleX} -36 Q${-44*scaleX} 36 ${-36*scaleX} 92 M0 -48 Q2 30 0 98 M${38*scaleX} -36 Q${44*scaleX} 36 ${36*scaleX} 92`,null,shine,5);
  }
  h.c.restore();
 }else if(back==='bob'){
  if(view==='back'||view==='back34'){
   path(`M${-70*scaleX} -20 Q${-76*scaleX} 34 ${-56*scaleX} 64 Q0 76 ${56*scaleX} 64 Q${76*scaleX} 34 ${70*scaleX} -20 Q${60*scaleX} ${topY-16} 0 ${topY-16} Q${-60*scaleX} ${topY-16} ${-70*scaleX} -20Z`,hair,ink,6);
   path(`M${-36*scaleX} -42 Q0 -56 ${36*scaleX} -42`,null,shine,6);
  }
 }else if(back==='curls'){
  if(view==='back'||view==='back34'){
   const ox=view==='back34'?-8:0;
   for(let j=0;j<10;j++){const a=Math.PI*(.85+j/9*1.3);oval(ox+60*scaleX*Math.cos(a),-10+56*scaleY*Math.sin(a),17*vol,17*vol,hair,ink,3);}
   for(let j=0;j<6;j++)oval(ox-38*scaleX+j*15*scaleX,-22+8*Math.cos(j),16*vol,16*vol,hair,ink,3);
   for(let j=0;j<5;j++)oval(ox-32*scaleX+j*16*scaleX,14+7*Math.sin(j),16*vol,16*vol,hair,ink,3);
  }
 }else if(back==='taper'){
  if(view==='back'||view==='back34'){
   const ox=view==='back34'?-8:0;
   path(`M${ox-58*scaleX} 18 Q${ox} 34 ${ox+58*scaleX} 18 L${ox+50*scaleX} 46 Q${ox} 56 ${ox-50*scaleX} 46Z`,'rgba(24,20,30,.28)',null);
   path(`M${ox-58*scaleX} 2 Q${ox} 22 ${ox+58*scaleX} 2 Q${ox+62*scaleX} -44 ${ox+44*scaleX} ${topY-8} Q${ox} ${topY-18} ${ox-44*scaleX} ${topY-8} Q${ox-62*scaleX} -44 ${ox-58*scaleX} 2Z`,hair,ink,4.5);
  }
 }else if(back==='short'){
  if(view==='back'||view==='back34'){
   const ox=view==='back34'?-8:0;
   path(`M${ox-60*scaleX} 26 Q${ox-50*scaleX} 48 ${ox-28*scaleX} 53 Q${ox} 57 ${ox+28*scaleX} 53 Q${ox+50*scaleX} 48 ${ox+60*scaleX} 26 Q${ox+66*scaleX} -12 ${ox+52*scaleX} ${topY-6} Q${ox} ${topY-18} ${ox-52*scaleX} ${topY-6} Q${ox-66*scaleX} -12 ${ox-60*scaleX} 26Z`,hair,ink,5);
   path(`M${ox-34*scaleX} -42 Q${ox} -56 ${ox+34*scaleX} -42`,null,shine,6);
  }
 }
 h.c.restore();
}

export function drawHairSidesLayer(h,view,m,yaw,spec,hair,skin,mix,ink,gold,hasCap,hasHijab,headwear){
 if(hasHijab||headwear==='helmet'||headwear==='beanie'||headwear==='balaclava')return;
 const layers=resolveHairLayers(spec.style,spec.hairConfig);
 const sides=layers.sides, vol=layers.volume;
 if(sides==='none')return;
 const {oval,path}=h;
 const {rx,topY}=m;
 const scaleX=rx/62;
 const fadeLow=mix(skin,hair,.34);
 const fadeMid=mix(skin,hair,.65);

 h.c.save();
 if(view==='profile'){
  if(sides==='taperFade'||sides==='highFade'||sides==='shaved'){
   const hi=sides==='highFade'?-24:sides==='shaved'?-32:-8;
   // Smooth 2-step cartoon fade clipped cleanly inside profile skull contour
   h.c.save();
   h.c.beginPath();h.c.ellipse(-8,-12,m.rx-2,Math.max(56,(m.botY-m.topY)*.48),0,0,Math.PI*2);h.c.clip();
   path(`M${-m.rx} 12 Q${-36*scaleX} 20 -18 14 Q-10 -2 -6 -22 Q-26 ${hi-16} ${-m.rx} ${hi}Z`,fadeLow,null);
   if(sides!=='shaved'){
    path(`M${-m.rx} ${hi+4} Q${-32*scaleX} ${hi+8} -8 ${hi-6} Q-8 ${hi-26} 10 -42 Q-24 ${topY-10} ${-m.rx} -34Z`,fadeMid,null);
   }
   h.c.restore();
  }else if(sides==='sideburns'){
   path(`M-18 -14 H-6 L-8 34 L-20 28Z`,hair,ink,3.5);
  }else if(sides==='curls'){
   for(let j=0;j<5;j++)oval(-46*scaleX+j*10,-28+j*11,13*vol,13*vol,hair,ink,3);
  }else if(sides==='bob'){
   path(`M${-66*scaleX} 48 Q${-74*scaleX} -48 ${-16*scaleX} ${topY-12} Q18 ${topY-14} 26 -24 Q12 10 2 56 Q${-36*scaleX} 64 ${-66*scaleX} 48Z`,hair,ink,5);
  }else if(sides==='dreads'){
   for(let k=0;k<3;k++){
    const dx=-14-k*16;
    path(`M${dx-8} -30 Q${dx-12} 18 ${dx-6} ${62*vol} Q${dx} ${70*vol} ${dx+6} ${62*vol} Q${dx+10} 18 ${dx+8} -30Z`,hair,ink,3.8);
   }
  }else if(sides==='braids'){
   for(let k=0;k<2;k++){
    const dx=-12-k*14;
    path(`M${dx-6} -24 Q${dx-8} 26 ${dx-4} ${72*vol} Q${dx} ${78*vol} ${dx+4} ${72*vol} Q${dx+8} 26 ${dx+6} -24Z`,hair,ink,3.5);
    oval(dx,66*vol,5,3.5,gold,ink,2);
   }
  }
  h.c.restore();
  return;
 }

 if(view==='front'){
  h.c.translate(-yaw*4,0);
  if(sides==='taperFade'||sides==='highFade'||sides==='shaved'){
   const hi=sides==='highFade'?-26:sides==='shaved'?-32:-10;
   for(const s of [-1,1]){
    const sx=s*(rx-2);
    path(`M${sx} 8 Q${sx+s*4} -12 ${sx-s*4} ${hi-12} L${sx-s*12} ${hi} Q${sx-s*6} -4 ${sx-s*4} 8Z`,fadeLow,null);
    if(sides!=='shaved'){
     path(`M${sx+s*1} ${hi+2} Q${sx+s*4} ${hi-16} ${sx-s*6} ${topY+18} L${sx-s*14} ${topY+26} Q${sx-s*8} ${hi-8} ${sx-s*8} ${hi+4}Z`,fadeMid,null);
    }
   }
  }else if(sides==='sideburns'){
   for(const s of [-1,1])path(`M${s*(rx-6)} -8 H${s*(rx+4)} L${s*(rx+1)} 32 L${s*(rx-8)} 26Z`,hair,ink,3);
  }else if(sides==='curls'){
   for(const s of [-1,1])for(let k=0;k<3;k++)oval(s*(rx+2),-24+k*15,12*vol,12*vol,hair,ink,3);
  }else if(sides==='bob'){
   for(const s of [-1,1]){
    path(`M${s*(rx-6)} -26 Q${s*(rx+14)} 10 ${s*(rx+4)} 54 Q${s*(rx-10)} 50 ${s*(rx-10)} 6Z`,hair,ink,4.5);
   }
  }else if(sides==='braids'){
   for(const s of [-1,1]){
    path(`M${s*(rx-6)} -16 Q${s*(rx+6)} 36 ${s*(rx-2)} ${88*vol} Q${s*(rx-10)} ${94*vol} ${s*(rx-14)} ${84*vol} Q${s*(rx-10)} 36 ${s*(rx-14)} -16Z`,hair,ink,4);
    oval(s*(rx-7),78*vol,6,4,gold,ink,2);
   }
  }else if(sides==='dreads'){
   for(const s of [-1,1]){
    for(let k=0;k<2;k++){
     const dx=s*(rx-2+k*10);
     path(`M${dx-7} -22 Q${dx+s*6} 26 ${dx+s*2} ${78*vol} Q${dx-s*4} ${86*vol} ${dx-s*9} ${76*vol} Q${dx-s*5} 26 ${dx-s*8} -22Z`,hair,ink,4);
    }
   }
  }else if(sides==='long'){
   for(const s of [-1,1]){
    path(`M${s*(rx-8)} -28 Q${s*(rx+12)} 18 ${s*(rx+2)} ${74*vol} Q${s*(rx-12)} ${68*vol} ${s*(rx-12)} 10Z`,hair,ink,4.5);
   }
  }
 }
 h.c.restore();
}

export function drawHairFrontLayer(h,view,m,yaw,spec,hair,shine,skin,mix,ink,hasCap,hasHijab,headwear){
 if(hasCap||hasHijab||headwear==='helmet'||headwear==='beanie'||headwear==='balaclava')return;
 const layers=resolveHairLayers(spec.style,spec.hairConfig);
 const front=layers.front, hl=layers.hairline, vol=layers.volume;
 const {oval,path}=h;
 const {rx,topY}=m;
 const scaleX=rx/62;
 const hlDrop=hl==='high'?-12:hl==='receding'?-8:hl==='straight'?4:0;

 h.c.save();
 if(view==='profile'){
  const topCrown=topY-16*vol;
  if(front==='none'){
   path(`M-32 ${topY+14} Q-4 ${topY-2} 26 ${topY+10}`,null,mix(skin,'#fff4db',.42),6);
   h.c.restore();return;
  }
  if(front==='buzz'){
   path(`M${-56*scaleX} -2 Q${-60*scaleX} ${topY-10} -10 ${topY-14} Q34 ${topY-14} 50 ${topY+24+hlDrop} Q28 ${topY+18+hlDrop} 8 ${topY+32} Q-12 -14 -26 6 Q-44 8 ${-56*scaleX} -2Z`,hair,ink,4);
  }else if(front==='curlyTop'){
   // Dense curly/coily top silhouette with tapered sides (matches reference photo!)
   path(`M${-58*scaleX} -14 Q${-60*scaleX} ${topCrown} -6 ${topCrown-8} Q40 ${topCrown} 50 ${topY+24+hlDrop} Q26 ${topY+16+hlDrop} 4 ${topY+26} Q-22 -14 ${-58*scaleX} -14Z`,hair,ink,4.5);
   for(let j=0;j<9;j++){
    const a=Math.PI*(.82+j/8*1.08);
    const cx=-6+52*scaleX*Math.cos(a), cy=topY+28+44*vol*Math.sin(a);
    oval(cx,cy,13.5*vol,12.5*vol,hair,ink,2.8);
   }
   for(let j=0;j<5;j++)oval(-32+j*18,topCrown+12+Math.sin(j*1.7)*4,12*vol,10*vol,hair,null);
   path(`M-28 ${topCrown+6} Q0 ${topCrown-4} 26 ${topCrown+8}`,null,shine,4);
  }else if(front==='quiff'){
   path(`M${-56*scaleX} -8 Q${-62*scaleX} ${topCrown} -4 ${topCrown-14} Q48 ${topCrown-16} 66 ${topY+6} Q54 ${topY+26+hlDrop} 34 ${topY+24+hlDrop} Q4 ${topY+28} -18 4Z`,hair,ink,5);
   path(`M-20 ${topCrown+2} Q18 ${topCrown-12} 46 ${topY+8}`,null,shine,5.5);
  }else if(front==='spiky'){
   path(`M${-62*scaleX} 8 L${-78*scaleX} -16 L${-60*scaleX} -28 L${-72*scaleX} ${topCrown} L-32 ${topCrown+4} L-18 ${topCrown-26} L8 ${topCrown-4} L42 ${topCrown-18} L48 ${topY+14} L68 ${topY+22} L44 ${topY+32} Q16 ${topY+30} -4 -10 Q-16 8 -28 22Z`,hair,ink,5);
  }else if(front==='dreadsFront'){
   for(let k=0;k<5;k++){
    const angle=-.4+k*.24;
    const dx=-26+k*17, dy=topCrown+8+k*3;
    path(`M${dx-8} ${dy} Q${dx+16} ${dy-14} ${dx+26} ${dy+20} Q${dx+22} ${dy+32} ${dx+10} ${dy+22} Q${dx} ${dy+6} ${dx-8} ${dy}Z`,hair,ink,3.8);
   }
  }else if(front==='braidsFront'){
   path(`M${-58*scaleX} -4 Q${-60*scaleX} ${topY-12} -6 ${topY-16} Q40 ${topY-14} 52 ${topY+24+hlDrop} Q22 ${topY+22} -14 4Z`,hair,ink,4.5);
   for(let k=0;k<4;k++)path(`M${-42+k*16} ${topY-6+k*4} Q0 ${topY-10+k*6} 44 ${topY+16+k*5}`,null,shine,2.5);
  }else if(front==='afroCrown'){
   for(let j=0;j<8;j++){const a=Math.PI*(.7+j/7*1.12);oval(-12+70*scaleX*vol*Math.cos(a),-16+66*vol*Math.sin(a),17*vol,17*vol,hair,ink,3);}
   path(`M-52 -36 Q-20 ${topCrown-16} 28 ${topCrown-4}`,null,shine,6);
  }else if(front==='slickBack'||front==='widowPeak'){
   path(`M${-62*scaleX} 6 Q${-70*scaleX} ${topCrown} -10 ${topCrown-4} Q36 ${topCrown-2} 54 ${topY+24+hlDrop} Q28 ${topY+12} 4 ${topY+22} Q-14 -4 -26 16Z`,hair,ink,5);
   path(`M-44 ${topCrown+16} Q-6 ${topCrown+2} 36 ${topY+16}`,null,shine,5);
  }else{
   // bangs / curtain / sideSweep
   path(`M${-62*scaleX} 10 Q${-72*scaleX} ${topCrown+4} -14 ${topCrown} Q38 ${topCrown-4} 58 ${topY+24+hlDrop} Q42 ${topY+18+hlDrop} 20 ${topY+24+hlDrop} Q2 ${topY+32} -6 -10 Q-16 8 -26 24 Q-44 22 ${-62*scaleX} 10Z`,hair,ink,5);
   path(`M-40 ${topCrown+16} Q-10 ${topCrown+2} 28 ${topCrown+12}`,null,shine,6);
  }
  h.c.restore();
  return;
 }

 // Front & 3/4 view
 h.c.translate(-yaw*4,0);
 const topCrown=topY-16*vol;
 const w=rx+2;
 if(front==='none'){
  path(`M${-w*.55} ${topY+14} Q0 ${topY+2} ${w*.55} ${topY+14}`,null,mix(skin,'#fff4db',.42),6);
  h.c.restore();return;
 }

 // Build hairline bottom edge path segment from right (+x) to left (-x)
 const hlY=topY+28+hlDrop;
 let hlCurve=`Q${w*.42} ${hlY-8} 0 ${hlY-10} Q${-w*.42} ${hlY-8} ${-w} ${hlY+14}`;
 if(hl==='straight'){
  hlCurve=`L${w*.78} ${hlY-6} H${-w*.78} L${-w} ${hlY+12}`;
 }else if(hl==='rounded'){
  hlCurve=`Q${w*.55} ${hlY-16} 0 ${hlY-18} Q${-w*.55} ${hlY-16} ${-w} ${hlY+14}`;
 }else if(hl==='widowPeak'){
  hlCurve=`Q${w*.45} ${hlY-20} 0 ${hlY+8} Q${-w*.45} ${hlY-20} ${-w} ${hlY+12}`;
 }else if(hl==='receding'){
  hlCurve=`Q${w*.58} ${hlY-32} ${w*.24} ${hlY-18} Q0 ${hlY-10} ${-w*.24} ${hlY-18} Q${-w*.58} ${hlY-32} ${-w} ${hlY+14}`;
 }

 if(front==='buzz'){
  path(`M${-w} ${hlY+12} Q${-w*.92} ${topY-6} 0 ${topY-12} Q${w*.92} ${topY-6} ${w} ${hlY+12} ${hlCurve}Z`,hair,ink,4);
 }else if(front==='curlyTop'){
  // Fluffy dense dark curly top with clean hairline and tapered sides (key for likeness & Japosai!)
  const crownTop=topY-24*vol;
  path(`M${-w} ${hlY+8} Q${-w*1.08} ${crownTop+8} 0 ${crownTop} Q${w*1.08} ${crownTop+8} ${w} ${hlY+8} ${hlCurve}Z`,hair,ink,4.5);
  // Textured curly silhouette bumps around crown
  const bumps=11;
  for(let j=0;j<bumps;j++){
   const u=j/(bumps-1);
   const a=Math.PI*(1.04+u*.92);
   const bx=(w*.94)*Math.cos(a), by=(topY+32)+(50*vol)*Math.sin(a);
   oval(bx,by,12.5*vol,11.5*vol,hair,ink,2.6);
  }
  // Inner soft curl puffs so texture reads cleanly without harsh clutter
  for(let j=0;j<6;j++){
   const bx=lerp(-w*.68,w*.68,j/5);
   const by=crownTop+16+Math.sin(j*1.9)*5;
   oval(bx,by,13*vol,10*vol,hair,null);
  }
  path(`M${-w*.55} ${crownTop+10} Q0 ${crownTop-2} ${w*.55} ${crownTop+10}`,null,shine,4.5);
 }else if(front==='quiff'){
  const qTop=topY-34*vol;
  path(`M${-w} ${hlY+6} Q${-w*1.04} ${qTop+16} ${-w*.25} ${qTop} Q${w*.55} ${qTop-8} ${w*1.06} ${qTop+18} Q${w*1.04} ${hlY-10} ${w} ${hlY+6} ${hlCurve}Z`,hair,ink,5);
  path(`M${-w*.48} ${qTop+14} Q${w*.05} ${qTop+2} ${w*.56} ${qTop+16}`,null,shine,5.5);
 }else if(front==='spiky'){
  const sTop=topY-38*vol;
  path(`M${-w} ${hlY+14} L${-w*1.2} -24 L${-w*.9} -32 L${-w*1.04} ${sTop+14} L${-w*.52} ${sTop+28} L${-w*.32} ${sTop-8} L${w*.06} ${sTop+18} L${w*.48} ${sTop-4} L${w*.64} ${sTop+28} L${w*1.12} ${sTop+18} L${w*.98} -28 L${w*1.18} -16 L${w} ${hlY+14} ${hlCurve}Z`,hair,ink,5);
  path(`M${-w*.52} ${topY} Q0 ${topY-12} ${w*.52} ${topY}`,null,shine,5.5);
 }else if(front==='dreadsFront'){
  // Dynamic hanging short/medium dreadlocks framing crown & forehead (iconic silhouette for Ciwa!)
  const dTop=topY-28*vol;
  path(`M${-w} ${hlY+6} Q${-w} ${dTop+10} 0 ${dTop} Q${w} ${dTop+10} ${w} ${hlY+6} ${hlCurve}Z`,hair,ink,4.5);
  const locks=[[-.95,-.55,34],[-.68,-.82,42],[-.35,-.94,38],[0,-.98,34],[.35,-.94,40],[.68,-.82,44],[.95,-.55,34]];
  for(const [lx,ly,len] of locks){
   const x0=lx*w, y0=topY+32+ly*(50*vol);
   const tipX=x0+lx*20*vol, tipY=y0+len*vol;
   path(`M${x0-8} ${y0-6} Q${(x0+tipX)*.5+lx*8} ${(y0+tipY)*.5-12} ${tipX-5} ${tipY} Q${tipX} ${tipY+8} ${tipX+6} ${tipY-1} Q${(x0+tipX)*.5+lx*10} ${(y0+tipY)*.5-4} ${x0+8} ${y0+4}Z`,hair,ink,3.8);
  }
 }else if(front==='braidsFront'){
  path(`M${-w} ${hlY+12} Q${-w*1.12} ${topY-2} ${-w*.45} ${topY-14} Q${w*.55} ${topY-30} ${w*1.04} ${topY+14} L${w} ${hlY+12} ${hlCurve}Z`,hair,ink,5);
  for(let k=-2;k<=2;k++)path(`M${k*16} ${topY-12} Q${k*18} ${hlY-16} ${k*20} ${hlY}`,null,shine,2.6);
 }else if(front==='afroCrown'){
  path(`M${-w} ${hlY+12} Q${-w*.92} ${topY+2} 0 ${topY+4} Q${w*.92} ${topY+2} ${w} ${hlY+12} ${hlCurve}Z`,hair,ink,4);
  path(`M${-w*.6} ${topY-14*vol} Q0 ${topY-30*vol} ${w*.6} ${topY-14*vol}`,null,shine,7);
 }else if(front==='slickBack'||front==='widowPeak'){
  const peakCurve=front==='widowPeak'?`Q${w*.42} ${hlY-20} 0 ${hlY+10} Q${-w*.42} ${hlY-20} ${-w} ${hlY+12}`:hlCurve;
  path(`M${-w} ${hlY+12} Q${-w*1.06} ${topCrown+10} 0 ${topCrown} Q${w*1.06} ${topCrown+10} ${w} ${hlY+12} ${peakCurve}Z`,hair,ink,5);
  path(`M${-w*.5} ${topCrown+14} Q0 ${topCrown+2} ${w*.5} ${topCrown+14}`,null,shine,5.5);
 }else if(front==='curtain'){
  path(`M${-w} ${hlY+22} Q${-w*1.16} ${topCrown+14} 0 ${topCrown} Q${w*1.16} ${topCrown+14} ${w} ${hlY+22} Q${w*.76} ${hlY-2} ${w*.18} ${hlY-14} Q0 ${hlY-24} ${-w*.18} ${hlY-14} Q${-w*.76} ${hlY-2} ${-w} ${hlY+22}Z`,hair,ink,5);
  path(`M${-w*.65} ${topCrown+20} Q${-w*.25} ${topCrown+4} ${w*.1} ${topCrown+8}`,null,shine,6);
 }else if(front==='bangs'){
  path(`M${-w} ${hlY+18} Q${-w*1.14} ${topCrown+12} 0 ${topCrown} Q${w*1.14} ${topCrown+12} ${w} ${hlY+18} Q${w*.55} ${hlY+4} 0 ${hlY+6} Q${-w*.55} ${hlY+4} ${-w} ${hlY+18}Z`,hair,ink,5);
  path(`M${-w*.6} ${topCrown+18} Q0 ${topCrown+4} ${w*.48} ${topCrown+12}`,null,shine,6);
 }else{
  // sideSweep (classic versatile sweep)
  path(`M${-w} ${hlY+16} Q${-w*1.2} ${topCrown+14} ${-w*.55} ${topCrown+4} Q${w*.55} ${topCrown-20} ${w*1.06} ${topY+18} L${w} ${hlY+16} ${hlCurve}Z`,hair,ink,5);
  path(`M${-w*.72} ${topCrown+20} Q${-w*.35} ${topCrown+2} ${w*.12} ${topCrown+6}`,null,shine,6.5);
 }
 h.c.restore();
}
