'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai'])require('../src/'+f);
const {skill:q,advanced:e}=DATA.races[3].defs.warden;
function setup(team=0){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:team?[0,3]:[3,0],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const add=(type,x,y=24,t=team)=>{
    const u=s._spawn(t,type,{x,y},true);
    u.order={type:'hold'};u.attackCd=300;
    return u;
  };
  const foe=(x,y=24,type='melee')=>add(type,x,y,1-team);
  const ticks=n=>{for(let i=0;i<n;i++)s.step()};
  const cast=(u,type='skill')=>s.command(u.team,{type,ids:[u.id]});
  const hero=u=>{s._xp(u,280);assert.equal(cast(u,'promote'),'');return u};
  const paid=()=>s.effects.reduce((n,f)=>n+(f.transfer||0),0);
  return {s,add,foe,ticks,cast,hero,paid};
}
test('local pulse takes priority unless a visible remote combatant is ordered, capped at three',()=>{
  for(const team of [0,1]){
    const {s,add,foe,cast}=setup(team);
    const u=add('warden',24),a=add('vanguard',28),local=foe(27,25.9);
    const far=[28.6,29,29.5,30].map(x=>foe(x));
    assert.equal(cast(u),'');
    assert.ok(local.threadTime);assert.ok(far.every(t=>!t.threadTime));
    u.cd=0;
    assert.equal(s.command(team,{type:'attack',ids:[u.id],target:far[3].id}),'');
    assert.equal(cast(u),'');
    assert.deepEqual(far.map(t=>!!t.threadTime),[true,true,false,true]);
    assert.equal(a.hp,a.maxHp);
  }
});
test('relay needs a living nonhero ground frontliner and visible enemy fighters inside both radii',()=>{
  const {s,add,foe,cast,hero}=setup();
  const u=add('warden',24),a=add('melee',28.01),t=foe(30.01);
  add('ranged',28);add('worker',28);add('flyer',28);hero(add('vanguard',28));
  foe(29,24,'worker');
  const reject=()=>{assert.ok(cast(u));assert.equal(u.cd,0);assert.equal(t.hp,t.maxHp)};
  reject();a.x=28;reject();t.x=30;
  const visible=s.visible;s.visible=()=>false;reject();
  s.visible=visible;assert.equal(cast(u),'');assert.equal(t.threadTime,4);
});
test('another ordinary puppet can prime E, thread matures at 1.5 seconds and expires at 4',()=>{
  for(const [n,eligible] of [[29,false],[30,true],[79,true],[80,false]]){
    const {add,foe,hero,ticks,cast,paid}=setup();
    const h=hero(add('warden',24)),a=add('melee',26),u=add('warden',25),t=foe(28);
    a.hp=55;assert.equal(cast(u),'');ticks(n);
    if(n===29)assert.match(Affinity.status(t),/牵丝/);
    if(eligible)assert.match(Affinity.status(t),/可转魂/);
    if(n===80)assert.equal(t.threadTime,0);
    assert.equal(cast(h,'advanced'),'');
    assert.equal(paid()>0,eligible);
  }
});
test('refresh does not postpone maturity, cleansing breaks a thread even if a new slow follows',()=>{
  const {s,add,foe,hero,ticks,cast,paid}=setup();
  const h=hero(add('warden',24)),a=add('melee',26),u=add('warden',25),t=hero(foe(28));
  a.hp=50;assert.equal(cast(u),'');ticks(22);assert.equal(cast(h),'');ticks(8);
  assert.equal(t.threadDelay,0);assert.ok(t.threadTime>3);
  s._heroCall(t,'forge',t);
  assert.equal(t.threadTime,0);assert.equal(t.slowTime,0);
  t.slowTime=2;assert.equal(cast(h,'advanced'),'');assert.equal(paid(),0);
});
test('spirit-immune targets still take wood but cannot fund E, even with a bell',()=>{
  const {add,foe,hero,cast,paid}=setup();
  const h=hero(add('warden',24)),t=foe(28,24,'heavy');
  add('melee',26).hp=10;
  assert.ok(Affinity.unit(t).immune);assert.equal(cast(h),'');
  assert.ok(t.hp<t.maxHp);assert.ok(!t.threadTime);
  h.soulTime=2;assert.ok(cast(h,'advanced'));assert.equal(h.advancedCd,0);assert.equal(paid(),0);
});
test('the 60% budget is split by health ratio among two ordinary fighters with excess retained',()=>{
  const {s,add,hero,paid}=setup();
  s.players[0].tier=2;
  const h=hero(add('warden',24)),a=add('melee',25),b=add('ranged',26),c=add('heavy',27);
  const excluded=[hero(add('mage',24)),add('melee',28.01),add('worker',26)];
  for(const u of excluded)u.hp=1;
  h.hp=15;a.hp=35;b.hp=10;c.hp=120;
  s._shareDrain(h,200,180,e.transfer);
  assert.deepEqual([paid(),h.hp,a.hp,b.hp,c.hp],[90,45,80,55,120]);
  assert.ok(excluded.every(u=>u.hp===1));
  a.hp=a.maxHp-3;b.hp=b.maxHp;c.hp=c.maxHp;
  s._shareDrain(h,100,50,e.transfer);
  assert.equal(h.hp,102);assert.equal(a.hp,a.maxHp);
  b.hp=10;s._shareDrain(h,100,10,e.transfer);
  assert.equal(h.hp,156);assert.equal(b.hp,16);
});
test('only a nearby allied combat death after bell research grants the three-second window, even with Q ready',()=>{
  for(const [rank,type,x,n,ok] of [[0,'melee',26,0,false],[1,'worker',26,0,false],[1,'melee',28.01,0,false],
    [1,'melee',28,59,true],[2,'vanguard',26,60,false]]){
    const {s,add,foe,hero,ticks,cast,paid}=setup();
    const h=hero(add('warden',24)),t=foe(28.8),a=add('ranged',27),victim=add(type,x);
    s.players[0].tech.forge=rank;a.hp=20;s._damage(t,victim,9999);ticks(n);
    assert.equal(h.cd,0);assert.equal(h.soulTime>0,ok);
    if(ok)assert.match(Affinity.status(h),/丧钟/);
    assert.equal(cast(h,'advanced'),'');assert.equal(paid()>0,ok);
  }
});
test('autocast and hard bot wait for the same mature link, respect fog, and still allow urgent casts',()=>{
  const {s,add,foe,hero,ticks,paid}=setup();
  const h=hero(add('warden',24)),a=add('melee',27),t=foe(28.75);
  a.hp=Math.round(a.maxHp*.65);
  const bot=new Bot(s,0,2,'auto'),visible=s.visible;
  s.visible=()=>false;
  assert.equal(bot.useful(h,q,[t]),false);assert.equal(bot.useful(h,e,[t]),false);
  s.visible=visible;assert.ok(bot.useful(h,q,[t]));
  h.autoQ=h.autoE=true;s._autoCast(h);
  assert.ok(h.cd>0);assert.equal(h.advancedCd,0);assert.ok(!bot.useful(h,e,[t]));
  ticks(29);assert.equal(h.advancedCd,0);
  ticks(1);assert.ok(h.advancedCd||bot.useful(h,e,[t]));
  ticks(4);assert.ok(h.advancedCd>0);assert.ok(paid()>0);
  h.advancedCd=h.cd=0;h.hp=30;t.threadDelay=1;
  s._autoCast(h);assert.ok(h.advancedCd>0);
});
test('dual auto reserves the opening for two seconds but never blocks a manual E or a finishing blow',()=>{
  for(const mode of ['reserve','single','manual','finish','wounded']){
    const {s,foe,add,hero,ticks,cast}=setup();
    const h=hero(add('warden',24)),t=foe(28.7);
    foe(28.8,25);
    h.autoE=true;h.autoQ=mode!=='single';
    if(mode==='finish')t.hp=4;
    if(mode==='wounded')h.hp=80;
    s._autoCast(h);
    if(mode==='reserve'){
      ticks(39);assert.equal(h.advancedCd,0);
      ticks(5);
    }else if(mode==='manual'){
      assert.equal(h.advancedCd,0);
      assert.equal(cast(h,'advanced'),'');
    }
    assert.ok(h.advancedCd>0,mode);
  }
});
