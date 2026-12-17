// Run with node --test tests/lan.test.js. Uses an ephemeral loopback port only.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { setTimeout: sleep } = require('node:timers/promises');
const {createServer} = require('../server.js');
require('../src/lan.js');
require('../src/data.js');
require('../src/terrain.js');
require('../src/sim.js');

async function waitFor(condition, label) {
  const deadline = Date.now() + 4500;
  while (!condition()) {
    assert.ok(deadline > Date.now(), 'Timed out: ' + label);
    await sleep(15);
  }
}
test('LAN room creation, synchronized actions, isolation and disconnect', {timeout:15000}, async t => {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const states = [0,1].map(() => ({ticks:[],commands:[],errors:[],results:[]}));
  const players = states.map(s => new Lan({
    onStart(config,team) { s.config = config; s.team = team; s.sim = new Sim({...config,humanTeams:[0,1]}); },
    onStep(commands) {
      s.ticks.push(commands);
      s.commands.push(...commands);
      for (const {team,cmd} of commands) s.results.push(s.sim.command(team,cmd));
      s.sim.step();
    },
    onError(error) { s.errors.push(error); }
  }, origin));
  const [host, guest] = players;
  const extra = new Lan({}, origin);
  t.after(() => {
    for (const client of [...players,extra]) client.close();
    server.endGames();
    server.close();
    server.closeAllConnections();
  });
  const config = {map:Terrain.maps()[5], races:[3,2], fog:true};
  config.map.name = '测试·云端';
  config.map.nodes[0].amount = 9999;
  const info = await (await fetch(origin + '/api/info')).json();
  assert.ok(Array.isArray(info.urls));
  assert.equal((await fetch(origin + '/src/lan.js')).status, 200);
  assert.equal((await fetch(origin + '/server.js')).status, 404);
  assert.equal((await fetch(origin + '/tests/lan.test.js')).status, 404);
  await assert.rejects(extra.host({map:null}), /无效/);
  for(const popLimit of [19,101,80.5,'80',null])await assert.rejects(extra.host({...config,popLimit}),/人口上限/);
  await assert.rejects(extra.join('000000'), /不存在/);
  const code = await host.host(config);
  assert.match(code, /^\d{6}$/);
  await sleep(110);
  assert.equal(states[0].ticks.length,0);
  await guest.join(code);
  await waitFor(() => states.every(s => s.config), 'initial configuration');
  await assert.rejects(extra.join(code), /已满/);
  for (const [i,s] of states.entries()) {
    assert.equal(s.team,i);
    assert.deepEqual(s.config,config);
    assert.equal(s.sim.popLimit,100);
  }
  const fakeCmd = await fetch(origin + '/api/cmd', {
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({code, key:'unrelated session', cmd:{type:'surrender'}})
  });
  assert.equal(fakeCmd.status,403);
  const melee = states[0].sim.entities.filter(e => e.team === 0 && e.type === 'melee').map(e => e.id);
  const base = states[1].sim.players[1].base;
  const commands = [
    {type:'move', ids:melee, x:22.2, y:21.8},
    {type:'hold', ids:melee},
    {type:'train', ids:[base], what:'worker'},
    {type:'rally', ids:[base], x:32, y:12}
  ];
  await Promise.all(commands.map((cmd,i) => players[i >> 1].send(cmd)));
  await waitFor(() => states.every(s => s.commands.length === 4), 'both peers applying all orders');
  const common = Math.min(...states.map(s => s.ticks.length));
  assert.deepEqual(states[0].ticks.slice(0,common), states[1].ticks.slice(0,common));
  for (const [team,s] of states.entries()) {
    assert.deepEqual(s.commands.filter(c => c.team === team).map(c => c.cmd),commands.slice(2*team,2*team+2));
    assert.deepEqual(s.errors,[]);
    assert.deepEqual(s.results,['','','','']);
  }
  const f=states[0].sim;
  const barracks=f.entities.find(e=>e.team===0&&e.type==='barracks');
  const worker=f.entities.find(e=>e.team===1&&e.type==='worker');
  function siteNearHome(t,type){
    const p=f.map.spawns[t];
    for(let y=p.y-6;y<=p.y+6;y++)for(let x=p.x-6;x<=p.x+6;x++)
      if(f.canBuild(t,type,x,y)&&!f.entities.some(e=>e.team===t&&!e.building&&Math.hypot(e.x-x,e.y-y)<4))
        return {x,y};
  }
  for(const {sim} of states)sim.players[1].tier=2;
  const site=siteNearHome(1,'relic');
  assert.ok(site);
  await host.send({type:'train',ids:[barracks.id],what:'vanguard'});
  await guest.send({type:'build',ids:[worker.id],what:'relic',x:site.x,y:site.y});
  await waitFor(()=>states.every(s=>s.commands.length===6),'new units and relic');
  for (const s of states) {
    assert.deepEqual(s.results.slice(4),['','']);
    assert.ok(s.sim.entities.some(e=>e.type==='relic'&&e.team===1));
    assert.equal(s.sim.get(barracks.id).queue[0].type,'vanguard');
  }
  // Add the same ready schools to the two simulations. Research, cancellation
  // and elite training must then go through the LAN relay like normal orders.
  const schools=states.map(({sim})=>{
    sim.players[0].tier=3;
    sim.players[0].res=[2000,2000,2000];
    const pos=sim._site(sim.map.spawns[0],'forge');
    return sim._spawn(0,'forge',pos,true);
  });
  const school=schools[0].id;
  assert.equal(schools[1].id,school);
  await host.send({type:'research',ids:[school]});
  await waitFor(()=>states.every(s=>s.commands.length===7),'research order');
  for(const [i,s] of states.entries()){
    assert.equal(s.results.at(-1),'');
    assert.equal(schools[i].queue[0].type,'research');
    schools[i].queue[0].progress=.99999;
  }
  await waitFor(()=>states.every(s=>s.sim.players[0].tech.forge===1),'research completion');
  await host.send({type:'train',ids:[school],what:'titan'});
  await host.send({type:'cancel',ids:[school]});
  await host.send({type:'train',ids:[school],what:'warden'});
  await waitFor(()=>states.every(s=>s.commands.length===10),'new troops and cancellation');
  for(const [i,s] of states.entries()){
    assert.deepEqual(s.results.slice(7),['','','']);
    assert.equal(schools[i].queue[0].type,'warden');
  }
  const dep=siteNearHome(0,'depot');
  assert.ok(dep);
  await host.send({type:'build',ids:[f.entities.find(e=>e.team===0&&e.type==='worker').id],what:'depot',x:dep.x,y:dep.y});
  await host.send({type:'move',ids:melee,x:47,y:47});
  await host.send({type:'attackMove',ids:melee,x:22,y:12,append:true});
  await waitFor(()=>states.every(s=>s.commands.length===13),'depot and waypoint orders');
  for(const s of states){
    assert.deepEqual(s.results.slice(10),['','','']);
    assert.ok(s.sim.entities.some(e=>e.type==='depot'&&e.team===0));
    assert.equal(s.sim.get(melee[0]).order.waypoints[0].type,'attackMove');
  }
  // A targeted cancellation must cross the relay without turning into a tail cancellation.
  const head=schools[0].queue[0].id;
  await host.send({type:'train',ids:[school],what:'titan'});
  await host.send({type:'cancel',ids:[school],jobId:head});
  await waitFor(()=>states.every(s=>s.commands.length===15),'targeted cancellation');
  for(const [i,s] of states.entries()){
    assert.deepEqual(s.results.slice(13),['','']);
    assert.deepEqual(schools[i].queue.map(q=>q.type),['titan']);
  }
  const flag=siteNearHome(0,'station');
  const engineer=f.entities.find(e=>e.team===0&&e.type==='worker');
  await host.send({type:'build',ids:[engineer.id],what:'station',...flag});
  await waitFor(()=>states.every(s=>s.commands.length===16),'build tactical post');
  for(const state of states){
    assert.equal(state.results[15],'');
    state.sim.stations[0][0].progress=1;
  }
  await host.send({type:'pack',ids:[f.stations[0][0].id]});
  await waitFor(()=>states.every(s=>s.commands.length===17),'pack tactical post');
  for(const state of states){
    assert.equal(state.results[16],'');
    assert(state.sim.stations[0][0].packAt>state.sim.tick);
  }
  await host.send({type:'autocast',ids:melee,what:'aidOff'});
  await waitFor(()=>states.every(s=>s.commands.length===18),'toggle idle assistance');
  for(const s of states){
    assert.equal(s.results[17],'');
    assert.equal(s.sim.get(melee[0]).autoAid,false);
    assert.equal(s.sim.get(melee[0]).order.type,'move');
  }
  await guest.send({type:'surrender'});
  await waitFor(() => states.every(s => s.sim.winner === 0), 'matching victory screen');
  assert.deepEqual(states[0].sim.entities, states[1].sim.entities);
  assert.deepEqual(states[0].sim.players, states[1].sim.players);
  guest.close();
  await waitFor(() => states[0].errors.length, 'disconnect notice');
  assert.match(states[0].errors[0],/离开|断开|中断/);
  assert.deepEqual(states[1].errors,[]);
  await assert.rejects(extra.join(code), /不存在/);
});
