import * as T from 'three';
import {bounds,colors} from './arena.js';
import {floorAt} from './explore.js';

function outline(){
  const {left,right,front,back}=bounds,points=[];
  const add=(x,d)=>points.push(new T.Vector3(x,floorAt(x,d)+.15,-d));
  for(let x=left;x<right;x+=.25)add(x,front);
  for(let d=front;d>back;d-=.25)add(right,d);
  for(let x=right;x>left;x-=.25)add(x,back);
  for(let d=back;d<front;d+=.25)add(left,d);
  add(left,front);
  return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),300,.037,5),
    new T.MeshBasicMaterial({color:0xffdc91,transparent:true,opacity:.85}));
}

// A little hooded traveller with a glowing scarf and a bell-shaped cape.
function traveller(id){
  const group=new T.Group(),color=colors[id];
  const fabric=new T.MeshStandardMaterial({color,roughness:.86,emissive:color,emissiveIntensity:.2});
  const light=new T.MeshBasicMaterial({color});
  const dark=new T.MeshStandardMaterial({color:0x192239});
  function part(shape,material,x,y,z){
    const mesh=new T.Mesh(shape,material);
    mesh.position.set(x,y,z);group.add(mesh);return mesh;
  }
  const feet=[];
  for(const side of [-1,1]){
    feet.push(part(new T.CapsuleGeometry(.104,.26,4,9),dark,side*.15,.24,0));
    part(new T.SphereGeometry(.098,10,8),dark,side*.35,.72,-.09);
    part(new T.CapsuleGeometry(.105,.23,4,9),fabric,side*.32,.89,0).rotation.z=side*.21;
  }
  part(new T.CylinderGeometry(.23,.41,.8,14),fabric,0,.8,0);
  part(new T.CylinderGeometry(.396,.417,.06,14),light,0,.44,0);
  part(new T.SphereGeometry(.35,20,16),fabric,0,1.47,0);
  part(new T.SphereGeometry(.295,18,14),dark,0,1.45,-.11).scale.y=.82;
  for(const x of [-.102,.102])part(new T.SphereGeometry(.033,10,8),light,x,1.46,-.39).scale.y=1.8;
  part(new T.CylinderGeometry(.35,.32,.13,16),light,0,1.16,0);
  part(new T.BoxGeometry(.175,.045,.56),light,.19,1.1,.47).rotation.x=.28;
  const ring=part(new T.TorusGeometry(.59,.036,6,40),light,0,.12,0);
  ring.rotation.x=Math.PI/2;
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=108;
  const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const label=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
  label.position.y=2.18;label.scale.set(2.55,.72,1);group.add(label);
  let last='',stride=0;
  function update(p,dt){
    if(last!==p.name+p.hp){
      last=p.name+p.hp;
      ctx.clearRect(0,0,384,108);ctx.fillStyle='#101c30cd';
      ctx.beginPath();ctx.roundRect(12,4,360,98,28);ctx.fill();
      ctx.fillStyle='white';ctx.font='600 40px sans-serif';ctx.textAlign='center';
      ctx.fillText(p.name,192,56,315);
      for(let i=0;i<3;i++){
        ctx.fillStyle=i<p.hp?color:'#ffffff33';ctx.fillRect(60+90*i,73,84,12);
      }
      map.needsUpdate=true;
    }
    const pos=group.position;
    const delta=Math.hypot(pos.x-p.x,pos.z+p.d);
    const ease=!group.visible||delta>3?1:1-Math.exp(-dt*21);
    group.visible=!!p.hp;
    pos.x+=(p.x-pos.x)*ease;pos.z+=(-p.d-pos.z)*ease;
    stride+=delta*ease*4;
    const step=Math.sin(stride)*Math.min(1,delta*6);
    pos.y=floorAt(pos.x,-pos.z)+.04*Math.abs(step);
    group.rotation.y=-p.yaw;
    feet[0].rotation.x=step*.65;feet[1].rotation.x=-step*.65;
    fabric.emissiveIntensity=p.dash?1.9:p.shield?.85:.16;
    ring.scale.setScalar(p.dash?2.2:p.shield?1.42:1);
  }
  group.visible=false;
  return {group,update};
}

export function arenaView(scene,radar){
  const root=new T.Group(),avatars=new Map();
  root.add(outline());scene.add(root);
  const ctx=radar.getContext('2d');
  function draw(state,me,yaw,dt){
    ctx.clearRect(0,0,288,180);
    for(const avatar of avatars.values())avatar.present=false;
    for(const p of state.players){
      if(p.id!==me){
        if(!avatars.has(p.id)){
          const avatar=traveller(p.id);
          avatars.set(p.id,avatar);root.add(avatar.group);
        }
        const avatar=avatars.get(p.id);
        avatar.present=true;avatar.update(p,dt);
      }
      if(!p.hp)continue;
      ctx.save();ctx.translate(144+p.x*12,24-p.d*12);
      ctx.fillStyle=colors[p.id];ctx.strokeStyle='#192035';ctx.lineWidth=3;
      ctx.beginPath();
      if(p.id===me){
        ctx.rotate(yaw);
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
    for(const mat of materials){mat.map?.dispose();mat.dispose();}
  }
  return {draw,dispose};
}
