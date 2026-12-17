import test from 'node:test';
import assert from 'node:assert/strict';
import {townPads,townStarts,blocks,bridge,battleWalk,stopsOrb,props} from '../src/town.js';
import {routeHome,floorAt,canWalk,canSail,travel} from '../src/explore.js';
import {start,tick,practiceInput,ROUND} from '../src/arena.js';

function match(){
  const state=start(townStarts.map((_,id)=>({name:String(id),id})),0);
  state.time=ROUND;
  return state;
}

test('All town spawn points have a continuous walking route back to shore',()=>{
  for(const [x,d] of [...townPads,[-38,47],[0,99],[18,99],[51,105],[81,111]]){
    let pos={x,d};
    assert.ok(canWalk(x,d,0));
    const route=routeHome(x,d);
    assert.ok(route?.length);
    for(const next of route){
      pos=travel(pos.x,pos.d,next.x-pos.x,next.d-pos.d,false,0);
      assert.ok(Math.hypot(pos.x-next.x,pos.d-next.d)<.012);
    }
    assert.ok(Math.hypot(pos.x,pos.d)<.012);
  }
});

test('Streets block boats, west crossing is sunset only, arch has a raised walkable deck',()=>{
  assert.ok(!canSail(-37,76,0));
  for(const r of blocks)assert.ok(!canWalk(r.x,r.d,0));
  for(const weather of [0,1,2]){
    const stop=travel(-38,39,0,36,false,weather);
    assert.ok(weather===0?stop.d>74:stop.d<=40);
  }
  const c=Math.cos(bridge.yaw),s=Math.sin(bridge.yaw);
  for(let u=-34;u<=34;u+=.25){
    const x=51+u*c,d=105+u*s;
    assert.ok(canWalk(x,d,0));
    assert.ok(floorAt(x,d)>=1.5);
  }
  assert.equal(floorAt(51,105),9.6);
  assert.ok(canSail(51,105,0));
});

test('Town match starts on the crossroads, walls block light orbs and respawn stays reachable',()=>{
  const state=match(),[a,b]=state.players;
  assert.deepEqual(state.players.map(p=>[p.x,p.d]),townStarts);
  Object.assign(b,{x:-59,d:65});
  tick(state,new Map([[0,{x:0,d:0,yaw:-Math.PI/2,pitch:0,fire:true}]]),.12);
  assert.equal(state.orbs.length,0);
  b.dead=.01;tick(state,new Map(),.05);
  assert.equal(b.revivals,1);
  assert.ok(battleWalk(b.x,b.d));
  assert.equal(a.score,0);
});

test('Practice traveller can take a side alley around a shop',()=>{
  const state=match(),[target,bot]=state.players;
  Object.assign(target,{x:-59,d:64});
  Object.assign(bot,{x:-37,d:64});
  for(let i=0;i<160;i++){
    const cmd=practiceInput(bot,target,state.time);
    tick(state,new Map([[1,{...cmd,fire:false}]]),.05);
    assert.ok(battleWalk(bot.x,bot.d));
  }
  assert.ok(bot.x<-58);
});

test('Both town exits block sprint jumps in every weather but remain open in exploration',()=>{
  for(const weather of [0,1,2]){
    const state=start(match().players,weather);
    state.time=ROUND;
    assert.ok(state.players.every(p=>battleWalk(p.x,p.d)));
    for(const [x,d,dx,dd] of [[-38,56,0,-1],[-16,98,1,0]]){
      const p=state.players[0];
      Object.assign(p,{x,d});
      const cmd={x:dx,d:dd,yaw:0,pitch:0,run:true,jump:true};
      for(let i=0;i<16;i++){
        tick(state,new Map([[0,cmd]]),.1);
        assert.ok(battleWalk(p.x,p.d));
      }
      assert.ok(Math.hypot(p.x-x,p.d-d)>1.5);
      const outside=travel(x,d,dx*6,dd*6,false,0);
      assert.ok(!battleWalk(outside.x,outside.d)&&canWalk(outside.x,outside.d,0));
      assert.ok(stopsOrb(outside.x,outside.d,3));
    }
  }
});

test('Cover respects projectile height, all town pads are clear and connected',()=>{
  for(const r of props){
    assert.ok(!battleWalk(r.x,r.d));
    assert.ok(stopsOrb(r.x,r.d,1.9));
    assert.equal(stopsOrb(r.x,r.d,3.07),r.kind!=='stall');
    assert.ok(!stopsOrb(r.x,r.d,5.6));
  }
  const queue=[[-37,76]],seen=new Set(['-37,76']);
  for(const [x,d] of queue){
    for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1]]){
      const key=[x+u,d+v].join(',');
      if(seen.has(key)||!battleWalk(x+u,d+v)||!battleWalk(x+u/2,d+v/2))continue;
      queue.push([x+u,d+v]);seen.add(key);
    }
  }
  for(const pad of townPads)assert.ok(seen.has(pad.join(',')),pad.join(','));
});
