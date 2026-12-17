import {circle} from './sigil.js';
import {chargeRatio} from './arena.js';
// A separate camera keeps the first-person model out of water reflections and terrain.
import * as T from 'three';
import {details} from './details.js';
import {wand} from './wand.js';

const vec=(...a)=>new T.Vector3(...a);
function surface(color,shine=35,specular=0x454f55){
  return new T.MeshPhongMaterial({color,shininess:shine,specular});
}

export function firstPerson(lightMap,maps){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.012,4);
  const rig=new T.Group(),staff=wand(lightMap,true);
  scene.add(rig);rig.add(staff.root);
  const gold=surface(0xc08b48,65,0xffdd96),cloth=surface(0x132735,11,0x26252a);
  const leather=surface(0x462b24,20,0x45393a),dark=surface(0x201921,18,0x312833);
  const teal=surface(0x126064,57);
  const hand=new T.Group();staff.root.add(hand);
  details(hand,({add,limb,box})=>{
    const wrist=vec(.055,-.044,.03),elbow=vec(.192,-.368,-.027);
    const at=t=>elbow.clone().lerp(wrist,t);
    limb(cloth,elbow,at(.8),.087,.052);
    limb(leather,at(.54),at(.85),.073,.052);
    for(const t of [.54,.58,.79,.835])limb(gold,at(t),at(t+.012),.104-.058*t);
    limb(teal,at(.63),at(.762),.068,.061);
    limb(dark,at(.85),wrist,.052,.041);
    box(leather,.036,-.005,.004,.06,.106,.086,.026,0,0,.12);
    for(let i=0;i<4;i++){
      const y=.035-i*.022,x=-.024+i*.002;
      box(dark,x,y,-.009,.062,.023,.042,.011,0,.04*i,.03);
      box(leather,x-.007,y,.011,.029,.023,.046,.011,0,-.24);
      box(leather,x+.008,y,.028,.041,.022,.026,.011,0,-.19);
      box(gold,x-.021,y,.011,.002,.003,.017,.001,0,-.24);
    }
    limb(leather,vec(.046,-.023,.034),vec(.016,.017,.052),.024,.018);
    add(new T.CapsuleGeometry(.018,.033,6,14),leather,-.001,.027,.045,.1,0,1.08);
    add(new T.TorusGeometry(.0185,.002,6,20),gold,.012,.02,.047,.16,1.13,0);
  });
  const formation=maps?circle(maps):null;
  if(formation)scene.add(formation.root);
  const point=new T.PointLight(0x66fff6,.06,.67);
  staff.crown.add(point);
  const hemi=new T.HemisphereLight(0xe6f6ff,0x92847e,1.15);
  const key=new T.DirectionalLight(0xffecd5,2.05);key.position.set(-3,5,1);
  const rim=new T.DirectionalLight(0xa6e8ff,2.5);rim.position.set(2,1,-3);
  scene.add(key,hemi,rim);
  let surge=0;
  let bank=0,landing=0;
  let previous,clock=0,stride=0,pace=0,kick=0,sway=0,nod=0,raise=0;
  const ease=(a,b,k,dt)=>T.MathUtils.lerp(a,b,1-Math.exp(-k*dt));
  function render(renderer,aspect,p,dt,yaw,pitch,weather){
    const old=previous||{...p,yaw,pitch};
    const dist=Math.hypot(p.x-old.x,p.d-old.d);
    const speed=dist>2||p.lift?0:dist/(dt*8.8);
    if(p.shots!==old.shots)kick=1;
    else kick*=Math.exp(-dt*16);
    surge=p.ward>0&&!(old.ward>0)?1:surge*Math.exp(-dt*6);
    clock+=dt;stride+=Math.min(.45,dist)*2.2;
    pace=Math.min(1,ease(pace,speed,9,dt));
    sway=ease(sway,T.MathUtils.clamp((yaw-old.yaw)/dt,-4,4),9,dt);
    nod=ease(nod,T.MathUtils.clamp((pitch-old.pitch)/dt,-3,3),9,dt);
    raise=ease(raise,p.dead?0:1,11,dt);
    // Keep the horizon stable. Only the arms follow lateral momentum and landing.
    const sunset=weather===0;
    const lateral=((p.x-old.x)*Math.cos(yaw)-(p.d-old.d)*Math.sin(yaw))/(8.8*dt);
    bank=sunset&&dist<2&&!p.dead?ease(bank,T.MathUtils.clamp(lateral,-1,1),10,dt):0;
    if(!sunset||p.dead)landing=0;
    else if(old.lift>0&&!p.lift)landing=Math.min(1,Math.abs(old.rise)/6);
    else landing*=Math.exp(-12*dt);
    previous={x:p.x,d:p.d,shots:p.shots,ward:p.ward,yaw,pitch,lift:p.lift,rise:p.rise};
    if(raise<.02)return;
    camera.aspect=aspect;
    camera.fov=aspect<1?68:55;camera.updateProjectionMatrix();
    const q=chargeRatio(p.charge);
    if(formation){
      const release=p.beam?Math.max(0,1-p.beam.age/.38):0;
      formation.update(clock,q,release);
      formation.root.position.set(0,0,-1.52);
      formation.root.rotation.x=-.12+.04*Math.sin(clock*2);
      formation.root.scale.setScalar(1.48*Math.tan(camera.fov*Math.PI/360)*Math.min(1,aspect)*
        (release?1.22-release*.36:.18+.64*q));
    }
    const width=Math.min(1,aspect/1.35),scale=.6+.36*width;
    rig.scale.setScalar(scale);
    rig.position.set(.03+.21*width+.008*Math.sin(stride)*pace-.005*sway-.016*bank,
      -.177-.012*pace+.006*Math.cos(2*stride)*pace+.002*Math.sin(clock*2.2)-.004*nod
      -.002*p.rise-.023*landing+.03*surge-.42*(1-raise),-.49+.032*kick);
    rig.rotation.set(.085*kick-.018*nod-.034*pace-.04*landing,-.018*sway,
      -.022*sway+.027*Math.sin(stride)*pace-.05*bank,'YXZ');
    staff.root.rotation.set(-.896-.31*kick+.14*surge+.016*Math.sin(clock*1.7),
      .05*width,.106*width+.076*kick+.18*surge,'ZXY');
    rig.position.y+=q*.036;
    staff.root.rotation.z+=q*.22;
    staff.root.rotation.x+=q*.15;
    const flame=p.spell==='flame'&&p.cool>0;
    staff.update(clock,Math.max(kick,surge),flame,p.ward>0);
    point.color.setHex(flame?0xff813d:0x62f7ff);point.intensity=.043+.18*kick;
    rim.color.setHex(sunset?0xffd597:0xa6e8ff);
    key.color.setHex([0xffcb87,0xfff8ed,0xc5dbef][weather]);
    const auto=renderer.autoClear;
    renderer.autoClear=false;
    renderer.clearDepth();renderer.render(scene,camera);
    renderer.autoClear=auto;
  }
  function dispose(){
    const materials=new Set();
    scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.isMesh)o.geometry.dispose();if(o.material)materials.add(o.material);});
    for(const m of materials)m.dispose();
  }
  return {render,dispose};
}
