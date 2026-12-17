import {buildCampus} from './campus-view.js';
import * as T from 'three';
import {weatherMaterial} from './weather';
import {waterTown} from './village';
import {hasTown,HEIGHT, docks, shoals, coast as shoreline} from './explore';
import {buildShore} from './shore';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const pi=Math.PI, sin=Math.sin, cos=Math.cos;
export const LENGTH=docks[0].end;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
let seed=859;
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
const between=(lo,hi)=>lo+(hi-lo)*rand();
function tex(w,h,draw) {
  const cv=document.createElement('canvas'); cv.width=w;cv.height=h;
  draw(cv.getContext('2d'),w,h);
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return t;
}
function halo(star) {
  return tex(256,256,c=>{
    const gradient=c.createRadialGradient(128,128,0,128,128,128);
    [[0,1],[.055,.91],[.15,.41],[.29,.16],[.58,.054],[1,0]].forEach(([q,a])=>gradient.addColorStop(q,'rgba(255,255,255,'+a+')'));
    c.fillStyle=gradient;c.fillRect(0,0,256,256);
    if(star){
      c.fillStyle='#fff';c.beginPath();c.moveTo(128,10);
      c.quadraticCurveTo(132,123,206,128);c.quadraticCurveTo(132,133,128,246);
      c.quadraticCurveTo(124,133,50,128);c.quadraticCurveTo(124,123,128,10);c.fill();
    }
  });
}
function ropeTexture(){
  const t=tex(128,128,(ctx,w,h)=>{
    ctx.fillStyle='#281815';ctx.fillRect(0,0,w,h);
    for(let i=-2;i<=5;i++){
      const x=i*32,gr=ctx.createLinearGradient(x,0,x+32,0);
      gr.addColorStop(0,'#412719');gr.addColorStop(.22,'#946d46');gr.addColorStop(.6,'#f7dbac');gr.addColorStop(.97,'#856043');
      ctx.save();ctx.transform(1,0,.5,1,0,0);ctx.fillStyle=gr;ctx.fillRect(x,0,31,128);
      for(let j=0;j<65;j++){ctx.fillStyle=rand()>.5?'#46221555':'#fff4cb66';ctx.fillRect(x+rand()*32,rand()*130,rand()*1.5,between(4,65));}
      ctx.restore();
    }
  });t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
const coat=(color,opts={})=>new T.MeshPhongMaterial({color,specular:0x171411,shininess:16,...opts});
const matte=(color,opts={})=>new T.MeshLambertMaterial({color,...opts});
function mesh(parent,g,m,reflect=true) {
  const a=new T.Mesh(g,m); if(reflect)a.layers.enable(1);
  parent.add(a);return a;
}
// Merge static objects by surface. Their colour variations are baked per vertex.
function batch(parent) {
  const bins=new Map();
  function add(g,m,x,y,z,rot=[0,0,0],scale=[1,1,1],tint=1) {
    if(g.index) g=g.toNonIndexed();
    g.scale(...scale); g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(x,y,z);
    if(m.vertexColors){
      const t=tint.isColor?tint:new T.Color(tint,tint,tint);
      const colors=new Float32Array(g.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3)t.toArray(colors,i);
      g.setAttribute('color',new T.BufferAttribute(colors,3));
    }
    if(!bins.has(m))bins.set(m,[]);bins.get(m).push(g);
    return g;
  }
  const box=(m,x,y,z,w,h,d,r,shade)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,r,undefined,shade);
  const cyl=(m,x,y,z,top,base,h,N=16,r,shade)=>add(new T.CylinderGeometry(top,base,h,N),m,x,y,z,r,undefined,shade);
  function tube(m,points,r,n=12,s=7,repeat=1){
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(points),n,r,s,false), uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*repeat);
    add(g,m,0,0,0);
  }
  function flush(shadow=false,reflect=true){
    for(const [mat,parts] of bins) {
      const a=mesh(parent,mergeGeometries(parts),mat,reflect);
      a.castShadow=a.receiveShadow=shadow;
      parts.forEach(g=>g.dispose());
    }
    bins.clear();
  }
  return {box,cyl,tube,add,flush};
}

