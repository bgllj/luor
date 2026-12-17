import {blocks,streets,bridge} from './town.js';
import * as T from 'three';
import {colors,SPEED,COOLDOWN} from './arena.js';
import {floorAt,docks,coast,limits} from './explore.js';

import {sunsetTraveller} from './sunset-traveller.js';

function playerLabel(group,color){
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=108;
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const label=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
  label.position.y=2.18;label.scale.set(2.55/.76,.72,1);group.add(label);
  let last='';
  return p=>{
    if(last!==p.name){
      last=p.name;
      ctx.clearRect(0,0,384,108);ctx.fillStyle='#101c30cd';
      ctx.beginPath();ctx.roundRect(12,4,360,98,28);ctx.fill();
      ctx.fillStyle='white';ctx.font='600 40px sans-serif';ctx.textAlign='center';
      ctx.fillText(p.name,192,56,315);
      ctx.fillStyle=color;ctx.fillRect(60,73,264,7);
      map.needsUpdate=true;
    }
  };
}

// A little hooded traveller with a glowing scarf and a bell-shaped cape.
function traveller(id){
  const group=new T.Group(),color=colors[id];
  group.scale.set(.76,1,.82);
  const fabric=new T.MeshStandardMaterial({color,roughness:.86,emissive:color,emissiveIntensity:.2});
  const light=new T.MeshBasicMaterial({color});
  const dark=new T.MeshStandardMaterial({color:0x192239});
  function part(shape,material,x,y,z,parent=group){
    const mesh=new T.Mesh(shape,material);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const feet=[],arms=new T.Group();
  arms.position.set(0,1.02,0);group.add(arms);
  const trim=new T.MeshStandardMaterial({color:0xd8aa62,metalness:.23,roughness:.37});
  const enamel=new T.MeshStandardMaterial({color:0xe2eee9,roughness:.28});
  const pulse=part(new T.SphereGeometry(.052,10,8),light,.19,.02,-.77,arms);
  part(new T.BoxGeometry(.18,.17,.39),enamel,.19,0,-.45,arms);
  part(new T.BoxGeometry(.14,.11,.3),dark,.19,.045,-.58,arms);
  part(new T.BoxGeometry(.06,.02,.29),light,.19,.11,-.56,arms);
  part(new T.TorusGeometry(.087,.016,6,18),trim,.19,.02,-.71,arms);
  part(new T.TorusGeometry(.356,.022,6,24),trim,0,1.42,0).rotation.x=Math.PI/2;
  part(new T.OctahedronGeometry(.068),trim,0,1.67,-.264);
  part(new T.BoxGeometry(.41,.54,.22),dark,0,.82,.28);
  part(new T.BoxGeometry(.34,.08,.03),trim,0,.94,.4);
  for(const side of [-1,1]){
    const boot=new T.Group();boot.position.set(side*.15,.44,0);group.add(boot);feet.push(boot);
    part(new T.CapsuleGeometry(.104,.26,4,9),dark,0,-.2,0,boot);
    part(new T.CylinderGeometry(.12,.112,.06,12),trim,0,-.216,0,boot);
    part(new T.SphereGeometry(.13,12,8),dark,0,-.304,-.05,boot).scale.z=1.3;
    part(new T.CylinderGeometry(.125,.13,.045,12),fabric,0,-.407,-.05,boot).scale.z=1.32;
    part(new T.CapsuleGeometry(.104,.23,4,9),fabric,side*.32,-.08,-.13,arms).rotation.x=1.25;
    part(new T.SphereGeometry(.105,12,8),dark,side>0?.25:.1,-.115,side>0?-.34:-.52,arms);
    if(side<0)part(new T.CapsuleGeometry(.086,.35,4,9),fabric,-.104,-.143,-.374,arms)
      .rotation.set(Math.PI/2,-1.01,0,'YXZ');
    part(new T.SphereGeometry(.12,12,8),trim,side*.322,-.025,-.037,arms);
    part(new T.SphereGeometry(.051,12,8),light,side*.378,1.45,-.04).scale.x=.4;
    part(new T.CylinderGeometry(.07,.06,.084,10),trim,side*.34,1.45,-.04).rotation.z=Math.PI/2;
  }
  part(new T.CylinderGeometry(.23,.41,.8,14),fabric,0,.8,0);
  part(new T.CylinderGeometry(.396,.417,.06,14),light,0,.44,0);
  part(new T.SphereGeometry(.35,20,16),fabric,0,1.47,0);
  part(new T.SphereGeometry(.295,18,14),dark,0,1.45,-.11).scale.y=.82;
  // Raised enamel rim, tinted faceplate and small reflected highlights.
  const visor=new T.MeshPhongMaterial({color:0x10283b,specular:0x66b6d6,shininess:48});
  part(new T.SphereGeometry(.273,24,16),visor,0,1.45,-.158).scale.y=.76;
  part(new T.TorusGeometry(.258,.014,8,32),trim,0,1.45,-.254).scale.y=.78;
  part(new T.SphereGeometry(.028,10,6),enamel,-.109,1.56,-.364).scale.set(1.65,.39,.4);
  part(new T.CylinderGeometry(.29,.317,.095,18),dark,0,.785,0);
  part(new T.CylinderGeometry(.3,.304,.026,18),trim,0,.82,0);
  part(new T.OctahedronGeometry(.076),trim,0,.786,-.32);
  part(new T.OctahedronGeometry(.043),light,0,.786,-.366);
  for(const x of [-.102,.102])part(new T.SphereGeometry(.033,10,8),light,x,1.46,-.418).scale.y=1.8;
  part(new T.CylinderGeometry(.35,.32,.13,16),light,0,1.16,0);
  const scarf=new T.Group();scarf.position.set(.15,1.14,.26);group.add(scarf);
  for(const side of [-1,1]){
    const length=side>0?.55:.39;
    part(new T.BoxGeometry(.11,.037,length),fabric,side*.067,0,length/2,scarf);
    part(new T.BoxGeometry(.112,.039,.033),trim,side*.067,0,length-.065,scarf);
  }
  const ring=part(new T.TorusGeometry(.59,.036,6,40),light,0,.12,0);
  ring.rotation.x=Math.PI/2;
  const label=playerLabel(group,color);
  let stride=0;
  function update(p,dt){
    label(p);
    const pos=group.position;
    const delta=Math.hypot(pos.x-p.x,pos.z+p.d);
    const ease=!group.visible||delta>3?1:1-Math.exp(-dt*21);
    group.visible=!p.dead;
    pos.x+=(p.x-pos.x)*ease;pos.z+=(-p.d-pos.z)*ease;
    stride+=delta*ease*4;
    const step=Math.sin(stride)*Math.min(1,delta*6);
    pos.y=floorAt(pos.x,-pos.z)+p.lift+.04*Math.abs(step);
    group.rotation.y=-p.yaw;
    const flash=Math.pow(p.cool/COOLDOWN,5);
    arms.rotation.x=T.MathUtils.clamp(p.pitch,-.8,.8)+flash*.15;
    arms.position.z=flash*.08;
    pulse.scale.setScalar(1+flash*1.9);
    feet[0].rotation.x=step*.65;feet[1].rotation.x=-step*.65;
    scarf.rotation.set(.8-.43*Math.abs(step)+.09*Math.sin(stride),.22+.18*step,.1);

    fabric.emissiveIntensity=p.shield?.85:.16;
    ring.scale.setScalar(p.shield?1.42:1);
  }
  group.traverse(o=>{if(o.isMesh)o.layers.enable(1);});
  group.visible=false;
  return {group,update};
}

function lightOrb(map){
  const group=new T.Group();
  const glow=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,blending:T.AdditiveBlending}));
  glow.scale.setScalar(1.55);
  const core=new T.Mesh(new T.SphereGeometry(.09,10,8),new T.MeshBasicMaterial());
  const trail=new T.Mesh(new T.ConeGeometry(.065,1.25,8),new T.MeshBasicMaterial({
    transparent:true,opacity:.76,depthWrite:false
  }));
  trail.position.z=-.625;trail.rotation.x=-Math.PI/2;
  group.add(glow,core,trail);
  return {group,update(orb,local){
    const {x,y,d,vx,vy,vd,owner}=orb;
    group.position.set(x,y,-d);
    group.lookAt(x+vx,y+vy,-d-vd);
    glow.material.color.set(colors[owner]);trail.material.color.set(colors[owner]);
    // Offset the near end of our own streak so the reticle stays clear.
    const near=owner===local.id?Math.max(0,1-(2.5-orb.life)*SPEED/11):0;
    group.position.y-=near*.23;
    group.translateX(near*.19);
    trail.visible=orb.life<2.46;
  }};
}

