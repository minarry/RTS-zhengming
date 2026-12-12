'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../src/terrain');
require('../src/chart');
const [river,pass,sea]=Terrain.scenarios().slice(3);
const land=t=>[0,4,5].includes(t);

// Remove whole crossings to check that each alternative really carries a
// ground route, and that there is no accidental ford or land bridge.
function reachable(m,cut=()=>false){
  const key=p=>p.y*m.w+p.x;
  const open=m.tiles.map((t,i)=>land(t)&&!cut(i%m.w,i/m.w|0,t));
  for(const n of m.nodes)open[key(n)]=false;
  const cells=new Set([key(m.spawns[0])]);
  for(const k of cells){
    const x=k%m.w;
    for(const i of [k-m.w,k+m.w,x?k-1:-1,x<m.w-1?k+1:-1])if(open[i])cells.add(i);
  }
  return p=>cells.has(key(p));
}

test('every river bridge and mountain pass is a viable independent route',()=>{
  for(const [m,gate] of [
    [river,(x,y,t)=>t===4?y<24?0:y>39?2:1:-1],
    [pass,(x,y)=>x===y?x<30?0:x>49?2:1:-1]
  ]){
    for(const keep of [-1,0,1,2]){
      const can=reachable(m,(x,y,t)=>gate(x,y,t)>=0&&gate(x,y,t)!==keep);
      assert.equal(can(m.spawns[1]),keep!==-1,m.name+' route '+keep);
    }
  }
});

test('the outer coast bypasses the centre, both treasure islands depend on bridges',()=>{
  const noBridges=reachable(sea,(x,y,t)=>t===4);
  const coast=reachable(sea,(x,y)=>Math.hypot(x-47.5,y-47.5)<23);
  assert(coast(sea.spawns[1]));
  const islands=Frontiers.guides[2].sites.slice(-2);
  for(const site of islands){
    assert(!noBridges(site));
    const camp=sea.nodes.filter(n=>Math.hypot(site.x-n.x,site.y-n.y)<4);
    assert.deepEqual(camp.map(n=>n.amount).sort((a,b)=>b-a),[3600,2300,1500]);
  }
});

test('map labels refer to accessible ground, chart coordinates and picking agree',()=>{
  [river,pass,sea].forEach((m,i)=>{
    const can=reachable(m);
    const pins=WorldChart.pins(m,Frontiers.guides[i]);
    assert(pins.length>=5);
    for(const p of pins){
      assert(can(p),p.label);
      assert(pins.every(q=>p===q||Math.hypot(p.X-q.X,p.Y-q.Y)>32));
    }
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
      const p=WorldChart.tile(m,...WorldChart.xy(m,{x,y}));
      assert(Math.hypot(p.x-x,p.y-y)<1e-9);
    }
  });
});

test('opening resources and branching expansion options are equivalent on all frontiers',()=>{
  for(const m of [river,pass,sea])for(const [team,p] of m.spawns.entries()){
    const totals=(x,y,r)=>m.nodes.reduce((a,n)=>{
      if(Math.hypot(x-n.x,y-n.y)<r)a[n.kind]+=n.amount;
      return a;
    },[0,0,0]);
    const offset=team?-16:16;
    assert.deepEqual(totals(p.x,p.y,9),[3100,2500,700]);
    assert.deepEqual(totals(p.x,p.y-offset,4),[1800,1400,0]);
    assert.deepEqual(totals(p.x+offset,p.y,4),[1500,0,700]);
  }
});
