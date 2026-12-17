'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../src/data');
require('../src/terrain');
require('../src/sim');
require('../src/conquest');
require('../src/ledger');
require('../src/annals');
require('../src/missions');

const map=(Terrain.scenarios?.()||Terrain.maps())[0], human=DATA.races[0];
const unit=(s,type,team=0)=>s.entities.find(e=>e.team===team&&e.type===type);
const row=(team,type)=>team.types.find(r=>r.type===type);
const issue=(s,e,type,what,extra)=>assert.equal(s.command(e.team,{type,ids:[e.id],what,...extra}),'');
const advance=(s,seconds)=>{for(let i=0;i<seconds*20;i++)s.step()};
const sum=(...values)=>[0,1,2].map(i=>values.reduce((n,a)=>n+a[i],0));

function checkAccounts(team,player){
  const {initial,gathered,other,refund,spent,balance,byUse}=team.economy;
  assert.deepEqual(gathered,player.gathered);
  assert.deepEqual(balance,player.res);
  assert.deepEqual(sum(initial,gathered,other,refund),sum(balance,spent));
  assert.deepEqual(sum(...Object.values(byUse)),spent);
}

test('recording a match preserves the simulation and accounts for gathering and passive income on both sides',()=>{
  const opts={map,races:[0,2]},s=new Sim(opts),plain=new Sim(opts),ledger=new BattleLedger(s);
  for(const game of [s,plain]){
    issue(game,unit(game,'barracks',1),'train','melee');
    advance(game,63);
  }
  const result=ledger.finish();
  for(const key of ['players','entities','events','winner','time'])assert.deepEqual(s[key],plain[key]);
  assert.equal(result.duration,s.time);
  result.teams.forEach((team,i)=>{
    checkAccounts(team,s.players[i]);
    assert(team.samples.length>2);
    assert.equal(team.samples[0].time,0);
    assert.equal(team.samples.at(-1).time,s.time);
    assert.deepEqual(team.samples.at(-1).balance,s.players[i].res);
    assert.deepEqual(team.samples[0].balance,team.economy.initial);
  });
  assert.equal(result.teams[1].economy.other[2],63);
  assert.equal(row(result.teams[1],'melee').produced,1);
});

test('queue and site cancellations refund actual paid resources and do not count as production or combat losses',()=>{
  const s=new Sim({map}),ledger=new BattleLedger(s),b=unit(s,'barracks'),p=s.players[0];
  const {ranged,temple}=human.defs;
  assert.ok(s.command(0,{ids:[b.id],type:'train',what:'vanguard'}));
  issue(s,b,'train','ranged');
  issue(s,b,'cancel');
  const site=Array.from({length:map.w*map.h},(_,i)=>({x:i%map.w,y:Math.floor(i/map.w)}))
    .find(({x,y})=>s.canBuild(0,'temple',x,y));
  assert.ok(site);
  issue(s,unit(s,'worker'),'build','temple',site);
  issue(s,unit(s,'temple'),'cancel');
  issue(s,b,'train','ranged');
  advance(s,ranged.time+1);
  s._spawn(0,'ranged',{x:12,y:34});
  const team=ledger.finish().teams[0],{refund,byUse}=team.economy;
  checkAccounts(team,p);
  assert.deepEqual(refund,sum(ranged.cost,temple.cost.map(v=>Math.floor(v*.75))));
  assert.deepEqual(byUse.train,sum(ranged.cost,ranged.cost));
  assert.deepEqual(byUse.build,temple.cost);
  const r=row(team,'ranged');
  assert.deepEqual([r.initial,r.produced,r.reinforced,r.alive,r.lost],[1,1,1,3,0]);
  assert(team.types.every(t=>t.lost===0));
});

test('capital upgrades and research are charged at purchase and appear as milestones on completion',()=>{
  const s=new Sim({map}),p=s.players[0],forge=s._spawn(0,'forge',{x:16,y:33},true);
  p.res.fill(1000);
  const ledger=new BattleLedger(s),tier=DATA.upgrades[0],study=human.paths.forge.levels[0];
  issue(s,unit(s,'base'),'upgrade');
  advance(s,tier.time);
  issue(s,forge,'research');
  advance(s,study.time);
  const {teams,events}=ledger.finish();
  checkAccounts(teams[0],p);
  assert.deepEqual(teams[0].economy.byUse.upgrade,tier.cost);
  assert.deepEqual(teams[0].economy.byUse.research,study.cost);
  for(const [kind,time] of [['upgrade',tier.time],['research',tier.time+study.time]]){
    assert.ok(events.some(e=>e.team===0&&e.kind===kind&&e.time===time));
  }
});

