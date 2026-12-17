'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
require('../src/data');
require('../src/sim');

function plain(n=64,race=0,paint=()=>{}) {
  const map={name:'plain',w:n,h:n,tiles:Array(n*n).fill(0),nodes:[],spawns:[{x:7,y:8},{x:n-7,y:n-8}]};
  paint(map);
  const sim=new Sim({map,races:[race,1],fog:false});
  for(const e of sim.entities)if(e.type!=='base')sim._remove(e);
  sim._cleanup();
  return sim;
}
function run(s,seconds){
  for(let i=0;i<seconds*20;i++)s.step();
}
const spawn=(s,type,x,y,team=0)=>s._spawn(team,type,{x,y},true);
const ore=(s,x,y,kind=0,amount=1000)=>s._spawn(-1,'node',{x,y,kind,amount},true);
const order=(s,e,type,details={})=>s.command(0,{type,ids:[e.id],...details});
const gather=(s,w,n)=>assert.equal(order(s,w,'gather',{target:n.id}),'');

test('all clans build a nonmilitary 3×3 drop-off, gain sight and gather nearby after completion',()=>{
  for(let race=0;race<4;race++){
    const s=plain(race===0?46:64,race),p=s.players[0],d=DATA.races[race].defs.depot;
    assert.equal(d.name,['驿仓','藏粮洞','纳宝台','寄魂栈'][race]);
    assert.deepEqual(d.cost,[80,60,0]);
    assert.equal(d.time,14);
    const w=spawn(s,'worker',23,24),mine=ore(s,31,24),initial=p.res.slice();
    const build=()=>order(s,w,'build',{what:'depot',x:25,y:24});
    assert.match(build(),/建造/);
    spawn(s,'barracks',11,11);
    const {cap,pop}=p;
    assert.equal(build(),'');
    const depot=s.entities.find(e=>e.type==='depot');
    assert.deepEqual(p.res,initial.map((n,k)=>n-d.cost[k]));
    for(let y=23;y<=25;y++)for(let x=24;x<=26;x++)assert.equal(s.grid.free(x,y),false);
    assert.equal(s.dropoff(w).type,'base');
    assert.ok(order(s,depot,'train',{what:'worker'}));
    run(s,15);
    assert.equal(depot.progress,1);
    assert.equal(depot.damage,0);
    assert.equal(s.dropoff(w),depot);
    assert.equal(w.order.target,mine.id);
    assert.equal(p.cap,cap);
    assert.equal(p.pop,pop);
    assert.ok(order(s,depot,'train',{what:'worker'}));
    assert.ok(order(s,depot,'rally',{x:6,y:10}));
    s.fog=true;
    s._vision();
    assert.equal(s.visible(0,16,24),true);
    assert.equal(s.visible(0,15,24),false);
    run(s,10);
    assert.ok(p.gathered[0]>=14);
    s._remove(depot);
    assert.equal(s.winner,null);
    assert.equal(s.grid.free(25,24),true);
    assert.equal(s.dropoff(w).type,'base');
  }
});

test('all three deliveries at a completed outpost preserve the economy and last load of an exhausted vein',()=>{
  const s=plain(),p=s.players[0],initial=p.res.slice();
  spawn(s,'depot',35,35);
  const positions=[[32,35,31,35],[38,35,39,35],[35,32,35,31]];
  const workers=positions.map(([x,y,mx,my],kind)=>{
    const w=spawn(s,'worker',x,y);
    gather(s,w,ore(s,mx,my,kind,kind===2?5:13));
    return w;
  });
  run(s,4);
  assert.deepEqual(p.gathered,[13,13,5]);
  assert.deepEqual(p.res,initial.map((value,k)=>value+[13,13,8][k]));
  assert.ok(workers.every(w=>w.carry===0&&w.order.type==='idle'));
  run(s,3);
  assert.deepEqual(p.gathered,[13,13,5]);
});

test('a courier picks the shortest walk, not the nearest building on the far bank',()=>{
  const s=plain(80,0,map=>{
    for(let y=0;y<map.h;y++)map.tiles[y*map.w+25]=y===54?4:1;
  });
  const across=spawn(s,'depot',28,10),local=spawn(s,'depot',17,13);
  const enemy=spawn(s,'depot',22,13,1),w=spawn(s,'worker',23,10);
  assert.equal(s.dropoff(w),local);
  s._remove(local);
  assert.equal(s.dropoff(w).type,'base');
  assert.equal(s.reachableNode(w,ore(s,29,15)),true);
  w.x=26;
  assert.equal(s.dropoff(w),across);
  s._remove(enemy);
});

test('couriers switch while carrying when an outpost is completed or destroyed',()=>{
  const s=plain(),w=spawn(s,'worker',36,8),n=ore(s,37,8);
  const site=s._spawn(0,'depot',{x:31,y:11});
  const builder=spawn(s,'worker',31,13);
  gather(s,w,n);
  w.carry=14;w.kind=0;
  run(s,.2);
  assert.equal(w.order.delivery,s.players[0].base);
  site.progress=.999;site.hp=site.maxHp-1;
  assert.equal(order(s,builder,'gather',{target:site.id}),'');
  run(s,.3);
  assert.equal(w.order.delivery,site.id);
  s._remove(site);
  run(s,.1);
  assert.equal(w.order.delivery,s.players[0].base);
  assert.equal(w.carry,14);
  run(s,15);
  assert.ok(s.players[0].gathered[0]>=14);
});

