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
  const h=add('sage',24),d=DATA.races[2].defs.sage;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move};
}

const pin=(s,h,t)=>assert.equal(s.command(h.team,{ids:[h.id],type:'attack',target:t.id}),'');
test('太虚剑阵成长与星宗专精分开计算，晋升提高上限并补满，不加射程或叠加等级',()=>{
  const {s,h,d,hero,add,foe,cmd}=field();
  assert.deepEqual([d.time,d.pop,h.hp,h.damage,h.radius,s.attackRange(h),s.moveSpeed(h)],[21,3,170,26,.39,7.4,1.7]);
  assert.ok(cmd(h,'promote'));h.hp-=44;hero(h);
  assert.deepEqual([h.level,h.maxHp,h.hp,h.damage,h.radius,s.attackRange(h),s.moveSpeed(h)],[4,306,306,38,.39,7.4,1.7]);
  assert.equal(s.attackInterval(h,d),1.72/1.1);
  assert.equal(s.skillCooldown(h,'skill'),24);
  const tower=add('tower',30,24,foe),soldier=add('heavy',30,26,foe);
  s._strike(h,tower,d);
  assert.deepEqual([tower.maxHp-tower.hp,soldier.maxHp-soldier.hp],[55,9]);
  s.players[0].tech.shrine=2;s._strike(h,tower,d);
  assert.deepEqual([tower.maxHp-tower.hp,soldier.maxHp-soldier.hp],[110,23]);
  assert.equal(s.skillCooldown(h,'skill'),18.72);
  assert.equal(s.skillCooldown(h,'advanced'),35);
});

test('分剑在 2.85 格和主击射程边缘生效，隐身副目标不受伤也不挤掉可见者',()=>{
  for(const sign of [-1,1]){
    const {s,h,d,foe,add}=field(),t=add('heavy',24,24,foe);
    t.x=h.x+sign*(7.4+t.radius);
    const a=add('heavy',t.x+sign*2.85,24,foe),b=add('ranged',t.x,25,foe),c=add('mage',t.x,26,foe),
      fog=add('melee',t.x,23,foe),far=add('flyer',t.x,26.851,foe);
    s.visible=(k,x,y)=>y!==23;
    pin(s,h,t);h.attackCd=0;s._combat(h,d);
    assert.ok([t,a,b,c].every(u=>u.hp<u.maxHp));
    assert.ok([fog,far].every(u=>u.hp===u.maxHp));
  }
});

test('剑雨中心与边缘对两侧等距，战技、自动判断和 AI 使用相同视野',()=>{
  for(const sign of [-1,1]){
    const {s,h,d,foe,add}=field(),b=new Bot(s,0,2);
    h.x=37;
    const t=add('heavy',37+sign*7.75,24,foe),v=add('mage',t.x+sign*1.65,24,foe),
      hidden=add('ranged',t.x,25,foe),far=add('melee',t.x,25.651,foe);
    s.visible=(k,x,y)=>y!==25;
    assert.ok(b.useful(h,d.skill,[t]));assert.equal(s._cast(h,'skill',true),'');
    assert.ok(t.hp<t.maxHp&&v.hp<v.maxHp&&far.hp===far.maxHp&&hidden.hp===hidden.maxHp);
  }
});

test('点兵优先于建筑，立即破甲三名可见战兵，工人不占名额，后手物理普攻获益',()=>{
  for(const side of [0,1]){
    const {s,h,d,foe,hero,add,cast,log}=field(side);hero(h);
    const fort=add('tower',27,24,foe),t=add('heavy',32.05,24,foe),v=add('melee',32.05,27,foe),
      w=add('worker',32.05,23.7,foe),air=add('flyer',32.05,23,foe),far=add('melee',32.05,27.01,foe);
    pin(s,h,t);cast();assert.equal(fort.hp,fort.maxHp);
    assert.ok(t.hp<t.maxHp);assert.equal(log().mode,'unit');assert.equal(log().count,3);
    assert.deepEqual([t,v,air,w,far].map(a=>a.breakTime),[5,5,5,0,0]);assert.equal(s.blades.length,0);
    const partner=add('sage',26,22);s._strike(partner,air,d);
    assert.equal(air.maxHp-air.hp,28);
  }
});

