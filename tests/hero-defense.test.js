'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f);

function battle(race,type,team=0){
  const map={w:46,h:46,spawns:[{x:5,y:5},{x:40,y:40}],nodes:[],tiles:Array(46*46).fill(0)};
  const s=new Sim({map,races:team?[0,race]:[race,0],humanTeams:[0],fog:false});
  const u=s._spawn(team,type,{x:22,y:22}),a=s._spawn(1-team,'melee',{x:24,y:22});
  for(const e of [u,a]){e.autoQ=false;e.order={type:'hold'};e.attackCd=100}
  s._xp(u,280);
  const promote=()=>assert.equal(s.command(team,{type:'promote',ids:[u.id]}),'');
  return {s,u,a,promote};
}

test('all 48 unit types including workers gain protection on promotion and retain it at level five',()=>{
  let count=0;
  for(const [race,r] of DATA.races.entries())for(const [type,d] of Object.entries(r.defs)){
    if(d.building)continue;
    count++;
    for(const team of [0,1]){
      const {s,u,a,promote}=battle(race,type,team);
      const baseline=d.attack==='shell'?30:40;
      assert.equal(u.level,4);
      assert.equal(s._damage(a,u,40),baseline,d.name);
      promote();assert.equal(u.hp,u.maxHp);
      assert.equal(s._damage(a,u,40),baseline*.7,d.name);
      s._xp(u,180);assert.equal(u.level,5);
      u.silenceTime=10;
      assert.equal(s._damage(a,u,40),baseline*.7,d.name);
      assert.equal(u.guardTime,0);
    }
  }
  assert.equal(count,48);
});

test('mixed hits and normal attacks use the same protection as targeting forecasts and round once',()=>{
  const {s,u,a,promote}=battle(0,'ranged');
  const p={physical:40,elemental:25,element:'火',mental:41},d=Affinity.unit(u),attack=Affinity.unit(a);
  assert.equal(Affinity.amount(p,d,u),100);
  promote();
  assert.equal(Affinity.amount(p,d,u),70);
  assert.equal(s._hit(a,u,p),70);
  assert.equal(u.mindHits,1);assert.equal(u.elementMarks['火'].hits,1);
  assert.equal(Affinity.primary(attack,d,true),-40);
  const hp=u.hp;
  s._strike(a,u,attack);
  assert.equal(hp-u.hp,Math.round(a.damage*.85*.7));
  assert.equal(hp-u.hp,Math.round(a.damage*Affinity.scale(attack,u)));
});

test('guard and penetration modify only the temporary shield and never bypass hero protection',()=>{
  const {s,u,a,promote}=battle(0,'ranged');promote();
  s._guard(u,{power:.5,duration:1});
  assert.equal(s._damage(a,u,100),35);
  assert.equal(s._damage(a,u,100,1),70);
  for(let i=0;i<21;i++)s.step();
  assert.equal(u.guardTime,0);
  assert.equal(s._damage(a,u,50),35);
});

test('persistent damage follows the status at each tick and retains the minimum hit and immunity rules',()=>{
  const {s,u,a,promote}=battle(0,'ranged');
  s._ignite(a,u,4);
  for(let i=0;i<20;i++)s.step();
  assert.equal(u.maxHp-u.hp,4);
  promote();
  for(let i=0;i<40;i++)s.step();
  assert.equal(u.maxHp-u.hp,6);
  assert.equal(s._damage(a,u,1),1);
  const machine=battle(0,'heavy');machine.promote();
  assert.equal(machine.s._hit(machine.a,machine.u,{mental:100}),0);
  assert.equal(machine.u.hp,machine.u.maxHp);
});
