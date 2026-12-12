// Run with node tools/test-drill.js. Only development dependency: Playwright.
'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true});
  try{
    const errors=[];
    const sizes=[[1366,768],[960,600],[1920,1080],[800,500],[1600,720]];
    for(const [width,height] of sizes){
      const page=await browser.newPage({viewport:{width,height}});
      page.on('pageerror',e=>{if(!errors.length)console.error(e); errors.push(e.message)});
      page.setDefaultTimeout(5000);
      await page.goto(pathToFileURL(path.resolve(root,process.argv[2]||'index.html')).href);
      assert.ok(await page.evaluate(()=>!!globalThis.Drill),'Training script was not bundled');
      const shot=async name=>{
        if(process.env.RTS_SCREEN_DIR)await page.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,'drill-'+name+'.png')});
      };
      const click=op=>page.locator('[data-drill="'+op+'"]').click();
      // Use the real classroom host and preserve the progress callback.
      await page.evaluate(()=>{
        window.completedDrills=[];
        const open=Drill.open;
        Drill.open=(host,options)=>open(host,{...options,onWin(id){
          completedDrills.push(id);options.onWin(id);
        }});
      });
      if(!await page.locator('#chronicles').isVisible())await page.click('#chronicleOpen');
      await page.click('.jrNav [data-jr="drill"]');
      const check=async k=>{
        const overflow=await page.locator('#chronicles .dr-school').evaluate(el=>{
          const items=el.querySelectorAll('nav,button,.dr-left,.dr-right,.dr-legend,.dr-result,.dr-log');
          return [el,...items].filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+2)
            .map(e=>e.className||e.tagName);
        });
        assert.deepEqual(overflow,[],`Overflow in lesson ${k} at ${width}×${height}: ${overflow}`);
      };
      for(let k=0;k<10;k++){
        await click('lesson'+k);
        await check(k);
        assert.ok(await page.locator('.dr-sky').evaluate(async el=>{
          const image=new Image(),url=getComputedStyle(el).backgroundImage;
          if(!url.startsWith('url("'))return false;
          image.src=url.slice(5,-2);await image.decode();
          return image.naturalWidth>0;
        }),'The lesson background must resolve and decode');
        if(k===0)await shot('start'+width);
        if(k===2){
          for(let i=0;i<5;i++){
            await click('element'+i);await click('choose1');
            for(let j=0;j<3;j++)await page.keyboard.press('a');
            assert.ok(await page.locator('.dr-success').isVisible());
          }
        }
        const actions=[['choose2','actA'],['choose0','actQ'],['choose1','actA','actA','actA'],['choose0','actA','actA','actA'],
          ['actH','actA'],['actI','appoint','actL','talent1','rank2','actE'],['choose1','actQ','actQ'],['choose0','actQ','actQ'],['choose1','actQ'],['choose1','actQ']][k];
        if(k===4){await page.keyboard.press('h');await page.keyboard.press('m');await click('restart')}
        if(k===5){
          await page.keyboard.press('i');await click('holdSeat');
          await page.keyboard.press('i');await click('appoint');
          await page.keyboard.press('l');await click('talent1');await click('rank1');
          await page.keyboard.press('e');
          assert.match(await page.locator('.dr-log').innerText(),/校尉在圈外/);
          assert.equal(await page.locator('.dr-success').count(),0);
          await click('next');
        }
        for(const op of actions){
          await click(op);
          if(k===5){await check(op);if(width===960)await shot('hero-'+op)}
        }
        if(k===5)assert.match(await page.locator('.dr-log').innerText(),/校尉提前 1.2 秒/);
        await check('done'+k);
        if(process.env.RTS_SCREEN_DIR&&(width===1366||k===6||k===9)){await page.waitForTimeout(230);await shot(k+'-'+width)}
        assert.ok(await page.locator('.dr-success').isVisible());
        await click('restart');
        assert.equal(await page.locator('.dr-success').count(),0);
      }
      assert.equal(await page.evaluate(()=>new Set(completedDrills).size),10);
      assert.equal(await page.evaluate(()=>completedDrills.length),10);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.dr-school').count(),0);
      await page.close();
    }
    assert.deepEqual(errors,[]);
    console.log('PASS: all ten combat lessons, five elemental conditions and '+sizes.length+' viewport sizes');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

