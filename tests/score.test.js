'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
require('../src/score.js');
const {step, beat} = globalThis.JZScore;
const instruments = new Set('silk flute cloud jade wood drum bronze paper reed bow choir gong'.split(' '));

function render(race, stage, from = 0, count = 64, mode = 'battle') {
  const eighth = beat(mode,race), events = [];
  assert(eighth > .24 && eighth < .5);
  for (let index = from; index < from + count; ++index) {
    const at = index * eighth;
    step(mode,race,stage,index,at,eighth,(name,time,rate,volume,length,side) => {
      assert(instruments.has(name),name);
      assert(time >= at && time < at + eighth);
      assert(rate > .25 && rate <= 3.1);
      assert(volume > 0 && volume <= .12);
      assert(length > 0 && length < 4);
      assert(Math.abs(side) <= .5);
      events.push({index,name,time,rate,volume,length,side});
    });
  }
  return events;
}

test('menu keeps its own score, including the delayed ferry bell', () => {
  const score = render(0,0,0,64,'menu');
  assert.deepEqual(score,render(3,4,0,64,'menu'));
  assert.deepEqual(score.filter(e=>e.name==='jade').map(e=>e.index),[0,3,61]);
  assert(!score.some(e=>e.name==='drum'));
});

test('each faction opens with distinct melodic material and orchestration', () => {
  const melodies = new Set();
  const signatures = [
    ['silk','bronze','bow'], ['reed','flute','choir','drum'],
    ['flute','jade','choir','silk'], ['bow','reed','gong','paper','jade']
  ];
  for (let race=0; race<4; ++race) {
    const score = render(race,0);
    for (const name of signatures[race]) assert(score.some(e=>e.name===name),name);
    const lead = score.filter(e=>e.index<32 && e.name===signatures[race][0]);
    assert(lead.length>=12);
    // Compare intervals so a simple transposition doesn't pass as a new theme.
    melodies.add(lead.map(e=>Math.round(12*Math.log2(e.rate/lead[0].rate))).join(','));
  }
  assert.equal(melodies.size,4);
});

test('every intensity preserves the hunt cadence and the moon reflection', () => {
  for (let stage=0; stage<=4; ++stage) {
    const drums = render(1,stage,56,8).filter(e=>e.name==='drum');
    assert.deepEqual(drums.map(e=>e.index),[56,57,58,60]);
    assert(drums.slice(0,3).every(e=>e.length*3<drums[3].length));
    const opening = render(2,stage,0,8);
    const flute = opening.find(e=>e.name==='flute');
    const chime = opening.find(e=>e.name==='jade' && e.side<0);
    assert.equal(chime.time-flute.time,2*beat('battle',2));
    assert(Math.abs(69+12*Math.log2(flute.rate)-74-12*Math.log2(chime.rate))<1e-6);
  }
});

test('a long match develops through multiple phrases, stays within the voice budget and allows seeking by bar', () => {
  for (let race=0; race<4; ++race) {
    let previous = 0;
    for (let stage=0; stage<=4; ++stage) {
      const score = render(race,stage,0,1024);
      const average = score.reduce((sum,e)=>sum+e.length,0)/(1024*beat('battle',race));
      assert(average > previous && average < 7, String(average));
      previous = average;
      const bars = score.filter(e=>e.index>=128 && e.index<192);
      assert.deepEqual(render(race,stage,128),bars);
      const signature = from=>score.filter(e=>e.index>=from && e.index<from+64)
        .map(e=>[e.index%64,e.name,e.rate].join('/')).join(',');
      assert.equal(new Set([0,64,128,192].map(signature)).size,4);
    }
  }
});
