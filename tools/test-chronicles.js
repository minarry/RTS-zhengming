// node tools/test-chronicles.js [index.html]
// Runs entirely offline in a fresh browser profile. Only the simulation clock
// is accelerated. Locks, story choices, rewards and saves go through the UI.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const file=process.argv[2]||'Jiuzhou-Chronicles.html';

(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,600))});
    page.setDefaultTimeout(6000);
    const click=selector=>page.locator(selector).click();
    const jr=a=>'#chronicles [data-jr="'+a+'"]';
    const choose=a=>click(jr(a));
    const shot=async name=>{
      if(process.env.RTS_SCREEN_DIR)await page.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,'playwright-'+name+'.png')});
    };
    const checkHub=async completed=>{
      if(path.basename(file)!=='Jiuzhou-Chronicles.html')await click('#chronicleOpen');
      await page.waitForSelector('.jr-hub');
      assert.equal(await page.locator('.jrCover').count(),4);
      assert.equal(await page.locator('.jrPips .lit').count(),completed);
      assert.equal(await page.locator(jr('story')).isVisible(),completed===16);
    };
    await page.goto(pathToFileURL(path.resolve(root,file)).href);
    await checkHub(0);
    await choose('record');
    assert.equal(await page.locator('.jrTrail button').count(),8);
    await choose('step:0');
    await page.waitForSelector('.dr-school');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.jr-record');
    await choose('step:4');
    await click('[data-sq="read"]');
    await click('[data-sq="back"]');
    await choose('step:4');
    assert.ok((await page.textContent('[data-sq="read"]')).includes('已研习'));
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.jr-hub');
    const {volumes,epilogue}=await page.evaluate(()=>Annals);
    await page.addScriptTag({path:path.join(root,'tests/mission-player.js')});
    await page.evaluate(()=>{
      const draw=Scene.prototype.draw;
      Scene.prototype.draw=function(dt){
        if(this.m.mission&&window.match!==this.m){
          // Keep tick zero stable across slower devices while Playwright clicks.
          window.match=this.m;
          this.m.paused=true;
        }
        return draw.call(this,dt);
      };
    });

    async function tabs(index,unlocked){
      await page.waitForSelector('.jrTabs');
      const state=await page.locator('.jrTabs button').evaluateAll(nodes=>nodes.map(b=>[!b.disabled,b.classList.contains('active')]));
      assert.deepEqual(state,[0,1,2,3].map(k=>[k<=unlocked,k===index]));
    }
    async function enter(r,i,choice=0){
      await choose('start');
      await page.waitForSelector('#missionHUD');
      const status=await page.evaluate(()=>{
        const {mission:m,sim:s,ids,bot}=match;
        return [m.r,m.i,m.choice,s.tick,!!bot,ids.length===m.party.length,m.party.slice(-2).map(u=>u.type)];
      });
      assert.deepEqual(status.slice(0,6),[r,i,choice,0,false,true]);
      if(i===3)assert.deepEqual(status[6],choice?['seeker','avatar']:['warden','titan']);
      assert.ok((await page.textContent('#missionHUD')).includes(volumes[r].chapters[i].title));
      if(await page.evaluate(()=>!!match.mission.depot)){
        await click('[data-field="go"]');
        assert.equal(await page.evaluate(()=>match.mission.hero.order.type),'attackMove');
      }
      if(i===2){
        if(r===0)await click('#jrAdvance');else await page.keyboard.press('i');
        await page.locator('#appoint').evaluate(b=>{b.click();window.match.paused=true});
        assert.ok(await page.evaluate(()=>match.mission.hero.hero&&match.p.heroes===1));
        await page.keyboard.press('F2');
      }
      if(await page.evaluate(()=>!!match.mission.cart)){
        await click('[data-field="escort"]');
        assert.equal(await page.evaluate(()=>match.mission.follow),true);
      }
    }
    async function resolveBattle(mode='win'){
      const result=await page.evaluate(mode=>{
        const g=match,m=g.mission,s=g.sim;
        const {play,tactics,basic}=MissionPlayer;
        if(mode==='basic')basic(s,m);
        play({s,m},mode==='win'?tactics:null);
        // Allow Battle.frame to run its next tick and settle normally.
        g.paused=false;
        return {winner:s.winner,stars:m.stars,failed:m.failed,time:s.time};
      },mode);
      assert.equal(result.winner,mode==='fail'?1:0,JSON.stringify(result));
      assert.equal(result.stars,mode==='win'?3:mode==='fail'?0:1);
      await page.waitForSelector('#jrNext');
      assert.equal(await page.isVisible('#missionHUD'),false);
      assert.equal((await page.textContent('.jrDebrief .jrStars')).split('★').length-1,result.stars);
      return result;
    }

    // A failed chapter must not unlock anything. Exercise the assistance retry,
    // the pause return path, and the switch back to standard deployment.
    await choose('vol:0');
    await tabs(0,0);
    await enter(0,0);
    assert.match((await resolveBattle('fail')).failed,/时限/);
    await click('#jrRecover');
    await page.waitForSelector('.dr-school');
    assert.ok((await page.textContent('.dr-school')).includes('以守为攻'));
    await page.keyboard.press('Escape');
    await tabs(0,0);
    await enter(0,0);
    await resolveBattle('fail');
    await click('#jrReplay');
    assert.ok(await page.evaluate(()=>match.mission.assist));
    await click('[data-field="toggle"]');
    assert.ok(!await page.isVisible('#jrTip'));
    await click('[data-field="toggle"]');
    await click('[data-field="actor"]');
    assert.ok(await page.evaluate(()=>match.ids.length===1&&match.ids[0]===match.mission.hero.id));
    await click('[data-field="go"]');
    assert.equal(await page.evaluate(()=>match.mission.hero.order.type),'attackMove');
    await click('#pause');
    await click('#quit');
    await tabs(0,0);
    await choose('assist');
    assert.ok((await page.textContent(jr('assist'))).includes('开启援护'));

    for(let r=0;r<4;r++){
      const v=volumes[r];
      if(r)await choose('vol:'+r);
      for(let i=0;i<4;i++)for(const branch of i===3?[0,1]:[0]){
        if(i===3){
          if(branch===1)await choose('branch');
          assert.equal(await page.locator('.decision button').count(),2);
          await choose('decide:'+branch);
        }
        await tabs(i,i);
        if(i===3&&!branch){
          await page.setViewportSize({width:960,height:600});
          await shot('final'+r);
          await page.setViewportSize({width:1366,height:768});
        }
        await enter(r,i,branch);
        if(r===0&&i===3&&branch===0){
          const arrow=await page.evaluate(()=>{
            const {x,y,marker}=match.scene.arrows.find(a=>a.marker.kind==='exit');
            return {x,y,marker:{x:marker.x,y:marker.y},ids:match.ids};
          });
          await page.mouse.click(arrow.x,arrow.y);
          const view=await page.evaluate(({marker})=>{
            const scene=match.scene;
            scene.draw(0);
            const q=scene.screen(marker);
            return {ids:match.ids,dist:Math.hypot(q.x-scene.ox,q.y-scene.oy),offscreen:scene.arrows.map(a=>a.marker.kind)};
          },arrow);
          assert.deepEqual(view.ids,arrow.ids);
          assert.ok(view.dist<15,'Exit arrow did not center the camera');
          assert.ok(!view.offscreen.includes('exit')&&view.offscreen.includes('ally'));
          await shot('escort');
        }
        const result=await resolveBattle();
        if(i===3&&r===3&&!branch)await shot('debrief');
        const story=await page.textContent('.jrDebrief');
        assert.ok(story.includes(v.chapters[i].ending));
        if(i===3){
          assert.ok(story.includes(v.relic)&&story.includes(v.truth));
          assert.ok(story.includes(branch?v.choice.afterB:v.choice.afterA));
        }
        console.log(v.name,v.chapters[i].title,i===3?'援军 '+(branch+1):'',result.time+'s',result.stars+'★');
        if(r===0&&i===0){
          await click('#jrReplay');
          await resolveBattle('basic');
        }
        if(i===3&&!branch)await click('#jrReturn');
        else await click('#jrNext');
        if(r===0&&i===0)assert.equal(await page.textContent(jr('chapter:0')+' .jrStars'),'★★★');
      }
    }

    await page.waitForSelector('.jr-epilogue');
    assert.ok((await page.textContent('#chronicles')).includes(epilogue));
    await shot('epilogue');
    await page.reload();
    await checkHub(16);
    await choose('record');
    assert.ok((await page.textContent('.jrResultLine')).includes('48 / 48'));
    const branches=await page.locator('.jrEcho').allTextContents();
    assert.deepEqual(branches,volumes.flatMap(v=>[v.choice.afterA,v.choice.afterB]));
    // Transfer the actual download to a new profile, keeping the first profile intact.
    const [download]=await Promise.all([page.waitForEvent('download'),choose('export')]);
    assert.equal(download.suggestedFilename(),'Jiuzhou-Progress.json');
    const clean=await browser.newPage({viewport:{width:960,height:600}});
    await clean.goto(page.url());
    if(path.basename(file)!=='Jiuzhou-Chronicles.html')await clean.click('#chronicleOpen');
    await clean.click(jr('record'));
    assert.ok((await clean.textContent('.jrResultLine')).includes('0 / 48'));
    await clean.locator('#jrFile').setInputFiles(await download.path());
    await clean.waitForSelector('.jrEcho');
    assert.equal(await clean.locator('.jrEcho').count(),8);
    assert.ok((await clean.textContent('.jrResultLine')).includes('48 / 48'));
    await clean.close();
    await choose('story');
    assert.ok((await page.textContent('#chronicles')).includes(epilogue));
    await click('.jrResultLine [data-jr="hub"]');
    await choose('home');
    assert.ok(await page.isVisible('#chronicleOpen'));
    await click('#chronicleOpen');
    await choose('vol:3');
    await tabs(3,3);
    await choose('chapter:0');
    await tabs(0,3);
    await click('.jrRecall summary');
    assert.equal(await page.innerText('.jrRecall p:last-child'),volumes[3].chapters[0].ending);
    assert.deepEqual(errors,[]);
    console.log('Chronicles passed: 16 chapters, both routes per finale, 48 stars, retry, replay, epilogue and persisted saves.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

