'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function field(side=0,opponent=0){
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
  const h=add('worker',24),d=DATA.races[3].defs.worker;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  const move=(x,y=24)=>assert.equal(s.command(team,{type:'move',ids:[h.id],x,y}),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast,move,ledger};
}

const strike=(s,a,t)=>s._strike(a,t,DATA.races[a.race].defs[a.type]);

function load(s,w,b,n=14,kind=0){
  w.x=b.x-2;w.y=b.y;
  w.kind=kind;w.carry=n;
  w.order={type:'gather',kind,delivery:b.id,deliveryEpoch:s.grid.epoch};
}
function deliver(s,w,b,n=14,kind=0){
  const p=s.players[w.team],old=p.gathered[kind],money=p.res[kind];
  load(s,w,b,n,kind);s._harvest(w);
  assert.equal(w.carry,0);assert.equal(p.gathered[kind]-old,p.res[kind]-money);
  return p.gathered[kind]-old;
}

test('掌栈只发给完工工人，交货能练到四级，主城交货和修楼不发经验',()=>{
  const {s,h,add,team,cmd}=field(),b=s._spawn(team,'depot',{x:26,y:24}),a=add('worker',23);
  b.progress=.999;b.hp=b.maxHp-1;
  h.order={type:'build',target:b.id,newDepot:true};s._construct(h);
  assert.equal(b.progress,1);assert.equal(h.paperKeeper,true);
  b.hp-=30;a.order={type:'build',target:b.id};a.x=24;a.work=9;s._construct(a);
  assert.equal(a.paperKeeper,undefined);
  deliver(s,a,b);assert.equal(a.xp,0);
  deliver(s,h,s.get(s.players[team].base));assert.equal(h.xp,0);
  const b2=add('depot',34);
  for(let i=1;i<=45;i++){
    assert.equal(deliver(s,h,i%2?b:b2),14);
    assert.equal(h.level,i<8?1:i<20?2:i<40?3:4);
  }
  assert.equal(h.xp,0);assert.ok(!h.hero);assert.equal(cmd(h,'promote'),'');
  assert.equal(s.openHeroSlots(team),2);
});

test('普通小厮纸遁只补一次，停修和超时不补',()=>{
  const {s,h,add,step,cmd}=field(),b=add('depot',27);
  b.hp-=80;const hp=b.hp;
  assert.equal(cmd(h,'skill'),'');assert.equal(h.guard,.71);
  b.breachUntil=.05;deliver(s,h,b);assert.equal(b.hp,hp);step(1);
  deliver(s,h,b);deliver(s,h,b);assert.equal(b.hp,hp+24);
  h.cd=0;cmd(h,'skill');step(61);deliver(s,h,b);assert.equal(b.hp,hp+24);
});

for(const side of [0,1])test('守栈延时、主货取半、副产物、间隔、上限和记账 · '+side,()=>{
  const {s,team,foe,h,hero,add,cast,log,step}=field(side);
  const b=add('depot',27),w=add('worker',25),u=add('melee',30,24,foe),v=add('ranged',31,24,foe);
  hero(h);cast();assert.equal(b.guard,.3);assert.equal(h.paperGate,b.paperGate);
  step(19);assert.equal(deliver(s,w,b),14);
  step(1);assert.equal(deliver(s,w,b,1),1);assert.equal(log().count,0);
  w.byproduct={kind:2,amount:3};const before=s.players[team].res[2];
  assert.equal(deliver(s,w,b,13,1),7);
  assert.equal(s.players[team].res[2]-before,3);
  assert.equal(u.sealUntil,3.5);assert.equal(log().count,1);
  step(29);assert.equal(deliver(s,w,b),14);step(1);
  assert.equal(deliver(s,h,b,6,2),3);
  assert.equal(v.sealUntil,5);assert.equal(b.paperGate,null);assert.equal(h.paperGate,null);
  assert.deepEqual(log().targets.map(t=>[t.id,t.kind,t.cost]),[[u.id,1,6],[v.id,2,3]]);
  assert.equal(log().mode,'spent');assert.equal(log().amount,9);
  assert.equal(deliver(s,w,b),14);
});

test('不重复封同一人，超距、英雄、空军、工人、迷雾下的敌兵都不扣货',()=>{
  const {s,foe,h,hero,add,cast,log,step}=field(),b=add('depot',27),w=add('worker',25);
  s.players[foe].tier=3;hero(add('melee',29,24,foe));add('flyer',30,24,foe);add('worker',31,24,foe);
  const t=add('ranged',33.51,24,foe);hero(h);cast();step(20);
  assert.equal(deliver(s,w,b),14);t.x=33.5;
  const visible=s.visible;s.visible=()=>false;
  assert.equal(deliver(s,w,b),14);s.visible=visible;
  assert.equal(deliver(s,w,b),7);step(51);assert.equal(deliver(s,w,b),14);
  step(49);assert.equal(log().count,1);assert.equal(log().mode,'end');
});

test('封普攻允许移动和施法，离栈后原有封手到期才恢复',()=>{
  const {s,foe,h,hero,add,cast,cmd,step,move,log}=field(),b=add('depot',27),u=add('melee',30,24,foe);
  hero(h);cast();step(20);deliver(s,h,b);
  const old=h.hp;strike(s,u,h);assert.equal(h.hp,old);assert.equal(cmd(u,'skill'),'');
  assert.equal(s.command(foe,{type:'move',ids:[u.id],x:34,y:24}),'' );move(17);step(28);
  assert.equal(log().mode,'away');assert.ok(u.x>30&&u.sealUntil>s.time);
  step(23);strike(s,u,h);assert.ok(h.hp<old);
});

test('断门后不扣货。停修仍允许绝技即时修复，满血非寄魂栈不开门',()=>{
  for(const mode of ['lost','broken','breach']){
    const {s,h,hero,add,cast,cmd,step,log}=field();hero(h);
    const house=add('house',27);assert.ok(cmd(h,'advanced'));house.hp-=140;cast();
    assert.equal(log().mode,'repair');assert.equal(log().extra,100);assert.equal(house.guard,.3);
    s._remove(house);s._cleanup();const b=add('depot',27);h.advancedCd=0;cast();step(20);
    if(mode==='breach')b.breachUntil=9;
    else s._remove(mode==='lost'?h:b);
    step(1);assert.equal(log().mode,mode);assert.ok(!h.paperGate&&!b.paperGate);
    if(mode==='breach'){
      b.hp-=200;h.advancedCd=0;cast();
      assert.equal(log().mode,'repair');assert.equal(log().extra,100);
      assert.equal(deliver(s,h,b),14);
    }
  }
});

test('自动开门须有来货和可见目标，电脑只暂留长途空手司祝，事后复工',()=>{
  const {s,team,h,hero,foe,add,d,step}=field(),b=add('depot',27),w=add('worker',25),t=add('melee',31,24,foe);
  const bot=new Bot(s,team,2,'tech'),node=s._spawn(-1,'node',{x:37,y:25,amount:300,kind:0});
  assert.equal(s.paperReady(h,d.advanced,[t],true),false);
  hero(h);h.autoE=true;s._autoCast(h);assert.ok(!h.paperGate);
  load(s,w,b);assert.equal(s.paperReady(h,d.advanced,[],true),false);
  s._autoCast(h);assert.ok(h.paperGate);
  bot.deposits=[node];bot.workers=[h,w];h.order={type:'gather',target:node.id,kind:0};
  bot.keepPaperGate();assert.equal(h.order.type,'hold');
  step(121);bot.keepPaperGate();assert.equal(h.order.type,'gather');assert.equal(h.order.target,node.id);
});
