'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ledger'])require('../src/'+f);

function setup(){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:[3,0],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const ledger=new BattleLedger(s);
  const add=(type,x,y=24,t=0)=>{
    const u=s._spawn(t,type,{x,y},true);
    u.order={type:'hold'};u.attackCd=300;
    return u;
  };
  const advance=seconds=>{for(let i=0;i<seconds*20;i++)s.step()};
  const cast=(u,type)=>s.command(u.team,{type,ids:[u.id]});
  return {s,ledger,add,advance,cast};
}

test('puppet ledger separates ordinary and hero relays and credits transferred healing only once',()=>{
  const {s,ledger,add,advance,cast}=setup();
  const h=add('warden',24),a=add('melee',27),b=add('melee',26,25);
  const enemy=add('melee',28.75,24,1);
  add('melee',28.6,24.6,1);add('melee',28.85,23.75,1);
  a.hp=b.hp=10;
  assert.equal(cast(h,'skill'),'');
  assert.ok(cast(h,'skill')); // A rejected cast must not add a second annotation.
  s._xp(h,280);
  assert.equal(cast(h,'promote'),'');
  advance(1.5);
  assert.equal(cast(h,'advanced'),'');
  const transferred=s.effects.filter(f=>f.transfer).reduce((n,f)=>n+f.transfer,0);
  assert.ok(transferred>0);
  assert.ok(cast(h,'advanced'));
  advance(34);
  assert.equal(cast(h,'skill'),'');
  assert.equal(cast(h,'advanced'),''); // Too early for transfer. Ordinary healing still works.
  const actual=a.hp+b.hp-20;
  assert.ok(actual>transferred);
  s._damage(enemy,a,9999);s._damage(enemy,h,9999);s._cleanup();
  const [us,them]=ledger.finish().teams,u=us.heroes[0];
  assert.equal(u.alive,false);
  assert.deepEqual(u.relays,[
    {time:0,hero:false,partner:'melee',hits:3},
    {time:35.5,hero:true,partner:'melee',hits:3}
  ]);
  assert.deepEqual(u.tactics.map(c=>[c.kind,c.started,c.amount,c.count]),[
    ['transfer',1.5,transferred,2],['transfer',35.5,0,0]
  ]);
  assert.equal(u.healing,actual);
  assert.equal(us.types.find(r=>r.type==='warden').healing,actual);
  assert.equal(u.score,u.healing+u.damage);
  assert.ok(them.units.every(u=>!u.relays&&!u.tactics));
});

test('ordinary nearby Q is not a relay and an existing tactical field keeps its own hero record',()=>{
  const {s,ledger,add,cast}=setup();
  const h=add('warden',24),foe=add('melee',26,24,1);
  for(const u of [h,foe]){
    s._xp(u,280);
    assert.equal(cast(u,'promote'),'');
  }
  assert.equal(cast(h,'skill'),'');
  assert.equal(cast(h,'advanced'),'');
  assert.equal(cast(foe,'advanced'),'');
  const [us,them]=ledger.finish().teams.map(t=>t.heroes[0]);
  assert.equal(us.relays,undefined);
  assert.deepEqual(us.tactics.map(c=>[c.kind,c.count]),[['transfer',0]]);
  assert.deepEqual(them.tactics.map(c=>[c.kind,c.count]),[['cover',0]]);
});
