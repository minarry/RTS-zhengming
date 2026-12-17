'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai'])require('../src/'+f);
const d=DATA.races[2].defs.ranged;
function play(team=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:team?[0,2]:[2,0],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const add=(type,x,y=24,t=team)=>{
    const u=s._spawn(t,type,{x,y},true);
    u.order={type:'hold'};u.attackCd=150;return u;
  };
  const foe=(x,y=24,type='melee')=>add(type,x,y,1-team);
  const h=add('ranged',24);
  const order=(type,t)=>s.command(team,{type,ids:[h.id],target:t?.id});
  const hero=()=>{s._xp(h,280);assert.equal(order('promote'),'')};
  const step=(n=1)=>{for(let i=0;i<n;i++)s.step()};
  const aim=t=>assert.equal(order('attack',t),'');
  const cast=t=>{aim(t);assert.equal(order('advanced'),'');assert.equal(order('hold'),'')};
  const hit=t=>{aim(t);h.attackCd=0;step();h.attackCd=150};
  return {s,add,foe,h,hero,step,aim,cast,hit,order,team};
}

test('ordinary moon returns towards the shooter, never bouncing through fog or onto a machine',()=>{
  for(const team of [0,1]){
    const {s,h,foe,hit,order}=play(team);
    const t=foe(30),side=foe(30,25.3),line=foe(27.5),machine=foe(29,24,'heavy');
    hit(t);assert.ok(line.hp<line.maxHp);assert.equal(side.hp,side.maxHp);
    assert.equal(machine.hp,machine.maxHp);assert.ok(order('attack',machine));
    const hp=line.hp;
    s.visible=(p,x,y)=>x!==line.x;
    hit(t);assert.equal(line.hp,hp);assert.ok(side.hp<side.maxHp);
    const old=side.hp;s.visible=(p,x,y)=>x===t.x&&y===t.y;
    hit(t);assert.equal(side.hp,old);assert.equal(line.hp,hp);assert.equal(t.mindHits,0);assert.ok(t.mindLock>0);
    assert.equal(h.hero,false);
  }
});

test('the nearest return target wins ties on the segment, and resonance multiplies only secondary damage',()=>{
  for(const rank of [0,2]){
    const {s,foe,hit,team}=play();
    s.players[team].tech.shrine=rank;
    // Use unarmoured-by-neighbours targets so the shield wall cannot mask resonance.
    const targets=[30,28.5,27.4,30.85].map(x=>foe(x,24,'ranged'));
    const [t,a,b,c]=targets;
    hit(t);assert.equal(t.maxHp-t.hp,14);assert.equal(a.maxHp-a.hp,rank?10:6);
    assert.equal(b.hp,b.maxHp);assert.equal(c.hp,c.maxHp);
  }
});

test('Q is still water against machinery, the blast alone can target buildings and hitting only a worker cannot start the sweep',()=>{
  const {s,h,hero,foe,order,team}=play();
  const machine=foe(27,24,'heavy');assert.equal(order('skill'),'');
  assert.equal(machine.maxHp-machine.hp,20);
  s._remove(machine);s._cleanup();hero();
  const worker=foe(29,24,'worker');assert.equal(order('advanced'),'');
  assert.equal(s.moons[team],null);assert.ok(worker.hp<worker.maxHp);
  const {s:b,hero:raise,foe:enemy,order:command}=play();
  raise();const tower=enemy(30,24,'tower');
  assert.equal(command('advanced'),'');assert.equal(tower.maxHp-tower.hp,19);
  assert.equal(b.moons[0],null);assert.ok(h.advancedCd>0);
});

test('the first blast and return are 30 ticks apart, refresh slows and never double-damage a first victim',()=>{
  for(const team of [0,1]){
    const {s,add,hero,foe,cast,step}=play(team);
    const rear=foe(30),front=foe(27),friend=add('melee',25.5);
    hero();cast(rear);
    const hp=rear.hp;
    assert.equal(rear.maxHp-hp,38);assert.equal(rear.slowTime,2);
    assert.equal(s.moons[team].until,1.5);
    step(29);assert.equal(front.hp,front.maxHp);
    step();assert.equal(s.moons[team],null);assert.equal(front.maxHp-front.hp,14);
    assert.equal(front.slowTime,3.5);assert.equal(rear.slowTime,3.5);assert.equal(rear.hp,hp);
    assert.equal(front.elementMarks.水.hits,1);assert.equal(rear.elementMarks.水.hits,1);
    const event=s.effects.find(x=>x.label==='回月');assert.equal(event.count,2);
    assert.equal(event.extra,1);assert.equal(event.link,friend.id);
    step(70);assert.equal(front.slowTime,0);assert.equal(rear.slowTime,0);
  }
});

