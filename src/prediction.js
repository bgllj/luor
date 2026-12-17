import {campusWalk,campusOrb} from './campus.js';
import {controls,preview,ROUND} from './arena.js';
import {battleWalk,stopsOrb} from './town.js';

const limit=(x,min,max)=>Math.max(min,Math.min(max,x));
const continuous=cmd=>({...cmd,fire:false,jump:false,flame:false,ward:false});

// The host is the only source of health, scores, deaths and respawns. Simulate
// a private copy of our own actor, without any targets, for immediate feedback.
export function prediction(){
  let state,previous,local,scene,me,active,clock=0,arrival=0,shownAt=0;
  let history=[],errorX=0,errorD=0,errorY=0,delay=0,confirmed=0;
  function reset(p,now){
    local={...p,beam:p.beam&&{...p.beam}};
    scene={players:[local],orbs:state.orbs.filter(o=>o.owner===me).map(o=>({...o}))};
    clock=now;active=null;
  }
  function advance(now){
    if(!active||now<=clock)return;
    const elapsed=(now-clock)/1000;
    preview(scene,active,Math.min(.4,elapsed));
    active=continuous(active);
    clock=now;
  }
  function sent(data,now){
    if(!local||local.dead||state.time>ROUND||now-arrival>450)return;
    // Older hosts have no acknowledgements. Never replay inputs twice against them.
    if(!Number.isSafeInteger(local.ack))return;
    const cmd=controls(data);
    if(!cmd)return;
    advance(now);
    clock=now;active=cmd;
    history.push({cmd,seq:data.seq,at:now});
    while(history.length>80||history[0].at<now-1600)history.shift();
  }
  function receive(next,id,now){
    const p=next.players.find(q=>q.id===id);
    const restart=!local||now-arrival>800||p.dead||local.dead||p.revivals!==local.revivals||next.time>ROUND||state.time>ROUND;
    previous=restart?null:state;
    state=next;me=id;arrival=now;
    if(restart||!Number.isSafeInteger(p.ack)){
      history=[];errorX=errorD=errorY=0;shownAt=now;
      reset(p,now);return;
    }
    // Match the snapshot to our local input timeline. No synchronized clocks
    // are needed: ackMs is the time the host simulated with that command.
    advance(now);
    const old=local;
    while(history.length&&(history[0].seq<p.ack||now-history[0].at>1600))history.shift();
    const ack=history[0]?.seq===p.ack?history[0]:null;
    reset(p,now);
    if(ack){
      if(ack.seq!==confirmed){
        const sample=now-ack.at;
        delay=delay?delay*.8+sample*.2:sample;
        confirmed=ack.seq;
      }
      clock=Math.min(ack.at+(p.ackMs||0),history[1]?.at??now);
      active=continuous(ack.cmd);
    }
    for(const entry of history){
      if(entry===ack)continue;
      advance(entry.at);clock=entry.at;active=entry.cmd;
    }
    advance(now);
    // Preserve the displayed position across small corrections, then converge.
    errorX+=old.x-local.x;errorD+=old.d-local.d;errorY+=old.lift-local.lift;
    if(Math.hypot(errorX,errorD)>2.5)errorX=errorD=0;
    if(Math.abs(errorY)>1.5)errorY=0;
  }
  function sample(now){
    const free=local.campus?campusWalk:battleWalk,blocked=local.campus?campusOrb:stopsOrb;
    const dt=Math.max(0,(now-shownAt)/1000);
    shownAt=now;
    advance(Math.min(now,arrival+450));
    const ease=Math.exp(-dt*10);
    errorX*=ease;errorD*=ease;errorY*=ease;
    if(!local.lift&&Math.abs(errorY)<.001)errorY=0;
    const self={...local,lift:limit(local.lift+errorY,0,3.6)};
    if(free(self.x+errorX,self.d+errorD)){
      self.x+=errorX;self.d+=errorD;
    }
    // Bridge gaps between packets, but never keep running a remote player
    // indefinitely when a connection stalls or extrapolate across a respawn.
    const age=limit((now-arrival)/1000,0,.12);
    const span=previous?previous.time-state.time:0;
    const players=state.players.map(p=>{
      if(p.id===me)return self;
      const prev=previous?.players.find(q=>q.id===p.id);
      if(!prev||prev.dead||p.dead||prev.revivals!==p.revivals||span<.01||span>.3)return p;
      const t=Math.min(1.5,age/span),x=p.x+(p.x-prev.x)*t,d=p.d+(p.d-prev.d)*t;
      const other={...p,lift:limit(p.lift+p.rise*age,0,3.6)};
      if(free(x,d)&&Math.hypot(x-p.x,d-p.d)<=age*9){
        other.x=x;other.d=d;
      }
      return other;
    });
    const orbs=scene.orbs.map(o=>({...o}));
    for(const o of state.orbs){
      if(o.owner===me||age>=o.life)continue;
      const x=o.x+o.vx*age,d=o.d+o.vd*age,y=o.y+o.vy*age;
      let clear=true;
      for(let t=0;t<age;t+=.004)if(blocked(o.x+o.vx*t,o.d+o.vd*t,o.y+o.vy*t)){clear=false;break;}
      if(clear&&!blocked(x,d,y))orbs.push({...o,x,d,y,life:o.life-age});
    }
    return {...state,players,orbs};
  }
  return {receive,sent,sample,get delay(){return Math.round(delay);}};
}
