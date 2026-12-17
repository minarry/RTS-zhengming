// Run from repository root with node tools/tactic-duels.js.
// Four paired experiments run through Sim.command and Sim.step on an empty field.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim'])require('../src/'+f);
const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
function trial(map,{races,setup},variant,enabled){
  const cx=32,cy=32;
  const s=new Sim({map,races,fog:false});
  for(const u of s.entities)if(u.type!=='base')s._remove(u);
  s._cleanup();
  const sides=[[],[]];
  const events=[],firstAttack=[null,null],setups=[];
  const add=(side,type,x,y,level=1)=>{
    const u=s._spawn(side,type,{x:cx+x,y:cy+y},true);
    while(u.level<level)s._xp(u,u.nextXp);
    sides[side].push(u);
    setups.push({id:u.id,side,type,x,y,level});
    return u;
  };
  const send=(u,type,params={})=>{
    const err=s.command(u.team,{type,ids:[u.id],...params});
    if(err)throw Error(err);
  };
  const attack=(u,t)=>send(u,'attack',{target:t.id});
  const {hero,delay=0}=setup({add,attack},variant);
  send(hero,'promote');
  if(!enabled)s._startTactic=()=>{};
  const proc=s._tacticProc;
  s._tacticProc=function(f,t,label,amount=0){
    events.push({time:s.time,kind:f.kind,id:t.id,label,amount});
    return proc.apply(this,arguments);
  };
  const strike=s._strike;
  s._strike=function(u,t,d){
    firstAttack[u.team]??=s.time;
    return strike.apply(this,arguments);
  };
  return {s,hero,sides,events,firstAttack,setups,delay};
}
function play(spec,variant,enabled){
  const {s,hero,sides,events,firstAttack,setups,delay}=trial(map,spec,variant,enabled);
  let cast=false;
  while(s.time<30 && s.players.every(p=>p.pop>0)){
    if(s.time===delay){
      assert.equal(s.command(hero.team,{type:'advanced',ids:[hero.id]}),'');
      assert.equal(s.tactics.length,Number(enabled));
      cast=true;
    }
    s.step();
  }
  assert.ok(cast);
  if(!enabled)assert.equal(events.length,0);
  const live=sides.map(group=>group.filter(u=>u.hp>0));
  const survivors=live.map(group=>group.length);
  const hp=live.map(group=>group.reduce((n,u)=>n+u.hp,0));
  return {variant,enabled,hero:hero.id,delay,firstAttack,at:s.time,survivors,hp,events,setups};
}
function timing(distance){
  return {races:[0,2],setup({add,attack},variant){
    const hero=add(0,'melee',0,0,4);
    const line=[hero,...[-2,-1,1,2].map(y=>add(0,'ranged',0,y))];
    line.sort((a,b)=>a.y-b.y);
    for(const [i,u] of line.entries()){
      const enemy=add(1,'ranged',distance,i-2);
      attack(u,enemy);
      attack(enemy,u);
    }
    return {hero,delay:variant*3};
  }};
}
function flanking(x){
  return {races:[0,0],setup({add,attack},variant){
    // Both enemy units are on x=0. Reflecting half the line preserves all
    // initial attacker-to-enemy distances, even for the secondary target.
    const line=[-4.5,-1.5,1.5,4.5].map((y,i)=>add(0,'ranged',variant&&y>0?x:-x,y,i===1?4:1));
    const enemy=[-.75,.75].map(y=>add(1,'avatar',0,y));
    for(const u of line)attack(u,enemy[1]);
    for(const [i,u] of enemy.entries())attack(u,line[i+1]);
    return {hero:line[1]};
  }};
}
function promotion(race,type,wings=0){
  return {races:[0,race],setup({add,attack},variant){
    // Both candidates stand on the same wing. Only their promotion changes.
    const shield=add(0,'melee',wings?-4:0,0,4);
    const archer=wings?add(0,'ranged',-5,-.75,4):add(0,'ranged',-1.5,0,4);
    const flank=wings?[[-5,.75],[5,-1.5],[5,0],[5,1.5]]:[[-1,-2],[-1,-1],[-1,1],[-1,2]];
    const line=[shield,archer,...flank.map(([x,y])=>add(0,'ranged',x,y))];
    const n=wings||6,x=wings?0:Math.min(5,DATA.races[race].defs[type].range);
    const enemy=Array.from({length:n},(_,i)=>add(1,type,x,(i-(n-1)/2)*.95));
    for(const u of line.slice(1))attack(u,enemy[Math.floor(n/2)]);
    for(const [i,u] of enemy.entries())attack(u,line[i%line.length]);
    return {hero:variant?archer:shield};
  }};
}
function pack(race){
  return {races:[1,race],setup({add,attack},variant){
    const hero=add(0,'melee',0,0,4);
    const line=[hero,...[-2,-1,1,2].map(y=>add(0,variant?'ranged':'melee',0,y))];
    const enemy=Array.from({length:7},(_,i)=>add(1,'melee',1.5,i-3));
    for(const u of line)attack(u,enemy[3]);
    for(const [i,u] of enemy.entries())attack(u,line[i%line.length]);
    return {hero};
  }};
}

