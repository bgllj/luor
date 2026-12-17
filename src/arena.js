import {starts,pads,plaza as quad,campusWalk,campusOrb,ceiling} from './campus.js';
import {campusTurn} from './campus-nav.js';
import {plaza,townStarts,townPads,battleWalk,stopsOrb} from './town.js';
import {slide,floorAt,nextTurn} from './explore.js';

export const LIMIT=4, ROUND=90, COOLDOWN=.44, SPEED=48;
export const FLAME_CD=5,WARD_CD=8,WARD_TIME=1.6;
export const colors=['#ffca68','#66e4ed','#ff8ea4','#bda0ff'];
export const MAX_HP=120,CHARGE_TIME=1.25,CAST_THRESHOLD=.55,ASCEND=.22,MAX_HOLD=4,SEAL_CD=4;
export const chargeRatio=t=>Math.max(0,Math.min(1,(t-ASCEND)/(CHARGE_TIME-ASCEND)));
const TAG_RADIUS=.46;
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const ground=p=>floorAt(p.x,p.d,p.campus?0:1)+p.lift;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.d-b.d);

export function player(id,name,campus=false){
  const [x,d]=(campus?starts:townStarts)[id],center=campus?quad:plaza;
  return {id,name,x,d,campus,town:!campus,yaw:Math.atan2(center.x-x,center.d-d),pitch:-.032,score:0,shield:0,cool:0,
    hp:MAX_HP,damage:0,ack:0,ackMs:0,charge:0,autoCast:false,sealCD:0,beam:null,dead:0,lift:0,rise:0,shots:0,revivals:0,flameCD:0,wardCD:0,ward:0,spell:"star"};
}

export function start(players,weather){
  return {status:'playing',weather,time:ROUND+3,players:players.map(p=>player(p.id,p.name,weather===0)),orbs:[]};
}

// Guests send controls only. The host simulates movement and all light orbs.
export function controls(data){
  if(!data||![data.x,data.d,data.yaw,data.pitch].every(Number.isFinite))return null;
  const size=Math.max(1,Math.hypot(data.x,data.d));
  return {x:data.x/size,d:data.d/size,yaw:data.yaw%(2*Math.PI),pitch:clamp(data.pitch,-1.34,1.37),
    fire:data.fire===true,hold:data.hold===true,flame:data.flame===true,ward:data.ward===true,jump:data.jump===true,run:data.run===true};
}

function respawn(p,players){
  const rivals=players.filter(other=>other!==p&&!other.dead);
  const nearest=point=>rivals.length?Math.min(...rivals.map(r=>distance(point,r))):19;
  // Stay within reach of the action, but avoid spawning beside another player.
  const candidates=(p.campus?pads:townPads).map(([x,d])=>({x,d}));
  function cost(q){
    const range=nearest(q);
    return Math.abs(range-19)+Math.max(0,10-range)*5+Math.max(0,8-distance(q,p));
  }
  const best=candidates.filter(q=>(p.campus?campusWalk:battleWalk)(q.x,q.d)).sort((a,b)=>cost(a)-cost(b))[0];
  const target=rivals.sort((a,b)=>distance(a,best)-distance(b,best))[0];
  Object.assign(p,best,{shield:2,cool:0,ward:0,hp:MAX_HP,charge:0,autoCast:false,beam:null,dead:0,lift:0,rise:0,revivals:p.revivals+1});
  if(target){
    p.yaw=Math.atan2(target.x-p.x,target.d-p.d);
    p.pitch=Math.atan2(ground(target)-ground(p)-.6,distance(p,target));
  }
  // A late input can replace yaw before the next snapshot is sent.
  p.spawnYaw=p.yaw;p.spawnPitch=p.pitch;
}

function launch(state,p,flame){
  p.shield=0;p.cool=COOLDOWN;p.shots++;
  p.spell=flame?'flame':'star';
  if(flame)p.flameCD=FLAME_CD;
  const forward=SPEED*Math.cos(p.pitch);
  const spread=flame?2:0;
  for(let i=-spread;i<=spread;i++){
    const yaw=p.yaw+i*.092;
    state.orbs.push({id:(p.shots*LIMIT+p.id)*5+i+2,owner:p.id,spell:p.spell,x:p.x,y:ground(p)+1.63,d:p.d,
      vx:forward*Math.sin(yaw),vy:SPEED*Math.sin(p.pitch),vd:forward*Math.cos(yaw),life:2.5});
  }
}

