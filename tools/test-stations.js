// Offline browser test. The fixture advances construction by simulating
// the worker at the camp. Keyboard, footprint placement and UI use the live game.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true});
  const dir=process.env.RTS_SCREEN_DIR;
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
    p.setDefaultTimeout(6000);
    p.on('pageerror',err=>errors.push(err.message));
    const shot=async name=>{if(dir)await p.screenshot({path:path.join(dir,'station-'+name+'.png')})};
    for(let r=0;r<4;r++){
      await p.goto(pathToFileURL(path.resolve(__dirname,'../九州·争鸣.html')).href);
      await p.evaluate(()=>{
        const draw=Scene.prototype.draw;
        Scene.prototype.draw=function(dt){window.match=this.m;return draw.call(this,dt)};
      });
      if(r)await p.click('#crests .race'+r);
      await p.click('#go');
      await p.waitForFunction(()=>window.match?.sim.tick>1);
      const coords=await p.evaluate(()=>{
        const m=match,s=m.sim;
        m.rate=0;m.p.res.fill(999);m.p.tier=2;s.fog=false;
        const spot=s.map.zones.find(z=>z.kind===3&&s.canBuild(m.team,'station',z.x,z.y));
        const w=s.entities.find(e=>e.team===m.team&&e.type==='worker');
        Object.assign(w,{x:spot.x-1,y:spot.y});
        m.ids=[w.id];m.lastHud=0;
        m.scene.center(spot);
        return m.scene.screen(spot);
      });
      const name=await p.evaluate(()=>match.defs.station.name);
      await p.waitForFunction(n=>document.querySelector('#orders').textContent.includes(n),name);
      await p.keyboard.press('w');
      await p.waitForFunction(()=>match.action?.what==='station');
      await p.mouse.move(coords.x,coords.y);
      await shot('build'+r);
      await p.mouse.click(coords.x,coords.y);
      await p.waitForFunction(()=>match.sim.stations[match.team].length===1);
      await p.evaluate(()=>{
        const m=match,s=m.sim,b=s.stations[m.team][0];
        for(let i=0;i<250&&b.progress<1;i++)s.step();
        for(let i=0;i<45;i++)s.step();
        if(b.progress!==1||!s.onCamp(b))throw Error('unfinished or misplaced');
        m.ids=[b.id];m.lastHud=0;
      });
      await p.mouse.move(500,190);
      await p.waitForFunction(()=>document.querySelector('#orders').textContent.includes('拔营'));
      await shot('built'+r);
      assert((await p.locator('#info').innerText()).includes(name));
      await p.keyboard.press('r');
      await p.waitForFunction(()=>!!match.sim.stations[match.team][0].packAt);
      await p.keyboard.press('r');
      await p.waitForFunction(()=>!match.sim.stations[match.team][0].packAt);
      await p.evaluate(()=>{
        const m=match,s=m.sim;
        const w=s.entities.find(e=>e.team===m.team&&e.type==='worker');
        s._xp(w,280);
        m.ids=[w.id,s.entities.find(e=>e.team===m.team&&e.type==='melee').id];m.lastHud=0;
      });
      await p.waitForFunction(()=>document.querySelector('#orders .promote'));
      for(const width of [1366,960,800]){
        await p.setViewportSize({width,height:width===1366?768:width===960?600:520});
        const issue=await p.locator('#orders').evaluate(el=>{
          const rect=el.getBoundingClientRect();
          return [...el.children].filter(btn=>{
            const b=btn.getBoundingClientRect();
            return b.bottom>rect.bottom+1||b.top<rect.top-1||b.right>rect.right+1||b.left<rect.left-1;
          }).map(btn=>btn.textContent);
        });
        if(issue.length)errors.push([name,width,issue]);
        if(!r)await shot('group'+width);
      }
      await p.setViewportSize({width:1366,height:768});
      console.log(name,'W / R / R OK');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
