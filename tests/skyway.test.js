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
  const h=add('flyer',24),e=DATA.races[0].defs.flyer.advanced;
  const step=n=>{while(n-->0)s.step()};
  const E=()=>assert.equal(order(h,'advanced'),'');
  const Q=()=>assert.equal(order(h,'skill'),'');
  const report=()=>ledger.records.get(h.id);
  const log=()=>report().tactics.at(-1);
  return {s,h,e,ledger,team,opp,order,add,promote,E,Q,step,report,log};
}

test('云楼舟只能向可见敌军分击，火引只给受创且存活的主目标，不增加视野',()=>{
  const {s,h,opp,add,Q,order,report}=field(0,0);
  const a=add('heavy',29,24,opp),b=add('ranged',29.6,24.7,opp),c=add('ranged',29,23,opp);
  const visible=s.visible.bind(s);
  s.visible=(k,x,y)=>x!==b.x&&visible(k,x,y);
  s._strike(h,a,DATA.races[0].defs.flyer);
  assert.equal(b.hp,b.maxHp);assert.ok(c.hp<c.maxHp);
  order(h,'attack',{target:a.id});Q();
  assert.equal(a.emberUntil,4);assert.equal(c.emberUntil,undefined);assert.equal(b.hp,b.maxHp);
  assert.equal(report().embers[0].target,a.id);
  s.visible=()=>false;
  assert.ok(order(h,'skill'));
  h.cd=0;assert.ok(order(h,'skill'));
  s.visible=visible;a.hp=1;h.cd=0;Q();assert.equal(report().embers.length,1);
});

test('首舟或普通搭档的火引在 3.95 秒可延长航线，4 秒失效，斥候破云与火引只延一次',()=>{
  for(const mode of ['none','partner','expire','beacon','both']){
    const {s,h,team,opp,add,order,E,step,promote,ledger,log}=field(0,0);
    const ordinary=add('flyer',25,25),a=add('warden',29,24,opp),r=add('ranged',32,24,opp);
    promote(h);
    order(h,'attack',{target:a.id});
    if(!['none','beacon'].includes(mode)){
      order(ordinary,'attack',{target:a.id});assert.equal(order(ordinary,'skill'),'');
      step(mode==='expire'?80:79);
    }
    if(['beacon','both'].includes(mode)){
      const scout=add('seeker',27,25,team);
      order(scout,'attack',{target:a.id});assert.equal(order(scout,'skill'),'');assert.ok(a.beaconTime>0);
    }
    E();
    const extended=!['expire','none'].includes(mode);
    const path=s.skyways[0];
    assert.ok(Math.abs(Math.hypot(path.ex-path.ux,path.ey-path.uy)-(extended?3:0))<1e-7);
    assert.equal(log().guide,!extended?'':mode==='partner'?'火引':'破云');
    if(mode==='partner')assert.equal(ledger.records.get(ordinary.id).embers[0].used,3.95);
    step(22);
    assert.equal(log().count,extended?1:0);assert.equal(s.attackRange(r),extended?3:6.8);
  }
});

test('横云固定在施法原位，右键优先于楼房，不追击目标，走出预警可躲过',()=>{
  for(const team of [0,1]){
    const {s,h,opp,add,promote,order,E,step,log}=field(team,0);
    const a=add('flyer',30,24,opp),tower=add('tower',26,21,opp),r=add('ranged',28,24,opp);
    promote(h);order(h,'attack',{target:a.id});E();
    assert.ok(a.hp<a.maxHp);assert.equal(tower.hp,tower.maxHp);
    assert.equal(log().primary,a.id);assert.equal(h.advancedCd,36);
    order(a,'move',{x:30,y:29});order(h,'move',{x:24,y:29});
    step(21);assert.equal(s.skyways[0].ey,24);assert.equal(s.attackRange(r),6.8);
    step(1);assert.equal(s.skyways.length,0);assert.equal(log().count,1);
    assert.equal(log().targets[0].id,r.id);assert.equal(s.attackRange(a),5.25);
    assert.equal(s.attackRange(r),3);assert.equal(r.order.type,'hold');
    assert.equal(s.attackRange(tower),7.8);
    step(51);assert.equal(s.attackRange(r),3);step(1);assert.equal(s.attackRange(r),6.8);
  }
});

