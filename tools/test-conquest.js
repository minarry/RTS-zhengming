// End-to-end offline interaction. Accelerate time and set up XP/HP only in
// the private browser fixture. All commands come from the actual controls.
'use strict';
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true,timeout:12000});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  page.setDefaultTimeout(5600);
  const faults=[];
  page.on('pageerror',e=>{faults.push(e.message);if(faults.length<4)console.error(e.stack?.slice(0,500))});
  const click=sel=>page.locator(sel).first().click(),key=k=>page.keyboard.press(k);
  const shot=async name=>{
    if(process.env.RTS_SCREEN_DIR)await page.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,name+'.png')});
  };
  const fit=async tag=>{
    const extra=await page.locator('#panel').evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
    if(extra.some(e=>e>1))console.log('Panel',tag,extra);
    assert.equal(extra[0],0);
  };
  await page.goto(pathToFileURL(path.resolve(__dirname,'../Sixiang-Conquest.html')).href);
  assert.equal(await page.inputValue('#ruleset'),'conquest');
  assert.equal(await page.inputValue('#difficulty'),'0');
  assert.equal(await page.inputValue('#personality'),'auto');
  for(const [value,name] of await page.locator('#personality option').evaluateAll(options=>options.map(o=>[o.value,o.text.split(' · ')[0]]))){
    await page.selectOption('#personality',value);
    assert.equal(await page.textContent('#mindName'),name);
    assert.equal(await page.evaluate(()=>UI.config().personality),value);
  }
  await page.selectOption('#personality','auto');
  const preview=await page.textContent('#fieldLine');
  await click('#pvp');
  assert(!await page.isVisible('#attitude') && !await page.isVisible('#diff'));
  assert(await page.isVisible('#join'));
  await click('#ruleClassic');
  assert.equal(await page.getAttribute('#ruleClassic','aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>UI.config().conquest),false);
  assert.notEqual(await page.textContent('#fieldLine'),preview);
  await click('#ruleBook');assert.match(await page.textContent('#panel'),/经典 · 破城/);await click('#rulesOK');
  await click('#pve');
  assert.equal(await page.inputValue('#difficulty'),'0');
  assert.equal(await page.inputValue('#ruleset'),'classic');
  await click('#ruleConquest');
  assert.equal(await page.getAttribute('#ruleClassic','aria-pressed'),'false');
  assert.equal(await page.getAttribute('#ruleConquest','aria-pressed'),'true');
  assert.equal(await page.textContent('#fieldLine'),preview);
  assert.equal(await page.evaluate(()=>UI.config().conquest),true);
  await page.evaluate(()=>{
    const draw=Scene.prototype.draw;
    Scene.prototype.draw=function(dt){window.match=this.m;return draw.call(this,dt)};
    window.advanceTo=sec=>{
      const g=window.match,sim=g.sim;
      while(sim.time<sec&&sim.winner===null)sim.step();
      g.scene.draw(0);
    };
  });
  for(const [width,height] of [[960,600],[1920,1080],[1366,768]]){
    await page.setViewportSize({width,height});
    const box=await page.locator('#setup').boundingBox();
    assert(box.y>=0&&box.y+box.height<=height+.5,'clipped main menu');
    await shot('v5home'+width);
    await click('#ruleBook');await fit('guide'+width);await shot('v5rules'+width);
    await click('#rulesOK');await click('#fieldCard');
    await click('[data-land="6"]');await fit('sites'+width);await shot('v5pick'+width);
    assert.equal(await page.locator('[data-obj]').count()>=6,true);
    await click('#chartLand');await click('#chartObjectives');await click('[data-land="0"]');
    await click('#applyField');
  }
  await page.selectOption('#opponent','2');
  await page.getByLabel('战争迷雾').evaluate(el=>el.checked=false);
  await click('#go');
  await page.waitForFunction(()=>window.match?.sim.tick>4);
  assert.equal(await page.evaluate(()=>match.bot.difficulty),0);
  await page.evaluate(()=>{match.bot.step=()=>{}});
  await shot('v5start');
  await click('#warClock');assert(await page.evaluate(()=>match.paused));await key('Escape');
  await key('Space');await key('d');
  assert(await page.evaluate(()=>match.sim.war.shield[0]>match.sim.time));
  await page.waitForTimeout(250);await shot('v5fort');
  await key('F2');await key('Tab');
  await click('[data-assault="site0"]');await shot('v5live');
  assert.equal(await page.evaluate(()=>match.sim.get(match.ids[0]).order.type),'attackMove');
  await key('Tab');await click('[data-site="0"]');
  await page.evaluate(()=>advanceTo(45));
  await page.waitForTimeout(250);await shot('v5altar');
  assert.equal(await page.evaluate(()=>match.sim.war.sites[0].owner),0);
  await page.evaluate(()=>{
    const s=match.sim,u=s.get(match.ids[0]);
    s._xp(u,280);u.hp=u.maxHp*.4;
  });
  await key('i');await click('#holdSeat');
  assert.equal(await page.evaluate(()=>match.p.heroes),0);
  await key('i');await shot('promotion');await click('#appoint');
  assert.equal(await page.evaluate(()=>match.p.heroes),1);
  await click('#learnTalent');await shot('v5skills');
  await click('[data-talent="banner"]');
  assert.equal(await page.evaluate(()=>match.sim.get(match.ids[0]).talent),'banner');
  assert(await page.evaluate(()=>{
    const u=match.sim.get(match.ids[0]),full=u.hp===u.maxHp;
    u.hp=u.maxHp*.4;
    return full;
  }));
  await key('r');
  assert.equal(await page.evaluate(()=>match.sim.get(match.ids[0]).order.type),'move');
  await page.evaluate(()=>{
    const s=match.sim;
    match.p.tier=3;
    const first=s.get(match.ids[0]);
    for(const t of ['vanguard','mage']){
      const u=s._spawn(0,t,{x:first.x+1,y:first.y},true);
      s._xp(u,280);if(s.command(0,{type:'promote',ids:[u.id]}))throw Error('Invalid field promotion');
    }
  });
  await key('l');await click('#learnAll');
  assert.equal(await page.locator('.heroStrip .chosen').count(),2);
  await page.locator('[data-learn]').first().click({modifiers:['Shift']});
  assert.equal(await page.locator('.heroStrip .chosen').count(),1);
  await click('#learnSame');await click('#learnAll');await shot('v5multi');
  await click('[data-talent="ward"]');
  assert.equal(await page.evaluate(()=>match.sim.entities.filter(e=>e.team===0&&e.talent==='ward').length),2);
  assert.equal(await page.evaluate(()=>match.sim.get(match.ids[0]).talent),'banner');
  // One death fills the third slot with an individual cooldown. Check the
  // live appointment controls both before and after 30 seconds of game time.
  const ids=await page.evaluate(()=>{
    const s=match.sim,hero=s.entities.find(u=>u.team===0&&u.type==='mage'&&u.hero);
    const spawn=type=>{const u=s._spawn(0,type,{x:hero.x,y:hero.y},true);s._xp(u,280);return u.id};
    const result=[spawn('mage'),spawn('worker')];
    s._damage(s.get(s.players[1].base),hero,9999);
    s._cleanup();
    return result;
  });
  await key('i');
  assert.match(await page.textContent('#heroSlots'),/在场 2 \/ 3.*冷却/);
  assert.match(await page.textContent('#heroHistory'),/阵亡/);
  await click('[data-appoint="'+ids[1]+'"]');
  assert(await page.isDisabled('#appoint'));
  assert.match(await page.textContent('#appointmentInfo'),/冷却中/);
  await shot('heroCooldown');await click('#holdSeat');
  await page.evaluate(()=>advanceTo(match.sim.time+30));
  await key('i');await click('[data-appoint="'+ids[0]+'"]');
  assert(await page.isDisabled('#appoint'));
  assert.match(await page.textContent('#appointmentInfo'),/该兵种/);
  await click('[data-appoint="'+ids[1]+'"]');
  assert(await page.isEnabled('#appoint'));
  await click('#appoint');
  assert.deepEqual(await page.evaluate(()=>[match.p.heroes,match.p.promoted.length]),[3,4]);
  await page.evaluate(()=>{advanceTo(120);match.scene.center({x:34,y:22})});
  await page.waitForTimeout(280);await shot('v5river');
  assert.equal(await page.evaluate(()=>match.sim.war.revision),1);
  await page.evaluate(()=>{advanceTo(241);match.scene.center(match.sim.war.layout.boss)});
  await page.waitForTimeout(300);
  const p=await page.evaluate(()=>match.scene.screen(match.sim.war.layout.boss));
  await page.mouse.click(p.x,p.y-28);
  await page.waitForTimeout(220);await shot('v5boss');
  assert.match(await page.textContent('#info'),/玄渊蛟/);
  await key('F2');await page.mouse.click(p.x,p.y-28,{button:'right'});
  assert(await page.evaluate(()=>match.ids.some(id=>match.sim.get(id).order.type==='attack')));
  await page.evaluate(()=>{
    const s=match.sim;
    for(const p of s.war.sites){p.owner=0;p.claim=-1;p.work=p.progress=0}
    s.war.score[0]=539;
  });
  await page.waitForSelector('#leave');await shot('v5win');
  assert.match(await page.textContent('#panel'),/威望获胜/);
  await click('#leave');await click('#ruleClassic');await click('#go');
  assert.equal(await page.isVisible('#warHUD'),false);
  await key('Escape');await click('#quit');await click('#leave');
  await click('#ruleConquest');
  for(const map of [5,6]){
    await page.selectOption('#maps',String(map));await click('#go');
    await page.waitForFunction(()=>match?.sim.war&&match.sim.tick>2);
    await page.evaluate(()=>{
      match.bot.step=()=>{};
      advanceTo(122);
      const s=match.sim;
      match.scene.center(s.war.layout.falls[0]||s.war.layout.passages[0]);
    });
    await page.waitForTimeout(330);await shot('v5event'+map);
    await key('Tab');await shot('v5overlay'+map);
    await key('Tab');await key('Escape');await click('#quit');await click('#leave');
  }
  // This camp-respawn scenario needs two Normal bots, regardless of menu defaults.
  await page.selectOption('#difficulty','1');
  // Advance ticks in batches and render regular snapshots of the real scene.
  await page.selectOption('#maps','0');await page.check('#fog');await click('#go');
  await page.waitForFunction(()=>match?.sim.war&&match.sim.tick>2&&!match.ended);
  assert.equal(await page.evaluate(()=>match.bot.difficulty),1);
  const report=await page.evaluate(()=>{
    const g=match,s=g.sim,b=new Bot(s,0,1,'auto');
    let birds=0,frames=0;
    while(s.winner===null&&s.time<1500){
      b.step();g.bot.step();s.step();
      if(s.tick%100===0){
        g.scene.center(s.war.sites[0]);g.scene.draw(0);
        birds=Math.max(birds,s.war.camps.filter(p=>p.kind===1&&p.lives===2).length);
        frames++;
      }
    }
    return {winner:s.winner,frames,birds,seconds:s.time,score:s.war.score};
  });
  assert.notEqual(report.winner,null);assert.ok(report.birds>0);
  await page.waitForSelector('#leave');
  assert.match(await page.textContent('#panel'),/战场时间线/);
  console.log('Full browser skirmish',report);
  assert.deepEqual(faults,[]);
  console.log('PASS Conquest rules, 3 viewports, real capture order, talent, withdrawal, fortification, wild selection and attack, all large events, score victory, mode change');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
