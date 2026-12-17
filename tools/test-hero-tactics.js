// Exercise the eight roster entries, tooltips, live E commands and field labels.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
    p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(14000);
    const url=pathToFileURL(path.resolve(__dirname,'..',process.argv[2]||'index.html')).href;
    await p.goto(url);
    const fields=await p.evaluate(()=>DATA.races.flatMap((r,race)=>Object.entries(r.defs)
      .filter(([,d])=>d.advanced?.tactic).map(([k,d])=>({race,k,...d.advanced.tactic}))));
    assert.equal(fields.length,8);
    for(const {race,k,name,kind,impact} of fields){
      await p.goto(url);
      await p.evaluate(r=>{
        const draw=Scene.prototype.draw;
        Scene.prototype.draw=function(dt){window.match=this.m;return draw.call(this,dt)};
        Chronicles.show('practice',r,'shrine');
      },race);
      await p.waitForFunction(r=>window.match?.race===r&&match.sim.tick>3,race);
      await p.evaluate(({k,impact})=>{
        const m=match,s=m.sim;m.rate=0;s.fog=false;m.p.tier=3;m.p.tech={forge:2,shrine:2};
        const a=s._spawn(0,k,{x:30,y:32},true);
        const t=s._spawn(1,'melee',{x:impact?36:32,y:32},true);
        s._spawn(0,'melee',{x:31,y:33},true);
        s._spawn(0,'ranged',{x:29,y:32},true);
        s._spawn(1,'ranged',{x:t.x-1,y:33},true);
        s._xp(a,280);s._promote(a);a.hp-=40;
        a.order={type:'attack',target:t.id};m.ids=[a.id];m.scene.center(a);m.lastHud=0;window.unit=a;
      },{k,impact});
      await p.waitForFunction(()=>document.querySelector('#orders button.advanced')?.innerText.includes(DATA.races[unit.race].defs[unit.type].advanced.name));
      for(const [width,height] of [[800,520],[1366,768]]){
        await p.setViewportSize({width,height});
        await p.locator('#orders button.advanced').hover();
        const tip=p.locator('#tip'),text=await tip.innerText();
        assert.ok(text.includes(name)&&text.includes('当前圈内'),text);
        const box=await tip.boundingBox();
        console.log(name,width,Math.floor(box.y),Math.floor(box.height));
        if(box.y<0)errors.push(kind+' '+width+' E overflow');
      }
      await p.mouse.move(120,120);
      await p.keyboard.press('e');
      await p.waitForFunction(k=>match.sim.tactics.some(t=>t.kind===k),kind);
      await p.evaluate(()=>{
        match.sim.step();
        const f=match.sim.tactics[0];
        match.scene.center(f);
        for(const fx of match.sim.effects)fx.age=.12;
      });
      await p.waitForFunction(()=>match.sim.tactics[0]?.source===unit.id);
      if(process.env.RTS_SCREEN_DIR){
        await p.waitForTimeout(200);
        await p.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,kind+'.png')});
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
