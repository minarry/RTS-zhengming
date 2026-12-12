// node tests/ai.test.js runs quick skirmishes. --matrix adds paired faction
// matchups on one map, --all tests each faction/side combination on every map.
'use strict';
const assert = require('node:assert/strict');
require('../src/data.js');
require('../src/terrain.js');
require('../src/sim.js');
require('../src/ai.js');

const maps = Terrain.scenarios();
const names = DATA.races.map(r => r.name);
const roster = ['worker','melee','ranged','heavy','mage','flyer','vanguard','sage','warden','titan','seeker','avatar'];
const buildings = ['base','house','barracks','temple','roost','tower','relic','forge','shrine','depot'];
assert.equal(new Set(names).size, 4);
assert.equal(new Set(DATA.races.map(r => r.resource)).size, 4);
for (const race of DATA.races) {
  const defs = race.defs;
  const trainees = new Set(Object.values(defs).flatMap(d => d.trains));
  assert.deepEqual([...trainees].sort(), [...roster].sort(), race.name + ' incomplete roster');
  const unlocked = new Set(['base']);
  for (let i=0; i<buildings.length; i++) {
    for (const t of buildings) {
      assert.ok(defs[t].building);
      if (defs[t].requires.every(k => unlocked.has(k))) unlocked.add(t);
    }
  }
  assert.equal(unlocked.size, buildings.length, race.name + ' circular prerequisites');
  for (const [type, def] of Object.entries(defs)) {
    assert.ok(def.hp > 0 && def.name && def.desc);
    assert.ok(def.cost.length === 3 && def.cost.every(n => Number.isInteger(n) && n >= 0));
    assert.ok(def.requires.every(k => defs[k].building));
    if (def.building) continue;
    assert.ok(trainees.has(type), 'No building can train ' + type);
    assert.ok(def.pop > 0 && def.damage > 0 && def.speed > 0);
    assert.ok(def.skill?.cd > 0 && def.advanced?.cd > 0);
  }
  assert.ok(defs.flyer.air && defs.ranged.antiAir && !defs.melee.antiAir);
}

// Run each economy on a real map without enemy pressure. Keep the attack
// columns at home so each production chain can be exercised independently.
function exerciseTechTree(race) {
  const sim = new Sim({map:maps[race % 3], races:[race,(race+1)%4], fog:true});
  const bot = new Bot(sim, 0, 2);
  bot.nextWave = Infinity;
  const trained = new Set(), built = new Set();
  const command = sim.command.bind(sim);
  sim.command = (team, cmd) => {
    const err = command(team, cmd);
    if (cmd.type === 'train' || cmd.type === 'build') {
      assert.equal(err, '', names[race] + ' ' + cmd.type + ' ' + cmd.what + ' ' + err);
      (cmd.type === 'train' ? trained : built).add(cmd.what);
    }
    return err;
  };
  const main = bot.doctrine;
  const core = roster.slice(0,8).concat(main==='forge'?['warden','titan']:['seeker','avatar']);
  for (let i=0; i<20*(360+DATA.upgrades.reduce((n,d)=>n+d.time,0)+bot.defs[core.at(-1)].time); i++) {
    bot.step();
    sim.step();
    if (i % 20 || sim.players[0].tech[main]!==2 || !core.every(t => trained.has(t))) continue;
    const completed = new Set(sim.entities.filter(o => o.team === 0 && o.progress >= 1).map(o => o.type));
    if ([...core,...buildings.slice(0,7),main].every(t => completed.has(t))) {
      assert.equal(sim.players[0].tier,3);
      return [...built].filter(t => ['roost','temple','relic','forge','shrine'].includes(t)).join('/');
    }
  }
  assert.fail(names[race] + ' incomplete technology tree. Built ' +
    [...built].join(',') + ', trained ' + [...trained].join(','));
}

function defendAgainstAir(race) {
  const sim = new Sim({map:maps[0], races:[race, (race+1)%4], fog:true});
  const bot = new Bot(sim, 0, 2);
  const intruder = sim._spawn(1, 'flyer', {x:bot.home.x+3, y:bot.home.y-1});
  const command = sim.command.bind(sim), sent = new Set();
  sim.command = (team, cmd) => {
    if (cmd.type === 'attack' || cmd.type === 'attackMove') {
      for (const id of cmd.ids) sent.add(sim.get(id).type);
    }
    return command(team,cmd);
  };
  bot.step();
  assert.ok(bot.airThreat && bot.alarm === intruder);
  assert.ok(sent.has('ranged') && !sent.has('melee'), 'Do not order ground-only soldiers after a flyer');
  assert.ok(sim.entities.some(e => e.team === 0 && e.type === 'tower'), 'Build a tower in response to the raid');
}

