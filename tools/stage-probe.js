// Equal army population, without bank, gathering or bot decisions.
// node tools/stage-probe.js --out=probe.json [--source=src] [--cross] [--wide] [--fresh]
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const arg=(key,d)=>process.argv.find(a=>a.startsWith('--'+key+'='))?.slice(key.length+3)??d;
const source=path.resolve(arg('source',path.resolve(__dirname,'../src')));
for(const f of ['data','terrain','sim'])require(path.join(source,f));
const cross=process.argv.includes('--cross'),wide=process.argv.includes('--wide'),fresh=process.argv.includes('--fresh');
const map=Terrain.scenarios()[3];
map.tiles.fill(0);map.nodes=[];
const cx=(map.w-1)/2,cy=(map.h-1)/2;
const plans=[
  {tier:1,pops:[12,24],lines:['line','bows']},
  {tier:2,pops:[24,48],lines:['forge','shrine']},
  {tier:3,pops:[24,48,84],lines:['forge','shrine']}
];

// Twelve population per squad. Cross-faction roles with different costs
// spend the spare slot on a basic soldier instead of rounding unit counts.
function roster(defs,tier,line,pop){
  const army=[];
  const front=line==='forge';
  const unit=(role,n=1)=>{for(let j=0;j<n;j++)army.push(role)};
  for(let i=0;i<pop/12;i++){
    if(tier===1){
      unit('melee',line==='line'?6:4);
      unit('ranged',line==='line'?6:8);
    }else{
      unit(front?'warden':'seeker');
      unit('ranged',2);
      if(tier===2){
        const role=front?'heavy':'flyer';
        unit(role);unit('mage');unit('vanguard');
        unit('melee',6-defs[role].pop-defs.vanguard.pop);
      }else{
        unit(front?'titan':'avatar');unit(front?'mage':'sage');unit('melee',front?2:1);
      }
    }
  }
  assert.equal(army.reduce((n,t)=>n+defs[t].pop,0),pop);
  for(const t of army){
    const d=defs[t];
    assert.ok((d.tier||1)<=tier&&(defs[d.from].tier||1)<=tier);
    assert.ok(!d.tech||d.tech[0]===line&&d.tech[1]<=tier-1);
  }
  return army.sort((a,b)=>defs[a].range-defs[b].range);
}

function play(tier,pop,races,lines,gap,pitch){
  const s=new Sim({map,races,fog:false});
  for(const e of s.entities)if(e.type!=='base')s._remove(e);
  s._cleanup();
  const groups=[[],[]],sides=[];
  for(const i of [0,1]){
    const p=s.players[i],defs=DATA.races[races[i]].defs,line=lines[i],dir=i?1:-1;
    p.tier=tier;p.cap=pop;
    if(tier>1)p.tech[line]=tier-1;
    const army=roster(defs,tier,line,pop),n=army.length;
    const rows=Math.ceil(n/Math.ceil(Math.sqrt(n*1.85)));
    const cost=[0,0,0],counts={};
    for(let r=0;r<rows;r++){
      const lineUnits=army.slice(Math.round(r*n/rows),Math.round((r+1)*n/rows));
      lineUnits.forEach((t,j)=>{
        const pos={x:cx+dir*(gap/2+r*1.78),y:cy+(j-(lineUnits.length-1)/2)*pitch};
        groups[i].push(s._spawn(i,t,pos,true));
        counts[t]=(counts[t]||0)+1;
        defs[t].cost.forEach((v,k)=>cost[k]+=v);
      });
    }
    assert.equal(p.pop,pop);
    const issue=(type,cmd)=>assert.equal(s.command(i,{type,...cmd}),'');
    const heroes=fresh||tier===1?[]:tier===2?['ranged']:['ranged',line==='forge'?'warden':'seeker'];
    for(const role of heroes){
      const u=groups[i].filter(e=>e.type===role).sort((a,b)=>Math.abs(a.y-cy)-Math.abs(b.y-cy))[0];
      while(u.level<4)s._xp(u,u.nextXp);
      issue('promote',{ids:[u.id]});
    }
    const ids=groups[i].map(e=>e.id);
    for(const what of ['qOn','eOn'])issue('autocast',{ids,what});
    issue('attackMove',{ids,x:cx-dir*gap/2,y:cy});
    sides.push({race:races[i],line,counts,cost,heroes,skill:0,advanced:0});
  }
  const effect=s._effect;
  s._effect=function(key,e){
    if(key==='skill'||key==='advanced')sides[e.team][key]++;
    return effect.apply(this,arguments);
  };
  // A stalemate (e.g. surviving units with no valid attacks) stays a draw.
  while(s.tick<900&&s.players.every(p=>p.pop>0))s.step();
  for(const i of [0,1]){
    const side=sides[i],defs=DATA.races[side.race].defs;
    side.alive=s.players[i].pop;
    side.strength=+groups[i].reduce((n,e)=>n+Math.max(0,e.hp)/e.maxHp*defs[e.type].pop,0).toFixed(4);
  }
  const winner=sides.every(v=>v.alive>0)||sides.every(v=>!v.alive)?null:sides.find(v=>v.alive).race;
  return {tier,pop,gap,pitch,sides,winner,seconds:s.time};
}

const games=[];
for(const {tier,pops,lines} of plans)for(const pop of pops){
  const batch=[];
  for(const [gap,pitch] of (wide?[[10,1.25],[14,2.05]]:[[10,1.25]]))
    for(const x of lines)for(const y of cross?lines:[x])
      for(let a=0;a<4;a++)for(let b=a+1;b<4;b++)for(const flip of [false,true])
        batch.push(play(tier,pop,flip?[b,a]:[a,b],flip?[y,x]:[x,y],gap,pitch));
  games.push(...batch);
  const results=DATA.races.map((r,i)=>{
    const entries=batch.filter(g=>g.sides.some(s=>s.race===i));
    const margin=entries.reduce((m,g)=>m+g.sides.reduce((d,s)=>d+(s.race===i?1:-1)*s.strength,0),0)/pop/entries.length;
    return r.name+' '+entries.filter(g=>g.winner===i).length+'/'+entries.length+' ('+(100*margin).toFixed(1)+'%)';
  });
  console.log('T'+tier,pop,results.join('  '),'draws',batch.filter(g=>g.winner===null).length);
}
if(arg('out'))fs.writeFileSync(arg('out'),JSON.stringify(games));

