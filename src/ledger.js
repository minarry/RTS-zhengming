// Local post-match statistics. The simulation never reads any of the results.
// Keep aggregates rather than a replay of every hit, and snapshot units by id
// so that a fallen veteran or a burn tick can still be credited after removal.
(() => {
'use strict';
const zero=()=>[0,0,0];
const difference=(a,b)=>a.map((x,i)=>x-b[i]);
const distance2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const combat=()=>({kills:0,buildings:0,wild:0,assists:0,damage:0,healing:0,score:0});
const casualties=()=>({lost:0,buildings:0,heroes:0,damage:0,types:{},star:null});
const account=p=>({
  race:p.race,samples:[],charges:[],units:[],heroes:[],types:[],best:null,
  economy:{
    initial:p.res.slice(),gathered:zero(),other:zero(),refund:zero(),spent:zero(),balance:p.res.slice(),
    byUse:{train:zero(),build:zero(),research:zero(),upgrade:zero(),other:zero()}
  }
});

class BattleLedger {
  constructor(sim){
    this.sim=sim;
    this.surrender=-1;
    this.teams=sim.players.map(account);
    this.opening=sim.players.map((p,t)=>({gathered:p.gathered.slice(),loot:sim.war?.stats[t].loot.slice()||zero()}));
    this.events=[];
    this.records=new Map();
    this.projects=new Map();
    this.returnedSkills=new Map();
    this.attackers=new Map();
    this.clashes=[];
    this.active=[];
    // Not part of a save, a deterministic state comparison, or a LAN packet.
    Object.defineProperty(sim,'ledger',{value:this,configurable:true});
    for(const e of sim.entities)if(e.hp>0)this.spawn(e,'initial');
    this.sample();
  }

  spawn(e,origin='reinforced'){
    if(e.team<0)return;
    const r={id:e.id,type:e.type,team:e.team,building:e.building,origin:e.progress<1?'pending':origin,
      born:this.sim.time,died:null,alive:true,level:e.level,hero:!!e.hero,talent:e.talent||null,
      history:[],...combat()};
    this.records.set(e.id,r);
    // Chapters can start with an experienced escort or an existing hero.
    if(e.level>1)this.growth(r,'level','开局 '+e.level+' 级');
    if(e.hero)this.growth(r,'promote','随军英雄 · '+this.sim._defs(e.team)[e.type].heroTitle);
    if(e.talent)this.growth(r,'talent','领悟「'+Conquest.talents[e.talent].name+'」');
  }

  growth(r,kind,label){
    r.history.push({time:this.sim.time,kind,label,level:r.level});
  }

  level(e){
    const r=this.records.get(e.id);
    if(!r)return;
    r.level=e.level;
    this.growth(r,'level','升至 '+e.level+' 级');
  }

  scrap(e,amount,xp){
    const r=this.records.get(e.id);
    if(!r)return;
    r.scrapHp=(r.scrapHp||0)+amount;
    r.scrapXp=(r.scrapXp||0)+xp;
    this.growth(r,'scrap','抢食'+(amount?' · 回血 '+amount:'')+(xp?' · 助攻经验 +'+xp:''));
  }

  rescue(e,t,xp){
    const r=this.records.get(e.id);
    if(!r||r.team!==t.team)return;
    if(e.race===0&&e.type==='mage'){
      r.aidXp=(r.aidXp||0)+xp;
      this.growth(r,'rescue','甘霖救急 · '+this.sim._defs(t.team)[t.type].name+'　经验 +'+xp);
      return;
    }
    r.rescueXp=(r.rescueXp||0)+xp;
    this.growth(r,'rescue','渡魂救急 · '+this.sim._defs(t.team)[t.type].name+'　经验 +'+xp);
  }

  event(kind,team,label,where){
    const {x,y}=Number.isFinite(where.x)?where:this.sim.map.spawns[team];
    this.events.push({time:this.sim.time,kind,team,label,x,y});
  }

  // Listen before the short-lived HUD message queue discards old entries.
  notice(e){
    const r=this.records.get(e.id),t=e.team;
    if(e.cue==='build'||e.cue==='upgrade')this.closeProject(e.id,'complete');
    switch(e.cue){
      case 'train':case 'build':
        if(r)r.origin='produced';
        if(e.cue==='build')this.event('build',t,e.text,e);
        break;
      case 'research':case 'upgrade':
        this.event(e.cue,t,e.text.split(' · ')[0],e);
        break;
      case 'promote':{
        if(!r)break;
        const d=this.sim._defs(t)[r.type];
        r.hero=true;
        this.growth(r,'promote','晋升「'+d.heroTitle+'」 · 解锁「'+d.advanced.name+'」');
        this.event('hero',t,d.name+'晋升「'+d.heroTitle+'」',e);
        break;
      }
      case 'talent':
        // A single order can give several heroes a talent at once.
        for(const u of this.sim.entities){
          if(u.team!==t || !u.hero || !u.talent)continue;
          const hero=this.records.get(u.id);
          if(!hero || hero.talent)continue;
          hero.talent=u.talent;
          const label='领悟「'+Conquest.talents[u.talent].name+'」';
          this.growth(hero,'talent',label);
          this.event('talent',t,this.sim._defs(t)[u.type].heroTitle+label,u);
        }
        break;
      case 'capture':case 'star':case 'wildSlain':
        // Both clients receive an objective message. Only count its owner.
        if(e.side===t)this.event(e.cue==='wildSlain'?'wild':'site',t,e.text.replace(/^[青红]方/,''),e);
        break;
      case 'fortify':
        this.event('fortify',t,'开启主城固守',e);
        break;
    }
  }

  funds(t,cost,fraction,use,site){
    const a=this.teams[t].economy;
    for(let i=0;i<3;i++){
      const delta=Math.floor(cost[i]*fraction);
      if(delta>=0)a.refund[i]+=delta;
      else {
        a.spent[i]-=delta;
        a.byUse[use][i]-=delta;
      }
    }
    if(fraction>=0)return;
    // Costs are paid when ordered. A cancellation never erases the expense.
    const charge={time:this.sim.time,spent:a.spent.slice()};
    this.teams[t].charges.push(charge);
    if(!site)return;
    Object.assign(charge,{kind:use,type:site.type,cost:cost.slice(),state:'pending'});
    if(use==='upgrade')charge.level=this.sim.players[t].tier+1;
    this.projects.set(site.id,charge);
  }

  closeProject(id,state){
    const charge=this.projects.get(id);
    if(!charge)return;
    charge.state=state;
    charge.end=this.sim.time;
    this.projects.delete(id);
  }

  removed(e){
    if(e.building)return this.closeProject(e.id,'destroyed');
    const r=this.records.get(e.id);
    if(r)r.left=this.sim.time;
  }

  sample(){
    const {time,entities,players,war}=this.sim;
    for(const [t,team] of this.teams.entries()){
      const a=team.economy,p=players[t],opening=this.opening[t];
      a.balance=p.res.slice();
      a.gathered=difference(p.gathered,opening.gathered);
      // Faction passives operate at many different points in the simulation.
      // Paid orders and actual refunds are booked independently, so the
      // remaining inflow includes those passives plus objective rewards.
      a.other=a.balance.map((v,i)=>v-a.initial[i]-a.gathered[i]-a.refund[i]+a.spent[i]);
      a.loot=war?difference(war.stats[t].loot,opening.loot):zero();
      a.bonus=difference(a.other,a.loot);
      let army=0,workers=0;
      for(const e of entities){
        if(e.team!==t || e.hp<=0 || e.building)continue;
        if(e.type==='worker')workers++;
        else army++;
      }
      const samples=team.samples;
      if(samples.length && samples[samples.length-1].time===time)samples.pop();
      samples.push({time,army,workers,balance:a.balance,gathered:a.gathered,other:a.other,
        spent:a.spent.slice(),refund:a.refund.slice(),prestige:war?.score[t]||0});
    }
  }

  // Consolidate simultaneous engagements by tile and time. A flank attack
  // can be a different fight even while the main armies are still engaged.
  nearby(target){
    let best=null,range=9*9;
    for(let i=this.active.length-1;i>=0;i--){
      const b=this.active[i];
      if(this.sim.time-b.end>12){this.active.splice(i,1);continue}
      const d=distance2(target,b);
      if(d<=range){best=b;range=d}
    }
    return best;
  }

  engage(target,hit){
    const time=this.sim.time;
    let b=this.nearby(target);
    if(!b){
      b={start:time,end:time,x:target.x,y:target.y,total:0,teams:[casualties(),casualties()],
        participants:new Map(),fallenBase:-1,boss:false};
      this.clashes.push(b);
      this.active.push(b);
    }
    b.end=time;
    b.total+=hit;
    b.x+=(target.x-b.x)*hit/b.total;
    b.y+=(target.y-b.y)*hit/b.total;
    return b;
  }

  credit(b,r,points){
    r.score+=points;
    if(!b || r.building)return;
    const s=b.teams[r.team],score=(b.participants.get(r.id)||0)+points;
    b.participants.set(r.id,score);
    if(!s.star || score>b.participants.get(s.star.id))s.star=r;
  }

  heal(source,target,amount){
    const r=this.records.get(source.id);
    if(!r || target.building || target.team!==r.team || source.id===target.id)return;
    r.healing+=amount;
    this.credit(this.nearby(target),r,amount);
  }

  // Keep the caster’s rank at the time of Q, not the final hero flag. The
  // relay can still be credited when either fighter falls later in the game.
  relay(e,ally,hits){
    const r=this.records.get(e.id);
    if(!r || r.team!==e.team || ally.team!==r.team || !(hits>0))return;
    (r.relays??=[]).push({time:this.sim.time,hero:!!e.hero,partner:ally.type,hits});
  }

  ember(e,t){
    const r=this.records.get(e.id);
    if(r)(r.embers??=[]).push({time:this.sim.time,target:t.id,hero:!!e.hero});
  }

  toll(e,building,ally){
    const r=this.records.get(e.id);
    if(!r)return;
    if(!ally){
      (r.tolls??=[]).push({time:this.sim.time,building:building.id,hero:!!e.hero});
      return;
    }
    const mark=r.tolls?.findLast(x=>x.building===building.id&&x.taken==null);
    if(!mark)return;
    mark.taken=this.sim.time;mark.partner=ally.type;
    this.growth(r,'toll','引火 · 替'+this.sim._defs(e.team)[ally.type].name+'承受一击');
  }

  charge(e){
    const r=this.records.get(e.id);
    if(r)r.charges=(r.charges||0)+1;
  }

  scatter(e,n){
    const r=this.records.get(e.id);
    if(!r)return;
    r.spines=(r.spines||0)+1;
    r.sides=(r.sides||0)+n;
    r.fullFans=(r.fullFans||0)+Number(n===2);
  }

  // Count only casts that could not have happened on the original clock.
  rideCast(e){
    const c=this.records.get(e.id)?.tactics?.at(-1);
    if(c?.kind==='ride'&&c.amount>0&&c.recast==null&&this.sim.time+1e-8<c.triggered+c.amount)
      c.recast=this.sim.time;
  }

  // Count an early follow-up only when the unit actually uses Q before
  // its former cooldown would have elapsed, even if the hero has fallen.
  useReturn(e){
    const c=this.returnedSkills.get(e.id);
    if(!c)return;
    if(this.sim.time+1e-8<c.triggered+c.amount)c.recast=this.sim.time;
    this.returnedSkills.delete(e.id);
  }

  // One snapshot per cast, including fields that expire without a trigger.
  // These are annotations. Damage and healing already flow through hit/heal.
  tactic({source,team,kind,name,started,until,resolved,fort,relay,extra,cancelled,passenger,mode,partner,ally,primary,target,cover,stripped,refundUsed,patients,riders,targets,guide,emberSource},amount=0,count=0){
    const r=this.records.get(source);
    if(!r || r.team!==team)return;
    const casts=r.tactics??=[];
    let cast=casts.find(c=>c.started===started&&c.kind===kind);
    if(!cast){
      cast={kind,name,started,until,amount:0,count:0};
      casts.push(cast);
    }
    cast.amount+=amount;
    cast.count+=count;
    if(kind==='rivet')Object.assign(cast,{mode,primary,fort,extra,resolved,targets:targets.map(t=>({...t}))});
    if(kind==='watchfire')Object.assign(cast,{mode,primary,ally,partner,extra,until,resolved});
    if(kind==='lamp'||kind==='ram'||kind==='lava'||kind==='lotus'||kind==='paper'||kind==='recoil'||kind==='zenith'||kind==='flood'||kind==='wingcut')Object.assign(cast,{mode,primary,partner,fort,extra,resolved,targets:targets.map(a=>({...a}))});
    if(kind==='recoil')cast.riders=[...riders];
    if(kind==='edict')Object.assign(cast,{mode,primary,partner,extra,resolved,targets:targets.map(a=>({...a}))});
    if(kind==='blade')Object.assign(cast,{mode,primary,fort,extra,resolved,targets:targets.map(a=>({...a}))});
    if(kind==='eclipse')Object.assign(cast,{mode,resolved,partner,ally,riders:[...riders],targets:targets.map(t=>({...t}))});
    if(kind==='sidereal')Object.assign(cast,{mode,resolved,extra,riders:[...riders],targets:targets.map(t=>({...t}))});
    if(kind==='finale')Object.assign(cast,{mode,ally,guide,resolved,targets:targets.map(t=>({...t}))});
    if(kind==='swoop'||kind==='bulwark')Object.assign(cast,{mode,primary,resolved,targets:targets.map(a=>({...a}))});
    if(kind==='breach')Object.assign(cast,{mode,primary,partner,fort,ally,guide,resolved,targets:targets.map(a=>({...a}))});
    if(kind==='pursuit')Object.assign(cast,{mode,primary,target,partner,ally,guide,cover:!!cover,resolved});
    if(kind==='wake')Object.assign(cast,{mode,primary,ally,partner,resolved,extra:extra||0,targets:targets?.map(a=>({...a}))||[]});
    if(kind==='thunder')Object.assign(cast,{mode,primary,targets:targets.map(a=>({...a}))});
    if(kind==='skyway'){
      Object.assign(cast,{mode,primary,guide,targets:targets.map(a=>({...a}))});
      if(mode==='start'&&guide==='火引'){
        const key=emberSource;
        const mark=this.records.get(key)?.embers?.findLast(a=>a.target===primary);
        if(mark)mark.used=started;
      }
    }
    if(kind==='convoy'){
      cast.mode=mode;
      cast.riders=riders.map(r=>({...r}));
    }
    if(kind==='plume'){
      cast.partner=partner;cast.ally=ally;
      if(mode!=='swing'||cast.mode==='start')cast.mode=mode;
      if(mode==='swing')(cast.swings??=[]).push({time:this.sim.time,target:primary,amount});
    }
    if(kind==='bar'){
      cast.partner=partner;
      cast.mode=mode;
      if(mode==='stop')(cast.stops??=[]).push({time:this.sim.time,target:primary});
    }
    if(kind==='lure'||kind==='coil'||kind==='bolt'||kind==='forget')Object.assign(cast,{mode,primary,partner});
    if(kind==='forget'&&mode==='refund'){
      cast.triggered=this.sim.time;
      this.returnedSkills.set(ally,cast);
    }
    if(kind==='suture'){
      if(!mode)Object.assign(cast,{patients,visits:[]});
      else cast.visits.push({mode,partner,amount,time:this.sim.time});
    }
    if(kind==='feast'){
      if(!mode)Object.assign(cast,{drops:0,denied:0,expired:0,wasted:0,saved:0,guests:[]});
      if(mode==='drop'){
        cast.drops++;
        cast.lastDrop=this.sim.time;
      }
      if(mode==='deny')cast.denied++;
      if(mode==='expire')cast.expired++;
      if(mode==='eat'){
        cast.guests.push(partner);
        if(!amount&&!refundUsed)cast.wasted++;
        cast.saved+=refundUsed;
      }
    }
    if(kind==='rainbow'){
      cast.primary=primary;cast.mode=mode;cast.stripped=stripped;
      if(!count)cast.killed=this.records.get(primary)?.died===started;
      if(partner)(cast.protected??=[]).push(partner);
    }
    if(kind==='thorn'){
      cast.primary=primary;cast.mode=mode;
      if(partner){cast.partner=partner;cast.triggered=this.sim.time}
    }
    if(kind==='ride'){
      cast.mode=mode;
      if(!count)cast.killed=this.records.get(primary)?.died===started;
      else{cast.partner=partner;cast.triggered=this.sim.time}
    }
    if(kind==='passage'&&count)(cast.moved??=[]).push(passenger);
    // The wolf switches targets once per E, even when nobody needs cleansing.
    if(kind==='turn'&&count)cast.triggered=this.sim.time;
    // A completed return can cross no enemies. Keep it distinct from an
    // interrupted cast without holding on to the field or its unit objects.
    if(kind==='moon'){
      cast.resolved=!!resolved;
      if(cancelled)cast.cancelled=cancelled;
      if(resolved){cast.relay=relay;cast.extra=extra}
    }
  }

  hit(source,target,amount){
    const b=this.engage(target,amount),r=this.records.get(source.id);
    const dead=target.hp<=0,now=this.sim.time;
    if(r){
      r.damage+=amount;
      b.teams[r.team].damage+=amount;
      // Effective damage counts once, overkill is already capped in Sim.
      // Siege and wildlife have large HP pools and are discounted for MVP.
      let value=amount*(target.wild?.4:target.building?.6:1);
      if(dead){
        if(target.wild){r.wild++;value+=45}
        else if(target.building){r.buildings++;value+=100}
        else {r.kills++;value+=target.hero?240:target.type==='worker'?35:85}
      }
      this.credit(b,r,value);
      if(!target.wild && !target.building){
        let hits=this.attackers.get(target.id);
        if(!hits)this.attackers.set(target.id,hits=new Map());
        hits.set(r.id,now);
        if(dead)for(const [id,time] of hits){
          if(id===r.id || now-time>8)continue;
          const helper=this.records.get(id);
          if(helper.team===r.team){
            helper.assists++;
            this.credit(b,helper,30);
          }
        }
      }
    }
    if(!dead)return;
    this.attackers.delete(target.id);
    if(target.wild){
      if(target.kind===2)b.boss=true;
      return;
    }
    const fallen=this.records.get(target.id);
    if(!fallen)return;
    fallen.alive=false;
    fallen.died=now;
    const s=b.teams[target.team];
    if(target.building){
      s.buildings++;
      if(target.type==='base')b.fallenBase=target.team;
    }else{
      s.lost++;
      s.types[target.type]=(s.types[target.type]||0)+1;
      if(target.hero){
        s.heroes++;
        const name=this.sim._defs(target.team)[target.type].heroTitle;
        this.growth(fallen,'death',name+'阵亡');
        this.event('death',target.team,name+'阵亡',target);
      }
    }
  }

  label(b){
    const {map,war,players}=this.sim;
    const camp=i=>players[0].race===players[1].race?(i?'红方':'青方'):DATA.races[players[i].race].name;
    if(b.fallenBase>=0)return camp(b.fallenBase)+'主城陷落';
    if(b.boss)return '玄渊蛟讨伐战';
    const names=[];
    for(const [i,p] of map.spawns.entries()){
      if(i<players.length)names.push({...p,name:camp(i)+'主城'});
    }
    if(war)names.push(...war.sites,...war.camps.map(c=>({...c,name:'守兽营地'})));
    let nearest=null,dist=81;
    for(const p of names){
      const d=distance2(p,b);
      if(d<dist && p.name){dist=d;nearest=p}
    }
    if(nearest)return nearest.name+(nearest.name.endsWith('主城')?'攻防战':'争夺战');
    // Match the diamond projection in WorldChart.xy.
    const col=Math.min(2,Math.max(0,Math.floor(1.5*(1+(b.x-b.y)/map.w))));
    const row=Math.min(2,Math.max(0,Math.floor(1.5*(b.x+b.y+1)/map.w)));
    return ['西北','北部','东北','西部','中央','东部','西南','南部','东南'][row*3+col]+
      (b.teams[0].lost+b.teams[1].lost>6?'会战':'遭遇战');
  }

  battles(){
    const out=[];
    for(const b of this.clashes){
      const [a,c]=b.teams,lost=a.lost+c.lost,structures=a.buildings+c.buildings,heroes=a.heroes+c.heroes;
      if(!b.boss && !heroes && !structures && lost<2 && b.total<450)continue;
      const score=Math.round(b.total/10)+lost*50+structures*120+heroes*240+(b.boss?240:0)+(b.fallenBase>=0?600:0);
      for(const s of b.teams)s.damage=Math.round(s.damage);
      out.push({start:b.start,end:b.end,x:Math.round(b.x),y:Math.round(b.y),teams:b.teams,score,label:this.label(b)});
    }
    return out;
  }

  // Sampled resources keep their regular cadence. Spending and roster
  // changes can happen between samples, even twice in a single tick.
  static curve(team,field,resource=0){
    const points=new Map([[0,0]]),marks=[];
    if(field==='spent'){
      for(const c of team.charges){
        points.set(c.time,c.spent[resource]);
        if(c.kind)marks.push(c);
      }
    }else if(field==='army'||field==='workers'){
      const changes=new Map(),seen=new Set();
      const change=(time,n)=>changes.set(time,(changes.get(time)||0)+n);
      for(const u of team.units){
        if((field==='workers')!==(u.type==='worker'))continue;
        change(u.born,1);
        if(u.left!=null)change(u.left,-1);
        if(field==='army'&&!seen.has(u.type)){
          seen.add(u.type);
          marks.push({time:u.born,type:u.type,kind:'debut',origin:u.origin});
        }
      }
      let n=0;
      for(const [time,delta] of [...changes].sort((a,b)=>a[0]-b[0]))points.set(time,n+=delta);
    }else{
      for(const sample of team.samples){
        const v=sample[field];
        points.set(sample.time,Array.isArray(v)?v[resource]:v);
      }
    }
    return {points,marks};
  }

  finish(){
    if(this.result)return this.result;
    this.sample();
    const tables=this.teams.map(()=>new Map());
    for(const r of this.records.values()){
      const team=this.teams[r.team],table=tables[r.team];
      const alive=!!this.sim.get(r.id);
      if(r.origin==='pending' && !alive && r.died===null)continue; // cancelled foundation
      if(!table.has(r.type))table.set(r.type,{type:r.type,building:r.building,
        initial:0,produced:0,reinforced:0,lost:0,alive:0,pending:0,withdrawn:0,...combat()});
      const type=table.get(r.type);
      type[r.origin]++;
      if(r.died!==null)type.lost++;
      else if(alive)type.alive++;
      else type.withdrawn++;
      r.alive=alive;
      for(const k of Object.keys(combat())){
        r[k]=Math.round(r[k]);
        type[k]+=r[k];
      }
      if(r.building)continue;
      for(const c of r.tactics||[])if((c.kind==='thorn'||c.kind==='rainbow')&&c.mode==='mark'){
        const died=this.records.get(c.primary)?.died;
        if(died!=null&&died<c.until&&(r.died==null||died<r.died))c.mode='lost';
        else if(r.died!=null&&r.died<c.until)c.mode='interrupted';
        else if(this.sim.time>=c.until)c.mode='expired';
      }
      for(const c of r.tactics||[])if(c.kind==='passage'&&c.moved&&this.sim.time>=c.until){
        c.remaining=c.moved.filter(id=>{
          const a=this.records.get(id);
          return a&&(a.died===null||a.died>c.until);
        }).length;
      }
      team.units.push(r);
      if(r.hero)team.heroes.push(r);
      if(r.score>0 && (!team.best || r.score>team.best.score))team.best=r;
    }
    for(const [i,t] of this.teams.entries())t.types=[...tables[i].values()];
    this.result={teams:this.teams,battles:this.battles(),events:this.events,
      duration:this.sim.time,surrender:this.surrender};
    if(this.sim.ledger===this)delete this.sim.ledger;
    this.projects.clear();
    this.records.clear();
    this.attackers.clear();
    this.clashes.length=this.active.length=0;
    return this.result;
  }
}
globalThis.BattleLedger=BattleLedger;
})();
