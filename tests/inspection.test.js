'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f);
function setup(race=0){
  const map=Terrain.maps()[0];map.tiles.fill(0);map.nodes=[];
  const s=new Sim({map,races:[race,1],fog:false});
  const p=s.players[0],base=s.get(p.base);
  p.res.fill(10000);p.cap=60;
  const issue=(b,type,what,jobId)=>s.command(0,{ids:[b.id],type,what,jobId});
  const cancel=(b,id)=>issue(b,'cancel',undefined,id);
  const train=(b,what)=>assert.equal(issue(b,'train',what),'');
  return {s,p,base,cancel,train,issue};
}
test('job-specific cancellation removes the right duplicate and preserves unrelated work, fees and population',()=>{
  for(let race=0;race<4;race++){
    const {s,p,base,train,issue,cancel}=setup(race);
    const initial=p.res.slice(),pop=p.pop;
    train(base,'worker');train(base,'worker');
    assert.equal(issue(base,'upgrade'),'');
    train(base,'worker');train(base,'worker');
    const [a,b,c,d,e]=base.queue;
    a.progress=.375;
    assert.equal(cancel(base,b.id),'');
    assert.equal(p.pop,pop+3);
    assert.deepEqual(base.queue,[a,c,d,e]);
    assert.equal(a.progress,.375);
    assert.equal(cancel(base,c.id),'');
    assert.equal(s.upgradeError(base),'');
    assert.equal(cancel(base,a.id),'');
    assert.equal(base.queue[0].progress,0);
    assert.equal(cancel(base,e.id),'');
    assert.equal(cancel(base,d.id),'');
    assert.equal(p.pop,pop);
    assert.deepEqual(p.res,initial);
    assert.equal(p.tier,1);
  }
});
test('finished jobs, invalid IDs, enemy ownership and late foundation clicks cannot cancel a replacement',()=>{
  const {s,p,base,cancel,train}=setup();
  train(base,'worker');train(base,'worker');
  const [a,b]=base.queue;a.progress=1;
  s._produce(base);
  const res=p.res.slice(),pop=p.pop;
  const adjacent=s._spawn(0,'house',{x:40,y:40});
  const another=s._spawn(0,'base',{x:35,y:40},true);
  train(another,'worker');
  for(const id of [a.id,0,-1,NaN,'1',null,b.id+.5,another.queue[0].id])assert.ok(cancel(base,id));
  assert.ok(s.command(1,{type:'cancel',ids:[base.id],jobId:b.id}));
  assert.ok(s.command(0,{type:'cancel',ids:[another.id,base.id],jobId:b.id}));
  assert.ok(cancel(adjacent,b.id));assert.equal(s.get(adjacent.id),adjacent);
  assert.deepEqual(base.queue,[b]);
  assert.equal(cancel(another,another.queue[0].id),'');
  assert.deepEqual(p.res,res);assert.equal(p.pop,pop);
  assert.equal(cancel(adjacent,0),'');assert.ok(!s.get(adjacent.id));
  assert.deepEqual(p.res,res.map((n,i)=>n+Math.floor(DATA.races[0].defs.house.cost[i]*.75)));
});
test('research cancellation in a mixed queue frees the specialization and never grants research prematurely',()=>{
  const {s,p,train,cancel,issue}=setup();
  p.tier=3;p.tech.forge=p.tech.shrine=1;
  s._spawn(0,'relic',{x:30,y:20},true);
  const a=s._spawn(0,'forge',{x:35,y:20},true),b=s._spawn(0,'shrine',{x:40,y:20},true);
  train(a,'warden');
  const res=p.res.slice(),pop=p.pop;
  assert.equal(issue(a,'research'),'');
  assert.ok(s.researchError(b));
  train(a,'warden');a.queue[0].progress=.4;
  assert.equal(cancel(a,a.queue[1].id),'');
  assert.equal(s.researchError(b),'');assert.equal(p.tech.forge,1);
  assert.equal(a.queue[0].progress,.4);
  assert.equal(cancel(a,a.queue[1].id),'');
  assert.deepEqual(p.res,res);assert.equal(p.pop,pop);
});
test('production estimates include acceleration, exclude upgrades and keep waiting projects still',()=>{
  const {s,base,issue,train}=setup();
  s._spawn(0,'relic',{x:30,y:20},true);
  train(base,'worker');assert.equal(issue(base,'upgrade'),'');
  const [worker,upgrade]=base.queue;
  assert.equal(s.productionRate(base,worker),1.18);
  assert.equal(s.productionRate(base,upgrade),1);
  s._produce(base);
  assert.equal(worker.progress,.05*1.18/s._job(base,worker).time);
  assert.equal(upgrade.progress,0);
});
