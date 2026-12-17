// Optional end-to-end check using Chrome's virtual monitors and real pointer lock.
// node tools/test-battle-display.js [index.html | 九州·争鸣.html]
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const entry=pathToFileURL(path.resolve(__dirname,'..',process.argv[2]||'index.html')).href;

async function check(dual){
  const screen='{1366x768}';
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true,
    args:['--screen-info='+screen.repeat(dual?2:1)]});
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    const click=async s=>{
      // Under lock Chrome sends all native clicks to the arena. Move the
      // physical mouse to drive the in-game cursor instead of locator checks.
      if(!await page.evaluate(()=>!!document.pointerLockElement))return page.click(s);
      const b=await page.locator(s).boundingBox();
      await page.mouse.click(b.x+b.width/2,b.y+b.height/2);
    };
    const key=k=>page.keyboard.press(k);
    const mouse=page.mouse;
    const lock=async expected=>{
      await page.waitForFunction(want=>!!document.pointerLockElement===want&&
        document.getElementById('battlePointer').hidden!==want,expected);
      if(expected)assert.equal(await page.evaluate(()=>document.pointerLockElement.id),'arena');
    };
    const full=expected=>page.waitForFunction(want=>!!document.fullscreenElement===want,expected);
    await page.goto(entry);
    assert.equal(await page.evaluate(()=>window.screen.isExtended),dual);
    await page.evaluate(()=>{
      window.lockRequests=0;
      const request=Element.prototype.requestPointerLock;
      Element.prototype.requestPointerLock=function(...args){lockRequests++;return request.apply(this,args)};
      document.getElementById('game').addEventListener('pointermove',e=>window.nativeMove=e.isTrusted);
      const draw=Scene.prototype.draw;
      Scene.prototype.draw=function(dt){window.camera=this;return draw.call(this,dt)};
      const command=Sim.prototype.command;
      window.ordersSent=[];
      Sim.prototype.command=function(team,cmd){
        if(team===0)ordersSent.push(cmd);
        return command.call(this,team,cmd);
      };
    });
    await click('#go');
    await full(true);await lock(false);
    await page.waitForFunction(()=>window.camera?.visible.length);
    await mouse.move(400,300);await mouse.move(700,400,{steps:12});
    assert.deepEqual(await page.evaluate(()=>[lockRequests,nativeMove,camera.mouse.x,camera.mouse.y]),
      [0,true,700,400],'start in fullscreen with unmodified native events');
    const scroll=await page.evaluate(()=>{
      const {cx,cy,over,edgePointer}=camera;
      camera.over=true;
      const probe=x=>{
        camera.center({x:20,y:20});
        const before=camera.cx;
        camera.edgePointer={x,y:310};
        camera.pan(.02);
        return (camera.cx-before)*camera.z/(740*.02);
      };
      const speeds=[1,19,32,1346].map(probe);
      Object.assign(camera,{cx,cy,over,edgePointer});
      return speeds.map(s=>Math.round(s*100)/100);
    });
    assert.deepEqual(scroll,dual?[-1,-.5,0,.5]:[-1,0,0,0],'extended screen edge ramp');
    await key('p');await lock(false);
    await click('#resume');await lock(false);
    await click('#clock .sound');await click('#mixClose');await lock(false);
    assert.equal(await page.evaluate(()=>lockRequests),0,'menus must not enable pointer lock');
    if(dual){
      await key('F8');await lock(true);
      await mouse.move(550,330);
      assert.equal(await page.evaluate(()=>nativeMove),false,'explicit opt-in routes the virtual cursor');
    }
    await click('#rate');
    assert.equal(await page.textContent('#rate'),'1.5×');
    const box=await page.evaluate(()=>{
      const dots=camera.visible.filter(v=>v.team===0&&!v.building).map(v=>{
        const p=camera.screen(v);return [p.x,p.y-(v.air?47:20)*camera.z];
      });
      const xs=dots.map(p=>p[0]),ys=dots.map(p=>p[1]);
      return [Math.min(...xs)-14,Math.min(...ys)-14,Math.max(...xs)+14,Math.max(...ys)+14];
    });
    await mouse.move(box[0],box[1]);await mouse.down();
    assert(await page.evaluate(()=>!!camera.drag),'start box selection');
    await mouse.move(box[2],box[3]);await mouse.up();
    assert(await page.evaluate(()=>!camera.drag&&camera.m.ids.length>0&&
      camera.m.ids.every(id=>!camera.sim.get(id).building)),'select units');
    await mouse.click(734,317,{button:'right'});
    assert.equal(await page.evaluate(()=>ordersSent.at(-1)?.type),'move');
    const z=await page.evaluate(()=>camera.z);
    await mouse.wheel(0,-90);
    await page.waitForFunction(old=>camera.z!==old,z);
    const mm=await page.locator('#minimap').boundingBox();
    await mouse.move(mm.x+mm.width*.45,mm.y+mm.height*.45);await mouse.down();
    const cx=await page.evaluate(()=>camera.cx);
    assert(await page.evaluate(()=>camera.mapDrag),'minimap capture');
    await mouse.move(mm.x+mm.width*.7,mm.y+mm.height*.5);
    assert.notEqual(await page.evaluate(()=>camera.cx),cx);
    await mouse.move(525,365);await mouse.up();
    assert(!await page.evaluate(()=>camera.mapDrag),'release outside minimap');
    if(dual){
      await mouse.move(1800,1000);
      assert.deepEqual(await page.evaluate(()=>[camera.edgePointer?.x,camera.edgePointer?.y]),[1365,767]);
      await mouse.move(1780,980);
      assert.deepEqual(await page.evaluate(()=>[camera.edgePointer?.x,camera.edgePointer?.y]),[1345,747]);
      await key('F8');await lock(false);
      await mouse.move(610,340);
    }
    await full(true);
    await mouse.move(620,345);
    assert.deepEqual(await page.evaluate(()=>[nativeMove,camera.mouse.x,camera.mouse.y,camera.wideEdge]),
      [true,620,345,dual],'native cursor and scroll margin restored');
    await key('F8');await lock(true);
    await key('p');await lock(false);
    await click('#resume');await lock(true);
    await click('#pause');await lock(false);
    await click('#quit');await click('.lastSkip');await click('#leave');
    await full(false);await lock(false);
    await page.waitForSelector('#home');
    if(dual){
      // A denied request must leave native input and the match usable.
      await page.evaluate(()=>{
        const deny=()=>Promise.reject(new DOMException('Denied','NotAllowedError'));
        document.getElementById('arena').requestPointerLock=deny;
        document.documentElement.requestFullscreen=deny;
      });
      await click('#go');await full(false);await lock(false);
      await key('F8');await lock(false);
      await page.waitForFunction(()=>document.getElementById('toast').textContent.includes('未能锁定'));
      await click('#rate');
      assert.equal(await page.textContent('#rate'),'1.5×');
      await click('#pause');
      await page.evaluate(()=>{
        delete document.getElementById('arena').requestPointerLock;
        delete document.documentElement.requestFullscreen;
      });
      await click('#resumeFull');await full(true);
      await key('F8');await lock(true);
      await page.evaluate(()=>document.exitPointerLock());await lock(false);
      await mouse.click(660,345);await lock(false);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',dual?'dual screens, bounded cursor, HUD, selection, orders, zoom, minimap, denial/retry':'single screen, native cursor, optional lock','and fullscreen lifecycle');
  }finally{await browser.close()}
}
(async()=>{await check(false);await check(true)})().catch(e=>{console.error(e);process.exitCode=1});
