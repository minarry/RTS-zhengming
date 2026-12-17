// Fixed-turn combat laboratory. Every exercise uses its own disposable Sim.
// No order, resource, experience or UI selection is shared with a live game.
(() => {
'use strict';
const A=Affinity;
const talents=['ward','blade','banner'];
const elemental=[
  ['金',0,'seeker',2,'melee'],['木',2,'mage',2,'seeker'],['水',2,'vanguard',2,'flyer'],
  ['火',3,'ranged',1,'mage'],['土',0,'sage',2,'titan']
];
const lessons=[
  {id:'armor',race:-1,title:'巧破城机',topic:'普攻 · 三类伤害',art:'iron',
    goal:'找出能利用机械弱点的普攻。',key:'A',act:'试打一次',options:['丹青医官','神机连弩手','司天令'],
    note:'轻甲抵挡物理，重甲抵挡元素。机械的弱点不同，试着更换我方兵种，比较伤害类型。'},
  {id:'mixed',race:-1,title:'穿心有三伤',topic:'战技 · 混合伤害',art:'marsh',
    goal:'用穿心给免疫精神的目标施加减速。',key:'Q',act:'穿心',options:['破城机','玄盾校尉'],
    note:'同一招可以有多种伤害。每项按目标抗性单独修正，合并后才取整。按 K 可以在实战中试算。'},
  {id:'marks',race:-1,title:'五行接力',topic:'元素 · 连击',art:'stars',
    goal:'用同种元素连中三次，触发一次异常。',key:'A',act:'普攻',options:['同属性灵体','重甲战兵'],
    note:'相邻两击要小于 4 秒，队友也能接力。灵体对自身元素减伤 30%，且不叠该元素。换种元素还能看到其他异常。'},
  {id:'mind',race:-1,title:'夺其心神',topic:'精神 · 打断',art:'sword',
    goal:'让月轮天女以三次普攻打出失神。',key:'A',act:'普攻',options:['御剑客','破城机'],
    note:'月轮天女的普攻是精神，分光却是水元素。选对目标后，连续三次精神命中可以拖慢对方下一击。'},
  {id:'counter',race:-1,title:'以守为攻',topic:'驻守 · 反击',art:'iron',
    goal:'驻守接敌，看到「可反击」后发起反攻。',key:'H',act:'原地驻守',options:[],
    note:'H 驻守满 2 秒，且驻守期间最近 4 秒内受过伤，按 A 攻击前进或指定攻击目标才能反击。移动会丢掉机会。'},
  {id:'hero',race:-1,title:'一弩成名',topic:'逐鹿 · 晋升与号令',art:'sky',
    goal:'让英雄技打出最高伤害，并号令 4.5 格外的校尉。',key:'I',act:'英雄晋升',options:['金身','破军','统御'],
    note:'击杀、助战积累经验。弩手已到 4 级，按 I 打开晋升名单。选主城按 U 升级，每级开放一席。本课已有三级主城。'},
  {id:'beacon',race:0,title:'引航齐射',topic:'天巡 · 空中接力',art:'sky',
    goal:'让应龙飞舰的落火得到引航加成。',key:'Q',act:'释放战技',options:['落火先手','破云先手'],
    note:'风筝斥候的破云标记敌方部队 4 秒。标记期间，其他空军的普攻主击和伤害战技可乘势追击。'},
  {id:'venom',race:1,title:'沙里藏毒',topic:'蛮荒 · 减速追击',art:'marsh',
    goal:'让九首相柳命中已减速的敌军。',key:'Q',act:'释放战技',options:['穿心先手','蛇瘴先手'],
    note:'鸣砂蝎的穿心减速 3 秒。蛇瘴对已减速部队额外造成 40% 直接伤害。注意出手顺序。'},
  {id:'cross',race:2,title:'借盾出剑',topic:'剑宗 · 切入',art:'sword',
    goal:'让剑魄一击穿盾，给自己套上护体。',key:'Q',act:'流星斩',options:['点选左侧','点选右侧'],
    note:'流星斩无视护体。两名敌人中只有一人已经抱盾。先点选目标再按 Q，观察剑魄能否立即再普攻。'},
  {id:'ferry',race:3,title:'忘川救急',topic:'灯渡 · 救援',art:'ferry',
    goal:'让濒危的锁魂差吃到渡魂的额外治疗。',key:'Q',act:'渡魂',options:['只救近处','走近两人'],
    note:'渡魂治疗 4.55 格内友军，施法前不足四成生命的目标额外恢复 18 点。移动摆渡人，让青圈罩住重伤者。'}
];
const def=e=>A.unit(e);
const names=e=>def(e).name;
const byId=id=>lessons.find(l=>l.id===id);
const issue=(d,e,type,extra={})=>d.sim.command(e.team,{type,ids:[e.id],...extra});
function create(id,choice=0,element=0){
  const l=byId(id),mode=elemental[element];
  if(!l||!mode||!Number.isInteger(choice)||choice<0||choice>=Math.max(1,l.options.length))throw Error('无效演练');
  const setup={
    armor:[0,0,['mage','ranged','sage'][choice],'heavy'],
    mixed:[1,0,'seeker',choice?'melee':'heavy'],
    marks:[mode[1],choice?1:mode[3],mode[2],choice?'heavy':mode[4]],
    mind:[2,choice?0:2,'ranged',choice?'heavy':'melee'],
    counter:[0,1,'melee','ranged'],
    hero:[0,1,'ranged','heavy'],
    beacon:[0,1,'seeker','heavy'],venom:[1,0,'seeker','melee'],
    cross:[2,0,'warden','melee'],ferry:[3,0,'seeker',null]
  }[id];
  const [a,b,p,q]=setup;
  const map={w:46,h:46,name:'演武场',tiles:Array(46*46).fill(0),nodes:[],spawns:[{x:8,y:36},{x:37,y:9}]};
  const sim=new Sim({map,races:[a,b],fog:false,conquest:id==='hero'});
  for(const e of sim.entities)if(e.type!=='base')sim._remove(e);
  sim._cleanup();
  const d={sim,l,choice,element,units:[],turn:0,feed:[],finished:false,won:false,fx:[]};
  // Screen layout is diagrammatic. Ranges and status rules use world positions.
  function add(team,kind,x,y,X,Y,scale=1.95){
    const e=sim._spawn(team,kind,{x:20+x,y:20+y},true);
    d.units.push({e,X,Y,scale});return e;
  }
  const combo=id==='venom'||id==='beacon';
  const hero=id==='hero',ferry=id==='ferry',cross=id==='cross';
  d.u=add(0,p,0,0,combo?110:ferry?(choice?298:144):hero?218:180,combo?186:hero?259:234,combo?1.25:1.98);
  const distance=cross?2:Math.min(4,def(d.u).range);
  if(q)d.v=add(1,q,id==='counter'?3.5:distance,cross?-1.6:0,
    hero?416:cross?410:540,hero?267:cross?250:234,hero?1.37:1.95);
  if(combo){
    d.second=add(0,'avatar',.4,1.8,300,262,1.49);
    d.order=[d.u,d.second];
    if((id==='beacon'&&!choice)||(id==='venom'&&choice))d.order.reverse();
    d.actor=d.order[0];
  }else if(cross){
    d.second=add(1,'melee',2,1.6,608,204);
    issue(d,d.second,'skill');
    d.u.attackCd=.8;
    d.target=choice?d.second:d.v;
    issue(d,d.u,'attack',{target:d.target.id});
  }else if(ferry){
    d.v=add(0,'melee',choice?1.2:2.8,-1.2,444,148,1.55);
    d.second=add(0,'melee',choice?3.65:5.25,.65,563,261,1.68);
    d.v.hp=Math.floor(d.v.maxHp*.6);
    d.second.hp=Math.floor(d.second.maxHp*.29);
  }else if(hero){
    d.extras=[add(1,'heavy',4,1.65,625,267,1.25),add(1,'heavy',4,-1.65,522,113,1.19)];
    d.ally=add(0,'melee',0,-4.5,88,123,1.15);
    // The three rank presets represent saves at a tier-three capital. Both
    // allies are recovering from a slowed attack, so the call is measurable.
    sim.players[0].tier=3;
    for(const e of [d.u,d.ally]){e.attackCd=1.4;e.hexTime=2}
    while(d.u.level<4&&d.u.nextXp)sim._xp(d.u,d.u.nextXp);
    d.branch=def(d.u).advanced.branch;
    d.path=DATA.races[d.u.race].paths[d.branch];
    d.phase='promote';
    issue(d,d.u,'attack',{target:d.v.id});
  }
  d.actor??=d.u; d.target??=d.v;
  sim.effects=[];
  return d;
}
// Advance only clocks between manual strikes. Real-time AI and pathfinding
// would make comparing two placements or two skill orders ambiguous.
function clocks(d,ticks){
  for(let k=0;k<ticks;k++){
    const s=d.sim;
    s.tick++;s.time=s.tick/20;
    for(const {e} of d.units)if(e.hp>0)s._status(e);
  }
}
function perform(d,key){
  if(d.finished)return false;
  const {l,sim,u,v,second,choice}=d,id=l.id;
  if(id==='hero'){
    const actions={promote:['I'],confirm:['appoint','holdSeat'],study:['L'],choose:['talent0','talent1','talent2'],call:['rank0','rank1','rank2','E']};
    if(!actions[d.phase].includes(key))return false;
    if(key.startsWith('rank')){
      sim.players[0].tech[d.branch]=Number(key.slice(-1));
      return true;
    }
  }else if(id==='counter' ? !['H','A','M'].includes(key) : key!==l.key)return false;
  if(id==='counter'&&d.turn>0&&key==='H')return false;
  const actor=d.actor,target=d.target;
  const before=d.units.map(p=>p.e.hp);
  sim.effects=[];
  const note=(text,why)=>{d.feed.push(text);d.why=why};
  const finish=(pass,score,text,why)=>{d.finished=true;d.won=pass;d.score=score;note(text,why)};
  const hit=()=>{
    const error=issue(d,actor,'attack',{target:target.id});
    if(!error)sim._strike(actor,target,def(actor));
    return error;
  };
  if(id==='counter'){
    if(key==='H'){
      issue(d,u,'hold');
      issue(d,v,'hold');
      // Enemy shoots while the player holds. Pause on the exact first ready tick.
      for(let i=0;i<40;i++)sim.step();
      note('驻守 2 秒　受到 '+(before[0]-u.hp)+' 点伤害',sim.canCounter(u)?
        '可反击！按 A 进攻或试试 M 移动。实战中按键后再点目的地，本次练习代为指定。':'尚未受击，重试一次。');
    }else{
      issue(d,u,key==='A'?'attackMove':'move',{x:v.x,y:v.y});
      const win=u.surgeTime>0;
      finish(win,win?'反击 3 秒':'未触发',win?'反击生效　移速与攻速 +25%':'未获得反击加成',
        win?'下次普攻最多提前 0.6 秒，攻速和移速提升持续 3 秒。每名战兵冷却 18 秒。':
        d.turn===0?'先按 H 原地驻守，等到受击且驻守满两秒，再发起进攻。':'移动会解除驻守。重试时，看到「可反击」就按 A 攻击前进。');
    }
  }else if(id==='marks'||id==='mind'){
    const mind=id==='mind',el=elemental[d.element][0];
    if(d.turn)clocks(d,Math.ceil(u.attackCd*20-1e-6));
    const missed=hit(),amount=before[1]-v.hp;
    const count=mind?v.mindHits:v.elementMarks?.[el]?.hits||0;
    const triggered=mind?v.mindLock>0:A.active(v.elementMarks?.[el],el);
    const desc=mind?'精神':el;
    const output='第 '+(d.turn+1)+' 击　−'+amount+' 生命';
    if(triggered){
      finish(true,mind?'失神':A.marks[el].name,output+'　'+(mind?'失神':A.marks[el].name),
        (mind?'下一次普攻推迟 0.6 秒，移速降低 30% 持续 2 秒。':A.offense(def(u)))+'触发后 3 秒内同类不再叠层。');
    }else if(missed||!count||d.turn>=2){
      finish(false,'免疫叠层',output+'　无叠层',mind?'机械免疫精神，建筑也一样。换成金灵体再试，它更怕精神伤害。':
        '目标自带'+el+'元素，受到同元素伤害降低 30%，也不会叠层。换一个非同属性的目标。');
    }else{
      note(output+'　'+desc+' '+count+'/'+A.stack.threshold,'连续再击 '+(A.stack.threshold-count)+' 次。演练会自动跳过普攻间隔，实战中相邻命中若相隔 4 秒，层数就会清空。');
    }
  }else if(id==='armor'){
    hit();
    const net=before[1]-v.hp,basic=def(u).basic;
    const mod=A.primary(def(u),def(v));
    finish(mod>0,net+' 点',net?def(u).attackType+'普攻　实际伤害 '+net:'精神免疫　伤害 0',
      '攻击力 '+u.damage+'，对机械'+(mod===-100?'无效。':'修正 '+A.signed(mod)+'。')+
      (basic.elemental?'机械对元素有 15% 易伤。建筑恰好相反，它会减免 15% 元素伤害。':'更换兵种，找出机械唯一的易伤类型。不同兵种的基础攻击力也不同。'));
  }else if(id==='mixed'){
    issue(d,u,'skill');
    const net=before[1]-v.hp,machine=def(v).immune;
    finish(machine&&v.slowTime>0,net+' 点',net+' 点伤害　减速 '+v.slowTime+' 秒',
      machine?'机械免疫精神，仍受到物理和土元素伤害。穿心成功命中，减速依然有效。':
      '重甲减免 15% 元素伤害，另外两类全额生效。试试对机械使用这招。');
  }else if(id==='hero'){
    const {ally,path}=d,call=path.call;
    d.feed=[];
    if(key==='I'){
      d.phase='confirm';
      note('候选　'+names(u)+' · '+u.level+' 级','每种兵每局限晋升一次。阵亡 30 秒后可由其他兵种补位。确认晋升后常驻减伤 30%，普攻攻速提高 10%，并获得英雄技和所属流派的号令。');
    }else if(key==='holdSeat'){
      d.phase='promote';
      note('已保留名额','名额仍在。若要晋升这名弩手，再按 I 打开名单。');
    }else if(key==='appoint'){
      if(issue(d,u,'promote'))return false;
      d.phase='study';
      note('晋升成功　解锁「'+def(u).advanced.name+'」','现在就能用英雄技。逐鹿中还可按 L 选择一次天赋，持续至本局结束。先练选天赋，再用 E 号令友军。');
    }else if(key==='L'){
      d.phase='choose';
      note('选一项天赋，本局不能改选。','哪种天赋能让一次英雄技造成更高伤害？统御能加快普攻，英雄技不受攻速加成。');
    }else if(key.startsWith('talent')){
      d.choice=Number(key.slice(-1));
      if(issue(d,u,'talent',{what:talents[d.choice]}))return false;
      d.phase='call';
      note('已学「'+Conquest.talents[u.talent].name+'」　试配'+path.name+'研究',
        '施放 E 触发「'+call.name+'」，解除降攻速，下次普攻最多提前 0.7 秒。初阶提高到 1.2 秒，专精从 4 格 6 人扩至 5 格 8 人，含英雄。');
    }else{
      const own=u.attackCd,friend=ally.attackCd;
      if(issue(d,u,'advanced'))return false;
      d.phase='result';
      const delta=d.units.reduce((n,p,i)=>n+before[i]-p.e.hp,0);
      d.advance=[+(own-u.attackCd).toFixed(1),+(friend-ally.attackCd).toFixed(1)];
      const reached=d.advance[1]>0&&!ally.hexTime,burst=u.talent==='blade';
      note('一击三敌　合计 '+delta+' 点伤害');
      finish(burst&&reached,delta+' 点',call.name+'　弩手提前 '+d.advance[0]+' 秒　'+(reached?'校尉提前 '+d.advance[1]+' 秒':'校尉在圈外'),
        (!burst?'试试破军，英雄技与弹射都能增伤。':'破军让主击和弹射都增伤 25%。')+
        (reached?'专精后，校尉也解除了降攻速。':'专精「'+path.levels[1].name+'」把号令扩大到 5 格，就能带上校尉。'));
    }
  }else if(id==='beacon'||id==='venom'){
    const beacon=id==='beacon';
    const linked=actor===second&&(beacon?v.beaconTime:v.slowTime)>0;
    issue(d,actor,'skill');
    if(actor===second)d.impact=before[1]-v.hp;
    const text=def(actor).skill.name+'　−'+(before[1]-v.hp)+' 生命';
    if(!d.turn){
      d.actor=d.order[1];
      note(text,actor===u?(beacon?'破云标记已挂上。趁标记还在，用飞舰的落火追击。':'目标已减速。趁现在用相柳的蛇瘴接上。'):
        '主力战技已经用掉。再按一次 Q，看看另一招还能带来什么。');
    }else{
      finish(linked,d.impact+' 点',text+'　'+(linked?'连携成功':'未形成连携'),linked?
        (beacon?'破云命中后，空军普攻主击和伤害战技增伤 35%，有效期 4 秒。':'穿心减速后，蛇瘴直接伤害提高 40%。后续毒伤独立结算。'):
        '先用'+def(u).skill.name+'制造机会，再用'+def(second).skill.name+'。两次出手的顺序会改变第二人的伤害。');
    }
  }else if(id==='cross'){
    issue(d,u,'skill');
    const success=u.guardTime>0&&!u.attackCd;
    finish(success,success?'护体 + 追击':'未借力','流星斩　−'+(before[choice?2:1]-target.hp)+' 生命',
      success?'伤害穿透护体。命中已有护体或减速的部队，还让剑魄获得 35% 护体 3 秒，并立即可以普攻。':
      '这名校尉未开启护体。改点另一名带青盾的校尉，试试还能不能抢出下一击。');
  }else if(id==='ferry'){
    issue(d,u,'skill');
    const heal=second.hp-before[2],normal=v.hp-before[1];
    finish(heal>normal,heal+' 生命','重伤者 +'+heal+'　轻伤者 +'+normal,
      heal?'两人都在 4.55 格内。渡魂对生命低于四成的友军额外恢复 18 点，重伤者回复更多。':
      '最需要救援的锁魂差还在 4.55 格外，向他靠近再试。');
  }
  d.turn++;
  d.last=actor;
  d.units.forEach(({e},i)=>{d.units[i].delta=e.hp-before[i]});
  d.fx=sim.effects.slice();
  return true;
}

// Use the game's current art, poses and particles. Positioning is separated
// from simulation coordinates so allies, life bars and text stay legible.
function paint(c,d,clock,elapsed){
  const gold='#ffe29a',mint='#8bf0d5',red='#ffac95';
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,720,340);
  // Keep labels legible when the board is reduced to fit a small window.
  const typeScale=Math.min(1.2,Math.max(1,480/c.canvas.clientWidth));
  function oval(x,y,rx,ry,fill,stroke,width=1){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  function line(x,y,X,Y,col,width=1){
    c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function text(str,x,y,size,col){
    c.font='600 '+Math.round(size*typeScale)+'px "Microsoft YaHei UI","PingFang SC",sans-serif';c.textAlign='center';
    c.fillStyle=col;c.strokeStyle='#031115ea';c.lineJoin='round';c.lineWidth=5;c.strokeText(str,x,y);c.fillText(str,x,y);
  }
  const id=d.l.id,from=d.units.find(v=>v.e===d.u);
  for(let i=-9;i<=9;i++){
    const x=i*110+330;
    line(x,86,x+511,340,'#cfead612');line(x,86,x-511,340,'#cfead612');
  }
  for(let i=0;i<22;i++){
    const x=(i*397+Math.sin(clock*.66+i)*24)%720,y=(375+((i*167)%375)-(clock*12)%375)%375;
    oval(x,y,1.4,1.4,'#ffebbb73');
  }
  if(id==='hero'&&(d.phase==='call'||d.finished)){
    const large=d.sim.players[0].tech[d.branch]===2;
    oval(from.X,from.Y,large?234:188,large?189:151,'#54f1dd15','#88ffdc99',2);
    text(d.path.call.name+' · '+(large?5:4)+' 格',332,48,18,mint);
  }
  if(id==='ferry'){
    oval(from.X,from.Y,303,128,'#54f1dd15','#88ffdc99',2);
    text('渡魂范围',from.X,78,18,mint);
  }
  const act=d.finished?d.last:d.actor;
  const units=d.units.slice().sort((a,b)=>a.Y-b.Y);
  for(const p of units){
    const {X,Y,e}=p,sel=e===act,mark=e===d.target&&id==='cross';
    const col=sel?gold:e.team?red:mint;
    oval(X,Y,63,17,'#0514188a',col,sel||mark?2:1);
    if(sel||mark)oval(X,Y,70+2*Math.sin(clock*3),22,null,col+'b4',1.5);
    const [w,h]=Art.extent(e.type,e.air,e.hero);
    const z=Math.min(p.scale,100/w,(Y-27)/(h+(e.hero?18:0)));
    p.z=z;
    const striking=d.last===e&&elapsed<.44;
    const casting=e.hero&&d.last===e&&elapsed<.94&&d.fx.some(f=>f.type==='advanced'&&f.source===e.id);
    const pulse=p.delta<0&&elapsed<.57?Math.sin(elapsed/.57*Math.PI):0;
    c.save();c.translate(X+pulse*(e.team?8:-8),Y);c.scale(z,z);
    Art.draw(c,{...e,lastUltimate:casting?clock-elapsed:-10,lastStrike:striking?clock-elapsed:-10,lastHurt:pulse?clock-elapsed:-10},clock,sel);
    c.restore();
  }
  if(elapsed<1.1&&d.last){
    for(const f of d.fx){
      if(f.type==='signature'){
        const t=d.units.find(v=>v.e.id===f.target);
        if(t){
          c.save();c.translate(t.X,t.Y-(t.e.air?56:21)*t.z);c.scale(t.z,t.z);
          CombatFX.seal(c,f.action,elapsed/f.duration);c.restore();
        }
        continue;
      }
      if(!['strike','skill','advanced','shot'].includes(f.type))continue;
      const p=d.units.find(v=>v.e.id===f.source),q=d.units.find(v=>v.e.id===f.target);
      if(!p||!q)continue;
      const spell=f.type==='skill'||f.type==='advanced',aim=spell&&f.source!==f.target;
      const age=elapsed-(aim ? .22 : 0),duration=spell ? .88 : .47;
      if(age<0||age>duration)continue;
      const z=Math.min(1.66,p.z),base=aim?q:p;
      c.save();c.translate(base.X,base.Y);c.scale(z,z);
      CombatFX.draw(c,{...f,duration,age},(q.X-base.X)/z,(q.Y-base.Y)/z);
      c.restore();
    }
  }
  for(const {X,Y,e,delta,z} of units){
    const col=e.team?red:mint;
    c.fillStyle='#021217';c.fillRect(X-56,Y+10,112,9);
    c.fillStyle=col;c.fillRect(X-54,Y+12,108*e.hp/e.maxHp,5);
    text(names(e),X,Y+40,18,e===act?gold:col);
    text(e.hp+' / '+e.maxHp,X,Y+63,16,'#eff9ed');
    if(delta&&elapsed<1.8){
      const y=Math.max(32,Y-85-25*Math.min(1,elapsed*2));
      const shift=id==='hero'?(e===d.v?-77:66):e.team?(X>575?76:116):82;
      text((delta>0?'+':'')+delta,X+shift,y,23,delta>0?mint:'#ffba91');
    }
    const mark=id==='hero'&&e===d.ally?(d.advance?.[1]?'提前 '+d.advance[1]+' 秒':'4.5 格'):
      id==='hero'&&e===d.u?(uTitle(d)):id==='counter'&&d.sim.canCounter(e)?'可反击':A.status(e).split(' · ')[0]||
      (e.guardTime?'护体':e.talent?Conquest.talents[e.talent].name:'');
    if(mark)text(mark,X,Math.max(24,Y-Art.extent(e.type,e.air,e.hero)[1]*z-11),17,gold);
  }
}
const pad=i=>String(i).padStart(2,'0');
function uTitle(d){
  const a=d.u;
  return a.talent?Conquest.talents[a.talent].name:a.hero?'已晋升':'可晋升';
}
function button(action,label,cl='',attr=''){
  return '<button type="button" data-drill="'+action+'" class="'+cl+'" '+attr+'>'+label+'</button>';
}
function panelInfo(d){
  const a=d.u,b=d.target,id=d.l.id;
  const attack=e=>names(e)+' · '+def(e).attackType;
  const tech=e=>def(e).skill.name+'　'+(def(e).skill.parts?A.describe(def(e).skill.parts):'');
  const skillInfo=e=>'<b>'+names(e)+' · '+def(e).skill.name+'</b><span>'+A.describe(def(e).skill.parts)+'</span>';
  if(id==='beacon'||id==='venom')return [skillInfo(a),skillInfo(d.second)];
  if(id==='hero'){
    const p=d.sim.players[0];
    return [a.level+' 级'+(a.hero?'英雄':'战兵')+' · '+names(a),d.finished?'英雄技冷却 '+a.advancedCd+' 秒':'三级主城 · 在场英雄 '+p.heroes+' / '+p.tier];
  }
  if(id==='ferry')return [names(a)+' · 渡魂','左侧伤兵 60% 生命　右侧伤兵不足 40%'];
  if(id==='counter')return ['玄盾校尉 · 近战','棘背豪彘 · 远程'];
  if(id==='cross')return [names(a)+' · 流星斩','玄盾校尉 · '+(b.guardTime?'抱盾中':'未抱盾')];
  if(id==='mixed')return [tech(a),names(b)+' · '+A.defense(def(b))];
  return [attack(a),names(b)+' · '+A.defense(def(b))];
}
function chooseText(d){
  return {armor:'选择出战兵种',mixed:'选择穿心的目标',marks:'选择受击目标',mind:'选择受击目标',counter:'先驻守，再选择行动',
    hero:'选择英雄天赋',beacon:'安排出手顺序',venom:'安排出手顺序',cross:'指定攻击目标',ferry:'选择施法站位'}[d.l.id];
}
function heroControls(d,key,next){
  const {l,phase,path}=d;
  const steps=['I 晋升','L 天赋','E 号令'];
  const i=!d.u.hero?0:!d.u.talent?1:d.finished?3:2;
  const strip='<div class="dr-cast">'+steps.map((v,n)=>'<span class="'+(i===n?'dr-now':'')+'">'+(n<i?'✓ ':'')+v+'</span>').join('<i>→</i>')+'</div>';
  let body='';
  if(phase==='promote')body=key('I',l.act);
  if(phase==='confirm')body='<div class="dr-order">'+button('holdSeat','保留名额','dr-play dr-soft')+button('appoint','确认晋升','dr-play')+'</div>';
  if(phase==='study')body=key('L','英雄天赋');
  if(phase==='choose'){
    const tips=['受伤 −25%','伤害 +25%','攻速 +15%'];
    body='<div class="dr-choices">'+talents.map((k,n)=>button('talent'+n,'<span>'+l.options[n]+'<br><small>'+tips[n]+'</small></span>','','title="'+Conquest.talents[k].desc+'"')).join('')+'</div>';
  }
  if(phase==='call'){
    const rank=d.sim.players[0].tech[d.branch];
    body='<div class="dr-choices">'+['未研习',...path.levels.map(p=>p.name)].map((v,n)=>button('rank'+n,v,n===rank?'dr-on':'','aria-pressed="'+(n===rank)+'" title="'+['基础','初阶','专精'][n]+'"')).join('')+'</div>'+
      key('E',def(d.u).advanced.name+' · '+path.call.name);
  }
  return '<div class="dr-select">'+strip+(d.finished?next:body)+'</div>';
}
function controls(d,allDone){
  const {l,choice}=d,id=l.id;
  const key=(k,label,cl='')=>button('act'+k,'<kbd>'+k+'</kbd>'+label,'dr-play '+cl);
  const next=button('next',d.won?(allDone?'完成演练　↗':'下一课　→'):id==='counter'?'重新驻守':id==='hero'?'重新晋升':'切换条件再试','dr-play');
  if(id==='hero')return heroControls(d,key,next);
  const buttons=l.options.map((label,i)=>button('choose'+i,label,choice===i?'dr-on':'','aria-pressed="'+(choice===i)+'"')).join('');
  const palette=id==='marks'?'<div class="dr-palette">'+elemental.map(([el],i)=>button('element'+i,el,i===d.element?'dr-on':'',
    'style="--ink:'+A.marks[el].color+'" aria-pressed="'+(i===d.element)+'" title="'+el+' · '+A.marks[el].name+'"')).join('')+'</div>':'';
  const action=id==='counter'?
    (d.turn===0?key('H','原地驻守'):'')+'<div class="dr-order">'+key('A','进攻',d.turn===0?'dr-soft':'')+key('M','移动','dr-soft')+'</div>':
    key(l.key,l.key==='Q'?def(d.actor).skill.name:l.act);
  const cast=id==='beacon'||id==='venom'?'<div class="dr-cast">'+d.order.map((e,i)=>'<span class="'+(!d.finished&&i===d.turn?'dr-now':'')+'">'+
    (i<d.turn?'✓ ':pad(i+1)+' ')+names(e)+'</span>').join('<i>→</i>')+'</div>':'';
  return '<div class="dr-select">'+palette+'<div class="dr-sub">'+chooseText(d)+'</div>'+
    (buttons?'<div class="dr-choices">'+buttons+'</div>':'')+cast+(d.finished?next:action)+'</div>';
}
function comparison(d,history){
  const id=d.l.id;
  const tag=id==='beacon'?'落火伤害':id==='venom'?'蛇瘴直接伤害':id==='ferry'?'重伤者回血':id==='hero'?'绝技总伤害':id==='counter'?'指令结果':'结果对照';
  const labels=id==='counter'?['直接出发','驻守后进攻','驻守后移动']:d.l.options;
  return '<div class="dr-result"><span>'+tag+'</span><div>'+labels.map((label,i)=>{
    const record=history[i];return '<div class="'+(record?.won?'dr-pass':'')+'"><small>'+label+'</small><b>'+(record?.score||'—')+'</b></div>';
  }).join('')+'</div></div>';
}
let detach;
function close(){if(detach)detach()}
function open(host,{race=0,done=[],onWin=()=>{},onExit=()=>{},id}={}){
  close();
  const completed=new Set(done),history=new Map();
  const slot=lessons.findIndex(l=>l.id===id);
  let index=slot<0?Math.max(0,lessons.findIndex(l=>!completed.has(l.id))):slot;
  let d,canvas,frame,castAt=-1e5,previous=-1e5,active=true;
  const wrapper=document.createElement('section');
  wrapper.className='dr-school';
  host.replaceChildren(wrapper);
  const get=s=>wrapper.querySelector(s);
  const key=()=>d.l.id+':'+d.element;
  function redraw(){
    const l=d.l,previously=completed.has(l.id);
    const parts=panelInfo(d);
    const title=button('exit','‹　返回','dr-return')+'<div class="dr-brand"><h2>演武场</h2><span>九州 · 争鸣</span></div>';
    const nav=lessons.map((v,i)=>(i===0?'<h3>基础演练</h3>':i===6?'<h3>四族连携</h3>':'')+
      button('lesson'+i,(v.race>=0?crest(v.race):'<em>'+pad(i+1)+'</em>')+
      '<span>'+v.title+'</span><i>'+(completed.has(v.id)?'✓':'')+'</i>',(i===index?'dr-current ':'')+(completed.has(v.id)?'dr-checked':''),
      'aria-current="'+(i===index?'step':'false')+'"')).join('');
    wrapper.innerHTML='<div class="dr-wrap"><header>'+title+
      '<div class="dr-track"><span>已掌握　'+lessons.filter(v=>completed.has(v.id)).length+' / '+lessons.length+'</span><div>'+
      lessons.map(v=>'<i class="'+(completed.has(v.id)?'dr-filled':'')+'"></i>').join('')+'</div></div></header>'+
      '<div class="dr-main"><nav aria-label="演武课程">'+nav+'</nav><article>'+
      '<div class="dr-head"><div><small>'+pad(index+1)+'　/　'+l.topic+'</small><h1>'+l.title+'</h1></div>'+
      button('restart','↻　重新布阵','dr-restart')+'</div>'+
      '<div class="dr-deck"><div class="dr-left"><div class="dr-stage"><div class="dr-sky"></div><canvas width="1440" height="680" aria-label="'+l.title+'演练"></canvas></div>'+
      '<div class="dr-legend"><div>'+parts[0]+'</div><div>'+parts[1]+'</div></div>'+comparison(d,history.get(key())||[])+'</div>'+
      '<section class="dr-right"><div class="dr-goal"><small>'+(previously?'已掌握 · 可重练':'本课目标')+'</small><h3>'+l.goal+'</h3></div>'+
      controls(d,lessons.every(v=>completed.has(v.id)))+'<div class="dr-log" aria-live="polite"><b class="'+(d.won?'dr-success':'')+'">'+(d.finished?(d.won?'✓ 达成目标':'再试一次'):d.turn?'演练中':'出手前')+'</b>'+
      d.feed.map(v=>'<div>'+v+'</div>').join('')+'<p>'+(d.why||l.note)+'</p></div></section></div>'+
      '<footer><span>定格演练　·　切换条件会重新布阵，保留本次对照</span>'+
      button('skip',index===lessons.length-1?'回到首课　↗':'下一课　→','dr-skip')+'</footer></article></div></div>';
    const art=document.querySelector('#artscape .'+l.art);
    if(art){
      const layers=getComputedStyle(art).backgroundImage,at=layers.lastIndexOf('url(');
      if(at>=0)get('.dr-sky').style.backgroundImage=layers.slice(at);
    }
    canvas=get('canvas');
    if(d.l.id==='cross'){
      canvas.style.cursor='pointer';
      canvas.onclick=e=>{
        const {left,width}=canvas.getBoundingClientRect(),x=(e.clientX-left)*720/width;
        if(x>=310)reset(x<510?0:1);
      };
    }
    const now=performance.now();
    paint(canvas.getContext('2d'),d,now/1000,(now-castAt)/1000);
    const rail=get('nav'),current=get('nav .dr-current');
    if(rail.scrollWidth>rail.clientWidth)rail.scrollLeft=current.offsetLeft-rail.offsetLeft-rail.clientWidth*.33;
    if(rail.scrollHeight>rail.clientHeight)rail.scrollTop=current.offsetTop-rail.offsetTop-rail.clientHeight*.5;
  }
  function reset(choice=d?.choice||0,element=d?.element||0){
    d=create(lessons[index].id,choice,element);castAt=-1e5;redraw();
  }
  function jump(i){
    index=i%lessons.length;
    reset(0,0);
    wrapper.scrollTop=0;
  }
  function action(input){
    const previous=d.fx;
    if(!perform(d,input))return;
    if(d.fx!==previous&&d.fx.length)Sound.demo(d.fx);
    castAt=performance.now();
    if(d.finished){
      const row=history.get(key())||[];
      const pos=d.l.id==='counter'?d.turn===1?0:input==='A'?1:2:d.choice;
      row[pos]={won:d.won,score:d.score};
      history.set(key(),row);
      if(d.won&&!completed.has(d.l.id)){completed.add(d.l.id);onWin(d.l.id)}
    }
    if(active)redraw();
  }
  function leave(){close();onExit()}
  function keyboard(e){
    if(!active||!wrapper.isConnected||!wrapper.getClientRects().length||e.altKey||e.ctrlKey||e.metaKey)return;
    const k=e.key.toUpperCase();
    if(!['ESCAPE','A','Q','E','H','I','L','M','R','ENTER'].includes(k))return;
    if(k==='ENTER'&&wrapper.contains(e.target))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    if(k==='ESCAPE')leave();
    else if(k==='R')reset();
    else if(k!=='ENTER')action(k);
  }
  wrapper.onclick=e=>{
    const op=e.target.closest('button[data-drill]')?.dataset.drill;
    if(!op)return;
    if(op==='exit')leave();
    else if(op==='restart')reset();
    else if(op==='skip')jump(index+1);
    else if(op==='next'){
      if(!d.won){
        if(d.l.id==='counter'||d.l.id==='hero')reset();
        else reset((d.choice+1)%d.l.options.length);
      }else{
        const pending=lessons.findIndex((l,i)=>i>index&&!completed.has(l.id));
        if(pending>=0)jump(pending);
        else if(lessons.every(l=>completed.has(l.id)))leave();
        else jump(lessons.findIndex(l=>!completed.has(l.id)));
      }
    }
    else if(op.startsWith('lesson'))jump(+op.slice(6));
    else if(op.startsWith('choose'))reset(+op.slice(6));
    else if(op.startsWith('element'))reset(d.choice,+op.slice(7));
    else if(op.startsWith('act'))action(op.slice(3));
    else if(d.l.id==='hero')action(op);
  };
  function animate(now){
    if(!active)return;
    if(!wrapper.isConnected)return close();
    if(now-previous>32&&wrapper.getClientRects().length){
      paint(canvas.getContext('2d'),d,now/1000,(now-castAt)/1000);previous=now;
    }
    frame=requestAnimationFrame(animate);
  }
  detach=()=>{
    detach=null;active=false;cancelAnimationFrame(frame);
    window.removeEventListener('keydown',keyboard,true);wrapper.remove();
  };
  jump(index);
  window.addEventListener('keydown',keyboard,true);
  frame=requestAnimationFrame(animate);
  return detach;
}
globalThis.Drill={lessons,create,perform,open,close};
})();

