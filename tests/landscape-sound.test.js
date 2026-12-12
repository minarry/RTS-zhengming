'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','conquest','landscape-sound'])require('../src/'+f);
const maps=Terrain.maps(),mid={x:20,y:20};
const custom=tile=>({name:'自绘',w:42,h:42,tiles:Array(42*42).fill(tile)});
function listener(sim,at=mid,z=1){
  const scene={ox:683,oy:347,top:54,z,world:()=>at};
  const update=JZLandscape.create();
  const sounds=[];
  function read(time=0){
    sim.time=time;
    const mix={};
    update({scene,sim,team:1},(n,v,p=0)=>mix[n]={v,p},(...event)=>sounds.push(event));
    return mix;
  }
  return {scene,sounds,read};
}

test('all skirmish openings differ and every landscape obeys the ambient budget',()=>{
  const openings=new Set();
  for(const m of maps.concat(Terrain.scenarios())){
    const {scene,read}=listener({map:m},m.spawns[0]);
    if(maps.includes(m))openings.add(JSON.stringify(read()));
    for(const z of [.29,1,2.15]){
      scene.z=z;
      for(let i=1;i<16;i++){
        scene.world=()=>({x:m.w*i/16,y:m.h*(16-i)/16});
        const mix=read();
        assert.deepEqual(Object.keys(mix),['wind','water','leaves','gorge']);
        let total=0;
        for(const {v,p} of Object.values(mix)){
          assert.ok(v>=0&&v<=.16&&Math.abs(p)<=1);
          total+=v;
        }
        assert.ok(total>0&&total<=.28);
      }
    }
  }
  assert.equal(openings.size,8);
});

test('camera and isometric stereo follow local terrain and ignore unknown tiles and units',()=>{
  const m=custom(0);
  const sim={map:m,get entities(){throw Error('no unit state in the landscape')}};
  const {read,scene,sounds}=listener(sim);
  for(let j=0;j<m.h;j++)for(let i=0;i<m.w;i++)m.tiles[i+j*m.w]=i>j?1:3;
  const mix=read();
  assert.ok(mix.water.v>.08&&mix.water.p>.1);
  assert.ok(mix.leaves.v>.08&&mix.leaves.p<-.1);
  scene.world=()=>({x:27,y:13});
  assert.equal(read().leaves.v,.02);
  scene.z=.29;
  assert.ok(read().water.v<mix.water.v);
  scene.z=1;
  sim.fog=true;
  sim.explored=(team)=>team!==1;
  const fog=read();
  assert.ok(fog.wind.v>0);
  assert.equal(fog.water.v+fog.leaves.v+fog.gorge.v,0);
  m.tiles.fill(2);
  m.zones=[{x:27,y:13,r:4,kind:1}];
  assert.deepEqual(read(50),fog);
  assert.equal(sounds.length,0);
  sim.explored=()=>true;
  assert.ok(read().gorge.v>.1);
  assert.ok(read().water.v>0);
});

test('actual tidal fords and rock passes change the mix locally, then recover',()=>{
  for(const [id,at,key] of [[0,{x:37,y:24},'water'],[1,{x:27,y:27},'gorge']]){
    const sim=new Sim({map:maps[id],conquest:true,fog:false});
    const {read,sounds}=listener(sim,at,1.5);
    const before=read();
    sim.time=sim.war.until;sim.war.cycle();
    assert.ok(read(sim.time)[key].v<before[key].v-.02);
    for(let t=121;t<180;t++)read(t);
    assert.ok(sounds.every(([n])=>n!=='creak'));
    sim.time=sim.war.until;sim.war.cycle();
    assert.deepEqual(read(sim.time),before);
  }
});

test('short details are sparse at every speed, avoid bursts and follow public landmarks only',()=>{
  const war={layout:{event:'pulse'},active:true,sites:[{...mid,kind:'spring',
    get owner(){throw Error('no allegiance checks')},get contested(){throw Error('no hidden activity')}}]};
  const {read,sounds}=listener({map:custom(4),war});
  read();read(10);
  assert.equal(sounds[0][0],'rill');
  war.layout.event='meteor';war.sites[0].kind='star';
  read(200);read(200);
  assert.equal(sounds.length,2);
  assert.equal(sounds[1][0],'jade');
  war.active=false;
  for(let i=1;i<=960;i++)read(200+i*.25);
  assert.ok(sounds.length>=16&&sounds.length<=37);
  assert.ok(sounds.some(([n])=>n==='creak'));
  assert.ok(sounds.every(([,t,r,v,len,p])=>t===0&&r>0&&v>0&&v<.13&&len>0&&Math.abs(p)<=1));
});
