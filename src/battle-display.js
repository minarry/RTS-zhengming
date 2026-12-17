// Fullscreen and pointer lock are independent. Keep the OS cursor on every
// display unless the player explicitly asks the browser for relative input.
(() => {
'use strict';
const {$,toast}=UI, arena=$('arena'), cursor=$('battlePointer');
let match=null, autoFull=false, entering=false, waiting=false, wanted=false;
let pending=false, releasing=false, relock=false, confirmLock=false;
let shown=false, hover=null, press=null, last=null;
let x=0,y=0,origin=null,width=0,height=0;
const locked=()=>document.pointerLockElement===arena;
const playing=()=>match?.active()&&!document.hidden&&!$('soundMixer');
const gesture=()=>!navigator.userActivation||navigator.userActivation.isActive;
const fine=()=>matchMedia('(any-pointer: fine)').matches;
function updateEdgeScroll(){
  // Give multi-display players room to scroll before crossing the seam.
  if(match)match.scene.wideEdge=!!globalThis.screen?.isExtended&&!shown;
}
function hint(){
  return wanted?'游戏指针 · F8 恢复系统指针':'系统指针 · F8 锁定到战场';
}
globalThis.screen?.addEventListener?.('change',updateEdgeScroll);
// Keep the cursor under the actual mouse when switching to relative motion.
function remember(e){
  if(!e.isTrusted||e.pointerType!=='mouse')return;
  if(locked()){
    // Ignore the frozen native coordinates, including on the HUD.
    e.stopImmediatePropagation();
  }else{
    origin??={};
    origin.x=e.clientX;origin.y=e.clientY;
  }
}
for(const type of ['pointermove','pointerdown','pointerup'])addEventListener(type,remember,true);
function bound(){
  x=Math.max(0,Math.min(width-1,x));
  y=Math.max(0,Math.min(height-1,y));
}
function place(){
  // Flip the arrow inward at the two trailing edges, keeping its tip visible.
  const dx=x>width-22?-1:1,dy=y>height-26?-1:1;
  cursor.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+dx+','+dy+')';
}
function resize(){
  if(!shown)return;
  width=innerWidth;height=innerHeight;bound();place();
}
const routed=['mousemove','mousedown','mouseup','wheel'];
function reset(){
  for(const type of routed)removeEventListener(type,route,true);
  if(hover)move(null,{bubbles:false});
  hover=null;press=null;last=null;
  cursor.hidden=true;shown=false;
  updateEdgeScroll();
  if(match){
    const s=match.scene;
    s.over=s.mapDrag=false;s.drag=s.edgePointer=null;
    $('tip').hidden=true;
  }
}
function suspend(){
  relock=confirmLock=false;
  if(shown)reset();
  if(locked()&&!releasing){
    releasing=true;
    document.exitPointerLock();
  }
}
function denied(){
  if(!pending)return;
  pending=confirmLock=wanted=false;
  if(playing())toast('未能锁定鼠标，可允许浏览器锁定指针后按 F8 重试',4300);
}
function lock(){
  if(!wanted||!playing()||pending||!document.hasFocus())return;
  // exitPointerLock can clear the DOM element before its change event arrives.
  if(releasing){relock=true;return}
  if(locked())return;
  if(!arena.requestPointerLock){confirmLock=wanted=false;toast('当前浏览器不支持锁定鼠标');return}
  x=origin?.x??innerWidth/2;y=origin?.y??innerHeight/2;
  pending=true;
  try{arena.requestPointerLock()?.catch(denied)}catch{denied()}
}
document.addEventListener('pointerlockerror',denied);
document.addEventListener('pointerlockchange',()=>{
  pending=false;
  if(locked()){
    if(!playing()||!wanted||!document.hasFocus()){suspend();return}
    shown=true;
    cursor.hidden=false;resize();updateEdgeScroll();
    for(const type of routed)addEventListener(type,route,{capture:true,passive:false});
    cursor.classList.remove('hand','aim');
    if(confirmLock)toast('鼠标已锁定 · F8 恢复系统指针',2000);
    confirmLock=false;
  }else{
    const nativeExit=shown&&!releasing;
    releasing=false;
    if(shown)reset();
    if(relock){relock=false;lock();return}
    if(nativeExit&&playing()&&document.hasFocus()){
      wanted=false;toast('鼠标已释放 · F8 重新锁定');
    }
  }
});
function fullscreen(){
  // Fullscreen consumes transient user activation. Always request lock first.
  lock();
  const root=document.documentElement;
  if(document.fullscreenElement||entering)return;
  if(!root?.requestFullscreen){toast('浏览器未提供全屏，可尝试 F11');return}
  entering=true;
  try{
    Promise.resolve(root.requestFullscreen()).then(()=>{
      autoFull=true;
      if(!match)restore();
    },()=>{if(match)toast('未能进入全屏，可按 F11 或在对局菜单重试')})
    .finally(()=>{entering=false});
  }catch{entering=false;toast('未能进入全屏，可尝试 F11')}
}
function restore(){
  if(autoFull&&document.fullscreenElement===document.documentElement)
    document.exitFullscreen()?.catch(()=>{});
  autoFull=false;
}
document.addEventListener('fullscreenchange',()=>{
  updateEdgeScroll();
  if(!document.fullscreenElement){
    autoFull=false;
    if(shown){wanted=false;suspend()}
  }
});
function enter(g){
  match=g;waiting=confirmLock=wanted=relock=false;
  updateEdgeScroll();
  if(document.fullscreenElement||!document.documentElement?.requestFullscreen)return;
  if(!gesture()||!document.hasFocus()){
    waiting=true;
    toast('点击战场进入全屏',3800);
    return;
  }
  fullscreen();
}
function end(){
  wanted=waiting=false;suspend();match=null;
}
function toggle(){
  if(((locked()||pending)&&!releasing||relock)&&wanted){wanted=false;suspend();toast('鼠标已释放 · F8 重新锁定');return}
  if(!fine()){toast('请使用鼠标后再锁定指针');return}
  confirmLock=wanted=true;lock();
}
function resume(){
  if(!wanted||!match)return;
  queueMicrotask(()=>{if(playing()&&gesture())lock()});
}
arena.addEventListener('click',e=>{
  if(!e.isTrusted||!playing()||locked()||!e.target.closest('#game,#minimap'))return;
  if(waiting){waiting=false;fullscreen()}else lock()
});
addEventListener('blur',suspend);
addEventListener('pagehide',suspend);
addEventListener('focus',updateEdgeScroll);
addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});

