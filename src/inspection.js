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
function meter(id,label,symbol){
  return '<div class="inspectMeter '+id+'" role="meter" aria-label="'+label+'" aria-valuemin="0" aria-valuemax="100" data-hint="'+id+'">'+
    field(id+'Fill','i')+line(symbol,label)+field(id,'b')+'</div>';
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
  hint('life','生命　'+hp(e),'剩余 '+pct(value)+(e.building?' · 工人右键可续建或修缮。':''));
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
  for(const [k,label] of [['guardTime','护体'],['furyTime','激励'],['burnTime','灼烧'],['weakTime','虚弱']]){
    if(e[k]>0)a.push(label+' '+seconds(e[k]));
  }
  if(zone)a.push(['驿道','泥沼','望台'][zone.kind]);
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
  hint('state',Affinity.label(d),Affinity.hint(d)+'<br>'+fallback+(state?'<br>'+state:''));
}
const stateBar='<div class="inspectLine" data-hint="state" data-field="state"></div>';
function fighter(g,e,d){
  const own=e.team===g.team;
  mount('unit:'+e.id+':'+e.hero,()=>frame(e,meter('life','生命','heart')+meter('xp','经验','rank')+
    stats(['attack','reach','period','pace'])+stateBar,own));
  const order=e.focus?'交战':orderName[e.order.type]||'待命';
  const rank=e.level+' 级'+(e.hero?' · '+(e.talent?Conquest.talents[e.talent].name:'英雄'):'');
  head(e.hero?d.heroTitle:d.name,rank,own?line(e.hero?'advanced':e.air?'wing':'helm',order):'敌方单位',
    (e.hero?d.name+' · ':'')+d.desc+'<br>'+d.bodyClass+' · 碰撞半径 '+e.radius+' 格 · 视野 '+g.sim.sightRange(e)+' 格');
  health(e,!own);
  fill('xp',e.nextXp?e.xp/e.nextXp:1,e.nextXp?e.xp+' / '+e.nextXp:'已满级');
  hint('xp',rank,e.hero?d.advanced.desc:'击杀和助战可获取经验。4 级起按 I 申请晋升。');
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
      line(e.order.kind,'采集'+resources[e.order.kind])+' '+pct(e.work/36);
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
      :prod?queue(e):stats(keys)+stateBar+'<p class="inspectDesc" data-hint="portrait">'+d.desc+'</p>'),own));
  let badge=site?'建造中':own?'己方建筑':'敌方建筑',desc=d.desc+'<br>'+Affinity.hint(d);
  if(d.damage)desc+='<br>'+d.attackType+' · 攻击 '+e.damage+' · 射程 '+g.sim.attackRange(e,d)+' · 间隔 '+fmt(g.sim.attackInterval(e,d))+' 秒';
  if(own&&e.type==='base'){
    const p=g.p;
    badge=p.tier+' 级 · 英雄 '+p.heroes+'/'+p.tier+(p.heroCooldowns.length?' · '+g.sim.heroTimers(g.team)[0]+'秒':'');
  }else if(own&&DATA.races[e.race].paths[e.type])badge=['未研习','初阶','专精'][g.p.tech[e.type]];
  else if(prod)badge=e.rally?'已设集结点':'未设集结点';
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
  idle:['待命','helm'],move:['行军','move'],attackMove:['进攻','rally'],attack:['攻击','swords'],
  fight:['交战','swords','fight'],hold:['驻守','hold'],gather:['采集','sack'],build:['施工','hammer'],
  deliver:['运送','sack'],produce:['生产','queue'],ready:['就绪','check'],
  silence:['禁法','close','danger'],burn:['灼烧','skill','danger'],slow:['减速','pace','danger'],
  weak:['虚弱','swords','danger'],frost:['寒霜','timer','danger'],break:['破甲','guard','danger'],
  stunned:['失神','timer','danger'],counter:['反击','swords','boost'],guard:['护体','hold','boost'],
  fury:['激励','rank','boost'],promote:['晋升','advanced','boost']
};
function memberAction(g,u){
  if(u.building)return u.progress<1?'build':u.queue.length?'produce':u.focus?'fight':'ready';
  if(u.silenceTime>0)return 'silence';
  if(u.mindLock>1)return 'stunned';
  if(u.burnTime>0)return 'burn';
  if(u.breakTime>0)return 'break';
  if(u.slowTime>0)return 'slow';
  if(u.hexTime>0)return 'frost';
  if(u.weakTime>0)return 'weak';
  if(u.guardTime>0)return 'guard';
  if(u.surgeTime>0||g.sim.canCounter(u))return 'counter';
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
      (u.focus?'交战':orderName[u.order.type]||'待命')+(state?'<br>'+state:'')+
      '<br>'+skill('Q',d.skill,u.cd)+(u.hero?'<br>'+skill('E',d.advanced,u.advancedCd):'');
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
