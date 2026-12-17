'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ledger'])require('../src/'+f);
const map=Terrain.maps()[0];
const unit=(s,type,t=0)=>s.entities.find(u=>u.team===t&&u.type===type);
const step=(s,n)=>{while(n-->0)s.step()};

test('every competitive map splits nodes but preserves mineral budgets and guarded fields',()=>{
  for(const m of Terrain.maps()){
    const outer=m.w/8-6;
    assert.equal(m.nodes.length,32+6*outer);
    assert.equal(new Set(m.nodes.map(p=>m.w*p.y+p.x)).size,m.nodes.length);
    for(const home of m.spawns){
      const nodes=m.nodes.filter(p=>Math.hypot(p.x-home.x,p.y-home.y)<10);
      assert.equal(nodes.length,8);
      assert.deepEqual([0,1,2].map(k=>nodes.filter(n=>n.kind===k).reduce((v,n)=>v+n.amount,0)),[3100,2500,700]);
    }
    for(const [k,base] of [12800,7800,2800].entries()){
      const total=m.nodes.filter(n=>n.kind===k).reduce((v,n)=>v+n.amount,0);
      assert.equal(total,base+outer*[2350,1650,850][k],m.name);
    }
    for(const f of Lands.hunts(m)){
      assert.equal(f.ore.length,f.tier<2?4:6);
      assert.equal(f.ore.filter(n=>n.rich).length,f.tier<2?0:2);
    }
  }
});

test('all twelve worker/resource pairings take 72 working ticks, with unchanged cargo',()=>{
  for(let i=0;i<4;i++){
    const s=new Sim({map,races:[i,0]}),w=unit(s,'worker');
    for(const kind of [0,1,2]){
      const n=s.entities.find(n=>n.type==='node'&&n.kind===kind&&!s.guarded(n)),amount=n.amount;
      w.carry=0;w.x=n.x-1;w.y=n.y;s._gather(w,n);
      for(let tick=0;tick<71;tick++)s._harvest(w);
      assert.equal(w.carry,0);
      assert.equal(n.amount,amount);
      s._harvest(w);
      assert.equal(w.carry,kind===2?6:14);
      assert.equal(n.amount,amount-w.carry);
    }
  }
});

test('auto defaults only apply to player slots, include new units and allow independent manual toggles',()=>{
  const defaults=[['worker','melee','mage','warden'],['worker','melee'],['worker','melee','flyer','titan'],['worker','mage','vanguard','seeker']];
  for(let i=0;i<4;i++){
    const s=new Sim({map,races:[i,i],humanTeams:[0]});
    for(const [type,d] of Object.entries(DATA.races[i].defs)){
      if(d.building)continue;
      const u=s._spawn(0,type,{x:35,y:35}),other=s._spawn(1,type,{x:65,y:35});
      assert.equal(u.autoQ,defaults[i].includes(type));
      assert.equal(other.autoQ||u.autoE||other.autoE,false);
    }
    const w=unit(s,'worker');
    assert.equal(w.autoQ,true);
    assert.equal(s.command(0,{type:'autocast',ids:[w.id],what:'qOff'}),'');
    assert.equal(w.autoQ,false);
    assert.equal(s._spawn(0,'worker',w).autoQ,true);
  }
});

test('automatic aid conserves cooldowns until injured and casting does not override an existing order',()=>{
  const s=new Sim({map,humanTeams:[0]}),a=unit(s,'melee'),b=s._spawn(0,'mage',a);
  const order=b.order;
  s._autoCast(b);
  assert.equal(b.cd,0);
  a.hp=10;
  s._autoCast(b);
  assert.ok(a.hp>10&&b.cd>0);
  assert.equal(b.order,order);
});

test('only eligible veterans alert, promotion heals once and level five retains the bonus',()=>{
  for(const via of ['cooldown','upgrade']){
    const s=new Sim({map,fog:false}),a=unit(s,'melee'),b=unit(s,'ranged'),base=unit(s,'base');
    const alerts=()=>s.events.filter(e=>e.cue==='promotable'&&e.team===0);
    const hp=DATA.races[0].defs.melee.hp;
    s._xp(a,140);
    assert.equal(alerts().length,0);
    s._xp(a,140);
    assert.equal(alerts().length,1);
    assert.equal(a.maxHp,Math.round(hp*1.6));
    a.hp=1;a.cd=7;
    assert.equal(s._promote(a),'');
    assert.deepEqual([a.hp,a.maxHp,a.cd],[Math.round(hp*1.8),Math.round(hp*1.8),7]);
    a.hp-=15;
    assert.ok(s._promote(a));assert.equal(a.hp,a.maxHp-15);
    s._xp(a,180);
    assert.deepEqual([a.hp,a.maxHp],[hp*2-15,hp*2]);
    s._xp(b,280);
    assert.equal(alerts().length,1);
    if(via==='cooldown'){
      s._remove(a);step(s,599);
    }else{
      assert.equal(s.command(0,{type:'upgrade',ids:[base.id]}),'');
      step(s,20*DATA.upgrades[0].time-1);
    }
    assert.equal(alerts().some(e=>e.id===b.id),false);
    step(s,1);
    assert.equal(alerts().filter(e=>e.id===b.id).length,1);
    assert.equal(s.promoteError(b),'');
    b.hp=2;assert.equal(s._promote(b),'');assert.equal(b.hp,b.maxHp);
    const twin=s._spawn(0,'ranged',b);s._xp(twin,280);
    assert.ok(s.promoteError(twin));
    assert.equal(alerts().some(e=>e.id===twin.id),false);
  }
});

test('review records short-lived first appearances and paid orders at their true timestamps',()=>{
  const s=new Sim({map}),ledger=new BattleLedger(s),base=unit(s,'base');
  step(s,7);
  const a=s._spawn(0,'mage',base);
  step(s,4);s._remove(a);
  step(s,3);s._spawn(0,'mage',base);
  const order=type=>assert.equal(s.command(0,{type,ids:[base.id]}),'');
  order('upgrade');step(s,2);order('cancel');
  step(s,4);order('upgrade');
  step(s,20*DATA.upgrades[0].time);
  const team=ledger.finish().teams[0],army=BattleLedger.curve(team,'army'),spent=BattleLedger.curve(team,'spent',0);
  assert.deepEqual(army.marks.map(m=>m.type),['melee','ranged','mage']);
  assert.equal(army.marks.at(-1).time,.35);
  assert.deepEqual([0,.35,.55,.7].map(t=>army.points.get(t)),[3,4,3,4]);
  assert.deepEqual(spent.marks.map(m=>[m.time,m.level,m.state,m.end]),[[.7,2,'cancelled',.8],[1,2,'complete',29]]);
  assert.equal(spent.points.get(1),2*DATA.upgrades[0].cost[0]);
});
