// Run with: node tests/sim.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/data.js');
require('../src/terrain.js');
require('../src/sim.js');

// Coordinate-specific cases also cover the original campaign terrain.
const maps = Terrain.scenarios(), allMaps = maps.concat(Terrain.maps());
const get = (sim, type, team = 0) => sim.entities.find(e => e.type === type && e.team === team);
const owned = (sim, team = 0) => sim.entities.filter(e => e.team === team);
const advance = (sim, seconds) => {
  for (let i = 0; i < seconds * 20; i++) sim.step();
};
function issue(sim, type, selection, rest = {}) {
  const ids = [selection].flat().map(e => e.id);
  return sim.command(0, { type, ids, ...rest });
}

function emptyPlain() {
  const map=structuredClone(maps[0]);
  map.tiles.fill(0);
  map.spawns=[{x:35,y:10},{x:10,y:35}];
  map.nodes=[{x:35,y:4,amount:200,kind:0}];
  const sim=new Sim({map,fog:false});
  for(const e of sim.entities)if(e.team>=0 && e.type!=='base')sim._remove(e);
  sim._cleanup();
  return sim;
}

test('an edge-of-cell worker delivers cargo and resumes mining even when A* needs no tile change',()=>{
  const s=emptyPlain(),node=get(s,'node',-1);
  const w=s._spawn(0,'worker',{x:34.94,y:7.507});
  w.carry=14;w.kind=0;
  assert.equal(issue(s,'gather',w,{target:node.id}),'');
  advance(s,.15);
  assert.equal(s.players[0].gathered[0],14);
  assert.equal(w.carry,0);
  assert.equal(w.order.type,'gather');
  // Same rounding gap when standing next to a blocked resource tile.
  w.x=35;w.y=5.48;
  assert.equal(issue(s,'gather',w,{target:node.id}),'');
  advance(s,3.55);
  assert.equal(node.amount,200);
  assert.equal(w.carry,0);
  advance(s,.25); // includes the last small movement into reach
  assert.equal(node.amount,186);
  assert.equal(w.carry,14);
});

test('building placement and melee close the last fractional step rather than rejecting a reachable site',()=>{
  const s=emptyPlain(),w=s._spawn(0,'worker',{x:12,y:12.515});
  assert.equal(issue(s,'build',w,{what:'house',x:12,y:14}),'');
  const troop=s._spawn(0,'melee',{x:17.55,y:18.55});
  const barracks=s._spawn(1,'barracks',{x:20,y:20},true);
  assert.equal(issue(s,'attack',troop,{target:barracks.id}),'');
  advance(s,.5);
  assert.ok(get(s,'house').progress>0);
  assert.ok(barracks.hp<barracks.maxHp);
});

test('symmetric economies start working, custom nodes deplete, world input stays immutable', () => {
  for (const map of allMaps) {
    const source = structuredClone(map);
    // Frontier maps list expansion sites before the original starting mines.
    const home = source.spawns[0];
    const distance = n => (n.x-home.x)**2 + (n.y-home.y)**2;
    const mine = source.nodes.filter(n => n.kind === 0).reduce((a,b) => distance(a)<distance(b) ? a : b);
    mine.amount = 5;
    const initial = JSON.stringify(source);
    const sim = new Sim({map:source, races:[0, 2]});
    assert.equal(owned(sim).filter(e => e.type === 'worker').length, 5);
    const firstId = sim.entities.find(e=>e.type==='node' && e.x===mine.x && e.y===mine.y).id;
    assert.ok(owned(sim).some(e=>e.type==='worker' && e.order.target===firstId));
    advance(sim, 22);
    assert.equal(sim.get(firstId), undefined);
    assert.equal(JSON.stringify(source), initial);
    for (const player of sim.players) {
      assert.ok(player.gathered.every(amount => amount > 0));
      assert.ok(player.pop > 0 && player.cap > player.pop);
    }
    assert.equal(sim.players[1].res[2], 40 + sim.players[1].gathered[2] + 22);
  }
});

test('mirrored factions start within one haul of each other after three minutes', () => {
  for (const map of allMaps) for (let race = 0; race < 4; race++) {
    const s = new Sim({map, races:[race, race]});
    advance(s, 180);
    const [a,b] = s.players;
    for (let k = 0; k < 3; k++) {
      assert.ok(Math.abs(a.gathered[k] - b.gathered[k]) <= (k === 2 ? 6 : 14),map.name+' race '+race);
    }
  }
});

