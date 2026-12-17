'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ledger'])require('../src/'+f);

function setup(){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:[0,0],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const ledger=new BattleLedger(s);
  const add=(type,x,y=24,t=0)=>{
    const u=s._spawn(t,type,{x,y},true);
    u.order={type:'hold'};u.attackCd=300;
    return u;
  };
  const advance=seconds=>{for(let i=0;i<seconds*20;i++)s.step()};
  const cast=(u,type='advanced')=>s.command(u.team,{type,ids:[u.id]});
  const hero=(type,x,t)=>{
    const u=add(type,x,24,t);
    s._xp(u,280);assert.equal(cast(u,'promote'),'');
    return u;
  };
  return {s,ledger,add,advance,cast,hero,h:hero('seeker',24,0)};
}

test('two delayed volleys share one E record and only the shooters earn the damage, including secondary hits',()=>{
  const {s,ledger,add,advance,cast,h}=setup();
  const a=add('flyer',23,23),b=add('flyer',23,25);
  const target=add('titan',30,24,1),other=add('titan',32,24,1);
  a.attackCd=0;b.attackCd=1;
  const before=target.hp+other.hp;
  assert.equal(cast(h),'');
  assert.ok(cast(h)); // Cooldown rejection is not a second E.
  const primary=target.hp,secondary=other.hp;
  advance(1.25);
  const mainHits=primary-target.hp,extraHits=secondary-other.hp;
  assert.ok(mainHits>0&&extraHits>0);
  s._damage(target,h,9999);s._cleanup();
  const [us,them]=ledger.finish().teams,u=us.heroes[0];
  assert.equal(u.alive,false);
  assert.deepEqual(u.tactics,[{kind:'volley',name:'领射',started:0,until:3,amount:mainHits,count:2}]);
  assert.equal(u.damage,before-primary-secondary);
  assert.equal(u.score,u.damage);
  assert.equal(us.types.find(r=>r.type==='flyer').damage,mainHits+extraHits);
  assert.ok(them.units.every(r=>!r.tactics));
});

test('in-range shots are not volleys and a blocked volley remains distinct from a missed window',()=>{
  const {ledger,add,advance,cast,hero,h}=setup();
  const target=hero('melee',30,1),boat=add('flyer',26);
  assert.equal(cast(h,'skill'),'');
  assert.equal(cast(h),'');
  const health=target.hp;
  boat.attackCd=.65;advance(1);
  assert.ok(target.hp<health);
  boat.attackCd=300;advance(39);
  add('flyer',23).attackCd=0;
  assert.equal(cast(target),'');
  assert.equal(cast(h),'');
  advance(1);
  const [us,them]=ledger.finish().teams.map(t=>t.heroes[0]);
  assert.deepEqual(us.tactics.map(c=>[c.kind,c.started,c.amount,c.count]),[
    ['volley',0,0,0],['volley',40,0,1]
  ]);
  assert.deepEqual(them.tactics.map(c=>[c.kind,c.started,c.count]),[['cover',40,1]]);
});
