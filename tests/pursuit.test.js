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
  const h=add('flyer',24),e=DATA.races[3].defs.flyer.advanced;
  const step=n=>{while(n-->0)s.step()};
  const E=()=>assert.equal(order(h,'advanced'),'');
  const Q=()=>assert.equal(order(h,'skill'),'');
  const report=()=>ledger.records.get(h.id);
  const log=()=>report().tactics.at(-1);
  return {s,h,e,ledger,team,opp,order,add,promote,E,Q,step,report,log};
}

test('瞑目单兵等伤，已有两层金或可压进四成时出手。电脑与自动同判',()=>{
  for(const kind of ['wait','hurt','finish','break','cross','many']){
    const {s,h,opp,add}=field(),a=add('melee',28.65,24,opp),q=DATA.races[3].defs.flyer.skill;
    const bot=new Bot(s,0,2),foes=[a];
    if(kind==='hurt')h.hp=Math.floor(h.maxHp*.75);
    if(kind==='cross')a.hp=Math.ceil(a.maxHp*.4)+4;
    if(kind==='finish')a.hp=4;
    if(kind==='break')a.elementMarks={金:{hits:2,time:4}};
    if(kind==='many')foes.push(add('ranged',20,24,opp));
    assert.equal(bot.useful(h,q,foes),kind!=='wait',kind);
    assert.equal(!s._cast(h,'skill',true),kind!=='wait',kind);
    if(kind==='break')assert.ok(a.breakTime>0);
    if(kind==='hurt')assert.ok(h.hp>Math.floor(h.maxHp*.75));
    if(kind==='wait'){assert.equal(s._cast(h,'skill'),'');assert.ok(a.hp<a.maxHp)}
  }
});
test('索魂优先点名含双向边缘，拒绝超距与盲选，未点仍按最低比例收残',()=>{
  for(const dir of [-1,1]){
    const {s,h,e,opp,promote,order,add,E,log}=field(dir===1?0:1);
    const t=add('melee',24+dir*6.35,24,opp),weak=add('melee',24-dir*4,24,opp);
    weak.hp=5;promote(h);
    assert.equal(s.pursuitTarget(h,e),weak);
    order(h,'attack',{target:t.id});assert.equal(s.pursuitTarget(h,e),t);
    t.x+=dir*.001;assert.equal(s.pursuitTarget(h,e),weak);t.x-=dir*.001;
    s.visible=(k,x)=>x!==t.x;assert.equal(s.pursuitTarget(h,e),weak);s.visible=()=>true;
    E();assert.equal(weak.hp,5);assert.equal(log().target,t.id);assert.equal(t.silenceTime,1.5);
  }
});
test('幸存者留影，收残后落在附近可见地面战兵，无接应时不拉',()=>{
  const {s,h,opp,promote,order,add,E,log,step}=field();
  const t=add('melee',27,24,opp),a=add('ranged',27,27,opp);
  add('worker',27,23,opp);add('flyer',27,22,opp);add('melee',27,25,opp);
  s.visible=(k,x,y)=>y!==25;
  t.hp=2;promote(h);order(h,'attack',{target:t.id});E();assert.ok(t.hp<=0);
  assert.equal(log().primary,t.id);assert.equal(log().target,a.id);assert.equal(s.pursuits[0].y,27);
  a.x+=2;step(100);assert.equal(a.x,29);assert.equal(log().mode,'alone');
});
test('普通兵踩影，0.8 秒开始回拉一次，不追加伤害，不取消行动，不越过原位',()=>{
  for(const d of [1.399,1.4,3]){
    const {s,h,opp,promote,add,E,log,step}=field();
    const t=add('melee',28,24,opp),a=add('ranged',28,26.6);
    promote(h);E();const hp=t.hp;
    t.x=28+d;step(15);assert.equal(t.x,28+d);step(1);
    if(d<1.4){assert.equal(log().mode,'start');continue}
    assert.equal(log().mode,'return');assert.equal(log().ally,a.id);
    assert.ok(Math.abs(log().amount-Math.min(d,2.4))<1e-7);
    assert.ok(Math.abs(t.x-(28+Math.max(0,d-2.4)))<1e-7);
    assert.equal(t.hp,hp);assert.equal(t.order.type,'hold');
    t.x=30;step(5);assert.equal(t.x,30);assert.equal(s.pursuits.length,0);
  }
});
test('击落、失去视野、脱离天鸢和就地坚守都能解除威胁',()=>{
  for(const mode of ['lost','gone','broken','range','held']){
    const {s,h,opp,promote,add,E,log,step}=field();
    const t=add('melee',28,24,opp);add('melee',27);
    promote(h);E();
    if(mode==='lost')s._damage(t,h,9999);
    if(mode==='gone')s._damage(h,t,9999);
    if(mode==='broken')s.visible=()=>false;
    if(mode==='range')t.x=34.01;
    step(100);assert.equal(log().mode,mode==='range'?'broken':mode);assert.equal(s.pursuits.length,0);
  }
});
test('敌兵同处落点优先留影于移动者，其次是血量够四成者，同等取近',()=>{
  const {s,h,e,opp,add}=field();
  const t=add('flyer',27,24,opp),a=add('melee',28,24,opp),b=add('ranged',29,24,opp);
  const target=()=>s.shadowTarget(h,t,e.pursuit);
  assert.equal(target(),a);
  a.hp=Math.floor(a.maxHp*.39);assert.equal(target(),b);
  a.moving=true;assert.equal(target(),a);
  b.moving=true;assert.equal(target(),b);
  a.hp=Math.ceil(a.maxHp*.4);assert.equal(target(),a);
  assert.equal(s.shadowTarget(h,b,e.pursuit),b);
});
test('英雄、工人和空军不能踩影。人墙能阻止回拉，到五秒再踩已晚',()=>{
  for(const mode of ['hero','worker','flyer','blocked','late']){
    const {s,h,opp,promote,add,E,log,step}=field();
    const t=add('melee',28,24,opp);
    promote(h);
    if(mode==='hero')promote(add('melee',27));
    if(['worker','flyer'].includes(mode))add(mode,27);
    E();t.x+=2;
    if(mode==='blocked')add('melee',30-t.radius*2-.02);
    step(99);
    if(mode==='late')add('melee',27);
    step(1);
    assert.equal(log().mode,mode==='blocked'?'blocked':'alone',mode);
    assert.equal(log().count,0);assert.equal(t.x,30);
  }
});
test('索魂自动施放与电脑不打工人、不盲选，手动可用索魂收工人但不能留影',()=>{
  const {s,h,e,opp,promote,add,order,E,report}=field();
  const b=new Bot(s,0,2),w=add('worker',27,24,opp),t=add('melee',28,24,opp);
  t.hp=w.hp=1;promote(h);order(h,'attack',{target:w.id});
  s.visible=(k,x)=>x!==t.x;
  assert.equal(b.useful(h,e,[w,t]),false);
  assert.ok(s._cast(h,'advanced',true));assert.equal(h.advancedCd,0);
  s.visible=()=>true;
  assert.equal(b.useful(h,e,[w,t]),true);b.aim(h,e,[w,t]);
  assert.equal(h.order.target,t.id);
  order(h,'attack',{target:w.id});E();assert.ok(w.hp<=0);
  assert.equal(s.pursuits.length,0);assert.ok(!report().tactics?.length);
});
test('侦察时优先调健康的第二只普通纸鸢，保留四级老兵和唯一纸鸢',()=>{
  for(const pick of ['spare','one','hurt','novice','hero','veteran']){
    const {s,h,promote,add}=field();
    const b=new Bot(s,0,pick==='novice'?1:2),a=add('melee',22);
    b.army=[a,h,add('ranged',20),add('ranged',19)];
    if(pick!=='one'){
      const v=add('flyer',19,26);s._xp(v,280);
      b.army.push(v);
    }
    if(pick==='hurt')h.hp=10;
    if(pick==='hero')promote(h);
    if(pick==='veteran')s._xp(h,280);
    Object.assign(b,{nextScout:0,nextWave:90,wave:1,alarm:null,assembly:null});
    b.scout();
    assert.equal(b.scoutId,pick==='spare'?h.id:a.id,pick);
  }
});
test('索魂等普通地兵跟进，踩影者晋升后不能拉，自动仍会收残',()=>{
  for(const finish of [false,true]){
    const {s,h,e,opp,promote,add,step,log}=field();
    const t=add('melee',28,24,opp);promote(h);
    assert.equal(s.pursuitTarget(h,e,true),null);
    if(finish)t.hp=1;
    const a=finish?null:add('melee',27);
    assert.equal(s.pursuitTarget(h,e,true),t);
    assert.equal(s._cast(h,'advanced',true),'');
    if(finish){assert.equal(log().mode,'none');continue}
    step(5);promote(a);t.x+=2;step(95);
    assert.equal(log().mode,'alone');
  }
});