test('frontiers mirror every terrain tile, deposit and starting point',()=>{
  const frontiers=maps.filter(m=>m.w>46);
  assert.deepEqual(frontiers.map(m=>m.w),[64,80,96]);
  for(const m of frontiers){
    assert.equal(m.w,m.h);
    assert.deepEqual(m.tiles,m.tiles.slice().reverse(),m.name);
    const opposite=p=>({x:m.w-1-p.x,y:m.h-1-p.y});
    assert.deepEqual(m.spawns[1],opposite(m.spawns[0]));
    const deposits=new Map(m.nodes.map(n=>[n.y*m.w+n.x,n]));
    assert.equal(deposits.size,m.nodes.length);
    for(const [index,n] of deposits){
      assert.deepEqual(deposits.get(m.w*m.h-1-index),{...n,...opposite(n)});
    }
  }
});

test('building a tech chain, staffing an abandoned site, training air, queue refunds and rally', () => {
  const s = new Sim({map:maps[0]});
  const barracks = get(s, 'barracks'), worker = get(s, 'worker'), p = s.players[0];
  const train = (building, what) => issue(s, 'train', building, {what});
  const build = (what, x, y) => issue(s, 'build', worker, {what, x, y});
  const funds = [...p.res], startPop = p.pop;
  assert.notEqual(train(barracks, 'vanguard'), '');
  assert.notEqual(build('roost', 15, 35), '');
  assert.notEqual(build('temple', 10, 35), '');
  assert.deepEqual(p.res, funds);
  assert.equal(train(barracks, 'ranged'), '');
  assert.ok(p.pop > startPop);
  assert.equal(issue(s, 'cancel', barracks), '');
  assert.equal(p.pop, startPop);
  assert.deepEqual(p.res, funds);
  assert.equal(build('temple', 6, 31), '');
  const temple = get(s, 'temple');
  advance(s, 8);
  assert.ok(temple.progress > 0 && temple.progress < 1);
  assert.equal(issue(s, 'stop', worker), '');
  const partial = temple.progress;
  advance(s, 2);
  assert.equal(temple.progress, partial);
  assert.equal(issue(s, 'gather', worker, {target: temple.id}), '');
  advance(s, 25);
  assert.equal(temple.progress, 1);
  assert.equal(train(barracks, 'vanguard'), '');
  advance(s, 18);
  assert.ok(get(s, 'vanguard'));
  assert.equal(build('roost', 15, 35), '');
  advance(s, 32);
  const roost = get(s, 'roost');
  assert.equal(roost.progress, 1);
  assert.equal(issue(s, 'rally', roost, {x:20,y:30}), '');
  assert.equal(train(roost, 'flyer'), '');
  advance(s, DATA.races[0].defs.flyer.time + 5);
  const bird = get(s, 'flyer');
  assert.ok(bird.air && Math.abs(bird.x - 20) < 1 && Math.abs(bird.y - 30) < 1);
  assert.equal(p.pop, owned(s).reduce((n,e) => n + DATA.races[0].defs[e.type].pop, 0));
  const before = p.cap;
  assert.equal(build('house', 8, 32), '');
  const foundation = owned(s).find(e => e.type === 'house' && !e.progress);
  assert.equal(issue(s, 'cancel', foundation), '');
  assert.equal(s.get(foundation.id), undefined);
  assert.ok(s.canBuild(0, 'house', 8, 32));
  assert.equal(p.cap, before);
});

test('basic targeting, veteran stats, hero promotion and advanced abilities for all four races', () => {
  for (let race = 0; race < 4; race++) {
    const s = new Sim({map:maps[0], races:[race, 1], fog:false});
    const u = get(s, 'ranged');
    u.x = 18; // keep the ranged unit beyond the capital's defensive fire
    const initial = {maxHp:u.maxHp, damage:u.damage};
    assert.notEqual(issue(s, 'advanced', u), '');
    assert.notEqual(issue(s, 'skill', u), '');
    assert.equal(u.cd, 0);
    issue(s, 'hold', owned(s));
    for (let i = 0; i < 2; i++) {
      const enemy = s._spawn(1, 'melee', {x:20, y:34});
      enemy.hp = 1;
      enemy.order = {type:'hold'};
      if (!i) assert.equal(issue(s, 'skill', u), '');
      else {
        assert.equal(issue(s, 'attack', u, {target:enemy.id}), '');
        advance(s, 2);
      }
      assert.equal(s.get(enemy.id), undefined);
    }
    assert.ok(!u.hero && u.level === 3 && u.xp === 10);
    assert.notEqual(issue(s,'promote',u),'');
    s._xp(u,130);
    assert.equal(issue(s,'promote',u),'');
    assert.ok(u.hero && u.level===4);
    assert.ok(u.maxHp > initial.maxHp && u.damage > initial.damage);
    const enemy = s._spawn(1, 'melee', {x:u.x + 2, y:u.y});
    u.hp = u.maxHp - 35;
    assert.equal(issue(s, 'advanced', u), '');
    assert.ok(u.advancedCd > 0);
    assert.notEqual(issue(s, 'advanced', u), '');
    const ultimate = DATA.races[race].defs.ranged.advanced;
    assert.ok(enemy.hp < enemy.maxHp);
    assert.ok(s.effects.some(f => f.type === 'advanced' && f.kind === ultimate.kind));
    if (ultimate.kind === 'drain') assert.ok(u.hp > u.maxHp - 35);
    if (race === 3) assert.ok(s.players[0].res[2] >= 40 + 16);
    const air = s._spawn(1, 'flyer', {x:u.x + 2, y:u.y});
    assert.notEqual(issue(s, 'attack', get(s, 'melee'), {target:air.id}), '');
    assert.equal(issue(s, 'attack', u, {target:air.id}), '');
    for (let i = 0; i < 10; i++) s._xp(u, 95);
    assert.equal(u.level, 5);
    assert.equal(u.nextXp, 0);
  }
});

