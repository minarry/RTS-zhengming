'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f);

function setup(race){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:[race,0],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const p=s.players[0];p.tier=3;
  const add=(k,x=24,y=24,t=0)=>s._spawn(t,k,{x,y},true);
  const hero=k=>{const u=add(k);s._xp(u,280);assert.equal(s._promote(u),'');return u};
  const cast=(u,k='advanced')=>assert.equal(s._cast(u,k),'');
  return {s,p,add,hero,cast};
}
test('shorter stronger effects reveal the previous remainder without extending it',()=>{
  const {hero,cast,p,s}=setup(1),u=hero('melee');
  p.tech.forge=1;cast(u);
  assert.deepEqual([u.fury,u.furyTime],[.4,4]);
  s._guard(u,{power:.2,duration:6});s._guard(u,{power:.4,duration:3});s._guard(u,{power:.5,duration:1});
  const step=n=>{while(n--)s._status(u)};
  step(20);assert.equal(u.guard,.4);
  step(40);assert.equal(u.guard,.2);
  step(20);assert.equal(u.fury,.38);assert.ok(Math.abs(u.furyTime-1)<1e-7);
  step(20);assert.equal(u.furyTime,0);step(20);assert.equal(u.guardTime,0);assert.ok(!u.hiddenBuffs);
});
test('a scout can refresh a short mark, never shorten a long mark and hold automatic Q',()=>{
  const {s,hero,add,cast}=setup(0),u=hero('seeker'),t=add('heavy',28,24,1);
  cast(u);u.autoQ=true;s._autoCast(u);
  assert.equal(u.cd,0);assert.equal(t.beaconTime,6);
  cast(u,'skill');assert.equal(t.beaconTime,6);
  u.cd=0;t.beaconTime=2;s._autoCast(u);assert.equal(t.beaconTime,4);
});
test('impact orders cover the actual target, respect fog, cap, range and owner',()=>{
  for(const rank of [0,1,2])for(const key of ['ranged','flyer','seeker']){
    const {s,p,hero,add,cast}=setup(1);p.tech.shrine=rank;
    const u=hero(key),t=add('melee',30,24,1),near=add('melee',23,24,1);
    const invisible=add('melee',30.05,24,1),worker=add('worker',30.12,24,1);
    const group=[t,...[.4,.8,1.2,1.7,3,3.5].map(d=>add('melee',30+d,24,1))];
    s.visible=(team,x)=>x!==invisible.x;
    u.order={type:'attack',target:t.id};cast(u);
    const fx=s.effects.find(f=>f.command);
    const limit=rank===2?6:4;
    assert.deepEqual([fx.x,fx.y,fx.radius,fx.recipients],[30,24,rank===2?3.25:2.5,limit]);
    assert.deepEqual(group.map(a=>a.weakTime),group.map((_,i)=>rank&&i<limit?2:0));
    assert.deepEqual([near.weakTime,near.slowTime,worker.weakTime,invisible.weakTime],[0,0,0,0]);
    assert.ok(group.slice(0,limit).every(a=>a.slowTime>=2));
  }
});
test('scout auto E waits one interval at most and manual orders bypass the delay',()=>{
  for(const mode of ['timeout','volley','target','manual']){
    const {s,hero,add,cast}=setup(0),h=hero('seeker'),a=add('ranged',25),t=add('heavy',31,24,1);
    add('heavy',31,25,1);h.autoE=true;
    if(mode==='target')h.order={type:'attack',target:t.id};
    if(mode==='volley')a.attackCd=1;
    s._autoCast(h);
    if(mode==='manual'||mode==='timeout'){
      assert.equal(h.advancedCd,0);
      if(mode==='manual')cast(h);
      else {s.tick+=5;s._autoCast(h)}
    }
    assert.ok(h.advancedCd>0);
    if(mode==='volley')assert.ok(Math.abs(a.attackCd-.3)<1e-8);
  }
});
test('healing signatures select distant casualties over nearby healthy units',()=>{
  const {s,hero,add,cast}=setup(3),u=hero('ranged');
  add('melee',25);add('melee',26);
  const a=add('melee',27);a.hp=a.maxHp-25;const t=add('heavy',30,24,1);
  cast(u);
  assert.ok(s.effects.some(f=>f.type==='signature'&&f.target===a.id));
  assert.equal(a.hp,a.maxHp-3);assert.ok(t.hp<t.maxHp);
});
test('nearby hostile calls and ranged signatures keep independent reach',()=>{
  const {s,p,hero,add,cast}=setup(1);p.tech.shrine=1;
  const h=hero('avatar'),a=add('melee',27,24,1),b=add('melee',29,24,1);cast(h);
  assert.deepEqual([a.weakTime,b.weakTime,a.slowTime,b.slowTime],[3,0,5,5]);
  assert.equal(s.effects.find(f=>f.command).x,h.x);
});
test('urgent troops take precedence over nearer troops; ties retain distance order',()=>{
  for(const [race,key] of [[0,'ranged'],[2,'melee'],[3,'melee']]){
    const {s,hero,add}=setup(race),h=hero(key),line=Array.from({length:7},(_,i)=>add('melee',24.5+i/2));
    line[6].hp=1;line[6].attackCd=2;line[6].silenceTime=3;
    const group=s.orderTargets(h,DATA.races[race].defs[key].advanced.branch).troops;
    assert.deepEqual(group.map(t=>t.id),[h,line[6],...line.slice(0,4)].map(t=>t.id));
  }
});
test('return charge applies to one successful Q, expires after four seconds and never stacks',()=>{
  const {s,p,hero,add,cast}=setup(2);p.tech.forge=1;
  const h=hero('warden'),a=add('ranged',25),b=add('mage',25);
  s._heroCall(h,'forge');s._heroCall(h,'forge');
  assert.equal(a.returnBonus,3);assert.ok(s._cast(a,'skill'));assert.equal(a.returnTime,4);
  add('melee',26,24,1);cast(a,'skill');
  assert.equal(a.cd,s.skillCooldown(a,'skill')-3);assert.equal(a.returnTime,0);
  for(let i=0;i<80;i++)s._status(b);
  assert.equal(b.returnTime,0);assert.equal(b.returnBonus,0);
});
test('Q before a return order when safe, E first to release a silenced ally',()=>{
  for(const emergency of [true,false]){
    const {s,p,hero,add}=setup(2);p.tech.forge=1;
    const h=hero('warden'),a=add('melee',25);a.silenceTime=emergency?2:0;
    add('heavy',26,24,1);add('heavy',27,24,1);
    h.autoQ=h.autoE=true;s._autoCast(h);
    assert.equal(!!h.advancedCd,emergency);assert.equal(!!h.cd,!emergency);assert.equal(a.silenceTime,0);
    s._autoCast(h);assert.equal(h.cd,emergency?12:10);
  }
});
test('purification covers a controlled ally behind healthy units and removes lingering ticks',()=>{
  for(const [race,key] of [[0,'mage'],[2,'seeker']]){
    const {s,hero,add,cast}=setup(race),u=hero(key),t=add('melee',27),foe=add('heavy',31,24,1);
    add('melee',25);add('melee',26);t.silenceTime=3;t.breakTime=3;t.hp-=55;
    s._ignite(foe,t,4);cast(u);
    assert.equal(t.silenceTime,0);
    if(!race){assert.equal(t.breakTime,0);assert.ok(t.burnTime)}
    else {assert.equal(t.burnTime,0);assert.equal(t.burns.length,0);assert.equal(t.breakTime,3)}
  }
});
test('lantern can trigger its order against machines without bypassing mental immunity',()=>{
  const {s,hero,add,cast}=setup(3),h=hero('ranged'),t=add('heavy',29.4,24,1);
  const before=t.hp;cast(h);assert.equal(before-t.hp,Math.round(22*1.15));assert.equal(t.mindHits,0);
  assert.ok(s.effects.some(f=>f.command));
});
test('only half-health casualties below the threshold get relief from slow',()=>{
  const {s,hero,add}=setup(3),u=hero('melee'),a=add('melee',26),b=add('melee',27);
  a.hp=a.maxHp*.5;b.hp=b.maxHp*.5-1;a.slowTime=b.slowTime=3;
  s._heroCall(u,'forge');
  assert.equal(a.slowTime,3);assert.equal(b.slowTime,0);
});
