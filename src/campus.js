import {gallery,storey,lobbyTop,level,wings} from './academic-link.js';
import {entrance,avenueTrees} from './west-axis.js';
// Metres, looking through the west gate: +x is south/right, +d is east/up, z = -d.
// No renderer / local settings / wall clock here: hosts, predictors and maps share this file.
const {sin,cos,hypot,abs,max,min,round,floor}=Math;
export const deck=1.44;
export const area={x:0,d:-250,w:680,h:500};
export const gate={id:'gate',x:4.2,d:-492,yaw:-.145,pitch:.154,name:'西大门'};
export const plaza={x:0,d:-321};
export const starts=[[0,-332],[0,-310],[-11,-321],[11,-321]];
export const places=[gate,...[
  ['hall','行政楼',-8,-325,.21,.2],['library','图书馆',-41,-413,-.77,.28],
  ['field','运动场',153,-432,.92,-.042],['lake','天鹅湖',143,-329,.43,.024],
  ['school','教学区',-61,-263,.86,.24],['dorm','宿舍区',249,-250,-.29,.12],
  ['art','艺术楼',-245,-420,-.32,.15],['garden','会议中心',-12,-203,.52,.15],
  ['hill','后山',-146,-26,2.83,-.08],['pier','观景台',0,50,.31,-.032],
  ['cafe','商业街',219,-362,.15,.07],['avenue','银杏大道',0,-408,0,.068]
].map(([id,name,x,d,yaw,pitch])=>({id,name,x,d,yaw,pitch}))];
export const roads=[],paving=[],buildings=[],trees=[],items=[],solids=[],bridges=[],lakes=[
  {x:151,d:-305,w:61,h:38},{x:169,d:-294,w:36,h:32},{x:135,d:-310,w:30,h:23},
  {x:-132,d:-402,w:43,h:44},{x:-146,d:-411,w:35,h:24},{x:-116,d:-394,w:31,h:24},
  {x:0,d:-155,w:38,h:20}
];
const cells=new Map();
const key=(x,d)=>floor(x/12)*128+floor(d/12);
const empty=[];
export function nearby(x,d){return cells.get(key(x,d))||empty;}
export function contains(r,x,d,pad=0){
  const u=x-r.x,v=d-r.d;
  if(r.round)return u*u+v*v<(r.w/2+pad)**2;
  return abs(u*r.c+v*r.s)<r.w/2+pad&&abs(v*r.c-u*r.s)<r.h/2+pad;
}
function rect(x,d,w,h,a=0){return {x,d,w,h,a,c:cos(a),s:sin(a)};}
export function offset(r,u,v){return [r.x+u*r.c-v*r.s,r.d+u*r.s+v*r.c];}
function solid(kind,r,height,base=0){
  const o={...r,kind,height,base};solids.push(o);
  const X=(abs(r.w*r.c)+abs(r.h*r.s))/2+1,Z=(abs(r.h*r.c)+abs(r.w*r.s))/2+1;
  for(let i=floor((r.x-X)/12);i<=floor((r.x+X)/12);i++)for(let j=floor((r.d-Z)/12);j<=floor((r.d+Z)/12);j++){
    const k=i*128+j;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(o);
  }
  return o;
}
function item(kind,x,d,w,h,height,a=0){items.push(solid(kind,rect(x,d,w,h,a),height));}
function path(x,d,X,D,w=9,type='road'){
  const r=rect((x+X)/2,(d+D)/2,hypot(X-x,D-d),w,Math.atan2(D-d,X-x));
  (type==='road'?roads:paving).push({...r,type});
}
function square(x,d,w,h,type='stone'){paving.push({...rect(x,d,w,h),type});}
for(const [d,x,X] of [[-466,-309,-34],[-466,34,317],[-344,-312,317],[-269,-275,-104],[-255,86,310],[-206,-285,312],[-92,-267,205],[-71,-250,150],[-29,-212,150]])path(x,d,X,d);
for(const [x,d,D] of [[-313,-466,-270],[-221,-466,-71],[-179,-340,-95],[-78,-344,-29],[81,-344,-71],[192,-344,-207],[249,-255,-95],[317,-467,-205],[119,-466,-344]])path(x,d,x,D);
path(-313,-270,-285,-206);path(-285,-206,-251,-71);path(312,-206,205,-92);path(0,-343,0,-305,12,'stone');
for(const x of [-78,81,-221,0]){
  const r=rect(x,-81.5,x===0?5:11,15);bridges.push(r);
  for(const s of [-1,1])item('rail',x+s*r.w/2,-81.5,.18,15,1.12);
}
path(0,-97,0,1,4,'stone');path(-24,-30,-38,4,3,'stone');path(24,-30,38,4,3,'stone');
path(-227,-311,-80,-311,5,'stone');path(-151,-338,-151,-267,4,'stone');
path(-62,-249,66,-249,5,'stone');path(-53,-221,56,-221,4,'stone');
for(const s of [-1,1]){
  path(s*18,-343,s*54,-309,6,'stone');path(s*54,-309,s*77,-310,5,'stone');
  path(s*8,-409,s*59,-409,3.6,'stone');path(s*15,-388,s*49,-388,3,'stone');path(s*32,-206,s*32,-93,4,'stone');
}
square(0,-479,105,34);square(0,-318,67,46);
for(const r of entrance){
  const o=solid(r.kind,{...rect(r.x,r.d,r.w,r.h),round:r.round,west:true},r.height,r.base);
  if(!r.base&&r.kind!=='weir')items.push(o);
}
for(const {x,d,kind,height} of avenueTrees){
  const trunk=solid('tree',rect(x,d,.56,.56),height);
  trees.push({...trunk,kind,height,avenue:true});
}
square(71,-387,84,70);square(-147,-306,81,43);square(0,-250,134,26);square(-39,-437,31,39,'parking');
square(221,-400,184,92,'track');square(195,-456,112,17,'hoops');square(285,-456,51,17,'tennis');square(106,-374,17,41,'badminton');
for(const [x,d,X,D] of [[-328,-13,328,-13],[-328,-488,328,-488],[-328,-488,-328,-13],[328,-488,328,-13]])path(x,d,X,D,5,'wood');
for(const s of [-1,1]){
  for(const [a,b] of [[34,211],[231,307]])item('wall',s*(a+b)/2,-465,b-a,.36,1.9);
  item('bed',s*19,-318,6,3,.82);item('bed',s*26,-334,4,5,.8);
  item('bench',s*17,-311,3,.72,.95);
  item('rail',149+s*13,-327,23,.18,1.12);
}
item('spire',-147,-306,4,4,10);
item('bus',-63,-475,10,2,3.2);item('board',28,-441,4,.5,2.6);item('vend',-29,-423,1.3,1,2.1);
for(const x of [-48,-43,-38,-33])item('car',x,-448,2.1,4.6,1.5);
for(let i=0;i<9;i++)item(i%3?'bike':'scooter',34+i*1.1,-416,.66,1.8,1.25);
for(const s of [-1,1]){
  for(let j=0;j<2;j++)item('post',221+s*52.5,-400+(j-.5)*7.32,.14,.14,2.44);
  solid('bar',rect(221+s*52.5,-400,.14,7.46),2.56,2.44);
}
item('stand',222,-351,108,5,5.5);
for(let i=0;i<4;i++)for(const s of [-1,1])item('basket',153+i*28+s*12,-456,.24,.24,3.6);
for(const r of gallery)if(r.kind!=='tread')solid('link',rect(r.x,r.d,r.w,r.h),r.height,r.base);
function block(name,kind,x,d,w,h,floors,a=0,open=false){
  const r={...rect(x,d,w,h,a),name,kind,floors,open,step:kind==='gym'?6:kind==='dorm'?3.2:4};
  r.height=r.step*floors+(open?2:0);buildings.push(r);
  r.admin=kind==='hall'&&open;
  r.lobby=open?(r.admin?lobbyTop:6):0;
  r.entry=r.admin?8:open?5.7:3.5;
  const part=(u,v,W,H,top,base=0)=>solid('building',rect(...offset(r,u,v),W,H,a),top,base);
  part(0,0,w,h,r.height,r.lobby);
  if(open){
    for(const s of [-1,1]){
      part(s*(w+14)/4,0,(w-14)/2,h,r.lobby);
      for(const z of [-1,1])part(s*5,z*(h/2-.22),4,.44,r.lobby);
      part(s*5,0,1,4,1.15+(r.admin?level:0));
    }
  }
  if(kind==='class')for(const z of [-1,1])for(let i=1;i<floors;i++){
    const y=i*r.step+(open?2:0);
    part(0,z*(h/2+.8),w,1.8,y+.32,y+.04);
  }
  if(kind==='shop')part(0,-h/2-1.16,w,2.6,3.53,3.24);
  if(kind!=='wing'&&kind!=='shop'){
    const depth=open?4:2.5,span=min(7,w*.34);
    for(const s of [-1,1])part(s*span,-h/2-depth+.45,.5,.5,r.entry);
    part(0,-h/2-depth/2,span*2+1.6,depth,r.entry+.28,r.entry);
  }
}
block('行政楼','hall',0,-279,39,22,6,0,true);
for(const s of [-1,1])block('','wing',s*38,-289,45,18,4,-s*.49);
for(const [i,name] of ['B栋','C栋','D栋'].entries())block(name,'class',wings[i],-229,21,35,5,0,true);
block('图书馆','glass',-52,-380,33,49,6,0,true);
block('实验楼','lab',-124,-364,72,21,5);block('招生处','hall',-47,-429,22,24,3);
block('星空剧场','art',47,-370,32,28,3);block('文澄讲堂','class',47,-433,28,29,3);
block('体育馆','gym',89,-424,44,51,3);block('医务室','lab',301,-332,23,13,2);
block('商业街','shop',240,-329,77,13,2);block('第一食堂','food',252,-289,73,38,3);
block('会议中心','glass',0,-181,46,24,4,0,true);block('第二食堂','food',-6,-117,59,31,3);
block('第二图书馆','glass',-152,-174,28,49,5);block('音乐楼','art',-244,-291,25,24,4);
block('艺术楼','art',-273,-371,54,68,4,0,true);block('国际交流中心','hall',-275,-439,65,32,5);
block('第三食堂','gym',-248,-237,48,29,2);block('水上训练中心','lab',128,-49,62,21,3);
for(const [i,x,d] of [[2,-106,-235],[3,-107,-139],[4,-151,-122],[5,-150,-235]])block(i+'教','class',x,d,33,42,5);
for(const [i,x,d] of [[1,218,-238],[2,281,-238],[3,218,-220],[4,281,-220],[5,202,-184],[6,257,-185],[7,52,-157],[8,112,-157],[9,52,-136],[10,112,-136],[11,52,-111],[12,112,-111],[13,113,-236],[14,161,-236],[15,209,-263],[16,287,-263],[17,-249,-187],[18,-247,-162],[19,-198,-160],[20,-198,-119],[21,-206,-48],[22,-172,-48],[23,-138,-48],[24,-104,-48]])block(i+'栋','dorm',x,d,i>=21?30:36,12,6);
for(const x of [110,158])block('教师公寓','home',x,-185,36,19,8);
export function channel(x){return -81.5+1.45*sin(x*.046);}
export function wet(x,d,pad=0){
  if(abs(x)<273+pad&&abs(d-channel(x))<4.6+pad)return true;
  if(d>-137||d< -436)return false;
  for(const r of lakes)if(((x-r.x)/(r.w/2+pad))**2+((d-r.d)/(r.h/2+pad))**2<1)return true;
  return false;
}
export function campusHeight(x,d){return terrainHeight(x,d)+storey(x,d);}
export function terrainHeight(x,d){
  if(d< -43||d> -4||abs(x)<49)return deck;
  const t=max(0,1-((d+22)/18)**2)*min(1,(abs(x)-49)/38);
  return deck+t*t*(4.2+2.5*cos(x*.055)+sin(x*.22+d*.12));
}
export function campusWalk(x,d,margin=0){
  if(abs(x)>337-margin||d< -497+margin||d> -1-margin)return false;
  if(wet(x,d,.94+margin)&&!bridges.some(r=>contains(r,x,d,-margin)))return false;
  const y=campusHeight(x,d)-deck;
  for(const r of nearby(x,d))if(r.height>y&&r.base<y+1.85&&contains(r,x,d,.37+margin))return false;
  return true;
}
export function campusOrb(x,d,y){
  if(abs(x)>338||d< -498||d>0||y<=campusHeight(x,d)+.06)return true;
  for(const r of nearby(x,d))if(y>=deck+r.base-.1&&y<=deck+r.height+.1&&contains(r,x,d,.1))return true;
  return false;
}
export function ceiling(x,d){
  const y=campusHeight(x,d)-deck;
  let h=y+6;
  for(const r of nearby(x,d))if(r.base>=y+1.85&&contains(r,x,d,.37))h=min(h,r.base);
  return max(0,h-y-1.85);
}
let seed=19281;
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
function tree(x,d,kind){
  if(abs(x)<35&&d< -345||abs(x)<16&&d> -332&&d< -288)return;
  if(abs(x)<4||wet(x,d,2)||nearby(x,d).some(o=>contains(o,x,d,2.8))||
    buildings.some(o=>contains(o,x,d,2.8))||roads.some(o=>contains(o,x,d,1.5))||
    paving.some(o=>contains(o,x,d,1))||places.some(p=>hypot(x-p.x,d-p.d)<4))return;

  const height=5.6+rand()*5;
  const o=solid('tree',rect(x,d,.52,.52),height+campusHeight(x,d)-deck);
  trees.push({...o,height,kind});
}

for(const r of roads)for(let k=-r.w/2+9;k<r.w/2-5;k+=12)for(const s of [-1,1]){
  const [x,d]=offset(r,k,s*7.4);
  if(abs(x)<35&&d< -345)continue;
  if(k+r.w/2>14&&s===1&&round((k+r.w/2)/12)%3===0&&campusWalk(x,d)&&!roads.some(o=>contains(o,x,d,1))&&!paving.some(o=>contains(o,x,d,1)))item('lamp',x,d,.27,.27,5.5);
  else tree(x,d,rand()<.22?'gold':'green');
}
for(let i=0;i<1650;i++)tree(rand()*642-321,-rand()*451-20,['pink','gold','green','green','green'][floor(rand()*5)]);
for(const [x,d] of [[33,-314],[-33,-314],[29,-443],[-29,-443],[129,-324],[186,-323],[-70,-258],[70,-258],[207,-360]]){
  item('bench',x,d,2.8,.66,.9);item('bin',x+2.3,d,.7,.67,1.13);
}
export const pads=[...starts,...places.slice(0,10).map(p=>[p.x,p.d])];
for(let x=-310;x<=310;x+=20)for(let d=-475;d<=-15;d+=20)if(campusWalk(x,d,.25))pads.push([x,d]);
