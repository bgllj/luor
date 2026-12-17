import {prediction} from './prediction.js';
import PeerJS from 'peerjs';
import {LIMIT,ROUND,player,start,controls,tick,practiceInput} from './arena.js';
import {roomKeys,openRelay} from './relay.js';

const Peer=PeerJS.Peer||PeerJS;
const createPeer=id=>new Peer(id,{secure:true,debug:0});
const prefix='luor-magic-v4-';
function randomId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
}
export function nickname(value){
  return Array.from(String(value).trim().replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'')).slice(0,10).join('')||'旅人';
}
export function roomCode(value){
  let code=String(value).trim();
  if(code.includes('room=')){
    let url;
    try{url=new URL(code,'https://bgllj.github.io/luor/');}catch{return '';}
    code=new URLSearchParams(url.hash.slice(1)).get('room')||url.searchParams.get('room')||'';
  }
  code=code.replace(/[\s-]/g,'').toUpperCase();
  return /^[A-HJ-NP-Z2-9]{10}$/.test(code)?code:'';
}

export function createSession({name,code,weather,practice,input,onState,onError,onStatus=()=>{},relayFactory=openRelay,peerFactory=createPeer}){
  const host=!code,room=practice?'':code||randomId(),tag=randomId();
  // Each slot has either a direct connection or an authenticated relay session.
  const connections=new Map(),inputs=new Map();
  let predicted,sequence=0,previousInput=null;
  let peer,server,keys,relay,closed=false,ready=false,me=0,last=performance.now(),contact=last;
  let sent=0,received=0,peerTarget,signalling=false,triedRelay=false;
  let state={status:'waiting',weather,players:[player(0,name)]};
  function stop(){
    if(closed)return;
    closed=true;clearInterval(loop);
    relay?.close(host?{end:true}:{tag,leave:true});
    peer?.destroy();
  }
  function fail(message){
    if(closed)return;
    stop();onError(message);
  }
  function send(conn,data){
    if(conn.open&&conn.dataChannel?.bufferedAmount<32768)conn.send(data);
  }
  function publish(force=true){
    if(closed)return;
    const seats={};
    for(const [id,link] of connections){
      if(link.conn)send(link.conn,{state,me:id});
      else seats[link.tag]=id;
    }
    // One shared encrypted snapshot for all relay guests, capped at 10 Hz during play.
    const now=performance.now();
    if(Object.keys(seats).length&&(force||now-sent>=95)){
      sent=now;relay.send({state,seats});
    }
    onState(state,me);
  }
  function begin(){
    if(closed||!host||state.status==='playing'||state.players.length<2)return;
    inputs.clear();last=performance.now();
    state=start(state.players,weather);publish();
  }
  function remove(id){
    if(closed||!connections.delete(id))return;
    inputs.delete(id);
    state.players=state.players.filter(p=>p.id!==id);
    if(state.status==='playing'&&state.players.length<2)state.status='cancelled';
    publish();
  }
  function admit(link,guestName){
    const reject=state.status==='playing'?'对战已开始，请等本局结束后加入':
      state.players.length>=LIMIT?'房间已满':null;
    if(reject){
      if(link.conn){
        send(link.conn,{reject});setTimeout(()=>link.conn.close(),500);
      }else relay.send({to:link.tag,reject});
      return;
    }
    const id=[1,2,3].find(i=>!connections.has(i));
    connections.set(id,link);
    state.players.push(player(id,nickname(guestName||'旅人')));
    publish();return id;
  }
  function command(id,data){
    if(state.status!=='playing')return;
    const cmd=controls(data);
    if(!cmd)return;
    for(const key of ['fire','flame','ward','jump'])cmd[key] ||= !!inputs.get(id)?.[key];
    // Accept only an input number, never a guest position or guest clock.
    const seq=Number.isSafeInteger(data.seq)&&data.seq>0?data.seq:0;
    inputs.set(id,{...cmd,seq,at:performance.now()});
  }
  function accept(conn){
    let id;
    conn.on('open',()=>{
      if(!closed)id=admit({conn},conn.metadata?.name);
    });
    conn.on('data',data=>{if(connections.get(id)?.conn===conn)command(id,data);});
    const leave=()=>{if(connections.get(id)?.conn===conn)remove(id);};
    conn.on('close',leave);conn.on('error',leave);
  }
  function fromGuest(msg){
    if(typeof msg.tag!=='string'||!/^[A-HJ-NP-Z2-9]{10}$/.test(msg.tag))return;
    const seen=performance.now();
    for(const [id,link] of connections){
      if(link.tag!==msg.tag)continue;
      if(msg.seq<=link.seq)return;
      link.seen=seen;link.seq=msg.seq;
      if(msg.leave)remove(id);
      else if(msg.join)publish();
      else command(id,msg.input);
      return;
    }
    if(msg.join)admit({tag:msg.tag,seq:msg.seq,seen},msg.name);
  }
  function fromHost(data){
    if(closed)return;
    if(data?.reject)return fail(String(data.reject));
    if(!Array.isArray(data?.state?.players)||!data.state.players.some(p=>p?.id===data.me))return;
    if(!ready)onStatus(relay?'已通过加密中转连接':'已直连');
    ready=true;contact=performance.now();
    state=data.state;me=data.me;
    if(state.status==='playing'){
      predicted??=prediction();
      predicted.receive(state,me,contact);
    }else{predicted=null;previousInput=null;}
    onState(state,me);
  }
  function relayState(msg){
    if(msg.seq<=received)return;
    received=msg.seq;
    if(msg.end)return fail('房主已离开');
    if(msg.to===tag&&msg.reject)return fail(String(msg.reject));
    if(msg.seats?.[tag])fromHost({state:msg.state,me:msg.seats[tag]});
  }
  function requestSeat(){
    sent=performance.now();
    relay.send({tag,join:true,name});
  }
  function fallback(){
    if(closed||ready||triedRelay||!keys)return;
    triedRelay=true;
    onStatus('直连未成功，正在尝试加密中转…');
    function subscribed(){
      if(closed||ready)return;
      // Keep slow direct connections alive until the backup is actually usable.
      server=null;
      const old=peer;peer=null;old?.destroy();
      requestSeat();
    }
    try{relay=relayFactory(keys,false,subscribed,relayState);}
    catch{onStatus('中转不可用，正在等待直连…');}
  }
  function join(){
    if(server||ready||relay?.ready)return;
    onStatus('正在与房主建立直连…');
    let conn;
    try{conn=server=peer.connect(peerTarget,{reliable:true,serialization:'json',metadata:{name}});}
    catch{return fallback();}
    if(!conn)return fallback();
    function lost(){
      if(server!==conn)return;
      if(ready)fail('房主已离开或连接已断开');
      else fallback();
    }
    conn.on('close',lost);conn.on('error',lost);
    conn.on('data',data=>{
      if(server!==conn)return;
      if(relay){relay.close();relay=null;}
      fromHost(data);
    });
  }
  function listening(){
    if(closed)return;
    if(!ready){ready=true;publish();}
    onStatus(signalling&&relay?.ready?'直连和加密中转均可用':relay?.ready?'加密中转可用':'直连可用');
  }
  async function connect(){
    try{keys=await roomKeys(room);}
    catch{return fail('联机需要安全连接，请用新版浏览器打开 HTTPS 游戏网址');}
    if(closed)return;
    peerTarget=prefix+keys.id;
    if(host){
      try{relay=relayFactory(keys,true,listening,fromGuest);}catch{/* Direct play is still possible. */}
    }
    try{
      const client=peer=peerFactory(host?peerTarget:prefix+'guest-'+tag);
      client.on('open',()=>{
        if(closed||peer!==client)return;
        signalling=true;
        if(host)listening();else join();
      });
      client.on('connection',conn=>host?accept(conn):conn.close());
      client.on('error',err=>{
        if(closed||peer!==client)return;
        if(err.type==='unavailable-id'&&host)return fail('房间码冲突，请重新创建');
        if(!host&&!ready)fallback();
      });
      client.on('disconnected',()=>{
        if(closed||peer!==client)return;
        signalling=false;
        if(!host&&!ready)fallback();
        if(host&&relay?.ready)listening();
      });
    }catch{if(!host)fallback();}
  }
  // Frame sampling removes an extra timer interval on key presses and casts.
  // Periodic sends still cover background tabs and unchanged held controls.
  function transmit(now,peek){
    if(relay?!relay.ready:!server?.open||server.dataChannel?.bufferedAmount>=32768)return;
    if(peek&&previousInput){
      const old=previousInput;
      const action=peek.fire||peek.flame||peek.ward||peek.jump||peek.hold!==old.hold;
      const change=peek.run!==old.run||Math.hypot(peek.x-old.x,peek.d-old.d)>.35;
      if(!action&&(!change||now-sent<20)&&now-sent<(relay?98:48))return;
    }else if(previousInput&&now-sent<(relay?95:45))return;
    const cmd={...input(),seq:++sequence};
    previousInput=cmd;sent=now;
    predicted.sent(cmd,now);
    if(relay)relay.send({tag,input:cmd});else send(server,cmd);
  }
  function frame(peek){
    if(!predicted)return state;
    const now=performance.now();
    transmit(now,peek);
    return predicted.sample(now);
  }
  const loop=setInterval(()=>{
    const now=performance.now();
    if(!ready){
      if(!host&&now-last>5000)fallback();
      if(!host&&relay?.ready&&!peer&&now-sent>1500)requestSeat();
      if(now-last>20000)fail(!host&&relay?.ready?'房主未响应，请核对房间码，确认双方已刷新到新版且房主仍在线':'联机服务连接超时，请检查网络后重试');
      return;
    }
    if(!host){
      if(now-contact>15000)return fail('房主长时间没有响应，请重新加入');
      if(state.status==='playing')transmit(now);
      else if(relay?.ready&&now-sent>=2000){sent=now;relay.send({tag});}
      return;
    }
    for(const [id,link] of connections)if(link.tag&&now-link.seen>15000)remove(id);
    if(state.status==='playing'){
      inputs.set(0,controls(input()));
      if(practice)inputs.set(1,practiceInput(state.players[1],state.players[0],state.time));
      for(const [id,cmd] of inputs)if(now-cmd.at>400)inputs.delete(id);
      const before=state.time;
      tick(state,inputs,(now-last)/1000);
      const simulated=Math.max(0,Math.min(150,(Math.min(ROUND,before)-state.time)*1000));
      for(const p of state.players){
        const cmd=inputs.get(p.id);
        if(!cmd?.seq||!simulated)continue;
        p.ackMs=(p.ack===cmd.seq?p.ackMs:0)+Math.round(simulated);
        p.ack=cmd.seq;
      }
      for(const cmd of inputs.values())if(cmd)cmd.fire=cmd.jump=cmd.flame=cmd.ward=false;
      last=now;publish(state.status!=='playing');
    }else if(now-last>2000){last=now;publish();}
  },50);
  if(practice){
    ready=true;
    state.players.push(player(1,'陪练'));
    queueMicrotask(begin);
  }else connect();
  return {room,host,practice,begin,stop,frame,
    get connection(){
      const delay=predicted?.delay;
      return host?'':(relay?'加密中转':'直连')+(delay?' · 操作确认约 '+delay+' ms':'');
    }
  };
}
