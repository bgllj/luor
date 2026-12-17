import test from 'node:test';
import assert from 'node:assert/strict';
import {campusWalk,campusHeight,campusOrb,ceiling,starts,pads,places,buildings,bridges,trees} from '../src/campus.js';
import {campusRoute} from '../src/campus-nav.js';

test('Campus destinations connect to the promenade without walking through cover or water',()=>{
  for(const point of places.filter(p=>p.d<0)){
    const path=campusRoute(point,{x:0,d:-2});assert.ok(path?.length,point.name);
    let a=point;
    for(const b of path){
      const n=Math.ceil(Math.hypot(b.x-a.x,b.d-a.d)/.1);
      for(let i=0;i<=n;i++)assert.ok(campusWalk(a.x+(b.x-a.x)*i/n,a.d+(b.d-a.d)*i/n),point.name);
      a=b;
    }
  }
});
test('All pads clear, water and solid walls block, main halls and bridges pass',()=>{
  for(const p of [...starts,...pads])assert.ok(campusWalk(...p),p.toString());
  for(const {x,d,open,name} of buildings){assert.equal(campusWalk(x,d),open,name);assert.equal(campusOrb(x,d,campusHeight(x,d)+1.56),!open,name);}
  for(const r of bridges)assert.ok(campusWalk(r.x,r.d));
  for(const r of trees){assert.ok(!campusWalk(r.x,r.d));assert.ok(campusOrb(r.x,r.d,3));}
  assert.ok(!campusWalk(151,-305)&&!campusWalk(33,-82)&&!campusWalk(0,-500));
  assert.ok(campusWalk(0,-465)&&campusOrb(0,-465,10));
  assert.equal(buildings.filter(o=>o.kind==='dorm').length,24);
});
import {start,player,ROUND,tick,practiceInput} from '../src/arena.js';
import {prediction} from '../src/prediction.js';
import {canWalk,routeHome,travel} from '../src/explore.js';
const match=()=>({...start(starts.map((_,i)=>player(i,'同学'+i)),0),time:ROUND});
test('Campus host and 600ms delayed member agree after sprint into real cover and release',()=>{
  const host=match(),guest=prediction();
  assert.deepEqual(host.players.map(p=>[p.x,p.d]),starts);
  const p=host.players[1];Object.assign(p,{x:0,d:-402});
  const packets=[structuredClone(host)];guest.receive(packets[0],1,0);
  for(let i=0;i<50;i++){
    const cmd={x:0,d:i<30?1:0,yaw:0,pitch:0,run:true,seq:i+1};
    guest.sent(cmd,i*100);tick(host,new Map([[1,cmd]]),.1);Object.assign(p,{ack:i+1,ackMs:100});packets.push(structuredClone(host));
    for(let j=1;j<=5;j++){
      const t=i*100+j*20;if(j===5)guest.receive(packets[Math.max(0,i-5)],1,t);
      const q=guest.sample(t).players[1];assert.ok(campusWalk(q.x,q.d));
      if(t===20)assert.ok(q.d>-402);
      if(t===5000)assert.ok(Math.abs(q.d-p.d)<.01&&q.d<-384);
    }
  }
  assert.ok(guest.delay>=600);
});
test('Auto-walk reaches boardwalk via canal from the west gate',()=>{
  let p=places[0];for(const q of routeHome(p.x,p.d,0)){
    p=travel(p.x,p.d,q.x-p.x,q.d-p.d,false,0);assert.ok(Math.hypot(p.x-q.x,p.d-q.d)<.02);
  }
  assert.equal(Math.round(p.d),0);assert.ok(canWalk(0,51,0)&&!canWalk(0,52,0));
});
test('Campus bot routes around the fountain and respawning players stay on land',()=>{
  const game=match(),[hero,bot]=game.players;
  Object.assign(bot,{x:0,d:-405});Object.assign(hero,{x:0,d:-359});
  for(let i=0;i<260;i++){
    tick(game,new Map([[1,{...practiceInput(bot,hero,game.time),fire:false,hold:false,flame:false}]]),.05);
    assert.ok(campusWalk(bot.x,bot.d));
  }
  assert.ok(bot.d>-378);bot.dead=.01;tick(game,new Map(),.05);assert.ok(bot.revivals&&campusWalk(bot.x,bot.d));
});

test('West entrance: three unobstructed passages, solid piers and walkable fountain apron',()=>{
  for(const x of [-14,0,14]){
    const p=travel(x,-475,0,18,false,0);
    assert.ok(Math.abs(p.d+457)<.01);
    for(let d=-469;d<=-461;d+=.25)assert.ok(!campusOrb(x,d,3));
  }
  for(const x of [-9.4,9.4])assert.ok(!campusWalk(x,-467)&&campusOrb(x,-467,4));
  assert.ok(!campusWalk(0,-387)&&campusOrb(0,-387,1.7)&&!campusOrb(0,-387,3));
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32;
    assert.ok(campusWalk(9.3*Math.cos(a),-379+9.3*Math.sin(a)));
  }
});

import {opening,walkGates,walkD,drive} from '../src/west-access.js';
test('Each pedestrian reader and parked vehicle leaf blocks travel and fire, with clearance in open lanes',()=>{
  for(const x of [...walkGates,0]){
    for(const dir of [-1,1]){
      const p=travel(x,walkD-4*dir,0,8*dir,false,0);
      assert.ok(Math.abs(p.d-walkD-dir*4)<.01);
      assert.equal(opening(x,walkD,x,!x,false),1);
      assert.equal(opening(x,walkD+dir*13,x,!x,false),0);
      assert.equal(opening(x,walkD+dir*13,x,!x,true),1);
    }
    assert.ok(!campusOrb(x,walkD,2.35));
  }
  for(const s of [-1,1]){
    for(const x of [13,15,17,4.8]){
      assert.ok(!campusWalk(s*x,walkD)&&campusOrb(s*x,walkD,2.23));
      assert.ok(!campusOrb(s*x,drive.d,3.7));
    }
    assert.ok(campusOrb(14*s,walkD,4.74));
    assert.ok(!campusWalk(8.21*s,-470.68)&&campusOrb(8.21*s,-470.68,4.39));
  }
});

test('Front steps reach 2F and all three branches are walkable in both directions',()=>{
  const ground=campusHeight(0,-310);
  for(const x of [-38,0,38]){
    let p={x:0,d:-310};
    for(const [X,D] of [[0,-279],[0,-257.5],[x,-257.5],[x,-229],[x,-257.5],[0,-257.5],[0,-279],[0,-310]]){
      const n=Math.ceil(Math.hypot(X-p.x,D-p.d)/.13),dx=(X-p.x)/n,dd=(D-p.d)/n;
      for(let i=0;i<n;i++){
        const last=campusHeight(p.x,p.d);p=travel(p.x,p.d,dx,dd,false,0);
        const y=campusHeight(p.x,p.d);
        assert.ok(Math.abs(last-y)<.08&&ceiling(p.x,p.d)>=0);
        assert.ok(!campusOrb(p.x,p.d,y+1.52));
      }
      assert.ok(Math.hypot(p.x-X,p.d-D)<.01,JSON.stringify(p));
      assert.ok(Math.abs(campusHeight(X,D)-ground-(D===-279||D===-257.5?4:0))<1e-6);
    }
    assert.ok(campusRoute({x:0,d:-310},{x,d:-229}));
  }
  assert.ok(campusOrb(0,-279,ground+3)&&campusOrb(0,-257,ground+8.3));
  assert.ok(!campusWalk(19,-260.5)&&!campusWalk(7,-300));
});
