// node tools/population-report.js before after [destination]
// The inputs are directories of non-overlapping JSON batches from tools/balance.js.
'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const [before,after,output='.']=process.argv.slice(2);
require('../src/data');
const names=DATA.races.map(r=>r.name),caps=[24,60,100],modes=['classic','conquest'];
const difficulty={normal:'普通',hard:'困难'},modeName={classic:'经典',conquest:'逐鹿'};
const outcomes={surrender:'认输',score:'威望',base:'破城',timeout:'未决'};
const levels=pop=>pop===60?['normal','hard']:['hard'];
const key=g=>[g.popLimit,g.set,g.mode,g.map,...g.races].join('/');
function league(dir){
  const games=new Map();
  for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.json'))){
    for(const g of JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'))){
      assert.ok(!games.has(key(g)),'duplicate '+key(g));
      assert.deepEqual(g.minds,['auto','auto']);
      assert.equal(g.difficulty,g.set==='normal'?1:2);
      assert.equal(g.winner,g.seat===null?null:g.races[g.seat]);
      for(const s of g.sides){
        assert.ok(s.peak<=g.popLimit && s.fieldPeak<=s.peak && s.fieldPeak>0);
        assert.deepEqual(s.stages.map(x=>x.sec),[90,180,300].filter(n=>n<=g.seconds));
      }
      games.set(key(g),g);
    }
  }
  return games;
}
const versions=[league(before),league(after)],pairs=[];
for(const popLimit of caps)for(const set of levels(popLimit))for(let map=0;map<8;map++)for(const mode of modes){
  for(let a=0;a<4;a++)for(let b=0;b<4;b++)if(a!==b){
    const k=key({popLimit,set,mode,map,races:[a,b]}),pair=versions.map(v=>v.get(k));
    assert.ok(pair.every(Boolean),'missing '+k);
    assert.equal(pair[0].name,pair[1].name);
    pairs.push(pair);
  }
}
for(const v of versions)assert.equal(v.size,pairs.length);
const count=(rows,pred)=>rows.filter(pred).length;
const mean=vals=>vals.length?(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(1):'—';
const change=values=>values.join(' → ');
const both=(pairs,metric)=>change([0,1].map(i=>metric(pairs.map(p=>p[i]))));
const summary=(label,pairs)=>'| '+[label,pairs.length/2,...names.map((_,i)=>both(pairs,gs=>
  (100*count(gs,g=>g.winner===i)/count(gs,g=>g.races.includes(i))).toFixed(1)+'%')),both(pairs,gs=>count(gs,g=>g.winner===null))].join(' | ')+' |';
const rows=[
  '# 九州·争鸣 · 四族平衡对照',
  '',
  '两版各跑 '+pairs.length+' 场模拟对局。数字按「调整前 → 调整后」排列。人口上限是每方可用的最大供给，战斗人口只数已在场的战兵，按每个兵种的人口加权。工人、建筑和训练队列不计入战斗人口。',
  '',
  '## 人口、难度与规则',
  '',
  '八张大地图各跑六组跨族对抗，每组互换出生点。双方同难度，自动战术，开启战争迷雾。每局最多模拟 40 分钟。未决场计入出战分母，不给任何一方记胜。普通电脑在大图以 45 人口为目标，比较不同人口上限时应只看困难组。',
  '',
  '| 上限及规则 | 每族出战 | '+names.join(' | ')+' | 未决局 |',
  '|---|---:|---:|---:|---:|---:|---:|'
];
const subset=predicate=>pairs.filter(([g])=>predicate(g));
for(const cap of caps){
  if(cap===60)rows.push(summary('60 · 两档合计',subset(g=>g.popLimit===cap)));
  for(const lvl of levels(cap)){
    const group=subset(g=>g.popLimit===cap&&g.set===lvl);
    rows.push(summary(cap+' · '+difficulty[lvl],group));
    for(const mode of modes)rows.push(summary(cap+' · '+difficulty[lvl]+modeName[mode],group.filter(([g])=>g.mode===mode)));
  }
}
rows.push(summary('100 · 困难 · 两张 128 格图',subset(g=>g.popLimit===100&&g.map>=6)),
  '','## 对手差异','',
  '下表给出左侧种族对右侧种族的胜场。同一组对手、同一档难度共 32 局。','',
  '| 组合 | 24 · 困难 | 60 · 普通 | 60 · 困难 | 100 · 困难 |','|---|---:|---:|---:|---:|');
for(let a=0;a<4;a++)for(let b=a+1;b<4;b++)
  rows.push('| '+[names[a]+' 对 '+names[b],...caps.flatMap(cap=>levels(cap).map(set=>both(
    subset(g=>g.popLimit===cap&&g.set===set&&g.races.includes(a)&&g.races.includes(b)),
    gs=>count(gs,g=>g.winner===a))))].join(' | ')+' |');
rows.push('','## 发展与兵力','',
  '全部为困难组的场均数值。升级用时只统计完成升级的场次，时点兵力只统计当时仍在进行的对局。在场峰值每秒取样，含排队的已用人口峰值则每帧统计。两者不能混用。','',
  '| 上限 | 种族 | 二级主城（秒） | 三级主城（秒） | 90 秒战兵 | 180 秒战兵 | 300 秒战兵 | 战兵峰值 | 已用人口峰值 | 对建筑伤害 |',
  '|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for(const cap of caps)for(const [i,name]of names.entries()){
  const games=subset(g=>g.popLimit===cap&&g.set==='hard'&&g.races.includes(i));
  const avg=get=>both(games,gs=>mean(gs.map(g=>get(g.sides[g.races.indexOf(i)])).filter(Number.isFinite)));
  rows.push('| '+[cap,name,...[0,1].map(t=>avg(s=>s.ages[t])),...[0,1,2].map(t=>avg(s=>s.stages[t]?.military)),
    ...['fieldPeak','peak','build'].map(k=>avg(s=>s[k]))].join(' | ')+' |');
}
rows.push('','## 地图差异','',
  '困难组每图合并三档人口和两种规则，单张地图样本较小。','',
  '| 地图 | 每族出战 | '+names.join(' | ')+' | 未决局 |','|---|---:|---:|---:|---:|---:|---:|');
for(let map=0;map<8;map++){
  const selected=subset(g=>g.map===map&&g.set==='hard');
  rows.push(summary(selected[0][0].name,selected));
}
rows.push('','固定策略和固定地形下的换边测试可以发现极端对局，无法估计真人胜率。部分地图用于筛选改动，重复运行同一场景不会增加独立样本量。阶段交战另见《分阶段交战对照》，逐场数据见《四族平衡明细》。','');
const header=['对照号','每方上限','地图','难度','规则','青方','红方'];
for(const label of ['调整前','调整后']){
  header.push(label+'胜族',label+'结束方式',label+'结束秒');
  for(const side of ['青','红'])for(const k of ['升二级秒','升三级秒','90秒战兵人口','180秒战兵人口','300秒战兵人口','战兵人口峰值','已用人口峰值','采金','采木','击杀','损失','对部队伤害','对建筑伤害','晋升次数','占点次数'])
    header.push(label+side+k);
}
const csv=[header];
for(const [index,pair] of pairs.entries()){
  const [g]=pair,r=[index+1,g.popLimit,g.name,difficulty[g.set],modeName[g.mode],...g.races.map(i=>names[i])];
  for(const v of pair){
    r.push(names[v.winner]||'未决',outcomes[v.reason],v.seconds);
    for(const s of v.sides)r.push(s.ages[0],s.ages[1],...[0,1,2].map(j=>s.stages[j]?.military),
      s.fieldPeak,s.peak,s.gold,s.wood,s.kills,s.lost,s.damage-s.build,s.build,s.heroes,s.captures);
  }
  assert.equal(r.length,header.length);
  csv.push(r);
}
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(path.join(output,'四族平衡明细.csv'),'\ufeff'+csv.map(r=>r.join(',')).join('\r\n')+'\r\n');
fs.writeFileSync(path.join(output,'四族平衡对照.md'),rows.join('\n'));
console.log('Checked',pairs.length,'matched games per version.');

