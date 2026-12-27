import * as T from '../vendor/three.module.js';

// Local +X is forward. All distances include the street's -0.03 surface offset
// only at the vehicle root, so tire contact is independent of suspension.
export function createTraffic(group,matte){
 const rubber='#20232b',trim='#363940',silver='#b7bdba',glass='#365264';
 const box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,12,8);
 const cylinder=new T.CylinderGeometry(1,1,1,16);
 const lamp=new T.MeshBasicMaterial({color:'#fff1b4'}),tail=new T.MeshBasicMaterial({color:'#f13a2c'});
 const shadow=new T.MeshBasicMaterial({color:'#131820',transparent:true,opacity:.48,depthWrite:false});
 const moving=[];
 function node(parent){
  const g=new T.Group();parent.add(g);return g;
 }
 function mesh(parent,geo,color,x,y,z,w=1,h=1,d=1){
  const m=new T.Mesh(geo,typeof color==='string'?matte(color):color);
  m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
 }
 const block=(p,...args)=>mesh(p,box,...args);
 const oval=(p,...args)=>mesh(p,ball,...args);
 function rod(p,col,r,a,b){
  const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u);
  const m=mesh(p,cylinder,col,...u.lerp(v,.5).toArray(),r,dir.length(),r);
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return m;
 }
 function profile(p,col,points,width,z=0,bevel=.012){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  const geo=new T.ExtrudeGeometry(shape,{depth:width,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
  return mesh(p,geo,col,0,0,z-width/2);
 }
 function lettering(p,word,bg,fg,x,y,z,w,h,side){
  const cv=document.createElement('canvas');cv.width=512;cv.height=128;
  const c=cv.getContext('2d');c.fillStyle=bg;c.fillRect(0,0,512,128);
  c.textAlign='center';c.fillStyle=fg;c.font='900 96px Arial';c.fillText(word,256,99,485);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  mesh(p,new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map}),x,y,z).rotation.y=side===1?0:Math.PI;
 }
 function vehicle(name,z,speed,start,length,width){
  const root=node(group),body=node(root);
  root.name=name;root.position.set(start,-.03,z);root.rotation.y=Math.PI;
  mesh(root,new T.CircleGeometry(1,24),shadow,0,.009,0,length*.54,width*.63,1).rotation.x=-Math.PI/2;
  const v={root,body,speed,start,wheels:[]};moving.push(v);return v;
 }
 function wheel(v,x,z,bike=false){
  const r=bike?.31:.326, tube=bike?.055:.084;
  const hub=node(v.root);hub.position.set(x,r,z);v.wheels.push({hub,r});
  mesh(hub,new T.TorusGeometry(r-tube,tube,8,24),rubber,0,0,0,1,1,bike?1.2:1.48);
  mesh(hub,new T.TorusGeometry(r-2*tube+.012,.019,6,24),silver,0,0,0);
  mesh(hub,cylinder,bike?trim:'#666970',0,0,0,bike?.069:.17,bike?.12:.177,bike?.069:.17).rotation.x=Math.PI/2;
  for(let j=0;j<(bike?6:3);j++)block(hub,bike?silver:trim,0,0,0,bike?.012:.038,bike?.493:.28,bike?.013:.184).rotation.z=j*Math.PI/(bike?6:3);
  mesh(hub,cylinder,silver,0,0,0,.052,bike?.145:.19,.052).rotation.x=Math.PI/2;
 }
 function concho(route27){
  const v=vehicle('Concho · Corolla 98–00',2.34,5.6,route27?9.55:15.1,4.38,1.7);
  const p=v.body,paint=route27?'#a24d43':'#e4d8b3',primer=route27?'#673f43':'#81a29e';
  profile(p,paint,[[-2.14,.38],[-2.14,.84],[-1.98,.95],[-1.4,.97],[1.14,.96],[2.03,.85],[2.13,.73],[2.13,.36]],1.52,0,.056);
  profile(p,glass,[[-1.49,.96],[-.91,1.44],[-.61,1.49],[.54,1.48],[1.26,.95]],1.37,0,.025);
  profile(p,paint,[[-.99,1.44],[-.72,1.515],[.48,1.51],[.63,1.45]],1.45);
  block(p,primer,1.62,.926,0,.87,.046,1.51).rotation.z=-.12;
  for(const end of [-1,1]){
   block(p,trim,end*2.13,.46,0,.16,.21,1.62);
   block(p,'#f4dda1',end*2.218,.47,0,.018,.126,.42);
   for(const s of [-1,1]){
    block(p,end===1?lamp:tail,end*2.192,.715,s*.55,.05,.152,.41);
    block(p,'#e79138',end*2.181,.718,s*.765,.12,.14,.064);
   }
  }
  block(p,rubber,2.196,.722,0,.033,.17,.67);
  for(const y of [.69,.75])block(p,silver,2.218,y,0,.012,.016,.624);
  block(p,trim,-2.202,.704,0,.025,.21,.691);
  block(p,'#e8dabe',-2.224,.702,0,.018,.137,.383);
  block(p,silver,-2.225,.86,0,.018,.024,1.35);
  block(p,paint,0,1.599,0,.76,.19,.27);
  for(const s of [-1,1]){
   const z=s*.736;
   lettering(p,route27?'RUTA 27':'RUTA 12','#ffc53d','#172639',0,1.604,s*.138,.746,.185,s);
   profile(p,paint,[[-1.51,.96],[-.96,1.445],[-.70,1.45],[-1.14,.96]],.036,z);
   rod(p,paint,.038,[.555,1.46,z],[1.24,.96,z]);
   // Driver behind the tinted side glass.
   oval(p,'#263343',.232,1.074,s*.727,.17,.124,.011);
   oval(p,'#71544b',.282,1.252,s*.728,.105,.124,.012);
   oval(p,rubber,.265,1.331,s*.731,.114,.064,.014);
   block(p,trim,-.12,1.21,z,.081,.51,.045);
   rod(p,'#7798a3',.019,[.36,1.37,z],[.62,1.08,z]);
   block(p,trim,0,.96,s*.787,2.87,.047,.06);
   block(p,primer,-.65,.662,s*.822,1,.49,.014);
   for(const x of [-1.16,-.12,1.01])block(p,trim,x,.675,s*.838,.014,.535,.013);
   for(const x of [-.98,.06])block(p,trim,x,.87,s*.848,.158,.045,.026);
   block(p,trim,0,.565,s*.847,4.2,.049,.027);
   oval(p,trim,1,1.018,s*.877,.127,.073,.105);
   for(const x of [-1.33,1.27]){
    oval(p,rubber,x,.365,s*.827,.376,.352,.03);wheel(v,x,s*.849);
   }
   // Chipped paint, exposed primer and rust along the rocker and fender.
   for(const [x,y,w] of [[-.84,.47,.17],[-.61,.44,.11],[.8,.74,.118],[.92,.71,.045],[1.77,.51,.13],[-1.79,.8,.09]]){
    oval(p,'#a37855',x,y,s*.845,w,.042,.009);
    oval(p,'#704638',x+.012,y+.01,s*.852,w*.72,.024,.007);
   }
   block(p,'#ffbf38',.42,.748,s*.849,.42,.19,.01);
   lettering(p,route27?'27':'12','#ffbf38','#252936',.42,.748,s*.858,.29,.17,s);
  }
 }
 function moto(yamaha,start,z){
  const v=vehicle(yamaha?'Yamaha RX 115':'Bajaj Boxer',z,5.6,start,2,.67);
  const p=v.body,col=yamaha?'#2670cc':'#c3362a',shirt=yamaha?'#e9a33b':'#38a399',skin='#985b40';
  for(const x of [-.68,.68])wheel(v,x,0,true);
  rod(p,trim,.044,[-.68,.31,0],[.17,.35,0]);
  rod(p,trim,.049,[-.47,.75,0],[.42,.8,0]);
  rod(p,trim,.04,[.4,.8,0],[.13,.34,0]);
  oval(p,silver,.015,.49,0,.212,.166,.157);
  for(let j=0;j<4;j++)block(p,trim,.024,.51+j*.033,0,.25,.016,.33);
  block(p,rubber,-.425,.816,0,.84,.115,.344);
  oval(p,col,.155,.808,0,.31,.174,.208);
  profile(p,col,[[-.78,.75],[-.31,.558],[-.12,.747]],.26);
  if(!yamaha)block(p,silver,-.887,.82,0,.27,.042,.33);
  for(const s of [-1,1]){
   rod(p,silver,.027,[.68,.31,s*.096],[.397,1.024,s*.096]);
   rod(p,silver,.026,[-.66,.31,s*.097],[-.48,.763,s*.097]);
   rod(p,yamaha?rubber:silver,.05,[-.94,.395,s*.197],[.07,.301,s*.197]);
   lettering(p,yamaha?'RX 115':'BOXER',col,'#ffffff',.16,.826,s*.21,.381,.094,s);
   rod(p,trim,.018,[.4,1.02,0],[.33,1.066,s*.316]);
   rod(p,silver,.012,[.35,1.06,s*.28],[.43,1.24,s*.33]);
   oval(p,trim,.43,1.24,s*.33,.061,.041,.035);
  }
  mesh(p,new T.TorusGeometry(.355,.038,6,18,2.22),col,.68,.31,0,1,1,2.2).rotation.z=.51;
  block(p,tail,-.84,.749,0,.077,.072,.197);
  if(yamaha)block(p,lamp,.556,.986,0,.138,.152,.221);
  else oval(p,lamp,.546,.986,0,.113,.119,.12);
  // Seated rider, with a forward lean and hands at both grips.
  const jeans='#283651';
  rod(p,shirt,.185,[-.316,.982,0],[-.146,1.362,0]);
  oval(p,jeans,-.319,.923,0,.203,.117,.175);
  for(const s of [-1,1]){
   const knee=[.025,.701,s*.234],foot=[-.15,.407,s*.216],elbow=[.049,1.162,s*.293],hand=[.33,1.066,s*.316];
   rod(p,jeans,.098,[-.33,.941,s*.102],knee);oval(p,jeans,...knee,.098,.098,.098);
   rod(p,jeans,.073,knee,foot);oval(p,rubber,...foot,.154,.067,.074);
   rod(p,shirt,.082,[-.15,1.371,s*.133],elbow);rod(p,skin,.059,elbow,hand);
   oval(p,rubber,...hand,.071,.06,.062);
  }
  oval(p,skin,-.072,1.612,0,.155,.196,.162);
  oval(p,yamaha?'#e8e1cd':rubber,-.105,1.714,0,.213,.206,.205);
  oval(p,glass,.043,1.676,0,.112,.113,.195);
  block(p,col,-.059,1.779,0,.381,.034,.362);
 }
 concho(true);concho(false);moto(false,21.5,1.37);moto(true,25.55,2.69);
 const span=68;
 return t=>{
  for(const v of moving){
   const travel=t*v.speed;
   v.root.position.x=T.MathUtils.euclideanModulo(v.start-travel+span/2,span)-span/2;
   v.root.visible=true;

   v.body.position.y=.012*Math.sin(travel*2);
   for(const {hub,r} of v.wheels)hub.rotation.z=-travel/r;
  }
 };
}
