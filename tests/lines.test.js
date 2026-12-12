'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/data');
require('../src/annals');
require('../src/lines');

const {get}=JZLines;
const actions={select:4,move:3,attack:4,ready:2,q:2,e:3,promote:2,retreat:2,death:2,repeat:3};
const orders=['select','move','attack','retreat','death'];
const members=DATA.races.flatMap(({defs},race)=>Object.keys(defs)
  .filter(key=>!defs[key].building).map(key=>({race,key,unit:defs[key]})));
const lines=(r,k,a,h,s,n)=>Array.from({length:n},(_,i)=>get(r,k,a,h,s,i));

test('每个兵种、晋升形态和列传主角都可逐动作轮换，台词不串行',()=>{
  assert.equal(members.length,48);
  for(const {race:r,key:k,unit:d} of members){
    const counts=k==='worker'?{...actions,gather:3,build:3}:actions;
    for(const story of k===Annals.volumes[r].unit?[false,true]:[false]){
      for(const [a,n] of Object.entries(counts)){
        const label=[r,k,story,a].join('/');
        const base=lines(r,k,a,false,story,n);
        for(const hero of [false,true]){
          const group=lines(r,k,a,hero,story,n);
          assert.equal(new Set(group).size,n,label);
          for(const t of group){
            assert.match(t,/^[\p{Script=Han}，！？、。]+$/u,label);
            assert.ok(t.length<=12,label+' '+t);
          }
          assert.equal(get(r,k,a,hero,story,n),group[0],label);
          assert.equal(get(r,k,a,hero,story,n*20+1),group[1],label);
          if(hero&&orders.includes(a))assert.ok(group.every(line=>!base.includes(line)),label);
          if(a==='q'||a==='e')assert.equal(group[0],(a==='q'?d.skill:d.advanced).name,label);
        }
      }
    }
  }
});

test('主角从一级起按列传身份应答，同类普通兵和其他职业保持原声',()=>{
  for(const {race:r,key:k} of members){
    const v=Annals.volumes[r];
    for(const hero of [false,true]) {
      const normal=get(r,k,'select',hero,false,0);
      const named=get(r,k,'select',hero,true,0);
      if(k===v.unit){
        assert.ok(named.includes(v.hero),named);
        assert.ok(!normal.includes(v.hero),normal);
      }else assert.equal(normal,named);
    }
  }
});

test('未定义的职业、动作和非工人采建指令不生成应答',()=>{
  for(const {race:r,key:k} of members)if(k!=='worker'){
    for(const a of ['gather','build'])assert.equal(get(r,k,a,true,true,0),'');
  }
  for(const race of [-1,4,undefined,0.5])assert.equal(get(race,'worker','select'),'');
  for(const key of ['base','tower','node','toString','__proto__'])assert.equal(get(0,key,'attack'),'');
  for(const a of ['toString','__proto__','unknown'])assert.equal(get(0,'worker',a),'');
  assert.equal(get(0,'worker','select'),get(0,'worker','select',false,false,0));
});
