// The west entrance is one storey above the square. A single connected walking
// surface runs through the hall to the cross-gallery, then down to each classroom.
export const level=4, lobbyTop=8.5, wings=[-38,0,38];
export const stairs=[{x:0,foot:-304,top:-294,w:14},...wings.map(x=>({x,foot:-246.5,top:-254.5,w:6}))];
export const landings=[
  {x:0,d:-292,w:14,h:4}, {x:0,d:-279,w:14,h:22},
  {x:0,d:-264.25,w:6,h:7.5}, {x:0,d:-257.5,w:82,h:6}
];
export function storey(x,d){
  if(d< -304||d> -246.5||Math.abs(x)>41)return 0;
  for(const r of landings)if(Math.abs(x-r.x)<=r.w/2&&Math.abs(d-r.d)<=r.h/2)return level;
  for(const s of stairs){
    const t=(d-s.foot)/(s.top-s.foot);
    if(t>=0&&t<=1&&Math.abs(x-s.x)<=s.w/2)return level*t;
  }
  return 0;
}
// These same wall, roof and stair cheek volumes are drawn, walked and hit by spells.
export const gallery=[];
function part(kind,x,d,w,h,height,base=0){gallery.push({kind,x,d,w,h,height,base});}
for(const {x,foot,top,w} of stairs){
  const n=24,depth=(top-foot)/n;
  for(let i=0;i<n;i++){
    const d=foot+(i+.5)*depth,y=(i+1)*level/n;
    part('tread',x,d,w,Math.abs(depth),y);
    for(const side of [-1,1])part('cheek',x+side*w/2,d,.36,Math.abs(depth),y+.86);
  }
}
for(const s of [-1,1]){
  part('rail',s*7,-292,.4,4,level+.86);
  part('rail',s*3,-264.25,.38,7.5,level+1.1);
  part('rail',s*22,-260.5,38,.38,level+1.1);
  part('rail',s*19,-254.5,32,.38,level+1.1);
  part('rail',s*41,-257.5,.38,6,level+1.1);
  for(const x of [3,11,19,27,35,41])for(const z of [-260.5,-254.5])part('column',s*x,z,.43,.43,8.2);
  for(const d of [-267.7,-264.3])part('column',s*3,d,.43,.43,8.2);
}
part('roof',0,-257.5,83,7,8.5,8.12);
part('roof',0,-264.5,7,7,8.5,8.12);
