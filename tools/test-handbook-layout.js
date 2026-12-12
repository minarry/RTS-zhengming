// Run node tools/build-handbook.js first. Requires Playwright and Chrome.
'use strict';
const {chromium}=require('playwright');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const file=process.argv[2]||resolve(__dirname,'..','九州·争鸣兵种全鉴.html');

function checkLayout(){
  const el=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const rect=s=>el(s).getBoundingClientRect();
  const check=(ok,why)=>{if(!ok)throw Error(innerWidth+'×'+innerHeight+' '+why)};
  const fits=e=>e.scrollWidth<=e.clientWidth+1;
  const tab=i=>el('[data-tab="'+i+'"]').click();
  const choose=(id,v)=>{
    const field=el('#'+id);field.value=v;
    field.dispatchEvent(new Event(field.tagName==='SELECT'&&!field.closest('.filters')?'change':'input'));
  };
  const selected=()=>{
    const a=rect('.unit.on'),list=rect('#list');
    check(a.top>=list.top-1&&a.left>=list.left-1&&a.bottom<=list.bottom+1&&a.right<=list.right+1,'名录选中项不可见');
    check(el('.unit.on b').textContent===el('.hero h2').textContent,'详情不同步');
  };
  tab(0);el('#reset').click();
  check(rect('aside').bottom<=innerHeight+1,'名录过高');
  const ctx=document.createElement('canvas').getContext('2d');
  for(const menu of all('.selects select')){
    const style=getComputedStyle(menu);ctx.font=style.font;
    const space=menu.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    for(const opt of menu.options)check(ctx.measureText(opt.textContent).width<=space+1,'筛选文字被截断 '+opt.textContent);
  }
  const cards=all('.unit');
  for(const button of cards){
    button.click();selected();
    const name=el('.hero h2').textContent;
    check(rect('.desc').right<=rect('.crest canvas').left&&rect('.crest canvas').right<=rect('.hero').right,name+' 立绘越界');
    for(const art of all('#detail canvas'))check(Math.abs(art.offsetWidth-art.offsetHeight)<=1,name+' 插画比例');
    check(rect('.skill-head canvas').left>=rect('.skill:last-child .names').right-1,name+' 英雄技标题');
    check(all('.numbers,.skill,.growth .tablebox').every(fits),name+' 信息溢出');
    check(all('.skill').length===2&&all('.growth tbody tr').length===3,name+' 详情不完整');
    for(const target of all('#target optgroup')){
      choose('target',target.lastChild.value);
      check(fits(el('#calc .tablebox'))&&all('#calc tbody tr').length===3,name+' 对阵 '+target.label);
    }
  }
  el('[data-f="3"]').click();selected();
  choose('search','无匹配内容');check(el('#detail .empty'),'缺少无结果状态');
  el('#reset').click();choose('air','空中');selected();el('#reset').click();
  function scrollTables(){
    check(fits(document.documentElement),'页面横向溢出');
    for(const table of all('#reader .tablebox')){
      if(fits(table))continue;
      const first=table.querySelector('th'),left=first.getBoundingClientRect().left;
      table.scrollLeft=table.scrollWidth;
      check(table.scrollLeft>0&&Math.abs(first.getBoundingClientRect().left-left)<1,'宽表首列未固定');
      table.scrollLeft=0;
    }
  }
  for(const i of [1,2]){
    tab(i);scrollTables();
    const table=el('.big'),rows=all('.big tbody tr').length;
    check(rows===i*cards.length,'总表不完整');
    if(rect('.big').height<=252)table.scrollIntoView();
    check(rect('.big').bottom<=innerHeight+1,'表格滚动条在屏外');
    if(innerWidth>=1280||(i===2&&innerWidth<=760))check(fits(table),'总表超宽');
    table.scrollTop=table.scrollHeight;
    check(rect('.big th').top>=rect('.big').top,'表头随内容滚走');
    el('[data-sort="1"]').click();el('[data-sort="1"]').click();
    check(el('th[aria-sort="descending"]'),'表头排序');
    choose('race','鬼族');choose('kind',el('#kind').options[1].value);
    choose('q','无匹配内容');check(el('#rows .empty'),'总表无结果');
    choose('q','');choose('kind','');el('.big .link').click();selected();
  }
  for(const i of [3,4,5]){
    tab(i);scrollTables();
    for(const link of all('.pages a')){
      const section=el(link.hash);
      check(section&&fits(section)&&fits(section.querySelector('h3')),'章节越界 '+link.textContent);
      link.click();check(section.getBoundingClientRect().top<innerHeight,'章节定位 '+link.textContent);
    }
  }
  return cards.length;
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    for(const [width,height] of [[320,640],[390,844],[768,650],[960,600],[1280,720],[1366,768],[1920,1080]]){
      await page.setViewportSize({width,height});
      await page.goto(pathToFileURL(resolve(file)).href);
      const n=await page.evaluate(checkLayout);
      assert.deepEqual(errors,[]);
      console.log(width+'×'+height+' ✓ '+n+' units, '+n*2+' skills, 6 tabs');
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

