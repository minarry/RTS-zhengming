// 随军指引 · only for opt-in, single-player conquest practice.
// Observe the same game objects the HUD already shows. The advice can focus
// the camera, change selection or open a panel. Orders still come from the player.
(() => {
'use strict';
const $=id=>document.getElementById(id);
const clock=t=>[Math.floor(t/60), Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const awards=['招募战兵，占领一处据点','放战技、晋升选天赋、完成推荐初阶','达成前两星，赢下本局'];
const criteria=()=>awards.map((t,i)=>'<p><span>'+stars(i+1)+'</span>'+t+'</p>').join('');
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const closest=(ref,list)=>list.reduce((p,q)=>!p||near(ref,q)<near(ref,p)?q:p,null);
const names={
  train:'招募援军',harvest:'三路采集',outpost:'地面夺点',house:'扩充人口',
  cast:'释放战技',auto:'自动施法',compare:'兵种克制',counter:'驻守反击',
  hunt:'围猎守兽',talent:'晋升天赋',ult:'绝技号令',research:'初阶研习',
  recruits:'流派搭配',combo:'招式衔接',event:'战场异变',score:'据点计分',
  defend:'主城固守',win:'取胜之道'
};
const ids=Object.keys(names);
const schoolbook=[
  ['两名校尉并肩开抱盾。盾还在、队友受伤时让丹青医官用甘霖，受治疗的护体战兵能更快打出下一击。','让风筝斥候用破云标记部队。4 秒内派云楼舟集火，空军普攻主击和伤害战技对标记目标增伤 35%。'],
  ['豪彘先压低敌人血线，再让双首猎狼贴近。啮足命中原本已不足半血的部队，猎狼获得 3 秒护体。','鸣砂蝎先用穿心，再让九首相柳对已减速的部队用蛇瘴。此次直接伤害提高 40%。'],
  ['镜花灵先减速，再让剑魄用流星斩。击中减速或护体中的部队，剑魄能立刻普攻并获得 3 秒护体。','让月轮天女先放分光。用织梦蝶的安魂曲保护受伤的天女，套上护体时，天女的战技冷却减少 3 秒。'],
  ['研习丧钟，用傀儡伶施放牵魂。4 格内友军战兵阵亡可使牵魂冷却减少 5 秒，直接清零时触发牵魂再起。','挑灯女接敌，冥河摆渡人在 4.55 格内用渡魂。生命不足四成的友军会多回 18 点，再让夜游神追击残兵。']
];
const comboName=[['并盾反击','破云引航'],['追猎','毒沼伏击'],['借势破阵','回梦'],['牵魂再起','渡魂救急']];
const tricks=[
  '两名玄盾校尉相距不超过 2.4 格有减伤。接敌时按 Q 抱盾，让连弩手在身后射击。',
  '赤尾驳贴到 1.8 格内再用裂喉。目标生命低于四成时，物理和精神两部分的基础伤害都会翻倍。',
  '选月轮天女，右键指定敌群中间一人再按 Q。分光可弹两次。普攻是精神，打机械请换御剑客或雷音鹿。',
  '锁魂差受伤后，等敌人进入 '+DATA.races[3].defs.melee.skill.radius+' 格再按 Q 勾魄。吸取量看实际伤害，机械免疫精神。'
];
const duo=[['双盾护弩，补丹青医官','弩手守矿，云楼舟越河'],['豪彘压血，猎狼追击','巴蛇封路，相柳散毒'],['镜花灵减速，剑魄突阵','雷音鹿弹射，织梦蝶护阵'],['锁魂差留敌，巨傀断后','挑灯女牵制，摆渡人续航']];
let active=null;

function initial(g){
  return {g,startId:g.sim.serial,route:g.cfg.mentor.route==='shrine'?'shrine':'forge',at:{},stars:0,
    manual:null,fold:false,menu:false,first:{},seen:new WeakSet(),reinforced:new Set()};
}
function award(a){
  const t=a.at,has=k=>k in t;
  let value=0;
  if(has('train')&&has('outpost')){
    value=1;
    if(has('cast')&&has('talent')&&has('research'))value=has('win')?3:2;
  }
  if(value>a.stars){
    a.stars=value;
    globalThis.Chronicles?.award('practice',a.g.race,value);
  }
}
function collect(a){
  const {g,route:k,at}=a,{sim:s,team,p,defs:d,race}=g,w=s.war,record=w.stats[team];
  const mark=(id,condition)=>{if(condition&&!(id in at))at[id]=s.time};
  const own=s.entities.filter(e=>e.team===team&&e.hp>0);
  const army=own.filter(e=>!e.building&&e.type!=='worker');
  const pre=DATA.races[race],path=pre.paths[k],slot=k==='forge'?0:1;
  const find=type=>own.find(e=>e.type===type&&e.progress>=1)||own.find(e=>e.type===type);
  const base=s.get(p.base),focus=base||s.map.spawns[team];
  const house=own.find(e=>e.type==='house'&&e.id>a.startId&&e.progress<1);
  const school=find(k),barracks=find('barracks');
  const ready=army.find(e=>s.canCounter(e));
  const units=own.filter(e=>!e.building);
  const prefer=list=>list.find(e=>g.ids.length===1&&e.id===g.ids[0])||list.find(e=>d[e.type].advanced.branch===k)||list[0];
  const pending=prefer(units.filter(e=>e.hero&&!e.talent));
  const eligible=units.filter(e=>e.level>=4&&!e.hero&&!p.promoted.includes(e.type));
  const candidate=prefer(eligible.filter(e=>!s.promoteError(e)));
  const upgrading=base?.queue.find(q=>q.type==='upgrade');
  for(const e of army){
    if(e.id>a.startId)a.reinforced.add(e.id);
    mark('cast',e.cd>0);mark('ult',e.advancedCd>0);
    mark('counter',e.counterAt>0);
    mark('recruits',d[e.type].from===k);
  }
  for(const f of s.effects){
    if((f.side??f.team)!==team||a.seen.has(f))continue;
    a.seen.add(f);
    mark('ult',f.type==='advanced');
    if(f.command&&!a.call)a.call=f.label;
    if(f.unit!=='worker'&&!f.shattered){
      mark('cast',f.type==='skill');
      mark('counter',f.type==='combo'&&f.label==='反击');
      mark('combo',f.type==='combo'&&f.label===comboName[race][slot]);
    }
  }
  mark('train',a.reinforced.size);
  mark('harvest',p.gathered.every(n=>n>0));
  mark('outpost',record.captures);
  mark('house',own.some(e=>e.type==='house'&&e.id>a.startId&&e.progress>=1));
  mark('auto',army.some(e=>e.autoQ&&e.autoE));
  mark('compare',a.compared);
  mark('hunt',record.camps);
  mark('talent',record.talents);
  mark('research',p.tech[k]>=1);
  mark('defend',record.forts);
  mark('score',w.score[team]>0);
  mark('win',s.winner===team);
  const field=w.sites.filter(q=>q.kind!=='star');
  const rival=p=>p.owner!==team||p.claim>=0||p.contested;
  const point=closest(focus,field.filter(q=>q.kind==='spring'&&rival(q)))||field.find(rival)||field[0];
  const shrine=field.find(q=>q.kind==='altar'&&rival(q))||point;
  const challenged=field.find(q=>q.contested||q.claim===1-team);
  const camp=closest(focus,w.camps.filter(q=>q.alive));
  const enemy=w.score[1-team];
  const veteran=prefer(units.filter(e=>e.hero));
  const studying=own.find(b=>b.building&&b.queue?.some(q=>q.type==='research'&&q.branch===k));
  const combat=army.some(e=>e.focus||s.time-e.lastHurt<2);
  const changed=w.layout.event;
  const shortcut=()=>w.layout.passages.some(pos=>army.some(e=>!e.air&&Math.round(e.x)===pos.x&&Math.round(e.y)===pos.y));
  mark('event',record.stars||w.active&&(changed==='pulse'?w.count(team)>0:shortcut()));
  award(a);
  return {g,s,p,d,w,record,team,race,slot,k,pre,path,own,army,base,focus,house,school,barracks,ready,pending,candidate,eligible,upgrading,point,shrine,challenged,camp,enemy,veteran,studying,find,combat,changed};
}

// Mandatory objectives and practice opportunities are deliberately separate.
// Combat, a threatened home, and time-limited actions can interrupt a lesson.
// A player who queues a build, research or recruit gets a new task while waiting.
function next(a,v){
  const {s,p,w,team,base,ready,pending,army,combat,house,camp,school,studying,barracks,enemy}=v;
  const todo=id=>!(id in a.at);
  const recent=(id,seconds)=>!(id in a.first)||s.time-a.first[id]<seconds;
  if(a.manual)return a.manual;
  if(a.g.action?.type==='build')return a.g.action.what==='house'?'house':'research';
  if(base && s.time-base.lastHurt<5&&w.ready[team]<=s.time)return 'defend';
  if(ready&&todo('counter'))return 'counter';
  if((pending||v.candidate)&&todo('talent'))return 'talent';
  const training=barracks?.queue?.length>0;
  if(!training&&(!army.length||todo('outpost')&&!army.some(e=>!e.air)))return p.pop===p.cap&&p.cap<s.popLimit&&!house?'house':'train';
  if(combat&&todo('cast'))return 'cast';
  if(combat&&v.veteran&&todo('ult'))return 'ult';
  if(enemy>=w.limit-80&&w.count(1-team)>=2)return 'score';
  if(!house&&p.cap<s.popLimit&&p.pop+2>=p.cap)return 'house';
  if(todo('train')&&!training)return 'train';
  if(todo('outpost'))return 'outpost';
  if(todo('event')&&(w.active&&w.until-s.time>12||!w.active&&w.until-s.time<18))return 'event';
  if(!todo('research')&&todo('recruits')&&school?.progress===1&&!school.queue.length&&recent('recruits',25))return 'recruits';
  if(todo('cast')&&camp&&army.length>=4&&todo('hunt')&&recent('hunt',28))return 'hunt';
  if(todo('score')&&w.count(team)<2&&s.time>=65&&recent('score',20))return 'score';
  if(todo('research')&&!studying&&!v.upgrading&&s.time>=44&&recent('research',28))return 'research';
  const opportunities=[['harvest',s.time>20],['hunt',camp&&army.length>=4],['auto',army.length>0],
    ['compare',true],['house',!house&&p.cap<s.popLimit],['counter',combat],['combo',!todo('recruits')],['ult',v.veteran]];
  for(const [key,possible]of opportunities)if(todo(key)&&possible&&recent(key,16))return key;
  if(todo('research')&&!studying&&!v.upgrading)return 'research';
  if(todo('talent')&&camp)return 'hunt';
  if(todo('score')&&w.count(team)<2)return 'score';
  if(army.length<6&&!training&&p.pop<p.cap)return 'train';
  return 'win';
}

function describe(id,a,v){
  const {g,s,p,d,w,team,race,slot,k,pre,path,own,army,base,focus,house,school,barracks,
    ready,pending,candidate,eligible,upgrading,point,shrine,challenged,camp,veteran,studying,find,changed}=v;
  const [guard,elite]=d[k].trains,selected=g.ids.map(x=>s.get(x)).filter(e=>e?.team===team);
  const view=(body,action,detail,highlight)=>({id,body,action,detail,highlight});
  const jump=(body,label,pt,highlight)=>view(body,pt?label:null,pt&&{pt},highlight);
  const pick=(body,label,e,highlight)=>view(body,e?label:null,e&&{e},highlight);
  const quick=(body,mode,label,highlight)=>view(body,label,{quick:mode},highlight);
  const open=(body,label,el)=>view(body,label,{el},'#'+el);
  const trained=army.some(e=>e.type==='ranged');
  const atCapacity=p.pop>=p.cap;
  const highlight=(kind,what)=>'#orders [data-idx="'+g.items?.findIndex(q=>q.type===kind&&(!what||q.what===what))+'"]';
  const has=(t)=>selected.some(e=>e.type===t);
  const hasFighter=selected.some(e=>!e.building&&e.type!=='worker');
  const mark='#shortcuts [data-k="army"]';
  const panel='#atlasToggle';
  const workers=own.filter(e=>e.type==='worker');
  const resourceNames=['金矿','灵木',pre.resource];
  const supplyHint=()=>{
    if(p.cap>=s.popLimit)return view('本局人口上限为 '+s.popLimit+'。保住老兵，先通过 F4 研究科技或推进前线。','打开科技',{el:'strategy'},'#strategy');
    const added=Math.min(d.house.supply,s.popLimit-p.cap);
    if(house)return pick(d.house.name+'正在施工。工人离开时，选工人右击工地可续建。完工后增加 '+added+' 人口。','定位工地',house);
    if(!workers.length)return pick('选中主城，按 Q 补充工人。若人口已满，可以取消未出队的训练任务。','选主城',base);
    return quick('当前 '+p.pop+' / '+p.cap+' 人口。按 F1 选工人，按 B 后左击平地建'+d.house.name+'，完工增加 '+added+' 人口。','worker','选工人',has('worker')?highlight('build','house'):'#shortcuts [data-k="worker"]');
  };
  const harvest=(kind)=>{
    const node=closest(focus,s.entities.filter(e=>e.type==='node'&&e.kind===kind&&e.amount>0&&s.visible(team,e.x,e.y)));
    if(!node)return open('附近没有可见的'+['金矿','灵木','地脉'][kind]+'。按 Tab 切到地形资源，派兵探路，再让工人前往。','查看资源','atlasToggle');
    if(!workers.length)return pick('选主城按 Q 训练工人，完成后右键矿点开始采集。','选主城',base);
    const detail='按 F1 选工人，右击'+['金矿','灵木','地脉'][kind]+'。地脉会转成'+pre.resource+'。'+pre.bonus;
    return jump(detail,'定位'+['金矿','灵木','地脉'][kind],node,'#wallet');
  };
  const missing=cost=>cost.findIndex((num,i)=>num>p.res[i]);
  const upgrade=reason=>{
    const project=DATA.upgrades[p.tier-1];
    if(!project)return view('主城已达三级，最多同时在场 3 名英雄。阵亡 30 秒后可由其他兵种补位。');
    if(upgrading)return pick(project.name+'升级已排队，进度 '+Math.floor(upgrading.progress*100)+'%。升级占用主城训练队列，完成后英雄名额增至 '+upgrading.level+'。','选主城',base);
    const j=missing(project.cost);
    if(j>=0){
      const hint=harvest(j);
      hint.body=project.name+'还缺 '+Math.ceil(project.cost[j]-p.res[j])+' '+resourceNames[j]+'。'+hint.body;
      return hint;
    }
    return pick(reason+'空格选主城，按 U 升至'+project.name+'。耗时 '+project.time+' 秒，占用训练队列，英雄名额增至 '+(p.tier+1)+'。','选主城',base,has('base')?highlight('upgrade'):'#shortcuts [data-k="base"]');
  };
  if(g.action?.type==='build'&&!a.manual)return view('左击有效的空地放置'+d[g.action.what].name+'，右键取消。靠近主城但尽量让出采集通道。','回到主城',{pt:focus},'#buildhint');
  switch(id){
    case 'train':{
      if(atCapacity)return supplyHint();
      if(!barracks)return quick('主力兵营已损失。F1 选工人，按 Z 再左击空地重建'+d.barracks.name+'。','worker','选工人');
      if(barracks.progress<1)return jump('兵营还在施工。按 F1 选工人，右击工地可继续建造。','定位工地',barracks);
      if(barracks.queue.length)return pick('训练需要时间。可右击地面设置集结点，或按 F2 率现有部队先走。','选兵营',barracks);
      const ask=trained&&army.filter(e=>!e.air&&d[e.type].range<2).length<2?'melee':'ranged';
      const job=missing(d[ask].cost)===-1?ask:missing(d.melee.cost)===-1?'melee':ask;
      const short=missing(d[job].cost);
      if(short>=0)return harvest(short);
      return pick((has('barracks')?'兵营已选中':'点选'+d.barracks.name)+'，按 '+(job==='melee'?'Q':'W')+' 训练'+d[job].name+'。'+(job==='melee'?'地面战兵可占点。':'用远程掩护前排。')+'工人已在采集。','选兵营',barracks,has('barracks')?highlight('train',job):null);
    }
    case 'harvest':{
      const l=p.gathered.findIndex(q=>!q);
      if(l>=0)return harvest(l);
      return quick('已交付 '+p.gathered.map((v,i)=>v+' '+resourceNames[i]).join('、')+'。F1 选工人，右键矿点可调整分工。'+pre.bonus,'worker','选工人','#wallet');
    }
    case 'house':return supplyHint();
    case 'outpost':{
      if(!point)return view('本图没有可争夺的据点，主力直接攻击敌方主城。');
      const close=army.filter(e=>!e.air&&near(e,point)<=point.radius).length;
      const note=close?(point.contested?'双方都在圈内，先击退敌军。':'圈内有 '+close+' 名地面兵，继续停留到占领完成。'):'按 F2 选全军，再右击上方高亮的「'+(point.kind==='altar'?'坛':'泉')+'」。';
      return jump(note+'单人 9 秒，三人约 5 秒。空军和工人不能夺点。','定位'+point.name,point,hasFighter?'#warBar [data-site="'+w.sites.indexOf(point)+'"]':mark);
    }
    case 'cast':return quick('选战兵，接敌按 Q。'+tricks[race],'army','选全军',hasFighter?highlight('skill'):mark);
    case 'auto':{
      const hasQ=army.some(e=>e.autoQ);
      return quick('选中战兵，按 D 切换自动战技，F 预设自动英雄技，晋升后生效。部分战技默认自动。'+(hasQ?'可右击技能按钮切换。':'自动开启后仍能手动放招。'),'army','选全军',hasFighter?highlight(hasQ?'advanced':'skill'):mark);
    }
    case 'compare':return open('按 K 对照普攻、Q、E 的预计伤害。机械和建筑免疫精神。打机械优先元素，攻建筑优先物理，混合技分开计算。','查看克制','matchups');
    case 'counter':{
      if(ready)return pick('现在可反击！点下方按钮选中战兵，按 A 再左击前方。也可右击敌人，下次普攻提前，移速和攻速短时提高。','选反击战兵',ready,highlight('attackMove'));
      return quick('接敌时按 H 原地驻守满 2 秒。驻守中最近 4 秒受过伤，头顶会亮起「可反击」。再按 A 左击前方，冷却 18 秒。','army','选全军',hasFighter?highlight('hold'):mark);
    }
    case 'hunt':{
      if(!camp)return open('兽营暂时空了。镇山犀倒下 3 分钟后赤羽鸾接管，04:00 玄渊蛟现身。也可以通过击败敌军升级。','查看营地','atlasToggle');
      const title=Conquest.creature[camp.kind];
      return jump((camp.kind===2?'玄渊蛟会连锁雷击，带足兵力，分散接近。':'集结四五名战兵。')+'F2 选全军，定位后右击守兽。附近 8 格战兵共享助攻经验，按 R 撤回半血伤兵。','定位'+title,camp,hasFighter?null:mark);
    }
    case 'talent':{
      if(!pending){
        if(candidate){
          const title=d[candidate.type].name,path=pre.paths[d[candidate.type].advanced.branch];
          return pick('按 I 选 '+candidate.level+' 级'+title+'并确认晋升，再按 L 选天赋。解锁'+path.name+'「'+path.call.name+'」号令。在场英雄 '+p.heroes+'/'+p.tier+'，同兵种全局仅一次。','选'+title,candidate,highlight('promote'));
        }
        if(p.heroCooldowns.length&&!s.openHeroSlots(team))return view('还需 '+s.heroTimers(team)[0]+' 秒恢复一个英雄席位。提前准备其他兵种的 4 级老兵，届时按 I 晋升。');
        if(p.heroes===3)return view('已有 3 名英雄在场。按 R 撤回生命不超过一半的伤员。阵亡 30 秒后可由其他兵种补位。');
        if(p.heroes>=p.tier&&eligible.length)return upgrade('英雄名额已满。');
        return quick('击败守兽和敌军，保住老兵。4 级起按 I 晋升，回满生命并常驻减伤 30%。L 选天赋。同兵种全局仅一次，名额随主城等级增至 3 个。','army','选全军',mark);
      }
      const title=d[pending.type].name;
      return open(title+'已晋升。按 L 选择'+(d[pending.type].range>2?'破军，提高伤害并延长远程普攻射程。':'金身减少承伤，或选统御提高周围友军攻速。')+'每名英雄只能选一次。','学习天赋','learnTalent');
    }
    case 'ult':{
      if(!veteran)return quick('4 级起按 I 晋升。释放 E 会自动发令。'+path.name+'初阶增强「'+path.call.name+'」，专精扩大范围和人数。','army','选全军',mark);
      const act=d[veteran.type].advanced;
      const branch=pre.paths[act.branch],rank=p.tech[act.branch],call=branch.call;
      const scope=race===1&&act.branch==='shrine'?'名可见敌兵':'名己方战兵（含自己）';
      const range=DATA.orderRange(act,rank),radius=act.centerLabel+' '+range.radius+' 格内最多 '+range.cap;
      return pick('选'+d[veteran.type].name+'按 E「'+act.name+'」，联动'+branch.name+'号令「'+call.name+'」。'+radius+scope+'，'+act.orderEffect[rank?1:0]+'。','选英雄',veteran,highlight('advanced'));
    }
    case 'research':{
      if(p.tier<2)return upgrade('流派建筑和初阶研习需要二级主城。');
      if(studying)return open(path.name+'正在研习。先修完这支再排另一支初阶，耗时减半。两路二阶只能选其一。','看进度','strategy');
      if(p.tech[k])return open(path.levels[0].name+'已生效，增强「'+path.call.name+'」号令。兼修另一路初阶耗时减半。升至三级主城并建成'+d.relic.name+'后仅能专精一支。','看专精','strategy');
      const need=t=>find(t)?(find(t).progress<1?t:null):d[t].requires.map(need).find(Boolean)||t;
      const step=need(k);
      if(step&&find(step))return jump(d[step].name+'正在施工。完工后再按 F4 继续推进'+path.name+'。工人若离开，选工人右击工地续建。','定位工地',find(step));
      const price=step?d[step].cost:path.levels[0].cost;
      const j=missing(price);
      if(j>=0){
        const hint=harvest(j);
        hint.body='研习'+path.name+'还缺 '+Math.ceil(price[j]-p.res[j])+' '+resourceNames[j]+'。'+hint.body;
        return hint;
      }
      return open(step?'按 F4 找到「'+path.name+'」，点建造'+d[step].name+'，回到战场左击平地。依次补齐前置建筑。':'按 F4 在「'+path.name+'」点研习，也可选中'+d[k].name+'按 D 研究'+path.levels[0].name+'。','打开科技','strategy');
    }
    case 'recruits':{
      if(p.tier<2)return upgrade('流派兵种需要二级主城。');
      if(!school||school.progress!==1)return open('先按 F4 建成'+d[k].name+'。'+path.desc,'打开科技','strategy');
      if(atCapacity)return supplyHint();
      return pick('选'+d[k].name+'，按 Q 训练'+d[guard].name+'。初阶完成且主城三级后按 W 训练'+d[elite].name+'。'+duo[race][slot]+'。','选'+d[k].name,school,has(k)?highlight('train',guard):null);
    }
    case 'combo':return open(schoolbook[race][slot],'看科技路线','strategy');
    case 'score':{
      const urgent=w.count(1-team)>=2&&w.score[1-team]>=w.limit-80;
      const t=urgent?fieldTarget():challenged||shrine;
      function fieldTarget(){return closest(focus,w.sites.filter(e=>e.owner===1-team&&!e.contested&&e.claim<0))||shrine}
      return jump((urgent?'敌军快赢了，冲进敌方据点打断计分。':'01:30 后控制两处每秒 +1 威望，三处 +2。')+'地面战兵进圈，争夺时暂停该点计分。按 Tab 全图派兵。',t?'定位'+t.name:'',t,panel);
    }
    case 'event':{
      const t=(changed==='meteor'?(w.sites.find(e=>e.kind==='star')||w.forecast):changed==='pulse'?shrine:closest(focus,w.layout.passages));
      const taken=changed==='meteor'&&w.active&&!w.sites.some(e=>e.kind==='star');
      const body=taken?'本轮星陨已取，下轮前可在 Tab 查看新落点。':w.eventName+(w.active?'还剩 ':'距开启 ')+clock(Math.max(0,Math.ceil(w.until-s.time)))+'。'+w.eventTip;
      return taken?open(body,'查看全图','atlasToggle'):jump(body,'定位事件',t,'#warClock');
    }
    case 'defend':return pick('按空格返回主城，选中主城按 D 固守。20 秒内主城减伤 60%，附近部队每秒恢复 6 生命，冷却 150 秒。','选主城',base,has('base')?highlight('fortify'):'#shortcuts [data-k="base"]');
    case 'win':return open('先得 '+w.limit+' 威望或摧毁敌方主城即可获胜。'+(w.count(team)>=2?'守住两处，少量兵力巡查另一侧。主城受袭时空格再按 D 固守。':'偏好正面进攻就带物理部队破城。也可派地面战兵抢回两处据点。'),'查看全图','atlasToggle');
  }
}

function highlight(a,selector){
  const el=selector&&document.querySelector(selector);
  if(el===a.focused)return;
  a.focused?.classList.remove('mentorFocus');
  el?.classList.add('mentorFocus');
  a.focused=el;
}
function runAction(a,detail){
  if(!detail||!a.g.active())return;
  const {g,ops}=a;
  if(detail.el){$(detail.el)?.click();return}
  if(detail.quick){ops.quick?.(detail.quick,true);return}
  if(detail.e){
    const e=g.sim.get(detail.e.id);
    if(!e||e.team!==g.team||e.hp<=0)return;
    if(ops.choose){ops.choose([e],true);return}
  }
  const p=detail.pt||detail.e;
  if(p){
    g.scene.center(p);
    g.scene.pings.push({x:p.x,y:p.y,t:g.sim.time,c:'#ffda80'});
  }
}
function openGuide(a,id){
  a.menu=false;a.fold=false;
  a.manual=id||null;
  refresh(a.g);
}
function handle(a,btn){
  const act=btn.dataset.mentor;
  if(act==='act')return runAction(a,a.current?.detail);
  if(act==='fold'){a.fold=!a.fold;a.menu=false}
  else if(act==='menu'){a.menu=!a.menu;a.fold=false}
  else if(act==='auto')return openGuide(a);
  else if(act==='next'||act==='prev'){
    const index=(ids.indexOf(a.current.id)+(act==='next'?1:-1)+ids.length)%ids.length;
    return openGuide(a,ids[index]);
  }else if(act?.startsWith('pick.'))return openGuide(a,act.slice(5));
  refresh(a.g);
}
function start(g,ops={}){
  clear();
  if(!g?.cfg.mentor||!g.sim.war||g.net)return;
  const a=active=initial(g);
  a.ops=ops;
  const panel=document.createElement('aside');panel.id='mentorGuide';
  panel.setAttribute('aria-label','随军指引');
  panel.innerHTML='<header><button data-mentor="menu" title="查看目标与评星条件"></button><button data-mentor="fold"></button></header>'+
    '<section><div class="mtStep"><strong></strong><small></small></div>'+
      '<p class="mtTip"></p><button data-mentor="act"></button><div class="mtGoal"></div>'+
      '<footer><button data-mentor="prev" title="上一课">‹</button><button data-mentor="menu">目录</button>'+
        '<button data-mentor="auto" title="按当前局势推荐下一步">自动跟随</button><button data-mentor="next" title="下一课">跳过 ›</button></footer></section>'+
    '<div class="mtIndex" hidden><div class="mtRules">'+criteria()+'</div>'+
      '<div class="mtLinks">'+ids.map(k=>'<button data-mentor="pick.'+k+'"></button>').join('')+'</div>'+
      '<button data-mentor="auto">恢复自动跟随</button></div>';
  a.el=panel;$('arena').append(panel);
  a.button=key=>panel.querySelector('[data-mentor="'+key+'"]');
  a.heading=panel.querySelector('strong');
  a.index=panel.querySelector('.mtIndex');
  a.tip=panel.querySelector('.mtTip');
  a.number=panel.querySelector('small');
  a.goal=panel.querySelector('.mtGoal');
  a.lesson=panel.querySelector('section');
  panel.onclick=e=>{const b=e.target.closest('button');if(b&&g.active())handle(a,b)};
  // Matchups pauses single-player frames, so watch the panel rather than
  // counting a key press that might not have been an accepted action.
  a.watch=new MutationObserver(()=>{
    if(!a.compared&&$('duel')&&!$('shade').hidden)a.compared=true;
  });
  a.watch.observe($('panel'),{childList:true});
  refresh(g);
}
function put(el,str){if(el.textContent!==str)el.textContent=str}
function tipKeys(el,str){
  if(el.textContent===str)return;
  el.replaceChildren(...str.split(/(\b(?:Tab|F[1-4]|[A-Z])\b|空格)/g).map((part,i)=>{
    if(!(i%2))return part;
    const key=document.createElement('kbd');key.textContent=part;return key;
  }));
}
function refresh(g){
  const a=active;
  if(!a||g!==a.g||g.ended)return;
  const v=collect(a),id=next(a,v),done=id in a.at;
  const row=describe(id,a,v);
  if(!a.manual&&!a.fold&&!a.menu)a.first[id]??=v.s.time;
  const newLesson=a.current?.id!==id;
  a.current=row;
  const b=a.button,mark=stars(a.stars),path=v.path.name;
  put(b('menu'),'随军指引 · '+path+'　'+mark+(a.menu?'　▴':'　▾'));
  b('menu').setAttribute('aria-expanded',String(a.menu));
  b('menu').title=a.menu?'返回当前指引':'查看目标与评星条件';
  const fold=b('fold');
  put(fold,a.fold?'＋':'−');
  fold.title=a.fold?'展开指引':'收起指引';fold.setAttribute('aria-label',fold.title);
  a.el.classList.toggle('mtFold',a.fold);
  a.index.hidden=!a.menu;a.lesson.hidden=a.menu||a.fold;
  if(newLesson)a.tip.scrollTop=0;
  highlight(a,a.fold||a.menu?null:row.highlight);
  if(a.fold)return;
  if(a.menu){
    for(const k of ids){
      const link=b('pick.'+k);
      link.classList.toggle('mtDone',k in a.at);
      link.classList.toggle('mtHere',id===k);
      put(link,(k in a.at?'✓ ':'')+names[k]);
    }
    return;
  }
  put(a.heading,(done?'✓ ':'')+names[id]);
  put(a.number,String(ids.indexOf(id)+1).padStart(2,'0')+' / '+ids.length);
  tipKeys(a.tip,row.body);
  b('act').hidden=!row.action;put(b('act'),row.action||'');
  const part=(key,text)=>(key in a.at?'✓':'')+text;
  const nextStar=['一星　'+part('train','练兵')+'、'+part('outpost','夺点'),
    '二星　'+part('cast','战技')+'、'+part('talent','天赋')+'、'+part('research',path+'初阶'),
    '三星　赢下本局','三星达成'][a.stars];
  put(a.goal,nextStar);
  b('auto').classList.toggle('mtOn',!a.manual);
  put(b('auto'),a.manual?'恢复跟随':'自动跟随');
}
function clear(){
  if(!active)return;
  active.watch.disconnect();
  highlight(active,null);
  active.el.remove();
  active=null;
}
function report(g){
  if(!active||g!==active.g)return '';
  const a=active,v=collect(a),t=a.at;
  const note=!('train' in t)?'开局选'+v.d.barracks.name+'按 W，先补一名能对空的远程战兵。':
    !('outpost' in t)?'先按 F2，再按 Tab，让地面战兵拿下近处灵泉。':
    !('cast' in t)?tricks[v.race]:
    !('talent' in t)?(v.p.heroes?'晋升后立即按 L 选天赋。英雄阵亡 30 秒后，其他兵种的老兵可补位。':'带四五名战兵围猎，R 让伤兵回撤。练到 4 级按 I 确认晋升，再按 L 选天赋。'):
    !('research' in t)?'空格选主城，按 U 升二级。F4 建成'+v.d[v.k].name+'，研习「'+v.path.levels[0].name+'」。':
    !('ult' in t)?'把晋升的'+v.d[v.k==='forge'?'melee':'ranged'].name+'带到战场，按 E 释放绝技并发出「'+v.path.call.name+'」号令。'+v.path.call.effect+'。':
    !('score' in t)&&!('win' in t)?'留地面兵守泉，分出一队争夺中央坛。对手将赢时冲进圈打断计分。':
    !('combo' in t)?schoolbook[v.race][v.slot]:
    !('counter' in t)?'守住据点等敌军先出手。驻守满 2 秒、受伤后 4 秒内按 A 进攻，抢出反击。':
    '试试兼修 '+v.pre.paths[v.k==='forge'?'shrine':'forge'].name+' 初阶，先完成一路再排第二路，耗时减半。';
  const log=Object.entries(t).sort((a,b)=>a[1]-b[1]).map(([id,time])=>'<span><time>'+clock(time)+'</time>'+names[id]+'</span>').join('');
  const html='<section class="mentorReport"><b>随军实战 · '+v.path.name+'　'+stars(a.stars)+'</b><p>下一局　'+UI.esc(note)+'</p>'+
    '<div class="mtRules">'+criteria()+'</div>'+
    '<details><summary>训练记录　'+Object.keys(t).length+' / '+ids.length+'</summary>'+
    '<p class="mtStats"><span>主城 '+v.p.tier+' 级</span><span>在场英雄 '+v.p.heroes+'/'+v.p.tier+'</span>'+
    '<span>累计晋升 '+v.p.promoted.length+'</span>'+(a.call?'<span>首次号令 · '+UI.esc(a.call)+'</span>':'')+'</p>'+
    '<div class="mtLog">'+log+'</div></details></section>';
  clear();
  return html;
}
globalThis.Mentor={start,refresh,report,clear};
})();

