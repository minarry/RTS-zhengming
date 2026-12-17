// node tools/skill-probe.js [output.json] [worker count]
// Observe a normal match without changing its order stream, targets or stats.
'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai'])require('../src/'+f);
const maps=Terrain.maps();
const keys=['hp','attackCd','cd','guard','guardTime','slowTime','rootTime','silenceTime','surgeTime','fury','furyTime',
  'hexTime','weakTime','breakTime','beaconTime','burnTime','burnPower','returnTime','returnBonus'];
function play({map,mode,races}){
  const sim=new Sim({map:maps[map],races,fog:true,conquest:mode==='逐鹿',popLimit:100});
  const bots=races.map((_,i)=>new Bot(sim,i,2,'auto'));
  const sides=races.map(race=>({race,units:{},combos:{},tactics:[]}));
  const fields=new WeakMap(),start=sim._startTactic,proc=sim._tacticProc;
  sim._startTactic=function(e,tactic,center){
    start.apply(this,arguments);
    const record={time:this.time,type:e.type,kind:tactic.kind,hits:0,amount:0};
    sides[e.team].tactics.push(record);
    fields.set(this.tactics.at(-1),record);
  };
  sim._tacticProc=function(f,target,label,amount=0){
    const record=fields.get(f);
    record.hits++;record.amount+=amount;
    proc.apply(this,arguments);
  };
  function row(e){
    return sides[e.team].units[e.type]??={trained:0,q:0,promoted:0,e:0,calls:0,empty:0,changed:0,others:0,
      noOther:0,sig:0,noTarget:0,atImpact:0,rank:[0,0,0]};
  }
  function count(e){if(e.team>=0&&!e.building)row(e).trained++}
  sim.entities.forEach(count);
  let impact;
  const spawn=sim._spawn,effect=sim._effect;
  sim._spawn=function(...args){const e=spawn.apply(this,args);count(e);return e};
  sim._effect=function(key,e,t,duration,radius,detail){
    if(e.team>=0&&!e.building){
      if(key==='skill'&&!detail?.shattered)row(e).q++;
      if(key==='advanced'){row(e).e++;impact=t}
      // Promotion and talent picks share the hero effect. Count the promotion history below.
    }
    if(key==='combo'&&!detail.command&&sides[detail.side]){
      const a=sides[detail.side].combos;
      a[detail.label]=(a[detail.label]||0)+1;
    }
    return effect.apply(this,arguments);
  };
  // Only compare numeric state INSIDE the call or signature. A cast may
  // already have healed everyone or applied a stronger buff in its main hit.
  for(const fn of ['_heroCall','_signature']){
    const orig=sim[fn];
    sim[fn]=function(e,branch){
      const alive=sim.entities.filter(t=>t.team>=0&&t.hp>0);
      const before=alive.map(t=>keys.map(k=>t[k]));
      const result=orig.apply(this,arguments);
      const diff=alive.filter((t,i)=>keys.some((k,j)=>t[k]!==before[i][j]));
      const a=row(e);
      if(fn==='_heroCall'){
        a.calls++;a.rank[sim.players[e.team].tech[branch]]++;
        // Use actual command geometry, including smaller impact-centered calls.
        if(e.race===1&&branch==='shrine'){
          const {origin,radius}=sim.orderTargets(e,branch,impact);
          const inReach=c=>alive.some(t=>t.team!==e.team&&!t.building&&t.type!=='worker'&&
            sim.visible(e.team,t.x,t.y)&&(c.x-t.x)**2+(c.y-t.y)**2<=radius**2);
          if(!inReach(origin)){
            a.noTarget++;
            assert.equal(diff.length,0);
            if(inReach(impact))a.atImpact++;
          }
        }
        const others=diff.filter(t=>t!==e).length;
        a.changed+=diff.length;a.others+=others;
        if(!diff.length)a.empty++;
        if(!others)a.noOther++;
      }else if(diff.length)a.sig++;
      return result;
    };
  }
  while(sim.winner===null&&sim.time<2400){bots[0].step();bots[1].step();sim.step()}
  for(const [team,s] of sides.entries()){
    for(const type of sim.players[team].promoted)s.units[type].promoted++;
    assert.equal(Object.values(s.units).reduce((n,u)=>n+u.promoted,0),sim.players[team].promoted.length);
    for(const u of Object.values(s.units)){assert.ok(u.promoted<=1&&u.calls<=u.e&&u.sig<=u.calls)}
    s.tech=sim.players[team].tech;
  }
  return {map:maps[map].name,mode,seconds:sim.time,winner:sim.winner===null?null:races[sim.winner],sides};
}
if(isMainThread){
  const jobs=[],results=[];
  for(let map=0;map<maps.length;map++)for(const mode of ['经典','逐鹿'])
    for(let a=0;a<4;a++)for(let b=a+1;b<4;b++)for(const races of [[a,b],[b,a]])jobs.push({map,mode,races});
  let index=0,finished=0;
  const threads=Math.min(Math.max(1,+process.argv[3]||6),os.availableParallelism?.()||os.cpus().length);
  for(let i=0;i<threads;i++){
    const w=new Worker(__filename);
    const next=()=>w.postMessage(index<jobs.length?{job:jobs[index],id:index++}:null);
    w.on('message',({id,result})=>{
      results[id]=result;finished++;
      if(finished%24===0)console.log(finished+'/'+jobs.length);
      if(finished===jobs.length)fs.writeFileSync(path.resolve(process.argv[2]||'skill-matches.json'),JSON.stringify(results));
      next();
    });
    next();
  }
}else parentPort.on('message',m=>m?parentPort.postMessage({id:m.id,result:play(m.job)}):parentPort.close());
