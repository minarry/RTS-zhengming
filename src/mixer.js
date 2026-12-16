// Keep the sound controls separate from game dialogs. In particular, a match
// can end while settings are open, and LAN simulation must keep advancing.
(() => {
'use strict';
const {S,storage,$}=UI;
const channels={music:'背景音乐',fx:'战斗音效',ambient:'环境音',voice:'角色语音',alert:'战场警报'};
const defaults={music:.68,fx:.82,ambient:.64,voice:.9,alert:1,speech:true};
const mix={...defaults},saved=storage.get('mix',null);
for(const key in mix){
  const v=saved?.[key];
  if(typeof mix[key]==='boolean'?typeof v==='boolean':Number.isFinite(v)&&v>=0&&v<=1)mix[key]=v;
}
let layer,trigger;
function controls(){
  document.querySelectorAll('.sound,.jrMute').forEach(b=>{
    b.innerHTML=icon(S.sound?'sound':'mute');
    b.title='声音设置 · 右键'+(S.sound?'静音':'开启声音');
    b.setAttribute('aria-label','声音设置'+(S.sound?'':'，当前静音'));
    b.setAttribute('aria-haspopup','dialog');
    b.setAttribute('aria-expanded',String(trigger===b));
  });
}
function toggle(){
  S.sound=!S.sound;
  Sound.enable(S.sound);
  if(S.sound)Sound.unlock();
  storage.put('sound',S.sound);
  controls();
  if(layer)update();
}
function hint(){
  if(!layer)return;
  $('mixHint').textContent=!mix.speech?'仅播放角色特色音色':Sound.hasVoice?.()?
    '使用本机中文语音，无需联网':'无本机中文声线时，使用内置短句和角色特色音色';
}
function update(){
  const master=$('mixMaster');
  master.innerHTML=icon(S.sound?'sound':'mute')+(S.sound?'静音':'开启声音');
  master.setAttribute('aria-pressed',String(!S.sound));
  for(const channel in channels){
    const input=$('mix-'+channel);
    input.value=Math.round(mix[channel]*100);
    $('mixValue-'+channel).textContent=input.value+'%';
    $('mixTest-'+channel).disabled=!S.sound||!mix[channel];
  }
  $('mixSpeech').checked=mix.speech;
  hint();
}
function apply(){
  Sound.mix({...mix});
  storage.put('mix',mix);
  update();
}
function place(){
  const panel=layer.firstElementChild;
  panel.style.top=Math.max(8,Math.min(trigger.getBoundingClientRect().bottom+10,innerHeight-panel.offsetHeight-8))+'px';
}
function close(restore=true){
  if(!layer)return;
  Sound.stopPreview();
  globalThis.removeEventListener('resize',place);
  globalThis.speechSynthesis?.removeEventListener?.('voiceschanged',hint);
  layer.remove();layer=null;
  trigger.setAttribute('aria-expanded','false');
  if(restore&&trigger.isConnected)trigger.focus({preventScroll:true});
  trigger=null;
  if(restore)UI.BattleDisplay?.resume();
}
function open(anchor,race){
  UI.BattleDisplay?.suspend();
  close(false);
  trigger=anchor;
  trigger.setAttribute('aria-expanded','true');
  layer=document.createElement('div');layer.id='soundMixer';
  layer.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="mixTitle">'+
    '<header><h2 id="mixTitle">声音设置</h2><button id="mixMaster"></button>'+
    '<button id="mixClose" aria-label="关闭声音设置">'+icon('close')+'</button></header>'+
    Object.entries(channels).map(([ch,name])=>
      '<div class="mixRow"><label for="mix-'+ch+'">'+name+'</label>'+
      '<input type="range" min="0" max="100" step="1" id="mix-'+ch+'" data-mix="'+ch+'">'+
      '<output for="mix-'+ch+'" id="mixValue-'+ch+'"></output>'+
      '<button id="mixTest-'+ch+'" data-audition="'+ch+'" aria-label="试听'+name+'">试听</button></div>'
    ).join('')+
    '<div class="mixOptions"><label><input id="mixSpeech" type="checkbox" data-mix="speech" aria-describedby="mixHint">中文语音</label></div>'+
    '<p id="mixHint"></p><footer><button id="mixReset">恢复默认</button>'+
    (S.screen==='arena'?'<small>对战仍在进行</small>':'<small>右键声音图标快速静音</small>')+'</footer></section>';
  document.body.append(layer);
  layer.oninput=e=>{
    const el=e.target,k=el.dataset.mix;
    if(!k)return;
    mix[k]=el.type==='checkbox'?el.checked:+el.value/100;
    apply();
  };
  layer.onclick=e=>{
    if(e.target===layer)return close();
    const ch=e.target.closest('[data-audition]')?.dataset.audition;
    if(ch)Sound.preview(ch,race);
  };
  layer.oncontextmenu=e=>e.preventDefault();
  $('mixMaster').onclick=toggle;
  $('mixReset').onclick=()=>{Object.assign(mix,defaults);apply()};
  $('mixClose').onclick=()=>close();
  globalThis.speechSynthesis?.addEventListener?.('voiceschanged',hint);
  update();
  place();
  globalThis.addEventListener('resize',place);
  $('mixMaster').focus({preventScroll:true});
}
globalThis.addEventListener('keydown',e=>{
  if(!layer)return;
  e.stopImmediatePropagation();
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.key==='Tab'){
    const first=$('mixMaster'),last=$('mixReset');
    if(document.activeElement===(e.shiftKey?first:last)){
      e.preventDefault();(e.shiftKey?last:first).focus();
    }
  }
},true);
document.addEventListener('contextmenu',e=>{
  if(!e.target.closest('.sound,.jrMute'))return;
  e.preventDefault();toggle();
},true);
document.querySelectorAll('.sound').forEach(b=>b.onclick=()=>open(b,
  S.screen==='arena'?Number($('arena').dataset.soundRace??S.race):S.race));
UI.Mixer={open,close};
Sound.mix?.({...mix});Sound.enable(S.sound);
controls();
})();
