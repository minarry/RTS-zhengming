// Prefer on-device Mandarin. Never send game text to an online voice.
(() => {
'use strict';
const roles=['worker','melee','ranged','heavy','mage','flyer','vanguard','sage','warden','titan','seeker','avatar'];
// One personal sound per role. Spoken characters use it as a short lead-in.
const palettes=[
  'wood clash twang splinter silk rush bronze jade clash gong paper reed',
  'splinter growl claws drum wail reed paper growl claws gong arc rush',
  'rill clash jade bronze flute choir silk arc twang gong paper bow',
  'paper clash jade drum bow rush claws wood twang gong rill wail'
].map(s=>s.split(' '));
const pitches=[
  [1.08,.85,1.03,.74,1.14,.93,1.04,.81,.77,.62,1.19,.86],
  [1.32,.91,.82,.61,1.23,1.36,.7,.77,.95,.63,1.16,.72],
  [1.46,.94,1.17,.62,1.37,.7,1.22,1.04,1.2,.77,1.4,.69],
  [1.28,.77,1.1,.62,.85,1.32,.91,.72,1.21,.64,.8,.68]
];
const patterns={
  select:[1,1.22],move:[.92,1.1],attack:[1.32,.86],gather:[1.1,.9,1.16],
  build:[.83,.9,1],ready:[.8,1,1.32],q:[1.4,1],e:[.77,1,1.5],
  promote:[1,1.25,1.5],retreat:[1,.86,.75],death:[.9,.56],repeat:[1.14,.82,1.27]
};
const organic=[[],[0,1,2,3,5,6,7,8,9,10,11],[3,4,5,10,11],[6,9]];
const timbres=['silk','growl','jade','wail'];
const urgent=new Set(['baseAttack','heroDeath','nearWin']);
function create({levels,ready,now,emit,once,duck,quiet,clip,stopClip}){
  let lastSelect,streak=0,lastTime=-10,hold=0,tier=0,stopAt=0;
  let speaking,speechTimer;
  const variants=new Map();
  function localVoices(){
    if(!globalThis.SpeechSynthesisUtterance)return [];
    try{
      return (globalThis.speechSynthesis?.getVoices()||[]).filter(v=>
        v.localService===true&&/^(zh|cmn)([-_]|$)/i.test(v.lang)&&!/HK|yue/i.test(v.lang));
    }catch{return []}
  }
  const hasVoice=()=>localVoices().length>0;
  localVoices(); // Warm up the asynchronous OS voice list before the first order.
  // Never cut a live warning short, even if a slower system voice outlasts its chime.
  const warningActive=()=>now()<stopAt||
    (speaking?.channel==='alert'&&!speaking.preview&&speaking.rank>=5);
  function cancel(){
    if(!speaking)return;
    clearTimeout(speechTimer);
    const recorded=speaking.recorded;
    speaking=null;
    if(recorded){stopClip();return}
    try{globalThis.speechSynthesis?.cancel()}catch{}
  }
  function speak(text,r,role,opt,priority,channel,voices){
    if(!text||!levels.speech||!levels[channel]||!ready())return false;
    if(speaking){
      if(!opt.preview&&!(speaking.preview&&priority>=5)&&speaking.rank>=priority&&now()<speaking.until)return false;
      cancel();
    }
    const p=pitches[r][role];
    function bundled(){
      const words=opt.cue==='heroDeath'?'我方英雄阵亡！':text;
      const rate=channel==='alert'?1.12:Math.min(1.19,.89+p*.18);
      if(!clip(words,channel,priority,!!opt.preview,rate))return false;
      const seconds=JZBank.offsets[words][1]/16000/rate;
      const token=speaking={rank:priority,channel,preview:!!opt.preview,recorded:true,until:now()+seconds};
      speechTimer=setTimeout(()=>{if(speaking===token)speaking=null},seconds*1000+35);
      return true;
    }
    voices??=localVoices();
    if(!voices.length)return bundled();
    const bright=p>1.05||r===2&&role===2;
    const match=voices.filter(v=>bright?/female|huihui|yaoyao|xiaoxiao|ting.?ting|hanhan|meijia|晓晓|慧慧|瑶瑶/i.test(v.name):
      /\bmale\b|kangkang|yunxi|yunyang|康康|云希/i.test(v.name));
    const pool=match.length?match:voices;
    try{
      const u=new SpeechSynthesisUtterance(text);
      u.voice=pool[(r+role)%pool.length];u.lang=u.voice.lang;
      u.volume=levels[channel]*(channel==='alert'?.91:.78);
      u.pitch=channel==='alert'?.98:Math.max(.68,Math.min(1.35,.34+p*.67-(opt.hero?.082:0)));
      u.rate=channel==='alert'?1.13:Math.min(1.32,[1.12,1.18,1.04,1.03][r]+(role%3)*.055+(opt.action==='attack'?.08:0));
      const token=speaking={rank:priority,channel,preview:!!opt.preview,until:now()+Math.min(2.6,.35+text.length*.22)};
      u.onend=()=>{if(speaking===token){speaking=null;clearTimeout(speechTimer)}};
      u.onerror=()=>{if(speaking===token){u.onend();if(ready())bundled()}};
      speechTimer=setTimeout(()=>{if(speaking===token)cancel()},Math.max(3600,text.length*380));
      speechSynthesis.speak(u);
      return true;
    }catch{cancel();return bundled()}
  }
  function reply(r,unit,action,opt={}){
    const role=roles.indexOf(unit);
    if(role<0||!patterns[action]||!pitches[r])return '';
    const t=now();
    if(!opt.preview&&action==='select'){
      streak=opt.id!=null&&opt.id===lastSelect&&t-lastTime<1.55?streak+1:1;
      lastSelect=opt.id;lastTime=t;
      if(streak>=4){action='repeat';streak=1}
    }
    const key=[r,unit,action,!!opt.hero,!!opt.story,!!opt.preview].join('.');
    const n=variants.get(key)||0;
    let line=JZLines.get(r,unit,action,!!opt.hero,!!opt.story,n);
    if(!line)return '';
    if(opt.preview&&warningActive())return line;
    const rank=opt.preview?6:action==='promote'||action==='repeat'?4:action==='e'||action==='retreat'?3:
      action==='ready'||action==='death'?1:action==='select'?1.5:2;
    if(!opt.preview&&((t<hold&&tier>=rank)||(t<stopAt&&rank<4)))return line;
    if(!opt.preview){
      hold=t+(rank===1?.85:rank===1.5?.55:rank===2?.72:1.05);tier=rank;
    }
    variants.set(key,n+1);
    if(!ready()||!levels.voice)return line;
    if(opt.preview||rank>=3)quiet('voice');
    const animal=!opt.story&&!opt.hero&&!opt.preview&&organic[r].includes(role)
      &&!['select','repeat','gather','build','ready'].includes(action);
    const voices=!animal&&levels.speech?localVoices():[];
    // Some devices only have the first take of an action in the offline bank.
    // Keep its words on subsequent auditions without borrowing another role's line.
    if(!animal&&levels.speech&&!voices.length&&n&&!globalThis.JZBank?.offsets[line]){
      const first=JZLines.get(r,unit,action,!!opt.hero,!!opt.story,0);
      if(globalThis.JZBank?.offsets[first])line=first;
    }
    const spoken=!animal&&speak(line,r,role,{...opt,action},rank,'voice',voices);
    const say=emit('voice',rank>=3?3:2,opt.preview);
    const p=pitches[r][role]*(opt.hero?.90:1)*(1+((n%3)-1)*.035);
    const sig=palettes[r][role],notes=patterns[action];
    const speed=action==='attack'?.09:action==='death'?.23:.127;
    say(sig,0,p*(action==='attack'?1.15:1),spoken?.074:.12,.29);
    if(!spoken){
      for(let i=0;i<notes.length;i++){
        const tone=animal?(i?'growl':sig):i%2?timbres[r]:'call';
        say(tone,.043+i*speed,notes[i]*p*.93,i?.104:.086,i===notes.length-1?.41:.22,i?.035:-.035);
      }
    }
    if(opt.story||opt.hero){
      const motif=opt.story?['bronze','drum','jade','paper'][r]:timbres[r];
      if(opt.story&&r===1&&['retreat','ready','repeat','promote'].includes(action)){
        for(let i=0;i<4;i++)say('drum',.08+i*.15,i===3?.74:1.39,.119,i===3?.98:.14);
      }else{
        say(motif,.103,p,.083,.47);
        if(opt.story&&(r===2||r===3))say(r===2?'jade':'bronze',.428,r===2?p:.91,.073,.68,.2);
      }
    }
    if(spoken||rank>=3)duck(spoken?Math.min(2.1,line.length*.2+.12):.52);
    return line;
  }
  function alert(e,team,r){
    const {cue,side,preview}=e,ours=side===team;
    if(!cue||!ready()||!levels.alert||(preview&&warningActive()))return;
    const important=urgent.has(cue)||cue==='capture'&&e.previous===team;
    const rank=important?5:cue==='contest'||cue==='boss'?4:2.5;
    if(!preview&&!once('notice:'+cue+':'+side,important?.36:cue==='train'?.65:1.2))return;
    if(!preview&&now()<stopAt&&!important&&rank<4)return;
    const ping=emit('alert',important?5:rank>=4?4:3,preview);
    const pattern=(tone,rates,gap=.114,v=.117,len=.64)=>{
      rates.forEach((rate,i)=>ping(tone,i*gap,rate,v,len));
    };
    let message='';
    switch(cue){
      case 'baseAttack':
        pattern('bronze',[.89,.89,.64],.218,.188,1.05);
        ping('drum',.434,.75,.196,.9);
        message=['皇城遇袭！','兽窟遇袭！','仙山遇袭！','酆都遇袭！'][r];break;
      case 'heroDeath':
        pattern('gong',[.98,.68],.30,.163,1.54);
        ping('bow',.14,.62,.116,1.29);
        message=(globalThis.DATA?.races[r]?.defs[e.unit]?.heroTitle||'我方英雄')+'阵亡！';break;
      case 'contest':
        pattern('wood',[1.67,1,.78],.1,.17,.25);ping('bronze',.22,1.25,.117,.53);
        message='据点遭到争夺！';break;
      case 'capture':
        pattern(ours?'jade':'bronze',ours?[.74,1,1.5]:[1.32,1,.68],.134,.134,.83);
        message=ours?'已占领据点。':e.previous===team?'我方据点失守！':'敌方占领据点。';break;
      case 'nearWin':
        pattern(ours?'bronze':'gong',ours?[1,1.25,1.5,2]:[1.3,1,.78,.56],.185,.145,1);
        ping('drum',.54,.84,.18,1.2);
        message=ours?'再得六十威望即可获胜！':'敌方威望将满，快夺回据点！';break;
      case 'scoreStart':pattern('bronze',[1,1.5]);break;
      case 'star':pattern('arc',[.9,1.18,1.5],.106,.128);break;
      case 'build':
        pattern('wood',[.69,1.12],.109,.15);ping('silk',.18,1.5,.137,.7);
        message='建造完成。';break;
      case 'train':pattern(timbres[r],[1,1.31],.089,.081,.32);break;
      case 'research':
        pattern('silk',e.level===2?[.75,1,1.33,1.5,2]:[1,1.33,2],.087,.146,.87);
        ping(e.level===2?'bronze':'jade',.18,e.level===2?.84:1,.11,1.24);
        message=e.level===2?'专精研习完成。':'研习完成。';break;
      case 'promote':
        pattern('bronze',[.75,1,1.5],.137,.127,1.14);
        ping(timbres[r],.38,1.5,.1,1.05);break;
      case 'upgrade':pattern('gong',[.75,1,1.5],.175);message='主城升级完成。';break;
      case 'promotable':case 'heroSlot':case 'talent':
        pattern('jade',cue==='talent'?[1,1.25,1.5]:[.75,1],.105,.079);break;
      case 'fortify':pattern('bronze',[.78,.91],.161,.156);break;
      case 'fallback':pattern('wood',[1,.75,.5],.13,.137);break;
      case 'bossSoon':case 'boss':
        ping('growl',0,.56,.19,1.06);ping('wail',.23,.64,.144,1.36);
        if(cue==='boss'){ping('gong',.41,.6,.16,1.9);message='玄渊蛟现身！'}
        break;
      case 'wildSpawn':case 'wildSlain':
        pattern(e.kind===1?'flute':'growl',cue==='wildSpawn'?[.9,1.1]:[1,.68],.24,.09);break;
      case 'terrainSoon':case 'terrainEndSoon':
        pattern('wood',cue==='terrainSoon'?[1.25,1.5]:[1.5,1.25],.163,.113);break;
      case 'terrainStart':case 'terrainEnd':{
        const rising=cue==='terrainStart';
        const sound=({tide:'rill',gate:'splinter',meteor:'arc',pulse:'jade'})[e.kind]||'jade';
        pattern(sound,rising?[.61,.85,1.12]:[1.12,.85,.61],.164,.123,.85);
        ping(e.kind==='tide'?'rush':'drum',.26,.61,.146,1.31);
        if(rising)message=({tide:'九曲退潮',gate:'山门洞开',meteor:'星陨降世',pulse:'灵潮涌动'})[e.kind];
        break;
      }
      default:return;
    }
    if(important&&!preview){
      stopAt=now()+1.24;quiet('voice');
      if(speaking?.channel==='voice')cancel();
    }
    if(message&&(!preview||important)){
      if(speak(message,r,1,e,rank,'alert')||important)duck(Math.min(2.8,.47+message.length*.19),true);
    }
  }
  function silence(){cancel();tier=hold=stopAt=0}
  function reset(){silence();lastSelect=undefined;lastTime=-10;streak=0;variants.clear()}
  function settings(){
    if(speaking&&(!levels.speech||!levels[speaking.channel]))cancel();
  }
  function stopPreview(){if(speaking?.preview)cancel()}
  return {reset,settings,silence,reply,alert,stopPreview,hasVoice};
}
globalThis.JZCalls={create};
})();

