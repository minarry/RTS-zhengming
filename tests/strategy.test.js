'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai']) require('../src/'+f+'.js');
const map=Terrain.scenarios()[0];

function match(difficulty=2,personality='adapt',race=0) {
  const sim=new Sim({map,races:[race,1],fog:true});
  return {sim,bot:new Bot(sim,0,difficulty,personality)};
}

test('every AI profile pays the same prices without an income or vision bonus',()=>{
  for(const level of [4,0,1,2,3]){
    const {sim,bot}=match(level);
    const resources=sim.players[0].res.slice();
    const original=sim.command.bind(sim);
    sim.command=(team,cmd)=>{
      const err=original(team,cmd);
      if(!err && ['train','build'].includes(cmd.type)){
        const cost=bot.defs[cmd.what].cost;
        cost.forEach((v,i)=>resources[i]-=v);
      }
      return err;
    };
    bot.step();
    assert.deepEqual(sim.players[0].res,resources);
    assert.equal(bot.intel.size,0);
    assert.equal(bot.difficulty,level);
  }
});

test('scouting changes the tech preference without following enemies through fog',()=>{
  const {sim,bot}=match();
  const flyer=sim._spawn(1,'flyer',{x:35,y:10});
  const wing=sim._spawn(1,'flyer',{x:36,y:10});
  bot.step();
  assert.equal(bot.doctrine,'forge');
  assert.equal(bot.airThreat,false);
  flyer.x=bot.home.x+3;flyer.y=bot.home.y;
  wing.x=flyer.x+1;wing.y=flyer.y;
  bot.nextThink=0;
  bot.step();
  assert.equal(bot.airThreat,true);
  assert.equal(bot.doctrine,'shrine');
  assert.equal(bot.intel.size,2);
  const memory=bot.intel.get(flyer.id);
  flyer.x=35;flyer.y=10;
  wing.x=36;wing.y=10;
  assert.equal(memory.x,bot.home.x+3);
  bot.nextThink=0;
  bot.step();
  assert.equal(bot.alarm,null);
  assert.equal(bot.intel.size,0);
});

test('rally before marching, withdraw a badly outmatched column, then regroup',()=>{
  const {sim,bot}=match();
  bot.nextPlan=Infinity;
  bot.nextWave=-60;
  bot.step();
  assert.ok(bot.assembly);
  assert.equal(bot.wave,0);
  for(let i=0;i<190;i++){sim.step();bot.step();}
  assert.equal(bot.wave,1);
  assert.ok(bot.raiders.size>0);
  for(const u of bot.army){u.x=21;u.y=22;}
  for(let k=0;k<6;k++)sim._spawn(1,'heavy',{x:23,y:22+k*.2});
  sim._vision();
  bot.nextThink=0;
  bot.step();
  assert.equal(bot.raiders.size,0);
  assert.equal(bot.regroups,1);
  assert.equal(bot.retreating.size,3);
  for(const u of bot.army)assert.equal(u.order.type,'move');
});

test('the raiding party attacks only exposed miners and leaves a main army',()=>{
  const {sim,bot}=match(2,'raid');
  for(let i=0;i<5;i++)sim._spawn(0,'flyer',{x:13,y:33});
  bot.nextRaid=0;
  bot.step();
  assert.equal(bot.flank.size,3);
  assert.ok(bot.available().length>=3);
  const u=sim.get([...bot.flank][0]);
  assert.equal(u.order.type,'move');
  for(const fighter of bot.army)fighter.cd=20;
  const victim=sim._spawn(1,'worker',{x:14,y:34});
  bot.nextThink=0;
  bot.step();
  assert.equal(u.order.target,victim.id);
});

test('hero personality pulls back a wounded veteran before the next push',()=>{
  const {sim,bot}=match(2,'hero');
  const hero=sim._spawn(0,'melee',{x:17,y:28});
  {sim._xp(hero,280);assert.equal(sim.command(0,{type:"promote",ids:[hero.id]}),"");}
  assert.ok(hero.hero);
  hero.hp=Math.ceil(hero.maxHp*.4);
  hero.lastHurt=sim.time;
  bot.step();
  assert.ok(bot.retreating.has(hero.id));
  assert.equal(hero.order.type,'move');
  assert.ok(!bot.available().includes(hero));
});

test('rush, technology and fortification personalities have distinct openings',()=>{
  const rush=match(2,'rush').bot,tech=match(2,'tech').bot,fort=match(2,'fort').bot;
  assert.ok(rush.nextWave<tech.nextWave && tech.nextWave<fort.nextWave);
  assert.notEqual(tech.doctrine,fort.doctrine);
  for(const b of [rush,tech,fort]){
    for(let i=0;i<500;i++){b.step();b.sim.step();}
  }
  assert.ok(tech.buildings.some(b=>b.type==='temple'));
  assert.ok(fort.buildings.some(b=>b.type==='tower'));
  assert.ok(rush.buildings.filter(b=>b.type==='barracks').length>=2);
});

test('a stranded assault concedes only when rebuilding and engagement are both impossible',()=>{
  const {sim,bot}=match();
  bot.nextPlan=Infinity;
  bot.step();
  for(const unit of bot.workers) sim._remove(unit);
  sim._cleanup();
  bot.player.res[0]=0;
  for(const unit of bot.army)bot.raiders.add(unit.id);
  bot.nextThink=0;
  bot.step();
  // The bot has just reissued its advance. An active column is not stranded.
  assert.equal(bot.exhausted(),false);
  for(const unit of bot.army)sim._order(unit);
  assert.equal(bot.exhausted(),true);
  bot.army[0].lastHurt=sim.time;
  assert.equal(bot.exhausted(),false);
  bot.army[0].lastHurt=-999;
  bot.player.res[0]=bot.defs.worker.cost[0];
  assert.equal(bot.exhausted(),false);
});

