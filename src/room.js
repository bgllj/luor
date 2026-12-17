import {Peer} from 'peerjs';
import {LIMIT,player,start,controls,tick,practiceInput} from './arena.js';

const prefix='luor-magic-v1-';
function randomId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
}
export function nickname(value){
  return Array.from(String(value).trim().replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'')).slice(0,10).join('')||'旅人';
}

export function createSession({name,code,weather,practice,input,onState,onError}){
  const host=!code;
  const room=practice?'':code||randomId();
  const connections=new Map(),inputs=new Map();
  let peer,server,closed=false,ready=false,me=0,last=performance.now(),contact=last;
  let state={status:'waiting',weather,players:[player(0,name)]};
  function stop(){
    if(closed)return;
    closed=true;
    clearInterval(loop);
    peer?.destroy();
  }
  function fail(message){
    if(closed)return;
    stop();onError(message);
  }
  function send(conn,data){
    if(conn.open&&conn.dataChannel?.bufferedAmount<32768)conn.send(data);
  }
  function publish(){
    if(closed)return;
    for(const [id,conn] of connections)send(conn,{state,me:id});
    onState(state,me);
  }
  function begin(){
    if(!host||state.status==='playing'||state.players.length<2)return;
    inputs.clear();last=performance.now();
    state=start(state.players,weather);publish();
  }
  function accept(conn){
    let id;
    conn.on('open',()=>{
      if(closed)return;
      const reject=state.status==='playing'?'对战已开始，请等本局结束后加入':
        state.players.length>=LIMIT?'房间已满':null;
      if(reject){
        send(conn,{reject});setTimeout(()=>conn.close(),500);return;
      }
      id=[1,2,3].find(i=>!connections.has(i));
      connections.set(id,conn);
      state.players.push(player(id,nickname(conn.metadata?.name||'旅人')));
      publish();
    });
    conn.on('data',data=>{
      if(connections.get(id)!==conn||state.status!=='playing')return;
      const cmd=controls(data);
      if(!cmd)return;
      cmd.fire ||= !!inputs.get(id)?.fire;
      cmd.flame ||= !!inputs.get(id)?.flame;
      cmd.ward ||= !!inputs.get(id)?.ward;
      cmd.jump ||= !!inputs.get(id)?.jump;
      inputs.set(id,{...cmd,at:performance.now()});
    });
    function remove(){
      if(closed||connections.get(id)!==conn)return;
      connections.delete(id);inputs.delete(id);
      state.players=state.players.filter(p=>p.id!==id);
      if(state.status==='playing'&&state.players.length<2)state.status='cancelled';
      publish();
    }
    conn.on('close',remove);conn.on('error',remove);
  }
  function join(){
    server=peer.connect(prefix+room,{reliable:true,serialization:'json',metadata:{name}});
    server.on('close',()=>fail('房主已离开或连接已断开'));
    server.on('error',()=>fail('无法连接房主，请检查网络后重试'));
    server.on('data',data=>{
      if(closed)return;
      if(data?.reject)return fail(String(data.reject));
      if(!data?.state?.players?.some(p=>p.id===data.me))return;
      ready=true;contact=performance.now();
      state=data.state;me=data.me;onState(state,me);
    });
  }
  const loop=setInterval(()=>{
    const now=performance.now();
    if(!ready){
      if(now-last>16000)fail('连接超时，请检查网络和房间码');
      return;
    }
    if(!host){
      if(now-contact>15000)return fail('房主长时间没有响应，请重新加入');
      if(state.status==='playing')send(server,input());
      return;
    }
    if(state.status==='playing'){
      inputs.set(0,controls(input()));
      if(practice)inputs.set(1,practiceInput(state.players[1],state.players[0],state.time));
      for(const [id,cmd] of inputs)if(now-cmd.at>400)inputs.delete(id);
      tick(state,inputs,(now-last)/1000);
      for(const cmd of inputs.values())if(cmd)cmd.fire=cmd.jump=cmd.flame=cmd.ward=false;
      last=now;publish();
    }else if(now-last>2000){last=now;publish();}
  },50);
  if(practice){
    ready=true;
    state.players.push(player(1,'陪练'));
    queueMicrotask(begin);
  }else{
    try{
      peer=new Peer(prefix+(host?room:'guest-'+randomId()+randomId()),{secure:true,debug:0});
      peer.on('open',()=>{
        if(closed)return;
        if(host){ready=true;publish();}
        else join();
      });
      peer.on('connection',conn=>host?accept(conn):conn.close());
      peer.on('error',err=>{
        if(ready&&err.type==='peer-unavailable')return;
        fail(err.type==='peer-unavailable'?'找不到房间，请核对房间码':
          err.type==='unavailable-id'?'房间码冲突，请重新创建':'联机服务连接失败，请检查网络或尝试单人练习');
      });
      peer.on('disconnected',()=>fail('联机服务已断开，请重试'));
    }catch{queueMicrotask(()=>fail('浏览器不支持 WebRTC，请尝试单人练习'));}
  }
  return {room,host,practice,begin,stop};
}
