'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['data','terrain','sim']) require('../src/'+f);

function battlefield(race, cap) {
  const map=Terrain.maps()[0];
  map.tiles.fill(0);
  map.nodes=[];
  const s=new Sim({map, races:[race,1], fog:false, popLimit:cap});
  const spawn=(type,team=0,x=20,y=20)=>s._spawn(team,type,{x,y},true);
  const strike=(u,v)=>{
    const hp=v.hp;
    s._strike(u,v,DATA.races[u.race].defs[u.type]);
    return hp-v.hp;
  };
  return {s,spawn,strike};
}

test('ghost leech and ferry healing require a troop target, even under the lamp doctrine',()=>{
  for(const cap of [24,60,100])for(const type of ['ranged','heavy','flyer','seeker','melee']){
    const {s,spawn,strike}=battlefield(3,cap);
    const u=spawn(type),ally=spawn('melee',0,21),p=s.players[0];
    const tower=spawn('tower',1,22),enemy=spawn('heavy',1,23);
    u.hp-=20;ally.hp=10;p.tech.shrine=1;
    const hp=u.hp;
    assert.ok(strike(u,tower)>0);
    assert.equal(u.hp,hp);
    assert.equal(ally.hp,10);
    const hit=strike(u,enemy);
    const absorption=['ranged','heavy','flyer'].includes(type)?.36:.14;
    assert.equal(u.hp,hp+Math.round(hit*absorption));
    assert.equal(ally.hp,10+(type==='seeker'?Math.round(hit*.7):0));
    // Destroying a structure still grants the existing one-off kill reward.
    const before=u.hp,max=u.maxHp,souls=p.res[2];
    tower.hp=1;
    strike(u,tower);
    assert.equal(p.res[2],souls+8);
    assert.equal(u.hp,Math.min(before+12,max)+u.maxHp-max);
  }
});

test('spirit siege boosts apply to the primary target without leaking to towers, split shots or mental attacks',()=>{
  for(const [type,bonus] of [['vanguard',35],['sage',45],['tower',0]]){
    const {spawn,strike}=battlefield(2,60);
    const u=spawn(type),b=spawn('tower',1,22),next=spawn('tower',1,23);
    const d=DATA.races[2].defs[type];
    assert.equal(Affinity.specialty(d,Affinity.unit(b)),bonus);
    assert.equal(Affinity.specialty(d,DATA.races[1].defs.melee),0);
    assert.equal(Affinity.specialty(d,DATA.races[3].defs.heavy),type==='vanguard'?35:0);
    assert.equal(strike(u,b),Math.round(d.damage*Affinity.scale(d,b)*(1+bonus/100)));
    assert.equal(next.maxHp-next.hp,type==='sage'?Math.round(d.damage*.25):0);
    assert.equal(strike(spawn('ranged'),b),0);
  }
});

test('cavalry occupies a single slot and still needs the clinic, including on a small map budget',()=>{
  const {s,spawn}=battlefield(0,24),p=s.players[0];
  p.res.fill(9999);
  const b=spawn('barracks');
  assert.match(s.trainError(b,'vanguard'),/杏林苑/);
  spawn('temple');
  const pop=p.pop;
  assert.equal(s.command(0,{type:'train',ids:[b.id],what:'vanguard'}),'');
  assert.equal(p.pop,pop+1);
  assert.equal(s.command(0,{type:'cancel',ids:[b.id]}),'');
  assert.equal(p.pop,pop);
});

test('death bells hit the nearest four troops by id on ties and leave the giant burst intact',()=>{
  for(const type of ['melee','titan']){
    const {s,spawn}=battlefield(3,100);
    s.players[0].tech.forge=1;
    const center=spawn(type);
    const far=spawn('heavy',1,22.8),building=spawn('house',1,20,20);
    const foes=[2.2,2,1.5,1,.5,-2].map(x=>spawn('heavy',1,20+x));
    s._damage(foes[0],center,900);
    const base=type==='titan'?81:0;
    assert.deepEqual(foes.map(t=>t.maxHp-t.hp),[0,17,17,17,17,0].map(n=>n+base));
    assert.equal(far.hp,far.maxHp-base);
    assert.equal(building.hp,building.maxHp);
  }
});

test('pact haste reaches four nearby fighters, with a smaller bonus behind the front',()=>{
  const {s,spawn}=battlefield(3,100);
  s.players[0].tech.forge=2;
  const fallen=spawn('vanguard');
  const workers=[spawn('worker',0,20.1),spawn('house',0,20.2)];
  const heirs=['melee','ranged','heavy','flyer','warden'].map((type,i)=>spawn(type,0,20.5+i*.65));
  s._damage(spawn('heavy',1,21),fallen,999);
  assert.deepEqual(heirs.map(a=>a.fury),[.38,.18,.38,.18,0]);
  assert.deepEqual(heirs.map(a=>a.furyTime),[5,5,5,5,0]);
  assert.ok(workers.every(e=>!e.fury));
});
