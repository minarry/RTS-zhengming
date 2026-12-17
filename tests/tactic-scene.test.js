'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {runInNewContext}=require('node:vm'),{readFileSync}=require('node:fs');
const api={UI:{}};
for(const f of ['data','scene'])runInNewContext(readFileSync(require.resolve('../src/'+f+'.js'),'utf8'),api);

function stage(z=1){
  const casters=new Map(),rings=[],plates=[],captions=[];
  let at;
  const ctx=new Proxy({
    ellipse(...a){rings.push(a)},
    translate(x,y){at={x,y}},
    measureText:s=>({width:12*s.length}),
    roundRect(x,y,w,h){plates.push({...at,w,h})},
    fillText(s){captions.push(s)}
  },{get:(obj,k)=>obj[k]||(()=>{})});
  const sim={time:1,tactics:[],visible:()=>true,get:id=>casters.get(id)};
  const scene=Object.assign(Object.create(api.Scene.prototype),{
    sim,ctx,z,r:1,team:0,w:800,h:520,top:50,bottom:150,cx:0,cy:420,ox:400,oy:210,mouse:{x:-1,y:-1}
  });
  const view={left:-400/z,top:420-210/z,right:400/z,bottom:420+310/z};
  function cast(race,type,team=0){
    const source=casters.size+1,info=api.DATA.races[race].defs[type].advanced.tactic;
    const field={source,x:10,y:10,team,kind:info.kind,radius:info.radius,started:0,until:info.duration};
    sim.tactics.push(field);
    const caster={race,type,hp:1};casters.set(source,caster);
    return {field,caster,info};
  }
  return {scene,sim,view,rings,plates,captions,cast};
}

test('fields use the real isometric radius and reveal no enemy position through fog',()=>{
  const {scene,sim,view,rings,cast}=stage();
  const {field,caster}=cast(0,'melee');
  cast(1,'seeker',1);
  sim.visible=()=>false;
  const areas=scene.tacticGround(view);
  assert.equal(areas.length,1);
  assert.deepEqual(rings[0].slice(2,4),[40*Math.SQRT2*field.radius,21*Math.SQRT2*field.radius]);
  assert.equal(areas[0].own,true);
  caster.hp=0;
  assert.equal(scene.tacticGround(view).length,0);
  sim.visible=()=>true;
  assert.equal(scene.tacticGround(view)[0].delayed,true);
  sim.time=sim.tactics[1].until;
  assert.equal(scene.tacticGround(view).length,0);
});

test('overlapping field clocks clear the HUD, hover gives advice per side and impact stays readable',()=>{
  for(const z of [.29,1,2.15]){
    const {scene,view,plates,captions,cast}=stage(z);
    const self=cast(2,'seeker'),enemy=cast(1,'seeker',1);
    const areas=scene.tacticGround(view);
    scene.tacticLabels(areas);
    assert.equal(plates.length,2);
    const [a,b]=plates;
    assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=(a.h+b.h)/2);
    for(const p of plates){
      assert.ok(p.x-p.w/2>=0&&p.x+p.w/2<=scene.w);
      assert.ok(p.y-p.h/2>=scene.top&&p.y+p.h/2<=scene.h-scene.bottom);
    }
    assert.ok(captions.includes('0.5秒'));
    scene.mouse=a;assert.equal(scene.tacticLabels(areas),self.info.advice);
    scene.mouse=b;assert.equal(scene.tacticLabels(areas),enemy.info.counter);
    scene.effect({type:'tactic',team:1,x:10,y:10,label:'定身',age:.1,duration:.85});
    assert.equal(captions.at(-1),'定身');
  }
});
