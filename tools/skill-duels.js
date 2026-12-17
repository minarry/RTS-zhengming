// node tools/skill-duels.js [output.json]
// Each deployment is played nine ways. Test no actives, Q only and each hero's E,
// keep both promoted units and all passive bonuses, and leave the opponent alone.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f);
const source=[
  [{melee:4,ranged:4,mage:2,warden:2,titan:1,heavy:1,vanguard:1},['warden','titan']],
  [{melee:2,ranged:4,mage:1,flyer:2,seeker:1,avatar:2},['seeker','ranged']],
  [{melee:4,ranged:4,vanguard:2,heavy:2,warden:3,titan:1},['heavy','warden']],
  [{melee:2,ranged:2,vanguard:2,mage:2,flyer:1,seeker:2,avatar:2},['seeker','avatar']],
  [{melee:4,ranged:4,vanguard:2,heavy:1,mage:1,warden:3,titan:1},['warden','titan']],
  [{melee:2,ranged:3,heavy:1,mage:2,sage:1,seeker:1,avatar:2},['ranged','seeker']],
  [{melee:4,ranged:4,vanguard:2,heavy:1,warden:2,titan:2},['melee','warden']],
  [{melee:2,ranged:3,mage:1,flyer:1,sage:1,seeker:2,avatar:2},['seeker','avatar']]
];
const plans=source.map(([counts,heroes],i)=>{
  const race=Math.floor(i/2),branch=i%2?'shrine':'forge',r=DATA.races[race];
  const army=Object.entries(counts).flatMap(([k,n])=>Array(n).fill(k)).sort((a,b)=>r.defs[a].range-r.defs[b].range);
  assert.equal(army.reduce((sum,k)=>sum+r.defs[k].pop,0),24);
  return {race,branch,army,counts,heroes,name:r.paths[branch].name};
});
const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
const cx=(map.w-1)/2,cy=(map.h-1)/2;
function play(pair,pitch,options,prepare){
  const s=new Sim({map,races:pair.map(i=>plans[i].race),fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const groups=[[],[]],tally=[{q:0,e:0},{q:0,e:0}];
  for(const [team,i] of pair.entries()){
    const {branch,army,heroes}=plans[i],p=s.players[team],dir=team?1:-1;
    p.tier=3;p.cap=24;p.tech={forge:1,shrine:1};p.tech[branch]=2;
    const units=groups[team],rows=Math.ceil(army.length/6);
    for(let r=0;r<rows;r++){
      const line=army.slice(Math.round(r*army.length/rows),Math.round((r+1)*army.length/rows));
      line.forEach((k,j)=>units.push(s._spawn(team,k,{x:cx+dir*(6+1.78*r),y:cy+(j-(line.length-1)/2)*pitch},true)));
    }
    assert.equal(p.pop,24);
    const ids=units.map(u=>u.id),promoted=[];
    const issue=(type,props)=>assert.equal(s.command(team,{type,ids,...props}),'');
    for(const role of heroes){
      const u=units.filter(t=>t.type===role).sort((a,b)=>Math.abs(a.y-cy)-Math.abs(b.y-cy))[0];
      while(u.level<4)s._xp(u,u.nextXp);
      issue('promote',{ids:[u.id]});promoted.push(u.id);
    }
    if(options[team]>=1)issue('autocast',{what:'qOn'});
    if(options[team]===2)issue('autocast',{what:'eOn'});
    if(options[team]>=3)issue('autocast',{what:'eOn',ids:[promoted[options[team]-3]]});
    issue('attackMove',{x:cx-dir*6,y:cy});
  }
  if(prepare)prepare(s);
  const effect=s._effect;
  s._effect=function(key,u,t,time,radius,detail){
    if(key==='advanced')tally[u.team].e++;
    if(key==='skill'&&!detail?.shattered)tally[u.team].q++;
    return effect.apply(this,arguments);
  };
  while(s.tick<900&&s.players.every(p=>p.pop>0))s.step();
  const results=groups.map((units,i)=>{
    assert.ok(options[i]>=1||!tally[i].q);assert.ok(options[i]>=2||!tally[i].e);
    const defs=DATA.races[s.players[i].race].defs;
    return {...tally[i],left:units.reduce((sum,u)=>sum+Math.max(u.hp,0)/u.maxHp*defs[u.type].pop,0)};
  });
  return {options,seconds:s.time,results};
}
module.exports={plans,play};
if(require.main===module){
const trials=[];
for(let a=0;a<8;a++)for(let b=a+1;b<8;b++)if(plans[a].race!==plans[b].race)
  for(const pair of [[a,b],[b,a]])for(const pitch of [1.25,2.05])
    trials.push({pair,pitch,runs:[[2,2],[1,2],[0,2],[2,1],[2,0],[3,2],[4,2],[2,3],[2,4]].map(options=>play(pair,pitch,options))});
assert.equal(trials.length,96);
fs.writeFileSync(process.argv[2]||'skill-duels.json',JSON.stringify({plans,trials}));
console.log('Completed '+trials.length+' deployments, '+trials.length*9+' battles.');
}
