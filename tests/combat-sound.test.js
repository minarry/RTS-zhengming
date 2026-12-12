'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../src/data');
require('../src/combat-sound');
const {strike,cast,effect}=JZCombat;
const samples=new Set(('silk flute cloud jade wood drum rush clash bronze growl rill splinter '+
  'twang claws arc paper wail reed bow choir gong').split(' '));
const units=DATA.races.flatMap(({defs},race)=>Object.entries(defs)
  .filter(([,d])=>!d.building).map(([unit,d])=>({unit,race,d})));

function listen(fn,...args){
  const sounds=[];
  fn(...args,(name,delay,rate,gain,duration,pan,priority)=>{
    assert.ok(samples.has(name),name);
    assert.ok(delay>=0&&delay<=.5&&rate>=.4&&rate<=2.5);
    assert.ok(gain>0&&gain<=.3&&duration>0&&duration<=1.5);
    assert.ok(Math.abs(pan)<=.15&&[0,1,2,3].includes(priority));
    sounds.push({name,delay,rate,gain,duration,pan,priority});
  });
  assert.ok(sounds.length);
  return sounds;
}

test('48 distinct strikes keep secondary and empowered layers bounded',()=>{
  const presets=new Set();
  for(const {unit,race,d} of units){
    const main=listen(strike,d.attack,race,false,false,{unit});
    assert.equal(main.length,2);
    presets.add(main.map(v=>v.name+v.gain).join('/'));
    assert.equal(listen(strike,d.attack,race,false,true,{unit}).length,3);
    assert.equal(listen(strike,d.attack,race,true,true,{unit}).length,1);
  }
  assert.equal(presets.size,48);
});

test('each Q and E has its own onset/instrument pair, even without pitch changes',()=>{
  const motifs=new Set(),mechanics=new Map();
  for(const {unit,race,d} of units)for(const advanced of [false,true]){
    const {name,kind}=advanced?d.advanced:d.skill;
    const notes=listen(cast,kind,race,advanced,{unit});
    assert.equal(notes.length,advanced?5:4,name);
    assert.deepEqual(notes,listen(cast,kind,race,advanced,{unit}),name);
    const core=notes.filter(v=>v.priority===(advanced?3:2));
    assert.equal(core.length,2,name);
    assert.equal(core[0].delay,0);
    const id=core.map(v=>v.name).join('/');
    assert.ok(!motifs.has(id),name+' '+id);
    motifs.add(id);
    const body=notes[1].name;
    if(mechanics.has(kind))assert.equal(mechanics.get(kind),body,name);
    mechanics.set(kind,body);
  }
  assert.equal(motifs.size,96);
  assert.equal(mechanics.size,13);
  assert.equal(listen(cast,'shattered',3,false,{unit:'titan'}).length,2);
  listen(cast,'storm',0,true,{});
});

test('target surfaces, elemental and mental reactions, and important losses',()=>{
  const hits=['轻甲','重甲','机械','建筑','金','木','水','火','土'].map(material=>{
    const sounds=listen(effect,'hit',{material});
    assert.equal(sounds.length,1);
    assert.equal(sounds[0].priority,0);
    return sounds[0].name;
  });
  assert.equal(new Set(hits).size,9);
  const reactions=['金','木','水','火','土','心'].map(reaction=>
    listen(effect,'reaction',{reaction}).map(v=>v.name).join('/'));
  assert.equal(new Set(reactions).size,6);
  assert.deepEqual(listen(effect,'reaction',{reaction:'心'}),listen(effect,'reaction',{reaction:'精神'}));
  for(const race of [0,1,2,3])for(const material of ['建筑','机械','轻甲','水灵体']){
    assert.ok(listen(effect,'death',{race,material}).length<=2);
    assert.ok(listen(effect,'death',{race,material,hero:true}).every(s=>s.priority>=2));
  }
  for(const {unit,race,d} of units){
    const {name,action}=d.advanced.signature;
    assert.deepEqual(listen(effect,'signature',{race,unit,label:name}),listen(effect,'signature',{action}));
  }
  listen(effect,'combo',{label:'归剑号令',command:true});
  listen(effect,'heal',{});
});
