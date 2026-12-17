// Run node tools/build-handbook.js. The handbook is independent of the game bundle.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
for(const id of ['data','affinity','terrain','sim','conquest'])require('../src/'+id);
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const A=Affinity, races=DATA.races, kinds={
  guard:'自身护体', aegis:'群体护体', fury:'群体攻速', heal:'群体治疗', mend:'修复建筑',
  shot:'单体直击', blast:'范围爆破', chain:'连锁弹射', shatter:'优先破城', execute:'残血斩杀',
  storm:'周身震击', drain:'范围汲取', snare:'群体减速'
};
const auto={
  guard:'自身受到威胁，护体剩余不超过 0.5 秒。',
  aegis:'自身遇险或附近友军交战，范围内有人护体剩余不超过 0.5 秒。',
  fury:'自身遇险或附近友军交战，范围内有人攻速增益剩余不超过 0.5 秒。',
  heal:'有人生命不高于 45%，或合计可恢复量达到单次治疗值的 80%。',
  mend:'有已完工建筑耐久不高于 50%，或损失耐久达到单次修复量的 70%。',
  shot:'有合法目标即放，优先指定目标。',
  blast:'优先指定目标，否则选择能覆盖更多敌人的落点。',
  chain:'优先指定目标，否则优先选择可弹射更多目标的落点。',
  shatter:'范围内有建筑，或对部队的半额伤害预计能击杀。',
  execute:'生命比例最低的目标低于 40%，或预计一击可杀。',
  storm:'有多个目标，或单个目标是英雄、已交战守兽或预计能击杀。',
  drain:'有多个目标、英雄、已交战守兽或可击杀目标。自身生命不高于 75% 时也可打单人。',
  snare:'至少一个目标尚未减速，或减速剩余不超过 0.5 秒。'
};
const saveE='面对单个普通部队且预计无法击杀时保留英雄技。';
const note={
  hammer:'主动修复和工人的日常施工、修缮分别结算。',
  claw:'卷鳞需要施放 Q 或启用自动施法，并非遇袭必定触发。',
  petal:'与灵族其他单位一样，连续 5 秒未受伤后每秒恢复 2 点生命。采集量与其他工人相同。',
  wall:'必须是另一名存活的己方玄盾校尉。多名相邻仍只减一次。',
  balm:'按剩余生命比例选目标，也能治疗自己。面对只有机械或建筑的阵容，精神普攻无法带动治疗。',
  lance:'开场首击即可触发。满 2.5 秒后再次蓄满。',
  pounce:'开场首击即可触发。满 2.5 秒后再次蓄满。',
  h_warden:'近战兵指射程不超过 2 格的地面战兵，工人、守兽不计入。',
  h_avatar:'普攻限地，两个主动技能都能打空中单位。',
  b_titan:'额外伤害适用于英雄，或丹青医官、司天令、九尾巫狐、熔山猿、雷音鹿、太虚剑阵、忘川婆、判官。两种条件同时满足也只加一次。禁法可封锁守兽的附效。',
  b_warden:'需要敌方非建筑目标已经损失生命。',
  blade:'只穿透护体，50% 护体效果按 37.5% 结算。目标的固有抗性和阵型仍有效。',
  s_warden:'只无视护体，对固有抗性、常驻减伤和天赋减伤仍按原规则结算。',
  b_avatar:'毒只附着于存活的非建筑目标，额外目标也可触发。毒不叠加伤害。',
  g_titan:'自爆为物理伤害。丧钟只波及 2.4 格内最近的敌人，最多 4 名。被丧钟命中的敌人各受 98 点原始伤害，3 格内的其他敌人各受 81 点。',
  g_avatar:'击杀敌方战兵才缩短拘魄冷却。工人、建筑和守兽均不触发。',
  g_warden:'纯精神普攻无法命中机械或建筑，牵丝的攻速降低也不会触发。',
  b_seeker:'对精神免疫目标，普攻附带的减速也不会生效。',
  prism:'镜光自带的移速降低独立于水元素累计的攻速降低。',
  mist:'汤雾的移速降低独立于水元素累计的攻速降低。',
  shell:'常驻减伤与同属性抗性、护体分别相乘。',
  moon:'普攻与弹射为精神伤害，分光和天河倾落均为水元素。'
};
const buildingHits={volley:'两道弩光合计一次主击。',quake:'落点 1.6 格内其他敌方部队受 45% 溅射。',spine:'目标周围 2.2 格内另两敌各受 28% 伤害。',moon:'向 3.2 格内另一敌人弹射 45% 伤害。',prism:'非建筑目标移速降低 30%，持续 2 秒。',lantern:'击中非建筑目标时，按主击实际扣血的 22% 恢复耐久。',chain:'非建筑目标移速降低 30%，持续 2 秒。'};
const vision=(i,d)=>d.building?(d.role==='depot'?9:['base','tower'].includes(d.role)?10:8):i===0&&d.role==='seeker'?13:d.air?10:8;
const exp=d=>d.role==='worker'?40:d.air||d.building||['heavy','sage','vanguard','warden','seeker','titan','avatar'].includes(d.role)?95:75;
function counter(d){
  const t=d.basic;
  if(t.physical)return '物理打木、火灵体增伤 20%。轻甲、机械、金土灵体有减免。';
  if(t.mental)return '精神打金、土灵体增伤 20%，打木、火灵体减伤 20%。机械、建筑免疫。';
  return t.element+'元素对机械增伤 15%，重甲与建筑减免 15%。'+t.element+'灵体减免 30% 且免叠层。';
}
function skillInfo(s,i){
  // Chisel has no suffix and Ram lists its damage before the command text.
  const desc=s.ram||s.chisel?s.desc.replace('（'+A.describe(s.parts)+'）',''):
    s.parts?s.desc.slice(0,s.desc.lastIndexOf('（')):s.desc;
  const power=s.parts?A.describe(s.parts):['heal','mend'].includes(s.kind)?'每个目标 +'+s.power:Math.round(s.power*100)+'%';
  const timing=(s.autoDefault?'默认自动。':'')+(s.timing||auto[s.kind]+(i===1&&['blast','chain'].includes(s.kind)?saveE:''));
  assert(kinds[s.kind]&&auto[s.kind],s.name);
  if(s.parts)assert.equal(s.parts.physical+s.parts.elemental+s.parts.mental,s.power);
  return {...s,desc,powerText:power,timing,label:kinds[s.kind],key:i?'E':'Q'};
}
const units=[],buildings=[],techs=[],wild=[];
for (const [i,r] of races.entries()){
  const sim=new Sim({map:Terrain.maps()[0],races:[i,(i+1)%4],fog:false});
  const list=keys=>keys.map(k=>r.defs[k].name).join('、')||'—';
  for(const [role,d] of Object.entries(r.defs)){
    const req=d.requires.map(k=>r.defs[k].name);
    const tier=d.tier||r.defs[d.from]?.tier;
    if(tier)req.unshift(DATA.upgrades[tier-2].name);
    if(d.tech)req.push('研究「'+r.paths[d.tech[0]].levels[d.tech[1]-1].name+'」');
    const item={...d,id:i+'-'+role,race:i,faction:r.name,def:A.defense(d),hint:A.hint(d),vision:vision(i,d),xp:exp(d),need:req.join('、')||'—',dps:d.damage?+(d.damage/d.period).toFixed(2):0};
    if(d.building){
      if(d.basic)assert(buildingHits[d.attack],d.name);
      const siege=d.basic&&A.specialty(d,r.defs.base);
      const effect=(buildingHits[d.attack]||d.desc)+(siege?'主击对建筑增伤 '+siege+'%。':'');
      buildings.push({...item,produce:list(d.trains),effect});
      continue;
    }
    const actor=sim._spawn(0,role,{x:12,y:12},true),levels=[];
    while(true){
      levels.push([actor.maxHp,actor.damage]);
      if(!actor.nextXp)break;
      sim._xp(actor,actor.nextXp);
    }
    assert.equal(levels.length,5);
    units.push({...item,fromName:r.defs[d.from].name,levels,note:note[d.attack]||'',counter:counter(d)+A.offense(d),skills:[d.skill,d.advanced].map(skillInfo)});
  }
  for (const [key,branch] of Object.entries(r.paths))for(const [level,t] of branch.levels.entries()){
    techs.push({race:i,branch:branch.name,place:r.defs[key].name,rank:level?'Ⅱ':'Ⅰ',...t});
  }
  if(i===0)for(const [kind,name] of Conquest.creature.entries()){
    const w=sim.spawnWild({x:21,y:20},kind),d=A.unit(w);
    assert.equal(w.name,name);
    const data={...d,kind,name,id:'wild-'+kind,hp:w.hp,damage:w.damage,range:w.range,period:w.attackPeriod,radius:w.radius,antiAir:true,def:A.defense(d),hint:A.hint(d),loot:Conquest.bounties[kind],xp:Sim.beasts[kind].xp,assist:Sim.beasts[kind].assist};
    data.effect=['单体主击，不带夔牛溅射。','灼烧每秒 3 点火元素伤害，持续 3 秒。','主目标 3.2 格内、距蛟不超过 8.5 格的另两名战兵各受 17 点水元素伤害。'][kind];
    wild.push(data);
  }
}
const skills=units.flatMap(d=>d.skills);
const mixed=skills.filter(s=>s.parts&&s.powerText.includes('+')).length;
assert.deepEqual([units.length,skills.length,buildings.length,techs.length,wild.length],[48,96,44,16,3]);
const intro='四族共 '+units.length+' 种可训练单位，含 44 种战兵和 4 种工人。'+skills.length+' 个主动技能中有 '+mixed+' 个混合伤害技能、'+(skills.filter(s=>s.parts).length-mixed)+' 个单一伤害技能和 '+skills.filter(s=>!s.parts).length+' 个辅助技能。另有 '+buildings.length+' 座建筑、16 项研究和 3 种守兽。';
// sync-frontage uses the same simulated levels, requirements and damage profiles.
module.exports={units,buildings,techs,wild,intro};
if(require.main!==module)return;
const reading='费用依次为金矿 / 灵木 / 族属资源。距离按格，时间按秒，移速按格/秒。每秒伤害为一级普攻攻击力除以基础间隔，未计抗性、附效和模拟步长。';
const tab=(head,rows)=>({head:head.split(' '),rows});
const section=(title,...parts)=>({title,parts});
const percent=n=>n===100?'免疫':n===0?'正常':A.signed(-n);
const defenses=['轻甲','重甲','金灵体','木灵体','水灵体','火灵体','土灵体','机械','建筑'].map((label,i)=>{
  const d=units.concat(buildings).find(d=>d.def===label);
  return [label,percent(A.resist(d,'physical')),d.element?d.element+' −30%，免叠层':percent(A.resist(d,'elemental')),percent(A.resist(d,'mental')),['元素、精神','物理、精神','精神','物理','非水元素','物理','精神','元素','物理、破城技'][i]];
});
const marks=A.elements.map(el=>{const m=A.marks[el];return [el,m.name,m.desc,m.duration+' 秒']});
const names=list=>list.map(d=>d.name).join('、')||'—';
const byDefense=defenses.filter(([label])=>label!=='建筑').map(([label])=>[
  label,...races.map((_,i)=>names(units.filter(d=>d.race===i&&d.def===label)))
]);
const byDamage=['物理','精神',...A.elements.map(e=>e+'元素')].map(type=>{
  const matches=units.filter(d=>d.attackType===type);
  const has=s=>s.parts&&(type==='物理'?s.parts.physical:type==='精神'?s.parts.mental:s.parts.element===type[0]);
  return [type,names(matches),names(matches.filter(d=>d.antiAir)),names(skills.filter(has))];
});

