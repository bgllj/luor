import {campusRadar} from './campus-map.js';
import {glyphMaps,skyEffects} from './sigil.js';
import {blocks,district,props} from './town.js';
import * as T from 'three';
import {colors,SPEED,MAX_HP} from './arena.js';

import {sunsetTraveller} from './sunset-traveller.js';

function playerLabel(group,color){
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=108;
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const label=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
  label.position.y=2.18;label.scale.set(2.55/.76,.72,1);group.add(label);
  let last='',hp=-1;
  return p=>{
    if(last!==p.name||hp!==p.hp){
      hp=p.hp;
      last=p.name;
      ctx.clearRect(0,0,384,108);ctx.fillStyle='#101c30cd';
      ctx.beginPath();ctx.roundRect(12,4,360,98,28);ctx.fill();
      ctx.fillStyle='white';ctx.font='600 40px sans-serif';ctx.textAlign='center';
      ctx.fillText(p.name,192,56,315);
      ctx.fillStyle='#091120';ctx.fillRect(60,73,264,12);
      ctx.fillStyle=hp<=MAX_HP*.25?'#ff796c':color;ctx.fillRect(60,73,264*hp/MAX_HP,12);
      map.needsUpdate=true;
    }
  };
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
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.038),trail.material,12);
  sparks.frustumCulled=false;
  const pose=new T.Object3D();
  group.add(glow,core,trail,sparks);
  return {group,update(orb,local){
    const {x,y,d,vx,vy,vd,owner}=orb;
    group.position.set(x,y,-d);
    group.lookAt(x+vx,y+vy,-d-vd);
    const flame=orb.spell==='flame',age=2.5-orb.life;
    const tint=flame?0xff6818:0x60faff;
    glow.material.color.set(tint);trail.material.color.set(tint);
    glow.scale.setScalar(flame?2.8:1.86);core.scale.setScalar(flame?1.48:1);
    core.material.color.setHex(flame?0xffe199:0xe2ffff);
    for(let i=0;i<12;i++){
      const f=i/12,a=i*2.4+age*16,r=(flame?.21:.14)*f;
      pose.position.set(r*Math.cos(a),r*Math.sin(a),-1.5*f);
      pose.scale.set(.7,.7,1.7).multiplyScalar(1-f*.74);
      pose.updateMatrix();sparks.setMatrixAt(i,pose.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
    // Offset the near end of our own streak so the reticle stays clear.
    const near=owner===local.id?Math.max(0,1-(2.5-orb.life)*SPEED/11):0;
    group.position.y+=near*.11;
    group.translateX(near*.19);
    trail.visible=orb.life<2.46;
  }};
}

function drawTown(ctx,local,yaw){
  ctx.clearRect(0,0,288,180);
  ctx.save();ctx.translate(144,90);ctx.rotate(-yaw);ctx.scale(3,-3);ctx.translate(-local.x,-local.d);
  const paint=(r,color)=>{
    ctx.fillStyle=color;ctx.fillRect(r.x-r.w/2,r.d-r.h/2,r.w,r.h);
  };
  paint(district,'#dac59f');
  ctx.strokeStyle='#ffe699';ctx.lineWidth=.65;
  ctx.strokeRect(district.x-district.w/2,district.d-district.h/2,district.w,district.h);
  for(const r of blocks)paint(r,'#523937');
  for(const r of props)paint(r,r.kind==='tree'?'#487861':r.kind==='stall'?'#b44630':'#896039');
  ctx.restore();
}

export function arenaView(scene,radar,lightMap){
  const root=new T.Group(),avatars=new Map(),pool=[];
  scene.add(root);
  const ctx=radar.getContext('2d'),maps=glyphMaps(),effects=new Map();
  let time=0;
  function draw(state,me,yaw,dt){
    const local=state.players.find(p=>p.id===me);
    time+=dt;
    for(const e of effects.values())e.root.visible=false;
    (local.campus?campusRadar:drawTown)(ctx,local,yaw);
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
      if(p.charge||p.beam){
        if(!effects.has(p.id)){
          const e=skyEffects(maps,lightMap);effects.set(p.id,e);root.add(e.root);
        }
        const e=effects.get(p.id);e.root.visible=true;e.update(p,p.id===me,time);
      }
      if(p.id!==me){
        const key=p.id;
        if(!avatars.has(key)){
          const avatar=sunsetTraveller(colors[p.id],lightMap,playerLabel);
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
      if(o.isInstancedMesh)o.dispose();
      if(o.isMesh)o.geometry.dispose();
      if(o.material)materials.add(o.material);
    });
    const textures=new Set(maps);
    for(const mat of materials){if(mat.map&&mat.map!==lightMap)textures.add(mat.map);mat.dispose();}
    for(const map of textures)map.dispose();
  }
  return {draw,dispose,maps};
}
