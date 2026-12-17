import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mount,fly,clear,groundAt,hover} from '../src/broom.js';
import {gate} from '../src/campus.js';
function advance(p,frames,x=0,d=0,up=0){
  for(let i=0;i<frames;i++){
    const event=fly(p,.12,{x,d,run:true},up);
    assert.ok(clear(p.x,p.d,p.y));
    if(event)return event;
  }
}
test('Broom launches, hovers and descends to the 2F floor without dropping through it',()=>{
  assert.equal(mount(151,-305),null);
  const p=mount(0,-279);advance(p,14);assert.ok(p.y>6&&p.y<6.68);
  advance(p,25,0,0,1);assert.ok(p.y<6.65);
  p.landing=true;assert.equal(advance(p,14),'land');assert.equal(p.y,groundAt(0,-279));
});
test('Boost respects thin poles, crossbeams and the island boundary, but clears the gate aloft',()=>{
  const p=mount(0,-480);advance(p,8);advance(p,6,0,1);assert.ok(p.d>-465);
  const q=mount(0,-480);advance(q,4,0,0,1);hover(q);assert.ok(q.y>6&&q.y<10);advance(q,12,0,1);assert.ok(q.d< -468);
  advance(q,10,0,0,1);advance(q,8,0,1);assert.ok(q.d>-465);
  const pole=mount(13.5,-311);advance(pole,10,0,1);assert.ok(pole.d< -302);
  const r=mount(gate.x,gate.d);advance(r,60,0,-1,1);assert.ok(r.d>=-497&&r.y===110);
});
test('A failed landing over water or roofs keeps the rider in control',()=>{
  for(const [x,d] of [[151,-305],[0,-279]]){
    const p={...mount(gate.x,gate.d),x,d,y:44,launch:null,landing:true};
    assert.equal(advance(p,50),'blocked');assert.ok(!p.landing);
    advance(p,5,0,0,1);assert.ok(p.y>3);
  }
});
