'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const key of ['data','terrain','sim','ai'])require('../src/'+key);
const map=Terrain.scenarios()[0];

test('small matches budget for workers and troops without changing the beginner opening',()=>{
  const classic=new Sim({map}),large=new Sim({map,conquest:true});
  const small=new Sim({map,popLimit:20,conquest:true});
  for(const [level,short,extended] of [[4,20,26],[0,22,31],[1,36,45],[2,100,100],[3,100,100]]){
    const a=new Bot(classic,0,level),b=new Bot(large,0,level),c=new Bot(small,0,level);
    assert.equal(a.popTarget,short);
    assert.equal(b.popTarget,extended);
    assert.equal(c.style.pop,20);
    assert.ok(c.style.workers<=6 && c.style.workers+c.style.mass<=20);
    assert.equal(c.nextWave,b.nextWave);
    assert.deepEqual(c.lesson?.budget,b.lesson?.budget);
  }
});

test('higher difficulties expand after specialization or five minutes, independently per match',()=>{
  for(const level of [2,3]){
    const a=new Sim({map,popLimit:79}),b=new Sim({map});
    const first=new Bot(a,0,level),second=new Bot(b,0,level);
    a.players[0].tech[first.doctrine]=2;
    first.step();
    assert.equal(first.style.pop,79);
    assert.equal(second.style.pop,60);
    b.tick=6000;b.time=300;
    second.step();
    assert.equal(second.style.pop,100);
    assert.equal(first.style.pop,79);
  }
});

test('paid bot production fills custom and default limits without redundant housing',()=>{
  for(const popLimit of [20,23,100]){
    const s=new Sim({map,popLimit}),p=s.players[0],bot=new Bot(s,0,2);
    bot.nextWave=Infinity; // isolate the actual economy from assault losses
    const command=s.command.bind(s);
    s.command=(team,order)=>{
      if(order.type==='build' && order.what==='house')assert.ok(p.cap<popLimit);
      return command(team,order);
    };
    for(let i=0;i<500*20 && p.pop<popLimit;i++){
      bot.step();s.step();
      assert.ok(p.pop<=p.cap && p.cap<=popLimit);
    }
    assert.equal(p.pop,popLimit);
    const houses=s.entities.filter(o=>o.team===0&&o.type==='house');
    assert.equal(houses.length,Math.ceil((popLimit-bot.defs.base.supply)/bot.defs.house.supply));
  }
});
