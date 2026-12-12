'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f);
function field(race=0,bridge=false,opponent=1){
  const map=Terrain.maps()[0];map.tiles.fill(0);map.nodes=[];
  if(bridge)for(let y=0;y<map.h;y++)if(y!==22)map.tiles[y*map.w+23]=1;
  const s=new Sim({map,races:[race,opponent],fog:false});
  for(const e of s.entities)if(e.type!=='base')s._remove(e);
  s._cleanup();
  return s;
}
const spawn=(s,t,x=20,y=20,team=0)=>s._spawn(team,t,{x,y},true);
const issue=(s,units,type,point={})=>assert.equal(s.command(0,{type,ids:units.map(u=>u.id),...point}),'');
const dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y);
test('all 48 units have physical sizes, with space for a titan on a one-cell path',()=>{
  for(const [race,faction] of DATA.races.entries()){
    const s=field(race),d=faction.defs;
    assert(d.worker.bodyRadius<=d.melee.bodyRadius);
    assert(d.ranged.bodyRadius<d.warden.bodyRadius&&d.warden.bodyRadius<d.titan.bodyRadius);
    const classes=new Set();
    for(const [role,def] of Object.entries(d)){
      if(def.building)continue;
      const u=spawn(s,role);
      assert.equal(u.radius,def.bodyRadius);
      assert(u.radius>=.2&&u.radius<=.5);
      assert(def.pattern && def.bodyClass);
      classes.add(def.reachClass);
    }
    for(const name of ['近战','中程','远程'])assert(classes.has(name));
  }
});
test('attack formations rotate with their destination and keep the back line behind melee',()=>{
  for(const [dx,dy] of [[1,0],[0,-1],[-1,0],[0,1],[1,-1]]){
    const s=field(),g=['ranged','melee','ranged','heavy','vanguard','melee','ranged','warden']
      .map((t,i)=>spawn(s,t,18+i%4,18+Math.floor(i/4)));
    issue(s,g,'attackMove',{x:20+dx*15,y:20+dy*15});
    const rank=u=>u.order.x*dx+u.order.y*dy;
    assert(Math.min(...g.filter(u=>Affinity.unit(u).range<=2).map(rank))>
      Math.max(...g.filter(u=>Affinity.unit(u).range>2).map(rank)));
    for(const u of g)for(const v of g)if(u!==v)assert(dist(u.order,v.order)>1.5);
    issue(s,g,'move',{x:0,y:0});
    for(const u of g)for(const v of g)if(u!==v)assert(dist(u.order,v.order)>1);
  }
});
test('physical mass resists displacement, air is independent and Hold anchors a defender',()=>{
  const s=field(),light=spawn(s,'ranged'),heavy=spawn(s,'titan',20.3),fly=spawn(s,'flyer');
  const old=[light,heavy,fly].map(({x,y})=>({x,y}));
  s._separate();
  assert(dist(old[0],light)>dist(old[1],heavy));
  assert.equal(dist(old[2],fly),0);
  issue(s,[heavy],'hold');
  const anchor={x:heavy.x,y:heavy.y};
  for(let i=0;i<100;i++)s._separate();
  assert.equal(dist(anchor,heavy),0);
  assert(dist(heavy,light)>heavy.radius+light.radius);
});
test('a mixed column crosses a single-cell bridge and reforms without walking in water',()=>{
  for(const type of ['move','attackMove']){
    const s=field(0,true);
    const g=Array.from({length:18},(_,i)=>spawn(s,['titan','melee','vanguard','ranged','mage','heavy'][i%6],9+i%4,19+Math.floor(i/4)*1.4));
    issue(s,g,type,{x:30,y:22});
    for(let i=0;i<20*40;i++){
      s.step();
      for(const e of g)assert(s.grid.free(e.x,e.y));
    }
    assert(g.every(e=>e.x>24));
    assert(Math.max(...g.map(e=>e.y))-Math.min(...g.map(e=>e.y))>6);
  }
});
test('attack-move allows a short retreat during reload without overriding direct orders',()=>{
  for(const type of ['attackMove','attack','hold','move','slowed']){
    const s=field(),u=spawn(s,'ranged'),t=spawn(s,'melee',22,20,1);
    s.command(1,{type:'hold',ids:[t.id]});
    issue(s,[u],type==='slowed'?'attackMove':type,{x:30,y:20,target:t.id});
    u.focus=t.id;
    if(type==='slowed')u.slowTime=2;
    for(let i=0;i<12;i++)s.step();
    if(type==='attackMove'){assert(u.x<19.7&&u.x>=19);assert(t.hp<t.maxHp)}
    else if(type==='move')assert(u.x>20);
    else assert.equal(u.x,20,type);
  }
});
test('melee reaches the edge of each target and never uses a fixed target radius',()=>{
  for(const t of ['ranged','titan']){
    const s=field(),u=spawn(s,'melee'),enemy=spawn(s,t,22,20,1);
    const d=Affinity.unit(u);
    enemy.x=u.x+d.range+enemy.radius+.02;
    issue(s,[u],'attack',{target:enemy.id});
    s._combat(u,d);
    assert.equal(enemy.hp,enemy.maxHp);assert(u.moving);
    s._combat(u,d);assert(enemy.hp<enemy.maxHp);
  }
});
test('automatic guard responds to distant artillery only with shared vision and within threat range',()=>{
  const s=field(0,false,0),shield=spawn(s,'melee'),gun=spawn(s,'heavy',29,20,1);
  s.fog=true;
  issue(s,[shield],'autocast',{what:'qOn'});
  s._vision();
  assert(!s.visible(0,gun.x,gun.y));
  s._autoCast(shield);
  assert.equal(shield.cd,0);
  spawn(s,'seeker',21,21);
  gun.x=30.5;
  s._vision();
  assert(s.visible(0,gun.x,gun.y));
  s._autoCast(shield);
  assert.equal(shield.cd,0);
  gun.x=29;
  assert(dist(shield,gun)<=s.attackRange(gun)+shield.radius);
  s._autoCast(shield);
  assert(shield.guardTime>0);
});
test('every blast uses its own impact radius for both player and automated casts',()=>{
  for(const [r,faction] of DATA.races.entries())for(const [type,d] of Object.entries(faction.defs))
    for(const key of ['skill','advanced'])if(d[key]?.kind==='blast')for(const auto of [false,true]){
      const s=field(r),u=spawn(s,type),spell=d[key];
      if(key==='advanced'){s._xp(u,280);issue(s,[u],'promote')}
      const main=spawn(s,'heavy',23,20,1);
      const a=spawn(s,'heavy',23,20+spell.spread-.01,1);
      const b=spawn(s,'heavy',23,20-spell.spread-.01,1);
      issue(s,[u],'attack',{target:main.id});
      if(auto){u[key==='skill'?'autoQ':'autoE']=true;s._autoCast(u)}
      else issue(s,[u],key);
      assert(main.hp<main.maxHp&&a.hp<a.maxHp,d.name);
      assert.equal(b.hp,b.maxHp,d.name);
      assert(spell.desc.includes(spell.spread+' 格'));
    }
});