test('the line samples current positions, limits to the three nearest visible enemies and includes the one-tile edge',()=>{
  const {s,add,hero,foe,cast,step}=play();
  const rear=foe(30),edge=foe(27.9,25),c=foe(26),far=foe(25),escape=foe(27,22.99);
  const worker=foe(29,24,'worker');
  add('melee',25.5,23.1);hero();cast(rear);
  step(30);
  for(const a of [rear,edge,c])assert.equal(a.slowTime,3.5);
  for(const a of [far,escape])assert.equal(a.slowTime,0);
  assert.equal(s.effects.find(x=>x.label==='回月').count,3);
  assert.ok(worker.slowTime<1);
});

test('move the caster to rotate the return with a real move command',()=>{
  const result=[];
  for(const move of [false,true]){
    const {s,h,hero,foe,cast,add,step}=play();
    const t=foe(30),a=foe(26.5,25.8);
    add('melee',28,24.8);hero();cast(t);
    if(move)assert.equal(s.command(0,{type:'move',ids:[h.id],x:24,y:27}),'');
    step(30);result.push([a.slowTime>0,a.hp<a.maxHp]);
  }
  assert.deepEqual(result,[[false,false],[true,true]]);
});

test('an ordinary ally must still be on the lane at resolution. Workers, heroes and planes cannot act as relays',()=>{
  const {s,add,hero,foe,cast,step}=play();
  const rear=foe(30),front=foe(27),ally=add('melee',26),captain=add('heavy',25);
  s.players[0].tier=2;s._xp(captain,280);assert.equal(s._promote(captain),'');
  add('flyer',28);add('worker',26.5,24.9);hero();cast(rear);step(29);
  ally.y=27;step();assert.equal(front.hp,front.maxHp);assert.equal(front.slowTime,3.5);
  assert.equal(s.effects.find(x=>x.label==='回月').link,0);
});

test('counterplay by leaving, dropping sight, killing the caster, or forcing her beyond nine tiles',()=>{
  for(const solution of ['side','hide','kill','far','edge']){
    const {s,h,add,hero,foe,cast,step}=play();
    const rear=foe(30),front=foe(27);
    add('melee',26);hero();cast(rear);step(29);
    if(solution==='side')front.y=26;
    if(solution==='hide')s.visible=(p,x,y)=>x!==front.x;
    if(solution==='kill')s._remove(h);
    if(solution==='far')h.x=20.99;
    if(solution==='edge')h.x=21;
    step();assert.equal(s.moons[0],null);
    assert.equal(front.slowTime>0,solution==='edge');
    assert.equal(front.hp<front.maxHp,solution==='edge');
  }
});

test('a lethal first hit still launches the return from its impact point, with no repeats on reload',()=>{
  const {s,h,add,hero,foe,cast,step,order}=play();
  const rear=foe(30),front=foe(27);rear.hp=3;
  add('ranged',25);hero();cast(rear);
  assert.ok(rear.hp<=0);assert.equal(s.moons[0].x,30);assert.ok(order('advanced'));
  step(30);assert.ok(front.hp<front.maxHp);const hp=front.hp;
  step(20);assert.equal(front.hp,hp);assert.equal(s.moons[0],null);assert.ok(h.advancedCd>0);
});

test('auto E values the second rank, respects explicit aim, and uses only visible lanes',()=>{
  for(const mode of ['auto','manual','hidden']){
    const {s,h,add,hero,foe,aim}=play();
    const first=foe(27),rear=foe(30);add('melee',26);hero();
    if(mode==='manual')aim(first);
    if(mode==='hidden')s.visible=(p,x,y)=>x!==first.x;
    const error=s._cast(h,'advanced',true);
    if(mode==='auto'){assert.equal(error,'');assert.equal(s.moons[0].x,rear.x)}
    else{assert.ok(error);assert.equal(s.moons[0],null)}
  }
});

test('bot sidesteps only a visible warning and with time and room for a legitimate move',()=>{
  for(const hide of [false,true]){
    const {s,h,hero,foe,cast}=play();
    const front=foe(27,24,'ranged'),rear=foe(30);
    hero();cast(rear);
    const bot=new Bot(s,1,2);bot.army=[front];
    if(hide)s.visible=(p,x,y)=>x!==h.x;
    bot.dodgeMoon(s.moons[0]);
    assert.equal(front.order.type,hide?'hold':'move');
  }
});
