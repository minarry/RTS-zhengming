'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
require('../src/data');
require('../src/sim');
require('../src/art');
require('../src/architecture');

const {Rig,preview,duration,tiers}=Art.architecture;
test('all 40 buildings have a continuous build, commissioning and running timeline',()=>{
  for(const race of DATA.races){
    const keys=Object.keys(race.defs).filter(k=>race.defs[k].building);
    assert.deepEqual(keys.sort(),Object.keys(tiers).sort());
    for(const type of keys){
      const {completedAt:end,period}=preview(type,0,'build');
      const rig=t=>new Rig({id:3,type,...preview(type,t,'build')},t);
      assert.equal(rig(0).p,0);
      assert.equal(rig(end/2).p,.5);
      assert.equal(rig(end).p,1);
      assert.equal(rig(end).phase,0);
      assert.ok(Math.abs(rig(end).t-rig(end-.00001).t)<.0001);
      assert.ok(rig(end+duration(type)/2).kick>.99);
      assert.equal(rig(period-.01).phase,1);
      assert.equal(rig(period).p,0);
      assert.equal(preview(type,0,'finish').progress,1);
    }
  }
  assert.ok(duration('relic')>duration('forge')&&duration('forge')>duration('house'));
});

test('stopping construction freezes assembly, and repairing a building does not restart it',()=>{
  for(let race=0;race<4;race++){
    const map={name:'flat',w:64,h:64,tiles:Array(64*64).fill(0),nodes:[],spawns:[{x:7,y:8},{x:57,y:56}]};
    const sim=new Sim({map,races:[race,1],fog:false});
    assert.equal(sim.get(sim.players[0].base).completedAt,0);
    const worker=sim._spawn(0,'worker',{x:23,y:24});
    const site=sim._spawn(0,'house',{x:25,y:24});
    const work=()=>{worker.order={type:'build',target:site.id}};
    work();
    for(let i=0;i<20;i++)sim.step();
    const paused=new Rig(site,sim.time);
    assert.ok(paused.p>0&&paused.p<1);
    worker.order={type:'idle'};
    for(let i=0;i<20;i++)sim.step();
    assert.equal(new Rig(site,sim.time).t,paused.t);
    assert.equal(site.completedAt,undefined);
    work();
    for(let i=0;i<1000&&site.progress<1;i++)sim.step();
    const end=sim.time;
    assert.equal(site.progress,1);
    assert.equal(site.completedAt,end);
    assert.equal(new Rig(site,end).phase,0);
    site.hp-=10;
    work();
    for(let i=0;i<60;i++)sim.step();
    assert.equal(site.hp,site.maxHp);
    assert.equal(site.completedAt,end);
    assert.equal(new Rig(site,sim.time).phase,1);
  }
});
