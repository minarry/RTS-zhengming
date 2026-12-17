// Produce a player-facing guide from the same fields used by Sim and the UI.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('../src/data');
const before=require('../check/orders-v2/detail.json');
const first=require('../check/hero-tactics/detail.json');
const after=require('../check/hero-tactics/revised.json');
const {races}=DATA;
const paths=races.flatMap(r=>Object.values(r.defs).filter(u=>u.advanced?.tactic)
  .map(u=>({race:r.name,path:r.paths[u.advanced.branch].name,unit:u.name,title:u.heroTitle,
    e:u.advanced.name,...u.advanced.tactic})));
assert.equal(new Set(paths.map(p=>p.path)).size,8);
const key=g=>[g.map,g.mode,...g.sides.map(s=>s.race)];
for(const list of [first,after]){
  assert.deepEqual(list.map(key),before.map(key));
  assert.equal(list.length,192);
}
const fields=g=>g.sides.flatMap(s=>s.tactics);
function stats(list){
  const used=list.filter(g=>fields(g).length).length,participated=list.filter(g=>fields(g).some(c=>c.hits)).length;
  const casts=list.flatMap(fields);
  return [used,participated,casts.length,casts.filter(c=>c.hits).length];
}
const wins=d=>races.map((_,i)=>d.filter(g=>g.winner===i).length);
const row=values=>'| '+values.join(' | ')+' |';
const table=(header,rows)=>[row(header),row(header.map(()=>'---')),...rows.map(row)].join('\n');
const casts=after.flatMap(fields);
const flipped=after.filter((g,i)=>g.winner!==null&&before[i].winner!==g.winner).length;
const open=after.filter(g=>g.winner===null);
const activity={cover:'格挡',cross:'夹击',hunt:'普攻就绪',sand:'定身',mirror:'代挡',dream:'补回生命',echo:'还击',ferry:'出圈获疗'};
const lines=[
 '# 英雄阵法与战术选择',
 '从[新版游戏](九州·争鸣.html)进入对局。想先试打，打开[英雄阵法试演](英雄阵法试演.html)，点击「开始试演」。勾选手动后按 E，可自行决定乙组出手的时刻。',
 '## 下一局，先换一个决定',
 '**大招再留几秒**　金城都护带四名神机连弩手。8 格相遇时立刻开阵能挡住首轮攻击，等 3 秒就晚了。19 格相遇时，队伍会走出原来的拒马，等 3 秒再开反而能保护接战中的连弩手。两种时机各有胜负。',
 '**从哪边压上**　千机神射的夹击认命中方向。先让一队绕侧，再让两队右键同一目标。相距太远，侧翼来不及打出第二击，正面已经被击溃。对手也能拉出圈外，逼两队重新找角度。',
 '**谁占英雄席位**　在「晋升人选」里选「两翼 · 敌 9 人」和「神机连弩手」，再点「看结果」。都护挡下 3 次攻击后仍败，神射触发 4 次夹击后有 3 人存活。关掉阵法重打，两组都败。这组站位经过探索筛选。固定站位后展开的 32 种对手中，有 3 种神射赢、都护输，只有这 1 种在关掉夹击后神射由胜转败。',
 '**追击带谁**　赤焰驳王带四名赤尾驳，多人能接力普攻，但碰上御剑客会吃亏。试演里换四名棘背豪彘就能反胜。遇到玄盾校尉，近战队反而能赢。两组人口相同，造价不同，兵种原有的克制也会改变结果。',
 '见[对照实验与全部交锋](check/hero-tactics/对照实验.md)及[逐场记录](check/hero-tactics/duels.json)。这些平地小规模实验证明了选择能改变交锋结果，未模拟整局经营和绕路成本。',
 '## 四族八阵',
 '4 级起按 I 选择晋升。按 E 施放，按 F 切换自动。夹击与沙牢选定敌人后可用右键攻击指令引导落点。其余阵法固定在英雄施放时的位置。战场名牌有倒计时，指向敌方名牌可看反制提示。',
 '用掉英雄席位前先看阵容。原有 E、号令和专属效果照常结算。阵法只在 E 成功且英雄存活时建立，阵亡立即撤阵，已经产生的伤害、治疗和状态仍按原规则结算。每条路线各一名，无需额外研究。阵法半径按格计算，科技不会放大它。战兵含英雄，不含工人、建筑和野怪。',
 table(['种族与路线','兵种与英雄','绝技与阵法','触发和上限','建议','对手可以做什么'],paths.map(t=>[t.race+' · '+t.path,t.unit+' → '+t.title,t.e+' · '+t.name,t.desc,t.advice,t.counter])),
 '夹击只看普攻主击，角度按每次命中的实际来向计算，附带的破甲使物理伤害提高 20%。拒马不挡技能、溅射、副击或建筑普攻。代劫由英雄扣除队友当时的剩余生命值，队友生命值不变。借魂的回击从阵亡处发出，按物理抗性与减伤结算，归施法英雄，不产生第二个单位、人口或额外死亡。',
 '## 在结算页验证判断',
 '点开总览的「下局试试」或「下局应对」查看英雄逐次记录。优先比较同一英雄产生效果和完整等待仍未触发的两次施放。未触发只表示没有额外阵法收益，原有绝技可能仍有用，逼退、封路、放弃目标也没有被计入次数。施法者先阵亡或战斗先结束会另外标注。',
 '## 完整对局观察',
 '8 张地图，经典与逐鹿各 96 局，6 组跨族对阵逐一换边。双方为困难电脑，开启战争迷雾，每方人口上限 100。首轮已加入阵法，第二轮进一步调整目标与时机。困难及以上会在视野内避让沙牢、借引渡撤伤兵，并为连猎和借魂短暂等待接战。操作走正常指令，不额外发放资源或视野。',
 table(['版本','施放过阵法的对局','额外效果生效的对局','施放次数','至少触发一次的施放'],[['首轮',...stats(first)],['调整后',...stats(after)]]),
 table(['阵法','施放次数','生效施放','实际触发人次','统计内容'],paths.map(p=>{
   const a=casts.filter(c=>c.kind===p.kind),amount=a.reduce((n,c)=>n+c.amount,0);
   return [p.name,a.length,a.filter(c=>c.hits).length,a.reduce((n,c)=>n+c.hits,0),activity[p.kind]+(amount?'，合计 '+amount+' 点':'')];
 })),
 table(['对局',...races.map(r=>r.name+'胜'),'未决'],[['阵法加入前',before],['首轮',first],['调整后',after],...['经典','逐鹿'].map(k=>['调整后 · '+k,after.filter(g=>g.mode===k)])].map(([k,list])=>[k,...wins(list),list.filter(g=>g.winner===null).length])),
 '与引入阵法前的对应场次比较，'+flipped+' 局更换了胜方。'+(open.length?open.map(g=>g.map+' · '+g.mode+'（'+g.sides.map(s=>races[s.race].name).join('对')+'）').join('、')+'到 40 分钟仍未决。跟踪这局到 4000 秒时双方仍在补工人，未形成新的进攻队伍。':'')+' 版本间还调整了电脑决策，不能将完整对局的胜负差异都归因于阵法。经典模式下鬼族胜场偏少，后续应分模式观察。',
 '这些是确定性电脑对局，无法回答真人是否更愿意再来一局。真人试玩时，优先听玩家能否说出具体的下次选择，再观察他是否主动重开、是否真换了操作。',
 '## 复现',
 '在项目根目录运行 `node tools/tactic-duels.js` 重做交锋，`node tools/build-tactic-trial.js` 重新生成试演。完整对局用 `node tools/skill-probe.js check/hero-tactics/revised.json 6`，再运行 `node tools/tactic-report.js` 生成本文。',
 '[旧版记录](check/orders-v2/detail.json) · [首轮记录](check/hero-tactics/detail.json) · [调整后记录](check/hero-tactics/revised.json)'
];
fs.writeFileSync(path.resolve(__dirname,'..','英雄阵法与战术选择.md'),lines.join('\n\n')+'\n');
console.log('Tactics',stats(after),'wins',wins(after),'undecided',open.length);
