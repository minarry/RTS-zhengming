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
  const h=add('sage',24),d=DATA.races[3].defs.sage;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move,ledger};
}

const pin=(s,h,t)=>assert.equal(s.command(h.team,{ids:[h.id],type:'attack',target:t.id}),'');

const strike=(s,a,t)=>s._strike(a,t,DATA.races[a.race].defs[a.type]);
const hp=(a,n,m)=>{a.maxHp=m;a.hp=n;return a};
test('判官和专精的两个不同低血门槛，晋升回满生命且保留射程与攻击力',()=>{
  const {s,h,d,hero,add,foe,cmd}=field();
  assert.deepEqual([d.time,d.pop,h.hp,h.damage,h.radius,s.attackRange(h),s.moveSpeed(h)],[21,3,166,24,.37,7.35,1.68]);
  const target=add('ranged',30,24,foe);
  assert.equal(strike(s,h,hp(target,69,200)),38);
  assert.equal(strike(s,h,hp(target,70,200)),24);
  s.players[0].tech.shrine=2;
  assert.equal(strike(s,h,hp(target,80,200)),24);
  assert.equal(strike(s,h,hp(target,70,200)),34);
  assert.equal(strike(s,h,hp(target,69,200)),55);
  assert.ok(cmd(h,'promote'));s._xp(h,280);
  assert.deepEqual([h.level,h.maxHp,h.damage,s.attackInterval(h,d)],[4,266,35,1.7]);
  h.hp-=30;assert.equal(cmd(h,'promote'),'');
  assert.deepEqual([h.hp,h.damage,s.attackRange(h),s.attackInterval(h,d)],[299,35,7.35,1.7/1.1]);
  assert.equal(s.skillCooldown(h,'skill'),21);assert.equal(s.skillCooldown(h,'advanced'),38);
});

test('点卯先排除免疫、建筑与雾中单位，自动、手动与 AI 的四成和距离边界相同',()=>{
  for(const side of [0,1])for(const sign of [-1,1]){
    const {s,h,d,foe,add}=field(side),bot=new Bot(s,side,2);
    h.x=38;
    const v=hp(add('heavy',34,24,foe),1,300),w=hp(add('worker',33,24,foe),2,75),
      hidden=hp(add('mage',32,25,foe),3,70),far=hp(add('melee',38+sign*8.351,24,foe),4,140),
      t=hp(add('ranged',38+sign*8.35,24,foe),80,200);
    s.visible=(k,x,y)=>y!==25;
    const list=[v,w,hidden,far,t];
    assert.equal(s.docketTarget(h,d.skill),t);
    assert.ok(!bot.useful(h,d.skill,list));assert.ok(s._cast(h,'skill',true));
    assert.equal(h.cd,0);t.hp=79;assert.ok(bot.useful(h,d.skill,list));
    assert.equal(s._cast(h,'skill',true),'');assert.equal(t.hp,0);
    assert.deepEqual(list.slice(0,4).map(u=>u.hp),[1,2,3,4]);
    h.cd=0;assert.ok(s._cast(h,'skill',true));
  }
});

test('自动点卯考虑可见护体。双自动优先收残，普通兵能解决的目标不消耗生死簿',()=>{
  const {s,h,d,foe,add,hero}=field();hero(h);
  const t=hp(add('ranged',29,24,foe),41,100);t.guardTime=2;t.guard=.5;
  assert.equal(s.docketTarget(h,d.skill,true),null);
  t.guardTime=0;h.autoQ=h.autoE=true;
  s._autoCast(h);assert.equal(h.cd,21);assert.equal(t.hp,0);assert.equal(h.advancedCd,0);
});

test('点名四成边界的战兵立即半伤，低于四成直接双倍，朱批最多三战兵，工人不抢位',()=>{
  for(const side of [0,1])for(const n of [199,200]){
    const {s,h,hero,add,foe,cast,log}=field(side);hero(h);
    const t=hp(add('ranged',32.8,24,foe),n,500),w=hp(add('worker',32,24,foe),2,75),
      x=hp(add('melee',31,24,foe),10,150),y=add('melee',32,23,foe),z=add('melee',32.8,27,foe);
    pin(s,h,t);cast();assert.equal(t.hp,n-(n<200?180:45));
    assert.deepEqual([t,x,y,z,w].map(u=>u.weakTime),[5,5,5,0,0]);
    assert.equal(log().mode,n<200?'finish':'start');assert.equal(s.edicts.length,Number(n===200));
    assert.equal(w.hp,2);assert.equal(x.hp,10);
  }
});

test('同一普通兵连击、英雄、工人、战技和溅射不凑数，普通空军可补第二笔',()=>{
  const {s,h,hero,add,foe,cast,step,log,ledger}=field();hero(h);
  const t=hp(add('ranged',30,24,foe),1100,1100),a=add('ranged',26),b=add('flyer',28),
     w=add('worker',29),c=add('heavy',29,25),other=add('melee',30,25,foe);
  pin(s,h,t);cast();strike(s,h,t);strike(s,w,t);strike(s,c,other);s._hit(b,t,DATA.races[3].defs.flyer.skill.parts);
  assert.equal(log().count,0);
  strike(s,a,t);strike(s,a,t);assert.equal(log().count,1);
  strike(s,b,t);assert.equal(log().count,2);const before=t.hp;
  step(15);assert.equal(t.hp,before);step(1);assert.equal(t.hp,before-90);assert.equal(log().mode,'collect');
  assert.equal(log().amount,90);assert.equal(log().resolved,.8);
  assert.deepEqual(log().targets.map(x=>x.id),[a.id,b.id]);
  assert.equal(s.edicts.length,0);step(4);assert.equal(ledger.records.get(h.id).tactics.length,1);
});

