import test from 'node:test';
import assert from 'node:assert/strict';
import {player,start,tick,ROUND} from '../src/arena.js';
import {prediction} from '../src/prediction.js';
import {battleWalk} from '../src/town.js';

const idle={x:0,d:0,yaw:Math.PI,pitch:-.032};
const game=()=>({...start([player(0,'host'),player(1,'guest')],0),time:ROUND});
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001, a+' differs from '+b);

// Host processes one 100 ms command per packet. The guest sees the resulting
// snapshot another six packets later, but renders at 50 fps throughout.
function delayed(commands,verify){
  const server=game(),guest=prediction();
  const packets=[structuredClone(server)];
  guest.receive(packets[0],1,0);
  for(let i=0;i<commands.length;i++){
    const cmd={...idle,...commands[i],seq:i+1};
    guest.sent(cmd,i*100);
    tick(server,new Map([[1,cmd]]),.1);
    Object.assign(server.players[1],{ack:i+1,ackMs:100});
    packets.push(structuredClone(server));
    for(let j=1;j<=5;j++){
      const t=i*100+20*j;
      if(j===5)guest.receive(packets[Math.max(0,i+1-6)],1,t);
      verify(guest.sample(t),t);
    }
  }
  return server;
}

test('600ms delay: movement starts on the first frame and stops without a second movement on ack',()=>{
  const commands=Array.from({length:24},(_,i)=>({d:i<10?-1:i<13?1:0}));
  const host=delayed(commands,({players:[,guest]},t)=>{
    const travel=Math.min(t,1000)-Math.max(0,Math.min(t-1000,300));
    close(guest.d,87-5.4*travel/1000);
  });
  close(host.players[1].d,87-5.4*.7);
});

test('Guest prediction respects cover and flight, never scores or applies damage before confirmation',()=>{
  const commands=Array.from({length:25},(_,i)=>({hold:i<14,fire:i===14,pitch:-.19}));
  const host=delayed(commands,({players:[target,guest]},t)=>{
    if(t===1300)close(guest.lift,3.6);
    if(t>1400)assert.equal(guest.shots,1);
    if(t===1420)assert.ok(guest.beam);
    if(t<2100)assert.equal(target.hp,120);
    if(t>=2100)assert.equal(target.hp,45);
    if(t>2200)assert.equal(guest.lift,0);
  });
  assert.equal(host.players[1].damage,75);
  delayed(Array.from({length:18},()=>({x:1,run:true})),({players:[,guest]})=>{
    assert.ok(battleWalk(guest.x,guest.d)&&guest.x<-33);
  });
});

test('Acknowledged fire and jump do not repeat. Death and respawn clear speculative input',()=>{
  const view=prediction(),s=game();
  view.receive(s,1,0);
  view.sent({...idle,jump:true,fire:true,seq:1},0);
  const frame=view.sample(50);
  assert.ok(frame.players[1].lift>0);
  assert.equal(frame.orbs.length,1);
  assert.equal(s.players[1].lift,0);
  assert.equal(s.orbs.length,0);
  const updated=structuredClone(frame);
  Object.assign(updated.players[1],{ack:1,ackMs:50});
  view.receive(updated,1,140);
  assert.equal(view.sample(160).orbs.length,1);
  const dead=structuredClone(s);
  Object.assign(dead.players[1],{dead:2,hp:0});
  view.receive(dead,1,190);
  view.sent({...idle,fire:true,seq:2},195);
  assert.equal(view.sample(210).players[1].hp,0);
  const revived=structuredClone(s);
  Object.assign(revived.players[1],{revivals:1,d:65});
  view.receive(revived,1,2300);
  const p=view.sample(2320).players[1];
  assert.deepEqual([p.d,p.hp,p.lift,p.shots],[65,120,0,0]);
});

test('Remote actors and projectiles move between packets but freeze on a stalled connection',()=>{
  const view=prediction(),s=game(),next=structuredClone(s);
  view.receive(s,1,0);
  tick(next,new Map([[0,{...idle,yaw:0,d:1,fire:true}]]),.1);
  view.receive(next,1,100);
  const a=view.sample(150),b=view.sample(400),c=view.sample(1800);
  assert.ok(a.players[0].d>next.players[0].d&&a.orbs[0].d>next.orbs[0].d);
  assert.equal(b.players[0].d,c.players[0].d);
  assert.equal(b.orbs[0].d,c.orbs[0].d);
});
