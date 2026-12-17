// node tools/order-impact.js  |  same 96 deployments as skill-duels.
// Each experiment changes one team on a fresh Sim instance. Rules in src stay untouched.
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs');
const {plans,play}=require('./skill-duels');
const baseline=JSON.parse(fs.readFileSync(process.argv[2]||'skill-duels.json','utf8'));
assert.deepEqual(plans,baseline.plans);
const modes={all:'完整',q:'仅Q',main:'仅E主效果和Q',noOrder:'去号令',noSig:'去专属',rank0:'基础号令',rank1:'初阶号令',skipA:'去甲号令',skipB:'去乙号令'};
const rows=[['部署','青方','红方','横向间距','变动方','测试条件','青方Q','青方E','青方余力','红方Q','红方E','红方余力','时长秒','青方余力差百分点']];
const margin=r=>(r.results[0].left-r.results[1].left)*100/24;
const samples=plans.map(()=>[]);
for(const [id,{pair,pitch,runs}] of baseline.trials.entries()){
 const names=pair.map(i=>plans[i].name);
 function run(team,mode){
  const options=[2,2];
  if(mode==='q')options[team]=1;
  const result=play(pair,pitch,options,s=>{
   if(team<0||mode==='q')return;
   const p=plans[pair[team]],order=s._heroCall,sig=s._signature;
   s._heroCall=function(hero,branch,center){
    if(hero.team!==team)return order.call(this,hero,branch,center);
    assert.equal(p.branch,branch);
    if(mode==='main'||mode==='noOrder'||(mode==='skipA'&&hero.type===p.heroes[0])||
        (mode==='skipB'&&hero.type===p.heroes[1]))return;
    if(mode==='rank0'||mode==='rank1'){
      const tech=s.players[team].tech,original=tech[branch];
      // Other passive tech effects keep their actual rank throughout play.
      tech[branch]=mode==='rank0'?0:1;
      try{return order.call(this,hero,branch,center)}finally{tech[branch]=original}
    }
    return order.call(this,hero,branch,center);
   };
   if(mode==='main'||mode==='noSig')s._signature=function(hero,...args){
    if(hero.team!==team)return sig.call(this,hero,...args);
   };
  });
  if(mode==='all'||mode==='q')assert.deepEqual(result,runs.find(x=>x.options.every((v,i)=>v===options[i])));
  rows.push([id+1,...names,pitch,['青','红'][team]||'无',modes[mode],...result.results.flatMap(t=>[t.q,t.e,t.left.toFixed(6)]),result.seconds,margin(result).toFixed(6)]);
  return margin(result);
 }
 const all=run(-1,'all');
 for(const [team,i] of pair.entries()){
   const values={all};
   for(const mode of Object.keys(modes).slice(1))values[mode]=run(team,mode);
   if(team)for(const k of Object.keys(values))values[k]*=-1;
   samples[i].push({id:id+1,foe:names[1-team],pitch,...values});
 }
}
assert.equal(rows.length,1633);
for(const s of samples)assert.equal(s.length,24);
fs.writeFileSync('新版英雄号令交战明细.csv','\ufeff'+rows.map(r=>r.join(',')).join('\r\n')+'\r\n');
fs.mkdirSync('check/orders-v2',{recursive:true});
fs.writeFileSync('check/orders-v2/orders.json',JSON.stringify(samples));
for(const [i,s] of samples.entries()){
 const diff=(a,b)=>+(s.reduce((v,x)=>v+x[a]-x[b],0)/s.length).toFixed(2);
 console.log(plans[i].name,{'完整对仅Q':diff('all','q'),'主效果':diff('main','q'),'号令':diff('all','noOrder'),'专属':diff('all','noSig'),'初阶':diff('rank1','rank0'),'专精':diff('all','rank1'),'甲令':diff('all','skipA'),'乙令':diff('all','skipB'),'改善':s.filter(v=>v.all>v.noOrder+1e-6).length});
}
console.log(rows.length-1,'battles, full and Q-only controls match all stored deployments.');
