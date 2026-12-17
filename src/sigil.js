import {campusHeight} from './campus.js';
import * as T from 'three';
import {chargeRatio} from './arena.js';

const tau=2*Math.PI;
const vec=(...args)=>new T.Vector3(...args);

// Three independently animated layers. Bake the glow into the line art once.
function inscription(layer){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=768;
  const c=canvas.getContext('2d');c.translate(384,384);
  c.strokeStyle=c.fillStyle='#fff';c.lineJoin='round';c.lineCap='round';
  function path(points,w=2,fill=false){
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    if(fill)c.fill();else{c.lineWidth=w;c.stroke();}
  }
  function ring(r,w=2,x=0,y=0){
    c.beginPath();c.arc(x,y,r,0,tau);c.lineWidth=w;c.stroke();
  }
  function repeat(n,fn){
    c.save();for(let i=0;i<n;i++){fn(i);c.rotate(tau/n);}c.restore();
  }
  function star(y,r){
    path([[0,y-r],[r*.23,y-r*.21],[r*.7,y],[r*.23,y+r*.21],[0,y+r],[-r*.23,y+r*.21],[-r*.7,y],[-r*.23,y-r*.21]],0,true);
  }
  if(layer===0){
    ring(337,3);ring(330,1.5);ring(291,3);ring(285);
    repeat(120,i=>path([[0,338],[0,i%5?345:354]],i%5?1.4:3));
    repeat(48,i=>{
      c.save();c.translate(0,310);
      if(i%6===0)star(0,17);
      else{
        // Broken stems, diamonds and cross strokes form a repeating rune border.
        path([[-6,10],[-6,-9],[6,i%2?0:-9],[0,3],[6,10]],2.4);
        if(i%3)path([[-10,2],[1,-3]]);
        if(i%4===1)ring(3,1.6,6,-8);
      }
      c.restore();
    });
    repeat(8,()=>{star(354,25);ring(10,2,0,354);});
  }else if(layer===1){
    ring(271,2);ring(193,2);ring(178,3);
    repeat(8,()=>{
      path([[-192,192],[0,271],[192,192]],2);
      path([[-184,0],[0,264],[184,0]],3.4);
      path([[-181,0],[0,245],[181,0]],1.3);
      ring(14,2,0,212);star(212,12);
    });
    repeat(64,i=>path([[0,178],[0,i%4?185:193]],2));
  }else{
    ring(127,3);ring(113,1.5);
    repeat(6,()=>{
      c.beginPath();c.moveTo(0,64);c.bezierCurveTo(23,104,47,122,0,174);
      c.bezierCurveTo(-47,122,-23,104,0,64);c.stroke();
      star(143,24);
      ring(10,2,0,92);
    });
    ring(60);ring(52,3);
  }
  c.resetTransform();
  c.shadowBlur=10;c.shadowColor='#fff';c.drawImage(canvas,0,0);
  const tex=new T.CanvasTexture(canvas);tex.anisotropy=4;
  return tex;
}

export function glyphMaps(){return [0,1,2].map(inscription);}

const luminous=(color,map=null)=>new T.MeshBasicMaterial({color,map,transparent:true,side:T.DoubleSide,
  blending:T.AdditiveBlending,depthWrite:false,fog:false});

export function circle(maps){
  const root=new T.Group();
  const rings=maps.map((map,i)=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(2,2),luminous([0xffca72,0x50eaff,0xffeca8][i],map));
    mesh.position.z=i*.036;root.add(mesh);return mesh;
  });
  const dust=new T.InstancedMesh(new T.OctahedronGeometry(.009),luminous(0x9dffff),56);
  dust.frustumCulled=false;root.add(dust);
  const obj=new T.Object3D();
  function update(time,q,release=0){
    root.visible=q>0||release>0;
    if(!root.visible)return;
    rings.forEach((r,i)=>{
      r.rotation.z=time*[.36,-.65,.91][i]+q*.63;
      r.material.opacity=release||Math.min(.96,q*3.4-i*.4);
      r.visible=r.material.opacity>0;
      r.scale.setScalar(.75+.25*q+release*.16);
    });
    dust.material.opacity=Math.min(1,q*3+release);
    for(let i=0;i<dust.count;i++){
      const u=(i*.618+time*.54)%1,a=i*2.4+time*.51,r=1.09-u*.83;
      obj.position.set(r*Math.cos(a),r*Math.sin(a),.1*Math.sin(i+time));
      obj.rotation.z=a;obj.scale.set(3,1,1).multiplyScalar(Math.sin(u*Math.PI));
      obj.updateMatrix();dust.setMatrixAt(i,obj.matrix);
    }
    dust.instanceMatrix.needsUpdate=true;
  }
  return {root,update};
}

// World-space effects remain visible to the other players and stop at cover.
export function skyEffects(maps,lightMap){
  const root=new T.Group(),sigil=circle(maps),blast=new T.Group();
  root.add(sigil.root,blast);
  const beams=[.063,.19,.37].map((radius,i)=>{
    const m=new T.Mesh(new T.CylinderGeometry(radius,radius,1,12),luminous([0xffffda,0x53ecff,0x4f82ff][i]));
    blast.add(m);return m;
  });
  const ripple=new T.Mesh(new T.PlaneGeometry(2,2),luminous(0xffc666,maps[0]));
  ripple.rotation.x=-Math.PI/2;
  const flare=new T.Sprite(new T.SpriteMaterial({map:lightMap,color:0x91faff,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false}));
  const shell=new T.Mesh(new T.IcosahedronGeometry(1,1),luminous(0x85eaff));
  shell.material.wireframe=true;
  blast.add(ripple,flare,shell);
  const up=vec(0,1,0),from=vec(),to=vec(),axis=vec();
  function update(p,local,time){
    const q=chargeRatio(p.charge);
    sigil.update(time,local?0:q);
    if(sigil.root.visible){
      sigil.root.position.set(p.x,(p.campus?campusHeight(p.x,p.d):1.44)+p.lift+1.3,-p.d);
      sigil.root.rotation.set(p.pitch,-p.yaw,0,'YXZ');
      sigil.root.translateZ(-1.07);sigil.root.scale.setScalar(.45+1.18*q);
    }
    const b=p.beam;blast.visible=!!b;
    if(!b)return;
    const {origin,end,age}=b,f=age/.64;
    from.set(origin.x,origin.y,-origin.d);to.set(end.x,end.y,-end.d);
    axis.subVectors(to,from);
    if(local)from.addScaledVector(axis,Math.min(.9,1.8/Math.max(.1,axis.length())));
    const len=axis.subVectors(to,from).length();
    axis.normalize();
    beams.forEach((m,i)=>{
      m.position.lerpVectors(from,to,.5);m.quaternion.setFromUnitVectors(up,axis);
      m.scale.set(1-f,len,1-f);m.material.opacity=[1,.42,.16][i]*Math.max(0,1-f*1.72);
    });
    ripple.position.copy(to);ripple.position.y=1.51;ripple.rotation.y=time;
    ripple.scale.setScalar(b.radius*(1-(1-f)**3));ripple.material.opacity=b.absorbed?0:1-f;
    flare.position.copy(to);flare.scale.setScalar(6+f*5);flare.material.opacity=(1-f)**2*2;
    shell.position.copy(to);shell.scale.setScalar((b.absorbed?.7:b.radius)*Math.sqrt(f));
    shell.material.opacity=(1-f)*.6;shell.rotation.y=time;
  }
  return {root,update};
}
