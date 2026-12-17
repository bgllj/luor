import * as T from 'three';
import {entrance,lanes,college,pool,portal,avenueTrees} from './west-axis.js';
import {deck,offset} from './campus.js';
const {PI,cos,sin,abs,sqrt}=Math;
const chalk=0xeee1c9,rose=0xd5b8a3,trim=0xc6a68d,iron=0x343743;
const semicircle=new T.CircleGeometry(.5,24,0,PI);
const surround=new T.RingGeometry(.429,.5,24,1,0,PI);
// Use a transparent lettering layer so individual stone courses remain visible behind the name.
function inscription({mesh,canvas},x,y,d,w,h,vertical=false,angle=0){
  const W=vertical?192:1536,H=vertical?1152:256;
  const map=canvas(W,H,c=>{
    if(vertical){c.fillStyle='#faf7ef';c.fillRect(0,0,W,H);c.strokeStyle='#c5b9a6';c.lineWidth=5;c.strokeRect(4,4,W-8,H-8);}
    c.font=(vertical?'bold 140px ':'bold 194px ')+ 'KaiTi,STKaiti,Songti SC,SimSun,serif';
    c.fillStyle='#211916';c.shadowColor='#edceae';c.shadowBlur=1;c.shadowOffsetY=1;
    c.textAlign='center';c.textBaseline='middle';
    [...college].forEach((ch,i)=>c.fillText(ch,vertical?W/2:W*(i+.5)/6,vertical?H*(i+.51)/6:H*.52));
  });
  const label=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  label.position.set(x,deck+y,-d);label.rotation.y=angle;
}
// The front is a three-bay loggia. Leave the central six metres open for the lobby.
export function academyFacade(lib,r){
  const {box,add,stone,glass,steel,light}=lib;
  const {w,h,a,height:H,open}=r;
  function block(u,y,v,W,Y,D,col=chalk,m=stone,lod=0){
    const [x,d]=offset(r,u,v);box(m,col,x,y,d,W,Y,D,a,lod);
  }
  const edge=-h/2;
  function arch(u,bottom,z,width,height,front=a){
    const spring=bottom+height-width/2;
    const [x,d]=offset(r,u,z);
    const plane=(geo,y,gap,size,material,col)=>add(geo,material,col,x+sin(front)*gap,y,d-cos(front)*gap,size,size,1,front);
    const beam=(x0,y,gap,W,Y,D,col,m=stone,range=0)=>box(m,col,x+x0*cos(front)+sin(front)*gap,y,d+x0*sin(front)-cos(front)*gap,W,Y,D,front,range);
    const jamb=width*.074;
    beam(0,(bottom+spring)/2,.07,width,spring-bottom,.12,0x2b4355,glass);
    plane(semicircle,spring,.141,width,glass,0x354a5b);
    plane(surround,spring,.19,width*1.135,stone,chalk);
    for(const side of [-1,1])beam(side*width/2,(spring+bottom)*.5,.17,jamb,spring-bottom,.25,chalk);
    for(let j=-1;j<=1;j++){
      const end=spring+width*.5*sqrt(1-j*j*.25);
      beam(j*width*.25,(bottom+end)/2,.155,.064,end-bottom,.058,iron,steel,165);
    }
    for(const y of [spring,bottom+(spring-bottom)*.46])beam(0,y,.155,width,.085,.06,iron,steel,165);
    beam(0,bottom,.15,width+.36,.18,.54,chalk);
  }
  for(const s of [-1,1]){
    for(let j=0;j<4;j++)arch(s*w/2.001,.85+j*3.62,-h*.32,1.72,2.85,a+s*PI/2);
    for(const [v,turn] of [[edge,a],[-edge,a+PI]]){
      for(let j=0;j<(open?2:5);j++){
        const u=s*(open?12.6+4.2*j:2.16+j*4.4);
        for(let i=0;i<(open?6:4);i++)arch(u,1+i*4,v,1.91,2.76,turn);
      }
    }
    block(s*(w/2-.62),H*.5,edge-.17,1.22,H,.51);
  }
  for(const [y,t,depth] of [[.49,.94,.39],[4.02,.23,.46],[H-3.55,.24,.51],[H-.47,.44,.9],[H,.28,1.22]]){
    // Split lower cornices at the through-lobby; neither people nor orbs should hit a decorative slab.
    if(open&&y<6){
      for(const s of [-1,1])block(s*(w+depth+6.4)/4,y,0,(w+depth-6.4)/2,t,h+depth,y<1?0xb99f83:chalk);
    }else block(0,y,0,w+depth,t,h+depth,y<1?0xb99f83:chalk);
  }
  block(0,H+.28,0,w,.34,h,0x948176);
  if(!open)return;
  for(const u of [-6.2,0,6.2])arch(u,6.12,edge,5.66,14.35);
  for(const u of [-9.6,-3.15,3.15,9.6]){
    block(u,13.81,edge-.65,.73,15.66,1.28);block(u,21.35,edge-.7,1.04,.53,1.48);
    block(u,6.42,edge-.7,1.02,.62,1.5);
  }
  for(const s of [-1,1]){
    block(s*7,2.86,edge-3.55,.5,5.72,.5);block(s*7,.34,edge-3.55,.87,.69,.87,trim);
    block(s*10.12,23.66,edge-.3,1.8,5,1.6);block(s*10.12,26.4,edge-.3,2.38,.44,2.11);
    for(let i=0;i<4;i++)block(s*(12.65+i*1.2),24.32,edge-.14,.51,1,.38,0x65574c);
  }
  block(0,5.82,edge-2.02,15.65,.26,4.04,0xa48d72);block(0,5.58,edge-3.95,15.28,.055,.11,0xffe3a5,light);
  block(0,22.76,edge-.75,20.4,2.65,1.65);block(0,24.2,edge-.84,21.1,.33,1.95);
  inscription(lib,r.x,22.85,r.d+edge-1.61,11.4,1.76);
}
function guardian(lib,x,d,side){
  const {box,ball,stone,ao}=lib;
  const jade=0xe5e0ce,shadow=0xbebaa9;
  const form=(u,y,v,w,h,l,col=jade)=>ball(stone,col,x+u*side,y,d+v,w,h,l,0,118);
  ao(x,d,3.7,3.7);
  for(const [y,w,h,c] of [[.12,2.12,.24,trim],[.3,1.95,.15,jade],[.55,1.76,.38,shadow],[.79,2,.13,jade],[.93,2.1,.15,chalk]])box(stone,c,x,y,d,w,h,w);
  form(0,1.55,.18,1.23,1.34,1.48);form(0,1.98,-.16,1.13,1.32,1.15);
  for(const s of [-1,1]){
    form(.42*s,1.36,.34,.75,.72,.95);form(.33*s,1.44,-.45,.37,.92,.4);
    form(.35*s,1.12,-.65,.46,.25,.59);form(.47*s,2.85,-.26,.31,.38,.26);
    form(.235*s,2.63,-.819,.27,.2,.14,shadow);form(.21*s,2.63,-.87,.092,.112,.1,0x6e675d);
    form(.235*s,2.76,-.785,.39,.11,.17);form(.19*s,2.4,-.84,.41,.29,.32);
    for(let j=0;j<3;j++)form(s*.342+(j-1)*.098,1.115,-.902,.115,.12,.14);
  }
  form(0,2.56,-.4,1.13,1.02,.93);form(0,2.31,-.71,.62,.28,.51,shadow);
  form(0,2.5,-.985,.28,.17,.13,0x9f9886);form(0,2.18,-.81,.58,.18,.33);
  for(let j=0;j<15;j++){
    const a=j*2*PI/15;form(cos(a)*.59,2.56+sin(a)*.55,-.33,.32,.32,.34,0xd9d4c2);
    form(cos(a)*.57,2.56+sin(a)*.55,-.49,.15,.15,.11);
  }
  form(-.63,1.28,-.44,.53,.53,.53,shadow);
}
function gateway(lib){
  const {box,ball,stone,glass,steel,light,ao,canvas,rand}=lib;
  const texture=canvas(512,512,c=>{
    c.fillStyle='#f4eee9';c.fillRect(0,0,512,512);
    for(let i=0;i<17500;i++){
      c.fillStyle=rand()<.46?'#653e3624':'#ffffffc9';c.fillRect(rand()*512,rand()*512,rand()*2.6+.5,rand()*1.7+.55);
    }
    for(let i=0;i<32;i++){c.fillStyle='#705b4a05';c.fillRect(rand()*512,0,rand()*13,512);}
  });
  const granite=new T.MeshStandardMaterial({map:texture,roughness:.76,bumpMap:texture,bumpScale:.026});
  const {d,pier,soffit,top,width,depth}=portal;
  function slab(x,y,z,w,h,l,c=rose){box(granite,c,x,y,z,w,h,l);}
  for(const r of entrance){
    const {kind,x,d:z,w,h,height:H,base}=r;
    switch(kind){
    case 'pier':case 'post':
      slab(x,H/2,z,w,H,h);ao(x,z,w*2.3,h*2.1);
      for(const [y,thick,border] of [[.2,.4,.26],[.54,.24,.18],[1.19,.11,.12],[H-.41,.2,.22],[H,.16,.48]])slab(x,y,z,w+border,thick,h+border,trim);
      for(let y=1.9;y<H-.53;y+=.8)slab(x,y,z,w+.011,.019,h+.012,0xaf9380);
      for(const s of [-1,1])slab(x+s*(w/2-.19),H*.5,z,.22,H,h+.128,0xdec4ae);
      break;
    case 'lintel':case 'sideBeam':
      slab(x,(base+H)/2,z,kind==='lintel'?w-2*width:w,H-base,h);
      slab(x,H-.23,z,w+.36,.16,h+.3,trim);slab(x,H,z,w+.74,.19,h+.6,0xdfc6b1);
      if(kind==='lintel'){
        slab(x,H+.17,z,w+.5,.15,h+.43,0xb29985);
        for(let i=-7;i<=7;i++)for(const s of [-1,1])slab(i*1.03,(base+H)/2,z+s*(h/2+.005),.016,H-base-.4,.017,0xb69b86);
        for(let j=-3;j<=3;j++)slab(x,base-.017,z+j,w-.5,.06,.034,trim);
        for(let j=-6;j<=6;j+=2)for(const k of [-2,0,2]){
          box(steel,iron,j,base-.047,z+k,.34,.062,.34);box(light,0xffe6b7,j,base-.081,z+k,.22,.034,.22);
        }
      }break;
    case 'kiosk':
      slab(x,.48,z,w,.96,h);box(glass,0x476071,x,1.92,z,w,2.1,h);
      for(const s of [-1,1])for(const t of [-1,0,1])box(steel,iron,x+s*w*.5,1.92,z+t*h*.5,.09,2.15,.09);
      for(const s of [-1,1]){
        for(const y of [1.02,2.51,2.91])box(steel,iron,x,y,z+s*(h/2+.02),w,.09,.09);
        box(steel,iron,x,1.97,z+s*(h/2+.02),.09,2.05,.09);
        box(steel,iron,x+s*(w/2+.01),2.51,z,.09,.09,h);
      }
      slab(x,3.13,z,w+.21,.36,h+.21);break;
    case 'screen':
      slab(x,H/2,z,w,H,h);slab(x,H,z,w+.22,.22,h+.24,trim);
      for(const s of [-1,1]){
        slab(x,2.41,z+s*.565,w-1.1,3,.15,0xead4bb);
        slab(x,.49,z+s*.56,w,.36,.22,trim);
        for(let j=0;j<32;j++){
          const y=1.53+.57*sin(j*.21)+.85*sin(PI*j/32);
          slab(x+(j-15.5)*.35,1.27+y*.35,z+s*.67,.32,y*.7,.24,0xd7bda5);
        }
      }break;
    case 'iron':
      for(let j=0;j<=10;j++){
        const y=H-.47*sin(j*.157);box(steel,iron,x+(j-5)*.157,y/2,z,.066,y,.13);
        ball(steel,0xb69250,x+(j-5)*.157,y,z,.107,.14,.107);
      }
      for(const y of [.25,1.14,2.7,3])box(steel,iron,x,y,z,w,.088,.17);break;
    case 'lion':guardian(lib,x,z,Math.sign(x));break;
    }
  }
  for(const s of [-1,1]){
    slab(s*pier,(soffit+top)/2,d,width,top-soffit,2.6,0xd8bba8);
    slab(s*pier,top-.18,d,width+.34,.18,depth+.4,trim);
  }
  inscription(lib,0,8.97,d-depth/2-.048,13.45,2.23);
  inscription(lib,0,8.97,d+depth/2+.048,13.45,2.23,false,PI);
  slab(pier,6.06,d-3.78,1.12,6.17,.17,0xa59387);
  inscription(lib,pier,6.06,d-3.88,1.05,6.12,true);
}
function avenue(lib){
  const {mesh,box,add,pole,ball,stone,steel,light,asphalt,ao,env,canvas,rand}=lib;
  // A continuous, UV-mapped swept strip keeps the outside kerb on the curve.
  function ribbon(points,left,right,y,col,mat){
    const coords=[],uv=[],idx=[];
    let length=0;
    for(let i=0;i<points.length;i++){
      const [x,d]=points[i],[ax,az]=points[Math.max(0,i-1)],[bx,bz]=points[Math.min(points.length-1,i+1)];
      const a=Math.atan2(bx-ax,bz-az);
      length+=Math.hypot(x-ax,d-az);
      for(const t of [left,right]){coords.push(x+t*cos(a),deck+y,-d+t*sin(a));uv.push(t*.32,length*.32);}
      const k=i*2;if(i)idx.push(k-2,k-1,k,k,k-1,k+1);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const m=mat.clone();m.color.setHex(col);mesh(g,m);
  }
  for(const {points,width} of lanes){
    const half=width/2;
    ribbon(points,-half-2.6,half+2.6,.059,0xc7b69c,asphalt);
    ribbon(points,-half,half,.073,0x77747a,asphalt);
    for(const s of [-1,1]){
      const bend=points.length>2;
      if(!bend||s===Math.sign(points[0][0])){
        ribbon(points,s*half-.11,s*half+.11,.1,0xd2c6ae,stone);
        ribbon(points,s*(half-.35)-.046,s*(half-.35)+.046,.084,0xf4ebd7,stone);
      }
    }
  }
  // The granite forecourt sits above the coastal boardwalk.
  box(asphalt,0xc4b6a9,0,.024,-481.3,71,.07,29);
  for(let i=-15;i<=15;i++)box(stone,0x968780,2*i,.062,-481.5,.023,.005,29,0,79);
  for(let i=0;i<16;i++)box(stone,0x968780,0,.063,-466-2*i,61,.005,.024,0,79);
  for(const s of [-1,1]){
    box(asphalt,0x867167,s*6.8,.066,-479,.31,.011,22);
    box(asphalt,0xc8b99d,s*14.3,.011,-451.45,4,.08,25);
    box(asphalt,0xc8b99d,s*25.4,.007,-441.4,19,.08,3.5);
    box(asphalt,0xc8b99d,s*27,.007,-423,17,.08,2.6);
  }
  // Low planting around the approach to the circular basin keeps the sightline open.
  const island=new T.CircleGeometry(1,64);island.rotateX(-PI/2);
  add(island,stone,0xb6a38c,0,.099,pool.d,10.22,1,10.22);
  add(island,stone,0xbcae9c,0,.105,pool.d,9.85,1,9.85);
  const canopy=canvas(256,256,c=>{
    for(let j=0;j<70;j++){
      const theta=rand()*PI*2,r=sqrt(rand())*96,X=128+r*cos(theta),Y=128+r*sin(theta);
      for(let i=0;i<60;i++){
        const a=rand()*PI*2,t=rand()*27;
        c.fillStyle=`hsl(53 27% ${46+rand()*52}%)`;c.beginPath();
        c.ellipse(X+cos(a)*t,Y+sin(a)*t,1.4+rand()*4,1+rand()*2.8,a,0,PI*2);c.fill();
      }
    }
  });
  const leaf=new T.MeshLambertMaterial({map:canopy,side:T.DoubleSide,alphaTest:.39,emissive:0x191508});
  leaf.onBeforeCompile=s=>{
    s.uniforms.elapsed=env.elapsed;
    s.vertexShader='uniform float elapsed;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      transformed.x+=.027*sin(elapsed*1.4+instanceMatrix[3].x+position.y*2.)*(.5+position.y);`);
  };
  const card=new T.PlaneGeometry();
  for(const {x,d,kind,height:H} of avenueTrees){
    const gold=kind==='ginkgo',R=gold?3.18:3.9;
    pole(stone,0x60442e,x,H*.32,d,.55,H*.64,.55);ao(x,d,7,6);
    for(let j=0;j<12;j++){
      const a=j*2.4,level=j/11,dist=R*(1-.67*level),u=x+dist*cos(a),v=d+dist*sin(a),y=H*(.43+.5*level);
      pole(stone,0x634633,x+dist*.5*cos(a),y-1.27,d+dist*.5*sin(a),.15,Math.hypot(2.56,dist),.14,a,132,0,-Math.atan2(dist,2.56));
      const palette=gold?[0xfbbe26,0xffd334,0xd9a923,0xdec546]:[0x729437,0x426b32,0x7b9b39,0x5d8030];
      const col=palette[Math.floor(rand()*4)],size=(gold?4.85:5.7)*(1-level*.2);
      add(card,leaf,col,u,y,v,size,size,1,a,0,.29);
      add(card,leaf,col,u,y,v,size,size*.85,1,a+PI/2,126,-.65);
      add(card,leaf,col,u,y,v,size,size,1,a+.66,126,1.35);
    }
  }
  const petal=new T.IcosahedronGeometry(.5,0);
  for(let i=0;i<460;i++){
    const x=(rand()-.5)*16,d=-369+rand()*16;
    if(abs(x)<1.7)continue;
    add(card,leaf,i%4?0x89a245:0xbfa655,x,.165,d,.66,.29,1,i*2.4,68,-.41);
  }
  for(const {x,d,kind,w,h,height:H} of entrance){
    const s=Math.sign(x);
    if(kind==='streetlight'){
      pole(steel,0xd6d6cc,x,3.1,d,.145,6.2,.145);pole(steel,iron,x,.37,d,.28,.74,.28);
      box(steel,chalk,x-s*.91,6.35,d,2.06,.12,.15,0,0,0,-s*.25);
      ball(steel,0x315781,x-2.13*s,6.6,d,1.31,.29,.48);ball(light,0xffdfac,x-2.13*s,6.5,d,1,.17,.4);
    }
    if(kind==='flagpole'){
      pole(steel,0xc3b6a8,x,H/2,d,.17,H,.17);ball(steel,0xcfad63,x,H,d,.25,.25,.25);
      if(!x)box(stone,0xb42d28,x+1.51,H-1.04,d,3,1.88,.045);
    }
    if(kind!=='flowers'&&kind!=='hedge')continue;
    const flowers=kind==='flowers';
    box(stone,flowers?0xc4ab8d:0x5d713e,x,H*.31,d,w,H*.62,h);
    box(stone,0x506c31,x,H*.78,d,w-.13,.23,h-.16);
    ao(x,d,w+1,h+1);
    for(let j=0;j<w*h*(flowers?9:4);j++){
      const X=x+(rand()-.5)*(w-.38),D=d+(rand()-.5)*(h-.38),y=H+rand()*.27;
      add(card,leaf,rand()<.5?0x678c38:0x93ac4b,X,y-.08,D,.74,.52,1,j*2.4,82,-.54);
      if(!flowers)continue;
      const col=[0xf24a46,0xff9076,0xffdae0,0xec335f,0xffcd46][Math.floor(rand()*5)];
      add(petal,stone,col,X,y+.13,D,.175,.139,.18,0,86);
      add(petal,light,0xffb947,X,y+.19,D,.074,.04,.072,0,38);
    }
  }
}
function fountain({root,ao,add,stone,light,mesh,env}){
  const {x,d,r}=pool;
  ao(x,d,r*2+4,r*2+4);
  const drum=new T.CylinderGeometry(.5,.5,1,72);
  const ring=(radius,y,h,c,mat=stone)=>add(drum,mat,c,x,y,d,2*radius,h,2*radius);
  const water=new T.MeshStandardMaterial({metalness:.24,roughness:.19,emissive:0x0a1923});
  water.onBeforeCompile=s=>{
    s.uniforms.elapsed=env.elapsed;
    s.vertexShader='varying vec2 poolXZ;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      poolXZ=(instanceMatrix*vec4(position,1.)).xz-instanceMatrix[3].xz;`);
    s.fragmentShader='varying vec2 poolXZ; uniform float elapsed;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float r=length(poolXZ);
      float shine=pow(.5+.5*cos(r*14.-elapsed*4.+.75*sin(r*32.+elapsed)),6.);
      outgoingLight+=vec3(.23,.26,.29)*shine;
      #include <opaque_fragment>`);
  };
  ring(r,.21,.42,0x716861);ring(r-.12,.445,.05,0xc6b6a0);ring(r-.5,.443,.062,0x41667a,water);
  for(let i=0;i<6;i++){
    const R=6-i*.71,y=.58+i*.17;
    ring(R,y-.094,.18,0x4c5862);ring(R+.03,y,.035,0x8bb3bb,water);
    ring(R-.11,y+.019,.02,0x476476,water);
  }
  const drops=new T.InstancedMesh(new T.SphereGeometry(.042,5,4),new T.MeshBasicMaterial({color:0xd4f5ff,transparent:true,opacity:.8,depthWrite:false}),24*24);
  drops.position.set(x,deck,-d);drops.boundingSphere=new T.Sphere(new T.Vector3(),10);root.add(drops);
  const m=new T.Matrix4();
  return (t,pos,quality)=>{
    drops.visible=Math.hypot(pos.x-x,pos.z+d)<145;
    if(!drops.visible)return;
    const steps=quality==='smooth'?12:24;
    drops.count=steps*24;
    for(let i=0;i<24;i++)for(let j=0;j<steps;j++){
      const a=i*PI/12,u=(j/steps+t*.81+i*.41)%1;
      const radius=i%3===0?1.4+u*5.6:.48+u*1.74;
      const y=1.46+4*u*(1-u)*(i%3?1.12:1.62)-(i%3?0:1)*u;
      m.makeScale(1.1,1.88,1.1);m.setPosition(radius*cos(a),y,radius*sin(a));drops.setMatrixAt(i*steps+j,m);
    }
    drops.instanceMatrix.needsUpdate=true;
  };
}
export function buildEntrance(lib){
  gateway(lib);avenue(lib);return fountain(lib);
}
