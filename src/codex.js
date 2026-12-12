// The animated index uses the very same geometry and strike renderer as a live game.
// Timing is slowed down for readability. The straw target is only a visual aid.
(() => {
'use strict';
const all=['worker','melee','ranged','vanguard','heavy','mage','flyer','sage','warden','titan','seeker','avatar','base','house','barracks','temple','roost','tower','relic','forge','shrine','depot'];
const hues=['#ddb05a','#f57533','#77e0da','#db94ec'];
const themes=['#264341','#482727','#1c4152','#312241'];
function target(c,x,y,t,hit){
  c.save();c.translate(x,y);
  c.fillStyle='#060e124d';c.beginPath();c.ellipse(0,1,22,6,0,0,Math.PI*2);c.fill();
  c.rotate(hit*.16);
  c.fillStyle='#684430';c.fillRect(-4,-44,8,45);c.fillRect(-17,-36,34,4);
  c.strokeStyle='#cc956b';c.lineWidth=2;c.beginPath();c.moveTo(-10,0);c.lineTo(0,-14);c.lineTo(11,0);c.stroke();
  for(let i=0;i<5;i++){
    c.fillStyle=['#322a28','#d5b478','#aa372f','#ffe6ad','#ad372d'][i];
    c.beginPath();c.arc(0,-32,[17,15,12,7,3][i],0,Math.PI*2);c.fill()
  }
  if(hit>0){
    c.strokeStyle='#fff8c2';c.lineWidth=1.5;c.globalAlpha=hit;
    for(let i=0;i<8;i++){
      const a=i*2.4,r=16+19*(1-hit);
      c.beginPath();c.moveTo(Math.cos(a)*r,Math.sin(a)*r-33);c.lineTo(Math.cos(a)*(r+6),Math.sin(a)*(r+6)-33);c.stroke();
    }
  }
  c.restore()
}
function draw(c,r,type,clock,mode,team=0){
  const d=DATA.races[r].defs[type],hue=hues[r],b=d.building;
  const stage=b&&(mode==='build'||mode==='finish')?Art.architecture.preview(type,clock,mode):null;
  const t=clock%2.65,delta=t-1.08,cast=!b&&mode&&d[mode],isHero=mode==='advanced';
  const aimed=!!cast&&['chain','shot','shatter','blast','execute'].includes(cast.kind);
  const attack=d.attack, fight=!stage&&mode!=='run'&&d.damage>0&&(!cast||aimed);
  const ranged=d.range>2.3||aimed,span=b?188:ranged?186:94;
  const multi=cast?(cast.kind==='chain'?2:0):({moon:1,lightning:2,rain:2,swords:3,spine:2,b_avatar:2,s_avatar:3})[attack]||0;
  const others=[[56,-48],[67,8],[5,-75]];
  const x=fight?200-span/2:200,y=b?168:cast?159:174,tx=x+span;
  const w=400,h=214;
  c.save();c.scale(c.canvas.width/w,c.canvas.height/h);
  const grad=c.createRadialGradient(x,100,8,x,100,230);grad.addColorStop(0,themes[r]);grad.addColorStop(1,'#06191f');
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  for(let i=0;i<3;i++){
    c.beginPath();c.moveTo(0,h);
    for(let j=0;j<420;j+=6){
      const peak=Math.sin(j*.04+i*2)*12+Math.cos(.12*j+i*10)*8+Math.sin(j*.23)*4;
      c.lineTo(j,70+i*25+peak+47*Math.sin(Math.PI*j/400))
    }
    c.lineTo(400,h);c.closePath();c.fillStyle=['#bfdabb0b','#03191c42','#03161c72'][i];c.fill()
  }
  for(let i=0;i<27;i++){
    c.fillStyle=hue+'80';
    const p=(i*573%400)+Math.cos(clock+i)*6,q=(230+i*67-clock*9%230)%230;
    c.fillRect(p,q,1.7,1.7)
  }
  c.strokeStyle=hue+'52';c.lineWidth=1;
  for(const radius of [75,84]){c.beginPath();c.ellipse(x,y,radius,radius*.23,0,0,Math.PI*2);c.stroke()}
  const sig=isHero&&cast?.signature,area=sig&&['pulse','hits','impact'].includes(sig.scope)&&!aimed;
  if(area)target(c,x+84,y-8,clock,delta>.06&&delta<.4?1-(delta-.06)/.34:0);
  if(fight){
    for(const [a,b] of others.slice(0,multi))target(c,tx+a,y+b,clock,delta>.4&&delta<.72?1-(delta-.4)/.32:0);
    target(c,tx,y,clock,delta>.28&&delta<.62?1-(delta-.28)/.34:0)
  }
  const [ww,ht,bot]=Art.extent(type,d.air,isHero),scale=b?Math.min(1.6,157/(ht+bot*.48+(stage?17:0)),(fight?190:250)/(2*ww)):Math.min(2.24,(y-7)/(ht+(isHero?17:0)),167/(2*ww));
  const step=!b&&t<.9;
  c.save();c.translate(x-(step?(1-t/.9)*24:0),y-(b?bot*scale*.48:0));c.scale(scale,scale);
  Art.draw(c,{id:1,race:r,type,team,building:b,air:d.air,hp:d.hp,maxHp:d.hp,progress:stage?.progress??1,completedAt:stage?.completedAt,face:1,
    hero:isHero,lastUltimate:isHero?clock-delta:-10,moving:step,order:{type:step?'move':'idle'},attackCd:delta>0&&delta<.45?d.period:0,lastStrike:b&&!fight?-10:clock-delta,
    guardTime:cast&&['guard','aegis'].includes(cast.kind)&&delta>0?1:0,furyTime:cast&&cast.kind==='fury'&&delta>0?1:0},clock,true);
  c.restore();
  if(stage){
    c.fillStyle='#aac7bc40';c.fillRect(77,203,246,2);
    c.fillStyle=hue;c.fillRect(77,203,246*stage.progress,2);
    c.font='12px "Microsoft YaHei","Han",sans-serif';c.textAlign='center';
    c.fillText(stage.progress<1?Math.floor(100*stage.progress)+'%':
      clock-stage.completedAt<Art.architecture.duration(type)?'落成':'运行',355,208);
  }
  if(delta>=0&&delta<1.48&&(fight||cast)){
    c.save();c.translate(x,y-(b?bot*scale*.48:0));
    const fx={type:cast?mode:'strike',kind:cast?.kind,attack,team,race:r,unit:type,air:d.air,
      age:delta,duration:isHero ? 1.16 : cast ? .84 : .43,radius:1.8,empowered:!!cast};
    const z=b?1:cast?1.08:Math.min(1.56,scale);
    c.scale(z,z);
    const v=(b?bot*scale*.48:0)/z;
    if(aimed){
      if(delta<.38)CombatFX.draw(c,{...fx,type:'shot',attack:null,duration:.38},span/z,v);
      if(delta>.26&&delta<.26+fx.duration){
        c.save();c.translate(span/z,v);CombatFX.draw(c,{...fx,age:delta-.26,radius:1.1},0,0);c.restore()
      }
    }else if(delta<fx.duration)CombatFX.draw(c,fx,span/z,v);
    for(const [a,b] of others.slice(0,multi)){
      const arc=aimed||attack==='moon'||attack==='lightning'||attack==='s_avatar';
      const start=arc ? .27 : .09;
      if(delta<start||delta>=start+.4)continue;
      c.save();if(arc)c.translate(span/z,v);
      CombatFX.draw(c,{...fx,type:'strike',age:delta-start,duration:.4,attack:aimed?'lightning':attack,air:!arc&&d.air,secondary:true},(a+(arc?0:span))/z,b/z+(arc?0:v));
      c.restore()
    }
    c.restore()
    if(sig){
      const hostile=area||sig.scope==='hits'||sig.scope==='impact',u=(delta-(aimed ? .24 : 0))/.8;
      const show=(a,b)=>{c.save();c.translate(a,b);CombatFX.seal(c,sig.action,u);c.restore()};
      if(hostile){
        const x2=area?x+84:tx;
        show(x2,y-(area?39:31));
        for(const [a,b] of others.slice(0,multi))show(x2+a,y+b-31)
      }else show(x+28,y-(d.air?70:45))
    }
  }
  c.restore()
}
function open(back,race=UI.S.race,showPaths=false,player=null,initial=null){
  const {$,modal,pic,renderPics,stats,cost}=UI;
  let r=race,idx=1,mode='',began=0,last=-100,pathsVisible=showPaths,techSnapshot='';
  modal('四族异闻录',`
    <div id="atlasHeader">
      <div class="tabs" id="factions" aria-label="选择种族"></div>
      <div id="atlasMode">
        <button id="atlasUnits">${icon('book')}兵种建筑</button>
        <button id="atlasPaths">${icon('lan')}科技路线</button>
      </div>
    </div>
    <section id="codexBody">
      <div id="catalog"><div id="blurb"></div><div id="roster"></div></div>
      <div id="character">
        <button type="button" id="toRoster">‹　返回目录</button>
        <div class="codexStage">
          <canvas id="display" width="800" height="428"></canvas>
          <button id="hearUnit" aria-expanded="false" aria-controls="codexSpeech">${icon('sound')}语音试听</button>
          <div id="codexSpeech" role="group" aria-label="语音试听" hidden>
            <div class="speakers">
              <button id="recruitVoice"></button><button id="heroVoice"></button>
              <button id="hideSpeech" title="返回动作演示" aria-label="关闭语音试听">${icon('close')}</button>
            </div>
            <div id="speechChoices"></div>
          </div>
        </div>
        <div id="exhibit"></div><div id="entry"></div>
      </div>
    </section>
    <section id="techAtlas" hidden></section>`,back,true);
  const box=$('panel'),view=$('display'),c=view.getContext('2d');
  const factions=$('factions'),roster=$('roster'),entry=$('entry'),tree=$('techAtlas');
  const body=$('codexBody'),catalog=$('catalog'),character=$('character');
  const hear=$('hearUnit'),speech=$('codexSpeech'),choices=$('speechChoices');
  const speakers=[$('recruitVoice'),$('heroVoice')];
  let impactAt=0;
  function closeSpeech(focus=false){
    if(speech.hidden)return;
    Sound.stopPreview?.();
    speech.hidden=true;hear.hidden=false;hear.setAttribute('aria-expanded','false');
    if(focus)hear.focus({preventScroll:true});
  }
  function listenAs(hero){
    impactAt=0;
    const type=all[idx],d=DATA.races[r].defs[type];
    hear.hidden=true;hear.setAttribute('aria-expanded','true');speech.hidden=false;
    speakers.forEach((btn,j)=>{
      btn.textContent=j?d.heroTitle:d.name;
      btn.setAttribute('aria-pressed',String(!!j===hero));
    });
    const actions=hero?['select','move','attack','promote','e','repeat']:['select','move','attack','ready','q','repeat'];
    const labels=['选中','移动','攻击',hero?'晋升':'出场',hero?'英雄技':'战技','彩蛋'];
    choices.innerHTML=labels.map((label,j)=>`<button data-voice="${actions[j]}">${label}</button>`).join('');
    const play=j=>{
      Sound.reply(r,type,actions[j],{hero,story:false,preview:true});
      [...choices.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===j)));
    };
    [...choices.children].forEach((btn,j)=>btn.onclick=()=>play(j));
    play(0);
    speakers[+hero].focus({preventScroll:true});
  }
  speakers.forEach((btn,j)=>btn.onclick=()=>listenAs(!!j));
  hear.onclick=()=>listenAs(mode==='advanced');
  $('hideSpeech').onclick=()=>closeSpeech(true);
  speech.onkeydown=event=>{
    if(event.key==='Escape'){event.stopPropagation();event.preventDefault();closeSpeech(true)}
  };
  const showDetail=()=>{
    if(innerWidth<=740)character.scrollIntoView?.({block:'start'});
  };
  $('toRoster').onclick=()=>{
    closeSpeech();
    body.scrollTop=0;
    roster.children[idx].focus?.({preventScroll:true});
    roster.children[idx].scrollIntoView?.({block:'nearest'});
  };
  const tech=()=>player?.race===r?player.tech:null;
  const mark=()=>tech()?`${tech().forge}/${tech().shrine}`:'';
  const routeLink=t=>`<button class="route" data-route="${t}">${DATA.races[r].defs[t].name}</button>`;
  function wireLinks(el){
    el.querySelectorAll('[data-route]').forEach(b=>b.onclick=()=>{
      switchView(false);
      detail(all.indexOf(b.dataset.route));
      showDetail();
    });
    el.querySelectorAll('[data-path]').forEach(b=>b.onclick=()=>switchView(true));
  }
  function switchView(paths){
    impactAt=0;closeSpeech();
    pathsVisible=paths;
    $('codexBody').hidden=paths;
    tree.hidden=!paths;
    for(const [id,active] of [['atlasUnits',!paths],['atlasPaths',paths]]){
      $(id).classList.toggle('active',active);
      $(id).setAttribute('aria-pressed',String(active));
    }
    if(paths)renderPaths();
    box.scrollTop=body.scrollTop=tree.scrollTop=entry.scrollTop=0;
  }
  $('atlasUnits').onclick=()=>switchView(false);
  $('atlasPaths').onclick=()=>switchView(true);

  // Build prerequisite chains from the actual build graph, including cases
  // such as the beast clan's second school which skips the temple entirely.
  function renderPaths(){
    const {defs,paths,resource}=DATA.races[r],levels=tech();
    techSnapshot=mark();
    const school=key=>{
      const d=defs[key],path=paths[key],other=key==='forge'?'shrine':'forge';
      const order=new Set();
      const visit=t=>{if(!order.has(t)){defs[t].requires.forEach(visit);order.add(t)}};
      visit(key);
      const chain=[...order].map(routeLink).join('<i aria-hidden="true">→</i>');
      const node=t=>{
        const unit=defs[t];
        const label=unit.building?'二级主城':unit.tech?'三级主城 + 初阶':'建成可招募';
        return `<button class="schoolNode" data-route="${t}" title="查看${unit.name}详情">
          ${pic(r,t)}<strong>${unit.name}</strong><small>${label}</small>
        </button>`;
      };
      const level=(research,n)=>{
        const done=levels?.[key]>n,blocked=n===1&&levels?.[other]===2;
        const note=done?'已生效':blocked?'已封锁':n?'二选一':'可兼修';
        return `<div class="study${done?' learned':blocked?' barred':''}">
          <div class="rankMark" aria-label="${n?'二阶专精':'初阶'}">${n?'Ⅱ':'Ⅰ'}</div>
          <div class="studyRow">
            <strong>${research.name}</strong><span class="tag">${note}</span>
            <span class="ledger">${cost(research)}</span>
          </div>
          <p>${research.desc}</p>
        </div>`;
      };
      return `<article class="school ${key}">
        <div class="schoolHead"><h3>${path.name}</h3><p>${path.desc} 号令「${path.call.name}」初阶${path.call.bonus}。</p></div>
        <div class="schoolChain">${chain}</div>
        <div class="schoolUnits">${[key,...d.trains].map(node).join('')}</div>
        <div class="buildingPrice">建造${d.name}<span class="ledger">${cost(d)}</span></div>
        <div class="studies">${path.levels.map(level).join('')}</div>
      </article>`;
    };
    tree.innerHTML=`<div class="pathRules">
        <span>${icon('rank')}选主城按 U 升级。二级开放初阶，三级解锁高阶兵与专精。选路线建筑按 D 研究。<b>先完成一支初阶，再排另一支初阶只需一半时间</b>。建成${routeLink('relic')}后，<b>二阶专精二选一</b>。</span>
        <span class="materials">${icon(0)}金矿 ${icon(1)}灵木 ${icon(2)}${resource}</span>
      </div>${school('forge')}${school('shrine')}`;
    renderPics(tree);
    wireLinks(tree);
  }
  function update(){
    box.className='wide catalog race'+r;
    const race=DATA.races[r],defs=race.defs;
    factions.innerHTML=DATA.races.map((f,i)=>`<button class="race${i}${r===i?' active':''}" aria-pressed="${r===i}">${crest(i)}${f.name}<span>${f.title}</span></button>`).join('');
    [...factions.children].forEach((b,i)=>b.onclick=()=>{r=i;update()});
    $('blurb').innerHTML=`<h3>${race.motto}</h3><p>${race.lore}</p>
      <div><b>${race.trait}</b>　${race.rule}</div>
      <div><b>${icon(2)} ${race.resource}</b>　${race.bonus}</div>`;
    roster.innerHTML=all.map(t=>{
      const d=defs[t],key=d.building?t:d.from,path=race.paths[key];
      const flag=path?`<small class="branchFlag ${key}">${path.name}</small>`:'';
      return `<button class="${d.building?'place':'troop'}" data-unit-type="${t}" title="${d.name} · ${d.style}">${pic(r,t)}<span>${d.name}</span>${flag}</button>`;
    }).join('');
    renderPics(roster);
    catalog.scrollTop=0;
    [...roster.children].forEach((b,i)=>b.onclick=()=>{
      detail(i);
      showDetail();
    });
    detail(idx);
    switchView(pathsVisible);
  }
  function route(d,type){
    const {paths,defs}=DATA.races[r],key=d.building?type:d.from;
    const items=[d.from?'招募于 '+routeLink(d.from):type==='base'?'初始主城':'由 '+routeLink('worker')+' 建造'];
    if(d.tier||defs[d.from]?.tier)items.push('需要'+DATA.upgrades[(d.tier||defs[d.from].tier)-2].name);
    if(d.requires.length)items.push('需有 '+d.requires.map(routeLink).join('、'));
    if(d.tech){
      const [school,n]=d.tech;
      items.push(`需先研究 <button class="route" data-path="${school}">${paths[school].levels[n-1].name}</button>`);
    }
    if(paths[key])items.push(`<button class="pathJump" data-path="${key}">${icon('lan')}${paths[key].name}路线</button>`);
    if(d.trains.length)items.push('<span>可招募</span> '+d.trains.map(t=>'<span>'+routeLink(t)+(defs[t].tech?'（三级主城 + 初阶）':defs[t].tier?'（三级主城）':'')+'</span>').join(' '));
    return items.map(t=>'<div>'+t+'</div>').join('');
  }
  // A separate E sheet keeps the three parts of the ultimate together and
  // avoids presenting the recruit's rank-one stats as the hero's current stats.
  function describe(race,type){
    const d=race.defs[type],path=race.paths[type],e=d.advanced;
    const sheet=mode==='advanced',skill=mode==='skill';
    const cd=s=>`<small class="cooldown">${s.cd} 秒冷却</small>`;
    const heading=sheet?
      `<h3>${d.heroTitle}</h3><span class="gilt">${d.name}　·　4 级起按 I 晋升</span>`:
      `<h3>${d.name}</h3><span class="gilt">${cost(d)}</span>`;
    const numbers=`<p class="nums">${stats(d).split('　').map(t=>'<span>'+t+'</span>').join('')}</p>`;
    const trait=`<p><b>${d.style}　</b>${d.trait}</p>`;
    const summary=d.skill?
      `<p class="ability"><button class="spellLink" data-demo="1">Q · ${d.skill.name}　›</button> ${cd(d.skill)}<span class="qPreview">　${d.skill.desc}</span></p>
       <p class="ability"><button class="spellLink" data-demo="2">E · ${e.name}　${d.heroTitle}　›</button> ${cd(e)}</p>`:
      path?path.levels.map((level,n)=>`<p class="ability"><b>${n?'Ⅱ':'Ⅰ'} · ${level.name}</b>　${level.desc}</p>`).join(''):`<p class="usage">${race.plan}</p>`;
    const text=sheet?
      `<p class="ability"><b>E · ${e.name}</b> ${cd(e)}　${e.baseDesc}${e.parts?'（'+Affinity.describe(e.parts)+'）':''}</p>
       <p class="ability"><b>${e.signature.name}</b>　${e.signature.desc}</p>
       <p class="ability call"><b>号令</b>${e.callDesc}</p>`:skill?
      `${numbers}<p class="ability"><b>Q · ${d.skill.name}</b> ${cd(d.skill)}　${d.skill.desc}</p>
       ${d.skill.timing?'<p class="ability"><b>自动战技</b>　'+d.skill.timing+'</p>':''}${trait}`:
      `${numbers}
       <p class="ability"><b>${Affinity.label(d)}</b>　<small>${Affinity.hint(d)}　${Affinity.offense(d)}</small></p>
       ${trait}${summary}`;
    entry.innerHTML=`<div class="row">${heading}</div>${text}<div class="trainlink">${route(d,type)}</div>`;
    entry.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>$('exhibit').children[+b.dataset.demo].click());
    wireLinks(entry);
    entry.scrollTop=0;
  }
  function detail(i){
    impactAt=0;closeSpeech();
    idx=i;mode='';began=performance.now();
    const race=DATA.races[r],type=all[i],d=race.defs[type];
    hear.hidden=d.building;
    [...roster.children].forEach((b,j)=>{
      b.classList.toggle('active',i===j);
      b.setAttribute('aria-pressed',String(i===j));
    });
    describe(race,type);
    const names=d.building?[d.damage?'防御演示':'结构运行','建造全程','落成启动']:['普通攻击','战技 · Q','英雄技 · E'];
    $('exhibit').innerHTML=names.map((name,k)=>`<button class="${k?'':'active'}" aria-pressed="${k===0}">${name}</button>`).join('');
    [...$('exhibit').children].forEach((b,j)=>b.onclick=()=>{
      impactAt=0;closeSpeech();
      mode=(d.building?['','build','finish']:['','skill','advanced'])[j];
      describe(race,type);
      began=performance.now()-(d.building&&mode?0:1080);
      [...$('exhibit').children].forEach((v,k)=>{
        v.classList.toggle('active',k===j);
        v.setAttribute('aria-pressed',String(k===j));
      });
      if(mode&&d.skill){
        Sound.cast(d[mode].kind,r,j===2,{unit:type,preview:true});
        const sig=d[mode].signature;
        if(sig)Sound.effect('signature',{race:r,unit:type,action:sig.action,label:sig.name,preview:true});
      }else if(!mode&&d.attack){
        Sound.strike(d.attack,r,false,false,{unit:type,preview:true});
        impactAt=began+1360;
      }
    });
    draw(c,r,type,0,mode)
  }
  function animate(t){
    if($('shade').hidden||$('display')!==view){closeSpeech();return}
    // Only a manual replay should sound. The idle animation keeps looping.
    if(impactAt&&t>=impactAt){
      if(t-impactAt<180)Sound.effect('hit',{material:'重甲',race:r,preview:true});
      impactAt=0;
    }
    if(pathsVisible){
      // The simulation can keep running while the guide is open in LAN mode.
      if(techSnapshot!==mark())renderPaths()
    }else if(t-last>=32){draw(c,r,all[idx],Math.max(0,(t-began)/1000),mode);last=t}
    requestAnimationFrame(animate)
  }
  if(all.includes(initial?.type))idx=all.indexOf(initial.type);
  update();
  if(initial){
    if(initial.hero)$('exhibit').children[2].click();
    roster.children[idx].scrollIntoView?.({block:'nearest'});
    showDetail();
  }
  requestAnimationFrame(animate)
}
globalThis.Codex={open,draw};
})();
