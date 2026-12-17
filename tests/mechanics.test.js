// Isolate each asymmetric mechanic in a flat arena. Real faction definitions
// and simulation code are used throughout; no rules or abilities are mocked.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/data.js');
require('../src/terrain.js');
require('../src/sim.js');

function arena(race, foe = 1) {
  const map = Terrain.maps()[0];
  map.tiles.fill(0);
  map.nodes.length = 0;
  const s = new Sim({map, races:[race, foe], fog:false});
  for (const e of s.entities) if (e.type !== 'base') s._remove(e);
  s._cleanup();
  return s;
}
function spawn(s, type, x = 20, y = 20, team = 0, done = true) {
  return s._spawn(team, type, {x, y}, done);
}
function target(s, x = 22, y = 20, type = 'heavy') {
  const t = spawn(s, type, x, y, 1);
  t.hp = t.maxHp = 1000;
  return t;
}
function strike(s, e, t) {
  const before = t.hp;
  s._strike(e, t, DATA.races[e.race].defs[e.type]);
  return before - t.hp;
}
function close(a, b) {
  assert.ok(Math.abs(a - b) < 1e-7, a + ' differs from ' + b);
}
function advance(s, seconds) {
  for (let i = 0; i < seconds * 20; i++) s.step();
}

test('a repaired foundation with full HP can be staffed and completed',()=>{
  const s=arena(0),worker=spawn(s,'worker'),house=spawn(s,'house',21,20,0,false);
  house.progress=.91;house.hp=house.maxHp-8;
  assert.equal(s.command(0,{type:'skill',ids:[worker.id]}),'');
  assert.equal(house.hp,house.maxHp);
  assert.equal(s.command(0,{type:'gather',target:house.id,ids:[worker.id]}),'');
  advance(s,2);
  assert.equal(house.progress,1);
});

test('distinct production trees unlock every troop, including relic elites', () => {
  const factories = [
    {barracks:'vanguard', roost:'heavy', relic:'sage'},
    {temple:'heavy', roost:'vanguard', relic:'sage'},
    {temple:'vanguard', relic:'heavy sage'},
    {barracks:'vanguard', relic:'heavy sage'}
  ];
  for (let race = 0; race < 4; race++) {
    const s = arena(race);
    s.players[0].res.fill(10000);
    s.players[0].tier=3;
    const defs = DATA.races[race].defs;
    const troops = Object.keys(defs).filter(k => !defs[k].building);
    const unlocked = new Set();
    assert.equal(troops.length, 12);
    assert.equal(Object.keys(defs).length, 23);
    assert.equal(defs.station.building,true);
    for (const [type, list] of Object.entries(factories[race])) {
      for (const troop of list.split(' ')) assert.ok(defs[type].trains.includes(troop));
    }
    const buildings = [s.get(s.players[0].base)];
    for (const [i, key] of ['house','barracks','temple','roost','relic','forge','shrine'].entries())
      buildings.push(spawn(s, key, 5 + i * 5, 20));
    for (const b of buildings.slice(-2)) assert.equal(s.command(0, {type:'research',ids:[b.id]}), '');
    advance(s, 15);
    for (const b of buildings) for (const what of defs[b.type].trains) {
      const ids = [b.id];
      assert.equal(s.command(0, {type:'train', ids, what}), '');
      assert.equal(s.command(0, {type:'cancel', ids}), '');
      unlocked.add(what);
    }
    assert.deepEqual(unlocked, new Set(troops));
  }
});

