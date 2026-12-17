'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function field(side=0,opponent=1){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const team=side,foe=1-side,s=new Sim({map,races:side?[opponent,3]:[3,opponent],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};
    u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const cmd=(u,type)=>s.command(u.team,{type,ids:[u.id]});
  const hero=u=>{s._xp(u,280);assert.equal(cmd(u,'promote'),'')};
  const h=add('avatar',24),d=DATA.races[3].defs.avatar;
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

function lit(side=0){
  const f=field(side),{h,team,foe,s,add,cast,hero}=f;
  const t=add('heavy',29,24,foe),a=add('ranged',22),b=add('ranged',27,26,foe);
  s.players[team].tech.shrine=1;
  hero(h);t.hp=1;a.hp=12;point(s,h,t);cast();return {...f,t,a,b};
}

test('夜游神 · 拘魄锁定最低血比，四成才是分界，点名和迷雾不抢人',()=>{
 for(const hp of [79,80]){
   const {s,h,cmd,add,foe,d}=field(),a=add('melee',30.35,24,foe),b=add('melee',26,24,foe),c=add('ranged',27,24,foe);
   c.hp=1;a.maxHp=200;a.hp=hp;s.visible=(k,x)=>x!==c.x;
   point(s,h,b);assert.equal(s.reapTarget(h,d.skill),a);
   assert.equal(cmd(h,'skill'),'');assert.equal(a.hp,hp-(hp===79?78:39));
   assert.equal(c.hp,1);assert.equal(b.hp,b.maxHp);assert.equal(h.cd,19);
 }
});

test('普通击杀与拘魄收尾均只缩至 1.25 秒，不延长已接近就绪的冷却',()=>{
 for(const how of ['skill','strike','almost']){
   const {s,h,cmd,add,foe,step}=field(),a=add('melee',29,24,foe);
   a.hp=2;
   if(how==='skill')assert.equal(cmd(h,'skill'),'');
   else{h.cd=how==='almost'?.5:8;strike(s,h,a)}
   assert.equal(h.cd,how==='almost'?.5:1.25);
   if(how==='almost')continue;
   const b=add('melee',29,23,foe);b.hp=4;step(24);assert.match(cmd(h,'skill'),/冷却/);
   step(1);assert.equal(cmd(h,'skill'),'');assert.equal(h.cd,1.25);
 }
});

test('工人、建筑与守兽不给拘魄续斩，也不让鬼市巡更得灯',()=>{
 for(const type of ['worker','wild','house']){
   const {s,h,cmd,add,foe,hero,cast,log}=field();
   const target=()=>type==='wild'?s.spawnWild({x:28,y:24},0):add(type,28,24,foe);
   const t=target();t.hp=1;
   if(type==='house'){h.cd=19;strike(s,h,t)}else assert.equal(cmd(h,'skill'),'');
   assert.equal(h.cd,19);hero(h);
   const v=target();v.hp=1;point(s,h,v);cast();
   assert.equal(log().mode,'empty');assert.equal(h.cd,19);assert.ok(!h.watch);
 }
});

for(const side of [0,1])test('回灯 · 引灯立即结算，移动交灯，远处主击两次后耗尽，换边 '+side,()=>{
 const {s,h,a,b,step,log,move,foe,add}=lit(side);
 assert.equal(log().mode,'carry');assert.equal(h.advancedCd,34);
 assert.equal(a.hp,32);assert.ok(b.silenceTime>0);assert.ok(!a.lamp);
 move(21);step(1);assert.equal(a.lamp,h.watch);assert.equal(log().mode,'ward');
 assert.equal(h.cd,6);assert.equal(log().ally,a.id);
 const v=add('melee',26,24,foe);v.hp=1;strike(s,h,v);assert.equal(h.cd,6);
 const hp=a.hp;
 for(let i=1;i<=2;i++){assert.equal(strike(s,b,a),0);assert.equal(log().count,i);assert.equal(a.hp,hp)}
 assert.equal(log().mode,'spent');assert.ok(!a.lamp&&!h.watch);
 assert.ok(strike(s,b,a)>0);assert.ok(a.hp<hp);step(1);assert.equal(s.watchfires.length,0);
});

