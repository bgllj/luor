import {wand} from './wand.js';
import * as T from 'three';
import {COOLDOWN} from './arena.js';
import {floorAt} from './explore.js';
import {details} from './details.js';

const {sin,cos,PI}=Math;
const {clamp,lerp}=T.MathUtils;
const v=(...xyz)=>new T.Vector3(...xyz);
const oval=(x,y,z)=>new T.SphereGeometry(1,20,14).scale(x,y,z);
function joint(parent,name,x=0,y=0,z=0){
  const bone=new T.Group();
  bone.name=name;bone.position.set(x,y,z);parent.add(bone);return bone;
}

// Solve a pair of equal-length bones toward an ankle target in hip space.
// Project the forward vector onto the knee plane so side steps bend forward too.
function leg(root,side,{ink,gold,cloth}){
  const hip=joint(root,'hip',side*.151),thigh=joint(hip,'thigh'),shin=joint(hip,'shin'),boot=joint(hip,'boot');
  const length=.338;
  details(thigh,({add})=>{
    add(new T.CapsuleGeometry(.099,.21,4,12),ink,0,-length/2,0);
  });
  details(shin,({add})=>{
    add(new T.CylinderGeometry(.104,.078,length,14),ink,0,-length/2,0);
    add(oval(.103,.105,.073),cloth,0,0,-.054);
    add(new T.CylinderGeometry(.109,.106,.028,14),gold,0,-.094,0);
    add(new T.CylinderGeometry(.09,.09,.041,14),cloth,0,-.265,0);
  });
  details(boot,({box})=>{
    box(ink,0,-.014,-.043,.214,.17,.305,.061);
    box(gold,0,-.076,-.05,.218,.023,.313,.011);
    box(ink,0,-.099,-.05,.219,.035,.316,.017);
  });
  const down=v(0,-1,0),axis=v(),knee=v(),lower=v();
  return (height,stride,swing,forward,sideways,air)=>{
    hip.position.y=height;
    const ankle=boot.position;
    ankle.set(Math.max(-.037,side*sideways*stride)*side,.117-height+swing+air*(side>0?.18:.085),
      -forward*stride+air*(side>0?-.19:.22));
    const reach=Math.min(2*length,ankle.length());
    axis.copy(ankle).normalize();
    ankle.copy(axis).multiplyScalar(reach);
    knee.set(0,0,-1).addScaledVector(axis,axis.z).normalize()
      .multiplyScalar(Math.sqrt(length*length-reach*reach*.25)).addScaledVector(axis,reach*.5);
    shin.position.copy(knee);
    thigh.quaternion.setFromUnitVectors(down,knee.normalize());
    shin.quaternion.setFromUnitVectors(down,lower.subVectors(ankle,shin.position).normalize());
    boot.rotation.x=-swing*1.35-air*(side>0?.13:.51);
  };
}

