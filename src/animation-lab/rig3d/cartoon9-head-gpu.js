import {materialOfHeadVertex,customLookPalette} from './cartoon9-look.js';
let gpuHead=null;
function gpuRasterHead(pts,tris,w,h,x0,y0,S,id,zbuf,ux,uy,uz,co){
  const glState=gpuHead??=makeHeadGPU();
  if(!glState)return false;
  const {gl,canvas,program,vao,buffer,fbo,tex,depth}=glState;
  if(gl.isContextLost())return false;
  const n=w*h;
  if(glState.w!==w||glState.h!==h){canvas.width=w;canvas.height=h;glState.w=w;glState.h=h;glState.aData=new Float32Array(n*4);glState.bData=new Float32Array(n*4);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    for(let i=0;i<2;i++){gl.bindTexture(gl.TEXTURE_2D,tex[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,null);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,tex[i],0);}
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return false;
  }
  let lo=Infinity,hi=-Infinity;for(const p of pts){lo=Math.min(lo,p.z);hi=Math.max(hi,p.z)} const range=Math.max(1,hi-lo)+.1;
  if(!glState.vertices||glState.vertices.length!==tris.length*3*9)glState.vertices=new Float32Array(tris.length*3*9);
  let j=0;for(const tri of tris){const a=pts[tri[0]],material=materialOfHeadVertex(a);
    for(const i of tri){const p=pts[i];const v=glState.vertices;v[j++]=(p.x-x0)*S*2/w-1;v[j++]=(p.y-y0)*S*2/h-1;v[j++]=.999-1.998*(p.z-lo)/range;v[j++]=p.z;v[j++]=p.uvx;v[j++]=p.uvy;v[j++]=p.uvz;v[j++]=p.co;v[j++]=material;}}
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,w,h);gl.clearBufferfv(gl.COLOR,0,new Float32Array(4));gl.clearBufferfv(gl.COLOR,1,new Float32Array(4));gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,glState.vertices,gl.STREAM_DRAW);gl.drawArrays(gl.TRIANGLES,0,tris.length*3);
  gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,glState.aData);
  gl.readBuffer(gl.COLOR_ATTACHMENT1);gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,glState.bData);
  if(gl.getError()!==gl.NO_ERROR)return false;
  for(let k=0;k<n;k++){const i=k*4,b=glState.bData,a=glState.aData,mat=b[i+1];id[k]=mat;if(mat){zbuf[k]=a[i];ux[k]=a[i+1];uy[k]=a[i+2];uz[k]=a[i+3];co[k]=b[i];}else zbuf[k]=-Infinity;}
  return true;
}
function makeHeadGPU(){
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:false});if(!gl||!gl.getExtension('EXT_color_buffer_float'))return null;
  const create=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
  const vs=create(gl.VERTEX_SHADER,`#version 300 es
  precision highp float;
  layout(location=0) in vec3 pos;
  layout(location=1) in vec4 attr;
  layout(location=2) in vec2 info;
  out vec4 interpolated; out float c; flat out float material;
  void main(){gl_Position=vec4(pos,1.);interpolated=attr;c=info.x;material=info.y;}`);
  const fs=create(gl.FRAGMENT_SHADER,`#version 300 es
  precision highp float;in vec4 interpolated;in float c;flat in float material;
  layout(location=0) out vec4 a;layout(location=1) out vec4 b;
  void main(){a=interpolated;b=vec4(c,material,0.,1.);}`);
  const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const vao=gl.createVertexArray(),buffer=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [i,size,offset] of [[0,3,0],[1,4,12],[2,2,28]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,36,offset)}
  const fbo=gl.createFramebuffer(),tex=[gl.createTexture(),gl.createTexture()],depth=gl.createRenderbuffer();
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.disable(gl.DITHER);
  return{gl,canvas,program,vao,buffer,fbo,tex,depth,w:0,h:0};
}

