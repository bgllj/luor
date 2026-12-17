import {deck,trees,buildings,nearby,contains,campusHeight,campusWalk} from './campus.js';
const {abs,hypot,min,max,ceil,exp}=Math;
const limit=110;
// Height is always measured from the island datum, not the last floor crossed.
export const groundAt=(x,d)=>campusHeight(x,d)-deck;
const crowns=new Map();
const key=(x,d)=>Math.floor(x/12)*128+Math.floor(d/12);
const roofs=new Map();
function index(map,r,pad){
  const a=abs(r.c)*r.w/2+abs(r.s)*r.h/2+pad,b=abs(r.s)*r.w/2+abs(r.c)*r.h/2+pad;
  for(let i=Math.floor((r.x-a)/12);i<=Math.floor((r.x+a)/12);i++)for(let j=Math.floor((r.d-b)/12);j<=Math.floor((r.d+b)/12);j++){
    const k=i*128+j;if(!map.has(k))map.set(k,[]);map.get(k).push(r);
  }
}
for(const t of trees)index(crowns,{...t,bottom:groundAt(t.x,t.d)+t.height*.46,radius:t.height*.24},5);
for(const b of buildings)index(roofs,b,2);
const empty=[];
// Swept body, or a small probe along the camera boom. The ground collision
// grid remains authoritative for doors, trees, side rails and hanging beams.
export function clear(x,d,y,h=1.87,radius=.39){
  if(y<groundAt(x,d)-1e-6)return false;
  for(const r of nearby(x,d))if(y+h>r.base&&y<r.height+.12&&contains(r,x,d,radius))return false;
  const k=key(x,d);
  for(const t of crowns.get(k)||empty)if(y+h>t.bottom&&y<t.bottom+t.height*.61&&
    (x-t.x)**2+(d-t.d)**2<(t.radius+radius)**2)return false;
  for(const b of roofs.get(k)||empty){
    const rise=b.kind==='gym'||b.kind==='art'?3.7:1.6;
    if(y+h>b.height-.2&&y<b.height+rise&&contains(b,x,d,.59+radius))return false;
    if((b.kind==='dorm'||b.kind==='home')&&y+h>3&&y<b.height&&contains(b,x,d,1.45+radius))return false;
  }
  return true;
}
export function mount(x,d){
  const y=groundAt(x,d);
  if(!campusWalk(x,d)||!clear(x,d,y)||!clear(x,d,y+.46))return null;
  return {x,d,y,vx:0,vd:0,vy:0,speed:0,launch:y+2.5,landing:false};
}
export function hover(p){p.vx=p.vd=p.vy=p.speed=0;}
export function fly(p,dt,{x,d,run},vertical){
  if(vertical){p.launch=null;p.landing=false;}
  const speed=(run?31:14)/max(1,hypot(x,d)),ease=1-exp(-dt*7);
  p.vx+=((p.landing?0:x*speed)-p.vx)*ease;p.vd+=((p.landing?0:d*speed)-p.vd)*ease;
  const target=p.landing?-14:p.launch!==null?min(6,(p.launch-p.y)*6):vertical*(run?17:10);
  p.vy+=(target-p.vy)*(1-exp(-dt*10));
  const n=max(1,ceil(hypot(p.vx,p.vd,p.vy)*dt/.125)),step=dt/n;
  const X=p.x,D=p.d;
  let result='';
  for(let i=0;i<n;i++){
    const floor=groundAt(p.x,p.d),y=min(limit,max(floor,p.y+p.vy*step));
    if(clear(p.x,p.d,y)){
      p.y=y;
      if(y>=limit)p.vy=0;
    }
    else{
      if(p.landing)result='blocked';
      p.launch=null;p.landing=false;p.vy=0;
    }
    if(p.launch!==null&&p.y>=p.launch-.02){p.launch=null;p.vy=0;}
    if(p.y<=floor+.001&&p.vy<=0){
      p.vy=0;
      if(p.landing){
        if(campusWalk(p.x,p.d))return 'land';
        p.landing=false;result='blocked';
      }
    }
    const nx=p.x+p.vx*step,nd=p.d+p.vd*step;
    if(abs(nx)<=337&&clear(nx,p.d,p.y))p.x=nx;else p.vx=0;
    if(nd>=-497&&nd<=-1&&clear(p.x,nd,p.y))p.d=nd;else p.vd=0;
  }
  p.speed=hypot(p.x-X,p.d-D)/dt;
  return result;
}
