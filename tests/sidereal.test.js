'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function field(side=0,opponent=1){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const team=side,foe=1-side,s=new Sim({map,races:side?[opponent,0]:[0,opponent],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};
    u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const cmd=(u,type)=>s.command(u.team,{type,ids:[u.id]});
  const hero=u=>{s._xp(u,280);assert.equal(cmd(u,'promote'),'')};
  const h=add('sage',24),d=DATA.races[0].defs.sage;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move};
}

test('两拍以国师各自所在位置结算，第一次齐射只结算一次，移星使用第二拍的队伍',()=>{
  for(const team of [0,1]){
    const {s,h,hero,add,cast,move,step,log}=field(team);
    const a=add('ranged',27),b=add('flyer',17),worker=add('worker',23,22);
    hero(h);s.players[team].tech.shrine=2;
    for(const v of [a,b,h,worker]){v.attackCd=12;v.cd=12}
    cast();assert.equal(h.advancedCd,41);assert.equal(log().mode,'start');
    assert.deepEqual(log().riders,[h.id,a.id]);
    assert.equal(a.furyTime,3);assert.equal(a.attackCd,10.8);assert.equal(a.cd,12);
    assert.equal(b.furyTime,0);assert.equal(b.attackCd,12);assert.ok(!worker.furyTime);
    assert.equal(s.effects.filter(x=>x.command).length,1);
    move(18);step(59);assert.ok(b.cd>9&&b.cd<9.1);assert.equal(log().mode,'start');
    step(1);assert.equal(log().mode,'second');assert.equal(log().extra,1);
    assert.equal(log().amount,6);assert.equal(s.sidereals.length,0);assert.equal(b.furyTime,3);
    assert.ok(Math.abs(b.attackCd-9)<1e-7);assert.ok(Math.abs(b.cd-6)<1e-7);
    assert.ok(Math.abs(a.cd-9)<1e-7);assert.equal(a.furyTime,0);
    assert.ok(!s.effects.find(x=>x.command));assert.equal(log().targets.length,2);
    step(60);assert.equal(b.furyTime,0);assert.equal(h.furyTime,0);
  }
});

test('留队连续六秒。三秒时移星只减真实冷却，忽略工人、英雄、待命者和满血建筑',()=>{
  const {s,h,add,cast,step,hero,log}=field();hero(h);
  const worker=add('worker',23),tower=add('tower',24,26),v=add('melee',24,23),wait=add('ranged',25);
  hero(v);const a=add('heavy',26,23),b=add('flyer',21);
  for(const u of [h,a,b,worker,v,tower])u.cd=10;
  b.cd=4;step(0);cast();step(59);assert.ok(a.furyTime>0);step(1);
  assert.equal(log().mode,'second');assert.equal(log().extra,0);
  assert.ok(Math.abs(log().amount-7)<1e-6);
  assert.equal(wait.cd,0);assert.equal(b.cd,0);
  for(const u of [worker,tower,v])assert.ok(Math.abs(u.cd-7)<1e-7);
  for(const u of [h,a,b,v,wait])assert.equal(u.furyTime,3);
  assert.equal(worker.furyTime,0);assert.equal(tower.furyTime,0);
  step(60);assert.equal(a.furyTime,0);
});

test('移星优先首轮之外的普通兵，距离相同按生成顺序，升英雄会让出名额',()=>{
  for(const promote of [false,true]){
    const {s,h,add,hero,cast,step,log}=field();hero(h);
    const near=add('melee',23),late1=add('ranged',30),late2=add('flyer',18),late3=add('heavy',15);
    for(const u of [near,late1,late2,late3])u.cd=12;
    cast();step(59);
    if(promote)hero(late1);
    late1.x=27;late2.x=21;late3.x=20;
    assert.deepEqual(s.siderealTargets(h,s.sidereals[0]).map(t=>t.id),promote?[late2.id,late3.id]:[late1.id,late2.id]);
    step(1);assert.equal(log().extra,3);
    assert.ok(Math.abs(near.cd-9)<1e-7);
    assert.equal(log().amount,6);
  }
});

test('第二拍只检查当时的禁法，恰好到期可换阵，定身不取消，打断不退冷却',()=>{
  for(const [left,mode] of [[.5,'second'],[.55,'silence']]){
    const {s,h,hero,cast,step,log}=field();hero(h);h.cd=12;
    cast();step(50);h.silenceTime=left;h.rootTime=2;step(10);
    assert.equal(log().mode,mode);assert.equal(log().amount,mode==='second'?3:0);
    assert.ok(Math.abs(h.advancedCd-38)<1e-7);assert.equal(h.furyTime,mode==='second'?3:0);
    assert.equal(s.sidereals.length,0);step(10);assert.equal(log().mode,mode);
  }
});

