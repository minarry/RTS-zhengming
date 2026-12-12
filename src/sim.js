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
  // Compare whole simulation steps: 4.1 - 1.6 is slightly below 2.5 in JS.
  const elapsed = (now, since, seconds) => Math.round((now - since) * HZ) >= seconds * HZ;
  const size = type => type === 'house' || type === 'tower' || type === 'node' ? 0 : 1;
  const point = ({x, y}) => ({x, y});
  const idle = () => ({ type: 'idle' });
  const passable = tile => tile === 0 || tile === 4 || tile === 5;
  const OWN = (obj, key) => typeof key === 'string' && Object.hasOwn(obj, key);
  const timers = ['attackCd', 'cd', 'advancedCd', 'guardTime', 'furyTime', 'slowTime', 'silenceTime', 'hexTime','mindTime','mindLock','breakTime','weakTime','beaconTime','surgeTime'];
  const combatState=()=>({mindHits:0,mindTime:0,mindLock:0,elementMarks:null,breakTime:0,weakTime:0,beaconTime:0,surgeTime:0});
  const physical=affinity.basic('物理');
  const periodic=Object.fromEntries(affinity.elements.map(el=>[el,affinity.basic(el)]));
  const fighter = e => e.team >= 0 && !e.building && e.type !== 'worker';
  const health = e => e.hp / e.maxHp;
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
    constructor({ map, races = [0, 1], fog = true, conquest = false, popLimit }) {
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
      return d.range + (e.hero && this.war ? this.war.range(e) : 0);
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

    _site(center, type, max = Infinity, sign = 1) {
      // Nearest feasible footprint, or a free tile beside the producing building.
      const { w, h } = this.map;
      const building = type !== 'worker' && DATA.races[0].defs[type]?.building;
      const limit = Math.min(Math.max(w, h), max);
      let best = null, score = Infinity;
      for (let r = 0; r <= limit && r <= Math.sqrt(score); r++) {
        for (let j = -r; j <= r; j++) {
          for (let i = -r; i <= r; i++) {
            if (Math.abs(i) !== r && Math.abs(j) !== r) continue;
            const x = Math.round(center.x) + i * sign, y = Math.round(center.y) + j * sign;
            const dist = i * i + j * j;
            if (dist >= score) continue;
            if (building ? !this._footprint(type, x, y) : !this.grid.free(x, y)) continue;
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
          autoQ:false, autoE:false, ...combatState(),
          attackCd: 0, attackPeriod: d.period || 1, moving: false, face: team ? -1 : 1, order: idle(),
          progress, queue: [], rally: null, focus: 0,
          guardTime: 0, guard: 0, furyTime: 0, fury: 0, carry: 0, work: 0,
          burnTime: 0, slowTime: 0, silenceTime: 0, hexTime: 0, lastHurt: -999, lastStrike: -999
        };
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

    _funds(team, cost, fraction = -1, use = 'other') {
      const p = this.players[team];
      for (let i = 0; i < 3; i++) p.res[i] += Math.floor(cost[i] * fraction);
      this.ledger?.funds(team,cost,fraction,use);
    }

    tierError(team,d) {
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

    _promote(u) {
      const error=this.promoteError(u);
      if(error)return error;
      const p=this.players[u.team],d=this._defs(u.team)[u.type];
      u.hero=true;
      p.promoted.push(u.type);
      p.heroes++;
      this._effect('hero',u,u,1.2,1.5);
      this._notice(u.team,d.name+'晋升「'+d.heroTitle+'」，领悟「'+d.advanced.name+'」'+(this.war?' · L 选天赋':''),{cue:'promote'},u);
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
      if (this.war?.blocked(x,y,size(type))) return false;
      if (!this._footprint(type, x, y) || !this.visible(team, x, y)) return false;
      const edge = size(type) + .6;
      return !this.entities.some(e => (e.team >= 0 || e.grade!=null) && e.hp>0 && !e.building && !e.air &&
        Math.abs(e.x - x) < edge && Math.abs(e.y - y) < edge);
    }

    _build(team, workers, type, x, y) {
      if (!workers.length) return '请选择工人';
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
      this._funds(team, d.cost, -1, 'build');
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
        this._remove(b);
        this.entities = this.entities.filter(e => e.hp > 0);
      } else {
        const index = jobId === undefined ? b.queue.length - 1 : b.queue.findIndex(q => q.id === jobId);
        if (index < 0) return '任务已完成或已取消';
        const d = this._job(b, b.queue.splice(index, 1)[0]);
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
          this._funds(team,DATA.upgrades[tier-1].cost,-1,'upgrade');
          b.queue.push({id:++this.jobSerial,type:'upgrade',level:tier+1,progress:0});
          return '';
        }
        case 'research':
          return this._research(team, buildings[0]);
        case 'cancel':
          return this._cancel(team, buildings, cmd.jobId);
        case 'rally':
          if (!buildings.length || !validPoint) return '请选择集结点';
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
          for (const e of selected) this._order(e, type === 'hold' ? { type } : idle());
          return '';
        case 'autocast': {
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
    _autoCast(e) {
      if (e.silenceTime>0 || e.hp<=0) return;
      if (e.autoE && e.hero && !e.advancedCd && !this._cast(e,'advanced',true)) return;
      if (e.autoQ && !e.cd) this._cast(e,'skill',true);
    }

    _autoCenter(e, s, enemy) {
      const chain=s.kind==='chain', reach=s.spread;
      const nearby=this.entities.filter(t=>near(e,t,s.radius+reach) && enemy(t));
      let best=null, value=-1;
      for (const t of nearby) {
        if (!near(e,t,s.radius)) continue;
        let count=0;
        for (const side of nearby) {
          if (side!==t && near(side,t,reach)) count++;
          if (chain && count===2) break;
        }
        // Prefer useful clusters; tie-break by distance, then stable spawn order.
        const ready=(s.combo==='venom' && t.slowTime>0) || (e.race===0 && e.air && t.beaconTime>0);
        const score=10*count+(ready?4:0)+(t.hero?3:0)-(t.building ? .5 : 0)-d2(e,t)/(s.radius*s.radius);
        if (score>value || !best) { best=t; value=score; }
      }
      return best;
    }

    _rescueReady(targets) {
      return targets.some(t=>health(t)<.4) || targets.filter(t=>t.maxHp-t.hp>=12).length>=2;
    }

    _autoBuff(e, kind, ally, enemy) {
      const threatened=this.entities.some(t=>enemy(t) && t.damage>0 && t.progress===1 &&
        !affinity.immune(affinity.unit(t).basic,affinity.unit(e)) &&
        near(e,t,this.attackRange(t)+1.5) &&
        (!e.air || t.wild || affinity.unit(t).antiAir));
      if (kind==='guard') return threatened && e.guardTime<=.5;
      const timer=kind==='fury'?'furyTime':'guardTime';
      return this.entities.some(t=>{
        if (!ally(t) || t[timer]>.5) return false;
        const target=this.get(t.focus);
        return (t===e && threatened) || (target && enemy(target) && near(t,target,this.attackRange(t)+target.radius+1)) ||
          (this.time-t.lastHurt<2 && threatened);
      });
    }

    _cast(e, key, auto=false) {
      if (e.hp <= 0) return '单位已阵亡';
      if (e.silenceTime > 0) return '处于禁法状态，暂时无法施法';
      const s = this._defs(e.team)[e.type][key];
      const timer = key === 'advanced' ? 'advancedCd' : 'cd';
      if (key === 'advanced' && !e.hero) return '晋升英雄后解锁';
      if (!s || e[timer] > 0) return '技能冷却中';
      const ally = t => t.team === e.team && !t.building && t.hp > 0 && near(e, t, s.radius);
      const enemy = t => hostile(e.team,t) && t.hp > 0 && this.visible(e.team, t.x, t.y) &&
        !affinity.immune(s.parts,affinity.unit(t)) &&
        (!auto || !t.wild || (e.order.type==='attack' && e.order.target===t.id) ||
          this.get(t.focus)?.team===e.team || this.get(t.provokedBy)?.team===e.team && this.time-t.lastHurt<4);
      const inRange = t => enemy(t) && near(e, t, s.radius);
      // Only a direct attack order expresses intent. Never use automatic aggro
      // or a last-known position to redirect a spell.
      const ordered = e.order.type === 'attack' && this.get(e.order.target);
      const priority = ordered && inRange(ordered) ? ordered : null;
      const wait = '等待自动施法时机';
      if (auto) {
        const defensive = ['heal','mend','guard','aegis'].includes(s.kind);
        if (!defensive && ['move','gather','build'].includes(e.order.type)) return wait;
        if (['guard','aegis','fury'].includes(s.kind) && !this._autoBuff(e,s.kind,ally,enemy)) return wait;
      }
      let center = e, radius = s.radius || 1, follow=null;
      // Preserve the exact hit list, including secondary arcs and immunity checks.
      const affected=s.signature?[]:null;
      const strike=(target,multiplier=1,pierce=0)=>{
        const damage=this._hit(e,target,s.parts,multiplier,pierce);
        if(damage && affected && target.hp>0 && !target.building)affected.push(target);
        return damage;
      };
      switch (s.kind) {
        case 'guard':
          if (!this._guard(e, s)) return '已有更强或同等护体';
          break;
        case 'aegis':
        case 'fury': {
          let changed = false;
          for (const t of this.entities) {
            if (!ally(t)) continue;
            const applied = s.kind === 'aegis' ? this._guard(t, s) : this._fury(t, s.power, s.duration);
            if (applied && s.combo==='dream' && t.hp<t.maxHp && fighter(t) && t.type!=='seeker' &&
                !this._front(t) && t.cd>0) {
              t.cd=Math.max(0,t.cd-3);
              follow=e;
            }
            if (applied) changed = true;
          }
          if (!changed) return '范围内友军已有更强或同等增益';
          break;
        }
        case 'mend': {
          const targets = this.entities.filter(t => t.team === e.team && t.building &&
            t.hp > 0 && t.hp < t.maxHp && near(e, t, s.radius));
          if (!targets.length) return '附近没有受损的友方建筑';
          if (auto && !targets.some(t=>t.progress===1 && (health(t)<=.5 || t.maxHp-t.hp>=s.power*.7))) return wait;
          for (const t of targets) this._heal(t, s.power);
          if(affected)affected.push(...targets);
          break;
        }
        case 'heal': {
          const targets = this.entities.filter(t => ally(t) && t.hp < t.maxHp);
          if (!targets.length) return '附近没有受伤的友军';
          if (auto && s.combo==='ferry' && !this._rescueReady(targets))return wait;
          if (auto && !targets.some(t=>health(t)<=.45) &&
              targets.reduce((n,t)=>n+Math.min(s.power,t.maxHp-t.hp),0)<s.power*.8) return wait;
          for (const t of targets) {
            const rescue=s.combo==='ferry' && health(t)<.4;
            this._heal(t,s.power+(rescue?18:0),e);
            if(rescue)follow=e;
            if(s.combo==='riposte' && fighter(t) && t.guardTime>0 && t.attackCd>0){
              t.attackCd=Math.max(0,t.attackCd-.6);
              follow=e;
            }
          }
          break;
        }
        case 'execute':
        case 'shatter': {
          if (s.kind === 'execute') {
            for (const t of this.entities) if (!t.building && inRange(t) &&
              (center === e || health(t) < health(center))) center = t;
            if (center === e) return '范围内没有敌方部队';
            if (auto && health(center)>=.4 && center.hp>affinity.amount(s.parts,affinity.unit(center),center)) return wait;
          } else {
            center = priority?.building ? priority :
              closest(this.entities, e, t => enemy(t) && t.building, s.radius) ||
              priority || closest(this.entities, e, enemy, s.radius);
            if (!center) return '范围内没有敌人';
            if (auto && !center.building && center.hp>affinity.amount(s.parts,affinity.unit(center),center)*.5) return wait;
          }
          radius = .9;
          const multiplier = s.kind === 'execute' ? (health(center) < .4 ? 2 : 1) :
            (center.building ? 1 : .5);
          this._effect('shot', e, center, .22, 1, { kind: s.kind });
          strike(center,multiplier);
          break;
        }
        case 'shot':
        case 'chain':
        case 'blast': {
          const setup=s.combo==='cross' ? t=>!t.building && (t.slowTime>0 || t.guardTime>0) :
            s.combo==='beacon' ? t=>!t.building && !t.beaconTime : null;
          center = priority || (setup && closest(this.entities,e,t=>enemy(t)&&setup(t),s.radius)) ||
            (auto && s.kind!=='shot' ? this._autoCenter(e,s,enemy) : closest(this.entities,e,enemy,s.radius));
          if (!center) return '范围内没有敌人';
          if (auto && key==='advanced' && s.kind!=='shot' && !center.hero && !center.wild &&
              !center.building && center.hp>affinity.amount(s.parts,affinity.unit(center),center) &&
              !this.entities.some(t=>t!==center && enemy(t) && near(center,t,s.spread))) return wait;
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
              this._guard(e,{power:.35,duration:3});
              e.attackCd=0;
              follow=e;
            }else if(t.hp>0 && s.combo==='beacon'){
              t.beaconTime=4;
              follow=t;
            }else if(t.hp>0 && s.combo==='sand'){
              t.slowTime=Math.max(t.slowTime,3);
              follow=t;
            }else if(guided)follow=e;
          };
          impact(center);
          if (s.kind === 'chain') {
            for (const t of this._neighbors(center, enemy, s.spread, 2)) {
              this._effect('shot', e, t, .3, .7,
                { kind: s.kind, secondary: true, ...point(center), air: center.air });
              strike(t,t.building ? .25 : .5);
            }
          } else if (s.kind === 'blast') {
            for (const t of this._neighbors(center, enemy, radius))
              impact(t);
          }
          break;
        }
        case 'snare':
        case 'storm':
        case 'drain': {
          if (auto) {
            const foes=this.entities.filter(t=>!t.building && inRange(t));
            if (s.kind==='snare' && !foes.some(t=>t.slowTime<=.5 || (s.combo==='hunt' && health(t)<.5))) return wait;
            if (foes.length===1 && !foes[0].hero && !foes[0].wild && foes[0].hp>affinity.amount(s.parts,affinity.unit(foes[0]),foes[0]) &&
                (s.kind==='storm' || s.kind==='drain' && health(e)>.75)) return wait;
          }
          let total = 0;
          for (const t of this.entities) if (!t.building && inRange(t)) {
            if (s.combo==='hunt' && health(t)<.5) follow=e;
            if (s.kind === 'snare') t.slowTime = Math.max(t.slowTime, s.duration);
            total += strike(t);
          }
          if (!total) return '范围内没有敌方部队';
          if (s.combo==='hunt' && follow && e.hp>0)this._guard(e,{power:.25,duration:3});
          if (s.kind === 'drain') this._heal(e, Math.round(total * .6));
          break;
        }
        default: return '技能暂不可用';
      }
      if(follow && follow.hp>0)this._effect('combo',follow,follow,.88,1,{label:s.followUp||'引航齐射',side:e.team});
      this._effect(key, e, center, key==='advanced'?1.12:.65, radius, { ...point(center), kind: s.kind, auto });
      if(key==='advanced' && e.hp>0){
        e.lastUltimate=this.time;
        this._heroCall(e,s.branch);
        if(s.signature)this._signature(e,s.signature,center,affected);
      }
      // A successful night-hunter execution also refreshes its own cooldown.
      const refresh = e.race === 3 && e.type === 'avatar' && key === 'skill' && center.hp <= 0;
      e[timer] = refresh ? 0 : this.skillCooldown(e, key);
      return '';
    }

    _signature(e,signature,center,affected) {
      const {scope,action,value}=signature;
      let recipients=affected;
      const alive=t=>!t.building && t.hp>0;
      const enemy=t=>alive(t) && t.team===1-e.team && this.visible(e.team,t.x,t.y);
      if(scope==='self')recipients=[e];
      if(scope==='nearby')recipients=[e,...this._neighbors(e,t=>alive(t)&&e.team===t.team,4,2)];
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
          case 'purify':t.slowTime=t.hexTime=t.silenceTime=0;break;
          case 'cleanse':t.slowTime=t.hexTime=0;t.cd=Math.max(0,t.cd-value);break;
          case 'focus':t.cd=Math.max(0,t.cd-value);break;
          default:t[action]=Math.max(t[action],value);
        }
        // Keep the seal on the actual recipient. Limit only the particles in a crowd.
        if(shown++<6)this._effect('signature',e,t,.8,1,{...point(t),action});
      }
    }

    _heroCall(e,branch) {
      const p=this.players[e.team],rank=p.tech[branch],radius=rank===2?5:4,cap=rank===2?8:6;
      const call=DATA.races[e.race].paths[branch].call;
      const id=e.race*2+Number(branch==='shrine');
      const valid=t=>fighter(t)&&t.hp>0&&(id===3?t.team!==e.team&&this.visible(e.team,t.x,t.y):t.team===e.team);
      const troops=this._neighbors(e,valid,radius,id===3?cap:cap-1);
      if(id!==3)troops.unshift(e);
      for(const t of troops){
        switch(id){
          case 0:t.slowTime=0;this._guard(t,{power:rank ? .32:.22,duration:4});break;
          case 1:t.attackCd=Math.max(0,t.attackCd-(rank?1.2:.7));t.hexTime=0;break;
          case 2:t.surgeTime=Math.max(t.surgeTime,4);this._fury(t,rank ? .4:.25,4);break;
          case 3:t.slowTime=Math.max(t.slowTime,3);if(rank)t.weakTime=Math.max(t.weakTime,3);break;
          case 4:t.silenceTime=0;t.cd=Math.max(0,t.cd-(rank?5:3));break;
          case 5:t.slowTime=t.hexTime=0;this._fury(t,.25,4);if(rank)t.cd=Math.max(0,t.cd-3);break;
          case 6:this._heal(t,(rank?18:12)*(health(t)<.5?2:1),e);break;
          case 7:if(health(t)<(rank ? .7:.5))this._heal(t,20,e);t.attackCd=Math.max(0,t.attackCd-.6);break;
        }
      }
      this._effect('combo',e,e,1.15,radius,{label:call.name+'号令',side:e.team,command:true});
    }

    _neighbors(center, valid, radius, max = Infinity) {
      const group = this.entities.filter(t => t !== center && near(center, t, radius) && valid(t));
      if (group.length <= max) return group;
      return group.sort((a, b) => d2(center, a) - d2(center, b) || a.id - b.id).slice(0, max);
    }

    _guard(e, s) {
      if (!e.guardTime || s.power > e.guard || (s.power === e.guard && s.duration > e.guardTime)) {
        e.guard = s.power;
        e.guardTime = s.duration;
        return true;
      }
      return false;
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
        const hp = Math.round(d.hp * (1 + .16 * (e.level - 1)));
        e.hp += hp - e.maxHp;
        e.maxHp = hp;
        e.damage = Math.round(d.damage * (1 + .15 * (e.level - 1)));
        this._effect('level', e, e, .7);
        this.ledger?.level(e);
        if(e.level===4&&!this.promoteError(e))this._notice(e.team,d.name+'达到 4 级 · 按 I 选择英雄',{cue:'promotable'},e);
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
      const giant = e.type === 'titan';
      if (!rank && !giant) return;
      const radius = giant ? 3 : 2.4;
      // Reserve both sets before resolving damage. A nested death may not
      // reassign one of the original four slots to a different unit.
      const bells = rank ? this._neighbors(e, a => a.hp > 0 && !a.building &&
        a.team !== e.team && (a.team >= 0 || a.wild), 2.4, 4) : [];
      const heirs = rank === 2 ? this._neighbors(e, a => a.team === e.team &&
        a.hp > 0 && fighter(a), 4, 4) : [];
      this._effect('skill', e, e, .65, radius, {kind:'storm',shattered:true,auto:true});
      for (const a of this.entities) {
        if (a.hp <= 0 || a.building || (a.team < 0 && !a.wild)) continue;
        if (a.team === e.team) {
          if (rank && a.type==='warden' && a.cd>0 && near(e,a,4)) {
            a.cd=Math.max(0,a.cd-5);
            if(!a.cd)this._effect('combo',a,a,.88,1,{label:'牵魂再起',side:a.team});
          }
          if (heirs.includes(a)) this._fury(a, this._front(a) ? .38 : .18, 5);
        } else if (near(e, a, radius)) {
          const burst = (giant ? 81 : 0) + (bells.includes(a) ? 17 : 0);
          if (burst) this._hit(e, a, physical, burst);
        }
      }
    }

    _fury(t, power, duration) {
      if (t.furyTime <= 0 || t.fury < power || (t.fury === power && t.furyTime < duration)) {
        t.furyTime = duration;
        t.fury = power;
        return true;
      }
      return false;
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
      const raw=affinity.amount(parts,def,t)*multiplier;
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
            near(a, t, 2.8) && this._front(a))) incoming *= .88;
        }
        if (t.race === 2 && this._front(t) && elapsed(this.time,t.lastHurt,4)) incoming *= .35;
      }
      const hit = Math.min(t.hp, Math.max(1, Math.round(raw * incoming)));
      t.lastHurt = this.time;
      if(t.order?.type==='hold' && fighter(t))t.order.hit=this.tick;
      if (t.wild && e.hp > 0) t.provokedBy = e.id;
      t.hp -= hit;
      this.ledger?.hit(e,t,hit);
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
          if (e.type === 'avatar' && !t.building) e.cd = 0;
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
        this._effect('death', t, t, .65, t.building ? 1.8 : .9);
        this._remove(t);
        if (t.race === 3 && fighter(t)) this._lastAct(t);
      } else if (t.type === 'base' && this.time >= (t.alarm || 0)) {
        this._notice(t.team, '主城遭到攻击！', {cue:'baseAttack'}, t);
        t.alarm = this.time + 10;
      }
      return hit;
    }

    _remove(t) {
      if(!this.byId.delete(t.id))return;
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
      const speed = this.moveSpeed(e);
      const ratio = Math.min(1, speed * DT / distance);
      e.x += (next.x - e.x) * ratio;
      e.y += (next.y - e.y) * ratio;
      e.moving = true;
      return true;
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
      if (++e.work < 36) return;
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

    moveSpeed(e) {
      const rush = e.race === 1 && fighter(e) && health(e) < .5 ? 1.2 : 1;
      const zone=e.air?null:Lands.zoneAt(this.map,e);
      const terrainSpeed=zone?.kind===0 ? 1.25 : zone?.kind===1 ? .75 : 1;
      return this._defs(e.team)[e.type].speed * terrainSpeed * Math.max(rush,e.surgeTime>0?1.25:1) * (e.slowTime > 0 ? .7 : 1);
    }

    buildRate(b) {
      return (b.race === 0 ? 1.25 : 1) / this._defs(b.team)[b.type].time;
    }

    atSite(worker, b) { return near(worker, b, b.radius + .97); }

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
          b.hp = Math.min(b.maxHp, Math.ceil(b.hp));
          const p = this.players[b.team];
          p.cap = Math.min(this.popLimit, p.cap + (d.supply || 0));
          if (b.type === 'depot') {
            this.outposts[e.team] = true;
            this.grid.epoch++;
          }
          this._effect('build', b, b, 1, b.radius);
          this._notice(e.team, d.name + '建造完成', {cue:'build'}, b);
        }
      } else if (++e.work >= (e.race === 0 ? 8 : 10)) {
        e.work = 0;
        this._heal(b, 9);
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
      const pos = this._site({ x: e.x + 2 * s, y: e.y - s }, q.type, 5, s);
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
        (!t.air || this._defs(e.team)[e.type].antiAir) &&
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
      if(e.order.type!=='attackMove' || d.range<4 || e.type==='worker' || !fighter(t) ||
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

    _combat(e, d) {
      const o = e.order;
      const hold = e.building || o.type === 'hold';
      const reach = this.attackRange(e,d);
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
          if (o.type === 'idle' && !e.home && !hold) e.home = point(e);
        }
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
      if (e.attackCd > 0) return this._skirmish(e,t,d);
      this._strike(e, t, d);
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

    _strike(e, t, d) {
      const attack = d.attack;
      if (affinity.immune(d.basic,affinity.unit(t))) return;
      const damage = e.damage*(e.weakTime>0 ? .8 : 1);
      const charged = elapsed(this.time,e.lastStrike,2.5);
      const p = this.players[e.team], {forge,shrine} = p.tech;
      e.lastStrike = this.time;
      e.attackPeriod = e.attackCd = this.attackInterval(e,d);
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
          if (e.air && t.beaconTime>0) scale*=1.35;
          if (shrine && t.air) scale *= 1.28;
          if (!e.air && forge === 2 && t.building) scale *= 1.35;
          if (e.air && shrine === 2 && t.building) scale *= 1.45;
        } else if (e.race === 1) {
          if (forge && !t.building && health(t) < .5) scale *= 1.24;
          if (shrine && (t.slowTime > 0 || t.burnTime > 0)) scale *= 1.23;
        } else if (e.race === 2) {
          if (shrine === 2) secondary = 1.65;
          if (forge === 2 && this._front(e)) {
            e.cd = Math.max(0, e.cd-2);
            e.advancedCd = Math.max(0, e.advancedCd-1);
          }
        } else if (shrine === 2 && !t.building && health(t) < .4) scale *= 1.42;
      }
      this._effect('strike', e, t, .3, 1, { attack, empowered: scale > 1 });
      const penetration = attack === 'blade' ? .25 : attack === 's_warden' ? 1 : 0;
      const dealt = this._hit(e, t, d.basic, damage * scale, penetration);
      const leech = (attack === 'lantern' || attack === 'procession' || attack === 'eyes' ? .22 : 0) +
        (e.race === 3 && shrine && fighter(e) ? .14 : 0);
      if (leech && !t.building) this._heal(e, Math.round(dealt * leech));
      if (attack === 'balm') this._triage(e,3.5,1,6,true);
      if (attack === 'g_seeker' && !t.building) this._triage(e,4,1,Math.round(dealt*.7),true);
      if (attack === 's_seeker') {
        this._heal(e,8);
        this._triage(e,4,2,8,false);
      }
      if (attack === 's_titan') {
        let ally;
        for (const a of this.entities) if (a !== e && a.team === e.team && !a.building && a.hp > 0 &&
          near(e,a,2.8) && (!ally || health(a) < health(ally))) ally = a;
        const shield = {power:.25, duration:2};
        this._guard(e,shield);
        if (ally) this._guard(ally,shield);
      }
      if (!t.building && t.hp > 0) {
        if (attack === 'prism' || attack === 'chain' || attack === 'mist' || (attack === 'h_warden' && this._front(t)))
          t.slowTime = Math.max(t.slowTime, 2);
        if (attack === 'b_seeker') t.slowTime = Math.max(t.slowTime, 3);
        if (attack === 'b_titan') t.silenceTime = 2;
        if (attack === 'g_warden') t.hexTime = 3;
      }
      const poison = attack === 'venom' || attack === 'b_avatar' ? 5 :
        attack === 'foxfire' || attack === 'flame' ? 3 : 0;
      if (poison) this._ignite(e,t,poison);
      if (d.splash) {
        const [radius, power] = d.splash;
        for (const other of this._neighbors(t, a => !a.building && this._canHit(e, a), radius))
          this._hit(e, other, d.basic, damage * power * secondary);
      }
      const extra = [];
      if (d.volley) {
        const [radius, power, limit] = d.volley;
        const arc = attack === 'moon' || attack === 'lightning' || attack === 's_avatar';
        const start = arc ? t : e;
        for (const other of this._neighbors(t, a => this._canHit(e, a), radius, limit)) {
          this._effect('strike', e, other, .3, 1,
            { attack, secondary: true, ...point(start), air: !!start.air });
          this._hit(e, other, d.basic, damage * power * secondary);
          if (poison) {
            this._ignite(e,other,poison);
            extra.push(other);
          }
        }
      }
      if (poison && shrine === 2 && !t.building) {
        const spread = a => !a.building && this._canHit(e,a) && !extra.includes(a);
        for (const a of this._neighbors(t,spread,2.5,2)) {
          this._effect('strike', e, a, .3, 1, { attack, secondary:true, ...point(t), air:!!t.air });
          this._ignite(e,a,poison);
        }
      }
      if (p.race === 1 && ++p.attacks % 3 === 0) p.res[2]++;
    }

    _status(e) {
      for (const timer of timers) {
        if (e[timer] <= 0) continue;
        e[timer] = e[timer] <= DT + 1e-8 ? 0 : e[timer] - DT;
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
          this._damage(source, e, burn.power*affinity.amount(periodic[burn.element],affinity.unit(e)));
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
          const wa=a.order.type==='hold'?0:1/(a.radius*a.radius);
          const wb=b.order.type==='hold'?0:1/(b.radius*b.radius);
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
      for (let i = 0; i < count && this.winner === null; i++) {
        const e = this.entities[i];
        if (e.wild && e.hp > 0) { this._guardCamp(e); continue; }
        if (e.team < 0 || e.hp <= 0 || e.progress < 1) continue;
        e.moving = false;
        const d = this._defs(e.team)[e.type];
        if ((e.autoQ || e.autoE) && (this.tick + e.id)%5===0) {
          this._autoCast(e);
          if (this.winner!==null || e.hp<=0) continue;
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
        } else if (d.damage) this._combat(e, d);
      }
      this._separate();
      this.war?.step();
      this._cleanup();
      if (this.tick % (10*HZ) === 0) this.ledger?.sample();
    }
  }

  Sim.beasts = beasts;
  globalThis.Sim = Sim;
})();