export function sunsetTraveller(color,lightMap,playerLabel,riding=false){
  const group=new T.Group();
  group.name='sunset';group.scale.set(.76,1,.82);
  const label=playerLabel(group,color);
  const ink=new T.MeshPhongMaterial({color:0x16243c,shininess:18});
  const cloth=new T.MeshPhongMaterial({color,emissive:color,emissiveIntensity:.18,shininess:10});
  const gold=new T.MeshPhongMaterial({color:0xebb365,specular:0xffe4ab,shininess:46});
  const ivory=new T.MeshPhongMaterial({color:0xffedcd,shininess:32});
  const light=new T.MeshBasicMaterial({color});
  const torso=joint(group,'torso'),head=joint(torso,'hood',0,.755),arms=joint(torso,'arms',0,.337);
  const legs=[-1,1].map(side=>leg(group,side,{ink,gold,cloth}));
  details(torso,({add,box,limb})=>{
    const coat=new T.LatheGeometry([[.33,-.18],[.356,-.155],[.25,.055],[.314,.32],[.21,.44]]
      .map(([x,y])=>new T.Vector2(x,y)),28).scale(1,1,.78);
    add(coat,cloth,0,0,0);
    add(new T.CylinderGeometry(.352,.36,.031,28).scale(1,1,.78),gold,0,-.15,0);
    add(new T.CylinderGeometry(.268,.281,.082,24).scale(1,1,.83),ink,0,.048,0);
    for(const s of [-1,1]){
      limb(ink,v(.25*s,.34,-.115),v(-.09*s,.085,-.203),.041,.034);
      box(ink,s*.235,.04,-.116,.106,.14,.092,.018,0,-s*.42);
      box(gold,s*.235,.042,-.163,.067,.025,.018,.006,0,-s*.42);
    }
    box(ink,0,.202,.233,.369,.38,.157,.05);
    box(gold,0,.245,.316,.208,.034,.019);
    add(new T.OctahedronGeometry(.093),gold,0,.05,-.231);
    add(new T.OctahedronGeometry(.054),light,0,.05,-.277);
    for(const s of [-1,1]){
      add(new T.TorusGeometry(.263,.068,10,32).scale(1,.88,1),cloth,0,.446+s*.037,0,PI/2,0,s*.18);
    }
    add(new T.OctahedronGeometry(.084),gold,-.18,.455,-.242);
  });
  // Tinted glass with a warm horizon band baked into the curved faceplate.
  const glass=oval(.275,.209,.146),tints=[],tint=new T.Color();
  const points=glass.attributes.position,sky=new T.Color(0x538da3),sun=new T.Color(0xffad66);
  for(let i=0;i<points.count;i++){
    const y=points.getY(i);
    tint.setHex(0x0a182d).lerp(sky,Math.max(0,y*4.5))
      .lerp(sun,.58*Math.exp(-((y-.083)**2)/.00042));
    tints.push(tint.r,tint.g,tint.b);
  }
  glass.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  head.add(new T.Mesh(glass,new T.MeshPhongMaterial({vertexColors:true,shininess:92,specular:0x594034})));
  glass.translate(0,-.007,-.273);
  details(head,({add,box})=>{
    add(oval(.337,.324,.333),cloth,0,.006,.019);
    add(oval(.299,.242,.176),ink,0,-.008,-.214);
    add(new T.TorusGeometry(.281,.016,8,36).scale(1,.793,1),gold,0,-.007,-.267);
    for(const s of [-1,1]){
      const seam=new T.CatmullRomCurve3(Array.from({length:11},(_,i)=>{
        const a=i*.245-.86;
        return v(s*.147,.006+.293*cos(a),.019+.303*sin(a));
      }));
      add(new T.TubeGeometry(seam,16,.007,5),gold,0,0,0);
    }
    add(new T.OctahedronGeometry(.059),gold,0,.224,-.243);
    for(const s of [-1,1]){
      add(new T.CylinderGeometry(.102,.102,.075,18),ink,s*.323,-.018,-.031,0,0,PI/2);
      add(new T.TorusGeometry(.078,.013,8,22),gold,s*.36,-.018,-.031,0,PI/2);
      add(oval(.017,.056,.056),light,s*.366,-.018,-.031);
      add(oval(.029,.053,.017),light,s*.099,-.016,-.405);
      box(gold,s*.285,.111,-.109,.024,.124,.028,.009,-.5,0,s*.27);
    }
    add(oval(.041,.009,.009),ivory,-.124,.109,-.38,0,0,.23);
  });
  details(arms,({add,limb})=>{
    for(const s of [-1,1]){
      const elbow=v(s*.34,-.207,-.174),hand=riding?v(s*.057,-.291,-.52):s>0?v(.193,-.115,-.353):v(-.29,-.27,-.36);
      limb(cloth,v(s*.314,0,0),elbow,.118,.09);
      add(oval(.13,.102,.135),ivory,s*.331,0,-.026);
      add(oval(.133,.032,.137),gold,s*.331,-.039,-.026);
      add(oval(.094,.095,.095),ink,...elbow.toArray());
      limb(ink,elbow,hand,.095,.073);
      limb(gold,elbow.clone().lerp(hand,.58),elbow.clone().lerp(hand,.7),.094,.089);
      add(oval(.083,.083,.102),ink,...hand.toArray());
    }
  });
  const staff=wand(lightMap);
  staff.root.position.set(.193,-.115,-.353);staff.root.scale.setScalar(1.62);
  arms.add(staff.root);
  const ward=new T.Mesh(new T.IcosahedronGeometry(1,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying float rim;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying float rim;
      void main(){gl_FragColor=vec4(.28,.75,1.,.075+.88*rim*rim);}`
  }));
  ward.position.y=1;ward.scale.set(1.09,1.15,1.01);group.add(ward);
  const tails=[-1,1].map(s=>{
    let parent=joint(torso,'scarf',.092+s*.068,.447,.23);
    return [0,1,2].map(i=>{
      const length=s>0?.23:.176;
      const link=joint(parent,'fold',0,0,i?length:0);
      details(link,({box})=>{
        box(cloth,0,0,length*.5,.124,.029,length+.012,.01);
        if(i===2)box(gold,0,0,length-.044,.126,.031,.023);
      });
      parent=link;
      return link;
    });
  });
  const ring=new T.Mesh(new T.TorusGeometry(.57,.021,6,40),light);
  ring.rotation.x=PI/2;ring.position.y=.057;group.add(ring);
  group.traverse(o=>{if(o.isMesh)o.layers.enable(1);});
  const shadow=new T.Mesh(new T.PlaneGeometry(2.25,1.85),
    new T.MeshBasicMaterial({map:lightMap,color:0x200f1a,transparent:true,depthWrite:false}));
  shadow.rotation.x=-PI/2;group.add(shadow);
  group.visible=false;
  let clock=0,phase=0,heading=0,vx=0,vd=0,air=0,landing=0,pitch=0,wasAir=false;
  function update(p,dt){
    label(p);
    const pos=group.position,dx=p.x-pos.x,dd=p.d+pos.z;
    const snap=!group.visible||Math.hypot(dx,dd)>3;
    group.visible=!p.dead;
    if(!group.visible)return;
    const ease=snap?1:1-Math.exp(-21*dt);
    pos.x+=dx*ease;pos.z-=dd*ease;
    clock+=dt;
    if(snap){
      vx=vd=landing=phase=0;heading=p.yaw;pitch=p.pitch;air=+!!p.lift;
    }
    const blend=1-Math.exp(-14*dt);
    if(!snap){
      vx=lerp(vx,dx*ease/dt,blend);vd=lerp(vd,dd*ease/dt,blend);
      heading+=Math.atan2(sin(p.yaw-heading),cos(p.yaw-heading))*ease;
      pitch=lerp(pitch,p.pitch,ease);
    }
    const turn=clamp(sin(p.yaw-heading),-.55,.55);
    group.rotation.y=-heading;
    if(!snap&&wasAir&&!p.lift)landing=1;
    else landing*=Math.exp(-dt*11);
    wasAir=p.lift>0;
    air=lerp(air,+wasAir,1-Math.exp(-dt*22));
    pos.y=floorAt(pos.x,-pos.z,p.campus?0:1)+p.lift;
    shadow.position.y=.032-p.lift;
    shadow.material.opacity=.88/(1+p.lift);
    const speed=Math.hypot(vx,vd),pace=Math.min(1,speed/5.4)*(1-air);
    const forward=(vx*sin(heading)+vd*cos(heading))/Math.max(.1,speed);
    const side=(vx*cos(heading)-vd*sin(heading))/Math.max(.1,speed);
    phase+=Math.min(16,speed*2.74)*dt*(1-air);
    const swing=sin(phase)*pace,breath=sin(clock*2.6);
    const height=.753-.055*pace+.034*Math.abs(swing)-.105*landing+.006*breath;
    for(let i=0;i<2;i++){
      const sign=i?1:-1;
      legs[i](height,sign*cos(phase)*pace*.292,Math.max(0,-sign*swing)*.19,forward,side,air);
    }
    torso.position.set(.022*swing,height,0);
    torso.rotation.set(-.156*pace*forward-.18*landing,-.102*swing,-.135*pace*side-.15*turn);
    head.rotation.set(clamp(pitch,-.68,.63)*.71-torso.rotation.x,-turn+.102*swing,-torso.rotation.z*.55);
    const flash=(p.cool/COOLDOWN)**5;
    arms.rotation.set(clamp(pitch,-.81,.8)-torso.rotation.x+.15*flash+.018*breath,
      .102*swing-turn,.06*swing);
    arms.position.z=.076*flash;
    staff.root.rotation.set(-1.06-.39*flash+.09*sin(clock*2),0,-.16);
    staff.update(clock,flash,p.spell==='flame'&&p.cool>0,p.ward>0);
    ward.visible=p.ward>0;ward.rotation.y=clock*.77;
    tails.forEach((links,j)=>links.forEach((link,i)=>{
      const wave=.14*sin(clock*4.5-i*.97+j)+.085*swing;
      link.rotation.set((i?.21:.81)-(i?.17:.65)*pace+wave-.17*air,
        (i?.02:.17)*(j?1:-1)-.21*side*pace+.42*turn,.11*wave);
    }));
    cloth.emissiveIntensity=p.shield?.82:.2;
    ring.scale.setScalar(p.shield?1.42:1);
  }
  if(riding){
    shadow.visible=staff.root.visible=ward.visible=ring.visible=false;
    group.visible=true;
    torso.position.y=.76;
    legs.forEach(animate=>animate(.76,0,.16,0,0,0));
    return {group,update(t,pace,turn){
      torso.rotation.x=-.23-.09*pace;head.rotation.set(.16,-turn*.46,turn*.33);
      tails.forEach((links,j)=>links.forEach((link,i)=>{
        link.rotation.set((i?.12:.48)-.32*pace+.12*sin(t*8-i+j),(j?.23:-.23)-turn,.09*cos(t*5+i));
      }));
    }};
  }
  return {group,update};
}
