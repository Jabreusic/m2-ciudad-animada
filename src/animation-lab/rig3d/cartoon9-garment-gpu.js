// GPU depth rasterizer for Cartoon9 fabric. Shared context and buffers, CPU fallback.
// Geometry and all pose/contact calculations remain unchanged.
let state=null, unavailable=false;
function create(){
 const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
 if(!gl||!gl.getExtension('EXT_color_buffer_float'))return null;
 const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
 const program=gl.createProgram();
 gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 layout(location=0) in vec3 pos;
 layout(location=1) in vec2 info;
 out float depthValue;flat out float material;
 void main(){gl_Position=vec4(pos,1.);depthValue=info.x;material=info.y;}`));
 gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;in float depthValue;flat in float material;out vec4 pixel;
 void main(){pixel=vec4(depthValue,material,0.,1.);}`));
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 const vao=gl.createVertexArray(),buffer=gl.createBuffer(),fbo=gl.createFramebuffer(),tex=gl.createTexture(),depth=gl.createRenderbuffer();
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 for(const [i,size,offset] of [[0,3,0],[1,2,12]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,20,offset);}
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.disable(gl.DITHER);
 return {gl,program,vao,buffer,fbo,tex,depth,w:0,h:0,vertices:new Float32Array(0),pixels:new Float32Array(0),zero:new Float32Array(4)};
}
function raster(parts,w,h,x0,y0,S,upper,zbuf,ids){
 const g=state??=create();if(!g||g.gl.isContextLost())return false;
 const {gl,program,vao,buffer,fbo,tex,depth}=g;
 let lo=Infinity,hi=-Infinity,count=0;
 for(const p of parts){const offset=upper&&p.mat===3?.6:0;count+=p.tris.length;for(const v of p.points){lo=Math.min(lo,v.z+offset);hi=Math.max(hi,v.z+offset);}}
 if(!Number.isFinite(lo)||!Number.isFinite(hi)||!count)return false;
 const range=Math.max(1,hi-lo)+.1,n=count*15,pix=w*h*4;
 if(g.vertices.length<n)g.vertices=new Float32Array(n);
 if(g.pixels.length<pix)g.pixels=new Float32Array(pix);
 if(g.w<w||g.h<h){
  g.w=Math.max(g.w,w);g.h=Math.max(g.h,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,g.w,g.h,0,gl.RGBA,gl.FLOAT,null);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,g.w,g.h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return false;
 }
 let j=0;const data=g.vertices;
 for(const p of parts){const id=upper?p.mat*4+p.side:p.mat*2+(p.side-1),offset=upper&&p.mat===3?.6:0;
  for(const tri of p.tris)for(const i of tri){const v=p.points[i],z=v.z+offset;data[j++]=(v.x-x0)*S*2/w-1;data[j++]=(v.y-y0)*S*2/h-1;data[j++]=.999-1.998*(z-lo)/range;data[j++]=z;data[j++]=id;}
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,w,h);gl.clearBufferfv(gl.COLOR,0,g.zero);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,j),gl.STREAM_DRAW);gl.drawArrays(gl.TRIANGLES,0,count*3);
 gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,g.pixels.subarray(0,pix));if(gl.getError()!==gl.NO_ERROR)return false;
 for(let i=0,k=0;i<ids.length;i++,k+=4){const id=g.pixels[k+1];ids[i]=id;zbuf[i]=id?g.pixels[k]:-Infinity;}
 return true;
}
export function tryGPUGarmentRaster(...args){
 if(unavailable)return false;
 try{const ok=raster(...args);if(!ok)unavailable=true;return ok;}catch{unavailable=true;return false;}
}

