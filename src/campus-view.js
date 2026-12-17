import {buildEntrance} from './west-entrance.js';
import * as T from 'three';
import {roads,paving,buildings,trees,items,deck,terrainHeight as campusHeight,wet,bridges,offset,contains} from './campus.js';
import {architecture,furniture} from './campus-buildings.js';
const {sin,cos,PI,abs,max,min,hypot}=Math;
function canvas(w,h,draw){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  draw(cv.getContext('2d'),w,h);
  const texture=new T.CanvasTexture(cv);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  return texture;
}
function pitch(c,w,h,type){
  c.scale(w/184,h/92);c.lineWidth=.17;c.strokeStyle='#fff6db';
  function line(x,y,X,Y){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();}
  function circle(x,y,r){c.beginPath();c.arc(x,y,r,0,PI*2);c.stroke();}
  function fill(x,y,W,H,color){c.fillStyle=color;c.fillRect(x,y,W,H);}
  if(type!=='track'){
    const n=type==='hoops'?4:2;
    fill(0,0,184,92,'#8b5850');
    for(let i=0;i<n;i++){
      c.save();c.translate(i*184/n,0);c.scale(184/n/28,92/17);
      fill(.4,.45,27.2,16.1,type==='hoops'?'#457c79':'#486f98');
      c.strokeRect(.7,1,26.6,15);line(14,1,14,16);
      if(type==='hoops'){
        circle(14,8.5,1.8);
        for(const x of [.7,21.5]){fill(x,6,5.8,5,'#c58158');c.strokeRect(x,6,5.8,5);circle(x===.7?6.5:21.5,8.5,1.8);}
      }else{c.strokeRect(6,3,16,11);line(6,8.5,22,8.5);}
      c.restore();
    }return;
  }
  fill(0,0,184,92,'#527e64');
  function lap(r,col){c.beginPath();c.arc(134,46,r,-PI/2,PI/2);c.arc(50,46,r,PI/2,PI*1.5);c.closePath();if(col){c.fillStyle=col;c.fill();}c.stroke();}
  lap(45,'#bd5a44');for(let i=1;i<8;i++)lap(45-i*1.22);lap(35.24,'#528457');
  for(let i=0;i<14;i++)fill(39.5+i*7.5,12,7.5,68,i%2?'#64904d':'#749c58');
  c.strokeRect(39.5,12,105,68);line(92,12,92,80);circle(92,46,9.15);
  for(const s of [-1,1]){c.strokeRect(92+s*52.5,25.84,-16.5*s,40.32);c.strokeRect(92+s*52.5,36.84,-5.5*s,18.32);circle(92+s*41.5,46,.24);}
  line(134,81,134,91);c.font='bold 1px sans-serif';c.fillStyle='white';for(let i=0;i<8;i++)c.fillText(i+1,131,81.75+i*1.22);
}
// Instancing per spatial cell, with independent distance limits for facade trim and foliage.
export function buildCampus(root,env,wood,rock){
  let seed=141;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const standard=(opts={})=>new T.MeshStandardMaterial({roughness:.84,...opts});
  const stone=standard(),light=new T.MeshBasicMaterial(),steel=standard({metalness:.24,roughness:.45});
  const grain=canvas(256,256,(c,w,h)=>{
    c.fillStyle='#ebebeb';c.fillRect(0,0,w,h);
    for(let i=0;i<23000;i++){c.fillStyle=rand()<.5?'#65564624':'#ffffffaa';c.fillRect(rand()*w,rand()*h,1+rand()*3,1);}
  });grain.wrapS=grain.wrapT=T.RepeatWrapping;
  function tiling(mat,scale){mat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    #ifdef USE_INSTANCING
      vMapUv=uv*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz))*${scale.toFixed(3)};
    #endif`);};mat.customProgramCacheKey=()=>`grain${scale}`;return mat;}
  const asphalt=tiling(standard({map:grain}),.28),boards=tiling(standard({map:wood}),.34);
  const glass=standard({roughness:.21,metalness:.28});
  glass.onBeforeCompile=s=>{
    s.uniforms.evening=env.evening;
    s.fragmentShader='uniform float evening;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eyeRay=normalize(vViewPosition);
      vec3 skyRay=inverseTransformDirection(reflect(-eyeRay,normal),viewMatrix);
      float horizon=exp(-abs(skyRay.y-.12)*4.);
      float flare=pow(max(0.,dot(skyRay,normalize(vec3(.31,.105,-.95)))),64.);
      vec3 tint=mix(vec3(.095,.19,.33),vec3(.93,.45,.27),horizon*.72)+vec3(1.,.54,.27)*flare;
      outgoingLight=outgoingLight*.47+tint*(.32+.43*pow(1.-abs(dot(eyeRay,normal)),2.))*(1.-.8*evening);
      #include <opaque_fragment>`);
  };
  const boxGeo=new T.BoxGeometry(),poleGeo=new T.CylinderGeometry(.5,.55,1,9),ballGeo=new T.IcosahedronGeometry(.5,1),wheelGeo=new T.TorusGeometry(.46,.045,5,16);
  const parts=new Map(),batches=[],obj=new T.Object3D();
  function add(geo,mat,col,x,y,d,w,H,h,a=0,range=0,tilt=0,roll=0){
    const size=range?84:190,i=Math.floor(x/size),j=Math.floor(d/size);
    const id=[geo.id,mat.id,i,j,range].join(':');
    if(!parts.has(id))parts.set(id,{geo,mat,i,j,size,range,list:[]});
    obj.position.set(x,deck+y,-d);obj.rotation.set(tilt,a,roll,'YXZ');obj.scale.set(w,H,h);obj.updateMatrix();
    parts.get(id).list.push([obj.matrix.clone(),new T.Color(col)]);
  }
  const box=(...args)=>add(boxGeo,...args),ball=(...args)=>add(ballGeo,...args),pole=(...args)=>add(poleGeo,...args),wheel=(...args)=>add(wheelGeo,...args);
  function mesh(geo,mat,mirror=false){const o=new T.Mesh(geo,mat);o.receiveShadow=true;if(mirror)o.layers.enable(1);root.add(o);return o;}
  // Shore and ponds share sea level. Depression with sloped banks avoids a second reflection pass.
  const geo=new T.PlaneGeometry(712,532,356,266);geo.rotateX(-PI/2);geo.translate(0,0,250);
  const p=geo.attributes.position,colors=[],color=new T.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),d=-p.getZ(i),edge=min(340-abs(x),250-abs(d+250));
    const bank=wet(x,d),sand=edge<1||bank||wet(x,d,2);
    let y=campusHeight(x,d);
    if(edge<0){
      const reach=abs(x)<52&&d>0?0:2.4+1.5*sin(x*.09+d*.14)+.79*sin(x*.37-d*.31);
      y=deck+min(0,edge+reach)*.27;
    }
    if(bank)y=wet(x,d,-1.5)?-1.32:-.21;
    p.setY(i,y);color.set(sand?0xd9b483:0x829653).multiplyScalar(.82+.11*sin(x*.22)*cos(d*.16)+rand()*.2);
    colors.push(color.r,color.g,color.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const turf=grain.clone();turf.repeat.set(160,120);turf.needsUpdate=true;
  mesh(geo,standard({map:turf,vertexColors:true}));
  const shade=canvas(64,64,c=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#291928a0');g.addColorStop(.55,'#30203955');g.addColorStop(1,'#21193200');c.fillStyle=g;c.fillRect(0,0,64,64);});
  const shadow=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false});
  const flat=new T.PlaneGeometry();flat.rotateX(-PI/2);
  function ao(x,d,w,h,a=0,y=.095){add(flat,shadow,0xffffff,x,y,d,w,1,h,a,135);}
  for(const r of [...paving,...roads]){
    const {x,d,w,h,a,type}=r;
    if(['track','tennis','hoops','badminton'].includes(type)){
      const map=canvas(type==='track'?2048:1024,type==='track'?1024:256,(c,W,H)=>pitch(c,W,H,type));
      const field=mesh(flat,standard({map}));field.scale.set(w,1,h);field.position.set(x,deck+.084,-d);continue;
    }
    const road=type==='road',y=road?.048:.024;
    if(d===-13){
      for(let k=-w/2;k<w/2;k+=2){const t=campusHeight(k,d)-deck;box(boards,0xb9875b,k+1,t+.015,d,2,.13,h);}
    }else box(type==='wood'?boards:asphalt,road?0x646476:type==='garden'?0x85985c:type==='parking'?0x807d80:0xd5bfa2,x,y-.055,d,w,.11,h,a);
    if(type==='parking')for(let i=-3;i<=3;i++)box(stone,0xffedcd,x+i*4,.043,d-10,.11,.018,7,0,92);
    if(!road)continue;
    for(let k=-w/2+4;k<w/2-1;k+=7){const [X,D]=offset(r,k,0);box(stone,0xf3dca0,X,.062,D,3,.014,.135,a,155);}
    for(const s of [-1,1]){
      const [X,D]=offset(r,0,s*5.46);
      box(asphalt,0xc4b6a7,X,-.01,D,w,.095,1.9,a);
      for(let k=-w/2+1;k<w/2;k+=2){
        const [u,v]=offset(r,k,s*4.54);
        if(!roads.some(o=>o!==r&&contains(o,u,v,.75)))box(stone,0xc9bfb0,u,.073,v,1.94,.125,.28,a,88);
      }
    }
  }
  for(let x=-33;x<=33;x+=3)for(let d=-339;d<=-296;d+=3){
    if(Math.abs(x)>15&&Math.abs(d+320)>18)continue;
    box(stone,0x978574,x,.031,d,2.99,.012,.032,0,78);box(stone,0x978574,x-1.49,.031,d+1.5,.032,.012,3,0,78);
  }
  for(const x of [-221,-78,-14.4,14.4,81,119,192])for(const s of [-1,1])for(let j=-4;j<=4;j++)box(stone,0xf3eada,x+j*.92,.072,-344+s*7,.53,.015,3.7,0,125);
  for(const x of [-80,-39,9,43,78,145,202])pole(steel,0x494757,x,.069,-342,.72,.02,.72,0,75);
  for(const x of [-38,0,38])box(boards,0xb98963,x,-.145,1.8,3.3,.29,5.5);
  for(const r of bridges)box(boards,0xce9969,r.x,-.12,r.d,r.w,.38,r.h);
  // Small rocky islands outside the playable bay.
  for(const [X,D] of [[-214,197],[198,221],[-486,-198],[537,-364],[305,-678]]){
    for(let i=0;i<32;i++){
      const w=18+rand()*32,u=(rand()-.5)*116,v=(rand()-.5)*58,H=(1-Math.abs(u)/72)*w;
      ball(stone,0x665a60,X+u,-3,D+v,w,H,w*.82,rand()*PI);
      ball(stone,0x46573f,X+u,H*.24,D+v,w*.83,H*.61,w*.72,rand()*PI);
    }
  }
  const lib={root,rand,mesh,canvas,add,box,ball,pole,wheel,ao,stone,light,steel,glass,boards};
  architecture(lib);const animate=furniture(lib);
  const leafMap=canvas(128,128,c=>{
    for(let i=0;i<1300;i++){
      const u=rand()*2-1,v=rand()*2-1;
      if(u*u+v*v>.83+rand()*.16)continue;
      c.fillStyle=`hsl(54 17% ${55+rand()*45}%)`;c.beginPath();c.ellipse(64+58*u,64+58*v,2+rand()*4,1+rand()*2,rand()*PI,0,2*PI);c.fill();
    }
  });
  const leaves=new T.MeshLambertMaterial({map:leafMap,side:T.DoubleSide,alphaTest:.34});
  leaves.onBeforeCompile=s=>{s.uniforms.elapsed=env.elapsed;s.vertexShader='uniform float elapsed;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed.x+=.037*sin(elapsed*1.8+instanceMatrix[3].x+position.y*1.8)*(.6+position.y);`);};
  const card=new T.PlaneGeometry();
  for(const {x,d,height:H,kind,avenue} of trees){
    if(avenue)continue;
    const z=campusHeight(x,d)-deck,col=kind==='pink'?0xffb6b6:kind==='gold'?0xe8b63a:rand()<.5?0x658443:0x426846;
    ao(x,d,6.5,5,0,z+.092);pole(stone,0x684637,x,z+H*.32,d,.42,H*.64,.42);
    for(let i=0;i<3;i++){
      const a=2*PI*i/3+rand()*.3;
      pole(stone,0x735541,x+.6*cos(a),z+H*.48,d+.6*sin(a),.2,H*.38,.2,a,92,0,-.52);
      const X=x+1.1*cos(a),D=d+1.1*sin(a),Y=z+H*(.69+i*.073);
      add(card,leaves,col,X,Y,D,H*.71,H*.56,1,a,0,.18);
      add(card,leaves,col,X,Y,D,H*.59,H*.58,1,a+PI/2,107,-.5);
      if(i===1)add(card,leaves,col,x,Y+.4,d,H*.74,H*.76,1,a,0,-1.42);
    }
    for(let i=0;i<4;i++)add(card,leaves,0x8eae54,x+rand()*2-1,z+.2,d+rand()*2-1,.94,.55,1,rand()*PI,48);
  }
  for(let i=0;i<530;i++){
    const s=rand()<.5?1:-1,along=rand()<.54,x=along?rand()*692-346:s*(343+rand()*6),d=along?(-250+s*(254+rand()*6)):-500*rand();
    if(abs(x)<52&&d>0)continue;
    const size=.3+rand()**2*3.8;ball(stone,0x746560,x,-1.48,d,size*1.5,size,size*1.2,rand()*PI,185);
  }
  const updateWest=buildEntrance({...lib,flat,asphalt,env});
  for(const {geo,mat,i,j,size,range,list} of parts.values()){
    const b=new T.InstancedMesh(geo,mat,list.length);
    list.forEach(([matrix,col],index)=>{b.setMatrixAt(index,matrix);b.setColorAt(index,col);});
    if(!range&&mat!==shadow)b.layers.enable(1);
    b.castShadow=mat!==shadow&&mat!==light&&(!range||range>90);b.receiveShadow=true;b.computeBoundingSphere();root.add(b);
    if(range)batches.push({b,x:(i+.5)*size,d:(j+.5)*size,range});
  }
  parts.clear();
  return (t,pos,quality,battle)=>{
    const density=quality==='smooth'?.53:quality==='ultra'?1.55:1;
    for(const {b,x,d,range} of batches)b.visible=hypot(pos.x-x,pos.z+d,pos.y)<range*density+60;
    animate(t,pos);updateWest(t,pos,quality,battle);
  };
}
