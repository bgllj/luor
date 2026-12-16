import test from 'node:test';
import assert from 'node:assert/strict';
import {firstPerson} from '../src/viewmodel.js';
import {player} from '../src/arena.js';

test('First person overlay reacts to input, lowers during respawn and restores the renderer',()=>{
  const p=player(0,'旅人');
  const model=firstPerson(null);
  const frames=[];
  const renderer={autoClear:true,clearDepth(){},render(scene,camera){
    const rig=scene.children[0];
    frames.push({angle:rig.rotation.x,z:rig.position.z,roll:rig.rotation.z,aspect:camera.aspect});
  }};
  const frame=(yaw=0,aspect=1.6)=>model.render(renderer,aspect,p,.05,yaw,0,1);
  for(let i=0;i<10;i++)frame();
  const rest=frames.at(-1);
  p.shots++;frame();
  assert.ok(frames.at(-1).angle>rest.angle&&frames.at(-1).z>rest.z);
  p.x+=.3;frame(.18,.52);
  assert.equal(frames.at(-1).aspect,.52);
  assert.notEqual(frames.at(-1).roll,rest.roll);
  p.dead=2;
  for(let i=0;i<12;i++)frame();
  const count=frames.length;
  frame();assert.equal(frames.length,count);
  p.dead=0;frame();assert.equal(frames.length,count+1);
  assert.equal(renderer.autoClear,true);
  model.dispose();
});
