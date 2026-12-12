// Campaign scenarios use the live 20 Hz simulation, terrain, skills and navigation.
// Each chapter supplies an initial deployment, explicit goals and scripted opposition.
(() => {
'use strict';
const pos=(x,y)=>({x,y}),shift=(p,x,y)=>pos(p.x+x,p.y+y),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const list=s=>s.split(' ').filter(Boolean);
const goal=(map,foe,kind,sec,army,objective,hint,bonus)=>({map,foe,kind,sec,army:list(army),objective,hint,bonus});
const plans=[
 [
  goal(0,1,'bridge',125,'melee ranged ranged mage','夺取玉带坛，累计守住 18 秒','F2 选全军，按 A 再左击坛心。进圈后按 H 驻守，受击出现「可反击」时用 A 再进攻。','触发一次驻守反击'),
  goal(1,3,'siege',150,'melee warden warden titan heavy ranged mage','拆掉两座拦路箭塔','用陌刀卫挡近战。右键点塔，镇岳机关人与破城机负责拆塔。K 可查看建筑抗性。','让镇岳机关人存活'),
  goal(3,1,'sky',155,'seeker seeker avatar flyer ranged ranged mage','地面兵到前哨报到，截住三批飞兵','风筝斥候点敌机再按 Q 标记，云楼舟跟进。飞舰普攻只对地，可用落火打标记目标。','用破云标记敌军'),
  goal(4,2,'convoy',175,'melee ranged ranged mage warden heavy','护送墨工到山门彼端','先让战兵扫清沿途伏兵。点「护送」让墨工跟队，到达后留地面战兵接应。','墨工抵达时生命不低于一半')
 ],
 [
  goal(2,0,'hunt',100,'melee ranged ranged vanguard','截杀信使，抢回守军手中的夔鼓','信使将沿标记逃走。右键点中信使集火，等他生命不足四成时贴近，用 Q 裂喉收尾。','在 35 秒内夺回夔鼓'),
  goal(0,2,'silence',145,'melee warden warden titan mage ranged','追猎两位施法者','逐个点杀雷音鹿和月轮天女。天狗普攻禁法，猎狼对受伤目标增伤，半血以下用啮足。','吞日天狗使敌人禁法'),
  goal(4,0,'marsh',156,'heavy seeker seeker avatar vanguard mage ranged','守住渡口，击退三波来敌','选鸣砂蝎用穿心减速，再选相柳对同一目标施放蛇瘴。先后顺序很重要。','对减速目标触发毒沼伏击'),
  goal(3,3,'dragon',180,'heavy ranged ranged mage vanguard seeker avatar','击败玄渊蛟，再守九曲坛 8 秒','右键点蛟集火。站开避雷，英雄按 L 选天赋、E 开绝技。斩蛟后回坛接应。','让烬尾发动英雄技')
 ],
 [
  goal(2,1,'moon',130,'melee melee ranged ranged mage heavy','夺映月泉，击退两波倒影','御剑客顶在前面，天女右键选人群中央，再按 Q 分光。受伤后在泉边恢复。','让月轮天女使出分光'),
  goal(4,0,'ward',145,'melee warden warden titan mage vanguard','击倒玄盾统领和两名护卫','镜花灵先减速，剑魄用流星斩打有护体或减速的统领，获得护体并立即普攻。','触发借势破阵'),
  goal(5,3,'star',150,'melee melee ranged seeker seeker avatar flyer','夺取外岛落下的星陨','派地面战兵占圈，空军护航。陨星第 18 秒落地，持续 60 秒。织梦蝶为伤兵减压。','至少一只织梦蝶存活'),
  goal(3,1,'split',195,'melee melee ranged ranged heavy mage vanguard flyer','同时守住两处据点，共计 20 秒','先夺中央坛，再派地面兵去一处灵泉。敌军入圈会中断该点计时。可控任意两点。','让照微发动天河倾落')
 ],
 [
  goal(1,0,'rescue',105,'melee ranged vanguard mage','接近挑灯女，清掉围兵','地面战兵靠近灯下 3 格唤醒挑灯女，再击败围兵。锁魂差受伤时用 Q 勾魄，同时吸取多人。','用勾魄吸取生命'),
  goal(0,3,'pact',160,'melee vanguard warden warden titan mage heavy heavy','打破封阵的轮回井','让傀儡伶用牵魂困住守军。无面巨傀贴身能以阵亡反扑，黄泉轿直取建筑。','让傀儡伶发动牵魂'),
  goal(5,1,'ferry',172,'melee ranged ranged seeker seeker avatar vanguard','接应纸扎小厮，护送过桥','点「护送」让小厮随地面战兵走。摆渡人靠普攻治疗友军，低血时用渡魂救急。','用冥河摆渡人施放渡魂'),
  goal(3,2,'last',186,'melee melee ranged ranged mage vanguard seeker seeker heavy sage','地面兵到前哨报到，挡住三批追兵','将追兵挡在码头外。第三波会分两侧夹击，记得给英雄选天赋并保留大招。','让阿七发动幽都禁足')
 ]
];
const protect=['sky','marsh','last'],escort=['convoy','ferry'];
const live=e=>e&&e.hp>0;
const soldier=e=>live(e)&&e.team===0&&!e.building&&e.type!=='worker';
class StoryMission{
 static config(r,i,choice=0,assist=false){
  const p=plans[r][i];
  return {map:Terrain.scenarios()[p.map],races:[r,p.foe],conquest:true,fog:false,difficulty:4,story:{r,i,choice,assist}};
 }
 constructor(sim,settings){
  const {r,i,choice,assist}=settings;
  this.s=sim;this.r=r;this.i=i;this.choice=choice;this.assist=assist;
  this.book=Annals.volumes[r];this.chapter=this.book.chapters[i];
  this.plan=plans[r][i];this.kind=this.plan.kind;
  this.deadline=this.plan.sec+(assist?65:0);
  this.failed='';this.turned=false;this.elapsed=0;this.wave=0;this.next=0;
  this.enemy=[];this.targets=[];this.combos=new Set();this.casts=new Set();
  this.records=[];this.follow=false;
  const w=sim.war;
  // There is no rival capital or prestige win in a chapter. The scenery and
  // capture mechanics still come from the original maps. Omit unrelated camps.
  for(const e of sim.entities)if(e.team===1||e.wild||soldier(e))sim._remove(e);
  sim._cleanup();sim.winner=null;
  w.scenario=this.plan.objective;w.camps=[];w.layout.camps=[];
  w.reserve=w.reserve.filter(p=>p.kind==='spring'||p.kind==='altar'||w.layout.falls.includes(p));
  this.bossPos=w.layout.boss;w.layout.boss=null;
  w.until=this.kind==='star'?18:[2,3].includes(i)?32:120;
  if(this.kind==='ferry'){w.layout.event='pulse';w.layout.falls=[];w.forecast=null;w.eventName=Conquest.events.pulse.name;w.eventTip=Conquest.events.pulse.tip}
  this.center=w.sites[0];this.anchor=this.kind==='moon'?w.sites[1]:this.kind==='star'?w.forecast:this.center;
  const a=this.anchor;
  this.homeLane=sim.grid.path(a,sim.map.spawns[0],2).reverse();
  this.enemyLane=sim.grid.path(a,sim.map.spawns[1],2).reverse();
  this.start=this.lane(-8);
  if(escort.includes(this.kind))this.start=this.lane(-11);
  if(protect.includes(this.kind))this.start=this.lane(this.kind==='marsh'?-3:-10);
  if(this.kind==='split')this.start=this.lane(-6);
  if(this.kind==='dragon')this.start=this.lane(-5);
  if(this.kind==='hunt')this.start=this.lane(-7);
  const army=[this.book.unit,...this.plan.army];
  if(i===3)army.push(...(choice?['seeker','avatar']:['warden','titan']));
  if(assist)army.push('ranged','ranged','mage');
  const p=sim.players[0];
  // Chapter II–III field a guest elite before the player can train one.
  p.tier=[1,2,2,3][i];
  if(i===1||i===3)p.tech.forge=1;
  if(i>=2)p.tech.shrine=1;
  if(i===3)p.tech[choice?'shrine':'forge']=2;
  this.party=this.group(0,army,this.start);
  this.hero=this.party[0];
  this.veteran(this.hero,[1,2,4,4][i],i===3);
  while(p.cap<p.pop+5&&p.cap<sim.popLimit)this.spawn(0,'house',shift(sim.map.spawns[0],-3,3));
  this.prepare();
  sim.effects=[];sim.events=[];sim._vision();
 }
 veteran(u,level,promote){
  while(u.level<level&&u.nextXp)this.s._xp(u,u.nextXp-u.xp);
  if(promote){
   const why=this.s.command(u.team,{type:'promote',ids:[u.id]});
   if(why)throw Error(why);
  }
 }
 lane(i){
  const path=i<0?this.homeLane:this.enemyLane;
  return i===0?this.anchor:path[Math.min(Math.abs(i)-1,path.length-1)]||this.anchor;
 }
 spawn(t,k,p){
  const s=this.s,spot=s._site(p,k);
  if(!spot)throw Error('无法部署 '+k);
  const e=s._spawn(t,k,spot,true);
  if(t===1&&!e.building){this.enemy.push(e);e.autoQ=this.i>0;s.command(1,{type:'hold',ids:[e.id]})}
  return e;
 }
 group(t,roster,p){return (typeof roster==='string'?list(roster):roster).map(k=>this.spawn(t,k,p))}
 order(t,team,type,p){
  const ids=team.filter(live).map(e=>e.id);
  if(ids.length)return this.s.command(t,{ids,type,x:p.x,y:p.y,target:p.id});
 }
 say(text){
  this.s._notice(0,text);this.records.push({time:this.s.time,text});
 }
 turn(){
  if(this.turned)return;
  this.turned=true;this.say(this.chapter.turn);
 }
 prepare(){
  const s=this.s,k=this.kind,a=this.anchor;
  if(protect.includes(k)){
   this.depot=this.spawn(0,'depot',this.lane(-1));
   this.next=8;this.onDuty=k==='marsh';
  }else if(k==='siege'){
   this.targets=[this.spawn(1,'tower',this.lane(1)),this.spawn(1,'tower',this.lane(8))];
   this.group(1,'melee melee ranged',this.lane(2));this.group(1,'warden melee ranged mage',this.lane(7));
  }else if(k==='hunt'){
   this.runner=this.spawn(1,'vanguard',a);this.exit=this.lane(12);
   this.targets=[this.runner];this.guardians=this.group(1,'melee melee ranged',this.lane(6));
  }else if(k==='silence'){
   this.targets=[this.spawn(1,'mage',this.lane(0)),this.spawn(1,'ranged',this.lane(11))];
   this.group(1,'melee melee',this.lane(-1));this.group(1,'vanguard melee melee',this.lane(9));
  }else if(k==='dragon'){
   s.war.spawn(this.bossPos);
   this.dragon=s.get(s.war.camps[0].id);this.targets=[this.dragon];
   this.group(1,'melee ranged ranged',this.lane(6));
  }else if(k==='ward'){
   this.chief=this.spawn(1,'melee',this.lane(4));this.targets=[this.chief];this.veteran(this.chief,4,true);
   this.targets.push(...this.group(1,'melee melee',a));this.group(1,'mage ranged ranged',this.lane(5));
  }else if(k==='star'){
   this.group(1,'vanguard ranged melee',a);this.next=15;
  }else if(k==='split'){
   this.group(1,'melee melee ranged',a);
   this.next=16;
  }else if(k==='rescue'){
   this.lamp={x:a.x,y:a.y,type:'ranged'};
   this.group(1,'melee melee ranged ranged',this.lane(2));
  }else if(k==='pact'){
   this.targets=[this.spawn(1,'relic',this.lane(7))];
   this.group(1,'melee melee ranged',a);this.group(1,'melee mage ranged',this.lane(5));
  }else if(escort.includes(k)){
   this.cart=this.spawn(0,'worker',this.lane(-13));this.exit=this.lane(11);
   this.group(1,'melee melee ranged',this.lane(-1));
   this.group(1,'ranged melee mage',this.lane(7));
   this.halfway=false;
  }
 }
 attackWave(spec,p,dest){
  const squad=this.group(1,spec,p);
  this.order(1,squad,'attackMove',dest);
  return squad;
 }
 defense(){
  const k=this.kind,s=this.s,a=this.anchor;
  if(!this.onDuty){
   if(s.entities.some(e=>soldier(e)&&!e.air&&dist(e,this.depot)<=4)){this.onDuty=true;this.next=s.time+5;this.say('地面战兵抵达前哨　5 秒后来敌')}
   return;
  }
  const waves={
   sky:['flyer flyer','flyer flyer flyer','flyer flyer flyer flyer'],
   marsh:['melee melee ranged','warden melee ranged ranged','titan melee melee mage ranged'],
   last:['melee melee mage ranged','heavy melee ranged mage','titan melee ranged sage mage']
  }[k];
  if(this.wave<3&&s.time>=this.next){
   const loc=this.lane(this.wave===1?-11:10);
   const n=this.wave++;
   const squad=this.attackWave(waves[n],loc,this.depot);
   if(k==='last'&&n===2)this.attackWave('melee ranged',this.lane(-12),this.depot);
   if(k==='sky'&&n===2)this.order(1,squad.slice(-1),'attack',this.depot);
   this.say('第 '+this.wave+' 波　'+(n===1?'后方来敌':n===2&&k==='last'?'两侧夹击':'前方来敌'));
   this.next=s.time+21;
   if(n===1)this.turn();
  }
  if(!live(this.depot))return this.fail('守护的前哨已被摧毁');
  // Reacquire the defended building after a chase, even if a soldier was lured away.
  if(!(s.tick%40))for(const e of this.enemy)if(live(e)&&!e.focus&&!e.moving)this.order(1,[e],'attackMove',this.depot);
  if(this.wave===3&&!this.enemy.some(live))this.win();
 }
 convoy(){
  if(!live(this.cart))return this.fail('护送对象倒下了');
  const s=this.s,cart=this.cart,guards=s.entities.filter(e=>soldier(e)&&!e.air);
  // Convoy advances toward the nearest escort further along the route.
  // Players may also select the worker and give a normal move order.
  if(this.follow&&!(s.tick%10)){
   const nearby=guards.filter(e=>dist(e,cart)<9);
   const danger=this.enemy.some(e=>live(e)&&dist(e,cart)<8);
   const lead=nearby.sort((a,b)=>dist(a,this.exit)-dist(b,this.exit))[0];
   if(danger||!lead){
    if(cart.order.type==='move')this.order(0,[cart],'stop',cart);
   }else if(dist(lead,this.exit)<5||dist(lead,this.exit)<dist(cart,this.exit)-.6){
    const to=dist(lead,this.exit)<4?this.exit:lead;
    if(cart.order.type!=='move'||dist(cart.order,to)>1)this.order(0,[cart],'move',to);
   }
  }
  if(!this.halfway&&(dist(cart,this.anchor)<6||dist(cart,this.exit)<dist(this.anchor,this.exit))){
   this.halfway=true;this.turn();
   this.attackWave('melee ranged',this.lane(8),this.exit);
  }
  if(dist(cart,this.exit)<=3&&guards.some(u=>dist(u,this.exit)<=4))this.win();
 }
 advance(){
  const s=this.s,k=this.kind,w=s.war,a=this.anchor,time=s.time;
  const safe=p=>p.owner===0&&!p.contested&&p.claim<0;
  if(s.winner!==null)return;
  if(protect.includes(k))this.defense();
  else if(escort.includes(k))this.convoy();
  else if(k==='bridge'||k==='moon'){
   if(!this.wave&&safe(a)){this.next=time+1;this.wave=1}
   if(this.wave&&this.wave<=2&&time>=this.next){
    if(this.wave===1)this.turn();
    const from=this.lane(this.wave===1?9:-10);
    this.attackWave(this.wave===1?'melee melee ranged':'melee melee ranged ranged',from,a);
    this.next=time+11;this.wave++;
   }
   if(safe(a)&&this.wave)this.elapsed+=1;
   if(this.wave===3&&safe(a)&&(k==='moon'?!this.enemy.some(live):this.elapsed>=18*5))this.win();
  }else if(k==='hunt'){
   if(!live(this.runner)){
    if(!this.recover){this.recover=true;this.turn();this.say('鼓声传来　追至后阵夺回夔鼓');this.targets=this.guardians}
    if(!this.targets.some(live))this.win();
   }
   else if(time>=(this.assist?33:18)){
    if(!this.turned){this.turn();this.order(1,[this.runner],'move',this.exit)}
    if(dist(this.runner,this.exit)<1.4)this.fail('信使已带鼓离开');
   }
  }else if(k==='star'){
   if(w.active&&!this.wave){this.wave++;this.turn();this.attackWave('ranged melee melee ranged',this.lane(9),a)}
   if(w.stats[0].stars>0)this.win();
   else if(w.stats[1].stars||w.round>0)this.fail(w.stats[1].stars?'敌方夺走星陨':'星陨消散');
  }else if(k==='split'){
   if(w.count(0)>0&&!this.wave){this.wave=1;this.turn();this.next=time+18}
   if(this.wave&&time>=this.next){
    const dest=w.sites.find(safe)||a;
    this.attackWave(this.wave%2?'melee ranged':'ranged vanguard melee',this.lane(9),dest);
    this.next=time+36;this.wave++;
   }
   if(w.count(0)>=2)this.elapsed++;
   if(this.elapsed>=20*5)this.win();
  }else if(k==='dragon'){
   if(!live(this.dragon)){
    if(!this.turned){
     this.turn();
     this.attackWave('vanguard melee ranged mage',this.lane(7),a);
     // The supernaturally sealed altar has to be held after the hunt.
    }
    if(safe(a))this.elapsed++;
    if(this.elapsed>=40)this.win();
   }
  }else if(k==='rescue'){
   if(!this.rescued&&s.entities.some(e=>soldier(e)&&!e.air&&dist(e,a)<3)){
    this.rescued=this.spawn(0,'ranged',a);this.rescued.hp=Math.ceil(this.rescued.hp*.58);
    this.turn();this.say('挑灯女已加入队伍');
   }
   if(this.rescued&&!live(this.rescued))return this.fail('挑灯女未能脱险');
   if(this.rescued&&!this.enemy.some(live))this.win();
  }else{
   if(k==='ward'&&live(this.chief)&&s.entities.some(e=>soldier(e)&&dist(e,this.chief)<7)){
    if(!this.turned){this.turn();this.order(1,[this.chief],'advanced',this.chief)}
    if(!this.chief.guardTime&&!this.chief.cd)this.order(1,[this.chief],'skill',this.chief);
   }
   if(k==='pact'&&s.players[0].kills>=2)this.turn();
   if(!this.targets.every(live))this.turn();
   if(!this.targets.some(live))this.win();
  }
  if(s.winner!==null)return;
  if(!s.entities.some(soldier)){
   if(!this.depleted){this.depleted=time;this.say('前军失守　请在 25 秒内从兵营补兵')}
   if(time-this.depleted>=25)return this.fail('未能及时补充战兵');
  }else this.depleted=0;
  if(time>=this.deadline)this.fail('超过任务时限');
 }
 step(){
  const s=this.s;
  for(const fx of s.effects){
   if(fx.age>.11)continue;
   if(fx.type==='combo'&&fx.side===0)this.combos.add(fx.label);
   if((fx.type==='skill'||fx.type==='advanced')&&fx.team===0){
    this.casts.add(fx.unit+'/'+fx.type);
    if(fx.type==='advanced'&&fx.source===this.hero.id)this.ultimate=true;
    if(this.r===3&&fx.unit==='melee'&&fx.type==='skill'&&s.effects.some(x=>x.type==='heal'&&x.source===fx.source&&x.age<=.11))this.drain=true;
   }
  }
  if(!this.silenced&&this.kind==='silence'&&this.enemy.some(e=>e.silenceTime>0))this.silenced=true;
  if(!(s.tick%4))this.advance();
 }
 get bonus(){
  switch(this.kind){
   case 'bridge':return this.combos.has('反击');
   case 'siege':return this.party.some(e=>e.type==='titan'&&live(e));
   case 'sky':return this.combos.has('破云引航');
   case 'convoy':return this.cart.hp>=this.cart.maxHp/2;
   case 'hunt':return this.s.time<=35;
   case 'silence':return !!this.silenced;
   case 'marsh':return this.combos.has('毒沼伏击');
   case 'moon':return this.casts.has('ranged/skill');
   case 'ward':return this.combos.has('借势破阵');
   case 'star':return this.party.some(e=>e.type==='seeker'&&live(e));
   case 'rescue':return !!this.drain;
   case 'pact':return this.casts.has('warden/skill');
   case 'ferry':return this.casts.has('seeker/skill');
   default:return !!this.ultimate;
  }
 }
 get stars(){return this.s.winner!==0?0:1+Number(live(this.hero))+Number(this.bonus)}
 win(){this.turn();this.s.winner=0}
 fail(msg){this.failed=msg;this.s.winner=1}
 get focus(){
  if(escort.includes(this.kind))return this.exit;
  if(this.kind==='split'&&this.anchor.owner===0){
   const available=this.s.war.sites.filter(p=>p.owner!==0);
   return available.sort((a,b)=>dist(a,this.anchor)-dist(b,this.anchor))[0]||this.anchor;
  }
  if(this.depot)return this.depot;
  return this.targets.find(live)||this.anchor;
 }
 get status(){
  const k=this.kind,w=this.s.war,t=this.s.time;
  if(protect.includes(k)&&!this.onDuty)return '派地面战兵进入前哨 4 格内';
  if(protect.includes(k))return '来袭 '+this.wave+' / 3　前哨 '+Math.ceil(100*this.depot.hp/this.depot.maxHp)+'%'+(this.wave<3?'　下波 '+Math.ceil(this.next-t)+' 秒':'　余敌 '+this.enemy.filter(live).length);
  if(escort.includes(k))return (this.follow?'随军中':'等候指令')+'　距渡口 '+Math.ceil(dist(this.exit,this.cart))+' 格';
  if(k==='bridge')return this.wave?'守桥 '+Math.min(18,Math.floor(this.elapsed/5))+' / 18 秒':'地面战兵进入玉带坛';
  if(k==='moon')return this.wave?'抵御 '+(this.wave-1)+' / 2 波　余敌 '+this.enemy.filter(live).length:'先占映月泉';
  if(k==='split')return '控制 '+w.count(0)+' 处　计时 '+Math.floor(this.elapsed/5)+' / 20 秒';
  if(k==='star')return w.active?'星陨还剩 '+Math.ceil(w.until-t)+' 秒':'星陨将在 '+Math.ceil(w.until-t)+' 秒后落地';
  if(k==='hunt')return this.recover?'守鼓残影 '+this.targets.filter(live).length+' / 3':this.turned?'追赶白马义从':'距信使动身 '+Math.max(0,Math.ceil((this.assist?33:18)-t))+' 秒';
  if(k==='dragon')return live(this.dragon)?'玄渊蛟　'+Math.ceil(this.dragon.hp)+' / '+this.dragon.maxHp:'守住九曲坛 '+Math.floor(this.elapsed/5)+' / 8 秒';
  if(k==='rescue')return this.rescued?'已接应　余敌 '+this.enemy.filter(live).length:'地面兵靠近灯下 3 格';
  return '已击破 '+this.targets.filter(e=>!live(e)).length+' / '+this.targets.length;
 }
 markers(){
  const items=[],k=this.kind;
  const tag=(p,label,kind,radius)=>items.push({id:p.id,x:p.x,y:p.y,label,kind,radius});
  if(live(this.hero))tag(this.hero,this.book.hero,'hero');
  if(this.cart){
   tag(this.cart,this.r?'纸扎小厮':'墨工','ally');tag(this.exit,'上船处','exit',3);
  }else if(this.depot){
   tag(this.depot,'前哨','ally');
   const e=this.enemy.filter(live).sort((a,b)=>dist(b,this.depot)-dist(a,this.depot))[0];
   if(e&&dist(e,this.depot)>6)tag(e,'追兵','danger');
  }else if(k==='rescue')tag(this.rescued||this.lamp,this.rescued?'挑灯女':'灯下接应','ally',this.rescued?0:3);
  else if(k==='star')tag(this.anchor,'星陨落点','target',3.5);
  else if(k==='split'){
   for(const p of this.s.war.sites)tag(p,p.name,p.owner===0?'ally':'target');
  }else if(k==='bridge'||k==='moon'||k==='dragon'&&!live(this.dragon))tag(this.anchor,this.anchor.name,'target',3.5);
  for(const e of this.targets)if(live(e))tag(e,k==='ward'&&e!==this.chief?'护卫':k==='hunt'&&this.recover?'守鼓残影':({tower:'拦路塔',relic:'封阵',melee:'玄盾统领',mage:'术士',ranged:'术士',vanguard:'携鼓信使',guardian:'玄渊蛟'})[e.type]||'目标','danger');
  if(k==='hunt'&&!this.recover)tag(this.exit,'敌方去路','way',1.5);
  return items;
 }
}
StoryMission.plans=plans;globalThis.StoryMission=StoryMission;
})();
