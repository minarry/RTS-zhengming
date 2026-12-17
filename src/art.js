// All sprites are drawn in local screen coordinates, origin at the ground contact.
// Scenery, architecture and troop poses share an ink outline and a NW key light.
(() => {
  'use strict';
  const ink = '#19232c', soot = '#33202a', gold = '#e9ab45', light = '#fff0a4';
  let c;
  const cache = new Map();
  const paths = new Map();
  function paint(fill, stroke, width = 1, path) {
    if (fill) {
      c.fillStyle = fill;
      if (path) c.fill(path); else c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      if (path) c.stroke(path); else c.stroke();
    }
  }
  function path(d, fill, stroke = ink, width = 1) {
    // Some poses contain time-dependent coordinates. Bound the path cache.
    let shape=paths.get(d);
    if(!shape){
      shape=new Path2D(d);
      if(paths.size<2048)paths.set(d,shape);
    }
    paint(fill, stroke, width, shape);
  }
  function line(stroke, width, ...pts) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    paint(null, stroke, width);
  }
  function poly(fill, stroke, ...pts) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    paint(fill, stroke);
  }
  function oval(x, y, w, h, fill, stroke, width) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    paint(fill, stroke, width);
  }
  function at(x, y, sx, sy, draw, angle = 0) {
    c.save();
    c.translate(x, y);
    if (angle) c.rotate(angle);
    c.scale(sx, sy);
    draw();
    c.restore();
  }
  function mirror(draw) {
    draw(1);
    at(0, 0, -1, 1, () => draw(-1));
  }
  function fade(x1, y1, x2, y2, ...colors) {
    const g = c.createLinearGradient(x1, y1, x2, y2);
    colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col));
    return g;
  }
  function glow(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    oval(x, y, r, r, g);
  }
  function glint(x, y, size, color = '#fffdd1') {
    at(x, y, size, size, () => path('M0 -1.4 Q.05 -.1 1.05 0 Q.06 .1 0 1.4 Q-.08 .1 -1.05 0 Q-.05 -.1 0 -1.4', color, null));
  }
  function shade(w, h) {
    oval(w*.27,3,w*1.12,h*1.05,'#11233127');
    oval(w * .14, 1, w * 1.08, h, '#122e3236');
    oval(1, 0, w * .9, h * .78, '#15232859');
    oval(0,0,w*.61,h*.54,'#09192752');
  }
  // Cache only finite poses, never the simulation clock or object IDs.
  function sprite(key, w, top, foot, draw, density = 2) {
    if (typeof document === 'undefined' && typeof OffscreenCanvas === 'undefined') {
      draw();
      return;
    }
    let buf = cache.get(key);
    if (!buf) {
      const width = w * density * 2, height = (top + foot) * density;
      if (typeof OffscreenCanvas === 'function') buf = new OffscreenCanvas(width, height);
      else {
        buf = document.createElement('canvas');
        buf.width = width;
        buf.height = height;
      }
      const dest = c;
      c = buf.getContext('2d');
      c.scale(density, density);
      c.translate(w, top);
      c.lineJoin = c.lineCap = 'round';
      try { draw(); } finally { c = dest; }
      cache.set(key, buf);
    }
    c.drawImage(buf, -w, -top, w * 2, top + foot);
  }

  // A common resource is always the same color irrespective of the two clans.
  const gems = [
    ['#fff4a1', '#ffcb31', '#ce741f', '#88411e'],
    ['#caec8b', '#78bd5c', '#368356', '#193f39'],
    ['#ffd6fc', '#e18af8', '#9056d8', '#513589'],
    ['#d4fffc', '#66ffed', '#049bb5', '#13506a'],
    ['#fff6ae', '#ff8052', '#be331e', '#831e29'],
    ['#b8ecff', '#55baff', '#3d5bad', '#202659']
  ];
  function shard(x, y, w, h, idx, angle = 0) {
    const [a,b,d,e] = gems[idx];
    at(x, y, w*.1, h*.01, () => {
      path('M-10 -18L-7 -74L1 -100L9 -80L10 -14L2 0Z', b, null);
      path('M-10 -18L-7 -74L-1 -66L0 -3Z', d, null);
      path('M1 -100L9 -80L6 -72L-1 -66L-7 -74Z', a, null);
      path('M1 -100L9 -80L6 -72Z M5 -71L10 -17L10 -14L2 0Z', d, null);
      path('M6 -72L10 -14L2 0Z', e, null);
      path('M-7 -74L-1 -66L0 -13L-3 -62Z', a, null);
    }, angle);
    const v = Math.cos(angle), q = Math.sin(angle);
    c.save(); c.translate(x, y); c.transform(v, q, -q, v, 0, 0);
    poly(null, '#352232bd', -w,-.18*h, -.7*w,-.74*h, w/10,-h, .9*w,-.8*h, w,-.14*h, w/5,0);
    c.restore();
  }
  function boulder(x, y, s) {
    at(x, y, s, s, () => {
      path('M-17 -5L-13 -17L-3 -22L10 -18L17 -7L12 -1L-5 2L-15 0Z', '#505965');
      path('M-17 -5L-13 -17L-1 -11L-6 0L-15 -1Z', '#80838a', null);
      path('M-12 -17L-3 -21L10 -18L4 -13L-1 -11Z', '#b6b4a8', null);
      path('M9 -17L16 -7L11 -2L3 0Z', '#354351', null);
      line('#ebddbf', 1.1, -14,-12, -12,-17, -5,-20);
    });
  }
  const {sin,cos,PI}=Math;
  function nugget(x,y,s,a=0){
    at(x,y,s,s,()=>{
      path('M-10 -2L-8 -13L0 -17L8 -13L11 -5L4 1L-4 2Z','#e7861b','#542e24',1.6);
      path('M-9 -3L-7 -12L1 -16L7 -12L0 -6L-3 0Z','#ffcc24',null);
      path('M-7 -12L1 -16L7 -12L-2 -10Z M-7 -11L-2 -9L-5 -5Z','#fff9b0',null);
      path('M7 -12L10 -6L5 -1L3 -5Z','#a84d1a',null);
      line('#fff6b2',1,-7,-11,-2,-10,0,-5,8,-11);
    },a);
  }
  function mine(level){
    shade(38,14);
    oval(0,-1,39,13,'#764b2ec9');
    oval(1,0,34,11,'#a16943');
    boulder(-11,-7,1.51);boulder(11,-9,1.37);
    path('M-29 -14L-18 -35L-8 -31L-3 -45L21 -32L26 -10Z','#46424b',ink,1.8);
    path('M-26 -15L-18 -34L-10 -27L-1 -41L2 -23L-18 -15Z','#a29173',null);
    line('#ffbf35',2,-25,-19,-17,-26,-8,-21,5,-32,21,-22,24,-17);
    glow(0,-29,43,'#ffad315c');
    if(level===2){
      nugget(-14,-33,1.15,-.45);
      nugget(15,-33,1.13,.55);
      nugget(-1,-37,1.53,.19);
    }
    if(level>0){nugget(-24,-19,.93,-.69);nugget(21,-20,1.04,.57)}
    nugget(-7,-23,1.14,-.15);nugget(8,-23,1.02,.25);
    // The adit and cart rails remain at ground level as ore is removed.
    path('M-17 3L-13 -21H13L17 3Z',fade(0,-18,0,4,'#24182a','#5d3526','#ff9f14'),soot,2);
    mirror(()=>{
      line('#412734',7,13,-21,17,3);
      line('#ae5b2c',4,13,-21,17,3);
      line('#ffc76a',1.6,12,-19,15,-3);
      line('#4c3330',4,5,-3,10,11);
      line('#ccae7e',1.4,5,-3,10,11);
      boulder(27,3,.77);boulder(21,7,.51);
      nugget(29,4,.62,.25);nugget(19,8,.49,-.15);
    });
    path('M-20 -24H20L18 -17L-19 -16Z','#9f522b','#432730',1.8);
    line('#ffc358',1.6,-18,-23,17,-23);
    for(const x of [-14,14])oval(x,-20,1.8,1.8,'#f9d37c',soot,1);
    path('M-7 -20L0 -26L7 -20L0 -14Z','#ffcb29',soot,1.4);
    line('#fff5b3',1.2,-4,-20,0,-23,4,-20);
    line('#5d3927',2,-7,3,7,3);line('#513324',2,-9,8,9,8);
    for(const [x,y] of [[-36,0],[-13,10],[13,12],[36,4]])nugget(x,y,.27,x);
  }
  function sacredTrunk(){
    shade(37,14);
    path('M-36 2L-27 -5L-14 -9L11 -10L30 -5L36 1L23 10L7 13L-16 10L-28 8Z','#484c36','#243d34',1.3);
    path('M-36 1L-25 -6L-7 -9L16 -8L35 0L20 7L3 10L-14 6L-26 7Z','#62843e',null);
    oval(0,1,32,10,'#1c503add');
    path('M-31 4L-14 -2Q-2 -12 -12 -21L-24 -34L-13 -30L-3 -24Q-9 -39 -1 -49L8 -49Q0 -34 5 -28L23 -42L18 -28L8 -19Q2 -7 31 1L20 5L9 0L15 9L4 7L-1 1L-16 10L-12 2Z',fade(-18,-19,13,-12,'#f1ac51','#9c5029','#522e2d'),soot,1.8);
    path('M-21 4Q3 -5 -6 -19Q-1 -18 1 -13Q8 -19 19 -34L7 -17L2 -8L-9 -1Z M-7 -27Q-10 -38 -1 -45L-4 -31Z','#ffca69',null);
    line('#65372d',1.8,-13,1,0,-7,3,-16,11,-25);
    line('#ffe39b',1.4,15,-2,6,-8,9,-17);
    mirror(()=>{
      for(let i=0;i<4;i++)at(14+5*i,5-i%2*3,.57,.55,()=>{
        path('M0 1Q-4 -9 4 -16Q8 -5 0 1Z',i%2?'#77c140':'#b5df4e','#24503c',1.2);
      },.29*i);
      oval(14,6,2.1,1.9,'#fff1b8');
    });
    path('M-10 -19Q1 -13 12 -22L11 -15Q3 -10 -9 -13Z','#cf2a2e','#612232',1.3);
    line('#ffd981',1.2,-9,-15,0,-14,10,-18);
    path('M-5 -15L0 -19L5 -15L0 -8Z','#ffcb45','#8d391c',1.2);
    oval(0,-15,1.7,1.7,'#fffbd1');
  }
  function crown(level){
    const pad=(x,y,s,lit)=>at(x,y,s,s,()=>{
      const high=lit?'#cefa68':'#87e457';
      path('M-23 -1Q-18 -5 -19 -9Q-13 -18 -7 -14Q0 -23 10 -14Q18 -14 19 -5L24 -2L20 1L15 1Q12 7 4 4Q-2 9 -10 4Q-18 5 -19 0Z',fade(0,-17,2,6,high,lit?'#4fac4d':'#398453','#125542','#0e393a'),'#0f4236',1.7);
      path('M-20 -4L-16 -10L-11 -10L-8 -14L-4 -12L1 -17L9 -13L12 -14L17 -8L11 -8L10 -4L2 -6L-5 -2L-9 -5L-14 -2Z',lit?'#93df45':'#57bb4f',null);
      path('M-18 -6L-12 -12L-7 -10L-2 -16L6 -16L11 -11L5 -12L2 -9L-1 -11L-6 -7L-10 -8L-13 -5Z M9 -6L14 -10L18 -6L13 -7Z',high,null);
      for(let j=0;j<5;j++)at(-12+j*6,-6+sin(x+j*2.9)*3,1,1,()=>{
        path('M-3 0Q0 -3 3 0Q-1 2 -3 0Z',j%2?'#b1ef66':'#efff9f',null);
      },.6*cos(y+j));
    });
    if(level>0){pad(-19,-34,.96,false);pad(19,-34,1.02,false)}
    pad(0,-28,.79,false);
    if(level===2){pad(-17,-47,.91,true);pad(16,-45,.96,true)}
    pad(1,-44-5*level,.95+.07*level,true);
    pad(-5,-37,.86,true);
    for(let i=-level;i<=level;i++){
      const x=i*14,y=-28-8*(i*i%3);
      line('#f5d272',1.1,x,y-7,x,y+2);
      glow(x,y,8,'#efff58ab');
      oval(x,y+1,2.8,3.8,'#f9ce43','#6c6229',.8);
      oval(x-.7,y,1.4,2,'#fffada');
    }
  }
  function leyBase(){
    shade(35,14);
    oval(0,0,35,13,'#302545','#201b31',2);
    oval(0,-3,33,12,'#765e93','#ffc96c',1.7);
    oval(0,-4,28,10,'#262449','#352c52',2);
    oval(0,-4,20,7,'#8e5cf4','#e7afff',1.5);
    for(let i=0;i<10;i++){
      const a=i*PI/5;
      at(29*cos(a),-4+11*sin(a),.92,.95,()=>{
        path('M-6 -2L0 -6L6 -2L5 4L0 6L-6 3Z','#574572','#261c43',1.4);
        path('M-6 -2L0 -6L6 -2L0 0Z','#b9b3e4',null);
        line('#f9cf7c',1.3,-5,0,0,2,4,0);
      });
    }
    for(const side of [-1,1])shard(26*side,0,5,23,2,.29*side);
  }
  function amethyst(){
    glow(0,0,37,'#dc76ffab');
    path('M0 -25L14 -5L9 10L0 24L-12 8L-14 -6Z',fade(-13,-9,11,3,'#fff2ff','#de8eff','#9743f2','#481b97'),'#361952',1.7);
    path('M-14 -6L0 -25L-5 -4L0 20L-10 7Z','#df99ff',null);
    path('M-14 -6L0 -25L-5 -4Z M0 -25L11 -7L4 -10Z','#fff8ff',null);
    path('M-5 -4L4 -10L10 4L0 24Z','#832ada',null);
    path('M13 -5L10 9L0 24L9 2Z','#39158a',null);
    path('M-3 -3L2 -13L6 2L0 14Z','#ffceff',null);
    path('M-1 -2L2 -10L3 1L0 8Z','#ffffff',null);
    line('#fff4fe',1.3,-10,5,-5,-4,4,-10,12,-6);
  }
  function drawNode(e,t){
    const k=e.kind,frac=e.capacity?e.amount/e.capacity:1;
    const level=frac>.6?2:frac>.25?1:0;
    if(k===0){
      sprite('ore'+level,50,77,19,()=>mine(level));
      const h=level===2?54:34;
      const shine=.5+.5*sin(t*2.7);
      glint(-4,-h,1+5*shine**4);
      glint(22,-23,3.8*(1-shine));
      const u=(t*.35)%1;
      if(u<.25)glint(-26+u*180,-20,4*sin(u*PI*4),'#fffed1');
    }else if(k===1){
      sprite('roots',48,60,18,sacredTrunk);
      at(-7,-16,1,1,()=>{
        path('M1 0Q-12 -7 -23 -2L-32 -6L-29 0L-36 3Q-21 9 -12 4L-1 6Z','#e23e32','#712637',1.2);
        line('#ffd574',1.1,0,2,-13,0,-23,3,-30,2);
      },.11*sin(3.4*t));
      at(0,-17,1,1,()=>sprite('crown'+level,49,62,11,()=>at(0,17,1,1,()=>crown(level))),.048*sin(1.7*t));
      for(let j=0;j<level+2;j++){
        const a=t*1.62+j*2.3;
        const x=34*sin(a),y=-30-15*cos(a*1.32);
        glow(x,y,6,'#e3ff4b9c');glint(x,y,2.2+.85*sin(t*3+j),'#fffec5');
      }
    }else{
      sprite('ley-ring',43,36,19,leyBase);
      const high=-34+3.1*sin(t*2.13),s=.66+.17*level;
      glow(0,-9,26,'#cf6dff82');
      path('M-12 -4L-5 -31H5L12 -4Z',fade(0,-31,0,-3,'#e0a0ff00','#d979ff91','#f9e0ffad'),null);
      oval(0,-5,12+4*sin(t*2),4+sin(t*2),null,'#fff5ff',1.3);
      for(let i=0;i<6;i++){
        const a=.88*t+i*PI/3;
        oval(19*cos(a),-4+6*sin(a),2.1,1.25,'#ffdb84');
      }
      const orbit=front=>{
        for(let i=0;i<level+1;i++){
          const a=t*1.42+2*PI*i/(level+1);
          if((sin(a)>0)!==front)continue;
          const x=23*cos(a),y=high+9*sin(a)-.21*x;
          at(x,y,.53,.72,()=>path('M0 -10L6 0L0 9L-6 0Z','#b46bff','#ffeac2',1.8),a*.74);
          glint(x,y,2.5);
        }
      };
      at(0,high,1,1,()=>{
        c.beginPath();c.ellipse(0,0,24,8,0,PI,2*PI);
        c.lineWidth=1.3;c.strokeStyle='#ffdfa8ae';c.stroke();
      },-.21);
      orbit(false);
      at(0,high,s,s,()=>sprite('heart',38,38,38,amethyst),.065*sin(t));
      at(0,high,1,1,()=>{
        c.beginPath();c.ellipse(0,0,24,8,0,0,PI);
        c.lineWidth=1.6;c.strokeStyle='#fff2b3';c.stroke();
      },-.21);
      orbit(true);
      glint(-4,high-15*s,4+1.5*cos(t*3));
    }
  }
  // The bundle on a worker matches the fragments that just left the deposit.
  function cargo(kind){
    if(kind===0)nugget(0,4,.64);
    else if(kind===1){
      path('M0 4Q-10 0 -7 -9Q0 -9 0 -2Q3 -12 10 -10Q10 -1 0 4Z','#7ada57','#143e33',1.4);
      line('#eff989',1.3,-5,-6,0,3,6,-7);
    }else{
      path('M0 -10L6 -2L0 6L-6 -2Z','#d480ff','#492464',1.5);
      path('M0 -9L1 -1L-5 -2Z','#fff1ff',null);
    }
  }
  function harvest(ctx,f,dx,dy){
    c=ctx;
    const k=f.kind,u=f.age/f.duration,y0=[-20,-28,-33][k];
    const col=Terrain.resourceColors[k];
    c.save();
    c.lineJoin=c.lineCap='round';
    for(let i=0;i<(f.empty?11:5);i++){
      const a=i*2.4+f.target;
      const x=cos(a)*u*36,y=y0*(1-u)-sin(u*PI)*(8+i%4*5)+8*sin(a)*u;
      at(x,y,1-u*.71,1-u*.71,()=>{
        c.globalAlpha*=1-u*u;
        if(k===1)path('M0 -6Q7 -2 0 6Q-5 -1 0 -6Z',col,'#376939',.8);
        else if(k===0)nugget(0,1,.28);
        else path('M0 -5L3 0L0 5L-3 0Z',col,'#7f38af',1);
      },a+u*4);
    }
    if(f.empty){
      c.globalAlpha*=1-u;
      oval(0,0,12+26*u,5+10*u,null,col,2.1);
    }
    c.globalAlpha*=Math.min(1,(1-u)*4);
    const end=Math.min(1,u*1.3);
    for(let i=4;i>=0;i--){
      const p=Math.max(0,end-i*.052),x=dx*p,y=y0*(1-p)+(dy-23)*p-26*sin(p*PI);
      if(i)oval(x,y,3-i*.49,3-i*.49,col+'cf');
      else at(x,y,.88,.88,()=>cargo(k),sin(u*PI)*.32);
    }
    glint(dx*end,y0*(1-end)+(dy-23)*end-26*sin(end*PI),4*(1-u),'#fffed4');
    c.restore();
  }


  // Teams are identified by bright banners and scarves. Clan colors stay fixed.
  const teams = [
    {hi:'#bbfff5', col:'#4de4cf', mid:'#109a98', dark:'#125561'},
    {hi:'#ffddb8', col:'#fa634a', mid:'#c6352c', dark:'#772137'}
  ];

  // Clock, origin, team, effects and cache are shared. Silhouettes belong to each realm.
  const entries=[];
  const bounds={base:[105,150,40],house:[54,82,20],barracks:[82,103,32],temple:[76,124,29],
    roost:[76,124,29],relic:[78,142,29],tower:[55,127,20],worker:[22,46,5],melee:[29,58,7],
    ranged:[29,58,7],mage:[29,58,7],heavy:[39,68,8],vanguard:[39,68,8],sage:[41,75,8],
    station:[50,108,23],depot:[72,101,32],forge:[80,144,36],shrine:[84,138,36],warden:[40,76,12],titan:[56,109,12],
    seeker:[40,76,12],avatar:[62,99,12],flyer:[54,97,-18],node:[41,74,15]};
  function extent(type,air=false,hero=false){
    if(hero&&Art.heroes)return Art.heroes.extent(type,air);
    if(air&&type==='seeker')return [40,104,-16];
    if(air&&type==='avatar')return [68,127,-12];
    return bounds[type];
  }
  function register(id,artists){entries[id]=artists}
  // All four landmarks share the one-cell stone plinth and a team ribbon.
  // Keep the silhouette readable even at the small construction-button scale.
  function station(e,rig,team,race){
    const metal=['#d9a758','#cb834a','#75c9c1','#a58bc3'][race];
    const dark=['#394453','#4d2e32','#225568','#453659'][race];
    const bright=['#ffe49c','#ff9951','#99fff2','#edb3ff'][race];
    rig.part(0,'bed',()=>{
      path('M-39 -5L0 -23L39 -5V3L0 21L-39 3Z',dark,ink,2.6);
      path('M-39 -5L0 -23L39 -5L0 13Z',fade(-32,-9,32,6,metal,dark),ink,2);
      path('M-27 -4L0 -16L27 -4L0 8Z',dark,bright,1.4);
      line(team.col,3,-33,1,0,16,33,1);
      line(ink,1.8,0,13,0,20);
    });
    rig.wings(.16,()=>{
      path('M15 0L21 -25L28 -24L32 0L22 5Z',dark,ink,2);
      path('M18 -19L23 -31L31 -20L26 -15Z',metal,ink,2);
      line(team.col,3,22,-13,24,-3);
    });
    if(race===0){
      rig.part(.28,'raise',()=>{
        path('M-21 -1L-17 -44H16L21 -1L0 7Z',fade(-17,-9,16,-12,'#943e2b','#622936'),ink,2);
        mirror(()=>{
          line(gold,3,12,1,11,-37);
          line(ink,5,0,-7,29,-54);line(metal,2,0,-7,29,-54);
          path('M25 -48L27 -60L36 -67L34 -54Z',light,ink,1.8);
        });
        path('M-34 -49Q-20 -43 0 -60Q22 -43 34 -49L22 -35L0 -31L-22 -35Z',dark,ink,2.4);
        line(light,2,-29,-45,-20,-40,0,-37,20,-40,29,-45);
        line(ink,6,-7,-41,-7,-97);line(gold,2.6,-7,-41,-7,-97);
        path('M-12 -94L-7 -104L-2 -94L-7 -91Z',light);
        path('M0 -29L10 -19L0 -9L-10 -19Z',team.mid,light,2);
        line(light,2,0,-24,0,-14,-4,-18,4,-18);
      });
      rig.live(.63,'fold',()=>{
        path('M-6 -91Q8 -98 18 -89L36 -86L24 -77L34 -65Q20 -65 14 -70Q5 -75 -6 -68Z',team.mid,ink,2);
        line(light,2,-5,-89,9,-91,20,-85,30,-84);
        path('M0 -83L7 -88L16 -81L8 -74Z',team.hi,light);
        line(dark,2,2,-82,13,-81);
      },{cx:-6,cy:-89,a:rig.wave*.085,sy:1+rig.wave*.06});
    }else if(race===1){
      rig.part(.26,'raise',()=>{
        mirror(()=>{
          path('M7 -9C27 -17 40 -36 38 -67Q49 -49 39 -24L29 -5Z',fade(35,-61,17,-10,'#fff6ce','#bc7343'),ink,2.6);
          line(ink,7,15,1,8,-47);line('#b74729',3,15,1,8,-47);
        });
        oval(0,-44,29,31,'#a82c21',ink,3);
        oval(0,-48,29,28,'#eac070',ink,2.4);
        oval(0,-48,24,23,fade(-15,-66,9,-29,'#fff4bc','#da7739'),dark,2);
        for(let i=0;i<12;i++)oval(26*Math.cos(i*.524),-48+25*Math.sin(i*.524),1.8,1.8,dark);
        path('M-16 -61L-6 -56L0 -61L6 -56L16 -61L12 -46L0 -33L-12 -46Z','#a43522',dark,1.8);
        mirror(()=>line(light,3,5,-47,10,-51));
        path('M-10 -13L0 -18L10 -13L7 4L0 -1L-7 4Z',team.col,ink,1.7);
      });
      for(const f of [-1,1])rig.live(.66,'swing',()=>{
        line(ink,6,27*f,-5,22*f,-42);line(gold,2.3,27*f,-5,22*f,-42);
        oval(22*f,-42,6,6,team.mid,ink,2);
        oval(21*f,-44,3,2,team.hi);
      },{cx:27*f,cy:-5,a:f*.2+.34*rig.wave});
    }else if(race===2){
      rig.part(.29,'grow',()=>{
        mirror(()=>{
          path('M2 0Q43 -28 27 -66Q28 -42 7 -35L-1 -7Z',fade(-3,-24,31,-42,'#297080','#c5fff0'),ink,2.1);
          line('#fffccb',2,7,-10,20,-26,26,-39);
        });
        oval(0,-14,16,6,dark,metal,2);
        path('M0 -6L-10 -14L0 -37L10 -14Z',team.col,ink,2);
        line(team.hi,2,0,-30,0,-11);
      });
      rig.live(.56,'lock',()=>{
        glow(0,-58,33,'#66ffebaa');
        oval(0,-58,23,26,null,'#7ef5ef',1.8);
        path('M0 -91L5 -80L0 -73L-5 -80ZM0 -25L-5 -36L0 -43L5 -36Z',light,ink,1.8);
        for(const side of [-1,1]){
          oval(23*side,-58,6,6,side>0?'#fff8b8':team.col,ink,1.8);
          glint(22*side,-59,4);
        }
      },{cy:-58,a:rig.t*.84});
      rig.live(.75,'grow',()=>{
        path('M0 -79L12 -58L0 -38L-12 -58Z',fade(-9,-76,6,-39,'#ffffdb','#42fbee','#4371e1'),ink,2);
        line('#e7ffff',1.8,0,-77,-3,-58,0,-41);glint(-2,-62,6);
      },{cy:-58,y:rig.wave*3});
    }else{
      rig.part(.29,'raise',()=>{
        path('M-16 -4L-12 -60L0 -75L12 -60L16 -4L0 3Z',fade(-15,-15,18,-22,'#827093','#352740'),ink,2);
        path('M-31 -56Q-16 -56 0 -86Q15 -56 31 -56L18 -44L0 -48L-18 -44Z',dark,ink,2.5);
        line(metal,2,-27,-54,-16,-50,0,-54,16,-50,27,-54);
        path('M0 -48L11 -37L7 -12L0 -7L-7 -12L-11 -37Z',team.dark,metal,1.8);
        line(team.hi,2,-5,-32,5,-32,0,-36,0,-15,-5,-20,5,-20);
        glint(0,-66,6,bright);
      });
      for(const f of [-1,1])rig.live(.58,'swing',()=>{
        line(metal,2,f*24,-51,f*24,-37);
        oval(f*24,-29,9,12,'#411937',ink,2.4);
        oval(f*24,-30,7,10,fade(0,-38,0,-21,'#ffebaf','#ff7596','#b12554'),gold,1);
        line(ink,3,f*30,-39,f*18,-39);line(ink,3,f*29,-20,f*19,-20);
        line(gold,2,f*24,-19,f*24,-10);glow(f*24,-29,14,'#ff98686b');
      },{cx:f*24,cy:-51,a:rig.wave*.18});
      rig.live(.75,'grow',()=>{
        glow(0,-82,22,'#ed86ffb9');
        path('M0 -71Q-16 -76 -3 -91L-2 -86Q5 -90 4 -101Q18 -76 0 -71Z','#ffbcff',ink,1.6);
        glint(0,-80,7,'#fffcd6');
      },{cy:-71,sy:1+.13*rig.wave});
    }
  }

  function drawBuilding(e,t,team,race) {
    const [w,,d]=bounds[e.type];
    shade(w*.84,d*.8);
    const rig=new Art.architecture.Rig(e,t);
    if(e.type==='station')station(e,rig,team,race);
    else {
      rig.live(.67,'grow',()=>Art.details.landmark(e,rig.t,team,rig),{cy:-38});
      entries[race].building(e,rig.t,team,rig);
      rig.live(.85,'fold',()=>Art.details.facade(e,rig.t,team));
    }
    if(rig.p<1)rig.scaffold();
    else rig.settle();
    if(e.progress===1&&e.hp<e.maxHp*.42&&race<2){
      for(let i=0;i<3;i++){
        const v=(t*1.18+i*.333)%1;
        oval(Math.sin(v*9)*3+17,-24-v*34,2+6*v,2+5*v,'#2f293c68');
      }
    }
  }
  function drawUnit(e,t,team,race,now){
    const step=e.moving?Math.sin(now*13):0, bob=Math.sin(now*3.5);
    const elapsed=t-(e.lastStrike??-10);
    const swing=elapsed>=0&&elapsed<.38?Math.sin(Math.PI*Math.pow(elapsed/.38,.57)):0;
    const work=!e.moving&&['gather','build'].includes(e.order?.type)?(.5+.5*Math.sin(now*9)):0;
    const [w]=extent(e.type,e.air,e.hero),y=e.air?-50:0;
    if(!e.portrait)shade(w*.62,w*.19);
    if(e.slowTime>0){
      oval(0,y-2,19,6,'#95b8ff28','#a3cff6',1.4);
      for(let i=0;i<5;i++)shard(18*Math.sin(i*1.26+now),y+6*Math.cos(i*1.26+now),2,7,5)
    }
    const off=e.air?2.6*bob:-Math.abs(step)*2;
    at(0,off,e.face||1,1,()=>{
      if(e.hero&&Art.heroes){
        Art.heroes.draw(e,t,now,team,{step,swing,work,bob});
      }else{
        Art.details.mantle(e,now,team,swing);
        entries[race].unit(e,now,team,{step,swing,work,bob});
        Art.details.finish(e,now,swing,work);
      }
      if(e.type==='worker'&&e.carry>0)at(-15,-23+1.4*step,1,1,()=>cargo(e.kind),-.35);
    });
    Art.details.ailments(e,now,y,w);
    if(!e.portrait&&(e.air||!e.hero))path('M-4 3L0 7L4 3L0 2Z',team.col,team.dark,1);
  }
  function buffs(e,t) {
    // Guard is a pair of translucent jade shields. Fury sends embers up the cape.
    const scale = e.type==='heavy' ? 1.15 : 1;
    at(0,e.air?-45:-22*scale,(e.face||1)*scale,scale,()=>{
      if(e.guardTime>0){
        c.save();
        c.globalAlpha *= Math.min(1,e.guardTime*2)*(.72+.19*Math.cos(t*5));
        const offset=1.3*Math.sin(t*4);
        mirror(()=>{
          at(18+offset,0,1,1,()=>{
            path('M-4 -13L3 -17L8 -8L6 5L-2 13L-5 2Z','#60f5ec36','#99fef9',1.15);
            path('M3 -17L8 -8L6 5L3 8L5 -7Z','#d0fffd',null);
            path('M1 -10L4 -5L0 4L-2 -3Z','#73f5fa',null);
          });
        });
        c.restore();
      }
      if(e.furyTime>0){
        c.save();
        c.globalAlpha *= Math.min(1,e.furyTime*2);
        for(let i=0;i<5;i++){
          const v=(t*1.25+i*.2)%1;
          const x=(i%2?1:-1)*(13+6*Math.sin(i*3+v*4.5));
          const size=Math.sin(v*Math.PI);
          at(x,18-v*38,size,size,()=>{
            path('M0 1L-2 -3L1 -10L2 -3Z','#ff8b28','#db441f',.7);
            line('#fff189',1.55,0,-1,0,-5);
          });
        }
        c.restore();
      }
    });
  }
  function draw(ctx,e,t=0,selected=false) {
    c=ctx;
    c.save();
    c.lineJoin=c.lineCap='round';
    try {
      const race=e.race??0, team=teams[e.team]||teams[0];
      const now=t+(e.id||0)*.813;
      if(e.type==='node') drawNode(e,now);
      else if(e.building || ['base','house','barracks','tower','temple','roost','relic','forge','shrine','depot','station'].includes(e.type)) drawBuilding(e,t,team,race);
      else {
        if(e.hero) {
          glow(0,e.air?-42:-14,34,'#ffc14977');
          for(let i=0;i<4;i++) {
            const a=i*Math.PI*.5+now*1.8;
            glint(23*Math.cos(a),-15+6*Math.sin(a)-(e.air?38:0),2.5);
          }
        }
        drawUnit(e,t,team,race,now);
        if(e.guardTime>0 || e.furyTime>0) buffs(e,now);
        if(e.hero) {
          const y=-extent(e.type,e.air,true)[1]-5;
          at(0,y+Math.sin(now*2),1,1,()=>{
            path('M-8 -6L-4 -3L0 -9L4 -3L8 -6L6 1H-6Z',gold,soot,1.2);
            line(light,1.6,-5,-1,5,-1);
            glint(0,-6,2.6);
          });
        }
      }
    } finally { c.restore(); }
  }
  globalThis.Art={draw,register,bounds,extent,harvest,brush:{get ctx(){return c},path,line,poly,oval,at,mirror,fade,glow,glint,shade,sprite,shard,ink,soot,gold,light}};
})();