test('横云仅压制线内可见远程战兵，限三人，先近落点，隐藏目标、近战和建筑不占位',()=>{
  const {s,h,opp,add,promote,order,E,step,log}=field(0,0);
  const tower=add('tower',30,24,opp),far=add('ranged',25,24,opp);
  const a=add('ranged',30,25.2,opp),b=add('flyer',28,24,opp),c=add('ranged',27,24,opp);
  const hidden=add('sage',29,24,opp),outside=add('ranged',28,25.21,opp),m=add('melee',26,24,opp);
  promote(h);order(h,'attack',{target:tower.id});E();
  s.visible=(k,x,y)=>x!==hidden.x||y!==hidden.y;step(22);
  assert.deepEqual(log().targets.map(x=>x.id),[a.id,b.id,c.id]);
  for(const t of [tower,far,hidden,outside,m])assert.equal(t.skyUntil,undefined);
});

test('压制只缩普攻射程，驻守者不追，技能仍能释放，预警前后阵亡分别处理',()=>{
  for(const early of [true,false]){
    const {s,h,opp,add,promote,order,E,step,log}=field(0,0);
    const r=add('ranged',29,24,opp),other=add('heavy',25,24);
    promote(h);order(h,'attack',{target:r.id});E();step(early?21:22);
    s._damage(r,h,10000);step(1);assert.equal(log().mode,early?'lost':'cut');
    r.attackCd=0;r.focus=other.id;
    const hp=other.hp;step(2);assert.equal(r.x,29);
    assert.equal(other.hp===hp,!early);
    assert.equal(order(r,'skill'),'');assert.ok(other.hp<hp);
  }
});

test('云帆掩护避开工人与强护体，普通战兵优先，齐射仍可照顾其他英雄',()=>{
  const {h,opp,add,promote,E}=field();
  const worker=add('worker',24,23),shield=add('melee',24,25),ally=add('ranged',25,24);
  const a=add('ranged',26,25),b=add('mage',23,21);
  shield.guard=.32;shield.guardTime=.3;add('tower',29,24,opp);
  promote(h);promote(ally);E();
  for(const t of [a,b,h]){assert.equal(t.guardTime,4);assert.equal(t.guard,.24)}
  assert.equal(shield.guard,.32);assert.equal(ally.guardTime,0);assert.equal(worker.guardTime,0);
  assert.ok(ally.attackCd<100);
});

test('自动和电脑不为孤工、房子或单独残兵开大，手动点名仍有效，电脑只选可见航线',()=>{
  const {s,h,e,opp,add,promote,order,E,log}=field(0,0);
  const worker=add('worker',28,24,opp),house=add('house',27,27,opp),m=add('melee',27,24,opp);m.hp=5;
  const bot=new Bot(s,0,2);promote(h);
  assert.ok(s._cast(h,'advanced',true));assert.ok(!bot.useful(h,e,[m,house,worker]));
  const a=add('heavy',29,24,opp),b=add('flyer',28,24.8,opp);
  assert.ok(bot.useful(h,e,[a,b]));
  order(h,'attack',{target:m.id});assert.equal(s.skyTarget(h,e),m);
  bot.aim(h,e,[a,b,m]);assert.ok([a.id,b.id].includes(h.order.target));
  s.visible=()=>false;
  assert.equal(bot.useful(h,e,[a,b]),false);assert.equal(s.skyTarget(h,e),null);
  s.visible=()=>true;order(h,'attack',{target:worker.id});E();assert.equal(log().primary,worker.id);
});
