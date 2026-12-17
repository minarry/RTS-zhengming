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
  const h=add('sage',24),d=DATA.races[1].defs.sage;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move,ledger};
}

const pin=(s,h,t)=>assert.equal(s.command(h.team,{ids:[h.id],type:'attack',target:t.id}),'');

const strike=(s,a,t)=>s._strike(a,t,DATA.races[a.race].defs[a.type]);

test('赤岩击和普攻覆盖主城边界，手动点名可放弃拆城，自动不抢健康工人',()=>{
  const {s,h,d,foe,add,cmd}=field(),base=add('base',24+d.range+1.6,24,foe),t=add('ranged',29,26,foe);
  base.x=h.x+d.range+base.radius;
  assert.ok(base.x>h.x+d.skill.radius);
  assert.equal(s.chiselTarget(h,d.skill,true),base);
  pin(s,h,t);
  assert.equal(s.chiselTarget(h,d.skill),t);
  assert.equal(s.chiselTarget(h,d.skill,true),base);
  assert.equal(cmd(h,'skill'),'');assert.ok(t.hp<t.maxHp);assert.equal(base.hp,base.maxHp);
  s.visible=(k,x)=>x<30;
  add('worker',27,24,foe).hp=1;
  assert.equal(s.chiselTarget(h,d.skill,true),null);
});
test('掷山次击只溅射 2.15 格内可见地兵，蚀骨只加普攻主击',()=>{
  const {s,h,foe,add}=field(),a=add('melee',29,24,foe),b=add('melee',29,26.15,foe),fog=add('ranged',30,24,foe),fly=add('flyer',29,23,foe);
  s.visible=(k,x)=>x<30;
  const first=strike(s,h,a),chip=b.maxHp-b.hp;assert.ok(chip>0);
  assert.equal(fog.hp,fog.maxHp);assert.equal(fly.hp,fly.maxHp);
  s.players[0].tech.shrine=1;
  a.slowTime=b.slowTime=2;
  assert.ok(strike(s,h,a)>first);assert.equal(b.maxHp-b.hp,chip*2);
});
test('近身焚天仍可反空，压阵只在猿尊周围，记录不重复计伤',()=>{
  const {s,h,foe,add,hero,log,cast}=field();
  hero(h);s.players[0].tech.shrine=1;
  const a=add('flyer',27,24,foe),b=add('ranged',28.85,24,foe),c=add('ranged',28.86,24,foe);
  pin(s,h,b);cast();
  assert.equal(log().mode,'local');assert.equal(log().count,2);assert.equal(s.lavaCuts.length,0);
  assert.equal(a.weakTime,3);assert.equal(a.burnPower,6);assert.equal(b.slowTime,0);assert.equal(c.hp,c.maxHp);
  assert.equal(log().amount,a.maxHp+b.maxHp-a.hp-b.hp);
});
test('固定横线与 1.1 秒预警，持续 3 秒，迟到援兵和往返者各结算一次，号令不跟落点',()=>{
  const {s,h,foe,add,hero,cast,log,step}=field();
  hero(h);s.players[0].tech.shrine=2;
  const a=add('heavy',30,24,foe),b=add('heavy',30,29,foe),c=add('melee',27,24,foe);
  pin(s,h,a);cast();assert.equal(c.weakTime,3);assert.equal(a.slowTime,0);
  const f=s.lavaCuts[0];
  assert.ok(s.inLava(f,{x:30.85,y:26.8}));assert.ok(!s.inLava(f,{x:30.86,y:24}));
  step(21);assert.equal(a.hp,a.maxHp);step(1);assert.equal(a.burnPower,6);
  const hit=a.maxHp-a.hp;assert.ok(hit>0);
  a.x=32;step(1);a.x=30;b.y=26;step(1);
  assert.equal(log().count,2);assert.equal(log().amount,hit*2);
  assert.equal(log().targets[1].late,true);
  step(58);assert.equal(s.lavaCuts.length,0);assert.equal(log().mode,'end');assert.equal(log().count,2);
});
test('可借建筑瞄准，截流不伤楼或空军，移走瞄准点仍按原位结算',()=>{
  const {s,h,add,hero,foe,step,cast,log}=field(1);
  hero(h);const tower=add('tower',31,24,foe),a=add('flyer',31,26,foe);
  pin(s,h,tower);cast();s._remove(tower);step(22);assert.equal(a.hp,a.maxHp);
  const b=add('heavy',31,26,foe);step(1);
  assert.ok(b.hp<b.maxHp);assert.equal(log().count,1);assert.equal(log().fort,true);
});
test('截流不追踪目标，前穿、绕行、撤出视野都能避开',()=>{
  const {s,h,add,hero,foe,step,cast,log}=field();
  hero(h);const a=add('heavy',30,24,foe),b=add('heavy',30,26,foe);
  pin(s,h,a);cast();a.x=28.7;b.y=27;const c=add('heavy',30,24,foe);
  s.visible=(k,x)=>k===foe||x<29;
  step(82);assert.equal(c.maxHp,c.hp);assert.equal(log().mode,'miss');assert.equal(log().count,0);
});
test('猿尊被击倒立即熄灭，消耗冷却，席位仍需等 30 秒',()=>{
  const {s,h,add,hero,foe,step,cast,log}=field();
  hero(h);const t=add('heavy',31,24,foe);pin(s,h,t);cast();
  assert.equal(h.advancedCd,39);s._damage(t,h,1e5);step(25);
  assert.equal(log().mode,'lost');assert.equal(s.lavaCuts.length,0);assert.equal(t.hp,t.maxHp);
  assert.equal(s.openHeroSlots(0),2);
});
test('截流必须有距离内的明确点名，自动还要普通地兵支援、双目标或控制',()=>{
  const {s,h,d,add,foe,hero}=field();
  hero(h);const a=add('heavy',31.81,24,foe),t=add('ranged',31,26,foe);
  pin(s,h,a);assert.equal(s.lavaPin(h,d.advanced),null);
  a.x=31.8;assert.ok(s.lavaPin(h,d.advanced));
  const auto=()=>s._cast(h,'advanced',true);
  assert.ok(auto());add('flyer',27);assert.ok(auto());
  add('ranged',28,23);t.y=28;assert.ok(auto());a.slowTime=2;
  assert.equal(auto(),'');assert.equal(s.lavaCuts.length,1);
});
test('中高难度只根据可见火线躲避，固守和定身不被改令',()=>{
  const {s,h,add,hero,cast,foe,step}=field();
  hero(h);const a=add('ranged',30,24,foe),b=add('ranged',30,25,foe);
  const bot=new Bot(s,foe,2,'auto');pin(s,h,a);cast();step(6);bot.army=[a,b];
  const dodge=()=>bot.dodgeLava(s.lavaCuts[0]);
  dodge();assert.equal(a.order.type,'hold');a.order={type:'idle'};b.order={type:'idle'};b.rootTime=2;
  s.visible=()=>false;dodge();assert.equal(a.order.type,'idle');
  s.visible=(k,x)=>x>=29;dodge();assert.equal(a.order.type,'move');assert.equal(b.order.type,'idle');
});
test('自动截流不以雾中敌人为第二个目标，也不接管撤退命令',()=>{
  const {s,h,add,hero,foe,d}=field();hero(h);const a=add('ranged',30,24,foe);add('ranged',30,25,foe);add('melee',28,23);
  const choice=()=>s.lavaChoice(h,d.advanced,s.entities,true);
  pin(s,h,a);s.visible=(k,x,y)=>y<25;assert.equal(choice(),null);
  s.visible=()=>true;assert.ok(choice());
  h.order={type:'move',x:10,y:24};assert.equal(choice(),null);
});
