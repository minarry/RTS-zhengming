// Selection inspector. Mount portraits and controls only when the selection or
// job identity changes. Live updates preserve focus, pointer targets and scroll.
(() => {
'use strict';
const {$,pic,renderPics,set}=UI;
const root=$('info'),tip=$('inspectTip');
const overview=$('productionList'),rows=$('productionRows');
const overviewButton='<button data-overview aria-expanded="false" data-hint="overview">'+icon('queue')+'生产</button>';
const resources=['金矿','灵木','地脉'];
const orderName={idle:'待命',gather:'采集',move:'行军',attackMove:'进攻',hold:'驻守',attack:'攻击',build:'施工'};
const pct=v=>Math.min(100,Math.floor(v*100))+'%';
const fmt=v=>Number(v.toFixed(2));
const seconds=n=>Math.max(1,Math.ceil(n-1e-7))+' 秒';
const funds=(cost,f=1)=>cost.map((n,i)=>n?icon(i)+Math.floor(n*f):'').filter(Boolean).join('　');
const hp=e=>Math.ceil(e.hp)+' / '+e.maxHp;
const unitName=e=>DATA.races[e.race].defs[e.type].name;
const image=e=>e.wild?pic(0,'guardian',e.kind,-2):e.type==='node'?pic(0,'node',e.kind):pic(e.race,e.type,0,e.team,e.hero);
const line=(symbol,text)=>'<span>'+icon(symbol)+text+'</span>';
const hints=new Map();
let key,fields={},hover;
function hide(){hover=null;tip.hidden=true}
function close(){
  hide();overview.hidden=true;
  root.querySelector('[data-overview]')?.setAttribute('aria-expanded','false');
}
function tooltip(){
  const content=hover?.isConnected&&hints.get(hover.dataset.hint);
  if(!content||!$('shade').hidden||!overview.hidden)return hide();
  set(tip,typeof content==='function'?content():content);
  tip.hidden=false;
}
root.onpointermove=root.onfocusin=event=>{
  const next=event.target.closest('[data-hint]');
  if(next!==hover){hover=next;tooltip()}
};
root.onpointerleave=root.onfocusout=hide;
root.addEventListener('scroll',hide,true);
function field(id,tag='span'){return '<'+tag+' data-field="'+id+'"></'+tag+'>'}
function text(id,s){
  const el=fields[id];
  if(el.textContent!==String(s))el.textContent=s;
}
function html(id,s){set(fields[id],s)}
function hint(k,title,body){
  hints.set(k,'<strong>'+title+'</strong><p>'+body+'</p>');
}
function mount(id,markup){
  if(id===key)return;
  const scroll=root.querySelector('.inspectRoster')?.scrollTop||0;
  hide();key=id;hints.clear();
  root.innerHTML=markup();
  fields=Object.fromEntries([...root.querySelectorAll('[data-field]')].map(el=>[el.dataset.field,el]));
  renderPics(root);
  hint('overview','生产总览','查看所有己方工地、训练、研究和主城升级，点击一行可定位到对应建筑。');
  if(scroll&&id.startsWith('group:'))root.querySelector('.inspectRoster').scrollTop=scroll;
}
function meter(id,label,symbol,note=''){
  return '<div class="inspectMeter '+id+'" role="meter" aria-label="'+label+'" aria-valuemin="0" aria-valuemax="100" data-hint="'+id+'">'+
    field(id+'Fill','i')+line(symbol,label)+field(id,'b')+(note?'<em>'+note+'</em>':'')+'</div>';
}
function fill(id,v,s){
  const bar=fields[id+'Fill'],amount=Math.min(100,100*v);
  bar.style.width=amount+'%';
  bar.parentElement.setAttribute('aria-valuenow',Math.floor(amount));
  bar.parentElement.setAttribute('aria-valuetext',s);
  text(id,s);
}
function health(e,hostile=false){
  const value=e.hp/e.maxHp;
  fill('life',value,hp(e));
  fields.lifeFill.parentElement.classList.toggle('hurt',hostile||value<=.3);
  hint('life','生命　'+hp(e),'剩余 '+pct(value)+(e.hero?'<br>英雄常驻减伤 '+Affinity.heroReduction+'%，与护甲、护体和天赋按比例叠加。':'')+(e.building?' · 工人右键可续建或修缮。':''));
}
function frame(e,body,production=false){
  return '<button class="inspectArt" data-unit="'+e.id+'" data-hint="portrait" aria-label="定位当前目标">'+
    image(e)+field('caption','b')+'</button><div class="inspectBody">'+
    '<div class="inspectHead">'+field('name','h3')+field('badge')+
    (production?overviewButton:'')+(e.team>=0?'<button data-read data-hint="book">'+icon('book')+'图鉴</button>':'')+'</div>'+body+'</div>';
}
function head(name,badge,caption,info){
  text('name',name);html('badge',badge);html('caption',caption);
  hint('portrait',name,info+'<br>点击头像将镜头移到这里。');
  hint('book','查看'+name,'直接打开对应的四族图鉴，查看属性、技能演示与科技条件。');
}
const statNames={
  attack:['swords','攻击'],reach:['reach','射程'],period:['timer','间隔'],
  pace:['pace','移速'],vision:['vision','视野'],supply:[3,'供给']
};
function stats(keys){
  return '<div class="inspectStats">'+keys.map(k=>{
    const [glyph,label]=statNames[k];
    return '<div data-hint="'+k+'">'+icon(glyph)+'<small>'+label+'</small>'+field(k,'b')+'</div>';
  }).join('')+'</div>';
}
function stat(id,v,desc,base){
  const el=fields[id],n=typeof v==='number'?fmt(v):v;
  text(id,n);
  el.className=base===undefined||n===base?'':(n>base)!==(id==='period')?'gain':'loss';
  hint(id,statNames[id][1]+'　'+n,desc);
}
function combat(g,e,d){
  const wild=e.wild&& (Lands.grades[e.grade]||Sim.beasts[e.kind]);
  const damage=e.damage*(e.talent==='blade'?1.25:1)*(e.weakTime>0?.8:1);
  const period=wild?wild.period/(e.hexTime>0?.75:1):g.sim.attackInterval(e,d);
  stat('attack',damage,d.attackType+' · '+(d.pattern||'普通攻击')+'<br>实际伤害还受目标防御和兵种特性影响。<br>'+Affinity.offense(d),d.damage);
  stat('reach',g.sim.attackRange(e,d),(d.reachClass||'攻击距离')+' · 单位为格。'+(!wild&&d.antiAir?'可对空。':''),d.range);
  stat('period',period,'两次普攻之间的秒数，越短越快。<br>下次攻击'+(e.attackCd>0?'还需 '+fmt(e.attackCd)+' 秒。':'已就绪。'),wild?wild.period:d.period);
}
function status(g,e){
  const zone=e.air||e.building||e.wild?null:Lands.zoneAt(g.sim.map,e);
  const a=[Affinity.status(e)];
  if(e.race===2&&e.type==='worker'&&e.team===g.team&&e.level<4)
    a.unshift('凝露 · 交货 '+(e.dewLoads||0)+'/10 · 含苞救援 +80 经验');
  for(const f of g.sim.guides||[]){
    if(f.done||f.source!==e.id&&f.primary!==e.id)continue;
    const h=g.sim.get(f.source),t=g.sim.get(f.primary);
    if(!h||!t||g.team!==f.team&&(!g.sim.visible(g.team,h.x,h.y)||!g.sim.visible(g.team,t.x,t.y)))continue;
    a.unshift('归灯 '+seconds(Math.max(0,f.until-g.sim.time))+' · '+
      (g.team!==f.team?'拦截伤兵':e===h?'保持驻守':'撤回圈内'));
  }
  if(e.rivet&&g.sim.visible(g.team,e.x,e.y)){
    const f=e.rivet;
    a.unshift((e.team===g.team?'架弩 · 引射 '+f.targets.length+'/2':'架弩 · 击退大匠')+' '+seconds(Math.max(0,f.until-g.sim.time)));
  }
  if(e.race===0&&e.type==='worker'&&e.team===g.team&&e.level<4&&e.mended)
    a.unshift('手修 '+Math.floor(e.mended)+'/54 · 满后 +120 经验');
  if((e.watch||e.lamp)&&g.sim.visible(g.team,e.x,e.y)){
    const f=e.watch||e.lamp;
    const tag=f.mode==='ward'?'护送 · 可挡 '+(2-f.extra)+' 次':f.mode==='hunt'?'巡更 · 击杀得灯':
      e.team===g.team?'得灯 · Q 追击或 M 护送':'已得灯';
    a.unshift(tag+' '+seconds(f.until-g.sim.time));
  }
  if(e.team===g.team&&e.lampDebt>g.sim.time)a.push('击杀不缩时 '+seconds(e.lampDebt-g.sim.time));
  for(const f of g.sim.floods||[]){
    const h=g.sim.get(f.source);
    if(f.done||!h||!g.sim.visible(g.team,h.x,h.y)||!g.sim.visible(g.team,f.x,f.y))continue;
    if(e===h&&f.team===g.team)a.unshift('分潮 '+seconds(f.until-g.sim.time)+' · 可横移转向');
    else if(e.team===g.team&&f.team!==g.team&&!e.air&&!e.building&&e.type!=='worker'&&
        g.sim.floodOffset(h,f,e).gap<=DATA.races[1].defs.avatar.advanced.flood.width+1e-9)
      a.unshift('分潮 '+seconds(f.until-g.sim.time)+' · 横移躲开');
  }
  const star=g.sim.zeniths?.find(f=>!f.done&&f.primary===e.id);
  if(star&&g.sim.visible(g.team,e.x,e.y)){
    const guard=g.sim.zenithCover(e,DATA.races[2].defs.avatar.advanced.zenith,g.team);
    a.unshift('孤星 '+seconds(star.until-g.sim.time)+' · '+(guard?'已有接应':e.team===g.team?'靠近普通战兵':'未见接应'));
  }
  if(e.draftUntil>g.sim.time&&e.team===g.team)a.unshift('借风 · M 移动 +40% '+seconds(e.draftUntil-g.sim.time));
  const wing=g.sim.wingcuts?.find(f=>!f.done&&f.primary===e.id);
  if(wing&&g.sim.visible(g.team,e.x,e.y))a.unshift('衔焰 '+seconds(wing.until-g.sim.time)+
    (e.team===g.team?' · 远离普通地兵':' · 暂缓集火'));
  if(e.type==='worker'&&e.race===1&&g.sim.visible(g.team,e.x,e.y)){
    if(e.team===g.team&&e.level<4)a.unshift('筑巢 · 完工 +70'+(e.scaleLearned?'':' · 首次留印 +70'));
    const f=g.sim.scaleMark(e);
    if(f)a.unshift('卷鳞留印 '+seconds(e.guardTime)+(e.team===g.team?' · 返震消耗卷鳞':' · 离开地印'));
    if(e.surgeTime&&!e.hero)a.unshift('追猎撤工 · 移速 +25% '+seconds(e.surgeTime));
  }
  if(e.paperKeeper&&e.team===g.team&&e.level<4)a.unshift('掌栈 · 向寄魂栈交货 +7 经验');
  if(e.patchUntil>g.sim.time&&e.team===g.team)a.unshift('可补栈 '+seconds(e.patchUntil-g.sim.time));
  if(e.sealUntil>g.sim.time&&g.sim.visible(g.team,e.x,e.y))a.unshift('封普攻 '+seconds(e.sealUntil-g.sim.time)+(e.silenceTime>0?' · 禁法，仍可移动':' · 仍可移动施法'));
  if(e.paperGate&&g.sim.visible(g.team,e.x,e.y))a.unshift('纸门 '+e.paperGate.targets.length+'/2 · '+seconds(e.paperGate.until-g.sim.time)+
    (e.team===g.team?' · 交货买路':' · 断货或退出圈外'));
  if(e.lotus&&g.sim.visible(g.team,e.x,e.y))a.unshift('蓄莲 '+e.lotus.extra+'/'+e.lotus.cap+' · '+seconds(e.lotus.until-g.sim.time)+
    (e.team===g.team?' · 再按 E 交盾还愿':' · 改打后排'));
  if(e.petals&&e.level<4&&e.team===g.team)a.unshift('护众经验 '+e.petals+'/3 次');
  if(e.suture)a.unshift('留针 '+seconds(e.suture.until-g.sim.time)+' · '+
    (e.team!==g.team?'拉开等针失效':e.guardTime>0?'普攻封脉或撤回复诊':'撤回国手身边复诊'));
  if(e.liftTime>0)a.unshift('换肩 · 移速 +60% '+seconds(e.liftTime));
  if(e.smokeUntil>g.sim.time)a.unshift('熏目 '+seconds(e.smokeUntil-g.sim.time)+' · 仍可对地和施法');
  if(e.bonesSpent)a.unshift('碎骨已用 · 阵亡仍可触发丧钟');
  if(e.biteUntil>g.sim.time)a.unshift('天狗普攻暂不能再禁法 '+seconds(e.biteUntil-g.sim.time));
  if(!e.air&&!e.building)for(const f of g.sim.lavaCuts||[]){
    if(f.done||!g.sim.visible(g.team,f.x,f.y))continue;
    if(f.source===e.id)a.unshift(f.ready>g.sim.time?'截流预警 · '+seconds(f.ready-g.sim.time):
      '截流 · 余 '+seconds(f.until-g.sim.time)+' · 命中 '+f.targets.length+' 人');
    else if(f.team!==e.team&&g.sim.inLava(f,e)&&!f.touched.includes(e.id))
      a.unshift(f.ready>g.sim.time?'截流预警 · '+seconds(f.ready-g.sim.time)+' · 前穿或后撤':'截流 · 离开火线');
  }
  if(e.ram&&g.sim.visible(g.team,e.x,e.y)){
    const phase=e.ram.ready>g.sim.time?'蓄力 '+(e.ram.ready-g.sim.time).toFixed(1)+' 秒':'突进中';
    a.unshift('冲关 · '+phase+(e.team===g.team?' · 移动可取消':' · 横移或挡路'));
  }else if(e.team===g.team&&e.race===0&&e.type==='titan'&&e.level<4){
    const c=g.defs.titan.brunt,n=e.brunt||0;
    a.push(n>=c.limit*c.step?'承锋 · 已得 '+c.limit*c.xp+' 经验':
      '承锋 '+n%c.step+'/'+c.step+' · '+Math.floor(n/c.step)+'/'+c.limit+' 次');
  }
  for(const f of g.sim.edicts){
    if(f.done||!g.sim.visible(g.team,e.x,e.y))continue;
    const timer='勾名 '+(f.until-g.sim.time).toFixed(1)+' 秒 · '+f.targets.length+'/2 ';
    if(e.id===f.primary)a.unshift(timer+(e.team===g.team?'退离大判 10 格':'普通兵主击'));
    else if(e.id===f.source&&e.team===g.team)a.unshift(timer+'保持视野');
    else if(e.team===g.team&&f.team===e.team&&f.targets.some(t=>t.id===e.id))a.unshift(timer+'已落笔');
  }
  for(const f of g.sim.blades){
    if(f.done||!g.sim.visible(g.team,e.x,e.y)||!g.sim.visible(g.team,f.x,f.y))continue;
    const timer='分锋 '+(f.until-g.sim.time).toFixed(1)+' 秒 · ';
    if(e.id===f.source)a.unshift(timer+'保持视野');
    else if(e.id===f.primary)a.unshift(timer+'战兵进圈挡剑');
    else if(e.team===1-f.team&&!e.building&&e.type!=='worker'&&Math.hypot(e.x-f.x,e.y-f.y)<=f.radius+1e-9)
      a.unshift(timer+'可挡剑，撤出 3 格避开');
  }
  for(const f of g.sim.eclipses){
    if(f.done||!g.sim.visible(g.team,e.x,e.y))continue;
    const timer='传啸 '+(f.until-g.sim.time).toFixed(1)+' 秒 · ';
    if(e.id===f.source)a.unshift(timer+(e.team===g.team?'保持存活':'击倒兽皇可中断'));
    else if(f.riders.includes(e.id)&&!e.hero)a.unshift(timer+(e.team===g.team?'靠近敌方法师或英雄':'法师拉开 3 格'));
  }
  for(const f of g.sim.sidereals){
    const h=g.sim.get(f.source);
    if(f.done||!h||!g.sim.visible(g.team,h.x,h.y))continue;
    const timer='换阵 '+(f.until-g.sim.time).toFixed(1)+' 秒 · ';
    if(f.team!==g.team){
      if(e===h)a.unshift(timer+'集火或禁法');
      continue;
    }
    if(e===h){
      const fresh=g.sim.siderealGroup(h,f).filter(t=>!f.riders.includes(t.id)).length;
      a.unshift(timer+(h.silenceTime?'禁法中':'新到 '+fresh+' 人'));
    }else if(e.team===f.team&&!e.building&&e.type!=='worker'&&Math.hypot(h.x-e.x,h.y-e.y)<=f.radius+1e-9)
      a.unshift(timer+(g.sim.siderealTargets(h,f).includes(e)?'可接移星':f.riders.includes(e.id)?'留队续速':'第二轮接应'));
  }
  for(const f of g.sim.finales){
    if(f.done||!g.sim.visible(g.team,f.x,f.y))continue;
    const inside=Math.hypot(e.x-f.x,e.y-f.y)<=f.radius+1e-9;
    const timer='留骨 '+seconds(f.until-g.sim.time)+' · ';
    if(f.team!==g.team&&e.team===g.team&&inside)a.unshift(timer+'快离开骨圈');
    if(f.team===g.team&&e.id===f.source)a.unshift(timer+(!g.sim.finalePartner(f)?'缺普通地兵':inside?'撤出或留阵':'接应就位'));
    if(f.team===g.team&&e.team===g.team&&inside&&!e.hero&&!e.air&&e.type!=='worker')a.unshift(timer+'留在圈内接应');
  }
  for(const f of g.sim.bulwarks)if(f.resolved==null&&f.source===e.id&&g.sim.visible(g.team,e.x,e.y)){
    const wait=g.sim.time<f.ready;
    a.unshift('担山 '+(wait?'预警 '+seconds(f.ready-g.sim.time):'余 '+(f.cap-f.targets.length)+' 次 · '+seconds(f.until-g.sim.time))+
      (e.team===g.team?' · 挡在普通地兵前':' · 绕侧或改用技能'));
  }
  for(const f of g.sim.swoops){
    const left=seconds(f.until-g.sim.time);
    if(e.id===f.source&&e.team===g.team)a.unshift('熏目 '+left+' · 侧飞形成 60° 夹角');
    if(f.marked.includes(e.id)&&g.sim.visible(g.team,e.x,e.y))
      a.unshift('熏目预警 '+left+(e.team===g.team?' · 退开或解灼烧':' · 让地兵靠近'));
  }
  if(e.breachUntil>g.sim.time)a.unshift('封垒 · 停修停火 '+seconds(e.breachUntil-g.sim.time));
  for(const f of g.sim.breaches){
    if(f.done||!g.sim.visible(g.team,f.x,f.y))continue;
    const left=seconds(f.until-g.sim.time);
    if(e.id===f.source&&e.team===g.team)a.unshift(f.name+' '+left+(f.fort?' · 等地兵击楼':' · 已拦 '+f.targets.length+'/'+f.cap));
    if(f.fort&&e.id===f.primary)a.unshift('封垒 '+left+(g.team===e.team?' · 拦下地兵':' · 普攻此楼'));
    if(!f.fort&&f.team!==e.team&&!e.air&&!e.building&&!e.wild&&e.type!=='worker'&&
        Math.hypot(f.x-e.x,f.y-e.y)<=f.radius&&!f.targets.some(t=>t.id===e.id))a.unshift('断援 '+left+' · 出圈或改打英雄');
  }
  for(const f of g.sim.pursuits){
    const left=seconds(f.until-g.sim.time);
    if(e.id===f.target)a.unshift('留影 '+left+(g.team===e.team?' · 守住原位或击退天鸢':' · 移开才会回拉'));
    if(g.team!==f.team)continue;
    const cover=g.sim.shadowAlly(g.sim.get(f.source),f,f);
    if(e.id===f.source)a.unshift('留影 '+left+' · '+(cover?g.defs[cover.type].name+'踩影中':'缺普通地面兵'));
    if(e.id===cover?.id)a.unshift('踩影中 '+left+' · 守住此地');
  }
  for(const f of g.sim.wakes){
    const left=seconds(f.until-g.sim.time),waiting=g.sim.time<f.ready;
    if(e.id===f.ally&&g.sim.visible(g.team,e.x,e.y))a.unshift('♪ 接歌 '+left+(e.team===g.team?' · 晋升中断':' · 集火打断'));
    if(e.id===f.source&&e.team===g.team){
      const singer=g.sim.wakeSinger(e);
      if(singer)a.unshift('借歌 · '+g.defs[singer.type].name+' · '+(waiting?'起调 '+seconds(f.ready-g.sim.time):'按 Q '+left+' · 顺延 '+seconds(e.cd)));
    }
  }
  for(const f of g.sim.thunders){
    if(!g.sim.visible(g.team,f.x,f.y))continue;
    const left=seconds(f.until-g.sim.time);
    if(e.id===f.source)a.unshift('分群 '+left+' · 退到队友身后可保住震波');
    else if(f.primary===e.id)a.unshift('分群震心 '+left+' · 可移动，自身不受推离');
    else if(e.team!==f.team&&!e.air&&!e.building&&e.type!=='worker'&&Math.hypot(e.x-f.x,e.y-f.y)<=f.radius)
      a.unshift('分群预警 '+left+' · 撤出震心 2.6 格');
  }
  if(e.emberUntil>g.sim.time)a.unshift('火引 '+seconds(e.emberUntil-g.sim.time)+' · 横云延伸 3 格');
  if(e.skyUntil>g.sim.time)a.unshift('横云 '+seconds(e.skyUntil-g.sim.time)+' · 普攻射程 3，技能如常');
  const convoy=e.convoy||g.sim.convoys.find(f=>f.source===e.id&&f.riders.some(r=>r.mode==='wait'));
  if(convoy){
    const target=g.sim.get(convoy.source);
    if(target&&g.sim.visible(g.team,target.x,target.y))a.unshift('接驾 '+seconds(convoy.until-g.sim.time)+' · '+
      (e.team!==g.team?'拦住慢兵':e===target?'回头靠到 2.5 格':'沿路线靠近帝辇'));
  }
  if(e.toll)a.unshift('引火 '+seconds(e.toll.until-g.sim.time)+(e.team===g.team?' · 右键点名可绕过引火':' · 自动攻击可能转向黄泉轿'));
  if(e.plume)a.unshift('接剑 '+seconds(e.plume.until-g.sim.time)+' · 余 '+(e.plume.cap-e.plume.used)+' 剑');
  if(e.starCut)a.unshift('合练 '+seconds(e.starCut.until-g.sim.time)+(e.team===g.team?' · 远离追击兵':' · 普通战兵主击可助剑魄升级'));
  const stored=g.sim.plumes.find(f=>!f.done&&f.source===e.id);
  if(stored)a.unshift('寄剑 '+seconds(stored.until-g.sim.time)+' · 余 '+(stored.cap-stored.used)+' 剑');
  if(e.brace)a.unshift(e.team===g.team?'推拒待发 · 背靠普通远程兵':'推拒待发 · 从侧后绕入');
  if(g.sim.tick<e.bracedUntil)a.unshift('推拒保护 '+seconds((e.bracedUntil-g.sim.tick)/20));
  for(const f of g.sim.bars){
    if(f.done||e.id!==f.source&&e.id!==f.ally)continue;
    const other=g.sim.get(e.id===f.source?f.ally:f.source);
    if(other&&g.sim.visible(g.team,other.x,other.y))a.unshift('合闸 '+seconds(f.until-g.sim.time)+' · '+
      (e.team===g.team?'可再拦 '+(f.cap-f.spent.length)+' 人':'停步射击或绕开'));
  }
  if(e.lure)a.unshift('离间 '+seconds(e.lure.until-g.sim.time)+' · '+(e.team===g.team?
    '与非机械队友拉开 3.5 格以上或清掉毒火再打':'补毒火，盯住 3.5 格内旁敌'));
  if(e.forget)a.unshift(e.team===g.team?'还时 · 改打英雄、用技能或先撤开':'还时 · 普攻我方普通战兵将归还战技');
  if(g.sim.forgets.some(f=>!f.done&&f.ally===e.id))
    a.unshift(e.team===g.team?'接灯中 · 暂缓晋升，准备再按 Q':'接灯中 · 击杀可打断');
  for(const f of g.sim.bolts){
    if(!g.sim.visible(g.team,f.x,f.y))continue;
    if(e.id===f.relay)a.unshift(e.team===g.team?'引雷接应 · 离落点不超过 4.5 格':'引雷接应 · 击杀可打断');
    if(e.team!==f.team&&Math.hypot(e.x-f.x,e.y-f.y)<=f.radius&&!e.building)a.unshift('惊蛰将至 · 快出雷圈');
  }
  if(e.coil)a.unshift('牵猎 · '+(e.coil.distance?'拖行中':e.team===g.team?'快解毒或拉远':'由普通地面兵接应'));
  if(g.sim.coils.some(f=>!f.done&&f.anchor===e.id&&e.team===g.team))a.unshift('牵猎接应 · 横移改变拖行方向');
  if(e.burns?.some(b=>b.power===5&&(b.element==='木'||b.element==='水')&&b.until>g.sim.tick))a.unshift('蛇毒');
  if(e.feast)a.unshift('分宴 · 阵亡落魂食 '+seconds(e.feast.until-g.sim.time));
  if(e.scraps?.length)a.unshift('抢食 · '+seconds(Math.max(...e.scraps.map(m=>m.until))-g.sim.time));
  if(e.thorn)a.unshift((g.sim.time<e.thorn.ready?'留刺预警 ':'迸棘 ')+seconds(e.thorn.until-g.sim.time));
  if(e.rainbow)a.unshift('问剑 · 余 '+(e.rainbow.limit-e.rainbow.count)+' 挡 '+seconds(e.rainbow.until-g.sim.time));
  if(e.race===0&&e.type==='vanguard'){
    const f=e.runUp;
    const progress=f&&Math.min(f.travel,Math.hypot(f.x-e.x,f.y-e.y));
    if(!f)a.unshift('冲阵就绪');
    else if(e.team===g.team)a.unshift('冲阵 '+(Math.floor(progress*10)/10)+'/'+f.distance+' 格');
    if(e.ride)a.unshift('回马 '+seconds(e.ride.until-g.sim.time));
  }
  const flight=g.sim.flights?.[e.team],incoming=g.sim.flights?.[1-e.team];
  const moon=g.sim.moons?.[e.team];
  if(moon?.source===e.id&&e.team===g.team){
    const inReach=Math.hypot(moon.x-e.x,moon.y-e.y)<=moon.reach;
    const hasRelay=inReach&&g.sim._moonLine(e,moon,moon).relay;
    a.unshift('回月 '+(moon.until-g.sim.time).toFixed(1)+' 秒 · '+(!inReach?'超距':hasRelay?'有接应':'无接应'));
  }
  if(e.turn)a.unshift('回猎 · '+seconds(e.turn.until-g.sim.time));
  if(e.passage)a.unshift('借道 '+seconds(e.passage.until-g.sim.time)+' · '+(e.team!==g.team?'封堵退路':g.sim.inPassage(e)?'穿阵中':'右键点空地'));
  if(flight?.source===e.id&&flight.until>g.sim.time)
    a.unshift('领射 '+flight.spent.length+'/'+flight.limit+' · '+seconds(flight.until-g.sim.time));
  if(incoming?.targets.includes(e.id)&&incoming.until>g.sim.time)
    a.unshift('领射目标 '+seconds(incoming.until-g.sim.time));
  if(e.returnTime>0)a.push('归剑 · 下次 Q 减 '+e.returnBonus+' 秒（余 '+seconds(e.returnTime)+'）');
  for(const [k,label] of [['guardTime','护体'],['furyTime','激励'],['burnTime','灼烧'],['weakTime','虚弱']]){
    if(e[k]>0)a.push(label+' '+seconds(e[k]));
  }
  if(zone)a.push(Lands.herbs[zone.kind].name);
  if(g.sim.onCamp(e))a.unshift(e.progress===1?'营坪 · 视野 +2':'营坪 · 施工 +50%');
  if(e.huntUntil>g.sim.time)a.unshift((e.huntReady?'逐猎 · 可截击 ':'逐猎 · 疾行 ')+seconds(e.huntUntil-g.sim.time));
  else if(e.team===g.team&&e.huntAgain>g.sim.time)a.push('逐猎冷却 '+seconds(e.huntAgain-g.sim.time));
  else if(e.inDrums&&e.team===g.team)a.push('离圈再入可逐猎');
  if(e.type==='station'&&e.progress===1){
    if(e.packAt)a.unshift('拔营中 · 受击取消');
    else if(e.team===g.team){
      if(e.race===2)a.unshift(g.sim.stations[e.team].some(b=>b!==e&&b.progress===1&&!b.packAt)?'双星联通':'单枢接力');
      if(e.race===3)a.unshift('存魂 '+e.souls.length+'/2'+(e.souls.length?' · '+seconds(e.souls[0]-g.sim.time):''));
      if(e.readyAt>g.sim.time)a.unshift('冷却 '+seconds(e.readyAt-g.sim.time));
    }
  }
  if(e.team===g.team&&!e.building){
    if(g.sim.canCounter(e))a.unshift('可反击 · A');
    if(!e.hero&&e.level>=4&&!g.sim.promoteError(e))a.unshift('可晋升 · I');
  }
  return a.filter(Boolean).join(' · ');
}
function statusLine(g,e,d,fallback){
  const state=status(g,e);
  const armor=Affinity.defense(d),attack=d.basic?' · '+d.attackType:'';
  html('state',line('guard',armor+attack)+'<b class="'+(state?'active':'')+'">'+(state||fallback)+'</b>');
  hint('state',Affinity.label(d),Affinity.hint(d)+(e.hero?'<br>英雄额外减伤 '+Affinity.heroReduction+'%，对所有伤害生效。':'')+'<br>'+fallback+(state?'<br>'+state:''));
}
const stateBar='<div class="inspectLine" data-hint="state" data-field="state"></div>';
function fighter(g,e,d){
  const own=e.team===g.team;
  mount('unit:'+e.id+':'+e.hero,()=>frame(e,meter('life','生命','heart',e.hero?'减伤 '+Affinity.heroReduction+'%':'')+meter('xp','经验','rank')+
    stats(['attack','reach','period','pace'])+stateBar,own));
  const order=actionName(e);
  const rank=e.level+' 级'+(e.hero?' · '+(e.talent?Conquest.talents[e.talent].name:'英雄'):'');
  head(e.hero?d.heroTitle:d.name,rank,own?line(e.hero?'advanced':e.air?'wing':'helm',order):'敌方单位',
    (e.hero?d.name+' · ':'')+(e.bonesSpent?'碎骨已用，阵亡不再引爆。冥契科技照常生效。':d.desc)+'<br>'+d.bodyClass+' · 碰撞半径 '+e.radius+' 格 · 视野 '+g.sim.sightRange(e)+' 格');
  health(e,!own);
  fill('xp',e.nextXp?e.xp/e.nextXp:1,e.nextXp?e.xp+' / '+e.nextXp:'已满级');
  hint('xp',rank,e.hero?d.advanced.desc:'击杀和助战可获取经验。4 级起按 I 申请晋升。'+(d.skill.craft&&e.level<4?'<br>'+d.trait:'')+(d.skill.rescueXp&&e.level<4?'<br>'+d.skill.desc:''));
  combat(g,e,d);
  stat('pace',g.sim.moveSpeed(e),'当前移速，单位为格 / 秒。基础值 '+d.speed+'。<br>'+d.bodyClass+' · 碰撞半径 '+e.radius+' 格。',d.speed);
  const standard=(e.air?'飞行':'地面')+(d.antiAir?' · 对空':' · 对地')+' · '+d.pattern;
  if(own&&e.type==='worker'&&e.order.type==='build'){
    const b=g.sim.get(e.order.target);
    if(b){
      const work=b.progress<1?'施工 '+pct(b.progress):'修缮 '+pct(b.hp/b.maxHp);
      html('state','<button data-unit="'+b.id+'">'+icon('hammer')+unitName(b)+' · '+work+'　查看工地</button>');
      hint('state',work,'点击选中正在施工或修缮的建筑。');
      return;
    }
  }
  if(own&&e.type==='worker'&&(e.carry||e.order.type==='gather')){
    const extra=e.byproduct;
    const load=e.carry?line(e.kind,'携带 '+e.carry)+(extra?line(extra.kind,' +'+extra.amount):''):
      line(e.order.kind,'采集'+resources[e.order.kind])+' '+pct(e.work/DATA.harvestTicks);
    html('state',load+'<b>'+(status(g,e)||(e.carry?e.order.type==='gather'?'运送中':'待交货':e.moving?'前往矿区':'采集中'))+'</b>');
    hint('state',Affinity.label(d),Affinity.hint(d)+'<br>工人运回主城或前哨后才会入库。');
    return;
  }
  statusLine(g,e,d,standard);
}
function jobName(q){return q.type==='research'?'研究':q.type==='upgrade'?'升级':'训练'}
function queue(e){
  let slots='';
  for(let i=0;i<5;i++){
    const q=e.queue[i];
    if(!q){slots+='<span class="vacant">'+(i+1)+'</span>';continue}
    const art=q.type==='research'?icon('book'):q.type==='upgrade'?icon('rank'):pic(e.race,q.type,0,e.team);
    slots+='<button class="queued" data-job="'+q.id+'" data-hint="slot'+i+'">'+art+'<small>'+(i+1)+'</small>'+icon('close')+'</button>';
  }
  return '<div class="inspectTask" data-hint="time">'+field('task','b')+field('eta')+'</div>'+
    '<div class="taskTrack" role="progressbar" aria-label="当前生产进度">'+field('progress','i')+'</div><div class="inspectSlots">'+slots+'</div>';
}
function workTime(sim,e,q){
  return (1-q.progress)*(q.time||sim._job(e,q).time)/sim.productionRate(e,q);
}
function production(g,e,d){
  const {sim}=g,q=e.queue[0],count=e.queue.length;
  const busy=q&&q.progress>=1-1e-8;
  const rally=e.rally?'集结点 '+Math.round(e.rally.x)+'，'+Math.round(e.rally.y):'右键地面设置集结点';
  const modes=d.trains.map((t,i)=>'QWE'[i]+' '+g.defs[t].name).join('　');
  let total=0;
  for(const [i,item] of e.queue.entries()){
    const job=sim._job(e,item),name=jobName(item)+' · '+job.name;
    total+=workTime(sim,e,item);
    const eta=busy?'出口受阻':(i?'约 ':'剩 ')+seconds(total);
    if(!i){
      text('task',name);
      text('eta',pct(item.progress)+' · '+eta);
    }
    const refund=funds(job.cost)+(job.pop?'　释放 '+icon(3)+job.pop:'');
    hint('slot'+i,(i+1)+'　'+name,(i?'等待中 · ':'')+eta+(i&&!busy?'后完成':'')+
      '<br>点击取消此项，返还 '+refund);
    root.querySelector('[data-job="'+item.id+'"]').setAttribute('aria-label','取消'+name+'，第 '+(i+1)+' 项');
  }
  if(!count){
    text('task','等待训练');text('eta',d.trains.map((_,i)=>'QWE'[i]).join(' / ')+' 招募');
  }
  fields.progress.style.width=(q?q.progress*100:0)+'%';
  fields.progress.parentElement.setAttribute('aria-valuenow',q?Math.floor(q.progress*100):0);
  fields.eta.className=busy?'blocked':'';
  hint('time','生产队列　'+count+' / 5',(busy?'请移开建筑周围的单位，腾出出兵位置。':count?'全部完成约需 '+seconds(total)+'。点击图标取消指定任务，X 取消队尾。':modes)+'<br>'+rally);
}
function siteStatus(g,e){
  const workers=g.sim.entities.filter(u=>u.team===g.team&&u.hp>0&&u.order.type==='build'&&u.order.target===e.id);
  const n=workers.filter(w=>g.sim.atSite(w,e)).length;
  return n?n+' 人施工 · 约 '+seconds((1-e.progress)/(n*g.sim.buildRate(e))):workers.length?'工人赶路中':'已停工 · 派工人续建';
}
function construction(g,e,d){
  fill('build',e.progress,pct(e.progress));
  text('task',siteStatus(g,e));
  hint('build','工事进度　'+pct(e.progress),'工人右键建筑可继续施工，多人同时施工可以加速。');
  hint('site','取消建造','拆除未完工建筑，返还 75% 费用。<br>返还 '+funds(d.cost,.75));
}
function building(g,e,d){
  const own=e.team===g.team,site=e.progress<1,prod=own&&!site&&d.trains.length;
  const keys=d.damage?['attack','reach','period','vision']:(d.supply?['supply','vision']:['vision']);
  mount('building:'+e.id+':'+site+':'+(prod?e.queue.map(q=>q.id):''),()=>frame(e,meter('life','生命','heart')+
    (site?meter('build','施工','hammer')+(own?'<div class="inspectTask">'+field('task','b')+
      '<button data-job="0" data-hint="site">'+icon('close')+'取消建造</button></div>':stateBar)
      :prod?queue(e):stats(keys)+stateBar+'<p class="inspectDesc" data-hint="portrait">'+(e.type==='station'?['合阵护体 3 秒 · 交射提前 0.65 秒','疾行 +35% · 首击减速 1.5 秒','异种接力 · 间隔 8 秒','归魂 +36 生命 · 提前普攻 0.6 秒'][e.race]:d.desc)+'</p>'),own));
  let badge=site?'建造中':own?'己方建筑':'敌方建筑',desc=d.desc+'<br>'+Affinity.hint(d);
  if(d.damage)desc+='<br>'+d.attackType+' · 攻击 '+e.damage+' · 射程 '+g.sim.attackRange(e,d)+' · 间隔 '+fmt(g.sim.attackInterval(e,d))+' 秒';
  if(own&&e.type==='base'){
    const p=g.p;
    badge=p.tier+' 级 · 英雄 '+p.heroes+'/'+p.tier+(p.heroCooldowns.length?' · '+g.sim.heroTimers(g.team)[0]+'秒':'');
  }else if(own&&DATA.races[e.race].paths[e.type])badge=['未研习','初阶','专精'][g.p.tech[e.type]];
  else if(prod)badge=e.rally?'已设集结点':'未设集结点';
  if(e.rivet&&g.sim.visible(g.team,e.x,e.y)){
    badge='架弩 · '+e.rivet.targets.length+'/2';
    desc+='<br>'+ (own?'两名普通地兵分别在楼边 5 格普攻敌方地兵引射。':'离开落点，或逼大匠离楼 6 格以上。');
  }
  if(e.breachUntil>g.sim.time){
    badge='封垒 '+seconds(e.breachUntil-g.sim.time)+' · 停修';
    desc+=' <br>当前工人常规修缮暂停。修复技能、出兵、研习和升级仍可使用。';
  }
  if(e.type==='station'&&!site){
    badge=e.packAt?'拔营 '+seconds(e.packAt/20-g.sim.time):d.style+(own?' · '+e.activations+' 次':'');
    desc+='<br>'+ (own?(e.signal?'上次触发 · '+e.signal+'<br>':'')+'单选按 R 拔营，受击会打断。':'拆除或移出范围可中断后续支援。');
  }
  if(prod)badge='<span class="largeBadge">'+badge+'</span><span class="smallBadge">队列 '+e.queue.length+'/5</span>';
  head(d.name,badge,prod?line('queue','队列 '+e.queue.length+'/5'):line('build',site?'施工中':'建筑'),desc+'<br>视野 '+g.sim.sightRange(e)+' 格');
  health(e,!own);
  if(site){
    if(own)return construction(g,e,d);
    fill('build',e.progress,pct(e.progress));
    hint('build','工事进度',pct(e.progress));
    return statusLine(g,e,d,'建造中');
  }
  if(prod)return production(g,e,d);
  if(d.damage)combat(g,e,d);
  if(fields.supply)stat('supply',d.supply,'完工提供的人口上限。');
  stat('vision',g.sim.sightRange(e),'建筑提供的视野半径，单位为格。');
  statusLine(g,e,d,d.antiAir?'精神免疫 · 对空':'精神免疫');
}
function neutral(g,e){
  if(!e.wild){
    const vein=e.rich&&Lands.veins[e.kind],name=vein?vein.name:resources[e.kind];
    const visible=g.sim.visible(g.team,e.x,e.y),locked=visible&&g.sim.guarded(e);
    const carry=Math.min(e.amount,(e.kind===2?6:14)/(locked?2:1));
    mount('node:'+e.id,()=>frame(e,meter('stock','储量','sack')+stateBar+field('yield','p')));
    head(name,vein?'伴生矿':'普通资源',line(e.kind,resources[e.kind]),'选工人右击此处开始采集。');
    fill('stock',e.amount/e.capacity,e.amount+' / '+e.capacity);
    hint('stock',name,'剩余 '+pct(e.amount/e.capacity)+' · 可在附近建造前哨就近交付。');
    const state=visible?locked?'守兽未清 · 半载':'可满载采集':'需要视野';
    html('state',line('sack',state)+(visible?'<b>每趟 '+icon(e.kind)+carry+'</b>':''));
    text('yield',vein?vein.tip+'，清场后生效。':'工人右键采集，送回主城或前哨。');
    hint('state',state,'清除守矿野怪后可恢复满载，伴生资源随工人交货。');
    return;
  }
  const grade=Lands.grades[e.grade],r=grade||Sim.beasts[e.kind],d=Affinity.unit(e);
  mount('wild:'+e.id,()=>frame(e,meter('life','生命','heart')+stats(['attack','reach','period'])+stateBar+field('loot','p')));
  head(e.name,grade?'矿区守兽':'中立守兽',line('helm','中立'),grade?'清场后恢复满载，守兽不再刷新。':WarUI.bestiary[e.kind]);
  health(e,true);combat(g,e,d);
  statusLine(g,e,d,'驻守');
  html('loot','击杀 +'+r.xp+' 经验 · 助战 +'+r.assist+(grade?'':'　'+funds(Conquest.bounties[e.kind])));
}
// Compact card badges prioritize effects that interrupt orders. The tooltip
// keeps the complete list, including simultaneous effects and skill timers.
const actions={
  assist:['支援','swords','boost'],evade:['避险','rally','danger'],recover:['警戒','hold'],return:['归位','move'],
  idle:['待命','helm'],move:['行军','move'],attackMove:['进攻','rally'],attack:['攻击','swords'],
  fight:['交战','swords','fight'],hold:['驻守','hold'],gather:['采集','sack'],build:['施工','hammer'],
  deliver:['运送','sack'],produce:['生产','queue'],ready:['就绪','check'],
  silence:['禁法','close','danger'],burn:['灼烧','skill','danger'],slow:['减速','pace','danger'],
  weak:['虚弱','swords','danger'],frost:['寒霜','timer','danger'],break:['破甲','guard','danger'],
  stunned:['失神','timer','danger'],counter:['反击','swords','boost'],guard:['护体','hold','boost'],
  surge:['疾行','pace','boost'],root:['定身','timer','danger'],
  fury:['激励','rank','boost'],promote:['晋升','advanced','boost']
};
function actionName(u){
  return actions[u.order.response?.mode]?.[0]||(u.focus?'交战':orderName[u.order.type]||'待命');
}
function memberAction(g,u){
  if(u.building)return u.progress<1?'build':u.queue.length?'produce':u.focus?'fight':'ready';
  if(u.silenceTime>0)return 'silence';
  if(u.mindLock>1)return 'stunned';
  if(u.burnTime>0)return 'burn';
  if(u.breakTime>0)return 'break';
  if(u.rootTime>0)return 'root';
  if(u.order.response)return u.order.response.mode;
  if(u.slowTime>0)return 'slow';
  if(u.hexTime>0)return 'frost';
  if(u.weakTime>0)return 'weak';
  if(u.guardTime>0)return 'guard';
  if(g.sim.canCounter(u))return 'counter';
  if(u.surgeTime>0||u.liftTime>0||u.closingTick===g.sim.tick)return 'surge';
  if(u.furyTime>0)return 'fury';
  if(!u.hero&&u.level>=4&&!g.sim.promoteError(u))return 'promote';
  if(u.focus)return 'fight';
  if(u.carry&&u.order.type==='gather')return 'deliver';
  return u.order.type;
}
function memberHint(g,u){
  const d=DATA.races[u.race].defs[u.type],q=u.queue[0];
  let note;
  if(u.building){
    note=u.progress<1?'建造 '+pct(u.progress)+' · '+siteStatus(g,u):q?
      g.sim._job(u,q).name+' · '+pct(q.progress)+' · 队列 '+u.queue.length+'/5':'已完工';
  }else{
    const skill=(key,def,cd)=>key+' '+def.name+' · '+(u.silenceTime>0?'禁法':cd>0?seconds(cd):'就绪');
    const state=status(g,u);
    note=(u.hero?d.heroTitle+' · ':'')+u.level+' 级 · '+Affinity.label(d)+' · '+
      actionName(u)+(state?'<br>'+state:'')+
      '<br>'+skill('Q',d.skill,u.wake?g.sim.songDelay(u):u.cd)+(u.hero?'<br>'+skill('E',d.advanced,u.advancedCd):'');
  }
  return '<strong>'+d.name+'　'+hp(u)+'</strong><p>'+note+'<br>点击单选并定位，Ctrl 选同类，Shift 移出。</p>';
}
function memberCard(u,i){
  const d=DATA.races[u.race].defs[u.type],name=u.hero?d.heroTitle:d.name;
  return '<button data-unit="'+u.id+'" data-hint="unit'+i+'" aria-label="选择'+name+'" class="'+(u.hero?'champion':'')+'">'+
    image(u)+'<small>'+(u.hero?icon('advanced'):'')+field('level'+i)+'</small>'+
    field('action'+i)+'<span class="memberName">'+name+'</span>'+
    '<span class="memberLife">'+field('bar'+i,'i')+field('hp'+i,'b')+'</span></button>';
}
function group(g,list){
  const n=list.length,buildings=list[0].building;
  const rowCount=n<=5?1:n<=20?2:3;
  mount('group:'+list.map(e=>e.id+(e.hero?'h':'')).join(),()=>{
    const markup='<div class="squadBody">'+
      '<div class="inspectRoster" style="--cols:'+Math.ceil(n/rowCount)+';--rows:'+rowCount+'">'+list.map(memberCard).join('')+'</div>'+
      '<div class="squadTools"><button data-wounded data-hint="wounded">'+icon('heart')+(buildings?'破损':'伤员')+'</button>'+
      overviewButton+'</div></div>';
    list.forEach((u,i)=>hints.set('unit'+i,()=>memberHint(g,u)));
    hint('wounded',buildings?'选中破损建筑':'选中伤员','筛选生命值不高于一半的对象。');
    return markup;
  });
  root.querySelector('[data-wounded]').disabled=!list.some(u=>u.hp*2<=u.maxHp);
  list.forEach((u,i)=>{
    const ratio=u.hp/u.maxHp,bar=fields['bar'+i];
    bar.style.width=ratio*100+'%';
    bar.className=ratio<=.5?'low':ratio<.75?'worn':'';
    text('hp'+i,hp(u));
    text('level'+i,u.building?u.progress<1?pct(u.progress):u.queue.length?u.queue.length+'/5':'':u.level);
    const action=fields['action'+i],key=memberAction(g,u);
    if(action.dataset.action!==key){
      const [label,symbol,tone='']=actions[key]||actions.idle;
      action.dataset.action=key;
      action.className='memberAction '+tone;
      html('action'+i,icon(symbol)+'<span>'+label+'</span>');
    }
  });
}
// Keep the list scoped to owned structures. It never pauses the match.
function updateOverview(g){
  const pending=g.sim.entities.filter(b=>b.team===g.team&&b.building&&b.hp>0&&(b.progress<1||b.queue.length));
  const ids=pending.map(b=>b.id).join();
  if(rows.dataset.ids!==ids){
    rows.dataset.ids=ids;
    rows.innerHTML=pending.map(b=>'<button data-owner="'+b.id+'">'+image(b)+'<b>'+unitName(b)+'</b><span></span><em></em><i></i></button>').join('')||
      '<p>暂无施工、训练或研究任务</p>';
    renderPics(rows);
  }
  pending.forEach((b,i)=>{
    const q=b.queue[0],button=rows.children[i],value=q?q.progress:b.progress;
    const name=q?jobName(q)+' · '+g.sim._job(b,q).name+'　'+b.queue.length+'/5':siteStatus(g,b);
    button.querySelector('span').textContent=name;
    button.querySelector('em').textContent=pct(value)+(q?value>=1-1e-8?' · 受阻':' · '+seconds(workTime(g.sim,b,q)):'');
    button.querySelector('i').style.width=value*100+'%';
  });
}
function toggle(g){
  if(!overview.hidden)return close();
  hide();
  root.querySelector('[data-overview]').setAttribute('aria-expanded','true');
  updateOverview(g);
  overview.hidden=false;
}
overview.querySelector('button').onclick=close;
document.addEventListener('pointerdown',event=>{
  if(!overview.hidden&&!event.target.closest('#productionList,[data-overview]'))close();
});
function reset(){
  close();key=null;hints.clear();fields={};delete rows.dataset.ids;rows.replaceChildren();
}
function render(g,list,empty){
  const e=list[0];
  if(!e)mount('empty',empty);
  else if(list.length>1)group(g,list);
  else if(e.team<0)neutral(g,e);
  else if(e.building)building(g,e,Affinity.unit(e));
  else fighter(g,e,Affinity.unit(e));
  if(!overview.hidden){
    const button=root.querySelector('[data-overview]');
    if(!button)close();
    else{button.setAttribute('aria-expanded','true');updateOverview(g)}
  }
  if(hover)tooltip();
}
globalThis.Inspection={render,close,toggle,reset};
})();
