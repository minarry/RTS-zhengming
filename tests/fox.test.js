'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);
function field(team=0,enemyRace=1){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const opp=1-team,s=new Sim({map,races:team?[enemyRace,1]:[1,enemyRace],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const order=(a,type,extra={})=>s.command(a.team,{type,ids:[a.id],...extra});
  const promote=a=>{s._xp(a,280);assert.equal(order(a,'promote'),'')};
  const h=add('mage',24),t=add('heavy',26,24,opp),a=add('melee',25);
  const b=add('ranged',28.8,24,opp);
  const strike=(u,v)=>s._strike(u,v,DATA.races[u.race].defs[u.type]);
  const E=()=>{assert.equal(order(h,'advanced'),'');assert.ok(h.advancedCd>0)};
  const step=n=>{while(n--)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const light=()=>s._ignite(h,t,3);
  return {s,h,t,a,b,team,opp,order,add,promote,strike,E,step,log,light};
}
const d=DATA.races[1].defs.mage,sk=d.advanced;
function prepared(team=0,enemy=1){
  const f=field(team,enemy);
  f.promote(f.h);f.light();f.E();f.step(12);return f;
}

test('巫狐在一本可用妖风，四级晋升补满生命并保留冷却，惑心仍按实际伤害吸血、压阵与禁法分开算',()=>{
  for(const k of [0,1]){
    const {s,h,t,a,b,order,E,log}=field(k);
    s.players[k].tier=1;
    assert.equal(order(h,'skill'),'');assert.equal(a.fury,.34);assert.equal(a.furyTime,5);
    assert.notEqual(order(h,'advanced'),'');
    s._xp(h,280);h.hp=71;assert.equal(order(h,'promote'),'');assert.equal(h.hp,h.maxHp);assert.equal(h.cd,21);
    h.hp=71;
    E();assert.equal(h.hp,95);assert.equal(t.silenceTime,1.5);assert.equal(t.slowTime,3);assert.equal(b.slowTime,0);
    assert.equal(t.lure.primary,t.id);assert.equal(log().mode,'mark');
    assert.equal(h.advancedCd,39);assert.equal(h.cd,21);
  }
});
test('离间只选实际受伤的存活战兵，优先点名，再看毒火、距离。工人不能拿到印记',()=>{
  for(const pick of ['close','fire','point','dead']){
    const {s,h,t,b,opp,add,promote,E}=field();
    b.x=27.5;add('worker',23,23,opp);
    if(pick!=='close')s._ignite(h,b,3);
    if(pick==='point'||pick==='dead')h.order={type:'attack',target:t.id};
    if(pick==='dead')t.hp=1;
    promote(h);E();
    assert.equal(s.lureTargets[opp],['point','close'].includes(pick)?t.id:b.id);
    assert.notEqual(!!t.lure,!!b.lure);
  }
});
test('离间从第十二帧生效，豁免这一次主击和溅射。两敌共享一次，双方出生位相同',()=>{
  for(const team of [0,1]){
    const {h,t,a,b,strike,step,E,promote,log,light}=field(team);
    promote(h);light();E();step(11);
    strike(t,a);assert.ok(a.hp<a.maxHp&&h.hp<h.maxHp);assert.ok(t.lure);step(1);
    const hp=a.hp,fox=h.hp,other=b.hp;
    strike(t,a);assert.equal(a.hp,hp);assert.equal(h.hp,fox);assert.equal(b.hp,other-26);
    assert.equal(b.mindHits,1);assert.equal(t.lure,null);assert.ok(t.attackCd>0);
    assert.equal(log().mode,'turn');assert.equal(log().amount,26);assert.equal(log().count,1);
    strike(t,a);assert.ok(a.hp<hp);assert.equal(b.hp,other-26);
  }
});
test('旁敌先普攻则逆向转击标记者，包含空军。精神累计、减伤和击杀均由天狐结算',()=>{
  for(const team of [0,1]){
    const {s,h,t,a,b,add,opp,strike,log}=prepared(team);
    const u=add('flyer',27,24,opp),hp=a.hp,back=b.hp,front=t.hp;
    s._guard(t,{power:.5,duration:3});strike(u,a);
    assert.equal(t.hp,front-13);assert.equal(b.hp,back);assert.equal(a.hp,hp);
    assert.equal(t.mindHits,2);assert.equal(log().partner,t.type);assert.equal(log().amount,13);
    assert.equal(s.effects.find(x=>x.lure==='turn').attacker,u.id);
    strike(b,a);assert.ok(a.hp<hp);
  }
  const {h,t,b,s,strike,a,log}=prepared();
  t.hp=11;const xp=h.xp;strike(b,a);
  assert.equal(t.hp,0);assert.ok(h.xp>xp);assert.equal(log().amount,11);
  assert.equal(log().mode,'turn');assert.equal(s.lureTargets[t.team],null);
});
test('可在开大后补蛇毒，必须是本方真实毒火，离群和解毒后普攻都能拆招',()=>{
  for(const mode of ['late','ally','clean','expired','fake','split','edge']){
    const {s,h,t,b,a,add,team,opp,strike,E,promote,step,log}=field();
    promote(h);E();step(12);
    const snake=add('vanguard',23,24,team);
    if(mode==='fake')t.burnTime=2;
    else if(mode==='ally')s._ignite(b,t,3);
    else strike(snake,t);
    if(mode==='clean'){t.burns.length=0;t.burnTime=t.burnPower=0}
    if(mode==='expired')for(const burn of t.burns)burn.until=s.tick;
    if(mode==='split'||mode==='edge')b.x=t.x+3.5+(mode==='split'?.01:0);
    const hp=a.hp;strike(t,a);
    assert.equal(log().mode,['late','edge'].includes(mode)?'turn':mode==='split'?'alone':'clean',mode);
    assert.equal(!!t.lure,false);assert.equal(a.hp===hp,log().mode==='turn',mode);
    assert.equal(s.lureTargets[opp],null);
  }
});
test('机械免疫、工人和建筑不参与离间。攻击工人不会抢占战兵的反击',()=>{
  const {s,h,a,t,b,opp,add,team,strike,E,promote,log,step}=field(0,0);
  b.x=35;
  const worker=add('worker',25,23,team),enemy=add('worker',27,22,opp),extra=add('melee',27,24,opp);
  promote(h);extra.x=35;enemy.x=36;
  assert.equal(s._cast(h,'advanced'),'范围内没有敌方部队');
  extra.x=26.8;enemy.x=27;s._ignite(h,extra,3);E();step(12);
  assert.equal(t.lure,undefined);assert.ok(extra.lure);assert.equal(t.mindHits,0);
  strike(t,a);assert.ok(extra.lure);strike(extra,worker);assert.ok(extra.lure);
  strike(extra,a);assert.equal(log().mode,'alone');
});
test('离间的旁敌和标记者都必须可见，消失在雾中不能产生转击或附送情报',()=>{
  for(const hideTarget of [false,true]){
    const {s,h,t,a,b,team,log,strike}=prepared();
    const hidden=hideTarget?t:b;
    s.visible=(k,x,y)=>k!==team||x!==hidden.x||y!==hidden.y;
    strike(b,a);assert.ok(t.lure);
    const hp=a.hp;strike(t,a);assert.ok(a.hp<hp);
    assert.equal(log().mode,hideTarget?'hidden':'alone');
    assert.ok(!s.effects.some(f=>f.lure==='turn'));
  }
});
test('移出半径的旁敌不耗印，标记者离群正常出手，死亡和期限边界即时清理',()=>{
  for(const mode of ['killed','lost','expired','alone']){
    const {s,t,b,a,h,step,log,strike,opp}=prepared();b.x=30;
    strike(b,a);assert.ok(t.lure);
    if(mode==='expired'){step(77);assert.ok(t.lure);step(1)}
    else if(mode==='alone')strike(t,a);
    else s._remove(mode==='lost'?h:t);
    assert.equal(t.lure,null);assert.equal(log().mode,mode);assert.equal(s.lureTargets[opp],null);
    assert.equal(log().count,0);
  }
});
test('自动施法与电脑同样在满血面对孤敌时留招，识别借火机会、低血反打及收残',()=>{
  for(const type of ['single','urgent','burn','pair','finish','worker','hidden']){
    const {s,t,b,h,add,promote,opp,team,light}=field();
    const bot=new Bot(s,team,2,'auto');promote(h);h.autoE=true;
    if(type==='urgent')h.hp=60;
    if(type==='pair')b.x=27;
    if(type==='burn'||type==='hidden')light();
    if(type==='finish')t.hp=8;
    if(type==='worker'){s._remove(t);add('worker',26,24,opp)}
    if(type==='hidden')s.visible=(k,x)=>k!==team||x!==b.x;
    const want=['urgent','burn','pair','finish'].includes(type);
    assert.equal(bot.useful(h,sk,s.entities.filter(a=>a.team===opp)),want,type);
    s._autoCast(h);assert.equal(h.advancedCd>0,want,type);
  }
});
