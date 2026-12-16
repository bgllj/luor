// A separate camera keeps the first-person model out of water reflections and terrain.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {COOLDOWN} from './arena.js';

const pi=Math.PI, vec=(...a)=>new T.Vector3(...a);
function surface(color,shine=35,specular=0x454f55){
  return new T.MeshPhongMaterial({color,shininess:shine,specular});
}

// Group static trim by material to keep draw calls low on phones.
function details(parent,build){
  const batches=new Map();
  function add(shape,mat,x,y,z,rx=0,ry=0,rz=0){
    const g=shape.index?shape.toNonIndexed():shape;
    g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(g);
  }
  function box(mat,x,y,z,w,h,d,r=.004,...rot){
    add(new RoundedBoxGeometry(w,h,d,2,r),mat,x,y,z,...rot);
  }
  function disc(mat,z,r,h,x=0,y=0,n=32){
    add(new T.CylinderGeometry(r,r,h,n),mat,x,y,z,pi/2);
  }
  function loop(mat,z,r,t,x=0,y=0){
    add(new T.TorusGeometry(r,t,8,48),mat,x,y,z);
  }
  function limb(mat,a,b,r1,r2=r1){
    const v=b.clone().sub(a),mid=a.clone().lerp(b,.5);
    const shape=new T.CylinderGeometry(r2,r1,v.length(),16);
    shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),v.normalize()));
    add(shape,mat,mid.x,mid.y,mid.z);
  }
  build({add,box,disc,loop,limb});
  for(const [mat,parts] of batches){
    parent.add(new T.Mesh(mergeGeometries(parts),mat));
    for(const g of parts)g.dispose();
  }
}

