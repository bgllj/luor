import {plaza,townStarts,townPads,blocks,inside} from './town.js';
import {travel,trees,camp,floorAt,canWalk,docks,nextTurn} from './explore.js';

export const LIMIT=4, ROUND=90, COOLDOWN=.44, SPEED=48;
export const colors=['#ffca68','#66e4ed','#ff8ea4','#bda0ff'];
const TAG_RADIUS=.46;
const starts=[[-9,-4],[9,-4],[0,-13],[0,6]];
const pads=[...starts,[-20,-3],[21,-4],[-17,-27],[22,-34],
  ...docks.flatMap(a=>[[a.x,0],[a.x,a.end-3],[a.x,20]])];
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const ground=p=>floorAt(p.x,p.d)+p.lift;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.d-b.d);

export function player(id,name,weather){
  const town=weather===0;
  const [x,d]=(town?townStarts:starts)[id];
  const focus=town?plaza:{x:0,d:-4};
  return {id,name,x,d,town,yaw:Math.atan2(focus.x-x,focus.d-d),pitch:-.032,score:0,shield:0,cool:0,
    dead:0,lift:0,rise:0,shots:0,revivals:0};
}

export function start(players,weather){
  return {status:'playing',weather,time:ROUND+3,players:players.map(p=>player(p.id,p.name,weather)),orbs:[]};
}

// Guests send controls only. The host simulates movement and all light orbs.
export function controls(data){
  if(!data||![data.x,data.d,data.yaw,data.pitch].every(Number.isFinite))return null;
  const size=Math.max(1,Math.hypot(data.x,data.d));
  return {x:data.x/size,d:data.d/size,yaw:data.yaw%(2*Math.PI),pitch:clamp(data.pitch,-1.34,1.37),
    fire:data.fire===true,jump:data.jump===true,run:data.run===true};
}

function respawn(p,players){
  const rivals=players.filter(other=>other!==p&&!other.dead);
  const nearest=point=>rivals.length?Math.min(...rivals.map(r=>distance(point,r))):19;
  // Stay within reach of the action, but avoid spawning beside another player.
  const candidates=(p.town?[...townPads,...pads]:pads).map(([x,d])=>({x,d}));
  function cost(q){
    const range=nearest(q);
    return Math.abs(range-19)+Math.max(0,10-range)*5+Math.max(0,8-distance(q,p));
  }
  const best=candidates.filter(q=>canWalk(q.x,q.d)).sort((a,b)=>cost(a)-cost(b))[0];
  const target=rivals.sort((a,b)=>distance(a,best)-distance(b,best))[0];
  Object.assign(p,best,{shield:2,cool:0,dead:0,lift:0,rise:0,revivals:p.revivals+1});
  if(target){
    p.yaw=Math.atan2(target.x-p.x,target.d-p.d);
    p.pitch=Math.atan2(ground(target)-ground(p)-.6,distance(p,target));
  }
  // A late input can replace yaw before the next snapshot is sent.
  p.spawnYaw=p.yaw;p.spawnPitch=p.pitch;
}

// Bin trunks by position so each orb only checks nearby scenery.
const trunks=new Map();
const cell=(x,d)=>Math.floor(x/4)*1000+Math.floor(d/4);
for(const t of trees){
  const radius=t.h*.026+.12;
  for(const dx of [-radius,radius])for(const dd of [-radius,radius]){
    const key=cell(t.x+dx,t.d+dd);
    if(!trunks.has(key))trunks.set(key,new Set());
    trunks.get(key).add(t);
  }
}
function blocked({x,d,y},weather){
  if(weather===0&&d>50&&y<8&&blocks.some(r=>inside(x,d,r,.08)))return true;
  const base=floorAt(x,d);
  if(y<=Math.max(.07,base+.06))return true;
  if(Math.abs(d-camp.d-.13)<1.6&&y<5.25-1.3*Math.abs(x-camp.x-2.95)&&Math.abs(x-camp.x-2.95)<1.6)return true;
  const nearby=trunks.get(cell(x,d));
  if(nearby)for(const t of nearby){
    if(y<base+t.h*.7&&Math.hypot(x-t.x,d-t.d)<t.h*.026+.12)return true;
  }
  return false;
}

