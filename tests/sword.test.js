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
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};u.attackCd=100;return u;
  }
  const order=(a,type,extra={})=>s.command(a.team,{type,ids:[a.id],...extra});
  const promote=a=>{s._xp(a,280);assert.equal(order(a,'promote'),'')};
  const h=add('melee',24),t=add('ranged',27,24,opp),a=add('ranged',25,26);
  promote(h);
  function E(u=t){assert.equal(order(h,'attack',{target:u.id}),'');assert.equal(order(h,'advanced'),'');order(h,'hold');h.attackCd=100}
  const step=n=>{for(let i=0;i<n;i++)s.step()};
  const hit=(u=t,v=a)=>s._strike(u,v,Affinity.unit(u));
  return {h,t,a,s,team,opp,ledger,add,order,promote,E,hit,step};
}
test('长虹右键指定合法目标，伤害先结算，再破现有护体，隐藏护体不回弹，新护体有效',()=>{
  for(const team of [0,1]){
    const {h,t,s,add,E,step,opp}=field(team);
    const other=add('melee',24,25,opp);other.hp=7;
    s._buff(t,'guard',.24,8);s._buff(t,'guard',.6,2);
    s._buff(t,'fury',.1,8);s._buff(t,'fury',.3,2);
    const dmg=Affinity.amount(Affinity.unit(h).advanced.parts,Affinity.unit(t),t);
    E();assert.equal(other.hp,7);
    assert.equal(t.maxHp-t.hp,Math.round(dmg*.4));
    assert.equal(t.guardTime,0);assert.equal(t.rainbow.stripped,2);
    assert.equal(t.rainbow.source,h.id);assert.equal(h.advancedCd,32);
    step(41);assert.equal(t.guardTime,0);assert.equal(t.fury,.1);
    s._buff(t,'guard',.35,2);assert.equal(t.guardTime,2);
  }
});
test('四成生命临界值按命中前判断，双倍斩击和击杀不施加问剑',()=>{
  for(const pct of [.399,.4]){
    const {t,E}=field();t.maxHp=1000;t.hp=pct*1000;
    sGuard(t);E();assert.equal(!!t.rainbow,pct===.4);assert.equal(!!t.guardTime,pct<.4);
    if(pct<.4)assert.ok(399-t.hp>65);
  }
  function sGuard(t){t.guardTime=1;t.guard=.05}
  const {t,E}=field();t.hp=t.maxHp=21;E();assert.equal(t.hp,0);assert.ok(!t.rainbow);
});
test('问剑预警结束后消耗两次整击，含侧棘，攻击间隔照付，战后列明受保护兵种',()=>{
  for(const side of [0,1]){
    const {s,h,t,a,hit,step,E,add,ledger}=field(side),b=add('heavy',26,26);
    E();step(11);hit();assert.ok(a.hp<a.maxHp);assert.ok(b.hp<b.maxHp);
    t.attackCd=100;step(1);const pair=[a.hp,b.hp];
    hit();assert.deepEqual([a.hp,b.hp],pair);assert.ok(t.attackCd>1);assert.equal(t.rainbow.count,1);
    t.attackCd=100;step(25);hit();assert.deepEqual([a.hp,b.hp],pair);assert.equal(t.rainbow,null);
    hit();assert.ok(a.hp<pair[0]);assert.ok(b.hp<pair[1]);
    const r=ledger.finish().teams[side].heroes.find(u=>u.id===h.id);
    assert.equal(r.tactics.length,1);assert.equal(r.tactics[0].count,2);
    assert.deepEqual(r.tactics[0].protected,['ranged','ranged']);
  }
});
test('目标可以改打英雄、工人、放战技，走出圈再回到圈内仍须遵守剩余次数',()=>{
  const {s,h,t,a,add,hit,step,E,order}=field();const w=add('worker',26,23);
  E();step(12);hit(t,h);hit(t,w);assert.ok(h.hp<h.maxHp&&w.hp<w.maxHp);
  assert.equal(t.rainbow.count,0);const hp=a.hp;
  assert.equal(order(t,'skill'),'');assert.ok(a.hp<hp);
  t.x=h.x+4.51;hit();assert.equal(t.rainbow.count,0);
  t.x=h.x+4.5;hit();assert.equal(t.rainbow.count,1);
  s._remove(h);assert.equal(t.rainbow,null);
});
test('问剑四秒准时结束，不会替其他英雄格挡',()=>{
  const {s,t,a,E,hit,promote,step}=field();promote(a);E();step(12);hit();
  assert.ok(a.hp<a.maxHp);assert.equal(t.rainbow.count,0);t.attackCd=100;step(68);
  assert.equal(s.time,4);assert.equal(t.rainbow,null);
});
test('剑仙双自动不打孤立健康单位，能保护普通兵，黑雾与移动指令有效',()=>{
  const {h,t,a,s,order}=field();const e=Affinity.unit(h).advanced;
  const bot=new Bot(s,0,2);a.x=14;
  assert.ok(s._cast(h,'advanced',true));assert.equal(bot.useful(h,e,[t]),false);
  a.x=25;assert.equal(bot.useful(h,e,[t]),true);
  s.visible=()=>false;assert.ok(s._cast(h,'advanced',true));assert.equal(bot.useful(h,e,[t]),false);
  s.visible=()=>true;order(h,'move',{x:18,y:22});assert.ok(s._cast(h,'advanced',true));
  order(h,'hold');assert.equal(s._cast(h,'advanced',true),'');assert.ok(t.rainbow);
});
test('归锋重置剑仙普攻，归剑清禁法和减战技冷却，问剑不重置其他兵的普攻',()=>{
  const {s,a,h,E}=field();s.players[0].tech.forge=1;a.silenceTime=3;a.cd=10;a.attackCd=2;
  assert.equal(s.command(0,{type:'advanced',ids:[h.id]}),'');assert.equal(h.attackCd,0);
  assert.equal(a.attackCd,2);assert.equal(a.silenceTime,0);assert.equal(a.cd,5);
});
test('剑意长生仅在主击有效时减冷却，拒马拦下时保持原冷却',()=>{
  for(const x of [28.1,28]){
    const {s,h,t,hit,add,order,promote}=field(0,0);s.players[0].tech.forge=2;
    const chief=add('melee',x,24,1);promote(chief);t.x=25.5;
    assert.equal(order(chief,'advanced'),'');
    h.cd=10;h.advancedCd=20;hit(h,t);
    assert.deepEqual([h.cd,h.advancedCd],x>28?[10,20]:[8,19]);
  }
});
test('逐鹿奇袭小队守住主力再分兵，普通难度保留原门槛，不读战争迷雾',()=>{
  for(const level of [1,2,3])for(const n of [5,9,10]){
    const s=new Sim({map:Terrain.maps()[0],races:[1,0],fog:true,conquest:true});
    const b=new Bot(s,0,level,'raid'),strategy=b.conquest;
    const units=Array.from({length:n},(_,i)=>s._spawn(0,'melee',{x:20+i,y:24},true));
    strategy.danger=()=>0;
    const [p,target]=s.war.sites;p.owner=1;p.contested=false;
    const left=strategy.split(units,[{p}],target);
    assert.equal(left.length,(level===1||n>=10)?n-3:n);
    if(level>=2){
      strategy.danger=()=>999;
      assert.equal(strategy.split(units,[{p}],target).length,n);
    }
  }
});
test('经典拖局有矿工和兵营时攒钱补战兵，开局、普通难度、逐鹿或工人不足仍能补工',()=>{
  function opening({level=2,conquest=false,time=900,workers=3,gold=60}={}){
    const sim=new Sim({map:Terrain.maps()[0],races:[2,1],fog:true,conquest});
    const b=new Bot(sim,0,level,'auto');
    let keep=workers;
    for(const u of sim.entities)if(!u.team&&!u.building&&(u.type!=='worker'||--keep<0))sim._remove(u);
    sim._cleanup();sim.time=time;sim.tick=time*20;
    const p=sim.players[0];p.res=[gold,350,140];
    const order=sim.command,trained=[];
    sim.command=function(t,c){
      const result=order.apply(this,arguments);
      if(t===0&&c.type==='train'&&!result)trained.push(c.what);
      return result;
    };
    b.step();
    return trained;
  }
  assert.ok(!opening().includes('worker'));
  for(const args of [{time:899},{level:1},{conquest:true},{workers:2},{gold:300}])
    assert.ok(opening(args).includes('worker'),JSON.stringify(args));
});