test('each frontier expansion has space for a reachable 3×3 depot without walling off its mine',()=>{
  for (const map of Terrain.maps().filter(m=>m.w>46)) {
    const s=new Sim({map,fog:false});
    const miners=s.players.map((_,i)=>s.entities.find(e=>e.team===i&&e.type==='worker'));
    const expansion=s.entities.filter(e=>e.type==='node' &&
      map.spawns.every(p=>Math.hypot(p.x-e.x,p.y-e.y)>10));
    assert.ok(expansion.length>=12,map.name);
    for (const n of expansion) {
      const access=(w,site)=>s._canApproach(w,site,2.42)&&s.reachableNode(w,n);
      let sites=0;
      for(let y=n.y-5;y<=n.y+5 && sites<2;y++)for(let x=n.x-5;x<=n.x+5 && sites<2;x++){
        if(Math.hypot(x-n.x,y-n.y)>5 || !s.canBuild(0,'depot',x,y))continue;
        s._footprint('depot',x,y,1);
        if(miners.every(w=>access(w,{x,y})))sites++;
        s._footprint('depot',x,y,0);
      }
      assert.ok(sites>=2,map.name+' deposit '+n.x+','+n.y);
    }
  }
});

test('all normal attacks carry correct effect metadata, including air heights and attack timers', () => {
  const attacks = new Set();
  for (let race = 0; race < 4; race++) {
    const s = arena(race);
    for (const [type,d] of Object.entries(DATA.races[race].defs)) {
      if (!d.damage) continue;
      const a = spawn(s, type);
      const t = target(s, 23, 20, d.antiAir ? 'flyer' : 'heavy');
      attacks.add(d.attack);
      s.effects.length = 0;
      assert.ok(strike(s, a, t) > 0);
      assert.equal(a.lastStrike, s.time);
      assert.equal(a.attackPeriod, a.attackCd);
      const fx = s.effects.filter(f => f.type === 'strike' && !f.secondary);
      assert.equal(fx.length, 1);
      assert.equal(fx[0].attack, d.attack);
      assert.equal(fx[0].air, !!a.air);
      assert.equal(fx[0].targetAir, !!t.air);
      assert.equal(fx[0].race, race);
      assert.ok(!s.effects.some(f => f.type === 'shot'));
      s._remove(a);
      s._remove(t);
      s._cleanup();
    }
  }
  assert.ok(!attacks.has(undefined));
  assert.equal(attacks.size, 48);
});

test('splash, arcs and ricochets respect radius, target limits and air exclusion', () => {
  for (const [race, type, count, multiplier] of [
    [0,'heavy',4,.32], [0,'sage',4,.4], [0,'flyer',2,.35],
    [1,'heavy',4,.45], [1,'sage',4,.3], [1,'ranged',2,.28],
    [2,'flyer',4,.35], [2,'ranged',1,.45], [2,'mage',2,.35], [2,'sage',3,.25],
    [0,'titan',4,.4], [0,'avatar',4,.55], [1,'avatar',2,.3], [2,'avatar',3,.42], [3,'heavy',4,.28]
  ]) {
    const s = arena(race), a = spawn(s, type), t = target(s);
    const near = [0.4, 0.6, 0.8, 1].map(step => target(s, t.x, t.y + step));
    const far = target(s, t.x + 4);
    const ally = spawn(s, 'worker', t.x - .5);
    strike(s, a, t);
    assert.equal(near.filter(n => n.hp < n.maxHp).length, count);
    assert.equal(1000 - near[0].hp, Math.round(a.damage * multiplier * Affinity.scale(Affinity.unit(a),near[0])));
    assert.equal(far.hp, 1000);
    assert.equal(ally.hp, ally.maxHp);
    if (count < 4) assert.equal(s.effects.filter(f => f.secondary).length, count);
    if (!DATA.races[race].defs[type].antiAir) {
      const bird = target(s, t.x + .2, t.y, 'flyer');
      strike(s, a, t);
      assert.equal(bird.hp, bird.maxHp);
    }
  }
});