function launch(state,p){
  p.shield=0;p.cool=COOLDOWN;p.shots++;
  const forward=SPEED*Math.cos(p.pitch);
  state.orbs.push({id:p.shots*LIMIT+p.id,owner:p.id,x:p.x,y:ground(p)+1.63,d:p.d,
    vx:forward*Math.sin(p.yaw),vy:SPEED*Math.sin(p.pitch),vd:forward*Math.cos(p.yaw),life:2.5});
}

function move(p,input,dt){
  p.shield=Math.max(0,p.shield-dt);p.cool=Math.max(0,p.cool-dt);
  if(input){
    p.yaw=input.yaw;p.pitch=input.pitch;
    const step=(input.run?8.8:5.4)*dt;
    const next=travel(p.x,p.d,input.x*step,input.d*step,false,p.town?0:1);
    p.x=next.x;p.d=next.d;
    if(input.jump&&!p.lift)p.rise=7.8;
  }
  p.rise-=17*dt;
  p.lift=Math.max(0,p.lift+p.rise*dt);
  if(!p.lift)p.rise=0;
}

function advance(state,inputs,dt){
  const {players}=state;
  for(const p of players){
    if(p.dead){
      p.dead-=dt;
      if(p.dead<=0)respawn(p,players);
      continue;
    }
    const cmd=inputs.get(p.id);
    move(p,cmd,dt);
    if(cmd?.fire&&!p.cool)launch(state,p);
  }
  const targets=players.filter(p=>!p.dead&&!p.shield).map(p=>({p,base:ground(p)}));
  // Resolve tags together so two players can score in the same instant.
  const tagged=new Map();
  state.orbs=state.orbs.filter(orb=>{
    const owner=players.find(p=>p.id===orb.owner);
    if(!owner||(orb.life-=dt)<=0)return false;
    orb.x+=orb.vx*dt;orb.y+=orb.vy*dt;orb.d+=orb.vd*dt;
    if(blocked(orb,state.weather))return false;
    for(const {p,base} of targets){
      if(p===owner||Math.abs(p.x-orb.x)>TAG_RADIUS||Math.abs(p.d-orb.d)>TAG_RADIUS)continue;
      const vertical=orb.y-clamp(orb.y,base+.43,base+1.48);
      if(Math.hypot(p.x-orb.x,p.d-orb.d,vertical)<TAG_RADIUS){
        if(!tagged.has(p))tagged.set(p,owner);
        return false;
      }
    }
    return true;
  });
  for(const [target,owner] of tagged){
    target.dead=2;target.lift=target.rise=0;owner.score++;
  }
}

export function tick(state,inputs,elapsed){
  if(state.status!=='playing')return;
  const before=state.time;
  state.time=Math.max(0,before-elapsed);
  if(state.players.length<2){state.status='cancelled';return;}
  // Keep the travelled distance small enough for thin trees and moving players.
  let dt=Math.min(.15,Math.min(before,ROUND)-state.time);
  while(dt>0){
    const step=Math.min(.2/SPEED,dt);
    advance(state,inputs,step);dt-=step;
  }
  if(!state.time)state.status='finished';
}

export function practiceInput(bot,target,time){
  const dx=target.x-bot.x,dd=target.d-bot.d,r=distance(bot,target);
  const yaw=Math.atan2(dx,dd),pitch=Math.atan2(ground(target)-ground(bot)-.55,r);
  const t=ROUND-time;
  // Approach boardwalks from the shore instead of running against the waterline.
  const pier=p=>docks.find(a=>p.d>=a.start&&Math.abs(p.x-a.x)<=3.1);
  const from=pier(bot),to=pier(target);
  let waypoint;
  if(bot.town&&(bot.d>40||target.d>40)){
    waypoint=nextTurn(bot,target);
  }else if(from!==to){
    if(from)waypoint={x:from.x,d:-3};
    else if(to)waypoint=Math.abs(bot.x-to.x)>1?{x:to.x,d:-3}:target;
  }
  const heading=waypoint?Math.atan2(waypoint.x-bot.x,waypoint.d-bot.d):yaw;
  const sway=.085*Math.sin(t*2.1),side=r<22&&!waypoint ? .38*Math.sin(t*1.7) : 0;
  const speed=waypoint||r>15 ? .75 : r<7 ? -.4 : 0;
  return {x:Math.sin(heading)*speed+Math.cos(heading)*side,d:Math.cos(heading)*speed-Math.sin(heading)*side,
    yaw:yaw+sway,pitch,fire:!waypoint&&!target.dead&&r<38&&t>2&&t%1.55<.22,run:r>28};
}
