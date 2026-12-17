import test from 'node:test';
import assert from 'node:assert/strict';
import {createSession,roomCode} from '../src/room.js';
import {roomKeys,seal,unseal} from '../src/relay.js';

test('Invites accept a code or complete URL and reject malformed or outdated links',()=>{
  for(const input of [' abcde-fgh23 ','https://bgllj.github.io/luor/?v=magic3#room=ABCDEFGH23','#room=abcdefgh23']){
    assert.equal(roomCode(input),'ABCDEFGH23');
  }
  for(const input of ['ABCDEF','https://[?room=abcdef','ABCDEFGH10','https://bgllj.github.io/luor/']){
    assert.equal(roomCode(input),'');
  }
});

test('Relay packets authenticate both the room and message direction',async()=>{
  const a=await roomKeys('ABCDEFGH23'),b=await roomKeys('ABCDEFGH24');
  const message={name:'玩家',seq:2};
  const packet=await seal(a.key,'input',message);
  assert.deepEqual(await unseal(a.key,'input',packet),message);
  await assert.rejects(unseal(b.key,'input',packet));
  await assert.rejects(unseal(a.key,'state',packet));
  packet[16]^=1;
  await assert.rejects(unseal(a.key,'input',packet));
});

test('If WebRTC fails, guests join through the relay and free their slots when leaving',async t=>{
  const clients=new Set();
  function relayFactory({id},host,open,receive){
    let seq=0;
    const link={id,host,receive,ready:true,send(data){
      const packet=structuredClone({...data,seq:++seq});
      for(const other of clients)if(other.host!==host&&other.id===id){
        other.receive(packet);
        other.receive(packet); // Duplicate delivery must not allocate another slot.
      }
    },close(data){clients.delete(link);if(data)link.send(data);}};
    clients.add(link);queueMicrotask(open);
    return link;
  }
  async function enter(code=''){
    const client={};
    let resolve;
    const online=new Promise(done=>{resolve=done;});
    client.session=createSession({code,name:'旅人',weather:0,relayFactory,
      peerFactory(){throw Error('WebRTC unavailable');},
      input:()=>({x:0,d:0,yaw:0,pitch:0}),
      onState(state,id){client.state=state;client.id=id;resolve();},
      onError(message){client.error=message;resolve();}});
    t.after(()=>client.session.stop());
    await online;
    return client;
  }
  const host=await enter(),code=host.session.room;
  assert.equal(roomCode(code),code);
  const a=await enter(code),b=await enter(code),c=await enter(code);
  assert.deepEqual([a.id,b.id,c.id],[1,2,3]);
  assert.equal((await enter(code)).error,'房间已满');
  b.session.stop();
  assert.equal(a.state.players.length,3);
  const next=await enter(code);
  assert.equal(next.id,2);
  host.session.begin();
  assert.equal(c.state.status,'playing');
  assert.match((await enter(code)).error,/对战已开始/);
  a.session.stop();c.session.stop();
  assert.equal(next.state.status,'playing');
  assert.equal(next.state.players.length,2);
  host.session.stop();
  assert.equal(next.error,'房主已离开');
});