function ridgeTexture(layer){
  const w=6144,h=420,scale=w/(2*pi);
  const ph=Array.from({length:20},()=>rand()*6.28);
  function ridge(a) {
    let f=0;
    for(let i=0;i<11;i++)f+=sin(Math.round(10*Math.pow(2.12,i))*a+ph[i])*.58**i;
    const dist=Math.abs(a-.302);
    const edge=T.MathUtils.smoothstep(dist,[.131,.27,.5][layer],[.86,1.01,1.28][layer]);
    const line=[.014,.015,.007][layer]+[.137,.109,.079][layer]*edge;
    return scale*line*(1.+f*.22)*T.MathUtils.smoothstep(dist,[.127,.313,.548][layer],[.267,.525,.726][layer]);
  }
  const t=tex(w,h,ctx=>{
    const img=ctx.createImageData(w,h);
    for(let x=0;x<w;x++){
      const a=pi-x/scale,top=ridge(a);
      if(top<.2)continue;
      const treeScale=Math.min(1,top*.07);
      const far=layer!==2;
      let line=top+treeScale*rand()*[.8,3,8.4][layer];
      for(let y=0;y<line;y++){
        const j=(x+(h-1-y)*w)*4;
        const q=x+.23*y+3.9*sin(.078*x-.029*y)+sin(.134*y);
        const v=sin(q*.138+y*.039)+.61*cos(q*.31+1.6*sin(q*.14)+y*.045)+.36*sin(.65*q)+.15*cos(q*1.6);
        const k=sin(x*.0073+.1*v+.03*y)+sin(x*.028+y*.023)+.37*sin(.052*q+v*.31);
        const shade=123+v*1.24+k*2.9+rand()*(far?4:13)+16*(1-y/line);
        img.data[j]=shade;img.data[j+1]=shade;img.data[j+2]=shade;img.data[j+3]=255;
      }
    }
    ctx.putImageData(img,0,0);
  });
  t.colorSpace=T.NoColorSpace;
  return t;
}
function headlands(scene,env){
  const layers=[];
  for(let i=0;i<3;i++) {
    const map=ridgeTexture(i), R=[1100,740,455][i];
    const m=new T.ShaderMaterial({
      uniforms:{...env,surface:{value:map},dusk:{value:0},layer:{value:i}},
      side:T.BackSide,
      vertexShader:`
        varying vec2 vUv;
        varying vec3 world;
        void main(){ vUv=uv;world=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.); }
      `,
      fragmentShader:`
        varying vec2 vUv;
        varying vec3 world;
        uniform sampler2D surface;
        uniform float layer,dusk,weather,elapsed;
        void main(){
          bool rain=weather>1.5;
          vec2 uv=vUv;
          if(weather>.5){
            float stretch=rain?1.62:1.43;
            uv.x=fract(uv.x+(rain?.035:-.012)*sin(12.566*uv.x+layer)+.018*layer);
            uv.y=uv.y/stretch;
          }
          vec4 ridge=texture2D(surface,uv);
          if(ridge.a<.47) discard;
          ridge.r/=ridge.a;
          float sun=dot(normalize(world.xz),vec2(.31,-.951));
          float nearSun=pow(max(0.,sun),5.);
          vec3 color=mix(vec3(.60,.328,.361),vec3(.115,.083,.146),layer*.5);
          color+=vec3(.35,.134,.009)*nearSun;
          color+=vec3(.19,.105,.074)*exp(-vUv.y*11.)*(1.-.22*layer);
          color+=vec3(.2,.2,.21)*(ridge.r-.5)*1.47;
          vec3 night=vec3(.15,.111,.202)-layer*vec3(.052,.039,.061);
          if(weather<.5){
            float veil=exp(-max(0.,vUv.y)*10.)*(.56-.135*layer);
            color=mix(color,vec3(.99,.54,.32)*(.66+.34*nearSun),veil);
          }
          color=mix(color,night,pow(dusk,1.45));
          if(weather>.5){
            float f=layer/2.;
            float fog=sin(uv.x*119.+elapsed*.063+f*13.)*.027+sin(uv.x*303.+elapsed*.1)*.009;
            float cloud=1.-smoothstep(.01,.156,abs(vUv.y-fog-.039));
            float textureLevel=(ridge.r-.5);
            if(rain){
              color=mix(vec3(.664,.749,.751),vec3(.303,.477,.478),f)+textureLevel*.44;
              color=mix(color,vec3(.833,.887,.867),cloud*(.68-.14*f));
              color=mix(color,vec3(.052,.105,.14)+.074*cloud-.036*f,smoothstep(.1,1.,dusk));
            }else{
              float drifts=smoothstep(.10,.31,uv.y+textureLevel*.77+fog);
              color=mix(vec3(.618,.669,.768),vec3(.186,.275,.399),f)+.38*textureLevel;
              color=mix(color,vec3(.92,.933,.96),drifts*.86);
              color+=cloud*.06;
              color=mix(color,vec3(.07,.105,.184)+drifts*.11-.03*f,smoothstep(.04,1.,dusk));
            }
          }
          gl_FragColor=vec4(pow(max(color,vec3(.001)),vec3(2.2)),1.);
          #include <colorspace_fragment>
        }`
    });
    layers.push(m);
    const g=new T.CylinderGeometry(R,R,R*420/6144*2*pi,160,1,true);
    const a=mesh(scene,g,m);
    a.position.y=R*420/6144*pi-.21;
  }
  return dusk=>layers.forEach(m=>m.uniforms.dusk.value=dusk);
}
function pines(){
  const map=tex(320,640,ctx=>{
    ctx.fillStyle='#e5dee0';ctx.strokeStyle='#e5dee0';
    ctx.beginPath();ctx.moveTo(160,5);ctx.lineTo(168,640);ctx.lineTo(152,640);ctx.closePath();ctx.fill();
    function branch(x,y,len,ang,thickness,depth){
      const dx=Math.cos(ang)*len,dy=Math.sin(ang)*len;
      ctx.lineWidth=thickness;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+dx*.51,y+dy*.7+len*.1,x+dx,y+dy);ctx.stroke();
      if(!depth)return;
      for(let j=0;j<8;j++){
        const f=(j+rand())/8;
        branch(x+dx*f,y+dy*f+f*(1-f)*len*.18,between(.2,.51)*len*(1-f*.6),
          ang+between(.32,1.17)*(j%2===0?1:-1),depth==1?between(2,6):thickness*.53,depth-1);
      }
    }
    for(let j=0;j<149;j++){
      const q=rand();
      const a=between(-.64,.49)+q*.64;
      branch(160,14+q*499,(.19+q*.92)*between(41,145),j%2===0?a:pi-a,between(3,7),2);
    }
  });
  return matte(0x17232b,{map,vertexColors:true,side:T.DoubleSide,alphaTest:.43});
}

