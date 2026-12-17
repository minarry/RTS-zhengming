'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function field(side=0,opponent=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const team=side,foe=1-side,s=new Sim({map,races:side?[opponent,2]:[2,opponent],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};
    u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const cmd=(u,type)=>s.command(u.team,{type,ids:[u.id]});
  const hero=u=>{s._xp(u,280);assert.equal(cmd(u,'promote'),'')};
  const h=add('titan',24),d=DATA.races[2].defs.titan;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move,ledger};
}

const pin=(s,h,t)=>assert.equal(s.command(h.team,{ids:[h.id],type:'attack',target:t.id}),'');

const strike=(s,a,t)=>s._strike(a,t,DATA.races[a.race].defs[a.type]);

test('莲台找战兵而非工人英雄，跳过强护体，在 2.8 格边界优先低血比',()=>{
  const {s,h,foe,add,hero}=field();
  const a=add('ranged',26.8),b=add('melee',25),c=add('heavy',23),w=add('worker',22),u=add('mage',25,25);
  hero(u);u.hp=w.hp=c.hp=1;a.hp=25;
  s._guard(c,{power:.46,duration:5});strike(s,h,add('heavy',25,24,foe));
  assert.equal(h.guard,.25);assert.equal(a.guard,.25);assert.equal(a.guardTime,2);assert.equal(c.guard,.46);
  for(const x of [u,w,b])assert.ok(!x.guardTime);
});
test('护众须受击存活，穿护与工人无效，单次护体不重复，每名法相上限三次',()=>{
  const {s,h,foe,add,d}=field();
  const a=add('melee',25),v=add('heavy',26,24,foe),w=add('worker',27,24,foe);
  const credit=()=>{a.guardTime=0;s._lotusGuard(h,d.petals)};
  credit();s._damage(v,a,4,1);s._damage(w,a,4);assert.equal(h.xp,0);
  s._damage(v,a,4);s._damage(v,a,4);assert.equal(h.xp,45);
  for(let i=0;i<4;i++){credit();s._damage(v,a,4)}
  assert.equal(h.petals,3);assert.equal(h.level,2);assert.equal(h.xp,85);
});
test('过期、阵亡、晋升和护援者已到四级均不发护众经验',()=>{
  for(const mode of ['expired','death','hero','veteran']){
    const {s,h,foe,add,d,hero}=field(),a=add('melee',25),v=add('heavy',26,24,foe);
    s._lotusGuard(h,d.petals);
    if(mode==='expired')s.tick+=40;
    if(mode==='hero')hero(a);
    if(mode==='veteran')s._xp(h,280);
    const old=h.xp;
    s._damage(v,a,mode==='death'?9999:8);assert.equal(h.xp,old);
  }
});
test('金身只计自身实际减免，扣除剑宗首击，穿护、敌工与友军受击无蓄量',()=>{
  const {s,h,team,add,foe,hero,cast}=field(1),v=add('ranged',26,24,foe),a=add('melee',26);
  hero(h);s.players[team].tech.forge=1;cast();
  s._damage(v,a,30);assert.equal(h.lotus.extra,0);
  // Hero and first-hit protection reduce the unguarded hit to 25. Only
  // the additional 12 prevented by the active shield go into the reserve.
  assert.equal(s._damage(v,h,100),13);assert.equal(h.lotus.extra,12);
  s._damage(v,h,10,1);s._damage(add('worker',27,24,foe),h,10);assert.equal(h.lotus.extra,12);
  s._damage(v,h,100,.5);assert.equal(h.lotus.extra,28);
  s._damage(v,h,190);assert.equal(h.lotus.extra,89);
  s._damage(v,h,60);assert.equal(h.lotus.extra,96);
});
test('先自疗 32，起势与禁法均阻止还愿。第二次 E 不刷新号令、队友护体与冷却',()=>{
  const {s,h,add,hero,foe,cast,cmd,step,log}=field(),v=add('heavy',26,24,foe),a=add('heavy',22),b=add('titan',24,26);
  hero(h);h.hp-=70;a.hp=10;b.hp=80;a.cd=16;cast();
  assert.equal(h.hp,h.maxHp-38);assert.equal(a.hp,10);
  s._damage(v,h,320);assert.match(cmd(h,'advanced'),/起势/);
  step(12);h.silenceTime=1;assert.match(cmd(h,'advanced'),/禁法/);h.silenceTime=0;
  const cd=h.advancedCd,guard=a.guardTime,q=a.cd;
  cast();assert.equal(a.hp,70);assert.equal(b.hp,116);assert.equal(a.guardTime,guard);
  assert.equal(h.guardTime,0);assert.equal(h.advancedCd,cd);assert.equal(a.cd,q);
  assert.equal(log().amount,96);assert.equal(log().count,2);assert.equal(log().mode,'release');
  assert.match(cmd(h,'advanced'),/冷却/);
});
test('还愿按再按时的位置，限普通地面战兵，超距或没有伤兵不消耗金身',()=>{
  const {s,h,add,hero,foe,cast,cmd,step}=field();
  const v=add('heavy',26,24,foe),u=add('melee',26,26);
  hero(u);hero(h);for(const x of [u,add('worker',23),add('flyer',22)])x.hp=1;
  cast();step(13);assert.match(cmd(h,'advanced'),/尚未/);s._damage(v,h,100);
  const a=add('ranged',28.251);a.hp=16;assert.match(cmd(h,'advanced'),/靠近/);
  assert.ok(h.lotus);a.x=28.25;cast();assert.equal(a.hp,48);assert.equal(u.hp,1);
});
test('金身过期、破护、阵亡均清空，复盘不把储量当治疗',()=>{
  for(const mode of ['end','break','lost']){
    const {s,h,add,hero,foe,cast,step,log}=field(),v=add('heavy',26,24,foe);
    hero(h);cast();s._damage(v,h,100);
    if(mode==='lost')s._damage(v,h,5000);
    if(mode==='break')h.guardTime=0;
    step(mode==='end'?101:1);
    assert.ok(!h.lotus);assert.equal(log().mode,mode);assert.equal(log().amount,0);assert.equal(log().extra,32);
  }
});
test('双自动与电脑只在看见接战后开盾，急救优先、缺血明王守盾到最后一秒',()=>{
  const {s,h,hero,add,foe,d,cast,step}=field(),a=add('melee',26),v=add('melee',25,24,foe);
  hero(h);a.hp=16;h.hp-=12;const visible=s.visible;s.visible=()=>false;
  assert.equal(s.lotusReady(h,d.advanced),false);s.visible=visible;
  assert.equal(s.lotusReady(h,d.advanced),true);cast();s._damage(v,h,75);step(13);
  assert.equal(s.lotusReady(h,d.advanced),true);h.hp=50;assert.equal(s.lotusReady(h,d.advanced),false);
  h.autoE=true;step(76);assert.ok(!h.lotus);assert.ok(a.hp>16);
});
test('剑宗专精普攻回转两技，提前还愿不能再减冷却或重复归剑',()=>{
  for(const rank of [1,2]){
    const {s,h,add,foe,hero,cast,step}=field(),v=add('heavy',25,24,foe),a=add('melee',22);
    hero(h);s.players[0].tech.forge=rank;h.cd=21;a.hp=22;cast();
    assert.equal(h.cd,16);assert.equal(h.advancedCd,37);
    strike(s,h,v);assert.equal(h.cd,rank===2?14:16);assert.equal(h.advancedCd,rank===2?36:37);
    s._damage(v,h,100);step(12);const before=[h.cd,h.advancedCd,a.cd];
    cast();assert.deepEqual([h.cd,h.advancedCd,a.cd],before);
  }
});
test('慈航覆盖 4.25 格边界，不治疗建筑和圈外兵',()=>{
  const {h,add,cmd}=field(),a=add('ranged',28.25),b=add('mage',28.251),c=add('tower',25);
  for(const x of [a,b,c])x.hp=10;
  assert.equal(cmd(h,'skill'),'');assert.deepEqual([a.hp,b.hp,c.hp],[36,10,10]);
});
