import test from 'node:test';
import assert from 'node:assert/strict';
import {controls,player,start,tick,ROUND,practiceInput} from '../src/arena.js';
import {battleWalk,props} from '../src/town.js';

const match=(size=2)=>start(Array.from({length:size},(_,id)=>player(id,'旅人'+id)),2);
function run(state,seconds,inputs=new Map()){
  for(let n=0;n<Math.round(seconds*20);n++)tick(state,inputs,.05);
}
const fire={x:0,d:0,yaw:0,pitch:-.032,fire:true};
const shot=(s,cmd=fire)=>tick(s,new Map([[0,cmd]]),.05);

test('Countdown, sprint to shopfront, street limits and clock',()=>{
  const game=match(4);
  for(const p of game.players)assert.ok(battleWalk(p.x,p.d));
  const inputs=new Map([[0,controls({x:9,d:0,yaw:0,pitch:0,run:true,score:999})]]);
  run(game,2,inputs);
  assert.equal(game.players[0].x,-37);
  run(game,6,inputs);
  assert.ok(game.players[0].x>-35&&game.players[0].x<-33);
  assert.equal(game.players[0].score,0);
  tick(game,inputs,ROUND);
  assert.equal(game.status,'finished');
  assert.equal(game.time,0);
});

test('Reject invalid inputs and normalize movement and pitch',()=>{
  for(const x of [NaN,Infinity,'1',null,undefined]){
    assert.equal(controls({...fire,x}),null);
    assert.equal(controls({...fire,pitch:x}),null);
  }
  assert.deepEqual(controls({x:3,d:4,yaw:0,pitch:10,fire:1,score:8}),
    {x:.6,d:.8,yaw:0,pitch:1.37,fire:false,hold:false,flame:false,ward:false,jump:false,run:false});
});

test('Four ranged hits earn one point, cooldown, protected respawn and rematch',()=>{
  const game=match(),[a,b]=game.players;
  game.time=ROUND;
  shot(game);shot(game);
  assert.equal(game.orbs.length,1);
  assert.equal(a.score,0);
  assert.equal(a.x,-37);
  run(game,.4);
  assert.equal(game.orbs.length,0);
  assert.equal(a.score,0);
  assert.equal(b.hp,90);
  for(let n=0;n<3;n++){shot(game);run(game,.45);}
  assert.equal(a.score,1);
  assert.equal(b.hp,0);
  assert.ok(b.dead>0);
  run(game,2);
  assert.equal(b.dead,0);
  assert.equal(b.hp,120);
  assert.ok(b.shield>0&&battleWalk(b.x,b.d));
  Object.assign(b,{x:-37,d:87});
  shot(game);run(game,.5);
  assert.equal(a.score,1);
  tick(game,new Map([[1,fire]]),.05);
  assert.equal(b.shield,0);
  const reset=start(game.players,game.weather);
  assert.equal(reset.players[0].score,0);
  assert.deepEqual(reset.orbs,[]);
  reset.players.pop();tick(reset,new Map(),.05);
  assert.equal(reset.status,'cancelled');
});

test('Orbs respect aim, terrain, trees, and departing players',()=>{
  const game=match(),[a,b]=game.players;
  game.time=ROUND;
  shot(game,{...fire,pitch:1});run(game,.5);
  assert.equal(a.score,0);
  shot(game,{...fire,pitch:-1});run(game,.5);
  assert.equal(game.orbs.length,1);
  run(game,.4);
  assert.equal(game.orbs.length,0);
  const tree=props.find(p=>p.kind==='tree');
  Object.assign(a,{x:tree.x-2,d:tree.d});
  Object.assign(b,{x:tree.x+2,d:tree.d});
  shot(game,{...fire,yaw:Math.PI/2});run(game,.5);
  assert.equal(a.score,0);
  assert.equal(game.orbs.length,0);
  assert.equal(b.hp,120);
  shot(game);assert.equal(game.orbs.length,1);
  game.players=[b,player(2,'new')];run(game,.1);
  assert.equal(game.orbs.length,0);
});

test('Simultaneous hits allow both players to score',()=>{
  const game=match(),[a,b]=game.players;
  game.time=ROUND;
  a.hp=b.hp=30;
  tick(game,new Map([[0,fire],[1,{...fire,yaw:Math.PI}]]),.1);
  run(game,.5);
  assert.deepEqual([a.score,b.score],[1,1]);
});

test('Jumping avoids a passing orb and the player lands again',()=>{
  const game=match(),[a,b]=game.players;
  game.time=ROUND;
  tick(game,new Map([[0,fire],[1,{...fire,fire:false,jump:true}]]),.05);
  run(game,.35);
  assert.ok(b.lift>1.2);
  run(game,.65);
  assert.equal(b.lift,0);
  assert.equal(b.hp,120);
  assert.equal(a.score,0);
});

test('Practice opponent moves and can score',()=>{
  const game=match(),[a,b]=game.players;
  for(let i=0;i<360;i++)tick(game,new Map([[1,practiceInput(b,a,game.time)]]),.05);
  assert.ok(b.score>0);
});

