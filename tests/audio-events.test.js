// Cues must carry snapshots: renderers may run after a unit was removed.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','conquest'])require('../src/'+f);
const maps=Terrain.scenarios();
const match=(index=0)=>new Sim({map:maps[index],conquest:true,fog:true,races:[0,2]});
const base=(s,t=0)=>s.get(s.players[t].base);
const cues=(s,key)=>s.events.filter(e=>e.cue===key);
const order=(s,u,type,what)=>s.command(u.team,{type,ids:[u.id],what});
const pos=e=>[e.x,e.y];

test('off-screen danger and promotion carry only owner data and honor the ten-second alarm interval',()=>{
  const s=match(),castle=base(s),foe=base(s,1);
  assert.equal(s.visible(0,foe.x,foe.y),false);
  s._damage(foe,castle,1);s._damage(foe,castle,1);
  assert.equal(s.events.length,1);
  const [alarm]=cues(s,'baseAttack');
  assert.deepEqual([alarm.team,alarm.side,alarm.unit,alarm.id,...pos(alarm)],[0,0,'base',castle.id,...pos(castle)]);
  assert.equal('source' in alarm,false);
  s.time=10;s._damage(foe,castle,1);
  assert.equal(cues(s,'baseAttack').length,2);
  const u=s.entities.find(e=>e.team===1&&e.type==='melee');
  s._xp(u,280);
  assert.equal(order(s,u,'promote'),'');
  assert.equal(order(s,u,'talent','ward'),'');
  s._damage(castle,u,1e5);
  assert.equal(s.get(u.id),undefined);
  for(const cue of ['promotable','promote','talent','heroDeath']){
    const [e]=cues(s,cue);
    assert.deepEqual([e.team,e.side,e.id,e.race,e.unit,e.hero,...pos(e)],[1,1,u.id,2,'melee',cue!=='promotable',...pos(u)]);
  }
  assert.equal(s.effects.at(-1).hero,true);
  assert.equal(s.effects.at(-1).material,'金');
});

test('only successful production emits ready, upgrade and research notifications preserve the existing metadata',()=>{
  const s=match(),b=base(s);
  s.players[0].res.fill(2000);
  assert.equal(order(s,b,'train','worker'),'');
  assert.equal(order(s,b,'cancel'),'');
  assert.equal(order(s,b,'train','worker'),'');
  for(let i=1;i<20*DATA.races[0].defs.worker.time;i++)s.step();
  assert.equal(cues(s,'train').length,0);
  s.step();
  const [e]=cues(s,'train');
  assert.equal(cues(s,'train').length,1);
  assert.deepEqual([e.team,e.unit,e.hero,e.text],[0,'worker',false,'']);
  assert.deepEqual(pos(e),pos(s.get(e.id)));
  s.get(e.id).x++;
  assert.notEqual(e.x,s.get(e.id).x);
  assert.equal(order(s,b,'upgrade'),'');
  b.queue[0].progress=1;s._produce(b);
  const [upgrade]=cues(s,'upgrade');
  assert.deepEqual([upgrade.id,upgrade.type,upgrade.level],[b.id,'upgrade',2]);
  const forge=s._spawn(0,'forge',{x:13,y:13},true);
  assert.equal(order(s,forge,'research'),'');
  forge.queue[0].progress=1;s._produce(forge);
  const [research]=cues(s,'research');
  assert.deepEqual([research.id,research.type,research.branch,research.level],[forge.id,'research','forge',1]);
});

test('a production burst cannot evict an unread warning and a finished building reports the site',()=>{
  const s=match(),b=base(s);
  s._damage(base(s,1),b,1);
  const worker=s.entities.find(e=>e.team===0&&e.type==='worker');
  const house=s._spawn(0,'house',{x:14,y:16});
  house.progress=.9999;
  Object.assign(worker,{x:13,y:16,order:{type:'build',target:house.id}});
  s._construct(worker);
  const [built]=cues(s,'build');
  assert.deepEqual([built.id,built.unit,...pos(built)],[house.id,'house',14,16]);
  s.time=.05;
  for(let i=0;i<30;i++)s._notice(0,'',{cue:'train'},worker);
  assert.equal(cues(s,'baseAttack').length,1);
  s.time=1;
  s._notice(0,'',{cue:'train'},worker);
  assert.equal(s.events.length,24);
});

