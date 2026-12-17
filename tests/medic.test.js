'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);
function field(team=0,enemyRace=1){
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
  const h=add('mage',24),t=add('melee',29,24,opp),a=add('melee',28);
  const E=()=>{assert.equal(order(h,'advanced'),'')};
  const step=n=>{for(let i=0;i<n;i++)s.step()};
  return {h,t,a,s,team,opp,ledger,add,order,promote,E,step};
}
test('甘霖以治疗前的生命和护体判定，急救实回12起算，3秒和4.8格边界有效',()=>{
  for(const [amount,last,guard,dist,xp] of [[11,-3,4,4,0],[12,-3,4,4.8,30],[12,-3.05,4,4.8,0],[12,-2,4,4.81,0],[78,0,0,4.8,30],[77,0,0,4,0]]){
    const {s,h,a,ledger,order}=field();a.x=h.x+dist;
    a.hp-=amount;a.lastHurt=last;a.attackCd=.85;s._buff(a,'guard',.25,guard);
    const error=order(h,'skill');
    if(dist>4.8){assert.ok(error);assert.equal(h.cd,0);continue}
    assert.equal(error,'');assert.equal(h.xp,xp);
    assert.ok(Math.abs(a.attackCd-(guard?.25:.85))<1e-8);
    assert.equal(ledger.records.get(h.id).aidXp||0,xp);
    assert.equal(ledger.records.get(h.id).rescueXp,undefined);
  }
});
test('甘霖真实群疗，单次经验至多一人，一次受伤不能被重复计入，工人与自己不给经验',()=>{
  const {s,h,a,add,order}=field();
  const medic=add('mage',25),worker=add('worker',24,26);
  h.hp=worker.hp=5;h.lastHurt=worker.lastHurt=0;
  order(h,'skill');assert.equal(h.xp,0);
  h.hp=h.maxHp;a.hp=10;a.lastHurt=0;h.cd=0;
  order(h,'skill');order(medic,'skill');
  assert.equal(h.xp,30);assert.equal(medic.xp,0);assert.equal(a.hp,54);
  s.time=.05;s.tick=1;
  const other=add('ranged',26);a.hp=other.hp=10;a.lastHurt=other.lastHurt=s.time;
  medic.cd=0;order(medic,'skill');assert.equal(medic.xp,30);assert.equal(other.hp,32);
  s._xp(h,250);h.cd=0;order(h,'skill');assert.equal(h.level,4);assert.equal(h.xp,0);
});
test('山河回春可在满血时洗墨，禁法优先，自身禁法不能施放，空圈不误扣冷却',()=>{
  const {s,h,a,add,promote,E}=field();promote(h);
  assert.ok(s._cast(h,'advanced'));assert.equal(h.advancedCd,0);
  a.silenceTime=3;h.silenceTime=1;assert.ok(s._cast(h,'advanced'));
  h.silenceTime=0;
  const b=add('ranged',26),c=add('ranged',25),d=add('ranged',24,28.1);
  b.breakTime=c.rootTime=d.silenceTime=3;
  E();assert.equal(h.advancedCd,37);assert.equal(a.silenceTime,0);
  assert.equal(c.rootTime,0);assert.equal(b.breakTime,3);assert.equal(d.silenceTime,3);
  assert.ok(!a.suture&&!b.suture);
});
test('留针在群疗前选两名非英雄伤兵，护体优先，其次低血；5.8格内全员仍受疗',()=>{
  const {h,a,s,add,E,promote}=field();
  const b=add('ranged',29.8),c=add('flyer',26,26),d=add('worker',25),e=add('vanguard',24,27),outside=add('melee',29.81);
  promote(h);promote(e);
  s._buff(a,'guard',.3,4);a.hp--;b.hp=7;c.hp=10;d.hp=e.hp=outside.hp=2;
  E();assert.equal(a.hp,a.maxHp);assert.ok(a.suture&&c.suture);
  assert.ok(!b.suture&&!d.suture&&!e.suture);assert.equal(b.hp,59);assert.equal(e.hp,54);assert.equal(outside.hp,2);
});
test('齐射抢先出手会等预警结束再封脉，两边一致。出圈、脱离视野或破盾能反制',()=>{
  for(const team of [0,1])for(const response of ['none','range','fog','guard','hero']){
    const {s,h,a,t,E,promote,step}=field(team);promote(h);
    a.hp=50;a.attackCd=.92;t.attackCd=20;s.players[team].tech.shrine=1;s._buff(a,'guard',.25,4);
    E();assert.equal(a.attackCd,0);
    s._strike(a,t,Affinity.unit(a));a.attackCd=20;step(1);
    assert.equal(a.suture.aim,t.id);assert.equal(t.silenceTime,0);
    if(response==='range')t.x+=3;
    if(response==='guard')a.guardTime=0;
    if(response==='fog')s.visible=()=>false;
    if(response==='hero')s._damage(t,h,1000);
    step(10);assert.equal(t.silenceTime,0);step(1);
    assert.equal(t.silenceTime,response==='none'?2:0);
    if(response==='none')assert.equal(a.suture,null);
    else if(response==='hero')assert.equal(a.suture,null);
    else assert.ok(a.suture&&!a.suture.aim);
  }
});
test('留针必须由持盾者主击存活战兵，不能对工人或建筑封脉，普攻冷却取大值',()=>{
  const {s,h,a,t,opp,add,E,promote,step}=field();promote(h);a.hp=25;
  E();step(12);
  const hit=u=>s._strike(a,u,Affinity.unit(a));
  hit(t);assert.ok(a.suture);s._buff(a,'guard',.25,3);
  const w=add('worker',28,25,opp);hit(w);assert.equal(w.silenceTime,0);
  const b=add('tower',28,29,opp);hit(b);assert.equal(b.silenceTime,0);
  const u=add('ranged',27,24,opp);u.hp=1;hit(u);assert.equal(u.hp,0);assert.ok(a.suture);
  t.attackCd=2.4;hit(t);assert.equal(t.silenceTime,2);assert.equal(t.attackCd,2.4);assert.equal(a.suture,null);
});
test('复诊按伤兵自身位移与国手现处位置共同判定，实回封顶，满血可以解除定身减速',()=>{
  for(const [travel,distance,cc,ok] of [[1.49,2,0,false],[1.5,2.26,0,false],[1.5,2.25,0,true],[1.5,2.25,1,true]]){
    const {s,h,a,E,promote,step,ledger}=field();
    promote(h);a.hp=cc?150:90;
    E();a.x-=travel;h.x=a.x-distance;step(11);
    a.rootTime=a.slowTime=cc;step(1);
    assert.equal(!a.suture,ok);const cast=ledger.records.get(h.id).tactics[0];
    assert.equal(cast.amount,ok&&!cc?13:0);assert.equal(a.rootTime,0);
    assert.equal(cast.count,Number(ok));assert.equal(a.hp,ok?155:142);
  }
});
test('留针到期、伤兵阵亡、晋升和国手阵亡分别记账',()=>{
  for(const mode of ['expire','lost','promote','interrupt']){
    const {s,h,a,t,E,promote,step,ledger}=field();promote(h);a.hp=10;
    E();step(79);assert.ok(a.suture);
    if(mode==='expire')step(1);
    else if(mode==='promote')promote(a);
    else s._damage(t,mode==='lost'?a:h,1000);
    assert.ok(!a.suture);
    const c=ledger.records.get(h.id).tactics[0];assert.equal(c.count,0);
    assert.equal(c.visits[0].mode,mode);
  }
});
test('自动双开与电脑为小伤留大招，受禁或持盾重伤时可及时开回春',()=>{
  for(const kind of ['small','silenced','guarded']){
    const {s,h,a,promote}=field();promote(h);h.autoQ=h.autoE=true;
    const bot=new Bot(s,0,2);
    if(kind==='silenced')a.silenceTime=2;else a.hp-=42;
    if(kind==='guarded')s._buff(a,'guard',.3,4);
    assert.equal(bot.useful(h,Affinity.unit(h).advanced,[]),kind!=='small');
    s._autoCast(h);
    assert.equal(h.advancedCd,kind==='small'?0:37);assert.equal(h.cd,kind==='small'?20:0);
  }
});
test('电脑回诊避开侦察、撤退和独立移动令，国手能接应重伤同伴',()=>{
  const {s,h,a,promote,E}=field();promote(h);a.hp=15;E();
  const bot=new Bot(s,0,2);bot.army=[a];bot.enemies=[];
  bot.scoutId=a.id;bot.revisitMedic();assert.equal(a.order.type,'hold');
  bot.scoutId=null;bot.retreating.set(a.id,5);bot.revisitMedic();assert.equal(a.order.type,'hold');
  bot.retreating.clear();bot.revisitMedic();assert.equal(a.order.type,'move');assert.ok(a.order.x<a.x);
});
