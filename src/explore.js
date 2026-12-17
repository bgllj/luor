import {campusWalk,campusHeight,places} from './campus.js';
import {campusRoute} from './campus-nav.js';
import {battleWalk,plaza,townWalk,townFloor,streets,inside} from './town.js';
// Local metres. x points right, d increases toward open water (world z = -d).
export const HEIGHT=1.44;
export const docks=[
  {name:'观景台',x:0,start:1.94,end:51},
  {name:'西码头',x:-38,start:4,end:40},
  {name:'东码头',x:38,start:4,end:40}
];
export const camp={x:-17,d:-23};
export const ridge={x:22,d:-34};
export const limits={land:68,back:-44,water:100,far:171};
const {abs,sin,cos,hypot}=Math;
function smooth(a,b,x){
  const f=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return f*f*(3-2*f);
}
export function coast(x){
  return 3.8+.154*abs(x)+2.3*sin(x*.156)+.88*sin(x*.465);
}
export function terrain(x,d){
  const inland=Math.max(coast(x)-d, (1-smooth(1.6,5,abs(x)))*7.6-d);
  const hill=smooth(8,48,-d);
  const base=HEIGHT+.12*sin(x*.33)*sin(d*.45)+.09*cos(x*.65+d*.21);
  const elevation=base+hill*(6.6+1.5*sin(x*.18+d*.12)+2.9*cos(x*.1-2))+
    2.8*smooth(42,73,abs(x))*smooth(4,18,inland);
  const apron=(1-smooth(1.4,4.8,Math.min(abs(x),abs(abs(x)-38))))*(1-smooth(2,8,abs(d)));
  const fire=1-smooth(3.9,8,hypot(x-camp.x,d-camp.d));
  const ground=elevation*(1-fire)+3.1*fire;
  const flat=Math.min(ground*(1-apron)+1.393*apron,onWood(x,d)?1.393:100);
  return flat*smooth(-3.4,5.7,inland)-.62*(1-smooth(-2,.45,inland))-
      5*smooth(72,82,abs(x))-12*smooth(49,65,-d);
}
export function onWood(x,d){
  return docks.some(a=>d>=(a.x===0?-4:3.6)&&d<a.end+1&&abs(x-a.x)<(d>a.end-5.12?3.66:1.58));
}
export function floorAt(x,d,weather){if(weather===0)return campusHeight(x,d);return onWood(x,d)?HEIGHT:townFloor(x,d)||terrain(x,d);}
export function viewpoint(x,d){
  return docks.find(a=>abs(x-a.x)<=3.07&&d>=a.end-1.55&&d<=a.end+.001);
}
export function closestDock(x,d){
  let result=docks[0],best=Infinity;
  for(const a of docks){
    const dist=hypot(x-a.x,d-a.end);
    if(dist<best){best=dist;result=a;}
  }
  return result;
}
export function trail(x,d){
  return Math.min(abs(d+3.8+1.1*sin(x*.2)),abs(x+17+1.5*sin(.34*d))+(d>0||d<-26?6:0),
    abs(x-22-2.3*sin(.29*d))+(d>0||d<-37?6:0),
    abs(d+28+.22*x+sin(x*.25))+(x<-18||x>23?6:0));
}
export const coves=[
  {id:'base',name:'栈桥起点',x:0,d:0,yaw:.115},
  {id:'camp',name:'松林营地',x:-17,d:-27,yaw:0,pitch:-.14},
  {id:'ridge',name:'望海坡',...ridge,yaw:-.26,pitch:-.21},
  ...docks.map((a,i)=>({...a,id:['view','west','east'][i],d:a.end-.66,yaw:i===1?.37:i===2?-.28:.16})),
  {id:'bay',name:'湖心泛舟',x:2,d:76,yaw:.24,boat:true}
];
export const hasTown=weather=>weather===2;
export function destinations(weather){
  if(weather===0)return places;
  return [...coves,hasTown(weather)?{id:'far',name:'石桥水道',x:55.16,d:85.44,yaw:-.21,boat:true}
    :{id:'far',name:'灯塔湾',x:-20,d:95,yaw:-.61,boat:true}];
}

