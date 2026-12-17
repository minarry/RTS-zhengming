'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','validate','sim','ai','chart'])require('../src/'+f);
const maps=Terrain.maps();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const army=(s,team)=>s.entities.filter(e=>e.team===team&&['melee','ranged'].includes(e.type));
const advance=(s,ticks)=>{for(let k=0;k<ticks;k++)s.step()};
const linked=(s,f)=>s.entities.find(p=>p.type==='node'&&f.ore.some(n=>!distance(p,n)));
const mirrored=(m,a,b)=>a.x+b.x===m.w-1&&a.y+b.y===m.h-1;

test('all skirmishes have mirrored resources, guards and zones with an independent bypass',()=>{
  assert.deepEqual(maps.map(m=>m.w),[80,80,96,96,112,112,128,128]);
  assert.equal(new Set(maps.map(m=>m.name)).size,8);
  for(const [i,m] of maps.entries()){
    assert.deepEqual(m.tiles,m.tiles.slice().reverse(),m.name);
    const s=new Sim({map:m,conquest:true,fog:false});
    assert.equal(s.war.index,i);
    const {sites,boss,falls,camps}=s.war.layout;
    const cells=s.grid.regions(),id=p=>p.x+p.y*m.w;
    const a=army(s,0)[0],b=army(s,1)[0],home=cells[id(a)];
    const guards=s.entities.filter(e=>e.grade!=null);
    assert(home);
    const info=WorldChart.profile(i);
    assert.equal(info.name,m.name);
    for(const p of [...sites,...camps,boss,...falls,...info.sites,...guards,...m.zones]){
      assert.equal(cells[id(p)],home,m.name+' '+p.x+','+p.y);
    }
    for(const p of guards){
      assert(guards.some(q=>mirrored(m,p,q)&&p.kind===q.kind&&p.grade===q.grade));
      assert(!s.canBuild(0,'tower',p.x,p.y));
    }
    assert.equal(s.mineFields.length,m.w/8-2);
    for(const z of m.zones){
      assert(m.zones.some(p=>mirrored(m,z,p)&&p.kind===z.kind&&p.r===z.r));
      assert(!m.zones.some(p=>p!==z&&distance(z,p)<z.r+p.r));
    }
    for(const n of s.entities.filter(e=>e.type==='node')){
      assert(m.nodes.some(p=>mirrored(m,p,n)&&p.amount===n.amount&&p.kind===n.kind&&p.rich===n.rich));
      assert(s.reachableNode(a,n)&&s.reachableNode(b,n));
      const outer=m.spawns.every(p=>distance(p,n)>=10);
      assert.equal(s.guarded(n),outer,m.name);
      if(outer)assert(n.sentinels.some(k=>distance(s.get(k),n)<5));
    }
    // Remove a disk bigger than even the longest range from the central lane.
    for(let k=0;k<s.grid.cells.length;k++)if(Math.hypot(k%m.w-m.w/2,(k/m.w|0)-m.h/2)<13)s.grid.cells[k]=1;
    s.grid.epoch++;
    const bypass=s.grid.regions();
    assert(bypass[id(a)]&&bypass[id(a)]===bypass[id(b)],m.name);
  }
});

test('the initial trio can clear both near fields without losses and every soldier reaches level 2',()=>{
  for(const m of maps)for(const team of [0,1])for(let i=0;i<4;i++)for(const conquest of [false,true]){
    const s=new Sim({map:m,races:[i,i],conquest,fog:true}),home=m.spawns[team],squad=army(s,team);
    const fields=s.mineFields.filter(f=>distance(f,home)<23).sort((a,b)=>a.tier-b.tier);
    assert.deepEqual(fields.map(f=>f.tier),[0,1]);
    for(const f of fields){
      const n=linked(s,f);
      assert.equal(s.command(team,{type:'attackMove',ids:squad.map(e=>e.id),x:f.x,y:f.y}),'');
      for(let j=0;j<800&&s.guarded(n);j++)s.step();
      assert(!s.guarded(n),m.name);
    }
    assert(squad.every(u=>u.hp>0&&u.level>=2),m.name);
    assert.equal(s.players[team].kills,0);
    assert(!s.war||!s.war.stats[team].camps);
  }
});

