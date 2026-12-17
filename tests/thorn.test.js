'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);
function field(team=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.zones=[];map.nodes=[];
  const enemy=1-team,s=new Sim({map,races:team?[0,1]:[1,0],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  const add=(type,x,y=24,k=team)=>{
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};u.attackCd=80;return u;
  };
  const h=add('ranged',24),a=add('melee',28.2),t=add('heavy',29.5,24,enemy);
  const opp=(type,x,y=24)=>add(type,x,y,enemy);
  const issue=(u,type,o={})=>s.command(u.team,{type,ids:[u.id],...o});
  function promote(u=h){s._xp(u,280);assert.equal(issue(u,'promote'),'')}
  function E(target=t){assert.equal(issue(h,'attack',{target:target.id}),'');assert.equal(issue(h,'advanced'),'')}
  function step(n){for(let j=0;j<n;j++)s.step()}
  function hit(u=a,target=t){
    s._strike(u,target,DATA.races[u.race].defs[u.type]);u.attackCd=80;
  }
  return {s,team,enemy,ledger,h,t,a,opp,add,issue,promote,E,step,hit};
}
test('普通豪彘、兽王与棘骨林侧棘只分击可见目标，隐蔽单位不受伤、不叠木也不占名额',()=>{
  for(const team of [0,1])for(const kind of ['basic','hero','tower']){
    const {s,h,add,t,hit,opp,promote}=field(team);
    if(kind==='hero')promote();
    const unit=kind==='tower'?add('tower',23):h;
    const hidden=opp('ranged',29.5,25),u=opp('ranged',30.9),v=opp('ranged',31.5);
    s.visible=(k,x,y)=>!(x===hidden.x&&y===hidden.y);
    hit(unit,t);assert.equal(hidden.hp,hidden.maxHp);assert.ok(!hidden.elementMarks?.木);
    assert.ok(u.hp<u.maxHp&&v.hp<v.maxHp);
    s.visible=()=>true;hit(unit,t);assert.ok(hidden.hp<hidden.maxHp);
  }
});
test('主目标才留刺，预警期不消耗，普通兵主击可在 0.8 秒边界引爆并延后最多两人',()=>{
  for(const team of [0,1]){
    const {s,h,t,opp,hit,promote,E,step}=field(team);
    const u=opp('ranged',30.9),v=opp('flyer',29.5,26.45),w=opp('ranged',29.5,21.54);
    promote();E();assert.equal(t.thorn?.source,h.id);assert.ok(!u.thorn);
    assert.equal(t.slowTime,3);assert.equal(u.slowTime,3);assert.equal(v.hp,v.maxHp);
    step(15);hit();assert.ok(t.thorn);step(1);
    const cd=u.attackCd,hp=u.hp;hit();assert.equal(t.thorn,null);
    assert.ok(hp>u.hp&&v.hp<v.maxHp);assert.equal(w.hp,w.maxHp);
    assert.ok(Math.abs(u.attackCd-cd-.8)<1e-6);
    const fx=s.effects.filter(f=>f.thorn==='burst');assert.equal(fx.length,1);assert.equal(fx[0].count,2);
    const once=u.hp;hit();assert.equal(u.hp,once);
  }
});
test('侧棘、英雄、工人、箭塔与技能均不触发，普通豪彘主击和侧棘能接三层木',()=>{
  const {h,t,add,opp,hit,promote,E,step,s}=field();
  const u=opp('ranged',31),b=add('ranged',27);
  promote();E();step(16);hit(b,u);hit(h);hit(add('tower',25));hit(add('worker',28));
  assert.ok(t.thorn);assert.equal(s._cast(b,'skill'),'');assert.ok(t.thorn);
  hit(b);assert.ok(!t.thorn);
  const other=field();const v=other.opp('ranged',31);
  other.promote();other.E();other.step(16);other.hit(other.add('ranged',27));
  assert.equal(v.weakTime,3);assert.equal(v.elementMarks.木.hits,0);
});
test('普攻主击即使击杀带刺者仍可触发，孤身时消耗，四秒到期或兽王先死则中断',()=>{
  for(const mode of ['kill','empty','late','death','hidden']){
    const {s,h,t,a,hit,opp,promote,E,step,ledger}=field();
    const u=opp('ranged',31.6);promote();E();step(mode==='late'?80:16);
    if(mode==='death')s._damage(t,h,1000);
    if(mode==='kill')t.hp=1;
    if(mode==='empty')u.x+=2;
    if(mode==='hidden')s.visible=(k,x)=>x!==u.x;
    hit(a);assert.ok(!t.thorn);
    assert.equal(u.hp<u.maxHp,mode==='kill');
    const r=ledger.finish().teams[0].heroes[0];
    assert.equal(r.tactics[0].mode,({kill:'burst',death:'interrupted',late:'expired',hidden:'empty',empty:'empty'})[mode]);
  }
});
test('只选可见旁敌战兵，工人、建筑、远处与迷雾目标均不会挤掉队友',()=>{
  const {s,t,hit,opp,promote,E,step}=field();
  const seen=opp('ranged',31.9),fog=opp('ranged',31.5),worker=opp('worker',30.7),house=opp('house',29.5,25.8);
  promote();E();step(16);s.visible=(k,x)=>x!==fog.x;
  const hp=[worker.hp,house.hp,fog.hp];hit();
  assert.deepEqual([worker.hp,house.hp,fog.hp],hp);assert.ok(seen.hp<seen.maxHp&&!t.thorn);
});
test('主目标被 E 直接收掉或是工人建筑，不把留刺改挂到旁边的战兵',()=>{
  for(const kind of ['kill','worker','house']){
    const {t,opp,promote,E,ledger}=field();promote();
    const x=kind==='kill'?t:opp(kind,29,25);
    if(kind==='kill')t.hp=5;
    const b=opp('ranged',30);E(x);assert.ok(!x.thorn&&!b.thorn&&!t.thorn);
    assert.equal(ledger.finish().teams[0].heroes[0].tactics[0].mode,kind==='kill'?'kill':'other');
  }
});
test('技能与电脑都知道在落单近战刚进入两格时炸棘，手动施法与撤离不受限制',()=>{
  const {s,h,t,opp,issue}=field(),ai=new Bot(s,0,2,'auto'),spell=DATA.races[1].defs.ranged.skill;
  const u=opp('melee',26.1);
  assert.equal(ai.useful(h,spell,[u]),false);assert.ok(s._cast(h,'skill',true));
  assert.equal(issue(h,'skill'),'');h.cd=0;u.x=26;
  assert.equal(ai.useful(h,spell,[u]),true);h.autoQ=true;
  issue(h,'move',{x:19,y:24});s._autoCast(h);assert.equal(h.cd,0);
  issue(h,'hold');s._autoCast(h);assert.equal(h.cd,19);
  assert.equal(t.hp,t.maxHp);
});
test('自动 E 会选有普通接力且有旁敌的前排，手动点名优先，雾中后排不参与判断',()=>{
  const {s,h,t,a,opp,promote}=field(),sk=DATA.races[1].defs.ranged.advanced;
  const lone=opp('melee',24,21),u=opp('ranged',31.75);
  promote();assert.equal(s.thornValue(h,t,sk),0);a.attackCd=0;
  assert.ok(s.thornValue(h,t,sk));s.visible=(k,x)=>x!==u.x;
  assert.equal(s.thornValue(h,t,sk),0);
  assert.ok(s._cast(h,'advanced',true));s.visible=()=>true;
  assert.equal(s._cast(h,'advanced',true),'');assert.ok(t.thorn&&!lone.thorn);
});
test('战后记录接力兵和实际伤害，首轮伤害不重复计分，普通散射独立统计',()=>{
  const {s,h,t,hit,opp,add,promote,E,step,ledger}=field();
  const u=opp('ranged',31.6),b=add('ranged',27);
  promote();E();step(16);const hp=u.hp,initial=t.maxHp-t.hp;
  hit(b);const r=ledger.finish().teams[0],hero=r.heroes[0],c=hero.tactics[0];
  assert.equal(c.mode,'burst');assert.equal(c.partner,'ranged');assert.equal(c.count,1);
  assert.equal(hero.damage,initial+c.amount);assert.ok(hp-u.hp>c.amount);
  const ally=r.units.find(v=>v.id===b.id);assert.equal(ally.spines,1);assert.equal(ally.sides,1);assert.equal(ally.fullFans,0);
});
