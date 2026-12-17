'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function field(side=0,opponent=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const team=side,foe=1-side,s=new Sim({map,races:side?[opponent,1]:[1,opponent],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};
    u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const cmd=(u,type)=>s.command(u.team,{type,ids:[u.id]});
  const hero=u=>{s._xp(u,280);assert.equal(cmd(u,'promote'),'')};
  const h=add('titan',24),d=DATA.races[1].defs.titan;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move};
}

test('追猎分队在 0.65 秒起传啸，两侧对称，全部分队共用一次禁法',()=>{
  for(const side of [0,1]){
    const {s,h,add,foe,cast,step,hero,log}=field(side);hero(h);
    const a=add('melee',27),b=add('flyer',21),v=add('mage',30,24,foe),w=add('sage',18,24,foe);
    const worker=add('worker',22,22);
    cast();assert.equal(h.advancedCd,33);assert.equal(h.fury,.49);
    assert.equal(a.surgeTime,4);assert.equal(a.furyTime,6);assert.equal(worker.furyTime,0);
    assert.equal(log().mode,'start');assert.deepEqual(log().targets,[]);
    assert.deepEqual(log().riders.sort(),[a.id,b.id].sort());
    step(12);assert.equal(v.silenceTime+w.silenceTime,0);
    step(1);assert.equal(v.silenceTime+w.silenceTime,2);
    assert.equal(log().mode,'relay');assert.equal(log().count,1);assert.equal(log().amount,2);
    assert.equal(s.eclipses.length,0);step(70);assert.equal(log().count,1);
  }
});

test('贴身吞声先点名再压制施法者，忽略工人、雾中部队与建筑，不重复传啸',()=>{
  const {s,h,hero,add,cast,log,foe}=field();hero(h);
  const worker=add('worker',23,24,foe),v=add('mage',22,24,foe),
    pinned=add('melee',28,24,foe),t=add('ranged',23,22,foe),
    already=add('heavy',25,24,foe),fog=add('sage',26,24,foe);
  add('melee',27,25);already.silenceTime=3;
  h.order={type:'attack',target:pinned.id};
  s.visible=(k,x)=>k!==h.team||x!==fog.x;
  cast();assert.equal(log().mode,'near');assert.equal(log().count,3);
  assert.deepEqual([pinned,t,v,already,fog,worker].map(u=>u.silenceTime),[2,2,2,3,0,0]);
  assert.equal(s.eclipses.length,0);
});

test('接力资格锁定在实际追猎名单，扩围与大招攻速独立，晋升后失效',()=>{
  for(const rank of [1,2]){
    const {s,h,hero,cast,add,foe,step,log}=field();hero(h);s.players[0].tech.forge=rank;
    const runner=add('flyer',29),v=add('mage',31,24,foe);
    cast();assert.equal(log().mode,rank===1?'none':'start');
    assert.equal(runner.furyTime,rank===1?0:4);
    add('melee',29);hero(runner);step(20);
    assert.equal(v.silenceTime,0);assert.equal(log().mode,rank===1?'none':'empty');
  }
});

test('传啸只在可见时命中，四秒最后一步仍可接，撤离和失去视野可避开',()=>{
  for(const action of ['hide','retreat','last','normal']){
    const {s,h,hero,add,foe,step,cast,log}=field();hero(h);add('warden',27);
    const v=add(action==='normal'?'ranged':'mage',30,24,foe);
    s.visible=(team,x)=>x!==30;cast();step(79);
    if(action==='retreat')v.x=30.0001;
    if(action!=='hide')s.visible=()=>true;
    step(1);assert.equal(log().mode,action==='last'?'relay':'expire');
    assert.equal(v.silenceTime,action==='last'?2:0);
  }
});

test('接近敌方非施法兵种的英雄也能传啸，禁法只记录实际延长',()=>{
  const {s,h,hero,add,foe,cast,step,log}=field();hero(h);add('melee',27);
  const t=add('ranged',30,24,foe);hero(t);t.silenceTime=1.65;cast();step(13);
  assert.equal(log().mode,'relay');assert.ok(Math.abs(log().amount-1)<1e-8);
});

test('兽皇提前倒下中断，普通兵保留攻速与追猎',()=>{
  const {s,h,hero,add,foe,cast,step,log}=field();hero(h);
  const a=add('melee',27),v=add('mage',30,24,foe);cast();step(12);s._damage(v,h,5000);step(1);
  assert.equal(log().mode,'lost');assert.equal(v.silenceTime,0);assert.ok(a.furyTime>5);
  assert.ok(a.surgeTime>3);assert.equal(s.eclipses.length,0);assert.equal(s.players[0].heroCooldowns.length,1);
});

test('普通天狗共享目标的三秒禁法间隔，不缩短更长禁法，伤害被转移不挂禁法',()=>{
  const {s,h,add,foe,step,d}=field(),a=add('titan',24,23),v=add('titan',26,24,foe);
  s._strike(h,v,d);h.attackCd=99;assert.equal(v.silenceTime,2);
  step(30);s._strike(a,v,d);a.attackCd=99;step(10);assert.equal(v.silenceTime,0);
  step(19);s._strike(h,v,d);assert.equal(v.silenceTime,0);h.attackCd=99;
  step(1);s._strike(h,v,d);assert.equal(v.silenceTime,2);
  const w=add('heavy',25,23,foe);w.silenceTime=4;s._strike(h,w,d);assert.equal(w.silenceTime,4);
  const untouched=add('melee',25,26,foe);s._hit=()=>10;s._strike(h,untouched,d);assert.equal(untouched.silenceTime,0);
});

test('自动吞日按取整后的半血线预判，精确边缘手动与电脑都能打',()=>{
  for(const sign of [-1,1]){
    const {s,h,foe,add,d}=field(),b=new Bot(s,0,2);h.x=36;
    const t=add('melee',36+sign*3.6001,24,foe);
    t.maxHp=254;t.hp=156;assert.ok(!b.useful(h,d.skill,[t]));assert.ok(s._cast(h,'skill',false));
    t.x=36+sign*3.6;t.hp=157;assert.ok(!b.useful(h,d.skill,[t]));assert.ok(s._cast(h,'skill',true));
    t.hp=156;t.guardTime=4;t.guard=.2;assert.ok(!b.useful(h,d.skill,[t]));
    t.guardTime=0;assert.ok(b.useful(h,d.skill,[t]));assert.equal(s._cast(h,'skill',true),'');assert.equal(t.hp,126);
  }
});

test('自动天狗啸只看可见交锋，不为孤立工人或移动指令开招',()=>{
  const {s,h,hero,add,foe,d}=field();hero(h);
  const b=new Bot(s,0,2),worker=add('worker',26,25,foe),v=add('mage',31,24,foe);
  const troop=add('melee',27);const foes=[worker,v];
  s.visible=(k,x)=>x!==31;assert.ok(!b.useful(h,d.advanced,foes));assert.ok(s._cast(h,'advanced',true));
  s.visible=()=>true;h.order={type:'move',x:29,y:25};assert.ok(!b.useful(h,d.advanced,foes));
  h.order={type:'hold'};assert.ok(b.useful(h,d.advanced,foes));assert.equal(s._cast(h,'advanced',true),'');
  assert.ok(s.eclipses[0].riders.includes(troop.id));
});