// A reproducible woodland with open lanes between destinations.
export const trees=[];
let seed=1109;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
for(let k=0;k<1080;k++){
  const x=154*random()-77,d=-52+random()*56;
  if(trail(x,d)<2.1||coast(x)-d<6||Math.abs(x)<4.8&&d>-13||
    hypot(x-camp.x,d-camp.d)<7.1||hypot(x-ridge.x,d-ridge.d)<7.25||
    (d>-31&&x>9&&x<29&&random()<.89)||trees.some(a=>hypot(x-a.x,d-a.d)<3.98))continue;
  const h=5.6+random()*7.4;
  trees.push({x,d,h,r:.29+.024*h});
}

export const shoals=[];
for(const side of [-1,1])for(let i=0;i<24;i++){
  const size=.43+random()*1.73;
  shoals.push({x:side*(14+random()*16),d:13.7+random()*12,r:size});
}

export function canWalk(x,d,weather){
  if(weather===0){
    if(d<=-1)return campusWalk(x,d);
    if(d<=0)return abs(x)<=337;
    return docks.some(a=>abs(x-a.x)<(d>a.end-4.62?3.06:1.19)&&d<=a.end);
  }
  if(weather===undefined&&d>=40&&townWalk(x,d))return true;
  if(abs(x)>limits.land||d<limits.back)return false;
  for(const a of docks){
    const w=abs(x-a.x);
    if(w<3.9 && d>=a.start){
      if(d>a.end)return false;
      if(d<a.end-4.62){
        if(w<=1.19)return true;
        if(w<1.92)return false;
      }else return w<=3.06&&!(w>1.78&&d>a.end-2.53&&d<a.end-1.05);
    }
  }
  if(d>coast(x)-.55)return false;
  if(d>5)return true;
  if(hypot(x-camp.x,d-camp.d)<1.21||hypot(x-camp.x+2.36,d-camp.d)<1.34)return false;
  if(abs(x-camp.x-2.95)<1.93&&abs(d-camp.d-.13)<1.72)return false;
  if(abs(x-ridge.x-2.3)<1.48&&abs(d-ridge.d+1)<.7)return false;
  return !trees.some(a=>abs(x-a.x)<a.r&&hypot(x-a.x,d-a.d)<a.r);
}

function local(x,d,cx,cd,angle){
  return [cos(angle)*(x-cx)+sin(angle)*(d-cd),sin(angle)*(x-cx)-cos(angle)*(d-cd)];
}
export function canSail(x,d,weather){
  if(abs(x)>limits.water||d>limits.far||d<coast(x)+3)return false;
  for(const a of docks){
    if(d<a.end+3.5&&abs(x-a.x)<(d>a.end-7?6.1:4.1))return false;
  }
  if(d<31&&shoals.some(a=>hypot(x-a.x,d-a.d)<a.r*1.55+2.22))return false;
  if(weather===0)return d>=9;
  if(hasTown(weather)){
    for(const [u,v,t,w] of [[-31,62,.6,24.1],[-30,122,.34,24.1],[93,95,-.7,28.6],[40,62,-.6,19.6]]){
      const [a,b]=local(x,d,u,v,t);
      if(abs(a)<w&&b>-11.6&&b<6)return false;
    }
    const [u,v]=local(x,d,51,105,.21);
    const channel=abs(u)<5.9||abs(abs(u)-15)<2.24;
    if(abs(v)<4.5&&abs(u)<36&&!channel)return false;
    if(hypot(abs(u)-36,v)<10.45||hypot(x-16,d-128)<15.25)return false;
    for(const [a,b,r] of [[14,38,8.4],[13,95,8.1],[-10,86,7.4]])
      if(hypot(x-a,d-b)<r)return false;
  }else{
    if(hypot((x+51)/47,(d-131)/23)<1)return false;
  }
  return true;
}

// Small steps keep a fast boat from crossing a thin obstacle in a slow frame.
export function travel(x,d,dx,dd,boat,weather){
  return slide(x,d,dx,dd,boat?canSail:canWalk,weather);
}