test('unreachable ore is skipped, trapped cargo survives a closed path, recovered roads restart deliveries',()=>{
  const s=plain(64,0,map=>{
    for(let y=0;y<map.h;y++)map.tiles[y*map.w+16]=y===8?4:1;
  });
  const gate=spawn(s,'house',16,8);
  const w=spawn(s,'worker',17,9),reachable=ore(s,22,9),blocked=ore(s,15,9);
  assert.equal(s.reachableNode(w,blocked),false);
  assert.equal(s.reachableNode(w,reachable),true);
  gather(s,w,blocked);
  s.step();
  assert.equal(w.order.target,reachable.id);
  run(s,6);
  assert.equal(w.carry,14);
  assert.equal(s.dropoff(w),null);
  assert.equal(s.players[0].gathered[0],0);
  s._remove(gate);
  run(s,10);
  assert.ok(s.players[0].gathered[0]>=14);
});

test('a mine blocking a pass can be depleted to release idle workers without undoing manual orders',()=>{
  const s=plain(64,0,map=>{
    for(let y=0;y<map.h;y++)map.tiles[y*map.w+16]=y===8?0:1;
  });
  const blocker=ore(s,16,8,1,1),gold=ore(s,20,8),cutter=spawn(s,'worker',15,8);
  const a=spawn(s,'worker',12,7),b=spawn(s,'worker',12,10);
  gather(s,a,gold);gather(s,b,gold);gather(s,cutter,blocker);
  s.step();
  assert.equal(a.order.type,'idle');
  assert.equal(order(s,b,'stop'),'');
  run(s,5);
  assert.equal(s.get(blocker.id),undefined);
  assert.equal(a.order.target,gold.id);
  assert.equal(b.order.type,'idle');
  run(s,10);
  assert.ok(s.players[0].gathered[0]>0);
});

test('64/80/96 ground paths cross a long serpentine map with no vertex cap',()=>{
  for(const n of [64,80,96]){
    const s=plain(n,0,map=>{
      for(let x=12,i=0;x<n-14;x+=8,i++)for(let y=0;y<n;y++)map.tiles[y*n+x]=y===(i%2?2:n-3)?4:1;
    });
    const w=spawn(s,'worker',9,11),node=ore(s,n-7,9);
    const route=s.grid.path(w,node,1.28);
    assert.ok(route.length>n*4);
    assert.ok(route.every(p=>s.grid.free(p.x,p.y)));
    assert.ok(Math.hypot(route[0].x-node.x,route[0].y-node.y)<=1.28);
    gather(s,w,node);
    for(let i=0;i<route.length*16&&!w.carry;i++){
      s.step();
      assert.ok(s.grid.free(w.x,w.y));
    }
    assert.equal(w.carry,14);
  }
});

test('a dense group of workers can harvest and return in a narrow approach',()=>{
  const s=plain(64,0,map=>{
    for(let y=0;y<map.h;y++)map.tiles[map.w*y+32]=y===27?4:1;
  });
  spawn(s,'depot',28,27);
  const node=ore(s,36,27);
  const workers=[];
  for(let i=0;i<9;i++){
    const w=spawn(s,'worker',35+i%3,24+Math.floor(i/3));
    gather(s,w,node);workers.push(w);
  }
  const delivered=new Set();
  for(let t=0;t<800;t++){
    const before=workers.map(w=>w.carry);
    s.step();
    workers.forEach((w,i)=>{if(before[i]&&!w.carry)delivered.add(i)});
  }
  assert.equal(delivered.size,workers.length);
});

test('queued move and attack-move orders retain formation and follow waypoints in order',()=>{
  const s=plain(),a=spawn(s,'melee',11,14),b=spawn(s,'melee',13,14);
  const march=(type,x,y)=>s.command(0,{type,x,y,ids:[a.id,b.id],append:true});
  assert.equal(march('move',15,14),'');
  assert.equal(march('attackMove',15,21),'');
  assert.equal(march('move',25,21),'');
  assert.equal(a.order.type,'move');
  assert.deepEqual(a.order.waypoints.map(o=>o.type),['attackMove','move']);
  assert.ok(a.order.waypoints[0].x < b.order.waypoints[0].x);
  const reached=new Set();
  for(let i=0;i<320;i++){
    s.step();
    if(a.order.type==='attackMove')reached.add('attackMove');
    if(a.order.type==='move'&&a.order.x>20)reached.add('last');
  }
  assert.deepEqual([...reached],['attackMove','last']);
  for(const unit of [a,b]){
    assert.equal(unit.order.type,'idle');
    assert.ok(Math.hypot(unit.x-25,unit.y-21)<1);
  }
});

test('the ninth appended waypoint is rejected atomically and ordinary commands cancel the queue',()=>{
  const s=plain(),a=spawn(s,'melee',14,14),b=spawn(s,'melee',15,14),foe=spawn(s,'melee',19,15,1);
  for(const type of ['hold','stop','move','attackMove','attack']){
    assert.equal(order(s,a,'move',{x:14,y:15}),'');
    for(let i=0;i<8;i++)assert.equal(order(s,a,'move',{x:17+i,y:16,append:true}),'');
    assert.match(s.command(0,{type:'attackMove',ids:[b.id,a.id],append:true,x:30,y:10}),/8/);
    assert.equal(b.order.type,'idle');
    assert.equal(a.order.waypoints.length,8);
    assert.equal(order(s,a,type,{target:foe.id,x:18,y:15}),'');
    assert.equal(a.order.waypoints,undefined);
  }
});
