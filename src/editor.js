(() => {
'use strict';
const {$,esc,S,maps,clone,refresh,storage,show,listen,toast,hide,modal}=UI;
const colors=['#93b379','#4097be','#89999a','#2d6758','#c7925d','#c3ae73','#ffd162','#7bdd81','#d797ff','#4de4cf','#fa634a','#899699',...Lands.herbs.map(a=>a.color)];
const labels=['草地','河水','山石','密林','桥梁','道路','金矿','灵木','地脉','青方','红方','橡皮',...Lands.herbs.map(a=>a.name)];
const land=t=>t===0||t===5;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const sizes=validateMap.sizes.filter(n=>n>=80);
const measure=side=>side+' × '+side;
let map,cv,ctx,base,undo,redo,tool,pt,drag,prev,dirty,source;
// The centre is in normalized diamond coordinates, independent of the
// canvas's CSS size or backing resolution.
let camera;
function tools(arr){
  return '<div class="paint">'+arr.map(i=>'<button data-tool="'+i+'"><i style="--paint:'+colors[i]+'"></i>'+labels[i]+'</button>').join('')+'</div>'
}
function open(){
  show('editor');
  $('editor').innerHTML='<header><button class="minor" id="back">'+icon('back')+'返回</button><h2>地图工坊</h2><div class="row"><button class="small" id="import">'+icon('upload')+'导入</button><input type="file" accept=".json,application/json" id="pick" hidden><button class="small" id="export">'+icon('download')+'导出</button><button class="minor" id="save">'+icon('save')+'保存</button><button class="primary" id="try">试玩地图</button></div></header>'+
  '<aside><b>地图模板</b><select id="template" aria-label="地图模板"></select><input type="text" aria-label="地图名称" id="maptitle" placeholder="地图名称" maxlength="30">'+
  '<div class="blankProject"><select id="blankSize" aria-label="空白地图尺寸">'+sizes.map(n=>'<option value="'+n+'">'+measure(n)+'</option>').join('')+'</select><button class="small" id="newMap">新建空白</button></div>'+
  '<b>地形</b>'+tools([0,1,2,3,4,5])+'<b>资源</b>'+tools([6,7,8])+'<label>伴生资源<input id="oreBonus" type="checkbox"></label><b>特殊地形 · 半径 4 格</b>'+tools(Lands.herbs.map((_,i)=>i+12))+
  '<label>单点储量 <input type="number" id="amount" min="1" max="100000" value="1800"></label><b>主城与擦除</b>'+tools([9,10,11])+
  '<label>地形笔刷 <output id="brushSize">1 × 1</output><input type="range" id="brush" min="0" max="2" value="0"></label>'+
  '<label>中心对称绘制<input type="checkbox" id="mirror" checked></label><label>显示网格<input type="checkbox" id="grid" checked></label>'+
  '<div class="row"><button class="small" id="undo">'+icon('undo')+'撤销</button><button class="small" id="redo">'+icon('redo')+'重做</button></div></aside>'+
  '<section id="drawing"><div id="checks"></div><canvas id="editmap"></canvas>'+
  '<div id="mapView"><div id="zoomTools"><button id="zoomOut" aria-label="缩小">−</button><output id="zoomLevel"></output><button id="zoomIn" aria-label="放大">＋</button><button id="fitMap" title="按 0 查看全图">'+icon('full')+'全图</button></div><div id="position"></div></div>'+
  '<footer>左键绘制　·　右键清除　·　滚轮缩放　·　中键拖动　·　悬停查看储量　·　Ctrl + Z 撤销</footer></section>';
  cv=$('editmap');ctx=cv.getContext('2d');base=document.createElement('canvas');tool=0;
  load(+$('maps').value);
  listen('back',()=>guard(()=>show('home')));
  listen('save',()=>save(false));listen('try',()=>save(true));
  listen('undo',()=>history(false));listen('redo',()=>history(true));
  listen('newMap',()=>guard(()=>load(-1)));
  listen('zoomIn',()=>zoom(1.25));listen('zoomOut',()=>zoom(.8));listen('fitMap',fit);
  $('template').onchange=e=>{
    const i=+e.target.value;
    $('template').value=source;
    guard(()=>load(i));
  };
  $('maptitle').oninput=()=>{map.name=$('maptitle').value;dirty=true;draw(true)};
  $('editor').querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>select(+b.dataset.tool));select(0);
  $('grid').onchange=()=>draw(true);$('mirror').onchange=()=>draw();
  $('brush').oninput=()=>{let size=+$('brush').value*2+1;$('brushSize').textContent=size+' × '+size;draw()};
  $('amount').onchange=()=>amount();
  listen('export',()=>{
    const m=check();if(!m)return;
    const a=document.createElement('a');a.download=m.name+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(m)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  });
  listen('import',()=>$('pick').click());
  $('pick').onchange=async e=>{
    const f=e.target.files?.[0];if(!f)return;
    $('pick').value='';
    try{if(f.size>validateMap.byteLimit)throw new Error('文件过大，请选择 256 KB 以内的地图。');
      const out=validateMap(await f.text());if(out.error)return toast(out.error);
      guard(()=>{load(-2,out.map);dirty=true;toast('地图已导入，保存后即可在对战中使用')})
    }catch(err){toast(err.message)}
  };
  cv.oncontextmenu=e=>e.preventDefault();
  cv.onwheel=e=>{
    e.preventDefault();
    if(!drag&&e.deltaY)zoom(e.deltaY<0?1.25:.8,e)
  };
  cv.onpointerdown=e=>{
    if(drag||![0,1,2].includes(e.button))return;
    e.preventDefault();
    if(e.button===1){
      cv.setPointerCapture(e.pointerId);pt=null;
      drag={id:e.pointerId,pan:true,start:local(e),camera:{...camera}};
      cv.style.cursor='grabbing';draw();return
    }
    pt=tile(e);if(!pt)return;
    cv.setPointerCapture(e.pointerId);drag={id:e.pointerId,tool:e.button===2?11:tool};prev=null;snapshot();paint(drag.tool);
  };
  cv.onpointermove=e=>{
    if(drag&&drag.id!==e.pointerId)return;
    if(drag?.pan){
      const q=local(e),a=drag.start,c=drag.camera;
      centre(c.x+(a.x-q.x)/c.z,c.y+(a.y-q.y)/c.z);draw(true);return
    }
    pt=tile(e);
    if(drag&&pt)paint(drag.tool);
    else {prev=null;draw()}
  };
  cv.onpointerleave=()=>{pt=prev=null;draw()};
  cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=finishDrag;
}
function finishDrag(e){
  if(!drag||e&&drag.id!==e.pointerId)return;
  const pan=drag.pan;
  drag=prev=null;cv.style.cursor='crosshair';
  if(!pan)validate();
  if(e&&e.type==='pointerup')pt=tile(e);
  draw()
}
function guard(fn){
  if(!dirty)return fn();
  modal('放弃未保存的编辑？','<p>离开后将丢失当前地图尚未保存的改动。</p><div class="actions"><button class="minor" id="stay">继续编辑</button><button class="primary" id="discard">放弃改动</button></div>');
  listen('stay',UI.dismiss);listen('discard',()=>{hide();dirty=false;fn()})
}
function select(i){
  tool=i;
  $('editor').querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',+b.dataset.tool===i));
  $('brush').disabled=i>5&&i!==11;draw()
}
function templates(i){
  $('template').innerHTML='<option value="-1">空白地形</option>'+(i===-2?'<option value="-2">导入 · '+esc(map.name)+'</option>':'')+
    maps().map((m,n)=>'<option value="'+n+'">'+(n<S.builtin.length?'内置 · ':'自制 · ')+esc(m.name)+'　'+measure(m.w)+'</option>').join('');
  $('template').value=i;
}
function load(i,data){
  if(data)map=data;
  else if(i===-1){
    const side=sizes.includes(+$('blankSize').value)?+$('blankSize').value:sizes[0];
    const a=Math.round(side*.22),b=side-1-a;
    map={name:'新战场 '+side,w:side,h:side,zones:[],tiles:Array(side*side).fill(0),nodes:[],spawns:[{x:a,y:b},{x:b,y:a}]};
  }else{
    map=clone(maps()[i]);
    if(i<S.builtin.length)map.name+=' · 改';
  }
  source=i;templates(i);
  $('blankSize').value=map.w;
  $('maptitle').value=map.name;
  drag=prev=pt=null;cv.style.cursor='crosshair';camera={x:.5,y:.5,z:1};
  dirty=false;undo=[];redo=[];validate();resize()
}
function amount(){const n=Math.min(100000,Math.max(1,Math.round(Number($('amount').value)||1)));$('amount').value=n;return n}
function check(){
  const r=validateMap(map);if(r.error){toast(r.error);return null}return r.map
}
function save(play){
  const m=check();if(!m)return;
  const idx=S.custom.findIndex(n=>n.name===m.name);
  if(S.builtin.some(n=>n.name===m.name))return toast('请为自制地图另取名称');
  const commit=()=>{
    const i=idx===-1?S.custom.length:idx;
    S.custom[i]=m;
    const ok=storage.put('maps',S.custom);
    dirty=!ok;source=i+S.builtin.length;map=clone(m);$('maptitle').value=m.name;refresh(source);templates(source);validate();draw(true);
    toast(ok?'地图已保存，可在战场列表中选择':'当前浏览器未能持久保存，请导出 JSON 备份。');
    if(play){UI.mode(false);Battle.start(UI.config(),0)}
  };
  if(idx!==-1&&idx+S.builtin.length!==source){
    modal('覆盖同名地图？','<p>已有一张名为「'+esc(m.name)+'」的自制地图。</p><div class="actions"><button class="minor" id="rename">修改名称</button><button class="primary" id="overwrite">覆盖保存</button></div>');
    listen('rename',UI.dismiss);listen('overwrite',()=>{hide();commit()})
  }else commit();
}
function snapshot(){undo.push(clone(map));if(undo.length>60)undo.shift();redo=[];dirty=true}
function history(forward){
  const a=forward?redo:undo,b=forward?undo:redo;
  if(!a.length)return;
  b.push(map);map=a.pop();map.name=$('maptitle').value;dirty=true;validate();draw(true)
}
function validate(){
  const r=validateMap(map),n=map.nodes.reduce((s,v)=>(s[v.kind]+=v.amount,s),[0,0,0]);
  $('checks').innerHTML='<span class="'+(r.error||r.warning?'warn':'jade')+'">'+(r.error||r.warning||'陆路连通 · 资源可达')+'</span><span>'+n.map((v,i)=>icon(i)+' '+v).join('　')+'</span>';
  $('undo').disabled=!undo.length;$('redo').disabled=!redo.length
}
function resize(){
  if(S.screen!=='editor'||!cv)return;
  const b=$('drawing').getBoundingClientRect(),w=Math.max(120,Math.min(b.width-32,(b.height-134)*1.5));
  const density=clamp(devicePixelRatio||1,1.4,2);
  cv.style.width=w+'px';cv.style.height=w/1.5+'px';
  base.width=cv.width=Math.round(w*density);
  base.height=cv.height=Math.round(w*density/1.5);
  pt=null;draw(true)
}
function local(e){
  const b=cv.getBoundingClientRect();
  return {x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height}
}
function tile(e){
  const p=local(e);
  if(p.x<0||p.y<0||p.x>=1||p.y>=1)return null;
  const side=map.w,dx=camera.x-.5+(p.x-.5)/camera.z,dy=camera.y+(p.y-.5)/camera.z;
  const x=Math.floor(side*(dy+dx)),y=Math.floor(side*(dy-dx));
  return x>=0&&x<side&&y>=0&&y<side?{x,y}:null
}
function centre(x,y){
  const limit=.5-.5/camera.z,dx=clamp(x-.5,-limit,limit),dy=clamp(y-.5,-limit,limit);
  // Keep the centre on or inside the diamond even after a very long drag.
  const scale=Math.max(1,2*(Math.abs(dx)+Math.abs(dy)));
  camera.x=.5+dx/scale;camera.y=.5+dy/scale;
}
function zoom(factor,e){
  if(drag)return;
  const anchor=e?local(e):{x:.5,y:.5},old=camera.z;
  camera.z=clamp(old*factor,1,8);
  const d=1/old-1/camera.z;
  centre(camera.x+(anchor.x-.5)*d,camera.y+(anchor.y-.5)*d);
  pt=e?tile(e):null;draw(true)
}
function fit(){if(!drag){camera={x:.5,y:.5,z:1};pt=null;draw(true)}}
function cells(p,t,fn){
  const side=map.w,size=t<6||t===11?+$('brush').value:0;
  for(let j=-size;j<=size;j++)for(let i=-size;i<=size;i++){
    const x=p.x+i,y=p.y+j;if(x<0||y<0||x>=side||y>=side)continue;
    fn(x,y,t,false);
    if($('mirror').checked)fn(side-1-x,side-1-y,t===9?10:t===10?9:t,true)
  }
}
function paint(t){
  const a=prev||pt,b=pt,side=map.w;
  if(prev&&a.x===b.x&&a.y===b.y)return;
  prev=pt;
  const n=t>=6&&t!==11?1:Math.max(1,Math.abs(a.x-b.x),Math.abs(a.y-b.y));
  // Filter a resource-heavy map once per stroke segment, not once per cell.
  const remove=new Set(),add=[];
  for(let j=1;j<=n;j++)cells({x:Math.round(a.x+(b.x-a.x)*j/n),y:Math.round(a.y+(b.y-a.y)*j/n)},t,(x,y,k)=>{
    const z=y*side+x;
    if(k<6||k===11){
      if(k===11&&map.zones)map.zones=map.zones.filter(q=>Math.hypot(q.x-x,q.y-y)>q.r);
      map.tiles[z]=k===11?0:k;
      if(k===11||!land(k))remove.add(z)
    }else if(k<=8){
      if(!land(map.tiles[z]))map.tiles[z]=0;
      remove.add(z);add.push({x,y,kind:k-6,amount:amount(),...($('oreBonus').checked?{rich:true}:{})})
    }else if(k>=12){
      const zones=map.zones??=[];
      if(zones.length<64&&!zones.some(q=>Math.hypot(q.x-x,q.y-y)<q.r+4))zones.push({x,y,kind:k-12,r:4});
    }else map.spawns[k-9]={x,y};
  });
  if(remove.size)map.nodes=map.nodes.filter(v=>!remove.has(v.y*side+v.x)).concat(add);
  draw(true)
}
// A translated and scaled viewport keeps the source canvas bounded even at 8×.
function transform(c){
  const {x,y,z}=camera;
  c.translate(cv.width*(.5-z*x),cv.height*(.5-z*y));c.scale(z,z)
}
function backdrop(){
  const w=cv.width,h=cv.height,c=base.getContext('2d'),side=map.w;
  c.clearRect(0,0,w,h);c.save();transform(c);
  Terrain.mini(c,map,w,h);
  const dx=w/(2*side),dy=h/(2*side);
  c.save();c.transform(dx,dy,-dx,dy,w/2,0);
  if($('grid').checked){
    c.lineWidth=.9/(dy*camera.z);c.strokeStyle='#0a20285c';
    c.beginPath();for(let i=0;i<=side;i++){c.moveTo(i,0);c.lineTo(i,side);c.moveTo(0,i);c.lineTo(side,i)}c.stroke()
  }
  const axes=Terrain.axes(map);
  map.tiles.forEach((t,i)=>{
    const x=i%side,y=Math.floor(i/side);
    if(t===2||t===3){c.fillStyle=t===2?'#b4bcb3':'#608b65';c.fillRect(x+.25,y+.25,.45,.45)}
    if(t===4){
      c.fillStyle='#674b34';
      if(axes[i]>0){c.fillRect(x+.15,y,.09,1);c.fillRect(x+.63,y,.09,1)}
      else{c.fillRect(x,y+.15,1,.09);c.fillRect(x,y+.63,1,.09)}
    }
  });
  map.spawns.forEach(({x,y},i)=>{c.fillStyle=colors[9+i];c.strokeStyle='#132928';c.lineWidth=.18;c.fillRect(x-1,y-1,3,3);c.strokeRect(x-1,y-1,3,3)});
  c.restore();
  const px=p=>w/2+(p.x-p.y)*dx,py=p=>(p.x+p.y+1)*dy;
  const left=w*(camera.x-.5/camera.z)-dx,right=w*(camera.x+.5/camera.z)+dx;
  const top=h*(camera.y-.5/camera.z)-dy,bottom=h*(camera.y+.5/camera.z)+dy;
  const radius=map.nodes.length>map.w*3?dx*.43:Math.min(dx*.92,Math.max(dx*.44,5.5/camera.z));
  for(const q of map.zones||[]){
    const hue=Lands.herbs[q.kind].color;
    c.beginPath();c.ellipse(px(q),py(q),q.r*dx*Math.SQRT2,q.r*dy*Math.SQRT2,0,0,Math.PI*2);
    c.fillStyle=hue+'66';c.fill();c.lineWidth=1.5/camera.z;c.strokeStyle=hue;c.stroke();
  }
  for(const v of map.nodes){
    const x=px(v),y=py(v);
    if(x<left||x>right||y<top||y>bottom)continue;
    if(v.rich){
      c.beginPath();c.arc(x,y,radius*1.35,0,Math.PI*2);c.lineWidth=radius*.4;c.strokeStyle='#ffe791';c.stroke();
    }
    Terrain.marker(c,x,y,v.kind,radius,radius*.3)
  }
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#0c2023';c.font='bold '+Math.max(12/camera.z,dx*1.12)+'px sans-serif';
  map.spawns.forEach((p,i)=>c.fillText(i?'红':'青',px(p),py(p)));
  c.restore()
}
function draw(redraw=false){
  if(redraw)backdrop();
  const w=cv.width,h=cv.height,c=ctx,side=map.w,dx=w/(2*side),dy=h/(2*side);
  c.clearRect(0,0,w,h);c.drawImage(base,0,0);
  if(pt){
    c.save();transform(c);c.transform(dx,dy,-dx,dy,w/2,0);
    cells(pt,drag?.tool??tool,(x,y,t,mirrored)=>{
      const r=t===9||t===10?1:0;
      c.fillStyle=r?colors[t]+'88':mirrored?'#77f6dc55':'#ffe5aa70';
      c.strokeStyle=mirrored?'#9ffff1':'#fff';
      c.lineWidth=clamp(2.4/(dy*camera.z),.034,.28);
      c.fillRect(x-r,y-r,r*2+1,r*2+1);c.strokeRect(x-r,y-r,r*2+1,r*2+1)
    });
    c.restore();
  }
  const node=pt&&map.nodes.find(n=>n.x===pt.x&&n.y===pt.y);
  $('position').textContent=measure(side)+(pt?'　('+pt.x+', '+pt.y+')　'+labels[map.tiles[pt.y*side+pt.x]]+(node?' · '+(node.rich?Lands.veins[node.kind].name:labels[node.kind+6])+' '+node.amount:'')+(Lands.zoneAt(map,pt)?' · '+Lands.herbs[Lands.zoneAt(map,pt).kind].name:''):'');
  $('zoomLevel').textContent=Math.round(camera.z*100)+'%';
  $('zoomOut').disabled=camera.z<=1;$('zoomIn').disabled=camera.z>=8;
}
function key(e){
  if(drag)return;
  if(e.ctrlKey&&e.key.toLowerCase()==='s'){e.preventDefault();save(false);return}
  if(['INPUT','SELECT'].includes(e.target.tagName)&&e.key!=='Escape')return;
  if(e.key==='Escape')$('back').click();
  if(e.ctrlKey&&['z','y'].includes(e.key.toLowerCase())){
    e.preventDefault();history(e.key.toLowerCase()==='y'||e.shiftKey)
  }
  if(!e.ctrlKey&&!e.metaKey){
    if(e.key==='0')fit();
    if(e.key==='+'||e.key==='=')zoom(1.25);
    if(e.key==='-')zoom(.8)
  }
}
addEventListener('resize',resize);
addEventListener('blur',()=>{if(S.screen==='editor')finishDrag()});
globalThis.Editor={open,key};
})();
