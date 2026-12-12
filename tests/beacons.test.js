'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm');
const {readFileSync}=require('node:fs');
const api={UI:{}};
for(const f of ['beacons','scene'])runInNewContext(readFileSync(require.resolve('../src/'+f+'.js'),'utf8'),api);
const {Beacons,Scene}=api;
const intersects=(a,b)=>a.right>b.left&&a.left<b.right&&a.top<b.bottom&&a.bottom>b.top;

test('mission markers follow live units, never reveal fogged enemies and keep public coordinates',()=>{
  const pals=[
    {id:1,team:0,hp:20,x:9,y:8},
    {id:2,team:1,hp:50,x:11,y:8},
    {id:3,team:0,hp:0,x:8,y:5}
  ];
  const point={x:5,y:5,kind:'spring',radius:3.5};
  const markers=()=>[{id:1,label:'阿七',kind:'hero',x:0,y:0},{id:2,label:'对手'},{id:3},{id:4,x:4,y:3},null,{x:NaN,y:3},{...point,kind:'exit',label:'渡口'}];
  const scene={team:0,m:{mission:{markers}},sim:{get:id=>pals[id-1],visible:()=>false,war:{sites:[point]}}};
  let found=Beacons.collect(scene);
  assert.deepEqual(Array.from(found,p=>p.label),['阿七','渡口']);
  assert.equal(found[0].x,9);
  assert.equal(found[1].site,point);
  pals[0].x=12;scene.sim.visible=()=>true;
  found=Beacons.collect(scene);
  assert.equal(found[0].x,12);
  assert.equal(found[1].label,'对手');
});

test('offscreen arrows point towards the objective and fit around the HUD at three scales',()=>{
  for(const [w,h] of [[960,600],[1366,768],[1920,1080]]){
    const view={left:14,right:w-14,top:64,bottom:h-145};
    const cx=(view.left+view.right)/2,cy=(view.top+view.bottom)/2;
    const blocks=[
      {left:w-287,right:w-12,top:55,bottom:270},
      {left:0,right:w,top:55,bottom:120},
      {left:18,right:625,top:h-200,bottom:h-140}
    ];
    for(const [x,y] of [[0,-1],[1,0],[1,-1],[-1,0],[0,1],[1,-2],[-1,1]]){
      const a=Beacons.edge(view,{x:cx+x*2000,y:cy+y*2000},52,blocks);
      assert.ok(a);
      assert.equal(a.angle,Math.atan2(y,x));
      const b=a.rect;
      assert(b.left>=view.left&&b.right<=view.right&&b.top>=view.top&&b.bottom<=view.bottom);
      assert(!blocks.some(other=>intersects(b,other)));
      blocks.push(b);
    }
  }
});

test('only the story arrow hitbox focuses its marker, without altering unit orders',()=>{
  const marker={x:19,y:32,kind:'ally'};
  const scene=Object.assign(Object.create(Scene.prototype),{
    m:{mission:{}},sim:{time:8},edgePointer:{x:0,y:0},pings:[],
    arrows:[{marker,rect:{left:10,right:105,top:112,bottom:137}}]
  });
  assert.equal(scene.focusBeacon({x:65,y:111}),false);
  assert.equal(scene.focusBeacon({x:65,y:116}),true);
  assert.equal(scene.cx,(19-32)*40);
  assert.equal(scene.cy,(19+32)*21-8);
  assert.equal(scene.pings.length,1);
  assert.equal(scene.edgePointer,null);
  delete scene.m.mission;
  assert.equal(scene.focusBeacon({x:65,y:116}),false);
});