test('三剑只在 1.5 秒结算，拦截人数改变建筑实伤，同一战兵只能挡一次',()=>{
  for(const side of [0,1])for(let n=0;n<=4;n++){
    const {s,h,foe,hero,add,cast,log,step}=field(side);hero(h);
    const t=add('tower',30,24,foe),worker=add('worker',30,25,foe);
    pin(s,h,t);cast();assert.equal(t.maxHp-t.hp,54);assert.equal(log().mode,'start');
    step(29);assert.equal(t.maxHp-t.hp,54);
    const guards=[[30,27],[31,24],[29,24],[30,22]].slice(0,n).map(([x,y])=>add('flyer',x,y,foe));
    step(1);
    const k=Math.min(3,n);
    assert.equal(t.maxHp-t.hp,135-27*k);assert.equal(log().count,k);
    assert.equal(log().amount,81-27*k);assert.equal(log().resolved,1.5);
    assert.equal(worker.hp,worker.maxHp);assert.equal(worker.breakTime,0);
    assert.equal(guards.filter(a=>a.breakTime&&a.hp<a.maxHp).length,k);
    if(n===4)assert.equal(guards[0].hp,guards[0].maxHp);
    step(2);assert.equal(s.blades.length,0);assert.equal(t.maxHp-t.hp,135-27*k);
  }
});

test('撤兵、断视野、剑冕阵亡、拆掉原建筑均有不同结算，不追踪改建的新目标',()=>{
  for(const mode of ['siege','fog','lost','fell']){
    const {s,h,foe,hero,add,cast,log,step}=field();hero(h);
    const t=add('tower',30,24,foe),a=add('heavy',30,26,foe),b=add('flyer',30,22,foe);
    pin(s,h,t);cast();step(2);a.y=27.05;
    s.visible=(k,x,y)=>k!==0||mode!=='fog'&&y!==22;
    if(mode==='lost')s._damage(t,h,3000);
    if(mode==='fell')s._damage(h,t,3000);
    const fresh=add('tower',30,24,foe);
    step(30);assert.equal(log().mode,mode);assert.equal(log().count,0);
    assert.ok([a,b,fresh].every(v=>v.hp===v.maxHp));
    if(mode!=='fell')assert.equal(t.maxHp-t.hp,mode==='siege'?135:54);
    if(mode==='lost'){
      const next=add('sage',21);s._xp(next,280);
      assert.match(s.promoteError(next),/已晋升/);assert.equal(s.heroTimers(0).length,1);
    }
  }
});

test('自动万剑不追孤兵，AI 不打迷雾目标或打断撤退，星转在英雄身旁结算一次',()=>{
  const {s,h,d,foe,hero,add,step}=field();hero(h);
  const a=add('melee',29),t=add('tower',32,24,foe),v=add('heavy',30,26,foe);
  const b=new Bot(s,0,2);s.players[0].tech.shrine=2;a.cd=h.cd=11;
  s.visible=(k,x)=>x!==32;assert.ok(!b.useful(h,d.advanced,[t,v]));
  assert.ok(s._cast(h,'advanced',true));assert.equal(h.advancedCd,0);
  s.visible=()=>true;h.order={type:'move',x:21,y:24};
  assert.ok(!b.useful(h,d.advanced,[v,t]));assert.ok(s._cast(h,'advanced',true));
  h.order={type:'hold'};assert.ok(b.useful(h,d.advanced,[v,t]));
  assert.equal(s._cast(h,'advanced',true),'');assert.equal(h.advancedCd,35);assert.equal(a.cd,8);assert.equal(h.cd,8);
  assert.equal(a.furyTime,4);assert.equal(a.fury,.25);step(30);assert.ok(a.cd>6.4&&a.cd<6.6);
});

test('守方 AI 只对已显示的金圈做出反应，留出反应时间，撤退兵不折返',()=>{
  const {s,h,foe,hero,add,step,cast}=field();hero(h);
  const t=add('tower',30,24,foe),a=add('flyer',30,27.4,foe);
  const b=new Bot(s,foe,2);b.army=[a];a.order={type:'idle'};pin(s,h,t);cast();
  const f=s.blades[0];b.guardBlades(f);assert.equal(a.order.type,'idle');
  step(5);s.visible=()=>false;b.guardBlades(f);assert.notEqual(a.order.type,'move');
  s.visible=()=>true;b.retreating.set(a.id,2);b.guardBlades(f);assert.notEqual(a.order.type,'move');
  b.retreating.delete(a.id);b.guardBlades(f);assert.equal(a.order.type,'move');step(25);
  assert.equal(t.maxHp-t.hp,108);assert.equal(a.breakTime,5);
});