// The host traces the beam against the same cover as ordinary magic.
// Sample the last unobstructed point so splash cannot pass through a wall.
function castSeal(p,players,pending){
  const blocked=p.campus?campusOrb:stopsOrb;
  const power=chargeRatio(p.charge),forward=Math.cos(p.pitch);
  const dx=forward*Math.sin(p.yaw),dd=forward*Math.cos(p.yaw),dy=Math.sin(p.pitch);
  const origin={x:p.x,d:p.d,y:ground(p)+1.63};
  let end=origin,absorbed=false;
  for(let i=1;i<=560;i++){
    const x=origin.x+dx*i*.125,d=origin.d+dd*i*.125,y=origin.y+dy*i*.125;
    if(blocked(x,d,y))break;
    end={x,d,y};
    const hit=players.find(q=>q!==p&&!q.dead&&!q.shield&&
      Math.hypot(x-q.x,d-q.d,y-clamp(y,ground(q)+.43,ground(q)+1.48))<(q.ward?.88:.61));
    if(hit){absorbed=!!hit.ward;break;}
  }
  const radius=2+power*2;
  p.beam={origin,end,radius,age:0,absorbed};
  p.spell='seal';p.shots++;p.cool=COOLDOWN;p.sealCD=SEAL_CD;p.shield=0;
  if(absorbed)return;
  for(const q of players){
    if(q===p||q.dead||q.shield||q.ward)continue;
    const x=q.x-end.x,d=q.d-end.d,y=ground(q)+1-end.y;
    const length=Math.hypot(x,d,y);
    if(length>radius)continue;
    let clear=true;
    for(let r=.12;r<length;r+=.12){
      if(blocked(end.x+x*r/length,end.d+d*r/length,end.y+y*r/length)){clear=false;break;}
    }
    if(clear)pending.push({target:q,owner:p,amount:Math.round(36+39*power)});
  }
}

function move(p,input,dt){
  p.shield=Math.max(0,p.shield-dt);p.cool=Math.max(0,p.cool-dt);
  p.sealCD=Math.max(0,p.sealCD-dt);
  p.flameCD=Math.max(0,p.flameCD-dt);
  p.wardCD=Math.max(0,p.wardCD-dt);
  p.ward=Math.max(0,p.ward-dt);
  if(input){
    p.yaw=input.yaw;p.pitch=input.pitch;
    const step=(p.charge>ASCEND?4.3:input.run?8.8:5.4)*dt;
    const next=slide(p.x,p.d,input.x*step,input.d*step,p.campus?campusWalk:battleWalk);
    p.x=next.x;p.d=next.d;
    if(input.jump&&!p.lift)p.rise=7.8;
  }
  if(p.charge>ASCEND){
    const t=chargeRatio(p.charge);
    const goal=3.6*t*t*(3-2*t);
    if(p.lift<=goal||t===1){
      p.rise=(goal-p.lift)/dt;
      p.lift=goal;
      return;
    }
  }
  p.rise-=17*dt;
  p.lift=Math.max(0,p.lift+p.rise*dt);
  if(!p.lift)p.rise=0;
}

