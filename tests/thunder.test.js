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
  const h=add('heavy',24),e=DATA.races[1].defs.heavy.advanced;
  const step=n=>{while(n-->0)s.step()};
  const E=()=>assert.equal(order(h,'advanced'),'');
  const Q=()=>assert.equal(order(h,'skill'),'');
  const report=()=>ledger.records.get(h.id);
  const log=()=>report().tactics.at(-1);
  return {s,h,e,ledger,team,opp,order,add,promote,E,Q,step,report,log};
}

test('夔牛溅射只伤可见地面，踏雷能打空中，自动把单兵压进嗅血范围',()=>{
  const {s,h,opp,add}=field();
  const a=add('melee',25.5,24,opp),b=add('ranged',25.5,25,opp),c=add('ranged',25.5,23,opp),air=add('flyer',25,24,opp);
  s.visible=(k,x,y)=>y!==25;
  s._strike(h,a,DATA.races[1].defs.heavy);
  assert.ok(c.hp<c.maxHp);assert.equal(b.hp,b.maxHp);assert.equal(air.hp,air.maxHp);
  assert.equal(s._cast(h,'skill',true),'');assert.ok(air.hp<air.maxHp);assert.equal(b.hp,b.maxHp);
  const p=field(),m=p.add('melee',26,24,p.opp);
  assert.ok(p.s._cast(p.h,'skill',true));
  m.hp=Math.ceil(m.maxHp*.5)+1;
  assert.equal(p.s._cast(p.h,'skill',true),'');assert.ok(m.hp<m.maxHp*.5);
});

test('点名优先，双方出生位上原震心都不追人，追猎仍以夔王为中心',()=>{
  for(const team of [0,1]){
    const {s,h,opp,add,order,promote,E,step,log}=field(team);
    const a=add('melee',28.55,24,opp),b=add('ranged',30.75,24,opp),c=add('mage',26,23,opp),ally=add('ranged',22,24);
    promote(h);order(h,'attack',{target:a.id});E();
    assert.ok(a.hp<a.maxHp&&a.slowTime===5&&a.hexTime===4);
    assert.equal(log().primary,a.id);assert.equal(log().mode,'start');
    assert.ok(ally.surgeTime>0);assert.equal(b.hp,b.maxHp);
    h.order={type:'hold'};a.y+=3;h.x-=2;
    step(21);assert.equal(b.x,30.75);step(1);
    assert.equal(b.x,32.55);assert.equal(log().mode,'split');assert.equal(log().amount,1.8);
    assert.equal(a.x,28.55);assert.equal(a.y,27);assert.equal(b.order.type,'hold');assert.equal(c.x,26);
    step(3);assert.equal(log().count,1);assert.equal(b.hp,b.maxHp);
  }
});

test('分群只推最近三名护卫，空军、工人和点名者保留位置',()=>{
  const {s,h,opp,add,promote,order,E,step,log}=field();
  const a=add('melee',27,24,opp),b=add('ranged',28,24,opp),c=add('ranged',25.8,24,opp),
    d=add('ranged',27,25.5,opp),far=add('mage',27,22,opp),air=add('flyer',27,25,opp),worker=add('worker',26,22.8,opp);
  promote(h);order(h,'attack',{target:a.id});E();h.order={type:'hold'};h.x=21;step(22);
  assert.equal(log().count,3);assert.deepEqual(new Set(log().targets.map(t=>t.id)),new Set([b.id,c.id,d.id]));
  assert.deepEqual([a.x,a.y,far.y,air.y,worker.x],[27,24,22,25,26]);
  assert.ok(air.hp<air.maxHp&&worker.hp<worker.maxHp);
});

