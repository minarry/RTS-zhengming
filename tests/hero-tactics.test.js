'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai'])require('../src/'+f);

function field(race,type,foe=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:[race,foe],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const add=(type,x,y=24,team=0)=>{
    const u=s._spawn(team,type,{x,y},true);
    u.order={type:'hold'};u.attackCd=60;
    return u;
  };
  const h=add(type,24);s._xp(h,280);assert.equal(s._promote(h),'');
  const enemy=(k,x,y)=>add(k,x,y,1);
  const cast=()=>{assert.equal(s._cast(h,'advanced'),'');return s.tactics[0]};
  const strike=(a,t)=>s._strike(a,t,s._defs(a.team)[a.type]);
  const run=n=>{for(let i=0;i<n;i++)s.step()};
  return {s,h,add,enemy,cast,strike,run};
}

test('each path has a single positional E, shared by manual and automatic casts',()=>{
  for(const r of DATA.races)for(const p of ['forge','shrine']){
    const forms=Object.values(r.defs).filter(d=>d.advanced?.branch===p&&d.advanced.tactic);
    assert.equal(forms.length,1);
    const s=forms[0].advanced;
    assert.ok(s.desc.includes(s.tactic.desc)&&s.tactic.counter&&s.tactic.advice);
  }
  const {s,h,enemy}=field(0,'ranged');
  assert.ok(s._cast(h,'advanced'));assert.equal(s.tactics.length,0);
  enemy('heavy',29);enemy('ranged',29,25);
  h.autoE=true;s._autoCast(h);
  assert.equal(s.tactics[0].kind,'cross');
  assert.equal(s.tactics[0].x,29);
  assert.ok(s._cast(h,'advanced'));assert.equal(s.tactics.length,1);
  s._remove(h);assert.equal(s.tactics.length,0);
});

test('cover checks shooter and recipient at impact, blocks poison, leaves splash and skills intact',()=>{
  const {s,h,add,enemy,strike,cast}=field(0,'melee',1);
  const archer=enemy('ranged',29),ally=add('ranged',25);
  const f=cast();h.x=29;assert.equal(f.x,24);
  archer.x=27;strike(archer,ally);assert.equal(f.used,0);
  archer.x=29;const before=ally.hp;
  strike(archer,ally);assert.equal(ally.hp,before);assert.equal(f.used,1);
  strike(archer,ally);assert.ok(ally.hp<before);
  const worker=add('worker',26);strike(archer,worker);assert.ok(worker.hp<worker.maxHp);
  const another=add('melee',27);
  s._damage(archer,another,32);assert.ok(another.hp<another.maxHp);assert.equal(f.used,1);
  const poison=enemy('vanguard',30),guard=add('melee',28);
  strike(poison,guard);assert.equal(guard.burnTime,0);
  const src=enemy('heavy',29),target=add('melee',26),neighbor=add('melee',26.35);
  strike(src,target);
  assert.equal(target.hp,target.maxHp);
  assert.ok(neighbor.hp<neighbor.maxHp);
  for(let i=0;i<4;i++)strike(archer,add('melee',25));
  assert.equal(f.used,6);
  assert.ok(JSON.stringify(s.tactics));
});

test('flank checks distinct attackers, directions, two-second window and only the first cross per victim',()=>{
  const {s,h,add,enemy,cast,strike,run}=field(0,'ranged');
  const t=enemy('heavy',29),b=add('ranged',24,25),c=add('ranged',29,29);
  t.hp=t.maxHp=1200;
  const f=cast();
  strike(h,t);h.x=31;strike(h,t);assert.equal(f.used,0);
  h.attackCd=60;run(41);h.x=24;
  strike(b,t);strike(h,t);assert.equal(f.used,0);
  const cd=t.attackCd;
  strike(c,t);assert.equal(t.attackCd,cd+1.5);assert.equal(t.breakTime,4);
  strike(h,t);strike(c,t);assert.equal(f.used,1);
  const second=enemy('heavy',30);h.x=26;c.x=34;c.y=24;
  strike(h,second);strike(c,second);assert.equal(f.used,2);
  second.x=36;assert.equal(f.x,29);
});

test('hunt refreshes at most three melee attacks on each of two enemy fighter kills',()=>{
  const {s,h,add,enemy,cast}=field(1,'melee');
  const pack=[h,...[25,26,27].map(x=>add('melee',x))],bow=add('ranged',26),far=add('melee',30);
  const f=cast(),kill=(k,x)=>s._damage(bow,enemy(k,x),9999);
  kill('worker',26);kill('melee',30);assert.equal(f.used,0);
  for(let i=0;i<3;i++){
    for(const u of pack)u.attackCd=1;
    kill('melee',27);
    assert.equal(pack.filter(u=>!u.attackCd).length,i===2?0:3);
    assert.ok(bow.attackCd&&far.attackCd);
  }
  assert.equal(f.used,2);
});