test('conditional melee charges, finishing hits, guard penetration and structure bonuses', () => {
  for (const [race, type, multiplier] of [[0,'vanguard',1.5], [1,'melee',1.65]]) {
    const s = arena(race), a = spawn(s, type), t = target(s);
    // Both charges deal physical damage against heavy armor.
    assert.equal(strike(s,a,t), Math.round(a.damage * multiplier));
    s.time = 2.4;
    assert.equal(strike(s,a,t), a.damage);
    s.time = 5;
    // A horse has to leave the last strike position. Beast pounce
    // still uses the original 2.5 second recovery.
    const repeat=type==='vanguard'?a.damage:Math.round(a.damage * multiplier);
    assert.equal(strike(s,a,t), repeat);
    a.lastStrike=1.6;
    s.time=4.1;
    assert.equal(strike(s,a,t), repeat);
    s.time=6.55;
    assert.equal(strike(s,a,t), a.damage);
  }
  for (const [race, type, multiplier] of [[0,'heavy',1.8], [1,'sage',1.6], [3,'heavy',1.6]]) {
    const s = arena(race), a = spawn(s, type), b = target(s, 24, 20, 'house');
    assert.equal(strike(s,a,b), Math.round(a.damage * multiplier));
  }
  for (const [type, multiplier] of [['vanguard',1.3], ['sage',1.6]]) {
    const s = arena(3), a = spawn(s, type), t = target(s);
    const scale=type==='sage' ? .85 : 1; // Judge now hits heavy armor with metal.
    assert.equal(strike(s,a,t), Math.round(a.damage*scale));
    t.hp = 220;
    assert.equal(strike(s,a,t), Math.round(a.damage * multiplier * scale));
  }
  const s = arena(2), a = spawn(s, 'melee'), t = target(s);
  t.guardTime = 4;
  t.guard = .8;
  assert.equal(strike(s,a,t), Math.round(a.damage * .85 * (1 - .8 * .75)));
});

test('human wall and spirit shell reduce incoming damage; balm and drain restore health', () => {
  const s = arena(0,2), line = spawn(s,'melee'), shell = target(s);
  assert.equal(s._damage(line, shell, 40), 30);
  assert.equal(s._damage(shell, line, 40), 40);
  spawn(s,'melee',21);
  spawn(s,'melee',19);
  assert.equal(s._damage(shell, line, 40), 32);
  const before = line.hp;
  strike(s, spawn(s, 'mage'), shell);
  assert.equal(line.hp, before + 6);
  for (const type of ['ranged','heavy','flyer']) {
    const g = arena(3), a = spawn(g,type), foe = target(g);
    a.hp -= 45;
    const old = a.hp;
    const hit = strike(g, a, foe);
    assert.equal(a.hp, old + Math.round(hit * .22));
  }
});

test('burn and venom tick three times, refresh without stacking, credit kills even after the source falls', () => {
  for (const type of ['mage','flyer','vanguard']) {
    const s = arena(1), a = spawn(s, type), t = target(s);
    const power = type === 'vanguard' ? 5 : 3;
    strike(s,a,t);
    strike(s,a,t);
    const initial = t.hp;
    s._remove(a);
    t.order = {type:'hold'};
    advance(s, 3);
    assert.equal(t.burnTime, 0);
    assert.equal(initial - t.hp, Math.round(power*.85) * 3);
  }
  for (const survives of [true, false]) {
    const s = arena(1), a = spawn(s, 'mage'), t = target(s);
    strike(s,a,t);
    t.hp = 1;
    if (!survives) s._remove(a);
    else { a.x = 5; a.y = 8; }
    advance(s, 1);
    assert.equal(s.players[0].kills, 1);
    if (survives) assert.equal(a.level, 2);
  }
});

test('beast movement bonus and slowing debuffs change actual displacement', () => {
  const s = arena(1,3), beast = spawn(s, 'melee');
  const walk = () => {
    const old = beast.x;
    s._walk(beast,{x:30, y:20});
    return beast.x - old;
  };
  const pace = walk();
  beast.hp = Math.floor(beast.maxHp * .4);
  close(walk(), pace * 1.2);
  strike(s, target(s, 21,20,'melee'), beast);
  assert.equal(beast.slowTime, 2);
  close(walk(), pace * 1.2 * .7);
});