function row(label,spec){
  const run=enabled=>[0,1].map(v=>play(spec,v,enabled));
  const full=run(true),control=run(false);
  for(const [i,test] of full.entries()){
    assert.deepEqual(test.setups,control[i].setups);
    assert.equal(test.hero,control[i].hero);
    assert.equal(test.delay,control[i].delay);
  }
  return {label,races:spec.races,full,control};
}
function report(){
  const races=DATA.races.map((_,i)=>i);
  const time=Array.from({length:17},(_,i)=>row(i+8,timing(i+8)));
  const angle=Array.from({length:9},(_,i)=>{
    const x=(40+2*i)/10;
    return row(x,flanking(x));
  });
  const heroes=races.flatMap(r=>['melee','ranged'].map(type=>row(DATA.races[r].defs[type].name,promotion(r,type))));
  const troops=races.map(r=>row(DATA.races[r].defs.melee.name,pack(r)));
  const wings=[6,7,8,9].flatMap(n=>races.flatMap(r=>['melee','ranged'].map(type=>{
    const t=row(n+' 名'+DATA.races[r].defs[type].name,promotion(r,type,n));
    assert.deepEqual(t.full[0].setups,t.full[1].setups);
    assert.notEqual(t.full[0].hero,t.full[1].hero);
    return t;
  })));
  const all=[...time,...angle,...heroes,...troops,...wings];
  const win=r=>r.survivors[0]>0&&r.survivors[1]===0;
  const result=r=>{
    const [a,b]=r.survivors;
    if(!a&&!b)return '双方全灭';
    if(a&&b)return '未决 '+a+' 对 '+b;
    return (win(r)?'我方 '+a:'敌方 '+b)+'（'+(a?r.hp[0]:r.hp[1])+'）';
  };
  const summary=r=>result(r)+' · '+r.events.length;
  const table=(tests,col,a,b)=>[
    '| '+[col,a,b,'关新效果 · '+a,'关新效果 · '+b].join(' | ')+' |',
    '| --- | --- | --- | --- | --- |',
    ...tests.map(t=>'| '+[t.label,...t.full.map(summary),...t.control.map(result)].join(' | ')+' |')
  ].join('\n');
  const wins=(series,variant)=>series.filter(t=>win(t.full[variant])).length;
  const flankWins=wings.filter(t=>!t.full[0].survivors[0]&&win(t.full[1]));
  const extra=flankWins.filter(t=>!t.control[1].survivors[0]);
  const switches=series=>series.filter(t=>win(t.full[0])!==win(t.full[1])&&
    win(t.control[0])===win(t.control[1])).length;
  const intro=[
    '# 假如再等三秒',
    '把同一场小规模交锋打四遍。先换一次决策，再关闭新增的英雄战术重打两个选择。原有绝技、号令、英雄专属效果和被动都保留。',
    '在 '+time.length+' 种接敌距离中，有 **'+switches(time)+' 种**会因为开阵相差 3 秒而改变胜负，关掉拒马后这些差异消失。在 '+angle.length+' 种横向间距中，有 **'+switches(angle)+' 种**出现同样的现象，差别在于有没有从另一侧发起进攻。',
    '## 何时开拒马',
    '金城都护带 4 名神机连弩手，对阵 5 名月轮天女。双方各排成一列，从第 0 秒起向正对面的目标推进。只改金城都护开 E 的时刻。每轮对比完成后再将双方的初始距离增加一格。',
    '共 '+time.length+' 种初始距离，立即开阵赢了 '+wins(time,0)+' 场，等 3 秒赢了 '+wins(time,1)+' 场。阵地留在施法的位置，开早了容易走出掩护，开晚了可能已经挨过齐射。',
    '**表中列出获胜方与幸存人数**，括号内为剩余总生命，圆点后为本次新效果的实际触发人次。拒马记格挡，夹击记受影响人数，连猎记普攻重新就绪的人次。',
    table(time.map(t=>({...t,label:t.label+' 格 / '+t.full[0].firstAttack[1]+' 秒'})),'初距 / 敌方首击','立即开阵','等 3 秒'),
    '## 从另一侧进攻',
    '千机神射与 3 名神机连弩手集火同一艘应龙飞舰，敌方共 2 艘。两艘飞舰在同一条纵线上。把其中两名普通连弩手沿这条线镜像到另一侧，开局每名连弩手与两艘飞舰的距离都保持不变。英雄开局放 E。',
    '在 '+angle.length+' 种横向间距下，同侧赢了 '+wins(angle,0)+' 场，两侧赢了 '+wins(angle,1)+' 场。同侧拉得足够开也能满足夹角。两侧包抄还要顾及射程和接续时间。实验已摆好阵形，实战中还要付出绕路和分兵的代价。',
    table(angle,'横向间距（格）','同侧','两侧'),
    '## 提拔谁来带队',
    '固定 1 名玄盾校尉与 5 名神机连弩手。校尉和其中一名连弩手都是 4 级，每次只晋升一人，开战时放 E。每行对手为 6 名同类敌兵。敌方远程与校尉横向间隔 5 格，近战按自身射程起步。',
    table(heroes,'敌兵','金城都护','千机神射'),
    '敌人已经贴身时，拒马很难挡住攻击，但金城都护原本的减伤依旧有效。遇到月轮天女时，可以对照最后两列，看拒马保住了多少人。',
    '### 分兵后再选英雄',
    '还是上面这 6 人，两名候选人都在左翼。校尉站在左侧弩手前方 1 格，左右两排弩手各离敌军中线 5 格，左边 2 人，右边 3 人。全部弩手集火敌阵中间一人，校尉自行接敌。每一行都只改变晋升人选，两组开局立即放 E。',
    '为寻找能发挥夹击的场面，先试了不同翼宽、兵数和分队方式，再选取出现反例的 5 格、三人一翼布局。下表完整列出这一布局下的 8 种敌兵和 6 至 9 人四档规模。未决表示 30 秒时双方都有存活者，人数按己方、敌方排列。',
    '在这 '+wings.length+' 组对照中，'+flankWins.length+' 组是都护败、神射胜。关掉夹击后，神射在其中 '+extra.length+' 组由胜转败'+(extra.length?'（对阵 '+extra.map(t=>t.label).join('、')+'）':'')+'。其余结果还需结合原有技能和兵种特性判断。',
    table(wings,'敌方阵容','金城都护','千机神射'),
    '在试演中选「晋升人选」→「两翼 · 敌 9 人」→「神机连弩手」。再关闭新增阵法重试，检验神射的优势是否依赖夹击。也可以换成 7 名锁魂差，这时关闭阵法后神射仍能取胜。',
    '## 连猎要不要带满近战',
    '赤焰驳王分别带 4 名赤尾驳或 4 名棘背豪彘，开局放 E，集火敌方中间一人。敌军为 7 名同类近战，双方相隔 1.5 格。两套编制均占 5 人口，资源成本不同。关闭连猎后，兵种本身的射程、伤害类型和被动仍然会改变结果。',
    table(troops,'敌兵','带赤尾驳','带棘背豪彘'),
    '对阵御剑客时，赤尾驳队伍即使多次触发连猎仍然落败。把队友换成棘背豪彘，能保住更多人。对阵玄盾校尉则反过来，值得在晋升前先看清敌军的组成。',
    '## 复现与限制',
    '合计 '+all.length+' 个场景、'+(all.length*4)+' 场交锋。各场使用游戏本身的指令和战斗模拟，平地、无战争迷雾、无科技、满生命开场。除特别注明者外，士兵均为 1 级，英雄 4 级。己方手动放一次 E，双方均不放 Q，敌方无英雄。任一方战兵全灭或达到 30 秒即停。',
    '这些是为检验特定操作设计的确定性场景，固定出手顺序，省略经济、侦察、机动成本与后续增援。相邻距离是不同布阵，不能据此推算整局胜率或真人复玩意愿。',
    '在项目根目录运行 `node tools/tactic-duels.js` 可重建本页和[逐场记录](./duels.json)。记录含相对场地中心的坐标、英雄编号、首击时间和每次触发的对象。'
  ].join('\n\n');
  const dir='check/hero-tactics/';
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(dir+'duels.json',JSON.stringify({time,angle,heroes,troops,wings}));
  fs.writeFileSync(dir+'对照实验.md',intro+'\n');
  console.log(all.length+' scenarios, '+all.length*4+' skirmishes. Timing wins: '+wins(time,0)+' vs '+wins(time,1)+'. Formations: '+wins(angle,0)+' vs '+wins(angle,1)+'.');
}
module.exports={map,trial,timing,flanking,promotion,pack};
if(require.main===module)report();
