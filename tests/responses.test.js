'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f+'.js');

function arena(races=[0,1],humanTeams=[0],fog=false){
  const map={w:46,h:46,spawns:[{x:5,y:5},{x:40,y:40}],nodes:[],tiles:Array(46*46).fill(0)};
  const sim=new Sim({map,races,fog,humanTeams});
  const add=(team,type,x,y=22)=>sim._spawn(team,type,{x,y},true);
  const run=n=>{for(let i=0;i<n;i++)sim.step()};
  const cmd=(e,type,extra={})=>sim.command(e.team,{type,ids:[e.id],...extra});
  return {sim,add,run,cmd};
}

test('a hit, not proximity, brings up at most two ranged helpers and they return',()=>{
  const {sim,add,cmd,run}=arena();
  const worker=add(0,'worker',19),foe=add(1,'ranged',24);
  const squad=[add(0,'ranged',14),add(0,'ranged',14,23.7),add(0,'ranged',13.8,20.3)];
  for(const a of squad)a.autoQ=false;
  cmd(worker,'hold');cmd(foe,'hold');foe.attackCd=99;
  run(10);
  assert.deepEqual(squad.map(u=>u.x),[14,14,13.8]);
  foe.attackCd=0;
  run(10);
  assert.ok(worker.hp<worker.maxHp);
  assert.deepEqual(squad.map(u=>u.order.response?.mode),['assist','assist',undefined]);
  assert.equal(worker.order.type,'hold');
  run(28);
  assert.ok(foe.hp<foe.maxHp);
  assert.ok(squad[0].x>16&&squad[0].x<17.2);
  assert.equal(squad[2].x,13.8);
  sim._damage(squad[0],foe,1000);
  run(2);
  assert.equal(squad[0].order.response.mode,'return');
  run(35);
  assert.ok(squad.slice(0,2).every(u=>Math.abs(u.x-14)<.26&&!u.order.response));
});

test('short melee relief works outside normal search, but excludes workers, low HP and the AI',()=>{
  const {sim,add,cmd,run}=arena();
  const victim=add(0,'worker',20),t=add(1,'melee',21.2);
  const worker=add(0,'worker',15.7),m=add(0,'melee',15.6,21),hurt=add(0,'melee',15.7,23);
  hurt.hp=50;
  assert.deepEqual([worker.autoAid,t.autoAid,m.autoAid],[false,false,true]);
  cmd(victim,'hold');cmd(t,'hold');
  sim._damage(t,victim,5);run(8);
  assert.equal(m.order.response?.mode,'assist');
  assert.ok(m.x>15.6);
  assert.equal(hurt.x,15.7);assert.equal(worker.x,15.7);
  assert.ok(cmd(t,'autocast',{what:'aidOn'}));
  assert.ok(cmd(worker,'autocast',{what:'aidOn'}));
});

test('finishing a focus target leaves time to retarget before volunteering',()=>{
  const {sim,add,cmd,run}=arena();
  const v=add(0,'worker',19),t=add(1,'ranged',24),u=add(0,'ranged',14);
  const first=add(1,'melee',18,20);
  cmd(t,'hold');t.attackCd=100;
  cmd(u,'attack',{target:first.id});sim._damage(u,first,1000);
  sim._damage(t,v,4);run(14);
  assert.equal(u.order.type,'idle');assert.equal(u.order.response,undefined);
  run(10);assert.equal(u.order.response.mode,'assist');
  cmd(u,'attack',{target:t.id});run(4);
  assert.equal(u.order.type,'attack');assert.equal(u.order.response,undefined);
});

test('protect an outpost but do not expose a ranged helper to a second enemy',()=>{
  for(const extra of [false,true]){
    const {sim,add,cmd,run}=arena();
    const u=add(0,'ranged',14),depot=add(0,'depot',19),attacker=add(1,'ranged',24);
    cmd(attacker,'hold');attacker.attackCd=10;
    if(extra){const mage=add(1,'mage',22.4,23.6);cmd(mage,'hold');mage.attackCd=10}
    sim._damage(attacker,depot,10);run(8);
    assert.equal(u.order.response?.mode,extra?undefined:'assist');
    if(extra)assert.equal(u.x,14);
  }
});