test('合判只结算一次。已到 0.8 秒时第二名普通兵立即触发，不能递归或提前重开',()=>{
  const {s,h,hero,add,foe,cast,step,log,cmd}=field();hero(h);
  const t=hp(add('ranged',30,24,foe),150,180),a=add('ranged',26),b=add('ranged',27);
  cast();assert.ok(cmd(h,'advanced'));step(16);strike(s,a,t);strike(s,b,t);
  assert.equal(log().mode,'collect');assert.equal(t.hp,0);assert.equal(log().count,2);
  assert.ok(log().amount>0&&log().amount<=90);
  step(1);assert.equal(s.edicts.length,0);assert.equal(log().mode,'collect');
});

test('目标脱离视野、离开十格、到期、阵亡和大判阵亡都可打断，回到范围不恢复',()=>{
  for(const mode of ['fog','range','expire','lost','down']){
    const {s,h,hero,add,foe,cast,step,log}=field();hero(h);
    const t=hp(add('ranged',30,24,foe),600,600),a=add('ranged',28);
    cast();strike(s,a,t);t.x=34;step(1);assert.equal(log().count,1);
    if(mode==='fog')s.visible=(k,x)=>k===foe||x!==34;
    if(mode==='range')t.x=34.001;
    if(mode==='lost')s._damage(t,h,1000);
    if(mode==='down')s._damage(a,t,1000);
    if(mode==='expire'){step(78);assert.equal(s.edicts.length,1)}
    step(1);assert.equal(log().mode,mode);assert.equal(s.edicts.length,0);
    s.visible=()=>true;t.x=30;step(5);assert.equal(log().amount,0);
    if(mode==='lost'){
      const other=add('sage',21);s._xp(other,280);
      assert.match(s.promoteError(other),/已晋升/);assert.equal(s.heroTimers(0).length,1);
    }
  }
});

test('自动勾名需要能跟进的两人，避开落单工人、无效目标和移动指令',()=>{
  const {s,h,d,foe,hero,add}=field();hero(h);
  const b=new Bot(s,0,2),t=hp(add('melee',30,24,foe),400,400),a=add('ranged',25),v=add('ranged',26);
  const w=hp(add('worker',29,23,foe),1,75);a.attackCd=1;
  assert.ok(!b.useful(h,d.advanced,[t,w]));assert.ok(s._cast(h,'advanced',true));
  v.attackCd=2;assert.ok(b.useful(h,d.advanced,[t,w]));
  hp(t,50,100);assert.ok(!b.useful(h,d.advanced,[t,w]));
  hp(t,400,400);s.visible=(k,x)=>x!==30;assert.ok(!b.useful(h,d.advanced,[t,w]));
  s.visible=()=>true;h.order={type:'move',x:20,y:22};
  assert.ok(!b.useful(h,d.advanced,[t]));assert.ok(s._cast(h,'advanced',true));
  h.order={type:'hold'};assert.equal(s._cast(h,'advanced',true),'');assert.equal(w.hp,1);
  assert.equal(s.edicts[0].primary,t.id);
});

test('引灯只随首击生效，按研习档位判断治疗、边界、人数及普攻回转',()=>{
  for(const rank of [0,1,2]){
    const {s,h,foe,hero,add,cast,step}=field();hero(h);s.players[0].tech.shrine=rank;
    const t=hp(add('titan',30,24,foe),600,600),a=hp(add('melee',24+(rank===2?5:4)),90,151);
    a.attackCd=2;cast();assert.equal(a.hp,rank?110:90);assert.equal(a.attackCd,1.4);
    step(20);assert.equal(a.hp,rank?110:90);assert.equal(t.weakTime>0,true);
  }
});

test('中高难度守军看得见大判才撤，留出反应时间，不覆盖原先的撤退命令',()=>{
  const {s,h,foe,hero,add,cast,step}=field();hero(h);
  const b=new Bot(s,foe,2),t=hp(add('ranged',32,24,foe),400,400);t.order={type:'idle'};
  cast();const f=s.edicts[0];b.evadeEdict(f);assert.notEqual(t.order.type,'move');step(5);
  s.visible=(k,x)=>k!==foe||x!==24;b.evadeEdict(f);assert.notEqual(t.order.type,'move');
  s.visible=()=>true;b.retreating.set(t.id,4);b.evadeEdict(f);assert.notEqual(t.order.type,'move');
  b.retreating.delete(t.id);b.evadeEdict(f);assert.equal(t.order.type,'move');
  step(35);assert.equal(s.edicts.length,0);assert.equal(f.mode,'range');
});