test('sand has a real 1.5s warning, checks fog, flight and position, then resumes the saved order',()=>{
  const {s,h,enemy,cast,run}=field(1,'seeker');
  const center=enemy('heavy',30),air=enemy('flyer',31),worker=enemy('worker',30,25);
  const hidden=enemy('heavy',30,26),flee=enemy('melee',31,25),late=enemy('melee',34);
  h.order={type:'attack',target:center.id};
  const f=cast();assert.equal(f.x,30);
  s.visible=(team,x,y)=>y!==26;
  run(29);assert.equal(center.rootTime,0);
  flee.x=34;late.x=31;run(1);
  assert.deepEqual([center,air,worker,hidden,flee,late].map(u=>u.rootTime),[1.6,0,0,0,0,1.6]);
  assert.equal(s.tactics.length,0);assert.equal(s.moveSpeed(center),0);
  assert.match(Affinity.status(center),/定身/);
  center.order={type:'move',x:25,y:24};const x=center.x;
  run(31);assert.equal(center.x,x);assert.equal(center.order.type,'move');
  run(1);assert.ok(center.x<x);
});

test('a fixed mirror saves one ally from lethal damage without a false death or doubled mitigation',()=>{
  const {s,h,add,enemy,cast}=field(2,'vanguard');
  const t=add('melee',25),foe=enemy('melee',26);
  t.hp=10;const f=cast();t.hp=15;
  const hp=h.hp;
  assert.equal(s._damage(foe,t,200),11);
  assert.equal(t.hp,15);assert.equal(h.hp,hp-11);assert.equal(f.used,1);
  assert.equal(t.guard,.8);assert.equal(s.players[1].kills,0);
  s._damage(foe,t,500);assert.equal(s.players[1].kills,1);
  assert.equal(s.get(t.id),undefined);
});
test('mirror between two heroes applies permanent protection only once',()=>{
  const {s,h,add,enemy,cast}=field(2,'vanguard');
  const ally=add('melee',25),foe=enemy('melee',26);
  s.players[0].tier=2;
  s._xp(ally,280);assert.equal(s._promote(ally),'');
  ally.hp=10;const f=cast();ally.hp=15;
  const hp=h.hp;
  assert.equal(s._damage(foe,ally,200),15);
  assert.equal(h.hp,hp-15);assert.equal(ally.hp,15);assert.equal(f.used,1);
});
test('mirror cannot redirect if hero left the field or cannot survive',()=>{
  const {s,h,add,enemy,cast}=field(2,'vanguard');
  const a=add('melee',25),b=add('melee',26),foe=enemy('melee',27);
  a.hp=1;cast();h.x=30;
  s._damage(foe,a,999);assert.equal(a.hp,0);
  h.x=24;h.hp=21;b.hp=30;
  s._damage(foe,b,999);assert.equal(b.hp,0);assert.equal(h.hp,21);
});

test('dream snapshots after initial healing, checks the instant of return and never revives casualties',()=>{
  const {s,h,add,enemy,cast,run}=field(2,'seeker');
  const ally=add('heavy',25),leave=add('heavy',26),fallen=add('melee',27),foe=enemy('melee',28);
  h.hp-=80;cast();
  const baseline=h.hp;
  h.hp-=40;h.lastHurt=0;
  for(const a of [ally,leave]){a.hp-=100;a.lastHurt=0;a.x=32}
  const late=add('melee',25,25);late.hp-=50;late.lastHurt=0;
  s._damage(foe,fallen,999);
  run(59);assert.equal(h.hp,baseline-40);
  ally.x=25;run(1);
  assert.equal(h.hp,baseline);assert.equal(ally.hp,ally.maxHp-20);
  assert.equal(leave.hp,leave.maxHp-100);assert.equal(late.hp,late.maxHp-50);
  assert.equal(fallen.hp,0);assert.equal(s.tactics.length,0);
});

