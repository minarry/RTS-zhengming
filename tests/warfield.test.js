'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/data');
require('../src/terrain');
require('../src/sim');
require('../src/warfield');

const maps = Terrain.scenarios();
const match = map => new Sim({map,fog:false,conquest:true});
const key = (m,p) => Math.round(p.y)*m.w+Math.round(p.x);
const flip = (m,p) => ({x:m.w-1-p.x,y:m.h-1-p.y});
const dist = (p,q) => Math.hypot(p.x-q.x,p.y-q.y);
const objectives = f => [...f.sites,...f.camps,f.boss,...f.falls].filter(Boolean);
const army = (s,t=0) => s.entities.find(e=>e.type==='melee' && e.team===t);
function checkLand(s) {
  const m=s.map, f=s.war.layout, cells=s.grid.regions();
  const starts = [0,1].map(t=>cells[key(m,army(s,t))]);
  assert(starts[0] && starts[0]===starts[1]);
  const locations = objectives(f);
  for (const p of locations) {
    assert.equal(cells[key(m,p)],starts[0],m.name+' '+JSON.stringify(p));
    assert(s.grid.free(p.x,p.y));
    assert(!s.canBuild(0,'tower',p.x,p.y));
    assert(m.nodes.every(n=>dist(p,n)>=2));
    assert(m.spawns.every(a=>dist(p,a)>=9));
    assert(locations.every(q=>p===q || dist(p,q)>=4));
  }
}

test('six authored conquests have distinct, accessible locations outside the starting bases',()=>{
  const names = new Set();
  const events = ['pulse','pulse','pulse','tide','gate','meteor'];
  for (const [k,map] of maps.entries()) {
    const s=match(map), f=s.war.layout;
    assert.equal(Warfield.index(s.map),Lands.guides.length+k);
    assert.equal(f.event,events[k]);
    assert.deepEqual(f.sites.map(p=>p.kind),['altar','spring','spring']);
    assert.deepEqual(f.camps.map(p=>p.kind),[0,0]);
    assert.equal(s.entities.filter(e=>e.wild).length,2);
    assert.equal(f.boss.kind,2);
    assert(dist(f.boss,f.sites[0])>=4 && dist(f.boss,f.sites[0])<=7);
    assert(dist(f.sites[0],{x:(map.w-1)/2,y:(map.h-1)/2})<1);
    assert.equal(dist(f.sites[2],flip(map,f.sites[1])),0);
    assert.equal(dist(f.camps[1],flip(map,f.camps[0])),0);
    for (const p of f.sites) { assert(p.name && !names.has(p.name)); names.add(p.name); }
    assert.deepEqual(f,Warfield.layout(map));
    checkLand(s);
  }
});

const shortcuts = [
  [maps[3],{x:29,y:22},{x:40,y:22},{x:41,y:22}],
  [maps[4],{x:20,y:34},{x:34,y:20},{x:33,y:21}]
];
for (const [map,from,to,last] of shortcuts) {
  test(map.name+' opens two actual shortcuts with collision and placement rules',()=>{
    const s=match(map), grid=s.grid, f=s.war.layout;
    const cells=grid.cells.slice(), epoch=grid.epoch;
    const routeLengths = () => [grid.path(from,to,0).length,grid.path(flip(map,from),flip(map,to),0).length];
    const original=routeLengths();
    assert.equal(Warfield.change(s,false),false);
    assert.equal(Warfield.change(s,true),true);
    assert.equal(Warfield.change(s,true),false);
    assert.equal(grid.epoch,epoch+1);
    assert.equal(s.terrainRevision,1);
    assert.equal(Warfield.index(s.map),Warfield.index(map));
    assert.deepEqual(Warfield.layout(s.map),f);
    assert(routeLengths().every((d,i)=>d>0 && d+5<original[i]));
    const opened = new Set(f.passages.map(p=>key(map,p)));
    assert.equal(opened.size,f.passages.length);
    for (const p of f.passages) {
      assert(opened.has(key(map,flip(map,p))));
      assert(cells[key(map,p)]);
      assert(grid.free(p.x,p.y));
      assert(!s.canBuild(0,'tower',p.x,p.y));
      assert(Warfield.intersects(s,p.x+1,p.y+1,1));
      assert(!s.canBuild(0,'depot',p.x+1,p.y+1));
    }
    checkLand(s);
    for (let i=0;i<grid.cells.length;i++) {
      if (opened.has(i)) continue;
      assert.equal(grid.cells[i],cells[i]);
      assert.equal(s.map.tiles[i],map.tiles[i]);
    }
    assert.equal(Warfield.change(s,false),true);
    assert.equal(Warfield.change(s,false),false);
    assert.equal(s.terrainRevision,2);
    assert.equal(grid.epoch,epoch+2);
    assert.deepEqual(grid.cells,cells);
    assert.deepEqual(s.map,map);
    assert.deepEqual(routeLengths(),original);
  });

  test(map.name+' evacuates both banks without affecting aircraft or carried ore',()=>{
    const s=match(map), f=s.war.layout;
    Warfield.change(s,true);
    const workers = f.passages.map((p,i)=>s._spawn(i%2,'worker',p));
    const p=f.passages[0], flyer=s._spawn(0,'flyer',p);
    assert(flyer.air);
    for (const e of workers) e.carry=7;
    Warfield.change(s,false);
    const regions=s.grid.regions(), base=regions[key(map,army(s))];
    assert.equal(dist(flyer,p),0);
    assert.equal(new Set(workers.map(e=>key(map,e))).size,workers.length);
    for (const e of workers) {
      assert.equal(regions[key(map,e)],base);
      assert.equal(e.carry,7);
      assert.equal(e.hp,e.maxHp);
    }
  });

  test(map.name+' timed closure re-routes an in-transit march and retains its next waypoint',()=>{
    const s=match(map);
    s.tick=20*120-1; s.step();
    assert(s.war.active);
    const e=s._spawn(0,'heavy',from);
    assert.equal(s.command(0,{type:'move',ids:[e.id],...to}),'');
    assert.equal(s.command(0,{type:'move',ids:[e.id],append:true,...last}),'');
    const crossing = () => Warfield.intersects(s,Math.round(e.x),Math.round(e.y));
    for (let n=0;n<200 && !crossing();n++) s.step();
    assert(crossing());
    s.tick=20*180-1; s.step();
    assert(!s.war.active && !crossing());
    assert.equal(e.order.waypoints.length,1);
    for (let n=0;n<1000 && e.order.type==='move';n++) {
      s.step();
      assert(s.grid.free(e.x,e.y));
    }
    assert.equal(e.order.type,'idle');
    assert(dist(e,last)<.21);
  });
}

