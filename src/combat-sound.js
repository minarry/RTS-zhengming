// Emit one-shot layers only. The mixer owns camera placement, timing and voice limits.
(() => {
  'use strict';
  // Attack / response: sample, playback rate, level. Contact is a separate event.
  const attacks = {
    hammer:     ['wood', .79, .16, 'clash', .90, .075],
    wall:       ['clash', .73, .13, 'wood', .55, .102],
    volley:     ['twang', 1.2, .12, 'twang', 1.42, .092],
    siege:      ['wood', .51, .15, 'drum', .85, .17],
    balm:       ['silk', 1.5, .09, 'jade', 1, .044],
    rain:       ['twang', .94, .13, 'rush', 1.65, .195],
    lance:      ['rush', 1.8, .19, 'clash', 1.09, .116],
    comet:      ['silk', .73, .098, 'drum', 1.41, .137],
    h_warden:   ['rush', 2.13, .22, 'clash', .83, .148],
    h_titan:    ['bronze', .69, .158, 'drum', .67, .18],
    h_seeker:   ['paper', 1.82, .139, 'twang', 1.57, .10],
    h_avatar:   ['rush', .91, .23, 'drum', .79, .179],
    claw:       ['claws', 1.47, .168, 'wood', .88, .076],
    pounce:     ['claws', 1, .189, 'drum', 1.68, .11],
    spine:      ['claws', 1.94, .129, 'paper', 1.52, .144],
    quake:      ['drum', .78, .172, 'claws', .83, .129],
    foxfire:    ['rush', 1.43, .23, 'claws', 1.32, .139],
    flame:      ['claws', .82, .12, 'rush', .91, .25],
    venom:      ['paper', .87, .145, 'claws', 1.75, .145],
    boulder:    ['drum', 1.04, .149, 'wood', .52, .162],
    b_warden:   ['growl', 1.51, .155, 'claws', 1.18, .139],
    b_titan:    ['growl', .71, .195, 'wail', .53, .107],
    b_seeker:   ['splinter', .87, .176, 'paper', .66, .172],
    b_avatar:   ['rill', .6, .16, 'claws', .93, .163],
    petal:      ['jade', 1.5, .063, 'paper', .79, .093],
    blade:      ['clash', 1.57, .098, 'jade', .75, .068],
    moon:       ['jade', 1, .078, 'rush', 1.56, .17],
    shell:      ['drum', 1.21, .158, 'jade', .5, .084],
    lightning:  ['arc', 1, .182, 'jade', 1.5, .055],
    tide:       ['rush', .84, .22, 'jade', .67, .088],
    prism:      ['jade', 1.25, .069, 'arc', 1.5, .10],
    swords:     ['arc', .75, .145, 'clash', 1.76, .114],
    s_warden:   ['rush', 1.81, .157, 'jade', 1.26, .073],
    s_titan:    ['bronze', 1, .129, 'jade', .75, .09],
    s_seeker:   ['rill', 1.54, .131, 'silk', 1.5, .085],
    s_avatar:   ['arc', .7, .191, 'drum', .81, .16],
    paper:      ['paper', 1.27, .204, 'wood', 1.44, .084],
    chain:      ['clash', 1.26, .10, 'clash', .97, .098],
    lantern:    ['paper', .78, .15, 'wail', 1.17, .098],
    procession: ['drum', 1, .157, 'wail', .52, .126],
    mist:       ['wail', .89, .114, 'rush', 1.45, .173],
    eyes:       ['paper', 1.52, .165, 'wail', 1.4, .091],
    swarm:      ['paper', .85, .179, 'claws', 1.68, .125],
    verdict:    ['wood', .65, .159, 'wail', .68, .122],
    g_warden:   ['twang', .74, .143, 'wood', 1.15, .116],
    g_titan:    ['drum', .87, .154, 'splinter', .67, .213],
    g_seeker:   ['wail', .72, .117, 'rill', .84, .186],
    g_avatar:   ['paper', .99, .17, 'wail', 1.51, .11]
  };
  const colors=['silk','claws','jade','wail'];
  const get=(table,key,fallback)=>Object.hasOwn(table,key)?table[key]:fallback;
  // A private stream makes repeated attacks less mechanical without changing the sim.
  let seed=0x9754;
  function variation(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function strike(attack,race,secondary,empowered,opt,emit){
    const [a,speed,level,b,response,tail]=get(attacks,attack,attacks.wall);
    const drift=(.96+variation()*.08)*(empowered ? .86 : 1);
    if(secondary){
      emit(a,.063,speed*drift*1.14,level*.48,.22,0,0);
      return;
    }
    emit(a,0,speed*drift,level*.88,.39,0,1);
    emit(b,.036+variation()*.03,response*drift,tail*.75,.41,.025,0);
    if(empowered)emit(colors[race]||'bronze',.078,.67,.083,.57,-.04,1);
  }

  // Each unit has a Q and an E. The first transient and melody stay recognizable
  // across repeated casts. The shared middle layer identifies the mechanic.
  // [onset, rate, instrument, note spacing in ms, semitones from its native pitch...]
  const motifs=[
    { // Human: hammer rhythms, silk strings and bronze.
      worker:  [['wood',1.32,'silk',88,0,7],       ['bronze',.73,'wood',125,-7,0,5]],
      melee:   [['clash',.78,'bronze',115,0,-5],   ['gong',1,'reed',130,-7,0,5]],
      ranged:  [['twang',1.63,'jade',72,-5,7],     ['twang',.82,'silk',68,-5,2,7]],
      heavy:   [['wood',.56,'drum',114,3,-7],      ['rush',.74,'bronze',108,7,0,-12]],
      mage:    [['rill',1.33,'silk',144,5,9],      ['silk',.75,'bow',161,0,4,7]],
      flyer:   [['paper',1.69,'reed',76,5,-5],     ['rush',1.39,'silk',102,-5,7,12]],
      vanguard:[['rush',1.78,'wood',71,-3,4],      ['clash',1.48,'reed',82,-5,2,7]],
      sage:    [['arc',.75,'jade',135,7,-12],      ['jade',.67,'bow',141,7,2,9]],
      warden:  [['clash',1.21,'wood',82,-7,-3],    ['bronze',1.47,'reed',118,5,0,-5]],
      titan:   [['drum',.79,'clash',135,-7,-12],   ['gong',.75,'drum',154,4,-3,-9]],
      seeker:  [['paper',1.84,'flute',91,0,7],     ['arc',1.36,'twang',93,0,7,12]],
      avatar:  [['growl',1.27,'rush',116,5,-7],    ['growl',.68,'gong',133,7,0,-7]]
    },
    { // Beast: low calls, skin drums, dry rattles.
      worker:  [['splinter',1.41,'wood',78,0,-7],  ['drum',.91,'splinter',111,-5,5,-9]],
      melee:   [['claws',1.38,'growl',68,5,0],     ['growl',1.31,'drum',89,-3,2,7]],
      ranged:  [['paper',1.57,'splinter',64,2,9],  ['twang',1.28,'claws',73,7,2,-5]],
      heavy:   [['drum',.65,'arc',114,0,-7],       ['gong',.62,'growl',149,-5,2,-7]],
      mage:    [['rush',1.26,'wail',130,0,3],      ['wail',1.43,'choir',160,7,3,0]],
      flyer:   [['claws',1.78,'reed',91,-2,5],     ['rush',1.88,'arc',95,-5,2,9]],
      vanguard:[['paper',.74,'claws',117,-7,0],    ['growl',.79,'paper',131,5,-5,-10]],
      sage:    [['drum',1.16,'gong',108,0,-9], ['clash',.59,'rush',112,-9,0,7]],
      warden:  [['growl',.93,'growl',82,2,7],      ['claws',1.42,'drum',73,3,-5,3]],
      titan:   [['growl',.57,'wail',150,0,-9],     ['gong',.81,'wail',164,-7,3,-12]],
      seeker:  [['splinter',1.84,'twang',71,0,9],  ['splinter',.68,'paper',81,9,2,-7]],
      avatar:  [['rill',.63,'wail',108,3,-5],      ['growl',.89,'rill',124,5,-5,-12]]
    },
    { // Spirit: glass, water and breath. Three blast ultimates trace distinct arcs.
      worker:  [['rill',1.72,'jade',118,-5,4],     ['jade',1.42,'choir',137,0,7,12]],
      melee:   [['clash',1.66,'jade',93,0,7],      ['rush',1.93,'reed',80,-5,7,12]],
      ranged:  [['jade',1.23,'arc',76,-5,7],       ['jade',1.68,'jade',112,7,2,-5]], // 月寒
      heavy:   [['drum',.87,'bronze',142,-5,0],    ['gong',.67,'bow',161,-7,0,-5]],
      mage:    [['arc',1.41,'drum',88,7,0],        ['arc',.82,'reed',95,7,0,9]],
      flyer:   [['rush',.78,'bow',151,-5,2],       ['rush',.63,'rill',164,-9,5,-7]], // 潮退
      vanguard:[['jade',1.51,'paper',77,5,-5],     ['rill',.84,'bronze',122,7,2,7]],
      sage:    [['clash',1.42,'arc',71,7,2],       ['arc',1.66,'clash',78,-5,2,12]],
      warden:  [['rush',1.55,'jade',72,2,12],      ['clash',1.27,'flute',87,-5,4,7]],
      titan:   [['bronze',.91,'choir',145,-5,0],   ['gong',1.22,'jade',133,-12,-5,0]],
      seeker:  [['paper',1.25,'choir',141,4,0],    ['flute',1.33,'choir',154,4,9,7]],
      avatar:  [['arc',.95,'silk',68,0,12],        ['arc',1.81,'gong',78,12,5,-7]] // 星坠
    },
    { // Ghost: paper, hollow knocks and minor seconds.
      worker:  [['paper',1.32,'wood',81,5,0],      ['paper',.89,'bow',133,-7,0,1]],
      melee:   [['clash',1.11,'wail',122,-5,1],    ['clash',.62,'gong',104,0,-6,-7]],
      ranged:  [['paper',.83,'jade',98,1,-5],      ['wail',1.09,'flute',137,-5,1,0]],
      heavy:   [['wood',.68,'bronze',116,0,-5],      ['gong',.92,'choir',119,1,7,0]],
      mage:    [['rill',.78,'bow',141,3,0],        ['splinter',1.08,'silk',106,7,1,0]],
      flyer:   [['paper',1.71,'wail',89,7,1],      ['wail',1.54,'twang',97,5,-1,-7]],
      vanguard:[['claws',1.19,'paper',71,5,-9],    ['growl',.74,'claws',99,-5,5,-7]],
      sage:    [['wood',.86,'wail',105,1,-7],      ['wood',.52,'gong',152,0,1,-12]],
      warden:  [['twang',.68,'wood',79,-5,1],      ['twang',1.57,'bow',107,7,3,-6]],
      titan:   [['gong',.72,'bronze',142,-5,0],      ['gong',1.16,'splinter',91,7,1,-9]],
      seeker:  [['rill',.57,'flute',142,-5,1],     ['rill',.61,'choir',161,-7,0,-5]],
      avatar:  [['drum',1.41,'wood',85,1,-7],      ['bronze',.63,'drum',112,7,-5,-12]]
    }
  ];
  const mechanics={
    guard:['wood',.74], aegis:['jade',.75], mend:['wood',1.57],
    heal:['silk',1.5], fury:['drum',1.28], drain:['wail',.78],
    snare:['paper',.81], chain:['arc',1], shot:['twang',1.42],
    storm:['rush',.85], blast:['drum',.92], execute:['claws',1.22],
    shatter:['clash',.61]
  };
  // Noise transients need more gain than sustained, pitched layers.
  const levels={rush:.23,paper:.18,splinter:.17,arc:.16,claws:.16,drum:.15,
    jade:.089,bow:.12,choir:.12,flute:.116,gong:.114,wail:.108};
  const level=name=>get(levels,name,.136);
  function cast(kind,race,advanced,opt,emit){
    if(kind==='shattered'){
      emit('splinter',0,.71,.168,.43,0,1);
      emit('wail',.055,.69,.079,.53,.025,0);
      return;
    }
    const [body,rate]=get(mechanics,kind,mechanics.storm);
    const pair=get(motifs[race]||{},opt?.unit,null);
    const color=colors[race]||'silk';
    const phrase=pair?pair[advanced?1:0]:advanced
      ?[color,.75,'gong',123,0,-5,-12]:[color,1,color,91,0,7];
    const [head,speed,voice,gap,...notes]=phrase;
    const priority=advanced?3:2;
    emit(head,0,speed,level(head)*(advanced?1.17:1),advanced ? .58 : .39,0,priority);
    emit(body,advanced ? .097 : .054,rate,level(body)*(advanced ? .97 : .79),.46,0,advanced?2:1);
    for(let i=0;i<notes.length;i++){
      const last=i===notes.length-1;
      const gain=level(voice)*(advanced ? .94 : .79)*(last ? .9 : 1);
      emit(voice,.041+i*gap/1000,2**(notes[i]/12),gain,
        last?(advanced ? .94 : .51):gap/1000+.19,(i-1)*.08,
        i===0?priority:advanced?2:1);
    }
  }

  // Material is the defender's. A hit is deliberately short and quiet under a strike.
  const surfaces={
    轻甲:['paper',1.47],重甲:['clash',.78],机械:['bronze',1.38],建筑:['splinter',.61],
    金:['jade',1.64],木:['wood',1.14],水:['rill',1.38],火:['claws',1.27],土:['drum',1.26]
  };
  const reactions={
    金:['splinter',1.33,'clash',1.49],木:['wood',1.07,'paper',.73],
    水:['rill',1.15,'jade',.75],火:['rush',1.67,'claws',.84],
    土:['drum',.65,'splinter',.92],心:['wail',1.19,'bow',.69]
  };
  const outcomes={
    ward:'bronze',heal:'silk',cleanse:'rill',purify:'jade',breakTime:'splinter',
    slowTime:'drum',weakTime:'wood',hexTime:'rill',silenceTime:'wail',focus:'flute',
    fury:'growl',ready:'twang',surgeTime:'rush',beaconTime:'arc',burn:'claws',venom:'paper'
  };
  const orders={坚阵:'bronze',齐射:'twang',追猎:'growl',压阵:'drum',
    归剑:'clash',星转:'jade',还魂:'rill',引灯:'wail'};
  function effect(type,opt,emit){
    const {material='',race,hero,action,label='',command,reaction}=opt||{};
    const surface=get(surfaces,String(material).replace(/灵体$/,''),['wood',.88]);
    const color=colors[race]||'bronze';
    if(type==='hit'){
      const [sound,rate]=surface;
      emit(sound,0,rate*(.95+.1*variation()),level(sound)*.51,.185,0,0);
    }else if(type==='reaction'){
      const combo=get(reactions,reaction==='精神'?'心':reaction,reactions.心);
      emit(combo[0],0,combo[1],level(combo[0])*.86,.35,0,1);
      emit(combo[2],.085,combo[3],level(combo[2])*.72,.46,.05,1);
    }else if(type==='heal'){
      emit('silk',0,1.5,.058,.25,0,0);
    }else if(type==='combo'){
      const order=get(orders,String(label).replace(/号令$/,''),null);
      const sound=order||(command?color:'wood');
      emit(sound,0,(order||command) ? .84 : 1.46,level(sound)*.72,.36,0,1);
    }else if(type==='signature'){
      const sig=globalThis.DATA?.races[race]?.defs[opt.unit]?.advanced?.signature;
      const sound=get(outcomes,action||sig?.action||label,color);
      emit(sound,.125,1.12,level(sound)*.62,.44,-.035,1);
    }else if(type==='death'){
      if(hero){
        emit('gong',0,.69,.139,1.27,0,2);
        emit('bow',.14,.67,.109,1.14,0,2);
      }else if(material==='建筑'||material==='机械'){
        emit(material==='建筑'?'drum':'clash',0,.59,.147,.64,0,1);
        emit('splinter',.081,.68,.172,.51,.04,0);
      }else{
        emit(['bow','growl','jade','wail'][race]||'growl',0,.65,.097,.66,0,1);
        emit(surface[0],.05,.78,level(surface[0])*.47,.27,0,0);
      }
    }
  }
  globalThis.JZCombat={strike,cast,effect};
})();
