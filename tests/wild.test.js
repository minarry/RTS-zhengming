'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../src/data');
require('../src/sim');

function config(race=0){
  const n=46;
  const map={name:'平野',w:n,h:n,tiles:Array(n*n).fill(0),nodes:[],spawns:[{x:7,y:8},{x:39,y:38}]};
  return {map,races:[race,1],fog:false};
}
function field(race=0){
  const s=new Sim(config(race));
  for(const e of s.entities)if(e.type!=='base')s._remove(e);
  s._cleanup();
  return s;
}
const spawn=(s,type,x=20,y=22,team=0)=>s._spawn(team,type,{x,y},true);
const wild=(s,k=0)=>s.spawnWild({x:22,y:22},k);
const order=(s,e,type,rest={})=>s.command(e.team,{type,ids:[e.id],...rest});
const advance=(s,n)=>{for(let i=0;i<n;i++)s.step()};

test('classic matches have no guardians or conquest commands',()=>{
  const s=field();
  assert.ok(!s.war&&!s.entities.some(e=>e.wild));
  assert.ok(s.command(0,{type:'talent'}));
  assert.ok(s.command(1,{type:'fortify'}));
  assert.match(s.command(0,{type:'fallback'}),/逐鹿/);
});

test('wild sentries grant no vision, do not occupy the grid and cannot be controlled or attacked through fog',()=>{
  const s=field(),w=spawn(s,'melee',9,14);
  s.fog=true;
  const before=s.grid.cells.slice();
  const g=wild(s,1);
  s._vision();
  assert.equal(g.name,'赤羽鸾');
  assert.equal(g.wild,true);assert.equal(g.team,-2);
  assert.equal(s.visible(0,g.x,g.y),false);assert.equal(s.explored(1,g.x,g.y),false);
  assert.match(order(s,w,'attack',{target:g.id}),/视野/);
  assert.ok(s.command(0,{type:'move',ids:[g.id],x:1,y:1}));
  w.x=20;w.y=22;
  s._vision();
  assert.equal(order(s,w,'attack',{target:g.id}),'');
  advance(s,15);
  assert.ok(g.hp<g.maxHp);
  assert.ok(s.effects.some(f=>f.wild && f.type==='strike' && f.air) || w.burnTime>0);
  assert.deepEqual(s.grid.cells,before);
});

test('direct, automatic and attack-move acquisition work for both sides while passive workers remain safe',()=>{
  for(const team of [0,1])for(const action of ['idle','attack','attackMove']){
    const s=field(),g=wild(s),worker=spawn(s,'worker',21,21,team);
    assert.equal(order(s,worker,'move',{x:25,y:22}),'');
    advance(s,8);
    assert.equal(worker.hp,worker.maxHp);
    assert.equal(g.focus,0);
    const u=spawn(s,'ranged',18,22,team);
    if(action==='attack')assert.equal(order(s,u,action,{target:g.id}),'');
    if(action==='attackMove')assert.equal(order(s,u,action,{x:29,y:22}),'');
    advance(s,10);
    assert.ok(g.hp<g.maxHp);
    assert.equal(g.focus,u.id);
    assert.ok(u.hp<u.maxHp);
    assert.equal(worker.hp,worker.maxHp);
  }
});

test('stationary guardians reset between fights and elites arc only into nearby combatants',()=>{
  const s=field(),g=wild(s,2);
  const soldiers=[spawn(s,'melee',21),spawn(s,'ranged',20),spawn(s,'flyer',21,21),spawn(s,'ranged',19)];
  const bystander=spawn(s,'worker',21,23);
  order(s,bystander,'move',{x:20,y:23});
  s.step();
  assert.equal(soldiers.filter(e=>e.hp<e.maxHp).length,3);
  assert.equal(bystander.hp,bystander.maxHp);
  assert.equal(s.effects.filter(f=>f.wild && f.secondary).length,2);
  for(const u of [...soldiers,bystander])s._remove(u);
  s._cleanup();
  g.hp-=200;
  const low=g.hp;
  advance(s,100);
  assert.equal(g.hp,low);
  advance(s,90);
  assert.equal(g.hp,g.maxHp);
  assert.equal(g.focus,0);
  assert.deepEqual([g.x,g.y],[22,22]);
});

