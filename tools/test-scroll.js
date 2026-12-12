// Optional end-to-end test for the standalone build. Requires Playwright and Chrome.
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const build=process.argv[2]||path.join(__dirname,'..','Sixiang-Conquest.html');
const html=fs.readFileSync(build,'utf8');

async function check(page,width,height){
  await page.setViewportSize({width,height});
  const x=Math.floor(width/2),y=Math.floor(height/2);
  const mouse=page.mouse;
  const waitFrames=()=>page.evaluate(()=>new Promise(resolve=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  }));
  const position=()=>page.evaluate(()=>[window.camera.cx,window.camera.cy]);
  const move=async(px,py,dx,dy,label)=>{
    await mouse.move(x,y);
    await page.evaluate(()=>window.camera.center({x:22,y:22}));
    await waitFrames();
    const before=await position();
    await mouse.move(px,py);
    await waitFrames();
    const after=await position();
    const dir=after.map((value,i)=>Math.abs(value-before[i])<0.01?0:Math.sign(value-before[i]));
    assert.deepEqual(dir,[dx,dy],label+' '+width+'×'+height+' at '+px+','+py+' got '+dir);
  };
  await mouse.move(x,y);
  await waitFrames();
  const top=await page.locator('#bar').boundingBox(),dock=await page.locator('#dock').boundingBox();
  await move(x,1,0,-1,'page top');
  await move(x,height-1,0,1,'page bottom');
  await move(1,y,-1,0,'left');
  await move(width-1,y,1,0,'right');
  for(const dx of [-1,1])for(const dy of [-1,1])
    await move(dx<0?1:width-1,dy<0?1:height-1,dx,dy,'corner');
  await move(x,Math.ceil(top.height)+4,0,-1,'field top');
  await move(x,Math.floor(dock.y)-4,0,1,'field bottom');
  await move(x,Math.floor(top.height/2),0,0,'resources');
  await move(x,Math.floor(dock.y+dock.height/2),0,0,'unit info');
  await move(x,y,0,0,'field centre');
  const mm=await page.locator('#minimap').boundingBox();
  await mouse.move(mm.x+mm.width*.5,mm.y+mm.height*.5);
  await mouse.down();
  await mouse.move(mm.x+mm.width*.5,height-3);
  await waitFrames();
  const here=await position();
  await waitFrames();
  assert.deepEqual(await position(),here,'dragging minimap must not pan twice');
  await mouse.up();
  await mouse.move(x,1);
  await waitFrames();
  await page.keyboard.press('Escape');
  await page.locator('#resume').waitFor({state:'visible'});
  const paused=await position();
  await page.keyboard.press('Escape');
  await waitFrames();
  assert.deepEqual(await position(),paused,'pause must clear pending edge movement');
  console.log('PASS',width+'×'+height,'page, field, corners, HUD, minimap drag, resume');
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true,timeout:12000});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.setContent(html);
    // Read coordinates from the running scene. All input is delivered by the browser.
    await page.evaluate(()=>{
      const draw=Scene.prototype.draw;
      Scene.prototype.draw=function(dt){window.camera=this;return draw.call(this,dt)};
    });
    await page.locator('#go').click();
    await page.locator('#game').waitFor({state:'visible'});
    for(const [w,h] of [[1280,720],[1920,1080],[960,600]])await check(page,w,h);
    assert.deepEqual(errors,[]);
  }finally{
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
