'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const file of ['data','terrain','sim','ai'])require('../src/'+file);
const maps=Terrain.scenarios();
function game(map=0,race=0,style='auto'){
  const sim=new Sim({map:maps[map],races:[race,1],fog:true,conquest:true});
  return {sim,war:sim.war,bot:new Bot(sim,0,2,style)};
}

test('normal classic games retain a ten-worker target and delay the first attack',()=>{
  const sim=new Sim({map:maps[0]});
  const bot=new Bot(sim,0,1);
  assert.equal(bot.conquest,null);
  assert.equal(bot.frontier,null);
  assert.equal(bot.style.workers,10);
  assert.equal(bot.nextWave,170);
});

test('the first patrol takes a spring and the army hunts before attempting a siege',()=>{
  const {sim,war,bot}=game(0,0,'hero');
  const command=sim.command.bind(sim),actions=new Set();
  sim.command=(team,c)=>{
    const error=command(team,c);
    assert.equal(error,'',c.type+' '+error);
    actions.add(c.type);
    return error;
  };
  while(sim.time<296 && sim.winner===null){
    bot.step();
    sim.step();
    if(sim.time===35)assert.ok(war.sites.some(p=>p.kind==='spring' && p.owner===0));
    if(sim.time<240)assert.equal(bot.wave,0);
  }
  assert.equal(war.count(0),3);
  assert.ok(war.stats[0].camps>=3);
  assert.equal(war.stats[0].boss,1);
  // A patrol with no enemy commander can split all the camp experience.
  // Finish the best survivor's training, then let the bot decide both orders.
  if(!war.stats[0].talents){
    const veteran=bot.army.filter(u=>u.hp>0).sort((a,b)=>b.level-a.level||b.xp-a.xp)[0];
    while(veteran.level<4)sim._xp(veteran,veteran.nextXp-veteran.xp);
    for(let j=0;j<60;j++){bot.step();sim.step()}
  }
  assert.ok(actions.has('promote') && war.stats[0].talents>0);
  assert.ok(actions.has('talent') && actions.has('research'));
  assert.ok(war.score[0]>0);
});

test('an announced meteor draws ground troops and awards its one-off prize',()=>{
  const {sim,war,bot}=game(5,2,'raid');
  let forecast=false;
  while(sim.time<182 && sim.winner===null){
    bot.step();
    if(!war.active && bot.conquest.main===war.forecast)forecast=true;
    sim.step();
  }
  assert.ok(forecast);
  assert.equal(war.stats[0].stars,1);
  assert.ok(war.stats[0].loot[0]>=200);
  assert.ok(!war.sites.some(p=>p.kind==='star'));
});

test('a public camp marker is not live intelligence on unseen defenders',()=>{
  const {sim,bot,war}=game(5);
  const p=war.camps[0];
  const enemy=sim._spawn(1,'melee',p);
  sim._vision();
  bot.step();
  assert.equal(sim.visible(0,p.x,p.y),false);
  assert.equal(bot.intel.has(enemy.id),false);
  assert.equal(bot.conquest.danger(p),0);
  const scout=sim._spawn(0,'flyer',{x:p.x+1,y:p.y});
  sim._vision();
  bot.nextThink=0;
  bot.step();
  assert.ok(bot.conquest.danger(p)>0);
  Object.assign(scout,bot.home);
  Object.assign(enemy,bot.goal);
  sim._vision();
  bot.nextThink=0;
  bot.step();
  assert.equal(bot.conquest.danger(bot.goal),0);
  assert.ok(bot.conquest.danger(p)>0);
  assert.equal(bot.intel.get(enemy.id).x,p.x);
});

test('a wounded capital calls guards and activates fortify once per cooldown',()=>{
  const {sim,bot,war}=game(1,0,'fort');
  const base=sim.get(sim.players[0].base);
  const invader=sim._spawn(1,'melee',{x:base.x+3,y:base.y});
  sim._damage(invader,base,base.maxHp*.45);
  sim._vision();
  bot.step();
  assert.equal(war.stats[0].forts,1);
  assert.equal(war.ready[0],150);
  assert.equal(bot.status,'驰援主城');
  assert.ok(bot.army.some(u=>u.focus===invader.id || u.order.type==='attackMove' || u.order.target===invader.id));
  bot.nextThink=bot.conquest.nextPlan=0;
  bot.step();
  assert.equal(war.stats[0].forts,1);
});

test('a banner does not stack, melee veterans choose ward, archers choose blade',()=>{
  const {sim,war,bot}=game();
  const troops=sim.entities.filter(e=>e.team===0 && ['melee','ranged'].includes(e.type));
  sim.players[0].tier=3;
  troops[1]=sim._spawn(0,'vanguard',troops[0]);
  for(const u of troops){sim._xp(u,1000);assert.equal(sim.command(0,{type:'promote',ids:[u.id]}),'')}
  bot.step();
  assert.deepEqual(troops.map(u=>u.talent),['banner','ward','blade']);
  assert.equal(war.stats[0].talents,3);
  const hero=troops[0],spring=war.sites.find(p=>p.kind==='spring');
  spring.owner=0;
  hero.x=spring.x+3;
  hero.y=spring.y;
  hero.hp=hero.maxHp*.2;
  hero.lastHurt=sim.time;
  bot.nextFocus=bot.nextThink=0;
  bot.step();
  assert.ok(bot.retreating.has(hero.id));
  assert.equal(hero.order.type,'move');
  assert.equal(hero.order.x,spring.x);
  assert.equal(hero.order.y,spring.y);
});

test('an imminent prestige loss interrupts an offensive to contest occupied land',()=>{
  const {sim,war,bot}=game(3,0,'rush');
  for(let i=0;i<10;i++)sim._spawn(0,'melee',bot.rally);
  sim.time=310;sim.tick=6200;
  bot.step();
  assert.equal(bot.conquest.main,bot.goal);
  for(const p of war.sites)p.owner=1;
  war.score[1]=war.limit-28;
  bot.nextThink=bot.conquest.nextPlan=0;
  bot.step();
  assert.ok(war.sites.includes(bot.conquest.main));
  assert.equal(bot.conquest.assaultUntil,0);
});
