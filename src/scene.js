(() => {
'use strict';
const { $ }=UI, tau=Math.PI*2,cos=Math.cos,sin=Math.sin;
const color=['#51f5d5','#ff6b58'];

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// In native multi-screen mode, ease into scrolling before the display seam.
// Keep full speed in the original ten pixels and leave HUD hit areas alone.
const edgeSpeed=(d,wide)=>d<10?1:wide&&d<28?(28-d)/18:0;
const project=({x,y})=>({x:(x-y)*40,y:(x+y)*21}), inverse=(x,y)=>({x:(x/40+y/21)*.5,y:(y/21-x/40)*.5});
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
// The same capsule used by combat, projected into the isometric ground plane.
function moonPaint(c,z,sim,team,f){
  const e=sim.get(f.source),own=team===f.team;
  if(!e||(!own&&(!sim.visible(team,e.x,e.y)||!sim.visible(team,f.x,f.y))))return;
  const a=project(f),b=project(e),dx=b.x-a.x,dy=(b.y-a.y)*40/21;
  const size=40*Math.SQRT2,len=Math.hypot(dx,dy),span=f.width*size,far=len>f.reach*size+1e-6;
  const relay=!f.flood&&own&&!far&&sim._moonLine(e,f,f).relay;
  const ink=far?'#ffd47b':own?(f.flood?'#62eedc':relay?'#81ffde':'#b7cfff'):'#ff9378';
  const left=f.until-sim.time,phase=f.preview?0:1-left/f.duration;
  c.save();c.translate(a.x,a.y);c.scale(1,21/40);c.rotate(Math.atan2(dy,dx));
  if(f.preview)c.globalAlpha=.55;
  c.beginPath();c.arc(0,0,span,Math.PI/2,Math.PI*1.5);c.arc(len,0,span,-Math.PI/2,Math.PI/2);c.closePath();
  c.fillStyle=ink+(far?'10':'30');c.fill();c.lineWidth=2/z;c.strokeStyle=ink;
  if(far||f.preview)c.setLineDash([6/z,6/z]);
  c.stroke();c.setLineDash([]);
  if(!far){
    line(c,ink+'b0',2/z,0,0,len,0);
    for(let i=0;i<3;i++){
      if(f.flood){
        const x=len*(i+.5)/3;
        for(const sign of [-1,1]){
          const y=sign*span*(.32+.48*phase);
          line(c,ink,2/z,x-9/z,y-sign*10/z,x,y,x+9/z,y-sign*10/z);
        }
      }else{
        const x=len*((phase+i/3)%1);
        line(c,ink,3/z,x-9/z,-11/z,x,0,x-9/z,11/z);
      }
    }
  }
  c.restore();
  if(relay){
    const p=project(relay);
    oval(c,p.x,p.y,23,12,'#68ffcb30',ink,2.4/z);
  }
  if(f.preview)return;
  const label=f.flood?(own?'分潮 · 可转向':'分潮 · 横移'):far?'回月 · 超距':own?(relay?'回月 · 有接应':'回月 · 无接应'):'回月 · 横向躲开';
  return {label:label+' '+left.toFixed(1)+' 秒',ink,x:a.x,y:a.y+span*21/40+16/z};
}
// The art already distinguishes silhouettes. Apply a modest physical scale
// to the figure, click box, status bars and foot ring together.
const unitScale=e=>e.team>=0&&!e.building ? .9+((e.radius??.32)-.24)*.72:1;
// The same circular distances used by movement project to ellipses here.
function zonePaint(c,map,z,view,time){
  for(const area of map.zones||[]){
    const p=project(area),a=Lands.herbs[area.kind],w=area.r*40*Math.SQRT2,h=area.r*21*Math.SQRT2;
    if(p.x+w<view.left||p.x-w>view.right||p.y+h<view.top||p.y-h>view.bottom)continue;
    c.save();c.translate(p.x,p.y);
    const ink=area.kind===3?'#b88a29':area.kind===1?'#723f24':area.kind===0?'#0a9981':'#734ac5';
    oval(c,0,0,w,h,ink+'36',ink+'99',2);
    c.setLineDash([11,7]);oval(c,0,0,w-3,h-2,null,a.color+'e0',2);
    c.setLineDash([]);
    for(let i=0;i<18;i++){
      const t=i*2.4,d=Math.sqrt((i+1)/19)*.82;
      const x=Math.cos(t)*w*d,y=Math.sin(t)*h*d;
      if(area.kind===3){
        if(i%3===0)line(c,'#ffdf8994',2,x-7,y+3,x,y-3,x+7,y+3);
      }else if(area.kind===1){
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
    const wide=this.wideEdge&&this.over;
    const up=p&&p.y<10?1:p&&this.over&&p.y>=this.top?edgeSpeed(p.y-this.top,wide):0;
    const down=p&&p.y>=this.h-10?1:p&&this.over&&p.y<this.h-this.bottom?edgeSpeed(this.h-this.bottom-1-p.y,wide):0;
    const left=p?edgeSpeed(p.x,wide):0,right=p?edgeSpeed(this.w-1-p.x,wide):0;
    const v=dt*740/this.z;
    this.cx+=v*((keys.has('ArrowRight')?1:right)-(keys.has('ArrowLeft')?1:left));
    this.cy+=v*((keys.has('ArrowDown')?1:down)-(keys.has('ArrowUp')?1:up));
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
      if(e.type==='station'){
        c.save();c.translate(x,y);c.lineWidth=2;
        c.fillStyle=color[e.team];c.strokeStyle='#091e23';
        c.beginPath();c.moveTo(-5,7);c.lineTo(-5,-8);c.lineTo(8,-5);c.lineTo(-2,0);c.lineTo(-2,7);c.closePath();
        c.fill();c.stroke();c.restore();continue;
      }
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
  // Persistent tactics are fixed map positions. Never follow a caster into fog,
  // or draw an enemy field based on explored terrain alone.
  tacticGround(view){
    const {ctx:c,sim,z,team}=this,areas=[];
    for(const a of sim.tactics||[]){
      if(a.until<=sim.time||a.team!==team&&!sim.visible(team,a.x,a.y))continue;
      const p=project(a),w=40*Math.SQRT2*a.radius,h=21*Math.SQRT2*a.radius;
      if(p.x+w<view.left||p.x-w>view.right||p.y+h<view.top||p.y-h>view.bottom)continue;
      const caster=sim.get(a.source);
      if(!caster||caster.hp<=0)continue;
      const info=DATA.races[caster.race].defs[caster.type].advanced.tactic;
      const delayed=a.kind==='sand'||a.kind==='dream',col=color[a.team],own=a.team===team;
      const left=a.until-sim.time,remain=clamp(left/(a.until-a.started),0,1);
      c.save();c.translate(p.x,p.y);
      oval(c,0,0,w,h,col+'12','#0b1d25a6',4/z);
      if(!own)c.setLineDash([9/z,5/z]);
      oval(c,0,0,w,h,null,col,1.9/z);
      c.setLineDash([]);
      if(delayed){
        // Keep the boundary at the actual hit radius throughout the windup.
        c.globalAlpha=.62+.34*cos(4*Math.PI*left);
        oval(c,0,0,w*.96,h*.96,null,'#ffe497',2/z);
        c.globalAlpha=1;
      }
      for(let i=0;i<4;i++){
        const x=cos(i*tau/4)*w,y=sin(i*tau/4)*h,k=3.5/z;
        c.beginPath();c.moveTo(x-k,y);c.lineTo(x,y-k);c.lineTo(x+k,y);c.lineTo(x,y+k);c.closePath();
        c.fillStyle=delayed?'#ffe497':col;c.fill();c.strokeStyle='#102831';c.lineWidth=1/z;c.stroke();
      }
      c.restore();
      areas.push({...this.screen(a),w:w*z,h:h*z,info,delayed,col,own,left,remain});
    }
    return areas;
  }
  tacticLabels(areas){
    const {ctx:c,r,mouse}=this,placed=[];
    const close=this.z>=.68;
      const slots=close?[[.8,.6],[-.8,.6],[0,1],[0,-1],[.8,-.6],[-.8,-.6],[1,0],[-1,0]]:
      [[1,0],[-1,0],[0,1],[0,-1],[.8,.6],[-.8,.6],[.8,-.6],[-.8,-.6]];
    let hint;
    c.save();c.setTransform(r,0,0,r,0,0);
    c.font='600 12px "Microsoft YaHei",sans-serif';c.textBaseline='middle';
    for(const a of areas){
      const {info,left,own,col,delayed}=a;
      const title=info.name+(close?' · '+info.tip:'');
      const w=Math.ceil(c.measureText(title).width/2)+34;
      // At wide zoom label from the sides so plates don't cover small circles.
      // Try other sides near the HUD or when fields overlap.
      let slot;
      for(const [dx,dy] of slots){
        const x=clamp(a.x+dx*(a.w+w+5),w+4,this.w-w-4);
        const y=clamp(a.y+dy*(a.h+16),this.top+16,this.h-this.bottom-16);
        if(Math.abs(x-a.x)>a.w+w+6||Math.abs(y-a.y)>a.h+17)continue;
        if(placed.some(b=>Math.abs(b.x-x)<b.w+w+4&&Math.abs(b.y-y)<26))continue;
        slot={x,y,w};break;
      }
      if(!slot)continue;
      placed.push(slot);
      const {x,y}=slot,accent=delayed?'#ffe497':col;
      c.save();c.translate(x,y);
      c.beginPath();c.roundRect(-w,-11,2*w,22,5);
      c.fillStyle='#071c24ef';c.fill();c.strokeStyle=col;c.lineWidth=1;c.stroke();
      c.fillStyle=col;c.textAlign='center';c.fillText(own?'我':'敌',-w+12,0);
      c.fillStyle='#fff7de';c.textAlign='left';c.fillText(title,-w+24,0);
      c.fillStyle=accent;c.textAlign='right';c.fillText((Math.ceil(left*10-1e-6)/10).toFixed(1)+'秒',w-7,0);
      c.fillRect(-w+4,8,(w*2-8)*a.remain,2);c.restore();
      if(Math.abs(mouse.x-x)<w&&Math.abs(mouse.y-y)<12)hint=own?info.advice:info.counter;
    }
    c.restore();
    return hint;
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
    const building=m.action?.type==='build'&&this.over&&m.action.what;
    if(building==='station'||building==='depot'||inspect?.type==='station'&&
        (inspect.team===team||sim.visible(team,inspect.x,inspect.y))){
      const mouse=building&&this.world(this.mouse);
      const b=building?{type:building,race:m.race,team,x:Math.round(mouse.x),y:Math.round(mouse.y)}:inspect;
      const p=project(b),camp=sim.onCamp(b),tint=b.team!==team?'#ff8967':camp?'#ffdb77':'#83f5d3';
      c.save();c.setLineDash([8/z,6/z]);
      if(b.type==='station'){
        const range=DATA.races[b.race].defs.station.radius*Math.SQRT2;
        oval(c,p.x,p.y,40*range,21*range,tint+'0c',tint+'d8',1.5/z);
        if(b.race===3)oval(c,p.x,p.y,160*Math.SQRT2,84*Math.SQRT2,'#ed9fff20','#f2b6ff',1.4/z);
        if(b.race===2&&b.team===team&&!b.packAt){
          const peer=sim.stations[team].find(q=>q!==b&&q.progress===1&&!q.packAt);
          if(peer){
            const other=project(peer);
            line(c,'#81faffbd',1.5/z,p.x,p.y,other.x,other.y);
          }
        }
      }
      c.restore();
    }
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
        if(d.attack==='spine'&&sim._canHit(inspect,target)){
          const sides=sim._neighbors(target,a=>sim._canHit(inspect,a)&&sim.visible(team,a.x,a.y),spread[0],spread[2]);
          for(const t of sides){
            const b=project(t);
            line(c,'#ffcf70',1.5/z,p.x,p.y,b.x,b.y);
            oval(c,b.x,b.y,18,9,null,'#ffdf87',1.8/z);
          }
        }
        if(d.moonWidth&&sim._canHit(inspect,target)){
          const next=sim._moonBounce(inspect,target,d)||sim._neighbors(target,a=>sim._canHit(inspect,a)&&
            sim.visible(team,a.x,a.y),spread[0],1)[0];
          if(next){
            const b=project(next);
            line(c,'#ffdf87',2/z,at.x,at.y,b.x,b.y);
            oval(c,b.x,b.y,20,10,null,'#ffdf87',2/z);
          }
        }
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
      const r=main.order?.response;
      if(!main.building){
        const o=main.order;
        to=r?.mode==='evade'?r.goal:r?.mode==='return'?r.origin:r?.mode==='assist'?sim.get(r.target):
          o?.target?sim.get(o.target):o?.x!=null?o:null;
      }
      if(to&&(to.team==null||to.team===team||sim.visible(team,to.x,to.y))){
        const a=project(main),b=project(to),ink=r?.mode==='evade'?'#ffa383':'#8fead5';
        c.setLineDash(r?[3,5]:[6,6]);line(c,r?ink+'bb':'#ffffbd95',1.8,a.x,a.y,b.x,b.y);c.setLineDash([]);
        oval(c,b.x,b.y,14,7,null,r?ink:'#ffeb91',2);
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
    const spells=[],foreground=[],calls=[];
    for(const fx of sim.effects){
      if(!sim.effectVisible(team,fx))continue;
      // Show the side-specific countdown until impact. The fixed point
      // stays visible without revealing the caster through fog.
      if(fx.lamp==='start'||fx.flood==='start'||fx.rivet==='start'||fx.rivet==='fire'||['hunt','carry','ward'].includes(fx.watchfire)||fx.zenith==='start'||fx.paper==='open'||fx.lotus==='start'||fx.lava==='start'||fx.ram==='start'||fx.edict==='start'||fx.edict==='sign'||fx.blade==='start'||fx.eclipse==='start'||fx.sidereal==='start'||fx.finale==='start'||fx.bulwark==='start'||fx.swoop==='start'||fx.breach==='start'||fx.pursuit==='start'||fx.wake==='start'||fx.thunder==='start'||fx.skyway==='start'||fx.ember||fx.convoy==='start'||fx.toll==='mark')continue;
      if((fx.lamp||fx.flood||fx.rivet||fx.watchfire||fx.zenith||fx.scale||fx.wingcut||fx.paper||fx.lotus||fx.lava||fx.ram||fx.edict||fx.blade||fx.eclipse||fx.sidereal||fx.finale||fx.bulwark||fx.swoop||fx.breach||fx.pursuit||fx.thunder||fx.skyway||fx.convoy||fx.toll)&&fx.team!==team){
        const source=sim.get(fx.source);
        if(!source||!sim.visible(team,source.x,source.y))continue;
      }
      if(fx.thunder==='push'&&sim.visible(team,fx.from.x,fx.from.y)){
        const a=project(fx.from),b=project(fx);
        c.save();c.globalAlpha*=Math.max(0,1-fx.age/fx.duration);
        line(c,'#7b3726',6/z,a.x,a.y,b.x,b.y);
        line(c,'#ffda8c',2/z,a.x,a.y,b.x,b.y);
        oval(c,b.x,b.y,22,11,'#ffdc812e','#ffcd73',1.8/z);
        c.restore();
      }
      if(fx.charging||fx.plume==='start'||fx.starCut==='mark'||fx.lure==='mark'||fx.bar==='start'||fx.bar==='stop'||fx.forget==='mark'||fx.bolt==='mark')continue;
      if((fx.lure==='turn'||fx.plume==='swing')&&sim.visible(team,fx.tx,fx.ty)){
        const a=project(fx),b=project({x:fx.tx,y:fx.ty}),p=clamp(fx.age/fx.duration,0,1);
        const x=(a.x+b.x)/2,y=Math.min(a.y,b.y)-68;
        c.save();c.globalAlpha*=1-p;
        c.beginPath();c.moveTo(a.x,a.y-20);c.quadraticCurveTo(x,y,b.x,b.y-20);
        c.strokeStyle='#5b1a39';c.lineWidth=5/z;c.stroke();
        c.strokeStyle='#ffde90';c.lineWidth=2/z;c.stroke();
        const u=Math.min(1,p*3),v=1-u;
        oval(c,v*v*a.x+2*u*v*x+u*u*b.x,v*v*(a.y-20)+2*u*v*y+u*u*(b.y-20),5/z,5/z,'#fff2b9','#ff9147',1/z);
        c.restore();
      }
      if(fx.bolt==='hit'||fx.bolt==='miss'){
        const arc={...fx,type:'advanced',kind:'snare'};
        spells.push({fx:arc,...project(arc),compact:false});
      }
      if(!fx.shattered&&(fx.type==='skill'||fx.type==='advanced')){
        const p=project(fx);
        if(p.x<view.left-260||p.x>view.right+260||p.y<view.top-130||p.y>view.bottom+250)continue;
        spells.push({fx,...p,compact:false})
      }else if(fx.type==='tactic'){
        // Show an impact at each recipient, but one caption per cluster.
        const p=project(fx);
        const compact=calls.some(b=>b.fx.label===fx.label&&b.fx.team===fx.team&&!b.compact&&
          Math.abs(p.x-b.x)*z<76&&Math.abs(p.y-b.y)*z<25);
        calls.push({...p,fx,compact});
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
    const areas=sim.tactics?.length?this.tacticGround(view):null;
    const moonLabels=[];
    for(const b of sim.entities){
      if(!(b.sealUntil>sim.time||b.building&&b.paperGate)||!sim.visible(team,b.x,b.y))continue;
      const p=project(b),own=b.team===team;
      if(b.sealUntil>sim.time){
        moonLabels.push({x:p.x,y:p.y+24/z,ink:'#ffc187',label:'封普攻 '+(b.sealUntil-sim.time).toFixed(1)+' 秒'});
        continue;
      }
      const f=b.paperGate,sk=DATA.races[3].defs.worker.advanced,ink=own?'#ffde8a':'#ff9477';
      const r=sk.paper.range*40*Math.SQRT2,h=sim.get(f.source);
      c.save();c.setLineDash([7/z,5/z]);
      oval(c,p.x,p.y,r,r*.525,ink+'0d',ink,1.6/z);
      if(own&&h){
        const q=project(h),stay=sk.radius*40*Math.SQRT2;
        oval(c,p.x,p.y,stay,stay*.525,'#ffe09509','#ffe095a0',1/z);
        c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.strokeStyle=ink;c.lineWidth=1.8/z;c.stroke();
      }
      c.restore();
      const cue=!own?'断货或出圈':sim.time<f.ready?'稍候':sim.paperTarget(b)?'交货封手':'无目标';
      moonLabels.push({x:p.x,y:p.y+42/z,ink,label:'纸门 '+f.targets.length+'/2 · '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒 · '+cue});
    }
    for(const h of sim.entities){
      const f=h.lotus;
      if(!f||!sim.visible(team,h.x,h.y))continue;
      const own=h.team===team,p=project(h),ink=own?'#ffe695':'#ff9b80';
      const r=DATA.races[2].defs.titan.advanced.lotus.range*40*Math.SQRT2;
      const patients=own?sim.lotusTargets(h):[];
      c.save();
      if(own&&selected.includes(h)){
        c.setLineDash([6/z,5/z]);oval(c,p.x,p.y,r,r*.525,'#ffde7a12',ink,1.4/z);
        c.setLineDash([]);
        for(const a of patients){
          const q=project(sim.get(a.id));oval(c,q.x,q.y,22,11,'#a6ffd345','#8effca',2/z);
        }
      }
      const fill=f.extra/f.cap;
      c.fillStyle='#211423';c.fillRect(p.x-32/z,p.y+13/z,64/z,6/z);
      c.fillStyle=ink;c.fillRect(p.x-31/z,p.y+14/z,62*fill/z,4/z);c.restore();
      const cue=!own?'改打后排':sim.time<f.ready?'起势':!f.extra?'承伤蓄莲':
        patients.length?'E 还愿 +'+patients.reduce((n,t)=>n+t.amount,0):'接近伤兵';
      moonLabels.push({x:p.x,y:p.y+32/z,ink,label:'蓄莲 '+f.extra+' · '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒 · '+cue});
    }
    const drawCut=(f,preview)=>{
      if(!f||f.done||!sim.visible(team,f.x,f.y))return;
      const own=preview||f.team===team,warm=!preview&&sim.time<f.ready;
      const ink=preview?'#ffeaaa':own?'#ffcb76':'#ff8974';
      const corner=(a,b)=>project({x:f.x+f.nx*a-f.ny*b,y:f.y+f.ny*a+f.nx*b});
      const m=f.half,r=f.depth,q=project(f);
      const verts=[corner(-r,-m),corner(r,-m),corner(r,m),corner(-r,m)];
      c.save();c.lineJoin='round';c.lineWidth=4.5/z;c.strokeStyle='#39171adb';
      c.fillStyle=preview?'#57271f4d':warm?'#8c251779':'#8a2013b8';
      c.beginPath();verts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();c.fill();c.stroke();
      c.strokeStyle=ink;c.lineWidth=2/z;
      if(preview||warm)c.setLineDash([7/z,4/z]);
      c.stroke();c.setLineDash([]);
      if(preview||warm){
        const a=preview?.24:.24+.48*Math.min(1,Math.max(0,(f.ready-sim.time)/(f.ready-f.started)));
        for(const sign of [-1,1]){
          const tip=corner(sign*(r+.48),0),base=corner(sign*(r+.1),0);
          const v=Math.atan2(tip.y-base.y,tip.x-base.x);
          c.save();c.translate(tip.x,tip.y);c.rotate(v);
          c.beginPath();c.moveTo(-9/z,-6/z);c.lineTo(0,0);c.lineTo(-9/z,6/z);
          c.strokeStyle='#481419';c.lineWidth=6/z;c.stroke();c.strokeStyle='#fff3c1';c.lineWidth=2.5/z;c.stroke();
          c.restore();
          const b=corner(sign*a,-m),d=corner(sign*a,m);
          line(c,'#ffdd8aab',1.6/z,b.x,b.y,d.x,d.y);
        }
      }
      if(!preview&&!warm){
        for(let i=0;i<21;i++){
          const p=corner(.32*Math.cos(i*7),m*(i/10-1)),rise=11+7*Math.sin(i*5+sim.time*12);
          const bend=Math.sin(i+sim.time*4)*4/z;
          c.fillStyle='#ff7623c7';c.beginPath();c.moveTo(p.x-5/z,p.y);
          c.quadraticCurveTo(p.x-4/z,p.y-rise*.6/z,p.x+bend,p.y-rise*1.35/z);
          c.lineTo(p.x+6/z,p.y);c.fill();
          line(c,'#ffdc76',2/z,p.x,p.y,p.x+1/z,p.y-rise*.68/z);
        }
      }
      c.restore();
      const label=preview?'E 截流 · 目标原位':warm?'截流 '+(f.ready-sim.time).toFixed(1)+(own?' 秒':' · 前穿或后撤'):
        '火线 '+(f.until-sim.time).toFixed(1)+(own?' · 命中 '+f.targets.length:' · 绕行');
      moonLabels.push({x:q.x,y:Math.max(...verts.map(p=>p.y))+14/z,ink,label});
    };
    if(main?.hero&&main.team===team&&main.race===1&&main.type==='sage'&&selected.length===1&&!main.advancedCd)
      drawCut(sim.lavaPin(main,DATA.races[1].defs.sage.advanced),true);
    for(const f of sim.lavaCuts||[])drawCut(f,false);
    for(const h of sim.entities){
      const preview=!h.ram&&main===h&&selected.length===1&&h.team===team&&h.race===0&&
        h.type==='titan'&&h.hero&&!h.advancedCd;
      if(!preview&&!h.ram)continue;
      const spec=DATA.races[0].defs.titan.advanced;
      const f=h.ram||sim.ramPin(h,spec),own=h.team===team;
      if(!f||!sim.visible(team,h.x,h.y)||!sim.visible(team,f.x,f.y))continue;
      const p=project(h),q=project(f),ink=own?'#ffdb89':'#ff9678';
      const left=preview?0:Math.max(0,f.ready-sim.time),w=spec.ram.radius*40*Math.SQRT2;
      c.save();c.setLineDash([8/z,5/z]);
      line(c,ink,3/z,p.x,p.y,q.x,q.y);
      if(!preview)c.setLineDash([]);
      oval(c,q.x,q.y,w,w*.525,ink+(preview?'0e':'20'),ink,1.75/z);
      if(left){
        c.strokeStyle=ink;c.lineWidth=4/z;c.beginPath();
        c.ellipse(q.x,q.y,w,w*.525,0,-Math.PI/2,-Math.PI/2+Math.PI*2*left/spec.ram.delay);c.stroke();
      }
      c.restore();
      const cue=preview?'E 冲关 · 敌兵可拦':own?(left?'冲关 '+left.toFixed(1)+' 秒':'冲关 · 落点'):(left?'冲关 '+left.toFixed(1)+' · 横移':'冲关 · 挡住去路');
      moonLabels.push({x:q.x,y:q.y+w*.525+14/z,ink,label:cue});
    }
    const medic=selected.length===1&&main?.team===team&&main.race===0&&main.type==='mage'&&main.hero?main:null;
    const pending=medic&&!medic.advancedCd?sim.sutureTargets(medic,DATA.races[0].defs.mage.advanced):[];
    const snake=selected.length===1&&main?.team===team&&main.race===1&&main.type==='vanguard'?main:null;
    const skSnake=snake&&DATA.races[1].defs.vanguard;
    const relay=snake&&snake.hero&&!snake.advancedCd&&sim.coilAnchor(snake,skSnake.advanced);
    const snared=snake&&!snake.cd&&sim.fangTarget(snake,skSnake.skill);
    const ropes=sim.coils.filter(f=>!f.done);
    for(const f of ropes){
      const t=sim.get(f.primary),a=sim.get(f.anchor);
      if(!a||!t||!sim.visible(team,t.x,t.y)||!sim.visible(team,a.x,a.y))continue;
      const from=project(t),to=project(a),ink=team===f.team?'#a2f997':'#ff9b77';
      c.save();
      if(sim.tick<f.ready)c.setLineDash([6/z,5/z]);
      line(c,ink,2/z,from.x,from.y,to.x,to.y);
      c.setLineDash([]);
      oval(c,to.x,to.y,22,11,ink+'22',ink,1.8/z);
      oval(c,from.x,from.y,22,11,ink+'22',ink,1.8/z);
      c.restore();
    }
    for(const f of sim.edicts){
      const t=sim.get(f.primary);
      if(f.done||!t||!sim.visible(team,t.x,t.y))continue;
      const p=project(t),own=f.team===team,ink=own?'#f8df8b':'#ffa084';
      const left=Math.max(0,f.until-sim.time),n=f.targets.length;
      c.save();
      oval(c,p.x,p.y,35,18,ink+'20',ink+'8c',2/z);
      c.strokeStyle=ink;c.lineWidth=3/z;c.beginPath();
      c.ellipse(p.x,p.y,35,18,0,-Math.PI/2,-Math.PI/2+Math.PI*2*left/f.duration);c.stroke();
      for(let i=0;i<2;i++)oval(c,p.x+(i?8:-8)/z,p.y+17,5/z,5/z,i<n?ink:'#32211f',ink,1.6/z);
      // The defender sees the mark without seeing hidden casters or helpers.
      if(own)for(const sign of f.targets){
        const a=sim.get(sign.id);
        if(a&&a.hp>0){const q=project(a);oval(c,q.x,q.y,19,10,null,ink,1.6/z)}
      }
      c.restore();
      const cue=own?(n===2?'保持视野':n?'换人主击':'普通兵集火'):'撤出视野';
      moonLabels.push({x:p.x,y:p.y+20+16/z,ink,label:'勾名 '+n+'/2 · '+left.toFixed(1)+' 秒 · '+cue});
    }
    // The footprint never follows a shooter into fog. Only draw marks
    // when both the protected worker and the actual patch are visible.
    const reply=main?.hero&&main.team===team&&main.race===1&&main.type==='worker'&&!main.advancedCd&&sim.recoilPlan(main);
    const marks=[];
    for(const w of sim.entities){
      if(!w.scale||!sim.visible(team,w.x,w.y))continue;
      const f=sim.scaleMark(w);
      if(!f||!sim.visible(team,f.x,f.y))continue;
      const own=team===w.team,chosen=reply?.w===w;
      if(!chosen&&marks.some(a=>Math.hypot(a.x-f.x,a.y-f.y)<.9))continue;
      marks.push(f);
      const p=project(f),q=project(w),ink=!own?'#ff996b':chosen?'#ffec86':'#ffd799';
      const r=DATA.races[1].defs.worker.advanced.recoil.radius*40*Math.SQRT2;
      c.save();
      if(chosen){c.setLineDash([6,6]);line(c,ink,2/z,p.x,p.y,q.x,q.y);c.setLineDash([])}
      oval(c,p.x,p.y,r,r*.525,ink+(chosen?'28':'11'),ink+'be',chosen?2.5/z:1.5/z);
      for(let i=-1;i<=1;i++)line(c,ink,2/z,p.x+i*11-4,p.y-7,p.x+i*11+4,p.y+7);
      c.restore();
      moonLabels.push({x:p.x,y:p.y+r*.525+14/z,ink,label:(!own?'离开地印':chosen?'返震 '+reply.targets.length+' 人':sim.tick<f.ready?'留印':'地印')+
        ' · '+w.guardTime.toFixed(1)+' 秒'});
    }
    for(const f of sim.rivets){
      if(f.done)continue;
      const b=sim.get(f.fort),h=sim.get(f.source),own=f.team===team;
      const ink=own?'#8ef3df':'#ffb28d',spec=DATA.races[0].defs.worker.advanced.rivet;
      if(b&&sim.visible(team,b.x,b.y)){
        const p=project(b),r=spec.crew*40*Math.SQRT2;
        c.save();
        c.setLineDash([8,6]);
        oval(c,p.x,p.y,r,r*.525,ink+'0a',ink+'9c',1.5/z);
        if(own&&h){const v=project(h);line(c,ink,1.5/z,p.x,p.y,v.x,v.y)}
        c.restore();
        const tag=own?'架弩 · 地兵引弩 '+f.targets.length+'/2':'架弩 · 打大匠或绕后';
        moonLabels.push({x:p.x,y:p.y+44/z,ink,label:tag+' · '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒'});
      }
      for(const hit of f.shots){
        if(!sim.visible(team,hit.x,hit.y))continue;
        const p=project(hit),r=hit.radius*40*Math.SQRT2,dt=Math.max(0,hit.until-sim.time);
        c.save();
        oval(c,p.x,p.y,r,r*.525,ink+'27',ink,2/z);
        const d=r*dt/spec.flight;
        oval(c,p.x,p.y,d,d*.525,null,ink+'cc',1.45/z);
        c.restore();
        moonLabels.push({x:p.x,y:p.y-r*.525-12/z,ink,label:(own?'弩落':'移出弩圈')+' · '+dt.toFixed(1)+' 秒'});
      }
    }
    for(const f of sim.watchfires){
      if(f.done)continue;
      const e=sim.get(f.source),a=sim.get(f.ally),own=team===f.team;
      const see=t=>t&&sim.visible(team,t.x,t.y);
      const ward=f.mode==='ward',carry=f.mode==='carry',focus=ward?a:e;
      if(!see(focus))continue;
      const spec=DATA.races[3].defs.avatar.advanced.watchfire,ink=own?'#8cffe5':'#ffd698';
      const p=project(focus),left=Math.max(0,f.until-sim.time);
      c.save();
      if(ward||carry&&own){
        const w=(ward?spec.near:spec.radius)*40*Math.SQRT2;
        c.setLineDash([6,5]);oval(c,p.x,p.y,w,w*.525,ink+'0e',ink+'a0',1.45/z);c.setLineDash([]);
        const partner=ward?e:sim.lampPatient(e);
        if(see(partner)){
          const q=project(partner);
          line(c,ink,1.7/z,p.x,p.y,q.x,q.y);
          oval(c,q.x,q.y,20,10,ink+'22',ink,1.6/z);
        }
      }
      oval(c,p.x,p.y,19,10,ink+'34',ink,1.8/z);
      if(ward)for(let i=0;i<spec.charges-f.extra;i++)oval(c,p.x-6+i*12,p.y+13,4,4,ink,ink,1/z);
      c.restore();
      const tip=ward?(own?'回灯 · 余 '+(spec.charges-f.extra)+' 挡':'进圈或用技能'):
        carry?(own?'回灯 · Q 追 / M 救':'帝君得灯'):(own?'巡更 · 击杀得灯':'拉走残兵');
      moonLabels.push({x:p.x,y:p.y+(ward||carry&&own?70:27)/z,ink,label:tip+' · '+left.toFixed(1)+' 秒'});
    }
    for(const f of sim.zeniths){
      const t=sim.get(f.primary);
      if(f.done||!t||!sim.visible(team,t.x,t.y))continue;
      const spec=DATA.races[2].defs.avatar.advanced.zenith,guard=sim.zenithCover(t,spec,team);
      const p=project(t),own=team===f.team,ink=guard?'#78edce':own?'#ffd074':'#ff987f';
      const w=spec.guard*40*Math.SQRT2,h=w*.525,left=Math.max(0,f.until-sim.time);
      c.save();
      oval(c,p.x,p.y,w,h,ink+'15',ink+'a8',1.5/z);
      oval(c,p.x,p.y,17,9,ink+'55',ink,2/z);
      c.strokeStyle=ink;c.lineWidth=3/z;c.beginPath();
      c.ellipse(p.x,p.y,w,h,0,-Math.PI/2,-Math.PI/2+2*Math.PI*left/spec.delay);c.stroke();
      if(guard){
        const q=project(guard);
        line(c,ink,2/z,p.x,p.y,q.x,q.y);
        oval(c,q.x,q.y,19,10,ink+'33',ink,1.5/z);
      }
      c.restore();
      const tip=guard?(own?'接弹射':'保持接应'):(own?'维持视野':'普通战兵入圈');
      moonLabels.push({x:p.x,y:p.y+h+15/z,ink,label:'孤星 '+left.toFixed(1)+' 秒 · '+tip});
    }
    for(const f of sim.wingcuts){
      const t=sim.get(f.primary);
      if(f.done||!t||!sim.visible(team,t.x,t.y))continue;
      const p=project(t),own=team===f.team,ink=own?'#ffdb76':'#ff8f73';
      const w=f.radius*40*Math.SQRT2,h=w*.525,left=Math.max(0,f.until-sim.time);
      c.save();
      oval(c,p.x,p.y,w,h,ink+'14',ink+'99',1.5/z);
      oval(c,p.x,p.y,17,9,ink+'55',ink,2/z);
      c.strokeStyle=ink;c.lineWidth=3/z;c.beginPath();
      c.ellipse(p.x,p.y,w,h,0,-Math.PI/2,-Math.PI/2+2*Math.PI*left/(f.until-f.started));c.stroke();
      const spec=DATA.races[0].defs.avatar.advanced.wingcut;
      if(own)for(const a of sim.wingFollowers(team,t,spec)){
        const q=project(a);oval(c,q.x,q.y,21,11,'#ff9d6833',ink,1.5/z);
      }
      c.restore();
      moonLabels.push({x:p.x,y:p.y+h+15/z,ink,label:'衔焰 '+left.toFixed(1)+' 秒 · '+(own?'留活口，转火':'带火者离队')});
    }
    for(const f of sim.blades){
      if(f.done||!sim.visible(team,f.x,f.y)||!sim.get(f.primary))continue;
      const p=project(f),own=team===f.team,ink=own?'#ffe395':'#ffbb65';
      const w=f.radius*40*Math.SQRT2,h=f.radius*21*Math.SQRT2,left=Math.max(0,f.until-sim.time);
      c.save();
      oval(c,p.x,p.y,w,h,ink+'1c',ink+'aa',2/z);
      c.strokeStyle=ink;c.lineWidth=4/z;c.beginPath();
      c.ellipse(p.x,p.y,w,h,0,-Math.PI/2,-Math.PI/2+2*Math.PI*left/f.delay);c.stroke();
      if(own)for(const a of sim._bladeGuard(team,f,f)){
        const q=project(a);oval(c,q.x,q.y,22,11,ink+'26',ink,1.6/z);
      }
      c.restore();
      moonLabels.push({x:p.x,y:p.y+h+15/z,ink,label:'分锋 '+left.toFixed(1)+' 秒 · '+(own?'保持视野':'进圈挡剑或撤出')});
    }
    for(const f of sim.eclipses){
      if(f.done)continue;
      const own=f.team===team,left=Math.max(0,f.until-sim.time),ink=own?'#ffe390':'#ff967b';
      const h=sim.get(f.source);
      const anchor=h&&sim.visible(team,h.x,h.y)?project(h):null;
      let first;
      c.save();
      for(const a of sim.eclipseRiders(f)){
        if(!sim.visible(team,a.x,a.y))continue;
        const q=project(a);first??=q;
        oval(c,q.x,q.y,20,10,ink+'30',ink,1.8/z);
        c.strokeStyle=ink;c.lineWidth=3/z;c.beginPath();
        c.ellipse(q.x,q.y,24,13,0,-Math.PI/2,-Math.PI/2+Math.PI*2*left/f.window);c.stroke();
        if(selected.includes(a.id)||!own&&sim.entities.some(t=>t.team===team&&t.hp>0&&sim.eclipseCaster(t)&&
             Math.hypot(t.x-a.x,t.y-a.y)<4.5)){
          c.setLineDash([5/z,5/z]);
          oval(c,q.x,q.y,f.reach*40*Math.SQRT2,f.reach*21*Math.SQRT2,ink+'08',ink+'a8',1/z);
          c.setLineDash([]);
        }
      }
      c.restore();
      const p=anchor||first;
      if(p)moonLabels.push({x:p.x,y:p.y+31/z,ink,label:'传啸 '+left.toFixed(1)+' 秒 · '+(own?'追近法师':'法师撤开')});
    }
    for(const f of sim.sidereals){
      const h=sim.get(f.source);
      if(f.done||!h||!sim.visible(team,h.x,h.y))continue;
      const own=f.team===team,p=project(h),left=Math.max(0,f.until-sim.time);
      const ink=!own||h.silenceTime?'#ff9b79':'#91f1fb';
      const rx=f.radius*40*Math.SQRT2,ry=f.radius*21*Math.SQRT2;
      c.save();
      c.setLineDash([7/z,5/z]);
      oval(c,p.x,p.y,rx,ry,ink+'0e',ink,1.4/z);
      c.setLineDash([]);
      c.lineWidth=2.8/z;c.strokeStyle=ink;c.beginPath();
      c.ellipse(p.x,p.y,rx,ry,0,-Math.PI/2,-Math.PI/2+Math.PI*2*left/f.delay);c.stroke();
      let cue='禁法国师';
      if(own){
        const fresh=sim.siderealGroup(h,f).filter(t=>!f.riders.includes(t.id)).length;
        cue=h.silenceTime?'禁法中':'新到 '+fresh+' 人';
        for(const a of sim.siderealTargets(h,f))if(a!==h){
          const q=project(a);
          oval(c,q.x,q.y,20,10,ink+'28',ink,2/z);
          line(c,ink+'88',1.3/z,p.x,p.y,q.x,q.y);
        }
      }
      c.restore();
      moonLabels.push({x:p.x,y:p.y+ry+15/z,ink,label:'换阵 '+left.toFixed(1)+' 秒 · '+cue});
    }
    for(const f of sim.finales){
      if(f.done||!sim.visible(team,f.x,f.y))continue;
      const p=project(f),own=f.team===team,actor=own&&sim.get(f.source),ally=own&&sim.finalePartner(f);
      const out=actor&&Math.hypot(actor.x-f.x,actor.y-f.y)>f.radius+1e-9;
      const ink=!own?'#ff8e70':out&&ally?'#9efaca':'#ffdb91';
      const w=f.radius*40*Math.SQRT2,h=f.radius*21*Math.SQRT2;
      const left=Math.max(0,f.until-sim.time);
      c.save();
      if(left>1)c.setLineDash([9/z,5/z]);
      oval(c,p.x,p.y,w,h,ink+'12',ink,2/z);
      c.setLineDash([]);
      c.globalAlpha*=.6;
      oval(c,p.x,p.y,w*left/f.delay,h*left/f.delay,null,ink,1.3/z);
      c.restore();
      if(ally){
        const b=project(ally);
        oval(c,b.x,b.y,21,11,ink+'20',ink,2/z);
      }
      const cue=!own?'离开骨圈':!ally?'缺普通地兵':out?'已接应':'撤傀皇或留阵';
      moonLabels.push({x:p.x,y:p.y+h+15/z,ink,label:'留骨 '+left.toFixed(1)+' 秒 · '+cue});
    }
    for(const f of sim.bulwarks){
      const b=sim.get(f.source);
      if(f.resolved!=null||!b||b.hp<=0||!sim.visible(team,b.x,b.y))continue;
      const own=f.team===team,p=project(b),ink=own?'#84efce':'#ff9f74',wait=sim.time<f.ready;
      c.save();
      if(wait)c.setLineDash([6/z,4/z]);
      oval(c,p.x,p.y,32,16,ink+'20',ink,2/z);
      // Highlight only possible pairs in the viewer's sight. The ring on
      // the frontliner persists even when no current shot can be caught.
      let shown=0;
      for(const r of sim.entities){
        if(r.team!==1-f.team||r.building||r.hp<=0||!sim.visible(team,r.x,r.y))continue;
        const a=sim.entities.find(a=>a.team===f.team&&sim.visible(team,a.x,a.y)&&
          sim.bulwarkLine(b,r,a,f)&&Math.hypot(r.x-a.x,r.y-a.y)<=sim.attackRange(r)+a.radius+1e-9);
        if(!a)continue;
        const from=project(r),to=project(a);
        line(c,ink,1.4/z,from.x,from.y,p.x,p.y);
        line(c,ink,1.4/z,p.x,p.y,to.x,to.y);
        oval(c,to.x,to.y,17,9,ink+'24',ink,1.4/z);
        if(++shown===3)break;
      }
      const time=((wait?f.ready:f.until)-sim.time).toFixed(1);
      moonLabels.push({x:p.x,y:p.y+35/z,ink,label:(own?'担山':'担山 · 绕侧')+
        (wait?' 预警 ':' 余'+(f.cap-f.targets.length)+'次 ')+time+' 秒'});
      c.restore();
    }
    // The defender sees warnings on their own troops, but never a line
    // pointing to a hidden wing or a hidden source.
    for(const f of sim.swoops){
      const own=f.team===team,source=sim.get(f.source);
      let shown=false;
      for(const id of f.marked){
        const t=sim.get(id);
        if(!t||t.hp<=0||!sim.visible(team,t.x,t.y))continue;
        const a=own&&source?.hp>0&&sim.swoopWing(source,t,f),p=project(t);
        const ink=!own?'#ff9871':a?'#88f5d1':'#ffd586';
        c.save();c.lineWidth=2/z;
        if(own&&source){
          if(!a)c.setLineDash([5/z,5/z]);
          const q=project(source);line(c,ink,1.7/z,p.x,p.y,q.x,q.y);
          if(a){
            const v=project(a);line(c,ink,1.7/z,p.x,p.y,v.x,v.y);
            oval(c,v.x,v.y,21,11,ink+'18',ink,1.7/z);
          }
          c.setLineDash([]);
        }
        oval(c,p.x,p.y,26,14,ink+'23',ink,2/z);
        const d=Math.max(0,f.until-sim.time);
        if(!shown){
          const label=(own?(a?'夹角已成':'侧飞 60°'):'熏目 · 解灼烧')+' '+d.toFixed(1)+' 秒';
          moonLabels.push({x:p.x,y:p.y+29/z,ink,label});shown=true;
        }
        c.restore();
      }
    }
    for(const t of sim.entities)if(t.smokeUntil>sim.time&&sim.visible(team,t.x,t.y)){
      const p=project(t),ink=t.team===team?'#ffa979':'#9ef1d2';
      oval(c,p.x,p.y,24,12,ink+'26',ink,1.5/z);
      moonLabels.push({x:p.x,y:p.y+23/z,ink,label:'熏目 · 仅对地 '+(t.smokeUntil-sim.time).toFixed(1)+' 秒'});
    }
    for(const f of sim.breaches){
      if(f.done||!sim.visible(team,f.x,f.y))continue;
      const p=project(f),own=team===f.team,ink=own?'#ffdf91':'#ff9673',wait=sim.time<f.ready;
      const r=f.fort?1.08*(sim.get(f.primary)?.radius||1.4):f.radius;
      const w=r*40*Math.SQRT2,h=r*21*Math.SQRT2;
      c.save();
      if(wait)c.setLineDash([7/z,5/z]);
      oval(c,p.x,p.y,w,h,ink+'14',ink,2/z);
      c.setLineDash([]);
      for(const k of [-1,1]){
        line(c,ink,3/z,p.x+k*w,p.y-8/z,p.x+k*w,p.y+8/z);
        line(c,ink,3/z,p.x-11/z,p.y+k*h,p.x+11/z,p.y+k*h);
      }
      c.restore();
      const tip=f.fort?(own?'地兵击楼':'拦住地兵'):(own?'已拦 '+f.targets.length+'/'+f.cap:'出圈或打英雄');
      const label=f.name+' · '+tip+' '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒';
      moonLabels.push({x:p.x,y:p.y+h+16/z,ink,label});
    }
    for(const b of sim.entities)if(b.breachUntil>sim.time&&sim.visible(team,b.x,b.y)){
      const p=project(b),ink=b.team===team?'#ffae88':'#ffdf91';
      moonLabels.push({x:p.x,y:p.y+35/z,ink,label:'停修停火 '+(b.breachUntil-sim.time).toFixed(1)+' 秒'});
    }
    for(const f of sim.pursuits){
      if(!sim.visible(team,f.x,f.y))continue;
      const own=f.team===team,ink=own?'#a5f9ec':'#ffae88',p=project(f);
      const wait=f.ready>sim.time,t=sim.get(f.target);
      const cover=own&&sim.shadowAlly(sim.get(f.source),f,f);
      c.save();
      const ring=(r,color)=>oval(c,p.x,p.y,40*Math.SQRT2*r,21*Math.SQRT2*r,ink+'0a',color,1.5/z);
      c.setLineDash([6/z,5/z]);ring(f.radius,ink+'9a');
      if(!wait)c.setLineDash([]);
      ring(f.step,ink);
      c.setLineDash([]);oval(c,p.x,p.y,15,7,ink+'55',ink,2/z);
      if(t&&sim.visible(team,t.x,t.y)){
        const b=project(t);
        line(c,ink,1.6/z,p.x,p.y,b.x,b.y);
        oval(c,b.x,b.y,20,10,ink+'15',ink,1.5/z);
      }
      c.restore();
      const action=own?cover?'踩影中':'派地兵踩影':'守住内圈';
      moonLabels.push({x:p.x,y:p.y+30/z,ink,label:'留影 · '+action+' '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒'});
    }
    // The drum stays on the ground. Only draw a troop's marker when
    // that troop is also in sight. No tether to a concealed hero.
    // Never draw a route back to an unseen whale. Only the singer carries the marker.
    const songs=sim.wakes.slice();
    if(selected.length===1&&main?.team===team&&main.race===2&&main.type==='flyer'&&main.hero&&!main.advancedCd){
      const skill=DATA.races[2].defs.flyer.advanced,target=sim.wakeTarget(main,skill);
      const a=sim.wakePartner(main,target,skill);
      if(a)songs.push({ally:a.id,team,preview:true});
    }
    for(const f of songs){
      const a=sim.get(f.ally);
      if(!a||a.hp<=0||!sim.visible(team,a.x,a.y))continue;
      const p=project(a),own=f.team===team,ink=own?'#96ffea':'#ffaa86';
      const wait=f.ready>sim.time,rad=DATA.races[2].defs.flyer.skill.radius*Math.SQRT2;
      c.save();
      c.setLineDash([7/z,6/z]);
      oval(c,p.x,p.y,40*rad,21*rad,'transparent',ink+(f.preview?'72':'ba'),1.5/z);
      c.setLineDash([]);
      oval(c,p.x,p.y,23,12,ink+'35',ink,2/z);
      if(!f.preview){
        const wave=wait?1-(f.ready-sim.time):.7+.3*Math.cos(sim.time*5);
        oval(c,p.x,p.y,40*rad*wave,21*rad*wave,ink+'0d',ink+'55',1.5/z);
      }
      c.restore();
      const seconds=wait?f.ready-sim.time:f.until-sim.time;
      const label=f.preview?'♪ 预计接歌':(own?wait?'♪ 借歌起调 ':'♪ 按 Q 接唱 ':'♪ 截断借歌 ')+seconds.toFixed(1)+' 秒';
      moonLabels.push({x:p.x,y:p.y+27/z,ink,label});
    }
    const beats=sim.thunders.slice();
    if(selected.length===1&&main?.team===team&&main.race===1&&main.type==='heavy'&&main.hero&&!main.advancedCd){
      const skill=DATA.races[1].defs.heavy.advanced,target=sim.thunderTarget(main,skill);
      if(target)beats.push({...skill.thunder,team,x:target.x,y:target.y,primary:target.id,preview:true});
    }
    for(const f of beats){
      if(!sim.visible(team,f.x,f.y))continue;
      const p=project(f),own=f.team===team,ink=own?'#ffe49c':'#ff9177';
      const remaining=f.preview?f.delay:Math.max(0,f.until-sim.time);
      const r=f.radius*40*Math.SQRT2,h=f.radius*21*Math.SQRT2;
      c.save();
      c.setLineDash([7/z,5/z]);
      oval(c,p.x,p.y,r,h,ink+(f.preview?'0e':'20'),ink,1.75/z);
      c.setLineDash([]);
      if(!f.preview){
        const pulse=.1+.9*(1-remaining/f.delay);
        oval(c,p.x,p.y,r*pulse,h*pulse,'transparent',ink,2.3/z);
      }
      for(let k=0;k<6;k++){
        const angle=k*Math.PI/3;
        const x=p.x+Math.cos(angle)*r*.9,y=p.y+Math.sin(angle)*h*.9;
        for(const d of [-.075,.075])line(c,ink,2/z,x,y,p.x+Math.cos(angle+d)*r*.80,p.y+Math.sin(angle+d)*h*.80);
      }
      const primary=sim.get(f.primary);
      if(primary&&primary.hp>0&&sim.visible(team,primary.x,primary.y)){
        const a=project(primary);
        oval(c,a.x,a.y,21,11,'#78420a30',ink,2/z);
      }
      c.restore();
      const label=f.preview?'预计分群 · 震开护卫':(own?'分群':'护卫撤开')+' '+remaining.toFixed(1)+' 秒';
      moonLabels.push({x:p.x,y:p.y+h+15/z,ink,label});
    }
    // A fixed warning on the ground. Do not project an unseen ship, a
    // future enemy position or the hidden end of a line through the fog.
    const sky=sim.skyways.slice();
    if(selected.length===1&&main?.team===team&&main.race===0&&main.type==='flyer'&&main.hero&&!main.advancedCd){
      const skill=DATA.races[0].defs.flyer.advanced,aim=sim.skyTarget(main,skill);
      if(aim)sky.push({...skill.skyway,...sim.skyLine(main,aim,skill.skyway),preview:true});
    }
    for(const f of sky){
      const ours=f.team===team,ink=ours?(f.guide?'#ffd680':'#82eaff'):'#ff9974';
      const visible=(x,y)=>ours||sim.visible(team,x,y);
      const dx=f.ex-f.x,dy=f.ey-f.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*5));
      let anchor=null;
      c.save();
      c.transform(40,21,-40,21,0,0);
      c.lineJoin='round';c.lineCap='round';
      for(let i=0;i<=n;i++){
        const x=f.x+i*dx/n,y=f.y+i*dy/n;
        if(!visible(x,y))continue;
        anchor=project({x,y});
        let j=i;
        while(j<n&&visible(f.x+(j+1)*dx/n,f.y+(j+1)*dy/n))j++;
        const ex=f.x+j*dx/n,ey=f.y+j*dy/n;
        // Draw the two round ends and both edges to the actual 1.2-tile
        // width, including on light sand and timber bridges.
        const yaw=Math.atan2(dy,dx),len=Math.hypot(ex-x,ey-y);
        c.save();c.translate(x,y);c.rotate(yaw);
        c.beginPath();c.arc(0,0,f.width,Math.PI/2,1.5*Math.PI);
        c.arc(len,0,f.width,-Math.PI/2,Math.PI/2);c.closePath();
        c.fillStyle=ours?'#0a48664a':'#9021275c';c.fill();
        c.strokeStyle='#111b29bb';c.lineWidth=.12/z;c.stroke();
        c.strokeStyle=ink;c.lineWidth=.064/z;
        if(f.preview)c.setLineDash([.35,.2]);
        c.stroke();
        c.setLineDash([.25,.18]);c.lineWidth=.055/z;
        c.beginPath();c.moveTo(0,0);c.lineTo(len,0);c.stroke();
        c.restore();
        i=j;
      }
      c.restore();
      if(!anchor)continue;
      if(visible(f.ux,f.uy)){
        const p=project({x:f.ux,y:f.uy});
        oval(c,p.x,p.y,25,13,ink+'25',ink,1.7/z);
      }
      const tip=f.preview?'预计横云'+(f.guide?' · 延伸 3 格':''):ours?'横云':'横移躲避';
      moonLabels.push({x:anchor.x,y:anchor.y+24/z,ink,label:tip+(f.preview?'':' '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒')});
    }
    const coach=selected.length===1&&main?.team===team&&main.race===3&&main.type==='heavy'&&main.hero&&!main.advancedCd?main:null;
    const convoys=sim.convoys.slice();
    if(coach)convoys.push({source:coach.id,team,preview:true,riders:sim.convoyTargets(coach).map(a=>({id:a.id,mode:'wait'}))});
    for(const f of convoys){
      const e=sim.get(f.source);
      if(!e||!sim.visible(team,e.x,e.y))continue;
      const from=project(e);
      let slot=0;
      for(const r of f.riders){
        if(r.mode!=='wait')continue;
        const a=sim.get(r.id);
        if(!a||!sim.visible(team,a.x,a.y))continue;
        const to=project(a),ours=f.team===team,blocked=a.rootTime>0||e.rootTime>0;
        const ink=blocked?'#ffd789':ours?'#9af5d7':'#ff987e';
        c.save();
        c.setLineDash(f.preview||sim.tick<f.ready?[4/z,6/z]:[10/z,4/z]);
        c.lineDashOffset=blocked||f.preview?0:-sim.time*30/z;
        line(c,ink,2/z,to.x,to.y,from.x,from.y);
        c.setLineDash([]);
        oval(c,to.x,to.y,21,10,ink+'28',ink,1.6/z);
        c.restore();
        const tip=f.preview?'预计接驾':blocked?'定身中':ours?'接驾':'拦住慢兵';
        const left=f.preview?'':' · '+Math.max(0,f.until-sim.time).toFixed(1)+' 秒';
        moonLabels.push({x:to.x,y:to.y+(24+slot++*24)/z,ink,label:tip+left});
      }
    }
    const spirit=selected.length===1&&main?.team===team&&main.race===2&&main.type==='warden'&&main.hero&&!main.advancedCd?main:null;
    const carrier=spirit&&sim.plumePreview(spirit,DATA.races[2].defs.warden.advanced);
    const swords=sim.plumes.filter(f=>!f.done);
    if(carrier)swords.push({source:spirit.id,ally:carrier.id,team,preview:true});
    for(const f of swords){
      const e=sim.get(f.source),a=sim.get(f.ally);
      if(!e||!a||!sim.visible(team,e.x,e.y)||!sim.visible(team,a.x,a.y))continue;
      const from=project(e),to=project(a),ink=f.team===team?'#ffc2eb':'#ffb380';
      const warm=sim.tick<f.ready;
      c.save();
      c.setLineDash((warm||f.preview)?[5/z,6/z]:[12/z,3/z]);
      line(c,ink,1.8/z,from.x,from.y-7,to.x,to.y-7);
      c.setLineDash([]);
      oval(c,to.x,to.y,23,11,ink+'32',ink,1.6/z);
      c.restore();
      const left=f.preview?'':(Math.ceil(Math.max(0,f.until-sim.time)*10)/10).toFixed(1)+'秒';
      const tip=f.preview?'预计寄剑':f.team===team?'寄剑余 '+(f.cap-f.used)+' · ':'贴近剑灵 · ';
      moonLabels.push({x:to.x,y:to.y+25/z,ink,label:tip+left});
    }
    const marshal=selected.length===1&&main?.team===team&&main.race===0&&main.type==='warden'&&main.hero&&!main.advancedCd?main:null;
    const link=marshal&&sim.barPartner(marshal,DATA.races[0].defs.warden.advanced);
    const bars=sim.bars.filter(f=>!f.done);
    if(link)bars.push({source:marshal.id,ally:link.id,team,preview:true});
    const sentries=new Set();
    for(const f of bars){
      const e=sim.get(f.source),a=sim.get(f.ally);
      if(!a||!e||!sim.visible(team,e.x,e.y)||!sim.visible(team,a.x,a.y))continue;
      sentries.add(a.id);
      const from=project(e),to=project(a),warm=sim.tick<f.ready,ours=f.team===team;
      const ink=ours?(f.preview?'#abdfef':'#ffe28f'):'#ff9c77';
      c.save();
      if(f.preview||warm)c.setLineDash([7/z,5/z]);
      const dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy)||1;
      line(c,'#142632ba',6/z,from.x,from.y,to.x,to.y);
      line(c,ink,(f.preview?1.5:2.5)/z,from.x,from.y,to.x,to.y);
      c.setLineDash([]);
      for(let i=1;i<=5;i++){
        const x=from.x+dx*i/6,y=from.y+dy*i/6,h=5/(z*len);
        line(c,ink,1.5/z,x-dy*h,y+dx*h,x+dy*h,y-dx*h);
      }
      for(const p of [from,to])oval(c,p.x,p.y,23,11,ink+'23',ink,1.8/z);
      c.restore();
      if(!f.preview){
        const left=(Math.ceil(Math.max(0,f.until-sim.time)*10)/10).toFixed(1);
        const tip=ours?(warm?'合闸将启':'合闸余 '+(f.cap-f.spent.length)+' 次'):(warm?'快过线':'停步或绕行');
        moonLabels.push({x:(from.x+to.x)/2,y:(from.y+to.y)/2+24/z,ink,label:tip+' '+left+'秒'});
      }
    }
    const fox=selected.length===1&&main?.team===team&&main.race===1&&main.type==='mage'&&main.hero&&!main.advancedCd?main:null;
    const choice=fox&&sim.foxTarget(fox,DATA.races[1].defs.mage.advanced);
    const mother=selected.length===1&&main?.team===team&&main.race===3&&main.type==='mage'?main:null;
    const motherDef=mother&&DATA.races[3].defs.mage;
    const toWash=mother&&!mother.cd&&sim.mistPatient(mother,motherDef.skill)?.patient;
    const toReceive=mother&&mother.hero&&!mother.advancedCd&&sim.forgetPartner(mother,motherDef.advanced);
    for(const f of sim.forgets){
      if(f.done)continue;
      const a=sim.get(f.ally),t=sim.get(f.primary);
      if(!a||!t||!sim.visible(team,a.x,a.y)||!sim.visible(team,t.x,t.y))continue;
      const from=project(t),to=project(a),ink=team===f.team?'#b6ffde':'#ffad83';
      c.save();c.setLineDash([4/z,6/z]);
      line(c,ink,1.5/z,from.x,from.y,to.x,to.y);
      oval(c,to.x,to.y,22,11,ink+'22',ink,1.6/z);
      c.restore();
    }
    const deer=selected.length===1&&main?.team===team&&main.race===2&&main.type==='mage'&&
      main.hero&&!main.advancedCd?main:null;
    const thunder=deer&&DATA.races[2].defs.mage.advanced;
    const mark=deer&&sim.boltTarget(deer,thunder),plan=mark&&sim.boltPlan(deer,thunder);
    const lightning=(at,radius,ink,preview)=>{
      const p=project(at),r=radius*Math.SQRT2;
      c.save();
      if(preview)c.setLineDash([6/z,5/z]);
      oval(c,p.x,p.y,40*r,21*r,ink+(preview?'11':'35'),ink,(preview?1.4:2.2)/z);
      c.restore();
      return p;
    };
    if(plan)lightning(mark,thunder.bolt.radius,'#a8edff',true);
    for(const f of sim.bolts){
      if(!sim.visible(team,f.x,f.y))continue;
      const own=f.team===team,ink=own?'#99efff':'#ffad83',p=lightning(f,f.radius,ink,false);
      const a=sim.get(f.relay);
      if(a&&sim.visible(team,a.x,a.y)){
        const from=project(a);
        line(c,ink,1.5/z,from.x,from.y,p.x,p.y);
      }
      const left=(Math.ceil((f.ready-sim.tick)/2)/10).toFixed(1);
      moonLabels.push({x:p.x,y:p.y+22/z,ink,label:(own?'落雷 ':'快出雷圈 ')+left+' 秒'});
    }
    const clinics=new Set();
    const meals=[];
    for(const f of sim.feasts||[]){
      if(!sim.visible(team,f.x,f.y))continue;
      const p=project(f),r=f.radius*Math.SQRT2,ready=f.ready<=sim.time;
      const own=f.team===team,ink=own?'#8bffcf':'#ffab85';
      c.save();
      if(!ready)c.setLineDash([6/z,4/z]);
      oval(c,p.x,p.y,40*r,21*r,ink+'22',ink,1.6/z);
      c.setLineDash([]);
      oval(c,p.x,p.y,10,6,ink,'#183236',1/z);
      c.restore();
      const seconds=(Math.ceil(Math.max(0,(ready?f.until:f.ready)-sim.time)*10)/10).toFixed(1);
      const label=(ready?(own?'接魂食 ':'踩魂食 '):'魂食将落 ')+seconds+'秒';
      // Keep two nearby drops readable even when the bodies overlap.
      const offset=meals.some(a=>Math.abs(a.x-p.x)*z<112&&Math.abs(a.y-p.y)*z<24)?24:0;
      meals.push({x:p.x,y:p.y+(18+offset)/z,ink,label});
    }
    // Only the owner sees the exact launch point and eligible escorts.
    // The opponent sees the countdown on the rider while in vision.
    const horse=selected.length===1&&main?.team===team&&main.race===0&&main.type==='vanguard'?main:null;
    const run=horse&&(horse.ride||horse.runUp);
    const escorts=[];
    if(run){
      const a=project(run),b=project(horse),r=run.distance*Math.SQRT2,ink=horse.ride?'#ffdf8a':'#a6f1ff';
      c.save();c.setLineDash([7/z,5/z]);
      oval(c,a.x,a.y,40*r,21*r,null,ink+'da',1.8/z);
      c.setLineDash([]);line(c,ink+'a0',1.4/z,a.x,a.y,b.x,b.y);
      oval(c,a.x,a.y,6,3,ink,ink,1/z);
      if(horse.ride){
        const d=t=>Math.hypot(t.x-run.x,t.y-run.y);
        const around=sim.entities.filter(t=>t.team===team&&t.hp>0&&!t.building&&!t.air&&!t.hero&&t.type!=='worker'&&
          d(t)>=run.distance-run.radius&&d(t)<=9&&sim._line(horse,t));
        escorts.push(...around.sort((u,v)=>Math.hypot(u.x-horse.x,u.y-horse.y)-Math.hypot(v.x-horse.x,v.y-horse.y)).slice(0,3));
        for(const u of escorts){
          const p=project(u);
          oval(c,p.x,p.y,24,13,'#9cffdc24','#95ffe0',2/z);
        }
      }
      c.restore();
    }
    // Preview only the selected hero's explicit, visible shot. The real
    // warning below is public once the player commits the spell.
    if(selected.length===1&&main?.team===team&&main.hero&&!main.advancedCd&&main.order.type==='attack'){
      const sk=DATA.races[main.race].defs[main.type].advanced,t=sim.get(main.order.target);
      if(sk?.flood&&sim.floodPin(main,sk,t)){
        moonPaint(c,z,sim,team,{x:t.x,y:t.y,source:main.id,team,flood:true,preview:true,width:sk.flood.width,reach:sk.flood.limit});
      }
      if(sk?.moon&&t?.hp>0&&t.team===1-team&&t.type!=='worker'&&!t.building&&
         sim.visible(team,t.x,t.y)&&Math.hypot(t.x-main.x,t.y-main.y)<=sk.radius){
        moonPaint(c,z,sim,team,{...sk.moon,x:t.x,y:t.y,source:main.id,team,preview:true});
      }
    }
    const guide=(e,a,left,ghost=false)=>{
      const own=team===e.team;
      if(!own&&(!sim.visible(team,e.x,e.y)||!sim.visible(team,a.x,a.y)))return;
      const h=project(e),p=project(a),ink=ghost?'#ffe071':own?'#79fae2':'#ff9576';
      const r=DATA.races[2].defs.worker.advanced.lamp.close*Math.SQRT2;
      c.save();
      oval(c,h.x,h.y,40*r,21*r,ink+'18',ink,1.8/z);
      oval(c,p.x,p.y,22,11,ink+'42',ink,2/z);
      c.setLineDash([9/z,6/z]);c.lineDashOffset=-sim.time*24/z;
      line(c,ink,2/z,p.x,p.y,h.x,h.y);
      c.restore();
      const label=ghost?'归灯 · E 接应':(own?'归灯 · 撤回圈内':'归灯 · 拦截伤兵')+' '+Math.max(0,left).toFixed(1)+' 秒';
      moonLabels.push({label,ink,x:h.x,y:h.y+21*r+15/z});
    };
    if(selected.length===1&&main?.team===team&&main.hero&&main.race===2&&main.type==='worker'&&
       !main.advancedCd&&main.order.type==='hold'){
      const a=sim.lampTarget(main);
      if(a)guide(main,a,0,true);
    }
    for(const f of sim.guides||[]){
      const e=sim.get(f.source),a=sim.get(f.primary);
      if(!f.done&&e&&a)guide(e,a,f.until-sim.time);
    }
    for(const f of sim.floods||[])if(!f.done){
      const spec=DATA.races[1].defs.avatar.advanced.flood;
      const label=moonPaint(c,z,sim,team,{...f,flood:true,duration:spec.delay,width:spec.width,reach:spec.limit});
      if(label)moonLabels.push(label);
    }
    for(const f of sim.moons||[])if(f){
      const label=moonPaint(c,z,sim,team,f);
      if(label)moonLabels.push(label);
    }
    for(const e of this.visible){
      const {x,y}=project(e),sel=selected.includes(e.id),over=e===hover;
      c.save();c.translate(x,y);
      if(e.suture){
        const f=e.suture,h=sim.get(f.source),own=e.team===team,ink=own?'#84f6d8':'#ffb282';
        c.save();
        if(sim.time<f.ready)c.setLineDash([5/z,4/z]);
        oval(c,0,0,24,12,ink+'28',ink,1.8/z);
        if(h&&h.hp>0&&(own||sim.visible(team,h.x,h.y))&&(sel||over||selected.includes(h.id))){
          const p=project(h),r=f.reach*Math.SQRT2;
          if(!clinics.has(h.id)){
            oval(c,p.x-x,p.y-y,40*r,21*r,ink+'10',ink+'b8',1.6/z);
            clinics.add(h.id);
          }
          if(own){
            c.setLineDash([5/z,5/z]);
            line(c,ink+'a8',1.5/z,0,0,p.x-x,p.y-y);
            const origin=project(f);
            oval(c,origin.x-x,origin.y-y,40*f.travel*Math.SQRT2,21*f.travel*Math.SQRT2,null,'#ffde8b88',1/z);
          }
        }
        c.restore();
      }
      if(e.rainbow){
        const f=e.rainbow,h=sim.get(f.source);
        const ink=e.team===team?'#ffa36f':'#a2f7ff';
        c.save();
        if(sim.time<f.ready)c.setLineDash([5/z,4/z]);
        oval(c,0,0,22,12,ink+'18',ink,2/z);
        // Never draw a link to a hidden swordsman.
        if(h&&h.hp>0&&(h.team===team||sim.visible(team,h.x,h.y))){
          const p=project(h),r=f.radius*Math.SQRT2;
          if(sel||over||selected.includes(h.id))oval(c,p.x-x,p.y-y,40*r,21*r,null,ink+'aa',1.5/z);
          if(Math.hypot(e.x-h.x,e.y-h.y)<=f.radius){
            c.beginPath();c.moveTo(0,-16);c.lineTo(p.x-x,p.y-y-16);
            c.strokeStyle=ink;c.lineWidth=2/z;c.stroke();
          }
        }
        c.restore();
      }
      if(e.lure||choice===e){
        const f=e.lure||DATA.races[1].defs.mage.advanced.lure;
        const r=f.radius*Math.SQRT2,ink=e.team===team?'#ff9976':'#ffe197';
        c.save();
        if(!e.lure||sim.tick<f.ready)c.setLineDash([6/z,4/z]);
        oval(c,0,0,40*r,21*r,ink+'0c',ink,1.5/z);
        c.setLineDash([]);
        oval(c,0,0,19,10,ink+'28',ink,2/z);
        c.restore();
      }
      if(e.thorn){
        const f=e.thorn,r=f.radius*Math.SQRT2,hot=sim.time>=f.ready;
        const ink=!hot?'#ffe8b5':e.team===team?'#ff946c':'#ffdb59';
        c.save();
        c.setLineDash(hot?[]:[6/z,5/z]);
        oval(c,0,0,40*r,21*r,ink+'12',ink,2/z);
        c.restore();
      }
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
    for(const a of calls)this.effect(a.fx,a.compact);
    const tacticHint=areas?.length&&this.tacticLabels(areas);
    for(const a of moonLabels.concat(meals)){
      c.save();c.translate(a.x,a.y);c.scale(1/z,1/z);
      c.fillStyle='#0b1928e8';c.fillRect(-74,-12,148,24);
      c.strokeStyle=a.ink;c.lineWidth=1;c.strokeRect(-74,-12,148,24);
      caption(c,0,0,a.label,a.ink,12);c.restore();
    }
    const incomingFlight=e=>{
      const f=sim.flights?.[1-e.team];
      return e.beaconTime>0&&f?.targets.includes(e.id)&&f.until>sim.time?f:null;
    };
    const seats=selected.length===1&&main?.team===team&&main.hero&&!main.advancedCd&&
      DATA.races[main.race].defs[main.type].advanced?.passage?sim.passageTargets(main):[];
    for(const e of this.visible){
      if(e.team===-1)continue;
      const sel=selected.includes(e.id);
      const counter=e.team===team && sim.canCounter(e);
      const mode=e.team===team&&e.order?.response?.mode;
      const responding=mode&&(sel||hover===e||this.alt||mode==='evade'||mode==='assist'&&e.moving);
      const candidate=e.team===team&&e.level>=4&&!e.hero&&!sim.promoteError(e);
      const flight=incomingFlight(e);
      const nextSeat=seats.includes(e);
      const planned=pending.includes(e);
      const allyRope=e.team===team&&ropes.find(f=>f.anchor===e.id);
      const snakeHint=e===relay||e===snared||e.coil||allyRope;
      const conductor=sim.bolts.some(f=>f.relay===e.id&&sim.visible(team,f.x,f.y));
      const boltHint=e===mark||e===plan?.relay||conductor;
      const lampLink=sim.forgets.find(f=>!f.done&&f.ally===e.id&&
        (f.team===team||sim.visible(team,e.x,e.y)));
      const lineHint=e.skyUntil>sim.time||e.emberUntil>sim.time||e.liftTime>0||e.toll||e.starCut||sentries.has(e.id)||e.brace||e.lure||choice===e;
      const forgetHint=e.forget||lampLink||e===toWash||e===toReceive;
      const escort=escorts.includes(e),ready=e.race===0&&e.type==='vanguard'&&!e.runUp;
      if(!responding&&!lineHint&&!forgetHint&&!boltHint&&!snakeHint&&!counter&&!candidate&&!sel&&!e.thorn&&!e.rainbow&&!e.suture&&!planned&&!e.feast&&!e.scraps&&!e.passage&&!nextSeat&&!escort&&!ready&&hover!==e&&e.hp>=e.maxHp&&!e.hero&&!this.alt&&!e.elementMarks&&!e.mindHits&&!e.beaconTime&&!e.rootTime&&!e.threadTime&&e.progress>=1&&!e.queue?.length)continue;
      const p=project(e),w=e.wild?(e.kind===2?90:63):e.building?82:37,h=5;
      c.save();c.translate(p.x,p.y-(box(e)[1]+(e.hero?20:3))-9/z);c.scale(1/z,1/z);
      c.fillStyle='#081819e6';c.fillRect(-w/2-1,-1,w+2,h+2);c.fillStyle=e.wild?'#ffb847':color[e.team];c.fillRect(-w/2,0,w*clamp(e.hp/e.maxHp,0,1),h);
      if(e.building&&(e.progress<1||e.queue.length)){
        c.fillStyle='#102022';c.fillRect(-w/2-1,5,w+2,5);c.fillStyle='#ffda70';c.fillRect(-w/2,6,w*(e.progress<1?e.progress:e.queue[0].progress),3)
      }
      if(e.level>1)caption(c,-w/2-9,2,e.level,e.hero?'#ffe07e':'white',12);
      if(e.talent)caption(c,-w/2-25,2,({blade:'破',ward:'金',banner:'统'})[e.talent],'#ffe49b',12);
      if(responding || lineHint || forgetHint || boltHint || snakeHint || counter || candidate || e.suture || planned || e.feast || e.scraps || e.thorn || e.rainbow || e.turn || e.ride || escort || ready || e.passage || nextSeat || e.beaconTime>0 || e.threadTime>0 || e.soulTime>0 || e.mindHits || e.mindLock>1 || e.elementMarks){
        const labels=[];
        for(const el in e.elementMarks){
          const step=e.elementMarks[el],m=Affinity.marks[el];
          if(step.hits)labels.push([el+step.hits+'/3',m.color]);
          else if(Affinity.active(step,el))labels.unshift([m.name,m.color]);
        }
        if(candidate)labels.push(['晋升 I','#ffdd87']);
        if(counter)labels.unshift(['可反击','#9ff3d7']);
        if(flight)labels.unshift([sim.time<flight.ready?'领射预警':'领射 '+Math.ceil(flight.until-sim.time),e.team===team?'#ffb5a0':'#8beaff']);
        else if(e.beaconTime>0)labels.unshift(['破云 '+Math.ceil(e.beaconTime),'#ffd675']);
        if(e.threadTime>0)labels.unshift(e.threadDelay>0?['牵丝','#d2baff']:['转魂 '+Math.ceil(e.threadTime),'#ffe390']);
        if(e.soulTime>0)labels.unshift(['丧钟 '+Math.ceil(e.soulTime),'#ffe390']);
        if(e.turn)labels.unshift(['回猎 '+Math.ceil(e.turn.until-sim.time),e.team===team?'#ffe390':'#ffb196']);
        if(nextSeat)labels.unshift(['可借道','#9ff3d7']);
        if(planned)labels.unshift(['可留针','#9ff3d7']);
        if(e.lure){
          const f=e.lure,own=e.team===team,ink=own?'#ffb490':'#ffdf97';
          const tip=own?'离间 · 散开':sim.foxFire({team:f.team},e)?'离间':'补毒火';
          const left=(Math.ceil(Math.max(0,f.until-sim.time)*10)/10).toFixed(1);
          const y=e.coil||e.forget?-50:-27;
          c.save();
          c.fillStyle='#241b22f2';c.fillRect(-52,y,104,19);
          c.fillStyle=ink;c.fillRect(-52,y+17,104*clamp((f.until-sim.time)/(f.until-f.started),0,1),2);
          caption(c,0,y+9,tip+' '+left+'秒',ink,12);
          c.restore();
        }else if(e===choice)labels.unshift([sim.foxFire(fox,e)?'可离间':'先挂毒火','#ffe5a4']);
        if(e.brace)labels.unshift(['推拒',e.team===team?'#ffe39a':'#ffb28b']);
        if(e.emberUntil>sim.time)labels.unshift(['火引 '+Math.ceil(e.emberUntil-sim.time),'#ffbc70']);
        if(e.skyUntil>sim.time)labels.unshift(['射程 3 · '+(e.skyUntil-sim.time).toFixed(1)+'秒',e.team===team?'#ffab88':'#88ebff']);
        if(e.toll)labels.unshift([(e.team===team?'引火 · 右键点名 ':'引火 ')+Math.ceil(e.toll.until-sim.time),e.team===team?'#ffba99':'#b2ffca']);
        if(e.liftTime>0)labels.unshift(['换肩 '+Math.ceil(e.liftTime),e.team===team?'#a3ffd4':'#ffb789']);
        if(e.starCut)labels.unshift([e.team===team?'合练 · 撤离':'合练 · 跟击',e.team===team?'#ffc794':'#98f6df']);
        if(sentries.has(e.id))labels.unshift([e===link?'可合闸':'守线',e.team===team?'#ffe39a':'#ffb28b']);
        if(e===toWash)labels.unshift(['可洗痕','#ace4ff']);
        if(lampLink||e===toReceive)labels.unshift([lampLink?'接灯中':'可接灯',e.team===team?'#baffd0':'#ffad83']);
        if(e.forget){
          const f=e.forget,foe=f.team!==team,left=(Math.ceil(Math.max(0,f.until-sim.time)*10)/10).toFixed(1);
          const tip=foe?'换打英雄':sim.tick<f.ready?'还时将启':'还时';
          // The warning has its own row. Element counters remain legible
          // even when the marked unit also carries other debuffs.
          const ink=foe?'#ffc7a1':'#cefbf7';
          if(hover===e)labels.unshift([tip+' '+left,ink]);
          else{
            const y=e.coil?-48:-26;
            c.save();
            c.fillStyle='#091e26f2';c.fillRect(-45,y,90,19);
            c.fillStyle=ink;c.fillRect(-45,y+17,90*clamp((f.until-sim.time)/(f.until-f.started),0,1),2);
            caption(c,0,y+9,tip+' '+left+'秒',ink,12);
            c.restore();
          }
        }
        if(e===mark)labels.unshift([plan?'可引雷':'雷印','#acf4ff']);
        if(e===plan?.relay||conductor)labels.unshift([conductor?'引雷接应':'可接雷',e.team===team?'#a3f0ff':'#ffad83']);
        // Keep the short, public escape warning above the health bar.
        // It should not compete with the skill counters below the unit.
        if(!e.coil&&(e===relay||allyRope))labels.unshift([allyRope?'牵猎接应':'可接应','#bbff98']);
        if(e===snared&&!e.coil)labels.unshift(['可循毒','#b2ff8a']);
        if(e.coil){
          const f=e.coil,own=e.team===team,poison=sim.snakePoison(f,e);
          const tip=sim.tick>=f.ready?'拖行中':(own?'牵猎 · 快撤':poison?'牵猎':'补蛇毒')+' '+((f.ready-sim.tick)/20).toFixed(1);
          if(hover!==e){
            c.save();
            const w=own?98:78;
            c.fillStyle='#0b2225ed';c.fillRect(-w/2,-26,w,19);
            c.fillStyle=own?'#ff9c72':'#b4f77e';c.fillRect(-w/2,-8,w*clamp((f.ready-sim.tick)/(20*f.delay),0,1),2);
            caption(c,0,-17,tip,own?'#ffd3ac':'#cfff9c',12);
            c.restore();
          }else labels.unshift([tip,own?'#ffb387':'#bbff98']);
        }
        if(e.suture){
          const own=e.team===team,f=e.suture;
          const choice=own?(e.guardTime>0?'封脉或复诊':'撤回复诊'):(e.guardTime>0?'避开封脉':'阻止复诊');
          labels.unshift([(sim.time<f.ready?'留针预警':choice)+' '+(f.until-sim.time).toFixed(1),own?'#92ffe1':'#ffb287']);
        }
        if(ready)labels.unshift(['冲阵',e.team===team?'#baf6ff':'#ffb196']);
        if(escort)labels.unshift(['接应','#9ff3d7']);
        if(e.ride)labels.unshift(['回马 '+Math.ceil(e.ride.until-sim.time),e.team===team?'#ffe391':'#ffb196']);
        if(e.rainbow){
          const f=e.rainbow,info=sim.time<f.ready?'问剑预警':(e.team===team?'换打英雄 ':'问剑 ')+(f.limit-f.count)+'挡 · '+Math.ceil(f.until-sim.time)+'秒';
          labels.unshift([info,e.team===team?'#ffae78':'#a2f7ff']);
        }
        if(e.thorn)labels.unshift([sim.time<e.thorn.ready?'留刺预警':(e.team===team?'散开 ':'迸棘 ')+Math.ceil(e.thorn.until-sim.time),e.team===team?'#ffad83':'#ffe375']);
        if(e.scraps?.length)labels.unshift(['抢食 '+Math.ceil(Math.max(...e.scraps.map(m=>m.until))-sim.time)+'秒','#ffcd90']);
        if(e.feast)labels.unshift([(e.team===team?'撤离 ':'分宴 ')+Math.ceil(e.feast.until-sim.time)+'秒',e.team===team?'#ffad83':'#8bffcf']);
        if(e.passage)labels.unshift([(sim.inPassage(e)?'穿阵 ':'借道 ')+Math.ceil(e.passage.until-sim.time),e.team===team?'#9ff3d7':'#ffb196']);
        if(e.mindHits||e.mindLock>1)labels.push([e.mindLock>1?'失神':'心'+e.mindHits+'/3','#e5b6ff']);
        if(responding)labels.push([{assist:'支援',return:'归位',evade:'避险',recover:'警戒'}[mode],mode==='evade'?'#ffa383':'#8fead5']);
        // Keep large formations legible. Hover or select to inspect every counter.
        const count=Math.min(labels.length,sel||hover===e?labels.length:2);
        for(let i=0;i<count;i++){
          const x=i===count-1&&count%2?0:i%2?20:-20;
          caption(c,x,14+13*Math.floor(i/2),labels[i][0],labels[i][1],11);
        }
      }
      if(e.silenceTime>0||e.hexTime>0)caption(c,w/2+10,2,e.silenceTime>0?'禁':'缓',e.silenceTime>0?'#ffcb73':'#efb2ff',12);
      if(e.rootTime>0)caption(c,w/2+(e.silenceTime>0||e.hexTime>0?24:10),2,'定','#ffe497',12);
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
      const k=Sim.footprintRadius(type)*2+1;
      c.save();c.translate(a.x,a.y);c.beginPath();c.moveTo(-40*k,0);c.lineTo(0,-21*k);c.lineTo(40*k,0);c.lineTo(0,21*k);c.closePath();
      c.strokeStyle=ok?'#76ffad':'#ff6651';c.fillStyle=ok?'#24ff7e55':'#f44b408c';c.fill();c.lineWidth=3;c.stroke();
      c.globalAlpha=.65;Art.draw(c,{id:0,type,building:true,hp:100,maxHp:100,race:m.race,team,progress:1},sim.time,false);c.restore()
      if(ok&&(type==='station'||type==='depot')){
        const boost=sim.onCamp({...p,type});
        const time=1/sim.buildRate({...p,type,race:m.race,team});
        c.save();c.translate(a.x,a.y-120);c.scale(1/z,1/z);
        caption(c,0,0,(boost?'营坪 · 视野 +2':'常规地面')+' · 单人 '+Number(time.toFixed(1))+' 秒',boost?'#ffdf83':'#edfffc',13);
        c.restore();
      }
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
        const flight=incomingFlight(e);
        if(e.type==='station')caption(c,0,-36,e.packAt?'拔营中 · 受击中断':
          (e.team===team?['同靶护前排 · 60° 夹击抢攻','穿圈加速 · 首击留人','异种接力 · 优先传向另一座枢','外圈收魂 · 内圈救伤兵']:
          ['拉出射界或贴近射手','先避开追猎的第一击','拆掉一端切断远程接力','堵住伤兵回灯的路线'])[e.race],'#ffe391',12);
        if(e.turn)caption(c,0,-36,e.team===team?'回猎 · 换打友军身边的追兵':'回猎 · 散开追兵或解定身','#ffe390',12);
        if(e.passage)caption(c,0,-36,e.team===team?'借道 · 右键点空地穿过友军':'借道 · 堵住退路再定身','#9ff3d7',12);
        if(e.coil)caption(c,0,-36,e.team===team?'牵猎 · 解毒或让前排挡路':'牵猎 · 补蛇毒，横移接应兵','#e5fa93',12);
        else if(e.suture)caption(c,0,-36,e.team===team?'护体普攻封脉 · 移出金圈回青圈复诊':'留针 · 拉开距离或逼退国手','#9ff3d7',12);
        else if(e.feast)caption(c,0,-36,e.team===team?'分宴 · 拉走伤兵，地面战兵可踩掉魂食':'分宴 · 击杀落魂食，普通地面战兵接应','#8bffcf',12);
        else if(e.rainbow)caption(c,0,-36,e.team===team?'问剑 · 打英雄或拉开 4.5 格':'问剑 · 贴住对方替普通兵格挡','#a2f7ff',12);
        else if(e.ride)caption(c,0,-36,e.team===team?'回马 · 骑出金圈靠近接应兵':'回马 · 堵住退路或拉开阵线','#ffe391',12);
        else if(e.thorn)caption(c,0,-36,e.team===team?'迸棘 · 与队友拉开 2.45 格以上':'迸棘 · 让普通战兵普攻带刺者','#ffe391',12);
        else if(flight)caption(c,0,-36,e.team===team?'领射 · 后撤或切断视野':'领射 · 普通空军剩 '+(flight.limit-flight.spent.length)+' 发','#8beaff',12);
        else if(e.soulTime>0)caption(c,0,-36,e.team===team?'丧钟 · 无需挂丝即可转魂':'丧钟 · 撤出散场范围','#ffe390',12);
        else if(e.threadTime>0)caption(c,0,-36,e.team===team?'解减速可断丝 · 远离牵丝戏主':
          e.threadDelay>0?e.threadDelay.toFixed(1)+' 秒后可转魂':'散场可将自疗转给普通伤兵','#ffe390',12);
      }
      c.restore()
    }
    c.setTransform(r,0,0,r,0,0);
    if(markers)this.arrows=Beacons.overlay(c,this,markers,box);
    if(tacticHint&&this.over&&!hover&&!this.drag&&!m.action){
      c.save();
      c.font='600 13px "Microsoft YaHei",sans-serif';
      const w=Math.ceil(c.measureText(tacticHint).width/2)+12;
      c.translate(clamp(this.mouse.x,w+4,this.w-w-4),this.mouse.y<this.top+49?this.mouse.y+30:this.mouse.y-30);
      c.fillStyle='#091f26f5';c.fillRect(-w,-13,w*2,26);
      caption(c,0,0,tacticHint,'#ffe6b3',13);
      c.restore();
    }else if(hint)WarPaint.tooltip(c,this,hint);
    else if(!hover&&this.over&&!this.drag&&!m.action){
      const area=Lands.zoneAt(this.map,this.world(this.mouse)),info=Lands.herbs[area?.kind];
      if(info){
        const half=area.kind===3?184:101;
        c.save();c.translate(clamp(this.mouse.x,half+3,this.w-half-3),clamp(this.mouse.y-27,this.top+14,this.h-this.bottom-14));
        c.fillStyle='#091f26ed';c.fillRect(-half,-13,2*half,26);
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
    // Only connect visible endpoints. A remote Q must not disclose its
    // puppeteer to an opponent who can only see the front rank.
    if(f.relay||f.transfer){
      const caster=this.sim.get(f.source);
      if(caster&&caster.hp>0&&this.sim.visible(this.team,caster.x,caster.y)){
        const a=project(caster),x=a.x-p.x,y=a.y-p.y-18,dy=f.targetAir?-68:-16;
        c.save();
        c.globalAlpha=.85*(1-u);c.beginPath();c.moveTo(x,y);
        c.quadraticCurveTo(x*.5,(dy+y)*.5-30,0,dy);
        c.lineWidth=3/this.z;c.strokeStyle='#2e243d';c.stroke();
        c.lineWidth=1.5/this.z;c.strokeStyle=f.transfer?'#9bf7d1':'#f4cbff';c.stroke();
        c.restore();
      }
    }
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
    }else if(f.type==='tactic'){
      const z=this.z||1;
      c.globalAlpha=Math.min(1,3*(1-u));
      oval(c,0,0,15+u*19,7+u*10,hue+'20',hue,1.8/z);
      if(!compact)caption(c,0,((f.volley?f.air:f.targetAir)?-54:0)-(12+18*u)/z,f.label,f.team?'#ffbc9d':'#afffed',13/z);
    }else if(f.type==='combo'){
      const tint=color[f.side]||'#ffe194';
      c.globalAlpha=Math.min(1,4*(1-u));
      if(f.command){
        const r=f.radius*Math.min(1,u*4);
        oval(c,0,0,40*r,21*r,tint+'10',tint,1.5);
        if(f.team===this.team&&f.changed!==undefined&&(!compact||this.m.ids.includes(f.source))){
          const result=f.changed?'生效 '+f.changed+' 人':f.recipients?'未刷新':'范围内无人';
          // 还魂 shares its center with 留骨. Keep the command below the timer at every zoom.
          const ring=this.sim.finales.find(a=>!a.done&&a.source===f.source)||this.sim.sidereals.find(a=>!a.done&&a.source===f.source);
          const y=ring?ring.radius*21*Math.SQRT2+42/this.z:21*f.radius+13-u*6;
          caption(c,0,y,(f.atImpact?'落点':'')+f.label+' · '+result,f.changed?'#f9e7a4':'#c6cac5',ring?12/this.z:12);
        }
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
          const label=skill.name+(compact||f.team===this.team?'':' · '+race.paths[skill.branch].call.name+'号令');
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
