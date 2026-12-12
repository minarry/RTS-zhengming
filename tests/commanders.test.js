'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai'])require('../src/'+f);
const maps=Terrain.scenarios();
function setup(level=2,race=0,style='auto',war=false,index=0){
  const sim=new Sim({map:maps[index],races:[race,0],conquest:war,fog:true});
  const bot=new Bot(sim,0,level,style);
  return {sim,bot,p:sim.players[0]};
}
test('public mineral coordinates never expose current stocks in the fog',()=>{
  for(const level of [4,0,1,2,3]){
    const {sim,bot}=setup(level,0,'auto',false,3);
    const mine=sim.entities.find(e=>e.type==='node'&&e.kind===0&&!sim.visible(0,e.x,e.y));
    const known=bot.deposits.find(n=>n.x===mine.x&&n.y===mine.y);
    const initial=mine.amount;
    mine.amount=1;bot.surveyDeposits();assert.equal(known.amount,initial);
    const scout=sim._spawn(0,'flyer',{x:mine.x,y:mine.y+1});
    sim._vision();bot.surveyDeposits();assert.equal(known.amount,1);
    sim._remove(scout);sim._cleanup();sim._vision();sim._remove(mine);sim._cleanup();
    bot.surveyDeposits();assert.equal(known.amount,1);
    sim._spawn(0,'flyer',{x:mine.x,y:mine.y+1});sim._vision();
    bot.surveyDeposits();assert.equal(known.amount,0);
  }
});
test('newcomer opening limits hold even on rush and raid, without cancelling home defence',()=>{
  for(const level of [4,0,1])for(const style of ['rush','raid','auto']){
    const {sim,bot}=setup(level,0,style);
    bot.nextPlan=Infinity;
    const {home}=bot;
    for(let i=0;i<12;i++)sim._spawn(0,'ranged',home);
    bot.step();
    assert(bot.nextWave>=[200,150,0,0,270][level]);
    assert.equal(bot.wave,0);
    assert.equal(bot.openingColumn(bot.army).length,[4,6,0,0,3][level]);
    assert.equal(bot.flank.size,0);
    sim._spawn(1,'melee',{x:home.x+3,y:home.y});
    sim._vision();bot.nextThink=0;bot.step();
    assert.equal(bot.status,'驰援主城');
    assert(bot.army.some(u=>u.order.type==='attackMove'));
  }
});
test('early conquest keeps reserves at home and uses only a ground patrol',()=>{
  for(const level of [4,0,1]){
    const {sim,bot}=setup(level,1,'rush',true);
    for(let i=0;i<12;i++)sim._spawn(0,'melee',bot.home);
    bot.nextPlan=Infinity;
    sim.time=bot.lesson.contest+1;sim.tick=sim.time*20;
    bot.step();
    assert.equal(bot.wave,0);
    assert(bot.army.filter(u=>bot.conquest.orders.get(u.id)!==bot.rally).length<=bot.lesson.budget[0]);
    assert.equal(bot.conquest.siege(bot.army),false);
  }
});
test('high difficulties weigh the same threat differently and commit to a mastery',()=>{
  for(const level of [2,3]){
    const picks=[];
    for(let race=0;race<4;race++){
      const {bot,sim}=setup(level,race);
      bot.nextPlan=Infinity;bot.step();
      bot.threat={melee:8,ranged:0,towers:0,air:0,army:8};
      bot.chooseDoctrine();picks.push(bot.doctrine);
      const key=bot.doctrine;
      const school=sim._spawn(0,key,bot.home,true);
      school.queue.push({type:'research',branch:key,level:2});
      bot.buildings.push(school);
      bot.doctrine=key==='forge'?'shrine':'forge';
      bot.observe();assert.equal(bot.doctrine,key);
    }
    assert.deepEqual(picks,['forge','shrine','shrine','forge']);
  }
});
test('skill targeting uses a visible cluster, then excludes it once vision disappears',()=>{
  const {bot,sim}=setup(3);
  const u=sim._spawn(0,'heavy',{x:20,y:20});
  const targets=[21,24,25,25].map((x,i)=>sim._spawn(1,'melee',{x,y:i===3?21:20}));
  sim._vision();bot.nextPlan=Infinity;bot.step();
  const d=bot.defs.heavy;
  bot.aim(u,d.advanced,bot.enemies);
  assert(targets.slice(1).some(t=>t.id===u.order.target));
  for(const t of targets.slice(1))Object.assign(t,bot.goal);
  sim._vision();bot.nextThink=0;bot.step();
  bot.aim(u,d.advanced,bot.enemies);assert.equal(u.order.target,targets[0].id);
});
test('the enemy and all gains remain simulated even under high difficulty',()=>{
  for(const level of [2,3]){
    const {bot,sim,p}=setup(level,3,'auto',true);
    const command=sim.command.bind(sim);
    let inCommand=false;
    sim.command=(team,cmd)=>{
      if(cmd.type==='attack'){const t=sim.get(cmd.target);assert(sim.visible(team,t.x,t.y))}
      if(cmd.type==='gather'&&sim.get(cmd.target)?.type==='node'){
        const t=sim.get(cmd.target);assert(sim.visible(team,t.x,t.y));
      }
      inCommand=true;
      try{return command(team,cmd)}finally{inCommand=false}
    };
    const resource=p.res;
    p.res=new Proxy(resource,{set(a,k,v){assert(!thinking||inCommand);a[k]=v;return true}});
    let thinking=false;
    for(let i=0;i<20*180;i++){
      thinking=true;bot.step();thinking=false;sim.step();
    }
    assert(p.tier>=2);
  }
});