function drawCoast(ctx,local,yaw){
  ctx.clearRect(0,0,288,180);
  ctx.save();ctx.translate(144,90);ctx.rotate(-yaw);ctx.scale(3,-3);ctx.translate(-local.x,-local.d);
  ctx.beginPath();ctx.moveTo(-limits.land,limits.back);
  for(let x=-limits.land;x<=limits.land;x++)ctx.lineTo(x,coast(x));
  ctx.lineTo(limits.land,limits.back);ctx.closePath();
  ctx.fillStyle='#66998666';ctx.fill();
  ctx.strokeStyle='#ccede88c';ctx.lineWidth=.55;ctx.stroke();
  ctx.fillStyle='#d6c6a0b3';
  for(const dock of docks)ctx.fillRect(dock.x-1,0,2,dock.end);
  if(local.town){
    ctx.fillStyle='#dfc79d';
    for(const r of streets)ctx.fillRect(r.x-r.w/2,r.d-r.h/2,r.w,r.h);
    ctx.fillStyle='#563b32';
    for(const r of blocks)ctx.fillRect(r.x-r.w/2,r.d-r.h/2,r.w,r.h);
    ctx.translate(bridge.x,bridge.d);ctx.rotate(bridge.yaw);
    ctx.fillStyle='#dfc79d';ctx.fillRect(-35,-1.5,70,3);
  }
  ctx.restore();
}

