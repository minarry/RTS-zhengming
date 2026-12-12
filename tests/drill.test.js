'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','drill'])require('../src/'+f);
const {lessons,create,perform}=Drill;
function play(id,choice,el=0,rank=2){
  const d=create(id,choice,el);
  if(id==='hero'){
    for(const key of ['I','appoint','L','talent'+choice,'rank'+rank,'E'])assert.ok(perform(d,key));
  }else for(let n=0;n<4&&!d.finished;n++)assert.ok(perform(d,n&&id==='counter'?'A':d.l.key));
  assert.ok(d.finished);
  return d;
}
test('all ten drills provide distinct, solvable conditions with independent simulations',()=>{
  assert.equal(new Set(lessons.map(l=>l.id)).size,10);
  const before=JSON.stringify(DATA.races);
  for(const l of lessons){
    if(!l.options.length)continue;
    const attempts=l.options.map((_,i)=>play(l.id,i));
    assert.equal(attempts.filter(d=>d.won).length,1,l.id);
    assert.ok(attempts.every(d=>!perform(d,d.l.key)));
    assert.notEqual(attempts[0].sim,attempts[1].sim);
  }
  assert.equal(JSON.stringify(DATA.races),before);
});
test('actual physical, mental and elemental damage, plus partial immunity of mixed skills',()=>{
  assert.deepEqual([0,1,2].map(i=>play('armor',i).score),['0 点','14 点','30 点']);
  const a=play('mixed',0),b=play('mixed',1);
  assert.ok(a.won&&!b.won);
  assert.equal(a.v.slowTime,3);
  assert.equal(a.v.maxHp-a.v.hp,25);
  assert.equal(b.v.maxHp-b.v.hp,32);
});
test('all five element spirits resist their own marks, three hits on the other target trigger each reaction',()=>{
  for(const [i,el]of Affinity.elements.entries()){
    const damp=play('marks',0,i),d=play('marks',1,i);
    assert.equal(Affinity.unit(damp.v).element,el);
    assert.ok(!damp.v.elementMarks&&!damp.won);
    assert.equal(d.turn,3);assert.equal(d.score,Affinity.marks[el].name);
    assert.equal(d.v.elementMarks[el].time,Affinity.stack.lock);
  }
  const m=play('mind',0);
  assert.equal(m.turn,3);assert.equal(m.v.mindLock,3);
  assert.equal(m.v.slowTime,2);assert.equal(m.v.attackCd,.6);
  assert.equal(play('mind',1).won,false);
});
test('the H exercise runs the real simulation for two seconds, waits for player action and requires A',()=>{
  const rush=create('counter');perform(rush,'A');assert.ok(!rush.won);
  const retreat=create('counter');perform(retreat,'H');
  assert.equal(retreat.sim.tick,40);assert.ok(retreat.sim.canCounter(retreat.u));
  assert.ok(retreat.u.hp<retreat.u.maxHp);
  perform(retreat,'M');assert.ok(!retreat.won);
  const win=play('counter',0);
  assert.equal(win.u.surgeTime,3);assert.equal(win.u.fury,.25);
});
test('level four unlocks candidates, I and confirmation occupy one hero seat, L commits one talent',()=>{
  const d=create('hero'),p=d.sim.players[0];
  assert.equal(d.u.level,4);assert.equal(d.u.hero,false);assert.equal(p.heroes,0);
  for(const key of ['V','L','E','appoint','talent1'])assert.ok(!perform(d,key));
  assert.ok(perform(d,'I'));
  assert.ok(!d.u.hero&&perform(d,'holdSeat'));assert.equal(p.heroes,0);
  assert.ok(perform(d,'I')&&perform(d,'appoint'));
  assert.ok(d.u.hero);assert.equal(p.heroes,1);
  assert.deepEqual(p.promoted,['ranged']);assert.equal(p.tier,3);
  assert.ok(!perform(d,'appoint')&&!perform(d,'talent1'));
  assert.ok(perform(d,'L')&&perform(d,'talent1'));
  assert.equal(d.u.talent,'blade');assert.equal(d.sim.war.stats[0].talents,1);
  assert.ok(!perform(d,'L')&&!perform(d,'talent2'));
});
test('casting E activates the real branch order, with rank-sensitive timing and radius',()=>{
  const d=play('hero',1);
  assert.equal(d.u.advancedCd,32);assert.equal(d.score,'121 点');
  assert.ok(parseInt(d.score)>parseInt(play('hero',2).score));
  assert.equal(d.branch,'shrine');assert.equal(d.path.call.name,'齐射');
  for(const [rank,adv] of [[0,[.7,0]],[1,[1.2,0]],[2,[1.2,1.2]]]){
    const result=play('hero',1,0,rank);
    assert.deepEqual(result.advance,adv);
    assert.equal(result.u.hexTime,0);
    assert.equal(result.ally.hexTime,rank===2?0:2);
    assert.equal(result.won,rank===2);
    assert.equal(result.fx.find(f=>f.command).radius,rank===2?5:4);
  }
});
test('reversing Q order, wrong focus or missing the wounded unit changes the actual effects',()=>{
  assert.deepEqual([0,1].map(i=>play('beacon',i).impact),[35,48]);
  assert.deepEqual([0,1].map(i=>play('venom',i).impact),[42,30]);
  const a=play('cross',1),b=play('cross',0);
  assert.equal(a.target.hp,b.target.hp);assert.equal(a.u.guardTime,3);
  assert.equal(a.u.attackCd,0);assert.ok(b.u.attackCd>0&&!b.u.guardTime);
  assert.equal(play('ferry',1).second.hp-play('ferry',0).second.hp,35);
});
