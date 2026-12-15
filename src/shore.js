import * as T from 'three';
import {weatherMaterial} from './weather';
import {coast,terrain,trail,trees,camp,ridge} from './explore';

const V=(x,y,z)=>new T.Vector3(x,y,z);
const {sin,cos,PI,hypot,abs}=Math;
let seed=94771;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;

// The mesh and the foot controller sample the same height field. Vertex colours
// carry beach, trail and shade weights rather than the final surface colour.
function ground(scene,env,{stoneTex}){
  const geo=new T.PlaneGeometry(168,88,280,154);
  geo.rotateX(-PI/2);geo.translate(0,0,22);
  const p=geo.attributes.position,uv=geo.attributes.uv,weights=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),d=-p.getZ(i),margin=coast(x)-d;
    p.setY(i,terrain(x,d));uv.setXY(i,x*.16,d*.16);
    let shade=1;
    for(const tree of trees){
      if(abs(x-tree.x)>6||abs(d-tree.d)>6)continue;
      shade=Math.min(shade,.41+.59*T.MathUtils.smoothstep(hypot(x-tree.x,d-tree.d),.1,tree.h*.39));
    }
    const sand=1-T.MathUtils.smoothstep(margin+rand()*.93,3,8.3);
    const path=Math.min(trail(x,d),hypot(x-camp.x,d-camp.d)-3.2,hypot(x-ridge.x,d-ridge.d)-2.1);
    const worn=1-T.MathUtils.smoothstep(path+rand()*.44,1.02,1.92);
    weights.push(sand,worn,shade);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(weights,3));
  geo.computeVertexNormals();
  const material=new T.MeshLambertMaterial({map:stoneTex,vertexColors:true});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,env);
    shader.fragmentShader='uniform float weather,evening,elapsed;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      float sand=vColor.r, path=vColor.g, shade=vColor.b;
      float fine=texture2D(map,vMapUv*4.5).r;
      float mottled=texture2D(map,vMapUv*.31).r;
      vec3 vegetation=mix(vec3(.056,.098,.027),vec3(.38,.36,.095),mottled);
      if(weather>1.5)vegetation*=vec3(.45,.82,.86);
      vec3 soil=mix(vegetation,vec3(.68,.485,.272),sand);
      soil=mix(soil,vec3(.43,.287,.174),path);
      if(weather>1.5)soil*=.59;
      float cover=clamp(1.21-path*.85+fine*.67-mottled*.4,0.,1.);
      float lightness=dot(diffuseColor.rgb,vec3(.34,.5,.16));
      diffuseColor.rgb=soil*(lightness*1.51+fine*.57+.16)*shade;
      if(weather>.5 && weather<1.5)
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.86,.98)*(.85+.25*fine)*shade,cover);
      vec2 delta=vMapUv/.16-vec2(-17.,-23.);
      diffuseColor.rgb+=vec3(.81,.18,.026)*exp(-length(delta)*.98)*(.91+.09*sin(elapsed*12.));
    `);
  };
  const mesh=new T.Mesh(geo,material);mesh.layers.enable(1);scene.add(mesh);
}

function forest(scene,env,{batch,matte,pines,wood}){
  const trunk=matte(0x9b7756,{map:wood});
  const branches=weatherMaterial(pines(),env,'NEEDLES');
  branches.color.setHex(0x45594b);
  for(let col=-3;col<3;col++){
    const b=batch(scene);
    for(const {x,d,h} of trees){
      if(Math.floor(x/28)!==col)continue;
      const y=terrain(x,d),tilt=rand()*.12-.06,turn=rand()*PI;
      b.cyl(trunk,x,y+h*.32-.48,-d,.065,h*.026,h*.76,8);
      for(let side=0;side<3;side++){
        const size=.49+rand()*.14;
        b.add(new T.PlaneGeometry(h*size,h),branches,x,y+h*.62,-d,[tilt,turn+PI*side/3,0],undefined,.66+rand()*.95);
      }
    }
    b.flush(false,false);
  }
  // Slender grass clumps and windblown little white flowers beside the trails.
  const vertices=[],colors=[];
  function blade(a,b,c,tint){
    vertices.push(...a,...b,...c);
    for(const s of [.54,.7,1.3])colors.push(tint.r*s,tint.g*s,tint.b*s);
  }
  for(let i=0;i<5900;i++){
    const x=rand()*143-71.5,d=-rand()*48+3;
    if(trail(x,d)<1.47||hypot(x-camp.x,d-camp.d)<4.3||hypot(x-ridge.x,d-ridge.d)<3.45||abs(x)<2&&d>-6)continue;
    const y=terrain(x,d)-.055,h=.11+.27*rand(),flower=rand()<.11;
    const color=new T.Color().setHSL(.159+rand()*.105,.37+rand()*.38,.09+rand()*.23);
    for(let j=0;j<5;j++){
      const dx=rand()*.39-.19,dz=rand()*.39-.19;
      blade([x+dx-.031,y,-d+dz],[x+dx+.042,y+.037,-d+dz+.02],[x+dx*1.64,y+h*rand()+.08,-d+dz*1.43],color);
    }
    if(flower){
      const c=new T.Color(rand()>.29?0xfff7ce:0xffbc52);
      for(let j=0;j<3;j++){
        const a=x+.15*rand(),b=y+h+.1*rand();
        blade([a-.047,b,-d],[a+.051,b,-d+.03],[a,b+.077,-d-.044],c);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const grass=new T.Mesh(g,matte(0xffffff,{vertexColors:true,side:T.DoubleSide}));scene.add(grass);
  return ()=>{grass.material.color.setHex(env.weather.value===1?0xc9ddff:env.weather.value===2?0x80bca6:0xffffff);};
}

function campsite(scene,env,{batch,matte,wood,lightMap,glow,rock}){
  const b=batch(scene),x=camp.x,z=-camp.d,y=terrain(x,camp.d);
  const pole=matte(0x513326),timber=weatherMaterial(matte(0xb8814f,{map:wood}),env);
  const fabric=weatherMaterial(matte(0xd99246,{side:T.DoubleSide}),env);
  const tentLight=new T.MeshBasicMaterial({color:0xffb456,side:T.DoubleSide});
  const tentX=x+2.95,tentZ=z-.13;
  for(const s of [-1,1]){
    b.box(fabric,tentX+.74*s,y+.98,tentZ,2.53,.041,3.12,[0,0,-s*.927]);
    b.box(timber,tentX+1.48*s,y+.073,tentZ,.12,.11,3.18);
    for(const e of [-1,1])b.tube(pole,[V(tentX,y+2.06,tentZ+e*1.55),V(tentX+s*1.58,y-.095,tentZ+e*1.55)],.04,1,6);
  }
  for(const side of [1,-1]){
    const tri=new T.BufferGeometry();
    const pos=[-1.45,0,0,1.45,0,0,0,2,0];
    tri.setAttribute('position',new T.Float32BufferAttribute(pos,3));tri.computeVertexNormals();
    b.add(tri,tentLight,tentX,y,tentZ+1.5*side);
    b.box(pole,tentX,y+.86,tentZ+1.53*side,.046,1.97,.059);
  }
  b.cyl(timber,x-2.36,y+.26,z,.26,.31,2.61,14,[PI/2,0,0]);
  for(let j=0;j<13;j++){
    const a=j*2*PI/13;
    b.add(new T.DodecahedronGeometry(.206+rand()*.08,0),rock,x+cos(a)*.8,y+.088,z+sin(a)*.8,[a,.2,a],undefined,.84+rand()*.83);
  }
  for(let i=0;i<7;i++){
    const a=i*PI*2/7;
    b.tube(pole,[V(x+.56*cos(a),y+.13,z+.56*sin(a)),V(x-.11*cos(a),y+.63,z-.11*sin(a))],.096,1,7);
  }
  const bx=ridge.x+2.3,by=terrain(bx,ridge.d-1),bz=1-ridge.d;
  for(let k=0;k<4;k++)b.box(timber,bx,by+.46,bz-.28+k*.163,2.46,.084,.15);
  for(const k of [-1,1]){
    b.box(pole,bx+k*.97,by+.42,bz+.25,.087,1.36,.1);
    b.box(pole,bx+k*.97,by+.19,bz-.22,.09,.61,.11);
    b.box(timber,bx,by+.82+k*.126,bz+.28,2.45,.215,.063);
  }
  b.flush(false,false);
  const flame=glow(scene,lightMap,0xff671a,x,y+.55,z,4.5,1);
  const sparks=Array.from({length:19},(_,i)=>glow(scene,lightMap,i%3?0xff9423:0xffdb72,x,y+.2,z,.6,1));
  return t=>{
    flame.material.opacity=.92+.14*sin(t*11)+.04*sin(t*25);
    sparks.forEach((s,i)=>{
      const f=(t*(.76+i*.025)+.37*i)%1,r=(1-f)*.42;
      s.position.set(x+r*sin(i*74)+f*.14*sin(t*4+i),y+.21+f*(1+sin(i)*.39),z+r*cos(i*74));
      s.scale.set(.68*(1-f),1.32*(1-f),1);
      s.material.opacity=1.22-.45*f;
    });
  };
}

function skiff(scene,{batch,wood,matte,glow,lightMap}){
  const boat=new T.Group();scene.add(boat);boat.visible=false;
  const b=batch(boat);
  const hull=matte(0xb57546,{map:wood,side:T.DoubleSide}),rim=matte(0x5e321a);
  const brass=matte(0x352520),lamp=new T.MeshBasicMaterial({color:0xffcf7e});
  for(const s of [-1,1]){
    const side=new T.PlaneGeometry(1,1,24,3);
    const p=side.attributes.position,rail=[];
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)*2,v=p.getY(i)+.5;
      p.setXYZ(i,s*(.57+.22*v)*(1-Math.pow(abs(u),2.45)),.08+v*.45+u*u*.24,u*2.48);
      if(i<25)rail.push(V(p.getX(i),p.getY(i),p.getZ(i)));
    }
    side.computeVertexNormals();b.add(side,hull,0,0,0);
    b.tube(rim,rail,.046,24,6);
  }
  const sole=new T.PlaneGeometry(1,1,4,24);
  const vertices=sole.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const u=vertices.getY(i)*2;
    vertices.setXYZ(i,vertices.getX(i)*1.3*(1-Math.pow(abs(u),2.45)),.23+.24*u*u,2.48*u);
  }
  sole.computeVertexNormals();b.add(sole,hull,0,0,0);
  for(const z of [-1.55,.32,1.47])b.box(hull,0,.51,z,abs(z)>1?1.05:1.45,.09,.36);
  b.box(rim,0,.65,-2.06,.5,.079,.43);
  b.cyl(brass,0,.72,-2.03,.11,.125,.064);
  b.cyl(lamp,0,.867,-2.03,.07,.081,.232);
  for(let s of [-1,1])b.cyl(brass,s*.082,.86,-2.01,.009,.009,.28,6);
  b.cyl(brass,0,1.014,-2.03,.047,.137,.094);
  b.add(new T.TorusGeometry(.078,.007,5,14),brass,0,1.11,-2.03);
  b.flush(false,false);
  glow(boat,lightMap,0xff9a45,0,.88,-1.93,1.09,1.1);
  return boat;
}

export function buildShore(scene,env,resources){
  ground(scene,env,resources);
  const plants=forest(scene,env,resources),fire=campsite(scene,env,resources);
  const boat=skiff(scene,resources);
  return {boat,update(t){plants();fire(t);}};
}
