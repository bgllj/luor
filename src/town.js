// Shared by street geometry, radar, walking, and the host's collision checks.
// Map coordinates are metres east (x) and north (d).
export const plaza={x:-37,d:76};
export const townStart={id:'town',name:'灯市长街',x:-37,d:61,yaw:0,pitch:-.05};
export const townStarts=[[-37,65],[-37,87],[-49,76],[-25,76]];
export const townPads=[...townStarts,[-56,56],[-18,56],[-56,97],[-18,97],[-37,97],
  [-56,76],[-18,76],[-38,47],[0,99],[18,99],[51,105],[81,111]];
export const blocks=[-49.5,-24.5].flatMap(x=>[64.5,87.5].map(d=>({x,d,w:18,h:7,reverse:d<76})));
export const streets=[
  {x:-37,d:77,w:46,h:46}, // market quay
  {x:-38,d:47,w:4,h:16}, // west pier
  {x:2,d:99,w:34,h:4} // east promenade to the arch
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
  return streets.some(r=>inside(x,d,r,-.4))&&!blocks.some(r=>inside(x,d,r,.44)||
    abs(x-r.x)<9.4&&abs(d-r.d)<5.56&&r.reverse===(d>r.d));
}