function play(map, races, difficulty, timeout, debug=false) {
  const sim = new Sim({map:maps[map], races, fog:true});
  const bots = difficulty.map((d,team) => d >= 0 ? new Bot(sim, team, d) : null);
  const command = sim.command.bind(sim);
  const actions = [{},{}], failed = {}, heroes = new Set(), units = new Set();
  sim.command = (team,c) => {
    const err = command(team,c);
    if (err) failed[err] = (failed[err] || 0) + 1;
    else {
      const key = c.what || c.type;
      actions[team][key] = (actions[team][key] || 0) + 1;
    }
    return err;
  };
  for (let tick=0; tick<timeout * 20 && sim.winner == null; tick++) {
    for (const bot of bots) bot?.step();
    sim.step();
    if (tick % 20 === 0) {
      for (const e of sim.entities) {
        assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y), 'Invalid coordinates');
        if (e.hero) heroes.add(e.id);
        if (e.team >= 0) units.add(e.type);
      }
      for (const p of sim.players) assert.ok(p.res.every(n => n >= 0), 'Invalid resource balance');
    }
    if (debug && tick % 600 === 0) {
      console.log('t=' + (tick / 20), sim.players.map(p =>
        [p.res.join('/'), p.pop + '/' + p.cap, 'kills=' + p.kills]),
        sim.entities.filter(o=>o.type==='base').map(o=>o.hp),
        bots.map(b => b?.wave));
    }
  }
  if (debug) console.log({actions,failed});
  const result = {
    map:maps[map].name, sides:races.map((r,i)=>names[r]+difficulty[i]).join(' · '),
    winner:sim.winner == null ? '—' : names[races[sim.winner]],
    seconds:Math.round(sim.time), kills:sim.players.map(p=>p.kills).join(' / '), heroes:heroes.size
  };
  return {result, actions, units, winner:sim.winner};
}

if (require.main === module) {
  const orders = DATA.races.map((_,race) => exerciseTechTree(race));
  assert.equal(new Set(orders).size, 4, 'Each faction needs a distinct tech path');
  console.log('Opening paths:', orders);
  for (let i=0; i<DATA.races.length; i++) defendAgainstAir(i);
  // Custom scenario where the last deposit has just run out. Keep one combat
  // unit, and keep checking through the grace period before a concession.
  const depleted = new Sim({map:{...maps[0], nodes:[]}, races:[0,3]});
  const last = new Bot(depleted,1,1);
  const friendly = depleted.entities.filter(e => e.team === 1);
  const courier = friendly.find(e => e.type === 'worker');
  const hall = friendly.find(e => e.type === 'base');
  for (const e of friendly) if (e.type === 'melee') depleted._remove(e);
  depleted._cleanup();
  depleted.players[1].res[0] = 0;
  last.step();
  assert.ok(last.exhausted());
  courier.kind = 0;
  courier.carry = 14;
  assert.ok(!last.exhausted(), 'A delivery of gold is still in flight');
  courier.carry = 0;
  hall.queue.push({type:'worker',progress:0});
  assert.ok(!last.exhausted(), 'Queued reinforcements must delay resignation');
  hall.queue.pop();
  for (let i=0; i<23*20; i++) {last.step(); depleted.step();}
  assert.equal(depleted.winner, null);
  for (let i=0; i<3*20; i++) {last.step(); depleted.step();}
  assert.equal(depleted.winner, 0);

  const verbose = process.argv.includes('--debug');
  const results = [];
  let wins = 0, nHeroes = 0, advanced = 0;
  const allTypes = new Set();
  // Include a symmetric hard game with time to reach tier three. The
  // mismatched games can end before either side fields a late caster.
  for (const [map, races, levels] of [[0,[0,1],[1,1]], [1,[2,3],[2,0]], [2,[3,0],[1,2]], [0,[2,0],[2,2]]]) {
    const {result, actions, units, winner} = play(map, races, levels, 1200, verbose);
    results.push(result);
    for (const t of units) allTypes.add(t);
    for (const a of actions) {
      assert.ok(a.worker > 0 && a.gather > 0, 'No worker economy');
      assert.ok(a.melee || a.ranged, 'No army production');
      assert.ok(a.skill > 0, 'No combat abilities');
      advanced += a.advanced || 0;
    }
    nHeroes += result.heroes;
    if (winner != null) wins++;
  }
  console.table(results);
  assert.equal(wins, results.length, 'A skirmish exceeded the 20-minute simulation limit');
  assert.ok(nHeroes && advanced, 'No hero progression');
  for (const t of [...roster.slice(0,8),'relic']) assert.ok(allTypes.has(t), 'Missing in skirmish: ' + t);
  const allMaps = process.argv.includes('--all');
  if (allMaps || process.argv.includes('--matrix')) {
    const scores = [0,0,0,0], matrix = [];
    for (let a=0; a<4; a++) for (let b=0; b<4; b++) {
      if (a === b) continue;
      for (const i of allMaps ? maps.keys() : [(a+b) % 3]) {
        const {result, winner} = play(i, [a,b], [1,1], i>=3?1500:1200, verbose);
        matrix.push(result);
        if (winner != null) scores[winner === 0 ? a : b]++;
      }
    }
    console.table(matrix);
    const seconds = matrix.map(r => r.seconds).sort((a,b)=>a-b);
    console.log('Faction wins:', scores, 'Median seconds:',
      (seconds[matrix.length/2-1]+seconds[matrix.length/2])/2);
    assert.equal(scores.reduce((a,b)=>a+b), matrix.length, 'A matchup exceeded its map time limit');
  }
}
module.exports = {play};
