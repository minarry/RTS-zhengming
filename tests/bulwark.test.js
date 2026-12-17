'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function field(side=0,opponent=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const team=side,foe=1-side,s=new Sim({map,races:side?[opponent,2]:[2,opponent],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};
    u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const cmd=(u,type)=>s.command(u.team,{type,ids:[u.id]});
  const hero=u=>{s._xp(u,280);assert.equal(cmd(u,'promote'),'')};
  const h=add('heavy',24),d=DATA.races[2].defs.heavy;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const fire=(r,a)=>s._strike(r,a,Affinity.unit(r));
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,fire};
}

test('玄龟 Q 与玄武 E 两侧边界一致，越界不触发',()=>{
  for(const auto of [false,true])for(const dir of [-1,1])for(const x of [16,24,32,48]){
    const {h,d,hero,s,add,foe}=field();
    h.x=x;
    const a=add('ranged',x+dir*d.skill.radius),b=add('ranged',a.x+dir*.0001);
    const r=add('ranged',x+dir*d.advanced.radius,24,foe),t=add('ranged',r.x+dir*.0001,24,foe);
    r.hp=1;
    assert.equal(s._cast(h,'skill',auto),'');assert.equal(a.guard,.23);assert.equal(b.guardTime,0);
    hero(h);
    assert.equal(s._cast(h,'advanced',auto),'');assert.ok(r.hp<=0);assert.equal(t.hp,t.maxHp);
  }
});

test('山河庇佑优先普通战兵，工人和强盾不占名额',()=>{
  const {s,h,hero,add,foe,cast}=field();
  const w=add('worker',24.6),b=add('melee',25),v=add('mage',25.1),a=add('ranged',26),c=add('melee',28);
  s._guard(b,{power:.54,duration:4});hero(h);hero(v);add('melee',23,24,foe);cast();
  assert.deepEqual([h.guard,b.guard,a.guard,c.guard],[.28,.54,.28,.28]);
  assert.equal(w.guardTime+v.guardTime,0);
});

test('无贴身目标可主动救援，自动和 AI 共同遵守 65% 门槛与视野',()=>{
  const {s,h,d,add,foe,hero,team,cast}=field();hero(h);
  const r=add('ranged',28,24,foe),a=add('ranged',22),bot=new Bot(s,team,2);
  assert.equal(s.bulwarkRescue(h,d.advanced.bulwark,false),true);
  assert.ok(s._cast(h,'advanced',true));assert.equal(bot.useful(h,d.advanced,[r]),false);
  a.hp=.65*a.maxHp;
  s.visible=(k,x)=>x!==r.x;
  assert.ok(s._cast(h,'advanced'));assert.equal(bot.useful(h,d.advanced,[r]),false);
  assert.equal(h.advancedCd,0);s.visible=()=>true;
  assert.equal(bot.useful(h,d.advanced,[r]),true);assert.equal(s._cast(h,'advanced',true),'');
  assert.equal(r.hp,r.maxHp);assert.equal(a.guard,.28);
});

test('双方替挡均有 12 帧预警，三发共用额度，不抢走攻击指令',()=>{
  for(const side of [0,1]){
    const {s,h,hero,add,foe,step,cast,log,fire}=field(side);
    const a=add('ranged',22),b=add('melee',22,25),r=add('ranged',28,24,foe);
    hero(h);cast();step(11);fire(r,a);const hp=a.hp;
    assert.ok(hp<a.maxHp);assert.equal(log().count,0);step(1);
    const guard=h.hp;fire(r,a);fire(r,b);fire(r,a);
    assert.ok(h.hp<guard);assert.equal(a.hp,hp);assert.equal(b.hp,b.maxHp);
    assert.deepEqual(log().targets.map(x=>x.ally),[a.id,b.id,a.id]);
    assert.equal(r.order.type,'hold');fire(r,a);assert.ok(a.hp<hp);
    assert.equal(log().count,3);step(1);assert.equal(s.bulwarks.length,0);
  }
});

test('正面判定取实时线段，侧击、越过玄武、超过 5 格及遮挡均可反制',()=>{
  const {s,h,d,hero,add,foe,step,cast,log,fire}=field();
  const a=add('ranged',22),r=add('ranged',28,24,foe),spec=d.advanced.bulwark;
  hero(h);cast();step(12);
  a.x=19;assert.ok(s.bulwarkLine(h,r,a,spec));a.x-=.0001;assert.ok(!s.bulwarkLine(h,r,a,spec));
  a.x=22;r.x=22;r.y=28;fire(r,a);r.y=24;r.x=23;fire(r,a);
  r.x=28;s.visible=(k,x)=>x!==r.x;fire(r,a);s.visible=(k,x)=>x!==h.x;fire(r,a);
  s.visible=()=>true;h.y=25.65001;fire(r,a);assert.equal(log().count,0);
  h.y=25.65;fire(r,a);assert.equal(log().count,1);
});

test('不会替英雄、工人或飞兵接箭，近战、塔、技能不会扣次数',()=>{
  const {s,h,hero,add,foe,step,cast,log,fire}=field();
  const a=add('ranged',22),b=add('mage',22,25),w=add('worker',22,23),air=add('flyer',22,24);
  const r=add('ranged',27,24,foe),m=add('melee',25,23,foe),tower=add('tower',27,26,foe);
  hero(h);hero(b);cast();step(12);
  for(const t of [b,w,air])fire(r,t);
  fire(m,a);fire(tower,a);s._hit(r,a,Affinity.unit(r).basic,10);
  assert.equal(log().count,0);assert.ok(a.hp<a.maxHp);
});

test('担山终止于 5.6 秒边界或阵亡，未接箭也记入复盘',()=>{
  for(const loss of [false,true]){
    const {s,h,hero,add,foe,step,cast,log,fire}=field();
    const a=add('ranged',22),r=add('ranged',28,24,foe);
    hero(h);cast();step(12);
    if(loss){s._damage(r,h,9999);step(1)}else step(100);
    fire(r,a);assert.equal(log().count,0);assert.equal(log().mode,loss?'lost':'end');
    assert.ok(a.hp<a.maxHp);
  }
});

test('替挡的致死一击仍可触发镜花代劫，两个技能各记一次',()=>{
  const {s,h,hero,add,foe,step,cast,log,fire,cmd}=field();
  const a=add('ranged',22),v=add('vanguard',24,25),r=add('ranged',27,24,foe);
  hero(h);hero(v);h.hp-=40;assert.equal(cmd(v,'advanced'),'');cast();step(12);
  const hp=v.hp;h.hp=1;fire(r,a);
  assert.equal(h.hp,1);assert.equal(a.hp,a.maxHp);assert.equal(v.hp,hp-1);
  assert.equal(log().count,1);assert.equal(s.tactics.find(f=>f.kind==='mirror').used,1);
});

test('拦截改掉溅射中心，离玄武太近的队友仍可能受伤',()=>{
  const {h,hero,add,foe,step,cast,log,fire}=field(0,2);
  const a=add('ranged',23),r=add('flyer',27,24,foe);hero(h);cast();step(12);
  fire(r,a);assert.equal(log().count,1);assert.ok(h.hp<h.maxHp&&a.hp<a.maxHp);
});
