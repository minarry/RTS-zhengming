'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../src/data');
require('../src/terrain');
require('../src/sim');

function arena(race,foe=1) {
  const map=Terrain.maps()[0];
  map.tiles.fill(0);
  map.nodes=[];
  const s=new Sim({map,races:[race,foe],fog:false});
  for(const e of s.entities)if(e.type!=='base')s._remove(e);
  s._cleanup();
  s.players[0].res.fill(10000);
  s.players[0].tier=3;
  return s;
}
const spawn=(s,type,x=20,y=20,team=0)=>s._spawn(team,type,{x,y},true);
const cmd=(s,b,type='research',what)=>s.command(b.team,{type,what,ids:[b.id]});
function ticks(s,n){for(let i=0;i<n;i++)s.step()}
function hit(s,e,t) {
  const hp=t.hp;
  s._strike(e,t,DATA.races[e.race].defs[e.type]);
  return hp-t.hp;
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);

test('each new school must be built with its prerequisite and produces a rank-gated elite',()=>{
  for(const [race,r] of DATA.races.entries())for(const branch of ['forge','shrine']){
    const s=arena(race),p=s.players[0],worker=spawn(s,'worker',17);
    const d=r.defs[branch], [first,elite]=d.trains, study=r.paths[branch].levels[0];
    const build=()=>s.command(0,{type:'build',ids:[worker.id],what:branch,x:20,y:20});
    assert.match(build(),/建造/);
    spawn(s,d.requires[0],11);
    assert.equal(build(),'');
    const b=s.entities.find(e=>e.type===branch);
    assert.ok(cmd(s,b));
    assert.ok(cmd(s,b,'train',first));
    ticks(s,20*(d.time+2));
    assert.equal(b.progress,1);
    assert.equal(s.canTrain(b,first),true);
    assert.equal(s.canTrain(b,elite),false);
    assert.match(cmd(s,b,'train',elite),/研习/);
    const startPop=p.pop,res=p.res.slice();
    assert.equal(cmd(s,b),'');
    assert.equal(p.pop,startPop);
    assert.deepEqual(p.res,res.map((v,i)=>v-study.cost[i]));
    ticks(s,study.time*20-1);
    assert.equal(p.tech[branch],0);
    assert.ok(b.queue[0].progress>.9);
    assert.ok(cmd(s,b,'train',elite));
    s.step();
    assert.equal(p.tech[branch],1);
    assert.equal(s.events.at(-1).type,'research');
    assert.equal(s.events.at(-1).branch,branch);
    assert.equal(s.events.at(-1).level,1);
    assert.equal(cmd(s,b,'train',elite),'');
    ticks(s,r.defs[elite].time*20);
    const unit=s.entities.find(e=>e.type===elite);
    assert.equal(unit.air,r.defs[elite].air);
    assert.equal(p.pop,startPop+r.defs[elite].pop);
  }
});

test('duplicate schools share research, both rank I paths coexist and either rank II excludes the other',()=>{
  for(let race=0;race<4;race++)for(const branch of ['forge','shrine']){
    const s=arena(race),p=s.players[0];
    const other=branch==='forge'?'shrine':'forge';
    const A=spawn(s,branch),B=spawn(s,other,27),A2=spawn(s,branch,35);
    assert.ok(cmd(s,s.get(p.base)));
    assert.ok(s.command(1,{type:'research',ids:[A.id]}));
    assert.equal(cmd(s,A),'');
    assert.match(cmd(s,A2),/队列/);
    assert.equal(cmd(s,B),'');
    ticks(s,20*15);
    assert.deepEqual(p.tech,{forge:1,shrine:1});
    assert.match(cmd(s,A2),/二阶需要/);
    spawn(s,'relic',11);
    assert.equal(cmd(s,B),'');
    assert.match(cmd(s,A),/另一流派/);
    assert.equal(cmd(s,B,'cancel'),'');
    assert.equal(cmd(s,A2),'');
    ticks(s,20*23);
    assert.equal(p.tech[branch],2);
    assert.match(cmd(s,B),/已专精/);
    assert.match(cmd(s,A),/二阶/);
    assert.equal(s.canTrain(B,DATA.races[race].defs[other].trains[1]),true);
    s._remove(A2);
    s._cleanup();
    assert.equal(p.tech[branch],2);
    assert.equal(s.players[1].tech[branch],0);
  }
});

