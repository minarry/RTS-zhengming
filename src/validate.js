(() => {
  'use strict';
  const sizes = Object.freeze([46,64,80,96,112,128]);
  const byteLimit = 256 * 1024;
  const bytes = new TextEncoder();
  const tooLarge = (s,reserve=0) =>
    s.length + reserve > byteLimit || bytes.encode(s).byteLength + reserve > byteLimit;
  const validInt = (v, low, high) => Number.isInteger(v) && v >= low && v <= high;
  const land = t => t === 0 || t === 5;
  const fail = error => ({map:null,error,warning:''});
  const label = i => i ? '红方' : '青方';
  const resource = ['金矿','灵木','地脉'];

  // Four-neighbour reachability disallows slipping diagonally through blocked corners.
  function distances(start,tiles,occupied,side) {
    const steps = new Int16Array(tiles.length).fill(-1);
    const queue = [start.y*side+start.x];
    steps[queue[0]] = 0;
    for (let i = 0; i < queue.length; i++) {
      const a = queue[i], x = a % side;
      for (const b of [a-side, a+side, x ? a-1 : -1, x<side-1 ? a+1 : -1]) {
        if (steps[b] !== -1 || occupied.has(b) || !(land(tiles[b]) || tiles[b] === 4)) continue;
        steps[b] = steps[a]+1;
        queue.push(b);
      }
    }
    // Workers stop beside a deposit. Count a final step without walking through it.
    for (const a of occupied) {
      const x = a % side;
      let shortest = Infinity;
      for (const b of [a-side, a+side, x ? a-1 : -1, x<side-1 ? a+1 : -1]) {
        if (!occupied.has(b) && steps[b] >= 0) shortest = Math.min(shortest, steps[b]+1);
      }
      if (shortest < Infinity) steps[a] = shortest;
    }
    return steps;
  }

  // Rebuild just the public map fields before displaying, saving or sending a map.
  globalThis.validateMap = function validateMap(raw) {
    if (typeof raw === 'string') {
      if (tooLarge(raw)) return fail('地图文件过大，请使用不超过 256 KB 的 JSON 文件。');
      try { raw = JSON.parse(raw.replace(/^\uFEFF/,'')); }
      catch { return fail('地图文件不是有效的 JSON。'); }
    }
    const width = raw?.w;
    if (!sizes.includes(width) || raw.h !== width)
      return fail('地图必须为正方形，边长支持 '+sizes.join('、')+' 格。');
    if (!Array.isArray(raw.tiles) || raw.tiles.length !== width*width)
      return fail('地图必须包含 '+width+' × '+width+' 格地形。');
    const inside = p => p && validInt(p.x,0,width-1) && validInt(p.y,0,width-1);
    const index = (x,y) => y*width+x;
    const tiles = [];
    for (const t of raw.tiles) {
      if (!validInt(t,0,5)) return fail('地图含有未知地形。');
      tiles.push(t);
    }
    const title = typeof raw.name === 'string' ? raw.name.slice(0,256) : '';
    const name = Array.from(title.replace(/[<>&"'\x60\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/gi,'')
      .trim()).slice(0,30).join('') || '自定义战场';
    if (!Array.isArray(raw.spawns) || raw.spawns.length !== 2) return fail('请各放置一个青方和红方出生点。');
    const spawns = [];
    for (const s of raw.spawns) {
      const side = label(spawns.length);
      if (!inside(s)) return fail(side+'出生点坐标无效。');
      for (let y=s.y-1; y<=s.y+1; y++) for (let x=s.x-1; x<=s.x+1; x++) {
        if (!inside({x,y}) || !land(tiles[index(x,y)]))
          return fail(side+'出生点周围需留出 3 × 3 格草地或道路。');
      }
      spawns.push({x:s.x,y:s.y});
    }
    const [a,b] = spawns;
    if (Math.hypot(a.x-b.x,a.y-b.y) < 8) return fail('两个出生点之间至少需要 8 格距离。');
    if (!Array.isArray(raw.nodes) || raw.nodes.length > tiles.length) return fail('资源点列表无效。');
    const nodes = [], occupied = new Set();
    for (const n of raw.nodes) {
      if (!inside(n) || !validInt(n.kind,0,2)) return fail('资源点的种类或坐标无效。');
      if (!validInt(n.amount,1,100000)) return fail('资源储量须为 1 至 100000 的整数。');
      const cell = index(n.x,n.y);
      if (occupied.has(cell)) return fail('同一格不能放置多个资源点。');
      if (!land(tiles[cell])) return fail('请将资源点放在草地或道路上。');
      if (spawns.some(s => Math.abs(n.x-s.x)<=1 && Math.abs(n.y-s.y)<=1))
        return fail('资源点不能与主城的 3 × 3 区域重叠。');
      occupied.add(cell);
      if (n.rich!==undefined && typeof n.rich!=='boolean') return fail('伴生资源标记无效。');
      nodes.push({x:n.x,y:n.y,kind:n.kind,amount:n.amount,...(n.rich?{rich:true}:{})});
    }
    const map = {name,w:width,h:width,tiles,spawns,nodes};
    if(raw.zones!==undefined){
      if(!Array.isArray(raw.zones)||raw.zones.length>64)return fail('特殊地形最多 64 处。');
      map.zones=[];
      for(const z of raw.zones){
        if(!inside(z)||!validInt(z.kind,0,2)||!validInt(z.r,2,6))return fail('特殊地形坐标、种类或半径无效。');
        map.zones.push({x:z.x,y:z.y,kind:z.kind,r:z.r});
      }
    }
    // Export compact JSON, leaving room for the host's match settings in a
    // 256 KiB LAN request. Imported pretty-printed files can use all 256 KiB.
    if (tooLarge(JSON.stringify(map),512)) return fail('地图超过联机容量，请减少资源点，预留 512 字节用于对战设置。');
    const routes = spawns.map(s => distances(s,tiles,occupied,width));
    if (routes[0][index(b.x,b.y)] === -1) return fail('两座主城之间没有陆路，请铺设道路或架桥。');
    const warnings = [];
    for (let i=0; i<2; i++) {
      const missing = resource.filter((_, kind) => !nodes.some(n => {
        const steps = routes[i][index(n.x,n.y)];
        return n.kind === kind && steps >= 0 && steps <= 12;
      }));
      if (missing.length) warnings.push(label(i)+'附近缺少'+missing.join('、'));
    }
    if (nodes.some(n => routes[0][index(n.x,n.y)] < 0)) warnings.push('部分资源无法到达');
    return {map,error:'',warning:warnings.join('。')};
  };
  globalThis.validateMap.sizes = sizes;
  globalThis.validateMap.byteLimit = byteLimit;
})();