function stone(b,mat,x,y,z,w,h,d,tint=1,complex=1){
  const g=new T.DodecahedronGeometry(1,complex),p=g.attributes.position;
  const a=rand()*26,bias=between(-.28,.28);
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i),s=p.getZ(i);
    const disp=1+.13*sin(6*s+a)*cos(u*5-v)+.14*cos(s*3+a)*sin(v*5+2*u);
    p.setXYZ(i,(u+bias*v)*disp,(v+u*.17)*disp,s*disp);
  }
  g.computeVertexNormals();
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.max(1,w*.7),uv.getY(i)*Math.max(1,d*.5));
  b.add(g,mat,x,y,z,[.11,rand()*pi,.08],[w,h,d],tint);
}
function glow(parent,map,color,x,y,z,size,opacity=.8){
  const s=new T.Sprite(new T.SpriteMaterial({map,color,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity,fog:false}));
  s.scale.setScalar(size);s.position.set(x,y,z);s.renderOrder=8;
  s.layers.enable(1);parent.add(s);return s;
}
function island(scene, lightMap, stoneMat) {
  const group=new T.Group();scene.add(group);group.position.set(-44,0,-131);
  const b=batch(group),{box,cyl}=b;
  const wall=matte(0xffefd9),red=matte(0xb13226),dark=matte(0x291f25), green=pines();
  const lamp=new T.MeshBasicMaterial({color:0xffe0a0,fog:false});
  stone(b,stoneMat,-8,-.2,0,25,6.7,15,.77,3);
  cyl(stoneMat,0,2.22,0,5.9,11.4,7.52,14);
  cyl(stoneMat,5.8,1.83,2,5.45,9.77,5.97,12);
  for(let i=0;i<108;i++){
    const x=between(-47,31),z=between(-13,15);
    const falloff=Math.max(0,1-Math.hypot(x+8,z*1.46)/35);
    const h=rand()*2.6+falloff*6;
    stone(b,stoneMat,x,-.7,z,between(1,5),h,between(3,6),between(.51,1.15),0);
    if(x<-10&&rand()<.86){
      const treeH=between(4,10);
      for(let j=0;j<3;j++){
        const H=treeH*between(.7,1.24);
        b.add(new T.PlaneGeometry(H*.56,H),green,x+rand()*3,h+H*.29,z+rand()*2,[0,between(-.28,.75),between(-.11,.11)],undefined,between(.6,1.31));
      }
    }
  }
  for(let i=0;i<4;i++){
    cyl(i%2?red:wall,0,7.2+i*3.25,0,2.8-i*.27,3.07-i*.27,3.26,28);
  }
  cyl(wall,0,18.99,0,1.79,2,1.45,28);
  cyl(dark,0,19.75,0,2.67,1.88,.55,28);
  cyl(dark,0,20.1,0,2.75,2.75,.24,28);
  cyl(lamp,0,21.43,0,1.48,1.48,2.46,18);
  for(let i=0;i<16;i++){
    const a=i*pi/8;
    cyl(dark,2.57*cos(a),20.73,2.57*sin(a),.047,.047,1.18,6);
    if(i%2===0)cyl(dark,1.49*cos(a),21.36,1.49*sin(a),.1,.1,2.52,6);
  }
  b.add(new T.TorusGeometry(2.58,.072,5,30),dark,0,21.28,0,[pi/2,0,0]);
  cyl(dark,0,22.76,0,2,2.1,.27);cyl(red,0,23.55,0,.18,2.04,1.4);
  cyl(dark,0,24.75,0,.045,.14,1.46);
  for(let i=0;i<4;i++){
    const y=8+2.9*i,z=2.93-i*.25;
    box(dark,.4,y,z,.52,1,.31);
    if(i%2===0)box(lamp,.4,y,z+.17,.31,.7,.12);
  }
  for(const [x,y,z,r] of [[6.2,5.81,2,1],[-10,5.78,5,.68]]){
    box(wall,x,y,z,8*r,5*r,5*r);box(dark,x,y+1,z+2.5*r,1.5*r,2*r,.25);
    box(lamp,x+2.4*r,y+1,z+2.5*r,.8*r,.98*r,.26);
    for(const s of [-1,1])box(red,x,y+3*r,z+s*1.28*r,8.65*r,.25*r,3.37*r,[s*.5,0,0]);
    box(wall,x+2.7*r,y+3.9*r,z,.73,2.4,.7);
  }
  b.flush();
  const beam=glow(group,lightMap,0xffbd65,.64,21.55,1.83,13);
  return t=>{beam.material.opacity=.67+1.55*Math.pow(.5+.5*cos(t*1.3),12);};
}

