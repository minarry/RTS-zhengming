// Shared legal orders for the simulation and the packaged browser regression.
(() => {
'use strict';
const alive=u=>u.hp>0;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function play(game,act,limit=game.m.deadline+2){
  const {s,m}=game;
  while(s.winner===null&&s.time<limit){
    act?.(game);
    s.step();
    m.step();
  }
}
function order(s,group,type,p={},what){
  const ids=group.filter(alive).map(u=>u.id);
  const error=s.command(0,{type,ids,x:p.x,y:p.y,target:p.id,what});
  if(error)throw Error(type+' '+error);
}

// Only issue player orders and the escort toggle. Keep tactical state off the simulation.
function tactics(game){
  const {s,m}=game,party=m.party.filter(alive),goal=m.focus;
  if(!party.length)return;
  if(!s.tick){
    order(s,party,'autocast',{},'qOn');
    order(s,party,'autocast',{},'eOn');
    if(m.cart&&!m.follow)m.follow=true;
    if(!s.promoteError(m.hero))order(s,[m.hero],'promote');
    if(m.hero.hero)order(s,[m.hero],'talent',{},'ward');
    if(m.kind==='rescue')order(s,party.filter(u=>u.type==='melee'),'autocast',{},'qOff');
  }
  // Clear the second wave's line of approach after splitting the moon shot.
  if(m.kind==='moon'&&m.bonus&&m.wave>=2&&!game.retreat&&alive(m.hero)){
    order(s,[m.hero],'move',m.center);game.retreat=true;
  }
  // Lead with the chain guard to draw the first hit. Sending the entire
  // formation first lets the faster swarm take every hit instead.
  if(m.kind==='rescue'&&s.tick<20){
    if(!s.tick)order(s,[m.hero],'attackMove',goal);
    return;
  }
  // A stationary guard at the depot cannot reach a back-line bombardment.
  // Intercept the nearest visible attacker and regroup between the waves.
  if(m.kind==='last'&&m.onDuty){
    if(!(s.tick%25)){
      const enemy=m.enemy.filter(e=>alive(e)&&s.visible(0,e.x,e.y))
        .sort((a,b)=>distance(a,m.depot)-distance(b,m.depot))[0];
      if(!enemy)order(s,party,'attackMove',m.depot);
      else {
        const ready=party.filter(u=>(u!==m.hero||u.hp>=u.maxHp*.35)&&s._canHit(u,enemy));
        if(ready.length)order(s,ready,'attack',enemy);
        if(alive(m.hero)&&m.hero.hp<m.hero.maxHp*.35)order(s,[m.hero],'move',m.start);
      }
    }
    return;
  }
  if(m.kind==='bridge'){
    if(m.anchor.owner===0&&!game.held){
      order(s,party,'hold');
      game.held=true;
    }else if(!m.bonus&&party.some(u=>s.canCounter(u)))order(s,party,'attackMove',goal);
  }
  if(s.tick%5)return;
  // Pull the newly rescued ally to safety. Save the drain for an actual injury.
  if(m.rescued&&!game.saved){
    order(s,[m.rescued],'move',m.start);
    game.saved=true;
  }
  if(m.kind==='rescue')for(const u of party){
    if(u.type==='melee'&&!u.cd&&u.hp<u.maxHp&&m.enemy.some(e=>alive(e)&&distance(e,u)<DATA.races[u.race].defs[u.type].skill.radius))
      order(s,[u],'skill');
  }
  if(m.kind==='ferry'&&!m.bonus)for(const u of party){
    if(u.type==='seeker'&&!u.cd&&party.some(e=>e.hp<e.maxHp&&distance(e,u)<DATA.races[u.race].defs[u.type].skill.radius))
      order(s,[u],'skill');
  }
  if(!game.retreat&&alive(m.hero)&&m.hero.hp<m.hero.maxHp*.5){
    order(s,[m.hero],'move',m.start);
    game.retreat=true;
  }
  if(s.tick%20)return;
  if(m.kind==='split'&&m.anchor.owner===0){
    const defenders=party.filter(u=>distance(u,m.anchor)<3.4);
    if(defenders.length>=5)order(s,defenders.slice(3),'attackMove',goal);
    return;
  }
  if(goal!==game.lastGoal||(m.cart&&!(s.tick%120))){
    game.lastGoal=goal;
    const focusFire=(goal.team===1||goal.wild)&&!goal.building;
    order(s,party,focusFire?'attack':'attackMove',goal);
  }
}

// Deliberately overextend the commander for a one-star replay.
function basic(s,m){
  // Overextend with automatic protection disabled, as in the original replay.
  s.command(0,{type:'autocast',ids:m.party.map(u=>u.id),what:'qOff'});
  order(s,m.party.slice(1),'attackMove',m.focus);
  order(s,[m.hero],'move',m.lane(2));
}
const player={alive,distance,play,order,tactics,basic};
if(typeof module!=='undefined'&&module.exports)module.exports=player;
else globalThis.MissionPlayer=player;
})();

