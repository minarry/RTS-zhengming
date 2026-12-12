// Compare two complete stage-probe --cross --wide runs (with promotion).
// node tools/stage-report.js before.json after.json [report.md] [details.csv]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('../src/data');
const [before,after,markdown,csv]=process.argv.slice(2);
if(!before||!after)throw Error('用法 node tools/stage-report.js 旧阵列.json 新阵列.json [对照.md] [对照.csv]');
const files=new Set([before,after].map(f=>path.resolve(f)));
for(const f of [markdown,csv].filter(Boolean)){
  const out=path.resolve(f);
  assert.ok(!files.has(out),'输出不可覆盖输入或另一份报告');
  files.add(out);
}
const races=DATA.races,stages=['','一阶 · 开局','二阶 · 研习','三阶 · 专精'];
const tests=[[1,12],[1,24],[2,24],[2,48],[3,24],[3,48],[3,84]];
const routes=['forge','shrine'];
const name=side=>races[side.race].name;
const unit=(side,type)=>races[side.race].defs[type].name;
const line=side=>({line:'均衡',bows:'偏远程'})[side.line]||races[side.race].paths[side.line].name;
const routeNames=key=>races.map(r=>r.paths[key].name).join('、');
const key=(tier,pop,gap,pitch,a,x,b,y)=>[tier,pop,gap,pitch,a,x,b,y].join('/');

// A complete grid catches missing seat reversals even if absent in both runs.
const expected=[];
for(const [tier,pop] of tests){
  const paths=tier===1?['line','bows']:routes;
  for(const [gap,pitch] of [[10,1.25],[14,2.05]])
    for(const x of paths)for(const y of paths)
      for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){
        expected.push(key(tier,pop,gap,pitch,a,x,b,y),key(tier,pop,gap,pitch,b,y,a,x));
      }
}
function read(file){
  const games=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  assert.ok(Array.isArray(games)&&games.length===expected.length,file+' 应为含 '+expected.length+' 场的完整阵列');
  const index=new Map(),formations=new Map();
  for(const g of games){
    const {tier,pop,gap,pitch,sides,winner,seconds}=g;
    assert.equal(sides.length,2);
    const [a,b]=sides,id=key(tier,pop,gap,pitch,a.race,a.line,b.race,b.line);
    assert.ok(!index.has(id),file+' 重复场次 '+id);
    assert.ok(Number.isFinite(seconds)&&seconds>0&&seconds<=45,id+' 时长异常');
    for(const s of sides){
      const heroes=tier===1?[]:tier===2?['ranged']:['ranged',s.line==='forge'?'warden':'seeker'];
      assert.deepEqual(s.heroes,heroes,id+' 英雄配置不符');
      assert.ok(heroes.every(t=>s.counts[t]>0),id+' 缺少晋升兵种');
      assert.ok(Number.isInteger(s.race)&&Number.isInteger(s.alive)&&s.alive>=0&&s.alive<=pop);
      assert.ok(Number.isFinite(s.strength)&&s.strength>=0&&s.strength<=s.alive,id+' 余力异常');
      assert.ok(s.cost.length===3&&[...s.cost,s.skill,s.advanced].every(n=>Number.isInteger(n)&&n>=0));
      const f=[tier,pop,s.race,s.line].join('/'),spec=[s.counts,s.cost];
      if(formations.has(f))assert.deepEqual(formations.get(f),spec,file+' 同配置兵种或费用不一致 '+f);
      else formations.set(f,spec);
    }
    assert.equal(winner,!!a.alive===!!b.alive?null:(a.alive?a:b).race,id+' 胜方与存活人口不符');
    index.set(id,g);
  }
  return expected.map(id=>{
    assert.ok(index.has(id),file+' 缺少场次 '+id);
    return index.get(id);
  });
}
const runs=[read(before),read(after)];
const difference=(g,i)=>100*(g.sides[i].strength-g.sides[1-i].strength)/g.pop;
function summarize(tier,pop,route){
  const values=runs.map(games=>races.map((_,race)=>{
    const margins=[];
    for(const g of games){
      if(g.tier!==tier||pop&&g.pop!==pop)continue;
      const i=g.sides.findIndex(s=>s.race===race&&(!route||s.line===route));
      if(i!==-1)margins.push(difference(g,i));
    }
    assert.equal(margins.length,route?72:48);
    return margins.reduce((a,b)=>a+b,0)/margins.length;
  }));
  const fmt=n=>(Math.abs(n)<.05?'0.0':(n>0?'+':'')+n.toFixed(1))+'%';
  const cells=races.map((_,i)=>fmt(values[0][i])+' → '+fmt(values[1][i]));
  return '| '+[stages[tier],pop||'24、48、84',route?routeNames(route):tier===1?'两阵合计':'两路合计',...cells].join(' | ')+' |';
}
const report=[
  '# 四族分阶段交战对照',
  '',
  '调整前后各 '+expected.length+' 场。每个阶段与人口组合覆盖六组异族对手、四种配兵组合、两套间距和双方换位。两军前排相距 10 或 14 格，横向间距分别为 1.25 或 2.05 格。在平地上向对方攻击移动，开启自动战技和英雄技，一方全灭或经过 45 秒后停止。双方均有幸存者或同时全灭记平局。',
  '',
  '每队以 12 点战斗人口为一组。开局比较近战与远程各半、近战四名配八名远程两种编队。二阶完成单路初阶研习，携带一名四级远程英雄。三阶完成同路专精，额外晋升一名四级分支英雄。按人、妖、灵、鬼排列，第一路依次为'+routeNames('forge')+'，第二路依次为'+routeNames('shrine')+'。',
  '',
  '战斗人口只计算参战部队，不含工人。各族单位造价、训练时间和同人口下的单位数量可能不同。这里不模拟资源采集、补兵、地形、据点争夺和玩家操作，无法直接推算整局胜率。',
  '',
  '## 平均余力差（调整前 → 调整后）',
  '',
  '每名幸存者的余力等于其人口占用乘以剩余生命比例。双方余力之差除以单方初始战斗人口，再对各场取平均。正值表示本族在交战结束时保留了更多战力。每个阶段与人口组合每族出战 48 场，最后两行按本方三阶路线汇总三个规模，每族每路各 72 场，已计入上方结果。',
  '',
  '| 主城阶段 | 战斗人口 | 本方路线 | '+races.map(r=>r.name).join(' | ')+' |',
  '|---|---:|---|---:|---:|---:|---:|',
  ...tests.map(([tier,pop])=>summarize(tier,pop)),
  ...routes.map(k=>summarize(3,null,k)),
  ''
].join('\n');

