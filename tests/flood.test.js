'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function field(side=0,opponent=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const team=side,foe=1-side,s=new Sim({map,races:side?[opponent,1]:[1,opponent],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};
    u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const cmd=(u,type)=>s.command(u.team,{type,ids:[u.id]});
  const hero=u=>{s._xp(u,280);assert.equal(cmd(u,'promote'),'')};
  const h=add('avatar',24),d=DATA.races[1].defs.avatar;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move,ledger};
}

const strike=(s,a,t)=>s._strike(a,t,DATA.races[a.race].defs[a.type]);

function setup(side=0){
 const f=field(side),{s,h,hero,foe,add}=f;
 hero(h);
 const t=add('heavy',31,24,foe);
 const pin=v=>assert.equal(s.command(h.team,{type:'attack',target:v.id,ids:[h.id]}),'');
 pin(t);t.slowTime=3;
 return {...f,t,pin};
}
test('相柳 · 分击与瘴潮都不能击中雾中部队，也不挤占可见副目标',()=>{
 const {s,h,foe,team,add}=field();s.players[team].tech.shrine=2;
 const t=add('melee',28,24,foe),hidden=add('ranged',28.25,24,foe);
 const a=[.75,1,1.35,2.5,2.7].map(d=>add('ranged',28+d,24,foe));
 s.visible=(_,x)=>x!==hidden.x;
 strike(s,h,t);
 assert.equal(hidden.hp,hidden.maxHp);assert.ok(!hidden.burnTime);
 assert.deepEqual(a.map(u=>u.maxHp-u.hp),[9,9,0,0,0]);
 assert.deepEqual(a.map(u=>!!s.snakePoison(h,u)),[true,true,true,true,false]);
});
test('蛇瘴 · 原有减速逐人判定，未晋升也能吃到蝎子的先手',()=>{
 const {s,h,add,foe,cmd}=field();
 const t=add('ranged',29,24,foe),a=add('ranged',29,25,foe),scorpion=add('seeker',25);
 strike(s,scorpion,t);assert.ok(t.slowTime>0);
 const hp=t.hp;assert.equal(cmd(h,'skill'),'');
 assert.equal(hp-t.hp,49);assert.equal(a.maxHp-a.hp,35);
 assert.ok(s.snakePoison(h,a));assert.equal(s.floods.length,0);
});
test('分潮 · 蛇毒与减速可以点名。普通火、过期毒、空军、工人、建筑和迷雾不能',()=>{
 const {s,h,t,d,foe,add}=setup();
 const valid=a=>s.floodPin(h,d.advanced,a);
 t.slowTime=0;s._ignite(add('flyer',23),t,3);assert.ok(!valid(t));
 s._ignite(add('vanguard',23,23),t,5);assert.equal(valid(t),t);
 s.tick+=60;assert.ok(!valid(t));t.slowTime=1;
 t.x=32.25;assert.equal(valid(t),t);
 t.x+=.001;assert.ok(!valid(t));t.x=30;
 for(const type of ['worker','house','flyer']){const a=add(type,27,23,foe);a.slowTime=1;assert.ok(!valid(a))}
 s.visible=()=>false;assert.ok(!valid(t));assert.ok(s.command(h.team,{type:'advanced',ids:[h.id]}));
 assert.equal(h.advancedCd,0);
});
test('近身毒雨 · 取消点名可保留五秒群体减速，打空军，不打楼，压阵从蛇祖发出',()=>{
 const {s,h,cast,add,cmd,foe,t,log}=setup();
 s.players[h.team].tech.shrine=1;t.x=30.1;
 const a=add('flyer',27,25,foe),fort=add('house',28,21,foe);
 assert.equal(cmd(h,'stop'),'');cast();assert.equal(log().mode,'local');
 assert.equal(t.slowTime,5);assert.equal(a.slowTime,5);assert.equal(t.weakTime,0);assert.equal(a.weakTime,3);
 assert.equal(fort.hp,fort.maxHp);assert.ok(s.snakePoison(h,t));assert.equal(s.floods.length,0);
});
for(const side of [0,1])test('分潮 · 先压阵，26 帧后在原位命中并向水道两侧推离，出生侧 '+side,()=>{
 const {s,h,cast,step,add,foe,t,log}=setup(side);
 s.players[h.team].tech.shrine=2;
 const a=add('melee',28,23.2,foe),v=add('ranged',29,24.8,foe);
 const hp=t.hp;cast();assert.equal(h.advancedCd,37);assert.equal(a.weakTime,3);assert.equal(t.weakTime,0);assert.equal(log().mode,'start');
 h.order={type:'hold'};step(25);assert.equal(t.hp,hp);assert.equal(a.y,23.2);
 step(1);assert.ok(t.hp<hp&&a.y<23&&v.y>25);
 assert.equal(log().mode,'split');assert.equal(log().count,3);assert.ok(log().amount<=6.61);
 assert.equal(log().extra,log().targets.reduce((n,z)=>n+z.amount,0));assert.equal(s.floods.length,0);
 assert.ok(s.snakePoison(h,a));assert.equal(a.order.type,'hold');
});
test('分潮 · 横移或断视野可躲，锁定地面原位，不追着原目标走',()=>{
 for(const mode of ['dodge','hidden','swap','air']){
   const {s,h,t,foe,cast,add,log}=setup();cast();const f=s.floods[0];
   t.y=26;const a=add(mode==='air'?'flyer':'ranged',30,24,foe);
   if(mode==='hidden')s.visible=()=>false;if(mode==='dodge')a.y=25.251;
   s.time=f.until;s.tick=26;s._floodStep(f);
   assert.equal(t.hp,t.maxHp);assert.equal(f.y,24);
   assert.equal(log().mode,mode==='swap'?'split':'miss');
   assert.equal(a.hp<a.maxHp,mode==='swap');
 }
});
test('分潮 · 落点优先至多三个，墙体和其他单位挡住推移，不穿人',()=>{
 const {s,t,foe,cast,add,log}=setup();
 const far=add('ranged',25,24,foe);
 for(const x of [27,29])add('ranged',x,23,foe);
 const block=add('worker',31,24.68,foe);
 cast();const f=s.floods[0];s.time=f.until;s.tick=26;s._floodStep(f);
 assert.equal(log().targets.length,3);assert.equal(far.hp,far.maxHp);assert.ok(t.hp<t.maxHp);
 assert.ok(t.y<block.y&&t.y<=24.22);assert.equal(block.hp,block.maxHp);
});
test('分潮 · 调整近端改推向，拉开超过十格或施法者阵亡中断',()=>{
 for(const mode of ['left','right','far','lost']){
   const {s,h,foe,add,t,cast,log}=setup();const a=add('ranged',27.5,24,foe);
   cast();const f=s.floods[0];
   if(mode==='lost')s._remove(h);else if(mode==='far')h.x=20.99;else h.y+=mode==='left'?1.5:-1.5;
   s.time=f.until;s.tick=26;s._floodStep(f);
   if(mode==='left'||mode==='right')assert.ok(mode==='left'?a.y<24:a.y>24);
   else{assert.equal(log().mode,mode);assert.equal(t.hp,t.maxHp);assert.equal(log().count,0)}
 }
});
test('分潮 · 自动与困难 AI 识别射程外的友方先手，遵守视野和撤退',()=>{
 const {s,h,t,team,d,cast,foe}=setup(),bot=new Bot(s,team,2,'tech');
 bot.enemies=[t];bot.army=[h];h.autoE=true;h.order={type:'move',x:20,y:24};
 assert.ok(!bot.useful(h,d.advanced));s._autoCast(h);assert.equal(s.floods.length,0);
 h.order={type:'idle'};s.visible=()=>false;
 assert.ok(!bot.useful(h,d.advanced));s._autoCast(h);assert.equal(s.floods.length,0);
 s.visible=()=>true;assert.ok(bot.useful(h,d.advanced));s._autoCast(h);
 assert.equal(s.floods[0].primary,t.id);
});
