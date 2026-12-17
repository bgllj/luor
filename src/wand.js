import * as T from 'three';
import {details} from './details.js';

const {sin,cos,PI}=Math;
const v=(...xyz)=>new T.Vector3(...xyz);
const finish=(color,shininess,specular)=>new T.MeshPhongMaterial({color,shininess,specular});

// Local Y runs from the pommel through the hand to the floating moonstone.
export function wand(map,close=false){
  const root=new T.Group(),crown=new T.Group();
  root.name='wand';root.add(crown);crown.position.y=.528;
  const gold=finish(0xc38946,62,0xffda95),edge=finish(0xffd890,98,0xfff2cc);
  const ebony=finish(0x25141b,29,0x594337),jade=finish(0x114042,77,0x92bdb1);
  const glow=new T.MeshBasicMaterial({color:0x8dfff7});
  const curve=(points,r)=>new T.TubeGeometry(new T.CatmullRomCurve3(points),close?28:12,r,close?8:5,false);
  details(root,({add,box})=>{
    const band=(m,y,r,h)=>add(new T.CylinderGeometry(r,r,h,close?32:12),m,0,y,0);
    add(new T.LatheGeometry([[.004,-.129],[.024,-.115],[.019,-.088],[.016,.025],
      [.024,.071],[.022,.1],[.015,.2],[.012,.305],[.019,.38],[.026,.408],[.01,.442]]
      .map(p=>new T.Vector2(...p)),close?36:12),ebony,0,0,0);
    for(const y of [-.11,-.091,.065,.097,.368,.389,.409]){
      const r=y<.1?.024:y<.38?.019:.026;
      band(gold,y,r,.009);band(edge,y+.004,r+.0007,.0017);
    }
    band(jade,.081,.024,.022);band(jade,.399,.024,.013);
    band(glow,.087,.0245,.0023);band(glow,.396,.0247,.003);
    add(new T.OctahedronGeometry(.021).scale(1,1.7,1),jade,0,-.128,0);
    for(let i=0;i<4;i++){
      const a=i*PI/2;
      const points=Array.from({length:17},(_,j)=>{
        const t=j/16,angle=a+PI*t,r=.022-.009*sin(PI*t)-.003*t;
        return v(r*cos(angle),.1+.273*t,r*sin(angle));
      });
      add(curve(points,.0023),gold,0,0,0);
      add(new T.OctahedronGeometry(.011).scale(1,2.7,1),gold,.019*cos(a),.113,.019*sin(a));
      if(close)box(edge,.025*cos(a),.079,.025*sin(a),.004,.008,.004,.001);
    }
    for(const s of [-1,1]){
      const p=(x,y,z=0)=>v(x*s,y,z);
      add(curve([p(.012,.38),p(.031,.428),p(.076,.493),p(.078,.551),p(.046,.598),p(.069,.547),p(.064,.505),p(.031,.464),p(0,.444)],.006),gold,0,0,0);
      add(curve([p(0,.39),p(.042,.441),p(.089,.482),p(.098,.531)],.004),edge,0,0,0);
      add(curve([p(0,.417),p(.014,.459),p(.039,.488),p(.05,.524)],.003),gold,0,0,0);
      add(new T.OctahedronGeometry(.011).scale(.75,2.42,.75),jade,s*.09,.51,0,0,0,-s*.25);
      add(new T.OctahedronGeometry(.006).scale(1,2,1),glow,s*.098,.535,0);
      add(new T.SphereGeometry(.008,10,8),edge,s*.075,.493,0);
      add(curve([p(0,.391,.016),p(.015,.421,.024),p(.019,.455,.014),p(0,.475)],.0034),edge,0,0,0);
    }
    add(new T.OctahedronGeometry(.014).scale(1,1.55,.65),glow,0,.436,.02);
  });
  // The facets have separate normals and highlights over a lit inner crystal.
  const crystal=finish(0x46babb,85,0xffffff);
  crystal.flatShading=true;
  const gem=new T.Mesh(new T.LatheGeometry([[0,-.064],[.035,-.015],[.029,.025],[0,.076]]
    .map(p=>new T.Vector2(...p)),7),crystal);
  crown.add(gem);
  const orbit=new T.Group();crown.add(orbit);
  if(close)details(orbit,({add,loop})=>{
    loop(gold,0,.064,.0018);
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      add(new T.OctahedronGeometry(.0032).scale(1,i%3?1.4:3,1),i%3?edge:glow,.064*sin(a),.064*cos(a),0,0,0,-a);
    }
  });
  const seal=new T.Group(),runes=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  if(close){
    crown.add(seal);
    details(seal,({loop,add})=>{
      loop(runes,0,.13,.0014);loop(runes,0,.15,.0009);
      for(let i=0;i<24;i++){
        const a=i*PI/12;
        add(new T.OctahedronGeometry(.003).scale(1,i%3?2:5,1),runes,.14*sin(a),.14*cos(a),0,0,0,-a);
      }
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        add(new T.BoxGeometry(.127,.0015,.0015),runes,.11*sin(a),.11*cos(a),0,0,0,-a);
      }
    });
  }
  const halo=new T.Sprite(new T.SpriteMaterial({map,color:0x50fff8,blending:T.AdditiveBlending,depthWrite:false}));
  halo.position.z=.042;crown.add(halo);
  const motes=new T.InstancedMesh(new T.OctahedronGeometry(.0025),glow,close?20:7);
  motes.frustumCulled=false;crown.add(motes);
  const pose=new T.Object3D(),tone=new T.Color(),white=new T.Color(0xffffff);
  function update(t,kick,flame,ward){
    tone.setHex(flame?0xff6a16:ward?0x78bbff:0x19e8dc);
    if(close){
      seal.visible=kick>.01;
      seal.rotation.set(1.05,0,t*2);
      seal.scale.setScalar(1.42-kick*.62);
      runes.color.copy(tone);runes.opacity=Math.sqrt(kick);
    }
    glow.color.copy(tone).lerp(white,.34);
    crystal.color.copy(tone).multiplyScalar(.6);
    crystal.emissive.copy(tone).multiplyScalar(.27+kick*.74);
    crown.position.y=.528+.005*sin(t*2.4)+.013*kick;
    gem.rotation.x=.38;gem.rotation.y=t*1.17+kick;gem.scale.setScalar(1+kick*.2);
    orbit.rotation.set(.53+.18*sin(t),.49*cos(t*1.4),t*.63+kick);
    halo.material.color.copy(tone);halo.material.opacity=.82+.1*sin(t*4)+kick;
    halo.scale.setScalar(.36+.28*kick);
    for(let i=0;i<motes.count;i++){
      const u=(i*.618+t*.57)%1,a=i*5+t*(i%2?1.8:-1.4),r=.061+.05*u+.092*kick;
      pose.position.set(cos(a)*r,(u-.5)*.255,sin(a)*r);
      pose.scale.set(1,2.6,1).multiplyScalar(sin(u*PI)*(1+kick));pose.updateMatrix();
      motes.setMatrixAt(i,pose.matrix);
    }
    motes.instanceMatrix.needsUpdate=true;
  }
  return {root,update,crown};
}
