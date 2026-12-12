'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const scripts=['frontiers','lands','terrain','score','calls','ambience','landscape-sound','work-sound','audio','icons']
.map(n=>'<script>'+fs.readFileSync(path.join(root,'src',n+'.js'),'utf8')+'</script>').join('\n');
const image='data:image/webp;base64,'+fs.readFileSync(path.join(root,'assets','cover.webp')).toString('base64');
const html= `<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>听山河 · 九州争鸣环境音试听</title>
<style>
*{box-sizing:border-box}
:root{color-scheme:dark;--mint:#93e9cd;--gold:#efcd8a;--line:1px solid #dab77c44;--book:"STKaiti","KaiTi","Songti SC","SimSun",serif}
body{margin:0;color:#e9f5e8;font:15px/1.55 "Microsoft Yahei",sans-serif;background:#061616}
body:before{content:"";position:fixed;inset:0;background:linear-gradient(#0618196e 0,#021717c4 42%,#051515ee 100%),url(${image}) center top/cover;z-index:-1}
main{max-width:1110px;margin:auto;padding:28px 24px}
header,section,.control,.bar,button,.row,#location{display:flex;align-items:center;gap:12px}
header,.bar{justify-content:space-between}header{margin-bottom:22px}
h1,h2,h3,p{margin:0}h1{font:700 48px/1.08 var(--book);color:#fff2ca;text-shadow:1px 3px 16px #071413;letter-spacing:.11em}
.title{display:flex;align-items:center;gap:16px}
.seal{font:700 19px/1.13 var(--book);padding:4px 5px;background:#96362b;border:1px solid #ffd1a6;color:#fff0c9;outline:1px solid #b34537;letter-spacing:.06em;transform:rotate(-4deg)}
.subtitle{font:16px var(--book);color:#f2dbab;letter-spacing:.19em;margin-top:6px}
h2{font:700 25px var(--book);letter-spacing:.08em;color:#ffedc3}
h3{font-size:14px;color:var(--gold);letter-spacing:.12em;font-weight:500;margin:19px 0 10px;display:flex;align-items:center;gap:10px}
h3:after{content:"";height:1px;background:linear-gradient(90deg,#cfb7794d,transparent);flex:auto}
small,.muted,footer{font-size:13px;color:#b8ccc3}
.control{background:#081e20dc;padding:10px 15px;border:var(--line);box-shadow:0 6px 20px #00181444}
button{font:inherit;color:#c7dbd1;background:#1733309e;justify-content:center;gap:7px;cursor:pointer;border:1px solid #9dc7b338;min-height:42px;padding:7px 12px;border-radius:2px;transition:.18s}
button:hover{background:#2d5046;color:white}button:focus-visible,#map:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
button[aria-pressed=true]{background:linear-gradient(#513f21,#3c311e);color:#ffe0a1;border-color:#dfbf73}
svg{width:21px;height:21px;flex-shrink:0}
#play{color:#122321;background:linear-gradient(#f3d99d,#d4a75e);font-weight:700;border:0;min-width:110px}
#play:hover{filter:brightness(1.1)}
#play:before{content:'';border:7px solid transparent;border-right:none;border-left:10px solid}
#play[aria-pressed=true]:before{width:11px;height:11px;border:none;background:currentColor}
input{accent-color:var(--gold);width:118px}
#maps{display:grid;grid-template-columns:repeat(8,1fr);margin-bottom:12px;gap:4px}
#maps button{padding:9px 2px;min-width:0;font:700 17px var(--book);min-height:46px;background-color:#0c2422ed}
section{display:grid;grid-template-columns:1.48fr 1fr;align-items:stretch}
article,aside{background:#082021ee;border:var(--line);padding:22px 23px 18px;box-shadow:0 14px 50px #030d0c4f;min-width:0}
article{background:radial-gradient(ellipse at center,#1a403cdd,#071d1ff5 84%)}
#location{color:var(--mint);font-size:14px;gap:8px}
#point{font:14px monospace;color:#e0cfad}
#map{display:block;width:100%;aspect-ratio:1.84;cursor:crosshair;touch-action:none;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}
.atlas{margin:12px auto;position:relative;filter:drop-shadow(0 12px 10px #09181477)}
#pin{position:absolute;transform:translate(-50%,-50%);width:17px;height:17px;border-radius:50%;background:#ec763e;border:3px solid #fff8c2;box-shadow:0 0 0 3px #44230edb,0 0 0 8px #ffe4a439;pointer-events:none}
#pin:before{content:"";position:absolute;inset:-13px;border-radius:50%;border:1px solid #fff4bb}
.live #pin:before{animation:wave 2s infinite}
@keyframes wave{to{transform:scale(1.8);opacity:0}}
.atlas em{position:absolute;pointer-events:none;color:#a1c4b9;font:15px var(--book);letter-spacing:.12em}
.atlas em:first-child{top:4px;left:0}.atlas em:last-child{bottom:4px;right:0}
#areas,.grid,.levels{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
#areas button,.grid button{padding-inline:2px;font-size:14px}
#areas button{font-size:13px;min-height:34px;border:var(--line);background:#69512f24;color:#efdbad}
#areas button:hover{background:#7e653970}
.levels{margin:16px 0 0;gap:14px}
.levels div{font-size:13px;color:#b6ccc3}
.levels i{height:4px;display:block;background:#73958836;margin-top:6px}
.levels b{display:block;background:linear-gradient(90deg,#62b598,#e2e999);height:100%;transition:width .35s}
#actions{grid-template-columns:repeat(6,1fr)}#actions button{grid-column:span 2}#actions button:nth-child(n+4){grid-column:span 3}
#races svg{color:#ebcd91}
#status{margin-top:19px;border-top:var(--line);padding-top:15px}
#status b{color:var(--mint);font-weight:500}
#solo{width:100%;margin-top:17px}
footer{text-align:center;margin-top:15px}
@media(max-width:900px){section{grid-template-columns:1.25fr 1fr}article,aside{padding:16px}#maps{grid-template-columns:repeat(4,1fr)}.grid button{font-size:13px;gap:2px}.grid{gap:4px}.control{padding:7px}input{width:80px}.levels{gap:6px}#areas{grid-template-columns:repeat(2,1fr)}}
@media(max-width:740px){section{grid-template-columns:1fr}main{padding:16px 12px}header{display:contents}.control{z-index:4;margin-bottom:9px}.title{justify-content:center}h1{font-size:36px}.seal{font-size:16px}.subtitle{font-size:13px}.control{position:sticky;justify-content:center;top:0;margin-top:14px}#maps button{font-size:15px;min-height:40px}.atlas em{font-size:11px}.bar{gap:4px}#areas{grid-template-columns:repeat(4,1fr);gap:3px}h2{font-size:21px}#location{gap:3px;font-size:12px}#point{font-size:12px}.grid button{font-size:14px}#play{min-width:104px}#map{aspect-ratio:1.65}.levels div{font-size:12px}input{width:86px}}
@media(max-width:390px){#areas,.grid:not(#actions){grid-template-columns:1fr 1fr}.control{gap:7px}.muted{font-size:12px}article,aside{padding:12px}input{width:72px}.grid button{font-size:13px}}
@media(prefers-reduced-motion:reduce){.live #pin:before{animation:none}}
</style></head>
<body><main><header><div class="title"><div class="seal">九州<br>争鸣</div><div><h1>听山河</h1><p class="subtitle">八方舆图 · 环境音试听</p></div></div>
<div class="control"><button id="play" aria-pressed="false">开始试听</button><label for="volume">音量</label><input aria-label="音量" id="volume" type="range" min="1" max="100" value="82"><output id="value">82%</output></div></header>
<nav id="maps" aria-label="战场"></nav>
<section><article><div class="bar"><h2 id="title"></h2><div id="location"><span id="tile"></span><span id="point"></span></div></div>
<div class="atlas"><em id="theme"></em><canvas id="map" width="1440" height="800" tabindex="0" aria-label="战场地图，拖移或用方向键移动听音点"></canvas><span id="pin"></span><em id="scale"></em></div>
<div id="areas"></div>
<div class="levels" id="level"></div><p class="muted" style="margin-top:16px">点按或拖动地图，沿真实战场坐标移动听音点。</p></article>
<aside><div class="bar"><h2>营中百工</h2><small>动作演示</small></div>
<p class="muted" style="margin-top:8px">点选动作，叠加在当前地图上循环试听。</p>
<h3>采集与交付</h3><div id="harvest" class="grid"></div>
<h3>营建与生产</h3><div id="actions" class="grid"></div>
<h3>训练音色</h3><div id="races" class="grid"></div>
<button id="solo">只听山河</button>
<div class="bar" id="status"><b id="state" role="status">等待试听</b><small id="current"></small></div></aside></section>
<footer>地图下的刻度表示各类环境声在当前位置的强弱。戴上耳机可听出方位。</footer></main>
${scripts}<script>(${listen.toString()})();</script></body></html>`;
const output=path.join(root,'九州争鸣-环境音试听.html');
fs.writeFileSync(output,html);
console.log(output,Buffer.byteLength(html));
function listen(){
'use strict';
const $=id=>document.getElementById(id),maps=Terrain.maps(),c=$('map').getContext('2d'),W=c.canvas.width,H=c.canvas.height;
const names=['原野风','水岸','林叶','峡风'],beds=['wind','water','leaves','gorge'];
$('level').innerHTML=names.map((n,i)=>'<div>'+n+'<i><b id="m'+i+'"></b></i></div>').join('');
const actions=['金矿','灵木','地脉','卸货','营建','修缮','训练','研习','升城'];
let map,pos,probe,playing=false,job=-1,race=0,age=0,last=0;
const sim={time:0,tick:0,visible:()=>true,effects:[],get:id=>scene.visible.find(e=>e.id===id)};
const scene={z:1,w:1366,h:768,top:55,bottom:170,ox:683,oy:326,world:()=>pos,screen:e=>({x:650+e.x*40,y:326}),visible:[]};
const g={scene,sim,team:0};
function buttons(id,list,fn){
  $(id).replaceChildren(...list.map((text,i)=>{
    const b=document.createElement('button');b.innerHTML=text;b.onclick=()=>fn(i);return b;
  }));
}
function mark(id,idx){[...$(id).children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===idx)))}
const loc=(x,y)=>[(1+(x-y)/map.w)/2,(x+y+1)/map.w/2];
function draw(){
  const m=map,w=m.w,K=W/w;
  c.clearRect(0,0,W,H);Terrain.mini(c,m,W,H);
  let seed=739;
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  c.save();c.beginPath();c.moveTo(W/2,0);c.lineTo(W,H/2);c.lineTo(W/2,H);c.lineTo(0,H/2);c.closePath();c.clip();
  for(let j=0;j<w;j++)for(let i=0;i<w;i++){
    const tile=m.tiles[i+j*w],[u,v]=loc(i,j);
    c.save();c.translate(u*W,v*H);c.scale(K,K);
    const dot=(x,y,r,f)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,7);c.fill()};
    const tri=(x,y,d,color)=>{c.fillStyle=color;c.beginPath();c.moveTo(x,y-d);c.lineTo(x-d*.72,y);c.lineTo(x+d*.72,y);c.fill()};
    if(tile===3){
      const h=.35+roll()*.52;
      dot(.07,.08,.34,'#041c2077');tri(0,.08,h,'#113c34');tri(-.06,0,h*.87,'#367454');tri(-.09,-.24,h*.48,'#92ad73');
    }else if(tile===2){
      const h=.44+roll()*.5;
      tri(0,.17,h,'#404c4c');tri(-.09,.09,h*.84,'#87948b');tri(-.15,-.1,h*.54,'#c1bd96');
    }else if(tile===1){c.fillStyle='#a4edff70';c.fillRect(-.33,.18*roll(),.12+roll()*.47,.045)}
    else if(tile===4){c.rotate(.49);c.fillStyle='#5a301941';c.fillRect(-.31,0,.66,.065)}
    else if(roll()<.57)dot(roll()*.36-.17,0,.05+roll()*.08,roll()<.5?'#e6e79455':'#2446304f');
    c.restore();
  }
  c.strokeStyle='#f1da99';c.lineWidth=6;c.beginPath();c.moveTo(W/2,0);c.lineTo(W,H/2);c.lineTo(W/2,H);c.lineTo(0,H/2);c.closePath();c.stroke();
  m.spawns.forEach(({x,y},i)=>{
    const [u,v]=loc(x,y);c.save();c.translate(W*u,H*v);c.rotate(Math.PI/4);
    c.fillStyle=i?'#982c1c':'#004f56';c.strokeStyle='#fff1b5';c.lineWidth=4;
    c.fillRect(-14,-14,28,28);c.strokeRect(-14,-14,28,28);c.restore()
  });c.restore();
}
function move(x,y){
  const clamp=v=>Math.max(0,Math.min(map.w-1,Math.round(v)));
  pos={x:clamp(x),y:clamp(y)};
  const [u,v]=loc(pos.x,pos.y);
  $('pin').style.left=100*u+'%';$('pin').style.top=100*v+'%';
  $('point').textContent=pos.x+' · '+pos.y;
  $('tile').textContent=['草甸','水域','山岩','林地','木桥','驿道'][map.tiles[pos.x+pos.y*map.w]];
  probe(g,(name,v)=>$('m'+beds.indexOf(name)).style.width=Math.round(v/.16*100)+'%',()=>{});
}
function selectMap(i,initial=false){
  map=sim.map=maps[i];mark('maps',i);probe=JZLandscape.create();
  $('title').textContent=map.name;$('theme').textContent=Lands.guides[i].theme;
  $('scale').textContent=map.w+' × '+map.h;
  draw();
  const spots=[Lands.guides[i].sites[0]];
  // Pick broad continuous patches instead of isolated single-tile peaks.
  for(const [k,label] of [[1,'水岸'],[3,'林间'],[2,'山峡'],[5,'驿道']]){
    if(spots.length>=4)break;
    let best=0,at;
    for(let y=5;y<map.h-5;y++)for(let x=5;x<map.w-5;x++){
      if(map.tiles[x+y*map.w]!==k)continue;
      let n=0;
      for(let b=-3;b<=3;b++)for(let a=-3;a<=3;a++)n+=+(map.tiles[x+a+(y+b)*map.w]===k);
      const score=n-Math.hypot(x-map.w/2,y-map.h/2)*.075;
      if(score>best){best=score;at={x,y,label}}
    }
    if(at)spots.push(at);
  }
  buttons('areas',spots.map(p=>p.label),j=>{move(spots[j].x,spots[j].y);play()});
  move(spots[0].x,spots[0].y);
  if(!initial){Sound.scene('battle',0,true);play()}
}
function labels(){
  mark('harvest',job);mark('actions',job-4);mark('races',job===6?race:-1);
  $('solo').setAttribute('aria-pressed',String(job<0));
  $('current').textContent=job<0?'自然环境':(job===6?'人妖灵鬼'[race]+'族':'')+actions[job]+'演示';
  $('state').textContent=playing?'正在试听 · '+map.name:'等待试听';
  $('play').setAttribute('aria-pressed',String(playing));$('play').textContent=playing?'停止试听':'开始试听';
  document.body.classList.toggle('live',playing)
}
function play(){
  if(!window.AudioContext&&!window.webkitAudioContext){$('state').textContent='请用支持音频的浏览器打开';return}
  if(!playing){Sound.enable(true);Sound.unlock();last=performance.now();playing=true}
  labels();tick()
}
function stop(){playing=false;Sound.enable(false);labels()}
function audition(i){
  if(playing){Sound.pause(true);Sound.pause(false)}
  job=i;age=0;sim.effects=[];
  const w={id:1,type:'worker',team:0,carry:0,work:0,kind:i<3?i:0,race,x:0,y:0},b={id:2,x:1,y:0,team:0,race,hp:85,radius:2,progress:1};
  scene.visible=[];
  if(i>=0&&i<3){
    w.order={type:'gather',target:2};b.type='node';b.kind=i;scene.visible=[w,b];
  }else if(i===3){w.order={type:"gather",target:2};w.carry=12;scene.visible=[w]}
  else if(i===4||i===5){
    w.order={type:'build',target:2};b.building=true;b.progress=i===4?.2:1;scene.visible=[w,b]
  }else if(i>=6){b.type=i===6?'barracks':i===7?'forge':'base';b.queue=[{type:['train','research','upgrade'][i-6],progress:.1}];b.building=true;scene.visible=[b]}
  play()
}
function tick(){
  if(!playing)return;
  const now=performance.now(),dt=Math.min(.145,(now-last)/1000);
  sim.time+=dt;sim.tick=Math.floor(sim.time*20);last=now;
  const [a,b]=scene.visible;
  sim.effects=[];
  if(job>=0&&dt>0){
    if(job<3){
      a.work+=dt;
      if(Math.floor((age+dt+.17)/2.24)!==Math.floor((age+.17)/2.24)){
        a.carry=12;sim.effects.push({type:'harvest',source:2,target:1,age:0,kind:job,x:1,y:0});
      }
      if((age+dt)%2.24<1.9)a.carry=0;
    }else if(job===3)a.carry=(age+dt)%2.25>.29?0:12;
    else if(job===4)b.progress+=dt*.019;
    else if(job===5){b.hp+=dt;a.work-=dt}
    else a.queue[0].progress+=dt*.016;
    age+=dt;
    if(age>36)return audition(job);
  }
  Sound.ambience(g);
}
buttons('maps',maps.map(m=>m.name),i=>selectMap(i));
buttons('harvest',actions.slice(0,4).map((t,i)=>icon(i)+t),audition);
buttons('actions',actions.slice(4),i=>audition(i+4));
buttons('races',['人族','妖族','灵族','鬼族'].map((t,i)=>crest(i)+t),i=>{race=i;audition(6)});
$('play').onclick=()=>playing?stop():play();$('solo').onclick=()=>audition(-1);
$('volume').oninput=()=>{const v=+$('volume').value;$('value').textContent=v+'%';Sound.mix({ambient:v/100})};
function drag(e){
  const r=c.canvas.getBoundingClientRect(),u=(e.clientX-r.left)/r.width-.5,v=(e.clientY-r.top)/r.height;
  move((v+u)*map.w-.5,(v-u)*map.w-.5)
}
c.canvas.onpointerdown=e=>{c.canvas.setPointerCapture(e.pointerId);drag(e);play()};
c.canvas.onpointermove=e=>{if(c.canvas.hasPointerCapture(e.pointerId))drag(e)};
c.canvas.onkeydown=e=>{const d={ArrowUp:[-1,-1],ArrowDown:[1,1],ArrowLeft:[-1,1],ArrowRight:[1,-1]}[e.key];if(d){e.preventDefault();move(pos.x+d[0],pos.y+d[1]);play()}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')stop()});
Sound.mix({music:0,voice:0,fx:0,alert:0,ambient:.82,speech:false});
Sound.scene('battle',0,true);selectMap(0,true);labels();setInterval(tick,85);
}
