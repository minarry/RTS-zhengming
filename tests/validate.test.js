'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/validate.js');
require('../src/terrain.js');

function field(w=46) {
  return {w,h:w,tiles:Array(w*w).fill(0),spawns:[{x:9,y:w-9},{x:w-11,y:8}],nodes:[]};
}
function rejected(map,match) {
  const result = validateMap(map);
  assert.equal(result.map,null);
  assert.ok(result.error);
  if (match) assert.match(result.error,match);
}
test('all current and campaign maps validate and normalize without losing any content', () => {
  const maps = Terrain.scenarios().concat(Terrain.maps());
  assert.deepEqual(maps.map(m=>m.w),[46,46,46,64,80,96,80,80,96,96,112,112,128,128]);
  for (const source of maps) {
    const result = validateMap(source);
    assert.equal(result.error,'');
    assert.equal(result.warning,'');
    assert.deepEqual(result.map, source);
    assert.notEqual(result.map.tiles,source.tiles);
    assert.notEqual(result.map.spawns[0],source.spawns[0]);
    assert.notEqual(result.map.nodes[0],source.nodes[0]);
    assert.deepEqual(validateMap(JSON.stringify(source)).map,source);
  }
});
test('only supported square map sizes are accepted, with exact cell counts and edge coordinates',()=>{
  assert.deepEqual(validateMap.sizes,[46,64,80,96,112,128]);
  for (const w of [1,24,45,47,48,63,65,72,79,81,95,97,111,113,127,129]) rejected(field(w),/边长/);
  for (const w of validateMap.sizes) {
    const m=field(w);
    const n={x:w-1,y:w-1,kind:2,amount:100000};
    m.nodes.push(n);
    assert.deepEqual(validateMap(m).map.nodes,[n]);
    assert.equal(validateMap(JSON.stringify(m)).map.tiles.length,w*w);
    rejected({...m,tiles:m.tiles.slice(1)},/地形/);
    rejected({...m,h:w===46?64:46},/正方形/);
    rejected({...m,nodes:[{...n,y:w}]},/坐标/);
    rejected({...m,spawns:[{x:w-1,y:w-2},m.spawns[1]]},/3 × 3/);
    m.tiles[(w-9)*w+10]=3;
    rejected(m,/3 × 3/);
  }
});
test('invalid JSON, bad dimensions, incomplete data and invalid resource values fail cleanly', () => {
  for (const bad of [
    null,1,undefined,[],{},'{bad json','x'.repeat(256*1024+1),
    {...field(),w:47}, {...field(),h:'46'}, {...field(),tiles:Array(46*46)},
    {...field(),tiles:[0]}, {...field(),tiles:Array(46*46).fill('0')},
    {...field(),tiles:Array(46*46).fill(6)}, {...field(),nodes:null},
    {...field(),spawns:[{x:7,y:7}]}, {...field(),spawns:[null,null]},
    {...field(),spawns:[{x:10.5,y:10},{x:30,y:30}]},
    {...field(),spawns:[{x:0,y:10},{x:30,y:30}]},
    {...field(),spawns:[{x:9,y:37},{x:10,y:37}]}
  ]) rejected(bad);
  const node = {x:20,y:20,kind:0,amount:100};
  for (const invalid of [{x:-1},{y:46},{x:0.5},{amount:NaN},{amount:Infinity},{amount:0},
    {amount:100001},{amount:0.1},{amount:'20'},{kind:3},{kind:-1},{x:9,y:38}])
    rejected({...field(),nodes:[{...node,...invalid}]});
  rejected({...field(),nodes:[node,node]},/同一格/);
  const sea = field();
  sea.tiles[20*46+20]=1;
  rejected({...sea,nodes:[node]},/草地/);
  const cliff = field();
  cliff.tiles[36*46+8]=2;
  rejected(cliff,/3 × 3/);
});
test('imported names are safe text and unknown object fields are discarded', () => {
  const source = field();
  source.name = '<img src="x" onerror=1>\u202e&\n';
  source.spawns[0].html = '<script>throw 1</script>';
  const json = JSON.stringify(source).replace('{','{"__proto__":{"poison":1},"constructor":"bad",');
  const {map} = validateMap(json);
  assert.ok(map);
  assert.ok(!/[<>&"\n\u202e]/.test(map.name));
  assert.deepEqual(Object.keys(map).sort(),['h','name','nodes','spawns','tiles','w']);
  assert.equal(map.spawns[0].html,undefined);
  assert.equal({}.poison,undefined);
  const long = validateMap({...source,name:'玉'.repeat(31)});
  assert.equal(long.map.name.length,30);
  assert.equal(validateMap(field()).map.name,'自定义战场');
});
test('at every supported scale a bridge restores a blocked route, deposits cannot serve as a path', () => {
  for(const w of validateMap.sizes){
    const map = field(w), x=w/2, y=w-3;
    for(let row=0; row<w; row++) map.tiles[w*row+x]=1;
    rejected(map,/陆路/);
    map.tiles[y*w+x]=4;
    assert.equal(validateMap(map).error,'');
    map.tiles[y*w+x]=5;
    map.nodes.push({x,y,kind:1,amount:350});
    rejected(map,/陆路/);
  }
});
test('import checks UTF-8 bytes and dense maps round trip compactly within the LAN budget',()=>{
  const limit=256*1024;
  assert.equal(validateMap.byteLimit,limit);
  const raw=JSON.stringify({...field(),name:'山河'});
  assert.equal(validateMap(raw+' '.repeat(limit-Buffer.byteLength(raw))).error,'');
  rejected(raw+' '.repeat(limit-Buffer.byteLength(raw)+1),/256 KB/);
  const m=field(96);
  m.name='雾海千峰';
  for(let y=0;y<m.w;y++)for(let x=0;x<m.w;x++){
    if(y%2===0||x===m.w/2||m.spawns.some(s=>Math.abs(x-s.x)<=2&&Math.abs(y-s.y)<=2))continue;
    m.nodes.push({x,y,kind:(x+y)%3,amount:100000});
  }
  const compact=JSON.stringify(m);
  assert.ok(Buffer.byteLength(JSON.stringify(m,null,2))>limit);
  assert.ok(Buffer.byteLength(compact)<limit-512);
  assert.deepEqual(validateMap(compact).map,m);
  assert.ok(Buffer.byteLength(JSON.stringify({map:m,races:[2,3],fog:true,difficulty:3,personality:'adapt'}))<=limit);
  const many=field(96);
  for(let y=0;y<96;y++)for(let x=0;x<96;x++){
    if(many.spawns.some(s=>Math.abs(x-s.x)<=1&&Math.abs(y-s.y)<=1))continue;
    many.nodes.push({x,y,kind:1,amount:100000});
  }
  rejected(many,/联机容量/);
});
test('resource imbalance and isolated deposits produce warnings without rejecting the map', () => {
  const map = field();
  map.nodes.push({x:7,y:36,kind:0,amount:900});
  map.nodes.push({x:21,y:21,kind:2,amount:900});
  for (const offset of [-1,1,-46,46]) map.tiles[21*46+21+offset]=2;
  const result = validateMap(map);
  assert.equal(result.error,'');
  assert.match(result.warning,/青方附近缺少灵木、地脉/);
  assert.match(result.warning,/红方附近缺少金矿、灵木、地脉/);
  assert.match(result.warning,/无法到达/);
});
