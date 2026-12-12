'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');

const context = {UI:{}, Art:{bounds:{}}};
runInNewContext(readFileSync(require.resolve('../src/scene.js'),'utf8'), context);
const w = 1280, h = 720, top = 50, bottom = 150;

// Start at the map centre, away from camera limits. Only the direction matters.
function pan(x,y,over,extra={}) {
  const scene = {
    w, h, top, bottom, z:1, cx:0, cy:924, map:{w:46,h:46},
    keys:new Set(), m:{active:()=>true}, over, edgePointer:{x,y},
    mouse:over ? {x,y} : {x:w/2,y:h/2}, ...extra
  };
  context.Scene.prototype.pan.call(scene,1/60);
  const direction = n => Math.abs(n)<1e-6 ? 0 : Math.sign(n);
  return [direction(scene.cx),direction(scene.cy-924)];
}

test('screen edges scroll vertically even over the top bar and bottom dock', () => {
  assert.deepEqual(pan(w/2,1,false),[0,-1]);
  assert.deepEqual(pan(w/2,h-1,false),[0,1]);
});

test('the playable area retains vertical, horizontal and diagonal edge scrolling', () => {
  const north = top+5, south = h-bottom-5;
  assert.deepEqual(pan(w/2,north,true),[0,-1]);
  assert.deepEqual(pan(w/2,south,true),[0,1]);
  for (const [x,dx] of [[1,-1],[w-1,1]]) {
    assert.deepEqual(pan(x,h/2,true),[dx,0]);
    assert.deepEqual(pan(x,north,true),[dx,-1]);
    assert.deepEqual(pan(x,south,true),[dx,1]);
  }
});

test('hovering HUD controls, leaving, dragging or pausing prevents auto-scroll', () => {
  for (const y of [top/2,h-bottom/2])
    assert.deepEqual(pan(w/2,y,false,{mouse:{x:1,y:top+1}}),[0,0]);
  assert.deepEqual(pan(1,1,false,{edgePointer:null}),[0,0]);
  for (const state of [{mapDrag:true},{drag:{pan:true}},{m:{active:()=>false}}]) {
    assert.deepEqual(pan(1,top+1,true,state),[0,0]);
    assert.deepEqual(pan(w/2,h-1,false,state),[0,0]);
  }
});
