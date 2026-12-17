'use strict';
// Run from the project root. The pictures are cached separately and embedded for offline use.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const page='四族技能速查.html';
const template=read('tools/skills/template.html');
const links={};
const cards=require('./cards'),art=require('../../check/skills/portraits.json');
require('../../src/data');
require('../../src/affinity');
for(const c of cards){
  const d=DATA.races[c.i].defs[c.k],t=d.advanced.tactic;
  if(d.advanced.volley){
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='用普通斥候探路，给云楼舟能跟上的敌兵挂破云。让校尉和弩手守住地面目标。';
    c.promo='等云楼舟从侧翼靠近再用风雷引。领射能提前打出下一次普攻，进到原射程则能吃到标记增伤。';
  }
  if(d.advanced.rivet){
    c.job='前哨抢修与守城反击';
    c.trait=d.trait;c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc;c.order=d.advanced.callDesc;
    c.sig='固城 · 架弩';c.signature=d.advanced.signature.desc+d.advanced.timing;
    c.use='普通墨工靠完工和实修成长。矿口留校尉顶住，连弩接射。只有工人时先补阙，保留英雄席位。';
    c.promo=d.advanced.rivet.advice+'。'+d.advanced.rivet.counter+'。';
  }
  if(d.advanced.watchfire){
    c.job='收尾追击与回身护送';
    c.trait=d.trait;c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.sig=d.advanced.signature.name+' · '+d.advanced.watchfire.name;
    c.signature=d.advanced.signature.desc+d.advanced.timing;c.order=d.advanced.callDesc;
    c.use='锁魂差拖住追兵，挑灯女压低血量，夜游神拘魄收尾。得灯后看己方谁要撤，回头交灯会耽误下一次追击。';
    c.promo=d.advanced.watchfire.advice+'。'+d.advanced.watchfire.counter+'。';
  }
  if(d.advanced.lamp){
    c.job='护矿与接应回撤';c.trait=d.trait;c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc;c.sig='拂尘 · 归灯';c.signature=d.advanced.signature.desc;
    c.order=d.advanced.callDesc;c.use='玄龟断后，伤兵撤回莲华身边，回转战技再反打。矿工受袭时保留群体护盾。';
    c.promo=d.advanced.lamp.advice+'。'+d.advanced.lamp.counter+'。';
  }
  if(d.advanced.flood){
    c.job='近身守点或从侧面拆阵';
    c.trait=d.trait;c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.sig=d.advanced.signature.name+' · '+d.advanced.flood.name;
    c.signature=d.advanced.signature.desc+d.advanced.timing;c.order=d.advanced.callDesc;
    c.use='夔牛挡住突进，巴蛇和鸣砂蝎先减速。要压住一群就直接开大，要拆开援军就点名再放。别把残兵推出队友射程。';
    c.promo=d.advanced.flood.advice+'。'+d.advanced.flood.counter+'。';
  }
  if(d.advanced.zenith){
    c.job='侧翼点名与弹射';
    c.trait=d.trait;c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.sig=d.advanced.signature.name+' · '+d.advanced.zenith.name;
    c.signature=d.advanced.signature.desc;c.order=d.advanced.callDesc;
    c.use='让镜花灵先减速，右键点名落单的敌将后按 E。天女和雷音鹿留战技，等接应兵靠拢再弹射。';
    c.promo=d.advanced.zenith.advice+'。'+d.advanced.zenith.counter+'。';
  }
  if(d.advanced.recoil){
    c.job='矿区反击与撤工';
    c.trait=d.trait;c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.sig=d.advanced.signature.name+' · '+d.advanced.recoil.name;
    c.signature=d.advanced.signature.desc;c.order=d.advanced.callDesc;
    c.use='用同一名工人完工四座建筑，或完工三座后靠卷鳞留印。没有援军就让伤工撤退，已有赤尾驳则等射手留在印内再反打。';
    c.promo=d.advanced.recoil.advice+'。'+d.advanced.recoil.counter+'。';
  }
  if(d.advanced.wingcut){
    c.job='对地拆城与截援';
    c.trait=d.trait;c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.sig=d.advanced.signature.name+' · '+d.advanced.wingcut.name;
    c.signature=d.advanced.signature.desc;c.order=d.advanced.callDesc;
    c.use='斥候破云，盾弩护住航线。先看对手的地面增援是否结队，再决定拆楼或截援。';
    c.promo=d.advanced.wingcut.advice+'。'+d.advanced.wingcut.counter+'。';
  }
  if(d.advanced.paper){
    c.job='保矿与掩退';
    c.sig=d.advanced.signature.name+' · '+d.advanced.paper.name;
    c.order=d.advanced.callDesc;
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc;
    c.signature=d.advanced.signature.desc;
    c.use='让完工小厮持续向寄魂栈交货。零经验起需 40 趟练到四级。敌人绕开矿线时，席位留给前线。';
    c.promo=d.advanced.paper.advice+'。'+d.advanced.paper.counter+'。';
  }
  if(d.advanced.lotus){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc;
    c.signature=d.advanced.signature.desc;
    c.use='让御剑客和法相轮流接战，月轮在后排输出。先慈航再开金身，借归剑缩短冷却。';
    c.promo=d.advanced.lotus.advice+'。'+d.advanced.lotus.counter+'。';
  }
  if(d.advanced.lava){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='普通猿拆塔，豪彘跟进追击。压阵留在猿尊身边，火线只打地面部队。';
    c.promo=d.advanced.lava.advice+'。'+d.advanced.lava.counter+'。';
  }
  if(d.advanced.ram){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='普通连弩在五格内接应，机关人顶住火力。主城进入普攻距离就能凿山。';
    c.promo=d.advanced.ram.advice+'。'+d.advanced.ram.counter+'。';
  }
  if(d.advanced.edict){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='锁魂差留人，挑灯女跟进。判官用普攻压低血线，点卯避开机械。';
    c.promo=d.advanced.edict.advice+'。'+d.advanced.edict.counter+'。';
  }
  if(d.advanced.blade){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='玄龟立在前面，云海鲸照亮分矿。普通剑阵打建筑，用分剑和剑雨消耗靠近的援军。';
    c.promo=d.advanced.blade.advice+'。'+d.advanced.blade.counter+'。';
  }
  if(d.advanced.eclipse){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc;
    c.signature=d.advanced.signature.desc;
    c.use='先让豪彘压低血线。普通天狗盯住敌方医官，等交战后用吞日续命，猎狼负责追残。';
    c.promo=d.advanced.eclipse.advice+'。'+d.advanced.eclipse.counter+'。';
  }
  if(d.advanced.sidereal){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc;
    c.signature=d.advanced.signature.desc;
    c.use='玄盾拖住追兵，司天令用星陨打聚集目标。对方分开时留 Q 保矿，别让国师打头阵。';
    c.promo=d.advanced.sidereal.advice+'。'+d.advanced.sidereal.counter+'。';
  }
  if(d.advanced.finale){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts)+'。'+d.advanced.timing;
    c.signature=d.advanced.signature.desc;
    c.use='锁魂差缠住前排，普通巨傀开锣，傀儡伶留牵魂断追。需要拆城时让黄泉轿先碰塔。';
    c.promo=d.advanced.finale.advice+'。'+d.advanced.finale.counter+'。';
  }
  if(d.advanced.bulwark){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts)+'。'+d.advanced.timing;
    c.signature=d.advanced.signature.desc;
    c.use='普通玄龟守住窄口，月轮站在后排。若敌人从两侧包夹，改让镜花灵减速，留 Q 护送撤离。';
    c.promo=d.advanced.bulwark.advice+'。'+d.advanced.bulwark.counter+'。';
  }
  if(d.advanced.swoop){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='让赤尾驳守点，毕方侧飞。优先烧连弩等对空战兵，空军单独无法占点。';
    c.promo=d.advanced.swoop.advice+'。'+d.advanced.swoop.counter+'。';
  }
  if(d.advanced.breach){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='让盾弩在前开视野。普攻与叩关拆塔，遇到贴身追兵可右键点名按 Q。';
    c.promo=d.advanced.breach.advice+'。'+d.advanced.breach.counter+'。';
  }
  if(d.advanced.pursuit){
    c.trait=d.trait;
    c.qDesc=d.skill.desc+' '+d.skill.timing;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='百目纸鸢越障探路，锁魂差上前占点。等敌军聚拢或自身受伤时用瞑目吸血。';
    c.promo=d.advanced.pursuit.advice+'。'+d.advanced.pursuit.counter+'。';
  }
  if(d.advanced.wake){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='让御剑客扛住第一轮。普通鲸贴近天女治疗，溅射前排。独自换线前，给地面部队留一名能接歌的战兵。';
    c.promo=d.advanced.wake.advice+'。'+d.advanced.wake.counter+'。';
  }
  if(d.advanced.thunder){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='先让普通夔牛在敌军分散前踏雷，豪彘和猎狼盯住同一名伤兵。普攻只打地面，踏雷能打空军。';
    c.promo=d.advanced.thunder.advice+'。'+d.advanced.thunder.counter+'。';
  }
  if(d.advanced.skyway){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='让斥候先破云，普通舟用流火补火引。二者均可延长横云，不叠加。';
    c.promo=d.advanced.skyway.advice+'。'+d.advanced.skyway.counter+'。';
  }
  if(d.advanced.convoy){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc;
    c.signature=d.advanced.signature.desc;
    c.use='普通兵先接敌，轿再撞塔或主城替同伴承受一击。撞楼不吸血。守方可选中塔，右键点名原目标。';
    c.promo=d.advanced.convoy.advice+'。对手可隔墙或定住一方拖过 6 秒。';
  }
  if(d.advanced.plume){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='镜花灵先减速，流星斩借势，普通战兵跟进合练。普攻与流星斩穿护体，不会替全队破除护体。';
    c.promo='靠近镜花灵或天女，点名她身边的敌人开飞花逐月。剑灵退后，同伴打地面战兵时能隔空追剑。敌人贴身、拉开距离或逼退接剑兵都能反制。';
  }
  if(d.advanced.lure){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='普通巫狐在豪彘和巴蛇旁开妖风。第一轮铺毒火，再让蚀骨强化主击。对机械保留普通形态即可。';
    c.promo='敌人抱团贴近时点名重击手。它和附近的非机械战友谁先普攻战兵，就让另一人挨打。预先分散或清掉毒火能化解。';
  }
  if(d.advanced.bar){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='陌刀卫背靠普通弩手或医官开定阵。首次命中活下来的近战兵可将其推开，给后排腾位置。';
    c.promo='让普通盾兵守住桥头另一端，两人横向合闸。后排被绕就折回，距离过远会断线。敌人停步射击或绕行能避开定身。';
  }
  if(d.advanced.forget){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='站在锁魂差后方。等普通伤兵的元素或精神积累达到两层，在第三次命中前给忘忧汤。';
    c.promo='先用吹灯或勾魄，再点名追击普通兵的非机械战兵。接灯者战技归还后再按 Q，敌方换打英雄或后撤时趁机收队。';
  }
  if(d.advanced.bolt){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='点名敌军纵队的前排，借中排把雷引到后排。留一名普通御剑客在鹿君和目标之间。';
    c.promo='抢点先让镜花灵减速，春雷点名接远雷。若后排遭到突袭，改点近敌原地惊蛰。看到敌方雷圈立刻散开。';
  }
  if(d.advanced.coil){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='先让巴蛇普攻上毒，绞住想撤的外圈敌兵，让豪彘和赤尾驳补刀。';
    c.promo='对中毒后排提早开吞象，横移接应兵调整方向。敌人有解毒或挡路前排时，留招等四成血以下再收。';
  }
  if(d.advanced.suture){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc;
    c.signature=d.advanced.signature.desc;
    c.use='医官站在前排后方，受击者不足半血先救急。若能再撑一击，等校尉举盾再用甘霖。';
    c.promo='校尉举盾后开回春，带针普攻可封脉。失去护体时让伤兵撤回复诊，对手能拉开等针失效。';
  }
  if(d.advanced.feast){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='锁魂差拦路，挑灯女压血。饿鬼对四成血以下战兵抢食，队友两秒内补刀也能让饿鬼回血。';
    c.promo='敌人残血时开饕餮，派用过战技的普通地面伤兵接食。敌人能踩碎魂食，落点太深就撤。机械免疫饕餮。';
  }
  if(d.advanced.rainbow){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='用剑罡撑过集火，御剑客贴住前排，月轮天女和镜花灵分开输出。';
    c.promo='点名有护体的战兵开 E，留在它 4.5 格内替普通兵挡刀。对手可改打剑仙、拉开或放技能。若已分散，留招收残。';
  }
  if(d.advanced.thorn){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='侧棘只打可见敌人。赤尾驳护住豪彘，等追兵一起进入 3.5 格再炸棘。';
    c.promo='右键点健康前排开 E，0.8 秒后让普通战兵接普攻主击，迸棘打身边两人。带刺者可以离群避开。';
  }
  if(d.advanced.ride){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='校尉护弩，白马绕侧。离上次普攻处 3.5 格蓄好冲阵，折返保留。留踏雪截住脱身的后排。';
    c.promo='追残与回马二选一。先踏雪，右键点健康战兵开 E，骑回普通弩手身边再放踏雪。对方可堵住回程或逼退接应兵。';
  }
  if(d.advanced.passage){
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc;
    c.signature=d.advanced.signature.desc;
    c.use='挑灯女消耗，锁魂差挡路。摆渡人普攻战兵维持血线，Q 救不足四成的队友。打建筑时借命失效。';
    c.promo='两名普通地面战兵能借道时，右键点空地穿过友军。已研饮魂，三成多血可先 Q 再 E，六成血先 E 再 Q。敌军可堵住出口再定身。';
  }
  if(d.advanced.moon){
    c.trait=d.trait;
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='普通月轮先点纵队后排，优先弹回己方一侧。精神普攻打不到机械和建筑，改用分光并补镜花灵。';
    c.promo='先打后排，1.5 秒内横移让回月经过前排和己方非英雄地面战兵。对手可横向分开，或逼月主退出 9 格。';
  }
  if(d.advanced.turn){
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='敌人还没跌破半血时用啮足带两名地面战兵切入。追残时再放则护住猎狼，远离队友就无法呼伴。';
    c.promo='先用争食收残，4 秒内回身打追兵，为豪彘解围。单路拆城或对方只有空军时可留席。对手可拉开追兵，或解定身再追。';
  }
  if(d.advanced.transfer){
    c.qDesc=d.skill.desc;
    c.eDesc=d.advanced.baseDesc+'　'+Affinity.describe(d.advanced.parts);
    c.signature=d.advanced.signature.desc;
    c.use='让傀儡伶借普通锁魂差或饿鬼群的位置牵魂。敌军解除减速可断丝，丧钟亮起时还能撤出散场范围。';
    c.promo='散场早开自保，丝亮或丧钟触发后再开可把自疗转给普通兵。前排只剩英雄或对手多为机械时，考虑让出席位。';
  }
  if(t)c.field='「'+t.name+'」'+t.desc+' 英雄阵亡则撤阵。<br>施放　'+t.advice+'。<br>应对　'+t.counter+'。';
}
assert.equal(cards.length,48);
for(const c of cards)assert.equal(art[c.i+c.k].length,2);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const inline=s=>esc(s).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\[([^\]]+)\]\(([^)]+)\)/g,(_,t,url)=>'<a href="'+(url===page?'#index':url.startsWith(page+'#unit')?url.slice(page.length):url)+'">'+t+'</a>');
function render(file,prefix,titleText){
const lines=read('docs/heroes/'+file).split(/\r?\n/);
let body='',toc='',sec=0,fence=String.fromCharCode(96).repeat(3);
for(let i=0;i<lines.length;i++){
 const line=lines[i].trim();
 if(!line)continue;
 const heading=line.match(/^(#{1,3}) (.+)$/);
 if(heading){
  const level=heading[1].length,tag='h'+level,id=prefix+sec++,title=inline(heading[2]);
  if(prefix==='ord'&&level===3){
   const c=cards.find(c=>title===c.race+'　'+c.path+' · '+c.call);
   if(c)links[c.call]=id;
  }
  body+='<'+tag+' id="'+id+'">'+title+'</'+tag+'>';
  toc+='<a class="'+(level===3?'sub':'')+'" href="#'+id+'">'+(level===1?titleText:title)+'</a>';
 }else if(line.startsWith('|')){
  let n=0;
  let style='';
  if(prefix==='ord'){
   if(line.includes('兵种与英雄'))style=' members';

   else if(line.includes('出手时机'))style=' rules';
  }
  body+='<div class="scroll'+style+'"><table>';
  do{
   const cells=lines[i].trim().slice(1,-1).split('|').map(s=>s.trim());
   if(n!==1){
    const tag=n?'td':'th';
    if(n===2)body+='</thead><tbody>';
    if(n===0)body+='<thead>';
    body+='<tr>'+cells.map((v,j)=>{
     const idx=prefix==='sec'&&j===1&&cells.length===7?cards.findIndex(c=>c.name===v):-1;
     const content=idx<0?inline(v):'<a href="#unit'+idx+'">'+inline(v)+'</a>';
     return '<'+tag+'>'+content+'</'+tag+'>';
    }).join('')+'</tr>';
   }
   n++;i++;
  }while(lines[i]?.startsWith('|'));
  i--;body+='</tbody></table></div>';
 }else if(line.startsWith(fence)){
  const code=[];
  while(++i<lines.length&&!lines[i].startsWith(fence))code.push(lines[i]);
  body+='<pre>'+esc(code.join('\n'))+'</pre>';
 }else if(line.startsWith('- ')){
  body+='<p class="bullet">'+inline(line.slice(2))+'</p>';
 }else{
  body+='<p>'+inline(line)+'</p>';
  if(prefix==='ord'&&line.includes('[技能速查]'))body+='<div id="orderMap"></div>';
 }
}
assert.equal((body.match(/href="#unit/g)||[]).length,48);
return {body,toc,sec};
}
const study=render('四族技能协同与战术评估.md','sec','技能配合');
study.body=study.body.replace('</h1>','</h1><p class="bullet">本章介绍四族的基本配合。技能卡中列出当前机制，英雄号令见 <a href="#ord0">号令与流派</a>。</p>');
const orders=render('英雄技能与号令更新.md','ord','号令总览');
assert.equal(Object.keys(links).length,8);
const json=x=>JSON.stringify(x).replaceAll('<','\\u003c');
const html=template.replace('__TOC__',()=>study.toc).replace('__ARTICLE__',()=>study.body)
 .replace('__ORDER_TOC__',()=>orders.toc).replace('__ORDER_BODY__',()=>orders.body)
 .replace('__ORDER_LINKS__',()=>json(links))
 .replace('__CARDS__',()=>json(cards)).replace('__PORTRAITS__',()=>json(art));
new vm.Script(html.split('<script>')[1].split('</script>')[0]);
fs.writeFileSync('docs/heroes/'+page,html);
console.log(page,study.sec+' tactical sections, '+orders.sec+' order sections, '+cards.length+' units.');