test('the first column returns before the second and cannot take every reinforcement',()=>{
  for(const level of [4,0,1]){
    const {sim,bot}=setup(level);
    bot.nextPlan=Infinity;
    for(let i=0;i<16;i++)sim._spawn(0,'ranged',bot.home);
    sim.time=bot.nextWave+50;sim.tick=Math.round(sim.time*20);bot.step();
    if(bot.assembly){
      sim.time+=10;sim.tick+=200;bot.step();
    }
    assert.equal(bot.wave,1);
    const group=bot.army.filter(u=>bot.raiders.has(u.id));
    const size=a=>a.reduce((n,u)=>n+bot.defs[u.type].pop,0);
    assert.equal(size(group),bot.lesson.budget[0]);
    assert.equal(size(bot.openingColumn(bot.available())),bot.lesson.budget[1]);
    sim.time=bot.recallAt;sim.tick=Math.round(sim.time*20);
    bot.step();
    assert.equal(bot.raiders.size,0);
    assert(group.every(u=>bot.retreating.has(u.id)&&u.order.type==='move'));
  }
});
test('the beast commander sets up the slow before venom regardless of spawn order',()=>{
  for(const level of [2,3]){
    const {bot,sim}=setup(level,1);
    const attacker=sim._spawn(0,'avatar',{x:20,y:20});
    const setter=sim._spawn(0,'seeker',{x:19,y:20});
    const foe=sim._spawn(1,'heavy',{x:23,y:20});
    const order=[],send=sim.command.bind(sim);
    sim.command=(team,cmd)=>{
      const error=send(team,cmd);
      if(!error&&cmd.type==='skill')order.push(...cmd.ids);
      return error;
    };
    sim._vision();bot.nextPlan=Infinity;bot.step();
    assert.deepEqual(order.filter(id=>id===setter.id||id===attacker.id),[setter.id,attacker.id]);
    assert(foe.slowTime>0&&foe.burnTime>0);
  }
});
test('short-map commanders secure a second source of gold with a paid outpost',()=>{
  for(const level of [2,3]){
    const {sim,bot}=setup(level);
    bot.nextWave=Infinity;
    let paid=false;
    const send=sim.command.bind(sim);
    sim.command=(team,cmd)=>{
      const before=bot.player.res.slice(),err=send(team,cmd);
      if(cmd.type==='build'&&cmd.what==='depot'&&!err){
        assert.deepEqual(before.map((n,k)=>n-bot.player.res[k]),bot.defs.depot.cost);
        paid=true;
      }
      return err;
    };
    while(sim.time<260 && !bot.frontier?.expansions){bot.step();sim.step()}
    assert(paid && bot.frontier.expansions>0);
  }
});
test('a master keeps reserves against a lone scout but responds to a real siege',()=>{
  const {bot,sim}=setup(3);
  bot.nextPlan=Infinity;
  for(let i=0;i<12;i++)sim._spawn(0,'ranged',bot.home);
  const p={x:bot.home.x+5,y:bot.home.y};
  sim._spawn(1,'melee',p);
  sim._vision();bot.nextFocus=Infinity;bot.step();
  assert(bot.army.filter(u=>u.order.type==='attackMove').length<=4);
  for(let i=0;i<10;i++)sim._spawn(1,'melee',p);
  sim.time=3;sim.tick=60;sim._vision();bot.step();
  assert(bot.army.filter(u=>u.order.type==='attackMove').length>4);
});

test('fogged deposits cannot indefinitely prevent surrender, but real income resets the timer',()=>{
  const {bot,p,sim}=setup(3);
  bot.nextPlan=Infinity;
  for(const e of sim.entities.filter(e=>e.team===0 && !e.building && e.type!=='worker'))sim._remove(e);
  sim._cleanup();p.res[0]=0;
  const workers=sim.entities.filter(e=>e.team===0&&e.type==='worker');
  for(const w of workers){w.order={type:'idle'};w.carry=0;}
  bot.step();
  assert(bot.deposits.some(n=>n.kind===0&&n.amount));
  sim.time=181;
  assert(bot.exhausted());
  p.gathered[0]+=14;
  assert(!bot.exhausted());
  sim.time=370;
  workers[0].kind=0;workers[0].carry=14;
  assert(!bot.exhausted());
});