test('rank II permits later initiation in the other school, even if the first school falls',()=>{
  const s=arena(3),p=s.players[0],a=spawn(s,'shrine');
  spawn(s,'relic',14);
  for(let i=0;i<2;i++){assert.equal(cmd(s,a),'');ticks(s,22*20)}
  s._remove(a);
  s._cleanup();
  const b=spawn(s,'forge');
  assert.equal(cmd(s,b),'');
  ticks(s,15*20);
  assert.deepEqual(p.tech,{forge:1,shrine:2});
  assert.match(cmd(s,b),/已专精/);
});

test('mixed queues refund only cancelled work and release reservations on destruction',()=>{
  const s=arena(0),p=s.players[0],a=spawn(s,'forge'),b=spawn(s,'forge',30);
  p.res.fill(0);
  assert.equal(cmd(s,a),'资源不足');
  p.res.fill(1000);
  const before=p.res.slice();
  assert.equal(cmd(s,a,'train','warden'),'');
  assert.equal(cmd(s,a),'');
  ticks(s,10);
  assert.equal(a.queue[1].progress,0);
  assert.equal(cmd(s,a,'cancel'),'');
  assert.equal(cmd(s,a,'cancel'),'');
  assert.deepEqual(p.res,before);
  assert.equal(p.pop,0);
  assert.equal(cmd(s,a),'');
  ticks(s,20*4);
  assert.equal(cmd(s,a,'cancel'),'');
  assert.deepEqual(p.res,before);
  assert.equal(cmd(s,a),'');
  assert.equal(cmd(s,a,'train','warden'),'');
  const after=p.res.slice();
  s._damage(s.get(s.players[1].base),a,99999);
  assert.equal(p.pop,0);
  assert.deepEqual(p.res,after);
  assert.equal(p.tech.forge,0);
  assert.equal(cmd(s,b),'');
});

test('human masteries protect a formation or reveal targets and enhance aerial pressure',()=>{
  const s=arena(0),p=s.players[0],v=spawn(s,'vanguard'),archer=spawn(s,'ranged',21);
  const factory=spawn(s,'forge',12),sentry=spawn(s,'warden',18);
  const scout=spawn(s,'seeker',25),bomber=spawn(s,'avatar',29);
  const enemy=spawn(s,'melee',22,20,1),bird=spawn(s,'flyer',23,20,1),target=spawn(s,'house',26,20,1);
  assert.equal(hit(s,sentry,enemy),Math.round(sentry.damage*1.45*.85));
  assert.equal(enemy.slowTime,2);
  assert.equal(hit(s,scout,bird),Math.round(scout.damage*1.7));
  assert.equal(s._canHit(bomber,bird),false);
  s.fog=true;s._vision();
  assert.equal(s.visible(0,25,6),false);
  assert.equal(cmd(s,factory),'');
  p.tech={forge:2,shrine:1};
  s._vision();
  assert.equal(s.visible(0,25,6),true);
  assert.equal(s._damage(enemy,v,100),75);
  assert.equal(s._damage(enemy,archer,50),44);
  assert.equal(hit(s,archer,bird),Math.round(archer.damage*1.28*1.2));
  assert.equal(hit(s,archer,target),Math.round(archer.damage*1.35));
  p.tech={forge:1,shrine:2};
  assert.equal(hit(s,bomber,target),Math.round(bomber.damage*1.55*1.45*.85));
  close(bomber.attackPeriod,DATA.races[0].defs.avatar.period/1.25);
});

test('beast hunters silence casters, prey on the wounded and spread poison beyond secondary hits',()=>{
  const s=arena(1),p=s.players[0],wolf=spawn(s,'warden'),hound=spawn(s,'titan',19);
  const mage=spawn(s,'mage',21,20,1);
  assert.equal(hit(s,hound,mage),Math.round(hound.damage*1.45*1.2));
  assert.match(cmd(s,mage,'skill'),/禁法/);
  mage.hp=52;
  p.tech.forge=2;
  assert.equal(hit(s,wolf,mage),Math.round(wolf.damage*1.35*1.24*1.2));
  const oldMax=wolf.maxHp;
  wolf.hp=60;hound.hp=100;
  hit(s,wolf,mage);
  assert.equal(wolf.hp,83+wolf.maxHp-oldMax);assert.equal(hound.hp,123);
  p.tech={forge:1,shrine:2};
  const scorpion=spawn(s,'seeker'),hydra=spawn(s,'avatar');
  const targets=Array.from({length:6},(_,i)=>spawn(s,'heavy',22,20+i*.4,1));
  hit(s,scorpion,targets[0]);
  assert.equal(targets[0].slowTime,3);
  assert.equal(hit(s,hydra,targets[0]),Math.round(hydra.damage*1.23*.85));
  assert.equal(targets.filter(t=>t.burnPower===5).length,5);
});

