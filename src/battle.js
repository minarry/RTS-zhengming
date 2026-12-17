(() => {
'use strict';
const {$,set,esc,S,show,modal,hide,guide,book,closeLan,listen,pic,renderPics,cost,stats}=UI;
const races=DATA.races, buildings=['house','barracks','temple','roost','tower','relic','forge','shrine','depot','station'];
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
  if(key==='stop'){
    const troops=units.filter(u=>u.type!=='worker');
    if(!troops.length)return;
    const on=troops.some(u=>!u.autoAid);
    if(send('autocast',{what:on?'aidOn':'aidOff',ids:troops.map(u=>u.id)})){
      notify('待命应变 · '+(on?'开':'关')+'　'+troops.length+' 人');
      hud();
    }
    return;
  }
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
    '<div class="appointments readingPane"><p>4 级起可晋升，生命上限增加基础值的 20% 并回满，常驻减伤 '+Affinity.heroReduction+'%，普攻攻速提高 10%，解锁 E 绝技和号令。'+(sim.war?'晋升后按 L 选天赋。':'')+'</p>'+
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
    set($('candidates'),candidates.map(u=>{
      const d=g.defs[u.type],field=d.advanced.tactic;
      const role=field?field.name+' · '+field.tip:d.advanced.lamp?'归灯 · 护矿或接应伤兵':d.advanced.flood?'分潮 · 横切援军或近身留人':d.advanced.rivet?'架弩 · 修楼后地兵引射':d.advanced.watchfire?'回灯 · 追击或回身护送':d.advanced.zenith?'孤星 · 逼退侧翼或诱敌接应':d.advanced.recoil?'返震 · 护矿反击或撤工':d.advanced.wingcut?'衔焰 · 点兵截援或焚城':d.advanced.paper?'买路 · 保矿或掩退':d.advanced.lotus?'还愿 · 护己或救兵':d.advanced.lava?'截流 · 封路或护阵':d.advanced.ram?'冲关 · 突进或回防':d.advanced.edict?'勾名 · 集火或收残':d.advanced.blade?'分锋 · 拆城或拦援':d.advanced.eclipse?'传啸 · 追兵禁法':d.advanced.sidereal?'换阵 · 走位接援':d.advanced.finale?'留骨 · 撤出引爆':d.advanced.bulwark?'担山 · 断后接箭':d.advanced.swoop?'熏目 · 侧飞护空':d.advanced.breach?'断援 · 封垒':d.advanced.pursuit?'留影 · 追击断后':d.advanced.wake?'借歌 · 换线救援':d.advanced.thunder?'分群 · 震开护卫':d.advanced.skyway?'横云 · 侧击压制':d.advanced.convoy?'接驾 · 接援转进':d.advanced.plume?'寄剑 · 退守追击':d.advanced.lure?'离间 · 借毒火反打':d.advanced.bar?'合闸 · 双人封路':d.advanced.forget?'还时 · 战技再用':d.advanced.bolt?'引雷 · 前排接应':d.advanced.coil?'牵猎 · 向队友拖敌':d.advanced.volley?'领射 · 空军远击':d.advanced.transfer?'转魂 · 救普通兵':d.advanced.turn?'回猎 · 换目标断后':d.advanced.moon?'回月 · 横移扫两排':d.advanced.passage?'借道 · 穿阵撤出':d.advanced.ride?'回马 · 接应再踏雪':d.advanced.thorn?'迸棘 · 普攻接力':d.advanced.suture?'留针 · 封脉或复诊':d.advanced.feast?'分宴 · 收残接食':d.advanced.rainbow?'问剑 · 破护挡刀':d.advanced.name;
      return '<button data-appoint="'+u.id+'" class="'+(u===chosen?'chosen':'')+'">'+pic(g.race,u.type,0,g.team,true)+
        '<span>'+d.name+' · '+u.level+' 级<br>'+(p.promoted.includes(u.type)?'本局已晋升':'生命 '+Math.ceil(u.hp)+' / '+u.maxHp)+
        '<br><small class="gilt">'+role+'</small></span></button>';
    }).join(''));
    renderPics($('candidates'));
    const lock=chosen?sim.promoteError(chosen):'当前没有达到 4 级的候选者。击杀、助战和围猎可以积累经验。'+(g.race===2?'莲灯灵靠交货和含苞救援积累经验。':g.race===0?'墨工完工、补阙和手修也能升级。':'');
    const d=chosen&&g.defs[chosen.type],e=d?.advanced;
    const mechanic=e?.lamp||e?.flood||e?.rivet||e?.watchfire||e?.zenith||e?.recoil||e?.wingcut||e?.paper||e?.lotus||e?.lava||e?.ram||e?.edict||e?.blade||e?.eclipse||e?.sidereal||e?.finale||e?.bulwark||e?.swoop||e?.breach||e?.pursuit||e?.wake||e?.thunder||e?.skyway||e?.convoy||e?.plume||e?.lure||e?.bar||e?.forget||e?.bolt||e?.coil||e?.tactic||e?.transfer||e?.volley||e?.turn||e?.moon||e?.passage||e?.ride||e?.thorn||e?.rainbow||e?.feast||e?.suture;
    const play=mechanic?'<p class="gilt">'+mechanic.name+'　'+(e.plume?'让普通御剑客挡在最前接剑，剑灵退回天女身旁。不要让天女顶在前排':mechanic.advice)+'。'+
      (e.lamp?lampHint(chosen,e):e.flood?floodHint(chosen,e):e.rivet?rivetHint(chosen,e):e.watchfire?watchHint(chosen,e):e.zenith?zenithHint(chosen,e):e.recoil?recoilHint(chosen,e):e.wingcut?wingHint(chosen,e):e.paper?paperHint(chosen,e):e.lotus?lotusHint(chosen,e):e.lava?lavaHint(chosen,e):e.ram?ramHint(chosen,e):e.edict?edictHint(chosen,e):e.blade?bladeHint(chosen,e):e.eclipse?eclipseHint(chosen,e):e.sidereal?siderealHint(chosen,e):e.finale?finaleHint(chosen,e):e.bulwark?bulwarkHint(chosen,e):e.swoop?swoopHint(chosen,e):e.breach?breachHint(chosen,e):e.pursuit?pursuitHint(chosen,e):e.wake?wakeHint(chosen,e):e.thunder?thunderHint(chosen,e):e.skyway?skyHint(chosen,e):e.convoy?convoyHint(chosen,e):e.plume?plumeHint(chosen,e):e.lure?lureHint(chosen,e):e.bar?barHint(chosen,e):e.forget?forgetHint(chosen,e):e.bolt?boltHint(chosen,e):e.coil?coilHint(chosen,e):e.feast?feastHint(chosen,e):sutureHint(chosen,e))+'</p>':'';
    const carrier=chosen&&sim.wakes.find(f=>f.ally===chosen.id);
    const warning=carrier?'<p class="warn">♪ 正在接歌　现在晋升会中断借歌。还有 '+Math.max(0,carrier.until-sim.time).toFixed(1)+' 秒，可先让天舟按 Q 接唱。</p>':'';
    set($('appointmentInfo'),warning+(e?'<h3>'+d.heroTitle+' · '+e.name+'　'+races[g.race].paths[e.branch].name+' '+['未研','初阶','专精'][p.tech[e.branch]]+'</h3>'+play+'<p>'+e.desc+'</p>':'')+(lock?'<p class="warn">'+lock+'</p>':''));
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
function transferHint(e,sk){
  if(!sk.transfer||!e.hero)return '';
  let ready=0,wounded=0,delay=Infinity;
  for(const t of g.sim.entities){
    if(t.hp<=0||t.team<0||t.building||t.type==='worker')continue;
    const distance=Math.hypot(e.x-t.x,e.y-t.y);
    if(t.team===e.team){
      if(!t.hero&&t.hp<t.maxHp&&distance<=sk.transfer.radius)wounded++;
    }else if(distance<=sk.radius&&g.sim.visible(e.team,t.x,t.y)&&!Affinity.immune(sk.parts,Affinity.unit(t))){
      if(e.soulTime>0||t.threadTime>0&&!t.threadDelay&&t.slowTime>0)ready++;
      else if(t.threadTime>0&&t.slowTime>0)delay=Math.min(delay,t.threadDelay);
    }
  }
  const next=!ready&&isFinite(delay)?' · 还需 '+(Math.ceil(delay*10)/10)+' 秒':'';
  return '<br><b>当前可转魂 '+ready+' 敌 · 普通伤兵 '+wounded+next+'</b>';
}
function flightHint(e,sk,target){
  if(!sk.volley||!e.hero)return '';
  const sim=g.sim,f=sim.flights[e.team];
  if(f&&f.source===e.id&&sim.time<f.until)
    return '<br><b>领射已用 '+f.spent.length+'/'+f.limit+' · 剩 '+(f.until-sim.time).toFixed(1)+' 秒</b>';
  if(!target||target.hp<=0||target.building||target.type==='worker'||!sim.visible(e.team,target.x,target.y)||
     Math.hypot(target.x-e.x,target.y-e.y)>sk.radius)
    return '<br><b>右键指认敌兵，预估可跟射的普通空军数。</b>';
  const n=sim._wingSupport(e,target,sk.volley);
  return '<br><b>首目标 · 超距待命 '+n+'/'+sk.volley.limit+' 架</b>　按当前站位估计';
}
function turnHint(e,sk){
  if(!sk.turn||!e.turn||!e.hero)return '';
  const sim=g.sim;
  const count=sim.entities.filter(t=>sim._canHit(e,t)&&sim.visible(e.team,t.x,t.y)&&
    Math.hypot(e.x-t.x,e.y-t.y)<=sim.attackRange(e)+t.radius&&
    sim._turnAllies(e,t,e.turn.primary,e.turn).length).length;
  return '<br><b>回猎剩 '+(e.turn.until-sim.time).toFixed(1)+' 秒 · 近身可断后 '+count+' 敌</b>';
}
function braceHint(e,sk){
  if(!sk.brace||e.cd&&!e.brace)return '';
  const t=g.sim.get(e.order.type==='attack'?e.order.target:e.focus);
  const a=g.sim.braceSupport(e,t,sk.brace);
  return '<br><b>'+(e.brace?'推拒待发':'推拒准备')+'</b>　'+(a?g.defs[a.type].name+'在身后':'背靠普通弩手或医官，迎击近战');
}
function barHint(e,sk){
  if(!sk.bar||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.bars.find(b=>!b.done&&b.source===e.id);
  if(!f&&e.advancedCd)return '';
  const a=f?sim.get(f.ally):sim.barPartner(e,sk);
  if(!a)return '<br><b>独守</b>　让普通地面战兵站到 2 至 5.5 格处';
  return '<br><b>'+(f?'合闸中':'预计合闸')+' · '+g.defs[a.type].name+'</b>　'+
    (f?'还可截停 '+(f.cap-f.spent.length)+' 人，剩 '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒':'横移拦增援，保持两端相距不超过 6.5 格');
}
function mistHint(e,sk){
  if(!sk.mist||e.cd)return '';
  const m=g.sim.mistPatient(e,sk);
  return m?'<br><b>洗痕 · '+g.defs[m.patient.type].name+'</b>　最高 '+m.peak+'/3 层':'';
}
function rivetHint(e,sk){
  if(!sk.rivet||e.team!==g.team||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=e.rivet;
  if(!f&&e.advancedCd)return '';
  const b=f?sim.get(f.fort):sim.rivetTarget(e,sk,sim.entities,true);
  const head='<br><b>架弩</b>　';
  if(!b)return head+'靠近受损的完工建筑，右键抢修可点名';
  const name=g.defs[b.type].name+' #'+b.id;
  if(f)return head+name+' · 已引 '+f.targets.length+'/2 · 待落 '+f.shots.length+' 发';
  return head+name+(b.progress<1?' · 工地只修不架':b.breachUntil>sim.time?' · 封垒中，只修不架':' · 可修 '+Math.ceil(Math.min(sk.power,b.maxHp-b.hp))+'，地兵在楼边 5 格引弩');
}
function watchHint(e,sk){
  if(!sk.watchfire||e.team!==g.team||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=e.watch;
  if(!f){
    if(e.advancedCd)return '';
    const t=sim.watchTarget(e,sk);
    return '<br><b>回灯</b>　'+(!t||t.building||t.wild||t.type==='worker'?'点名敌方战兵，再按 E。':'点名 '+DATA.races[t.race].defs[t.type].name+' · 留意伤兵位置');
  }
  const a=f.ally?sim.get(f.ally):sim.lampPatient(e);
  const name=a?g.defs[a.type].name+' #'+a.id:'';
  return '<br><b>回灯 · '+(f.until-sim.time).toFixed(1)+' 秒</b>　'+
    (f.mode==='hunt'?'亲手击杀一名敌战兵得灯':f.mode==='carry'?'Q 追击 · M 移动交灯'+(a?'给'+name:'，靠近伤兵'):
      name+' · 还可挡 '+(sk.watchfire.charges-f.extra)+' 次');
}
function reapHint(e,sk){
  if(!sk.reap||e.team!==g.team)return '';
  const t=g.sim.reapTarget(e,sk);
  const next=!t?'':'<br><b>拘魄目标</b>　'+(t.wild?'守兽':DATA.races[t.race].defs[t.type].name)+' · '+
    Math.ceil(t.hp)+' 生命'+(t.hp<t.maxHp*.4?' · 双倍':'');
  return next+(e.watch?.mode==='carry'?'<br><b>出手会耗灯</b>　按 M 靠近伤兵可改为护送。':
    e.lampDebt>g.sim.time?'<br>击杀暂不缩时 · 剩 '+(e.lampDebt-g.sim.time).toFixed(1)+' 秒':'');
}
function lampHint(e,sk){
  if(!sk.lamp||e.team!==g.team||!e.hero&&e.level<4)return '';
  const f=e.guiding,a=f?g.sim.get(f.primary):g.sim.lampTarget(e,sk);
  if(!a)return '<br><b>护矿</b>　没有可接应的伤兵，E 保护近身友军。';
  const name=DATA.races[a.race].defs[a.type].name;
  if(f)return '<br><b>归灯 · '+Math.max(0,f.until-g.sim.time).toFixed(1)+' 秒</b>　移动'+name+'进圈。莲华保持驻守。';
  return '<br><b>归灯 · '+name+'</b>　'+(e.order.type==='hold'?'按 E 后让伤兵进圈，S 后 E 改为群护。':'按 H 驻守再 E 接应。直接 E 群护。');
}
function floodHint(e,sk){
  if(!sk.flood||e.team!==g.team||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.floods.find(a=>!a.done&&a.source===e.id);
  if(f)return '<br><b>分潮 · '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒</b>　横移改变推向。离落点超过 10 格会中断。';
  if(e.advancedCd)return '';
  const t=sim.floodPin(e,sk);
  return t?'<br><b>分潮 · '+DATA.races[t.race].defs[t.type].name+'</b>　水道内 '+sim.floodLine(e,t).length+'/3。停止后按 E 改放近身毒雨。':
    '<br><b>近身毒雨</b>　先让巴蛇或鸣砂蝎出手，再右键点名已减速或中蛇毒的地兵，可改放分潮。';
}
function zenithHint(e,sk){
  if(!sk.zenith||e.team!==g.team||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.zeniths.find(a=>!a.done&&a.source===e.id);
  if(!f&&e.advancedCd)return '';
  const t=f?sim.get(f.primary):sim.zenithTarget(e,sk);
  if(!t||!sim.visible(g.team,t.x,t.y))return '<br><b>孤星</b>　右键点名敌方战兵，再按 E。';
  if(t.building||t.wild||t.type==='worker')return '<br><b>仅直击与范围伤害</b>　改点战兵才能触发孤星。';
  const guard=sim.zenithCover(t,sk.zenith,g.team);
  return '<br><b>孤星 · '+DATA.races[t.race].defs[t.type].name+'</b>　'+(f?'剩 '+(f.until-sim.time).toFixed(1)+' 秒 · ':'')+
    (guard?'有接应，准备弹射':'未见接应，保持视野与距离');
}
function recoilHint(e,sk){
  if(!sk.recoil||e.team!==g.team||!e.hero&&e.level<4||e.advancedCd)return '';
  const plan=g.sim.recoilPlan(e);
  const workers=g.sim.orderTargets(e,sk.branch).troops.filter(t=>t!==e&&t.type==='worker');
  return (plan?'<br><b>返震 · '+plan.targets.length+' 人</b>　消耗'+(plan.w===e?'自身':'工人 #'+plan.w.id)+
    '卷鳞 '+plan.w.guardTime.toFixed(1)+' 秒':'<br><b>近震</b>　点名身边敌兵可保留卷鳞')+
    (workers.length?' · 可撤工 '+workers.length+' 人':'');
}
function wingHint(e,sk){
  if(!sk.wingcut||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.wingcuts.find(a=>!a.done&&a.source===e.id);
  if(!f&&e.advancedCd)return '';
  const pick=f?{t:sim.get(f.primary),tag:true}:sim.wingChoice(e,sk);
  if(!pick?.t||!sim.visible(e.team,pick.t.x,pick.t.y))return '<br><b>衔焰</b>　右键点名地面战兵，随后按 E。';
  const {t,tag}=pick,name=t.wild?'守兽':DATA.races[t.race].defs[t.type].name;
  if(!tag)return '<br><b>'+(t.building?'焚城':'半伤直击')+'</b>　'+name;
  const wing=sim.wingFollowers(e.team,t,sk.wingcut);
  return '<br><b>衔焰 · '+name+'</b>　'+(f?'余 '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒 · ':'')+
    (wing.length?'当前可拦 '+wing.map(v=>DATA.races[v.race].defs[v.type].name).join('、'):'附近没有普通地兵');
}
function paperHint(e,sk){
  if(!sk.paper||!e.hero&&e.level<4)return '';
  const sim=g.sim,b=sim.paperPort(e,sk),f=e.paperGate;
  if(!b)return '<br><b>买路</b>　靠近完工且未停修的寄魂栈，其他建筑只能修复和护持。';
  const t=sim.paperTarget(b),left=f?Math.max(0,f.until-sim.time).toFixed(1):0;
  const tip=f&&sim.time<f.ready?'再等 '+(f.ready-sim.time).toFixed(1)+' 秒':
    !t?'暂无目标 · 交货不扣':!sim.paperIncoming(b)?'等工人交货':'预计封手 · '+DATA.races[t.race].defs[t.type].name;
  return '<br><b>买路'+(f?' '+f.targets.length+'/'+sk.paper.limit+' · 余 '+left+' 秒':'')+'</b>　'+tip;
}
function lotusHint(e,sk){
  if(!sk.lotus||!e.hero&&e.level<4)return '';
  const f=e.lotus,sim=g.sim;
  if(!f)return '<br><b>蓄莲</b>　自己承伤，第二次按 E 救身边的普通地兵。';
  const targets=sim.lotusTargets(e).map(x=>g.defs[x.type].name+' +'+x.amount);
  return '<br><b>蓄莲 '+f.extra+'/'+f.cap+'</b>　余 '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒 · '+
    (sim.time<f.ready?'起势中':!f.extra?'等待承伤':targets.length?'交盾还愿 · '+targets.join('、'):'靠近普通地面伤兵');
}
function lavaHint(e,sk){
  if(!sk.lava||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.lavaCuts.find(x=>x.source===e.id&&!x.done);
  if(f)return '<br><b>截流中</b>　'+(sim.time<f.ready?'预警 '+(f.ready-sim.time).toFixed(1)+' 秒':
    '余 '+(f.until-sim.time).toFixed(1)+' 秒 · 已命中 '+f.targets.length+' 人');
  const aim=sim.lavaPin(e,sk);
  return aim?'<br><b>截流</b>　横切目标原位。压阵留在身边，敌人可提前穿过':
    '<br><b>近身焚天</b>　可打空军。先点远处地兵或建筑再按 E 改为截流';
}

function ramHint(e,sk){
  if(!sk.ram||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=e.ram;
  if(f)return '<br><b>冲关中</b>　'+(f.ready>sim.time?'蓄力 '+(f.ready-sim.time).toFixed(1)+' 秒':'沿原方向突进')+'，移动可取消';
  const aim=sim.ramPin(e,sk);
  if(!aim)return '<br><b>原地震击</b>　可打空军。点远处地兵或建筑可改冲关';
  return '<br><b>冲关</b>　'+(e.rootTime?'定身中':!sim._line(e,aim)?'前方地形或建筑挡路':'预计前进 '+Math.hypot(e.x-aim.x,e.y-aim.y).toFixed(1)+' 格，敌兵可拦截')+'。坚阵留在起步处';
}
function edictHint(e,sk){
  if(!sk.edict||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.edicts.find(a=>!a.done&&a.source===e.id);
  if(f)return '<br><b>勾名 '+(f.until-sim.time).toFixed(1)+' 秒</b>　已落笔 '+f.targets.length+'/2 · '+
    (f.targets.length===2?'保持视野':'换未出手的普通兵主击');
  const t=sim.edictTarget(e,sk);
  if(!t)return '<br><b>勾名</b>　右键点战兵再按 E，普通兵接力';
  if(t.hp<t.maxHp*.4)return '<br><b>不足四成</b>　立即双倍伤害，不勾名';
  if(t.wild||t.type==='worker')return '<br><b>只打直击</b>　此目标不能勾名';
  const n=sim.edictSupport(e,t).length;
  return '<br><b>勾名</b>　附近可跟进的普通兵 '+n+' 名，需两人主击';
}
function bladeHint(e,sk){
  if(!sk.blade||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.blades.find(a=>!a.done&&a.source===e.id);
  if(f)return '<br><b>分锋 '+(f.until-sim.time).toFixed(1)+' 秒</b>　保持视野，护住剑冕';
  const t=sim.bladeTarget(e,sk);
  if(!t)return '<br><b>分锋</b>　先右键点兵破甲，或点建筑分剑';
  const n=sim._bladeGuard(e.team,t,sk.blade).length;
  return '<br><b>分锋</b>　'+(t.building?'点建筑 · 目前 '+n+' 人能挡剑':'点兵 · 立即破甲，圈内 '+n+' 名战兵');
}
function eclipseHint(e,sk){
  if(!sk.eclipse||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.eclipses.find(a=>!a.done&&a.source===e.id);
  if(f)return '<br><b>正在传啸 '+(f.until-sim.time).toFixed(1)+' 秒</b>　普通追兵 '+sim.eclipseRiders(f).length+' 人，靠近法师或英雄';
  const close=sim.eclipseTargets(e,sk);
  if(close.length)return '<br><b>近身吞声</b>　'+close.map(a=>DATA.races[a.race].defs[a.type].name).join('、');
  const pack=sim.orderTargets(e,sk.branch).troops.filter(t=>t!==e&&!t.hero);
  return '<br><b>传啸预备</b>　'+(pack.length?'普通追兵 '+pack.length+' 人，分路接近施法者':'暂无普通追兵，仍可加速');
}
function siderealHint(e,sk){
  if(!sk.sidereal||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.sidereals.find(a=>!a.done&&a.source===e.id);
  const team=sim.siderealGroup(e,sk);
  if(!f)return '<br><b>首轮加速</b>　范围内 '+team.length+' 人，普通战兵 '+team.filter(t=>!t.hero&&t!==e).length+' 人';
  const fresh=team.filter(a=>!f.riders.includes(a.id)).length;
  const pick=sim.siderealTargets(e,f).filter(a=>a!==e).map(a=>g.defs[a.type].name);
  return '<br><b>换阵 '+(f.until-sim.time).toFixed(1)+' 秒</b>　'+(e.silenceTime>0?'禁法中':team.length+' 人在场，新到 '+fresh+' 人')+
    '<br>此刻移星　'+(pick.join('、')||'尚无可接应的普通兵');
}

function finaleHint(e,sk){
  if(!sk.finale||!e.hero&&e.level<4)return '';
  if(e.bonesSpent)return '<br><b>碎骨已用</b>　仍可施放末场、还魂和碎面';
  const s=g.sim,f=s.finales.find(v=>v.source===e.id&&!v.done);
  if(f){
    const a=s.finalePartner(f),out=Math.hypot(e.x-f.x,e.y-f.y)>f.radius+1e-9;
    return '<br><b>留骨 '+(f.until-s.time).toFixed(1)+' 秒</b>　'+(out?'已撤出':'仍在圈内')+
      (a?' · '+races[a.race].defs[a.type].name+'接应':' · 缺普通地兵');
  }
  if(e.advancedCd)return '';
  const t=s.finaleTarget(e,sk);
  return '<br><b>末场目标</b>　'+(t?t.wild?'守兽':races[t.race].defs[t.type].name:'等待敌人进场')+' · 碎骨仅一次';
}

function bulwarkHint(e,sk){
  if(!sk.bulwark||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.bulwarks.find(b=>b.resolved==null&&b.source===e.id);
  if(f)return '<br><b>担山 '+(sim.time<f.ready?'预警 '+(f.ready-sim.time).toFixed(1):'余 '+(f.cap-f.targets.length)+' 次 · '+(f.until-sim.time).toFixed(1))+' 秒</b>　横移跟住射手';
  if(e.advancedCd)return '';
  return sim.bulwarkRescue(e,sk.bulwark,false)?'<br><b>可替挡</b>　已有普通地兵在射线上，可直接按 E':
    '<br><b>接敌或断后</b>　贴身震敌，或站到普通地兵和敌射手之间';
}

function swoopHint(e,sk){
  if(!sk.swoop||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.swoops.find(b=>b.source===e.id);
  if(f)return '<br><b>熏目 '+(f.until-sim.time).toFixed(1)+' 秒</b>　侧飞，与普通地兵夹角至少 60°';
  if(e.advancedCd)return '';
  const t=sim.swoopTarget(e,sk);
  if(!t)return '<br><b>右键点名</b>　等地兵接战，侧飞点射手';
  const ally=!t.wild&&!t.building&&t.type!=='worker'&&races[t.race].defs[t.type].antiAir&&sim.swoopWing(e,t,sk.swoop);
  return '<br><b>预计主目标</b>　'+(t.wild?'守兽':races[t.race].defs[t.type].name)+' · '+
    (ally?'已与'+races[ally.race].defs[ally.type].name+'形成夹角':'可改点射手或侧飞');
}

function breachHint(e,sk){
  if(!sk.breach||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.breaches.find(b=>!b.done&&b.source===e.id);
  if(f)return '<br><b>'+f.name+' '+(f.until-sim.time).toFixed(1)+' 秒</b>　'+
    (f.fort?'让普通地兵普攻目标建筑':'已延后 '+f.targets.length+' / '+f.cap+' 人');
  if(e.advancedCd)return '';
  const t=sim.breachTarget(e,sk);
  if(!t)return '<br><b>右键点名</b>　点楼封垒，点兵断援';
  return '<br><b>预计'+(t.building?'封垒':'断援')+'</b>　'+(t.wild?'守兽':races[t.race].defs[t.type].name)+
    (t.building&&t.progress<1?' · 未完工时不能封垒':' · 右键可改落点');
}

function pursuitHint(e,sk){
  if(!sk.pursuit||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.pursuits.find(v=>v.source===e.id);
  if(f){
    const a=sim.shadowAlly(e,f,f);
    return '<br><b>留影 '+(f.until-sim.time).toFixed(1)+' 秒</b>　'+(a?g.defs[a.type].name+'踩影中':'让普通地面战兵踩影');
  }
  if(e.advancedCd)return '';
  const t=sim.pursuitTarget(e,sk);
  if(!t)return '<br><b>右键点名 6.35 格内的敌人</b>';
  return '<br><b>索魂目标</b>　'+(t.wild?'守兽':races[t.race].defs[t.type].name)+
    (t.wild||t.type==='worker'?' · 不能留影':t.hp<t.maxHp*.4?' · 伤害翻倍':' · 右键可换目标');
}

function wakeHint(e,sk){
  if(!sk.wake||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=e.wake,a=sim.wakeSinger(e);
  if(a){
    const name=g.defs[a.type].name;
    const delay=sim.songDelay(e),cd=Number((sim.skillCooldown(e,'skill')+e.cd).toFixed(2));
    return '<br><b>借歌 · '+name+'</b>　'+(delay?delay.toFixed(1)+' 秒后可按 Q':(f.until-sim.time).toFixed(1)+' 秒内可按 Q')+
      '<br>治疗随接歌兵移动，当前剩余 '+Number(e.cd.toFixed(2))+' 秒会顺延'+(delay?'':'，施放后冷却 '+cd+' 秒');
  }
  if(e.advancedCd)return '';
  const t=sim.wakeTarget(e,sk),p=sim.wakePartner(e,t,sk);
  return '<br><b>预计借歌</b>　'+(p?g.defs[p.type].name+' · 右键换目标可改接歌者':t?'落点附近没有普通地面战兵':'右键点名 5.8 格内的敌人');
}

function thunderHint(e,sk){
  if(!sk.thunder||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.thunders.find(v=>v.source===e.id);
  if(f)return '<br><b>分群预警</b>　'+Math.max(0,f.until-sim.time).toFixed(1)+' 秒后震离护卫';
  if(e.advancedCd)return '';
  const t=sim.thunderTarget(e,sk);
  if(!t)return '<br><b>预计分群</b>　右键点名 4.55 格内敌方地面战兵';
  const n=sim._thunderRing(t,e.team,t.id,sk.thunder).length;
  return '<br><b>预计分群</b>　'+DATA.races[t.race].defs[t.type].name+'原位 · 周围 '+n+' 名可震离';
}
function skyHint(e,sk){
  if(!sk.skyway||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.skyways.find(a=>a.source===e.id);
  if(f)return '<br><b>横云预警</b>　'+(f.guide?f.guide+'延伸 · ':'')+(f.until-sim.time).toFixed(1)+' 秒';
  if(e.advancedCd)return '';
  const t=sim.skyTarget(e,sk);
  if(!t)return '<br><b>预计横云</b>　右键点名可见敌人，侧飞对准后排';
  const path=sim.skyLine(e,t,sk.skyway);
  const n=sim._skyTargets(path,sk.skyway).length;
  return '<br><b>预计横云</b>　'+(path.guide?path.guide+'延伸 3 格':'可用流火延伸')+' · 当前线上 '+n+' 名远程兵';
}
function convoyHint(e,sk){
  if(!sk.convoy||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.convoys.find(f=>f.source===e.id&&f.riders.some(a=>a.mode==='wait'));
  if(f)return '<br><b>接驾中</b>　'+f.riders.filter(a=>a.mode==='wait').map(a=>g.defs[a.type].name).join('、')+
    '　余 '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒';
  if(e.liftTime>0)return '<br><b>已换肩</b>　移速 +60%　余 '+e.liftTime.toFixed(1)+' 秒';
  if(e.advancedCd)return '';
  const riders=sim.convoyTargets(e,sk);
  return '<br><b>预计接驾</b>　'+(riders.length?riders.map(a=>g.defs[a.type].name).join('、'):'无，留 3 至 9 格给慢兵');
}
function plumeHint(e,sk){
  if(!sk.plume||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.plumes.find(f=>f.source===e.id&&!f.done);
  if(e.advancedCd&&!f)return '';
  const a=f?sim.get(f.ally):sim.plumePreview(e,sk);
  if(!a)return '<br><b>寄剑准备</b>　靠近普通地面战兵，点名敌军战兵';
  return '<br><b>'+(f?'寄剑中':'预计寄剑')+' · '+g.defs[a.type].name+'</b>　'+
    (f?'余 '+(f.cap-f.used)+' 剑，剩 '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒':'点名选搭档，退到同伴身后');
}
function lureHint(e,sk){
  if(!sk.lure||!e.hero&&e.level<4)return '';
  const sim=g.sim,live=sim.entities.find(a=>a.lure?.source===e.id&&sim.visible(e.team,a.x,a.y));
  if(e.advancedCd&&!live)return '';
  const t=live||sim.foxTarget(e,sk);
  if(!t)return '<br><b>离间</b>　等两名非机械战兵靠近，点名重击手';
  const other=sim.foxNeighbor(e,t,sk.lure),lit=sim.foxFire(e,t);
  const name=a=>races[a.race].defs[a.type].name;
  return '<br><b>'+(live?'离间中':'预计离间')+' · '+name(t)+'</b>　'+
    (lit?'已有毒火':'需补毒火')+(other?' · 可转击'+name(other):' · 暂无旁敌')+
    (live?' · 剩 '+Math.max(0,t.lure.until-sim.time).toFixed(1)+' 秒':' · 须扛住惑心');
}
function forgetHint(e,sk){
  if(!sk.forget||!e.hero&&e.level<4)return '';
  const sim=g.sim,f=sim.forgets.find(f=>f.source===e.id&&!f.done);
  if(e.advancedCd&&!f)return '';
  const a=f?sim.get(f.ally):sim.forgetPartner(e,sk);
  if(!a)return '<br><b>暂无接灯兵</b>　先用附近普通战兵的 Q';
  const name=g.defs[a.type].name+' · '+g.defs[a.type].skill.name;
  return '<br><b>'+(f?'接灯中':'预计接灯')+' · '+name+'</b>　'+
    (f?'还剩 '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒':'冷却还剩 '+a.cd.toFixed(1)+' 秒，点名非机械战兵');
}
function boltHint(e,sk){
  if(!sk.bolt||!e.hero&&e.level<4)return '';
  const sim=g.sim,live=sim.bolts.find(f=>f.source===e.id);
  if(live)return '<br><b>引雷接应 · '+g.defs[live.partner].name+'</b>　留在落点 4.5 格内';
  if(e.advancedCd)return '';
  const plan=sim.boltPlan(e,sk);
  if(plan)return '<br><b>预计接应 · '+g.defs[plan.relay.type].name+'</b>　远处落雷，近身不再生效';
  const mark=sim.boltTarget(e,sk);
  return '<br><b>原地惊蛰</b>　'+(mark?'远放需点名圈外雷印，普通战兵靠前':'先用普攻或春雷命中远处战兵');
}
function coilHint(e,sk){
  if(!sk.coil||!e.hero&&e.level<4)return '';
  const sim=g.sim;
  const live=sim.coils.find(f=>f.source===e.id&&!f.done);
  if(e.advancedCd&&!live)return '';
  const t=live?sim.get(live.primary):sim.coilTarget(e,sk);
  const a=live?sim.get(live.anchor):sim.coilAnchor(e,sk);
  if(!live&&t?.hp>0&&t.hp<t.maxHp*.4)return '<br><b>双倍收残</b>　不触发牵猎';
  if(!live&&t&&(t.wild||t.type==='worker'||t.air))return '<br><b>目标不是地面战兵</b>　仅打出吞象与号令';
  if(!a)return '<br><b>缺少接应</b>　靠近一名普通地面战兵';
  const label=live?'牵猎接应':'预计接应';
  const state=!t||!sim.visible(e.team,t.x,t.y)?'等待可见目标':live?.distance?'拖行中':
      sim.snakePoison(e,t)?'猎物已中蛇毒':'还需补蛇毒';
  return '<br><b>'+label+' · '+g.defs[a.type].name+'</b>　'+state;
}
function fangHint(e,sk){
  if(!sk.fang||e.cd)return '';
  const t=g.sim.fangTarget(e,sk);
  return t?'<br><b>循毒绞缠</b>　'+races[t.race].defs[t.type].name+' 在外圈':'';
}
function sutureHint(e,sk){
  if(!sk.suture||!e.hero&&e.level<4)return '';
  const sim=g.sim;
  const list=e.advancedCd?sim.entities.filter(a=>a.hp>0&&a.suture?.source===e.id):sim.sutureTargets(e,sk);
  if(!list.length)return e.advancedCd?'':'<br><b>暂无可留针的普通伤兵</b>　4 格内满血友军也能洗墨解控';
  const state=e.advancedCd?'留针剩 '+(list[0].suture.until-sim.time).toFixed(1)+' 秒':'预计留针';
  const names=list.map(a=>g.defs[a.type].name+(a.guardTime>0?'（护体）':'')).join('、');
  return '<br><b>'+state+'</b>　'+names;
}
function feastHint(e,sk){
  if(!sk.feast||!e.hero&&e.level<4)return '';
  const s=g.sim,visible=t=>s.visible(e.team,t.x,t.y);
  const food=s.feasts.filter(f=>f.source===e.id&&visible(f));
  if(food.length)return '<br><b>可见魂食 '+food.length+' 份</b>　让伤兵靠近，满血且战技就绪也会吃掉';
  if(e.advancedCd){
    const t=s.entities.find(a=>a.feast?.source===e.id&&a.hp>0&&visible(a));
    return t?'<br><b>分宴剩 '+(t.feast.until-s.time).toFixed(1)+' 秒</b>　集火带印敌军':'';
  }
  const foes=s.entities.filter(t=>t.team===1-e.team&&t.hp>0&&visible(t)&&Math.hypot(e.x-t.x,e.y-t.y)<=sk.radius);
  const marked=foes.filter(t=>!t.building&&t.type!=='worker'&&!Affinity.immune(sk.parts,Affinity.unit(t)));
  if(!marked.length){
    const immune=foes.length&&foes.every(t=>t.building||Affinity.immune(sk.parts,Affinity.unit(t)));
    return '<br><b>'+(immune?'圈内只有免疫目标':'圈内无可分宴战兵')+'</b>　'+
      (e.hero?'机械和建筑免疫，工人不掉魂食':'可先留席，等交战再晋升');
  }
  const ready=s.entities.filter(t=>t!==e&&t.team===e.team&&t.hp>0&&!t.air&&!t.hero&&!t.building&&
    t.type!=='worker'&&marked.some(v=>Math.hypot(t.x-v.x,t.y-v.y)<=sk.feast.radius));
  return '<br><b>圈内可分宴 '+marked.length+' 敌</b>　'+(ready.length?
    '敌旁有 '+ready.length+' 兵可接食，满血也会吃掉':'暂无普通地面战兵靠近目标');
}
function swordHint(e,sk,target){
  if(!sk.rainbow||!e.hero)return '';
  const s=g.sim,dist=t=>Math.hypot(t.x-e.x,t.y-e.y);
  if(e.advancedCd){
    const a=s.entities.find(t=>t.rainbow?.source===e.id&&t.hp>0&&s.visible(e.team,t.x,t.y));
    if(!a)return '';
    const f=a.rainbow;
    return '<br><b>问剑剩 '+(f.until-s.time).toFixed(1)+' 秒 · 可挡 '+(f.limit-f.count)+' 次</b>　'+
      (dist(a)>f.radius?'已离开 4.5 格，靠近才能格挡':s.time<f.ready?'预警中':'贴住对方，替普通兵格挡');
  }
  if(!target||target.hp<=0||target.building||!s.visible(e.team,target.x,target.y)||dist(target)>sk.radius)
    return '<br><b>右键点名地面战兵，再按 E</b>　空军由技能择敌';
  if(target.hp<target.maxHp*.4)return '<br><b>点名 · 双倍追击</b>　不触发问剑';
  if(target.wild||target.type==='worker')return '<br><b>点名 · 非战兵，无法问剑</b>';
  return '<br><b>点名 · '+races[target.race].defs[target.type].name+' · '+(target.guardTime?'破护问剑':'问剑')+'</b>　目标存活时生效';
}
function thornHint(e,sk,target){
  if(!sk.thorn||!e.hero)return '';
  const s=g.sim;
  if(e.advancedCd){
    const t=s.entities.find(u=>u.thorn?.source===e.id&&u.hp>0&&s.visible(e.team,u.x,u.y));
    if(!t)return '';
    const f=t.thorn;
    return '<br><b>迸棘剩 '+(f.until-s.time).toFixed(1)+' 秒</b>　'+(f.ready>s.time?'等倒刺亮起':'普通兵主击')+
      ' · 旁敌 '+s.thornSides(e,t,f).length+' 人';
  }
  if(!target||target.hp<=0||!s.visible(e.team,target.x,target.y)||
    Math.hypot(e.x-target.x,e.y-target.y)>sk.radius)return '<br><b>可右键点名能扛住第一击的前排</b>';
  if(target.building||target.wild||target.type==='worker')return '<br><b>当前目标不能留刺</b>';
  const n=s.thornSides(e,target,sk.thorn).length;
  return '<br><b>点名 · '+races[target.race].defs[target.type].name+' · 旁敌 '+n+' 人</b>　'+
    (n?'留普通兵补主击':'等敌人靠拢');
}
function rideHint(e,sk){
  if(!sk.ride||!e.hero)return '';
  const sim=g.sim,f=e.ride;
  if(f)return '<br><b>回马剩 '+(f.until-sim.time).toFixed(1)+' 秒</b>　'+(e.cd?'向圈外的普通地面兵靠拢':'先用踏雪，再会合');
  if(e.advancedCd)return '';
  const t=sim.rideTarget(e,sk,a=>a.hp>0&&(a.team===1-e.team||a.wild)&&
    sim.visible(e.team,a.x,a.y)&&Math.hypot(a.x-e.x,a.y-e.y)<=sk.radius);
  if(!t)return '<br><b>右键点名后进入 3 格再开招</b>';
  const name=t.wild?t.name:races[t.race].defs[t.type].name;
  return '<br><b>当前目标 · '+name+' · '+(t.hp/t.maxHp<.4?'双倍追击':t.wild||t.type==='worker'?'无回马':'可回马')+'</b>';
}
function passageHint(e,sk){
  if(!sk.passage||!e.hero)return '';
  const sim=g.sim;
  const seats=e.advancedCd?sim.entities.filter(t=>t.passage?.source===e.id&&t.hp>0):sim.passageTargets(e,sk);
  if(!seats.length)return e.advancedCd?'':'<br><b>暂无普通地面战兵可借道</b>';
  return '<br><b>'+(e.advancedCd?'借道中':'可借道')+' · '+seats.map(t=>g.defs[t.type].name+' '+Math.ceil(100*t.hp/t.maxHp)+'%').join('、')+'</b>　右键点空地穿阵。';
}
function moonHint(e,sk,target){
  if(!sk.moon||!e.hero)return '';
  const sim=g.sim,f=sim.moons[e.team],active=f?.source===e.id;
  if(!active&&(!target||target.hp<=0||!sim.visible(e.team,target.x,target.y)||e.advancedCd||
     Math.hypot(target.x-e.x,target.y-e.y)>sk.radius))return '';
  if(active&&Math.hypot(f.x-e.x,f.y-e.y)>f.reach)return '<br><b>即将中断 · 回到落点 9 格内</b>';
  const lane=sim._moonLine(e,active?f:target,sk.moon);
  if(!active&&(target.team!==1-e.team||target.type==='worker'||target.building))return '';
  const state=active?'回月剩 '+(f.until-sim.time).toFixed(1)+' 秒':'点名预估';
  return '<br><b>'+state+' · 线上 '+lane.targets.length+' 敌 · '+
    (lane.relay?g.defs[lane.relay.type].name+'接应':'无接应')+'</b>';
}
function heroHint(e,sk){
  const rank=g.p.tech[sk.branch],path=races[e.race].paths[sk.branch],call=path.call;
  const {radius,cap}=DATA.orderRange(sk,rank);
  const target=e.order.type==='attack'&&g.sim.get(e.order.target);
  const aim=sk.atImpact&&target&&target.hp>0&&g.sim.visible(e.team,target.x,target.y)&&
    Math.hypot(e.x-target.x,e.y-target.y)<=sk.radius&&!Affinity.immune(sk.parts,Affinity.unit(target));
  let count='';
  if(e.hero&&(!sk.atImpact||aim)){
    const v=g.sim.orderTargets(e,sk.branch,aim?target:null);
    count=' · 当前圈内 '+v.troops.length+'/'+cap;
  }else if(sk.atImpact)count=' · 可右键指定敌人';
  const f=sk.plume;
  const signature=sk.finale?sk.signature.desc.replace('「留骨」','<br><b>留骨</b>　'):sk.bulwark?sk.signature.desc.replace('「担山」','<br><b>担山</b>　')+' 可绕侧、放技能或直接打玄武。':sk.swoop?sk.signature.desc.replace('「熏目」','<br><b>熏目</b>　')+' 对地和施法照常。':sk.breach?sk.signature.desc.replace('「断援」','<br><b>断援 / 封垒</b>　')+' 修复技能仍可用。':sk.pursuit?sk.signature.desc.replace('「留影」','<br><b>留影</b>　'):sk.wake?'命中者普攻伤害降低 20% 共 5 秒。<br><b>借歌</b>　'+sk.wake.desc:sk.thunder?'命中者攻速降低 25% 共 4 秒。<br><b>分群</b>　以点名地面战兵原位为震心。1.1 秒后震开 2.6 格内至多 3 名其他敌方地面战兵，最远 1.8 格。墙和部队可挡。夔王阵亡中断。':sk.skyway?'自身和 4 格内两名战兵减伤 24% 共 4 秒，优先普通兵。<br><b>横云</b>　1.1 秒后沿线 1.2 格内至多 3 名敌战兵普攻射程缩至 3 格，持续 2.6 秒。火引或破云延长航线 3 格。预警时阵亡中断。':sk.convoy?'自身移速 +25% 共 4 秒。<br><b>接驾</b>　3 至 9 格内最慢两名普通地面兵在 0.6 至 6 秒间向轿走时加速 85%。靠到 2.5 格，两者加速 60% 共 3 秒，该兵攻速 +50% 共 4 秒。隔墙或超 10 格即断。':f?sk.signature.desc.split('「寄剑」')[0]+'<br><b>寄剑</b>　伤敌兵后，身边 '+f.reach+' 格内离目标最近的普通地面兵接剑。'+
    f.delay+' 至 '+f.duration+' 秒内，同伴主击地面兵未杀，剑灵可在近战外 '+f.range+' 格内追两剑。相隔超 '+f.limit+' 格或隔墙即断。':sk.signature.desc;
  return sk.baseDesc+(sk.parts?'（'+Affinity.describe(sk.parts)+'）':'')+
    '<br><b>'+call.name+' · '+['基础','初阶','专精'][rank]+'</b>　'+sk.centerLabel+' '+radius+' 格'+count+
    '<br>最多 '+cap+(e.race===1&&sk.branch==='shrine'?' 名可见敌兵':' 名友方战兵（含自己）')+'，'+sk.orderHint+'。'+
    sk.orderEffect[rank?1:0]+'。'+
    '<br><b>'+sk.signature.name+'</b>　'+signature+transferHint(e,sk)+flightHint(e,sk,target)+turnHint(e,sk)+moonHint(e,sk,target)+passageHint(e,sk)+rideHint(e,sk)+thornHint(e,sk,target)+swordHint(e,sk,target)+feastHint(e,sk)+sutureHint(e,sk)+coilHint(e,sk)+boltHint(e,sk)+forgetHint(e,sk)+barHint(e,sk)+lureHint(e,sk)+plumeHint(e,sk)+rivetHint(e,sk)+watchHint(e,sk)+lampHint(e,sk)+floodHint(e,sk)+zenithHint(e,sk)+recoilHint(e,sk)+wingHint(e,sk)+paperHint(e,sk)+lotusHint(e,sk)+lavaHint(e,sk)+ramHint(e,sk)+edictHint(e,sk)+bladeHint(e,sk)+eclipseHint(e,sk)+siderealHint(e,sk)+finaleHint(e,sk)+bulwarkHint(e,sk)+swoopHint(e,sk)+breachHint(e,sk)+pursuitHint(e,sk)+wakeHint(e,sk)+thunderHint(e,sk)+skyHint(e,sk)+convoyHint(e,sk)+
    (sk.tactic?'<br><b>布阵 · '+sk.tactic.name+'</b>　'+sk.tactic.desc+' 阵亡撤阵。':'');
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
    const camp=what==='station'||what==='depot'?'<br><b>营坪</b> · 施工速度 +50%，视野 +2 格。':'';
    return cmd(type,d.name,key,null,d.desc+camp+supply+profile+'<br>'+stats(d)+'<br><b>'+cost(d)+'</b>',{what,lock})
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
    if(e.type==='station'&&e.progress===1&&list.length===1){
      const cd=Math.max(0,Math.ceil(e.lastHurt+5-g.sim.time));
      a.push(cmd('pack',e.packAt?'取消拔营':'拔营','R','rally','脱战 5 秒后可拔营。停止运作 5 秒，随后拆除，返还一半造价（各项向下取整）。期间受击或再次按 R 可取消。',{cd,lock:cd?'正在交战':''}));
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
  const troops=list.filter(u=>!u.building&&u.type!=='worker');
  if(troops.length){
    const stop=a.find(i=>i.type==='stop'),count=troops.filter(u=>u.autoAid).length;
    stop.auto=count===troops.length?'应变':count?'部分':'常规';
    stop.desc+='<br><b>右键或 Shift+S 切换待命应变</b>　已开 '+count+'/'+troops.length+
      '。<br>附近队友遇袭，至多两名待命战兵短距支援，解围后归位。血量不高于 30% 且明显处于劣势时，尝试退到安全处。'+
      '<br>S 停止后原地警戒 1.5 秒。H 驻守、行军和指定进攻期间不自动离位。';
  }
  const mixed=new Set(list.map(v=>v.type)).size>1;
  for(const key of ['skill','advanced']){
    const adv=key==='advanced',sk=def[key],cd=adv?'advancedCd':'cd',casters=list.filter(i=>!adv||i.hero);
    const ready=casters.filter(u=>!(u.silenceTime>0));
    const n=ready.length?Math.ceil(Math.min(...ready.map(u=>adv&&u.lotus?0:!adv&&u.wake?g.sim.songDelay(u):u[cd]))):0;
    const count=list.filter(u=>u[adv?'autoE':'autoQ']).length;
    const state=count===list.length?'自动':count?'部分':'手动';
    const orders=adv?[...new Set(casters.map(u=>races[u.race].paths[g.defs[u.type].advanced.branch].call.name))]:[];
    const moves=mixed&&adv?casters.map(u=>g.defs[u.type].advanced).map(s=>s.rivet||s.watchfire||s.zenith||s.recoil||s.wingcut||s.paper||s.lotus||s.lava||s.ram||s.edict||s.blade||s.eclipse||s.sidereal||s.finale||s.bulwark||s.swoop||s.breach||s.pursuit||s.wake||s.thunder||s.skyway||s.convoy||s.plume||s.lure||s.bar||s.forget||s.bolt||s.coil||s.tactic||s.transfer||s.volley||s.turn||s.moon||s.passage||s.ride||s.thorn||s.rainbow||s.feast||s.suture).filter(Boolean).map(t=>'<br><b>'+t.name+'</b>　'+t.advice+'。').join(''):'';
    const description=mixed?(adv?'全队英雄各自尝试释放，号令随绝技触发。'+orders.join('、')+moves:'所选单位分别施放自己的战技。')+'<br>右键指定敌人可引导直射、爆破、连锁、抢食、生死簿、截流与冲关。':
      (adv?heroHint(e,sk):sk.desc+(sk.chisel||sk.eye||sk.batter||sk.starfall||sk.swordRain?'<br>'+sk.timing:'')+reapHint(e,sk)+fangHint(e,sk)+mistHint(e,sk)+braceHint(e,sk)+(sk.song&&e.wake?wakeHint(e,def.advanced):''))+(sk.parts?.elemental?'<br>'+Affinity.offense(g.defs[e.type]):'')+'<br>冷却 '+Number(g.sim.skillCooldown(e,key).toFixed(2))+' 秒';
    a.push(cmd(key,mixed?(adv?'全队绝技':'全队战技'):adv&&e.lotus?'还愿':sk.name,adv?'E':'Q',key,description,{lock:!casters.length?'4 级起按 I 手动晋升后解锁':!ready.length?'禁法中，暂时无法施放':n?'冷却中 · '+n+' 秒':'',cd:n}));
    const job=a[a.length-1];
    job.auto=state;
    job.desc+='<br><b>右键或 '+(adv?'F':'D')+' 切换自动施放</b>　已开 '+count+'/'+list.length+
      (adv?'，手动晋升后生效':!mixed&&sk.autoDefault?'，招募时默认开启':'')+'。<br>'+(mixed?'各兵种独立判断时机，仍可手动释放。':sk.plume?'追剑占普攻，自动避开孤身工人。':sk.timing||autoNote[sk.kind]);
    if(!mixed&&adv&&sk.kind!=='execute'&&((e.race===2&&(sk.branch==='forge'||g.p.tech.shrine))||
      (e.race===3&&e.type==='seeker')||(e.race===0&&e.type==='sage')))
      job.desc+='<br>双自动通常先尝试 Q，危急或需解禁时优先 E。';
  }
  if(g.sim.war&&list.some(i=>i.type!=='worker')){
    a.push(cmd('fallback','撤伤兵','R','rally','仅让所选半血及以下战兵撤往最近的己方灵泉或主城，其他单位继续作战。',{lock:list.some(i=>i.type!=='worker'&&i.hp*2<=i.maxHp)?'':'当前没有半血及以下战兵'}));
  }
  if(list.some(u=>!u.hero&&u.level>=4))a.push(cmd('promote','晋升','I','advanced','晋升后提高生命上限并回满，获得 '+Affinity.heroReduction+'% 常驻减伤。在场 '+g.p.heroes+' / '+g.p.tier+'，可用 '+g.sim.openHeroSlots(g.team)+' 席。阵亡席位冷却 30 秒。每个兵种每局限一次。'));
  if(list.some(i=>i.type==='worker'))buildings.forEach((t,i)=>a.push(job('build',t,'BZVCTGJNYW'[i])));
  return a
}
function emptyInfo(){
  if(g.mission)return '<div class="brief"><h3>'+g.mission.chapter.title+'</h3><p>'+g.mission.plan.objective+'</p><p>F2 选全军，A 攻击前进。</p></div>';
  if(g.sim.war)return '<div class="brief"><h3>逐鹿山河</h3><p>地面战兵进入据点，控制两处积累威望。</p><p>按 Tab 查看目标，右键下令。</p></div>';
  return '<div class="brief"><h3>摧毁敌方主城</h3><p>框选部队，右键移动或攻击。</p><p>按 F2 选中全军，空格返回主城。</p></div>';
}
function stationPanel(b){
  const {sim,team}=g,d=g.defs.station;
  const ready=sim.stations[team].filter(p=>p.progress===1&&!p.packAt);
  const squad=sim.entities.filter(u=>u.team===team&&u.hp>0&&!u.building&&u.type!=='worker'&&
    Math.hypot(u.x-b.x,u.y-b.y)<=d.radius);
  const ground=squad.filter(u=>!u.air),front=ground.filter(u=>g.defs[u.type].range<=2).length;
  const cd=Math.max(0,Math.ceil(b.readyAt-sim.time));
  const status=[
    '近战 '+front+'　远射 '+(ground.length-front),
    '在圈 '+ground.length+'　疾行 '+ground.filter(u=>u.huntUntil>sim.time).length,
    (ready.length>1?'双枢联通':'就地接力')+'　圈内 '+squad.length,
    '存魂 '+b.souls.length+'/2　待救 '+squad.filter(u=>!u.hero&&u.hp/u.maxHp<.7&&Math.hypot(u.x-b.x,u.y-b.y)<=4).length
  ][b.race];
  const tip=[
    '两秒内集火同一战兵。近远配合护前排，夹角满 60° 抢攻。',
    '穿圈疾行 4 秒，首击减速。间隔 16 秒，离圈再入。',
    '施放 Q，为另一端异种普通战兵省 4 秒。无人可接则传本地。',
    '外圈阵亡留魂 18 秒。七成血以下普通战兵退进内圈，老兵优先。'
  ][b.race];
  return '<div class="stationPanel"><strong>'+d.style+'</strong><span>'+
    (b.packAt?'拔营中 · 按 R 取消':status+(cd?'　冷却 '+cd+' 秒':''))+
    '</span><p>'+(b.packAt?'停止支援，遇袭中止。拆除后返还一半造价。':tip)+'</p></div>';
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
  $('orders').classList.toggle('crowded',arr.length>16);
  WarUI.refresh(g);Council.strip(g);g.council?.refresh();g.refreshAppointments?.();
  set($('orders'),arr.length?arr.map((i,j)=>'<button class="job '+(i.lock?'locked ':'')+i.type+'" data-idx="'+j+'"><span>'+(i.what?pic(g.race,i.what,0,g.team):icon(i.icon))+'</span><label>'+i.name+'</label><kbd>'+i.key+'</kbd>'+(i.auto?'<em class="mode'+(i.auto==='自动'||i.auto==='应变'?' autoOn':'')+'">'+i.auto+'</em>':'')+(i.cd?'<strong>'+i.cd+'</strong>':'')+'</button>').join('')+(arr[0].type==='pack'?stationPanel(e):''):'<p class="quiet">'+(e?'暂无可用指令':'选择单位或建筑以查看指令')+'</p>');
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
  modal(g.net?'联机对战中':'战局暂停','<p class="center">'+esc(g.sim.map.name)+'　'+races[g.race].name+' 对阵 '+races[g.cfg.races[1-g.team]].name+'<br>每方人口上限 '+g.sim.popLimit+(g.net?'<br>联机期间战斗仍在继续':'')+'</p><div class="pausemenu"><button class="primary" id="resume">继续对战</button>'+(!document.fullscreenElement&&document.documentElement?.requestFullscreen?'<button class="minor" id="resumeFull">全屏继续</button>':'')+'<small class="center">'+UI.BattleDisplay.hint()+'</small><button class="minor" id="how">操作指引</button><button class="minor" id="dex">四族图鉴</button>'+(!g.net?'<button class="minor" id="replay">重新开局</button>':'')+'<button id="quit" class="minor warn">'+(g.mission?'返回列传':'认输')+'</button></div>',resume);
  if($('resumeFull'))listen('resumeFull',()=>{resume();UI.BattleDisplay.fullscreen()});
  listen('resume',resume);listen('how',()=>guide(pause));listen('dex',()=>book(pause,g.race,false,g.p,g.sim));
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
  const sim=new Sim({...cfg,humanTeams:net?[0,1]:[team]}),race=cfg.races[team];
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
    return Codex.open(resume,first.race,false,g.p,first,g.sim);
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
    if(k==='S'&&e.shiftKey&&g.items.some(i=>i.type==='stop'&&i.auto)){toggleAuto('stop');return}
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
