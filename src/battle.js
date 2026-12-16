import {ROUND,COOLDOWN,colors} from './arena.js';
import {arenaView} from './arena-view.js';
import {createSession,nickname} from './room.js';
import sound from './audio.js';

const $=id=>document.getElementById(id);
const valid=/^[A-HJ-NP-Z2-9]{6}$/;
export function battle({scene,show,hide,enter,restore,readInput,weather,readPref,savePref}){
  let session,state,me,view,queued=false,last,rosterKey='',feedback=0;
  $('nickname').value=readPref('nickname','');
  function open(){
    show();
    $('setup').hidden=!!session;
    $('lobby').hidden=!state;
    $('roomClose').hidden=!!state&&!view;
    $('roomTitle').textContent=view?'对战中':'潮汐冲刺';
    $('roomStatus').textContent='';
    if(view)lobby();
  }
  function leave(reason=''){
    session?.stop();session=state=null;
    finish();
    if(reason){open();$('roomStatus').textContent=reason;}
    else hide();
  }
  function close(){
    if(view)hide();
    else leave();
  }
  function finish(){
    if(!view)return;
    view.dispose();view=null;
    document.body.classList.remove('playing');
    $('battle').hidden=true;
    restore();
  }
  function lobby(){
    const playing=!!view,players=state.players;
    $('setup').hidden=true;$('lobby').hidden=false;
    $('roomClose').hidden=!playing;
    $('invite').hidden=session.practice||playing;
    $('code').textContent=session.room;
    $('leaveRoom').textContent=session.practice?'结束练习':'退出房间';
    $('startRound').hidden=!session.host&&!playing;
    $('startRound').disabled=players.length<2;
    $('startRound').textContent=playing?'继续对战':state.status==='waiting'?'开始对战':'再来一局';
    const ranked=[...players].sort((a,b)=>b.score-a.score);
    const winners=ranked.filter(p=>p.score===ranked[0].score);
    $('roomTitle').textContent=playing?'对战中':state.status==='cancelled'?'对手已离开':
      state.status==='finished'?(winners.length>1?'平局':ranked[0].name+' 获胜'):'等待开局';
    $('roster').replaceChildren(...ranked.map(p=>{
      const row=document.createElement('div'),label=document.createElement('span'),score=document.createElement('b');
      row.className='row';label.style.color=colors[p.id];
      label.textContent=p.name+(p.id===me?'（我）':'')+(p.id===0&&!session.practice?' · 房主':'');
      score.textContent=p.score+' 分';row.append(label,score);return row;
    }));
    $('lobbyHelp').textContent=playing?'对战仍在进行，打开房间不会暂停计时。':
      players.length<2?'把邀请链接发给朋友，至少 2 人即可开始。':
      (session.host?'':'等待房主开始。')+'面朝对手按空格或点「冲刺」。雷达上的箭头是你，其他圆点是对手。';
  }
  function update(next,id){
    state=next;me=id;
    if(state.status!=='playing'){
      if(view){sound.finish();finish();show();}
      lobby();return;
    }
    const p=state.players.find(p=>p.id===id);
    if(!view){
      view=arenaView(scene,$('radar'));last={...p};queued=false;rosterKey='';feedback=0;
      document.body.classList.add('playing');$('battle').hidden=false;
      $('guard').textContent='';$('impact').className='';
      enter(p,state.weather);hide();
    }
    if(p.hp<last.hp||p.hits>last.hits||p.dash>last.dash){
      const hurt=p.hp<last.hp;
      $('impact').className=hurt?'hurt':'rush';
      if(hurt||p.hits>last.hits){
        $('guard').textContent=hurt?'受到碰撞':p.score>last.score?'击倒 +1':'命中';
        feedback=performance.now()+550;
        if(hurt)sound.land();else sound.chime(p.hits);
      }else sound.paddle();
    }else $('impact').className='';
    last={...p};
    const seconds=Math.min(ROUND,Math.ceil(state.time));
    $('timer').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    $('hearts').textContent='♥'.repeat(p.hp)+'♡'.repeat(3-p.hp);
    if(performance.now()>feedback)$('guard').textContent=p.shield&&p.hp?'保护中':'';
    $('callout').textContent=state.time>ROUND?Math.ceil(state.time-ROUND):!p.hp?'复活 · '+Math.ceil(p.dead):'';
    $('dash').style.setProperty('--ready',(1-p.cool/COOLDOWN)*360+'deg');
    $('dash').querySelector('span').textContent=p.cool?p.cool.toFixed(1)+'s':'冲刺';
    const key=state.players.map(r=>r.id+'-'+r.score).join(',');
    if(key!==rosterKey){
      rosterKey=key;
      $('ranking').replaceChildren(...[...state.players].sort((a,b)=>b.score-a.score).map(r=>{
        const el=document.createElement('div');el.style.color=colors[r.id];
        el.textContent=(me===r.id?'我':r.name)+'　'+r.score;return el;
      }));
      if(!$('room').hidden)lobby();
    }
  }
  function connect(code,practice=false){
    if(session)return;
    if(code&&!valid.test(code)){$('roomStatus').textContent='请输入正确的 6 位房间码';return;}
    const name=nickname($('nickname').value);
    savePref('nickname',name);
    $('setup').hidden=true;
    $('roomStatus').textContent='正在连接…';
    session=createSession({name,code,practice,weather:weather(),onError:leave,
      input(){
        const cmd={...readInput(),dash:queued};
        queued=false;return cmd;
      },
      onState(next,id){
        if(!state)$('roomStatus').textContent='';
        update(next,id);
      }
    });
  }
  function dash(){
    if(view&&last.hp&&!last.cool&&state.time<=ROUND)queued=true;
  }
  $('hostRoom').onclick=()=>connect('');
  $('joinRoom').onclick=()=>{
    const code=$('roomCode').value.trim().toUpperCase();
    if(code)connect(code);else $('roomStatus').textContent='请输入 6 位房间码';
  };
  $('roomCode').onkeydown=e=>{if(e.key==='Enter')$('joinRoom').click();};
  $('practice').onclick=()=>connect('',true);
  $('startRound').onclick=()=>view?hide():session.begin();
  $('arenaButton').onclick=$('pauseBattle').onclick=open;
  $('roomClose').onclick=close;
  $('leaveRoom').onclick=()=>leave();
  $('dash').onclick=dash;
  $('copyLink').onclick=async()=>{
    const code=session.room;
    const url=new URL(location.href);
    url.hash='room='+code;
    try{
      await navigator.clipboard.writeText(url.href);
      if(session?.room===code)$('roomStatus').textContent='邀请链接已复制';
    }catch{if(session?.room===code)$('roomStatus').textContent='请分享房间码 '+code;}
  };
  window.addEventListener('pagehide',()=>{if(session)leave();});
  const invite=new URLSearchParams(location.hash.slice(1)).get('room')?.toUpperCase();
  if(valid.test(invite)){$('roomCode').value=invite;open();}
  return {open,close,dash,get active(){return !!view;},draw(dt,yaw){
    view.draw(state,me,yaw,dt);
    return last;
  }};
}
