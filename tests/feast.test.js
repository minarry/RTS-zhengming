'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);
function field(team=0,enemyRace=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const opp=1-team,s=new Sim({map,races:team?[enemyRace,3]:[3,enemyRace],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const order=(a,type,extra={})=>s.command(a.team,{type,ids:[a.id],...extra});
  const promote=a=>{s._xp(a,280);assert.equal(order(a,'promote'),'')};
  const h=add('vanguard',24),t=add('melee',25.5,24,opp),a=add('ranged',26,26);
  const E=()=>{assert.equal(order(h,'advanced'),'')};
  const step=n=>{for(let i=0;i<n;i++)s.step()};
  return {h,t,a,s,team,opp,ledger,add,order,promote,E,step};
}
test('抢食按出手前四成判定，右键可点名，队友补刀才有额外经验',()=>{
  for(const team of [0,1]){
    const {h,t,a,add,opp,ledger,s,order}=field(team);
    const other=add('ranged',23,24,opp);
    other.hp=4;t.hp=60;h.hp=40;
    assert.equal(order(h,'attack',{target:t.id}),'');
    assert.equal(order(h,'skill'),'');assert.equal(t.hp,8);assert.equal(other.hp,4);
    assert.equal(h.hp,40);assert.equal(h.cd,19);
    s._damage(a,t,50);
    assert.equal(h.hp,58);
    const record=ledger.records.get(h.id);
    assert.equal(record.scrapXp,40);assert.equal(record.scrapHp,18);
    assert.ok(h.xp===40||h.xp===46);
  }
  const {h,t,a,s,order}=field();
  h.hp=30;t.hp=62;assert.equal(t.maxHp,155);order(h,'skill');
  assert.equal(t.hp,36);s._damage(a,t,99);assert.equal(h.hp,30);
});
test('抢食的 2 秒、4 格、4 级均有界限，自己击杀叠加种族回血，工人不发放抢食奖励',()=>{
  for(const [ticks,dist,level,heal,xp] of [[39,4,1,18,40],[40,4,1,0,0],[10,4.01,1,0,0],[0,3,4,18,0]]){
    const {h,t,a,s,order,step,ledger}=field();
    if(level===4)s._xp(h,280);
    t.hp=60;h.hp=50;order(h,'skill');step(ticks);h.x=t.x-dist;h.y=t.y;
    s._damage(a,t,99);
    assert.equal(h.hp,50+heal);assert.equal(ledger.records.get(h.id).scrapXp||0,xp);
  }
  for(const worker of [false,true]){
    const {h,t,add,opp,order,ledger}=field();
    const u=worker?add('worker',23,24,opp):t;
    u.hp=15;h.hp=30;order(h,'attack',{target:u.id});order(h,'skill');
    assert.equal(u.hp,0);assert.equal(ledger.records.get(h.id).scrapHp||0,worker?0:18);
    assert.equal(h.hp,30+12+(worker?0:18)+(h.level-1)*24);
  }
});
test('饕餮按汲取前血量执行还魂，单纯精神伤害被机械免疫',()=>{
  for(const hp of [106,107]){
    const {h,t,promote,E}=field();
    promote(h);h.hp=hp;h.slowTime=h.rootTime=2;
    E();assert.equal(h.hp,hp+24+(hp<107?24:12));
    assert.equal(h.slowTime,hp<107?0:2);assert.equal(h.rootTime,hp<107?0:2);
    assert.ok(t.feast);assert.equal(h.furyTime,4);
  }
  const {s,t,h,add,opp,promote}=field();promote(h);t.x=36;
  const m=add('titan',26,25,opp);
  assert.ok(s._cast(h,'advanced'));assert.equal(h.advancedCd,0);assert.ok(!m.feast);
  assert.equal(m.hp,m.maxHp);
});
test('分宴含直接击杀，接食延迟 0.6 秒，实回实减，不给英雄、空军和工人',()=>{
  for(const side of [0,1]){
    const {h,t,a,opp,promote,add,E,s,step,ledger}=field(side);
    promote(h);t.hp=30;
    const fly=add('flyer',25.6),worker=add('worker',25.65),captain=add('melee',25.7);
    promote(captain);a.x=26.6;a.y=24;a.hp=32;a.cd=10;
    E();const hp=a.hp;assert.equal(s.feasts.length,1);
    for(const u of [h,fly,worker,captain])assert.ok(!s.canTakeFood(u,s.feasts[0]));
    assert.ok(!s.canTakeFood(add('worker',25,25,opp),s.feasts[0]));
    step(11);assert.equal(a.hp,hp);
    step(1);assert.equal(a.hp,hp+24);assert.ok(Math.abs(a.cd-4.4)<.001);
    const r=ledger.finish().teams[side].heroes.find(u=>u.id===h.id).tactics[0];
    assert.deepEqual([r.drops,r.count,r.saved,r.amount,r.guests],[1,1,5,24,['ranged']]);
  }
});
test('分宴每招最多两份，每名普通兵限一份，敌方地面英雄可踩碎另一份',()=>{
  const {h,t,a,opp,promote,add,E,s,step,ledger}=field();
  promote(h);const b=add('ranged',26.6,24,opp),c=add('ranged',27,23,opp);
  t.hp=b.hp=c.hp=15;
  E();assert.equal(s.feasts.length,2);
  const enemy=add('vanguard',27.5,24,opp);promote(enemy);
  a.x=25.5;a.y=24;a.hp=a.maxHp;
  step(12);
  const r=ledger.records.get(h.id).tactics[0];
  assert.deepEqual([r.drops,r.count,r.wasted,r.denied],[2,1,1,1]);assert.equal(s.feasts.length,0);
});
test('分宴按倒地位置落食，独立计时。4 秒整到期，鬼王阵亡时立即撤销标记和落食',()=>{
  for(const ticks of [79,80]){
    const {h,t,a,s,step,promote,E,ledger}=field();
    promote(h);E();t.x=31;step(ticks);s._damage(a,t,500);
    if(ticks===80)assert.equal(s.feasts.length,0);
    else{
      assert.equal(s.feasts[0].x,31);step(79);assert.equal(s.feasts.length,1);
      step(1);assert.equal(s.feasts.length,0);assert.equal(ledger.records.get(h.id).tactics[0].expired,1);
    }
  }
  const {h,t,promote,E,s,add,opp}=field();promote(h);add('ranged',25,25,opp).hp=12;E();
  assert.ok(t.feast&&s.feasts.length);s._damage(t,h,500);assert.ok(!s.feasts.length&&!t.feast);
});
test('自动抢食不浪费在健康目标，自动饕餮等救急、围攻或收残，不追移动令与黑雾',()=>{
  const {s,h,t,a,promote,order}=field();promote(h);
  const bot=new Bot(s,0,2),d=Affinity.unit(h);
  assert.ok(s._cast(h,'skill',true));assert.ok(s._cast(h,'advanced',true));
  assert.equal(bot.useful(h,d.advanced,[t]),false);
  a.hp=15;assert.equal(bot.useful(h,d.advanced,[t]),true);
  t.hp=30;assert.equal(bot.useful(h,d.skill,[t]),true);
  order(h,'move',{x:36,y:24});assert.ok(s._cast(h,'advanced',true));order(h,'hold');
  s.visible=()=>false;
  assert.ok(s._cast(h,'advanced',true));assert.equal(bot.useful(h,d.advanced,[t]),false);
  assert.ok(s._cast(h,'skill',true));assert.equal(bot.useful(h,d.skill,[t]),false);
});
test('分宴的地面移动只响应可见且可达的落点，保留撤退和侦察任务',()=>{
  const {s,h,t,a,promote,E}=field();promote(h);t.hp=30;E();
  const bot=new Bot(s,0,2);bot.army=[a];bot.enemies=[];a.hp=60;a.x=27.9;a.y=24;
  const visible=s.visible;
  s.visible=()=>false;bot.feastMovement();assert.equal(a.order.type,'hold');
  s.visible=visible;bot.retreating.set(a.id,4);bot.feastMovement();assert.equal(a.order.type,'hold');
  bot.retreating.clear();bot.scoutId=a.id;bot.feastMovement();assert.equal(a.order.type,'hold');
  bot.scoutId=null;bot.feastMovement();assert.equal(a.order.type,'move');
});
