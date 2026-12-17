import test from 'node:test';
import assert from 'node:assert/strict';
import {
  docks, destinations, canSail, canWalk, clearWater, closestDock, travel, routeHome, viewpoint, limits
} from '../src/explore.js';

test('Every map point and boat launch is valid in its own weather',()=>{
  for(const weather of [0,1,2]){
    const points=destinations(weather);
    assert.equal(new Set(points.map(a=>a.id)).size,weather===0?9:8);
    for(const {id,boat,x,d} of points){
      assert.ok(boat?canSail(x,d,weather):canWalk(x,d),id);
    }
    for(const dock of docks){
      assert.equal(viewpoint(dock.x,dock.end-.66),dock);
      const {x,d}=clearWater(dock.x,dock.end+4.2,weather);
      assert.ok(canSail(x,d,weather));
      assert.equal(closestDock(x,d),dock);
    }
  }
});

test('Forest trails and side piers reconnect to the main boardwalk',()=>{
  for(const site of destinations(2).filter(a=>['camp','ridge','east','west'].includes(a.id))){
    let {x,d}=site;
    const path=routeHome(x,d);
    assert.ok(path?.length,site.id);
    for(const target of path){
      ({x,d}=travel(x,d,target.x-x,target.d-d,false,2));
      assert.ok(Math.hypot(target.x-x,target.d-d)<.012,site.id);
    }
    assert.ok(Math.hypot(x,d)<.012);
  }
});

test('A boat can cross under the central arch but cannot sail through a pier',()=>{
  const {x,d,yaw}=destinations(2).find(a=>a.id==='far');
  const pass=travel(x,d,Math.sin(yaw)*42,Math.cos(yaw)*42,true,2);
  assert.ok(pass.d>124);
  const stop=travel(0,76,0,-70,true,2);
  assert.ok(stop.d>=docks[0].end+3.5);
  assert.ok(canSail(stop.x,stop.d,2));
});

test('Weather changes put boats on water, even when an island replaces open water',()=>{
  assert.ok(canSail(-51,131,2));
  const {x,d}=clearWater(-51,131,1);
  assert.ok(canSail(x,d,1));
  assert.deepEqual(clearWater(x,d,1),{x,d});
});

test('Long steps respect pier railings, land limits and the edge of the bay',()=>{
  const rail=travel(0,24,70,0,false,1);
  assert.ok(rail.x>1&&rail.x<=1.19);
  assert.ok(!canWalk(limits.land+1,0));
  assert.ok(!canWalk(0,limits.back-1));
  const edge=travel(0,76,0,200,true,1);
  assert.ok(edge.d<=limits.far&&edge.d>limits.far-.15);
});

test('Sunset and rain share the town, bridge and waterfront collision bounds',()=>{
  for(const weather of [0,2]){
    assert.equal(destinations(weather).at(-1).name,'石桥水道');
    assert.ok(!canSail(40,62,weather));
    assert.ok(canSail(51,105,weather));
  }
  assert.equal(destinations(1).at(-1).name,'灯塔湾');
});