function shadeGarment(w,h,S,ids,zbuf,blocked,colors,depths,near,upper,longSleeve,data,counters){
 const g=state??=create();if(!g||g.gl.isContextLost())return false;const {gl}=g;
 let s=g.shade;
 if(!s){
  const shader=(type,source)=>{const q=gl.createShader(type);gl.shaderSource(q,source);gl.compileShader(q);if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q));return q;};
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
  void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
  precision highp int;precision highp float;
  uniform sampler2D geo;uniform ivec2 size;uniform float scale;
  uniform vec3 color0,color1,ink,shoe,soleColor,midColor,cuffColor;uniform vec4 depths;
  uniform int nearSide,upper,longSleeve;
  out vec4 color;
  bool inside(ivec2 p){return all(greaterThanEqual(p,ivec2(0)))&&all(lessThan(p,size));}
  float sampleZ(ivec2 p,int id,float fallback){if(!inside(p))return fallback;vec4 v=texelFetch(geo,p,0);return int(v.y+.5)==id?v.x:fallback;}
  void main(){
   ivec2 p=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(geo,p,0);int id=int(a.y+.5);int mat=upper==1?id>>2:id>>1,side=upper==1?id%4:id%2+1;bool outer=false,inner=false;
   if(upper==1&&a.z>.5){color=vec4(0.);return;}
   float radius=1.5*scale,rad2=radius*radius;
   for(int dy=-3;dy<=3;dy++)for(int dx=-3;dx<=3;dx++){
    float r2=float(dx*dx+dy*dy);if(r2>rad2)continue;ivec2 q=p+ivec2(dx,dy);if(!inside(q))continue;
    vec4 b=texelFetch(geo,q,0);int other=int(b.y+.5),om=upper==1?other>>2:other>>1;
    if((id==0)!=(other==0)){if(upper==0||b.z<.5)outer=true;}
    else if(id!=0&&other!=0&&other!=id){
     if(upper==0&&r2<=scale*scale){if(mat!=om||abs(a.x-b.x)>3.5)inner=true;}
     if(upper==1&&r2<=max(1.,2.5*scale*scale/4.)){if((mat==2)!=(om==2)||(mat==2&&om==2&&abs(a.x-b.x)>3.5)||(mat==1&&om==1&&side!=other%4&&abs(a.x-b.x)>(longSleeve==1?1.3:3.5)))inner=true;}
    }
   }
   if(outer||inner){color=vec4(ink/255.,outer?250./255.:251./255.);return;}
   if(id==0){color=vec4(0.);return;}
   vec3 rgb;float weight;float xx=float(p.x)/float(size.x);
   if(upper==0){
    rgb=mat==1?color0:mat==2?color1:mat==3?soleColor:mat==4?midColor:mat==5?shoe:cuffColor;
    float delta=abs(depths.y-depths.z);float f=side==nearSide?1.:1.-min(.15,delta*.004);weight=f*(1.025-.075*xx);
   }else{
    rgb=mat==2?color1:color0;float rel=mat==2?max(0.,depths.x-depths[side]):0.;float f=mat==3?.86:1.-min(.16,rel*.0033);
    float dzx=(sampleZ(p+ivec2(5,0),id,a.x)-sampleZ(p-ivec2(5,0),id,a.x))/5.;
    float dzy=(sampleZ(p+ivec2(0,5),id,a.x)-sampleZ(p-ivec2(0,5),id,a.x))/5.;
    float relief=clamp(-dzx*.55-dzy*.28,-1.,1.);weight=f*(1.025-.065*xx+relief*(mat==2?.035:.055));
   }
   color=vec4(floor(clamp(rgb*weight,0.,255.)+.5)/255.,mat==2?252./255.:253./255.);
  }`));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  s=g.shade={program,vao:gl.createVertexArray(),fbo:gl.createFramebuffer(),out:gl.createTexture(),geo:gl.createTexture(),w:0,h:0,values:new Float32Array(0),loc:new Map()};
 }
 const n=w*h;
 gl.activeTexture(gl.TEXTURE0);
 if(!upper){gl.bindTexture(gl.TEXTURE_2D,g.tex);}else{
  if(s.values.length<n*4)s.values=new Float32Array(n*4);
  for(let i=0,j=0;i<n;i++,j+=4){s.values[j]=ids[i]?zbuf[i]:0;s.values[j+1]=ids[i];s.values[j+2]=blocked?.[i]||0;s.values[j+3]=0;}
  gl.bindTexture(gl.TEXTURE_2D,s.geo);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,s.values.subarray(0,n*4));
 }
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 if(s.w<w||s.h<h){s.w=Math.max(s.w,w);s.h=Math.max(s.h,h);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,s.out);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,s.w,s.h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,s.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,s.out,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return false;}
 gl.bindFramebuffer(gl.FRAMEBUFFER,s.fbo);gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.useProgram(s.program);gl.bindVertexArray(s.vao);
 const u=k=>{if(!s.loc.has(k))s.loc.set(k,gl.getUniformLocation(s.program,k));return s.loc.get(k);};
 gl.uniform1i(u('geo'),0);gl.uniform2i(u('size'),w,h);gl.uniform1f(u('scale'),S);gl.uniform1i(u('upper'),+upper);gl.uniform1i(u('longSleeve'),+longSleeve);gl.uniform1i(u('nearSide'),near||0);
 for(const [k,v] of Object.entries({soleColor:[250,246,230],midColor:[236,233,218],cuffColor:[229,222,206],...colors}))gl.uniform3fv(u(k),v);gl.uniform4fv(u('depths'),[depths[0]||0,depths[1]||0,depths[2]||0,depths[3]||0]);
 gl.drawArrays(gl.TRIANGLES,0,3);gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(data.buffer,data.byteOffset,data.byteLength));gl.enable(gl.DEPTH_TEST);
 if(gl.getError()!==gl.NO_ERROR)return false;
 for(let k=3;k<data.length;k+=4){const v=data[k];if(!v)continue;counters[v]=(counters[v]||0)+1;data[k]=255;}
 return true;
}
let shadeUnavailable=false;
export function tryGPUGarmentShade(...args){
 if(shadeUnavailable||unavailable)return false;
 try{const ok=shadeGarment(...args);if(!ok)shadeUnavailable=true;return ok;}catch{shadeUnavailable=true;return false;}
}
