'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function field(side=0,opponent=1){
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
  const h=add('avatar',24),d=DATA.races[2].defs.avatar;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move,ledger};
}

const strike=(s,a,t)=>s._strike(a,t,DATA.races[a.race].defs[a.type]);

function point(s,h,t){
  assert.equal(s.command(h.team,{type:'attack',ids:[h.id],target:t.id}),'');
}

for(const side of [0,1])test('孤星 · 先星转再问接应，禁法封攻仍能移动，换边 '+side,()=>{
 const {s,h,foe,team,add,cmd,hero,cast,step,log}=field(side);
 const t=add('heavy',29,24,foe),a=add('ranged',22);
 s.players[team].tech.shrine=1;
 hero(h);point(s,h,t);a.cd=7;a.hexTime=5;cast();
 assert.equal(a.cd,4);assert.equal(a.hexTime,0);
 assert.equal(t.hexTime,3);assert.equal(h.advancedCd,37);
 step(31);assert.equal(log().mode,'start');assert.ok(!t.silenceTime);
 step(1);assert.equal(log().mode,'lock');assert.equal(log().extra,2.2);
 assert.equal(log().count,1);assert.equal(s.zeniths.length,0);
 assert.match(cmd(t,'skill'),/禁法/);
 const hp=h.hp;strike(s,t,h);assert.equal(h.hp,hp);
 assert.equal(s.command(foe,{type:'move',ids:[t.id],x:34,y:24}),'');step(13);
 assert.ok(t.x>29);assert.ok(t.sealUntil>s.time);step(33);
 assert.ok(!t.silenceTime&&t.sealUntil<=s.time);add('melee',t.x,25.2);assert.equal(cmd(t,'skill'),'');
});

test('接应看结算帧，普通地空战兵有效，英雄、工人和房屋无效',()=>{
 for(const type of ['melee','flyer','hero','worker','house']){
   const {s,h,foe,add,hero,cast,step,log}=field();
   const t=add('heavy',29,24,foe),a=add(type==='hero'?'melee':type,33,24,foe);
   if(type==='hero')hero(a);
   hero(h);point(s,h,t);cast();step(31);a.x=31.25;step(1);
   const guard=['melee','flyer'].includes(type);
   assert.equal(log().mode,guard?'guard':'lock',type);
   assert.equal(log().targets.length,Number(guard));assert.equal(!!t.silenceTime,!guard);
 }
});

test('同队接应不向视野外泄露兵种，出圈后无残留保护',()=>{
 for(const exit of [true,false]){
   const {s,h,d,team,foe,add,hero,cast,step,log}=field();
   const t=add('heavy',29,24,foe),a=add('melee',31,24,foe);
   s.visible=(k,x)=>k!==team||x<30.8;
   hero(h);point(s,h,t);cast();assert.equal(s.zenithCover(t,d.advanced.zenith,team),undefined);
   assert.equal(a.hp,a.maxHp);assert.equal(s.zenithCover(t,d.advanced.zenith),a);
   if(exit)a.x=31.251;
   step(32);assert.equal(log().mode,exit?'lock':'guard');assert.deepEqual(log().targets,[]);
 }
});

test('双方阵亡、失去视野与拉开距离都能中断，重新进入无效',()=>{
 for(const mode of ['down','lost','fog','far']){
   const {s,h,foe,add,hero,cast,step,log}=field();
   const t=add('heavy',29,24,foe);hero(h);point(s,h,t);cast();
   if(mode==='down'||mode==='lost')s._remove(mode==='down'?t:h);
   if(mode==='fog')s.visible=()=>false;
   if(mode==='far')t.x=33.01;
   step(1);s.visible=()=>true;t.x=29;step(33);
   assert.equal(log().mode,mode);assert.equal(log().count,0);assert.ok(!s.zeniths.length&&!t.silenceTime);
 }
});

test('点名建筑与工人只结算直接效果，波及目标不带标记，秒杀不报封攻',()=>{
 for(const type of ['tower','worker','melee']){
   const {s,h,foe,add,hero,cast,log}=field();
   const t=add(type,29,24,foe),a=add('heavy',29,26.15,foe);
   if(type==='melee')t.hp=1;
   hero(h);point(s,h,t);cast();
   assert.equal(log().mode,'instant');assert.equal(s.zeniths.length,0);
   assert.ok(a.hp<a.maxHp);assert.equal(a.hexTime,3);
 }
});

test('普攻不弹迷雾，星火优先两名可见战兵，含边界',()=>{
 const {s,h,foe,add,cmd}=field();
 const t=add('heavy',29.1,24,foe),b=add('worker',29.9,24,foe),v=add('melee',30.1,24,foe);
 const a=add('melee',32.85,24,foe),c=add('ranged',32.1,24,foe);
 s.visible=(k,x)=>x!==v.x;
 strike(s,h,t);assert.ok(a.hp<a.maxHp);assert.equal(v.hp,v.maxHp);
 a.x=29.1;a.y=26;
 const hp=[b.hp,a.hp,c.hp];point(s,h,t);assert.equal(cmd(h,'skill'),'');
 assert.equal(b.hp,hp[0]);assert.equal(v.hp,v.maxHp);assert.ok(a.hp<hp[1]&&c.hp<hp[2]);
});

test('自动留星火等待孤星，手动与低血量可提前打出，移动中不抢方向',()=>{
 for(const mode of ['auto','manual','low']){
   const {s,h,foe,add,hero,cmd,step,move}=field();
   const t=add('heavy',29,24,foe);
   hero(h);h.autoE=true;move(20);s._autoCast(h);assert.equal(h.advancedCd,0);
   point(s,h,t);s._autoCast(h);assert.equal(s.zeniths.length,1);
   h.autoE=false;h.autoQ=true;s._autoCast(h);assert.equal(h.cd,0);
   if(mode==='manual')assert.equal(cmd(h,'skill'),'');
   if(mode==='low')h.hp=1;
   if(mode==='auto')step(33);
   s._autoCast(h);assert.ok(h.cd>0);
 }
});

test('AI 只选可见目标，守方不改撤退或坚守指令，只动一名可达战兵',()=>{
 const {s,h,team,foe,d,hero,add,cast}=field();
 const t=add('heavy',29,24,foe),a=add('melee',32,24,foe),b=add('melee',32,25,foe);
 const bot=new Bot(s,foe,2,'tech');bot.army=[t,a,b];
 hero(h);s.visible=()=>false;
 assert.equal(s.zenithTarget(h,d.advanced,true,[t,a,b]),null);
 s.visible=()=>true;point(s,h,t);cast();
 const f=s.zeniths[0];s.time=.4;
 bot.guardStar(f);assert.equal(a.order.type,'hold');
 a.order={type:'move',x:35,y:24};b.order={type:'idle'};
 bot.guardStar(f);assert.equal(a.order.x,35);assert.equal(b.order.type,'move');
 const old=b.order;a.order={type:'idle'};bot.guardStar(f);
 assert.equal(a.order.type,'idle');assert.equal(b.order,old);
});
