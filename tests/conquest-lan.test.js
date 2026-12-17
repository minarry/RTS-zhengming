// Exercise both peers through the actual relay, then fast-forward their own
// simulations in lockstep through the river crossing and the elite's arrival.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {once}=require('node:events');
const {setTimeout:sleep}=require('node:timers/promises');
const {createServer}=require('../server');
for(const file of ['data','terrain','sim','lan']) require('../src/'+file);
test('LAN peers agree on talents, retreat, fortification, tide, scoring and wild spawns',{timeout:14000},async t=>{
  const server=createServer();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const states=[0,1].map(()=>({frames:[],results:[],errors:[]}));
  const clients=states.map(a=>new Lan({
    onStart(c){
      const s=a.sim=new Sim({...c,humanTeams:[0,1]});
      a.hero=s.entities.find(e=>e.team===0&&e.type==='melee');
      s._xp(a.hero,280);
      a.hero.hp=10;
      a.hero.x+=6;
      a.guard=s.entities.find(e=>e.team===1&&e.type==='melee');
    },
    onStep(commands){
      a.frames.push(commands);
      for(const {team,cmd} of commands)a.results.push(a.sim.command(team,cmd));
      a.sim.step();
    },
    onError(e){a.errors.push(e)}
  },origin));
  t.after(()=>{
    clients.forEach(c=>c.close());
    server.endGames();server.close();server.closeAllConnections();
  });
  async function wait(f){
    const end=Date.now()+5000;
    while(!states.every(f)){
      for(const a of states)assert.deepEqual(a.errors,[]);
      assert(Date.now()<end,'Waiting for relay steps');
      await sleep(15);
    }
  }
  await clients[1].join(await clients[0].host({map:Terrain.maps()[0],races:[0,1],fog:true,conquest:true,popLimit:73}));
  await wait(a=>a.sim?.war);
  for(const {sim} of states)assert.equal(sim.popLimit,73);
  const {sim,hero,guard}=states[0],p=sim.war.sites[0];
  await clients[0].send({type:'promote',ids:[hero.id]});
  await clients[0].send({type:'upgrade',ids:[sim.players[0].base]});
  await wait(a=>a.results.length===2);
  for(const a of states){
    assert.equal(a.hero.hp,a.hero.maxHp);
    a.hero.hp=10; // A new wound after promotion makes the retreat legal.
  }
  await Promise.all([
    clients[0].send({type:'talent',ids:[hero.id],what:'banner'}),
    clients[0].send({type:'fallback',ids:[hero.id]}),
    clients[0].send({type:'autocast',ids:[hero.id],what:'eOn'}),
    clients[1].send({type:'fortify',ids:[sim.players[1].base]}),
    clients[1].send({type:'move',ids:[guard.id],x:p.x,y:p.y})
  ]);
  await wait(a=>a.results.length===7);
  for(const a of states){
    assert.deepEqual(a.results,Array(7).fill(''));
    assert.equal(a.hero.autoE,true);
    assert.equal(a.hero.autoQ,true);
    assert.equal(a.hero.talent,'banner');
    assert.equal(a.hero.order.type,'move');
    assert.ok(a.sim.war.shield[1]>a.sim.time);
    assert.deepEqual(a.errors,[]);
  }
  const common=Math.min(...states.map(a=>a.frames.length));
  assert.deepEqual(states[0].frames.slice(0,common),states[1].frames.slice(0,common));
  for(const [seconds,revision] of [[121,1],[181,2],[241,2]]){
    const snapshots=states.map(({sim:s})=>{
      while(s.time<seconds && s.winner===null)s.step();
      assert.equal(s.players[0].tier,2);
      assert.equal(s.war.revision,revision);
      assert.equal(s.war.active,seconds===121);
      assert.equal(s.war.sites[0].owner,1);
      return JSON.stringify([s.tick,s.map,s.players,s.entities,s.war]);
    });
    assert.equal(snapshots[0],snapshots[1]);
  }
  assert.equal(sim.war.camps.length,3);
  // Both peers must agree on the exact tick a replacement becomes legal.
  const after=states.map(({sim:s,hero:h})=>{
    const base=s.get(s.players[0].base);
    function veteran(type){
      const u=s._spawn(0,type,{x:base.x+2,y:base.y},true);
      s._xp(u,280);return u;
    }
    const appoint=u=>s.command(0,{type:'promote',ids:[u.id]});
    const second=veteran('mage'),same=veteran(h.type),next=veteran('worker');
    assert.equal(appoint(second),'');
    s._damage(s.get(s.players[1].base),h,9999);
    for(let i=0;i<599;i++)s.step();
    assert.match(appoint(next),/1 秒/);
    s.step();
    assert.match(appoint(same),/该兵种/);
    assert.equal(appoint(next),'');
    assert.equal(s.players[0].heroes,2);
    return JSON.stringify([s.tick,s.players,s.entities,s.war]);
  });
  assert.equal(after[0],after[1]);
});