export function slide(x,d,dx,dd,free,weather){
  const steps=Math.max(1,Math.ceil(hypot(dx,dd)/.14));
  dx/=steps;dd/=steps;
  for(let i=0;i<steps;i++){
    if(free(x+dx,d+dd,weather)){x+=dx;d+=dd;}
    else if(free(x+dx,d,weather))x+=dx;
    else if(free(x,d+dd,weather))d+=dd;
  }
  return {x,d};
}

export function clearWater(x,d,weather){
  if(canSail(x,d,weather))return {x,d};
  for(let r=1;r<65;r++)for(let n=0;n<40;n++){
    const a=x+r*sin(n*.15708),b=d+r*cos(n*.15708);
    if(canSail(a,b,weather))return {x:a,d:b};
  }
  return {x:0,d:74};
}


// Find a walking route back to the central boardwalk, including from either
// side jetty. Build this grid only when automatic walking is requested on land.
let home;
function buildPaths(start={x:0,d:0},walkable=canWalk){
  const table=new Map(),queue=[{x:start.x,d:start.d,next:null}];
  table.set(start.x*200+start.d,queue[0]);
  for(let i=0;i<queue.length;i++){
    const node=queue[i];
    for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=node.x+u,d=node.d+v,k=x*200+d;
      if(table.has(k)||!walkable(x,d)||!walkable(x-u*.5,d-v*.5))continue;
      const point={x,d,next:node};
      table.set(k,point);queue.push(point);
    }
  }
  return table;
}
function direct(a,b,walkable=canWalk){
  const dx=b.x-a.x,dd=b.d-a.d,n=Math.ceil(hypot(dx,dd)/.15);
  for(let i=1;i<n;i++)if(!walkable(a.x+i*dx/n,a.d+i*dd/n))return false;
  return true;
}
export function routeHome(x,d,weather){
  if(weather===0){
    if(d>0){const dock=closestDock(x,d);return [{x:dock.x,d},{x:dock.x,d:0},{x:0,d:0}];}
    if(d> -1)return [{x,d:0},{x:0,d:0}];
    const path=campusRoute({x,d},{x:0,d:-2});
    return path&&[...path,{x:0,d:0}];
  }
  if(abs(x)<=1.19&&d>=0&&d<=51)return [];
  if(d>=46.38&&d<=51&&abs(x)<=3.06)return [{x:0,d}];
  if(!home)home=buildPaths();
  const start={x,d};
  let node=closestNode(start);
  if(!node)return null;
  const path=[];
  let last=start;
  while(node){
    if(!node.next||!direct(last,node.next)){path.push(node);last=node;}
    node=node.next;
  }
  return path;
}

function closestNode(start,table=home,walkable=canWalk){
  const {x,d}=start;
  let node, best=Infinity;
  for(let a=Math.round(x)-3;a<=x+3;a++)for(let b=Math.round(d)-3;b<=d+3;b++){
    const point=table.get(a*200+b),len=hypot(a-x,b-d);
    if(point&&len<best&&direct(start,point,walkable)){node=point;best=len;}
  }
  return node;
}

// Build the practice grid inside the match boundary, without either exit.
let arenaGrid,trailGoal,paths;
export function nextTurn(start,goal){
  if(direct(start,goal,battleWalk))return null;
  if(!arenaGrid)arenaGrid=buildPaths(plaza,battleWalk);
  const end=closestNode(goal,arenaGrid,battleWalk),first=closestNode(start,arenaGrid,battleWalk);
  if(!end||!first)return null;
  if(end!==trailGoal){
    trailGoal=end;paths=new Map([[end,null]]);
    const queue=[end];
    for(let i=0;i<queue.length;i++){
      const node=queue[i],key=node.x*200+node.d;
      if(!node.links)node.links=[-200,200,-1,1].map(k=>arenaGrid.get(key+k))
        .filter(n=>n&&direct(node,n,battleWalk));
      for(const link of node.links)if(!paths.has(link)){
        paths.set(link,node);queue.push(link);
      }
    }
  }
  let dest=first;
  while(paths.get(dest)&&direct(start,paths.get(dest),battleWalk))dest=paths.get(dest);
  return dest;
}