test('Five distinct fireballs share one cast and respect cooldown, even with star held',()=>{
  const game=match(),a=game.players[0];
  game.time=ROUND;
  const fan={...fire,flame:true};
  shot(game,fan);
  assert.equal(game.orbs.length,5);
  assert.equal(new Set(game.orbs.map(o=>o.id)).size,5);
  assert.ok(game.orbs.every(o=>o.spell==='flame'));
  assert.ok(game.orbs[0].vx<0&&game.orbs[4].vx>0);
  assert.equal(a.shots,1);
  run(game,.6,new Map([[0,{...fan,fire:false}]]));
  assert.equal(a.shots,1);
  assert.equal(a.score,0);
  assert.equal(game.players[1].hp,100);
  run(game,4.5);shot(game,fan);
  assert.equal(a.shots,2);
  assert.ok(a.flameCD>4.9);
});

test('Ice ward absorbs incoming magic, expires and cannot be renewed immediately',()=>{
  const game=match(),[a,b]=game.players;
  const shield={...fire,fire:false,ward:true};
  game.time=ROUND;
  tick(game,new Map([[0,fire],[1,shield]]),.05);
  run(game,.6);
  assert.equal(a.score,0);assert.equal(game.orbs.length,0);
  assert.ok(b.ward>0&&b.wardCD>7);
  run(game,1.1);
  tick(game,new Map([[0,{...fire,flame:true}],[1,shield]]),.05);
  assert.equal(b.ward,0);
  run(game,.5);
  assert.equal(a.score,0);assert.equal(b.hp,100);
  assert.equal(controls({...shield,flame:1,ward:'yes'}).ward,false);
});

test('Countdown and death reject spells, rematch resets ability timers',()=>{
  const game=match(),p=game.players[0],cmd={...fire,flame:true,ward:true};
  shot(game,cmd);assert.equal(p.wardCD,0);assert.equal(game.orbs.length,0);
  game.time=ROUND;p.dead=1;
  shot(game,cmd);assert.equal(p.flameCD,0);assert.equal(p.ward,0);
  run(game,1);shot(game,cmd);
  assert.ok(p.flameCD>0&&p.ward>0&&!p.shield);
  const fresh=start(game.players,0).players[0];
  assert.equal(fresh.flameCD+fresh.wardCD+fresh.ward,0);
});

const hold={...fire,fire:false,hold:true,pitch:-.19};
const release={...fire,pitch:hold.pitch};
const charge=(game,seconds)=>run(game,seconds,new Map([[0,hold]]));

test('Aerial sigil strikes multiple players, then the caster lands and cools down',()=>{
  const game=match(3),[a,b,c]=game.players;
  game.time=ROUND;
  Object.assign(c,{x:b.x+2,d:b.d});
  charge(game,1.4);
  assert.equal(a.lift,3.6);
  assert.equal(a.shots,0);
  shot(game,release);
  assert.equal(a.beam.radius,4);
  assert.deepEqual([b.hp,c.hp,a.damage,a.score],[45,45,150,0]);
  assert.ok(a.sealCD>3.9);
  charge(game,1);
  assert.deepEqual([a.lift,a.charge,a.beam],[0,0,null]);
  shot(game);
  assert.equal(a.spell,'star');
});

test('Short press fires a star, cancelled hold lands without casting, sustained hold fires once',()=>{
  const game=match(),a=game.players[0];
  game.time=ROUND;
  charge(game,.15);shot(game);
  assert.equal(a.spell,'star');
  charge(game,.7);
  assert.ok(a.lift>0);
  run(game,1);
  assert.deepEqual([a.lift,a.charge,a.shots],[0,0,1]);
  charge(game,4.8);shot(game,release);
  assert.equal(a.shots,2);
  assert.equal(a.spell,'seal');
  assert.equal(a.lift,0);
});

test('Ward absorbs an aerial beam and partial charge deals less damage',()=>{
  const game=match(),[a,b]=game.players;
  game.time=ROUND;
  charge(game,1.35);
  tick(game,new Map([[0,release],[1,{...fire,fire:false,ward:true}]]),.05);
  assert.equal(a.beam.absorbed,true);
  assert.equal(b.hp,120);
  run(game,4.2);
  charge(game,.6);
  shot(game,{...fire,pitch:-.08});
  assert.ok(b.hp>45&&b.hp<120);
});

test('Airborne movement remains within town and buildings block the beam',()=>{
  const game=match(),[a,b]=game.players;
  game.time=ROUND;
  charge(game,1.4);
  run(game,2,new Map([[0,{...hold,x:1}]]));
  assert.ok(a.x>-37&&battleWalk(a.x,a.d)&&a.lift===3.6);
  Object.assign(b,{x:-15,d:a.d});
  shot(game,{...release,yaw:Math.PI/2,pitch:-.25});
  assert.ok(a.beam.end.x<b.x-4);
  assert.equal(b.hp,120);
});
