// 九州·争鸣 · 异闻录。种族拥有独立的生产路线。费用依次为金矿、灵木、族属资源。
(() => {
  'use strict';
  const desc = {
    guard:(r,p,d)=>'自身减伤 '+Math.round(p*100)+'%，持续 '+d+' 秒。',
    shot:(r,p)=>r+' 格内优先命中指定攻击目标，否则选最近敌人。伤害 '+p+'，对建筑减半。',
    blast:(r,p,d,spread)=>r+' 格内优先命中指定攻击目标，否则选最近敌人。波及周围 '+spread+' 格，伤害 '+p+'，对建筑减半。',
    heal:(r,p)=>'为自身及 '+r+' 格内友军恢复 '+p+' 点生命，建筑除外。',
    fury:(r,p,d)=>'自身及 '+r+' 格内友军攻速提高 '+Math.round(p*100)+'%，持续 '+d+' 秒。',
    storm:(r,p)=>'震击周围 '+r+' 格内敌军，造成 '+p+' 点伤害，建筑除外。',
    drain:(r,p)=>'汲取 '+r+' 格内敌军各 '+p+' 点生命，伤害总量的 60% 转为自身生命。',
    snare:(r,p,d)=>'周围 '+r+' 格敌军受 '+p+' 点伤害，移动减速 30%，持续 '+d+' 秒。',
    mend:(r,p)=>'修复周围 '+r+' 格内己方建筑，各恢复 '+p+' 点耐久。',
    aegis:(r,p,d)=>'自身及 '+r+' 格内友军减伤 '+Math.round(p*100)+'%，持续 '+d+' 秒。',
    execute:(r,p)=>'对 '+r+' 格内生命比例最低的敌军造成 '+p+' 点伤害，低于四成生命时翻倍。',
    shatter:(r,p)=>r+' 格内优先攻击建筑，伤害 '+p+'，无建筑时打部队，伤害减半。同类优先指定攻击目标，否则选最近者。',
    chain:(r,p)=>r+' 格内优先命中指定攻击目标，否则选最近敌人。伤害 '+p+'，向目标 3 格内另两敌各弹射半伤，对建筑再减半。'
  };
  const skill=(name,kind,cd,radius,power,duration=0,spread=kind==='chain'?3:0)=>
    ({kind,name,cd,radius,power,duration,spread,desc:desc[kind](radius,power,duration,spread)});
  // Unit stat line: time, HP, damage, range, period, speed, population, anti-air, body radius.
  function u(name,style,attack,trait,cost,stats,skill,advanced,requires=[]){
    const [time,hp,damage,range,period,speed,pop,aa,bodyRadius]=stats;
    return {name,style,attack,trait,desc:style+'。'+trait,cost,time,hp,damage,range,period,speed,pop,bodyRadius,antiAir:!!aa,skill,advanced,requires,trains:[],building:false};
  }
  // Buildings have their own production lists, costs, durability and optional defenses.
  function b(name,style,trait,cost,time,hp,requires=[],trains=[],supply=0,weapon=[]){
    const [attack='',damage=0,range=0,period=1]=weapon;
    return {name,style,trait,desc:trait,cost,time,hp,requires,trains,supply,attack,damage,range,period,
      antiAir:damage>0,building:true,air:false,speed:0,pop:0};
  }
  const races=[
    {
      name:'人族',title:'天衡王朝',resource:'民望',motto:'九鼎镇河山，百工筑长城',
      desc:'盾阵掩护连弩，云舟横渡，机关车破城。',
      lore:'天河倒灌，墨工将城池铆上木鸢。凡人随城迁徙，落地便立九鼎，鼎火不灭，百工不散。',
      bonus:'每趟交付额外获得 1 民望。',trait:'百工同作',rule:'工人建造和修缮效率提高 25%。',
      plan:'让玄盾校尉成对站在桥头，后排连弩集火。造杏林苑后开船坞，转攻城或空袭。',
      defs:{
        worker:u('墨工','百工巧锤','hammer','背负机匣，兼任采集和修缮。可抢修受袭的城关。',[45,0,0],[8,74,5,1,1.35,2.1,1,0,0.23],
          skill('补阙','mend',26,3,55),skill('重筑山河','mend',48,6,160)),
        melee:u('玄盾校尉','并盾成墙','wall','与另一名校尉相距 2.4 格以内时，自身减伤 20%。',[70,0,0],[10,155,14,1.4,1.12,2.35,1,0,0.29],
          skill('抱盾','guard',21,0,.5,4),skill('八门金锁','aegis',37,3.4,.36,5)),
        ranged:u('神机连弩手','双矢齐发','volley','两道弩光合计一次伤害，可对空。依托盾阵集中火力。',[65,25,0],[10,97,15,6.8,1.49,2.02,1,1,0.26],
          skill('点星','shot',17,7.6,26),skill('千机齐鸣','chain',32,8.1,52)),
        heavy:u('破城机','抛石破垒','siege','对建筑增伤 80%，对落点周围 2.1 格的其他敌军单位造成 32% 溅射。普攻无法对空。',[145,70,22],[22,225,38,8.85,3.2,1.1,3,0,0.46],
          skill('叩关','shatter',25,9.45,102),skill('陨铁天降','blast',39,10,70,0,2.65)),
        mage:u('丹青医官','药墨生春','balm','每次普攻为身边 3.5 格内受伤最重的友军恢复 6 点生命。',[100,30,25],[15,108,11,5.05,1.42,2.28,2,1,0.33],
          skill('甘霖','heal',20,4.8,22),skill('山河回春','heal',37,5.8,52)),
        flyer:u('云楼舟','舷侧箭雨','rain','浮空战船向目标周围 2.55 格的两名敌人追加 35% 伤害。',[155,65,38],[21,225,19,5.25,1.55,1.84,3,1,0.44],
          skill('流火','blast',22,6.1,24,0,1.7),skill('飞阁凌空','shatter',36,7.2,132)),
        vanguard:u('白马义从','疾驰冲阵','lance','至少 2.5 秒未攻击，下一击伤害提高 50%。适合追击散兵。',[105,25,16],[14,171,18,1.45,1.25,3.95,1,0,0.37],
          skill('踏雪','snare',23,2.4,24,3),skill('破军追风','execute',32,3,58),['temple']),
        sage:u('司天令','星盘落子','comet','以浑天盘引落星火，周围 2 格敌人承受 40% 溅射。',[170,40,55],[23,133,26,6.2,1.96,1.48,3,1,0.37],
          skill('星陨','blast',25,6.95,36,0,2.25),skill('改天换斗','fury',41,4.4,.44,6)),
        base:b('九鼎皇城','鼎镇九州','训练墨工，提供 12 人口，连弩守城。失守即败。',[0,0,0],0,3450,[],['worker'],12,['volley',24,6.7,1.1]),
        house:b('井田庄','屯田聚粮','开田安民，增加 8 人口。',[40,60,0],10,530,[],[],8),
        barracks:b('玄甲营','军阵教场','训练盾兵和连弩手。建成杏林苑后可招募白马义从。',[125,90,0],18,1150,[],['melee','ranged','vanguard']),
        temple:b('杏林苑','医马济军','招募丹青医官，解锁白马义从与天工船坞。',[128,90,0],17,910,['barracks'],['mage']),
        roost:b('天工船坞','机关营造','组装破城机与云楼舟，解锁钦天监。',[155,98,27],20,1180,['temple'],['heavy','flyer']),
        tower:b('连弩关','守隘双弩','对空对地，射程 7.8 格。适合封锁桥头。',[100,90,0],14,860,['barracks'],[],0,['volley',27,7.8,1.15]),
        relic:b('钦天监','推演星历','全境训练速度提高 18%，同类不叠加。可招募司天令。',[155,80,35],24,1100,['roost'],['sage'])
      }
    },
    {
      name:'妖族',title:'大荒兽庭',resource:'血气',motto:'山移夔鼓动，日落毕方啼',
      desc:'猛兽飞扑，毒焰追猎，负伤后越跑越快。',
      lore:'夔鼓声传出焦土，山中百兽从远古石卵中苏醒。兽庭没有城墙，巢穴、菌伞与燃烧的兽骨沿着迁徙的足迹生长。',
      bonus:'全军合计每普攻 3 次获得 1 血气。',trait:'困兽之疾',rule:'战斗单位生命不足一半时，移速提高 20%。',
      plan:'用驳群追咬远程，豪彘封空。先开赤羽崖可抢空权，先点祭火则能以夔牛破阵。',
      defs:{
        worker:u('穿山甲','掘土利爪','claw','短腿鳞兽，用前爪掘矿，遇袭可卷甲自保。',[45,0,0],[8,83,6,1,1.3,2,1,0,0.24],
          skill('卷鳞','guard',22,0,.65,4),skill('裂土','snare',34,3,31,4)),
        melee:u('赤尾驳','蓄势飞扑','pounce','至少 2.5 秒未攻击，下一击增伤 65%。高速追击落单目标。',[67,0,0],[9,162,15,1.2,1.12,3.55,1,0,0.27],
          skill('裂喉','execute',22,1.8,27),skill('啸聚','fury',36,3.3,.38,5)),
        ranged:u('棘背豪彘','飞棘散射','spine','主棘可对空，另有两根侧棘刺向 2.45 格内的目标，各造成 28% 伤害。',[65,23,0],[11,115,13,5.35,1.22,2.54,1,1,0.29],
          skill('炸棘','storm',19,3.5,32),skill('万刺攒身','blast',34,6.35,42,0,1.85)),
        heavy:u('撼地夔牛','独足震地','quake','每次落足震伤 1.95 格内其他地面敌人，造成 45% 溅射。',[135,36,23],[18,320,31,1.75,1.6,1.88,2,0,0.43],
          skill('踏雷','storm',21,3,32),skill('大荒鸣震','snare',36,4.55,43,5)),
        mage:u('九尾巫狐','狐火缠身','foxfire','狐火持续 3 秒，每秒灼烧 3 点生命，重复命中刷新。',[108,27,26],[16,117,13,5.55,1.48,2.55,2,1,0.32],
          skill('妖风','fury',21,4.45,.34,5),skill('九尾惑心','drain',39,4.35,40)),
        flyer:u('毕方','掠火焚林','flame','独足火鸟越岭而过，命中敌军后持续灼烧 3 秒，每秒 3 点。',[138,46,36],[19,173,18,4.55,1.45,3.58,2,1,0.34],
          skill('焚羽','blast',23,5.1,23,0,1.45),skill('赤天流焰','chain',35,6.4,46)),
        vanguard:u('毒沼巴蛇','蛇毒侵蚀','venom','贴地游走，以毒液腐蚀地面敌军 3 秒，每秒 5 点，重复命中刷新。',[90,26,13],[13,149,11,3.7,1.18,3.04,1,0,0.27],
          skill('绞缠','snare',19,3.65,17,4),skill('吞象','execute',34,4.1,63)),
        sage:u('熔山猿','熔岩掷山','boulder','掷出熔岩巨岩，对建筑增伤 60%，对 2.15 格内其他敌军单位造成 30% 溅射。',[177,50,52],[25,345,38,6.3,2.26,1.39,3,0,0.45],
          skill('赤岩击','shatter',23,7.3,90),skill('焚天煮海','storm',39,4.85,67)),
        base:b('万兽窟','巨兽遗骨','孵育穿山甲，提供 12 人口。地震波可击落来敌。',[0,0,0],0,3180,[],['worker'],12,['quake',21,6.15,1.18]),
        house:b('菌苔巢','孢床繁生','菌床孵化迅速，每座增加 8 人口。',[35,52,0],8,455,[],[],8),
        barracks:b('裂牙谷','争食猎场','唤来赤尾驳、棘背豪彘。通往祭火与赤羽两条路线。',[110,82,0],14,1020,[],['melee','ranged']),
        temple:b('祀火台','血祭先祖','引来九尾巫狐与撼地夔牛，解锁夔鼓阵。',[137,90,8],19,935,['barracks'],['mage','heavy']),
        roost:b('赤羽崖','岩栖两脉','从峭壁唤来毕方，从岩隙引出毒沼巴蛇。可以先于祀火台建造。',[151,95,24],19,920,['barracks'],['flyer','vanguard']),
        tower:b('棘骨林','逆刺猎场','向 7.1 格内的空地敌人散射尖刺，可同时击中三个目标。',[107,86,0],13,735,['barracks'],[],0,['spine',20,7.1,1.18]),
        relic:b('夔鼓阵','兽王战鼓','6 格内友军攻速提高 20%，同类不叠加。可唤醒熔山猿。',[150,86,31],21,1030,['temple'],['sage'])
      }
    },

    {
      name:'灵族',title:'昆仑悬圃',resource:'灵蕴',motto:'山浮云海外，月落洗剑池',
      desc:'月轮弹射，雷光连锁，退回仙山休养再战。',
      lore:'昆仑在一场大梦里离开了地面。天女以月为镜，鹿群踏响古树，苍鲸载着断裂的群峰溯星河而上。',
      bonus:'每秒自然凝聚 1 灵蕴。',trait:'餐霞饮露',rule:'单位连续 5 秒未受伤后，每秒恢复 2 点生命。',
      plan:'用玄龟接敌，月轮和鹿群惩罚扎堆的对手。镜花灵拖慢追兵，受损单位退回周天仪休养。',
      defs:{
        worker:u('莲灯灵','露珠凝光','petal','吸纳地脉的活莲灯，轻盈而脆弱。',[45,0,0],[8,63,5,1.6,1.3,2.23,1,0,0.22],
          skill('含苞','heal',22,2.6,20),skill('莲华结界','aegis',37,3.3,.35,5)),
        melee:u('御剑客','剑气透甲','blade','贴地御剑，削弱目标四分之一的护体减伤效果。',[68,0,4],[10,141,17,1.65,1.18,2.78,1,0,0.26],
          skill('剑罡','guard',22,0,.54,4),skill('长虹贯日','execute',32,3.5,51)),
        ranged:u('月轮天女','弦月折返','moon','月轮命中后飞向 2.7 格内另一敌人，造成 45% 伤害。',[70,24,4],[12,86,14,6.35,1.57,2.15,1,1,0.25],
          skill('分光','chain',22,7,17),skill('天河倾落','blast',36,7.4,45,0,1.85)),
        heavy:u('负岳玄龟','山岳甲胄','shell','背负仙山，常驻 25% 减伤。缓慢推进，为脆弱的同伴挡住冲锋。',[135,42,18],[18,284,22,1.7,1.56,1.83,2,0,0.44],
          skill('不动如山','aegis',23,3.35,.23,4),skill('地脉回响','storm',34,3.8,61)),
        mage:u('雷音鹿','鹿角连雷','lightning','角间雷光跃向目标周围 2.95 格内的两名敌人，分别造成 35% 伤害。',[110,35,27],[16,112,16,4.95,1.64,2.32,2,1,0.34],
          skill('春雷','chain',22,5.6,26),skill('惊蛰','snare',38,4.8,38,4)),
        flyer:u('云海鲸','云潮漫卷','tide','云鲸掀起灵潮，波及目标周围 2.3 格的敌军，造成 35% 溅射。',[170,58,45],[23,253,25,5.35,1.98,2.08,3,1,0.45],
          skill('鲸歌','heal',24,4.2,23),skill('天海倒悬','blast',41,5.8,61,0,2.4)),
        vanguard:u('镜花灵','镜中迟影','prism','镜光牵制空地单位，使其移速下降 30%，持续 2 秒。普攻主击对机械和建筑增伤 35%。',[90,28,20],[12,98,14,5.85,1.29,2.68,1,1,0.25],
          skill('镜锁','snare',19,4.3,14,4),skill('水月重华','heal',34,4.9,40)),
        sage:u('太虚剑阵','一气化千锋','swords','普攻主击对建筑增伤 45%。剑阵分出三柄飞剑，追加攻击 2.85 格内三名敌人，各造成 25% 伤害。',[165,36,62],[21,170,26,7.4,1.72,1.7,3,1,0.39],
          skill('剑雨','blast',24,7.75,31,0,1.65),skill('万剑归一','shatter',35,8.05,145),['roost']),
        base:b('悬圃仙山','昆仑行宫','孕育莲灯灵，提供 12 人口。月芒在敌群间折返。',[0,0,0],0,3040,[],['worker'],12,['moon',22,6.8,1.22]),
        house:b('露华莲池','凝露成灵','莲池为仙灵提供 8 人口，灵蕴取代部分木材。',[36,37,7],11,460,[],[],8),
        barracks:b('洗剑岩','剑池映月','引渡御剑客、月轮天女。可分路建造鸣雷古树或周天仪。',[126,80,8],17,1060,[],['melee','ranged']),
        temple:b('鸣雷古树','鹿鸣通灵','召来雷音鹿、镜花灵，解锁星海天门。',[136,90,14],18,945,['barracks'],['mage','vanguard']),
        roost:b('星海天门','银河渡口','引渡云海鲸，使周天仪能够凝聚太虚剑阵。',[135,83,35],21,1050,['temple'],['flyer']),
        tower:b('照月镜','寒光定身','镜光照射 7.55 格内的空地目标，使其移速降低 30%。',[107,74,10],15,675,['barracks'],[],0,['prism',20,7.55,1.1]),
        relic:b('周天仪','灵气回环','6 格内友军每秒恢复 4 点生命。凝聚负岳玄龟与太虚剑阵。',[148,100,18],21,1070,['barracks'],['heavy','sage'])
      }
    },
    {
      name:'鬼族',title:'酆都夜市',resource:'魂火',motto:'纸灯照长街，百鬼过忘川',
      desc:'纸人结队，锁魂留敌，黄泉轿以战养战。',
      lore:'每逢大雾，酆都的铺子就会开门。纸马迎亲，红轿过桥，判官将仙凡两界欠下的旧账逐笔勾销。',
      bonus:'每次击杀获得 8 魂火。',trait:'借命还阳',rule:'战斗单位完成击杀时，自己恢复 12 点生命。',
      plan:'先用锁魂差与饿鬼围猎，再以轮回井回收阵亡的魂火。用黄泉轿贴近建筑，判官专收残敌。',
      defs:{
        worker:u('纸扎小厮','折纸轻身','paper','从纸铺走出的轻薄仆役，征召花费低，折损后易补充。',[39,0,0],[8,60,5,1,1.4,2.15,1,0,0.22],
          skill('纸遁','guard',23,0,.71,3),skill('借纸还魂','mend',38,4,100)),
        melee:u('锁魂差','拘魂铁索','chain','锁链触及 2 格内地面目标，使其减速 30%，持续 2 秒。',[65,0,0],[10,151,13,2,1.06,2.4,1,0,0.28],
          skill('勾魄','drain',21,3.15,31),skill('幽都禁足','snare',33,4.5,36,5)),
        ranged:u('挑灯女','灯火索命','lantern','纸灯射出幽焰，命中部队时按主击实际伤害的 22% 回复自身生命，攻击建筑不吸取。',[72,25,0],[12,91,16,6.1,1.52,2.05,1,1,0.26],
          skill('吹灯','shot',19,6.75,33),skill('长街引魂','drain',35,4.85,38)),
        heavy:u('黄泉轿','红轿夜行','procession','撞击建筑时增伤 60%，仅对部队的主击按实际伤害的 22% 回复自身生命。落点 1.6 格内其他敌方部队受到 28% 溅射。',[121,47,21],[19,292,27,1.7,1.51,1.96,2,0,0.42],
          skill('撞煞','shatter',23,3.25,88),skill('百鬼抬轿','fury',39,4.8,.5,6)),
        mage:u('忘川婆','忘川迷雾','mist','碗中汤雾令敌军移动减速 30%，持续 2 秒。',[97,30,22],[15,105,15,5.1,1.46,2.11,2,1,0.34],
          skill('忘忧汤','heal',22,4.6,22),skill('断前尘','chain',35,6.1,51)),
        flyer:u('百目纸鸢','百目噬光','eyes','诡眼俯瞰战场，汲取对部队主击实际伤害的 22% 恢复生命，攻击建筑不吸取。',[126,41,30],[17,158,17,4.2,1.23,3.36,2,1,0.33],
          skill('瞑目','drain',22,4.65,24),skill('纸鸢索魂','execute',35,6.35,63)),
        vanguard:u('饿鬼群','群鬼分食','swarm','一群小鬼共用一条生命，攻击生命值低于一半的目标时增伤 30%。',[58,10,8],[9,119,11,1.15,.85,3.62,1,0,0.25],
          skill('抢食','execute',19,1.9,26),skill('饕餮','drain',32,3.6,40)),
        sage:u('判官','朱笔勾销','verdict','攻击不足 35% 生命的目标时，伤害提高 60%。用点卯优先点杀残敌。',[148,42,46],[21,166,24,7.35,1.7,1.68,3,1,0.37],
          skill('点卯','execute',21,8.35,42),skill('生死簿','execute',38,8.8,90)),
        base:b('鬼门关','阴阳分界','扎制纸扎小厮，提供 12 人口。幽火汲取来敌生命。',[0,0,0],0,3110,[],['worker'],12,['lantern',21,6.65,1.18]),
        house:b('纸人坊','折纸为兵','一夜扎就满街纸人，每座增加 8 人口。',[35,48,0],9,405,[],[],8),
        barracks:b('阴兵冢','开冢点兵','引出锁魂差、挑灯女、饿鬼群。无需其他建筑即可围猎。',[110,76,0],16,990,[],['melee','ranged','vanguard']),
        temple:b('奈何桥','孟婆熬汤','迎接忘川婆，连通轮回井。',[116,89,6],17,845,['barracks'],['mage']),
        roost:b('招魂幡','借风引魂','放飞百目纸鸢，跳过奈何桥即可抢先对空。',[133,94,23],18,875,['barracks'],['flyer']),
        tower:b('孽镜台','镜中锁链','锁链牵制 7.45 格内的空地敌军，使其减速 30%。',[94,79,0],14,683,['barracks'],[],0,['chain',22,7.45,1.22]),
        relic:b('轮回井','魂归故里','每有己方单位阵亡，额外获得 6 魂火。迎来黄泉轿与判官。',[139,91,26],19,978,['temple'],['heavy','sage'])
      }
    }
  ];
  // Each path has a mid-game school, its two units and two research tiers.
  // Both initiations can coexist. Only one school can claim mastery.
  const study=(name,desc,cost,time)=>({name,desc,cost,time});
  function school(index,branch,name,desc,building,levels,first,second,air=[]){
    const race=races[index],defs=race.defs;
    const pair=branch==='forge'?['warden','titan']:['seeker','avatar'];
    (race.paths??={})[branch]={name,desc,levels};
    defs[branch]=building;
    building.trains=pair;
    defs[pair[0]]=first;
    defs[pair[1]]=second;
    second.tech=[branch,1];
    for(const type of air)defs[type].air=true;
  }
  school(0,'forge','铁壁','双盾护弩，接陌刀卫挡突进。受伤后先抱盾再甘霖，趁反击窗口推机关人。遇空袭补风筝斥候。',
    b('神枢工坊','列阵攻城','训练陌刀卫和镇岳机关人，研习铁壁。',[128,77,14],16,1070,['temple']),[
      study('明光甲','地面近战兵受到的所有伤害降低 15%。',[96,45,20],14),
      study('连营拔寨','距其他地面近战兵 2.8 格内的作战单位减伤 12%。地面部队普攻主击对建筑增伤 35%。',[165,72,42],21)
    ],
    u('陌刀卫','横刀拒马','h_warden','对地面近战兵增伤 45%，命中后使其减速 30%，持续 2 秒。',[103,24,10],[13,212,20,2,1.32,2.08,2,0,0.37],
      skill('定阵','guard',18,0,.42,5),skill('封关','snare',31,3.5,40,5)),
    u('镇岳机关人','铁臂撼城','h_titan','对建筑增伤 90%，冲击同时造成 2.1 格内 40% 地面部队溅射。',[205,76,40],[23,442,36,1.82,1.87,1.38,4,0,0.49],
      skill('凿山','shatter',19,3.2,120),skill('千钧坠','storm',32,4.3,68)));
  school(0,'shrine','天巡','弩手护矿，云楼舟侧击。先用破云点名，再让空军集火。遇密集对空，留斥候改推地面。',
    b('御风台','乘风远探','训练风筝斥候和应龙飞舰，研习天巡。',[125,74,18],16,890,['roost']),[
      study('鹰目','远程兵与空军视野增加 2 格。作战单位普攻主击对空增伤 28%。',[90,46,22],13),
      study('云中城','空军攻速提高 25%，普攻主击对建筑增伤 45%。',[155,71,45],20)
    ],
    u('风筝斥候','凌空追影','h_seeker','基础视野 13 格，普攻对空增伤 70%，适合探路与截击。',[105,34,23],[14,132,14,5.85,1.17,3.62,2,1,0.33],
      skill('破云','shot',16,6.8,29),skill('风雷引','chain',32,7.3,60)),
    u('应龙飞舰','龙口倾火','h_avatar','普攻只能对地。对建筑增伤 55%，对落点 2.5 格内其他地面部队造成 55% 溅射。',[215,80,52],[24,310,39,7.2,2.5,1.52,4,0,0.49],
      skill('落火','blast',20,8.1,40,0,2.35),skill('龙息焚城','shatter',35,8.35,175)),['seeker','avatar']);
  school(1,'forge','血猎','豪彘打散血线，赤尾驳扑击。啮足追残兵赢护体，天狗压制治疗。敌人抱团可转蛮荒。',
    b('月嚎穴','月下群猎','唤来双首猎狼和吞日天狗，研习血猎。',[115,70,19],15,920,['temple']),[
      study('嗅血','作战单位普攻主击对生命不足一半的敌军单位增伤 24%。',[85,43,21],13),
      study('群猎宴','作战单位击杀敌军单位时，自身及周围 4 格内的作战单位各回复 23 点生命。',[150,60,47],20)
    ],
    u('双首猎狼','闻血合噬','b_warden','攻击受伤的敌军单位增伤 35%。高速追猎，适合追击溃兵。',[101,16,19],[12,200,19,1.45,1.02,4.12,2,0,0.35],
      skill('啮足','snare',17,2.5,21,3),skill('争食','execute',29,3,63)),
    u('吞日天狗','啖灵灭术','b_titan','命中敌方单位使其 2 秒内无法施法，对术士、精锐法师和英雄增伤 45%。',[196,48,49],[22,432,42,1.95,1.42,2.88,4,0,0.46],
      skill('吞日','drain',22,3.6,32),skill('天狗啸','fury',33,4.7,.49,6)));
  school(1,'shrine','蛮荒','巴蛇封路，鸣砂蝎穿心留人，相柳接蛇瘴。敌军分散就转猎狼，追击中毒的残兵。',
    b('祖骨山','骨海生瘴','唤来鸣砂蝎和九首相柳，研习蛮荒。',[128,68,20],16,1020,['roost']),[
      study('蚀骨','作战单位普攻主击对已中毒、灼烧或减速的敌人增伤 23%。',[94,39,24],14),
      study('瘴潮','巴蛇、巫狐、毕方和相柳普攻部队时，毒火传给目标 2.5 格内至多两名额外敌军，持续 3 秒。',[162,65,44],21)
    ],
    u('鸣砂蝎','飞砂缚足','b_seeker','从远处抛砂，命中的空地部队减速 30%，持续 3 秒。',[112,30,18],[15,155,17,7.75,1.53,1.7,2,1,0.35],
      skill('穿心','shot',18,8.25,34),skill('葬沙','blast',34,8.6,56,0,2.1)),
    u('九首相柳','九吻流毒','b_avatar','向目标 3.1 格内另两敌各追加 30% 伤害。所有命中部队中毒 3 秒，每秒损失 5 点生命。',[206,60,50],[23,350,31,5.85,1.88,1.62,4,1,0.48],
      skill('蛇瘴','blast',22,6.4,35,0,2.15),skill('洪荒毒雨','snare',37,6.1,47,5)));
  school(2,'forge','剑宗','玄龟接敌，镜花灵减速，剑魄接流星斩破盾。退回金身法相身边重整，再次突进。',
    b('铸剑天池','剑心初铸','凝聚剑魄和金身法相，研习剑宗。',[120,70,18],16,993,['temple']),[
      study('护心剑气','地面近战兵连续 4 秒未受伤后，下一次受击减伤 65%。',[88,43,24],13),
      study('剑意长生','地面近战兵每次普攻命中使自身战技冷却减少 2 秒、英雄技冷却减少 1 秒。',[161,60,48],20)
    ],
    u('剑魄','逐影分光','s_warden','迅疾突进，攻击无视目标由战技或英雄技提供的护体减伤。',[100,20,16],[12,164,18,1.6,.93,3.78,2,0,0.33],
      skill('流星斩','shot',15,3.6,35),skill('飞花逐月','chain',28,4.2,64)),
    u('金身法相','莲台护众','s_titan','每次普攻使自身和 2.8 格内生命比例最低的另一友军单位减伤 25%，持续 2 秒。',[208,58,51],[23,441,32,1.95,1.52,1.86,4,0,0.47],
      skill('慈航','heal',21,4.25,26),skill('不坏金身','aegis',37,5.15,.46,5)));
  school(2,'shrine','星宗','月轮和雷鹿交替弹射。受伤后用安魂曲护阵回转战技，再由鲲鹏压阵。对机械补剑魄。',
    b('观星阙','星河织梦','引渡织梦蝶和烛夜鲲鹏，研习星宗。',[115,70,22],16,879,['roost']),[
      study('斗转','远程兵与空军战技冷却缩短 22%。',[88,41,27],14),
      study('群星共振','作战单位普攻产生的弹射、分击和溅射伤害提高 65%。',[157,64,52],22)
    ],
    u('织梦蝶','入梦回春','s_seeker','普攻时为自身及 4 格内生命比例最低的另两名受伤友军单位各回复 8 点生命。',[114,32,24],[15,120,12,5.15,1.33,3.12,2,1,0.32],
      skill('安魂曲','aegis',23,4.3,.24,5),skill('庄周梦','heal',36,5.35,56)),
    u('烛夜鲲鹏','星雷横空','s_avatar','雷光从目标跃向其 3.75 格内至多三敌，各造成 42% 伤害。',[212,61,58],[25,292,32,6.1,1.86,2.28,4,1,0.46],
      skill('星火','chain',22,6.85,39),skill('烛照九天','blast',37,7.55,69,0,2.15)),['seeker','avatar']);
  school(3,'forge','冥契','锁魂差留人，饿鬼群卡路。傀儡伶在前排身后接牵魂，巨傀断后。敌方不接战就转灯渡。',
    b('白骨戏台','白骨登台','扎制傀儡伶和无面巨傀，研习冥契。',[114,72,17],15,935,['temple']),[
      study('丧钟','作战单位阵亡时，对 2.4 格内最近的至多 4 名敌方部队各造成 17 点伤害。',[90,40,23],13),
      study('薪尽火传','作战单位阵亡时，4 格内最近的至多 4 名友方战兵获得 5 秒攻速加成。地面近战提高 38%，其余提高 18%，同类不叠加。',[151,66,45],19)
    ],
    u('傀儡伶','牵丝乱拍','g_warden','命中使敌方单位攻速降低 25%，持续 3 秒。研习丧钟后，4 格内己方战兵阵亡时，牵魂冷却减少 5 秒。',[105,25,15],[14,148,15,5.25,1.24,2.57,2,1,0.33],
      skill('牵魂','snare',20,4.25,18,4),skill('散场','drain',33,5.1,38)),
    u('无面巨傀','碎骨谢幕','g_titan','阵亡时骨片飞散，对 3 格内所有敌军单位造成 81 点伤害，能与丧钟叠加。',[181,48,39],[21,410,36,1.85,1.56,1.72,4,0,0.49],
      skill('开锣','storm',21,3.35,36),skill('末场','shatter',33,4.05,155)));
  school(3,'shrine','灯渡','挑灯女消耗，忘川婆掩护撤退。摆渡人救下残兵，夜游神用拘魄连斩。遇爆发补冥契前排。',
    b('引魂渡','灯引夜航','迎来冥河摆渡人和夜游神，研习灯渡。',[116,67,21],16,850,['roost']),[
      study('饮魂','作战单位普攻部队时回复主击实际伤害的 14%，可与兵种自身吸取叠加。对建筑无效。',[91,41,23],14),
      study('催命灯','作战单位普攻主击对不足四成生命的敌军单位增伤 42%，对建筑无效。',[159,69,43],20)
    ],
    u('冥河摆渡人','借命渡人','g_seeker','将对部队主击实际伤害的 70% 转为治疗，给予 4 格内生命比例最低的受伤友军单位，可选自身。对建筑无效。',[116,29,22],[15,139,18,4.45,1.46,2.47,2,1,0.35],
      skill('渡魂','heal',20,4.55,17),skill('忘川夜渡','aegis',34,5.2,.36,6)),
    u('夜游神','夜巡勾魂','g_avatar','攻击生命不足一半的敌军单位增伤 60%。击杀单位后立即重置战技冷却。',[195,64,52],[23,256,30,5.6,1.47,3.52,4,1,0.42],
      skill('拘魄','execute',19,6.35,39),skill('鬼市巡更','chain',34,6.9,59)),['avatar']);
  // Follow-ups are part of the skill, so manual orders, autocast and bots
  // share targeting, cooldowns and the same in-game description.
  function follow(race,role,id,label,desc){
    const s=races[race].defs[role].skill;
    s.combo=id;s.followUp=label;s.desc+=desc;
    if(id==='beacon')s.desc=s.desc.replace('否则选最近敌人','否则先选未标记部队，再选最近敌人');
    if(id==='cross')s.desc=s.desc.replace('否则选最近敌人','否则先选减速或护体中的部队，再选最近敌人');
  }
  follow(0,'mage','riposte','并盾反击','受治疗且正有护体的作战单位，下次普攻提前最多 0.6 秒。');
  follow(0,'seeker','beacon','破云引航','标记敌方部队 4 秒。己方空军普攻主击和伤害战技对标记目标增伤 35%，重复标记只刷新时间。');
  follow(1,'warden','hunt','追猎','命中施法前生命不足一半的部队时，自身获得 25% 护体，持续 3 秒。');
  follow(1,'seeker','sand','流砂','使命中的部队移速降低 30%，持续 3 秒，对机械也有效。');
  follow(1,'avatar','venom','毒沼伏击','使命中的部队中毒 3 秒，每秒 5 点水元素伤害。对已减速部队，本次直接伤害提高 40%。');
  follow(2,'warden','cross','借势破阵','无视护体。命中已减速或有护体的部队时，自身获得 35% 护体，持续 3 秒，并立即可以普攻。');
  follow(2,'seeker','dream','回梦','获得护体的受伤远程兵与空军战技冷却减少 3 秒，织梦蝶除外。');
  follow(3,'seeker','ferry','渡魂救急','施法前生命不足四成的目标额外恢复 18 点生命。');
  races[0].defs.seeker.skill.timing='先按指定目标施放，否则优先标记尚未被标记的部队。';
  races[2].defs.warden.skill.timing='先按指定目标施放，否则优先命中有护体或已减速的部队。';
  races[1].defs.warden.skill.timing='减速将结束、尚未减速，或有目标生命不足一半时施放。';
  races[3].defs.seeker.skill.timing='范围内有目标生命不足 40%，或至少两名友军各损失 12 点生命。';
  // Circular splash and capped secondary hits share data with the UI and bots.
  const splashes={siege:[2.1,.32],comet:[2,.4],quake:[1.95,.45],
    boulder:[2.15,.3],tide:[2.3,.35],h_titan:[2.1,.4],h_avatar:[2.5,.55],procession:[1.6,.28]};
  const volleys={rain:[2.55,.35,2],spine:[2.45,.28,2],moon:[2.7,.45,1],
    lightning:[2.95,.35,2],swords:[2.85,.25,3],b_avatar:[3.1,.3,2],s_avatar:[3.75,.42,3]};
  const depots=['驿仓','藏粮洞','纳宝台','寄魂栈'];
  for(const [i,race] of races.entries()){
    const defs=race.defs;
    defs.depot=b(depots[i],'分矿前哨','提供 9 格视野。工人自动向就近可达的前哨或主城交付金矿、灵木和地脉。',[80,60,0],14,760,['barracks']);
    for(const [type,d] of Object.entries(defs)){
      if(!d.building){
        d.air=!!d.air||type==='flyer';
        d.reachClass=d.range<=2?'近战':d.range<6?'中程':d.range<8?'远程':'超远程';
        d.bodyClass=d.bodyRadius<=.3?'小型':d.bodyRadius<.42?'中型':'大型';
        d.splash=splashes[d.attack];
        d.volley=volleys[d.attack];
        d.pattern=d.splash?'溅射':d.volley?(['moon','lightning','s_avatar'].includes(d.attack)?'弹射':'分击'):'单点';
        d.from=Object.keys(defs).find(k=>defs[k].trains.includes(type));
      }else if(d.attack==='quake')d.splash=[1.6,.45];
      else if(d.attack==='spine')d.volley=[2.2,.28,2];
      else if(d.attack==='moon')d.volley=[3.2,.45,1];
    }
  }
  // A capital project occupies its production line. Population is independent.
  const upgrades=[
    {name:'二级主城',cost:[210,105,30],time:28,desc:'开放两座流派建筑、初阶研究和特殊建筑。英雄名额增至 2。'},
    {name:'三级主城',cost:[285,230,60],time:44,desc:'开放两路高阶兵、精锐法师和二阶专精。英雄名额增至 3。'}
  ];
  // Each ultimate also gives an order associated with one branch.
  const calls=[
    [['坚阵','解除减速，获得 22% 护体 4 秒','护体提高到 32%'],
     ['齐射','下次普攻提前最多 0.7 秒，解除降攻速','提前量提高到 1.2 秒']],
    [['追猎','移速提高 25%，攻速提高 25%，持续 4 秒','攻速提高到 40%'],
     ['压阵','使英雄附近敌军减速 30% 持续 3 秒','额外降低其普攻伤害 20% 持续 3 秒']],
    [['归剑','解除禁法，战技冷却减少 3 秒','改为减少 5 秒'],
     ['星转','解除减速与降攻速，攻速提高 25% 持续 4 秒','额外减少战技冷却 3 秒']],
    [['还魂','恢复 12 生命，生命不足一半时翻倍','基础恢复提高到 18'],
     ['引灯','生命不足一半时恢复 20 生命，所有受益者下次普攻提前最多 0.6 秒','恢复门槛放宽至不足七成']]
  ];
  for(const [i,r] of races.entries()){
    for(const k of ['forge','shrine','relic'])r.defs[k].tier=2;
    for(const k of ['sage','titan','avatar'])r.defs[k].tier=3;
    for(const [j,k] of ['forge','shrine'].entries()){
      const [name,effect,bonus]=calls[i][j],path=r.paths[k];
      const scope=i===1&&j===1?'英雄周围最近 6 名可见敌方战兵':'英雄自身与最近 5 名友方战兵';
      path.call={name,effect,bonus,scope};
      for(const type of (j?['ranged','mage','flyer','sage','seeker','avatar']:['worker','melee','heavy','vanguard','warden','titan'])){
        const e=r.defs[type].advanced;
        e.branch=k;
        e.baseDesc=e.desc;
        e.callDesc='「'+name+'」覆盖 4 格内的'+scope+'，'+effect+'。'+path.name+'初阶后'+bonus+'，专精后范围增至 5 格、总人数增至 8。';
        e.desc+=' 号令'+e.callDesc;
      }
    }
  }
  // Hero forms share the original E's targeting, costs, damage types and branch call.
  // The follow-through uses the same combat timers as ordinary abilities.
  const forms=[
    {
      worker:['天工大匠','固城','repairs','ward',25],
      melee:['金城都护','整军','nearby','cleanse',3],
      ranged:['千机神射','穿甲齐射','hits','breakTime',4],
      heavy:['陨星重楼','震基','impact','slowTime',3],
      mage:['丹霞国手','洗墨','nearby','purify',0],
      flyer:['凌霄云阙','云帆掩护','nearby','ward',24],
      vanguard:['踏雪龙骧','掠阵','self','surgeTime',5],
      sage:['北辰国师','移星','nearby','focus',3],
      warden:['虎贲上将','断势','hits','weakTime',4],
      titan:['擎天神将','山崩','hits','breakTime',5],
      seeker:['金翎巡使','指引','hits','beaconTime',6],
      avatar:['苍龙御座','龙焰余烬','impact','burn',6]
    },{
      worker:['裂山甲王','岩刺','hits','breakTime',3],
      melee:['赤焰驳王','扑杀','self','ready',0],
      ranged:['金棘兽王','倒刺','hits','slowTime',3],
      heavy:['雷鼓夔王','乱步','hits','hexTime',4],
      mage:['九尾天狐','迷魂','hits','silenceTime',1.5],
      flyer:['丹焰神鸟','燎原','hits','burn',5],
      vanguard:['噬岳蛇君','蜕鳞','self','ward',36],
      sage:['焚岳猿尊','熔流','hits','burn',6],
      warden:['双煞狼王','分食','nearby','heal',22],
      titan:['蚀日兽皇','吞声','pulse','silenceTime',2],
      seeker:['流沙帝蝎','陷砂','hits','hexTime',4.5],
      avatar:['洪荒蛇祖','九首剧毒','hits','venom',5]
    },{
      worker:['净世莲华','拂尘','nearby','cleanse',2],
      melee:['长虹剑仙','归锋','self','ready',0],
      ranged:['九霄月主','月寒','hits','slowTime',3.5],
      heavy:['镇海玄武','山河庇佑','nearby','ward',28],
      mage:['紫霄鹿君','惊雷失语','hits','silenceTime',1.5],
      flyer:['瀚海天舟','潮退','hits','weakTime',5],
      vanguard:['千镜花神','镜衣','nearby','ward',22],
      sage:['太虚剑冕','剑域','impact','breakTime',5],
      warden:['绯羽剑灵','斩风','self','fury',38],
      titan:['万莲明王','莲台普渡','nearby','heal',32],
      seeker:['星梦蝶后','醒梦','nearby','purify',0],
      avatar:['九霄鹏皇','星坠','hits','hexTime',5]
    },{
      worker:['金纸司祝','纸门','repairs','ward',30],
      melee:['无常巡使','缚腕','hits','hexTime',3],
      ranged:['百灯灵主','归灯','nearby','heal',18],
      heavy:['酆都帝辇','阴兵借道','nearby','surgeTime',4],
      mage:['忘川河母','失念','hits','weakTime',4],
      flyer:['千眼天鸢','窥魂','impact','silenceTime',1.5],
      vanguard:['饕餮鬼王','暴食','self','fury',40],
      sage:['幽冥大判','朱批','impact','weakTime',5],
      warden:['牵丝戏主','乱弦','hits','slowTime',4],
      titan:['终幕傀皇','碎面','impact','breakTime',4],
      seeker:['幽河船主','渡厄','nearby','cleanse',4],
      avatar:['夜巡帝君','更鼓','hits','silenceTime',2]
    }
  ];
  const scopes={self:'自身',nearby:'自身和 4 格内最近两名友军',hits:'命中的敌方单位',
    repairs:'本次修复的建筑',impact:'落点 3 格内最近三名可见敌军',pulse:'自身 4 格内最近三名可见敌军'};
  const effects={
    breakTime:v=>'受到的物理伤害提高 20%，持续 '+v+' 秒',
    hexTime:v=>'攻速降低 25%，持续 '+v+' 秒',weakTime:v=>'普攻伤害降低 20%，持续 '+v+' 秒',
    slowTime:v=>'减速 30%，持续 '+v+' 秒',silenceTime:v=>'禁法 '+v+' 秒',
    surgeTime:v=>'移速提高 25%，持续 '+v+' 秒',beaconTime:v=>'被标记 '+v+' 秒，受到己方空军普攻主击与 Q 伤害提高 35%',
    heal:v=>'恢复 '+v+' 生命',focus:v=>'战技冷却减少 '+v+' 秒',
    ward:v=>'减伤 '+v+'%，持续 4 秒',fury:v=>'攻速提高 '+v+'%，持续 4 秒',
    burn:v=>'灼烧 3 秒，每秒受到 '+v+' 点火元素基础伤害',venom:v=>'中毒 3 秒，每秒受到 '+v+' 点水元素基础伤害',
    ready:()=>'立即就绪下一次普攻',purify:()=>'解除减速、降攻速和禁法',
    cleanse:v=>'解除减速和降攻速，战技冷却减少 '+v+' 秒'
  };
  for(const [i,r] of races.entries())for(const [key,d] of Object.entries(r.defs)){
    if(d.building)continue;
    const [title,name,scope,action,value]=forms[i][key];
    d.heroTitle=title;
    const desc=scopes[scope]+effects[action](value)+'。';
    const s=d.advanced;
    s.signature={name,scope,action,value,desc};
    s.desc+=' 「'+name+'」'+desc;
  }
  // A capital and the starting house supply 20. Later houses unlock the rest.
  const population=Object.freeze({
    min:20,max:100,defaultLimit:100,
    valid(n){return Number.isInteger(n)&&n>=this.min&&n<=this.max},
    normalize(n){return Number.isFinite(n)?Math.max(this.min,Math.min(this.max,Math.round(n))):this.defaultLimit}
  });
  globalThis.DATA={races,upgrades,population};
})();

