// Browser QA for 随军指引. Fixtures supply XP, an enemy, resources, school
// and late-game score. Training, capture, upgrading, promotion, talents,
// commands and skill casts use the actual in-game controls.
'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    page.setDefaultTimeout(7200);
    const failures=[];
    page.on('pageerror',err=>{if(failures.length<3)console.error(err.stack);failures.push(err.message)});
    const shot=async name=>{
      if(process.env.RTS_SCREEN_DIR)await page.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,'mentor-'+name+'.png')});
    };
    const click=async act=>page.locator('#mentorGuide [data-mentor="'+act+'"]:visible').first().click();
    const lesson=async key=>{await click('menu');await click('pick.'+key)};
    const key=k=>page.keyboard.press(k);
    const file=process.env.RTS_MENTOR_PAGE||path.resolve(__dirname,'../Jiuzhou-Chronicles.html');
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(()=>!!globalThis.Chronicles&&!!globalThis.Mentor);
    await page.evaluate(()=>{
      const draw=Scene.prototype.draw;
      Scene.prototype.draw=function(dt){window.current=this.m;return draw.call(this,dt)};
      window.advance=seconds=>{
        const g=current;
        for(let i=0;i<Math.round(seconds*20)&&g.sim.winner===null;i++){
          g.sim.step();
          if(!(g.sim.tick%4))Mentor.refresh(g);
        }
        Mentor.refresh(g);g.scene.draw(0);
      };
    });
    const screens=[[800,500],[840,550],[960,600],[1280,720],[1920,1080],[1366,768]];
    const measure=async()=>{
      const issues=await page.evaluate(()=>{
        const a=document.querySelector('#mentorGuide'),b=a.getBoundingClientRect();
        const violations=[];
        for(const el of [a,...a.querySelectorAll('.mtLinks,.mtTip,button')]){
          if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)
            violations.push(el.dataset.mentor||el.className||el.id);
        }
        for(const selector of ['#warBar','#warClock','#learnTalent','#fieldButtons','#dock','#bar']){
          const item=document.querySelector(selector);
          if(!item||item.hidden)continue;
          const z=item.getBoundingClientRect();
          if(b.left<z.right&&b.right>z.left&&b.bottom>z.top&&b.top<z.bottom)violations.push(selector);
        }
        return violations;
      });
      assert.deepEqual(issues,[],JSON.stringify([page.viewportSize(),issues]));
    };
    const checkGuide=async state=>{
      for(const [width,height] of screens){
        await page.setViewportSize({width,height});
        await measure();await shot(state+width);await click('menu');await measure();
        assert.equal(await page.locator('#mentorGuide .mtLinks button').count(),18);
        await shot(state+'-lessons'+width);await click('menu');
      }
    };
    const checkResults=async()=>{
      for(const [width,height] of screens){
        await page.setViewportSize({width,height});
        for(const open of [false,true]){
          const issues=await page.evaluate(open=>{
            const panel=document.querySelector('#panel'),center=panel.querySelector('.center');
            for(const el of center.querySelectorAll('details'))el.open=open;
            const violations=[];
            if(panel.scrollHeight>panel.clientHeight+1||panel.scrollWidth>panel.clientWidth+1||
               center.scrollWidth>center.clientWidth+1)violations.push('overflow');
            for(const btn of panel.querySelectorAll('#leave,#restart')){
              const b=btn.getBoundingClientRect();
              if(b.top<center.getBoundingClientRect().bottom||b.bottom>innerHeight||
                !btn.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))violations.push(btn.id);
            }
            return violations;
          },open);
          assert.deepEqual(issues,[],JSON.stringify([width,height,open,issues]));
          await shot('summary'+width+(open?'-expanded':''));
        }
      }
    };
    for(const race of [0,1,2,3]){
      const route=race%2?'shrine':'forge';
      await page.evaluate(([race,route])=>Chronicles.show('practice',race,route),[race,route]);
      await page.waitForFunction(n=>window.current?.race===n&&current.sim.tick>3&&!current.ended,race);
      await page.evaluate(()=>{current.bot.step=()=>{}});
      assert.equal(await page.evaluate(()=>current.cfg.mentor.route),route);
      assert.equal(await page.locator('#mentorGuide strong').textContent(),'招募援军');
      const checks=await page.evaluate(()=>{
        const panel=document.querySelector('#mentorGuide'),press=key=>panel.querySelector('[data-mentor="'+key+'"]').click();
        const seen=new Set(),issues=[];
        for(const btn of panel.querySelectorAll('.mtLinks button')){
          press('menu');
          const name=btn.textContent.replace('✓ ','');
          btn.click();
          const tip=panel.querySelector('.mtTip').textContent;
          if(!panel.querySelector('strong').textContent.includes(name)||!tip||/undefined|NaN/.test(tip))issues.push(name);
          seen.add(name);
        }
        press('auto');
        return [seen.size,issues];
      });
      assert.deepEqual(checks,[18,[]]);
      if(!race)await checkGuide('open');
      await click('fold');assert.equal(await page.locator('#mentorGuide section').isVisible(),false);
      await click('fold');await click('act');
      await key('w');
      await page.waitForFunction(()=>current.sim.entities.some(e=>e.team===0&&e.type==='barracks'&&e.queue.length>0));
      await key('F2');await key('d');await key('f');
      await page.locator('#warBar [data-site="0"]').click({button:'right'});
      await page.evaluate(()=>advance(50));
      assert.match(await page.locator('#mentorGuide header').textContent(),/★☆☆/);
      await lesson('compare');await click('act');await page.waitForSelector('#duel');await key('k');
      await page.waitForFunction(()=>document.querySelector('#mentorGuide [data-mentor="pick.compare"]').classList.contains('mtDone')||document.querySelector('#mentorGuide strong').textContent.includes('✓'));
      await click('auto');await click('next');await click('prev');await click('auto');
      await page.evaluate(()=>{current.p.res=[600,600,600];Mentor.refresh(current)});
      await lesson('research');
      assert.match(await page.locator('#mentorGuide .mtTip').textContent(),/按 U/);
      await click('act');await key('u');
      await page.waitForFunction(()=>current.sim.get(current.p.base).queue.some(q=>q.type==='upgrade'));
      await page.evaluate(()=>advance(DATA.upgrades[0].time+.1));
      assert.equal(await page.evaluate(()=>current.p.tier),2);
      await click('auto');
      await page.evaluate(()=>{
        const g=current,s=g.sim,b=s.get(g.p.base),type=g.cfg.mentor.route==='forge'?'melee':'ranged';
        g.first=s.entities.find(e=>e.team===0&&e.type===type);
        g.school=s._spawn(0,g.cfg.mentor.route,{x:b.x+6,y:b.y+5},true);
        s._xp(g.first,140);
        if(g.first.level!==3||!s.promoteError(g.first))throw Error('Expected 3rd level to be ineligible');
        s._xp(g.first,140);
        if(g.first.level!==4||g.first.hero||s.promoteError(g.first))throw Error('Expected manual promotion');
        Mentor.refresh(g);
      });
      assert.match(await page.locator('#mentorGuide .mtTip').textContent(),/按 I/);
      await click('act');
      if(await page.evaluate(()=>current.first.autoE))await key('f');
      if(await page.evaluate(()=>current.first.autoQ))await key('d');
      await key('i');await page.locator('#appoint').click();
      await page.waitForSelector('#learnTalent');await measure();await shot('talent'+race);
      if(!race)await checkGuide('talent');
      await key('l');await page.locator('[data-talent="ward"]').click();
      await lesson('ult');await click('act');
      const call=await page.evaluate(()=>{
        const {sim,first,race,cfg}=current;
        sim._spawn(1,'melee',{x:first.x+.8,y:first.y});
        return DATA.races[race].paths[cfg.mentor.route].call.name;
      });
      await key('q');await key('e');
      await page.waitForFunction(()=>current.first.advancedCd>0&&current.first.cd>0);
      assert.ok((await page.locator('#mentorGuide .mtTip').textContent()).includes(call));
      await click('auto');
      await page.evaluate(()=>{
        const s=current.sim;
        const err=s.command(0,{type:'research',ids:[current.school.id]});
        if(err)throw Error(err);
        advance(19);
      });
      await page.waitForFunction(()=>document.querySelector('#mentorGuide header').textContent.includes('★★☆'));
      await page.evaluate(()=>{
        const s=current.sim;
        for(const q of s.war.sites){q.owner=0;q.claim=-1;q.work=q.progress=0}
        s.war.score[0]=s.war.limit-1;
        s.tick=Math.max(1900,s.tick);
      });
      await page.waitForSelector('.mentorReport');
      // Measure the final layout after the report has slid into place.
      await page.waitForFunction(()=>document.querySelector('#rvPage').getAnimations().length===0);
      assert.match(await page.locator('.rvMeta').textContent(),/人口上限 100/);
      assert.match(await page.locator('.mentorReport b').textContent(),/★★★/);
      assert.ok((await page.locator('.mentorReport details').textContent()).includes(call+'号令'));
      assert.equal(await page.locator('#mentorGuide').count(),0);
      await shot('results'+race);
      if(!race)await checkResults();
      await page.locator('#leave').click();
    }
    await page.reload();
    for(const race of [0,1,2,3]){
      await page.evaluate(r=>Chronicles.show('train',r),race);
      assert.equal(await page.locator('.jrResultLine .jrStars').getAttribute('aria-label'),'3 星');
    }
    assert.deepEqual(failures,[]);
    console.log('PASS practice guide, 4 factions, 18 tips, '+screens.length+' viewports, K comparison, capture, auto skills, U upgrade, I promotion, L talent, E command, 3-star report and saved stars');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