test('点名者先死仍有震波，夔王在预警中阵亡则中断，已结算的不撤销',()=>{
  for(const t of [21,22,25]){
    const {s,h,opp,add,order,promote,E,step,log}=field();
    const a=add('melee',27,24,opp),b=add('ranged',28.5,24,opp);a.hp=1;
    promote(h);order(h,'attack',{target:a.id});E();assert.ok(a.hp<=0);step(t);
    s._damage(b,h,9999);step(2);
    assert.equal(s.thunders.length,0);assert.equal(log().mode,t<22?'lost':'split');
    assert.equal(b.x,t<22?28.5:30.3);
  }
});

test('落地时再查可见性与距离，2.60 格在内，撤离或走入迷雾可躲开',()=>{
  for(const action of ['edge','leave','fog']){
    const {s,h,opp,add,order,promote,E,step,log}=field();
    const a=add('melee',27,24,opp),b=add('ranged',28,24,opp);
    promote(h);order(h,'attack',{target:a.id});E();step(20);
    b.x=action==='leave'?29.61:29.6;
    if(action==='fog')s.visible=(k,x)=>x<29;
    step(2);assert.equal(log().mode,action==='edge'?'split':'miss');
    assert.equal(b.x>30,action==='edge');
  }
});

test('墙和未入圈的同伴都能挡位，不推穿障碍或改变普通兵的蓄势',()=>{
  for(const kind of ['wall','soldier','between']){
    const {s,h,opp,add,order,promote,E,step,log}=field();
    const a=add('melee',27,24,opp),b=add('vanguard',29,24,opp);
    b.runUp={x:28,y:24,distance:3.5,travel:1};
    promote(h);order(h,'attack',{target:a.id});E();step(20);
    if(kind==='soldier')add('melee',29.7,24,opp);
    else{const free=s.grid.free.bind(s.grid);s.grid.free=(x,y)=>Math.round(x)!==(kind==='between'?28:30)&&free(x,y)}
    step(2);
    assert.ok(b.x<29.5);assert.equal(b.runUp.travel,1);assert.equal(b.order.type,'hold');
    if(kind==='between')assert.equal(log().mode,'miss');
    if(kind==='soldier')assert.equal(log().mode,'blocked');
    if(kind==='wall')assert.ok(log().amount>0&&log().amount<1.8);
  }
});

test('自动和电脑不为单个工人交 E，已减速的敌群仍值得追猎，显式命令可手动开',()=>{
  const {s,h,e,opp,add,promote}=field(),worker=add('worker',25.5,24,opp);promote(h);
  const bot=new Bot(s,0,2);assert.ok(s._cast(h,'advanced',true));assert.equal(bot.useful(h,e,[worker]),false);
  const m=add('melee',25.4,25.1,opp);assert.equal(bot.useful(h,e,[m]),false);
  const b=add('ranged',27,25,opp);m.slowTime=b.slowTime=3;
  assert.equal(bot.useful(h,e,[m,b]),true);
  h.order={type:'move',x:25,y:29};assert.ok(s._cast(h,'advanced',true));h.order={type:'hold'};
  assert.equal(s._cast(h,'advanced',true),'');assert.equal(m.slowTime,5);assert.equal(b.hexTime,4);
  const p=field();p.add('worker',26,24,p.opp);p.promote(p.h);p.E();assert.equal(p.log().mode,'none');
});

test('同人数自动选择后排将敌兵送向夔王，手选可反向，电脑不读取视野外战兵',()=>{
  const {s,h,e,opp,add,promote,order}=field(),a=add('melee',26,24,opp),b=add('ranged',28,24,opp);
  promote(h);
  assert.equal(s.thunderTarget(h,e),b);
  order(h,'attack',{target:a.id});assert.equal(s.thunderTarget(h,e),a);
  const bot=new Bot(s,0,2);bot.aim(h,e,[a,b]);assert.equal(h.order.target,b.id);
  s.visible=(team,x)=>x<27;assert.equal(s.thunderTarget(h,e),a);
  assert.equal(bot.useful(h,e,[a,b]),false);s.visible=()=>false;assert.equal(s.thunderTarget(h,e),null);
});
