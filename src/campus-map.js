import {landings,stairs} from './academic-link.js';
import {lanes,pool} from './west-axis.js';
import {roads,paving,buildings,trees,items,lakes,channel,bridges,area,places} from './campus.js';
let layer;
function paint(ctx){
  const rect=(r,c)=>{
    ctx.save();ctx.translate(r.x,r.d);ctx.rotate(r.a||0);ctx.fillStyle=c;ctx.fillRect(-r.w/2,-r.h/2,r.w,r.h);ctx.restore();
  };
  rect(area,'#849672');
  for(const r of paving)rect(r,r.type==='track'?'#c16c54':'#ccbf98');
  rect({x:221,d:-400,w:105,h:68},'#5a8a61');
  for(const r of roads)rect(r,'#eadbb8');
  ctx.strokeStyle='#eadbb8';ctx.lineJoin='round';
  for(const {points,width} of lanes){
    ctx.beginPath();ctx.lineWidth=width;ctx.moveTo(...points[0]);
    for(const point of points.slice(1))ctx.lineTo(...point);
    ctx.stroke();
  }
  ctx.fillStyle='#38798c';
  for(const {x,d,w,h} of lakes){ctx.beginPath();ctx.ellipse(x,d,w/2,h/2,0,0,7);ctx.fill();}
  for(let x=-273;x<273;x+=2)ctx.fillRect(x,channel(x)-5,2.2,10);
  for(const r of bridges)rect(r,'#eed9a2');
  for(const {x,d} of trees){ctx.fillStyle='#4c7051';ctx.beginPath();ctx.arc(x,d,2.1,0,7);ctx.fill();}
  for(const r of buildings){
    rect(r,r.kind==='dorm'?'#a6604c':r.kind==='glass'?'#384f69':'#795248');
    if(r.open)rect({...r,w:6},'#e6c995');
  }
  for(const r of landings)rect(r,'#e6c995');
  for(const {x,w,foot,top} of stairs)for(let i=0;i<12;i++)rect({x,w,d:foot+(top-foot)*(i+.5)/12,h:Math.abs(top-foot)/12},i%2?'#d7b684':'#f7ddb2');
  for(const r of items)if(!r.round)rect(r,'#604b47');
  ctx.fillStyle='#376880';ctx.beginPath();ctx.arc(pool.x,pool.d,pool.r,0,Math.PI*2);ctx.fill();
  for(const x of [-38,0,38])ctx.fillStyle='#efd29f',ctx.fillRect(x-2,0,4,x?40:51);
}
export function campusMap(){
  if(!layer){
    layer=document.createElement('canvas');layer.width=2160;layer.height=1800;
    const ctx=layer.getContext('2d');ctx.translate(1080,240);ctx.scale(3,-3);paint(ctx);
  }
  return layer;
}
export function campusRadar(ctx,p,yaw){
  ctx.clearRect(0,0,288,180);ctx.save();ctx.translate(144,90);ctx.rotate(-yaw);
  ctx.drawImage(campusMap(),-1080-3*p.x,-240+3*p.d);ctx.restore();
}
export function campusChart(el,x,d,yaw,jump){
  el.replaceChildren();const map=document.createElement('canvas');map.width=2160;map.height=1800;
  map.getContext('2d').drawImage(campusMap(),0,0);el.append(map);
  const labels={avenue:[4,-379],gate:[0,-469],hall:[0,-282],school:[-65,-223],library:[-109,-390],garden:[18,-150],lake:[149,-292],art:[-254,-379],field:[227,-410],cafe:[242,-344],pier:[0,44],hill:[-164,-50],dorm:[229,-191]};
  const put=(b,X,D)=>{b.style.left=(360+X)/7.2+'%';b.style.top=(80-D)/6+'%';el.append(b);};
  for(const loc of places){
    const b=document.createElement('button');b.className='place';b.dataset.place=loc.id;b.textContent=loc.name;
    b.onclick=()=>jump(loc);put(b,...labels[loc.id]);
  }
  const arrow=document.createElement('div');arrow.id='here';arrow.style.rotate=yaw+'rad';put(arrow,Math.max(-350,Math.min(350,x)),Math.min(71,d));
}
