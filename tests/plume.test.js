'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);
function field(team=0,enemyRace=1){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const opp=1-team,s=new Sim({map,races:team?[enemyRace,2]:[2,enemyRace],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const order=(a,type,extra={})=>s.command(a.team,{type,ids:[a.id],...extra});
  const promote=a=>{s._xp(a,280);assert.equal(order(a,'promote'),'')};
  const h=add('warden',24),t=add('heavy',27.1,24,opp),a=add('vanguard',25.6);
  const strike=(u=a,v=t)=>s._strike(u,v,DATA.races[u.race].defs[u.type]);
  const E=()=>assert.equal(order(h,'advanced'),'');
  const Q=()=>assert.equal(order(h,'skill'),'');
  const step=n=>{while(n--)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  return {s,h,t,a,b:DATA.races[2].defs.warden.advanced,team,opp,order,add,promote,strike,E,Q,step,log};
}
function live(team=0){
  const f=field(team);f.promote(f.h);f.E();f.step(12);return f;
}
test('借势后跟一次普通主击，助练经验只给首名剑魄，护体仍留给敌兵',()=>{
  for(const team of [0,1]){
    const {s,t,a,h,add,order,Q,strike}=field(team);
    const second=add('warden',24,25);
    s._guard(t,{power:.5,duration:3});const hp=t.hp;
    Q();assert.equal(hp-t.hp,32);assert.equal(h.attackCd,0);assert.equal(t.guard,.5);
    assert.equal(h.guard,.35);assert.equal(t.starCut.source,h.id);
    assert.equal(order(second,'skill'),'');assert.equal(t.starCut.source,h.id);
    strike();strike();assert.equal(h.xp,36);assert.equal(second.xp,0);assert.equal(t.starCut,null);
    assert.ok(s.effects.some(f=>f.starCut==='learn'&&f.ally===a.id));
  }
});
test('合练不靠独击、弹射、英雄或工人获取。三秒边界、普通四级和无借势都不能再得',()=>{
  for(const mode of ['self','splash','hero','worker','expired','level','none']){
    const {s,h,t,a,add,Q,promote,step,strike,opp}=field();
    if(mode!=='none')t.slowTime=4;if(mode==='level')s._xp(h,280);
    if(mode==='hero')promote(a);
    Q();
    if(mode==='self')strike(h);
    else if(mode==='worker')strike(add('worker',26));
    else if(mode==='splash')strike(add('ranged',23),add('heavy',28,24,opp));
    else {if(mode==='expired')step(60);strike()}
    assert.equal(h.xp,0,mode);
  }
});
test('寄剑听从点名，必须打伤战兵，接剑者须是普通地面战兵',()=>{
  const {s,h,t,a,b,add,promote,order,opp,E,log}=field();
  const side=add('ranged',22),enemy=add('melee',21,24,opp);
  add('worker',21.5);add('flyer',21.4);
  const hero=add('melee',21.3);promote(hero);promote(h);
  assert.equal(s.plumePartner(h,t,b),a);
  assert.equal(order(h,'attack',{target:enemy.id}),'');
  assert.equal(s.plumePreview(h,b),side);E();assert.equal(side.plume.source,h.id);
  assert.equal(log().partner,side.type);
  for(const mode of ['other','alone']){
    const f=field();f.promote(f.h);
    if(mode==='other'){f.s._remove(f.t);f.add('worker',27,24,f.opp)}
    else f.s._remove(f.a);
    f.E();assert.equal(f.log().mode,mode);assert.equal(f.s.plumes.length,0);
  }
});
test('十二帧预警结束才追击，仍消耗剑灵自己的普攻间隔，穿护体、剑意长生、金元素均按实算',()=>{
  for(const team of [0,1]){
    const {s,h,t,a,Q,E,step,strike,log,promote}=field(team);
    s.players[team].tech.forge=2;promote(h);h.attackCd=.4;
    Q();E();assert.equal(h.cd,10);assert.equal(h.advancedCd,28);assert.equal(h.fury,.38);
    t.hp=t.maxHp=600;step(11);strike();
    assert.equal(log().count,0);step(1);
    s._guard(t,{power:.5,duration:3});h.attackCd=.2;
    const cd=h.cd,ult=h.advancedCd,interval=s.attackInterval(h,DATA.races[2].defs.warden);
    const before=t.hp,main=strike();
    assert.equal(before-t.hp-main,22);assert.equal(log().count,1);assert.equal(log().amount,22);
    assert.ok(Math.abs(h.attackCd-interval-.2)<1e-6);
    assert.equal(h.cd,cd-2);assert.equal(h.advancedCd,ult-1);
    assert.ok(t.elementMarks['金']);assert.equal(a.plume.used,1);
    strike();assert.equal(log().count,1);
    step(20);strike();assert.equal(a.plume,null);assert.equal(log().count,2);assert.equal(log().mode,'full');
    assert.equal(log().swings.length,2);
  }
});
test('边撤边追剑不改移动命令，目标贴身、隐入雾中、超九格或飞行时保留剑数',()=>{
  for(const mode of ['run','near','fog','far','air','worker','edge','finish']){
    const {s,h,t,a,add,strike,order,log,opp}=live();
    h.attackCd=0;
    if(mode==='run')order(h,'move',{x:21,y:24});
    if(mode==='near')t.x=25.9;
    if(mode==='fog')s.visible=()=>false;
    if(mode==='far'||mode==='edge'){t.x=mode==='far'?33.01:33;a.x=29}
    if(mode==='finish')t.hp=1;
    if(mode==='air'||mode==='worker')strike(a,add(mode==='air'?'flyer':'worker',27,25,opp));
    else strike();
    assert.equal(log().count,mode==='run'||mode==='edge'?1:0,mode);
    if(mode==='run')assert.equal(h.order.type,'move');
  }
});
test('寄剑不延长自身普攻射程，隔墙、距离、晋升、死亡和到时立即断开',()=>{
  for(const mode of ['wall','range','promote','broken','lost','expired']){
    const {s,h,t,a,promote,log,step}=live();
    assert.equal(s.attackRange(h),1.6);
    if(mode==='range'){a.x=30.5;step(1);assert.ok(a.plume);a.x+=.05;step(1)}
    if(mode==='wall'){s.grid.cells[24*s.map.w+25]=1;step(1)}
    if(mode==='promote')promote(a);
    if(mode==='broken')s._remove(a);
    if(mode==='lost')s._remove(h);
    if(mode==='expired'){step(87);assert.ok(a.plume);step(1)}
    assert.equal(log().mode,mode==='promote'?'broken':mode,mode);assert.equal(a.plume,null,mode);
  }
});
test('自动与电脑跳过孤身工人，手动仍可使用，不能借雾内目标寄剑',()=>{
  const {s,h,t,a,promote,b,add,opp,E,log}=field();
  const bot=new Bot(s,h.team,2,'auto');
  promote(h);const worker=add('worker',26,23,opp);
  s.visible=(team,x,y)=>x!==t.x;
  assert.equal(bot.useful(h,b,[worker,t]),false);
  assert.equal(s.plumePreview(h,b),null);h.autoE=true;s._autoCast(h);assert.equal(h.advancedCd,0);
  E();assert.equal(log().mode,'other');assert.ok(!a.plume);
});
test('困难灵族逐鹿固守在无威胁时推迟首塔，其余模式、族与警报不变',()=>{
  for(const [race,level,war,alarm,air,seconds,tower] of [
    [2,2,true,false,false,21,false],[2,2,true,false,false,42,true],
    [2,2,true,true,false,8,true],[2,2,true,false,true,12,true],
    [2,2,false,false,false,21,true],[1,2,true,false,false,21,true],[2,3,true,false,false,21,true]]){
    const sim=new Sim({map:Terrain.maps()[0],races:[race,0],conquest:war,fog:true});
    const bot=new Bot(sim,0,level,'fort');bot.step();bot.player.cap=40;bot.alarm=alarm;bot.airThreat=air;
    for(let i=0;i<seconds*20;i++)sim.step();
    const count={tower:0,house:1,barracks:1};
    assert.equal(bot.nextBuilding(count,()=>true)==='tower',tower,[race,level,war,seconds].join('/'));
  }
});
