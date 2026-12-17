'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const f of ['data','terrain','sim','ai'])require('../src/'+f);

test('枯矿集结只约束困难经典残局的出征，耗尽矿脉、断供或等齐时照常进攻',()=>{
  const s=new Sim({map:Terrain.maps()[0],races:[3,1],fog:true});
  const b=new Bot(s,0,2,'tech');
  let calls=0;
  b.available=()=>{calls++;return []};
  b.workers=[1,2,3];b.army=[1];b.nextWave=890;b.lastGoldAt=892;b.deposits=[{kind:0,amount:100}];
  b.player=s.players[0];s.time=900;s.tick=900*20;b.dispatch();assert.equal(calls,0);
  b.army=Array(6);b.nextWave=420;b.dispatch();assert.equal(calls,0);
  b.army=[1];b.nextWave=890;
  for(const override of [{workers:[]},{workers:Array(6)},{army:Array(7)},{deposits:[]},{lastGoldAt:780},{nextWave:0},
    {level:1},{tutorial:true},{conquest:{}},{raiders:new Set([5])}]){
    const before=calls,orig={...b};
    Object.assign(b,override);b.dispatch();assert.equal(calls,before+1,JSON.stringify(override));Object.assign(b,orig);
  }
});

test('连营拔寨恰好 2.8 格时换地图坐标不改变减伤，超出就失效',()=>{
  const map=Terrain.scenarios()[3];map.tiles.fill(0);map.nodes=[];map.zones=[];
  const s=new Sim({map,races:[0,2],fog:false});
  for(const e of s.entities)if(e.type!=='base')s._remove(e);
  s._cleanup();s.players[0].tech.forge=2;
  const a=s._spawn(0,'melee',{x:24,y:24},true),b=s._spawn(0,'ranged',{x:26,y:24},true),e=s._spawn(1,'melee',{x:22,y:24},true);
  for(const center of [8,16,24,36,65,97])for(const dir of [1,-1])for(const gap of [2.799,2.8,2.801]){
    a.x=center;b.x=center+dir*gap;b.hp=b.maxHp;
    assert.equal(s._damage(e,b,80),gap<=2.8?70:80,center+' / '+dir+' / '+gap);
  }
});

test('逐鹿灵族只优先对付射程内的可见挑灯女，普通难度、超距或致死预留不加分',()=>{
  const s=new Sim({map:Terrain.maps()[0],races:[2,3],fog:false,conquest:true});
  const b=new Bot(s,0,2,'fort'),u=s._spawn(0,'ranged',{x:24,y:24},true),a=s._spawn(1,'ranged',{x:28,y:24},true);
  b.enemies=[a];
  const score=(d=16,n=0)=>b.targetValue(u,a,Affinity.unit(u),new Map([[a.id,n]]),d);
  b.level=1;const ordinary=score();b.level=2;assert.equal(score(),ordinary+3);
  assert.equal(score(100),ordinary);assert.equal(score(16,a.hp),-12);
  s.visible=()=>false;assert.equal(score(),ordinary);
});
