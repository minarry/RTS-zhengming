'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','validate'])require('../src/'+f);

function field(race,team=0){
  const map=Terrain.scenarios()[3];
  map.tiles.fill(0);map.nodes=[];map.zones=[];
  const races=[0,0];races[team]=race;
  const s=new Sim({map,races,fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const add=(type,x,y=24,t=team,done=true)=>{
    const u=s._spawn(t,type,{x,y},done);
    u.order={type:'hold'};u.attackCd=120;return u;
  };
  const step=n=>{for(let i=0;i<n;i++)s.step()};
  const strike=(e,t)=>s._strike(e,t,s._defs(e.team)[e.type]);
  const order=(u,type,extra={})=>s.command(team,{type,ids:[u.id],...extra});
  return {s,team,foe:1-team,add,step,strike,order};
}

test('营坪是两对可达的镜像营地，逐鹿不挡泉眼和限时通道',()=>{
  for(const map of Terrain.maps()){
    const s=new Sim({map,conquest:true,fog:false});
    const camps=map.zones.filter(z=>z.kind===3);
    assert.equal(camps.length,4);
    for(const z of camps){
      assert(s.canBuild(0,'station',z.x,z.y),map.name);
      assert(s.canBuild(1,'depot',z.x,z.y),map.name);
      assert(!s.war.layout.passages.some(p=>Math.hypot(p.x-z.x,p.y-z.y)<=z.r));
      assert(camps.some(q=>q.x+z.x===map.w-1&&q.y+z.y===map.h-1));
    }
  }
});
test('工地计入两座上限，费用和取消退款按实扣结算，营坪不强化防塔',()=>{
  for(let race=0;race<4;race++){
    const {s,add,order}=field(race);
    const w=add('worker',17),p=s.players[0],d=s._defs(0).station;
    const build=x=>order(w,'build',{what:'station',x,y:24});
    const initial=p.res.slice();
    assert(build(19));p.tier=2;assert(build(19));add('barracks',13,18);
    s.fog=true;s.sight[0].fill(0);assert(build(19));s.fog=false;
    assert.deepEqual(p.res,initial);
    s.map.zones.push({kind:3,x:19,y:24,r:3});
    const normal=add('station',30);
    assert.equal(build(19),'');
    const b=s.stations[0][1];
    assert.equal(b.radius,.5);assert.equal(s.sightRange(b),3);
    assert(Math.abs(s.buildRate(b)/s.buildRate(normal)-1.5)<1e-6);
    assert.deepEqual(p.res,initial.map((v,i)=>v-d.cost[i]));
    assert.match(build(22),/两座/);
    assert.equal(order(b,'cancel',{jobId:0}),'');
    assert.equal(s.stations[0].length,1);assert(s.grid.free(19,24));
    assert.deepEqual(p.res,initial.map((v,i)=>v-d.cost[i]+Math.floor(.75*d.cost[i])));
    assert.equal(s.sightRange(add('station',19)),10);
    assert.equal(s.sightRange(add('depot',19,21)),11);
    assert.equal(s.sightRange(add('tower',22)),10);
  }
});
test('拔营受击中止，手动取消不返款，满五秒拆除只返半价一次',()=>{
  const {s,add,order,step}=field(1,1);
  const b=add('station',24),attacker=add('ranged',29,24,0);
  const p=s.players[1],before=p.res.slice(),d=s._defs(1).station;
  assert(s.command(0,{type:'pack',ids:[b.id]}));
  assert.equal(order(b,'pack'),'');step(20);
  assert.equal(s._stationAt(b),undefined);
  s._damage(attacker,b,10);
  assert.equal(b.packAt,0);assert(order(b,'pack'));step(100);
  assert.equal(order(b,'pack'),'');assert.equal(order(b,'pack'),'');
  assert.deepEqual(p.res,before);
  assert.equal(order(b,'pack'),'');step(99);assert(s.get(b.id));step(1);
  assert(!s.get(b.id));assert.equal(s.stations[1].length,0);assert(s.grid.free(24,24));
  assert(order(b,'pack'));
  assert.deepEqual(p.res,before.map((v,i)=>v+Math.floor(d.cost[i]/2)));
});
test('旗台前后排交替和双远夹击分开判定，过时、同向和同一射手绕圈无效',()=>{
  const {s,add,step,strike,foe}=field(0);
  const b=add('station',21,22),u=add('melee',23),a=add('ranged',20),v=add('ranged',24,20);
  const t=add('titan',24,24,foe);t.hp=t.maxHp=5000;
  strike(u,t);strike(a,t);
  assert.equal(u.guard,.25);assert.equal(a.attackCd,a.attackPeriod);
  assert.equal(b.activations,1);strike(v,t);assert.equal(b.activations,1);
  for(const e of [u,a,v])e.attackCd=120;
  step(120);
  strike(a,t);Object.assign(a,{x:24,y:20});strike(a,t);strike(v,t);
  assert.equal(b.activations,1);
  v.attackCd=a.attackCd=120;step(41);
  Object.assign(a,{x:20,y:24});strike(a,t);
  assert.equal(b.activations,1);
  strike(v,t);assert.equal(b.activations,2);
  assert.equal(v.attackCd,v.attackPeriod-.65);
  assert.equal(v.guardTime,0);
  s._remove(b);strike(a,t);strike(v,t);
  assert.equal(v.attackCd,v.attackPeriod);
});
test('逐猎移速取高，入圈不叠加，首击截猎后需离圈且等满个人间隔',()=>{
  const {s,add,strike,step,foe}=field(1);
  const b=add('station',24),u=add('melee',21),f=add('flyer',21,22),w=add('worker',20,23);
  add('station',26);step(4);
  u.surgeTime=2;
  assert.equal(s.moveSpeed(u),s._defs(0).melee.speed*1.35);
  assert.equal(f.huntReady,undefined);assert.equal(w.huntReady,undefined);
  const t=add('titan',22,24,foe);
  strike(u,t);assert.equal(t.slowTime,1.5);
  t.slowTime=0;strike(u,t);assert.equal(t.slowTime,0);
  u.x=12;step(4);u.x=21;step(4);
  assert.equal(b.activations,1);step(320);assert.equal(b.activations,1);
  u.x=12;step(4);u.x=21;step(4);assert.equal(b.activations,2);
});
test('一座星枢就地接力，两座优先异地，排除英雄、同类、工人和 E',()=>{
  const {s,add,order}=field(2,1);
  const b=add('station',16),remote=add('station',37);
  const caster=add('melee',15),near=add('mage',17),away=add('ranged',36);
  const hero=add('vanguard',39),worker=add('worker',38),same=add('melee',35);
  hero.hero=true;
  for(const u of [hero,worker,same,near])u.cd=20;
  away.cd=9;away.advancedCd=37;
  assert.equal(order(caster,'skill'),'');
  assert.equal(away.cd,5);assert.equal(away.advancedCd,37);
  for(const u of [hero,worker,same,near])assert.equal(u.cd,20);
  assert.equal(b.activations,1);assert.equal(remote.activations,0);
  assert.equal(order(add('melee',14),'skill'),'');assert.equal(near.cd,20);
  s._remove(remote);s.tick=160;s.time=8;
  assert.equal(order(add('melee',13),'skill'),'');assert.equal(near.cd,16);
});
test('灯冢只记敌军造成的普通战兵阵亡，内圈按等级接伤员，余魂到期消散',()=>{
  const {s,add,foe,step}=field(3);
  const b=add('station',24),killer=add('ranged',33,24,foe);
  const loss=(type,hero=false)=>{const t=add(type,29);t.hero=hero;s._damage(killer,t,9999)};
  loss('worker');s.players[0].heroes=1;loss('vanguard',true);
  s._damage(s.spawnWild({x:31,y:26},0),add('melee',30),9999);
  assert.equal(b.souls.length,0);
  const low=add('ranged',22),old=add('melee',21),elite=add('warden',23);
  low.hp=10;old.hp=46;old.level=3;elite.hero=true;elite.hp=40;
  loss('ranged');loss('ranged');loss('ranged');
  assert.equal(b.souls.length,2);step(4);
  assert.equal(old.hp,82);assert.equal(low.hp,10);assert.equal(elite.hp,40);
  assert.equal(b.activations,1);assert.equal(b.souls.length,1);
  old.hp=old.maxHp;low.hp=low.maxHp;
  step(356);assert.equal(b.souls.length,0);
});
