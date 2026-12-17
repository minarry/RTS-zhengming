// Chrome acceptance test for the standalone build. Uses a funded fixture for
// research, but uses real clicks and the regular simulation for all upgrades.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.resolve(__dirname,'../Sixiang-Conquest.html'),'utf8');
(async()=>{
 const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true,timeout:12000});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  page.setDefaultTimeout(5000);
  const faults=[];
  page.on('pageerror',e=>{faults.push(e.message);console.error(e.stack?.slice(0,420))});
  await page.setContent(html);
  await page.evaluate(()=>{
    const draw=Scene.prototype.draw;
    Scene.prototype.draw=function(dt){window.match=this.m;return draw.call(this,dt)};
  });
  const click=sel=>page.locator(sel).first().click();
  const key=k=>page.keyboard.press(k);
  const shot=async name=>{
    if(process.env.RTS_SCREEN_DIR)await page.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,name+'.png')});
  };
  const fits=async sel=>assert(await page.locator(sel).evaluate(e=>{
    const rect=e.getBoundingClientRect();
    return rect.top>=0&&rect.bottom<=innerHeight+.5&&rect.right<=innerWidth+.5&&rect.left>=0&&(e.id==='setup'||e.scrollWidth<=e.clientWidth+2);
  }),'clipped: '+sel);
  await page.selectOption('#ruleset','classic');
  await page.selectOption('#difficulty','3');
  await page.selectOption('#personality','hero');
  await page.selectOption('#opponent','1');
  await page.selectOption('#maps','0');
  await fits('#setup');await shot('start');
  await click('#pvp');assert(!await page.locator('#attitude').isVisible());await click('#pve');
  await click('#codex');
  for(let i=1;i<=4;i++){
    await click('#factions button:nth-child('+i+')');
    assert.equal(await page.locator('#roster button').count(),23);
    await click('#roster [data-unit-type="avatar"]');
    await click('#exhibit button:last-child');
    if(i===1)await shot('unit');
    await click('#atlasPaths');
    await fits('#panel');
    if(i===1)await shot('atlas');
    await click('#techAtlas [data-route]');
    assert(await page.locator('#entry').isVisible());
  }
  await key('Escape');await click('#go');
  assert.equal(await page.evaluate(()=>match.bot.personality),'hero');
  await key('F1');
  await fits('#orders');await shot('worker');
  assert.equal(await page.locator('#orders .job').count(),16);
  await key('F4');
  await fits('#panel');await shot('council');
  await click('#cAtlas');assert(await page.locator('#techAtlas').isVisible());
  assert.match(await page.locator('.ttLegend').innerText(),/本局进度/);
  await click('[data-tech=avatar]');
  assert.match(await page.locator('.ttInfo').innerText(),/本局待付/);
  assert.match(await page.locator('.ttInfo').innerText(),/尚缺/);
  await click('#factions .race1');
  assert.doesNotMatch(await page.locator('#techAtlas').innerText(),/本局待付|本局进度|尚缺/);
  await click('#factions .race0');
  await key('Escape');
  await click('[data-order="forge"]');
  assert(await page.locator('#buildhint').isVisible());
  assert.equal(await page.evaluate(()=>match.action.what),'temple');
  // Place the first prerequisite on a valid, visible tile via real pointer input.
  const point=await page.evaluate(()=>{
    const s=match.scene;
    for(let y=0;y<match.sim.map.h;y++)for(let x=0;x<match.sim.map.w;x++){
      const p=s.screen({x,y});
      if(p.y<s.top+60||p.y>s.h-s.bottom-100||p.x<70||p.x>s.w-70)continue;
      if(match.sim.canBuild(0,'temple',x,y))return p;
    }
  });
  assert(point);await page.mouse.click(point.x,point.y);
  assert(await page.evaluate(()=>match.sim.entities.some(e=>e.type==='temple'&&e.team===0)));
  const step=seconds=>page.evaluate(seconds=>{
    for(let i=0;i<seconds*20;i++)match.sim.step();
  },seconds);
  await page.evaluate(()=>{
    const g=match;
    g.bot.step=()=>{};g.p.res=[9000,9000,9000];
    for(const t of ['roost','relic','forge','shrine','house','house']){
      const site=g.sim._site(g.sim.map.spawns[0],t);
      g.sim._spawn(0,t,site,true);
    }
  });
  await key('Space');await key('u');
  assert.equal(await page.evaluate(()=>match.sim.get(match.p.base).queue[0].type),'upgrade');
  await key('x');await key('F4');await click('#cityUp');await step(55);
  assert.equal(await page.evaluate(()=>match.p.tier),2);
  const choose=async k=>{await key('F4');await click('[data-order="'+k+'"]')};
  await choose('forge');
  await page.waitForFunction(()=>match.sim.get(match.ids[0]).queue[0]?.type==='research');
  await key('x');
  assert.equal(await page.evaluate(()=>match.sim.get(match.ids[0]).queue.length),0);
  await key('d');await choose('shrine');await step(20);
  assert.deepEqual(await page.evaluate(()=>match.p.tech),{forge:1,shrine:1});
  await key('w');assert.equal(await page.evaluate(()=>match.sim.get(match.ids[0]).queue.length),0);
  await key('Control+2');await key('Space');await key('u');await step(46);await key('2');
  assert.equal(await page.evaluate(()=>match.p.tier),3);
  await key('w');await step(28);
  assert(await page.evaluate(()=>match.sim.entities.some(e=>e.team===0&&e.type==='avatar')));
  await choose('forge');await click('#decline');
  await key('d');await click('#commit');await step(24);
  assert.deepEqual(await page.evaluate(()=>match.p.tech),{forge:2,shrine:1});
  await key('w');await step(27);
  assert(await page.evaluate(()=>match.sim.entities.some(e=>e.team===0&&e.type==='titan')));
  // The opponent's unseen school should not leak through the research panel.
  await page.evaluate(()=>{
    const g=match;
    g.sim._spawn(1,'shrine',g.sim._site(g.sim.map.spawns[1],'shrine'),true);
  });
  await page.waitForFunction(()=>match.sim.tick%8===0 || match.sim.tick%8===1);
  await key('F4');assert.equal(await page.locator('.cLevel.blocked').count(),1);
  assert(!(await page.locator('#cIntel').textContent()).includes('祖骨山'));
  await click('#cAtlas');await click('[data-tech=shrine2]');
  assert.match(await page.locator('.ttWarning').innerText(),/本局锁定/);
  await click('[data-mode=compare]');
  assert.equal(await page.locator('.study.learned').count(),3);
  assert.equal(await page.locator('.study.barred').count(),1);
  await key('Escape');
  await key('F4');
  await page.evaluate(()=>{
    const g=match;
    g.sim._spawn(1,'seeker',g.sim._site(g.sim.map.spawns[0],'seeker'));
  });
  await page.waitForFunction(()=>match.sightings.shrine);
  await key('F4');
  assert((await page.locator('#cIntel').textContent()).includes('鸣砂蝎'));
  await shot('mastery');
  await key('F4');await key('Escape');await click('#quit');
  await click('.lastSkip');
  await click('[data-review="log:1"]');
  assert.equal(await page.locator('.rvLog li').filter({hasText:'研习完成'}).count(),3);
  await click('#leave');
  for(const [width,height] of [[960,600],[1920,1080]]){
    await page.setViewportSize({width,height});await fits('#setup');
    await click('#codex');await click('#atlasPaths');await fits('#panel');await shot('atlas'+width);
    await key('Escape');await click('#go');await key('F1');await fits('#orders');await shot('worker'+width);
    await key('F4');await fits('#panel');await shot('council'+width);
    await key('F4');await key('Escape');await click('#quit');await click('#leave');
  }
  assert.deepEqual(faults,[]);
  console.log('PASS: settings, codex links, research panel, construction, cancel/research, both elites, exclusive mastery, 3 viewport sizes');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

