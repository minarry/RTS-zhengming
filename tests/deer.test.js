'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai','ledger'])require('../src/'+f);
function field(team=0,enemyRace=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const opp=1-team,s=new Sim({map,races:team?[enemyRace,2]:[2,enemyRace],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();s.players[team].tier=3;
  const ledger=new BattleLedger(s);
  function add(type,x,y=24,k=team){
    const u=s._spawn(k,type,{x,y},true);u.order={type:'hold'};u.autoQ=u.autoE=false;u.attackCd=100;return u;
  }
  const order=(a,type,extra={})=>s.command(a.team,{type,ids:[a.id],...extra});
  const promote=a=>{s._xp(a,280);assert.equal(order(a,'promote'),'')};
  const h=add('mage',24),t=add('melee',29.3,24,opp),a=add('melee',26,25);
  const E=()=>{assert.equal(order(h,'advanced'),'')};
  const step=n=>{for(let i=0;i<n;i++)s.step()};
  return {h,t,a,s,team,opp,ledger,add,order,promote,E,step};
}

const d=DATA.races[2].defs.mage,sk=d.advanced;
function prep(team=0){
  const f=field(team);
  const {h,t,s,order}=f;
  f.promote(h);h.attackCd=100;
  assert.equal(order(h,'skill'),'');
  assert.equal(s.boltPlan(h,sk)?.target,t);
  f.log=()=>f.ledger.records.get(h.id).tactics.at(-1);
  return f;
}
test('鹿角连雷与春雷只补缺口，不回跳、不透雾、不波及第四人',()=>{
  for(const spell of [false,true])for(const hidden of [0,1,2,3]){
    const {s,h,t,order,add,opp}=field(),x=t.x;
    const b=add('melee',x+2.8,24,opp),c=add('ranged',x+5.6,24,opp),u=add('worker',x+8.4,24,opp);
    const sides=[t,b,c,u],struck=[],hit=s._hit;
    if(hidden)s.visible=(_,x)=>x!==sides[hidden].x;
    s._hit=function(src,target){struck.push(target);return hit.apply(this,arguments)};
    if(spell)assert.equal(order(h,'skill'),'');else s._strike(h,t,d);
    assert.deepEqual(struck.map(v=>v.id),sides.slice(0,hidden||3).map(v=>v.id));
    assert.equal(s.boltTarget(h,sk),t);
  }
});
test('雷鹿优先原目标旁敌。建筑不作中继，工人不带印',()=>{
  for(const type of ['tower','worker','melee']){
    const {h,s,t,add,opp}=field();
    const b=add(type,t.x+2.8,24,opp),c=add('melee',t.x+5.6,24,opp);
    const a=type==='melee'&&add('ranged',t.x,26,opp);
    s._strike(h,t,d);
    assert.ok(b.hp<b.maxHp);
    if(a)assert.ok(a.hp<a.maxHp);
    assert.equal(c.hp<c.maxHp,type==='worker');
    s._strike(h,b,d);
    assert.equal(!!s.boltTarget(h,sk),type==='melee');
  }
});
test('两边均能引雷。星转先在自身解控，1 秒落雷只打落点，不追原主目标',()=>{
  for(const k of [0,1]){
    const {s,h,a,t,add,opp,E,step,log}=prep(k);
    const b=add('ranged',t.x,25.3,opp),ally=add('ranged',22,24),hp=t.hp;
    a.rootTime=ally.rootTime=3;E();
    assert.equal(s.bolts[0].relay,a.id);
    assert.equal(ally.rootTime+a.rootTime,0);
    assert.equal(t.hp,hp);assert.equal(log().mode,'pending');
    t.x+=3;step(19);assert.equal(b.hp,b.maxHp);
    step(1);
    assert.equal(s.bolts.length,0);
    assert.equal(t.hp,hp);assert.ok(b.hp<b.maxHp);
    assert.equal(b.silenceTime,1.5);assert.equal(b.slowTime,4);
    assert.equal(log().count,1);assert.equal(log().amount,b.maxHp-b.hp);
    assert.equal(log().mode,'hit');assert.equal(log().partner,a.type);
  }
});
test('惊蛰原地解围优先，仅右键点名雷印可越过近身敌人',()=>{
  for(const aim of [false,true]){
    const {s,h,opp,t,order,add,E,step,log}=prep();
    const near=add('melee',23,24,opp),hp=t.hp;
    if(aim)assert.equal(order(h,'attack',{target:t.id}),'');
    E();assert.equal(near.silenceTime>0,!aim);
    assert.equal(s.bolts.length,+aim);
    step(20);assert.equal(t.hp<hp,aim);
    assert.equal(log().mode,aim?'hit':'local');
  }
});
test('接应兵必须在星转名单里且未晋升。雷印只认最近三秒可见战兵',()=>{
  for(const mode of ['out','beyond','rank','hero','fog','time']){
    const {a,s,t,h,step,order}=prep();
    if(mode==='out')a.x=24;
    if(mode==='beyond')t.x=33.1;
    if(mode==='rank'){a.x=28.3;a.y=24}
    if(mode==='hero')a.hero=true;
    if(mode==='fog')s.visible=()=>false;
    if(mode==='time'){step(59);assert.ok(s.boltTarget(h,sk));step(1)}
    assert.equal(s.boltPlan(h,sk),null,mode);
    assert.ok(order(h,'advanced'));assert.equal(h.advancedCd,0);
  }
});
test('惊蛰预警后可闪避，失明、断援及鹿君阵亡会中断，号令和冷却不返还',()=>{
  for(const mode of ['miss','broken','hero','lost','fog','hidden']){
    const {h,a,s,t,step,E,log}=prep();
    const hp=t.hp;E();step(5);
    if(mode==='miss')t.x+=3;
    if(mode==='broken')a.x=22;
    if(mode==='hero')a.hero=true;
    if(mode==='lost')h.hp=0;
    if(mode==='fog')s.visible=()=>false;
    if(mode==='hidden'){const x=t.x;t.x+=.7;s.visible=(_,px)=>px===x}
    step(15);
    assert.equal(t.hp,hp);assert.equal(s.bolts.length,0);
    assert.equal(log().mode,mode==='hero'?'broken':mode==='hidden'?'miss':mode);
    assert.ok(h.advancedCd>30);
  }
});
test('困难电脑等预警可见再避开雷圈，来不及走出的中军继续守点',()=>{
  const {s,t,opp,add,E}=prep();
  const a=add('ranged',t.x+1.7,24,opp);
  E();
  const b=new Bot(s,opp,2,'auto'),f=s.bolts[0],commands=[];
  b.army=[t,a];b.issue=(kind,list,goal)=>commands.push([kind,list[0].id,goal]);
  b.dodgeBolt(f);assert.equal(commands.length,0);
  for(let i=0;i<6;i++)s.step();
  s.visible=()=>false;
  b.dodgeBolt(f);assert.equal(commands.length,0);
  s.visible=()=>true;b.dodgeBolt(f);
  assert.equal(commands.length,1);assert.equal(commands[0][1],a.id);
  assert.ok(commands[0][2].x>f.x+f.radius);
});
test('自动惊蛰与电脑共用接应条件，移动中不抢施，失去视野不空放',()=>{
  const {s,h,t}=prep();
  const b=new Bot(s,0,2,'auto');
  assert.equal(b.useful(h,sk,[t]),true);
  h.order={type:'move',x:18,y:20};
  assert.ok(s._cast(h,'advanced',true));
  h.order={type:'hold'};s.visible=()=>false;
  assert.equal(b.useful(h,sk,[]),false);
  assert.ok(s._cast(h,'advanced',true));
  s.visible=()=>true;
  assert.equal(s._cast(h,'advanced',true),'');
  assert.equal(s.bolts.length,1);
});

