'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);

function setup(promote=true){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:[3,0],fog:false});
  for(const e of s.entities)if(e.type!=='base')s._remove(e);
  s._cleanup();
  const ledger=new BattleLedger(s);
  const add=(type,x=23,y=24,team=0)=>{
    const a=s._spawn(team,type,{x,y},true);
    a.attackCd=300;a.order={type:'hold'};return a;
  };
  const h=add('seeker',24,25.8);
  const order=(u,type,p={})=>s.command(u.team,{type,ids:[u.id],...p});
  if(promote){s._xp(h,280);assert.equal(order(h,'promote'),'')}
  const run=n=>{for(let i=0;i<n;i++)s.step()};
  return {s,h,ledger,add,order,run,cast:()=>order(h,'advanced')};
}

test('救急只认近三秒内其他战兵受的伤，一次 Q 只记一次，同一伤口不重复给经验',()=>{
  const {s,h,ledger,add,order}=setup(false);
  const other=add('seeker',25),tank=add('titan'),b=add('melee',22),w=add('worker',24);
  s.tick=2601;s.time=130.05;
  for(const a of [h,w,tank,b]){a.hp=1;a.lastHurt=127.05}
  assert.equal(order(h,'skill'),'');
  assert.equal(h.xp,36);assert.equal(tank.hp,36);assert.equal(b.hp,36);
  assert.equal(order(other,'skill'),'');
  assert.equal(other.xp,36); // second patient still eligible
  h.cd=0;assert.equal(order(h,'skill'),'');assert.equal(h.xp,36);
  tank.lastHurt=127;h.cd=0;assert.equal(order(h,'skill'),'');assert.equal(h.xp,36);
  const records=ledger.finish().teams[0].units;
  assert.equal(records.filter(a=>a.rescueXp===36).length,2);
});
test('救援成长不替玩家晋升，到四级即止，工人和单独自疗不计',()=>{
  const {s,h,add,order}=setup(false);
  const w=add('worker');for(const t of [w,h]){t.hp=2;t.lastHurt=0}
  order(h,'skill');assert.equal(h.xp,0);
  const t=add('melee',22);t.hp=1;t.lastHurt=0;h.cd=0;
  s._xp(h,250);order(h,'skill');assert.equal(h.level,4);assert.equal(h.hero,false);
  const before=h.xp;t.hp=1;t.lastHurt=.05;h.cd=0;s.step();order(h,'skill');assert.equal(h.xp,before);
});
test('渡厄在引灯治疗前选人，控制优先、血比次之，不挤掉护体和已有强盾',()=>{
  const {s,h,add,cast}=setup();
  const worker=add('worker'),air=add('flyer'),hero=add('ranged'),tank=add('heavy',29,25.8);
  const near=add('melee',24.5),rear=add('ranged',20),far=add('melee',15);
  s.players[0].tier=2;
  s._xp(hero,280);assert.equal(s._promote(hero),'');
  for(const t of [worker,air,hero,far]){t.rootTime=2;t.hp=1}
  s._guard(near,{power:.65,duration:8});
  near.hp=9;tank.hexTime=2;tank.cd=7;tank.silenceTime=3;
  tank.elementMarks={水:{time:3,hits:0},土:{time:3,hits:1}};
  rear.hp=11;rear.rootTime=2;rear.slowTime=2;rear.threadTime=1;
  assert.equal(cast(),'');
  assert.equal(tank.cd,3);assert.equal(tank.silenceTime,3);
  assert.equal(tank.hexTime,0);assert.ok(!Affinity.status(tank).includes('寒霜'));
  assert.equal(tank.elementMarks.水.time,3);assert.equal(tank.elementMarks.土.hits,1);
  assert.equal(rear.rootTime+rear.slowTime+rear.threadTime,0);
  for(const a of [rear,tank])assert.equal(a.passage.source,h.id);
  for(const a of [worker,hero,air,near,far,h])assert.ok(!a.passage);
  assert.equal(near.guard,.65);assert.equal(worker.guardTime,4);assert.equal(far.guardTime,0);
});
test('引灯不能改变借道名额，满血同距按编号选人，强盾仍可解控',()=>{
  const {s,h,add,cast}=setup();
  const [a,b,c]=[add('melee',23),add('melee',25),add('melee',26)];
  assert.deepEqual(s.passageTargets(h),[a,b]);
  for(const t of [h,a,b,c])s._guard(t,{power:.6,duration:5});
  s.players[0].tech.shrine=1;
  a.hp=102;b.hp=105;c.hp=107;
  assert.equal(cast(),'');
  assert.ok(a.passage&&b.passage&&!c.passage);assert.ok(c.hp<b.hp);
});
test('借道按移动指令生效，攻击移动、定身、船主阵亡即失效，疾行不叠加',()=>{
  const {s,h,add,cast,order}=setup(),a=add('melee'),b=add('melee',28,24,1);
  const base=s.moveSpeed(a);cast();
  assert.equal(s.moveSpeed(a),base);
  order(a,'attackMove',{x:31,y:24});assert.equal(s.moveSpeed(a),base);
  order(a,'move',{x:31,y:24});a.surgeTime=4;assert.equal(s.moveSpeed(a),base*1.5);
  a.rootTime=1;assert.equal(s.moveSpeed(a),0);assert.equal(s.inPassage(a),false);
  a.rootTime=0;s._damage(b,h,9999);
  assert.ok(!s.inPassage(a));assert.equal(s.moveSpeed(a),base*1.25);
});
test('3 秒内可穿己方防线，仍被敌兵和建筑阻挡，4 秒护体独立到期',()=>{
  for(const kind of ['ally','enemy','house']){
    const {s,add,order,run,cast}=setup();
    const a=add('melee',22);a.hp=41;
    add(kind==='house'?'house':'titan',25,24,kind==='enemy'?1:0);
    cast();order(a,'move',{x:34,y:24});run(59);
    assert.ok(a.passage);
    if(kind==='ally')assert.ok(a.x>30);
    if(kind==='enemy')assert.ok(a.x<25);
    if(kind==='house')assert.ok(s.grid.free(a.x,a.y));
    run(1);assert.ok(!a.passage);assert.ok(a.guardTime>.99);
    run(20);assert.equal(a.guardTime,0);
  }
});
test('双自动按引灯与渡魂两档阈值改变顺序，受控时先 E，未交战保留 E',()=>{
  for(const [rank,hp,first,after] of [[0,51,'advanced',88],[1,51,'skill',106],[1,90,'advanced',127]]){
    const {s,h,add}=setup(),a=add('melee'),b=add('melee',26);
    h.autoQ=h.autoE=true;s.players[0].tech.shrine=rank;
    s._autoCast(h);assert.equal(h.advancedCd,0);
    a.hp=hp;b.hp=125;a.lastHurt=b.lastHurt=0;
    s._autoCast(h);assert.ok(first==='advanced'?h.advancedCd&&!h.cd:h.cd&&!h.advancedCd);
    s._autoCast(h);assert.equal(a.hp,after);
  }
  const {s,h,add}=setup(),u=add('melee');u.rootTime=2;
  h.autoQ=h.autoE=true;s._autoCast(h);assert.ok(h.advancedCd);assert.equal(u.rootTime,0);
});
test('低血船主脱战后遇伏先于首击自保，迷雾和远处的敌人不会引发误判',()=>{
  const {s,h,add}=setup();
  const foe=add('melee',30,25.8,1);
  h.hp=65;h.autoE=true;
  s._autoCast(h);assert.equal(h.advancedCd,0);
  foe.x=26;s.visible=()=>false;
  s._autoCast(h);assert.equal(h.advancedCd,0);
  s.visible=()=>true;s._autoCast(h);assert.ok(h.advancedCd);
});
test('困难 AI 需要看见追兵才下移动指令，不拉走健康战兵',()=>{
  const {s,h,add,cast}=setup(),a=add('ranged'),b=add('melee',21),enemy=add('melee',25,24,1);
  const bot=new Bot(s,0,2,'hero');bot.army=[h,a,b];bot.enemies=[enemy];
  a.hp=10;b.hp=12;cast();
  s.visible=()=>false;bot.usePassage();assert.equal(a.order.type,'hold');
  s.visible=()=>true;bot.usePassage();assert.equal(a.order.type,'move');assert.equal(b.order.type,'hold');
  assert.ok(b.passage); // frontline can still use a manual move or the normal retreat plan
});
test('复盘分开记录可借道、实际走动、3 秒后存活，未完整结算时不虚报',()=>{
  for(const mode of ['end','death','survive']){
    const {s,h,add,cast,order,run,ledger}=setup(),a=add('melee'),b=add('melee',20),foe=add('ranged',32,24,1);
    cast();order(a,'move',{x:18,y:23});run(7);
    order(a,'move',{x:24,y:24});run(4);
    if(mode==='death')s._damage(foe,a,999);
    if(mode!=='end')run(55);
    const u=ledger.finish().teams[0].heroes.find(t=>t.id===h.id),c=u.tactics[0];
    assert.deepEqual([c.amount,c.count,c.moved],[2,1,[a.id]]);
    assert.equal(c.remaining,mode==='end'?undefined:Number(mode==='survive'));
    assert.ok(b.hp>0);
  }
});
