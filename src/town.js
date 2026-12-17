// Shared by street geometry, radar, walking, and the host's collision checks.
// Map coordinates are metres east (x) and north (d).
export const plaza={x:-37,d:76};
export const townStart={id:'town',name:'灯市长街',x:-37,d:61,yaw:0,pitch:-.05};
export const townStarts=[[-37,65],[-37,87],[-49,76],[-25,76]];
export const townPads=[...townStarts,[-56,56],[-18,56],[-56,97],[-18,97],[-37,97],
  [-56,76],[-18,76],[-37,57],[-29,76],[-45,76]];
export const blocks=[-49.5,-24.5].flatMap(x=>[64.5,87.5].map(d=>({x,d,w:18,h:7,reverse:d<76})));
export const streets=[
  {x:-37,d:77,w:46,h:46}, // market quay
  {x:-38,d:47,w:4,h:16}, // west pier
  {x:2,d:99,w:34,h:4} // east promenade to the arch
];
export const district=streets[0];
// Shared footprints and heights for scenery, movement, the radar and projectiles.
export const props=[
  ...[[-43,72],[-31,80],[-52,80],[-22,72]].map(([x,d])=>
    ({kind:'stall',x,d,w:3.3,h:1.54,height:1.12})),
  ...[[-32,72],[-42,80],[-54,73],[-20,79],[-46,57],[-27,95]].map(([x,d])=>
    ({kind:'cargo',x,d,w:2.16,h:1.14,height:2.06})),
  ...[[-46,79],[-28,73],[-51,57],[-22,95],[-49,95],[-24,57]].map(([x,d])=>
    ({kind:'tree',x,d,w:1.84,h:1.84,height:.63}))
];
const {abs,cos,sin,PI}=Math;
export const bridge={x:51,d:105,yaw:.21,span:27};
const c=cos(bridge.yaw),s=sin(bridge.yaw);
const along=(x,d)=>(x-bridge.x)*c+(d-bridge.d)*s;
const across=(x,d)=>(x-bridge.x)*s-(d-bridge.d)*c;
export const archHeight=u=>1.5+8.1*cos(PI*Math.min(abs(u),bridge.span)/(2*bridge.span))**2;
export function inside(x,d,r,pad=0){
  return abs(x-r.x)<=r.w*.5+pad&&abs(d-r.d)<=r.h*.5+pad;
}
export function townFloor(x,d){
  if(d<40)return 0;
  if(x>13&&abs(along(x,d))<=35.5&&abs(across(x,d))<=1.8)return archHeight(along(x,d));
  return streets.some(r=>inside(x,d,r))?1.44:0;
}
export function townWalk(x,d){
  if(x>13&&abs(along(x,d))<=35&&abs(across(x,d))<=1.11)return true;
  return streets.some(r=>inside(x,d,r,-.4))&&clearStreet(x,d);
}
function clearStreet(x,d){
  return !props.some(r=>inside(x,d,r,.32))&&!blocks.some(r=>inside(x,d,r,.44)||
    abs(x-r.x)<9.4&&abs(d-r.d)<5.56&&r.reverse===(d>r.d));
}

export function battleWalk(x,d){
  return inside(x,d,district,-.4)&&clearStreet(x,d);
}
export function stopsOrb(x,d,y){
  if(!inside(x,d,district)||y<=1.5)return true;
  if(y<8&&blocks.some(r=>inside(x,d,r,.08)))return true;
  const above=y-1.44;
  return props.some(r=>{
    if(above<=r.height+.07&&inside(x,d,r,.07))return true;
    if(r.kind==='tree')return above<3.5&&Math.hypot(x-r.x,d-r.d)<.27;
    if(r.kind==='stall'){
      const u=abs(x-r.x),v=abs(d-r.d);
      return (above>=2.12&&above<=2.84&&u<1.93&&v<1.21)||
        (above<2.45&&abs(u-1.52)<.13&&abs(v-.62)<.13);
    }
    return false;
  });
}
