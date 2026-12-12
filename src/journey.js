// Portable campaign records. Only copy known, validated progress fields.
// Untrusted text and settings from other machines never enter the page.
(() => {
'use strict';
const format='jiuzhou.journey.v1';
const blank=()=>({wins:{},branch:{},practice:{},squad:{},drill:{},last:0,assist:false});
const dict=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const range=(n,min,max)=>Number.isInteger(n)&&min<=n&&n<=max;
function merge(base,other,lessonIds){
 const result=blank();
 for(const s of [base,other]){
  if(!dict(s))continue;
  for(const id of lessonIds)if(s.drill?.[id]===true)result.drill[id]=true;
  for(let r=0;r<4;r++){
   const rating=s.practice?.[r];
   if(range(rating,1,3))result.practice[r]=Math.max(result.practice[r]||0,rating);
   if(range(s.branch?.[r],0,1))result.branch[r]??=s.branch[r];
   for(const route of ['forge','shrine']){
    const key=r+'-'+route;
    if(s.squad?.[key]===true)result.squad[key]=true;
   }
   for(let j=0;j<4;j++){
    const key=r+'-'+j,v=s.wins?.[key];
    if(!dict(v)||!range(v.stars,1,3)||!Number.isFinite(v.time)||v.time<0||v.time>3600)break;
    const old=result.wins[key];
    const choices=j===3&&Array.isArray(v.choices)?v.choices.filter(x=>range(x,0,1)):[];
    result.wins[key]={time:Math.min(old?.time??Infinity,v.time),stars:Math.max(old?.stars||0,v.stars),choices:[...new Set([...(old?.choices||[]),...choices])]};
    if(j===3)result.branch[r]??=choices[0]??0;
   }
  }
 }
 if(range(base?.last,0,3))result.last=base.last;
 result.assist=base?.assist===true;
 return result;
}
function upload(base,json,ids){
 const obj=JSON.parse(json);
 if(obj?.format!==format||!dict(obj.progress)||!['wins','branch','practice','squad','drill'].every(k=>dict(obj.progress[k])))throw Error('格式不符');
 return merge(base,obj.progress,ids);
}
globalThis.Journey={format,merge,upload,serialize:progress=>JSON.stringify({format,progress},null,2)};
})();