test('wild kills do not count toward faction kills; XP is shared exactly once with nearby allied troops',()=>{
  for(const k of [0,1,2]){
    const s=field(),g=wild(s,k);
    const actor=spawn(s,'ranged'),friend=spawn(s,'melee',18),distant=spawn(s,'melee',8);
    const foe=spawn(s,'melee',26,21,1),worker=spawn(s,'worker',21);
    const removed=[];
    s.war={damage:(e,t,n)=>n,slain:(t,e)=>removed.push([t.id,e.team])};
    g.hp=5;
    assert.equal(order(s,actor,'skill'),'');
    assert.equal(s.get(g.id),undefined);
    assert.equal(s._damage(foe,g,99),0);
    assert.deepEqual(removed,[[g.id,0]]);
    assert.equal(actor.level,k===2?3:2);
    assert.equal(actor.xp,[25,55,5][k]);
    assert.equal(friend.level,k===2?2:1);
    assert.equal(friend.xp,[20,30,0][k]);
    for(const u of [foe,distant,worker])assert.equal(u.xp,0);
    assert.equal(s.players[0].kills,0);
    assert.equal(s.players[1].lost,0);
    assert.equal(s.winner,null);
  }
});

test('burning damage attributes the kill correctly after the original caster dies on either side',()=>{
  for(const monsterAttacks of [false,true]){
    const s=field(1),g=wild(s,1),u=spawn(s,'mage');
    const [source,target]=monsterAttacks?[g,u]:[u,g];
    const winners=[];
    s.war={step(){},damage:(e,t,n)=>n,slain:(t,e)=>winners.push(e.team)};
    s._ignite(source,target,4);
    s._remove(source);
    target.hp=1;
    advance(s,21);
    assert.equal(s.get(target.id),undefined);
    assert.equal(s.players[0].lost,Number(monsterAttacks));
    assert.equal(s.players[1].kills,0);
    assert.deepEqual(winners,monsterAttacks?[]:[0]);
  }
});

test('guardian debuffs interact with active skills, poison, death bursts and the normal damage rules',()=>{
  const s=field(1),g=wild(s,2),hound=spawn(s,'titan'),snake=spawn(s,'vanguard');
  s._strike(hound,g,DATA.races[1].defs.titan);
  assert.equal(g.silenceTime,2);
  s._strike(snake,g,DATA.races[1].defs.vanguard);
  assert.equal(g.burnTime,3);
  assert.equal(order(s,snake,'skill'),'');
  assert.ok(g.slowTime>0);
  s._guardCamp(g);
  assert.equal(s.effects.filter(f=>f.secondary && f.wild).length,0);
  assert.equal(order(s,hound,'move',{x:8,y:22}),'');
  advance(s,62);
  assert.equal(g.silenceTime,0);
  const ghosts=field(3),giant=spawn(ghosts,'titan'),beast=wild(ghosts);
  giant.hp=1;
  ghosts._guardCamp(beast);
  assert.equal(giant.hp,0);
  assert.equal(beast.hp,beast.maxHp-81);
  assert.equal(ghosts.players[0].pop,0);
  assert.equal(ghosts.players[0].lost,1);
});

test('a reinforced opening squad wins ordinary camps; an elite needs a larger force',()=>{
  function duel(race,kind,count){
    const s=field(race),army=[];
    for(let i=0;i<count;i++){
      const melee=i<Math.ceil(count*.6);
      army.push(spawn(s,melee?'melee':'ranged',melee?16:15,21+i%4));
    }
    const g=wild(s,kind);
    assert.equal(s.command(0,{type:'attack',ids:army.map(e=>e.id),target:g.id}),'');
    for(let i=0;i<1600&&g.hp>0&&army.some(e=>e.hp>0);i++)s.step();
    assert.equal(s.winner,null);
    return g.hp<=0;
  }
  for(let race=0;race<4;race++){
    assert.equal(duel(race,0,5),true);
    assert.equal(duel(race,1,5),true);
    assert.equal(duel(race,2,5),false);
    assert.equal(duel(race,2,9),true);
  }
});
