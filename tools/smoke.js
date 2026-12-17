// Optional Node integration smoke test. Needs @napi-rs/canvas for real drawing.
// UI events are exercised in a minimal DOM fixture. Does not test browser CSS.
'use strict';
const { Canvas, createCanvas, Path2D }=require('@napi-rs/canvas');
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','Sixiang-Conquest.html'),'utf8');
const elements={},timers=[],storage=new Map();
let pending,now=0;
Object.assign(globalThis,{innerWidth:1366,innerHeight:768,devicePixelRatio:1,Path2D,OffscreenCanvas:Canvas,
  requestAnimationFrame:fn=>pending=fn,cancelAnimationFrame(){},matchMedia:()=>({matches:true}),
  getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener:()=>{},setTimeout:(f,n)=>{timers.push(f);return timers.length},
  localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}});
const dataset=tag=>Object.fromEntries([...tag.matchAll(/data-([a-z]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
const el=(k='',tag='')=>{
  if(elements[k])return elements[k];
  const o=tag.includes('<canvas')?createCanvas(540,350):{};
  const attr=n=>tag.match(new RegExp(n+'="([^"]*)"'))?.[1]||'';
  const canvases=[],children=[],fields=[];
  Object.assign(o,{id:k,style:{setProperty(){}},focus(){},children,dataset:dataset(tag),hidden:tag.includes('hidden'),checked:tag.includes('checked'),value:attr('value'),classList:{toggle(){},add(){},contains(c){return o.className?.split(/\s+/).includes(c)||false}},
    addEventListener(){},replaceChildren(...items){children.splice(0,children.length,...items)},setAttribute(){},setPointerCapture(){},removeAttribute(){},offsetHeight:k==='bar'?57:160,querySelector(s){return s==='[data-field]'?fields[0]||null:el('time')},
    append(n){children.push(n)},remove(){},insertAdjacentHTML(){},click(){this.onclick?.({target:this})},getBoundingClientRect(){return {left:0,top:0,width:k==='drawing'?1024:870,height:660}},
    querySelectorAll(s){return s==='[data-field]'?fields:s==='canvas[data-pic]'?canvases:children.filter(n=>n.dataset.tool!=null)}});
  if(k)elements[k]=o;
  Object.defineProperty(o,'innerHTML',{get(){return this.html},set(v){
    this.html=v;fields.length=0;canvases.length=0;children.length=0;
    for(const [t] of v.matchAll(/<[a-z][^>]*>/g)){
      const id=t.match(/ id="([^"]+)"/)?.[1]||'';
      if(id)delete elements[id];
      if(t.includes('data-field=')){const field=el('',t);field.parentElement=o;fields.push(field)}
      if(t.startsWith('<canvas'))canvases.push(el(id,t));
      else if(t.startsWith('<button'))children.push(el(id,t));
      else if(id)el(id,t);
    }
    o.firstElementChild=children[0]||{};
  }});
  return o
};
const root=el('document');root.innerHTML=html.slice(0,html.indexOf('<script>'));
globalThis.document={getElementById:k=>elements[k],addEventListener(){},querySelectorAll:()=>[],createElement:t=>t==='canvas'?createCanvas(1,1):el()};
elements.difficulty.value='1';elements.opponent.value='1';elements.go.firstElementChild={};
let scripts=0;
for(const [,s] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)){
  vm.runInThisContext(s,{filename:'single-'+(++scripts)+'.js'});
}
// This synchronous DOM fixture has no compositor. The browser integration
// test (test-review.js) exercises the actual animated film and skip controls.
BattleFinale.play=(_,opts)=>opts.onDone(true);
const {$}=UI;
assert.equal($('crests').children.length,4);
// Compare stock stages at the same time. Adjacent amounts in a stage should
// reuse identical art. A depleted node may already be gone when its FX draws.
{
  const cv=createCanvas(156,134),ctx=cv.getContext('2d');
  ctx.translate(78,100);
  for(let kind=0;kind<3;kind++){
    const pose=amount=>{
      ctx.clearRect(-78,-100,156,134);
      Art.draw(ctx,{id:1,type:'node',team:-1,kind,amount,capacity:100},.75);
      return cv.toBuffer('image/png');
    };
    assert.deepEqual(pose(100),pose(61));
    assert.notDeepEqual(pose(61),pose(60));
    assert.notDeepEqual(pose(26),pose(25));
    assert.deepEqual(pose(25),pose(1));
    Art.harvest(ctx,{kind,target:2,empty:true,age:.35,duration:.58},32,16);
  }
}
function frame(n=1){
  for(let i=0;i<n;i++){now=Math.max(now,performance.now())+120;pending(now)}
}
function key(key,ctrlKey=false){Battle.key({key,preventDefault(){},ctrlKey})}
function mouse(x,y,button=0){return {clientX:x,clientY:y,button,pointerId:1,preventDefault(){}}}
const save=(el,name)=>{if(process.env.RTS_SCREEN_DIR)fs.writeFileSync(require('node:path').join(process.env.RTS_SCREEN_DIR,name+'.png'),el.toBuffer('image/png'))};
// Compare the positions of outlined shapes and rigid parts, ignoring glow,
// tint and filled particles. The same progress must give a stable work site.
function checkStructure(race,type){
  const surface=createCanvas(280,260).getContext('2d');
  surface.translate(140,194);
  let poses;
  const ctx=new Proxy(surface,{
    get(target,key){
      if(key==='drawImage'||key==='stroke')return (...args)=>{
        const {a,b,c,d,e,f}=target.getTransform();
        const values=[a,b,c,d,e,f];
        assert.ok(values.every(Number.isFinite),type);
        poses.push(values.map(v=>v.toFixed(3)).join(','));
        return target[key](...args);
      };
      const value=target[key];
      return typeof value==='function'?value.bind(target):value;
    },
    set(target,key,value){target[key]=value;return true}
  });
  function pose(progress,t,completedAt){
    poses=[];
    Art.draw(ctx,{id:3,race,team:0,type,building:true,hp:100,maxHp:100,progress,completedAt},t);
    return poses.join('|');
  }
  const label=DATA.races[race].defs[type].name;
  assert.equal(pose(.62,2),pose(.62,9),label+' stalled site');
  assert.equal(new Set([.12,.42,.74,.98].map(p=>pose(p,1))).size,4,label+' assembly');
  const span=Art.architecture.duration(type);
  assert.notEqual(pose(1,0,0),pose(1,span*.5,0),label+' commissioning');
  assert.notEqual(pose(1,4,0),pose(1,4.71,0),label+' working parts');
}
$('codex').click();
for(let i=0;i<4;i++){
  $('factions').children[i].click();
  assert.equal($('roster').children.length,23);
  for(const b of $('roster').children){
    b.click();for(const button of $('exhibit').children)button.click();
  }
  for(const [key,def] of Object.entries(DATA.races[i].defs)){
    if(def.building)checkStructure(i,key);
    for(const mode of def.building?['','run','build','finish']:['','skill','advanced']){
      for(const t of [1.17,1.38,1.54,1.89,2.22])Codex.draw($('display').getContext('2d'),i,key,t,mode)
    }
    const ctx=$('display').getContext('2d');
    const pose={race:i,type:key,team:1,face:-1,building:def.building,air:def.air,
      hp:17,maxHp:100,progress:1,queue:[{type:'research',progress:.45}],burnTime:2,
      burnPower:5,silenceTime:1,hexTime:2,guardTime:1,furyTime:1,slowTime:1};
    ctx.save();ctx.translate(220,180);
    Art.draw(ctx,pose,.33);
    if(def.building)Art.draw(ctx,{...pose,progress:.4},.61);
    const fx={race:i,unit:key,air:def.air,duration:.65,age:.35};
    CombatFX.draw(ctx,{...fx,type:'death'},0,0);
    if(def.advanced)for(const layer of ['ground','front']){
      CombatFX.draw(ctx,{...fx,type:'advanced',kind:def.advanced.kind,radius:def.advanced.radius},0,0,layer,true)
    }
    ctx.restore();
  }
}
UI.dismiss();
$('maps').value='0';$('workshop').click();
assert.equal(UI.S.screen,'editor');
const map=$('editmap');
assert.ok($('editor').querySelectorAll('[data-tool]').some(b=>b.dataset.tool==='15'));
$('editor').querySelectorAll('[data-tool]').find(b=>b.dataset.tool==='6').click();
$('amount').value=4321;
map.onpointerdown(mouse(428,326));map.onpointerup();
assert.match($('checks').html,/陆路连通/);
$('undo').click();$('redo').click();$('save').click();
assert.equal(UI.S.custom.length,1);
assert.equal(UI.S.custom[0].nodes.filter(n=>n.amount===4321).length,2);
save(map,'editor');
$('try').click();
assert.equal(UI.S.screen,'arena');
const cv=$('game');
const inspectorText=()=>[$('info').html,...$('info').querySelectorAll('[data-field]').map(e=>e.textContent||e.html)].join(' ');
frame(4);assert.match(inspectorText(),/玄甲营/);
save(cv,'start');
key('Q');frame(3);assert.match(inspectorText(),/训练/);
key('F1');frame();assert.match(inspectorText(),/墨工/);
key('G');assert.match($('orders').html,/钦天监/);
key('B');cv.onpointermove(mouse(820,400));frame();
assert.match($('buildhint').textContent,/井田庄/);
cv.onpointerdown(mouse(820,400,2));
key('F2');key('1',true);key(' ');key('1');key('A');cv.onpointerdown(mouse(1100,270));
frame(6);key('Q');frame(3);save(cv,'march');save($('minimap'),'radar');
key('Escape');$('resume').click();frame(2);
key('Escape');$('quit').click();assert.match($('panel').html,/兵败沙场/);$('leave').click();
for(let i=1;i<4;i++){
  $('crests').children[i].click();$('maps').value=String(i%3);$('go').click();frame(3);
  key('F2');frame();key('Q');frame(2);
  key('Escape');$('quit').click();$('leave').click();
}
assert.equal(UI.S.screen,'home');
console.log('PASS: '+scripts+' inline scripts, 92 codex entries, map painting/undo/save/play, all factions, training, movement, skill, pause, surrender.');