export function arenaView(scene,radar,lightMap){
  const root=new T.Group(),avatars=new Map(),pool=[];
  scene.add(root);
  const ctx=radar.getContext('2d');
  function draw(state,me,yaw,dt,weather){
    const local=state.players.find(p=>p.id===me);
    drawCoast(ctx,local,yaw);
    while(pool.length<state.orbs.length){
      const sprite=lightOrb(lightMap);
      pool.push(sprite);root.add(sprite.group);
    }
    pool.forEach((model,i)=>{
      model.group.visible=i<state.orbs.length;
      if(model.group.visible)model.update(state.orbs[i],local);
    });
    for(const avatar of avatars.values())avatar.present=false;
    for(const p of state.players){
      if(p.id!==me){
        // The local scene selection can change mid-round, independently of the host.
        const key=p.id+(weather===0?colors.length:0);
        if(!avatars.has(key)){
          const avatar=weather===0?sunsetTraveller(colors[p.id],lightMap,playerLabel):traveller(p.id);
          avatars.set(key,avatar);root.add(avatar.group);
        }
        const avatar=avatars.get(key);
        avatar.present=true;avatar.update(p,dt);
      }
      if(p.dead)continue;
      const dx=p.x-local.x,dd=p.d-local.d;
      const x=dx*Math.cos(yaw)-dd*Math.sin(yaw),y=-dx*Math.sin(yaw)-dd*Math.cos(yaw);
      const scale=3/Math.max(1,Math.abs(x)/43,Math.abs(y)/25);
      ctx.save();ctx.translate(144+x*scale,90+y*scale);
      ctx.fillStyle=colors[p.id];ctx.strokeStyle='#192035';ctx.lineWidth=3;
      ctx.beginPath();
      if(p.id===me){
        ctx.moveTo(0,-15);ctx.lineTo(11,11);ctx.lineTo(0,6);ctx.lineTo(-11,11);ctx.closePath();
      }else ctx.arc(0,0,8,0,2*Math.PI);
      ctx.stroke();ctx.fill();ctx.restore();
    }
    for(const avatar of avatars.values())if(!avatar.present)avatar.group.visible=false;
  }
  function dispose(){
    scene.remove(root);
    const materials=new Set();
    root.traverse(o=>{
      if(o.isMesh)o.geometry.dispose();
      if(o.material)materials.add(o.material);
    });
    for(const mat of materials){if(mat.map!==lightMap)mat.map?.dispose();mat.dispose();}
  }
  return {draw,dispose};
}
