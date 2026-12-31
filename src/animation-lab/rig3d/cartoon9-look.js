/* Cartoon9 custom looks: normalized character-local design and geometry. */
export const CARTOON9_HEADWEAR=Object.freeze(['none','cap','beanie','hat','bandana','headband','headset','beret','crown','tiara','helmet','tacticalHelmet','horns','ears','bow','propeller']);
export const CARTOON9_EYEWEAR=Object.freeze(['none','glasses','sunglasses','round','visor','goggles']);
const hex=(x,d)=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x:d;
const num=(x,d,l,h)=>Number.isFinite(x)?Math.max(l,Math.min(h,x)):d;
const one=(x,list,d)=>list.includes(x)?x:d;
const marks=['dot','tear','scar','bar','diamond','star','cross','heart','bolt','wave','rose'];
export const GROOM_OPTIONS=Object.freeze({fringe:['auto','none','wisps','bangs','curtain','sweep','locs','braids'],tail:['auto','none','high','low','twin','bun','puffs'],fade:['auto','none','low','mid','high','skin'],lineup:['auto','natural','straight','dominican','receding']});
export const TATTOO_KINDS=Object.freeze(['cross','star','heart','bolt','wave','rose','bands','diamond']);
function normalizeGrooming(v){
 if(!v||typeof v!=='object'||Array.isArray(v))return null;
 return {...Object.fromEntries(Object.entries(GROOM_OPTIONS).map(([k,list])=>[k,one(v[k],list,'auto')])),length:num(v.length,1,.6,1.6)};
}
function normalizeArmTattoos(v){return (Array.isArray(v)?v:[]).filter(t=>t&&TATTOO_KINDS.includes(t.kind)).slice(0,8).map(t=>({kind:t.kind,arm:one(t.arm,['left','right'],'left'),region:one(t.region,['upper','forearm'],'forearm'),position:num(t.position,.5,.15,.85),around:num(t.around,0,-180,180),size:num(t.size,1,.4,1.7),color:hex(t.color,'#322b38')}));}
const extras=['noseStud','noseRing','earStud','earHoop'];
export function normalizeCartoon9Look(raw){
 const v=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 return {hairForm:one(v.hairForm,['default','frohawk'],'default'),beardForm:one(v.beardForm,['default','chinTuft'],'default'),capStyle:one(v.capStyle,['forward','backward','side'],'forward'),
  headwearColor:hex(v.headwearColor,'#282936'),brimColor:hex(v.brimColor,'#45454e'),
  frameColor:hex(v.frameColor,'#31313b'),lensColor:hex(v.lensColor,'#51494b'),
  lensShape:one(v.lensShape,['rounded','round','narrow','square'],'rounded'),
  metalColor:hex(v.metalColor,'#d8ad57'),earSide:one(v.earSide,['left','right','both'],'both'),
  piercings:[...new Set(Array.isArray(v.piercings)?v.piercings.filter(x=>extras.includes(x)):[])],
  marks:(Array.isArray(v.marks)?v.marks:[]).filter(m=>m&&marks.includes(m.kind)).slice(0,10).map(m=>({kind:m.kind,x:num(m.x,0,-55,55),y:num(m.y,0,-58,62),size:num(m.size,3,1,10),rotation:num(m.rotation,0,-180,180),color:hex(m.color,'#362a38')})),
  grooming:normalizeGrooming(v.grooming),armTattoos:normalizeArmTattoos(v.armTattoos),chainLayers:Math.round(num(v.chainLayers,1,1,3)),chainColor:hex(v.chainColor,'#f0c040'),pendant:one(v.pendant,['none','round','square','diamond'],'round'),watch:v.watch===true};
}
export function getCartoon9Look(spec){return normalizeCartoon9Look(spec.cartoon9Look);}
export function validateCartoon9Look(raw){
 if(raw===undefined)return [];
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return ['cartoon9Look debe ser objeto'];
 const errors=[];
 const norm=normalizeCartoon9Look(raw);
 for(const k of Object.keys(raw))if(!Object.hasOwn(norm,k))errors.push('cartoon9Look campo desconocido '+k);
 for(const k of ['headwearColor','brimColor','frameColor','lensColor','metalColor','chainColor'])if(raw[k]!==undefined&&hex(raw[k],null)===null)errors.push(k+' necesita #RRGGBB');
 for(const [k,list] of Object.entries({hairForm:['default','frohawk'],beardForm:['default','chinTuft'],capStyle:['forward','backward','side'],lensShape:['rounded','round','narrow','square'],earSide:['left','right','both'],pendant:['none','round','square','diamond']}))if(raw[k]!==undefined&&!list.includes(raw[k]))errors.push(k+' valor inválido');
 if(raw.chainLayers!==undefined&&(!Number.isInteger(raw.chainLayers)||raw.chainLayers<1||raw.chainLayers>3))errors.push('chainLayers: 1–3');
 if(raw.grooming!==undefined&&raw.grooming!==null){
  const g=raw.grooming;
  if(!g||typeof g!=='object'||Array.isArray(g))errors.push('grooming debe ser objeto');
  else{for(const k of Object.keys(g))if(k!=='length'&&!Object.hasOwn(GROOM_OPTIONS,k)||Object.hasOwn(GROOM_OPTIONS,k)&&!GROOM_OPTIONS[k].includes(g[k])||k==='length'&&(!Number.isFinite(g[k])||g[k]<.6||g[k]>1.6))errors.push('grooming: valor inválido '+k);}
 }
 if(raw.armTattoos!==undefined&&(!Array.isArray(raw.armTattoos)||raw.armTattoos.length>8||raw.armTattoos.some(t=>!t||!TATTOO_KINDS.includes(t.kind)||!['left','right'].includes(t.arm)||!['upper','forearm'].includes(t.region)||t.position!==undefined&&(!Number.isFinite(t.position)||t.position<.15||t.position>.85)||t.around!==undefined&&(!Number.isFinite(t.around)||Math.abs(t.around)>180)||t.size!==undefined&&(!Number.isFinite(t.size)||t.size<.4||t.size>1.7)||t.color!==undefined&&hex(t.color,null)===null)))errors.push('armTattoos: máximo 8 tatuajes con brazo, región y motivo válidos');
 if(raw.watch!==undefined&&typeof raw.watch!=='boolean')errors.push('watch debe ser booleano');
 if(raw.piercings!==undefined&&(!Array.isArray(raw.piercings)||raw.piercings.some(x=>!extras.includes(x))||new Set(raw.piercings).size!==raw.piercings.length))errors.push('piercings inválidos');
 if(raw.marks!==undefined&&(!Array.isArray(raw.marks)||raw.marks.length>10||raw.marks.some(m=>!m||!marks.includes(m.kind)||!Number.isFinite(m.x)||Math.abs(m.x)>55||!Number.isFinite(m.y)||m.y< -58||m.y>62||!Number.isFinite(m.size)||m.size<1||m.size>10||m.rotation!==undefined&&(!Number.isFinite(m.rotation)||Math.abs(m.rotation)>180)||m.color!==undefined&&hex(m.color,null)===null)))errors.push('marks: hasta 10 puntos de cara con coordenadas y tamaño válidos');
 return errors;
}
export function materialOfHeadVertex(p){return p.ear>=5?p.ear+1:p.ear===0?1:p.ear===3?4:p.ear===4?5:p.ear<0?2:3;}
export function customLookPalette(spec){const p=getCartoon9Look(spec);return [p.headwearColor,p.brimColor,p.frameColor,p.lensColor,p.metalColor];}
const TAU=Math.PI*2;
const sub=(a,b)=>a.map((n,i)=>n-b[i]),len=a=>Math.hypot(...a),unit=a=>{const n=len(a)||1;return a.map(x=>x/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// All geometry shares the head's projected z buffer. ear codes 5–9 are custom materials, not ears.
export function extendCartoon9Geometry({spec,m,fMin,fMax,frontAt,profileAt,vertices,triangles,legacy=false}){
 const look=getCartoon9Look(spec),style=spec.style??'short';let added=0;
 const addGrid=(rows,cols,fn,mat)=>{
  const st=vertices.length;for(let i=0;i<=rows;i++)for(let j=0;j<cols;j++){const p=fn(i/rows,j/cols*TAU);vertices.push({x:p[0],y:p[1],z:p[2],ear:mat,co:0,uvx:p[0],uvy:p[1],uvz:(p[2]??0)*.01});}
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=st+i*cols+j,b=st+i*cols+(j+1)%cols;triangles.push([a,b,b+cols],[a,b+cols,a+cols]);}added+=vertices.length-st;
 };
 const ell=(x,y,z,rx,ry,rz,mat,lat=10,lon=20)=>addGrid(lat,lon,(u,t)=>{const ph=(u-.5)*Math.PI;return [x+Math.sin(t)*Math.cos(ph)*rx,y+Math.sin(ph)*ry,z+Math.cos(t)*Math.cos(ph)*rz];},mat);
 const tube=(a,b,r,mat)=>{
  const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.88?[1,0,0]:[0,1,0])),v=cross(axis,u);
  addGrid(1,10,(s,t)=>a.map((x,i)=>x+(b[i]-x)*s+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t))),mat);
 };
 const superellipse=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);const ring=(cx,cy,cz,rx,ry,r,mat,shape=1)=>addGrid(36,8,(u,t)=>{const th=u*TAU;return [cx+(rx+r*Math.cos(t))*superellipse(Math.cos(th),shape),cy+(ry+r*Math.cos(t))*superellipse(Math.sin(th),shape),cz+r*Math.sin(t)];},mat);
 const zAt=(x,y)=>{const [lo,hi]=frontAt(y),[back,fore]=profileAt(y),rx=Math.max(1,(hi-lo)/2),k=Math.max(-.97,Math.min(.97,(x-(lo+hi)/2)/rx));return (back+fore)/2+(fore-back)/2*Math.sqrt(1-k*k);};
 const rx=m.rx,cy=fMin+43,rz=rx*.93,headwear=spec.headwear||'none';
 const shell=(topY,baseY,rad,mat)=>addGrid(12,36,(u,t)=>{const q=Math.sin(u*Math.PI/2);return [Math.sin(t)*rad*q,topY+(baseY-topY)*(1-Math.cos(u*Math.PI/2)),Math.cos(t)*rad*.93*q];},mat);
 const band=(y,height,r,mat)=>addGrid(1,40,(u,t)=>[Math.sin(t)*r,y+height*u,Math.cos(t)*r*.93],mat);
 if(!legacy){
  // Different silhouettes: high styled quiff, Afro, locs/braids and shoulder-length hair.
  if(['pompadour','spiky','flatTop','mohawk'].includes(style)||['quiff','spiky','afroCrown'].includes(spec.hairConfig?.front)){
   const vol=spec.hairConfig?.volume??1;
   if(style==='mohawk'&&look.hairForm==='frohawk'){
    const clump=(x,y,z,wx,hy,dz,seed)=>addGrid(13,32,(u,t)=>{const ph=(u-.5)*Math.PI,ct=Math.cos(ph),r=1+.035*Math.sin(9*t+seed)*Math.cos(11*ph+seed);return [x+Math.sin(t)*ct*wx*r,y+Math.sin(ph)*hy*r,z+Math.cos(t)*ct*dz*r];},3);
    clump(0,fMin+12,rx*.18,rx*.77,23*vol,rx*.80,0);clump(0,fMin+19,-rx*.35,rx*.66,22*vol,rx*.65,2);clump(0,fMin+37,-rx*.77,rx*.53,25*vol,rx*.36,4);clump(0,fMin+59,-rx*.80,rx*.34,18*vol,rx*.26,5);
   }else if(style==='mohawk')ell(0,fMin+3,-4,rx*.22,23*vol,rx*.70,3);
   else if(style==='flatTop')ell(0,fMin+7,0,rx*.72,18*vol,rx*.76,3);
   else {addGrid(18,40,(u,t)=>{const ph=(u-.5)*Math.PI,xx=Math.sin(t)*Math.cos(ph)*rx*.91,yy=Math.sin(ph)*23*vol;return [xx,fMin+20+yy+xx*.095,11+Math.cos(t)*Math.cos(ph)*rz*.87-yy*.24];},3);}
  }
  if(['afro','afroPuff','tightCurls'].includes(style))ell(0,fMin+12,-4,rx*1.02,28,rz*1.12,3,14,28);
  if(['braids','boxBraids','cornrows','dreadlocks'].includes(style)){
   const thick=style==='dreadlocks'?5.8:3.7;
   for(const sign of [-1,1])for(let k=0;k<4;k++){
    const x=sign*(Math.max(rx,m.cheekHalf)+4+k*2.4),z=rz*(.50-k*.31);let prev=null;
    for(let q=0;q<6;q++){const pt=[x+sign*Math.sin(q*.65+k)*1.6,fMin+46+q*14,z-1.3*q];if(prev)tube(prev,pt,thick*.83,3);ell(...pt,thick,9,thick,3,6,10);prev=pt;}
   }
  }
  if(['long','longStraight','longCurly','wavy','bob','mullet'].includes(style)){
   const long=style==='bob'?34:61;for(const sign of [-1,1])ell(sign*rx*.63,fMin+55+long*.34,-rz*.40,rx*.34,long,rz*.62,3,12,24);
   if(style==='mullet')ell(0,fMin+91,-rz*.83,rx*.70,40,19,3);
  }
 }
 // Headwear uses geometries and optical occlusion, no screen-space hat layers.
 if(headwear==='cap'){shell(fMin-8,cy,rx*1.06,5);band(cy-4,7,rx*1.065,5);if(look.capStyle==='backward')ell(0,cy+2,rz*.99,rx*.27,2.5,2.4,6,6,20);const a=look.capStyle==='backward'?Math.PI:look.capStyle==='side'?Math.PI/2:0;ell(Math.sin(a)*rx*.76,cy+3,Math.cos(a)*rz*.92,look.capStyle==='side'?rx*.55:rx*.86,3.7,look.capStyle==='side'?rz*.89:rz*.68,6,8,28);}
 if(headwear==='beanie'||headwear==='beret'){shell(fMin-12,cy+4,rx*1.08,5);band(cy-7,12,rx*1.09,6);}
 if(headwear==='hat'){shell(fMin-18,cy-8,rx*.91,5);ell(0,cy-4,0,rx*1.42,3.7,rz*1.44,6);}
 if(['headband','bandana'].includes(headwear)){band(cy-17,15,rx*1.03,5);if(headwear==='bandana')ell(0,cy+7,-rz*1.0,14,17,8,6);}
 if(headwear==='headset'){for(const side of [-1,1])ell(side*rx*1.04,14,-5,7.5,17,14,5);for(let i=0;i<12;i++){const a=i*Math.PI/12,b=(i+1)*Math.PI/12;tube([Math.cos(a)*rx*1.06,12-Math.sin(a)*Math.abs(fMin-10),-5],[Math.cos(b)*rx*1.06,12-Math.sin(b)*Math.abs(fMin-10),-5],3,6);} }
 if(['helmet','tacticalHelmet'].includes(headwear)){shell(fMin-9,cy+11,rx*1.12,5);band(cy+7,8,rx*1.12,6);if(headwear==='tacticalHelmet')for(const s of [-1,1])ell(s*rx,10,0,9,18,18,5);}
 if(['crown','tiara'].includes(headwear)){band(cy-10,12,rx*1.06,9);for(let i=0;i<5;i++){const th=i*TAU/5;ell(Math.sin(th)*rx*.93,cy-18,Math.cos(th)*rz*.93,7,15,6,9);}}
 if(headwear==='horns')for(const s of [-1,1]){tube([s*rx*.65,fMin+18,0],[s*rx*.84,fMin-18,-6],7,6);ell(s*rx*.84,fMin-19,-6,6,9,6,6);}
 if(headwear==='ears')for(const s of [-1,1])ell(s*rx*.68,fMin-1,-5,18,25,10,5);
 if(headwear==='bow'){ell(-16,fMin+9,rz*.55,19,10,7,5);ell(16,fMin+9,rz*.55,19,10,7,5);ell(0,fMin+9,rz*.65,7,8,7,6);}
 if(headwear==='propeller'){shell(fMin-6,cy,rx*1.04,5);tube([0,fMin-5,0],[0,fMin-21,0],3,9);ell(0,fMin-22,0,rx*.59,3,10,6);}
 if(look.beardForm==='chinTuft'&&spec.facialHair==='goatee'){
  const y=fMax-11,z=zAt(0,y);addGrid(13,32,(u,t)=>{const ph=(u-.5)*Math.PI,ct=Math.cos(ph),r=1+.055*Math.sin(13*t)*Math.cos(10*ph);return [Math.sin(t)*ct*19*r,y+5+Math.sin(ph)*10*r,z-3+Math.cos(t)*ct*8*r];},3);
 }
 const eyewear=spec.eyewear||'none',esp=spec.face?.eyeSpacing??1;
 if(eyewear!=='none'){
  const shaded=['sunglasses','visor','goggles'].includes(eyewear),narrow=look.lensShape==='narrow',round=eyewear==='round'||look.lensShape==='round',w=round?15.5:narrow?17:19,h=narrow?9:round?15.5:13,y=narrow?17:13,x0=26*esp;
  for(const side of [-1,1]){
   const x=side*x0,z=zAt(x,y)+3.5;const shape=round?1:narrow?.48:look.lensShape==='square'?.25:.62;ring(x,y,z,w,h,narrow?1.45:2,7,shape);
   if(shaded)addGrid(7,36,(u,t)=>[x+(w-.6)*u*superellipse(Math.cos(t),shape),y+(h-.6)*u*superellipse(Math.sin(t),shape),z-.6+.6*(1-u*u)],8);
   tube([x+side*w,y,z],[side*rx*1.04,14,-9],1.7,7);
  }
  tube([-x0+w,y-2,zAt(-x0+w,y)+2.5],[x0-w,y-2,zAt(x0-w,y)+2.5],1.8,7);
 }
 for(const side of [-1,1]){
  if(look.earSide!=='both'&&look.earSide!==(side<0?'left':'right'))continue;
  if(look.piercings.includes('earStud'))ell(side*(m.cheekHalf+8),27,-5,4,4,4,9);
  if(look.piercings.includes('earHoop'))ring(side*(m.cheekHalf+6),34,-5,6,7,1.4,9);
 }
 if(look.piercings.includes('noseStud'))ell(-7,27,zAt(-7,27)+3,2.1,2.1,2.1,9);
 if(look.piercings.includes('noseRing'))ring(-7,27,zAt(-7,27)+4,3.5,3.5,1.1,9);
 return {added,headwear,eyewear};
}
// Markings and grooming are authored in local front UV space.
export function drawCustomFaceDetails(c,spec,face,skin,hair,legacy=false){
 if(legacy&&!spec.cartoon9Look)return;
 const look=getCartoon9Look(spec),fh=spec.facialHair??'none';c.save();c.lineCap='round';c.lineJoin='round';c.fillStyle=hair;c.strokeStyle=hair;
 const shape=(d)=>{const p=new Path2D(d);c.fill(p);};
 const tuft=look.beardForm==='chinTuft'&&fh==='goatee';
 if(tuft){c.globalAlpha=.18;shape('M-13 36 Q-6 33 0 36 Q6 33 13 36 L12 38 Q5 36 0 37 Q-5 36 -12 38 Z');c.globalAlpha=1;shape('M-3 51 Q0 53 3 51 L1 57 Q-3 56 -3 51 Z');}
 else if(['mustache','handlebar','goatee','vanDyke','beard','fullBeard'].includes(fh)){shape('M-17 35 Q-10 30 0 34 Q10 30 17 35 L15 40 Q6 35 0 38 Q-7 35 -15 40 Z');}
 if(!tuft&&['goatee','vanDyke','soulPatch','beard'].includes(fh)){
  if(fh!=='soulPatch')shape('M-16 51 Q-15 65 0 68 Q15 65 16 51 L12 51 Q11 59 0 61 Q-11 59 -12 51 Z');
  shape('M-4 49 Q0 52 4 49 L2 55 H-2 Z');
 }
 if(face.eyeBags>.05){c.globalAlpha=Math.min(.4,face.eyeBags*.4);c.strokeStyle='#5f3d46';c.lineWidth=1.8;for(const s of [-1,1]){c.beginPath();c.moveTo(s*15,25);c.quadraticCurveTo(s*26,30,s*38,25);c.stroke();}c.globalAlpha=1;}
 if(spec.freckles){c.globalAlpha=.48;c.fillStyle='#7d4c3e';for(const s of [-1,1])for(let i=0;i<5;i++){c.beginPath();c.arc(s*(18+i*4),26+(i%2)*2,1.1,0,TAU);c.fill();}c.globalAlpha=1;}
 for(const m of look.marks){c.save();c.translate(m.x,m.y);c.rotate(m.rotation*Math.PI/180);c.fillStyle=m.color;c.strokeStyle=m.color;c.lineWidth=Math.max(.8,m.size*.34);let z=m.size;
  if(m.kind==='dot'){c.beginPath();c.arc(0,0,z*.5,0,TAU);c.fill();}
  if(m.kind==='tear')shape('M0 '+(-z)+' Q'+z+' '+(z*.2)+' '+(z*.4)+' '+(z*.7)+' Q0 '+z+' '+(-z*.4)+' '+(z*.7)+' Q'+(-z)+' '+(z*.2)+' 0 '+(-z)+' Z');
  if(m.kind==='diamond')shape('M0 '+(-z)+' L'+(z*.65)+' 0 L0 '+z+' L'+(-z*.65)+' 0 Z');
  if(['star','cross','heart','bolt','wave','rose'].includes(m.kind)){
   for(const pts of tattooPaths(m.kind)){c.beginPath();for(let i=0;i<pts.length;i++){const [x,y]=pts[i];if(i)c.lineTo(x*z,y*z);else c.moveTo(x*z,y*z);}c.stroke();}
  }
  if(m.kind==='bar'||m.kind==='scar'){c.beginPath();c.moveTo(-z,0);c.lineTo(z,0);c.stroke();if(m.kind==='scar'){c.beginPath();c.moveTo(-z*.3,-z*.5);c.lineTo(-z*.3,z*.5);c.stroke();}}
  c.restore();
 }
 c.restore();
}