function sailboat(scene,x,z,scale,turn){
  const boat=new T.Group();scene.add(boat);boat.position.set(x,0,z);boat.scale.setScalar(scale);
  const b=batch(boat),{box,tube,cyl}=b;
  const trim=matte(0x352632),hull=matte(0xeee1c1),canvas=matte(0xffe4ba,{side:T.DoubleSide});
  const g=new T.SphereGeometry(1,24,12,0,2*pi,pi*.5,pi*.5);
  b.add(g,trim,0,.59,0,[0,0,0],[4.7,1.18,1.38]);
  b.add(new T.CylinderGeometry(1,.98,.23,26),hull,0,.56,0,[0,0,0],[4.71,1,1.39]);
  box(hull,-.5,.89,0,2.95,.64,1.84);box(trim,-.48,1.02,0,2.68,.18,1.88);
  cyl(trim,.45,6.01,0,.048,.095,11.3,9);
  box(trim,-1.73,1.77,0,4.48,.084,.084);
  for (const s of [1,-1]) {
    const x=.45+s*.11,y=s>0?1.24:1.86,h=s>0?8.6:9.2,w=s*3.88;
    const g=new T.PlaneGeometry(1,1,11,10),p=g.attributes.position;
    for(let i=0;i<p.count;i++) {
      let u=p.getX(i)+.5,v=p.getY(i)+.5;
      p.setXYZ(i,x+u*w*(1-v),y+v*h+u*.45*(1-v),sin(pi*u)*(1-v)*.77);
    }
    g.computeVertexNormals();b.add(g,canvas,0,0,0);
    tube(trim,[V(s*4.3,.64,0),V(.45,11.4,0)],.021,1,5);
  }
  b.flush();
  return t=>{boat.rotation.set(.034*cos(t),turn+.02*sin(t*.3),.032*sin(t*1.4+x));boat.position.y=.11*sin(t*1.55+x);};
}

