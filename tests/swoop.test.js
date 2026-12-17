'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function field(opp=0,reverse=false){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const team=+reverse,foe=1-team,s=new Sim({map,races:team?[opp,1]:[1,opp],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};
    u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const cmd=(u,type,target)=>s.command(u.team,{type,ids:[u.id],target:target?.id});
  const hero=u=>{s._xp(u,280);assert.equal(cmd(u,'promote'),'')};
  const h=add('flyer',24),d=DATA.races[1].defs.flyer;
  const step=n=>{while(n-->0)s.step()};
  const log=()=>ledger.records.get(h.id).tactics.at(-1);
  const cast=()=>assert.equal(cmd(h,'advanced'),'');
  return {s,team,foe,add,hero,cmd,h,d,step,log,cast};
}

test('焚羽、赤天流焰的两侧射程和副目标边缘一致，越界仍不命中',()=>{
  for(const key of ['skill','advanced'])for(const dir of [-1,1])for(const auto of [false,true])
  for(const aim of [false,true])for(const x of [16,24,32,48]){
    const {h,d,hero,s,add,foe,cmd}=field();
    if(key==='advanced')hero(h);
    h.x=x;
    const {radius:r,spread:w}=d[key];
    const t=add('ranged',x+dir*(r+.0001),24,foe);
    const b=add('ranged',x+dir*(r+w),24,foe),c=add('ranged',x+dir*(r+w+.0001),24,foe);
    if(aim)assert.equal(cmd(h,'attack',t),'');
    assert.ok(s._cast(h,key,auto));
    t.x=x+dir*r;
    assert.equal(s._cast(h,key,auto),'');
    assert.ok(t.hp<t.maxHp&&b.hp<b.maxHp);
    assert.equal(c.hp,c.maxHp);
  }
});
test('瘴潮只向毕方看得见的近邻传火，忽略遮蔽目标且不占传火名额',()=>{
  const {h,d,team,foe,s,add}=field();
  s.players[team].tech.shrine=2;
  const t=add('ranged',28,24,foe),hidden=add('melee',28,25,foe);
  const b=add('ranged',28,26,foe),c=add('ranged',28,21.5,foe),out=add('ranged',30.5001,24,foe);
  s.visible=(k,x,y)=>y!==25;
  s._strike(h,t,d);
  for(const v of [t,b,c])assert.equal(v.burnTime,3);
  for(const v of [hidden,out])assert.equal(v.burnTime,0);
});
test('侧飞预警 1.2 秒，阻止对空普通攻击 3 秒，地面、技能和防御塔照常',()=>{
  for(const reverse of [false,true]){
    const {s,h,hero,add,foe,step,cast,log,cmd}=field(0,reverse);
    const t=add('ranged',29,24,foe),a=add('melee',29,27),tower=add('tower',29,21.5,foe);
    hero(h);cast();step(23);
    assert.equal(log().mode,'start');assert.ok(s._canHit(t,h));
    step(1);
    assert.equal(t.smokeUntil,4.2);assert.equal(log().count,1);assert.equal(log().amount,3);
    assert.equal(log().targets[0].ally,a.id);assert.ok(!tower.smokeUntil);
    assert.ok(s._canHit(t,a)&&!s._canHit(t,h)&&s._canHit(tower,h));
    const hp=h.hp;
    s._strike(t,h,DATA.races[0].defs.ranged);
    assert.equal(h.hp,hp);
    assert.equal(cmd(t,'attack',a),'');assert.equal(cmd(t,'skill'),'');
    t.order={type:'hold'};step(59);assert.ok(!s._canHit(t,h));step(1);assert.ok(s._canHit(t,h));
  }
});
test('在预警中换边，按结算时的夹角判定，地兵与神鸟各有距离上限',()=>{
  const {s,h,d,foe,hero,add,log,cast,step}=field();
  const t=add('ranged',29,24,foe),a=add('melee',26,24),c=d.advanced.swoop;
  hero(h);cast();
  assert.equal(s.swoopWing(h,t,c),null);
  assert.equal(t.slowTime,2);assert.equal(t.burnPower,5);
  a.x=t.x-3.25;a.y=t.y+3.25*Math.sqrt(3);
  assert.equal(s.swoopWing(h,t,c)?.id,a.id);
  a.y-=.001;assert.equal(s.swoopWing(h,t,c),null);
  a.x=t.x;a.y=t.y+6.501;assert.equal(s.swoopWing(h,t,c),null);
  a.y=t.y+6.5;h.x=t.x-8.001;assert.equal(s.swoopWing(h,t,c),null);
  h.x=t.x-8;step(24);assert.equal(log().mode,'smoke');
});
test('正面跟进、飞兵、英雄、工人、解火、脱离视野和预警中阵亡均能阻断熏目',()=>{
  for(const mode of ['front','air','hero','worker','clean','fog','lost','far','dead','gone']){
    const {s,h,hero,add,foe,step,cast,log}=field();
    const t=add('ranged',29,24,foe),a=add(mode==='air'?'flyer':mode==='worker'?'worker':'melee',29,27);
    hero(h);cast();step(10);
    if(mode==='front'){a.x=26;a.y=24}
    if(mode==='hero')hero(a);
    if(mode==='clean'){t.burnTime=t.burnPower=0;t.burns.length=0}
    if(mode==='fog')s.visible=()=>false;
    if(mode==='lost')s._damage(t,h,1000);
    if(mode==='far')a.y=33;
    if(mode==='dead')s._damage(t,a,1000);
    if(mode==='gone')s._damage(h,t,1000);
    step(14);
    assert.equal(s.swoops.length,0);
    assert.equal(log().mode,mode==='lost'?'lost':'escape',mode);assert.equal(log().count,0);
    assert.ok(!t.smokeUntil);
  }
});
test('三名对空战兵都受燎原，最多两人被熏目。其余弹射、压阵和灼烧独立',()=>{
  const {s,h,hero,add,foe,step,cast,log,cmd}=field();
  const group=[28,29,30].map(x=>add('ranged',x,24,foe));
  add('ranged',29,28);hero(h);
  assert.equal(cmd(h,'attack',group[1]),'');cast();h.order={type:'hold'};
  assert.ok(group.every(t=>t.slowTime===2&&t.burnPower===5));
  step(24);
  assert.equal(log().count,2);assert.equal(log().targets[0].id,group[1].id);
  assert.equal(group.filter(t=>t.smokeUntil>s.time).length,2);
});
test('熏目不能遮住对地分击，但地面对地弹射不能绕开对空限制',()=>{
  const {s,h,hero,add,foe,step,cast}=field(2);
  const t=add('ranged',29,24,foe),a=add('melee',29,26);
  hero(h);cast();step(24);assert.ok(t.smokeUntil);
  h.x=28;h.y=26;
  const b=add('melee',30,26),hp=h.hp;
  s._strike(t,a,DATA.races[2].defs.ranged);
  assert.ok(a.hp<a.maxHp&&b.hp<b.maxHp);assert.equal(h.hp,hp);
});
test('自动和电脑等候有效战机，迷雾内的对空射手不参与评分，手动可以指定工人',()=>{
  const {s,h,d,hero,add,foe,cmd,cast,log}=field();
  const w=add('worker',26,24,foe),t=add('ranged',29,24,foe);
  const b=new Bot(s,0,2),e=d.advanced;hero(h);add('ranged',29,27);
  s.visible=(team,x,y)=>x!==29||y!==24;
  assert.equal(b.useful(h,e,[w,t]),false);assert.ok(s._cast(h,'advanced',true));assert.equal(h.advancedCd,0);
  s.visible=()=>true;
  assert.equal(s.swoopTarget(h,e,true),t);
  assert.equal(cmd(h,'attack',w),'');
  assert.ok(b.useful(h,e,[w,t]));b.aim(h,e,[w,t]);assert.equal(h.order.target,t.id);
  cmd(h,'attack',w);cast();assert.equal(log().primary,w.id);assert.ok(w.hp<w.maxHp);
});
