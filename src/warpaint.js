// Public objectives sit above the fog. Guardians and their projectiles are
// drawn separately, after the battle scene has checked live team vision.
(() => {
  'use strict';
  const {PI,sin,cos,sqrt}=Math,T=PI*2;
  const teams=['#51f5d5','#ff6b58'],ink='#14252c',gold='#ffd37b',ivory='#fff2bb';
  const wild=['#84f5a2','#ff873d','#73eeff'];
  const kinds={
    altar:{name:'地脉坛',color:gold,benefit:'持续获得金矿、灵木与族属资源'},
    spring:{name:'灵泉',color:'#f7e6ac',benefit:'为 5 格内的友军持续恢复生命'},
    star:{name:'星陨',color:'#e1b5ff',benefit:'抢占后获得 200 金、120 木、60 地脉'}
  };
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const paths=new Map();
  function paint(c,fill,stroke,w=1,p){
    if(fill){c.fillStyle=fill;if(p)c.fill(p);else c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;if(p)c.stroke(p);else c.stroke()}
  }
  function path(c,d,fill,stroke=ink,w=1.4){
    if(!paths.has(d))paths.set(d,new Path2D(d));
    paint(c,fill,stroke,w,paths.get(d))
  }
  function line(c,col,w,...p){
    c.beginPath();c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    paint(c,null,col,w)
  }
  function oval(c,x,y,w,h,fill,stroke,width=1){
    c.beginPath();c.ellipse(x,y,w,h,0,0,T);paint(c,fill,stroke,width)
  }
  function glow(c,x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col+'c6');g.addColorStop(.48,col+'57');g.addColorStop(1,col+'00');
    oval(c,x,y,r,r,g)
  }
  function star(c,x,y,r,col){
    c.save();c.translate(x,y);c.scale(r,r);
    path(c,'M0 -1.45L.2 -.2L1 0L.2 .2L0 1.45L-.2 .2L-1 0L-.2 -.2Z',col,null);
    c.restore()
  }
  function sign(c,text,accent,y,z){
    c.save();c.translate(0,y);c.scale(1/z,1/z);
    c.font='600 12px "Microsoft YaHei",sans-serif';
    c.textBaseline='middle';c.textAlign='center';
    const w=Math.ceil(c.measureText(text).width/2)+10;
    c.beginPath();c.moveTo(-w-5,0);c.lineTo(-w,-11);c.lineTo(w,-11);
    c.lineTo(w+5,0);c.lineTo(w,11);c.lineTo(-w,11);c.closePath();
    paint(c,'#071c23e8',accent+'d9',1.15);
    star(c,-w,0,2.4,accent);star(c,w,0,2.4,accent);
    c.fillStyle='#fff6da';c.fillText(text,0,.4);c.restore()
  }
  function platform(c,accent){
    oval(c,5,4,55,21,'#09212465');
    path(c,'M-47 -5L0 -28L47 -5V3L0 26L-47 3Z','#263537',ink,2);
    path(c,'M-47 -5L0 -28L47 -5L0 18Z','#688281','#e7ce96',1.3);
    path(c,'M-36 -8L0 -25L36 -8V-3L0 14L-36 -3Z','#394e53');
    path(c,'M-36 -8L0 -25L36 -8L0 9Z','#263f47','#9bbaac');
    line(c,accent,1.65,-29,-8,0,-21,29,-8,0,5,-29,-8);
    line(c,'#ccb384',1.3,-44,1,0,22,44,1);
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      path(c,'M26 2L33 -1V-13L30 -15L26 -12Z','#446c6d');
      path(c,'M24 -12L30 -16L36 -12L30 -9Z',gold);
      oval(c,30,-16,3,4,accent,ink);c.restore()
    }
  }
  function altar(c,t,col){
    platform(c,col);
    const bob=sin(t*2.4)*2;
    c.save();c.translate(0,-35+bob);
    glow(c,0,0,35,col);
    // The three bands represent the two common resources and the faction's.
    oval(c,0,0,17.5,17.5,'#102833c9',ink,6);
    oval(c,0,0,17.5,17.5,null,gold,3.4);
    oval(c,0,0,14.5,14.5,null,'#986039',1.2);
    for(let i=0;i<3;i++){
      const a=t*.56+i*T/3;
      oval(c,17.5*cos(a),17.5*sin(a),3.3,3.3,['#ffdb66','#adff7d','#e3abff'][i],ink,1.1)
    }
    path(c,'M0 -24L10 0L0 22L-10 0Z',col,ink,2.3);
    path(c,'M0 -21L0 0L-8 0Z M0 0L8 0L0 19Z','#fffbe3cf',null);
    path(c,'M0 -9L4 0L0 9L-4 0Z','#25434c',ivory,1.2);
    star(c,0,0,2.7,ivory);
    c.restore()
  }
  function spring(c,t,col){
    oval(c,4,3,50,19,'#05262860');
    oval(c,0,-3,43,18,'#35575b',ink,2.5);
    oval(c,0,-7,43,18,'#98b5aa',ink,1.5);
    oval(c,0,-7,37,14,'#146974','#f9dda1',2);
    for(let i=0;i<2;i++){
      const v=(t*.55+i*.5)%1;
      c.save();c.globalAlpha*=1-v;
      oval(c,0,-7,v*34,v*12,'#5aecde41','#d3fdff',1.5);c.restore()
    }
    for(let i=-3;i<=3;i++){
      c.save();c.translate(0,-9);c.rotate(i*(.45+.03*sin(t*2)));
      path(c,'M0 1Q-15 -8 0 -28Q15 -8 0 1',i%2?'#287a72':'#409f90','#a8ffe3',1.1);
      line(c,'#9efddd',1,0,-22,0,-1);c.restore()
    }
    c.save();c.translate(0,-34+sin(2*t)*3);
    glow(c,0,-1,25,'#40e9ff');
    path(c,'M0 -18Q16 3 6 9Q0 13 -6 9Q-16 3 0 -18','#28c6ce','#e5fff1',1.9);
    star(c,-3,-1,4,ivory);c.restore();
    oval(c,0,-7,12,5,col,ink);
    for(let i=0;i<6;i++){
      const a=i*2.7+t,v=(i/6+t*.48)%1;
      oval(c,cos(a)*29,-5+sin(a)*8-v*29,1.8,2.4,'#dafff5')
    }
  }
  function meteor(c,t,col){
    oval(c,0,0,46,18,'#1e203b9c');
    oval(c,0,-4,41,16,'#351e43','#f0bd7a',2);
    for(let i=0;i<8;i++){
      const a=i*T/8;
      c.save();c.translate(cos(a)*35,sin(a)*13-5);c.rotate(a*.61);
      path(c,'M-7 -2L0 -7L8 -2L4 4L-6 5Z','#6c547a','#c09eae',1.1);
      c.restore()
    }
    c.save();c.translate(0,-30+sin(t*2.7)*3);
    glow(c,0,0,42,'#e97aff');
    path(c,'M0 -30L9 -11L21 -3L8 9L0 21L-10 7L-21 -3L-8 -12Z','#754280',ink,2.5);
    path(c,'M0 -29L5 -5L0 18L-6 -5Z M-20 -3L0 -11L20 -3L0 4Z',col,ivory,1.3);
    star(c,0,-5,10,'#fffce9');c.restore()
  }
  const buildings={altar,spring,star:meteor};
  // Euclidean map radii project to ellipses in the 80×42 diamond basis.
  function ring(c,site,t,col,hot,z){
    const w=site.radius*40*sqrt(2),h=w*21/40;
    const weight=clamp(1/z,.8,1.85);
    const active=teams[site.claim];
    oval(c,0,0,w,h,col+(hot?'32':'18'),'#182931a8',4*weight);
    oval(c,0,0,w,h,null,col,1.7*weight);
    c.save();c.setLineDash([4*weight,7*weight]);c.lineDashOffset=-t*8;
    oval(c,0,0,w-6,h-3,null,col+'c7',1.4*weight);c.restore();
    if(active&&site.progress>0){
      const start=-PI/2;
      c.beginPath();c.ellipse(0,0,w,h,0,start,start+T*Math.min(1,site.progress));
      paint(c,null,active,5*weight)
    }
    if(site.contested){
      c.save();c.globalAlpha*=.7+.25*sin(t*5);
      for(let i=0;i<8;i++){
        const a=i*T/8+t*.45;
        c.beginPath();c.ellipse(0,0,w+5,h+3,0,a,a+.52);
        paint(c,null,teams[i%2],3*weight)
      }
      c.restore()
    }
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      c.save();c.translate(cos(a)*w,sin(a)*h);c.rotate(a);
      if(i%2)oval(c,0,0,2.8,2.8,ivory,ink);
      else path(c,'M-8 0L0 -5L8 0L0 5Z',col,ink);
      c.restore()
    }
  }
  function state(site,team){
    if(site.contested)return '争夺中';
    const side=who=>who===team?'我方':'敌方';
    if(site.claim>=0&&site.progress>0)
      return side(site.claim)+' '+Math.min(100,Math.floor(site.progress*100))+'%';
    return site.owner>=0?side(site.owner):'中立'
  }
  function nearView(p,v,margin){
    return p.x>v.left-margin&&p.x<v.right+margin&&p.y>v.top-margin&&p.y<v.bottom+margin
  }
  const fordGroups=new WeakMap();
  function crossings(sim){
    const layout=sim.war.layout;
    if(fordGroups.has(layout))return fordGroups.get(layout);
    // One timer per connected crossing, even with two rivers in one half.
    const w=sim.map.w;
    const unseen=new Map(layout.passages.map(p=>[p.x+p.y*w,p])),groups=[];
    for(const [key,tile] of unseen){
      const group=[tile];
      unseen.delete(key);
      for(const p of group)for(const id of [p.x-1+p.y*w,p.x+1+p.y*w,p.x+(p.y-1)*w,p.x+(p.y+1)*w]){
        if(unseen.has(id)){group.push(unseen.get(id));unseen.delete(id)}
      }
      groups.push(group);
    }
    const result=groups.map(tiles=>{
      const membership=new Set(tiles.map(p=>p.x+p.y*sim.map.w));
      const rim=[];
      let x=0,y=0;
      for(const p of tiles){
        x+=p.x;y+=p.y;
        for(const [i,j] of [[1,0],[0,1],[-1,0],[0,-1]]){
          if(membership.has(p.x+i+(p.y+j)*sim.map.w))continue;
          rim.push([{x:p.x+(i-j)/2,y:p.y+(j+i)/2},{x:p.x+(i+j)/2,y:p.y+(j-i)/2}])
        }
      }
      return {x:x/tiles.length,y:y/tiles.length,rim}
    });
    fordGroups.set(layout,result);return result
  }
  function passage(c,sim,group,project,z,seconds){
    const {war,time}=sim,tide=war.layout.event==='tide';
    const color=war.active?(seconds<=20?'#ffab70':'#95f5db'):gold;
    c.save();c.beginPath();let top=Infinity;
    for(const [p,q] of group.rim){
      const a=project(p),b=project(q);
      top=Math.min(top,a.y,b.y);c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)
    }
    paint(c,null,'#122733b9',4/z);
    if(!war.active)c.setLineDash([6/z,5/z]);
    if(seconds<=20)c.globalAlpha=.72+.25*sin(4*time);
    paint(c,null,color,2/z);c.restore();
    c.save();c.translate(project(group).x,top);
    const label=war.active?(tide?'涨潮':'闭关'):(tide?'退潮':'开关');
    sign(c,(war.active?'可通行 · ':'')+seconds+'秒后'+label,color,-16/z,z);
    c.restore()
  }
  function forecast(c,time,left,z){
    const wave=(time*.74)%1;
    oval(c,0,0,89,46,'#b258d632','#34283abe',4/z);
    oval(c,0,0,89,46,null,'#e9b4ff',2/z);
    c.save();c.globalAlpha=1-wave;
    oval(c,0,0,wave*89,wave*46,null,'#ffe0f6',2);c.restore();
    for(let i=0;i<5;i++){
      const a=i*T/5+time*.63,b=a+T*.4;
      line(c,'#fde4ffbb',1.5,cos(a)*68,sin(a)*34,cos(b)*68,sin(b)*34)
    }
    glow(c,0,0,27,'#e2a0f6');star(c,0,0,12,ivory);
    sign(c,'星陨落点 · '+Math.ceil(left)+'秒','#dfb7ff',-49-14/z,z);
    if(left<1.3){
      const x=left*125,y=-left*226;
      c.save();c.translate(x,y);
      path(c,'M-9 -2L76 -145L10 5Z','#f376c19c',null);
      path(c,'M-7 -1L40 -87L6 4Z','#fff0adc9',null);
      glow(c,0,0,26,'#ffa759');star(c,0,0,13,'#fff6d5');
      c.restore()
    }
  }
  function field(c,scene,view,project,mouse){
    const {sim,z,team}=scene,{war,time}=sim;
    const event=war.layout.event,left=Math.max(0,war.until-time),seconds=Math.ceil(left);
    const pulse=event==='pulse'&&war.active;
    let hint=null;
    c.save();c.lineJoin=c.lineCap='round';
    if((war.active||left<=20)&&(event==='tide'||event==='gate')){
      for(const p of crossings(sim))if(nearView(project(p),view,450))passage(c,sim,p,project,z,seconds)
    }
    if(event==='meteor'&&!war.active&&left<=20&&war.forecast){
      const p=project(war.forecast);
      if(nearView(p,view,310)){
        c.save();c.translate(p.x,p.y);forecast(c,time,left,z);c.restore()
      }
    }
    for(const site of war.sites){
      const p=project(site);
      if(!nearView(p,view,245))continue;
      const kind=kinds[site.kind],col=teams[site.owner]||kind.color;
      const hot=mouse&&Math.hypot(site.x-mouse.x,site.y-mouse.y)<=1.25;
      c.save();c.translate(p.x,p.y);
      if(hot&&site.kind==='spring'){
        c.save();c.setLineDash([8,5]);
        oval(c,0,0,5*40*sqrt(2),5*21*sqrt(2),'#80e8ee11','#a1ffeb',1.5/z);c.restore()
      }
      if(pulse){
        const wave=(time*.7)%1;
        c.save();c.globalAlpha=.8*(1-wave);
        oval(c,0,0,wave*195,wave*102,null,kind.color,2.8/z);c.restore()
      }
      ring(c,site,time,col,hot,z);
      buildings[site.kind](c,time,col);
      if(z>=.75||hot||site.contested||site.claim>=0||site.kind==='star'){
        let name=site.name+' · '+state(site,team);
        if(site.kind==='star')name+=' · '+seconds+'秒';
        else if(pulse)name+=' · 双倍';
        else if(event==='pulse'&&left<=20&&site.kind==='altar')name+=' · '+seconds+'秒后灵潮';
        sign(c,name,site.contested?'#ffb575':teams[site.claim]||col,-site.radius*21*sqrt(2)-15/z,z)
      }
      c.restore();
      if(hot)hint=site
    }
    c.restore();return hint
  }
  function tooltip(c,scene,site){
    const {mouse,w,h,top,bottom,team}=scene;
    const info=kinds[site.kind],col=teams[site.owner]||info.color;
    const x=clamp(mouse.x+18,6,w-254);
    const y=clamp(mouse.y+18,top+5,h-bottom-87);
    c.save();c.translate(x,y);
    c.fillStyle='#071c23f4';c.fillRect(0,0,248,81);
    c.strokeStyle=col;c.lineWidth=1;c.strokeRect(.5,.5,247,80);
    c.fillStyle=col;c.fillRect(0,0,3,81);
    c.font='600 14px "Microsoft YaHei",sans-serif';c.textBaseline='middle';c.textAlign='left';
    c.fillText(site.name+(site.name.endsWith(info.name)?'':' · '+info.name)+' · '+state(site,team),14,18,224);
    c.font='13px "Microsoft YaHei",sans-serif';c.fillStyle='#fff3ce';
    c.fillText(info.benefit,14,41,224);
    c.fillStyle='#b9cfc7';c.fillText('派地面战兵驻圈，最多 3 人加速占领',14,63,224);
    c.restore()
  }
  // The radar is drawn in the minimap's backing pixels. No troop information
  // enters this function. Alternate maps can reuse it with their own projection.
  function radar(c,sim,xy){
    const {war,time}=sim;
    if(!war)return;
    const event=war.layout.event,left=war.until-time;
    c.save();c.lineJoin=c.lineCap='round';
    if((war.active||left<=20)&&(event==='tide'||event==='gate')){
      for(const group of crossings(sim)){
        c.beginPath();
        for(const [p,q] of group.rim){c.moveTo(...xy(p));c.lineTo(...xy(q))}
        paint(c,null,ink,4);
        paint(c,null,war.active&&left>20?'#92ffdf':gold,2.6)
      }
    }
    if(event==='meteor'&&war.forecast&&!war.active&&left<=20){
      const [x,y]=xy(war.forecast);
      const r=17+3*cos(time*4);
      oval(c,x,y,r,r,'#351e40bc','#f0abff',2.8);
      star(c,x,y,9,'#fff1af')
    }
    for(const s of war.sites){
      const [x,y]=xy(s),col=teams[s.owner]||kinds[s.kind].color;
      c.save();c.translate(x,y);
      if(s.contested||s.claim>=0){
        const r=14+2*sin(time*5);
        oval(c,0,0,r,r,'#10222c8c',s.contested?gold:teams[s.claim],2.4)
      }
      if(s.kind==='altar'){
        path(c,'M0 -15L14 0L0 15L-14 0Z',ink,ivory,1.5);
        path(c,'M0 -12L11 0L0 12L-11 0Z',col,null);
        path(c,'M0 -6L4 0L0 6L-4 0Z',ink,null)
      }else if(s.kind==='spring'){
        oval(c,0,0,11,11,ink,'#fff2ce',1.3);
        path(c,'M0 -9Q15 8 0 8Q-15 8 0 -9',col,null)
      }else{
        oval(c,0,0,14,14,ink,col,2.2);star(c,0,0,9,ivory)
      }
      c.restore()
    }
    c.restore()
  }
  function guardian(c,x,y,kind){
    c.save();c.translate(x,y);
    if(kind===2)c.scale(1.42,1.42);
    path(c,'M-10 -8L-4 -5L0 -9L4 -5L10 -8L8 2L0 10L-8 2Z',wild[kind],ink,2);
    line(c,ink,2.6,-4,-1,-1,1);line(c,ink,2.6,4,-1,1,1);
    c.restore()
  }
  function strike(c,f,dx,dy){
    const u=clamp(f.age/f.duration,0,1),k=f.kind;
    const x=f.secondary?0:Math.sign(dx)*Math.min(Math.abs(dx)*.65,[38,34,55][k]);
    const y=f.secondary?(f.air?-54:-25):[-34,-52,-73][k];
    const end=dy-(f.targetAir?52:22);
    c.save();c.lineJoin=c.lineCap='round';
    if(k===0){
      const bx=x+(dx-x)*u,by=y+(end-y)*u;
      line(c,'#b9ffad99',4,x,y,bx,by);
      glow(c,bx,by,19,wild[k]);star(c,bx,by,8,ivory);
      c.save();c.globalAlpha*=sin(u*PI);
      for(let i=0;i<8;i++){
        const a=i*T/8;
        const xx=dx+cos(a)*46*u,yy=dy+sin(a)*22*u;
        line(c,'#173926',4,dx,dy,xx+4,yy+6,xx,yy);
        line(c,wild[k],2,dx,dy,xx+4,yy+6,xx,yy);
        oval(c,xx,yy-16*sin(u*PI),3,3,'#ffc763')
      }
      c.restore()
    }else if(k===1){
      for(let i=6;i>=0;i--){
        const t=u-i*.048;
        if(t<0)continue;
        const xx=x+(dx-x)*t,yy=y+(end-y)*t-sin(t*PI)*15+sin(i+u*9)*3;
        const r=10-i;
        glow(c,xx,yy,r*2.2,'#ff6330');
        oval(c,xx,yy,r,r*.76,i<2?'#fff7b7':'#ffb834b3')
      }
    }else{
      c.globalAlpha*=sqrt(sin(PI*u))*(f.secondary ? .68 : 1);
      const beam=[x,y];
      for(let i=1;i<8;i++)
        beam.push(x+(dx-x)*i/8+sin(i*9+u*12)*8,y+(end-y)*i/8+cos(i*6+u*20)*7);
      beam.push(dx,end);
      line(c,'#197bd8ad',9,...beam);line(c,wild[k],4,...beam);line(c,'#f2ffff',1.7,...beam);
      glow(c,x,y,20,wild[k]);glow(c,dx,end,18,wild[k]);star(c,dx,end,9,ivory)
    }
    c.restore()
  }
  function fort(c,t,z,focus){
    if(focus){
      c.save();c.setLineDash([8/z,7/z]);
      oval(c,0,0,7*40*sqrt(2),7*21*sqrt(2),'#ffe79f15',gold,1.5/z);c.restore()
    }
    const r=121+2*sin(t*3);
    c.beginPath();c.ellipse(0,-5,r,136,0,PI,T);
    c.ellipse(0,-5,r,58,0,0,PI);c.closePath();
    paint(c,'#ffe1a224','#ffefa7ad',2.2);
    oval(c,0,-5,r,58,null,ivory,2.4);
    for(let i=0;i<7;i++){
      const a=t*.44+i*T/7,x=cos(a)*r;
      star(c,x,sin(a)*58-5,5+2*sin(t*4+i),ivory)
    }
  }
  globalThis.WarPaint={field,tooltip,radar,guardian,strike,fort};
})();
