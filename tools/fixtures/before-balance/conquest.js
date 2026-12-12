// Deterministic objective rules, shared by offline play and both LAN peers.
(() => {
'use strict';
if(!globalThis.Warfield&&typeof require==='function')require('./warfield');
const d2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const inTeam=e=>e.hp>0&&(e.team===0||e.team===1);
const teams=['青方','红方'];
const terrain={
  tide:{name:'江汊退潮',tip:'浅滩连通两岸，涨潮后地面部队退回岸边。'},
  gate:{name:'山门洞开',tip:'两侧山脊出现临时捷径，闭合前注意撤离。'},
  meteor:{name:'星陨降世',tip:'地面战兵占领陨星，立即获得 200 金、120 木、60 地脉。'},
  pulse:{name:'灵潮涌动',tip:'灵泉治疗和地脉坛收益翻倍，威望增速不变。'}
};
const talents={
  blade:{name:'破军',desc:'自身造成的伤害提高 25%，远程普攻射程增加 1 格。',icon:'swords'},
  ward:{name:'金身',desc:'自身受到的伤害降低 25%，适合守点和冲阵。',icon:'hold'},
  banner:{name:'统御',desc:'自身和 4.5 格内的友军攻速提高 15%，同类光环不叠加。',icon:'rally'}
};
const bounties=[[90,40,12],[70,45,24],[220,120,65]];
const creature=['镇山犀','赤羽鸾','玄渊蛟'];
const point=(p,kind=p.kind)=>({...p,kind,owner:-1,claim:-1,progress:0,work:0,contested:false,radius:3.5});
// Public locations are the same landmarks shown on the map. Never include
// a claimant's position or a guardian's current position under fog.
const marker=({x,y,kind})=>({x,y,kind});
class Conquest{
  constructor(sim){
    Object.defineProperty(this,'sim',{value:sim});
    this.index=Warfield.index(sim.map);
    this.layout=Warfield.layout(sim.map);
    this.sites=this.layout.sites.map(p=>point(p));
    this.limit=540;
    this.score=[0,0];
    this.ready=[0,0];
    this.shield=[0,0];
    this.history=[];
    this.stats=[0,1].map(()=>({captures:0,camps:0,boss:0,stars:0,talents:0,forts:0,loot:[0,0,0]}));
    this.reason='';
    this.revision=0;
    this.active=false;
    this.until=120;
    this.round=0;
    this.eventName=terrain[this.layout.event].name;
    this.eventTip=terrain[this.layout.event].tip;
    this.forecast=this.layout.falls[0]||null;
    this.camps=[];
    for(const p of this.layout.camps)this.spawn(p);
    this.reserve=[...this.layout.sites,...this.layout.camps,...this.layout.falls,this.layout.boss].filter(Boolean);
    for(const p of sim.players){
      const base=sim.get(p.base);
      base.hp=base.maxHp=Math.round(base.maxHp*1.5);
    }
  }
  blocked(x,y,r){
    return this.reserve.some(p=>Math.abs(p.x-x)<=r+1&&Math.abs(p.y-y)<=r+1)||
      (!!this.layout.passages.length&&Warfield.intersects(this.sim,x,y,r));
  }
  spawn(p,existing){
    // Equal opening opportunities on both wings. Each cleared camp draws a
    // stronger, fire-dealing guardian once, on its own three-minute timer.
    const kind=existing?1:p.kind;
    const e=this.sim.spawnWild(p,kind);
    if(!e)return;
    const camp=existing||{...p,lives:0};
    camp.kind=kind;camp.id=e.id;camp.alive=true;camp.respawn=0;camp.lives++;
    if(!existing)this.camps.push(camp);
  }
  tell(text,team=-1,record=true,detail,subject){
    const s=this.sim;
    for(let t=0;t<2;t++)if(team<0||team===t)s._notice(t,text,{type:'objective',side:team,...detail},subject);
    if(record)this.history.push({time:s.time,text});
  }
  grant(team,values){
    values.forEach((v,i)=>{
      this.sim.players[team].res[i]+=v;
      this.stats[team].loot[i]+=v;
    });
  }
  slain(e,killer){
    const camp=this.camps.find(a=>a.id===e.id);
    if(!camp||!camp.alive)return;
    camp.alive=false;
    if(e.kind!==2&&camp.lives===1)camp.respawn=this.sim.time+180;
    const t=killer.team;
    if(t!==0&&t!==1)return;
    const values=bounties[e.kind];
    this.grant(t,values);
    this.stats[t].camps++;
    if(e.kind===2)this.stats[t].boss++;
    this.tell(teams[t]+'击败'+creature[e.kind]+'　+'+values[0]+' 金 · '+values[1]+' 木 · '+values[2]+' 地脉',
      -1,true,{cue:'wildSlain',side:t,...marker(camp)});
  }
  command(team,{type,ids,what}){
    const s=this.sim;
    if(!Array.isArray(ids)||!ids.length)return '请先选择单位';
    const list=[...new Set(ids)].map(id=>s.get(id)).filter(e=>e&&inTeam(e)&&e.team===team);
    if(type==='fallback'){
      const hurt=list.filter(e=>!e.building&&e.type!=='worker'&&e.hp*2<=e.maxHp);
      if(!hurt.length)return '所选战兵中没有生命低于或等于一半的伤员';
      const base=s.get(s.players[team].base);
      if(!base)return '主城已失守';
      const refuges=[base,...this.sites.filter(p=>p.kind==='spring'&&p.owner===team&&p.claim<0&&!p.contested)];
      const squads=new Map();
      for(const e of hurt){
        const target=refuges.reduce((a,b)=>d2(e,a)<=d2(e,b)?a:b);
        if(!squads.has(target))squads.set(target,[]);
        squads.get(target).push(e.id);
      }
      for(const [p,group] of squads)s.command(team,{type:'move',ids:group,x:p.x,y:p.y});
      this.tell(hurt.length+' 名伤兵撤往主城或灵泉',team,false,{cue:'fallback'},hurt.find(e=>e.hero)||hurt[0]);
      return '';
    }
    if(type==='fortify'){
      if(!list.some(e=>e.type==='base'))return '请选中己方主城';
      if(this.ready[team]>s.time)return '固守冷却中';
      this.shield[team]=s.time+20;
      this.ready[team]=s.time+150;
      this.stats[team].forts++;
      this.tell('主城固守　20 秒内主城减伤，附近部队恢复生命',team,false,{cue:'fortify'},s.get(s.players[team].base));
      return '';
    }
    if(type!=='talent'||typeof what!=='string'||!Object.hasOwn(talents,what))return '无效天赋';
    const heroes=list.filter(e=>e.hero&&!e.talent);
    if(!heroes.length)return '请选择尚未领悟天赋的己方英雄';
    for(const e of heroes){
      e.talent=what;
      s._effect('hero',e,e,1.2,1.5);
    }
    this.stats[team].talents+=heroes.length;
    this.tell(heroes.length+' 名英雄领悟「'+talents[what].name+'」',team,false,{cue:'talent'},heroes[0]);
    return '';
  }
  damage(e,t,raw){
    if(e.talent==='blade')raw*=1.25;
    if(t.talent==='ward')raw*=.75;
    if(t.type==='base'&&this.shield[t.team]>this.sim.time)raw*=.4;
    return raw;
  }
  haste(e){
    if(e.building||e.team<0)return 0;
    return this.sim.entities.some(a=>a.talent==='banner'&&a.team===e.team&&a.hp>0&&d2(a,e)<=20.25)?.15:0;
  }
  range(e){
    return e.talent==='blade'&&this.sim._defs(e.team)[e.type].range>2?1:0;
  }
  vision(){
    const {map:{w,h},sight,seen}=this.sim;
    for(const p of this.sites){
      if(p.owner<0)continue;
      for(let y=Math.max(0,p.y-9);y<=Math.min(h-1,p.y+9);y++){
        const dx=Math.floor(Math.sqrt(81-(y-p.y)**2));
        const left=y*w+Math.max(0,p.x-dx),right=y*w+Math.min(w,p.x+dx+1);
        sight[p.owner].fill(1,left,right);seen[p.owner].fill(1,left,right);
      }
    }
  }
  // A lone committed soldier takes nine seconds. Two and three soldiers
  // accelerate the capture, while larger groups gain no extra influence.
  capture(p,forces){
    const presence=[0,0];
    for(const e of forces)if(!e.air&&e.type!=='worker'&&d2(e,p)<=p.radius**2)presence[e.team]++;
    const wasContested=p.contested,previous=p.owner;
    p.contested=!!(presence[0]&&presence[1]);
    // Alert the owner the first time an opposing unit enters, including when
    // defenders freeze capture. Their departure must not repeat the alert.
    if(previous>=0&&!wasContested&&p.claim<0&&presence[1-previous]){
      this.tell(p.name+' 遭到争夺',previous,false,{cue:'contest',side:1-previous,...marker(p)});
    }
    if(p.contested)return;
    const t=presence[0]?0:presence[1]?1:-1;
    if(t===-1||p.owner===t||p.claim!==-1&&p.claim!==t){
      p.work=Math.max(0,p.work-(t<0?2:5));
      if(!p.work)p.claim=-1;
    }else{
      p.claim=t;
      p.work+=Math.min(4,presence[t]+1);
    }
    p.progress=p.work/90;
    if(p.work<90)return;
    p.progress=p.work=0;p.owner=p.claim;p.claim=-1;
    if(p.kind==='star'){
      this.grant(t,[200,120,60]);this.stats[t].stars++;
      this.tell(teams[t]+'取得星陨　+200 金 · 120 木 · 60 地脉',-1,true,{cue:'star',side:t,...marker(p)});
      this.sites.splice(this.sites.indexOf(p),1);
    }else{
      this.stats[t].captures++;
      this.tell(teams[t]+'占领'+p.name+(p.kind==='altar'?' · 获得地脉供给':' · 可在泉边休整'),
        -1,true,{cue:'capture',side:t,previous,...marker(p)});
    }
  }
  count(t){
    return this.sites.filter(p=>p.kind!=='star'&&p.owner===t&&!p.contested&&p.claim<0).length;
  }
  economy(units){
    const sim=this.sim;
    const boost=this.active&&this.layout.event==='pulse'?2:1;
    for(const p of this.sites){
      if(p.owner<0||p.contested||p.claim>=0)continue;
      if(p.kind==='altar'&&sim.tick%200===0)this.grant(p.owner,[15*boost,10*boost,5*boost]);
      else if(p.kind==='spring')for(const e of units)if(e.team===p.owner&&d2(e,p)<=25)sim._heal(e,4*boost);
    }
    for(let t=0;t<2;t++){
      const base=sim.get(sim.players[t].base);
      if(base)for(const e of units)if(e.team===t&&d2(e,base)<=49){
        if(this.shield[t]>sim.time)sim._heal(e,6);
        else if(sim.time-Math.max(e.lastHurt,e.lastStrike)>=6)sim._heal(e,3);
      }
      if(this.scenario||sim.time<90)continue;
      const rate=Math.max(0,this.count(t)-1);
      if(!rate)continue;
      const before=this.score[t];
      this.score[t]=Math.min(this.limit,before+rate);
      if(before<this.limit-60&&this.score[t]>=this.limit-60)this.tell(teams[t]+'距威望胜利只差 60 点！',-1,true,{cue:'nearWin',side:t});
      if(this.score[t]>=this.limit){
        this.reason='score';sim.winner=t;
        this.tell(teams[t]+'威望达到 '+this.limit+'，赢得战场',-1,true,{cue:'scoreWin',side:t});
        break;
      }
    }
  }
  cycle(){
    const s=this.sim,kind=this.layout.event;
    // Capture the current fall before rotating the next meteor's forecast.
    const where=kind==='meteor'?this.forecast:this.layout.passages[0];
    const event=where?{x:where.x,y:where.y,kind}:{kind};
    if(!this.active&&this.until-s.time===20)this.tell(this.eventName+'　20 秒后开启',-1,false,{cue:'terrainSoon',...event});
    if(this.active&&this.until-s.time===10)this.tell(this.eventName+'　10 秒后结束',-1,false,{cue:'terrainEndSoon',...event});
    if(s.time<this.until)return;
    this.active=!this.active;this.until=s.time+(this.active?60:120);
    if(kind==='tide'||kind==='gate'){
      Warfield.change(s,this.active);
      this.revision++;
    }else if(kind==='meteor'){
      if(this.active&&this.forecast){
        this.sites.push(point({...this.forecast,name:'天降星陨'},'star'));
      }else{
        this.sites=this.sites.filter(a=>a.kind!=='star');
        this.forecast=this.layout.falls[(this.round+1)%this.layout.falls.length]||null;
      }
    }
    if(!this.active)this.round++;
    this.tell(this.eventName+(this.active?'　持续 60 秒':'　已结束'),-1,this.active,
      {cue:this.active?'terrainStart':'terrainEnd',...event});
  }
  step(){
    const s=this.sim;
    if(s.winner!==null||s.tick%4)return;
    if(s.tick%20===0){
      this.cycle();
      if(!this.scenario&&s.time===90&&this.layout.sites.length>=2)this.tell('威望计分开始　控制至少两处据点',-1,true,{cue:'scoreStart'});
      if(this.layout.boss){
        if(s.time===220)this.tell('玄渊蛟将在 20 秒后现身',-1,false,{cue:'bossSoon',...marker(this.layout.boss)});
        if(s.time===240){
          this.spawn(this.layout.boss);
          this.tell('玄渊蛟现身　击败可获经验与三种资源',-1,true,{cue:'boss',...marker(this.layout.boss)});
        }
      }
      for(const c of this.camps)if(c.respawn&&s.time>=c.respawn){
        this.spawn(c,c);this.tell(creature[c.kind]+'降临兽营',-1,false,{cue:'wildSpawn',...marker(c)});
      }
    }
    const units=s.entities.filter(e=>inTeam(e)&&!e.building);
    for(const p of this.sites)this.capture(p,units);
    if(s.tick%20===0)this.economy(units);
  }
}
Object.assign(Conquest,{events:terrain,talents,bounties,creature,prepareMap:Warfield.prepareMap});
globalThis.Conquest=Conquest;
})();
