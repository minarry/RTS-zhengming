// Integrate the real objective rules with the same fixed-step simulation used
// in play. Empty armies let each test control who is standing on which point.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/data');
require('../src/terrain');
require('../src/sim');
require('../src/conquest');
const maps=Terrain.scenarios();
test('only the three original small conquest maps increase home gold and no preview mutates its template',()=>{
  const totals=m=>m.spawns.map(p=>m.nodes.filter(n=>n.kind===0&&Math.hypot(n.x-p.x,n.y-p.y)<9)
    .reduce((sum,n)=>sum+n.amount,0));
  for(const [i,map] of maps.entries()){
    const original=JSON.stringify(map),preview=Conquest.prepareMap(map);
    const s=new Sim({map,conquest:true});
    assert.equal(s.war.index,Lands.guides.length+i);
    assert.deepEqual(preview,s.map);
    assert.equal(Conquest.prepareMap(preview),preview);
    assert.deepEqual(totals(s.map),i<3?[6000,6000]:[3100,3100]);
    assert.deepEqual(totals(new Sim({map}).map),i<3?[4000,4000]:[3100,3100]);
    assert.equal(JSON.stringify(map),original);
    const changed=JSON.parse(original);
    changed.nodes[0].amount++;
    assert.equal(Conquest.prepareMap(changed),changed);
    assert.deepEqual(new Sim({map:changed,conquest:true}).map.nodes,changed.nodes);
  }
});
function match(index=0,fog=false){
  const s=new Sim({map:maps[index],conquest:true,fog,races:[0,0]});
  for(const e of s.entities)if(e.team>=0&&e.type!=='base')s._remove(e);
  s._cleanup();
  return s;
}
function unit(s,site,team=0,type='melee',dx=0,dy=0){
  const e=s._spawn(team,type,{x:site.x+dx,y:site.y+dy},true);
  assert.equal(s.command(team,{type:'hold',ids:[e.id]}),'');
  return e;
}
function advance(s,seconds){
  for(let i=0;i<Math.round(seconds*20);i++)s.step();
}
function until(s,time){
  assert.ok(s.time<=time);
  advance(s,time-s.time);
}
const cmd=(s,e,type,what)=>s.command(e.team,{type,what,ids:[e.id]});
const base=(s,t=0)=>s.get(s.players[t].base);

test('conquest is opt-in, reserves objectives and leaves classic health, maps and victory intact',()=>{
  for(const [i,map] of maps.entries()){
    const snapshot=JSON.stringify(map);
    const a=new Sim({map,races:[0,0]}),b=match(i);
    assert.equal(a.war,undefined);
    for(const type of ['fortify','talent','fallback'])assert.match(cmd(a,base(a),type),/逐鹿/);
    assert.ok(!a.entities.some(e=>e.wild));
    assert.equal(base(a).maxHp,DATA.races[0].defs.base.hp);
    assert.equal(base(b).maxHp,Math.round(base(a).maxHp*1.5));
    assert.equal(base(b).hp,base(b).maxHp);
    assert.equal(b.war.sites.length,3);
    assert.ok(b.war instanceof Conquest);
    assert.equal(b.war.index,Lands.guides.length+i);
    for(const p of [...b.war.sites,...b.war.camps,b.war.layout.boss]){
      assert.equal(b.canBuild(0,'tower',p.x,p.y),false);
      assert.equal(b.canBuild(0,'barracks',p.x,p.y),false);
    }
    assert.equal(JSON.stringify(map),snapshot);
    for(const s of [a,b]){
      s._damage(base(s,1),base(s),999999);
      assert.equal(s.winner,1);
    }
  }
});

test('only ground fighters capture, more fighters accelerate up to three, owned vision lingers as explored',()=>{
  for(const [count,seconds] of [[1,9],[2,6],[3,4.6],[5,4.6]]){
    const s=match(0,true),w=s.war,p=w.sites[0];
    const extras=[unit(s,p,0,'worker'),unit(s,p,0,'flyer')];
    advance(s,10);
    assert.equal(p.work,0);assert.equal(p.owner,-1);
    for(const e of extras)s._remove(e);
    const line=Array.from({length:count},(_,i)=>unit(s,p,0,'melee',i-2));
    advance(s,seconds-.05);
    assert.equal(p.owner,-1);assert.equal(p.claim,0);
    s.step();
    assert.equal(p.owner,0);assert.equal(p.claim,-1);
    assert.equal(w.stats[0].captures,1);
    for(const e of line)s._remove(e);
    advance(s,.2);
    assert.ok(s.visible(0,p.x,p.y+9));
    assert.equal(s.visible(1,p.x,p.y),false);
    unit(s,p,1);
    advance(s,9.2);
    assert.equal(p.owner,1);
    assert.equal(s.visible(0,p.x,p.y),false);
    assert.equal(s.explored(0,p.x,p.y),true);
  }
});

