import {campusWalk} from './campus.js';
// Sparse A* on a two-metre lattice; test edges, not just endpoints (narrow rails).
const dist=(a,b)=>Math.hypot(a.x-b.x,a.d-b.d);
const edges=new Map();
const key=(x,d)=>x*1024+d;
function clear(a,b,margin=.11){
  const n=Math.ceil(dist(a,b)/.1);
  for(let i=1;i<=n;i++)if(!campusWalk(a.x+(b.x-a.x)*i/n,a.d+(b.d-a.d)*i/n,margin))return false;
  return true;
}
function snap(p){
  let best,r=6;
  for(let x=Math.round(p.x/2)*2-4;x<=p.x+4;x+=2)for(let d=Math.round(p.d/2)*2-4;d<=p.d+4;d+=2){
    const q={x,d};if(dist(p,q)<r&&clear(p,q,0)){r=dist(p,q);best=q;}
  }
  return best;
}
function links(p){
  const id=key(p.x,p.d);
  if(!edges.has(id)){
    const a=[];
    for(let i=-2;i<=2;i+=2)for(let j=-2;j<=2;j+=2){
      const q={x:p.x+i,d:p.d+j};if((i||j)&&clear(p,q))a.push(q);
    }
    edges.set(id,a);
  }
  return edges.get(id);
}
export function campusRoute(from,to){
  if(clear(from,to))return [to];
  const start=snap(from),end=snap(to);if(!start||!end)return null;
  const heap=[],best=new Map();
  function push(p,g,parent){
    const id=key(p.x,p.d);if(best.has(id)&&best.get(id)<=g)return;
    best.set(id,g);
    const node={p,g,parent,f:g+1.12*dist(p,end)};
    let i=heap.length;
    while(i&&heap[(i-1)>>1].f>node.f){heap[i]=heap[(i-1)>>1];i=(i-1)>>1;}
    heap[i]=node;
  }
  push(start,0,null);
  while(heap.length){
    const node=heap[0],last=heap.pop(),{p,g}=node;
    if(heap.length){
      let i=0;
      while(2*i+1<heap.length){
        let j=2*i+1;if(heap[j+1]?.f<heap[j].f)j++;
        if(last.f<=heap[j].f)break;
        heap[i]=heap[j];i=j;
      }
      heap[i]=last;
    }
    if(g>best.get(key(p.x,p.d)))continue;
    if(!dist(p,end)){
      const raw=[to];for(let a=node;a;a=a.parent)raw.push(a.p);
      const path=[];let anchor=from;
      for(let i=raw.length-1;i>=0;i--){
        while(i>0&&clear(anchor,raw[i-1]))i--;
        anchor=raw[i];path.push(anchor);
      }
      return path;
    }
    for(const q of links(p))push(q,g+dist(p,q),node);
  }
  return null;
}
const tracks=new WeakMap();
export function campusTurn(bot,target){
  if(clear(bot,target))return null;
  let info=tracks.get(bot);
  if(!info||dist(info.goal,target)>4||!info.route.length||!clear(bot,info.route[0])){
    const goal={x:target.x,d:target.d};
    info={goal,route:campusRoute(bot,goal)||[]};tracks.set(bot,info);
  }
  const path=info.route;
  while(path.length>1&&clear(bot,path[1]))path.shift();
  return path[0]||null;
}
