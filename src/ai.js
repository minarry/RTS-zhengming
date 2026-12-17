// Deterministic skirmish opponent. Everything, including spell cooldowns and
// training costs, goes through the exact command path used by human players.
(() => {
  'use strict';
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const nearest = (from, candidates) => candidates.reduce((best, o) =>
    !best || dist2(from, o) < dist2(from, best) ? o : best, null);
  const profiles = [
    // think is measured in ticks; plan counts think cycles. Other timings use game seconds.
    {think:36, plan:3, workers:7, pop:22, wave:222, interval:106, mass:6, towers:1, tech:[65,115,184], path:155,
      lesson:{earliest:200,budget:[4,8],patrol:45,contest:132,pressure:285,siege:375}},
    {think:21, plan:3, workers:10, pop:36, wave:170, interval:86, mass:9, towers:1, tech:[36,78,126], path:104,
      lesson:{earliest:150,budget:[6,12],patrol:46,contest:88,pressure:240,siege:320}},
    // Hard and master have no lower training target of their own.
    {think:9, plan:4, workers:15, wave:103, interval:49, mass:16, towers:2, tech:[18,42,84], path:66},
    {think:6, plan:4, workers:16, wave:128, interval:38, mass:20, towers:2, tech:[13,37,78], path:58},
    {think:44, plan:4, workers:6, pop:20, wave:285, interval:150, mass:5, towers:0, tech:[100,165,230], path:210,
      lesson:{earliest:270,budget:[3,6],patrol:44,contest:178,pressure:345,siege:465}}
  ];
  const personalities = {
    rush:  {wave:-31, tech:21, path:'forge'},
    fort:  {wave: 30, tech: 6, path:'forge'},
    raid:  {wave:-10, tech:-5, path:'shrine'},
    tech:  {wave: 17, tech:-15,path:'shrine'},
    hero:  {wave:  7, tech: 0, path:'shrine'},
    adapt: {wave:  0, tech: 0}
  };
  const hp = e => e.hp / e.maxHp;
  const point = e => ({x:e.x, y:e.y});
  const isFighter = e => !e.building && e.type !== 'worker';
  // Approximate a unit's remaining combat potential. Attack power, durability,
  // range and veteran status all matter more than counting bodies in a wave.
  function force(e) {
    if (e.hp <= 0 || !e.damage || e.progress < 1) return 0;
    if (e.building) return e.type === 'base' ? 3 : 2.4;
    if (e.type === 'worker') return .15;
    const d = DATA.races[e.race].defs[e.type];
    return Math.sqrt(e.hp * e.damage / d.period / 1800) *
      (d.range > 3 ? 1.3 : 1) * (e.hero ? 1.35 : 1);
  }
  const power = units => units.reduce((n,u) => n+force(u),0);
  const other = path => path === 'forge' ? 'shrine' : 'forge';
  // Faction-specific core units for each doctrine.
  const formations=[
    {forge:['melee','mage','heavy','warden'],shrine:['ranged','seeker','flyer','avatar']},
    {forge:['melee','ranged','warden','titan'],shrine:['ranged','vanguard','flyer','avatar']},
    {forge:['melee','heavy','warden','titan'],shrine:['ranged','mage','seeker','avatar']},
    {forge:['melee','vanguard','warden','titan'],shrine:['ranged','heavy','seeker','avatar']}
  ];
  // Opening order, preferred troop ratios and extra producer per faction.
  const plans = [
    {tech:['temple','roost','relic'], extra:'barracks',
      mix:{melee:24, ranged:22, heavy:11, mage:12, flyer:9, vanguard:12, sage:10}},
    {tech:['roost','temple','relic'], extra:'roost',
      mix:{melee:24, ranged:28, heavy:12, mage:9, flyer:10, vanguard:10, sage:7}},
    {tech:['relic','temple','roost'], extra:'temple',
      mix:{melee:14, ranged:22, heavy:14, mage:15, flyer:11, vanguard:14, sage:10}},
    {tech:['temple','relic','roost'], extra:'barracks',
      mix:{melee:25, ranged:24, heavy:15, mage:10, flyer:9, vanguard:10, sage:7}}
  ];
  // Long routes need forward drop-offs. All scouting, construction and army
  // movement still use normal player commands, with ordinary costs and vision.
  class Frontier {
    constructor(bot,compact=false){
      this.b=bot;
      const {sim,goal,level,style,tutorial}=bot;
      this.route=this.traceRoute();
      this.march=Math.max(20,Math.min(120,this.route.length*.5));
      this.retry=new Map();
      this.nextSurvey=tutorial?136:[86,59,46,40][level];
      this.nextGuard=0;
      this.trainedAt=new Set();
      this.nextTower=115;
      this.marches=[];
      this.guards=new Map();
      this.expansions=0;
      this.seenDepots=new Set();
      this.reassignAt=new Map();
      // Short maps only need remote drop-offs once the home veins run low.
      if(compact){
        this.march=0;
        this.nextSurvey=0;
        return;
      }
      bot.style={...style,workers:style.workers+(tutorial?1:[2,3,3,3][level]),
        mass:style.mass+(tutorial?0:[1,3,4,5][level])};
      bot.nextWave+=Math.min(25,this.march*.4);
      // The faster tortoise keeps up on short crossings. On very long
      // classic routes, regroup before committing the spirit army to a
      // base trade: its mental back line cannot damage buildings.
      if(bot.race===2){
        if(sim.war)bot.nextWave+=20;
        else if(this.march>40)bot.nextWave+=Math.min(60,this.march);
      }
      // On very long routes an early push outruns its reinforcements.
      // A master instead lets a second column catch up before departing.
      if(level===3 && this.march>40) bot.nextWave+=Math.min(48,this.march);
      bot.nextScout=level>1?24:36;
      bot.rally=this.along(.18);
      bot.observation=this.along(.8);
      // A flank aims for a public satellite mine, not a hidden enemy worker.
      const outer=sim.map.nodes.filter(n=>n.kind===0 && dist2(goal,n)>120 && dist2(goal,n)<625);
      this.satellite=nearest(bot.approach,outer);
    }

    // Trace a stable route over the public terrain only. This keeps the
    // forward muster point out of lakes, mountain pockets and island interiors.
    traceRoute(){
      const {home,goal,sim,team}=this.b;
      const {w,h,tiles,nodes}=sim.map, from=home.y*w+home.x, to=goal.y*w+goal.x;
      const prev=new Int32Array(w*h).fill(-1);
      const pass=Uint8Array.from(tiles,t=>Number(t===0 || t===4 || t===5));
      for(const n of nodes) pass[n.y*w+n.x]=0;
      const open=[from],sign=team?-1:1;
      prev[from]=from;
      for(let i=0;i<open.length && prev[to]<0;i++){
        const k=open[i],x=k%w;
        for(let dy=-sign;dy!==2*sign;dy+=sign) for(let dx=-sign;dx!==2*sign;dx+=sign){
          const n=k+dx+dy*w;
          if(x+dx<0 || x+dx>=w || !pass[n] || prev[n]!==-1)continue;
          if(dx && dy && (!pass[k+dx] || !pass[k+dy*w]))continue;
          prev[n]=k;open.push(n);
        }
      }
      const path=[];
      if(prev[to]>=0) for(let i=to;i!==from;i=prev[i])path.push({x:i%w,y:Math.floor(i/w)});
      return path.reverse();
    }
    along(f){
      return this.route[Math.floor(this.route.length*f)] || this.b.waypoint(f);
    }

    // Pick a mine by travel distance, remaining reserves, visible opposition
    // and central access. Reachability honours obstacles on custom maps.
    chooseSite(nodes,ports){
      const b=this.b;
      let choice=null,best=Infinity;
      const middle=this.along(.5);
      for(const n of nodes){
        if(n.kind!==0 || n.amount<300 || b.sim.time<(this.retry.get(n.id)||0)) continue;
        const base=nearest(n,ports),haul=Math.sqrt(dist2(base,n));
        if(haul<10 || dist2(b.goal,n)<130 || !b.workers.some(w=>b.sim.reachableNode(w,n)))continue;
        const threat=b.enemies.filter(o=>dist2(o,n)<100 && (o.building || isFighter(o)));
        if(threat.length) continue;
        const score=haul + Math.sqrt(dist2(n,b.home))*.22 - Math.min(3000,n.amount)/680 - (n.rich?3:0) +
          (this.expansions ? Math.sqrt(dist2(n,middle))*.48 : 0);
        if(score<best){choice=n;best=score;}
      }
      return choice;
    }

    // The worker walks out before construction. A 3x3 warehouse is placed
    // close enough for quick handoffs, without sealing the mine or a pass.
    place(type,center,worker,nodes){
      const {sim,team,goal}=this.b, tower=type==='tower';
      const sites=[];
      for(let y=center.y-5;y<=center.y+5;y++) for(let x=center.x-5;x<=center.x+5;x++){
        const p={x,y};
        const ds=dist2(p,center);
        if(ds<(tower?10:5) || ds>26 || !sim.canBuild(team,type,x,y)) continue;
        let score=Math.abs(ds-(tower?15:7))*.6;
        if(sim.map.tiles[y*sim.map.w+x]===5) score+=4;
        if(tower) score+=Math.sqrt(dist2(p,goal))*2;
        for(const n of nodes) if(dist2(n,center)<49){
          if(!tower) score+=Math.sqrt(dist2(n,p))*.75;
          else if(dist2(n,p)<5) score+=20;
        }
        sites.push({p,score});
      }
      if(sites.length){
        sites.sort((a,b)=>a.score-b.score);
        const served=this.b.supplyLines();
        for(const {p} of sites.slice(0,14)){
          if(this.b.supplyLines({...p,type})<served) continue;
          if(this.b.issue('build',[worker],{what:type,...p})) return true;
        }
      }
      return false;
    }

    survey(nodes,depots){
      const b=this.b,{sim,workers,base,buildings,level}=b;
      if(sim.time<this.nextSurvey || !buildings.some(o=>o.type==='barracks' && o.progress===1)) return;
      if(!this.project){
        if(b.alarm || workers.length<4 || depots.some(d=>d.progress<1)) return;
        const ports=[base,...depots];
        const localGold=nodes.filter(n=>n.kind===0 && ports.some(d=>dist2(d,n)<100));
        if(localGold.length && depots.length>=(b.tutorial?1:[2,3,4,4][level])) return;
        const mine=this.chooseSite(nodes,ports);
        const pioneers=workers.filter(w=>!w.carry && ['idle','gather'].includes(w.order.type));
        const worker=mine && nearest(mine,pioneers.filter(w=>sim.reachableNode(w,mine)));
        if(!worker){this.nextSurvey=sim.time+6;return;}
        this.project={site:mine,builder:worker.id,expires:sim.time+42+Math.sqrt(dist2(mine,worker))};
        b.issue('move',[worker],point(mine));
        return;
      }
      const n=nodes.find(n=>n===this.project.site), w=sim.get(this.project.builder);
      const abandon=!w || !n || sim.time>this.project.expires ||
        b.enemies.some(e=>isFighter(e) && dist2(e,n)<64);
      if(abandon){
        if(w && w.order.type==='move') b.issue('move',[w],point(nearest(w,[base,...depots])));
        this.retry.set(this.project.site.id,sim.time+45);
        this.nextSurvey=sim.time+8;
        this.project=null;return;
      }
      if(dist2(n,w)>42){
        if(w.order.type!=='move') b.issue('move',[w],point(n));
        return;
      }
      if(!b.affordable('depot')) return;
      if(this.place('depot',n,w,nodes)){
        this.nextSurvey=sim.time+(level>=2?66:85);
        this.project=null;
      }else{
        this.nextSurvey=sim.time+5;
        this.retry.set(n.id,sim.time+40);
        this.project=null;
      }
    }

    // A warehouse shares resource priorities with the capital but gets its
    // own local haulers. Preserve loaded trips and avoid oscillating workers.
    work(){
      const b=this.b,{sim,workers,base,buildings,player,level}=b;
      const nodes=b.deposits.filter(n=>n.amount>0 &&
        (!b.lesson || sim.time>=b.lesson.pressure || dist2(n,b.home)<dist2(n,b.goal)));
      const depots=buildings.filter(d=>d.type==='depot');
      const ready=depots.filter(d=>d.progress===1);
      const ports=[base,...ready];
      for(const depot of ready) if(!this.seenDepots.has(depot.id)){
        this.seenDepots.add(depot.id); this.expansions++;
      }
      this.survey(nodes,depots);
      const available=workers.filter(w=>w.id!==this.project?.builder && ['idle','gather'].includes(w.order.type));
      // Protect productive mines with a local tower. Do not divert the
      // capital's last reserves or send workers through an active attack.
      if(level && !b.alarm && sim.time>=this.nextTower && b.affordable('tower') &&
        buildings.some(d=>d.type==='barracks' && d.progress===1) &&
        player.res[0]>160 && player.res[1]>105){
        for(const d of ready){
          if(buildings.some(t=>t.type==='tower' && dist2(t,d)<49) ||
            !nodes.some(n=>n.kind===0 && n.amount>400 && dist2(n,d)<64))continue;
          const w=nearest(d,available.filter(w=>!w.carry && dist2(w,d)<81));
          if(!w)continue;
          this.nextTower=sim.time+(this.place('tower',d,w,nodes)?55:18);
          break;
        }
      }
      const sites=nodes.map(n=>{
        const hub=nearest(n,ports);
        const danger=b.enemies.some(o=>isFighter(o) && dist2(o,n)<36);
        const haul=Math.sqrt(dist2(hub,n));
        return {n,score:haul+(danger?32:0),used:0};
      });
      const byId=new Map(sites.map(s=>[s.n.id,s]));
      const [gold,wood,essence]=player.res;
      const need=[gold>800 && wood<160?4:7,wood<170?3.6:wood>400 ? .7:2.5,
        essence>170?0:essence<80?2.3:1];
      if(level>=2){
        if(wood>240&&gold<240){need[0]=10;need[1]=1.5}
        if(player.tier>=2&&essence<80)need[2]=gold>300?4.8:3;
        if(gold>550&&wood<240)need[1]=4;
        if(level===3 && gold<240){
          if(wood>160)need[1]=wood>270?1:2.5;
          if(essence>65)need[2]=1;
          need[0]=10;
        }
      }
      const count=[0,0,0], miners=[];
      for(const w of available){
        if(w.order.type==='build')continue;
        const site=byId.get(w.order.target);
        if(site){site.used++;count[site.n.kind]++;}
        miners.push({w,site});
      }
      let moved=0;
      for(const {w,site} of miners){
        if(site && (w.carry || moved>=2 || sim.time<(this.reassignAt.get(w.id)||0)))continue;
        if(site){site.used--;count[site.n.kind]--;}
        let best=null,score=-Infinity;
        for(const candidate of sites){
          const {n,used}=candidate;
          const kind=n.kind;
          if(!need[kind] && !w.carry)continue;
          const priority=need[kind]/(count[kind]+.65);
          const distance=Math.sqrt(dist2(n,w));
          const cost=4+candidate.score+used*1.55+distance*.1;
          const fit=priority/cost*(site===candidate?1.19:1);
          if(fit>score && sim.reachableNode(w,n)){score=fit;best=candidate;}
        }
        if(best && best!==site){
          b.harvest(w,best.n);
          this.reassignAt.set(w.id,sim.time+9);
          if(site)moved++;
        }
        if(best || site){const assigned=best||site;assigned.used++;count[assigned.n.kind]++;}
      }
    }

    // A small escort can intercept a raid while the expeditionary army
    // keeps marching. Alarms at the capital always take priority.
    protect(){
      const b=this.b,{sim}=b;
      for(const [id,until] of this.guards)
        if(!sim.get(id) || sim.time>=until || b.alarm)this.guards.delete(id);
      if(b.alarm || sim.time<this.nextGuard || b.tutorial)return;
      this.nextGuard=sim.time+4;
      const depots=b.buildings.filter(d=>d.type==='depot');
      const danger=b.enemies.filter(e=>isFighter(e) && e.hp>0 && depots.some(d=>dist2(d,e)<81));
      const target=nearest(b.home,danger);
      const site=this.project?.site;
      // The initial field layout is public. Check cleared status only
      // through scouted deposits. Never follow a guardian through fog.
      if(!target && !this.guards.size && sim.time>=[71,42,24,16][b.level]){
        const options=sim.mineFields.filter(f=>!this.trainedAt.has(f)&&
          ((f.tier<2 && dist2(b.home,f)<23*23) || (site && dist2(f,site)<16) ||
           depots.some(d=>dist2(d,f)<49 && b.deposits.some(n=>n.guarded && dist2(n,f)<16))));
        const field=options.sort((a,b2)=>a.tier-b2.tier || dist2(a,b.home)-dist2(b2,b.home))[0];
        if(field){
          const ore=b.deposits.find(n=>dist2(n,field)<16);
          const size=field.tier<2?3:5;
          const group=b.available().filter(u=>!u.focus&&hp(u)>.65&&dist2(u,field)<35*35)
            .sort((u,v)=>dist2(u,field)-dist2(v,field)).slice(0,size);
          if(ore?.guarded===false)this.trainedAt.add(field);
          else if(group.length>=size-1 && b.army.length>group.length){
            b.issue('attackMove',group,point(field));
            for(const u of group)this.guards.set(u.id,sim.time+23);
            this.trainedAt.add(field);
            b.status='清理矿场';
            return;
          }
        }
      }
      if(!target && (!site || dist2(site,b.home)<484 || !b.level || this.guards.size))return;
      const pointOfInterest=target||site;
      const units=b.available().filter(u=>!u.focus && (!target?.air || b.defs[u.type].antiAir))
        .sort((u,v)=>dist2(u,pointOfInterest)-dist2(v,pointOfInterest));
      const limit=target?Math.min(5,danger.length+1):2;
      const group=units.slice(0,Math.max(0,Math.min(units.length-2,limit-this.guards.size)));
      if(!group.length)return;
      b.issue('attackMove',group,point(pointOfInterest));
      for(const g of group)this.guards.set(g.id,sim.time+Math.min(45,12+Math.sqrt(dist2(g,pointOfInterest))*.6));
      b.status=target?'驰援分矿':'护送拓荒';
    }

    raidTarget(){
      const b=this.b;
      const depots=Array.from(b.intel.values()).filter(o=>o.type==='depot');
      return point(nearest(b.home,depots) || this.satellite || b.mine);
    }

    // The forward rally is distinct from the muster near home. Fast flyers
    // wait here for the siege train; reinforcements skip it after contact.
    launch(column){
      const b=this.b,sim=b.sim;
      if(column.length<4 || !b.level || b.raiders.size>=6 ||
         sim.time>480 || b.enemies.some(e=>e.type==='base')){
        b.issue('attackMove',column,b.goal);
        return;
      }
      const p=this.along(.57);
      this.marches.push({p,ids:new Set(column.map(u=>u.id)),expires:sim.time+this.march*.72+8});
      b.issue('attackMove',column,p);
    }

    regroup(column){
      const b=this.b;
      const staging=new Set();
      this.marches=this.marches.filter(group=>{
        const units=column.filter(u=>group.ids.has(u.id));
        if(!units.length)return false;
        const arrived=units.filter(u=>dist2(u,group.p)<30);
        if(arrived.length>=units.length*.72 || b.sim.time>=group.expires ||
            units.some(u=>u.focus && dist2(group.p,u)<100)){
          b.issue('attackMove',units.filter(u=>!u.focus),b.goal);
          return false;
        }
        for(const u of units)staging.add(u.id);
        return true;
      });
      return staging;
    }
  }

  // A separate field command for 逐鹿. Locations, banners and announcements
  // are public. Guard strength comes only from fighters we actually saw.
  class ConquestStrategy {
    constructor(b){
      this.b=b;
      this.war=b.sim.war;
      this.nextPlan=0;
      this.revision=this.war.revision;
      this.orders=new Map();
      this.assaultUntil=0;
      this.nextAssault=0;
      this.rebuildUntil=0;
      this.lastLoss=0;
      this.failures=new Map();
    }

    talents(){
      const {b}=this;
      for(const u of [...b.army,...b.workers.filter(w=>w.hero)]){
        if(!u.hero || u.talent)continue;
        const allies=b.army.filter(v=>v!==u && dist2(u,v)<36);
        const lead=allies.length>=3 && !allies.some(v=>v.talent==='banner');
        const what=lead?'banner':b.defs[u.type].range>2?'blade':'ward';
        b.issue('talent',[u],{what});
      }
    }

    // A displaced scout will not grant continuing access to enemy positions.
    // Discount older observations, but still respect a recently seen ambush.
    danger(p){
      const b=this.b;
      let estimate=0;
      for(const m of b.intel.values()){
        if(!m.fighter && m.type!=='tower')continue;
        const age=b.sim.time-m.time;
        if(age<16 && dist2(m,p)<81)estimate+=m.power*(1-age/16);
      }
      return estimate;
    }

    // Issue only changed orders. Preserve focus-fire targets, and let the
    // first ground soldier stand fast while the rest drive skirmishers off.
    assign(units,p,retreat=false){
      const {b,orders}=this;
      const group=[],recall=[];
      const anchor=p.radius && nearest(p,units.filter(u=>!u.air && dist2(u,p)<5));
      const stable=p.radius && p.owner===b.team && !p.contested && p.claim<0;
      for(const u of units){
        const enemy=u.focus && b.enemies.find(e=>e.id===u.focus);
        const lured=p.radius && enemy && dist2(enemy,p)>72;
        if(lured || (retreat && orders.get(u.id)!==p)){
          recall.push(u);
        }else if(stable && dist2(u,p)<10 && !enemy ||
          u===anchor && p.owner!==b.team && !p.contested && !u.focus){
          if(u.order.type!=='hold')b.issue('hold',[u]);
        }else if(orders.get(u.id)!==p ||
          (!u.focus && (u.order.type==='hold' || u.order.type==='idle' && dist2(u,p)>6))){
          group.push(u);
        }
        orders.set(u.id,p);
      }
      if(recall.length)b.issue('move',recall,point(p));
      if(group.length)b.issue('attackMove',group,point(p));
    }

    // Estimate how many bodies must remain to intercept a raid. A feint can
    // draw a few guards off the front; a real siege recalls the whole column.
    guard(units){
      const {b,war}=this;
      const {sim,base,alarm,defense,home}=b;
      const attacked=sim.time-base.lastHurt<3;
      if(sim.time>=war.ready[b.team] && (attacked || alarm && defense>5 && dist2(alarm,base)<36))
        b.issue('fortify',[base]);
      if(!alarm)return units;
      const critical=attacked && hp(base)<.6 || defense>.72*power(units);
      const guards=[];
      units.sort((a,c)=>dist2(a,home)-dist2(c,home));
      let required=defense*(b.personality==='fort'?1.8:1.3);
      for(const u of units){
        if(!critical && required<=0)break;
        if(!critical && alarm.air && !b.defs[u.type].antiAir)continue;
        guards.push(u);
        required-=force(u);
      }
      if(guards.length){
        b.status='驰援主城';
        // Always update a moving intercept position.
        b.issue('attackMove',guards.filter(u=>!u.focus),point(alarm));
        for(const u of guards)this.orders.delete(u.id);
      }
      return units.filter(u=>!guards.includes(u));
    }

    // A spring is both a comeback route and a staging area. Rally there
    // after losing a fight rather than trickling into a known garrison.
    refuge(u){
      return nearest(u,this.war.sites.filter(p=>p.kind==='spring' && p.owner===this.b.team &&
        !p.contested && p.claim<0 && this.danger(p)<1));
    }

    // Rank objectives from the army's current position. Pressure is public,
    // but neither the size nor approach direction of unseen enemies is known.
    options(units){
      const {b,war}=this;
      const {sim,team,level,personality:style}=b;
      const size=units.length,might=power(units);
      const center={x:0,y:0};
      for(const u of units){center.x+=u.x/size;center.y+=u.y/size;}
      const distance=p=>Math.sqrt(dist2(center,p));
      const urgency=war.score[1-team]>=war.limit-80;
      const safe=war.count(team)>=2;
      const able=units.some(u=>!u.air);
      const bids=[];
      const offer=(p,score,task)=>{
        const staying=p===this.main;
        bids.push({p,task,score:score-(distance(p)*.48)+(staying?10:0)});
      };
      for(const p of war.sites){
        const ours=p.owner===team,star=p.kind==='star';
        const danger=this.danger(p);
        const losing=p.claim===1-team || p.contested;
        const threatened=losing || danger>.7;
        if(!able && !threatened)continue;
        // With the scoring pair in hand, protect the altar instead of
        // marching the whole raid to a third spring. The wing can still probe.
        const trench=safe && style!=='rush' && (style!=='raid'||level>=2) && !urgency;
        let score=ours ? (threatened?76:(trench && p.kind==='altar'?53:10)) : star?76:48;
        if(!ours && !star){
          if(p.kind==='altar')score+=style==='tech'?25:10;
          if(p.claim===team)score+=16;
          if(p.owner===1-team)score+=trench?-18:8;
          if(losing)score+=7;
          if(urgency)score+=54;
          if(style==='raid' && p.kind==='spring' && (level<2||size>=10&&!safe))score+=12;
        }
        if(ours && threatened && (safe || style==='fort'))score+=12;
        if(star && distance(p)/2+5>war.until-sim.time)continue;
        if(urgency && star)continue;
        // If a fight looks hopeless, hit the other flank or gather reserves.
        if(level && !urgency && danger>might*(level===1?1.14:.94)+.5)score-=90;
        if(sim.time<this.failures.get(p))score-=36;
        if(!ours && level)score-=Math.min(18,danger*2);
        if(level>=2 && !star){
          // Gain the second point before splitting. Protect a scoring pair
          // from a visible raid, but rotate if the other flank is undefended.
          if(!ours && !safe && !urgency && !losing && danger<1.2)score+=16;
          if(ours && threatened && safe)score+=10;
          if(!ours && p.owner===1-team && !safe && danger<2)score+=10;
        }
        offer(p,score,ours?'驻守'+p.name:star?'争夺星陨':'抢占'+p.name);
      }
      for(const p of war.camps){
        if(!p.alive || urgency)continue;
        const boss=p.kind===2;
        const minimum=boss?8:p.kind===1?5:4;
        if(size<minimum || might<minimum*.75 || this.danger(p)>might*.5)continue;
        let score=boss?76:52;
        if(style==='hero')score+=19;
        if(!boss && !war.stats[team].camps)score+=17;
        offer(p,score,boss?'围猎玄渊蛟':'扫荡兽营');
      }
      if(war.layout.event==='meteor' && !war.active && war.forecast && level>=2 &&
        war.until-sim.time<18 && (safe || style==='raid') && !urgency)offer(war.forecast,style==='raid'?118:90,'预占星陨落点');
      const regroup=this.refuge(center)||b.rally;
      offer(regroup,20,'休整集结');
      return bids.sort((a,c)=>c.score-a.score);
    }

    // Winning on the map can be safer than a siege. Once committed, keep
    // the army moving until contact, a serious counterattack, or a flag crisis.
    siege(units){
      const {b,war}=this;
      const {sim,team,personality:style}=b;
      const when={rush:240,raid:300,fort:515,tech:375,hero:380,adapt:350}[style];
      const urgent=war.score[1-team]>=war.limit-65 && war.count(1-team)>=2;
      const base=b.enemies.find(e=>e.type==='base');
      if(urgent && !base)this.assaultUntil=0;
      if(sim.time<this.assaultUntil && (units.length>4 || base))return true;
      if(sim.time<Math.max(when,b.lesson?.siege||0) || sim.time<this.nextAssault || urgent || b.alarm)return false;
      const ahead=war.count(team)>=2 && war.score[team]>war.score[1-team];
      const enough=units.length>=(b.level?10:7) && power(units)>b.threat.army*1.18;
      if(ahead && style!=='rush' && (war.score[team]>war.limit-140 || sim.time<465))return false;
      if(!enough && !(sim.time>670 && (units.length>=5 || !units.some(u=>!u.air))))return false;
      this.assaultUntil=sim.time+60+(b.frontier?.march||0);
      this.nextAssault=this.assaultUntil+68;
      b.wave++;
      return true;
    }

    // A small independent ground party can claim an undefended wing. Leave
    // air units and promoted veterans with the main column whenever possible.
    split(units,bids,target){
      const {b}=this;
      if(!b.level || units.length<(b.personality==='raid'?5:7))return units;
      if(b.level>=2 && (units.length<10 || this.danger(target)>.55*power(units)))return units;
      // A small spirit column cannot hold the altar and send a second
      // patrol through ghost archers at the same time. Keep the group
      // together until reinforced unless we must deny imminent victory.
      if(b.level>=2 && b.race===2 && b.sim.players[1-b.team].race===3 &&
         units.length<16 && this.war.score[1-b.team]<this.war.limit-78)return units;
      const alt=bids.find(({p})=>p!==target && p.radius && p.owner!==b.team &&
        !p.contested && this.danger(p)<1.2);
      if(!alt)return units;
      const {p}=alt;
      const fit=u=>Math.sqrt(dist2(u,p))+(u.hero?22:0)-(this.orders.get(u.id)===p?10:0);
      const group=units.filter(u=>!u.air && !u.focus).sort((a,c)=>fit(a)-fit(c))
        .slice(0,b.personality==='raid' || b.level===3?3:2);
      if(units.filter(u=>!u.air).length<=group.length)return units;
      this.assign(group,p,true);
      return units.filter(u=>!group.includes(u));
    }

    // Spread a leading army over the land it controls. The reserve moves
    // independently, leaving small garrisons that opponents can overwhelm.
    garrison(units,target){
      const {b,war}=this;
      if(b.tutorial || war.count(b.team)<2 || units.length<10)return units;
      const size=Math.floor(units.length/(b.personality==='fort'?4:b.level>=2?9:6));
      for(const p of war.sites){
        if(p===target || p.owner!==b.team || p.contested || p.claim>=0)continue;
        const fit=u=>Math.sqrt(dist2(u,p))-(this.orders.get(u.id)===p?7:0)+(u.air?12:0);
        const guards=units.filter(u=>!u.focus).sort((a,c)=>fit(a)-fit(c)).slice(0,Math.min(size,units.length-7));
        this.assign(guards,p);
        units=units.filter(u=>!guards.includes(u));
      }
      return units;
    }

    regroup(units){
      const {b,war}=this;
      const {sim,team}=b;
      const losses=b.player.lost-this.lastLoss;
      if(losses>=3 || units.length<4 && losses>0){
        this.lastLoss=b.player.lost;
        if(this.main?.radius)this.failures.set(this.main,sim.time+38);
        if(units.length<8)this.rebuildUntil=sim.time+64;
      }
      const minimum=war.count(1-team)>=2?12:8;
      if(units.length>=minimum || b.level>=2 && units.length>=6 && power(units)>b.threat.army*1.2)this.rebuildUntil=0;
      if(!b.level || sim.time>=this.rebuildUntil ||
        war.score[1-team]>=war.limit-78 || b.alarm || war.count(team)>=2)return false;
      const location=this.refuge(b.home) || b.rally;
      // Probe a poorly defended wing while the rest recover. Send a pair
      // around the front, not a stream of individual replacements.
      const wing=war.sites.find(p=>p.kind==='spring' && p.owner!==team &&
        this.danger(p)<1.5 && sim.time>=(this.failures.get(p)||0));
      if(wing && units.length>5 && sim.time>=(this.nextProbe||0)){
        const squad=units.filter(u=>!u.air && !u.hero && !u.focus)
          .sort((a,c)=>dist2(a,wing)-dist2(c,wing)).slice(0,2);
        if(squad.length===2){
          this.nextProbe=sim.time+42;
          this.assign(squad,wing,true);
        }
      }
      this.assign(units.filter(u=>!wing || this.orders.get(u.id)!==wing),location,true);
      b.status='休整集结';
      return true;
    }

    plan(){
      const {b,war}=this;
      const {sim,team,level}=b;
      let units=this.guard(b.available());
      if(!units.length)return;
      if(sim.time<(b.tutorial?110:level?7:28) && !b.alarm)return;
      const wing=nearest(b.home,war.sites.filter(p=>p.kind==='spring'));
      if(b.lesson && sim.time<b.lesson.pressure && !b.alarm){
        // Give the player time to explore. Keep the second objective
        // contestable, with a small ground patrol rather than the whole army.
        const near=war.sites.filter(p=>p.kind!=='star' && dist2(p,b.home)<dist2(p,b.goal));
        const homeSite=nearest(b.home,near);
        if(!homeSite)return;
        const contest=sim.time>=b.lesson.contest;
        const center=nearest(b.rally,war.sites.filter(p=>p.kind==='altar'&&dist2(p,b.goal)>144));
        const party=units.filter(u=>!u.air && !u.hero).slice(0,contest?b.lesson.budget[0]:2);
        const goal=contest && center && homeSite.owner===team && !homeSite.contested ? center : homeSite;
        this.assign(party,goal);
        this.assign(units.filter(u=>!party.includes(u)),b.rally,true);
        b.status=contest?'小队试探':'守卫近点';
        return;
      }
      // The opening patrol races for a spring. Reinforcements gather before
      // the first hunt so a single swordsman won't be sent to fight a beast.
      if(wing && sim.time<45 && b.personality!=='rush' && !b.alarm){
        if(wing.owner!==team && this.danger(wing)<2){
          const runner=nearest(wing,units.filter(u=>!u.air));
          if(runner){
            this.assign([runner],wing);
            units=units.filter(u=>u!==runner);
            b.status='探查'+wing.name;
          }
        }
        if(units.length<4)return;
      }
      if(this.regroup(units))return;
      const bids=this.options(units);
      const siege=this.siege(units);
      const target=siege?b.goal:bids[0].p;
      this.main=target;
      if(!b.alarm)b.status=siege?'反推敌城':bids[0].task;
      if(!siege && !target.alive)units=this.garrison(units,target);
      if((!target.alive || units.length>=11) && (b.personality==='raid' && level<2 ||
          war.count(team)<2 && war.count(1-team)<2 || units.length>=15))units=this.split(units,bids,target);
      this.assign(units,target);
      if(siege){
        const base=b.enemies.find(e=>e.type==='base');
        if(base)b.issue('attack',units.filter(u=>dist2(u,base)<56 && u.order.target!==base.id && sim._canHit(u,base)),{target:base.id});
      }
    }

    step(){
      const {b,war}=this;
      const {sim}=b;
      this.talents();
      if(!b.tutorial){
        const beasts=sim.entities.filter(e=>e.wild && sim.visible(b.team,e.x,e.y));
        b.cast(beasts.length?b.enemies.concat(beasts):b.enemies);
      }
      for(const [id,time] of b.retreating)
        if(!sim.get(id) || sim.time>=time)b.retreating.delete(id);
      for(const id of this.orders.keys())if(!sim.get(id))this.orders.delete(id);
      b.frontier?.protect();
      if(this.revision!==war.revision){this.orders.clear();this.revision=war.revision;}
      const alarm=!!b.alarm;
      if(sim.time>=this.nextPlan || alarm!==this.alarm){
        this.nextPlan=sim.time+[6,3.2,2.2,1.5][b.level];
        this.alarm=alarm;
        this.plan();
      }
      b.focus();
    }
  }

  class Bot {
    constructor(sim, team, difficulty = 1, personality = 'auto') {
      this.sim = sim;
      this.team = team;
      this.difficulty = profiles[difficulty] ? Number(difficulty) : 1;
      this.tutorial = this.difficulty===4;
      this.level = this.tutorial ? 0 : this.difficulty;
      this.style = profiles[this.difficulty];
      this.race = sim.players[team].race;
      this.defs = DATA.races[this.race].defs;
      this.paths = DATA.races[this.race].paths;
      this.plan = plans[this.race];
      this.recruited = new Set();
      // The public map shows initial deposits. Do not keep a live reference
      // to a mine after vision is lost, or read its remaining stock in fog.
      this.deposits=sim.map.nodes.map((n,i)=>({...point(n),type:'node',kind:n.kind,rich:!!n.rich,amount:n.amount,id:-1-i}));
      this.miningTrips=new Map();
      this.home = sim.map.spawns[team];
      this.goal = sim.map.spawns[1 - team];
      // Automatic openings use only public map attributes and our own race.
      // Opening limits also apply when the player explicitly selects rush.
      const seed = this.race + sim.map.nodes.length + sim.map.tiles.filter(t=>t===4).length;
      this.personality = Object.hasOwn(personalities,personality) ? personality :
        this.level >= 1 ? 'adapt' : !this.tutorial ? 'rush' : ['rush','fort','raid','tech','adapt'][seed%5];
      this.bias = personalities[this.personality];
      this.doctrine = this.bias.path || ['forge','shrine','shrine','forge'][this.race];
      this.status = '经营营地';
      this.lesson=this.style.lesson;
      this.nextWave = Math.max(this.lesson?.earliest||0,this.style.wave + this.bias.wave);
      this.nextPlan = this.nextThink = 0;
      this.lastAir = this.lastAlarm = this.lastSiege = -Infinity;
      this.nextFocus = this.nextBrace = 0;
      this.exhaustedAt = null;
      this.lastGoldAt = 0;
      this.raiders = new Set();
      this.wave = 0;
      this.intel = new Map();
      this.retreating = new Map();
      this.flank = new Set();
      this.nextScout = this.level === 1 ? 55 : 31;
      this.nextRaid = this.personality === 'raid' ? 52 : 122;
      this.rally = this.waypoint(.21);
      this.observation = this.waypoint(.79);
      this.mine = nearest(this.goal,sim.map.nodes.filter(n=>n.kind===0)) || this.goal;
      this.approach = this.waypoint(.5,this.mine.y < this.goal.y ? -1 : 1);
      this.regroups = 0;
      this.reviewAt = 0;
      this.frontier = (sim.war || Math.max(sim.map.w,sim.map.h)>46) && this.defs.depot ? new Frontier(this) : null;
      // Keep the teaching profiles' soft limits. A low-cap battle also
      // needs room for soldiers and a muster size the army can reach.
      const limit=sim.popLimit??DATA.population.defaultLimit;
      const extra=this.frontier?(this.tutorial?6:9):0;
      this.popTarget=this.style.pop==null?limit:Math.min(limit,this.style.pop+extra);
      // Keep space and resources for the first specialists before committing
      // to a larger army. This is an opening budget, not a supply limit.
      const pop=Math.min(this.popTarget,60);
      const workers=Math.min(this.style.workers,Math.floor(limit/3));
      this.style={...this.style,pop,workers,mass:Math.min(this.style.mass,Math.floor((pop-workers)*.8))};
      this.conquest = sim.war ? new ConquestStrategy(this) : null;
    }

    // Choose traversable staging areas without inspecting the fogged grid.
    // A perpendicular offset sends light troops down another lane.
    waypoint(fraction, side=0) {
      const {map}=this.sim;
      const dx=this.goal.x-this.home.x, dy=this.goal.y-this.home.y;
      const tx=this.home.x+dx*fraction+dy*.5*side;
      const ty=this.home.y+dy*fraction-dx*.5*side;
      let best=this.home,score=Infinity;
      for(let i=0;i<map.tiles.length;i++){
        const t=map.tiles[i];
        if(t!==0 && t!==4 && t!==5) continue;
        const x=i%map.w,y=Math.floor(i/map.w);
        const value=(tx-x)**2+(ty-y)**2+(t===5?0:3);
        if(value<score && !map.nodes.some(n=>n.x===x && n.y===y)){
          best={x,y};score=value;
        }
      }
      return point(best);
    }

    // Never hold live references to enemies once they leave vision.
    observe() {
      const time=this.sim.time, visible=new Set();
      for (const e of this.enemies) {
        visible.add(e.id);
        this.intel.set(e.id,{...point(e), time, air:e.air, hero:e.hero, type:e.type, power:force(e),
          fighter:isFighter(e), ranged:DATA.races[e.race].defs[e.type].range>=3});
        if(e.air) this.lastAir=time;
      }
      let air=0, melee=0, ranged=0, towers=0;
      for(const [id,m] of this.intel) {
        if(time-m.time>45 || (!visible.has(id) && this.sim.visible(this.team,m.x,m.y))){
          this.intel.delete(id); continue;
        }
        const strength=m.power*(1-(time-m.time)/70);
        if(m.fighter){
          if(m.air) air+=strength;
          else if(m.ranged) ranged+=strength;
          else melee+=strength;
        } else if(m.type==='tower') towers++;
      }
      this.threat={air,melee,ranged,towers,army:air+melee+ranged};
      this.airThreat = time-this.lastAir<60;
      const nearby=this.enemies.filter(o=>dist2(this.home,o)<=110);
      this.alarm=nearest(this.home,nearby.filter(isFighter))||nearest(this.home,nearby);
      this.defense=power(nearby);
      if(this.defense>=4 || time-this.base.lastHurt<3)this.lastSiege=time;
      // A completed or in-progress mastery is a commitment. Until then the
      // adaptive personality can switch branches after new information.
      if(!this.paths || this.bias.path || this.level===0) return;
      const commitment=this.buildings.find(b=>this.paths[b.type] &&
        (this.player.tech[b.type]===2 || b.queue.some(q=>q.type==='research' && q.level===2)));
      if(commitment){this.doctrine=commitment.type;return;}
      if(this.level>=2)return this.chooseDoctrine();
      if(air>1.5 || melee>ranged*1.4+3) this.doctrine='shrine';
      else if(towers>=2 || ranged>melee*1.25+2) this.doctrine='forge';
    }
    // Only visible troops and the last observation of each contact participate.
    // The two branches have different jobs in each faction. Keep a choice long
    // enough to finish its school and avoid pivoting on a lone scout.
    chooseDoctrine() {
      const {air,melee,ranged,towers,army}=this.threat;
      if(army<1.4 && !towers)return;
      const now=this.sim.time;
      if(now<this.reviewAt && !(this.race===0&&air>1.5&&this.doctrine!=='shrine'))return;
      const casters=[...this.intel.values()].filter(m=>m.fighter&&(m.hero||m.type==='mage'||m.type==='seeker'||m.type==='sage')).length;
      const ownAir=this.army.filter(u=>u.air).length;
      const ownFront=this.army.filter(u=>!u.air&&this.defs[u.type].range<=2).length;
      const pressure=this.conquest && this.sim.war.count(1-this.team)>=2;
      const vote=[
        // Tianheng: shield pairs and siege vs. archers and air superiority.
        [melee*.9+towers*1.6+ownFront*.18, air*2.4+ranged*.52+ownAir*.6],
        // Beast: spell hunters against casters, venom against clusters.
        [casters*1.8+ranged*.52+towers, melee+air*.7+Math.min(4,army*.25)],
        // Spirit: repeated sword skills vs. additional ranged arcs.
        [ranged*.96+towers*1.4+ownFront*.22, melee*.72+air*1.7+ownAir*.55],
        // Ghost: frontline attrition at choke points vs. ranged life steal.
        [melee+ownFront*.18+(pressure?1:0), ranged*.86+air*1.4+towers]
      ][this.race];
      const preferred=vote[0]>vote[1]?'forge':'shrine';
      const committed=this.player.tech[this.doctrine] || this.buildings.some(b=>b.type===this.doctrine);
      if(preferred!==this.doctrine && Math.abs(vote[0]-vote[1])>(committed?2.1:.75)){
        this.doctrine=preferred;
        this.reviewAt=now+24;
      }
    }

    // Review the formation once per production pass, including queued troops.
    formation(count) {
      let total=0,front=0,aa=0,siege=0;
      for(const [type,d] of Object.entries(this.defs)){
        if(d.building||type==='worker')continue;
        const n=count[type]||0;
        total+=n;
        if(!d.air && d.range<=2)front+=n;
        if(d.antiAir)aa+=n;
        if(d.skill.kind==='shatter'||Affinity.specialty(d,this.defs.base)>0)siege+=n;
      }
      this.line={total,front,aa,siege};
    }

    formationWeight(type,d,count) {
      const {total,front,aa,siege}=this.line;
      const {air,army,towers}=this.threat;
      const missing=front<Math.max(2,total*(this.doctrine==='forge'?.34:.25));
      const melee=!d.air&&d.range<=2;
      let w=1;
      if(missing && melee && air<army*.6+1)w*=1.85;
      if(front>total*.52 && d.range>2)w*=1.45;
      if(aa<total*.32&&d.antiAir)w*=1.45;
      if(!siege && total>=7 && (towers||!this.conquest) && (d.skill.kind==='shatter'||Affinity.specialty(d,this.defs.base)>0))w*=2;
      if(d.basic.mental && (count.ranged||0)>3 && this.race===2 && !siege)w*=.55;
      const mix=formations[this.race][this.doctrine];
      if(mix.includes(type))w*=this.level===3?1.85:1.6;
      if(this.race===0 && type==='seeker'&&count.flyer)w*=1.6;
      if(this.race===1 && type==='titan' && this.threat.ranged>3)w*=1.65;
      if(this.race===2 && type==='seeker' && count.ranged>=3)w*=1.55;
      if(this.race===3 && type==='warden' && front>=3)w*=1.6;
      if(type==='ranged')w*=this.level===3?1.55:this.race===2?1.8:3.4;
      // Against human formations send the early screen first, then get
      // reach and sustain from the temple instead of massing short-range shots.
      if(!this.conquest&&!this.tutorial&&(this.race===1||this.race===3)&&
         this.sim.players[1-this.team].race===0&&total>=6){
        if(type==='ranged'&&(count.ranged||0)>=3)w*=.42;
        if(type==='melee')w*=2;
        if(type==='mage'||type==='sage'||type==='seeker')w*=1.8;
      }
      // In a contest for ground, shield the firing line against the ghost
      // roster. Use the public matchup, never the contents of unseen armies.
      if(this.conquest&&!this.tutorial&&this.race===2&&this.sim.players[1-this.team].race===3&&total>=5){
        if(type==='ranged')w*=2.2;
        if(type==='sage'||type==='flyer')w*=2;
        if(type==='vanguard')w*=.7;
      }
      // A sustained classic push needs a way through ranged screens. Once
      // enough lanterns have formed up, support them with cover or flanking
      // pressure rather than extending the line of short-ranged archers.
      if(this.race===3&&!this.conquest&&!this.tutorial&&total>=10&&(count.ranged||0)*2>=total){
        if(type==='ranged')w*=.55;
        if(type==='melee'||type==='heavy')w*=1.6;
        if(this.threat.ranged>=3&&(type==='sage'||type==='flyer'))w*=1.7;
      }
      return w;
    }

    candidateScore(u) {
      const d=this.defs[u.type],key=d.advanced.branch;
      let value=hp(u)+.2*u.level+.35*this.player.tech[key];
      if(this.level<2)return value;
      const nearby=this.army.filter(v=>v!==u&&dist2(v,u)<=25);
      value+=Math.min(5,nearby.length)*.07;
      if(!this.army.some(v=>v.hero&&this.defs[v.type].advanced.branch===key))value+=.4;
      if(this.doctrine===key)value+=.22;
      if(d.range>2)value+=.2;
      if(this.threat.towers && d.advanced.kind==='shatter')value+=.55;
      if(nearby.filter(v=>hp(v)<.65).length>=2 && ['heal','aegis'].includes(d.advanced.kind))value+=.75;
      const field=d.advanced.tactic?.kind;
      if(field==='cover'&&this.threat.ranged>=3&&nearby.length>=2)value+=.45;
      if((field==='hunt'||field==='echo')&&nearby.filter(a=>this.defs[a.type].range<=2).length>=2)value+=.4;
      if(field==='dream'&&nearby.length>=3)value+=.25;
      if(d.advanced.turn&&nearby.some(a=>!a.hero&&!a.air&&(a.rootTime||a.slowTime||hp(a)<.5)))value+=.4;
      return value;
    }

    step() {
      const {sim, team} = this;
      if (sim.tick < this.nextThink || sim.winner != null) return;
      this.nextThink = sim.tick + this.style.think;
      this.player = sim.players[team];
      const tech=this.player.tech;
      if(this.style.pop<this.popTarget && (tech.forge===2 || tech.shrine===2 || sim.time>=300))
        this.style.pop=this.popTarget;
      this.allies = sim.entities.filter(o => o.team === team);
      this.base = this.allies.find(o => o.type === 'base');
      if (!this.base) return;
      this.buildings = this.allies.filter(o => o.building);
      this.workers = this.allies.filter(o => o.type === 'worker');
      this.army = this.allies.filter(o => !o.building && o.type !== 'worker');
      if (this.exhausted()) {
        if (this.exhaustedAt === null) this.exhaustedAt = sim.time;
        if (sim.time >= this.exhaustedAt + 24) {
          sim.command(team, {type:'surrender'});
          return;
        }
      } else this.exhaustedAt = null;
      this.enemies = sim.entities.filter(o =>
        o.team === 1 - team && sim.visible(team, o.x, o.y));
      this.observe();
      if(this.race===2)this.resumeLamp();
      // Choose a healthy veteran for an open slot, preferring
      // commanders who can already use our branch's stronger order.
      if(sim.openHeroSlots(team)>0){
        const pool=this.race===3&&this.level>=2&&!this.tutorial&&!this.player.promoted.includes('worker')?
          this.army.concat(this.workers.filter(w=>w.level>=4&&w.hp>0&&!w.silenceTime&&
            sim.paperReady(w,this.defs.worker.advanced,this.enemies,true))):
          this.race===1&&this.level>=2&&!this.tutorial&&!this.player.promoted.includes('worker')?
          this.army.concat(this.workers.filter(w=>w.level>=4&&w.hp>0&&!w.silenceTime&&
            sim.scaleReady(w,this.enemies,true))):
          this.race===0&&this.level>=2&&!this.tutorial&&!this.player.promoted.includes('worker')?
          this.army.concat(this.workers.filter(w=>w.level>=4&&w.hp>0&&!w.silenceTime&&
            sim.rivetReady(w,this.defs.worker.advanced,this.enemies,true,this.buildings))):
          this.race===2&&this.level>=2&&!this.tutorial&&!this.player.promoted.includes('worker')?
          this.army.concat(this.workers.filter(w=>w.level>=4&&!w.hero&&
            sim.lampReady(w,this.defs.worker.advanced,this.enemies,true))):this.army;
        const candidate=pool.filter(u=>u.level>=4&&!sim.promoteError(u) &&
          (this.level<2 || hp(u)>.36 || this.alarm || this.enemies.some(v=>dist2(u,v)<25)))
          .sort((a,b)=>this.candidateScore(b)-this.candidateScore(a)||a.id-b.id)[0];
        if(candidate)this.issue('promote',[candidate]);
      }
      this.tactics();
      if(this.race===3&&this.level>=2&&!this.tutorial){
        this.keepPaperGate();
        for(const post of sim.stations[team]){
          if(!post.souls.length||post.packAt||post.readyAt>sim.time||post.callAfter>sim.time)continue;
          const veteran=this.army.filter(u=>!u.hero&&hp(u)<.68&&u.id!==this.scoutId&&
            !this.retreating.has(u.id)&&!['move','hold'].includes(u.order.type)&&
            dist2(u,post)>16&&dist2(u,post)<81&&(u.air||sim._line(post,u)))
            .sort((a,b)=>b.level-a.level||hp(a)-hp(b))[0];
          if(!veteran)continue;
          const k=2.6/Math.sqrt(dist2(post,veteran));
          const p={x:post.x+(veteran.x-post.x)*k,y:post.y+(veteran.y-post.y)*k};
          if((veteran.air||sim.grid.free(p.x,p.y))&&this.issue('move',[veteran],p)){
            this.retreating.set(veteran.id,sim.time+3);
            post.callAfter=sim.time+3;
          }
        }
      }
      if(this.race===0&&this.level>=2&&sim.winner===null)this.returnRide();
      if(this.race===3&&this.level>=2&&sim.winner===null)this.usePassage();
      if(this.level>=2&&sim.tactics.length&&sim.winner===null)this.fieldMovement();
      if(this.level>=2&&sim.feasts.length&&sim.winner===null)this.feastMovement();
      if(this.level>=2&&this.race===0&&sim.winner===null)this.revisitMedic();
      if(this.level>=2&&sim.moons[1-team]&&sim.winner===null)this.dodgeMoon(sim.moons[1-team]);
      if(this.level>=2&&sim.winner===null)for(const f of sim.bolts)if(f.team!==team)this.dodgeBolt(f);
      if(this.level>=2&&sim.winner===null)for(const f of sim.thunders)if(f.team!==team)this.dodgeThunder(f);
      if(this.level>=2&&sim.winner===null){
        if(this.race===3)for(const u of this.army)if(u.watch)this.returnLamp(u);
        if(this.race===0)this.withdrawCarrier();
        for(const f of sim.rivets)if(!f.done){
          if(f.team===team)this.guardRivet(f);
          else for(const shot of f.shots)this.dodgeBolt(shot,true);
        }
        if(this.race===1)this.saveMiners();
        if(sim.players[1-team].race===1)this.dodgeScale();
        for(const f of sim.floods)if(f.team!==team&&!f.done)this.dodgeFlood(f);
        for(const f of sim.zeniths)if(f.team!==team&&!f.done)this.guardStar(f);
        for(const f of sim.wingcuts)if(!f.done){
          if(f.team===team)this.turnFromWing(f);
          else this.splitWing(f);
        }
      }
      if(this.level>=2&&sim.winner===null)for(const h of this.enemies)if(h.ram)this.dodgeRam(h);
      if(this.level>=2&&sim.winner===null)for(const f of sim.lavaCuts)if(f.team!==team)this.dodgeLava(f);
      if(this.level>=2&&sim.winner===null)for(const f of sim.edicts)if(f.team!==team)this.evadeEdict(f);
      if(this.level>=2&&sim.winner===null)for(const f of sim.blades)if(f.team!==team)this.guardBlades(f);
      if(this.level>=2&&sim.winner===null)for(const f of sim.finales)this.finaleMovement(f);
      if (sim.winner===null && sim.tick >= this.nextPlan) {
        this.nextPlan = sim.tick + this.style.think*this.style.plan;
        this.economy();
      }
    }

    // Concede only after losing the means to rebuild. An in-flight delivery
    // or queued unit always postpones the decision, even on a depleted map.
    // Reissuing an unreachable march used to restart the existing surrender
    // timer forever. Track displacement only after all means of rebuilding
    // are lost. Any combat, new unit, delivery or path out resets the check.
    stalledColumn(){
      const a=this.army,t=this.sim.time;
      if(this.conquest||this.tutorial||t<900||this.workers.length||a.length<2||
        this.player.res[0]>=this.defs.worker.cost[0]||this.buildings.some(b=>b.queue.length)||
        !a.every(u=>this.raiders.has(u.id)&&!u.focus&&['idle','attackMove'].includes(u.order.type)&&
          t-Math.max(u.lastStrike,u.lastHurt)>6)){
        this.columnWatch=null;
        return false;
      }
      const old=this.columnWatch;
      if(!old||old.origins.size!==a.length||a.some(u=>!old.origins.has(u.id)||dist2(old.origins.get(u.id),u)>2.25)){
        this.columnWatch={since:t,origins:new Map(a.map(u=>[u.id,{x:u.x,y:u.y}]))};
        return false;
      }
      return t-old.since>=24;
    }

    exhausted() {
      // A mine remembered in fog can have been emptied by the enemy.
      // Use our own deliveries to identify a prolonged economic deadlock.
      const gold=this.player.gathered[0];
      if(this.goldDelivered!==gold){
        this.goldDelivered=gold;
        this.lastGoldAt=this.sim.time;
      }
      if(this.conquest && (this.sim.war.count(this.team)>=2 ||
          this.sim.war.sites.some(p=>p.kind==='altar' && p.owner===this.team)))return false;
      // A narrow lane may get sealed off by completed buildings. If every
      // soldier in our assault stays idle without the means to recruit or
      // rebuild, apply the same 24-second grace period as the last survivor.
      const stranded = this.stalledColumn() || this.raiders.size && this.army.every(u=>this.raiders.has(u.id) &&
        u.order.type==='idle' && !u.focus && !u.moving && this.sim.time-u.lastHurt>6);
      if ((this.army.length >= 2 && !stranded) || this.player.res[0] >= this.defs.worker.cost[0] ||
          this.buildings.some(b => b.queue.length)) return false;
      return !this.workers.length || (!this.workers.some(w => w.kind === 0 && w.carry > 0) &&
        (!this.deposits.some(e=>e.kind===0 && e.amount>0) ||
        this.sim.time-this.lastGoldAt>180 && !this.army.length));
    }

    // A long mining trip would close the gate. Only stop when another
    // courier can pay. Never override a replacement order to resume mining.
    keepPaperGate(){
      const w=this.workers.find(u=>u.hero&&u.hp>0);
      if(!w){this.paperTrip=null;return;}
      if(this.paperTrip){
        if(w.order.type!=='hold')this.paperTrip=null;
        else if(!w.paperGate){
          const target=this.paperTrip.target;
          this.paperTrip=null;
          if(!this.deposits.some(n=>n.id===target&&n.amount>0)||!this.issue('gather',[w],{target}))
            this.issue('stop',[w]);
        }
      }
      if(!w.paperGate||w.carry||w.order.type!=='gather')return;
      const b=this.sim.get(w.paperGate.fort),node=this.deposits.find(n=>n.id===w.order.target);
      if(b&&node&&dist2(node,b)>(this.defs.worker.advanced.radius+1)**2&&
         this.sim.paperIncoming(b,w)&&this.issue('hold',[w]))this.paperTrip={target:node.id};
    }

    // Use the same H, E and move commands as a player. Never force a held
    // escort to leave its post. A free miner resumes their actual deposit.
    guideLamp(w,s,enemies){
      const plan=this.sim.lampPlan(w,s,enemies);
      if(!plan)return;
      const a=plan.target;
      if(!a||a.order.type==='hold'||a.id===this.scoutId){
        if(!a||w.order.type!=='hold')this.issue('advanced',[w]);
        return;
      }
      const previous=w.order.type,ore=previous==='gather'?w.order.target:null;
      if(!this.issue('hold',[w]))return;
      if(!this.issue('advanced',[w])||!w.guiding){
        if(previous!=='hold')this.issue('stop',[w]);
        return;
      }
      if(previous!=='hold')this.lampTrip={worker:w.id,ore};
      if(this.issue('move',[a],{x:w.x,y:w.y})){
        this.lampRunner=a.id;
        this.conquest?.orders.delete(a.id);
      }
    }

    resumeLamp(){
      if(this.lampRunner&&!this.sim.guides.some(f=>!f.done&&f.primary===this.lampRunner))this.lampRunner=null;
      const trip=this.lampTrip;
      if(!trip)return;
      const w=this.sim.get(trip.worker);
      if(w?.guiding)return;
      this.lampTrip=null;
      if(!w||w.hp<=0||w.order.type!=='hold')return;
      if(!trip.ore||!this.issue('gather',[w],{target:trip.ore}))this.issue('stop',[w]);
    }

    issue(type, units, details) {
      if(this.lampRunner&&['attack','attackMove','move','hold','stop','fallback'].includes(type))
        units=units.filter(u=>u.id!==this.lampRunner);
      if(units.some(u=>u.ram))units=units.filter(u=>!u.ram);
      if (!units.length || this.sim.winner!==null) return false;
      return !this.sim.command(this.team, {type, ids:units.map(o => o.id), ...details});
    }
    affordable(type) {
      return this.defs[type].cost.every((n, i) => this.player.res[i] >= n);
    }

    surveyDeposits() {
      const {sim,team}=this;
      const known=new Map();
      for(const n of sim.entities)if(n.type==='node'&&sim.visible(team,n.x,n.y))
        known.set(n.y*sim.map.w+n.x,n);
      for(const n of this.deposits){
        if(!n.amount||!sim.visible(team,n.x,n.y))continue;
        const ore=known.get(n.y*sim.map.w+n.x);
        n.amount=ore?.amount||0;
        if(ore){n.id=ore.id;n.guarded=sim.guarded(ore)}
      }
      for(const [id,n] of this.miningTrips){
        const worker=sim.get(id);
        if(worker && sim.visible(team,n.x,n.y)&&n.amount && ['idle','move'].includes(worker.order.type))
          this.issue('gather',[worker],{target:n.id});
        else if(worker?.order.type==='move'&&n.amount)continue;
        this.miningTrips.delete(id);
      }
    }

    harvest(w,site) {
      if(this.sim.visible(this.team,site.x,site.y))
        return this.issue('gather',[w],{target:site.id});
      if(!this.issue('move',[w],point(site)))return false;
      this.miningTrips.set(w.id,site);
      return true;
    }

    // Assign workers by the resources still needed. Keep a worker's route
    // stable while carrying a load and send at most one reassignment per plan.
    gather() {
      const sim = this.sim;
      const nodes = [[],[],[]];
      for (const o of this.deposits) {
        if (o.amount > 0) nodes[o.kind].push(o);
      }
      // Natural deposits and the enemy spawn are part of the public map.
      const sites = nodes.map(group => nearest(this.home, group));
      const [gold, wood, special] = this.player.res;
      const targets = [
        gold > wood * 4 && wood < 120 ? 4 : wood>260&&gold<420 ? 9 : 6,
        wood > 300 ? .7 : wood < 100 ? 3.6 : 2.5,
        special > 160 ? 0 : (this.race === 3 || this.race === 1) && special < 80 ? 2.8 :
          this.race === 2 || special < 60 ? 1.9 : 1
      ];
      if(this.level>=2){
        if(special<75&&this.player.tier>=2)targets[2]=gold>300?4.2:2.65;
        if(wood>235&&gold<200)targets[1]=1.3;
        if(this.level===3 && gold<240){
          if(wood>130)targets[1]=wood>260?.7:1.85;
          if(special>65)targets[2]=.7;
          targets[0]=10;
        }
      }
      const groups = [[], [], []], idle = [];
      for (const w of this.workers) {
        const n = w.order?.type === 'gather' && this.deposits.find(o=>o.id===w.order.target);
        if (n?.type === 'node' && n.amount) groups[n.kind].push(w);
        else if (!w.order || w.order.type === 'idle' || (w.order.type === 'gather' && !n)) idle.push(w);
      }
      const need = () => {
        // When replenishment is impossible, recover the first worker's
        // worth of gold before resuming wood and essence harvesting.
        if(sites[0] && gold<this.defs.worker.cost[0] && !groups[0].length) return 0;
        let k = -1, score = 0;
        for (let i=0; i<3; i++) {
          const priority = targets[i] / (groups[i].length + 0.6);
          if (sites[i] && priority > score) {k = i; score = priority;}
        }
        return k;
      };
      const assign = w => {
        let k = need();
        if(k<0 && w.carry) k=sites.findIndex(Boolean);
        if (k >= 0 && this.harvest(w,sites[k])) groups[k].push(w);
      };
      for (const w of idle) assign(w);
      if (!idle.length) {
        const k = need();
        if (k < 0) return;
        for (let i=0; i<3; i++) {
          const g = groups[i];
          if (i === k || !g.length) continue;
          if (targets[k] / (groups[k].length + 1) <= 1.3 * targets[i] / g.length) continue;
          const w = g.find(w => !w.carry);
          if (w) {assign(w); break;}
        }
      }
    }

    // Prefer two arcs around the starting hall. Towers cover the approach and
    // production buildings stay clear of roads and harvesting lanes.
    build(type, outer=false) {
      const {home, goal, sim, team} = this;
      const workers = this.workers.filter(w => w.id!==this.frontier?.project?.builder && (!w.order || ['idle','gather'].includes(w.order.type)));
      if (!workers.length || !this.affordable(type)) return false;
      const d = Math.sqrt(dist2(home, goal)) || 1;
      const dx = (goal.x - home.x) / d, dy = (goal.y - home.y) / d;
      const isTower = type === 'tower';
      // Attack-speed and healing auras cover defending troops and the
      // frontline tower. Protect the other two global production bonuses.
      const aura = type === 'relic' && (this.race === 1 || this.race === 2);
      const sites = [], radius=outer?13:7;
      for (let j=-radius; j<=radius; j++) for (let i=-radius; i<=radius; i++) {
        const r2 = i*i + j*j;
        if (outer ? r2<=55 || r2>radius*radius : r2<10 || r2>55) continue;
        const x = home.x+i, y = home.y+j;
        if (x < 0 || y < 0 || x >= sim.map.w || y >= sim.map.h) continue;
        const road = sim.map.tiles[y*sim.map.w+x] === 5;
        const front = dx*i + dy*j;
        let rank = Math.abs(r2-(isTower ? 30 : 20)) / 4 + (road ? 5 : 0)
          + (isTower ? -3*front : Math.abs(front - (aura ? 3.6 : type === 'relic' ? -3.6 : -0.7)));
        if (!sim.canBuild(team, type, x, y)) continue;
        const spot = {x, y};
        if (sim.map.nodes.some(n => dist2(n,spot) < 6)) rank += 12;
        if (this.buildings.some(b => dist2(b,spot) < 8)) rank += 9;
        sites.push({spot,rank});
      }
      sites.sort((a,b) => a.rank - b.rank);
      if (!sites.length) return false;
      const reachable = this.supplyLines();
      for (const {spot} of sites) {
        if (this.supplyLines({...spot,type}) < reachable) continue;
        if (this.issue('build', workers, {what:type, ...spot})) return true;
      }
      return false;
    }

    // A 3×3 site can fit inside a narrow pass and still cut off every miner.
    // Count accessible deposits and workers before committing to construction.
    // Use public map data and friendly structures, never hidden enemy buildings.
    supplyLines(site) {
      const {sim, base} = this;
      const {w,h,tiles} = sim.map;
      const cells = Uint8Array.from(tiles, t => t === 0 || t === 4 || t === 5 ? 0 : 1);
      const nodes = this.deposits.filter(n=>n.amount>0);
      const structures = this.buildings.concat(nodes);
      if (site) structures.push(site);
      for (const o of structures) {
        const r = Sim.footprintRadius(o.type);
        for (let y=o.y-r; y<=o.y+r; y++)
          for (let x=o.x-r; x<=o.x+r; x++) cells[y*w+x] = 1;
      }
      const open = [];
      const visit = i => {if (cells[i] === 0) {cells[i] = 2; open.push(i);}};
      for (let y=-2; y<=2; y++) for (let x=-2; x<=2; x++) {
        if (x*x + y*y > 5 || base.x+x < 0 || base.x+x >= w) continue;
        visit((base.y+y)*w + base.x+x);
      }
      for (let i=0; i<open.length; i++) {
        const k = open[i];
        if (k%w) visit(k-1);
        if (k%w < w-1) visit(k+1);
        visit(k-w);
        visit(k+w);
      }
      const served = nodes.filter(n => {
        const k = n.y*w + n.x;
        return cells[k-w] === 2 || cells[k+w] === 2 ||
          (n.x>0 && cells[k-1] === 2) || (n.x<w-1 && cells[k+1] === 2);
      });
      if(site){
        const r=(site.type==='house' || site.type==='tower')?1:2;
        let access=false;
        for(let i=-r;i<=r && !access;i++) for(let j=-r;j<=r;j++){
          if(i*i+j*j>(r+.47)**2 || site.x+i<0 || site.x+i>=w) continue;
          if(cells[(site.y+j)*w+site.x+i]===2) access=true;
        }
        if(!access) return -1;
      }
      // A workshop can close the only exit behind a newly trained column.
      // Count friendly ground troops on the same public terrain as workers.
      const connected=o=>cells[Math.round(o.y)*w+Math.round(o.x)]===2;
      return served.length + this.workers.filter(connected).length +
        this.army.filter(u=>!u.air&&connected(u)).length;
    }

    // Plan around friendly columns and public camp terrain. An engineer must
    // have vision from our side, a legal route and the same resources as a player.
    deployStation(reserve) {
      const {sim,team,home,goal,army,player,buildings,workers,race}=this;
      const posts=sim.stations[team],d=this.defs.station;
      if(this.level<2||this.tutorial||this.lesson||player.tier<2||sim.time<115||
         sim.time<this.nextStation||posts.length>=d.limit||posts.some(b=>b.progress<1)||
         workers.length<9||army.length<6||!this.affordable('station')||
         d.cost.some((n,i)=>player.res[i]<n+(reserve?.[i]||0)))return;
      this.nextStation=sim.time+5;
      const builders=workers.filter(u=>!u.hero&&!u.carry&&u.id!==this.frontier?.project?.builder&&
        hp(u)>.7&&['idle','gather'].includes(u.order.type));
      if(!builders.length)return;
      const anchors=(sim.map.zones||[]).filter(z=>z.kind===3&&sim.visible(team,z.x,z.y));
      const objectives=sim.war?.sites||[];
      const mid={x:(home.x+goal.x)/2,y:(home.y+goal.y)/2};
      for(const u of army){
        if(u.air||dist2(u,home)<64||dist2(u,goal)<121)continue;
        // Put the flag behind the engagement so it can cover a second
        // volley and a retreat, instead of leading the charge with a worker.
        const lead=race===1?5:race===2?2:race===0?3:0;
        const k=lead/Math.sqrt(dist2(u,home));
        const p={x:Math.round(u.x+k*(home.x-u.x)),y:Math.round(u.y+k*(home.y-u.y))};
        if(!anchors.some(q=>dist2(q,p)<25))anchors.push(p);
      }
      const sites=[];
      for(const a of anchors){
        const near=army.filter(u=>dist2(u,a)<81);
        if(near.length<2||posts.some(p=>dist2(p,a)<225))continue;
        const front=near.some(u=>!u.air&&this.defs[u.type].range<=2);
        if(race===0&&(!near.some(u=>!u.air&&this.defs[u.type].range>2)||
             near.filter(u=>!u.air).length<2))continue;
        if(race===1&&!front||race===2&&!near.some(u=>!u.hero&&u.type!==near[0].type)||
            race===3&&!near.some(u=>!u.hero))continue;
        const w=nearest(a,builders);
        if(dist2(w,a)>36**2||this.enemies.some(o=>o.damage&&dist2(o,a)<81))continue;
        const conflict=this.enemies.some(o=>o.damage&&dist2(o,a)<324);
        const key=objectives.some(o=>dist2(o,a)<100)||dist2(a,mid)<13**2;
        if(race===0&&!key&&!conflict&&a.kind!==3)continue;
        // A flag or lamp should still matter once the column has marched on.
        if((race===0||race===3)&&!key&&!conflict&&!sim.onCamp({...a,type:'station'})&&
           !buildings.some(b=>b.type==='depot'&&dist2(b,a)<100))continue;
        if(posts.length&&race!==2&&!key&&!conflict&&a.kind!==3)continue;
        const score=(key?12:0)+(conflict?8:0)+Math.min(near.length,6)*2-
          Math.sqrt(dist2(a,mid))*.45-Math.sqrt(dist2(w,a))*.2;
        for(let y=a.y-2;y<=a.y+2;y++)for(let x=a.x-2;x<=a.x+2;x++){
          const p={x,y,type:'station'};
          if(!sim.canBuild(team,p.type,x,y)||this.deposits.some(n=>dist2(n,p)<8)||
             buildings.some(b=>dist2(b,p)<9)||posts.some(b=>dist2(b,p)<196))continue;
          sites.push({p,w,rank:score+(sim.onCamp(p)?12:0)-dist2(a,p)});
        }
      }
      if(!sites.length)return;
      const served=this.supplyLines();
      sites.sort((a,b)=>b.rank-a.rank);
      for(const {p,w} of sites.slice(0,8)){
        if(this.supplyLines(p)<served)continue;
        if(this.issue('build',[w],{what:'station',x:p.x,y:p.y})){
          this.nextStation=sim.time+(race===2?35:70);
          return;
        }
      }
    }

    economy() {
      const {sim, player, style, base, buildings, workers, defs} = this;
      this.surveyDeposits();
      if(!this.frontier && this.level>=2 && defs.depot && sim.time>=(this.level===3?79:115) &&
         this.deposits.filter(n=>n.kind===0 && dist2(n,this.home)<100)
           .reduce((total,n)=>total+n.amount,0)<(this.level===3?2950:2100))this.frontier=new Frontier(this,true);
      if(this.frontier)this.frontier.work();
      else this.gather();
      const count = {};
      const add = o => count[o.type] = (count[o.type] || 0) + 1;
      for (const o of this.allies) add(o);
      for (const b of buildings) for (const q of b.queue || []) add(q);
      const ready = type => buildings.some(b => b.type === type && b.progress >= 1);
      const train = (b, what) => this.affordable(what) && this.issue('train', [b], {what});
      // In a depleted classic match workers can consume every small gold
      // delivery before the barracks can replace the last soldier.
      // Rebuild a whole column before repeatedly replacing workers on a long,
      // exposed haul. Keep three gatherers and never reserve unusable supply.
      const saveEscort=this.level>=2&&!this.conquest&&!this.tutorial&&sim.time>=900&&workers.length>=3&&
        this.army.length<7&&ready('barracks')&&player.pop+defs.melee.pop<=Math.min(player.cap,style.pop)&&
        player.res[0]<defs.worker.cost[0]+defs.melee.cost[0]&&
        defs.melee.cost.every((price,i)=>!i||player.res[i]>=price);
      if (!saveEscort && workers.length < style.workers && !base.queue?.length &&
          (!this.alarm || workers.length < 4) && player.pop < player.cap) train(base, 'worker');

      // If a builder died, another can resume the project. Repair a damaged
      // hall when threatened, but never pull the entire economy off the mines.
      const busy = new Set(workers.filter(w => ['build','repair'].includes(w.order?.type))
        .map(w => w.order.target));
      const orphan = buildings.find(b => b.progress < 1 && !busy.has(b.id));
      const repair = orphan || (this.level && base.hp < base.maxHp * 0.82 && !busy.has(base.id) && base);
      if (repair) {
        const w = nearest(repair, workers.filter(w => w.id!==this.frontier?.project?.builder && ['gather','idle'].includes(w.order?.type)));
        if (w) this.issue('gather', [w], {target:repair.id});
      }

      const pending=this.nextBuilding(count,ready);
      // Choose at most one strategic investment at a time. A depleted deposit
      // cannot block recruitment forever on maps with scarce resources.
      const canSave = cost => cost.every((n,i)=>n<=player.res[i] || workers.length &&
        this.deposits.some(o=>o.kind===i && o.amount>0));
      const pioneer=this.frontier?.project && !this.alarm && pending!=='house';
      const buildNow=pending && !pioneer && this.affordable(pending);
      // A full garrison can occupy every 3×3 site near the hall. Give
      // passing troops time to clear, then look just beyond the inner ring
      // for a missing production chain. Keep the same visibility/path tests.
      // A slower delivery must not reset the search for a missing school.
      if(!pending || (buildNow && this.build(pending))) this.blockedSite=null;
      else if(this.level>=2 && !this.tutorial && !count[pending] && defs[pending].trains.length){
        if(this.blockedSite?.type!==pending)this.blockedSite={type:pending,since:sim.time};
        else if(buildNow && sim.time-this.blockedSite.since>=8 && this.build(pending,true))this.blockedSite=null;
      }else this.blockedSite=null;
      const research=this.nextResearch(ready);
      let reserve;
      const emergency=this.alarm && this.defense>power(this.army)*.55;
      if(!buildNow && pending && canSave(defs[pending].cost)) reserve=defs[pending].cost;
      if(research && !pioneer && !emergency && (!reserve || pending!=='house')){
        if(research.cost.every((n,i)=>n<=player.res[i])) this.issue('research',[research.site]);
        else if(canSave(research.cost)) reserve=research.cost;
      }
      if(pioneer && canSave(defs.depot.cost))reserve=defs.depot.cost;
      const project=DATA.upgrades[player.tier-1];
      const timing=player.tier===1?style.path-25:this.tutorial?275:[246,200,134,117][this.level];
      const staffed=this.level<2 || player.tier>1 || this.personality==='tech' ||
        workers.length>=Math.min(style.workers,this.level===3?11:13) || sim.time>=90;
      if(project && staffed && sim.time>=timing+this.bias.tech && !pioneer && !emergency &&
         pending!=='house' && (player.tier===1 || player.tech.forge || player.tech.shrine) &&
         !base.queue.some(q=>q.type==='upgrade') && canSave(project.cost)){
        if(!sim.upgradeError(base))this.issue('upgrade',[base]);
        else reserve=project.cost;
      }
      if(!emergency&&!pioneer&&!buildNow&&pending!=='house')this.deployStation(reserve);
      if(player.pop>=Math.min(style.pop,player.cap)) return;
      // If the main roster has gaps, leave room for the first specialists.
      // Under attack every available place can go to immediate defence.
      const planned=[...defs[this.doctrine].trains,'sage','mage','heavy','vanguard','flyer'];
      const room=!this.alarm && player.cap>=44 && sim.time<430 && player.tier>=2
        ? planned.filter(t=>!this.recruited.has(t)).reduce((n,t)=>n+defs[t].pop,0):0;
      if(this.level>=2)this.formation(count);
      const choices=[];
      for(const b of buildings){
        if(b.progress<1 || b.queue.length || b===base) continue;
        for(const type of defs[b.type].trains){
          const d=defs[type];
          if(room && (this.recruited.has(type)||!planned.includes(type)) &&
             player.pop+d.pop+room>style.pop)continue;
          if(d.tier>player.tier || !d.requires.every(ready) || d.pop+player.pop>player.cap) continue;
          if(d.tech && player.tech[d.tech[0]]<d.tech[1]) continue;
          if(reserve && !emergency && d.cost.some((n,i)=>n && reserve[i] && n+reserve[i]>player.res[i])) continue;
          const score=this.weight(type,d,count,emergency)/(1+(count[type]||0)) *
            (room && planned.includes(type) && !this.recruited.has(type)?3:1);
          choices.push({b,type,score});
        }
      }
      // Slower mines can feed a cheap queue every delivery without ever
      // funding a first elite. Bank one available specialist at a time,
      // only with a standing army, and release the budget on alarm or drought.
      if(room && !reserve && player.tier===3 && this.level>=2 && this.army.length>=12){
        const pick=choices.find(c=>planned.includes(c.type)&&!this.recruited.has(c.type)&&
          defs[c.type].pop+player.pop<=style.pop&&canSave(defs[c.type].cost));
        if(pick){
          if(this.savingUnit?.type!==pick.type)this.savingUnit={type:pick.type,since:sim.time};
          if(sim.time-this.savingUnit.since<32){
            if(!this.affordable(pick.type))return;
            pick.score=Infinity;
          }
        }
      }
      choices.sort((a,b)=>b.score-a.score);
      for(const c of choices){
        if(c.b.queue.length || player.pop+defs[c.type].pop>Math.min(style.pop,player.cap))continue;
        if(reserve && !emergency && defs[c.type].cost.some((n,i)=>n && reserve[i] && n+reserve[i]>player.res[i]))continue;
        // With only a trickle of gold, the cheapest frontliner otherwise
        // consumes every delivery. Save for one affordable ranged escort.
        if(saveEscort&&!emergency&&this.line.front>=2&&this.line.front===this.line.total&&
           sim.time-this.lastGoldAt<90&&this.deposits.some(o=>o.kind===0&&o.amount>0)&&
           !defs[c.type].air&&defs[c.type].range<=2&&defs.ranged.requires.every(ready)&&
           defs.ranged.pop+player.pop<=Math.min(style.pop,player.cap)&&
           defs.ranged.cost.every((n,k)=>!k||player.res[k]>=n)&&player.res[0]<defs.ranged.cost[0])continue;
        if(train(c.b,c.type)){
          this.recruited.add(c.type);
          if(this.level<2 || !emergency && player.res[0]<140)break;
          continue;
        }
        if(this.level<2 && !this.alarm && canSave(defs[c.type].cost) && sim.time<360) break;
      }
    }

    weight(type,d,count,emergency) {
      const {race,personality:p,level,threat,sim}=this;
      const branch=this.paths?.[d.from];
      const preferred=d.from===this.doctrine;
      let weight=this.plan.mix[type] || (d.tech?13:15);
      if(branch) weight*=preferred?1.55:1.05;
      // Before the army fills up, leave room for the first elite of a
      // mastered path. Keep reacting to raids and observed threats.
      if(preferred && d.tech && this.player.tech[d.from]===2 && !this.recruited.has(type) &&
         !this.alarm && !threat.army && this.player.pop+d.pop>=Math.min(this.style.pop,this.player.cap))
        weight*=1.3;
      if(!this.recruited.has(type)) weight*=branch?2.3:1.6;
      if(this.airThreat && d.antiAir) weight*=this.alarm?.air?4:1.8;
      // Use only previously sighted troop types; don't query hidden positions.
      if (level>=1) {
        let advantage=0, total=0;
        const foes=DATA.races[sim.players[1-this.team].race].defs;
        for (const m of this.intel.values()) {
          if (!m.fighter || (m.air && !d.antiAir)) continue;
          const foe=foes[m.type], w=m.power*(1-(sim.time-m.time)/70);
          advantage+=w*(Affinity.primary(d,foe)-.5*Affinity.primary(foe,d));
          total+=w;
        }
        if (total) weight*=1+Math.max(-.25,Math.min(.35,advantage/total/100));
        if (d.basic.mental && (threat.towers || this.army.filter(u=>this.defs[u.type].basic.mental).length*4>=this.army.length)) weight*=.65;
      }
      if(race===0 && type==='melee' && count.melee%2===1) weight*=1.6;
      if(p==='rush' && sim.time<95 && d.pop===1) weight*=1.8;
      if(p==='hero' && (d.skill.kind==='heal' || d.skill.kind==='aegis' || d.tech)) weight*=1.65;
      if(p==='tech' && branch) weight*=1.45;
      if(p==='raid' && (d.air || d.speed>=2.6)) weight*=1.6;
      // Keep a ranged back line behind the fast, short-ranged beast pack.
      if(level<2 && race===1 && d.range>=4) weight*=1.8;
      // On long marches a pair of shields is most useful with crossbows
      // and a doctor. Avoid filling the remaining slots with cavalry.
      if(this.frontier && level===1 && race===0){
        if(type==='ranged') weight*=2.1;
        if(type==='mage' && !count.mage && count.melee>=2) weight*=1.7;
        if(type==='vanguard' && count.vanguard) weight*=.65;
      }
      if(level>=2){
        if(threat.towers && ['shatter','blast'].includes(d.skill.kind)) weight*=1.7;
        if(threat.melee>4 && (d.air || ['storm','snare','blast','chain'].includes(d.skill.kind))) weight*=1.5;
        if(threat.ranged>4 && (d.speed>=2.6 || d.skill.kind==='guard')) weight*=1.55;
        if(threat.air>=3 && !d.antiAir) weight*=.57;
        // Sustain and cheap frontline numbers keep the first column intact.
        if(d.skill.kind==='heal') weight*=1.7;
        if(d.pop===1) weight*=level===3?(sim.time<145?1.45:1):(sim.time<160?2.8:1.8);
        if(d.range>3) weight*=level===3?1.8:1.45;
        if(level===3 && d.pop===1 && sim.time<125) weight*=1.6;
      }
      if(level>=2 && this.line)weight*=this.formationWeight(type,d,count);
      if(this.frontier && sim.time>175){
        if(d.air || d.speed>=2.6)weight*=1.32;
        if(d.skill.kind==='shatter' || d.tech)weight*=1.44;
      }
      if(this.conquest && d.air && this.army.filter(u=>!u.air).length*2<=this.army.length)
        weight*=.26;
      if(emergency) weight*=15/d.time;
      return weight;
    }

    nextResearch(ready) {
      const {player,sim,paths,doctrine,level}=this;
      if(!paths) return null;
      for(const key of [doctrine,other(doctrine)]){
        const rank=player.tech[key];
        if(rank>=2 || rank>=player.tier-1 || this.buildings.some(b=>b.type===key && b.queue.some(q=>q.type==='research'))) continue;
        if(rank===1 && (key!==doctrine || !ready('relic') || player.tech[other(key)]===2)) continue;
        const site=this.buildings.find(b=>b.type===key && b.progress===1 && !b.queue.length);
        if(!site) continue;
        if(rank===1 && sim.time<[215,163,144,126][level]+this.bias.tech) continue;
        return {site,cost:paths[key].levels[rank].cost};
      }
    }

    nextBuilding(count,ready) {
      const {sim,player,style,plan,defs,level,personality,doctrine}=this;
      const time=sim.time;
      const priority=key=>!count[key] && !(defs[key].tier>player.tier) && defs[key].requires.every(ready);
      if(player.cap-player.pop<=(level>=2?6:4) && player.cap<style.pop &&
        !this.buildings.some(b=>b.type==='house' && b.progress<1)) return 'house';
      if(!count.barracks) return 'barracks';
      if(!ready('barracks')) return null;
      const fort=personality==='fort';
      // On contested maps, let the hard spirit garrison field its first
      // column before routine defence. An observed attack still takes priority.
      const fortTower=this.race===2&&this.conquest&&level===2?42:20;
      if(this.frontier)count.tower=this.buildings.filter(o=>o.type==='tower' && dist2(o,this.home)<64).length;
      if(!this.tutorial && !count.tower && (this.alarm || this.airThreat ||
        time>=(fort?fortTower:[111,76,62,54][level]))) return 'tower';
      const gate=style.path+this.bias.tech;
      if(this.paths && time>=gate && priority(doctrine)) return doctrine;
      if(level>=2 && count.barracks===1 && time>=(level===3 && personality!=='rush'?46:18) && time<125) return 'barracks';
      if(level>=2 && (level===2 || player.tier===3) && time>70 && count.barracks<3 && player.res[0]>230 && player.res[1]>105 && player.cap-player.pop>7)return 'barracks';
      for(let i=0;i<plan.tech.length;i++){
        const type=plan.tech[i];
        // Ghost infantry need their wardens and well before committing
        // to a flying contingent. A scouted air raid overrides the delay.
        if(level>=2 && this.race===3 && doctrine==='forge' && type==='roost' &&
           !count.relic && !this.airThreat && time<160)continue;
        if(level===3 && type==='roost' && time<140 && (this.conquest || !defs[doctrine].requires.includes(type)) && !this.airThreat && personality==='adapt')continue;
        if(time>=style.tech[i]+this.bias.tech && priority(type)) return type;
      }
      if(!this.tutorial && (count.tower||0)<style.towers+Number(fort) && time>(fort?70:142)) return 'tower';
      const spare=level<2 || player.tech[doctrine]>=2 || time>gate+155 ||
        (player.res[0]>=250 && player.res[1]>=135 && !this.alarm);
      if(this.paths && spare && time>=gate+92 && priority(other(doctrine)))return other(doctrine);
      if(level && count[plan.extra]===1 && time>155 && player.res[0]>300 &&
        defs[plan.extra].requires.every(ready)) return plan.extra;
      return null;
    }

    // Use abilities for a tactical purpose. Avoid refreshing healthy barriers,
    // wasting executions at full health or using siege magic on distant scouts.
    useful(u, spell, enemies=this.enemies) {
      const {radius:r, kind, power} = spell;
      const {army, buildings, alarm} = this;
      const near = v => v.hp > 0 && dist2(u,v) <= (r+(spell.cinders||spell.firewing||spell.shell||spell.gong||spell.starfall||spell.devour||spell.blade||spell.swordRain?1e-9:0))**2;
      const threat = () => enemies.some(v => v.hp > 0 && dist2(u,v) <= 36);
      if(spell.dew)return this.sim.dewReady(u,spell);
      if(spell.lamp)return this.sim.lampReady(u,spell,enemies);
      if(spell.rivet)return this.sim.rivetReady(u,spell,enemies,false,buildings);
      if(spell.craft)return buildings.some(t=>t.progress===1&&dist2(u,t)<=(r+1e-9)**2&&
        (t.maxHp-t.hp>=spell.craft.patch||hp(t)<.5));
      if(spell.recoil)return this.sim.scaleReady(u,enemies);
      if(spell.school)return !u.guardTime&&enemies.some(v=>v.hp>0&&v.damage&&v.progress===1&&
        this.sim.visible(u.team,v.x,v.y)&&dist2(u,v)<=(this.sim.attackRange(v)+.6)**2&&this.sim._canHit(v,u));
      if(spell.patch)return !u.guardTime&&(this.sim.paperPatchReady(u)||
        enemies.some(v=>v.hp>0&&v.damage&&v.progress===1&&this.sim.visible(u.team,v.x,v.y)&&
          dist2(u,v)<=(this.sim.attackRange(v)+.7)**2&&this.sim._canHit(v,u)));
      if(spell.draft&&this.sim.wingcuts.some(f=>!f.done&&f.source===u.id))return false;
      if(spell.watchfire)return !!this.watchPlan(u,spell,enemies);
      if(spell.reap){
        if(this.sim.holdLamp(u)||u.order.type==='move')return false;
        const t=this.sim.reapTarget(u,spell);
        return !!t&&enemies.includes(t)&&(hp(t)<.4||t.hp<=Affinity.amount(spell.parts,Affinity.unit(t),t));
      }
      if(spell.flood)return !!this.floodPlan(u,spell,enemies);
      if(spell.zenith)return !!this.starPlan(u,spell,enemies);
      if(spell.cinders&&this.sim.holdStarfire(u))return false;
      if(spell.wingcut)return !!this.wingPlan(u,spell,enemies);
      if(spell.paper)return this.sim.paperReady(u,spell,enemies);
      if(spell.lotus)return this.sim.lotusReady(u,spell,enemies);
      if(spell.eclipse)return this.sim.eclipseReady(u,spell,enemies);
      if(spell.devour)return u.order.type!=='move'&&this.sim.devourReady(u,spell,enemies.filter(t=>!t.building&&near(t)&&
        this.sim.visible(u.team,t.x,t.y)&&!Affinity.immune(spell.parts,Affinity.unit(t))));
      if(spell.sidereal)return this.sim.siderealReady(u,spell,enemies);
      if(spell.starfall||spell.swordRain)return enemies.some(v=>near(v)&&this.sim.visible(u.team,v.x,v.y)&&!Affinity.immune(spell.parts,Affinity.unit(v)));
      if(spell.finale){
        const best=this.sim.finaleTarget(u,spell,true,enemies);
        return !!best&&(this.canAimSky(u)&&this.sim._canHit(u,best)||best===this.sim.finaleTarget(u,spell));
      }
      if(spell.bulwark)return this.sim.bulwarkReady(u,spell,enemies);
      if(spell.swoop){
        const aim=this.canAimSky(u)&&!(u.smokeUntil>this.sim.time);
        if(aim&&this.sim.swoopTarget(u,spell,true,enemies,true))return true;
        const t=this.sim.swoopTarget(u,spell);
        return !!t&&enemies.includes(t)&&t===this.sim.swoopTarget(u,spell,true,enemies);
      }
      if(spell.breach){
        const aim=this.canAimSky(u);
        if(aim&&this.sim.breachTarget(u,spell,true,enemies,true))return true;
        const t=this.sim.breachTarget(u,spell);
        return !!t&&enemies.includes(t)&&t===this.sim.breachTarget(u,spell,true,enemies);
      }
      if(spell.batter)return enemies.some(t=>t.hp>0&&dist2(u,t)<=(r+1e-9)**2&&this.sim.visible(this.team,t.x,t.y)&&
        (t.building||alarm||t.hp<=Affinity.amount(spell.parts,Affinity.unit(t),t)*.5));
      if(spell.eye){
        const foes=enemies.filter(t=>t.hp>0&&!t.building&&dist2(t,u)<=(r+1e-9)**2&&
          this.sim.visible(this.team,t.x,t.y)&&!Affinity.immune(spell.parts,Affinity.unit(t)));
        return this.sim.eyeReady(u,spell,foes);
      }
      if(spell.pursuit){
        if(this.canAimSky(u))return !!this.sim.pursuitTarget(u,spell,true,enemies,true);
        const target=this.sim.pursuitTarget(u,spell);
        return !!target&&enemies.includes(target)&&this.sim.pursuitReady(u,target,spell);
      }
      if(spell.song&&u.wake)return this.sim.songReady(u,spell);
      if(spell.wake){
        const steer=this.canAimSky(u);
        const target=this.sim.wakeTarget(u,spell,true,enemies,steer);
        return !!target&&(steer||target===this.sim.wakeTarget(u,spell));
      }
      if(spell.thunder)return this.sim.thunderReady(u,spell,enemies);
      if(u.ram)return false;
      if(spell.lava){
        if(this.retreating.has(u.id)||u.id===this.scoutId)return false;
        return !!this.sim.lavaChoice(u,spell,enemies,this.level>=2&&u.order.type!=='hold');
      }
      if(spell.ram&&this.sim._ramEnabled(spell)){
        if(this.retreating.has(u.id)||u.id===this.scoutId)return false;
        return !!this.sim.ramChoice(u,spell,enemies,this.level>=2&&u.order.type!=='hold');
      }
      if(spell.chisel){
        if(u.order.type==='move'||this.retreating.has(u.id)||u.id===this.scoutId)return false;
        const t=this.sim.chiselTarget(u,spell);
        return !!t&&enemies.includes(t)&&(t===this.sim.chiselTarget(u,spell,true)||alarm&&isFighter(t));
      }
      if(spell.docket){
        if(u.order.type==='move'||this.retreating.has(u.id)||u.id===this.scoutId)return false;
        const t=this.sim.docketTarget(u,spell,true);
        return !!t&&enemies.includes(t)&&t===this.sim.docketTarget(u,spell);
      }
      if(spell.edict&&this.sim._edictEnabled(spell)){
        if(u.order.type==='move'||this.retreating.has(u.id)||u.id===this.scoutId)return false;
        const steer=this.canAimSky(u),t=this.sim.edictTarget(u,spell,true,enemies,steer);
        return !!t&&(steer&&this.sim._canHit(u,t)||t===this.sim.edictTarget(u,spell));
      }
      if(spell.blade&&this.sim._bladeEnabled(spell)){
        if(u.order.type==='move'||this.retreating.has(u.id)||u.id===this.scoutId)return false;
        const steer=this.canAimSky(u),best=this.sim.bladeTarget(u,spell,true,enemies,steer);
        return !!best&&(steer&&this.sim._canHit(u,best)||best===this.sim.bladeTarget(u,spell));
      }
      if(spell.skyway)return !!this.sim.skyTarget(u,spell,true,enemies,this.canAimSky(u));
      if(spell.plume)return enemies.some(t=>near(t)&&this.sim.visible(this.team,t.x,t.y)&&
        this.sim.plumeReady(u,t,spell,enemies));
      if(spell.lure)return this.sim.foxReady(u,spell,enemies);
      if(spell.bar)return this.sim.barReady(u,spell,enemies);
      if(spell.forget)return enemies.some(t=>near(t)&&this.sim.visible(this.team,t.x,t.y)&&this.sim.forgetReady(u,spell,t));
      if(spell.closeThreat)return this.sim.quillReady(u,spell,enemies.filter(t=>!t.building&&near(t)&&
        this.sim.visible(this.team,t.x,t.y)&&!Affinity.immune(spell.parts,Affinity.unit(t))));
      if(spell.thorn)return enemies.some(t=>near(t)&&this.sim.visible(this.team,t.x,t.y)&&
        (t.hero||t.building||t.hp<=Affinity.amount(spell.parts,Affinity.unit(t),t)||this.sim.thornValue(u,t,spell)>0||
         enemies.some(a=>a!==t&&a.hp>0&&dist2(a,t)<=spell.spread**2&&this.sim.visible(this.team,a.x,a.y))));
      if(spell.volley||spell.combo==='beacon'){
        const foes=enemies.filter(t=>near(t)&&this.sim.visible(this.team,t.x,t.y)&&
          !Affinity.immune(spell.parts,Affinity.unit(t)));
        if(spell.volley)return foes.some(t=>hp(u)<=.4||t.hero||t.building||t.hp>u.damage||
          enemies.some(a=>a!==t&&a.hp>0&&dist2(a,t)<=spell.spread**2&&this.sim.visible(this.team,a.x,a.y)));
        return foes.some(t=>t.beaconTime<4||t.hp<=Affinity.amount(spell.parts,Affinity.unit(t),t));
      }
      switch (kind) {
        case 'heal': {
          if(spell.alms){
            const hurt=army.filter(a=>a.hp>0&&a.hp<a.maxHp&&dist2(a,u)<=(r+1e-9)**2);
            return hurt.some(a=>hp(a)<=.45)||hurt.reduce((n,a)=>n+Math.min(power,a.maxHp-a.hp),0)>=power*(enemies.length?.8:1.4);
          }
          if(spell.song){
            const missing=army.reduce((n,t)=>n+(t.hp>0&&dist2(u,t)<=(r+1e-9)**2?t.maxHp-t.hp:0),0);
            return missing>=power*(enemies.length?.8:1.4);
          }
          if(spell.mist&&this.sim.mistPatient(u,spell)?.peak===2)return true;
          if(spell.suture)return this.sim.medicReady(u,spell,true);
          if(spell.aidXp){
            const hurt=this.sim._medicAllies(u,spell).filter(a=>a.hp<a.maxHp);
            return hurt.some(a=>hp(a)<=.45)||hurt.reduce((n,a)=>n+Math.min(power,a.maxHp-a.hp),0)>=power*.8;
          }
          if(spell.combo==='ferry')return this.sim._rescueReady(army.filter(near));
          let missing = 0;
          for (const v of army) if (near(v)) missing += v.maxHp - v.hp;
          return missing >= power * (enemies.length ? .8 : 1.4);
        }
        case 'mend': return buildings.some(b => b.progress === 1 && near(b) && b.maxHp - b.hp >= power*.7);
        case 'guard': return !u.guardTime && (enemies.some(v => dist2(u,v) <= 8) ||
          (u.hp < u.maxHp * .92 && threat()));
        case 'aegis':
        case 'fury': {
          if(spell.convoy)return this.sim.convoyReady(u,spell,enemies);
          if(spell.passage)return this.sim.passageReady(u,spell);
          if(spell.combo==='dream'&&army.some(v=>near(v)&&this.sim._canDream(v)))return true;
          const timer = kind === 'aegis' ? 'guardTime' : 'furyTime';
          return threat() && army.some(v => near(v) && !v[timer] && (v.focus || dist2(u,v) < 9));
        }
        case 'snare': {
          if(spell.bolt&&this.sim.boltPlan(u,spell))return true;
          if(spell.fang){
            const t=this.sim.fangTarget(u,spell);
            if(t&&t.slowTime<=.5)return true;
          }
          if(spell.relay){
            const targets=enemies.filter(t=>!t.building&&t.hp>0&&dist2(t,u)<=(spell.relay.reach+spell.relay.radius)**2&&
              this.sim.visible(this.team,t.x,t.y)&&!Affinity.immune(spell.parts,Affinity.unit(t)));
            const link=this.sim._puppetRelay(u,spell,targets);
            if(link)return link.targets.some(t=>t.slowTime<=.5);
          }
          const echo=spell.tactic?.kind==='echo'&&this.sim.fallen.some(t=>t.team===this.team&&dist2(t,u)<=spell.tactic.radius**2);
          return enemies.some(v => !v.building && near(v) && (echo||v.slowTime<=.3 || (spell.combo==='hunt' && hp(v)<.5)));
        }
        case 'drain':
          if(spell.feast)return this.sim.feastReady(u,spell,enemies.filter(t=>!t.building&&near(t)&&
            this.sim.visible(this.team,t.x,t.y)));
          if(spell.transfer){
            const foes=enemies.filter(t=>!t.building&&near(t)&&this.sim.visible(this.team,t.x,t.y)&&
              !Affinity.immune(spell.parts,Affinity.unit(t)));
            return foes.length>0&&this.sim._transferPlan(u,spell,foes)!=='wait';
          }
          return enemies.some(v=>!v.building&&near(v));
        case 'execute': {
          if(spell.coil){
            const t=this.sim.coilTarget(u,spell);
            return !!t&&enemies.includes(t)&&this.sim.coilReady(u,spell,t);
          }
          if(spell.scrap){
            const visible=t=>near(t)&&enemies.includes(t)&&this.sim.visible(this.team,t.x,t.y);
            const chosen=this.sim.scrapTarget(u,spell,visible,true);
            return !!chosen&&chosen===this.sim.scrapTarget(u,spell,visible);
          }
          if(spell.rainbow){
            const valid=t=>near(t)&&enemies.includes(t)&&this.sim.visible(this.team,t.x,t.y)&&
              !Affinity.immune(spell.parts,Affinity.unit(t));
            // A manual command must pick the same target as the preview.
            const intended=this.sim.rainbowTarget(u,spell,valid,true);
            return !!intended&&intended===this.sim.rainbowTarget(u,spell,valid);
          }
          if(spell.ride){
            const visible=t=>near(t)&&t.team!==this.team&&enemies.includes(t)&&
              this.sim.visible(this.team,t.x,t.y)&&!Affinity.immune(spell.parts,Affinity.unit(t));
            return this.sim.rideReady(u,spell,this.sim.rideTarget(u,spell,visible));
          }
          if(spell.turn){
            let first=null;
            for(const t of enemies)if(!t.building&&near(t)&&this.sim.visible(this.team,t.x,t.y)&&
              (!first||hp(t)<hp(first)))first=t;
            return !!first&&(hp(first)<.4||first.hp<=Affinity.amount(spell.parts,Affinity.unit(first),first)||
              (isFighter(first)&&!!this.sim._turnThreat(u,first.id,spell.turn)));
          }
          return enemies.some(v => !v.building && near(v) &&
          (v.hp < v.maxHp * .4 || v.hp <= power || (alarm && v.hero)));
        }
        case 'shatter': return enemies.some(v => near(v) && (v.building || alarm || v.hp <= power/2));
        case 'shot':
        case 'chain':
        case 'blast': return enemies.some(near);
        default: return enemies.some(v => !v.building && near(v));
      }
    }

    // Leave the edge of a visible sand warning if there is time to escape.
    // A wounded lamp escort instead peels back across its own field boundary.
    revisitMedic(){
      const {sim}=this;
      for(const a of this.army){
        const f=a.suture;
        if(!f||a.hp<=0||a.hero||a.rootTime||a.order.type==='move'||a.id===this.scoutId||
           this.retreating.has(a.id)||this.flank.has(a.id)||this.frontier?.guards.has(a.id))continue;
        const h=sim.get(f.source);
        if(!h||h.hp<=0||hp(a)>.58||a.guardTime>.6&&hp(a)>.32)continue;
        const d=Math.sqrt(dist2(a,h));
        if(d<f.travel+.25||d-f.reach>sim.moveSpeed(a)*(f.until-sim.time)||!sim._line(a,h))continue;
        const threats=this.enemies.filter(t=>t.hp>0&&isFighter(t)&&dist2(t,a)<36);
        if(threats.some(t=>dist2(t,h)<dist2(t,a)))continue;
        const k=Math.min(d,Math.max(f.travel+.25,d-1.5))/d;
        const goal={x:a.x+(h.x-a.x)*k,y:a.y+(h.y-a.y)*k};
        if(sim.grid.free(goal.x,goal.y))this.issue('move',[a],goal);
      }
    }

    feastMovement(){
      const {sim,team,army}=this;
      for(const f of sim.feasts){
        if(!sim.visible(team,f.x,f.y)||!sim.grid.free(f.x,f.y))continue;
        const own=f.team===team;
        const eligible=u=>sim.canTakeFood(u,f);
        if(army.some(u=>eligible(u)&&dist2(u,f)<=f.radius**2))continue;
        let pick=null,best=0;
        for(const u of army){
          if(!eligible(u)||u.hero||u.rootTime||u.order.type==='move'||u.id===this.scoutId||
             this.retreating.has(u.id)||this.flank.has(u.id)||this.frontier?.guards.has(u.id))continue;
          const d=Math.sqrt(dist2(u,f));
          if(d>3||d>sim.moveSpeed(u)*(f.until-sim.time)+f.radius||!sim._line(u,f))continue;
          if(hp(u)<.3||!own&&hp(u)<.65||own&&u.hp===u.maxHp&&!u.cd)continue;
          if(this.enemies.some(t=>t.hp>0&&isFighter(t)&&dist2(t,f)<d*d&&dist2(t,f)<dist2(t,u)))continue;
          const value=4-d+(own?(1-hp(u))*3+Math.min(5,u.cd||0)/5:hp(u));
          if(value>best){best=value;pick=u}
        }
        if(pick)this.issue('move',[pick],point(f));
      }
    }

    fieldMovement(){
      const {sim,army,team}=this;
      for(const f of sim.tactics){
        const sand=f.team!==team&&f.kind==='sand'&&sim.visible(team,f.x,f.y);
        const ferry=f.team===team&&f.kind==='ferry';
        if(!sand&&!ferry)continue;
        for(const u of army){
          if(u.hp<=0||u.rootTime||u.id===this.scoutId||this.retreating.has(u.id))continue;
          if(sand?u.air:hp(u)>.5||f.spent.includes(u.id))continue;
          const r=Math.sqrt(dist2(f,u));
          if(r>f.radius)continue;
          const origin=ferry?this.home:u,from=ferry?u:f;
          const dx=origin.x-from.x,dy=origin.y-from.y,len=Math.hypot(dx,dy);
          if(len<.01)continue;
          const goal={x:f.x+dx/len*(f.radius+.5),y:f.y+dy/len*(f.radius+.5)};
          if(!sim.grid.free(goal.x,goal.y)||!sim._line(u,goal))continue;
          if(Math.sqrt(dist2(u,goal))>sim.moveSpeed(u)*(f.until-sim.time)+.2)continue;
          if(u.order.type!=='move'||dist2(goal,u.order)>.16)this.issue('move',[u],goal);
        }
      }
    }

    // An early E trades the doubled finisher for a route back through
    // friendly ranks. Never redirect the scout or an ordered withdrawal.
    returnRide(){
      const {sim,team}=this;
      for(const u of this.army){
        const f=u.ride;
        if(!f||u.hp<=0||u.rootTime||!u.cd||this.retreating.has(u.id)||
           u.id===this.scoutId||sim.time>=f.until)continue;
        let goal=null,best=-Infinity;
        for(const a of this.army){
          if(a===u||a.hero||a.air||a.hp<=0)continue;
          const dist=Math.sqrt(dist2(a,f));
          if(dist<f.distance-f.radius+.5||dist>9)continue;
          const r=Math.max(dist,f.distance+.55)/dist;
          const p={x:f.x+(a.x-f.x)*r,y:f.y+(a.y-f.y)*r};
          const walk=Math.sqrt(dist2(u,p));
          if(walk>sim.moveSpeed(u)*(f.until-sim.time)||!sim.grid.free(p.x,p.y)||
             !sim._line(u,p)||!sim._line(p,a))continue;
          const risk=this.enemies.filter(t=>t.hp>0&&isFighter(t)&&dist2(t,p)<9&&sim.visible(team,t.x,t.y)).length;
          const score=-walk+(this.defs[a.type].range>2?1:0)+(risk===1?1:-risk);
          if(score>best){best=score;goal=p}
        }
        if(goal&&(u.order.type!=='move'||dist2(u.order,goal)>.25))this.issue('move',[u],goal);
      }
    }

    // Ferry the wounded back line first. The regular retreat planner can
    // still withdraw frontliners. Don't open a hole just because E is up.
    usePassage(){
      const {sim,team}=this;
      for(const a of this.army){
        const f=a.passage;
        if(!f||this.defs[a.type].range<=2||a.hp<=0||a.hero||a.rootTime||f.used||sim.time>=f.until||hp(a)>.65||
           this.retreating.has(a.id)||a.order.type==='move'||!(sim.get(f.source)?.hp>0))continue;
        const foes=this.enemies.filter(t=>t.hp>0&&isFighter(t)&&dist2(t,a)<49&&sim.visible(team,t.x,t.y));
        const threat=nearest(a,foes);
        if(!threat)continue;
        const exits=[this.home,...this.army.filter(b=>b!==a&&b.hp>0&&!b.air&&!b.passage&&dist2(a,b)<=25)];
        let goal=null,best=dist2(a,threat)+1;
        for(const b of exits){
          const r=Math.sqrt(dist2(a,b));
          if(r<.2)continue;
          const step=Math.min(4,sim.moveSpeed(a)*f.speed*(f.until-sim.time))/r;
          const p={x:a.x+(b.x-a.x)*step,y:a.y+(b.y-a.y)*step};
          if(!sim.grid.free(p.x,p.y)||!sim._line(a,p))continue;
          const safety=dist2(p,nearest(p,foes));
          if(safety>best){goal=p;best=safety}
        }
        if(goal&&this.issue('move',[a],goal))this.retreating.set(a.id,f.until);
      }
    }

    // A wounded emperor can fall back under an ordinary screen. Never
    // divert a human order or a scout. Only react to a visible enemy ring.
    finaleMovement(f){
      const {sim,team}=this;
      if(f.done||sim.time>=f.until||!sim.visible(team,f.x,f.y))return;
      const exit=(u,away)=>{
        if(u.rootTime||u.order.type==='move'||this.retreating.has(u.id)||u.id===this.scoutId)return;
        const dx=u.x-away.x,dy=u.y-away.y,n=Math.hypot(dx,dy);
        if(n<.01)return;
        const len=Math.min(3.8,sim.moveSpeed(u)*(f.until-sim.time));
        const goal={x:u.x+dx*len/n,y:u.y+dy*len/n};
        if(dist2(goal,f)<(f.radius+.2)**2||!sim.grid.free(goal.x,goal.y)||!sim._line(u,goal))return;
        if(this.issue('move',[u],goal)){
          this.retreating.set(u.id,f.until+.3);
          this.raiders.delete(u.id);this.flank.delete(u.id);
          this.conquest?.orders.delete(u.id);
        }
      };
      if(f.team===team){
        const u=sim.get(f.source);
        if(!u||u.hp<=0||hp(u)>.85||dist2(u,f)>9||!sim.finalePartner(f))return;
        const foes=this.enemies.filter(t=>t.hp>0&&isFighter(t)&&dist2(t,f)<=9&&sim.visible(team,t.x,t.y));
        if(foes.length>=2||foes.length&&hp(u)<=.5)exit(u,nearest(u,foes));
      }else{
        for(const u of this.army)if(u.hp>0&&dist2(u,f)<=9&&this.defs[u.type].range>=3&&
          u.attackCd>0&&hp(u)<.65)exit(u,f);
      }
    }

    // The mark is public on the victim. Retreat only from a visible judge,
    // with enough time left to break the link and a clear route out.
    dodgeRam(h){
      const {sim,team}=this,f=h.ram;
      if(!f||sim.time<f.started+.25||sim.time>=f.ready||
         !sim.visible(team,h.x,h.y)||!sim.visible(team,f.x,f.y))return;
      const len=Math.hypot(f.x-f.from.x,f.y-f.from.y);
      if(!len)return;
      const nx=(f.from.y-f.y)/len,ny=(f.x-f.from.x)/len;
      // A flank may step aside. Leave the melee screen in the lane.
      for(const t of this.army){
        if(t.hp<=0||t.air||sim._front(t)||t.rootTime||t.order.type==='move'||t.order.type==='hold'||
           t.id===this.scoutId||this.retreating.has(t.id)||dist2(t,f)>f.radius**2)continue;
        const cross=(t.x-f.x)*nx+(t.y-f.y)*ny,step=f.radius+.25-Math.abs(cross);
        if(step>sim.moveSpeed(t)*(f.ready+len/f.speed-sim.time))continue;
        const k=cross<0?-step:step,p={x:t.x+nx*k,y:t.y+ny*k};
        if(sim.grid.free(p.x,p.y)&&sim._line(t,p))this.issue('move',[t],p);
      }
    }

    dodgeLava(f){
      const {sim,team}=this;
      // React to the same visible crack as the player, never to its caster.
      if(f.done||sim.time<f.started+.25||sim.time>=f.ready||!sim.visible(team,f.x,f.y))return;
      for(const t of this.army){
        if(t.hp<=0||t.air||t.rootTime||t.order.type==='hold'||t.order.type==='move'||
           this.retreating.has(t.id)||t.id===this.scoutId||!sim.inLava(f,t))continue;
        const along=(t.x-f.x)*f.nx+(t.y-f.y)*f.ny;
        // The screen can press through. Shooters prefer to step back.
        const sign=Math.abs(along)<.3?(sim._front(t)?-1:1):Math.sign(along);
        const step=sign*(f.depth+.24)-along;
        if(Math.abs(step)>sim.moveSpeed(t)*(f.ready-sim.time))continue;
        const p={x:t.x+step*f.nx,y:t.y+step*f.ny};
        if(sim.grid.free(p.x,p.y)&&sim._line(t,p))this.issue('move',[t],p);
      }
    }

    evadeEdict(f){
      const {sim,team}=this;
      if(f.done||sim.time-f.started<.25||f.team===team||sim.time>=f.until)return;
      const a=sim.get(f.primary),h=sim.get(f.source);
      if(!a||!h||a.team!==team||a.rootTime||a.hp<=0||!sim.visible(team,h.x,h.y)||
         a.order.type==='move'||a.order.type==='hold'||a.id===this.scoutId||this.retreating.has(a.id))return;
      if(!a.hero&&hp(a)>.55&&this.defs[a.type].range<=2)return;
      const r=Math.sqrt(dist2(a,h)),gap=f.limit+.35-r;
      if(r<.1||gap<=0||sim.moveSpeed(a)*(f.until-sim.time)<gap)return;
      const goal={x:a.x+(a.x-h.x)*gap/r,y:a.y+(a.y-h.y)*gap/r};
      if(sim.grid.free(goal.x,goal.y)&&(a.air||sim._line(a,goal)))this.issue('move',[a],goal);
    }

    // Only the visible warning and friendly positions are needed. Do not
    // commit retreating troops or leave defenders on permanent hold.
    guardBlades(f){
      const {sim,team}=this,left=f.until-sim.time;
      if(f.done||f.team===team||left<=0||sim.time-f.started<.2||!sim.visible(team,f.x,f.y))return;
      const fort=sim.get(f.primary);
      if(!fort||fort.hp<=0||fort.team!==team)return;
      const key=fort.type==='base'||fort.type==='depot'||fort.damage>0;
      let guard=null,score=-Infinity;
      for(const a of this.army){
        if(a.hp<=0||a.rootTime||a.order.type==='move'||a.order.type==='hold'||
           this.retreating.has(a.id)||a.id===this.scoutId)continue;
        const r=Math.sqrt(dist2(a,f));
        if(r<.1)continue;
        const retreat=hp(a)<.45||a.hp<=50||!key;
        if(retreat&&r>f.radius||!retreat&&(a.hero||a.hp<110||r<f.radius-.35))continue;
        const delta=(retreat?f.radius+.35:f.radius-.35)-r;
        if(sim.moveSpeed(a)*left<Math.abs(delta))continue;
        const goal={x:a.x+(a.x-f.x)*delta/r,y:a.y+(a.y-f.y)*delta/r};
        if(!a.air&&(!sim.grid.free(goal.x,goal.y)||!sim._line(a,goal)))continue;
        if(retreat)this.issue('move',[a],goal);
        else if(a.hp-r*15>score){score=a.hp-r*15;guard={a,goal}}
      }
      if(guard)this.issue('move',[guard.a],guard.goal);
    }

    // React to a visible warning, not the target id or the enemy's orders.
    // Only the AI's endangered gatherers respond. A builder or a worker
    // on a deliberate move keeps its task; no player orders are rewritten.
    saveMiners(){
      const {sim,enemies}=this;
      for(const w of this.workers){
        if(w.hp<=0||w.hero||w.surgeTime<3.5||w.rootTime||w.order.type!=='gather'||hp(w)>.75)continue;
        const t=nearest(w,enemies.filter(t=>t.hp>0&&isFighter(t)&&sim.visible(w.team,t.x,t.y)&&
          dist2(w,t)<=(sim.attackRange(t)+1.2)**2&&sim._canHit(t,w)));
        if(!t)continue;
        const a=Math.atan2(w.y-t.y,w.x-t.x);
        for(const angle of [a,a+.7,a-.7]){
          const goal={x:w.x+4.5*Math.cos(angle),y:w.y+4.5*Math.sin(angle)};
          if(sim.grid.free(goal.x,goal.y)&&sim._line(w,goal)&&this.issue('move',[w],goal))break;
        }
      }
    }

    dodgeScale(){
      const {sim,team,enemies}=this;
      for(const w of enemies){
        if(!w.scale||!sim.visible(team,w.x,w.y))continue;
        const f=sim.scaleMark(w);
        if(!f||!sim.visible(team,f.x,f.y)||!enemies.some(u=>u.hp>0&&u.type==='worker'&&u.level>=4&&
             !u.advancedCd&&dist2(u,w)<=36&&dist2(u,f)>9&&dist2(u,f)<=64&&sim.visible(team,u.x,u.y)))continue;
        const a=sim.get(f.primary);
        if(!a||a.team!==team||a.hp<=0||a.rootTime||a.air||a.attackCd<=.3||a.order.type==='move'||
            a.order.type==='hold'||this.retreating.has(a.id)||a.id===this.scoutId||this.defs[a.type].range<=2)continue;
        const r=DATA.races[1].defs.worker.advanced.recoil.radius;
        if(dist2(a,f)>r*r)continue;
        const angle=Math.atan2(f.y-w.y,f.x-w.x);
        for(const d of [0,.9,-.9]){
          const goal={x:f.x+(r+.3)*Math.cos(angle+d),y:f.y+(r+.3)*Math.sin(angle+d)};
          if(sim.grid.free(goal.x,goal.y)&&sim._line(a,goal)&&this.issue('move',[a],goal))break;
        }
      }
    }

    // Let the front hold the site. Move reloading backliners only if they
    // can clear the rim with the time and movement speed they have left.
    dodgeThunder(f){
      const {sim,team}=this;
      if(!sim.visible(team,f.x,f.y)||sim.time-f.started<.2)return;
      for(const a of this.army){
        if(a.air||a.hp<=0||a.id===f.primary||a.attackCd<.4||a.rootTime||this.defs[a.type].range<=2||
           a.order.type==='move'||a.order.type==='hold'||this.retreating.has(a.id)||a.id===this.scoutId)continue;
        const r=Math.sqrt(dist2(a,f)),step=f.radius+.15-r;
        if(r<.1||r>f.radius||sim.moveSpeed(a)*(f.until-sim.time)<step)continue;
        const goal={x:a.x+(a.x-f.x)*step/r,y:a.y+(a.y-f.y)*step/r};
        if(sim.grid.free(goal.x,goal.y)&&sim._line(a,goal))this.issue('move',[a],goal);
      }
    }

    // Avoid undoing the intercept with the flagship's next splash.
    turnFromWing(f){
      const {sim,team}=this,a=sim.get(f.source),t=sim.get(f.primary);
      if(!a||!t||!sim.visible(team,t.x,t.y)||a.order.type==='move'||a.order.type==='hold'||
         this.retreating.has(a.id)||a.attackCd>f.until-sim.time)return;
      const splash=this.defs.avatar.splash[0],reach=sim.attackRange(a);
      const safe=v=>v&&v.hp>0&&sim.visible(team,v.x,v.y)&&dist2(t,v)>(splash+.05)**2&&
        dist2(a,v)<=(reach+v.radius)**2&&sim._canHit(a,v);
      if(a.order.type==='attack'&&safe(sim.get(a.order.target)))return;
      const next=this.enemies.filter(safe).sort((x,y)=>Number(y.building)-Number(x.building)||x.hp-y.hp||x.id-y.id)[0];
      if(next){this.issue('attack',[a],{target:next.id});return}
      const d=Math.sqrt(dist2(a,this.home));
      if(d<2)return;
      const step=Math.min(2.4,sim.moveSpeed(a)*(f.until-sim.time));
      if(step>.35)this.issue('move',[a],{x:a.x+step*(this.home.x-a.x)/d,y:a.y+step*(this.home.y-a.y)/d});
    }

    // The marked soldier can see its own fuse. Peel away from its escorts,
    // without reading a hidden aircraft or overriding an existing retreat.
    splitWing(f){
      const {sim,team}=this,t=sim.get(f.primary);
      if(!t||t.team!==team||t.hp<=0||t.rootTime||sim.time-f.started<.35||
        t.order.type==='move'||t.order.type==='hold'||this.retreating.has(t.id))return;
      const crew=this.army.filter(u=>u!==t&&u.hp>0&&!u.air&&!u.hero&&dist2(t,u)<=f.radius**2);
      if(!crew.length)return;
      const span=Math.min(3.7,sim.moveSpeed(t)*(f.until-sim.time));
      if(span<.7)return;
      let choice=null,best=crew.length;
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4,pos={x:t.x+Math.cos(a)*span,y:t.y+Math.sin(a)*span};
        if(!sim.grid.free(pos.x,pos.y)||!sim._line(t,pos))continue;
        const risk=this.army.filter(u=>u!==t&&u.hp>0&&!u.air&&!u.hero&&dist2(pos,u)<=(f.radius+.1)**2).length;
        if(risk<best){choice=pos;best=risk}
      }
      if(choice)this.issue('move',[t],choice);
    }

    // Return only with a lamp and a wounded ordinary ally in reach. Matching
    // a player's move is deliberate: no teleport and no control of the patient.
    returnLamp(u){
      const {sim,team}=this;
      if(u.hp<=0||u.rootTime||u.watch?.mode!=='carry'||u.order.type==='move'||u.order.type==='hold'||
        this.scoutId===u.id||this.retreating.has(u.id))return;
      const a=sim.lampPatient(u,7,this.army);
      if(!a)return;
      const ranged=this.enemies.some(t=>isFighter(t)&&t.hp>0&&sim.visible(team,t.x,t.y)&&
        dist2(t,a)>9&&dist2(t,a)<=(sim.attackRange(t)+2)**2&&sim._canHit(t,a));
      if(!ranged&&hp(a)>.4)return;
      const d=Math.max(.1,Math.sqrt(dist2(a,this.home)));
      const goal={x:a.x+1.6*(this.home.x-a.x)/d,y:a.y+1.6*(this.home.y-a.y)/d};
      if(this.issue('move',[u],goal))this.retreating.set(u.id,sim.time+1);
    }

    watchPlan(u,s,foes){
      if(u.order.type==='move'||this.retreating.has(u.id)||u.id===this.scoutId)return null;
      const steer=this.level>=2&&u.order.type!=='hold',sim=this.sim;
      const t=sim.watchTarget(u,s,true,foes,steer);
      if(!t)return null;
      if(sim.watchTarget(u,s)===t)return {t};
      return steer&&sim._canHit(u,t)?{t,aim:true}:null;
    }

    withdrawCarrier(){
      const {sim}=this;
      for(const a of this.army){
        if(a.type!=='avatar'||a.hp<=0||hp(a)>.42||!(a.draftUntil>sim.time)||a.rootTime||
          a.order.type==='move'||a.order.type==='hold'||this.retreating.has(a.id))continue;
        const danger=this.enemies.some(t=>t.hp>0&&sim._canHit(t,a)&&dist2(t,a)<=(sim.attackRange(t)+1)**2);
        if(!danger)continue;
        const d=Math.sqrt(dist2(a,this.home));
        if(d<4)continue;
        if(this.issue('move',[a],{x:a.x+4*(this.home.x-a.x)/d,y:a.y+4*(this.home.y-a.y)/d}))
          this.retreating.set(a.id,a.draftUntil);
      }
    }

    // Ask only free ground troops within one short march. The response
    // uses public commands. A scout, a retreat or an existing hold wins.
    guardRivet(f){
      const {sim,team}=this,h=sim.get(f.source),b=sim.get(f.fort);
      if(!b||!h||f.done||h.hp<=0||b.hp<=0||sim.time>=f.until||f.targets.length===2)return;
      if(!this.enemies.some(t=>isFighter(t)&&!t.air&&t.hp>0&&dist2(t,b)<=100&&sim.visible(team,t.x,t.y)))return;
      if(!h.carry&&['gather','idle'].includes(h.order.type)&&b.hp<b.maxHp&&
          !this.retreating.has(h.id)&&h.id!==this.frontier?.project?.builder)
        this.issue('gather',[h],{target:b.id});
      if(this.rivetCall===f)return;
      this.rivetCall=f;
      const guards=this.army.filter(a=>a.hp>0&&!a.hero&&!a.air&&!a.rootTime&&dist2(a,b)<=100&&
        a.id!==this.scoutId&&!this.retreating.has(a.id)&&!['move','hold'].includes(a.order.type))
        .sort((a,c)=>dist2(a,b)-dist2(c,b)).slice(0,2);
      for(const a of guards){
        const d=Math.sqrt(dist2(a,b));
        if(d<=5&&a.focus)continue;
        const k=Math.min(1,3.3/Math.max(.1,d));
        const point={x:b.x+(a.x-b.x)*k,y:b.y+(a.y-b.y)*k};
        if(sim.grid.free(point.x,point.y))this.issue('attackMove',[a],point);
      }
    }

    dodgeBolt(f,ground=false){
      const {sim,team}=this;
      if(!sim.visible(team,f.x,f.y)||sim.time-f.started<.2)return;
      for(const a of this.army){
        if(ground&&(a.air||a.order.type==='hold'))continue;
        if(a.hp<=0||a.attackCd<.4||a.rootTime||this.defs[a.type].range<=2||
           a.order.type==='move'||this.retreating.has(a.id)||a.id===this.scoutId)continue;
        const r=Math.sqrt(dist2(a,f));
        if(r<.1||r>f.radius)continue;
        const step=f.radius+.22-r;
        if(sim.moveSpeed(a)*(f.until-sim.time)<step)continue;
        const goal={x:a.x+(a.x-f.x)*step/r,y:a.y+(a.y-f.y)*step/r};
        if(sim.grid.free(goal.x,goal.y)&&sim._line(a,goal))this.issue('move',[a],goal);
      }
    }

    // Same two visible ends and one-tile lane as the on-screen warning.
    // Sidestep with reloading backliners only. Do not pull the line off a site.
    dodgeMoon(f){
      const {sim,team}=this,e=sim.get(f.source);
      if(!e||!sim.visible(team,e.x,e.y)||!sim.visible(team,f.x,f.y))return;
      const dx=e.x-f.x,dy=e.y-f.y,len=Math.hypot(dx,dy);
      if(len<.1||len>f.reach)return;
      for(const a of this.army){
        if(a.hp<=0||a.attackCd<.45||a.rootTime||this.defs[a.type].range<=2||a.order.type==='move'||
           this.retreating.has(a.id)||a.id===this.scoutId||!sim._onMoonLine(f,e,a,f.width))continue;
        const cross=((a.y-f.y)*dx-(a.x-f.x)*dy)/len;
        const step=f.width+.25-Math.abs(cross);
        if(sim.moveSpeed(a)*(f.until-sim.time)<step)continue;
        const k=(cross<0?-1:1)*step/len;
        const goal={x:a.x-dy*k,y:a.y+dx*k};
        if(sim.grid.free(goal.x,goal.y)&&sim._line(a,goal))this.issue('move',[a],goal);
      }
    }

    // Save a healthy pack's first cast until contact. The delay is bounded
    // so a clean opener or emergency cast can never be lost indefinitely.
    waitForContact(u,s,enemies){
      const kind=s.tactic?.kind;
      if(kind!=='hunt'&&kind!=='echo')return false;
      const r2=s.tactic.radius**2;
      const ready=hp(u)<.65||this.alarm||
        enemies.some(t=>t.hp>0&&dist2(t,u)<=r2&&(hp(t)<.55||t.hero))||
        (kind==='echo'&&this.sim.fallen.some(t=>t.team===this.team&&dist2(t,u)<=r2))||
        this.army.some(a=>a.hp>0&&dist2(a,u)<=r2&&
          (kind==='hunt'?this.defs[a.type].range<=2&&a.attackCd>0:hp(a)<.55));
      if(ready)return false;
      this.contactWait??=new Map();
      const now=this.sim.time,last=this.contactWait.get(u.id);
      if(last==null||now-last>4)this.contactWait.set(u.id,now);
      return now-this.contactWait.get(u.id)<(kind==='hunt'?1.2:2.5);
    }

    // A direct attack order steers shots through the same target selection as
    // right-clicking before Q/E. No hidden target or out-of-range spell order.
    canAimSky(u){
      return this.level>=2&&u.order.type==='attack'&&!this.retreating.has(u.id)&&u.id!==this.scoutId;
    }

    // One volunteer, never an entire formation. Use the marked unit's
    // own position and local information even if the caster is in fog.
    guardStar(f){
      const {sim,team}=this,t=sim.get(f.primary);
      if(!t||t.team!==team||t.hp<=0||sim.time-f.started<.2||sim.time>=f.until)return;
      const c=DATA.races[2].defs.avatar.advanced.zenith;
      if(sim.zenithCover(t,c,team,this.army)||!t.hero&&hp(t)<.28)return;
      if(this.starAnswer===f)return;
      const candidates=this.army.filter(a=>a!==t&&!a.hero&&a.hp>0&&hp(a)>.4&&!a.rootTime&&
        a.id!==this.scoutId&&!this.retreating.has(a.id)&&!['move','hold'].includes(a.order.type)&&
        Math.sqrt(dist2(a,t))<=c.guard+sim.moveSpeed(a)*(f.until-sim.time));
      const a=nearest(t,candidates);
      if(!a)return;
      const k=(c.guard-.55)/Math.sqrt(dist2(t,a));
      const goal={x:t.x+(a.x-t.x)*k,y:t.y+(a.y-t.y)*k};
      if((a.air||sim.grid.free(goal.x,goal.y)&&sim._line(a,goal))&&this.issue('move',[a],goal))this.starAnswer=f;
    }

    floodPlan(u,s,enemies){
      if(u.order.type==='move'||this.retreating.has(u.id)||u.id===this.scoutId)return null;
      const steer=this.level>=2&&u.order.type!=='hold';
      const plan=this.sim.floodChoice(u,s,enemies,steer);
      if(!plan?.t||this.sim.floodPin(u,s)===plan.t)return plan;
      return steer&&this.sim._canHit(u,plan.t)?{t:plan.t,aim:true}:null;
    }

    dodgeFlood(f){
      const {sim,team}=this,e=sim.get(f.source);
      if(!e||sim.time-f.started<.2||!sim.visible(team,e.x,e.y)||!sim.visible(team,f.x,f.y))return;
      const c=DATA.races[1].defs.avatar.advanced.flood;
      for(const a of this.army){
        if(a.air||a.hp<=0||a.rootTime||a.ram||a.attackCd<.35||this.defs[a.type].range<=2||
           ['move','hold'].includes(a.order.type)||a.id===this.scoutId||this.retreating.has(a.id))continue;
        const {gap,nx,ny}=sim.floodOffset(e,f,a);
        if(gap>c.width)continue;
        const budget=sim.moveSpeed(a)*(f.until-sim.time);
        if(budget<=c.width-gap)continue;
        const step=Math.min(c.width+.28,budget);
        const goal={x:a.x+nx*step,y:a.y+ny*step};
        if(sim.floodOffset(e,f,goal).gap>c.width&&sim.grid.free(goal.x,goal.y)&&sim._line(a,goal))
          this.issue('move',[a],goal);
      }
    }

    starPlan(u,s,foes){
      if(u.order.type==='move'||this.retreating.has(u.id)||u.id===this.scoutId)return null;
      const steer=this.level>=2&&u.order.type!=='hold',sim=this.sim;
      const t=sim.zenithTarget(u,s,true,foes,steer);
      if(!t)return null;
      if(sim.zenithTarget(u,s)===t)return {t};
      return steer&&sim._canHit(u,t)?{t,aim:true}:null;
    }

    wingPlan(u,s,foes){
      if(u.order.type==='move'||u.id===this.scoutId||this.retreating.has(u.id))return null;
      const sim=this.sim,steer=this.level>=2&&u.order.type!=='hold';
      const plan=sim.wingChoice(u,s,true,foes,steer);
      if(!plan)return null;
      const {t,tag}=plan,current=sim.wingChoice(u,s);
      if(current?.t===t&&current.tag===tag)return plan;
      if(steer&&sim._canHit(u,t)&&(t.building||tag))return {t,tag,aim:true};
      return null;
    }

    aim(u,s,foes) {
      if(s.flood){
        const plan=this.floodPlan(u,s,foes);
        if(plan?.aim)this.issue('attack',[u],{target:plan.t.id});
        return;
      }
      if(s.watchfire){
        const plan=this.watchPlan(u,s,foes);
        if(plan?.aim)this.issue('attack',[u],{target:plan.t.id});
        return;
      }
      if(s.zenith){
        const plan=this.starPlan(u,s,foes);
        if(plan?.aim)this.issue('attack',[u],{target:plan.t.id});
        return;
      }
      if(s.wingcut){
        const plan=this.wingPlan(u,s,foes);
        if(plan?.aim)this.issue('attack',[u],{target:plan.t.id});
        return;
      }
      if(s.lava){
        const a=this.sim.lavaChoice(u,s,foes,this.level>=2&&u.order.type!=='hold');
        if(a?.target&&a.target!==u.order.target)this.issue('attack',[u],{target:a.target});
        return;
      }
      if(s.ram&&this.sim._ramEnabled(s)){
        const a=this.sim.ramChoice(u,s,foes,this.level>=2&&u.order.type!=='hold');
        if(a?.target&&a.target!==u.order.target)this.issue('attack',[u],{target:a.target});
        return;
      }
      if(s.chisel)return;
      if(s.edict&&this.sim._edictEnabled(s)){
        if(this.canAimSky(u)){
          const t=this.sim.edictTarget(u,s,true,foes,true);
          if(t&&t.id!==u.order.target&&this.sim._canHit(u,t))this.issue('attack',[u],{target:t.id});
        }
        return;
      }
      if(s.finale){
        const t=this.sim.finaleTarget(u,s,true,foes);
        if(t&&this.canAimSky(u)&&u.order.target!==t.id&&this.sim._canHit(u,t))this.issue('attack',[u],{target:t.id});
        return;
      }
      if(s.swoop){
        if(this.canAimSky(u)&&!(u.smokeUntil>this.sim.time)){
          const pick=this.sim.swoopTarget(u,s,true,foes,true);
          if(pick&&pick.id!==u.order.target)this.issue('attack',[u],{target:pick.id});
        }
        return;
      }
      if(s.breach){
        if(this.canAimSky(u)){
          const t=this.sim.breachTarget(u,s,true,foes,true);
          if(t&&t.id!==u.order.target)this.issue('attack',[u],{target:t.id});
        }
        return;
      }
      if(s.pursuit){
        if(this.canAimSky(u)){
          const pick=this.sim.pursuitTarget(u,s,true,foes,true);
          if(pick&&pick.id!==u.order.target)this.issue('attack',[u],{target:pick.id});
        }
        return;
      }
      if(s.wake){
        if(this.canAimSky(u)){
          const pick=this.sim.wakeTarget(u,s,true,foes,true);
          if(pick&&pick.id!==u.order.target)this.issue('attack',[u],{target:pick.id});
        }
        return;
      }
      if(s.thunder&&u.order.type==='attack'&&!this.retreating.has(u.id)&&u.id!==this.scoutId){
        const pick=this.sim.thunderTarget(u,s,foes,true);
        if(pick&&pick.id!==u.order.target)this.issue('attack',[u],{target:pick.id});
        return;
      }
      if(s.blade&&this.sim._bladeEnabled(s)){
        if(this.canAimSky(u)){
          const pick=this.sim.bladeTarget(u,s,true,foes,true);
          if(pick&&u.order.target!==pick.id&&this.sim._canHit(u,pick))this.issue('attack',[u],{target:pick.id});
        }
        return;
      }
      if(s.skyway&&this.canAimSky(u)){
        const pick=this.sim.skyTarget(u,s,true,foes,true);
        if(pick&&u.order.target!==pick.id)this.issue('attack',[u],{target:pick.id});
        return;
      }
      if(!['shot','blast','chain'].includes(s.kind) || u.type==='worker' ||
         this.retreating.has(u.id) || u.id===this.scoutId || u.order.type==='move')return;
      const radius=s.spread+(s.cinders||s.starfall||s.swordRain?1e-9:0);
      let best=-Infinity,target=null;
      for(const t of foes){
        if(t.hp<=0||t.wild||dist2(u,t)>(s.radius+(s.cinders||s.firewing||s.starfall||s.swordRain?1e-9:0))**2||!this.sim._canHit(u,t))continue;
        const profile=Affinity.unit(t);
        const damage=Affinity.amount(s.parts,profile,t)*(t.building?.5:1);
        if(!damage)continue;
        let value=Math.min(damage,t.hp)+(damage>=t.hp?35:0)+(t.hero?12:0);
        if(t.building)value*=t.type==='base'?.75:.35;
        if(s.combo==='beacon'){
          if(t.beaconTime>=4&&t.hp>damage)continue;
          if(!t.beaconTime&&!t.building)value+=25+this.sim._wingSupport(u,t)*14+(t.air?10:0);
        }
        if(s.volley&&!t.building){
          if(damage<t.hp)value+=this.sim._wingSupport(u,t,s.volley)*24;
          else if(!t.hero&&t.hp<=u.damage)value-=40;
        }
        if(s.plume){
          if(!this.sim.plumeReady(u,t,s,foes))continue;
          if(isFighter(t)&&this.sim.plumePartner(u,t,s))value+=20;
        }
        if(s.combo==='cross' && (t.guardTime||t.slowTime))value+=42;
        if(s.combo==='venom' && t.slowTime)value+=damage*.4;
        if(s.tactic?.kind==='cross'&&damage<t.hp&&this.sim._flankReady(u,t))value+=42;
        if(s.tactic?.kind==='sand'&&!t.air&&isFighter(t))value+=28;
        if(s.forget){
          if(!this.sim.forgetReady(u,s,t))continue;
          value+=this.sim.forgetValue(u,s,t)*17;
        }
        if(s.moon)value+=this.sim._moonValue(u,t,s)*4;
        if(s.thorn)value+=this.sim.thornValue(u,t,s)*4;
        if(u.race===0&&u.air&&t.beaconTime)value+=damage*.35;
        if(radius){
          let hits=0;
          for(const v of foes){
            if(v===t||v.hp<=0||v.wild||dist2(t,v)>radius*radius)continue;
            value+=Math.min(v.hp,Affinity.amount(s.parts,Affinity.unit(v),v))*(v.building?.5:1)*(s.kind==='chain'?.5:1);
            if(s.kind==='chain' && ++hits===2)break;
          }
          if(s.conduct&&hits===1){
            const [,tail]=this.sim._arcs(t,v=>foes.includes(v)&&v.hp>0&&!v.wild&&
              !Affinity.immune(s.parts,Affinity.unit(v)),radius,true);
            if(tail)value+=Math.min(tail.hp,Affinity.amount(s.parts,Affinity.unit(tail),tail)*(tail.building?.25:.5));
          }
        }
        if(value>best){best=value;target=t}
      }
      if(target&&u.order.target!==target.id)this.issue('attack',[u],{target:target.id});
    }

    // A pulse or execute resolves immediately. Apply setups before follow-ups,
    // let wounded groups benefit from a heal and avoid casting into immunity.
    coordinatedCast(enemies) {
      const {defs,army,sim}=this,orders=[];
      for(const u of [...army,...this.workers]){
        if(u.hp<=0)continue;
        for(const key of u.hero?['advanced','skill']:['skill']){
          if(key==='advanced'?u.advancedCd&&!u.lotus:u.wake?sim.songDelay(u):u.cd)continue;
          const spell=defs[u.type][key],{kind,combo}=spell;
          const phase=spell.flood||spell.zenith?0.5:spell.docket?3.25:key==='advanced'&&sim.setupBeforeUltimate(u)?3.5:
            combo==='beacon'||combo==='sand'||kind==='snare'||kind==='aegis'?0:
            kind==='execute'?4:combo==='venom'||combo==='cross'||kind==='heal'?3:1;
          orders.push({u,key,spell,phase});
        }
      }
      orders.sort((a,b)=>a.phase-b.phase);
      for(const {u,key,spell} of orders){
        if(sim.winner!==null)return;
        if(u.hp<=0||u.silenceTime||!this.useful(u,spell,enemies))continue;
        if(this.waitForContact(u,spell,enemies))continue;
        if(spell.lamp){this.guideLamp(u,spell,enemies);continue}
        if(spell.parts && !spell.flood && !spell.devour && !spell.reap && !spell.watchfire && !spell.zenith && !spell.cinders && !spell.recoil && !spell.wingcut && !spell.finale && !spell.starfall && !spell.swordRain && !spell.blade && !spell.ram && !spell.lava && !spell.chisel && !spell.docket && !spell.edict && !spell.bulwark && !spell.swoop && !spell.firewing && !spell.batter && !spell.breach && !spell.eye && !spell.pursuit && !spell.wake && !spell.thunder && !spell.relay && !spell.fang && !spell.bolt && !enemies.some(t=>t.hp>0&&dist2(u,t)<=spell.radius**2&&!Affinity.immune(spell.parts,Affinity.unit(t))))continue;
        this.aim(u,spell,enemies);
        this.issue(key,[u]);
      }
    }

    // Forecast the next volley. Reservations are local to this decision, so a
    // heal, a newly visible unit or a lost target is reconsidered on the next one.
    targetValue(u,t,d,assigned,distance){
      const foe=Affinity.unit(t),n=assigned.get(t.id)||0;
      const damage=Affinity.amount(d.basic,foe,t)*u.damage*(1+Affinity.specialty(d,foe,t.hero)/100);
      if(n>=t.hp)return -12;
      let score=1.8*(damage/u.damage-1)+2.4*(1-hp(t));
      if(this.level>=2&&t.lamp&&dist2(u,t)>9&&this.sim.visible(this.team,t.x,t.y))score-=5;
      if(damage>=t.hp-n)score+=7;
      else if(n)score+=1.8;
      if(t.guardTime>0)score-=t.guard*3;
      if(this.level>=2&&t.lotus&&this.sim.visible(u.team,t.x,t.y)&&d.attack!=='s_warden'&&
         hp(t)>.28&&damage<t.hp-n)score-=1.8;
      if(t.hero)score+=1.3;
      if(this.level>=2&&this.sim.wingcuts.some(f=>!f.done&&f.team===u.team&&f.primary===t.id)&&
         this.sim.visible(u.team,t.x,t.y))score-=13;
      if(this.level>=2&&t.paperGate&&!t.building&&this.sim.visible(u.team,t.x,t.y))score+=2;
      if(this.level>=2&&this.sim.bulwarks.length&&this.sim.visible(u.team,t.x,t.y)){
        for(const f of this.sim.bulwarks){
          const guard=this.sim.get(f.source);
          if(f.team===t.team&&f.resolved==null&&this.sim.time<f.until&&guard&&
             this.sim.visible(u.team,guard.x,guard.y)&&this.sim.bulwarkLine(guard,u,t,f))score-=7;
        }
      }
      if(this.level>=2&&this.sim.breaches.length&&this.sim.visible(u.team,t.x,t.y)){
        for(const f of this.sim.breaches){
          if(f.done||!this.sim.visible(u.team,f.x,f.y))continue;
          if(f.team===u.team&&f.fort&&f.primary===t.id&&!u.hero&&!u.air)score+=3;
          if(f.team!==u.team&&!f.fort&&!u.air&&dist2(u,f)<=f.radius**2&&(t.hero||t.air))score+=2;
        }
      }
      if(this.level>=2&&this.sim.pursuits.length&&this.sim.visible(u.team,t.x,t.y)){
        for(const f of this.sim.pursuits){
          // Chase a marked enemy from the near side. The defender may
          // instead focus a visible kite or the foot soldier covering its shadow.
          if(f.team===u.team&&t.id===f.target&&!u.air&&!u.hero&&dist2(f,u)<=(f.radius+1.5)**2)score+=2;
          if(f.team!==u.team&&this.sim.visible(u.team,f.x,f.y)&&
             (f.source===t.id||!t.hero&&!t.air&&isFighter(t)&&dist2(t,f)<=f.radius**2))score+=2;
        }
      }
      if(u.forget&&this.sim.tick>=u.forget.ready&&this.sim.time<u.forget.until&&
        !t.hero&&!t.building&&t.type!=='worker'&&damage<t.hp)score-=3;
      if(u.turn&&distance<=(d.range+t.radius)**2&&this.sim.visible(u.team,t.x,t.y)&&
         this.sim._turnThreat(u,u.turn.primary,u.turn)===t)score+=9;
      if(u.race===0&&this.sim.tactics.length){
        const f=this.sim._field(this.team,'cross',t);
        if(f&&!f.spent.includes(t.id)){
          const first=f.angles[t.id]||[];
          if(first.some(a=>a.id!==u.id&&this.sim.tick-a.tick<=40&&a.dx*(u.x-t.x)+a.dy*(u.y-t.y)<=0))score+=6;
          else if(this.sim._flankReady(u,t))score+=2;
        }
      }
      if(d.basic.elemental && t.elementMarks?.[d.basic.element]?.hits===2)score+=2;
      if(d.basic.mental&&t.mindHits===2)score+=2;
      if(this.level>=2&&t.coil?.team===this.team&&!t.coil.done&&u.race===1&&
         (u.type==='vanguard'||u.type==='avatar')&&!this.sim.snakePoison(u,t)&&this.sim.visible(this.team,t.x,t.y))score+=5;
      // A visible commander can be interrupted before the second order.
      if(this.level>=2&&t.hero&&foe.advanced?.sidereal&&score>-12&&
          distance<=(this.sim.attackRange(u)+t.radius)**2&&this.sim.visible(u.team,t.x,t.y)&&
          this.sim.sidereals.some(f=>f.source===t.id&&!f.done&&f.until>this.sim.time))score+=4;
      const thorn=t.thorn;
      if(this.level>=2&&u.suture&&u.guardTime>0&&this.sim.time>=u.suture.ready&&isFighter(t)&&
         this.sim.visible(this.team,t.x,t.y)&&t.silenceTime<.5&&(t.hero||!t.cd))score+=3;
      if(t.feast?.team===this.team&&this.level>=2&&this.sim.time<t.feast.until&&
          this.sim.visible(this.team,t.x,t.y)&&hp(t)<.5)score+=3;
      if(u.rainbow&&this.level>=2){
        const hero=this.sim.get(u.rainbow.source);
        if(hero&&this.sim.visible(this.team,hero.x,hero.y)&&dist2(hero,u)<=u.rainbow.radius**2){
          if(t===hero)score+=6;
          else if(!t.hero&&isFighter(t))score-=5;
        }
      }
      if(thorn&&thorn.team===this.team&&!u.hero&&u.type!=='worker'&&
          this.sim.time>=thorn.ready&&this.sim.time<thorn.until&&this.sim.visible(this.team,t.x,t.y))
        score+=this.sim.thornSides(u,t,thorn).length*3;
      if(u.air&&u.race===0&&t.beaconTime)score+=4;
      if(d.attack==='b_titan'&&this.sim.eclipseCaster(t)&&score>-12&&
         this.sim.visible(u.team,t.x,t.y)&&distance<=(this.sim.attackRange(u)+t.radius+1e-9)**2&&
         t.silenceTime<.5&&!(t.biteUntil>this.sim.time))score+=4;
      if(d.attack==='verdict'&&hp(t)<.35)score+=3;
      if(this.level>=2&&this.sim.edicts.length&&!u.hero&&isFighter(u)&&score>-12&&
         distance<=(this.sim.attackRange(u)+t.radius)**2&&this.sim.visible(this.team,t.x,t.y)&&
         this.sim.edicts.some(f=>!f.done&&f.team===this.team&&f.primary===t.id&&
           f.targets.length<2&&!f.targets.some(v=>v.id===u.id)))score+=6;
      if(foe.skill?.kind==='heal'||foe.attack==='s_seeker')score+=2;
      // Break a visible life-steal line on a contested site. Never chase
      // a lantern beyond normal reach or waste fire on a reserved kill.
      if(this.level>=2&&this.conquest&&this.race===2&&d.range>=3&&foe.attack==='lantern'&&
         this.sim.visible(u.team,t.x,t.y)&&distance<=(this.sim.attackRange(u)+t.radius)**2&&score>-12)score+=3;
      if(this.level>=2&&this.sim.wakes.some(f=>f.ally===t.id)&&this.sim.visible(this.team,t.x,t.y))score+=3;
      if(d.range>2 && distance<6 && foe.range<=2)score+=1;
      const spread=d.splash||d.volley;
      if(spread){
        let hits=0;
        for(const v of this.enemies){
          if(v===t || (d.splash&&v.building) || dist2(t,v)>spread[0]**2 || !this.sim._canHit(u,v))continue;
          if(++hits>=(spread[2]||4))break;
        }
        score+=hits*spread[1]*2.2;
      }
      return score;
    }

    cast(enemies=this.enemies) {
      if(this.level>=2)return this.coordinatedCast(enemies);
      const {sim, team, level, army, workers, defs} = this;
      for (const u of [...army,...workers]) {
        if (u.hp <= 0 || u.silenceTime>0) continue;
        if (level === 0 && (sim.tick + u.id) % 5 !== 0) continue;
        if (level === 1 && (Math.floor(sim.tick/this.style.think) + u.id) % 2 === 0) continue;
        for (const action of u.hero ? (sim.setupBeforeUltimate(u)?['skill','advanced']:['advanced','skill']) : ['skill']) {
          if (action === 'advanced' ? u.advancedCd > 0 && !u.lotus : u.wake?sim.songDelay(u)>0:u.cd>0) continue;
          if (sim.winner!==null) return;
          if (this.useful(u, defs[u.type][action],enemies)) sim.command(team, {type:action, ids:[u.id]});
        }
      }
    }

    withdraw(units,seconds=11){
      if(!units.length) return;
      if(this.conquest && this.issue('fallback',units)){
        for(const u of units){
          this.conquest.orders.delete(u.id);
          this.retreating.set(u.id,this.sim.time+seconds+5);
        }
        return;
      }
      const shrine=this.race===2 && this.buildings.find(b=>b.type==='relic' && b.progress===1);
      const refuge=this.frontier && nearest(units[0],this.buildings.filter(d=>
        d.type==='depot' && d.progress===1 && !this.enemies.some(e=>dist2(d,e)<110)));
      const home=shrine?{x:shrine.x,y:shrine.y+2}:
        refuge && dist2(refuge,units[0])<dist2(this.home,units[0])?point(refuge):this.home;
      if(this.frontier)seconds=Math.max(seconds,Math.sqrt(dist2(home,units[0]))*.45);
      this.issue('move',units,home);
      for(const u of units){
        this.raiders.delete(u.id);this.flank.delete(u.id);
        this.retreating.set(u.id,this.sim.time+seconds);
      }
    }

    // One scout probes the near approaches. It returns on contact. Only the
    // vision granted by the simulation feeds the army-composition estimate.
    scout(){
      const {sim,level,army}=this;
      if(!level || sim.time<this.nextScout || this.nextWave===Infinity || (this.lesson && !this.wave)) return;
      if(this.scoutId){
        const u=sim.get(this.scoutId);
        if(u && !this.alarm && sim.time<this.scoutUntil && u.order.type!=='idle' &&
          !this.enemies.some(o=>dist2(o,u)<63)) return;
        if(u) this.withdraw([u],8);
        this.scoutId=null;this.nextScout=sim.time+75;
      }else if(!this.alarm && !this.raiders.size && army.length>=4 &&
        sim.time+14<this.nextWave && !this.assembly){
        const units=this.available().filter(u=>!u.hero && !u.focus && hp(u)>.8);
        const spare=level>=2&&sim.players[this.team].race===3&&army.filter(a=>a.type==='flyer'&&a.hp>0).length>=2&&
          units.find(a=>a.type==='flyer'&&a.level<4);
        const u=spare || units.find(u=>u.type==='seeker' && u.air) ||
          units.find(u=>u.type==='melee') || units[0];
        if(!u)return;
        this.scoutId=u.id;
        this.scoutUntil=sim.time+(this.frontier?Math.max(23,this.frontier.march+7):21);
        this.issue('move',[u],this.observation);
        this.status='探查敌情';
      }
    }

    available(){
      return this.army.filter(u=>u.hp>0 && !this.raiders.has(u.id) &&
        !this.retreating.has(u.id) && !this.frontier?.guards.has(u.id) && !this.flank.has(u.id) && this.scoutId!==u.id);
    }

    // Send a separate mobile detachment around the central crossing. Mines
    // are public map landmarks; workers must actually be seen to be targeted.
    raid(){
      const {sim,level,army,flank}=this;
      const aggressive=this.personality==='raid';
      const travel=this.frontier?.march || 0;
      if(this.nextWave===Infinity || (level<2 && !aggressive)) return;
      if(this.lesson && (this.wave<1 || sim.time<this.lesson.pressure+50))return;
      if(!flank.size){
        if(this.tutorial || this.alarm || this.assembly || sim.time<this.nextRaid ||
          army.length<(aggressive?7:14) || (!aggressive && !this.raiders.size)) return;
        const group=this.available().filter(u=>!u.hero && !u.focus &&
          (u.air || this.defs[u.type].speed>=2.45 || (aggressive && u.type==='melee')))
          .sort((a,b)=>Number(b.air)-Number(a.air)).slice(0,aggressive?3:2);
        if(group.length<2) return;
        for(const u of group)flank.add(u.id);
        this.raidPhase=0;
        this.raidGoal=this.frontier?.raidTarget() || this.mine;
        this.raidStart=sim.time;
        this.nextRaid=sim.time+(aggressive?49:86);
        this.issue('move',group,this.approach);
        this.status='迂回矿区';
        return;
      }
      const squad=army.filter(u=>flank.has(u.id));
      const age=sim.time-this.raidStart;
      const victims=this.enemies.filter(e=>e.hp>0 && e.type==='worker' &&
        squad.some(u=>dist2(e,u)<64));
      if(victims.length){
        const mark=nearest(squad[0],victims);
        this.issue('attack',squad.filter(u=>u.order.target!==mark.id && sim._canHit(u,mark)),{target:mark.id});
      }else if(age>45+travel || (this.alarm && this.defense>5)){
        this.withdraw(squad);
      }else if(this.raidPhase===0 && (age>14+travel*.4 || squad.some(u=>dist2(u,this.approach)<10))){
        this.raidPhase=1;
        this.issue('move',squad,this.raidGoal);
      }else if(this.raidPhase===1 && (age>28+travel*.75 || squad.some(u=>dist2(u,this.raidGoal)<10))){
        this.raidPhase=2;
        this.issue('attackMove',squad,this.raidGoal);
      }
    }

    // Micro never overrides an active retreat or a scouting order. Damaged
    // heroes are kept alive behind the line, not fed into another wave.
    focus() {
      const {sim,army,enemies,alarm,home,level}=this;
      const protect=this.personality==='hero';
      if((!level && !protect) || sim.time<this.nextFocus) return;
      this.nextFocus=sim.time+[3,2.5,1.35,.59][level];
      const assigned=new Map();
      const exposed=enemies.find(e=>e.type==='base'&&e.hp>0);
      const finish=exposed && (hp(exposed)<.34 || sim.time>290);
      for(const u of army){
        if(u.hp<=0 || u.id===this.scoutId || this.retreating.has(u.id) || this.flank.has(u.id)) continue;
        if(!finish && u.hero && hp(u)<(protect ? .46:level>=2 ? .34:.23) &&
          sim.time-u.lastHurt<1.7 && dist2(home,u)>30){
          this.withdraw([u],protect?17:11);
          continue;
        }
        const d=this.defs[u.type];
        const reach=u.skyUntil>sim.time?sim.attackRange(u,d):d.range;
        // Brace while the archers reload. Take the counterattack as soon
        // as Hold is primed, without leaving the line to chase a target.
        if(level===3 && reach>3 && u.attackCd>.4 && !this.raiders.has(u.id) &&
           u.order.type!=='move' && !sim.canCounter(u) &&
           enemies.some(t=>isFighter(t)&&dist2(u,t)<(reach+.2)**2 && sim._canHit(u,t))){
          if(u.order.type!=='hold')this.issue('hold',[u]);
          if(u.order.type==='hold' && sim.tick-u.order.start<42)continue;
        }
        const siege=Affinity.specialty(d,this.defs.base)>0;
        const hunter=['verdict','swarm','b_warden','g_avatar'].includes(d.attack);
        let mark=null,best=0;
        for(const v of enemies){
          if(v.hp<=0 || (v.air && (!d.antiAir||u.smokeUntil>sim.time)) || Affinity.immune(d.basic,Affinity.unit(v))) continue;
          const distance=dist2(u,v);
          if(distance>(reach+v.radius+(level===3?1.1:.7))**2) continue;
          let score=0;
          if(v.building){
            if((siege || finish) && v.type==='base') score=12;
            else if(siege && v.type==='tower') score=7;
          }else{
            if(alarm && v.air) score+=5;
            if(hunter && hp(v)<.5) score+=4;
            if(v.hero && protect) score+=5;
            if(level>=2){
              if(isFighter(v)) score+=2;
              if(v.hero || v.type==='mage' || v.type==='seeker') score+=d.attack==='b_titan'?6:2;
              if(d.attack==='b_titan'&&v.type==='sage'&&!v.hero)score+=6;
              score+=3*(1-hp(v))+(u.damage>=v.hp?5:0);
              score+=this.targetValue(u,v,d,assigned,distance);
              if(distance>(reach+v.radius)**2) score-=3;
            }
          }
          if(score>best){mark=v;best=score;}
        }
        if(mark && level>=2 && !mark.building && u.attackCd<.85){
          const hit=Affinity.amount(d.basic,Affinity.unit(mark),mark)*u.damage*(mark.guardTime?1-mark.guard:1);
          assigned.set(mark.id,(assigned.get(mark.id)||0)+hit);
        }
        if(mark && (u.focus!==mark.id || sim.canCounter(u)) && u.order.target!==mark.id)
          this.issue('attack',[u],{target:mark.id});
      }
    }

    prepareLine(){
      if(this.sim.time<this.nextBrace)return;
      this.nextBrace=this.sim.time+4;
      // Cover the first satellite as well as the capital when troops
      // are available. Withdraw the screen if a siege approaches.
      const post=nearest(this.home,this.buildings.filter(b=>b.type==='depot' && b.progress===1));
      const tower=nearest(this.goal,this.buildings.filter(b=>b.type==='tower'&&dist2(b,this.home)<64));
      if(!tower)return;
      const units=this.available().filter(u=>!u.focus && ['idle','hold'].includes(u.order.type));
      const cover=new Set(post && units.length>=12 && dist2(post,this.home)<625 ?
        units.slice().sort((a,c)=>dist2(post,a)-dist2(post,c)).slice(0,Math.floor(units.length/3)):[]);
      for(const u of units){
        if(cover.has(u)){
          if(dist2(u,post)>18)this.issue('attackMove',[u],point(post));
          else if(u.order.type!=='hold')this.issue('hold',[u]);
          continue;
        }
        const close=this.defs[u.type].range<=2;
        const offset=close?1.09:.64;
        const p={x:Math.round(this.home.x+(tower.x-this.home.x)*offset),
                 y:Math.round(this.home.y+(tower.y-this.home.y)*offset)};
        if(dist2(u,p)>10)this.issue('attackMove',[u],p);
        else if(u.order.type!=='hold')this.issue('hold',[u]);
      }
    }

    defend(){
      const {sim,army,home,alarm}=this;
      this.status='驰援主城';
      if(sim.time<this.lastAlarm+2) return;
      if(this.level===3 && this.defense<2.7 && this.defense<.38*power(army) && hp(this.base)>.8){
        const group=this.available().filter(u=>!alarm.air || this.defs[u.type].antiAir)
          .sort((a,b)=>dist2(a,alarm)-dist2(b,alarm)).slice(0,4);
        this.issue('attackMove',group.filter(u=>!u.focus),point(alarm));
        this.lastAlarm=sim.time;
        return;
      }
      this.assembly=null;
      const guards=this.available(),overrun=power(guards)<this.defense && hp(this.base)<.77;
      const intercept=army.filter(u=>!this.flank.has(u.id) && !this.retreating.has(u.id) &&
        (!this.raiders.has(u.id) || dist2(home,u)<225 ||
          overrun));
      const hit=intercept.filter(u=>(!alarm.air || this.defs[u.type].antiAir) && !u.focus);
      const braced=this.level===3 && dist2(home,alarm)>42 && this.defense>=3;
      this.issue('attackMove',hit.filter(u=>!braced || u.order.type!=='hold' || sim.canCounter(u)),point(alarm));
      for(const g of hit)this.raiders.delete(g.id);
      this.lastAlarm=sim.time;
    }

    // A small opening patrol gets one pass. Reinforcements stay home until
    // the next wave. The limits apply to aggression, never to home defence.
    openingColumn(units) {
      if(!this.lesson||this.wave>=2)return units;
      const column=[];
      let budget=this.lesson.budget[this.wave];
      for(const u of units){
        const d=this.defs[u.type];
        if(d.pop>budget || (this.wave===0 && (u.hero || d.tech || d.pop>2 || d.skill.kind==='shatter')))continue;
        column.push(u);budget-=d.pop;
      }
      return column;
    }

    patrol(units){
      if(!this.lesson||this.wave!==1||this.sim.time<this.recallAt)return;
      this.recallAt=Infinity;
      this.withdraw(units.filter(u=>this.raiders.has(u.id)),16);
    }

    dispatch() {
      const {sim,style,level,player,threat}=this;
      // Late classic games with a trickle of gold can send every replacement
      // alone into the same tower. Keep the survivors together while deliveries
      // continue. Defending, scouting and exhausted-mine orders remain available.
      if(level>=2&&!this.conquest&&!this.tutorial&&sim.time>=900&&this.workers.length<=5&&
         this.workers.length&&sim.time-this.nextWave<900&&sim.time-this.lastGoldAt<120&&
         this.army.length<7&&this.deposits.some(o=>o.kind===0&&o.amount>0)&&!this.raiders.size)return;
      const units=this.available();
      const mass=units.reduce((n,u)=>n+this.defs[u.type].pop,0);
      const desperate=(player.res[0]<this.defs.melee.cost[0] && (!this.workers.length ||
        !this.deposits.some(o=>o.kind===0 && o.amount>0)));
      const overdue=sim.time-this.nextWave;
      const allIn=sim.time>=358 || desperate || player.pop>=style.pop-1;
      if(!units.length || overdue<0) return;
      if(level>=2 && !this.wave && !desperate && this.nextWave>0 && (level===3?this.lastSiege===-Infinity:this.lastAlarm===-Infinity) &&
         !['rush','raid'].includes(this.personality) && sim.time<(level===3?216:168)+(this.frontier?.march||0)*.7 &&
         (level===3 || player.pop<style.pop-1) && !this.enemies.some(e=>e.type==='base' && hp(e)<.66)){
        this.status='巩固防线';
        return;
      }
      if(level>=2 && !desperate && !this.assembly && sim.time<330 && this.raiders.size===0 &&
        this.personality!=='rush' && this.threat.army>3 && sim.time-this.lastAlarm>12 &&
        power(units)<this.threat.army*1.04 && overdue<42)return;
      if(this.frontier && !level && !this.tutorial && sim.time>390 &&
          !desperate && mass<12 && overdue<this.frontier.march) return;
      // A depleted home mine is a reason to wait for a column, not to
      // sacrifice one reinforcement to the same tower every 25 seconds.
      if(sim.time>325 && !desperate && !this.raiders.size && mass<7 &&
        overdue<72 && player.pop<style.pop-1 && !this.tutorial) return;
      const minimum=style.mass*(this.personality==='rush' ? .68:1);
      const underpowered=mass<minimum || (level>=2 && power(units)<threat.army*.83);
      if(!allIn && underpowered && overdue<38) return;
      if(!this.assembly && level && !desperate){
        this.assembly={start:sim.time};
        this.status='集结主力';
        this.issue('attackMove',units,this.rally);
        return;
      }
      if(this.assembly){
        const duration=sim.time-this.assembly.start;
        if(duration<3 || (duration<8+(this.frontier?.march || 0)*.2 && units.filter(u=>dist2(u,this.rally)<25).length<units.length*.68)) return;
        this.assembly=null;
      }
      const column=this.openingColumn(units);
      if(!column.length)return;
      if(this.lesson && !this.wave)this.recallAt=sim.time+this.lesson.patrol+(this.frontier?.march||0)*.7;
      this.wave++;
      if(this.frontier)this.frontier.launch(column);
      else this.issue('attackMove',column,this.goal);
      for(const u of column)this.raiders.add(u.id);
      const relief=this.frontier && level && this.raiders.size>6;
      this.nextWave=sim.time+Math.max(24,style.interval-this.wave*5-(relief?12:0));
      this.status='推进敌城';
    }

    advance(){
      const {sim,raiders,level,army}=this;
      this.patrol(army);
      const column=army.filter(u=>raiders.has(u.id) && u.hp>0);
      const staging=this.frontier?.regroup(column);
      if(!column.length) return;
      if(level>=2 && sim.time<295 && this.regroups<2 && !this.alarm){
        const front=nearest(this.goal,column);
        const contacts=this.enemies.filter(v=>dist2(front,v)<67);
        if(dist2(front,this.home)>81 && contacts.length &&
          power(column)<power(contacts)*(level===3 ? .84:.67) &&
          !contacts.some(v=>v.type==='base' && hp(v)<.4)){
          this.regroups++;
          this.withdraw(column,12);
          this.nextWave=Math.max(this.nextWave,sim.time+16);
          this.status='收队重整';
          return;
        }
      }
      const idle=column.filter(u=>u.order.type==='idle' && !u.focus && !staging?.has(u.id));
      if(idle.length)this.issue('attackMove',idle,this.goal);
      const exposed=this.enemies.find(e=>e.type==='base');
      if(exposed && (sim.time>300 || hp(exposed)<.34)){
        const group=column.filter(u=>dist2(u,exposed)<=56 && u.order.target!==exposed.id && sim._canHit(u,exposed));
        this.issue('attack',group,{target:exposed.id});
      }
    }

    tactics() {
      if(this.conquest)return this.conquest.step();
      const {sim,army}=this;
      if(!this.tutorial) this.cast();
      for(const set of [this.raiders,this.flank]){
        for(const id of set) if(!sim.get(id)) set.delete(id);
      }
      for(const [id,until] of this.retreating)
        if(!sim.get(id) || sim.time>=until) this.retreating.delete(id);
      if(!army.length){this.status='重建军队';return;}
      this.status=this.assembly?'集结主力':this.raiders.size?'推进敌城':
        this.flank.size?'迂回矿区':this.scoutId?'探查敌情':'整军备战';
      this.frontier?.protect();
      this.scout();
      this.raid();
      if(this.alarm) this.defend();
      else{
        if(this.level===3 && !this.raiders.size && !this.assembly && !this.wave &&
           this.nextWave!==Infinity && this.personality!=='rush' && sim.time>65 && this.lastSiege===-Infinity){
          this.prepareLine();
        }
        if(this.level>=2 && !this.raiders.size && this.nextWave!==Infinity && sim.time-this.lastSiege<9 &&
          power(this.available())>Math.max(8,this.threat.army*1.3))this.nextWave=Math.min(this.nextWave,sim.time);
        this.dispatch();
      }
      this.advance();
      this.focus();
    }
  }
  globalThis.Bot = Bot;
})();