const rules=[
 section('先看目标，再选伤害',
 '21 种普通单位按轻甲和重甲区分，17 种灵体各有一项五行属性，10 种机械免疫精神。建筑单独计算。阵营不决定类别，例如灵族也有机械。表中正号为受到更多伤害，负号为受到更少伤害。',
 tab('防御类型 物理 元素 精神 推荐伤害',defenses),
 '普攻只有一种伤害。技能各分量独立计算抗性，再合计、乘增减伤并取整。机械和建筑只免疫精神分量。纯精神普攻不能选它们为目标，纯精神技能也会跳过它们。'),
 section('五行累计与同属性灵体',
 '每个单位最多使用一种元素。灵体的普攻和技能中的元素分量都与自身属性一致。普通和机械可以使用元素普攻，也可保留物理或精神普攻、仅用技能提供元素。防御类型独立，例如风筝斥候虽能用金元素，仍然是机械。',
 '普攻和直接伤害技能每次命中叠一层，弹射和溅射按实际命中的每个目标分别计算。不同队友可以接力，同一目标各元素与精神独立计数。相邻两次同类命中间隔满 4 秒清零。第 3 次触发后清空层数，同类 3 秒内不再叠层。其他元素不会中断或代替已有层数。效果只施加给受击者。',
 tab('元素 三次命中 效果 时长',marks),
 '普通、机械、灵体和野怪可以叠层，建筑不叠层。灵体受到同属性元素伤害减少 30%，免疫这一种元素的累计效果，其他元素按正常伤害计算。免叠层不免疫独立技能、普攻附效或精神分量。毒与灼烧等持续伤害按元素抗性结算，不叠层。',
 '例如风筝斥候的风雷引含金元素 42 和精神 18。打机械约 48 点，只叠金。打金灵体约 51 点（42 × 0.7 + 18 × 1.2），只叠精神。打土灵体约 64 点，金、精神各叠一次。若目标是负岳玄龟，另乘常驻减伤倍率 0.75 后约为 48 点。'),
 section('按防御和伤害查兵种',
 '先从第一张表找出对手的防御类型，再查第二张表选择能打出相应伤害的兵种或技能。普攻对空单列，兼具多种伤害的技能在每个对应类型下都会出现。',
 tab('防御类型 人族 妖族 灵族 鬼族',byDefense),
 tab('伤害类型 使用该普攻的单位 其中可普攻对空 含该分量的主动技能',byDamage),
 '例如毕方是火灵体，九尾巫狐的火元素普攻打它会减伤且不能叠引燃。可换风筝斥候用金元素造成破甲，再让神机连弩手用物理普攻跟进。'),
 section('精神累积与持续效果',
 tab('状态 触发与结算',[
 ['精神累积','同一目标可由不同来源叠层，每次含精神伤害的有效命中记一次。相邻命中间隔须小于 4 秒，超时清零。第 3 次触发失神。'],
 ['失神','下次普攻的剩余等待时间增加 0.6 秒，移速降低 30% 持续 2 秒。层数清空，触发后 3 秒内不能叠层。'],
 ['减速与降攻速','减速时移速乘 0.7。降攻速时新一次普攻的间隔除以 0.75。同类减速保留较长时间，牵丝乱拍与寒霜不重复扣攻速。'],
 ['禁法','吞日天狗命中非建筑目标后禁法 2 秒。阻止手动和自动施法，普通攻击仍可继续。守兽被禁法后不追加灼烧或连雷。'],
 ['灼烧与中毒','狐火、毕方和赤羽鸾每秒 3 点火伤，三层引燃每秒 4 点火伤。巴蛇毒为木元素，相柳毒为水元素，均每秒 5 点。持续 3 秒。建筑免疫。跳伤按照抗性结算，不叠层。'],
 ['毒火重叠','同强度刷新持续时间，沿用原跳伤时刻。不同强度分别计时，每次只取基础威力较高者，强效果到期后剩余弱效果继续生效。击杀归本次跳伤来源。'],
 ['护体与攻速增益','各自取强，同强度只延长剩余时间。不重复相加。全员均无法受益时施法不消耗冷却。'],
 ['吸血与治疗','鬼族的普攻命中非建筑目标后，按主击实际扣血计算吸取，自带的 22% 与饮魂的 14% 可相加。攻击建筑时不触发吸取或冥河摆渡人的治疗。技能汲取按实际总伤害的 60% 回复。治疗不超过最大生命，不能复活。']
 ])),
 section('普攻、选敌与对空',
 '每秒模拟 20 步。普攻有效距离为射程加目标半径。部队半径按体型从 0.22 到 0.49 格变化，民居和塔 0.5 格，其他建筑 1.5 格。技能按中心距离计算。'+units.filter(d=>d.antiAir).length+' 个单位普攻可对空。'+units.filter(d=>d.air).length+' 个空中单位中，应龙飞舰普攻限地。攻击技能可命中空中部队。',
 '自动搜索每 4 步轮询一次，寻找最近可见且能命中的目标。普通搜索半径取 5 和射程加 1.3 的较大值，工人 1.8。待命追击距离上限取 8 格和射程加 1.5 格的较大值，工人 3 格。坚守和建筑不追击。指定目标脱离视野时，追击者前往最后可见位置。',
 '含战兵的四人以上编队向至少 3 格外进攻移动会按行进方向分排。近战兵尝试绕开前方同伴，射程至少 4 格的单位在进攻移动中遭近战贴身时，可以利用攻击间隔短暂退步。直接指令、坚守和减速期间都不会自动退步。',
 '溅射只打其他非建筑敌人，分击、弹射可打建筑。次目标仍检查对空与免疫，普攻次目标不独立检查视野。数量有限时按距主目标由近到远选，同距按编号排序。次伤按当前攻击力乘比例，不继承主击专属增伤，不再次分裂。镜花灵的普攻主击对机械和建筑增伤 35%，照月镜没有这项加成。太虚剑阵的主击对建筑增伤 45%，三柄飞剑不继承这项加成。',
 '战兵指工人以外的可训练部队。地面近战兵指射程不超过 2 格的地面战兵。空军、主城和塔视野通常为 10 格，其他单位和建筑通常为 8 格，风筝斥候为 13 格，前哨为 9 格，在建建筑为 3 格。'),
 section('伤害与攻速怎样计算',
 '分别计算物理、元素、精神伤害乘对应倍率后的结果，再相加。全免时扣血为 0。正伤害计入主击加成、技能目标倍率、逐鹿天赋、护体、科技及常驻减伤，最后四舍五入，最低 1 点，最高为目标剩余生命。',
 '护体倍率＝1 − 护体比例 ×（1 − 穿透比例）。御剑客穿透 25%，剑魄穿透 100%，只针对护体。例如 100 物理打相邻两名玄盾校尉中的一名，若已开抱盾且没有其他修正，实际为 100 × 0.8 × 0.5 ＝ 40。若受击者已晋升为英雄，再乘 0.7，最终受到 28 点伤害。',
 '普攻间隔＝基础间隔 ÷（1 + 夔鼓阵或云中城 + 当前攻速增益 + 统御）÷ 英雄系数 ÷ 降攻速系数。英雄系数 1.1，降攻速系数 0.75，未触发时各取 1。冷却每步减少 0.05 秒。'),
 section('Q 战技与 E 英雄技',
 'Q 从一级开始可用，达到四级后按 I 打开晋升名单，确认晋升后解锁 E。右键技能图标，或用 D、F 分别开关自动。治疗、修补、自身护体、裂喉和抢食默认自动。其他战技及英雄技默认手动，可提前设置英雄技。群选时若未全部开启就统一开启，否则统一关闭。手动和自动共享同一技能的冷却，两个技能各自计时，不消耗资源。',
 '每 0.25 秒判断一次，一轮至多施放一个技能。双自动时，归剑英雄、已学斗转的星转英雄、司天令与摆渡人在安全时先尝试 Q，处决、救急和解禁优先尝试 E。移动、采集、施工时只自动使用治疗、修复或护体。敌人必须可见。自动施法不主动引来未交战且未被指定的守兽。未找到有效目标时不消耗冷却。',
 '右键指定攻击目标后，直击、爆破和连锁优先以它为中心。无有效指定目标时，破云优先未标记部队，流星斩优先减速或护体中的部队，其余手动直击选最近合法目标。自动爆破覆盖人数相同时，蛇瘴偏好已减速的目标，空军偏好破云标记。破城先找建筑，斩杀只看剩余生命比例。自动判断斩杀线时计入抗性，未计额外护体和其他减伤。',
 tab('类型 自动释放条件',Object.entries(kinds).map(([k,label])=>[label,auto[k]+(['chain','blast'].includes(k)?saveE:'')])),
 '护体所判的威胁是能普攻施法者的可见敌人，检查半径为敌方实际射程加 1.5 格。群体增益还会检查圈内友军是否正锁定近距离敌人，或在施法者受威胁时近 2 秒内受过伤。'),
 section('驻守与反击','战兵按 H 原地驻守满 2 秒，且驻守期间最近 4 秒内受过伤，头顶会出现「可反击」。此时按 A 向前进攻或直接指定攻击目标，下次普攻提前最多 0.6 秒，移速和攻速提高 25%，持续 3 秒。每人冷却 18 秒。移速与妖族残血加速取高，攻速与同类激励取高。移动、停止或继续驻守不会触发。'),
 section('八条流派的接战与转型',
 '前期看基础兵和对手阵型，中期用一阶科技和专属兵形成配合，最后根据战况决定是否兼修。先手技能的具体范围、条件与冷却见兵种页。',
 tab('种族 路线 实战顺序',races.flatMap(r=>Object.values(r.paths).map(p=>[r.name,p.name,p.desc]))),
 tab('联动 施放者 战技 效果',units.filter(d=>d.skill.combo).map(d=>[d.skill.followUp,d.name,d.skill.name,d.skills[0].desc])),
 '冥契的联动来自傀儡伶被动。研究丧钟后，4 格内友方战兵阵亡会缩短牵魂冷却，技能就绪时显示牵魂再起。'),
 section('英雄阵法与反制',
 '八条路线各有一名英雄能在 E 成功时布阵。阵地固定，英雄阵亡撤阵。阵法的战兵范围不含工人、建筑和野怪。号令升级不改变阵法半径。夹击与沙牢可先右键指定主目标，其余六阵以施法时的英雄为中心。',
 tab('英雄 兵种 阵法 触发与上限 施放 应对',races.flatMap(r=>Object.values(r.defs).filter(d=>d.advanced?.tactic).map(d=>{
   const f=d.advanced.tactic;
   return [d.heroTitle,d.name,f.name,f.desc,f.advice,f.counter];
 }))),
 '将鼠标移到阵法名牌上可看施放或应对提示。结算总览可点开英雄的逐次记录，比较每次施放是否触发。'),
 section('升级、助攻与英雄',
 tab('等级 升级所需经验 累计经验 生命倍率 攻击倍率 新效果',[[1,0,0,'100%','100%','Q 战技'],[2,50,50,'120%','115%','—'],[3,90,140,'140%','130%','—'],[4,140,280,'160%','145%','可晋升，回满至 180%，常驻减伤 30%，解锁 E，攻速 ×1.1'],[5,180,460,'180%','160%','满级，英雄为 200%']] ),
 '每方同时最多 3 名英雄，主城每级开放 1 席。每个兵种每局只能晋升一次。阵亡席位各自冷却 30 秒，恢复后可由其他兵种补位。4 级起满足晋升条件时会提示，按 I 确认晋升后生命上限增加一级基础值的 20% 并立即回满。所有英雄（含工人）常驻减伤 30%，与护甲、护体和天赋按比例叠加，护体穿透无法抵消这项减伤。成功施放 E 且英雄仍存活时，先结算号令再结算专属。号令通常覆盖英雄周围 4 格内最多 6 人，初阶增强效果，专精后 5 格最多 8 人。豪彘、鸣砂蝎、毕方改在主目标落点 2.5 格内压阵，最多 4 人，专精后 3.25 格最多 6 人。',
 '工人可以升级，建筑不能。生命与攻击按一级数值分别计算并四舍五入。升级时当前生命同步增加上限差额。技能基础数值不随等级增长。经验只在本局保留。',
 '击杀工人获 40 经验。通常战兵为 75，重型、先锋、贤者、四种流派兵、空军及建筑为 95。死亡位置 6.5 格内其他正在锁定目标的己方非建筑单位各获 6 经验，无需锁定同一目标。守兽使用独立奖励。')
];
const production=section('训练、施工与研究',
 '选中主城按 U 或按 F4 安排升级，与工人训练共享队列。无额外人口限制。英雄名额按主城等级开放。',
 tab('阶段 金/木/族属资源 秒 效果',DATA.upgrades.map(t=>[t.name,t.cost.join('/'),t.time,t.desc])),
 tab('流派 号令 目标 基础效果 初阶增强',races.flatMap(r=>Object.values(r.paths).map(p=>[p.name,p.call.name,p.call.scope,p.call.effect,p.call.bonus]))),
 '每方人口上限默认为 '+DATA.population.defaultLimit+'，可在首页设置为 '+DATA.population.min+'～'+DATA.population.max+'。加入训练队列立即预占人口。单座建筑的训练和研究共用 5 个队列位。主城与防御塔均可对空，其他建筑没有普攻。建筑免疫精神、元素减伤 15%，开工耐久为上限的 10% 向上取整。',
 '工人在采集点工作 '+(DATA.harvestTicks/20)+' 秒，每趟最多带回金矿或灵木 14、地脉 6，交给可达的主城或前哨。每 0.5 秒修复 9 耐久，人族每 0.4 秒修复 9，施工速度 ×1.25。表中为基础工期。',
 '二级主城后，选择工人按 W 放置本族战术建筑。含在建最多两座。金色营坪内的战术建筑和分矿前哨施工速度额外乘 1.5，完工视野增加 2 格。',
 '表列研究时间为基础耗时。完成一路初阶后再排另一支初阶，研究时间减半，费用不变。已排队的任务耗时不变。二级主城可学两路初阶，各自第二个兵种需三级主城与对应初阶。二阶需要三级主城和本族特殊建筑，整局只能专精其中一支，排队时已占用名额。同类特殊建筑加成不叠加。');
