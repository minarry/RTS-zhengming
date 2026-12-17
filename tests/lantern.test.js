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
  const h=add('worker',24),d=DATA.races[2].defs.worker;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move,ledger};
}

test('含苞 · 前十趟交货最多 40 经验，自疗与溢出不计，救援每次只给一份',()=>{
 const {s,h,add,cmd}=field(),p=s.players[0],base=s.get(p.base);
 for(let i=0;i<12;i++){
   h.x=base.x+2;h.y=base.y;h.carry=5;h.kind=0;h.order={type:'gather',kind:0};s._harvest(h);
 }
 assert.equal(h.xp,40);assert.equal(h.dewLoads,10);h.x=h.y=24;
 const a=add('melee',26.6),b=add('ranged',22),c=add('house',23),out=add('melee',26.601);
 c.hp-=20;out.hp-=20;h.hp-=35;a.hp-=15;
 const heal=()=>{h.cd=0;assert.equal(cmd(h,'skill'),'')};
 heal();assert.equal(h.xp,40);assert.equal(c.hp,c.maxHp-20);assert.equal(out.hp,out.maxHp-20);
 a.hp-=7;b.hp-=9;heal();assert.deepEqual([h.level,h.xp],[2,70]);
 for(const points of [[3,60],[4,0],[4,0]]){
   a.hp-=20;b.hp-=20;heal();assert.deepEqual([h.level,h.xp],points);
 }
 assert.equal(h.level,4);assert.ok(!h.hero);
});
test('含苞 · 自动施法保留给战兵和濒危工人，保留手动治疗轻伤工人的选择',()=>{
 const {s,h,add,d,cmd}=field(),w=add('worker',23),t=add('melee',22);
 w.hp-=16;assert.ok(!s.dewReady(h,d.skill));assert.ok(s._cast(h,'skill',true));
 assert.equal(cmd(h,'skill'),'');h.cd=0;
 t.hp-=16;assert.equal(s._cast(h,'skill',true),'');h.cd=0;
 w.hp=Math.floor(.45*w.maxHp);assert.equal(s._cast(h,'skill',true),'');
});
test('归灯 · 排除贴身、圈外、空军、工人、英雄和敌人，按血线再距离选取',()=>{
 const {s,h,hero,add,foe}=field();hero(h);
 for(const a of [add('melee',27.3),add('melee',32.501),add('worker',29),add('melee',31,24,foe)])a.hp=1;
 const fly=add('ranged',29.1);fly.air=true;fly.hp=1;
 const chosen=add('ranged',29);hero(chosen);chosen.hp=1;
 assert.equal(s.lampTarget(h),null);
 const a=add('melee',32.5),b=add('melee',28);a.hp=.75*a.maxHp;
 assert.equal(s.lampTarget(h),a);b.hp=a.hp;assert.equal(s.lampTarget(h),b);
 a.hp--;assert.equal(s.lampTarget(h),a);
});
test('莲华结界 · 未驻守时护住矿工，驻守没有合格目标时也保留群体护体',()=>{
 for(const hold of [true,false]){
   const {s,h,hero,cmd,cast,log,add}=field();hero(h);
   if(!hold){cmd(h,'stop');add('ranged',30).hp=10}
   const w=add('worker',25),a=add('melee',27.3),b=add('melee',27.301);
   a.slowTime=3;a.rootTime=2;cast();
   assert.equal(w.guard,.35);assert.equal(a.guardTime,5);assert.ok(!b.guardTime);assert.equal(a.rootTime,0);
   assert.equal(log().mode,'local');assert.equal(log().extra,3);assert.equal(s.guides.length,0);
 }
});
for(const side of [0,1])test('归灯 · 双方可主动撤回普通兵，完成前不发治疗或刷新 Q '+side,()=>{
 const {s,h,hero,add,step,cast,log}=field(side);hero(h);
 const a=add('melee',30),w=add('worker',25,25);a.lastHurt=0;a.hp=25;a.cd=16;a.rootTime=2;a.slowTime=4;
 cast();assert.equal(a.order.type,'hold');assert.ok(!w.guardTime);assert.equal(h.guard,.35);
 assert.equal(a.hp,25);assert.equal(a.cd,16);assert.equal(a.rootTime,0);assert.equal(a.slowTime,0);assert.equal(a.surgeTime,2);
 assert.equal(s.command(side,{type:'move',ids:[a.id],x:h.x,y:h.y}),'');
 step(60);assert.equal(log().mode,'home');assert.equal(log().primary,a.id);assert.equal(log().targets[0].amount,40);
 assert.equal(a.cd,0);assert.ok(log().extra>=13);assert.equal(a.hp,65);assert.equal(s.guides.length,0);assert.ok(!h.guiding);
});
test('归灯 · 失约、撤岗、阵亡、伤兵晋升都不结算，也不重复记账',()=>{
 for(const reason of ['late','break','lost','fallen','hero']){
   const {s,h,hero,add,cast,step,log,cmd,ledger}=field();hero(h);
   const a=add('melee',30);if(reason==='hero')s._xp(a,280);a.hp=25;a.cd=15;cast();
   if(reason==='break')cmd(h,'stop');
   if(reason==='lost'||reason==='fallen')s._remove(reason==='lost'?h:a);
   if(reason==='hero')assert.equal(cmd(a,'promote'),'');
   step(85);assert.equal(log().mode,reason);assert.equal(ledger.records.get(h.id).tactics.length,1);
   assert.ok(a.cd>9);assert.ok(!h.guiding);assert.equal(s.guides.length,0);
 }
});
test('归灯 · AI 看不到敌人不能预判，接应不抢玩家控制，不劫持驻守战兵',()=>{
 const {s,h,add,foe,d,hero,cmd}=field(),b=new Bot(s,0,2,'fort');hero(h);
 const f=add('melee',30,25,foe),a=add('melee',30);a.hp=20;a.lastHurt=-100;
 s.visible=()=>false;assert.ok(!s.lampReady(h,d.advanced,[f]));
 s.visible=()=>true;assert.ok(s.lampReady(h,d.advanced,[f]));
 b.guideLamp(h,d.advanced,[f]);assert.ok(!h.guiding);assert.equal(a.order.type,'hold');
 cmd(h,'stop');a.lastHurt=s.time;cmd(a,'stop');
 assert.ok(s._cast(h,'advanced',true));assert.equal(a.order.type,'idle');
 b.guideLamp(h,d.advanced,[f]);assert.ok(h.guiding);assert.equal(a.order.type,'move');
});

