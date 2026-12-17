// World overview, rendered from the exact tile grid used by pathfinding.
(() => {
'use strict';
const W=1000,H=660,scaleX=930,scaleY=584;
const resources=['金矿','灵木','地脉'];
const teams=['#45ffdf','#ff705d'];
function profile(index){
  return Lands.guides[index]||{theme:'自制战场',intro:'观察可通行的桥梁和道路，先找资源，再安排分矿和集结位置。'};
}
const xy=(m,p)=>[W/2+scaleX*(p.x-p.y)/(2*m.w),H/2+scaleY*((p.x+p.y+1)/(2*m.w)-.5)];
function tile(m,x,y){
  const a=(x-W/2)*m.w/scaleX,b=(y-H/2)*m.w/scaleY+(m.w-1)/2;
  const p={x:a+b,y:b-a};
  return Math.min(p.x,p.y)>=-.48&&Math.max(p.x,p.y)<m.w-.52?p:null;
}
function diamond(c,x,y,w,h,fill,stroke){
  c.beginPath();c.moveTo(x,y-h);c.lineTo(x+w,y);c.lineTo(x,y+h);c.lineTo(x-w,y);c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.stroke()}
}
function line(c,a,b,width,col){
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=col;c.lineWidth=width;c.stroke();
}
function dot(c,x,y,r,col,edge,lw=1.5){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=lw;c.stroke()}
}
function start(c,m,p,team,compact){
  const [x,y]=xy(m,p),r=compact?22:15;
  dot(c,x,y,r*1.42,'#001d24ab',teams[team],1.4);
  c.lineWidth=3;diamond(c,x,y,r,r,teams[team],'#0d2430');
  diamond(c,x,y,r*.42,r*.42,'#072326');
}
function deposit(c,m,p,compact){
  const [x,y]=xy(m,p),r=compact?6.6:Math.min(8,490/m.w);
  if(p.rich)dot(c,x,y,r+3,'#352714','#ffe38e',2);
  Terrain.marker(c,x,y,p.kind,r);
}
function paper(c,m,compact=false){
  c.save();c.setTransform(c.canvas.width/W,0,0,c.canvas.height/H,0,0);c.clearRect(0,0,W,H);
  c.lineWidth=2;
  diamond(c,500,333,475,299,'#021820b8','#c4aa6b9e');
  diamond(c,500,330,469,295,'#071d22','#e8d49bc2');
  c.save();c.translate((W-scaleX)/2,(H-scaleY)/2);
  Terrain.mini(c,m,scaleX,scaleY);c.restore();
  const dx=scaleX/(2*m.w),dy=scaleY/(2*m.w);
  const season=Terrain.seasonOf(m),warm=season===1||season===4;
  const rock=warm?'#763b30':season===5?'#393357':'#344951';
  const cap=warm?'#ffca78':season===5?'#cec2f0':'#d0d4bb';
  const leaf=['#80af66','#f88a42','#65c49a','#ffacb1','#e6ab57','#bc92ef'][season];
  c.lineCap=c.lineJoin='round';
  for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
    const i=y*m.w+x,id=m.tiles[i],p=xy(m,{x,y}),[X,Y]=p;
    const n=((x*173+y*137+(x*y*51))%47)/47;
    if(id===2){
      c.beginPath();c.moveTo(X-dx*.79,Y+dy*.27);c.lineTo(X-dx*.12,Y-dy*(1.1+n));c.lineTo(X+dx*.78,Y+dy*.28);c.closePath();c.fillStyle=rock;c.fill();
      c.beginPath();c.moveTo(X-dx*.79,Y+dy*.27);c.lineTo(X-dx*.12,Y-dy*(1.1+n));c.lineTo(X+dx*.04,Y-dy*.22);c.fillStyle=cap;c.fill();
    }else if(id===3){
      dot(c,X,Y,dx*.52,'#103f3b77');dot(c,X-dx*.13,Y-dy*.5,dx*.39,n<.53?leaf+'ce':'#0d3c3866');
    }else if(id===1){
      if(n>.66)line(c,[X-dx*.43,Y],[X+dx*.44,Y],1,'#cefff773');
      for(const s of [-1,1]){
        const a=m.tiles[i+s],b=m.tiles[i+s*m.w];
        const p=[X,Y+dy*s];
        if(a!=null&&a!==1&&a!==4)line(c,p,[X+dx*s,Y],1.05,'#bcffe4bc');
        if(b!=null&&b!==1&&b!==4)line(c,p,[X-dx*s,Y],1.05,'#bcffe4bc');
      }
    }else if(id===4){c.lineWidth=1.2;diamond(c,X,Y,dx*.98,dy*.97,'#ffd477','#8b3a25')}
    else if(id===5)diamond(c,X,Y,dx,dy,'#fdce8380');
    else diamond(c,X,Y,dx,dy,n<.45?'#185d3511':'#f6f5a615');
  }
  if(!compact){
    for(const zone of m.zones||[]){
      const [x,y]=xy(m,zone),a=Lands.herbs[zone.kind];
      c.beginPath();c.ellipse(x,y,dx*zone.r*Math.SQRT2,dy*zone.r*Math.SQRT2,0,0,Math.PI*2);
      c.fillStyle=a.color+'42';c.fill();c.strokeStyle=a.color;c.lineWidth=2;c.stroke();
      dot(c,x,y,11,'#0d2828',a.color);
      c.font='bold 14px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=a.color;
      c.fillText(a.sign,x,y+.5);
    }
    for(let j=1;j<8;j++){
      const d=m.w*j/8-.5;
      line(c,xy(m,{x:d,y:-.5}),xy(m,{x:d,y:m.w-.5}),.75,'#faffdf25');
      line(c,xy(m,{x:-.5,y:d}),xy(m,{x:m.w-.5,y:d}),.75,'#faffdf25');
    }
  }
  if(compact){
    for(const n of m.nodes)deposit(c,m,n,true);
    m.spawns.forEach((p,t)=>start(c,m,p,t,true));
  }
  c.restore();
}
function pins(m,guide){
  const reserved=[...m.nodes,...m.spawns,...(m.zones||[])].map(p=>xy(m,p));
  return (guide.sites||[]).map((site,i)=>{
    const [x,y]=xy(m,site);
    const options=[];
    for(let j=0;j<16;j++){
      const a=Math.PI*2*j/16-Math.PI/2;
      for(const r of [40,59,78]){
        const X=x+Math.cos(a)*r,Y=y+Math.sin(a)*r;
        if(X<25||Y<25||X>W-25||Y>H-25)continue;
        const d=Math.min(...reserved.map(([u,v])=>Math.hypot(X-u,Y-v)));
        options.push({X,Y,score:Math.min(d,50)-r*.22});
      }
    }
    const {X,Y}=options.sort((a,b)=>b.score-a.score)[0];
    reserved.push([X,Y]);
    return {...site,n:i+1,X,Y};
  });
}
function marks(c,m,points,chosen){
  for(const site of points){
    const {X,Y,n}=site,at=xy(m,site);
    const selected=n===chosen;
    line(c,at,[X,Y],4,'#061b20cc');line(c,at,[X,Y],1.6,'#ffdc91');
    dot(c,...at,3.6,'#ffedbc','#413420');
    dot(c,X,Y,selected?20:16,selected?'#ffdd9a':'#10292b','#ffe1a7',2);
    c.font='bold 21px Georgia,serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=selected?'#11282e':'#ffedbd';c.fillText(n,X,Y+1);
  }
}
const gold='#ffe199',campColors=['#bcfa98','#ffa37d','#98dcff'];
const clock=seconds=>{
  const n=Math.max(0,Math.ceil(seconds));
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
};
const ruleset=()=>UI.$('ruleset')?.value==='conquest';
const teamName=t=>['青方','红方'][t]||'中立';
function campPortrait(c,kind,x,y,r){
  c.save();c.translate(x,y);
  const [w,h,b]=WildArt.extent(kind),s=Math.min(.98*r/w,1.72*r/(h+b));
  c.scale(s,s);c.translate(0,(h-b)/2);
  WildArt.draw(c,{id:kind+1,kind,portrait:true,face:1},.5);c.restore();
}
// Keep the exact tile for actions and displace only the painted badge.
function freeLabel(x,y,reserved,gap){
  for(let j=0;j<=32;j++){
    const a=Math.PI/8*j,r=j===0?0:gap*(j<=16?1.05:1.5);
    const X=x+Math.cos(a)*r,Y=y+Math.sin(a)*r;
    if(X<26||X>W-26||Y<26||Y>H-26||reserved.some(([u,v])=>Math.hypot(u-X,v-Y)<gap))continue;
    return [X,Y];
  }
  return [x,y];
}
// Camp markers show only public home tiles, never a beast's hidden position.
function objectives(m,layout,war=null,time=0){
  const sites=war?.sites||layout.sites,rows=[];
  const boost=war?.active&&layout.event==='pulse'?2:1;
  for(const [i,s] of sites.entries()){
    const star=s.kind==='star',spring=s.kind==='spring';
    const bonus=star?'即得 200 金、120 木、60 地脉':
      spring?'周围 5 格友军每秒回复 '+(4*boost)+' 点生命':
      '每 10 秒获得 '+15*boost+' 金、'+10*boost+' 木、'+5*boost+' 地脉';
    const state=s.contested?'争夺中':s.claim>=0?teamName(s.claim)+' '+Math.floor(s.progress*100)+'%':teamName(s.owner);
    const name=s.name||(star?'天降星陨':spring?'灵泉':'地脉坛');
    rows.push({...s,role:'site',key:'site'+i,num:star?'★':String(i+1),name,state,bonus,
      hint:name+' · '+state+'　'+bonus+(star?'。占领后消失，不计威望。':'。提供 9 格视野，争夺时暂停收益与计分。')});
  }
  for(const [i,p] of layout.camps.concat(layout.boss?[layout.boss]:[]).entries()){
    const camp=war?.camps.find(c=>c.x===p.x&&c.y===p.y);
    const kind=camp?.respawn?1:(camp?.kind??p.kind);
    const name=Conquest.creature[kind],boss=kind===2,waiting=(boss&&!camp)||!!camp?.respawn;
    const [g,w,d]=Conquest.bounties[kind];
    const dead=camp?.alive===false&&!waiting;
    const state=waiting?(war?clock((camp?.respawn||240)-time)+' 后':'4:00 现身'):
      dead?'已击败':war?'驻守':'开局驻守';
    const note=boss?'仅现身一次':kind===1?'最后一次驻守':'被击败 180 秒后赤羽鸾接管此营';
    rows.push({...p,kind,key:'camp'+i,name,state,role:'camp',dead,waiting,
      hint:name+' · '+state+'　奖励 '+g+' 金、'+w+' 木、'+d+' 地脉。'+note+'。'});
  }
  const forecast=war?war.forecast:layout.falls[0];
  if(forecast&&layout.event==='meteor'&&!war?.active)
    rows.push({...forecast,role:'forecast',key:'fall',name:'星陨预告',hint:'星陨预告　'+clock((war?.until??120)-time)+' 后落在此处，地面战兵可抢占。'});
  const reserved=m.spawns.map(p=>xy(m,p));
  for(const obj of rows){
    [obj.x0,obj.y0]=xy(m,obj);
    [obj.X,obj.Y]=freeLabel(obj.x0,obj.y0,reserved,45);
    reserved.push([obj.X,obj.Y]);
  }
  return rows;
}
function region(c,m,layout,active){
  c.save();
  for(const p of layout.passages){
    const [x,y]=xy(m,p);
    diamond(c,x,y,scaleX*.55/m.w,scaleY*.55/m.w,active?'#adffecae':'#ffe78899');
  }
  c.restore();
}
function warMarks(c,m,rows,chosen,compact=false){
  c.save();c.textAlign='center';c.textBaseline='middle';
  for(const o of rows){
    const {X:x,Y:y,x0,y0}=o,hot=o.key===chosen,camp=o.role==='camp';
    const color=camp?campColors[o.kind]:o.role==='forecast'||o.kind==='star'?'#ebbcff':teams[o.owner]||gold;
    if(!compact&&o.role==='site'){
      const k=(o.radius||3.5)/(Math.SQRT2*m.w);
      c.beginPath();c.ellipse(x0,y0,k*scaleX,k*scaleY,0,0,Math.PI*2);
      c.fillStyle=color+'35';c.fill();c.strokeStyle=color+'bc';c.lineWidth=1.7;c.stroke();
    }
    if(x!==x0||y!==y0){
      line(c,[x,y],[x0,y0],5,'#03222a');line(c,[x,y],[x0,y0],2,color);
      dot(c,x0,y0,4,color,'#03222a');
    }
    if(hot)dot(c,x,y,32,'#fff5b444','#fff9cb',3);
    c.save();
    if(o.dead)c.globalAlpha=.6;
    if(o.waiting||o.role==='forecast')c.setLineDash([5,5]);
    const r=compact?30:camp?22:19;
    dot(c,x,y,r+2.5,'#05151e');
    dot(c,x,y,r,'#10252e',color,compact?5:2.6);
    c.setLineDash([]);
    if(camp){
      campPortrait(c,o.kind,x,y,r*.99);
      if(o.dead)line(c,[x-r*.85,y+r*.85],[x+r*.85,y-r*.85],4,'#efddd5');
    }else{
      c.fillStyle=color;c.font='bold '+(compact?42:27)+'px Georgia,serif';
      c.fillText(o.num||'☆',x,y+1);
      if(o.claim>=0&&o.progress>0){
        c.beginPath();c.arc(x,y,r+5,-Math.PI*.5,Math.PI*(2*o.progress-.5));c.strokeStyle=teams[o.claim];c.lineWidth=5;c.stroke()
      }
      if(o.contested){
        dot(c,x+16,y-15,10,'#c8583f','#fff6cd',1.5);
        c.fillStyle='#fff5d5';c.font='bold 17px sans-serif';c.fillText('!',x+16,y-14);
      }
    }
    c.restore();
  }
  c.restore();
}
function warScore(layout,war,time){
  if(war?.scenario)return '<div class="warRace"><b>列传目标</b></div><small>'+UI.esc(war.scenario)+'。本关不计威望。</small>';
  if(layout.sites.length<2)return '<div class="warRace"><b>破城获胜</b></div><small>此图据点不足两处，无法积累威望。攻破敌方主城获胜。</small>';
  const target=war?.limit||540;
  const rate=t=>!war||time<90?0:Math.max(0,war.count(t)-1);
  const side=t=>'<span style="color:'+teams[t]+'">'+teamName(t)+' '+war.score[t]+(rate(t)?' <small>+'+rate(t)+'/秒</small>':'')+'</span>';
  let scoring=time<90?(war?clock(90-time)+' 后':'1:30 起')+'计分。':'争夺中的据点不计分。';
  scoring+=layout.sites.length===2?'两点每秒 +1。':'两点每秒 +1，三点 +2。';
  const title=war?side(0)+'<b>威望 · '+target+'</b>'+side(1):'<b>夺取据点</b><span>威望达 '+target+' 获胜</span>';
  return '<div class="warRace">'+title+'</div><small>'+scoring+'</small>';
}
function warNote(layout,war,time){
  const event=Conquest.events[layout.event];
  const timer=war?clock(war.until-time)+(war.active?' 后结束':' 后开启'):'2:00 开启 · 60 秒';
  const taken=war?.active&&layout.event==='meteor'&&!war.sites.some(p=>p.kind==='star');
  return '<div class="warRace"><b>'+(taken?'星陨已取':UI.esc(war?.eventName||event.name))+'</b><span>'+timer+'</span></div>'+
    '<small>'+(taken?'本轮奖励已被领取，下轮星陨将落在对侧岛屿。':UI.esc(war?.eventTip||event.tip))+'</small>';
}
function warList(rows,quick){
  const esc=UI.esc;
  const camp=o=>'<button data-obj="'+o.key+'" class="roostMark">'+
    '<canvas width="144" height="108" data-creature="'+o.kind+'"></canvas><strong>'+esc(o.name)+'</strong><small></small></button>';
  const site=o=>'<div class="siteRow"><button data-obj="'+o.key+'">'+
    '<em>'+o.num+'</em><span><strong>'+esc(o.name)+'</strong> <i></i><small></small></span></button>'+
    (quick?'<button class="warOrder" data-assault="'+o.key+'" title="'+quick+'至'+esc(o.name)+'，Shift 追加路点">'+quick+'</button>':'')+'</div>';
  return {sites:rows.filter(o=>o.role==='site').map(site).join(''),
    camps:rows.filter(o=>o.role==='camp').map(camp).join('')};
}
function notice(text,error=false){
  const el=UI.$('plotNotice');
  if(!el)return;
  el.textContent=text;el.classList.toggle('warn',error);
  clearTimeout(el.timer);el.timer=setTimeout(()=>el.textContent='',2300);
}
function overlay(c,m,points=[],chosen=0,g=null,main=null,layer=null){
  c.save();c.setTransform(c.canvas.width/W,0,0,c.canvas.height/H,0,0);
  if(g&&g.sim.fog){
    c.save();c.translate((W-scaleX)/2,(H-scaleY)/2);
    c.transform(scaleX/(2*m.w),scaleY/(2*m.w),-scaleX/(2*m.w),scaleY/(2*m.w),scaleX/2,0);
    c.globalAlpha=.47;c.imageSmoothingEnabled=false;c.drawImage(g.scene.mask,0,0);c.restore();
  }
  if(layer)region(c,m,layer.layout,!!g?.sim.war?.active);
  c.save();
  if(layer&&main?.type!=='worker')c.globalAlpha=.52;
  const liveNodes=g&&new Set(g.sim.entities.filter(e=>e.type==='node').map(e=>e.y*m.w+e.x));
  for(const n of m.nodes){
    // Only mark a deposit as exhausted when the player can see the tile.
    if(g&&g.sim.visible(g.team,n.x,n.y)&&!liveNodes.has(n.y*m.w+n.x)){
      const [x,y]=xy(m,n);
      dot(c,x,y,4,'#38494b','#cac09b',1);
      line(c,[x-2,y],[x+2,y],1,'#efe3c1');
    }else deposit(c,m,n,false);
  }
  c.restore();
  m.spawns.forEach((p,i)=>start(c,m,p,i,false));
  if(g){
    const {sim,team,scene:s}=g;
    for(const e of sim.entities){
      if(e.wild){
        if(sim.visible(team,e.x,e.y)&&e.hp>0)dot(c,...xy(m,e),6,campColors[e.kind],'#08191c',2);
        continue;
      }
      if(e.team<0||e.team!==team&&!sim.visible(team,e.x,e.y))continue;
      const [x,y]=xy(m,e);
      if(e.type==='depot'){
        c.lineWidth=2;diamond(c,x,y,10,10,teams[e.team],'#071e22');diamond(c,x,y,5,5,'#123639');
      }else if(e.type!=='base')dot(c,x,y,e.building||e.hero?5:3.3,teams[e.team],'#021715',1);
    }
    if(main?.team===team){
      const [x,y]=xy(m,main);
      dot(c,x,y,10,'#f7f9b31a','#fff8c9',2);
      const target=main.rally||(main.order?.type==='gather'&&sim.get(main.order.target));
      if(target){
        const end=xy(m,target);
        c.setLineDash([6,4]);line(c,[x,y],end,2.7,'#fff7a3');c.setLineDash([]);
        dot(c,...end,9,'#fff0ad44','#fff6c4',2);
      }
    }
    if(main?.team===team&&['move','attackMove'].includes(main.order?.type)){
      let a=xy(m,main);
      const reserved=layer?.rows.map(o=>[o.X,o.Y]);
      let i=0;
      for(const p of [main.order,...main.order.waypoints||[]]){
        const b=xy(m,p);
        line(c,a,b,5,'#07162299');line(c,a,b,2.3,p.type==='move'?'#fff1a0':'#ff9973');
        const tag=layer?freeLabel(...b,reserved,35):b;
        if(layer){
          reserved.push(tag);
          if(tag[0]!==b[0]||tag[1]!==b[1])line(c,b,tag,2,'#fff4c2');
        }
        dot(c,...tag,layer?10:8,'#fff4c2','#061718');
        c.fillStyle='#1e2829';c.font=layer?'bold 16px sans-serif':'bold 13px sans-serif';c.textAlign='center';c.textBaseline='middle';
        c.fillText(++i,tag[0],tag[1]+.6);a=b;
      }
    }
    const [x,y]=xy(m,s.world({x:s.ox,y:s.oy})),w=scaleX*s.w/(80*m.w*s.z),h=scaleY*(s.h-s.top-s.bottom)/(42*m.w*s.z);
    c.lineWidth=2;c.strokeStyle='#fff6ce';c.strokeRect(x-w/2,y-h/2,w,h);
  }
  if(!layer)marks(c,m,points,chosen);
  else warMarks(c,m,layer.rows,chosen);
  c.restore();
}
function thumb(map,idx){
  const card=UI.$('postage');
  if(!map||!card)return;
  const area=Warfield.layout(map),layout=ruleset()?area:null;
  const c=card.getContext('2d');
  UI.$('winConquest').textContent=area.sites.length>=2?'占点积威望或破城':'本图仅可破城';
  paper(c,map,true);
  if(layout){
    c.save();c.setTransform(card.width/W,0,0,card.height/H,0,0);
    region(c,map,layout,false);
    warMarks(c,map,objectives(map,layout),null,true);c.restore();
  }
  UI.$('fieldName').innerHTML=UI.esc(map.name)+'<small>'+map.w+' × '+map.h+'</small>';
  UI.$('fieldLine').innerHTML=(layout?Conquest.events[layout.event].name:profile(idx).theme)+'<b>查看全图　›</b>';
}
function choose(){
  const {$,modal,maps,refresh,hide}=UI;
  const list=maps();
  modal('选择战场','<div class="chartGrid"><div id="lands"></div><div id="landView"></div></div>',hide,true);
  $('panel').className='wide charts';
  const order=list.map((_,i)=>i);
  $('lands').innerHTML=order.map(i=>{
    const m=list[i];
    return '<button data-land="'+i+'"><span>'+UI.esc(m.name)+'</span><small>'+m.w+' × '+m.h+'　·　'+profile(i).theme+'</small></button>';
  }).join('');
  function select(i){
    const m=list[i];
    for(const b of $('lands').children)b.classList.toggle('picked',+b.dataset.land===i);
    page(m,i,null,$('landView'));
    UI.listen('applyField',()=>{refresh(i);hide()});
  }
  $('lands').onclick=e=>{const b=e.target.closest('[data-land]');if(b)select(+b.dataset.land)};
  select(+$('maps').value);
}
function battle(g,resume,selected,target,marching){
  const {$,S,modal}=UI,m=g.sim.map;
  const idx=g.sim.war?.index??S.builtin.findIndex(a=>a.name===m.name&&a.w===m.w&&a.tiles.every((id,i)=>m.tiles[i]===id));
  modal('战场全图','<div id="battleAtlas"></div>',resume,true);
  $('panel').className='wide charts';
  page(m,idx,{g,resume,selected,target,marching},$('battleAtlas'));
}
function page(m,idx,live,el){
  if(!live&&ruleset())m=Conquest.prepareMap(m);
  const {$,esc}=UI,guide=profile(idx),sites=pins(m,guide);
  const sim=live?.g.sim,war=sim?.war;
  const fields=sim?.mineFields||Lands.hunts(m);
  const opening=fields.filter(f=>f.tier<2&&Math.hypot(f.x-m.spawns[live?.g.team||0].x,f.y-m.spawns[live?.g.team||0].y)<23)
    .sort((a,b)=>a.tier-b.tier).slice(0,2);
  const patrol=live&&opening.length?'<div class="fieldOrders">'+opening.map((f,i)=>
    '<button data-hunt="'+i+'" title="左键定位，右键进攻，Shift 追加路点">'+(f.tier?'金脉矿':'金木矿')+' · '+f.guards.length+' 兽</button>').join('')+'</div>':'';
  const mining=fields.length?'<div class="landMining"><b>矿区守兽 · '+fields.length+' 处</b>'+(patrol||'<br>近矿练级，清场后运量翻倍。金环标出伴生资源。<br>')+'<span>速</span> 移速 +25%　<span>缓</span> −25%　<span>望</span> 视野 +3</div>':'';
  const layout=live?war?.layout:ruleset()?Warfield.layout(m):null;
  const layers=layout?'<div class="chartLayers"><button id="chartObjectives">逐鹿目标</button><button id="chartLand">地形资源</button></div>':'';
  const sidebar=layout?'<section id="warNotes"><div id="chartScore"></div><div id="chartSites"></div><div id="chartEvent"></div><div id="chartCamps"></div></section>':'';
  const specialKey=layout?'<div class="warKey" id="warKey"><i>◆ 青方</i><i>◆ 红方</i><i>● 中立据点</i>'+
    (layout.passages.length?'<i>▧ 临时通道</i>':layout.event==='meteor'?'<i>☆ 星陨</i>':'')+'</div>':'';
  const briefing=layout?.sites.length?'地面战兵占点。切换「地形资源」查看矿区与地形效果。':'此图没有可争夺的据点。';
  const sums=m.nodes.reduce((a,n)=>{a[n.kind]+=n.amount;return a},[0,0,0]);
  const stage=live?'outlook':'preview';
  const summary=sums.map((v,i)=>'<span>'+icon(i)+' '+v.toLocaleString('zh-CN')+'</span>').join('');
  el.classList.toggle('hasObjectives',!!layout);
  el.innerHTML='<header class="landTitle"><h3>'+esc(m.name)+'</h3><b>'+m.w+' × '+m.h+'</b><span>'+guide.theme+'</span>'+layers+'</header>'+
    '<div class="landCols"><div class="chartBody"><div class="mapPaper"><canvas id="'+stage+'" width="1400" height="924"></canvas><span class="chartHint" id="chartHint"></span><span id="plotNotice" role="status"></span></div>'+
    '<div class="plotKey" id="oreKey"><i>◆ 青方</i><i>◆ 红方</i><i>● 金矿</i><i>▲ 灵木</i><i>◆ 地脉</i>'+(m.zones?.some(z=>z.kind===3)?'<i>营 营坪</i>':'')+'</div>'+specialKey+'</div>'+
    '<section class="landNotes" id="survey"><p>'+guide.intro+'</p>'+mining+'<div class="siteList">'+sites.map(s=>'<button data-pin="'+s.n+'"><em>'+s.n+'</em><span><b>'+s.label+'</b><small>'+s.tip+'</small></span></button>').join('')+'</div>'+
    '<div class="oreTotal">全图初始储量<div>'+summary+'</div></div></section>'+sidebar+'</div>'+
    (live?'<div class="chartFoot"><div><button class="small" id="plotMove">行军 M</button> <button class="small" id="plotAttack">进攻 A</button></div><span id="plotInfo"></span><button id="returnField" class="minor">回到战场　Tab</button></div>':
    '<div class="chartFoot"><span id="previewHint">资源图标代表初始位置。悬停查看储量。</span><button class="primary" id="applyField">选用此图</button></div>');
  const cv=$(stage),c=cv.getContext('2d');
  const bg=document.createElement('canvas');bg.width=cv.width;bg.height=cv.height;
  paper(bg.getContext('2d'),m);
  let chosen=0,marching=!!live?.marching,next=0,revision=war?.revision;
  let showWar=!!layout,rows=[];
  const isMine=e=>live&&e?.team===live.g.team;
  const canRally=e=>isMine(e)&&e.building&&e.progress===1&&live.g.defs[e.type].trains?.length;
  const canGather=()=>live&&live.selected().length>0&&live.selected().every(e=>isMine(e)&&e.type==='worker');
  const deposits=m.nodes.map(n=>({n,uv:xy(m,n)}));
  const nearest=(x,y)=>{
    let found=null,best=12;
    for(const {n,uv:[u,v]} of deposits){
      const dist=Math.hypot(u-x,v-y);
      if(dist<best){best=dist;found=n}
    }
    return found;
  };
  // Public deposits are on the survey. Current stocks require allied vision.
  const stock=n=>{
    if(!live||!n||!live.g.sim.visible(live.g.team,n.x,n.y))return;
    return live.g.sim.entities.find(e=>e.type==='node'&&e.x===n.x&&e.y===n.y)||null;
  };
  function updateWar(){
    const time=sim?.time||0,main=live?.selected()[0];
    rows=objectives(m,layout,war,time);
    const quick=canRally(main)?'集结':isMine(main)&&!main.building?'进攻':'';
    const list=warList(rows,quick);
    UI.set($('chartScore'),warScore(layout,war,time));
    UI.set($('chartEvent'),warNote(layout,war,time));
    UI.set($('chartSites'),list.sites);
    const camps=$('chartCamps');
    if(camps._html!==list.camps){
      UI.set(camps,list.camps);
      for(const portrait of camps.querySelectorAll('canvas[data-creature]')){
        campPortrait(portrait.getContext('2d'),+portrait.dataset.creature,72,54,61);
      }
    }
    // Update progress in place so a live LAN tick never replaces buttons
    // between pointerdown and click while a unit captures an objective.
    for(const b of el.querySelectorAll('[data-obj]')){
      const o=rows.find(r=>r.key===b.dataset.obj);
      b.classList.toggle('picked',o.key===chosen);
      if(b.title===o.hint)continue;
      b.title=o.hint;
      if(o.role==='site'){
        b.querySelector('em').style.color=teams[o.owner]||gold;
        const label=b.querySelector('i');
        label.style.color=o.contested?'#ffb083':teams[o.claim]||teams[o.owner]||gold;
        label.textContent=o.state;
        b.querySelector('small').textContent=o.bonus;
      }else{
        b.classList.toggle('slayed',!!o.dead);
        b.querySelector('small').textContent=o.state;
      }
    }
    if(chosen){
      const row=rows.find(o=>o.key===chosen);
      $('chartHint').textContent=row?.hint||'';
      if(!row)chosen=0;
    }
  }
  const redraw=()=>{
    if(war&&revision!==war.revision){
      paper(bg.getContext('2d'),m);revision=war.revision;
    }
    if(showWar)updateWar();
    c.clearRect(0,0,cv.width,cv.height);c.drawImage(bg,0,0);
    overlay(c,m,sites,chosen,live?.g,live?.selected()[0],showWar?{layout,rows}:null);
    if(!showWar)for(const b of el.querySelectorAll('[data-pin]'))b.classList.toggle('picked',+b.dataset.pin===chosen);
  };
  const locate=p=>{live.g.scene.center(p);live.resume()};
  const mode=attack=>{
    marching=attack;
    $('plotMove').classList.toggle('pickMode',!attack);
    $('plotAttack').classList.toggle('pickMode',attack);
  };
  if(live){
    const main=live.selected()[0],selected=live.selected().filter(o=>!o.building&&isMine(o));
    const hint=canRally(main)?'右键设置集结点':canGather()?'右键可见矿点采集，空地行军':selected.length?'已选 '+selected.length+'　右键下令，Shift 追加路点':'先在战场选择部队，再右键下令';
    $('plotInfo').textContent=hint+'　·　左键定位'+(live.g.net?'　联机未暂停':'');
    $('plotMove').disabled=$('plotAttack').disabled=!selected.length;
    $('plotMove').onclick=()=>mode(false);$('plotAttack').onclick=()=>mode(true);
    $('returnField').onclick=live.resume;
    mode(marching);
    if(live.g.net){
      const loop=time=>{
        if($('shade').hidden||$(stage)!==cv)return;
        if(time>=next){redraw();next=time+160}
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
  }
  function focus(n){
    if(chosen===n)return;
    chosen=n;redraw();
  }
  function layer(value){
    showWar=value;
    chosen=0;$('chartHint').textContent='';
    $('warKey').hidden=$('warNotes').hidden=!value;
    $('oreKey').hidden=$('survey').hidden=value;
    if(!live)$('previewHint').textContent=value?briefing:'资源图标代表初始位置。悬停查看储量。';
    for(const [id,picked] of [['chartObjectives',value],['chartLand',!value]]){
      $(id).classList.toggle('pickMode',picked);
      $(id).setAttribute('aria-pressed',String(picked));
    }
    redraw();
  }
  function order(p,resource,append,attack=marching){
    const main=live.selected()[0];
    if(!isMine(main)){notice('先在战场选择己方部队或生产建筑',true);return}
    const dest={x:p.x,y:p.y};
    if(canRally(main)){
      if(live.target(dest,main.type==='base'?resource:null,false,'rally'))notice('已设置集结点');
    }else if(!main.building){
      if(!attack&&!append&&canGather()&&resource){
        if(live.target(dest,resource,false,'gather'))notice('采集'+resources[resource.kind]);
      }else if(live.target(dest,null,append,attack?'attackMove':'move')){
        const route=main.order.waypoints;
        const extra=live.g.net?'':route?.length?'　追加路点 '+route.length+'/8':'';
        notice((attack?'攻击前进':'行军')+(p.name?' · '+p.name:'')+extra);
      }
    }else notice('此建筑无法设置集结点',true);
    redraw();
  }
  if(layout){
    $('chartObjectives').onclick=()=>layer(true);
    $('chartLand').onclick=()=>layer(false);
    const notes=$('warNotes');
    const rowAt=e=>{
      const b=e.target.closest('[data-obj],[data-assault]');
      return b&&rows.find(o=>o.key===(b.dataset.obj||b.dataset.assault));
    };
    notes.onpointerover=e=>{
      const row=rowAt(e);focus(row?.key||0);
      $('chartHint').textContent=row?.hint||'';
    };
    notes.onpointerleave=()=>{$('chartHint').textContent='';focus(0)};
    notes.onclick=e=>{
      const row=rowAt(e);if(!row)return;
      if(!live){focus(row.key);return}
      if(e.target.closest('[data-assault]'))order(row,null,e.shiftKey,true);
      else locate(row);
    };
    notes.oncontextmenu=e=>{
      const row=rowAt(e);if(!row)return;
      e.preventDefault();if(live)order(row,null,e.shiftKey);
    };
  }
  for(const b of el.querySelectorAll('[data-hunt]')){
    const field=opening[+b.dataset.hunt];
    b.onclick=()=>locate(field);
    b.oncontextmenu=e=>{e.preventDefault();order(field,null,e.shiftKey,true)};
    b.onpointerenter=()=>$('chartHint').textContent='初始守兽 ×'+field.guards.length+' · 左键定位，右键进攻，Shift 追加';
    b.onpointerleave=()=>$('chartHint').textContent='';
  }
  for(const b of el.querySelectorAll('[data-pin]')){
    const n=+b.dataset.pin;
    b.onpointerenter=()=>focus(n);
    b.onclick=()=>live?locate(sites[n-1]):focus(n);
  }
  const position=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]};
  const pick=(x,y,radius)=>{
    if(!showWar)return sites.find(s=>Math.hypot(s.X-x,s.Y-y)<radius);
    let best=null,dist=radius+4;
    for(const o of rows){
      const d=Math.min(Math.hypot(o.X-x,o.Y-y),Math.hypot(o.x0-x,o.y0-y)*1.9);
      if(d<dist){best=o;dist=d}
    }
    return best;
  };
  cv.onpointermove=e=>{
    const [x,y]=position(e),p=tile(m,x,y);
    const site=pick(x,y,21);
    const n=p&&nearest(x,y),current=stock(n);
    const zone=p&&Lands.herbs[Lands.zoneAt(m,p)?.kind];
    const field=n&&fields.find(f=>f.ore.some(o=>o.x===n.x&&o.y===n.y));
    const vein=n?.rich&&Lands.veins[n.kind];
    const guard=field?(current===undefined?' · 初始守兽 ×'+field.guards.length:current&&sim.guarded(current)?' · 守兽未清':' · 已清场'):'';
    focus(site?.key||site?.n||0);
    $('chartHint').textContent=site?site.hint||site.label:n?(vein?vein.name+' · '+vein.tip:resources[n.kind])+(current===undefined?'　初始 '+n.amount:current?'　剩余 '+current.amount:'　已采尽')+guard:zone?zone.name+' · '+zone.tip:p?['草地','河水','山石','密林','桥梁','道路'][m.tiles[Math.round(p.y)*m.w+Math.round(p.x)]]+'　'+Math.round(p.x)+' · '+Math.round(p.y):'';
  };
  cv.onpointerleave=()=>{$('chartHint').textContent='';focus(0)};
  cv.oncontextmenu=e=>e.preventDefault();
  cv.onpointerdown=e=>{
    e.preventDefault();
    const [x,y]=position(e),pin=pick(x,y,19);
    if(!live){if(pin)focus(pin.key||pin.n);return}
    const p=pin||tile(m,x,y);
    if(!p)return;
    if(e.button===0)locate(p);
    if(e.button!==2)return;
    order(p,pin?null:stock(nearest(x,y)),e.shiftKey);
  };
  if(layout)layer(true);else redraw();
}
globalThis.WorldChart={paper,marks,pins,overlay,profile,xy,tile,thumb,choose,battle,notice,objectives,warMarks,region};
})();