test('opposition freezes capture, leaving decays progress and a challenger must remove the old claim first',()=>{
  const s=match(),p=s.war.sites[0];
  const a=unit(s,p,0,'melee',-3);
  advance(s,4);
  const progress=p.progress;
  assert.ok(progress>0&&progress<1);
  const b=unit(s,p,1,'melee',3);
  advance(s,6);
  assert.equal(p.contested,true);
  assert.equal(p.progress,progress);
  s._remove(b);s._remove(a);
  advance(s,1);
  assert.ok(p.progress>0&&p.progress<progress);
  assert.equal(p.contested,false);
  unit(s,p,1);
  advance(s,1);
  assert.equal(p.claim,0);
  advance(s,1);
  assert.equal(p.claim,1);
  advance(s,9);
  assert.equal(p.owner,1);
  assert.equal(s.war.stats[1].captures,1);
});

test('prestige begins at 90s, pauses on contest or takeover and increases at one or two per second',()=>{
  const s=match(),w=s.war,[a,b,c]=w.sites;
  unit(s,a);const guard=unit(s,b,0,'melee',-3);
  until(s,89.95);
  assert.equal(w.count(0),2);assert.deepEqual(w.score,[0,0]);
  s.step();
  assert.deepEqual(w.score,[1,0]);
  const invader=unit(s,b,1,'melee',3);
  advance(s,3);
  assert.equal(b.contested,true);
  assert.equal(w.count(0),1);assert.equal(w.score[0],1);
  s._remove(guard);
  advance(s,2);
  assert.equal(b.owner,0);assert.equal(b.claim,1);assert.equal(b.contested,false);
  assert.equal(w.score[0],1);
  s._remove(invader);
  advance(s,3);
  assert.equal(w.count(0),2);
  unit(s,c);
  advance(s,10);
  assert.equal(w.count(0),3);
  const at=w.score[0];
  advance(s,3);
  assert.equal(w.score[0]-at,6);
  assert.equal(w.score[1],0);
});

test('altar pays its owner, spring heals allies, pulse doubles these effects and contest interrupts both',()=>{
  const s=match(),w=s.war,[altar,spring]=w.sites;
  assert.equal(w.layout.event,'pulse');
  unit(s,altar,0,'melee',-3);
  const ally=unit(s,spring,0,'melee',-3),initial=s.players[0].res.slice();
  advance(s,9.2);
  ally.hp-=90;
  const hp=ally.hp;
  until(s,10);
  assert.deepEqual(w.stats[0].loot,[15,10,5]);
  assert.deepEqual(s.players[0].res,initial.map((n,i)=>n+w.stats[0].loot[i]));
  assert.equal(ally.hp,hp+4);
  until(s,119);
  const before=w.stats[0].loot.slice();
  ally.hp-=90;
  const low=ally.hp;
  until(s,120);
  assert.equal(w.active,true);
  assert.deepEqual(w.stats[0].loot.map((v,i)=>v-before[i]),[30,20,10]);
  assert.equal(ally.hp,low+8);
  unit(s,altar,1,'melee',3);
  const enemy=unit(s,spring,1,'melee',3);
  enemy.hp-=30;
  const unchanged=w.stats[0].loot.slice();
  until(s,130);
  assert.equal(ally.hp,low+8);
  assert.equal(enemy.hp,enemy.maxHp-30);
  assert.deepEqual(w.stats[0].loot,unchanged);
  until(s,180);
  assert.equal(w.active,false);
});

