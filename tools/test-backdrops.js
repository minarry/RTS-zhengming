// Check the source menu and the offline build, or pass specific entry files.
// Set RTS_SCREEN_DIR to keep screenshots for the visual review.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const root = path.resolve(__dirname,'..');
const scenes = ['cover','cover-sky','beast','beast-marsh','spirit','spirit-stars','ghost','ghost-ferry'];
const titles = ['天衡王朝','大荒兽庭','昆仑悬圃','酆都夜市'];
const out = process.env.RTS_SCREEN_DIR;
async function run() {
  const browser = await chromium.launch({channel:process.env.RTS_BROWSER || 'chrome',headless:true,timeout:12000});
  try {
    const page = await browser.newPage({viewport:{width:1366,height:768}});
    page.setDefaultTimeout(5000);
    const faults = [];
    page.on('pageerror',e=>faults.push(e.message));
    const files = process.argv.length > 2 ? process.argv.slice(2) : ['index.html','九州·争鸣.html'];
    for (const file of files) {
      const standalone = path.basename(file) !== 'index.html';
      await page.setViewportSize({width:1366,height:768});
      await page.goto(pathToFileURL(path.resolve(root,file)).href);
      assert.equal(await page.title(),'九州·争鸣');
      const logo=page.locator('#logo img');
      assert.equal(await logo.getAttribute('alt'),'九州·争鸣');
      assert.ok(await logo.evaluate(async el=>{await el.decode();return el.naturalWidth>0 && el.naturalHeight>0}));
      const crests = page.locator('#crests button');
      const art = page.locator('#artscape i');
      assert.equal(await crests.count(),titles.length);
      assert.equal(await page.locator('#schoolArt,#artForge,#artShrine,#sceneCaption').count(),0);
      assert.equal(await art.count(),scenes.length);
      const active = async i=>{
        const race=Math.floor(i/2);
        assert.equal(await page.locator('#artscape i.active').count(),1);
        assert.ok(await art.nth(i).evaluate(el=>el.classList.contains('active')),'Expected '+scenes[i]);
        assert.equal(await page.locator('#raceTitle').textContent(),titles[race]);
        assert.equal(await page.locator('#crests button[aria-pressed="true"]').count(),1);
        assert.equal(await crests.nth(race).getAttribute('aria-pressed'),'true');
      };
      await page.selectOption('#opponent','1'); // fixed opponent for comparing game configuration
      const sizes = standalone || files.length===1 ? [[1366,768],[960,600],[720,480],[1024,768],[2560,1080],[390,844]] : [[1366,768]];
      for (const [width,height] of sizes) {
        await page.setViewportSize({width,height});
        const reduced = width !== 1366;
        await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
        const rect=id=>page.locator('#'+id).boundingBox();
        const [hub,tactic,rules,mode,config]=await Promise.all(['chronicleOpen','attitude','ruleLabel','pve','config'].map(rect));
        assert.ok(hub.y<mode.y && hub.width>1.8*mode.width,'Missing prominent learning entry');
        assert.ok(tactic.width<=config.width/2 && rules.height>2*tactic.height,'Rule cards or tactic layout changed');
        const contact=page.getByRole('button',{name:'联系我们'});
        const dialog=page.getByRole('dialog',{name:'联系我们'});
        await contact.click();
        assert.match(await dialog.innerText(),/开发者\s*乌鸦快跑/);
        const repo='https://github.com/minarry/RTS-zhengming';
        const link=dialog.getByRole('link',{name:repo});
        assert.equal(await link.getAttribute('href'),repo);
        assert.equal(await link.getAttribute('target'),'_blank');
        assert.ok(await dialog.evaluate(el=>el.scrollWidth===el.clientWidth));
        await page.keyboard.press('Escape');
        assert.ok(await contact.evaluate(el=>el===document.activeElement));
        await contact.click();
        await dialog.getByRole('button',{name:'关闭'}).click();
        assert.ok(await dialog.isHidden());
        let before;
        for (const [i,name] of scenes.entries()) {
          // Human is already selected. A click on the current crest changes
          // the painting, whereas the first click on another crest selects it.
          const race=Math.floor(i/2);
          if (i) await crests.nth(race).click();
          if (i%2===0) {
            assert.equal(await page.evaluate(()=>UI.config().races[0]),race);
            before=await page.evaluate(()=>JSON.stringify(UI.config()));
          }
          await page.mouse.move(2,2);
          await active(i);
          await page.waitForFunction(idx=>[...document.querySelectorAll('#artscape i')].every(
            (el,n)=>Number(getComputedStyle(el).opacity)===Number(n===idx)),i);
          assert.ok(await art.nth(i).evaluate(el=>getComputedStyle(el).backgroundImage.includes('url(')),
            'Missing painting for '+name+' at '+width+'x'+height);
          assert.ok(await page.evaluate(()=>JSON.stringify(UI.config()))===before,'Changing a painting changed match settings');
          const bounds=await page.locator('#setup').boundingBox();
          if(width>height) assert.ok(bounds.y>=0 && bounds.y+bounds.height<=height+1,'Menu cut off at '+width+'x'+height);
          if (width === 1366) {
            const url = standalone ? 'data:image/webp;base64,'+fs.readFileSync(path.join(root,'assets',name+'.webp')).toString('base64')
              : pathToFileURL(path.join(root,'assets',name+'.webp')).href;
            const decoded = await art.nth(i).evaluate(async (el,src)=>{
              if (!getComputedStyle(el).backgroundImage.includes(src)) return false;
              const img = new Image();
              img.src=src;
              await img.decode();
              return img.naturalWidth>=1600 && img.naturalHeight>=900;
            },url);
            assert.ok(decoded,'Backdrop should match '+name+' and decode at full resolution');
          }
          if (out && standalone) await page.screenshot({path:path.join(out,name+'-'+width+'.png')});
        }
        // All races are now on their second painting. Returning to the menu
        // must not trigger a second crest click or reset the selected scene.
        if (width===1366) {
          await page.click('#chronicleOpen');
          await page.click('[data-jr="home"]');
          await active(7);
          await page.click('#go');
          await page.click('#pause');
          await page.click('#quit');
          await page.click('#leave');
          await active(7);
        }
        // Reset one race at a time. The remaining races retain their own art.
        for (let race=0;race<titles.length;race++) {
          await crests.nth(race).click();
          await active(race*2+1);
          await crests.nth(race).click();
          await active(race*2);
        }
        await crests.first().click();
        await active(0);
        console.log(file,width,height,'all eight scenes passed');
      }
    }
    assert.deepEqual(faults,[]);
  } finally {
    await browser.close();
  }
}
run().catch(err=>{console.error(err);process.exitCode=1});

