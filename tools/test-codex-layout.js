// Offline in-game guide. Usage: node tools/test-codex-layout.js [game.html]
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

(async()=>{
  const browser=await chromium.launch({channel:process.env.RTS_BROWSER||'chrome',headless:true});
  try{
    const p=await browser.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(8000);
    await p.goto(pathToFileURL(path.resolve(__dirname,'..',process.argv[2]||'index.html')).href);
    if(await p.locator('#chronicles').isVisible())await p.click('[data-jr="home"]');
    await p.click('#codex');
    const snap=async name=>{
      if(process.env.RTS_SCREEN_DIR)await p.screenshot({path:path.join(process.env.RTS_SCREEN_DIR,'book-'+name+'.png')});
    };
    for(const [width,height] of [[800,520],[960,600],[1280,720],[1366,768],[1920,1080],[390,844]]){
      await p.setViewportSize({width,height});
      const issues=await p.evaluate(()=>{
        const $=id=>document.getElementById(id),errors=[];
        const narrow=innerWidth<=740,anchor=$('panel').getBoundingClientRect();
        const validate=(id,stage)=>{
          const el=$(id),rect=el.getBoundingClientRect();
          const fixed=!(narrow&&['techAtlas','codexBody'].includes(id));
          if(el.scrollWidth>el.clientWidth+1||fixed&&el.scrollHeight>el.clientHeight+1)
            errors.push(stage+' '+id+' overflow '+[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
          if(id==='panel'&&(rect.y!==anchor.y||rect.height!==anchor.height||rect.bottom>innerHeight||rect.right>innerWidth))
            errors.push(stage+' unstable dialog');
        };
        for(const [r,race] of DATA.races.entries()){
          $('factions').children[r].click();
          $('atlasUnits').click();
          for(const id of ['panel','codexBody','roster','catalog'])validate(id,r);
          if($('roster').getBoundingClientRect().bottom>$('catalog').getBoundingClientRect().bottom+1)
            errors.push(r+' roster overlaps details');
          if($('roster').children.length!==23)errors.push(r+' wrong roster size');
          for(const btn of $('roster').children){
            btn.click();
            const type=btn.dataset.unitType,d=race.defs[type],name=race.name+d.name;
            if(btn.scrollWidth>btn.clientWidth+1||btn.scrollHeight>btn.clientHeight+1)errors.push(name+' clipped button');
            for(let i=0;i<3;i++){
              if(i)$('exhibit').children[i].click();
              validate('panel',name);validate('character',name);validate('entry',name+'/'+i);
              const text=$('entry').innerText;
              if(text.includes('undefined')||!text.includes(d.name))errors.push(name+' missing entry');
              if(i===1&&d.skill&&!text.includes(d.skill.desc))errors.push(name+' missing Q');
              if(i===2&&d.advanced){
                const e=d.advanced;
                const expected=[d.heroTitle,e.name,e.baseDesc,e.callDesc,e.signature.name,e.signature.desc];
                if(e.parts)expected.push(Affinity.describe(e.parts));
                if(!expected.every(s=>text.includes(s)))errors.push(name+' missing E');
                if(e.tactic){
                  const field=$('entry').querySelector('[data-field]');
                  field.click();validate('entry',name+'/阵法');
                  if(![e.tactic.desc,e.tactic.counter,e.tactic.advice].every(s=>$('entry').innerText.includes(s)))errors.push(name+' missing tactic');
                  field.click();
                  if(!$('entry').innerText.includes(e.callDesc))errors.push(name+' lost E');
                }
              }
            }
          }
          $('atlasPaths').click();
          validate('panel',r);validate('techAtlas',r);
          const root=$('techAtlas');
          root.querySelector('[data-mode=map]').click();
          const tiles=[...root.querySelectorAll('[data-tech]')];
          if(tiles.length!==34||new Set(tiles.map(v=>v.dataset.tech)).size!==34)errors.push('incomplete technology map');
          const board=root.querySelector('.ttMap');
          if(board.scrollWidth>board.clientWidth+1)errors.push(r+' tree too wide');
          for(const el of tiles){
            // The line to the next row extends outside the tile by design.
            const a=el.getBoundingClientRect();
            for(const child of el.querySelectorAll('canvas,strong,small,.ttSeal')){
              const b=child.getBoundingClientRect();
              if(b.width&&(b.top<a.top-1||b.bottom>a.bottom+1||b.left<a.left-1||b.right>a.right+1))
                errors.push(r+' clipped '+el.dataset.tech+' '+child.tagName);
            }
            if(tiles.some(t=>{
              const b=t.getBoundingClientRect();
              return el!==t&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
            }))errors.push('overlap '+el.dataset.tech);
          }
          root.querySelector('[data-mode=compare]').click();
          if(!narrow){
            for(const css of ['.schoolUnits','.buildingPrice','.study:first-child','.study:last-child']){
              const [a,b]=root.querySelectorAll(css);
              if(Math.abs(a.getBoundingClientRect().y-b.getBoundingClientRect().y)>1)errors.push(r+' mismatched rows '+css);
            }
          }
          root.querySelector('[data-mode=map]').click();
        }
        return errors;
      });
      assert.deepEqual(issues,[],width+'×'+height+': '+issues.slice(0,5).join(', '));
      await snap('paths-'+width);
      if(width===1366||width===390){
        const root=p.locator('#techAtlas');
        const click=selector=>root.locator(selector).first().click();
        const search=root.locator('input[type=search]');
        await search.fill('判官');await search.press('Enter');
        assert.equal(await root.locator('.ttProfile h3').innerText(),'判官');
        await click('[data-mode=table]');
        assert.equal(await root.locator('tbody tr').count(),12);
        await click('[data-sort="7"]');
        const ranges=await root.locator('tbody tr').evaluateAll(rows=>rows.map(row=>Number(row.cells[7].innerText)));
        assert.deepEqual(ranges,ranges.slice().sort((a,b)=>a-b));
        await click('[data-list=cost]');
        await click('[data-row=avatar] [data-go=shrine1]');
        assert.equal(await root.locator('.ttProfile h3').innerText(),'饮魂');
        await click('[data-mode=table]');await click('[data-list=spells]');
        await click('[data-row=avatar] [data-play="2"]');
        assert.match(await p.locator('#exhibit .active').innerText(),/英雄技/);
        await p.click('#atlasPaths');
        await click('[data-mode=map]');
        await click('[data-tech=res2]');
        assert.match(await root.locator('.ttInfo').innerText(),/魂火支出/);
        await click('[data-mode=map]');
        if(width===1366){
          const found=await root.evaluate(el=>{
            const issues=[];
            for(let race=0;race<4;race++){
              document.getElementById('factions').children[race].click();
              for(const b of el.querySelectorAll('[data-tech]')){
                b.click();
                const n=b.dataset.tech,d=DATA.races[race].defs[n],info=el.querySelector('.ttInfo');
                if(!info.innerText||/undefined|NaN/.test(info.innerText)||info.scrollWidth>info.clientWidth+1)issues.push([race,n]);
                if(d){
                  el.querySelector('[data-page=stats]').click();
                  if(!info.innerText.includes(d.name)||/undefined|NaN/.test(info.innerText)||
                     d.skill&&![d.skill.name,d.advanced.name,d.advanced.signature.name].every(v=>info.innerText.includes(v)))issues.push([race,n,'stats']);
                }
              }
            }
            return issues;
          });
          assert.deepEqual(found,[]);
        }
      }
      await p.click('#techAtlas [data-tech="avatar"]');
      await p.click('#techAtlas [data-route="avatar"]');
      await p.click('#entry [data-demo="1"]');
      await snap('skill-'+width);
      await p.locator('#exhibit button').nth(2).click();
      await snap('hero-'+width);
      await p.click('#entry [data-path="shrine"]');
      assert.ok(await p.locator('#techAtlas').isVisible());
      await p.click('#atlasUnits');
      assert.equal(await p.locator('#codexBody').evaluate(el=>el.scrollTop),0);
      if(width<=740){
        await p.click('#roster [data-unit-type="station"]');
        await p.click('#toRoster');
        assert.ok(await p.locator('#roster [data-unit-type="station"]').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS in-game guide: 92 entries × 3 demos, 136 nodes, 8 paths, 6 screen sizes, search, sorting, route and hero links.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
