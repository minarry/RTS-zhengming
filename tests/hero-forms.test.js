'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f);

function field(race,type,team=0){
  const map=Terrain.maps()[0];map.tiles.fill(0);map.nodes=[];
  const races=[race,(race+1)%4];if(team)races.reverse();
  const sim=new Sim({map,races,fog:false});
  for(const u of sim.entities)if(u.type!=='base')sim._remove(u);
  sim._cleanup();
  const spawn=(type,x,y,owner=team,done=true)=>sim._spawn(owner,type,{x,y},done);
  const hero=spawn(type,20,20);
  sim._xp(hero,280);
  assert.equal(hero.level,4);
  assert.match(sim._cast(hero,'advanced'),/晋升/);
  assert.equal(hero.advancedCd,0);
  assert.equal(sim._promote(hero),'');
  return {sim,hero,spawn};
}
test('each playable unit has a unique hero title and signature',()=>{
  const names=new Set(),effects=new Set();
  for(const r of DATA.races){
    const troops=Object.values(r.defs).filter(d=>!d.building);
    assert.equal(troops.length,12);
    for(const d of troops){
      const s=d.advanced.signature;
      assert.ok(d.heroTitle&&s.name&&s.desc);
      assert.ok(d.advanced.desc.includes(s.desc));
      assert.notEqual(d.name,d.heroTitle);
      names.add(d.heroTitle);effects.add(s.name);
    }
  }
  assert.equal(names.size,48);assert.equal(effects.size,48);
});

for(const [race,r] of DATA.races.entries()){
  test(r.name+' · all 12 promoted units apply their advertised E effects on both teams',()=>{
    for(const [type,d] of Object.entries(r.defs)){
      if(d.building)continue;
      const {action,scope,value}=d.advanced.signature;
      for(const team of [0,1]){
        const {sim,hero,spawn}=field(race,type,team);
        const allies=[hero,...[1,2,3].map(i=>spawn('melee',20-i,20))];
        for(const a of allies){
          a.maxHp=2000;a.hp=900;a.cd=12;a.attackCd=2;
          a.slowTime=a.hexTime=2;if(a!==hero)a.silenceTime=1;
        }
        const house=spawn('house',20,23);house.hp-=80;
        const foes=[1,2,3,4].map(i=>spawn('melee',21,20+(i-1)*.4,1-team));
        for(const t of foes){t.hp=1500;t.maxHp=2000}
        const far=spawn('melee',33,25,1-team);
        const label=d.heroTitle+' '+action;
        assert.equal(sim._cast(hero,'advanced'),'',label);
        assert.equal(hero.lastUltimate,sim.time);
        assert.equal(hero.advancedCd,sim.skillCooldown(hero,'advanced'));
        assert.match(sim._cast(hero,'advanced'),d.advanced.lotus?/金身起势中/:/冷却/);
        if(d.advanced.lotus){
          assert.equal(hero.lotus.ready,sim.time+d.advanced.lotus.delay);
          assert.equal(hero.lotus.extra,0);
          assert.equal(hero.advancedCd,sim.skillCooldown(hero,'advanced'));
        }
        assert.ok(sim.effects.some(f=>f.type==='combo'&&f.command),label);
        assert.equal(sim.effects.filter(f=>f.type==='advanced').length,1);
        if(d.advanced.sidereal){
          assert.equal(hero.cd,12);
          assert.ok(!sim.effects.some(f=>f.type==='signature'));
          for(const t of [...allies,...foes,far]){t.order={type:'hold'};t.attackCd=10}
          for(let i=0;i<60;i++)sim.step();
          assert.ok(!sim.effects.some(f=>f.command));
          assert.ok(Math.abs(allies[3].cd-9)<1e-8);
        }
        const seals=sim.effects.filter(f=>f.type==='signature'&&f.action===action);
        assert.ok(seals.length>0,label);
        const targets=seals.map(f=>sim.get(f.target));
        const expected={repairs:[house],nearby:allies.slice(0,3),passage:allies.slice(0,3),self:[hero],
          pulse:foes.slice(0,3),impact:foes.slice(0,3),hits:foes.filter(t=>t.hp<1500)}[scope];
        assert.deepEqual(targets.map(t=>t.id).sort(),expected.map(t=>t.id).sort(),label);
        assert.ok(!targets.includes(far));
        for(const t of targets){
          switch(action){
            case 'ward':assert.ok(t.guard>=value/100&&t.guardTime>=4,label);break;
            case 'heal':assert.ok(t.hp>=900+value,label);break;
            case 'fury':assert.ok(t.fury>=value/100&&t.furyTime>=4,label);break;
            case 'burn':case 'venom':
              assert.equal(t.burnPower,value,label);assert.equal(t.burnTime,3);
              assert.equal(t.burns[0].element,action==='burn'?'火':'水');break;
            case 'ready':assert.equal(t.attackCd,0,label);break;
            case 'cleanse':case 'purify':
              assert.equal(t.slowTime+t.hexTime,0,label);
              if(action==='purify')assert.equal(t.silenceTime,0,label);
              else assert.ok(t.cd<=12-value,label);
              break;
            case 'focus':assert.ok(Math.abs(t.cd-(12-value-(d.advanced.sidereal?3:0)))<1e-8,label);break;
            default:assert.ok(t[action]>=value,label);
          }
        }
      }
    }
  });
}

test('failed cast has no follow-up and repaired foundations lose protection on time',()=>{
  const {sim,hero,spawn}=field(0,'worker');
  assert.ok(sim._cast(hero,'advanced'));
  assert.ok(!sim.effects.some(f=>f.type==='signature'));
  assert.equal(hero.advancedCd,0);
  const b=spawn('house',22,20,0,false);
  assert.equal(sim._cast(hero,'advanced'),'');
  assert.equal(b.guardTime,4);
  for(let i=0;i<80;i++)sim.step();
  assert.equal(b.guardTime,0);
});

test('automatic E only pierces the armor of visible surviving chain victims',()=>{
  const {sim,hero,spawn}=field(0,'ranged');
  const targets=[21,22,23,24].map(x=>spawn('melee',x,20,1));
  for(const t of targets)t.hp=t.maxHp=900;
  targets[0].hp=1;
  sim.visible=(_,x)=>x!==22;
  hero.autoE=true;
  sim._autoCast(hero);
  assert.equal(targets[0].hp,0);
  assert.deepEqual(targets.map(t=>t.breakTime),[0,0,4,4]);
});