test('fallen heroes retain their full progression and combat credit, including capped damage and actual healing',()=>{
  const s=new Sim({map,conquest:true}),ledger=new BattleLedger(s);
  const hero=unit(s,'ranged'),healer=s._spawn(0,'mage',{x:hero.x+1,y:hero.y});
  advance(s,1);
  let damage=0;
  for(let i=0;i<4;i++){
    const foe=s._spawn(1,'melee',{x:hero.x+1,y:hero.y});
    damage+=foe.hp;
    s._damage(hero,foe,99999);
  }
  issue(s,hero,'promote');
  issue(s,hero,'talent','banner');
  const killer=s._spawn(1,'ranged',{x:hero.x+2,y:hero.y});
  assert.equal(s._damage(killer,hero,5),4);
  s._damage(killer,healer,3); // Self-healing is not support for another unit.
  issue(s,healer,'skill');
  assert.equal(hero.hp,hero.maxHp);
  assert.equal(healer.hp,healer.maxHp);
  s._damage(killer,hero,99999);
  s._cleanup();
  const {teams:[ours,theirs],battles}=ledger.finish(),record=ours.heroes[0];
  assert.equal(ours.best.id,hero.id);
  assert.equal(record.id,hero.id);
  assert.equal(record.talent,'banner');
  assert.equal(record.alive,false);
  assert.equal(record.died,s.time);
  assert.equal(record.kills,4);
  assert.equal(record.damage,damage);
  assert.deepEqual(record.history.filter(e=>e.kind==='level').map(e=>e.level),[2,3,4]);
  assert.deepEqual(record.history.slice(-3).map(e=>e.kind),['promote','talent','death']);
  assert.equal(row(ours,'mage').healing,4);
  assert.equal(row(ours,'ranged').lost,1);
  assert.equal(row(theirs,'melee').lost,4);
  assert.equal(battles[0].teams[0].heroes,1);
});

test('engagements merge nearby skirmishes but separate simultaneous fronts and later returns',()=>{
  const s=new Sim({map}),ledger=new BattleLedger(s);
  function skirmish(x,y){
    const fighter=s._spawn(0,'melee',{x,y});
    for(let i=0;i<2;i++)s._damage(fighter,s._spawn(1,'ranged',{x:x+1,y:y+i}),99999);
  }
  skirmish(7,7);
  skirmish(37,37);
  advance(s,3);
  skirmish(9,8);
  advance(s,60);
  skirmish(7,7);
  const {battles}=ledger.finish();
  assert.equal(battles.length,3);
  assert.deepEqual(battles.map(b=>b.teams[1].lost).sort(),[2,2,4]);
  assert.equal(battles.at(-1).start,63);
  for(const b of battles){
    assert.ok(Number.isFinite(b.x)&&Number.isFinite(b.y)&&b.score>0);
    assert.equal(b.teams[1].types.ranged,b.teams[1].lost);
    assert.equal(b.teams[0].star.type,'melee');
  }
});

test('objective gold and guardian bounties are separate from harvesting and enemy kills',()=>{
  const s=new Sim({map,conquest:true}),ledger=new BattleLedger(s),altar=s.war.sites[0];
  const captor=s._spawn(0,'melee',altar);
  issue(s,captor,'hold');
  advance(s,11);
  assert.equal(altar.owner,0);
  const wild=s.get(s.war.camps[0].id);
  s._damage(s._spawn(0,'melee',{x:wild.x+1,y:wild.y}),wild,99999);
  const {teams,events}=ledger.finish(),ours=teams[0];
  checkAccounts(ours,s.players[0]);
  assert.equal(ours.economy.other[0],s.war.stats[0].loot[0]);
  assert.deepEqual(ours.economy.loot,s.war.stats[0].loot);
  assert.equal(ours.best.wild,1);
  assert.equal(ours.best.kills,0);
  for(const kind of ['site','wild']){
    assert.equal(events.filter(e=>e.kind===kind&&e.team===0).length,1);
  }
});

test('an immediate surrender reports its side without inventing a standout or key engagement',()=>{
  const s=new Sim({map}),ledger=new BattleLedger(s);
  assert.equal(s.command(1,{type:'surrender'}),'');
  const result=ledger.finish();
  assert.equal(result.surrender,1);
  assert.equal(result.duration,0);
  assert.deepEqual(result.battles,[]);
  for(const t of result.teams)assert.equal(t.best,null);
});

test('damage over time still credits the source after removal, and structures are separate from unit kills',()=>{
  const s=new Sim({map,races:[1,0]}),ledger=new BattleLedger(s);
  const fox=s._spawn(0,'mage',{x:7,y:7}),foe=s._spawn(1,'melee',{x:8,y:7});
  foe.hp=1;
  s._ignite(fox,foe,3);
  s._damage(s._spawn(1,'ranged',{x:8,y:8}),fox,99999);
  s._cleanup();
  advance(s,1);
  assert.equal(s.get(foe.id),undefined);
  const attacker=unit(s,'ranged');
  s._damage(attacker,unit(s,'base',1),99999);
  const {teams:[ours,theirs],surrender}=ledger.finish();
  assert.equal(surrender,-1);
  const caster=ours.units.find(u=>u.id===fox.id);
  assert.deepEqual([caster.alive,caster.damage,caster.kills],[false,1,1]);
  assert.equal(row(ours,'ranged').buildings,1);
  assert.equal(row(ours,'ranged').kills,0);
  assert.equal(row(theirs,'base').lost,1);
});

test('campaign deployments become the baseline and later reinforcements are distinct from production',()=>{
  const cfg=StoryMission.config(1,3),s=new Sim(cfg),story=new StoryMission(s,cfg.story);
  const ledger=new BattleLedger(s);
  story.spawn(1,'ranged',story.lane(4));
  const {teams:[ours,theirs]}=ledger.finish();
  assert.equal(ours.heroes[0].id,story.hero.id);
  assert.equal(ours.heroes[0].level,4);
  assert.ok(ours.types.every(t=>t.produced===0&&t.lost===0&&t.reinforced===0));
  assert.equal(row(theirs,'ranged').reinforced,1);
  assert.equal(row(theirs,'ranged').produced,0);
  assert.ok(theirs.types.every(t=>t.lost===0));
});