test('a temporary meteor grants its bounty once, does not score and expires if left alone',()=>{
  const s=match(5),w=s.war,star=()=>w.sites.find(p=>p.kind==='star');
  assert.equal(w.layout.event,'meteor');
  const first=w.forecast;
  until(s,119.95);
  assert.equal(star(),undefined);
  s.step();
  assert.equal(star().x,first.x);assert.equal(star().y,first.y);
  const soldier=unit(s,star(),1);
  const before=s.players[1].res.slice();
  advance(s,9);
  assert.equal(star(),undefined);
  assert.equal(w.stats[1].stars,1);
  assert.deepEqual(s.players[1].res.map((v,i)=>v-before[i]),[200,120,60]);
  assert.equal(w.count(1),0);
  s._remove(soldier);
  until(s,300);
  assert.ok(star());
  assert.notEqual(star().x,first.x);
  until(s,360);
  assert.equal(star(),undefined);
  assert.deepEqual(w.stats[1].loot,[200,120,60]);
  assert.deepEqual(w.score,[0,0]);
});

test('each rhino camp upgrades to a firebird after three minutes; the elite appears at four minutes only once',()=>{
  const s=match(),w=s.war;
  assert.deepEqual(w.camps.map(c=>c.kind),[0,0]);
  const original=w.camps.map(c=>c.id);
  const kill=(c,t)=>{
    const g=s.get(c.id),killer=unit(s,c,t,'ranged',1);
    assert.equal(g.kind,c.kind);
    assert.equal(g.name,Conquest.creature[c.kind]);
    s._damage(killer,g,g.maxHp+1);
    assert.equal(c.alive,false);
    assert.equal(s.get(g.id),undefined);
    s._remove(killer);
  };
  kill(w.camps[0],0);kill(w.camps[1],1);
  assert.deepEqual(w.stats[0].loot,[90,40,12]);
  assert.deepEqual(w.stats[1].loot,[90,40,12]);
  until(s,179.95);
  assert.ok(!w.camps.some(c=>c.alive));
  s.step();
  assert.ok(w.camps.every((c,i)=>c.alive&&c.kind===1&&c.lives===2&&c.id!==original[i]));
  kill(w.camps[0],0);kill(w.camps[1],1);
  until(s,239.95);
  assert.equal(w.camps.length,2);
  s.step();
  const elite=w.camps.find(c=>c.kind===2);
  assert.ok(elite);
  kill(elite,0);
  until(s,430);
  assert.equal(w.camps.length,3);
  assert.ok(!w.camps.some(c=>c.alive||c.respawn));
  assert.deepEqual(w.stats[0].loot,[380,205,101]);
  assert.deepEqual(w.stats[1].loot,[160,85,36]);
  assert.deepEqual(w.stats.map(a=>a.camps),[3,2]);
  assert.deepEqual(w.stats.map(a=>a.boss),[1,0]);
});

test('hero talents are one-time choices and change reach, damage, defence and non-stacking attack speed',()=>{
  const s=match(),p=s.war.sites[0];
  const a=unit(s,p,0,'ranged',-3),b=unit(s,p,1,'melee',DATA.races[0].defs.ranged.range-2.3);
  const banner1=unit(s,p,0,'melee',-2,1),banner2=unit(s,p,0,'vanguard',-3,-1);
  assert.ok(cmd(s,a,'talent','blade'));
  s.players[0].tier=3;
  for(const e of [a,b,banner1,banner2]){s._xp(e,280);assert.equal(s.command(e.team,{type:'promote',ids:[e.id]}),'')}
  assert.ok(cmd(s,a,'talent','__proto__'));
  assert.ok(s.command(1,{type:'talent',ids:[a.id],what:'blade'}));
  advance(s,.4);
  assert.equal(b.hp,b.maxHp);
  assert.equal(cmd(s,a,'talent','blade'),'');
  assert.ok(cmd(s,a,'talent','ward'));
  assert.equal(cmd(s,b,'talent','ward'),'');
  assert.equal(s.command(0,{type:'talent',ids:[banner1.id,banner2.id,banner1.id],what:'banner'}),'');
  assert.deepEqual(s.war.stats.map(p=>p.talents),[3,1]);
  assert.equal(s.war.haste(a),.15);assert.equal(s.war.haste(b),0);
  advance(s,.4);
  assert.equal(b.maxHp-b.hp,Math.round(a.damage*1.25*.75*.7));
  assert.ok(Math.abs(a.attackPeriod-DATA.races[0].defs.ranged.period/1.15/1.1)<1e-6);
  assert.equal(s._damage(a,b,100),66);
  s._remove(banner1);s._remove(banner2);
  assert.equal(s.war.haste(a),0);
});

