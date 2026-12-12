// node tools/playstyles.js [source directory] [output.json]
// Append --no-counter to replay the 384 defense scenarios with just the Hold bonus disabled.
// Equal population, not equal resource expenditure.
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const src=path.resolve(process.argv[2]||path.join(__dirname,'../src'));
for(const file of ['data','terrain','sim'])require(path.join(src,file));
const roles={m:'melee',r:'ranged',v:'vanguard',c:'mage',f:'flyer',h:'heavy',s:'sage',w:'warden',t:'titan',k:'seeker',a:'avatar'};
// Two openers per race. Core (6), second line (4), capstone (4).
// A pivot keeps the first six bodies and recruits the other line (4+4).
const plans=[
 ['铁壁','mmmrr','mmrrc','ww','t'],['天巡','mmrrr','frrm','kvm','a'],
 ['血猎','mmmrr','mmrrvm','wh','t'],['蛮荒','mmrrr','vhrrm','kc','a'],
 ['剑宗','mmmrr','hmvrm','ww','t'],['星宗','mmrrr','vcrrm','kc','a'],
 ['冥契','mmmrr','mmvvrr','wh','t'],['灯渡','mmrrr','mrrcv','kf','a']
];
const control=process.argv.includes('--no-counter');
const stages=['开局','初阶','专精','转型','反推'];
// Keep an intermediate support unit instead of training a second specialist.
const bridges=['kmm','wc','kh','wvr','krv','wh','kc','wvv'];
stages.push('混编转型');
function lineup(i,stage,pivot=false){
  const [,opening,core]=plans[i],tail=plans[i^(pivot?1:0)];
  const group=stage===0?opening:core+(stage===5&&pivot?bridges[i]:tail[3])+(stage>=2?tail[4]:'');
  const tech={forge:0,shrine:0},branch=j=>j%2?'shrine':'forge';
  if(stage)tech[branch(i)]=stage===1||pivot?1:2;
  if(pivot)tech[branch(i^1)]=1;
  const race=i>>1,defs=DATA.races[race].defs,units=[...group].map(k=>roles[k]);
  assert.equal(units.reduce((sum,k)=>sum+defs[k].pop,0),[5,10,14,14,14,14][stage],plans[i][0]);
  const cost=[0,0,0];
  for(const type of units){
    const d=defs[type];if(d.tech)assert(tech[d.tech[0]]>=d.tech[1]);
    d.cost.forEach((n,j)=>cost[j]+=n);
  }
  return {race,tech,units,cost};
}
const field=Terrain.scenarios()[0];field.tiles.fill(0);field.nodes=[];
const cx=Math.floor(field.w/2),cy=Math.floor(field.h/2);
const manifest=plans.map((p,i)=>({name:p[0],squads:[0,1,2,3,5].map(k=>lineup(i,k,k>=3))}));
function fight(pair,stage,reverse,spacing,gap){
  const counter=stage===4;
  const squads=pair.map((i,t)=>lineup(i,stage,(stage===3||stage===5)&&t===0));
  if(reverse)squads.reverse();
  const races=squads.map(s=>s.race),sim=new Sim({map:field,races,fog:false});
  if(control)sim.canCounter=()=>false;
  for(const e of sim.entities)if(e.type!=='base')sim._remove(e);
  sim._cleanup();
  const groups=[[],[]],reserve=[[],[]],defender=reverse?1:0;
  const dir=t=>t?1:-1;
  function enter(t,types,x,veteran){
    const defs=DATA.races[races[t]].defs;
    const sorted=types.slice().sort((a,b)=>defs[a].range-defs[b].range);
    const n=Math.ceil(sorted.length/2);
    for(const [row,part] of [sorted.slice(0,n),sorted.slice(n)].entries()){
      for(const [j,type] of part.entries()){
        const u=sim._spawn(t,type,{x:x+dir(t)*row*1.6,y:cy+(j-(part.length-1)/2)*spacing},true);
        u.autoQ=u.autoE=true;groups[t].push(u);
      }
    }
    if(veteran){
      const u=groups[t].find(e=>e.type==='ranged');
      sim._xp(u,280);
      assert.equal(sim.command(t,{type:'promote',ids:[u.id]}),'');
    }
  }
  const march=t=>assert.equal(sim.command(t,{type:'attackMove',ids:groups[t].filter(e=>e.hp>0).map(e=>e.id),x:cx-dir(t)*gap/2,y:cy}),'');
  for(const t of [0,1]){
    const {tech,units}=squads[t];
    sim.players[t].tier=Math.min(3,stage+1);
    Object.assign(sim.players[t].tech,tech);
    const size=counter?plans[pair[t===defender?0:1]][2].length+(t===defender?0:plans[pair[1]][3].length):units.length;
    reserve[t]=units.slice(size);
    enter(t,units.slice(0,size),cx+dir(t)*gap/2,stage>=2);
    if(counter&&t===defender)assert.equal(sim.command(t,{type:'hold',ids:groups[t].map(e=>e.id)}),'');
    else march(t);
  }
  const alive=t=>groups[t].some(u=>u.hp>0);
  let held=null;
  while(sim.tick<900){
    if(counter&&sim.tick===120){
      held=alive(defender);
      for(const t of [0,1]){
        enter(t,reserve[t],cx+dir(t)*(gap/2+2),false);
        march(t);
      }
    }
    if((!counter||sim.tick>=120)&&(!alive(0)||!alive(1)))break;
    sim.step();
  }
  const won=alive(0)===alive(1)?null:alive(defender)?0:1;
  return {stage,pair,reverse,spacing,gap,won,held,seconds:sim.time,
    counterUnits:groups[defender].filter(e=>e.counterAt>0).length};
}
const games=[];
for(const [stage,label] of stages.entries()){
  if(control&&stage!==4)continue;
  const stats=plans.map(()=>({n:0,w:0,tie:0,held:0}));
  for(let a=0;a<8;a++)for(let b=0;b<8;b++){
    if((a>>1)===(b>>1)||stage<3&&a>b)continue;
    for(const gap of [6,11])for(const spacing of [1.1,2.4])for(const rev of [false,true]){
      const g=fight([a,b],stage,rev,spacing,gap);games.push(g);
      for(const k of stage<3?[0,1]:[0]){
        const r=stats[g.pair[k]];r.n++;r.w+=Number(g.won===k);r.tie+=Number(g.won===null);r.held+=Number(g.held);
      }
    }
  }
  console.log(label,stats[0].n,stats.map(r=>r.w).join('/'),'ties',stats.reduce((v,s)=>v+s.tie,0));
}
if(process.argv[3]&&!process.argv[3].startsWith('--'))fs.writeFileSync(process.argv[3],JSON.stringify({control,stages,manifest,games}));