function advance(state,inputs,dt){
  const {players}=state,pending=[],casts=[];
  for(const p of players)if(p.beam&&(p.beam.age+=dt)>.64)p.beam=null;
  for(const p of players){
    if(p.dead){
      p.dead-=dt;
      if(p.dead<=0)respawn(p,players);
      continue;
    }
    const cmd=inputs.get(p.id);
    // Hold is a continuous input. Only a real release may cast early.
    if(!cmd?.hold&&!cmd?.fire)p.autoCast=false;
    const release=cmd?.fire&&!p.autoCast;
    if(cmd?.hold&&!p.sealCD&&!p.autoCast&&!release)p.charge+=dt;
    else if(!release){
      if(p.charge>ASCEND)p.rise=0;
      p.charge=0;
    }
    if(p.charge>ASCEND)p.shield=0;
    move(p,cmd,dt);
    if(p.campus)p.lift=Math.min(p.lift,ceiling(p.x,p.d));
    if(cmd?.ward&&!p.wardCD){
      p.ward=WARD_TIME;p.wardCD=WARD_CD;p.shield=0;
    }
    if(p.charge>=MAX_HOLD||(release&&p.charge>=CAST_THRESHOLD)){
      p.autoCast=!release;
      casts.push(p);
    }else if(cmd?.flame&&!p.flameCD)launch(state,p,true);
    else if(release&&!p.cool)launch(state,p,false);
    if(release&&p.charge<CAST_THRESHOLD){
      if(p.charge>ASCEND)p.rise=0;
      p.charge=0;
    }
  }
  for(const p of casts){
    castSeal(p,players,pending);p.charge=0;p.rise=0;
  }
  const targets=players.filter(p=>!p.dead&&!p.shield).map(p=>({p,base:ground(p)}));
  // Resolve tags together so two players can score in the same instant.
  state.orbs=state.orbs.filter(orb=>{
    const owner=players.find(p=>p.id===orb.owner);
    if(!owner||(orb.life-=dt)<=0)return false;
    orb.x+=orb.vx*dt;orb.y+=orb.vy*dt;orb.d+=orb.vd*dt;
    if((owner.campus?campusOrb:stopsOrb)(orb.x,orb.d,orb.y))return false;
    for(const {p,base} of targets){
      const radius=p.ward?.83:TAG_RADIUS;
      if(p===owner||Math.abs(p.x-orb.x)>radius||Math.abs(p.d-orb.d)>radius)continue;
      const vertical=orb.y-clamp(orb.y,base+.43,base+1.48);
      if(Math.hypot(p.x-orb.x,p.d-orb.d,vertical)<radius){
        if(p.ward)return false;
        pending.push({target:p,owner,amount:orb.spell==='flame'?20:30});
        return false;
      }
    }
    return true;
  });
  for(const {target,owner,amount} of pending){
    if(target.dead)continue;
    owner.damage+=Math.min(amount,target.hp);
    target.hp=Math.max(0,target.hp-amount);
    if(!target.hp){
      target.dead=2;target.charge=target.lift=target.rise=0;owner.score++;
    }
  }
}

// Reuse exactly the same movement, collision and spell rules for a guest's
// local preview. Its one-player scene has no targets and never enters a match.
export function preview(scene,cmd,elapsed){
  simulate(scene,new Map([[scene.players[0].id,cmd]]),elapsed);
}

export function tick(state,inputs,elapsed){
  if(state.status!=='playing')return;
  const before=state.time;
  state.time=Math.max(0,before-elapsed);
  if(state.players.length<2){state.status='cancelled';return;}
  simulate(state,inputs,Math.min(.15,Math.min(before,ROUND)-state.time));
  if(!state.time)state.status='finished';
}

function simulate(state,inputs,dt){
  // Keep the travelled distance small enough for thin trees and moving players.
  while(dt>0){
    const step=Math.min(.2/SPEED,dt);
    advance(state,inputs,step);dt-=step;
  }
}

export function practiceInput(bot,target,time){
  const dx=target.x-bot.x,dd=target.d-bot.d,r=distance(bot,target);
  const yaw=Math.atan2(dx,dd),pitch=Math.atan2(ground(target)-ground(bot)-.55,r);
  const t=ROUND-time;
  const waypoint=(bot.campus?campusTurn:nextTurn)(bot,target);
  const heading=waypoint?Math.atan2(waypoint.x-bot.x,waypoint.d-bot.d):yaw;
  const sway=.085*Math.sin(t*2.1),side=r<22&&!waypoint ? .38*Math.sin(t*1.7) : 0;
  const speed=waypoint||r>15 ? .75 : r<7 ? -.4 : 0;
  const floating=t>8&&t%13<1.48&&!waypoint&&r<24&&!target.dead;
  return {x:Math.sin(heading)*speed+Math.cos(heading)*side,d:Math.cos(heading)*speed-Math.sin(heading)*side,
    yaw:yaw+sway,pitch,
    flame:!waypoint&&!target.dead&&r<20&&t>6&&t%9<.15,
    ward:r<18&&t>4&&t%12<.15,
    hold:floating,fire:!floating&&!waypoint&&!target.dead&&r<38&&
      (bot.charge>=CAST_THRESHOLD||t>2&&t%1.55<.22),run:r>28};
}
