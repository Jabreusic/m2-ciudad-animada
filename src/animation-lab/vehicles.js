import {mountHand,calibratedHead} from './rig3d/motion-bindings.js';
import * as T from '../../vendor/three.module.js';
import {createVehicleMesh} from '../vehicles.js';
import {evaluatePerformanceActor, renderPerformanceCharacter} from '../performance-engine/index.js';
import {mounts,solveMount} from './spatial.js';
import {model} from '../characters.js';
import {fabric} from './skin.js';
import {drawV3Head} from './head-v3.js';

const V=T.Vector3, ink=0x201d31;
function solid(parent,geometry,color,position,flat=false){
  const mat=flat?new T.MeshBasicMaterial({color}):new T.MeshLambertMaterial({color});
  const m=new T.Mesh(geometry,mat);
  parent.add(m);
  m.position.copy(position);
  return m;
}
function box(parent,size,p,color,rot){
  const m=solid(parent,new T.BoxGeometry(...size),color,new V(...p));
  if(rot)m.rotation.set(...rot);
  return m;
}
function pillar(parent,a,b,r,color){
  const va=new V(...a),vb=new V(...b),d=vb.clone().sub(va),len=d.length();
  const m=solid(parent,new T.CylinderGeometry(r,r,len,8),color,va.clone().add(vb).multiplyScalar(.5));
  m.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize());
  return m;
}
function dispose(group){
  group.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});
  group.clear();
}

