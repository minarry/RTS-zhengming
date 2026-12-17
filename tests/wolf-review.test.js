'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ledger'])require('../src/'+f);

function setup(){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:[1,0],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const ledger=new BattleLedger(s);
  const add=(type,x,y,t=0)=>{
    const u=s._spawn(t,type,{x,y},true);
    u.order={type:'hold'};u.attackCd=300;
    return u;
  };
  const advance=seconds=>{for(let i=0;i<seconds*20;i++)s.step()};
  const h=add('warden',24,24),a=add('melee',23,24.5),b=add('ranged',23,25.5);
  const first=add('titan',25.5,24,1),second=add('titan',24,25.5,1);
  const order=(type,target)=>s.command(0,{type,ids:[h.id],target:target?.id});
  const attack=t=>{
    assert.equal(order('attack',t),'');
    h.attackCd=0;advance(.25);h.attackCd=300;
    assert.equal(order('hold'),'');
  };
  s._xp(h,280);assert.equal(order('promote'),'');
  return {s,ledger,add,advance,h,a,b,first,second,order,attack};
}

test('wolf ledger separates opening an E window, triggering with no cleanses, and missing a switch',()=>{
  const {ledger,advance,first,second,order,attack}=setup();
  assert.equal(order('skill'),''); // The Q rally is not a second E annotation.
  assert.equal(order('attack',first),'');
  assert.equal(order('advanced'),'');
  assert.ok(order('advanced'));
  advance(2);
  attack(second);
  assert.ok(second.rootTime>0);
  advance(37.75);
  assert.equal(order('attack',first),'');
  assert.equal(order('advanced'),'');
  attack(first);
  advance(4);
  const [hero]=ledger.finish().teams[0].heroes;
  assert.deepEqual(hero.tactics,[
    {kind:'turn',name:'回猎',started:0,until:4,amount:0,count:1,triggered:2.05},
    {kind:'turn',name:'回猎',started:40,until:44,amount:0,count:0}
  ]);
});

test('a worker can be executed but does not create a failed wolf turn in the review',()=>{
  const {ledger,add,order}=setup();
  const worker=add('worker',22.5,24,1);
  worker.hp=1;
  assert.equal(order('advanced'),'');
  assert.equal(worker.hp,0);
  assert.equal(ledger.finish().teams[0].heroes[0].tactics,undefined);
});

test('wolf follow-through credits people cleansed once each without adding damage, healing or MVP score',()=>{
  const {s,ledger,h,a,b,first,second,order,attack}=setup();
  a.hp-=45;b.hp-=45;
  const startHP=first.hp+second.hp,allyHP=a.hp+b.hp;
  assert.equal(order('attack',first),'');
  assert.equal(order('advanced'),'');
  a.slowTime=a.rootTime=b.slowTime=5;
  attack(second);
  assert.equal(a.slowTime+a.rootTime+b.slowTime,0);
  const damage=startHP-first.hp-second.hp,healing=a.hp+b.hp-allyHP;
  s._damage(second,h,9999);s._cleanup();
  const [us,them]=ledger.finish().teams,u=us.heroes[0];
  assert.equal(u.alive,false);
  assert.deepEqual(u.tactics.map(c=>[c.kind,c.count,c.amount]),[['turn',1,2]]);
  assert.deepEqual([u.damage,u.healing,u.score],[damage,healing,damage+healing]);
  assert.ok(them.units.every(r=>!r.tactics));
});
