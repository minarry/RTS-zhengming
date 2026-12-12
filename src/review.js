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
  const best=[own.best,enemy.best].filter(Boolean).sort((a,b)=>b.score-a.score||a.id-b.id)[0];
  const pivot=battles.reduce((pick,b)=>!pick||pick.score<b.score?b:pick,null);
  let focus=best,tab=0,selected=me,resource=0,graph='gathered',buildings=false,engagement=pivot,log=false,armies=false;
  let stop,frame,closed=false;
  const panel=$('panel');
  dispose=()=>{
    closed=true;stop?.();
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
      if(cmd==='res')resource=n;
      if(cmd==='graph')graph=val;
      if(cmd==='building')buildings=!!n;
      if(cmd==='roster')armies=!!n;
      if(cmd==='log'){log=!!n;tab=3}
      if(cmd==='fight'){engagement=battles[n];tab=3;log=false}
      if(cmd==='spot'){
        focus=teams[n].best;
        spotlight();
        for(const b of $('rvBody').querySelectorAll('[data-review^="unit:"]'))b.setAttribute('aria-pressed',String(b.dataset.review==='unit:'+focus.id));
        return;
      }
      if(cmd==='unit'){
        focus=teams[selected].units.find(u=>u.id===n);
        spotlight();
        for(const b of $('rvBody').querySelectorAll('[data-review^="unit:"]'))b.setAttribute('aria-pressed',String(b===btn));
        return;
      }
      render();
      if(cmd==='graph'||cmd==='res')$('rvBody').scrollTop=y;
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
    const nav=$('rvNav'),body=$('rvBody');
    [...nav.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tab)));
    body.innerHTML=[overview,economy,forces,fights,growth][tab]();
    body.scrollTop=0;
    renderPics(body);
    if(!tab)story?.bind();
    if(tab===1)plot();
    if(tab===3&&engagement&&!log)mapPoint();
  }
  function spotlight(){
    if(frame)cancelAnimationFrame(frame);
    const u=focus,t=u?.team??me,r=teams[t].race,terrain=$('artscape').children[r*2+(u?.hero?1:0)];
    const label=!u?'山河犹在':u.id===best?.id?'全场最佳':u.id===teams[t].best?.id?side(t)+'首功':u.hero?'英雄风采':u.type==='worker'?'工人风采':'战兵风采';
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
      (best?switches(sides.filter(j=>teams[j].best).map(j=>action('spot:'+j,side(j)+'首功',u===teams[j].best))):'')+'</div>';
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
      '<div class="rvSummary">'+duelHeader()+'<div class="rvDuels">'+scores.map((key,i)=>pair(key,data[0][i],data[1][i])).join('')+'</div>'+
      decisive+'</div>';
  }
  function economy(){
    const uses=['训练','建造','研究','主城升级','其他支出'];
    const columns=t=>['金矿','灵木',race(t).resource].map((n,i)=>'<th>'+icon(i)+n+'</th>').join('');
    const rows=[['起始','initial'],['采集','gathered'],['种族收益','bonus'],['战场奖励','loot'],['返还','refund'],
      ['总支出','spent'],...['train','build','research','upgrade','other'].map((k,i)=>[uses[i],k,true]),['结余','balance']];
    const fields=[['gathered','采集'],['spent','支出'],['balance','库存'],['workers','工人'],['army','战兵']];
    if(war)fields.push(['prestige','威望']);
    const isMoney=['balance','spent','gathered'].includes(graph);
    return '<div class="rvControls">'+switches(fields.map(([k,label])=>action('graph:'+k,label,graph===k)))+
      (isMoney?switches(['金矿','灵木','特色'].map((s,i)=>action('res:'+i,icon(i)+s,i===resource))):'')+'</div>'+
      '<div class="rvPlot"><div id="rvReadout"></div><div class="rvGrid"><svg id="rvGraph" viewBox="0 0 600 118" preserveAspectRatio="none" aria-hidden="true"></svg><i id="rvMark"></i></div>'+
      '<input id="rvAt" type="range" aria-label="查看时间点" min="0" step="1" max="'+(own.samples.length-1)+'" value="'+(own.samples.length-1)+'"></div>'+
      '<div class="rvScroll"><table class="rvTable rvMoney"><thead><tr><th>资源账目</th>'+sides.map(t=>'<th colspan="3">'+side(t)+' · '+race(t).name+'</th>').join('')+'</tr>'+
      '<tr><th></th>'+sides.map(columns).join('')+'</tr></thead><tbody>'+
      rows.map(([label,key,sub])=>{
        const vals=sides.flatMap(t=>sub?teams[t].economy.byUse[key]:teams[t].economy[key]);
        if(key==='other'&&vals.every(v=>v===0))return '';
        return '<tr class="'+(sub?'rvSub':key==='balance'||key==='spent'?'rvTotal':'')+'"><th>'+label+'</th>'+vals.map(v=>'<td>'+fmt(v)+'</td>').join('')+'</tr>';
      }).join('')+'</tbody></table></div>'+hint('每 10 秒记录一次，并计入终局。支出按下单时的全额计算，取消订单的返还单列。');
  }
  function plot(){
    const input=$('rvAt'),samples=own.samples,latest=samples.length-1;
    const sets=sides.map(t=>teams[t].samples.map(s=>Array.isArray(s[graph])?s[graph][resource]:s[graph]));
    const peak=Math.max(1,...sets.flat());
    const frac=i=>duration?samples[i].time/duration:1;
    const path=arr=>arr.map((y,i)=>(i?'L':'M')+(600*frac(i)).toFixed(2)+' '+(114-110*y/peak).toFixed(2)).join('');
    $('rvGraph').innerHTML=sets.map((arr,j)=>{
      const d=path(arr);
      return '<path d="'+d+'L600 118H0Z" fill="currentColor" opacity=".1"/><path d="'+d+'" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>';
    }).join('');
    const inspect=i=>{
      const values=sets.map((a,j)=>side(sides[j])+'　'+fmt(a[i]));
      $('rvMark').style.left=frac(i)*100+'%';
      $('rvReadout').innerHTML='<b>'+values[0]+'</b><time>'+clock(samples[i].time)+'</time><b>'+values[1]+'</b>';
      input.setAttribute('aria-valuetext',clock(samples[i].time)+' '+values.join(' '));
    };
    input.oninput=()=>inspect(+input.value);input.disabled=!latest;
    const grid=$('rvGraph').parentElement;
    grid.onpointermove=grid.onclick=e=>{
      const box=grid.getBoundingClientRect(),x=(e.clientX-box.x)/box.width;
      const i=Math.min(latest,Math.max(0,Math.floor(duration*x/10)));
      input.value=i<latest&&duration*x>(samples[i].time+samples[i+1].time)/2?i+1:i;
      inspect(+input.value);
    };
    inspect(latest);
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
  function growth(){
    const t=selected,team=teams[t],leveled=team.units.filter(u=>u.hero||u.level>1);
    const list=(armies?team.units:leveled).slice().sort((a,b)=>Number(b.hero)-Number(a.hero)||b.score-a.score||a.id-b.id);
    return title('成长履历',teamSwitch())+
      '<div class="rvControls">'+switches([action('roster:0','升级 / 晋升　'+leveled.length,!armies),action('roster:1','全部单位　'+team.units.length,armies)])+
      '<span>累计英雄 '+team.heroes.length+'　存活 '+team.heroes.filter(u=>u.alive).length+'</span></div>'+
      (list.length?'<div class="rvRoster">'+list.map(u=>{
        const labels=[{kind:'birth',time:u.born,label:{initial:'出阵',reinforced:'增援',produced:'出营'}[u.origin]},...u.history];
        if(!u.hero&&u.died!==null)labels.push({kind:'death',time:u.died,label:'阵亡'});
        return '<article><button data-review="unit:'+u.id+'" aria-pressed="'+(focus===u)+'" title="查看角色风采">'+
          pic(team.race,u.type,0,t,u.hero)+'<span><b>'+(u.hero?icon('advanced'):'')+esc(name(u))+'</b><small>'+
          (u.hero||name(u)!==def(t,u).name?def(t,u).name+' · ':'')+u.level+' 级'+(!u.alive?(u.died!==null?' · 阵亡':' · 离场'):'')+'</small></span></button>'+
          '<div><div class="rvRecord">击杀 '+u.kills+'　助攻 '+u.assists+'　伤害 '+fmt(u.damage)+'　治疗 '+fmt(u.healing)+
          (u.buildings?'　拆毁 '+u.buildings:'')+(u.wild?'　守兽 '+u.wild:'')+'</div>'+
          '<div class="rvSteps">'+labels.map(h=>'<span class="rvStep-'+h.kind+'"><time>'+clock(h.time)+'</time> '+esc(h.label)+'</span>').join('')+'</div></div></article>';
      }).join('')+'</div>':empty('rank','尚无升级记录','单位在战斗中积累经验。达到 4 级后，可按 I 选择英雄晋升。'))+
      hint('点击头像查看单位形象。首功按有效伤害、友军治疗、击杀、助攻及拆毁贡献评选，阵亡单位也可入选。');
  }
}
globalThis.BattleReview={show,clear};
})();
