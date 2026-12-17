import {mount,fly,hover,groundAt} from './broom.js';
import {broomView} from './broom-view.js';
import {college} from './west-axis.js';
import {gate as campusStart} from './campus.js';
import * as T from 'three';
import {ocean,SUN_AZ} from './sea';
import {createWorld,LENGTH} from './world';
import {HEIGHT,closestDock,viewpoint,travel,routeHome,clearWater,floorAt,onWood} from './explore';
import {battle} from './battle';
import sound from './audio';
import {drawChart} from './chart';
import {bindGesture,bindFPS} from './input';
import {climate,precipitation} from './weather';
import stoneSrc from './stone.webp';
import skySrc from './sky.webp';
import woodSrc from './wood.jpg';
import normSrc from './normal.jpg';
const $=id=>document.getElementById(id);
const canvas=$('world');
document.querySelectorAll('svg:not([viewBox])').forEach(x=>x.setAttribute('viewBox','0 0 24 24'));
const clamp=T.MathUtils.clamp;
const lerp=T.MathUtils.lerp;
async function main(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(58,1,.043,2400);
  const loader=new T.TextureLoader();
  const [sky,wood,norm,stone]=await Promise.all([skySrc,woodSrc,normSrc,stoneSrc].map(url=>loader.loadAsync(url)));
  // Wait for the same embedded glyphs used by the UI before baking the signs.
  await document.fonts.load('48px Academy',college).catch(()=>[]);
  const env=climate(),water=ocean(scene,sky,renderer,env),world=createWorld(scene,wood,norm,stone,renderer,env);
  const air=precipitation(scene,env,renderer);
  const seasons=[
    ['sun',college,'坐下看日落','再看一次日落','看夕阳映在校园外的海面上'],
    ['snow','雪落海湾','坐下看雪','再看一次飘雪','看雪落在灯塔和海湾上'],
    ['rain','烟雨江南','坐下听雨','再听一场雨','听雨落在江南的屋檐和水面上']
  ];
  function readPref(key,fallback){
    try{return localStorage.getItem('coast.'+key)||fallback;}catch{return fallback;}
  }
  function savePref(key,value){
    try{localStorage.setItem('coast.'+key,value);}catch{}
  }
  let adaptive=1,frameCost=0,frames=0;
  let duel,solo,revivals=0,lift=0;
  function collectStars(){return $('collect').value==='on';}
  function showCollect(){
    $('count').hidden=$('progress').hidden=!collectStars();
  }
  $('collect').value=readPref('collect','off');
  $('collect').onchange=()=>{savePref('collect',$('collect').value);showCollect();};
  showCollect();
  let ride=null,broom,up=false,downward=false;
  let weather=0,sailing=false,route=[],blocked=0;
  function selectWeather(index,persist=true){
    if(persist&&index!==weather&&!duel?.active&&!sailing&&phase==='walk'&&(index===0||weather===0)){
      dismount();setAuto(false);vx=vz=0;
      if(index===0){px=campusStart.x;d=campusStart.d;yaw=lookX=campusStart.yaw;pitch=lookY=campusStart.pitch;}
      else{px=d=0;yaw=lookX=.115;pitch=lookY=-.073;}
      cam.position.y=HEIGHT+1.63;
    }
    weather=index;
    if(weather&&adaptive!==1){adaptive=1;resize();}
    env.weather.value=index;
    if(sailing){
      const safe=clearWater(px,d,weather);
      if(safe.x!==px||safe.d!==d){
        px=safe.x;d=safe.d;vx=vz=0;msg('已移至附近的开阔水面');
      }
    }
    const [id,name,,,description]=seasons[index];
    document.body.dataset.weather=id;
    $('sceneName').textContent=name;
    $('guideTitle').textContent=name;
    $('guideBody').textContent=index===0?'沿银杏大道到行政楼，登上台阶从二楼穿过连廊，可到 B、C、D 栋。按 V 骑扫帚或降落，空格上升，Q 下降，Shift 加速。手机长按升降键，摇杆推到底加速。G 打开地图。': '在起点转身可上山，沿岸左右走能到侧码头。在码头可以上船或坐下'+description+'。开启星芒收集后，集齐七颗可在夜里看流星雨。';
    seasons.forEach(([key],j)=>$(key).setAttribute('aria-pressed',index===j));
    if(persist)savePref('scene.v2',id);
    sound.weather(index);updateMirror=true;goal();reveal();
  }
  const keys=new Set();
  let t=0,px=0,d=0,vx=0,vz=0,walk=0,bob=0,count=0,dusk=0;
  let yaw=(innerWidth/innerHeight<.62?.145:.115),pitch=-.073,lookX=yaw,lookY=pitch,mode='game',phase='walk',watchStart=0,watchProgress=0;
  let lastInput=0;
  function reveal(){lastInput=t;$('ui').classList.remove('quiet');}
  ['pointerdown','pointermove','keydown'].forEach(name=>addEventListener(name,reveal,{capture:true}));
  let moving=false,auto=false,zoom=1,drag=false,jx=0,jy=0,toastTime=0;
  let updateMirror=true,framing=false,photoURL,quality='high';
  const shooting=[];
  function resize(){
    const maxPixels={high:2654208,ultra:8294400,smooth:1000000}[quality];
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const density=quality==='smooth'?Math.min(devicePixelRatio*.76,1.16):quality==='ultra'?Math.max(devicePixelRatio,1.5):devicePixelRatio;
    const scale=adaptive*Math.min(density,Math.sqrt(maxPixels/w/h));
    cam.aspect=w/h;cam.fov=clamp(61-8*cam.aspect+6,52,66);
    cam.updateProjectionMatrix();
    const width=Math.round(w*scale),height=Math.round(h*scale);
    if(canvas.width!==width||canvas.height!==height){
      renderer.setSize(width,height,false);
      if(mode==='menu'||mode==='map'||mode==='photo')renderer.render(scene,cam);
    }
    updateMirror=true;
  }
  resize();
  addEventListener('resize',resize);
  if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas);
  $('quality').onchange=e=>{quality=e.target.value;adaptive=1;resize();};
  function msg(s,duration=3){
    $('message').textContent=s;$('message').style.opacity=s?'1':'0';toastTime=t+duration;
  }
  function goal(){
    const near=!ride&&!sailing&&viewpoint(px,d);
    $('broom').hidden=weather!==0||phase!=='walk'||sailing||(!ride&&d> -1);
    $('broom').setAttribute('aria-pressed',String(!!ride));
    $('broom').querySelector('span').textContent=!ride?'骑扫帚':ride.landing?'取消降落':'降落';
    $('broom').title=$('broom').textContent.trim()+' (V)';
    $('altimeter').hidden=$('elevation').hidden=!ride;
    document.body.classList.toggle('flying',!!ride);
    $('boat').hidden=phase!=='walk'||(!sailing&&!near);
    $('boat').querySelector('span').textContent=sailing?'返回码头':'上船';
    $('watch').hidden=phase==='walk'&&!near;
    $('watch').textContent=phase==='walk'?seasons[weather][2]:phase==='watch'?'起身':seasons[weather][3];
    $('auto').hidden=!!ride||sailing||phase==='watch'||(near&&phase==='walk');
    $('touchpad').classList.toggle('off',phase!=='walk');
    if(phase==='end')$('auto').querySelector('span').textContent='重新出发';
    $('hint').style.opacity=!ride&&phase==='walk'&&Math.hypot(px,d)<1.5?'1':'0';
  }
  function setAuto(a) {
    auto=a;blocked=0;
    if(!a)route=[];
    $('auto').querySelector('span').textContent=a?'暂停漫步':'自动漫步';
    $('auto').querySelector('path').setAttribute('d',a?'M8 6v12m8-12v12':'m5 7 5 5-5 5m8-10 5 5-5 5');
    goal();
  }
  function toggleAuto(){
    if(mode!=='game')return;
    if(phase==='end'){restart();return;}
    if(ride||phase!=='walk'||sailing||viewpoint(px,d))return;
    if(!auto){
      route=routeHome(px,d,weather);
      if(!route){msg('请移到开阔处再开始漫步');return;}
      if(route.length)msg('正沿小路返回主栈桥');
      vx=vz=0;
    }
    setAuto(!auto);
  }
  function dismount(){
    if(broom)broom.root.visible=false;
    ride=null;up=downward=false;
  }
  function toggleBroom(){
    if(mode!=='game'||duel.active||$('broom').hidden)return;
    if(ride){
      ride.launch=null;ride.landing=!ride.landing;hover(ride);goal();return;
    }
    ride=mount(px,d);
    if(!ride){msg('请移到开阔地面起飞');return;}
    broom??=broomView(scene,world.lightMap);
    vx=vz=bob=0;framing=false;pitch=lookY=-.21;
    setAuto(false);updateMirror=true;msg('');
  }
  function flyStep(dt){
    const vertical=Number(up||keys.has('Space'))-Number(downward||keys.has('KeyQ'));
    const landing=ride.landing;
    const result=fly(ride,dt,direction(),vertical);
    px=ride.x;d=ride.d;moving=ride.speed>.01||Math.abs(ride.vy)>.01;
    if(result==='land'){
      dismount();cam.position.y=floorAt(px,d,weather)+1.63;pitch=lookY=-.073;
      goal();updateMirror=true;msg('已着陆',1.2);return;
    }
    if(landing!==ride.landing)goal();
    if(result==='blocked')msg('下方无法降落，请移到空地');
    const label=(ride.y-groundAt(px,d)).toFixed(1)+' m';
    if($('altitude').textContent!==label)$('altitude').textContent=label;
    const speed=Math.round(ride.speed*3.6)+' km/h';
    if($('airspeed').textContent!==speed)$('airspeed').textContent=speed;
  }
  function jump(place){
    dismount();
    sailing=!!place.boat;phase='walk';watchProgress=0;
    vx=vz=walk=bob=0;
    px=place.x;d=place.d;
    yaw=lookX=place.yaw;
    pitch=lookY=place.pitch??(sailing?-.154:-.073);
    framing=false;$('center').hidden=true;
    cam.position.y=sailing?1.46:floorAt(px,d,weather)+1.63;
    setAuto(false);setMode('game');updateMirror=true;
    msg(place.name,1.6);reveal();
  }
  function boat(){
    if(ride||mode!=='game'||phase!=='walk')return;
    if(sailing){
      const a=closestDock(px,d);
      jump({x:a.x,d:a.end-.66,yaw:.09,name:'已返回'+a.name});
      return;
    }
    const a=viewpoint(px,d);
    if(!a)return;
    const exit=clearWater(a.x+(weather===0&&a.x===-38?6:0),a.end+4.2,weather);
    jump({...exit,yaw:0,boat:true,name:fps.locked()?'移动鼠标转向，按 W 划船':'转动视角，向前划船'});
  }
  function openMap(){
    if(mode==='map'){closePanel();return;}
    if(mode!=='game'||duel.active)return;
    setMode('map');
    $('aerial').hidden=weather!==0;
    drawChart($('chart'),weather,px,d,yaw,jump);
  }
  $('aerial').onclick=()=>{setMode('aerial');updateMirror=true;};
  $('land').onclick=()=>{cam.near=.043;cam.far=2400;cam.updateProjectionMatrix();cam.position.y=sailing?1.46:floorAt(px,d,weather)+1.63;setMode('game');updateMirror=true;};
  function setMode(m){
    if(mode==='aerial'&&m!=='aerial'){cam.near=.043;cam.far=2400;cam.updateProjectionMatrix();}
    $('land').hidden=m!=='aerial';
    mode=m;
    if(ride){hover(ride);if(m==='aerial')broom.root.visible=false;}
    releaseUp();releaseDown();
    if(mode!=='game'){fps.release();releaseFire();duel?.resetInput();}
    $('ui').hidden=mode!=='game';
    $('panel').hidden=mode!=='menu'&&mode!=='photo'&&mode!=='map'&&mode!=='room';
    $('room').hidden=mode!=='room';
    $('atlas').hidden=mode!=='map';
    $('guide').hidden=mode!=='menu';$('photo').hidden=mode!=='photo';
    $('viewfinder').hidden=mode!=='camera';
    $('shade').hidden=mode==='camera';
    keys.clear();releaseStick();releaseLook();
    if(mode==='game'||mode==='camera')canvas.focus({preventScroll:true});
    if(mode==='game')setZoom(1);
    if(mode==='menu'){
      $('distance').textContent=Math.round(Math.hypot(px,LENGTH-d))+' 米';
      $('progress').innerHTML=world.stars.map(s=>s.got?'✦':'<span>✦</span>').join('');
      $('progress').setAttribute('aria-label','星芒 '+count+' / 7');
      $('tips').textContent=matchMedia('(pointer: coarse)').matches?'左手推摇杆，右手滑动看四周。点准星回正。点地图可直接前往各处。':'点击画面进入 FPS，移动鼠标环顾，Tab 释放鼠标，F 切换全屏。WASD 行走，Shift 快走，R 回正，1 / 2 / 3 切换天气。G 地图，B 上下船，空格自动漫步，E 坐下或起身，C 拍照，M 声音。';
    }
  }
  function setZoom(q){
    zoom=clamp(q,1,3);cam.zoom=zoom;cam.updateProjectionMatrix();updateMirror=true;
    $('mag').textContent=zoom.toFixed(1)+'×';
  }
  function watch(){
    if(mode!=='game'||$('watch').hidden)return;
    if(phase==='watch'){
      phase='walk';watchProgress=0;msg('');setAuto(false);centerView();return;
    }
    phase='watch';reveal();setAuto(false);watchProgress=0;watchStart=.25;dusk=.25;
    const site=closestDock(px,d);
    px=clamp(px,site.x-1.8,site.x+1.8);vx=vz=0;releaseLook();releaseStick();centerView();
    shooting.forEach(s=>s.visible=false);
    msg('');goal();
  }
  function restart(){
    dismount();
    sailing=false;cam.position.y=HEIGHT+1.63;
    phase='walk';watchProgress=dusk=walk=vx=vz=bob=d=px=count=0;pitch=lookY=-.073;yaw=lookX=(cam.aspect<.62?.145:.115);
    if(!weather){px=campusStart.x;d=campusStart.d;yaw=lookX=campusStart.yaw;pitch=lookY=campusStart.pitch;}
    framing=false;$('center').hidden=true;world.stars.forEach(s=>s.got=false);shooting.forEach(s=>s.visible=false);
    $('total').textContent='0 / 7';msg('');setMode('game');setAuto(false);updateMirror=true;
  }
  function photo(){
    if(mode==='camera'){capture();return;}
    if(mode==='game')setMode('camera');
  }
  async function capture(){
    if(mode!=='camera')return;
    mode='saving';sound.click();
    const width=cam.aspect>=1?3840:Math.round(3840*cam.aspect);
    const height=cam.aspect>=1?Math.round(width/cam.aspect):3840;
    renderer.setSize(width,height,false);
    world.update(t,dusk,false,false,cam.position,'ultra');water(cam,t,dusk,true,'ultra');
    renderer.render(scene,cam);
    const result=new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    resize();renderer.render(scene,cam);
    const blob=await result;
    if(!blob){setMode('game');msg('照片生成失败，请重试');return;}
    if(photoURL)URL.revokeObjectURL(photoURL);
    photoURL=URL.createObjectURL(blob);$('save').href=$('shot').src=photoURL;
    $('save').download=seasons[weather][1]+'-'+$('clock').textContent.replace(':','')+'.png';
    setMode('photo');
  }
  function closePanel(){if(mode==='room')duel.close();else if(mode!=='saving')setMode('game');}
  function menu(){if(mode==='game')setMode('menu');else closePanel();}
  function toggleSound(){$('sound').setAttribute('aria-pressed',sound.toggle());}
  let switching=false;
  async function fullscreen(){
    if(switching)return;
    if(!document.fullscreenEnabled){msg('当前浏览器不支持网页全屏');return;}
    switching=true;
    const exiting=!!document.fullscreenElement;
    const wasLocked=fps.locked();
    try{
      if(exiting)await document.exitFullscreen();
      else{
        // Fullscreen consumes user activation, so request the mouse first.
        if(mode==='game'&&matchMedia('(pointer: fine)').matches)fps.request();
        await document.documentElement.requestFullscreen({navigationUI:'hide'});
      }
    }catch{
      if(!wasLocked)fps.release();
      msg(exiting?'未能退出全屏，请按 Esc':'未能进入全屏，请检查浏览器权限');
    }finally{switching=false;}
  }
  function syncFullscreen(){
    const full=!!document.fullscreenElement;
    const label=full?'退出全屏':'全屏';
    $('full').title=label+' (F)';
    $('full').setAttribute('aria-label',label);
    $('full').setAttribute('aria-pressed',String(full));
    $('fullHint').textContent=$('fpsFullHint').textContent=label;
    $('full').querySelector('path').setAttribute('d',full?'M9 4v5H4m11-5v5h5m0 6h-5v5M9 20v-5H4':'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5');
    if(!full)fps.release();
    requestAnimationFrame(resize);
  }
  if(!document.fullscreenEnabled){
    $('full').hidden=$('fullHint').parentElement.hidden=$('fpsFullHint').parentElement.hidden=true;
  }
  document.addEventListener('fullscreenchange',syncFullscreen);
  const actions={broom:toggleBroom,mapButton:openMap,boat,sound:toggleSound,full:fullscreen,camera:photo,shutter:capture,menu,count:menu,
    center:centerView,sun:()=>selectWeather(0),snow:()=>selectWeather(1),rain:()=>selectWeather(2),restart,resume:closePanel,back:closePanel,auto:toggleAuto,watch,
    zoomOut:()=>setZoom(zoom-.5),zoomIn:()=>setZoom(zoom+.5),again:()=>setMode('camera')};
  Object.entries(actions).forEach(([id,f])=>$(id).onclick=f);
  document.querySelectorAll('article:not(#room) .exit').forEach(x=>x.onclick=closePanel);
  // A tap following a camera swipe may end without a synthesized mouse click.
  // Complete short taps on release, leaving vertical swipes to the scrollable panel.
  document.querySelectorAll('button:not(#fire):not(.vertical)').forEach(button=>{
    let tap;
    button.addEventListener('touchstart',e=>{
      tap=e.changedTouches[0];
    },{passive:true});
    button.addEventListener('touchcancel',()=>{tap=null;});
    button.addEventListener('touchend',e=>{
      const up=e.changedTouches[0];
      if(!tap||up.identifier!==tap.identifier)return;
      const start=tap;tap=null;
      if(!e.cancelable||Math.hypot(start.clientX-up.clientX,start.clientY-up.clientY)>14)return;
      if(!button.contains(document.elementFromPoint(up.clientX,up.clientY)))return;
      e.preventDefault();
      button.click();
    },{passive:false});
  });
  $('panel').onclick=e=>{if(e.target===$('panel')&&!(mode==='room'&&$('roomClose').hidden))closePanel();};
  const movement=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  addEventListener('keydown',e=>{
    if(mode==='aerial'){if(['KeyG','Escape','Enter'].includes(e.code))$('land').click();return;}
    if(e.ctrlKey||e.altKey||e.metaKey||e.target.tagName==='SELECT'&&e.code!=='Escape')return;
    if(fps.locked()&&(e.code==='Tab'||e.code==='Escape')){
      e.preventDefault();fps.release();return;
    }
    if(e.code==='Escape'){
      if(!e.repeat&&mode==='game'&&duel.active)duel.open();
      else if(!e.repeat&&(mode!=='game'||!document.fullscreenElement))menu();
      return;
    }
    if(mode==='room')return;
    if(e.code==='KeyP'&&mode==='game'&&!e.repeat){duel.open();return;}
    if(e.code==='KeyF'&&!e.repeat){fullscreen();return;}
    if(e.code==='KeyG'&&!e.repeat){openMap();return;}
    if(mode==='map'||mode==='menu'||mode==='photo'||mode==='saving')return;
    sound.start();
    if(e.code==='Space'||movement.includes(e.code)) e.preventDefault();
    if(e.repeat)return;
    if(e.code==='Enter'&&e.target.closest('button'))return;
    keys.add(e.code);
    if(movement.includes(e.code)&&auto)setAuto(false);
    if(duel.active){
      if(e.code==='Space')duel.leap();
      if(e.code==='KeyQ')duel.cast('flame');
      if(e.code==='KeyE')duel.cast('ward');
      if(e.code==='KeyM')toggleSound();
      if(e.code==='KeyR')centerView();
      return;
    }
    if(mode==='game'&&['Digit1','Digit2','Digit3'].includes(e.code))selectWeather(Number(e.code.slice(-1))-1);
    if(ride&&mode==='game'&&['Space','KeyQ'].includes(e.code))return;
    const f={KeyV:toggleBroom,KeyB:boat,KeyR:centerView,KeyM:toggleSound,KeyC:photo,KeyE:watch,Space:mode==='camera'?capture:toggleAuto,Enter:mode==='camera'?capture:watch};
    if(f[e.code])f[e.code]();
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('pointerdown',e=>{if(!e.target.closest('#sound'))sound.start();},{capture:true});
  for(const key of ['swipe','sensitivity']){
    const el=$(key);
    el.value=readPref(key,el.value);
    el.oninput=()=>savePref(key,el.value);
  }
  function centerView(){
    const player=phase==='walk',angle=player?(cam.aspect<.62?.145:.115):SUN_AZ;
    lookX=angle+Math.round((yaw-angle)/(Math.PI*2))*Math.PI*2;
    lookY=sailing?-.154:player?-.073:.019;
    framing=true;$('center').hidden=true;
  }
  function turn(dx,dy,touch=false){
    if(mode!=='game'&&mode!=='camera')return;
    const scale=touch?1.49*Number($('swipe').value)/clamp(Math.min(innerHeight,innerWidth),370,650):.00225;
    const rate=scale*Number($('sensitivity').value)/100/zoom;
    if(framing){lookX=yaw;lookY=pitch;}
    framing=false;
    lookX+=dx*rate;
    yaw=lookX;
    pitch=lookY=clamp(lookY-dy*rate*(touch?.78:1),-1.34,1.37);
    updateMirror=true;$('center').hidden=false;reveal();
  }
  const fps=bindFPS(canvas,{
    turn,
    change(locked){
      document.body.classList.toggle('fps',locked);
      releaseLook();releaseStick();reveal();
      if(!locked){keys.clear();duel?.resetInput();vx=vz=0;if(ride)hover(ride);}
    },
    denied(){msg('鼠标未锁定，可按住拖动或稍后再点画面');}
  });
  if(!canvas.requestPointerLock)$('lookHint').textContent='拖动视角';
  const releaseLook=bindGesture(canvas,{
    allowPointer(){return !fps.locked();},
    begin(){drag=true;reveal();sound.start();},
    move(x,y,dx,dy,touch){turn(dx,dy,touch);},
    end(){drag=false;}
  });
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button===0&&mode==='game'){
      if(duel.active)duel.fire(true);
      fps.request();
    }
  });
  const releaseFire=bindGesture($('fire'),{
    begin(){duel.fire(true);},
    move(x,y,dx,dy,touch){turn(dx,dy,touch);},
    end(cancelled){if(cancelled)duel.resetInput();else duel.fire(false);}
  });
  for(const event of ['pointerup','pointercancel'])window.addEventListener(event,e=>{
    if(e.pointerType==='mouse'&&e.button===0){if(event==='pointercancel')duel?.resetInput();else duel?.fire(false);}
  });
  canvas.onwheel=e=>{if(mode==='camera')setZoom(zoom-Math.sign(e.deltaY)*.25);};
  function altitudeControl(id,set){
    return bindGesture($(id),{begin(){set(true);},move(){},end(){set(false);}});
  }
  const releaseUp=altitudeControl('rise',v=>up=v),releaseDown=altitudeControl('sink',v=>downward=v);
  const pad=$('touchpad');
  function joystick(x,y){
    const b=pad.getBoundingClientRect(),r=b.width*.31,dx=x-b.x-b.width/2,dy=y-b.y-b.height/2;
    const q=Math.max(r,Math.hypot(dx,dy));jx=dx/q;jy=dy/q;
    $('nub').style.transform='translate('+r*jx+'px,'+r*jy+'px)';
  }
  const releaseStick=bindGesture(pad,{
    begin(x,y){sound.start();if(auto)setAuto(false);joystick(x,y);},
    move:joystick,
    end(){jx=jy=0;$('nub').style.transform='';}
  });
  function pauseInput(){
    keys.clear();duel?.resetInput();releaseStick();releaseUp();releaseDown();
    if(ride)hover(ride);
  }
  window.addEventListener('blur',pauseInput);
  document.addEventListener('visibilitychange',()=>{pauseInput();sound.visibility();prev=performance.now();});
  function down(a,b){return +(keys.has(a)||keys.has(b));}
  function direction(){
    let forward=down('KeyW','ArrowUp')-down('KeyS','ArrowDown')-jy;
    let across=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+jx;
    let dx=Math.cos(yaw)*across+Math.sin(yaw)*forward,dz=Math.cos(yaw)*forward-Math.sin(yaw)*across;
    return {x:dx,d:dz,yaw,pitch,run:!!down('ShiftLeft','ShiftRight')||Math.hypot(jx,jy)>.88};
  }
  function step(dt){
    let {x:dx,d:dz}=direction();
    const fast=down('ShiftLeft','ShiftRight');
    let speed=sailing?(fast?9:5.7):(fast?5.65:2.75);
    const lastD=d,lastX=px;
    if(auto&&route.length){
      const dest=route[0],r=Math.hypot(dest.x-px,dest.d-d);
      const amount=Math.min(1,dt*(weather===0?6.8:3.2)/Math.max(r,.001));
      const next=travel(px,d,(dest.x-px)*amount,(dest.d-d)*amount,false,weather);
      px=next.x;d=next.d;
      if(Math.hypot(dest.x-px,dest.d-d)<.012)route.shift();
    }else{
      if(auto){
        const nextStar=collectStars()&&world.stars.find(s=>!s.got&&s.d>d-1);
        dx=clamp(((nextStar?.x??0)-px)*1.23,-.59,.59);dz=1;speed=1.87;
      }
      const q=speed/Math.max(1,Math.hypot(dx,dz));
      const ease=1-Math.exp(-dt*(sailing?3.5:11));
      vx=lerp(vx,dx*q,ease);vz=lerp(vz,dz*q,ease);
      const next=travel(px,d,vx*dt,vz*dt,sailing,weather);
      px=next.x;d=next.d;
    }
    const length=Math.hypot(d-lastD,px-lastX);
    moving=length>.0001;
    if(auto){
      blocked=moving?0:blocked+dt;
      if(blocked>.65){setAuto(false);msg('前方有障碍，可打开地图返回栈桥');}
    }
    const stride=sailing?4:.985;
    if(Math.floor(walk/stride)<Math.floor((walk+length)/stride)){
      if(sailing)sound.paddle();
      else sound.step(onWood(px,d));
    }
    walk+=length; bob=lerp(bob,moving&&!sailing?1:0,1-Math.exp(-dt*7));
    if(collectStars())for(const s of world.stars){
      if(!s.got&&Math.hypot(s.d-d,s.x-px)<1.15){
        s.got=true;sound.chime(count);count++;$('total').textContent=count+' / 7';
        if(count===7)msg('星芒集齐了，夜里会有流星',3.3);
        else if(count===1)msg('拾到第一颗星芒',2);
      }
    }
    if(d>=LENGTH-.04&&auto&&!route.length)setAuto(false);
    if((d> -1)!==(lastD> -1)||viewpoint(px,d)!==viewpoint(lastX,lastD)||(Math.hypot(px,d)<1.5)!==(Math.hypot(lastX,lastD)<1.5))goal();
  }
  for(let i=0;i<7;i++){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,10,4,0],3));
    geo.setAttribute('color',new T.Float32BufferAttribute([1,.83,.59,.03,.04,.1],3));
    const star=new T.Line(geo,new T.LineBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,fog:false}));
    star.visible=false;scene.add(star);shooting.push(star);
  }
  let flightTilt=0;
  function update(dt){
    t+=dt;sound.tick();
    $('ui').classList.toggle('quiet',phase!=='walk'&&t-lastInput>3.3&&t>toastTime&&!drag);
    if(t>toastTime)$('message').style.opacity='0';
    const isWalk=phase==='walk';
    if(duel.active){
      const local=duel.draw(dt,yaw);
      lift=lerp(lift,local.lift,1-Math.exp(-dt*35));
      // Gently lower the sightline as we rise, without locking aim to a player.
      const tilt=(local.charge>0||flightTilt>0)&&local.lift?Math.atan(lift/20):0;
      lookY=clamp(lookY+flightTilt-tilt,-1.34,1.37);
      flightTilt=tilt;
      if(revivals!==local.revivals){
        revivals=local.revivals;
        yaw=lookX=local.spawnYaw;pitch=lookY=local.spawnPitch;framing=false;
        px=local.x;d=local.d;lift=0;cam.position.y=floorAt(px,d,weather)+1.63;
      }
      const ease=Math.hypot(px-local.x,d-local.d)>3?1:1-Math.exp(-dt*34);
      px=lerp(px,local.x,ease);d=lerp(d,local.d,ease);
      moving=true;
    }else if(isWalk){
      if(mode==='game'){if(ride)flyStep(dt);else step(dt);}
      dusk=lerp(dusk,weather===0?.18:clamp(d/LENGTH,0,1)*.25,1-Math.exp(-dt*2));
    }else{
      moving=false;bob=0;
      if(phase==='watch'){
        watchProgress=clamp(watchProgress+dt/42,0,1);
        dusk=lerp(watchStart,1,watchProgress);
        if(watchProgress>=1){
          phase='end';reveal();goal();msg(collectStars()&&count===7?'七颗星芒，化作了流星。':'晚安，'+seasons[weather][1]+'。',5);sound.finish();
        }
      }
    }
    shooting.forEach((s,i)=>{
      const q=phase==='end'?((t-endTime-i*1.15)%21):0;
      s.visible=q>0&&q<1.48&&collectStars()&&count===7;
      if(s.visible){
        s.position.set(px+5+((i*47)%53)-q*18,12+((i*7)%24)-q*8,d*-1-74);
        s.material.opacity=Math.sin(q*pi/1.48);
      }
    });
    if(phase!=='end')endTime=t;
    const minutes=Math.round(17*60+42+40*dusk);
    const label=Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0');
    if($('clock').textContent!==label)$('clock').textContent=label;
    const rate=framing?5:21;
    yaw=lerp(yaw,lookX,1-Math.exp(-dt*rate));pitch=lerp(pitch,lookY,1-Math.exp(-dt*rate));
    cam.rotation.set(pitch,yaw*-1,0,'YXZ');
    world.boat.visible=sailing;
    if(sailing){
      world.boat.position.set(px,.058*Math.sin(t*1.51)+.026*Math.sin(t*2.33),-d);
      world.boat.rotation.set(.026*Math.cos(t*1.51),-yaw,.022*Math.sin(t*1.82),'YXZ');
    }
    const height=sailing?1.46+world.boat.position.y:floorAt(px,d,weather)+lift+1.63-(isWalk?0:.59);
    cam.position.y=lerp(cam.position.y,height+.039*Math.sin(walk*6.38)*bob,1-Math.exp(-dt*(isWalk?19:3.2)));
    cam.position.x=px+.023*Math.sin(walk*3.19)*bob;cam.position.z=-d;

    if(ride)broom.update(ride,t,dt,yaw,pitch,cam);
    if(framing&&Math.abs(yaw-lookX)+Math.abs(pitch-lookY)<.001)framing=false;
    air(t,dusk);
    world.update(t,dusk,collectStars()&&mode==='game'&&phase==='walk'&&!duel.active,duel.active,cam.position,quality);
    updateMirror=updateMirror||moving||Math.abs(yaw-lookX)+Math.abs(pitch-lookY)>.00025;
    water(cam,t,dusk,updateMirror,quality);updateMirror=false;
  }
  const pi=Math.PI;
  let endTime=0,prev=performance.now();
  cam.position.y=HEIGHT+1.63;
  let first=true;
  function frame(now){
    const dt=Math.min(.12,Math.max(.001,(now-prev)*.001));prev=now;
    if(mode==='aerial'){
      t+=dt;
      const elevation=Math.max(305,424/cam.aspect)/Math.tan(cam.fov*Math.PI/360);
      cam.near=2;cam.far=Math.max(2400,elevation*2.2);cam.updateProjectionMatrix();
      cam.position.set(0,elevation,238+elevation*.48);cam.lookAt(0,0,238);
      air(t,dusk);world.update(t,dusk,false,false,cam.position,quality);
      water(cam,t,dusk,updateMirror,quality);updateMirror=false;renderer.render(scene,cam);
    }else if(first||mode==='game'||mode==='camera'){
      if(weather===0&&mode==='game'&&quality!=='ultra'){
        frameCost+=dt;
        if(++frames===90){
          const budget=matchMedia('(pointer: coarse)').matches?.033:.017;
          const next=clamp(adaptive+(frameCost/frames>budget*1.25?-.1:frameCost/frames<budget*1.04?.05:0),.65,1);
          frames=frameCost=0;
          if(next!==adaptive){adaptive=next;resize();}
        }
      }
      update(dt);renderer.render(scene,cam);
      if(duel.active)duel.render(renderer,cam.aspect,dt,yaw,pitch);
      if(first){first=false;requestAnimationFrame(()=>{$('loading').style.opacity=0;$('loading').style.pointerEvents='none';setTimeout(()=>$('loading').hidden=true,430);});}
    }
    requestAnimationFrame(frame);
  }
  const pref=readPref('scene.v2','sun');
  selectWeather(seasons.some(v=>v[0]===pref)?seasons.findIndex(v=>v[0]===pref):0,false);
  if(weather===0){
    px=campusStart.x;d=campusStart.d;yaw=lookX=campusStart.yaw;pitch=lookY=campusStart.pitch;
    goal();
  }
  duel=battle({
    scene,lightMap:world.lightMap,readPref,savePref,weather:()=>weather,
    show:()=>setMode('room'),hide:()=>setMode('game'),
    readInput:()=>mode==='game'?direction():{x:0,d:0,yaw,pitch},
    enter(p,sky){
      flightTilt=0;
      solo={px,d,yaw,pitch,phase,sailing,dusk,weather,bob,framing,lookX,lookY,ride};
      dismount();
      px=p.x;d=p.d;yaw=lookX=p.yaw;pitch=lookY=p.pitch;revivals=p.revivals;lift=0;
      sailing=framing=false;phase='walk';vx=vz=bob=dusk=0;
      setAuto(false);selectWeather(sky,false);msg('');
      cam.position.y=floorAt(px,d,weather)+1.63;
    },
    restore(){
      ({px,d,yaw,pitch,phase,sailing,dusk,bob,framing,lookX,lookY,ride}=solo);
      selectWeather(solo.weather,false);moving=false;lift=0;
      cam.position.y=sailing?1.46:floorAt(px,d,weather)+(phase==='walk'?1.63:1.04);
    }
  });
  frame(prev);
}
main().catch(err=>{console.error(err);$('loading').querySelector('span').textContent='无法启动 3D 场景，请使用支持 WebGL 2 的浏览器并开启硬件加速。';});
