// Chromium coverage for the result film and the interactive score sheet.
// node tools/test-review.js [index.html | 九州·争鸣.html]
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const entry=path.resolve(__dirname,'..',process.argv[2]||'index.html');

(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true,timeout:15000});
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.stack?.slice(0,400)||e.message));
    const click=sel=>page.click(sel);
    const select=key=>click('[data-review="'+key+'"]');
    const contents=sel=>page.textContent(sel);
    const shot=name=>process.env.RTS_SCREEN_DIR&&page.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,'review-'+name+'.png')});
    const checkCanvas=async sel=>{
      const pixels=await page.locator(sel).evaluate(el=>{
        const c=document.createElement('canvas');c.width=c.height=40;
        const ctx=c.getContext('2d');ctx.drawImage(el,0,0,40,40);
        return new Set(new Uint32Array(ctx.getImageData(0,0,40,40).data.buffer)).size;
      });
      assert(pixels>15,sel+' is blank');
    };
    async function review(n,win,cause,skip){
      const verdict=win?'大获全胜':'兵败沙场';
      await page.waitForSelector('#reviewFilm .lastWord');
      assert.equal(await contents('.lastWord'),verdict);
      assert((await contents('.lastReason')).includes(cause));
      assert.equal(await page.locator('.lastStand.fallen').count(),win?0:1);
      await checkCanvas('#reviewFilm canvas');
      if(skip==='pointer')await click('.lastSkip');
      if(skip==='key')await page.keyboard.press('Space');
      await page.waitForSelector('#rvPage');
      assert.equal(await contents('.rvResult'),verdict);
      assert((await contents('.rvMeta')).includes(cause));
      assert.equal(await page.locator('#reviewFilm').count(),0);
      assert.equal(await page.locator('#rvNav button').count(),5);
      assert.equal(await page.locator('#rvPage').count(),1);
      // A late network tick or disconnect must not replace the open report.
      await page.evaluate(()=>{Battle.networkStep([]);Battle.disconnect('late')});
      assert.equal(await page.evaluate(()=>window.probe.pages),n);
      assert.equal(await page.evaluate(()=>window.probe.outcomes.at(-1)),win?'victory':'defeat');
      await checkCanvas('#rvPortrait');
    }
    const table=sel=>page.locator(sel+' tbody tr').evaluateAll(rows=>Object.fromEntries(rows.map(r=>[
      r.cells[0].textContent,Array.from(r.cells).slice(1).map(td=>Number(td.textContent.replace(/,/g,'')))
    ])));
    await page.goto(pathToFileURL(entry).href);
    assert.deepEqual(errors,[],'The game failed to load: '+errors.join('\n'));
    await page.evaluate(()=>{
      const draw=Scene.prototype.draw,finish=Sound.finish;
      const p=window.probe={outcomes:[],pages:0};
      Scene.prototype.draw=function(dt){p.match=this.m;return draw.call(this,dt)};
      Sound.finish=function(kind){if(kind)p.outcomes.push(kind);return finish.call(this,kind)};
      new MutationObserver(rows=>{
        for(const row of rows)for(const node of row.addedNodes)if(node.id==='rvPage')p.pages++;
      }).observe(document.getElementById('panel'),{childList:true,subtree:true});
    });
    await page.selectOption('#maps','0');
    await page.selectOption('#opponent','1');
    await click('#go');
    await page.waitForFunction(()=>window.probe.match?.sim.tick>0);
    // Advance the actual simulation. Place targets at two locations and use
    // deterministic damage amounts; never fabricate a ledger or set a winner.
    const data=await page.evaluate(()=>{
      const s=window.probe.match.sim;
      const find=(team,type)=>s.entities.find(e=>e.team===team&&e.type===type&&e.hp>0);
      const command=(u,type,what)=>{
        const err=s.command(u.team,{ids:[u.id],type,what});
        if(err)throw Error(type+': '+err);
      };
      const arch=find(0,'ranged'),barracks=find(0,'barracks'),foe=find(1,'ranged');
      command(barracks,'train','melee');
      command(barracks,'cancel');
      command(barracks,'train','melee');
      command(find(0,'base'),'upgrade');
      for(let i=0;i<610;i++){
        if(i===155){
          const pos=s.map.spawns[1],w=find(1,'worker');
          const site=Array.from({length:17*17},(_,n)=>({x:pos.x+n%17-8,y:pos.y+Math.floor(n/17)-8}))
            .find(p=>s.canBuild(1,'house',p.x,p.y));
          const error=s.command(1,{type:'build',ids:[w.id],...site,what:'house'});
          if(error)throw Error(error);
        }
        if(i===337)s._spawn(1,'mage',find(1,'barracks'));
        s.step();
      }
      for(let i=0;i<4;i++)s._damage(arch,s._spawn(1,'melee',arch),10000);
      command(arch,'promote');
      command(arch,'talent','banner');
      for(let i=0;i<2;i++)s._damage(foe,s._spawn(0,'melee',foe),10000);
      s._damage(arch,find(1,'base'),10000);
      const us=DATA.races[0].defs;
      return {hero:arch.id,heroName:us.ranged.heroTitle,enemy:foe.id,enemyName:DATA.races[1].defs.ranged.name,
        refund:us.melee.cost,balance:s.players.flatMap(p=>p.res),gathered:s.players.flatMap(p=>p.gathered),tick:s.tick};
    });
    await review(1,true,'攻破敌城'); // automatic transition
    assert.equal(await contents('.rvRibbon b'),'己方首功');
    assert.equal(await contents('.rvBio h2'),data.heroName);
    await select('spot:1');assert.equal(await contents('.rvBio h2'),data.enemyName);
    assert.match(await contents('.rvRibbon'),/对手首功/);
    await select('spot:0');
    await click('.rvPivot');
    assert.equal(await page.getAttribute('[data-review="tab:3"]','aria-pressed'),'true');
    assert(await page.locator('.rvSkirmishes button').count()>=2);
    await select('fight:0');await checkCanvas('#rvMap');
    assert.match(await contents('.rvCasualties'),/× 4/);
    await select('log:1');
    const log=await contents('.rvLog');
    for(const text of ['二级主城','晋升','统御','攻破敌城'])assert(log.includes(text),text);

    await select('tab:1');
    assert.equal(await page.locator('.rvMoney').count(),0);
    assert.equal(await page.locator('#rvSpot').isVisible(),false);
    assert((await page.locator('#rvGraph').boundingBox()).height>200);
    await select('graph:account');
    assert.equal(await page.locator('#rvGraph').count(),0);
    const money=await table('.rvMoney');
    assert.deepEqual(money['采集'],data.gathered);
    assert.deepEqual(money['结余'],data.balance);
    assert.deepEqual(money['返还'].slice(0,3),data.refund);
    await select('graph:gathered');
    assert.equal(await page.locator('#rvGraph path[stroke]').count(),2);
    await page.locator('#rvAt').press('Home');
    assert.equal(await contents('#rvReadout time'),'00:00');
    await select('graph:spent');await select('res:1');
    assert.match(await contents('#rvEvents'),/升至二级主城/);
    assert.match(await contents('#rvEvents'),/建造菌苔巢.*完成/);
    assert.equal(await page.locator('[data-kind=upgrade]').count(),1);
    await click('[data-kind=upgrade] span');
    assert.equal(await page.locator('.rvEvent[aria-pressed=true]').count(),1);
    await click('#rvLater');
    await shot('spent');
    await select('capitals');
    assert.equal(await page.locator('.rvEvent').count(),1);
    assert.match(await contents('#rvEvents'),/升至二级主城/);
    await select('capitals');
    await select('graph:balance');await select('res:2');
    await page.locator('#rvAt').press('End');
    assert.equal(await contents('#rvReadout time'),await contents('.rvClock b'));
    await select('graph:workers');await select('graph:army');
    assert.equal(await page.locator('.rvEvent').count(),5);
    assert.match(await contents('#rvEvents'),/九尾巫狐/);
    assert.doesNotMatch(await contents('#rvEvents'),/墨工|穿山甲/);
    await click('.rvEvent:last-child');
    await shot('army');
    await select('graph:prestige');
    assert.doesNotMatch(await page.innerHTML('#rvGraph'),/NaN|Infinity/);

    await select('tab:2');
    async function totals(){
      const labels=await page.locator('.rvForces thead th').allTextContents();
      const values=(await table('.rvForces'))['合计'];
      return Object.fromEntries(labels.slice(1).map((k,i)=>[k,values[i]]));
    }
    const us=await totals();
    assert.deepEqual([us['训练'],us['增援'],us['损失'],us['击杀'],us['拆毁']],[1,2,2,4,1]);
    await select('team:1');assert.equal((await totals())['损失'],4);
    await select('building:1');assert.equal((await totals())['损失'],1);
    await select('building:0');
    await select('tab:4');
    const history=await contents('.rvSteps');
    for(const text of ['2 级','3 级','4 级','晋升','统御'])assert(history.includes(text),text);
    await select('unit:'+data.hero);
    await select('team:1');await select('roster:1');await select('unit:'+data.enemy);
    assert.equal(await contents('.rvBio h2'),data.enemyName);
    await checkCanvas('#rvPortrait');

    for(const [width,height] of [[960,600],[390,844],[1366,768]]){
      await page.setViewportSize({width,height});
      for(let i=0;i<5;i++){
        await select('tab:'+i);
        if(i===1){
          await select('graph:spent');
          assert.equal(await page.getAttribute('[data-review="res:1"]','aria-pressed'),'true');
          await shot('spent-'+width);
        }
        const issue=await page.evaluate(()=>{
          // The background of rvPage intentionally bleeds past the viewport.
          // Tables can scroll inside their own wrappers, never the whole page.
          const names=['.rvHead','#rvMain','#rvSection','#rvBody','.rvFoot'];
          return names.filter(selector=>{
            const el=document.querySelector(selector),r=el.getBoundingClientRect();
            return !el.clientWidth||r.x<-1||r.right>innerWidth+1||el.scrollWidth>el.clientWidth+2;
          });
        });
        assert.deepEqual(issue,[],width+'×'+height+' overflow in tab '+i+': '+issue);
        assert.doesNotMatch(await contents('#rvPage'),/undefined|NaN|\[object Object\]/);
      }
    }
    assert.equal(await page.evaluate(()=>window.probe.match.sim.tick),data.tick);
    await click('#restart');
    await page.waitForFunction(()=>window.probe.match?.sim.tick>0&&!window.probe.match.ended);
    assert.equal(await page.locator('#rvPage').count(),0);
    await click('#pause');await click('#quit');
    await review(2,false,'己方认输','pointer');
    assert.equal(await page.locator('.rvMetrics').count(),0);
    assert.match(await contents('#rvSpot'),/暂无/);
    await select('tab:3');assert.match(await contents('#rvBody'),/尚无关键战斗/);
    await select('tab:4');assert.match(await contents('#rvBody'),/尚无升级记录/);
    await select('roster:1');await click('.rvRoster button');
    assert.doesNotMatch(await contents('.rvRibbon'),/全场最佳/);
    await checkCanvas('#rvPortrait');
    await click('#leave');await page.waitForSelector('#home');

    await click('#ruleClassic');await click('#go');
    await page.waitForFunction(()=>window.probe.match?.sim.tick>0&&!window.probe.match.ended);
    await page.evaluate(()=>{
      const s=window.probe.match.sim;
      s._damage(s.entities.find(u=>u.team===0&&u.type==='ranged'),s.entities.find(u=>u.team===1&&u.type==='melee'),5);
      s._damage(s.entities.find(u=>u.team===1&&u.type==='melee'),s.get(s.players[0].base),10000);
    });
    await review(3,false,'主城失守','key');
    assert.match(await contents('.rvBio h2'),/神机连弩手/);
    assert.equal(await contents('.rvRibbon b'),'己方首功');
    await select('spot:1');assert.match(await contents('.rvBio'),/对手/);
    await select('tab:1');assert.equal(await page.locator('[data-review="graph:prestige"]').count(),0);
    await click('#leave');await page.waitForSelector('#home');
    assert.equal(await page.locator('#rvPage,#reviewFilm').count(),0);
    assert.deepEqual(await page.evaluate(()=>window.probe.outcomes),['victory','defeat','defeat']);
    assert.deepEqual(errors,[]);
    console.log('PASS',path.basename(entry),'victory, surrender, defeat, both skips, restart, ledger tabs, MVP, portraits, 3 viewports');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