test('relic passives are non-stacking and stop immediately when destroyed', () => {
  const h = arena(0), base = h.get(h.players[0].base);
  h.command(0,{type:'train', ids:[base.id], what:'worker'});
  h._produce(base);
  const step = base.queue[0].progress;
  spawn(h,'relic',20,20,0,false);
  h._produce(base);
  close(base.queue[0].progress, step * 2);
  spawn(h,'relic',25);
  spawn(h,'relic',30);
  h._produce(base);
  close(base.queue[0].progress, step * 3.18);

  const b = arena(1), a = spawn(b, 'ranged'), foe = target(b);
  strike(b,a,foe);
  const period = a.attackPeriod;
  const totems = [spawn(b,'relic',17), spawn(b,'relic',20,24)];
  strike(b,a,foe);
  close(a.attackPeriod, period / 1.2);
  for (const ob of totems) b._remove(ob);
  strike(b,a,foe);
  close(a.attackPeriod, period);

  const l = arena(2), monk = spawn(l,'mage');
  monk.hp -= 60;
  const initial = monk.hp;
  monk.lastHurt = 0;
  advance(l, 4);
  assert.equal(monk.hp, initial);
  advance(l, 1);
  assert.equal(monk.hp, initial+2);
  spawn(l,'relic',17);
  spawn(l,'relic',20,24);
  advance(l, 1);
  assert.equal(monk.hp, initial+8);

  const g = arena(3,3), attacker = spawn(g,'melee'), victim = target(g,22,20,'worker');
  const bank = g.players.map(p => p.res[2]);
  spawn(g,'relic',30,20,1);
  attacker.hp -= 50;
  const hp = attacker.hp;
  g._damage(attacker,victim,9999);
  assert.equal(attacker.hp, hp + 12);
  assert.equal(g.players[0].res[2], bank[0] + 8);
  assert.equal(g.players[1].res[2], bank[1] + 6);
});

test('human worker builds and repairs with the promised 25% rate advantage', () => {
  const h = arena(0), worker = spawn(h,'worker',20,20), house = spawn(h,'house',21,20,0,false);
  assert.equal(h.command(0, {type:'gather',ids:[worker.id],target:house.id}), '');
  advance(h, DATA.races[0].defs.house.time / 1.25);
  assert.equal(house.progress, 1);
  house.hp -= 60;
  advance(h, 2);
  assert.equal(house.hp, house.maxHp - 15);
});

test('new active skills conserve cooldown on failure, choose legal targets and report effect type', () => {
  for (const [race,type,kind] of [[0,'worker','mend'], [0,'vanguard','snare'],
    [0,'heavy','shatter'], [2,'mage','chain'], [2,'heavy','aegis'], [3,'sage','execute']]) {
    const s = arena(race), a = spawn(s,type), d = DATA.races[race].defs[type].skill;
    const cast = () => s.command(0,{type:'skill',ids:[a.id]});
    assert.equal(d.kind, kind);
    if (kind !== 'aegis') {
      assert.notEqual(cast(), '');
      assert.equal(a.cd, 0);
    }
    const b = spawn(s, 'house', 19,20);
    b.hp -= 120;
    const friend = spawn(s, 'worker',20,21);
    const first = target(s,21,20);
    const second = target(s,21.5,20,'flyer');
    const third = target(s,22,20,'house');
    const fourth = target(s,22.5,20);
    second.hp = 300;
    assert.equal(cast(), '');
    assert.equal(a.cd, d.cd);
    assert.notEqual(cast(), '');
    assert.ok(s.effects.some(f => f.type === 'skill' && f.kind === kind));
    if (kind === 'mend') assert.equal(b.hp, b.maxHp - 120 + d.power);
    if (kind === 'aegis') {
      assert.equal(a.guard, d.power);
      assert.equal(friend.guardTime, d.duration);
      assert.equal(b.guardTime, 0);
    }
    if (kind === 'execute') {
      assert.equal(second.hp, 300 - Math.round(2*d.power*.8));
      assert.equal(first.hp, 1000);
      assert.ok(s.effects.some(f => f.kind === kind && f.targetAir));
    }
    if (kind === 'snare') {
      assert.equal(second.slowTime, d.duration);
      assert.equal(first.hp, 1000 - Math.round(10+14*.85));
      assert.equal(third.hp, 1000);
    }
    if (kind === 'shatter') {
      assert.equal(third.hp, 1000 - d.power);
      assert.equal(first.hp, 1000);
      s._remove(third);
      a.cd = 0;
      assert.equal(cast(), '');
      assert.equal(first.hp, 1000 - Math.round(d.power * .5));
    }
    if (kind === 'chain') {
      assert.equal(first.hp, 1000 - Math.round(d.power*.85));
      assert.equal(second.hp, 300 - Math.round(d.power / 2));
      assert.equal(third.hp, 1000 - Math.round(d.power*.85 / 4));
      assert.equal(fourth.hp, 1000);
      assert.equal(s.effects.filter(f => f.secondary).length, 2);
    }
  }
});

