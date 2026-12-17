'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);
function field(team=0,enemyRace=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const opp=1-team,s=new Sim({map,races:team?[enemyRace,3]:[3,enemyRace],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const order=(a,type,extra={})=>s.command(a.team,{type,ids:[a.id],...extra});
  const promote=a=>{s._xp(a,280);assert.equal(order(a,'promote'),'')};
  const h=add('heavy',24),e=DATA.races[3].defs.heavy.advanced;
  const step=n=>{while(n-->0)s.step()};
  const E=()=>assert.equal(order(h,'advanced'),'');
  const Q=()=>assert.equal(order(h,'skill'),'');
  const report=()=>ledger.records.get(h.id);
  const log=()=>report().tactics.at(-1);
  return {s,h,e,team,opp,order,add,promote,E,Q,step,report,log};
}

test('撞煞引火只转移一次自动攻击，不改连弩关锁定，不额外打断攻速',()=>{
  for(const team of [0,1]){
    const {s,h,add,opp,Q,step,report}=field(team);
    const tower=add('tower',27,24,opp),a=add('ranged',22);
    tower.focus=a.id;
    Q();assert.equal(tower.toll.source,h.id);assert.equal(tower.toll.until,4);
    assert.equal(h.cd,23);assert.ok(tower.hp<tower.maxHp);
    tower.attackCd=0;step(1);
    assert.equal(tower.focus,a.id);assert.equal(a.hp,a.maxHp);assert.ok(h.hp<h.maxHp);
    assert.ok(tower.attackCd>0);assert.equal(tower.toll,null);
    const hp=h.hp;
    assert.equal(report().tolls[0].taken,.05);assert.equal(report().tolls[0].partner,'ranged');
    step(30);assert.equal(h.hp,hp);assert.ok(a.hp<a.maxHp);
    assert.equal(s.effects.filter(x=>x.toll==='take').length,0);
  }
});

test('引火不夺走主动点名，不替工人、英雄、空军挡箭，不跨雾、不超距、四秒失效',()=>{
  for(const mode of ['worker','hero','flyer','manual','fog','range','expired','killed','second']){
    const {s,h,add,opp,Q,step,order,promote,report}=field();
    const t=add('tower',27,24,opp),a=add(mode==='worker'||mode==='flyer'?mode:'ranged',22);
    if(mode==='hero')promote(a);
    t.focus=a.id;Q();
    if(mode==='manual')assert.equal(order(t,'attack',{target:a.id}),'');
    if(mode==='fog')s.visible=(k,x,y)=>k!==opp||x!==h.x;
    if(mode==='range')h.x=14;
    if(mode==='killed')s._remove(h);
    if(mode==='expired')step(79);
    if(mode==='second'){
      const b=add('heavy',24,25);
      assert.equal(order(b,'skill'),'');assert.equal(t.toll.source,h.id);
      continue;
    }
    t.attackCd=0;step(1);
    assert.equal(report().tolls[0].taken,undefined,mode);
    assert.equal(h.hp,mode==='killed'?0:h.maxHp,mode);
    if(mode==='expired')assert.ok(!t.toll);
  }
});

test('引火限存活的已完工防御建筑，普通兵目标仍吃半伤',()=>{
  for(const kind of ['house','unfinished','doomed','melee']){
    const {s,h,opp,Q,add,report}=field();
    const t=add(kind==='house'||kind==='melee'?kind:'tower',27,24,opp);
    if(kind==='unfinished')t.progress=.5;
    if(kind==='doomed')t.hp=1;
    Q();assert.ok(t.hp<t.maxHp);assert.ok(!t.toll);assert.ok(!report().tolls);
    if(kind==='melee')assert.ok(t.maxHp-t.hp<=44);
  }
});

test('接驾按基础移速、距离和编号选两名普通地面兵，覆盖三格与九格边界',()=>{
  const {s,h,add,e,promote,E,log}=field();
  promote(h);
  const close=add('sage',21.01),slow=add('sage',15),ally=add('titan',24,27),far=add('titan',24,14.99);
  const old=add('sage',28);promote(old);
  const worker=add('worker',23),air=add('flyer',25),lamp=add('ranged',29);
  lamp.slowTime=10;
  assert.deepEqual(s.convoyTargets(h,e).map(t=>t.id),[slow.id,ally.id]);
  E();assert.equal(h.surgeTime,4);assert.equal(h.furyTime,6);assert.equal(h.advancedCd,39);
  assert.equal(worker.surgeTime,0);assert.equal(air.surgeTime,0);
  assert.ok(ally.convoy&&slow.convoy);assert.equal(slow.furyTime,0);
  for(const t of [worker,air,lamp,far,old,close])assert.ok(!t.convoy);
  assert.equal(log().riders.length,2);
});

test('十二帧预警不拖动驻守兵，只加速靠近的路段，换肩后正常移动且保留原命令',()=>{
  for(const team of [0,1]){
    const {s,h,add,promote,E,step,order,log}=field(team);
    const a=add('sage',18),b=add('titan',30);
    promote(h);E();
    assert.equal(order(a,'move',{x:34,y:24}),'');
    const forward=a.order;step(11);
    assert.ok(Math.abs(a.x-18-.55*1.68)<1e-6);assert.equal(b.x,30);
    const x=a.x;step(1);assert.ok(Math.abs((a.x-x)*20-1.68*1.85)<1e-6);
    assert.equal(s.moveSpeed(b,{x:39,y:24}),1.72);
    assert.equal(s.moveSpeed(b,{x:24,y:24}),1.72*1.85);
    step(20);assert.equal(log().count,1);assert.equal(log().riders[0].mode,'met');
    assert.ok(!a.convoy&&a.furyTime>0&&a.fury===.5);
    assert.equal(s.moveSpeed(h),1.96*1.6);assert.equal(a.order,forward);
    assert.equal(b.x,30);step(100);
    assert.equal(log().riders[1].mode,'expired');
    assert.equal(s.moveSpeed(h),1.96);assert.equal(s.convoys.length,0);
  }
});
test('帝辇可主动折返换肩，定身期间不结算且不延长时限，减速仍有效',()=>{
  const {s,h,add,promote,E,step,order,log}=field();
  const a=add('ranged',20);promote(h);E();
  a.rootTime=2;assert.equal(order(h,'move',{x:20,y:24}),'');
  step(22);assert.equal(log().count,0);assert.equal(a.x,20);
  h.rootTime=.25;step(17);assert.equal(log().count,0);
  step(1);assert.equal(log().count,1);assert.equal(log().riders[0].time,2);
  assert.equal(log().until,6);
  a.slowTime=2;assert.equal(s.moveSpeed(a),2.05*1.6*.7);
  assert.equal(a.order.type,'hold');
});
test('隔墙、脱离、晋升、阵亡分别结束接驾，不会误记换肩',()=>{
  for(const cause of ['wall','range','upgrade','lost','broken','timeout']){
    const {s,h,add,promote,E,step,log}=field();
    const a=add('ranged',18);promote(h);E();
    if(cause==='wall')s.grid.cells[24*s.map.w+21]=1;
    if(cause==='range')a.x=13.99;
    if(cause==='upgrade')promote(a);
    if(cause==='lost')s._remove(h);
    if(cause==='broken')s._remove(a);
    if(cause==='timeout'){a.x=22;a.rootTime=6.1}
    step(cause==='timeout'?120:1);
    const t=log();
    assert.equal(t.count,0);assert.equal(t.riders[0].mode,({upgrade:'broken',timeout:'expired'})[cause]||cause,cause);
    assert.equal(s.convoys.length,0);assert.ok(!a.convoy);
  }
});
test('自动与电脑不因孤工、空房或雾中威胁浪费 E，遇到阵亡加攻速仍可救急',()=>{
  for(const kind of ['house','worker','hidden','tower','hurt','weaker']){
    const {s,h,e,team,opp,add,promote,order}=field();
    const enemy=add(['house','worker','tower'].includes(kind)?kind:'ranged',29,24,opp);
    const b=new Bot(s,team,2,'auto');s.players[team].tech.forge=2;
    promote(h);h.autoE=true;
    order(h,'move',{x:15,y:24});
    if(kind==='hidden')s.visible=()=>false;
    if(kind==='weaker'||kind==='hurt')s._fury(h,.38,5);
    if(kind==='hurt'){h.hp=168;h.rootTime=2}
    const expected=['tower','hurt','weaker'].includes(kind);
    assert.equal(b.useful(h,e,[enemy]),expected,kind);
    s._autoCast(h);assert.equal(h.advancedCd>0,expected,kind);
    if(kind==='hurt'){assert.equal(h.hp,204);assert.equal(h.rootTime,0);assert.equal(h.fury,.5)}
    assert.equal(h.order.type,'move');
  }
});
