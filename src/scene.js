(() => {
'use strict';
const { $ }=UI, tau=Math.PI*2,cos=Math.cos,sin=Math.sin;
const color=['#51f5d5','#ff6b58'];

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const project=({x,y})=>({x:(x-y)*40,y:(x+y)*21}), inverse=(x,y)=>({x:(x/40+y/21)*.5,y:(y/21-x/40)*.5});
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
// The art already distinguishes silhouettes. Apply a modest physical scale
// to the figure, click box, status bars and foot ring together.
const unitScale=e=>e.team>=0&&!e.building ? .9+((e.radius??.32)-.24)*.72:1;
// The same circular distances used by movement project to ellipses here.
function zonePaint(c,map,z,view,time){
  for(const area of map.zones||[]){
    const p=project(area),a=Lands.herbs[area.kind],w=area.r*40*Math.SQRT2,h=area.r*21*Math.SQRT2;
    if(p.x+w<view.left||p.x-w>view.right||p.y+h<view.top||p.y-h>view.bottom)continue;
    c.save();c.translate(p.x,p.y);
    const ink=area.kind===1?'#723f24':area.kind===0?'#0a9981':'#734ac5';
    oval(c,0,0,w,h,ink+'36',ink+'99',2);
    c.setLineDash([11,7]);oval(c,0,0,w-3,h-2,null,a.color+'e0',2);
    c.setLineDash([]);
    for(let i=0;i<18;i++){
      const t=i*2.4,d=Math.sqrt((i+1)/19)*.82;
      const x=Math.cos(t)*w*d,y=Math.sin(t)*h*d;
      if(area.kind===1){
        oval(c,x,y,11+(i%3)*7,5+(i%2)*4,'#56381646','#f6b27472');
        oval(c,x+5,y-2,5,1.4,'#ffdfa689');
      }else if(area.kind===0){
        const u=x+Math.sin(time*2+t)*6;
        c.strokeStyle='#c3fff0b3';c.lineWidth=2.4;
        c.beginPath();c.moveTo(u-11,y-5);c.lineTo(u,y);c.lineTo(u-11,y+5);c.stroke();
      }else{
        oval(c,x,y+Math.sin(time*2+t)*3,2.7,2.7,'#ffeebac2');
      }
    }
    // Ground-level waystones leave room for formations and health bars.
    c.translate(0,h*.69);
    const k=Math.min(1.6,1/z);c.scale(k,k);
    c.fillStyle='#102323e0';c.strokeStyle=a.color;c.lineWidth=1.3;
    c.beginPath();c.roundRect(-30,-11,60,22,6);c.fill();c.stroke();
    c.font='bold 13px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=a.color;c.fillText(a.name,0,0);
    c.restore();
  }
}
function box(e){
  if(e.wild)return WildArt.extent(e.kind).map(v=>v*(e.grade==null?1:e.grade<2 ? .67 : .85));
  const metrics=Art.extent(e.type,e.air,e.hero)||[25,57,7],k=unitScale(e);
  return k===1?metrics:metrics.map(v=>v*k);
}
function oval(c,x,y,w,h,fill,stroke,lw=1){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);
  if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}
}
function line(c,col,w,...points){
  c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
function caption(c,x,y,txt,col='#fff6c9',size=14){
  c.font='600 '+size+'px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=3;c.lineJoin='round';c.strokeStyle='#0a171bde';c.strokeText(txt,x,y);c.fillStyle=col;c.fillText(txt,x,y)
}
class Scene{
  constructor(match){
    this.m=match;this.sim=match.sim;this.map=match.sim.map;this.team=match.team;
    this.cv=$('game');this.ctx=this.cv.getContext('2d',{alpha:false});this.mini=$('minimap');
    this.bg=canvas(this.mini.width,this.mini.height);Terrain.mini(this.bg.getContext('2d'),this.map,this.bg.width,this.bg.height);
    this.revision=this.sim.war?.active?null:this.sim.war?.revision;
    this.mask=canvas(this.map.w,this.map.h);
    this.mouse={x:-200,y:-200};this.edgePointer=null;this.visible=[];this.pings=[];this.keys=new Set();
    this.resize();this.z=clamp(Math.min(this.w/1180,this.h/685),.53,1.6);
    this.center(this.map.spawns[this.team]);this.cx+=this.team?-70:70;
    Terrain.prepare(this.map);this.draw(0);
  }
  resize(){
    this.w=innerWidth;this.h=innerHeight;this.r=Math.min(1.65,devicePixelRatio||1);
    this.cv.width=Math.round(this.w*this.r);this.cv.height=Math.round(this.h*this.r);
    this.top=$('bar').offsetHeight;this.bottom=$('dock').offsetHeight;
    this.ox=this.w/2;this.oy=(this.h+this.top-this.bottom)*.5;
  }
  center(pt){const p=project(pt);this.cx=p.x;this.cy=p.y-8}
  focusBeacon(pt){
    const marker=this.m.mission&&Beacons.hit(this.arrows,pt);
    if(!marker)return false;
    this.center(marker);this.edgePointer=null;
    this.pings.push({x:marker.x,y:marker.y,t:this.sim.time,c:Beacons.tint(marker)});
    return true
  }
  world(pt){
    return inverse(this.cx+(pt.x-this.ox)/this.z,this.cy+(pt.y-this.oy)/this.z)
  }
  screen(e){const p=project(e);return{x:this.ox+(p.x-this.cx)*this.z,y:this.oy+(p.y-this.cy)*this.z}}
  at(pt){
    const q=this.world(pt),p=project(q);
    for(let i=this.visible.length-1;i>=0;i--){
      const e=this.visible[i],s=project(e),[w,h,b]=box(e);
      const x=(p.x-s.x)/w,y=(p.y-s.y+(h-b)/2)/((h+b)/2);
      if(Math.abs(x)<=1.06&&Math.abs(y)<=1.08&&x*x+y*y<1.43)return e;
    }
    return null
  }
  miniPoint(e){
    const b=this.mini.getBoundingClientRect(),s=this.map.w;
    const dx=((e.clientX-b.left)/b.width-.5)*s,dy=(e.clientY-b.top)/b.height*s-.5;
    return{x:clamp(dy+dx,0,s-1),y:clamp(dy-dx,0,s-1)}
  }
  zoom(by,pt){
    const a=project(this.world(pt));this.z=clamp(this.z*by,this.map.w>46?.29:.4,2.15);
    this.cx=a.x-(pt.x-this.ox)/this.z;this.cy=a.y-(pt.y-this.oy)/this.z;
  }
  pan(dt){
    const keys=this.keys;
    // The HUD covers the canvas at the window edges. Keep the field-side
    // strips usable too, especially when the browser isn't fullscreen.
    const p=this.m.active()&&!this.drag&&!this.mapDrag&&this.edgePointer;
    const margin=10;
    const up=p&&(p.y<margin||(this.over&&p.y>=this.top&&p.y<this.top+margin));
    const down=p&&(p.y>=this.h-margin||(this.over&&p.y<this.h-this.bottom&&p.y>=this.h-this.bottom-margin));
    const v=dt*740/this.z;
    this.cx+=v*((keys.has('ArrowRight')||p&&p.x>=this.w-margin?1:0)-(keys.has('ArrowLeft')||p&&p.x<margin?1:0));
    this.cy+=v*((keys.has('ArrowDown')||down?1:0)-(keys.has('ArrowUp')||up?1:0));
    const center=inverse(this.cx,this.cy),s=this.map.w;
    const cl=project({x:clamp(center.x,0,s-1),y:clamp(center.y,0,s-1)});
    this.cx=cl.x;this.cy=cl.y
  }
  fog(){
    const {sim,team,map}=this;if(!sim.fog)return;
    if(this.fogTick!==sim.tick&&(!this.fogTick||sim.tick-this.fogTick>=3)){
      const c=this.mask.getContext('2d'),im=c.createImageData(map.w,map.h);
      for(let i=0;i<map.w*map.h;i++){
        const n=i*4;
        im.data[n]=6;im.data[n+1]=22;im.data[n+2]=30;
        im.data[n+3]=sim.sight[team][i]?0:sim.seen[team][i]?108:205;
      }
      c.putImageData(im,0,0);this.fogTick=sim.tick;
    }
    const c=this.ctx;c.save();c.transform(40,21,-40,21,0,-21);
    c.drawImage(this.mask,0,0);c.restore();
  }
  radar(view,markers){
    const m=this.mini,c=m.getContext('2d'),w=m.width,h=m.height,s=this.map.w;
    const xy=e=>[w*(.5+(e.x-e.y)/(2*s)),h*(e.x+e.y+1)/(2*s)];
    c.clearRect(0,0,w,h);c.drawImage(this.bg,0,0);
    c.save();c.beginPath();c.moveTo(w/2,0);c.lineTo(w,h/2);c.lineTo(w/2,h);c.lineTo(0,h/2);c.closePath();c.clip();
    if(this.sim.fog){c.save();c.transform(w/(2*s),h/(2*s),-w/(2*s),h/(2*s),w/2,0);c.globalAlpha=.6;c.drawImage(this.mask,0,0);c.restore()}
    for(const e of this.sim.entities){
      if(e.team!==this.team&&e.team!==-1&&!this.sim.visible(this.team,e.x,e.y))continue;
      const [x,y]=xy(e),r=e.team<0?Math.min(3.7,240/s):e.building?7:e.hero?6:4.2;
      if(e.wild){WarPaint.guardian(c,x,y,e.kind);continue}
        if(e.type==='depot'){
          c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle=color[e.team];c.fillRect(-7,-7,14,14);
          c.fillStyle='#0d2325';c.fillRect(-3,-3,6,6);c.restore();continue;
        }
      if(e.type==='node'){
        if(e.rich)oval(c,x,y,r+2,r+2,null,'#ffef99',1.65);
        Terrain.marker(c,x,y,e.kind,r,1.35);
      }else oval(c,x,y,r,r,color[e.team],'#051c21',1.5);
    }
    if(this.sim.war)WarPaint.radar(c,this.sim,xy);
    this.map.spawns.forEach((p,i)=>{
      const [x,y]=xy(p);c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle=color[i];c.fillRect(-9,-9,18,18);
      c.strokeStyle='#fff3d0';c.lineWidth=2.5;c.strokeRect(-9,-9,18,18);c.restore();
    });
    c.lineWidth=3;c.strokeStyle='#fff4cd';c.strokeRect(w*(.5+view.left/(s*80)),h*(view.top+21)/(42*s),w*(view.right-view.left)/(80*s),h*(view.bottom-view.top)/(42*s));
    if(markers)Beacons.radar(c,markers,xy,this.sim.time);
    c.restore();
  }
  draw(dt){
    const {sim,team,ctx:c,m,z,r}=this;
    if(this.w!==innerWidth||this.h!==innerHeight)this.resize();
    this.pan(dt);
    if(sim.war&&sim.war.revision!==this.revision){
      this.revision=sim.war.revision;
      const w=sim.war;
      Terrain.refresh(this.map,w.active&&w.layout.event==='tide'?w.layout.passages:[]);
      const g=this.bg.getContext('2d');
      g.clearRect(0,0,this.bg.width,this.bg.height);
      Terrain.mini(g,this.map,this.bg.width,this.bg.height);
      this.fogTick=null;
    }
    const view={left:this.cx-this.ox/z,right:this.cx+(this.w-this.ox)/z,top:this.cy-this.oy/z,bottom:this.cy+(this.h-this.oy)/z};
    c.setTransform(r*z,0,0,r*z,-view.left*r*z,-view.top*r*z);
    Terrain.draw(c,this.map,sim.time,view);zonePaint(c,this.map,z,view,sim.time);this.fog();
    this.visible=sim.entities.filter(e=>{
      if(e.team!==team&&!sim.visible(team,e.x,e.y)&&!(e.team===-1&&sim.explored(team,e.x,e.y)))return false;
      const p=project(e);return p.x>view.left-120&&p.x<view.right+120&&p.y>view.top-50&&p.y<view.bottom+160;
    }).sort((a,b)=>(!!a.air-!!b.air)||((a.x+a.y)-(b.x+b.y))||a.id-b.id);
    // All three passes see the same snapshot, even when an escort just moved.
    const markers=m.mission?.markers?Beacons.collect(this):null;
    if(markers)Beacons.ground(c,this,markers,project);
    const onArrow=markers&&!m.action&&Beacons.hit(this.arrows,this.mouse);
    const hover=this.hover=this.over&&m.active()&&!onArrow?this.at(this.mouse):null;
    const hint=sim.war&&WarPaint.field(c,this,view,project,
      this.over&&m.active()&&!hover&&!this.drag&&!m.action?this.world(this.mouse):null);
    const selected=m.ids;
    this.cv.style.cursor=m.action?'crosshair':this.drag?.pan?'grabbing':hover||onArrow?'pointer':'default';
    const main=sim.get(selected[0]);
    // Range is measured to the target's edge. Show just one firing line,
    // even for a large group, and never mark a target outside team vision.
    const inspect=this.alt&&hover?hover:selected.length===1?main:null;
    if(inspect?.team>=0 && inspect.damage && inspect.progress===1 &&
       (inspect.team===team || sim.visible(team,inspect.x,inspect.y))){
      const d=DATA.races[inspect.race].defs[inspect.type];
      const reach=sim.attackRange(inspect,d);
      const p=project(inspect),col=inspect.team===team?'#8dffe9a8':'#ffae8dd4';
      c.save();c.setLineDash([8/z,6/z]);
      oval(c,p.x,p.y,40*reach*Math.SQRT2,21*reach*Math.SQRT2,null,col,1.45/z);
      const spread=d.splash||d.volley;
      const target=sim.get(inspect.focus);
      if(spread && inspect.team===team && target && sim.visible(team,target.x,target.y)){
        const at=project(target),r=spread[0]*Math.SQRT2;
        c.setLineDash(d.splash?[]:[4/z,4/z]);
        oval(c,at.x,at.y,40*r,21*r,'#ffbf5017','#ffcc78da',1.5/z);
      }
      c.restore();
    }
    if((m.race===1||m.race===2)&&(main?.team===team&&main.type==='relic'||m.action?.what==='relic')){
      const loc=m.action?.what==='relic'?this.world(this.mouse):main;
      const p=project({x:Math.round(loc.x),y:Math.round(loc.y)});
      c.save();c.setLineDash([6,5]);
      oval(c,p.x,p.y,6*40*Math.SQRT2,6*21*Math.SQRT2,m.race===1?'#ffab4224':'#37e1c52a',m.race===1?'#ffe489':'#c2fff8',2/z);
      c.restore()
    }
    if(main?.team===team){
      let to=main.rally;
      if(!main.building){const o=main.order;to=o?.target?sim.get(o.target):o?.x!=null?o:null}
      if(to&&(to.team==null||to.team===team||sim.visible(team,to.x,to.y))){
        const a=project(main),b=project(to);c.setLineDash([6,6]);line(c,'#ffffbd95',1.8,a.x,a.y,b.x,b.y);c.setLineDash([]);
        oval(c,b.x,b.y,14,7,null,'#ffeb91',2);
        if(to.waypoints?.length){
          let prev=b,i=1;
          caption(c,b.x,b.y-16/z,i,'#fff5c3',13/z);
          for(const p of to.waypoints){
            const point=project(p),col=p.type==='move'?'#fff4a8':'#ff9973';
            c.setLineDash([6/z,6/z]);line(c,col,1.6/z,prev.x,prev.y,point.x,point.y);c.setLineDash([]);
            oval(c,point.x,point.y,10/z,5/z,'#0c262a80',col,1.6/z);
            caption(c,point.x,point.y-16/z,++i,col,13/z);prev=point;
          }
        }
        if(main.building){line(c,'#fff6bc',2,b.x,b.y,b.x,b.y-38);c.fillStyle=color[team];c.fillRect(b.x+1,b.y-38,21,13)}
      }
    }
    // Circles stay on the ground. Only reduce particles where casts actually overlap.
    const spells=[],foreground=[];
    for(const fx of sim.effects){
      if(!sim.effectVisible(team,fx))continue;
      if(!fx.shattered&&(fx.type==='skill'||fx.type==='advanced')){
        const p=project(fx);
        if(p.x<view.left-260||p.x>view.right+260||p.y<view.top-130||p.y>view.bottom+250)continue;
        spells.push({fx,...p,compact:false})
      }else if(fx.type==='combo'){
        // One callout per nearby exchange. Persistent marks stay on the HP bar.
        if(!foreground.some(a=>a.type==='combo' && Math.abs(a.x-fx.x)<2.6 && Math.abs(a.y-fx.y)<2.6))foreground.push(fx);
      }else foreground.push(fx)
    }
    for(const s of spells){
      let count=0;
      for(const b of spells){
        if(Math.abs(s.x-b.x)<235&&Math.abs(s.y-b.y)<130&&++count>=4){s.compact=true;break}
      }
      c.save();c.translate(s.x,s.y);
      CombatFX.draw(c,s.fx,0,0,'ground',s.compact);c.restore()
    }
    for(const e of this.visible){
      const {x,y}=project(e),sel=selected.includes(e.id),over=e===hover;
      c.save();c.translate(x,y);
      if(e.type==='node'&&e.rich){
        oval(c,0,0,37,17,'#fff07331','#593819',4);
        oval(c,0,0,37,17,null,'#ffe88f',2.4);
      }
      if(sel||over){
        const w=e.wild?box(e)[0]*.8:e.building?box(e)[0]*.94:e.type==='node'?32:Math.max(15,e.radius*40*Math.SQRT2+2);
        oval(c,0,0,w,w*.46,'#fff6b61f','#0d2627c9',4/z);
        oval(c,0,0,w,w*.46,null,sel?e.team<0?'#ffdd90':color[e.team]:'#fff3cd',2.2/z)
      }
      if(sim.war&&e.team===team&&(over||e.id===selected[0])&&
          (e.talent==='banner'||e.type==='base'&&sim.war.shield[team]<=sim.time)){
        const radius=e.talent==='banner'?4.5:7;
        c.save();c.setLineDash([8/z,6/z]);
        oval(c,0,0,40*radius*Math.SQRT2,21*radius*Math.SQRT2,'#a3fadd0e','#c2ffe199',1.4/z);
        c.restore()
      }
      if(e.wild){
        const scale=e.grade==null?1:e.grade<2 ? .67 : .85;
        c.save();c.scale(scale,scale);WildArt.draw(c,e,sim.time,sel);c.restore();
      }
      else {const k=unitScale(e);c.save();c.scale(k,k);Art.draw(c,e,sim.time,sel);c.restore()}
      if(e.type==='base'&&sim.war?.shield?.[e.team]>sim.time)WarPaint.fort(c,sim.time,z,sel||over);
      c.restore();
    }
    // Keep status markers, hero ranks and health bars above every spell.
    for(const fx of foreground)this.effect(fx);
    for(const s of spells)this.effect(s.fx,s.compact);
    for(const e of this.visible){
      if(e.team===-1)continue;
      const sel=selected.includes(e.id);
      const counter=e.team===team && sim.canCounter(e);
      const candidate=e.team===team&&e.level>=4&&!e.hero&&!sim.promoteError(e);
      if(!counter&&!candidate&&!sel&&hover!==e&&e.hp>=e.maxHp&&!e.hero&&!this.alt&&!e.elementMarks&&!e.mindHits&&!e.beaconTime&&e.progress>=1&&!e.queue?.length)continue;
      const p=project(e),w=e.wild?(e.kind===2?90:63):e.building?82:37,h=5;
      c.save();c.translate(p.x,p.y-(box(e)[1]+(e.hero?20:3))-9/z);c.scale(1/z,1/z);
      c.fillStyle='#081819e6';c.fillRect(-w/2-1,-1,w+2,h+2);c.fillStyle=e.wild?'#ffb847':color[e.team];c.fillRect(-w/2,0,w*clamp(e.hp/e.maxHp,0,1),h);
      if(e.building&&(e.progress<1||e.queue.length)){
        c.fillStyle='#102022';c.fillRect(-w/2-1,5,w+2,5);c.fillStyle='#ffda70';c.fillRect(-w/2,6,w*(e.progress<1?e.progress:e.queue[0].progress),3)
      }
      if(e.level>1)caption(c,-w/2-9,2,e.level,e.hero?'#ffe07e':'white',12);
      if(e.talent)caption(c,-w/2-25,2,({blade:'破',ward:'金',banner:'统'})[e.talent],'#ffe49b',12);
      if(counter || candidate || e.beaconTime>0 || e.mindHits || e.mindLock>1 || e.elementMarks){
        const labels=[];
        for(const el in e.elementMarks){
          const step=e.elementMarks[el],m=Affinity.marks[el];
          if(step.hits)labels.push([el+step.hits+'/3',m.color]);
          else if(Affinity.active(step,el))labels.unshift([m.name,m.color]);
        }
        if(candidate)labels.push(['晋升 I','#ffdd87']);
        if(counter)labels.unshift(['可反击','#9ff3d7']);
        if(e.beaconTime>0)labels.unshift(['破云 '+Math.ceil(e.beaconTime),'#ffd675']);
        if(e.mindHits||e.mindLock>1)labels.push([e.mindLock>1?'失神':'心'+e.mindHits+'/3','#e5b6ff']);
        // Keep large formations legible. Hover or select to inspect every counter.
        const count=Math.min(labels.length,sel||hover===e?labels.length:2);
        for(let i=0;i<count;i++){
          const x=i===count-1&&count%2?0:i%2?20:-20;
          caption(c,x,14+13*Math.floor(i/2),labels[i][0],labels[i][1],11);
        }
      }
      if(e.silenceTime>0||e.hexTime>0)caption(c,w/2+10,2,e.silenceTime>0?'禁':'缓',e.silenceTime>0?'#ffcb73':'#efb2ff',12);
      c.restore();
    }
    this.pings=this.pings.filter(a=>sim.time-a.t<.58);
    for(const a of this.pings){
      const age=(sim.time-a.t)/.58,p=project(a);
      c.save();c.globalAlpha=1-age;oval(c,p.x,p.y,12+age*26,6+age*13,null,a.c,3);
      line(c,a.c,3,p.x-8,p.y-27+age*12,p.x,p.y-17+age*12,p.x+8,p.y-27+age*12);c.restore()
    }
    if(m.action?.type==='build'&&this.over){
      const g=this.world(this.mouse),p={x:Math.round(g.x),y:Math.round(g.y)},a=project(p),type=m.action.what,ok=sim.canBuild(team,type,p.x,p.y);
      const k=['tower','house'].includes(type)?1:3;
      c.save();c.translate(a.x,a.y);c.beginPath();c.moveTo(-40*k,0);c.lineTo(0,-21*k);c.lineTo(40*k,0);c.lineTo(0,21*k);c.closePath();
      c.strokeStyle=ok?'#76ffad':'#ff6651';c.fillStyle=ok?'#24ff7e55':'#f44b408c';c.fill();c.lineWidth=3;c.stroke();
      c.globalAlpha=.65;Art.draw(c,{id:0,type,building:true,hp:100,maxHp:100,race:m.race,team,progress:1},sim.time,false);c.restore()
    }else if(hover&&!this.drag&&!m.action){
      const e=hover,p=project(e),name=e.wild?e.name+' · 守卫':e.team===-1?(e.rich?Lands.veins[e.kind].name:['金矿','灵木','地脉'][e.kind])+' · '+e.amount:DATA.races[e.race].defs[e.type].name+(e.hero?' · '+DATA.races[e.race].defs[e.type].heroTitle:'');
      c.save();c.translate(p.x,p.y-(box(e)[1]+(e.hero?20:3))-24/z);c.scale(1/z,1/z);
      if(e.type==='node'){
        const hue=Terrain.resourceColors[e.kind],pct=clamp(e.amount/e.capacity,0,1);
        c.fillStyle='#0b1f23e8';c.fillRect(-58,-15,116,32);
        c.strokeStyle=hue+'a0';c.lineWidth=1;c.strokeRect(-58,-15,116,32);
        c.fillStyle='#455150';c.fillRect(-50,9,100,3);
        c.fillStyle=hue;c.fillRect(-50,9,100*pct,3);
        Terrain.marker(c,-41,-3,e.kind,5,1.5);
        caption(c,8,-3,name,hue,13);
        const guarded=sim.visible(team,e.x,e.y)&&sim.guarded(e);
        if(e.rich||guarded)caption(c,0,-26,(guarded?'守兽未清 · 半载':'')+
          (e.rich?(guarded?' · 清场后':'')+Lands.veins[e.kind].tip:''),'#ffeb9e',13);
      }else caption(c,0,0,name,e.team===1-team?'#ffbf9c':'#fff5d4');
      if(e.team>=0 || e.wild){
        const d=Affinity.unit(e);
        let note=Affinity.label(d),ink='#ffe5ac';
        if(e.team!==team && main?.team===team && main.damage){
          const a=Affinity.unit(main),n=Affinity.primary(a,d,e.hero);
          const blocked=e.air&&!a.antiAir;
          note+='  /  '+a.name+(blocked?' 无法对空':n===-100?' 精神免疫':' 主击 '+Affinity.signed(n)+(a.basic.elemental&&d.element===a.basic.element?' 免叠层':''));
          ink=blocked||n<0?'#ffab90':n>0?'#8bffcf':ink;
        }
        caption(c,0,-19,note,ink,13);
      }
      c.restore()
    }
    c.setTransform(r,0,0,r,0,0);
    if(markers)this.arrows=Beacons.overlay(c,this,markers,box);
    if(hint)WarPaint.tooltip(c,this,hint);
    else if(!hover&&this.over&&!this.drag&&!m.action){
      const area=Lands.zoneAt(this.map,this.world(this.mouse)),info=Lands.herbs[area?.kind];
      if(info){
        c.save();c.translate(clamp(this.mouse.x,104,this.w-104),clamp(this.mouse.y-27,this.top+14,this.h-this.bottom-14));
        c.fillStyle='#091f26ed';c.fillRect(-101,-13,202,26);
        caption(c,0,0,info.name+' · '+info.tip,info.color,13);
        c.restore();
      }
    }
    if(this.drag&&!this.drag.pan){
      const {x,y}=this.drag,w=this.mouse.x-x,h=this.mouse.y-y;
      c.fillStyle='#6ef5d626';c.fillRect(x,y,w,h);c.strokeStyle='#bcfff2';c.lineWidth=1.4;c.strokeRect(x,y,w,h)
    }
    this.radar({...view,top:view.top+this.top/z,bottom:view.bottom-this.bottom/z},markers);
  }
  effect(f,compact=false){
    const c=this.ctx,u=f.age/f.duration,p=project(f),hue=color[f.team]||'#fdd86c';c.save();c.translate(p.x,p.y);
    if(f.type==='harvest'){
      const target=this.sim.get(f.target);
      if(target&&this.sim.visible(this.team,target.x,target.y)){
        const q=project(target);
        Art.harvest(c,f,q.x-p.x-15*(target.face||1),q.y-p.y);
      }
    }else if(f.type==='signature'){
      const target=this.sim.get(f.target);
      if(target&&target.hp>0&&this.sim.visible(this.team,target.x,target.y)){
        const pos=project(target);
        c.translate(pos.x-p.x,pos.y-p.y-(target.building?44:target.air?56:21));
        CombatFX.seal(c,f.action,u)
      }
    }else if(f.type==='combo'){
      const tint=color[f.side]||'#ffe194';
      c.globalAlpha=Math.min(1,4*(1-u));
      if(f.command){
        const r=f.radius*Math.min(1,u*4);
        oval(c,0,0,40*r,21*r,tint+'10',tint,1.5);
      }else oval(c,0,0,22+u*20,10+u*10,null,tint,2*(1-u));
      // An E and its command share one caption above the hero's health bar.
      if(!f.command)caption(c,0,(f.air?-128:-91)-u*28,f.label,'#fff1ac',14);
    }else if(f.type==='reaction'){
      const m=Affinity.marks[f.reaction];
      const col=m?.color||'#e4aeff';
      c.globalAlpha=1-u*u;
      const radius=f.radius*Math.sqrt(2)*Math.min(1,u*2.5);
      oval(c,0,0,40*radius,21*radius,col+'17',col,2);
      caption(c,0,(f.air?-105:-67)-20*u-(m?0:18),m?f.reaction+' · '+m.name:'失神',col,14);
    }else if(f.type==='death'&&!f.wild){
      CombatFX.draw(c,f,0,0)
    }else if(['shot','strike','skill','advanced'].includes(f.type)){
      const t=project({x:f.tx,y:f.ty});
      if(f.wild&&f.type==='strike')WarPaint.strike(c,f,t.x-p.x,t.y-p.y);
      else CombatFX.draw(c,f,t.x-p.x,t.y-p.y,'front',compact);
      if(f.type==='advanced'&&(!compact||f.source===this.m.ids[0]||f.source===this.hover?.id)){
        const race=DATA.races[f.race],skill=race?.defs[f.unit]?.advanced,caster=this.sim.get(f.source);
        c.globalAlpha=Math.min(1,3*(1-u));
        if(skill&&caster&&this.sim.visible(this.team,caster.x,caster.y)){
          const a=project(caster);
          const label=skill.name+(compact?'':' · '+race.paths[skill.branch].call.name+'号令');
          caption(c,a.x-p.x,a.y-p.y-box(caster)[1]-46-16*u,label,'#ffe085',16)
        }
      }
    }else{
      const hit=f.type==='hit',fall=f.type==='death',gold=['level','hero','build'].includes(f.type);
      const col=hit||fall?'#ffb058':gold?'#ffe180':f.type==='heal'?'#87fc8c':hue;
      c.globalAlpha=1-u;
      if(hit||fall||f.type==='heal')c.translate(0,f.air?-55:-24);
      const radius=hit?15:fall?48:f.type==='heal'?16:44*f.radius;
      if(!hit)oval(c,0,0,radius*(.3+.7*u),radius*(.15+.35*u),col+'20',col,3);
      for(let i=0;i<(hit?6:16);i++){
        const angle=i*2.4,dist=radius*(.14+.86*u),x=cos(angle)*dist,y=sin(angle)*dist*(hit?1:.55)-(hit?0:55*u*(i%4)/3);
        line(c,col,2.3,x,y,x-cos(angle)*7,y+(hit?-sin(angle)*7:10))
      }
      if(gold){
        const unit=this.sim.get(f.source);
        if(f.type==='hero'){
          if(unit&&this.sim.time-(unit.lastUltimate??-10)>f.age)
            caption(c,0,-box(unit)[1]-46-u*20,DATA.races[f.race].defs[f.unit].heroTitle,col,16)
        }else if(!unit?.hero)caption(c,0,-76-u*30,f.type==='build'?'建造完成':'升级',col,16)
      }
    }
    c.restore()
  }
}
globalThis.Scene=Scene;
})();