function pier(scene,wood,normal,lightMap,env,site){
  const root=new T.Group();scene.add(root); root.position.y=HEIGHT;
  const lateral=site.x!==0;
  root.position.set(site.x,HEIGHT,LENGTH-site.end);
  const b=batch(root), {box,cyl,tube}=b;
  const planks=coat(0xffedd9,{map:wood,normalMap:normal,normalScale:new T.Vector2(.63,.63),vertexColors:true,specular:0xb49069,shininess:24});
  const nails=coat(0x483533,{specular:0x595653,shininess:36});
  const beams=coat(0xd3b091,{map:wood,normalMap:normal,vertexColors:true});
  const brass=coat(0x372222,{specular:0x8a6743,shininess:35});
  const rope=matte(0xcbb490,{map:ropeTexture()});
  const flame=new T.MeshBasicMaterial({color:0xffebac});
  weatherMaterial(planks,env,'PATH_SNOW');
  weatherMaterial(beams,env,'TIMBER');
  weatherMaterial(brass,env);
  weatherMaterial(rope,env);
  const halos=[];
  function lantern(x,h,z){
    cyl(brass,x,h+.035,z,.122,.135,.07);
    cyl(brass,x,h+.086,z,.091,.12,.036);
    cyl(flame,x,h+.235,z,.069,.092,.274);
    for(let i=0;i<6;i++){
      const a=i*pi/3;
      cyl(brass,x+.101*sin(a),h+.222,z+.101*cos(a),.009,.009,.3,5);
    }
    cyl(brass,x,h+.385,z,.077,.153,.081,16);
    cyl(brass,x,h+.451,z,.052,.061,.069);
    cyl(brass,x,h+.493,z,.072,.072,.016);
    b.add(new T.TorusGeometry(.084,.007,5,20),brass,x,h+.583,z,[0,.41,0]);
    halos.push(glow(root,lightMap,0xff8628,x,h+.25,z+.132,1.75,.79));
  }
  function post(x,z,lit){
    const h=lit?1.04:between(.93,1.02),r=between(.108,.128);
    const g=cyl(beams,x,(h-2.12)*.5,z,r,r*1.15,h+2.12,16,undefined,between(.59,1.13));
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*1.16,uv.getX(i)*.23);
    cyl(nails,x,.08,z,r*1.08,r*1.08,.095,16);
    cyl(brass,x,h-.025,z,r*1.03,r*1.03,.054);
    for(let k=0;k<4;k++)b.add(new T.TorusGeometry(r*1.035,.022,6,16),rope,x,.723+k*.039,z,[pi*.5+.044,0,0]);
    if(lit)lantern(x,h,z);
  }
  const plankGeometry=lateral?new T.BoxGeometry(3.16,.104,.239):new RoundedBoxGeometry(3.16,.104,.239,1,.009);
  for(let i=lateral?60:-16;i<212;i++) {
    const z=-i*.246,wide=i>=187,w=wide?2.32:1, dy=between(-.004,.004);
    const g=plankGeometry.clone(), p=g.attributes.position,uv=g.attributes.uv;
    const row=Math.floor(rand()*13),shift=rand(),sign=rand()>.5?1:-1;
    for(let j=0;j<p.count;j++)uv.setXY(j,shift+p.getX(j)*sign*w*.239,1-(row+.5+p.getZ(j)/.253)/13);
    b.add(g,planks,between(-.009,.009),-.056+dy,z,[0,0,rand()*.0015],[w,1,1],between(.77,1.25));
    for(const x of [-1.13,1.1])cyl(nails,x+between(-.015,.015),dy-.004,z+between(-.046,.046),.015,.015,.004,7);
  }
  for(const s of [-1,1]){
    box(beams,1.23*s,-.253,lateral?-33.2:-24,.206,.31,lateral?37.3:55.6);
    const x=s*1.496;
    for(let i=lateral?4:0;i<=14;i++){
      const z=-2.92-i*3.09;
      post(x,z,(i+(s>0?2:0))%4===0);
      if(i<14)tube(rope,[V(x,.8,z),V(x,.61,z-1.545),V(x,.8,z-3.09)],.03,16,8,12);
    }
    for(let i=0;i<3;i++){
      const z=-45.91-i*2.94;
      post(3.48*s,z,i!==1);
      if(i!==2)tube(rope,[V(3.48*s,.8,z),V(3.48*s,.59,z-1.47),V(3.48*s,.8,z-2.94)],.03,15,8,12);
    }
    tube(rope,[V(x,.81,-45.75),V(2.5*s,.63,-45.77),V(3.48*s,.81,-45.91)],.03,12,8,7);
    box(beams,s*3.18,-.25,-49,.25,.33,6.1);
    // A slatted bench, offset to keep the middle of the lookout clear.
    for(let j=0;j<4;j++)box(beams,2.71*s,.46,-49.4+j*.136,1.25,.061,.12);
    for(let j=0;j<3;j++)box(beams,2.71*s,.65+j*.139,-48.85+j*.022,1.32,.118,.044);
    for(const side of [-.49,.49]){
      box(nails,2.71*s+side,.44,-48.86,.072,.95,.073,[.093,0,0]);
      box(nails,2.71*s+side,.23,-49.34,.073,.46,.073);
      box(nails,2.71*s+side,.39,-49.17,.091,.06,.65);
    }
  }
  for(let i=lateral?4:0;i<=14;i++)box(beams,0,-.29,-2.92-i*3.09,3.1,.22,.17);
  b.flush(true,true);
  return (t,dusk)=>{
    halos.forEach((h,i)=>{h.material.opacity=1.05+.49*dusk+.025*sin(t*3+i);});
    flame.color.setRGB(1,.79-dusk*.19,.39-dusk*.22);
    planks.specular.setHex(0xb49069).multiplyScalar(1-dusk*.88);
  };
}

