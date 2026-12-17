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
        ranged:u('神机连弩手','双矢齐发','volley','两道弩光合计一次伤害，可对空。依托盾阵集中火力。',[65,25,0],[10,97,15,6.8,1.49,2.16,1,1,0.26],
          skill('点星','shot',17,7.6,26),skill('千机齐鸣','chain',32,8.1,52)),
        heavy:u('破城机','抛石破垒','siege','对建筑增伤 80%，对落点周围 2.1 格内其他可见地面敌兵造成 32% 溅射。普攻无法对空。',[145,70,22],[22,225,38,8.85,3.2,1.1,3,0,0.46],
          skill('叩关','shatter',25,9.45,102),skill('陨铁天降','blast',39,10,70,0,2.65)),
        mage:u('丹青医官','药墨生春','balm','每次普攻为 3.5 格内生命比例最低的友军回 6 血，含自己。精神免疫目标无法触发。',[100,30,25],[15,108,11,5.05,1.42,2.28,2,1,0.33],
          skill('甘霖','heal',20,4.8,22),skill('山河回春','heal',37,5.8,52)),
        flyer:u('云楼舟','舷侧箭雨','rain','浮空战船向目标周围 2.55 格的两名可见敌人追加 35% 伤害。',[155,65,38],[21,225,19,5.25,1.55,1.84,3,1,0.44],
          skill('流火','blast',22,6.1,24,0,1.7),skill('飞阁凌空','shatter',36,7.2,132)),
        vanguard:u('白马义从','疾驰冲阵','lance','首击增伤 50%。普攻后骑出距出手处 3.5 格，下一击再次增伤，折返保留。原地等待无效。',[105,25,16],[14,171,18,1.45,1.25,3.95,1,0,0.37],
          skill('踏雪','snare',23,2.4,24,3),skill('破军追风','execute',32,3,58),['temple']),
        sage:u('司天令','星盘落子','comet','以浑天盘引落星火，周围 2 格可见敌方部队承受 40% 溅射。',[170,40,55],[23,133,26,6.2,1.96,1.48,3,1,0.37],
          skill('星陨','blast',25,6.95,36,0,2.25),skill('改天换斗','fury',41,4.4,.44,6)),
        base:b('九鼎皇城','鼎镇九州','训练墨工，提供 12 人口，连弩守城。失守即败。',[0,0,0],0,3450,[],['worker'],12,['volley',24,6.7,1.1]),
        house:b('井田庄','屯田聚粮','开田安民，增加 8 人口。',[40,60,0],10,530,[],[],8),
        barracks:b('玄甲营','军阵教场','训练盾兵和连弩手。建成杏林苑后可招募白马义从。',[132,95,0],18,1150,[],['melee','ranged','vanguard']),
        temple:b('杏林苑','医马济军','招募丹青医官，解锁白马义从与天工船坞。',[150,104,0],17,910,['barracks'],['mage']),
        roost:b('天工船坞','机关营造','组装破城机与云楼舟，解锁钦天监。',[180,114,31],20,1180,['temple'],['heavy','flyer']),
        tower:b('连弩关','守隘双弩','对空对地，射程 7.8 格。适合封锁桥头。',[100,90,0],14,860,['barracks'],[],0,['volley',27,7.8,1.15]),
        relic:b('钦天监','推演星历','全境训练速度提高 18%，同类不叠加。可招募司天令。',[186,96,42],24,1100,['roost'],['sage'])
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
        ranged:u('棘背豪彘','飞棘散射','spine','主棘可对空。侧棘分击主目标 2.45 格内最近的两个可见敌人，各造成 28% 伤害。',[65,23,0],[11,115,13,5.35,1.22,2.54,1,1,0.29],
          skill('炸棘','storm',19,3.5,32),skill('万刺攒身','blast',34,6.35,36,0,1.85)),
        heavy:u('撼地夔牛','独足震地','quake','以普攻主目标为中心，1.95 格内其他可见地面部队受到 45% 溅射。',[135,36,23],[18,320,31,1.75,1.6,1.88,2,0,0.43],
          skill('踏雷','storm',21,3,32),skill('大荒鸣震','snare',36,4.55,43,5)),
        mage:u('九尾巫狐','狐火缠身','foxfire','狐火持续 3 秒，每秒灼烧 3 点生命，重复命中刷新。',[108,27,26],[16,117,13,5.55,1.48,2.55,2,1,0.32],
          skill('妖风','fury',21,4.45,.34,5),skill('九尾惑心','drain',39,4.35,40)),
        flyer:u('毕方','掠火焚林','flame','独足火鸟越岭而过，命中敌军后持续灼烧 3 秒，每秒 3 点。',[138,46,36],[19,173,18,4.55,1.45,3.58,2,1,0.34],
          skill('焚羽','blast',23,5.1,23,0,1.45),skill('赤天流焰','chain',35,6.4,46)),
        vanguard:u('毒沼巴蛇','蛇毒侵蚀','venom','贴地游走，以毒液腐蚀地面敌军 3 秒，每秒 5 点，重复命中刷新。',[90,26,13],[13,149,11,3.7,1.18,3.31,1,0,0.27],
          skill('绞缠','snare',19,3.65,17,4),skill('吞象','execute',34,4.1,63)),
        sage:u('熔山猿','熔岩掷山','boulder','掷出熔岩巨岩，对建筑增伤 60%，对 2.15 格内其他可见敌方地面部队造成 30% 溅射。',[177,50,52],[25,345,38,6.3,2.26,1.39,3,0,0.45],
          skill('赤岩击','shatter',23,7.3,90),skill('焚天煮海','storm',39,4.85,67)),
        base:b('万兽窟','巨兽遗骨','孵育穿山甲，提供 12 人口。地震波可击落来敌。',[0,0,0],0,3180,[],['worker'],12,['quake',21,6.15,1.18]),
        house:b('菌苔巢','孢床繁生','菌床孵化迅速，每座增加 8 人口。',[35,52,0],8,455,[],[],8),
        barracks:b('裂牙谷','争食猎场','唤来赤尾驳、棘背豪彘。通往祭火与赤羽两条路线。',[116,86,0],14,1020,[],['melee','ranged']),
        temple:b('祀火台','血祭先祖','引来九尾巫狐与撼地夔牛，解锁夔鼓阵。',[151,99,9],19,935,['barracks'],['mage','heavy']),
        roost:b('赤羽崖','岩栖两脉','从峭壁唤来毕方，从岩隙引出毒沼巴蛇。可以先于祀火台建造。',[166,105,26],19,920,['barracks'],['flyer','vanguard']),
        tower:b('棘骨林','逆刺猎场','主棘射程 7.1 格。侧棘分击目标 2.2 格内至多两个可见敌人。',[107,86,0],13,735,['barracks'],[],0,['spine',20,7.1,1.18]),
        relic:b('夔鼓阵','兽王战鼓','6 格内友军攻速提高 20%，同类不叠加。可唤醒熔山猿。',[171,98,35],21,1030,['temple'],['sage'])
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
        ranged:u('月轮天女','弦月折返','moon','普攻向目标 2.7 格内另一可见敌人弹射 45% 伤害，优先选回程线上距首目标最近者。精神普攻打不到机械和建筑。',[70,24,4],[12,86,14,6.35,1.57,2.15,1,1,0.25],
          skill('分光','chain',22,7,17),skill('天河倾落','blast',36,7.4,45,0,1.85)),
        heavy:u('负岳玄龟','山岳甲胄','shell','背负仙山，常驻 25% 减伤。缓慢推进，为脆弱的同伴挡住冲锋。',[135,42,18],[18,284,22,1.7,1.56,1.83,2,0,0.44],
          skill('不动如山','aegis',23,3.35,.23,4),skill('地脉回响','storm',34,3.8,61)),
        mage:u('雷音鹿','鹿角连雷','lightning','角间雷光跃向目标周围 2.95 格内的两名敌人，分别造成 35% 伤害。',[110,35,27],[16,112,16,4.95,1.64,2.32,2,1,0.34],
          skill('春雷','chain',22,6.05,26),skill('惊蛰','snare',38,4.8,38,4)),
        flyer:u('云海鲸','云潮漫卷','tide','云潮对目标周围 2.3 格内其他可见敌方部队造成 35% 溅射。',[170,58,45],[23,253,25,5.35,1.98,2.08,3,1,0.45],
          skill('鲸歌','heal',24,4.2,23),skill('天海倒悬','blast',41,5.8,61,0,2.4)),
        vanguard:u('镜花灵','镜中迟影','prism','镜光牵制空地单位，使其移速下降 30%，持续 2 秒。普攻主击对机械和建筑增伤 35%。',[90,28,20],[12,98,14,5.85,1.29,2.68,1,1,0.25],
          skill('镜锁','snare',19,4.3,14,4),skill('水月重华','heal',34,4.9,40)),
        sage:u('太虚剑阵','一气化千锋','swords','普攻主击对建筑增伤 45%。分剑追加攻击主目标 2.85 格内至多三名可见敌人，各造成 25% 伤害。',[165,36,62],[21,170,26,7.4,1.72,1.7,3,1,0.39],
          skill('剑雨','blast',24,7.75,31,0,1.65),skill('万剑归一','shatter',35,8.05,145),['roost']),
        base:b('悬圃仙山','昆仑行宫','孕育莲灯灵，提供 12 人口。月芒在敌群间折返。',[0,0,0],0,3040,[],['worker'],12,['moon',22,6.8,1.22]),
        house:b('露华莲池','凝露成灵','莲池为仙灵提供 8 人口，灵蕴取代部分木材。',[36,37,7],11,460,[],[],8),
        barracks:b('洗剑岩','剑池映月','引渡御剑客、月轮天女。可分路建造鸣雷古树或周天仪。',[130,84,10],17,1060,[],['melee','ranged']),
        temple:b('鸣雷古树','鹿鸣通灵','召来雷音鹿、镜花灵，解锁星海天门。',[144,96,20],18,945,['barracks'],['mage','vanguard']),
        roost:b('星海天门','银河渡口','引渡云海鲸，使周天仪能够凝聚太虚剑阵。',[144,89,42],21,1050,['temple'],['flyer']),
        tower:b('照月镜','寒光定身','镜光照射 7.55 格内的空地目标，使其移速降低 30%。',[107,74,10],15,675,['barracks'],[],0,['prism',20,7.55,1.1]),
        relic:b('周天仪','灵气回环','6 格内友军每秒恢复 4 点生命。凝聚负岳玄龟与太虚剑阵。',[160,110,26],21,1070,['barracks'],['heavy','sage'])
      }
    },
    {
      name:'鬼族',title:'酆都夜市',resource:'魂火',motto:'纸灯照长街，百鬼过忘川',
      desc:'纸人结队，锁魂留敌，黄泉轿以战养战。',
      lore:'每逢大雾，酆都的铺子就会开门。纸马迎亲，红轿过桥，判官将仙凡两界欠下的旧账逐笔勾销。',
      bonus:'每次击杀获得 8 魂火。',trait:'借命还阳',rule:'战斗单位完成击杀时，自己恢复 12 点生命。',
      plan:'先用锁魂差与饿鬼围猎，再以轮回井回收阵亡的魂火。用黄泉轿贴近建筑，判官专收残敌。',
      defs:{
        worker:u('纸扎小厮','折纸轻身','paper','负责完工寄魂栈的小厮成为掌栈。此后向任意寄魂栈交货，每趟获 7 经验，最多练至 4 级。',[39,0,0],[8,60,5,1,1.4,2.15,1,0,0.22],
          skill('纸遁','guard',23,0,.71,3),skill('借纸还魂','mend',38,4,100)),
        melee:u('锁魂差','拘魂铁索','chain','锁链触及 2 格内地面目标，使其减速 30%，持续 2 秒。',[65,0,0],[10,151,13,2,1.06,2.4,1,0,0.28],
          skill('勾魄','drain',21,3.15,31),skill('幽都禁足','snare',33,4.5,36,5)),
        ranged:u('挑灯女','灯火索命','lantern','纸灯射出幽焰，命中部队时按主击实际伤害的 22% 回复自身生命，攻击建筑不吸取。',[72,25,0],[12,91,16,6.1,1.52,2.05,1,1,0.26],
          skill('吹灯','shot',19,6.75,33),skill('长街引魂','drain',35,6.1,38)),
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
        barracks:b('阴兵冢','开冢点兵','引出锁魂差、挑灯女、饿鬼群。无需其他建筑即可围猎。',[116,80,0],16,990,[],['melee','ranged','vanguard']),
        temple:b('奈何桥','孟婆熬汤','迎接忘川婆，连通轮回井。',[128,98,7],17,845,['barracks'],['mage']),
        roost:b('招魂幡','借风引魂','放飞百目纸鸢，跳过奈何桥即可抢先对空。',[146,103,25],18,875,['barracks'],['flyer']),
        tower:b('孽镜台','镜中锁链','锁链牵制 7.45 格内的空地敌军，使其减速 30%。',[94,79,0],14,683,['barracks'],[],0,['chain',22,7.45,1.22]),
        relic:b('轮回井','魂归故里','每有己方单位阵亡，额外获得 6 魂火。迎来黄泉轿与判官。',[158,104,30],19,978,['temple'],['heavy','sage'])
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
    b('神枢工坊','列阵攻城','训练陌刀卫和镇岳机关人，研习铁壁。',[154,92,17],16,1070,['temple']),[
      study('明光甲','地面近战兵受到的所有伤害降低 15%。',[96,45,20],14),
      study('连营拔寨','距其他地面近战兵 2.8 格内的作战单位减伤 12%。地面部队普攻主击对建筑增伤 35%。',[165,72,42],21)
    ],
    u('陌刀卫','横刀拒马','h_warden','对地面近战兵增伤 45%，命中后使其减速 30%，持续 2 秒。',[103,24,10],[13,212,20,2,1.32,2.08,2,0,0.37],
      skill('定阵','guard',18,0,.42,5),skill('封关','snare',31,3.5,40,5)),
    u('镇岳机关人','铁臂撼城','h_titan','对建筑增伤 90%，对落点 2.1 格内其他可见地面部队造成 40% 溅射。承锋　未满四级时，5 格内有普通地面远程战兵，每承受敌军战兵或建筑 120 点实际伤害，获 40 经验，最多两次。',[205,76,40],[23,442,36,1.82,1.87,1.38,4,0,0.49],
      skill('凿山','shatter',19,3.2,120),skill('千钧坠','storm',32,4.3,68)));
  school(0,'shrine','天巡','弩手护矿，云楼舟侧击。先用破云点名，再让空军集火。遇密集对空，留斥候改推地面。',
    b('御风台','乘风远探','训练风筝斥候和应龙飞舰，研习天巡。',[150,89,22],16,890,['roost']),[
      study('鹰目','远程兵与空军视野增加 2 格。作战单位普攻主击对空增伤 28%。',[90,46,22],13),
      study('云中城','空军攻速提高 25%，普攻主击对建筑增伤 45%。',[155,71,45],20)
    ],
    u('风筝斥候','凌空追影','h_seeker','基础视野 13 格，普攻对空增伤 70%，适合探路与截击。',[105,34,23],[14,132,14,5.85,1.17,3.62,2,1,0.33],
      skill('破云','shot',16,6.8,29),skill('风雷引','chain',32,7.3,60)),
    u('应龙飞舰','龙口倾火','h_avatar','普攻只能对地。对建筑增伤 55%，对落点 2.5 格内其他地面部队造成 55% 溅射。',[215,80,52],[24,310,39,7.2,2.5,1.52,4,0,0.49],
      skill('落火','blast',20,8.1,40,0,2.35),skill('龙息焚城','shatter',35,8.35,175)),['seeker','avatar']);
  school(1,'forge','血猎','豪彘打散血线，赤尾驳扑击。啮足追残兵赢护体，天狗压制治疗。敌人抱团可转蛮荒。',
    b('月嚎穴','月下群猎','唤来双首猎狼和吞日天狗，研习血猎。',[131,80,22],15,920,['temple']),[
      study('嗅血','作战单位普攻主击对生命不足一半的敌军单位增伤 24%。',[85,43,21],13),
      study('群猎宴','作战单位击杀敌军单位时，自身及周围 4 格内的作战单位各回复 23 点生命。',[150,60,47],20)
    ],
    u('双首猎狼','闻血合噬','b_warden','攻击受伤的敌军单位增伤 35%。高速追猎，适合追击溃兵。',[101,16,19],[12,200,19,1.45,1.02,4.12,2,0,0.35],
      skill('啮足','snare',17,2.5,21,3),skill('争食','execute',29,3,63)),
    u('吞日天狗','啖灵灭术','b_titan','普攻伤到敌方部队时禁法 2 秒。同一目标每 3 秒至多触发一次。对术士、精锐法师和英雄增伤 45%。',[196,48,49],[22,432,42,1.95,1.42,2.88,4,0,0.46],
      skill('吞日','drain',22,3.6,32),skill('天狗啸','fury',33,4.7,.49,6)));
  school(1,'shrine','蛮荒','巴蛇封路，鸣砂蝎穿心留人，相柳接蛇瘴。敌军分散就转猎狼，追击中毒的残兵。',
    b('祖骨山','骨海生瘴','唤来鸣砂蝎和九首相柳，研习蛮荒。',[146,78,23],16,1020,['roost']),[
      study('蚀骨','作战单位普攻主击对已中毒、灼烧或减速的敌人增伤 23%。',[94,39,24],14),
      study('瘴潮','巴蛇、巫狐、毕方和相柳普攻部队时，毒火传给目标 2.5 格内至多两名额外敌军，持续 3 秒。毕方和相柳只传给可见敌军。',[162,65,44],21)
    ],
    u('鸣砂蝎','飞砂缚足','b_seeker','从远处抛砂，命中的空地部队减速 30%，持续 3 秒。',[112,30,18],[15,155,17,7.75,1.53,1.7,2,1,0.35],
      skill('穿心','shot',18,8.25,34),skill('葬沙','blast',34,8.6,56,0,2.1)),
    u('九首相柳','九吻流毒','b_avatar','向目标 3.1 格内另两敌各追加 30% 伤害。所有命中部队中毒 3 秒，每秒损失 5 点生命。',[206,60,50],[23,350,31,5.85,1.88,1.62,4,1,0.48],
      skill('蛇瘴','blast',22,6.4,35,0,2.15),skill('洪荒毒雨','snare',37,6.1,47,5)));
  school(2,'forge','剑宗','玄龟接敌，镜花灵减速，剑魄接流星斩穿护。剑灵寄剑给普通兵，退回法相身边重整。',
    b('铸剑天池','剑心初铸','凝聚剑魄和金身法相，研习剑宗。',[130,77,24],16,993,['temple']),[
      study('护心剑气','地面近战兵连续 4 秒未受伤后，下一次受击减伤 65%。',[88,43,24],13),
      study('剑意长生','地面近战兵每次普攻命中使自身战技冷却减少 2 秒、英雄技冷却减少 1 秒。',[161,60,48],20)
    ],
    u('剑魄','逐影分光','s_warden','迅疾突进，攻击无视目标由战技或英雄技提供的护体减伤。',[100,20,16],[12,164,18,1.6,.93,3.78,2,0,0.33],
      skill('流星斩','shot',15,3.6,35),skill('飞花逐月','chain',28,4.2,64)),
    u('金身法相','莲台护众','s_titan','普攻使自己和 2.8 格内一名友军减伤 25%，持续 2 秒。跳过更强护体，普通战兵优先，同类先保低血比。四级前，护住普通战兵受敌方战兵或建筑攻击后存活，每次护体得 45 经验，最多三次。',[208,58,51],[23,441,32,1.95,1.52,1.86,4,0,0.47],
      skill('慈航','heal',21,4.25,26),skill('不坏金身','aegis',37,5.15,.46,5)));
  school(2,'shrine','星宗','月轮和雷鹿交替弹射。受伤后用安魂曲护阵回转战技，再由鲲鹏压阵。对机械补剑魄。',
    b('观星阙','星河织梦','引渡织梦蝶和烛夜鲲鹏，研习星宗。',[125,77,28],16,879,['roost']),[
      study('斗转','远程兵与空军战技冷却缩短 22%。',[88,41,27],14),
      study('群星共振','作战单位普攻产生的弹射、分击和溅射伤害提高 65%。',[157,64,52],22)
    ],
    u('织梦蝶','入梦回春','s_seeker','普攻时为自身及 4 格内生命比例最低的另两名受伤友军单位各回复 8 点生命。',[114,32,24],[15,120,12,5.15,1.33,3.12,2,1,0.32],
      skill('安魂曲','aegis',23,4.3,.24,5),skill('庄周梦','heal',36,5.35,56)),
    u('烛夜鲲鹏','星雷横空','s_avatar','雷光从目标跃向其 3.75 格内至多三敌，各造成 42% 伤害。',[212,61,58],[25,292,32,6.1,1.86,2.28,4,1,0.46],
      skill('星火','chain',22,6.85,39),skill('烛照九天','blast',37,7.55,69,0,2.15)),['seeker','avatar']);
  school(3,'forge','冥契','锁魂差留人，饿鬼群卡路。傀儡伶在前排身后接牵魂，巨傀断后。敌方不接战就转灯渡。',
    b('白骨戏台','白骨登台','扎制傀儡伶和无面巨傀，研习冥契。',[130,82,19],15,935,['temple']),[
      study('丧钟','作战单位阵亡时，对 2.4 格内最近的至多 4 名敌方部队各造成 17 点伤害。',[90,40,23],13),
      study('薪尽火传','作战单位阵亡时，4 格内最近的至多 4 名友方战兵获得 5 秒攻速加成。地面近战提高 38%，其余提高 18%，同类不叠加。',[151,66,45],19)
    ],
    u('傀儡伶','牵丝乱拍','g_warden','命中使敌方单位攻速降低 25%，持续 3 秒。研习丧钟后，4 格内己方战兵阵亡时，牵魂冷却减少 5 秒。',[105,25,15],[14,148,15,5.25,1.24,2.57,2,1,0.33],
      skill('牵魂','snare',20,4.25,18,4),skill('散场','drain',33,5.1,38)),
    u('无面巨傀','碎骨谢幕','g_titan','阵亡时骨片飞散，对 3 格内所有敌军单位造成 81 点伤害，能与丧钟叠加。',[181,48,39],[21,410,36,1.85,1.56,1.72,4,0,0.49],
      skill('开锣','storm',21,3.35,36),skill('末场','shatter',33,4.05,155)));
  school(3,'shrine','灯渡','挑灯女消耗，忘川婆掩护撤退。摆渡人救下残兵，夜游神用拘魄连斩。遇爆发补冥契前排。',
    b('引魂渡','灯引夜航','迎来冥河摆渡人和夜游神，研习灯渡。',[132,76,24],16,850,['roost']),[
      study('饮魂','作战单位普攻部队时回复主击实际伤害的 14%，可与兵种自身吸取叠加。对建筑无效。',[91,41,23],14),
      study('催命灯','作战单位普攻主击对不足四成生命的敌军单位增伤 42%，对建筑无效。',[159,69,43],20)
    ],
    u('冥河摆渡人','借命渡人','g_seeker','将对部队主击实际伤害的 70% 转为治疗，给予 4 格内生命比例最低的受伤友军单位，可选自身。对建筑无效。',[116,29,22],[15,139,18,4.45,1.46,2.47,2,1,0.35],
      skill('渡魂','heal',20,4.95,17),skill('忘川夜渡','aegis',34,5.2,.32,4)),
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
  follow(0,'seeker','beacon','破云引航','标记敌方部队 4 秒。己方空军普攻主击和伤害战技对标记目标增伤 35%，重复标记保留更长时间。');
  follow(1,'warden','hunt','追猎','命中施法前生命不足一半的部队时，自身获得 25% 护体，持续 3 秒。');
  follow(1,'seeker','sand','流砂','使命中的部队移速降低 30%，持续 3 秒，对机械也有效。');
  follow(1,'avatar','venom','毒沼伏击','使命中的部队中毒 3 秒，每秒 5 点水元素伤害。对已减速部队，本次直接伤害提高 40%。');
  follow(2,'warden','cross','借势破阵','无视护体。命中已减速或有护体的部队时，自身获得 35% 护体，持续 3 秒，并立即可以普攻。');
  follow(2,'seeker','dream','回梦','范围内受伤远程兵与空军的战技冷却减少 3 秒，已有更强护体也有效，织梦蝶除外。');
  follow(3,'seeker','ferry','渡魂救急','施法前生命不足四成的目标额外恢复 18 点生命。');
  races[0].defs.seeker.skill.timing='优先指定目标或未标记部队。标记还剩 4 秒以上时，自动施放会等待，能击杀时除外。';
  races[0].defs.seeker.advanced.timing='远距离起手最多等 0.25 秒，配合第一轮齐射。指定目标、近身、生命不高于四成或可击杀时不等。';
  races[2].defs.warden.skill.timing='先按指定目标施放，否则优先命中有护体或已减速的部队。';
  races[2].defs.seeker.skill.timing='附近交战且需要保护，或有受伤的远程战兵或空军可以触发回梦。';
  races[1].defs.warden.skill.timing='减速将结束、尚未减速，或有目标生命不足一半时施放。';
  races[3].defs.seeker.skill.timing='范围内有目标生命不足 40%，或至少两名友军各损失 12 点生命。';
  // Circular splash and capped secondary hits share data with the UI and bots.
  const splashes={siege:[2.1,.32],comet:[2,.4],quake:[1.95,.45],
    boulder:[2.15,.3],tide:[2.3,.35],h_titan:[2.1,.4],h_avatar:[2.5,.55],procession:[1.6,.28]};
  const volleys={rain:[2.55,.35,2],spine:[2.45,.28,2],moon:[2.7,.45,1],
    lightning:[2.95,.35,2],swords:[2.85,.25,3],b_avatar:[3.1,.3,2],s_avatar:[3.75,.42,3]};
  // One construction hotkey for four different ways of exploiting a foothold.
  const stations=[
    ['连营旗台','前后交射','两名地兵在 2 秒内普攻同一敌战兵，三者有一人在圈内即可。近远配合给近战 25% 护体 3 秒。夹角至少 60° 时远射者下次普攻提前 0.65 秒，双远射只加速后出手者。每台间隔 6 秒。',[76,65,12],610],
    ['逐猎鼓','越阵追猎','地面战兵入圈加速 35% 持续 4 秒，期间首次普攻命中敌方战兵使其减速 30% 持续 1.5 秒。每人间隔 16 秒，离圈再入才可重触发。',[68,55,14],510],
    ['双星枢','异地接力','战兵在圈内施放 Q，优先使另一座枢旁不同兵种的普通战兵 Q 剩余最长者缩短 4 秒，无人可接则就近传递。每枢间隔 8 秒。',[72,60,15],535],
    ['归魂灯冢','收魂换防','普通战兵被敌军击杀留魂 18 秒，最多存 2 魂。4 格内血量低于七成的普通战兵消耗 1 魂，回复 36 生命并提前 0.6 秒普攻，优先高等级。每冢间隔 4 秒。',[68,64,12],580]
  ];
  const depots=['驿仓','藏粮洞','纳宝台','寄魂栈'];
  for(const [i,race] of races.entries()){
    const defs=race.defs;
    const [name,style,rule,cost,hp]=stations[i];
    defs.station={...b(name,style,'7 格内生效。'+rule+'同时最多两座。脱战后按 R 拔营，返还一半造价。',cost,12,hp,['barracks']),tier:2,limit:2,radius:7};
    defs.depot=b(depots[i],'分矿前哨','提供 9 格视野。工人自动向就近可达的前哨或主城交付金矿、灵木和地脉。',[80,60,0],14,760,['barracks']);
    for(const [type,d] of Object.entries(defs)){
      if(!d.building){
        // Routine protection, repairs and healing use the skill's own
        // threat / injury checks. Leave initiations and ultimates to the player.
        d.skill.autoDefault=['guard','heal','mend'].includes(d.skill.kind)||
          (d.skill.kind==='execute'&&['melee','vanguard'].includes(type));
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
    {name:'二级主城',cost:[240,120,35],time:28,desc:'开放流派、初阶、特殊建筑及工人 W 战术建筑。英雄名额增至 2。'},
    {name:'三级主城',cost:[345,280,75],time:44,desc:'开放两路高阶兵、精锐法师和二阶专精。英雄名额增至 3。'}
  ];
  // One shared description of the geometry for simulation, HUD and codex.
  const reach={
    local:[{radius:4,cap:6},{radius:5,cap:8}],
    impact:[{radius:2.5,cap:4},{radius:3.25,cap:6}]
  };
  function orderRange(skill,rank){
    return reach[skill?.atImpact?'impact':'local'][Number(rank===2)];
  }
  const priorities={
    front:'受减速或缺保护的近战兵',cover:'受减速或缺保护的远程与空军',
    volley:'受降攻速或正在等下一击的战兵',chase:'尚未提速的近战兵',
    nearest:'最近的目标',clean:'被禁法或战技冷却中的战兵',
    cycle:'受双减速之一或战技冷却中的战兵',heal:'生命比例最低的伤兵',
    finish:'能获得治疗或正在等下一击的战兵'
  };
  const calls=[
    [['坚阵','解除减速，获得 22% 护体 4 秒','护体提高到 32%'],
     ['齐射','下次普攻提前最多 0.7 秒，解除降攻速','提前量提高到 1.2 秒']],
    [['追猎','移速提高 25%，攻速提高 25%，持续 4 秒','攻速提高到 40%'],
     ['压阵','使范围内敌军减速 30%，近身 3 秒、落点 2 秒','同时降低普攻伤害 20%']],
    [['归剑','解除禁法，战技冷却减少 3 秒。战技已就绪时改为 4 秒内下一次战技冷却缩短 2 秒，不叠加','直接减 5 秒，预留减 3 秒'],
     ['星转','解除减速与降攻速，攻速提高 25% 持续 4 秒','额外减少战技冷却 3 秒']],
    [['还魂','恢复 12 生命，生命不足一半时翻倍并解减速、定身及牵丝','基础恢复提高到 18'],
     ['引灯','生命不足一半时恢复 20 生命，所有受益者下次普攻提前最多 0.6 秒','恢复门槛放宽至不足七成']]
  ];
  // In a match show only the effective values. The full upgrade history lives in the codex.
  const enhanced=[
    '解除减速，获得 32% 护体 4 秒','解除降攻速，下一次普攻提前最多 1.2 秒',
    '移速提高 25%，攻速提高 40%，持续 4 秒','减速 30%，普攻伤害降低 20%',
    '解除禁法，战技冷却减少 5 秒。已就绪时改为 4 秒内下次战技冷却缩短 3 秒，不叠加',
    '解除减速和降攻速，攻速提高 25% 持续 4 秒，战技冷却减少 3 秒',
    '恢复 18 生命，不足半血时恢复 36 生命并解减速、定身及牵丝',
    '不足七成生命时恢复 20 生命，所有受益者下一次普攻提前最多 0.6 秒'
  ];
  for(const [i,r] of races.entries()){
    for(const k of ['forge','shrine','relic'])r.defs[k].tier=2;
    for(const k of ['sage','titan','avatar'])r.defs[k].tier=3;
    for(const [j,k] of ['forge','shrine'].entries()){
      const [name,effect,bonus]=calls[i][j],path=r.paths[k];
      const hostile=i===1&&j===1;
      const scope=hostile?'可见敌方战兵，豪彘、毕方、鸣砂蝎以落点为中心':'英雄自身与周围友方战兵';
      path.call={name,effect,bonus,scope,enhanced:enhanced[2*i+j]};
      for(const type of (j?['ranged','mage','flyer','sage','seeker','avatar']:['worker','melee','heavy','vanguard','warden','titan'])){
        const e=r.defs[type].advanced;
        e.branch=k;
        e.atImpact=hostile&&['ranged','flyer','seeker'].includes(type);
        e.priority=[['worker','heavy'].includes(type)?'cover':'front','volley','chase','nearest',
          'clean','cycle','heal',['seeker','mage','ranged'].includes(type)?'heal':'finish'][2*i+j];
        const a=orderRange(e,0),b=orderRange(e,2);
        e.centerLabel=e.atImpact?'主目标落点':'英雄周围';
        e.orderHint='优先'+priorities[e.priority];
        e.orderEffect=hostile?['减速 30%','减速 30%，普攻伤害降低 20%'].map(t=>t+'，持续 '+(e.atImpact?2:3)+' 秒'):[effect,path.call.enhanced];
        e.baseDesc=e.desc;
        e.callDesc='「'+name+'」'+e.centerLabel+' '+a.radius+' 格内最多 '+a.cap+(hostile?' 名可见敌方战兵':' 名友方战兵（含自己）')+'，'+e.orderHint+'。'+effect+'。'+path.name+'初阶后'+bonus+'，专精后 '+b.radius+' 格、最多 '+b.cap+' 人。';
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
      ranged:['九霄月主','月寒','hits','slowTime',2],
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
      ranged:['百灯灵主','归灯','nearby','heal',22],
      heavy:['酆都帝辇','阴兵借道','self','surgeTime',4],
      mage:['忘川河母','失念','hits','weakTime',4],
      flyer:['千眼天鸢','窥魂','impact','silenceTime',1.5],
      vanguard:['饕餮鬼王','暴食','self','fury',40],
      sage:['幽冥大判','朱批','impact','weakTime',5],
      warden:['牵丝戏主','乱弦','hits','slowTime',4],
      titan:['终幕傀皇','碎面','impact','breakTime',4],
      seeker:['幽河船主','渡厄','passage','cleanse',4],
      avatar:['夜巡帝君','更鼓','hits','silenceTime',2]
    }
  ];
  const scopes={self:'自身',nearby:'自身和 4 格内最近两名友军',hits:'命中的敌方单位',
    passage:'自身与 5.2 格内两名普通地面战兵（优先受定身、减速或降攻速者，再选低血比）',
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
    cleanse:v=>'解除定身、减速和降攻速，战技冷却减少 '+v+' 秒'
  };
  for(const [i,r] of races.entries())for(const [key,d] of Object.entries(r.defs)){
    if(d.building)continue;
    const [title,name,scope,action,value]=forms[i][key];
    d.heroTitle=title;
    const cleanse=action==='purify'?(i===0?'breakTime':'burnTime'):null;
    const targets=scope==='nearby'&&action==='heal'?'自身与 4 格内生命比例最低的两名友军':scopes[scope];
    const desc=cleanse?'自身与 4 格内至多两名友军解除减速、降攻速、禁法和'+(i===0?'破甲':'灼烧或中毒')+'，优先被禁法者和需要净化者。':targets+effects[action](value)+'。';
    const s=d.advanced;
    s.signature={name,scope,action,value,desc,cleanse};
    s.desc+=' 「'+name+'」'+desc;
  }
  {
    const d=races[1].defs.ranged,e=d.advanced;
    d.skill.closeThreat=2;
    d.skill.timing='遇敌群、英雄、可收掉的目标或自身不足四成血就放。落单近战兵进入 2 格也会触发。';
    e.thorn={name:'迸棘',duration:4,delay:.8,radius:d.volley[0],limit:2,power:18,lag:.8,
      desc:'存活的主目标战兵带刺 4 秒。0.8 秒后，己方普通战兵首次普攻主击它，波及 2.45 格内至多两名可见旁敌战兵，各受 18 木伤，普攻推迟 0.8 秒。落单也消耗，兽王阵亡中断。',
      advice:'点名能扛住 E 的前排，等倒刺亮起，再让普通豪彘或赤尾驳补主击',
      counter:'让带刺者与队友拉开 2.45 格，或在普通兵跟上前撤出视野'};
    e.signature.desc+=' 「迸棘」'+e.thorn.desc;
    e.desc+=' 「迸棘」'+e.thorn.desc;
    e.timing='自动优先找普通战兵能接上的密集目标。侧棘、其他英雄和技能不能引爆。';
  }
  {
    const d=races[0].defs.vanguard,e=d.advanced;
    d.runUp=3.5;
    d.skill.timing='敌人已减速时通常留招。踏雪不消耗冲阵，可等对方解控再放。';
    const target='3 格内优先右键指定的敌方部队，否则先选战兵，再按血比从低到高。伤害 58，不足四成生命时翻倍。';
    e.desc=e.desc.replace(e.baseDesc,target);
    e.baseDesc=target;
    e.ride={name:'回马',distance:d.runUp,radius:2,duration:e.signature.value,
      desc:'命中出手前至少四成血的敌战兵，5 秒内骑至距施法处至少 3.5 格，与 2 格内一名普通地面战兵会合，立即清除踏雪冷却一次。踏雪已就绪也消耗机会。',
      advice:'先踏雪再点健康战兵开 E，绕回弩手身边接第二次踏雪，或留 E 追残',
      counter:'分散后排，封住龙骧与接应兵之间的路，等回马结束再追'};
    e.signature.desc+=' 「回马」'+e.ride.desc;
    e.desc+=' 「回马」'+e.ride.desc;
    e.timing='自动优先收残。踏雪冷却中，有友军能接应且近处敌兵扎堆或自身受伤时，也可提前开招。';
  }
  // One positional ultimate per path. These fields are fixed to the ground,
  // independent of orders (which rank up and may have a different origin).
  function tactic(race,type,kind,name,radius,duration,limit,tip,rule,advice,counter,impact=false){
    const s=races[race].defs[type].advanced;
    const desc=(impact?'首目标脚下':'脚下')+' '+radius+' 格，'+rule;
    s.tactic={kind,name,radius,duration,limit,tip,desc,advice,counter,impact};
    s.desc+=' 「'+name+'」'+desc+' 英雄阵亡则撤阵。';
  }
  tactic(0,'melee','cover','拒马',4,6,6,'圈外首击无效',
    '6 秒内圈内友方战兵各挡一次圈外敌兵的普攻主击，最多 6 人。',
    '敌方齐射前开阵，让后排留在圈内','进圈普攻，或用技能和溅射打后排');
  tactic(0,'ranged','cross','夹击',3.5,6,4,'两侧打同一人',
    '6 秒内，两名友方战兵在 2 秒内从夹角至少 90° 的方向普攻同一圈内敌兵，使其普攻推迟 1.5 秒、破甲 4 秒。每人一次，最多 4 人。',
    '先分兵到侧翼，再右键同一敌兵按 E','撤出圈外，或把两侧敌兵引到同一边',true);
  tactic(1,'melee','hunt','连猎',5,6,2,'击杀接普攻',
    '6 秒内己方击杀圈内敌兵，使圈内至多 3 名近战战兵立即转好普攻，最多 2 轮。',
    '带近战围住残兵，打出第一轮再开阵','先撤残兵，别把下一次普攻送给对方');
  tactic(1,'seeker','sand','沙牢',2.5,1.5,5,'倒计时后定身',
    '1.5 秒后定住仍在圈内的可见敌方地面战兵 1.6 秒，最多 5 人。可攻击、施法，解除减速可解。',
    '等敌兵挤进路口，再右键中间的敌兵按 E','及时出圈，或留解减速技能解除定身',true);
  tactic(2,'vanguard','mirror','代劫',4,5,1,'代挡一次致死',
    '5 秒内英雄与另一友方战兵同在圈内时，替其承受一次致命伤害，获救者减伤 80% 持续 2 秒。英雄须能承受。',
    '贴住被集火的队友开阵，救下后立刻撤','先压低英雄血量，或把目标引出圈');
  tactic(2,'seeker','dream','续梦',4.5,3,5,'回圈恢复生命',
    '记下圈内友方战兵施法后的生命。3 秒后还在圈内的存活者补回期间净损失，优先损失最大者，最多 5 人、各 80 点。',
    '在下一轮爆发前开阵，倒数结束前回圈','等续梦结束再打，或集中攻击一人');
  tactic(3,'melee','echo','借魂',4,4.8,3,'阵亡友军还击',
    '圈内前 3 秒和随后 4 秒阵亡的友方战兵各在 0.8 秒后还击最近的圈内可见敌兵，造成 42 点基础物理伤害。最多 3 次。',
    '前排阵亡后 3 秒内，留住圈内敌兵再开阵','拉出阵外避开还击，再回头接战');
  tactic(3,'ranged','ferry','引渡',4,6,4,'半血出圈回血',
    '6 秒内生命不高于一半的友方战兵从圈内走出，立即恢复 45 生命并解除减速。每人一次，最多 4 人。',
    '让残兵朝安全的一侧出圈，再回头支援','从退路包抄，别在灯圈里追着残兵打');
  races[0].defs.ranged.advanced.timing='优先指定目标，否则兼顾连锁与夹角。侧翼已有友军可接应时，也可对单个战兵开阵。';
  races[1].defs.seeker.advanced.timing='优先指定目标，否则寻找敌兵密集的落点，同样密集时偏向地面战兵。';
  races[3].defs.melee.advanced.timing='敌人需要减速，或 4 格内最近 3 秒有友方战兵阵亡且有敌人可打。';
  // A two-step link between ordinary puppeteers and their hero. No field
  // follows the soldiers, and the transferred healing comes out of the drain.
  {
    const {skill:q,advanced:e}=races[3].defs.warden;
    q.relay={reach:4,radius:2,limit:3,delay:1.5};
    q.desc+='近处无目标或右键指定远敌，可借 4 格内非英雄地面近战兵施放，改为其 2 格内最多 3 名敌方战兵。可受精神伤害的战兵挂丝 4 秒，1.5 秒后可转魂，解减速断丝。';
    q.timing='优先指定可借位的远敌，近身有敌时通常留在自身施放。';
    e.transfer={name:'转魂',radius:4,limit:2,cap:45,
      desc:'命中挂丝满 1.5 秒的敌兵，将这部分自疗分给 4 格内血量比例最低的两名普通战兵，各限 45，余量自留。研习丧钟后，4 格内友方战兵阵亡后 3 秒内，敌兵无需挂丝。',
      advice:'让普通傀儡伶先牵魂，丝亮或丧钟亮起时靠近伤兵开散场',
      counter:'解减速可断丝，丧钟亮起时撤出散场范围'};
    e.signature.desc+=' 「转魂」'+e.transfer.desc;
    e.desc+=' 「转魂」'+e.transfer.desc;
    e.timing='双自动接敌先等 2 秒，可转魂救人、自身半血或能击杀时跳过这段等待。手动 E 随时可放。';
  }
  // A flight leader borrows range from formation, never a free attack.
  {
    const {skill:q,advanced:e}=races[0].defs.seeker;
    q.timing='优先指定目标，否则偏向普通空军能跟上的未标记战兵。长标尚在时为下一波留招。';
    e.volley={name:'领射',duration:3,delay:.5,limit:2,reach:2.5,
      desc:'命中存活敌兵后第 0.5 至 3 秒，最多两名普通空军各可用一次普攻多打 2.5 格。超距这发不享受标记增伤。须有视野，巡使阵亡即止。',
      advice:'让云楼舟停在射程外，等敌方后排露头再指认',
      counter:'撤离视野、分散后排，或先逼退巡使再反攻'};
    e.signature.desc+=' 「领射」'+e.volley.desc;
    e.desc+=' 「领射」'+e.volley.desc;
    e.timing='兼顾弹射和空军站位。普通空军先打已在射程内的当前目标，右键可改点领射目标，移动时不跟射。';
  }
  {
    const {skill:q,advanced:e}=races[1].defs.warden;
    q.pack={name:'呼伴',radius:8,limit:2,duration:3};
    q.desc+='否则命中敌方战兵时呼伴，自身以外 8 格内最近两名非英雄地面战兵疾行 3 秒（移速 +25%，不叠加）。';
    q.timing='迎战时带队友跟进，等敌人跌破半血再放则护住自己。';
    e.turn={name:'回猎',duration:4,radius:6,limit:2,root:1.5,surge:2,
      desc:'命中敌方战兵后 4 秒内，普攻命中另一名敌方地面战兵。若其仍存活且 6 格内有己方非英雄地面战兵，触发一次断后。定身该敌 1.5 秒，最近两名非英雄地面战兵解除定身和减速，疾行 2 秒。',
      advice:'用争食收残，回身点追兵，让豪彘脱身或赤尾驳反扑',
      counter:'见回猎就分开追兵，远射狼王，或解定身再追'};
    e.signature.desc+=' 「回猎」'+e.turn.desc;
    e.desc+=' 「回猎」'+e.turn.desc;
    e.timing='自动优先收残。若另有近身敌人威胁受困或不足半血的非英雄地面战兵，也会提前开招。右键点名决定下一击。';
  }
  {
    const d=races[2].defs.ranged,e=d.advanced;
    d.moonWidth=1;
    d.skill.timing='水伤可打机械。右键指定可普攻的敌人，分光仍向附近两敌弹射。';
    e.moon={name:'回月',duration:1.5,width:d.moonWidth,reach:9,limit:3,slow:3.5,power:17,
      desc:'命中战兵 1.5 秒后扫回月主。线旁 1 格内最近 3 名可见敌战兵减速 3.5 秒。己方非英雄地面战兵在线时，首波未中者另受 17 水伤。阵亡或超 9 格中断。',
      advice:'点后排开招，横移让回程线穿过追兵和己方御剑客',
      counter:'看见回程线就横向散开，逼退月主或赶走接应兵'};
    e.signature.desc+=' 「回月」'+e.moon.desc;
    e.desc+=' 「回月」'+e.moon.desc;
    e.timing='自动偏向密集敌群和纵队。右键点名优先，施法后横移调线。回月从落点起算，减速 30%。';
  }
  {
    const {skill:q,advanced:e}=races[3].defs.seeker;
    q.rescueXp=36;
    q.desc+='4 级前救急其他近 3 秒受伤的战兵，每次施法获 '+q.rescueXp+' 经验，同一次受伤只计一次。';
    e.passage={name:'借道',limit:2,duration:3,speed:1.5,
      desc:'两名战兵可在 3 秒内用移动指令穿过友军，移速提高 50%，不叠加。攻击时失效，船主阵亡即止。',
      advice:'船主靠近被缠住的战兵开招，右键点空地穿过己方前排，再回头反击',
      counter:'堵住退路，等对方解控后再定身，或集火船主中断借道'};
    e.signature.desc+=' 「借道」'+e.passage.desc;
    e.desc+=' 「借道」'+e.passage.desc;
    e.timing='自动等地面战兵受控或遭重创、多人受伤，船主遇险也会自保。撤退需下移动指令。';
  }
  {
    const e=races[2].defs.melee.advanced;
    const target='3.5 格内优先右键点名的敌方部队，否则优先收残或拦截威胁普通兵的战兵。伤害 51，不足四成生命时翻倍。';
    e.desc=e.desc.replace(e.baseDesc,target);
    e.baseDesc=target;
    e.rainbow={name:'问剑',duration:4,delay:.6,radius:4.5,limit:2,
      desc:'出手前至少四成血的敌战兵若存活，伤害结算后解除其现有护体。第 0.6 至 4 秒，它在剑仙 4.5 格内对己方非英雄战兵的普攻最多被挡两次，分击也失效。剑仙阵亡即止。',
      advice:'见敌军护体或追击普通兵，点名开 E，开剑罡贴住对手。也可留招收残',
      counter:'改打英雄、用技能，或与剑仙拉开 4.5 格以上再打普通兵'};
    e.signature.desc+=' 「问剑」'+e.rainbow.desc;
    e.desc+=' 「问剑」'+e.rainbow.desc;
    e.timing='自动优先收残、拆护体或拦截能打到普通战兵的敌人。归锋只重置剑仙普攻，归剑另减战技冷却。';
  }
  {
    const d=races[3].defs.vanguard,q=d.skill,e=d.advanced;
    q.scrap={duration:2,radius:4,heal:18,xp:40};
    q.desc='1.9 格内优先点名，否则优先低血战兵。伤害 26，出手前不足四成血时翻倍。翻倍命中的敌战兵 2 秒内阵亡，自身在 4 格内回 18 血。队友补刀且自身未满 4 级再得 40 经验。';
    e.feast={name:'分宴',duration:4,delay:.6,radius:1.65,limit:2,heal:24,refund:5,
      desc:'命中的敌战兵 4 秒内阵亡，原地落魂食，最多两份。落地后 0.6 至 4 秒，1.65 格内最近的地面战兵争食。己方非英雄回 24 血、减 Q 冷却 5 秒，每兵限一次。敌方可踩碎。鬼王阵亡即止。',
      advice:'等锁魂差压住残兵再开 E，让受伤的普通地面战兵接食。落点太深就撤',
      counter:'让前排或英雄先踩碎魂食，或用机械顶住饕餮'};
    e.signature.desc+=' 「分宴」'+e.feast.desc;
    e.desc+=' 「分宴」'+e.feast.desc;
    e.timing='自动等多人、收残或救急。还魂判定鬼王是否不足半血以汲取前为准。';
  }
  {
    const d=races[0].defs.mage,q=d.skill,e=d.advanced;
    q.aidXp=30;q.aidMin=12;
    q.desc+=' 未满四级时，为近 3 秒受伤的其他战兵实回至少 12 血，若治疗前不足半血或有护体，得 30 经验。每次限一人，同次受伤只算一次。';
    e.suture={name:'留针',duration:4,delay:.6,limit:2,reach:2.25,travel:1.5,heal:36,silence:2,lag:1.2,
      desc:'至多两名普通伤兵，优先护体再选低血。4 秒内各一次。持盾主击打伤敌战兵，禁法 2 秒、普攻至少等 1.2 秒。或移开 1.5 格回国手 2.25 格内，回 36 血并解定身减速。前 0.6 秒预警，提前命中须届时仍持盾且敌在射程内。国手阵亡即止。',
      advice:'让校尉举盾开 E，持盾命中封脉。顶不住就把带针伤兵撤回国手身旁复诊',
      counter:'看见留针，拉开等护体消失，或截住退路、逼退国手'};
    const base=e.baseDesc+' 满血也可洗墨解控。';
    e.desc=e.desc.replace(e.baseDesc,base).replace('解除减速、降攻速','解除定身、减速、降攻速');
    e.baseDesc=base;
    e.signature.desc=e.signature.desc.replace('解除减速、降攻速','解除定身、减速、降攻速')+' 「留针」'+e.suture.desc;
    e.desc+=' 「留针」'+e.suture.desc;
    e.timing='自动优先解禁法、定身或抢救重伤。小伤留给甘霖。';
  }
  {
    const d=races[1].defs.vanguard,q=d.skill,e=d.advanced;
    d.trait='普攻使地面部队中蛇毒 3 秒，每秒 5 点木元素基础伤害，重复命中刷新。';
    d.desc=d.style+'。'+d.trait;
    q.fang={reach:4.6};
    q.desc+=' 圈外另绞住 4.6 格内一个已中己方蛇毒的敌方地面战兵，优先右键点名。';
    q.timing='先普攻击中，再用绞缠拦住射程边缘的逃兵。灼烧不能代替蛇毒。';
    e.coil={name:'牵猎',reach:3.5,delay:1.2,limit:6.5,travel:2,duration:.5,
      desc:'出手前至少四成血的地面战兵若存活，指定蛇君 3.5 格内最近的普通地面战兵接应。1.2 秒后猎物若仍有己方蛇毒，向接应兵拖最多 2 格。双方距离猎物须各在 6.5 格内且猎物可见。受地形和挡路部队阻隔。',
      advice:'点名中毒后排开 E，横移接应兵把它拉出掩护。也能先开 E 再补蛇毒，或直接收残',
      counter:'解毒、脱离视野、撤出 6.5 格，或用前排挡住拖行，击杀接应兵也可中断'};
    const desc='4.1 格内优先右键点名，否则优先收残兵、找中毒地面战兵，造成 63 点伤害，出手前不足四成生命时翻倍。';
    e.desc=e.desc.replace(e.baseDesc,desc)+' 「牵猎」'+e.coil.desc;
    e.baseDesc=desc;
    e.signature.desc+=' 「牵猎」'+e.coil.desc;
    e.timing='自动优先收残，有接应且已中毒或能及时补毒时也会主动牵猎，危急时提前开蜕鳞护身。';
  }
  // 雷音鹿只借一跳，惊蛰移位时会失去自身周围的保护。
  {
    const d=races[2].defs.mage,q=d.skill,e=d.advanced;
    d.conduct=q.conduct=true;
    d.trait='普攻向目标 2.95 格内最多两敌各弹射 35% 伤害。仅弹到一名非建筑目标时可再跳一次，限可见目标。';
    d.desc=d.style+'。'+d.trait;
    q.desc+=' 若只弹到一名非建筑目标，可从它再跳 3 格补足第二敌，不能重复命中。';
    q.timing='可点前排经中排跳至后排。自动优先多目标。只有主目标能引导惊蛰。';
    e.bolt={name:'引雷',memory:3,reach:9,link:4.5,radius:2.25,delay:1,
      desc:'普攻或春雷的主目标若为战兵，命中后留雷印 3 秒。它在 4.8 格外、9 格内可见时，星转选中的普通战兵若距它不超过 4.5 格，可把惊蛰移到它脚下，1 秒后打击原地 2.25 格。星转仍在自身处立即生效。',
      advice:'让普通战兵接近敌后排，右键点名后用春雷接惊蛰。遇突袭可改点近敌，留在身边解围',
      counter:'一秒内走出雷圈，击杀鹿君、击杀或拉开接应兵，或让落点失去敌方视野'};
    e.desc+=' 「引雷」'+e.bolt.desc;
    e.signature.desc+=' 「引雷」'+e.bolt.desc;
    e.timing='近身有敌优先原地施放，右键点名带雷印的远敌可强制移位。落雷时接应兵需仍是普通战兵且距落点不超过 4.5 格。';
  }

  {
    const d=races[3].defs.mage,q=d.skill,e=d.advanced;
    q.mist=true;
    q.desc+=' 「洗痕」另为一名受伤普通战兵清除尚未触发的元素与精神积累。优先单项层数高者，再选低血比。已经生效的状态与保护期不变。';
    q.timing='先等伤兵接近三层。危急时照常群疗。自动会抢救已有两层的伤兵。';
    e.forget={name:'还时',delay:.6,duration:4,lag:1.2,
      desc:'主目标为存活的非机械战兵时，由引灯中战技剩余冷却最长的一名普通战兵接灯。第 0.6 至 4 秒，目标普攻主击我方普通战兵，本击照常，下次普攻延后 1.2 秒，接灯者战技立即就绪。仅一次。',
      advice:'先用普通兵战技，再点名正追击它的敌兵开断前尘。接灯者要活到敌军出手，记得再放一次战技',
      counter:'改打英雄、用技能或撤开等四秒。击杀河母或接灯兵也能打断'};
    e.desc+=' 「还时」'+e.forget.desc;
    e.signature.desc+=' 「还时」'+e.forget.desc;
    e.timing='须有普通兵的战技在冷却。自动优先有接灯者的战机，也会救急、收残或打建筑。接灯者晋升或河母阵亡即中断。';
  }

  {
    const d=races[0].defs.warden,q=d.skill,e=d.advanced;
    q.brace={reach:3.5,distance:1.25,lock:4};
    q.desc+=' 「推拒」定阵护体期间，背后 3.5 格有普通地面远程战兵时，首次普攻打伤仍存活的地面近战战兵，将其向外推至多 1.25 格。墙和部队会挡住，受推后 4 秒内不再被推。';
    q.timing='守在弩手或医官前面，面向突进兵开定阵。绕到背后或提前破护可以拆解。';
    e.bar={name:'合闸',min:2,reach:5.5,limit:6.5,width:.75,delay:.6,duration:4.5,cap:2,root:1.6,
      desc:'连接 2 至 5.5 格内的普通地面战兵。优先穿过右键点名的地面战兵，再选线上的可见地面敌兵较多者，同等优先近战、再选较远者。第 0.6 秒起至 4.5 秒前，前两名主动移动触线的敌方地面战兵各定身 1.6 秒一次，仍能攻击和施法。两端可移动，超过 6.5 格、隔墙、阵亡或接应者晋升时断开。双方须看得见对方。',
      advice:'让普通盾兵守一端，上将横移截住增援，或折返把弩手护在身后',
      counter:'停步射击、先送两兵过线或从侧翼绕行。击杀一端也能断线，空军不受影响'};
    e.desc+=' 「合闸」'+e.bar.desc;
    e.signature.desc+=' 「合闸」'+e.bar.desc;
    e.timing='封关可打 3.5 格内空军，合闸只截地面移动。护体剩两秒以上时自动留招，后排被贴、能收残或自身半血时提前开。';
  }

  {
    const d=races[1].defs.mage,q=d.skill,e=d.advanced;
    q.timing='在普攻射程开妖风，让巴蛇、毕方或巫狐先铺毒火。敌人贴近后再用九尾惑心。';
    e.lure={name:'离间',delay:.6,duration:4.5,radius:3.5,power:26,
      desc:'标记一名受伤后存活的敌战兵，优先点名，再选已染我方毒火者、近者。第 0.6 秒起至 4.5 秒前，它和 3.5 格内非机械战友中，谁先普攻我方战兵，若标记者带我方毒火且两敌可见，本击含分击失效，天狐转击另一人，造成 26 精神伤害。标记者先打则转给最近战友。仅一次，离群出手或无毒火也消耗。天狐阵亡即止。',
      advice:'妖风掩护普通兵铺毒火。敌人抱团冲入时，点名重击手开大。出手前补上毒火也有效',
      counter:'与同伴拉开超过 3.5 格，或清掉毒火再普攻，均可消耗标记。也可等印记消退或先杀天狐'};
    e.desc+=' 「离间」'+e.lure.desc;
    e.signature.desc+=' 「离间」'+e.lure.desc;
    e.timing='自动优先打多名战兵、收残、借毒火离间，或自身不高于75% 生命时反打。单个工人不会引出大招。';
  }

  {
    const d=races[2].defs.warden,q=d.skill,e=d.advanced;
    d.trait='普攻无视战技或英雄技提供的护体减伤。不会为队友移除护体。';
    d.desc=d.style+'。'+d.trait;
    q.starCut={duration:3,xp:36};
    q.desc+=' 「合练」未满四级借势打伤存活的敌战兵，3 秒内另一名己方普通战兵普攻主击打伤它，剑魄得 36 经验。同一目标同时只记一人。';
    q.timing='先用镜花灵减速，或等敌军开护体，再点名施放。让普通天女跟进主击。';
    e.plume={name:'寄剑',reach:4.5,limit:6.5,range:9,duration:5,delay:.6,cap:2,
      desc:'打伤敌战兵后，剑寄给身边 4.5 格内离主目标最近的普通地面战兵。第 0.6 秒起至 5 秒前，同伴普攻主击打伤仍存活的敌地面战兵，若敌在剑灵近战范围外、9 格内可见，剑灵可透支一次穿护普攻，最多两次。两人相隔超过 6.5 格、隔墙、阵亡或同伴晋升即断。',
      advice:'靠近普通天女或镜花灵，点名她身边的前排开 E。剑灵可以后撤，让同伴继续普攻',
      counter:'贴住剑灵，拉开两人或先压接剑兵。空军与建筑不受追剑影响'};
    e.desc+=' 「寄剑」'+e.plume.desc;
    e.signature.desc+=' 「寄剑」'+e.plume.desc;
    e.timing='手动指定目标可改变接剑者。自动避开孤身工人。追剑占用自身普攻间隔，受剑意长生影响。';
  }

  {
    const d=races[3].defs.heavy,q=d.skill,e=d.advanced;
    q.toll={name:'引火',duration:4};
    q.desc+=' 「引火」打伤仍在运作的防御建筑，4 秒内替一名普通地面战兵承接一次自动射击。轿须可见且在射程内。';
    q.timing='先让普通兵接敌，再撞塔或主城。残血时可关自动。';
    e.convoy={name:'接驾',min:3,radius:9,limit:10,meet:2.5,cap:2,delay:.6,duration:6,
      catchUp:1.85,carry:1.6,carryTime:3,wind:4,
      desc:'3 至 9 格内基础移速最慢的两名普通地面战兵接驾，同速选近。第 0.6 秒起至 6 秒前，向轿行进移速 +85%。相距 2.5 格内换肩，两者移速 +60% 共 3 秒，该兵攻速 +50% 共 4 秒。定身暂停但仍计时，隔墙、超 10 格、阵亡或晋升中断。',
      advice:'让判官或巨傀沿原路赶来，帝辇掉头迎接。换肩后一起冲城或回防',
      counter:'定住一方，逼两人分开或隔墙，拖到战鼓结束再追'};
    const extra=' 「接驾」'+e.convoy.desc;
    e.desc+=extra;
    e.signature.desc+=extra;
    e.timing='移速和攻速各取最高。自动在接敌或急救时开。';
  }

  {
    const d=races[0].defs.flyer,q=d.skill,e=d.advanced;
    q.ember={name:'火引',duration:4};
    q.desc+=' 「火引」打伤后仍存活的主目标留记 4 秒，可延长横云航线。标记不提供视野。';
    q.timing='斥候已破云时可直接接 E，或给另一队敌人留火引。';
    e.skyway={name:'横云',delay:1.1,width:1.2,extend:3,duration:2.6,limit:3,cap:3,
      desc:'从施法位置划向目标原位，主目标有火引或破云时再延伸 3 格。1.1 秒后，沿线 1.2 格内最多 3 名可见敌方远程战兵普攻射程缩至 3 格，持续 2.6 秒。优先靠近落点者。建筑与技能不受影响。',
      advice:'让斥候先破云，侧飞对准一排射手。盾弩要跟上时再开齐射',
      counter:'横移出航线、贴近到 3 格或改放技能。预警时击落云阙可中断'};
    const sig=e.signature,old=sig.desc;
    sig.sails=true;
    sig.desc='自身与 4 格内两名战兵减伤 24%，持续 4 秒。优先近处普通兵，跳过已有更强或长效同等护体者。';
    const base='7.2 格内优先命中指定目标。对建筑伤害 132，对部队减半。';
    e.desc=e.desc.replace(old,sig.desc).replace(e.baseDesc,base);
    e.baseDesc=base;
    const extra=' 「横云」'+e.skyway.desc;
    e.desc+=extra;
    sig.desc+=extra;
    e.timing='右键点名后按 E。预警期间云阙阵亡则中断。自动优先威胁部队的远程兵和防御建筑。';
  }

  {
    const d=races[1].defs.heavy,q=d.skill,e=d.advanced;
    q.stomp=true;
    q.timing='普攻只对地，踏雷能打空军。单个战兵预计从半血以上降至半血以下时，自动踏雷也会出手，方便猎狼接应。';
    e.thunder={name:'分群',radius:2.6,limit:3,delay:1.1,distance:1.8,
      desc:'以右键点名的可见地面战兵原位为震心，未指定时优先选护卫多、能把敌兵震向夔王的位置。1.1 秒后，震心 2.6 格内除该兵外，最近的至多 3 名可见敌方地面战兵向外推至多 1.8 格。墙和部队会挡住。夔王阵亡则中断。',
      advice:'点名敌前排，让驳和猎狼围住它。也可点后排，把近战兵震向己方',
      counter:'预警时散开、击杀夔王，或用前排挡位。震心不追人，点名者能走动'};
    const extra=' 「分群」'+e.thunder.desc;
    e.desc+=extra;
    e.signature.desc+=extra;
    e.timing='先用踏雷打密集敌军，再分开护卫。点名者阵亡也会震开周围战兵。空军只受原有伤害和减速。';
  }

  {
    const d=races[2].defs.flyer,q=d.skill,e=d.advanced;
    q.song=true;
    q.timing='平时在自己身边治疗。晋升后可先唱再开大，让前线接唱。提前唱会推迟下一轮治疗。';
    e.wake={name:'借歌',radius:q.radius,delay:1,duration:6,
      desc:'落点 4.2 格内最近的己方普通地面战兵接歌。起调 1 秒后至第 6 秒前，可按 Q 一次，改在该兵周围 4.2 格恢复 23 生命，天舟可飞走。可提前施放，剩余冷却加到下次。任一阵亡或接歌者晋升即中断。',
      advice:'右键点名御剑客身边的敌人开 E，飞去另一线后按 Q 救回剑阵',
      counter:'起调时集火带音符的接歌兵，或逼天舟提前交出下一次鲸歌'};
    const extra=' 「借歌」'+e.wake.desc;
    e.signature.desc+=extra;
    e.desc+=extra;
    e.timing='星转仍在天舟身边。自动偏向战兵与能接歌的位置，借歌优先救重伤或多人。';
  }

  {
    const d=races[3].defs.flyer,q=d.skill,e=d.advanced;
    q.eye=true;
    q.timing='满血遇孤兵可先等。能收残、压到四成以下、触发破甲或遇敌英雄时，自动也会先放。';
    e.pursuit={name:'留影',reach:3,delay:.8,duration:5,radius:2.6,step:1.4,distance:2.4,limit:10,
      desc:'打伤战兵后，在幸存的地面主目标脚下留影，否则在落点 3 格内选可见地面敌兵，先移动、再看血量是否至少四成，同等选近。第 0.8 秒至第 5 秒前，普通地面友军在影旁 2.6 格内且该敌离影至少 1.4 格，拉回最多 2.4 格一次。墙和部队可挡。天鸢阵亡、离敌超 10 格或丢失视野即断。',
      advice:'点名后排，让锁魂差或饿鬼群踩影。也可回身点追兵，帮挑灯女退走',
      counter:'守在影旁继续射击、逼走踩影兵或击退天鸢。只守正面时可等五秒再追'};
    const desc='6.35 格内优先右键点名，否则选生命比例最低的敌方部队。伤害 63，出手前生命不足四成时翻倍。';
    e.desc=e.desc.replace(e.baseDesc,desc)+' 「留影」'+e.pursuit.desc;
    e.baseDesc=desc;
    e.signature.desc+=' 「留影」'+e.pursuit.desc;
    e.timing='自动找残兵，普通兵能踩影时也可提前断法。引灯仍在天鸢身边。工人和守兽仅可手动选作目标，不能留影。';
  }

  {
    const d=races[0].defs.heavy,q=d.skill,e=d.advanced;
    q.batter=true;
    q.desc='9.45 格内，手动优先右键点名。未点名或自动时优先建筑。同类选最近者。建筑伤害 102，部队减半。';
    q.timing='留给塔或残兵。手动点名追兵，可越过建筑先救前排。';
    e.breach={name:'断援',delay:.8,duration:6,wait:2.2,cap:2,radius:3,pause:4,
      desc:'第 0.8 秒起至第 6 秒前，点兵断援，落点 3 格内最多两名可见敌方地面战兵普攻我方普通地面兵时，各延后 2.2 秒一次。点楼改为封垒，普通地面兵以普攻主击打伤该已完工建筑，停修停火 4 秒一次。重楼阵亡中止等待。',
      advice:'点守塔，让普通盾弩跟进封垒。援军已到就点兵，保护前排撤退',
      counter:'让射手离开落点、改打英雄或调空军。守楼时先赶开普通地面兵'};
    e.desc+=' 「断援」'+e.breach.desc;
    e.signature.desc+=' 「断援」'+e.breach.desc;
    e.timing='点名后按 E。坚阵仍护重楼身边。封垒不影响出兵与研究。';
  }

  {
    const d=races[1].defs.flyer,q=d.skill,e=d.advanced;
    q.firewing=true;
    q.timing='先让驳或豪彘接敌，再从侧面用焚羽清残兵。施放赤天流焰后仍能移动。';
    e.swoop={name:'熏目',delay:1.2,duration:3,reach:8,support:6.5,cap:2,
      desc:'命中可对空战兵 1.2 秒后，若该敌可见且仍带我方灼烧，神鸟和普通地兵在它两侧夹角至少 60°，使其 3 秒不能普攻对空，最多两人。神鸟距敌须在 8 格内，地兵 6.5 格内。',
      advice:'让豪彘守正面，侧飞点射手。见熏目再让普通毕方进场',
      counter:'退离地兵、解掉灼烧或击落神鸟。仍能打地、用技能，塔不受影响'};
    e.desc+=' 「熏目」'+e.swoop.desc;
    e.signature.desc+=' 「熏目」'+e.swoop.desc;
    e.timing='右键点名后按 E，可在预警中飞向侧面。自动偏向能与普通地兵形成夹角的对空战兵和密集敌群。';
  }

  {
    const d=races[2].defs.heavy,q=d.skill,e=d.advanced,sig=e.signature,old=sig.desc;
    q.shell=true;
    q.timing='接战前让队友进 3.35 格。已有山河庇佑时，等强盾将尽再补 Q。';
    sig.bulwark=true;
    sig.desc='自身与 4 格内至多两名战兵减伤 28%，持续 4 秒。优先近处普通兵，跳过仍有强盾或同等长效护体者。';
    e.bulwark={name:'担山',delay:.6,duration:5,radius:5,width:1.65,cap:3,
      desc:'预警 0.6 秒后持续 5 秒。玄武站在可见敌方远程战兵与身后 5 格内普通地兵之间，距射线不超过 1.65 格，替其承接至多 3 次普攻。溅射仍有效。',
      advice:'让受伤月轮退到背后。被远程瞄准时，可放弃贴身震伤，提前开 E 护送撤退',
      counter:'换到侧面打，改用技能、近战或直接集火玄武。塔和野怪不受影响'};
    const extra=' 「担山」'+e.bulwark.desc;
    e.desc=e.desc.replace(old,sig.desc)+extra;
    sig.desc+=extra;
    e.timing='身边无敌人时，站在射程内的普通地兵与可见射手之间也可开 E。自动等敌军聚集、英雄近身、能够击杀，或后方地兵生命不高于 65%。';
  }

  {
    const d=races[3].defs.titan,q=d.skill,e=d.advanced;
    q.gong=true;
    q.timing='让锁魂差拖住追兵再开锣。先开末场能让碎面放大开锣的物理部分。';
    e.finale={name:'留骨',delay:3,radius:3,power:81,
      desc:'施放时在脚下画圈。3 秒后傀皇已走出 3 格，且圈内仍有普通地面战兵，就提前引爆一次碎骨，对圈内可见敌方部队造成 81 物理伤害。空爆也消耗，阵亡不再碎骨。未满足条件则保留。',
      advice:'让普通锁魂差留在圈内，傀皇退到挑灯女身后。想保留阵亡爆发就先留在圈里',
      counter:'离开骨圈让它空爆，或赶走接应的普通地兵。提前击倒傀皇，碎骨仍在阵亡处结算'};
    const base='4.05 格内手动优先攻击点名目标。建筑伤害 155，部队减半。';
    e.desc=e.desc.replace(e.baseDesc,base)+' 「留骨」'+e.finale.desc;
    e.baseDesc=base;
    e.signature.desc+=' 「留骨」'+e.finale.desc;
    e.timing='右键点名后按 E，再走出圈。自动优先重要建筑、收残和救援，不会替玩家移动。留骨不会提前触发丧钟或薪尽火传。';
  }

  {
    const d=races[0].defs.sage,q=d.skill,e=d.advanced;
    q.starfall=true;
    q.timing='手动点名后按 Q。让前排拖住追兵，等他们进入 2.25 格再落星。';
    e.sidereal={name:'换阵',delay:3,reach:4,cap:2,
      advice:'首轮给前排，三秒内走向弩手或云楼舟。要让原队续满六秒，就留在他们身边',
      counter:'首轮先拉开。第二轮前击倒国师，或让他在换阵时仍被禁法'};
    e.baseDesc='「换阵」立即和 3 秒后各以国师当前位置为中心，使 4.4 格内己方战兵攻速提高 44%，各持续 3 秒。齐射只在首轮发动。第二轮前阵亡或结算时被禁法，第二轮和移星取消。';
    e.signature.desc='第二轮，国师及 4 格内至多 2 名战技冷却中的普通战兵，Q 冷却减少 3 秒。优先首轮未加速者，再选最近者。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「移星」'+e.signature.desc;
    e.timing='第一轮后仍能走位和放 Q。可转向另一翼，或留在原队续速。';
  }

  {
    const d=races[1].defs.titan,q=d.skill,e=d.advanced;
    q.devour=true;
    q.timing='多人、英雄、可收掉或能压到半血以下的目标优先。也可等自己损血再吸。';
    e.eclipse={name:'传啸',close:4,cap:3,reach:3,delay:.65,window:4,
      advice:'近身开 E 封住前排。想压后排，在 4 格外先开，让接到追猎的普通驳或毕方绕到法师身边',
      counter:'看见追兵脚下的标记，让法师与它们拉开 3 格，或先击倒兽皇'};
    e.baseDesc='4.7 格内己方战兵攻速提高 49%，持续 6 秒。与追猎的攻速取高。';
    e.signature.desc='4 格内有可见敌战兵，立即禁法最多 3 人 2 秒，优先点名、未受压制者和法师或英雄。否则「传啸」交给本次追猎的普通战兵。0.65 至 4 秒内靠近可见敌方术士、精锐法师或英雄 3 格，禁法一人 2 秒。全队共一次，兽皇阵亡中断。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「吞声」'+e.signature.desc;
    e.timing='普通战兵晋升后不能再传啸。敌军已贴近就先打断，想追击则留给接应兵到场时。';
  }

  {
    const d=races[2].defs.sage,q=d.skill,e=d.advanced;
    q.swordRain=true;
    q.timing='配合剑域打密集援军。星宗研习后也可先用剑雨，再开星转回转战技。';
    e.blade={name:'分锋',delay:1.5,radius:3,cap:3,share:.2,
      advice:'点名战兵立即破甲。点建筑分三剑，迫使守军决定进圈护城还是散开避战',
      counter:'让耐打的战兵进入金圈挡剑，或撤出 3 格保兵。击倒剑冕、断开视野也能止住余剑'};
    e.baseDesc='点兵立即打出半伤。点建筑触发「分锋」，先打 40%，1.5 秒后余下三剑每剑 20%，各由 3 格内最近的可见守军挡一剑，余剑落回原建筑。';
    e.signature.desc='点兵立即使落点 3 格内最多 3 名可见敌战兵破甲。点建筑只破甲挡剑后受伤存活的战兵。物理易伤 20%，持续 5 秒。工人不挡剑。剑冕阵亡、建筑被毁或结算时不在视野内，余剑消散。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「剑域」'+e.signature.desc;
    e.timing='先右键指定战兵或建筑再按 E。无守军可直接拆城，有守军可留剑雨追打。自动优先主城、分矿和防御建筑，也会寻找密集战兵或英雄。';
  }

  {
    const d=races[3].defs.sage,q=d.skill,e=d.advanced;
    q.docket=true;
    q.desc='8.35 格内优先选可受精神伤害的敌战兵，取生命比例最低者。精神伤害 42，不足四成时翻倍。机械与建筑免疫。';
    q.timing='自动等目标不足四成或能收掉再出手。雾中、机械或落单工人不会诱发点卯。';
    e.edict={name:'勾名',first:.5,delay:.8,duration:4,limit:10,
      advice:'大判右键点名再按 E。两名普通战兵就位就先勾名，孤身则等敌人不足四成',
      counter:'撤出敌方视野或与大判拉开到 10 格外。也可先击倒大判，或拦住第二名普通兵'};
    e.baseDesc='8.8 格内优先右键点名。敌战兵不足四成生命立刻打双倍，否则先打半伤并「勾名」。工人、守兽只受直击，残血仍翻倍。';
    e.signature.desc='落点 3 格内至多 3 名可见敌战兵普攻伤害降低 20%，持续 5 秒。勾名 4 秒内，两名不同普通战兵各用普攻主击打伤目标，最早 0.8 秒后追加一次原伤。大判阵亡、目标脱离视野或相隔超 10 格即断。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「朱批」'+e.signature.desc;
    e.timing='自动只打战兵，优先收残。两人能跟进且预计目标扛得住两击时，可以提前勾名。';
  }

  {
    const d=races[0].defs.titan,q=d.skill;
    d.brunt={range:5,step:120,limit:2,xp:40};
    q.chisel=true;
    const e=d.advanced;
    e.ram={name:'冲关',reach:7.8,travel:5.4,delay:.9,speed:9,radius:2.7,
      advice:'右键点远处的地面战兵或建筑再按 E。先让普通连弩到位，侧后有敌人就留在原地震击',
      counter:'横移离开预告落点，用地面兵挡路，或在落锤前定身神将。空军不怕冲关'};
    e.baseDesc='原地震击周围 4.3 格敌方部队。右键点 4.3 格外、7.8 格内可见敌方地面战兵或建筑，改为冲关。两式均不伤建筑。';
    e.signature.desc='命中的部队受到的物理伤害提高 20%，持续 5 秒。冲关在原地蓄力 0.9 秒，朝目标原位直冲至多 5.4 格。遇敌方地面单位或障碍即停，落锤只震周围 2.7 格地面部队。阵亡或定身打断，移动、停止或固守可取消，不退冷却。';
    e.desc=e.baseDesc+'（物理 44 + 土元素 24） 号令'+e.callDesc+' 「山崩」'+e.signature.desc;
    e.timing='坚阵只在起步时发动。自动冲关需明确点名、生命至少 45%、5 格内有普通地面战兵接应。若射手有望收掉落单敌人则留招。普攻与 Q 要等落锤后才能打。';
    q.desc='优先右键点名，否则先打建筑。3.2 格内对建筑造成物理伤害 120，对部队减半。普攻够到的建筑也能凿山。';
    q.timing='贴近主城可直接凿山。敌人绕到连弩身边时，右键点追兵再按 Q。';
  }

  {
    const d=races[1].defs.sage,q=d.skill,e=d.advanced;
    e.lava={name:'截流',reach:7.8,half:2.8,depth:.85,delay:1.1,duration:3,scale:.65,
      advice:'点远处地兵或建筑再按 E，横切增援路线。先让鸣砂蝎减速，追兵贴身就留近身焚天',
      counter:'沿来火方向前进或后退，绕过两端，或等火线熄灭。空军可飞越，击倒猿尊可灭火'};
    e.baseDesc='近身震击周围 4.85 格部队。右键点 4.85 格外、7.8 格内的可见敌方地面战兵或建筑，改为在目标原位横铺「截流」。两式均不伤建筑。';
    e.signature.desc='命中后灼烧 3 秒，每秒 6 点火元素基础伤害。截流预警 1.1 秒，火线长 5.6、宽 1.7 格，持续 3 秒。每名可见敌方地面部队首次踏入受 65% 伤害，猿尊阵亡即熄灭。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「熔流」'+e.signature.desc;
    e.timing='压阵留在猿尊身边。自动截流需要点名、普通地面战兵接应，且线上有两名敌方地兵或一名被持续减速、定身的地兵。';
    q.chisel=true;
    q.desc='7.3 格内优先右键点名，未点名优先建筑。对建筑造成 90 点伤害，普攻够到的建筑也能砸。对部队伤害减半。';
    q.timing='自动优先拆建筑，也会收掉残血战兵。手动可以先点敌方后排再按 Q。';
  }

  {
    const d=races[2].defs.titan;
    d.petals={range:2.8,power:.25,duration:2,xp:45,limit:3};
    d.skill.alms=true;
    const e=d.advanced;
    e.lotus={name:'还愿',range:4.25,delay:.6,each:60,cap:96,
      advice:'开金身承伤。回到普通伤兵旁再按 E 还愿，或守满五秒继续普攻回转慈航',
      counter:'改打圈外后排，等明王交盾再集火。剑魄可穿护，破护会清掉蓄莲，禁法可拖过还愿时限'};
    e.signature.scope='self';
    e.signature.desc='明王先自疗 32。金身抵挡敌方战兵和建筑的伤害可蓄莲，最多 96。起势 0.6 秒后再按 E「还愿」，提前结束自己的金身，把蓄量分给此时 4.25 格内最多两名普通地面伤兵，低血比优先，每人最多 60。破护、阵亡或到期清空。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「莲台普渡」'+e.signature.desc;
    e.timing='还愿不影响队友护体，不再发号令或重置冷却。自动优先危急伤兵，自己濒危时倾向守到最后一秒。';
    d.skill.timing='先疗伤再开不坏金身，借归剑回转慈航。自动按实际能恢复的生命判断。';
  }

  {
    const d=races[1].defs.worker,q=d.skill,e=d.advanced;
    q.school=70;
    d.trait+=' 筑巢 · 四级前每次完工建筑获得 70 经验，首次卷鳞留印另得 70。';
    d.desc=d.style+'。'+d.trait;
    q.desc+=' 期间首次扛住可见敌方地面战兵的普攻主击，标记攻击者原位至卷鳞结束。';
    q.timing='完工建筑每次 +70 经验，首次留印 +70，均到四级为止。撤工前先开卷鳞，援军赶到可借印反击。';
    e.recoil={name:'返震',delay:.7,reach:8,link:6,radius:2.25,
      advice:'用卷鳞引出射手，等赤尾驳就位再返震。想保住工人护甲，可点名近敌就地裂土',
      counter:'看到地印就走出圈，或先拆藏粮洞。击退卷鳞工、破护或断视野也能阻止返震'};
    e.baseDesc='近震伤害 31，身边 3 格敌军减速 30% 共 4 秒。可改在卷鳞地印返震，二选一。';
    e.signature.desc='命中者受到的物理伤害提高 20%，持续 3 秒。留印 0.7 秒后，借 6 格内穿山甲的卷鳞（含自己），在 3 格外、8 格内可见地印发动同等裂土，只打圈内 2.25 格可见敌方地面战兵，消耗该工人的剩余卷鳞。';
    e.timing='优先命中更多地兵的印，同数先用剩余护甲时间短的。点名 3 格内敌兵或无有效印时近震。追猎始终从甲王身边发出。';
    e.callDesc+=' 范围内没有友方战兵时，另给最多两名普通穿山甲 4 秒移速加成，低血比优先，不加攻速。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「岩刺·返震」'+e.signature.desc;
  }

  {
    const d=races[3].defs.worker;
    d.keeper={xp:7};
    d.skill.patch=24;
    d.skill.desc+=' 期间首次向受损寄魂栈交货，额外修复 24 点耐久。停修时无效。';
    d.skill.timing='运货将到遇袭分矿时开纸遁，或留给撤退。工人不必晋升就能补栈。';
    const e=d.advanced;
    e.paper={name:'买路',duration:6,delay:1,range:6.5,interval:1.5,limit:2,seal:2.5,
      advice:'守在寄魂栈旁，等返矿工人靠近再开门。让锁魂差留人，挑灯女撤出或回头集火',
      counter:'先断运货，逼退司祝或打掉寄魂栈。英雄、空军不吃封手，受封时仍能走位和施法'};
    e.baseDesc='修复 4 格内受损己方建筑各 100。最近未被停修的完工寄魂栈即使满耐久也可开门。';
    e.signature.desc='修复的建筑与开门的寄魂栈减伤 30%，持续 4 秒。司祝在栈边 4 格内守门 6 秒。1 秒后，交货时付一半主货（向下取整），使栈边 6.5 格内最近的可见普通地面战兵无法普攻 2.5 秒。每次间隔至少 1.5 秒，最多两名不同目标。无目标不扣，停修、毁栈或司祝离开和阵亡均关门。';
    e.timing='守门期间仍可采集，货物不足 2 份时不触发。移动离开会关门，已施加的封手保留。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「纸门·买路」'+e.signature.desc;
  }

  {
    const d=races[0].defs.avatar,q=d.skill,e=d.advanced;
    q.draft={duration:2.5,speed:1.4};
    q.desc+=' 实伤至少两名敌方地面战兵后，2.5 秒内按 M 移动提速 40%。';
    q.timing='落火压住密集地兵，再按 M 侧飞或脱离。进攻和追击不提速。';
    e.wingcut={name:'衔焰',delay:1.8,range:3,limit:2,root:1.6,share:.25,
      advice:'右键点耐打的地面战兵再按 E，随后转火。让盾弩围住跟兵，落火留到定身时',
      counter:'带火者单走，同伴离开它 3 格。也可击落御座或让带火者脱离敌方视野'};
    e.baseDesc='8.35 格内优先点名。未点名时优先建筑。对建筑伤害 175，对部队减半，点名地面战兵时改为四分之一。';
    e.signature.desc='落点 3 格内最近三名可见敌军灼烧 3 秒，每秒 6 点火伤。点名地面战兵使其衔焰。1.8 秒后定身它身边 3 格内最近两名可见的其他普通地面战兵 1.6 秒。带火者或御座阵亡、带火者脱离视野均中断。';
    e.timing='不点名可直接收残或拆楼。自动优先关键建筑，附近有普通兵接应时也会点名截援。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「龙焰余烬·衔焰」'+e.signature.desc;
  }

  {
    const d=races[1].defs.avatar,q=d.skill,e=d.advanced;
    d.trait='普攻向主目标 3.1 格内最近的两名可见敌人分击，各 30% 伤害。命中部队中毒 3 秒，每秒 5 点水元素基础伤害。';
    d.desc=d.style+'。'+d.trait;
    q.miasma=true;
    q.timing='巴蛇、鸣砂蝎先减速，蛇瘴直接伤害提高 40%。也可以先放蛇瘴挂毒，右键中毒地兵再按 E 分潮。';
    e.flood={name:'分潮',reach:8.25,delay:1.3,width:1.25,limit:10,cap:3,distance:2.2,slow:2,
      advice:'守矿用近身毒雨留人。侧击时让巴蛇或鸣砂蝎先手，点名接分潮，横移蛇祖改变推离方向',
      counter:'横移出水道，派空军切入，或在落潮前击杀蛇祖。分潮不会追着目标走'};
    e.baseDesc='近身毒雨立即打击 6.1 格内敌方部队，伤害 47、减速 30% 持续 5 秒。右键点名 8.25 格内已减速或中己方蛇毒的敌方地面战兵，再按 E 改放分潮。';
    e.signature.desc='两种命中均使部队中毒 3 秒，每秒 5 点水元素基础伤害。分潮在 1.3 秒后打击蛇祖当前位置至点名原位的水道，两侧各 1.25 格。取离原位最近的至多 3 名可见敌方地面战兵，各受 47 伤害、减速 30% 持续 2 秒，向两侧推开最多 2.2 格。';
    e.timing='离原位超过 10 格或蛇祖阵亡即中断。压阵始终在蛇祖身边立即结算。按停止取消点名后可手动放近身毒雨。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「九首剧毒·分潮」'+e.signature.desc+e.timing;
  }
  {
    const d=races[2].defs.avatar,q=d.skill,e=d.advanced;
    d.trait='普攻向主目标 3.75 格内最近的至多三名可见敌人弹射，每跳 42% 伤害。';
    d.desc=d.style+'。'+d.trait;
    q.cinders=true;
    q.desc+='副击优先可见战兵。';
    q.timing='等敌兵靠拢再用星火。鹏皇自动留 Q 等孤星结算，生命不超过 35% 时可先出手。';
    e.zenith={name:'孤星',delay:1.6,guard:2.25,reach:9,duration:2.2,
      advice:'点名落单射手或英雄，保留星火。敌兵靠拢时让天女和雷音鹿接弹射，敌兵后撤就抢点',
      counter:'普通战兵靠近接应，或在 1.6 秒内拉开到鹏皇 9 格外、断其视野或击落鹏皇。孤星生效后仍能移动'};
    e.signature.value=3;
    e.signature.desc='命中者攻速降低 25%，持续 3 秒。主击打伤且存活的敌方战兵被标记。1.6 秒后若身边 2.25 格内没有同队普通战兵，禁法并封普攻 2.2 秒。鹏皇阵亡、失去目标视野或相距超过 9 格即中断。';
    e.timing='工人、英雄与建筑不能接应。星转仍在鹏皇身边立即生效。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「星坠·孤星」'+e.signature.desc;
  }

  {
    const d=races[0].defs.worker,q=d.skill,e=d.advanced;
    q.craft={build:80,patch:40,manual:54,xp:120};
    d.trait='四级前完工一座建筑得 80 经验。补阙一次实修满 40 或手修累计每 54 点，得 120 经验。';
    d.desc=d.style+'。'+d.trait;
    q.desc='修复 3 格内已完工的己方建筑，各恢复 55 耐久。停修仍可用。无受损成楼时手动改修工地，不计经验。';
    q.timing='单次实修合计达 40 得 120 经验，四级后停止。';
    e.rivet={name:'架弩',reach:6,range:10,crew:5,delay:.8,flight:.9,duration:7,radius:1.35,power:36,root:1.4,
      advice:'先右键抢修目标，再按 E。留两名普通地兵在建筑旁，用普攻引弩',
      counter:'移出弩圈、从空中进攻，或击退大匠。拆楼和停修都能断弩'};
    e.baseDesc='修复 6 格内一座已完工己方建筑 160 耐久。优先正在修的，否则选耐久比例最低者。无受损成楼时手动可保工地。工地或停修时只修复和保护，不架弩。';
    e.signature.desc='该建筑减伤 25% 持续 4 秒。第 0.8 至第 7 秒前，楼边 5 格内两名不同的普通地面战兵，各可用普攻主击打伤楼旁 10 格内敌方地面战兵，引弩一次。';
    e.timing='0.9 秒后打原位 1.35 格内至多 3 名可见敌方地面战兵，物理 36，定身 1.4 秒。大匠离楼超 6 格、阵亡、毁楼或停修均断弩。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「固城·架弩」'+e.signature.desc+e.timing;
  }

  // A capital and the starting house supply 20. Later houses unlock the rest.
  {
    const d=races[3].defs.avatar,q=d.skill,e=d.advanced;
    q.reap={delay:1.25};
    d.trait='普攻对生命不足一半的部队增伤 60%。亲手击杀敌方战兵后，拘魄剩余冷却缩至至多 1.25 秒。工人、建筑和守兽不刷新。';
    d.desc=d.style+'。'+d.trait;
    q.timing='敌人不足四成血时伤害翻倍。击杀敌方战兵后，Q 剩余冷却缩至至多 1.25 秒。帝君得灯时若 7 格内有可护送的伤兵，自动 Q 留 1.25 秒。';
    e.watchfire={name:'回灯',hunt:5,carry:4,radius:4,threshold:.7,ward:3,reach:6,near:3,charges:2,cost:6,
      advice:'先打伤敌战兵，击杀得灯。再按 Q 追击，或按 M 飞向伤兵交灯，掩护其撤回',
      counter:'拉走残兵，别让帝君得灯。交灯后改打帝君，或贴近至 3 格内、用技能或溅射打受护者'};
    e.signature.desc='命中禁法 2 秒，副击优先战兵。打伤敌方战兵后 5 秒内亲手击杀敌方战兵（含本招）得灯。4 秒内再放 Q 耗灯，或按 M 移动，给 4 格内不足七成血、血比最低的普通战兵交灯。';
    e.timing='交灯后 3 秒内挡两次来自 3 格外敌方战兵的普攻主击。相距超过 6 格、晋升或阵亡即断。交灯使 Q 冷却至少 6 秒，期间击杀不缩时。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「更鼓·回灯」'+e.signature.desc+e.timing;
  }

  {
    const d=races[2].defs.worker,q=d.skill,e=d.advanced;
    d.trait='前 10 趟交货各得 4 经验。含苞单次为自身外友军合计实疗至少 16，得 80 经验。两项只在四级前生效。';
    d.desc=d.style+'。'+d.trait;
    q.dew={xp:80,min:16,loads:10,per:4};
    q.timing='自动优先救战兵，工人血量降到 45% 时也可触发。';
    e.lamp={name:'归灯',range:8.5,close:2.6,seconds:4,haste:2,heal:40,
      advice:'护矿直接 E。接伤兵先按 H 再 E，让标记的普通地兵撤到莲华身边。接到后记得复工',
      counter:'切莲华或拦伤兵，迫使莲华离开驻守。归灯不保护身边矿工'};
    e.baseDesc='通常为 3.3 格内友军护体 35%，持续 5 秒。H 驻守后若能归灯，护体只给自己。';
    e.signature.desc='自身与 4 格内最近两名友军解定身、减速与降攻速，战技减 2 秒。归灯选 3.3 格外至 8.5 格内血量比例最低且不超 75% 的己方普通地面战兵，解定身与减速，加速 25% 共 2 秒。4 秒内撤到 2.6 格内回复 40 生命，Q 就绪。离开驻守或阵亡中断。';
    e.signature.lamp=true;
    e.timing='先 H 驻守，按 E 后指挥伤兵撤向英雄。没有合适目标时正常群体护盾。';
    e.desc=e.baseDesc+' 号令'+e.callDesc+' 「拂尘·归灯」'+e.signature.desc;
  }

  const population=Object.freeze({
    min:20,max:100,defaultLimit:100,
    valid(n){return Number.isInteger(n)&&n>=this.min&&n<=this.max},
    normalize(n){return Number.isFinite(n)?Math.max(this.min,Math.min(this.max,Math.round(n))):this.defaultLimit}
  });
  const harvestTicks=72;
  const unitHealth=(d,level,hero=false)=>Math.round(d.hp*(1+.2*(level-1+Number(hero))));
  globalThis.DATA={races,upgrades,population,orderRange,harvestTicks,unitHealth};
})();

