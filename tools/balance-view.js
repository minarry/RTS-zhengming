// Generate an offline report from the paired CSV and the verified combat table.
// Usage: node tools/balance-view.js [folder containing all reports]
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const read=file=>fs.readFileSync(path.join(dir,file),'utf8');
const csv=read('四族平衡明细.csv').trim().split(/\r?\n/);
const columns=csv.shift().split(',');
assert.equal(csv.length,768);
const races=['人族','妖族','灵族','鬼族'];
const games=csv.map(line=>{
  const r=line.split(',');
  assert.equal(r.length,columns.length);
  function get(label){assert(columns.includes(label));return r[columns.indexOf(label)]}
  const data=['调整前','调整后'].map(v=>[races.indexOf(get(v+'胜族')),...['青','红'].map(seat=>
    ['升二级秒','升三级秒','90秒战兵人口','180秒战兵人口','300秒战兵人口','战兵人口峰值','已用人口峰值','对建筑伤害'].map(k=>{
      const val=get(v+seat+k);return val===''?null:+val;
    }))]);
  return [+r[1],r[2],r[3],r[4],races.indexOf(r[5]),races.indexOf(r[6]),...data];
});
const stage=read('分阶段交战对照.md').split(/\r?\n/).filter(line=>line.startsWith('| ')&&line.includes('→')).map(line=>line.split('|').slice(1,-1).map(v=>v.trim()));
assert.equal(stage.length,9);
const cover=fs.readFileSync(path.join(__dirname,'../assets/ghost.webp')).toString('base64');
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>九州·争鸣 ｜ 四族平衡复盘</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#08171b;color:#ebede7;font:15px/1.7 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1100px;margin:auto;padding:20px 30px 50px}
header{position:relative;padding:38px 34px 30px;background:linear-gradient(90deg,#112d2e 5%,#102629ef 35%,#0b222536 85%),url(data:image/webp;base64,${cover}) right 44%/cover;border:1px solid #dabe8244}
h1,h2,h3{font-family:"STSong","SimSun",serif;line-height:1.35;margin:.45em 0;color:#fbe6b4}
h1{font-size:clamp(31px,5.2vw,55px);letter-spacing:.11em}h2{font-size:24px}h3{font-size:18px;color:var(--c)}
label,small,p{color:#a7c0bd}small{font-size:13px}header b{letter-spacing:.24em;color:#f3ca8b}header p{color:#e7ece2;max-width:25em;text-shadow:0 1px 5px #000}
p{margin:.5em 0 1em}section{margin-top:30px}
form{display:flex;gap:13px;flex-wrap:wrap;padding:16px 0;align-items:end;border-bottom:1px solid #cca8694d}
label{display:grid;gap:5px;flex:auto;font-size:13px}select,button{font:inherit;font-size:15px;color:#ffedc8;border:1px solid #7da2956b;background:#10262a;padding:7px 10px;border-radius:3px;min-height:42px;cursor:pointer}button:hover,select:hover{border-color:#edc178}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.card{border-top:2px solid var(--c);padding:12px 17px;background:linear-gradient(120deg,#132d31,#0c2228)}
strong{color:var(--c);font:600 34px Georgia,serif}i{display:inline-block;height:9px;background:var(--c);vertical-align:middle}.old{background:#7e9595}
.bar{height:9px;margin:.5em 0;background:#263f42;line-height:0;position:relative}.bar:after{content:"";position:absolute;left:50%;top:-2px;bottom:-2px;width:1px;background:#f5e8c5}
.scroll{overflow:auto}table{border-collapse:collapse;width:100%;white-space:nowrap;text-align:right;font-size:14px}
td,th{border-bottom:1px solid #273e41;padding:10px 12px}th{color:#afc9c2;font-weight:500;background:#11282d}
td:first-child,th:first-child{text-align:left;position:sticky;left:0;background:#102328;color:var(--c,#ede7d4)}td em{font-style:normal;color:#93aaa9;font-size:13px}
.pos{color:#74e4c4}.neg{color:#f3ad8c}.tag{font:13px system-ui;border:1px solid #ffdc9266;color:#f4d095;margin-left:1em;padding:.24em .6em}
footer{border-top:1px solid #aa996d77;padding-top:15px;margin-top:25px}
@media(max-width:800px){.grid{grid-template-columns:repeat(2,1fr)}main{padding:12px}header{padding:20px;background-position:65% center}th,td{padding:8px}.card{padding:9px 10px}strong{font-size:28px}}
</style><main><header><b>九州 · 争鸣　／　演武录</b><h1>四族平衡复盘</h1><p>同图换边，比较版本前后表现。<br>每版 768 场模拟对局，672 场等人口交战。</p></header>
<form id="filters"><label>每方人口上限<select id="pop"><option>24</option><option selected>60</option><option>100</option></select></label>
<label>电脑难度<select id="level"><option value="">普通与困难</option><option>普通</option><option>困难</option></select></label>
<label>对战规则<select id="mode"><option value="">两种规则</option><option>经典</option><option>逐鹿</option></select></label>
<label>地图<select id="map"><option value="">八图合计</option><option value="128">两张 128 格图</option></select></label><button type="reset">重置</button></form>
<section aria-live="polite"><h2>胜率变化<span id="sample" class="tag"></span></h2><p id="note"></p>
<div id="cards" class="grid"></div></section>
<section><h2>跨族胜场</h2><p>从行看对手，灰字表示调整前。对角线留空，未决局计入出场分母。</p><div class="scroll" id="matrix"></div></section>
<section><h2>发展节奏</h2><p>灰字为调整前。战兵人口按已出场的作战单位计算，排除工人和队列。前两列为成功升级的平均用时，时点统计只含当时尚未结束的对局。</p><div class="scroll" id="timing"></div></section>
<section><h2>等人口交战<span class="tag">独立实验</span></h2><p>该表不受上方筛选影响。双方自动施法，无经济和增援。按存活战兵的生命比例折算人口，再以双方余力之差除以初始军队人口。正值表示本方保留的战力较多。前七行每族每组 48 战，最后两行按三阶路线汇总。</p>
<div class="scroll" id="study"></div></section>
<footer><small>固定地形与电脑战术可反复验证，同一组合的重复模拟无法增加独立样本量。少量对局会放大百分比变化。四族的资源成本、兵种组合和英雄搭配有差别，本页用于比较版本，不能直接预测真人对局。</small></footer></main>
<script>
const games=${JSON.stringify(games)},stage=${JSON.stringify(stage)},names=${JSON.stringify(races)},colors=['#e8ca8f','#ff9875','#94c8ff','#d5acfa'];
const $=id=>document.getElementById(id),maps=[...new Set(games.map(g=>g[1]))];
maps.forEach(m=>$('map').add(new Option(m,m)));
function table(id,head,rows){
 $(id).innerHTML='<table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr style="--c:'+(id==='study'?'#f1d494':colors[i])+'">'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
function render(){
 const limit=+$('pop').value,level=$('level'),mode=$('mode').value,map=$('map').value;
 if(limit!==60)level.value='困难';
 level.disabled=limit!==60;
 const all=games.filter(g=>g[0]===limit&&(!level.value||g[2]===level.value)&&(!mode||g[3]===mode)&&(!map||(map==='128'?maps.slice(-2).includes(g[1]):map===g[1])));
 const sides=names.map((_,i)=>all.filter(g=>[g[4],g[5]].includes(i)));
 const won=(g,t,i)=>g.filter(v=>v[t][0]===i).length;
 $('sample').textContent='每版 '+all.length+' 场';
 $('note').textContent='灰条为调整前，彩条为调整后，白线标出 50%。调整后未决 '+all.filter(g=>g[7][0]===-1).length+' 场。'+(limit===60?'跨人口比较请使用困难组。':'24 与 100 人口仅测试困难。');
 $('cards').innerHTML=sides.map((s,i)=>{
  const w=won(s,7,i),rates=[6,7].map(k=>(100*won(s,k,i)/s.length).toFixed(1));
  return '<div class="card" style="--c:'+colors[i]+'"><h3>'+names[i]+'</h3><strong>'+rates[1]+'%</strong>　'+w+' / '+s.length+rates.map((v,k)=>'<div class="bar"><i class="'+(k?'':'old')+'" style="width:'+v+'%"></i></div>').join('')+'<small>原胜率 '+rates[0]+'%</small></div>';
 }).join('');
 table('matrix',['本方 / 对手',...names],sides.map((s,i)=>[names[i],...names.map((_,j)=>{
  if(i===j)return '—';const p=s.filter(g=>g[4]===j||g[5]===j);
  return '<em>'+won(p,6,i)+' → </em>'+won(p,7,i)+' / '+p.length;
 })]));
 table('timing',['种族','二级 / 秒','三级 / 秒','90 秒','180 秒','300 秒','战兵峰值','已用峰值','建筑伤害'],sides.map((s,i)=>[names[i],...Array.from({length:8},(_,k)=>{
  const pair=[6,7].map(t=>{const a=s.map(g=>g[t][g[4]===i?1:2][k]).filter(Number.isFinite);return a.length?(a.reduce((x,y)=>x+y,0)/a.length).toFixed(k===7?0:1):'—'});
  return '<em>'+pair[0]+' → </em>'+pair[1];
 })]));
}
table('study',['阶段','军队人口','路线',...names],stage.map(row=>row.map((x,j)=>{
 if(j<3)return x;const [a,b]=x.split(' → ');return '<em>'+a+' → </em><span class="'+(parseFloat(b)>=0?'pos':'neg')+'">'+b+'</span>';
})));
$('filters').onchange=render;$('filters').onreset=()=>setTimeout(render,0);render();
</script></html>`;
fs.writeFileSync(path.join(dir,'四族平衡复盘.html'),html);