test('manual and automatic casts are distinguishable, impact materials and signatures survive each hit',()=>{
  const s=match(),u=s._spawn(0,'melee',{x:20,y:20}),enemy=s._spawn(1,'ranged',{x:21,y:20});
  s._vision();
  assert.equal(order(s,u,'skill'),'');
  assert.equal(s.effects.at(-1).auto,false);
  u.guardTime=0;u.cd=0;
  assert.equal(s._cast(u,'skill',true),'');
  assert.equal(s.effects.at(-1).auto,true);
  u.guardTime=0;
  s._xp(u,280);s._promote(u);
  assert.equal(order(s,u,'advanced'),'');
  const cast=s.effects.find(f=>f.type==='advanced');
  assert.deepEqual([cast.hero,cast.unit,cast.auto],[true,'melee',false]);
  assert.equal(s.effects.find(f=>f.type==='signature').action,DATA.races[0].defs.melee.advanced.signature.action);
  for(const [victim,material] of [[enemy,'轻甲'],[u,'重甲'],[base(s,1),'建筑'],[s._spawn(0,'heavy',{x:17,y:20}),'机械']]){
    s._damage(victim===u?enemy:u,victim,1);
    assert.equal(s.effects.at(-1).material,material);
  }
});

test('defenders receive one contest alert, followed by a public ownership and score change',()=>{
  const s=match(),w=s.war,p=w.sites[0];
  const a=s._spawn(0,'melee',p),b=s._spawn(1,'melee',{x:p.x+1,y:p.y});
  p.owner=0;
  for(let i=0;i<3;i++)w.capture(p,[a,b]);
  assert.equal(cues(s,'contest').length,1);
  const e=cues(s,'contest')[0];
  assert.deepEqual([e.team,e.side,...pos(e)],[0,1,...pos(p)]);
  for(let i=0;i<45;i++)w.capture(p,[b]);
  assert.equal(cues(s,'contest').length,1);
  assert.deepEqual(cues(s,'capture').map(c=>[c.team,c.side,c.previous,c.type,c.id]),[[0,1,0,'objective',undefined],[1,1,0,'objective',undefined]]);
  s.time=100;w.sites[1].owner=1;w.score[1]=w.limit-61;
  w.economy([]);w.economy([]);
  assert.deepEqual(cues(s,'nearWin').map(c=>[c.team,c.side]),[[0,1],[1,1]]);
});

test('meteor and guardian events expose only the announced map landmarks',()=>{
  const s=match(5),w=s.war,forecast=pos(w.forecast);
  for(const time of [100,120,170,180,220,240]){
    s.tick=time*20;s.time=time;w.step();
  }
  for(const cue of ['terrainSoon','terrainStart','terrainEndSoon','terrainEnd']){
    const [e]=cues(s,cue);
    assert.deepEqual([e.kind,...pos(e)],['meteor',...forecast]);
  }
  assert.notDeepEqual(pos(w.forecast),forecast);
  for(const cue of ['bossSoon','boss'])assert.deepEqual(pos(cues(s,cue)[0]),pos(w.layout.boss));
  const camp=w.camps[0],guardian=s.get(camp.id);
  guardian.x+=1;
  s._damage(base(s,1),guardian,1e6);
  for(const e of cues(s,'wildSlain')){
    assert.deepEqual([e.side,e.kind,...pos(e)],[1,0,...pos(camp)]);
    assert.equal(e.id,undefined);
  }
  assert.equal(cues(s,'wildSlain').length,2);
});
test('Wild combat at the fog boundary uses the same visibility for pictures, sound and music heat',()=>{
  const s=match(),ally=base(s),other=base(s,1);
  const beast={id:99901,x:other.x,y:other.y,wild:true};
  s.byId.set(beast.id,beast);
  const fx={type:'strike',x:ally.x,y:ally.y,source:ally.id,target:beast.id};
  assert.equal(s.effectVisible(0,fx),false);
  assert.equal(s.effectVisible(0,{...fx,wild:true,source:beast.id,target:ally.id}),false);
  beast.x=ally.x;beast.y=ally.y;
  assert.equal(s.effectVisible(0,fx),true);
  assert.equal(s.effectVisible(0,{...fx,x:other.x,y:other.y}),false);
});
