// Live ability casts only. Node tools/order-cases.js
'use strict';
const assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f);
function set(race){
 const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
 const s=new Sim({map,races:[race,0],fog:false});
 for(const u of s.entities)if(u.type!=='base')s._remove(u);
 s._cleanup();
 const p=s.players[0];p.tier=3;
 const add=(type,x=24,y=24,t=0)=>s._spawn(t,type,{x,y},true);
 function promote(type,x,y){
  const u=add(type,x,y);s._xp(u,280);
  assert.equal(s.command(0,{type:'promote',ids:[u.id]}),'');return u;
 }
 const cast=(u,k='advanced')=>assert.equal(s.command(0,{type:k,ids:[u.id]}),'');
 return {s,add,p,promote,cast};
}
for(const rank of [0,1,2]){
 const {add,p,cast,promote}=set(0);p.tech.forge=rank;
 const a=promote('melee'),b=add('ranged',26),c=add('ranged',27.8),d=add('ranged',28.8);
 b.cd=c.cd=d.cd=7;
 cast(a);
 const v=[b.guard,b.guardTime,b.cd,c.guard,c.cd,d.guard];
 assert.deepEqual(v,[.36,5,4,rank?.32:.22,4,rank===2?.32:0]);
 console.log('坚阵',rank,'近圈与外圈',v);
}
for(const rank of [0,1,2]){
 const {p,add,promote,cast}=set(0);
 p.tech.shrine=rank;
 const h=promote('ranged'),w=add('worker',24,23),t=add('melee',30,24,1);
 const troops=Array.from({length:9},(_,i)=>add('melee',24+(i%3-1),25+Math.floor(i/3)));
 for(const u of [h,w,...troops])u.attackCd=1.6;
 cast(h);
 assert.equal(t.breakTime,4);
 assert.equal(w.attackCd,1.6);
 assert.equal(troops.filter(u=>u.attackCd<1.6).length,rank===2?7:5);
 assert.ok(Math.abs(h.attackCd-(rank?.4:.9))<.00001);
 console.log('齐射',rank,'生效含本人',1+troops.filter(u=>u.attackCd<1.6).length);
}
for(const rank of [0,1]){
 const {p,add,promote,cast}=set(1);p.tech.forge=rank;
 const h=promote('melee'),u=add('melee',25);
 cast(h);assert.deepEqual([u.fury,u.furyTime,u.surgeTime],rank?[.4,4,4]:[.38,5,4]);
 console.log('赤尾驳',rank,u.fury,u.furyTime);
}
{
 const {p,add,promote,cast}=set(1);p.tech.shrine=2;
 const h=promote('seeker'),near=add('melee',21,24,1),far=add('melee',32,24,1);
 h.order={type:'attack',target:far.id};cast(h);
 assert.deepEqual([near.slowTime,near.weakTime,near.hexTime,far.slowTime,far.weakTime,far.hexTime],[0,0,0,2,2,4.5]);
 console.log('压阵与陷砂同时命中前方远敌，身后近敌不受影响');
}
{
 const {s,p,add,promote,cast}=set(2);p.tech={forge:1,shrine:2};
 const a=promote('ranged'),b=promote('vanguard',25),u=add('mage',26),v=add('melee',27);
 add('heavy',29,25,1);u.cd=10;u.hp-=10;u.silenceTime=3;
 cast(a);assert.deepEqual([u.cd,u.silenceTime],[7,3]);
 cast(b);assert.deepEqual([u.cd,u.silenceTime],[2,0]);
 assert.equal(v.cd,0);
 console.log('星转与归剑让 Q 剩余冷却 10→7→2，并解除禁法');
}
{
 const {p,add,promote,cast}=set(2);p.tech.shrine=2;
 const h=promote('seeker'),u=add('ranged',25),v=add('mage',28.5);
 for(const w of [u,v]){w.hp-=60;w.silenceTime=w.slowTime=w.hexTime=2;w.cd=10}
 cast(h);assert.deepEqual([u.slowTime,u.hexTime,u.silenceTime,u.cd,v.slowTime,v.hexTime,v.silenceTime,v.cd],[0,0,0,7,0,0,2,7]);
 console.log('织梦蝶专精，近友解禁法，4.5 格只享星转与治疗');
}
for(const rank of [0,1]){
 const {p,add,promote,cast}=set(3);p.tech.forge=rank;
 const h=promote('melee'),b=add('ranged',26),c=add('ranged',27);
 add('melee',27,25,1);b.hp=b.maxHp/2;c.hp=c.maxHp/2-1;
 cast(h);
 assert.deepEqual([b.hp-b.maxHp/2,c.hp-c.maxHp/2+1],rank?[18,36]:[12,24]);
 console.log('还魂',rank,'恰好半血与差一点半血',b.hp-b.maxHp/2,c.hp-c.maxHp/2+1);
}
for(const rank of [0,1]){
 const {p,add,promote,cast}=set(3);p.tech.shrine=rank;
 const a=promote('seeker'),b=add('melee',26),c=add('melee',27);
 for(const u of [b,c]){u.attackCd=.9;u.hp=u.maxHp*(rank?.7:.5)}
 c.hp--;cast(a);
 assert.ok(Math.abs(b.hp-b.maxHp*(rank?.7:.5))<.0001);
 assert.ok(Math.abs(c.hp-c.maxHp*(rank?.7:.5)-19)<.0001);
 assert.ok([b,c].every(u=>Math.abs(u.attackCd-.3)<.0001));
 console.log('引灯',rank,'严格低于门槛才治疗，双方都提前普攻');
}
