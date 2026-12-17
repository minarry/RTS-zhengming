/*
 * A fixed-step RTS simulation. All game time comes from step(); no wall clock,
 * rendering state or random choices influence a match. Coordinates are tiles.
 */
(() => {
  'use strict';
  if (!globalThis.Affinity && typeof require==='function') require('./affinity.js');
  const affinity=globalThis.Affinity;
  const clamp = (x, min, max) => Math.max(min, Math.min(x, max));
  const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const near = (a, b, range) => d2(a, b) <= range * range;
  function closest(list, source, predicate, max = Infinity) {
    let best, bestDist = max * max;
    for (const e of list) {
      const score = d2(source, e);
      if (score <= bestDist && predicate(e)) {
        bestDist = score;
        best = e;
      }
    }
    return best;
  }

  // A* over the ground grid, reusing a workspace between searches. A partial
  // route to the nearest reachable tile is useful for blocked rally points.
  class Grid {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.cells = new Uint8Array(w * h);
      this.cost = new Int32Array(w * h);
      this.parent = new Int32Array(w * h);
      this.closed = new Uint8Array(w * h);
      this.epoch = 1;
    }

    free(x, y) {
      return x >= -.49 && y >= -.49 && x < this.w - .51 && y < this.h - .51 &&
        !this.cells[Math.round(y) * this.w + Math.round(x)];
    }

    // Ground units cannot squeeze diagonally between two blocked cells.
    // Four-neighbour flooding therefore captures the same connectivity as
    // the eight-way A* search. Share it between miners until terrain changes.
    regions() {
      if (this.regionEpoch === this.epoch) return this.labels;
      const {w,h,cells} = this;
      const labels = this.labels ??= new Int32Array(w*h);
      const queue = this.floodQueue ??= new Int32Array(w*h);
      const sizes = this.regionSizes ??= [];
      labels.fill(0);
      let id = 0, tail = 0;
      const add = i => {
        if (!cells[i] && !labels[i]) {
          labels[i] = id;
          queue[tail++] = i;
        }
      };
      for (let i=0; i<cells.length; i++) {
        if (cells[i] || labels[i]) continue;
        id++;
        tail = 0;
        add(i);
        for (let j=0; j<tail; j++) {
          const cell = queue[j];
          if (cell >= w) add(cell-w);
          if (cell < w*(h-1)) add(cell+w);
          if (cell % w) add(cell-1);
          if (cell % w < w-1) add(cell+1);
        }
        sizes[id] = tail;
      }
      this.regionEpoch = this.epoch;
      return labels;
    }

    path(start, end, range) {
      const { w, h, cells, cost, closed, parent } = this;
      // Mirror equal-cost choices too, so opening hauls on mirror maps
      // don't get a systematic advantage from the iteration order.
      const sign = start.team === 1 ? -1 : 1;
      const first = Math.round(start.y) * w + Math.round(start.x);
      const q = [];
      function enqueue(i, f) {
        let k = q.length;
        while (k > 0) {
          const j = (k - 1) >> 1;
          if (q[j].f <= f) break;
          q[k] = q[j];
          k = j;
        }
        q[k] = { i, f };
      }
      function dequeue() {
        const { i } = q[0], last = q.pop();
        if (q.length) {
          let k = 0, j = 1;
          while (j < q.length) {
            if (j + 1 < q.length && q[j + 1].f < q[j].f) j++;
            if (q[j].f >= last.f) break;
            q[k] = q[j];
            k = j;
            j = k * 2 + 1;
          }
          q[k] = last;
        }
        return i;
      }
      closed.fill(0);
      cost.fill(1e9);
      cost[first] = 0;
      enqueue(first, 0);
      let best = first, min = Infinity;
      while (q.length) {
        const i = dequeue();
        if (closed[i]) continue;
        closed[i] = 1;
        const x = i % w, y = Math.floor(i / w);
        const score = (x - end.x) ** 2 + (y - end.y) ** 2;
        if (score < min) {
          best = i;
          min = score;
        }
        if (score <= range * range || (x === Math.round(end.x) && y === Math.round(end.y))) break;
        for (let dy = -sign; dy !== 2 * sign; dy += sign) {
          for (let dx = -sign; dx !== 2 * sign; dx += sign) {
            if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue;
            const n = i + dy * w + dx;
            if (closed[n] || cells[n]) continue;
            if (dx && dy && (cells[i + dx] || cells[i + dy * w])) continue;
            const g = cost[i] + (dx && dy ? 14 : 10);
            if (g >= cost[n]) continue;
            const a = Math.abs(x + dx - end.x), b = Math.abs(y + dy - end.y);
            cost[n] = g;
            parent[n] = i;
            enqueue(n, g + 10 * Math.max(a, b) + 4 * Math.min(a, b));
          }
        }
      }
      const route = [];
      // A* works on cell centres, but a walker can be almost half a tile
      // farther from a hall or deposit. Keep the last intra-cell step when
      // the starting cell already meets the goal and the walker does not.
      if (best === first && min <= range * range && !near(start, end, range)) {
        route.push({x:first % w, y:Math.floor(first / w)});
      }
      for (let n = best; n !== first; n = parent[n]) {
        route.push({ x: n % w, y: Math.floor(n / w) });
      }
      return route;
    }
  }

  const HZ = 20, DT = 1 / HZ, XP = [0, 50, 90, 140, 180, 0];
  const HERO_COOLDOWN = 30;
  const RESPONSE = {radius:6, distance:4.5, maxHelpers:2, recent:2, low:.30, fit:.40, recovered:.45};
  // Compare whole simulation steps: 4.1 - 1.6 is slightly below 2.5 in JS.
  const elapsed = (now, since, seconds) => Math.round((now - since) * HZ) >= seconds * HZ;
  const size = type => type === 'house' || type === 'tower' || type === 'station' || type === 'node' ? 0 : 1;
  const point = ({x, y}) => ({x, y});
  const idle = () => ({ type: 'idle' });
  const passable = tile => tile === 0 || tile === 4 || tile === 5;
  const OWN = (obj, key) => typeof key === 'string' && Object.hasOwn(obj, key);
  const timers = ['attackCd', 'cd', 'advancedCd', 'guardTime', 'furyTime', 'slowTime', 'silenceTime', 'hexTime','mindTime','mindLock','breakTime','weakTime','beaconTime','surgeTime','liftTime'];
  const combatState=()=>({mindHits:0,mindTime:0,mindLock:0,elementMarks:null,breakTime:0,weakTime:0,beaconTime:0,surgeTime:0,liftTime:0,rootTime:0});
  timers.push('rootTime');
  const physical=affinity.basic('物理');
  const periodic=Object.fromEntries(affinity.elements.map(el=>[el,affinity.basic(el)]));
  const fighter = e => e.team >= 0 && !e.building && e.type !== 'worker';
  const packmate = (e,t) => t!==e && t.team===e.team && t.hp>0 && fighter(t) && !t.hero && !t.air;
  const health = e => e.hp / e.maxHp;
  const impaired = t => t.rootTime>0 || t.slowTime>0 || t.hexTime>0;
  const clearHex = t => {
    t.hexTime=0;
    const water=t.elementMarks?.水;
    if(water&&!water.hits)water.cleansed=true;
  };
  const freeMove = t => {
    t.rootTime=t.slowTime=0;
    // A cleanse ends the visible earth slow, not its protection from stacks.
    const earth=t.elementMarks?.土;
    if(earth&&!earth.hits)earth.cleansed=true;
    if(t.threadTime)t.threadTime=t.threadDelay=0;
  };
  const hostile = (team,t) => t.team === 1-team || !!t.wild;
  // Stationary guardians do not occupy a grid cell, contribute vision or
  // count toward population. The phoenix can be fought by ground troops too.
  if (!globalThis.Lands && typeof require==='function') require('./lands.js');
  const beasts = [
    {name:'镇山犀',hp:565,damage:32,period:1.35,range:2.5,attack:'quake',xp:75,assist:20},
    {name:'赤羽鸾',hp:720,damage:29,period:1.45,range:4.1,attack:'flame',xp:105,assist:30},
    {name:'玄渊蛟',hp:1300,damage:41,period:1.45,range:4.6,attack:'lightning',xp:145,assist:50}
  ];

  class Sim {
    constructor({ map, races = [0, 1], fog = true, conquest = false, popLimit, humanTeams = [] }) {
      this.humanTeams=new Set(humanTeams);
      this.popLimit = DATA.population.normalize(popLimit);
      this.map = JSON.parse(JSON.stringify(map));
      if(conquest){
        if (!globalThis.Conquest && typeof require === 'function') require('./conquest.js');
        this.map=Conquest.prepareMap(this.map);
      }
      this.fog = fog;
      this.tick = 0;
      this.time = 0;
      this.winner = null;
      this.entities = [];
      this.byId = new Map();
      this.serial = 0;
      this.jobSerial = 0;
      this.events = [];
      this.effects = [];
      this.tactics = [];
      this.feasts = [];
      this.pendingSeals = [];
      this.coils = [];
      this.bolts = [];
      this.lavaCuts = [];
      this.wingcuts = [];
      this.zeniths = [];
      this.guides = [];
      this.floods = [];
      this.watchfires = [];
      this.rivets = [];
      this.forgets = [];
      this.lureTargets = [null,null];
      this.plumes = [];
      this.convoys = [];
      this.skyways = [];
      this.blades = [];
      this.edicts = [];
      this.thunders = [];
      this.wakes = [];
      this.pursuits = [];
      this.breaches = [];
      this.swoops = [];
      this.bulwarks = [];
      this.finales = [];
      this.sidereals = [];
      this.eclipses = [];
      this.bars = [];
      this.flights = [null,null];
      this.moons = [null,null];
      this.fallen = [];
      this.stations = [[],[]];
      const { w, h, spawns, tiles, nodes } = this.map;
      // Preserve the original small-map economy until a player expands.
      this.outposts = [w > 46 || h > 46, w > 46 || h > 46];
      this.deliveryCache = [new Map(),new Map()];
      this.grid = new Grid(w, h);
      for (let i = 0; i < w * h; i++) this.grid.cells[i] = +!passable(tiles[i]);
      this.players = races.map(race => ({
        race, res: [350, 230, 40], pop: 0, cap: 0, kills: 0, lost: 0,
        gathered: [0, 0, 0], attacks: 0, heroes: 0, promoted: [], heroCooldowns: [], tier: 1, base: null, tech: {forge:0, shrine:0}
      }));
      this.sight = races.map(() => new Uint8Array(w * h));
      this.seen = races.map(() => new Uint8Array(w * h));

      for (const n of nodes) {
        if (n.amount > 0 && this.grid.free(n.x, n.y)) this._spawn(-1, 'node', n, true);
      }
      // Reserve both capitals first so a cramped custom map remains fair.
      for (let t = 0; t < 2; t++) {
        const pos = this._site(spawns[t], 'base');
        if (!pos) throw new Error('出生点附近需要至少 3×3 的空地');
        this.players[t].base = this._spawn(t, 'base', pos, true).id;
      }
      for (let t = 0; t < 2; t++) {
        const home = this.get(this.players[t].base), sign = t ? -1 : 1;
        const offset = (x, y) => ({ x: home.x + x * sign, y: home.y + y * sign });
        for (const [type, x, y] of [['house', -4, -1], ['barracks', 1, -4]]) {
          const p = this._site(offset(x, y), type, 6, sign);
          if (p) this._spawn(t, type, p, true);
        }
        let i = 0;
        for (const kind of [0, 0, 1, 1, 2]) {
          const n = this._node(home, kind) || this._node(home);
          const p = this._site(n ? {
            x: home.x + Math.sign(n.x - home.x) * 2,
            y: home.y + Math.sign(n.y - home.y) * 2
          } : offset(2, i++ - 2), 'worker', Infinity, sign);
          if (!p) continue;
          const worker = this._spawn(t, 'worker', p);
          if (n) this._gather(worker, n);
        }
        for (const [type, x, y] of [['melee', 3, -2], ['melee', 3, -1], ['ranged', 2, -1]]) {
          const p = this._site(offset(x, y), type, Infinity, sign);
          if (p) this._spawn(t, type, p);
        }
      }
      if (conquest) this.war = new Conquest(this);
      this.mineFields=Lands.hunts(this.map);
      const nodesByCell=new Map(this.entities.filter(e=>e.type==='node').map(e=>[this._index(e.x,e.y),e]));
      for(const field of this.mineFields){
        const ids=[];
        for(const pos of field.guards){
          if(!this.grid.free(pos.x,pos.y))continue;
          const grade=field.tier===3&&!pos.kind?2:field.tier;
          const stats=Lands.grades[grade],u=this.spawnWild(pos,pos.kind);
          Object.assign(u,{grade,name:stats.name,hp:stats.hp,maxHp:stats.hp,damage:stats.damage,
            attackPeriod:stats.period,radius:grade<2 ? .46 : .62});
          ids.push(u.id);
        }
        for(const p of field.ore){
          const node=nodesByCell.get(this._index(p.x,p.y));
          if(node)node.sentinels=ids;
        }
      }
      this._vision();
    }

    guarded(node) {
      return !!node.sentinels?.some(id=>this.get(id)?.hp>0);
    }

    get(id) { return this.byId.get(id); }

    _defs(team) { return DATA.races[this.players[team].race].defs; }

    attackRange(e, def) {
      if (e.wild) return e.range;
      const d = def || this._defs(e.team)[e.type];
      const base=d.range + (e.hero && this.war ? this.war.range(e) : 0);
      return e.skyUntil>this.time?Math.min(e.skyCap,base):base;
    }

    // "Front line" means a fighting ground unit with at most two tiles of reach.
    _front(e) { return fighter(e) && !e.air && this._defs(e.team)[e.type].range <= 2; }

    _index(x, y) { return Math.round(y) * this.map.w + Math.round(x); }

    visible(team, x, y) { return !this.fog || !!this.sight[team][this._index(x, y)]; }
    // The renderer, combat mix and music intensity share the same sight check.
    effectVisible(team, fx) {
      if (!this.visible(team, fx.x, fx.y)) return false;
      if (fx.type !== 'strike') return true;
      const beast = this.get(fx.wild ? fx.source : fx.target);
      return !beast?.wild || this.visible(team, beast.x, beast.y);
    }

    explored(team, x, y) { return !this.fog || !!this.seen[team][this._index(x, y)]; }

    sightRange(e) {
      let r = e.progress < 1 ? 3 : e.type === 'depot' ? 9 : e.type === 'base' || e.type === 'tower' || e.air ? 10 : 8;
      if (e.race === 0 && fighter(e)) {
        if (e.type === 'seeker') r = 13;
        if (this.players[e.team].tech.shrine && !this._front(e)) r += 2;
      }
      if (e.progress===1&&this.onCamp(e)) r+=2;
      if (!e.air && !e.building && Lands.zoneAt(this.map,e)?.kind === 2) r += 3;
      return r;
    }

    _vision() {
      if (!this.fog) return;
      const { w, h } = this.map;
      for (const mask of this.sight) mask.fill(0);
      for (const e of this.entities) {
        if (e.team < 0 || e.hp <= 0) continue;
        const mask = this.sight[e.team], history = this.seen[e.team];
        const r = this.sightRange(e);
        const cx = Math.round(e.x), cy = Math.round(e.y);
        for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++) {
          const dx = Math.floor(Math.sqrt(r * r - (cy - y) ** 2));
          const start = y * w + Math.max(0, cx - dx), end = y * w + Math.min(w, cx + dx + 1);
          mask.fill(1, start, end);
          history.fill(1, start, end);
        }
      }
      this.war?.vision();
    }

    _notice(team, text, detail, subject) {
      const event = { team, text, time: this.time, ...detail };
      if (event.cue && event.side == null) event.side = team;
      // Snapshot only the recipient's unit. Orders can move it, or removal
      // can erase it, before the client handles this simulation step.
      if (subject && subject.team === team) {
        const {id, type:unit, race, hero, x, y} = subject;
        Object.assign(event, {id, unit, race, hero:!!hero, x, y});
      }
      this.events.push(event);
      this.ledger?.notice(event);
      // A simultaneous production wave must not evict a danger alert before
      // the client has read the tick (including orders just before step()).
      while (this.events.length > 24 && this.events[0].time + DT * 1.5 < this.time) this.events.shift();
    }

    _effect(type, e, to = e, duration = .45, radius = 1, detail) {
      const fx = { type, x: e.x, y: e.y, tx: to.x, ty: to.y, hero:!!e.hero,
        team: e.team, race: e.race ?? this.players[e.team]?.race,
        source: e.id, target: to.id, unit: e.type, air: !!e.air, targetAir: !!to.air,
        age: 0, duration, radius,
        ...(e.wild ? {wild:true,kind:e.kind,air:e.kind===1} : null),
        ...(to.wild ? {targetAir:to.kind===1} : null), ...detail };
      if (type === 'hit' || type === 'death') {
        const d = affinity.unit(e);
        fx.material = d.armor || d.element || d.category;
      }
      this.effects.push(fx);
    }

    _footprint(type, x, y, set) {
      const n = size(type), g = this.grid;
      for (let j = y - n; j <= y + n; j++) {
        for (let i = x - n; i <= x + n; i++) {
          if (set === undefined) {
            if (!g.free(i, j)) return false;
          } else {
            g.cells[j * g.w + i] = set;
          }
        }
      }
      if (set !== undefined) g.epoch++;
      return true;
    }

    _site(center, type, max = Infinity, sign = 1, groundExit = false) {
      // Nearest feasible footprint, or a free tile beside the producing building.
      const { w, h } = this.map;
      const building = type !== 'worker' && DATA.races[0].defs[type]?.building;
      const limit = Math.min(Math.max(w, h), max);
      let best = null, score = Infinity;
      const regions = groundExit && this.grid.regions();
      for (let r = 0; r <= limit && r <= Math.sqrt(score); r++) {
        for (let j = -r; j <= r; j++) {
          for (let i = -r; i <= r; i++) {
            if (Math.abs(i) !== r && Math.abs(j) !== r) continue;
            const x = Math.round(center.x) + i * sign, y = Math.round(center.y) + j * sign;
            const dist = i * i + j * j;
            if (dist >= score) continue;
            if (building ? !this._footprint(type, x, y) : !this.grid.free(x, y)) continue;
            // Production can be surrounded by free cells that lead nowhere.
            // Skip pockets smaller than a 3×3 footprint for ground spawns.
            // Keep the original search radius and retry on the next tick.
            if (regions && this.grid.regionSizes[regions[y*w+x]] < 9) continue;
            if (!building && this.entities.some(e => near(e, { x, y }, Math.max(.7,e.radius+.49)))) continue;
            best = { x, y };
            score = dist;
          }
        }
      }
      return best;
    }

    _spawn(team, type, pos, done = false) {
      const id = ++this.serial, p = this.players[team];
      let e;
      if (type === 'node') {
        e = { id, type, team, ...point(pos), kind: pos.kind, amount: pos.amount, capacity: pos.amount, ...(pos.rich?{rich:true}:{}),
          radius: .48, hp: 1, maxHp: 1, building: false };
      } else {
        const d = this._defs(team)[type], building = !!d.building;
        const progress = building && !done ? 0 : 1;
        e = {
          id, team, race: p.race, type, ...point(pos), building, air: !!d.air,
          radius: building ? size(type) + .5 : d.bodyRadius,
          hp: progress ? d.hp : Math.ceil(d.hp * .1), maxHp: d.hp, damage: d.damage || 0,
          level: 1, xp: 0, nextXp: XP[1], hero: false, cd: 0, advancedCd: 0,
          autoQ:this.humanTeams.has(team)&&!!d.skill?.autoDefault, autoE:false, ...combatState(),
          autoAid:!building&&type!=='worker'&&this.humanTeams.has(team),
          attackCd: 0, attackPeriod: d.period || 1, moving: false, face: team ? -1 : 1, order: idle(),
          progress, queue: [], rally: null, focus: 0,
          guardTime: 0, guard: 0, furyTime: 0, fury: 0, carry: 0, work: 0,
          burnTime: 0, slowTime: 0, silenceTime: 0, hexTime: 0, lastHurt: -999, lastStrike: -999
        };
        if(type==='station'){
          Object.assign(e,{souls:[],activations:0,readyAt:0,flagStart:this.tick});
          this.stations[team].push(e);
        }
        if (done && type === 'base') e.completedAt = this.time;
        if (progress && d.supply) p.cap = Math.min(this.popLimit, p.cap + d.supply);
        if (progress && type === 'depot') this.outposts[team] = true;
        if (!building) p.pop += d.pop || 0;
      }
      if (type === 'node' || e.building) this._footprint(type, e.x, e.y, 1);
      this.byId.set(id, e);
      this.entities.push(e);
      this.ledger?.spawn(e);
      return e;
    }

    spawnWild(pos, kind=0) {
      if (!Number.isInteger(kind) || !beasts[kind] || !Number.isFinite(pos?.x) || !Number.isFinite(pos?.y) ||
          pos.x<0 || pos.y<0 || pos.x>this.map.w-1 || pos.y>this.map.h-1) return null;
      const d=beasts[kind], id=++this.serial;
      const e={
        id,team:-2,type:'guardian',kind,name:d.name,wild:true,building:false,air:false,...point(pos),
        radius:kind===2?.87:.68,hp:d.hp,maxHp:d.hp,damage:d.damage,range:d.range,attack:d.attack,
        progress:1,queue:[],order:idle(),attackCd:0,attackPeriod:d.period,moving:false,face:1,focus:0,
        guardTime:0,furyTime:0,slowTime:0,burnTime:0,silenceTime:0,hexTime:0,...combatState(),
        lastHurt:-999,lastStrike:-999
      };
      this.entities.push(e);
      this.byId.set(id,e);
      return e;
    }

    _node(source, kind, exclude) {
      return closest(this.entities, source, e => e.type === 'node' && e.amount > 0 &&
        e.id !== exclude && (kind === undefined || kind === e.kind) &&
        (source.type !== 'worker' || !this.outposts[source.team] || this.reachableNode(source,e)));
    }

    // A drop-off is approached on its outer ring. Gold, wood and veins are
    // harvested from their four cardinal neighbours; never route through water.
    _canApproach(worker, site, radius) {
      const labels = this.grid.regions(), id = labels[this._index(worker.x,worker.y)];
      if (!id) return false;
      const {w,h} = this.map, r = Math.floor(radius);
      for (let y=Math.max(0,site.y-r); y<=Math.min(h-1,site.y+r); y++) {
        for (let x=Math.max(0,site.x-r); x<=Math.min(w-1,site.x+r); x++) {
          if (labels[y*w+x] === id && (x-site.x)**2+(y-site.y)**2 <= radius*radius) return true;
        }
      }
      return false;
    }

    reachableNode(worker, node) {
      return !!(worker && node?.type === 'node' && node.amount > 0 && this._canApproach(worker,node,1.28));
    }

    dropoff(worker) {
      const {team} = worker, grid = this.grid, cache = this.deliveryCache[team];
      if (this.deliveryEpoch !== grid.epoch) {
        for (const c of this.deliveryCache) c.clear();
        this.deliveryEpoch = grid.epoch;
      }
      const key = this._index(worker.x, worker.y);
      if (cache.has(key)) return this.get(cache.get(key)) || null;
      const sites = this.entities.filter(e => e.team === team && (e.type === 'base' || e.type === 'depot') &&
        e.progress === 1 && e.hp > 0 && this._canApproach(worker,e,2.42));
      // Compare actual routes, not straight-line distances across a river.
      // Most cells have one candidate and require no additional path search.
      let home = sites[0], best = Infinity;
      if (sites.length > 1) {
        for (const site of sites) {
          const dest = grid.path(worker,site,2.42)[0];
          const cost = dest ? grid.cost[this._index(dest.x,dest.y)] : 0;
          if (cost < best) { best = cost; home = site; }
        }
      }
      cache.set(key,home?.id);
      return home || null;
    }

    canCounter(e) {
      const o=e.order;
      return o.type==='hold' && o.hit!==undefined && this.tick-o.start>=2*HZ &&
        this.tick-o.hit<4*HZ && this.tick>=(e.counterAt||0);
    }

    _order(e, order = idle()) {
      if(e.guiding&&order.type!=='hold')this._lampEvent(e.guiding,'break');
      if(e.ram&&['move','idle','hold'].includes(order.type))this._endRam(e,'cancel');
      if(order.type==='hold' && fighter(e)){
        // Repeating Hold neither refreshes a hit nor loses built-up readiness.
        if(e.order.type==='hold')return;
        order.start=this.tick;
      }
      if((order.type==='attack' || order.type==='attackMove') && this.canCounter(e)){
        e.counterAt=this.tick+18*HZ;
        e.surgeTime=3;
        e.attackCd=Math.max(0,e.attackCd-.6);
        this._fury(e,.25,3);
        this._effect('combo',e,e,.88,1,{label:'反击',side:e.team});
      }
      // After reaching a waypoint or finishing a focus target, leave a
      // short window for the next player order before volunteering to help.
      if(e.autoAid&&order.type==='idle'&&['attack','attackMove','move'].includes(e.order.type))
        order.assistAfter=this.tick+HZ;
      e.order = order;
      e.route = null;
      e.focus = 0;
      e.work = 0;
      e.moving = false;
      e.home = null;
    }

    _arrive(e) {
      const path = e.order.waypoints;
      if (!path?.length) return this._order(e);
      const next = path.shift();
      if (path.length) next.waypoints = path;
      this._order(e, next);
    }

    _gather(e, n) {
      this._order(e, { type: 'gather', target: n.id, kind: n.kind });
    }

    _funds(team, cost, fraction = -1, use = 'other', site) {
      const p = this.players[team];
      for (let i = 0; i < 3; i++) p.res[i] += Math.floor(cost[i] * fraction);
      this.ledger?.funds(team,cost,fraction,use,site);
    }

    tierError(team,d) {
      if(d.limit&&this.stations[team].length>=d.limit)return d.name+'最多同时建两座，含在建';
      return d.tier>this.players[team].tier?'需要'+DATA.upgrades[d.tier-2].name:'';
    }

    upgradeError(b) {
      if(!b || b.type!=='base' || b.hp<=0 || this.get(b.id)!==b || b.progress!==1)return '请选择己方主城';
      const p=this.players[b.team],project=DATA.upgrades[p.tier-1];
      if(!project)return '主城已达三级';
      if(b.queue.some(q=>q.type==='upgrade'))return '主城升级已在队列中';
      if(b.queue.length>=5)return '生产队列已满';
      return project.cost.some((n,i)=>n>p.res[i])?'资源不足':'';
    }

    // Death reserves one slot. Other slots, including those just unlocked
    // by a capital upgrade, remain available. Type history never expires.
    openHeroSlots(team) {
      const p=this.players[team];
      return p.tier-p.heroes-p.heroCooldowns.length;
    }

    heroTimers(team) {
      return this.players[team].heroCooldowns.map(t=>Math.ceil((t-this.tick)/HZ));
    }

    promoteError(u) {
      if(!u || u.building || u.team<0 || u.hp<=0 || this.get(u.id)!==u)return '请选择己方单位';
      const p=this.players[u.team];
      if(u.hero)return '已是英雄';
      if(u.level<4)return '达到 4 级后可晋升';
      if(p.promoted.includes(u.type))return '本局已晋升过该兵种';
      if(this.openHeroSlots(u.team)<=0){
        if(p.heroCooldowns.length)return '英雄席位冷却中，还需 '+this.heroTimers(u.team)[0]+' 秒';
        return p.tier===3?'已有 3 名英雄在场':'升级主城可新增英雄名额';
      }
      return '';
    }

    _promotionNotice(team,unit) {
      const e=unit||this.entities.find(t=>t.team===team&&t.level>=4&&!this.promoteError(t));
      if(!e||this.promoteError(e))return;
      const name=this._defs(team)[e.type].name;
      this._notice(team,name+'已达 '+e.level+' 级 · 按 I 晋升英雄并回满生命',{cue:'promotable'},e);
    }

    _promote(u) {
      const error=this.promoteError(u);
      if(error)return error;
      const p=this.players[u.team],d=this._defs(u.team)[u.type];
      if(u.suture)this._endSuture(u,'promote');
      u.hero=true;
      u.hp=u.maxHp=DATA.unitHealth(d,u.level,true);
      if(u.plume)this._endPlume(u.plume,'broken');
      if(u.convoy)this._convoyStep(u.convoy,u);
      for(const f of this.wakes)if(f.ally===u.id)this._endWake(f,'promote');
      for(const f of this.bars)if(!f.done&&f.ally===u.id)this._barEvent(f,'broken');
      p.promoted.push(u.type);
      p.heroes++;
      this._effect('hero',u,u,1.2,1.5);
      this._notice(u.team,d.name+'晋升「'+d.heroTitle+'」，生命已回满 · 领悟「'+d.advanced.name+'」'+(this.war?' · L 选天赋':''),{cue:'promote'},u);
      return '';
    }

    _requirements(team, d) {
      const gate=this.tierError(team,d);
      if(gate)return gate;
      const defs = this._defs(team), p = this.players[team];
      for (const key of d.requires || []) {
        if (!this.entities.some(b => b.team === team && b.type === key && b.progress === 1 && b.hp > 0))
          return '需要先建造' + defs[key].name;
      }
      if (d.tech && p.tech[d.tech[0]] < d.tech[1])
        return '需要研习「' + DATA.races[p.race].paths[d.tech[0]].levels[d.tech[1]-1].name + '」';
      if (!d.building && p.pop + (d.pop || 0) > p.cap)
        return p.pop + d.pop > this.popLimit ? '本局人口上限为 ' + this.popLimit + '，剩余名额不足' : '人口不足，请建造' + defs.house.name;
      if (d.cost.some((v, i) => p.res[i] < v)) return '资源不足';
      return '';
    }

    canBuild(team, type, x, y) {
      if ((team !== 0 && team !== 1) || !Number.isInteger(x) || !Number.isInteger(y)) return false;
      const defs = this._defs(team);
      if (!OWN(defs, type) || !defs[type].building || type === 'base') return false;
      if (defs[type].limit&&this.stations[team].length>=defs[type].limit)return false;
      if (this.war?.blocked(x,y,size(type))) return false;
      if (!this._footprint(type, x, y) || !this.visible(team, x, y)) return false;
      const edge = size(type) + .6;
      return !this.entities.some(e => (e.team >= 0 || e.grade!=null) && e.hp>0 && !e.building && !e.air &&
        Math.abs(e.x - x) < edge && Math.abs(e.y - y) < edge);
    }

    _build(team, workers, type, x, y) {
      if (!workers.length) return '请选择工人';
      if (type==='station'&&this.tierError(team,this._defs(team).station))return this.tierError(team,this._defs(team).station);
      if (!this.canBuild(team, type, x, y)) return '请选择视野内的平坦空地';
      const d = this._defs(team)[type], error = this._requirements(team, d);
      if (error) return error;
      // Test the final footprint. An unreachable island must not consume
      // resources, and the nearest selected worker may be across a river.
      const pos = { x, y }, range = size(type) + 1.47;
      workers.sort((a, b) => Number(a.order.type === 'build') - Number(b.order.type === 'build') ||
        d2(a, pos) - d2(b, pos));
      this._footprint(type, x, y, 1);
      const builder = workers.find(e => near(e, pos, range) ||
        near(this.grid.path(e, pos, range)[0] || e, pos, range));
      if (!builder) {
        this._footprint(type, x, y, 0);
        return '工人无法到达此处';
      }
      const b = this._spawn(team, type, { x, y });
      this._funds(team, d.cost, -1, 'build', b);
      this._order(builder, { type: 'build', target: b.id, resume: builder.order.type === 'gather' ? builder.order : null });
      if (type === 'depot') builder.order.newDepot = true;
      return '';
    }

    // The UI and the AI query these same checks as the command processor.
    trainError(b, type) {
      if (!b?.building || b.hp <= 0 || b.progress !== 1 || this.get(b.id) !== b) return '请选择已建成的生产建筑';
      const defs = this._defs(b.team);
      if (!OWN(defs, type) || !defs[b.type].trains.includes(type)) return '这座建筑无法训练该兵种';
      if (b.queue.length >= 5) return '生产队列已满';
      return this._requirements(b.team, defs[type]);
    }

    canTrain(b, type) { return !this.trainError(b, type); }

    _train(team, buildings, type) {
      const defs = this._defs(team);
      if (!OWN(defs, type) || defs[type].building) return '未知兵种';
      const candidates = buildings.filter(b => b.progress === 1 && defs[b.type].trains?.includes(type));
      if (!candidates.length) return '这座建筑无法训练该兵种';
      const b = candidates.reduce((a, c) => a.queue.length <= c.queue.length ? a : c);
      const d = defs[type], error = this.trainError(b, type);
      if (error) return error;
      this._funds(team, d.cost, -1, 'train');
      b.queue.push({ id: ++this.jobSerial, type, progress: 0 });
      this.players[team].pop += d.pop || 0; // queued units reserve population
      return '';
    }

    researchError(b) {
      if (!b?.building || b.hp <= 0 || b.progress !== 1 || this.get(b.id) !== b) return '请选择已建成的流派建筑';
      const p = this.players[b.team], race = DATA.races[p.race], branch = b.type;
      const path = race.paths[branch];
      if (!path) return '这座建筑无法研习科技';
      const level = p.tech[branch] + 1, next = path.levels[level - 1];
      if (!next) return '本流派已修至二阶';
      const other = branch === 'forge' ? 'shrine' : 'forge';
      // A queued project reserves its branch and, at rank II, the single
      // mastery slot. Cancellation or destruction releases both immediately.
      for (const a of this.entities) {
        if (a.team !== b.team || !a.building || a.hp <= 0) continue;
        for (const q of a.queue) {
          if (q.type !== 'research') continue;
          if (q.branch === branch) return '该科技已在研习队列中';
          if (level === 2 && q.level === 2) return '另一流派已安排二阶研习，请先取消';
        }
      }
      if(p.tier<=level)return '需要'+DATA.upgrades[level-1].name;
      if (level === 2) {
        if (p.tech[other] === 2) return '已专精「' + race.paths[other].name + '」，二阶只能选一支';
        if (!this._relic(b.team)) return '二阶需要建成' + race.defs.relic.name;
      }
      if (b.queue.length >= 5) return '生产队列已满';
      if (next.cost.some((v,i) => p.res[i] < v)) return '资源不足';
      return '';
    }

    researchTime(team,branch) {
      const p=this.players[team],rank=p.tech[branch];
      const base=DATA.races[p.race].paths[branch].levels[rank]?.time;
      const second=rank===0 && p.tech[branch==='forge'?'shrine':'forge']>0;
      return second ? base/2 : base;
    }

    _research(team, b) {
      const error = this.researchError(b);
      if (error) return error;
      const p = this.players[team], branch = b.type, level = p.tech[branch] + 1;
      this._funds(team, DATA.races[p.race].paths[branch].levels[level - 1].cost, -1, 'research');
      // Lock duration at purchase, even when waiting behind a trainee.
      b.queue.push({id:++this.jobSerial,type:'research', branch, level, progress:0,time:this.researchTime(team,branch)});
      return '';
    }

    _job(e, q) {
      if(q.type==='upgrade')return DATA.upgrades[q.level-2];
      return q.type === 'research' ? DATA.races[e.race].paths[q.branch].levels[q.level-1] : this._defs(e.team)[q.type];
    }

    // A delayed click must never remove the next trainee, even of the same type.
    // Zero identifies the foundation. Unqualified commands retain the tail shortcut.
    _cancel(team, buildings, jobId) {
      if (jobId !== undefined && (buildings.length !== 1 || !Number.isSafeInteger(jobId) || jobId < 0))
        return '无效的队列任务';
      const b = buildings.find(e => e.progress < 1 || e.queue.length);
      if (!b) return '没有可取消的任务';
      if (b.progress < 1) {
        if (jobId !== undefined && jobId !== 0) return '任务已变更';
        this._funds(team, this._defs(team)[b.type].cost, .75);
        this.ledger?.closeProject(b.id,'cancelled');
        this._remove(b);
        this.entities = this.entities.filter(e => e.hp > 0);
      } else {
        const index = jobId === undefined ? b.queue.length - 1 : b.queue.findIndex(q => q.id === jobId);
        if (index < 0) return '任务已完成或已取消';
        const [job]=b.queue.splice(index,1),d=this._job(b,job);
        if(job.type==='upgrade')this.ledger?.closeProject(b.id,'cancelled');
        this._funds(team, d.cost, 1);
        this.players[team].pop -= d.pop || 0;
      }
      return '';
    }

    // Rotate the ranks into the direction of travel. A queued leg starts at
    // the preceding destination, not the unit's position when Shift is held.
    _marchOrders(units,type,x,y,queued) {
      const n=units.length;
      const entries=units.map(e=>{
        const start=queued(e)?(e.order.waypoints?.at(-1)||e.order):e;
        return {e,start,range:e.type==='worker'?5:this._defs(e.team)[e.type].range};
      });
      const cx=entries.reduce((sum,a)=>sum+a.start.x,0)/n;
      const cy=entries.reduce((sum,a)=>sum+a.start.y,0)/n;
      const len=Math.hypot(x-cx,y-cy);
      const loose=n>=4 && units.some(fighter);
      const dx=loose&&len>.01?(x-cx)/len:0,dy=loose&&len>.01?(y-cy)/len:-1;
      const deploy=loose && type==='attackMove' && len>=3;
      // A right-click retreat keeps the current lanes. Only an advancing
      // attack sorts the shield line ahead of supports and long-range troops.
      for(const a of entries){
        a.side=(a.start.y-cy)*dx-(a.start.x-cx)*dy;
        a.rank=deploy?a.range:-(a.start.x-cx)*dx-(a.start.y-cy)*dy;
      }
      const lateral=(a,b)=>a.side-b.side||a.e.id-b.e.id;
      entries.sort((a,b)=>a.rank-b.rank||lateral(a,b));
      const cols=loose?Math.ceil(Math.sqrt(n*1.85)):Math.ceil(Math.sqrt(n));
      const rows=Math.ceil(n/cols);
      const pitch=loose?1.66:1.22;
      const depth=loose?1.78:1.22;
      const slots=[];
      for(let i=0;i<rows;i++){
        const row=entries.slice(Math.round(i*n/rows),Math.round((i+1)*n/rows)).sort(lateral);
        const f=((rows-1)*.5-i)*depth;
        for(let j=0;j<row.length;j++){
          const l=(j-(row.length-1)*.5)*pitch;
          slots.push({e:row[j].e,x:dx*f-dy*l,y:dy*f+dx*l});
        }
      }
      // Slide the whole footprint away from map edges before clipping individual cells.
      for(const key of ['x','y']){
        const offsets=slots.map(slot=>slot[key]),span=key==='x'?this.map.w:this.map.h;
        const center=clamp(key==='x'?x:y,-Math.min(...offsets),span-1-Math.max(...offsets));
        for(const slot of slots)slot[key]=clamp(center+slot[key],0,span-1);
      }
      for(const slot of slots){
        const {e}=slot,order={type,...point(slot)};
        if(queued(e))(e.order.waypoints??=[]).push(order);
        else this._order(e,order);
      }
    }

    command(team, cmd) {
      if (this.winner !== null) return '对局已结束';
      if ((team !== 0 && team !== 1) || !cmd || typeof cmd !== 'object') return '无效指令';
      const { type, x, y, what, target } = cmd;
      if (type === 'talent' || type === 'fortify' || type === 'fallback')
        return this.war?.command(team,cmd) ?? '此指令仅限逐鹿模式';
      if (type === 'surrender') {
        if (this.ledger) this.ledger.surrender = team;
        this.winner = 1 - team;
        return '';
      }
      if (!Array.isArray(cmd.ids)) return '请先选择单位';
      const selected = [...new Set(cmd.ids)].map(id => this.get(id)).filter(e => e?.team === team && e.hp > 0);
      if (!selected.length) return '请先选择己方单位';
      const units = selected.filter(e => !e.building);
      const workers = units.filter(e => e.type === 'worker');
      const buildings = selected.filter(e => e.building);
      const t = this.get(target);
      const validPoint = Number.isFinite(x) && Number.isFinite(y) &&
        x >= -.5 && x <= this.map.w - .5 && y >= -.5 && y <= this.map.h - .5;
      switch (type) {
        case 'build':
          return validPoint ? this._build(team, workers, what, Math.round(x), Math.round(y)) : '请选择建设地点';
        case 'train':
          return this._train(team, buildings, what);
        case 'promote':
          return selected.length===1?this._promote(selected[0]):'每次请选择一名晋升者';
        case 'upgrade': {
          const b=buildings[0],error=this.upgradeError(b);
          if(error)return error;
          const tier=this.players[team].tier;
          this._funds(team,DATA.upgrades[tier-1].cost,-1,'upgrade',b);
          b.queue.push({id:++this.jobSerial,type:'upgrade',level:tier+1,progress:0});
          return '';
        }
        case 'research':
          return this._research(team, buildings[0]);
        case 'cancel':
          return this._cancel(team, buildings, cmd.jobId);
        case 'pack': {
          const b=buildings[0];
          if(selected.length!==1||b?.type!=='station'||b.progress!==1)return '请单选完工的战术建筑';
          if(b.packAt){b.packAt=0;return ''}
          if(!elapsed(this.time,b.lastHurt,5))return '脱战 5 秒后可拔营';
          b.flagStart=this.tick;
          b.packAt=this.tick+5*HZ;
          return '';
        }
        case 'rally':
          if (!buildings.length || !validPoint) return '请选择集结点';
          if (buildings.some(e => e.type === 'station')) return '战术建筑没有生产队列';
          if (buildings.some(e => e.type === 'depot')) return '分矿前哨没有生产队列';
          for (const e of buildings) e.rally = { x, y };
          return '';
        case 'move':
        case 'attackMove': {
          if (!units.length || !validPoint) return '请选择行军目标';
          const queued = e => cmd.append === true && (e.order.type === 'move' || e.order.type === 'attackMove');
          if (units.some(e => queued(e) && e.order.waypoints?.length >= 8)) return '最多可追加 8 个途经点';
          this._marchOrders(units,type,x,y,queued);
          return '';
        }
        case 'gather':
          if (!workers.length) return '请选择工人';
          if (t?.type === 'node') {
            for (const e of workers) this._gather(e, t);
          } else if (t?.team === team && t.building && (t.progress < 1 || t.hp < t.maxHp)) {
            for (const e of workers) {
              this._order(e, { type: 'build', target, resume: e.order.type === 'gather' ? e.order : null });
              if (t.type === 'depot' && t.progress < 1) e.order.newDepot = true;
            }
          } else return '请选择矿脉、林场或待修建筑';
          return '';
        case 'attack': {
          if (!t || !hostile(team,t) || !this.visible(team, t.x, t.y)) return '目标不在视野内';
          const capable = selected.filter(e => this._canHit(e, t));
          if (!capable.length) return selected.some(u=>affinity.immune(affinity.unit(u).basic,affinity.unit(t))) ?
            '目标免疫精神攻击，请改用物理或元素伤害' : t.air ? '所选单位无法对空' : '所选单位无法攻击';
          for (const e of capable) this._order(e, { type, target, ...point(t) });
          return '';
        }
        case 'stop':
        case 'hold':
          for (const e of selected) this._order(e, type === 'hold' ? { type } :
            e.autoAid ? {type:'idle',pauseUntil:this.tick+1.5*HZ} : idle());
          return '';
        case 'autocast': {
          if(what==='aidOn'||what==='aidOff'){
            const troops=units.filter(fighter);
            if(!troops.length||!this.humanTeams.has(team))return '请选择己方战兵';
            for(const u of troops){
              u.autoAid=what==='aidOn';
              if(!u.autoAid&&u.order.response)this._order(u);
            }
            return '';
          }
          if (!units.length || !['qOn','qOff','eOn','eOff'].includes(what)) return '无效的自动施法设置';
          const flag = what[0]==='q' ? 'autoQ' : 'autoE';
          for (const u of units) u[flag]=what.endsWith('On');
          return '';
        }
        case 'skill':
        case 'advanced': {
          if (!units.length) return '请选择作战单位';
          let error = '技能暂不可用', cast = false;
          for (const e of units) {
            const result = this._cast(e, type);
            if (!result) cast = true;
            else error = result;
          }
          this._cleanup();
          return cast ? '' : error;
        }
        default: return '未知指令';
      }
    }

    skillCooldown(e, key) {
      const seconds = this._defs(e.team)[e.type][key].cd;
      return key === 'skill' && e.race === 2 && this.players[e.team].tech.shrine &&
        fighter(e) && !this._front(e) ? seconds * .78 : seconds;
    }

    // Automated casts share manual target resolution, damage and cooldowns.
    // Refuse the cast before any effect if the selected target isn't worthwhile.
    // Let a recharge order follow a usable Q. Never delay an emergency E.
    setupBeforeUltimate(e) {
      if(!e.hero||e.cd||e.advancedCd||e.silenceTime||health(e)<=.4)return false;
      const {advanced:s}=this._defs(e.team)[e.type];
      if(s.zenith)return false;
      if(this._edictEnabled(s))return !!this.docketTarget(e,this._defs(e.team)[e.type].skill,true);
      if(s.skyway)return this.entities.some(t=>t.team===1-e.team&&t.hp>0&&near(e,t,6.1)&&
        (fighter(t)||t.building)&&this.visible(e.team,t.x,t.y)&&!t.beaconTime&&!(t.emberUntil>this.time));
      if(s.passage&&this.passageReady(e,s)){
        // Clear roots first. Otherwise compare both healing thresholds
        // before the lamp order can cancel a rescue or Q can cancel a lamp.
        if(impaired(e)||this.passageTargets(e,s).some(impaired))return false;
        const {troops,rank}=this.orderTargets(e,s.branch);
        const q=this._defs(e.team)[e.type].skill,threshold=rank?.7:.5;
        let benefit=0;
        for(const t of troops){
          if(!near(e,t,q.radius))continue;
          if(health(t)<=.3||t.silenceTime>0)return false;
          if(health(t)<.4&&(t.hp+20)/t.maxHp>=.4)benefit+=18;
          if(health(t)<threshold&&(t.hp+q.power+(health(t)<.4?18:0))/t.maxHp>=threshold)benefit-=20;
        }
        return benefit>=0;
      }
      const recover=e.race===2&&(s.branch==='forge'||this.players[e.team].tech.shrine>0);
      if(!recover&&!s.transfer&&!(e.race===3&&e.type==='seeker')&&!(e.race===0&&e.type==='sage'))return false;
      if(s.kind==='execute')return false;
      return !this.entities.some(t=>t.team===e.team&&!t.building&&t.hp>0&&near(e,t,Math.max(5,s.radius))&&
        (t.silenceTime>0||health(t)<=.3));
    }

    _autoCast(e) {
      if (e.silenceTime>0 || e.hp<=0) return;
      const setup=e.autoQ&&e.autoE&&this.setupBeforeUltimate(e);
      if(setup&&!this._cast(e,'skill',true))return;
      if (e.autoE && e.hero && (!e.advancedCd||e.lotus) && !this._cast(e,'advanced',true)) return;
      if (e.autoQ && !(e.wake?this.songDelay(e):e.cd) && !setup) this._cast(e,'skill',true);
    }

    // An ally already facing the other way can follow the same target.
    // This operates on friendly positions and a visible candidate only.
    _flankReady(e,t) {
      if(!fighter(t))return false;
      const x=e.x-t.x,y=e.y-t.y;
      return this.entities.some(a=>a!==e&&a.team===e.team&&a.hp>0&&fighter(a)&&
        near(a,t,this.attackRange(a)+t.radius+.5)&&(a.x-t.x)*x+(a.y-t.y)*y<=0&&this._canHit(a,t));
    }

    // Score a visible, living target by the air support that can actually
    // reach it. Committed flight orders are never silently redirected.
    _wingSupport(e,t,volley){
      if(!fighter(t)||!this.visible(e.team,t.x,t.y))return 0;
      let count=0;
      for(const u of this.entities){
        if(u.team!==e.team||u===e||!u.air||u.hero||u.hp<=0||u.order.type==='move'||
            (u.order.type==='attack'&&u.order.target!==t.id)||!this._canHit(u,t))continue;
        const r=this.attackRange(u)+t.radius;
        if(volley){
          if(u.attackCd>=volley.duration||near(u,t,r)||!near(u,t,r+volley.reach))continue;
        }else if(!near(u,t,r+.75))continue;
        if(++count===2)break;
      }
      return count;
    }

    _autoCenter(e, s, enemy) {
      const chain=s.kind==='chain', reach=s.spread+(s.watchfire||s.cinders||s.draft||s.firewing||s.starfall||s.swordRain||s.blade?1e-9:0);
      const nearby=this.entities.filter(t=>near(e,t,s.radius+reach) && enemy(t));
      let best=null, value=-1;
      for (const t of nearby) {
        if (!near(e,t,s.radius+(s.watchfire||s.cinders||s.draft||s.firewing||s.starfall||s.swordRain||s.blade?1e-9:0))) continue;
        let count=0;
        for (const side of nearby) {
          if (side!==t && near(side,t,reach)) count++;
          if (chain && count===2) break;
        }
        if(s.conduct&&count===1)count=this._arcs(t,enemy,reach,true).length;
        // Prefer useful clusters; tie-break by distance, then stable spawn order.
        const ready=(s.combo==='venom' && t.slowTime>0) || (e.race===0 && e.air && t.beaconTime>0);
        const flank=s.tactic?.kind==='cross'&&this._flankReady(e,t);
        const sand=s.tactic?.kind==='sand'&&fighter(t)&&!t.air;
        const wing=s.volley&&t.hp>affinity.amount(s.parts,affinity.unit(t),t)?this._wingSupport(e,t,s.volley):0;
        if(s.plume){
          if(!this.plumeReady(e,t,s,nearby))continue;
          if(fighter(t)&&this.plumePartner(e,t,s))count+=2;
        }
        if(s.forget)count+=this.forgetValue(e,s,t);
        const sweep=s.moon?this._moonValue(e,t,s):0;
        const thorn=s.thorn?this.thornValue(e,t,s):0;
        const score=10*count+(ready?4:0)+(flank?9:0)+(sand?5:0)+(t.hero?3:0)+wing*7+sweep+thorn-(t.building ? .5 : 0)-d2(e,t)/(s.radius*s.radius);
        if (score>value || !best) { best=t; value=score; }
      }
      return best;
    }

    quillReady(e,s,foes){
      const t=foes[0];
      return !!t&&(foes.length>=2||health(e)<.4||t.hero||t.wild||
        t.hp<=affinity.amount(s.parts,affinity.unit(t),t)||this._front(t)&&near(e,t,s.closeThreat));
    }

    // Only visible soldiers can be carriers and side targets. Eligibility
    // depends on the ally's primary attack, never on a stray splash.
    thornSides(e,t,spec){
      return this._neighbors(t,a=>a.team===1-e.team&&fighter(a)&&a.hp>0&&
        this.visible(e.team,a.x,a.y),spec.radius,spec.limit);
    }

    thornValue(e,t,s){
      if(!fighter(t)||t.team===e.team||t.hp<=affinity.amount(s.parts,affinity.unit(t),t)||
         !this.visible(e.team,t.x,t.y))return 0;
      const n=this.thornSides(e,t,s.thorn).length;
      if(!n)return 0;
      const ally=this.entities.some(a=>a.team===e.team&&fighter(a)&&a.hp>0&&!a.hero&&
        a.order.type!=='move'&&a.attackCd<s.thorn.duration&&this._canHit(a,t)&&
        near(a,t,this.attackRange(a)+t.radius+.6));
      return ally?n*7:0;
    }

    _startThorn(e,t,spec){
      const marked=fighter(t)&&t.hp>0;
      const f={...spec,kind:'thorn',team:e.team,source:e.id,primary:t.id,started:this.time,
        ready:(this.tick+spec.delay*HZ)/HZ,until:(this.tick+spec.duration*HZ)/HZ,
        mode:marked?'mark':fighter(t)?'kill':'other'};
      this.ledger?.tactic?.(f,0,0);
      if(!marked)return;
      t.thorn=f;
      this._effect('tactic',e,t,.65,1,{thorn:'mark',label:'留刺',side:e.team,count:0});
    }

    _burstThorn(a,t){
      const f=t.thorn;
      if(!f||a.team!==f.team||!fighter(a)||a.hero||this.time<f.ready||this.time>=f.until||
         !this.visible(a.team,t.x,t.y))return;
      const hero=this.get(f.source);
      if(!hero||hero.hp<=0)return;
      t.thorn=null;
      let total=0,count=0;
      for(const u of this.thornSides(hero,t,f)){
        const dealt=this._hit(hero,u,periodic.木,f.power);
        if(!dealt)continue;
        if(u.hp>0)u.attackCd+=f.lag;
        total+=dealt;count++;
        this._effect('strike',hero,u,.3,1,{attack:'spine',secondary:true,...point(t),air:!!t.air});
      }
      const mode=count?'burst':'empty';
      this.ledger?.tactic?.({...f,mode,partner:a.type},total,count);
      this._effect('tactic',hero,t,.85,f.radius,{thorn:mode,count,amount:total,partner:a.type,
        label:count?'迸棘 · '+count+' 人':'迸棘 · 已散开',side:a.team});
    }

    _rescueReady(targets) {
      return targets.some(t=>health(t)<.4) || targets.filter(t=>t.maxHp-t.hp>=12).length>=2;
    }

    // The attack and E have separate origins. Only travelled distance
    // counts towards the run-up, never passive separation in a crowd.
    rideTarget(e,s,valid){
      const ordered=e.order.type==='attack'&&this.get(e.order.target);
      if(ordered&&!ordered.building&&valid(ordered))return ordered;
      let best=null;
      for(const t of this.entities){
        if(t.building||!valid(t))continue;
        if(!best||Number(fighter(t))>Number(fighter(best))||
          (fighter(t)===fighter(best)&&health(t)<health(best)))best=t;
      }
      return best;
    }

    rideReady(e,s,t){
      if(!t)return false;
      if(health(t)<.4||t.hp<=affinity.amount(s.parts,affinity.unit(t),t))return true;
      if(!fighter(t)||!e.cd)return false;
      const room=this.entities.some(a=>packmate(e,a)&&near(e,a,9)&&
        d2(e,a)>=(s.ride.distance-s.ride.radius)**2&&this._line(e,a));
      return room&&(health(e)<=.65||this.entities.some(a=>a!==t&&a.team===t.team&&fighter(a)&&
        a.hp>0&&near(e,a,s.radius)&&this.visible(e.team,a.x,a.y)));
    }

    _startRide(e,t,spec,double){
      const mode=!fighter(t)?'other':double?'finish':'return';
      const f={...spec,...point(e),kind:'ride',team:e.team,source:e.id,primary:t.id,
        started:this.time,until:(this.tick+spec.duration*HZ)/HZ,mode,travel:0};
      this.ledger?.tactic?.(f,0,0);
      if(mode!=='return')return;
      e.ride=f;
      this._effect('tactic',e,e,.8,1,{label:'回马',side:e.team});
    }

    _meetRide(e){
      const f=e.ride;
      if(!f||e.hp<=0||this.time>=f.until||f.travel+1e-8<f.distance||d2(e,f)+1e-8<f.distance**2)return;
      const ally=closest(this.entities,e,a=>packmate(e,a)&&near(e,a,f.radius)&&this._line(e,a),f.radius+1e-8);
      if(!ally)return;
      const saved=e.cd;
      e.ride=null;e.cd=0;
      this.ledger?.tactic?.({...f,partner:ally.type},saved,1);
      this._effect('tactic',e,ally,.95,1,{...point(ally),label:saved?'回马 · 踏雪就绪':'会合 · 踏雪未用',side:e.team,ride:true,saved});
    }

    _rescueCredit(e,t,xp) {
      // One wound cannot train a stack of healers. Never award XP for
      // self-healing, a worker, or a stale wound away from combat.
      if(e.level>=4||t===e||!fighter(t)||Math.round((this.time-t.lastHurt)*HZ)>3*HZ||t.aidedAt===t.lastHurt)return false;
      t.aidedAt=t.lastHurt;
      this._xp(e,xp);
      this.ledger?.rescue?.(e,t,xp);
      return true;
    }

    // Evaluate the same visible, living combatants for automation and AI.
    // A slow already applied by a wolf or a snake does not consume this window.
    eyeReady(e,q,foes){
      if(!foes.length)return false;
      if(foes.length>1||health(e)<=.75)return true;
      const t=foes[0],left=t.hp-affinity.amount(q.parts,affinity.unit(t),t);
      return !!(t.hero||t.wild||left<=0||health(t)>=.4&&left<t.maxHp*.4||
        t.elementMarks?.金?.hits===affinity.stack.threshold-1);
    }

    // The impact is fixed. New ground troops can arrive after the warning.
    // The angle is at the threatened archer. A bird stacked directly on top
    // of the archer has no bearing and must move off before the check.
    // Manual aim can pass a structure to hit a pursuing soldier. The
    // automatic choice uses only visible opponents and our own casualties.
    finaleTarget(e,s,auto=false,units=this.entities){
      const valid=t=>t&&hostile(e.team,t)&&t.hp>0&&near(e,t,s.radius+1e-9)&&
        this.visible(e.team,t.x,t.y)&&!affinity.immune(s.parts,affinity.unit(t));
      const aim=e.order.type==='attack'&&this.get(e.order.target);
      if(!auto&&valid(aim))return aim;
      const choices=units.filter(t=>(t.building||fighter(t))&&t.team===1-e.team&&valid(t));
      if(!choices.length)return auto?null:closest(units,e,valid,s.radius+1e-9);
      const rescue=health(e)<.5||this.orderTargets(e,s.branch).troops.some(a=>health(a)<.5);
      const crowded=choices.filter(fighter).length>=2;
      let best=null,high=-Infinity;
      for(const t of choices){
        const ward=t.guardTime>0?1-t.guard:1;
        const raw=affinity.amount(s.parts,affinity.unit(t),t)*(t.building?1:.5);
        const finish=t.hp<=Math.round(raw*ward*(affinity.unit(t).attack==='shell'?.75:1));
        const fort=t.building&&(t.damage>0||t.type==='base'||t.type==='depot'||affinity.unit(t).trains?.length);
        if(!finish&&!fort&&!rescue&&!(fighter(t)&&(t.hero||crowded)))continue;
        const value=(fort?9:0)+(finish?7:0)+(t.hero?4:0)+(fighter(t)&&rescue?5:0)+
          (aim===t?2:0)-d2(e,t)/(s.radius*s.radius);
        if(value>high){high=value;best=t}
      }
      return best||(auto?null:closest(choices,e,t=>t.building)||closest(choices,e,()=>true));
    }

    // The two samples follow the commander, never a ground marker. The first
    // list is immutable even if a soldier dies or is promoted between orders.
    _eclipseEnabled(s){return !!s.eclipse}

    // As with the basic strike, use public roles, never enemy cooldowns.
    eclipseCaster(t){
      return fighter(t)&&(t.hero||t.type==='mage'||t.type==='sage');
    }

    eclipseTargets(e,s){
      const pin=e.order.type==='attack'&&e.order.target;
      return this._neighbors(e,t=>t.team===1-e.team&&t.hp>0&&fighter(t)&&
        this.visible(e.team,t.x,t.y),s.eclipse.close+1e-9,s.eclipse.cap,
        t=>Number(t.id===pin)*4+Number(t.silenceTime<=.5)*2+Number(this.eclipseCaster(t)));
    }

    eclipseReady(e,s,units=this.entities){
      if(e.order.type==='move')return false;
      const foes=units.filter(t=>t.team===1-e.team&&t.hp>0&&t.type!=='worker'&&
        near(e,t,s.radius+9)&&this.visible(e.team,t.x,t.y));
      if(!foes.length)return false;
      if(foes.some(t=>fighter(t)&&near(e,t,s.eclipse.close+1e-9)))return true;
      const riders=this.orderTargets(e,s.branch).troops.filter(t=>!t.hero&&t.order.type!=='move');
      // Trigger the pursuit before contact only if the pack can close the gap.
      if(foes.some(t=>this.eclipseCaster(t)&&riders.some(a=>near(a,t,s.eclipse.reach+3))))return true;
      return this.entities.some(a=>a.team===e.team&&fighter(a)&&a.hp>0&&a.order.type!=='move'&&
        near(e,a,s.radius+1e-9)&&foes.some(t=>this._canHit(a,t)&&near(a,t,this.attackRange(a)+t.radius+.4)));
    }

    devourReady(e,s,foes){
      if(!foes.length)return false;
      if(foes.length>1||health(e)<=.75)return true;
      const t=foes[0],d=affinity.unit(t);
      // Use only observable defenses. The forecast must never query a hidden
      // supporting unit or the other player's research to decide when to cast.
      let raw=affinity.amount(s.parts,d,t);
      if(t.guardTime>0)raw*=1-t.guard;
      if(d.attack==='shell')raw*=.75;
      if(d.attack==='wall'&&this.entities.some(a=>a!==t&&a.team===t.team&&a.type===t.type&&
         a.hp>0&&near(a,t,2.4)&&this.visible(e.team,a.x,a.y)))raw*=.8;
      const n=Math.round(raw);
      return t.hero||t.wild||t.hp<=n||fighter(t)&&health(t)>=.5&&t.hp-n<t.maxHp*.5;
    }

    _eclipse(e,s,troops){
      const c=s.eclipse,targets=this.eclipseTargets(e,s);
      const f={...c,kind:'eclipse',team:e.team,source:e.id,started:this.time,ready:(this.tick+Math.round(c.delay*HZ))/HZ,
        until:(this.tick+Math.round(c.window*HZ))/HZ,value:s.signature.value,targets:[],
        riders:troops.filter(t=>!t.hero).map(t=>t.id)};
      if(targets.length)return this._eclipseEvent(e,f,'near',targets);
      if(!f.riders.length)return this._eclipseEvent(e,f,'none');
      this.eclipses.push(f);
      this._eclipseEvent(e,f,'start');
    }

    _eclipseEvent(e,f,mode,targets=[],ally=null){
      f.mode=mode;
      if(mode!=='start'){f.resolved=this.time;f.done=true}
      f.partner=ally?.id;
      f.ally=ally?.type;
      let amount=0;
      for(const t of targets){
        const before=t.silenceTime;
        t.silenceTime=Math.max(before,f.value);
        amount+=t.silenceTime-before;
        f.targets.push({id:t.id,type:t.type,hero:!!t.hero,extra:t.silenceTime-before});
        this._effect('signature',e,t,.8,1,{...point(t),action:'silenceTime'});
      }
      const count=targets.length;
      this.ledger?.tactic?.(f,amount,count);
      const label={near:'吞声 · '+count+' 人',start:'传啸 · '+f.riders.length+' 人',
        relay:'传啸 · 禁法',none:'无兵传啸',empty:'传啸 · 追兵离队',expire:'传啸 · 未追上',lost:'传啸 · 兽皇倒下'}[mode];
      this._effect('tactic',e,ally||e,1,ally?f.reach:f.close,{side:e.team,eclipse:mode,label,amount,count,
        partner:f.partner,ally:f.ally,riders:[...f.riders],targets:f.targets.map(t=>({...t}))});
    }

    eclipseRiders(f){
      return f.riders.map(id=>this.get(id)).filter(t=>t&&t.hp>0&&!t.hero&&t.team===f.team);
    }

    _eclipseStep(f){
      if(f.done)return false;
      const e=this.get(f.source);
      if(!e||e.hp<=0)return false; // _remove closes the record while the source is still available
      const pack=this.eclipseRiders(f);
      if(!pack.length){this._eclipseEvent(e,f,'empty');return false}
      if(this.time>f.until){this._eclipseEvent(e,f,'expire');return false}
      if(this.time<f.ready)return true;
      let partner,quarry,best=Infinity;
      for(const t of this.entities){
        if(t.team!==1-f.team||t.hp<=0||!this.eclipseCaster(t)||t.silenceTime>=f.value||
           !this.visible(f.team,t.x,t.y))continue;
        for(const a of pack){
          const gap=d2(a,t);
          if(gap>=best||gap>(f.reach+1e-9)**2)continue;
          best=gap;partner=a;quarry=t;
        }
      }
      if(quarry){this._eclipseEvent(e,f,'relay',[quarry],partner);return false}
      if(this.time>=f.until){this._eclipseEvent(e,f,'expire');return false}
      return true;
    }

    _siderealEnabled(s){return !!s.sidereal}

    siderealGroup(e,s){
      return this.entities.filter(t=>t.team===e.team&&t.hp>0&&fighter(t)&&near(e,t,s.radius+1e-9));
    }

    siderealReady(e,s,units=this.entities){
      const foes=units.filter(t=>t.hp>0&&hostile(e.team,t)&&near(e,t,s.radius+9)&&
        this.visible(e.team,t.x,t.y)&&(t.team>=0||t.wild&&
          (this.get(t.focus)?.team===e.team||e.order.type==='attack'&&e.order.target===t.id)));
      if(!foes.length)return false;
      const ready=t=>t.order.type!=='move'&&foes.some(v=>v.type!=='worker'&&this._canHit(t,v)&&
        near(t,v,this.attackRange(t)+v.radius+.35));
      const group=this.siderealGroup(e,s);
      // Don't spend a 41 s cooldown on an isolated worker or an approaching
      // column. Commit when a friendly formation can actually fight.
      if(!group.some(t=>!t.furyTime||t.fury<s.power||t.fury===s.power&&t.furyTime<s.sidereal.delay))return false;
      if(group.some(t=>t!==e&&ready(t)))return true;
      return ready(e)&&(health(e)<=.4||foes.some(t=>t.type==='base'&&near(e,t,this.attackRange(e)+t.radius)));
    }

    siderealTargets(e,f){
      const ready=t=>t.team===e.team&&fighter(t)&&!t.hero&&t.hp>0&&t.cd>0;
      const a=this._neighbors(e,ready,f.reach+1e-9,f.cap,t=>Number(!f.riders.includes(t.id)));
      return e.cd>0?[e,...a]:a;
    }

    _sidereal(e,s,first){
      const f={...s.sidereal,kind:'sidereal',source:e.id,team:e.team,started:this.time,
        until:(this.tick+Math.round(s.sidereal.delay*HZ))/HZ,targets:[],riders:first.map(t=>t.id),
        power:s.power,radius:s.radius,refund:s.signature.value,extra:0};
      this.sidereals.push(f);
      this._siderealEvent(e,f,'start');
    }

    _siderealEvent(e,f,mode){
      f.mode=mode;
      if(mode!=='start'){f.resolved=this.time;f.done=true}
      const amount=f.targets.reduce((n,t)=>n+t.saved,0),count=f.targets.length;
      this.ledger?.tactic?.(f,amount,count);
      if(!e)return;
      const label={start:'换阵',lost:'换阵 · 国师倒下',silence:'禁法 · 换阵中断',
        second:'换阵 · 接入 '+f.extra+' 人'}[mode];
      this._effect('tactic',e,e,1,f.radius,{side:e.team,sidereal:mode,label,amount,count,
        first:f.riders.length,joined:f.extra,targets:f.targets});
    }

    _siderealStep(f){
      if(f.done)return false;
      const e=this.get(f.source);
      if(!e||e.hp<=0){this._siderealEvent(e,f,'lost');return false}
      if(this.time<f.until)return true;
      if(e.silenceTime>0){this._siderealEvent(e,f,'silence');return false}
      const shifts=this.siderealTargets(e,f);
      for(const t of this.siderealGroup(e,f)){
        const saved=shifts.includes(t)?Math.min(f.refund,t.cd):0;
        const boosted=this._fury(t,f.power,f.delay);
        if(saved){
          t.cd-=saved;
          this._effect('signature',e,t,.8,1,{...point(t),action:'focus'});
        }
        if(!boosted&&!saved)continue;
        const joined=!f.riders.includes(t.id);
        if(joined)f.extra++;
        f.targets.push({id:t.id,type:t.type,hero:!!t.hero,joined,boosted,saved});
      }
      this._siderealEvent(e,f,'second');
      return false;
    }

    finalePartner(f){
      return closest(this.entities,f,a=>a.team===f.team&&a.hp>0&&fighter(a)&&
        !a.hero&&!a.air&&a.id!==f.source,f.radius+1e-9);
    }

    _finale(e,c){
      const f={...c,...point(e),source:e.id,team:e.team,kind:'finale',targets:[],
        started:this.time,until:(this.tick+Math.round(c.delay*HZ))/HZ};
      if(e.bonesSpent){this._finaleEvent(f,e,'spent');return}
      this.finales.push(f);
      this._finaleEvent(f,e,'start');
    }

    _finaleEvent(f,e,mode,partner=null){
      f.mode=mode;
      if(mode!=='start'){f.done=true;f.resolved=this.time}
      if(partner){f.ally=partner.id;f.guide=partner.type}
      const amount=f.targets.reduce((n,t)=>n+t.damage,0),count=f.targets.length;
      this.ledger?.tactic?.(f,amount,count);
      if(!e||mode==='spent')return;
      const label={start:'留骨',stay:'留阵 · 保留碎骨',alone:'无人接应',lost:'傀皇倒下',
        burst:'留骨 · '+count+' 人',empty:'留骨 · 空爆'}[mode];
      this._effect('tactic',e,e,.85,1,{...point(f),side:f.team,finale:mode,
        partner:f.guide,ally:f.ally,label,amount,count});
    }

    _resolveFinale(f){
      if(f.done)return false;
      const e=this.get(f.source);
      if(!e||e.hp<=0){this._finaleEvent(f,e,'lost');return false}
      if(this.time<f.until)return true;
      if(near(e,f,f.radius+1e-9)){this._finaleEvent(f,e,'stay');return false}
      const a=this.finalePartner(f);
      if(!a){this._finaleEvent(f,e,'alone');return false}
      // A chain of enemy death effects can kill the caster during this loop.
      // Spend first so that death cannot trigger a second burst.
      e.bonesSpent=true;f.done=true;
      const targets=this._neighbors(f,t=>t.hp>0&&!t.building&&hostile(e.team,t)&&
        this.visible(e.team,t.x,t.y),f.radius+1e-9);
      this._effect('skill',e,e,.65,f.radius,{...point(f),tx:f.x,ty:f.y,kind:'storm',shattered:true,auto:true});
      for(const t of targets){
        if(t.hp<=0)continue;
        const damage=this._hit(e,t,physical,f.power);
        if(damage)f.targets.push({id:t.id,type:t.type,wild:!!t.wild,damage});
      }
      this._finaleEvent(f,e,f.targets.length?'burst':'empty',a);
      return false;
    }

    // Test the live segment, not the direction at cast time. Both sides
    // can rotate out. Never consult hidden orders to decide whether to cast.
    bulwarkLine(e,r,a,c){
      if(!e||e.hp<=0||e.team!==a.team||a.hero||a.air||a.hp<=0||!fighter(a)||
         !fighter(r)||r.team===a.team||r.hp<=0||affinity.unit(r).range<3||
         !near(e,a,c.radius+1e-9)||!this._canHit(r,e)||!this._canHit(r,a))return false;
      const x=a.x-r.x,y=a.y-r.y,h=e.x-r.x,k=e.y-r.y,d=x*x+y*y,p=x*h+y*k;
      return p>0&&p<d&&(x*k-y*h)**2<=c.width**2*d+1e-9;
    }

    bulwarkRescue(e,c,auto,foes=this.entities){
      return foes.some(r=>r.team===1-e.team&&fighter(r)&&r.hp>0&&affinity.unit(r).range>=3&&
        this.visible(e.team,r.x,r.y)&&near(e,r,this.attackRange(r)+c.radius+1)&&
        this.entities.some(a=>a.team===e.team&&(!auto||health(a)<=.65)&&
          near(r,a,this.attackRange(r)+a.radius+1e-9)&&this.bulwarkLine(e,r,a,c)));
    }

    bulwarkReady(e,s,foes){
      let n=0;
      for(const t of foes){
        if(t.team!==1-e.team||!fighter(t)||t.hp<=0||!near(e,t,s.radius+1e-9)||
           !this.visible(e.team,t.x,t.y))continue;
        if(t.hero||++n>=2||t.hp<=affinity.amount(s.parts,affinity.unit(t),t))return true;
      }
      return this.bulwarkRescue(e,s.bulwark,true,foes);
    }

    _bulwark(e,c){
      const ready=this.tick+Math.round(c.delay*HZ);
      const f={...c,kind:'bulwark',team:e.team,source:e.id,started:this.time,targets:[],
        ready:ready/HZ,until:(ready+c.duration*HZ)/HZ};
      this.bulwarks.push(f);
      this._bulwarkEvent(f,'start');
    }

    _bulwarkEvent(f,mode,r,a){
      const e=this.get(f.source),ok=mode==='cover';
      if(ok)f.targets.push({id:r.id,type:r.type,ally:a.id,guide:a.type,at:this.time});
      if(mode==='lost'||mode==='end'||f.targets.length>=f.cap)f.resolved=this.time;
      f.mode=mode;
      this.ledger?.tactic?.(f,0,+ok);
      if(!e||mode==='end'&&f.targets.length)return;
      const label={start:'担山 · 绕侧',cover:'替挡 '+f.targets.length+'/'+f.cap,lost:'玄武阵亡',end:'担山落空'}[mode];
      this._effect('tactic',e,r||e,.8,1,{...point(e),side:f.team,bulwark:mode,
        partner:a?.type,ally:a?.id,label,count:+ok,used:f.targets.length});
    }

    _bulwarkLive(f,dead){
      if(f.resolved!=null)return false;
      if(f.source===dead?.id||!(this.get(f.source)?.hp>0))this._bulwarkEvent(f,'lost');
      else if(this.time>=f.until)this._bulwarkEvent(f,'end');
      return f.resolved==null;
    }

    _bulwarkTarget(r,a){
      for(const f of this.bulwarks){
        if(f.team!==a.team||f.resolved!=null||this.time<f.ready||this.time>=f.until)continue;
        const e=this.get(f.source);
        if(this.bulwarkLine(e,r,a,f)&&this.visible(e.team,r.x,r.y)&&this.visible(r.team,e.x,e.y)){
          this._bulwarkEvent(f,'cover',r,a);
          return e;
        }
      }
      return a;
    }

    swoopWing(e,t,c){
      const r=d2(t,e);
      if(r<1e-10||r>(c.reach+1e-9)**2)return null;
      return this._neighbors(t,a=>{
        if(!packmate(e,a))return false;
        const q=d2(t,a);
        return q>1e-10&&(a.x-t.x)*(e.x-t.x)+(a.y-t.y)*(e.y-t.y)<=.5*Math.sqrt(q*r)+1e-9;
      },c.support+1e-9,1)[0]||null;
    }

    swoopTarget(e,s,auto=false,units=this.entities,steer=false){
      const ordered=!steer&&e.order.type==='attack'?e.order.target:0;
      const valid=t=>t.hp>0&&hostile(e.team,t)&&this.visible(e.team,t.x,t.y)&&
        !affinity.immune(s.parts,affinity.unit(t));
      if(!auto){
        const t=this.get(ordered);
        if(t&&near(e,t,s.radius+1e-9)&&valid(t))return t;
        return closest(units,e,valid,s.radius+1e-9);
      }
      const foes=units.filter(t=>t.team===1-e.team&&near(e,t,s.radius+s.spread+1e-9)&&valid(t));
      let best=null,score=-Infinity;
      for(const t of foes){
        if(!near(e,t,s.radius+1e-9)||!fighter(t)&&t.type!=='tower'&&t.type!=='base')continue;
        const group=foes.filter(v=>fighter(v)&&near(t,v,s.spread+1e-9)).length;
        const aa=fighter(t)&&affinity.unit(t).antiAir;
        const side=aa&&this.swoopWing(e,t,s.swoop);
        const kill=fighter(t)&&t.hp<=affinity.amount(s.parts,affinity.unit(t),t);
        if(!side&&!kill&&!t.hero&&group<2&&!t.building&&!(aa&&(health(e)<.48||near(e,t,3))))continue;
        if(t.id===ordered)return t;
        const value=Math.min(3,group)*4+(kill?4:0)+(side?6:aa?1:0)+(t.hero?2:0)-d2(t,e)/100;
        if(value>score){best=t;score=value}
      }
      return best;
    }

    _swoop(e,center,hits,c){
      const marked=hits.filter(t=>t.hp>0&&t.team===1-e.team&&affinity.unit(t).antiAir).map(t=>t.id);
      const f={...c,kind:'swoop',team:e.team,source:e.id,primary:center.id,marked,targets:[],
        started:this.time,until:(this.tick+Math.round(c.delay*HZ))/HZ};
      if(marked.length)this.swoops.push(f);
      this._swoopEvent(f,marked.length?'start':'empty');
    }

    _swoopEvent(f,mode,t=null,a=null){
      const e=this.get(f.source),ok=mode==='smoke';
      if(ok)f.targets.push({id:t.id,type:t.type,ally:a.id,guide:a.type});
      f.mode=mode;
      if(mode!=='start')f.resolved=this.time;
      const amount=ok?f.duration:0;
      this.ledger?.tactic?.(f,amount,+ok);
      if(!e||mode==='empty')return;
      const label={start:'熏目',smoke:'熏目 · 只能对地',lost:'神鸟阵亡',escape:'熏目落空'}[mode];
      this._effect('tactic',e,t||e,.85,1,{...point(t||e),side:f.team,swoop:mode,
        primary:f.primary,partner:a?.type,ally:a?.id,label,amount,count:+ok,used:f.targets.length});
    }

    _swoopStep(f){
      const e=this.get(f.source);
      if(!e||e.hp<=0){this._swoopEvent(f,'lost');return false}
      if(this.time<f.until)return true;
      for(const id of f.marked){
        const t=this.get(id);
        if(!t||t.hp<=0||!this.visible(f.team,t.x,t.y)||!t.burnTime||
           !t.burns?.some(b=>b.team===f.team&&b.element==='火'&&b.until>this.tick))continue;
        const a=this.swoopWing(e,t,f);
        if(!a)continue;
        t.smokeUntil=(this.tick+f.duration*HZ)/HZ;
        this._swoopEvent(f,'smoke',t,a);
        if(f.targets.length===f.cap)break;
      }
      if(!f.targets.length)this._swoopEvent(f,'escape');
      return false;
    }

    breachTarget(e,s,auto=false,units=this.entities,steer=false){
      const ordered=!steer&&e.order.type==='attack'?e.order.target:0;
      const valid=t=>t.hp>0&&hostile(e.team,t)&&this.visible(e.team,t.x,t.y)&&
        !affinity.immune(s.parts,affinity.unit(t));
      if(!auto){
        const t=this.get(ordered);
        if(t&&near(e,t,s.radius+1e-9)&&valid(t))return t;
        return closest(units,e,valid,s.radius+1e-9);
      }
      const foes=units.filter(t=>t.team===1-e.team&&near(e,t,s.radius+s.spread+1e-9)&&valid(t));
      let best=null,score=-Infinity;
      for(const t of foes){
        if(!near(e,t,s.radius+1e-9)||steer&&t.air)continue;
        const victims=foes.filter(a=>near(t,a,s.spread+1e-9));
        const troops=victims.filter(fighter);
        const assault=t.building&&(t.type==='tower'||t.type==='base'||t.hp<=35||
          this.entities.some(u=>packmate(e,u)&&near(t,u,t.radius+4)));
        const kill=fighter(t)&&t.hp<=affinity.amount(s.parts,affinity.unit(t),t);
        if(!assault&&!t.hero&&!kill&&troops.length<2&&
           !(fighter(t)&&(health(e)<.45||near(t,e,4)||this.entities.some(u=>packmate(e,u)&&near(u,t,4)))))continue;
        if(ordered===t.id)return t;
        const value=troops.length*4+(kill?2:0)+(t.hero?2:0)+(assault?4:0)-d2(e,t)/100;
        if(value>score){best=t;score=value}
      }
      return best;
    }

    _breach(e,t,c){
      const fort=!!t.building;
      const f={...c,kind:'breach',name:fort?'封垒':c.name,team:e.team,source:e.id,fort,
        started:this.time,ready:(this.tick+Math.round(c.delay*HZ))/HZ,until:(this.tick+c.duration*HZ)/HZ,
        primary:t.id,partner:t.type,targets:[],...point(t)};
      if(fort&&t.hp<=0){this._breachEvent(f,'gone',t);return}
      this.breaches.push(f);
      this._breachEvent(f,'start',t);
    }

    _breachEvent(f,mode,t,a=null){
      const e=this.get(f.source),lock=mode==='lock',proc=lock||mode==='delay';
      if(proc){
        f.targets.push({id:t.id,type:t.type,ally:a.id,guide:a.type});
        f.ally=a.id;f.guide=a.type;
      }
      f.mode=mode;
      f.done=mode!=='start'&&(mode!=='delay'||f.targets.length>=f.cap);
      if(f.done)f.resolved=this.time;
      const amount=lock?f.pause:proc?f.wait:0;
      this.ledger?.tactic?.(f,amount,proc?1:0);
      if(!e)return;
      const label={start:f.name,delay:'断援 · 缓攻',lock:'封垒 · 停修停火',lost:'重楼阵亡',
        gone:'目标已拆',expire:f.fort?'未能封垒':'断援结束'}[mode];
      const spot=proc?t:f;
      this._effect('tactic',e,proc?t:e,.8,1,{...point(spot),side:f.team,breach:mode,fort:f.fort,
        primary:f.primary,partner:a?.type,ally:a?.id,amount,count:+proc,used:f.targets.length,label});
    }

    _breachLive(f,dead=null){
      if(f.done)return false;
      const e=this.get(f.source),b=f.fort&&this.get(f.primary);
      const end=!e||e.hp<=0||e===dead?'lost':f.fort&&(!b||b.hp<=0||b===dead)?'gone':this.time>=f.until?'expire':null;
      if(end)this._breachEvent(f,end,b);
      return !end;
    }

    _stopRepair(a,t){
      if(!t.building||t.hp<=0||t.progress<1||!fighter(a)||a.air||a.hero)return;
      const f=this.breaches.find(b=>b.team===a.team&&b.fort&&b.primary===t.id&&
        this.time>=b.ready&&this._breachLive(b));
      if(!f)return;
      t.breachUntil=(this.tick+f.pause*HZ)/HZ;
      if(t.rivet)this._rivetEvent(t.rivet,'breach');
      if(t.damage)t.attackCd=Math.max(t.attackCd,f.pause);
      this._breachEvent(f,'lock',t,a);
    }

    _delayShot(t,a){
      if(!fighter(t)||t.air||!fighter(a)||a.air||a.hero)return false;
      const f=this.breaches.find(b=>!b.fort&&b.team===a.team&&this.time>=b.ready&&
        near(b,t,b.radius+1e-9)&&!b.targets.some(v=>v.id===t.id)&&this._breachLive(b));
      if(!f||!this.visible(a.team,t.x,t.y))return false;
      // No hit, aim change, charge expenditure or reset of the usual attack period.
      t.attackCd=f.wait;
      this._breachEvent(f,'delay',t,a);
      return true;
    }

    // A survivor keeps its own shadow. An execution can leave a nearby guard exposed.
    shadowTarget(e,t,c){
      if(!t||!fighter(t))return null;
      const enemy=a=>a.hp>0&&a.team===1-e.team&&fighter(a)&&!a.air&&this.visible(e.team,a.x,a.y);
      return enemy(t)?t:this._neighbors(t,enemy,c.reach+1e-9,1,a=>(a.moving?2:0)+Number(health(a)>=.4))[0]||null;
    }

    shadowAlly(e,spot,c){
      return this._neighbors(spot,a=>packmate(e,a),c.radius+1e-9,1)[0]||null;
    }

    pursuitReady(e,t,s){
      if(!t||!fighter(t))return false;
      if(health(t)<.4||t.hp<=affinity.amount(s.parts,affinity.unit(t),t)||health(e)<=.4)return true;
      const a=this.shadowTarget(e,t,s.pursuit);
      return !!(a&&this.shadowAlly(e,a,s.pursuit)&&(a.hero||a.moving||a.cd<=1.5||
        this.entities.some(b=>b!==a&&fighter(b)&&b.team===t.team&&b.hp>0&&
          near(a,b,s.pursuit.reach)&&this.visible(e.team,b.x,b.y))));
    }

    pursuitTarget(e,s,auto=false,units=this.entities,steer=false){
      const ordered=!steer&&e.order.type==='attack'?e.order.target:0;
      let best=null,value=-Infinity;
      for(const t of units){
        if(t.hp<=0||t.building||!hostile(e.team,t)||!near(t,e,s.radius+1e-9)||
          !this.visible(e.team,t.x,t.y)||affinity.immune(s.parts,affinity.unit(t)))continue;
        if(auto&&!this.pursuitReady(e,t,s))continue;
        if(t.id===ordered)return t;
        let score=-health(t);
        if(auto){
          const harm=affinity.amount(s.parts,affinity.unit(t),t)*(health(t)<.4?2:1);
          score+=(t.hp<=harm?6:0)+(t.hero?2:0)+(health(t)<.4?1:0);
        }
        if(score>value){best=t;value=score}
      }
      return best;
    }

    _pursuit(e,t,c){
      const a=this.shadowTarget(e,t,c);
      const f={...c,kind:'pursuit',team:e.team,source:e.id,primary:t.id,started:this.time,
        ready:(this.tick+Math.round(c.delay*HZ))/HZ,until:(this.tick+c.duration*HZ)/HZ,
        target:a?.id,partner:a?.type,mode:a?'start':'none',...point(a||t)};
      this.ledger?.tactic?.(f);
      if(!a)return;
      this.pursuits.push(f);
      this._effect('tactic',e,a,.75,1,{...point(f),side:e.team,pursuit:'start',primary:t.id,partner:a.type,label:'留影'});
    }

    _pursuitStep(f,dead=null){
      const e=this.get(f.source),t=this.get(f.target);
      let distance=0,from;
      if(!e||e.hp<=0||e===dead)f.mode='lost';
      else if(!t||t.hp<=0||t===dead)f.mode='gone';
      else if(!this.visible(e.team,t.x,t.y)||!near(e,t,f.limit+1e-9))f.mode='broken';
      else if(this.time>=f.until)f.mode=f.cover?'held':'alone';
      else{
        if(this.time<f.ready)return true;
        const a=this.shadowAlly(e,f,f);
        if(a)f.cover=true;
        if(!a||d2(f,t)<(f.step-1e-9)**2)return true;
        f.ally=a.id;f.guide=a.type;
        from=point(t);
        // The collision-aware shove walks back toward the fixed footprint.
        // Never cross its centre, add charge distance or replace the unit's orders.
        const behind={x:2*t.x-f.x,y:2*t.y-f.y};
        distance=this._shove(behind,t,Math.min(f.distance,Math.sqrt(d2(f,t))));
        f.mode=distance?'return':'blocked';
      }
      f.resolved=this.time;
      this.ledger?.tactic?.(f,distance,distance?1:0);
      if(e){
        const label={gone:'留影目标阵亡',lost:'天鸢阵亡',broken:'留影脱离',held:'留影结束',
          alone:'无人踩影',blocked:'回拉受阻',return:'踩影回拉'}[f.mode];
        const at=from?t:f;
        this._effect('tactic',e,from?t:e,.7,1,{...point(at),side:f.team,pursuit:f.mode,
          primary:f.primary,marked:f.target,ally:f.ally,partner:f.guide,amount:distance,from,label});
      }
      return false;
    }

    // 借歌 borrows time, never erases it. Only the centre of Q travels.
    wakePartner(e,t,s){
      if(!t)return null;
      return this._neighbors(t,a=>a.team===e.team&&fighter(a)&&!a.hero&&!a.air&&a.hp>0,s.wake.radius+1e-9,1)[0]||null;
    }

    wakeTarget(e,s,auto=false,units=this.entities,steer=false){
      const reach=s.radius+1e-9,spread=s.spread+1e-9;
      const enemies=units.filter(t=>t.hp>0&&hostile(e.team,t)&&near(e,t,reach+spread)&&
        this.visible(e.team,t.x,t.y)&&!affinity.immune(s.parts,affinity.unit(t)));
      const id=!steer&&e.order.type==='attack'?e.order.target:0;
      if(!auto)return enemies.find(t=>t.id===id&&near(e,t,reach))||closest(enemies,e,()=>true,reach);
      let pick=null,best=-Infinity;
      for(const t of enemies){
        if(!near(e,t,reach)||t.wild||(!fighter(t)&&!['base','tower'].includes(t.type)))continue;
        const support=this.wakePartner(e,t,s);
        const group=enemies.filter(a=>fighter(a)&&near(t,a,spread)).length;
        const finish=t.hp<=affinity.amount(s.parts,affinity.unit(t),t)*(t.building?.5:1);
        if(!support&&!finish&&!t.hero&&health(e)>.4&&group<2)continue;
        if(t.id===id)return t;
        const score=group*5+(support?5:0)+(t.hero?3:0)+(finish?2:0)-d2(e,t)/(reach*reach);
        if(score>best){best=score;pick=t}
      }
      return pick;
    }

    _wake(e,t,s){
      const a=this.wakePartner(e,t,s),c=s.wake;
      const f={kind:'wake',name:c.name,team:e.team,source:e.id,primary:t.id,started:this.time,
        ready:(this.tick+c.delay*HZ)/HZ,until:(this.tick+c.duration*HZ)/HZ,
        mode:a?'start':'alone',ally:a?.id,partner:a?.type};
      this.ledger?.tactic?.(f);
      if(!a)return;
      e.wake=f;
      this.wakes.push(f);
      this._effect('tactic',e,a,.8,1,{...point(a),side:e.team,wake:'start',ally:a.id,partner:a.type,label:'借歌起调'});
    }

    _endWake(f,mode,targets=[]){
      const e=this.get(f.source),a=this.get(f.ally);
      f.mode=mode;
      f.resolved=this.time;
      const amount=targets.reduce((n,t)=>n+t.amount,0);
      if(e){
        e.wake=null;
        const center=a||e;
        this._effect('tactic',e,center,.85,1,{...point(center),side:f.team,wake:mode,
          ally:f.ally,partner:f.partner,amount,count:targets.length,used:f.extra,label:mode==='sung'?'接唱 +'+amount:mode==='expire'?'借歌结束':'借歌中断'});
      }
      this.ledger?.tactic?.({...f,targets},amount,targets.length);
      this.wakes=this.wakes.filter(w=>w!==f);
    }

    wakeSinger(e){
      const f=e.wake;
      if(!f||this.time>=f.until||e.hp<=0)return null;
      const a=this.get(f.ally);
      return a&&a.hp>0&&!a.hero?a:null;
    }

    songDelay(e){
      return this.wakeSinger(e)?Math.max(0,e.wake.ready-this.time):e.cd;
    }

    songReady(e,s){
      const a=this.wakeSinger(e);
      if(!a||this.songDelay(e)>0)return false;
      const hurt=this.entities.filter(t=>t.team===e.team&&!t.building&&t.hp>0&&t.hp<t.maxHp&&near(a,t,s.radius+1e-9));
      return hurt.some(t=>fighter(t)&&health(t)<=.45)||
        hurt.reduce((n,t)=>n+Math.min(s.power,t.maxHp-t.hp),0)>=s.power*(e.cd>0?1.6:.8);
    }

    thunderReady(e,s,units=this.entities){
      const troops=units.filter(t=>t.team===1-e.team&&fighter(t)&&t.hp>0&&
        near(e,t,s.radius+1e-9)&&this.visible(e.team,t.x,t.y));
      if(!troops.length)return false;
      if(troops.length>1||health(e)<=.5||troops[0].hero)return true;
      const t=troops[0];
      if(!t.air&&this._thunderRing(t,e.team,t.id,s.thunder,units).length)return true;
      const pack=this.orderTargets(e,s.branch).troops.filter(a=>a!==e&&a.surgeTime<=.5);
      return pack.length>=2||pack.length>0&&health(t)<.5;
    }

    _thunderRing(origin,team,primary,c,units=this.entities){
      return units.filter(t=>t.team===1-team&&fighter(t)&&!t.air&&t.hp>0&&t.id!==primary&&
        near(t,origin,c.radius+1e-9)&&this.visible(team,t.x,t.y)&&this._line(origin,t))
        .sort((a,b)=>d2(origin,a)-d2(origin,b)||a.id-b.id).slice(0,c.limit);
    }

    thunderTarget(e,s,units=this.entities,steer=false){
      const c=s.thunder,ordered=!steer&&e.order.type==='attack'?e.order.target:null;
      let best=null,high=-1;
      for(const t of units){
        if(t.team!==1-e.team||!fighter(t)||t.air||t.hp<=0||!near(e,t,s.radius+1e-9)||
           !this.visible(e.team,t.x,t.y))continue;
        if(t.id===ordered)return t;
        // When two centers cover the same number of soldiers, prefer
        // throwing the front rank into the king's pack. Don't save a
        // wounded target by pushing it away from the hunters.
        const group=this._thunderRing(t,e.team,t.id,c,units);
        let angle=0;
        for(const a of group){
          const projection=(e.x-a.x)*(a.x-t.x)+(e.y-a.y)*(a.y-t.y);
          if(projection>0)angle++;
          else if(health(a)<.5)angle--;
        }
        const score=16*group.length+2*angle+(t.hero?1:0)-d2(e,t)/(s.radius*s.radius);
        if(!best||score>high||score===high&&t.id<best.id){best=t;high=score}
      }
      return best;
    }

    _thunder(e,t,c){
      const f={...c,source:e.id,team:e.team,kind:'thunder',primary:t?.id,
        started:this.time,until:(this.tick+Math.round(c.delay*HZ))/HZ,targets:[],
        mode:t?'start':'none',...point(t||e)};
      this.ledger?.tactic?.(f);
      if(t)this.thunders.push(f);
      this._effect('tactic',e,t||e,.7,1,{...point(f),side:e.team,thunder:f.mode,
        primary:t?.id,label:t?'分群':'无地面战兵'});
    }

    _thunderStep(f){
      const e=this.get(f.source);
      if(!e||e.hp<=0)f.mode='lost';
      else if(this.time<f.until)return true;
      else{
        // Freeze the target list before moving any body. Apply outside first
        // so that a file of soldiers can move into the space just vacated.
        const group=this._thunderRing(f,f.team,f.primary,f).reverse();
        for(const a of group){
          const from=point(a),distance=this._shove(f,a,f.distance);
          f.targets.push({id:a.id,type:a.type,distance});
          if(distance)this._effect('tactic',e,a,.62,1,{...point(a),from,side:e.team,
            thunder:'push',primary:f.primary,partner:a.id,amount:distance,label:'震离'});
        }
        f.mode=f.targets.some(a=>a.distance)?'split':group.length?'blocked':'miss';
      }
      const moved=f.targets.filter(a=>a.distance);
      if(e)this._effect('tactic',e,e,.7,1,{...point(f),side:f.team,thunder:f.mode,
        primary:f.primary,count:moved.length,label:({split:'分群 ×'+moved.length,
          blocked:'分群受阻',miss:'分群落空',lost:'分群中断'})[f.mode]});
      this.ledger?.tactic?.(f,moved.reduce((sum,a)=>sum+a.distance,0),moved.length);
      return false;
    }
    _ember(e,t,spec){
      if(t.hp<=0||t.team!==1-e.team)return;
      t.emberUntil=(this.tick+spec.duration*HZ)/HZ;
      t.emberSource=e.id;
      this.ledger?.ember?.(e,t);
      this._effect('tactic',e,t,.65,1,{...point(t),side:e.team,ember:'mark',label:'火引'});
    }

    // A fixed line, never a homing attack. The mark grants distance, not sight.
    skyLine(e,t,c){
      const dx=t.x-e.x,dy=t.y-e.y,d=Math.hypot(dx,dy);
      const guide=d<1e-6?'':t.beaconTime>0?'破云':t.emberUntil>this.time?'火引':'';
      const extra=guide?c.extend/d:0;
      return {...point(e),ux:t.x,uy:t.y,ex:t.x+dx*extra,ey:t.y+dy*extra,guide,team:e.team};
    }

    _skyTargets(f,c,units=this.entities){
      const end={x:f.ex,y:f.ey},point={x:f.ux,y:f.uy};
      return units.filter(t=>t.team===1-f.team&&fighter(t)&&t.hp>0&&
        this._onMoonLine(f,end,t,c.width)&&this.visible(f.team,t.x,t.y)&&this.attackRange(t)>c.cap)
        .sort((a,b)=>d2(a,point)-d2(b,point)||a.id-b.id).slice(0,c.limit);
    }

    // Forecast only visible protection. Do not consult enemy research or
    // off-screen units when deciding whether to spend Q or an early E.

    lavaAim(e,s,t){
      if(!t||t.team!==1-e.team||t.hp<=0||t.air||!fighter(t)&&!t.building||
         near(e,t,s.radius+1e-9)||!near(e,t,s.lava.reach+1e-9)||!this.visible(e.team,t.x,t.y))return null;
      const r=Math.sqrt(d2(e,t));
      return {...point(t),nx:(t.x-e.x)/r,ny:(t.y-e.y)/r,primary:t.id,partner:t.type,fort:!!t.building,
        half:s.lava.half,depth:s.lava.depth};
    }

    lavaPin(e,s){
      return e.order.type==='attack'?this.lavaAim(e,s,this.get(e.order.target)):null;
    }

    // The long axis crosses the firing line. Check the unit's centre,
    // independent of the side from which it enters the cut.
    inLava(f,t){
      const x=t.x-f.x,y=t.y-f.y;
      return Math.abs(x*f.nx+y*f.ny)<=f.depth+1e-9&&Math.abs(y*f.nx-x*f.ny)<=f.half+1e-9;
    }

    lavaChoice(e,s,units=this.entities,steer=false){
      if(e.order.type==='move')return null;
      const pin=this.lavaPin(e,s),foes=units.filter(t=>t.team===1-e.team&&t.hp>0&&fighter(t)&&
        near(e,t,s.lava.reach+1e-9)&&this.visible(e.team,t.x,t.y));
      const nearMe=foes.filter(t=>near(e,t,s.radius+1e-9));
      if(nearMe.length>=2||nearMe.some(t=>t.hero||health(e)<.45||
         t.hp<=this._judgeDamage(e,t,affinity.amount(s.parts,affinity.unit(t),t)))){
        if(!pin)return {local:true};
        const t=steer&&nearMe.find(x=>this._canHit(e,x));
        return t?{target:t.id,local:true}:null;
      }
      if(!steer&&!pin||health(e)<.3)return null;
      let best=null,score=0;
      const ground=foes.filter(t=>!t.air);
      for(const t of steer?ground:[this.get(pin.primary)]){
        const f=this.lavaAim(e,s,t);
        if(!f)continue;
        const group=ground.filter(a=>this.inLava(f,a));
        const pinned=group.filter(a=>a.rootTime>s.lava.delay||a.slowTime>s.lava.delay);
        if(group.length<2&&!pinned.length)continue;
        if(!this.entities.some(a=>packmate(e,a)&&near(a,f,Math.max(4,this.attackRange(a)+.5))))continue;
        const value=group.length+pinned.length+.5*group.filter(a=>a.hero).length;
        if(value>score){best={target:t.id};score=value}
      }
      return best;
    }

    _lavaEvent(e,f,mode,hits=[]){
      f.mode=mode;
      if(mode!=='start'&&mode!=='hit')f.resolved=this.time;
      const amount=hits.reduce((n,t)=>n+t.amount,0);
      this.ledger?.tactic?.(f,amount,hits.length);
      const label={start:'截流 · 预警',local:'近身焚天',hit:'踏火 ×'+hits.length,lost:'猿尊阵亡',miss:'避开截流'}[mode];
      if(label)this._effect('tactic',e,f,.65,1,{...point(f),side:e.team,lava:mode,primary:f.primary,
        partner:f.partner,fort:f.fort,amount,targets:hits.map(t=>({...t})),label});
    }

    _lavaCast(e,s,aim,hits){
      const c=s.lava,now=this.tick;
      const f={kind:'lava',name:c.name,source:e.id,team:e.team,started:this.time,
        until:this.time,targets:hits,...(aim||point(e))};
      if(!aim){this._lavaEvent(e,f,'local',hits);return}
      f.ready=(now+Math.round(c.delay*HZ))/HZ;
      f.until=(now+Math.round((c.delay+c.duration)*HZ))/HZ;
      f.touched=[];
      this.lavaCuts.push(f);
      this._lavaEvent(e,f,'start');
    }

    _lavaStep(f){
      const e=this.get(f.source);
      if(f.done||!e||e.hp<=0)return false;
      if(this.time>=f.until){
        this._lavaEvent(e,f,f.targets.length?'end':'miss');
        return false;
      }
      if(this.time<f.ready)return true;
      const s=this._defs(e.team)[e.type].advanced,hits=[],affected=[];
      for(const t of this.entities){
        if(t.team!==1-f.team||t.hp<=0||t.air||t.building||!this.inLava(f,t)||
           f.touched.includes(t.id)||!this.visible(f.team,t.x,t.y))continue;
        // An intercepted strike also spends that unit's single exposure.
        f.touched.push(t.id);
        const before=t.hp;
        this._hit(e,t,s.parts,s.lava.scale);
        if(t.hp>=before)continue;
        hits.push({id:t.id,type:t.type,amount:before-t.hp,late:this.time>f.ready});
        if(t.hp>0)affected.push(t);
      }
      if(hits.length){
        f.targets.push(...hits);
        this._signature(e,s.signature,f,affected);
        this._lavaEvent(e,f,'hit',hits);
      }
      return true;
    }

    _ramEnabled(s){return !!s.ram}

    ramAim(e,s,t){
      if(!t||t.hp<=0||t.team!==1-e.team||(!t.building&&!fighter(t))||t.air||
         near(e,t,s.radius+1e-9)||!near(e,t,s.ram.reach+1e-9)||!this.visible(e.team,t.x,t.y))return null;
      const r=Math.sqrt(d2(e,t)),n=Math.min(s.ram.travel,r-t.radius-e.radius-.12);
      if(n<=0)return null;
      return {x:e.x+(t.x-e.x)*n/r,y:e.y+(t.y-e.y)*n/r,primary:t.id,partner:t.type,fort:!!t.building};
    }

    ramPin(e,s){
      return e.order.type==='attack'?this.ramAim(e,s,this.get(e.order.target)):null;
    }

    // Auto uses the player's actual order. A bot may first issue its own
    // visible attack order, but never change a move or pull a lone frontliner.
    ramChoice(e,s,units=this.entities,steer=false){
      if(e.order.type==='move'||e.ram)return null;
      const pin=this.ramPin(e,s),foes=units.filter(t=>t.hp>0&&t.team===1-e.team&&
        (fighter(t)||t.building)&&near(e,t,s.ram.reach+1e-9)&&this.visible(e.team,t.x,t.y));
      const local=foes.filter(t=>!t.building&&near(e,t,s.radius+1e-9));
      if(local.length>1||local.some(t=>t.hero||health(e)<.45||
         t.hp<=this._judgeDamage(e,t,affinity.amount(s.parts,affinity.unit(t),t)))){
        if(!pin)return {local:true};
        if(steer){
          const t=local.find(a=>this._canHit(e,a));
          if(t)return {local:true,target:t.id};
        }
        return null;
      }
      if(e.rootTime||health(e)<.45||!steer&&!pin||
         !this.entities.some(a=>packmate(e,a)&&near(e,a,5+1e-9)))return null;
      let best=null,high=0;
      for(const t of foes){
        if(!steer&&pin.primary!==t.id||!this._canHit(e,t))continue;
        const p=this.ramAim(e,s,t);
        if(!p||!this._line(e,p))continue;
        const r=Math.sqrt(d2(e,p));
        const blocked=foes.some(a=>!a.building&&!a.air&&a!==t&&
          this._onMoonLine(e,p,a,e.radius+a.radius)&&!near(a,p,s.ram.radius));
        if(blocked)continue;
        const count=foes.filter(a=>!a.air&&!a.building&&near(a,p,s.ram.radius)).length;
        const key=t.building?['base','tower','depot'].includes(t.type)?5:0:
          t.hero||t.type==='mage'||t.type==='sage'||t.type==='heavy'?3:0;
        if(!key&&count<2)continue;
        // A distant straggler may already be covered by ordinary shooters.
        // Count only primary hits that can plausibly land before the slam.
        if(!t.building&&count===1){
          let covered=0;
          for(const a of this.entities){
            if(!packmate(e,a)||this._front(a)||a.order.type==='move'||!this._canHit(a,t)||
               !near(a,t,this.attackRange(a)+t.radius+1e-9)||
               a.attackCd>s.ram.delay+r/s.ram.speed||
               (a.order.type==='attack'?a.order.target:a.focus)!==t.id)continue;
            covered+=this._judgeDamage(a,t,a.damage*affinity.scale(affinity.unit(a),t)*(a.weakTime>0?.8:1));
          }
          if(covered>=t.hp)continue;
        }
        const score=key+count*2-.1*r;
        if(score>high){high=score;best={target:t.id,aim:p}}
      }
      return best;
    }

    _startRam(e,s,aim){
      const c=s.ram,ready=this.tick+Math.round(c.delay*HZ);
      const f=e.ram={kind:'ram',name:c.name,team:e.team,source:e.id,...aim,from:point(e),
        started:this.time,ready:ready/HZ,until:(ready+Math.ceil(c.travel*HZ/c.speed))/HZ,
        radius:c.radius,speed:c.speed,mode:'start',targets:[],extra:0};
      e.route=null;e.moving=false;
      this._face(e,aim);
      this._ramEvent(e,f);
    }

    _ramEvent(e,f,amount=0){
      const mode=f.mode;
      if(mode!=='start')f.resolved=this.time;
      this.ledger?.tactic?.(f,amount,f.targets.length);
      const label={start:'冲关蓄力',local:'原地震击',impact:'冲关落锤',block:'遇阻落锤',
        root:'定身断冲',cancel:'取消冲关',lost:'神将阵亡'}[mode];
      this._effect('tactic',e,e,.75,1,{...point(e),side:e.team,ram:mode,primary:f.primary,
        partner:f.partner,fort:f.fort,amount,targets:f.targets.map(t=>({...t})),distance:f.extra,label});
    }

    _endRam(e,mode){
      const f=e.ram;
      e.ram=null;e.route=null;e.moving=false;
      f.mode=mode;f.extra=Math.round(Math.sqrt(d2(f.from,e))*100)/100;
      let sum=0;
      if(mode==='impact'||mode==='block'){
        const s=this._defs(e.team)[e.type].advanced,affected=[];
        for(const t of this.entities){
          if(t.hp<=0||t.air||t.building||!hostile(e.team,t)||!near(e,t,f.radius+1e-9)||!this.visible(e.team,t.x,t.y))continue;
          const before=t.hp,n=this._hit(e,t,s.parts);
          if(n&&t.hp<before){
            sum+=n;f.targets.push({id:t.id,type:t.type,amount:n});
            if(t.hp>0)affected.push(t);
          }
        }
        this._signature(e,s.signature,e,affected);
        this._effect('skill',e,e,.65,f.radius,{...point(e),kind:'storm',shattered:true,auto:true});
      }
      this._ramEvent(e,f,sum);
    }

    _ramStep(e){
      const f=e.ram;
      if(e.rootTime>0)return this._endRam(e,'root');
      if(this.time<f.ready)return;
      const r=Math.sqrt(d2(e,f)),step=Math.min(r,f.speed*DT);
      // Walk a fixed heading in sub-tile increments. Friendly troops yield.
      // Hidden bodies stop motion but do not become targets or reveal their ids.
      const n=Math.ceil(step/.1);
      for(let i=0;i<n;i++){
        const left=Math.sqrt(d2(e,f)),k=Math.min(1,step/n/left);
        const dx=(f.x-e.x)*k,dy=(f.y-e.y)*k,p={x:e.x+dx,y:e.y+dy};
        if(!this._canOffset(e,dx,dy)||!this._line(e,p)||this.entities.some(t=>t.hp>0&&
           !t.air&&!t.building&&hostile(e.team,t)&&d2(p,t)<(e.radius+t.radius)**2&&d2(p,t)<d2(e,t)))
          return this._endRam(e,'block');
        e.x=p.x;e.y=p.y;e.moving=true;
      }
      if(r<=step+1e-9||this.time>=f.until)this._endRam(e,'impact');
    }

    chiselTarget(e,s,auto=false){
      const pin=e.order.type==='attack'&&e.order.target;
      let best=null;
      for(const t of this.entities){
        if(t.hp<=0||!hostile(e.team,t))continue;
        // Buildings occupy more than one tile. Do not strand a melee
        // attacker at a legal basic-attack position outside Q reach.
        const reach=t.building?Math.max(s.radius,this.attackRange(e)+t.radius):s.radius;
        if(!near(e,t,reach+1e-9)||!this.visible(e.team,t.x,t.y))continue;
        if(auto&&!t.building){
          if(!fighter(t)&&!(t.wild&&(t.id===pin||this.get(t.focus)?.team===e.team||
             this.get(t.provokedBy)?.team===e.team&&this.time-t.lastHurt<4)))continue;
          if(t.hp>this._judgeDamage(e,t,affinity.amount(s.parts,affinity.unit(t),t)*.5))continue;
        }
        if(t.id===pin)return t;
        if(!best||t.building&&!best.building||!!t.building===!!best.building&&d2(e,t)<d2(e,best))best=t;
      }
      return best;
    }

    // The second E spends only the caster's own ward. Its recipients
    // are determined by position at release, not the initial group.
    lotusTargets(e){
      const f=e.lotus;
      if(!f||this.time>=f.until||!f.extra)return [];
      const c=this._defs(e.team).titan.advanced.lotus;
      const allies=this.entities.filter(a=>packmate(e,a)&&a.hp<a.maxHp&&near(e,a,c.range+1e-9));
      allies.sort((a,b)=>health(a)-health(b)||d2(e,a)-d2(e,b)||a.id-b.id);
      let left=f.extra;
      const result=[];
      for(const a of allies.slice(0,2)){
        const amount=Math.min(left,c.each,a.maxHp-a.hp);
        if(amount>0)result.push({id:a.id,type:a.type,amount});
        left-=amount;
      }
      return result;
    }

    lotusReady(e,s,foes=this.entities){
      const f=e.lotus;
      if(f){
        if(this.time<f.ready||!f.extra)return false;
        const best=this.lotusTargets(e);
        if(!best.length)return false;
        const first=this.get(best[0].id);
        return f.until-this.time<=.9 || health(first)<=.4&&best[0].amount>=12&&health(e)>.22 ||
          f.extra===s.lotus.cap&&best.length===2&&health(e)>.5;
      }
      const troops=this.entities.filter(a=>a.team===e.team&&a.hp>0&&fighter(a)&&near(e,a,s.radius+1e-9));
      // Respond to a visible weapon in reach or an ally already in contact.
      return foes.some(t=>t.team===1-e.team&&t.hp>0&&t.damage&&t.progress===1&&t.type!=='worker'&&
        near(e,t,s.radius+11)&&this.visible(e.team,t.x,t.y)&&troops.some(a=>
          (a.guardTime<=.5||a.guard<s.power)&&this._canHit(t,a)&&
          near(t,a,this.attackRange(t)+a.radius+.45)&&(a===e||a.hp<a.maxHp||a.focus)));
    }

    _lotusEvent(e,mode){
      const f=e.lotus;
      f.mode=mode;
      if(mode!=='start'&&mode!=='fill')f.resolved=this.time;
      const amount=f.targets.reduce((n,t)=>n+t.amount,0);
      this.ledger?.tactic?.(f,amount,f.targets.length);
      if(mode!=='fill'){
        const label={start:'金身 · 蓄莲',release:'还愿 +'+amount,break:'金身被破',lost:'明王阵亡',end:'金身守满'}[mode];
        this._effect('tactic',e,e,.72,1,{...point(e),side:e.team,lotus:mode,label,
          amount,stored:f.extra,targets:f.targets.map(x=>({...x}))});
      }
      if(f.resolved!=null)e.lotus=null;
    }

    _lotusStart(e,s){
      const c=s.lotus;
      e.lotus={kind:'lotus',name:c.name,team:e.team,source:e.id,started:this.time,
        ready:(this.tick+Math.round(c.delay*HZ))/HZ,until:(this.tick+Math.round(s.duration*HZ))/HZ,
        power:s.power,cap:c.cap,extra:0,targets:[]};
      this._lotusEvent(e,'start');
    }

    _lotusRelease(e,s,auto){
      const f=e.lotus;
      if(this.time>=f.until||!e.guardTime||e.guard!==f.power)return '金身已结束';
      if(this.time<f.ready)return '金身起势中';
      if(!f.extra)return '尚未挡下敌军伤害';
      if(auto&&!this.lotusReady(e,s))return '等待救援时机';
      const targets=this.lotusTargets(e);
      if(!targets.length)return '靠近受伤的普通地面战兵再还愿';
      e.guardTime=e.guard=0;
      for(const hit of targets)this._heal(this.get(hit.id),hit.amount,e);
      f.targets=targets;
      this._lotusEvent(e,'release');
      return '';
    }

    _lotusGuard(e,c){
      const allies=this.entities.filter(a=>a!==e&&a.team===e.team&&a.hp>0&&!a.building&&
        near(e,a,c.range+1e-9)&&(!a.guardTime||a.guard<=c.power));
      const priority=a=>a.type==='worker'?0:a.hero?1:2;
      allies.sort((a,b)=>priority(b)-priority(a)||health(a)-health(b)||d2(e,a)-d2(e,b)||a.id-b.id);
      this._guard(e,c);
      const a=allies[0];
      if(!a||!this._guard(a,c))return;
      // One living trainee per ward, no credit for refreshing it in safety.
      a.lotusAid=e.level<4&&!a.hero&&fighter(a)&&!(e.petals>=c.limit)?
        {source:e.id,until:this.tick+c.duration*HZ}:null;
    }

    _lotusAid(enemy,t,penetration){
      const ward=t.lotusAid;
      if(t.hp<=0||t.hero||this.tick>=ward.until||!t.guardTime||t.guard!==.25){
        t.lotusAid=null;return;
      }
      if(penetration>=1||enemy.team!==1-t.team||!enemy.type||enemy.type==='worker')return;
      t.lotusAid=null;
      const e=this.get(ward.source);
      if(!e||e.hp<=0||e.level>=4||e.team!==t.team)return;
      const c=this._defs(e.team).titan.petals;
      if(e.petals>=c.limit)return;
      e.petals=(e.petals||0)+1;
      this._xp(e,c.xp);
      this._effect('combo',e,t,.7,1,{...point(t),side:e.team,lotus:'aid',amount:c.xp,label:'护众 +'+c.xp+' 经验'});
    }

    _brunt(e,t,hit){
      const c=this._defs(t.team).titan.brunt;
      if(!c||t.level>=4||t.hp<=0||e.team!==1-t.team||!(e.building||fighter(e))||
         (t.brunt||0)>=c.step*c.limit||
         !this.entities.some(a=>packmate(t,a)&&!this._front(a)&&near(t,a,c.range+1e-9)))return;
      const prev=t.brunt||0;
      t.brunt=Math.min(c.limit*c.step,prev+hit);
      const n=Math.floor(t.brunt/c.step)-Math.floor(prev/c.step);
      if(!n)return;
      this._xp(t,n*c.xp);
      this._effect('combo',t,t,.8,1,{side:t.team,brunt:n*c.xp,label:'承锋 +'+n*c.xp+'经验'});
    }

    _judgeDamage(observer,t,raw){
      const d=affinity.unit(t);
      if(t.guardTime>0)raw*=1-t.guard;
      if(d.attack==='shell')raw*=.75;
      if(d.attack==='wall'&&this.entities.some(a=>a!==t&&a.team===t.team&&a.type===t.type&&
         a.hp>0&&near(a,t,2.4)&&this.visible(observer.team,a.x,a.y)))raw*=.8;
      return Math.round(raw);
    }

    // Ignore immune targets before ranking the remaining health ratios.
    docketTarget(e,s,auto=false){
      let best=null;
      for(const t of this.entities){
        if(t.hp<=0||t.building||!hostile(e.team,t)||!near(e,t,s.radius+1e-9)||
           !this.visible(e.team,t.x,t.y)||affinity.immune(s.parts,affinity.unit(t)))continue;
        if(auto&&!fighter(t)&&!(t.wild&&(e.order.type==='attack'&&e.order.target===t.id||
           this.get(t.focus)?.team===e.team||this.get(t.provokedBy)?.team===e.team&&this.time-t.lastHurt<4)))continue;
        if(!best||fighter(t)&&!fighter(best)||fighter(t)===fighter(best)&&health(t)<health(best))best=t;
      }
      if(best&&auto&&health(best)>=.4&&best.hp>this._judgeDamage(e,best,affinity.amount(s.parts,affinity.unit(best),best)))return null;
      return best;
    }

    _edictEnabled(s){return !!s.edict}

    edictSupport(e,t){
      const s=this._defs(e.team)[e.type].advanced;
      const called=this.orderTargets(e,s.branch).troops;
      return this.entities.filter(a=>a.team===e.team&&fighter(a)&&!a.hero&&a.hp>0&&
        a.attackCd<s.edict.duration+(called.includes(a)?.6:0)&&
        a.order.type!=='move'&&this._canHit(a,t)&&near(a,t,this.attackRange(a)+t.radius+
          (a.rootTime||a.order.type==='hold'?0:Math.min(1.5,this.moveSpeed(a)))+1e-9));
    }

    edictTarget(e,s,auto=false,units=this.entities,steer=false){
      const pinned=!steer&&e.order.type==='attack'&&e.order.target;
      let best=null,high=-Infinity;
      for(const t of units){
        if(t.hp<=0||t.building||!hostile(e.team,t)||!near(e,t,s.radius+1e-9)||
           !this.visible(e.team,t.x,t.y)||affinity.immune(s.parts,affinity.unit(t)))continue;
        if(!auto&&t.id===pinned)return t;
        if(!fighter(t)){
          if(!auto&&!best)best=t;
          continue;
        }
        const wounded=health(t)<.4;
        const first=this._judgeDamage(e,t,affinity.amount(s.parts,affinity.unit(t),t)*(wounded?2:s.edict.first));
        const finish=t.hp<=first;
        const helpers=finish||wounded?[]:this.edictSupport(e,t);
        // A mark is wasted when the next two ordinary attacks would
        // already finish the target, even before the follow-up can land.
        const pair=helpers.length>=2&&t.hp>first+helpers.sort((a,b)=>a.attackCd-b.attackCd||a.id-b.id)
          .slice(0,2).reduce((n,a)=>n+this._judgeDamage(e,t,a.damage*(a.weakTime>0?.8:1)*
            affinity.scale(affinity.unit(a),t)),0);
        if(auto&&!(finish||wounded||pair))continue;
        const key=t.hero?12:t.type==='mage'||t.type==='sage'||t.type==='seeker'?4:0;
        const score=(finish?18:wounded?13:pair?9:0)+key+(pair?Math.min(4,t.hp/90):-health(t))-d2(e,t)*.003;
        if(score>high){high=score;best=t}
      }
      return best;
    }

    _beginEdict(e,t,s,hit){
      const c=s.edict;
      const f={...c,kind:'edict',source:e.id,team:e.team,primary:t.id,partner:t.type,
        targets:[],started:this.time,ready:this.tick+Math.round(c.delay*HZ),
        until:(this.tick+Math.round(c.duration*HZ))/HZ,extra:hit.first};
      const group=this._neighbors(point(t),v=>v.team===1-e.team&&fighter(v)&&v.hp>0&&
        this.visible(e.team,v.x,v.y),3+1e-9,3);
      this._signature(e,{...s.signature,scope:'hits'},t,group);
      if(!hit.connected||!fighter(t)||hit.finish||t.hp<=0){
        this._edictEvent(f,!hit.connected?'shield':!fighter(t)?'other':hit.finish?'finish':'early',e,t);
        return;
      }
      this.edicts.push(f);
      this._edictEvent(f,'start',e,t);
    }

    _edictEvent(f,mode,e,t,amount=0){
      f.mode=mode;f.done=mode!=='start'&&mode!=='sign';
      if(f.done)f.resolved=this.time;
      const count=f.targets.length;
      this.ledger?.tactic?.(f,amount,mode==='sign'?1:0);
      // Never use a hidden target's current coordinates for a cue.
      if(!e)return;
      const spot=t&&this.visible(f.team,t.x,t.y)?t:e;
      const label={start:'勾名',sign:'落笔 '+count+'/2',collect:'合判 '+amount,finish:'生死簿 · 收残',
        other:'生死簿',early:'首击击败',shield:'代劫',down:'目标已倒',lost:'大判阵亡',
        fog:'勾名失察',range:'脱离勾名',expire:'勾名到期'}[mode];
      this._effect('tactic',e,spot,.75,1,{...point(spot),side:f.team,label,edict:mode,primary:f.primary,
        partner:f.partner,first:f.extra,amount,targets:f.targets.map(a=>({...a}))});
    }

    _edictStep(f){
      if(f.done)return false;
      const e=this.get(f.source),t=this.get(f.primary);
      const end=!e||e.hp<=0?'lost':!t||t.hp<=0?'down':this.time>=f.until?'expire':
        !this.visible(f.team,t.x,t.y)?'fog':!near(e,t,f.limit+1e-9)?'range':null;
      if(end){this._edictEvent(f,end,e,t);return false}
      if(f.targets.length<2||this.tick<f.ready)return true;
      // Retire first: the bonus hit can kill the target or trigger a death effect.
      f.done=true;
      const s=this._defs(f.team)[e.type].advanced;
      const amount=this._hit(e,t,s.parts);
      this._edictEvent(f,'collect',e,t,amount);
      return false;
    }

    _edictSign(a,t){
      if(a.hero||!fighter(a))return;
      for(const f of this.edicts){
        if(f.done||f.team!==a.team||t.id!==f.primary||f.targets.length>=2||
           f.targets.some(v=>v.id===a.id)||!this._edictStep(f))continue;
        f.targets.push({id:a.id,type:a.type,at:this.time});
        this._edictEvent(f,'sign',this.get(f.source),t);
        if(f.targets.length===2)this._edictStep(f);
      }
    }

    // A defender can enter the telegraph after launch. The point and the
    // original building are locked, the interceptors are not.
    wingFollowers(team,t,c){
      return this._neighbors(t,v=>v.team===1-team&&v.hp>0&&fighter(v)&&!v.hero&&!v.air&&
        this.visible(team,v.x,v.y),c.range+1e-9,c.limit);
    }

    watchTarget(e,s,auto=false,foes=this.entities,steer=false){
      const valid=t=>t&&t.hp>0&&hostile(e.team,t)&&this.visible(e.team,t.x,t.y)&&
        near(e,t,s.radius+1e-9)&&!affinity.immune(s.parts,affinity.unit(t));
      const pin=!steer&&e.order.type==='attack'&&this.get(e.order.target);
      if(!auto)return valid(pin)?pin:closest(foes,e,valid,s.radius+1e-9);
      const enemies=foes.filter(t=>t.team===1-e.team&&t.hp>0&&this.visible(e.team,t.x,t.y)&&
        near(e,t,s.radius+s.spread+1e-9));
      let best=null,value=-Infinity;
      for(const t of enemies){
        if(!valid(t)||valid(pin)&&t!==pin)continue;
        const group=enemies.filter(a=>a!==t&&fighter(a)&&near(a,t,s.spread+1e-9)).length;
        let score=Math.min(2,group)*22-d2(e,t)*.16;
        if(fighter(t)){
          const damage=affinity.amount(s.parts,affinity.unit(t),t);
          score+=t.hp<=damage?38:health(t)<.6?25:13;
          if(t.hero)score+=17;
          if(!t.silenceTime&&t.cd<2)score+=8;
        }else if(t.type==='base'||t.building&&t.damage)score+=5;
        else if(!group)continue;
        if(score>value){value=score;best=t}
      }
      return best;
    }

    // Execute always selects the lowest visible health fraction. A manual
    // attack order only changes the target of the opening chain, never Q.
    reapTarget(e,s,foes=this.entities,accept=null){
      let t=null;
      for(const u of foes){
        if(u.building||u.hp<=0||!hostile(e.team,u)||!near(e,u,s.radius+1e-9)||
          !this.visible(e.team,u.x,u.y)||affinity.immune(s.parts,affinity.unit(u))||accept&&!accept(u))continue;
        if(!t||health(u)<health(t)||health(u)===health(t)&&u.id<t.id)t=u;
      }
      return t;
    }

    lampPatient(e,radius,units=this.entities){
      const c=this._defs(e.team).avatar.advanced.watchfire;
      let chosen=null;
      for(const u of units){
        if(u===e||u.team!==e.team||u.hp<=0||u.hero||!fighter(u)||health(u)>=c.threshold||
          !near(e,u,(radius??c.radius)+1e-9))continue;
        if(!chosen||health(u)<health(chosen)||health(u)===health(chosen)&&
          (d2(e,u)<d2(e,chosen)||d2(e,u)===d2(e,chosen)&&u.id<chosen.id))chosen=u;
      }
      return chosen;
    }

    holdLamp(e){
      const f=e.watch;
      return f?.mode==='carry'&&(e.order.type==='move'||this.time-f.earned<1.25&&!!this.lampPatient(e,7));
    }

    _watchEvent(f,mode,block=false){
      const e=this.get(f.source),t=this.get(f.ally);
      f.mode=mode;f.done=!['hunt','carry','ward'].includes(mode);
      if(f.done){
        f.resolved=this.time;
        if(e?.watch===f)e.watch=null;
        if(t?.lamp===f)t.lamp=null;
      }
      this.ledger?.tactic?.(f,0,block?1:0);
      if(!e)return;
      const label=block?'挡箭 · '+f.extra:{hunt:'巡更',carry:'得灯 · Q 追或 M 回',ward:'回灯 · 护送',
        chase:'追击',lost:'帝君阵亡',down:'伤兵阵亡',far:'护送中断',promoted:'晋升离队',
        end:'护送结束',expired:'灯灭',empty:'更鼓',miss:'巡更结束'}[mode];
      const dest=t||e;
      this._effect('tactic',e,dest,.7,1,{...point(dest),label,side:e.team,watchfire:block?'block':mode,
        primary:f.primary,ally:f.ally,started:f.started,extra:f.extra,ids:f.ally?[f.ally]:[]});
    }

    _startWatch(e,s,hits){
      const c=s.watchfire,t=hits.find(a=>a.hp<=0)||hits[0];
      const f={kind:'watchfire',team:e.team,name:c.name,source:e.id,primary:t?.id,
        started:this.time,until:this.time+c.hunt,extra:0,targets:[]};
      if(!t)return this._watchEvent(f,'empty');
      e.watch=f;
      this.watchfires.push(f);
      if(t.hp<=0)this._earnLamp(e,t);
      else this._watchEvent(f,'hunt');
    }

    _earnLamp(e,t){
      const f=e.watch;
      if(!f||(f.mode&&f.mode!=='hunt')||this.time>=f.until||e.hp<=0)return;
      f.primary=t.id;f.earned=this.time;
      f.until=this.time+this._defs(e.team).avatar.advanced.watchfire.carry;
      this._watchEvent(f,'carry');
    }

    _passLamp(e){
      const f=e.watch;
      if(f?.mode!=='carry'||this.time>=f.until||!e.moving||e.order.type!=='move')return;
      const a=this.lampPatient(e);
      if(!a)return;
      const c=this._defs(e.team).avatar.advanced.watchfire;
      f.ally=a.id;f.partner=a.type;f.until=this.time+c.ward;
      f.targets.push({id:a.id,type:a.type});a.lamp=f;
      e.cd=Math.max(e.cd,c.cost);e.lampDebt=this.time+c.cost;
      this._watchEvent(f,'ward');
    }

    _watchLive(f){
      if(f.done)return false;
      const e=this.get(f.source),a=this.get(f.ally);
      let reason;
      if(!e||e.hp<=0)reason='lost';
      else if(this.time>=f.until)reason={hunt:'miss',carry:'expired',ward:'end'}[f.mode];
      else if(f.mode==='ward'){
        if(!a||a.hp<=0)reason='down';
        else if(a.hero)reason='promoted';
        else if(!near(e,a,this._defs(e.team).avatar.advanced.watchfire.reach+1e-9))reason='far';
      }
      if(!reason)return true;
      this._watchEvent(f,reason);
      return false;
    }

    _lampBlock(e,t){
      const f=t.lamp;
      if(!fighter(e)||e.team!==1-t.team||!this._watchLive(f))return false;
      const c=this._defs(t.team).avatar.advanced.watchfire;
      if(near(e,t,c.near+1e-9))return false;
      f.extra++;
      this._watchEvent(f,f.extra>=c.charges?'spent':'ward',true);
      return true;
    }

    // Only preview guards visible to the caster. Resolve against the defender's formation.
    zenithCover(t,c,observer=t.team,units=this.entities){
      return closest(units,t,a=>a!==t&&a.hp>0&&a.team===t.team&&fighter(a)&&!a.hero&&
        (observer===t.team||this.visible(observer,a.x,a.y)),c.guard+1e-9);
    }


    // H + E trades the instant group shield for a real retreat. The worker
    // never moves an ally. Both sides keep control throughout the rendezvous.
    lampTarget(e,s=this._defs(e.team).worker.advanced){
      const c=s.lamp;
      if(!c)return null;
      let best=null;
      for(const a of this.entities){
        if(!packmate(e,a)||a.ram||health(a)>.75||near(e,a,s.radius+1e-9)||!near(e,a,c.range+1e-9))continue;
        if(!best||health(a)<health(best)||health(a)===health(best)&&
          (d2(e,a)<d2(e,best)||d2(e,a)===d2(e,best)&&a.id<best.id))best=a;
      }
      return best;
    }

    lampPlan(e,s,foes=this.entities,promotion=false){
      if(!s.lamp||e.hp<=0||e.silenceTime||e.advancedCd||e.guiding)return null;
      const target=this.lampTarget(e,s);
      const threat=foes.some(v=>v.team===1-e.team&&v.hp>0&&fighter(v)&&
        near(e,v,9.5)&&this.visible(e.team,v.x,v.y));
      const close=this.entities.filter(a=>a.team===e.team&&!a.building&&a.hp>0&&near(e,a,s.radius+1e-9)&&
        (!a.guardTime||a.guard<s.power||a.guardTime<=.5));
      const hurt=close.some(a=>a.rootTime||a.slowTime||a.silenceTime||a.hp<a.maxHp&&this.time-a.lastHurt<=3);
      if(!threat&&!hurt&&!(target&&this.time-target.lastHurt<4))return null;
      const defensive=close.length&&(hurt||threat&&(close.length>=3||health(e)<=.45));
      if(target&&e.order.type==='hold')return {target};
      if(target&&!['build','move','attack'].includes(e.order.type)&&
         (this.time-target.lastHurt<=4||target.slowTime||target.rootTime)&&
         !(defensive&&hurt&&close.length>=3)&&health(e)>.36)return {target};
      return defensive&&(!promotion||close.length>=2||health(e)<.7)?{}:null;
    }

    lampReady(e,s,foes,promotion=false){
      return !!this.lampPlan(e,s,foes,promotion);
    }

    dewReady(e,s,units=this.entities){
      let total=0;
      for(const a of units){
        if(a.team!==e.team||a.hp<=0||a.hp===a.maxHp||a.building||!near(e,a,s.radius+1e-9))continue;
        if(health(a)<=.45)return true;
        if(fighter(a))total+=Math.min(s.power,a.maxHp-a.hp);
        if(total>=s.dew.min)return true;
      }
      return false;
    }

    _lampStart(e,s,a,protectedCount){
      const c=s.lamp;
      const f={kind:'lamp',name:c.name,source:e.id,team:e.team,started:this.time,until:this.time+(a?c.seconds:0),
        primary:a?.id,partner:a?.type,targets:[],extra:protectedCount,...point(e)};
      if(!a)return this._lampEvent(f,'local');
      freeMove(a);
      a.surgeTime=Math.max(a.surgeTime,c.haste);
      this.guides.push(f);e.guiding=f;
      this._lampEvent(f,'start');
    }

    _lampEvent(f,mode){
      if(f.done)return;
      const e=this.get(f.source);
      f.mode=mode;
      if(mode!=='start'){
        f.done=true;f.resolved=this.time;
        if(e?.guiding===f)e.guiding=null;
      }
      const label={local:'莲华护体 ×'+f.extra,start:'归灯 · 撤向莲华',home:'归灯 · 战技就绪',
        break:'驻守解除',lost:'莲华阵亡',fallen:'接应落空',late:'未能赶到',hero:'已晋升 · 归灯中止'}[mode];
      this.ledger?.tactic?.(f,mode==='home'?f.targets[0].amount:0,mode==='home'?1:0);
      if(e)this._effect('tactic',e,e,.85,1,{...point(e),side:e.team,lamp:mode,label,primary:f.primary,
        partner:f.partner,started:f.started,extra:f.extra,amount:f.targets[0]?.amount||0});
    }

    _lampStep(f){
      if(f.done)return false;
      const e=this.get(f.source),a=this.get(f.primary);
      if(!e||e.hp<=0)return this._lampEvent(f,'lost');
      if(!a||a.hp<=0)return this._lampEvent(f,'fallen');
      if(!packmate(e,a))return this._lampEvent(f,'hero');
      if(e.order.type!=='hold')return this._lampEvent(f,'break');
      const c=this._defs(e.team).worker.advanced.lamp;
      if(near(e,a,c.close+1e-9)){
        const amount=Math.min(c.heal,a.maxHp-a.hp);
        f.targets.push({id:a.id,type:a.type,amount});
        f.extra=a.cd;
        this._heal(a,amount,e);a.cd=0;
        return this._lampEvent(f,'home');
      }
      if(this.time+1e-9>=f.until)return this._lampEvent(f,'late');
      return true;
    }

    // The far end is the visible ground point at cast time, not a tracking unit.
    // The near end follows the caster, so an oblique move can change which side
    // receives a target. Preview, AI and impact share this finite strip.
    floodPin(e,s,t=this.get(e.order.type==='attack'?e.order.target:null)){
      return t&&t.team===1-e.team&&t.hp>0&&fighter(t)&&!t.air&&
        near(e,t,s.flood.reach+1e-9)&&this.visible(e.team,t.x,t.y)&&
        (t.slowTime>0||this.snakePoison(e,t))?t:null;
    }

    floodOffset(e,f,t){
      const dx=f.x-e.x,dy=f.y-e.y,len=Math.hypot(dx,dy);
      const nx=len>1e-8?dx/len:f.nx??1,ny=len>1e-8?dy/len:f.ny??0;
      const x=t.x-e.x,y=t.y-e.y,along=x*nx+y*ny,side=y*nx-x*ny;
      const sign=side< -1e-9?-1:1;
      return {gap:Math.hypot(side,Math.max(0,-along,along-len)),nx:-ny*sign,ny:nx*sign};
    }

    floodLine(e,f,foes=this.entities){
      const c=this._defs(e.team).avatar.advanced.flood;
      const group=[];
      for(const a of foes){
        if(a.team!==1-e.team||a.hp<=0||!fighter(a)||a.air||!this.visible(e.team,a.x,a.y))continue;
        const offset=this.floodOffset(e,f,a);
        if(offset.gap<=c.width+1e-9)group.push({a,...offset});
      }
      return group.sort((a,b)=>d2(f,a.a)-d2(f,b.a)||a.a.id-b.a.id).slice(0,c.cap);
    }

    floodChoice(e,s,foes=this.entities,steer=false){
      const pin=this.floodPin(e,s);
      if(pin&&!steer)return {t:pin};
      const local=foes.filter(a=>a.team===1-e.team&&a.hp>0&&!a.building&&
        near(e,a,s.radius+1e-9)&&this.visible(e.team,a.x,a.y));
      // Keep the instant rain against a rush. The longer lane is worth
      // committing to when it reaches reinforcements or a slowed back line.
      let best=null,score=local.filter(fighter).length*10;
      if((steer||e.order.type!=='attack')&&health(e)>.3){
        for(const a of foes){
          if(!this.floodPin(e,s,a))continue;
          const group=this.floodLine(e,a,foes);
          // A lone shooter free to sidestep during reload usually escapes.
          if(group.length===1&&!a.hero&&!a.slowTime&&!a.rootTime&&a.attackCd>.35)continue;
          const value=group.length*9+(a.slowTime>0?4:0)+(a.hero?3:0);
          if(value>score){score=value;best=a}
        }
      }
      if(best)return {t:best};
      if(pin)return {t:pin};
      return local.some(a=>fighter(a)||a.slowTime<=.3)?{t:null}:null;
    }

    _startFlood(e,s,t,affected){
      const c=s.flood,dx=t?t.x-e.x:0,dy=t?t.y-e.y:0,len=Math.hypot(dx,dy);
      const f={kind:'flood',name:c.name,source:e.id,team:e.team,primary:t?.id,partner:t?.type,
        started:this.time,until:t?(this.tick+Math.round(c.delay*HZ))/HZ:this.time,
        ...point(t||e),nx:len?dx/len:1,ny:len?dy/len:0,targets:[],extra:0};
      if(!t){
        f.extra=affected.filter(fighter).length;
        return this._floodEvent(f,'local');
      }
      this.floods.push(f);
      this._floodEvent(f,'start');
    }

    _floodEvent(f,mode){
      const e=this.get(f.source);
      f.mode=mode;
      if(mode!=='start'){f.done=true;f.resolved=this.time}
      const moved=f.targets.filter(a=>a.distance>0);
      this.ledger?.tactic?.(f,moved.reduce((n,a)=>n+a.distance,0),moved.length);
      if(!e)return;
      const label={start:'分潮 · 横移避开',local:'近身毒雨',lost:'蛇祖阵亡',far:'分潮拉断',miss:'分潮落空',
        split:'分潮推离 ×'+moved.length,hit:'分潮命中 · 未推离'}[mode];
      this._effect('tactic',e,e,.72,1,{...point(f),side:e.team,flood:mode,started:f.started,
        primary:f.primary,ids:f.targets.map(t=>t.id),extra:f.extra,label});
    }

    _floodStep(f){
      if(f.done)return false;
      const e=this.get(f.source),s=this._defs(f.team).avatar.advanced,c=s.flood;
      if(!e||e.hp<=0){this._floodEvent(f,'lost');return false}
      if(!near(e,f,c.limit+1e-9)){this._floodEvent(f,'far');return false}
      if(this.time<f.until)return true;
      // Resolve the list before displacing anyone. A body, cliff or building
      // can stop a shove. A miss never consumes poison or moves a mirror ward.
      const group=this.floodLine(e,f);
      for(const {a,nx,ny} of group){
        if(e.hp<=0||a.hp<=0||!this.visible(e.team,a.x,a.y))continue;
        const before=a.hp;
        if(!this._hit(e,a,s.parts)||a.hp>=before)continue;
        const record={id:a.id,type:a.type,amount:before-Math.max(a.hp,0),distance:0};
        f.targets.push(record);
        if(a.hp<=0)continue;
        a.slowTime=Math.max(a.slowTime,c.slow);
        // Apply the poison at the visible hit, before the shove can carry
        // the victim beyond line of sight.
        this._signature(e,s.signature,f,[a]);
        const from=point(a);
        record.distance=this._shove({x:a.x-nx,y:a.y-ny},a,c.distance);
        if(record.distance)this._effect('tactic',e,a,.58,1,{...point(a),from,side:e.team,
          flood:'push',started:f.started,primary:f.primary,partner:a.id,amount:record.distance,label:'推离'});
      }
      f.extra=f.targets.reduce((n,a)=>n+a.amount,0);
      this._floodEvent(f,f.targets.some(a=>a.distance)?'split':f.targets.length?'hit':'miss');
      return false;
    }

    holdStarfire(e){
      return health(e)>.35&&this.zeniths.some(f=>!f.done&&f.source===e.id);
    }

    zenithTarget(e,s,auto=false,foes=this.entities,steer=false){
      const valid=t=>t&&t.hp>0&&hostile(e.team,t)&&this.visible(e.team,t.x,t.y)&&
        near(e,t,s.radius+1e-9)&&!affinity.immune(s.parts,affinity.unit(t));
      const pin=!steer&&e.order.type==='attack'&&this.get(e.order.target);
      if(!auto)return valid(pin)?pin:closest(foes,e,valid,s.radius+1e-9);
      const enemies=foes.filter(t=>t.team===1-e.team&&t.hp>0&&this.visible(e.team,t.x,t.y)&&
        near(e,t,s.radius+Math.max(s.spread,s.zenith.guard)+1e-9));
      let best=null,value=-Infinity;
      for(const t of enemies){
        if(!valid(t)||valid(pin)&&t!==pin)continue;
        const amount=affinity.amount(s.parts,affinity.unit(t),t)*(t.building?.5:1);
        const group=enemies.filter(a=>a!==t&&fighter(a)&&near(a,t,s.spread+1e-9)).length;
        let score=group*24+Math.min(amount,t.hp)*.4-d2(e,t)*.15;
        if(fighter(t)){
          const open=!this.zenithCover(t,s.zenith,e.team,enemies);
          // A target likely to survive the next volley has time to be isolated.
          if(t.hp<=amount)score+=14;
          else if(t.hp-amount>e.damage)score+=open?(t.slowTime||t.rootTime?48:37):11;
          else if(open)score+=6;
          if(t.hero)score+=26;
          if(affinity.unit(t).antiAir)score+=9;
        }else if(t.building&&(t.type==='base'||t.damage||t.hp<=amount))score+=t.type==='base'?11:2;
        else if(group<2)continue;
        if(score>value){value=score;best=t}
      }
      return best;
    }

    _zenithEvent(f,mode,t=this.get(f.primary)){
      f.mode=mode;f.done=mode!=='start';
      if(f.done)f.resolved=this.time;
      this.ledger?.tactic?.(f,mode==='lock'?f.extra:0,mode==='lock'?1:0);
      const e=this.get(f.source);
      if(!e||!t||mode==='fog'||!this.visible(f.team,t.x,t.y))return;
      const label={start:'孤星',lock:'孤星 · 禁法封攻',guard:'接应成功',lost:'鹏皇阵亡',
        down:'目标阵亡',far:'已脱离',instant:'星坠'}[mode];
      this._effect('tactic',e,t,.8,1,{...point(t),label,side:e.team,zenith:mode,primary:t.id,started:f.started,
        extra:f.extra,victims:f.targets,ids:f.targets.map(a=>a.id)});
    }

    _startZenith(e,t,s,hit){
      const c=s.zenith,f={kind:'zenith',name:c.name,team:e.team,source:e.id,primary:t.id,
        partner:t.type,started:this.time,until:(this.tick+Math.round(c.delay*HZ))/HZ,targets:[],extra:0};
      const active=hit&&t.hp>0&&fighter(t)&&t.team===1-e.team;
      if(active)this.zeniths.push(f);
      this._zenithEvent(f,active?'start':'instant',t);
    }

    _zenithStep(f){
      if(f.done)return false;
      const e=this.get(f.source),t=this.get(f.primary);
      if(!e||e.hp<=0){this._zenithEvent(f,'lost');return false}
      if(!t||t.hp<=0){this._zenithEvent(f,'down');return false}
      if(!this.visible(f.team,t.x,t.y)){this._zenithEvent(f,'fog');return false}
      const c=this._defs(f.team).avatar.advanced.zenith;
      if(!near(e,t,c.reach+1e-9)){this._zenithEvent(f,'far');return false}
      if(this.time<f.until)return true;
      const guard=this.zenithCover(t,c);
      if(guard){
        // Do not record the identity of a guard behind the fog.
        if(this.visible(e.team,guard.x,guard.y))f.targets.push({id:guard.id,type:guard.type});
        this._zenithEvent(f,'guard');
      }else{
        const was=Math.max(0,(t.sealUntil||0)-this.time);
        f.extra=Math.max(0,c.duration-was);
        t.sealUntil=Math.max(t.sealUntil||0,this.time+c.duration);
        t.silenceTime=Math.max(t.silenceTime,c.duration);
        this._zenithEvent(f,'lock');
      }
      return false;
    }

    // Only a direct attack order commits a manual cast to the moving carrier.
    // The AI uses the same visible targets, never a target's hidden destination.
    wingChoice(e,s,auto=false,foes=this.entities,steer=false){
      const c=s.wingcut,valid=t=>t&&t.hp>0&&hostile(e.team,t)&&this.visible(e.team,t.x,t.y)&&
        near(e,t,s.radius+1e-9)&&!affinity.immune(s.parts,affinity.unit(t));
      const ground=t=>fighter(t)&&!t.air;
      const order=!steer&&e.order.type==='attack'&&this.get(e.order.target);
      const pin=valid(order)?order:null;
      if(!auto){
        if(pin)return {t:pin,tag:ground(pin)};
        const t=closest(foes,e,v=>valid(v)&&v.building,s.radius+1e-9)||closest(foes,e,valid,s.radius+1e-9);
        return t?{t,tag:false}:null;
      }
      const support=this.entities.some(u=>u.team===e.team&&u.hp>0&&fighter(u)&&!u.hero&&near(u,e,8));
      let best=null,score=-Infinity;
      for(const t of foes){
        if(t.team!==1-e.team||!valid(t)||pin&&t!==pin)continue;
        const hit=affinity.amount(s.parts,affinity.unit(t),t),fort=t.building;
        const finish=t.hp<=hit*(fort?1:.5);
        const escorts=ground(t)&&support&&!finish&&t.hp>hit*c.share+Math.max(42,e.damage)?
          this.wingFollowers(e.team,t,c).filter(v=>!v.rootTime):[];
        const tag=escorts.length>0;
        if(!fort&&!tag&&(t.type==='worker'||!finish&&!t.hero))continue;
        if(fort&&!finish&&t.type==='house'&&!pin)continue;
        if(pin&&ground(t)&&!tag&&t.hp>hit*c.share)continue;
        const value=(fort?(t.type==='base'?32:t.damage?25:t.type==='depot'?23:12):
          tag?14+escorts.length*3+Math.min(4,(t.hp-hit*c.share)/48)+(t.moving?2:0):t.hero?15:7)+
          (finish?4:0)-d2(t,e)*.025;
        if(value>score){score=value;best={t,tag:!!(tag||pin&&ground(t))}}
      }
      return best;
    }

    _wingMark(e,s,t,tag,hit){
      const c=s.wingcut,f={kind:'wingcut',name:c.name,team:e.team,source:e.id,primary:t.id,
        partner:t.type,extra:hit,started:this.time,until:tag?(this.tick+Math.round(c.delay*HZ))/HZ:this.time,
        targets:[],radius:c.range};
      const mode=!tag?t.building?'siege':'direct':!hit?'blocked':t.hp<=0?'down':'start';
      if(mode==='start')this.wingcuts.push(f);
      this._wingEvent(f,mode);
    }

    _wingEvent(f,mode){
      f.mode=mode;f.done=mode!=='start';
      if(f.done)f.resolved=this.time;
      const n=f.targets.length;
      this.ledger?.tactic?.(f,0,n);
      const e=this.get(f.source),t=this.get(f.primary);
      if(!e||!t||!this.visible(f.team,t.x,t.y)||['fog','siege','direct','start'].includes(mode))return;
      const label={trigger:'衔焰 · 定身 '+n+' 人',alone:'衔焰 · 未拦住',lost:'御座坠落',down:'衔焰熄灭',blocked:'衔焰被挡'}[mode];
      this._effect('tactic',e,t,.8,1,{...point(t),side:f.team,wingcut:mode,label,primary:f.primary,count:n});
    }

    _wingStep(f){
      if(f.done)return false;
      const t=this.get(f.primary),e=this.get(f.source);
      if(!e||e.hp<=0){this._wingEvent(f,'lost');return false}
      if(!t||t.hp<=0){this._wingEvent(f,'down');return false}
      if(!this.visible(f.team,t.x,t.y)){this._wingEvent(f,'fog');return false}
      if(this.time<f.until)return true;
      const c=this._defs(e.team).avatar.advanced.wingcut;
      for(const u of this.wingFollowers(f.team,t,c)){
        if(u.rootTime>=c.root)continue;
        f.targets.push({id:u.id,type:u.type,added:c.root-u.rootTime});
        u.rootTime=c.root;
      }
      this._wingEvent(f,f.targets.length?'trigger':'alone');
      return false;
    }

    _bladeEnabled(s){return !!s.blade}

    bladeTarget(e,s,auto=false,foes=this.entities,steer=false){
      const valid=t=>t&&t.hp>0&&hostile(e.team,t)&&near(e,t,s.radius+1e-9)&&
        this.visible(e.team,t.x,t.y)&&!affinity.immune(s.parts,affinity.unit(t));
      const pin=!steer&&e.order.type==='attack'&&this.get(e.order.target);
      if(!auto&&valid(pin))return pin;
      const group=foes.filter(t=>valid(t)&&(!auto||t.team>=0));
      let best=null,score=-Infinity;
      for(const t of group){
        const fort=t.building&&(t.type==='base'||t.type==='depot'||t.damage>0);
        const kill=t.hp<=affinity.amount(s.parts,affinity.unit(t),t)*(t.building?1:.5);
        const pack=!t.building&&this._bladeGuard(e.team,t,s.blade).filter(a=>a!==t||!kill).length;
        if(auto&&(t.building?!fort&&!kill:t.type==='worker'||!t.hero&&pack<2&&health(e)>.4))continue;
        const value=(fort?26:t.building?10:pack*7+(t.hero?7:0))+(kill?3:0)-d2(e,t)*.02;
        if(value>score){score=value;best=t}
      }
      return best;
    }

    _bladeGuard(team,center,c){
      return this._neighbors(point(center),a=>a.team===1-team&&fighter(a)&&a.hp>0&&
        this.visible(team,a.x,a.y),c.radius+1e-9,c.cap);
    }

    _bladeLaunch(e,t,s,first){
      const c=s.blade,until=t.building?(this.tick+Math.round(c.delay*HZ))/HZ:this.time;
      const f={...point(t),...c,kind:'blade',source:e.id,primary:t.id,fort:t.building?t.type:null,
        started:this.time,until,team:e.team,extra:first,targets:[]};
      if(!t.building){
        const group=this._bladeGuard(e.team,t,c);
        this._signature(e,{...s.signature,scope:'hits'},t,group);
        f.targets=group.map(a=>({id:a.id,type:a.type}));
        this._bladeEvent(e,f,'unit');
      }else if(t.hp>0){
        this.blades.push(f);
        this._bladeEvent(e,f,'start');
      }else this._bladeEvent(e,f,'fell');
    }

    _bladeEvent(e,f,mode,amount=0){
      f.mode=mode;
      f.done=mode!=='start';
      if(f.done)f.resolved=this.time;
      const n=f.targets.length;
      const label={unit:'剑域 '+n+' 人',start:'分锋 · 1.5 秒',split:n+' 人挡剑',siege:'三剑归城',
        lost:'剑冕阵亡',fell:'建筑已毁',fog:'剑域失察'}[mode];
      this.ledger?.tactic?.(f,amount,n);
      if(e)this._effect('tactic',e,e,.8,f.radius,{...point(f),tx:f.x,ty:f.y,side:f.team,blade:mode,
        label,primary:f.primary,first:f.extra,amount,targets:f.targets.map(t=>({...t}))});
    }

    _bladeStep(f){
      if(f.done)return false;
      const e=this.get(f.source);
      if(!e||e.hp<=0){this._bladeEvent(e,f,'lost');return false}
      if(this.time<f.until)return true;
      const t=this.get(f.primary);
      if(!t||t.hp<=0){this._bladeEvent(e,f,'fell');return false}
      if(!this.visible(f.team,f.x,f.y)){this._bladeEvent(e,f,'fog');return false}
      const s=this._defs(e.team)[e.type].advanced,group=this._bladeGuard(f.team,f,f),seals=[];
      for(const a of group){
        this._effect('strike',e,a,.3,1,{attack:'swords',secondary:true,...point(f)});
        const before=a.hp,damage=this._hit(e,a,s.parts,f.share);
        if(a.hp>0&&before>a.hp)seals.push(a);
        f.targets.push({id:a.id,type:a.type,damage,marked:seals.includes(a)});
      }
      this._signature(e,{...s.signature,scope:'hits'},t,seals);
      // Merge returning swords to round once and avoid multiple status procs.
      const left=f.cap-group.length;
      const amount=left?this._hit(e,t,s.parts,left*f.share):0;
      this._bladeEvent(e,f,left<f.cap?'split':'siege',amount);
      return false;
    }

    skyTarget(e,s,auto=false,foes=this.entities,steer=false){
      const valid=t=>t&&t.hp>0&&hostile(e.team,t)&&near(e,t,s.radius)&&this.visible(e.team,t.x,t.y)&&
        !affinity.immune(s.parts,affinity.unit(t));
      const priority=!steer&&e.order.type==='attack'&&this.get(e.order.target);
      if(!auto&&valid(priority))return priority;
      const targets=foes.filter(t=>valid(t)&&(!auto||t.team>=0));
      const c=s.skyway,help=this.entities.some(a=>a!==e&&a.team===e.team&&a.hp>0&&fighter(a)&&near(e,a,5));
      let best=null,high=-Infinity;
      for(const t of targets){
        const building=t.building,valuable=building&&(t.type==='base'||t.type==='depot'||t.damage>0);
        if(auto&&(t.type==='worker'||building&&!valuable))continue;
        const finish=t.hp<=affinity.amount(s.parts,affinity.unit(t),t)*(building?1:.5);
        const f=this.skyLine(e,t,c);
        const hits=this._skyTargets(f,c,foes).filter(a=>a!==t||!finish).length;
        // Avoid paying a full air run for a lone dying soldier. The
        // defenders can still leave the line after the warning appears.
        const urgent=e.hp<e.maxHp*.5||t.hero;
        if(auto&&!building&&hits<2&&!(hits&&(help||urgent||f.guide))&&!(finish&&urgent))continue;
        const score=hits*12+(valuable?13:0)+(finish?6:0)+(t.hero?3:0)+(f.guide?2:0)-
          d2(e,t)/(s.radius*s.radius);
        if(auto&&t===priority)return t;
        if(score>high){high=score;best=t}
      }
      return auto&&valid(priority)&&priority!==best?null:best;
    }

    _startSkyway(e,t,s){
      const c=s.skyway,until=(this.tick+Math.round(c.delay*HZ))/HZ;
      const f={...c,...this.skyLine(e,t,c),source:e.id,kind:'skyway',primary:t.id,emberSource:t.emberSource,started:this.time,
        ready:until,until,mode:'start',targets:[]};
      this.skyways.push(f);
      this.ledger?.tactic?.(f);
      this._effect('tactic',e,t,.6,1,{...point(t),side:e.team,skyway:'start',guide:f.guide,label:f.guide?'横云延伸':'横云'});
    }

    _skyStep(f){
      const e=this.get(f.source);
      if(!e||e.hp<=0)f.mode='lost';
      else if(this.time<f.ready)return true;
      else{
        const targets=this._skyTargets(f,f);
        f.mode=targets.length?'cut':'miss';
        for(const a of targets){
          f.targets.push({id:a.id,type:a.type});
          a.skyUntil=(this.tick+Math.round(f.duration*HZ))/HZ;
          a.skyCap=f.cap;
          this._effect('tactic',e,a,.85,1,{...point(a),side:f.team,skyway:'cut',ally:a.id,partner:a.type,label:'射程降至 3'});
        }
      }
      if(e&&!f.targets.length)this._effect('tactic',e,e,.6,1,{...point(e),side:f.team,skyway:f.mode,label:f.mode==='lost'?'横云中断':'横云落空'});
      this.ledger?.tactic?.(f,0,f.targets.length);
      return false;
    }

    // A hit on an operating defensive structure can draw one automatic
    // shot off a regular ground troop. Keep the structure's order and focus.
    _toll(e,t,spec){
      if(!t.building||t.hp<=0||t.progress!==1||!t.damage||e.hp<=0||t.team!==1-e.team)return;
      if(t.toll&&this.time<t.toll.until&&this.get(t.toll.source)?.hp>0)return;
      t.toll={source:e.id,until:(this.tick+spec.duration*HZ)/HZ};
      this.ledger?.toll?.(e,t);
      this._effect('tactic',e,t,.8,1,{...point(t),side:e.team,toll:'mark',label:'引火'});
    }

    _takeShot(t,a){
      const mark=t.toll,e=this.get(mark.source);
      if(this.time>=mark.until||!(e?.hp>0)){t.toll=null;return a}
      if(t.order.type==='attack'||!packmate(e,a)||!this._canHit(t,e)||
        !near(t,e,this.attackRange(t)+e.radius)||!this.visible(t.team,e.x,e.y))return a;
      t.toll=null;
      this.ledger?.toll?.(e,t,a);
      this._effect('tactic',e,t,.8,1,{...point(e),side:e.team,toll:'take',ally:a.id,partner:a.type,label:'代受一击'});
      this._face(t,e);
      return e;
    }

    convoyTargets(e,s=this._defs(e.team)[e.type].advanced){
      const c=s.convoy;
      if(!c)return [];
      const defs=this._defs(e.team);
      return this.entities.filter(t=>packmate(e,t)&&d2(e,t)>=c.min*c.min-1e-9&&near(e,t,c.radius)&&this._line(e,t))
        .sort((a,b)=>defs[a.type].speed-defs[b.type].speed||d2(e,a)-d2(e,b)||a.id-b.id).slice(0,c.cap);
    }

    convoyReady(e,s,foes=this.entities){
      // The forge's death bonus is weaker than this drum. Don't wait for
      // it to wear off when the column needs rescue or is already fighting.
      const alarm=health(e)<.5&&(e.rootTime>0||e.slowTime>0||this.time-e.lastHurt<=2);
      if(alarm)return true;
      const threat=foes.some(t=>t.team===1-e.team&&t.hp>0&&near(e,t,6)&&
        this.visible(e.team,t.x,t.y)&&(fighter(t)||t.building&&(
          t.progress===1&&t.damage>0||e.order.type==='attack'&&e.order.target===t.id||
          e.order.type!=='move'&&near(e,t,this.attackRange(e)+t.radius))));
      if(!threat)return false;
      if(health(e)<.5)return true;
      return this.entities.some(t=>t.team===e.team&&fighter(t)&&t.hp>0&&near(e,t,s.radius)&&
        (t.furyTime<=.5||t.fury<s.power||health(t)<.5)&&(t===e||t.focus||t.lastHurt>=this.time-2));
    }

    _startConvoy(e,s){
      const c=s.convoy,targets=this.convoyTargets(e,s);
      const f={...c,kind:'convoy',team:e.team,source:e.id,started:this.time,ready:this.tick+Math.round(c.delay*HZ),
        until:(this.tick+c.duration*HZ)/HZ,power:s.power,used:0,
        riders:targets.map(a=>({id:a.id,type:a.type,mode:'wait'})),mode:targets.length?'start':'alone'};
      this.ledger?.tactic?.(f);
      if(!targets.length)return;
      this.convoys.push(f);
      for(const a of targets){
        a.convoy=f;
        this._effect('tactic',e,a,.7,1,{...point(a),side:e.team,convoy:'start',ally:a.id,partner:a.type,label:'接驾'});
      }
    }

    _convoyStep(f,dead){
      const e=this.get(f.source);
      for(const r of f.riders){
        if(r.mode!=='wait')continue;
        const a=this.get(r.id);
        if(dead&&dead!==e&&dead!==a)continue;
        const mode=dead===e||!(e?.hp>0)?'lost':dead===a||!(a?.hp>0)||a.hero?'broken':
          this.time>=f.until?'expired':!near(e,a,f.limit)?'range':!this._line(e,a)?'wall':
          this.tick>=f.ready&&!e.rootTime&&!a.rootTime&&near(e,a,f.meet)?'met':null;
        if(!mode)continue;
        r.mode=mode;
        r.time=this.time;
        if(a?.convoy===f)a.convoy=null;
        if(mode==='met'){
          f.used++;
          this._fury(a,f.power,f.wind);
          e.liftTime=a.liftTime=f.carryTime;
          e.liftSpeed=a.liftSpeed=f.carry;
        }
        f.mode=mode;
        this.ledger?.tactic?.(f,0,mode==='met'?1:0);
        if(e&&a)this._effect('tactic',e,a,.8,1,{...point(a),side:f.team,convoy:mode,ally:r.id,
          count:mode==='met'?1:0,partner:r.type,label:mode==='met'?'换肩':'接驾中断'});
      }
      return f.riders.some(r=>r.mode==='wait');
    }

    _closingSpeed(a,next){
      const f=a.convoy;
      if(!f||a.hero||this.tick<f.ready||this.time>=f.until||a.rootTime)return 1;
      const e=this.get(f.source);
      if(!e||e.hp<=0||e.rootTime||!near(e,a,f.limit)||!this._line(e,a))return 1;
      if(!next)return a.closingTick===this.tick?f.catchUp:1;
      // Follow the actual path segment. Never retarget, displace a standing
      // unit or accelerate movement away from the carriage.
      if((next.x-a.x)*(e.x-a.x)+(next.y-a.y)*(e.y-a.y)<=0)return 1;
      return f.catchUp;
    }

    passageTargets(e,s=this._defs(e.team)[e.type].advanced){
      if(!s.passage)return [];
      return this.entities.filter(t=>packmate(e,t)&&near(e,t,s.radius))
        .sort((a,b)=>Number(impaired(b))-Number(impaired(a))||health(a)-health(b)||d2(e,a)-d2(e,b)||a.id-b.id)
        .slice(0,s.passage.limit);
    }

    passageReady(e,s){
      const hurt=t=>Math.round((this.time-t.lastHurt)*HZ)<=2*HZ;
      if(impaired(e)||hurt(e)&&health(e)<=.55)return true;
      // A badly hurt captain may meet a fresh ambush after leaving combat.
      // Don't wait for a potentially lethal first hit. No fogged threats.
      if(health(e)<=.4&&this.entities.some(t=>t.team===1-e.team&&t.hp>0&&t.damage>0&&
         t.progress===1&&near(e,t,3)&&this.visible(e.team,t.x,t.y)&&this._canHit(t,e)))return true;
      let wounds=0;
      return this.entities.some(t=>{
        if(!packmate(e,t)||!near(e,t,s.radius))return false;
        return impaired(t)||hurt(t)&&(health(t)<.7||++wounds>=2);
      });
    }

    _nightPassage(e,spec,targets){
      const f={kind:'passage',name:spec.name,source:e.id,team:e.team,started:this.time,
        until:(this.tick+spec.duration*HZ)/HZ,speed:spec.speed};
      this.ledger?.tactic?.(f,targets.length,0);
      for(const t of targets){
        t.passage={...f,passenger:t.id};
        this._effect('tactic',e,t,.8,1,{...point(t),label:'借道',side:e.team});
      }
    }

    inPassage(t){
      const f=t.passage;
      return !!f && this.time<f.until && t.hp>0 && !t.hero && !t.rootTime &&
        t.order.type==='move' && this.get(f.source)?.hp>0;
    }

    _autoBuff(e, kind, ally, enemy) {
      const threatened=this.entities.some(t=>enemy(t) && t.damage>0 && t.progress===1 &&
        !affinity.immune(affinity.unit(t).basic,affinity.unit(e)) &&
        near(e,t,this.attackRange(t)+1.5) &&
        (!e.air || t.wild || affinity.unit(t).antiAir));
      if (kind==='guard') return (threatened||e.race===3&&e.type==='worker'&&this.paperPatchReady(e))&&e.guardTime<=.5;
      const timer=kind==='fury'?'furyTime':'guardTime';
      return this.entities.some(t=>{
        if (!ally(t) || t[timer]>.5) return false;
        const target=this.get(t.focus);
        return (t===e && threatened) || (target && enemy(target) && near(t,target,this.attackRange(t)+target.radius+1)) ||
          (this.time-t.lastHurt<2 && threatened);
      });
    }

    // Only a directly ordered distant target can override a local pulse.
    // The ordinary frontliner is an anchor, never a target of the damage.
    _puppetRelay(e,s,foes) {
      const {reach,radius,limit}=s.relay;
      const order=e.order.type==='attack'&&this.get(e.order.target);
      const remote=order&&fighter(order)&&foes.includes(order)&&!near(order,e,s.radius);
      if(!remote&&foes.some(t=>near(t,e,s.radius)))return null;
      const troops=foes.filter(t=>fighter(t)&&near(t,e,reach+radius));
      if(!troops.length)return null;
      let best=null;
      for(const a of this.entities){
        if(a.team!==e.team||a.hero||a.hp<=0||!near(e,a,reach)||!this._front(a))continue;
        const targets=troops.filter(t=>near(t,a,radius));
        if(!targets.length||remote&&!targets.includes(order))continue;
        targets.sort((u,v)=>Number(v===order)-Number(u===order)||d2(a,u)-d2(a,v)||u.id-v.id);
        const score=Math.min(limit,targets.length)*100-d2(e,a);
        if(!best||score>best.score)best={anchor:a,targets:targets.slice(0,limit),score};
      }
      return best;
    }

    _thread(t,s){
      if(t.hp<=0||!fighter(t)||affinity.unit(t).immune)return;
      // A second Q can refresh the thread but never restart its windup.
      if(!t.threadTime)t.threadDelay=s.relay.delay;
      t.threadTime=s.duration;
    }

    _transferPlan(e,s,foes){
      const hurt=this.entities.filter(t=>t.team===e.team&&fighter(t)&&!t.hero&&t.hp>0&&
        t.hp<t.maxHp&&near(e,t,s.transfer.radius));
      const bell=e.soulTime>0&&foes.some(fighter);
      const linked=foes.filter(t=>t.threadTime>0&&t.slowTime>0);
      if(hurt.length&&(bell||linked.some(t=>!t.threadDelay)))return 'share';
      if(health(e)<=.4||hurt.some(t=>health(t)<=.3)||
         foes.some(t=>t.hp<=affinity.amount(s.parts,affinity.unit(t),t)))return null;
      // Do not waste the opening volley on an undamaged line or a lone
      // neutral when a link is forming. Manual E can still fire immediately.
      if(linked.length&&!bell&&!linked.some(t=>!t.threadDelay))return 'wait';
      if(health(e)>.75&&!hurt.length&&foes.length===1&&!foes[0].hero)return 'wait';
      return null;
    }

    _shareDrain(e,total,linked,spec){
      const budget=Math.round(total*.6);
      let available=Math.min(budget,Math.round(linked*.6)),paid=0,count=0;
      if(available>0&&e.hp>0){
        const targets=this._neighbors(e,t=>t.team===e.team&&fighter(t)&&!t.hero&&t.hp>0&&
          t.hp<t.maxHp,spec.radius,spec.limit,t=>1-health(t));
        // _neighbors only sorts when truncating. Prefer the weakest even
        // when a limited amount of healing must be split between two units.
        targets.sort((a,b)=>health(a)-health(b)||d2(e,a)-d2(e,b)||a.id-b.id);
        for(const a of targets){
          const amount=Math.min(available,spec.cap,a.maxHp-a.hp);
          if(!amount)break;
          this._heal(a,amount,e);
          available-=amount;paid+=amount;count++;
          this._effect('tactic',e,a,.85,1,{...point(a),label:'转魂 +'+amount,transfer:amount,side:e.team});
        }
      }
      this._heal(e,budget-paid);
      this.ledger?.tactic?.({kind:'transfer',name:spec.name,source:e.id,team:e.team,
        started:this.time,until:this.time},paid,count);
    }

    // Use visible positions and attack ranges, never the opponent's next order.
    _medicAllies(e,s){
      // 28.8 - 24 can exceed 4.8 by one floating-point rounding error.
      return this.entities.filter(t=>t.team===e.team&&t.hp>0&&!t.building&&near(e,t,s.radius+1e-9));
    }

    _canPurify(e,a){
      return near(e,a,4)&&(impaired(a)||a.silenceTime>0||a.breakTime>0);
    }

    medicReady(e,s,canQ=e.autoQ,allies=this._medicAllies(e,s)){
      let missing=0,patients=0,shield=false;
      for(const a of allies){
        if(this._canPurify(e,a)&&(a.silenceTime>.3||a.rootTime>.5))return true;
        if(a.hp>=a.maxHp)continue;
        const amount=Math.min(a.maxHp-a.hp,s.power);
        if(health(a)<=.4&&(this.time-a.lastHurt<=3||amount>=s.power*.8))return true;
        if(fighter(a)&&!a.hero&&a.guardTime>s.suture.delay&&amount>=22)shield=true;
        missing+=amount;patients++;
      }
      // Avoid spending the long cooldown on one routine wound when Q can cover it.
      return patients>=2&&missing>=s.power||shield&&missing>=s.power*.8||
        missing>=s.power*.8&&(!canQ||e.cd>0||!allies.some(a=>a.hp<a.maxHp&&near(a,e,4.8+1e-9)));
    }

    sutureTargets(e,s,allies=this._medicAllies(e,s)){
      return allies.filter(a=>a.hp<a.maxHp&&!a.hero&&fighter(a)&&a!==e)
        .sort((a,b)=>Number(b.guardTime>0)-Number(a.guardTime>0)||health(a)-health(b)||d2(a,e)-d2(b,e)||a.id-b.id)
        .slice(0,s.suture.limit);
    }

    _startSuture(e,targets,spec){
      const f={...spec,kind:'suture',team:e.team,source:e.id,started:this.time,
        ready:(this.tick+Math.round(spec.delay*HZ))/HZ,until:(this.tick+spec.duration*HZ)/HZ,
        patients:targets.length};
      this.ledger?.tactic?.(f);
      for(const a of targets){
        a.suture={...f,...point(a)};
        this._effect('tactic',e,a,.6,1,{...point(a),suture:'mark',side:e.team,label:'留针'});
      }
    }

    _endSuture(a,mode,target=null){
      const f=a.suture,hero=this.get(f.source);
      a.suture=null;
      if(!hero)return;
      let amount=0;
      if(mode==='return'){
        amount=Math.min(f.heal,a.maxHp-a.hp);
        freeMove(a);
        this._heal(a,amount,hero);
      }else if(mode==='seal'){
        target.silenceTime=Math.max(target.silenceTime,f.silence);
        target.attackCd=Math.max(target.attackCd,f.lag);
      }
      const label={seal:'封脉',return:'复诊',expire:'留针到期',interrupt:'国手阵亡',lost:'未及救回',promote:'晋升撤针'}[mode];
      const used=mode==='seal'||mode==='return';
      this.ledger?.tactic?.({...f,mode,partner:a.type},amount,used?1:0);
      this._effect('tactic',hero,a,.7,1,{...point(target||a),suture:mode,side:f.team,partner:a.type,
        amount,ally:a.id,patient:a.id,victim:target?.id,label});
    }

    _checkSuture(a){
      const f=a.suture,h=this.get(f.source);
      if(!h||h.hp<=0)return this._endSuture(a,'interrupt');
      if(this.time>=f.until)return this._endSuture(a,'expire');
      if(this.time>=f.ready&&d2(a,f)+1e-9>=f.travel**2&&near(a,h,f.reach+1e-9)&&
          (a.hp<a.maxHp||a.rootTime>0||a.slowTime>0))this._endSuture(a,'return');
    }

    _sutureHit(a,t){
      const f=a.suture;
      if(this.time>=f.ready)return this._endSuture(a,'seal',t);
      if(f.aim)return;
      // Volley can bring a shielded attack forward into the warning.
      // Remember the victim, never an area or an unseen replacement.
      f.aim=t.id;
      this.pendingSeals.push(a.id);
      this._effect('tactic',this.get(f.source),t,f.ready-this.time,1,{...point(t),side:f.team,
        label:'封脉将至',suture:'aim',patient:a.id,victim:t.id});
    }

    _resolveSeals(){
      this.pendingSeals=this.pendingSeals.filter(id=>{
        const a=this.get(id),f=a?.suture;
        if(!f?.aim)return false;
        if(this.time<f.ready)return true;
        const t=this.get(f.aim);
        f.aim=null;
        if(a.guardTime>0&&t?.hp>0&&this.visible(a.team,t.x,t.y)&&this._canHit(a,t)&&
          near(a,t,this.attackRange(a)+t.radius+1e-9))this._endSuture(a,'seal',t);
        return false;
      });
    }

    scrapTarget(e,s,valid,auto=false){
      let best=null;
      for(const t of this.entities){
        if(t.building||!valid(t))continue;
        if(auto&&health(t)>=.4&&t.hp>affinity.amount(s.parts,affinity.unit(t),t))continue;
        if(e.order.type==='attack'&&e.order.target===t.id)return t;
        if(!best||Number(fighter(t))>Number(fighter(best))||
           (fighter(t)===fighter(best)&&health(t)<health(best)))best=t;
      }
      return best;
    }

    _payScrap(t,killer,mark){
      const e=this.get(mark.source);
      if(!e||e.hp<=0||this.time>=mark.until||!near(e,t,mark.radius))return;
      const amount=Math.min(e.maxHp-e.hp,mark.heal);
      const xp=e.level<4&&e!==killer&&killer.team===e.team?mark.xp:0;
      if(amount)this._heal(e,amount);
      if(xp)this._xp(e,xp);
      if(!amount&&!xp)return;
      this.ledger?.scrap?.(e,amount,xp);
      this._effect('tactic',e,e,.7,1,{scrap:true,side:e.team,amount,xp,label:xp?'抢食 · 参战':'抢食回血'});
    }

    feastReady(e,s,targets){
      const foes=targets.filter(t=>!affinity.immune(s.parts,affinity.unit(t)));
      return !!foes.length&&(foes.length>=2||health(e)<.5||
        foes.some(t=>t.hp<=affinity.amount(s.parts,affinity.unit(t),t))||
        this.entities.some(a=>a!==e&&a.team===e.team&&fighter(a)&&a.hp>0&&
          (health(a)<.5&&near(e,a,4)||!a.air&&!a.hero&&foes.some(t=>fighter(t)&&health(t)<.4&&near(t,a,3)))));
    }

    _startFeast(e,targets,spec){
      const f={...spec,kind:'feast',source:e.id,team:e.team,started:this.time,
        until:(this.tick+spec.duration*HZ)/HZ,spent:[],drops:0};
      this.ledger?.tactic?.(f);
      for(const t of targets){
        if(t.hp<=0)this._dropFeast(f,t);
        else if(f.drops<f.limit)t.feast=f;
      }
    }

    _dropFeast(f,t){
      const hero=this.get(f.source);
      if(!hero||hero.hp<=0||this.time>=f.until||f.drops>=f.limit)return;
      const food={...point(t),source:f.source,team:f.team,primary:t.id,started:this.time,
        ready:(this.tick+Math.round(f.delay*HZ))/HZ,until:(this.tick+f.duration*HZ)/HZ,
        radius:f.radius,pool:f};
      f.drops++;
      this.feasts.push(food);
      this._feastEvent(food,hero,'drop','魂食将落');
      if(f.drops===f.limit)for(const a of this.entities)if(a.feast===f)a.feast=null;
    }

    _feastEvent(food,hero,mode,label,a=hero,amount=0,used=0){
      const partner=a!==hero?a.type:null;
      this.ledger?.tactic?.({...food.pool,mode,partner,refundUsed:used},amount,mode==='eat'?1:0);
      this._effect('tactic',hero,a,.7,1,{...point(food),tx:food.x,ty:food.y,feast:mode,
        side:hero.team,food:food.primary,partner,ally:a.id,count:food.pool.spent.length,amount,used,label});
    }

    canTakeFood(a,food){
      return a.hp>0&&fighter(a)&&!a.air&&(a.team!==food.team||!a.hero&&!food.pool.spent.includes(a.id));
    }

    _resolveFeasts(){
      this.feasts=this.feasts.filter(food=>{
        const hero=this.get(food.source);
        if(!hero||hero.hp<=0)return false;
        if(this.time>=food.until){
          this._feastEvent(food,hero,'expire','魂食消散');
          return false;
        }
        if(this.time<food.ready)return true;
        let winner=null,best=food.radius**2;
        for(const a of this.entities){
          const dist=d2(a,food);
          if(dist>best||!this.canTakeFood(a,food)||dist===best&&winner&&a.id>winner.id)continue;
          winner=a;best=dist;
        }
        if(!winner)return true;
        if(winner.team!==food.team)this._feastEvent(food,hero,'deny','踩碎魂食',winner);
        else{
          const f=food.pool,amount=Math.min(f.heal,winner.maxHp-winner.hp),used=Math.min(f.refund,winner.cd||0);
          f.spent.push(winner.id);
          if(amount)this._heal(winner,amount,hero);
          if(used)winner.cd-=used;
          this._feastEvent(food,hero,'eat','分宴',winner,amount,used);
        }
        return false;
      });
    }

    rainbowTarget(e,s,valid,auto=false){
      let best=null,score=-Infinity;
      for(const t of this.entities){
        if(t.building||!valid(t))continue;
        const unit=fighter(t),low=health(t)<.4;
        const finish=low||t.hp<=affinity.amount(s.parts,affinity.unit(t),t);
        const strip=unit&&!low&&t.guardTime>.5;
        const threat=unit&&!finish&&this.entities.some(a=>a.team===e.team&&fighter(a)&&
          !a.hero&&a.hp>0&&this._canHit(t,a)&&near(t,a,this.attackRange(t)+a.radius));
        if(auto&&!finish&&!strip&&!threat)continue;
        if(e.order.type==='attack'&&e.order.target===t.id)return t;
        const value=(unit?10:0)+(finish?7:0)+(strip?3:0)+(threat?2:0)+(t.hero?1:0)-health(t);
        if(value>score){best=t;score=value}
      }
      return best;
    }

    _startRainbow(e,t,spec,double){
      const mark=!double&&fighter(t)&&t.hp>0;
      const f={...spec,kind:'rainbow',source:e.id,team:e.team,primary:t.id,started:this.time,
        ready:(this.tick+Math.round(spec.delay*HZ))/HZ,until:(this.tick+spec.duration*HZ)/HZ,
        count:0,mode:mark?'mark':double?'finish':t.hp<=0?'kill':'other',stripped:mark?t.guardTime:0};
      this.ledger?.tactic?.(f);
      if(!mark)return;
      // The first hit still pays for the guard. Remove masked older guards too,
      // but do not prevent a fresh buff or alter permanent armour or passives.
      if(t.lotus)this._lotusEvent(t,'break');
      t.guardTime=t.guard=0;
      if(t.brace)t.brace=null;
      if(t.hiddenBuffs)t.hiddenBuffs=t.hiddenBuffs.filter(b=>b.kind!=='guard');
      t.rainbow=f;
      this._effect('tactic',e,t,.6,1,{rainbow:'mark',side:e.team,stripped:f.stripped,
        label:f.stripped?'破护 · 问剑':'问剑'});
    }

    _parry(a,t){
      const f=a.rainbow;
      if(!f||t.team!==f.team||!fighter(t)||t.hero||this.time<f.ready||this.time>=f.until)return false;
      const e=this.get(f.source);
      if(!e||e.hp<=0||!near(e,a,f.radius))return false;
      if(++f.count>=f.limit)a.rainbow=null;
      this.ledger?.tactic?.({...f,mode:'parry',partner:t.type},0,1);
      this._effect('tactic',e,a,.6,1,{rainbow:'parry',side:e.team,ally:t.id,
        count:f.count,label:'问剑 · 格挡'});
      return true;
    }

    // Only actual snake bites count. Poison and fire share a pulse clock.
    snakePoison(e,t){
      return t.burns?.some(b=>b.team===e.team&&b.power===5&&(b.element==='木'||b.element==='水')&&b.until>this.tick)??false;
    }

    fangTarget(e,s){
      let first=null;
      for(const t of this.entities){
        if(t.team!==1-e.team||!fighter(t)||t.air||t.hp<=0||!near(e,t,s.fang.reach+1e-9)||
           near(e,t,s.radius+1e-9)||!this.visible(e.team,t.x,t.y)||!this.snakePoison(e,t))continue;
        if(e.order.type==='attack'&&e.order.target===t.id)return t;
        if(!first||health(t)<health(first))first=t;
      }
      return first;
    }

    // Wash counters only. A stack that already fired has hits=0 and its
    // protection timer must run out normally.
    // A rear guard gets one shove per Q. The ordinary ranged soldier must
    // actually be behind the warden, not between it and the attacker.
    braceSupport(e,t,s){
      if(!t||!this._front(t)||t.team===e.team||t.hp<=0||!this.visible(e.team,t.x,t.y))return null;
      return closest(this.entities,e,a=>packmate(e,a)&&!this._front(a)&&
        (a.x-e.x)*(t.x-e.x)+(a.y-e.y)*(t.y-e.y)<=0&&this._line(e,a),s.reach);
    }
    _shove(e,t,distance){
      const r=Math.sqrt(d2(e,t));
      if(r<.001)return 0;
      // Traverse short steps so neither a narrow corner nor another body can
      // be skipped. Keep both combat orders and any charge distance intact.
      let moved=0;
      const origin=point(t),dx=(t.x-e.x)/r,dy=(t.y-e.y)/r;
      for(let i=1;i<=10;i++){
        const n=distance*i/10,p={x:origin.x+n*dx,y:origin.y+n*dy};
        if(!this._canOffset(t,p.x-t.x,p.y-t.y)||!this._line(t,p)||
          this.entities.some(b=>b!==t&&!b.air&&!b.building&&b.hp>0&&(b.team>=0||b.wild)&&
            d2(p,b)<(t.radius+b.radius)**2&&d2(p,b)<d2(t,b)))break;
        t.x=p.x;t.y=p.y;moved=n;
      }
      if(moved)t.route=null;
      return moved;
    }

    _braceHook(e,t){
      const f=e.brace;
      if(e.hp<=0||!e.guardTime||this.tick>=f.end||this.tick<t.bracedUntil||
         !this.braceSupport(e,t,f)||!this._line(e,t))return;
      if(d2(e,t)<1e-6)return;
      e.brace=null;
      const origin=point(t),moved=this._shove(e,t,f.distance);
      if(moved)t.bracedUntil=this.tick+f.lock*HZ;
      this._effect('tactic',e,t,.72,1,{...point(t),side:e.team,brace:true,amount:moved,
        from:origin,label:moved?'推拒':'受阻'});
    }

    // A direct attack order can steer the gate. Otherwise use public positions
    // only. The line is fixed to these two units even if a better one appears.
    barPartner(e,s){
      const f=s.bar;
      const foes=this.entities.filter(t=>t.team===1-e.team&&fighter(t)&&!t.air&&t.hp>0&&
        near(e,t,f.reach+1.5)&&this.visible(e.team,t.x,t.y));
      const ordered=e.order.type==='attack'?e.order.target:0;
      let best=null,score=-1;
      for(const a of this.entities){
        if(!packmate(e,a))continue;
        const r=d2(e,a);
        if(r<f.min*f.min-1e-9||r>f.reach*f.reach+1e-9||!this._line(e,a))continue;
        let n=r+(this._front(a)?f.reach*f.reach:0);
        for(const t of foes){
          if(!this._onMoonLine(e,a,t,f.width+t.radius))continue;
          n+=100+(t.id===ordered?100*(foes.length+1):0);
        }
        if(n>score){score=n;best=a}
      }
      return best;
    }
    // The mark follows a single survivor. Recheck poison, visibility and
    // formation at attack time, so moving apart is a real answer to the cast.
    foxFire(e,t){
      return !!t.burns?.some(b=>b.team===e.team&&b.until>this.tick);
    }
    foxNeighbor(e,t,f){
      return this._neighbors(t,a=>a.team===1-e.team&&fighter(a)&&a.hp>0&&
        !affinity.unit(a).immune&&this.visible(e.team,a.x,a.y),f.radius,1)[0];
    }
    foxTarget(e,s,units=this.entities){
      const ordered=e.order.type==='attack'?e.order.target:null;
      let best=null,score=-1;
      for(const t of units){
        if(t.team!==1-e.team||!fighter(t)||t.hp<=0||!near(e,t,s.radius)||
           !this.visible(e.team,t.x,t.y)||affinity.immune(s.parts,affinity.unit(t)))continue;
        const value=(t.id===ordered?4:0)+(this.foxFire(e,t)?2:0);
        if(value>score||value===score&&(d2(e,t)<d2(e,best)||d2(e,t)===d2(e,best)&&t.id<best.id)){
          score=value;best=t;
        }
      }
      return best;
    }
    foxReady(e,s,foes){
      let soldiers=0;
      for(const t of foes){
        if(t.hp<=0||t.building||!near(e,t,s.radius)||!this.visible(e.team,t.x,t.y)||
           affinity.immune(s.parts,affinity.unit(t)))continue;
        if(t.wild){if(health(e)<=.5)return true;continue}
        if(t.team!==1-e.team||!fighter(t))continue;
        if(++soldiers>1||health(e)<=.75||t.hp<=affinity.amount(s.parts,affinity.unit(t),t)||
           this.foxFire(e,t)&&this.foxNeighbor(e,t,s.lure))return true;
      }
      return false;
    }
    _foxLure(e,s,hits){
      const t=this.foxTarget(e,s,hits),spec=s.lure;
      const f={kind:'lure',name:spec.name,team:e.team,source:e.id,primary:t?.id,
        started:this.time,ready:this.tick+Math.round(spec.delay*HZ),
        until:(this.tick+Math.round(spec.duration*HZ))/HZ,radius:spec.radius,power:spec.power,
        mode:t?'mark':'none'};
      this.ledger?.tactic?.(f);
      if(!t)return;
      t.lure=f;
      this.lureTargets[t.team]=t.id;
      this._effect('tactic',e,t,.65,1,{...point(t),side:e.team,lure:'mark',label:'离间'});
    }
    _endLure(t,mode,other=null,attacker=t){
      const f=t.lure,e=this.get(f.source);
      // Spend the mark before a lethal hit can trigger a reaction or a death.
      t.lure=null;
      this.lureTargets[t.team]=null;
      const amount=other?this._hit(e,other,affinity.profile(f.power,null,0,f.power)):0;
      const partner=other?.type;
      this.ledger?.tactic?.({...f,mode,partner},amount,other?1:0);
      if(e&&this.visible(e.team,t.x,t.y)&&(other||mode==='alone'||mode==='clean')){
        this._effect('tactic',e,other||t,.82,1,{...point(attacker),side:f.team,lure:mode,attacker:attacker.id,
          primary:t.id,partner,amount,count:other?1:0,label:other?'离间 · 惑击':mode==='clean'?'无毒火':'离群解惑'});
      }
    }
    _lureStrike(attacker,victim){
      const t=this.get(this.lureTargets[attacker.team]),f=t?.lure;
      if(!f||this.tick<f.ready||victim.team!==f.team||!fighter(victim))return false;
      const e=this.get(f.source);
      if(this.time>=f.until||!(e?.hp>0)){
        this._endLure(t,this.time>=f.until?'expired':'lost');
        return false;
      }
      // A neighbour can spend the single shared attack too. Its membership
      // is evaluated now, never frozen at cast time or inferred through fog.
      const reverse=attacker!==t;
      if(reverse&&(!fighter(attacker)||affinity.unit(attacker).immune||!near(t,attacker,f.radius)||
         !this.visible(f.team,attacker.x,attacker.y)||!this.visible(f.team,t.x,t.y)))return false;
      const failure=!this.visible(f.team,t.x,t.y)?'hidden':!this.foxFire(e,t)?'clean':null;
      const other=!failure&&(reverse?t:this.foxNeighbor(e,t,f));
      this._endLure(t,failure||(other?'turn':'alone'),other||null,attacker);
      return !!other;
    }

    // A single living trainee owns the opening. A splash, an echo, or the
    // sword's own follow-up cannot train it again.
    _starCut(e,t,q){
      if(e.hero||e.level>=4||!fighter(t)||t.hp<=0||t.team!==1-e.team)return;
      const prev=t.starCut;
      if(prev&&this.time<prev.until&&this.get(prev.source)?.hp>0)return;
      t.starCut={team:e.team,source:e.id,until:(this.tick+q.duration*HZ)/HZ,xp:q.xp};
      this._effect('tactic',e,t,.65,1,{...point(t),side:e.team,starCut:'mark',label:'合练'});
    }
    _learnCut(a,t){
      const f=t.starCut;
      if(!f||this.time>=f.until||a.id===f.source||a.hero||a.team!==f.team||!fighter(a))return;
      const e=this.get(f.source);
      t.starCut=null;
      if(!e||e.hp<=0||e.hero||e.level>=4)return;
      this._xp(e,f.xp);
      this._effect('tactic',e,e,.75,1,{side:e.team,starCut:'learn',amount:f.xp,ally:a.id,partner:a.type,
        primary:t.id,label:'合练 +'+f.xp+'经验'});
    }
    plumeReady(e,t,s,foes){
      if(t.hp<=0||!hostile(e.team,t)||!near(e,t,s.radius)||!this.visible(e.team,t.x,t.y))return false;
      if(t.type!=='worker')return true;
      return foes.some(a=>a!==t&&a.hp>0&&a.team===1-e.team&&near(t,a,s.spread)&&this.visible(e.team,a.x,a.y));
    }
    plumePreview(e,s){
      const valid=t=>t&&hostile(e.team,t)&&t.hp>0&&near(e,t,s.radius)&&
        this.visible(e.team,t.x,t.y)&&!affinity.immune(s.parts,affinity.unit(t));
      const wanted=e.order.type==='attack'&&this.get(e.order.target);
      const center=valid(wanted)?wanted:closest(this.entities,e,valid,s.radius);
      if(!center||!fighter(center)&&!this.entities.some(a=>a!==center&&a.team===1-e.team&&fighter(a)&&
         a.hp>0&&near(center,a,s.spread)&&this.visible(e.team,a.x,a.y)))return null;
      return this.plumePartner(e,center,s);
    }
    plumePartner(e,center,s){
      let a=null,best=Infinity;
      for(const t of this.entities){
        if(!packmate(e,t)||!near(e,t,s.plume.reach)||!this._line(e,t))continue;
        const d=d2(center||e,t);
        if(d<best||d===best&&t.id<a.id){a=t;best=d}
      }
      return a;
    }
    _startPlume(e,center,s,hit){
      const a=hit&&this.plumePartner(e,center,s),spec=s.plume;
      const f={...spec,kind:'plume',team:e.team,source:e.id,primary:center.id,ally:a?.id,partner:a?.type,
        started:this.time,ready:this.tick+Math.round(spec.delay*HZ),used:0,
        until:(this.tick+Math.round(spec.duration*HZ))/HZ,mode:!hit?'other':a?'start':'alone'};
      this.ledger?.tactic?.(f);
      if(!a)return;
      this.plumes.push(f);
      a.plume=f;
      this._effect('tactic',e,a,.75,1,{...point(a),side:e.team,plume:'start',partner:a.type,ally:a.id,label:'寄剑'});
    }
    _endPlume(f,mode){
      if(f.done)return;
      f.done=true;
      const e=this.get(f.source),a=this.get(f.ally);
      if(a?.plume===f)a.plume=null;
      this.ledger?.tactic?.({...f,mode});
      if(e&&a)this._effect('tactic',e,a,.62,1,{...point(a),side:f.team,plume:mode,partner:f.partner,
        used:f.used,label:mode==='full'?'双剑尽':mode==='expired'?'寄剑结束':'寄剑中断'});
    }
    _plumeLive(f){
      if(f.done)return false;
      const e=this.get(f.source),a=this.get(f.ally);
      const mode=this.time>=f.until?'expired':!(e?.hp>0)?'lost':!(a?.hp>0)||a.hero?'broken':
        !near(e,a,f.limit)?'range':!this._line(e,a)?'wall':null;
      if(mode)this._endPlume(f,mode);
      return !mode;
    }
    _plumeStrike(a,t){
      const f=a.plume;
      if(!f||this.tick<f.ready||!this._plumeLive(f)||!fighter(t)||t.air||
         t.team!==1-f.team||t.hp<=0||!this.visible(f.team,t.x,t.y))return;
      const e=this.get(f.source),d=this._defs(e.team)[e.type];
      if(!near(e,t,f.range)||near(e,t,this.attackRange(e,d)+t.radius)||!this._canHit(e,t))return;
      // Borrow at most one upcoming normal attack. A carried swing still
      // pays the remaining interval, uses elemental stacks and sword research.
      const debt=e.attackCd;
      if(debt>this.attackInterval(e,d)+1e-8)return;
      f.used++;
      const amount=this._strike(e,t,d)||0;
      e.attackCd+=debt;
      this.ledger?.tactic?.({...f,mode:'swing',primary:t.id},amount,1);
      this._effect('tactic',e,t,.6,1,{...point(a),side:e.team,plume:'swing',ally:a.id,partner:a.type,
        primary:t.id,amount,count:1,used:f.used,label:'寄剑 · 追击'});
      if(f.used>=f.cap)this._endPlume(f,'full');
    }

    barReady(e,s,foes){
      let workers=0,threat=false;
      for(const t of foes){
        if(t.hp<=0||t.building||!near(e,t,s.radius)||!this.visible(e.team,t.x,t.y))continue;
        if(t.wild){if(t.slowTime<=.5)return true;continue}
        if(t.team!==1-e.team)continue;
        if(!fighter(t)){workers++;continue}
        if(t.hp<=affinity.amount(s.parts,affinity.unit(t),t)||health(e)<=.5)return true;
        // Do not spend the protection while Q still covers the frontline,
        // except to peel a ground attacker from a vulnerable firing position.
        if(this._front(t)&&this.entities.some(a=>packmate(e,a)&&!this._front(a)&&
           near(t,a,this.attackRange(t)+a.radius)&&this._canHit(t,a)))return true;
        if(t.slowTime<=.5||this._front(t)||t.hero)threat=true;
      }
      return (workers>=2||threat)&&e.guardTime<=2;
    }
    _barEvent(f,mode,t){
      const u=this.get(f.source),a=this.get(f.ally);
      const stop=mode==='stop';
      if(mode!=='start'&&!stop)f.done=true;
      this.ledger?.tactic?.({...f,mode,primary:stop?t.id:undefined},0,stop?1:0);
      if(u){
        const target=t||a||u;
        this._effect('tactic',u,target,.75,1,{...point(target),side:f.team,bar:mode,ally:f.ally,
          partner:f.partner,label:stop?'截停':mode==='start'?'合闸':mode==='alone'?'独守':mode==='full'?'截停两人':'撤闸'});
      }
    }
    _startBar(e,s){
      const a=this.barPartner(e,s);
      const f={...s.bar,kind:'bar',team:e.team,source:e.id,started:this.time,spent:[],
        ally:a?.id,partner:a?.type,ready:this.tick+Math.round(s.bar.delay*HZ),
        until:(this.tick+Math.round(s.bar.duration*HZ))/HZ};
      if(a)this.bars.push(f);
      this._barEvent(f,a?'start':'alone');
    }
    _barLive(f){
      if(f.done)return false;
      const e=this.get(f.source),a=this.get(f.ally);
      const mode=this.time>=f.until?'expired':!(e?.hp>0)?'lost':!(a?.hp>0)||a.hero?'broken':
        !near(e,a,f.limit)?'range':!this._line(e,a)?'wall':null;
      if(mode)this._barEvent(f,mode);
      return !mode;
    }
    // Only voluntary ground movement can spend a stop. Collision, a shove,
    // attacking in place or sweeping the line over a stationary unit cannot.
    _barStep(t,next){
      if(!fighter(t)||t.air)return false;
      for(const f of this.bars){
        if(f.team===t.team||this.tick<f.ready||f.spent.includes(t.id)||!this._barLive(f))continue;
        const e=this.get(f.source),a=this.get(f.ally);
        if(!this.visible(f.team,t.x,t.y)||!this.visible(t.team,e.x,e.y)||!this.visible(t.team,a.x,a.y))continue;
        const width=f.width+t.radius;
        if(!this._onMoonLine(e,a,t,width)&&!this._onMoonLine(e,a,next,width))continue;
        if(!this._line(t,e)&&!this._line(t,a))continue;
        t.rootTime=Math.max(t.rootTime,f.root);
        f.spent.push(t.id);
        this._barEvent(f,'stop',t);
        if(f.spent.length>=f.cap)this._barEvent(f,'full');
        return true;
      }
      return false;
    }

    mistPatient(e,s,list=this.entities){
      const stacks=t=>Math.max(t.mindHits||0,...Object.values(t.elementMarks||{}).map(m=>m.hits));
      let patient=null,peak=0;
      for(const t of list){
        if(t===e||t.team!==e.team||t.hero||!fighter(t)||t.hp<=0||t.hp>=t.maxHp||!near(e,t,s.radius))continue;
        const n=stacks(t);
        if(n&&(n>peak||n===peak&&(health(t)<health(patient)||health(t)===health(patient)&&t.id<patient.id))){
          patient=t;peak=n;
        }
      }
      return patient&&{patient,peak};
    }
    _mistAid(e,s,targets){
      const a=this.mistPatient(e,s,targets)?.patient;
      if(!a)return;
      let amount=a.mindHits;
      a.mindHits=a.mindTime=0;
      if(a.elementMarks){
        for(const [el,m] of Object.entries(a.elementMarks))if(m.hits){
          amount+=m.hits;
          delete a.elementMarks[el];
        }
        if(!Object.keys(a.elementMarks).length)a.elementMarks=null;
      }
      this._effect('tactic',e,a,.7,1,{...point(a),side:e.team,mist:true,label:'洗痕',amount});
    }

    forgetPartner(e,s){
      // Snapshot the order list before the lamp changes health ordering.
      const {troops}=this.orderTargets(e,s.branch);
      let a=null;
      for(const t of troops)if(t!==e&&!t.hero&&t.cd>0&&(!a||t.cd>a.cd))a=t;
      return a;
    }
    forgetCandidate(t){
      return t.hp>0&&fighter(t)&&!affinity.unit(t).immune;
    }
    // A focused victim often dies during the warning. Prefer someone
    // healthy enough to answer, already facing a possible ordinary target.
    // Only public stats and friendly positions are used.
    forgetValue(e,s,t){
      if(!this.forgetCandidate(t)||!this.visible(e.team,t.x,t.y)||!this.forgetPartner(e,s))return 0;
      const hp=t.hp-affinity.amount(s.parts,affinity.unit(t),t);
      if(hp<=0)return 0;
      const reach=this.attackRange(t);
      const threat=this.entities.some(a=>a.team===e.team&&!a.hero&&fighter(a)&&
        near(t,a,reach+a.radius)&&this._canHit(t,a));
      return Math.min(1.65,hp/95)+(threat?1:0);
    }
    forgetReady(e,s,t){
      if(t.building||t.wild||health(e)<=.55||t.hp<=affinity.amount(s.parts,affinity.unit(t),t))return true;
      if(this.forgetCandidate(t)&&this.forgetPartner(e,s))return true;
      const {troops,rank}=this.orderTargets(e,s.branch);
      return troops.some(a=>health(a)<(rank?.7:.5))||this.entities.some(a=>a!==t&&a.team===1-e.team&&
        !a.building&&a.hp>0&&near(a,t,s.spread)&&this.visible(e.team,a.x,a.y));
    }
    _startForget(e,t,s,a,connected){
      const spec=s.forget;
      const mode=!fighter(t)||affinity.unit(t).immune?'other':t.hp<=0?'kill':!connected?'blocked':!a?'alone':'mark';
      const f={kind:'forget',name:spec.name,team:e.team,source:e.id,primary:t.id,
        ally:a?.id,partner:a?.type,started:this.time,ready:this.tick+Math.round(spec.delay*HZ),
        until:(this.tick+Math.round(spec.duration*HZ))/HZ,lag:spec.lag,mode};
      this.ledger?.tactic?.(f);
      if(mode!=='mark')return;
      this.forgets.push(f);
      t.forget=f;
      this._effect('tactic',e,t,.7,1,{...point(t),side:e.team,forget:mode,partner:a.type,ally:a.id,label:'还时'});
    }
    _endForget(f,mode,amount=0){
      if(f.done)return;
      f.done=true;
      const e=this.get(f.source),t=this.get(f.primary),a=this.get(f.ally);
      if(t?.forget===f)t.forget=null;
      this.ledger?.tactic?.({...f,mode},amount,mode==='refund'?1:0);
      if(e&&a)this._effect('tactic',e,a,.75,1,{...point(a),side:f.team,forget:mode,primary:f.primary,
        partner:f.partner,ally:f.ally,amount,count:mode==='refund'?1:0,label:mode==='refund'?'还时 · 战技就绪':'还时结束'});
    }
    _forgetCheck(f){
      if(f.done)return false;
      const a=this.get(f.ally),e=this.get(f.source),t=this.get(f.primary);
      const mode=this.time>=f.until?'expired':!(e?.hp>0)?'lost':!(t?.hp>0)?'killed':
        !(a?.hp>0)||a.hero?'broken':a.cd<=0?'ready':null;
      if(mode)this._endForget(f,mode);
      return !mode;
    }
    _forgetStrike(t,victim){
      const f=t.forget;
      if(!f||this.tick<f.ready||victim.team!==f.team||victim.hero||!fighter(victim)||!this._forgetCheck(f))return;
      const a=this.get(f.ally),seconds=Math.round(a.cd*100)/100;
      a.cd=0;
      t.attackCd+=f.lag;
      this._endForget(f,'refund',seconds);
    }

    // Fill a missing second bounce from the sole neighbour. Never double-hit
    // the primary, pierce fog, or change the first two hits of a dense cluster.
    _arcs(center,valid,radius,conduct){
      const sides=this._neighbors(center,valid,radius,2);
      if(conduct&&sides.length===1&&!sides[0].building){
        const next=this._neighbors(sides[0],a=>a!==center&&valid(a),radius,1)[0];
        if(next)sides.push(next);
      }
      return sides;
    }
    _traceBolt(e,t){
      e.thunder=fighter(t)&&t.hp>0?{id:t.id,tick:this.tick}:null;
    }
    boltTarget(e,s){
      const mark=e.thunder;
      if(!mark||this.tick-mark.tick>=s.bolt.memory*HZ)return;
      const t=this.get(mark.id);
      if(t&&t.team===1-e.team&&t.hp>0&&this.visible(e.team,t.x,t.y))return t;
    }
    boltPlan(e,s){
      const target=this.boltTarget(e,s),b=s.bolt;
      if(!target||near(e,target,s.radius)||!near(e,target,b.reach))return null;
      const named=e.order.type==='attack'&&e.order.target===target.id;
      if(!named&&this.entities.some(t=>!t.building&&hostile(e.team,t)&&t.hp>0&&near(e,t,s.radius)&&
        this.visible(e.team,t.x,t.y)&&!affinity.immune(s.parts,affinity.unit(t))))return null;
      const relay=closest(this.orderTargets(e,s.branch).troops,target,
        a=>a!==e&&!a.hero&&fighter(a),b.link+1e-9);
      return relay?{target,relay}:null;
    }
    _startBolt(e,{target,relay},s){
      const {name,radius,delay,link}=s.bolt;
      const f={name,kind:'bolt',...point(target),source:e.id,team:e.team,primary:target.id,
        relay:relay.id,partner:relay.type,radius,link,started:this.time,until:this.time+delay,
        ready:this.tick+Math.round(delay*HZ)};
      this.bolts.push(f);
      this.ledger?.tactic?.({...f,mode:'pending'});
      this._effect('tactic',e,target,delay,radius,{...point(f),bolt:'mark',side:e.team,
        partner:f.partner,relay:f.relay,label:'引雷 · 快离开'});
    }
    _resolveBolts(){
      this.bolts=this.bolts.filter(f=>{
        const e=this.get(f.source),a=this.get(f.relay);
        let mode=!(e?.hp>0)?'lost':!(a?.hp>0)||a.hero||a.team!==f.team?'broken':null;
        if(!mode&&f.ready>this.tick)return true;
        let amount=0,count=0;
        if(!mode&&!near(a,f,f.link+1e-9))mode='broken';
        if(!mode&&!this.visible(f.team,f.x,f.y))mode='fog';
        if(!mode){
          const s=this._defs(f.team)[e.type].advanced,affected=[];
          for(const t of this.entities){
            if(t.team!==1-f.team||t.building||t.hp<=0||!near(f,t,f.radius)||
              !this.visible(f.team,t.x,t.y)||affinity.immune(s.parts,affinity.unit(t)))continue;
            const before=t.hp;
            this._hit(e,t,s.parts);
            if(t.hp>=before)continue;
            count++;amount+=before-Math.max(0,t.hp);
            t.slowTime=Math.max(t.slowTime,s.duration);
            if(t.hp>0)affected.push(t);
          }
          this._signature(e,s.signature,f,affected);
          mode=count?'hit':'miss';
        }
        this.ledger?.tactic?.({...f,mode},amount,count);
        if(e)this._effect('tactic',e,f,.65,f.radius,{...point(f),bolt:mode,side:f.team,
          partner:f.partner,relay:f.relay,amount,count,label:count?'落雷 · '+count+' 人':mode==='miss'?'避雷':'断雷'});
        return false;
      });
    }

    coilAnchor(e,s){
      let a=null;
      for(const b of this.entities)if(packmate(e,b)&&near(e,b,s.coil.reach+1e-9)&&
        (!a||d2(b,e)<d2(a,e)))a=b;
      return a;
    }

    coilTarget(e,s,valid){
      let first=null,score=-Infinity;
      for(const t of this.entities){
        if(t.building||t.hp<=0||!hostile(e.team,t)||!near(e,t,s.radius+1e-9)||
           !this.visible(e.team,t.x,t.y)||(valid&&!valid(t)))continue;
        if(e.order.type==='attack'&&e.order.target===t.id)return t;
        const priority=fighter(t)?(health(t)<.4?4:!t.air&&this.snakePoison(e,t)?3:
          !t.air&&e.focus===t.id?2:1):0;
        if(priority-health(t)>score){first=t;score=priority-health(t)}
      }
      return first;
    }

    coilReady(e,s,t){
      if(!t)return false;
      if(health(t)<.4||t.hp<=affinity.amount(s.parts,affinity.unit(t),t))return true;
      if(!fighter(t))return false;
      if(health(e)<=.4&&this.time-e.lastHurt<=3)return true;
      const a=!t.air&&this.coilAnchor(e,s);
      if(!a||!near(a,t,s.coil.limit)||near(a,t,1.4)||!this._line(t,a))return false;
      // Only count a bite that is actually in range and aimed at this victim.
      return this.snakePoison(e,t)||this.entities.some(u=>u.team===e.team&&u.hp>0&&
        (u.type==='vanguard'||u.type==='avatar')&&u.attackCd<=.75&&u.order.type!=='move'&&
        (u.order.type==='attack'?u.order.target:u.focus)===t.id&&near(u,t,this.attackRange(u)+t.radius));
    }

    _startCoil(e,t,s){
      const a=this.coilAnchor(e,s);
      if(!a)return;
      const f={...s.coil,kind:'coil',team:e.team,source:e.id,primary:t.id,anchor:a.id,
        partner:a.type,started:this.time,ready:this.tick+Math.round(s.coil.delay*HZ),
        until:this.time+s.coil.delay+s.coil.duration,distance:0};
      t.coil=f;
      this.coils.push(f);
      this.ledger?.tactic?.({...f,mode:'mark'});
      this._effect('tactic',e,t,.65,1,{...point(t),coil:'mark',side:e.team,anchor:a.id,partner:a.type,label:'牵猎'});
    }

    _finishCoil(f,reason){
      const e=this.get(f.source),t=this.get(f.primary);
      if(t)t.coil=null;
      const amount=Math.round(f.distance*100)/100,mode=amount?'pull':reason;
      this.ledger?.tactic?.({...f,mode},amount,amount?1:0);
      if(e&&t&&this.visible(f.team,t.x,t.y))this._effect('tactic',e,t,.68,1,{
        ...point(t),coil:mode,side:f.team,anchor:f.anchor,partner:f.partner,amount,
        label:amount?'牵回 '+amount+' 格':'脱钩'});
      f.done=true;
      return false;
    }

    _resolveCoils(){
      this.coils=this.coils.filter(f=>{
        if(f.done)return false;
        const a=this.get(f.anchor),e=this.get(f.source),t=this.get(f.primary);
        if(!e||!t||!a||!packmate(e,a))return this._finishCoil(f,'lost');
        if(this.tick<f.ready)return true;
        if(!this.visible(e.team,t.x,t.y)||!near(a,t,f.limit+1e-9)||!near(e,t,f.limit+1e-9))
          return this._finishCoil(f,'range');
        if(!f.distance&&!this.snakePoison(e,t))return this._finishCoil(f,'clean');
        // Displacement does not replace orders, charge a lance, or stun.
        const r=Math.sqrt(d2(a,t)),step=Math.min(f.travel/(f.duration*HZ),r-a.radius-t.radius-.08);
        if(step<.001)return this._finishCoil(f,'block');
        const dx=(a.x-t.x)*step/r,dy=(a.y-t.y)*step/r,p={x:t.x+dx,y:t.y+dy};
        if(!this._canOffset(t,dx,dy)||!this._line(t,p))return this._finishCoil(f,'block');
        for(const b of this.entities){
          if(b===t||b===a||b.air||b.building||b.hp<=0||b.team<0)continue;
          if(d2(p,b)<(t.radius+b.radius)**2&&d2(p,b)<d2(t,b))return this._finishCoil(f,'block');
        }
        t.x=p.x;t.y=p.y;t.route=null;t.dragTick=this.tick;
        f.distance+=step;
        if(this.tick+1>=f.ready+Math.round(f.duration*HZ))return this._finishCoil(f,'pull');
        return true;
      });
    }

    _cast(e, key, auto=false) {
      if(e.ram)return '冲关中，移动可取消';
      if (e.hp <= 0) return '单位已阵亡';
      if (e.silenceTime > 0) return '处于禁法状态，暂时无法施法';
      const s = this._defs(e.team)[e.type][key];
      const timer = key === 'advanced' ? 'advancedCd' : 'cd';
      if (key === 'advanced' && !e.hero) return '晋升英雄后解锁';
      if(s?.lotus&&e.lotus)return this._lotusRelease(e,s,auto);
      const singer=s?.song&&this.wakeSinger(e),debt=singer?e.cd:0;
      if(singer&&this.time<e.wake.ready)return '借歌起调中';
      if (!s || !singer&&e[timer] > 0) return '技能冷却中';
      const sidereal=this._siderealEnabled(s),eclipse=this._eclipseEnabled(s),blade=this._bladeEnabled(s),edict=this._edictEnabled(s);
      const ram=this._ramEnabled(s);
      const ally = t => t.team === e.team && !t.building && t.hp > 0 && (!(sidereal||eclipse)||fighter(t)) &&
        near(singer||e, t, s.radius+(s.dew||s.lamp||s.song||s.shell||s.alms||s.lotus||sidereal||eclipse?1e-9:0));
      const enemy = t => hostile(e.team,t) && t.hp > 0 && this.visible(e.team, t.x, t.y) &&
        !affinity.immune(s.parts,affinity.unit(t)) &&
        (!auto || !t.wild || (e.order.type==='attack' && e.order.target===t.id) ||
          this.get(t.focus)?.team===e.team || this.get(t.provokedBy)?.team===e.team && this.time-t.lastHurt<4);
      const fang=s.fang?this.fangTarget(e,s):null;
      const inRange = t => t===fang || enemy(t) && near(e,t,s.radius+(s.flood||s.watchfire||s.reap||s.zenith||s.cinders||s.recoil||s.fang||s.thunder||s.stomp||s.eye||s.swoop||s.draft||s.firewing||s.breach||s.batter||s.bulwark||s.gong||s.finale||s.starfall||s.swordRain||s.blade||s.devour||s.lava||ram?1e-9:0));
      // Only a direct attack order expresses intent. Never use automatic aggro
      // or a last-known position to redirect a spell.
      const ordered = e.order.type === 'attack' && this.get(e.order.target);
      const priority = ordered && inRange(ordered) ? ordered : null;
      const wait = '等待自动施法时机';
      if (auto) {
        const defensive = ['heal','mend','guard','aegis'].includes(s.kind);
        if(s.recoil&&!this.scaleReady(e))return wait;
        if(s.lamp){
          const plan=this.lampPlan(e,s);
          if(!plan||plan.target&&e.order.type!=='hold')return wait;
        }
        if(!defensive&&e.order.response?.mode==='evade')return wait;
        if (!defensive && !s.convoy && !s.recoil && ['move','gather','build'].includes(e.order.type)) return wait;
        if(s.reap&&this.holdLamp(e))return wait;
        if(s.cinders&&this.holdStarfire(e))return wait;
        if(s.draft&&this.wingcuts.some(f=>!f.done&&f.source===e.id))return wait;
        if(s.convoy&&!this.convoyReady(e,s))return wait;
        if(s.passage&&!this.passageReady(e,s))return wait;
        if(sidereal&&!this.siderealReady(e,s))return wait;
        if(eclipse&&!this.eclipseReady(e,s))return wait;
        if(s.lotus&&!this.lotusReady(e,s))return wait;
        if (!s.lamp && !s.lotus && !sidereal && !eclipse && !s.passage && !s.convoy && ['guard','aegis','fury'].includes(s.kind) && !this._autoBuff(e,s.kind,ally,enemy) &&
            !(s.combo==='dream'&&this.entities.some(t=>ally(t)&&this._canDream(t))))return wait;
      }
      let center = singer||e, radius = s.radius || 1, follow=null,relay=null,turn=false,ride=null,bolt=null;
      // Preserve the exact hit list, including secondary arcs and immunity checks.
      const affected=s.signature?[]:null;
      let guided=null,protectedCount=0;
      let plumeHit=false;
      let epicenter=null,inkHit=false,zenithHit=false;
      let tide=null,drive=null,cut=null,gate=null,repairs=0,wing=null,wingHit=0,groundHits=0;
      const lavaHits=s.lava?[]:null;
      const ramHits=ram?[]:null;
      const wingHits=s.swoop?[]:null;
      const watchHits=s.watchfire?[]:null;
      const recoil=s.recoil&&this.recoilPlan(e),quakeHits=s.recoil?[]:null;
      const foxHits=s.lure?[]:null;
      const moonHits=s.moon?[]:null;
      const feastHits=s.feast?[]:null,feastRescue=!!s.feast&&health(e)<.5;
      let patients=null,recipient=null,connected=false,bladeHit=0,edictHit=null;
      // Select before the lamp order heals anyone and changes the ranking.
      const passengers=s.passage?this.passageTargets(e,s):null;
      const strike=(target,multiplier=1,pierce=0)=>{
        const before=target.hp;
        const damage=this._hit(e,target,s.parts,multiplier,pierce);
        if(quakeHits&&damage&&target.hp<before)quakeHits.push({id:target.id,type:target.type,amount:before-Math.max(0,target.hp)});
        // A mirror interception leaves the intended target untouched.
        if(damage&&target.hp<before&&fighter(target)){
          if(s.draft&&!target.air)groundHits++;
          if(s.plume)plumeHit=true;
          if(wingHits)wingHits.push(target);
          if(watchHits&&target.team===1-e.team)watchHits.push(target);
          if(foxHits)foxHits.push(target);
          if(feastHits)feastHits.push(target);
          if(s.scrap&&multiplier===2){
            const mark={...s.scrap,source:e.id,until:(this.tick+s.scrap.duration*HZ)/HZ};
            if(target.hp<=0)this._payScrap(target,e,mark);
            else (target.scraps??=[]).push(mark);
          }
        }
        if(lavaHits&&damage&&target.hp<before)lavaHits.push({id:target.id,type:target.type,amount:damage});
        if(ramHits&&damage&&target.hp<before)ramHits.push({id:target.id,type:target.type,amount:damage});
        if(damage&&moonHits&&fighter(target))moonHits.push(target.id);
        if(damage && affected && target.hp>0 && !target.building&&(!ram&&!s.lava||target.hp<before))affected.push(target);
        return damage;
      };
      switch (s.kind) {
        case 'guard':
          if (!this._guard(e, s)) return '已有更强或同等护体';
          if(s.patch)e.patchUntil=this.time+s.duration;
          if(s.school)e.scale={end:this.tick+s.duration*HZ};
          if(s.brace)e.brace={...s.brace,end:this.tick+s.duration*HZ};
          break;
        case 'aegis':
        case 'fury': {
          let changed = false;
          if(s.lamp&&e.order.type==='hold')guided=this.lampTarget(e,s);
          for (const t of this.entities) {
            if (!ally(t)||guided&&t!==e) continue;
            const applied = s.kind === 'aegis' ? this._guard(t, s) : this._fury(t, s.power, sidereal?s.sidereal.delay:s.duration);
            if(sidereal&&applied)affected.push(t);
            if(s.lamp&&applied)protectedCount++;
            if (s.combo==='dream' && this._canDream(t)) {
              t.cd=Math.max(0,t.cd-3);
              changed=true;
              follow=e;
            }
            if (applied) changed = true;
          }
          if (!changed && !guided && !eclipse && !s.convoy && !(passengers&&(passengers.length||impaired(e)||e.cd))) return '范围内友军已有更强或同等增益';
          break;
        }
        case 'mend': {
          if(s.rivet||s.craft){
            if(s.rivet){
              const b=this.rivetTarget(e,s,this.entities,!auto);
              if(!b)return '6 格内没有可修复的建筑';
              if(auto&&!this.rivetReady(e,s))return wait;
              repairs=Math.min(s.power,b.maxHp-b.hp);
              this._heal(b,repairs);
              affected.push(b);
            }else{
              const targets=this.entities.filter(t=>t.team===e.team&&t.building&&t.progress===1&&t.hp>0&&
                t.hp<t.maxHp&&near(e,t,s.radius+1e-9));
              // Manual emergency repair can save a foundation, never train on it.
              if(!targets.length&&!auto){
                const sites=this.entities.filter(t=>t.team===e.team&&t.building&&t.progress<1&&t.hp>0&&
                  t.hp<t.maxHp&&near(e,t,s.radius+1e-9));
                if(!sites.length)return '3 格内没有可修复的建筑';
                for(const t of sites)this._heal(t,s.power);
                break;
              }
              if(!targets.length)return wait;
              if(auto&&!targets.some(t=>t.maxHp-t.hp>=s.craft.patch||health(t)<.5))return wait;
              for(const t of targets){
                const hp=t.hp;this._heal(t,s.power);repairs+=t.hp-hp;
              }
              if(e.level<4&&repairs>=s.craft.patch)this._xp(e,s.craft.xp);
            }
            break;
          }
          if(s.paper)gate=this.paperPort(e,s);
          const targets = this.entities.filter(t => t.team === e.team && t.building &&
            t.hp > 0 && (t.hp < t.maxHp||t===gate) &&
            near(e,t,s.radius+(s.paper?1e-9:0)));
          if (!targets.length) return s.paper?'请靠近完工寄魂栈或受损的己方建筑':'附近没有受损的友方建筑';
          if (auto && !(s.paper?this.paperReady(e,s):targets.some(t=>t.progress===1 && (health(t)<=.5 || t.maxHp-t.hp>=s.power*.7)))) return wait;
          for(const t of targets){
            const hp=t.hp;
            this._heal(t,s.power);
            repairs+=t.hp-hp;
          }
          if(affected)affected.push(...targets);
          break;
        }
        case 'heal': {
          const allies=s.suture||s.aidXp?this._medicAllies(e,s):this.entities.filter(ally);
          const targets=allies.filter(t=>t.hp<t.maxHp);
          if(!targets.length&&!(s.suture&&allies.some(t=>this._canPurify(e,t))))return '附近没有受伤的友军';
          if(s.suture){
            if(auto&&!this.medicReady(e,s,e.autoQ,allies))return wait;
            patients=this.sutureTargets(e,s,targets);
          }
          if(auto&&s.dew&&!this.dewReady(e,s,targets))return wait;
          if (auto && s.combo==='ferry' && !this._rescueReady(targets))return wait;
          const urgent=s.mist&&this.mistPatient(e,s,targets)?.peak===2;
          if (auto && !s.dew && !urgent && !s.suture && !targets.some(t=>health(t)<=.45) &&
              targets.reduce((n,t)=>n+Math.min(s.power,t.maxHp-t.hp),0)<s.power*.8) return wait;
          if(singer){
            if(auto&&!this.songReady(e,s))return wait;
            const f=e.wake;
            f.extra=debt;
            const patients=targets.map(t=>({id:t.id,type:t.type,amount:Math.min(s.power,t.maxHp-t.hp)}));
            for(const t of targets)this._heal(t,s.power,e);
            this._endWake(f,'sung',patients);
            break;
          }
          if(s.mist)this._mistAid(e,s,targets);
          let credit=false,aidTotal=0;
          for (const t of targets) {
            if(s.dew&&t!==e)aidTotal+=Math.min(t.maxHp-t.hp,s.power);
            const rescue=s.combo==='ferry' && health(t)<.4;
            const aid=s.aidXp&&!credit&&t.maxHp-t.hp>=s.aidMin&&(health(t)<.5||t.guardTime>0);
            this._heal(t,s.power+(rescue?18:0),e);
            if(aid&&this._rescueCredit(e,t,s.aidXp)){
              credit=true;
              this._effect('tactic',e,t,.65,1,{...point(t),aid:true,side:e.team,label:'甘霖救急',amount:s.aidXp});
            }
            if(rescue)follow=e;
            if(rescue&&s.rescueXp&&!credit)credit=this._rescueCredit(e,t,s.rescueXp);
            if(s.combo==='riposte' && fighter(t) && t.guardTime>0 && t.attackCd>0){
              t.attackCd=Math.max(0,t.attackCd-.6);
              follow=e;
            }
          }
          if(s.dew&&e.level<4&&aidTotal>=s.dew.min){
            this._xp(e,s.dew.xp);
            this._effect('combo',e,e,.7,1,{...point(e),label:'含苞救援 +'+s.dew.xp,side:e.team});
          }
          break;
        }
        case 'execute':
        case 'shatter': {
          if(s.wingcut){
            wing=this.wingChoice(e,s,auto);
            if(!wing)return auto?wait:'范围内没有可见敌人';
            center=wing.t;
          }else if(s.chisel){
            center=this.chiselTarget(e,s,auto);
            if(!center)return auto?wait:'范围内没有可见敌军';
          }else if(s.docket||edict){
            center=s.docket?this.docketTarget(e,s,auto):this.edictTarget(e,s,auto);
            if(!center)return auto?wait:s.docket?'范围内没有可受精神伤害的敌军':'范围内没有敌方部队';
          }else if(blade){
            center=this.bladeTarget(e,s,auto);
            if(!center)return auto?wait:'范围内没有敌人';
          }else if(s.finale){
            center=this.finaleTarget(e,s,auto);
            if(!center)return auto?wait:'范围内没有敌人';
          }else if(s.pursuit){
            center=this.pursuitTarget(e,s,auto);
            if(!center)return auto?wait:'范围内没有敌方部队';
          }else if(s.skyway){
            center=this.skyTarget(e,s,auto);
            if(!center)return auto?wait:'范围内没有敌人';
          } else if(s.coil){
            center=this.coilTarget(e,s,enemy);
            if(!center)return '范围内没有敌方部队';
            if(auto&&!this.coilReady(e,s,center))return wait;
          } else if (s.rainbow||s.scrap) {
            center=s.scrap?this.scrapTarget(e,s,inRange,auto):this.rainbowTarget(e,s,inRange,auto);
            if(!center)return auto?wait:'范围内没有敌方部队';
          } else if (s.ride) {
            center=this.rideTarget(e,s,inRange);
            if(!center)return '范围内没有敌方部队';
            if(auto&&!this.rideReady(e,s,center))return wait;
          } else if(s.reap){
            center=this.reapTarget(e,s,this.entities,inRange);
            if(!center)return '范围内没有敌方部队';
            if(auto&&health(center)>=.4&&center.hp>affinity.amount(s.parts,affinity.unit(center),center))return wait;
            if(e.watch?.mode==='carry')this._watchEvent(e.watch,'chase');
          } else if (s.kind === 'execute') {
            for (const t of this.entities) if (!t.building && inRange(t) &&
              (center === e || health(t) < health(center))) center = t;
            if (center === e) return '范围内没有敌方部队';
            if (auto && health(center)>=.4 && center.hp>affinity.amount(s.parts,affinity.unit(center),center) &&
                !(s.turn&&fighter(center)&&this._turnThreat(e,center.id,s.turn))) return wait;
          } else {
            center = s.batter&&!auto&&priority ? priority : priority?.building ? priority :
              closest(this.entities, e, t => enemy(t) && t.building, s.radius+(s.batter?1e-9:0)) ||
              priority || closest(this.entities, e, enemy, s.radius+(s.batter?1e-9:0));
            if (!center) return '范围内没有敌人';
            if (auto && !center.building && center.hp>affinity.amount(s.parts,affinity.unit(center),center)*.5) return wait;
          }
          radius = .9;
          const multiplier = s.kind === 'execute' ? (health(center) < .4 ? 2 : edict&&fighter(center) ? s.edict.first : 1) :
            (center.building ? (blade ? 1-s.blade.cap*s.blade.share : 1) : wing?.tag?s.wingcut.share:.5);
          this._effect('shot', e, center, .22, 1, { kind: s.kind });
          const hpBefore=center.hp;
          const hit=strike(center,multiplier);
          if(wing)wingHit=hit&&center.hp<hpBefore?hit:0;
          if(blade)bladeHit=hit;
          if(edict)edictHit={finish:multiplier===2,connected:hit>0&&center.hp<hpBefore,first:hit};
          if(s.toll&&hit&&center.hp<hpBefore)this._toll(e,center,s.toll);
          if(s.coil){
            const mode=multiplier===2?'finish':!fighter(center)||center.air?'other':
              center.hp<=0?'early':!hit||center.hp>=hpBefore?'blocked':!this.coilAnchor(e,s)?'alone':null;
            if(!mode)this._startCoil(e,center,s);
            else this.ledger?.tactic?.({name:s.coil.name,kind:'coil',source:e.id,team:e.team,
              started:this.time,until:this.time,primary:center.id,mode});
          }
          if(hit>0&&s.rainbow)this._startRainbow(e,center,s.rainbow,multiplier===2);
          if(s.pursuit&&hit>0&&center.hp<hpBefore&&fighter(center))inkHit=true;
          turn=hit>0&&s.turn&&fighter(center);
          if(hit>0&&s.ride)ride={double:multiplier===2};
          break;
        }
        case 'shot':
        case 'chain':
        case 'blast': {
          const setup=s.combo==='cross' ? t=>!t.building && (t.slowTime>0 || t.guardTime>0) :
            s.combo==='beacon' ? t=>!t.building && !t.beaconTime : null;
          let hinted=null;
          if(auto&&!priority&&s.combo==='beacon'){
            let best=-Infinity;
            for(const t of this.entities){
              if(!near(e,t,s.radius)||!enemy(t)||!setup(t))continue;
              const score=this._wingSupport(e,t)*4+(t.air?2:0)-d2(e,t)/(s.radius*s.radius);
              if(score>best){best=score;hinted=t}
            }
          }
          center = s.watchfire?this.watchTarget(e,s,auto):s.zenith?this.zenithTarget(e,s,auto):s.swoop?this.swoopTarget(e,s,auto):s.breach?this.breachTarget(e,s,auto):s.wake?this.wakeTarget(e,s,auto):priority || hinted || (setup && closest(this.entities,e,t=>enemy(t)&&setup(t),s.radius)) ||
            (auto && s.kind!=='shot' ? this._autoCenter(e,s,enemy) : closest(this.entities,e,enemy,s.radius+(s.watchfire||s.cinders||s.draft||s.firewing||s.starfall||s.swordRain||s.blade?1e-9:0)));
          if (!center) return '范围内没有敌人';
          if(s.forget){
            if(auto&&!this.forgetReady(e,s,center))return wait;
            recipient=this.forgetPartner(e,s);
          }
          if(auto&&s.plume&&!this.plumeReady(e,center,s,this.entities))return wait;
          if(auto&&s.combo==='beacon'&&center.beaconTime>=4&&center.hp>affinity.amount(s.parts,affinity.unit(center),center))return wait;
          if(auto&&s.volley&&health(e)>.4&&!center.hero&&!center.building&&center.hp<=e.damage&&
              !this.entities.some(t=>t!==center&&enemy(t)&&near(center,t,s.spread)))return wait;
          if (auto && key==='advanced' && s.kind!=='shot' && !center.hero && !center.wild &&
              !s.zenith && !s.watchfire && !s.swoop && !s.breach && !s.wake && !(s.plume&&fighter(center)&&this.plumePartner(e,center,s)) &&
              !s.forget &&
              !(s.moon&&this._moonValue(e,center,s)>0) &&
              !(s.thorn&&this.thornValue(e,center,s)>0) &&
              !(s.volley&&this._wingSupport(e,center,s.volley)) &&
              !(s.tactic?.kind==='cross'&&this._flankReady(e,center)) &&
              !center.building && center.hp>affinity.amount(s.parts,affinity.unit(center),center) &&
              !this.entities.some(t=>t!==center && enemy(t) && near(center,t,s.spread))) return wait;
          // Wait at most one autocast interval to catch the first allied volley.
          if(auto&&key==='advanced'&&e.race===0&&e.type==='seeker'&&!priority&&health(e)>.4&&
              !near(e,center,5)&&center.hp>affinity.amount(s.parts,affinity.unit(center),center)&&
              !this.orderTargets(e,s.branch).troops.some(t=>t.attackCd>.2||t.hexTime>0)){
            e.volleyWait??=this.tick+5;
            if(this.tick<e.volleyWait)return wait;
          }
          if(e.volleyWait!=null&&key==='advanced')e.volleyWait=null;
          radius = s.kind === 'blast' ? s.spread : .7;
          this._effect('shot', e, center, .22, 1, { kind: s.kind });
          // Evaluate follow-ups once per victim, before any new slow or poison.
          const impact=t=>{
            const slowed=!t.building && t.slowTime>0;
            const ambush=s.combo==='venom' && slowed;
            const opening=!t.building && (slowed || t.guardTime>0);
            const guided=e.race===0 && e.air && t.beaconTime>0 && key==='skill';
            const dealt=strike(t,t.building ? .5 : ambush ? 1.4 : guided ? 1.35 : 1,s.combo==='cross'?1:0);
            if(!dealt || t.building)return;
            if(s.combo==='venom'){
              this._ignite(e,t,5);
              if(ambush)follow=e;
            }else if(s.combo==='cross' && opening && e.hp>0){
              if(s.starCut&&t.hp<prior)this._starCut(e,t,s.starCut);
              this._guard(e,{power:.35,duration:3});
              e.attackCd=0;
              follow=e;
            }else if(t.hp>0 && s.combo==='beacon'){
              t.beaconTime=Math.max(t.beaconTime,4);
              follow=t;
            }else if(t.hp>0 && s.combo==='sand'){
              t.slowTime=Math.max(t.slowTime,3);
              follow=t;
            }else if(guided)follow=e;
          };
          const prior=center.hp;
          impact(center);
          if(s.ember&&center.hp<prior)this._ember(e,center,s.ember);
          if(s.forget)connected=center.hp<prior;
          if(s.conduct&&center.hp<prior)this._traceBolt(e,center);
          if(s.zenith)zenithHit=center.hp<prior;
          if (s.kind === 'chain') {
            const arcs=s.cinders||s.watchfire?this._neighbors(center,enemy,s.spread+1e-9,2,t=>Number(fighter(t))):
              this._arcs(center,enemy,s.spread+(s.swoop?1e-9:0),s.conduct);
            for (const t of arcs) {
              const from=s.conduct&&!near(center,t,s.spread)?arcs[0]:center;
              this._effect('shot', e, t, .3, .7,
                { kind: s.kind, secondary: true, ...point(from), air: from.air });
              strike(t,t.building ? .25 : .5);
            }
          } else if (s.kind === 'blast') {
            for (const t of this._neighbors(center, enemy, radius+(s.zenith||s.draft||s.firewing||s.wake||s.breach||s.starfall||s.swordRain||s.blade?1e-9:0)))
              impact(t);
            if(s.draft&&groundHits>=2&&e.hp>0){
              e.draftUntil=(this.tick+s.draft.duration*HZ)/HZ;
              this._effect('combo',e,e,.6,1,{draft:groundHits,label:'借风 · 移动提速'});
            }
          }
          break;
        }
        case 'snare':
        case 'storm':
        case 'drain': {
          if(s.flood){
            const plan=auto?this.floodChoice(e,s):{t:this.floodPin(e,s)};
            if(auto&&!plan&&!this.entities.some(t=>t.wild&&inRange(t)))return wait;
            tide=plan?.t;
            if(tide)break;
          }
          if(recoil){
            center=recoil.f;
            radius=s.recoil.radius;
            for(const t of recoil.targets){
              t.slowTime=Math.max(t.slowTime,s.duration);
              strike(t);
            }
            break;
          }
          if(s.lava){
            if(auto&&!this.lavaChoice(e,s))return wait;
            cut=this.lavaPin(e,s);
            if(cut){center=cut;radius=.85;break}
          }
          if(ram){
            if(auto&&!this.ramChoice(e,s))return wait;
            drive=this.ramPin(e,s);
            if(drive){
              if(e.rootTime>0)return '定身中无法冲关';
              radius=.85;
              break;
            }
          }
          if(s.bolt&&(bolt=this.boltPlan(e,s))){
            if(auto&&bolt.target.slowTime>.5&&bolt.target.silenceTime>.5)return wait;
            center=bolt.target;
            radius=s.bolt.radius;
            break;
          }
          if(s.relay){
            const candidates=this.entities.filter(t=>!t.building&&near(e,t,s.relay.reach+s.relay.radius)&&enemy(t));
            relay=this._puppetRelay(e,s,candidates);
            if(relay){center=relay.anchor;radius=s.relay.radius}
          }
          if (auto) {
            const foes=relay?.targets||this.entities.filter(t=>!t.building && inRange(t));
            if(s.bulwark&&!this.bulwarkReady(e,s,this.entities))return wait;
            if(s.lure&&!this.foxReady(e,s,foes))return wait;
            if(s.feast&&!this.feastReady(e,s,foes))return wait;
            const plan=s.transfer&&this._transferPlan(e,s,foes);
            // With both abilities automated, give the frontline two seconds
            // from first contact. Repeated checks must not extend the wait.
            if(s.transfer&&e.autoQ&&foes.length&&plan!=='share'&&health(e)>.5&&
                !foes.some(t=>t.hp<=affinity.amount(s.parts,affinity.unit(t),t))){
              if(e.drainCheck===undefined||this.time-e.drainCheck>=.4)e.drainStart=this.time;
              e.drainCheck=this.time;
              if(this.time-e.drainStart<2)return wait;
            }
            if(plan==='wait')return wait;
            const souls=s.tactic?.kind==='echo'&&this.fallen.some(a=>a.team===e.team&&near(a,e,s.tactic.radius));
            if(s.thunder){
              if(!this.thunderReady(e,s))return wait;
            }else if(s.bar?!this.barReady(e,s,foes):!s.flood&&!s.recoil&&s.kind==='snare' && !souls && !foes.some(t=>t.slowTime<=.5 || (s.combo==='hunt' && health(t)<.5)))return wait;
            if(s.closeThreat&&!this.quillReady(e,s,foes))return wait;
            // A solitary target crossing half health opens the hunt, even
            // when the initial stomp is not enough to finish it.
            const hunt=s.stomp&&foes.length===1&&fighter(foes[0])&&health(foes[0])>=.5&&
              foes[0].hp-affinity.amount(s.parts,affinity.unit(foes[0]),foes[0])<foes[0].maxHp*.5;
            if(s.eye&&!this.eyeReady(e,s,foes))return wait;
            if(s.devour&&!this.devourReady(e,s,foes))return wait;
            if (!ram && !s.devour && !s.bulwark && !s.eye && !hunt && !s.lure && !s.closeThreat && !s.feast && foes.length===1 && !foes[0].hero && !foes[0].wild && foes[0].hp>affinity.amount(s.parts,affinity.unit(foes[0]),foes[0]) &&
                (s.kind==='storm' || s.kind==='drain' && health(e)>.75 && plan!=='share')) return wait;
          }
          if(s.thunder)epicenter=this.thunderTarget(e,s);
          const bell=s.transfer&&e.soulTime>0;
          let total=0,linked=0,hits=0,local=0,callPack=false;
          for(const t of relay?.targets||this.entities){
            if(t.building||!(relay?enemy(t):inRange(t)))continue;
            if (s.combo==='hunt' && health(t)<.5) follow=e;
            if (s.kind === 'snare') t.slowTime = Math.max(t.slowTime, s.duration);
            const mature=s.transfer&&((bell&&fighter(t))||t.threadTime>0&&!t.threadDelay&&t.slowTime>0);
            const prior=t.hp;
            const damage=strike(t);
            if(s.bolt&&t.hp<prior){hits++;local+=prior-Math.max(0,t.hp)}
            if(s.fang&&t===fang&&damage)this._effect('combo',e,t,.7,1,{...point(t),label:'循毒绞缠',side:e.team});
            if(s.pack&&damage&&fighter(t))callPack=true;
            total+=damage;
            if(mature)linked+=damage;
            if(damage&&s.relay){hits++;this._thread(t,s)}
          }
          if(!total&&s.bulwark){
            if(!this.bulwarkRescue(e,s.bulwark,auto))return '靠近敌兵，或站到射程内的普通地兵与敌射手之间';
          }else if(!total)return '范围内没有敌方部队';
          if(s.bolt)this.ledger?.tactic?.({kind:'bolt',name:s.bolt.name,mode:'local',
            source:e.id,team:e.team,started:this.time,until:this.time},local,hits);
          if(relay){
            this.ledger?.relay?.(e,center,hits);
            this._effect('tactic',e,center,.85,1,{...point(center),label:'借位牵魂',side:e.team});
          }
          if (s.combo==='hunt' && follow && e.hp>0)this._guard(e,{power:.25,duration:3});
          else if(callPack&&e.hp>0)this._rallyPack(e,s.pack);
          if(s.transfer)this._shareDrain(e,total,linked,s.transfer);
          else if (s.kind === 'drain') this._heal(e, Math.round(total * .6));
          break;
        }
        default: return '技能暂不可用';
      }
      if(follow && follow.hp>0)this._effect('combo',follow,follow,.88,1,{label:s.followUp||'引航齐射',side:e.team});
      this._effect(key, e, center, key==='advanced'?1.12:.65, radius, { ...point(center), kind: s.kind, auto,
        ...(bolt||drive||cut||tide?{charging:true}:null),...(relay?{relay:center.id}:null) });
      if(key==='advanced' && e.hp>0){
        e.lastUltimate=this.time;
        const called=this._heroCall(e,s.branch,center,feastRescue);
        if(drive)this._startRam(e,s,drive);
        else if(sidereal)this._sidereal(e,s,affected);
        else if(eclipse)this._eclipse(e,s,called);
        else if(edict)this._beginEdict(e,center,s,edictHit);
        else if(blade)this._bladeLaunch(e,center,s,bladeHit);
        else if(s.signature&&!bolt&&!cut&&!tide)this._signature(e,s.signature,center,passengers?[e,...passengers]:affected);
        if(wing)this._wingMark(e,s,center,wing.tag,wingHit);
        if(s.lamp)this._lampStart(e,s,guided,protectedCount);
        if(s.flood)this._startFlood(e,s,tide,affected);
        if(s.zenith)this._startZenith(e,center,s,zenithHit);
        if(watchHits)this._startWatch(e,s,watchHits);
        if(s.paper)this._openPaper(e,gate,repairs,s);
        if(s.rivet)this._startRivet(e,affected[0],repairs,s.rivet);
        if(s.recoil)this._recoilEvent(e,s,recoil,quakeHits,called);
        if(s.lotus)this._lotusStart(e,s);
        if(s.lava)this._lavaCast(e,s,cut,lavaHits);
        if(ram&&!drive)this._ramEvent(e,{kind:'ram',name:s.ram.name,mode:'local',team:e.team,source:e.id,
          started:this.time,until:this.time,extra:0,targets:ramHits},ramHits.reduce((n,t)=>n+t.amount,0));
        if(passengers)this._nightPassage(e,s.passage,passengers);
        if(s.volley)this._startFlight(e,s.volley,affected);
        if(s.forget)this._startForget(e,center,s,recipient?.hp>0?recipient:null,connected);
        if(s.plume)this._startPlume(e,center,s,plumeHit);
        if(s.convoy)this._startConvoy(e,s);
        if(s.skyway)this._startSkyway(e,center,s);
        if(s.thunder)this._thunder(e,epicenter,s.thunder);
        if(s.wake)this._wake(e,center,s);
        if(inkHit)this._pursuit(e,center,s.pursuit);
        if(wingHits)this._swoop(e,center,wingHits,s.swoop);
        if(s.breach)this._breach(e,center,s.breach);
        if(s.bulwark)this._bulwark(e,s.bulwark);
        if(s.finale)this._finale(e,s.finale);
        if(foxHits)this._foxLure(e,s,foxHits);
        if(s.bar)this._startBar(e,s);
        if(bolt)this._startBolt(e,bolt,s);
        if(moonHits?.length)this._startMoon(e,center,s.moon,moonHits);
        if(turn)this._startTurn(e,center,s.turn);
        if(ride)this._startRide(e,center,s.ride,ride.double);
        if(s.thorn)this._startThorn(e,center,s.thorn);
        if(s.feast)this._startFeast(e,feastHits,s.feast);
        if(patients)this._startSuture(e,patients,s.suture);
        if(s.tactic)this._startTactic(e,s.tactic,center);
      }
      // A Q kill occurs before the cast writes its cooldown. Only a fighter qualifies.
      const reap=s.reap&&!(e.lampDebt>this.time)&&center.hp<=0&&fighter(center)&&center.team===1-e.team;
      e[timer] = reap ? s.reap.delay : this.skillCooldown(e, key)+debt;
      if(key==='skill'&&e.race===2)this._relaySkill(e);
      if(key==='skill'&&e.race===3)this.ledger?.useReturn?.(e);
      if(key==='skill'&&e.race===0&&e.type==='vanguard')this.ledger?.rideCast?.(e);
      if(key==='skill'&&e.returnTime>0){
        e.cd=Math.max(0,e.cd-e.returnBonus);
        e.returnTime=e.returnBonus=0;
      }
      return '';
    }

    // Tactics never follow the caster. Keep only ids, coordinates and snapshots,
    // so visual effects, ledger and frame rate cannot affect a LAN match.
    _startTactic(e,s,center) {
      const {kind,name,radius,duration,limit}=s;
      const f={kind,name,source:e.id,team:e.team,...point(s.impact?center:e),radius,
        started:this.time,until:(this.tick+Math.round(duration*HZ))/HZ,limit,used:0};
      if(kind==='cover'||kind==='cross'||kind==='ferry')f.spent=[];
      if(kind==='cross')f.angles={};
      if(kind==='dream'||kind==='ferry'){
        f.inside={};
        for(const u of this.entities)if(u.team===e.team&&u.hp>0&&fighter(u)&&near(u,f,radius))f.inside[u.id]=u.hp;
      }
      if(kind==='echo'){
        f.shots=[];
        for(const v of this.fallen)if(v.team===f.team&&this.tick-v.tick<=3*HZ&&near(v,f,radius)){
          this._queueEcho(f,v);
          if(f.used===limit)break;
        }
      }
      this.tactics=this.tactics.filter(old=>old.source!==e.id);
      this.tactics.push(f);
      this.ledger?.tactic?.(f,0,0);
    }

    _tacticProc(f,target,label,amount=0) {
      const hero=this.get(f.source);
      this.ledger?.tactic?.(f,amount,1);
      if(hero)this._effect('tactic',hero,target,.85,1,{...point(target),label,side:f.team});
    }

    _field(team,kind,target) {
      return this.tactics.find(f=>f.team===team&&f.kind===kind&&f.used<f.limit&&
        this.time<f.until&&near(f,target,f.radius)&&this.get(f.source)?.hp>0);
    }

    _blocked(e,t) {
      const f=this._field(t.team,'cover',t);
      if(!f||near(e,f,f.radius)||f.spent.includes(t.id))return false;
      f.spent.push(t.id);
      f.used++;
      this._tacticProc(f,t,'格挡');
      return true;
    }

    // Store bearing *at the time of attack*, not the attackers' later
    // positions. Moving one archer back and forth cannot trigger a flank.
    _crossfire(e,t) {
      const f=this._field(e.team,'cross',t);
      if(!f||f.spent.includes(t.id))return;
      const dx=e.x-t.x,dy=e.y-t.y;
      if(dx*dx+dy*dy<1e-6)return;
      const shots=(f.angles[t.id]||[]).filter(a=>a.id!==e.id&&this.tick-a.tick<=2*HZ);
      if(shots.some(a=>a.dx*dx+a.dy*dy<=1e-9)){
        t.attackCd+=1.5;
        t.breakTime=Math.max(t.breakTime,4);
        f.spent.push(t.id);
        f.used++;
        delete f.angles[t.id];
        this._tacticProc(f,t,'夹击');
      }else{
        shots.push({id:e.id,tick:this.tick,dx,dy});
        f.angles[t.id]=shots;
      }
    }

    // Redirect the capped lethal hit. A hero protecting another hero must
    // not apply the same permanent reduction twice.
    _intercept(t,hit) {
      const f=this._field(t.team,'mirror',t);
      if(!f||f.source===t.id)return;
      const hero=this.get(f.source);
      const cost=t.hero?hit:Math.max(1,Math.round(affinity.heroDamage(hit,hero.hero)));
      if(hero.hp<=cost||!near(hero,f,f.radius))return;
      f.used++;
      this._guard(t,{power:.8,duration:2});
      this._tacticProc(f,t,'代劫',cost);
      return {hero,cost};
    }

    _queueEcho(f,v) {
      if(f.used>=f.limit)return;
      f.shots.push({...point(v),at:this.tick+Math.round(.8*HZ)});
      f.used++;
    }

    _tacticDeath(e,t) {
      if(t.race===3){
        this.fallen.push({...point(t),tick:this.tick,team:t.team});
        const f=this._field(t.team,'echo',t);
        if(f&&this.tick-Math.round(f.started*HZ)<=4*HZ)this._queueEcho(f,t);
      }
      if(e.team!==1-t.team)return;
      const f=this._field(e.team,'hunt',t);
      if(!f)return;
      const pack=this._neighbors(f,a=>a.team===f.team&&a.hp>0&&this._front(a)&&a.attackCd>0,
        f.radius,3,a=>a.attackCd);
      if(!pack.length)return;
      f.used++;
      for(const a of pack){
        a.attackCd=0;
        this._tacticProc(f,a,'连猎');
      }
    }

    _resolveTactics() {
      if(this.fallen.length&&this.tick-this.fallen[0].tick>3*HZ)
        this.fallen=this.fallen.filter(a=>this.tick-a.tick<=3*HZ);
      if(!this.tactics.length)return;
      for(const f of this.tactics){
        const hero=this.get(f.source);
        if(!hero||hero.hp<=0)continue;
        const foe=a=>a.team===1-f.team&&fighter(a)&&a.hp>0&&this.visible(f.team,a.x,a.y);
        if(f.kind==='echo'){
          // An echo is a timed hit, not a new unit with its own XP, supply or death.
          while(f.shots.length&&f.shots[0].at<=this.tick&&hero.hp>0){
            const shot=f.shots.shift();
            const a=closest(this.entities,shot,u=>foe(u)&&near(f,u,f.radius));
            if(!a)continue;
            this._effect('shot',hero,a,.32,.7,{...point(shot),kind:'drain',air:false});
            const amount=this._hit(hero,a,physical,42);
            if(amount>0)this._tacticProc(f,a,'借魂',amount);
          }
        }else if(this.time>=f.until){
          if(f.kind==='sand'){
            for(const a of this._neighbors(f,u=>!u.air&&foe(u),f.radius,f.limit)){
              a.rootTime=Math.max(a.rootTime,1.6);
              this._tacticProc(f,a,'定身');
            }
          }else if(f.kind==='dream'){
            const loss=u=>f.inside[u.id]-u.hp;
            for(const a of this._neighbors(f,u=>u.hp>0&&loss(u)>0,f.radius,f.limit,loss)){
              const amount=Math.min(80,loss(a));
              this._heal(a,amount,hero);
              this._tacticProc(f,a,'续梦 +'+amount,amount);
            }
          }
        }else if(f.kind==='ferry'){
          for(const a of this.entities){
            if(a.team!==f.team||!fighter(a)||a.hp<=0||f.spent.includes(a.id))continue;
            if(near(f,a,f.radius)){f.inside[a.id]=true;continue}
            if(!f.inside[a.id])continue;
            delete f.inside[a.id];
            if(health(a)>.5)continue;
            f.spent.push(a.id);
            const amount=Math.min(45,a.maxHp-a.hp);
            this._heal(a,amount,hero);
            freeMove(a);
            this._tacticProc(f,a,'引渡 +'+amount,amount);
            if(++f.used>=f.limit)break;
          }
        }
      }
      this.tactics=this.tactics.filter(f=>this.time<f.until&&this.get(f.source)?.hp>0&&
        (f.used<f.limit||f.shots?.length));
    }

    _canDream(t){
      return t.hp<t.maxHp&&fighter(t)&&t.type!=='seeker'&&!this._front(t)&&t.cd>0;
    }

    _signature(e,signature,center,affected) {
      const {scope,action,value}=signature;
      let recipients=affected;
      const alive=t=>!t.building && t.hp>0;
      const enemy=t=>alive(t) && t.team===1-e.team && this.visible(e.team,t.x,t.y);
      if(scope==='self')recipients=[e];
      if(scope==='nearby'){
        const priority=signature.cleanse?t=>t.silenceTime>0?2:
          Number(t[signature.cleanse]>0||t.hexTime>0||t.slowTime>0||t.rootTime>0):
          action==='heal'?t=>1-health(t):null;
        if(signature.sails||signature.bulwark){
          recipients=[e,...this._neighbors(e,t=>alive(t)&&t.team===e.team&&fighter(t)&&
            (!t.guardTime||t.guard<value/100||t.guard===value/100&&t.guardTime<=.5),4+(signature.bulwark?1e-9:0),2,t=>Number(!t.hero))];
        }else recipients=[e,...this._neighbors(e,t=>alive(t)&&e.team===t.team,4+(signature.lamp?1e-9:0),2,priority)];
      }
      if(scope==='pulse')recipients=this._neighbors(e,enemy,4,3);
      if(scope==='impact'){
        // The point can coincide with a surviving primary target. Include it.
        recipients=this._neighbors(point(center),enemy,3,3);
      }
      let shown=0;
      for(const t of recipients){
        if(t.hp<=0)continue;
        switch(action){
          case 'ward':this._guard(t,{power:value/100,duration:4});break;
          case 'heal':this._heal(t,value,e);break;
          case 'fury':this._fury(t,value/100,4);break;
          case 'venom':case 'burn':this._ignite(e,t,value);break;
          case 'ready':t.attackCd=0;break;
          case 'purify':
            freeMove(t);clearHex(t);t.silenceTime=0;
            if(signature.cleanse==='burnTime'){
              t.burnTime=t.burnPower=0;
              if(t.burns)t.burns.length=0;
            }else if(signature.cleanse)t[signature.cleanse]=0;
            break;
          case 'cleanse':freeMove(t);clearHex(t);t.cd=Math.max(0,t.cd-value);break;
          case 'focus':t.cd=Math.max(0,t.cd-value);break;
          default:t[action]=Math.max(t[action],value);
        }
        // Keep the seal on the actual recipient. Limit only the particles in a crowd.
        if(shown++<6)this._effect('signature',e,t,.8,1,{...point(t),action});
      }
    }

    _orderPriority(t,policy,rank){
      switch(policy){
        case 'front':case 'cover':
          return (t.slowTime>0||t.rootTime>0?4:0)+(t.guardTime<=.5?2:0)+Number(this._front(t)===(policy==='front'));
        case 'volley':return (t.hexTime>0?2:0)+Math.min(t.attackCd,rank?1.2:.7);
        case 'chase':return (t.surgeTime<=.5?2:0)+Number(this._front(t));
        case 'clean':return (t.silenceTime>0?6:0)+Math.min(t.cd,rank?5:3);
        case 'cycle':return (t.hexTime>0||t.slowTime>0||t.rootTime>0?4:0)+(rank?Math.min(3,t.cd):0);
        case 'heal':return 1-health(t);
        case 'finish':return Number(health(t)<(rank?.7:.5))+Math.min(.6,t.attackCd);
        default:return 0;
      }
    }

    orderTargets(e,branch,center){
      const skill=this._defs(e.team)[e.type].advanced,rank=this.players[e.team].tech[branch];
      const impact=skill.atImpact&&!!center,origin=impact?point(center):e;
      const {radius,cap}=DATA.orderRange(impact?skill:null,rank);
      const id=e.race*2+Number(branch==='shrine');
      const valid=t=>fighter(t)&&t.hp>0&&(id===3?t.team!==e.team&&this.visible(e.team,t.x,t.y):t.team===e.team);
      const troops=this._neighbors(origin,valid,radius+(skill.lamp||skill.flood||skill.sidereal||skill.eclipse||skill.blade||skill.edict||skill.ram||skill.lava||skill.lotus||skill.paper||skill.recoil||skill.rivet||skill.watchfire||skill.zenith||skill.wingcut?1e-9:0),id===3?cap:cap-1,t=>this._orderPriority(t,skill.priority,rank));
      // If no escort can answer the hunt, give miners a way out.
      if(!troops.length&&skill.recoil)troops.push(...this._neighbors(e,
        a=>a.team===e.team&&a.type==='worker'&&a.hp>0&&!a.hero,radius+1e-9,2,a=>1-health(a)));
      if(id!==3)troops.unshift(e);
      return {troops,rank,radius,id,origin};
    }

    _heroCall(e,branch,center,feastRescue=false) {
      const {troops,rank,radius,id,origin}=this.orderTargets(e,branch,center);
      const call=DATA.races[e.race].paths[branch].call;
      let changed=0;
      for(const t of troops){
        const before=this._orderState(t,id);
        switch(id){
          case 0:freeMove(t);this._guard(t,{power:rank ? .32:.22,duration:4});break;
          case 1:t.attackCd=Math.max(0,t.attackCd-(rank?1.2:.7));clearHex(t);break;
          case 2:
            t.surgeTime=Math.max(t.surgeTime,4);
            if(t===e||t.type!=='worker')this._fury(t,rank ? .4:.25,4);
            break;
          case 3:{
            const seconds=origin===e?3:2;
            t.slowTime=Math.max(t.slowTime,seconds);
            if(rank)t.weakTime=Math.max(t.weakTime,seconds);
            break;
          }
          case 4:
            t.silenceTime=0;
            if(t.cd>0)t.cd=Math.max(0,t.cd-(rank?5:3));
            else{
              t.returnBonus=Math.max(t.returnTime>0?t.returnBonus:0,rank?3:2);
              t.returnTime=4;
            }
            break;
          case 5:freeMove(t);clearHex(t);this._fury(t,.25,4);if(rank)t.cd=Math.max(0,t.cd-3);break;
          case 6:{
            const rescue=health(t)<.5||t===e&&feastRescue;
            if(rescue)freeMove(t);
            this._heal(t,(rank?18:12)*(rescue?2:1),e);
            break;
          }
          case 7:if(health(t)<(rank ? .7:.5))this._heal(t,20,e);t.attackCd=Math.max(0,t.attackCd-.6);break;
        }
        if(before!==this._orderState(t,id))changed++;
      }
      this._effect('combo',e,origin,1.15,radius,{...point(origin),label:call.name+'号令',side:e.team,command:true,
        recipients:troops.length,changed,atImpact:origin!==e});
      return troops;
    }

    _orderState(t,id){
      switch(id){
        case 0:return [t.rootTime,t.slowTime,t.guardTime,t.guard].join('/');
        case 1:return [t.attackCd,t.hexTime].join('/');
        case 2:return [t.surgeTime,t.furyTime,t.fury].join('/');
        case 3:return [t.slowTime,t.weakTime].join('/');
        case 4:return [t.silenceTime,t.cd,t.returnTime,t.returnBonus].join('/');
        case 5:return [t.rootTime,t.slowTime,t.hexTime,t.furyTime,t.fury,t.cd].join('/');
        case 6:return [t.hp,t.rootTime,t.slowTime].join('/');
        case 7:return [t.hp,t.attackCd].join('/');
      }
    }

    _neighbors(center, valid, radius, max = Infinity, priority=null) {
      const group = this.entities.filter(t => t !== center && near(center, t, radius) && valid(t));
      if (group.length <= max) return group;
      return group.sort((a, b) => (priority&&priority(b)-priority(a)) || d2(center, a) - d2(center, b) || a.id - b.id).slice(0, max);
    }

    _guard(e, s) {
      return this._buff(e,'guard',s.power,s.duration);
    }

    // Stronger, shorter bonuses can mask a previous bonus but never extend it.
    _buff(e,kind,power,duration){
      const timer=kind+'Time';
      if(e[timer]>0){
        if(power<e[kind]||(power===e[kind]&&duration<=e[timer]))return false;
        if(e[timer]>duration)(e.hiddenBuffs??=[]).push({kind,power:e[kind],left:e[timer]});
      }
      e[kind]=power;e[timer]=duration;
      return true;
    }

    _heal(e, amount, source) {
      if (e.hp > 0 && amount > 0 && e.hp < e.maxHp) {
        if (source && source !== e) this.ledger?.heal(source,e,Math.min(amount,e.maxHp-e.hp));
        e.hp = Math.min(e.hp + amount, e.maxHp);
        this._effect('heal', e);
      }
    }

    _xp(e, amount) {
      if (e.building || !e.nextXp || e.hp <= 0) return;
      e.xp += amount;
      const d = this._defs(e.team)[e.type];
      while (e.nextXp && e.xp >= e.nextXp) {
        e.xp -= e.nextXp;
        e.nextXp = XP[++e.level];
        if (!e.nextXp) e.xp = 0;
        const hp = DATA.unitHealth(d,e.level,e.hero);
        e.hp += hp - e.maxHp;
        e.maxHp = hp;
        e.damage = Math.round(d.damage * (1 + .15 * (e.level - 1)));
        this._effect('level', e, e, .7);
        this.ledger?.level(e);
        if(e.level===4)this._promotionNotice(e.team,e);
      }
    }

    _relic(team, center = null) {
      return this.entities.some(b => b.team === team && b.type === 'relic' && b.progress === 1 &&
        b.hp > 0 && (!center || near(center, b, 6)));
    }

    // Only a combat death triggers a pact. Remove the fallen unit before
    // resolving splash so two opposing pacts cannot kill each other twice.
    _lastAct(e) {
      const rank = this.players[e.team].tech.forge;
      const giant = e.type === 'titan'&&!e.bonesSpent;
      if (!rank && !giant) return;
      const radius = giant ? 3 : 2.4+(e.type==='titan'?1e-9:0);
      // Reserve both sets before resolving damage. A nested death may not
      // reassign one of the original four slots to a different unit.
      const bells = rank ? this._neighbors(e, a => a.hp > 0 && !a.building &&
        a.team !== e.team && (a.team >= 0 || a.wild), 2.4+(e.type==='titan'?1e-9:0), 4) : [];
      const heirs = rank === 2 ? this._neighbors(e, a => a.team === e.team &&
        a.hp > 0 && fighter(a), 4, 4) : [];
      this._effect('skill', e, e, .65, radius, {kind:'storm',shattered:true,auto:true});
      for (const a of this.entities) {
        if (a.hp <= 0 || a.building || (a.team < 0 && !a.wild)) continue;
        if (a.team === e.team) {
          if (rank && a.type==='warden' && near(e,a,4)) {
            if(a.hero)a.soulTime=3;
            if(a.cd>0){
              a.cd=Math.max(0,a.cd-5);
              if(!a.cd)this._effect('combo',a,a,.88,1,{label:'牵魂再起',side:a.team});
            }
          }
          if (heirs.includes(a)) this._fury(a, this._front(a) ? .38 : .18, 5);
        } else if (near(e, a, radius)) {
          const burst = (giant ? 81 : 0) + (bells.includes(a) ? 17 : 0);
          if (burst) this._hit(e, a, physical, burst);
        }
      }
    }

    _fury(t, power, duration) {
      return this._buff(t,'fury',power,duration);
    }

    // Hits from different allies count together. Each element has its own
    // window and protection period. Zero hits denotes a locked counter.
    _mark(e,t,el) {
      const {stack,marks}=affinity;
      const counters=t.elementMarks??={};
      const mark=counters[el]??={hits:0,time:0};
      if (!mark.hits && mark.time>0) return;
      mark.time=stack.window;
      if (++mark.hits<stack.threshold) return;
      mark.hits=0;
      mark.time=stack.lock;
      const effect=marks[el];
      if (effect.timer) t[effect.timer]=Math.max(t[effect.timer],effect.duration);
      else if (el==='火') this._ignite(e,t,4);
      this._effect('reaction',t,t,.7,.65,{reaction:el});
    }

    // Resolve mixed components before a single rounding, guard and death pass.
    _hit(e,t,parts,multiplier=1,penetration=0) {
      if (t.hp<=0) return 0;
      const def=affinity.unit(t);
      const raw=affinity.afterArmor(parts,def,t)*multiplier;
      if (raw<=0) return 0;
      if (parts.elemental && affinity.canStack(parts.element,def)) this._mark(e,t,parts.element);
      if (parts.mental && !def.immune && !t.mindLock) {
        t.mindTime=affinity.stack.window;
        if (++t.mindHits>=affinity.stack.threshold) {
          t.mindTime=t.mindHits=0;
          t.mindLock=affinity.stack.lock;
          t.attackCd+=.6;
          t.slowTime=Math.max(t.slowTime,2);
          this._effect('reaction',t,t,.7,.65,{reaction:'心'});
        }
      }
      return this._damage(e,t,raw,penetration);
    }

    _damage(e, t, raw, penetration = 0) {
      if (t.hp <= 0) return 0;
      if (this.war) raw = this.war.damage(e,t,raw);
      raw=affinity.heroDamage(raw,t.hero);
      let incoming = t.guardTime > 0 ? 1 - t.guard * (1 - penetration) : 1;
      const passive = t.wild ? null : this._defs(t.team)[t.type].attack;
      if (passive === 'shell') incoming *= .75;
      if (passive === 'wall' && this.entities.some(a => a !== t && a.team === t.team &&
        a.type === t.type && a.hp > 0 && near(a, t, 2.4))) incoming *= .8;
      const rank = t.wild ? 0 : this.players[t.team].tech.forge;
      if (rank && fighter(t)) {
        if (t.race === 0) {
          if (this._front(t)) incoming *= .85;
          if (rank === 2 && this.entities.some(a => a !== t && a.team === t.team && a.hp > 0 &&
            near(a, t, 2.8+1e-9) && this._front(a))) incoming *= .88;
        }
        if (t.race === 2 && this._front(t) && elapsed(this.time,t.lastHurt,4)) incoming *= .35;
      }
      let hit = Math.min(t.hp, Math.max(1, Math.round(raw * incoming)));
      if(hit===t.hp&&this.tactics.length&&fighter(t)){
        const save=this._intercept(t,hit);
        if(save){t=save.hero;hit=save.cost}
      }else if(t.lotus&&hit<t.hp&&t.guardTime>0&&t.guard===t.lotus.power&&penetration<1&&
              e.team===1-t.team&&e.type&&e.type!=='worker'&&t.lotus.extra<t.lotus.cap){
        // Strip only this guard factor. Armour, map, heart-sword and rounding
        // still apply. Cap hypothetical damage at life remaining before impact.
        const other=incoming/(1-t.guard*(1-penetration));
        const saved=Math.min(t.hp,Math.round(raw*other))-hit;
        if(saved>0){
          t.lotus.extra=Math.min(t.lotus.cap,t.lotus.extra+saved);
          this._lotusEvent(t,'fill');
        }
      }
      t.lastHurt = this.time;
      if(t.team>=0&&t.progress===1&&this.humanTeams.has(t.team)){
        t.attacker=e.hp>0&&hostile(t.team,e)&&this.visible(t.team,e.x,e.y)?e.id:0;
        if(t.attacker)this.reactUntil=this.tick+RESPONSE.recent*HZ;
      }
      if(t.packAt){
        t.packAt=0;
        this._notice(t.team,this._defs(t.team).station.name+'遇袭，已中止拔营',{},t);
      }
      if(t.order?.type==='hold' && fighter(t))t.order.hit=this.tick;
      if (t.wild && e.hp > 0) t.provokedBy = e.id;
      t.hp -= hit;
      this.ledger?.hit(e,t,hit);
      if(t.race===0&&t.type==='titan')this._brunt(e,t,hit);
      if(t.lotusAid)this._lotusAid(e,t,penetration);
      this._effect('hit', t, t, .24);
      if (t.hp <= 0) {
        if (t.wild) {
          const reward=Lands.grades[t.grade]||beasts[t.kind];
          this._effect('death',t,t,.9,t.kind===2?2:1.4);
          this._remove(t);
          if (e.team >= 0) {
            this._xp(e,reward.xp);
            for (const a of this.entities) {
              if (a !== e && a.team === e.team && fighter(a) && near(a,t,8)) this._xp(a,reward.assist);
            }
            if(t.grade!=null){
              this._notice(e.team,t.name+'已击败 · 击杀经验 +'+reward.xp+' · 附近战兵 +'+reward.assist,
                {cue:'wildSlain',side:e.team,x:t.x,y:t.y,kind:t.kind});
            }else this.war?.slain(t,e);
          }
          return hit;
        }
        const p = this.players[e.team];
        if (p) p.kills++;
        this.players[t.team].lost++;
        if (p?.race === 3) {
          p.res[2] += 8;
          if (fighter(e)) this._heal(e, 12);
          if(e.type==='avatar'&&fighter(t)&&e.team===1-t.team){
            const q=this._defs(e.team).avatar.skill;
            if(!(e.lampDebt>this.time))e.cd=Math.min(e.cd,q.reap.delay);
            if(e.watch)this._earnLamp(e,t);
          }
        }
        if (p?.race === 1 && p.tech.forge === 2 && fighter(e) && e.hp > 0 && !t.building) {
          for (const a of this.entities) {
            if (a.team === e.team && fighter(a) && near(e, a, 4)) this._heal(a, 23, e);
          }
        }
        if (t.race === 3 && !t.building && this._relic(t.team)) this.players[t.team].res[2] += 6;
        const elite = ['heavy','sage','vanguard','warden','seeker','titan','avatar'].includes(t.type) || t.air || t.building;
        this._xp(e, t.type === 'worker' ? 40 : elite ? 95 : 75);
        for (const helper of this.entities) {
          if (helper !== e && helper.team === e.team && !helper.building && helper.focus && near(helper, t, 6.5))
            this._xp(helper, 6);
        }
        if(t.race===3&&fighter(t)&&e.team===1-t.team)this._storeSoul(t);
        if(t.scraps)for(const mark of t.scraps)this._payScrap(t,e,mark);
        if(t.feast)this._dropFeast(t.feast,t);
        this._effect('death', t, t, .65, t.building ? 1.8 : .9);
        this._remove(t);
        if(fighter(t)&&(t.race===3||this.tactics.length))this._tacticDeath(e,t);
        if (t.race === 3 && fighter(t)) this._lastAct(t);
      } else if (t.type === 'base' && this.time >= (t.alarm || 0)) {
        this._notice(t.team, '主城遭到攻击！', {cue:'baseAttack'}, t);
        t.alarm = this.time + 10;
      }
      return hit;
    }

    _remove(t) {
      for(const f of this.guides)if(!f.done&&(f.source===t.id||f.primary===t.id))this._lampEvent(f,f.source===t.id?'lost':'fallen');
      for(const f of this.floods)if(!f.done&&f.source===t.id)this._floodEvent(f,'lost');
      if(t.rivet&&!t.rivet.done)this._rivetEvent(t.rivet,t.building?'broken':'lost');
      if(t.watch&&!t.watch.done)this._watchEvent(t.watch,'lost');
      if(t.lamp&&!t.lamp.done)this._watchEvent(t.lamp,'down');
      for(const f of this.zeniths)if(!f.done&&(f.primary===t.id||f.source===t.id))
        this._zenithEvent(f,f.source===t.id?'lost':'down');
      for(const f of this.wingcuts)if(!f.done&&(f.primary===t.id||f.source===t.id))
        this._wingEvent(f,f.source===t.id?'lost':'down');
      if(t.paperGate)this._paperEvent(t.paperGate,t.building?'broken':'lost');
      if(t.lotus)this._lotusEvent(t,'lost');
      if(t.ram)this._endRam(t,'lost');
      for(const f of this.eclipses)if(!f.done&&t.id===f.source)this._eclipseEvent(t,f,'lost');
      for(const f of this.lavaCuts)if(!f.done&&t.id===f.source){
        f.done=true;this._lavaEvent(t,f,'lost');
      }
      for(const f of this.sidereals)if(!f.done&&t.id===f.source)this._siderealEvent(t,f,'lost');
      if(this.finales.length)for(const f of this.finales)if(!f.done&&t.id===f.source)this._finaleEvent(f,t,'lost');
      if(this.bulwarks.length)this.bulwarks=this.bulwarks.filter(f=>this._bulwarkLive(f,t));
      if(this.breaches.length)this.breaches=this.breaches.filter(f=>this._breachLive(f,t));
      if(this.pursuits.length)this.pursuits=this.pursuits.filter(f=>f.source!==t.id&&f.target!==t.id||this._pursuitStep(f,t));
      for(const f of this.wakes)if(t.id===f.source||t.id===f.ally)this._endWake(f,t.id===f.source?'lost':'broken');
      for(const f of this.edicts)if(!f.done&&(f.primary===t.id||f.source===t.id))
        this._edictEvent(f,t.id===f.source?'lost':'down',this.get(f.source),this.get(f.primary));
      for(const f of this.blades)if(!f.done&&t.id===f.source)this._bladeEvent(t,f,'lost');
      if(this.skyways.length)this.skyways=this.skyways.filter(f=>f.source!==t.id||this._skyStep(f));
      if(this.thunders.length)this.thunders=this.thunders.filter(f=>f.source!==t.id||this._thunderStep(f));
      for(const f of this.convoys)if(f.source===t.id||t.convoy===f)this._convoyStep(f,t);
      for(const f of this.plumes)if(!f.done&&(f.source===t.id||f.ally===t.id))
        this._endPlume(f,f.source===t.id?'lost':'broken');
      for(const f of this.bars)if(!f.done&&(f.source===t.id||f.ally===t.id))
        this._barEvent(f,f.source===t.id?'lost':'broken');
      if(this.coils.length)for(const f of this.coils){
        if(!f.done&&(f.source===t.id||f.anchor===t.id||f.primary===t.id))
          this._finishCoil(f,t.id===f.primary?'kill':t.id===f.source?'interrupt':'lost');
      }
      if(this.forgets.length)for(const f of this.forgets){
        if(f.ally===t.id||f.source===t.id||f.primary===t.id)
          this._endForget(f,f.ally===t.id?'broken':f.source===t.id?'lost':'killed');
      }
      if(t.lure)this._endLure(t,'killed');
      if(t.hero&&t.race===1&&t.type==='mage'){
        for(const a of this.entities)if(a.lure?.source===t.id)this._endLure(a,'lost');
      }
      if(t.suture)this._endSuture(t,'lost');
      if(t.hero&&t.race===0&&t.type==='mage'){
        for(const a of this.entities)if(a.suture?.source===t.id)this._endSuture(a,'interrupt');
      }
      if(!this.byId.delete(t.id))return;
      if(t.team>=0)this.ledger?.removed(t);
      if(t.hero&&t.race===3&&t.type==='vanguard'){
        for(const a of this.entities)if(a.feast?.source===t.id)a.feast=null;
        this.feasts=this.feasts.filter(f=>f.source!==t.id);
      }
      if(t.hero&&t.race===1&&t.type==='ranged'){
        for(const a of this.entities)if(a.thorn?.source===t.id)a.thorn=null;
      }
      if(t.hero&&t.race===2&&t.type==='melee'){
        for(const a of this.entities)if(a.rainbow?.source===t.id)a.rainbow=null;
      }
      if(t.type==='station'){
        this.stations[t.team]=this.stations[t.team].filter(b=>b!==t);
        if(t.race===1&&!this.stations[t.team].length)
          for(const u of this.entities)if(u.team===t.team)u.inDrums=false;
      }
      if(t.hero&&this.tactics.length)this.tactics=this.tactics.filter(f=>f.source!==t.id);
      if(t.hero&&this.moons[t.team]?.source===t.id)this.moons[t.team]=null;
      t.hp = 0;
      this.dirty = true;
      if (t.type === 'node' || t.building) this._footprint(t.type, t.x, t.y, 0);
      if (t.team < 0) return;
      const p = this.players[t.team], defs = this._defs(t.team);
      if(t.hero){
        p.heroes--;
        p.heroCooldowns.push(this.tick+HERO_COOLDOWN*HZ);
        this._notice(t.team,defs[t.type].heroTitle+'阵亡，席位冷却 '+HERO_COOLDOWN+' 秒 · 本局不可再晋升该兵种',{cue:'heroDeath'},t);
      }
      p.pop -= defs[t.type].pop || 0;
      for (const q of t.queue) p.pop -= this._job(t, q).pop || 0;
      if (defs[t.type].supply && t.progress === 1)
        p.cap = Math.min(this.popLimit, this.entities.reduce((n, b) =>
          n + (b.team === t.team && b.hp > 0 && b.progress === 1 ? defs[b.type].supply || 0 : 0), 0));
      if (t.type === 'base' && this.winner === null) this.winner = 1 - t.team;
    }

    _cleanup() {
      if (!this.dirty) return;
      this.entities = this.entities.filter(e => e.hp > 0);
      this.dirty = false;
    }

    _line(a, b) {
      // Traverse exact tile boundaries. Sampling can miss short crossings at
      // corners and leave walkers stranded halfway along a smoothed path.
      let x = Math.round(a.x), y = Math.round(a.y);
      const endX = Math.round(b.x), endY = Math.round(b.y);
      const dx = b.x - a.x, dy = b.y - a.y;
      const sx = Math.sign(dx), sy = Math.sign(dy);
      let tx = sx ? (x + sx * .5 - a.x) / dx : Infinity;
      let ty = sy ? (y + sy * .5 - a.y) / dy : Infinity;
      while (x !== endX || y !== endY) {
        if (y === endY || (x !== endX && tx < ty - 1e-9)) {
          x += sx;
          tx += sx / dx;
        } else if (x === endX || ty < tx - 1e-9) {
          y += sy;
          ty += sy / dy;
        } else {
          if (!this.grid.free(x + sx, y) || !this.grid.free(x, y + sy)) return false;
          x += sx;
          y += sy;
          tx += sx / dx;
          ty += sy / dy;
        }
        if (!this.grid.free(x, y)) return false;
      }
      return true;
    }

    _face(e, dest) {
      const dir = dest.x - e.x - dest.y + e.y;
      if (Math.abs(dir) > .025) e.face = dir > 0 ? 1 : -1;
    }

    _walk(e, dest, range = .13) {
      if (e.rootTime>0||e.dragTick===this.tick) return true;
      if (near(e, dest, range)) return true;
      let next = dest;
      if (!e.air) {
        if (!e.route || e.epoch !== this.grid.epoch || !near(e.goal, dest, .6) || e.range !== range) {
          e.epoch = this.grid.epoch;
          e.goal = point(dest);
          e.range = range;
          e.direct = this._line(e, dest);
          e.route = e.direct ? [] : this.grid.path(e, dest, range);
        }
        const route = e.route;
        while (route.length && near(e, route[route.length - 1], .13) &&
          (route.length > 1 || !near(route[0], dest, range))) route.pop();
        while (route.length > 1 && this._line(e, route[route.length - 2])) route.pop();
        if (route.length) next = route[route.length - 1];
        else if (!e.direct && !this._line(e, dest)) return false;
        if (!this._line(e, next)) {
          // Separation may have moved a unit behind a corner.
          e.route = null;
          return true;
        }
      }
      this._face(e, next);
      const distance = Math.sqrt(d2(e, next));
      if (distance < .001) return false;
      const speed = this.moveSpeed(e,next);
      const ratio = Math.min(1, speed * DT / distance);
      if(this.bars.length&&ratio>0&&this._barStep(e,{x:e.x+(next.x-e.x)*ratio,y:e.y+(next.y-e.y)*ratio}))return true;
      if(e.convoy&&this._closingSpeed(e,next)>1)e.closingTick=this.tick;
      e.x += (next.x - e.x) * ratio;
      e.y += (next.y - e.y) * ratio;
      e.moving = true;
      if(e.paperGate&&!e.building)this._paperLive(e.paperGate);
      if(e.runUp||e.ride){
        const step=distance*ratio;
        if(e.runUp){
          const f=e.runUp;
          f.travel+=step;
          if(f.travel+1e-8>=f.distance&&d2(e,f)+1e-8>=f.distance**2)e.runUp=null;
        }
        if(e.ride){e.ride.travel+=step;this._meetRide(e)}
      }
      if(e.passage&&!e.passage.used&&this.inPassage(e)){
        e.passage.used=true;
        this.ledger?.tactic?.(e.passage,0,1);
      }
      return true;
    }

    // A visible strike records one position per guard, never a live enemy pointer.
    _catchScale(a,w){
      const d=this._defs(w.team).worker,q=d.skill,c=d.advanced.recoil;
      if(!w.scale||w.scale.mark||w.guard!==q.power||!w.guardTime||w.scale.end<=this.tick||
          a.team!==1-w.team||!fighter(a)||a.air||!this.visible(w.team,a.x,a.y))return;
      const f=w.scale.mark={...point(a),primary:a.id,ready:this.tick+Math.round(c.delay*HZ)};
      if(!w.scaleLearned){
        w.scaleLearned=true;
        if(w.level<4)this._xp(w,q.school);
      }
      this._effect('tactic',w,a,.7,1,{...point(w),scale:'mark',side:w.team,label:'卷鳞 · 留印',ids:[f.primary]});
    }

    scaleMark(w){
      const f=w.scale?.mark;
      return f&&w.hp>0&&this.tick<w.scale.end&&w.guardTime>0&&w.guard===this._defs(w.team).worker.skill.power?f:null;
    }

    // Keep the immediate pulse when a close target is explicitly ordered.
    recoilPlan(e,foes=this.entities){
      const s=this._defs(e.team).worker.advanced,c=s.recoil;
      const order=e.order.type==='attack'&&this.get(e.order.target);
      if(order&&order.hp>0&&!order.building&&hostile(e.team,order)&&near(e,order,s.radius+1e-9)&&
          this.visible(e.team,order.x,order.y))return null;
      let best=null;
      for(const w of this.entities){
        if(!w.scale||w.team!==e.team||!near(w,e,c.link+1e-9))continue;
        const f=this.scaleMark(w);
        if(!f||this.tick<f.ready||near(f,e,s.radius+1e-9)||!near(f,e,c.reach+1e-9)||!this.visible(e.team,f.x,f.y))continue;
        const targets=foes.filter(t=>t.team===1-e.team&&t.hp>0&&fighter(t)&&!t.air&&near(f,t,c.radius+1e-9)&&
          this.visible(e.team,t.x,t.y)&&!affinity.immune(s.parts,affinity.unit(t)));
        if(!targets.length)continue;
        if(!best||targets.length>best.targets.length||targets.length===best.targets.length&&
            (w.guardTime<best.w.guardTime||w.guardTime===best.w.guardTime&&w.id<best.w.id))best={w,f,targets};
      }
      return best;
    }

    scaleReady(e,foes=this.entities,promotion=false){
      if(e.order.type==='move')return false;
      const s=this._defs(e.team).worker.advanced;
      const nearHome=this.entities.some(u=>u.team===e.team&&u!==e&&u.hp>0&&near(u,e,6+1e-9)&&
        (u.type==='worker'||(u.type==='base'||u.type==='depot')&&u.progress===1));
      if(promotion&&!nearHome)return false;
      const link=this.recoilPlan(e,foes);
      if(link)return (link.w.guardTime<=1.25||link.targets.length>1&&health(link.w)>.4||
          health(link.w)>.55&&this.entities.some(a=>a.team===e.team&&a.hp>0&&fighter(a)&&near(a,e,7)))&&
        (link.targets.length>1||nearHome||this.entities.some(u=>u.team===e.team&&fighter(u)&&u.hp>0&&near(u,e,5)));
      return foes.some(t=>t.team===1-e.team&&fighter(t)&&t.hp>0&&near(e,t,s.radius+1e-9)&&
        this.visible(e.team,t.x,t.y)&&!affinity.immune(s.parts,affinity.unit(t))&&
        (t.slowTime<=.5||t.hp<=affinity.amount(s.parts,affinity.unit(t),t)));
    }

    _recoilEvent(e,s,plan,targets,called){
      const w=plan?.w,mode=w?'return':'local',extra=w?Math.round(w.guardTime*20)/20:0;
      const riders=called.filter(u=>u!==e&&u.type==='worker').map(u=>u.id);
      if(w){
        w.guardTime=w.guard=0;
        w.scale=null;
      }
      const amount=targets.reduce((n,t)=>n+t.amount,0);
      this.ledger?.tactic?.({kind:'recoil',name:s.recoil.name,mode,source:e.id,team:e.team,
        started:this.time,until:this.time,primary:plan?.f.primary,partner:w?.id,extra,targets,riders},amount,targets.length);
      this._effect('tactic',e,w||e,.8,1,{...point(w||e),scale:mode,side:e.team,
        label:(w?'返震 · 收鳞':'近震')+' '+targets.length+' 人'+(riders.length?' · 撤工 '+riders.length:''),amount,count:targets.length,ids:targets.map(t=>t.id),fort:extra,riders});
    }

    // A paper gate is tied to one completed depot. Deposits still use
    // the regular route and wallet, and only a successful seal takes a fee.
    paperPort(e,s=this._defs(e.team).worker.advanced){
      const valid=t=>t.team===e.team&&t.type==='depot'&&t.progress===1&&t.hp>0&&
        !(t.breachUntil>this.time)&&near(e,t,s.radius+1e-9);
      return closest(this.entities,e,valid,s.radius+1e-9);
    }

    paperTarget(b,foes=this.entities){
      const f=b.paperGate,c=this._defs(b.team).worker.advanced.paper;
      return closest(foes,b,t=>t.team===1-b.team&&fighter(t)&&t.hp>0&&!t.air&&!t.hero&&
        !(t.sealUntil>this.time)&&!f?.targets.some(a=>a.id===t.id)&&
        this.visible(b.team,t.x,t.y),c.range+1e-9);
    }

    paperIncoming(b,except){
      return this.entities.some(w=>w!==except&&w.team===b.team&&w.hp>0&&w.type==='worker'&&w.order.type==='gather'&&
        near(b,w,7)&&((w.carry>=2&&w.order.delivery===b.id)||
        (!w.carry&&near(b,this.get(w.order.target)||w,6)&&this.get(w.order.target)?.amount>1)));
    }

    paperReady(e,s,foes=this.entities,promotion=false){
      const b=this.paperPort(e,s);
      if(b){
        const threat=this.paperTarget(b,foes);
        if(threat&&this.paperIncoming(b))return true;
        if(promotion)return b.hp<b.maxHp*.65&&this.time-b.lastHurt<3&&
          this.entities.some(a=>a.team===e.team&&a.hp>0&&fighter(a)&&near(b,a,6));
      }
      return !promotion&&this.entities.some(t=>t.team===e.team&&t.building&&t.progress===1&&t.hp>0&&
        near(e,t,s.radius+1e-9)&&(health(t)<=.5||t.maxHp-t.hp>=s.power*.7));
    }

    _paperEvent(f,mode,hit){
      const e=this.get(f.source),b=this.get(f.fort);
      f.mode=mode;
      if(mode!=='open'&&mode!=='pay'){
        f.resolved=this.time;
        if(e?.paperGate===f)e.paperGate=null;
        if(b?.paperGate===f)b.paperGate=null;
      }
      this.ledger?.tactic?.(f,hit?.cost||0,hit?1:0);
      if(!e)return;
      const t=hit?this.get(hit.id):b||e;
      const label=hit?'买路 · 封普攻':{open:'纸门将开',repair:'借纸修复',end:'纸门已闭',
        away:'司祝离栈',lost:'司祝阵亡',broken:'寄魂栈失守',breach:'停修断门'}[mode];
      this._effect('tactic',e,t,.72,1,{...point(t),side:e.team,paper:mode,label,
        amount:hit?.cost||0,count:f.targets.length,port:f.fort});
    }

    _openPaper(e,gate,repairs,s){
      const c=s.paper,f={kind:'paper',name:c.name,team:e.team,source:e.id,fort:gate?.id,
        started:this.time,until:this.time+c.duration,ready:this.time+c.delay,extra:repairs,targets:[]};
      if(gate)e.paperGate=gate.paperGate=f;
      this._paperEvent(f,gate?'open':'repair');
    }

    _paperLive(f){
      const e=this.get(f.source),b=this.get(f.fort);
      const mode=!(e?.hp>0)?'lost':!(b?.hp>0)?'broken':b.breachUntil>this.time?'breach':
        this.time>=f.until?'end':!near(e,b,this._defs(e.team).worker.advanced.radius+1e-9)?'away':null;
      if(mode)this._paperEvent(f,mode);
      return !mode;
    }

    _paperPay(w,b){
      const f=b.paperGate;
      if(!f||!this._paperLive(f)||this.time<f.ready||w.carry<2)return;
      const t=this.paperTarget(b);
      if(!t)return;
      const c=this._defs(w.team).worker.advanced.paper,cost=Math.floor(w.carry/2);
      w.carry-=cost;
      t.sealUntil=this.time+c.seal;
      const hit={id:t.id,type:t.type,kind:w.kind,cost,worker:w.id,at:this.time};
      f.targets.push(hit);
      f.ready=this.time+c.interval;
      this._paperEvent(f,f.targets.length>=c.limit?'spent':'pay',hit);
    }

    paperPatchReady(e){
      if(!e.carry||e.order.type!=='gather')return false;
      const b=this.get(e.order.delivery);
      return b?.team===e.team&&b.type==='depot'&&b.progress===1&&b.hp>0&&
        !(b.breachUntil>this.time)&&b.maxHp-b.hp>=24&&this.time-b.lastHurt<=4&&near(e,b,4);
    }

    _paperLoad(e,b){
      if(b.paperGate)this._paperPay(e,b);
      const d=this._defs(e.team).worker;
      if(e.paperKeeper&&e.level<4)this._xp(e,d.keeper.xp);
      if(e.patchUntil>this.time&&b.hp<b.maxHp&&!(b.breachUntil>this.time)){
        e.patchUntil=0;
        const amount=Math.min(d.skill.patch,b.maxHp-b.hp);
        this._heal(b,amount,e);
        this._effect('combo',e,b,.65,1,{...point(b),side:e.team,paper:'patch',amount,label:'补栈 +'+Math.ceil(amount)});
      }
    }

    _harvest(e) {
      const p = this.players[e.team], order = e.order, local = this.outposts[e.team];
      if (e.carry > 0) {
        // Stick with one destination during a trip. Any new footprint,
        // completed depot, destroyed building or mined-out deposit invalidates
        // the choice. A stranded courier keeps its load until a path opens.
        if (local && order.deliveryEpoch !== this.grid.epoch) {
          order.delivery = this.dropoff(e)?.id;
          order.deliveryEpoch = this.grid.epoch;
        }
        const home = this.get(local ? order.delivery : p.base);
        if (!home) return;
        if (!near(e, home, 2.42)) {
          if (!this._walk(e, home, 2.42)) {
            if (local) { e.route = null; order.deliveryEpoch = -1; }
            else this._order(e);
          }
          return;
        }
        if(e.race===3&&home.type==='depot'&&home.hp>0&&home.progress===1)this._paperLoad(e,home);
        if(e.race===2&&e.level<4){
          const c=this._defs(e.team).worker.skill.dew;
          if((e.dewLoads||0)<c.loads){e.dewLoads=(e.dewLoads||0)+1;this._xp(e,c.per)}
        }
        p.res[e.kind] += e.carry;
        p.gathered[e.kind] += e.carry;
        if(e.byproduct){
          const {kind,amount}=e.byproduct;
          p.res[kind]+=amount;
          p.gathered[kind]+=amount;
          e.byproduct=null;
        }
        e.carry = 0;
        if (local) { delete order.delivery; delete order.deliveryEpoch; }
        if (p.race === 0) p.res[2]++;
      }
      let n = this.get(order.target);
      if (!n || (local && order.mineEpoch !== this.grid.epoch && !this.reachableNode(e,n))) {
        n = this._node(e, order.kind);
        if (!n) {
          // An unreachable seam may reopen when a cell is freed. Mark the
          // worker as idle so it remains available for other assignments.
          const blocked = local && this.entities.some(a => a.type === 'node' && a.kind === order.kind && a.amount > 0);
          return this._order(e, blocked ? {type:'idle', resumeMine:order.kind, mineEpoch:this.grid.epoch} : idle());
        }
        this._gather(e, n);
      }
      if (local) e.order.mineEpoch = this.grid.epoch;
      if (!near(e, n, 1.28)) {
        if (!this._walk(e, n, 1.28)) {
          const alt = this._node(e, n.kind, n.id);
          if (alt) this._gather(e, alt);
          else this._order(e);
        }
        return;
      }
      this._face(e, n);
      if (++e.work < DATA.harvestTicks) return;
      e.work = 0;
      e.kind = n.kind;
      // The cargo bonus travels with the worker. A lost carrier delivers
      // nothing and changing orders or depots never credits it twice.
      const full=n.kind===2?6:14, guarded=this.guarded(n);
      e.carry=Math.min(guarded?full/2:full,n.amount);
      if(n.rich&&!guarded){
        const bonus=Lands.veins[n.kind];
        e.byproduct={kind:bonus.kind,amount:Math.floor(bonus.amount*e.carry/full)};
      }
      n.amount -= e.carry;
      this._effect('harvest', n, e, .58, 1, {kind:n.kind,empty:n.amount<=0});
      if (n.amount <= 0) this._remove(n);
    }

    // Only completed posts participate. A single event may never pay twice
    // in overlapping areas. Pick the nearest eligible building, with stable ties.
    _stationAt(e, available=false, center=e) {
      return closest(this.stations[e.team],center,b=>b.progress===1 && b.hp>0 && !b.packAt &&
        (!available || !(b.readyAt>this.time)),this._defs(e.team).station.radius);
    }

    _stationPulse(b,u,label,delay) {
      b.readyAt=this.time+delay;
      b.activations++;
      b.signal=label;
      b.signalAt=this.time;
      this._effect('combo',u,u,.85,1,{label,side:b.team,station:b.id});
    }

    // Actual strikes only, never secondary shots or credited damage from
    // tower fire. Measure the angle at the victim using the two firing lines.
    _stationHit(e,t) {
      if(e.air||!fighter(e)||!fighter(t)||e.team===t.team||e.hp<=0)return;
      if(e.race===1&&e.huntUntil>this.time&&e.huntReady){
        e.huntReady=false;
        if(t.hp>0){
          t.slowTime=Math.max(t.slowTime,1.5);
          this._effect('combo',t,t,.75,1,{label:'截猎',side:e.team});
        }
        return;
      }
      if(e.race!==0||!this.stations[e.team].length)return;
      const front=this._front(e),dx=e.x-t.x,dy=e.y-t.y;
      // Keep each bearing for two seconds. A third archer directly behind
      // the first must not erase a genuine flank from the other side.
      const shots=(t.flagShots||[]).filter(a=>a.id!==e.id&&this.tick-a.tick<=2*HZ);
      for(const last of shots){
        const other=this.get(last.id);
        if(!other||other.team!==e.team||other.hp<=0)continue;
        const pair=this._front(other)!==front;
        if(!pair&&front)continue;
        const length=Math.hypot(dx,dy)*Math.hypot(last.dx,last.dy);
        const cross=length>1e-6&&dx*last.dx+dy*last.dy<=.5*length+1e-9;
        if(!pair&&!cross)continue;
        const b=this._stationAt(e,true,t)||this._stationAt(e,true)||this._stationAt(other,true);
        if(!b||last.tick<(b.flagStart||0))continue;
        const shield=front?e:other,ranged=front?other:e;
        if(pair)this._buff(shield,'guard',.25,3);
        if(cross)ranged.attackCd=Math.max(0,ranged.attackCd-.65);
        this._stationPulse(b,pair?shield:ranged,cross?'交射 · 抢攻':'合阵 · 护体',6);
        t.flagShots=null;
        return;
      }
      shots.push({id:e.id,tick:this.tick,dx,dy});
      t.flagShots=shots;
    }

    _relaySkill(e){
      if(!fighter(e)||e.hp<=0||!this.stations[e.team].length)return;
      const b=this._stationAt(e,true);
      if(!b)return;
      const range=this._defs(e.team).station.radius;
      const remote=this.stations[e.team].find(p=>p!==b&&!p.packAt&&p.progress===1&&p.hp>0);
      let target=null,away=false;
      for(const u of this.entities){
        if(u.team!==e.team||u.type===e.type||!fighter(u)||u.hero||u.hp<=0||u.cd<=0||
          u.relayLock>this.time)continue;
        const distant=!!remote&&near(u,remote,range)&&!near(u,b,range);
        if(!distant&&(away||!near(u,b,range)))continue;
        if(!target||distant&&!away||u.cd>target.cd){
          target=u;away=distant;
        }
      }
      if(!target)return;
      const saved=Math.min(target.cd,4);
      target.cd-=saved;
      target.relayLock=this.time+8;
      this._stationPulse(b,target,(away?'双星':'接力')+' · Q −'+Number(saved.toFixed(1))+'秒',8);
    }

    _storeSoul(t){
      if(t.hero||!this.stations[t.team].length)return;
      const b=this._stationAt(t);
      if(!b)return;
      b.souls=b.souls.filter(until=>until>this.time);
      if(b.souls.length>=2)return;
      b.souls.push(this.time+18);
      this._effect('combo',b,b,.8,1,{label:'收魂 '+b.souls.length+'/2',side:b.team});
    }

    _stationStep(team){
      const race=this.players[team].race;
      if(race===1){
        for(const u of this.entities){
          if(u.team!==team||u.air||!fighter(u)||u.hp<=0)continue;
          const b=this._stationAt(u);
          // The overlapping parts of two drum rings count as one field.
          const entered=b&&!u.inDrums;
          u.inDrums=!!b;
          if(!entered||u.huntAgain>this.time)continue;
          u.huntUntil=this.time+4;
          u.huntAgain=this.time+16;
          u.huntReady=true;
          this._stationPulse(b,u,'逐猎 · 疾行',0);
        }
      }else if(race===3)for(const b of this.stations[team]){
        if(b.hp<=0||b.progress!==1||!b.souls.length)continue;
        while(b.souls[0]<=this.time)b.souls.shift();
        if(b.packAt||!b.souls.length||b.readyAt>this.time)continue;
        let target;
        for(const u of this.entities){
          if(u.team!==team||!fighter(u)||u.hero||u.hp<=0||health(u)>=.7||
              u.soulLock>this.time||!near(b,u,4))continue;
          if(!target||u.level>target.level||u.level===target.level&&health(u)<health(target))target=u;
        }
        if(!target)continue;
        b.souls.shift();
        const start=target.hp;
        this._heal(target,36,b);
        target.attackCd=Math.max(0,target.attackCd-.6);
        target.soulLock=this.time+4;
        this._stationPulse(b,target,'归魂 +'+Math.round(target.hp-start),4);
      }
    }

    onCamp(b) {
      return (b.type==='station'||b.type==='depot')&&Lands.zoneAt(this.map,b)?.kind===3;
    }

    moveSpeed(e,next) {
      if(e.rootTime>0)return 0;
      const rush = e.race === 1 && fighter(e) && health(e) < .5 ? 1.2 : 1;
      const zone=e.air?null:Lands.zoneAt(this.map,e);
      const terrainSpeed=zone?.kind===0 ? 1.25 : zone?.kind===1 ? .75 : 1;
      const passage=e.passage&&this.inPassage(e)?e.passage.speed:1;
      const draft=e.draftUntil>this.time&&e.order.type==='move'?this._defs(e.team).avatar.skill.draft.speed:1;
      return this._defs(e.team)[e.type].speed * terrainSpeed * Math.max(rush,draft,e.huntUntil>this.time?1.35:1,e.surgeTime>0?1.25:1,passage,e.liftTime>0?e.liftSpeed:1,e.convoy?this._closingSpeed(e,next):1) * (e.slowTime > 0 ? .7 : 1);
    }

    buildRate(b) {
      return (b.race === 0 ? 1.25 : 1) * (this.onCamp(b)?1.5:1) / this._defs(b.team)[b.type].time;
    }

    atSite(worker, b) { return near(worker, b, b.radius + .97); }

    // Braced buildings never acquire targets on their own. Ground troops
    // signal a position with a primary hit. Only the marked tile is replayed.
    _startRivet(e,b,repaired,c){
      const f={kind:'rivet',name:c.name,team:e.team,source:e.id,fort:b.id,primary:b.type,
        started:this.time,ready:(this.tick+HZ*c.delay)/HZ,until:(this.tick+HZ*c.duration)/HZ,
        extra:repaired,targets:[],shots:[]};
      e.rivet=b.rivet=f;
      this.rivets.push(f);
      this._rivetEvent(f,b.progress<1?'site':b.breachUntil>this.time?'breach':'start');
    }

    _rivetEvent(f,mode,at=null,amount=0,count=0){
      const hero=this.get(f.source),b=this.get(f.fort);
      f.mode=mode;
      if(!['start','fire','hit','miss'].includes(mode)){
        f.done=true;f.resolved=this.time;
        if(hero?.rivet===f)hero.rivet=null;
        if(b?.rivet===f)b.rivet=null;
      }
      this.ledger?.tactic?.(f,amount,count);
      const dest=at||b||hero;
      if(hero&&dest){
        const label={site:'保护工地',start:'架弩 · 地兵接应',fire:'弩矢将至',hit:'弩击 · 定身',miss:'弩矢落空',
          spent:'弩矢用尽',lost:'大匠阵亡',broken:'据点失守',far:'大匠离开',breach:'停修断弩',end:'收弩'}[mode];
        this._effect('tactic',hero,dest,.65,at?at.radius:1,{...point(dest),rivet:mode,side:f.team,
          started:f.started,fort:f.fort,extra:f.extra,ids:f.targets.map(t=>t.id),amount,ward:count,label});
      }
    }

    _rivetLive(f){
      if(f.done)return false;
      const e=this.get(f.source),b=this.get(f.fort);
      const end=!(e?.hp>0)?'lost':!(b?.hp>0)?'broken':b.breachUntil>this.time?'breach':
        !near(e,b,this._defs(f.team).worker.advanced.rivet.reach+1e-9)?'far':
        f.shots.length?null:f.targets.length>=2?'spent':this.time>=f.until?'end':null;
      if(end)this._rivetEvent(f,end);
      return !end;
    }

    _rivetStrike(a,t){
      if(!fighter(a)||a.air||a.hero||a.hp<=0||!fighter(t)||t.air||t.team!==1-a.team||
          !this.visible(a.team,t.x,t.y))return;
      for(const f of this.rivets){
        if(f.team!==a.team||this.time<f.ready||this.time>=f.until||f.targets.length>=2||
           f.targets.some(x=>x.id===a.id)||!this._rivetLive(f))continue;
        const b=this.get(f.fort),c=this._defs(f.team).worker.advanced.rivet;
        if(!near(b,a,c.crew+1e-9)||!near(b,t,c.range+1e-9))continue;
        const shot={...point(t),started:this.time,until:(this.tick+HZ*c.flight)/HZ,radius:c.radius,slot:f.targets.length};
        f.targets.push({id:a.id,type:a.type,target:t.id});
        f.shots.push(shot);
        this._rivetEvent(f,'fire',shot);
      }
    }

    _rivetStep(f){
      if(!this._rivetLive(f))return false;
      const e=this.get(f.source),c=this._defs(f.team).worker.advanced.rivet;
      while(f.shots.length&&this.time>=f.shots[0].until){
        const shot=f.shots.shift(),foe=t=>t.team===1-f.team&&fighter(t)&&!t.air&&t.hp>0&&this.visible(f.team,t.x,t.y);
        let amount=0,hits=0;
        if(this.visible(f.team,shot.x,shot.y)){
          for(const t of this._neighbors(shot,foe,shot.radius+1e-9,3)){
            if(f.done||!foe(t))continue;
            const dealt=this._hit(e,t,physical,c.power);
            if(!dealt)continue;
            amount+=dealt;hits++;
            if(t.hp>0)t.rootTime=Math.max(t.rootTime,c.root);
          }
        }
        Object.assign(f.targets[shot.slot],{amount,hits});
        if(f.done){this.ledger?.tactic?.(f,amount,hits);return false}
        this._rivetEvent(f,hits?'hit':'miss',shot,amount,hits);
      }
      return this._rivetLive(f);
    }

    rivetTarget(e,s,buildings=this.entities,allowSite=false){
      const pin=e.order.type==='build'&&e.order.target;
      let best=null;
      for(const b of buildings){
        if(!b.building||b.team!==e.team||b.progress!==1||b.hp<=0||b.hp>=b.maxHp||
            !near(e,b,s.radius+1e-9))continue;
        if(b.id===pin)return b;
        if(!best||health(b)<health(best)||health(b)===health(best)&&b.id<best.id)best=b;
      }
      if(!best&&allowSite){
        for(const b of buildings){
          if(!b.building||b.team!==e.team||b.progress>=1||b.hp<=0||b.hp>=b.maxHp||
              !near(e,b,s.radius+1e-9))continue;
          if(b.id===pin)return b;
          if(!best||health(b)<health(best)||health(b)===health(best)&&b.id<best.id)best=b;
        }
      }
      return best;
    }

    rivetReady(e,s,foes=this.entities,promotion=false,buildings=this.entities){
      const b=this.rivetTarget(e,s,buildings);
      if(!b)return false;
      const danger=foes.some(t=>t.hp>0&&t.team===1-e.team&&fighter(t)&&
        near(b,t,s.rivet.range)&&this.visible(e.team,t.x,t.y));
      const loss=b.maxHp-b.hp;
      if(b.breachUntil>this.time&&(promotion||health(b)>.3))return false;
      return (danger||this.time-b.lastHurt<3)&&(loss>=80||health(b)<=.5)&&(!promotion||danger);
    }

    _construct(e) {
      const b = this.get(e.order.target);
      if (!b || (b.progress === 1 && b.hp >= b.maxHp)) {
        if (b?.type === 'depot' && e.order.newDepot) {
          // A builder brought to an expansion starts working its local mine.
          const nearby = closest(this.entities,b,n => this.reachableNode(e,n),9);
          if (nearby) return this._gather(e, nearby);
        }
        return this._order(e, e.order.resume || idle());
      }
      const reach = b.radius + .97;
      if (!this.atSite(e, b)) {
        if (!this._walk(e, b, reach)) this._order(e, e.order.resume || idle());
        return;
      }
      this._face(e, b);
      const d = this._defs(e.team)[b.type];
      if (b.progress < 1) {
        const old = b.progress;
        b.progress = Math.min(1, old + DT * this.buildRate(b));
        if (b.progress > 1 - 1e-8) b.progress = 1;
        b.hp = Math.min(b.maxHp, b.hp + (b.progress - old) * b.maxHp * .9);
        if (b.progress === 1) {
          b.completedAt = this.time;
          if(b.type==='station')b.flagStart=this.tick;
          if(e.race===0&&e.level<4)this._xp(e,this._defs(e.team).worker.skill.craft.build);
          if(e.race===1&&e.level<4)this._xp(e,this._defs(e.team).worker.skill.school);
          b.hp = Math.min(b.maxHp, Math.ceil(b.hp));
          const p = this.players[b.team];
          p.cap = Math.min(this.popLimit, p.cap + (d.supply || 0));
          if (b.type === 'depot') {
            if(e.race===3&&!e.paperKeeper){
              e.paperKeeper=true;
              this._effect('combo',e,b,.8,1,{...point(e),side:e.team,paper:'keeper',label:'掌栈 · 交货得经验'});
            }
            this.outposts[e.team] = true;
            this.grid.epoch++;
          }
          this._effect('build', b, b, 1, b.radius);
          this._notice(e.team, d.name + '建造完成', {cue:'build'}, b);
        }
      } else if (!(b.breachUntil>this.time) && ++e.work >= (e.race === 0 ? 8 : 10)) {
        e.work = 0;
        const before=b.hp;
        this._heal(b, 9);
        if(e.race===0&&e.level<4){
          const c=this._defs(e.team).worker.skill.craft;
          e.mended=(e.mended||0)+(b.hp-before);
          if(e.mended>=c.manual){e.mended-=c.manual;this._xp(e,c.xp)}
        }
      }
    }

    productionRate(e, q) {
      return q.type !== 'research' && q.type !== 'upgrade' && e.race === 0 && this._relic(e.team) ? 1.18 : 1;
    }

    _produce(e) {
      const q = e.queue[0], d = this._job(e, q);
      const bonus = this.productionRate(e, q);
      q.progress = Math.min(1, q.progress + DT * bonus / (q.time || d.time));
      if (q.progress < 1 - 1e-8) return;
      if(q.type==='upgrade'){
        e.queue.shift();
        this.players[e.team].tier=q.level;
        this._notice(e.team,d.name+'升级完成 · '+d.desc,{type:'upgrade',cue:'upgrade',level:q.level},e);
        this._promotionNotice(e.team);
        this._effect('build',e,e,1.2,e.radius);
        return;
      }
      if (q.type === 'research') {
        e.queue.shift();
        this.players[e.team].tech[q.branch] = q.level;
        this._notice(e.team, '研习完成 · ' + d.name, {type:'research', cue:'research', branch:q.branch, level:q.level}, e);
        this._effect('build', e, e, 1, e.radius);
        return;
      }
      const s = e.team ? -1 : 1, rally = e.rally;
      const pos = this._site({ x: e.x + 2 * s, y: e.y - s }, q.type, 5, s, !d.air);
      if (!pos) return;
      e.queue.shift();
      this.players[e.team].pop -= d.pop || 0;
      const unit = this._spawn(e.team, q.type, pos);
      this._notice(e.team, '', {cue:'train'}, unit);
      if (unit.type === 'worker') {
        const mine = rally ? closest(this.entities, rally, n => n.type === 'node' && n.amount > 0, 1.3) :
          this._node(unit, 0) || this._node(unit);
        if (mine) return this._gather(unit, mine);
      }
      if (rally) this._order(unit, { type: 'attackMove', ...point(rally) });
    }

    // The camp never chases passers-by. It can retaliate against ranged
    // attacks from outside its patrol radius, but only while being provoked.
    _guardCamp(e) {
      const d=Lands.grades[e.grade]||beasts[e.kind], angry=!elapsed(this.time,e.lastHurt,4);
      const valid=u=>u.team>=0 && u.hp>0;
      let t=this.get(e.focus);
      if (!t || !valid(t) || !near(e,t,e.range+t.radius)) {
        t=closest(this.entities,e,u=>valid(u)&&fighter(u)&&near(e,u,e.range+u.radius),e.range+.5);
        if (!t && angry) {
          const attacker=this.get(e.provokedBy);
          if (attacker && valid(attacker) && near(e,attacker,10.25+attacker.radius)) t=attacker;
        }
      }
      e.focus=t?.id || 0;
      if (!t) {
        if (this.tick%HZ===0 && this.time-Math.max(e.lastHurt,e.lastStrike)>=6)
          this._heal(e,Math.ceil(e.maxHp*.08));
        return;
      }
      this._face(e,t);
      if (e.attackCd>0) return;
      e.lastStrike=this.time;
      e.attackPeriod=e.attackCd=d.period/(e.hexTime>0?.75:1);
      this._effect('strike',e,t,.3,1,{attack:e.attack,empowered:e.kind===2});
      const damage=e.damage*(e.weakTime>0 ? .8 : 1);
      this._hit(e,t,affinity.unit(e).basic,damage);
      if (e.hp<=0 || e.silenceTime>0) return;
      if (e.kind===1) this._ignite(e,t,3);
      if (e.kind===2) {
        const hit=u=>valid(u) && fighter(u) && near(e,u,8.5);
        for (const other of this._neighbors(t,hit,3.2,2)) {
          if (e.hp<=0 || other.hp<=0) break;
          this._effect('strike',e,other,.3,1,{attack:e.attack,secondary:true,...point(t),air:t.air});
          this._hit(e,other,affinity.unit(e).basic,Math.round(damage*.42));
        }
      }
    }

    _canHit(e, t) {
      return !!(t && t.hp > 0 && e.damage && e.progress === 1 && hostile(e.team,t) &&
        (!t.air || !(e.smokeUntil>this.time)&&this._defs(e.team)[e.type].antiAir) &&
        !affinity.immune(affinity.unit(e).basic,affinity.unit(t)));
    }

    // Step round a friendly front rank instead of steering every melee
    // attacker through the same occupied point. A blocked flank falls back to A*.
    _closeIn(e,t,range){
      const dx=e.x-t.x,dy=e.y-t.y,r=Math.hypot(dx,dy);
      if(r>range+2.35 || t.air || e.air)return this._walk(e,t,range);
      let crowded=false,left=0,right=0;
      for(const u of this.entities){
        if(u===e || u.team!==e.team || u.air || u.building || u.hp<=0 || d2(e,u)>6.25)continue;
        const x=u.x-e.x,y=u.y-e.y;
        const side=(dy*x-dx*y)/r;
        const ahead=-(dx*x+dy*y)/r;
        if(ahead>.15 && ahead<1.45 && Math.abs(side)<e.radius+u.radius+.22)crowded=true;
        if(side>0)left++;else right++;
      }
      if(crowded){
        const side=left===right?(e.id%2?1:-1):left<right?1:-1;
        const p={x:e.x+(-dx*.55+dy*side)/r,y:e.y+(-dy*.55-dx*side)/r};
        if(this.grid.free(p.x,p.y)&&this._line(e,p))return this._walk(e,p);
      }
      return this._walk(e,t,range);
    }

    // One short backwards step after firing under attack-move. Never override
    // an explicit target, a move order, Hold or the player's next waypoint.
    _skirmish(e,t,d){
      if(e.order.type!=='attackMove' || this.attackRange(e,d)<4 || e.type==='worker' || !fighter(t) ||
         this._defs(t.team)[t.type].range>2 || e.attackCd<.25 ||
         this.tick-Math.round(e.lastStrike*HZ)>9 || e.slowTime>0)return;
      const dx=e.x-t.x,dy=e.y-t.y,r=Math.hypot(dx,dy);
      if(r<.01 || r>Math.min(3.6,d.range-.5))return;
      const p={x:e.x+dx/r,y:e.y+dy/r};
      if(p.x<0||p.y<0||p.x>this.map.w-1||p.y>this.map.h-1)return;
      if(!e.air&&!this._line(e,p))return;
      this._walk(e,p);
      this._face(e,t);
    }

    // Use unit centres in world coordinates, including the two end caps.
    _onMoonLine(a,b,t,width){
      const dx=b.x-a.x,dy=b.y-a.y,n=dx*dx+dy*dy;
      const k=n?clamp(((t.x-a.x)*dx+(t.y-a.y)*dy)/n,0,1):0;
      return (t.x-a.x-k*dx)**2+(t.y-a.y-k*dy)**2<=width*width+1e-9;
    }

    _moonBounce(e,t,d){
      const valid=a=>this._canHit(e,a)&&this.visible(e.team,a.x,a.y)&&
        (a.x-t.x)*(e.x-t.x)+(a.y-t.y)*(e.y-t.y)>=0&&this._onMoonLine(t,e,a,d.moonWidth);
      return this._neighbors(t,valid,d.volley[0],1)[0];
    }

    _moonLine(e,origin,spec){
      const victims=[];
      let relay=null;
      for(const a of this.entities){
        if(a.hp<=0||!fighter(a)||!this._onMoonLine(origin,e,a,spec.width))continue;
        if(a.team===e.team){
          if(packmate(e,a)&&(!relay||d2(origin,a)<d2(origin,relay)))relay=a;
        }else if(this.visible(e.team,a.x,a.y))victims.push(a);
      }
      victims.sort((a,b)=>d2(origin,a)-d2(origin,b)||a.id-b.id);
      return {relay,targets:victims.slice(0,spec.limit)};
    }

    _moonValue(e,t,s){
      if(!fighter(t)||!this.visible(e.team,t.x,t.y))return 0;
      const {relay,targets}=this._moonLine(e,t,s.moon);
      return targets.filter(a=>!near(a,t,s.spread)).length*(relay?7:3);
    }

    _startMoon(e,center,spec,hits){
      const f={...spec,...point(center),source:e.id,team:e.team,kind:'moon',hits,
        started:this.time,until:(this.tick+Math.round(spec.duration*HZ))/HZ};
      this.moons[e.team]=f;
      this.ledger?.tactic?.(f,0,0);
    }

    _resolveMoon(f){
      this.moons[f.team]=null;
      const e=this.get(f.source);
      if(!e||e.hp<=0)return;
      if(!near(e,f,f.reach)){
        this.ledger?.tactic?.({...f,cancelled:'range'},0,0);
        this._effect('tactic',e,e,.8,1,{label:'回月中断',side:e.team});
        return;
      }
      // Lock the lane before damage: a kill or a reaction cannot change who
      // was on it at the start of the return.
      const {relay,targets}=this._moonLine(e,f,f);
      let amount=0,extra=0;
      for(const t of targets){
        t.slowTime=Math.max(t.slowTime,f.slow);
        if(relay&&!f.hits.includes(t.id)){
          const dealt=this._hit(e,t,periodic.水,f.power);
          amount+=dealt;
          if(dealt)extra++;
        }
        this._effect('combo',e,t,.7,1,{...point(t),label:'月寒',side:e.team});
      }
      const info={relay:relay?.id||0,extra,resolved:true};
      this.ledger?.tactic?.({...f,...info},amount,targets.length);
      this._effect('tactic',e,e,.8,1,{label:f.name,count:targets.length,amount,side:e.team,link:info.relay,extra});
    }

    _rallyPack(e,spec){
      for(const a of this._neighbors(e,t=>packmate(e,t),spec.radius,spec.limit)){
        if(a.surgeTime>=spec.duration)continue;
        a.surgeTime=spec.duration;
        this._effect('tactic',e,a,.75,1,{...point(a),label:spec.name,side:e.team});
      }
    }

    _startTurn(e,t,spec){
      e.turn={...spec,kind:'turn',team:e.team,source:e.id,primary:t.id,started:this.time,until:this.time+spec.duration};
      this.ledger?.tactic?.(e.turn,0,0);
      this._effect('tactic',e,e,.8,1,{label:spec.name,side:e.team});
    }

    _turnAllies(e,t,primary,spec){
      if(t.id===primary||!fighter(t)||t.team===e.team||t.air||t.hp<=0)return [];
      return this._neighbors(t,a=>packmate(e,a),spec.radius,spec.limit);
    }

    // Only ask for a defensive switch within current reach. Never chase from
    // a hold order or override a player's explicit target.
    _turnThreat(e,primary,spec){
      const reach=this.attackRange(e,affinity.unit(e));
      return closest(this.entities,e,t=>near(e,t,reach+t.radius)&&this._canHit(e,t)&&
        this.visible(e.team,t.x,t.y)&&this._turnAllies(e,t,primary,spec)
          .some(a=>a.rootTime>0||a.slowTime>0||health(a)<.5),reach+1.5);
    }

    _resolveTurn(e,t){
      const f=e.turn;
      if(this.time>=f.until||e.hp<=0||!this.visible(e.team,t.x,t.y))return;
      const group=this._turnAllies(e,t,f.primary,f);
      if(!group.length)return;
      e.turn=null;
      t.rootTime=Math.max(t.rootTime,f.root);
      let freed=0;
      for(const a of group){
        if(a.rootTime>0||a.slowTime>0)freed++;
        freeMove(a);
        a.surgeTime=Math.max(a.surgeTime,f.surge);
      }
      this.ledger?.tactic?.(f,freed,1);
      this._effect('tactic',e,t,.9,1,{...point(t),label:'断后',freed,side:e.team});
    }

    _startFlight(e,spec,affected){
      const ids=affected.filter(t=>fighter(t)&&t.hp>0&&t.team!==e.team).map(t=>t.id);
      const f={source:e.id,team:e.team,kind:'volley',name:spec.name,targets:ids,spent:[],
        started:this.time,ready:(this.tick+Math.round(spec.delay*HZ))/HZ,
        until:(this.tick+Math.round(spec.duration*HZ))/HZ,limit:spec.limit,reach:spec.reach};
      this.flights[e.team]=ids.length?f:null;
      this.ledger?.tactic?.(f,0,0);
    }

    _leadVolley(e,d){
      const f=this.flights[e.team];
      if(!f||this.time<f.ready||this.time>=f.until||f.spent.includes(e.id)||
         !(this.get(f.source)?.hp>0)||e.skyUntil>this.time||e.hero||e.attackCd>0||!e.air||e.order.type==='move')return false;
      // A formation already trading shots keeps its local target. Giving an
      // explicit attack order is the player's way to switch that priority.
      const focus=this.get(e.focus);
      if(e.order.type!=='attack'&&this._canHit(e,focus)&&this.visible(e.team,focus.x,focus.y)&&
        near(e,focus,this.attackRange(e,d)+focus.radius))return false;
      for(const id of f.targets){
        if(e.order.type==='attack'&&e.order.target!==id)continue;
        const t=this.get(id);
        if(!this._canHit(e,t)||!this.visible(e.team,t.x,t.y)||!t.beaconTime)continue;
        const range=this.attackRange(e,d)+t.radius;
        // Never sacrifice a full-strength shot on the primary to fire at a bounce.
        if(near(e,t,range))return false;
        if(!near(e,t,range+f.reach))continue;
        f.spent.push(e.id);
        if(f.spent.length>=f.limit)this.flights[e.team]=null;
        this._face(e,t);
        const dealt=this._strike(e,t,d,true);
        this.ledger?.tactic?.(f,dealt,1);
        this._effect('tactic',e,t,.8,1,{volley:true,label:'领射',side:e.team,leader:f.source});
        return true;
      }
      return false;
    }

    // These reactions belong to the idle order. Replacing that order with a
    // player command also drops the destination, cooldown and return point.
    _idleResponses(){
      const hurt=[],free=[],assigned=new Map();
      for(const u of this.entities){
        if(u.team<0||u.hp<=0||!this.humanTeams.has(u.team))continue;
        const idle=u.autoAid&&u.order.type==='idle'&&!(u.order.pauseUntil>this.tick)&&
          !u.ram&&!u.guiding&&u.rootTime<=0&&u.dragTick!==this.tick;
        if(u.attacker&&this.time-u.lastHurt<=RESPONSE.recent){
          const enemy=this.get(u.attacker);
          if(enemy?.hp>0&&this.visible(u.team,enemy.x,enemy.y)){
            if(idle&&health(u)<=RESPONSE.low&&!['evade','recover'].includes(u.order.response?.mode))
              this._evade(u,enemy);
            if(!enemy.wild&&!enemy.building)hurt.push({u,enemy});
          }
        }
        const r=u.order.response;
        if(r?.mode==='assist')assigned.set(r.target,(assigned.get(r.target)||0)+1);
        if(idle&&!r&&health(u)>=RESPONSE.fit&&!u.focus&&!u.home&&!(u.order.assistAfter>this.tick))free.push(u);
      }
      if(!free.length||!hurt.length)return;
      // One splash or repeated hits must not call the entire line forward.
      hurt.sort((a,b)=>health(a.u)-health(b.u)||a.u.id-b.u.id);
      for(const {u,enemy} of hurt){
        let count=assigned.get(enemy.id)||0;
        if(count>=RESPONSE.maxHelpers)continue;
        const candidates=[];
        for(const e of free){
          if(e.team!==u.team||e===u||e.order.response||!near(e,u,RESPONSE.radius)||
             e.avoid===enemy.id&&this.tick<e.retry||!this._canHit(e,enemy))continue;
          const range=this.attackRange(e)+enemy.radius;
          const gap=Math.sqrt(d2(e,enemy))-range;
          if(gap<=0||gap>RESPONSE.distance)continue; // already in range uses ordinary targeting
          const dest=this._supportStep(e,enemy,range,e);
          if(!dest)continue;
          candidates.push({e,eta:gap/this.moveSpeed(e,dest)});
        }
        candidates.sort((a,b)=>a.eta-b.eta||a.e.id-b.e.id);
        for(const {e} of candidates){
          e.order.response={mode:'assist',origin:point(e),ally:u.id,target:enemy.id,until:this.tick+4*HZ};
          e.route=null;
          if(++count>=RESPONSE.maxHelpers)break;
        }
        assigned.set(enemy.id,count);
      }
    }

    _supportStep(e,t,range,origin){
      // Walk only far enough to fire. No long detours around a river, no
      // abandoning a capture circle or entering a new tower / guardian zone.
      const k=(range-.04)/Math.sqrt(d2(e,t));
      const p={x:t.x+(e.x-t.x)*k,y:t.y+(e.y-t.y)*k};
      if(!near(origin,p,RESPONSE.distance)||!e.air&&!this._line(e,p))return null;
      if(!e.air&&this.war?.sites.some(s=>near(origin,s,s.radius)&&!near(p,s,s.radius)))return null;
      // A ranged volunteer should not step into additional enemy fire to
      // shoot the current attacker. Melee helpers can engage the front rank.
      const ranged=range>2+t.radius;
      for(const a of this.entities){
        if(a===t||!hostile(e.team,a)||!a.damage||a.hp<=0||a.progress<1||
           !ranged&&!a.building&&!a.wild||!this.visible(e.team,a.x,a.y))continue;
        const zone=this.attackRange(a)+e.radius;
        if(!near(origin,a,zone)&&this._onMoonLine(e,p,a,zone)&&(a.wild||this._canHit(a,e)))return null;
      }
      return p;
    }

    // Estimate a short, local exchange from visible basic attacks. Account
    // for armour, immunity, guard and current health without reading enemy
    // research, future orders or unseen reinforcements.
    _evade(e,source){
      const danger=[],zones=[],friends=[];
      for(const u of this.entities){
        if(u.hp<=0||!u.damage||u.progress!==1)continue;
        if(u.team===e.team){
          if(u!==e&&u.type!=='worker'&&near(u,e,8)&&u.order.type!=='move'&&
             u.order.response?.mode!=='evade')friends.push(u);
          continue;
        }
        if(!hostile(e.team,u)||!this.visible(e.team,u.x,u.y)||!u.wild&&!this._canHit(u,e))continue;
        const range=this.attackRange(u)+e.radius;
        if(!near(e,u,range+RESPONSE.distance))continue;
        zones.push({u,range});
        if(near(e,u,range+(u.wild||u.building?0:1.25)))danger.push(u);
      }
      if(!danger.includes(source))return;
      const hit=(a,b)=>{
        const d=affinity.unit(a);
        // Even when estimating a guardian's attack, use our own vision.
        return this._judgeDamage(e,b,a.damage*(a.weakTime>0?.8:1)*affinity.scale(d,b)*
          (1+affinity.specialty(d,affinity.unit(b),b.hero)/100));
      };
      const power=(a,b)=>Math.sqrt(a.hp*hit(a,b)/a.attackPeriod);
      const canFight=this._canHit(e,source);
      if(canFight&&danger.length===1&&e.attackCd<=.2&&!(e.sealUntil>this.time)&&
         near(e,source,this.attackRange(e)+source.radius)&&hit(e,source)>=source.hp){
        e.focus=source.id;
        return;
      }
      const pressure=danger.reduce((sum,a)=>sum+power(a,e),0);
      let cover=canFight?power(e,source):0;
      for(const a of friends){
        const t=danger.find(b=>this._canHit(a,b)&&near(a,b,this.attackRange(a)+b.radius+
          (a.building||a.order.type==='hold'||a.rootTime>0?0:1)));
        if(t)cover+=power(a,t);
      }
      if(pressure<=cover*1.5)return;

      // Prefer opening a gap to the nearest threat. Friendly cover breaks
      // ties, but never justifies crossing a fresh firing arc or a wall.
      const clearance=p=>Math.min(...danger.map(a=>Math.sqrt(d2(a,p))-this.attackRange(a)));
      const start=clearance(e);
      const shelter=friends.filter(a=>health(a)>=RESPONSE.fit);
      for(const s of this.war?.sites||[])
        if(s.kind==='spring'&&s.owner===e.team&&s.claim<0&&!s.contested&&near(e,s,9))shelter.push(s);
      let goal,score=0;
      for(const length of [RESPONSE.distance,RESPONSE.distance/2]){
        for(let i=0;i<16;i++){
          const angle=i*Math.PI/8;
          const p={x:e.x+length*Math.cos(angle),y:e.y+length*Math.sin(angle)};
          if(p.x<0||p.y<0||p.x>this.map.w-1||p.y>this.map.h-1||!e.air&&!this._line(e,p))continue;
          const gain=clearance(p)-start;
          if(gain<.75||zones.some(({u,range})=>!near(e,u,range)&&this._onMoonLine(e,p,u,range)))continue;
          if(danger.some(a=>d2(p,a)<d2(e,a)))continue;
          let value=gain;
          for(const a of shelter){
            const dist=Math.sqrt(d2(p,a));
            if(dist<(a.radius||0)+e.radius&&!a.kind)continue;
            value=Math.max(value,gain+Math.max(0,1.5-dist*.25));
          }
          if(value>score){score=value;goal=p}
        }
      }
      if(!goal)return;
      e.order.response={mode:'evade',goal,until:this.tick+3*HZ};
      e.route=e.home=null;
      e.focus=0;
    }

    _responseStep(e){
      const o=e.order,r=o.response;
      if(r.mode==='assist'){
        const t=this.get(r.target),ally=this.get(r.ally);
        if(ally?.hp>0&&this.time-ally.lastHurt<=RESPONSE.recent&&this._canHit(e,t)&&this.visible(e.team,t.x,t.y)){
          const range=this.attackRange(e)+t.radius;
          if(near(e,t,range)){
            e.focus=t.id;
            return false;
          }
          const p=this.tick<r.until&&health(e)>RESPONSE.low&&this._supportStep(e,t,range,r.origin);
          if(p&&this._walk(e,p,.02))return true;
        }
        e.focus=0;
        e.route=null;
        r.mode='return';
        r.until=this.tick+3*HZ;
      }
      if(r.mode==='return'){
        if(this.tick<r.until&&!near(e,r.origin,.25)&&(e.air||this._line(e,r.origin))&&
           this._walk(e,r.origin,.25))return true;
        o.pauseUntil=this.tick+HZ;
      }else if(health(e)<=RESPONSE.recovered){
        if(r.mode==='evade'){
          if(this.tick<r.until&&!near(e,r.goal,.15)&&(e.air||this._line(e,r.goal))&&
             this._walk(e,r.goal))return true;
          r.mode='recover';
          r.until=this.tick+4*HZ;
        }
        if(this.tick<r.until)return false;
      }
      delete o.response;
      e.route=null;
      return false;
    }

    _combat(e, d) {
      if(e.order.response&&this._responseStep(e))return;
      if(e.air&&this.flights[e.team]&&this._leadVolley(e,d))return;
      const o = e.order;
      const hold = e.building || o.type === 'hold' || o.type==='idle'&&e.autoAid&&
        (o.pauseUntil>this.tick||health(e)<=RESPONSE.low||o.response?.mode==='recover');
      const reach = this.attackRange(e,d)+(d.attack==='comet'||d.attack==='b_titan'||d.attack==='swords'||d.attack==='verdict'||d.attack==='h_titan'?1e-9:0);
      let t;
      if (o.type === 'attack') {
        t = this.get(o.target);
        if (!this._canHit(e, t)) return this._order(e);
        if (!this.visible(e.team, t.x, t.y)) {
          if (hold || near(e, o, .3) || !this._walk(e, o)) this._order(e);
          return;
        }
        o.x = t.x;
        o.y = t.y;
        if (hold && !near(e, t, reach + t.radius)) return this._order(e);
      } else {
        t = this.get(e.focus);
        const leash = e.type === 'worker' ? 3 : Math.max(8,reach+1.5);
        if(e.turn&&e.attackCd<=0&&(!t||t.id===e.turn.primary||!this._canHit(e,t)))
          t=this._turnThreat(e,e.turn.primary,e.turn)||t;
        if (!this._canHit(e, t) || (hold && !near(e, t, reach + t.radius)) ||
            (e.home && !near(e.home, t, leash)) || !this.visible(e.team, t.x, t.y)) {
          e.focus = 0;
          t = null;
          const scan = hold ? reach + 1.5 : e.type === 'worker' ? 1.8 : Math.max(5, reach + 1.3);
          if ((this.tick + e.id) % 4 === 0) {
            t = closest(this.entities, e, target => this._canHit(e, target) &&
              (!hold || near(e, target, reach + target.radius)) &&
              (!e.home || near(e.home, target, leash)) &&
              (e.avoid !== target.id || this.tick >= e.retry) &&
              this.visible(e.team, target.x, target.y), scan);
          }
          if (!t) {
            if (o.type === 'attackMove') {
              if (near(e, o, .25) || !this._walk(e, o)) this._arrive(e);
            } else if (e.home && !hold) {
              if (near(e, e.home, .25) || !this._walk(e, e.home)) e.home = null;
            }
            return;
          }
        }
        // A target acquired while paused can still be in focus on release.
        if(o.type==='idle'&&!e.home&&!hold&&!o.response)e.home=point(e);
      }
      e.focus = t.id;
      const range = reach + t.radius;
      if (!near(e, t, range)) {
        if (!hold && !(d.range<=2 && fighter(e)?this._closeIn(e,t,range):this._walk(e,t,range))) {
          e.avoid = t.id;
          e.retry = this.tick + 30;
          e.focus = 0;
          if (o.type === 'attack') this._order(e);
        }
        return;
      }
      this._face(e, t);
      if (e.attackCd > 0||e.sealUntil>this.time) return this._skirmish(e,t,d);
      if(this.breaches.length&&this._delayShot(e,t))return;
      this._strike(e, e.toll?this._takeShot(e,t):t, d);
    }

    _triage(e, radius, count, amount, includeSelf) {
      const patients = this.entities.filter(a => a.team === e.team && !a.building && a.hp > 0 &&
        a.hp < a.maxHp && (includeSelf || a !== e) && near(a,e,radius));
      patients.sort((a,b) => health(a)-health(b) || a.id-b.id);
      for (const a of patients.slice(0, count)) this._heal(a, amount, e);
    }

    _ignite(e, t, power) {
      if (t.hp <= 0 || t.building) return;
      // One pulse clock. Each strength keeps its own expiry and kill credit.
      if (!t.burnTime) t.burnNext = this.tick + HZ;
      const burns = t.burns ??= [];
      const previous = burns.find(b => b.power === power);
      const element = power===5 ? affinity.unit(e).attackElement : '火';
      const hit = {power, element, source:e.id, team:e.team, until:this.tick + 3 * HZ};
      if (previous) Object.assign(previous,hit);
      else burns.push(hit);
      t.burnTime = 3;
      t.burnPower = Math.max(t.burnPower || 0, power);
    }

    attackInterval(e, d) {
      const aura = e.race === 1 && !e.building && this._relic(e.team, e) ? .2 :
        e.race === 0 && this.players[e.team].tech.shrine === 2 && e.air ? .25 : 0;
      return d.period / (1 + aura + (e.furyTime > 0 ? e.fury : 0) + (this.war?.haste(e) ?? 0)) /
        (e.hero ? 1.1 : 1) / (e.hexTime > 0 ? .75 : 1);
    }

    _strike(e, t, d, longShot=false) {
      if(e.sealUntil>this.time||t.air&&e.smokeUntil>this.time)return 0;
      const attack = d.attack;
      if (affinity.immune(d.basic,affinity.unit(t))) return;
      const damage = e.damage*(e.weakTime>0 ? .8 : 1);
      const charged = d.runUp?!e.runUp:elapsed(this.time,e.lastStrike,2.5);
      if(d.runUp)e.runUp={...point(e),distance:d.runUp,travel:0};
      const p = this.players[e.team], {forge,shrine} = p.tech;
      e.lastStrike = this.time;
      e.attackPeriod = e.attackCd = this.attackInterval(e,d);
      if(this.lureTargets[e.team]!=null&&this._lureStrike(e,t))return 0;
      if(e.rainbow&&this._parry(e,t))return;
      if(this.bulwarks.length)t=this._bulwarkTarget(e,t);
      let scale = 1 + affinity.specialty(d,affinity.unit(t),t.hero)/100;
      switch (attack) {
        case 'lance': if (charged) scale = 1.5; break;
        case 'pounce': if (charged) scale = 1.65; break;
        case 'swarm': if (health(t) < .5) scale = 1.3; break;
        case 'verdict': if (health(t) < .35) scale = 1.6; break;
        case 'b_warden': if (!t.building && t.hp < t.maxHp) scale = 1.35; break;
        case 'g_avatar': if (!t.building && health(t) < .5) scale = 1.6; break;
      }
      let secondary = 1;
      if (fighter(e)) {
        if (e.race === 0) {
          if (e.air && t.beaconTime>0 && !longShot) scale*=1.35;
          if (shrine && t.air) scale *= 1.28;
          if (!e.air && forge === 2 && t.building) scale *= 1.35;
          if (e.air && shrine === 2 && t.building) scale *= 1.45;
        } else if (e.race === 1) {
          if (forge && !t.building && health(t) < .5) scale *= 1.24;
          if (shrine && (t.slowTime > 0 || t.burnTime > 0)) scale *= 1.23;
        } else if (e.race === 2) {
          if (shrine === 2) secondary = 1.65;
        } else if (shrine === 2 && !t.building && health(t) < .4) scale *= 1.42;
      }
      this._effect('strike', e, t, .3, 1, { attack, empowered: scale > 1 });
      const penetration = attack === 'blade' ? .25 : attack === 's_warden' ? 1 : 0;
      const duel=this.tactics.length&&fighter(e)&&fighter(t)&&e.team!==t.team;
      const blocked=duel&&this._blocked(e,t)||!!t.lamp&&this._lampBlock(e,t);
      const seal=e.suture&&e.guardTime>0&&fighter(t)&&e.team!==t.team&&this.time<e.suture.until;
      const before=t.hp;
      const dealt = blocked?0:this._hit(e, t, d.basic, damage * scale, penetration);
      if(dealt&&t.hp<before&&(e.race===0||e.race===1))this._stationHit(e,t);
      if(t.scale&&dealt&&t.hp>0&&t.hp<before&&penetration<1)this._catchScale(e,t);
      if(this.breaches.length&&dealt&&t.hp<before)this._stopRepair(e,t);
      if(this.rivets.length&&dealt&&t.hp<before)this._rivetStrike(e,t);
      if(t.starCut&&dealt&&t.hp<before)this._learnCut(e,t);
      if(e.forget&&dealt&&t.hp<before)this._forgetStrike(e,t);
      if(e.brace&&dealt&&t.hp>0&&t.hp<before)this._braceHook(e,t);
      if(d.conduct&&dealt&&t.hp<before)this._traceBolt(e,t);
      if(seal&&dealt&&t.hp>0&&t.hp<before&&e.suture)this._sutureHit(e,t);
      if(dealt&&e.race===2&&forge===2&&this._front(e)){
        e.cd=Math.max(0,e.cd-2);
        e.advancedCd=Math.max(0,e.advancedCd-1);
      }
      if(dealt&&t.thorn)this._burstThorn(e,t);
      if(d.runUp&&charged&&dealt)this.ledger?.charge?.(e);
      if(e.turn&&dealt&&t.hp>0)this._resolveTurn(e,t);
      if(duel&&dealt&&t.hp>0)this._crossfire(e,t);
      const leech = (attack === 'lantern' || attack === 'procession' || attack === 'eyes' ? .22 : 0) +
        (e.race === 3 && shrine && fighter(e) ? .14 : 0);
      if (leech && !t.building) this._heal(e, Math.round(dealt * leech));
      if (attack === 'balm') this._triage(e,3.5,1,6,true);
      if (attack === 'g_seeker' && !t.building) this._triage(e,4,1,Math.round(dealt*.7),true);
      if (attack === 's_seeker') {
        this._heal(e,8);
        this._triage(e,4,2,8,false);
      }
      if(d.petals&&dealt)this._lotusGuard(e,d.petals);
      if (!blocked && !t.building && t.hp > 0) {
        if (attack === 'prism' || attack === 'chain' || attack === 'mist' || (attack === 'h_warden' && this._front(t)))
          t.slowTime = Math.max(t.slowTime, 2);
        if (attack === 'b_seeker') t.slowTime = Math.max(t.slowTime, 3);
        if (attack === 'b_titan' && dealt && t.hp<before && !(t.biteUntil>this.time)) {
          t.silenceTime=Math.max(t.silenceTime,2);
          t.biteUntil=(this.tick+3*HZ)/HZ;
        }
        if (attack === 'g_warden') t.hexTime = 3;
      }
      const poison = attack === 'venom' || attack === 'b_avatar' ? 5 :
        attack === 'foxfire' || attack === 'flame' ? 3 : 0;
      if (!blocked&&poison) this._ignite(e,t,poison);
      if (d.splash) {
        const [radius, power] = d.splash;
        for (const other of this._neighbors(t, a => !a.building && this._canHit(e, a) &&
          (attack==='h_avatar'||attack==='boulder'||attack==='h_titan'||attack==='comet'||attack==='siege'||attack==='tide'||attack==='quake'?this.visible(e.team,a.x,a.y):true), radius+(attack==='h_avatar'||attack==='tide'||attack==='siege'||attack==='comet'||attack==='h_titan'||attack==='boulder'?1e-9:0)))
          this._hit(e, other, d.basic, damage * power * secondary);
      }
      const extra = [];
      if (d.volley) {
        const [radius, power, limit] = d.volley;
        const arc = attack === 'moon' || attack === 'lightning' || attack === 's_avatar';
        const start = arc ? t : e;
        const back=d.moonWidth&&this._moonBounce(e,t,d);
        const sides=d.conduct?this._arcs(t,a=>this._canHit(e,a)&&this.visible(e.team,a.x,a.y),radius,true):
          back?[back]:this._neighbors(t,a=>this._canHit(e,a)&&
          (!(d.moonWidth||attack==='spine'||attack==='rain'||attack==='swords'||attack==='s_avatar'||attack==='b_avatar')||this.visible(e.team,a.x,a.y)),radius+(attack==='swords'||attack==='s_avatar'||attack==='b_avatar'?1e-9:0),limit);
        if(attack==='spine'&&!e.building)this.ledger?.scatter?.(e,sides.length);
        for (const other of sides) {
          this._effect('strike', e, other, .3, 1,
            { attack, secondary: true, ...point(d.conduct&&!near(t,other,radius)?sides[0]:start), air: !!start.air });
          this._hit(e, other, d.basic, damage * power * secondary);
          if (poison) {
            this._ignite(e,other,poison);
            extra.push(other);
          }
        }
      }
      if (poison && shrine === 2 && !t.building) {
        const needsSight=d.skill?.firewing||attack==='b_avatar';
        const spread = a => !a.building && this._canHit(e,a) && !extra.includes(a) &&
          (!needsSight||this.visible(e.team,a.x,a.y));
        for (const a of this._neighbors(t,spread,2.5+(needsSight?1e-9:0),2)) {
          this._effect('strike', e, a, .3, 1, { attack, secondary:true, ...point(t), air:!!t.air });
          this._ignite(e,a,poison);
        }
      }
      if(e.plume&&dealt&&t.hp<before)this._plumeStrike(e,t);
      if(this.edicts.length&&dealt&&t.hp>0&&t.hp<before)this._edictSign(e,t);
      if (p.race === 1 && ++p.attacks % 3 === 0) p.res[2]++;
      return dealt;
    }

    _status(e) {
      if(e.paperGate&&!e.building)this._paperLive(e.paperGate);
      if(e.starCut&&(this.time>=e.starCut.until||!(this.get(e.starCut.source)?.hp>0)))e.starCut=null;
      if(e.brace&&(!e.guardTime||this.tick>=e.brace.end))e.brace=null;
      if(e.scale&&(!e.guardTime||this.tick>=e.scale.end))e.scale=null;
      if(e.lure&&this.time>=e.lure.until)this._endLure(e,'expired');
      if(e.suture)this._checkSuture(e);
      if(e.scraps){
        e.scraps=e.scraps.filter(m=>this.time<m.until&&this.get(m.source));
        if(!e.scraps.length)e.scraps=null;
      }
      if(e.feast&&this.time>=e.feast.until)e.feast=null;
      if(e.thorn&&this.time>=e.thorn.until)e.thorn=null;
      if(e.rainbow&&this.time>=e.rainbow.until)e.rainbow=null;
      if(e.ride){
        if(this.time>=e.ride.until)e.ride=null;
        else this._meetRide(e);
      }
      if(e.passage&&(this.time>=e.passage.until||e.hero||!(this.get(e.passage.source)?.hp>0)))e.passage=null;
      if(e.lotus){
        if(this.time>=e.lotus.until)this._lotusEvent(e,'end');
        else if(!e.guardTime||e.guard!==e.lotus.power)this._lotusEvent(e,'break');
      }
      if(e.turn&&this.time>=e.turn.until)e.turn=null;
      if(e.toll&&(this.time>=e.toll.until||!(this.get(e.toll.source)?.hp>0)))e.toll=null;
      for (const timer of timers) {
        if (e[timer] <= 0) continue;
        e[timer] = e[timer] <= DT + 1e-8 ? 0 : e[timer] - DT;
      }
      if(e.soulTime>0)e.soulTime=e.soulTime<=DT+1e-8?0:e.soulTime-DT;
      if(e.threadTime>0){
        e.threadTime=!e.slowTime||e.threadTime<=DT+1e-8?0:e.threadTime-DT;
        e.threadDelay=!e.threadTime||e.threadDelay<=DT+1e-8?0:e.threadDelay-DT;
      }
      if(e.returnTime>0){
        e.returnTime=e.returnTime<=DT+1e-8?0:e.returnTime-DT;
        if(!e.returnTime)e.returnBonus=0;
      }
      if(e.hiddenBuffs){
        for(let i=e.hiddenBuffs.length-1;i>=0;i--){
          const b=e.hiddenBuffs[i],timer=b.kind+'Time';
          b.left-=DT;
          if(b.left>1e-8&&e[timer]>0)continue;
          if(b.left>1e-8){e[b.kind]=b.power;e[timer]=b.left}
          e.hiddenBuffs.splice(i,1);
        }
        if(!e.hiddenBuffs.length)e.hiddenBuffs=null;
      }
      if (!e.mindTime) e.mindHits=0;
      if (e.elementMarks) {
        let remaining=false;
        for (const el in e.elementMarks) {
          const mark=e.elementMarks[el];
          if (mark.time<=DT+1e-8) delete e.elementMarks[el];
          else { mark.time-=DT; remaining=true; }
        }
        if (!remaining) e.elementMarks=null;
      }
      if (e.burnTime > 0) {
        if (this.tick >= e.burnNext) {
          // A fallen attacker still earns the team a kill. Keep ids, not
          // cyclic entity references, so replays can be inspected as JSON.
          const burn = e.burns.find(b => b.power === e.burnPower);
          const source = this.get(burn.source) || { id:burn.source, team: burn.team, hp: 0 };
          // Periodic damage uses the original element, but cannot add stacks.
          this._damage(source, e, burn.power*affinity.afterArmor(periodic[burn.element],affinity.unit(e)));
          e.burnNext += HZ;
        }
        e.burnTime = e.burnPower = 0;
        for (let i = e.burns.length - 1; i >= 0; i--) {
          const b = e.burns[i];
          if (b.until <= this.tick) e.burns.splice(i,1);
          else {
            e.burnTime = Math.max(e.burnTime, (b.until - this.tick) / HZ);
            e.burnPower = Math.max(e.burnPower, b.power);
          }
        }
      }
      if (!e.building && e.race === 2 && this.tick % HZ === 0 && e.hp > 0 && e.hp < e.maxHp) {
        const passive = this.time - e.lastHurt >= 5 ? 2 : 0;
        this._heal(e, passive + (this._relic(e.team, e) ? 4 : 0));
      }
    }

    _separate() {
      // Physical contact and preferred fighting space are different. Soft
      // spacing yields in transit so columns can pass through a one-tile gap.
      const units=this.entities.filter(e=>e.team>=0 && !e.building && e.hp>0);
      for(const e of units){
        e.gap = e.type==='worker' ? .15 : this._defs(e.team)[e.type].range<=2 ? .24 : .44;
      }
      for(let i=0;i<units.length;i++){
        const a=units[i];
        for(let j=i+1;j<units.length;j++){
          const b=units[j];
          if(a.air!==b.air)continue;
          const dx=a.x-b.x,dy=a.y-b.y;
          if(Math.abs(dx)>2 || Math.abs(dy)>2)continue;
          const same=a.team===b.team;
          // Only the moving passengers ignore friendly bodies. The grid,
          // buildings, enemy blockers and fresh roots still apply.
          if(same&&(a.passage&&this.inPassage(a)||b.passage&&this.inPassage(b)))continue;
          const body=a.radius+b.radius;
          const workers=a.type==='worker'||b.type==='worker';
          const gap = !same ? .08 : workers ? .31 : (a.gap+b.gap)*(a.moving&&b.moving ? .78 : 1);
          const limit=body+gap;
          const r2=dx*dx+dy*dy;
          if(r2>=limit*limit)continue;
          const r=Math.sqrt(r2);
          // Perfectly coincident spawns spread in several deterministic directions.
          const angle=r?0:((a.id*13+b.id*7)%16)*Math.PI/8;
          const nx=r?dx/r:Math.cos(angle),ny=r?dy/r:Math.sin(angle);
          const moving=a.moving||b.moving;
          const pressure=r<body?Math.min(.19,(body-r)*.63+.035):
            Math.min(moving ? .055 : .09,(limit-r)*.26);
          const wa=a.ram||a.order.type==='hold'||a.rootTime>0?0:1/(a.radius*a.radius);
          const wb=b.ram||b.order.type==='hold'||b.rootTime>0?0:1/(b.radius*b.radius);
          if(!wa&&!wb)continue;
          const da=pressure*wa/(wa+wb),db=pressure-da;
          if(wa && this._canOffset(a,nx*da,ny*da)){a.x+=nx*da;a.y+=ny*da;}
          if(wb && this._canOffset(b,-nx*db,-ny*db)){b.x-=nx*db;b.y-=ny*db;}
        }
      }
    }

    _canOffset(e, dx, dy) {
      // At a crowded expansion ore couriers may share a narrow approach.
      // Don't let separation interrupt a haul or indefinitely block a bridge.
      if (this.outposts[e.team] && e.order.type === 'gather') {
        if (e.work > 0 || e.carry && e.moving) return false;
      }
      // Once a builder has reached the site, traffic cannot interrupt its work.
      if (e.order.type === 'build') {
        const site = this.get(e.order.target);
        if (site && near(e, site, site.radius + .97)) return false;
      }
      const x = e.x + dx, y = e.y + dy;
      return x >= 0 && y >= 0 && x <= this.map.w - 1 && y <= this.map.h - 1 && (e.air || this.grid.free(x, y));
    }

    step() {
      if (this.winner !== null) return;
      this.tick++;
      this.time = this.tick / HZ;
      for(let team=0;team<this.players.length;team++){
        const timers=this.players[team].heroCooldowns;
        if(timers.length && timers[0]<=this.tick){
          do {timers.shift()} while(timers.length && timers[0]<=this.tick);
          this._notice(team,'英雄席位已恢复 · 可用 '+this.openHeroSlots(team)+' 席，按 I 选择其他兵种',{cue:'heroSlot'});
          this._promotionNotice(team);
        }
      }
      this.effects = this.effects.filter(fx => (fx.age += DT) < fx.duration);
      if (this.tick % HZ === 0) {
        for (const p of this.players) if (p.race === 2) p.res[2]++;
      }
      if (this.tick % 4 === 0) this._vision();
      const count = this.entities.length;
      // Advance status clocks before any fresh attack. A newly applied
      // curse has the same duration on either side of the map.
      for (const e of this.entities) {
        if ((e.team >= 0 || e.wild) && e.hp > 0 && (e.progress === 1 || e.guardTime > 0)) this._status(e);
      }
      for(let team=0;team<2;team++)if(this.stations[team].length){
        for(const b of this.stations[team])if(b.packAt&&this.tick>=b.packAt){
          const d=this._defs(team).station;
          this._remove(b);
          this._funds(team,d.cost,.5);
          this._notice(team,d.name+'已拔营，返还一半造价',{},b);
        }
        if(this.tick%4===0)this._stationStep(team);
      }
      this._resolveTactics();
      if(this.feasts.length)this._resolveFeasts();
      if(this.pendingSeals.length)this._resolveSeals();
      if(this.coils.length)this._resolveCoils();
      if(this.bolts.length)this._resolveBolts();
      if(this.rivets.length)this.rivets=this.rivets.filter(f=>this._rivetStep(f));
      if(this.lavaCuts.length)this.lavaCuts=this.lavaCuts.filter(f=>this._lavaStep(f));
      if(this.forgets.length)this.forgets=this.forgets.filter(f=>this._forgetCheck(f));
      if(this.plumes.length)this.plumes=this.plumes.filter(f=>this._plumeLive(f));
      if(this.convoys.length)this.convoys=this.convoys.filter(f=>this._convoyStep(f));
      if(this.skyways.length)this.skyways=this.skyways.filter(f=>this._skyStep(f));
      if(this.watchfires.length)this.watchfires=this.watchfires.filter(f=>this._watchLive(f));
      if(this.guides.length)this.guides=this.guides.filter(f=>this._lampStep(f));
      if(this.floods.length)this.floods=this.floods.filter(f=>this._floodStep(f));
      if(this.zeniths.length)this.zeniths=this.zeniths.filter(f=>this._zenithStep(f));
      if(this.wingcuts.length)this.wingcuts=this.wingcuts.filter(f=>this._wingStep(f));
      if(this.blades.length)this.blades=this.blades.filter(f=>this._bladeStep(f));
      if(this.edicts.length)this.edicts=this.edicts.filter(f=>this._edictStep(f));
      if(this.thunders.length)this.thunders=this.thunders.filter(f=>this._thunderStep(f));
      for(const f of this.wakes)if(this.time>=f.until)this._endWake(f,'expire');
      if(this.pursuits.length)this.pursuits=this.pursuits.filter(f=>this._pursuitStep(f));
      if(this.bulwarks.length)this.bulwarks=this.bulwarks.filter(f=>this._bulwarkLive(f));
      if(this.finales.length)this.finales=this.finales.filter(f=>this._resolveFinale(f));
      if(this.eclipses.length)this.eclipses=this.eclipses.filter(f=>this._eclipseStep(f));
      if(this.sidereals.length)this.sidereals=this.sidereals.filter(f=>this._siderealStep(f));
      if(this.swoops.length)this.swoops=this.swoops.filter(f=>this._swoopStep(f));
      if(this.breaches.length)this.breaches=this.breaches.filter(f=>this._breachLive(f));
      if(this.bars.length)this.bars=this.bars.filter(f=>this._barLive(f));
      for(let team=0;team<2;team++){
        const moon=this.moons[team];
        if(moon&&this.time>=moon.until)this._resolveMoon(moon);
        const f=this.flights[team];
        if(f&&(this.time>=f.until||!(this.get(f.source)?.hp>0)||!f.targets.some(id=>this.get(id)?.hp>0)))this.flights[team]=null;
      }
      if(this.tick%4===0&&this.reactUntil>=this.tick)this._idleResponses();
      for (let i = 0; i < count && this.winner === null; i++) {
        const e = this.entities[i];
        if (e.wild && e.hp > 0) { this._guardCamp(e); continue; }
        if (e.team < 0 || e.hp <= 0 || e.progress < 1) continue;
        e.moving = false;
        const d = this._defs(e.team)[e.type];
        if(e.ram){this._ramStep(e);continue}
        if ((e.autoQ || e.autoE) && (this.tick + e.id)%5===0) {
          this._autoCast(e);
          if (this.winner!==null || e.hp<=0 || e.ram) continue;
        }
        if (e.queue.length) this._produce(e);
        const o = e.order;
        if (o.type === 'idle' && o.resumeMine !== undefined && o.mineEpoch !== this.grid.epoch) {
          o.mineEpoch = this.grid.epoch;
          const n = this._node(e, o.resumeMine);
          if (n) { this._gather(e,n); continue; }
        }
        if (o.type === 'gather') this._harvest(e);
        else if (o.type === 'build') this._construct(e);
        else if (o.type === 'move') {
          if (near(e, o, .2) || !this._walk(e, o)) this._arrive(e);
          else if(e.watch)this._passLamp(e);
        } else if (d.damage) this._combat(e, d);
      }
      this._separate();
      this.war?.step();
      this._cleanup();
      if (this.tick % (10*HZ) === 0) this.ledger?.sample();
    }
  }

  Sim.beasts = beasts;
  Sim.footprintRadius = size;
  globalThis.Sim = Sim;
})();
