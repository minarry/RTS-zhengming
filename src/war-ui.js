// Player-facing controls for the optional conquest rules.
(() => {
'use strict';
const {talents,events,bounties,creature}=Conquest;
const clock=n=>[Math.floor(n/60),Math.floor(n%60)].map(x=>String(x).padStart(2,'0')).join(':');
const loot=values=>values.map((v,i)=>'<i>'+icon(i)+v+'</i>').join('');
const bestiary=['近身冲击，先派前排牵制。','低飞吐火，近战也能攻击。','雷击波及周围，分散站位。'];
const art=k=>UI.pic(0,'guardian',k,-2);
function guide(g=null,resume=UI.hide){
  const {$,modal,esc,listen,renderPics}=UI;
  const map=g?.sim.map||UI.maps()[+$('maps').value],war=g?.sim.war;
  if(!g&&$('ruleset').value==='classic'){
    modal('经典 · 破城', '<p>双方各自发展经济、招募军队，率先摧毁敌方主城即获胜。地图保持开局时的地形，英雄保留升级和绝技。</p><p>两种模式都可清理矿区守兽练级。想争夺据点、挑战玄渊蛟或体验动态地形，可在主界面将规则切换为「逐鹿」。</p><div class="actions"><button class="primary" id="rulesOK">返回</button></div>',resume);
    listen('rulesOK',resume);return;
  }
  const layout=war?.layout||Warfield.layout(map),event=events[layout.event];
  const victory=layout.sites.length>=2?'摧毁主城或先得 <b>540 威望</b>':'本图未留足据点空间，摧毁敌方主城获胜';
  const sites=layout.sites.length>=2?'<section><h3>'+icon('rally')+' 争夺据点</h3><p>在圈内留守地面战兵。单兵 9 秒，三人约 5 秒。空军与工人不能占点。交战时双方在圈内会暂停进度。</p><p><b>01:30</b> 起，占两处每秒 +1 威望，占三处 +2。争夺中的据点暂停计分和供给。</p><p><b>地脉坛</b> 每 10 秒供给 15 金、10 木和 5 地脉。<b>灵泉</b> 每秒为 5 格内友军恢复 4 生命。两者提供 9 格视野。</p></section>':'';
  const cards=[...(layout.camps.length?[0,1]:[]),...(layout.boss?[2]:[])].map(k=>
    '<div class="wildCard kind'+k+'">'+art(k)+'<div><h3>'+creature[k]+'</h3><small>'+['开局驻守两营','镇山犀倒下 3 分钟后接管该营','04:00 现身 · 仅一次'][k]+'</small><p>'+bestiary[k]+'</p><div class="huntLoot">'+loot(bounties[k])+'</div></div></div>').join('');
  const text='<div class="readingPane"><div class="warIntro"><strong>'+esc(map.name)+'</strong><span>'+victory+'</span></div>'+
    '<div class="ruleGrid">'+sites+
    '<section><h3>'+icon('mountain')+' '+event.name+'</h3><p><b>02:00</b> 首次开启，持续 60 秒，结束 120 秒后再开启。'+event.tip+'</p>'+
    '<h3>'+icon('rank')+' 保存战力</h3><p>按 <kbd>R</kbd> 撤回所选部队中半血及以下的战兵。主城周围 7 格内脱战 6 秒后，每秒恢复 3 生命。</p>'+
    '<p>选主城按 <kbd>D</kbd> 固守 20 秒，主城减伤 60%，附近部队每秒恢复 6 生命。冷却 150 秒。</p></section></div>'+
    (cards?'<div class="wildCards">'+cards+'</div><p class="wildNote">兽营掉落资源。外围矿区另有守兽，击败后获得经验，清场后恢复满载。4 级起按 I 手动晋升，再按 <kbd>L</kbd>，为每位英雄挑选一种天赋。</p>':'')+
    '</div><div class="warFooter"><span>'+(g?.net?'联机对战仍在继续':'按 Tab 打开战术地图，左键定位，右键下令')+'</span><button class="primary" id="rulesOK">'+(g?'返回战场':'返回选图')+'</button></div>';
  modal('逐鹿 · 战场手册',text,resume,true);
  $('panel').classList.add('warGuide');
  listen('rulesOK',resume);renderPics($('panel'));
}
function pending(g){
  return g.sim.entities.filter(e=>e.team===g.team&&e.hp>0&&e.hero&&!e.talent);
}
function study(g,resume,commit){
  const {modal,$,renderPics,pic}=UI;
  const heroes=pending(g);
  const initial=heroes.find(h=>g.ids.includes(h.id))||heroes[0];
  const chosen=new Set([initial.id]);
  const multi=heroes.length>1?'<div class="studyMulti"><span>按住 Shift 点选多位英雄</span><button id="learnSame">选同兵种</button><button id="learnAll">全选</button></div>':'';
  const cards=Object.entries(talents).map(([key,v])=>'<button data-talent="'+key+'">'+icon(v.icon)+'<b>'+v.name+'</b><span>'+v.desc+'</span></button>').join('');
  modal('英雄天赋',multi+'<div class="heroStrip">'+heroes.map(e=>'<button data-learn="'+e.id+'">'+pic(e.race,e.type,0,e.team,true)+'<span>'+g.defs[e.type].heroTitle+' · '+e.level+' 级</span></button>').join('')+'</div>'+
    '<p id="studyTip" class="center"></p><div class="giftCards">'+cards+'</div><p class="center">每位英雄只能选择一次，持续至本局结束。'+(g.net?'联机对战仍在继续。':'')+'</p>',resume,true);
  const highlight=()=>{
    for(const el of $('panel').querySelectorAll('[data-learn]')){
      const marked=chosen.has(+el.dataset.learn);
      el.classList.toggle('chosen',marked);
      el.setAttribute('aria-pressed',String(marked));
    }
    const hero=heroes.find(h=>chosen.has(h.id));
    $('studyTip').textContent=chosen.size>1?'将为选中的 '+chosen.size+' 位英雄学习同一天赋':
      '为 '+g.defs[hero.type].name+' 选择天赋　·　生命 '+Math.ceil(hero.hp)+' / '+hero.maxHp;
    if(multi)$('learnSame').disabled=chosen.size!==1;
  };
  if(multi){
    $('learnAll').onclick=()=>{for(const h of heroes)chosen.add(h.id);highlight()};
    $('learnSame').onclick=()=>{
      const type=heroes.find(h=>chosen.has(h.id)).type;
      for(const h of heroes)if(h.type===type)chosen.add(h.id);
      highlight();
    };
  }
  for(const el of $('panel').querySelectorAll('[data-learn]'))el.onclick=ev=>{
    const id=+el.dataset.learn;
    if(!ev.shiftKey)chosen.clear();
    if(chosen.has(id)&&chosen.size>1)chosen.delete(id);else chosen.add(id);
    highlight();
  };
  for(const el of $('panel').querySelectorAll('[data-talent]'))el.onclick=()=>{
    resume();commit([...chosen],el.dataset.talent);
  };
  renderPics($('panel'));highlight();
}
function refresh(g){
  const {$,set}=UI,w=g.sim.war;
  $('warHUD').hidden=!w;
  if(!w)return;
  const time=g.sim.time;
  const score=t=>{
    const value=w.score[t],v=time>=90?Math.max(0,w.count(t)-1):0;
    return '<div class="score t'+t+'"><span>'+(t===g.team?'我方':'敌方')+'</span><b>'+value+'</b><em>'+(v?'+'+v:'/ '+w.limit)+'</em><i style="width:'+value/w.limit*100+'%"></i></div>';
  };
  const dots=[1,0,2].filter(i=>w.sites[i]&&w.sites[i].kind!=='star').map(i=>{
    const p=w.sites[i];
    return '<button class="post t'+p.owner+(p.contested?' clashes':'')+'" data-site="'+i+'" title="'+UI.esc(p.name)+' · '+(p.contested?'争夺中':p.owner===g.team?'我方':p.owner<0?'中立':'敌方')+' · 左键定位，右键攻击前进">'+
      '<strong>'+(p.kind==='altar'?'坛':'泉')+'</strong>'+(p.claim>=0?'<i class="t'+p.claim+'" style="width:'+p.progress*100+'%"></i>':'')+'</button>';
  }).join('');
  $('warBar').hidden=!!w.scenario||w.layout.sites.length<2;
  set($('warBar'),score(0)+dots+score(1));
  const left=Math.max(0,Math.ceil(w.until-time));
  $('warClock').classList.toggle('nearEvent',w.active||left<=20);
  const bonus=time<90?'计分 '+clock(Math.ceil(90-time)):'威望 '+w.limit;
  const event=w.active&&w.layout.event==='meteor'&&!w.sites.some(p=>p.kind==='star')?'星陨已取':w.eventName+(w.active?' · 余':'');
  set($('warClock'),icon('book')+(!w.scenario&&w.layout.sites.length>=2?bonus+'　':'')+event+' '+clock(left));
  $('warClock').title=w.eventTip+(w.scenario?' 点击查看列传任务':' 点击查看逐鹿规则');
  const n=pending(g).length;
  $('learnTalent').hidden=n===0;
  if(n)set($('learnTalent'),icon('rank')+' 英雄天赋 × '+n+'　L');
}
function after(g){
  const w=g.sim.war,s=w.stats[g.team],t=w.stats[1-g.team];
  const rows=w.history.map(item=>'<div><time>'+clock(item.time)+'</time><span>'+UI.esc(item.text)+'</span></div>').join('');
  const base=g.sim.players.some(p=>!g.sim.get(p.base));
  return '<div class="warResult"><b>'+(w.reason==='score'?'威望获胜':base?(g.sim.winner===g.team?'攻破敌城':'主城失守'):(g.sim.winner===g.team?'对手认输':'己方认输'))+'</b>　威望 '+w.score[g.team]+' ∶ '+w.score[1-g.team]+
    '<p>夺点 '+s.captures+' ∶ '+t.captures+'　守兽 '+s.camps+' ∶ '+t.camps+'　领悟天赋 '+s.talents+' ∶ '+t.talents+'</p></div>'+
    (rows?'<details class="history"><summary>战场时间线</summary>'+rows+'</details>':'');
}
globalThis.WarUI={guide,study,pending,refresh,bestiary,after};
})();
