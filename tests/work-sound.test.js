'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','work-sound'])require('../src/'+f);

const plain=()=>({name:'plain',w:46,h:46,tiles:Array(46*46).fill(0),nodes:[],spawns:[{x:7,y:8},{x:39,y:38}]});
function game(map=plain(),race=0){
  const sim=new Sim({map,races:[race,1],fog:true}),base=sim.get(sim.players[0].base);
  const worker=sim.entities.find(e=>e.team===0&&e.type==='worker');
  const scene={z:1,w:1366,h:820,ox:683,oy:335,top:55,bottom:205,screen(e){
    const dx=e.x-base.x,dy=e.y-base.y;
    return {x:this.ox+this.z*(40*(dx-dy)-70),y:this.oy+this.z*(21*(dx+dy)+8)};
  }};
  const out=[],listen=JZWork.create();
  function sample(fn=listen){
    // Deliberately include hidden enemies to test the mixer's own visibility checks.
    scene.visible=sim.entities;
    fn({sim,scene,team:0},(name,delay,rate,vol,len,pan)=>{
      assert.ok([delay,rate,vol,len,pan].every(Number.isFinite));
      assert.ok(rate>0&&vol>0&&len>0&&delay>=0&&Math.abs(pan)<=1);
      out.push({name,delay,vol,pan,t:sim.time});
    });
  }
  function run(seconds){
    for(let i=0;i<seconds*10;i++){sim.step();sim.step();sample()}
  }
  return {sim,base,worker,scene,out,run,sample};
}
test('Three actual final loads use distinct tools and fragments, deposit once, then fall silent',()=>{
  for(let kind=0;kind<3;kind++){
    const {sim,worker,out,run}=game(plain(),kind);
    const n=sim._spawn(-1,'node',{x:10,y:8,kind,amount:3},true);
    sim._gather(worker,n);
    run(7);
    assert.equal(sim.players[0].gathered[kind],3);
    assert.ok(out.some(f=>f.name===['pick','chop','essence'][kind]));
    const pieces=out.filter(f=>f.name===['wood','splinter','rill'][kind]);
    const cargo=out.filter(f=>f.name==='cargo');
    assert.equal(pieces.length,1);assert.equal(cargo.length,1);
    assert.ok(cargo[0].t>=pieces[0].t);
    const count=out.length;run(3);assert.equal(out.length,count);
  }
});
test('Every opening economy shares a bounded cadence and never changes the game state',()=>{
  for(const [i,map] of Terrain.scenarios().entries()){
    const {sim,out,run}=game(map,i%4),control=new Sim({map,races:[i%4,1],fog:true});
    run(30);
    for(let n=0;n<600;n++)control.step();
    assert.deepEqual(sim.players,control.players);
    const actions=out.filter(a=>a.delay===0||a.delay===.115);
    assert.ok(actions.length>=20&&actions.length<=60,map.name+' '+actions.length);
    for(const name of ['pick','chop','essence','cargo'])assert.ok(out.some(a=>a.name===name),map.name+' '+name);
  }
});
test('Actual building progress and restored hit points trigger hammer strokes, interrupted sites do not',()=>{
  const {sim,worker,run,out}=game(),site=sim._spawn(0,'house',{x:12,y:10});
  const build=()=>sim._order(worker,{type:'build',target:site.id});
  build();run(5);assert.ok(out.some(a=>a.name==='mallet'));assert.ok(site.progress<1);
  sim._order(worker);out.length=0;run(2);assert.equal(out.length,0);
  build();run(10);assert.equal(site.progress,1);
  out.length=0;site.hp-=90;build();run(5);
  assert.ok(out.some(a=>a.name==='mallet'));assert.equal(site.hp,site.maxHp);
  out.length=0;run(3);assert.equal(out.length,0);
});
test('Training is faction specific, research and upgrade are distinct, stalled and canceled queues stop',()=>{
  const simulate=(race,type,site='base')=>{
    const {sim,out,sample}=game(plain(),race);
    const building=sim.entities.find(e=>e.team===0&&e.type===site);
    const q={type,progress:0};building.queue.push(q);sample();
    const next=()=>{sim.time+=.1;sim.tick+=2;sample()};
    q.progress=.2;next();
    const names=out.map(a=>a.name);
    out.length=0;for(let i=0;i<40;i++)next();
    q.progress=1;next();building.queue.length=0;next();assert.equal(out.length,0);
    return names;
  };
  assert.deepEqual([0,1,2,3].map(r=>simulate(r,'worker')[0]),['wheel','bellows','rill','paper']);
  assert.deepEqual(simulate(0,'melee','barracks'),['wheel','mallet']);
  assert.deepEqual(simulate(0,'research'),['paper','jade']);
  assert.deepEqual(simulate(0,'upgrade'),['wheel','mallet']);
});
test('Fog and camera cuts cannot replay a pickup or leak a hidden job. Enemy progress is generic.',()=>{
  const {sim,worker,scene,out,sample}=game(),other=sim.get(sim.players[1].base);
  const n=sim._spawn(-1,'node',{x:10,y:8,kind:2,amount:20},true);
  const q={get type(){throw Error('private order')},progress:.1};other.queue=[q];
  scene.screen=()=>({x:500,y:230});
  const next=()=>{sim.time+=.1;sim.tick+=2;q.progress+=.01;sample()};
  let blocked=[other];
  sim.visible=(_,x,y)=>!blocked.some(e=>e.x===x&&e.y===y);
  sample();next();assert.deepEqual(out,[]);
  sim._effect('harvest',n,worker,.58,1,{kind:n.kind});worker.carry=6;
  sample(JZWork.create());assert.deepEqual(out,[]);
  blocked=[worker,other];next();blocked=[n,other];next();
  scene.screen=()=>({x:500,y:15});blocked=[];next();
  scene.screen=()=>({x:500,y:230});next();assert.deepEqual(out,[]);
  sim.effects=[];next();assert.deepEqual(out.map(a=>a.name),['bellows','drum']);
});
test('Sound follows camera pan and falls away with zoom and distance',()=>{
  function sampleAt(x,z){
    const {scene,base,out,sample,run}=game();
    scene.screen=()=>({x,y:scene.oy});scene.z=z;sample();
    base.queue.push({type:'worker',progress:0});run(.1);
    return out[0];
  }
  const middle=sampleAt(683,1),left=sampleAt(80,1),right=sampleAt(1286,1);
  assert.ok(left.pan<-.6&&right.pan>.6&&left.vol<middle.vol);
  assert.ok(sampleAt(683,.4).vol<middle.vol*.6);
  assert.equal(sampleAt(-1,1),undefined);
});
