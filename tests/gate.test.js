'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);
function field(team=0,enemyRace=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const opp=1-team,s=new Sim({map,races:team?[enemyRace,0]:[0,enemyRace],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const order=(a,type,extra={})=>s.command(a.team,{type,ids:[a.id],...extra});
  const promote=a=>{s._xp(a,280);assert.equal(order(a,'promote'),'')};
  const h=add('warden',24),t=add('melee',25.6,24,opp),a=add('ranged',21.5);
  const E=()=>assert.equal(order(h,'advanced'),'');
  const Q=()=>assert.equal(order(h,'skill'),'');
  const step=n=>{for(let i=0;i<n;i++)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const strike=(u=h,p=t)=>s._strike(u,p,DATA.races[0].defs.warden);
  return {h,t,a,s,team,opp,ledger,add,order,promote,E,Q,step,log,strike};
}
const d=DATA.races[0].defs.warden,sk=d.advanced;
function gate(k=0){
  const f=field(k),{t,add,promote,h}=f;
  promote(h);
  const b=add('melee',28);t.x=26;t.y=24.5;
  return {...f,b};
}

test('陌刀卫背靠普通弩手才能推拒，减速与冷却照常，只用一次',()=>{
  for(const k of [0,1]){
    const {s,h,t,a,strike,Q}=field(k);
    Q();assert.equal(h.cd,18);assert.equal(h.guard,.42);
    const x=t.x;strike();
    assert.equal(t.x,x+1.25);assert.equal(t.slowTime,2);assert.equal(t.order.type,'hold');
    assert.equal(t.bracedUntil,s.tick+80);assert.equal(h.brace,null);
    strike();assert.equal(t.x,x+1.25);
    assert.equal(a.hp,a.maxHp);
  }
});
test('面向、资格、墙和破护均影响推拒，非近战与野怪不触发',()=>{
  for(const action of ['ahead','far','hero','air','front','wall','strip','enemy','wild']){
    const {h,a,s,Q,strike,t,promote,add}=field();
    Q();
    if(action==='ahead')a.x=25;
    if(action==='far')a.x=20;
    if(action==='hero')promote(a);
    if(action==='air')a.air=true;
    if(action==='front')a.type='melee';
    if(action==='wall')s.grid.cells[24*s.grid.w+23]=1;
    if(action==='strip')h.guardTime=0;
    if(action==='enemy')t.type='ranged';
    if(action==='wild'){
      const wild={team:-1,wild:true,hp:100,x:25,y:24};
      assert.equal(s.braceSupport(h,wild,d.skill.brace),null);continue;
    }
    const x=t.x;strike();assert.equal(t.x,x,action);
  }
});
test('推拒按实际通路位移，不穿墙，不挤过友军，同一目标有保护',()=>{
  for(const wall of [true,false]){
    const {s,h,t,add,Q,strike}=field();
    if(wall)s.grid.cells[24*s.grid.w+27]=1;
    else add('melee',26.8);
    Q();strike();assert.ok(t.x>25.6&&t.x<26.5);
    const other=add('warden',24.4);
    other.brace={...d.skill.brace,end:100};other.guardTime=5;
    const x=t.x;strike(other);assert.equal(t.x,x);assert.ok(other.brace);
  }
});
test('定阵到期、失去护体和后来的坚阵不能续推拒',()=>{
  const {s,h,t,Q,step,strike}=field();
  Q();step(100);assert.ok(!h.brace);
  s._guard(h,{power:.32,duration:4});const x=t.x;strike();assert.equal(t.x,x);
});
test('合闸优先普通近战，按距离选取，不穿地形，不选英雄、工人和空军',()=>{
  const {s,h,a,b,add,promote}=gate();
  add('worker',29.2);add('flyer',29.4);promote(add('melee',29));
  a.x=18.5;
  assert.equal(s.barPartner(h,sk),b);
  const c=add('melee',29.5);assert.equal(s.barPartner(h,sk),c);
  c.x=29.51;assert.equal(s.barPartner(h,sk),b);
  s.grid.cells[24*s.grid.w+26]=1;assert.equal(s.barPartner(h,sk),a);
  a.x=22.01;assert.equal(s.barPartner(h,sk),null);
});
test('合闸预警后真实移动触线，两端换边，单个战兵只截一次，两次用完',()=>{
  for(const k of [0,1]){
    const {s,h,t,b,E,log,step,order,add,opp}=gate(k);
    E();assert.equal(h.advancedCd,31);assert.equal(log().mode,'start');
    assert.equal(s.bars[0].ally,b.id);assert.equal(t.slowTime,5);assert.equal(t.weakTime,4);
    assert.equal(order(t,'move',{x:26,y:19}),'');step(11);
    assert.equal(t.rootTime,0);step(1);assert.equal(t.rootTime,1.6);assert.equal(log().count,1);
    const x=t.y;step(25);assert.equal(t.y,x);step(10);assert.ok(t.y<x);assert.equal(log().count,1);
    const u=add('ranged',27,24.4,opp);
    assert.equal(order(u,'move',{x:27,y:20}),'');step(1);
    assert.equal(u.rootTime,1.6);assert.equal(log().mode,'full');assert.equal(log().count,2);
    assert.deepEqual(log().stops.map(r=>r.target),[t.id,u.id]);
    const w=add('ranged',26,24.4,opp);s._walk(w,{x:26,y:20});assert.equal(w.rootTime,0);
    step(1);assert.equal(s.bars.length,0);
  }
});
test('合闸不截原地攻击、空军、工人、友军和侧绕者，时间到恢复通行',()=>{
  const {s,h,t,a,opp,add,E,step,log}=gate();
  t.x=25.2;E();t.attackCd=0;const hp=h.hp;step(13);assert.ok(h.hp<hp);
  for(const u of [add('flyer',26,24,opp),add('worker',26,24,opp),add('melee',25),add('melee',30,24,opp)]){
    s._walk(u,{x:u.x,y:20});assert.equal(u.rootTime,0);
  }
  assert.equal(log().count,0);step(77);assert.equal(log().mode,'expired');
  s._walk(t,{x:t.x,y:20});assert.equal(t.rootTime,0);
});
test('视野双方成立才拦截，敌人在原地可施法，解除定身保留已用次数',()=>{
  const {s,h,t,b,E,step,log,order,team}=gate();
  E();step(12);
  const sight=s.visible.bind(s);
  for(const k of [0,1]){
    s.visible=side=>side!==k;
    s._walk(t,{x:26,y:20});assert.equal(t.rootTime,0);
  }
  s.visible=sight;s._walk(t,{x:26,y:20});assert.equal(t.rootTime,1.6);
  assert.equal(order(t,'skill'),'');assert.equal(t.guard,.5);
  s._heroCall(t,'forge');assert.equal(t.rootTime,0);
  s._walk(t,{x:26,y:20});assert.equal(t.rootTime,0);assert.equal(log().count,1);
});
test('主动拉线可改拦截方向，击杀、晋升、超距和隔墙可立即断线',()=>{
  for(const how of ['lost','broken','promote','range','wall','pivot']){
    const {s,t,h,b,E,step,promote,log}=gate();
    E();step(12);
    if(how==='lost')s._remove(h);
    if(how==='broken')s._remove(b);
    if(how==='promote')promote(b);
    if(how==='range')b.x=30.51;
    if(how==='wall')s.grid.cells[24*s.grid.w+26]=1;
    if(how==='pivot'){
      b.x=24;b.y=28;s._walk(t,{x:26,y:20});assert.equal(t.rootTime,0);
      t.x=24.3;t.y=26;s._walk(t,{x:21,y:26});assert.equal(t.rootTime,1.6);
      continue;
    }
    step(1);assert.equal(log().mode,how==='promote'?'broken':how);assert.equal(s.bars.length,0);
  }
});
test('自动封关和电脑不再被自身减速压招，孤立工人留给手动，独守仍有脉冲',()=>{
  for(const worker of [false,true]){
    const {h,t,s,a,team,order,promote}=field();
    const bot=new Bot(s,team,2,'auto');promote(h);s._remove(a);
    t.slowTime=2;if(worker)t.type='worker';
    assert.equal(bot.useful(h,sk,[t]),!worker);
    assert.equal(s._cast(h,'advanced',true)==='',!worker);
    if(worker){assert.equal(h.advancedCd,0);assert.equal(order(h,'advanced'),'')}
    assert.equal(s.bars.length,0);assert.ok(t.hp<t.maxHp);assert.ok(h.guardTime>0);
  }
});
test('右键点名可以重定合闸，优先可见地面战兵，预览不会改变已连线对象',()=>{
  const {h,b,t,s,add,E,order,opp}=gate();
  const c=add('ranged',24,28),u=add('melee',24.2,26,opp);
  assert.equal(s.barPartner(h,sk),b);
  assert.equal(order(h,'attack',{target:u.id}),'');
  assert.equal(s.barPartner(h,sk),c);
  const sight=s.visible.bind(s);
  s.visible=(k,x,y)=>x!==u.x;
  assert.equal(s.barPartner(h,sk),b);s.visible=sight;
  E();assert.equal(s.bars[0].ally,c.id);
  assert.equal(order(h,'attack',{target:t.id}),'');assert.equal(s.bars[0].ally,c.id);
});
test('强护期间自动等候，后排受威胁、收残和半血时立即施放，手动优先',()=>{
  for(const act of ['rear','low','finish','wait','manual']){
    const {h,t,s,Q,E,team,a,step}=gate(),bot=new Bot(s,team,2,'auto');
    Q();
    assert.equal(bot.useful(h,sk,[t]),false);
    assert.ok(s._cast(h,'advanced',true));
    if(act==='manual'){E();continue}
    if(act==='rear'){a.x=t.x;a.y=t.y+1}
    if(act==='low')h.hp=h.maxHp/2;
    if(act==='finish')t.hp=10;
    if(act==='wait')step(61);
    assert.equal(bot.useful(h,sk,[t]),true,act);
    assert.equal(s._cast(h,'advanced',true),'',act);
  }
});
test('合闸与坚阵覆盖分开计算，线外空军吃脉冲但不被定身',()=>{
  const {s,h,t,b,add,opp,E,step,order}=gate();
  b.x=29.25;
  const f=add('flyer',26,23.5,opp),hp=f.hp;
  E();assert.equal(b.guardTime,0);assert.equal(s.bars[0].ally,b.id);
  assert.ok(f.hp<hp&&f.slowTime>0);
  step(12);s._walk(f,{x:26,y:26});assert.equal(f.rootTime,0);
});

