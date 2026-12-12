// Story markers use board coordinates for their footprint, CSS pixels for
// text and hit testing, and backing pixels for the minimap. No simulation writes.
(() => {
'use strict';
const colors={hero:'#ffdb7d',ally:'#79ffdc',target:'#ffbf67',danger:'#ff927f',way:'#9adeff',exit:'#e4beff'};
const tint=p=>colors[p.kind]||colors.target;
const ink='#071c23',tau=2*Math.PI;
const near=(a,b)=>Math.abs(a.x-b.x)<.1&&Math.abs(a.y-b.y)<.1;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const symbols={
  hero:'M-7 -4L-3 -1L0 -6L3 -1L7 -4L5 4H-5Z',
  target:'M0 -7L7 0L0 7L-7 0ZM0 -3L-3 0L0 3L3 0Z',
  danger:'M0 -7L7 6H-7ZM-1 -3V2H1V-3ZM-1 3V5H1V3Z',
  ally:'M-2 -6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z',
  way:'M0 -7L7 0L4 1L0 -3L-4 1L-7 0ZM0 0L6 6L2 5L0 4L-2 5L-6 6Z',
  exit:'M-5 -7H-3V-6Q1 -8 6 -5V2Q1 -1 -3 1V7H-5Z'
};
const shapes={};
function collect(scene){
  const {sim,team,m}=scene;
  const marks=[];
  for(const p of m.mission.markers()||[]){
    if(!p)continue;
    const e=p.id==null?null:sim.get(p.id);
    // Coordinates may be public objectives. Unit markers track only living,
    // visible entities, and never use stale mission positions through fog.
    if(p.id!=null&&(!e||e.hp<=0||(e.team!==team&&!sim.visible(team,e.x,e.y))))continue;
    const {x,y}=e||p;
    if(!Number.isFinite(x)||!Number.isFinite(y))continue;
    const site=sim.war?.sites.find(s=>near(s,{x,y}));
    const text=String(p.label||'');
    marks.push({x,y,e,site,kind:p.kind,radius:p.radius,label:text.length>9?text.slice(0,8)+'…':text});
  }
  return marks;
}
function ground(c,{z,sim},marks,project){
  c.save();c.lineJoin='round';
  for(const p of marks){
    if(p.site&&!p.e)continue; // WarPaint already draws the capture annulus.
    const color=tint(p),{x,y}=project(p);
    const radius=p.radius>0?p.radius*40*Math.SQRT2:(p.e?.building?61:p.e?.wild?51:29);
    const w=Math.max(radius,15/z),h=w*21/40;
    c.save();c.translate(x,y);
    if(p.radius>0){
      c.beginPath();c.ellipse(0,0,w,h,0,0,tau);
      c.fillStyle=color+'12';c.fill();c.strokeStyle=ink+'a1';c.lineWidth=3.2/z;c.stroke();
      c.setLineDash([8/z,5/z]);c.lineDashOffset=-sim.time*6/z;
      c.strokeStyle=color;c.lineWidth=1.6/z;c.stroke();c.setLineDash([]);
    }
    // Four bracket arcs leave the regular selection circle readable.
    const a=Math.min(.54,14/(z*w));
    c.beginPath();
    for(let i=0;i<4;i++){
      const b=i*tau/4;
      c.moveTo(w*Math.cos(b-a),h*Math.sin(b-a));
      c.ellipse(0,0,w,h,0,b-a,b+a);
    }
    c.strokeStyle=ink+'a8';c.lineWidth=4.2/z;c.stroke();
    c.strokeStyle=color;c.lineWidth=2.5/z;c.stroke();
    c.restore();
  }
  c.restore();
}
function radar(c,marks,xy,time){
  c.save();c.lineJoin='round';
  for(const p of marks){
    const color=tint(p),[x,y]=xy(p),s=p.site?22:15;
    c.beginPath();c.moveTo(x,y-s);c.lineTo(x+s,y);c.lineTo(x,y+s);c.lineTo(x-s,y);c.closePath();
    c.strokeStyle=ink;c.lineWidth=7;c.stroke();
    c.strokeStyle=color;c.lineWidth=4;c.stroke();
    if(!p.site){
      c.fillStyle=ink;c.fill();
      c.save();c.translate(x,y);c.scale(1.48,1.48);symbol(c,p);c.restore();
    }
    if(p.kind==='target'||p.kind==='exit'||p.kind==='danger'){
      const phase=time%1.6/1.6;
      c.beginPath();c.arc(x,y,s+12*phase,0,tau);
      c.globalAlpha=.8*(1-phase);c.strokeStyle=color;c.lineWidth=3.5;c.stroke();c.globalAlpha=1;
    }
  }
  c.restore();
}
function symbol(c,p){
  const path=shapes[p.kind]??=new Path2D(symbols[p.kind]||symbols.target);
  c.fillStyle=tint(p);c.fill(path,'evenodd');
}
const contains=(r,p)=>p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom;
const rect=(x,y,w,h)=>({left:x-w,right:x+w,top:y-h,bottom:y+h});
const overlaps=(r,s)=>s.left<r.right+3&&s.right>r.left-3&&s.top<r.bottom+3&&s.bottom>r.top-3;
function hit(arrows,p){
  return arrows?.find(a=>contains(a.rect,p))?.marker;
}
function obstacles(){
  const blocks=[];
  for(const id of ['missionHUD','warHUD','learnTalent','alerts','fieldButtons','buildhint','tip']){
    const el=document.getElementById(id);
    if(!el||el.hidden)continue;
    const b=el.getBoundingClientRect();
    if(b.width&&b.height)blocks.push(b);
  }
  return blocks;
}
// Clip a ray from the visible board centre. Slide blocked indicators along
// the same edge first so the mission log never obscures their click target.
function edge(view,pt,half,blocks){
  const cx=(view.left+view.right)/2,cy=(view.top+view.bottom)/2;
  const dx=pt.x-cx,dy=pt.y-cy,angle=Math.atan2(dy,dx);
  const w=Math.max(1,view.right-cx-half),h=Math.max(1,view.bottom-cy-12);
  const k=Math.max(Math.abs(dx)/w,Math.abs(dy)/h,1);
  const x=dx/k,y=dy/k,side=Math.abs(dx)*h>=Math.abs(dy)*w;
  const sx=2*half+5,sy=28;
  let best=null,cost=Infinity;
  // On a narrow window the entire top can be occluded. Use the nearest
  // available inner row rather than sending the arrow to the opposite side.
  for(let depth=0;depth<=(side?w/sx:h/sy);depth++){
    if(depth*(side?sx:sy)>cost)break;
    for(let i=0;i<=Math.ceil(2*(side?h/sy:w/sx));i++){
      const step=Math.ceil(i/2)*(i%2?1:-1);
      const X=cx+clamp(x+(side?-Math.sign(x)*depth:step)*sx,-w,w);
      const Y=cy+clamp(y+(side?step:-Math.sign(y)*depth)*sy,-h,h);
      const distance=Math.abs(X-cx-x)+Math.abs(Y-cy-y);
      if(distance>=cost)continue;
      const box=rect(X,Y,half,12);
      if(!blocks.some(b=>overlaps(b,box))){
        best={x:X,y:Y,angle,rect:box};cost=distance;
        if(!cost)return best;
      }
    }
  }
  return best;
}
function plaque(c,p,x,y,half,angle,hot){
  const edge=angle!=null,color=tint(p);
  c.save();c.translate(Math.round(x),Math.round(y));
  c.beginPath();c.moveTo(-half,-6);c.lineTo(-half+5,-11);c.lineTo(half-5,-11);
  c.lineTo(half,-6);c.lineTo(half,6);c.lineTo(half-5,11);
  c.lineTo(-half+5,11);c.lineTo(-half,6);c.closePath();
  c.lineWidth=3;c.strokeStyle='#0213158a';c.stroke();
  c.fillStyle=hot?'#275053':ink+'ed';c.fill();
  c.lineWidth=hot?1.75:1;c.strokeStyle=color;c.stroke();
  c.save();c.translate(12-half,0);symbol(c,p);c.restore();
  c.fillStyle=hot?'#fff':color;
  c.fillText(p.label,edge?-3:7,.4);
  if(edge){
    c.translate(half-12,0);c.rotate(angle);
    c.beginPath();c.moveTo(7,0);c.lineTo(-5,6);c.lineTo(-2,0);c.lineTo(-5,-6);c.closePath();
    c.fillStyle='#fff7d6';c.fill();
  }
  c.restore();
}
function overlay(c,scene,marks,extent){
  const {w,h,top,bottom,z,hover,mouse,sim}=scene;
  const field={left:14,right:w-14,top:top+14,bottom:h-bottom-15};
  const hud=obstacles(),blocks=hud.slice(),arrows=[],local=[];
  c.save();c.textBaseline='middle';c.textAlign='center';c.lineJoin='round';
  c.font='600 '+(w<1100?12:13)+'px "Microsoft YaHei",sans-serif';
  for(const s of sim.war?.sites||[]){
    const q=scene.screen(s);
    blocks.push(rect(q.x,q.y-s.radius*21*Math.SQRT2*z-15,92,12));
  }
  for(const p of marks){
    const q=scene.screen(p);
    const half=Math.ceil(c.measureText(p.label).width*.5)+17;
    if(!contains(field,q)||hud.some(b=>contains(b,q))){
      const a=edge(field,q,half+10,blocks);
      if(a){a.marker=p;arrows.push(a);blocks.push(a.rect)}
      continue;
    }
    local.push({p,q,half});
  }
  for(const {p,q,half} of local){
    const e=p.e;
    if(e&&e===hover)continue;
    if(p.site&&!e&&p.label===p.site.name)continue;
    const height=e?(extent(e)[1]+(e.hero?20:3))*z+13:
      p.site?p.site.radius*21*Math.SQRT2*z+30:25;
    const anchor=q.y-height;
    const low=q.y+(e?Math.max(0,extent(e)[2])*z:0)+25;
    const xp=clamp(q.x,field.left+half,field.right-half);
    const options=[[xp,anchor-19],[xp,anchor-45],[xp,low],[xp+half+22,anchor-10],[xp-half-22,anchor-10]];
    for(const [x,y] of options){
      const b=rect(x,y,half,12);
      if(b.top<field.top||b.bottom>field.bottom||b.left<field.left||b.right>field.right||blocks.some(a=>overlaps(a,b)))continue;
      blocks.push(b);
      const under=y>q.y;
      c.beginPath();c.moveTo(x,y+(under?-11:11));c.lineTo(q.x,under?low-19:anchor);
      c.strokeStyle=ink+'bb';c.lineWidth=3;c.stroke();c.strokeStyle=tint(p);c.lineWidth=1.5;c.stroke();
      plaque(c,p,x,y,half);break;
    }
  }
  for(const a of arrows)plaque(c,a.marker,a.x,a.y,(a.rect.right-a.rect.left)/2,a.angle,scene.over&&contains(a.rect,mouse));
  c.restore();
  return arrows;
}
globalThis.Beacons={collect,ground,overlay,radar,hit,tint,edge};
})();
