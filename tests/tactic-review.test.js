'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const file of ['data','terrain','sim','ledger'])require('../src/'+file);

function setup(races){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races,fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const ledger=new BattleLedger(s);
  function hero(team,type,x){
    const e=s._spawn(team,type,{x,y:24},true);
    s._xp(e,280);assert.equal(s._promote(e),'');
    return e;
  }
  return {s,ledger,hero};
}

test('tactic notes separate a quiet field from a later one with multiple blocks on the same hero',()=>{
  const {s,ledger,hero}=setup([0,0]),u=hero(0,'melee',24);
  assert.equal(s._cast(u,'advanced'),'');
  assert.notEqual(s._cast(u,'advanced'),'');
  for(let i=0;i<20*40;i++)s.step();
  const ally=s._spawn(0,'ranged',{x:25,y:24},true);
  const enemy=s._spawn(1,'ranged',{x:29,y:24},true);
  assert.equal(s._cast(u,'advanced'),'');
  for(const t of [u,ally,ally])s._strike(enemy,t,Affinity.unit(enemy));
  s._damage(enemy,u,10000);s._cleanup();
  const summary=ledger.finish(),record=summary.teams[0].heroes[0];
  assert.equal(record.alive,false);
  assert.deepEqual(record.tactics.map(c=>[c.kind,c.started,c.count]),[['cover',0,0],['cover',40,2]]);
  assert.equal(summary.teams[1].units[0].tactics,undefined);
  assert.equal(ledger.finish(),summary);
});

test('simultaneous annotations keep independent totals, snapshot only scalar data and never double credit combat',()=>{
  const {ledger,hero}=setup([2,3]),healer=hero(0,'seeker',20),foe=hero(1,'melee',32);
  const field=(e,kind)=>({source:e.id,team:e.team,kind,name:kind,started:0,until:3,units:[e]});
  const a=field(healer,'dream'),b=field(foe,'echo');
  ledger.tactic(a);ledger.tactic(b);
  ledger.tactic(a,8.5,1);ledger.tactic(b,13,1);
  ledger.tactic({...a},23.5,2);
  a.until=0;a.name='changed';
  const [us,them]=ledger.finish().teams.map(t=>t.heroes[0]);
  assert.deepEqual(us.tactics,[{kind:'dream',name:'dream',started:0,until:3,amount:32,count:3}]);
  assert.deepEqual(them.tactics,[{kind:'echo',name:'echo',started:0,until:3,amount:13,count:1}]);
  assert.deepEqual([us.healing,us.score,them.damage,them.score],[0,0,0,0]);
});
