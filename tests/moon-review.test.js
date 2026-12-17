'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ledger'])require('../src/'+f);

function setup(){
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:[2,1],fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const ledger=new BattleLedger(s);
  const add=(type,x,y=24,t=0)=>{
    const u=s._spawn(t,type,{x,y},true);
    u.order={type:'hold'};u.attackCd=300;
    return u;
  };
  const h=add('ranged',24),first=add('titan',31,24,1);
  const issue=(u,type,params={})=>s.command(u.team,{type,ids:[u.id],...params});
  const advance=n=>{for(let i=0;i<n*20;i++)s.step()};
  const cast=()=>{
    assert.equal(issue(h,'attack',{target:first.id}),'');
    assert.equal(issue(h,'advanced'),'');
    assert.equal(issue(h,'hold'),'');
  };
  s._xp(h,280);assert.equal(issue(h,'promote'),'');
  return {s,h,first,add,issue,advance,cast,ledger};
}

test('moon review separates the initial strike, return sweep and extra water damage without double credit',()=>{
  const {s,h,first,add,advance,issue,cast,ledger}=setup();
  const a=add('titan',27,24,1),b=add('titan',29,23.5,1),escort=add('melee',29,24.5);
  const hp=first.hp+a.hp+b.hp;
  cast();assert.ok(issue(h,'advanced'));
  const base=hp-first.hp-a.hp-b.hp;
  advance(1.5);
  const extra=hp-first.hp-a.hp-b.hp-base;
  assert.ok(extra>0);
  s._damage(first,escort,9999);s._cleanup();
  advance(38.5);
  // The killer may have gained maximum health from levelling up.
  const beforeSecond=first.hp+a.hp+b.hp;
  cast();advance(1.5);
  const actual=base+extra+beforeSecond-first.hp-a.hp-b.hp;
  const [us,them]=ledger.finish().teams,u=us.heroes[0];
  assert.deepEqual(u.tactics,[
    {kind:'moon',name:'回月',started:0,until:1.5,count:3,amount:extra,resolved:true,relay:escort.id,extra:2},
    {kind:'moon',name:'回月',started:40,until:41.5,count:3,amount:0,resolved:true,relay:0,extra:0}
  ]);
  assert.equal(u.damage,actual);
  assert.equal(u.score,actual);
  assert.equal(us.types.find(r=>r.type==='ranged').damage,actual);
  assert.ok(them.units.every(r=>!r.tactics));
});

test('an escorted return over the original target slows but never credits a second hit',()=>{
  const {add,first,cast,advance,ledger}=setup();
  const escort=add('melee',27);
  cast();const after=first.hp;advance(1.5);
  assert.equal(first.hp,after);
  const [c]=ledger.finish().teams[0].heroes[0].tactics;
  assert.deepEqual([c.resolved,c.count,c.relay,c.extra,c.amount],[true,1,escort.id,0,0]);
});

test('an empty moon sweep is distinct from range cancellation, hero death or the match ending early',()=>{
  for(const reason of ['miss','range','death','end']){
    const {s,h,first,cast,advance,issue,ledger}=setup();
    cast();
    if(reason==='miss')assert.equal(issue(first,'move',{x:31,y:30}),'');
    if(reason==='range')assert.equal(issue(h,'move',{x:18,y:24}),'');
    if(reason==='death'){s._damage(first,h,9999);s._cleanup()}
    advance(reason==='end'?.5:2);
    const {teams,duration}=ledger.finish(),u=teams[0].heroes[0],[c]=u.tactics;
    assert.equal(c.resolved,reason==='miss',reason);
    assert.equal(c.cancelled,reason==='range'?'range':undefined,reason);
    assert.equal(c.count,0,reason);
    assert.equal(c.amount,0,reason);
    assert.equal(u.alive,reason!=='death',reason);
    assert.equal(duration<c.until,reason==='end',reason);
  }
});
