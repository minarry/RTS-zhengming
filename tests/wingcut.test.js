'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function field(side=0,opponent=1){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const team=side,foe=1-side,s=new Sim({map,races:side?[opponent,0]:[0,opponent],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};
    u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const cmd=(u,type)=>s.command(u.team,{type,ids:[u.id]});
  const hero=u=>{s._xp(u,280);assert.equal(cmd(u,'promote'),'')};
  const h=add('avatar',24),d=DATA.races[0].defs.avatar;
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

for(const side of [0,1])test('点兵能越过建筑，衔焰随行，齐射只结算一次 · '+side,()=>{
  const {s,team,foe,h,hero,add,cmd,cast,log,step}=field(side);
  const house=add('house',21,24,foe),t=add('heavy',29,24,foe);
  const a=add('melee',30,24,foe),b=add('ranged',30.5,24,foe),v=add('melee',31,24,foe);
  const ally=add('ranged',23,24);ally.attackCd=2;
  s.players[team].tech.shrine=2;
  hero(h);point(s,h,t);cast();
  assert.equal(house.hp,house.maxHp);assert.equal(log().mode,'start');
  assert.equal(log().extra,t.maxHp-t.hp);assert.equal(t.burnPower,6);assert.equal(ally.attackCd,.8);
  assert.ok(cmd(h,'advanced'));assert.equal(h.advancedCd,35);
  step(35);assert.ok(!a.rootTime&&!b.rootTime);step(1);
  assert.equal(log().mode,'trigger');assert.deepEqual(log().targets.map(x=>x.id),[a.id,b.id]);
  assert.equal(log().count,2);assert.ok(a.rootTime>1.5&&b.rootTime>1.5&&!t.rootTime&&!v.rootTime);
  assert.equal(s.wingcuts.length,0);
  step(33);assert.ok(!a.rootTime&&!b.rootTime);assert.equal(log().count,2);
});

test('未点名焚城，同目标未指定用半伤，主动点兵用四分之一',()=>{
 const run=mode=>{
   const {s,h,hero,add,foe,cast,log}=field();
   const t=add('heavy',28,24,foe);if(mode==='siege')add('house',31,24,foe);
   hero(h);if(mode==='start')point(s,h,t);
   cast();assert.equal(log().mode,mode);return log().extra;
 };
 const direct=run('direct'),tag=run('start');
 assert.ok(Math.abs(direct-2*tag)<=1);assert.ok(run('siege')>direct);
});

test('衔焰跟随带火者移动，只拦结算时可见的普通地兵',()=>{
 const {s,h,hero,foe,add,cast,step,log}=field();
 const t=add('melee',29,24,foe),behind=add('ranged',27,24,foe),next=add('melee',33,25,foe);
 const a=add('flyer',33,24,foe),b=add('worker',33,23,foe),v=add('heavy',34,23,foe);
 hero(v);hero(h);point(s,h,t);cast();
 assert.equal(s.command(foe,{type:'move',ids:[t.id],x:36,y:24}),'');
 step(36);assert.ok(t.x>31);assert.equal(log().mode,'trigger');
 assert.deepEqual(log().targets.map(z=>z.id),[next.id]);
 assert.ok(!a.rootTime&&!b.rootTime&&!v.rootTime&&!behind.rootTime);
});

test('带火者独行、视野中断、提前击杀和御座阵亡均不能续接衔焰',()=>{
 for(const mode of ['alone','fog','down','lost']){
   const {s,h,hero,add,foe,cast,log,step}=field(),t=add('heavy',28,24,foe),a=add('melee',30,24,foe);
   hero(h);point(s,h,t);cast();step(4);
   if(mode==='alone')a.x=31.001;
   if(mode==='down'||mode==='lost')s._remove(mode==='lost'?h:t);
   const see=s.visible;
   if(mode==='fog')s.visible=(k,x,y)=>x!==t.x||y!==t.y;
   step(2);s.visible=see;step(32);
   assert.ok(!a.rootTime);assert.equal(log().mode,mode);assert.equal(log().count,0);
   assert.ok(!s.wingcuts.length);
 }
});

test('落火借风只奖励真实地面战兵命中，只有移动指令提速，到期恢复',()=>{
 for(const type of ['worker','flyer','melee']){
   const {s,h,foe,add,d,cmd,move,step}=field();
   const t=add('heavy',30,24,foe);add(type,32.35,24,foe);
   point(s,h,t);assert.equal(cmd(h,'skill'),'');assert.equal(h.cd,20);
   assert.equal(s.moveSpeed(h),d.speed);
   move(10);assert.equal(s.moveSpeed(h),d.speed*(type==='melee'?1.4:1));
   if(type==='melee'){
     assert.equal(h.draftUntil,2.5);
     s.command(h.team,{type:'attackMove',ids:[h.id],x:10,y:24});assert.equal(s.moveSpeed(h),d.speed);
     move(10);step(50);assert.equal(s.moveSpeed(h),d.speed);
   }
 }
});

test('火圈边界、溅射边界和迷雾下的跟兵',()=>{
 const {s,h,hero,foe,add,cast,step,log}=field();
 const t=add('heavy',29.1,24,foe),a=add('melee',32.1,24,foe),v=add('ranged',30.5,24,foe);
 const edge=add('melee',31.6,24,foe);
 s.visible=(k,x)=>x!==v.x;
 strike(s,h,t);assert.ok(edge.hp<edge.maxHp);assert.equal(v.hp,v.maxHp);
 hero(h);point(s,h,t);cast();step(36);
 assert.ok(a.rootTime>1&&!v.rootTime);assert.equal(v.hp,v.maxHp);
 assert.equal(log().count,2);
});

test('自动截援需要普通兵接应，等定身后再自动落火，手动操作能提前释放',()=>{
 for(const manual of [false,true]){
   const {s,h,hero,foe,add,d,cmd,step}=field();
   const t=add('heavy',29,24,foe),a=add('melee',30,24,foe);
   hero(h);point(s,h,t);
   assert.equal(s.wingChoice(h,d.advanced,true),null);
   add('ranged',25,24);assert.equal(s.wingChoice(h,d.advanced,true).t,t);
   h.autoE=true;s._autoCast(h);assert.equal(s.wingcuts.length,1);
   h.autoE=false;h.autoQ=true;s._autoCast(h);assert.equal(h.cd,0);
   if(manual)assert.equal(cmd(h,'skill'),'');
   else{step(37);s._autoCast(h)}
   assert.ok(h.cd>0);assert.ok(a.hp<a.maxHp);
 }
});

test('高难度只向可见目标转火，防守方不会抢走玩家已经发出的撤退指令',()=>{
 const {s,h,hero,team,foe,add,d,cast}=field();
 const t=add('heavy',29,24,foe),a=add('melee',30,24,foe),b=add('house',19,24,foe);
 const bot=new Bot(s,team,2,'tech'),opp=new Bot(s,foe,2,'tech');
 hero(h);point(s,h,t);cast();h.attackCd=0;bot.enemies=[a,t,b];
 const f=s.wingcuts[0];bot.turnFromWing(f);assert.equal(h.order.target,b.id);
 s.visible=()=>false;assert.equal(s.wingChoice(h,d.advanced,true,bot.enemies,true),null);
 s.visible=()=>true;s.command(foe,{type:'move',ids:[t.id],x:35,y:24});const prev=t.order;
 s.time=.4;opp.army=[a,t];opp.splitWing(f);assert.equal(t.order,prev);
});
