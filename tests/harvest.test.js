'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
require('../src/data');
require('../src/sim');

test('each harvest signals one pickup, preserves initial stock and includes the final partial load',()=>{
  for(let race=0;race<4;race++)for(let kind=0;kind<3;kind++){
    const map={name:'plain',w:46,h:46,tiles:Array(46*46).fill(0),nodes:[],spawns:[{x:7,y:8},{x:39,y:38}]};
    const sim=new Sim({map,races:[race,1],fog:false});
    const load=kind===2?6:14;
    const node=sim._spawn(-1,'node',{x:10,y:8,kind,amount:load+3},true);
    const worker=sim.entities.find(e=>e.team===0&&e.type==='worker');
    sim._gather(worker,node);
    const pickups=[];
    for(let j=0;j<300;j++){
      sim.step();
      for(const f of sim.effects){
        if(f.type!=='harvest'||f.age!==0)continue;
        assert.equal(f.kind,kind);
        assert.equal(f.source,node.id);
        assert.equal(f.target,worker.id);
        assert.equal(node.capacity,load+3);
        pickups.push([worker.carry,node.amount,f.empty]);
      }
    }
    assert.deepEqual(pickups,[[load,3,false],[3,0,true]]);
    assert.equal(sim.get(node.id),undefined);
    assert.equal(sim.players[0].gathered[kind],load+3);
    assert.ok(!sim.effects.some(e=>e.type==='harvest'));
  }
});