test('出兵 · 地面单位避开封闭小格，空军不受影响，打开缺口后重新计算',()=>{
 const {s,add}=field(),grid=s.grid,b=add('barracks',26,26);
 const x=28,y=25;
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(i||j)grid.cells[(y+j)*grid.w+x+i]=1;
 grid.epoch++;
 const pos={x,y};
 assert.deepEqual(s._site(pos,'flyer',5,1,false),pos);
 const spawn=()=>{
   b.queue=[{type:'melee',progress:1}];s._produce(b);
   assert.equal(b.queue.length,0);
   return s.entities.at(-1);
 };
 const u=spawn();assert.ok(u.type==='melee'&&Math.hypot(x-u.x,y-u.y)>=2);
 grid.cells[y*grid.w+x+1]=0;grid.epoch++;
 const v=spawn();assert.deepEqual([v.x,v.y],[x,y]);
});
test('建造 · 不能为造房封死己方地面兵的唯一出口，不因空军误判',()=>{
 const {s,add}=field(),bot=new Bot(s,0,2,'fort'),base=s.get(s.players[0].base);
 const sign=base.x<s.map.w/2?1:-1;
 const a=add('melee',base.x+6*sign,base.y);s.map.tiles.fill(1);
 for(let i=2;i<=7;i++)s.map.tiles[base.y*s.map.w+base.x+i*sign]=0;
 const site={type:'house',x:base.x+4*sign,y:base.y};
 Object.assign(bot,{deposits:[],workers:[],buildings:[base],base,army:[a]});
 assert.equal(bot.supplyLines(),1);assert.equal(bot.supplyLines(site),0);
 a.air=true;assert.equal(bot.supplyLines(site),bot.supplyLines());
});