test('guarded hauls, escorts, secondary cargo and delivery use the same rules in both modes',()=>{
  for(const conquest of [false,true])for(let k=0;k<3;k++){
    const s=new Sim({map:maps[4],races:[1,1],conquest,fog:false});
    const worker=s.entities.find(e=>e.type==='worker'&&e.team===0),base=s.get(s.players[0].base);
    const miner=s.players[0],n=s.entities.find(e=>e.rich&&e.kind===k);
    const gather=()=>{
      s._gather(worker,n);
      worker.x=n.x+1;worker.y=n.y;
      for(let j=0;j<DATA.harvestTicks;j++)s._harvest(worker);
    };
    const unload=()=>{
      worker.x=base.x+2;worker.y=base.y;
      s._harvest(worker);
    };
    gather();
    const full=k===2?6:14,bonus=Lands.veins[k];
    assert.equal(worker.carry,full/2);assert(!worker.byproduct);
    unload();
    const balance=miner.res.slice();
    for(const id of n.sentinels)s._damage(army(s,0)[0],s.get(id),5000);
    assert(!s.guarded(n));
    gather();
    assert.equal(worker.carry,full);
    assert.equal(worker.byproduct.amount,bonus.amount);
    assert.deepEqual(miner.res,balance);
    unload();unload();
    assert.equal(miner.res[k],balance[k]+full);
    assert.equal(miner.res[bonus.kind],balance[bonus.kind]+bonus.amount);
    assert.equal(miner.gathered[bonus.kind],bonus.amount);
    advance(s,10);
  }
});

test('ground modifiers affect actual movement and fog, aircraft ignore both effects',()=>{
  const s=new Sim({map:maps[0],fog:true});
  const a=army(s,0)[0],bird=s._spawn(0,'flyer',a,true);
  for(const kind of [0,1]){
    const p=s.map.zones.find(z=>z.kind===kind);
    for(const u of [a,bird]){
      Object.assign(u,{x:p.x,y:p.y,route:null});
      const point=[1,-1].map(dx=>({x:p.x+dx,y:p.y})).find(q=>s.grid.free(q.x,q.y));
      s._walk(u,point);
      const scale=u.air?1:kind===0?1.25:.75;
      assert(Math.abs(distance(p,u)-s._defs(u.team)[u.type].speed*scale/20)<1e-6);
    }
  }
  const z=s.map.zones.find(p=>p.kind===2);
  Object.assign(a,{x:z.x,y:z.y});s._vision();
  assert(s.visible(0,z.x+11,z.y));
  a.x-=12;Object.assign(bird,{x:z.x,y:z.y});s._vision();
  assert(!s.visible(0,z.x+11,z.y));
});

test('new map events open and close safely and modified terrain stays custom',()=>{
  for(const map of maps){
    const s=new Sim({map,conquest:true,fog:false}),f=s.war.layout;
    const saved=s.grid.cells.slice();
    s.tick=2399;s.step();
    assert(s.war.active);
    if(f.passages.length){
      assert(f.passages.every(p=>saved[p.x+p.y*map.w]&&s.grid.free(p.x,p.y)));
      const u=s._spawn(0,'titan',f.passages[0],true);
      s.tick=3599;s.step();
      assert(s.grid.free(u.x,u.y));assert.deepEqual(s.grid.cells,saved);
      assert.deepEqual(s.map.tiles,map.tiles);
    }else if(f.event==='meteor')assert(s.war.sites.some(p=>p.kind==='star'));
    else assert.equal(f.event,'pulse');
    const copy=structuredClone(map);copy.zones[0].kind=(copy.zones[0].kind+1)%3;
    assert.equal(Warfield.index(copy),-1);
    const invalid=structuredClone(map);invalid.nodes[0].rich='yes';
    assert(validateMap(invalid).error);
    invalid.nodes[0].rich=true;invalid.zones[0].r=1000;
    assert(validateMap(invalid).error);
  }
});

test('a hard AI clears both near fields through regular orders in classic and conquest',()=>{
  for(const index of [0,7])for(const conquest of [false,true]){
    const map=maps[index],s=new Sim({map,conquest,fog:true,races:[index%4,1]});
    const bot=new Bot(s,0,2);
    const camps=s.mineFields.filter(f=>distance(f,map.spawns[0])<23);
    const defenders=camps.flatMap(f=>linked(s,f).sentinels);
    assert.equal(defenders.length,3);
    for(let j=0;j<2200 && defenders.some(id=>s.get(id));j++){bot.step();s.step()}
    assert(!defenders.some(id=>s.get(id)),map.name);
  }
});