test('spirit sword and star masteries modify veteran abilities, shields, healing and secondary damage',()=>{
  const s=arena(2),p=s.players[0],monk=spawn(s,'melee'),sword=spawn(s,'warden'),giant=spawn(s,'titan');
  const t=spawn(s,'heavy',21,20,1),other=spawn(s,'heavy',22,20,1);
  p.tech.forge=2;
  assert.equal(s._damage(t,monk,40),14);
  assert.equal(s._damage(t,monk,40),40);
  monk.cd=6;monk.advancedCd=12;
  hit(s,monk,t);
  assert.equal(monk.cd,4);assert.equal(monk.advancedCd,11);
  t.guardTime=3;t.guard=.7;
  assert.equal(hit(s,sword,t),Math.round(sword.damage*.85));
  hit(s,giant,t);
  assert.equal(giant.guard,.25);assert.equal(monk.guard,.25);
  p.tech={forge:1,shrine:2};
  const butterfly=spawn(s,'seeker'),bird=spawn(s,'avatar');
  const hp=monk.hp;
  hit(s,butterfly,t);
  assert.equal(monk.hp,hp+8);
  const before=other.hp;
  hit(s,bird,t);
  assert.equal(before-other.hp,Math.round(bird.damage*.42*1.65*.85));
  assert.equal(cmd(s,bird,'skill'),'');
  close(bird.cd,DATA.races[2].defs.avatar.skill.cd*.78);
});

test('ghost puppets disrupt attacks and death bursts credit each kill once even in opposing chains',()=>{
  const s=arena(3,3),p=s.players[0],giant=spawn(s,'titan'),puppet=spawn(s,'warden',19);
  const foe=spawn(s,'titan',21,20,1),neighbor=spawn(s,'melee',22.9,20,1);
  hit(s,puppet,foe);
  assert.equal(foe.hexTime,0); // The mechanical giant ignores mental attacks.
  hit(s,puppet,neighbor);
  assert.equal(neighbor.hexTime,3);
  hit(s,neighbor,giant);
  close(neighbor.attackPeriod,DATA.races[3].defs.melee.period/.75);
  hit(s,foe,giant);
  close(foe.attackPeriod,DATA.races[3].defs.titan.period);
  p.tech.forge=2;
  // The killer gets 12 HP for a kill. A max-level mechanical enemy at 75 HP
  // survives the 81-point base burst but not the 17-point pact bonus.
  s._xp(foe,999);
  foe.hp=75;
  const hp=neighbor.hp;
  s._damage(foe,giant,999);
  assert.equal(foe.hp,0);
  assert.equal(hp-neighbor.hp,81);
  assert.equal(puppet.fury,.18); // The puppet is ranged.
  assert.equal(s.players[0].kills,1);assert.equal(s.players[1].kills,1);
  s._cleanup();
  assert.ok(!s.get(foe.id)&&!s.get(giant.id));
});

test('ghost lamps drain on hit and shorten the night hunter cooldown after a lethal execution',()=>{
  const s=arena(3),p=s.players[0],boat=spawn(s,'seeker'),a=spawn(s,'avatar'),ally=spawn(s,'melee');
  const t=spawn(s,'heavy',21,20,1);
  boat.hp-=20;ally.hp=30;
  p.tech.shrine=2;
  const hp=boat.hp,damage=hit(s,boat,t);
  assert.equal(ally.hp,30+Math.round(damage*.7));
  assert.equal(boat.hp,hp+Math.round(damage*.14));
  t.hp=110;
  assert.equal(hit(s,a,t),Math.round(a.damage*1.6*1.42*.85));
  assert.equal(cmd(s,a,'skill'),'');
  assert.equal(t.hp,0);
  assert.equal(a.cd,1.25);
  const next=spawn(s,'heavy',24,20,1);
  for(const u of [a,boat,ally,next]){u.autoQ=false;u.attackCd=10}
  ticks(s,24);assert.match(cmd(s,a,'skill'),/冷却/);
  ticks(s,1);assert.equal(cmd(s,a,'skill'),'');
  assert.ok(next.hp<next.maxHp);assert.equal(a.cd,19);
});
