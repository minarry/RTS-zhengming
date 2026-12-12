// Browser regression for the population control in offline play and LAN.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {once}=require('node:events');
const {chromium}=require('playwright');
const {createServer}=require('../server');
(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true});
  const server=createServer(),errors=[];
  const monitor=async page=>{
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.addInitScript(()=>{
      // Capture the real simulator used by the scene.
      window.addEventListener('DOMContentLoaded',()=>{
        const draw=Scene.prototype.draw;
        Scene.prototype.draw=function(dt){window.match=this.m;return draw.call(this,dt)};
      });
    });
    return page;
  };
  try{
    const page=await monitor(await browser.newPage({reducedMotion:'reduce'}));
    const file=path.resolve(__dirname,'..',process.argv[2]||'index.html');
    await page.goto(pathToFileURL(file).href);
    const field=page.locator('#popLimit');
    assert.equal(await field.inputValue(),'100');
    assert.equal(await page.inputValue('#difficulty'),'0');
    for(const [w,h] of [[320,640],[390,844],[551,468],[720,480],[960,600],[1366,768],[1920,1080]]){
      await page.setViewportSize({width:w,height:h});
      const good=await page.evaluate(()=>{
        const head=document.querySelector('.ruleHead'),r=head.getBoundingClientRect();
        const els=[...head.children].map(e=>e.getBoundingClientRect());
        return head.scrollWidth<=head.clientWidth+1&&els.every((b,i)=>b.x>=r.left-1&&b.right<=r.right+1&&(!i||b.x>=els[i-1].right-1));
      });
      assert(good,'Crowded population control '+w);
      if(process.env.RTS_SCREEN_DIR)await page.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,'pop'+w+'.png')});
    }
    for(const [v,expected] of [['105',100],['12',20],['',100],['72.7',73],['83',83]]){
      await field.fill(v);await field.press('Tab');
      assert.equal(await field.inputValue(),String(expected));
      assert.equal(await page.evaluate(()=>UI.config().popLimit),expected);
    }
    await page.reload();
    assert.equal(await field.inputValue(),'83');
    await page.click('#ruleClassic');await page.click('#go');
    await page.waitForFunction(()=>window.match?.sim.tick>1);
    assert.deepEqual(await page.evaluate(()=>[match.sim.popLimit,...match.sim.players.map(p=>p.cap)]),[83,20,20]);
    await page.waitForSelector('#wallet span:last-child');
    assert.match(await page.getAttribute('#wallet span:last-child','title'),/83/);
    await page.click('#pause');assert.match(await page.textContent('#panel'),/人口上限 83/);
    await page.evaluate(()=>window.previous=match.sim);
    await page.click('#replay');
    await page.waitForFunction(()=>match.sim!==previous&&match.sim.tick>0);
    assert.equal(await page.evaluate(()=>match.sim.popLimit),83);
    await page.close();

    server.listen(0,'127.0.0.1');await once(server,'listening');
    const [host,peer]=await Promise.all([0,1].map(async i=>{
      const p=await monitor(await browser.newPage());
      await p.goto('http://127.0.0.1:'+server.address().port);
      await p.click('#pvp');await p.fill('#popLimit',i?'40':'73');
      return p;
    }));
    await host.click('#go');
    const code=await host.textContent('#panel .code');
    assert.match(await host.textContent('#panel'),/每方 73 人口/);
    await peer.click('#join');await peer.fill('#code',code);await peer.press('#code','Enter');
    for(const p of [host,peer]){
      await p.waitForFunction(()=>window.match?.sim.tick>1);
      assert.equal(await p.evaluate(()=>match.sim.popLimit),73);
    }
    assert.equal(await peer.inputValue('#popLimit'),'40');
    assert.deepEqual(errors,[]);
    console.log('PASS',path.basename(file),'population control, 7 sizes, saved limit, restart and LAN host sync');
  }finally{
    await browser.close();server.endGames();server.close();server.closeAllConnections();
  }
})().catch(e=>{console.error(e);process.exitCode=1});