function beach(scene,rock) {
  const b=batch(scene);
  for(let i=0;i<100;i++){
    const x=(rand()<.5?1:-1)*between(3.7,66);
    if(Math.abs(Math.abs(x)-38)<3)continue;
    const a=between(.34,.93);
    stone(b,rock,x,-.09,-shoreline(x)-between(.2,1.45),a,a*between(.52,1.2),a,between(.67,1.1),0);
  }
  b.flush(false,false);
  for(const {x,d,r:a} of shoals){
    stone(b,rock,x,-.09,-d,a,a*between(.21,.6),a*1.27,rand()*.49+.6,1);
  }
  b.flush(false,true);
  const reeds=matte(0xffffff,{vertexColors:true,side:T.DoubleSide});
  const vp=[],vc=[];
  function segment(a,b,c,col){
    vp.push(...a,...b,...c); for(let j=0;j<3;j++)vc.push(col.r,col.g,col.b);
  }
  for(const s of [-1,1]){
    for(let k=0;k<160;k++){
      const x=s*between(2.35,18),z=-shoreline(x)+between(.05,1.12);
      const y=.36,size=between(.54,1.27);
      for(let j=0;j<26;j++){
        const dx=between(-.36,.36),dz=between(-.36,.36),h=between(.47,1.34)*size;
        const w=between(.005,.025),a=x+dx*.4,l=z+dz*.4;
        const stem=new T.Color().setHSL(between(.115,.194),between(.22,.67),between(.024,.118));
        const A=[a-w,y,l],B=[a+w,y,l],C=[a+dx*.54-w*.6,y+h*.71,l+dz*.54],D=[C[0]+w,C[1],C[2]];
        const tip=[a+dx+.17,y+h,l+dz];
        segment(A,B,C,stem);segment(C,B,D,stem);segment(C,D,tip,stem.clone().multiplyScalar(1.9));
        if(rand()<.074){
          const ear=new T.Color().setHSL(.093+rand()*.027,.57,between(.25,.72));
          for(let l=0;l<11;l++){
            const q=tip[0]+l*.014,v=tip[1]+l*.019;
            segment([q-.009,v,tip[2]],[q+.018,v,tip[2]],[q+between(-.05,.091),v+between(.049,.115),tip[2]+rand()*.045],ear);
          }
        }
      }
    }
  }
  const blades=new T.BufferGeometry();
  blades.setAttribute('position',new T.Float32BufferAttribute(vp,3));
  blades.setAttribute('color',new T.Float32BufferAttribute(vc,3));blades.computeVertexNormals();
  mesh(scene,blades,reeds,false);
}

