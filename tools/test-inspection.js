// Run against the offline game with Playwright. RTS_SCREEN_DIR enables dock screenshots.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  page.setDefaultTimeout(8500);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,450))});
  const click=s=>page.locator(s).first().click(),press=k=>page.keyboard.press(k);
  const $=s=>page.locator('#info '+s);
  const shot=async name=>{
    if(process.env.RTS_SCREEN_DIR)await page.locator('#dock').screenshot({path:path.join(process.env.RTS_SCREEN_DIR,name+'.png')});
    const clip=await page.locator('#info').evaluate(box=>[...box.querySelectorAll('.inspectBody,.inspectMeter,.inspectTask,.inspectHead,.inspectLine,.inspectSlots,.inspectStats,.inspectStats>div,.inspectRoster button')].filter(el=>
      el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1).map(el=>[el.className,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]));
    assert.deepEqual(clip,[],name+' panel overflow');
    assert.deepEqual(errors,[]);
  };
  await page.goto(pathToFileURL(path.resolve(__dirname,'../九州·争鸣.html')).href);
  await page.evaluate(()=>{
    const draw=Scene.prototype.draw;
    Scene.prototype.draw=function(dt){window.match=this.m;return draw.call(this,dt)};
  });
  await click('#go');
  await page.waitForFunction(()=>window.match?.sim.tick>1);
  await page.evaluate(()=>{
    const m=window.match,s=m.sim;
    m.rate=0;m.p.res.fill(9999);m.p.cap=100;s.fog=false;
    window.pick=(type,team=0)=>s.entities.find(e=>e.type===type&&e.team===team&&e.hp>0);
    window.add=(type,done=true)=>s._spawn(0,type,s._site(m.sim.map.spawns[0],type,20),done);
    window.showIds=(...entities)=>{m.ids=entities.map(e=>e.id);m.lastHud=0};
  });
  const select=async(type,team=0)=>{
    await page.evaluate(([type,team])=>showIds(pick(type,team)),[type,team]);
    await page.waitForFunction(()=>document.querySelector('#info .inspectArt')?.dataset.unit===String(match.ids[0]));
  };
  await shot('start');
  for(const k of ['q','w','q','q','w'])await press(k);
  await page.evaluate(()=>pick('barracks').queue[0].progress=.52);
  await page.waitForFunction(()=>document.querySelector('#info [data-field=eta]')?.textContent.includes('52%'));
  await shot('queue');
  const jobs=()=>page.evaluate(()=>pick('barracks').queue.map(q=>q.id));
  const ids=await jobs();
  assert.equal(ids.length,5);
  await $('.queued').nth(2).hover();
  assert.match(await page.innerText('#inspectTip'),/点击取消此项/);
  await $('.queued').nth(2).click();
  assert.deepEqual(await jobs(),[ids[0],ids[1],ids[3],ids[4]]);
  assert.equal(await page.evaluate(()=>pick('barracks').queue[0].progress),.52);
  await $('.queued').first().click();await press('x');
  assert.deepEqual(await jobs(),[ids[1],ids[3]]);
  await press('F2');await shot('group');
  const mode=page.locator('#orders .stop .mode');
  assert.equal(await mode.textContent(),'应变');
  const stance=()=>page.evaluate(()=>match.ids.map(id=>{const u=match.sim.get(id);return [u.order.type,u.autoQ,u.autoE]}));
  const before=await stance();
  await press('Shift+s');
  assert.equal(await mode.textContent(),'常规');
  assert.deepEqual(await stance(),before);
  await page.locator('#orders .stop').click({button:'right'});
  assert.equal(await mode.textContent(),'应变');
  assert.deepEqual(await stance(),before);
  await $('.inspectRoster button').first().click();
  await shot('soldier');
  await click('[data-read]');
  assert.equal(await page.getAttribute('[data-unit-type].active','data-unit-type'),await page.evaluate(()=>match.sim.get(match.ids[0]).type));
  await press('Escape');await press('F1');await shot('worker');
  await press('Space');await press('q');await press('u');await shot('capital');
  await click('[data-overview]');
  assert.equal(await page.locator('#productionRows [data-owner]').count(),2);
  if(process.env.RTS_SCREEN_DIR)await page.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,'production.png')});
  await press('Escape');assert.equal(await page.isVisible('#productionList'),false);
  await click('[data-overview]');
  const barracks=await page.evaluate(()=>pick('barracks').id);
  await click('[data-owner="'+barracks+'"]');
  assert.equal(await page.evaluate(()=>match.ids[0]),barracks);
  assert.equal(await page.isVisible('#productionList'),false);
  await press('F2');
  await $('.inspectRoster button').first().click({modifiers:['Control']});
  assert.equal(await page.evaluate(()=>match.ids.length),2);
  await $('.inspectRoster button').first().click({modifiers:['Shift']});
  assert.equal(await page.evaluate(()=>match.ids.length),1);
  await page.evaluate(()=>{pick('ranged').hp=15});
  await press('F2');await click('[data-wounded]');
  assert.equal(await page.evaluate(()=>match.sim.get(match.ids[0]).type),'ranged');
  await page.evaluate(()=>{
    const f=window.forge=add('forge');
    match.p.tier=2;showIds(f);
  });
  await page.waitForFunction(()=>document.querySelector('#info .inspectArt')?.dataset.unit===String(forge.id));
  await press('q');await press('d');
  assert.equal(await page.evaluate(()=>forge.queue[1].type),'research');
  await $('.queued').first().click();await shot('study');await $('.queued').first().click();
  assert.equal(await page.evaluate(()=>forge.queue.length),0);
  await page.evaluate(()=>{
    const w=pick('worker'),site=window.site=add('house',false);
    site.progress=.32;w.order={type:'build',target:site.id};showIds(w);
  });
  await click('#info .inspectLine button');
  await shot('site');
  await page.evaluate(()=>{const w=pick('worker'); w.x=site.x+1;w.y=site.y});
  await page.waitForFunction(()=>document.querySelector('#info').innerText.includes('1 人施工'));
  await page.evaluate(()=>pick('worker').order={type:'idle'});
  await page.waitForFunction(()=>document.querySelector('#info').innerText.includes('已停工'));
  await click('[data-job="0"]');
  assert.equal(await page.evaluate(()=>!!match.sim.get(site.id)),false);
  await page.evaluate(()=>add('tower'));
  await select('tower');await shot('tower');
  await page.evaluate(()=>{const s=match.sim;s.players[1].res.fill(9999);s.command(1,{type:'train',what:'worker',ids:[pick('base',1).id]})});
  await select('base',1);assert.equal(await $('.queued').count(),0);await shot('enemy');
  assert.equal(await $('[data-overview]').count(),0);
  await select('node',-1);await shot('node');
  await select('guardian',-2);await shot('wild');
  await page.evaluate(()=>{const s=match.sim,r=pick('ranged');r.hero=true;r.level=4;r.surgeTime=3;r.talent='blade';r.advancedCd=1;showIds(r)});
  await page.waitForFunction(()=>document.querySelector('#info [data-field=pace].gain'));
  assert.equal(await $('.life em').textContent(),'减伤 30%');
  await $('.life').hover();
  assert.match(await page.innerText('#inspectTip'),/英雄常驻减伤 30%/);
  await page.mouse.move(16,240);
  await shot('hero');
  await click('#info [data-read]');
  assert.match(await page.innerText('#exhibit .active'),/英雄技/);
  await press('Escape');
  for(const width of [1920,1120,960,800,390]){
    await page.setViewportSize({width,height:width===1920?1080:width===390?844:600});
    for(const type of ['ranged','barracks','base','tower']){
      await select(type);await shot(type+width);
    }
    await press('F2');await shot('group'+width);
  }
  await page.setViewportSize({width:1366,height:768});
  // Scale the same selection from a few individuals to a full army.
  await page.evaluate(()=>{
    const m=window.match,types=['melee','ranged','vanguard','heavy','mage','flyer','sage','warden','titan','seeker','avatar'];
    window.army=Array.from({length:100},(_,i)=>{
      const u=m.sim._spawn(0,types[i%types.length],{x:45,y:45},true);
      u.level=1+i%5;
      if(i===3){u.hero=true;u.advancedCd=5}
      if(i%8===1){u.hp=Math.floor(u.maxHp*.3);u.silenceTime=2;u.slowTime=2}
      if(i%8===2){u.hp=Math.floor(u.maxHp*.6);u.furyTime=2}
      if(i%8===4)u.order={type:'move',x:44,y:44};
      if(i%8===5)u.focus=1;
      return u;
    });
  });
  for(const n of [4,8,16,28,100]){
    await page.evaluate(n=>showIds(...army.slice(0,n)),n);
    await page.waitForFunction(n=>document.querySelectorAll('.inspectRoster button').length===n,n);
    assert.equal(await $('.memberLife').count(),n);
    assert.equal(await $('.inspectMeter,.inspectHead,.inspectKeys').count(),0);
    assert.doesNotMatch(await page.innerText('#info'),/总生命|混合部队/);
    assert.equal(await $('.memberLife .low').count(),Math.ceil((n-1)/8));
    assert.equal(await $('.champion').count(),1);
    const dimensions=await $('.inspectRoster').evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
    assert.ok(dimensions[0]<=1);
    assert.ok(n===100?dimensions[1]>0:dimensions[1]<=1,'Roster height '+n+' '+dimensions);
    await shot('members'+n);
    if(n===4){
      await $('.inspectRoster button').nth(1).hover();
      assert.match(await page.innerText('#inspectTip'),/禁法/);
      assert.match(await page.innerText('#inspectTip'),/减速/);
      await $('.champion').hover();
      assert.match(await page.innerText('#inspectTip'),/E .+5 秒/);
      await page.mouse.move(16,240);
    }
  }
  await $('.inspectRoster').evaluate(el=>el.scrollTop=el.scrollHeight);
  await page.evaluate(()=>{army[99].hp=1;army[99].burnTime=3});
  await page.waitForFunction(()=>document.querySelector('.inspectRoster button:last-child .low'));
  assert.ok(await $('.inspectRoster').evaluate(el=>el.scrollTop>0));
  await $('.inspectRoster button').last().click();
  assert.equal(await page.evaluate(()=>match.ids[0]===army[99].id),true);
  await page.evaluate(()=>showIds(pick('base'),pick('barracks'),pick('tower')));
  await page.waitForFunction(()=>document.querySelectorAll('.inspectRoster button').length===3);
  await shot('buildings');
  await page.evaluate(()=>{
    const [support,returning,wounded,resting]=army.slice(0,4);
    const goal={x:42,y:43};
    for(const u of [support,returning,wounded,resting])u.silenceTime=u.slowTime=0;
    support.order.response={mode:'assist',target:pick('melee',1).id};
    returning.order.response={mode:'return',origin:goal};
    wounded.order.response={mode:'evade',goal};
    resting.order.response={mode:'recover'};
    showIds(support,returning,wounded,resting);
  });
  await page.waitForFunction(()=>document.querySelector('.memberAction[data-action=assist]'));
  assert.deepEqual(await $('.memberAction span').allTextContents(),['支援','归位','避险','警戒']);
  await shot('response');
  await $('.inspectRoster button').nth(2).click();
  await page.waitForFunction(()=>document.querySelector('#info [data-field=caption]')?.innerText.includes('避险'));
  await press('h');
  assert.equal(await page.evaluate(()=>army[2].order.type),'hold');
  // Sweep each race's actual data through the same inspector, including all hero forms.
  const count=await page.evaluate(()=>{
    let count=0;
    for(const [race,r] of DATA.races.entries()){
      const s=new Sim({map:Terrain.maps()[0],races:[race,0],fog:false,conquest:true});
      const g={sim:s,race,p:s.players[0],defs:r.defs,team:0};
      Inspection.reset();
      for(const [type,d] of Object.entries(r.defs)){
        const e=s._spawn(0,type,{x:35,y:35},true);
        for(const hero of d.building?[false]:[false,true]){
          e.hero=hero;e.level=hero?4:1;
          Inspection.render(g,[e]);
          const view=document.getElementById('info'),name=view.querySelector('h3').textContent;
          if(name!==(hero?d.heroTitle:d.name)||/undefined|NaN/.test(view.innerText))throw Error(r.name+' '+type+' '+view.innerText);
          for(const el of view.querySelectorAll('.inspectBody,.inspectHead h3,.inspectStats>div')){
            if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)throw Error('Overflow '+r.name+' '+type+' '+el.textContent);
          }
          count++;
        }
      }
    }
    return count;
  });
  assert.equal(count,48*2+44);
  assert.deepEqual(errors,[]);
  console.log('PASS',count,'forms, selection, codex, production overview, targeted cancellation, building and resource views');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