const war=[
 section('逐鹿胜利与主城固守',
 '两种模式均可摧毁对方主城或令对方投降取胜。逐鹿主城耐久为基础值 ×1.5 后四舍五入。固守持续 20 秒，冷却 150 秒，主城减伤 60%，7 格内己方部队每秒恢复 6。平时在该范围内连续 6 秒未普攻且未受伤，每秒恢复 3。撤伤员指令把生命不高于一半的战兵送往最近主城或安全灵泉。',
 '已晋升英雄每人可选一个天赋，选后不能更换。破军的射程加成限基础射程大于 2 的单位。统御不影响建筑。',
 tab('天赋 效果',Object.values(Conquest.talents).map(t=>[t.name,t.desc]))),
 section('据点和地图事件',
 '地面战兵能占领 3.5 格内的据点。每 0.2 秒结算，单人、双人、三人及以上从零占领分别需 9、6、4.6 秒。双方同时在场则暂停。无人时每步退 2/90，守方或换边清除进度时每步退 5/90。占领后提供 9 格视野。',
 '90 秒起，每秒威望增加安全常驻据点数减一，最低为零，达到 540 获胜。安全灵泉 5 格内每秒恢复 4，地脉坛每 10 秒提供 15/10/5。首次事件在 120 秒开始，持续 60 秒，结束后间隔 120 秒。',
 tab('地图事件 效果',Object.values(Conquest.events).map(t=>[t.name,t.tip]))),
 section('中立守兽',
 tab('守兽 防御 普攻 生命 攻击 间隔 射程 半径 击杀经验 共享经验 奖励',wild.map(d=>[d.name,d.def,d.attackType,d.hp,d.damage,d.period,d.range,d.radius,d.xp,d.assist,d.loot.join('/')])),
 tab('守兽 命中效果',wild.map(d=>[d.name,d.effect])),
 '守兽均可被地面近战攻击。它们固定驻守，主动挑选最近战兵，可对空。受击后 4 秒内若没有常规目标，可反击 10.25 格加目标半径内的攻击者。无目标且连续 6 秒未受伤和攻击，每秒恢复最大生命的 8% 向上取整。',
 '共享经验发给击杀位置 8 格内的其他己方战兵。击杀守兽不计普通阵营击杀，不触发魂火、借命还阳或群猎宴。普通营地第一次死亡 180 秒后重生一次。有首领点的地图在 240 秒生成玄渊蛟。')
];

