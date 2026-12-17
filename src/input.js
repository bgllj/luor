// Each control owns one finger, identified for the lifetime of the gesture.
// Native touch lists also work when a web view drops pointer capture.
export function bindGesture(element, {begin,move,end,allowPointer=()=>true}){
  let owner=null;
  function start(id,x,y,touch){
    if(owner!==null)return;
    owner={id,x,y,touch};
    begin(x,y,touch);
  }
  function update(id,x,y){
    if(owner?.id!==id)return;
    const dx=x-owner.x,dy=y-owner.y;
    owner.x=x;owner.y=y;
    if(dx||dy)move(x,y,dx,dy,owner.touch);
  }
  function stop(cancelled=true){
    if(!owner)return;
    owner=null;end(!!cancelled);
  }
  const native='ontouchstart' in window;
  if(native){
    element.addEventListener('touchstart',e=>{
      const f=e.changedTouches[0];
      if(e.cancelable)e.preventDefault();
      start('t'+f.identifier,f.clientX,f.clientY,true);
    },{passive:false});
    element.addEventListener('touchmove',e=>{
      if(e.cancelable)e.preventDefault();
      for(const f of e.changedTouches)update('t'+f.identifier,f.clientX,f.clientY);
    },{passive:false});
    for(const type of ['touchend','touchcancel'])element.addEventListener(type,e=>{
      for(const f of e.changedTouches){
        const id='t'+f.identifier;
        if(owner?.id!==id)continue;
        if(type==='touchend')update(id,f.clientX,f.clientY);
        stop(type!=='touchend');
      }
    },{passive:true});
  }
  element.addEventListener('pointerdown',e=>{
    if((native&&e.pointerType==='touch')||owner||e.button!==0||!allowPointer(e))return;
    start(e.pointerId,e.clientX,e.clientY,e.pointerType==='touch');
    if(element.hasPointerCapture && !element.hasPointerCapture(e.pointerId)){
      try{element.setPointerCapture(e.pointerId);}catch{/* window listeners handle it */}
    }
  });
  window.addEventListener('pointermove',e=>update(e.pointerId,e.clientX,e.clientY));
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    window.addEventListener(event,e=>{
      if(owner?.id!==e.pointerId)return;
      if(event==='pointerup')update(e.pointerId,e.clientX,e.clientY);
      stop(event!=='pointerup');
    });
  }
  window.addEventListener('blur',stop);
  window.addEventListener('orientationchange',stop);
  document.addEventListener('visibilitychange',stop);
  element.addEventListener('contextmenu',e=>e.preventDefault());
  return stop;
}

// Use the browser's lock state, including when Escape or a tab switch releases it.
export function bindFPS(canvas,{turn,change,denied}){
  let pending=false;
  const locked=()=>document.pointerLockElement===canvas;
  function failed(){
    if(!pending)return;
    pending=false;
    denied();
  }
  function request(){
    if(!canvas.requestPointerLock||locked()||pending)return;
    pending=true;
    canvas.focus({preventScroll:true});
    try{
      // Older browsers report errors only via pointerlockerror.
      canvas.requestPointerLock()?.catch(failed);
    }catch{failed();}
  }
  function release(){
    pending=false;
    if(locked())document.exitPointerLock();
  }
  document.addEventListener('pointerlockerror',failed);
  document.addEventListener('pointerlockchange',()=>{
    // A menu may have opened while the request was in flight.
    if(locked()&&!pending){release();return;}
    pending=false;
    change(locked());
  });
  document.addEventListener('mousemove',e=>{
    if(locked()&&(e.movementX||e.movementY))turn(e.movementX,e.movementY);
  });
  window.addEventListener('blur',release);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
  return {locked,request,release};
}
