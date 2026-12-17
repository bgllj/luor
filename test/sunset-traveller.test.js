import test from 'node:test';
import assert from 'node:assert/strict';
import {player} from '../src/arena.js';
import {sunsetTraveller} from '../src/sunset-traveller.js';
import {floorAt} from '../src/explore.js';

function actor(){
  const p=player(1,'旅人');
  p.yaw=0;
  const {group,update}=sunsetTraveller('#66e4ed',null,()=>()=>{});
  const step=()=>update(p,1/60);
  step();
  return {p,group,step,hips:group.children.filter(a=>a.name==='hip')};
}
test('Sunset boots follow side steps without crossing, then settle back on the ground',()=>{
  const {p,step,hips}=actor();
  const boots=hips.map(h=>h.getObjectByName('boot'));
  let stride=0;
  for(let i=0;i<90;i++){
    p.x+=.09;step();
    assert.ok(hips[0].position.x+boots[0].position.x<hips[1].position.x+boots[1].position.x);
    stride=Math.max(stride,Math.abs(boots[0].position.x));
    assert.ok(Math.abs(boots[0].position.z)<.001);
  }
  assert.ok(stride>.2);
  for(let i=0;i<60;i++)step();
  for(let i=0;i<2;i++)assert.ok(Math.abs(hips[i].position.y+boots[i].position.y-.117)<.001);
});
test('Sunset jump tucks one leg, compresses on landing and resets on respawn',()=>{
  const {p,group,step,hips}=actor();
  const torso=group.getObjectByName('torso');
  const rest=torso.position.y;
  p.lift=1;
  for(let i=0;i<20;i++)step();
  assert.ok(hips[1].getObjectByName('boot').position.y>hips[0].getObjectByName('boot').position.y+.05);
  assert.equal(group.position.y,floorAt(p.x,p.d)+1);
  p.lift=0;step();
  assert.ok(torso.position.y<rest-.08);
  p.dead=1;step();assert.equal(group.visible,false);
  p.dead=0;p.x=-20;step();
  assert.equal(group.position.x,p.x);
  assert.ok(Math.abs(torso.position.y-rest)<.015);
});
