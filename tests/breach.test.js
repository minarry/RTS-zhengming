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
  const h=add('heavy',24),e=DATA.races[0].defs.heavy.advanced;
  const step=n=>{while(n-->0)s.step()};
  const E=()=>assert.equal(order(h,'advanced'),'');
  const Q=()=>assert.equal(order(h,'skill'),'');
  const report=()=>ledger.records.get(h.id);
  const log=()=>report().tactics.at(-1);
  return {s,h,e,ledger,team,opp,order,add,promote,E,Q,step,report,log};
}

test('破城机普攻只溅到可见地面部队，含左右两侧 2.1 格边界',()=>{
  for(const dir of [-1,1]){
    const {s,h,opp,add}=field();
    const a=add('melee',30,24,opp),edge=add('melee',30+dir*2.1,24,opp);
    const hidden=add('ranged',30,25,opp),air=add('flyer',30,23,opp),far=add('melee',30,26.1001,opp);
    s.visible=(team,x,y)=>y!==25;
    s._strike(h,a,DATA.races[0].defs.heavy);
    assert.ok(a.hp<a.maxHp&&edge.hp<edge.maxHp);
    for(const t of [hidden,air,far])assert.equal(t.hp,t.maxHp);
  }
});
test('叩关点名可救阵，未点和自动先打建筑，9.45 格以内，迷雾不选',()=>{
  for(const mode of ['unit','auto','plain','fog','out']){
    const {s,h,opp,add,order,Q}=field();
    const a=add('tower',32,24,opp),t=add('melee',33.45,24,opp);
    if(mode!=='plain')order(h,'attack',{target:t.id});
    if(mode==='out')t.x+=.001;
    if(mode==='fog')s.visible=(k,x)=>x!==t.x;
    if(mode==='auto')assert.equal(s._cast(h,'skill',true),'');else Q();
    assert.equal(t.hp<t.maxHp,mode==='unit');assert.equal(a.hp<a.maxHp,mode!=='unit');
  }
});
test('叩关未点名搜索也包含建筑与部队的 9.45 格双侧边界，不选越界目标',()=>{
  for(const x of [16,24,32,48])for(const dir of [-1,1])for(const kind of ['tower','melee'])for(const auto of [false,true]){
    const {s,h,opp,add}=field();h.x=x;
    const t=add(kind,x+dir*9.4501,24,opp);t.hp=20;
    assert.ok(s._cast(h,'skill',auto));assert.equal(h.cd,0);
    t.x=x+dir*9.45;assert.equal(s._cast(h,'skill',auto),'');assert.ok(t.hp<=0);
  }
});
test('断援落点固定。第 16 帧起拦住两名地面敌人，不能反复压同一个人',()=>{
  for(const team of [0,1]){
    const {s,h,add,opp,order,promote,step,E,log}=field(team);
    const a=add('melee',32,26),t=add('melee',32,24,opp);
    promote(h);order(h,'attack',{target:t.id});E();
    const b=add('melee',35,24,opp),c=add('melee',34,24,opp);
    step(15);assert.ok(!s._delayShot(t,a));step(1);
    assert.equal(s._delayShot(t,a),true);assert.equal(t.attackCd,2.2);
    assert.ok(!s._delayShot(t,a));t.x=33;
    b.x=35.00001;assert.ok(!s._delayShot(b,a));b.x=35;
    assert.equal(s._delayShot(b,a),true);assert.ok(!s._delayShot(c,a));
    assert.equal(log().count,2);assert.equal(log().amount,4.4);
    assert.deepEqual(log().targets.map(v=>v.id),[t.id,b.id]);step(1);assert.equal(s.breaches.length,0);
  }
});
test('真实普攻延后一次，既不造成当次伤害也不重置行军指令',()=>{
  const {s,h,opp,add,promote,E,step,order,log}=field();
  const a=add('melee',31),t=add('melee',32,24,opp);
  promote(h);E();order(t,'attack',{target:a.id});step(15);t.attackCd=0;step(1);
  assert.equal(a.hp,a.maxHp);assert.equal(t.order.target,a.id);assert.equal(log().count,1);
  step(43);assert.equal(a.hp,a.maxHp);step(2);assert.ok(a.hp<a.maxHp);assert.equal(log().count,1);
});
test('飞兵、英雄诱攻、工人、视野与离开落点能避开断援，敌地面英雄也能被拦',()=>{
  const {s,h,opp,add,promote,E,step}=field(),t=add('melee',31,24,opp);
  const a=add('ranged',28),b=add('flyer',29),c=add('worker',26);
  const f=add('flyer',31,23,opp);
  promote(h);promote(t);E();step(16);
  for(const u of [b,c,h])assert.ok(!s._delayShot(t,u));
  assert.ok(!s._delayShot(f,a));
  s.visible=()=>false;assert.ok(!s._delayShot(t,a));s.visible=()=>true;
  t.x=34.1;assert.ok(!s._delayShot(t,a));t.x=34;assert.ok(s._delayShot(t,a));
});
test('封垒需要普通地面兵主击目标楼，停止常规维修和射击，生产照常运转',()=>{
  for(const type of ['tower','barracks']){
    const {s,h,opp,add,promote,order,E,step,log}=field();
    const t=add(type,32,24,opp),w=add('worker',32,24+t.radius+0.6,opp);
    const a=add('ranged',28);
    if(type==='barracks')assert.equal(order(t,'train',{what:'melee'}),'');
    promote(h);order(h,'attack',{target:t.id});E();
    step(15);s._stopRepair(a,t);assert.ok(!t.breachUntil);step(1);
    s._stopRepair(h,t);s._stopRepair(add('flyer',28,21),t);assert.ok(!t.breachUntil);
    t.attackCd=0;s._strike(a,t,DATA.races[0].defs.ranged);
    assert.equal(log().mode,'lock');assert.equal(log().guide,'ranged');assert.equal(log().count,1);
    if(type==='tower')assert.equal(t.attackCd,4);
    assert.equal(t.breachUntil,4.8);w.order={type:'build',target:t.id};w.work=0;
    const hp=t.hp;a.attackCd=100;step(79);
    assert.equal(t.hp,hp);assert.equal(w.work,0);
    if(type==='barracks')assert.ok(t.queue[0].progress>.3);
    step(10);assert.ok(t.hp>hp);
  }
});
test('已倒的楼、未完工目标、重楼阵亡、超时都不能补触发',()=>{
  for(const mode of ['gone','building','lost','expire']){
    const {s,h,opp,add,promote,order,E,step,log}=field(),a=add('melee',28),b=add('tower',31,24,opp);
    promote(h);order(h,'attack',{target:b.id});E();
    if(mode==='gone')s._damage(h,b,10000);
    if(mode==='lost')s._damage(b,h,10000);
    if(mode==='building')b.progress=.5;
    step(mode==='expire'?120:16);s._stopRepair(a,b);assert.ok(!b.breachUntil);
    if(mode==='building')step(104);assert.equal(log().mode,mode==='building'?'expire':mode);assert.equal(log().count,0);
  }
});
test('自动和电脑不为单工、守兽交大，对手不能通过迷雾诱导选点，手动可以点工人',()=>{
  const {s,h,e,opp,add,order,promote,E}=field(),w=add('worker',29,24,opp);
  const b=new Bot(s,0,2),tower=add('tower',34,24,opp);
  promote(h);order(h,'attack',{target:w.id});
  s.visible=(k,x)=>x!==34;assert.equal(s.breachTarget(h,e,true),null);
  assert.equal(b.useful(h,e,[w,tower]),false);assert.ok(s._cast(h,'advanced',true));
  s.visible=()=>true;assert.equal(b.useful(h,e,[w,tower]),true);
  assert.equal(s.breachTarget(h,e,true),tower);assert.equal(s.breachTarget(h,e),w);
  E();assert.ok(w.hp<w.maxHp);assert.equal(tower.hp,tower.maxHp);
});
