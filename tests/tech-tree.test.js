'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','affinity','terrain','sim','tech-tree'])require('../src/'+f);
const {graph,snapshot,plan,duration}=TechTree;
const ids=nodes=>nodes.map(n=>n.id);
function arena(index){
  const map={w:46,h:46,spawns:[{x:5,y:5},{x:40,y:40}],nodes:[],tiles:Array(46*46).fill(0)};
  const s=new Sim({map,races:[index,(index+1)%4]}),p=s.players[0];
  return {s,p,g:graph(index),building:type=>s.entities.find(u=>u.team===0&&u.type===type)};
}
for(let i=0;i<4;i++){
  const g=graph(i);
  test(g.race.name+' · every item and producer is reachable and every unlock has an inverse',()=>{
    assert.equal(g.nodes.size,34);
    const kinds={};
    for(const n of g.nodes.values()){
      kinds[n.kind]=(kinds[n.kind]||0)+1;
      const route=ids(g.chain(n.id));
      assert.equal(new Set(route).size,route.length);
      assert.equal(route.at(-1),n.id);
      for(const [p,rel] of n.edges){
        const v=g.nodes.get(p);
        assert.ok(v.next.some(([child,role])=>child===n.id&&role===rel));
        assert.ok(v.tier<=n.tier);
        for(const k of ids(g.chain(p)))assert.ok(route.indexOf(k)<route.indexOf(n.id));
      }
      if(n.kind==='unit'){
        assert.ok(route.includes(n.d.from));
        assert.ok(g.race.defs[n.d.from].trains.includes(n.id));
        assert.ok(n.terms.includes(n.d.heroTitle)&&n.terms.includes(n.d.skill.name)&&n.terms.includes(n.d.advanced.name));
        assert.ok(!route.includes(n.d.advanced.branch+'2'));
      }
    }
    assert.deepEqual(kinds,{unit:12,building:11,age:2,study:4,resource:3,supply:1,hero:1});
  });
  test(g.race.name+' · the route alone satisfies actual training, building, upgrade and research checks',()=>{
    for(const n of g.nodes.values()){
      if(!n.tier)continue;
      const {s,p,building}=arena(i);
      p.res.fill(10000);p.cap=100;
      const start=snapshot(g,p,s);
      const bill=plan(g,n.id,start),sum=[0,0,0];
      assert.deepEqual(ids(bill.steps),ids(plan(g,n.id,snapshot(g)).steps));
      for(const step of bill.steps){
        const d=step.d;
        const error=step.kind==='study'?s.researchError(building(step.branch)):
          step.kind==='age'?s.upgradeError(building('base')):
          step.kind==='unit'?s.trainError(building(d.from),step.id):s._requirements(0,d);
        assert.equal(error,'',n.name+' / '+step.name+' / '+error);
        if(step.kind==='age')p.tier=step.tier;
        if(step.kind==='study')p.tech[step.branch]++;
        if(step.kind==='building')s._spawn(0,step.id,s._site({x:15,y:15},step.id),true);
        d.cost.forEach((v,k)=>sum[k]+=v);
      }
      assert.deepEqual(sum,bill.cost);
    }
  });
}

test('different production lines and extra buildings stay distinct across factions',()=>{
  assert.deepEqual(ids(graph(0).chain('vanguard')).slice(-2),['temple','vanguard']);
  assert.ok(!ids(graph(1).chain('shrine')).includes('temple'));
  const spirit=graph(2);
  assert.ok(['relic','temple','roost','tier3'].every(k=>ids(spirit.chain('sage')).includes(k)));
  assert.equal(spirit.nodes.get('heavy').tier,2);
  assert.equal(graph(3).nodes.get('heavy').tier,2);
  assert.equal(graph(0).nodes.get('heavy').tier,1);
  const g=graph(0);
  assert.deepEqual(plan(g,'avatar',snapshot(g)).cost,[1370,833,237]);
  assert.ok(!ids(g.chain('avatar')).includes('relic'));
  assert.ok(!ids(g.chain('avatar')).includes('shrine2'));
});

test('queued and completed projects, half time, exclusive choices and accounting reflect the local player',()=>{
  const {s,p,g,building}=arena(1);
  p.res.fill(10000);p.tier=2;
  for(const type of ['forge','shrine','relic'])s._spawn(0,type,s._site({x:16,y:16},type),true);
  const state=()=>snapshot(g,p,s),issue=(type,k)=>s.command(0,{type,ids:[building(k).id]});
  const count=()=>plan(g,'avatar',state());
  assert.deepEqual(ids(count().steps),['tier3','shrine1','avatar']);
  p.tech.forge=1;
  assert.equal(duration(g.nodes.get('shrine1'),state()),s.researchTime(0,'shrine'));
  assert.equal(issue('research','shrine'),'');
  assert.equal(issue('upgrade','base'),'');
  assert.deepEqual(ids(count().steps),['avatar']);
  assert.equal(state().pending.tier3,'升级中');
  for(let i=0;i<930;i++)s.step();
  assert.equal(state().built.tier3,1);assert.equal(p.tech.shrine,1);
  assert.equal(issue('research','forge'),'');
  assert.match(plan(g,'shrine2',state()).lock,/取消/);
  assert.equal(issue('cancel','forge'),'');
  assert.equal(plan(g,'shrine2',state()).lock,'');
  assert.equal(issue('research','forge'),'');
  for(let i=0;i<600;i++)s.step();
  assert.match(plan(g,'shrine2',state()).lock,/锁定/);
  assert.equal(count().lock,'');
  p.res=[7,999,0];
  const [gold,,special]=g.nodes.get('avatar').cost;
  assert.deepEqual(count().missing,[gold-7,0,special]);
  assert.equal(snapshot(graph(2),p,s).live,false);
  assert.equal(snapshot(graph(2),p,s).stock,null);
});

test('construction is already paid, duplicate producers and a destroyed prerequisite are handled independently',()=>{
  const {s,p,g}=arena(0);
  const here=()=>plan(g,'flyer',snapshot(g,p,s));
  assert.deepEqual(ids(here().steps),['temple','roost','flyer']);
  const b=s._spawn(0,'temple',{x:14,y:15},false);
  assert.deepEqual(ids(here().steps),['roost','flyer']);
  b.progress=1;
  s._spawn(0,'roost',{x:18,y:18},true);
  s._remove(b);
  assert.deepEqual(ids(here().steps),['flyer']);
  assert.deepEqual(here().cost,g.nodes.get('flyer').cost);
});
