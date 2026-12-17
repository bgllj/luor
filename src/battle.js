import {ROUND,COOLDOWN,colors,FLAME_CD,WARD_CD,MAX_HP,chargeRatio,ASCEND,CAST_THRESHOLD,MAX_HOLD} from './arena.js';
import {arenaView} from './arena-view.js';
import {createSession,nickname,roomCode} from './room.js';
import {firstPerson} from './viewmodel.js';
import sound from './audio.js';

const $=id=>document.getElementById(id);
export function battle({scene,lightMap,show,hide,enter,restore,readInput,weather,readPref,savePref}){
  let jump=false,shot=false,held=false,flame=false,ward=false;
  let session,state,me,view,model,last,display,rosterKey='',feedback=0;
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
    if(view){lobby();$('roomStatus').textContent=session.connection;}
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
      (session.host?'':'等待房主开始。')+'点按左键或「星弹」发射，长按升空，瞄准后松开释放星陨阵。雷达上方是你面朝的方向。';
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
      view=arenaView(scene,$('radar'),lightMap);last={...p};display=last;spellKey='';resetInput();rosterKey='';feedback=0;
      document.body.classList.add('playing');$('battle').hidden=false;
      $('guard').textContent='';$('impact').className='';
      model=firstPerson(lightMap,view.maps);
      enter(p,Number($('arenaSky').value));hide();
    }
    const hurt=p.hp<last.hp,scored=p.score>last.score,hit=p.damage>last.damage;
    if(p.dead)resetInput();
    if(session.host){spells(p);display={...p};}
    $('health').textContent=p.hp+' / '+MAX_HP;
    $('life').style.setProperty('--hp',100*p.hp/MAX_HP+'%');
    $('life').classList.toggle('low',p.hp<=MAX_HP*.25);
    $('impact').className=hurt?'hurt':hit?'hit':'';
    if(hurt||hit){
      $('guard').textContent=scored?'击败 +'+(p.score-last.score):hurt?'−'+(last.hp-p.hp):'命中 '+(p.damage-last.damage);
      feedback=performance.now()+650;
      if(scored)sound.chime(p.score);else if(hurt)sound.land();
    }
    if(performance.now()>feedback)$('guard').textContent=p.ward?'冰盾 '+p.ward.toFixed(1):p.shield?'保护中':'';
    $('reticle').classList.toggle('hit',performance.now()<feedback&&!p.dead);
    $('reticle').hidden=!!p.dead;
    last={...p};
    const seconds=Math.min(ROUND,Math.ceil(state.time));
    $('timer').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    $('points').textContent=p.score;
    $('callout').textContent=state.time>ROUND?Math.ceil(state.time-ROUND):p.dead?'复活 · '+Math.ceil(p.dead):'';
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
  let spellKey='';
  function spells(p){
    // Avoid rebuilding the HUD at display frequency when only the camera moves.
    const key=[p.shots,p.dead>0,state.time>ROUND,p.ward>0,p.charge.toFixed(2),p.cool.toFixed(2),
      p.sealCD.toFixed(1),p.flameCD.toFixed(1),p.wardCD.toFixed(1),!!p.flameCD,!!p.wardCD,!!p.sealCD].join('/');
    if(key===spellKey)return;
    spellKey=key;
    const ratio=chargeRatio(p.charge);
    if(p.charge>ASCEND&&display.charge<=ASCEND)sound.cast('rise');
    if(ratio===1&&chargeRatio(display.charge)<1)sound.cast('ready');
    $('charging').hidden=p.dead||state.time>ROUND||(!ratio&&!p.sealCD);
    $('charging').classList.toggle('cooling',!!p.sealCD);
    $('charging').style.setProperty('--power',100*ratio+'%');
    $('chargeText').textContent=p.sealCD?'星陨阵 · '+p.sealCD.toFixed(1)+' 秒':
      ratio===1?'松开释放 · '+(MAX_HOLD-p.charge).toFixed(1)+' 秒':
      p.charge>=CAST_THRESHOLD?'松开释放 · '+Math.round(ratio*100)+'%':'升空蓄力';
    $('fireLabel').textContent=ratio?'释放':'星弹';
    if(p.shots>display.shots)sound.cast(p.spell);
    if(p.ward>0&&!display.ward)sound.cast('ward');
    $('battle').classList.toggle('warded',p.ward>0&&!p.dead);
    for(const [key,cd,max] of [['flame',p.flameCD,FLAME_CD],['ward',p.wardCD,WARD_CD]]){
      const button=$(key);
      button.style.setProperty('--charge',(1-cd/max)*360+'deg');
      button.disabled=!!(cd||p.dead||state.time>ROUND);
      button.querySelector('span').textContent=key==='ward'&&p.ward?'守护中':cd?cd.toFixed(1):key==='ward'?'冰盾':'焰扇';
    }
    $('fire').style.setProperty('--ready',(1-p.cool/COOLDOWN)*360+'deg');
    $('reticle').style.setProperty('--spread',(p.cool/COOLDOWN*7)+'px');
  }
  function pendingInput(){
    return {...readInput(),fire:shot,hold:held,jump,flame,ward};
  }
  function connect(code,practice=false){
    if(session)return;
    const name=nickname($('nickname').value);
    savePref('nickname',name);
    $('setup').hidden=true;
    $('roomStatus').textContent='正在连接…';
    session=createSession({name,code,practice,weather:Number($('arenaSky').value),onError:leave,
      onStatus(message){$('roomStatus').textContent=message;},
      input(){
        const cmd=pendingInput();
        shot=jump=flame=ward=false;return cmd;
      },
      onState(next,id){
        if(practice&&!state)$('roomStatus').textContent='';
        update(next,id);
      }
    });
  }
  function resetInput(){held=shot=jump=flame=ward=false;}
  function fire(down){
    if(!down&&held&&view&&!last.dead&&state.time<=ROUND)shot=true;
    held=!!(down&&view&&!last.dead&&state.time<=ROUND);
  }
  function leap(){
    if(view&&!last.dead&&state.time<=ROUND)jump=true;
  }
  $('hostRoom').onclick=()=>connect('');
  $('joinRoom').onclick=()=>{
    const code=roomCode($('roomCode').value);
    if(code){$('roomCode').value=code;connect(code);}
    else $('roomStatus').textContent='请输入新版 10 位房间码或完整邀请链接。旧房间请刷新后重新创建。';
  };
  $('roomCode').onkeydown=e=>{if(e.key==='Enter')$('joinRoom').click();};
  $('practice').onclick=()=>connect('',true);
  $('startRound').onclick=()=>view?hide():session.begin();
  $('arenaButton').onclick=$('pauseBattle').onclick=open;
  $('roomClose').onclick=close;
  $('leaveRoom').onclick=()=>leave();
  function cast(key){
    if(!view||last.dead||state.time>ROUND)return;
    if(key==='flame'&&!display.flameCD)flame=true;
    if(key==='ward'&&!display.wardCD)ward=true;
  }
  $('flame').onclick=()=>cast('flame');
  $('ward').onclick=()=>cast('ward');
  $('jump').onclick=leap;
  $('copyLink').onclick=async()=>{
    const code=session.room;
    const url=new URL(location.href);
    url.search='?v=magic3a';
    url.hash='room='+code;
    try{
      await navigator.clipboard.writeText(url.href);
      if(session?.room===code)$('roomStatus').textContent='邀请链接已复制';
    }catch{if(session?.room===code)$('roomStatus').textContent='请分享房间码 '+code;}
  };
  window.addEventListener('pagehide',()=>{if(session)leave();});
  function invitation(){
    if(session||!location.href.includes('room='))return;
    const code=roomCode(location.href);
    open();$('roomCode').value=code;
    $('roomStatus').textContent=code?'已填入房间码，点击「加入」连接房主。':'邀请链接无效或版本过旧，请房主刷新后重新邀请。';
  }
  window.addEventListener('hashchange',invitation);
  invitation();
  return {open,close,fire,leap,cast,resetInput,
    render(renderer,aspect,dt,yaw,pitch){
      model.render(renderer,aspect,display,dt,yaw,pitch,weather());
    },
    get active(){return !!view;},draw(dt,yaw){
    const frame=session.host?state:session.frame(pendingInput());
    if(!session.host){
      const p=frame.players.find(q=>q.id===me);
      spells(p);display=p;
    }
    view.draw(frame,me,yaw,dt);
    return display;
  }};
}