test('all 48 troop types can promote and use their own two abilities with distinct cooldowns', () => {
  let checked = 0;
  for (let race = 0; race < 4; race++) {
    for (const [type,d] of Object.entries(DATA.races[race].defs)) {
      if (d.building) continue;
      const s = arena(race), a = spawn(s, type);
      const order = key => s.command(0, {type:key, ids:[a.id]});
      const ally = spawn(s, 'house', 19);
      // A weaker group shield needs another recipient after the personal guard.
      if (d.advanced.kind === 'aegis') spawn(s, 'worker', 20, 21);
      target(s, 21);
      target(s, 22, 20, 'tower');
      assert.notEqual(order('advanced'), '');
      {s._xp(a,280);assert.equal(s.command(0,{type:"promote",ids:[a.id]}),"");}
      assert.ok(a.hero);
      for (const key of ['skill','advanced']) {
        ally.hp = Math.floor(ally.maxHp / 2);
        a.hp = Math.floor(a.maxHp / 2);
        assert.equal(order(key), '', d.name + ' ' + d[key].name);
        assert.equal(a[key === 'skill' ? 'cd' : 'advancedCd'], d[key].cd);
        assert.notEqual(order(key), '');
        assert.ok(s.effects.some(f => f.type === key && f.kind === d[key].kind));
      }
      checked++;
    }
  }
  assert.equal(checked, 48);
});

test('weaker fire cannot dilute or prolong venom, and resumes after venom expires', () => {
  const s = arena(1), snake = spawn(s,'vanguard'), fox = spawn(s,'mage',6), t = target(s);
  s._ignite(snake,t,5);
  s._remove(snake);
  advance(s,1);
  s._ignite(fox,t,3);
  s._remove(fox);
  advance(s,2);
  assert.equal(t.hp,988);
  assert.equal(t.burnPower,3);
  advance(s,1);
  assert.equal(t.hp,985);
  assert.equal(t.burnTime,0);
});

test('a stronger late burn keeps the pulse clock and earns the kill', () => {
  const s = arena(1), snake = spawn(s,'vanguard',6), fox = spawn(s,'mage',8), t = target(s);
  t.hp=4;
  s._ignite(fox,t,3);
  advance(s,.5);
  s._ignite(snake,t,5);
  s._ignite(fox,t,3);
  advance(s,.5);
  assert.equal(t.hp,0);
  assert.equal(snake.level,2);
  assert.equal(fox.xp,0);
});

test('a group cast spends cooldown only for buffs that help someone', () => {
  for (const [race,type,timer] of [[1,'mage','furyTime'],[2,'heavy','guardTime']]) {
    const s=arena(race), a=spawn(s,type), b=spawn(s,type,21), c=spawn(s,'worker',22);
    assert.equal(s.command(0,{type:'skill',ids:[a.id,b.id]}),'');
    assert.ok(a.cd>0 && b.cd===0);
    assert.ok(c[timer]>0);
    c[timer]=0;
    assert.equal(s.command(0,{type:'skill',ids:[b.id]}),'');
    assert.ok(b.cd>0 && c[timer]>0);
  }
  const s=arena(0), a=spawn(s,'melee');
  {s._xp(a,280);assert.equal(s.command(0,{type:"promote",ids:[a.id]}),"");}
  assert.equal(s._cast(a,'skill'),'');
  assert.match(s._cast(a,'advanced'),/增益/);
  assert.equal(a.advancedCd,0);
  assert.equal(a.guard,.5);
  s._fury(a,.38,6);
  s._fury(a,.38,5);
  assert.equal(a.furyTime,6);
});