const factionNotes=[
  '钦天监使训练速度提高 18%，不加快研究。两名玄盾校尉并列能触发并盾成墙。',
  '工人和攻击建筑的普攻也计入血气，分击不多计。夔鼓阵只加速 6 格内的非建筑友军。',
  '周天仪影响 6 格内单位，能与餐霞饮露叠加。斗转只缩短远程和空中战兵的 Q 冷却，系数为 0.78。',
  '攻击建筑不吸取生命。拆毁建筑仍能获得魂火，完成击杀的战兵也能触发借命还阳。轮回井在己方非建筑单位阵亡时再获 6 魂火。'
];
const economy=races.map((r,i)=>section(r.name+' · '+r.title,
  r.resource+'。'+r.bonus+r.trait+'。'+r.rule+factionNotes[i],
  '二阶前置为'+r.defs.relic.name+'。'+r.plan,
  tab('流派 建筑 阶段 研究 费用 秒 效果',techs.filter(t=>t.race===i).map(t=>[t.branch,t.place,t.rank,t.name,t.cost.join('/'),t.time,t.desc])),
  tab('建筑 费用 秒 耐久 供给 视野 前置 训练 功能或普攻附效',buildings.filter(b=>b.race===i).map(b=>[b.name,b.cost.join('/'),b.time,b.hp,b.supply,b.vision,b.need,b.produce,b.effect])),
  tab('防御建筑 攻击类型 攻击 射程 间隔 每秒伤害 逐鹿耐久',buildings.filter(b=>b.race===i&&b.basic).map(b=>[b.name,b.attackType,b.damage,b.range,b.period,b.dps,b.role==='base'?Math.round(b.hp*1.5):b.hp]))
));
function overview(items){
  return tab('兵种 防御 普攻 空地 对空 生命 攻击 间隔 每秒伤害 射程 移速 半径 打法 人口 Q战技 E英雄技',items.map(d=>[d.name,d.def,d.attackType,d.air?'空中':'地面',d.antiAir?'是':'否',d.hp,d.damage,d.period,d.dps,d.range,d.speed,d.bodyRadius,d.reachClass+d.pattern,d.pop,...d.skills.map(s=>s.name)]));
}
const sources='数据来自 src/data.js、src/affinity.js、src/sim.js、src/conquest.js。按当前项目生成，不含旧版独立游戏。用 node tools/build-handbook.js 可重新生成两种格式。数值和技能分量由配置导出，文字规则在机制变化后需要同步核对。';
const book={units,buildings,wild,rules,production,war,economy,reading,intro,sources};
const md=['# 九州·争鸣 · 兵种与技能全鉴',intro,reading,
  '[克制与战斗](#rules) · '+races.map((r,i)=>'['+r.name+'](#race'+i+')').join(' · ')+' · [建筑和研究](#economy) · [逐鹿和守兽](#war)'];
