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
  const h=add('worker',24),d=DATA.races[0].defs.worker;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move,ledger};
}

const strike=(s,a,t)=>s._strike(a,t,DATA.races[a.race].defs[a.type]);

function station(side=0){
  const f=field(side),{add,h,hero,cast,foe}=f;
  const b=add('depot',27);b.hp-=320;
  const a=add('ranged',28,26),a2=add('melee',29,24),t=add('heavy',30,24,foe);
  hero(h);cast();
  return {...f,b,a,a2,t};
}

test('墨工 · 完工给经验，手动抢修工地不算修缮经验',()=>{
 const {s,h,cmd}=field();
 const b=s._spawn(0,'house',{x:25,y:24},false);
 h.order={type:'build',target:b.id};const hp=b.hp;
 h.autoQ=true;s._autoCast(h);assert.equal(h.cd,0);assert.equal(b.hp,hp);
 assert.equal(cmd(h,'skill'),'');assert.equal(b.hp,hp+55);assert.equal(h.xp,0);
 b.progress=.999;b.hp=b.maxHp-1;
 s._construct(h);assert.equal(b.progress,1);assert.equal(h.level,2);assert.equal(h.xp,30);
 s._construct(h);assert.equal(h.xp,30);
});
test('大匠 · 自动不拉起工地。手动给工地护体但不架弩，有成楼受损则先保护成楼',()=>{
 const {s,h,add,cast,hero,log}=field(),site=s._spawn(0,'house',{x:25,y:24},false);
 hero(h);h.autoE=true;s._autoCast(h);assert.equal(h.advancedCd,0);
 cast();assert.equal(site.guard,.25);assert.equal(log().mode,'site');assert.ok(!site.rivet);
 const b=add('depot',27);b.hp-=100;h.advancedCd=0;h.order={type:'build',target:site.id};
 cast();assert.equal(b.hp,b.maxHp);assert.ok(b.rivet);
});
test('补阙 · 按合计实修一次给经验，修满少于四十不计，自动不空放',()=>{
 for(const amount of [39,40,120]){
   const {s,h,add,cmd}=field(),a=add('house',27),b=add('tower',21);
   a.hp-=amount-10;b.hp-=10;
   const w=add('worker',22);w.hp=5;
   assert.equal(cmd(h,'skill'),'');
   assert.equal(a.hp,a.maxHp-Math.max(0,amount-65));assert.equal(b.hp,b.maxHp);assert.equal(w.hp,5);
   assert.equal(h.level,amount>=40?2:1);assert.equal(h.xp,amount>=40?70:0);
   h.cd=0;a.hp=a.maxHp-25;h.autoQ=true;s._autoCast(h);assert.equal(h.cd,0);
 }
});
test('手修 · 实际耐久跨楼累计，到四级停止。Q 不重复计入手修',()=>{
 const {s,h,add,cmd}=field();
 const a=add('depot',25),b=add('tower',23);
 const fix=(v,n)=>{v.hp-=n;h.order={type:'build',target:v.id};for(let i=0;i<8*Math.ceil(n/9);i++)s._construct(h)};
 fix(a,53);assert.equal(h.level,1);assert.equal(h.mended,53);
 b.hp-=55;cmd(h,'skill');assert.equal(h.mended,53);assert.equal(h.xp,70);
 fix(b,1);assert.equal(h.level,3);assert.equal(h.mended,0);
 fix(b,54);assert.equal(h.level,4);assert.equal(h.xp,80);
 h.cd=0;fix(b,108);b.hp-=55;cmd(h,'skill');assert.equal(h.xp,80);
});
test('重筑山河 · 优先正在抢修的目标，未指定按比例，只修一楼。封垒仍可即时修复',()=>{
 for(const pin of [false,true]){
   const {s,h,hero,add,cast,cmd,log}=field();
   const b=add('depot',27),a=add('tower',20);b.hp-=180;a.hp=310;
   if(pin){s.command(0,{type:'gather',ids:[h.id],target:b.id});b.breachUntil=4}
   hero(h);cast();assert.equal(log().fort,(pin?b:a).id);assert.equal(b.hp,pin?740:580);assert.equal(a.hp,pin?310:470);
   assert.equal((pin?b:a).guard,.25);assert.equal(h.guard,.22);
   if(pin){assert.equal(log().mode,'breach');assert.ok(!h.rivet);cmd(h,'skill');assert.equal(b.hp,760)}
 }
});
for(const side of [0,1])test('架弩 · 预警、不同地兵各一发、根缚与实伤，出生侧 '+side,()=>{
 const {s,step,a,a2,t,log,h,b}=station(side);
 step(15);strike(s,a,t);assert.equal(log().targets.length,0);
 step(1);strike(s,a,t);strike(s,a,t);assert.equal(log().targets.length,1);
 strike(s,a2,t);assert.equal(log().targets.length,2);const hp=t.hp;
 step(17);assert.equal(t.hp,hp);step(1);assert.equal(log().count,2);
 assert.equal(hp-t.hp,log().amount);assert.ok(t.rootTime>1.3);assert.ok(!h.rivet&&!b.rivet);assert.equal(log().mode,'spent');
});
test('架弩 · 英雄、工人、空军、在五格外的友军不能引射，接应兵和目标边界包含等号',()=>{
 const {s,b,h,a,t,add,hero,step,log,foe}=station();step(16);
 const hero2=add('mage',28);hero(hero2);
 for(const u of [h,hero2,add('flyer',28),add('ranged',32.01)])strike(s,u,t);
 for(const u of [add('worker',30,25,foe),add('flyer',30,25,foe),add('house',31,24,foe)])strike(s,a,u);
 a.x=b.x+5;a.y=b.y;t.x=b.x+10.01;
 strike(s,a,t);assert.equal(log().targets.length,0);
 t.x=b.x+10;strike(s,a,t);assert.equal(log().targets.length,1);
});
test('架弩 · 预警位置固定，出圈或断视野落空。优先近处三个，空中、建筑和工人不吃弩',()=>{
 for(const mode of ['step','fog','crowd']){
   const {s,a,t,step,add,foe,log}=station();step(16);strike(s,a,t);
   const protectedUnits=['worker','depot','flyer'].map(k=>add(k,30,24,foe));
   if(mode==='crowd')for(let j=1;j<=4;j++)add('melee',30+j*.22,24,foe);
   if(mode==='step')t.y+=2;
   if(mode==='fog')s.visible=()=>false;
   s.tick+=18;s.time=s.tick/20;s._rivetStep(s.rivets[0]);
   assert.equal(log().count,mode==='crowd'?3:0);assert.ok(protectedUnits.every(u=>u.hp===u.maxHp));
 }
});
test('架弩 · 离楼、停修、倒楼或大匠阵亡均取消在途箭。七秒后不接新箭',()=>{
 for(const mode of ['far','lost','broken','breach','end']){
   const {s,b,h,step,a,t,log}=station();step(16);
   if(mode!=='end')strike(s,a,t);
   if(mode==='far')h.x=b.x-6.01;
   if(mode==='broken')s._remove(b);
   if(mode==='lost')s._remove(h);
   if(mode==='breach')b.breachUntil=4;
   step(mode==='end'?124:20);assert.equal(log().mode,mode);assert.equal(log().count,0);
   assert.ok(!b.rivet&&!h.rivet);
 }
});
test('大匠自动施法与困难 AI 同样检查视野、损伤和紧急停修，不抢撤退',()=>{
 const {s,h,hero,add,d,foe}=field(),bot=new Bot(s,0,2,'fort'),b=add('tower',26),v=add('ranged',30,24,foe);
 hero(h);h.autoE=true;b.hp-=100;bot.army=[];bot.buildings=[b];bot.enemies=[v];
 s.visible=()=>false;s._autoCast(h);assert.equal(h.advancedCd,0);assert.ok(!bot.useful(h,d.advanced));
 s.visible=()=>true;b.breachUntil=3;s._autoCast(h);assert.equal(h.advancedCd,0);
 b.breachUntil=0;assert.ok(bot.useful(h,d.advanced));s._autoCast(h);assert.ok(h.rivet);
 h.order={type:'move',x:22,y:22};bot.guardRivet(h.rivet);assert.equal(h.order.type,'move');
});
test('经典残局 · 无钱无工的末队原地重试不会永远清空停滞计时。移动、交战、队列、还能补工则重置',()=>{
 const {s,h,add}=field(),b=new Bot(s,0,2,'fort'),u=add('ranged',30),v=add('ranged',32),base=s.get(s.players[0].base);
 b.player=s.players[0];b.army=[u,v];b.workers=[];b.buildings=[base];b.player.res[0]=1;
 b.raiders=new Set([u.id,v.id]);u.order=v.order={type:'attackMove',x:40,y:40};
 s.time=1200;assert.equal(b.exhausted(),false);s.time+=24;assert.equal(b.exhausted(),true);
 v.x+=2;assert.equal(b.exhausted(),false);s.time+=24;v.lastStrike=s.time;assert.equal(b.exhausted(),false);
 s.time+=25;assert.equal(b.exhausted(),false);s.time+=24;assert.equal(b.exhausted(),true);
 b.workers=[h];assert.equal(b.exhausted(),false);b.workers=[];base.queue=[{}];assert.equal(b.exhausted(),false);
 base.queue=[];b.player.res[0]=45;assert.equal(b.exhausted(),false);
});
