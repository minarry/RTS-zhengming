'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);
function field(team=0,enemyRace=0){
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
  const h=add('flyer',24),e=DATA.races[2].defs.flyer.advanced;
  const step=n=>{while(n-->0)s.step()};
  const E=()=>assert.equal(order(h,'advanced'),'');
  const Q=()=>assert.equal(order(h,'skill'),'');
  const report=()=>ledger.records.get(h.id);
  const log=()=>report().tactics.at(-1);
  return {s,h,e,ledger,team,opp,order,add,promote,E,Q,step,report,log};
}

test('云潮溅射只及可见敌军，普攻、鲸歌、倒悬命中边界取闭区间',()=>{
  for(const d of [-1,1]){
    const {s,h,add,opp,E,Q,promote}=field();
    const a=add('melee',24+d*5.8,24,opp),b=add('ranged',a.x,26.3,opp),c=add('ranged',a.x,21.7,opp);
    const edge=add('heavy',24+d*4.2);edge.hp-=32;
    const far=add('heavy',24+d*4.201);far.hp-=32;
    s.visible=(k,x,y)=>y>=24;
    s._strike(h,a,DATA.races[2].defs.flyer);
    assert.ok(b.hp<b.maxHp&&c.hp===c.maxHp);
    Q();assert.equal(edge.hp,edge.maxHp-9);assert.equal(far.hp,far.maxHp-32);
    promote(h);const old=b.hp;b.y=26.4;E();
    assert.ok(b.hp<old&&c.hp===c.maxHp);
  }
});
test('先在后排唱，再按E。借歌随普通兵移动，冷却按星宗结算且不能重用',()=>{
  for(const k of [0,1]){
    const {s,h,add,opp,team,promote,step,E,Q,log,order,report}=field(k);
    const t=add('melee',29,24,opp),a=add('melee',29,25),back=add('ranged',23),b=add('ranged',35,28);
    promote(h);s.players[team].tech.shrine=1;
    back.hp-=40;Q();assert.equal(h.cd,18.72);
    E();assert.equal(h.wake.ally,a.id);assert.ok(Math.abs(h.cd-15.72)<1e-6);
    step(19);assert.ok(order(h,'skill'));
    step(1);h.x=18;a.x=35;a.y=26;a.hp-=33;b.hp-=25;
    const left=h.cd,prev=back.hp,missing=a.hp,heal=report().healing;Q();
    assert.ok(Math.abs(h.cd-left-18.72)<1e-6);
    assert.equal(back.hp,prev);assert.equal(a.hp,missing+23);assert.equal(b.hp,b.maxHp-2);
    assert.equal(log().mode,'sung');assert.equal(log().count,2);assert.equal(log().extra,left);
    assert.equal(report().healing-heal,46);assert.ok(order(h,'skill'));assert.equal(s.wakes.length,0);
  }
});
test('接歌兵阵亡、晋升或天舟阵亡即止，超时不透支，稳定优先选最近普通地面战兵',()=>{
  for(const mode of ['broken','promote','lost','expire']){
    const {s,h,add,opp,step,promote,log,E}=field();
    const t=add('melee',29,24,opp),a=add('melee',29,27);
    add('worker',29,25);add('flyer',29,26);add('vanguard',29,28);
    promote(h);h.cd=14;E();step(2);
    assert.equal(h.wake.ally,a.id);
    if(mode==='promote')promote(a);
    else if(mode==='expire')step(118);
    else s._damage(t,mode==='lost'?h:a,9999);
    assert.equal(log().mode,mode);assert.equal(s.wakes.length,0);assert.ok(h.cd<=14);
  }
});
test('无人接歌时天舟仍可直接轰击，自动不向单个工人交大，指定远处兵可改接歌者',()=>{
  const {s,h,add,opp,promote,E,Q,order,log}=field();
  const u=add('worker',28,24,opp);promote(h);
  assert.ok(s._cast(h,'advanced',true));E();assert.equal(log().mode,'alone');
  h.hp-=30;Q();assert.equal(h.hp,h.maxHp-7);
  const a=add('melee',28,26),b=add('melee',20,26),x=add('ranged',20,24,opp);
  h.advancedCd=0;order(h,'attack',{target:x.id});E();assert.equal(h.wake.ally,b.id);
  assert.notEqual(h.wake.ally,a.id);
});
test('双自动不为擦伤借歌，接歌侧队友重伤后移动中仍可接唱，禁法不偷用',()=>{
  const {s,h,opp,add,step,promote,log}=field();
  const t=add('melee',29,24,opp),a=add('melee',29,26);
  promote(h);h.autoQ=h.autoE=true;h.cd=16;
  s._autoCast(h);assert.equal(h.wake.ally,a.id);
  a.hp-=5;h.order={type:'move',x:11,y:22};step(31);
  assert.equal(log().mode,'start');
  h.silenceTime=1;a.hp=32;step(10);assert.equal(log().mode,'start');
  h.silenceTime=0;const before=a.hp;s._autoCast(h);
  assert.equal(log().mode,'sung');assert.equal(a.hp-before,23);
  assert.ok(h.cd>36&&h.order.type==='move');
});
test('借歌不直接追加恢复。Q 已就绪仍需起调，满血失败不占接唱机会，未透支时按原冷却',()=>{
  const {s,h,add,opp,step,promote,log,Q,E,order}=field();
  add('heavy',29,24,opp);const a=add('heavy',29,27);promote(h);E();
  assert.equal(s.songDelay(h),1);assert.match(order(h,'skill'),/起调/);
  step(21);assert.equal(s.songDelay(h),0);assert.ok(order(h,'skill'));
  assert.equal(log().mode,'start');step(98);a.hp-=9;Q();
  assert.equal(h.cd,24);assert.equal(log().amount,9);assert.equal(log().extra,0);
});
test('自动、电脑和手动不借迷雾选落点。电脑选看得见的接歌对象，Q 可在冷却中响应',()=>{
  for(const team of [0,1]){
    const {s,h,e,opp,add,step,promote,log,order}=field(team);
    const x=add('melee',29,24,opp),a=add('melee',29,27),w=add('worker',21,24,opp);
    promote(h);h.cd=15;order(h,'attack',{target:w.id});
    const bot=new Bot(s,team,2);
    s.visible=(k,x)=>k!==team||x<28;
    assert.equal(s.wakeTarget(h,e,true),null);assert.equal(bot.useful(h,e,[x,w]),false);
    assert.ok(s._cast(h,'advanced',true));
    s.visible=()=>true;assert.ok(bot.useful(h,e,[x,w]));bot.aim(h,e,[x,w]);
    assert.equal(h.order.target,x.id);assert.equal(s._cast(h,'advanced',true),'');
    a.hp=30;step(21);
    bot.army=[h];bot.workers=[];bot.coordinatedCast([]);
    assert.equal(log().mode,'sung');assert.equal(log().amount,23);
  }
});
test('Q 原冷却在接歌期间继续走，早按和晚按的下一次可用时刻相同',()=>{
  const due=[];
  for(const n of [20,80]){
    const {s,h,opp,add,step,promote,Q,E}=field();
    const a=add('melee',29,25);add('melee',29,24,opp);promote(h);
    h.hp-=30;a.hp-=33;Q();E();step(n);Q();
    while(h.cd&&s.tick<1000)step(1);
    due.push(s.time);
  }
  assert.deepEqual(due,[48,48]);
});
