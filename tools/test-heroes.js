// Browser review for the two offline entry points. Optional RTS_SCREEN_DIR
// stores the actual game artwork on the file system for visual inspection.
'use strict';
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const url=name=>pathToFileURL(path.join(__dirname,'..',name+'.html')).href;
const out=process.env.RTS_SCREEN_DIR;
(async()=>{
 const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'msedge',headless:true,timeout:12000});
 try{
  const page=await browser.newPage({viewport:{width:1110,height:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const snap=async(name,fullPage=false)=>{
    if(!out)return;
    fs.mkdirSync(out,{recursive:true});
    await page.screenshot({path:path.join(out,name+'.png'),fullPage});
  };
  await page.goto(url('九州·争鸣英雄谱'));
  assert.equal(await page.locator('.tile').count(),8);
  await snap('hero-elite',true);
  if(out)await page.locator('#cards').screenshot({path:path.join(out,'hero-comparison.png')});
  await page.locator('.tile').nth(3).click();
  await snap('hero-spell');
  await page.locator('#close').click();
  const count=await page.evaluate(()=>{
    const byId=id=>document.getElementById(id);
    const gallery=new Set(),models=new Set();
    const check=(ok,text)=>{if(!ok)throw Error(text)};
    for(let i=0;i<4;i++){
      document.querySelectorAll('nav button')[i+1].click();
      const tiles=[...document.querySelectorAll('.tile')];
      check(tiles.length===12,'missing tile');
      for(const tile of tiles){
        const d=Object.values(DATA.races[i].defs).find(d=>d.heroTitle===tile.querySelector('b').textContent);
        const cv=tile.querySelector('canvas'),c=cv.getContext('2d',{willReadFrequently:true});
        const pixels=c.getImageData(cv.width/2,0,cv.width/2,cv.height).data;
        let hash=0,opaque=0;
        for(let n=3;n<pixels.length;n+=4)if(pixels[n]>215){
          opaque++;hash=(hash*31+pixels[n-1]+n)|0
        }
        check(opaque>5000&&d?.advanced,'empty hero');
        models.add(hash);
        tile.click();
        check(byId('title').textContent.includes(d.heroTitle),'title');
        const detail=byId('detail').textContent;
        check(detail.includes(d.advanced.signature.desc)&&detail.includes(d.advanced.callDesc),'effect text');
        const stage=byId('stage'),ctx=stage.getContext('2d',{willReadFrequently:true});
        const sums=new Set();
        for(const t of [0,1190,1580,2070,2600]){
          byId('time').value=t;byId('time').dispatchEvent(new Event('input'));
          const data=ctx.getImageData(0,0,stage.width,stage.height).data;
          let total=0;
          for(let j=0;j<data.length;j+=332)total+=data[j];
          sums.add(total)
        }
        check(sums.size===5,'frozen preview');
        gallery.add(d.heroTitle);
        byId('close').click();
      }
      byId('team').click();
    }
    return [gallery.size,models.size];
  });
  assert.deepEqual(count,[48,48]);
  await page.setViewportSize({width:390,height:844});
  await page.locator('.tile').first().click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('dialog').scrollWidth<=innerWidth));
  await snap('hero-mobile');
  await page.setViewportSize({width:1366,height:768});
  await page.goto(url('九州·争鸣'));
  await page.locator('#codex').click();
  await page.locator('#factions button').nth(2).click();
  await page.locator('#roster button').nth(9).click();
  await page.locator('#exhibit button').nth(2).click();
  assert.ok((await page.locator('#entry').innerText()).includes('万莲明王'));
  await page.waitForTimeout(790);
  await snap('hero-codex');
  await page.goto(url('九州·争鸣')+'?battle');
  await page.evaluate(()=>{
    const draw=Scene.prototype.draw;
    Scene.prototype.draw=function(dt){window.match=this.m;return draw.call(this,dt)};
  });
  await page.locator('#go').click();
  await page.waitForFunction(()=>window.match?.sim.tick>4);
  await page.evaluate(()=>{
    const s=match.sim,base=s.entities.find(e=>e.team===0&&e.type==='base');
    const spot=s._site({x:base.x+5,y:base.y+5},'titan');
    const unit=s._spawn(0,'titan',spot,true);
    s._xp(unit,140);
    if(s.events.some(e=>e.id===unit.id&&e.cue==='promotable'))throw Error('Early promotion alert');
    s._xp(unit,140);unit.hp=5;match.ids=[unit.id];match.scene.center(unit);
    window.testHero=unit;
  });
  await page.waitForFunction(()=>document.getElementById('alerts').textContent.includes('按 I 晋升英雄并回满生命'));
  await page.keyboard.press('i');
  await page.locator('#appoint').click();
  await page.waitForFunction(()=>testHero.hero);
  assert(await page.evaluate(()=>testHero.hp===testHero.maxHp&&testHero.maxHp===796));
  await page.evaluate(()=>{
    const s=match.sim;
    window.victim=s._spawn(1,'melee',s._site({x:testHero.x+1,y:testHero.y},'melee'),true);
    victim.hp=victim.maxHp=2000;s._vision();
  });
  await page.keyboard.press('e');
  await page.waitForFunction(()=>testHero.advancedCd>0&&victim.breakTime>0);
  assert.ok((await page.locator('#info').innerText()).includes('擎天神将'));
  await page.waitForTimeout(260);
  await snap('hero-live');
  await page.goto(url('九州·争鸣兵种全鉴'));
  await page.waitForSelector('#detail [data-hero]');
  assert.ok(await page.evaluate(()=>document.querySelector('#detail [data-hero]').toDataURL().length>5000));
  assert.deepEqual(errors,[]);
  console.log('PASS: 48 heroes, 240 E frames, mobile layout, codex, promotion, live cast and armor break');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