test('echo uses only combat deaths in the last three seconds and the next four, without spawning units',()=>{
  const {s,h,add,enemy,cast,run}=field(3,'melee');
  const t=enemy('heavy',26);t.hp=t.maxHp=1500;
  const kill=(key='melee')=>s._damage(t,add(key,25),9999);
  kill();run(1);kill();run(60);
  kill('worker');s._remove(add('melee',25));
  const f=cast();assert.equal(f.used,1);
  const hp=t.hp,pop=s.players[0].pop,lost=s.players[0].lost;
  run(15);assert.equal(t.hp,hp);
  run(1);assert.ok(t.hp<hp);assert.equal(s.players[0].pop,pop);assert.equal(s.players[0].lost,lost);
  kill();kill();kill();assert.equal(f.used,3);
  t.x=32;const before=t.hp;run(16);assert.equal(t.hp,before);
  assert.equal(s.tactics.length,0);assert.equal(h.hero,true);
});
test('echo resolves its last possible shot on expiry but respects fog and caster death',()=>{
  for(const mode of ['last','fog','dead']){
    const {s,h,add,enemy,cast,run}=field(3,'melee');
    const t=enemy('heavy',26);
    cast();run(80);
    s._damage(t,add('melee',25),9999);
    if(mode==='fog')s.visible=()=>false;
    if(mode==='dead')s._remove(h);
    const hp=t.hp;run(16);assert.equal(s.tactics.length,0);
    assert.equal(t.hp<hp,mode==='last');
  }
});

test('ferry requires crossing the edge below half HP, once per fighter, and clears slow',()=>{
  const {s,h,add,enemy,cast,run}=field(3,'ranged');
  enemy('heavy',26);
  const a=add('heavy',27),b=add('melee',30),w=add('worker',25);
  const f=cast();a.hp=b.hp=w.hp=10;a.slowTime=3;
  run(1);assert.equal(f.used,0);
  a.x=w.x=29;run(1);assert.equal(a.hp,55);assert.equal(a.slowTime,0);assert.equal(b.hp,10);assert.equal(w.hp,10);
  a.x=b.x=27;run(1);a.x=b.x=29;run(1);assert.equal(a.hp,55);assert.equal(b.hp,55);
  assert.equal(f.used,2);s._remove(h);assert.equal(s.tactics.length,0);
});
test('sand can be cleansed before expiry by the human front-line order',()=>{
  const {s,h,enemy,cast,run}=field(1,'seeker');
  const tank=enemy('melee',29);
  s._xp(tank,280);assert.equal(s._promote(tank),'');
  h.order={type:'attack',target:tank.id};cast();run(30);
  assert.ok(tank.rootTime>0);
  assert.equal(s._cast(tank,'advanced'),'');
  assert.equal(tank.rootTime,0);assert.ok(s.moveSpeed(tank)>0);
});
test('a hard opponent only steps away from a visible warning and uses an ordinary movement command',()=>{
  const {s,h,enemy,cast}=field(1,'seeker');
  const tank=enemy('melee',29),edge=enemy('melee',31),air=enemy('flyer',30);
  h.order={type:'attack',target:tank.id};cast();
  const bot=new Bot(s,1,2);
  bot.army=[tank,edge,air];
  s.visible=()=>false;bot.fieldMovement();assert.equal(edge.order.type,'hold');
  s.visible=()=>true;bot.fieldMovement();
  assert.equal(edge.order.type,'move');assert.equal(air.order.type,'hold');
  assert.ok(edge.order.x>31.5);assert.equal(edge.x,31);
});
test('automatic crossfire can start a real one-target flank without overriding a manual order',()=>{
  const {s,h,enemy,add}=field(0,'ranged');
  const t=enemy('heavy',29);
  h.autoE=true;s._autoCast(h);
  assert.equal(s.tactics.length,0);
  add('ranged',33);
  s._autoCast(h);
  assert.equal(s.tactics[0].x,t.x);
  h.advancedCd=0;
  const chosen=enemy('melee',24,30);
  h.order={type:'attack',target:chosen.id};
  assert.equal(s._cast(h,'advanced'),'');
  assert.equal(s.tactics[0].y,30);assert.equal(s.tactics.length,1);
});
test('contact delay is bounded, never affects manual E and recent losses cancel it immediately',()=>{
  const {s,h,enemy,add,run}=field(3,'melee');
  const t=enemy('heavy',26),bot=new Bot(s,0,2);bot.army=[h];
  const wait=()=>bot.waitForContact(h,s._defs(0).melee.advanced,[t]);
  assert.equal(wait(),true);run(50);assert.equal(wait(),false);
  run(40);assert.equal(wait(),true);
  s._damage(t,add('melee',25),999);
  assert.equal(wait(),false);
  assert.equal(s._cast(h,'advanced'),'');
  assert.equal(s.tactics[0].shots.length,1);
});