export function tattooPaths(kind){
 const circle=(cx,cy,r,n=16)=>Array.from({length:n+1},(_,i)=>[cx+Math.cos(i/n*TAU)*r,cy+Math.sin(i/n*TAU)*r]);
 switch(kind){
 case 'cross':return [[[-.8,0],[.8,0]],[[0,-1],[0,1]]];
 case 'star':return [Array.from({length:11},(_,i)=>{const a=i*Math.PI/5-Math.PI/2,r=i%2?.42:1;return [Math.cos(a)*r,Math.sin(a)*r]})];
 case 'heart':return [[[0,.95],[-.85,.05],[-.92,-.45],[-.53,-.83],[0,-.42],[.53,-.83],[.92,-.45],[.85,.05],[0,.95]]];
 case 'bolt':return [[[.32,-1],[-.7,.12],[-.06,.12],[-.32,1],[.68,-.20],[.03,-.20],[.32,-1]]];
 case 'wave':return [Array.from({length:25},(_,i)=>[-1+i/12,.65*Math.sin(i*Math.PI/6)])];
 case 'rose':return [circle(0,-.35,.52),circle(0,-.35,.28),[[0,.18],[0,1]],[[0,.72],[-.55,.36],[-.66,.70],[0,.72]],[[0,.56],[.50,.24],[.64,.52],[0,.56]]];
 case 'bands':return [[[-1,-.4],[1,-.4]],[[-1,.32],[1,.32]]];
 default:return [[[0,-1],[.8,0],[0,1],[-.8,0],[0,-1]]];
 }
}