test('a fenced-in riverbank cannot trap a soldier on the last free tile',()=>{
  const s=match(maps[3]);
  Warfield.change(s,true);
  const e=s._spawn(0,'melee',{x:33,y:22});
  for (const [x,y] of [[31,22],[32,21],[32,23]]) {
    assert(s.canBuild(1,'tower',x,y));
    s._spawn(1,'tower',{x,y},true);
  }
  const pocket=key(s.map,{x:32,y:22});
  assert.equal(s.grid.regions()[pocket],s.grid.regions()[key(s.map,e)]);
  Warfield.change(s,false);
  const regions=s.grid.regions();
  assert.notEqual(regions[pocket],regions[key(s.map,e)]);
  assert.equal(regions[key(s.map,e)],regions[key(s.map,army(s))]);
});

test('starfalls alternate between the two reachable outer islands',()=>{
  const s=match(maps[5]), {falls}=s.war.layout;
  assert.equal(falls.length,2);
  assert.deepEqual(falls[1],flip(s.map,falls[0]));
  assert(falls[0].x<16 && falls[0].y<16);
  for (const [i,t] of [120,300].entries()) {
    s.tick=20*t-1; s.step();
    const star = s.war.sites.find(p=>p.kind==='star');
    assert.equal(dist(star,falls[i]),0);
    s.tick=20*(t+60)-1; s.step();
    assert(!s.war.sites.some(p=>p.kind==='star'));
  }
  assert.deepEqual(s.map,maps[5]);
});

test('same-name edits never trigger topology changes and custom matches are reproducible',()=>{
  for (const mutate of [
    m=>m.tiles[0]=m.tiles[0]===1?2:1,
    m=>m.nodes[0].amount++,
    m=>m.spawns.reverse(),
    m=>m.name+=' II'
  ]) {
    const m=structuredClone(maps[3]);
    mutate(m);
    const s=match(m), f=s.war.layout;
    assert.equal(Warfield.index(m),-1);
    assert.equal(f.event,'pulse');
    assert.equal(f.passages.length+f.falls.length,0);
    assert.equal(f.sites.length,3);
    assert.equal(f.camps.length,2);
    assert(f.boss);
    assert.deepEqual(f,Warfield.layout(structuredClone(m)));
    assert.equal(Warfield.change(s,true),false);
    assert.deepEqual(s.map,m);
    checkLand(s);
  }
});

test('cramped editor maps skip objectives instead of overlapping openings or occupying islands',()=>{
  const m={name:'窄谷',w:46,h:46,spawns:[{x:9,y:9},{x:19,y:9}],nodes:[],tiles:Array(46*46).fill(1)};
  for (let x=6;x<=22;x++) for (let y=6;y<=12;y++) m.tiles[y*46+x]=0;
  for (let x=22;x<=34;x++) for (let y=22;y<=34;y++) m.tiles[y*46+x]=0;
  assert.deepEqual(objectives(Warfield.layout(m)),[]);
  m.tiles.fill(0);
  m.nodes.push({x:22,y:22,kind:0,amount:500},{x:23,y:23,kind:1,amount:500});
  const f=Warfield.layout(m);
  assert.equal(f.sites.length,3);
  assert(objectives(f).every(p=>m.nodes.every(n=>dist(n,p)>=3)));
});
