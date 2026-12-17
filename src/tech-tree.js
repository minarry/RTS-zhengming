// Technology atlas. Costs, producers, prerequisites and spells come from the
// same definitions as Sim. Resource use and hero bonuses are separate from
// hard requirements: paying soul fire is not a reason to build a well.
(() => {
'use strict';
const schools=['forge','shrine'];
const other=key=>key==='forge'?'shrine':'forge';
const types={building:'建筑',unit:'兵种',study:'研究',age:'升本',resource:'资源',supply:'人口',hero:'英雄'};
const resources=r=>['金矿','灵木',r.resource];
const zero=()=>[0,0,0];
const tierName=n=>n===1?'一级主城':DATA.upgrades[n-2].name;

function graph(index){
  const race=DATA.races[index],{defs,paths}=race,nodes=new Map();
  const add=(id,kind,tier,d,edges=[],extra={})=>{
    const node={id,kind,tier,name:d.name,d,cost:d.cost||zero(),time:d.time||0,edges,next:[],...extra};
    nodes.set(id,node);
    return node;
  };
  const gate=tier=>tier>1?[[`tier${tier}`,'主城']]:[];
  for(const [id,d] of Object.entries(defs)){
    const edges=[];
    if(d.from)edges.push([d.from,'训练']);
    if(d.building&&id!=='base')edges.push(['worker','建造']);
    edges.push(...gate(d.tier),...d.requires.map(t=>[t,'需建成']));
    if(d.tech)edges.push([d.tech.join(''),'需研习']);
    const tier=Math.max(d.tier||1,defs[d.from]?.tier||1);
    add(id,d.building?'building':'unit',tier,d,edges);
  }
  DATA.upgrades.forEach((d,i)=>add('tier'+(i+2),'age',i+2,d,[[i?'tier'+(i+1):'base','升级自']]));
  for(const key of schools){
    paths[key].levels.forEach((d,i)=>{
      const edges=[[key,'研习处'],...gate(i+2)];
      if(i)edges.push([key+'1','需研习'],['relic','需建成']);
      add(key+(i+1),'study',i+2,d,edges,{branch:key,level:i+1,exclusive:i?other(key)+'2':null});
    });
  }
  resources(race).forEach((name,i)=>add('res'+i,'resource',0,{name},[],{material:i}));
  add('supply','supply',0,{name:'人口供给'});
  add('heroes','hero',0,{name:'英雄晋升'});
  for(const n of nodes.values()){
    for(const [id,role] of n.edges)nodes.get(id).next.push([n.id,role]);
    const d=n.d,branch=n.branch||d.advanced?.branch;
    const text=[n.name,types[n.kind],d.style,d.trait,d.desc,d.heroTitle,d.attackType,
      d.category,d.armor,d.element&&d.element+'灵体',d.attackElement&&d.attackElement+'元素',
      d.skill?.parts?.mental||d.advanced?.parts?.mental?'精神':'',d.air?'空军':'',d.antiAir?'对空':'',d.pattern,d.reachClass,
      d.skill?.name,d.advanced?.name,d.advanced?.signature?.name,d.advanced?.tactic?.name,
      paths[branch]?.call.name,paths[n.branch||n.id]?.name,n.id==='res2'?'地脉':'',n.kind==='study'?n.level===1?'初阶':'专精':''];
    n.terms=text.filter(Boolean).join(' ').toLowerCase();
  }
  // Topological order, counting a shared prerequisite only once. An existing
  // producer may still train even if a prerequisite used to build it was lost.
  function chain(id,skip=()=>false){
    const seen=new Set(),result=[];
    function visit(key){
      if(seen.has(key)||skip(key))return;
      seen.add(key);
      const n=nodes.get(key);
      n.edges.forEach(([p])=>visit(p));
      result.push(n);
    }
    visit(id);
    return result;
  }
  return {index,race,nodes,chain};
}

// Only inspect our own side. An offline guide assumes a normal starting base,
// worker, house and barracks. A queued project is already paid, not completed.
function snapshot(g,player,sim){
  const mine=player?.race===g.index?player:null;
  const team=mine&&sim?sim.players.indexOf(mine):-1,live=team>=0;
  const built={},pending={},queue={},counts={};
  if(!live)for(const id of ['base','house','barracks','worker'])built[id]=1;
  else for(const u of sim.entities){
    if(u.team!==team||u.hp<=0)continue;
    if(u.building){
      counts[u.type]=(counts[u.type]||0)+1;
      if(u.progress<1){pending[u.type]='在建';continue}
      for(const q of u.queue){
        if(q.type==='research'){
          const id=q.branch+q.level;
          pending[id]='研习中';
          queue[id]=q.time;
        }else if(q.type==='upgrade')pending['tier'+q.level]='升级中';
        else if(q.type==='worker')pending.worker='训练中';
      }
    }
    if(u.building||u.type==='worker')built[u.type]=(built[u.type]||0)+1;
  }
  const tier=mine?.tier||1;
  for(let i=2;i<=tier;i++)built['tier'+i]=1;
  for(const k of schools)for(let i=1;i<=(mine?.tech?.[k]||0);i++)built[k+i]=1;
  return {live,tier,built,pending,counts,queue,pop:mine?.pop,cap:mine?.cap,limit:live?sim.popLimit:DATA.population.defaultLimit,
    stock:live?mine.res.map(Math.floor):null,heroes:mine?.heroes,cooldowns:mine?.heroCooldowns?.length||0};
}

function blocked(g,n,state){
  if(!n.exclusive)return '';
  const x=g.nodes.get(n.exclusive).name;
  return state.built[n.exclusive]?'已专精「'+x+'」，本局锁定':
    state.pending[n.exclusive]?'「'+x+'」已占用专精席位，取消排队后可改选':'';
}

function plan(g,id,state){
  const target=g.nodes.get(id),{built,pending}=state;
  const paid=key=>!!(built[key]||pending[key]);
  const route=g.chain(id);
  const steps=g.chain(id,key=>paid(key)&&!(key===id&&target.kind==='unit'));
  const cost=zero();
  for(const n of steps)n.cost.forEach((v,i)=>cost[i]+=v);
  const missing=state.stock?cost.map((v,i)=>Math.max(0,v-state.stock[i])):null;
  return {route,steps,cost,missing,lock:blocked(g,target,state)};
}

function duration(n,state){
  if(state.queue[n.id])return state.queue[n.id];
  if(n.level===1&&!state.built[n.id]&&state.built[other(n.branch)+'1'])return n.time/2;
  return n.time;
}

const artKey=n=>n.kind==='age'?'base':n.branch||n.id;
const picture=(g,n,hero=false)=>n.kind==='resource'?UI.pic(g.index,'node',n.material):
  UI.pic(g.index,n.kind==='hero'?'melee':n.kind==='supply'?'house':artKey(n),0,0,hero||n.kind==='hero');
const jump=(id,text,cls='')=>`<button class="ttJump ${cls}" data-go="${id}">${text}</button>`;
const link=(g,id)=>jump(id,g.nodes.get(id).name);
const otherLinks=(g,list)=>list.map(id=>link(g,id)).join('');
const caption=(s,t)=>`<div class="ttText"><strong>${s}</strong>${t?'<small>'+t+'</small>':''}</div>`;
const section=(name,content)=>content?`<section class="ttPart"><h4>${name}</h4>${content}</section>`:'';
const note=text=>text?`<p class="ttCopy">${text}</p>`:'';
const tag=(label,cls='')=>`<span class="ttFlag ${cls}">${label}</span>`;
const label=n=>n.kind==='study'?(n.level===1?'初阶':'专精'):types[n.kind];
function price(g,cost){
  return cost.map((amount,i)=>amount?jump('res'+i,icon(i)+amount,'ttCoin'):'').join('');
}
function status(g,n,s){
  if(s.built[n.id]&&n.kind!=='unit')return s.live?n.kind==='building'?'已建成':'已完成':'开局已有';
  if(s.pending[n.id]&&n.kind!=='unit')return s.pending[n.id];
  if(blocked(g,n,s))return s.pending[n.exclusive]?'已占位':'已封锁';
  return '';
}
function graphBoard(g,s){
  const {race,nodes}=g,{defs,paths}=race;
  const tile=(id,sub='',css='')=>{
    const n=nodes.get(id),d=n.d;
    const flag=status(g,n,s);
    const badge=n.kind==='study'?`<span class="ttSeal">${n.level===1?'Ⅰ':'Ⅱ'}</span>`:picture(g,n);
    const prerequisite=d.requires?.map(k=>defs[k].name).join('、');
    const line=sub||(n.kind==='unit'?d.attackType:prerequisite?'需'+prerequisite:'');
    const iconKey=s.built[id]?'check':s.pending[id]?'timer':'stop';
    return `<button data-tech="${id}" class="ttTile ${n.kind==='study'?'ttStudy':n.kind} ${css}" title="${[n.name,line,flag].filter(Boolean).join(' · ')}">
      ${badge}${caption(n.name,line)}${flag&&s.live?`<i class="ttStamp ${iconKey}">${icon(iconKey)}</i>`:''}</button>`;
  };
  const family=id=>{
    const kids=defs[id].trains;
    return `<div class="ttFamily" style="--kids:${kids.length}">${tile(id,id==='barracks'?'开局兵营':'','ttProducer')}
      <div class="ttFork" style="--tip:${50/kids.length}%">${kids.map(k=>tile(k)).join('')}</div></div>`;
  };
  const school=key=>{
    const p=paths[key],kids=defs[key].trains;
    return `<div class="ttSchool ${key}">
      <div class="ttBranch">${tile(key,p.name+' · 需'+defs[defs[key].requires[0]].name,'ttProducer')}
        <div class="ttFork">${tile(kids[0])}${tile(key+'1','初阶 · 兼修')}</div>
      </div>
      <div class="ttFinal">${tile(kids[1],'需'+p.levels[0].name)}${tile(key+'2','专精 · 互斥')}</div>
    </div>`;
  };
  const economy=defs.relic.trains.filter(t=>defs[t].tier!==3);
  const resourceBar=['res0','res1','res2','supply','heroes'].map((id,i)=>{
    const n=nodes.get(id),value=!s.live?'':i<3?s.stock[i]:i===3?s.pop+'/'+s.cap:s.heroes+'/'+s.tier;
    return `<button class="ttResource" data-tech="${id}">${icon(i===4?'advanced':i)}${i<3?n.name:i===3?'人口':'英雄'}${value!==''?'<b>'+value+'</b>':''}</button>`;
  }).join('');
  return `<div class="ttMap">
    <div class="ttResources">${resourceBar}</div>
    <div class="ttStages">
      <div class="ttStart">${tile('base','一级主城','ttCapital')}${tile('worker','采集 · 建造')}</div>
      <div class="ttArmy">${['barracks','temple','roost'].map(family).join('')}</div>
      <div class="ttUtility">${tile('house','人口 +'+defs.house.supply)}${tile('tower','设防')}${tile('depot','就近交付')}</div>
      ${[2,3].map(i=>tile('tier'+i,i+' 席英雄','ttCapital ttAge'+i)).join('')}
      ${schools.map(school).join('')}
      <div class="ttUtility ttMid">${tile('station','战术建筑')}${tile('relic','专精前置')}${economy.map(id=>tile(id,'由'+defs.relic.name)).join('')}</div>
      ${tile('sage',defs.relic.name+'训练','ttSage')}
    </div>
    <div class="ttLegend"><span><i></i>前置</span><span><i></i>选中</span><span><i></i>直接解锁</span>
      <small>${s.live?'本局进度 · ✓ 已有':'两路初阶可兼修，专精二选一'}</small></div>
  </div>`;
}

function compare(g,s){
  const {race,nodes}=g,{paths,defs}=race;
  const school=key=>{
    const d=defs[key],path=paths[key];
    const chain=g.chain(key).filter(n=>n.kind==='building'&&n.id!=='base')
      .map(n=>link(g,n.id)).join('<i aria-hidden="true">→</i>')+' ＋ '+link(g,'tier2');
    const node=id=>{
      const n=nodes.get(id);
      return `<button class="schoolNode" data-go="${id}">${picture(g,n)}
        <strong>${n.name}</strong><small>${n.d.building?'二级主城':n.d.tech?'三级主城 + 初阶':'建成可招募'}</small></button>`;
    };
    const level=(research,i)=>{
      const n=nodes.get(key+(i+1)),done=s.built[n.id],lock=blocked(g,n,s);
      const state=status(g,n,s)||(i?'二选一':'可兼修');
      return `<div class="study${done?' learned':lock?' barred':''}">
        <div class="rankMark">${i?'Ⅱ':'Ⅰ'}</div><div class="studyRow">
          ${jump(n.id,'<strong>'+n.name+' ›</strong>')}<span class="tag">${state}</span>
          <span class="ledger">${UI.cost({...research,time:duration(n,s)})}</span>
        </div><p>${research.desc}</p></div>`;
    };
    return `<article class="school ${key}">
      <div class="schoolHead"><h3>${path.name}</h3><p>${path.desc} 号令「${path.call.name}」初阶${path.call.bonus}。</p></div>
      <div class="schoolChain">${chain}</div>
      <div class="schoolUnits">${[key,...d.trains].map(node).join('')}</div>
      <div class="buildingPrice">建造${d.name}<span class="ledger">${UI.cost(d)}</span></div>
      <div class="studies">${path.levels.map(level).join('')}</div></article>`;
  };
  return `<div class="ttComparison"><div class="pathRules"><span>${icon('rank')}主城按 U 升级，流派建筑按 D 研究。<b>先完成一支初阶，再排另一支初阶只需一半时间。</b>三级主城建成 ${link(g,'relic')} 后，二阶专精二选一。</span>
    <span class="materials">${icon(0)}金矿 ${icon(1)}灵木 ${icon(2)}${race.resource}</span></div>
    ${school('forge')}${school('shrine')}</div>`;
}

function relationships(g,n,s){
  const {race,nodes}=g,d=n.d;
  const {steps,cost,missing,lock}=plan(g,n.id,s);
  const requirements=n.edges.map(([k,role])=>{
    const flag=s.built[k]?'✓ ':s.pending[k]?'◷ ':'';
    return jump(k,'<small>'+role+'</small>'+flag+nodes.get(k).name,s.built[k]?'met':'');
  }).join('');
  const children=n.next.map(([k])=>link(g,k)).join('');
  const issue=lock||(s.live&&n.id==='station'&&s.counts.station>=d.limit?'战术建筑已达上限，含在建。':'');
  const full=n.kind==='unit'&&s.live&&s.pop+d.pop>s.cap;
  const hint=full?note(s.pop+d.pop>s.limit?'本局人口上限不足，请先腾出名额。':'供给不足，可增建 '+link(g,'house')+'。'):'';
  const ordered=steps.slice().sort((a,b)=>a.tier-b.tier);
  const total=ordered.length?`<div class="ttBill"><div><strong>${s.live?'本局待付':'开局至目标'}</strong>${price(g,cost)}</div>
    <div class="ttSteps">${ordered.map((v,i)=>jump(v.id,'<small>'+(i+1)+'</small>'+v.name)).join('')}</div>
    ${missing?.some(Boolean)?'<div class="ttShort"><span>尚缺</span>'+price(g,missing)+'</div>':''}
    <small>${s.live?'已扣除现有建筑、科技和已付款前置。':'按标准开局，已有主城、工人、兵营和人口建筑。'}${n.kind==='unit'?'含招募一名，不计补人口。':''}共用前置只算一次。</small></div>`:'';
  const bonus=n.branch||race.paths[n.id]&&n.id;
  let flow='';
  if(bonus){
    const p=race.paths[bonus],linked=Object.keys(race.defs).filter(k=>race.defs[k].advanced?.branch===bonus);
    flow=section(p.name+' · '+p.call.name,note(p.desc)+note('基础号令'+p.call.effect+'。初阶'+p.call.bonus+'，专精扩大范围与人数上限。')+
      '<div class="ttLinks">'+otherLinks(g,linked)+'</div>');
  }else if(d.advanced){
    const b=d.advanced.branch,p=race.paths[b];
    flow=section('英雄与流派',note(link(g,'heroes')+' 后施放「'+d.advanced.name+'」，触发'+p.name+'号令「'+p.call.name+'」。'+
      link(g,b+'1')+' 增强号令，'+link(g,b+'2')+' 扩大范围。')+
      note('号令强化不影响晋升资格。'));
  }
  let intro=n.kind==='study'||n.kind==='age'?d.desc:n.kind==='unit'?d.style+' · '+d.trait:d.trait;
  if(n.id==='base')intro+=' '+race.rule;
  const policy=n.level===1?note('两路初阶可以兼修。先完成 '+link(g,other(n.branch)+'1')+' 再排本项，耗时 '+d.time/2+' 秒，费用不变。'):
    n.exclusive?note('与 '+link(g,n.exclusive)+' 二选一。排队即占位，取消可改选，完成后锁定。'):
    n.kind==='age'?note('在主城按 U 升级，无人口门槛。'):
    d.tech?note('只需本路初阶，无需二阶专精。'):'';
  const timing=g.index===0&&n.kind==='building'&&n.id!=='base'?
    note('人族工人施工效率 +25%，普通地面约 '+Number((d.time/1.25).toFixed(1))+' 秒。'):'';
  return (issue?'<div class="ttWarning">'+issue+'</div>':'')+
    section('直接条件',requirements?'<div class="ttLinks">'+requirements+'</div>':note('开局拥有，不能重建。'))+
    hint+(!lock?total:'')+section('直接解锁',children?'<div class="ttLinks">'+children+'</div>':'')+
    section(n.kind==='study'?'研究效果':n.kind==='unit'?'兵种特性':'用途',note(intro)+policy+timing)+flow;
}

function combat(g,n){
  const d=n.d,a=d.advanced,q=d.skill,profile=Affinity;
  const pairs=[['heart','生命',d.hp]];
  if(d.damage)pairs.push(['swords','攻击',d.damage],['reach','射程',d.range],['timer','间隔',d.period+' 秒']);
  if(d.speed)pairs.push(['pace','移速',d.speed],['move','半径',d.bodyRadius]);
  if(d.supply)pairs.push([3,'供给','+'+d.supply]);
  const numbers='<div class="ttStats">'+pairs.map(([k,l,v])=>'<span>'+icon(k)+l+'<b>'+v+'</b></span>').join('')+'</div>';
  const demo=(i,name)=>`<button data-route="${n.id}" data-play="${i}" class="ttDemo">${name} ›</button>`;
  const show=(k,skill)=>section(demo(k,(k===1?'Q':'E')+' · '+skill.name),tag(skill.cd+' 秒冷却')+
    tag(skill.autoDefault?'默认自动':'默认手动')+(k===2&&skill.parts?note(Affinity.describe(skill.parts)):'')+
    note(k===1?skill.desc:skill.baseDesc)+note(skill.timing));
  const shield=section('防御 · '+profile.defense(d),note(profile.hint(d))+
    note(d.element?'同属性元素免叠层。':''));
  const attack=d.damage?section(demo(0,'普攻 · '+d.attackType),note([d.air?'空中':d.building?'建筑':'地面',
    d.antiAir?'可对空':'仅对地',d.reachClass,d.pattern].filter(Boolean).join(' · '))):'';
  const sources=key=>[[d.basic,'普攻'],[q?.parts,'Q'],[a?.parts,'E']].filter(([p])=>p?.[key]).map(([,name])=>name).join('、');
  const mental=sources('mental'),elemental=sources('elemental');
  const reactions=section('连续命中 · '+profile.stack.window+' 秒内续叠',
    note(elemental?elemental+' · '+profile.offense(d):'')+
    note(mental?mental+' · 精神累计 '+profile.stack.threshold+' 次，推迟普攻 0.6 秒并减速 2 秒。机械和建筑免疫。':''));
  const hero=a?section(d.heroTitle+' · '+a.signature.name,note(a.signature.desc)+
    note('号令'+a.callDesc)+(a.tactic?note(a.tactic.name+' · '+a.tactic.desc)+note('应对 · '+a.tactic.counter):'')+
    note(link(g,'heroes')+' 后常驻减伤 '+profile.heroReduction+'%，四级生命 '+DATA.unitHealth(d,4,true)+'，五级 '+DATA.unitHealth(d,5,true)+'。')):'';
  return numbers+attack+shield+reactions+section(d.style,note(d.trait))+(q?show(1,q)+show(2,a)+hero:'');
}

function economy(g,n,s){
  const {race,nodes}=g;
  if(n.kind==='hero'){
    const troops=[...nodes.values()].filter(x=>x.kind==='unit');
    return section('成长与晋升',note('每级增加基础生命的 20% 和基础攻击的 15%。累计 280 经验升到 4 级，460 经验升到 5 级。含工人在内的单位从 4 级起可按 I 晋升。')+
      note('晋升增加基础生命的 20% 并回满，攻速 +10%，常驻减伤 '+Affinity.heroReduction+'%。按 E 释放绝技和所属流派号令。'))+
      section('英雄席位',note([link(g,'base'),link(g,'tier2'),link(g,'tier3')].map((v,i)=>v+' '+(i+1)+' 席').join('　'))+
        note('同兵种每局限一次。阵亡后该席位冷却 30 秒，可晋升其他兵种。'+(s.live?'本局在场 '+s.heroes+' 名，冷却中 '+s.cooldowns+' 席。':'')))+
      schools.map(k=>section(race.paths[k].name+' · '+race.paths[k].call.name,'<div class="ttLinks">'+
        troops.filter(t=>t.d.advanced.branch===k).map(t=>jump(t.id,t.d.heroTitle,'showStats')).join('')+'</div>')).join('')+
      section('逐鹿天赋 · 按 L 三选一',Object.values(Conquest.talents).map(t=>note(t.name+' · '+t.desc)).join(''));
  }
  if(n.kind==='supply'){
    return section('人口上限',note(link(g,'base')+' 提供 '+race.defs.base.supply+' 人口，每座 '+link(g,'house')+' 提供 '+race.defs.house.supply+' 人口。'+
      (s.live?'本局上限 '+s.limit:'开局可设 '+DATA.population.min+' 至 '+DATA.population.max)+'。训练排队时预占人口，取消时释放。'))+
      section('单位占用',consumers(g,t=>t.d.pop))+note('主城升级与科技研究均不需要人口。');
  }
  const i=n.material,vein=Lands.veins[i],src=i===2?'地脉':n.name;
  const bonus=i===2?note(race.bonus)+(g.index===3?note(link(g,'relic')+' 建成后，己方单位阵亡时另获 6 魂火。'):''):'';
  return section('来源 · '+src,bonus+note(link(g,'worker')+' 采集'+src+'，每趟 '+(i===2?6:14)+' 点，采集耗时 '+DATA.harvestTicks/20+' 秒，往返另计。送至 '+link(g,'base')+' 或 '+link(g,'depot')+' 后入库。'))+
    section(vein.name,note(vein.tip+'。矿区守兽未清时每趟运量减半，不产伴生资源。')+note('逐鹿中，已控制且无争夺的地脉坛每 10 秒供给 '+[15,10,5][i]+' '+n.name+'，灵潮期间翻倍。'))+
    section(n.name+'支出',consumers(g,t=>t.cost[i]));
}
function consumers(g,value){
  return ['age','building','study','unit'].map(kind=>{
    const items=[...g.nodes.values()].filter(t=>t.kind===kind&&value(t)>0).sort((a,b)=>value(a)-value(b));
    if(!items.length)return '';
    return '<div class="ttUses"><small>'+types[kind]+'</small><div class="ttLinks">'+
      items.map(t=>jump(t.id,t.name+' <b>'+value(t)+'</b>')).join('')+'</div></div>';
  }).join('');
}

function details(g,id,s,stats){
  const n=g.nodes.get(id),d=n.d,canView=['unit','building'].includes(n.kind);
  const flag=status(g,n,s),time=duration(n,s);
  const priceLine=price(g,n.cost)+(d.pop?jump('supply',icon(3)+d.pop,'ttCoin'):'')+
    (time?'<span title="基础耗时">'+icon('timer')+time+' 秒</span>':'');
  const tabs=canView?`<div class="ttTabs">
    <button data-page="route" aria-pressed="${!stats}">解锁路线</button>
    <button data-page="stats" aria-pressed="${stats}">${n.kind==='unit'?'攻防技能':'建筑属性'}</button>
    <button data-route="${id}">看演示 ›</button>
  </div>`:'';
  return `<header class="ttProfile">${picture(g,n)}<div>
    <small>${n.tier?tierName(n.tier)+' · ':g.race.name+' · '}${label(n)}${flag?'　'+flag:''}</small>
    <h3>${n.name}</h3>${priceLine?'<div class="ttPrice">'+priceLine+'</div>':''}
  </div></header>${tabs}<div class="ttReading">
  ${!n.tier?economy(g,n,s):stats&&canView?combat(g,n):relationships(g,n,s)}</div>`;
}

function rosterTable(g,table){
  const {race}=g;
  const views={combat:'攻防属性',cost:'招募成本',spells:'技能与号令'};
  const fields={
    combat:[['防御',d=>Affinity.defense(d)],['普攻类型',d=>d.attackType],['对空',d=>d.antiAir?'可':'—'],
      ['生命',d=>d.hp],['攻击',d=>d.damage],['射程',d=>d.range],['间隔 / 秒',d=>d.period],['移速',d=>d.speed],['碰撞半径',d=>d.bodyRadius]],
    cost:[['招募建筑',d=>race.defs[d.from].name],['额外前置',d=>d.tech?g.nodes.get(d.tech.join('')).name:d.requires.map(k=>race.defs[k].name).join('、')||'—'],
      ...resources(race).map((v,i)=>[v,d=>d.cost[i]]),['人口',d=>d.pop],['训练 / 秒',d=>d.time]],
    spells:[['战技 Q',d=>d.skill.name],['冷却 / 秒',d=>d.skill.cd],['默认',d=>d.skill.autoDefault?'自动':'手动'],
      ['英雄称号',d=>d.heroTitle],['绝技 E',d=>d.advanced.name],['冷却 / 秒',d=>d.advanced.cd],
      ['号令',d=>race.paths[d.advanced.branch].call.name],['强化流派',d=>race.paths[d.advanced.branch].name]]
  };
  const columns=[['兵种',d=>d.name],['主城',(_,n)=>n.tier],...fields[table.view]];
  const rows=[...g.nodes.values()].filter(n=>n.kind==='unit');
  const value=n=>columns[table.sort][1](n.d,n);
  rows.sort((a,b)=>{
    const x=value(a),y=value(b);
    return (typeof x==='number'?x-y:x.localeCompare(y,'zh-Hans-CN'))*table.dir;
  });
  const heads=columns.map(([title],i)=>{
    const active=table.sort===i;
    return `<th scope="col" aria-sort="${active?(table.dir===1?'ascending':'descending'):'none'}">
      <button data-sort="${i}">${title}<span>${active?table.dir===1?'↑':'↓':'↕'}</span></button></th>`;
  }).join('');
  const body=rows.map(n=>`<tr data-row="${n.id}">${columns.map(([,get],i)=>{
    const v=get(n.d,n);
    if(!i)return '<th scope="row">'+jump(n.id,picture(g,n)+v,table.view==='cost'?'':'showStats')+'</th>';
    if(i===1)return '<td>'+['','Ⅰ','Ⅱ','Ⅲ'][v]+'</td>';
    if(table.view==='cost'&&i===2)return '<td>'+link(g,n.d.from)+'</td>';
    if(table.view==='cost'&&i===3&&v!=='—')return '<td>'+otherLinks(g,n.d.tech?[n.d.tech.join('')]:n.d.requires)+'</td>';
    if(table.view==='spells'&&[2,6].includes(i))return '<td><button class="ttDemo" data-route="'+n.id+'" data-play="'+(i===2?1:2)+'">'+v+' ›</button></td>';
    if(table.view==='spells'&&i===9)return '<td>'+jump(n.d.advanced.branch+'1',v)+'</td>';
    return '<td>'+v+'</td>';
  }).join('')}</tr>`).join('');
  const tips={combat:'一级基础值，不含科技、英雄和临时增益',cost:'单兵标价和基础训练时长，点兵种查看整条路线',spells:'点技能看演示，点流派查号令强化'};
  return `<div class="ttTable"><div class="ttTabs">${Object.entries(views).map(([k,v])=>
    '<button data-list="'+k+'" aria-pressed="'+(table.view===k)+'">'+v+'</button>').join('')}
    <small>${tips[table.view]}</small></div>
    <div class="ttScroll"><table aria-label="${race.name+views[table.view]}"><thead><tr>${heads}</tr></thead><tbody>${body}</tbody></table></div>
  </div>`;
}

function mount(host,player,sim,openEntry){
  const table={view:'combat',sort:1,dir:1};
  let g,s,stamp='',last=0,mode='map',id='tier2',stats=false,history=[];
  host.className='techBrowser';
  host.innerHTML=`<div class="ttBar">
    <div class="ttSwitch"><button data-mode="map">${icon('lan')}科技全树</button><button data-mode="table">${icon('swords')}兵种速查</button><button data-mode="compare">${icon('book')}流派对照</button></div>
    <div class="ttFind"><input type="search" autocomplete="off" placeholder="查兵种、建筑、技能、属性" aria-label="搜索本族科技树"><div class="ttResults" hidden></div></div>
    <button class="ttBack" data-back>${icon('undo')}<span>上一步</span></button>
  </div><div class="ttMain"></div>`;
  const main=host.querySelector('.ttMain'),input=host.querySelector('input'),results=host.querySelector('.ttResults');
  const back=host.querySelector('[data-back]');
  const narrow=()=>matchMedia('(max-width:860px)').matches;
  function nav(){
    for(const b of host.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode);
    back.disabled=!history.length&&!main.classList.contains('ttInspect');
    back.querySelector('span').textContent=narrow()&&main.classList.contains('ttInspect')?'全树':'上一步';
  }
  function inspect(reset=true){
    const panel=main.querySelector('.ttInfo');
    const y=reset?0:panel.scrollTop;
    panel.innerHTML=details(g,id,s,stats);
    panel.scrollTop=y;
    UI.renderPics(panel);
    const parents=new Set(g.chain(id).map(n=>n.id)),next=new Set(g.nodes.get(id).next.map(([k])=>k));
    const selected=g.nodes.get(id);
    if(selected.material!=null||id==='supply'||id==='heroes'){
      for(const n of g.nodes.values()){
        if(id==='supply'&&n.d.supply||id==='heroes'&&n.kind==='age')parents.add(n.id);
        if(id==='heroes'?n.d.advanced:id==='supply'?n.d.pop:n.cost[selected.material])next.add(n.id);
      }
      if(selected.material!=null)for(const k of ['worker','base','depot'])parents.add(k);
    }
    const [first,,last]=main.querySelectorAll('.ttLegend span');
    first.lastChild.textContent=id==='supply'||selected.material!=null?'来源':'前置';
    last.lastChild.textContent=id==='supply'||selected.material!=null?'消耗':id==='heroes'?'可晋升':'直接解锁';
    for(const b of main.querySelectorAll('[data-tech]')){
      const key=b.dataset.tech;
      b.setAttribute('aria-pressed',id===key);
      b.classList.toggle('ttBefore',key!==id&&parents.has(key));
      b.classList.toggle('ttNext',next.has(key));
      b.classList.toggle('ttExcluded',g.nodes.get(id).exclusive===key);
    }
  }
  function paint(){
    main.classList.toggle('ttCompare',mode!=='map');
    if(mode==='table')main.innerHTML=rosterTable(g,table);
    else if(mode==='compare')main.innerHTML=compare(g,s);
    else main.innerHTML=graphBoard(g,s)+'<aside class="ttInfo" aria-label="节点详情"></aside>';
    UI.renderPics(main);
    if(mode==='map')inspect();
    nav();
  }
  function clear(){input.value='';results.hidden=true}
  function select(key,showStats=false,push=true){
    if(!g.nodes.has(key))return;
    clear();
    if(push&&(id!==key||mode!=='map'||stats!==showStats))history.push({id,mode,stats});
    id=key;stats=showStats;
    main.classList.toggle('ttInspect',narrow());
    if(mode!=='map'){mode='map';paint()}
    else inspect();
    nav();
  }
  function switchTo(next){
    clear();mode=next;
    main.classList.remove('ttInspect');
    paint();
  }
  function search(){
    const q=input.value.trim().toLowerCase();
    results.hidden=!q;
    if(!q)return;
    const matches=[...g.nodes.values()].filter(n=>n.terms.includes(q)).sort((a,b)=>Number(b.name.includes(q))-Number(a.name.includes(q)));
    results.innerHTML=matches.map(n=>{
      const skill=[n.d.heroTitle,n.d.skill?.name,n.d.advanced?.name,n.d.advanced?.signature?.name,n.d.advanced?.tactic?.name,n.d.attackType,n.d.armor].find(v=>v?.includes(q));
      return jump(n.id,n.name+'<small>'+(skill||label(n))+'</small>',skill?'showStats':'');
    }).join('')||'<small>本族没有匹配项</small>';
    results.scrollTop=0;
  }
  input.oninput=search;
  input.onfocus=search;
  host.onfocusout=e=>{if(!e.relatedTarget?.closest('.ttFind'))results.hidden=true};
  host.onkeydown=e=>{
    if(!e.target.closest('.ttFind')||e.isComposing)return;
    if(e.key==='Escape'&&!results.hidden){e.preventDefault();e.stopPropagation();clear();input.focus()}
    if(e.key==='Enter'&&e.target===input&&!results.hidden){e.preventDefault();results.querySelector('button')?.click()}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();const a=[...results.querySelectorAll('button')],i=a.indexOf(e.target);
      (a[i+(e.key==='ArrowDown'?1:-1)]||input).focus();
    }
  };
  host.onclick=ev=>{
    const b=ev.target.closest('button');
    if(!b)return;
    const k=b.dataset;
    if(k.route){clear();openEntry(k.route,Number(k.play)||0)}
    else if(k.mode)switchTo(k.mode);
    else if(k.list){Object.assign(table,{view:k.list,sort:1,dir:1});paint()}
    else if(k.sort!==undefined){
      table.dir=table.sort===+k.sort?-table.dir:1;
      table.sort=+k.sort;
      const left=main.querySelector('.ttScroll').scrollLeft;
      paint();
      main.querySelector('.ttScroll').scrollLeft=left;
      main.querySelector('[data-sort="'+k.sort+'"]').focus({preventScroll:true});
    }
    else if(k.page){stats=k.page==='stats';inspect();main.querySelector('[data-page="'+k.page+'"]').focus({preventScroll:true})}
    else if(k.go||k.tech)select(k.go||k.tech,b.classList.contains('showStats'));
    else if('back' in k){
      if(main.classList.contains('ttInspect')&&narrow()){
        main.classList.remove('ttInspect');nav();
      }else if(history.length){
        const prev=history.pop();
        id=prev.id;stats=prev.stats;switchTo(prev.mode);
      }
    }
  };
  return {
    show(index,key){
      const changed=g?.index!==index;
      if(changed){g=graph(index);history=[]}
      s=snapshot(g,player,sim);stamp=JSON.stringify(s);
      if(key&&g.nodes.has(key)){id=key;stats=false;mode='map'}
      main.classList.toggle('ttInspect',!!key&&narrow());
      clear();paint();
    },
    refresh(t){
      if(!s.live||t-last<500)return;
      last=t;
      const next=snapshot(g,player,sim),hash=JSON.stringify(next);
      if(stamp===hash)return;
      const stockOnly=JSON.stringify({...s,stock:next.stock})===hash;
      s=next;stamp=hash;
      if(mode==='table')return;
      if(stockOnly){
        if(mode==='map'){
          s.stock.forEach((v,i)=>{main.querySelector('[data-tech="res'+i+'"] b').textContent=v});
          if(!stats&&g.nodes.get(id).tier)inspect(false);
        }
      }else{
        const pos=['.ttInfo','.ttComparison','.ttMap'].map(k=>[k,main.querySelector(k)?.scrollTop]);
        paint();
        for(const [k,y] of pos)if(y)main.querySelector(k).scrollTop=y;
      }
    }
  };
}
globalThis.TechTree={graph,snapshot,plan,duration,blocked,mount};
})();
