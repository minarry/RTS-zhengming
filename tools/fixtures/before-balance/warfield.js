/* Conquest objectives belong to the match, never to the editable map file. */
(() => {
  'use strict';
  if (!globalThis.Terrain && typeof require === 'function') require('./terrain.js');

  const mirror = (m,p) => ({x:m.w-1-p.x, y:m.h-1-p.y});
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const cell = (m,p) => Math.round(p.y)*m.w + Math.round(p.x);
  const position = (m,i) => ({x:i%m.w, y:Math.floor(i/m.w)});
  const same = (a,b) => a.x===b.x && a.y===b.y;
  const blank = () => ({sites:[],camps:[],boss:null,event:'pulse',passages:[],falls:[]});
  const opened = new WeakMap(), stocked = new WeakMap();
  let originals;

  // The editor permits duplicate names. Compare gameplay data, including ore
  // amounts, before applying any of the hand-authored changes to terrain.
  function index(m) {
    originals ??= Terrain.maps().concat(Terrain.scenarios());
    if (stocked.has(m)) return stocked.get(m);
    if (opened.has(m)) return opened.get(m);
    return originals.findIndex(a => m.name===a.name && m.w===a.w && m.h===a.h &&
      JSON.stringify(m.zones)===JSON.stringify(a.zones) &&
      m.spawns.length===a.spawns.length && a.spawns.every((p,i)=>same(p,m.spawns[i])) &&
      m.nodes.length===a.nodes.length && a.nodes.every((n,i)=>{
        const b = m.nodes[i];
        return same(n,b) && n.kind===b.kind && n.amount===b.amount && n.rich===b.rich;
      }) && m.tiles.length===a.tiles.length && a.tiles.every((t,i)=>t===m.tiles[i]));
  }

  // Each row locates the upper spring, independent hunting ground and elite.
  // The lower wing is turned through 180 degrees about the centre of the map.
  const plans = [
    ['玉带坛','汀兰泉','芦雪泉', 16,10, 8,21, 23,28],
    ['丹枫坛','栖霞泉','晚照泉', 11,10, 12,17, 19,17],
    ['云镜坛','映月泉','照影泉', 16,16, 11,9, 23,28],
    ['九曲坛','回澜泉','卧龙泉', 23,13, 26,21, 31,25],
    ['千嶂坛','松风泉','叠翠泉', 17,15, 21,31, 39,33],
    ['星海坛','天枢泉','摇光泉', 47,22, 25,14, 53,50]
  ];

  function layout(m) {
    const id=index(m);
    if(id<0)return custom(m);
    if(id<Lands.guides.length)return Lands.layout(id);
    const k=id-Lands.guides.length;
    const [name,a,b,x,y,cx,cy,bx,by] = plans[k];
    const f = blank(), centre = m.w/2-1;
    f.sites.push({x:centre,y:centre,kind:'altar',name},
      {x,y,kind:'spring',name:a}, {...mirror(m,{x,y}),kind:'spring',name:b});
    f.camps.push({x:cx,y:cy,kind:0},{...mirror(m,{x:cx,y:cy}),kind:0});
    f.boss = {x:bx,y:by,kind:2};
    const pair = (x,y) => f.passages.push({x,y},mirror(m,{x,y}));
    if (k===3) {
      f.event = 'tide';
      // Two fords between the permanent bridges, each three walkers wide.
      for (let y=21; y<=23; y++) for (let x=30; x<=40; x++) {
        if (originals[id].tiles[y*m.w+x]===1) pair(x,y);
      }
    } else if (k===4) {
      f.event = 'gate';
      // Cross the spine diagonally, leaving the two existing roads intact.
      for (let y=23; y<=31; y++) for (let x=23; x<=31; x++) {
        if (Math.abs(x+y-54)>2 || Math.abs(x-y)>7) continue;
        if ([2,3].includes(originals[id].tiles[y*m.w+x])) pair(x,y);
      }
    } else if (k===5) {
      f.event = 'meteor';
      const island = {x:14,y:10};
      f.falls.push(island,mirror(m,island));
    }
    return f;
  }

  function neighbours(m,i,add) {
    if (i%m.w) add(i-1);
    if (i%m.w<m.w-1) add(i+1);
    if (i>=m.w) add(i-m.w);
    if (i<m.w*(m.h-1)) add(i+m.w);
  }

  // Pick only land both starting armies can reach. Exclude each opening
  // economy and a walking apron around deposits. A divided map may have no
  // safe neutral objectives; in that case leave its authored terrain alone.
  function custom(m) {
    const f = blank(), [a,b] = m.spawns;
    const floor = Uint8Array.from(m.tiles,t=>t===0 || t===4 || t===5);
    for (const n of m.nodes) floor[cell(m,n)] = 0;
    const queue = [];
    const visit = i => { if (floor[i]===1) { floor[i]=2; queue.push(i); } };
    visit(cell(m,a));
    for (let j=0; j<queue.length; j++) neighbours(m,queue[j],visit);
    if (floor[cell(m,b)]!==2) return f;
    // An editor map can contain thousands of nodes. Mask each apron once.
    for (const {x,y} of m.nodes) {
      for (let j=Math.max(0,y-2); j<=Math.min(m.h-1,y+2); j++) {
        floor.fill(0,j*m.w+Math.max(0,x-2),j*m.w+Math.min(m.w,x+3));
      }
    }
    const safe = queue.filter(i=>floor[i]===2).map(i=>position(m,i)).filter(p=>
      distance(p,a)>=9 && distance(p,b)>=9);
    const used = [];
    function pick(target,min,filter=()=>true) {
      let best, score = Infinity;
      for (const p of safe) {
        const d = distance(p,target);
        if (d>=score || !filter(p) || used.some(q=>distance(p,q)<min)) continue;
        best=p;
        score=d;
      }
      if (best) used.push(best);
      return best;
    }
    const mid = {x:(m.w-1)/2,y:(m.h-1)/2};
    const centre = pick(mid,0);
    if (!centre) return f;
    f.sites.push({...centre,kind:'altar',name:'地脉坛'});
    const scale = Math.min(m.w,m.h)/Math.max(1,distance(a,b));
    const dx = (a.y-b.y)*scale, dy = (b.x-a.x)*scale;
    // Aim across the axis of advance even on a north/south custom map.
    for (const sign of [-1,1]) {
      const p = pick({x:mid.x+sign*dx*.34,y:mid.y+sign*dy*.34},7);
      if (p) f.sites.push({...p,kind:'spring',name:sign<0?'清音泉':'流霞泉'});
    }
    const boss = pick({x:centre.x-dx*.12,y:centre.y-dy*.12},4,p=>distance(p,centre)<=7);
    if (boss) f.boss = {...boss,kind:2};
    for (const sign of [-1,1]) {
      const p = pick({x:mid.x+sign*(dx*.3+dy*.2), y:mid.y+sign*(dy*.3-dx*.2)},6);
      if (p) f.camps.push({...p,kind:0});
    }
    return f;
  }

  function intersects(sim,x,y,r=0) {
    return !!sim.war?.layout.passages.some(p=>Math.abs(p.x-x)<=r && Math.abs(p.y-y)<=r);
  }

  // Flood from the occupied tile through the former passage to a free bank.
  // Reserve individual landing spots so a whole marching column can leave
  // the ford together. No damage, new orders or cargo loss on closing.
  function evacuate(sim,passages) {
    const {map,grid} = sim;
    const closing = new Set(passages.map(p=>cell(map,p)));
    const walkers = sim.entities.filter(e=>e.team>=0 && !e.building && !e.air && e.hp>0);
    const occupied = new Set(walkers.map(e=>cell(map,e)));
    if (!passages.some(p=>occupied.has(cell(map,p)))) return;
    // A player can fence off just one bank tile with towers. Prefer a bank
    // with room to march away over such an isolated pocket.
    const regions = grid.regions(), counts = new Uint16Array(regions.length+1);
    for (const id of regions) counts[id]++;
    const bank = i => !grid.cells[i] && counts[regions[i]]>=9;
    for (const e of walkers) {
      const start = cell(map,e);
      if (!closing.has(start)) continue;
      e.route = null;
      const seen = new Set([start]), queue = [start];
      let landing;
      for (let j=0; j<queue.length; j++) {
        const i = queue[j];
        if (bank(i) && !occupied.has(i)) { landing=i; break; }
        neighbours(map,i,n=>{
          if (!seen.has(n) && (closing.has(n) || !grid.cells[n])) {
            seen.add(n);
            queue.push(n);
          }
        });
      }
      // Walls can completely seal both mouths. Never leave a unit on water.
      if (landing===undefined) {
        let best = Infinity;
        for (let i=0; i<grid.cells.length; i++) {
          if (grid.cells[i]) continue;
          const d = distance(e,position(map,i)) + (occupied.has(i)?1:0) +
            (bank(i)?0:map.w+map.h);
          if (d<best) { best=d; landing=i; }
        }
      }
      if (landing!==undefined) {
        Object.assign(e,position(map,landing));
        occupied.add(landing);
      }
    }
  }

  function change(sim,open) {
    const {map,grid} = sim;
    const f = sim.war?.layout;
    if (!f?.passages.length || opened.has(map)===open) return false;
    const k = index(map);
    if(k<0 || !['tide','gate'].includes(f.event))return false;
    for (const p of f.passages) {
      const i = cell(map,p);
      map.tiles[i] = open ? (f.event==='tide'?4:5) : originals[k].tiles[i];
      grid.cells[i] = open ? 0 : 1;
    }
    // Sim._walk and the mining caches re-plan from the current order after
    // an epoch change, including moves with a queue of waypoints. Invalidate
    // region labels before selecting the new landing spots.
    grid.epoch++;
    if (open) opened.set(map,k);
    else {
      opened.delete(map);
      evacuate(sim,f.passages);
    }
    sim.terrainRevision = (sim.terrainRevision||0)+1;
    return true;
  }

  // A longer early economy on the three original skirmish maps. Match the
  // untouched template first so the editor and custom starting stocks stay exact.
  function prepareMap(m) {
    const i=index(m);
    if(i<Lands.guides.length||i>=Lands.guides.length+3||stocked.has(m))return m;
    const next={...m,nodes:m.nodes.map(n=>n.kind===0&&m.spawns.some(p=>distance(n,p)<9)?
      {...n,amount:Math.round(n.amount*1.5)}:{...n})};
    stocked.set(next,i);
    return next;
  }
  globalThis.Warfield = {index,layout,intersects,change,prepareMap};
})();
