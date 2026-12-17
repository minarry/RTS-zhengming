// 流派研习 · standalone view, using the live game's combat and art.
// Roster order and the alternatives at 14 supply match tools/playstyles.js.
// Recompute these observations with node tools/sync-squad.js --write.
(() => {
'use strict';
const routes=['forge','shrine'];
const roles={m:'melee',r:'ranged',v:'vanguard',c:'mage',f:'flyer',h:'heavy',s:'sage',
  w:'warden',t:'titan',k:'seeker',a:'avatar',i:'worker'};
const expand=s=>Array.from(s,k=>roles[k]);
const pivotWins=[[28,40],[11,5],[36,48],[34,41],[33,37],[4,19],[32,26],[1,1]];
const plans=[
 // core, reinforcements, final recruit, alternate reinforcement, tactics
 ['mmrrc','ww','t','kmm',
  '盾阵推进','对方近战多，桥头易守难攻',
  '让两名校尉相距不超过 2.4 格，减伤 20%。弩手留在盾后，第三名弩手到场后，三发点星可接力破甲。',
  '陌刀卫背靠弩手开定阵推拒。伤重先救，能撑就等抱盾再放甘霖。国手开回春，带针的持盾战兵普攻封脉。',
  '机关人贴近战同袍推进。白马走侧翼，龙骧开 E 打四成血以上战兵，骑出 3.5 格找普通地面兵接第二次踏雪。',
  '连遭空袭时，保留两盾和弩手。先补风筝斥候与鹰目，再用应龙飞舰还击地面目标。',
  '上将与普通盾兵横向合闸，拦增援。遇敌方合闸停步射击，绕开两端切医官。'],
 ['frrm','kvm','a','wc',
  '空地夹击','正面有塔，侧翼可以绕行',
  '双盾看守矿道，三弩负责对空。遇地面军团先集中点星，再让物理普攻利用破甲。',
  '斥候用破云标记，普通舟流火留火引。云阙侧击，点名标记目标可让横云延长 3 格。',
  '斥候探路，应龙绕塔拆侧翼。国师先给弩手齐射，三秒内靠近用过流火的云楼舟。留地兵抢点。',
  '对空火力密集，改让陌刀卫和机关人顶住正面。国手靠近撤离航线，让带针的普通空军回身复诊。',
  '横云有 1.1 秒可横移，贴近 3 格仍可还击。看到换阵，集火国师或在第 3 秒禁法。'],
 ['mmrrvm','wh','t','kh',
  '截击收尾','对方拉开阵型，治疗者缺少保护',
  '豪彘先射伤，赤尾驳停攻至少 2.5 秒后再扑。将裂喉留给生命低于四成的敌人，注意精神分量会受免疫影响。',
  '普通巴蛇先上毒，再绞住外圈逃兵。蛇君可点名开吞象，让身旁的普通豪彘横移接应。猎狼追残兵获得护体。',
  '让天狗先贴近治疗者禁法，再放猎狼追击。群猎宴需要击杀，追不进就撤回泉边。',
  '敌人挤守入口时，让普通夔牛先踏雷。夔王点名前排开大震开护卫，驳与猎狼追击。入口太挤就转穿心与蛇瘴。',
  '护送伤兵撤离，减速截住追兵。看到分群震心，1.1 秒内移开护卫或集火夔王。'],
 ['vhrrm','kc','a','wvr',
  '缓行毒阵','对方集结过桥，难以分散',
  '驳护住豪彘，敌人贴近 3.5 格再炸棘。兽王点前排开 E，倒刺亮起后让普通战兵普攻同一人，迸棘打后排。',
  '巴蛇或巫狐先挂毒火，蚀骨强化主击。妖风催攻，天狐等敌军贴近，点名重击手开离间。对机械改用穿心。',
  '先穿心再蛇瘴。每个已减速的敌人多受 40% 直接伤害。毒伤持续跳动，不会继续叠水。',
  '敌军分散后，让豪彘和巴蛇继续消耗，补猎狼追血线、天狗切治疗者。切忌所有人挤进同一条路。',
  '分路逼退鸣砂蝎。带刺者离队 2.45 格以上，中了离间须拉开 3.5 格以上或清掉毒火再普攻。'],
 ['hmvrm','ww','t','krv',
  '破盾突进','对方依赖护体，后排容易接近',
  '御剑客先接战，月轮天女在后方弹射。半血按 R 撤离，连续 5 秒没受伤后开始恢复生命。',
  '玄龟接战，镜花灵减速。剑魄用流星斩穿护，普通天女跟进合练。剑仙可等借势之后再破护。',
  '法相和玄龟撑住正面。剑灵把剑寄给身边的普通镜花灵，退到她身后。脱战四秒再次利用护心剑气。',
  '远程消耗频繁时，留玄龟，补织梦蝶续航。镜花灵放慢敌军，再让鲲鹏的雷光落进人群。',
  '贴住剑灵，或把接剑兵逼离剑灵 6.5 格。只有主击地面战兵才会引来追剑。'],
 ['vcrrm','kc','a','wh',
  '连锁回转','对方聚拢，前排能撑过第一轮',
  '双御剑客护月轮。右键点纵队后排，让普攻弹回前排。敌人扎堆就点中间按 Q。月轮精神普攻打不到机械。',
  '天女和雷鹿先放战技。后排受伤再让织梦蝶开安魂曲，获得护体的受伤远程与空军战技冷却减 3 秒，织梦蝶除外。',
  '普通御剑客守点。敌人排成纵队时让月主横移扫两排，挤在点上让鹿君接远雷。天舟点前排开 E，再转线按 Q 让御剑接歌。',
  '对手冲阵就先补玄龟，再让剑魄和法相进场。与补两名剑魄相比，这样能更好地掩护原有后排。',
  '见回月横向散开，见雷圈一秒内撤出或击杀接应兵。机械能挡月轮普攻，仍怕元素战技。'],
 ['mmvvrr','wh','t','kc',
  '贴阵反扑','狭窄桥面交锋，敌人不易后撤',
  '锁魂差拦人，挑灯女压低血线。饿鬼对不足四成血的战兵抢食，队友两秒内补刀也能获益。遇机械，勾魄无效。',
  '先学丧钟，傀儡伶跟前排放牵魂。鬼王等敌军残血再开饕餮，让用过战技的伤兵接魂食。敌人也能踩碎。',
  '帝辇接慢兵进场。傀皇开 E 后撤出骨圈，让普通锁魂差在圈内接应，或留阵保住碎骨。',
  '对手始终保持距离时，留下锁魂差，用摆渡人维持血线。纸鸢探路，夜游神追残。',
  '留骨时撤出 3 格，或赶走接应兵。未消耗碎骨的巨傀仍会在阵亡时引爆。隔墙可断接驾。'],
 ['mrrcv','kf','a','wvv',
  '救援追魂','双方反复交锋，伤兵常能撤走',
  '锁魂差在前方留人，挑灯女保持距离。利用普攻吸取维持阵线，别让后排脱离掩护。',
  '忘川婆给伤兵洗痕。挑灯女先吹灯，河母点名追兵让普通兵接灯再用战技。船主开夜渡解控，借道战兵右键点空地穿阵。',
  '夜游神找低血量的敌人施放拘魄。击杀可刷新战技，再转向下一个伤员。摆渡人留在主队。',
  '前排薄就补黄泉轿引火。帝辇回头接判官，船主留给已经受困的伤兵。',
  '见还时改打英雄或先撤。逼退摆渡人，及早拉走残血单位。'],
].map(([core,reinforce,elite,alternate,summary,matchup,opening,first,mastery,pivot,counter])=>({
 core,reinforce,elite,alternate,summary,matchup,lessons:[opening,first,mastery,pivot],counter
}));
const full='mrvchfswtkai';
function formation(index,stage,mix=false){
 const p=plans[index],q=stage===3?plans[index^1]:p;
 const r=index>>1;
 const retained=stage===3?p.core:'';
 const add=!stage?(index%2?'mmrrr':'mmmrr'):(stage===3&&mix?p.alternate:q.reinforce)+(stage>1?q.elite:'');
 const s=!stage?add:p.core+add;
 const tech={forge:0,shrine:0};
 if(stage)tech[routes[index%2]]=stage===2?2:1;
 if(stage===3)tech[routes[1-index%2]]=1;
 return {units:expand(s),race:r,tech,add:expand(add),retained:expand(retained)};
}
const sum=(r,items)=>items.reduce((a,item)=>{
 const d=typeof item==='string'?DATA.races[r].defs[item]:item;
 d.cost.forEach((v,i)=>a.cost[i]+=v);
 a.pop+=d.pop||0;
 return a;
},{cost:[0,0,0],pop:0});
// Explicit prerequisites for the whole target army. The initial barracks and
// base are present on the game map. House count depends on current population.
function buildPlan(r,form,primary){
 const {defs,paths}=DATA.races[r],steps=[],built=new Set(['base','barracks']);
 let tier=1;
 const upgrade=n=>{
  while(tier<n){
   steps.push({upgrade:tier+1,d:DATA.upgrades[tier-1]});
   tier++;
  }
 };
 const add=k=>{
  if(!k||built.has(k))return;
  for(const req of defs[k].requires)add(req);
  upgrade(defs[k].tier);
  built.add(k);
  steps.push({key:k,d:defs[k]});
 };
 const research=(route,n)=>{
  upgrade(n+1);
  steps.push({route,d:paths[route].levels[n-1],rank:n});
 };
 for(const k of [primary,primary==='forge'?'shrine':'forge']){
  if(form.tech[k]){add(k);research(k,1)}
 }
 for(const type of form.units){
  const d=defs[type];add(d.from);
  for(const req of d.requires)add(req);
  upgrade(d.tier);
 }
 if(form.tech[primary]===2){add('relic');research(primary,2)}
 return steps;
}
// Single exchanges in a private throwaway field use the game's real strike,
// cast, immunity, upgrades, self-buffs, drain and armor calculations.
const foes=[[1,'melee'],[0,'melee'],[0,'heavy'],[0,'tower'],[2,'melee'],[2,'seeker'],[2,'vanguard'],[1,'mage'],[2,'heavy'],[1,'flyer']];
function resolve(r,type,mode,opponent,condition,tech,trial={}){
 const [enemy,k]=foes[opponent];
 const s=new Sim({map:UI.S.builtin[0],races:[r,enemy],fog:false});
 for(const e of s.entities)if(!e.building)s._remove(e);
 s._cleanup();
 Object.assign(s.players[0].tech,tech);
 const a=s._spawn(0,type,{x:22,y:22},true);
 const b=s._spawn(1,k,{x:23,y:22},true);
 const d=Affinity.unit(a),victim=Affinity.unit(b),spell=mode&&d[mode];
 const hero=mode==='advanced';
 if(hero){
  for(let j=1;j<4;j++)s._xp(a,a.nextXp);
  const error=s.command(0,{type:'promote',ids:[a.id]});
  if(error)return error;
 }
 Object.assign(trial,{level:a.level,hp:a.maxHp,attack:a.damage,hero:a.hero});
 const support=spell&&!spell.parts;
 const self=spell?.kind==='guard';
 const friend=support&&!self?s._spawn(0,spell.kind==='mend'?'tower':'ranged',{x:20,y:22},true):null;
 const target=self?a:support?friend:b;
 if(condition==='low')target.hp=Math.round(target.maxHp*.3);
 if(condition==='slow'&&!victim.building)b.slowTime=2;
 if(condition==='mark'&&!victim.building)b.beaconTime=4;
 if(condition==='shield'&&!target.building){target.guardTime=3;target.guard=.35}
 if(support&&condition==='shield')target.hp=Math.round(target.maxHp*.65);
 // An offensive E can still issue an allied order. Keep one wounded ranged
 // fighter nearby so its benefit can be read independently of enemy damage.
 const partner=hero&&(!support||target.building)?s._spawn(0,'ranged',{x:22,y:24},true):friend;
 if(partner){
  if(partner!==friend)partner.hp=Math.round(partner.maxHp*.3);
  partner.cd=6;partner.attackCd=1.5;
 }
 const partnerHP=partner?.hp;
 const hp=target.hp;
 const blocked=!support&&Affinity.immune(mode?spell.parts:d.basic,victim);
 if(blocked)return '精神免疫 · 0 伤害';
 let err;
 if(mode)err=s.command(0,{type:mode,ids:[a.id]});
 else if(!s._canHit(a,b))return b.air&&!d.antiAir?'普攻无法对空':'普攻无效';
 else s._strike(a,b,d);
 if(err){
  if(support)return err;
  return victim.building?'该招式不打建筑':err;
 }
 const result=[];
 if(support&&target.building)result.push('修复 '+(target.hp-hp));
 if(!support){
  result.push('扣血 '+(hp-target.hp));
  if(target.hp<=0)result.push('击杀');
  else{
   if(Affinity.status(target))result.push(Affinity.status(target));
   if(target.weakTime>0)result.push('普攻伤害 −20%');
  }
 }
 if(partner){
  const effects=[];
  if(partner.hp>partnerHP)effects.push('回复 '+(partner.hp-partnerHP));
  if(partner.cd<6)effects.push('战技快 '+(6-partner.cd)+' 秒');
  if(partner.attackCd<1.5)effects.push('普攻快 '+Number((1.5-partner.attackCd).toFixed(2))+' 秒');
  if(partner.furyTime)effects.push('攻速 +'+Math.round(partner.fury*100)+'%');
  if(partner.surgeTime)effects.push('移速 +25%');
  if(partner.guardTime)effects.push('护体 '+Math.round(partner.guard*100)+'%');
  if(effects.length)result.push((partner===target?'':'友军')+effects.join(' · '));
 }
 if(a.guardTime>0&&a.guard!==partner?.guard)result.push('自身护体 '+Math.round(a.guard*100)+'%');
 if(hero)trial.call=s.effects.find(fx=>fx.command)?.label;
 const cd=hero?a.advancedCd:a.cd;
 if(mode&&cd!==spell.cd)result.push(cd?'冷却 '+Number(cd.toFixed(2))+' 秒':'战技已刷新');
 return result.join(' · ')||'已施放';
}
const isRoute=k=>routes.includes(k);
function open(host,{race=0,route='forge',done=[],onExit,onPractice,onRead}={}){
 const {pic,renderPics}=UI;
 const root=document.createElement('section');
 root.className='sqView';
 host.replaceChildren(root);
 const $=q=>root.querySelector(q);
 const btn=(action,text,on=false,extra='')=>'<button type="button" data-sq="'+action+'" class="'+extra+'" aria-pressed="'+on+'">'+text+'</button>';
 const read=new Set(done);
 const readId=(k=key)=>r+'-'+k;
 let r=Number.isInteger(race)&&DATA.races[race]?race:0,key=isRoute(route)?route:'forge';
 let stage=0,mix=false,type='melee',mode='',section='line',target=1,condition='normal',supportCondition='low',probe=false;
 let t0=0,last=-1e4;
 const idx=()=>2*r+routes.indexOf(key);
 const current=()=>formation(idx(),stage,mix);
 const routeName=k=>DATA.races[r].paths[k].name;
 const left=()=>$('.sqLeft');
 const titles=['开局','初阶','专精','转型'];
 const next=()=>key==='forge'?'shrine':'forge';
 const badge=(a,b)=>'<span class="sqMark">'+a+'</span>'+b;
 const coin=({cost,pop})=>'<span class="sqMoney">'+cost.map((n,i)=>'<span title="'+['金矿','灵木',DATA.races[r].resource][i]+'">'+icon(i)+n+'</span>').join('')+(pop?'<span title="人口">'+icon(3)+pop+'</span>':'')+'</span>';
 function remember(){
  if(read.has(readId()))return;
  read.add(readId());onRead?.(r,key);
 }
 function deploy(){
  remember();
  onPractice?.(r,stage===3?next():key);
 }
 function render(){
  const i=idx(),p=plans[i],line=DATA.races[r],path=line.paths[key];
  const art=UI.$('artscape')?.children[i];
  if(art){
   const computed=getComputedStyle(art);
   // Computed background resolves the menu stylesheet's relative URL, even in file:// builds.
   const bg=computed.backgroundImage, start=bg.lastIndexOf('url(');
   root.style.setProperty('--sq-art',start<0?'none':bg.slice(start));
   root.style.setProperty('--sq-focus',computed.getPropertyValue('--focus'));
  }
  root.style.setProperty('--sq-ink',['#f2ce87','#a1e8fa','#ffb275','#cfe99d','#88ecda','#afceff','#f8a4ad','#bbd4ff'][i]);
  const selected=routeName(key);
  root.innerHTML='<div class="sqWrap"><header class="sqHead">'+btn('back','‹　返回',false, 'sqBack')+
    '<h2>流派研习</h2><nav aria-label="种族">'+DATA.races.map((f,j)=>btn('race'+j,crest(j)+f.name,j===r)).join('')+'</nav></header>'+
    '<div class="sqBanner"><div><div class="sqKicker">'+line.title+'　／　'+p.summary+'</div>'+
    '<h2><b>'+selected+'</b><span>'+p.matchup+'</span></h2><p>'+path.desc+'</p></div><div class="sqBranches">'+
    routes.map((k,j)=>btn(k,icon(j?'rally':'swords')+'<b>'+routeName(k)+'</b><span>'+(read.has(readId(k))?'✓ ':'')+plans[2*r+j].summary+'</span>',k===key)).join('')+'</div></div>'+
    '<main class="sqBody"><section class="sqLeft"></section><section class="sqRight"></section></main>'+
    '<footer class="sqFoot"><span>'+icon('rank')+' '+line.trait+'　'+line.rule+'　'+line.bonus+'</span>'+
     btn('read',read.has(readId())?'✓ 已研习'+selected:'记下此阵',read.has(readId()),'sqSave')+
     btn('practice','带队实战　·　'+routeName(stage===3?next():key)+'　→',false,'sqGo')+
    '</footer></div>';
  drawFormation();drawUnit();
  root.scrollTop=0;
 }
 function drawFormation(){
  const f=current(),i=idx(),p=plans[i],line=DATA.races[r],defs=line.defs;
  const rows=section==='all'?expand(full):Array.from(new Set(f.units));
  const stageNav='<div class="sqStages">'+titles.map((title,j)=>btn('phase'+j,badge(['一','二','三','变'][j],title),section==='line'&&stage===j)).join('')+btn('build','建造',section==='build')+btn('all','全族',section==='all')+'</div>';
  let body='';
  if(section==='build'){
   const steps=buildPlan(r,f,key);
   const order=steps.map(({d,key:k,rank,route:school,upgrade},j)=>{
    const half=rank===1&&school!==key;
    const why=upgrade?'选中主城按 U · 占用训练队列':k===key||k===next()?'可招'+defs[defs[k].trains[0]].name:k==='relic'?'族属奇观':rank===1?'主城三级后可招'+defs[defs[school].trains[1]].name:rank?'完成专精':'前置与招募';
    return '<div class="sqRecipe">'+(upgrade?pic(r,'base'):k?pic(r,k):'<span class="sqNum">'+(rank===1?'Ⅰ':'Ⅱ')+'</span>')+
      '<div><div class="sqRow"><strong>'+(j+1)+'　'+d.name+'</strong>'+coin(d)+'</div>'+
      '<div class="sqRow"><small>'+(rank?'在'+defs[school].name+'按 D · '+why:why)+'</small><small>'+(half?'兼修减半 · ':'')+(half?d.time/2:d.time)+' 秒</small></div>'+
      (rank||upgrade?'<p>'+d.desc+'</p>':'')+'</div></div>';
   }).join('');
   body='<div class="sqRow"><strong>'+titles[stage]+'编队 · 建造、升级与研究</strong>'+coin(sum(r,steps.map(s=>s.d)))+'</div>'+
    '<p class="sqCopy">从一级主城和兵营起步，按 F4 指派工人建造。人口不足时按 F1、B 补'+defs.house.name+'。合计不含补人口和招兵，列出基准工时。</p>'+
    (order||'<div class="sqZero">'+pic(r,'barracks')+'<div><strong>'+defs.barracks.name+'已建成</strong><p>按 Q 练'+defs.melee.name+'，按 W 练'+defs.ranged.name+'。组好第一支队伍后，再看初阶。</p></div></div>')+
    '<p class="sqHint">初阶完成后，再排另一支初阶只用一半时间，费用照付。三级主城与奇观齐备后，只能选一条专精。</p>'+
    btn('phase'+stage,'‹　回到'+titles[stage]+'配兵',false,'sqLink');
  }else{
   const pivot=stage===3,arr=f.units,coins=sum(r,arr),name=routeName(key);
   const title=section==='all'?'全族兵种 · 点选查看招式':pivot?name+'转'+routeName(next()):name+' · '+titles[stage]+'编队';
   const items=rows.map(k=>{
    const count=section==='all'?1:arr.filter(u=>u===k).length;
    const added=pivot&&section!=='all'&&f.add.includes(k);
    return btn('pick-'+k,pic(r,k)+'<span>'+defs[k].name+'</span>'+(count>1?'<em>×'+count+'</em>':'')+(added?'<i>补</i>':''),k===type,'sqPortrait');
   }).join('');
   body='<div class="sqRow sqLineHead"><strong>'+title+'</strong>'+(section==='all'?'':coin(coins))+'</div>';
   if(section==='line'&&pivot)body+='<div class="sqPivot">'+[0,1].map(j=>btn('mix'+j,(j?'混编':'直转')+'　'+pivotWins[i][j]+' / 48 胜',!!j===mix)).join('')+'</div>';
   body+='<div class="sqRoster'+(section==='all'?' sqRosterAll':'')+'">'+items+'</div>';
   if(section==='line'){
    if(pivot)body+='<div class="sqRow sqSmall"><span>保留 6 人口，另补 8 人口</span>'+coin(sum(r,f.add))+'</div>';
    else body+='<div class="sqRow sqSmall"><span>仅计编队招募费 · 点选兵种试招</span>'+btn('build','建筑与研究　›',false,'sqLink')+'</div>';
    body+='<p class="sqPlay"><b>'+(pivot?'何时转型':stage===0?'起手':stage===1?'接战':'成型')+'</b>'+p.lessons[stage]+'</p>';
    if(pivot)body+='<p class="sqHint">双方各 14 人口、一名 4 级远程英雄，换边模拟 48 场。转型需双初阶。实战按'+routeName(next())+'提供引导。</p>';
    else body+='<p class="sqAnswer"><b>对手会怎么打</b>'+p.counter+'</p>';
    body+='<div class="sqRow sqNav">'+btn(stage===0?'build':'phase'+(stage-1),stage===0?'查看开局建造':'‹　'+titles[stage-1],false,'sqLink')+
     btn(stage===3?'switch':'phase'+(stage+1),stage===3?'去看'+routeName(next())+'　→':'下一步 · '+titles[stage+1]+'　→',false,'sqLink')+'</div>';
   }else body+='<p class="sqHint">击杀、助战攒经验。4 级按 I 晋升，常驻减伤 30%，普攻攻速提高 10%，按 E 施放绝技与号令。每级主城给 1 个名额，每兵种限一次。阵亡 30 秒后可用其他兵种补位。逐鹿中按 L 选天赋。</p>';
  }
  left().innerHTML=stageNav+'<div class="sqInner">'+body+'</div>';renderPics(left());
 }
 function drawUnit(){
  const defs=DATA.races[r].defs,d=defs[type],s=mode&&d[mode];
  const card=$('.sqRight');
  const tier=d.tier||defs[d.from].tier;
  const chain=[defs[d.from].name,...(tier?[DATA.upgrades[tier-2].name]:[]),...(d.requires.length?['需要'+d.requires.map(k=>defs[k].name).join('、')]:[]),...(d.tech?['研究'+DATA.races[r].paths[d.tech[0]].levels[0].name]:[])];
  const hero=mode==='advanced';
  let desc=s?s.desc:d.trait;
  let order='';
  if(hero){
   const path=DATA.races[r].paths[s.branch],cmd=path.call;
   const rank=section==='all'?0:current().tech[s.branch];
   desc=s.baseDesc+(s.parts?'（'+Affinity.describe(s.parts)+'）':'')+' <b>「'+s.signature.name+'」</b>'+s.signature.desc;
   if(s.tactic)desc+=' <b>「'+s.tactic.name+'」</b>'+s.tactic.desc+' 阵亡撤阵。';
   const {radius,cap}=DATA.orderRange(s,rank),range=s.centerLabel+' '+radius+' 格内最多 '+cap+' 人';
   order='<details class="sqOrder"><summary>'+cmd.name+'号令 · '+path.name+['基础','初阶','专精'][rank]+' · '+range+'</summary>'+
     '<p>'+s.callDesc+'</p>'+(s.lamp?'<p>'+s.lamp.advice+'。<br>应对　'+s.lamp.counter+'。</p>':'')+(s.flood?'<p>'+s.timing+'<br>'+s.flood.advice+'。<br>应对　'+s.flood.counter+'。</p>':'')+(s.rivet?'<p>'+s.timing+'<br>'+s.rivet.advice+'。<br>应对　'+s.rivet.counter+'。</p>':'')+(s.watchfire?'<p>'+s.timing+'<br>'+s.watchfire.advice+'。<br>应对　'+s.watchfire.counter+'。</p>':'')+(s.zenith?'<p>'+s.zenith.advice+'。<br>应对　'+s.zenith.counter+'。</p>':'')+(s.recoil?'<p>'+s.recoil.advice+'。<br>应对　'+s.recoil.counter+'。</p>':'')+(s.wingcut?'<p>'+s.wingcut.advice+'。<br>应对　'+s.wingcut.counter+'。</p>':'')+(s.paper?'<p>'+s.paper.advice+'。<br>应对　'+s.paper.counter+'。</p>':'')+(s.lotus?'<p>'+s.lotus.advice+'。<br>应对　'+s.lotus.counter+'。</p>':'')+(s.lava?'<p>'+s.lava.advice+'。<br>应对　'+s.lava.counter+'。</p>':'')+(s.ram?'<p>'+s.ram.advice+'。<br>应对　'+s.ram.counter+'。</p>':'')+(s.edict?'<p>'+s.edict.advice+'。<br>应对　'+s.edict.counter+'。</p>':'')+(s.blade?'<p>'+s.blade.advice+'。<br>应对　'+s.blade.counter+'。</p>':'')+(s.eclipse?'<p>'+s.eclipse.advice+'。<br>应对　'+s.eclipse.counter+'。</p>':'')+(s.sidereal?'<p>'+s.sidereal.advice+'。<br>应对　'+s.sidereal.counter+'。</p>':'')+(s.finale?'<p>'+s.finale.advice+'。<br>应对　'+s.finale.counter+'。</p>':'')+(s.bulwark?'<p>'+s.bulwark.advice+'。<br>应对　'+s.bulwark.counter+'。</p>':'')+(s.swoop?'<p>'+s.swoop.advice+'。<br>应对　'+s.swoop.counter+'。</p>':'')+(s.breach?'<p>'+s.breach.advice+'。<br>应对　'+s.breach.counter+'。</p>':'')+(s.pursuit?'<p>'+s.pursuit.advice+'。<br>应对　'+s.pursuit.counter+'。</p>':'')+(s.wake?'<p>'+s.wake.advice+'。<br>应对　'+s.wake.counter+'。</p>':'')+(s.thunder?'<p>'+s.thunder.advice+'。<br>应对　'+s.thunder.counter+'。</p>':'')+(s.skyway?'<p>'+s.skyway.advice+'。<br>应对　'+s.skyway.counter+'。</p>':'')+(s.convoy?'<p>'+s.convoy.advice+'。<br>应对　'+s.convoy.counter+'。</p>':'')+(s.tactic?'<p>布阵时机　'+s.tactic.advice+'。<br>应对　'+s.tactic.counter+'。</p>':'')+
     '<p>按 I 选人晋升，每兵种限一次。主城每级提供一个名额。阵亡 30 秒后可由其他兵种补位。晋升后常驻减伤 30%，攻速提高 10%，逐鹿中按 L 选天赋。</p></details>';
  }
  card.innerHTML='<div class="sqDetail"><div class="sqMovie"><canvas width="800" height="428" aria-label="'+d.name+'技能演示"></canvas></div><div class="sqDetails">'+
    '<div class="sqRow"><h3>'+d.name+'</h3>'+coin(d)+'</div>'+
    '<p>'+Affinity.label(d)+' · '+(d.air?'空中':'地面')+' · '+(d.antiAir?'普攻可对空':'普攻对地')+'</p>'+
    '<p class="sqStats"></p><p class="sqOrigin">'+chain.concat(d.time+' 秒').map(item=>'<span>'+item+'</span>').join('')+'</p></div></div>'+
    '<div class="sqMoves">'+['普攻','Q　战技','E　英雄技'].map((name,i)=>btn('move'+i,name,mode===['','skill','advanced'][i])).join('')+'</div>'+
    '<div class="sqReadout"><div class="sqSpec"><div class="sqRow"><strong>'+(hero?d.heroTitle+' · ':'')+(s?s.name:d.style)+'</strong><small>'+(s?(hero?'4 级按 I 晋升 · ':'')+'冷却 '+s.cd+' 秒':'攻击间隔 '+d.period+' 秒')+'</small></div>'+
    '<p>'+desc+'</p>'+order+'</div>'+
    '<div class="sqProbe"><div class="sqRow"><strong>单次试算</strong>'+btn('probe',probe?'收起试算　↑':'换个目标　↓',probe,'sqLink')+'</div><div class="sqRoll"></div></div>'+
    '<p class="sqDefense"><b>自身抗性</b>'+Affinity.hint(d)+'</p></div>';
  roll();
  t0=performance.now()-(mode?760:0);
  Codex.draw(card.querySelector('canvas').getContext('2d'),r,type,mode ? .76 : 0,mode);
 }
 function roll(){
  const form=current();
  const defs=DATA.races[r].defs,d=defs[type],sp=mode&&d[mode];
  const aid=sp&&!sp.parts,self=sp?.kind==='guard';
  const victim=self?d:aid?defs[sp.kind==='mend'?'tower':'ranged']:Affinity.unit({race:foes[target][0],type:foes[target][1]});
  const status=aid?supportCondition:condition,tech=section==='all'?{forge:0,shrine:0}:form.tech;
  const input=aid?[['low','三成生命'],['normal','满血'],...(victim.building?[]:[['shield','有盾伤兵']])]:
    [['normal','满血'],['low','三成生命'],...(!victim.building?[['slow','已减速'],['shield','护体 35%'],...(r===0&&d.air?[['mark','破云标记']]:[])]:[])];
  const cond=input.some(a=>a[0]===status)?status:'normal';
  const trial={},desc=resolve(r,type,mode,target,cond,tech,trial);
  $('.sqStats').innerHTML=(trial.hero?'<span>4 级</span>':'')+'<span>生命 '+trial.hp+'</span><span>攻击 '+trial.attack+'</span><span>射程 '+d.range+'</span>';
  const select=(kind,label,arr,v)=>'<select data-try="'+kind+'" aria-label="'+label+'">'+arr.map(([k,n])=>'<option value="'+k+'" '+(k===v?'selected':'')+'>'+n+'</option>').join('')+'</select>';
  const samples=foes.map(([j,k],i)=>[i,DATA.races[j].defs[k].name+' · '+Affinity.defense(DATA.races[j].defs[k])]);
  const output=$('.sqRoll');
  output.innerHTML=(probe?'<div class="sqInputs">'+(aid?'<span>己方'+victim.name+'</span>':select('target','受击目标',samples,target))+select('state','目标状态',input,cond)+'</div>':'')+
    '<p>'+(probe?'':(aid?'己方':'')+victim.name+' · '+input.find(a=>a[0]===cond)[1]+'　')+'<em>'+desc+'</em></p>'+
    (probe?'<small>'+(aid?'':'目标为 1 级，'+Affinity.hint(victim)+'。')+
      (!self&&(aid&&!victim.building||trial.hero)?(aid&&!victim.building?'':'另有三成生命友军。')+'友军战技余 6 秒，普攻余 1.5 秒。':'')+
      (section==='all'?'无研究':titles[stage]+'科技')+'，'+(trial.hero?'4 级英雄':'1 级单位')+'，仅算首次直接效果。</small>':'');
 }
 function pickStage(j){
  stage=j;section='line';
  mix=pivotWins[idx()][1]>pivotWins[idx()][0];
  const elite=DATA.races[r].defs[j===3?next():key].trains;
  type=j===0?'melee':j===2?elite[1]:elite[0];
  mode=j===0?'':'skill';condition='normal';supportCondition='low';
  render();
 }
 root.addEventListener('toggle',e=>{
  if(e.target.open&&e.target.matches('.sqOrder'))e.target.scrollIntoView({block:'nearest'});
 },true);
 root.addEventListener('change',e=>{
  const method=e.target.dataset.try;
  if(method==='target'){target=Number(e.target.value);condition='normal'}
  if(method==='state'){
   if(mode&&!DATA.races[r].defs[type][mode].parts)supportCondition=e.target.value;
   else condition=e.target.value;
  }
  if(method){roll();$('.sqProbe').scrollIntoView({block:'nearest'})}
 });
 root.addEventListener('click',e=>{
  const b=e.target.closest('[data-sq]');if(!b)return;
  const k=b.dataset.sq;
  if(k==='back')return onExit?.();
  if(k==='practice')return deploy();
  if(k==='read'){
   remember();b.setAttribute('aria-pressed','true');b.textContent='✓ 已研习'+routeName(key);
   $('.sqBranches [aria-pressed=true] span').textContent='✓ '+plans[idx()].summary;
   return;
  }
  if(k==='switch'){key=next();pickStage(1);return}
  if(k.startsWith('race')){r=+k.at(-1);pickStage(0);return}
  if(isRoute(k)){key=k;pickStage(0);return}
  if(k.startsWith('phase')){pickStage(+k.at(-1));return}
  if(k==='build'||k==='all'){
   if(k===section){pickStage(stage);return}
   section=k;drawFormation();drawUnit();
   if(left().getBoundingClientRect().top<0)left().scrollIntoView({block:'start'});
   return;
  }
  if(k.startsWith('mix')){
   mix=!!+k.at(-1);
   if(!current().units.includes(type))type=DATA.races[r].defs[next()].trains[0];
   drawFormation();drawUnit();return;
  }
  if(k.startsWith('pick-')){
   type=k.slice(5);mode='';
   for(const el of root.querySelectorAll('.sqPortrait'))el.setAttribute('aria-pressed',''+(el===b));
   drawUnit();
   if($('.sqRight').offsetTop>left().offsetTop)$('.sqRight').scrollIntoView({block:'start'});
   return;
  }
  if(k.startsWith('move')){mode=['','skill','advanced'][+k.at(-1)];drawUnit();return}
  if(k==='probe'){
   probe=!probe;b.setAttribute('aria-pressed',String(probe));
   b.textContent=probe?'收起试算　↑':'换个目标　↓';roll();
   if(probe)$('.sqProbe').scrollIntoView({block:'nearest'});
  }
 });
 function play(t){
  if(!root.isConnected||host.hidden)return;
  if(t-last>33){
   const canvas=$('.sqMovie canvas');
   if(canvas)Codex.draw(canvas.getContext('2d'),r,type,Math.max(0,(t-t0)/1000),mode);
   last=t;
  }
  requestAnimationFrame(play);
 }
 render();requestAnimationFrame(play);
}
globalThis.Squad={open,formation,resolve,pivotWins};
})();