function tableMd({head,rows}){
  const line=a=>'| '+a.join(' | ')+' |';
  return [line(head),line(head.map(()=>'---')),...rows.map(line)].join('\n');
}
function groupMd(g){
  md.push('### '+g.title,...g.parts.map(p=>typeof p==='string'?p:tableMd(p)));
}
const title=(id,name)=>md.push('<a id="'+id+'"></a>\n\n## '+name);
title('rules','克制与战斗');
rules.forEach(groupMd);
for(const [i,r] of races.entries()){
  const list=units.filter(d=>d.race===i);
  title('race'+i,r.name+' · '+r.title);
  md.push(economy[i].parts[0],tableMd(overview(list)));
  for(const d of list){
    md.push('### '+d.name+' · '+d.def+' · '+d.attackType,
      '**晋升**　'+d.heroTitle+'　'+r.paths[d.advanced.branch].name+'号令「'+r.paths[d.advanced.branch].call.name+'」',
      '**招募**　'+d.fromName+'　额外前置 '+d.need+'　费用 '+d.cost.join('/')+'　训练 '+d.time+' 秒　人口 '+d.pop,
      '**战斗**　'+(d.air?'空中':'地面')+'　普攻'+(d.antiAir?'可对空':'限地')+'　'+d.reachClass+d.pattern+'　'+d.bodyClass+' · 半径 '+d.bodyRadius+' 格　射程 '+d.range+'　间隔 '+d.period+' 秒　移速 '+d.speed+'　视野 '+d.vision+' 格　被击杀提供 '+d.xp+' 经验',
      tableMd(tab('等级 1级 2级 3级 4级 5级',[['生命',...d.levels.map(l=>l[0])],['攻击',...d.levels.map(l=>l[1])]])),
      '**普攻与被动 · '+d.style+'**　'+d.trait+d.note,
      '**克制**　'+d.counter+' 自身'+d.hint+'。',
      tableMd(tab('技能 类别 冷却 作用距离 数值 效果 自动释放',d.skills.map(s=>[s.key+' '+s.name,s.label,s.cd+' 秒',s.radius?s.radius+' 格':'自身',s.powerText,s.desc,s.timing]))));
  }
}
title('economy','建筑与研究');
[production,...economy].forEach(groupMd);
title('war','逐鹿模式与守兽');
war.forEach(groupMd);
md.push('## 数据来源',sources);
const files=['data','affinity','art','regalia','architecture','human','beast','spirit','ghost','heroes'];
const scripts=files.map(f=>read('src/'+f+'.js')).join('\n;\n');
assert(!/<\/script/i.test(scripts));
const html=read('tools/handbook.html').replace('/* game */',()=>scripts).replace('/* book */',()=>JSON.stringify(book).replace(/</g,'\\u003c'));
const result=md.join('\n\n')+'\n';
assert(!/\b(?:undefined|NaN)\b/.test(result));
for(const [ext,body] of [['md',result],['html',html]]){
  fs.writeFileSync(path.join(root,ext==='md'?'docs':'','九州·争鸣兵种全鉴.'+ext),body);
  console.log(ext,Buffer.byteLength(body),'bytes');
}
console.log(intro);