function birds(scene) {
  const group=new T.Group();scene.add(group);
  const gulls=[];
  const feathers=matte(0x3e3236,{side:T.DoubleSide});
  for(let i=0;i<8;i++){
    const pivot=new T.Group();group.add(pivot);
    const body=mesh(pivot,new T.SphereGeometry(.11,6,5),feathers,false);body.scale.set(.81,.8,3);
    const wing=[];
    for(const s of [-1,1]){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute([0,0,-.19, s*.43,.15,-.13,s*.84,-.02,.19,s*.43,.08,.11,0,0,.16],3));
      geo.setIndex([0,1,3,0,3,4,1,2,3]);geo.computeVertexNormals();
      wing.push(mesh(pivot,geo,feathers,false));
    }
    gulls.push({pivot,wing,d:between(62,106),k:i*.076+rand()*.055,h:between(12,23),a:rand()*pi*2});
  }
  return t=>{
    gulls.forEach(({pivot,wing,d,k,h,a})=>{
      const angle=t*.036+k-.45;
      pivot.position.set(d*sin(angle),h+1.5*sin(t*.41+a),-40-d*cos(angle));
      pivot.rotation.set(.09*sin(t),-pi/2-angle,.22*sin(.6*t+a));
      const flap=Math.max(0,sin(t*1.18+a))*.48*sin(t*7+a);
      wing[0].rotation.z=-flap;wing[1].rotation.z=flap;
    });
  };
}