test('explicit focus moves the impact point for shots, blasts and chains', () => {
  for (const [race,type] of [[0,'ranged'],[0,'sage'],[2,'mage']]) {
    const s=arena(race), a=spawn(s,type), near=target(s,21), far=target(s,25), side=target(s,25,21);
    const d=DATA.races[race].defs[type].skill;
    assert.equal(s.command(0,{type:'attack',ids:[a.id],target:far.id}),'');
    assert.equal(s.command(0,{type:'skill',ids:[a.id]}),'');
    assert.equal(near.hp,1000);
    const resisted=type==='ranged'?26*.85:type==='sage'?12+24*.85:26*.85;
    assert.equal(far.hp,1000-Math.round(resisted));
    assert.equal(side.hp,1000-(d.kind==='shot'?0:d.kind==='blast'?Math.round(resisted):Math.round(resisted/2)));
    assert.equal(a.order.target,far.id);
  }
});

test('invalid focus falls back to visible enemies, never to a hidden unit', () => {
  for (const reason of ['dead','hidden','distant','auto']) {
    const s=arena(0), a=spawn(s,'ranged'), near=target(s,21), far=target(s,25);
    if (reason==='auto') a.focus=far.id;
    else assert.equal(s.command(0,{type:'attack',ids:[a.id],target:far.id}),'');
    if (reason==='dead') s._remove(far);
    if (reason==='distant') far.x=30;
    if (reason==='hidden') {
      s.fog=true;
      s.sight[0].fill(0);
      s.sight[0][s._index(near.x,near.y)]=1;
    }
    assert.equal(s._cast(a,'skill'),'');
    assert.equal(near.hp,1000-Math.round(26*.85));
    assert.equal(far.hp,reason==='dead'?0:1000);
    a.cd=0;
    if(reason!=='auto'){
      s._remove(near);
      assert.notEqual(s._cast(a,'skill'),'');
      assert.equal(a.cd,0);
    }
  }
});

test('autocast keeps structure priority, manual siege and execution respect direct attack orders', () => {
  const s=arena(0), a=spawn(s,'heavy'), v=spawn(s,'vanguard');
  const wall=target(s,21,20,'tower'), base=target(s,25,20,'house'), u=target(s,22), low=target(s,22,21);
  const focus=(actor,t)=>assert.equal(s.command(0,{type:'attack',ids:[actor.id],target:t.id}),'');
  focus(a,base);
  s._cast(a,'skill');
  assert.equal(base.hp,898);
  a.cd=0;
  focus(a,u);
  assert.equal(s._cast(a,'skill',true),'');
  assert.equal(wall.hp,898);
  assert.equal(u.hp,1000);
  a.cd=0;
  assert.equal(s._cast(a,'skill'),'');
  assert.equal(wall.hp,898);
  assert.ok(u.hp<1000);
  const afterSiege=u.hp;
  {s._xp(v,280);assert.equal(s.command(0,{type:"promote",ids:[v.id]}),"");}
  low.hp=200;
  focus(v,u);
  s._cast(v,'advanced');
  assert.equal(low.hp,200);
  assert.equal(u.hp,afterSiege-(42+16));
  v.advancedCd=0;
  s.command(0,{type:'hold',ids:[v.id]});
  s._cast(v,'advanced');
  assert.equal(low.hp,200-Math.round(2*(42+16)));
  assert.equal(u.hp,afterSiege-(42+16));
});
