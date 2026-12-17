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
  const h=add('titan',24),d=DATA.races[0].defs.titan;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move,ledger};
}

const pin=(s,h,t)=>assert.equal(s.command(h.team,{ids:[h.id],type:'attack',target:t.id}),'');

const strike=(s,a,t)=>s._strike(a,t,DATA.races[a.race].defs[a.type]);
test('机关人成长、晋升与明光甲、连营拔寨分别计算',()=>{
  const {s,h,d,hero,add,foe}=field();
  assert.deepEqual([h.hp,h.damage,h.radius,s.moveSpeed(h),s.attackRange(h),d.pop,d.time],[442,36,.49,1.38,1.82,4,23]);
  const t=add('tower',27,24,foe);
  assert.equal(strike(s,h,t),68);
  s.players[0].tech.forge=2;
  assert.equal(strike(s,h,t),92);
  assert.equal(s._damage(t,h,100),85);
  add('melee',23);
  assert.equal(s._damage(t,h,100),75);
  hero(h);
  assert.deepEqual([h.maxHp,h.damage,s.attackInterval(h,d),s.skillCooldown(h,'skill'),s.skillCooldown(h,'advanced')],[654,52,1.87/1.1,19,32]);
});
test('承锋只认普通地面远程兵和敌方实际战损。半径含边界，四级前最多两次',()=>{
  const {s,h,add,foe,hero}=field();
  const t=add('melee',26,24,foe),a=add('ranged',29.001);
  add('melee',23);add('flyer',25);add('worker',23);hero(add('mage',23));
  s._damage(t,h,12);assert.ok(!h.brunt);
  a.x=29;s._damage(add('worker',26,25,foe),h,20);assert.ok(!h.brunt);
  s._damage(t,h,119);assert.equal(h.xp,0);
  s._damage(t,h,1);assert.deepEqual([h.xp,h.brunt],[40,120]);
  s._damage(t,h,120);assert.deepEqual([h.level,h.xp,h.brunt],[2,30,240]);
  s._damage(t,h,20);assert.equal(h.xp,30);
  s._xp(h,200);h.brunt=119;s._damage(t,h,12);assert.equal(h.brunt,119);
});
test('凿山在主城普攻边界能点主城，手动点兵可越过近塔，雾中目标不生效',()=>{
  const {s,h,add,cmd,d,foe}=field(1);
  const t=add('base',30,24,foe),a=add('tower',24,21,foe);
  t.x=h.x+t.radius+s.attackRange(h);
  pin(s,h,t);let old=t.hp;
  assert.equal(s._cast(h,'skill',true),'');assert.equal(t.hp,old-120);
  h.cd=0;t.x+=.001;assert.equal(s.chiselTarget(h,d.skill),a);
  const m=add('melee',24,27.2,foe);pin(s,h,m);old=m.hp;
  assert.equal(cmd(h,'skill'),'');assert.ok(m.hp<old);
  s.visible=(k,x,y)=>y!==m.y;assert.equal(s.chiselTarget(h,d.skill),a);
});
test('铁臂只溅射 2.1 格内可见地面部队，含边界',()=>{
  const {s,h,add,foe}=field();
  const t=add('melee',26,24,foe),a=add('melee',28.1,24,foe),
    b=add('melee',26,25,foe),c=add('flyer',26,23,foe),v=add('melee',23.899,24,foe);
  s.visible=(k,x,y)=>y!==25;
  strike(s,h,t);
  assert.ok(a.hp<a.maxHp);for(const q of [b,c,v])assert.equal(q.hp,q.maxHp);
});
test('不点远敌则原地震击空地、破甲五秒。点名 4.3 格正好不突进',()=>{
  const {s,h,add,foe,hero,log,cast}=field();
  hero(h);
  const a=add('melee',28.3,24,foe),b=add('flyer',23,24,foe);
  pin(s,h,a);cast();
  assert.ok(!h.ram);assert.equal(log().mode,'local');assert.equal(log().count,2);
  for(const u of [a,b])assert.equal(u.breakTime,5);
  assert.equal(h.advancedCd,32);
});
test('点远方地兵冲关，锁定原位，先坚阵后落锤，只打一轮可见地面部队',()=>{
  const {s,h,add,foe,hero,log,cast,cmd,step}=field();
  hero(h);
  const a=add('ranged',22),t=add('mage',31.8,24,foe),u=add('melee',30,26,foe),
    air=add('flyer',30,23,foe),hidden=add('ranged',29,22,foe);
  pin(s,h,t);cast();
  assert.equal(log().mode,'start');assert.ok(h.ram);assert.equal(a.guardTime,4);
  assert.ok(cmd(h,'skill'));assert.equal(h.cd,0);
  t.y=29;s.visible=(k,x,y)=>y!==22;
  step(17);assert.equal(h.x,24);assert.equal(u.hp,u.maxHp);
  step(2);assert.ok(h.x>24&&h.x<26);step(11);
  assert.ok(!h.ram);assert.equal(log().mode,'impact');assert.equal(log().extra,5.4);
  assert.ok(u.hp<u.maxHp&&u.breakTime>4.8);assert.equal(log().count,1);
  for(const q of [t,air,hidden])assert.equal(q.hp,q.maxHp);
  assert.ok(a.guardTime<3);assert.equal(s.get(h.id).order.target,t.id);
});
test('地兵可卡位，地形不能穿过。提前挡住会在原处落锤，塔只能由后续凿山损伤',()=>{
  for(const wall of [false,true]){
    const {s,h,add,foe,hero,cast,log,step}=field();
    hero(h);const a=add('tower',31,24,foe),v=wall?null:add('melee',26,24,foe);
    if(wall)s.grid.cells[24*s.map.w+26]=1;
    pin(s,h,a);cast();step(22);
    assert.ok(h.x<25.51);assert.equal(log().mode,'block');
    if(v)assert.ok(v.hp<v.maxHp);assert.equal(a.hp,a.maxHp);
  }
  const {s,h,add,foe,hero,cast,log,step,cmd}=field();
  hero(h);const t=add('tower',31,24,foe);pin(s,h,t);cast();step(30);
  assert.equal(t.hp,t.maxHp);assert.equal(log().mode,'impact');
  assert.equal(cmd(h,'skill'),'');assert.equal(t.hp,t.maxHp-120);
});
test('主动移动、停止、固守、定身和阵亡中止冲关，消耗冷却，不再落锤',()=>{
  for(const k of ['move','stop','hold','root','lost']){
    const {s,h,add,foe,hero,cast,log,step,cmd,move}=field();
    hero(h);const a=add('mage',30,24,foe);pin(s,h,a);cast();step(5);
    if(k==='root')h.rootTime=1;
    else if(k==='lost')s._damage(a,h,9999);
    else if(k==='move')move(19);
    else assert.equal(cmd(h,k),'');
    step(26);assert.equal(a.hp,a.maxHp);assert.ok(!h.ram&&h.advancedCd>29);
    assert.equal(log().mode,k==='root'||k==='lost'?k:'cancel');
  }
});
test('自动不改移动指令、不打工人、不独自冲关。高难度只用视野内目标',()=>{
  const {s,h,add,foe,hero,d}=field();
  hero(h);const t=add('mage',31,24,foe);
  pin(s,h,t);assert.ok(s._cast(h,'advanced',true));
  add('ranged',22);const bot=new Bot(s,0,2);bot.army=[h];bot.enemies=[t];
  s.visible=()=>false;assert.ok(!bot.useful(h,d.advanced,[t]));assert.ok(s._cast(h,'advanced',true));
  s.visible=()=>true;h.order={type:'move',x:21,y:24};assert.ok(!bot.useful(h,d.advanced,[t]));
  const a=add('worker',26,24,foe);h.order={type:'idle'};
  assert.ok(s._cast(h,'advanced',true));assert.ok(s._cast(h,'skill',true));
  pin(s,h,t);assert.ok(bot.useful(h,d.advanced,[t]));assert.equal(s._cast(h,'advanced',true),'');
  assert.equal(h.ram.primary,t.id);assert.equal(a.hp,a.maxHp);
});
test('冲关蓄力给守方反应时间，失去神将视野不指挥横移',()=>{
  const {s,h,add,foe,hero,cast,step}=field();
  hero(h);const t=add('mage',31.6,24,foe);pin(s,h,t);cast();
  const b=new Bot(s,foe,2);b.army=[t];t.order={type:'idle'};
  b.dodgeRam(h);assert.equal(t.order.type,'idle');
  step(6);s.visible=()=>false;b.dodgeRam(h);assert.notEqual(t.order.type,'move');
  s.visible=()=>true;t.y=25.55;b.dodgeRam(h);assert.equal(t.order.type,'move');
});

test('正在补刀的普通射手能让自动冲关留招，玩家仍可明确选择出发',()=>{
  const {s,h,add,hero,foe,d,cast}=field();
  hero(h);const t=add('mage',31,24,foe),r=add('ranged',27);
  pin(s,h,t);t.hp=5;r.attackCd=.25;
  assert.ok(s.ramChoice(h,d.advanced)?.aim);
  r.focus=t.id;
  assert.equal(s.ramChoice(h,d.advanced),null);
  r.attackCd=2;assert.ok(s.ramChoice(h,d.advanced)?.aim);
  r.attackCd=.25;assert.ok(s._cast(h,'advanced',true));cast();assert.equal(h.ram.primary,t.id);
});
