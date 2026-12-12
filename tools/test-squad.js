// Browser regression for the formation study panel in the chronicles.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true});
  try{
    const p=await b.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('requestfailed',e=>{if(e.url().endsWith('.webp'))errors.push(e.url())});
    const file=f=>path.resolve(__dirname,'..',f);
    await p.goto(pathToFileURL(file(process.argv[2]||'index.html')).href);
    if(!await p.evaluate(()=>!!globalThis.Squad)){
      await p.addStyleTag({path:file('src/squad.css')});
      await p.addScriptTag({path:file('src/squad.js')});
    }
    if(!await p.locator('#chronicles').isVisible())await p.click('#chronicleOpen');
    await p.click('.jrNav [data-jr="squad"]');
    await p.waitForSelector('#chronicles .sqView');
    // Keep the real host and styles, but intercept progress writes and battle launches.
    await p.evaluate(()=>{
      const host=document.querySelector('#chronicles');
      window.read=[];window.practice=[];
      window.openStudy=done=>Squad.open(host,{done,onRead:(...a)=>window.read.push(a),onPractice:(...a)=>window.practice.push(a),onExit:()=>host.replaceChildren()});
      window.openStudy([]);
    });
    const shot=async name=>{
      if(process.env.RTS_SCREEN_DIR)await p.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,name+'.png')});
    };
    for(const [width,height] of [[800,500],[960,600],[1280,720],[1366,768],[1920,1080]]){
      await p.setViewportSize({width,height});
      const boxes=await p.evaluate(()=>{
        const click=s=>document.querySelector('[data-sq="'+s+'"]').click();
        const output=[];
        const root=document.querySelector('#chronicles .sqView');
        const checkLayout=()=>{
          for(const e of root.querySelectorAll('.sqHead,.sqBanner,.sqBranches,.sqBody,.sqInner,.sqReadout,.sqFoot')){
            if(e.scrollWidth>e.clientWidth+1)throw Error('wide '+e.className+' at '+innerWidth);
            if(e.scrollHeight>e.clientHeight+1 && getComputedStyle(e).overflowY!=='auto')throw Error('clipped '+e.className+' at '+innerWidth);
          }
          for(const e of root.querySelectorAll('.sqBranches button,.sqFoot button,.sqMoves button,.sqStages button')){
            const box=e.getBoundingClientRect();
            if(!e.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)))throw Error('unreachable '+e.textContent+' at '+innerWidth);
          }
        };
        for(let i=0;i<8;i++){
          click('race'+(i>>1));click(i%2?'shrine':'forge');
          for(let j=0;j<4;j++){
            click('phase'+j);
            if(j===3){
              const [straight,mixed]=Squad.pivotWins[i];
              const active=root.querySelector('.sqPivot [aria-pressed="true"]');
              if(active.dataset.sq!==(mixed>straight?'mix1':'mix0'))throw Error('pivot default '+i);
              for(const cfg of ['mix1','mix0']){click(cfg);checkLayout()}
            }
            const f=Squad.formation(i,j,false);
            const n=f.units.reduce((a,t)=>a+DATA.races[i>>1].defs[t].pop,0);
            if(n!==[5,10,14,14][j])throw Error('population');
            checkLayout();
            output.push([root.scrollWidth-root.clientWidth,root.scrollHeight-root.clientHeight]);
            click('build');
            checkLayout();
            const recipe=[...root.querySelectorAll('.sqRecipe strong')].map(node=>node.textContent).join('');
            if(recipe.includes('二级主城')!==(j>=1)||recipe.includes('三级主城')!==(j>=2))throw Error('upgrade gates '+i+','+j);
          }
          click('all');
          checkLayout();
          if(document.querySelectorAll('.sqPortrait').length!==12)throw Error('roster');
          for(const el of document.querySelectorAll('.sqPortrait')){
            el.click();
            for(const mode of [0,1,2]){
              click('move'+mode);
              const s=document.querySelector('.sqRoll').textContent;
              if(!s||/NaN|undefined|晋升英雄后|达到 4 级/.test(s))throw Error('broken probe '+s);
              if(mode===2){
                const type=el.dataset.sq.slice(5),r=i>>1,line=DATA.races[r];
                const def=line.defs[type],branch=def.advanced.branch;
                for(const rank of [0,1,2]){
                  const trial={},tech={forge:0,shrine:0};
                  tech[branch]=rank;
                  const value=Squad.resolve(r,type,'advanced',0,'low',tech,trial);
                  if(!trial.hero||trial.level!==4||trial.call!==line.paths[branch].call.name+'号令')throw Error('promotion '+def.name+' '+value);
                }
                if(!document.querySelector('.sqOrder').textContent.includes(line.paths[branch].call.name))throw Error('missing call');
              }
            }
          }
          root.querySelector('.sqOrder summary').click();click('probe');
          if(!root.querySelector('.sqOrder[open]'))throw Error('lost hero details during trial');
          checkLayout();click('probe');
          click('phase2');click('read');click('practice');checkLayout();
        }
        return output;
      });
      const overflow=Math.max(...boxes.map(x=>x[0]));
      assert(overflow<=1);
      assert(boxes.every(([,y])=>y<=1),'unexpected outer scroll at '+width);
      console.log('viewport',width,'max overflow',overflow,'max scroll',Math.max(...boxes.map(x=>x[1])));
      await shot('squad'+width);
    }
    const click=k=>p.locator('[data-sq="'+k+'"]').first().click();
    await click('race1');await click('shrine');await click('phase2');
    await click('probe');await p.selectOption('[data-try=target]','2');
    const without=await p.locator('.sqRoll em').textContent();
    await p.selectOption('[data-try=state]','slow');
    const slowed=await p.locator('.sqRoll em').textContent();
    assert(parseInt(slowed.match(/\d+/)[0])>parseInt(without.match(/\d+/)[0]));
    await shot('squadVenom');
    await click('race3');await click('forge');await click('phase0');
    await click('move1');
    assert.match(await p.locator('.sqRoll em').textContent(),/免疫/);
    await click('race0');await click('shrine');await click('phase2');await click('move2');
    assert.match(await p.locator('.sqOrder').textContent(),/齐射号令.*专精.*5 格.*8 人/);
    assert.match(await p.locator('.sqRoll em').textContent(),/普攻快 1.2 秒/);
    await shot('squadHero');
    await click('race3');await click('forge');
    await click('phase3');await shot('squadPivot');await click('build');await shot('squadRecipe');
    const [read,practice]=await p.evaluate(()=>[window.read,window.practice]);
    assert.equal(read.length,8);
    assert.deepEqual(read,practice.slice(0,8));
    await p.evaluate(()=>openStudy(['0-forge','1-shrine']));
    assert.match(await p.locator('.sqSave').textContent(),/已研习铁壁/);
    await click('read');await click('race1');
    assert.equal(await p.locator('.sqSave').textContent(),'记下此阵');
    await click('shrine');await click('read');
    assert.match(await p.locator('.sqSave').textContent(),/已研习蛮荒/);
    assert.equal(await p.evaluate(()=>window.read.length),8);
    assert.deepEqual(errors,[]);
    await click('back');
    assert.equal(await p.locator('.sqView').count(),0);
    console.log('PASS eight schools, all formations, portraits, spells and counters');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
