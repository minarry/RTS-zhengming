'use strict';
const {chromium}=require('playwright');
const path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
    const press=k=>page.keyboard.press(k);
    const shot=async name=>{
      if(process.env.RTS_SCREEN_DIR)await page.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,name+'.png')});
    };
    await page.goto(pathToFileURL(path.resolve(__dirname,'../Sixiang-Conquest.html')).href);
    await page.click('#codex');
    await page.click('[data-unit-type="melee"]');
    assert.match(await page.textContent('#entry'),/物理|精神|元素/);
    await press('Escape');
    await page.selectOption('#opponent','2');
    await page.click('#go');
    await press('F2');
    await page.locator('.job.skill').click({button:'right'});
    assert.equal(await page.textContent('.job.skill .mode'),'自动');
    await press('f');
    assert.equal(await page.textContent('.job.advanced .mode'),'自动');
    await press('d');
    assert.equal(await page.textContent('.job.skill .mode'),'手动');
    await shot('auto');
    await page.click('#matchups');
    await page.selectOption('#duelA','melee');
    await page.selectOption('#duelB','flyer');
    assert.match(await page.textContent('#comparison article:first-child'),/无法对空/);
    await page.click('#alternatives button');
    assert.doesNotMatch(await page.textContent('#comparison article:first-child'),/无法对空/);
    await page.selectOption('#duelA','mage');
    for(const target of ['base','sage']){
      await page.selectOption('#duelB',target);
      assert.match(await page.textContent('#comparison article:first-child'),/目标免疫精神/);
      assert.doesNotMatch(await page.textContent('#alternatives'),/精神/);
    }
    await page.selectOption('#duelA','vanguard');
    await page.selectOption('#duelB','melee');
    assert.match(await page.textContent('#comparison article:first-child'),/物理 42 \+ 精神 16/);
    await page.selectOption('#duelA','seeker');
    await page.selectOption('#duelB','sage');
    const skill=page.locator('#comparison article:first-child .split').last();
    assert.equal(await skill.locator('s').textContent(),'精神 18');
    assert.equal(await skill.locator('strong').textContent(),'约 48 · 金 +1');
    await page.selectOption('#duelB','heavy');
    assert.equal(await skill.locator('strong').textContent(),'约 48 · 金 +1 · 精神 +1');
    await page.selectOption('#duelB','titan');
    assert.equal(await skill.locator('strong').textContent(),'约 64 · 金 +1 · 精神 +1');
    await page.selectOption('#duelB','melee');
    assert.equal(await skill.locator('strong').textContent(),'约 51 · 同属性免叠 · 精神 +1');
    assert.match(await page.textContent('#comparison article:first-child'),/同属性免叠/);
    await page.selectOption('#duelB','flyer');
    assert.match(await page.textContent('#comparison article:first-child'),/金 \+1/);
    assert.doesNotMatch(await page.textContent('#duel'),/相生|相克/);
    for(const [width,height] of [[1366,768],[960,600],[1920,1080]]){
      await page.setViewportSize({width,height});
      await shot('duel'+width);
      assert(await page.locator('#panel').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    }
    await press('k');
    assert(await page.isHidden('#duel'));
    await press('k');
    assert(await page.isVisible('#duel'));
    await press('Escape');
    await press('F1');
    assert(await page.isVisible('.job.build'));
    await press('Space');
    assert(await page.isVisible('.job.fortify'));
    assert.deepEqual(errors,[]);
    console.log('Affinity panel, codex, right click, hotkeys and unit orders passed');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
