'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);
function field(team=0,enemyRace=0){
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
  const h=add('vanguard',24),t=add('melee',28,24,opp),a=add('ranged',24,25);
  const E=()=>{assert.equal(order(h,'advanced'),'')};
  const step=n=>{for(let i=0;i<n;i++)s.step()};
  return {h,t,a,s,team,opp,ledger,add,order,promote,E,step};
}
const prep=(team=0)=>{
  const f=field(team);
  f.promote(f.h);
  f.log=()=>f.ledger.records.get(f.h.id).tactics.at(-1);
  f.bite=()=>f.s._ignite(f.h,f.t,5);
  return f;
};
test('绞缠在内圈全中，圈外只取中己方蛇毒的一人，4.6 格压线与点名有效',()=>{
  for(const side of [0,1]){
    const {s,h,t,add,opp,order}=field(side);
    const b=add('ranged',24,28.6,opp),c=add('melee',24,27.65,opp);
    s._ignite(h,t,5);s._ignite(h,b,5);
    t.hp=12;
    assert.equal(s.fangTarget(h,Affinity.unit(h).skill),t);
    h.order={type:'attack',target:b.id};
    assert.equal(order(h,'skill'),'');
    assert.equal(b.slowTime,4);assert.equal(c.slowTime,4);
    assert.equal(t.slowTime,0);assert.equal(h.cd,19);
  }
});
test('圈外需有蛇毒和视野，灼烧、其他队伍的毒、工人和飞兵不能触发',()=>{
  for(const why of ['fire','team','fog','far','worker','air','expired']){
    const {s,h,t,order}=field();
    s._ignite(h,t,why==='fire'?3:5);
    if(why==='team')t.burns[0].team=1;
    if(why==='fog')s.visible=()=>false;
    if(why==='far')t.x=28.601;
    if(why==='worker')t.type='worker';
    if(why==='air')t.air=true;
    if(why==='expired')t.burns[0].until=s.tick;
    assert.ok(order(h,'skill'),why);assert.equal(h.cd,0);
  }
});
test('吞象四成边界、指定敌军优先和视野回退',()=>{
  for(const [hp,hidden] of [[61,false],[62,false],[155,true]]){
    const {s,h,t,opp,add,E}=prep();
    t.hp=hp;const b=add('melee',24,27,opp);b.hp=21;
    h.order={type:'attack',target:t.id};
    if(hidden)s.visible=(team,x,y)=>x!==t.x;
    E();
    assert.equal(h.advancedCd,34);
    if(hidden){assert.equal(t.hp,hp);assert.equal(b.hp,0);continue}
    assert.equal(b.hp,21);assert.equal(!!t.coil,hp===62);
  }
});
test('牵猎只锁最近的普通地面战兵，后补蛇毒可在第 24 帧启动，两侧相同',()=>{
  for(const team of [0,1]){
    const {s,h,a,t,add,promote,E,step,log}=prep(team);
    a.x=24;a.y=27.5;
    add('worker',23);add('flyer',25);promote(add('melee',24,23));
    const next=add('vanguard',22,21);
    E();assert.equal(t.coil.anchor,a.id);
    step(23);assert.equal(t.x,28);s._ignite(next,t,5);
    step(1);assert.ok(t.x<28&&t.y>24);step(9);
    assert.ok(!t.coil);assert.equal(log().mode,'pull');assert.equal(log().amount,2);
    assert.equal(t.order.type,'hold');
  }
});
test('接应方向随普通兵走位改变，拖行不吞移动指令、不计作冲锋蓄力',()=>{
  for(const sign of [1,-1]){
    const {a,s,t,h,E,step,log}=prep();
    t.runUp={x:t.x,y:t.y,distance:3.5,travel:0};
    E();s._ignite(h,t,5);step(23);
    a.y=24+sign*2;
    t.order={type:'move',x:33,y:24};
    step(10);assert.equal(log().amount,2);
    assert.equal(Math.sign(t.y-24),sign);assert.equal(t.runUp.travel,0);
    const x=t.x;step(1);assert.ok(t.x>x);
  }
});
test('接应被击杀、晋升、视野丢失、解毒和过远都能中断牵猎',()=>{
  for(const why of ['lost','promote','range','fog','interrupt','clean','kill']){
    const {s,h,t,a,log,promote,E,bite,step}=prep();
    bite();E();step(20);
    if(why==='lost')s._damage(t,a,1000);
    if(why==='promote')promote(a);
    if(why==='range')a.y=30;
    if(why==='fog')s.visible=()=>false;
    if(why==='interrupt')s._damage(t,h,1000);
    if(why==='clean'){t.burnTime=0;t.burns.length=0;t.burnPower=0;}
    if(why==='kill')s._damage(a,t,1000);
    step(14);assert.equal(t.x,28);assert.ok(!t.coil);
    assert.equal(log().mode,why==='promote'?'lost':why==='fog'?'range':why);
  }
});
test('不会穿过己方或敌方挡路兵，靠近障碍即停',()=>{
  for(const k of [0,1,2]){
    const {s,a,t,bite,log,add,E,step}=prep();
    a.x=23;a.y=24;
    bite();E();
    if(k<2)add('melee',27,24,k);
    else{const old=s.grid.free.bind(s.grid);s.grid.free=(x,y)=>Math.round(x)!==27&&old(x,y)}
    step(35);
    assert.ok(log().amount<.6,log().amount+'');assert.ok(t.x>27.4);assert.ok(!t.coil);
  }
});
test('蛇君可先手或保命，健康时不浪费 E，普通 Q 可接自然射程的毒',()=>{
  for(const mode of ['hold','low','toxin','execute']){
    const {s,h,t,bite}=prep();
    const ai=new Bot(s,0,2);ai.army=[h];
    if(mode==='low'){h.hp=60;h.lastHurt=s.time}
    if(mode==='toxin')bite();
    if(mode==='execute')t.hp=55;
    h.autoQ=h.autoE=true;
    assert.equal(ai.useful(h,Affinity.unit(h).advanced,[t]),mode!=='hold');
    assert.equal(ai.useful(h,Affinity.unit(h).skill,[t]),mode==='toxin');
    s._autoCast(h);
    assert.equal(h.advancedCd,mode==='hold'?0:34);
    // Dual auto casts one spell per check. E precedes Q.
    s._autoCast(h);
    assert.equal(h.cd,mode==='toxin'?19:0);
  }
});
test('自动先判断能否在预警期补毒，接应缺位时不赌，点名优先于残血',()=>{
  for(const [age,anchor,expected] of [[.75,true,true],[.8,true,false],[.4,false,false]]){
    const {s,h,t,a,add,opp}=prep(),sk=Affinity.unit(h).advanced;
    const worker=add('worker',24,27,opp);worker.hp=4;
    t.x=h.x+3.8;h.focus=t.id;h.attackCd=age;if(!anchor)a.y+=6;
    assert.equal(s.coilTarget(h,sk),t);
    assert.equal(s.coilReady(h,sk,t),expected);
    const victim=add('ranged',25,27,opp);victim.hp=4;
    assert.equal(s.coilTarget(h,sk),victim);
    h.order={type:'attack',target:t.id};assert.equal(s.coilTarget(h,sk),t);
    h.autoE=true;s._autoCast(h);assert.equal(!!t.coil,expected);
  }
});
test('复盘把收残、首击击杀、空中目标和无人接应分开记，伤害不算拖行',()=>{
  for(const mode of ['finish','early','other','alone']){
    const {h,t,a,log,E}=prep();
    if(mode==='finish')t.hp=35;
    if(mode==='early'){t.hp=t.maxHp=30;}
    if(mode==='other')t.air=true;
    if(mode==='alone')a.y=30;
    E();assert.ok(!t.coil);assert.equal(log().mode,mode);
    assert.equal(log().count,0);assert.equal(log().amount,0);
    assert.ok(h.guardTime>0);
  }
});
test('蛇毒结算使用真实毒期，相柳和巴蛇能接力，恰好过期即脱钩',()=>{
  for(const [age,expected] of [[35,'pull'],[36,'clean']]){
    const {s,h,t,add,log,step,E}=prep();
    const ally=add('avatar',21,24);s._ignite(ally,t,5);
    step(age);E();step(34);assert.equal(log().mode,expected);assert.equal(log().partner,'ranged');
    assert.equal(s.coils.length,0);assert.equal(h.advancedCd>30,true);
  }
});
test('毕方英雄燎原的五点火伤不能接循毒绞缠或牵猎',()=>{
  const {s,h,t,add,promote,step,log,E}=prep();
  const bird=add('flyer',23);
  promote(bird);
  const burn=Affinity.unit(bird).advanced.signature;
  assert.equal(burn.action,'burn');assert.equal(burn.value,5);
  s._ignite(bird,t,burn.value);assert.equal(t.burns[0].element,'火');
  assert.equal(s.snakePoison(h,t),false);assert.ok(!s.fangTarget(h,Affinity.unit(h).skill));
  E();step(24);assert.equal(log().mode,'clean');
  s._ignite(h,t,5);assert.equal(s.snakePoison(h,t),true);
});

