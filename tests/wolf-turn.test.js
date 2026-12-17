'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai'])require('../src/'+f);
const wolf=DATA.races[1].defs.warden;

function game(team=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:team?[0,1]:[1,0],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const add=(type,x,y=24,t=team)=>{
    const u=s._spawn(t,type,{x,y},true);
    u.order={type:'hold'};u.attackCd=120;return u;
  };
  const foe=(x=25.5,y=24,type='titan')=>add(type,x,y,1-team);
  const h=add('warden',24);
  const order=(type,t)=>s.command(team,{type,ids:[h.id],target:t?.id});
  const promote=()=>{s._xp(h,280);assert.equal(order('promote'),'')};
  const step=(n=1)=>{for(let i=0;i<n;i++)s.step()};
  const strike=t=>{assert.equal(order('attack',t),'');h.attackCd=0;step();h.attackCd=120};
  return {s,h,add,foe,step,promote,order,strike};
}

test('Q calls the nearest two ordinary ground fighters on either side, respecting the 8-tile boundary and slower orders',()=>{
  for(const team of [0,1]){
    const {h,s,add,foe,order,step}=game(team);
    const t=foe();t.hp=t.maxHp/2;
    const a=add('ranged',16),b=add('melee',20),outside=add('ranged',15.9);
    const worker=add('worker',23),air=add('flyer',23,25),hero=add('melee',23,23);
    s._xp(hero,280);s._promote(hero);
    const base=s.moveSpeed(a);a.slowTime=1;
    assert.equal(order('skill'),'');
    assert.equal(h.guardTime,0);assert.equal(t.slowTime,3);
    assert.equal(a.surgeTime,3);assert.equal(b.surgeTime,3);
    assert.equal(a.slowTime,1);assert.equal(a.order.type,'hold');
    for(const u of [h,hero,worker,air,outside])assert.equal(u.surgeTime,0);
    step(20);assert.equal(s.moveSpeed(a),base*1.25);
    step(40);assert.equal(s.moveSpeed(a),base);
  }
});

test('Q has one outcome per cast, checks HP before damage, and never shortens a longer haste',()=>{
  const {h,add,foe,order}=game();
  const a=add('melee',23),b=add('melee',22),c=add('melee',21);
  a.surgeTime=4;
  const t=foe(),low=foe(25,25);low.hp=low.maxHp*.49;
  assert.equal(order('skill'),'');assert.equal(h.guardTime,3);
  assert.equal(b.surgeTime,0);assert.equal(a.surgeTime,4);
  h.cd=0;h.guardTime=0;low.hp=low.maxHp;t.hp=t.maxHp/2+1;
  assert.equal(order('skill'),'');assert.ok(t.hp<t.maxHp/2);
  assert.equal(a.surgeTime,4);assert.equal(b.surgeTime,3);assert.equal(c.surgeTime,0);
  assert.equal(h.guardTime,0);
});

test('harvesting units can be finished but never open a turn or rally the pack',()=>{
  const {h,add,foe,promote,order}=game();
  const a=add('melee',22),w=foe(25,24,'worker');
  promote();assert.equal(order('skill'),'');assert.equal(a.surgeTime,0);
  w.hp=1;assert.equal(order('advanced'),'');assert.ok(w.hp<=0);assert.ok(!h.turn);
});

test('E keeps its lowest-ratio target, opens even on a kill, spends once and only frees the closest two ground troops',()=>{
  for(const team of [0,1]){
    const {h,s,add,foe,promote,order,strike,step}=game(team);
    const first=foe(22.5,24),second=foe(),third=foe(24,25.5);
    first.hp=1;
    const a=add('melee',26.5),b=add('ranged',27.5),c=add('melee',28.5);
    const worker=add('worker',25.5,23),air=add('flyer',25.5,25);
    for(const u of [a,b,c,worker,air])u.slowTime=5;
    b.rootTime=3;b.threadTime=2;b.silenceTime=3;
    promote();assert.equal(order('attack',second),'');assert.equal(order('advanced'),'');
    assert.equal(h.turn.primary,first.id);assert.ok(first.hp<=0);
    const hp=second.hp;strike(second);
    assert.ok(second.hp<hp);assert.equal(h.turn,null);assert.equal(second.rootTime,1.5);
    for(const u of [a,b]){assert.equal(u.slowTime,0);assert.equal(u.rootTime,0);assert.ok(u.surgeTime>=2)}
    assert.equal(b.threadTime,0);assert.ok(b.silenceTime>0);
    for(const u of [c,worker,air])assert.ok(u.slowTime>0);
    assert.equal(s.effects.find(x=>x.label==='断后').freed,2);
    strike(third);assert.equal(third.rootTime,0);
    step(29);assert.equal(second.rootTime,0);
  }
});

