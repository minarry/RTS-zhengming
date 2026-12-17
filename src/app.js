(() => {
'use strict';
const $=id=>document.getElementById(id), races=DATA.races;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const set=(el,html)=>{if(el._html!==html){el.innerHTML=html;el._html=html}};
const clone=o=>JSON.parse(JSON.stringify(o));
const storage={get(k,d){try{return JSON.parse(localStorage.getItem('sx.'+k))??d}catch{return d}},
  put(k,v){try{localStorage.setItem('sx.'+k,JSON.stringify(v));return true}catch{return false}}};
const S={race:0,lan:false,conn:null,screen:'home',builtin:Terrain.maps(),custom:[],sound:storage.get('sound',true)};
for(const m of (storage.get('maps',[])||[])){const result=validateMap(m);if(!result.error)S.custom.push(result.map)}
const maps=()=>S.builtin.concat(S.custom);
function refresh(idx=0){
  $('maps').innerHTML=maps().map((m,i)=>'<option value="'+i+'">'+(i>=S.builtin.length?'自制 · ':'')+esc(m.name)+' · '+m.w+'</option>').join('');
  $('maps').value=idx;WorldChart.thumb(maps()[idx],idx);
}
function listen(id,f){$(id).onclick=f}
function show(screen){UI.Mixer?.close(false);S.screen=screen;for(const id of ['arena','home','editor','chronicles'])$(id).hidden=id!==screen}
function toast(str,ms=2500){clearTimeout(S.tt);$('toast').textContent=str;$('toast').hidden=false;S.tt=setTimeout(()=>$('toast').hidden=true,ms)}
function modal(title,html,back=()=>{},wide=false){
  UI.BattleDisplay?.suspend();
  UI.Mixer?.close(false);
  S.back=back;$('shade').hidden=false;$('panel').className=wide?'wide':'';
  $('panel').innerHTML=(back?'<button aria-label="关闭" class="x" id="close">'+icon('close')+'</button>':'')+'<h2>'+title+'</h2>'+html;
  $('panel').scrollTop=0;if(back)listen('close',dismiss);
  if(!$('arena').hidden)$('tip').hidden=true;
}
function hide(){$('shade').hidden=true;S.back=null;UI.BattleDisplay?.resume()}
function dismiss(){const cb=S.back;if(cb){hide();cb()}}
$('shade').onclick=e=>{if(e.target===$('shade'))dismiss()};
function pic(race,type,kind=0,team=0,hero=false){
  return '<canvas data-pic="'+[race,type,kind,team].join(':')+(hero?':hero':'')+'" width="200" height="140"></canvas>';
}
function renderPics(el){
  el.querySelectorAll('canvas[data-pic]').forEach(c=>{
    const [r,type,k,t,form]=c.dataset.pic.split(':'),hero=form==='hero',d=races[+r]?.defs[type];
    const ctx=c.getContext('2d'),[w,h,b]=type==='guardian'?WildArt.extent(+k):Art.extent(type,d?.air,hero);
    const scale=Math.min(180/(2*w),120/(h+b+(hero?18:0)));
    ctx.translate(100,70+(h-b+(hero?18:0))*scale/2);
    ctx.scale(scale,scale);
    if(type==='guardian')WildArt.draw(ctx,{id:1,wild:true,kind:+k,face:1,lastStrike:-10,lastHurt:-10,hp:100,maxHp:100},1,false);
    else Art.draw(ctx,{id:1,portrait:true,hero,race:+r,team:type==='node'?-1:+t,type,kind:+k,amount:1200,progress:1,hp:100,maxHp:100,building:!!d?.building,air:!!d?.air,face:1,level:1,attackCd:0,order:{type:'idle'}},0,false);
    c.removeAttribute('data-pic');
  });
}
const cost=d=>d.cost.map((n,i)=>n?icon(i)+' '+n+' ':'').join('')+(d.pop?icon(3)+' '+d.pop+' ':'')+(d.time?' · '+d.time+' 秒':'');
const stats=d=>['生命 '+d.hp,...(d.damage?['攻击 '+d.damage,'射程 '+d.range,'间隔 '+d.period+' 秒',...(d.building?[]:[d.reachClass+' · '+d.pattern,'移速 '+d.speed,d.bodyClass+' · 半径 '+d.bodyRadius])]:[]),d.air?'空中':d.building?'建筑':'地面',d.antiAir?'可对空':''].filter(Boolean).join('　');
function book(back,race=S.race,paths=false,player=null,sim=null){Codex.open(back,race,paths,player,null,sim)}
function contact(){
  const repo='https://github.com/minarry/RTS-zhengming';
  const panel=$('panel'),home=$('home'),button=$('contact');
  modal(button.textContent,
    '<div class="contactCard"><span>开发者</span><strong>乌鸦快跑</strong>'+
    '<span>GitHub 项目地址</span><a href="'+repo+'" target="_blank" rel="noopener noreferrer">'+repo+'</a></div>',
    ()=>{
      home.inert=false;
      panel.removeAttribute('role');
      panel.removeAttribute('aria-modal');
      panel.removeAttribute('aria-label');
      button.focus({preventScroll:true});
    });
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');
  panel.setAttribute('aria-label',button.textContent);
  home.inert=true;
  $('close').focus({preventScroll:true});
}
function guide(back){
  const groups=[
    ['开局与胜负','rally',[
      ['胜负与开局','两种规则都可以摧毁敌方主城获胜，己方主城失守则败。开局已有五名工人自动采集，选中本族的初始兵营即可训练军队。小地图上的菱形代表主城，房主为青方，客人为红方。'],
      ['逐鹿规则','地面战兵站进据点占领。90 秒后，两处每秒 1 威望，三处每秒 2 威望，先到 540 获胜。主城按 D 固守，战兵按 R 撤伤员，英雄按 L 选天赋。点击战场倒计时看完整规则。'],
      ['采集与建造','选中工人，右键金矿、灵木或地脉。地脉产出本族专属资源。点击建造指令后左击空地落位，右键取消。右击友方建筑可续建或修缮。']
    ]],
    ['行军与视野','lan',[
      ['选择与行军','左键点选或框选，双击选中视野内同类，Shift 增减选择。右键移动或攻击。按 A 再点地面，四人以上分排迎敌，远程可边打边退。H 原地驻守，S 停止。'],
      ['待命应变','战兵默认会短距支援 6 格内受袭的队友。血量不高于 30% 且形势明显不利时，会尝试后撤警戒。右键「停止」或按 Shift+S 切换选中战兵的应变。守住阵地可按 H。'],
      ['视野与镜头','开战自动请求全屏，默认使用系统指针。按 F8 切换战场锁定，按 Esc 可释放。滚轮缩放，按住中键拖拽、方向键或鼠标贴边移屏。小地图左键定位，右键下令。空格返回主城。单选可看射程，按住 Alt 显示血条并查看指针下单位的射程。点击战报定位，按 F6 循环查看最近八处。'],
      ['声音设置','点击声音图标分别调节音乐、战斗音效、环境音、角色语音和警报，右键快速静音。四族图鉴可试听兵种与英雄。没有本机中文语音时使用内置短句和角色特色音色。'],
      ['快速调兵','F1 选工人，F2 选全军，F3 选英雄。Ctrl 加数字编队，数字选队，连按两次定位。Esc 取消当前操作或打开菜单。单机按 P 暂停。'],
      ['守矿与练级','主城旁有 8 个安全矿点，每趟采集需 3.6 秒，运送另计。外围守兽会反击，击杀者和 8 格内友军战兵获得经验。守兽未清时每趟运量减半。金环矿在清场后会产出额外资源，随工人交货入库。'],
      ['地形效果','驿道让地面部队加速 25%，泥沼令其减速 25%，望台增加 3 格视野。按 Tab 查看各处地形和矿区，指向图标可看说明。'],
      ['远征与分矿','按 Tab 打开战场全图，左键定位，右键给选中部队下令。按住 Shift 再右键可追加最多 8 个行军路点。工人在行军模式右键可见矿点开始采集，生产建筑右键设置集结点。选中工人按 Y 在外矿附近建转运仓，就近交付三种资源。']
    ]],
    ['交战与技能','swords',[
      ['兵种与克制','按 K 比较兵种。轻甲防物理，重甲防元素，机械和建筑免疫精神。同一种元素或精神累计 3 次触发状态，间隔满 4 秒重置。灵体只用自身元素，同属性元素减伤 30% 且不叠层。'],
      ['集火与控场','右键指定敌人，再按 Q 或 E。直射、爆破和连锁优先命中范围内的指定目标。破城仍优先建筑，斩杀仍选生命比例最低者。护体和攻速增益未惠及任何人时保留冷却。'],
      ['自动施法','右键技能按钮，或按 D 切换战技、F 切换英雄技。部分护体、修补、治疗和收割战技默认自动。英雄技默认手动，可在晋升前预设。群选时统一开启或关闭。开启后仍可按 Q / E 手动释放。']
    ]],
    ['科技与英雄','advanced',[
      ['面板与队列','点头像定位，点图鉴查看所选兵种或建筑。点生产查看己方所有工地与生产中的建筑。混选时点击头像单选，Ctrl 点击选同类，Shift 点击移出。点击队列图标可取消指定训练、研究或升级，X 取消队尾，全额返还。取消未完工建筑返还 75%。'],
      ['训练与晋升','选中生产建筑后右键设置集结点。主界面可设置每方人口上限。工人按 B 建人口建筑增加供给，G 建造族属奇观。击杀和助攻积累经验，等级上限 5 级。Q 释放战技，4 级起可晋升时会收到提示，按 I 确认后提高生命上限并回满，获得 30% 常驻减伤。E 释放英雄技与流派号令。每兵种每局限一次。英雄阵亡后，该席位冷却 30 秒，可由其他兵种补位。'],
      ['科技分途','按 F4 查看本族两条路线，可直接指派工人建前置建筑。选中分支建筑后按 D 研究，Q 和 W 训练。主城按 U 升级，二级开初阶与特殊建筑，三级开高阶兵和专精。每级新增 1 个英雄名额，不影响人口。'],
      ['专精抉择','建成族属奇观（工人 G）后，一条路线可升到二阶。另一条保留初阶。已完成的研究整局有效，取消排队中的研究会退还费用。']
    ]]
  ];
  const tabs=groups.map(([name,symbol],i)=>'<button type="button" data-topic="'+i+'" aria-pressed="'+(i===0)+'">'+icon(symbol)+name+'</button>').join('');
  const pages=groups.map(([name,,topics],i)=>'<section aria-label="'+name+'"'+(i?' hidden':'')+'>'+topics.map(([t,p])=>{
    return '<article><h3>'+t+'</h3><p>'+p.replace(/\b(?:F[1-46]|[A-Z]|Shift|Ctrl|Alt|Tab|Esc)\b/g,'<kbd>$&</kbd>')+'</p></article>';
  }).join('')+'</section>').join('');
  modal('出征指引','<div class="guidegrid"><nav aria-label="指引分类">'+tabs+'</nav><div id="guidePages">'+pages+'</div></div>',back,true);
  const body=$('guidePages'),buttons=body.previousElementSibling.children;
  for(const tab of buttons)tab.onclick=()=>{
    for(const button of buttons){
      button.setAttribute('aria-pressed',String(button===tab));
      body.children[button.dataset.topic].hidden=button!==tab;
    }
    body.scrollTop=0;
  };
}
// Background choices belong to this menu session only. Programmatic returns
// to the menu select the faction without cycling its artwork.
const paintings=races.map(()=>0);
function showPainting(r){
  const index=paintings[r];
  $('home').dataset.school=index?'shrine':'forge';
  [...$('artscape').children].forEach((el,i)=>el.classList.toggle('active',i===r*2+index));
}
function chooseRace(r){
  S.race=r;$('home').className='race'+r;
  if(S.screen==='home')Sound.scene('menu',r);
  [...$('crests').children].forEach((b,i)=>{
    b.classList.toggle('active',i===r);
    b.setAttribute('aria-pressed',String(i===r));
    b.title=races[i].resource+' · '+races[i].bonus+(i===r?'\n再点一次切换背景':'');
    if(i===r)b.setAttribute('aria-describedby','artHint');
    else b.removeAttribute('aria-describedby');
  });
  $('raceTitle').textContent=races[r].title;
  $('raceTitle').title=races[r].desc;
  showPainting(r);
}
function pressCrest(r){
  if(r!==S.race)return chooseRace(r);
  paintings[r]=1-paintings[r];
  showPainting(r);
}
function setupRules(){
  // Keep one rule value shared by the map preview, help and both game modes.
  const select=$('ruleset'),cards=[$('ruleConquest'),$('ruleClassic')];
  const highlight=()=>{
    for(const card of cards)card.setAttribute('aria-pressed',String(card.dataset.rule===select.value));
  };
  select.tabIndex=-1;
  select.setAttribute('aria-hidden','true');
  select.onchange=()=>{highlight();$('maps').onchange()};
  for(const card of cards)card.onclick=()=>{
    if(card.dataset.rule===select.value)return;
    select.value=card.dataset.rule;
    select.onchange();
  };
  highlight();
}
function mode(lan){
  S.lan=lan;
  for(const [id,active] of [['pve',!lan],['pvp',lan]]){
    $(id).classList.toggle('active',active);
    $(id).setAttribute('aria-pressed',String(active));
  }
  $('diff').hidden=lan;$('attitude').hidden=lan;$('join').hidden=!lan;$('go').firstElementChild.textContent=lan?'创建房间':'开始对战';
}
function setupPopulation(){
  const el=$('popLimit'),rule=DATA.population;
  el.min=rule.min;el.max=rule.max;
  $('popLabel').title='每方可用的最大人口，输入 '+rule.min+' 至 '+rule.max+' 的整数。局域网由房主设置。';
  el.value=rule.normalize(storage.get('popLimit',rule.defaultLimit));
  el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();el.blur()}};
  el.onchange=()=>{
    const value=rule.normalize(el.valueAsNumber);
    el.value=value;
    storage.put('popLimit',value);
  };
}
function config(){
  const opp=+$('opponent').value;
  return {popLimit:DATA.population.normalize($('popLimit').valueAsNumber),conquest:$('ruleset').value==='conquest',map:clone(maps()[+$('maps').value]),races:[S.race,opp<0?(S.race+1+Math.floor(3*Math.random()))%4:opp],fog:$('fog').checked,difficulty:+$('difficulty').value,personality:$('personality').value||'auto'};
}
function closeLan(){S.conn?.close();S.conn=null}
function network(join){
  if(!/^https?:$/.test(location.protocol)){
    modal('局域网对战','<p>单文件版支持人机对战与地图编辑。两人联机请在完整项目中双击 <b>start-lan.cmd</b>，使用自动打开的网页创建房间。</p><p>另一名玩家在同一局域网内打开房主给出的地址，选择「加入房间」并输入六位房间号。</p><div class="actions"><button class="primary" id="ok">知道了</button></div>');
    listen('ok',dismiss);return;
  }
  const setup=async(code)=>{
    closeLan();
    modal('局域网对战','<div class="center" id="waiting">连接中…</div>',closeLan);
    const conn=S.conn=new Lan({
      onStart(c,t){if(conn!==S.conn)return;hide();Battle.start(c,t,conn)},
      onStep(cmds){if(conn===S.conn)Battle.networkStep(cmds)},
      onStatus(s){if($('waiting')&&conn===S.conn)$('waiting').textContent=s},
      onError(err){if(conn!==S.conn)return;closeLan();if(S.screen==='arena')Battle.disconnect(err);else{hide();toast(err,4200)}}
    });
    try{
      if(code){await conn.join(code);return}
      const settings=config();
      const room=await conn.host(settings);
      const info=await fetch('/api/info').then(r=>r.json()).catch(()=>({urls:[]}));
      if(conn!==S.conn||S.screen!=='home')return;
      modal('等待对手加入','<div class="center">'+(settings.conquest?'逐鹿':'经典')+' · '+esc(settings.map.name)+' · 每方 '+settings.popLimit+' 人口<br>房间号<div class="code">'+esc(room)+'</div><p>对方在同一局域网内打开以下地址<br>选择「局域网对战」并加入房间</p>'+[...(info.urls.length?info.urls:[location.origin])].map(url=>'<a>'+esc(url)+'</a>').join('<br>')+'<p>也可以在本机新标签页中打开游戏。</p><button class="minor" id="cancel">解散房间</button></div>',closeLan);
      listen('cancel',dismiss);
    }catch(e){if(conn===S.conn){closeLan();hide();toast(e.message,4000)}}
  };
  if(!join)return setup();
  modal('加入房间','<p class="center">输入房主分享的六位房间号</p><form class="actions"><input type="text" autofocus inputmode="numeric" pattern="[0-9]{6}" maxlength="6" id="code" placeholder="房间号" required><button class="primary">加入</button></form>');
  $('code').focus();$('code').form.onsubmit=e=>{e.preventDefault();setup($('code').value)};
}
const minds={auto:['自动','按难度选战术，普通及以上会应变'],rush:['强攻','提前集结基础部队，连续压制'],fort:['守成','多建防御塔，蓄兵反击'],raid:['奇袭','机动部队绕路袭扰矿区'],tech:['攀科','抢先研究，优先训练高阶单位'],hero:['英雄','围绕精锐作战，优先照顾老兵'],adapt:['应变','依据侦察结果调整路线与兵种']};
const ranks=['简单','普通','困难','宗师','入门'];
function boot(){
  refresh(0);
  $('maps').onchange=()=>WorldChart.thumb(maps()[+$('maps').value],+$('maps').value);
  setupRules();
  setupPopulation();
  listen('fieldCard',()=>WorldChart.choose());
  listen('ruleBook',()=>WarUI.guide());
  document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
  document.querySelectorAll('.full').forEach(el=>el.onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('当前浏览器不支持全屏，可尝试按 F11')}
  });
  document.addEventListener('pointerdown',e=>{
    Sound.unlock();
    if(e.button===0&&e.target.closest('button')&&S.screen!=='arena'&&
      !e.target.closest('#soundMixer,.sound,.jrMute,#exhibit,#codexSpeech,#hearUnit,[data-demo]'))Sound.play('click');
  },true);
  document.addEventListener('keydown',e=>{
    if(e.isTrusted&&!e.repeat)Sound.unlock();
    if(!$('shade').hidden){
      if($('duel')&&!e.repeat&&e.key.toLowerCase()==='k'){e.preventDefault();dismiss();return}
      if($('battleAtlas')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^[am]$/i.test(e.key)){
        e.preventDefault();$(e.key.toLowerCase()==='a'?'plotAttack':'plotMove').click();return
      }
      if(e.key==='Escape'||e.key==='Tab'&&$('battleAtlas')||e.key==='F4'&&$('pathCards')||e.key.toLowerCase()==='p'&&S.screen==='arena'&&$('resume')){e.preventDefault();dismiss()}return}
    if(S.screen==='arena')Battle.key(e);
    else if(S.screen==='editor')Editor.key(e);
    else if(S.screen==='home'&&e.key==='Enter'&&document.activeElement===document.body)$('go').click();
  });
  $('leaves').innerHTML=Array.from({length:20},(_,i)=>'<i style="top:'+((i*27)%88-12)+'%;animation-duration:'+(9+i%8)+'s;animation-delay:-'+(i*3.81)+'s;scale:'+(0.35+(i%7)/8)+'"></i>').join('');
  $('opponent').innerHTML='<option value="-1">随机</option>'+races.map((r,i)=>'<option value="'+i+'">'+r.name+'</option>').join('');
  $('crests').innerHTML=races.map((r,i)=>'<button class="race'+i+'">'+crest(i)+r.name+'</button>').join('');
  [...$('crests').children].forEach((b,i)=>b.onclick=()=>pressCrest(i));chooseRace(0);
  const choice=$('personality');
  choice.innerHTML=Object.entries(minds).map(([k,[name,desc]])=>'<option value="'+k+'">'+name+' · '+desc+'</option>').join('');
  choice.onchange=()=>{
    const [name,tip]=minds[choice.value];
    $('mindName').textContent=name;
    choice.title=tip;
  };
  choice.value='auto';choice.onchange();
  mode(false);
  listen('pve',()=>mode(false));listen('pvp',()=>mode(true));listen('guide',()=>guide());listen('codex',()=>book());
  listen('go',()=>S.lan?network(false):Battle.start(config(),0));listen('join',()=>network(true));
  listen('workshop',()=>Editor.open());
  listen('contact',contact);
}
globalThis.UI={minds,ranks,chooseRace,$,esc,set,S,maps,storage,refresh,clone,show,toast,modal,hide,dismiss,listen,pic,renderPics,stats,cost,book,guide,config,mode,closeLan};
boot();
})();