test('国师提前阵亡，第一轮正常到期，记录取消而非第二次齐射',()=>{
  const {s,h,foe,add,hero,cast,step,log}=field();hero(h);
  const a=add('ranged',26),v=add('heavy',28,25,foe);
  a.cd=11;cast();step(20);s._damage(v,h,5000);
  assert.equal(log().mode,'lost');assert.ok(a.furyTime>1.9);step(40);
  assert.equal(s.sidereals.length,0);assert.equal(a.furyTime,0);
  assert.ok(Math.abs(a.cd-8)<1e-7);assert.equal(log().targets.length,0);
  assert.equal(s.players[h.team].heroCooldowns.length,1);
});

test('换阵不会刷新更强增益，移星仍可返还冷却，重复施放被拒绝',()=>{
  const {s,h,hero,add,cast,step,cmd,log}=field();hero(h);
  const a=add('melee',25);a.cd=15;
  cast();assert.ok(cmd(h,'advanced'));assert.equal(s.sidereals.length,1);
  s._fury(a,.65,5);
  step(60);assert.equal(a.fury,.65);assert.ok(Math.abs(a.furyTime-2)<1e-7);
  assert.equal(log().targets.find(t=>t.id===a.id).boosted,false);
  assert.equal(log().amount,3);
});

test('首轮、第二轮、移星与天巡号令精确边界相互独立',()=>{
  for(const r of [4,4.4,5])for(const dx of [-1,1])for(const delta of [0,.0001]){
    const {s,h,hero,add,cast,step}=field();hero(h);s.players[0].tech.shrine=2;
    const x=24+(r+delta)*dx,a=add('ranged',x);a.cd=10;a.attackCd=11;
    cast();assert.equal(a.furyTime,r+delta<=4.4?3:0);
    assert.equal(a.attackCd,r+delta<=5?9.8:11);step(59);a.x=x;step(1);
    assert.equal(a.furyTime,r+delta<=4.4?3:0);
    assert.ok(Math.abs(a.cd-(r+delta<=4?4:7))<1e-7);
  }
});

test('自动和困难 AI 不因孤立工人、迷雾或单人提前开大，手动可以，移动不被打断',()=>{
  const {s,h,d,add,hero,cast,foe}=field();hero(h);
  const b=new Bot(s,0,2),worker=add('worker',25,25,foe),v=add('melee',27,24,foe);
  assert.equal(b.useful(h,d.advanced,[worker,v]),false);
  const a=add('ranged',26,25);
  const vis=s.visible;s.visible=(team,x)=>x!==v.x;
  assert.equal(b.useful(h,d.advanced,[worker,v]),false);assert.ok(s._cast(h,'advanced',true));
  s.visible=vis;assert.equal(b.useful(h,d.advanced,[worker,v]),true);
  h.order={type:'move',x:20,y:24};assert.ok(s._cast(h,'advanced',true));assert.equal(a.furyTime,0);
  h.order={type:'hold'};assert.equal(s._cast(h,'advanced',true),'');assert.equal(a.furyTime,3);
  const g=field();g.hero(g.h);g.cast();assert.equal(g.h.furyTime,3);
});

test('星陨点名、自动、AI、普通溅射在精确边界一致，雾中副目标免受溅射',()=>{
  for(const x of [16,24,32,42])for(const sign of [-1,1])for(const auto of [true,false]){
    const {s,h,d,foe,add}=field();h.x=x;
    const b=new Bot(s,0,2),t=add('melee',x+sign*6.9501,24,foe);
    assert.ok(s._cast(h,'skill',auto));assert.ok(!b.useful(h,d.skill,[t]));
    t.x=x+sign*6.95;const v=add('melee',t.x+sign*2.25,24,foe);
    assert.equal(b.useful(h,d.skill,[t]),true);assert.equal(s._cast(h,'skill',auto),'');
    assert.ok(v.hp<v.maxHp);v.hp=v.maxHp;v.x=t.x+sign*2;
    const vis=s.visible;s.visible=(k,xx)=>xx!==v.x;
    s._strike(h,t,d);assert.equal(v.hp,v.maxHp);
    s.visible=vis;s._strike(h,t,d);assert.ok(v.hp<v.maxHp);
  }
});
