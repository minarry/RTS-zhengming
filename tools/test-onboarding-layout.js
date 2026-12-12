// Run with node tools/test-onboarding-layout.js [game.html]. No user profile is used.
'use strict';
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome'});
  try{
    const errors=[];
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(8000);
    await page.goto(pathToFileURL(path.resolve(__dirname,'..',process.argv[2]||'index.html')).href);
    if(await page.locator('#chronicles').isVisible())await page.click('[data-jr=home]');
    await page.click('#chronicleOpen');
    await page.click('[data-jr="vol:0"]');
    await page.waitForSelector('#jrHero');
    // Use every ending and enable reinforcements to exercise the longest pages.
    await page.evaluate(()=>{
      const save=Journey.merge(null,null,[]);
      for(let r=0;r<4;r++){
        save.branch[r]=0;save.practice[r]=3;save.squad[r+'-forge']=save.squad[r+'-shrine']=true;
        for(let j=0;j<4;j++)save.wins[r+'-'+j]={stars:3,choices:j===3?[0,1]:[],time:45};
      }
      for(const lesson of Drill.lessons)save.drill[lesson.id]=true;
      save.assist=true;
      UI.storage.put(Journey.format,save);
    });
    await page.reload();
    for(const [width,height] of [[720,480],[800,500],[960,600],[1280,720],[1366,768],[1600,720],[1920,1080],[390,844],[320,640]]){
      await page.setViewportSize({width,height});
      const issues=await page.evaluate(()=>{
        const issues=[],el=sel=>document.querySelector(sel),all=sel=>[...document.querySelectorAll(sel)];
        const large=innerWidth>=720;
        const fit=(root,stage,fixed)=>{
          if(fixed&&root.scrollHeight>root.clientHeight+1)issues.push(stage+' outer scroll');
          for(const n of [root,...root.querySelectorAll('button,nav,h1,h2,h3,article,div,p,section,summary,small')]){
            if(n.clientWidth>0&&n.scrollWidth>n.clientWidth+2)issues.push([stage,n.id||n.className||n.tagName,'overflow',n.scrollWidth-n.clientWidth]);
          }
        };
        const controls=selector=>{
          for(const n of all(selector)){
            const d=n.getBoundingClientRect();
            if(d.width&&!n.contains(document.elementFromPoint(d.x+d.width/2,d.y+d.height/2)))issues.push('covered '+n.textContent);
          }
        };
        UI.hide();UI.show('home');UI.$('guide').click();
        const panel=UI.$('panel'),h=panel.offsetHeight;
        for(const tab of all('[data-topic]')){
          tab.click();
          fit(panel,'guide',true);controls('#close,[data-topic]');
          if(panel.offsetHeight!==h||!el('#guidePages section:not([hidden])'))issues.push('unstable topic');
        }
        const headings=all('#guidePages h3').map(h=>h.textContent);
        for(const title of ['胜负与开局','逐鹿规则','采集与建造','选择与行军','视野与镜头','声音设置','快速调兵','守矿与练级','地形效果','远征与分矿','兵种与克制','集火与控场','自动施法','训练与晋升','科技分途','专精抉择']){
          if(!headings.includes(title))issues.push('missing guide topic '+title);
        }
        if(!el('#guidePages').textContent.includes('环境音'))issues.push('missing ambient sound help');
        UI.hide();UI.$('ruleBook').click();fit(panel,'rules',true);controls('#close,#rulesOK');UI.hide();
        const show=(name,r,i)=>{
          Chronicles.show(name,r,i);
          fit(UI.$('chronicles'),name+' '+r+' '+i,large);
          if(large)controls('.jrTop button,.jrGo button,.jrTile,.jrResultLine button,.jrRoute,.jrBio button');
        };
        for(const key of ['hub','record','epilogue'])show(key,0);
        if(all('.jrEcho').length!==8)issues.push('missing endings');
        if(large){
          const story=el('.jrLeaves'),turn=el('.jrScroll');
          if(story.scrollHeight>story.clientHeight+1){
            turn.click();if(story.scrollTop<=0)issues.push('cannot turn page');
            story.scrollTop=story.scrollHeight;
            turn.click();if(story.scrollTop!==0)issues.push('cannot return to start');
          }
        }
        for(let r=0;r<4;r++){
          show('train',r,'shrine');show('decision',r);
          for(let i=0;i<4;i++){
            show('volume',r,i);
            const art=el('#jrHero').getBoundingClientRect();
            if(art.height<60||art.top+1<el('.jrHistory').getBoundingClientRect().bottom||art.bottom>el('.jrBio').getBoundingClientRect().top+1)issues.push('hero overlap '+r+' '+i);
            const labels=all('.jrUnits span');
            for(const label of labels){
              if(label.scrollWidth>label.clientWidth+1)issues.push('split troop name '+label.textContent);
            }
            const footer=el('.jrGo').offsetTop;
            el('.jrRecall').open=true;
            if(large&&footer!==el('.jrGo').offsetTop)issues.push('moving start button');
            const text=el('.jrText');
            if(large){
              text.scrollTop=text.scrollHeight;
              if(el('.jrRecall p:last-child').getBoundingClientRect().bottom>text.getBoundingClientRect().bottom+1)issues.push('unreachable ending');
            }
          }
        }
        return issues;
      });
      console.log(width+'×'+height,issues.length,'layout issues');
      assert.deepEqual(issues,[]);
    }
    // Actual paused battle dialogs and their return paths, including the long ghost E.
    await page.setViewportSize({width:800,height:500});
    await page.evaluate(()=>Chronicles.show('volume',3,2));
    await page.click('[data-jr=start]');
    await page.waitForSelector('#jrAdvance');
    const check=async selectors=>{
      await page.waitForSelector(selectors.split(',')[0]);
      const visible=await page.evaluate(s=>[...document.querySelectorAll(s)].every(n=>{
        const r=n.getBoundingClientRect();
        return r.width&&r.bottom<=innerHeight&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),selectors);
      assert.ok(visible,selectors);
    };
    await check('#jrAdvance,[data-field=help]');
    await page.click('#jrAdvance');await check('#appoint,#holdSeat,#close');
    await page.click('#appoint');await page.keyboard.press('l');
    await check('[data-talent],#close');await page.keyboard.press('Escape');
    await page.keyboard.press('k');await check('#duelA,#duelB,#close');await page.keyboard.press('Escape');
    await page.keyboard.press('F4');await check('#cAtlas,#close');await page.keyboard.press('Escape');
    await page.click('[data-field=help]');await check('#jrContinue,#close');await page.click('#jrContinue');
    assert.deepEqual(errors,[]);
    console.log('PASS: teaching hub, both endings in records, 16 chapter pages, 16 guide topics including sound and terrain, battle popups');
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