test('经典配兵 · 妖鬼对人族先补前排与支援，逐鹿、教学、其他对手不套用',()=>{
  for(const race of [1,3]){
    const sim=new Sim({map:Terrain.scenarios()[3],races:[race,0],fog:false});
    const b=new Bot(sim,0,2,'tech'),count={ranged:3,melee:2,mage:1};
    b.threat={army:0,air:0,towers:0,ranged:0};b.formation(count);
    const rate=type=>b.formationWeight(type,b.defs[type],count);
    for(const [type,factor] of [['ranged',.42],['melee',2],['mage',1.8],['sage',1.8],['seeker',1.8],['heavy',1]]){
      b.tutorial=true;const plain=rate(type);
      b.tutorial=false;assert.ok(Math.abs(rate(type)-plain*factor)<1e-8);
      b.conquest={};assert.equal(rate(type),plain);b.conquest=null;
      sim.players[1].race=2;assert.equal(rate(type),plain);sim.players[1].race=0;
    }
    b.formation({...count,mage:0});const fewer=rate('melee');b.tutorial=true;
    assert.equal(rate('melee'),fewer);
  }
});

test('建造 · 缺首座兵营且内圈持续拥堵时才尝试可见外圈，保留通路检查和正常扣费',()=>{
 const sim=new Sim({map:Terrain.scenarios()[0],races:[3,0],fog:true});
 for(const u of sim.entities)if(u.team===0&&u.type==='barracks')sim._remove(u);
 sim._cleanup();
 const bot=new Bot(sim,0,2),{home}=bot,player=sim.players[0],d=bot.defs.barracks;
 const can=sim.canBuild.bind(sim),lines=bot.supplyLines.bind(bot);
 const outside=(x,y)=>(x-home.x)**2+(y-home.y)**2>55;
 let tried=0,blocked=true;
 sim.canBuild=(k,t,x,y)=>{
   if(t==='barracks'){
     if(!outside(x,y))return false;
     tried++;
   }
   return can(k,t,x,y);
 };
 bot.supplyLines=site=>blocked&&site?.type==='barracks'?-1:lines(site);
 const placed=()=>sim.entities.find(u=>u.team===0&&u.type==='barracks');
 const run=t=>{while(sim.time<t&&!placed()){bot.step();sim.step()}};
 run(7.95);assert.equal(tried,0);assert.ok(!placed());
 run(14);assert.ok(tried>0);assert.ok(!placed());
 const cmd=sim.command.bind(sim);
 let paid;
 sim.command=(k,c)=>{
   const res=player.res.slice(),err=cmd(k,c);
   if(!err&&c.what==='barracks')paid=res.map((v,i)=>v-player.res[i]);
   return err;
 };
 blocked=false;run(22);const b=placed();assert.ok(b);
 assert.ok(outside(b.x,b.y)&&Math.hypot(b.x-home.x,b.y-home.y)<=10);
 assert.ok(sim.visible(0,b.x,b.y));assert.deepEqual(paid,d.cost);
});

test('逐鹿 · 灵族对鬼族保留小队，仍可在敌方即将获胜时分兵抢点',()=>{
 const s=new Sim({map:Terrain.maps()[0],races:[2,3],conquest:true,fog:true});
 const b=new Bot(s,0,2,'fort'),brain=b.conquest,war=s.war;
 b.threat={army:0,air:0,towers:0,ranged:0};
 const count={ranged:2,melee:2,vanguard:1};b.formation(count);
 for(const [type,factor] of [['ranged',2.2],['sage',2],['flyer',2],['vanguard',.7],['melee',1]]){
   const rate=()=>b.formationWeight(type,b.defs[type],count),vsGhost=rate();
   s.players[1].race=1;assert.ok(Math.abs(vsGhost-rate()*factor)<1e-8);
   s.players[1].race=3;
 }
 const party=Array.from({length:16},(_,i)=>({id:i+1000,x:i,y:0,type:'melee',hp:100,maxHp:100}));
 const p={x:10,y:0,radius:2,owner:-1},target={x:30,y:0},bids=[{p}];
 brain.danger=()=>0;brain.assign=()=>{};
 const split=n=>brain.split(party.slice(0,n),bids,target).length;
 assert.equal(split(15),15);assert.equal(split(16),14);
 war.score[1]=war.limit-78;assert.equal(split(15),13);
 war.score[1]=0;s.players[1].race=0;assert.equal(split(15),13);
});
