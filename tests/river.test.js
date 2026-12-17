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
  const h=add('mage',24),t=add('ranged',29.3,24,opp),a=add('ranged',26,25);
  const E=()=>{assert.equal(order(h,'advanced'),'')};
  const step=n=>{for(let i=0;i<n;i++)s.step()};
  return {h,t,a,s,team,opp,ledger,add,order,promote,E,step};
}


const d=DATA.races[3].defs.mage,sk=d.advanced;
function prepare(team=0){
  const f=field(team),{s,h,t,a}=f;
  f.promote(h);h.attackCd=100;t.hp=t.maxHp=350;a.cd=15;
  f.log=()=>f.ledger.records.get(h.id).tactics.at(-1);
  f.fire=(victim=a,attacker=t)=>s._strike(attacker,victim,DATA.races[0].defs[attacker.type]);
  return f;
}
test('忘忧汤先找受伤普通兵的最高单项积累，只洗一人，保护时间与生效状态不动',()=>{
  const {s,h,t,a,add,order}=field();
  a.hp-=15;a.mindHits=2;a.mindTime=3;
  a.elementMarks={金:{hits:1,time:3},火:{hits:0,time:2}};
  a.slowTime=1.5;
  const b=add('melee',25);b.hp-=100;b.mindHits=1;b.mindTime=2;
  const full=add('melee',24,26);full.mindHits=2;full.mindTime=3;
  const worker=add('worker',23,25);worker.hp=1;worker.mindHits=2;worker.mindTime=3;
  t.hp-=15;t.mindHits=2;t.mindTime=1;
  assert.equal(s.mistPatient(h,d.skill).patient,a);
  assert.equal(order(h,'skill'),'');
  assert.equal(a.hp,a.maxHp);
  assert.equal(a.mindHits+a.mindTime,0);
  assert.deepEqual(a.elementMarks,{火:{hits:0,time:2}});
  assert.equal(a.slowTime,1.5);
  assert.equal(b.mindHits,1);assert.equal(worker.hp,23);
  for(const u of [full,worker,t])assert.equal(u.mindHits,2);
  assert.equal(t.hp,t.maxHp-15);
  assert.equal(h.cd,22);
});
test('洗痕留给普通战兵。不会解除已触发的失神、灼烧或降攻速',()=>{
  const {s,h,t,a,add,order,promote}=field();
  const b=add('melee',25);promote(b);b.mindHits=2;b.mindTime=4;b.hp=1;
  a.hp-=12;a.mindLock=2;a.burnTime=2;a.hexTime=2;
  a.elementMarks={水:{hits:0,time:2},木:{hits:2,time:4}};
  assert.equal(order(h,'skill'),'');
  assert.equal(b.mindHits,2);assert.equal(b.hp,23);
  assert.equal(a.mindLock+a.burnTime+a.hexTime,6);
  assert.deepEqual(a.elementMarks,{水:{hits:0,time:2}});
  s._mark(t,a,'木');assert.equal(a.elementMarks.木.hits,1);assert.equal(a.weakTime,0);
});
test('自动和电脑会在伤兵第三层之前施放，健康单位不能空开',()=>{
  const {s,h,a}=field(),ai=new Bot(s,0,2,'auto');
  ai.army=[a,h];ai.enemies=[];
  a.mindHits=2;a.mindTime=4;
  assert.notEqual(s._cast(h,'skill',true),'');assert.equal(h.cd,0);
  a.hp-=1;assert.equal(ai.useful(h,d.skill,[]),true);
  assert.equal(s._cast(h,'skill',true),'');assert.equal(a.mindHits,0);
});
test('还时两侧既保留本击，又延后下次普攻。提前再用只计一次',()=>{
  for(const k of [0,1]){
    const {s,h,a,t,E,fire,step,log,order}=prepare(k);
    a.hp=42;a.attackCd=1;
    E();assert.equal(a.hp,62);assert.ok(Math.abs(a.attackCd-.4)<1e-6);
    assert.equal(t.forget.ally,a.id);assert.equal(t.weakTime,4);
    step(12);
    const hp=a.hp;fire();assert.ok(a.hp<hp);
    assert.equal(a.cd,0);assert.equal(log().count,1);assert.equal(log().mode,'refund');
    assert.equal(log().amount,14.4);
    assert.ok(Math.abs(t.attackCd-t.attackPeriod-1.2)<1e-6);
    assert.equal(order(a,'skill'),'');assert.equal(log().recast,.6);
    const cd=a.cd;fire();assert.equal(a.cd,cd);assert.equal(t.forget,null);
    assert.equal(log().count,1);
  }
});
test('只认主目标。预警、英雄、工人和战技均不返还，改点普通兵后才结算',()=>{
  const {s,h,t,a,E,step,add,opp,fire,order,log}=prepare();
  const v=add('heavy',28,23),b=add('ranged',30,25,opp),w=add('worker',25,23);
  assert.equal(order(h,'attack',{target:t.id}),'');E();
  assert.equal(t.forget.primary,t.id);assert.ok(!b.forget);
  step(11);fire(v);assert.equal(log().mode,'mark');
  step(1);fire(h);fire(w);fire(v,b);assert.equal(log().mode,'mark');
  assert.equal(order(t,'skill'),'');assert.equal(log().mode,'mark');
  fire(v);assert.equal(log().mode,'refund');assert.equal(a.cd,0);
});
test('接灯人按原引灯名单与最长冷却锁定，其他人后来用技能不能改选',()=>{
  const {s,h,a,t,E,add,log,step,fire}=prepare();
  const b=add('melee',26);b.cd=16;
  const c=add('vanguard',25);c.cd=4;
  const outside=add('melee',19.9);outside.cd=19;
  assert.equal(s.forgetPartner(h,sk),b);E();c.cd=20;
  assert.equal(t.forget.ally,b.id);step(12);fire();
  assert.equal(b.cd,0);assert.equal(log().partner,'melee');assert.ok(a.cd>0&&c.cd>0&&outside.cd>0);
});
test('还时对机械无效，无接灯者、主击收残也不建立返还',()=>{
  for(const mode of ['alone','kill','other']){
    const {h,t,a,add,opp,E,order,log}=prepare();
    if(mode==='alone')a.cd=0;
    if(mode==='kill')t.hp=1;
    if(mode==='other'){
      const machine=add('heavy',29,25,opp);
      assert.equal(order(h,'attack',{target:machine.id}),'');
    }
    E();assert.equal(log().mode,mode);assert.equal(log().count,0);assert.ok(!t.forget);
  }
});
test('接灯兵死亡或晋升、敌人撤开等到期、冷却自然转好及任一端阵亡都可中断',()=>{
  for(const mode of ['lost','broken','hero','killed','expired','ready']){
    const {h,t,a,s,E,step,log,promote}=prepare();
    if(mode==='ready')a.cd=.3;
    E();
    if(mode==='lost')s._remove(h);
    if(mode==='killed')s._remove(t);
    if(mode==='broken')s._remove(a);
    if(mode==='hero')promote(a);
    step(mode==='expired'?80:13);
    assert.equal(log().mode,mode==='hero'?'broken':mode);
    assert.equal(log().count,0);assert.equal(s.forgets.length,0);assert.ok(!t.forget);
  }
});
test('自动在同一簇中倾向能还手的健康目标，手动命令仍然优先',()=>{
  for(const auto of [true,false]){
    const {a,h,t,add,opp,s,order}=prepare();
    const close=add('ranged',28,24,opp);
    close.hp=58;
    if(!auto)assert.equal(order(h,'attack',{target:close.id}),'');
    assert.equal(s._cast(h,'advanced',auto),'');
    const target=auto?t:close;
    assert.equal(target.forget.ally,a.id);
    assert.ok(!(auto?close:t).forget);
  }
});
test('自动断前尘考虑接灯兵与可见性，低血可以直接手动打孤军',()=>{
  const {s,h,t,a,add,opp}=prepare();
  const b=add('melee',29,26,opp);b.hp=20;
  assert.ok(s.forgetValue(h,sk,t)>s.forgetValue(h,sk,b));
  s.visible=()=>false;
  assert.equal(s.forgetValue(h,sk,t),0);
  assert.ok(s._cast(h,'advanced',true));
  s.visible=()=>true;s._remove(b);a.cd=0;
  assert.ok(s._cast(h,'advanced',true));
  assert.equal(s._cast(h,'advanced'),'');
});
