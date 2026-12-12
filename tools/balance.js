// Deterministic full games. See docs/开发指南.md for the full-game benchmark.
'use strict';
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const os=require('node:os'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const arg=(name,fallback)=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3)??fallback;
const styles=['rush','fort','raid','tech','hero'];
function schedule(sets,modes){
  const jobs=[];
  for(const set of sets){
    const difficulty=({normal:1,hard:2,style:1,advanced:2,master:3,cross:2,routes:2,pivot:2})[set];
    if(!Number.isInteger(difficulty))throw Error('Unknown set '+set);
    for(let map=0;map<8;map++)for(const mode of modes){
      if(!['classic','conquest'].includes(mode))throw Error(mode);
      for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){
        const i=(map+a+b)%styles.length;
        const both=['style','advanced'].includes(set)?styles[i]:'auto';
        const branches=[['forge','forge'],['forge','shrine'],['shrine','forge'],['shrine','shrine']];
        const pairs=set==='routes'?branches:
          set==='pivot'?branches.flatMap(([x,y])=>[[x+'+',y],[x,y+'+']]):
          set==='cross'?[[styles[i],styles[(i+1)%5]],[styles[(i+1)%5],styles[i]]]:[[both,both]];
        for(const minds of pairs)for(const seat of [0,1]){
          jobs.push({id:jobs.length,set,mode,map,difficulty,races:seat?[b,a]:[a,b],minds:seat?[minds[1],minds[0]]:minds});
        }
      }
    }
  }
  const fields=arg('maps','0,1,2,3,4,5,6,7').split(',').map(Number);
  const race=Number(arg('race',-1));
  const matchId=Number(arg('id',-1));
  const selected=jobs.filter(g=>(matchId===-1||g.id===matchId)&&fields.includes(g.map)&&(race===-1||g.races.includes(race)));
  if(!selected.length)throw Error('No matching games for these maps and races');
  return selected;
}
function play(job,maps){
  const {map,mode,races,minds,difficulty}=job;
  const sim=new Sim({map:maps[map],races,conquest:mode==='conquest',fog:true,popLimit:Number(arg('popLimit',NaN))});
  const paths=job.set==='routes'||job.set==='pivot';
  const bots=minds.map((style,i)=>{
    const b=new Bot(sim,i,difficulty,paths?'auto':style);
    if(paths){
      b.doctrine=style.replace('+','');
      // Copy the shared personality: do not change the other seat or later games.
      b.bias={...b.bias,path:b.doctrine};
    }
    return b;
  });
  const sides=races.map(()=>({damage:0,build:0,peak:0,fieldPeak:0,marks:{},combos:{},ages:[],promotions:[],heroDeaths:[],ultimates:0,units:{},stages:[],studies:[]}));
  const spawn=sim._spawn,damage=sim._damage,effect=sim._effect;
  function unit(side,type){return side.units[type]??={n:0,damage:0,build:0}}
  function count(e){if(e.team>=0&&!e.building)unit(sides[e.team],e.type).n++}
  sim.entities.forEach(count);
  sim._spawn=function(...args){const e=spawn.apply(this,args);count(e);return e};
  sim._effect=function(type,e,to,duration,radius,detail){
    if(type==='build'&&e.type==='base')sides[e.team].ages.push(this.time);
    if(type==='hero'&&!e.talent)sides[e.team].promotions.push([e.type,this.time]);
    if(type==='death'&&e.hero)sides[e.team].heroDeaths.push([e.type,this.time]);
    if(type==='advanced')sides[e.team].ultimates++;
    if(type==='combo'){
      const stats=sides[detail.side].combos;
      stats[detail.label]=(stats[detail.label]||0)+1;
    }
    if(type==='build'&&['forge','shrine'].includes(e.type)){
      const level=this.players[e.team].tech[e.type],side=sides[e.team];
      if(level&&!side.studies.some(x=>x.path===e.type&&x.level===level))
        side.studies.push({path:e.type,level,time:this.time});
    }
    if(type==='reaction'&&e.team>=0){
      const marks=sides[e.team].marks;
      marks[detail.reaction]=(marks[detail.reaction]||0)+1;
    }
    return effect.apply(this,arguments);
  };
  let first=null;
  sim._damage=function(e,t,...args){
    const n=damage.call(this,e,t,...args);
    if(n>0&&e.team>=0&&t.team===1-e.team){
      first??=this.time;
      const side=sides[e.team],d=unit(side,e.type||'dot');
      side.damage+=n;d.damage+=n;
      if(t.building){side.build+=n;d.build+=n}
      if(t.type==='base')sides[t.team].underAttack??=this.time;
    }
    return n;
  };
  function record(i){
    const p=sim.players[i],w=sim.war;
    const army=sim.entities.filter(e=>e.hp>0&&e.team===i&&!e.building&&e.type!=='worker');
    const military=army.reduce((n,e)=>n+DATA.races[p.race].defs[e.type].pop,0);
    return {sec:Math.round(sim.time),pop:p.pop,cap:p.cap,military,tier:p.tier,army:army.length,ground:army.filter(e=>!e.air).length,
      workers:sim.entities.filter(e=>e.team===i&&e.type==='worker'&&e.hp>0).length,
      gold:p.gathered[0],wood:p.gathered[1],damage:Math.round(sides[i].damage),build:Math.round(sides[i].build),
      heroes:p.promoted.length,activeHeroes:p.heroes,cooling:p.heroCooldowns.length,kills:p.kills,lost:p.lost,points:w?.score[i]||0,camps:w?.stats[i].camps||0,
      captures:w?.stats[i].captures||0,tech:p.tech.forge+p.tech.shrine};
  }
  const limit=Number(arg('limit',mode==='classic'&&map<3?1200:1500));
  while(sim.winner===null&&sim.time<limit){
    if(job.set==='pivot')for(const [i,b] of bots.entries()){
      if(minds[i].endsWith('+')&&!sides[i].pivot&&sim.players[i].tech[b.doctrine]){
        sides[i].pivot=sim.time;
        b.bias.path=b.doctrine=b.doctrine==='forge'?'shrine':'forge';
      }
    }
    bots[0].step();bots[1].step();sim.step();
    for(let i=0;i<2;i++){
      sides[i].peak=Math.max(sides[i].peak,sim.players[i].pop);
      if(sim.tick%20===0){
        let n=0;
        for(const e of sim.entities)if(e.team===i&&!e.building&&e.type!=='worker'&&e.hp>0)n+=DATA.races[races[i]].defs[e.type].pop;
        sides[i].fieldPeak=Math.max(sides[i].fieldPeak,n);
      }
    }
    if(sim.tick===1800||sim.tick===3600||sim.tick===6000)for(let i=0;i<2;i++)sides[i].stages.push(record(i));
  }
  const seat=sim.winner,reason=seat===null?'timeout':sim.war?.reason==='score'?'score':sim.get(sim.players[1-seat].base)?.hp>0?'surrender':'base';
  for(let i=0;i<2;i++)Object.assign(sides[i],record(i));
  return {...job,popLimit:sim.popLimit,name:sim.map.name,winner:seat===null?null:races[seat],seat,reason,first,seconds:sim.time,sides};
}
function summary(games){
  const stats=[];
  for(const set of new Set(games.map(g=>g.set)))for(const mode of new Set(games.map(g=>g.mode))){
    const group=games.filter(g=>g.set===set&&g.mode===mode);
    const wins=[0,1,2,3].map(i=>group.filter(g=>g.winner===i).length);
    const times=group.map(g=>g.seconds).sort((a,b)=>a-b);
    const rate=reason=>group.filter(g=>g.reason===reason).length;
    stats.push({set,mode,n:group.length,人:wins[0],妖:wins[1],灵:wins[2],鬼:wins[3],青:group.filter(g=>g.seat===0).length,威望:rate('score'),认输:rate('surrender'),超时:rate('timeout'),中位秒:Math.round((times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2)});
  }
  console.table(stats);
}
async function run(){
  const games=[],jobs=schedule(arg('sets','normal,hard,style,advanced').split(','),arg('modes','classic,conquest').split(','));
  const n=Math.max(1,Math.min(jobs.length,Number(arg('workers',10)),os.availableParallelism?.()||os.cpus().length));
  let next=0;
  await Promise.all(Array.from({length:n},()=>new Promise((resolve,reject)=>{
    const w=new Worker(__filename,{argv:process.argv.slice(2),workerData:{source:path.resolve(arg('source',path.join(root,'src')))}});
    function more(){if(next<jobs.length)w.postMessage(jobs[next++]);else w.postMessage(null)}
    w.on('message',g=>{
      games.push(g);if(games.length%72===0)console.log(games.length+'/'+jobs.length);
      more();
    });
    w.on('error',reject);w.on('exit',code=>code?reject(Error('Worker '+code)):resolve());more();
  })));
  if(games.length!==jobs.length)throw Error('Incomplete league');
  games.sort((a,b)=>a.id-b.id);
  summary(games);
  const out=arg('out','');
  if(out)fs.writeFileSync(out,JSON.stringify(games));
}
if(isMainThread)run().catch(e=>{console.error(e);process.exitCode=1});
else{
  for(const f of ['data','terrain','sim','ai'])require(path.join(workerData.source,f));
  const maps=Terrain.maps();
  parentPort.on('message',job=>job?parentPort.postMessage(play(job,maps)):parentPort.close());
}
