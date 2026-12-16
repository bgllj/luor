import {travel} from './explore.js';

export const LIMIT=4, ROUND=90, COOLDOWN=1.4, DASH=.24;
export const bounds={left:-11,right:11,back:-12,front:1};
export const colors=['#ffca68','#66e4ed','#ff8ea4','#bda0ff'];
const starts=[[-6,-5],[6,-5],[0,-11],[0,0]];
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

export function player(id,name){
  const [x,d]=starts[id];
  return {id,name,x,d,yaw:Math.atan2(-x,-5-d),hp:3,score:0,shield:0,cool:0,dash:0,dead:0,hits:0};
}

export function start(players,weather){
  return {status:'playing',weather,time:ROUND+3,players:players.map(p=>player(p.id,p.name))};
}

// The host accepts directions only. Positions, cooldowns and scores never come from guests.
export function controls(data){
  if(!data||![data.x,data.d,data.yaw].every(Number.isFinite))return null;
  const size=Math.max(1,Math.hypot(data.x,data.d));
  return {x:data.x/size,d:data.d/size,yaw:data.yaw%(2*Math.PI),dash:data.dash===true};
}

function move(p,x,d){
  const next=travel(p.x,p.d,clamp(p.x+x,bounds.left,bounds.right)-p.x,
    clamp(p.d+d,bounds.back,bounds.front)-p.d,false);
  p.x=next.x;p.d=next.d;
}

function respawn(p,players){
  const rivals=players.filter(other=>other!==p&&other.hp);
  const distance=([x,d])=>Math.min(...rivals.map(r=>Math.hypot(r.x-x,r.d-d)));
  const [x,d]=starts.slice().sort((a,b)=>distance(b)-distance(a))[0];
  Object.assign(p,{x,d,hp:3,shield:1.5,cool:0,dead:0});
}

function advance(players,inputs,dt){
  for(const p of players){
    const input=inputs.get(p.id);
    if(!p.hp){
      p.dead-=dt;
      if(p.dead<=0)respawn(p,players);
      continue;
    }
    p.shield=Math.max(0,p.shield-dt);
    p.cool=Math.max(0,p.cool-dt);
    if(input){
      p.yaw=input.yaw;
      if(input.dash&&!p.cool){
        p.dash=DASH;p.cool=COOLDOWN;p.angle=p.yaw;p.shield=0;
      }
    }
    if(p.dash>0){
      const length=18*Math.min(dt,p.dash);
      move(p,Math.sin(p.angle)*length,Math.cos(p.angle)*length);
    }else if(input)move(p,input.x*4.6*dt,input.d*4.6*dt);
  }
  // Resolve simultaneous contacts together so the host has no priority in a clash.
  const contacts=new Map();
  for(const p of players){
    if(!p.dash)continue;
    p.dash=Math.max(0,p.dash-dt);
    for(const target of players){
      if(target===p||!target.hp||target.shield)continue;
      const r=Math.hypot(target.x-p.x,target.d-p.d);
      if(r<1.4&&r<(contacts.get(target)?.r??Infinity))contacts.set(target,{p,r});
    }
  }
  for(const [target,{p}] of contacts){
    p.hits++;
    target.hp--;target.shield=.85;target.dash=0;
    move(target,Math.sin(p.angle)*1.8,Math.cos(p.angle)*1.8);
    if(!target.hp){target.dead=2;p.score++;}
  }
}

export function tick(state,inputs,elapsed){
  if(state.status!=='playing')return;
  const before=state.time;
  state.time=Math.max(0,before-elapsed);
  if(state.players.length<2){state.status='cancelled';return;}
  // Subdivide motion for collision detection. Never replay seconds of stale controls.
  let dt=Math.min(.15,Math.min(before,ROUND)-state.time);
  while(dt>0){
    const step=Math.min(1/60,dt);
    advance(state.players,inputs,step);dt-=step;
  }
  if(!state.time)state.status='finished';
}

export function practiceInput(bot,target){
  const dx=target.x-bot.x,dd=target.d-bot.d,r=Math.hypot(dx,dd);
  const yaw=Math.atan2(dx,dd);
  const speed=target.hp&&r>1.6?.6:0;
  return {x:Math.sin(yaw)*speed,d:Math.cos(yaw)*speed,yaw,dash:!!target.hp&&r<3.6};
}
