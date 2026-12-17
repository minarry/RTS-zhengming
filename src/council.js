// Live strategic view. Actions go through normal selection and command validation.
(() => {
'use strict';
const {$,modal,cost,pic,renderPics,set,book,listen}=UI;
const branches=['forge','shrine'];
const other=k=>k==='forge'?'shrine':'forge';
const titles=['未研习','初阶','专精'];
const paths=g=>DATA.races[g.race].paths;
// Record only what passed the same visibility test as the renderer. Retain
// sightings, never live references: old intelligence can become out of date.
const cautions=[
  {forge:'留出纵深，用空军牵制近战机关。',shrine:'增补对空远程，别让飞舰靠近建筑。'},
  {forge:'让伤兵先撤，施法单位和天狗拉开距离。',shrine:'散开阵型，避免毒火在密集部队里扩散。'},
  {forge:'先破护体，再集中火力处理前排。',shrine:'分散远程站位，优先对空压制织梦蝶。'},
  {forge:'远距离击破巨傀，避开阵亡时的震击。',shrine:'集火摆渡人，让低血量单位脱离战斗。'}
];
function scout(g,notify){
  const sim=g.sim;
  if(sim.tick%8)return;
  const enemy=1-g.team,r=sim.players[enemy].race,{paths,defs}=DATA.races[r];
  for(const e of sim.entities){
    if(e.team!==enemy||e.hp<=0||!sim.visible(g.team,e.x,e.y))continue;
    const d=defs[e.type],k=e.building?e.type:d.from;
    if(!paths[k]||g.sightings[k])continue;
    const what=paths[k].name+' · '+d.name;
    g.sightings[k]={at:sim.time,what,advice:cautions[r][k]};
    notify('侦察发现'+d.name+'　·　对手可能走'+paths[k].name+'路线　F4 查看');
  }
}
function intel(g){
  const sightings=Object.values(g.sightings);
  if(!sightings.length)return '<b>敌情</b>　尚未发现分支建筑或部队。侦察可获得应对建议。';
  return sightings.map(({at,what,advice})=>'<div><b>首次目击　'+Math.floor(at/60)+'′'+String(Math.floor(at%60)).padStart(2,'0')+'″　'+what+'</b>　'+advice+'</div>').join('');
}
function state(g,k){
  const forts=g.sim.entities.filter(b=>b.team===g.team&&b.building&&b.hp>0);
  const find=t=>forts.filter(b=>b.type===t).sort((a,b)=>b.progress-a.progress||a.queue.length-b.queue.length)[0];
  const d=g.defs[k],p=paths(g)[k],rank=g.p.tech[k],school=find(k);
  const blocked=g.p.tech[other(k)]===2;
  const studying=forts.find(b=>b.queue.some(q=>q.type==='research'&&q.branch===k));
  const queue=studying?.queue.find(q=>q.type==='research'&&q.branch===k);
  const need=t=>{
    const b=find(t);
    if(b)return b.progress<1?t:null;
    for(const req of g.defs[t].requires){
      const prior=need(req);if(prior)return prior;
    }
    return t;
  };
  const required=need(k)||(!queue&&rank===1&&!blocked?need('relic'):null);
  const site=required?find(required):null;
  return {k,d,p,rank,queue,school:studying||school,blocked,required,site};
}
function capital(g){
  const target=g.sim.get(g.p.base),price=DATA.upgrades[g.p.tier-1];
  const queued=target?.queue.find(q=>q.type==='upgrade');
  return {action:'upgrade',target,price,label:queued?'升级中 '+Math.floor(100*queued.progress)+'%':'升至'+price?.name,
    lock:g.sim.upgradeError(target)};
}
function jobs(g,k){
  const {p,rank,school,blocked,queue,site,required}=state(g,k);
  const progress=q=>Math.floor(q.progress*100)+'%';
  if(queue)return {action:'locate',target:school,label:'研习中　'+progress(queue)};
  if(site)return {action:'locate',target:site,label:'建造中　'+g.defs[required].name+' '+progress(site)};
  if(required){
    const d=g.defs[required];
    if(d.tier>g.p.tier)return capital(g);
    const worker=g.sim.entities.find(e=>e.team===g.team&&e.hp>0&&e.type==='worker'&&['idle','gather'].includes(e.order.type));
    return {action:'build',type:required,target:worker,label:'建造'+d.name,price:d,
      lock:!worker?'需要可用工人':d.cost.some((n,i)=>n>g.p.res[i])?'资源不足':''};
  }
  if(rank===2||rank===1&&blocked)return {action:'locate',target:school,label:'定位'+g.defs[k].name};
  if(rank+2>g.p.tier)return capital(g);
  return {action:'research',target:school,label:(rank?'专精':'研习')+' · '+p.levels[rank].name,
    price:{...p.levels[rank],time:g.sim.researchTime(g.team,k)},lock:g.sim.researchError(school)};
}
function strip(g){
  const short=branches.map(k=>{
    const {rank,p,queue}=state(g,k);
    const value=queue?Math.floor(queue.progress*100)+'%':['未研','Ⅰ','Ⅱ'][rank];
    return '<span class="'+(queue?'studying':rank?'learned':'')+'">'+p.name+' '+value+'</span>';
  }).join('');
  set($('strategy'),icon('book')+'科技 <kbd>F4</kbd>'+short);
}
function card(g,k){
  const {p,d,rank,queue,blocked}=state(g,k),[first,second]=d.trains;
  const avatar=t=>pic(g.race,t,0,g.team);
  const army=[first,second].map((t,i)=>'<div class="cUnit" title="'+g.defs[t].trait+'">'+avatar(t)+'<div>'+g.defs[t].name+'<small>'+(i?'三级主城 + 初阶':'建成可训')+' · '+g.defs[t].style+'</small></div></div>').join('');
  const levels=p.levels.map((lv,i)=>{
    const pending=queue?.level===i+1,done=rank>i,locked=blocked&&i===1;
    const info=done?'已生效':locked?'已封锁':pending?'进度 '+Math.floor(queue.progress*100)+'%':cost(!i && g.p.tech[other(k)]?{...lv,time:lv.time/2}:lv);
    return '<div class="cLevel '+(done?'active':locked?'blocked':'')+'"><div><b>'+(i?'Ⅱ　':'Ⅰ　')+lv.name+'</b><span>'+info+'</span></div><p>'+lv.desc+'</p></div>';
  }).join('');
  return '<div class="cPath '+k+'"><div class="cHeading">'+avatar(k)+'<div><h3>'+p.name+'<small>'+titles[rank]+'</small></h3><span>'+d.requires.map(t=>g.defs[t].name).join('、')+' → '+d.name+'</span></div></div>'+
    '<p class="cTactic">'+p.desc+' 号令「'+p.call.name+'」'+p.call.effect+'，初阶后'+p.call.bonus+'。'+'</p><div class="cArmy">'+army+'</div>'+levels+'<div class="cAction" id="job'+k+'"></div></div>';
}
function footer(g,k){
  const job=jobs(g,k);
  const left=job.price?'<span>'+cost(job.price)+'</span>':'<span>点击查看建筑</span>';
  return left+'<button class="'+(job.lock?'minor':'primary')+'" data-order="'+k+'" '+(job.lock?'disabled':'')+'>'+job.label+'</button>'+
    (job.lock?'<small>'+job.lock+'</small>':'');
}
function open(g,ops){
  const realm=DATA.races[g.race];
  const refresh=()=>{
    if(!g.council||!$('pathCards'))return;
    const key=branches.map(k=>{const s=state(g,k);return [s.rank,Math.floor(s.queue?.progress*100)]}).join(',');
    if(key!==g.council.key){
      g.council.key=key;
      set($('pathCards'),branches.map(k=>card(g,k)).join(''));
      renderPics($('pathCards'));
    }
    for(const k of branches)set($('job'+k),footer(g,k));
    const up=capital(g);
    set($('cCapital'),'<b>主城 '+g.p.tier+' 级　·　在场英雄 '+g.p.heroes+'/'+g.p.tier+(g.p.heroCooldowns.length?'　冷却 '+g.sim.heroTimers(g.team).join(' / ')+' 秒':'')+'</b>'+(up.price?
      '<span>'+cost(up.price)+'</span><button class="small" id="cityUp" '+(up.lock?'disabled':'')+'>'+up.label+'</button>'+(up.lock==='资源不足'?'<small>资源不足</small>':''):'<span>主城已满级</span>'));
    set($('cIntel'),intel(g));
    set($('cFunds'),g.p.res.map((n,i)=>icon(i)+' '+Math.floor(n)).join('　'));
  };
  const restore=()=>{g.council=null;ops.resume()};
  modal(realm.title+' · 科技分途',
    '<div class="readingPane"><div id="cCapital"></div><div id="cTop"><span>二级可建<b>'+g.defs.station.name+'</b>（工人 W）。两路初阶兼修，第二路耗时减半。三级可训高阶兵，建成<b>'+g.defs.relic.name+'</b>后可专精一路。</span><strong id="cFunds"></strong></div>'+
    '<div id="pathCards"></div><div id="cIntel"></div></div><div id="cBottom"><button class="small" id="cAtlas">'+icon('book')+' 查看完整科技树</button><span>'+
    (g.net?'联机对战仍在继续':'单机已暂停')+'　·　F4 返回战场</span></div>',restore,true);
  $('panel').className='wide council';
  g.council={refresh,restore};
  refresh();
  $('cCapital').onclick=e=>{
    if(!e.target.closest('#cityUp'))return;
    const job=capital(g);
    if(!job.lock){restore();ops.execute(job)}
  };
  $('pathCards').onclick=e=>{
    const k=e.target.closest('[data-order]')?.dataset.order;
    if(!k)return;
    const job=jobs(g,k);
    if(job.lock||!job.target)return;
    restore();
    ops.execute(job);
  };
  listen('cAtlas',()=>{g.council=null;book(()=>open(g,ops),g.race,true,g.p,g.sim)});
}
function confirm(g,b,accept,resume){
  const p=paths(g)[b.type],lv=p.levels[1],alt=paths(g)[other(b.type)];
  modal('专精 · '+p.name,'<div class="commit"><h3>'+lv.name+'</h3><p>'+lv.desc+'</p><div>'+cost(lv)+'</div>'+
    '<p>完成后，本局将无法再研究<b>'+alt.name+'二阶「'+alt.levels[1].name+'」</b>。两路初阶仍可使用。</p>'+
    '<div class="actions"><button class="minor" id="decline">再想想</button><button class="primary" id="commit">确认专精</button></div></div>',resume);
  listen('decline',resume);
  listen('commit',()=>{resume();accept()});
}
globalThis.Council={strip,open,confirm,scout};
})();
