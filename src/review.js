// Post-match review. Read the frozen score sheet only. Never advances the simulation.
(() => {
'use strict';
const { $,esc,modal,pic,renderPics }=UI;
const races=DATA.races;
const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
const fmt=n=>Math.round(n).toLocaleString('zh-CN');
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
const tabs=[['map','全局总览'],[0,'经济收支'],['helm','生产战损'],['swords','关键战斗'],['advanced','英雄成长']];
const title=(text,right='')=>'<div class="rvTitle"><h3>'+text+'</h3>'+right+'</div>';
const hint=text=>'<div class="rvNote">'+text+'</div>';
const empty=(symbol,head,text)=>'<div class="rvEmpty">'+icon(symbol)+'<h3>'+head+'</h3>'+hint(text)+'</div>';
const ruler=(value,other)=>'<span class="rvBar"><i style="width:'+(value?100*value/Math.max(value,other):0)+'%"></i></span>';
const pair=(name,a,b)=>'<div class="rvDuel"><b>'+fmt(a)+'</b>'+ruler(a,b)+'<span>'+name+'</span>'+ruler(b,a)+'<b>'+fmt(b)+'</b></div>';
const metric=(label,v)=>'<span><b>'+fmt(v)+'</b>'+label+'</span>';
const action=(key,label,active=false)=>'<button data-review="'+key+'" aria-pressed="'+active+'">'+label+'</button>';
const switches=items=>'<div class="rvSwitch">'+items.join('')+'</div>';
const badge=(r,text)=>'<span class="rvBadge">'+crest(r)+text+'</span>';
function sunDial(){
  let marks='';
  for(let i=0;i<48;i++)marks+='<path transform="rotate('+i*7.5+')" d="'+(i%6?'M0-157V-150':'M0-162V-140M-4-149L0-155 4-149 0-143Z')+'"/>';
  return '<svg viewBox="-171 -171 342 342" aria-hidden="true" class="rvDial" stroke="currentColor" fill="none"><circle r="155" stroke-width=".6"/><circle r="147" stroke-width="1.6"/><circle r="134" stroke-dasharray="45 8" stroke-width=".65"/>'+marks+'</svg>';
}
let dispose;
function clear(){
  if(dispose){dispose();dispose=null}
}
function show(g,{reason,story,mentor,leave,restart}){
  clear();
  const {sim,team:me}=g,foe=1-me,{war}=sim,win=sim.winner===me;
  const book=g.ledger.finish(),{teams,battles,events,duration}=book;
  const sides=[me,foe],own=teams[me],enemy=teams[foe],race=t=>races[teams[t].race],side=t=>t===me?'己方':'对手';
  const def=(t,u)=>race(t).defs[u.type];
  const name=u=>g.mission?.hero.id===u.id?g.mission.book.hero:u.hero?def(u.team,u).heroTitle:def(u.team,u).name;
  const variant=story?'四族列传':mentor?'随军实战':g.net?'局域网对战':UI.ranks[g.cfg.difficulty]+' · '+UI.minds[g.bot.personality][0];
  const condition=reason?'联机中断':story?story.caption:book.surrender>=0?(win?'对手认输':'己方认输'):
    war?.reason==='score'?(win?'威望获胜':'对手威望获胜'):win?'攻破敌城':'主城失守';
  const verdict=reason?'战局中止':win?'大获全胜':'兵败沙场';
  const caption=esc(sim.map.name)+'　·　'+esc(condition);
  const resources={gathered:0,spent:0,balance:0};
  const pivot=battles.reduce((pick,b)=>!pick||pick.score<b.score?b:pick,null);
  const lesson=pickTactic();
  let focus=own.best,tab=0,selected=me,graph='gathered',capitals=false,buildings=false,engagement=pivot,log=false,armies=false;
  let stop,frame,plotObserver,closed=false;
  const panel=$('panel');
  dispose=()=>{
    closed=true;stop?.();plotObserver?.disconnect();
    if(frame)cancelAnimationFrame(frame);
    panel.className='';panel.innerHTML='';
  };
  Sound.finish(reason?null:win?'victory':'defeat');
  if(reason)return open();
  modal(verdict,'<div id="reviewFilm"></div>',null);
  panel.className='rvPanel';
  stop=BattleFinale.play($('reviewFilm'),{win,race:g.race,caption:sim.map.name+'　·　'+condition,
    onDone(skipped){if(closed)return;if(skipped)Sound.finish(null);open()}});
  function open(){
    const buttons=story?.actions||'<button class="minor" id="leave">'+icon('back')+(mentor?'返回学堂':'返回主界面')+'</button>'+
      (g.net?'':'<button class="primary" id="restart">再战一局</button>');
    modal(verdict,'<main id="rvPage" class="'+(reason?'rvStop':win?'rvWon':'rvLost')+'">'+
      '<header class="rvHead"><div class="rvMedal">'+crest(g.race)+'</div><div class="rvResult">'+verdict+'</div>'+
      '<div class="rvMeta"><b>'+caption+'</b><span>'+variant+'　·　'+(story?esc(g.mission.chapter.title):(war?'逐鹿':'经典')+'　·　人口上限 '+sim.popLimit)+'</span></div>'+
      '<div class="rvClock"><small>对战时长</small><b>'+clock(duration)+'</b></div></header>'+
      '<div id="rvMain" class="center"><aside id="rvSpot" aria-label="战场风采"></aside><section id="rvSection">'+
      '<nav id="rvNav" aria-label="战斗复盘">'+tabs.map(([ic,text],i)=>action('tab:'+i,icon(ic)+text,!i)).join('')+
      '</nav><div id="rvBody" tabindex="0"></div></section></div>'+
      '<footer class="rvFoot"><div>'+icon('book')+' 战斗复盘</div>'+buttons+'</footer></main>',null);
    panel.className='rvPanel';
    $('rvPage').onclick=e=>{
      const btn=e.target.closest('[data-review]');
      if(!btn)return;
      const [cmd,val]=btn.dataset.review.split(':'),n=+val;
      const y=$('rvBody').scrollTop;
      if(cmd==='tab'){tab=n;selected=me;log=false}
      if(cmd==='team'){selected=n;armies=false}
      if(cmd==='res')resources[graph]=n;
      if(cmd==='graph')graph=val;
      if(cmd==='capitals')capitals=!capitals;
      if(cmd==='building')buildings=!!n;
      if(cmd==='roster')armies=!!n;
      if(cmd==='log'){log=!!n;tab=3}
      if(cmd==='fight'){engagement=battles[n];tab=3;log=false}
      if(cmd==='tactic'){
        tab=4;armies=false;focus=lesson.hero;selected=focus.team;
        spotlight();render();
        const row=$('rvBody').querySelector('[data-review="unit:'+n+'"]');
        row.closest('article').scrollIntoView({block:'nearest'});
        row.focus({preventScroll:true});
        return;
      }
      if(cmd==='spot'){
        focus=teams[n].best;
        spotlight();
        for(const b of $('rvBody').querySelectorAll('[data-review^="unit:"]'))b.setAttribute('aria-pressed',String(b.dataset.review==='unit:'+focus?.id));
        return;
      }
      if(cmd==='unit'){
        focus=teams[selected].units.find(u=>u.id===n);
        spotlight();
        for(const b of $('rvBody').querySelectorAll('[data-review^="unit:"]'))b.setAttribute('aria-pressed',String(b===btn));
        return;
      }
      render();
      if(cmd==='res')$('rvBody').scrollTop=y;
      if(cmd!=='tab')$('rvBody').querySelector('[data-review="'+btn.dataset.review+'"]')?.focus({preventScroll:true});
    };
    if(!story){$('leave').onclick=leave;if(!g.net)$('restart').onclick=restart}
    spotlight();render();
    $('rvNav').querySelector('button').focus({preventScroll:true});
  }
  function teamSwitch(){
    return switches(sides.map(t=>action('team:'+t,side(t)+' · '+race(t).name,t===selected)));
  }
  function render(){
    plotObserver?.disconnect();
    const nav=$('rvNav'),body=$('rvBody'),main=$('rvMain');
    const leavingChart=main.classList.contains('rvFinance')&&tab!==1;
    main.classList.toggle('rvFinance',tab===1);
    if(tab===1&&frame)cancelAnimationFrame(frame);
    if(leavingChart)spotlight();
    [...nav.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tab)));
    body.innerHTML=[overview,economy,forces,fights,growth][tab]();
    body.scrollTop=0;
    renderPics(body);
    if(!tab)story?.bind();
    if(tab===1&&graph!=='account')plot();
    if(tab===3&&engagement&&!log)mapPoint();
  }
  function spotlight(){
    if(frame)cancelAnimationFrame(frame);
    const u=focus,t=u?.team??me,r=teams[t].race,terrain=$('artscape').children[r*2+(u?.hero?1:0)];
    const label=!u?'山河犹在':u.id===teams[t].best?.id?side(t)+'首功':u.hero?'英雄风采':u.type==='worker'?'工人风采':'战兵风采';
    const spot=$('rvSpot');
    spot.style.setProperty('--vista',getComputedStyle(terrain).getPropertyValue('--cover'));
    spot.style.setProperty('--glow',['#e6b66a','#ff8854','#68dec9','#caa2f1'][r]);
    spot.innerHTML='<div class="rvRibbon">'+icon(u?'advanced':'build')+'<b>'+label+'</b></div>'+
      '<div class="rvArtwork">'+sunDial()+'<canvas width="720" height="620" id="rvPortrait"></canvas></div>'+
      '<div class="rvBio">'+
      (u?'<small>'+side(t)+' · '+race(t).name+'　 /　'+u.level+' 级'+(u.hero?'英雄':'')+(u.alive?'':'　·　阵亡')+'</small>'+
        '<h2>'+esc(name(u))+'</h2><div class="rvTrait">'+(u.hero||def(t,u).name!==name(u)?def(t,u).name+'　·　':'')+def(t,u)[u.hero?'advanced':'skill'].name+'</div>'+
        '<div class="rvMetrics">'+metric('击杀',u.kills)+metric(u.healing>u.damage?'治疗':'伤害',Math.max(u.healing,u.damage))+
        (u.buildings?metric('拆毁',u.buildings):u.healing&&u.damage>=u.healing?metric('治疗',u.healing):u.wild&&!u.assists?metric('守兽',u.wild):metric('助攻',u.assists))+'</div>':
        '<h2>'+race(t).title+'</h2>'+hint('本局暂无符合条件的战功记录'))+
      (own.best||enemy.best?switches(sides.filter(j=>j===me||teams[j].best).map(j=>action('spot:'+j,teams[j].best?side(j)+'首功':'己方',u===teams[j].best))):'')+'</div>';
    const canvas=$('rvPortrait'),ctx=canvas.getContext('2d');
    const e={type:u?.type||'base',race:r,team:t,portrait:true,building:!u,level:u?.level||1,hero:!!u?.hero,
      id:u?.id||0,air:u&&def(t,u).air,order:{type:'idle'},face:1,hp:100,maxHp:100,progress:1};
    const [w,h,bottom]=Art.extent(e.type,e.air,e.hero),top=h+(e.hero?16:0);
    const z=Math.min(638/(2*w),575/(top+bottom));
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last=-100;
    function draw(ms){
      if(closed||!canvas.isConnected)return;
      if(ms-last>=40){
        last=ms;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,720,620);
        ctx.translate(360,310+(top-bottom)*z/2);ctx.scale(z,z);
        Art.draw(ctx,e,ms/1000,false);
      }
      if(!reduced)frame=requestAnimationFrame(draw);
    }
    draw(0);
  }
  function duelHeader(){
    const banners=sides.map(t=>badge(teams[t].race,side(t)+' · '+race(t).name));
    return '<div class="rvFlags">'+banners[0]+'<button class="rvLink" data-review="log:1">'+icon('book')+' 战场时间线　›</button>'+banners[1]+'</div>';
  }
  function outcome(u,c){
    if(c.kind==='rivet'){
      const defs=race(u.team).defs,crew=c.targets.map(t=>defs[t.type].name).join('、');
      const end={site:'抢修工地',spent:'两矢用尽',broken:'建筑失守',far:'离楼过远',lost:'大匠阵亡',breach:'封垒断弩',end:'收弩'};
      return '架弩 · '+defs[c.primary].name+' #'+c.fort+' 修 '+Math.round(c.extra)+' · '+
        (crew?crew+'引弩，命中 '+c.count+' 人次':'未引弩')+' · '+(end[c.mode]||'尚未结束');
    }
    if(c.kind==='watchfire'){
      const recipient=c.partner?race(u.team).defs[c.partner].name+' #'+c.ally+' · 挡 '+c.count+' 击 · ':'';
      const result={empty:'未伤战兵',hunt:'巡更未完',carry:'仍在持灯',ward:'护送中',miss:'未能得灯',
        expired:'灯已熄灭',chase:'耗灯追击',lost:'帝君阵亡',down:'伤兵阵亡',far:'相距过远',
        end:'护送结束',promoted:'伤兵晋升',spent:'两次用尽'};
      return '回灯 · '+recipient+result[c.mode];
    }
    if(c.kind==='lamp'){
      if(c.mode==='local')return '莲华结界 · 护体 '+c.extra+' 人';
      const state={home:'已接回 · 实疗 '+c.amount+' · Q 提前 '+c.extra.toFixed(1)+' 秒',break:'离开驻守',hero:'伤兵晋升',lost:'莲华阵亡',fallen:'伤兵阵亡',late:'未能赶到',start:'尚在途中'};
      return '归灯 · '+race(u.team).defs[c.partner].name+' · '+state[c.mode];
    }
    if(c.kind==='flood'){
      const enemy=race(1-u.team);
      if(c.mode==='local')return '近身毒雨 · 群体减速 5 秒';
      const result={start:'结算前结束',lost:'蛇祖阵亡',far:'拉断水道',miss:'水道落空',
        hit:'命中未推离',split:'推离 '+c.count+' 人'};
      return '分潮 · '+(enemy.defs[c.partner]?.name||'地兵')+'原位 · '+result[c.mode]+
        (c.targets.length?' · 实伤 '+c.extra+' · '+c.amount.toFixed(1)+' 格':'');
    }
    if(c.kind==='zenith'){
      const enemy=race(1-u.team),carrier=enemy.defs[c.partner]?.name||'守兽';
      const result={instant:'仅星坠',start:'结算前结束',lost:'鹏皇阵亡',down:'目标阵亡',fog:'丢失视野',far:'已脱离',
        guard:'接应成功',lock:'禁法封攻 '+c.extra.toFixed(1)+' 秒'};
      return '孤星 · '+carrier+' · '+result[c.mode]+(c.targets.length?' · '+enemy.defs[c.targets[0].type].name:'');
    }
    if(c.kind==='recoil'){
      const cost=c.mode==='return'?'返震 · '+(c.partner===u.id?'自己':'工人 #'+c.partner)+'收鳞 '+c.extra+' 秒':'近震 · 保留护甲';
      return cost+' · 命中 '+c.count+' 人，实伤 '+Math.round(c.amount)+(c.riders?.length?' · 撤工提速 '+c.riders.length+' 人':'');
    }
    if(c.kind==='wingcut'){
      const enemy=race(1-u.team),carrier=enemy.defs[c.partner]?.name||'守兽';
      const result={siege:'焚城',direct:'半伤直击',lost:'御座阵亡',down:'带火者阵亡',blocked:'被挡下',
        alone:'未拦住跟兵',fog:'丢失视野',start:'结算前结束',trigger:'定身 '+c.count+' 人'};
      return carrier+' · 直击 '+c.extra+' · '+result[c.mode]+
        (c.targets.length?'　'+c.targets.map(t=>enemy.defs[t.type].name).join('、'):'');
    }
    if(c.kind==='paper'){
      const result={repair:'只修建筑',spent:'两次用尽',lost:'司祝阵亡',broken:'寄魂栈失守',breach:'停修断门',
        away:'司祝离栈',end:'守至关门',open:'战斗结束',pay:'战斗结束'};
      const fees=c.targets.map(t=>t.cost+['金矿','灵木',race(u.team).resource][t.kind]+'封'+race(1-u.team).defs[t.type].name);
      return result[c.mode]+' · 修复 '+Math.round(c.extra)+(fees.length?' · '+fees.join('、'):c.fort?' · 未扣货':'');
    }
    if(c.kind==='lotus'){
      const result={end:'守满五秒',lost:'明王阵亡',break:'金身被破',start:'战斗结束',fill:'战斗结束'};
      return '蓄莲 '+c.extra+' · '+(c.mode==='release'?'还愿实疗 '+c.amount+' · '+
        c.targets.map(t=>race(u.team).defs[t.type].name+' +'+t.amount).join('、'):result[c.mode]);
    }
    if(c.kind==='lava'){
      const hits='命中 '+c.count+' 人，直击实伤 '+c.amount;
      if(c.mode==='local')return '近身焚天 · '+hits;
      const who=race(1-u.team).defs[c.partner]?.name||'地面目标';
      const why={miss:'无人踏火',start:'终局前未命中',lost:'猿尊阵亡，火线熄灭'};
      const late=c.targets.filter(t=>t.late).length;
      return '截流 · '+who+' · '+(why[c.mode]?why[c.mode]+(c.count?'，'+hits:''):hits)+
        (late?'，后续踏入 '+late+' 人':'');
    }
    if(c.kind==='ram'){
      const hits='震中 '+c.count+' 人，实伤 '+c.amount;
      if(c.mode==='local')return '原地震击 · '+hits;
      const who=race(1-u.team).defs[c.partner]?.name||'地面目标';
      const why={start:'终局前未落锤',lost:'神将阵亡',root:'定身打断',cancel:'主动取消'};
      return '冲关 · '+who+' · '+(why[c.mode]||('前进 '+c.extra+' 格，'+
        (c.mode==='block'?'遇阻落锤，':'')+hits));
    }
    if(c.kind==='edict'){
      const who=race(1-u.team).defs[c.partner]?.name||'守兽';
      const signs=c.targets.map(v=>race(u.team).defs[v.type].name).join('、');
      const result={finish:'不足四成，立即双倍',early:'首击击败',other:'仅直击',shield:'代劫转伤',down:'目标先倒下',
        lost:'大判阵亡',fog:'脱离视野',range:'超出 10 格',expire:'时间到',sign:'终局未结算',start:'终局未结算'};
      if(c.mode==='collect')return '合判 · '+signs+'接力，'+who+'受击 '+c.extra+'，追加 '+c.amount;
      return '生死簿 · '+who+'受击 '+c.extra+'，'+result[c.mode]+(c.count?'，落笔 '+c.count+'/2':'');
    }
    if(c.kind==='blade'){
      if(c.mode==='unit')return '剑域 · 点兵直击 '+c.extra+'，破甲 '+c.count+' 人';
      const cause={start:'终局时余剑未落',siege:'无人挡剑',lost:'剑冕阵亡',fell:'建筑已毁',fog:'失去视野'};
      const result=c.mode==='split'?c.count+' 人挡剑，守军受击 '+sum(c.targets,'damage')+'，破甲 '+c.targets.filter(a=>a.marked).length+' 人':cause[c.mode];
      return '分锋 · '+race(1-u.team).defs[c.fort].name+'受击 '+(c.extra+c.amount)+'，'+result;
    }
    if(c.kind==='eclipse'){
      const victims=c.targets.map(t=>{const d=race(1-u.team).defs[t.type];return t.hero?d.heroTitle:d.name}).join('、');
      if(c.mode==='near')return '吞声 · 近身压制 '+victims;
      const result={start:'终局时仍在追击',lost:'兽皇阵亡',expire:'未追上施法者',empty:'普通追兵阵亡或晋升',none:'追猎中没有普通兵'};
      return '传啸 · '+(c.mode==='relay'?race(u.team).defs[c.ally].name+'封住'+victims:result[c.mode]);
    }
    if(c.kind==='sidereal'){
      const first='换阵 · 首轮 '+c.riders.length+' 人，';
      if(c.mode==='start')return first+'终局时仍在等第二轮';
      if(c.mode!=='second')return first+(c.mode==='lost'?'国师阵亡':'被禁法')+'，第二轮取消';
      const shifted=c.targets.filter(t=>!t.hero&&t.saved).map(t=>race(u.team).defs[t.type].name);
      return first+'第二轮 '+c.count+' 人，新到 '+c.extra+' 人'+
        (shifted.length?'，'+shifted.join('、')+'接移星':'');
    }
    if(c.kind==='finale'){
      const label={start:'终局时仍在等接应',stay:'傀皇留在圈内，保留阵亡碎骨',alone:'撤出时无人接应，保留阵亡碎骨',
        lost:'傀皇提前阵亡，碎骨在阵亡处结算',spent:'碎骨已用，本次只施放末场与号令'};
      if(c.mode==='burst'||c.mode==='empty'){
        const who=race(u.team).defs[c.guide].name;
        return '留骨 · '+who+'接应，'+(c.count?'命中 '+c.count+' 人，造成 '+c.amount+' 伤害':'敌人已离圈，空爆也消耗碎骨');
      }
      return '留骨 · '+label[c.mode];
    }
    if(c.kind==='bulwark'){
      const paid=c.targets.map(v=>race(1-u.team).defs[v.type].name+' → '+race(u.team).defs[v.guide].name);
      return '担山 · '+(paid.length?'替挡 '+paid.length+' 次（'+paid.join('、')+'）'+(c.mode==='lost'?'，玄武随后阵亡':''):
        c.mode==='start'?'终局时尚未接箭':c.mode==='lost'?'接箭前阵亡':'未等到射线穿过玄武');
    }
    if(c.kind==='swoop'){
      if(c.count)return '熏目 · '+c.targets.map(v=>race(u.team).defs[v.guide].name+' 配合压制 '+race(1-u.team).defs[v.type].name).join('、')+'，各 3 秒不能普攻对空';
      return '熏目 · '+({start:'终局时仍在预警',escape:'未保住火灼、视野或夹角，或目标已倒',empty:'没有幸存的对空战兵',lost:'神鸟阵亡'})[c.mode];
    }
    if(c.kind==='breach'){
      if(c.fort){
        const fort=race(1-u.team).defs[c.partner].name;
        if(c.count)return '封垒 · '+race(u.team).defs[c.guide].name+'命中'+fort+'，停修停火 4 秒';
        return '封垒 · '+fort+' · '+({gone:'建筑已拆',lost:'重楼阵亡',expire:'未等到普通地兵击楼',start:'终局时仍在等接应'})[c.mode];
      }
      if(c.count)return '断援 · '+c.targets.map(v=>race(1-u.team).defs[v.type].name+' → '+race(u.team).defs[v.guide].name).join('、')+'，各延后 2.2 秒';
      return '断援 · '+({lost:'重楼阵亡',expire:'没有拦到对普通地兵的攻击',start:'终局时尚可拦截'})[c.mode];
    }
    if(c.kind==='pursuit'){
      const mark=c.partner?race(1-u.team).defs[c.partner].name:'';
      const who=mark?(c.primary===c.target?'':'转留')+mark+' · ':'';
      if(c.mode==='return')return who+race(u.team).defs[c.guide].name+'踩影，拉回 '+Number(c.amount.toFixed(2))+' 格';
      return who+({none:'落点旁没有可留影的地面兵',gone:'目标阵亡',lost:'天鸢阵亡',broken:'脱离视野或距离过远',
        blocked:'回拉受阻',held:'踩影时目标未走远',alone:'未有普通地面兵踩影',start:'终局时仍有留影'})[c.mode];
    }
    if(c.kind==='wake'){
      const who=c.partner?race(u.team).defs[c.partner].name+' · ':'';
      if(c.mode==='sung')return who+'接唱救治 '+c.count+' 人，共恢复 '+Math.round(c.amount)+' 生命，'+(c.extra?'下次顺延 '+Number(c.extra.toFixed(2))+' 秒':'未提前用 Q');
      return who+({alone:'落点旁没有普通地面战兵',lost:'天舟阵亡',broken:'接歌兵阵亡',promote:'接歌兵晋升',expire:'未接唱，保留原冷却',start:'终局时还可接歌'})[c.mode];
    }
    if(c.kind==='thunder'){
      const mark=teams[1-u.team].units?.find(t=>t.id===c.primary);
      const where=mark?def(1-u.team,mark).name+'原位 · ':'';
      if(c.mode==='split')return where+'震离 '+c.count+' 人，'+c.targets.filter(t=>t.distance)
        .map(t=>race(1-u.team).defs[t.type].name+' '+Number(t.distance.toFixed(2))+' 格').join('、');
      return where+({none:'未命中地面战兵',miss:'震心旁没有可震离的战兵',blocked:'退路被挡，没能震离',lost:'夔王在预警中阵亡',start:'终局时仍在预警'})[c.mode];
    }
    if(c.kind==='skyway'){
      const path=c.guide?c.guide+'延伸':'直线';
      if(c.mode==='cut')return path+' · 压制 '+c.count+' 人，'+c.targets.map(t=>race(1-u.team).defs[t.type].name).join('、');
      return path+' · '+({lost:'预警中阵亡',miss:'未压到远程兵',start:'终局仍在预警'})[c.mode];
    }
    if(c.kind==='convoy'){
      if(!c.riders.length)return '未接驾 · 直线相通的 3 至 9 格内没有普通地面战兵';
      return c.riders.map(a=>race(u.team).defs[a.type].name+' · '+
        (a.mode==='met'?Number((a.time-c.started).toFixed(2))+' 秒换肩':({wait:'终局仍在途中',expired:'未赶到',lost:'帝辇阵亡',
          broken:'阵亡或晋升',range:'相距过远',wall:'隔墙中断'})[a.mode])).join('，');
    }
    if(c.kind==='lure'){
      if(c.mode==='turn')return '化解一次普攻，转击'+race(1-u.team).defs[c.partner].name+'，造成 '+c.amount+' 点实伤';
      return ({mark:'终局时印记仍在',none:'没有存活的受击战兵',hidden:'出手时丢失目标视野',
        clean:'出手时没有我方毒火',alone:'出手时没有可见的非机械同伴在旁',killed:'目标先阵亡',
        lost:'天狐阵亡，离间解除',expired:'时限内没有向战兵普攻'})[c.mode];
    }
    if(c.kind==='plume'){
      if(!c.partner)return c.mode==='other'?'只打中工人、建筑或守兽，未能寄剑':'身边没有可接剑的普通地面战兵';
      return race(u.team).defs[c.partner].name+'接剑，追击 '+c.count+' 次，实伤 '+c.amount+
        ({start:'，终局时尚在等待',swing:'，终局时仍有余剑',expired:'，时间到',full:'，两剑已用尽',
          broken:'，同伴阵亡或晋升',lost:'，剑灵阵亡',range:'，两人相隔过远',wall:'，地形阻隔'})[c.mode];
    }
    if(c.kind==='bar'){
      if(!c.partner)return '仅封关，未找到普通地面战兵接应';
      return race(u.team).defs[c.partner].name+'接应，截停 '+c.count+' 人'+
        ({start:'，终局时尚未合闸完毕',stop:'，终局时仍在守线',expired:'，时间到',full:'，两次用尽',
          broken:'，接应兵阵亡或晋升',lost:'，上将阵亡',range:'，拉得过远',wall:'，地形阻隔'})[c.mode];
    }
    if(c.kind==='forget'){
      if(c.mode==='refund')return race(u.team).defs[c.partner].name+'取回 '+c.amount+
        ' 秒战技冷却，'+(c.recast==null?'未提前再用':'提前施放'+race(u.team).defs[c.partner].skill.name);
      return ({mark:'终局时还时未结算',other:'主目标不受还时影响',kill:'主击收残',blocked:'主击被挡',
        alone:'引灯中没有正在等战技的普通兵',lost:'河母阵亡',broken:'接灯兵阵亡或晋升',killed:'目标先阵亡',
        ready:'接灯兵战技已自然就绪',expired:'时限内未主击普通兵'})[c.mode];
    }
    if(c.kind==='bolt'){
      if(c.mode==='local')return '原地解围，命中 '+c.count+' 人';
      const who=race(u.team).defs[c.partner].name+'接应，';
      return who+(c.mode==='hit'?'落雷命中 '+c.count+' 人，实伤 '+c.amount:
        ({pending:'终局时雷未落下',miss:'落雷未造成伤害',broken:'接应兵离开、阵亡或晋升',lost:'鹿君阵亡',fog:'失去落点视野'})[c.mode]);
    }
    if(c.kind==='coil'){
      const who=c.partner?race(u.team).defs[c.partner].name+'接应，':'';
      return who+(c.mode==='pull'?'拖动 '+c.amount+' 格':({
        finish:'双倍收残',blocked:'首击被挡',early:'首击击杀',other:'未选地面战兵',alone:'缺少普通地面兵',
        clean:'结算时没有蛇毒',kill:'猎物先阵亡',lost:'接应兵阵亡或晋升',interrupt:'蛇君阵亡',
        range:'猎物脱离视野或距离过远',block:'近身或路径被挡',mark:'终局时仍在牵猎'})[c.mode]);
    }
    if(c.kind==='suture'){
      if(!c.patients)return '无普通伤兵留针';
      const parts=c.visits.map(v=>{
        const who=race(u.team).defs[v.partner].name;
        if(v.mode==='return')return who+(v.amount?'复诊回 '+v.amount+' 血':'复诊解控');
        return who+({seal:'封脉',lost:'阵亡',expire:'留针到期',interrupt:'因国手阵亡中断',promote:'晋升撤针'})[v.mode];
      });
      if(c.visits.length<c.patients)parts.push('终局时仍带针');
      return parts.join('，');
    }
    if(c.kind==='feast'){
      if(!c.drops)return u.died!=null&&u.died<c.until?'鬼王阵亡，未落魂食':
        duration<c.until?'终局前未落魂食':'4 秒内未落魂食';
      const left=c.drops-c.denied-c.expired-c.count,details=[];
      if(c.count){
        details.push(c.guests.map(k=>race(u.team).defs[k].name).join('、')+'接食');
        if(c.amount)details.push('回 '+c.amount+' 血');
        if(c.saved)details.push('Q 减 '+Number(c.saved.toFixed(2))+' 秒');
        if(c.wasted)details.push('浪费 '+c.wasted+' 份');
      }
      if(c.denied)details.push('被踩碎 '+c.denied+' 份');
      if(c.expired)details.push('过期 '+c.expired+' 份');
      if(left)details.push((u.died!=null?'阵亡中断 ':'终局未取 ')+left+' 份');
      return details.join('，');
    }
    if(c.kind==='rainbow'){
      const prefix=c.stripped?'破护体，':'';
      if(c.count)return prefix+'格挡 '+c.count+' 次，护住 '+
        [...new Set(c.protected)].map(k=>race(u.team).defs[k].name).join('、');
      return prefix+({finish:c.killed?'双倍收残，击杀目标':'双倍追击，目标存活',kill:'首击击杀，未问剑',
        other:'工人或守兽未触发问剑',lost:'目标先阵亡',interrupted:'剑仙阵亡中断',
        expired:'4 秒内未挡到普攻',mark:'终局时仍在问剑'})[c.mode];
    }
    if(c.kind==='thorn'){
      if(c.partner){
        const who=race(u.team).defs[c.partner].name;
        return who+'接力，'+(c.count?'迸棘波及 '+c.count+' 人，造成 '+c.amount+' 伤害':'附近没有旁敌');
      }
      return ({kill:'主目标阵亡，未留刺',other:'未点中战兵',lost:'带刺者在接力前阵亡',
        interrupted:'兽王阵亡中断',expired:'4 秒内未接上主击',mark:'终局时仍在等接力'})[c.mode];
    }
    if(c.kind==='ride'){
      if(c.mode==='other')return '命中工人或守兽，无回马';
      if(c.mode==='finish')return c.killed?'双倍追击，击杀战兵':'双倍追击，目标存活';
      if(!c.count)return u.died!=null&&u.died<c.until?'龙骧阵亡，未会合':duration<c.until?'终局前未会合':'5 秒内未会合';
      const who=race(u.team).defs[c.partner].name;
      if(!c.amount)return who+'接应，踏雪原已就绪';
      return who+'接应，省 '+Number(c.amount.toFixed(2))+' 秒'+(c.recast!=null?'，已提前踏雪':'，未提前踏雪');
    }
    if(c.kind==='passage'){
      if(!c.amount)return '附近无普通地面战兵，船主仍可自保';
      const detail=c.remaining==null?'':'，3 秒后存活 '+c.remaining;
      const why=u.died!==null&&u.died<c.until?'，船主阵亡中断':duration<c.until?'，终局截断':'';
      return '借道移动 '+c.count+'/'+c.amount+' 人'+detail+why;
    }
    if(c.kind==='moon'){
      if(!c.resolved){
        if(c.cancelled==='range')return '月主离落点太远，回月中断';
        if(u.died!==null&&u.died<=c.until)return '月主阵亡，回月中断';
        return duration<c.until?'终局前未折返':'回月未结算';
      }
      const escort=c.relay&&teams[u.team].units.find(a=>a.id===c.relay);
      const support=escort?def(u.team,escort).name+'接应':'无人接应';
      if(!c.count)return '未扫到敌兵，'+support;
      const sweep='扫到 '+c.count+' 人，'+support;
      if(!c.relay)return sweep;
      return sweep+(c.extra?'，'+c.extra+' 人共受 '+fmt(c.amount)+' 点水伤':'，未追加水伤');
    }
    if(!c.count){
      if(c.kind==='transfer')return '未转魂';
      const missed=c.kind==='volley'?'未跟射':c.kind==='turn'?'未断后':'未触发';
      if(u.died!==null&&u.died<c.until)return '阵亡前'+missed;
      if(duration<c.until)return '终局前'+missed;
      return missed;
    }
    const n=c.count,v=c.amount>0&&c.amount<.5?'不足 1':fmt(c.amount);
    switch(c.kind){
      case 'cover':return '格挡 '+n+' 次';
      case 'cross':return '夹击 '+n+' 人';
      case 'hunt':return '普攻刷新 '+n+' 人次';
      case 'sand':return '定身 '+n+' 人';
      case 'mirror':return '代挡 '+v+' 点伤害';
      case 'dream':case 'ferry':return '为 '+n+' 人恢复 '+v+' 点生命';
      case 'echo':return '回击 '+n+' 次，造成 '+v+' 点伤害';
      case 'transfer':return '转魂给 '+n+' 人，恢复 '+v+' 点生命';
      case 'volley':return '空军跟射 '+n+' 次，主击 '+v+' 点伤害';
      case 'turn':return (c.triggered>c.started?'断后用时 '+Math.round((c.triggered-c.started)*100)/100+' 秒':'立即断后')+'，解控 '+v+' 人';
      default:return '触发 '+n+' 次';
    }
  }
  // Compare two casts of the same field. Never rank healing against control
  // or treat a window cut short by the end of the match as a missed chance.
  function pickTactic(){
    const examples=team=>team.heroes.filter(u=>u.tactics?.length).map(hero=>{
      const casts=hero.tactics;
      if(casts[0].kind==='rivet'){
        return {hero,hit:casts.find(c=>c.count),miss:casts.find(c=>!c.count&&c.resolved!=null)};
      }
      if(casts[0].kind==='watchfire'){
        return {hero,hit:casts.find(c=>c.count===2)||casts.find(c=>c.count)||casts.find(c=>c.mode==='chase'),
          miss:casts.find(c=>!c.count&&c.ally)||casts.find(c=>['miss','expired','lost','empty'].includes(c.mode))};
      }
      if(casts[0].kind==='lamp')return {hero,hit:casts.find(c=>c.mode==='home')||casts.find(c=>c.mode==='local'),
        miss:casts.find(c=>['lost','late','break','fallen','hero'].includes(c.mode))};
      if(casts[0].kind==='flood'){
        return {hero,hit:casts.find(c=>c.mode==='split')||casts.find(c=>c.mode==='local'),
          miss:casts.find(c=>['lost','far','miss','hit'].includes(c.mode))};
      }
      if(casts[0].kind==='zenith'){
        return {hero,hit:casts.find(c=>c.mode==='lock'),miss:casts.find(c=>c.mode==='guard')||
          casts.find(c=>['lost','far','fog','down'].includes(c.mode))};
      }
      if(casts[0].kind==='recoil'){
        return {hero,hit:casts.find(c=>c.count>=2),miss:casts.find(c=>c.count<=1)};
      }
      if(casts[0].kind==='wingcut'){
        return {hero,hit:casts.find(c=>c.count===2)||casts.find(c=>c.count)||casts.find(c=>c.mode==='siege'),
          miss:casts.find(c=>['alone','lost','down','fog','blocked'].includes(c.mode))};
      }
      if(casts[0].kind==='paper'){
        return {hero,hit:casts.find(c=>c.count===2)||casts.find(c=>c.count),
          miss:casts.find(c=>!c.count&&c.fort&&c.resolved!=null)};
      }
      if(casts[0].kind==='lotus'){
        return {hero,hit:casts.find(c=>c.mode==='release')||casts.find(c=>c.mode==='end'),
          miss:casts.find(c=>['lost','break'].includes(c.mode))};
      }
      if(casts[0].kind==='lava'){
        return {hero,hit:casts.find(c=>c.targets.some(a=>a.late))||casts.find(c=>c.count),
          miss:casts.find(c=>!c.count&&['miss','lost'].includes(c.mode))};
      }
      if(casts[0].kind==='ram'){
        return {hero,hit:casts.find(c=>c.mode==='impact'&&c.count)||casts.find(c=>c.count),
          miss:casts.find(c=>['root','cancel','lost','block'].includes(c.mode)||c.mode==='impact'&&!c.count&&!c.fort)};
      }
      if(casts[0].kind==='edict'){
        return {hero,hit:casts.find(c=>c.mode==='collect')||casts.find(c=>c.mode==='finish'),
          miss:casts.find(c=>['lost','range','fog','expire','shield'].includes(c.mode))};
      }
      if(casts[0].kind==='blade'){
        return {hero,hit:casts.find(c=>c.mode==='split')||casts.find(c=>c.mode==='siege'||c.mode==='unit'&&c.count),
          miss:casts.find(c=>c.mode==='lost'||c.mode==='fog'||c.mode==='unit'&&!c.count)};
      }
      if(casts[0].kind==='eclipse'){
        return {hero,hit:casts.find(c=>c.mode==='relay')||casts.find(c=>c.mode==='near'),
          miss:casts.find(c=>['none','expire','lost','empty'].includes(c.mode))};
      }
      if(casts[0].kind==='sidereal'){
        const hit=casts.filter(c=>c.mode==='second').sort((a,b)=>b.extra-a.extra||b.count-a.count)[0];
        return {hero,hit,miss:casts.find(c=>c.mode==='lost'||c.mode==='silence')};
      }
      if(casts[0].kind==='finale'){
        const hit=casts.find(c=>c.mode==='burst');
        const miss=casts.find(c=>['empty','lost','alone'].includes(c.mode));
        return {hero,hit,miss};
      }
      if(casts[0].kind==='bulwark'||casts[0].kind==='swoop'||casts[0].kind==='breach'||casts[0].kind==='pursuit'||casts[0].kind==='wake'||casts[0].kind==='thunder'||casts[0].kind==='skyway'){
        const hit=casts.slice().sort((a,b)=>b.count-a.count).find(c=>c.count);
        return {hero,hit,miss:casts.find(c=>!c.count&&c.mode!=='start')};
      }
      if(casts[0].kind==='convoy'){
        const hit=casts.find(c=>c.count===2)||casts.find(c=>c.count);
        const miss=casts.find(c=>!c.count&&!c.riders.some(a=>a.mode==='wait'));
        return {hero,hit,miss};
      }
      if(casts[0].kind==='plume'){
        const hit=casts.find(c=>c.count===2)||casts.find(c=>c.count);
        const miss=casts.find(c=>!c.count&&c.mode!=='start');
        return {hero,hit,miss};
      }
      if(casts[0].kind==='bar'){
        const hit=casts.find(c=>c.count===2)||casts.find(c=>c.count);
        const miss=casts.find(c=>!c.count&&c.mode!=='start');
        return {hero,hit,miss};
      }
      if(casts[0].kind==='lure'){
        return {hero,hit:casts.find(c=>c.count),miss:casts.find(c=>!c.count&&c.mode!=='mark')};
      }
      if(casts[0].kind==='forget'){
        const hit=casts.find(c=>c.recast!=null)||casts.find(c=>c.mode==='refund')||casts.find(c=>c.mode==='kill');
        const miss=casts.find(c=>['alone','broken','killed','ready','lost','expired','other'].includes(c.mode));
        return {hero,hit,miss};
      }
      if(casts[0].kind==='bolt'){
        const hit=casts.find(c=>c.mode==='hit')||casts.find(c=>c.mode==='local'&&c.count);
        const miss=casts.find(c=>['broken','lost','fog','miss'].includes(c.mode));
        return {hero,hit,miss};
      }
      if(casts[0].kind==='coil'){
        const hit=casts.find(c=>c.count)||casts.find(c=>['kill','early','finish'].includes(c.mode));
        const miss=casts.find(c=>['clean','lost','interrupt','range','block','alone'].includes(c.mode));
        return {hero,hit,miss};
      }
      if(casts[0].kind==='suture'){
        const hit=casts.find(c=>c.count===2)||casts.find(c=>c.count);
        const miss=casts.find(c=>!c.count&&c.patients&&c.visits.length===c.patients);
        return {hero,hit,miss};
      }
      if(casts[0].kind==='feast'){
        const hit=casts.find(c=>c.count>c.wasted);
        const miss=casts.find(c=>!c.amount&&!c.saved&&(c.denied||c.expired||c.wasted||
          !c.drops&&c.until<=duration&&(hero.died==null||hero.died>=c.until)));
        return {hero,hit,miss};
      }
      if(casts[0].kind==='rainbow'){
        const hit=casts.find(c=>c.count)||casts.find(c=>c.stripped||c.killed);
        const miss=casts.find(c=>c!==hit&&!c.stripped&&c.mode==='expired');
        return {hero,hit,miss};
      }
      if(casts[0].kind==='ride'){
        const hit=casts.find(c=>c.recast!=null)||casts.find(c=>c.mode==='finish'&&c.killed)||casts.find(c=>c.count);
        const miss=casts.find(c=>c!==hit&&c.mode==='return'&&c.recast==null&&c.until<=duration&&(hero.died===null||hero.died>=c.until));
        return {hero,hit,miss};
      }
      if(casts[0].kind==='moon'){
        const returns=casts.filter(c=>c.resolved);
        const hit=returns.filter(c=>c.count).sort((a,b)=>b.extra-a.extra||b.count-a.count||b.amount-a.amount)[0];
        const miss=(hit?.extra&&returns.find(c=>c.count&&!c.relay))||
          returns.find(c=>!c.count)||casts.find(c=>c.cancelled==='range');
        return {hero,hit,miss};
      }
      const hit=casts.filter(c=>c.count).sort((a,b)=>b.count-a.count||b.amount-a.amount)[0];
      const miss=casts.find(c=>!c.count&&c.until<=duration&&(hero.died===null||hero.died>=c.until));
      return {hero,hit,miss};
    });
    const ours=examples(own),counter=examples(enemy).find(a=>a.hit);
    return ours.find(a=>a.hit&&a.miss)||ours.find(a=>a.miss)||(!win&&counter)||ours.find(a=>a.hit)||counter||ours[0];
  }
  function guidance(u,casts=u.tactics){
    const s=def(u.team,u).advanced,t=s[u.tactics[0].kind]||s.tactic;
    if(u.team===me&&s.rivet){
      if(casts.some(c=>c.mode==='site'))return '工地只能抢修和保护。等完工再开绝技，才能让地兵引弩';
      if(casts.some(c=>c.mode==='breach'))return '封垒只留即时修复。等停修结束再架弩';
      if(casts.some(c=>c.mode==='far'))return '大匠留在楼边 6 格内。要回主城，可先让普通墨工接手抢修';
      if(casts.some(c=>!c.targets.length&&c.resolved!=null))return '让校尉和连弩在楼边 5 格内各打一名敌方地兵。附近没有援兵就留招守主城';
      if(casts.some(c=>!c.count&&c.resolved!=null))return '等敌军停下来拆楼，或配合定身再引弩';
      return s.rivet.advice;
    }
    if(u.team===me&&s.watchfire){
      if(casts.some(c=>c.mode==='far'))return '飞得太远会断灯。交灯后和伤兵一起撤，保持在 6 格内';
      if(casts.some(c=>c.mode==='expired'))return '得灯后有 4 秒。手动 Q 追第二人，或早按 M 飞回受伤的挑灯女身边';
      if(casts.some(c=>c.ally&&!c.count))return '回灯只挡远处战兵的普攻主击。近战贴身时先让锁魂差减速，或留 Q 收尾';
      if(casts.some(c=>c.mode==='miss'))return '等挑灯女压低敌军血量再按 E，留拘魄收尾得灯';
      return s.watchfire.advice;
    }
    if(u.team===me&&s.lamp){
      if(casts.some(c=>c.mode==='break'))return '先让标记伤兵进圈再复工，提前离岗会断掉归灯';
      if(casts.some(c=>['lost','fallen','late'].includes(c.mode)))return '救援未赶上。先让玄龟断后，缩短伤兵回撤距离，或保留近身护体';
      return s.lamp.advice;
    }
    if(u.team===me&&s.flood){
      if(casts.some(c=>c.mode==='miss'))return '水道打空。等鸣砂蝎减速再点地兵，贴身时可先停止再按 E 留住一群';
      if(casts.some(c=>c.mode==='lost'||c.mode==='far'))return '让夔牛接住突进，再从侧面切开后排。出手后别离落点超过 10 格';
      if(casts.some(c=>c.mode==='hit'))return '墙和兵身会挡住推离。换个方向开分潮，或留近身毒雨配合蛇瘴';
      return s.flood.advice;
    }
    if(u.team===me&&s.zenith){
      if(casts.some(c=>c.mode==='guard'))return '对手派兵接应。留星火和春雷，等接应兵靠拢再弹射';
      if(casts.some(c=>c.mode==='down'))return '目标先倒下了。下次点名能扛住首轮的敌将，让天女先处理残兵';
      if(casts.some(c=>['lost','far','fog'].includes(c.mode)))return '提前撤出或丢失视野会断开孤星。让镜花灵先减速，鹏皇跟在玄龟侧后';
      return s.zenith.advice;
    }
    if(u.team===me&&s.recoil){
      if(casts.some(c=>c.mode==='return'&&c.count===1&&c.extra>1.5))return '只击中一人就提前收鳞。下局可等射手聚在一起，或让卷鳞工先撤';
      if(casts.some(c=>c.riders?.length))return '无战兵接应时，追猎能给工人提速。按 M 横撤，等赤尾驳赶到再回矿';
      return s.recoil.advice;
    }
    if(u.team===me&&s.wingcut){
      if(casts.some(c=>c.mode==='down'))return '带火者倒下会熄火。挑满血前排点名，随后转火，等跟兵被定住再放落火';
      if(casts.some(c=>c.mode==='fog'||c.mode==='lost'))return '用风筝斥候保持视野，落火后按 M 退到弩手身后保舰';
      if(casts.some(c=>c.mode==='alone'))return '对手分兵时可以直接焚城。等两队地兵汇合再点前排截援';
      if(casts.every(c=>c.mode==='siege'))return '连续拆楼时，留意侧方援兵。让破城机接手，御座点名带队的地兵';
      return s.wingcut.advice;
    }
    if(u.team===me&&s.paper){
      if(casts.some(c=>c.mode==='away'))return '离栈就会关门。等运货工人走近再开门，司祝按 H 驻守，封手后再撤';
      if(casts.every(c=>!c.fort))return '修楼也会消耗绝技。若矿线将遇袭，可先用纸遁补栈，把买路留给返矿工人';
      if(casts.some(c=>c.fort&&!c.count&&c.resolved!=null))return '开门一秒后才收货。等敌方普通地兵接近、工人快到时再开门';
      return s.paper.advice;
    }
    if(u.team===me&&s.lotus){
      if(casts.some(c=>['break','lost'].includes(c.mode)))return '破护和阵亡都会清空蓄莲。让御剑客贴近，危险前提前还愿';
      if(casts.some(c=>c.mode==='release'))return '还愿后明王失去自己的金身。让玄龟顶上接战，或守满五秒再撤';
      return '守满金身能多挡几轮。若普通地兵先扛不住，回到伤兵旁再按 E 还愿';
    }
    if(u.team===me&&s.lava){
      if(casts.some(c=>c.mode==='lost'))return '敌人能切到猿尊时，先让赤尾驳拦人，或留近身焚天自保';
      if(casts.some(c=>c.mode==='miss'))return '地兵能在预警时穿过火线。等鸣砂蝎减速，或把截流留给下一队增援';
      if(casts.some(c=>c.fort))return '截流只拦守军。让普通熔山猿用赤岩击拆塔，豪彘趁灼烧追击';
    }
    if(u.team===me&&s.ram){
      if(casts.some(c=>c.mode==='block'))return '有敌兵或地形挡路。换侧点名，或等连弩先清前排再冲关';
      if(casts.some(c=>['lost','root','cancel'].includes(c.mode)))return '等敌方定身交掉，或在后排旁原地震击。冲关途中无法凿山';
      if(casts.some(c=>c.mode==='impact'&&c.fort))return '落锤不伤建筑，留凿山接上，普通连弩与破城机在后方跟进';
    }
    if(u.team===me&&s.edict){
      if(casts.some(c=>c.mode==='range'||c.mode==='fog'))return '让百目纸鸢先探视野，锁魂差拦截退路。大判与目标相隔不超过 10 格';
      if(casts.some(c=>c.mode==='lost'))return '先保住大判，锁魂差截住近身敌人，再让两名挑灯女集火';
      if(casts.some(c=>c.mode==='expire'))return '一人连打两次不能合判。让第二名普通兵跟上，或等敌军不足四成再放';
    }
    if(u.team===me&&s.blade){
      if(casts.some(c=>c.mode==='lost'||c.mode==='fog'))return '玄龟顶住，留云海鲸照住目标，等三剑落下再撤';
      if(casts.some(c=>c.mode==='split'))return '守军挡剑后会破甲。把剑雨留到分锋落下，再让普通剑阵跟进';
      if(casts.some(c=>c.mode==='unit'&&!c.count))return '不要把剑域交给孤立残兵。换侧点建筑，迫使敌军进圈';
    }
    if(u.team===me&&s.eclipse){
      if(casts.some(c=>c.mode==='lost'))return '让普通驳冲向医官，兽皇暂留在豪彘身边。传啸命中前要保住兽皇';
      if(casts.some(c=>c.mode==='none'||c.mode==='empty'))return '等普通战兵进追猎范围，或留到敌兵靠近再用吞声';
      if(casts.some(c=>c.mode==='expire'))return '让毕方绕过前排靠近后方法师。对面分得太开时，留到贴身再用吞声';
    }
    if(u.team===me&&s.sidereal){
      if(casts.some(c=>c.mode==='silence'))return '先等对手交掉禁法再换阵。看到国师身边的倒计时，及时掩护他';
      if(casts.some(c=>c.mode==='lost'))return '先让玄盾挡住追兵，再开 E 退向弩手。国师要活到第二轮';
      if(casts.every(c=>c.mode==='second'&&!c.extra))return '守住原队能续速。要换一翼，就在首轮后带国师走向用过 Q 的普通战兵';
    }
    if(u.team===me&&s.finale){
      if(casts.some(c=>c.mode==='empty'))return '对手已退，等锁魂差减速留人再走出圈。原地守到倒计时结束也能保留碎骨';
      if(casts.some(c=>c.mode==='lost'))return '准备撤退就早开末场，别等最后一击。敌军紧贴傀皇时也能留下断后';
      if(casts.some(c=>c.mode==='alone'))return '让普通锁魂差或饿鬼群留在骨圈里，只撤傀皇。工人、英雄和飞兵无法接应';
      if(casts.some(c=>c.mode==='stay'))return '想提前打出碎骨，开大后只让傀皇在 3 秒内走出圈';
    }
    if(u.team===me&&s.bulwark){
      if(casts.some(c=>c.mode==='lost'))return '玄武会亲自承伤。先用 Q 接敌，退到周天仪前再开 E 断后';
      if(casts.some(c=>c.mode==='end'&&!c.count))return '等普通月轮绕到背后再开 E，横移跟住敌射手。全是近战时可留给贴身震击';
    }
    if(u.team===me&&s.swoop){
      if(casts.some(c=>c.mode==='lost'))return '先让豪彘吸引火力，再从侧面点射手。预警中别冲进守塔射程';
      if(casts.some(c=>c.mode==='escape'))return '普通地兵要在敌人 6.5 格内。预警中侧飞拉开夹角，别离目标超过 8 格';
      if(casts.some(c=>c.mode==='empty'))return '收残可用焚羽。想掩护空军过线，给敌方第二排射手留一次赤天流焰';
    }
    if(u.team===me&&s.breach){
      if(casts.some(c=>c.mode==='lost'&&!c.count))return '开大后把重楼拉回盾后。普通兵可留在前面接应';
      if(casts.some(c=>c.fort&&c.mode==='expire'))return '先让普通连弩进入射程，再点守塔开大。先头部队来不及时，改点援军';
      if(casts.some(c=>!c.fort&&!c.count&&c.mode==='expire'))return '等追兵靠近玄盾再点名，落点不会跟着敌人移动。对方都上天时可以改封塔';
      if(casts.some(c=>c.fort&&c.mode==='gone'))return '直接拆掉也是战果。能用叩关收尾时，把大招留给援军';
    }
    if(u.team===me&&s.pursuit){
      if(casts.some(c=>c.mode==='alone'))return '等普通锁魂差贴上敌人再按 E，或点名正在追击挑灯女的敌人';
      if(casts.some(c=>c.mode==='held'))return '对手守在原地时，普通兵可以绕向侧翼。对方转身追击再用索魂';
      if(casts.some(c=>c.mode==='broken'||c.mode==='lost'))return '让地面兵先占住近侧。天鸢从侧面贴近，保住视野，别追出十格';
      if(casts.some(c=>c.mode==='blocked'))return '回拉会被挡住。可以先等目标走出狭口再开 E';
      if(casts.some(c=>c.mode==='none'||c.mode==='gone'))return '收掉残兵也有价值。想拦住下一波，改点有普通兵跟进的地面目标';
    }
    if(u.team===me&&s.wake){
      if(casts.some(c=>c.mode==='broken'))return '接歌兵要撑过一秒起调。先让玄龟挡住火力，再点名它身边的敌人';
      if(casts.some(c=>c.mode==='promote'))return '先让普通兵接唱再晋升，或把绝技落点换到另一个同伴身旁';
      if(casts.some(c=>c.mode==='lost'))return '开大后天舟可以离开前线。先避开对空火力，再按 Q 救队友';
      if(casts.some(c=>c.mode==='alone'))return '天舟可单独清线。需要救前排时，右键点名普通战兵身边的敌人再开 E';
      if(casts.some(c=>c.extra>0))return '把提前唱出的秒数算进下次守点。让织梦蝶先开护体，天舟可以晚几秒接唱';
    }
    if(u.team===me&&s.thunder){
      if(casts.some(c=>c.mode==='lost'))return '夔王要活过 1.1 秒。开大后先退回普通驳身后';
      if(casts.some(c=>c.mode==='blocked'))return '敌兵背靠墙或堵成数排。试着点名阵侧战兵，让外侧的护卫往空地退';
      if(casts.some(c=>c.mode==='none'))return '空军能吃到大荒鸣震，但要分群就得靠近地面战兵';
      if(casts.some(c=>c.mode==='miss'))return '让巴蛇先绞住援军，等他们靠近前排再震开，或保留追猎用于撤退';
    }
    if(u.team===me&&s.skyway){
      if(casts.some(c=>c.mode==='lost'))return '放完向己方盾弩撤离，云阙要活过 1.1 秒预警';
      if(casts.some(c=>c.mode==='miss'&&!c.guide))return '先用流火或斥候破云，再朝敌方射手点名，航线多延伸 3 格';
      if(casts.some(c=>c.mode==='miss'))return '等射手停下再侧击，让航线沿着后排展开';
    }
    if(u.team===me&&s.convoy){
      const failed=mode=>casts.some(c=>c.riders.some(a=>a.mode===mode));
      if(failed('lost'))return '帝辇退到慢兵身边换肩，别停在塔下等援军';
      if(failed('wall')||failed('range'))return '从桥口回头接驾，经过拐角前先会合，别拉开超过 10 格';
      if(failed('expired'))return '远程兵会停下攻击。帝辇主动回头，向他们靠到 2.5 格内';
      if(casts.some(c=>c.mode==='alone'))return '让判官、巨傀或挑灯女跟在 3 至 9 格处，再开百鬼抬轿';
    }
    if(u.team===me&&s.lure){
      if(casts.some(c=>c.mode==='clean'))return '让普通巴蛇、毕方或巫狐补毒火，留到被标记者普攻时';
      if(casts.some(c=>c.mode==='alone'||c.mode==='hidden'))return '等第二队进窄口再反打。敌人分散就转追残兵，别追进雾里';
      if(casts.some(c=>c.mode==='lost'))return '开大后往夔牛身后退，保住天狐才能离间';
      if(casts.some(c=>['killed','none','expired'].includes(c.mode)))return '点名还能扛住惑心、正要还手的敌兵，别把离间交给孤身残兵';
    }
    if(u.team===me&&s.plume){
      if(casts.some(c=>c.mode==='alone'))return '靠近普通御剑客 4.5 格内再开飞花逐月，让天女留在后排';
      if(casts.some(c=>c.mode==='range'||c.mode==='wall'))return '往同伴身后退，保持直线相通，别拉开超过 6.5 格';
      if(casts.some(c=>c.mode==='other'))return '清工或拆城可以留 E，等对手派战兵回防再寄剑';
      if(casts.some(c=>c.mode==='broken'||c.mode==='lost'))return '让玄龟顶住正面，选健康的普通兵接剑。残血剑灵可以先退';
      if(casts.some(c=>c.mode==='expired'&&!c.count))return '同伴用普攻主击地面战兵。剑灵离开近战距离，但不要离敌人超过 9 格';
    }
    if(u.team===me&&s.bar){
      if(casts.some(c=>c.mode==='alone'))return '让普通盾兵站在上将侧边 2 至 5.5 格处，再开封关';
      if(casts.some(c=>c.mode==='range'||c.mode==='wall'))return '守在同一侧，别隔着障碍，拉到 6.5 格前让一端先停';
      if(casts.some(c=>c.mode==='broken'||c.mode==='lost'))return '用医官保住守线的两人，接应兵可以等合闸结束再晋升';
      if(casts.some(c=>c.mode==='expired'&&!c.count))return '留到敌人为争矿开始移动，再横向拉线。对射时可留 E 防侧袭';
    }
    if(u.team===me&&s.forget){
      if(casts.some(c=>c.mode==='alone'||c.mode==='ready'))return '先让挑灯女吹灯或锁魂差勾魄，确认它在引灯范围内再放断前尘';
      if(casts.some(c=>c.mode==='refund'&&c.recast==null))return '战技已归还，趁接灯兵还在场，选中它按 Q 或开启自动施法';
      if(casts.some(c=>c.mode==='lost'||c.mode==='broken'))return '让锁魂差顶在前排，河母与接灯者退到灯后，等标记目标出手';
      if(casts.some(c=>c.mode==='expired'||c.mode==='other'||c.mode==='killed'))return '点名正在追击普通兵且扛得住主击的非机械战兵。对手撤开就收拢队形';
    }
    if(u.team!==me&&s.bolt&&casts.every(c=>c.mode==='local'))return '先用一队前排逼出原地惊蛰，等减速结束再从另一路切鹿君。远处见雷圈就散开';
    if(u.team===me&&s.bolt){
      if(casts.some(c=>c.mode==='broken'))return '让接应兵在落点旁多守一秒，等雷落下再撤退或晋升';
      if(casts.some(c=>c.mode==='miss'))return '先让镜花灵减速追兵，再把雷落在它们脚下。开阔地上可留招防突进';
      if(casts.some(c=>c.mode==='fog'||c.mode==='lost'))return '留御剑客照亮落点，鹿君放招后往回撤';
    }
    if(u.team===me&&s.coil){
      if(casts.some(c=>c.mode==='block'))return '换到侧翼，让普通豪彘站在蛇君身旁接应，绕开挡路的前排';
      if(casts.some(c=>c.mode==='clean'))return '先让普通巴蛇补一口毒，再点名开吞象。灼烧不算蛇毒';
      if(casts.some(c=>c.mode==='range'))return '先绞缠，再拉近接应兵，别让猎物走出 6.5 格或逃入迷雾';
      if(casts.some(c=>c.mode==='lost'||c.mode==='alone'))return '先让普通地面战兵进入蛇君 3.5 格内，等牵猎结束再晋升接应兵';
    }
    if(u.team===me&&s.suture){
      const visits=casts.flatMap(c=>c.visits);
      if(visits.some(v=>v.mode==='interrupt'))return '让国手站到盾后。残兵向他撤回时，留一名校尉挡住追兵';
      if(visits.some(v=>v.mode==='lost'))return '伤兵还扛得住下一击时就开回春，给撤离留够时间';
      if(visits.some(v=>v.mode==='expire'))return '等留针亮起再用护体普攻，或把伤兵往国手身边拉至少 1.5 格';
      if(!visits.length)return '洗墨可以单独救急。要打反击，等普通战兵受伤、举盾再开回春';
    }
    if(u.team===me&&s.feast){
      if(casts.some(c=>c.denied))return '敌军抢先踩碎魂食。下局把残兵引到己方前排再开饕餮';
      if(casts.some(c=>c.wasted))return '满血且战技就绪也会吃掉魂食。先用战技，或让伤兵站得更近';
      if(casts.some(c=>c.expired))return '先看落点，再派普通地面战兵接食。若要穿过敌阵，保住伤兵更重要';
    }
    if(u.team===me&&s.rainbow&&casts.some(c=>c.mode==='expired'))return '点名正追普通兵的对手，留在 4.5 格内。若对方改打剑仙，开剑罡扛伤';
    if(u.team===me&&s.rainbow&&casts.some(c=>c.mode==='interrupted'))return '等普通兵赶到再问剑，留剑罡防对方集火';
    if(u.team===me&&s.thorn&&casts.some(c=>c.mode==='empty'))return '等追兵靠拢再点前排，带刺者已经离群就换目标';
    if(u.team===me&&s.thorn&&casts.some(c=>c.mode==='kill'||c.mode==='lost'))return '想打到后排时，把 E 留给能撑过第一轮的前排';
    if(u.team===me&&s.ride&&casts.some(c=>c.count&&!c.amount))return '先用踏雪，再回到普通地面战兵身边，避免白跑一趟';
    if(u.team===me&&s.passage&&casts.every(c=>!c.amount))return '让船主靠近普通地面战兵，开招前看谁标着「可借道」';
    if(u.team===me&&s.moon){
      if(casts.some(c=>c.cancelled==='range'))return '放招后横移调整方向，别退到落点 '+s.moon.reach+' 格外';
      if(casts.some(c=>c.count&&!c.relay))return '把御剑客留在月主和落点之间，横移让回月扫到首波外的敌兵';
    }
    return u.team===me?t.advice:t.counter;
  }
  function tacticCard(){
    if(!lesson)return '';
    const {hero:u,hit,miss}=lesson,us=u.team===me;
    const casts=[us&&miss,hit].filter(Boolean).sort((a,b)=>a.started-b.started);
    if(!casts.length)casts.push(u.tactics.at(-1));
    return '<button class="rvLesson" data-review="tactic:'+u.id+'">'+
      '<b class="'+(us?'rvJade':'rvRed')+'">'+side(u.team)+' · '+esc(name(u))+'「'+esc(casts[0].name)+'」</b>'+
      '<span class="rvExamples">'+casts.map(c=>'<span><time>'+clock(c.started)+'</time>'+outcome(u,c)+'</span>').join('')+'</span>'+
      '<span class="rvAdvice"><b>'+(us?'下局试试':'下局应对')+'</b>'+esc(guidance(u,casts))+'</span><small>逐次复盘　›</small></button>';
  }
  function tacticNote(casts){
    switch(casts[0].kind){
      case 'lure':return hint('离间化解 '+sum(casts,'count')+' 次普攻，转击共造成 '+sum(casts,'amount')+' 点实伤。惑心的伤害、吸血和压阵另计。');
      case 'rivet':return hint('重筑山河修复 '+Math.round(sum(casts,'extra'))+' 点耐久，地兵引弩 '+
        casts.reduce((n,c)=>n+c.targets.length,0)+' 次，命中 '+sum(casts,'count')+' 人次，实伤 '+sum(casts,'amount')+'。坚阵另计。');
      case 'watchfire':return hint('交灯 '+casts.filter(c=>c.ally).length+' 次，挡下远处主击 '+sum(casts,'count')+
        ' 次。耗灯追击 '+casts.filter(c=>c.mode==='chase').length+' 次。引灯号令另计。');
      case 'lamp':return hint('近身结界 '+casts.filter(c=>c.mode==='local').length+' 次，归灯接回 '+sum(casts,'count')+' 人，实疗 '+sum(casts,'amount')+'。含苞与归剑另计。');
      case 'flood':return hint('近身毒雨 '+casts.filter(c=>c.mode==='local').length+' 次。分潮推离 '+sum(casts,'count')+' 人次，共 '+sum(casts,'amount').toFixed(1)+' 格。压阵另计。');
      case 'zenith':return hint('孤星封攻 '+sum(casts,'count')+' 次，新增封攻 '+sum(casts,'extra').toFixed(1)+
        ' 秒。敌方成功接应 '+casts.filter(c=>c.mode==='guard').length+' 次。星坠降攻速另计。');
      case 'recoil':return hint('返震 '+casts.filter(c=>c.mode==='return').length+' 次，提前收鳞合计 '+sum(casts,'extra').toFixed(1)+
        ' 秒。两种裂土共命中 '+sum(casts,'count')+' 人次，实伤 '+Math.round(sum(casts,'amount'))+'。');
      case 'wingcut':return hint('焚城 '+casts.filter(c=>c.mode==='siege').length+' 次，衔焰定身 '+sum(casts,'count')+
        ' 人次，直接伤害 '+sum(casts,'extra')+'。余烬灼烧与齐射另计。');
      case 'paper':{
        const cargo=[0,0,0];
        for(const c of casts)for(const t of c.targets)cargo[t.kind]+=t.cost;
        return hint('买路封普攻 '+sum(casts,'count')+' 人次，支付 '+cargo[0]+' 金矿、'+cargo[1]+' 灵木、'+cargo[2]+' 魂火。封手不影响走位和施法。');
      }
      case 'lotus':return hint('还愿 '+casts.filter(c=>c.mode==='release').length+' 次，普通地兵实疗 '+sum(casts,'amount')+
        '，守满 '+casts.filter(c=>c.mode==='end').length+' 次。自身恢复与慈航另计。');
      case 'lava':return hint('近身焚天 '+casts.filter(c=>c.mode==='local').length+' 次，截流 '+
        casts.filter(c=>c.mode!=='local').length+' 次。两式合计命中 '+sum(casts,'count')+
        ' 人次，直击实伤 '+sum(casts,'amount')+'。灼烧和后续普攻另计。');
      case 'ram':return hint('原地震击 '+casts.filter(c=>c.mode==='local').length+' 次，冲关落锤 '+
        casts.filter(c=>c.mode==='impact'||c.mode==='block').length+' 次。两式合计命中 '+sum(casts,'count')+
        ' 人次，实伤 '+sum(casts,'amount')+'。冲关遇阻也会落锤，凿山伤害另计。');
      case 'edict':return hint('不足四成直接双倍 '+casts.filter(c=>c.mode==='finish').length+' 次，合判 '+
        casts.filter(c=>c.mode==='collect').length+' 次，追加实伤 '+sum(casts,'amount')+'。落笔只计算不同普通战兵的普攻主击。');
      case 'blade':return hint('点兵 '+casts.filter(c=>c.mode==='unit').length+' 次，分锋对建筑实伤 '+
        casts.filter(c=>c.fort).reduce((n,c)=>n+c.extra+c.amount,0)+'，守军共挡 '+sum(casts.filter(c=>c.mode==='split'),'count')+' 剑。普攻与剑雨另计。');
      case 'eclipse':return hint('近身吞声 '+casts.filter(c=>c.mode==='near').length+' 次，传啸命中 '+casts.filter(c=>c.mode==='relay').length+' 次，实际追加禁法 '+Number(sum(casts,'amount').toFixed(2))+' 秒。普攻禁法另计。');
      case 'sidereal':return hint('换阵接入 '+sum(casts,'extra')+' 人次，移星共缩短 '+Number(sum(casts,'amount').toFixed(2))+' 秒战技冷却。齐射仅在首轮发动。');
      case 'finale':return hint('留骨提前命中 '+sum(casts,'count')+' 人，实际伤害 '+sum(casts,'amount')+'。阵亡碎骨与丧钟另计。');
      case 'bulwark':return hint('替普通地兵接下 '+sum(casts,'count')+' 次远程普攻。记录按改向计算，溅射和技能仍可伤到队友。');
      case 'swoop':return hint('熏目压制 '+sum(casts,'count')+' 人次。敌兵仍能打地和施法，压阵与灼烧另计。');
      case 'breach':return hint('断援延后 '+sum(casts.filter(c=>!c.fort),'count')+' 人次，封垒接应 '+sum(casts.filter(c=>c.fort),'count')+' 次。建筑仍可出兵，计时不代表一定拦下了维修。');
      case 'pursuit':return hint('踩影回拉 '+sum(casts,'count')+' 次，共 '+Number(sum(casts,'amount').toFixed(2))+' 格。仅统计实际位移。索魂、窥魂和引灯另计。');
      case 'wake':return hint('借歌共救治 '+sum(casts,'count')+' 人次，实际恢复 '+Math.round(sum(casts,'amount'))+' 生命。提前施放的秒数顺延到下次冷却。星转仍以天舟为中心。');
      case 'thunder':return hint('分群震离 '+sum(casts,'count')+' 人次。被点名的战兵能自由移动，其他地面战兵从震心向外退。只统计实际位移，伤害与追猎另计。');
      case 'skyway':return hint('横云压制 '+sum(casts,'count')+' 人次。普攻射程缩至 3 格，持续 2.6 秒。直击、云帆掩护和齐射另计。');
      case 'convoy':return hint('接驾换肩 '+sum(casts,'count')+' 人次。每人分别计入，换肩不改变队友指令。百鬼抬轿和还魂独立生效。');
      case 'plume':return hint('寄剑追击 '+sum(casts,'count')+' 次，共 '+sum(casts,'amount')+' 点实伤。每剑占用剑灵一个普攻间隔。飞花逐月的链伤和号令另计。');
      case 'bar':return hint('合闸共截停 '+sum(casts,'count')+' 人次，未连线 '+casts.filter(c=>!c.partner).length+' 次。定身期间仍能施法和普攻，坚阵与封关的减速另计。');
      case 'forget':return hint('还时触发 '+sum(casts,'count')+' 次，接灯战兵提前再用战技 '+
        casts.filter(c=>c.recast!=null).length+' 次。敌军本击照常，下次普攻延后 1.2 秒。');
      case 'bolt':return hint('原地解围 '+casts.filter(c=>c.mode==='local').length+' 次，远雷命中 '+
        casts.filter(c=>c.mode==='hit').length+' 次。远放时星转仍在鹿君身边，落雷前对手可以走出圈。');
      case 'coil':return hint('牵猎拖动 '+sum(casts,'count')+' 次，共 '+Math.round(sum(casts,'amount')*100)/100+
        ' 格。接应兵的位置决定方向，实际移动受距离、地形和部队阻挡。');
      case 'suture':{
        const visits=casts.flatMap(c=>c.visits);
        return hint('留针 '+sum(casts,'patients')+' 人次，封脉 '+visits.filter(v=>v.mode==='seal').length+
          ' 次，复诊 '+visits.filter(v=>v.mode==='return').length+' 次，实回 '+sum(casts,'amount')+
          ' 血。封脉按触发计，回春本身的治疗和齐射另算。');
      }
      case 'feast':return hint('魂食落地 '+sum(casts,'drops')+' 份，有效接食 '+(sum(casts,'count')-sum(casts,'wasted'))+
        ' 份，被踩碎 '+sum(casts,'denied')+' 份。只计实际回血和缩短的战技冷却，汲取与还魂另算。');
      case 'rainbow':return hint('双倍追击 '+casts.filter(c=>c.mode==='finish').length+' 次，破护体 '+
        casts.filter(c=>c.stripped).length+' 次，替普通兵格挡 '+sum(casts,'count')+' 次。格挡会消耗对方这次普攻。');
      case 'thorn':return hint('普通兵接力 '+casts.filter(c=>c.partner).length+' 次，迸棘波及 '+sum(casts,'count')+
        ' 人次。只计旁敌伤害，首轮命中与压阵另计。');
      case 'ride':return hint('追残 '+casts.filter(c=>c.mode==='finish').length+' 次，回马会合 '+sum(casts,'count')+
        ' 次，其中提前踏雪 '+casts.filter(c=>c.recast!=null).length+' 次。只统计原冷却结束前再次放出的踏雪。');
      case 'passage':return hint('借道只计下达移动指令并实际走动的战兵。3 秒后存活按开招时刻起算，留在原地也能享受护体和渡厄。');
      case 'volley':return hint('只统计超出原射程的普攻主击，伤害已计入跟射空军的战绩。');
      case 'turn':return hint('回猎 '+casts.length+' 次，成功断后 '+sum(casts,'count')+' 次，共解控 '+sum(casts,'amount')+
        ' 人次。只计实际解除定身或减速的友军，同时解除两种效果计一人。');
      case 'moon':{
        const returns=casts.filter(c=>c.resolved);
        return hint('回月折返 '+returns.length+'/'+casts.length+' 次，扫到 '+sum(returns,'count')+' 人次。普通地面战兵接应时，回月只对首波没打到的敌兵追加水伤。水伤已计入月主战绩。');
      }
      default:return '';
    }
  }
  function tacticRecord(u){
    if(!u.tactics?.length)return '';
    const s=def(u.team,u).advanced;
    return '<div class="rvTacticRecord"><strong>'+esc(s.name)+' · '+esc(s.breach?'断援 / 封垒':u.tactics[0].name)+'</strong>　'+esc(guidance(u))+
      '<div class="rvExamples">'+u.tactics.map(c=>'<span><time>'+clock(c.started)+'</time>'+outcome(u,c)+'</span>').join('')+'</div>'+
      tacticNote(u.tactics)+'</div>';
  }
  function overview(){
    const data=sides.map(t=>{
      const a=teams[t],soldiers=a.types.filter(u=>!u.building);
      return [sum(soldiers,'produced'),sum(a.types,'kills'),sum(soldiers,'lost'),sum(a.types,'buildings'),a.heroes.length,
        a.economy.gathered[0],a.economy.gathered[1],a.economy.gathered[2]+a.economy.other[2]];
    });
    const scores=['训练兵力','击杀敌军','阵亡兵力','摧毁建筑','累计英雄','金矿采集','灵木采集','特色收入'];
    if(war||sides.some(t=>sum(teams[t].types,'wild'))){
      scores.unshift('击败守兽');
      sides.forEach((t,i)=>data[i].unshift(sum(teams[t].types,'wild')));
    }
    if(war){
      scores.unshift('威望','夺点');
      sides.forEach((t,i)=>data[i].unshift(war.score[t],war.stats[t].captures));
    }
    const decisive=pivot?'<button class="rvPivot" data-review="fight:'+battles.indexOf(pivot)+'">'+icon('swords')+
      '<div><small>关键一战　'+clock(pivot.start)+' — '+clock(pivot.end)+'</small><b>'+esc(pivot.label)+'</b></div>'+
      '<div><small>双方阵亡</small><b>'+pivot.teams[me].lost+'　∶　'+pivot.teams[foe].lost+'</b></div><span>查看战况　›</span></button>':'';
    return (reason?'<div class="rvAlert">'+esc(reason)+'。仅统计至断开时刻。</div>':'')+(story?.body||mentor)+
      '<div class="rvSummary">'+duelHeader()+tacticCard()+'<div class="rvDuels">'+scores.map((key,i)=>pair(key,data[0][i],data[1][i])).join('')+'</div>'+
      decisive+'</div>';
  }
  function economy(){
    const fields=[['account','总账'],['gathered','采集'],['spent','支出'],['balance','库存'],['workers','工人'],['army','战兵']];
    if(war)fields.push(['prestige','威望']);
    const resource=resources[graph];
    const nav='<div class="rvControls">'+switches(fields.map(([k,label])=>action('graph:'+k,label,graph===k)))+
      (resource!=null?switches(['金矿','灵木','特色'].map((s,i)=>action('res:'+i,icon(i)+s,i===resource))):'')+'</div>';
    if(graph==='account')return nav+accounts();
    const detail={
      gathered:'累计采集',spent:'累计支出',balance:'资源库存',workers:'在场工人',army:'在场战兵',prestige:'双方威望'
    }[graph];
    const note=graph==='army'?'首次登场 · 含开局和增援':graph==='spent'?'按扣款时间标记，返还另计':
      graph==='workers'?'含开局工人，按进出场时间统计':'每 10 秒采样，计入终局';
    return '<div class="rvCharts">'+nav+
      '<div class="rvPlot"><div class="rvChartHead"><h3>'+detail+'</h3><span>'+note+'</span>'+
      (graph==='spent'?switches([action('capitals','仅标升本',capitals)]):'')+'</div>'+
      '<div id="rvReadout"></div><div class="rvGrid">'+
      '<svg id="rvGraph" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true"></svg>'+
      '<div id="rvScale"></div><i id="rvMark"></i><div id="rvPins"></div></div>'+
      '<div id="rvAxis"></div><input id="rvAt" type="range" aria-label="查看时间点" min="0"></div>'+
      (graph==='army'||graph==='spent'?'<div class="rvTrace"><button aria-label="上一个时间标记" id="rvEarlier">‹</button>'+
        '<div id="rvEvents"></div><button aria-label="下一个时间标记" id="rvLater">›</button></div>':'')+'</div>';
  }
  function accounts(){
    const uses=['训练','建造','研究','主城升级','其他支出'];
    const columns=t=>['金矿','灵木',race(t).resource].map((n,i)=>'<th>'+icon(i)+n+'</th>').join('');
    const rows=[['起始','initial'],['采集','gathered'],['种族收益','bonus'],['战场奖励','loot'],['返还','refund'],
      ['总支出','spent'],...['train','build','research','upgrade','other'].map((k,i)=>[uses[i],k,true]),['结余','balance']];
    return '<div class="rvScroll"><table class="rvTable rvMoney"><thead><tr><th>资源账目</th>'+sides.map(t=>'<th colspan="3">'+side(t)+' · '+race(t).name+'</th>').join('')+'</tr>'+
      '<tr><th></th>'+sides.map(columns).join('')+'</tr></thead><tbody>'+
      rows.map(([label,key,sub])=>{
        const vals=sides.flatMap(t=>sub?teams[t].economy.byUse[key]:teams[t].economy[key]);
        if(key==='other'&&vals.every(v=>v===0))return '';
        return '<tr class="'+(sub?'rvSub':key==='balance'||key==='spent'?'rvTotal':'')+'"><th>'+label+'</th>'+vals.map(v=>'<td>'+fmt(v)+'</td>').join('')+'</tr>';
      }).join('')+'</tbody></table></div>'+hint('支出按下单时的全额计算，取消订单的返还单列。');
  }

  function plot(){
    const input=$('rvAt'),grid=$('rvGraph').parentElement,resource=resources[graph];
    const curves=sides.map(t=>BattleLedger.curve(teams[t],graph,resource));
    const times=[...new Set([...curves[0].points.keys(),...curves[1].points.keys(),duration])].sort((a,b)=>a-b);
    const latest=times.length-1,step=['spent','army','workers'].includes(graph);
    // For event-driven curves, carry the other side's last value forward.
    const sets=curves.map(({points})=>{
      let v=0;
      return times.map(t=>v=points.get(t)??v);
    });
    const top=sets.reduce((max,set)=>set.reduce((m,n)=>Math.max(n,m),max),1);
    const unit=10**Math.max(0,Math.floor(Math.log10(top/4)));
    const peak=4*unit*Math.ceil(top/(4*unit));
    const x=t=>duration?t/duration:0,y=n=>1-n/peak;
    $('rvScale').innerHTML=Array.from({length:5},(_,i)=>'<span style="top:'+i*25+'%">'+fmt(peak*(4-i)/4)+'</span>').join('');
    const count=Math.min(6,Math.max(1,Math.floor(duration)));
    $('rvAxis').innerHTML=Array.from({length:duration?count+1:1},(_,i)=>'<span>'+clock(duration*i/count)+'</span>').join('');
    $('rvGraph').innerHTML=sets.map((arr,j)=>{
      const path=arr.map((n,i)=>{
        const left=(1000*x(times[i])).toFixed(3),height=(300*y(n)).toFixed(2);
        return i&&step?'H'+left+'V'+height:(i?'L':'M')+left+' '+height;
      }).join('')+(!duration?'H1000':'');
      return '<path d="'+path+'V300H0Z" fill="currentColor" opacity=".08"/><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="2.3" vector-effect="non-scaling-stroke"'+(j?' stroke-dasharray="7 3"':'')+'/>';
    }).join('');
    let cursor=latest,clearMark;
    function inspect(time){
      let lo=0,hi=latest;
      while(lo<hi){
        const mid=(lo+hi+1)>>1;
        if(times[mid]<=time)lo=mid;else hi=mid-1;
      }
      if(!step){
        if(lo<latest&&time>(times[lo]+times[lo+1])/2)lo++;
        time=times[lo];
      }
      cursor=lo;
      input.value=time;
      const values=sets.map((a,j)=>{
        const t=sides[j],label=resource===2?race(t).resource:race(t).name;
        return side(t)+' · '+label+'　'+fmt(a[lo]);
      });
      $('rvMark').style.left=x(time)*100+'%';
      $('rvReadout').innerHTML='<b>'+values[0]+'</b><time>'+clock(time)+'</time><b>'+values[1]+'</b>';
      input.setAttribute('aria-valuetext',clock(time)+' '+values.join(' '));
      clearMark?.(time);
    }
    input.max=duration;input.step=.05;input.disabled=!duration;
    input.oninput=()=>inspect(+input.value);
    input.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      const next=e.key==='ArrowRight'||e.key==='ArrowUp'?cursor+1:cursor-Number(times[cursor]>=+input.value);
      inspect(times[Math.max(0,Math.min(latest,next))]);
    };
    grid.onpointermove=grid.onclick=e=>{
      if(e.target.closest('.rvPin'))return;
      const box=grid.getBoundingClientRect();
      inspect(Math.min(duration,Math.max(0,duration*(e.clientX-box.left)/box.width)));
    };
    inspect(duration);
    if(!$('rvEvents'))return;
    const indices=new Map(times.map((t,i)=>[t,i]));
    const marks=curves.flatMap(({marks},j)=>marks.filter(m=>graph!=='spent'||!capitals||m.kind==='upgrade').map(m=>{
      const t=sides[j],i=indices.get(m.time),unit=def(t,m).name;
      const label=m.kind==='debut'?unit:m.kind==='build'?'建造'+unit:'升至'+DATA.upgrades[m.level-2].name;
      const state={complete:'完成',cancelled:'取消',destroyed:'被毁',pending:'未完成'}[m.state];
      const info=m.kind==='debut'?({initial:'开局',produced:'训练',reinforced:'增援'}[m.origin]+' · 首次登场'):
        m.cost.map((n,k)=>n?n+['金','木',race(t).resource][k]:'').filter(Boolean).join(' ')+' · '+(m.end!=null?clock(m.end)+' ':'')+state;
      return {j,i,label,info,kind:m.kind,left:x(m.time),top:y(sets[j][i]),time:clock(m.time),side:side(t)};
    })).sort((a,b)=>a.i-b.i||a.j-b.j);
    if(!marks.length){
      $('rvEvents').parentElement.outerHTML=hint(graph==='army'?'本局没有战兵登场。':capitals?'本局没有主城升级支出。':'本局没有新建建筑或主城升级支出。');
      return;
    }
    const list=$('rvEvents'),pins=$('rvPins'),groups=[];
    // Co-located purchases and the opening roster share a pin, but retain
    // separate selectable entries, including cancelled foundations.
    list.innerHTML=marks.map((m,k)=>{
      const last=groups.at(-1);
      if(last&&last.i===m.i&&last.j===m.j&&last.kind===m.kind)last.keys.push(k);
      else groups.push({...m,keys:[k]});
      m.group=groups.length-1;
      return '<button class="rvEvent rvSide'+m.j+'" data-index="'+k+'" aria-pressed="false">'+
        '<span>'+m.time+' · '+m.side+'　<strong>'+m.label+'</strong></span><small>'+m.info+'</small></button>';
    }).join('');
    pins.innerHTML=groups.map((m,k)=>{
      const label=m.keys.map(n=>marks[n].label).join('、');
      const caption=m.keys.length===2&&m.kind==='debut'?label:m.label+(m.keys.length>1?' +'+(m.keys.length-1):'');
      const tip=m.time+' '+m.side+' · '+label;
      return '<button type="button" class="rvPin rvSide'+m.j+'" data-group="'+k+'" data-kind="'+m.kind+'" style="left:'+
        m.left*100+'%;top:'+m.top*100+'%" aria-label="'+tip+'" title="'+tip+'"><span>'+caption+'</span><i></i></button>';
    }).join('');
    let selectedMark=-1;
    function jump(k){
      if(k<0||k>=marks.length)return;
      if(selectedMark!==-1){
        list.children[selectedMark].setAttribute('aria-pressed','false');
        pins.children[marks[selectedMark].group].classList.remove('rvActive');
      }
      selectedMark=k;
      const card=list.children[k];
      card.setAttribute('aria-pressed','true');
      pins.children[marks[k].group].classList.add('rvActive');
      inspect(times[marks[k].i]);
      list.scrollLeft=card.offsetLeft-(list.clientWidth-card.offsetWidth)/2;
      $('rvEarlier').disabled=k===0;
      $('rvLater').disabled=k===marks.length-1;
    }
    clearMark=time=>{
      if(selectedMark<0||times[marks[selectedMark].i]===time)return;
      list.children[selectedMark].setAttribute('aria-pressed','false');
      pins.children[marks[selectedMark].group].classList.remove('rvActive');
      selectedMark=-1;
      $('rvEarlier').disabled=true;
      $('rvLater').disabled=false;
    };
    $('rvEarlier').onclick=()=>jump(selectedMark-1);
    $('rvLater').onclick=()=>jump(selectedMark+1);
    $('rvEarlier').disabled=true;
    list.onclick=e=>{
      const el=e.target.closest('[data-index]');
      if(el)jump(+el.dataset.index);
    };
    pins.onclick=e=>{
      const el=e.target.closest('[data-group]');
      if(!el)return;
      const keys=groups[+el.dataset.group].keys;
      jump(keys[(keys.indexOf(selectedMark)+1)%keys.length]);
    };
    // Fit labels inside the plot. Pins with crowded neighbours stay
    // selectable here and in the chronologically ordered strip.
    function place(){
      const w=grid.clientWidth,h=grid.clientHeight,occupied=[];
      const rects=groups.map((g,k)=>{
        const tag=pins.children[k].firstChild;
        return {tag,x:w*g.left,y:h*g.top,width:tag.offsetWidth,height:tag.offsetHeight,upgrade:g.kind==='upgrade'};
      });
      rects.sort((a,b)=>Number(b.upgrade)-Number(a.upgrade));
      for(const r of rects){
        const {tag,x,y,width,height}=r;
        const left=Math.max(0,Math.min(w-width,x-width/2)),right=left+width;
        tag.style.left=(left-x)+'px';
        tag.style.top=(y>height+10?-height-9:9)+'px';
        tag.classList.add('rvCrowded');
        const link=tag.nextSibling;
        link.style.height='0';
        const slots=[y-height-9,y+9];
        if(r.upgrade||graph==='army')for(let n=1;n<=3;n++)slots.push(y-height-9-n*(height+5),y+9+n*(height+5));
        for(const top of slots){
          const bottom=top+height;
          if(top<0||bottom>h||occupied.some(b=>left<b.right+4&&right>b.left-4&&top<b.bottom+3&&bottom>b.top-3))continue;
          if(rects.some(b=>b.x>=left-4&&b.x<=right+4&&b.y>=top-5&&b.y<=bottom+5))continue;
          tag.style.top=(top-y)+'px';
          tag.classList.remove('rvCrowded');
          const above=top<y;
          link.style.top=(above?bottom-y:6)+'px';
          link.style.height=Math.max(0,above?y-bottom-6:top-y-6)+'px';
          occupied.push({left,top,right,bottom});break;
        }
      }
    }
    plotObserver=new ResizeObserver(place);
    plotObserver.observe(grid);
    place();
  }
  function forces(){
    const rows=teams[selected].types.filter(a=>!!a.building===buildings).sort((a,b)=>b.score-a.score);
    const head=title(buildings?'营造与损毁':'生产与阵亡',teamSwitch());
    const columns=[[buildings?'原有':'开局','initial'],[buildings?'建成':'训练','produced'],['增援','reinforced'],
      ['未竣','pending'],['撤离','withdrawn'],['损失','lost'],['在场','alive'],['击杀','kills'],['拆毁','buildings'],['守兽','wild'],['伤害','damage'],['治疗','healing']]
      .filter(([,k])=>!['pending','withdrawn','wild','reinforced'].includes(k)||sum(rows,k));
    const values=f=>columns.map(([,k])=>'<td class="'+(k==='lost'?'rvRed':k==='alive'?'rvJade':'')+'">'+fmt(f(k))+'</td>').join('');
    return head+switches([action('building:0','兵种',!buildings),action('building:1','建筑',buildings)])+
      (rows.length?'<div class="rvScroll"><table class="rvTable rvForces"><thead><tr><th>'+(buildings?'建筑':'兵种')+'</th>'+
      columns.map(([label])=>'<th>'+label+'</th>').join('')+'</tr></thead><tbody>'+
      rows.map(u=>'<tr><th><div>'+pic(teams[selected].race,u.type,0,selected)+def(selected,u).name+'</div></th>'+values(k=>u[k])+'</tr>').join('')+
      '<tr class="rvTotal"><th>合计</th>'+values(k=>sum(rows,k))+'</tr></tbody></table></div>':
      empty('helm','未有记录','本局没有部署这类单位。'))+
      hint((buildings?'未竣含在建和被摧毁的地基，取消施工不算战损。':'训练按出营计数，包含工人。晋升英雄保留在原兵种名下。')+
        '击杀仅计敌军单位，拆毁和守兽另计。');
  }
  function timeline(){
    const tech=sides.map(t=>{
      const p=sim.players[t],path=Object.entries(p.tech).filter(([,v])=>v).map(([k,v])=>race(t).paths[k].name+(v===2?'Ⅱ':'Ⅰ'));
      return '<span>'+side(t)+'主城 '+p.tier+' 级　'+(path.join(' · ')||'未研究流派')+'</span>';
    });

    const moments=events.slice();
    for(const t of sides)for(const u of teams[t].heroes)for(const c of u.tactics||[]){
      moments.push({team:t,time:c.started,label:name(u)+'「'+c.name+'」 · '+outcome(u,c)});
    }
    if(war){
      const known=new Set(events.map(e=>[e.time,e.team,e.label].join('|')));
      for(const e of war.history){
        const team=e.text.startsWith('青方')?0:e.text.startsWith('红方')?1:-1;
        const label=team<0?e.text:e.text.slice(2);
        if(!known.has([e.time,team,label].join('|')))moments.push({time:e.time,team,label});
      }
    }
    moments.sort((a,b)=>a.time-b.time);
    return '<div class="rvTech">'+tech.join('')+'</div><ol class="rvLog">'+moments.map(e=>'<li><time>'+clock(e.time)+'</time><b class="'+(e.team<0?'':e.team===me?'rvJade':'rvRed')+'">'+
      (e.team<0?'战场':side(e.team))+'</b><span>'+esc(e.label)+'</span></li>').join('')+
      '<li><time>'+clock(duration)+'</time><b>终局</b><span>'+esc(condition)+'</span></li></ol>';
  }
  function fights(){
    const head=title('战场纪要',switches([action('log:0','交锋 · '+battles.length,!log),action('log:1','时间线',log)]));
    if(log)return head+timeline();
    const b=engagement;
    if(!b)return head+empty('swords','尚无关键战斗','小规模接触计入全局战绩。可在时间线查看建造、科技与据点记录。');
    const a=b.teams[me],z=b.teams[foe];
    const lists=sides.map(t=>{
      const d=b.teams[t],names=Object.entries(d.types).map(([k,v])=>race(t).defs[k].name+' × '+v);
      return '<section><b>'+side(t)+' · '+race(t).name+'</b><div>阵亡　'+(names.join('、')||'无')+'</div>'+
        (d.star?'<div>主力　'+esc(name(d.star))+'</div>':'')+'</section>';
    });
    return head+'<div class="rvField"><div class="rvAtlas"><canvas id="rvMap" width="680" height="449" aria-label="交锋位置"></canvas></div>'+
      '<div><small>'+clock(b.start)+' — '+clock(b.end)+(b===pivot?'　·　关键一战':'')+'</small><h3>'+esc(b.label)+'</h3>'+
      '<div class="rvSides"><span>己方</span><span>对手</span></div>'+pair('造成伤害',a.damage,z.damage)+pair('阵亡兵力',a.lost,z.lost)+
      pair('英雄阵亡',a.heroes,z.heroes)+pair('建筑损失',a.buildings,z.buildings)+'</div></div>'+
      '<div class="rvCasualties">'+lists.join('')+'</div><div class="rvSkirmishes">'+battles.map((item,i)=>
        action('fight:'+i,'<time>'+clock(item.start)+'</time><span>'+esc(item.label)+'</span>'+(item===pivot?icon('skill'):'')+
        '<small>阵亡　'+item.teams[me].lost+' ∶ '+item.teams[foe].lost+'</small>',item===b)).join('')+'</div>'+
      hint('按交战地点和时间合并连续交锋。地图标出所选战斗的中心，英雄阵亡计入兵力损失。');
  }
  function mapPoint(){
    const c=$('rvMap').getContext('2d'),map=sim.map;
    WorldChart.paper(c,map,true);
    c.setTransform(.68,0,0,.68,0,0);
    function mark(p,r,fill){
      c.beginPath();c.arc(...WorldChart.xy(map,p),r,0,Math.PI*2);c.lineWidth=5;c.strokeStyle='#081c22';c.stroke();
      c.fillStyle=fill;c.fill();
    }
    sides.forEach(t=>mark(map.spawns[t],14,t===me?'#47ffe2':'#ff816d'));
    const [x,y]=WorldChart.xy(map,engagement);
    const glow=c.createRadialGradient(x,y,0,x,y,90);
    glow.addColorStop(0,'#ffe29f');glow.addColorStop(.44,'#ff6c24ba');glow.addColorStop(1,'#ff691900');
    c.fillStyle=glow;c.fillRect(x-90,y-90,180,180);
    c.lineWidth=6;c.strokeStyle='#fff3c2';c.beginPath();c.arc(x,y,40,0,2*Math.PI);c.stroke();
    mark(engagement,16,'#ffed99');
  }
  function medicSummary(team){
    const medics=team.units.filter(u=>u.aidXp);
    return medics.length?'<div class="rvRelay"><strong>Q · 甘霖救急</strong>　医官急救获得 '+sum(medics,'aidXp')+
      ' 经验。切换到「全部单位」可查每次救援。</div>':'';
  }
  function scrapSummary(team){
    const fed=team.units.filter(u=>u.scrapXp||u.scrapHp);
    return fed.length?'<div class="rvRelay"><strong>Q · 抢食</strong>　饿鬼共额外回血 '+sum(fed,'scrapHp')+
      '，助攻经验 +'+sum(fed,'scrapXp')+'。只计抢食奖励，击杀与通常助攻另算。</div>':'';
  }
  function relaySummary(team){
    const casters=team.units.filter(u=>def(u.team,u).skill?.relay);
    if(!casters.length)return '';
    const casts=casters.flatMap(u=>u.relays||[]),heroes=casts.filter(c=>c.hero).length;
    const fronts=new Map();
    for(const c of casts)fronts.set(c.partner,(fronts.get(c.partner)||0)+1);
    const partners=[...fronts].sort((a,b)=>b[1]-a[1]).map(([type,n])=>races[team.race].defs[type].name+' '+n+' 次');
    return '<div class="rvRelay"><strong>Q · 牵魂借位</strong>　普通兵 '+(casts.length-heroes)+' 次　英雄 '+heroes+' 次　命中 '+sum(casts,'hits')+' 人次'+
      (partners.length?'<br>借位前排　'+esc(partners.join('、')):'')+'</div>';
  }
  function chargeSummary(team){
    const riders=team.units.filter(t=>def(t.team,t).runUp);
    if(!riders.length)return '';
    return '<div class="rvRelay"><strong>白马 · 疾驰冲阵</strong>　'+riders.length+' 骑中有 '+riders.filter(t=>t.charges>1).length+
      ' 骑多次打出冲阵。含出营首击，累计命中 '+riders.reduce((n,r)=>n+(r.charges||0),0)+' 次。</div>';
  }
  function emberSummary(team){
    const marks=team.units.flatMap(u=>u.embers||[]);
    if(!marks.length)return '';
    return '<div class="rvRelay"><strong>流火 · 火引</strong>　留下 '+marks.length+' 次火引，延长横云 '+
      marks.filter(m=>m.used!=null).length+' 次。破云延伸另计。</div>';
  }
  function tollSummary(team){
    const marks=team.units.flatMap(u=>u.tolls||[]);
    if(!marks.length)return '';
    const hit=marks.filter(x=>x.taken!=null);
    return '<div class="rvRelay"><strong>撞煞 · 引火</strong>　标记防御建筑 '+marks.length+' 次，替普通战兵承受 '+hit.length+
      ' 次射击，其中普通黄泉轿施放 '+hit.filter(x=>!x.hero).length+' 次。伤害照常结算。</div>';
  }
  function scatterSummary(team){
    const group=team.units.filter(u=>u.spines);
    if(!group.length)return '';
    return '<div class="rvRelay"><strong>豪彘 · 飞棘散射</strong>　出手 '+sum(group,'spines')+
      ' 次，侧棘分击 '+sum(group,'sides')+' 人次，打出两根侧棘 '+sum(group,'fullFans')+' 次。含建筑和守兽目标。</div>';
  }
  function growth(){
    const t=selected,team=teams[t],leveled=team.units.filter(u=>u.hero||u.level>1);
    const list=(armies?team.units:leveled).slice().sort((a,b)=>Number(b.hero)-Number(a.hero)||b.score-a.score||a.id-b.id);
    return title('成长履历',teamSwitch())+
      '<div class="rvControls">'+switches([action('roster:0','升级 / 晋升　'+leveled.length,!armies),action('roster:1','全部单位　'+team.units.length,armies)])+
      '<span>累计英雄 '+team.heroes.length+'　存活 '+team.heroes.filter(u=>u.alive).length+'</span></div>'+
      emberSummary(team)+tollSummary(team)+medicSummary(team)+scrapSummary(team)+relaySummary(team)+chargeSummary(team)+scatterSummary(team)+(team.units.some(u=>u.rescueXp)?'<div class="rvRelay"><strong>Q · 渡魂救急</strong>　全队摆渡人共获得 '+team.units.reduce((n,u)=>n+(u.rescueXp||0),0)+' 经验。切换到「全部单位」可查每次救援。</div>':'')+(list.length?'<div class="rvRoster">'+list.map(u=>{
        const labels=[{kind:'birth',time:u.born,label:{initial:'出阵',reinforced:'增援',produced:'出营'}[u.origin]},...u.history];
        if(u.relays){
          for(const c of u.relays)labels.push({kind:'relay',time:c.time,label:'借'+race(t).defs[c.partner].name+'牵魂 · 命中 '+c.hits+' 人'});
          labels.sort((a,b)=>a.time-b.time);
        }
        if(!u.hero&&u.died!==null)labels.push({kind:'death',time:u.died,label:'阵亡'});
        return '<article><button data-review="unit:'+u.id+'" aria-pressed="'+(focus===u)+'" title="查看角色风采">'+
          pic(team.race,u.type,0,t,u.hero)+'<span><b>'+(u.hero?icon('advanced'):'')+esc(name(u))+'</b><small>'+
          (u.hero||name(u)!==def(t,u).name?def(t,u).name+' · ':'')+u.level+' 级'+(!u.alive?(u.died!==null?' · 阵亡':' · 离场'):'')+'</small></span></button>'+
          '<div><div class="rvRecord">击杀 '+u.kills+'　助攻 '+u.assists+'　伤害 '+fmt(u.damage)+'　治疗 '+fmt(u.healing)+
          (u.buildings?'　拆毁 '+u.buildings:'')+(u.wild?'　守兽 '+u.wild:'')+(u.relays?'　借位 '+u.relays.length+' 次':'')+'</div>'+
          '<div class="rvSteps">'+labels.map(h=>'<span class="rvStep-'+h.kind+'"><time>'+clock(h.time)+'</time> '+esc(h.label)+'</span>').join('')+'</div>'+tacticRecord(u)+'</div></article>';
      }).join('')+'</div>':empty('rank','尚无升级记录','单位在战斗中积累经验。达到 4 级后，可按 I 选择英雄晋升。'))+
      (team.heroes.some(u=>u.tactics?.length)?hint('逐次记录展示协同效果，绝技本身和号令仍可独立生效。'+
        (team.heroes.some(u=>u.tactics?.some(c=>c.kind==='transfer'))?'转魂恢复量已计入治疗。':'')):'')+
      hint('点击头像查看单位形象。首功按有效伤害、友军治疗、击杀、助攻及拆毁贡献评选，阵亡单位也可入选。');
  }
}
globalThis.BattleReview={show,clear};
})();
