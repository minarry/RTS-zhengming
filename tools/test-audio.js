// Optional real Web Audio test for the shipping file. Run node tools/test-audio.js
// after building. No requirement to have a specific OS voice or output device.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'msedge',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1366,height:820}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6500);
    await page.addInitScript(()=>{
      // Observe only our own audio output. Disable system speech for the portable path.
      const proto=AudioBufferSourceNode.prototype,original=proto.start;
      window.sounds=[];
      proto.start=function(when,offset,...rest){
        const b=this.buffer;
        sounds.push({secs:b.duration,rate:this.playbackRate.value,offset:offset||0,loop:this.loop});
        if(b.duration>60)window.bankWave=b;
        return original.call(this,when,offset,...rest);
      };
      if(window.speechSynthesis)Object.defineProperty(speechSynthesis,'getVoices',{value:()=>[]});
    });
    const open=async file=>page.goto(pathToFileURL(path.resolve(__dirname,'..',file)).href);
    const click=s=>page.locator(s).click();
    await open(process.argv[2]||'九州·争鸣.html');
    await page.evaluate(()=>UI.storage.put('mix',{captions:true,fx:.46}));
    await page.reload();
    await click('#tools .sound');
    assert.equal(await page.locator('#mixCaptions').count(),0);
    assert.equal(await page.locator('#mix-fx').inputValue(),'46');
    assert.equal(await page.locator('#mix-ambient').inputValue(),'64');
    await page.waitForFunction(()=>Sound.hasBank());
    await click('#mixTest-alert');
    await page.waitForFunction(()=>window.bankWave);
    const result=await page.evaluate(()=>{
      const data=bankWave.getChannelData(0),clips=Object.values(JZBank.offsets);
      const scale=bankWave.sampleRate/16000;
      return {count:clips.length,ok:clips.every(([start,len])=>{
        let peak=0;
        for(let i=Math.floor(start*scale);i<(start+len)*scale;i++)peak=Math.max(peak,Math.abs(data[i]));
        return peak>.04&&peak<1.3;
      })};
    });
    assert.deepEqual(result,{count:96,ok:true});
    for(const k of ['music','fx','voice'])await click('#mixTest-'+k);
    await click('#mixTest-ambient');
    assert.ok(await page.evaluate(()=>sounds.some(a=>a.secs===7.43&&!a.loop)));
    await page.locator('#mix-ambient').fill('37');
    await page.locator('#mix-fx').fill('23');
    await page.keyboard.press('Escape');await page.reload();await click('#tools .sound');
    assert.equal(await page.locator('#mix-fx').inputValue(),'23');
    assert.equal(await page.locator('#mix-ambient').inputValue(),'37');
    await click('#mixReset');await click('#mixClose');
    const audition=async selector=>{
      const n=await page.evaluate(()=>sounds.length);
      await click(selector);
      assert.ok(await page.evaluate(n=>sounds.length>n,n),'silent: '+selector);
    };
    await click('#codex');await audition('#hearUnit');
    assert.equal(await page.locator('#speechLine').count(),0);
    await audition('#heroVoice');await audition('#speechChoices [data-voice=e]');
    assert.equal(await page.locator('#speechChoices [data-voice=e]').getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');await click('#close');
    await click('#go');
    await page.waitForFunction(()=>sounds.some(a=>a.loop));
    const count=await page.evaluate(()=>sounds.filter(s=>s.secs>60).length);
    await page.keyboard.press('F1');
    await page.waitForFunction(n=>sounds.filter(s=>s.secs>60).length>n,count);
    assert.equal(await page.locator('#voiceLine').count(),0);
    await page.waitForFunction(()=>sounds.some(s=>s.secs===.46||s.secs===.39||s.secs===.78));
    await click('#clock .sound');await click('#mixMaster');
    assert.equal(await page.evaluate(()=>{const n=sounds.length;Sound.cast('blast',2,true,{unit:'ranged'});return sounds.length-n}),0);
    await click('#mixMaster');await click('#mixClose');
    const pair=await page.evaluate(()=>{
      const n=sounds.length;
      Sound.cast('aegis',0,true,{unit:'melee'});
      Sound.cast('fury',0,true,{unit:'sage'});
      return sounds.slice(n);
    });
    assert.equal(pair.length,10);
    await open('Jiuzhou-Chronicles.html');
    await click('[data-jr="vol:1"]');
    const original=await page.locator('.jrBio b').textContent();
    assert.ok(original);
    for(let i=0;i<4;i++){
      await audition('.jrListen');
      assert.equal(await page.locator('.jrBio b').textContent(),original);
    }
    await click('.jrMute');assert.equal(await page.locator('.mixRow').count(),5);
    assert.deepEqual(errors,[]);
    console.log('PASS: 96 offline phrases, 5 mix channels, terrain loops and harvesting, saved settings, unit and hero auditions, game and story, 2 simultaneous ultimates.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