// Curved tapered cartoon skin with flat palette matching the 2D torso and crisp ink outline.
function skin(group,points,radii,color,wire,outlineWidth=.011){
  const curve=new T.CatmullRomCurve3(points);
  const geo=new T.TubeGeometry(curve,16,1,12,false);
  const {position,normal}=geo.attributes;
  for(let i=0;i<position.count;i++){
    const u=Math.floor(i/13)/16, v=u*(radii.length-1), j=Math.min(Math.floor(v),radii.length-2);
    const p=curve.getPointAt(u).addScaledVector(new V().fromBufferAttribute(normal,i),T.MathUtils.lerp(radii[j],radii[j+1],v-j));
    position.setXYZ(i,p.x,p.y,p.z);
  }
  const body=solid(group,geo,color,new V(),true);
  body.material.wireframe=wire;
  const outline=geo.clone(), attr=outline.attributes.position;
  for(let i=0;i<position.count;i++){
    const p=new V().fromBufferAttribute(position,i).addScaledVector(new V().fromBufferAttribute(normal,i),outlineWidth);
    attr.setXYZ(i,p.x,p.y,p.z);
  }
  const edge=solid(group,outline,ink,new V(),true);
  edge.material.side=T.BackSide;
  edge.visible=!wire;
}
function outlinedBall(group,pos,rx,ry,rz,color,wire){
  const geo=new T.SphereGeometry(1,12,10);
  geo.scale(rx,ry,rz);
  const m=solid(group,geo,color,pos,true);
  m.material.wireframe=wire;
  if(!wire){
    const oGeo=new T.SphereGeometry(1,12,10);
    oGeo.scale(rx+.011,ry+.011,rz+.011);
    const e=solid(group,oGeo,ink,pos,true);
    e.material.side=T.BackSide;
  }
  return m;
}
function dress(group,limb,spec,k,wire){
  const {kind,base:a,joint:b,end:c,s}=limb;
  const arm=kind==='arm', r=(arm?.066:.096)*k;
  const interpolate=(p,q,u)=>p.clone().lerp(q,u);
  const path=[a,interpolate(a,b,.74),b,interpolate(b,c,.25),c];
  skin(group,path,[r*1.08,r,r*.90,r*.94,r*.70],arm?spec.skin:spec.pants,wire);
  if(arm){
    // Seamless short sleeve + shoulder cap matching torso shirt color
    skin(group,[interpolate(a,b,-.08),a,interpolate(a,b,.46)],[.025*k,r*1.28,r*1.20],spec.color,wire);
    outlinedBall(group,a.clone().add(new V(-s*.02*k,0,0)),r*1.12,r*1.08,r*1.08,spec.color,wire);
    if(limb.fingers){
      const v=limb.scale;
      const palm=solid(group,new T.SphereGeometry(1,14,10),spec.skin,limb.palm,true);
      palm.scale.set(11*v,12*v,4.6*v);palm.quaternion.copy(limb.rot);
      for(const f of limb.fingers)skin(group,f.path,f.r,spec.skin,wire,.7*v);
      return;
    }
    // Clean sculpted cartoon grip hand wrapping the bar/wheel (zero spiky claw tubes!)
    const gripCenter=c.clone().add(new V(0,.008*k,.015*k));
    outlinedBall(group,gripCenter,.058*k,.054*k,.064*k,spec.skin,wire);
    // Curled fingers front knuckle ridge + tucked inner thumb
    outlinedBall(group,gripCenter.clone().add(new V(0,.028*k,.035*k)),.052*k,.032*k,.034*k,spec.skin,wire);
    outlinedBall(group,gripCenter.clone().add(new V(-s*.042*k,.032*k,-.012*k)),.028*k,.026*k,.032*k,spec.skin,wire);
  }else{
    // Clean hip cap + cartoon sneaker resting squarely on the footpeg/floor
    outlinedBall(group,a,.092*k,.092*k,.092*k,spec.pants,wire);
    const shoeBase=c.clone().add(new V(0,-.034*k,.045*k));
    outlinedBall(group,shoeBase,.068*k,.056*k,.115*k,0xf6eed8,wire);
    outlinedBall(group,shoeBase.clone().add(new V(0,.018*k,-.02*k)),.062*k,.044*k,.082*k,spec.color,wire);
  }
}
export function spatialStage(type){
  const scene=new T.Scene(), mount=mounts[type], car=type==='car', k=mount.scale;
  const camera=new T.OrthographicCamera(-3.35,3.35,1.884,-1.884,.01,50);
  const light=new T.DirectionalLight(0xffefd1,2.1);
  light.position.set(3,6,4);
  scene.add(light,new T.HemisphereLight(0xfffbf4,0xb59dab,1.86));
  const vehicle=createVehicleMesh({type,color:car?'#188880':'#dd4932'});
  scene.add(vehicle.group);
  const frame=vehicle.group.children[0], parts=new T.Group();
  let wheelGroup=null;
  if(car){
    // Replace the opaque solid lower+cabin blocks with a hollow-interior cartoon sedan
    // so Joan sits genuinely inside with zero penetration and clear 360° visibility!
    for(const m of [...frame.children]){
      if(m.geometry?.type==='BoxGeometry' && (Math.abs(m.position.y-1.16)<.02 || Math.abs(m.position.y-.62)<.02)){
        frame.remove(m);m.geometry.dispose();
      }
    }
    const teal=0x188880, darkTeal=0x125a5b, trim=0x1b2633, seatCol=0x3a323e, dashCol=0x27313d;
    // Hollow body shell: floor pan, front hood, rear trunk, left/right door panels
    box(frame,[1.56,.10,3.10],[0,.28,0],trim);
    box(frame,[1.72,.58,1.02],[0,.62,1.21],teal);
    box(frame,[1.72,.58,.82],[0,.62,-1.31],teal);
    for(const sx of [-.81,.81]){
      box(frame,[.10,.58,1.60],[sx,.62,-.10],teal);
      box(frame,[.11,.06,1.56],[sx,.91,-.10],darkTeal);
      box(frame,[.04,.04,.16],[sx*1.04,.78,-.28],trim);
    }
    // Front grille & bumpers
    box(frame,[1.24,.18,.08],[0,.54,1.72],trim);
    box(frame,[1.74,.14,.14],[0,.36,1.72],trim);
    box(frame,[1.74,.14,.14],[0,.36,-1.72],trim);
    // Bucket seats (driver & passenger)
    for(const sx of [-.34,.34]){
      box(frame,[.46,.12,.48],[sx,.54,-.26],seatCol);
      box(frame,[.46,.56,.10],[sx,.88,-.52],seatCol,[-.14,0,0]);
      box(frame,[.24,.16,.09],[sx,1.22,-.56],seatCol,[-.1,0,0]);
    }
    // Dashboard & steering assembly
    box(frame,[1.54,.34,.36],[0,.80,.62],dashCol);
    pillar(frame,[-.34,.84,.58],[-.34,1.03,.28],.032,trim);
    wheelGroup=new T.Group();
    wheelGroup.position.set(-.34,1.03,.27);
    wheelGroup.rotation.x=.38;
    solid(wheelGroup,new T.TorusGeometry(.16,.022,10,28),ink,new V());
    solid(wheelGroup,new T.CylinderGeometry(.042,.042,.03,12),trim,new V()).rotation.x=Math.PI/2;
    box(wheelGroup,[.28,.024,.02],[0,0,0],trim);
    frame.add(wheelGroup);
    // Roof & sloped A/B/C pillars (real sedan silhouette with clean headroom for Joan!)
    box(frame,[1.50,.08,1.58],[0,1.79,-.18],teal);
    box(frame,[1.54,.04,1.62],[0,1.76,-.18],darkTeal);
    for(const sx of [-.75,.75]){
      pillar(frame,[sx,.91,.70],[sx*.95,1.77,.54],.034,darkTeal);  // sloped A-pillar
      pillar(frame,[sx,.91,-.16],[sx*.95,1.77,-.16],.028,darkTeal); // B-pillar
      pillar(frame,[sx,.91,-.92],[sx*.95,1.77,-.88],.040,darkTeal); // C-pillar
    }
    // Subtle translucent windshield & rear glass (keeps Joan clearly visible!)
    const glassMat=new T.MeshLambertMaterial({color:0xa8e4f5,transparent:true,opacity:.22,depthWrite:false,side:T.DoubleSide});
    const ws=new T.Mesh(new T.PlaneGeometry(1.42,.88),glassMat);
    ws.position.set(0,1.35,.62);ws.rotation.x=-.19;frame.add(ws);
    const rw=new T.Mesh(new T.PlaneGeometry(1.42,.84),glassMat);
    rw.position.set(0,1.35,-.90);rw.rotation.x=.05;frame.add(rw);
  }
  const cv=document.createElement('canvas');cv.width=512;cv.height=512;
  const ctx=cv.getContext('2d',{willReadFrequently:true}),map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace;
  const body=new T.Sprite(new T.SpriteMaterial({map,alphaTest:.53,transparent:false}));
  frame.add(parts,body);
  const debug=new T.Group();frame.add(debug);
  const depth=new T.MeshDepthMaterial();
  return {scene,camera,draw(renderer,spec,t,angle,flags,legacy=false,legacyEngine='v3'){
    dispose(parts);dispose(debug);
    vehicle.update({x:0,z:0,yaw:0,wheelAngle:t*5,speed:1,tilt:car?0:.025*Math.sin(t*2)},t);
    if(wheelGroup)wheelGroup.rotation.z=.22*Math.sin(t*1.4);
    camera.position.set(-8*Math.sin(angle),car?2.25:2.75,8*Math.cos(angle));
    camera.lookAt(0,car?1.02:1.38,0);
    camera.updateMatrixWorld();
    const rig=solveMount(spec,mount,t);
    const yaw=Math.atan2(Math.sin(angle),Math.cos(angle));
    const view=Math.asin(Math.sin(yaw));
    const headLook=car?.16*Math.sin(t*1.1):0;
    const perf=evaluatePerformanceActor(spec,0,t,{relYaw:view,headYaw:view+headLook,expression:car?'serious':'determined',holdAmp:0});
    const {bones}=perf.rig;
    const scale=rig.chest.clone().sub(rig.pelvis).y/(bones.pelvis.pos[1]-bones.shoulderCenter[1]);
    const lean=(rig.chest.z-rig.pelvis.z)*Math.sin(angle)/scale;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,512,512);
    ctx.translate(256,390);
    for(const key of ['spineMid','collar','headBase','head'])
      bones[key].pos[0]+=lean*(key==='spineMid'?.52:1);
    ctx.translate(-bones.pelvis.pos[0],-bones.pelvis.pos[1]);
    if(legacy){
      ctx.translate(0,-perf.rig.skel.legSpan*.42);
      model(ctx,{...spec,renderEngine:legacyEngine},0)(t,1,false,{action:'ride',relYaw:yaw,elapsed:t,renderEngine:legacyEngine});
    }else{
      renderPerformanceCharacter(ctx,spec,0,perf.rig,perf.soft,{...perf.state,lab:true,trunkOnly:true,fabric,mesh:flags.mesh,
        drawHead:flags.rig3d?calibratedHead:drawV3Head,headYawOverride:yaw+headLook});
    }
    map.needsUpdate=true;
    body.position.copy(rig.pelvis);body.center.set(.5,122/512);
    if(legacy&&!car)body.position.addScaledVector(new V(-Math.sin(angle),0,Math.cos(angle)),.32);
    body.scale.setScalar(scale*512);
    if(flags.rig3d&&!legacy)rig.limbs=rig.limbs.map(l=>l.kind==='arm'?mountHand(spec,l,wheelGroup):l);
    for(const l of legacy?[]:rig.limbs){
      dress(parts,l,spec,k,flags.mesh);
      if(flags.bones||flags.limits){
        const line=new T.Line(new T.BufferGeometry().setFromPoints([l.base,l.joint,l.end]),
          new T.LineBasicMaterial({color:l.reached?0x38ffff:0xff0033,depthTest:false}));
        line.renderOrder=8;debug.add(line);
      }
      if(flags.anchors||flags.collisions){
        const m=solid(debug,new T.SphereGeometry(flags.collisions?.095:.035,12,8),l.reached&&l.gap>=0?0x00ffbd:0xff1144,l.goal);
        m.material.depthTest=false;m.material.wireframe=flags.collisions;m.renderOrder=10;
      }
    }
    if(flags.collisions)for(const b of mount.solids||[]){
      const lo=new V(...b.min),hi=new V(...b.max);
      const m=box(debug,hi.clone().sub(lo).toArray(),lo.add(hi).multiplyScalar(.5).toArray(),0xff4a60);
      m.material.wireframe=true;m.material.depthTest=false;m.renderOrder=9;
    }
    scene.overrideMaterial=flags.depth?depth:null;
    if(flags.depth){camera.near=5;camera.far=12;}else{camera.near=.01;camera.far=50;}
    camera.updateProjectionMatrix();
    renderer.clear();
    renderer.render(scene,camera);
    return rig;
  }};
}