// Keep the existing canvas, minimap and command panel handlers as the sole
// source of orders. Synthetic events never re-enter these trusted listeners.
function hit(){
  const el=document.elementFromPoint(x,y);
  return el&&arena.contains(el)?el:null;
}
function pointer(el,type,init){
  el.dispatchEvent(new PointerEvent(type,{...init,pointerId:1,pointerType:'mouse',isPrimary:true}));
}
function move(el,init){
  if(hover!==el){
    const exit={...init,relatedTarget:el,bubbles:false};
    for(let old=hover;old&&!old.contains(el)&&old!==arena;old=old.parentElement)
      pointer(old,'pointerleave',exit);
    hover=el;
    cursor.classList.toggle('hand',!!el?.closest('button,[role="button"],.locate'));
  }
  if(!el)return;
  cursor.classList.toggle('aim',el===$('minimap')||el===$('game')&&!!match.action);
  pointer(el,'pointermove',init);
}
function route(e){
  if(!e.isTrusted||!locked())return;
  e.stopImmediatePropagation();
  if(e.cancelable)e.preventDefault();
  if(!shown||!playing())return;
  if(e.type==='mousemove'){
    x+=e.movementX;y+=e.movementY;bound();
  }
  // Hit-test before writing the transform, avoiding a forced style flush.
  const el=press?.capture||hit();
  const init={bubbles:true,cancelable:true,clientX:x,clientY:y,button:e.button,buttons:e.buttons,
    altKey:e.altKey,shiftKey:e.shiftKey,ctrlKey:e.ctrlKey,metaKey:e.metaKey,view:window};
  if(e.type==='mousemove'){place();move(el,init);return}
  if(e.type==='wheel'){
    if(!el)return;
    const wheel=new WheelEvent('wheel',{...init,deltaX:e.deltaX,deltaY:e.deltaY,deltaMode:e.deltaMode});
    if(el.dispatchEvent(wheel)){
      for(let a=el;a&&a!==arena;a=a.parentElement){
        if(a.scrollHeight>a.clientHeight&&/auto|scroll/.test(getComputedStyle(a).overflowY)){
          a.scrollTop+=e.deltaY*(e.deltaMode===1?16:1);break;
        }
      }
    }
    return;
  }
  if(e.type==='mousedown'){
    if(!el||el.closest(':disabled'))return;
    const target=el.closest('button')||el;
    press={target,capture:el.matches('#game,#minimap')?el:null,button:e.button};
    pointer(el,'pointerdown',init);
    if(e.button===2&&shown)el.dispatchEvent(new MouseEvent('contextmenu',init));
    return;
  }
  const down=press;press=null;
  if(!el||!down||down.button!==e.button)return;
  pointer(el,'pointerup',init);
  if(!shown||e.button!==0||!down.target.contains(el)||down.capture)return;
  const now=performance.now(),twice=last?.target===down.target&&now-last.at<400;
  last={target:down.target,at:now};
  down.target.dispatchEvent(new MouseEvent('click',{...init,detail:twice?2:1}));
}
UI.BattleDisplay={enter,end,suspend,resume,toggle,fullscreen,restore,locked,hint};
})();
