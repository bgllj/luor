import test from 'node:test';
import assert from 'node:assert/strict';
import {campusWalk,campusOrb,starts,pads,places,buildings,bridges,trees} from '../src/campus.js';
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
  for(const {x,d,open,name} of buildings){assert.equal(campusWalk(x,d),open,name);assert.equal(campusOrb(x,d,3),!open,name);}
  for(const r of bridges)assert.ok(campusWalk(r.x,r.d));
  for(const r of trees){assert.ok(!campusWalk(r.x,r.d));assert.ok(campusOrb(r.x,r.d,3));}
  assert.ok(!campusWalk(151,-305)&&!campusWalk(33,-82)&&!campusWalk(0,-500));
  assert.ok(campusWalk(0,-465)&&campusOrb(0,-465,10));
  assert.equal(buildings.filter(o=>o.kind==='dorm').length,24);
});