test('one splash attack cannot summon two helpers per victim',()=>{
  const {sim,add,cmd,run}=arena();
  const t=add(1,'ranged',24);cmd(t,'hold');t.attackCd=100;
  for(const y of [21,22,23])sim._damage(t,add(0,'worker',19,y),8);
  for(const y of [20,21,22,23,24])add(0,'ranged',14,y);
  run(4);
  const helpers=()=>sim.entities.filter(u=>u.order?.response?.mode==='assist');
  assert.equal(helpers().length,2);
  helpers()[0].rootTime=1;
  run(4);
  assert.equal(helpers().length,2);
});

test('no relief through a cliff, into a tower or guardian, past the leash, or against hidden units',()=>{
  for(const why of ['cliff','tower','guardian','far','leash','fog','leftSight','dead','root','capture']){
    const {sim,add,cmd,run}=arena();
    const v=add(0,'worker',why==='far'?20.5:19),t=add(1,'ranged',why==='leash'?26:24);
    const u=add(0,'ranged',14);
    cmd(t,'hold');t.attackCd=100;
    if(why==='cliff')sim.grid.cells[22*46+16]=1;
    if(why==='tower')add(1,'tower',23,24);
    if(why==='guardian')sim.spawnWild({x:18,y:23});
    if(why==='root')u.rootTime=1;
    if(why==='fog')sim.fog=true;
    sim._damage(t,v,3);
    if(why==='capture')sim.war={sites:[{x:12,y:22,radius:3.5}]};
    if(why==='leftSight')sim.fog=true;
    if(why==='dead')t.hp=0;
    sim._idleResponses();
    assert.equal(u.order.response,undefined,why);
    if(why==='cliff'){run(5);assert.equal(u.x,14)}
  }
});

test('a helper must be able to hit the attacker, including air and mental immunity',()=>{
  for(const [type,enemy] of [['melee','flyer'],['mage','heavy']]){
    const {sim,add}=arena([0,0]);
    const t=add(1,enemy,type==='melee'?19.8:23),v=add(0,'worker',19),u=add(0,type,14);
    sim._damage(t,v,10);sim._idleResponses();
    assert.equal(u.order.response,undefined);
    assert.ok(sim._canHit(add(0,'ranged',14,23),t));
  }
});

test('losing sight or being kited past the original limit ends assistance',()=>{
  for(const fog of [true,false]){
    const {sim,add,cmd,run}=arena();
    const v=add(0,'worker',19),t=add(1,'ranged',24),u=add(0,'ranged',14);
    cmd(t,'hold');t.attackCd=100;
    sim._damage(t,v,8);run(10);
    assert.equal(u.order.response.mode,'assist');
    if(fog)sim.fog=true;else t.x=26.8;
    run(1);
    assert.equal(u.order.response.mode,'return');
    run(7);
    assert.ok(!u.order.response&&u.x<14.26);
  }
});

test('idle retreat saves a wounded ranged unit, stops within 4.5 tiles and returns fire without chasing',()=>{
  for(const on of [true,false]){
    const {add,cmd,run}=arena();
    const u=add(0,'ranged',22),t=add(1,'melee',23.2);
    u.hp=28;u.autoQ=false;cmd(t,'hold');
    if(!on)cmd(u,'autocast',{what:'aidOff'});
    run(8);
    if(on){
      assert.equal(u.order.response.mode,'evade');
      assert.ok(u.x<22);
    }
    run(65);
    if(on){
      assert.ok(u.hp>0&&t.hp<t.maxHp);
      assert.equal(u.order.response.mode,'recover');
      assert.ok(u.x>=17.5&&u.x<17.7);
      const x=u.x;
      t.x=25.5;run(90);
      assert.equal(u.x,x);
      assert.equal(u.order.response,undefined);
    }else assert.equal(u.hp,0);
  }
});

test('retreat needs both low HP and a losing trade, and respects an immediate finishing shot',()=>{
  for(const why of ['healthy','cover','finish','behindWall','unhurt','noThreat']){
    const {sim,add,cmd,run}=arena();
    const u=add(0,'melee',22),t=add(1,'melee',23.2);
    u.autoQ=false;u.hp=why==='healthy'?51:25;
    cmd(t,'hold');t.attackCd=4;
    if(why==='cover')cmd(add(0,'ranged',20),'hold');
    if(why==='finish')t.hp=3;
    if(why==='behindWall'){
      for(const x of [21,22,23])for(const y of [21,22,23])if(x!==22||y!==22)sim.grid.cells[y*46+x]=1;
    }
    if(why!=='unhurt')sim._damage(t,u,2);
    if(why==='noThreat')t.x=28;
    run(8);
    assert.equal(u.order.response,undefined,why);
    assert.equal(u.x,22,why);
    if(why==='finish')assert.ok(t.hp<=0);
  }
});

