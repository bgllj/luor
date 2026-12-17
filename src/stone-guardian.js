import * as T from 'three';
import {deck} from './campus.js';

const {cos,sin,PI}=Math;
const limestone=0xe6dfcc,light=0xf3ebd9,aged=0xc6beaa,groove=0x90877a,deep=0x494342;
let carving;
// Model in local metres, facing +Z. Both sentinels use the same indexed carving,
// mirrored at the object level so the inner forepaw always rests on the ball.
function carve(){
  const vertices=[],indices=[],colors=[];
  const color=new T.Color(),v=new T.Vector3(),rot=new T.Euler();
  function vertex(x,y,z,c,shade=1){
    vertices.push(x,y,z);color.setHex(c).multiplyScalar(shade);colors.push(color.r,color.g,color.b);
  }
  function append(g,c,x=0,y=0,z=0,w=1,h=1,l=1,roll=0,tilt=0){
    const base=vertices.length/3,p=g.attributes.position;
    rot.set(tilt,0,roll);
    for(let j=0;j<p.count;j++){
      v.fromBufferAttribute(p,j);const shade=.85+.15*v.y;
      v.set(v.x*w,v.y*h,v.z*l).applyEuler(rot);vertex(x+v.x,y+v.y,z+v.z,c,shade);
    }
    for(const i of g.index.array)indices.push(base+i);
  }
  const sphere=new T.SphereGeometry(1,14,10),small=new T.SphereGeometry(1,9,6);
  function oval(x,y,z,w,h,l,c=limestone,roll=0,tilt=0){append(w<.16?small:sphere,c,x,y,z,w,h,l,roll,tilt);}
  function line(c,r,points,steps=12){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    append(new T.TubeGeometry(curve,steps,r,6,false),c);
  }
  // Horizontal sections define the tapered chest, neck and haunches.
  function profile(rows,c){
    const start=vertices.length/3,n=24;
    rows.forEach(([y,z,w,l],i)=>{
      for(let j=0;j<n;j++){
        const a=j*2*PI/n;vertex(w*cos(a),y,z+l*sin(a),c,.78+.2*i/rows.length);
        if(!i)continue;
        const k=start+i*n+j,next=start+i*n+(j+1)%n;indices.push(k-n,k,next,next,next-n,k-n);
      }
    });
  }
  profile([[1.05,-.27,.27,.35],[1.18,-.23,.59,.68],[1.49,-.21,.62,.73],[1.84,-.11,.54,.61],[2.13,.04,.53,.57],[2.36,.14,.66,.56],[2.65,.22,.56,.46],[2.88,.27,.45,.39],[3.14,.29,.12,.14]],limestone);
  line(aged,.119,[[0,1.46,-.66],[.38,1.33,-.95],[.63,1.67,-.93],[.34,1.94,-.73],[.14,1.85,-.79],[.24,1.69,-.88]]);
  for(const s of [-1,1]){
    oval(s*.49,1.53,-.24,.35,.48,.52,aged,0,-.36);
    oval(s*.62,1.21,.13,.231,.14,.42);
    for(let k=-1;k<=1;k++)oval(s*.64+k*.099,1.19,.456,.068,.077,.16,light);
    const lifted=s<0,py=lifted?1.765:1.246;
    line(limestone,.186,[[s*.412,2.24,.31],[s*.41,2.08,.5],[s*.39,py+.18,.666],[s*.405,py,.77]]);
    oval(s*.41,2.19,.32,.235,.319,.246,limestone);
    oval(s*.404,py,.837,.241,.152,.236,limestone);
    for(let k=-1;k<=1;k++){
      oval(s*.405+k*.132,py-.024,.999,.079,.098,.146,light);
      oval(s*.405+k*.132,py-.067,1.104,.041,.048,.07,aged);
    }
  }
  oval(-.411,1.38,.839,.294,.295,.294,aged);
  for(const a of [0,PI/3,-PI/3])append(new T.TorusGeometry(.289,.019,5,24),light,-.411,1.38,.839,1,1,1,a,PI/2);
  // Collar with a pendant and raised beads.
  line(groove,.076,[[-.57,2.55,.32],[-.32,2.38,.61],[0,2.29,.684],[.32,2.38,.61],[.57,2.55,.32]]);
  for(let i=-6;i<=6;i++)oval(.082*i,2.3+i*i*.005,.73-i*i*.007,.054,.056,.06,light);
  append(new T.TorusGeometry(.119,.03,6,22),aged,0,2.106,.701);
  oval(0,2.109,.696,.077,.077,.071,limestone);
  // Comb the mane in two offset rows of spiral reliefs with undercut roots.
  oval(0,3.04,.196,.725,.716,.583,aged);
  for(let row=0;row<2;row++)for(let j=0;j<15;j++){
    const a=(j+row*.5)*PI*2/15,rx=cos(a),ry=sin(a),x=rx*(row?.659:.738),y=3.095+ry*.637,z=row?.576:.205;
    if(ry<-.67&&row)continue;
    oval(x,y,z,.189,.19,.21,aged);
    const path=[];
    for(let i=0;i<=21;i++){
      const t=i/21,b=t*PI*2.41+a,r=.159-.14*t;
      path.push([x+cos(b)*r,y+sin(b)*r,z+.131+.102*t]);
    }
    line(light,.044,path,26);
  }
  oval(0,3.1,.448,.613,.6,.495,limestone);
  for(const s of [-1,1]){
    oval(s*.54,3.56,.36,.206,.234,.161,limestone,-s*.56);
    oval(s*.558,3.6,.472,.111,.132,.086,groove,-s*.56);
    oval(s*.42,2.979,.698,.225,.244,.193,light);
    oval(s*.253,3.202,.855,.195,.131,.112,groove,s*.24);
    oval(s*.246,3.193,.908,.146,.105,.101,limestone,s*.22);
    oval(s*.231,3.196,.997,.064,.066,.032,0x877e71);
    line(limestone,.074,[[s*.083,3.233,.966],[s*.213,3.315,.913],[s*.462,3.41,.823],[s*.511,3.49,.781],[s*.436,3.52,.793]]);
    for(let j=0;j<3;j++)line(aged,.027,[[s*.338,3.042-j*.066,.991],[s*.496,3.091-j*.08,.864],[s*.582,3.161-j*.078,.763]],6);
  }
  // Open jaw, curled lip, short fangs and a broad stone nose.
  oval(0,2.749,.804,.399,.237,.218,groove);
  oval(0,2.754,.96,.326,.151,.096,deep);
  oval(0,2.591,.879,.33,.111,.192,limestone);
  oval(0,2.676,1.028,.164,.042,.081,aged);
  for(const s of [-1,1]){
    oval(s*.197,2.909,.978,.235,.145,.161,light,-s*.24);
    oval(s*.227,2.789,1.044,.038,.105,.046,light,-s*.14);
    oval(s*.24,2.67,1.004,.034,.059,.045,light);
    line(limestone,.048,[[s*.274,2.835,1.023],[s*.372,2.866,.995],[s*.419,2.966,.929]],7);
  }
  oval(0,3.061,1.006,.202,.133,.128,aged);
  for(const s of [-1,1])oval(.101*s,3.055,1.109,.056,.034,.027,groove,s*.29);
  for(let j=-2;j<=2;j++)oval(j*.055,2.823,1.063,.028,.039,.026,light);
  const result=new T.BufferGeometry();result.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  result.setAttribute('color',new T.Float32BufferAttribute(colors,3));result.setIndex(indices);result.computeVertexNormals();result.computeBoundingSphere();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 quarry;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      quarry=position;`);
    s.fragmentShader='varying vec3 quarry;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 q=fract(floor(quarry*144.)*vec3(.1031,.11369,.13787));
      q+=dot(q,q.yzx+19.19);
      diffuseColor.rgb*=.945+.11*fract((q.x+q.y)*q.z);`);
  };
  return {result,mat};
}
export function guardian({box,ao,mesh,stone,wheel},x,d,side){
  ao(x,d,4.9,5.2);
  for(const [y,w,h,c] of [[.155,2.29,.23,aged],[.314,2.19,.098,light],[.434,1.99,.154,limestone],[.652,1.91,.285,aged],[.83,2.08,.106,light],[.941,2.27,.142,limestone],[1.061,2.18,.102,light]])box(stone,c,x,y,d,w,h,w+.32);
  for(let i=-3;i<=3;i++){
    wheel(stone,light,x+i*.242,.645,d-1.127,.223,.223,.143,0,62);
    for(const a of [0,PI/2])box(stone,limestone,x+i*.242,.645,d-1.132,.127,.036,.052,0,62,0,a);
  }
  carving??=carve();
  const lion=mesh(carving.result,carving.mat,true);lion.name='西大门 · 石狮';
  lion.position.set(x,deck,-d);lion.rotation.y=-side*.105;lion.scale.x=side;lion.castShadow=true;
}
