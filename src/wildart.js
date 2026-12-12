// Mountain, flame and tide. Local origin is the ground contact, in scene pixels.
(() => {
  'use strict';
  const {sin,cos,PI}=Math;
  const tau=PI*2, size=[[55,74,11],[66,106,10],[79,121,16]];
  const ink='#131e2c',gold='#ffc461',honey='#ce742f',sun='#fff3ad',ivory='#fffde0';
  const jade='#26b586',pine='#126056',basalt='#204650',mint='#aaffb8';
  const dark='#431e38',ember='#d5243c',flame='#ff662e',coral='#ffac4b';
  const blue='#295cbb',midnight='#172e6b',sky='#73caff',ice='#91fff5',foam='#e4ffff';
  const paths=new Map(),panels=new Map();
  let c;
  function path(d,fill,stroke=ink,w=1.65) {
    let p=paths.get(d);
    if(!p){p=new Path2D(d);paths.set(d,p)}
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}
  }
  function line(col,w,...points) {
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.strokeStyle=col;c.lineWidth=w;c.stroke();
  }
  function eye(x,y,rx,ry,col,border,w=1.5,angle=0) {
    c.beginPath();c.ellipse(x,y,rx,ry,angle,0,tau);
    if(col){c.fillStyle=col;c.fill()}
    if(border){c.strokeStyle=border;c.lineWidth=w;c.stroke()}
  }
  function at(x,y,a,fn,sx=1,sy=sx) {
    c.save();c.translate(x,y);if(a)c.rotate(a);if(sx!==1||sy!==1)c.scale(sx,sy);
    fn();c.restore();
  }
  function fade(x,y,r,b,...col){
    const g=c.createLinearGradient(x,y,r,b);
    col.forEach((v,i)=>g.addColorStop(i/(col.length-1),v));return g;
  }
  function glow(x,y,r,col,opacity=.48) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(1,col+'00');
    c.save();c.globalAlpha*=opacity;eye(x,y,r,r,g);c.restore();
  }
  function star(x,y,r,col=ivory) {
    at(x,y,.15,()=>path('M0 -1.42Q.14 -.07 1 0Q.13 .08 0 1.42Q-.14 .08 -1 0Q-.12 -.09 0 -1.42Z',col,null),r);
  }
  // Only rigid painted pieces use the offscreen cache. Hinges, whiskers and
  // spines follow the current pose, with no cache keys derived from time.
  function panel(key,w,h,fn) {
    if(typeof OffscreenCanvas==='undefined'&&typeof document==='undefined')return fn();
    let sheet=panels.get(key);
    if(!sheet){
      sheet=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w*5,h*5):document.createElement('canvas');
      sheet.width=w*5;sheet.height=h*5;
      const target=c;
      c=sheet.getContext('2d');
      c.scale(2.5,2.5);c.translate(w,h);c.lineJoin=c.lineCap='round';
      try{fn()}finally{c=target}
      panels.set(key,sheet);
    }
    c.drawImage(sheet,-w,-h,w*2,h*2);
  }
  function gem(x,y,s,colour) {
    at(x,y,0,()=>{
      path('M0 -7L6 -1L0 7L-6 -1Z',gold,ink,1.2);
      path('M0 -5L4 -1L0 4L-4 -1Z',colour,null);
      path('M0 -5L0 0L-4 -1Z',ivory,null);
    },s);
  }
  function rhinoPlate(){
    path('M-14 -6L-6 -16L10 -13L15 2L5 17L-9 11Z',fade(-9,-17,6,13,mint,jade,pine,basalt),ink,2.1);
    path('M-11 -6L-5 -14L8 -12L-3 -8L-6 1Z',mint,null);
    path('M-9 6L4 12L12 0L10 -10L14 2L5 16L-8 10Z',gold,null);
    line(pine,1.65,0,-10,3,-4,0,1,7,2);
    line(sun,1.14,-3,-6,-2,4,6,6);
  }
  function rhinoTorso(){
    path('M-36 8Q-45 -4 -33 -17Q-17 -28 -3 -24L16 -19L27 -11L23 11L5 19L-22 17Z',
      fade(-10,-18,4,19,jade,basalt,'#182838'),ink,2.4);
    // Raised stone ridges accented by veins of ochre.
    for(const [x,y,s] of [[-30,-13,.62],[-18,-17,.85],[-4,-18,1.16],[11,-16,.77]]){
      at(x,y,-.35,()=>{
        path('M-8 3L-6 -13L1 -22L8 -11L7 5Z',pine,ink,1.8);
        path('M-7 0L-5 -12L1 -21L1 -10Z',mint,null);
        path('M1 -21L7 -11L6 -3L2 -8Z',jade,null);
        line(gold,1.8,-5,-5,3,-9,6,-8);
      },s);
    }
    at(-28,-3,-.4,rhinoPlate,.81);
    at(-16,-7,-.09,rhinoPlate,.92);
    at(1,-5,.12,rhinoPlate,1.14);
    gem(0,-3,1.18,pine);star(-2,-5,2.6);
    path('M10 -11L15 -18L24 -12L24 15L18 19L8 13Z',gold,ink,1.8);
    path('M14 -9L18 -14L21 -11L20 12L16 15L12 12Z',pine,null);
  }
  function rhinoHead(){
    path('M-16 -6L-22 -23L-11 -21L-4 -16L9 -15L15 -6L21 0L20 9L9 15L-5 14L-15 5Z',pine,ink,2.2);
    path('M-18 -20L-14 -11L-8 -15Z',mint,null);
    path('M-9 -12L3 -19L13 -10L16 -4L6 2L-8 1L-13 -4Z',jade,ink,1.4);
    path('M-15 -6L-4 -15L9 -12L12 -8L3 -7L-4 -4Z',gold,ink,1.55);
    line(sun,1.7,-9,-9,-5,-13,5,-11);
    path('M-7 -6L7 -2L5 3L-2 4Z',ink,null);
    line(mint,2.3,-2,-2,3,0);
    path('M3 6L8 0L21 -1L24 6L21 12L11 14L4 12Z','#6a8581',ink,1.6);
    eye(18,5,2,2.35,ink);line(ink,1.6,7,9,14,11,20,9);
    // One long, swept horn rather than the row of dorsal crystals.
    path('M9 -3Q20 -13 23 -34Q29 -15 22 1L15 3Z',fade(12,-14,24,-11,honey,sun,ivory,gold),ink,2);
    line(honey,1.45,15,-10,19,-7,24,-6);line(ivory,1.16,20,-9,24,-20);
    gem(0,-11,.71,jade);
  }
  function mountain(t,a,hit,bob){
    const lift=1.18*a+Math.abs(bob)*.72;
    at(-33,-25,-.27*hit+.15*sin(t*3),()=>{
      path('M3 -7Q-8 -5 -9 6L-12 13L-6 10L-4 12L-4 3L3 -1Z',pine,ink,1.7);
      line(gold,1.55,-10,7,-5,7);
    });
    for(const far of [true,false]){
      for(const sign of [-1,1]){
        const x=sign*17+(far?3:-6)+3*a;
        at(x,-17,(far?.25:-.18)*a*sign-.06*sign,()=>{
          path('M-8 -6Q-9 0 -6 8L-6 16L10 16L9 12L5 9L8 -5Z',far?'#243e43':basalt,ink,1.9);
          if(!far){
            path('M-8 -4L8 -2L7 5L0 9L-7 6Z',jade,ink,1.45);
            line(gold,2.6,-6,6,0,8,6,5);
            path('M-4 15L-1 11L1 15L4 11L8 15Z',sun,ink,.9);
          }
        });
      }
      if(far)at(-2+4*a,-27-lift,.065*hit-.04*a,()=>panel('rhino',41,49,rhinoTorso),.91,.91+.021*bob);
    }
    at(20+6*a,-26-lift+1.5*bob,-.08+.16*a-.23*hit,()=>{
      panel('rhinoHead',30,38,rhinoHead);
      glow(22,-24,9+6*a,mint,.44);
      star(22,-25+5*sin(2*t),1.95+1.6*a,sun);
      at(-10,11,.25*sin(t*2)+.3*a,()=>{
        line(gold,1.6,0,0,0,6);
        path('M-5 8L-3 3L2 3L6 8Z',gold,ink,1.3);eye(0,9,1.8,1.25,honey);
      });
    });
    if(a>.1)eye(2,1,30+13*a,5+4*a,null,'#ffe29596',1.35);
  }
  function fireWing(){
    path('M2 8Q-20 3 -28 -9L-20 -9L-38 -21L-30 -20L-46 -34L-33 -30L-45 -48L-30 -46L-39 -57Q-18 -53 -4 -41Q5 -30 10 -11Z',
      fade(-35,-54,-1,5,sun,flame,ember,dark),ink,2.1);
    path('M-4 -16Q-22 -25 -29 -42L-34 -51L-21 -44L-21 -48Q0 -36 4 -18L-4 -8Z',coral,dark,1.4);
    path('M-5 -24L-19 -41L-11 -37L-8 -41L-1 -30L3 -21Z',sun,null);
    path('M-9 -10L-30 -19L-19 -17L-37 -29L-22 -23L-37 -43L-26 -36L-18 -24Z',gold,null);
    path('M3 6L-12 -9L-22 -13L-15 -16L-18 -24L-9 -18L-8 -26L1 -19L8 -10Z',ember,ink,1.45);
    line(sun,1.75,-18,-13,-10,-13,-13,-19,-6,-14,-4,-21,3,-12);
    gem(-3,-9,.79,dark);
  }
  function flameTail(){
    path('M6 -1Q-2 15 -18 10C-28 8 -33 13 -36 24Q-37 16 -32 9L-41 12Q-36 0 -21 2L-26 -3Q-10 3 4 -6Z',
      fade(-35,8,-5,3,sun,coral,ember,dark),dark,1.72);
    path('M0 0Q-8 8 -19 6Q-30 4 -35 10Q-25 -1 -13 3Z',sun,null);
    star(-26,7,3.15,ivory);
  }
  function fireBreast(){
    path('M-26 10L-17 -2Q-4 -14 7 -14Q10 -31 18 -34L31 -27L23 -16Q17 -11 20 0Q17 20 -6 17L-13 21L-10 16L-21 16Z',
      fade(-8,-7,13,14,ember,flame,coral),ink,1.9);
    path('M-10 7Q10 2 16 -16Q14 3 18 4L10 9L12 11L3 13L5 16L-6 13Z',sun,dark,1.15);
    path('M1 -4L10 -17L19 -15L9 0L7 -5L1 5L-4 6Z',ivory,null);
    path('M4 -21Q12 -22 12 -29Q1 -31 -5 -43Q1 -39 15 -39L9 -47Q24 -45 25 -35Q34 -35 33 -24L28 -19L15 -16Z',
      fade(17,-41,20,-15,sun,flame,ember),ink,1.8);
    path('M26 -23Q36 -29 41 -18Q34 -19 27 -15L20 -16Z',gold,ink,1.6);
    path('M11 -32L22 -26L31 -28L26 -23L18 -23Z',dark,null);
    eye(23,-25,2.6,2.1,ink,sun,1.2);eye(24,-26,.79,.72,ivory);
    path('M10 -27L19 -21L11 -21L8 -18L4 -19Z',gold,null);
    gem(13,-11,.83,ember);
  }
  function firebird(t,a,hit,bob){
    const flap=sin(5.3*t),lean=.06*bob+.24*a-.21*hit;
    for(let i=0;i<5;i++){
      const v=(t*.51+i/5)%1;
      star(-28+13*cos(3*v+i),-8-48*v,1.9*sin(PI*v),i%2?gold:coral);
    }
    at(4+5*a,-43+3*bob+7*a,lean,()=>{
      glow(0,-11,42,flame,.42);
      at(6,-7,.28*flap-.23,()=>panel('wing',50,61,fireWing),-.73,.62+.15*flap);
      for(let i=1;i>=-1;i--)at(-16,10,.42*i+.15*sin(t*3+i),()=>panel('flameTail',44,28,flameTail),i===0?1:.84,.83);
      for(const x of [-6,5])at(x,13,-.23*bob-.61*a,()=>{
        path('M-2 0L-4 10L-9 14L-4 12L-2 15L0 11L5 14L3 10L0 8L2 1Z',gold,ink,1.25);
      });
      panel('fireBody',45,50,fireBreast);
      at(-6,-5,-.27*flap+.13,()=>panel('wing',50,61,fireWing),.97,.71+.13*flap);
      star(13,-11,2.4+1.2*sin(t*3),sun);star(13,-40,2.7);
    });
  }
  function seaTail(){
    path('M-4 4Q-6 -4 -18 -9L-9 -10L-17 -27L-9 -23L-4 -35L2 -16L13 -27L10 -10L19 -13Q16 -1 4 4Z',
      fade(-11,-29,5,3,foam,ice,blue),ink,1.8);
    path('M-7 -20L0 -6L-3 -22L2 -12L8 -18L4 -6L13 -10L3 1L-4 -2Z',midnight,null);
    line(gold,1.4,-8,-13,1,0,7,-11);gem(0,-4,.76,sky);
  }
  function seaScale(){
    path('M-7 -11L-5 -15L-9 -19L6 -15L7 -10Z',ice,ink,1.42);
    path('M-7 -12Q3 -16 10 -8L11 7Q6 15 -6 13L-13 9L-5 -1Z',
      fade(-3,-10,4,12,sky,blue,midnight),midnight,1.2);
    path('M-6 5Q2 10 10 6L9 10Q6 15 -7 12L-11 9Z',foam,midnight,1.2);
    path('M-9 -10L-5 -5L-8 -2L-3 1L-7 4L0 6',null,'#63a2ed',1.12);
    line(gold,1.12,-5,-14,4,-12);
  }
  function antlers(){
    path('M0 -1L-9 -2L-16 -9L-26 -13L-31 -24L-22 -18L-23 -29L-15 -15L-8 -11L-10 -25L-6 -21L-4 -11L3 -5Z',
      fade(-11,-25,-7,-2,sun,gold,honey),ink,1.85);
    line(ivory,1.3,-22,-23,-19,-15,-12,-10,-4,-7);
  }
  function seaMask(){
    path('M-12 -16L-33 -30L-29 -16L-43 -14L-27 -6L-37 -1L-23 4L-34 14L-17 12L-22 24L-6 15L5 24L7 6L-1 -11Z',
      fade(-28,-22,-4,17,ice,sky,blue,midnight),ink,1.97);
    path('M-13 -10L-26 -21L-23 -13L-35 -13L-17 -5L-29 0L-17 1L-25 9L-13 6L-16 15L-5 9Z',ice,null);
    path('M-21 -3L-16 -18L0 -22L13 -17L21 -7L28 -5L35 1L31 9L19 12L5 6L-1 13L-13 11L-8 6Z',
      fade(2,-20,16,7,sky,blue,midnight),ink,2);
    path('M-9 3L2 8L14 7L19 14L9 16L-9 26L-5 19L-17 21L-10 11L-18 10Z',foam,ink,1.6);
    path('M-9 12L4 10L-7 19L-2 14Z',sky,null);
    path('M6 -5L11 -1L22 -4L30 -6Q39 -5 35 6L30 12L11 8L4 4Z',ice,ink,1.74);
    path('M29 -3L37 1L34 7L27 4Z',midnight,ink,1.2);eye(31,1,1.8,1.3,ink);
    path('M-14 -13L-11 -27L0 -20L7 -28L12 -15L18 -14L11 -9L-1 -11Z',gold,ink,1.62);
    gem(4,-17,.94,blue);
    path('M-5 -9L9 -5L16 -10L13 0L5 3L0 -1Z',ink,null);
    eye(8,-2,3.52,2.69,gold);eye(9,-2,1.17,2.34,ink);eye(7,-3,1,.94,ivory);
    path('M-14 -2Q-19 -8 -25 -8Q-18 5 -11 4L-8 2L-1 7L-3 -1Z',gold,ink,1.42);
    path('M2 6L15 8L30 8L28 12L17 14L1 10Z',midnight,ink,1.4);
    path('M6 7L12 9L9 15ZM22 9L27 10L23 16Z',ivory,ink,1.13);
  }
  function claw(){
    path('M-9 -4L-4 -11L2 -6L5 -7L9 5L5 11L-4 8Z',blue,ink,1.7);
    path('M-7 -4L-4 3L3 2L-1 -2L4 -3L3 1L1 5L-5 6Z',sky,null);
    path('M-7 7L-6 -2L5 1L7 7L2 12L-5 10Z',gold,ink,1.4);
    for(let i=-1;i<=1;i++)at(i*5,7,-.26*i,()=>{
      path('M-2 -2Q5 -3 5 6L3 10L1 5L-2 3Z',ivory,ink,1.21);
    });
  }
  function tide(t,a,hit,bob){
    const swell=sin(1.6*t),tail=cos(2.4*t);
    // Ripples and an S-shaped spine with a travelling wave. Each scale follows
    // the local tangent instead of stretching the whole dragon in one direction.
    for(let i=0;i<3;i++){
      const u=(i/3+t*.52)%1;
      c.save();c.globalAlpha*=1-u;
      eye(-4,1,30+27*u,5+8*u,null,ice,1.55);c.restore();
    }
    const hx=25+8*a-3*hit,hy=-73+3*bob+9*a;
    const knots=[
      [-49+tail*4,-51+swell*4],[-47+tail*3,-24],[-23,-9],[14,-10+1.5*bob],[31,-23],
      [10,-35+swell*3],[-19,-43+swell*2],[-32+tail*3,-63+2*bob],
      [-18,-80+swell*2],[4,-83+2*bob],[hx,hy]
    ];
    const last=knots.length-1;
    function point(i,f){
      const p=knots[Math.max(0,i-1)],q=knots[i],r=knots[i+1],s=knots[Math.min(last,i+2)];
      return [0,1].map(k=>q[k]+.5*f*((r[k]-p[k])+f*((2*p[k]-5*q[k]+4*r[k]-s[k])+f*(3*(q[k]-r[k])+s[k]-p[k]))));
    }
    const spine=[knots[0]];
    for(let i=0;i<last;i++)for(let j=1;j<=3;j++)spine.push(point(i,j/3));
    at(...spine[0],-.18+.2*tail,()=>panel('seaTail',23,38,seaTail),.88);
    at(22,-42,.28-.39*a,()=>panel('claw',16,20,claw),.81);
    // Alternate strips of belly and mane to preserve the silhouette on turns.
    for(let i=1;i<spine.length;i++){
      const [x,y]=spine[i],p=spine[i-1],q=spine[Math.min(spine.length-1,i+1)];
      const angle=Math.atan2(q[1]-p[1],q[0]-p[0]),s=.42+.48*Math.min(1,i/11);
      at(x,y,angle,()=>panel('scale',15,26,seaScale),.95,s*(i<=16?-1:1));
      if(i%5===2)at(x,y,angle,()=>{
        line(gold,2.1,-5,-9,-3,0,-6,9);
        gem(-3,0,.74,blue);
      });
    }
    at(-13,-44,-.3-.45*a,()=>panel('claw',16,20,claw));
    glow(27,-39,20,ice,.45);
    const pearl=3.7+.66*sin(3.6*t);
    eye(27,-39,pearl+2.2,pearl+2.2,ice,midnight,1.48);
    star(27,-39,pearl,ivory);
    for(let i=0;i<5;i++){
      const u=(i/5+.38*t)%1;
      eye(-36+82*sin(i*12)*.42+sin(u*7)*5,-u*62,2.4*(1-u),2.7*(1-u),null,ice,1.03);
    }
    at(hx,hy,.02+.07*bob+.16*a-.19*hit,()=>{
      at(4,-16,.68,()=>panel('antlers',35,31,antlers),-.66,.72);
      at(-12,-11,.08,()=>panel('antlers',35,31,antlers),.98);
      at(12,11,.51*a,()=>{
        path('M-8 -3L22 -3L16 3L2 5L-4 13L-11 15L-7 6L-15 9L-8 1Z',foam,ink,1.69);
        path('M-2 -1L18 -1L14 1L0 2Z',ember,null);
      });
      panel('seaHead',46,36,seaMask);
      for(let i=0;i<2;i++){
        const w=cos(t*3+i*2);
        c.beginPath();c.moveTo(26,5);
        if(i)c.bezierCurveTo(45,-5,41,-24,28+w*7,-25);
        else c.bezierCurveTo(14,2,11,33,-28,19+w*6);
        c.strokeStyle=ink;c.lineWidth=3;c.stroke();
        c.strokeStyle=sun;c.lineWidth=1.68;c.stroke();
      }
      glow(29,10,11+9*a,ice,.23+.51*a);
      star(4,-17,2.5+sin(t*4),foam);
    });
  }
  const actors=[mountain,firebird,tide];
  function draw(ctx,e,time=0,selected=false) {
    const kind=e.kind, t=time+.397*(e.id||0), bob=sin(t*2.2);
    const u=(time-(e.lastStrike??-10))/.51,v=(time-(e.lastHurt??-10))/.22;
    const a=u>=0&&u<1?sin(PI*Math.sqrt(u)):0,hit=v>=0&&v<1?sin(PI*v):0;
    const [w,h]=size[kind];
    c=ctx;c.save();c.lineJoin=c.lineCap='round';
    try {
      if(!e.portrait){
        eye(2,1,w*.7,8,'#10203645');eye(1,0,w*.52,5,'#07172352');
      }
      if(selected)glow(0,-h*.43,w*.8,[mint,coral,sky][kind],.51);
      at(-3*hit*(e.face||1),-hit*2,0,()=>actors[kind](t,a,hit,bob),e.face||1,1);
      if(hit>.05){
        glow(0,-h*.44,w*.67,'#ffe6b1',.46*hit);
        for(let i=0;i<3;i++)star((i-1)*w*.44,-h*(.44+.13*(i%2)),3.8*hit);
      }
    } finally{c.restore()}
  }
  globalThis.WildArt={draw,extent:kind=>size[kind]};
})();
