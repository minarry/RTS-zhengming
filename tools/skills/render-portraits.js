const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
 const page=await b.newPage();
 await page.goto(pathToFileURL(path.resolve('九州·争鸣.html')).href);
 const pics=await page.evaluate(()=>{
   const m={};
   for(const [r,race] of DATA.races.entries())for(const [k,d] of Object.entries(race.defs)){
     if(d.building)continue;
     const el=document.createElement('div');
     el.innerHTML=UI.pic(r,k)+UI.pic(r,k,0,0,true);UI.renderPics(el);
     m[r+k]=[...el.querySelectorAll('canvas')].map(e=>e.toDataURL('image/png'));
   }
   return m;
 });
 fs.mkdirSync('check/skills',{recursive:true});
 fs.writeFileSync('check/skills/portraits.json',JSON.stringify(pics));
 console.log('Portrait pairs',Object.keys(pics).length);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
