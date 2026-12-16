(() => {
'use strict';
const {$,set,esc,S,show,modal,hide,guide,book,closeLan,listen,pic,renderPics,cost,stats}=UI;
const races=DATA.races, buildings=['house','barracks','temple','roost','tower','relic','forge','shrine','depot'];
const stamp=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
const point=e=>({x:e.clientX,y:e.clientY});
const autoNote={
  heal:'有友军生命不高于 45%，或合计可治疗量达到单次治疗的 80%。',
  mend:'已完成建筑生命不高于一半，或缺损达到修复量的 70%。',
  guard:'敌人接近攻击距离，且自身护体即将结束或未生效。',
  aegis:'附近有战斗威胁，且队友或自己需要保护。',
  fury:'附近交战或受威胁时为缺少加速的部队施放。',
  execute:'最低血量比例的敌人不足四成生命，或生命不高于基础伤害。',
  shatter:'有建筑可打，或部队生命不高于半额伤害。',
  shot:'有可见目标时优先集火。',
  chain:'优先指定敌人，否则寻找能弹射到更多目标的落点。',
  blast:'优先指定敌人，否则寻找能覆盖更多敌人的落点。',
  storm:'等待多名敌人、英雄、交战中的野怪或可收割目标。',
  drain:'优先群体或关键目标。生命不高于 75% 时也可单体吸取。',
  snare:'有敌人未被减速，或减速即将结束。'
};
let g;
function focusReport(point){
  if(!g?.active())return;
  g.scene.center(point);g.scene.edgePointer=null;
  g.scene.pings.push({x:point.x,y:point.y,t:g.sim.time,c:'#ffca73'});
}
function notify(s,err=false,report=null){
  if(!s)return;
  if(err)Sound.play('error');
  if(err&&!$('shade').hidden&&$('plotNotice'))WorldChart.notice(s,true);
  const el=document.createElement('div');el.textContent=s;if(err)el.className='warn';$('alerts').append(el);
  if(report&&Number.isFinite(report.x)&&Number.isFinite(report.y)){
    const pos={x:report.x,y:report.y},match=g;
    g.reports.unshift(pos);g.reports.length=Math.min(8,g.reports.length);g.reportIndex=0;
    el.classList.add('locate');
    el.title='点击定位 · F6 回看最近战报';
    el.onclick=()=>{if(match===g)focusReport(pos)};
  }
  if($('alerts').children.length>4)$('alerts').firstElementChild.remove();
  setTimeout(()=>el.remove(),3500)
}
function selected(){return g.ids.map(id=>g.sim.get(id)).filter(e=>e&&e.hp>0&&(e.team===g.team||g.sim.visible(g.team,e.x,e.y)))}
function own(){return g.sim.entities.filter(e=>e.team===g.team)}
function response(u,action){
  if(!u||u.team!==g.team||u.building)return;
  Sound.reply(g.race,u.unit||u.type,action,{hero:u.hero,id:u.id,story:g.mission?.hero?.id===u.id});
}
function representative(list){
  const group=list.filter(u=>u&&u.team===g.team&&!u.building);
  return group.find(u=>u===g.mission?.hero)||group.find(u=>u.hero)||group[0];
}
function accepted(cmd){
  if(cmd.type==='cancel'&&cmd.jobId!==undefined){
    const last=$('alerts').lastElementChild;
    if(last?.classList.contains('refund'))last.remove();
    notify(cmd.jobId===0?'建造已取消 · 返还 75% 费用':'已取消队列任务 · 费用全额返还');
    $('alerts').lastElementChild.classList.add('refund');
  }
  const {type,ids}=cmd;
  if(['skill','advanced','research','promote','talent','autocast','surrender'].includes(type))return;
  Sound.play(type==='build'?'build':type==='train'?'train':'order');
  if(!['attackMove','move','attack','build','gather'].includes(type))return;
  const group=ids.map(id=>g.sim.get(id)).filter(Boolean);
  const worker=type==='build'||type==='gather';
  const target=type==='gather'&&g.sim.get(cmd.target);
  response(representative(worker?group.filter(e=>e.type==='worker'):group),
    target?.building?'build':type==='attackMove'?'attack':type);
}
function setAction(a=null){
  g.action=a;$('buildhint').hidden=!a;
  if(a)$('buildhint').textContent=(a.what?'放置'+g.defs[a.what].name:a.type==='rally'?'设置集结点':a.type==='move'?'移动至目标':'攻击前进')+'　·　左键确认，右键取消'
}
function choose(arr,focus=false,silent=false){
  Inspection.close();
  const list=arr.filter(Boolean);g.ids=[...new Set(list.map(e=>e.id))];
  if(focus&&list.length)g.scene.center(list[0]);
  setAction();
  if(!silent&&list.length){Sound.play('select');response(representative(list),'select')}
  hud();
}
function quick(k,focus){
  const a=own();
  if(k==='base')return choose([g.sim.get(g.p.base)],true);
  if(k==='army')return choose(a.filter(e=>!e.building&&e.type!=='worker'),focus);
  if(k==='hero'){
    const h=a.filter(e=>e.hero);
    if(!h.length)return appointments();
    return choose(h,true);
  }
  if(k==='worker'){
    const workers=a.filter(e=>e.type==='worker').sort((a,b)=>+(a.order.type!=='idle')-+(b.order.type!=='idle'));
    if(!workers.length)return notify('请从主城训练工人');
    g.worker=(workers.findIndex(e=>e.id===g.ids[0])+1)%workers.length;
    return choose([workers[g.worker]],true);
  }
}
function send(type,extra={}){
  const cmd={type,ids:g.ids.slice(),...extra};
  if(g.net){g.net.send(cmd);return true}
  const error=g.sim.command(g.team,cmd);
  if(error){notify(error,true);return false}
  accepted(cmd);
  return true
}
function target(pt,e,append=false,forced){
  const a=g.action,sel=selected(),main=sel[0];
  if(!main||main.team!==g.team)return;
  let type=forced||a?.type;
  const enemy=e&&(e.team===1-g.team||e.wild);
  if(!type){
    if(main.building){
      if(enemy&&main.damage)type='attack';
      else if(g.defs[main.type].trains.length&&main.progress===1)type='rally';
      else return;
    }else type=enemy?'attack':sel.some(i=>i.type==='worker')&&(e?.team===-1||e?.team===g.team&&e.building&&(e.progress<1||e.hp<e.maxHp))?'gather':'move';
  }else if(type==='attackMove'&&enemy)type='attack';
  if(e&&(type==='gather'||type==='attack'||type==='rally'&&e.type==='node'))pt={x:e.x,y:e.y};
  if(type==='build')pt={x:Math.round(pt.x),y:Math.round(pt.y)};
  if(send(type,{...pt,target:e?.id,what:a?.what,...(append?{append:true}:{})})){
    g.scene.pings.push({...pt,t:g.sim.time,c:type.startsWith('attack')?'#ff7b5b':'#91ffd6'});
    setAction();return true;
  }
}
function research(b){
  if(!b)return;
  const attempt=()=>{
    const lock=g.sim.researchError(b);
    if(lock)return notify(lock,true);
    if(send('research',{ids:[b.id]})){Sound.play('click');hud()}
  };
  if(g.sim.researchError(b)||!g.p.tech[b.type])return attempt();
  g.paused=!g.net;resetInput();
  Council.confirm(g,b,attempt,resume)
}
function strategy(){
  if(!g?.active())return;
  resetInput();setAction();g.paused=!g.net;
  Council.open(g,{resume,execute(job){
    choose([job.target],job.action!=='build');
    if(job.action==='upgrade'){send('upgrade',{ids:[job.target.id]});hud()}
    if(job.action==='research')research(job.target);
    if(job.action==='build')trigger(g.items.find(i=>i.what===job.type))
  }})
}
function matchups(){
  if(!g?.active())return;
  resetInput();setAction();g.paused=!g.net;
  Matchups.open(g,selected(),resume);
}
function toggleAuto(key){
  const units=selected().filter(u=>u.team===g.team&&!u.building);
  if(!g.active() || !units.length)return;
  const advanced=key==='advanced', flag=advanced?'autoE':'autoQ';
  const on=units.some(u=>!u[flag]);
  if(send('autocast',{what:(advanced?'e':'q')+(on?'On':'Off')})){
    notify((advanced?'英雄技':'战技')+'自动释放 · '+(on?'开':'关')+'　'+units.length+' 人');
    hud();
  }
}
function manual(){
  if(!g?.active()||!g.sim.war)return;
  resetInput();setAction();g.paused=!g.net;
  if(g.mission)return Chronicles.manual(g,resume);
  WarUI.guide(g,resume);
}
function appointments(){
  if(!g?.active())return;
  const {p,sim,team}=g;
  let chosen=null;
  resetInput();setAction();g.paused=!g.net;
  modal('英雄晋升',
    '<div class="appointments readingPane"><p>4 级起可晋升，解锁 E 绝技和号令，普攻攻速提高 10%。'+(sim.war?'晋升后按 L 选天赋。':'')+'</p>'+
    '<p class="warn">每级主城开放 1 席，最多同时在场 3 名。阵亡后该席位冷却 30 秒，限其他兵种补位。每个兵种每局只能晋升一次。</p>'+
    '<p id="heroSlots"></p><p id="heroHistory"></p><div class="candidates" id="candidates"></div>'+
    '<div id="appointmentInfo"></div></div><div class="actions"><button id="holdSeat" class="minor">保留名额</button><button class="primary" id="appoint">确认晋升</button></div>',resume);
  const update=()=>{
    if(!$('appointmentInfo'))return;
    const units=own().filter(u=>!u.building&&u.hp>0);
    const candidates=units.filter(u=>!u.hero&&u.level>=4)
      .sort((a,b)=>Number(g.ids.includes(b.id))-Number(g.ids.includes(a.id))||b.level-a.level||a.id-b.id);
    if(!candidates.includes(chosen))chosen=candidates.find(u=>!p.promoted.includes(u.type))||candidates[0];
    const timers=sim.heroTimers(team);
    set($('heroSlots'),'在场 '+p.heroes+' / '+p.tier+'　可用 '+sim.openHeroSlots(team)+' 席'+
      (timers.length?'　席位冷却 '+timers.join(' 秒、')+' 秒'+(g.net?'':'<br>单机已暂停，返回战场后继续计时。'):''));
    set($('heroHistory'),p.promoted.length?'本局已晋升　'+p.promoted.map(t=>g.defs[t].name+(units.some(u=>u.type===t&&u.hero)?'':'（阵亡）')).join('、'):'');
    set($('candidates'),candidates.map(u=>'<button data-appoint="'+u.id+'" class="'+(u===chosen?'chosen':'')+'">'+pic(g.race,u.type,0,g.team,true)+'<span>'+g.defs[u.type].name+' · '+u.level+' 级<br>'+(p.promoted.includes(u.type)?'本局已晋升':'生命 '+Math.ceil(u.hp)+' / '+u.maxHp)+'</span></button>').join(''));
    renderPics($('candidates'));
    const lock=chosen?sim.promoteError(chosen):'当前没有达到 4 级的候选者。击杀、助战和围猎可以积累经验。';
    const d=chosen&&g.defs[chosen.type],e=d?.advanced;
    set($('appointmentInfo'),(e?'<h3>'+d.heroTitle+' · '+e.name+'　'+races[g.race].paths[e.branch].name+' '+['未研','初阶','专精'][p.tech[e.branch]]+'</h3><p>'+e.desc+'</p>':'')+(lock?'<p class="warn">'+lock+'</p>':''));
    $('appoint').disabled=!!lock;
  };
  update();
  if(g.net)g.refreshAppointments=update;
  $('candidates').onclick=event=>{
    const el=event.target.closest('[data-appoint]');
    if(el){chosen=sim.get(Number(el.dataset.appoint));update()}
  };
  listen('holdSeat',resume);
  listen('appoint',()=>{
    if(sim.promoteError(chosen))return update();
    resume();
    if(send('promote',{ids:[chosen.id]}))choose([chosen],true,true);
  });
}
function talents(){
  if(!g?.active()||!g.sim.war)return;
  if(!WarUI.pending(g).length)return notify('没有待选天赋的英雄 · 达到 4 级后按 I 晋升');
  resetInput();setAction();g.paused=!g.net;
  WarUI.study(g,resume,(ids,what)=>{
    if(send('talent',{ids,what}))Sound.play('level');
    hud();
  });
}
function trigger(item){
  if(!g.active()||!item||selected()[0]?.team!==g.team)return;
  const {type,what}=item;
  if(type==='promote')return appointments();
  if(type==='research')return research(selected()[0]);
  if(type==='cancel')return cancelJob(item.owner,item.jobId);
  if(['attackMove','move','build','rally'].includes(type)){
    if(type==='build'&&item.lock)return notify(item.lock,true);
    setAction({type,what});Sound.play('click')
  }else{
    setAction();
    send(type,{what});
  }
  hud()
}
function items(e,list){
  if(!e||e.team!==g.team)return [];
  const def=g.defs[e.type];
  const cmd=(type,name,key,icon,desc,add={})=>({type,name,key,icon,desc,...add});
  function job(type,what,key){
    const d=g.defs[what],missing=d.requires.find(t=>!g.sim.entities.some(b=>b.type===t&&b.team===g.team&&b.progress===1));
    const lock=type==='train'?(list.some(b=>g.sim.canTrain(b,what))?'':g.sim.trainError(e,what)):g.sim.tierError(g.team,d)?g.sim.tierError(g.team,d):missing?'需要先建造'+g.defs[missing].name:d.cost.some((n,i)=>n>g.p.res[i])?'资源不足':g.p.pop+d.pop>g.p.cap&&d.pop?'人口不足':'';
    const profile='<br>'+Affinity.label(d)+'　'+Affinity.hint(d)+(d.attackElement?'<br>'+Affinity.offense(d):'');
    const supply=what==='house'?'<br>当前供给 '+g.p.cap+' / '+g.sim.popLimit+'　'+(g.p.cap===g.sim.popLimit?'已达本局上限':'完工可增加 '+Math.min(d.supply,g.sim.popLimit-g.p.cap)+' 人口'):'';
    return cmd(type,d.name,key,null,d.desc+supply+profile+'<br>'+stats(d)+'<br><b>'+cost(d)+'</b>',{what,lock})
  }
  if(e.building){
    const a=[];
    if(e.type==='base'&&g.p.tier<3){
      const project=DATA.upgrades[g.p.tier-1];
      a.push(cmd('upgrade','升至'+(g.p.tier+1)+'级','U','book','<b>'+project.name+'</b>　'+cost(project)+'<br>'+project.desc+'<br>与工人训练共用队列。人口独立计算。',{lock:g.sim.upgradeError(e)}));
    }
    if(g.sim.war&&e.type==='base'){
      const cd=Math.max(0,Math.ceil(g.sim.war.ready[g.team]-g.sim.time));
      a.push(cmd('fortify','固守','D','hold','主城受到的伤害降低 60%，7 格内友军每秒恢复 6 生命。持续 20 秒，冷却 150 秒。',{cd,lock:cd?'固守冷却中':''}));
    }
    if(e.progress===1&&def.trains.length){
      def.trains.forEach((t,i)=>a.push(job('train',t,'QWE'[i])));
      const path=races[g.race].paths[e.type],rank=g.p.tech[e.type];
      if(path&&rank<2){
        const tech={...path.levels[rank],time:g.sim.researchTime(e.team,e.type)};
        const extra=rank?'二阶专精只能选择一条路线':(tech.time<path.levels[rank].time?'兼修 · 耗时减半　':'')+'三级主城可训'+g.defs[def.trains[1]].name;
        a.push(cmd('research',tech.name,'D',rank?'advanced':'book','<b>'+path.name+' · '+(rank?'专精':'初阶')+'</b><br>'+tech.desc+'<br>'+extra+'<br>'+cost(tech),{lock:g.sim.researchError(e)}))
      }
      a.push(cmd('rally','集结点','R','rally','训练完成后自动前往指定地点。也可右击地面设置。'))
    }
    const owner=list.find(b=>b.progress<1||b.queue.length);
    if(owner){
      const site=owner.progress<1,last=owner.queue.at(-1);
      const title=site?'取消建造':'取消队尾';
      const desc=site?'中止建造，返还 75% 费用。':'取消「'+g.sim._job(owner,last).name+'」，全额退款。点击下方队列图标可单独取消任意任务。';
      a.push(cmd('cancel',title,'X','close',g.defs[owner.type].name+' · '+desc,{owner:owner.id,jobId:site?0:last.id}));
    }
    return a;
  }
  const a=[cmd('attackMove','进攻','A','swords','点击目标地点，沿途主动攻击敌人。驻守受击后，出现「可反击」时下令可短时加速。'),cmd('move','移动','M','move','移动至目标，途中不主动交战。'),cmd('hold','驻守','H','hold','留在原地，攻击射程内敌军。战兵按 H 原地驻守满 2 秒，且驻守期间最近 4 秒内受过伤，头顶会出现「可反击」。此时按 A 向前进攻或直接指定攻击目标，下次普攻提前最多 0.6 秒，移速和攻速提高 25%，持续 3 秒。每人冷却 18 秒。移速与妖族残血加速取高，攻速与同类激励取高。移动、停止或继续驻守不会触发。'),cmd('stop','停止','S','stop','放弃当前指令，恢复待命。')];
  const mixed=new Set(list.map(v=>v.type)).size>1;
  for(const key of ['skill','advanced']){
    const adv=key==='advanced',sk=def[key],cd=adv?'advancedCd':'cd',casters=list.filter(i=>!adv||i.hero);
    const ready=casters.filter(u=>!(u.silenceTime>0));
    const n=ready.length?Math.ceil(Math.min(...ready.map(u=>u[cd]))):0;
    const count=list.filter(u=>u[adv?'autoE':'autoQ']).length;
    const state=count===list.length?'自动':count?'部分':'手动';
    a.push(cmd(key,mixed?(adv?'全队绝技':'全队战技'):sk.name,adv?'E':'Q',key,(mixed?(adv?'所有已晋升的英雄各自释放专属绝技。':'所选单位分别施放自己的战技。')+'<br>右键指定敌人可引导直射、爆破和连锁。':sk.desc+(sk.parts?.elemental?'<br>'+Affinity.offense(g.defs[e.type]):'')+'<br>冷却 '+Number(g.sim.skillCooldown(e,key).toFixed(2))+' 秒'),{lock:!casters.length?'4 级起按 I 手动晋升后解锁':!ready.length?'禁法中，暂时无法施放':n?'冷却中 · '+n+' 秒':'',cd:n}));
    const job=a[a.length-1];
    job.auto=state;
    job.desc+='<br><b>右键或 '+(adv?'F':'D')+' 切换自动施放</b>　已开 '+count+'/'+list.length+
      (adv?'，手动晋升后生效':'')+'。<br>'+(mixed?'各兵种独立判断时机，仍可手动释放。':sk.timing||autoNote[sk.kind]);
  }
  if(g.sim.war&&list.some(i=>i.type!=='worker')){
    a.push(cmd('fallback','撤伤兵','R','rally','仅让所选半血及以下战兵撤往最近的己方灵泉或主城，其他单位继续作战。',{lock:list.some(i=>i.type!=='worker'&&i.hp*2<=i.maxHp)?'':'当前没有半血及以下战兵'}));
  }
  if(list.some(u=>!u.hero&&u.level>=4))a.push(cmd('promote','晋升','I','advanced','在场 '+g.p.heroes+' / '+g.p.tier+'，可用 '+g.sim.openHeroSlots(g.team)+' 席。阵亡席位冷却 30 秒。每个兵种每局限一次。'));
  if(list.some(i=>i.type==='worker'))buildings.forEach((t,i)=>a.push(job('build',t,'BZVCTGJNY'[i])));
  return a
}
function emptyInfo(){
  if(g.mission)return '<div class="brief"><h3>'+g.mission.chapter.title+'</h3><p>'+g.mission.plan.objective+'</p><p>F2 选全军，A 攻击前进。</p></div>';
  if(g.sim.war)return '<div class="brief"><h3>逐鹿山河</h3><p>地面战兵进入据点，控制两处积累威望。</p><p>按 Tab 查看目标，右键下令。</p></div>';
  return '<div class="brief"><h3>摧毁敌方主城</h3><p>框选部队，右键移动或攻击。</p><p>按 F2 选中全军，空格返回主城。</p></div>';
}
function hud(){
  const list=selected(),e=list[0],p=g.p;g.ids=list.map(u=>u.id);
  if(!list.length&&g.action)setAction();
  set($('wallet'),[...p.res,p.pop+'/'+p.cap].map((v,i)=>'<span title="'+['金矿','灵木',races[g.race].resource+' · '+races[g.race].bonus,'已用人口（含训练队列） / 当前供给　·　本局上限 '+g.sim.popLimit][i]+'">'+icon(i)+'<em>'+['金矿','灵木',races[g.race].resource,'人口'][i]+'</em><b class="'+(i===3&&p.pop>=p.cap?'warn':'')+'">'+(typeof v==='string'?v:Math.floor(v))+'</b></span>').join(''));
  $('clock').querySelector('time').textContent=stamp(g.sim.time);
  Inspection.render(g,list,emptyInfo);
  const arr=g.items=items(e,list);
  $('orders').classList.toggle('double',arr.length>6);
  $('orders').classList.toggle('expanded',arr.length>12);
  WarUI.refresh(g);Council.strip(g);g.council?.refresh();g.refreshAppointments?.();
  set($('orders'),arr.length?arr.map((i,j)=>'<button class="job '+(i.lock?'locked ':'')+i.type+'" data-idx="'+j+'"><span>'+(i.what?pic(g.race,i.what,0,g.team):icon(i.icon))+'</span><label>'+i.name+'</label><kbd>'+i.key+'</kbd>'+(i.auto?'<em class="mode'+(i.auto==='自动'?' autoOn':'')+'">'+i.auto+'</em>':'')+(i.cd?'<strong>'+i.cd+'</strong>':'')+'</button>').join(''):'<p class="quiet">'+(e?'暂无可用指令':'选择单位或建筑以查看指令')+'</p>');
  renderPics($('orders'));
  if(g.tip!==undefined)tip(g.tip);
  const a=own();
  set($('shortcuts'),[['base','主城'+['','Ⅰ','Ⅱ','Ⅲ'][g.p.tier],'空格'],['worker','工人','F1'],['army','全军','F2'],['hero','英雄','F3']].map(([k,name,key])=>'<button data-k="'+k+'">'+name+(k==='base'?'':' '+a.filter(u=>k==='hero'?u.hero:k==='worker'?u.type==='worker':!u.building&&u.type!=='worker').length)+'<kbd>'+key+'</kbd></button>').join(''));
  if(g.mission)Chronicles.refresh(g);
  if(g.cfg.mentor)Mentor.refresh(g);
}
function tip(j){
  const i=g.items[j],el=$('tip');
  if(!i||!g.active()){el.hidden=true;return}
  set(el,'<h3>'+(i.what?i.type==='build'?'建造 · ':'训练 · ':'')+i.name+'<small>　'+i.key+'</small></h3><p>'+i.desc+'</p>'+(i.lock?'<span class="warn">'+i.lock+'</span>':''));
  el.hidden=false;
}
function tick(commands){
  if(!g||g.ended)return;
  if(commands)for(const {team,cmd} of commands){
    const err=g.sim.command(team,cmd);
    if(team===g.team){if(err)notify(err,true);else accepted(cmd)}
  }
  if(g.sim.winner===null){g.bot?.step();g.sim.step();g.mission?.step()}
  if(!g.mission)Council.scout(g,notify);
  // The camera can change the mix but never simulation or fog of war.
  g.heat*=.975;
  let speaker,utterance;
  for(const fx of g.sim.effects){
    if(fx.age>.051||g.heard.has(fx))continue;
    g.heard.add(fx);
    const local=fx.team===g.team,skill=fx.type==='skill'||fx.type==='advanced';
    const manual=local&&skill&&fx.auto===false&&!fx.shattered;
    if(!manual&&!g.sim.effectVisible(g.team,fx))continue;
    const p=g.scene.screen(fx),s=g.scene;
    const inView=p.x>=0&&p.x<s.w&&p.y>=s.top&&p.y<s.h-s.bottom;
    if(local||inView){
      const heat=fx.type==='strike'?(fx.secondary?.12:.68):fx.type==='advanced'?3:skill?1:fx.type==='death'?1.15:0;
      g.heat=Math.min(32,g.heat+heat);
    }
    if(!inView&&!manual)continue;
    if(manual&&(!speaker||utterance==='death'||fx.type==='advanced'&&utterance!=='e')){
      speaker={team:fx.team,unit:fx.unit,id:fx.source,hero:fx.hero};
      utterance=fx.type==='advanced'?'e':'q';
    }
    if(local&&fx.type==='death'&&!fx.hero&&!speaker&&g.ids.includes(fx.source)){
      speaker={team:fx.team,unit:fx.unit,id:fx.source};utterance='death';
    }
    const dx=(p.x-s.ox)/Math.max(1,s.ox),dy=(p.y-s.oy)/Math.max(1,s.oy-s.top);
    const pan=Math.max(-.8,Math.min(.8,dx*.78));
    const gain=inView?(1-.3*Math.min(1,Math.hypot(dx,dy)))*Math.min(1,.7+.3*s.z):.81;
    Sound.event(fx,{local,manual,pan,gain,delay:fx.type==='hit'?.061:0});
  }
  if(speaker)response(speaker,utterance);
  for(const e of g.sim.events)if(!g.heard.has(e)){
    g.heard.add(e);
    if(e.team!==g.team)continue;
    notify(e.text,false,e);
    Sound.alert(e,g.team,g.race);
    if(e.cue==='baseAttack')g.dangerUntil=g.sim.time+11;
    if(e.cue==='train')response(e,'ready');
    if(e.cue==='promote')response(e,'promote');
    if(e.cue==='fallback')response(e,'retreat');
  }
  const war=g.sim.war,base=g.sim.get(g.p.base);
  const critical=g.dangerUntil>g.sim.time&&base&&base.hp<base.maxHp*.55||
    !!war&&Math.max(...war.score)>=war.limit-60;
  Sound.field(g.sim.time,g.heat,critical);
  if(g.sim.winner!==null)finish()
}
function finish(reason){
  if(g.ended)return;
  UI.BattleDisplay.end();
  g.ended=true;g.council=null;g.refreshAppointments=null;
  resetInput();
  const match=g,story=g.mission?Chronicles.finish(g,leave):null;
  const mentor=g.cfg.mentor?Mentor.report(g):'';
  BattleReview.show(match,{
    reason,story,mentor,
    leave:()=>{leave();if(mentor)Chronicles.show('hub',match.race)},
    restart:()=>start(match.cfg,0)
  });
}
function leave(){UI.BattleDisplay.end();UI.BattleDisplay.restore();BattleReview.clear();hide();closeLan();Mentor.clear();Chronicles.clear();g=null;show('home');Sound.scene('menu',S.race)}
function resetInput(){
  Inspection.close();
  if(!g)return;
  const s=g.scene;
  s.keys.clear();s.alt=s.mapDrag=s.over=false;s.drag=s.edgePointer=null;
}
function resume(){g.refreshAppointments=null;hide();g.paused=false;g.scene.keys.clear();g.last=performance.now()}
function pause(){
  if(!g||g.ended)return;
  g.paused=!g.net;resetInput();
  modal(g.net?'联机对战中':'战局暂停','<p class="center">'+esc(g.sim.map.name)+'　'+races[g.race].name+' 对阵 '+races[g.cfg.races[1-g.team]].name+'<br>每方人口上限 '+g.sim.popLimit+(g.net?'<br>联机期间战斗仍在继续':'')+'</p><div class="pausemenu"><button class="primary" id="resume">继续对战</button>'+(!document.fullscreenElement&&document.documentElement?.requestFullscreen?'<button class="minor" id="resumeFull">全屏继续</button>':'')+'<small class="center">F8 锁定或释放鼠标 · Esc 退出锁定</small><button class="minor" id="how">操作指引</button><button class="minor" id="dex">四族图鉴</button>'+(!g.net?'<button class="minor" id="replay">重新开局</button>':'')+'<button id="quit" class="minor warn">'+(g.mission?'返回列传':'认输')+'</button></div>',resume);
  if($('resumeFull'))listen('resumeFull',()=>{resume();UI.BattleDisplay.fullscreen()});
  listen('resume',resume);listen('how',()=>guide(pause));listen('dex',()=>book(pause));
  listen('quit',()=>{if(g.mission){const {r,i}=g.mission;leave();Chronicles.show('volume',r,i);return}resume();send('surrender');if(!g.net)finish()});
  if(!g.net)listen('replay',()=>start(g.cfg,0))
}
function frame(t,match){
  if(!g||match!==g)return;
  if(g.audioPaused!==g.paused){g.audioPaused=g.paused;Sound.pause(g.paused)}
  const dt=Math.min(.25,Math.max(0,(t-g.last)/1000));g.last=t;
  if(!g.paused&&!g.ended){
    if(!g.net){g.acc+=dt*g.rate;while(g.acc>=.05&&!g.ended){tick();g.acc-=.05}}
    g.scene.draw(dt);
    if(!g.ended)Sound.ambience(g);
    if(t-g.lastHud>120){hud();g.lastHud=t}
  }
  if(!g.ended)requestAnimationFrame(time=>frame(time,match))
}
function start(cfg,team,net=null){
  Inspection.reset();BattleReview.clear();hide();show('arena');Sound.scene('battle',cfg.races[team],true);
  const sim=new Sim(cfg),race=cfg.races[team];
  g={cfg,team,sim,p:sim.players[team],race,defs:races[race].defs,net,bot:net||cfg.story?null:new Bot(sim,1,cfg.difficulty,cfg.personality),ids:[],sightings:{},heard:new WeakSet(),groups:{},rate:1,acc:0,lastHud:0,
    reports:[],reportIndex:0,heat:0,dangerUntil:0,
    active:()=>!!g&&!g.ended&&$('shade').hidden};
  $('arena').dataset.soundRace=race;
  Chronicles.clear();Mentor.clear();
  if(!net&&cfg.story)g.mission=new StoryMission(sim,cfg.story);
  $('alerts').innerHTML='';$('tip').hidden=true;
  $('identity').className='bar-part race'+race;
  $('identity').title=races[race].title+' · '+races[race].rule;
  $('identity').innerHTML=crest(race)+'<div>'+esc(cfg.map.name)+'<small>'+races[race].name+'　·　'+(g.mission?g.mission.chapter.title:net?'联机对战':UI.ranks[cfg.difficulty]+' · '+UI.minds[g.bot.personality][0])+'</small></div>';
  $('rate').hidden=!!net;$('rate').textContent='1×';
  g.scene=new Scene(g);
  if(cfg.mentor)Mentor.start(g,{choose,quick});
  if(g.mission){
    Chronicles.start(g,{choose,target,notify,resetInput,resume,appointments,talents});
    choose(g.mission.party,true,true);
    g.scene.draw(0);
  }else choose([own().find(e=>e.type==='barracks')||sim.get(g.p.base)],false,true);
  if(!g.mission&&sim.war&&sim.war.sites.length>=2){
    notify('两处据点积威望　·　540 点或破城取胜');
    notify('地面战兵占点　·　Tab 全图下令');
  }else if(!g.mission)notify('摧毁'+races[cfg.races[1-team]].name+'主城　·　小地图上的'+(team?'青':'红')+'色菱形');
  if(!sim.war&&sim.map.w>46)notify('Tab 查看战场全图　·　工人按 Y 建'+g.defs.depot.name+'，可就近交货');
  g.ledger=new BattleLedger(sim);
  UI.BattleDisplay.enter(g);
  g.last=performance.now();const match=g;requestAnimationFrame(t=>frame(t,match))
}
function chart(){
  if(!g?.active())return;
  const marching=g.action?.type==='attackMove';
  resetInput();setAction();g.paused=!g.net;
  WorldChart.battle(g,resume,selected, target,marching);
}
listen('atlasToggle',chart);
listen('learnTalent',talents);
listen('warClock',manual);
$('warBar').onclick=e=>{
  const b=e.target.closest('[data-site]');
  if(b&&g?.active()){setAction();g.scene.center(g.sim.war.sites[+b.dataset.site])}
};
$('warBar').oncontextmenu=e=>{
  e.preventDefault();
  const b=e.target.closest('[data-site]');
  if(!b||!g?.active())return;
  const {x,y}=g.sim.war.sites[+b.dataset.site];
  const u=selected()[0];
  if(!u||u.team!==g.team)return notify('先选中要派出的军队');
  setAction();
  target({x,y},null,e.shiftKey,u.building?undefined:'attackMove');
};
listen('strategy',strategy);
listen('matchups',matchups);
listen('pause',pause);listen('tips',()=>{g.paused=!g.net;resetInput();guide(resume)});
listen('rate',()=>{g.rate=({1:1.5,1.5:2,2:.5,.5:1})[g.rate];$('rate').textContent=g.rate+'×'});
$('shortcuts').onclick=e=>{const b=e.target.closest('[data-k]');if(b)quick(b.dataset.k,e.detail>1)};
function cancelJob(owner,jobId){
  if(!g?.active()||!selected().some(b=>b.id===owner&&b.team===g.team&&b.building))return;
  setAction();Inspection.close();
  send('cancel',{ids:[owner],jobId});
  hud();
}
$('productionRows').onclick=event=>{
  if(!g?.active())return;
  const b=g.sim.get(Number(event.target.closest('[data-owner]')?.dataset.owner));
  if(b?.team===g.team&&b.hp>0&&b.building)choose([b],true);
};
$('info').onclick=event=>{
  if(!g?.active())return;
  const button=event.target.closest('button');
  if(!button)return;
  const list=selected(),first=list[0];
  if(!first)return;
  if(button.hasAttribute('data-overview'))return Inspection.toggle(g);
  if(button.hasAttribute('data-read')){
    if(list.length!==1||first.team<0)return;
    resetInput();setAction();g.paused=!g.net;
    return Codex.open(resume,first.race,false,g.p,first);
  }
  if(button.hasAttribute('data-wounded'))return choose(list.filter(u=>u.hp*2<=u.maxHp));
  if(button.dataset.job!==undefined&&list.length===1)return cancelJob(first.id,Number(button.dataset.job));
  const u=g.sim.get(Number(button.dataset.unit));
  if(!u||u.hp<=0||(!list.includes(u)&&!(first.team===g.team&&first.order?.type==='build'&&first.order.target===u.id)))return;
  if(list.length>1&&event.shiftKey)return choose(list.filter(v=>v!==u));
  if(list.length>1&&(event.ctrlKey||event.metaKey))return choose(list.filter(v=>v.type===u.type));
  choose([u],true);
};
$('orders').onclick=e=>{const b=e.target.closest('[data-idx]');if(b)trigger(g.items[+b.dataset.idx])};
$('orders').oncontextmenu=e=>{
  e.preventDefault();
  const b=e.target.closest('[data-idx]'),item=b&&g.items[+b.dataset.idx];
  if(item?.auto)toggleAuto(item.type);
};
$('orders').onpointermove=e=>{const b=e.target.closest('[data-idx]');g.tip=b?+b.dataset.idx:undefined;tip(g.tip)};
$('orders').onpointerleave=()=>{if(g)g.tip=undefined;$('tip').hidden=true};
const arena=$('arena'),cv=$('game'),mm=$('minimap');
arena.oncontextmenu=e=>e.preventDefault();
// Pointer moves bubble from the HUD too. Only the canvas drives selection,
// unit hover and building placement, so controls keep their normal input.
arena.onpointermove=e=>{
  if(!g)return;
  g.scene.edgePointer=g.active()&&!e.buttons&&e.pointerType!=='touch'&&
    !e.target.closest('button, #minimap')?point(e):null;
};
arena.onpointerdown=arena.onpointerleave=arena.onpointercancel=()=>{
  if(g)g.scene.edgePointer=null;
};
cv.onpointerdown=e=>{
  if(!g?.active())return;
  e.preventDefault();const s=g.scene,p=point(e);s.mouse=p;s.over=true;if(!UI.BattleDisplay.locked())cv.setPointerCapture(e.pointerId);
  if(e.button===0&&!g.action&&s.focusBeacon(p))return;
  if(e.button===2){if(g.action)setAction();else target(s.world(p),s.at(p),e.shiftKey);return}
  if(e.button===1){s.drag={...p,pan:true,cx:s.cx,cy:s.cy};return}
  if(g.action){target(s.world(p),s.at(p),e.shiftKey);return}
  s.drag=p
};
cv.onpointermove=e=>{
  if(!g)return;const s=g.scene,p=point(e);s.mouse=p;s.over=true;
  if(s.drag?.pan){s.cx=s.drag.cx-(p.x-s.drag.x)/s.z;s.cy=s.drag.cy-(p.y-s.drag.y)/s.z}
};
cv.onpointerleave=()=>{if(g)g.scene.over=false};
cv.onpointercancel=()=>{if(g)g.scene.drag=null};
cv.onpointerup=e=>{
  if(!g?.active())return;
  const s=g.scene,a=s.drag,b=point(e);s.drag=null;
  if(!a||a.pan||e.button!==0)return;
  let list=[],box=Math.hypot(a.x-b.x,a.y-b.y)>6;
  if(box){
    list=s.visible.filter(v=>{
      if(v.team!==g.team||v.building)return false;
      const p=s.screen(v);p.y-=(v.air?47:20)*s.z;
      return (p.x-a.x)*(p.x-b.x)<=0&&(p.y-a.y)*(p.y-b.y)<=0
    });
    if(list.some(v=>v.type!=='worker')&&!e.shiftKey)list=list.filter(v=>v.type!=='worker')
  }else{
    const v=s.at(b);
    if(v){
      if(v.team===g.team&&g.lastHit===v.id&&performance.now()-g.clickAt<330)
        list=s.visible.filter(u=>u.type===v.type&&u.team===v.team);
      else list=[v];
      g.lastHit=v.id;g.clickAt=performance.now()
    }
  }
  if(e.shiftKey&&list[0]?.team===g.team&&selected()[0]?.team===g.team&&list[0].building===selected()[0].building)
    list=box?[...selected(),...list]:[...selected().filter(v=>v.id!==list[0].id),...list.filter(v=>!g.ids.includes(v.id))];
  choose(list)
};
cv.onwheel=e=>{e.preventDefault();if(g?.active())g.scene.zoom(e.deltaY<0?1.115:1/1.115,point(e))};
mm.onpointerdown=e=>{
  e.preventDefault();const s=g.scene,p=s.miniPoint(e);
  if(e.button===2||g.action){if(e.button===2&&g.action)setAction();else target(p,null,e.shiftKey);return}
  if(!UI.BattleDisplay.locked())mm.setPointerCapture(e.pointerId);s.center(p);s.mapDrag=true
};
mm.onpointermove=e=>{if(g?.scene.mapDrag)g.scene.center(g.scene.miniPoint(e))};
mm.onpointerup=mm.onpointercancel=()=>{if(g)g.scene.mapDrag=false};
function key(e){
  if(!g?.active())return;
  const k=e.key.length===1?e.key.toUpperCase():e.key;
  if(['F1','F2','F3','F4','F6',' ','Tab','Alt'].includes(k)||k.startsWith('Arrow')||/^\d$/.test(k))e.preventDefault();
  if(k.startsWith('Arrow'))g.scene.keys.add(k);
  if(k==='Alt')g.scene.alt=true;
  if(e.repeat)return;
  if(k==='F8'){e.preventDefault();UI.BattleDisplay.toggle();return}
  if(k==='Escape'){if(!$('productionList').hidden)Inspection.close();else if(g.action)setAction();else pause();return}
  if(k==='F4'){strategy();return}
  if(k==='F6'){
    if(!g.reports.length)return notify('暂无带地点的战报');
    focusReport(g.reports[g.reportIndex++%g.reports.length]);return;
  }
  if(!e.ctrlKey&&!e.altKey&&!e.metaKey){
    if(k==='I'){appointments();return}
    if(k==='K'){matchups();return}
    if((k==='D'||k==='F')&&g.items.some(i=>i.auto)){toggleAuto(k==='D'?'skill':'advanced');return}
  }
  if(k==='L'&&g.sim.war&&!e.ctrlKey&&!e.metaKey&&!e.altKey){talents();return}
  if(k==='Tab'){chart();return}
  if(k==='P'&&!g.net){pause();return}
  if(['F1','F2','F3',' '].includes(k)){quick(({F1:'worker',F2:'army',F3:'hero',' ':'base'})[k],false);return}
  if(/^\d$/.test(k)){
    if(e.ctrlKey){g.groups[k]=selected().filter(v=>v.team===g.team).map(v=>v.id);notify('编队 '+k+' · '+g.groups[k].length+' 个单位')}
    else if(g.groups[k]){choose(g.groups[k].map(id=>g.sim.get(id)),g.lastKey===k&&performance.now()-g.keyAt<420);g.lastKey=k;g.keyAt=performance.now()}
    return
  }
  if(!e.ctrlKey&&!e.altKey&&!e.metaKey)trigger(g.items.find(i=>i.key===k))
}
addEventListener('keyup',e=>{if(g){g.scene.keys.delete(e.key);if(e.key==='Alt')g.scene.alt=false}});
addEventListener('blur',resetInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&g?.active()&&!g.net)pause()});
globalThis.Battle={start,key,networkStep:tick,disconnect(msg){if(g&&!g.ended)finish(msg)}};
})();