test('三格内普攻、塔、技能伤害都绕过护送，挡箭只算战兵主击',()=>{
 const {s,h,a,b,step,log,move,foe,add}=lit();
 move(20);step(1);a.hp=a.maxHp;b.x=a.x+3;b.y=a.y;
 assert.ok(strike(s,b,a)>0);assert.equal(log().count,0);
 b.x+=.001;assert.equal(strike(s,b,a),0);assert.equal(log().count,1);
 const tower=add('tower',27,21,foe);
 a.hp=a.maxHp;assert.ok(strike(s,tower,a)>0);assert.equal(log().count,1);
 a.hp=a.maxHp;assert.ok(s._hit(b,a,DATA.races[b.race].defs.ranged.basic,10)>0);
 assert.equal(log().count,1);assert.ok(h.watch);
});

test('回灯选最低血比普通战兵，不能选英雄、工人或正好七成，停止与定身不交灯',()=>{
 const {s,h,a,step,move,add,hero,cmd}=lit();
 const b=add('ranged',20),c=add('melee',22,23),w=add('worker',24,23);
 hero(c);c.hp=w.hp=1;b.hp=8;assert.equal(s.lampPatient(h),b);
 b.hp=70;b.maxHp=100;assert.equal(s.lampPatient(h),a);
 cmd(h,'stop');step(1);assert.ok(!a.lamp);h.rootTime=.6;move(20);step(2);
 assert.ok(!a.lamp);step(13);assert.equal(a.lamp,h.watch);
});

test('回灯不重复获得，移动时自动 Q 不抢灯，手动可立即继续拘魄',()=>{
 const {s,h,a,b,step,move,cmd,log}=lit();
 b.hp=2;h.autoQ=true;s._autoCast(h);assert.equal(b.hp,2);
 move(20);s._autoCast(h);assert.equal(b.hp,2);
 assert.equal(cmd(h,'skill'),'');assert.equal(log().mode,'chase');
 assert.equal(h.cd,1.25);assert.equal(b.hp,0);step(1);assert.ok(!h.watch&&!a.lamp);
});

test('打伤后仅帝君亲自击杀才得灯，过期与队友补刀不计',()=>{
 for(const how of ['ally','late','self']){
   const {s,h,hero,foe,add,log,step,cast}=field(),t=add('heavy',29,24,foe),u=add('ranged',26);
   hero(h);point(s,h,t);cast();assert.equal(log().mode,'hunt');
   if(how==='late')step(100);
   t.hp=1;strike(s,how==='ally'?u:h,t);
   if(how==='self'){assert.equal(log().mode,'carry');step(80);assert.equal(log().mode,'expired')}
   else{step(100);assert.equal(log().mode,'miss')}
 }
});

test('护送受死亡、距离、晋升和三秒限制，结束后不再挡击',()=>{
 for(const m of ['lost','down','far','promoted','end']){
   const {s,h,a,move,step,hero,log,cmd}=lit();move(21);step(1);cmd(h,'stop');
   if(m==='lost')s._remove(h);
   if(m==='down')s._remove(a);
   if(m==='far')h.x=a.x+6.01;
   if(m==='promoted')hero(a);
   step(m==='end'?60:1);
   assert.equal(log().mode,m);assert.ok(!a.lamp&&!h.watch);assert.equal(log().count,0);
 }
});

test('自动不抢撤退方向，AI 只根据可见威胁回护，坚守不自动移动',()=>{
 const {s,h,a,b,cmd,team,step}=lit(),bot=new Bot(s,team,2,'tech');
 bot.army=[h,a];bot.enemies=[b];a.hp=44;
 cmd(h,'hold');bot.returnLamp(h);assert.equal(h.order.type,'hold');
 cmd(h,'stop');s.visible=()=>false;bot.returnLamp(h);assert.notEqual(h.order.type,'move');
 s.visible=()=>true;bot.returnLamp(h);assert.equal(h.order.type,'move');
 step(1);assert.equal(a.lamp,h.watch);
});