function gpuShadeHead(w,h,S,x0,y0,mesh,m,style,spec,ciwa,sk,ha,ink,texture,data){
 const g=gpuHead,gl=g?.gl;if(!gl||gl.isContextLost())return false;
 let s=g.shade;
 if(!s){
  const create=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh};
  const v=create(gl.VERTEX_SHADER,`#version 300 es
  void main(){vec2 p=vec2((gl_VertexID==1)?3.:-1.,(gl_VertexID==2)?3.:-1.);gl_Position=vec4(p,0.,1.);}`);
  const f=create(gl.FRAGMENT_SHADER,`#version 300 es
  precision highp float;precision highp int;
  uniform sampler2D geoA;uniform sampler2D geoB;uniform sampler2D faceTex;
  uniform ivec2 size;uniform float S,x0,y0,fMin,fMax,cheekHalf;uniform vec3 skin,hair,ink,hatColor,brimColor,frameColor,lensColor,metalColor;uniform int isCiwa,curls,bun,fade,bald,facial,groom,fadeCode,lineCode;uniform float headRadius;
  out vec4 color;float sm(float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}
  const float pi=3.141592653589793;
  void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);vec4 A=texelFetch(geoA,p,0),B=texelFetch(geoB,p,0);
  int mat=int(B.y+.5);float r2max=(1.5*S)*(1.5*S);bool edge=false,earBorder=false;
  for(int dy=-3;dy<=3;dy++)for(int dx=-3;dx<=3;dx++){
   float r2=float(dx*dx+dy*dy);if(r2>r2max)continue;ivec2 q=p+ivec2(dx,dy);if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,size)))continue;
   int o=int(texelFetch(geoB,q,0).y+.5);
   if((o!=0)!=(mat!=0))edge=true;else if(mat!=0&&o!=0&&o!=mat&&r2<=max(1.,3.*(S/2.)*(S/2.))&&abs(texelFetch(geoA,q,0).x-A.x)>1.5)earBorder=true;
  }
  if(edge||earBorder){color=vec4(ink/255.,1.);return;}
  if(mat==0){color=vec4(0.);return;}
  vec3 rgb=skin;float alpha=255.;
  if(mat==1){
   float x=A.y,y=A.z,l=acos(clamp(B.x,-1.,1.)),yy=clamp((2.*(y-fMin)/(fMax-fMin)-1.),-1.,1.),phi=-asin(yy);
   float hairA=0.;
   if(isCiwa==1&&groom==0){
    float rear=sm((l-1.55)/1.12),temple=sm((l-1.18)/.39),upper=mix(.29,.64,rear)+.025*cos(l*2.),lower=mix(-.17,-1.04,rear),sideHair=temple*sm((upper-phi+.025)/.10)*sm((phi-lower+.035)/.17);
    float hairline=mix(.64,.27,sm((l-.65)/1.05))+.075*exp(-(((l-.66)/.35)*((l-.66)/.35)));
    float top=sm((phi-hairline+.025)/.11),cover=1.-(1.-sideHair)*(1.-top),centerPhi=1.;
    float angle=acos(clamp(sin(phi)*sin(centerPhi)+cos(phi)*cos(centerPhi)*cos(l-pi),-1.,1.));
    float grad=1.-.94*exp(-pow(angle/.43,2.)),micro=.026*sin(x*4.1+y*2.6)*cos(x*3.7-y*4.3);
    hairA=clamp(cover*grad+(cover>.03?micro*(1.-grad):0.),0.,1.);
   }else{
    float hairline=(curls==1?.52:bun==1?.43:.64)-(fade==1?.08:0.);
    float frontLine=hairline+.045*cos(l*2.)+.025*sin(l*10.)*float(curls);
    float fullTop=sm((phi-mix(frontLine,.04,sm((l-.55)/1.15))+.015)/.038);
    float nape=mix(.02,-.64,sm((l-1.35)/.90)),scalp=sm((l-1.17)/.25)*sm((phi-nape)/.07);
    float taper=fade==1?mix(.12,.99,sm((phi-nape)/.57)):1.;
    hairA=bald==1?0.:clamp(1.-(1.-fullTop)*(1.-scalp*taper),0.,1.);
    if(groom==1&&bald==0){
     float temple=sm((l-.48)/.36),rear=sm((l-1.30)/1.15),line=hairline;
     if(lineCode==1)line=mix(.52,.40,temple);
     if(lineCode==2)line=mix(.48,.73,temple);
     if(lineCode==3)line=hairline+.19*temple*(1.-rear);
     if(lineCode==2&&abs(x)/max(headRadius,1.)<.46)line=.48;
     float top=sm((phi-mix(line,.08,sm((l-.75)/1.1))+.012)/.035);
     float nape2=mix(.03,-.65,rear),side2=sm((l-1.03)/.29)*sm((phi-nape2)/.07);
     float width=fadeCode==1?.36:fadeCode==2?.57:fadeCode==3?.86:1.05;
     float grad=fadeCode==0?1.:mix(fadeCode==4?.035:.10,1.,sm((phi-nape2)/width));
     hairA=clamp(1.-(1.-top)*(1.-side2*grad),0.,1.);
    }
   }
   float light=clamp(1.025-.035*((float(p.x)-float(size.x)*.5)/(float(size.x)*.5))-.048*max(0.,yy),.91,1.10),grain=.016*sin(l*67.+phi*43.)*sin(l*43.-phi*51.);
   rgb=mix(rgb,hair,hairA)*(light+grain*hairA);
   if(isCiwa==0&&facial!=0){
    float nx=abs(x)/max(10.,cheekHalf),frontBeard=sm((B.x-.01)/.10),cheekLine=mix(43.,23.,sm((nx-.25)/.68)),chinLine=mix(53.,32.,sm((nx-.55)/.41));
    float beard=facial==1?sm((y-cheekLine)/2.8)*frontBeard:facial==2?sm((y-chinLine)/2.8)*frontBeard:facial==3?sm((y-42.)/3.)*.40*frontBeard:0.;
    if(facial==1&&abs(x)<19.&&y>35.&&y<47.)beard*=1.-sm((19.-abs(x))/4.)*.82;
    rgb=mix(rgb,hair*(.98+.025*sin(x*4.+y*5.)),clamp(beard,0.,.96));
   }
   if(B.x>.02){ivec2 t=clamp(ivec2(floor(vec2((x-x0)*S,(y-y0)*S))),ivec2(0),size-1);
    vec4 tex=texelFetch(faceTex,t,0);if(tex.a>.01){rgb=mix(rgb,tex.rgb*255.,tex.a);alpha=253.;}}
  }else if(mat==4){rgb=hair*(.99+.045*cos(A.y*15.+A.z*13.)+(groom==1?.16*clamp(A.w,-.4,1.):0.));}
  else if(mat==5){rgb=vec3(212.,161.,65.)*(1.+.13*A.w);}
  else if(mat>=6&&mat<=10){vec3 v=mat==6?hatColor:mat==7?brimColor:mat==8?frameColor:mat==9?lensColor:metalColor;rgb=v*clamp(.96+.10*A.w,.83,1.12);}
  else{alpha=254.;float x=A.y,y=A.z,z=A.w,outer=abs(x),depress=exp(-((z+.12)*(z+.12)*9.+(y-.10)*(y-.10)*6.)),f=clamp(1.-.20*depress-.06*max(0.,y),.68,1.04);rgb*=f;
   float folds=abs(sqrt((z+.08)*(z+.08)*1.4+(y-.05)*(y-.05))-.47);if(folds<.045&&outer>.32&&!(z>.08&&y>.06))rgb=mix(rgb,ink,.44);}
  color=vec4(floor(clamp(rgb,0.,255.)+.5)/255.,alpha/255.);
  }`);
  const prog=gl.createProgram();gl.attachShader(prog,v);gl.attachShader(prog,f);gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  s=g.shade={prog,fbo:gl.createFramebuffer(),color:gl.createTexture(),face:gl.createTexture(),vao:gl.createVertexArray(),w:0,h:0,loc:new Map()};
 }
 if(s.w!==w||s.h!==h){s.w=w;s.h=h;gl.bindTexture(gl.TEXTURE_2D,s.color);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,s.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,s.color,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0]);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return false;}
 gl.bindFramebuffer(gl.FRAMEBUFFER,s.fbo);gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.useProgram(s.prog);gl.bindVertexArray(s.vao);
 const u=(name)=>{if(!s.loc.has(name))s.loc.set(name,gl.getUniformLocation(s.prog,name));return s.loc.get(name);};
 for(const [i,t,n] of [[0,g.tex[0],'geoA'],[1,g.tex[1],'geoB'],[2,s.face,'faceTex']]){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);if(i===2)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(texture.buffer,texture.byteOffset,texture.byteLength));gl.uniform1i(u(n),i);}
 const palette=customLookPalette(spec).map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));for(const [i,k] of ['hatColor','brimColor','frameColor','lensColor','metalColor'].entries())gl.uniform3f(u(k),...palette[i]);
 gl.uniform2i(u('size'),w,h);for(const [k,v] of Object.entries({S,x0,y0,fMin:mesh.fMin,fMax:mesh.fMax,cheekHalf:m.cheekHalf||10,headRadius:m.rx||55}))gl.uniform1f(u(k),v);
 for(const [k,v] of Object.entries({isCiwa:+ciwa,groom:+!!style.grooming,fadeCode:style.grooming?.fadeCode??0,lineCode:style.grooming?.lineCode??0,curls:+style.curls,bun:+(style.bun||style.pony),fade:+style.fade,bald:+style.bald,facial:spec.facialHair==='fullBeard'?1:spec.facialHair==='chinCurtain'?2:spec.facialHair==='stubble'?3:0}))gl.uniform1i(u(k),v);
 gl.uniform3fv(u('skin'),sk);gl.uniform3fv(u('hair'),ha);gl.uniform3fv(u('ink'),ink);
 gl.drawArrays(gl.TRIANGLES,0,3);gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(data.buffer,data.byteOffset,data.byteLength));gl.enable(gl.DEPTH_TEST);return gl.getError()===gl.NO_ERROR;
}

let unavailable=false;
export function tryGPUHeadRaster(...args){
 if(unavailable)return false;
 try{const ok=gpuRasterHead(...args);if(!ok)unavailable=true;return ok;}catch{unavailable=true;return false;}
}
export function tryGPUHeadShade(...args){
 if(unavailable)return false;
 try{const ok=gpuShadeHead(...args);if(!ok)unavailable=true;return ok;}catch{unavailable=true;return false;}
}