export function firstPerson(lightMap){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.012,4);
  const rig=new T.Group(),shell=new T.Group(),wheel=new T.Group();
  scene.add(rig);rig.add(shell);shell.add(wheel);
  const ivory=surface(0xdbe6db,65),jade=surface(0x155757,58),midnight=surface(0x132533,48),
    seam=surface(0x07141e,23,0x20262c),gold=surface(0xd69a53,60,0xffe6ad),
    leather=surface(0x2a3543,10,0x191c23),cloth=surface(0x18414a,8,0x151e22);
  const glow=new T.MeshBasicMaterial({color:0x71fff0});
  const pearl=new T.MeshBasicMaterial({color:0xeaffff});

  // Ceramic petals, a jade spine and inset brass filigree.
  details(shell,({box,disc,loop,add})=>{
    box(midnight,0,0,-.064,.122,.104,.32,.028);
    box(jade,0,-.032,-.088,.128,.072,.26,.018);
    box(seam,0,-.064,.032,.062,.145,.081,.015,-.26);
    box(ivory,0,.017,.025,.13,.092,.169,.022);
    box(midnight,0,.017,.102,.123,.084,.026,.018);
    box(gold,0,.011,.111,.113,.074,.01,.015);
    box(seam,0,.011,.117,.106,.067,.01,.014);
    // Concentric tide emblem on the back.
    disc(jade,.125,.028,.009,0,.01);
    loop(gold,.13,.026,.0025,0,.01);
    loop(glow,.131,.019,.0014,0,.01);
    add(new T.OctahedronGeometry(.013).scale(.65,1,.48),glow,0,.01,.134);
    for(const side of [-1,1]){
      for(const y of [-.009,.031])disc(gold,.124,.003,.003,.041*side,y,8);
      box(gold,.063*side,.004,.016,.007,.013,.14,.003);
      box(ivory,.056*side,-.008,-.14,.026,.091,.17,.013,-.08);
      box(jade,.056*side,.032,-.145,.025,.032,.16,.009,-.08);
      box(gold,.067*side,.025,-.143,.005,.007,.16,.002,-.08);
      for(let i=0;i<4;i++){
        box(midnight,.07*side,.002,-.096-i*.028,.004,.026,.012,.002,-.42);
        box(glow,.072*side,.004,-.096-i*.028,.002,.017,.004,.001,-.42);
      }
      box(midnight,.046*side,.061,.037,.015,.018,.11,.005);
      box(gold,.046*side,.071,.064,.015,.003,.036,.001);
      box(glow,.046*side,.068,.094,.011,.005,.004,.001);
    }
    box(midnight,0,.056,-.072,.072,.019,.246,.009);
    box(jade,0,.067,-.077,.059,.01,.213,.004);
    for(const side of [-1,1])box(gold,side*.026,.073,-.077,.003,.003,.207,.001);
    for(let i=0;i<7;i++)box(i===6?pearl:glow,0,.073,-.006-i*.023,.031-i*.002,.002,.011,.001);
    // Floating luminous core inside an open crown.
    disc(midnight,-.223,.062,.04);
    disc(gold,-.241,.064,.01);
    disc(jade,-.254,.055,.017);
    disc(glow,-.302,.026,.097);
    loop(pearl,-.273,.028,.003);
    disc(jade,-.367,.048,.035);
    loop(gold,-.356,.05,.004);
    loop(midnight,-.386,.044,.008);
    loop(glow,-.393,.041,.003);
    for(let i=0;i<4;i++){
      const a=pi*.25+i*pi/2,s=Math.sin(a),c=Math.cos(a);
      box(ivory,.043*c,.043*s,-.305,.023,.034,.135,.008,0,-.15,a);
      box(gold,.054*c,.054*s,-.294,.004,.013,.099,.002,0,-.15,a);
    }
  });
  wheel.position.z=-.267;
  details(wheel,({box,loop})=>{
    loop(jade,0,.066,.008);loop(gold,.006,.066,.0025);
    for(let i=0;i<12;i++){
      const a=i*pi/6;
      box(i%3?gold:glow,.068*Math.cos(a),.068*Math.sin(a),.003,.014,.006,.016,.001,0,0,a);
    }
  });
  // Sleeves taper into overlapping cuffs. Each hand wraps around its own contact.
  details(rig,({box,limb,add})=>{
    function sleeve(a,b){
      const at=t=>a.clone().lerp(b,t);
      limb(cloth,a,at(.84),.078,.05);
      limb(midnight,at(.59),at(.78),.066,.06);
      limb(gold,at(.62),at(.65),.067);
      limb(jade,at(.78),at(.85),.058,.054);
      limb(seam,at(.76),at(.79),.061);
      limb(gold,at(.82),at(.83),.057);
      for(const t of [.29,.32,.48])limb(midnight,at(t),at(t+.012),.08-.033*t);
      limb(leather,at(.84),b,.052,.041);
    }
    sleeve(vec(.21,-.22,.26),vec(.041,-.095,.057));
    sleeve(vec(-.35,-.26,.08),vec(-.052,-.081,-.153));
    box(leather,.035,-.083,.043,.09,.087,.096,.028,-.2);
    box(leather,-.029,-.079,-.157,.106,.074,.119,.027,0,.18);
    box(jade,-.075,-.066,-.156,.033,.044,.09,.014,0,.14,-.24);
    for(let i=0;i<4;i++){
      box(midnight,-.021,-.058-i*.019,.036+i*.005,.048,.02,.077,.009,-.22);
      box(leather,.039,-.06,-.202+i*.026,.056,.053,.025,.011);
      box(leather,-.025,-.058-i*.019,.07+i*.005,.032,.014,.018,.006,-.22);
      box(seam,-.037,-.058-i*.019,.071+i*.005,.004,.011,.018,.002,-.22);
    }
    box(leather,-.01,-.043,.069,.097,.031,.041,.015,0,-.22,-.22);
    box(midnight,-.078,-.035,-.145,.035,.072,.043,.016,.64);
    box(leather,-.078,-.012,-.176,.033,.035,.056,.014,.34);
    box(jade,-.093,-.035,-.146,.01,.04,.03,.004,.64);
    box(midnight,-.074,-.088,-.108,.064,.037,.058,.009,.34,.46,-.3);
    box(gold,-.078,-.073,-.105,.051,.013,.044,.005,.34,.46,-.3);
    box(seam,-.08,-.069,-.103,.045,.011,.038,.004,.34,.46,-.3);
    for(let i=0;i<3;i++)box(glow,-.085+i*.009,-.062-i*.002,-.095-i*.005,.005,.004,.021,.001,.34,.46,-.3);
    for(let i=0;i<3;i++)add(new T.SphereGeometry(.003,8,6),gold,-.09,-.061,-.182+i*.019);
  });
  const hemi=new T.HemisphereLight(0xe6f6ff,0x92847e,1.15);
  const key=new T.DirectionalLight(0xffecd5,2.05);key.position.set(-3,5,1);
  const rim=new T.DirectionalLight(0xa6e8ff,2.5);rim.position.set(2,1,-3);
  scene.add(key,hemi,rim);
  const flash=new T.Sprite(new T.SpriteMaterial({map:lightMap,color:0x83fff2,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending}));
  flash.position.z=-.42;shell.add(flash);
  let previous,clock=0,stride=0,pace=0,kick=0,sway=0,nod=0,raise=0;
  const ease=(a,b,k,dt)=>T.MathUtils.lerp(a,b,1-Math.exp(-k*dt));
  function render(renderer,aspect,p,dt,yaw,pitch,weather){
    const old=previous||{...p,yaw,pitch};
    const dist=Math.hypot(p.x-old.x,p.d-old.d);
    const speed=dist>2||p.lift?0:dist/(dt*8.8);
    if(p.shots!==old.shots)kick=1;
    else kick*=Math.exp(-dt*16);
    clock+=dt;stride+=Math.min(.45,dist)*2.2;
    pace=Math.min(1,ease(pace,speed,9,dt));
    sway=ease(sway,T.MathUtils.clamp((yaw-old.yaw)/dt,-4,4),9,dt);
    nod=ease(nod,T.MathUtils.clamp((pitch-old.pitch)/dt,-3,3),9,dt);
    raise=ease(raise,p.dead?0:1,11,dt);
    previous={x:p.x,d:p.d,shots:p.shots,yaw,pitch};
    if(raise<.02)return;
    camera.aspect=aspect;
    camera.fov=aspect<1?68:55;camera.updateProjectionMatrix();
    const width=Math.min(1,aspect/1.22),scale=.61+.29*width;
    rig.scale.setScalar(scale);
    rig.position.set(.032+.149*width+.009*Math.sin(stride)*pace-.006*sway,
      -.15-.016*pace+.007*Math.cos(2*stride)*pace+.002*Math.sin(clock*2.2)-.005*nod
      -.0025*p.rise-.34*(1-raise),-.515+.031*kick);
    rig.rotation.set(.118+.072*kick-.018*nod-.028*pace,.216*width-.018*sway,
      -.045-.022*sway+.027*Math.sin(stride)*pace,'YXZ');
    shell.position.z=.012*kick;
    wheel.rotation.z=clock*.48+p.shots*pi/6-p.cool/COOLDOWN*pi/6;
    flash.material.opacity=kick;
    flash.scale.setScalar(.28+kick*.36);
    glow.color.setRGB(.18+.7*kick,1,.84);
    key.color.setHex([0xffcb87,0xfff8ed,0xc5dbef][weather]);
    const auto=renderer.autoClear;
    renderer.autoClear=false;
    renderer.clearDepth();renderer.render(scene,camera);
    renderer.autoClear=auto;
  }
  function dispose(){
    const materials=new Set();
    scene.traverse(o=>{if(o.isMesh)o.geometry.dispose();if(o.material)materials.add(o.material);});
    for(const m of materials)m.dispose();
  }
  return {render,dispose};
}
