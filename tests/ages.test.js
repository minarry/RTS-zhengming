'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f);
function sandbox(race=0,conquest=false){
  const map=Terrain.maps()[0];map.tiles.fill(0);map.nodes=[];
  const s=new Sim({map,races:[race,0],fog:false,conquest});
  for(const e of s.entities)if(e.type!=='base')s._remove(e);
  s._cleanup();
  const p=s.players[0],base=s.get(p.base);
  const spawn=(type,x=20,y=20,team=0)=>s._spawn(team,type,{x,y},true);
  const order=(type,u=base,what)=>s.command(0,{type,ids:[u.id],what});
  return {s,p,base,spawn,order};
}
const run=(s,n)=>{for(let i=0;i<n;i++)s.step()};
test('capital payment, worker queue, exact timing and cancellation never spend or unlock population',()=>{
  for(const r of DATA.races){
    const {s,p,base,order,spawn}=sandbox(DATA.races.indexOf(r));
    p.res.fill(5000);
    for(let j=0;j<6;j++)spawn('house',6+j*4,10);
    assert.equal(p.cap,60);
    for(let j=0;j<60;j++)spawn('worker',10+j%10,15+Math.floor(j/10));
    spawn('relic',30,25);
    for(const [i,u] of (r.upgrades||DATA.upgrades).entries()){
      assert.equal(p.pop,60);assert.ok(order('train',base,'worker'));
      p.res=u.cost.slice();p.res[2]--;
      assert.match(order('upgrade'),/资源不足/);
      p.res[2]++;assert.equal(order('upgrade'),'');assert.deepEqual(p.res,[0,0,0]);
      assert.ok(order('upgrade'));assert.equal(order('cancel'),'');assert.deepEqual(p.res,u.cost);
      assert.equal(order('upgrade'),'');
      run(s,u.time*20-1);assert.equal(p.tier,i+1);
      s.step();assert.equal(p.tier,i+2);assert.equal(p.cap,60);
      assert.equal(s.players[1].tier,1);assert.equal(base.queue.length,0);
    }
    assert.match(order('upgrade'),/已达三级/);
  }
  const {s,p,order,base}=sandbox();p.res.fill(2000);
  assert.equal(order('train',base,'worker'),'');assert.equal(order('upgrade'),'');
  run(s,20);assert.equal(base.queue[1].progress,0);
  assert.equal(order('cancel'),'');assert.equal(p.pop,1);
  assert.equal(order('cancel'),'');assert.equal(p.pop,0);assert.deepEqual(p.res,[2000,2000,2000]);
});
test('all trees require real city tiers, branch study and a completed relic for mastery',()=>{
  for(let r=0;r<4;r++)for(const key of ['forge','shrine']){
    const {s,p,order,spawn}=sandbox(r),defs=DATA.races[r].defs;
    p.res.fill(9999);
    const [first,last]=defs[key].trains;
    const worker=spawn('worker',18);spawn(defs[key].requires[0],12);
    const build=()=>s.command(0,{type:'build',ids:[worker.id],what:key,x:20,y:20});
    assert.match(build(),/二级主城/);assert.equal(order('upgrade'),'');
    assert.match(build(),/二级主城/);run(s,DATA.upgrades[0].time*20);
    assert.equal(build(),'');run(s,440);
    const b=s.entities.find(t=>t.type===key);
    assert.equal(s.trainError(b,first),'');assert.equal(order('research',b),'');run(s,300);
    assert.match(s.trainError(b,last),/三级主城/);assert.match(s.researchError(b),/三级主城/);
    assert.equal(order('upgrade'),'');run(s,DATA.upgrades[1].time*20);
    assert.equal(s.trainError(b,last),'');assert.match(s.researchError(b),/建成/);
    spawn('relic',25);
    assert.equal(s.researchError(b),'');
  }
});
test('death locks just one seat for 600 ticks, permanently excludes its type and allows a fourth promotion',()=>{
  const {s,p,order,spawn}=sandbox();
  const list=['melee','ranged','worker','flyer'].map((t,i)=>spawn(t,19+i));
  for(const u of list){s._xp(u,279);assert.ok(order('promote',u));s._xp(u,1);assert.equal(u.hero,false)}
  const [first,next,third,fourth]=list;
  assert.ok(s.command(1,{type:'promote',ids:[first.id]}));
  assert.ok(s.command(0,{type:'promote',ids:list.map(t=>t.id)}));
  assert.equal(order('promote',first),'');assert.ok(order('promote',first));
  assert.match(order('promote',next),/升级主城/);
  s._remove(first);
  assert.equal(p.heroes,0);
  assert.match(order('promote',next),/30 秒/);
  assert.equal(s.openHeroSlots(1),1);
  const replacement=spawn('melee');s._xp(replacement,460);
  assert.equal(replacement.hero,false);assert.match(order('promote',replacement),/该兵种/);
  p.tier=3;assert.equal(order('promote',next),'');s._xp(third,180);
  assert.equal(order('promote',third),'');assert.match(order('promote',fourth),/冷却/);
  assert.equal(p.heroes,2);assert.deepEqual(p.promoted,['melee','ranged','worker']);
  run(s,599);assert.match(order('promote',fourth),/1 秒/);
  s.step();assert.equal(s.openHeroSlots(0),1);
  assert.match(order('promote',replacement),/该兵种/);
  assert.equal(order('promote',fourth),'');
  assert.equal(p.heroes,3);assert.equal(p.promoted.length,4);
  const fifth=spawn('mage');s._xp(fifth,460);
  assert.match(order('promote',fifth),/3 名英雄/);
  assert.equal(s.players[1].heroes,0);
});
test('simultaneous combat deaths and staggered deaths return independent slots across both modes',()=>{
  for(const war of [false,true]){
    const {s,p,order,spawn}=sandbox(0,war);
    const veteran=k=>{const u=spawn(k);s._xp(u,280);return u};
    const [a,b,c,d,e,f]=['melee','ranged','flyer','heavy','mage','sage'].map(veteran);
    p.tier=3;
    for(const u of [a,b,c])assert.equal(order('promote',u),'');
    const kill=u=>s._damage(s.get(s.players[1].base),u,9999);
    run(s,7);kill(a);kill(b);kill(b);
    assert.deepEqual(s.heroTimers(0),[30,30]);assert.equal(p.heroes,1);
    run(s,100);kill(c);
    assert.deepEqual(s.heroTimers(0),[25,25,30]);assert.equal(p.heroes,0);
    run(s,499);assert.match(order('promote',d),/1 秒/);
    s.step();assert.deepEqual(s.heroTimers(0),[5]);assert.equal(s.openHeroSlots(0),2);
    assert.equal(order('promote',d),'');assert.equal(order('promote',e),'');
    assert.match(order('promote',f),/5 秒/);
    run(s,100);assert.equal(order('promote',f),'');
    assert.equal(p.heroes,3);assert.equal(p.promoted.length,6);
    assert.equal(s.entities.filter(u=>u.team===0&&u.hero).length,3);
    assert.equal(s.openHeroSlots(0),0);
    assert.equal(s.openHeroSlots(1),1);
  }
});
test('upgrading during cooldown frees a new seat without clearing or extending the original timer',()=>{
  const {s,p,order,spawn}=sandbox();
  const [a,b,c]=['melee','ranged','mage'].map(k=>{const u=spawn(k);s._xp(u,280);return u});
  assert.equal(order('promote',a),'');s._remove(a);
  assert.equal(order('upgrade'),'');run(s,560);
  assert.equal(p.tier,2);assert.deepEqual(s.heroTimers(0),[2]);
  assert.equal(order('promote',b),'');assert.match(order('promote',c),/2 秒/);
  run(s,40);assert.equal(order('promote',c),'');
  assert.equal(s.openHeroSlots(0),0);assert.equal(p.heroes,2);
});
test('all 48 ultimates have a branch. Advanced commands never fire on rejected casts',()=>{
  for(const race of DATA.races)for(const d of Object.values(race.defs))if(!d.building){
    const k=d.advanced.branch;
    assert(d.advanced.desc.includes(race.paths[k].call.name));
    if(d.from==='shrine'||d.from==='forge')assert.equal(k,d.from);
  }
  const {s,order,spawn}=sandbox(),hero=spawn('ranged');
  s._xp(hero,280);assert.ok(order('advanced',hero));
  assert.equal(order('promote',hero),'');assert.ok(order('advanced',hero));
  assert.equal(s.effects.filter(e=>e.command).length,0);
  spawn('melee',22,20,1);assert.equal(order('advanced',hero),'');assert.ok(order('advanced',hero));
  assert.equal(s.effects.filter(e=>e.command).length,1);
});
test('all 48 promoted units apply their signature and one call only on a successful cast',()=>{
  const titles=new Set(),signatures=new Set();
  for(const [i,r] of DATA.races.entries())for(const [key,d] of Object.entries(r.defs)){
    if(d.building)continue;
    const {s,spawn,order}=sandbox(i),u=spawn(key),ally=spawn('melee',19),fort=spawn('house',20,22);
    const foe=spawn('melee',21,20,1),far=spawn('melee',32,20,1);
    foe.maxHp=foe.hp=1000;
    const {action,scope,value,name}=d.advanced.signature;
    titles.add(d.heroTitle);signatures.add(name);
    s._xp(u,280);assert.equal(order('promote',u),'');
    fort.hp=50;ally.hp=u.hp=20;
    u.attackCd=3;u.cd=10;u.silenceTime=1;
    ally.hexTime=ally.slowTime=ally.silenceTime=5;
    assert.match(order('advanced',u),/禁法/);
    assert.equal(u.advancedCd,0);
    u.silenceTime=0;assert.equal(order('advanced',u),'',d.name);
    const target=scope==='self'?u:scope==='nearby'?ally:scope==='repairs'?fort:foe;
    switch(action){
      case 'ready':assert.equal(target.attackCd,0);break;
      case 'focus':
        if(d.advanced.sidereal){
          assert.equal(u.cd,10);
          const wave=s.sidereals[0];
          assert.equal(wave.until,s.time+3);
          s.time=wave.until;
          assert.equal(s._siderealStep(wave),false);
          assert.equal(wave.mode,'second');
        }
        assert.equal(u.cd,10-value);
        break;
      case 'purify':assert.equal(ally.silenceTime+ally.hexTime+ally.slowTime,0);break;
      case 'cleanse':assert.equal(ally.hexTime+ally.slowTime,0);assert.ok(u.cd<=10-value);break;
      case 'ward':assert.ok(target.guard>=value/100,d.name);break;
      case 'fury':assert.ok(target.fury>=value/100,d.name);break;
      case 'heal':assert.ok(target.hp>=20+value,d.name);break;
      case 'burn':case 'venom':assert.equal(target.burnPower,value);break;
      default:assert.ok(target[action]>=value,d.name+' '+action);
    }
    assert.equal(far.hp,far.maxHp);
    assert.ok(order('advanced',u));
    assert.equal(s.effects.filter(a=>a.command).length,1,d.name);
  }
  assert.equal(titles.size,48);assert.equal(signatures.size,48);
});
test('eight calls scale independently with their branch, with a hard radius and target limit',()=>{
  for(let race=0;race<4;race++)for(let j=0;j<2;j++)for(let rank=0;rank<3;rank++){
    const {s,p,spawn}=sandbox(race),n=2*race+j,k=j?'shrine':'forge';
    p.tech[k]=rank;p.tech[j?'forge':'shrine']=rank===2?1:2;
    const u=spawn(j?'ranged':'melee'),team=n===3?1:0;
    const troops=[1,2,3,3.3,3.5,3.6,3.9,4.5,5.1].map(x=>spawn('melee',20+x,20,team));
    for(const t of troops){t.hp=10;t.slowTime=0;t.hexTime=4;t.cd=9;t.attackCd=2;t.silenceTime=3}
    s._heroCall(u,k);
    const count=(rank===2?8:6)-(n===3?0:1);
    for(const [i,t] of troops.entries()){
      const on=i<count;
      assert.equal([t.guard,t.attackCd,t.fury,t.slowTime,t.cd,t.cd,t.hp,t.hp][n],
        on?[(rank ? .32:.22),rank ? .8:1.3,rank ? .4:.25,3,rank?4:6,rank?6:9,rank?46:34,30][n]:
        [0,2,0,0,9,9,10,10][n]);
      if(n===5)assert.equal(t.hexTime,on?0:4);
      if(n===3)assert.equal(t.weakTime,on&&rank?3:0);
      if(n===4)assert.equal(t.silenceTime,on?0:3);
    }
  }
});