function details(){
  const team=['青方','红方'];
  const columns=['序号','主城阶段','单方战斗人口','前排间距','横向间距',...team.flatMap(t=>[t+'种族',t+'路线',t+'英雄'])];
  for(const label of ['调整前','调整后']){
    columns.push(label+'胜方',label+'时长（秒）');
    for(const t of team)for(const f of ['编队','金矿','灵木','种族资源','战技次数','英雄技次数','存活人口','余力','余力差（%）'])
      columns.push(label+t+f);
  }
  const rows=[columns];
  for(const [i,g] of runs[0].entries()){
    const fields=[i+1,stages[g.tier],g.pop,g.gap,g.pitch];
    for(const s of g.sides)fields.push(name(s),line(s),s.heroes.map(t=>races[s.race].defs[t].heroTitle+'（'+unit(s,t)+'）').join('、')||'无');
    for(const games of runs){
      const m=games[i];
      fields.push(m.winner===null?'平局':races[m.winner].name,m.seconds);
      for(const [seat,s] of m.sides.entries()){
        const army=Object.entries(s.counts).map(([type,n])=>unit(s,type)+'×'+n).join('、');
        fields.push(army,...s.cost,s.skill,s.advanced,s.alive,s.strength,difference(m,seat).toFixed(4));
      }
    }
    assert.equal(fields.length,columns.length);
    rows.push(fields);
  }
  const cell=v=>/[,"\n\r]/.test(v)?'"'+String(v).replaceAll('"','""')+'"':v;
  return '\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
}
if(csv)fs.writeFileSync(csv,details());
if(markdown)fs.writeFileSync(markdown,report);
else process.stdout.write(report);