test('guardian damage against a shield formation uses the player vision under fog',()=>{
  const {sim,add,run}=arena([0,1],[0],true);
  const wild=sim.spawnWild({x:23,y:22}),u=add(0,'melee',22),guard=add(0,'melee',21);
  u.hp=42;u.autoQ=false;wild.attackCd=3;
  sim._vision();sim._damage(wild,u,7);run(6);
  assert.ok(u.hp>0);
  assert.notEqual(guard.order.response?.mode,'assist');
});

test('evade steers clear of a new tower arc, a cliff and a fresh enemy, or stops on healing',()=>{
  for(const why of ['tower','cliff','fresh','heal']){
    const {sim,add,cmd,run}=arena();
    const u=add(0,'ranged',22),t=add(1,'melee',23.2);
    u.autoQ=false;u.hp=24;cmd(t,'hold');t.attackCd=8;
    if(why==='tower')add(1,'tower',12);
    if(why==='cliff')sim.grid.cells[22*46+21]=1;
    if(why==='fresh')cmd(add(1,'melee',18),'hold');
    sim._damage(t,u,4);run(4);
    const p=u.order.response?.goal;
    assert.ok(p,why);assert.ok(sim._line(u,p));
    if(why==='tower')assert.ok(Math.hypot(p.x-12,p.y-22)>7.1+u.radius);
    if(why==='cliff')assert.ok(Math.abs(p.y-22)>2);
    if(why==='fresh')assert.ok(Math.hypot(p.x-18,p.y-22)>1.2+u.radius);
    if(why==='heal'){
      sim._heal(u,85,u);run(1);
      assert.equal(u.order.response,undefined);
    }
  }
});

test('manual movement, queued orders, attacks, hold and stop take precedence even at critical HP',()=>{
  for(const type of ['move','attackMove','attack','hold','stop']){
    const {sim,add,cmd,run}=arena();
    const u=add(0,'melee',22),t=add(1,'melee',23.2);
    u.hp=30;u.autoQ=false;t.attackCd=8;cmd(t,'hold');
    sim._damage(t,u,4);run(5);assert.equal(u.order.response.mode,'evade');
    const x=u.x;
    assert.equal(cmd(u,type,{x:30,y:22,target:t.id}),'');
    if(type==='move')cmd(u,'attackMove',{x:29,y:27,append:true});
    sim._damage(t,u,4);run(16);
    assert.equal(u.order.type,type==='stop'?'idle':type);
    assert.equal(u.order.response,undefined,type);
    if(type==='hold'||type==='stop')assert.equal(u.x,x);
    if(type==='move')assert.equal(u.order.waypoints[0].type,'attackMove');
    if(type==='stop'){run(18);assert.equal(u.order.response?.mode,'evade')}
  }
});

test('a target acquired while stopped cannot drag troops beyond the usual pursuit limit',()=>{
  const {add,cmd,run}=arena();
  const u=add(0,'melee',22),t=add(1,'melee',23.3);
  u.autoQ=false;u.attackCd=t.attackCd=100;
  cmd(t,'hold');cmd(u,'stop');run(32);
  assert.equal(u.focus,t.id);
  t.x=32;run(15);
  assert.equal(u.x,22);
  assert.equal(u.focus,0);
});

test('switching off aid for a mixed selection leaves automation, manual orders and the opposing team intact',()=>{
  const {sim,add,cmd,run}=arena([0,1],[0,1]);
  const v=add(0,'worker',19),t=add(1,'ranged',24),u=add(0,'ranged',14),m=add(0,'melee',13.5,24);
  cmd(t,'hold');cmd(m,'hold');u.autoQ=true;u.autoE=true;
  sim._damage(t,v,8);run(6);
  assert.equal(u.order.response?.mode,'assist');
  const ids=[v.id,u.id,t.id,m.id];
  assert.equal(sim.command(0,{type:'autocast',what:'aidOff',ids}),'');
  assert.deepEqual([v.autoAid,u.autoAid,m.autoAid,t.autoAid,u.autoQ,u.autoE],[false,false,false,true,true,true]);
  assert.equal(m.order.type,'hold');assert.equal(u.order.response,undefined);
  assert.equal(cmd(u,'autocast',{what:'aidOn'}),'');run(3);
  assert.equal(u.order.response.mode,'assist');
  assert.equal(cmd(u,'move',{x:10,y:22}),'');run(4);
  assert.equal(u.order.type,'move');assert.equal(u.order.response,undefined);
});