test('ground respects blocked tiles, air crosses them, explored territory persists after sight is lost', () => {
  const map = structuredClone(maps[0]);
  map.tiles.fill(0);
  for (let y = 0; y < map.h; y++) map.tiles[y * map.w + 18] = 1;
  const s = new Sim({map});
  const soldier = get(s, 'melee'), bird = s._spawn(0, 'flyer', {x:12,y:30});
  const site = {x:27, y:31};
  assert.equal(s.visible(0, site.x, site.y), false);
  assert.equal(s.explored(0, site.x, site.y), false);
  issue(s, 'move', soldier, site);
  issue(s, 'move', bird, site);
  advance(s, 9);
  assert.ok(soldier.x < 18 && bird.x > 23);
  assert.ok(s.visible(0, site.x, site.y));
  const funds = [...s.players[0].res];
  assert.notEqual(issue(s, 'build', get(s, 'worker'), {what:'house', x:22, y:32}), '');
  assert.deepEqual(s.players[0].res, funds);
  issue(s, 'move', bird, {x:8,y:28});
  advance(s, 10);
  assert.ok(!s.visible(0, site.x, site.y) && s.explored(0, site.x, site.y));
});

test('walkers follow smoothed routes around narrow corners on every battlefield', () => {
  let seed = 42;
  const pick = list => list[(seed = seed * 16807 % 2147483647) % list.length];
  for (const map of allMaps) {
    let checked = 0;
    const s = new Sim({map});
    const cells = [];
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) if (s.grid.free(x, y)) cells.push({x, y});
    }
    const u = get(s, 'melee');
    for (let run = 0; run < 500; run++) {
      const start = pick(cells), goal = pick(cells);
      const path = s.grid.path(start, goal, .13);
      if (path[0]?.x !== goal.x || path[0]?.y !== goal.y) continue;
      Object.assign(u, start);
      s._order(u);
      // A corner-to-corner crossing of the ocean can take over 1000 ticks.
      // Bound time by the actual route, allowing for diagonal steps.
      const budget = Math.ceil((path.length*Math.SQRT2+2)*20/DATA.races[0].defs.melee.speed);
      // Compare equivalent travel time. Mud spends 0.75 regular ticks
      // per tick while a fast trail spends 1.25, at the unit's current tile.
      let steps = 0;
      while (Math.hypot(u.x - goal.x, u.y - goal.y) > .2 && steps < budget) {
        const zone=Lands.zoneAt(map,u);
        steps+=zone?.kind===1 ? .75 : zone?.kind===0 ? 1.25 : 1;
        assert.ok(s._walk(u, goal));
        assert.ok(s.grid.free(u.x, u.y));
      }
      assert.ok(steps <= budget, 'Failed route ' + JSON.stringify([map.name,start,goal]));
      checked++;
    }
    assert.ok(checked >= 430, map.name+' reachable routes: '+checked);
  }
});

test('malformed and foreign commands are rejected, identical lockstep replays converge', () => {
  const sims = [0,1].map(() => new Sim({map:maps[2], races:[2,3]}));
  for (const s of sims) {
    assert.notEqual(s.command(0, null), '');
    assert.notEqual(issue(s, 'train', get(s, 'base'), {what:'__proto__'}), '');
    assert.notEqual(issue(s, 'stop', get(s, 'worker', 1)), '');
    assert.notEqual(issue(s, 'move', get(s, 'worker'), {x:NaN, y:5}), '');
    const army = owned(s).filter(e => !e.building && e.type !== 'worker');
    assert.equal(issue(s, 'attackMove', army, maps[2].spawns[1]), '');
    advance(s, 40);
    assert.ok(s.players.some(p => p.kills > 0));
  }
  assert.deepEqual(sims[0].players, sims[1].players);
  assert.deepEqual(sims[0].entities, sims[1].entities);
  const s = sims[0];
  s._damage(get(s, 'base', 1), get(s, 'base'), 10000);
  assert.equal(s.winner, 1);
  const end = s.tick;
  s.step();
  assert.equal(s.tick, end);
  assert.equal(sims[1].command(1, {type:'surrender'}), '');
  assert.equal(sims[1].winner, 0);
});
