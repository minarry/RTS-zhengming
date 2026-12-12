'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const file of ['data','terrain','sim','ai'])require('../src/'+file);
const maps=Terrain.scenarios();
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

test('classic maps keep their local economy and timing profiles',()=>{
  for(const map of maps.slice(0,3)){
    const bot=new Bot(new Sim({map}),0,1);
    assert.equal(bot.frontier,null);
    assert.equal(bot.style.workers,10);
    assert.equal(bot.nextWave,170);
  }
});

test('spirit opening waits for a second column only on long classic routes',()=>{
  for(const map of maps.slice(3,6))for(const team of [0,1]){
    const s=new Sim({map,races:[2,2],fog:true});
    const bot=new Bot(s,team,2);
    const march=bot.frontier.march;
    const common=103+Math.min(25,march*.4);
    assert.equal(bot.nextWave,common+(march>40?Math.min(60,march):0));
  }
});

for(const [index,map] of maps.slice(3,6).entries()){
  test(map.name+' scouts, builds and delivers to two independently staffed mines',()=>{
    const sim=new Sim({map,races:[index,3],fog:true});
    const bot=new Bot(sim,0,1);
    bot.nextWave=Infinity; // Observe economy in isolation, with ordinary costs.
    assert.ok(bot.frontier.route.length>40);
    for(const p of [bot.rally,bot.observation,bot.frontier.along(.57)])
      assert.ok([0,4,5].includes(map.tiles[p.y*map.w+p.x]));
    const sent=sim.command.bind(sim),orders=[],deliveries=new Set(),surveyors=new Set();
    sim.command=(team,cmd)=>{
      if(cmd.type==='move' && sim.get(cmd.ids[0])?.type==='worker')surveyors.add(cmd.ids[0]);
      if(cmd.type==='build' && cmd.what==='depot'){
        assert.ok(surveyors.has(cmd.ids[0]),'builder must travel to the mine before placing a depot');
        assert.ok(sim.visible(team,cmd.x,cmd.y),'construction requires vision');
        assert.ok(d(cmd,bot.home)>10);
        assert.ok(map.nodes.some(n=>n.kind===0 && d(n,cmd)<6));
        orders.push(cmd);
      }
      const result=sent(team,cmd);
      assert.equal(result,'',cmd.type+' '+(cmd.what||'')+' '+result);
      return result;
    };
    const loaded=new Map();
    for(let i=0;i<20*275 && deliveries.size<2;i++){
      bot.step();
      sim.step();
      for(const w of bot.workers){
        const destination=sim.get(w.order.delivery);
        if(w.carry && destination?.type==='depot')loaded.set(w.id,destination);
        if(!w.carry && loaded.has(w.id)){
          const depot=loaded.get(w.id);
          if(d(w,depot)<2.6)deliveries.add(depot.id);
          loaded.delete(w.id);
        }
      }
    }
    assert.ok(orders.length>=2);
    assert.ok(d(orders[0],orders[1])>8);
    assert.ok(deliveries.size>=2,'miners actually completed hauls at both outposts');
  });
}

test('guards react to visible raids without abandoning the capital',()=>{
  const sim=new Sim({map:maps[3],races:[0,1],fog:true});
  const bot=new Bot(sim,0,2);
  bot.nextWave=Infinity;
  for(let i=0;i<20*130;i++){bot.step();sim.step();}
  const depot=bot.buildings.find(d=>d.type==='depot' && d.progress===1);
  assert.ok(depot);
  const intruder=sim._spawn(1,'flyer',{x:depot.x,y:depot.y-3});
  sim._vision();
  bot.frontier.nextGuard=bot.nextThink=0;
  bot.step();
  assert.ok(bot.enemies.includes(intruder));
  assert.ok(bot.frontier.guards.size>0);
  assert.ok(bot.available().length>=2);
  for(const id of bot.frontier.guards.keys()){
    const guard=sim.get(id);
    assert.ok(bot.defs[guard.type].antiAir);
    assert.equal(guard.order.type,'attackMove');
    assert.ok(d(guard.order,intruder)<2);
  }
});

test('a remembered depot supplies coordinates, never an enemy order or a hidden worker id',()=>{
  const sim=new Sim({map:maps[5],races:[0,1],fog:true});
  const bot=new Bot(sim,0,2,'raid');
  bot.intel.set(1234,{type:'depot',x:63,y:15,time:sim.time});
  assert.deepEqual(bot.frontier.raidTarget(),{x:63,y:15});
});

