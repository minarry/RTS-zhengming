'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const file of ['data','affinity','terrain','sim','missions','annals'])require('../src/'+file);

const {alive,distance,order,play,tactics,basic}=require('./mission-player');
function chapter(r,i,choice=0,assist=false){
  const cfg=StoryMission.config(r,i,choice,assist),s=new Sim({...cfg,humanTeams:[0]});
  return {s,m:new StoryMission(s,cfg.story)};
}

for(let r=0;r<4;r++)for(let i=0;i<4;i++)for(const choice of i===3?[0,1]:[0]){
  const volume=Annals.volumes[r],name=volume.chapters[i].title;
  test(volume.name+' · '+name+(i===3?' · 援军 '+(choice+1):'')+' 可三星通关',()=>{
    const game=chapter(r,i,choice),{s,m}=game;
    assert.equal(m.hero.type,volume.unit);
    assert.equal(m.hero.level,[1,2,4,4][i]);
    assert.equal(m.hero.hero,i===3);
    assert.equal(s.players[0].tier,[1,2,2,3][i]);
    if(i===2)assert.equal(s.promoteError(m.hero),'');
    if(i===3)assert.equal(s.players[0].tech[choice?'shrine':'forge'],2);
    if(i===3)assert.deepEqual(m.party.slice(-2).map(u=>u.type),choice?['seeker','avatar']:['warden','titan']);
    play(game,tactics);
    assert.equal(s.winner,0,m.failed||m.status);
    assert.ok(m.turned&&m.records.some(e=>e.text===m.chapter.turn));
    assert.ok(alive(m.hero));
    assert.ok(m.bonus,m.plan.bonus);
    assert.equal(m.stars,3);
    if(m.cart){
      assert.ok(m.halfway&&alive(m.cart)&&distance(m.cart,m.exit)<=3);
      assert.ok(m.party.some(u=>alive(u)&&!u.air&&distance(u,m.exit)<=4));
    }
    if(m.depot)assert.ok(m.onDuty&&alive(m.depot)&&m.wave===3&&!m.enemy.some(alive));
    if(m.kind==='star')assert.equal(s.war.stats[0].stars,1);
    if(m.kind==='split')assert.ok(s.war.count(0)>=2&&m.elapsed>=100);
    if(m.kind==='rescue')assert.ok(alive(m.rescued)&&!m.enemy.some(alive));
    if(m.targets.length)assert.ok(!m.targets.some(alive));
  });
}

test('缺少英雄存活和战术奖励仍可取得基础通关星',()=>{
  const game=chapter(0,0),{s,m}=game;
  basic(s,m);
  play(game);
  assert.equal(s.winner,0);
  assert.ok(!alive(m.hero)&&!m.bonus);
  assert.equal(m.stars,1);
});

test('列传保留据点争夺，过 90 秒后仍不累计威望，战兵先抵渡口不能代替墨工',()=>{
  const game=chapter(0,3),{s,m}=game;
  order(s,m.party,'attackMove',m.exit);
  play(game,null,45);
  assert.ok(m.party.some(u=>alive(u)&&!u.air&&distance(u,m.exit)<=4));
  assert.ok(!m.follow&&!m.halfway&&distance(m.cart,m.exit)>3);
  assert.equal(s.winner,null);
  for(const [n,site] of s.war.sites.slice(1).entries())
    order(s,m.party.filter((_,i)=>i%2===n),'attackMove',site);
  play(game,null,90);
  assert.ok(s.war.count(0)>=2);
  play(game,null,110);
  assert.ok(s.war.count(0)>=2);
  assert.deepEqual(s.war.score,[0,0]);
  assert.equal(s.winner,null);
});

test('援助增加可用兵力和时限，并延后信使脱身',()=>{
  const normal=chapter(1,0),easy=chapter(1,0,0,true);
  assert.ok(easy.m.deadline>normal.m.deadline&&easy.m.party.length>normal.m.party.length);
  play(normal);
  play(easy,null,normal.s.time);
  assert.equal(normal.s.winner,1);
  assert.equal(easy.s.winner,null);
});

for(const [r,i,reason] of [
  [1,0,/信使/],[2,2,/敌方夺走星陨/],[1,2,/前哨已被摧毁/],
  [0,2,/时限/],[3,3,/时限/],[0,3,/护送对象/],[3,2,/护送对象/]
]){
  test(Annals.volumes[r].chapters[i].title+' 任务失败不发星',()=>{
    const game=chapter(r,i),{s,m}=game;
    if(m.cart)order(s,[m.cart],'move',m.exit);
    play(game);
    assert.equal(s.winner,1);
    assert.match(m.failed,reason);
    assert.equal(m.stars,0);
    if(m.cart)assert.ok(!alive(m.cart));
    if(m.kind==='sky'||m.kind==='last')assert.ok(!m.onDuty&&!m.wave);
  });
}

