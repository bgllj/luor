import {addAccess} from './west-access.js';
// West entrance, looking east. Geometry, navigation and radar use the same metre coordinates.
export const college='成都文理学院';
export const pool={x:0,d:-379,r:8.6};
export const portal={d:-465,pier:9.4,width:3.2,depth:7.2,soffit:7.35,top:10.85};
export const entrance=[],avenueTrees=[],lanes=[];
function put(kind,x,d,w,h,height,base=0,round=false){entrance.push({kind,x,d,w,h,height,base,round});}
const {pier,width,depth,soffit,top,d}=portal;
addAccess(put);
put('lintel',0,d,2*pier+width,depth,top,soffit);
put('cascade',0,pool.d,2*pool.r,2*pool.r,.46,0,true);
for(let i=0;i<6;i++)put('weir',0,pool.d,12-i*1.42,12-i*1.42,.58+i*.17,0,true);
for(const side of [-1,1]){
  const place=(kind,x,...args)=>put(kind,side*x,...args);
  for(const z of [-1,1])place('pier',pier,d+z*2.45,width,2.3,top);
  place('lion',8.21,-470.68,2.29,2.62,3.92);
  place('sideBeam',15.35,d,8.7,1.24,6.65,5.55);
  place('post',19.7,d,1.58,2.26,6.9);
  place('screen',27.1,d,13.2,1.02,4.58);
  place('post',33.6,d,1.06,1.58,5.14);
  place('kiosk',6.65,d,2.3,3.35,3.34);
  place('flowers',14.1,-478.5,13.2,3.2,.48);
  place('flowers',26.2,-469.3,10.4,2.5,.52);
  place('flowers',10.4,-455,3.4,5,.46);
  // Centre lane splits into two sweeping arms around the fountain and lawn.
  const arm=[];
  for(let i=0;i<=20;i++){
    const t=i/20;
    arm.push([side*(3.5+10.9*t*t*(3-2*t)),-410+31*t]);
  }
  arm.push([side*14.4,-345]);lanes.push({points:arm,width:7.25});
  for(let j=0;j<12;j++){
    const z=-452+9*j,offset=z<=-410?10.6:Math.min(21.8,10.6+(z+410)*.43);
    const x=side*(offset+.42*Math.sin(j*4.3+side));
    avenueTrees.push({x,d:z,kind:side<0?'ginkgo':'camphor',height:11.7+2*Math.sin(5*j+side)});
    if(j%2===0)place('streetlight',offset-1.43,z+3.85,.27,.27,6.9);
    if(j<5||j>8)place('hedge',offset,z+4.5,1.5,6.45,.65);
  }
  for(const [x,z] of [[22,-458],[25,-452],[30,-455],[32,-461],[22,-428],[24,-416],[25,-405],[27,-387],[26,-367],[29,-353],[35,-472]]){
    avenueTrees.push({x:side*x,d:z,kind:'camphor',height:10+2*Math.cos(x+side)});
  }
  place('hedge',9.55,-361,1.35,17,.7);
  place('flowers',6.9,-354.3,3.4,2.8,.5);
  place('flagpole',13.5,-302,.19,.19,13);
}
put('flagpole',-15.7,-302,.19,.19,14.2);
lanes.push({points:[[0,-467],[0,-410]],width:14.25});