export function createWorld(scene,wood,normal,stoneTex,renderer,env){
  for(const t of [wood,normal]){
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  }
  wood.colorSpace=T.SRGBColorSpace;
  stoneTex.colorSpace=T.SRGBColorSpace;stoneTex.wrapS=stoneTex.wrapT=T.RepeatWrapping;
  const lightMap=halo(false),rock=coat(0x615864,{vertexColors:true,map:stoneTex,bumpMap:stoneTex,bumpScale:.17,shininess:11});
  weatherMaterial(rock,env);
  const mountains=new T.Group(),oldShore=new T.Group(),campus=new T.Group();
  scene.add(mountains,oldShore,campus);
  const land=headlands(mountains,env);
  let showCampus;
  const coast=new T.Group(),sails=new T.Group(),town=new T.Group();
  scene.add(coast,sails,town);
  const islet=island(coast,lightMap,rock);
  coast.traverse(a=>{
    if(a.material?.alphaTest)weatherMaterial(a.material,env,'NEEDLES');
    else if(a.material?.isMeshLambertMaterial)weatherMaterial(a.material,env);
  });
  const boats=[sailboat(sails,61,-86,1.03,-.25),sailboat(sails,135,-164,.77,.31),sailboat(sails,-12,-167,.59,.04)];
  const flock=birds(scene);
  beach(oldShore,rock);
  const decks=docks.map(site=>pier(scene,wood,normal,lightMap,env,site));
  const shore=buildShore(oldShore,env,{batch,tex,glow,lightMap,matte,wood,normal,stoneTex,pines,rock});
  scene.add(shore.boat);
  const village=waterTown(town,{batch,tex,glow,lightMap,matte,stoneTex,wood,env});
  const sun=new T.DirectionalLight(0xffbe73,3.5);
  const ambient=new T.HemisphereLight(0xffe6e3,0xe4af99,1.6);
  sun.position.set(21,10,-78);sun.target.position.set(0,0,-24);
  scene.add(sun,sun.target,ambient);
  sun.layers.enable(1);ambient.layers.enable(1);
  sun.castShadow=true;
  const shadow=sun.shadow;
  Object.assign(shadow.camera,{left:-15,right:15,top:12,bottom:-12,near:10,far:96});
  shadow.mapSize.set(2048,2048);shadow.bias=-.00024;shadow.normalBias=.013;shadow.radius=2;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  const dayFog=new T.Color(0xffac79),darkFog=new T.Color(0x353147);
  scene.fog=new T.FogExp2(dayFog,.00324);
  const twinkle=halo(true);
  const stars=[[-.21,6.3],[.68,13.9],[-.73,21.1],[.37,28.3],[-.55,35.9],[.58,43.4],[-.13,49.75]].map(([x,d])=>{
    const g=new T.Group();scene.add(g);g.position.set(x,HEIGHT+1.1,-d);
    glow(g,lightMap,0xff9929,0,0,0,1.13,1.1);
    glow(g,twinkle,0xfff4b9,0,0,0,.44,1.58);
    const dust=[];
    for(let i=0;i<8;i++) dust.push(glow(g,lightMap,0xffdf6c,0,0,0,.092,1.48));
    return {g,x,d,dust,got:false};
  });
  // Cache one sun shadow map. Refocus it only on entering or leaving the market.
  let shadowZone='';
  function update(t,dusk,showStars,battle=false,position,quality="high"){
    sun.intensity=5.45*(1-T.MathUtils.smoothstep(dusk,.15,.74));
    ambient.color.setHex(0xffdee2).lerp(new T.Color(0x918cce),dusk);
    ambient.groundColor.setHex(0xccc0cf).lerp(new T.Color(0x946a7d),dusk);
    ambient.intensity=1.29-dusk*.85;
    scene.fog.color.copy(dayFog).lerp(darkFog,dusk);
    const weather=env.weather.value;
    campus.visible=!weather;oldShore.visible=!!weather;
    town.visible=!!weather&&(battle||hasTown(weather));coast.visible=!!weather&&!town.visible;sails.visible=!weather;
    const overhead=!weather&&position.y>180;
    mountains.visible=!overhead;
    mountains.position.set(weather?0:position.x,0,weather?0:position.z);
    scene.fog.density=.00275;
    if(weather){
      const rain=weather===2,late=T.MathUtils.smoothstep(dusk,.09,1);
      scene.fog.color.setHex(rain?0xc3d8d5:0xdde3ee).lerp(new T.Color(rain?0x253c50:0x2b395c),late);
      scene.fog.density=rain?.0072:.005;
      sun.color.setHex(rain?0xc0dce4:0xffd7bb);
      sun.intensity=(rain?.32:1.9)*(1-late);
      ambient.color.setHex(rain?0xd9f4fc:0xd6e3ff).lerp(new T.Color(0x8496cb),late);
      ambient.groundColor.setHex(rain?0x829a98:0xb9c9e3).lerp(new T.Color(0x485178),late);
      ambient.intensity=(rain?2.12:2.24)-late*1.44;
    }else{
      if(!showCampus)showCampus=buildCampus(campus,env,wood,rock);
      showCampus(t,position,quality,battle);
      sun.color.setHex(0xffcf99);sun.intensity*=.72;
      ambient.color.setHex(0xe1e6ff).lerp(new T.Color(0x8781b9),dusk);
      ambient.groundColor.setHex(0xbeb0bd);ambient.intensity=1.82-1.28*dusk;
      scene.fog.color.setHex(0xffc49f).lerp(darkFog,dusk);scene.fog.density=overhead?.00026:.00192;
    }
    if(town.visible)village(t,dusk,weather===0,battle);
    const nearMarket=battle||(!weather&&position?.x<-9&&position.z<-51&&position.z>-105);
    const cx=Math.round(position.x/20)*20,cz=overhead?250:Math.round(position.z/20)*20;
    const zone=overhead?'overview':!weather?'campus:'+cx+':'+cz+':'+quality:battle?'match':nearMarket?'market':'pier';
    if(zone!==shadowZone){
      shadowZone=zone;
      if(overhead){
        sun.target.position.set(0,0,250);
        Object.assign(shadow.camera,{left:-425,right:425,top:188,bottom:-188,near:1,far:1400});
      }else if(!weather){
        sun.target.position.set(cx,2,cz);
        Object.assign(shadow.camera,{left:-59,right:59,top:41,bottom:-35,near:1,far:312});
      }else if(nearMarket){
        sun.target.position.set(-37,2,-77);
        Object.assign(shadow.camera,{left:-32,right:32,top:17,bottom:-12,near:1,far:105});
      }else{
        sun.target.position.set(0,0,-24);
        Object.assign(shadow.camera,{left:-15,right:15,top:12,bottom:-12,near:10,far:96});
      }
      sun.position.copy(sun.target.position).add(weather?V(21,10,-54):overhead?V(180,210,-560):V(44,53,-135));
      shadow.intensity=!weather?.73:nearMarket?.78:1;
      const res=!weather&&quality==='smooth'?1024:2048;
      if(shadow.mapSize.x!==res){shadow.mapSize.set(res,res);shadow.map?.dispose();shadow.map=null;}
      shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate=true;
    }
    land(dusk);islet(t);boats.forEach(f=>f(t));flock(t);decks.forEach(deck=>deck(t,dusk));
    shore.update(t,dusk);
    stars.forEach(({g,dust,got},i)=>{
      g.visible=!got&&showStars;if(!g.visible)return;
      g.position.y=HEIGHT+1.12+.085*sin(t*1.86+i);
      const sz=.89+.11*sin(2*t+i);g.scale.setScalar(sz);
      dust.forEach((s,j)=>{
        const k=(t*.29+j*.125)%1;
        s.position.set(.22*sin(j*7+t),k*.66-.27,.18*cos(j*8+t));
        s.material.opacity=1.75*sin(k*pi);
      });
    });
  }
  return {stars,update,lightMap,boat:shore.boat};
}
