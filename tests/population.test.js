'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['data','terrain','sim']) require('../src/'+f);

function match(popLimit, race = 0) {
  const map = Terrain.maps()[0];
  map.tiles.fill(0);
  map.nodes = [];
  const s = new Sim({map, races:[race,1], fog:false, popLimit});
  const p = s.players[0];
  p.res.fill(9999);
  const house = (i, done = true) => s._spawn(0, 'house', {x:15+i%6*4, y:12+Math.floor(i/6)*5}, done);
  const order = type => s.command(0, {type, ids:[p.base], what:'worker'});
  return {s, p, house, order};
}

test('all four factions have 20 initial supply and can reserve the 100th slot independently', () => {
  for (let r = 0; r < DATA.races.length; r++) {
    const {s, p, house, order} = match(undefined, r);
    assert.equal(s.popLimit, 100);
    assert.equal(p.cap, 20);
    const homes = Array.from({length:10}, (_, i) => house(i));
    assert.equal(p.cap, 100);
    assert.equal(s.players[1].cap, 20);
    for (let i = p.pop; i < 99; i++) s._spawn(0, 'worker', {x:10+i%10, y:20+Math.floor(i/10)});
    assert.equal(order('train'), '');
    assert.equal(p.pop, 100);
    const paid = p.res.slice();
    assert.match(order('train'), /上限.*100/);
    assert.deepEqual(p.res, paid);
    assert.equal(order('cancel'), '');
    assert.equal(p.pop, 99);
    s._remove(homes.pop());
    assert.equal(p.cap, 92);
    assert.equal(p.pop, 99);
    assert.match(order('train'), /请建造/);
    house(9);
    assert.equal(order('train'), '');
    assert.equal(p.pop, 100);
  }
});

test('a partial last house contributes only on completion, excess supply survives recomputation', () => {
  const {s, p, house} = match(73);
  for (let i = 0; i < 6; i++) house(i);
  const h = house(6, false);
  assert.equal(p.cap, 68);
  const worker = s.entities.find(e => e.team === 0 && e.type === 'worker');
  worker.x = h.x + 1;
  worker.y = h.y;
  worker.order = {type:'build', target:h.id};
  for (let i = 0; i < 600 && h.progress < 1; i++) s._construct(worker);
  assert.equal(h.progress, 1);
  assert.equal(p.cap, 73);
  const spare = house(7);
  s._remove(h);
  assert.equal(p.cap, 73);
  s._remove(spare);
  assert.equal(p.cap, 68);
});

test('custom matches can keep the opening supply or the previous limit', () => {
  for (const n of [20, 60]) {
    const {p, house} = match(n);
    for (let i = 0; i < 10; i++) house(i);
    assert.equal(p.cap, n);
  }
});
