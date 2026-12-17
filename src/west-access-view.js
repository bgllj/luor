import * as T from 'three';
import {drive,walkD,walkGates,opening} from './west-access.js';
import {entrance} from './west-axis.js';
import {deck} from './campus.js';
const dark=0x242935,rim=0x545458,metal=0xc7ced0,brass=0xc1a781;
// Stainless turnstiles, cameras and arched ironwork share the scenery batches.
function pedestrians({box,ball,wheel,pole,ao,light,steel,glass}){
  for(const {x,d,w,h,height:H,kind} of entrance){
    const b=(dx,y,z,W,Y,D,c,m=steel,roll=0)=>box(m,c,x+dx,y,d+z,W,Y,D,0,0,0,roll);
    switch(kind){
    case 'shelter':
      b(0,3.36,0,w,.065,h,0x8cbbbd,glass);
      for(const s of [-1,1]){
        b(0,3.27,s*(h/2-.06),w,.18,.12,0x809497);
        b(0,3.18,s*1.96,w,.09,.13,0x556366);
        b(0,3.15,s*1.96,4.04,.042,.1,0xffedcd,light);
      }
      for(let j=-4;j<=4;j++)b(j*.95,3.31,0,.072,.145,h,metal);
      break;
    case 'canopyPost':b(0,H/2,0,w,H,h,0x718489);break;
    case 'iron':{
      const count=12,dx=w/count;
      const crest=i=>3.46+.46*Math.cos(i*Math.PI/count)*(Math.abs(x)<14?1:-1)*Math.sign(x);
      for(let i=0;i<=count;i++){
        const u=i*dx-w/2,y=crest(i);
        b(u,y/2,0,i%count?.042:.09,y,.098,dark);
        ball(steel,brass,x+u,y+.065,d,.076,.17,.076,0,74);
        if(i<count){
          const dy=crest(i+1)-y;
          b(u+dx/2,y+dy/2,0,Math.hypot(dx,dy)+.019,.092,.13,dark,steel,Math.atan2(dy,dx));
          if(i%2===0)for(const v of [.65,2.75])wheel(steel,0x484644,x+u+dx,v,d,.31,.46,.23,0,84);
        }
      }
      for(const y of [.18,.38,.91,2.47,3.02])b(0,y,0,w,.073,.16,dark);
      b(0,.27,0,w,.19,.085,0x3f4348);break;
    }
    case 'reader':
      ao(x,d,1.36,2.74);b(0,.115,0,w,.21,h,dark);b(0,.593,0,w-.03,.89,h-.05,0xb2bcc1);
      b(0,.958,0,w,.15,h,0x3c5159);b(0,1.05,0,w,.052,h,metal);
      for(const s of [-1,1]){
        b(0,.68,s*.91,.27,.24,.045,0x101c28);
        for(const k of [-1,1])b(k*.036,.69,s*.942,.113,.024,.018,0x74ffbd,light,-k*.63);
        b(s*.21,.59,0,.02,.78,.11,dark);
        b(0,1.19,s*.64,.061,.26,.063,rim);
        b(0,1.37,s*.64,.222,.298,.085,0x1b2833);b(0,1.35,s*.686,.17,.192,.022,0x438ca1,light);
        b(0,1.39,s*.7,.115,.016,.014,0xd0fefa,light);b(0,1.33,s*.7,.066,.016,.014,0x78e7be,light);
      }
      break;
    }
  }
}
// Two linked leaves. Each scissor joint follows its post, rather than stretching
// the entire mesh (wheels and the motor cabinet must retain their proportions).
export function installAccess(lib){
  pedestrians(lib);
  const {root,steel,light,glass}=lib;
  const group=new T.Group();group.name='西门 · 车辆与行人门禁';group.position.set(0,deck,-drive.d);root.add(group);
  const cube=new T.BoxGeometry(),tyre=new T.CylinderGeometry(.5,.5,1,12).rotateX(Math.PI/2);
  const matrix=new T.Matrix4(),rgb=new T.Color();
  function batch(mat,size,geo=cube){
    const model=new T.InstancedMesh(geo,mat,size);
    model.instanceMatrix.setUsage(T.DynamicDrawUsage);model.castShadow=mat===steel;model.receiveShadow=true;
    model.boundingSphere=new T.Sphere(new T.Vector3(),19);model.layers.enable(1);group.add(model);
    let n=0;
    function part(x,y,z,w,h,l,c,a=0){
      matrix.makeRotationZ(a);matrix.scale(scale.set(w,h,l));matrix.setPosition(x,y,z);
      model.setMatrixAt(n,matrix);model.setColorAt(n++,rgb.setHex(c));
    }
    part.flush=()=>{model.count=n;n=0;model.instanceMatrix.needsUpdate=true;model.instanceColor.needsUpdate=true;};return part;
  }
  const scale=new T.Vector3();
  const beam=batch(steel,624),bulb=batch(light,40),rubber=batch(steel,64,tyre),flap=batch(glass,8);
  function vehicle(f){
    const folds=13,tip=.21+f*drive.clear,dx=(drive.outer-tip-.19)/folds;
    for(const side of [-1,1]){
      for(let i=0;i<=folds;i++){
        const x=side*(tip+.19+i*dx);
        beam(x,.84,0,.054,1.36,.33,0x929da3);beam(x,1.56,0,.078,.095,.41,0xe4e1d8);
        beam(x,.22,0,.087,.105,.41,rim);
        for(const s of [-1,1]){
          rubber(x,.139,s*.202,.186,.186,.07,dark);
          beam(x,.856,s*.173,.043,1.362,.046,metal);
          if(i===folds)continue;
          for(const k of [-1,1])beam(x+side*dx*.5,.84,s*(.21+k*.023),Math.hypot(dx,1.19),.053,.039,k===1?0xe3e6e2:0xa0aeb7,Math.atan2(k*1.19,dx));
          beam(x+side*dx*.5,.84,s*.26,.083,.083,.037,0x536268);
          beam(x+side*dx*.5,1.502,s*.147,dx+.01,.04,.055,0xd2d6d8);
        }
      }
      beam(side*tip,.852,0,.396,1.46,.56,0x46515b);beam(side*tip,1.602,0,.41,.09,.57,metal);
      for(const z of [-1,1]){
        beam(side*tip,.86,z*.289,.328,1.35,.021,metal);beam(side*tip,1.19,z*.307,.3,.235,.025,0x18202a);
        bulb(side*tip,1.185,z*.329,.206,.069,.019,f>.92?0x74ffc3:0xff6543);
        for(const y of [.38,.5])bulb(side*tip,y,z*.309,.265,.05,.02,0xffcc75);
      }
    }
    rubber.flush();beam.flush();
  }
  const last=[-1,-1,-1,-1,-1];
  return (pos,battle)=>{
    const x=pos.x,d=-pos.z;
    group.visible=Math.abs(d-drive.d)<165&&Math.abs(x)<168;
    if(!group.visible)return;
    const f=opening(x,d,0,true,battle);
    let changed=f!==last[0];
    last[0]=f;
    for(let i=0;i<walkGates.length;i++){
      const value=opening(x,d,walkGates[i],false,battle);
      changed=changed||value!==last[i+1];last[i+1]=value;
    }
    if(!changed)return;
    vehicle(f);
    for(let i=0;i<walkGates.length;i++)for(const s of [-1,1]){
      const centre=walkGates[i],value=last[i+1],w=.735*(1-value)+.012;
      flap(centre+s*(.78-w*.5),.66,drive.d-walkD,w,.69,.054,0x669baf);
      bulb(centre+s*(.78-w*.5),1,drive.d-walkD,w,.025,.066,value>.9?0x82ffd2:0xf66443);
    }
    bulb.flush();flap.flush();
  };
}
