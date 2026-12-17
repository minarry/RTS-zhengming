'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai'])require('../src/'+f);
const defs=DATA.races[0].defs,{skill:q,advanced:e}=defs.seeker;
function setup(team=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:[0,0],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const add=(type,x,y=24,t=team)=>{
    const u=s._spawn(t,type,{x,y},true);
    u.order={type:'hold'};u.attackCd=200;return u;
  };
  const foe=(type='titan',x=30,y=24)=>add(type,x,y,1-team);
  const ticks=n=>{for(let i=0;i<n;i++)s.step()};
  const cast=(u,type='advanced')=>s.command(team,{type,ids:[u.id]});
  const hero=u=>{s._xp(u,280);assert.equal(cast(u,'promote'),'');return u};
  const flights=()=>s.effects.filter(f=>f.volley);
  const h=hero(add('seeker',24));
  return {s,h,add,foe,cast,ticks,hero,flights};
}

test('volley spends a real attack after a half-second warning and caps simultaneous support on both teams',()=>{
  for(const team of [0,1]){
    const {s,h,add,foe,cast,ticks,flights}=setup(team);
    const t=foe(),group=[22.6,23.1,23.6].map((x,i)=>add('flyer',x,23+i));
    for(const a of group)a.attackCd=0;
    assert.equal(cast(h),'');const hp=t.hp;
    ticks(9);assert.equal(t.hp,hp);assert.equal(flights().length,0);
    ticks(1);const shots=flights();
    assert.equal(shots.length,2);assert.ok(t.hp<hp);
    assert.deepEqual(shots.map(a=>a.source),group.slice(0,2).map(u=>u.id));
    assert.ok(shots.every(f=>f.leader===h.id&&f.target===t.id));
    assert.equal(s.flights[team],null);
    assert.ok(group[0].attackCd>0&&group[1].attackCd>0);assert.equal(group[2].attackCd,0);
    assert.equal(group[0].attackCd,s.attackInterval(group[0],defs.flyer));
  }
});

test('extended shots keep normal primary damage, regular fire still earns the mark, one shot per supporter',()=>{
  const hit=(x,mark)=>{
    const {s,add,foe,h,ticks,cast}=setup();
    const a=add('flyer',x),t=foe();
    if(mark)assert.equal(cast(h),'');
    const hp=t.hp;a.attackCd=.5;ticks(10);const damage=hp-t.hp;
    if(x===23){
      assert.deepEqual(s.flights[0].spent,[a.id]);
      a.attackCd=0;ticks(42);assert.equal(t.hp,hp-damage);
    }
    return damage;
  };
  const plain=hit(25,false);
  assert.ok(plain>0);assert.equal(hit(23,true),plain);assert.ok(hit(25,true)>plain);
});
test('visibility, cooldown, distance and the exact end tick are rechecked before firing',()=>{
  for(const mode of ['fog','far','expired','last','killed','targetLost']){
    const {s,h,add,foe,cast,ticks,flights}=setup();
    const t=foe(),u=add('flyer',23);
    assert.equal(cast(h),'');
    if(mode==='fog')s.visible=()=>false;
    if(mode==='far')u.x=30-t.radius-defs.flyer.range-e.volley.reach-.01;
    if(mode==='killed')s._damage(t,h,9999);
    if(mode==='targetLost')s._damage(h,t,9999);
    u.attackCd=mode==='expired'?3:2.95;
    ticks(60);assert.equal(flights().length,mode==='last'?1:0,mode);assert.equal(s.flights[0],null);
  }
});
test('ground troops, heroes, forbidden air targets and explicit movement cannot become wing support',()=>{
  for(const mode of ['ground','hero','wrongTarget','move','air']){
    const {s,h,add,foe,hero,cast,ticks,flights}=setup();
    const t=mode==='air'?foe('flyer'):foe();
    const u=add(mode==='ground'?'ranged':mode==='air'?'avatar':'flyer',mode==='ground'||mode==='air'?21:23);
    if(mode==='hero')hero(u);
    if(mode==='move')u.order={type:'move',x:19,y:24};
    if(mode==='wrongTarget')u.order={type:'attack',target:foe('melee',39).id};
    assert.equal(s._wingSupport(h,t,e.volley),0,mode);
    assert.equal(cast(h),'');u.attackCd=0;ticks(12);assert.equal(flights().length,0,mode);
  }
});
test('protect a nearby focus, but explicit attack orders can steer a wing onto the marked back line',()=>{
  for(const direct of [false,true]){
    const {s,h,add,foe,cast,ticks,flights}=setup();
    const u=add('flyer',23),local=foe('melee',26),far=foe();
    h.order={type:'attack',target:far.id};
    assert.equal(cast(h),'');
    u.focus=local.id;u.attackCd=.5;
    if(direct)assert.equal(s.command(0,{type:'attack',ids:[u.id],target:far.id}),'');
    const hp=local.hp;ticks(10);
    assert.equal(flights().length,direct?1:0);
    if(direct)assert.equal(flights()[0].target,far.id);
    else assert.ok(local.hp<hp);
  }
});
test('only living combatants actually hit by E qualify, including bounces, never workers or fresh Q marks',()=>{
  const {s,h,add,foe,cast,ticks,flights}=setup();
  const u=add('seeker',23),worker=foe('worker',29.5),main=foe('melee',30),side=foe('titan',30.5,25);
  main.hp=5;h.order={type:'attack',target:main.id};assert.equal(cast(h),'');
  assert.deepEqual(s.flights[0].targets,[side.id]);assert.ok(!s.flights[0].targets.includes(worker.id));
  const fresh=foe('melee',29.8,22);fresh.beaconTime=4;
  u.attackCd=0;ticks(10);assert.equal(flights()[0].target,side.id);
});
test('ordinary scouts lead a nearby wing on auto Q but a direct order wins and a hidden contact does not count',()=>{
  for(const mode of ['auto','direct','hidden']){
    const {s,add,foe}=setup();
    const scout=add('seeker',24,20),a=foe('melee',25,20),b=foe('ranged',30,20);
    add('flyer',33,21).attackCd=0;
    if(mode==='direct')scout.order={type:'attack',target:a.id};
    if(mode==='hidden')s.visible=(team,x)=>x!==b.x;
    assert.equal(s._cast(scout,'skill',true),'');assert.equal(b.beaconTime,mode==='auto'?4:0);
    assert.equal(a.beaconTime,mode==='auto'?0:4);
  }
});
test('hard AI and automatic orders conserve a lone low-value E even during an alarm, manual orders always work',()=>{
  const {s,h,foe,cast}=setup(),t=foe('melee');
  const b=new Bot(s,0,2,'auto');b.alarm=true;
  t.hp=5;assert.equal(b.useful(h,e,[t]),false);assert.ok(s._cast(h,'advanced',true));
  assert.equal(h.advancedCd,0);
  const second=foe('ranged',30,25);assert.ok(b.useful(h,e,[t,second]));
  s.visible=(team,x,y)=>y!==25;assert.equal(b.useful(h,e,[t,second]),false);
  t.hp=120;t.beaconTime=5;assert.equal(b.useful(h,q,[t]),false);
  t.beaconTime=2;assert.ok(b.useful(h,q,[t]));
  t.hp=5;assert.equal(cast(h),'');assert.ok(h.advancedCd>0);
});
