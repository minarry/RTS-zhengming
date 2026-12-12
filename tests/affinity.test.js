'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai']) require('../src/'+f);
const A=Affinity;
function field(a=0,b=1){
  const map=Terrain.maps()[0];
  map.tiles.fill(0);map.nodes=[];
  const s=new Sim({map,races:[a,b],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  return s;
}
const unit=(s,type,x=20,y=20,team=0)=>s._spawn(team,type,{x,y},true);
const enemy=(s,x=21,y=20,type='melee')=>unit(s,type,x,y,1);
const order=(s,what,...units)=>s.command(0,{type:'autocast',what,ids:units.map(u=>u.id)});
function run(s,n){while(n-->0)s.step()}
function strike(s,u,t){
  const before=t.hp;
  s._strike(u,t,A.unit(u));
  return before-t.hp;
}
test('all 48 troops have one basic damage type; active damage splits preserve totals',()=>{
  let count=0,mixed=0;
  for(const r of DATA.races){
    const available=new Set();
    for(const d of Object.values(r.defs)){
      if(d.building){
        assert(d.category==='建筑' && d.immune);
      }else{
        count++;
        assert(['普通','机械','灵体'].includes(d.category));
        assert.equal(d.element!==null,d.category==='灵体');
        if(d.category==='普通')assert(['轻甲','重甲'].includes(d.armor));
        available.add(d.basic.mental?'精神':d.basic.physical?'物理':'元素');
      }
      if(!d.damage)continue;
      assert.equal(d.basic.physical+d.basic.elemental+d.basic.mental,1);
      for(const s of [d.skill,d.advanced]){
        if(!s || ['mend','heal','aegis','guard','fury'].includes(s.kind))continue;
        const p=s.parts;
        assert.equal(p.physical+p.elemental+p.mental,s.power,s.name);
        if(p.elemental)assert(A.elements.includes(p.element));
        if([p.physical,p.mental,p.elemental].filter(Boolean).length>1)mixed++;
      }
    }
    assert.equal(available.size,3);
  }
  assert.equal(count,48);
  assert(mixed>=20);
});
test('light and heavy defenses favor different counters and do not reduce mental damage',()=>{
  const [light,heavy]=[DATA.races[0].defs.ranged,DATA.races[0].defs.melee];
  assert.equal(A.amount(A.profile(100),light),85);
  assert.equal(A.amount(A.profile(100),heavy),100);
  assert.equal(A.amount(A.profile(100,'火',100),light),100);
  assert.equal(A.amount(A.profile(100,'火',100),heavy),85);
  for(const d of [light,heavy])assert.equal(A.amount(A.profile(100,null,0,100),d),100);
});
test('all elemental channels belong to the same unit; only spirits resist and ignore matching stacks',()=>{
  const list=DATA.races.flatMap(r=>Object.values(r.defs));
  for(const d of list){
    const types=new Set([d.basic,d.skill?.parts,d.advanced?.parts].filter(p=>p?.elemental).map(p=>p.element));
    assert.deepEqual([...types],d.attackElement?[d.attackElement]:[],d.name);
    if(d.category==='灵体')assert.equal(d.basic.element,d.element,d.name);
    if(!d.building&&d.category!=='灵体'&&d.attackElement)assert(A.canStack(d.attackElement,d),d.name);
  }
  for(const k of ['金','木','水','火','土']){
    const d=list.find(t=>t.element===k);
    for(const el of A.elements){
      assert.equal(A.amount(A.profile(100,el,100),d),k===el?70:100);
      assert.equal(A.canStack(el,d),k!==el);
    }
    const phys=k==='水'?100:['金','土'].includes(k)?80:120;
    assert.equal(A.amount(A.profile(100),d),phys);
    assert.equal(A.amount(A.profile(100,null,0,100),d),200-phys);
  }
});
test('main and secondary hits calculate defense per victim; buildings and wild attacks use types',()=>{
  const s=field(),ship=unit(s,'flyer'),red=enemy(s),ox=enemy(s,22,20,'heavy'),house=enemy(s,22,21,'house');
  assert.equal(strike(s,ship,red),Math.round(19*.85));
  assert.equal(ox.maxHp-ox.hp,Math.round(19*.35));
  assert.equal(house.maxHp-house.hp,Math.round(19*.35));
  const before=red.hp;
  assert.equal(s._cast(ship,'skill'),'');
  assert.equal(before-red.hp,24);
  const t=unit(s,'tower',18);
  assert.equal(strike(s,t,red),Math.round(27*.85));
  const w=s.spawnWild({x:20,y:23});
  assert.equal(strike(s,ship,w),19);
});
test('preview and simulation include all siege bonuses and building elemental resistance',()=>{
  for(const [race,type,bonus] of [[0,'heavy',80],[0,'titan',90],[0,'avatar',55],[1,'sage',60],[3,'heavy',60]]){
    const s=field(race,2),u=unit(s,type),house=enemy(s,21,20,'house');
    const a=A.unit(u),b=A.unit(house);
    assert.equal(A.specialty(a,b),bonus);
    assert.equal(A.specialty(a,DATA.races[2].defs.melee),0);
    const estimate=A.amount(a.basic,b)*a.damage*(1+A.specialty(a,b)/100);
    assert.equal(strike(s,u,house),Math.round(estimate));
    assert.equal(A.primary(a,b),type==='avatar'?32:bonus);
  }
});
test('mechanical and building immunity skips attack orders, damage, control, no-target cooldown and on-hit healing',()=>{
  const s=field(3,0),judge=unit(s,'sage'),caster=unit(s,'warden'),drain=unit(s,'melee');
  const machine=enemy(s,21,20,'heavy'),tower=enemy(s,22,20,'tower');
  for(const t of [machine,tower]){
    assert(!s._canHit(caster,t));
    assert.match(s.command(0,{type:'attack',ids:[caster.id],target:t.id}),/免疫/);
    assert.equal(strike(s,caster,t),0);
    assert.equal(s._hit(judge,t,A.basic('精神'),100),0);
    assert.equal(t.hp,t.maxHp);
    assert.equal(t.mindHits,0);
    assert.equal(t.hexTime,0);
    assert.equal(t.lastHurt,-999);
  }
  drain.hp=30;
  assert.notEqual(s._cast(drain,'skill'),'');
  assert.equal(drain.hp,30);
  assert.equal(drain.cd,0);
  assert.notEqual(s._cast(judge,'skill'),'');
  assert.equal(judge.cd,0);
  const victim=enemy(s,23);
  victim.hp=20;
  order(s,'qOn',judge);
  s._autoCast(judge);
  assert.equal(victim.hp,0);
  assert(judge.cd>0);
});
test('mixed hits remove only the mental part, apply guard once and consume one stack',()=>{
  const s=field(1,0),a=unit(s,'seeker'),machine=enemy(s,21,20,'heavy'),ordinary=enemy(s,22,20,'melee');
  // 穿心 = 10 physical + 14 earth + 10 mental
  machine.guard=.4;machine.guardTime=1;
  assert.equal(s._cast(a,'skill'),'');
  assert.equal(machine.maxHp-machine.hp,Math.round((10*.9+14*1.15)*.6));
  assert.equal(machine.mindHits,0);
  s._remove(machine);a.cd=0;
  s._cast(a,'skill');
  assert.equal(ordinary.maxHp-ordinary.hp,Math.round(10+14*.85+10));
  assert.equal(ordinary.mindHits,1);
});
test('mental hits share a rolling window, delay one attack, slow and respect recovery',()=>{
  const s=field(),a=unit(s,'mage'),b=unit(s,'mage'),t=enemy(s);
  const tick=n=>{while(n--)s._status(t)};
  t.hp=t.maxHp=1000;
  strike(s,a,t);tick(80);
  assert.equal(t.mindHits,0);
  strike(s,a,t);tick(70);strike(s,b,t);tick(70);
  assert.equal(t.mindHits,2);
  t.attackCd=.25;
  strike(s,a,t);
  assert.equal(t.attackCd,.85);
  assert.equal(t.slowTime,2);
  assert.equal(t.mindHits,0);
  strike(s,b,t);
  assert.equal(t.mindHits,0);
  tick(60);
  strike(s,a,t);
  assert.equal(t.mindHits,1);
});
test('elements track separate rolling windows per victim, with no area pulse or chain',()=>{
  const s=field(),a=unit(s,'sage'),b=unit(s,'sage'),t=enemy(s),side=enemy(s,21.5);
  const earth=A.basic('土'),water=A.basic('水');
  const tick=n=>{while(n--)s._status(t)};
  s._hit(a,t,earth,1);
  tick(80);
  assert.equal(t.elementMarks,null);
  s._hit(a,t,earth,1);tick(79);
  s._hit(a,t,water,1);s._hit(b,t,earth,1);tick(79);
  assert.equal(t.elementMarks.土.hits,2);
  assert.equal(t.elementMarks.水.hits,1);
  assert.match(A.status(t),/土 2\/3/);
  s._hit(a,t,earth,1);
  assert.equal(t.slowTime,2);assert.equal(side.slowTime,0);assert.equal(side.elementMarks,null);
  assert.equal(t.elementMarks.土.hits,0);assert.match(A.status(t),/沉重/);
  s._hit(a,t,water,1);s._hit(a,t,water,1);
  assert.equal(t.hexTime,2);
  tick(59);s._hit(b,t,earth,1);assert.equal(t.elementMarks.土.hits,0);
  tick(1);s._hit(b,t,earth,1);assert.equal(t.elementMarks.土.hits,1);
});
test('same-element spirits reduce only matching damage, still accumulating mental hits and other elements',()=>{
  const s=field(0,2),a=unit(s,'seeker'),t=enemy(s),machine=enemy(s,21,21,'sage'),base=enemy(s,21,22,'tower');
  t.hp=t.maxHp=1000;
  const mixed=A.profile(30,'金',10,10);
  for(let i=0;i<3;i++){
    s._hit(a,t,mixed);s._hit(a,machine,mixed);s._hit(a,base,mixed);
  }
  assert.equal(t.hp,1000-3*(8+7+12));
  assert.equal(t.elementMarks,null);assert.equal(t.breakTime,0);assert.equal(t.mindLock,3);
  s._hit(a,t,A.basic('木'),1);assert.equal(t.elementMarks.木.hits,1);
  assert.equal(machine.breakTime,3);assert.equal(machine.mindHits,0);
  assert.equal(base.elementMarks,null);assert.equal(base.mindHits,0);
  assert.match(A.trigger(mixed,A.unit(t)),/免叠.*精神/);
});
test('metal amplifies only subsequent physical damage and wood weakens main and secondary attacks',()=>{
  const s=field(1,0),a=unit(s,'ranged'),side=unit(s,'heavy',20,21),t=enemy(s,21,20,'flyer');
  for(let i=0;i<3;i++)s._hit(a,t,A.basic('金'),1);
  assert.equal(t.breakTime,3);
  assert.equal(s._hit(a,t,A.profile(40,'水',20)),Math.round(20*.9*1.2+20*1.15));
  for(let i=0;i<3;i++)strike(s,a,t);
  assert.equal(t.weakTime,3);
  const hp=side.hp;
  assert.equal(strike(s,t,a),Math.round(t.damage*.8));
  assert.equal(hp-side.hp,Math.round(t.damage*.8*.35));
  for(let i=0;i<60;i++)s._status(t);
  assert.equal(t.breakTime,0);assert.equal(t.weakTime,0);
  assert.equal(strike(s,t,a),t.damage);
});
test('ignition ticks do not build stacks, outlive the caster and retain their element',()=>{
  const s=field(1,2),a=unit(s,'mage'),t=enemy(s,21,20,'worker'),immune=enemy(s,22,20,'avatar');
  for(let i=0;i<3;i++){strike(s,a,t);strike(s,a,immune)}
  assert.equal(t.burnPower,4);assert.equal(immune.burnPower,3);
  assert.equal(immune.elementMarks,null);
  const hp=t.hp,other=immune.hp;s._remove(a);
  for(let i=0;i<60;i++){s.tick++;s._status(t);s._status(immune)}
  assert.equal(hp-t.hp,12);assert.equal(other-immune.hp,6);
  assert.equal(t.elementMarks,null);assert.equal(immune.elementMarks,null);
  const hydra=unit(s,'avatar'),whale=enemy(s,21,22,'flyer');
  strike(s,hydra,whale);
  assert.equal(whale.elementMarks,null);assert.equal(whale.burns[0].element,'水');
  const before=whale.hp;
  for(let i=0;i<20;i++){s.tick++;s._status(whale)}
  assert.equal(before-whale.hp,Math.round(5*.7));
});
test('basic, skill, secondary and guardian hits share the same counter rules',()=>{
  const s=field(0,1),a=unit(s,'seeker'),t=enemy(s),side=enemy(s,22);
  strike(s,a,t);
  assert.equal(s._cast(a,'skill'),'');
  assert.equal(t.elementMarks.金.hits,2);
  a.hero=true;assert.equal(s._cast(a,'advanced'),'');
  assert.equal(t.breakTime,3);assert.equal(t.mindHits,1);
  assert.equal(side.elementMarks.金.hits,1);assert.equal(side.mindHits,1);
  const w=s.spawnWild({x:19,y:20},2);
  for(let i=0;i<3;i++)s._hit(a,w,A.basic('水'),1);
  assert.equal(w.elementMarks,null);
  for(let i=0;i<3;i++){w.attackCd=0;s._guardCamp(w)}
  assert.equal(a.hexTime,2);
});
test('autocast orders respect team, class, cooldown, silence and independent hero opt-in',()=>{
  const s=field(),a=unit(s,'ranged'),b=unit(s,'ranged',19),t=enemy(s),base=s.get(s.players[0].base);
  assert.notEqual(order(s,'bad',a),'');
  assert.notEqual(order(s,'qOn',base),'');
  assert.equal(order(s,'eOn',a,b,t),'');
  assert(!a.autoQ && b.autoE && !t.autoE);
  s._autoCast(a);
  assert.equal(t.hp,t.maxHp);
  assert.equal(order(s,'qOn',a),'');
  a.silenceTime=.6;
  run(s,5);
  assert.equal(a.cd,0);
  run(s,15);
  assert(a.cd>0);
  assert.equal(a.advancedCd,0);
  assert.equal(order(s,'qOff',a),'');
  assert(!a.autoQ && a.autoE);
  {s._xp(a,280);assert.equal(s.command(0,{type:"promote",ids:[a.id]}),"");}
  enemy(s,22,20);
  s._autoCast(a);
  assert(a.advancedCd>0);
});
test('automated blast seeks clusters, respects focus, will not pull an idle guardian or shoot through fog',()=>{
  const s=field(),a=unit(s,'sage'),near=enemy(s),far=enemy(s,25),side=enemy(s,25,21);
  order(s,'qOn',a);
  s._autoCast(a);
  assert.equal(near.hp,near.maxHp);
  assert.equal(far.hp,far.maxHp-34);
  assert.equal(side.hp,side.maxHp-34);
  a.cd=0;
  s.command(0,{type:'attack',target:near.id,ids:[a.id]});
  s._autoCast(a);
  assert.equal(near.hp,near.maxHp-34);
  s.fog=true;s.sight[0].fill(0);a.cd=0;
  s._autoCast(a);
  assert.equal(a.cd,0);
  s.fog=false;
  for(const t of [near,far,side])s._remove(t);
  const w=s.spawnWild({x:21,y:20});
  s._autoCast(a);
  assert.equal(w.hp,w.maxHp);
  s.command(0,{type:'attack',target:w.id,ids:[a.id]});
  s._autoCast(a);
  assert.equal(w.hp,w.maxHp-Math.round(12+24*.85));
});
test('automatic triage waits for meaningful injuries, respects manual casts and does not cancel movement',()=>{
  const s=field(),a=unit(s,'mage'),soldier=unit(s,'melee',21),worker=unit(s,'worker'),tower=unit(s,'tower',22);
  order(s,'qOn',worker,a);
  a.order={type:'move',x:14,y:12};
  soldier.hp--;tower.hp--;
  s._autoCast(a);s._autoCast(worker);
  assert(!a.cd&&!worker.cd);
  assert.equal(s.command(0,{type:'skill',ids:[a.id]}),'');
  assert.equal(soldier.hp,soldier.maxHp);
  a.cd=0;soldier.hp-=30;tower.hp-=70;
  s._autoCast(a);s._autoCast(worker);
  assert.equal(A.unit(a).skill.power,22);
  assert.equal(soldier.hp,soldier.maxHp-30+22);
  assert.equal(tower.hp,tower.maxHp-16);
  assert.equal(a.order.type,'move');
});
test('three gold shots stack across archers, while a gold spirit resists all three',()=>{
  for(const [race,role,damage] of [[1,'heavy',22],[2,'melee',18]]){
    const s=field(0,race),foe=enemy(s,23,20,role);
    for(let i=0;i<3;i++){
      const archer=unit(s,'ranged',20,19+i);
      order(s,'qOn',archer);
      s._autoCast(archer);
      assert.equal(foe.maxHp-foe.hp,(i+1)*damage);
      assert.equal(foe.breakTime,i===2&&race===1?3:0);
    }
    if(race===2)assert.equal(foe.elementMarks,null);
  }
});
test('red-tail execution waits for less than 40%, then doubles both damage components once',()=>{
  const s=field(1,0),beast=unit(s,'melee'),foe=enemy(s);
  order(s,'qOn',beast);
  foe.hp=foe.maxHp*.4;
  const before=foe.hp;
  s._autoCast(beast);
  assert.equal(beast.cd,0);
  assert.equal(foe.hp,before);
  foe.hp--;
  s._autoCast(beast);
  assert.equal(foe.hp,before-1-2*(21+6));
  assert.equal(foe.mindHits,1);
  assert.equal(beast.cd,22);
});
test('the spirit turtle reaches its new front line without bypassing same-element resistance',()=>{
  const s=field(2,2),turtle=unit(s,'heavy'),peer=enemy(s,22,20,'heavy');
  const d=A.unit(turtle);
  assert.equal(d.pop,2);
  assert.equal(d.speed,1.83);
  assert.equal(s.moveSpeed(turtle),d.speed);
  assert.equal(d.range,1.7);
  assert.equal(s.command(0,{type:'attack',ids:[turtle.id],target:peer.id}),'');
  s._combat(turtle,d); // gap 2.00 including the larger shell of the opposing turtle
  assert.equal(peer.maxHp-peer.hp,Math.round(22*.7*.75));
  for(let i=0;i<2;i++)assert.equal(strike(s,turtle,peer),Math.round(22*.7*.75));
  assert.equal(peer.elementMarks,null);
  assert.equal(peer.slowTime,0);
});
test('automated guards wait for danger; a retreating finisher saves its execution',()=>{
  const s=field(),a=unit(s,'melee'),horse=unit(s,'vanguard');
  order(s,'qOn',a);order(s,'eOn',horse);{s._xp(horse,280);assert.equal(s.command(0,{type:"promote",ids:[horse.id]}),"");}
  s._autoCast(a);
  assert.equal(a.cd,0);
  const t=enemy(s);
  s._autoCast(a);s._autoCast(horse);
  assert(a.guardTime>0);
  assert.equal(horse.advancedCd,0);
  t.hp=45;
  horse.order={type:'move',x:10,y:15};
  s._autoCast(horse);
  assert.equal(t.hp,45);
  horse.order={type:'hold'};
  s._autoCast(horse);
  assert.equal(t.hp,0);
});
test('automatic area spells wait for useful targets and have independent timers',()=>{
  const s=field(1,0),a=unit(s,'heavy'),b=unit(s,'mage');
  order(s,'qOn',a,b);order(s,'eOn',a);{s._xp(a,280);assert.equal(s.command(0,{type:"promote",ids:[a.id]}),"");}
  const t=enemy(s);t.slowTime=2;
  s._autoCast(a);s._autoCast(b);
  assert(!a.cd&&!a.advancedCd&&b.cd>0);
  enemy(s,21,21);
  s._autoCast(a);
  assert(a.advancedCd>0&&!a.cd);
  s._autoCast(a);
  assert(a.cd>0);
});

test('all 96 abilities have a legal automatic trigger with the other channel disabled',()=>{
  let count=0;
  for(const [race,r] of DATA.races.entries())for(const d of Object.values(r.defs)){
    if(d.building)continue;
    for(const advanced of [false,true]){
      const s=field(race),a=unit(s,d.role),tower=unit(s,'tower',19);
      const enemies=[enemy(s,21),enemy(s,21,21),enemy(s,21,19,'tower')];
      for(const t of enemies)t.hp=20;
      if(advanced){s._xp(a,280);assert.equal(s.command(0,{type:"promote",ids:[a.id]}),"");}
      a.hp=Math.floor(a.maxHp*.3);
      tower.hp=50;
      order(s,advanced?'eOn':'qOn',a);
      s._autoCast(a);
      const kind=advanced?'advanced':'skill';
      assert(s.effects.some(f=>f.type===kind && f.source===a.id),d.name+' '+d[kind].name);
      assert.equal(a[advanced?'cd':'advancedCd'],0);
      count++;
    }
  }
  assert.equal(count,96);
});
