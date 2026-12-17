'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const k of ['data','terrain','sim','ai','ledger'])require('../src/'+k);
function field(team=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.zones=[];map.nodes=[];
  const s=new Sim({map,races:team?[3,0]:[0,3],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  const add=(type,x,y=24,k=team)=>{
    const a=s._spawn(k,type,{x,y},true);a.order={type:'hold'};a.attackCd=60;return a;
  };
  const h=add('vanguard',24),t=add('heavy',25.5,24,1-team);
  const issue=(a,type,p={})=>s.command(a.team,{type,ids:[a.id],...p});
  const promote=a=>{s._xp(a,280);assert.equal(issue(a,'promote'),'')};
  const run=n=>{for(let i=0;i<n;i++)s.step()};
  const move=(x,y=24)=>assert.equal(issue(h,'move',{x,y}),'');
  const q=()=>assert.equal(issue(h,'skill'),'');
  const E=()=>assert.equal(issue(h,'advanced'),'');
  return {s,team,ledger,h,t,add,promote,issue,run,move,q,E};
}
test('白马冲阵不能原地等、撞墙或反复短挪刷新，真骑出 3.5 格折返保留蓄势',()=>{
  for(const team of [0,1]){
    const {s,h,t,move,issue,run}=field(team),d=DATA.races[0].defs.vanguard;
    const strike=()=>{const hp=t.hp;s._strike(h,t,d);return hp-t.hp};
    const initial=strike();assert.ok(h.runUp);h.attackCd=99;run(58);
    assert.ok(h.runUp);assert.ok(strike()<initial);h.attackCd=99;
    for(let i=0;i<2;i++){move(22);run(12);move(24);run(12)}
    assert.ok(h.runUp,'path length is not radial displacement');
    move(18);run(20);assert.ok(!h.runUp);
    move(24);run(23);issue(h,'hold');assert.equal(strike(),initial);
    assert.equal(h.runUp.travel,0);h.rootTime=4;move(17);run(52);
    assert.equal(h.runUp.travel,0);
  }
});
test('被挤远不算骑行，出手和开 E 各有原点，Q 不消耗普攻蓄势',()=>{
  const {s,h,t,promote,move,run,q,E}=field();promote(h);q();E();
  assert.ok(h.ride&&!h.runUp);
  s._strike(h,t,DATA.races[0].defs.vanguard);h.x-=4;
  move(18);run(2);assert.ok(h.runUp&&h.ride&&h.runUp.travel<1);
});
test('先点名健康战兵可回马，未点名优先战兵，视野外、建筑不能抢 E',()=>{
  for(const team of [0,1]){
    const {s,h,t,promote,add,issue,E}=field(team);promote(h);
    const w=add('worker',24,23,1-team),a=add('melee',22,24,1-team);
    w.hp=1;a.hp=25;
    const sk=DATA.races[0].defs.vanguard.advanced;
    assert.equal(s.rideTarget(h,sk,u=>u.team===1-team&&!u.building&&Math.abs(u.x-h.x)<=3),a);
    issue(h,'attack',{target:t.id});E();
    assert.ok(t.hp<t.maxHp&&h.ride);assert.equal(a.hp,25);assert.equal(w.hp,1);
    h.advancedCd=0;h.ride=null;
    s.visible=(k,x,y)=>x!==t.x;
    E();assert.equal(a.hp,0);assert.ok(!h.ride);
  }
});
test('恰好四成触发回马，低于四成双倍追击，工人与守兽不启动回马',()=>{
  for(const [type,hp,mode] of [['heavy',400,'return'],['heavy',399,'finish'],['worker',600,'other']]){
    const {s,h,t,add,issue,promote,E,ledger}=field(),target=type==='heavy'?t:add('worker',22,24,1);
    target.hp=hp;target.maxHp=1000;promote(h);issue(h,'attack',{target:target.id});E();
    assert.equal(!!h.ride,mode==='return');
    assert.equal(ledger.records.get(h.id).tactics[0].mode,mode);
    assert.equal(h.surgeTime,5);assert.equal(h.guardTime,4);
    assert.ok(hp-target.hp>0);
  }
});
test('会合只认普通地面战兵，须未隔墙且在五秒内，不重复刷新',()=>{
  for(const kind of ['worker','flyer','hero','wall','ranged','late']){
    const {s,h,t,promote,add,move,run,q,E}=field();
    promote(h);
    const ally=add(['worker','flyer'].includes(kind)?kind:'ranged',19.5);
    if(kind==='hero')promote(ally);
    if(kind==='wall')s.grid.cells[20+24*s.grid.w]=1;
    q();E();assert.ok(h.cd>0&&h.ride);
    if(kind==='late'){h.rootTime=5;run(100)}
    move(kind==='wall'?20.52:18);run(24);
    if(kind!=='ranged'){assert.ok(h.cd>0,kind);continue}
    assert.equal(h.cd,0);assert.ok(!h.ride);
    add('melee',h.x-1,24,1);q();run(3);assert.ok(h.cd>22);
  }
});
test('双自动有接应才会在健康目标旁提前 E，移动态不被夺走指令',()=>{
  const {s,h,add,promote,q,move}=field();promote(h);
  const f=add('melee',25,25,1);q();h.autoE=true;
  s._autoCast(h);assert.ok(!h.advancedCd);
  add('ranged',19.5);s.visible=(team,x)=>x!==f.x;
  s._autoCast(h);assert.ok(!h.advancedCd);
  s.visible=()=>true;move(18);s._autoCast(h);assert.ok(!h.advancedCd);
  h.order={type:'hold'};s._autoCast(h);assert.ok(h.advancedCd&&h.ride);
});
test('困难电脑只向实际友军回转，撤退、定身和追残决策互不覆盖',()=>{
  const {s,h,t,promote,add,q,E}=field();
  const ai=new Bot(s,0,2,'auto'),a=add('ranged',19);
  ai.army=[h,a];ai.enemies=[t];promote(h);q();E();
  ai.retreating.set(h.id,5);ai.returnRide();assert.equal(h.order.type,'hold');
  ai.retreating.clear();h.rootTime=1;ai.returnRide();assert.equal(h.order.type,'hold');
  h.rootTime=0;ai.returnRide();assert.equal(h.order.type,'move');assert.ok(h.order.x<21);
});
test('回马复盘区分清冷却、提前踏雪、原已就绪与超时，伤害不重复记账',()=>{
  for(const mode of ['ready','spent','idle','late','empty']){
    const {s,h,t,promote,add,q,E,move,run,ledger}=field();
    promote(h);const a=add('ranged',19);
    if(mode!=='ready')q();
    E();
    if(mode!=='empty'){move(18);run(22)}
    if(mode==='late')run(460);
    if(mode==='spent'||mode==='late'){add('melee',h.x-1,24,1);q()}
    const info=ledger.finish().teams[0].heroes[0],c=info.tactics[0];
    assert.equal(c.count,mode==='empty'?0:1);
    assert.equal(c.recast!=null,mode==='spent');
    if(c.count)assert.equal(c.partner,a.type);
    if(mode==='ready')assert.equal(c.amount,0);
    if(mode==='spent')assert.ok(c.amount>22&&c.triggered>0);
    assert.equal(info.damage,s.entities.filter(u=>u.team===1&&!u.building).reduce((v,u)=>v+u.maxHp-u.hp,0));
  }
});
