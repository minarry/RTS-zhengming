'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function field(side=0,opponent=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const team=side,foe=1-side,s=new Sim({map,races:side?[opponent,3]:[3,opponent],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};
    u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const cmd=(u,type)=>s.command(u.team,{type,ids:[u.id]});
  const hero=u=>{s._xp(u,280);assert.equal(cmd(u,'promote'),'')};
  const h=add('titan',24),d=DATA.races[3].defs.titan;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move};
}

test('精确边界可开锣或末场，同条件越界不扣冷却，AI 与自动一致',()=>{
  for(const key of ['skill','advanced'])for(const sign of [-1,1])for(const x of [16,24,32,48])for(const auto of [true,false]){
    const {s,h,team,foe,add,d,hero}=field();h.x=x;
    if(key==='advanced')hero(h);
    const b=new Bot(s,team,2),sk=d[key],v=add('melee',x+sign*(sk.radius+.0001),24,foe);
    v.hp=1;
    assert.ok(s._cast(h,key,auto));assert.equal(h.cd+h.advancedCd,0);assert.ok(!b.useful(h,sk,[v]));
    v.x=x+sign*sk.radius;assert.ok(b.useful(h,sk,[v]));
    assert.equal(s._cast(h,key,auto),'');assert.ok(v.hp<=0);
  }
});

test('巨傀手动点兵覆盖建筑，自动不单为工人或完好的住房交大招',()=>{
  const {s,h,add,d,foe,hero,cast}=field();
  const tower=add('tower',26,26,foe),t=add('melee',26,24,foe);
  hero(h);assert.equal(s.finaleTarget(h,d.advanced,true),tower);
  assert.equal(s.command(h.team,{type:'attack',ids:[h.id],target:t.id}),'');
  cast();assert.equal(tower.hp,tower.maxHp);assert.equal(t.maxHp-t.hp,74);
  const g=field();g.hero(g.h);
  const w=g.add('worker',26,24,g.foe);g.add('house',27,23,g.foe);
  assert.ok(g.s._cast(g.h,'advanced',true));assert.equal(g.h.advancedCd,0);
  assert.equal(g.s.command(g.team,{type:'attack',ids:[g.h.id],target:w.id}),'');
  g.cast();assert.ok(w.hp<w.maxHp);
});

test('末场自动判断护盾、半额伤害、残血救援与视野，玩家的移动命令优先',()=>{
  for(const [left,guard,help,visible,can] of [[75,0,false,true,false],[74,0,false,true,true],
    [69,.6,false,true,false],[120,.6,true,true,true],[74,0,true,false,false]]){
    const {s,h,d,add,team,foe,hero}=field();hero(h);
    const a=add('melee',23),t=add('melee',26,24,foe),bot=new Bot(s,team,2);
    if(help)a.hp=30;t.hp=left;
    if(guard)s._guard(t,{duration:3,power:guard});
    s.visible=(k,x)=>x!==t.x||visible;
    assert.equal(bot.useful(h,d.advanced,[t]),can);
    h.order={type:'move',x:20,y:24};assert.ok(s._cast(h,'advanced',true));assert.equal(h.order.type,'move');
    h.order={type:'hold'};assert.equal(!s._cast(h,'advanced',true),can);
    if(can&&help)assert.equal(a.hp,54);
    assert.equal(h.order.type,'hold');
  }
});

test('双方走位真实结算，59 帧只有预警，第 60 帧固定原位碎骨，碎面增伤只算一次',()=>{
  for(const side of [0,1]){
    const {s,h,hero,add,foe,step,cast,log,move}=field(side);
    const a=add('melee',24,26),t=add('melee',26.8,24,foe),tower=add('tower',26.3,26,foe);
    hero(h);cast();const hp=t.hp,fort=tower.hp;move(18);
    step(59);assert.equal(log().mode,'start');assert.equal(t.hp,hp);
    assert.ok(h.x<21);step(1);
    assert.equal(hp-t.hp,97);assert.equal(tower.hp,fort);
    assert.equal(log().amount,97);assert.equal(log().count,1);assert.equal(log().ally,a.id);
    assert.equal(log().mode,'burst');assert.ok(h.bonesSpent);assert.equal(s.finales.length,0);
  }
});

test('傀皇在边上仍算留阵，接应者和可见敌人在边上算圈内，守塔不接应',()=>{
  for(const [hx,ax,tx,mode] of [[21,24,27,'stay'],[20.9999,27,27,'burst'],[20,27.0001,27,'alone'],[20,27,27.0001,'empty']]){
    const {s,h,hero,add,foe,step,cast,log}=field();
    const a=add('melee',24,26),t=add('heavy',27,24,foe);
    hero(h);cast();step(59);h.x=hx;a.x=ax;a.y=24;t.x=tx;step(1);
    assert.equal(log().mode,mode);
    assert.equal(!!h.bonesSpent,mode==='empty'||mode==='burst');
    assert.equal(s.finales.length,0);
  }
});

test('英雄、飞兵、建筑、工人均不能接应，临场晋升或击倒普通兵可阻止提前引爆',()=>{
  for(const action of ['promote','dead','leave']){
    const {s,h,hero,add,foe,step,cast,log}=field();
    const a=add('melee',24,26),t=add('heavy',26,24,foe);
    add('flyer',23);add('worker',22);add('tower',24,21.5);
    hero(h);cast();const prior=t.hp;h.x=19;step(55);
    if(action==='promote')hero(a);else if(action==='dead')s._remove(a);else a.x=20;
    step(5);assert.equal(log().mode,'alone');assert.ok(!h.bonesSpent);assert.equal(t.hp,prior);
  }
});

