'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f);
function arena(race,foe=0){
  const map=Terrain.maps()[0];map.tiles.fill(0);map.nodes=[];
  const s=new Sim({map,races:[race,foe],fog:false});
  for(const e of s.entities)if(e.type!=='base')s._remove(e);
  s._cleanup();s.players[0].res.fill(9999);
  return s;
}
test('Hold requires a fresh hit, two full seconds and an attack order; repeat commands cannot reset cooldown',()=>{
  const s=arena(0),u=unit(s,'melee'),t=enemy(s,'melee',30),worker=unit(s,'worker',15);
  const issue=(type,actor=u)=>assert.equal(s.command(0,{type,ids:[actor.id],x:26,y:20}),'');
  s._damage(t,u,5);issue('hold');ticks(s,40);assert(!s.canCounter(u));
  issue('move');issue('hold');s._damage(t,u,2);ticks(s,39);assert(!s.canCounter(u));
  issue('hold');s.step();assert(s.canCounter(u));u.attackCd=1;
  issue('attackMove');assert.equal(u.attackCd,.4);assert.equal(u.surgeTime,3);
  assert.equal(u.fury,.25);assert.equal(u.furyTime,3);
  const x=u.x;s.step();close(u.x-x,DATA.races[0].defs.melee.speed*1.25/20);
  issue('hold');ticks(s,59);assert.equal(u.surgeTime,0);
  s._damage(t,u,3);assert(!s.canCounter(u));
  ticks(s,299);s._damage(t,u,1);assert(!s.canCounter(u));
  s.step();assert(s.canCounter(u));s._fury(u,.5,5);
  order(s,u,t);assert.equal(u.fury,.5);assert.equal(u.surgeTime,3);
  issue('hold',worker);s._damage(t,worker,2);ticks(s,40);assert(!s.canCounter(worker));
});
function close(a,b){assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)}
test('counter windows expire exactly and cannot be carried through a move',()=>{
  const s=arena(1),a=unit(s,'melee'),t=enemy(s,'melee',30);
  s._order(a,{type:'hold'});s._damage(t,a,10);ticks(s,79);assert(s.canCounter(a));
  s.step();assert(!s.canCounter(a));s._damage(t,a,5);assert(s.canCounter(a));
  s._order(a,{type:'move',x:22,y:21});order(s,a,t);assert.equal(a.surgeTime,0);
});
const unit=(s,type,x=20,y=20,team=0)=>s._spawn(team,type,{x,y},true);
const enemy=(s,type='melee',x=21,y=20)=>unit(s,type,x,y,1);
const cast=(s,u)=>assert.equal(s.command(0,{type:'skill',ids:[u.id]}),'');
const hit=(s,u,t)=>{const hp=t.hp;s._strike(u,t,Affinity.unit(u));return hp-t.hp};
const ticks=(s,n)=>{for(let i=0;i<n;i++)s.step()};
const order=(s,u,t)=>assert.equal(s.command(0,{type:'attack',ids:[u.id],target:t.id}),'');
test('a paid secondary initiation takes half time, retains full cost, cancels normally and keeps one mastery',()=>{
  for(const race of [0,1,2,3])for(const path of ['forge','shrine']){
    const s=arena(race),p=s.players[0],other=path==='forge'?'shrine':'forge';
    p.tier=3;
    const a=unit(s,path),b=unit(s,other,25),study=DATA.races[race].paths[other].levels[0];
    const begin=u=>assert.equal(s.command(0,{type:'research',ids:[u.id]}),'');
    begin(a);const start=p.res.slice();begin(b);
    assert.equal(b.queue[0].time,study.time);
    assert.equal(s.command(0,{type:'cancel',ids:[b.id]}),'');
    assert.deepEqual(p.res,start);
    ticks(s,300);
    assert.equal(p.tech[path],1);
    const funds=p.res.slice();begin(b);
    assert.deepEqual(p.res,funds.map((v,i)=>v-study.cost[i]));
    ticks(s,study.time*10-1);assert.equal(p.tech[other],0);
    s.step();assert.equal(p.tech[other],1);
    unit(s,'relic',16);begin(b);
    assert.equal(b.queue[0].time,DATA.races[race].paths[other].levels[1].time);
    assert.match(s.researchError(a),/另一流派/);
  }
});
test('guarded casualties riposte on real healing, without granting attacks to healthy or unguarded allies',()=>{
  const s=arena(0),healer=unit(s,'mage'),a=unit(s,'melee'),b=unit(s,'melee'),c=unit(s,'melee');
  a.guardTime=c.guardTime=2;
  a.hp-=20;b.hp-=20;
  a.attackCd=b.attackCd=c.attackCd=.45;
  cast(s,healer);
  assert.equal(a.attackCd,0);assert.equal(b.attackCd,.45);assert.equal(c.attackCd,.45);
  assert(s.effects.some(f=>f.label==='并盾反击'));
});
test('beacon spreads, supports air main and Q hits only, honors focus and expires on time',()=>{
  const s=arena(0),a=unit(s,'seeker'),b=unit(s,'seeker'),ship=unit(s,'flyer'),bow=unit(s,'ranged');
  const t=enemy(s,'melee'),u=enemy(s,'ranged',24);
  cast(s,a);cast(s,b);
  assert.equal(t.beaconTime,4);assert.equal(u.beaconTime,4);
  assert.equal(hit(s,bow,t),bow.damage);
  assert.equal(hit(s,ship,t),Math.round(ship.damage*1.35));
  const hp=t.hp;order(s,ship,t);cast(s,ship);
  assert.equal(hp-t.hp,Math.round(24*.85*1.35));
  for(let i=0;i<80;i++)s._status(t);
  assert.equal(t.beaconTime,0);
  assert.equal(hit(s,ship,t),ship.damage);
  const tower=enemy(s,'tower',19);
  a.cd=0;order(s,a,tower);cast(s,a);assert.equal(tower.beaconTime,0);
});
test('pack snare checks previous health, can protect a pursuer despite an existing slow',()=>{
  const s=arena(1),wolf=unit(s,'warden'),t=enemy(s);
  t.hp=80;cast(s,wolf);
  assert(t.hp<t.maxHp*.5);assert.equal(wolf.guardTime,0);
  wolf.cd=0;wolf.autoQ=true;s._autoCast(wolf);
  assert.equal(wolf.guard,.25);assert.equal(wolf.guardTime,3);
});
test('sand sets up venom on machinery; splash resolves individually and periodic damage never rolls marks',()=>{
  const s=arena(1),scorpion=unit(s,'seeker'),hydra=unit(s,'avatar'),target=enemy(s,'heavy'),side=enemy(s,'melee',21,21);
  assert(!s._canHit(scorpion,target));
  order(s,scorpion,side);cast(s,scorpion);assert.equal(side.slowTime,3);
  side.slowTime=0;scorpion.cd=0;
  assert.equal(s.command(0,{type:'stop',ids:[scorpion.id]}),'');
  // A skill can hit the nearest machine even though a mental basic cannot target it.
  cast(s,scorpion);
  assert.equal(target.slowTime,3);assert.equal(target.mindHits,0);
  const hp=target.hp;cast(s,hydra);
  assert.equal(hp-target.hp,Math.round(35*1.15*1.4));
  assert.equal(target.burnPower,5);assert.equal(side.burnPower,5);
  assert.equal(target.elementMarks.水.hits,1);
  assert.equal(side.maxHp-side.hp,Math.round(10+14*.85+10)+Math.round(35*.85));
  s.tick=20;s._status(target);assert.equal(target.elementMarks.水.hits,1);
});
test('sword Q uses cover or slow to enter, pierces guard and respects manual focus',()=>{
  const s=arena(2),sword=unit(s,'warden'),near=enemy(s),shield=enemy(s,'melee',22);
  shield.guardTime=3;shield.guard=.7;sword.attackCd=.9;
  cast(s,sword);
  assert.equal(near.hp,near.maxHp);assert.equal(shield.maxHp-shield.hp,Math.round((15+17)*.8));
  assert.equal(sword.attackCd,0);assert.equal(sword.guardTime,3);
  order(s,sword,near);sword.cd=0;sword.attackCd=.5;cast(s,sword);
  assert.equal(sword.attackCd,.5);assert(near.hp<near.maxHp);
  sword.cd=0;near.slowTime=2;cast(s,sword);assert.equal(sword.attackCd,0);
});
test('dream helps wounded ranged and flying troops without replacing a stronger shield',()=>{
  const s=arena(2),a=unit(s,'seeker'),b=unit(s,'seeker'),front=unit(s,'melee'),fly=unit(s,'flyer'),d=unit(s,'mage'),e=unit(s,'ranged');
  for(const t of [b,front,fly,d,e]){t.cd=9;t.advancedCd=11;t.hp--}
  d.guard=.6;d.guardTime=4;fly.cd=2;cast(s,a);
  assert.deepEqual([b,front,fly,d,e].map(t=>t.cd),[9,9,0,6,6]);
  assert.equal(d.guard,.6);assert.equal(d.guardTime,4);
  assert.equal(e.advancedCd,11);
});
test('a pact death advances only nearby puppet cooldowns and never fires on worker deaths',()=>{
  const s=arena(3),a=unit(s,'warden'),far=unit(s,'warden',25),foe=enemy(s);
  a.cd=far.cd=6;s.players[0].tech.forge=1;
  const kill=type=>s._damage(foe,unit(s,type),500);
  kill('worker');assert.equal(a.cd,6);
  kill('melee');assert.equal(a.cd,1);
  kill('vanguard');assert.equal(a.cd,0);assert.equal(far.cd,6);
  assert(s.effects.some(f=>f.label==='牵魂再起'));
});
test('ferry waits for a rescue or two real wounds, with manual cast still available',()=>{
  const s=arena(3),a=unit(s,'seeker'),b=unit(s,'melee');
  b.hp=b.maxHp*.4;a.autoQ=true;s._autoCast(a);assert.equal(a.cd,0);
  b.hp--;const start=b.hp;s._autoCast(a);assert.equal(b.hp-start,35);
  a.cd=0;a.hp-=12;b.hp=b.maxHp-12;s._autoCast(a);assert.equal(a.cd,20);
  a.cd=0;b.hp-=20;cast(s,a);assert.equal(b.maxHp-b.hp,3);
});
