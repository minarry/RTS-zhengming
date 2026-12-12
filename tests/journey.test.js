'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../src/journey.js');
const ids=['armor','hero'];
const restore=s=>Journey.merge(s,null,ids);
test('export, restore, merge and replay preserve stars, best times and alternate endings without changing preferences',()=>{
 const base=restore({assist:true,last:2,squad:{'0-forge':true},drill:{hero:true},practice:{1:3},branch:{0:1}});
 const other=restore({practice:{0:2,1:1},branch:{0:0},drill:{armor:true},squad:{'1-shrine':true}});
 for(let n=0;n<4;n++){
  base.wins['0-'+n]={time:35,stars:1,choices:n===3?[1]:[]};
  other.wins['0-'+n]={time:52,stars:3,choices:n===3?[0]:[]};
 }
 const result=Journey.upload(base,Journey.serialize(other),ids);
 assert.deepEqual(result.wins['0-3'],{time:35,stars:3,choices:[1,0]});
 assert.deepEqual(result.practice,{0:2,1:3});
 assert.deepEqual(result.drill,{armor:true,hero:true});
 assert.deepEqual(result.squad,{'0-forge':true,'1-shrine':true});
 assert.equal(result.branch[0],1);
 assert.ok(result.assist&&result.last===2);
 assert.deepEqual(restore(result),result);
 assert.deepEqual(Journey.upload(result,Journey.serialize(other),ids),result);
});
test('reject malformed files, unearned chapter skips, unknown IDs and invalid scores',()=>{
 const base=restore(null);
 for(const text of ['','{}','null',JSON.stringify({format:Journey.format,progress:{}})])assert.throws(()=>Journey.upload(base,text,ids));
 const invalid={drill:{hi:true},practice:{1:22},last:55,squad:{'0-fake':true},branch:{0:3},wins:{'0-0':{stars:0,time:1},'0-1':{stars:3,time:2},'1-0':{stars:3,time:-1},'2-0':{stars:1,time:Infinity},'3-0':{stars:'3',time:40}}};
 assert.deepEqual(restore(invalid),base);
});
