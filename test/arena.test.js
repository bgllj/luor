import test from 'node:test';
import assert from 'node:assert/strict';
import {controls,player,start,tick,ROUND,bounds,practiceInput} from '../src/arena.js';
import {canWalk} from '../src/explore.js';

const match=(size=2)=>start(Array.from({length:size},(_,id)=>player(id,'旅人'+id)),2);
function run(state,seconds,inputs=new Map()){
  for(let n=0;n<Math.round(seconds*20);n++)tick(state,inputs,.05);
}
const dash={x:0,d:0,yaw:Math.PI/2,dash:true};

test('Four valid spawns, countdown, bounded movement and host clock',()=>{
  const game=match(4);
  for(const p of game.players)assert.ok(canWalk(p.x,p.d));
  const inputs=new Map([[0,controls({x:9,d:0,yaw:0,score:999})]]);
  run(game,2,inputs);
  assert.equal(game.players[0].x,-6);
  run(game,6,inputs);
  assert.equal(game.players[0].x,bounds.right);
  assert.equal(game.players[0].score,0);
  tick(game,inputs,ROUND);
  assert.equal(game.status,'finished');
  assert.equal(game.time,0);
});

test('Reject invalid inputs and normalize diagonal movement',()=>{
  for(const x of [NaN,Infinity,'1',null,undefined])assert.equal(controls({x,d:1,yaw:1}),null);
  assert.deepEqual(controls({x:3,d:4,yaw:0,dash:1,hp:8}),{x:.6,d:.8,yaw:0,dash:false});
});

test('One hit per dash, cooldown, KO, protected respawn and rematch',()=>{
  const game=match(),[a,b]=game.players;
  game.time=ROUND;
  for(let hit=1;hit<=3;hit++){
    a.x=-2;b.x=1;
    tick(game,new Map([[0,dash]]),.1);
    run(game,.3,new Map([[0,dash]]));
    assert.equal(b.hp,3-hit);
    assert.equal(a.hits,hit);
    assert.equal(a.score,hit===3?1:0);
    run(game,1.1);
  }
  assert.ok(b.dead>0);
  run(game,.8);
  assert.equal(b.hp,3);
  assert.ok(b.shield>0);
  const reset=start(game.players,game.weather);
  assert.equal(reset.players[0].score,0);
  assert.equal(reset.players[1].hp,3);
  reset.players.pop();tick(reset,new Map(),.05);
  assert.equal(reset.status,'cancelled');
});

test('Head-on dashes resolve both hits, regardless of array order',()=>{
  const game=match(),[a,b]=game.players;
  game.time=ROUND;a.x=-1;b.x=1;
  tick(game,new Map([[0,dash],[1,{...dash,yaw:-Math.PI/2}]]),.1);
  assert.deepEqual([a.hp,b.hp],[2,2]);
});

test('Practice opponent can approach and score',()=>{
  const game=match(),[a,b]=game.players;
  for(let i=0;i<250;i++)tick(game,new Map([[1,practiceInput(b,a)]]),.05);
  assert.ok(b.score>0);
});
