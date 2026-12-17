import * as T from 'three';
import {details} from './details.js';
import {sunsetTraveller} from './sunset-traveller.js';
import {deck} from './campus.js';
import {clear} from './broom.js';
const {sin,cos,PI}=Math;
const v=(...a)=>new T.Vector3(...a);
export function broomView(scene,lightMap){
  const root=new T.Group(),rider=sunsetTraveller(0x31678c,lightMap,()=>null,true);
  root.add(rider.group);scene.add(root);
  const gold=new T.MeshPhongMaterial({color:0xf7bb54,specular:0xffe3aa,shininess:48});
  const core=new T.MeshBasicMaterial({color:0xa3ffef});
  const [wood,straw,copper,binding]=[0x643221,0xcb7734,0x884320,0x223548].map(color=>new T.MeshStandardMaterial({color,roughness:.77}));
  details(root,({add,limb,loop,disc})=>{
    const spine=[v(0,.71,-1.29),v(0,.61,-.92),v(0,.59,-.41),v(0,.57,0),v(0,.55,.62),v(0,.64,1.24)];
    add(new T.TubeGeometry(new T.CatmullRomCurve3(spine),26,.052,10),wood,0,0,0);
    add(new T.OctahedronGeometry(.106).scale(.74,.9,1.6),core,0,.72,-1.31);
    for(let j=0;j<6;j++)disc(j%2?gold:binding,-.68+j*.058,.064,.053,0,.595);
    for(const s of [-1,1]){
      limb(gold,v(0,.57,0),v(s*.19,.31,0),.021);limb(gold,v(s*.19,.31,0),v(s*.19,.28,.18),.025);
      loop(gold,.08,.113,.017,s*.157,.32);
    }
    // A bound, flared sheaf with twisted, individually tapered willow tips.
    for(let i=0;i<39;i++){
      const a=i*2.4,q=.44+.55*((i*31)%39)/39,z=1.81+.23*sin(i*17.8);
      const at=(z,y,r,f)=>v(r*cos(a+f),y+r*sin(a+f)*.76,z);
      const A=at(.72,.57,.04,0),B=at(1.13,.61,.15*q,.27),C=at(1.57,.7,.236*q,.48),D=at(z,.82,.31*q,.64);
      const m=[straw,copper,wood,straw][i%4];
      limb(m,A,B,.029,.064);limb(m,B,C,.064,.055);limb(m,C,D,.055,.006);
    }
    for(const [z,r,y] of [[.72,.099,.57],[.81,.13,.58],[1.09,.205,.607],[1.17,.218,.622]]){
      disc(binding,z,r,.074,0,y);loop(gold,z+.042,r,.017,0,y);
    }
    loop(core,1.14,.216,.013,0,.618);
    for(let i=0;i<8;i++)add(new T.OctahedronGeometry(.032),gold,.22*sin(i*PI/4),.62+.22*cos(i*PI/4),1.165);
  });
  const dust=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffde82,transparent:true,opacity:.86,depthWrite:false,blending:T.AdditiveBlending}),32);
  root.add(dust);dust.frustumCulled=false;
  const star=new T.Object3D();let lastYaw,lean=0;
  function update(p,t,dt,yaw,pitch,cam){
    const pace=Math.min(1,p.speed/28),side=(p.vx*cos(yaw)-p.vd*sin(yaw))/31;
    const turn=T.MathUtils.clamp(sin(yaw-(lastYaw??yaw))/dt*.11+side*.3,-.44,.44);
    lastYaw=yaw;lean+=(turn-lean)*(1-Math.exp(-dt*7));
    root.position.set(p.x,deck+p.y+.045+.036*sin(t*3.7),-p.d);
    root.rotation.set(.012*sin(t*3.2)+p.vy*.009-.045*pace,-yaw,-lean,'YXZ');
    rider.update(t,pace,lean);
    for(let i=0;i<dust.count;i++){
      const u=(i*.618+t*(.62+pace))%1,a=i*2.4+u*2,r=.16+u*.32;
      star.position.set(r*sin(a),.81+r*cos(a)-.21*u,1.64+u*(.68+1.32*pace));
      star.scale.setScalar(.025*(1-u));star.scale.z*=1+pace*4;star.updateMatrix();dust.setMatrixAt(i,star.matrix);
    }
    dust.instanceMatrix.needsUpdate=true;
    // Sweep from shoulder to camera; collapse to first person in tight passages.
    const distance=cam.aspect<.9?5.85:5.65,angle=pitch-.062;
    // Scale the shoulder offset with horizontal field of view on narrow phones.
    const shoulder=Math.min(.24,cam.aspect*.15);
    const dx=-sin(yaw)*cos(angle)+shoulder*cos(yaw),dd=-cos(yaw)*cos(angle)-shoulder*sin(yaw),dy=-sin(angle);
    let arm=0;
    for(let k=.14;k<distance;k+=.14){
      if(!clear(p.x+k*dx,p.d+k*dd,p.y+1.22+k*dy,.31,.17))break;
      arm=k;
    }
    root.visible=arm>2.42;
    if(!root.visible)arm=0;
    cam.position.set(p.x+arm*dx,deck+p.y+1.37+arm*dy,-p.d-arm*dd);
  }
  return {root,update};
}
