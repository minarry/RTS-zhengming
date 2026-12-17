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
  const h=add('worker',24),d=DATA.races[1].defs.worker;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move,ledger};
}

const strike=(s,a,t)=>s._strike(a,t,DATA.races[a.race].defs[a.type]);

function point(s,h,t){
  assert.equal(s.command(h.team,{type:'attack',ids:[h.id],target:t.id}),'');
}

function imprint(field,h=field.h,x=30){
  const {s,add,cmd,foe}=field,a=add('ranged',x,24,foe);
  assert.equal(cmd(h,'skill'),'');
  strike(s,a,h);a.attackCd=100;
  return a;
}

test('筑巢只认完工者，维修不重复发经验，四级后停止',()=>{
  const {s,add,h}=field(),a=add('worker',24,25),b=add('house',25);
  const build=(w,p)=>{b.progress=p;b.hp=10;w.order={type:'build',target:b.id};s._construct(w)};
  build(h,.1);assert.equal(h.xp,0);
  build(a,.99999);assert.equal(a.level,2);assert.equal(a.xp,20);
  for(let i=0;i<20;i++)s._construct(h);
  assert.equal(h.xp,0);
  s._xp(a,210);build(a,.99999);assert.equal(a.xp,0);
});

test('卷鳞需要本人扛住可见地兵主击，同一次只记首处，首次经验不重复',()=>{
  const f=field(),{s,h,cmd,add,foe}=f;
  const a=imprint(f);
  assert.equal(h.level,2);assert.equal(h.xp,20);
  const b=add('ranged',29,25,foe);strike(s,b,h);
  assert.equal(s.scaleMark(h).primary,a.id);
  h.cd=h.guardTime=0;assert.equal(cmd(h,'skill'),'');
  strike(s,b,h);assert.equal(s.scaleMark(h).primary,b.id);assert.equal(h.xp,20);
  h.guardTime=0;assert.equal(s.scaleMark(h),null);
});

test('不可见攻击、技能、空袭及致命一击均不能留印',()=>{
  for(const k of ['fog','spell','air','fatal']){
    const {s,h,cmd,foe,add}=field(),a=add(k==='air'?'flyer':'ranged',29,24,foe);
    cmd(h,'skill');
    if(k==='fog')s.visible=()=>false;
    if(k==='fatal')h.hp=1;
    if(k==='spell')s._hit(a,h,DATA.races[0].defs.ranged.skill.parts);else strike(s,a,h);
    assert.equal(s.scaleMark(h),null,k);assert.equal(h.level,1,k);
  }
});

for(const side of [0,1])test('返震只结算一次，护甲和号令分开计算，侧别 '+side,()=>{
  const f=field(side),{s,h,step,add,cmd,hero,foe,cast,log}=f;
  hero(h);
  const w=add('worker',26),a=imprint(f,w),v=add('worker',25,22),c=add('worker',24,26);
  const air=add('flyer',30,23,foe),worker=add('worker',31,24,foe);
  const old=air.hp;
  step(13);assert.ok(cmd(h,'advanced'));assert.equal(h.advancedCd,0);
  step(1);assert.equal(s.recoilPlan(h).w,w);
  const cost=w.guardTime;
  cast();assert.equal(h.advancedCd,34);
  assert.equal(w.guardTime,0);assert.equal(s.scaleMark(w),null);
  assert.equal(a.slowTime,4);assert.equal(a.breakTime,3);assert.equal(air.hp,old);assert.equal(worker.slowTime,0);
  assert.equal(log().mode,'return');assert.equal(log().count,1);assert.equal(log().partner,w.id);
  assert.ok(Math.abs(log().extra-cost)<1e-6);
  assert.equal([w,v,c].filter(u=>u.surgeTime>0).length,2);
  assert.ok([w,v,c].every(u=>!u.furyTime));assert.ok(h.furyTime);
  assert.ok(cmd(h,'advanced'));
});

test('身边有战兵就交给战兵追击，点名近敌保留卷鳞',()=>{
  const f=field(),{s,foe,h,hero,step,cast,add,log}=f;
  hero(h);const w=add('worker',26),far=imprint(f,w);
  const escort=add('melee',24,25),near=add('melee',23,24,foe);
  step(14);assert.ok(s.recoilPlan(h));
  point(s,h,near);cast();
  assert.ok(w.guardTime);assert.ok(!w.surgeTime);assert.ok(escort.surgeTime&&escort.furyTime);
  assert.equal(near.slowTime,4);assert.equal(far.slowTime,0);assert.equal(log().mode,'local');
});

test('返震地印不跟人走，伤害半径和连线边界，断视野、破护或阵亡中止',()=>{
  const f=field(),{s,h,foe,add,step,cmd,hero}=f;
  hero(h);const w=add('worker',30,24),a=imprint(f,w,32);
  step(14);assert.ok(s.recoilPlan(h));
  a.x=34.26;assert.ok(!s.recoilPlan(h));assert.ok(cmd(h,'advanced'));
  const b=add('melee',32,26.25,foe);
  assert.equal(s.recoilPlan(h).targets[0],b);
  w.x=30.01;assert.equal(s.recoilPlan(h),null);w.x=30;
  const see=s.visible;
  s.visible=(team,x,y)=>x!==32||y!==24;assert.equal(s.recoilPlan(h),null);
  s.visible=(team,x,y)=>y!==26.25;assert.equal(s.recoilPlan(h),null);
  s.visible=see;w.guard=.35;assert.equal(s.recoilPlan(h),null);
  w.guard=.65;w.hp=0;assert.equal(s.recoilPlan(h),null);
});

test('自动返震尊重撤退，采集时能反击，不抢未到时机的单人护甲',()=>{
  const f=field(),{s,h,hero,step,add,move,log}=f;
  hero(h);const w=add('worker',26);
  imprint(f,w);step(14);
  assert.ok(s._cast(h,'advanced',true));
  move(20);add('melee',29,25,f.foe);assert.ok(s._cast(h,'advanced',true));
  h.order={type:'gather'};assert.equal(s._cast(h,'advanced',true),'');assert.equal(log().mode,'return');
});

test('高难度撤工不打断建筑修复，不用迷雾中的地印闪避',()=>{
  const f=field(),{s,add,foe,h,hero}=f;
  hero(h);const w=add('worker',26),a=imprint(f,w);
  a.order={type:'attack',target:w.id};
  const op=new Bot(s,foe,2),us=new Bot(s,0,2);
  op.enemies=[w,h];us.workers=[w];us.enemies=[a];
  w.hp=20;w.surgeTime=4;w.order={type:'build'};
  us.saveMiners();assert.equal(w.order.type,'build');
  s.visible=()=>false;op.dodgeScale();assert.equal(a.order.type,'attack');
  s.visible=()=>true;op.dodgeScale();assert.equal(a.order.type,'move');
  w.order={type:'gather'};us.saveMiners();assert.equal(w.order.type,'move');
});
