// Optional, ~3 minutes real time. Exercise full game in two isolated Chrome
// windows. Use a loopback relay and normal resources, production and input.
'use strict';
const {chromium}=require('playwright'),{once}=require('node:events');
const {createServer}=require('../server');
const assert=require('node:assert/strict');
(async()=>{
 const server=createServer();
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
   browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true,timeout:12000});
   const pages=await Promise.all([0,1].map(()=>browser.newPage({viewport:{width:1280,height:720}})));
   const [host,guest]=pages,errors=[];
   for(const page of pages){
     page.on('pageerror',e=>errors.push(e.message));
     page.setDefaultTimeout(10000);
     await page.goto(origin);
     await page.evaluate(()=>{
       const draw=Scene.prototype.draw;
       Scene.prototype.draw=function(dt){window.match=this.m;return draw.call(this,dt)};
     });
     await page.click('#pvp');
   }
   await host.selectOption('#maps','5');await host.selectOption('#opponent','3');
   await host.click('#go');
   const code=await host.locator('#panel .code').textContent();
   await guest.click('#join');await guest.fill('#code',code);await guest.press('#code','Enter');
   await Promise.all(pages.map(p=>p.waitForFunction(()=>window.match?.sim.tick>5)));
   await host.keyboard.press('Space');await host.keyboard.press('d');
   await Promise.all(pages.map(p=>p.waitForFunction(()=>match.sim.war?.shield[0]>match.sim.time)));
   await guest.keyboard.press('F2');await guest.keyboard.press('Tab');
   await guest.waitForSelector('#outlook');
   const tick=await guest.evaluate(()=>match.sim.tick);
   const map=await guest.locator('#outlook').boundingBox();
   await guest.mouse.click(map.x+map.width*.5,map.y+map.height*.51,{button:'right'});
   await guest.keyboard.down('Shift');
   await guest.mouse.click(map.x+map.width*.41,map.y+map.height*.41,{button:'right'});
   await guest.keyboard.up('Shift');
   await Promise.all(pages.map(p=>p.waitForFunction(t=>match.sim.tick>t&&match.sim.entities.some(e=>e.team===1&&e.order?.waypoints?.length===1),tick)));
   await guest.keyboard.press('Tab');await guest.keyboard.press('s');
   console.log('Live map synced with queued orders');
   const age=async n=>{
     await host.keyboard.press('Space');
     await host.waitForFunction(()=>!match.sim.upgradeError(match.sim.get(match.p.base)),null,{timeout:125000});
     await host.keyboard.press('u');
     await Promise.all(pages.map(p=>p.waitForFunction(n=>match.sim.players[0].tier===n,n,{timeout:60000})));
     console.log('Capital synced',n);
   };
   await age(2);
   const select=async()=>{
     await host.keyboard.press('F4');
     await host.locator('[data-order="forge"]').click({timeout:65000});
   };
   for(const type of ['temple','forge']){
     await select();
     await host.waitForFunction(type=>match.action?.what===type,type);
     const tile=await host.evaluate(type=>{
       const sim=match.sim,s=match.scene,b=sim.get(match.p.base),w=sim.get(match.ids[0]),opts=[];
       for(let y=1;y<sim.map.h-1;y++)for(let x=1;x<sim.map.w-1;x++){
         const p=s.screen({x,y});
         if(p.y<s.top+50||p.y>s.h-s.bottom-90||p.x<80||p.x>s.w-80)continue;
         if(Math.hypot(b.x-x,b.y-y)<4.1||!sim.canBuild(0,type,x,y))continue;
         if(sim.map.nodes.some(n=>Math.hypot(n.x-x,n.y-y)<3.2))continue;
         opts.push({p,cost:Math.hypot(w.x-x,w.y-y)});
       }
       return opts.sort((a,b)=>a.cost-b.cost)[0]?.p;
     },type);
     assert(tile,'no building site');
     await host.mouse.click(tile.x,tile.y);
     await Promise.all(pages.map(page=>page.waitForFunction(type=>match.sim.entities.some(e=>e.team===0&&e.type===type&&e.progress===1),type,{timeout:48000})));
     console.log('Built and synced',type);
   }
   await select();
   await Promise.all(pages.map(page=>page.waitForFunction(()=>match.sim.players[0].tech.forge===1,null,{timeout:28000})));
   console.log('Research synced');
   const id=await host.evaluate(()=>match.ids[0]);
   await host.keyboard.press('Control+3');
   await age(3);
   await host.keyboard.press('3');
   await host.waitForFunction(id=>match.ids[0]===id,id);
   await host.waitForFunction(()=>match.sim.canTrain(match.sim.get(match.ids[0]),'titan'),null,{timeout:60000});
   await host.keyboard.press('w');
   await Promise.all(pages.map(page=>page.waitForFunction(()=>match.sim.entities.some(e=>e.team===0&&e.type==='titan'),null,{timeout:36000})));
   await guest.keyboard.press('Escape');await guest.click('#quit');
   await Promise.all(pages.map(page=>page.waitForFunction(()=>match.ended)));
   const reports=await Promise.all(pages.map(p=>p.evaluate(()=>({winner:match.sim.winner,tick:match.sim.tick,players:match.sim.players,score:match.sim.war.score,camps:match.sim.war.camps,ready:match.sim.war.ready,elite:match.sim.entities.find(e=>e.type==='titan').id}))));
   assert.deepEqual(reports[0],reports[1]);
   assert.equal(reports[0].winner,0);
   assert.deepEqual(errors,[]);
   console.log('PASS 2 browser contexts, real-time construction, technology, elite and winner match. Tick',reports[0].tick);
 }finally{
   await browser?.close();
   server.endGames();server.close();server.closeAllConnections();
 }
})().catch(e=>{console.error(e);process.exitCode=1});

