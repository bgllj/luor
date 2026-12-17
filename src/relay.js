import {connect} from 'mqtt';

const encoder=new TextEncoder(),decoder=new TextDecoder();
const broker='wss://broker.emqx.io:8084/mqtt';

// Neither the PeerJS identifier nor the public MQTT topic contains the invitation secret.
export async function roomKeys(code){
  const source=await crypto.subtle.importKey('raw',encoder.encode(code),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode('luor/magic/v5'),
    iterations:120000,hash:'SHA-256'},source,512);
  const id=Array.from(new Uint8Array(bits,0,16),b=>b.toString(16).padStart(2,'0')).join('');
  const key=await crypto.subtle.importKey('raw',bits.slice(32),'AES-GCM',false,['encrypt','decrypt']);
  return {id,key};
}

export async function seal(key,topic,message){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const raw=encoder.encode(JSON.stringify(message));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(topic)},key,raw);
  const packet=new Uint8Array(12+data.byteLength);
  packet.set(iv);packet.set(new Uint8Array(data),12);
  return packet;
}

export async function unseal(key,topic,packet){
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:packet.subarray(0,12),
    additionalData:encoder.encode(topic)},key,packet.subarray(12));
  return JSON.parse(decoder.decode(raw));
}

// Clean sessions, no retained packets or offline queue. Never replay stale movements.
export function openRelay({id,key},host,onReady,onMessage){
  const base='luor/v5/'+id;
  const sendTo=base+(host?'/state':'/input'),receive=base+(host?'/input':'/state');
  const client=connect(broker,{clean:true,keepalive:12,connectTimeout:6000,reconnectPeriod:2200,
    resubscribe:false,queueQoSZero:false,protocolVersion:4});
  let ready=false,closed=false,seq=0;
  client.on('error',()=>{}); // MQTT.js retries until the session's connection deadline.
  client.on('close',()=>{ready=false;});
  client.on('connect',()=>client.subscribe(receive,{qos:0},(err,granted)=>{
    if(closed||err||granted?.[0]?.qos!==0)return;
    ready=true;onReady();
  }));
  client.on('message',async(topic,packet,meta)=>{
    if(closed||meta.retain||topic!==receive||packet.length>(host?1024:32768))return;
    let message;
    try{message=await unseal(key,topic,packet);}catch{return;}
    if(!closed&&Number.isSafeInteger(message?.seq))onMessage(message);
  });
  async function send(message){
    if(!ready||closed||!client.connected||client.stream?.writableLength>16384)return;
    const packet=await seal(key,sendTo,{...message,seq:++seq});
    if(ready&&!closed&&client.connected)client.publish(sendTo,packet,{qos:0,retain:false});
  }
  function close(final){
    if(closed)return;
    closed=true;
    if(final&&ready){
      seal(key,sendTo,{...final,seq:++seq}).then(packet=>{
        if(client.connected)client.publish(sendTo,packet,{qos:0,retain:false});
      }).finally(()=>client.end(false));
    }else client.end(true);
  }
  return {send,close,get ready(){return ready;}};
}
