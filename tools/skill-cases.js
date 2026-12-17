// Run the live selection/targeting logic. No edits to the game classes.
'use strict';
const assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f);
function setup(race,other=0){
 const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
 const s=new Sim({map,races:[race,other],fog:false});
 for(const u of s.entities)if(u.type!=='base')s._remove(u);
 s._cleanup();
 const p=s.players[0];p.tier=3;
 const add=(type,x=24,y=24,t=0)=>s._spawn(t,type,{x,y},true);
 const hero=(type,x,y)=>{const u=add(type,x,y);s._xp(u,280);assert.equal(s.command(0,{type:'promote',ids:[u.id]}),'');return u};
 function cast(u,key='skill'){assert.equal(s.command(0,{type:key,ids:[u.id]}),'')}
 return {s,add,p,hero,cast};
}
{
 const {hero,add,cast}=setup(0);
 const a=hero('seeker'),t=add('heavy',29,24,1);
 cast(a,'advanced');assert.equal(t.beaconTime,6);
 cast(a);assert.equal(t.beaconTime,6);
 console.log('破云在六秒指引后立即施放，剩余标记变为',t.beaconTime);
}
{
 const {s,add,cast}=setup(0);
 const a=add('mage'),v=add('melee',25);
 v.attackCd=1;cast(v);v.hp-=10;cast(a);
 assert.equal(v.attackCd,.4);assert.equal(v.hp,v.maxHp);
 console.log('护体后接受甘霖，下次普攻等待从 1 秒降至',v.attackCd);
}
{
 const {s,hero,add,p,cast}=setup(1);
 p.tech.shrine=2;
 const a=hero('seeker'),t=add('heavy',32,24,1);
 cast(a,'advanced');
 assert.ok(t.hexTime>0);assert.equal(t.weakTime,2);assert.equal(t.slowTime,2);
 console.log('8 格葬沙命中并降攻速，落点压阵生效 2 秒');
}
{
 const run=slow=>{
  const {add,cast}=setup(1);
  const a=add('avatar'),t=add('melee',28,24,1);
  t.slowTime=slow;const before=t.hp;cast(a);return before-t.hp;
 };
 const v=[run(0),run(1)];assert.deepEqual(v,[30,42]);console.log('蛇瘴命中玄盾校尉，未减速与已减速的直接扣血',v);
}
{
 const run=power=>{
  const {s,add,cast}=setup(2);
  const a=add('seeker'),t=add('ranged',25);
  if(power)s._guard(t,{power,duration:2});
  t.hp-=5;t.cd=10;cast(a);
  return t.cd;
 };
 const v=[run(0),run(.25)];assert.deepEqual(v,[7,7]);
 console.log('受伤月轮天女，安魂曲后剩余冷却，无护体与已有 25% 护体',v);
}
{
 const {add,cast}=setup(2);
 const a=add('warden'),t=add('heavy',26,24,1);
 a.attackCd=.9;t.slowTime=2;cast(a);
 assert.equal(a.guard,.35);assert.equal(a.attackCd,0);
 console.log('流星斩命中减速目标，获得 35% 护体且普攻立即就绪');
}
{
 const {hero,add,cast,p}=setup(3);
 p.tech.shrine=1;
 const a=hero('seeker'),t=add('ranged',25);
 t.hp=20;t.cd=8;t.attackCd=1;t.slowTime=2;
 cast(a,'advanced');
 assert.deepEqual([t.hp,t.cd,t.attackCd,t.slowTime,t.guard,t.guardTime],[40,4,.4,0,.32,5]);
 console.log('忘川夜渡使队友生命 20→40，Q 冷却 8→4，普攻等待 1→0.4，解减速并获得 32% 护体');
}
{
 const {hero,add,s,p}=setup(3);
 p.tech.forge=2;
 const a=hero('warden'),t=add('heavy',26,24,1);
 assert.ok(s.command(0,{type:'advanced',ids:[a.id]}));
 assert.equal(a.advancedCd,0);assert.equal(t.hp,t.maxHp);
 console.log('傀儡伶面对单一机械目标无法施放纯精神散场，号令也不会触发');
}
for(const paired of [true,false]){
 const {add,s,p}=setup(3);
 p.tech.forge=1;
 const a=add('titan'),t=add('melee',26,24,1),d=add('melee',paired?26.8:21.2,24,1),w=add('warden',23);
 w.cd=8;s._damage(t,a,5000);
 assert.deepEqual([t.maxHp-t.hp,d.maxHp-d.hp,w.cd],paired?[78,65,3]:[98,81,3]);
 console.log('巨傀阵亡，2 格与 2.8 格校尉扣血',paired?'并盾':'分开',t.maxHp-t.hp,d.maxHp-d.hp,'傀儡伶 Q 冷却 8→3');
}
