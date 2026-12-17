// Combat profiles shared by simulation, AI, tooltips and the matchup guide.
(() => {
  'use strict';
  const elements=['金','木','水','火','土'];
  const marks={
    金:{name:'破甲',color:'#ffe19a',duration:3,timer:'breakTime',desc:'受到的物理伤害增加 20%'},
    木:{name:'虚弱',color:'#aff299',duration:3,timer:'weakTime',desc:'普攻伤害降低 20%'},
    水:{name:'寒霜',color:'#92ddff',duration:2,timer:'hexTime',desc:'攻速降低 25%'},
    火:{name:'引燃',color:'#ffad87',duration:3,desc:'每秒 4 点火元素伤害'},
    土:{name:'沉重',color:'#eac39a',duration:2,timer:'slowTime',desc:'移速降低 30%'}
  };
  const stack={threshold:3,window:4,lock:3,resist:30};
  const canStack=(el,d)=>!!el&&!d.building&&d.element!==el;
  const physical='物理', mental='精神';
  // Defense, basic attack and (only when needed) element for skills.
  // A spirit row needs only its own element. Skills never pick a second one.
  const roster=[
    {
      worker:['轻甲',physical],melee:['重甲',physical],ranged:['轻甲',physical,'金'],
      heavy:['机械',physical,'火'],mage:['轻甲',mental],flyer:['机械',physical,'火'],
      vanguard:['重甲',physical,'水'],sage:['轻甲','土'],warden:['重甲',physical,'木'],
      titan:['机械',physical,'土'],seeker:['机械','金'],avatar:['机械','火'],
      base:['建筑',physical],tower:['建筑',physical]
    },{
      worker:['轻甲',physical,'土'],melee:['轻甲',physical],ranged:['重甲','木'],
      heavy:['重甲',physical,'土'],mage:['火'],flyer:['火'],
      vanguard:['轻甲','木'],sage:['重甲',physical,'火'],warden:['轻甲',physical,'金'],
      titan:['重甲',physical,'火'],seeker:['轻甲',mental,'土'],avatar:['水'],
      base:['建筑',physical],tower:['建筑',physical]
    },{
      worker:['木'],melee:['金'],ranged:['轻甲',mental,'水'],
      heavy:['土'],mage:['木'],flyer:['水'],
      vanguard:['水'],sage:['机械',physical,'金'],warden:['金'],
      titan:['土'],seeker:['木'],avatar:['火'],
      base:['建筑','金'],tower:['建筑','水']
    },{
      worker:['轻甲',physical],melee:['重甲',physical,'水'],ranged:['火'],
      heavy:['机械',physical,'土'],mage:['水'],flyer:['机械','金'],
      vanguard:['轻甲',physical],sage:['金'],warden:['机械',mental,'木'],
      titan:['机械',physical,'土'],seeker:['轻甲','水'],avatar:['木'],
      base:['建筑','火'],tower:['建筑',physical]
    }
  ];
  // [elemental amount, mental amount]. The balance remains physical.
  const splits={
    点星:[26], 千机齐鸣:[22], 陨铁天降:[30], 流火:[24], 踏雪:[14],
    破军追风:[0,16], 星陨:[24], 封关:[18], 千钧坠:[24],
    破云:[14], 风雷引:[42,18], 落火:[32], 龙息焚城:[75],
    裂土:[21], 裂喉:[0,6], 万刺攒身:[18], 踏雷:[16],
    大荒鸣震:[27], 九尾惑心:[0,40], 焚羽:[23], 赤天流焰:[32,14],
    绞缠:[17], 吞象:[23], 赤岩击:[30], 焚天煮海:[55],
    啮足:[8], 争食:[0,20], 吞日:[12,20], 穿心:[14,10],
    葬沙:[36,20], 蛇瘴:[35], 洪荒毒雨:[32,15],
    长虹贯日:[31], 分光:[17], 天河倾落:[45], 地脉回响:[31],
    春雷:[26], 惊蛰:[23,15], 天海倒悬:[61], 镜锁:[6,8],
    剑雨:[16], 万剑归一:[65], 流星斩:[20], 飞花逐月:[32,16],
    星火:[39], 烛照九天:[49,20],
    勾魄:[0,31], 幽都禁足:[16,20], 吹灯:[21,12], 长街引魂:[22,16],
    撞煞:[28], 断前尘:[26,25], 瞑目:[10,14], 纸鸢索魂:[0,38],
    抢食:[0,8], 饕餮:[0,40], 点卯:[0,42], 生死簿:[48,42],
    牵魂:[8,10], 散场:[0,38], 开锣:[20], 末场:[45],
    鬼市巡更:[29,30], 拘魄:[17,22]
  };
  const damaging=new Set(['shot','blast','chain','shatter','execute','drain','snare','storm']);
  function profile(total,element=null,elemental=0,psychic=0){
    const body=total-elemental-psychic;
    if(body<0 || elemental<0 || psychic<0 || (elemental && !elements.includes(element)))throw Error('技能分量配置错误');
    return {physical:body,element,elemental,mental:psychic};
  }
  function basic(type){
    return type===physical?profile(1):type===mental?profile(1,null,0,1):profile(1,type,1);
  }
  function describe(p){
    return [p.physical && '物理 '+p.physical,p.elemental && p.element+'元素 '+p.elemental,p.mental && '精神 '+p.mental].filter(Boolean).join(' + ');
  }
  function assign(d,role,kind,attack,skillElement=null){
    d.role=role;
    d.element=elements.includes(kind)?kind:null;
    d.armor=kind==='轻甲'||kind==='重甲'?kind:null;
    d.category=d.armor?'普通':d.element?'灵体':kind;
    d.immune=d.category==='机械'||d.category==='建筑';
    if(d.element)attack=d.element;
    d.attackElement=d.element||(elements.includes(attack)?attack:skillElement);
    if(skillElement&&skillElement!==d.attackElement)throw Error('多元素配置 '+d.name);
    d.basic=attack?basic(attack):null;
    d.attackType=!attack?'无普攻':elements.includes(attack)?attack+'元素':attack;
    for(const s of [d.skill,d.advanced]){
      if(!s || !damaging.has(s.kind)) continue;
      const [elemental=0,mind=0]=splits[s.name]||[];
      s.parts=profile(s.power,elemental?d.attackElement:null,elemental,mind);
      s.desc+='（'+describe(s.parts)+'）';
    }
    return d;
  }
  for(const [i,r] of DATA.races.entries())for(const [type,d] of Object.entries(r.defs)){
    const row=roster[i][type] || (d.building && !d.damage ? ['建筑',null]:null);
    if(!row)throw Error('缺少战斗属性 '+d.name);
    assign(d,type,...row);
  }
  const wild=[assign({},'guardian','重甲',physical),assign({},'guardian','轻甲','火'),assign({},'guardian','水')];
  const unit=e=>e.wild?wild[e.kind]:DATA.races[e.race].defs[e.type];
  const defense=d=>d.armor || (d.element?d.element+'灵体':d.category);
  const label=d=>defense(d)+(d.basic?' · '+d.attackType:'');
  const signed=n=>(n>0?'+':'')+n+'%';
  const physicalRes={轻甲:15,重甲:0,机械:10,建筑:0,金:20,土:20,水:0,木:-20,火:-20};
  const elementalRes={轻甲:0,重甲:15,机械:-15,建筑:15};
  function resist(b,channel,element){
    if(channel==='mental')return b.immune?100:b.element?-physicalRes[b.element]:0;
    if(channel==='physical')return physicalRes[b.element||b.armor||b.category];
    if(!b.element)return elementalRes[b.armor||b.category];
    return element===b.element?stack.resist:0;
  }
  const heroReduction=30;
  const heroDamage=(raw,hero)=>hero?raw*(100-heroReduction)/100:raw;
  // The simulation applies the hero factor at the shared damage entry point
  // (including periodic and direct damage). Forecasts include it here.
  const amount=(p,b,victim)=>heroDamage(afterArmor(p,b,victim),victim?.hero);
  function afterArmor(p,b,victim=null){
    let raw=0;
    if(p.physical)raw+=p.physical*(100-resist(b,'physical'))*(victim?.breakTime>0?1.2:1);
    if(p.elemental)raw+=p.elemental*(100-resist(b,'elemental',p.element));
    if(p.mental)raw+=p.mental*(100-resist(b,'mental'));
    return raw/100;
  }
  const immune=(p,b)=>!!(b.immune && p?.mental && !p.physical && !p.elemental);
  const scale=(a,t)=>amount(a.basic,unit(t),t);
  const siegeBonus={siege:80,boulder:60,procession:60,swords:45,h_titan:90,h_avatar:55};
  function specialty(a,b,hero=false){
    if(a.attack==='prism' && !a.building && (b.building||b.category==='机械'))return 35;
    if(b.building)return siegeBonus[a.attack]||0;
    if(b.role==='guardian')return 0;
    if(a.attack==='h_warden' && b.role!=='worker' && !b.air && b.range<=2)return 45;
    if(a.attack==='h_seeker' && b.air)return 70;
    if(a.attack==='b_titan' && (hero||b.role==='mage'||b.role==='sage'))return 45;
    return 0;
  }
  const primary=(a,b,hero=false)=>Math.round(heroDamage(amount(a.basic,b)*(100+specialty(a,b,hero)),hero))-100;
  function hint(d){
    if(d.immune)return d.building?'免疫精神，元素减伤 15%':'免疫精神，物理减伤 10%，元素易伤 15%';
    if(d.armor)return d.armor==='轻甲'?'物理减伤 15%，元素和精神无减免':'元素减伤 15%，物理和精神无减免';
    const value=physicalRes[d.element];
    return (value>0?'物理减伤 20%，精神易伤 20%':value<0?'物理易伤 20%，精神减伤 20%':'物理、精神无修正')+'，'+d.element+'元素减伤 '+stack.resist+'% 且免叠层';
  }
  function offense(d){
    const el=d.attackElement;
    if(!el)return '';
    const m=marks[el];
    return el+'元素累计 '+stack.threshold+' 次触发'+m.name+'，'+m.desc+'，持续 '+m.duration+' 秒。';
  }
  function trigger(p,b){
    const effects=[];
    if(p.elemental&&!b.building)effects.push(canStack(p.element,b)?p.element+' +1':'同属性免叠');
    if(p.mental&&!b.immune)effects.push('精神 +1');
    return effects.join(' · ');
  }
  const active=(mark,el)=>mark&&!mark.hits&&!mark.cleansed&&mark.time>stack.lock-marks[el].duration+1e-8;
  function status(e){
    const labels=[e.mindLock>1?'失神':e.mindHits?'精神 '+e.mindHits+'/3':''];
    for(const el in e.elementMarks){
      const mark=e.elementMarks[el];
      if(mark.hits)labels.push(el+' '+mark.hits+'/'+stack.threshold);
      else if(active(mark,el))labels.push(marks[el].name);
    }
    if(e.hexTime>0&&!labels.includes('寒霜'))labels.push('攻速降低');
    if(e.rootTime>0)labels.push('定身 '+e.rootTime.toFixed(1)+'秒');
    if(e.threadTime>0)labels.push(e.threadDelay>0?'牵丝 · '+e.threadDelay.toFixed(1)+'秒后可转魂':'可转魂 '+e.threadTime.toFixed(1)+'秒');
    if(e.soulTime>0)labels.push('丧钟 · 无需挂丝 '+e.soulTime.toFixed(1)+'秒');
    if(e.slowTime>0&&!labels.includes('沉重'))labels.push('减速');
    if(e.surgeTime>0)labels.push('疾行 '+e.surgeTime.toFixed(1)+'秒');
    if(e.beaconTime>0)labels.push('破云标记');
    if(e.silenceTime>0)labels.push('禁法');
    return labels.filter(Boolean).join(' · ');
  }
  globalThis.Affinity={unit,defense,label,describe,profile,basic,signed,elements,marks,stack,canStack,active,resist,afterArmor,heroReduction,heroDamage,amount,scale,immune,specialty,primary,hint,offense,status,trigger};
})();
