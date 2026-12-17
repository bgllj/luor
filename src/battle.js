import {ROUND,COOLDOWN,colors,FLAME_CD,WARD_CD} from './arena.js';
import {arenaView} from './arena-view.js';
import {createSession,nickname} from './room.js';
import {firstPerson} from './viewmodel.js';
import sound from './audio.js';

const $=id=>document.getElementById(id);
const valid=/^[A-HJ-NP-Z2-9]{6}$/;
export function battle({scene,lightMap,show,hide,enter,restore,readInput,weather,readPref,savePref}){
  let jump=false,shot=false,held=false,flame=false,ward=false;
  let session,state,me,view,model,last,rosterKey='',feedback=0;
  $('nickname').value=readPref('nickname','');
  function chooseSky(index){
    $('arenaSky').value=String(index);
  }
  $('arenaSky').onchange=()=>{
    savePref('arenaSky.v3',$('arenaSky').value);
  };
  function open(){
    if(!session){
      $('arenaSky').disabled=false;
      chooseSky(Number(readPref('arenaSky.v3',String(weather()))));
    }
    show();
    $('setup').hidden=!!session;
    $('lobby').hidden=!state;
    $('roomClose').hidden=!!state&&!view;
    $('roomTitle').textContent=view?'对战中':'魔法对决';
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
    view.dispose();view=null;model.dispose();model=null;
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
      (session.host?'':'等待房主开始。')+'对准对手，按住鼠标左键或「星弹」连续施法。雷达上方是你面朝的方向。';
  }
  function update(next,id){
    state=next;me=id;
    // Everyone needs the same walkable layout, including guests joining from snow.
    if(!view){$('arenaSky').disabled=true;chooseSky(state.weather);}
    if(state.status!=='playing'){
      if(view){sound.finish();finish();show();}
      lobby();return;
    }
    const p=state.players.find(p=>p.id===id);
    if(!view){
      view=arenaView(scene,$('radar'),lightMap);last={...p};resetInput();rosterKey='';feedback=0;
      document.body.classList.add('playing');$('battle').hidden=false;
      $('guard').textContent='';$('impact').className='';
      model=firstPerson(lightMap);
      enter(p,Number($('arenaSky').value));hide();
    }
    const hurt=p.dead>last.dead,scored=p.score>last.score;
    $('impact').className=hurt?'hurt':scored?'hit':'';
    if(p.shots>last.shots)sound.cast(p.spell);
    if(p.ward>last.ward)sound.cast('ward');
    $('battle').classList.toggle('warded',p.ward>0&&!p.dead);
    for(const [key,cd,max] of [['flame',p.flameCD,FLAME_CD],['ward',p.wardCD,WARD_CD]]){
      const button=$(key);
      button.style.setProperty('--charge',(1-cd/max)*360+'deg');
      button.disabled=!!(cd||p.dead||state.time>ROUND);
      button.querySelector('span').textContent=key==='ward'&&p.ward?'守护中':cd?cd.toFixed(1):key==='ward'?'冰盾':'焰扇';
    }
    if(hurt||scored){
      $('guard').textContent=scored?'命中 +1':'被命中';
      feedback=performance.now()+650;
      if(scored)sound.chime(p.score);else sound.land();
    }
    if(performance.now()>feedback)$('guard').textContent=p.ward?'冰盾 '+p.ward.toFixed(1):p.shield?'保护中':'';
    $('reticle').classList.toggle('hit',performance.now()<feedback&&!p.dead);
    $('reticle').hidden=!!p.dead;
    last={...p};
    const seconds=Math.min(ROUND,Math.ceil(state.time));
    $('timer').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    $('points').textContent=p.score;
    $('callout').textContent=state.time>ROUND?Math.ceil(state.time-ROUND):p.dead?'复活 · '+Math.ceil(p.dead):'';
    $('fire').style.setProperty('--ready',(1-p.cool/COOLDOWN)*360+'deg');
    $('reticle').style.setProperty('--spread',(p.cool/COOLDOWN*7)+'px');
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
    session=createSession({name,code,practice,weather:Number($('arenaSky').value),onError:leave,
      input(){
        const cmd={...readInput(),fire:shot||held,jump,flame,ward};
        shot=jump=flame=ward=false;return cmd;
      },
      onState(next,id){
        if(!state)$('roomStatus').textContent='';
        update(next,id);
      }
    });
  }
  function resetInput(){held=shot=jump=flame=ward=false;}
  function fire(down){
    held=down;
    if(down&&view&&!last.dead&&state.time<=ROUND)shot=true;
  }
  function leap(){
    if(view&&!last.dead&&state.time<=ROUND)jump=true;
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
  function cast(key){
    if(!view||last.dead||state.time>ROUND)return;
    if(key==='flame'&&!last.flameCD)flame=true;
    if(key==='ward'&&!last.wardCD)ward=true;
  }
  $('flame').onclick=()=>cast('flame');
  $('ward').onclick=()=>cast('ward');
  $('jump').onclick=leap;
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
  return {open,close,fire,leap,cast,resetInput,
    render(renderer,aspect,dt,yaw,pitch){
      model.render(renderer,aspect,last,dt,yaw,pitch,weather());
    },
    get active(){return !!view;},draw(dt,yaw){
    view.draw(state,me,yaw,dt);
    return last;
  }};
}