test('离开原位的空爆也会花掉唯一碎骨，第二次仍可还魂和碎面',()=>{
  const {s,h,hero,add,foe,step,cast,log}=field();hero(h);
  const a=add('melee',24,26),t=add('melee',26,24,foe);
  cast();h.x=19;t.x=28;step(60);assert.equal(log().mode,'empty');assert.ok(h.bonesSpent);
  h.x=24;h.hp=120;h.advancedCd=0;t.hp=t.maxHp;cast();
  assert.equal(h.hp,144);assert.equal(log().mode,'spent');assert.equal(s.finales.length,0);assert.equal(a.hp,a.maxHp);
});

test('留骨不会攻击被迷雾遮挡的部队，可见飞兵仍会受击',()=>{
  const {s,h,hero,add,foe,step,cast,log}=field();hero(h);
  add('melee',24,26);const a=add('flyer',25,24,foe),hidden=add('melee',26,24,foe);
  s.visible=(k,x)=>x!==26;cast();h.x=20;step(60);
  assert.equal(log().count,1);assert.equal(log().targets[0].id,a.id);assert.equal(hidden.hp,hidden.maxHp);
});

test('留骨只移走 81 物理伤害，死亡时丧钟、传火与牵魂减冷却仍结算一次',()=>{
  for(const paid of [false,true]){
    const {s,h,hero,add,team,foe,step,cast,log}=field();
    s.players[team].tech.forge=2;hero(h);add('melee',24,26);
    const t=add('heavy',27,24,foe);
    cast();if(paid)h.x=19;step(60);
    assert.equal(log().mode,paid?'burst':'stay');
    const a=add('warden',h.x,26),v=add('melee',h.x+2.4,24,foe);
    a.cd=10;s._damage(t,h,9000);
    assert.equal(a.cd,5);assert.equal(a.fury,.18);assert.equal(v.maxHp-v.hp,paid?17:98);
  }
});

test('预警中倒下则只在死亡地点引爆，不留下第二次延迟伤害',()=>{
  const {s,h,hero,add,foe,step,cast,log}=field();hero(h);
  add('melee',24,26);const t=add('heavy',26,24,foe);
  cast();h.x=20;const a=add('melee',18,24,foe);
  s._damage(t,h,9999);assert.equal(log().mode,'lost');assert.equal(a.maxHp-a.hp,81);
  const afterKill=t.hp;step(60);assert.equal(t.hp,afterKill);assert.equal(s.finales.length,0);
});

test('敌方碎骨在留骨中反杀施法者时，不会触发同一具巨傀的两次碎骨',()=>{
  const {s,h,hero,add,foe,step,cast,log}=field(0,3);hero(h);
  add('melee',24,26);const r=add('heavy',26,24,foe);
  cast();step(59);h.x=20.5;h.hp=1;
  const dying=add('titan',22,24,foe),test=add('melee',19,24,foe);dying.hp=1;
  step(1);assert.equal(dying.hp,0);assert.equal(h.hp,0);assert.equal(test.hp,test.maxHp);
  assert.equal(log().mode,'burst');assert.equal(log().count,2);assert.ok(r.hp>0);
});

test('困难 AI 只在有接应且受威胁时撤，敌方只看可见预警',()=>{
  for(const side of [0,1]){
    const {s,team,foe,h,add,hero,cast}=field(side);
    const a=add('melee',24,26),r=add('ranged',26.8,24,foe);
    hero(h);h.hp=150;
    const b=new Bot(s,team,2),other=new Bot(s,foe,2);
    b.army=[a,h];other.army=[r];b.enemies=[r];other.enemies=[a,h];
    const v=add('tower',24,20.1,foe);s.command(team,{type:'attack',ids:[h.id],target:v.id});
    cast();const m=s.finales[0];
    r.hp=28;const vis=s.visible;
    s.visible=()=>false;
    b.finaleMovement(m);other.finaleMovement(m);
    assert.notEqual(h.order.type,'move');assert.notEqual(r.order.type,'move');
    s.visible=vis;a.x=18;b.finaleMovement(m);
    assert.notEqual(h.order.type,'move');
    a.x=24;b.finaleMovement(m);other.finaleMovement(m);
    assert.equal(h.order.type,'move');assert.equal(r.order.type,'move');
    assert.equal(a.order.type,'hold');
    assert.ok(b.retreating.has(h.id));assert.ok(other.retreating.has(r.id));
  }
});

test('还魂低于半血才解除定身，1 点生命可以改变能否走出骨圈',()=>{
  for(const hp of [303,304]){
    const {s,h,team,add,hero,foe,step,cast,move,log}=field();
    hero(h);s.players[team].tech.forge=1;
    const a=add('melee',24,25),r=add('heavy',26,24,foe);
    h.hp=hp;h.rootTime=1.5;cast();move(18);
    assert.equal(h.hp,hp+(hp===303?36:18));
    step(60);assert.equal(log().mode,hp===303?'burst':'stay');
    assert.ok(a.hp&&r.hp);
  }
});

test('留骨受围时可以提前撤，单敌、未受伤、迷雾中的增援均不足以调动健康傀皇',()=>{
  for(const [hp,enemies,visible,leave] of [[486,2,true,true],[486,1,true,false],[486,2,false,false],[601,2,true,false]]){
    const {s,team,foe,h,hero,add,cast}=field();hero(h);
    const b=new Bot(s,team,2),ally=add('heavy',23.5,26),r=add('ranged',26,24,foe),v=add('melee',25.5,26,foe);
    b.army=[ally,h];b.enemies=enemies===2?[r,v]:[r];
    add('tower',24,20.1,foe);cast();h.hp=hp;
    s.visible=(k,x)=>visible||x!==v.x;
    b.finaleMovement(s.finales[0]);
    assert.equal(h.order.type,leave?'move':'hold');
    assert.equal(ally.order.type,'hold');
  }
});