test('fortify requires an owned capital, shields it for 20s and only heals local allies',()=>{
  const s=match(),home=base(s),foe=base(s,1);
  const x=unit(s,home,0,'melee',3),far=unit(s,home,0,'melee',10);
  x.hp-=90;far.hp-=90;
  assert.ok(cmd(s,x,'fortify'));
  assert.ok(s.command(1,{type:'fortify',ids:[home.id]}));
  assert.equal(cmd(s,home,'fortify'),'');
  assert.ok(cmd(s,home,'fortify'));
  assert.equal(s._damage(foe,home,100),40);
  advance(s,2);
  assert.equal(x.hp,x.maxHp-78);assert.equal(far.hp,far.maxHp-90);
  until(s,20);
  assert.equal(s._damage(foe,home,100),100);
  until(s,149.95);
  assert.ok(cmd(s,home,'fortify'));
  s.step();
  assert.equal(cmd(s,home,'fortify'),'');
  assert.deepEqual(s.war.stats.map(a=>a.forts),[2,0]);
});

test('fallback splits wounded fighters by refuge and ignores unsafe springs, workers and healthy units',()=>{
  const s=match(),p=s.war.sites[1],home=base(s);
  const guard=unit(s,p,0,'melee',-3);
  advance(s,9);
  assert.equal(p.owner,0);
  const a=unit(s,p,0,'flyer',-5),b=unit(s,home,0,'melee',4);
  const worker=unit(s,p,0,'worker',-4),other=unit(s,p,1,'melee',6);
  for(const e of [a,b,worker,other])e.hp=e.maxHp/2;
  guard.hp=Math.floor(guard.maxHp/2)+1;
  assert.ok(s.command(0,{type:'fallback',ids:[worker.id,guard.id,other.id]}));
  assert.equal(s.command(0,{type:'fallback',ids:[a.id,b.id,worker.id,guard.id,other.id,a.id]}),'');
  assert.deepEqual(a.order,{type:'move',x:p.x,y:p.y});
  assert.deepEqual(b.order,{type:'move',x:home.x,y:home.y});
  for(const e of [worker,guard,other])assert.equal(e.order.type,'hold');
  unit(s,p,1,'melee',3);
  advance(s,.2);
  assert.equal(p.contested,true);
  assert.equal(cmd(s,a,'fallback'),'');
  assert.deepEqual(a.order,{type:'move',x:home.x,y:home.y});
  s._remove(guard);
  advance(s,.2);
  assert.equal(p.contested,false);assert.equal(p.claim,1);
  assert.equal(cmd(s,a,'fallback'),'');
  assert.deepEqual(a.order,{type:'move',x:home.x,y:home.y});
});

test('fallback reaches the outside of a blocked capital footprint on both sides of every map',()=>{
  for(const [i,map] of maps.entries())for(const team of [0,1]){
    const s=match(i),home=base(s,team),u=unit(s,s.war.sites[0],team);
    const low=u.hp=Math.floor(u.maxHp/2);
    assert.equal(cmd(s,u,'fallback'),'');
    advance(s,35);
    assert.equal(u.order.type,'idle',map.name);
    assert.ok(Math.hypot(home.x-u.x,home.y-u.y)<3,map.name);
    assert.ok(s.grid.free(Math.round(u.x),Math.round(u.y)),map.name);
    assert.ok(u.hp>low,map.name);
  }
});

test('unfortified capitals heal nearby allies only after six seconds out of combat',()=>{
  const s=match(),home=base(s),x=unit(s,home,0,'melee',3);
  s._damage(base(s,1),x,60);
  const low=x.hp;
  advance(s,5.95);
  assert.equal(x.hp,low);
  s.step();
  assert.equal(x.hp,low+3);
  advance(s,2);
  assert.equal(x.hp,low+9);
});

test('holding all three points can win by prestige without damaging either capital',()=>{
  const s=match(),w=s.war;
  for(const p of w.sites)unit(s,p,1);
  until(s,359);
  assert.equal(w.score[1],w.limit);
  assert.equal(s.winner,1);
  assert.equal(w.reason,'score');
  assert.equal(base(s).hp,base(s).maxHp);
  assert.equal(base(s,1).hp,base(s,1).maxHp);
  const end=s.tick;
  s.step();
  assert.equal(s.tick,end);
});