test('staying on the same target, a lethal hit, or a hit without an escort leaves the window unspent',()=>{
  const {h,add,foe,promote,order,strike}=game();
  const first=foe(),second=foe(24,25.5),third=foe(22.5);
  const a=add('melee',24,31.6);
  promote();assert.equal(order('advanced'),'');
  strike(first);assert.equal(first.rootTime,0);assert.ok(h.turn);
  strike(second);assert.ok(h.turn);assert.equal(second.rootTime,0);
  third.hp=1;a.y=24;strike(third);assert.ok(h.turn);
  a.y=31.5;strike(second);assert.equal(second.rootTime,1.5);assert.ok(!h.turn);
});

test('a delayed strike must land strictly before 4 s, and cannot renew a stronger root',()=>{
  for(const ticks of [78,79]){
    const {h,add,foe,promote,order,strike,step}=game();
    const first=foe(),second=foe(24,25.5),a=add('melee',23);
    first.hp=100;a.slowTime=7;second.rootTime=8;
    promote();assert.equal(order('advanced'),'');step(ticks);strike(second);
    assert.ok(!h.turn);assert.equal(a.slowTime>0,ticks===79);assert.ok(second.rootTime>3.9);
  }
});

test('auto E and AI wait without need, recognize an endangered ordinary ally, and never target a hidden pursuer',()=>{
  const {h,s,add,foe,promote,step}=game();
  const first=foe(),second=foe(24,25.5),a=add('ranged',22);
  first.hp=first.maxHp*.75;promote();
  const bot=new Bot(s,0,2),ready=()=>bot.useful(h,wolf.advanced,[first,second]);
  assert.equal(ready(),false);assert.ok(s._cast(h,'advanced',true));
  a.slowTime=4;
  const visible=s.visible;s.visible=(team,x,y)=>x!==second.x||y!==second.y;
  assert.equal(ready(),false);assert.ok(s._cast(h,'advanced',true));assert.ok(!h.turn);
  s.visible=visible;
  assert.equal(ready(),true);h.focus=first.id;h.attackCd=0;h.autoE=true;
  s._autoCast(h);assert.equal(h.turn.primary,first.id);step();
  assert.equal(second.rootTime,1.5);assert.equal(a.slowTime,0);
});

test('rescue ends the earth slow label without bypassing its lock or removing unfinished stacks',()=>{
  const {s,add,foe,promote,order,strike,step}=game();
  const first=foe(),second=foe(24,25.5),a=add('melee',23),b=add('ranged',22);
  for(let i=0;i<3;i++)s._mark(first,a,'土');
  s._mark(first,b,'土');
  assert.match(Affinity.status(a),/沉重/);
  promote();assert.equal(order('advanced'),'');strike(second);
  assert.doesNotMatch(Affinity.status(a),/沉重/);
  assert.equal(a.slowTime,0);assert.equal(b.elementMarks.土.hits,1);
  s._mark(first,a,'土');assert.equal(a.elementMarks.土.hits,0);
  step(60);s._mark(first,a,'土');assert.equal(a.elementMarks.土.hits,1);
});

test('explicit orders keep first contact and movement commands never auto-cast E or force a switch',()=>{
  const {h,s,add,foe,promote,order,strike}=game();
  const first=foe(),second=foe(24,25.5),a=add('ranged',22);
  first.hp=first.maxHp*.75;a.slowTime=4;promote();
  h.order={type:'move',x:18,y:24};assert.ok(s._cast(h,'advanced',true));assert.ok(!h.turn);
  assert.equal(order('attack',first),'');assert.equal(s._cast(h,'advanced',true),'');
  strike(first);assert.ok(h.turn);assert.equal(second.rootTime,0);assert.ok(a.slowTime>0);
  strike(second);assert.ok(!h.turn);assert.equal(a.slowTime,0);
});
